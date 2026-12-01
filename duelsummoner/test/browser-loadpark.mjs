// "Ride it" from the level editor, end to end in a real browser: a parent page on another origin runs the game in an iframe (?test=custom), waits for ds-park-ready,
// posts { type: 'ds-park', park, opts }, sees ds-park-ok, rides 5 s on a fake pad, holds Select + RT and receives ds-park-exit with the camera and the rider in the park's frame.
// Also: a bad park answers ds-park-error with its faults and leaves the ride as it was; a second park reloads in place (no page load) and keeps the rider.
//   node test/browser-loadpark.mjs [outdir]   (pictures: loadpark-1.png, loadpark-2.png in outdir)
// Needs playwright (PLAYWRIGHT_DIR points at a node_modules folder that holds it when it is not installed beside the test).
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url'; import http from 'node:http';
const require = createRequire((process.env.PLAYWRIGHT_DIR || '/opt/node-tools/node_modules') + '/'); const { chromium } = require('playwright');
const out = process.argv[2] || '/tmp/ds-loadpark'; mkdirSync(out, { recursive: true }); const wait = ms => new Promise(r => setTimeout(r, ms));
const root = fileURLToPath(new URL('..', import.meta.url)), port = 8797, pport = 8798;
const server = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
// the parent: another origin, like the level editor's page, with the game in a full-size frame
const parentHtml = `<!doctype html><meta charset="utf-8"><title>park parent</title><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100vw;height:100vh;display:block}</style>
<iframe id="g" src="http://127.0.0.1:${port}/?test=custom" allow="gamepad; fullscreen"></iframe>
<script>window.msgs = []; addEventListener('message', e => { if (e.data && /^ds-park/.test(e.data.type)) window.msgs.push(e.data); });
window.send = (park, opts) => document.getElementById('g').contentWindow.postMessage({ type: 'ds-park', park, opts }, '*');</script>`;
const ps = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(parentHtml); }).listen(pport, '127.0.0.1');
await wait(800);
let bad = 0; const fail = why => { bad++; console.log('FAIL', why); }, ok = why => console.log('ok  ', why);

// a small park as the editor writes it: the sand lot, a quarter with its deck and coping (styled), a funbox, a ledge, a rail, props (stone ride blocks, a palm, a statue that rides its
// shape, a breakable urn, a danger tile look) and marks (a start and a boon zone, carried untouched)
const park = { id: 'park-loadtest', name: 'Load test lot', map: 'desert', A: 72, B: 72,
  ops: [['flat', -72, -72, 72, 72, 0, 8], ['flat', -40, -30, 40, 50, 0, 1],
    ['quarter', -15, 30, 15, 36.22, 1, 1, 0, 0, { R: 6.22, lip: [0.0349, 0.9994], mat: 6, edge: 0.75, arc: 1, ext: 0 }, { tint: 'teal', trim: 'gold' }], ['flat', -15, 36.22, 15, 42, 6, 2], ['rail', [-14.7, 6.16, 36.22], [14.7, 6.16, 36.22], 'coping'],
    ['mound', -8, -8, 8, 6, 0, 2.4, [12, 12, 12, 12], {}], ['ledgeLine', 26, -20, 27.2, 10, 0.9, 5], ['railLine', -28, -20, -28, 10, 0.9, 0]],
  style: { 5: { surf: 'pave2', tint: 'ember' } },
  mesh: [{ k: 'cope', a: [-15, 6.03, 36.22], b: [15, 6.03, 36.22] }, { k: 'hand', a: [-28, 0.9, -20], b: [-28, 0.9, 10], foot: [0, 0] }],
  gates: [{ side: '-v', u: 0, v: -72, w: 16 }, { side: '+v', u: 0, v: 72, w: 16 }], lines: [{ name: 'Test', text: 'Roll up the funbox, over to the quarter' }],
  props: [{ id: 'pp-pyramid-s', u: 50, v: 40, rot: 0 }, { id: 'w-palm', u: -50, v: -20, rot: 90 }, { id: 'w-king-statue', u: -50, v: 45, rot: 180 }, { id: 'urn', u: 20, v: -40, breaks: { drop: 'gold', score: 50, regrow: 0 } }, { id: 'pp-danger-embers', u: 45, v: -40 }, { id: 'pp-crate', u: 35, v: 0, rot: 90 }],
  marks: [{ k: 'spawn', u: 0, v: -50, y: 0, face: 90 }, { k: 'boon', u: 0, v: 20, y: 0, on: 'floor', r: 18, goal: { t: 'score', n: 5000 }, reset: true }] };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
