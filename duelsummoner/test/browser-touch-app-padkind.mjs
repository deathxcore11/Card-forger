// The game inside the app when the app names a pad kind at boot with no controller attached (window.DS_PAD.kind is set before the page's own script runs), on a
// WebView whose pointer query does not say "coarse" (a handheld with built-in controls answers so). The kit's touch buttons must be on screen in a run all the same;
// a real controller button (through the app's bridge) puts them away; the next touch brings them back.   node test/browser-touch-app-padkind.mjs [outdir]
// Needs playwright (PLAYWRIGHT_DIR points at a node_modules folder that holds it when it is not installed beside the test).
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire((process.env.PLAYWRIGHT_DIR || '/opt/node-tools/node_modules') + '/'); const { chromium } = require('playwright');
const out = process.argv[2] || '/tmp/ds-touch-app-padkind'; mkdirSync(out, { recursive: true }); const wait = ms => new Promise(r => setTimeout(r, ms));
const root = fileURLToPath(new URL('..', import.meta.url)), port = 8794;
const server = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }); await wait(600);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }); let bad = 0;
const fail = why => { bad++; console.log('FAIL', why); };
const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 CardStashyDS' });
await ctx.addInitScript(() => { window.DS_PAD = { kind: 'xbox' }; const mm = window.matchMedia.bind(window); window.matchMedia = q => (/pointer:\s*coarse/.test(q) ? { matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q)); });
const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page); await page.goto('http://127.0.0.1:' + port + '/?play=1&seed=3'); await page.waitForFunction('!!window.__ds', null, { timeout: 60000 });
await page.evaluate(`(async()=>{ const D = __ds; D.start(); await new Promise(r => setTimeout(r, 4000)); D.game.god = true; D.game.opts.offers = false; return 1; })()`);
const read = () => page.evaluate(`(()=>{ const sr = document.getElementById('dsui').shadowRoot, tc = sr.querySelector('[data-tc]'), on = !!tc && getComputedStyle(tc).display !== 'none';
  const shown = tc ? [...tc.querySelectorAll('[data-tb]')].filter(e => on && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map(e => e.dataset.tb) : [];
  return { on, shown, kind: window.DS_PAD && window.DS_PAD.kind, body: document.body.className, pad: (sr.querySelector('.dsui') || {}).className }; })()`);
let s = await read(); await page.screenshot({ path: join(out, 'boot.png') });
if (s.kind !== 'xbox') fail('the app\'s pad kind was lost (' + s.kind + ')');
if (!s.on) fail('the touch layer is not shown in a run with the pad kind preset and no controller (' + s.pad + ')');
for (const t of ['ollie', 'flip', 'grab', 'action', 'boost']) if (!s.shown.includes(t)) fail(t + ' is not on screen');
if (!/\btouch\b/.test(s.body)) fail('the prompts are not the touch ones (body: ' + s.body + ')');
// a real controller button through the app's bridge: the layer goes away
await wait(700); await page.evaluate(`window.DS_PAD.press('a', 'down')`); await wait(400); await page.evaluate(`window.DS_PAD.press('a', 'up')`); await wait(400);
s = await read(); if (s.on) fail('a controller button did not put the touch layer away'); await page.screenshot({ path: join(out, 'pad.png') });
// the next touch brings it back
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 500, y: 120, id: 1 }] }); await wait(150); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(500);
s = await read(); if (!s.on) fail('a touch after the controller did not bring the touch layer back (' + s.pad + ')'); await page.screenshot({ path: join(out, 'touch-again.png') });
console.log(bad ? bad + ' FAILED' : 'PASS: pad kind preset, no controller: touch buttons shown; a pad press hides them; a touch brings them back', out);
await browser.close(); server.kill(); process.exit(bad ? 1 : 0);
