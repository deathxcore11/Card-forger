// The offline ride: a copy of the game (a DEV build, the bench and test=custom work) that boots from a double-clicked file (file://, no server), so the level editor
// saved on a PC can open ride/index.html?test=custom in a frame for "Ride it" (the ds-park messages, src/core/bench.js).
// From disk a page may not load module scripts, fetch or XHR its own files, or run a service worker. So:
//   ride/index.html          the game's page, its module scripts replaced by one classic script
//   ride/game.js             src/main.js and everything it imports (and the page's inline module), bundled by esbuild into one classic script (no import/export)
//   ride/offline-shim.js     answers fetch / XMLHttpRequest / img and audio src for the packed files (tools/offline-ride-shim.js)
//   ride/pack/index.js       which pack holds which file
//   ride/pack/p-NN.js        the assets as base64 (gzip where it pays), each file under 12 MB (an artifact file may be 16 MB, a PC copy 25 MB), so the same ride
//                            serves from disk and online (the Bible's ride: offline-shim.js answers same-origin packed paths too)
//   ride/assets/boards/      the board scripts, as files (the game adds them as classic script tags, which work from disk)
//   ride/palettes/<id>.json  each built-in palette as JSON (open-desert.json), the editor's palette file
//   ride/vendor, ride/src/...  the page's classic scripts and style sheet, as they are
// Packed: every model (assets/models), the sound pack's lists, the loops, every effect, and the desert's music (MU03_*) and ambience (AM_*); the other music is left out
// and answers 404, so the game plays without it. The fused-body runtime (assets/models/blocks/runtime) is bundled into game.js and its recipe files packed.
//   node tools/offline-ride.mjs <out folder> [--assets dir] [--overlay dir] [--all-music]
// esbuild (0.28) is needed: ESBUILD_DIR=<a folder whose node_modules holds esbuild>, or esbuild installed beside the repo. Nothing here is in a player build.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { execSync } from 'node:child_process';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const ALL_MUSIC = args.includes('--all-music'); if (ALL_MUSIC) args.splice(args.indexOf('--all-music'), 1);
const ASSETS = opt('--assets') || join(ROOT, 'assets');
const OVERLAY = opt('--overlay') || process.env.ASSETS_ADD || '/mnt/project-files/duel-summoner/app-web-next/assets-add';       // the same overlay of new files serve.mjs puts first
const OUT = args[0]; if (!OUT) { console.error('usage: node tools/offline-ride.mjs <out folder> [--assets dir] [--overlay dir] [--all-music]'); process.exit(2); }
const RIDE = join(OUT, 'ride'), PACK_MAX = 11.5 * 1000 * 1000, FILE_MAX = 12 * 1000 * 1000;

function loadEsbuild() {
  const tries = [process.env.ESBUILD_DIR, ROOT, join(ROOT, '..'), process.cwd()].filter(Boolean);
  for (const d of tries) { try { return createRequire(join(d, 'noop.js'))('esbuild'); } catch (e) { /* next */ } }
  console.error('esbuild not found. In a scratch folder outside the repo: npm i --no-save esbuild@0.28, then ESBUILD_DIR=<that folder> node tools/offline-ride.mjs ...'); process.exit(2);
}

// ---- 1. the page ----
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const inlineRe = /<script type="module">([\s\S]*?)<\/script>/g, inline = [...html.matchAll(inlineRe)].map(m => m[1]);
const moduleSrc = [...html.matchAll(/<script type="module" src="([^"]+)"><\/script>/g)].map(m => m[1]);
if (!moduleSrc.includes('src/main.js')) throw new Error('index.html no longer loads src/main.js as a module: the tool needs a look');
const classic = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]), sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
let page = html.replace(inlineRe, '').replace(/<script type="module" src="[^"]+"><\/script>\n?/g, '');
page = page.replace('<head>', '<head>\n<!-- the offline ride (tools/offline-ride.mjs): the assets come from pack/, answered by offline-shim.js -->\n<script src="pack/index.js"></script><script src="offline-shim.js"></script>');
page = page.replace('</body>', '<script src="game.js" defer></script>\n</body>');
if (/type="module"/.test(page)) throw new Error('a module script is left in the page');

