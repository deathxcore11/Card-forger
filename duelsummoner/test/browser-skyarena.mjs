// The desert sky arena in a real browser (data/parks/desert-sky.js, view/skyview.js): a Hard run let up onto it by the dev hook (__ds.skyNow, the same
// enterSky the last Mouth calls), three pictures for a person to look at: 1 a high overview (the ring, the pillars, the altar, the pyramid hanging under
// the disc, the desert far below), 2 the rider on the card in the bowl, 3 a pipe air near the wall. Pictures by the DevTools protocol (Page.captureScreenshot).
//   node test/browser-skyarena.mjs [outdir]   (sky-arena-1..3.png; default /mnt/project-files/duel-summoner/builder-shots-1201)
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire((process.env.PLAYWRIGHT_DIR || '/opt/node-tools/node_modules') + '/'); const { chromium } = require('playwright');
const out = process.argv[2] || '/mnt/project-files/duel-summoner/builder-shots-1201'; mkdirSync(out, { recursive: true }); const wait = ms => new Promise(r => setTimeout(r, ms));
const root = fileURLToPath(new URL('..', import.meta.url)), port = +(process.env.PORT || 8807);
const server = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
await wait(800);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
let bad = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e && e.message || e)));
  await page.goto('http://127.0.0.1:' + port + '/?seed=1&diff=hard&debug=1');
  await page.waitForFunction('!!window.__ds', null, { timeout: 120000 });
  const ev = s => page.evaluate(s), cdp = await ctx.newCDPSession(page);
  const shot = async name => { const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(out + '/' + name + '.png', Buffer.from(r.data, 'base64')); console.log('shot', out + '/' + name + '.png'); };
  await ev(`(async()=>{ const D = window.__ds; D.pickDuelist('kael'); D.start(); await new Promise(r => setTimeout(r, 3000)); D.game.god = true; D.game.spawnAcc = -1e9; return 1; })()`);
  console.log('sky', await ev(`(()=>{ const D = __ds, g = D.game; g.opts.difficulty = 'hard'; const ok = D.skyNow(); const S = g.sky; for (const o of g.sp) if (o !== S.boss) o.alive = false; return JSON.stringify({ ok, cx: S.cx, cz: S.cz, state: S.state, p: [g.p.x, g.p.y, g.p.z].map(v => +v.toFixed(1)) }); })()`));
  await wait(4000);
  // 1: high overview from off the rim, a little above the disc: the ring, the pillars and the altar, the pyramid under it, the land far below (the rider held far off for
  //    this one: the see-through thins whatever lies on the line from the chase camera to the rider, view/seethrough.js, which from out here splits the disc)
  await ev(`(()=>{ const D = __ds, S = D.game.sky, y = 24, p = D.game.p; D.freeze(true); D._pp = [p.x, p.y, p.z]; p.x += 3000; p.y = 400; D.camHold = { x: S.cx + 120, y: y + 34, z: S.cz + 88, lx: S.cx, ly: y - 30, lz: S.cz }; return 1; })()`); await wait(2500); await shot('sky-arena-1'); await ev('(()=>{ const D = __ds; const p = D.game.p; [p.x, p.y, p.z] = D._pp; D.freeze(false); return 1; })()');
  // 2: the rider in the bowl, the chase camera behind, the altar and pillars ahead
  await ev(`(()=>{ const D = __ds, g = D.game, S = g.sky, p = g.p, r = p.ride; D.camHold = null; p.x = S.cx + 6; p.z = S.cz - 34; p.y = 18; p.grounded = true; if (r) { r.on = true; r.speed = 9; r.heading = Math.atan2(0.15, 1); } return 1; })()`); await wait(1800); await shot('sky-arena-2');
  // 3: a pipe air near the wall: the rider thrown up off the lip, caught mid-air with the frame held
  await ev(`(()=>{ const D = __ds, g = D.game, S = g.sky, p = g.p, r = p.ride; p.x = S.cx - 57.5; p.z = S.cz + 8; p.y = 24 + 2.6; p.grounded = false; p.vy = 1; if (r) { r.on = true; r.speed = 3; r.heading = Math.atan2(1, 0); r.airT = 0.3; r.grabbing = true; } D.camHold = { x: S.cx - 40, y: 25.5, z: S.cz + 22, lx: S.cx - 58, ly: 25, lz: S.cz + 6 }; return 1; })()`); await wait(120); await ev('__ds.freeze(true)'); await wait(1500); await shot('sky-arena-3'); await ev('__ds.freeze(false)');
  console.log('errors', JSON.stringify(errs.slice(0, 5))); if (errs.length) bad++;
} finally { await browser.close(); server.kill(); }
process.exit(bad ? 1 : 0);
