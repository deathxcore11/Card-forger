// The straight drop in a real browser, the way the test tool loads it: the game in an iframe, a controller connected, the address carrying go=1.
// The rule under test: on a bench visit, while the game is in play no title and no menu is ever drawn; the HUD is. And with no bench word the title shows as before.
// Usage: node test/browser-bench-drop.mjs [outDir] [only]   (needs the playwright package; the game's files are served by serve.mjs on PORT, default 8793)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { encodeSetup } from '../src/core/bench.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = fileURLToPath(new URL('..', import.meta.url)), port = Number(process.env.PORT || 8793), out = process.argv[2] || join(tmpdir(), 'ds-bench-drop'), only = process.argv[3] || '';
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
process.on('exit', () => { try { server.kill(); } catch {} });
const wait = ms => new Promise(r => setTimeout(r, ms));

// a controller the page can see: navigator.getGamepads() gives one connected standard pad with this id; window.__padPress(i, ms) holds a button, __padAxis(i, v) pushes a stick
const fakePad = id => `(() => { const b = () => ({ pressed: false, touched: false, value: 0 }), pad = { id: ${JSON.stringify(id)}, index: 0, connected: true, mapping: 'standard', timestamp: 0, buttons: Array.from({ length: 17 }, b), axes: [0, 0, 0, 0], vibrationActuator: null };
  navigator.getGamepads = () => [pad, null, null, null]; window.__pad = pad;
  window.__padPress = (i, ms) => { pad.buttons[i] = { pressed: true, touched: true, value: 1 }; pad.timestamp = performance.now(); setTimeout(() => { pad.buttons[i] = b(); pad.timestamp = performance.now(); }, ms || 120); };
  window.__padAxis = (i, v) => { pad.axes[i] = v; pad.timestamp = performance.now(); };
  window.addEventListener('load', () => { try { const e = new Event('gamepadconnected'); e.gamepad = pad; window.dispatchEvent(e); } catch (e) {} }); })();`;
const REAL = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', MIC = 'Yeti Orb (Vendor: 046d Product: 0af0)';

// what is on the screen, read from the page's own elements (no test hook is needed for it)
const LOOK = `(() => { const shown = e => { if (!e) return false; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; }, $ = id => document.getElementById(id), kit = $('dsui'),
  has = q => !!kit && shown(kit) && [...kit.querySelectorAll(q)].some(shown), D = window.__ds, k = D && D.kit && D.kit();
  return { mode: document.body.dataset.mode, kitOn: document.body.classList.contains('kit-on'), kitHud: document.body.classList.contains('kit-hud'), cur: k && k.ui ? k.ui.cur : null,
    titleRows: !!kit && shown(kit) && !!k && k.ui.cur === 'title', legacy: ['startScreen', 'menuScreen', 'metaScreen'].filter(id => shown($(id)) && $(id).classList.contains('on')), pauseScreen: shown($('pauseScreen')) && $('pauseScreen').classList.contains('on'),
    hudHand: !!kit && shown(kit) && document.body.classList.contains('kit-hud') && !!k && k.ui.cur === 'hud', loading: shown($('loadingScreen')) && $('loadingScreen').classList.contains('on'), bench: typeof window.__dsBench, state: window.__dsBench ? (s => ({ place: s.dropped, rider: s.rider, hand: s.hand.map(h => h.id + '@' + h.level), enemies: s.enemyCount, rules: s.rules }))(window.__dsBench.state()) : null }; })()`;
const inPlayClean = L => L.mode === 'play' && !L.kitOn && L.kitHud && !L.titleRows && !L.legacy.length && L.hudHand && L.cur === 'hud';