// ---- 2. the bundle ----
const runtimeFile = () => { for (const r of [OVERLAY, ASSETS]) { const f = join(r, 'models', 'blocks', 'runtime', 'block-runtime.mjs'); if (existsSync(f)) return f; } console.warn('no fused-body runtime: Fusions fall back to their parents\' models'); return null; };
const esbuild = loadEsbuild();
const entry = moduleSrc.map(s => `import './${s}';`).join('\n');       // the page's module scripts in their order, after its inline modules (the build label and the full-screen button, which wait on nothing)
const plugin = { name: 'offline', setup(b) {
  b.onResolve({ filter: /^ds-inline-\d+$/ }, a => ({ path: a.path, namespace: 'ds-inline' }));
  b.onLoad({ filter: /.*/, namespace: 'ds-inline' }, a => ({ contents: inline[+a.path.split('-').pop()], loader: 'js', resolveDir: ROOT }));
  b.onResolve({ filter: /^\/src\// }, a => ({ path: join(ROOT, a.path) }));       // fxlab's root-relative imports
  b.onLoad({ filter: /[\\/]src[\\/]view[\\/]chimera\.js$/ }, a => { const t = readFileSync(a.path, 'utf8'), rt = runtimeFile();       // the fused-body runtime is bundled in (a page from disk cannot import a module); its recipe files come from the packs
    const r = t.split("import('../../' + BASE + 'block-runtime.mjs')").join(rt ? 'import(' + JSON.stringify(rt) + ')' : "Promise.reject(new Error('the block runtime is not in the offline ride'))");
    if (r === t) throw new Error('chimera.js changed: its block runtime import was not found'); return { contents: r, loader: 'js' }; });
} };
const res = await esbuild.build({ stdin: { contents: inline.map((_, i) => `import 'ds-inline-${i}';`).join('\n') + '\n' + entry, resolveDir: ROOT, sourcefile: 'offline-entry.js' },
  bundle: true, format: 'esm', write: false, target: 'chrome100', charset: 'utf8', legalComments: 'none', logLevel: 'warning', plugins: [plugin] });
let code = res.outputFiles[0].text;
if (/^\s*(import|export)\b[^(]/m.test(code)) throw new Error('the bundle still has an import or export statement');
if (/\bimport\s*\(/.test(code)) throw new Error('the bundle still has a dynamic import(): ' + code.match(/.{60}\bimport\s*\(.{60}/)[0]);
code = '// Duel Summoner, the offline ride (tools/offline-ride.mjs): src/main.js and its imports in one classic script. A DEV build.\n(async () => {\n"use strict";\n' + code + '\n})().catch(e => { console.error(e); });\n';

// ---- 3. the files ----
const merged = sub => {       // relative path -> source file, the overlay's own first (as serve.mjs)
  const m = new Map(); for (const r of [ASSETS, OVERLAY]) { const d = join(r, sub); if (!existsSync(d)) continue;
    const walk = p => { for (const n of readdirSync(p)) { const f = join(p, n), st = statSync(f); if (st.isDirectory()) walk(f); else m.set(relative(join(r, sub), f).split(sep).join('/'), f); } }; walk(d); }
  return m; };
const models = merged('models'), sound = merged('sound'), boards = merged('boards');
if (!models.size) throw new Error('no models under ' + join(ASSETS, 'models'));
// the sound: the lists, the loops, every effect, the desert's music and ambience. The rest of the music answers 404 (the game plays on without it).
const SND = 'sound-1127/', man = sound.has(SND + 'manifest.json') ? JSON.parse(readFileSync(sound.get(SND + 'manifest.json'), 'utf8')) : [];
const groupOf = new Map(man.map(e => [e.file, e.group]));
const soundKeep = (rel, f) => { if (!rel.startsWith(SND)) return false; const n = rel.slice(SND.length); if (!/\//.test(n)) return /\.json$/.test(n);
  const b = n.replace(/^.*\//, '').replace(/\.[a-z0-9]+$/i, ''); if (!groupOf.has(b)) return false;
  return ALL_MUSIC || groupOf.get(b) !== 'music' || /^(MU03_|AM_)/.test(b); };
const files = []; for (const [rel, f] of models) files.push(['assets/models/' + rel, f, 'models']);
for (const n of ['chimera.js', 'fusion.js']) files.push(['src/lab/' + n, join(ROOT, 'src', 'lab', n), 'models']);       // the lab's fused-body recipes, fetched as text by src/view/chimera.js
let soundAll = 0, soundIn = 0; const dropped = [];
for (const [rel, f] of sound) { const sz = statSync(f).size; soundAll += sz; if (soundKeep(rel, f)) { soundIn += sz; files.push(['assets/sound/' + rel, f, 'sound']); } else dropped.push(rel); }

rmSync(RIDE, { recursive: true, force: true }); mkdirSync(join(RIDE, 'pack'), { recursive: true });
const packs = [], index = {}; let cur = null, raw = 0;
const flush = () => { if (!cur || !cur.n) return; const name = 'p-' + String(packs.length).padStart(2, '0') + '.js', n = packs.length;
  writeFileSync(join(RIDE, 'pack', name), '__dsPack(' + n + ',{\n' + cur.parts.join(',\n') + '\n});\n'); packs.push(name); cur = null; };
let kind = null;
for (const [key, f, k] of files) {
  if (k !== kind) { flush(); kind = k; }       // models and sound in their own packs (a ride that never sounds loads no sound pack)
  const b = readFileSync(f); raw += b.length; const z = gzipSync(b, { level: 9 }), useZ = z.length < b.length * 0.9, data = (useZ ? z : b).toString('base64');
  const part = JSON.stringify(key) + ':"' + data + '"';
  if (cur && cur.bytes + part.length > PACK_MAX) flush();
  if (!cur) cur = { parts: [], bytes: 40, n: 0 };
  cur.parts.push(part); cur.bytes += part.length + 2; cur.n++; index[key] = [packs.length, useZ ? 'g' : 'r'];
}
flush();
let commit = ''; try { commit = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim() + (execSync('git status --porcelain -- src index.html', { cwd: ROOT }).toString().trim() ? ' (with uncommitted changes)' : ''); } catch (e) { commit = 'unknown'; }
writeFileSync(join(RIDE, 'pack', 'index.js'), '// which pack holds which file (tools/offline-ride.mjs)\nwindow.__dsPackIndex = ' + JSON.stringify({ packs, files: index, inline: { 'COMMIT.txt': commit + '\n' } }) + ';\n');
writeFileSync(join(RIDE, 'index.html'), page); writeFileSync(join(RIDE, 'game.js'), code); writeFileSync(join(RIDE, 'COMMIT.txt'), commit + '\n');
copyFileSync(join(ROOT, 'tools', 'offline-ride-shim.js'), join(RIDE, 'offline-shim.js'));
for (const p of classic.concat(sheets)) { mkdirSync(dirname(join(RIDE, p)), { recursive: true }); copyFileSync(join(ROOT, p), join(RIDE, p)); }
for (const [rel, f] of boards) { const t = join(RIDE, 'assets', 'boards', rel); mkdirSync(dirname(t), { recursive: true }); copyFileSync(f, t); }
// the palettes: the JSON of each built-in palette (src/data/palettes), ride/palettes/<id>.json, for the level editor to read as it reads the sizes
{ const { PALETTES } = await import(pathToFileURL(join(ROOT, 'src', 'data', 'palettes', 'index.js')).href); mkdirSync(join(RIDE, 'palettes'), { recursive: true });
  for (const [id, p] of Object.entries(PALETTES)) writeFileSync(join(RIDE, 'palettes', id + '.json'), JSON.stringify(p, null, 1) + '\n'); }

// ---- 4. what was written ----
const list = []; const walk = p => { for (const n of readdirSync(p)) { const f = join(p, n), st = statSync(f); if (st.isDirectory()) walk(f); else list.push([relative(OUT, f), st.size]); } }; walk(RIDE);
const big = list.filter(([, s]) => s > FILE_MAX); if (big.length) throw new Error('a file over 12 MB: ' + big.map(x => x[0]).join(', '));
const mb = n => (n / 1e6).toFixed(1) + ' MB';
console.log('ride written to ' + RIDE + ': ' + list.length + ' files, ' + mb(list.reduce((s, [, n]) => s + n, 0)) + '; game.js ' + mb(code.length));
console.log('packed ' + Object.keys(index).length + ' files (' + mb(raw) + ' raw) in ' + packs.length + ' packs: ' + packs.map(p => p + ' ' + mb(statSync(join(RIDE, 'pack', p)).size)).join(', '));
console.log('sound: ' + mb(soundIn) + ' of ' + mb(soundAll) + ' packed; ' + dropped.length + ' sound files left out (music other than the desert\'s' + (ALL_MUSIC ? '' : '; --all-music keeps it') + ')');
