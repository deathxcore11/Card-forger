// The game inside the app on a touch-only phone and a fold: a touch context (no controller) whose user agent carries " CardStashyDS".
// Proves, on the UI kit's own touch layer (the only one): OLLIE, FLIP, GRAB, the Action button and BOOST are on screen, reachable and on no HUD piece; a real
// drag on the left moves the rider; OLLIE lifts it; a drag on the right turns the camera; a controller button press puts the layer away and the next touch brings it back.   node test/browser-touch-app.mjs <outdir>
// Needs playwright (PLAYWRIGHT_DIR points at a node_modules folder that holds it when it is not installed beside the test).
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire((process.env.PLAYWRIGHT_DIR || '/opt/node-tools/node_modules') + '/'); const { chromium } = require('playwright');
const out = process.argv[2] || '/tmp/ds-touch-app'; mkdirSync(out, { recursive: true }); const wait = ms => new Promise(r => setTimeout(r, ms));
const root = fileURLToPath(new URL('..', import.meta.url)), port = 8793;
const server = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }); await wait(600);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }); let bad = 0;
const fail = (name, why) => { bad++; console.log('FAIL', name, why); };
for (const [W, H] of (process.argv[3] ? [process.argv[3].split('x').map(Number)] : [[915, 412], [1100, 1000], [832, 749]])) {
  const name = W + 'x' + H, ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 CardStashyDS' });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page); await page.goto('http://127.0.0.1:' + port + '/?play=1&seed=3'); await page.waitForFunction('!!window.__ds', null, { timeout: 60000 });
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i + 1 })) });
  await page.evaluate(`(async()=>{ const D = __ds; D.start(); await new Promise(r => setTimeout(r, 4000)); D.game.god = true; D.game.opts.offers = false; return 1; })()`);
  const read = () => page.evaluate(`(()=>{ const sr = document.getElementById('dsui').shadowRoot, tc = sr.querySelector('[data-tc]'), on = !!tc && getComputedStyle(tc).display !== 'none';
    const R = e => { const r = e.getBoundingClientRect(); return { t: e.dataset.tb || e.textContent, x: r.left, y: r.top, w: r.width, h: r.height, shown: on && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && r.width > 0 }; };
    const top = b => { const e = sr.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2), d = document.elementFromPoint(b.x + b.w / 2, b.y + b.h / 2); return !!(e && tc && tc.contains(e)) && d === document.getElementById('dsui'); };
    const btns = tc ? [...tc.querySelectorAll('[data-tb]')].map(e => Object.assign(R(e), { top: top(R(e)) })) : [];
    const hud = [...sr.querySelectorAll('.edge .in > .abs > *')].filter(e => !e.closest('[data-tc]')).map(R).filter(r => r.w > 1 && r.h > 1);
    return { on, btns, hud, old: !!document.getElementById('tc'), body: document.body.className, pad: (sr.querySelector('.dsui') || {}).className }; })()`);
  let s = await read(); const B = t => s.btns.find(b => b.t === t), mid = b => [b.x + b.w / 2, b.y + b.h / 2];
  if (s.old) fail(name, 'the old touch overlay is still on the page: two layers');
  if (!s.on) fail(name, 'the touch layer is not shown in a run (' + s.pad + ')');
  for (const t of ['ollie', 'flip', 'grab', 'action', 'boost']) { const b = B(t); if (!b || !b.shown) { fail(name, t + ' is not on screen'); continue; } if (b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H) fail(name, t + ' is off the screen edge'); if (Math.round(b.w) < 44) fail(name, t + ' is under 44 px (' + Math.round(b.w) + ')');       /* 44 px: the smallest thumb target */ if (!b.top) fail(name, t + ' is covered: a touch on it would not reach it'); }
  const over = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  for (const c of s.btns.filter(b => b.shown)) for (const h of s.hud) if (over(c, h)) fail(name, c.t + ' covers a HUD piece at ' + Math.round(h.x) + ',' + Math.round(h.y));
  // a real drag on the left: the stick comes up under the thumb, pushed up the screen the rider moves forward
  const p0 = await page.evaluate('({ x: __ds.game.p.x, z: __ds.game.p.z, yaw: __ds.input.yaw })'), sc = [W * 0.2, H * 0.72];
  await touch('touchStart', [sc]); await wait(120); await touch('touchMove', [[sc[0], sc[1] - H * 0.08]]); await wait(120); await touch('touchMove', [[sc[0], sc[1] - H * 0.2]]); await wait(2500);
  const p1 = await page.evaluate('({ x: __ds.game.p.x, z: __ds.game.p.z, f: __ds.touch.state.f, sp: (__ds.game.p.ride && __ds.game.p.ride.speed) || 0 })'); await touch('touchEnd', []); await wait(300);
  const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z), f1 = await page.evaluate('__ds.touch.state.f'); if (!(p1.f > 0.5) || moved < 1) fail(name, 'the stick did not move the rider (f ' + p1.f + ', moved ' + moved.toFixed(2) + ' m)'); if (f1 !== 0) fail(name, 'letting go did not stop the stick');
  // OLLIE: hold and let go, the rider leaves the ground
  await page.evaluate(`window.__ymax = -1e9; window.__y0 = __ds.game.p.y; window.__yi = setInterval(() => { window.__ymax = Math.max(window.__ymax, __ds.game.p.y - window.__y0); }, 16); 1`);
  await touch('touchStart', [mid(B('ollie'))]); await wait(600); const held = await page.evaluate('__ds.touch.state.jump'); await touch('touchEnd', []); await wait(1500);
  const up = await page.evaluate('clearInterval(window.__yi), window.__ymax'); if (!held) fail(name, 'OLLIE did not reach the game'); if (!(up > 0.2)) fail(name, 'OLLIE did not lift the rider (' + up.toFixed(2) + ' m)');
  // a drag on the right turns the camera
  // (a starved headless machine can time a touch out before the page answers, so the drag is tried up to three times)
  let turned = 0; for (let tries = 0; tries < 3 && Math.abs(turned) < 0.05; tries++) { const y0 = await page.evaluate('__ds.input.yaw'); await touch('touchStart', [[W * 0.6, H * 0.45]]); await wait(250); for (let k = 1; k <= 5; k++) { await touch('touchMove', [[W * 0.6 + 30 * k, H * 0.45]]); await wait(200); } await touch('touchEnd', []); await wait(500); turned = (await page.evaluate('__ds.input.yaw')) - y0; }
  if (Math.abs(turned) < 0.05) fail(name, 'a drag on the right did not turn the camera');
  await page.screenshot({ path: join(out, 'touch-app-' + name + '.png'), timeout: 120000 });
  // a tap on the clock plate pauses; resume
  { const pz = await page.evaluate(`(()=>{ const e = document.getElementById('dsui').shadowRoot.querySelector('[data-pause]'), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`); await touch('touchStart', [pz]); await wait(120); await touch('touchEnd', []); await wait(1200);
    const m = await page.evaluate('__ds.mode()'); if (m !== 'pause') fail(name, 'a tap on the clock plate did not pause (' + m + ')'); await page.evaluate(`__ds.setMode('play'); 1`); await wait(1200); }
  // a controller button press puts the layer away; the next touch brings it back
  await wait(800); await page.evaluate(`window.DS_PAD.press('a', 'down'); 1`); await wait(700); await page.evaluate(`window.DS_PAD.press('a', 'up'); 1`); await wait(500);
  s = await read(); if (s.on) fail(name, 'a controller press did not put the touch layer away');
  await touch('touchStart', [[W * 0.5, H * 0.3]]); await wait(120); await touch('touchEnd', []); await wait(500);
  s = await read(); if (!s.on) fail(name, 'a touch did not bring the layer back');
  console.log(name, 'moved', moved.toFixed(1), 'm, ollie', up.toFixed(2), 'm'); await ctx.close();
}
await browser.close(); server.kill(); console.log(bad ? bad + ' FAILED' : 'touch in the app: all pass'); process.exit(bad ? 1 : 0);