const results = [], fails = [];
// one browser for each scene, and a scene whose browser died (a software browser on a shared machine runs out of memory now and then) is run again, up to three times
async function scene(name, o) { if (only && !name.includes(only)) return; for (let n = 1; n <= 3; n++) { const r = await once(name, o).catch(e => ({ died: String(e) })); if (!r.died) return; console.log('     (' + name + ': the browser died, try ' + n + ')'); await wait(4000); } results.push({ name, ok: false }); fails.push(name); console.log('FAIL ' + name + '  the browser died three times'); }
async function once(name, { query, pad, top, steps, expect = inPlayClean, ua, lids }) {
  const browser = await chromium.launch(); let died = false; browser.on('disconnected', () => { died = true; });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, ...(ua ? { userAgent: ua } : {}) }); if (pad) await ctx.addInitScript(fakePad(pad));
  if (lids) await ctx.addInitScript(`{ const st = window.setTimeout; window.setTimeout = function (f, d, ...a) { return st.call(window, f, d === 210 || d === 640 ? ${lids} : d, ...a); }; }`);       // the kit's screen change (its lids close for 210 or 640 ms) made to land this late: on a real machine the run begins inside that time, in this slow browser it would not
  await ctx.addInitScript(`window.__seen = []; setInterval(() => { try { const b = document.body; if (b && b.dataset.mode === 'play' && (b.classList.contains('kit-on') || (window.__ds && window.__ds.kit && window.__ds.kit() && window.__ds.kit().ui.cur !== 'hud' && getComputedStyle(document.getElementById('dsui')).display !== 'none'))) window.__seen.push(Math.round(performance.now())); } catch (e) {} }, 50);`);       // every 50 ms: was a menu on the screen while the game was in play?
  const page = await ctx.newPage(), errs = []; page.on('pageerror', e => { if (!/Pointer Lock|pointer lock/.test(String(e))) errs.push(String(e).slice(0, 200)); });
  const url = 'http://127.0.0.1:' + port + '/index.html' + query; let F;
  if (top || process.env.TOP) { await page.goto(url, { waitUntil: 'load', timeout: 180000 }); F = page.mainFrame(); }
  else { await page.goto('http://127.0.0.1:' + port + '/start.html', { waitUntil: 'load' });       // the tool's way: a page of the same site holds the game in a frame, sets its address, and gives it the focus once loaded
    await page.evaluate(u => { document.body.innerHTML = '<iframe id="game" allow="gamepad; fullscreen" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>'; const f = document.getElementById('game'); f.addEventListener('load', () => f.contentWindow.focus()); f.src = u; }, url);
    await page.waitForFunction(() => { const f = document.getElementById('game'); return f && f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentWindow.location.href !== 'about:blank'; }, null, { timeout: 180000 }); F = page.frames().find(f => f !== page.mainFrame()); }
  const look = () => F.evaluate(LOOK), until = async (fn, ms = 240000) => { const t0 = Date.now(); let L; do { L = await look().catch(() => null); if (L && fn(L)) return L; await wait(700); } while (Date.now() - t0 < ms); return L; };
  const api = { page, F: () => F, look, until, wait, ev: (s, a) => F.evaluate(s, a), press: (i, ms) => F.evaluate(([i, ms]) => window.__padPress(i, ms), [i, ms]),
    reload: async q => { await page.evaluate(u => { document.getElementById('game').src = u; }, 'http://127.0.0.1:' + port + '/index.html' + q); await wait(1500); await page.waitForFunction(() => { const f = document.getElementById('game'); return f.contentDocument && f.contentDocument.readyState === 'complete'; }, null, { timeout: 180000 }); F = page.frames().find(f => f !== page.mainFrame()); } };
  let L = null, note = ''; page.on('crash', () => { died = true; });
  try { note = (await steps(api)) || ''; L = await look(); } catch (e) { note = 'STEP ERROR ' + String(e).slice(0, 300); L = await look().catch(() => null); }
  if (died || /Target crashed|has been closed/.test(note)) { await browser.close().catch(() => {}); return { died: note || 'closed' }; }
  const seen = await F.evaluate(() => window.__seen.length).catch(e => { errs.push('seen: ' + String(e).slice(0, 120)); return -1; }), ok = !!L && expect(L) && !/ERROR|FAIL/.test(note) && (expect !== inPlayClean || seen === 0) && !errs.length;
  await page.screenshot({ path: join(out, name + '.png'), timeout: 180000 }).catch(() => {});
  results.push({ name, ok, note, menuSeenInPlay: seen, look: L, errs }); if (!ok) fails.push(name);
  console.log((ok ? 'ok   ' : 'FAIL ') + name + '  ' + JSON.stringify({ note, menuSeenInPlay: seen, look: L, errs }));
  await browser.close().catch(() => {}); return {};
}
const play = L => L.mode === 'play' && L.bench === 'object';
const DROP = '?debug=1&go=1&map=desert&at=desert-vendor-18', CODE = encodeSetup({ rider: 'wend', test: 'test-park', rules: { god: true } });