// a fake pad in every frame: navigator.getGamepads() answers one standard pad whose buttons and sticks the test sets
await ctx.addInitScript(() => { const B = () => ({ pressed: false, touched: false, value: 0 }); const pad = { id: 'Fake standard pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, B) };
  window.__fakePad = pad; window.__setPad = (btn, axes) => { for (const [i, v] of Object.entries(btn || {})) { pad.buttons[i].pressed = !!v; pad.buttons[i].value = v ? 1 : 0; } if (axes) pad.axes = axes.slice(); pad.timestamp = performance.now(); };
  Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] }); });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e && e.message || e)));
await page.goto('http://127.0.0.1:' + pport + '/');
const frame = () => page.frames().find(f => /:8797\//.test(f.url()));
const msgs = () => page.evaluate('window.msgs');
const until = async (f, ms, what, quiet) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await f(); if (v) return v; await wait(250); } if (!quiet) fail('timed out: ' + what); return null; };
const ready = await until(async () => (await msgs()).find(m => m.type === 'ds-park-ready'), 90000, 'ds-park-ready'); if (ready) ok('the game says ds-park-ready (format ' + ready.format + ')');
const F = frame(); await F.waitForFunction('!!window.__dsBench', null, { timeout: 60000 });
const st = () => F.evaluate('(() => { const s = __dsBench.state(); return { mode: s.mode, pos: s.pos, enemies: s.enemyCount, hand: s.hand.length, rules: s.rules, park: s.park && { id: s.park.id, rider: s.park.rider, marks: s.park.marks, props: s.park.props, builds: s.park.builds, start: s.park.start } }; })()');

// 1. a bad park: refused with faults, nothing crashes
await page.evaluate(p => window.send(p, {}), { id: 'bad', A: 20, B: 20, ops: [['flat', -20, -20, 20, 20, 0, 8], ['blob', 1, 2], ['flat', 0, 0, NaN, 5, 0, 1]], props: [{ id: 'no-such-model', u: 0, v: 0 }], marks: [{ k: 'nonsense', u: 0, v: 0 }] });
const er = await until(async () => (await msgs()).find(m => m.type === 'ds-park-error'), 60000, 'ds-park-error');
if (er) { const codes = [...new Set(er.faults.map(f => f.code))].sort().join(','); (/model/.test(codes) && /op-kind/.test(codes) && /mark-kind/.test(codes) && /op-arg/.test(codes) ? ok : fail)('a bad park answers ds-park-error: ' + codes); }

// 2. the park: ds-park-ok, the rider in it, no title, no enemies, no summons, Special endless
const t0 = Date.now(); await page.evaluate(p => window.send(p, { sandbox: true, start: { u: 0, v: -50, y: 0, face: 90 } }), park);
const okm = await until(async () => (await msgs()).find(m => m.type === 'ds-park-ok'), 90000, 'ds-park-ok');
if (okm) ok('ds-park-ok in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, ' + okm.faults.filter(f => f.level === 'warn').length + ' warnings, start ' + JSON.stringify(okm.start));
await wait(2500);
let s = await st(); console.log('state', JSON.stringify(s));
(s.mode === 'play' ? ok : fail)('the run is playing (' + s.mode + ')');
(s.park && Math.abs(s.park.rider.u) < 72 && Math.abs(s.park.rider.v) < 72 ? ok : fail)('the rider is in the park: ' + JSON.stringify(s.park && s.park.rider));
(s.enemies === 0 ? ok : fail)('no enemies (' + s.enemies + ')'); (s.hand === 0 ? ok : fail)('no summons (' + s.hand + ')'); (s.rules.specialInf ? ok : fail)('Special is endless');
(s.park && s.park.marks.length === 2 && s.park.marks[1].k === 'boon' && s.park.marks[1].goal.n === 5000 ? ok : fail)('the marks are carried untouched');
const title = await F.evaluate(`(() => { const t = document.getElementById('startScreen'), m = document.getElementById('menuScreen'); const on = e => !!e && e.classList.contains('on') && getComputedStyle(e).display !== 'none'; return { start: on(t), menu: on(m) }; })()`);
(!title.start && !title.menu ? ok : fail)('no title and no menu: ' + JSON.stringify(title));
await page.screenshot({ path: join(out, 'loadpark-1.png') });

