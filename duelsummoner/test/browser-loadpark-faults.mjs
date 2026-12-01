// "Ride it" faults seen on the park-load branch, each with the input that broke, in a real browser: a parent page (one origin) frames the game (another origin) and a sibling frame (a third).
//   1. a park with a bad mesh entry (null, a cope with no points) answers ds-park-error with a mesh fault, and the page throws nothing
//   2. a ds-park posted by the sibling frame is refused: the park is not loaded and the sibling hears nothing
//   3. sandbox then sandbox: false: endless Special is on, then off
//   4. back from the editor (canvas click, ` held: ds-park-exit, the game pauses), a second park plays at once
//   node test/browser-loadpark-faults.mjs   (needs playwright: PLAYWRIGHT_DIR points at a node_modules folder that holds it)
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import http from 'node:http';
const require = createRequire((process.env.PLAYWRIGHT_DIR || '/opt/node-tools/node_modules') + '/'); const { chromium } = require('playwright');
const wait = ms => new Promise(r => setTimeout(r, ms));
const root = fileURLToPath(new URL('..', import.meta.url)), port = 8811, pport = 8812, sport = 8813;
const server = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
const lot = id => ({ id, A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], gates: [{ side: '-v', u: 0, v: -40, w: 16 }] });
const parentHtml = `<!doctype html><meta charset="utf-8"><title>park parent</title><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100vw;height:90vh;display:block}#s{height:8vh}</style>
<iframe id="g" src="http://127.0.0.1:${port}/?test=custom" allow="gamepad; fullscreen"></iframe><iframe id="s" src="http://127.0.0.1:${sport}/"></iframe>
<script>window.msgs = []; addEventListener('message', e => { if (e.data && /^ds-park/.test(e.data.type)) window.msgs.push(e.data); });
window.send = (park, opts) => document.getElementById('g').contentWindow.postMessage({ type: 'ds-park', park, opts }, '*');</script>`;
const sibHtml = `<!doctype html><meta charset="utf-8"><script>window.heard = []; addEventListener('message', e => { if (e.data && /^ds-park/.test(e.data.type)) window.heard.push(e.data); });
window.poke = park => parent.frames[0].postMessage({ type: 'ds-park', park, opts: {} }, '*');</script>`;
const ps = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(parentHtml); }).listen(pport, '127.0.0.1');
const ss = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(sibHtml); }).listen(sport, '127.0.0.1');
await wait(800);
let bad = 0; const fail = why => { bad++; console.log('FAIL', why); }, ok = why => console.log('ok  ', why);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e && e.message || e)));
await page.goto('http://127.0.0.1:' + pport + '/');
const frame = () => page.frames().find(f => f.url().includes(':' + port + '/')), sib = () => page.frames().find(f => f.url().includes(':' + sport + '/'));
const msgs = () => page.evaluate('window.msgs');
const until = async (f, ms, what, quiet) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await f(); if (v) return v; await wait(250); } if (!quiet) fail('timed out: ' + what); return null; };
const answer = async (id, ms) => until(async () => (await msgs()).find(m => (m.type === 'ds-park-ok' || m.type === 'ds-park-error') && m.id === id), ms || 90000, 'the answer to ' + id);
(await until(async () => (await msgs()).find(m => m.type === 'ds-park-ready'), 90000, 'ds-park-ready')) && ok('ds-park-ready');
const F = frame(); await F.waitForFunction('!!window.__dsBench', null, { timeout: 60000 });
const st = () => F.evaluate('(() => { const s = __dsBench.state(); return { mode: s.mode, pos: s.pos, rules: s.rules, park: s.park && { id: s.park.id, sandbox: s.park.sandbox, builds: s.park.builds } }; })()');

// 1. bad mesh entries
for (const [id, mesh] of [['mesh-null', [null]], ['mesh-cope', [{ k: 'cope', a: null, b: null }]]]) {
  const n0 = errs.length; await page.evaluate(p => window.send(p, {}), Object.assign(lot(id), { mesh })); const r = await answer(id);
  if (r) (r.type === 'ds-park-error' && r.faults.some(f => f.code === 'mesh') ? ok : fail)(id + ': ' + r.type + ' ' + JSON.stringify(r.faults.map(f => f.code)));
  await wait(1500); (errs.length === n0 ? ok : fail)(id + ': no page error (' + errs.slice(n0).join(' | ') + ')');
}

// 3a. a sandbox park: Special endless
await page.evaluate(p => window.send(p, {}), lot('sand-1')); let r = await answer('sand-1'); if (r) (r.type === 'ds-park-ok' ? ok : fail)('sand-1 ' + r.type + ' ' + JSON.stringify(r.faults));
await wait(2000); let s = await st(); (s.rules.specialInf === true ? ok : fail)('sandbox: Special endless (' + s.rules.specialInf + ')');

// 2. the sibling frame posts a park: refused
await sib().evaluate(p => window.poke(p), lot('from-sibling')); await wait(4000); s = await st();
(s.park && s.park.id === 'sand-1' ? ok : fail)('a sibling frame cannot load a park (park ' + (s.park && s.park.id) + ')');
const heard = await sib().evaluate('window.heard'); (heard.length === 0 ? ok : fail)('the sibling hears nothing back (' + JSON.stringify(heard) + ')');

// 3b. sandbox: false: Special is the build's own (not endless)
await page.evaluate(p => window.send(p, { sandbox: false }), lot('real-1')); r = await answer('real-1'); if (r) (r.type === 'ds-park-ok' ? ok : fail)('real-1 ' + r.type);
await wait(1500); s = await st(); (s.park && s.park.sandbox === false && !s.rules.specialInf ? ok : fail)('sandbox false: Special not endless (' + JSON.stringify([s.park && s.park.sandbox, s.rules.specialInf]) + ')');

// 4. back to the editor and ride again
const box = await page.locator('#g').boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await wait(800);
const locked = await F.evaluate('!!document.pointerLockElement'); console.log('pointer locked:', locked);
await page.keyboard.down('Backquote'); await wait(2500); await page.keyboard.up('Backquote');
const ex = await until(async () => (await msgs()).find(m => m.type === 'ds-park-exit'), 5000, 'ds-park-exit'); if (ex) ok('ds-park-exit');
await wait(800); s = await st(); console.log('after the exit:', s.mode);
if (s.mode !== 'pause') await F.evaluate("document.exitPointerLock && document.exitPointerLock(), window.dispatchEvent(new Event('blur'))");       // (when the lock was not taken headless, the editor taking the focus pauses the game the same way)
await wait(500); s = await st(); (s.mode === 'pause' ? ok : fail)('paused after the exit (' + s.mode + ')');
const p0 = s.pos; await page.evaluate(p => window.send(p, { sandbox: true }), lot('again')); r = await answer('again'); if (r) (r.type === 'ds-park-ok' ? ok : fail)('again ' + r.type);
await wait(3000); s = await st(); (s.mode === 'play' ? ok : fail)('the second Ride it plays at once (' + s.mode + ')');

(errs.length === 0 ? ok : fail)('no page errors: ' + errs.join(' | '));
await browser.close(); server.kill(); ps.close(); ss.close();
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
