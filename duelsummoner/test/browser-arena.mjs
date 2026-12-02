// The bench arena in a real browser (src/sim/arena.js, src/view/arenaview.js, dev only): /?test=custom&arena=1, two summons, a horde from the edge, about 10 s of play.
// Checks: the arena is on (the URL word), the camera looks down at about 60 degrees over the centre, the rider is hidden and whole, no HUD, minimap, FEEL or test-drop button,
// enemies stand on the edge ring when spawned and walk in, the summons fight (kills, effect records drawn), and two pictures for a person to look at.
//   node test/browser-arena.mjs [outdir]   (pictures: arena-view-1.png, arena-view-2.png; default /mnt/project-files/duel-summoner/builder-shots-1201)
// Pictures are taken with the DevTools protocol (Page.captureScreenshot): the page screenshot call has hung on this renderer before.
// Needs playwright (PLAYWRIGHT_DIR points at a node_modules folder that holds it when it is not installed beside the test).
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const require = createRequire((process.env.PLAYWRIGHT_DIR || '/opt/node-tools/node_modules') + '/'); const { chromium } = require('playwright');
const out = process.argv[2] || '/mnt/project-files/duel-summoner/builder-shots-1201'; mkdirSync(out, { recursive: true }); const wait = ms => new Promise(r => setTimeout(r, ms));
const root = fileURLToPath(new URL('..', import.meta.url)), port = 8803;
const server = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
await wait(800);
let bad = 0; const fail = why => { bad++; console.log('FAIL', why); }, ok = why => console.log('ok  ', why), check = (c, why) => (c ? ok : fail)(why);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e && e.message || e)));
  await page.goto('http://127.0.0.1:' + port + '/?test=custom&arena=1');
  await page.waitForFunction('!!window.__dsBench && window.__dsBench.state().mode === "play" && window.__dsBench.state().arena.on', null, { timeout: 120000 });
  const ev = s => page.evaluate(s), cdp = await ctx.newCDPSession(page);
  const shot = async name => { const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(out + '/' + name, Buffer.from(r.data, 'base64')); ok('picture ' + out + '/' + name); };
  const st0 = JSON.parse(await ev('JSON.stringify(__dsBench.state())'));
  check(st0.arena && st0.arena.on && st0.arena.r === 20, 'arena=1 turned the arena on: ' + JSON.stringify(st0.arena));
  check(await ev('__dsBench.setHand("aurora-fawn@8,kiln-snail@8")') === 2, 'two summons in the hand (setHand)');
  const made = await ev('__dsBench.spawn("enemy", "husk", 18)'); check(made === 18, 'spawn("enemy") made 18');
  const ring = JSON.parse(await ev('(() => { const g = __ds.game, e = g.en, A = g.arena, d = []; for (let i = 0; i < e.max; i++) if (e.alive[i]) d.push(Math.hypot(e.x[i] - A.cx, e.z[i] - A.cz)); return JSON.stringify(d); })()'));
  check(ring.length >= 18 && ring.every(d => d > 20.5 && d < 23.5), 'every spawn stands on the edge ring (' + Math.min(...ring).toFixed(1) + ' to ' + Math.max(...ring).toFixed(1) + ' m)');
  check(JSON.parse(await ev('JSON.stringify(__dsBench.setArena({ on: true, horde: 24, kind: "husk,shieldHusk,scarab" }))')).horde === 24, 'setArena keeps a horde of 24 coming');
  await ev('window.__seen = {}; window.__w = setInterval(() => { for (const o of __ds.game.fx) if (o.on && o.owner === 0) { const k = o.type + ":" + (o.el || ""); __seen[k] = (__seen[k] | 0) + 1; } }, 60)');
  const t0 = await ev('__ds.game.t'), until = async (secs, ms) => { const s0 = Date.now(); while (Date.now() - s0 < ms) { if (await ev('__ds.game.t') - t0 >= secs) return true; await wait(500); } return false; };
  const onFx = async () => { const s0 = Date.now(); while (Date.now() - s0 < 6000) { if (await ev('__ds.game.fx.some(o => o.on && o.owner === 0 && o.t < 0.12 && o.r >= 2)')) return; await wait(40); } };       // the picture at a moment an attack is drawing
  await until(4.5, 60000); await onFx(); await shot('arena-view-1.png');
  await until(9.5, 70000); await onFx(); await shot('arena-view-2.png'); await until(10, 30000);
  const v = JSON.parse(await ev(`JSON.stringify((() => { const g = __ds.game, c = __ds.camera, A = g.arena, dx = c.position.x - A.cx, dz = c.position.z - A.cz, dy = c.position.y - g.p.y, a = __ds.actors, vis = id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; };
    return { t: g.t, pitch: Math.atan2(dy, Math.hypot(dx, dz)) * 57.3, dist: Math.hypot(dx, dy, dz), over: g.over, hp: g.p.hp, maxHp: g.p.maxHp, px: g.p.x - A.cx, pz: g.p.z - A.cz, kills: g.kills, enemies: __dsBench.state().enemyCount,
      riderShown: !!((a.player && a.player.visible) || (a.rig && a.rig.group.visible) || (a.boardG && a.boardG.visible) || (a._bRide && a._bRide.root.visible)), hud: ['dsui', 'minimap', 'testReset', 'feelTog', 'prompt', 'topleft', 'rideHud', 'banner'].filter(vis), line: vis('arenaLine'), drawn: __ds.fusionFx.drawn, seen: __seen }; })())`));
  console.log('state', JSON.stringify(v));
  check(v.t - t0 >= 9.5, 'about 10 s of play (' + (v.t - t0).toFixed(1) + ' s of game time)');
  check(v.pitch > 57 && v.pitch < 63, 'the camera looks down at about 60 degrees (' + v.pitch.toFixed(1) + ')');
  check(!v.riderShown, 'the rider is hidden'); check(!v.over && v.hp === v.maxHp, 'the rider is whole and the run goes on'); check(Math.hypot(v.px, v.pz) < 0.01, 'the anchor stays at the centre');
  check(v.hud.length === 0, 'no HUD, minimap, FEEL or test-drop button (' + v.hud.join(',') + ')'); check(v.line, 'the arena line is shown');
  check(v.kills > 0, 'the summons killed ' + v.kills); check(v.enemies > 0, 'the horde keeps coming (' + v.enemies + ' in the ring)');
  check(Object.keys(v.seen).length >= 2 && (v.drawn['cast:drop'] || 0) + (v.drawn['cast:plant'] || 0) > 0, 'the attacks drew their effects: ' + JSON.stringify(v.seen) + ' ' + JSON.stringify(v.drawn));
  check(JSON.parse(await ev('JSON.stringify(__dsBench.setArena({ on: false }))')).on === false, 'setArena({ on: false }) turns it off');
  await wait(1500); check(await ev('!document.body.classList.contains("ds-arena")'), 'the arena look is gone when off');
  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} finally { await browser.close(); server.kill(); }
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