// 3. ride 5 s on the pad: the left stick forward, steering a little
const p0 = s.pos; const tR = Date.now();
const fps = await F.evaluate(() => new Promise(res => { let n = 0; const t = performance.now(), f = () => { n++; if (performance.now() - t < 1000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); })); console.log('frames a second in this headless browser: ' + fps);
while (Date.now() - tR < 5000) { const k = Math.floor((Date.now() - tR) / 700); await F.evaluate(x => window.__setPad({}, [x, -1, 0, 0]), Math.sin(k) * 0.25); await wait(120); }
await F.evaluate(() => window.__setPad({ 0: false }, [0, 0, 0, 0]));
s = await st(); const moved = Math.hypot(s.pos.x - p0.x, s.pos.z - p0.z); (moved > (fps >= 20 ? 10 : 3) ? ok : fail)('rode ' + moved.toFixed(1) + ' m in 5 s on the pad (' + fps + ' fps; the bar is 10 m at 20 fps or more, else 3 m)'); console.log('rider', JSON.stringify(s.park && s.park.rider));
await page.screenshot({ path: join(out, 'loadpark-2.png') });

// 4. a second park reloads in place and keeps the rider (no start given)
const before = s.park.rider, park2 = JSON.parse(JSON.stringify(park)); park2.ops[5][6] = 3.6; park2.name = 'Load test lot, taller funbox';
const n0 = (await msgs()).filter(m => m.type === 'ds-park-ok').length; await page.evaluate(p => window.send(p, {}), park2);
await until(async () => (await msgs()).filter(m => m.type === 'ds-park-ok').length > n0, 60000, 'the second ds-park-ok'); await wait(800);
s = await st(); (s.park && s.park.builds === 2 && Math.hypot(s.park.rider.u - before.u, s.park.rider.v - before.v) < 12 && Math.hypot(s.park.rider.u - 0, s.park.rider.v + 50) > 3 ? ok : fail)('reloaded in place, the rider kept (it may roll on a little while the park builds), not put back at the start: ' + JSON.stringify(before) + ' -> ' + JSON.stringify(s.park && s.park.rider) + ', builds ' + (s.park && s.park.builds));
const nav = await F.evaluate('performance.getEntriesByType("navigation").length'); (nav === 1 ? ok : fail)('no page load between parks');

// 5. the way back: hold Select + RT
await F.evaluate(() => window.__setPad({ 8: true, 7: true })); await until(async () => (await msgs()).find(m => m.type === 'ds-park-exit'), 4000, 'the hold (still held)', true); await F.evaluate(() => window.__setPad({ 8: false, 7: false }));
const ex = await until(async () => (await msgs()).find(m => m.type === 'ds-park-exit'), 5000, 'ds-park-exit');
if (ex) (ex.cam && ex.cam.pos && ex.cam.target && ex.cam.fov > 0 && ex.rider && Number.isFinite(ex.rider.u) && Number.isFinite(ex.rider.face) ? ok : fail)('Select + RT sends ds-park-exit: ' + JSON.stringify(ex));
const exits = (await msgs()).filter(m => m.type === 'ds-park-exit').length; (exits === 1 ? ok : fail)('one exit per hold (' + exits + ')');

console.log('page errors', JSON.stringify(errs.slice(0, 5)));
await browser.close(); server.kill(); ps.close();
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
