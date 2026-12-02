// The offline ride (tools/offline-ride.mjs) from disk, end to end in a real browser: a parent page that is itself a file (like the level editor saved on a PC) frames
// ride/index.html?test=custom, waits for ds-park-ready, posts a small park (a sand lot and a half pipe of two quarters), sees ds-park-ok, rides a few seconds on a fake pad,
// holds Select + RT and receives ds-park-exit. No server: every URL is file://.
//   node test/browser-offline-ride.mjs <the tool's out folder> [picture.png]
// Needs playwright (PLAYWRIGHT_DIR points at a node_modules folder that holds it when it is not installed beside the test).
import { createRequire } from 'node:module'; import { writeFileSync, existsSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
const require = createRequire((process.env.PLAYWRIGHT_DIR || '/opt/node-tools/node_modules') + '/'); const { chromium } = require('playwright');
const OUT = resolve(process.argv[2] || ''), SHOT = process.argv[3] || join(OUT, 'offline-ride-1.png'); if (!existsSync(join(OUT, 'ride', 'index.html'))) { console.error('no ride/index.html in ' + OUT); process.exit(2); }
const wait = ms => new Promise(r => setTimeout(r, ms));
writeFileSync(join(OUT, 'parent-test.html'), `<!doctype html><meta charset="utf-8"><title>park parent</title><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100vw;height:100vh;display:block}</style>
<iframe id="g" src="ride/index.html?test=custom" allow="gamepad; fullscreen; autoplay"></iframe>
<script>window.msgs = []; addEventListener('message', e => { if (e.data && /^ds-park/.test(e.data.type)) window.msgs.push(Object.assign({ origin: e.origin }, e.data)); });
window.send = (park, opts) => document.getElementById('g').contentWindow.postMessage({ type: 'ds-park', park, opts }, '*');</script>`);
let bad = 0; const fail = why => { bad++; console.log('FAIL', why); }, ok = why => console.log('ok  ', why);
// the park: the sand lot, and a half pipe from the quarter op (two quarters facing each other over a flat bottom)
const park = { id: 'park-offline', name: 'Offline half pipe', map: 'desert', A: 48, B: 48,
  ops: [['flat', -48, -48, 48, 48, 0, 8], ['flat', -10, -30, 10, 30, 0, 1],
    ['quarter', -10, 18, 10, 24, 1, 1, 0, 3.5, { mat: 6, edge: 0.75, arc: 1 }], ['quarter', -10, -24, 10, -18, 1, -1, 0, 3.5, { mat: 6, edge: 0.75, arc: 1 }]],
  mesh: [], gates: [{ side: '-u', u: -48, v: 0, w: 16 }], lines: [], props: [{ id: 'w-palm', u: 20, v: 0, rot: 0 }], marks: [{ k: 'spawn', u: 0, v: -10, y: 0, face: 90 }] };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => { const B = () => ({ pressed: false, touched: false, value: 0 }); const pad = { id: 'Fake standard pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, B) };
  window.__setPad = (btn, axes) => { for (const [i, v] of Object.entries(btn || {})) { pad.buttons[i].pressed = !!v; pad.buttons[i].value = v ? 1 : 0; } if (axes) pad.axes = axes.slice(); pad.timestamp = performance.now(); };
  Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] }); });
const page = await ctx.newPage(); const errs = [], cons = [], reqs = new Set();
page.on('pageerror', e => errs.push(String(e && e.message || e))); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.type() + ': ' + m.text().slice(0, 200)); });
page.on('requestfailed', q => reqs.add('failed ' + q.url().slice(0, 160) + ' ' + (q.failure() && q.failure().errorText)));
const t0 = Date.now(); await page.goto(pathToFileURL(join(OUT, 'parent-test.html')).href);
const frame = () => page.frames().find(f => /ride\/index\.html/.test(f.url()));
const msgs = () => page.evaluate('window.msgs');
const until = async (f, ms, what, quiet) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await wait(250); } if (!quiet) fail('timed out: ' + what); return null; };
const ready = await until(async () => (await msgs()).find(m => m.type === 'ds-park-ready'), 120000, 'ds-park-ready');
if (ready) ok('ds-park-ready from a file page in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s (format ' + ready.format + ', origin seen by the parent ' + ready.origin + ')');
const F = frame(); await F.waitForFunction('!!window.__dsBench', null, { timeout: 60000 });
const st = () => F.evaluate('(() => { const s = __dsBench.state(); return { mode: s.mode, pos: s.pos, park: s.park && { id: s.park.id, rider: s.park.rider, props: s.park.props } }; })()');
const t1 = Date.now(); await page.evaluate(p => window.send(p, { sandbox: true }), park);
const okm = await until(async () => (await msgs()).find(m => m.type === 'ds-park-ok' || m.type === 'ds-park-error'), 90000, 'ds-park-ok');
if (okm) (okm.type === 'ds-park-ok' ? ok : fail)(okm.type + ' in ' + ((Date.now() - t1) / 1000).toFixed(1) + ' s: ' + JSON.stringify(okm.faults.map(f => f.level + ' ' + f.code + ' ' + f.text)).slice(0, 400));
await wait(2500);
let s = await st(); (s.mode === 'play' && s.park && s.park.id === 'park-offline' ? ok : fail)('riding the park: ' + JSON.stringify(s));
// a key press (as a player's first touch) lets the sound start; then ride on the pad: forward, steering a little
await page.mouse.click(640, 360); await F.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', code: 'ShiftLeft' })));
const p0 = s.pos, tR = Date.now();
while (Date.now() - tR < 6000) { const k = Math.floor((Date.now() - tR) / 700); await F.evaluate(x => window.__setPad({}, [x, -1, 0, 0]), Math.sin(k) * 0.3); await wait(120); }
await F.evaluate(() => window.__setPad({ 0: false }, [0.2, -1, 0, 0])); await wait(400);
s = await st(); const moved = Math.hypot(s.pos.x - p0.x, s.pos.z - p0.z); (moved > 3 ? ok : fail)('rode ' + moved.toFixed(1) + ' m on the pad: ' + JSON.stringify(s.park && s.park.rider));
await page.screenshot({ path: SHOT }); ok('picture ' + SHOT);
const pk = await F.evaluate('JSON.stringify({ hits: __dsPackStats.hits, packsLoaded: __dsPackStats.packsLoaded, misses: __dsPackStats.misses })'); console.log('packs', pk.slice(0, 1500));
await F.evaluate(() => window.__setPad({ 8: true, 7: true }, [0, 0, 0, 0])); await until(async () => (await msgs()).find(m => m.type === 'ds-park-exit'), 4000, 'held', true); await F.evaluate(() => window.__setPad({ 8: false, 7: false }));
const ex = await until(async () => (await msgs()).find(m => m.type === 'ds-park-exit'), 5000, 'ds-park-exit');
if (ex) (ex.cam && ex.rider && Number.isFinite(ex.rider.u) ? ok : fail)('Select + RT sends ds-park-exit: ' + JSON.stringify(ex));
console.log('page errors', JSON.stringify(errs.slice(0, 8))); console.log('console errors/warnings', JSON.stringify(cons.slice(0, 25), null, 0)); console.log('failed requests', JSON.stringify([...reqs].slice(0, 20)));
if (errs.length) fail(errs.length + ' page errors');
await browser.close(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