await scene('drop-no-pad', { query: DROP, steps: async t => { await t.until(play); await t.wait(4000); } });
await scene('drop-run-begins-before-the-title-lands', { query: DROP, lids: 15000, steps: async t => { await t.until(play); await t.ev(() => { window.__ds.freeze(true); }); await t.wait(17000); } });       // THE fault of 1 Dec: the title asked for at start-up landed after the run had begun
await scene('title-asked-then-play', { query: DROP, steps: async t => { await t.until(play); await t.ev(() => { const D = window.__ds; D.setMode('start'); D.menus.showMain(); D.setMode('play'); }); await t.wait(2500); } });       // the same fault by hand: a title on its way in when play begins
await scene('drop-real-pad-buttons', { query: DROP, pad: REAL, steps: async t => {       // a real controller pressed in the run: A, B, X, Y, the d-pad, the bumpers and Select never bring a menu
  await t.until(play); await t.wait(1500); for (const b of [0, 1, 2, 3, 13, 5]) { await t.press(b, 6000); await t.wait(7000); }
  const L = await t.look(); if (L.mode === 'pause' || L.pauseScreen) return 'FAIL a face button paused'; await t.ev(() => { if (window.__ds.mode() !== 'play') window.__ds.setMode('play'); }); await t.wait(1500); } });
await scene('pad-a-held-while-loading', { query: DROP, pad: REAL, steps: async t => {       // A is down from the first moment (a button held, or a device that reports one): the title takes it as Choose just as the run begins
  await t.ev(() => { window.__pad.buttons[0] = { pressed: true, touched: true, value: 1 }; }); await t.until(play); await t.wait(1500); await t.ev(() => { window.__pad.buttons[0] = { pressed: false, touched: false, value: 0 }; }); await t.wait(1500); } });
await scene('drop-fake-pad', { query: DROP, pad: MIC, steps: async t => { await t.until(play); await t.wait(1500); for (const b of [0, 1, 3]) { await t.press(b, 6000); await t.wait(7000); } await t.ev(() => { if (window.__ds.mode() !== 'play') window.__ds.setMode('play'); }); await t.wait(1500); } });
await scene('owner-address-test-park', { query: '?test=test-park&debug=1&go=1&arrive=1&rider=wend&setup=' + CODE, pad: MIC, steps: async t => { await t.until(play); await t.wait(3000); } });
await scene('owner-address-gym', { query: '?gym=1&debug=1&go=1&arrive=1&rider=wend&setup=' + encodeSetup({ rider: 'wend', rules: { god: true } }), pad: REAL, steps: async t => { await t.until(play); await t.wait(3000); } });
await scene('drop-again-three-reloads', { query: DROP, pad: REAL, steps: async t => { await t.until(play); for (const q of [DROP + '&hand=ember-wyvern@5', '?test=test-park&debug=1&go=1', DROP + '&god=1&time=evening&diff=hard']) { await t.reload(q); const L = await t.until(play); if (!L || !inPlayClean(L)) return 'FAIL after reload ' + q + ' ' + JSON.stringify(L); await t.wait(1500); } } });
await scene('reset-in-run-three-times', { query: DROP, pad: REAL, steps: async t => { await t.until(play); for (let i = 0; i < 3; i++) { await t.ev(() => { window.__dsBench.reset(); }); await t.wait(2500); const L = await t.until(L => play(L) && !L.loading); if (!inPlayClean(L)) return 'FAIL reset ' + i + ' ' + JSON.stringify(L); } } });
await scene('loadbuild-in-run-three-times', { query: DROP, pad: REAL, steps: async t => { await t.until(play); for (const s of [{ at: 'desert-chest-01', hand: [{ name: 'ember-wyvern', level: 4 }] }, { at: 'desert-rival-19', rules: { god: true } }, { at: 'desert-vendor-18', time: 'evening', diff: 'hard' }]) { await t.ev(c => { window.__dsBench.loadBuild(c); }, encodeSetup(s)); await t.wait(2500); const L = await t.until(L => play(L) && !L.loading && L.state && L.state.place === s.at); if (!L || !inPlayClean(L)) return 'FAIL loadBuild ' + JSON.stringify(L); } } });
await scene('reset-and-loadbuild-from-title', { query: '?debug=1&profile=test', pad: REAL, steps: async t => {       // the title is up (no go): a bench run started from it, three ways, with the menu mid-move
  let L = await t.until(L => L.mode === 'start' && L.bench === 'object' && L.kitOn); if (!L || !L.titleRows) return 'FAIL no title first ' + JSON.stringify(L);
  await t.ev(() => { window.__ds.kit().ui.press('A'); });       // A on Play: the next menu page is on its way in
  await t.ev(() => { window.__dsBench.reset(); }); await t.wait(2500); L = await t.until(L => play(L) && !L.loading); if (!inPlayClean(L)) return 'FAIL reset from title ' + JSON.stringify(L);
  await t.ev(() => { window.__ds.setMode('start'); window.__ds.menus.showMain(); }); await t.wait(1200); L = await t.look(); if (L.mode !== 'start' || !L.titleRows) return 'FAIL the title did not come back ' + JSON.stringify(L);
  await t.ev(c => { window.__dsBench.unlockAll(); window.__dsBench.resetSave(); window.__dsBench.loadBuild(c); }, encodeSetup({ at: 'desert-chest-01' })); await t.wait(2500); L = await t.until(L => play(L) && !L.loading); if (!inPlayClean(L)) return 'FAIL loadBuild from title ' + JSON.stringify(L); await t.wait(1500); } });
await scene('live-spawn-sethand', { query: DROP, pad: REAL, steps: async t => { await t.until(play); const r = await t.ev(() => [window.__dsBench.spawn('enemy', 'husk', 6), window.__dsBench.setHand('ember-wyvern+cinder-hatchling@10,rune-apprentice@10')]); await t.wait(2500); if (r[0] !== 6 || r[1] !== 2) return 'FAIL live calls ' + JSON.stringify(r); } });
await scene('pause-then-resume', { query: DROP, pad: REAL, steps: async t => { await t.until(play); await t.wait(1000); await t.ev(() => { window.__padPress(9, 60000); }); let L = await t.until(L => L.mode === 'pause', 40000); await t.ev(() => { window.__pad.buttons[9] = { pressed: false, touched: false, value: 0 }; }); if (!L || L.mode !== 'pause' || !L.kitOn) return 'FAIL Start did not pause ' + JSON.stringify(L); await t.wait(12000); await t.ev(() => { window.__padPress(9, 60000); }); L = await t.until(L => L.mode === 'play', 40000); await t.ev(() => { window.__pad.buttons[9] = { pressed: false, touched: false, value: 0 }; }); await t.wait(1500); if (!L || L.mode !== 'play') return 'FAIL Start did not resume'; } });
await scene('no-words-title', { query: '?x=1', pad: REAL, expect: L => L.mode === 'start' && L.kitOn && L.titleRows && L.bench === 'undefined', steps: async t => { await t.until(L => L.mode === 'start' && L.kitOn && L.titleRows); await t.wait(1500); } });
await scene('no-words-title-top', { query: '?x=1', top: true, expect: L => L.mode === 'start' && L.kitOn && L.titleRows && L.bench === 'undefined', steps: async t => { await t.until(L => L.mode === 'start' && L.kitOn && L.titleRows); await t.wait(1000); } });

server.kill();
console.log('\n' + results.length + ' scenes, ' + fails.length + ' failed' + (fails.length ? ': ' + fails.join(', ') : '') + '. Shots in ' + out);
process.exit(fails.length ? 1 : 0);
