// Every sound id the code can ask for is a file in the game's assets. The sound files are not in git: assets/sound is a link to the frozen app pack,
// and the dev server and the app builds lay the overlay (ASSETS_ADD, default app-web-next/assets-add) over it, so a file is found in the overlay first, then the pack.
// audio.js reads the overlay's manifest when there is one (serve.mjs serves it first). Skips when the pack is not on this machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PACK = join(ROOT, 'assets/sound/sound-1127');
const OVER = join(process.env.ASSETS_ADD || '/mnt/project-files/duel-summoner/app-web-next/assets-add', 'sound/sound-1127');
const have = existsSync(join(PACK, 'manifest.json'));
const skip = have ? false : 'the sound pack is not on this machine (assets/sound is kept out of git)';
const src = f => readFileSync(join(ROOT, 'src', f), 'utf8');

function load() {
  const manPath = existsSync(join(OVER, 'manifest.json')) ? join(OVER, 'manifest.json') : join(PACK, 'manifest.json');
  const man = JSON.parse(readFileSync(manPath, 'utf8')), codes = new Map();
  for (const e of man) { const L = codes.get(e.code) || []; L.push(e.file); codes.set(e.code, L); }
  // where audio.js load() fetches a file: the ride-surface loops as wav, the rest as ogg
  const rel = f => (/^(RC_|RS_)/.test(f) ? 'loops-wav/' + f + '.wav' : 'ogg/' + f + '.ogg');
  const found = f => existsSync(join(OVER, rel(f))) || existsSync(join(PACK, rel(f)));
  return { man, codes, files: new Set(man.map(e => e.file)), found };
}
const FILES = ['view/sound-director.js', 'view/sound-rules.js', 'view/music-context.js', 'view/audio.js', 'main.js'];
const LIT = /['"`]([A-Z]{2,3}\d{2,3}[a-z]?(?:_[0-9]+|_[a-z]+)?|[A-Z]{2}_[A-Z0-9_]*[A-Z0-9])['"`]/g;       // a code (SF012, NE01a, MU03, MD03_evening), a take (BK04_1) or a named code (NT_BELL, PT_DESERT_HUM)

test('every manifest row has its file', { skip }, () => {
  const { man, found } = load();
  assert.deepEqual(man.filter(e => !found(e.file)).map(e => e.file), []);
});

test('every code named in the sound code is in the manifest, with all its files', { skip }, () => {
  const { codes, files, found } = load(), bad = [];
  for (const f of FILES) for (const m of src(f).matchAll(LIT)) {
    const id = m[1], L = codes.get(id) || (files.has(id) ? [id] : null);
    if (!L) bad.push(f + ': ' + id + ' is not in the manifest'); else for (const x of L) if (!found(x)) bad.push(f + ': ' + id + ' has no file ' + x);
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('the music sets and their layers exist (music-context prefixes)', { skip }, () => {
  const { files } = load(), bad = [];
  for (const m of src('view/music-context.js').matchAll(/['"`]([A-Z]{2}\d{2}_[a-z]+_)['"`]/g)) if (![...files].some(f => f.startsWith(m[1]))) bad.push(m[1]);
  assert.deepEqual(bad, []);
});

test('the ids built in code exist: ride surfaces, park materials, desert arena bosses, prop knocks', { skip }, () => {
  const { codes, found } = load(), need = new Set();
  // the carve: four loops per surface (audio.js carve), one surface per map (main.js CARVE, sand when none)
  const carve = /const CARVE = (\{[^}]*\})/.exec(src('main.js')); assert.ok(carve, 'main.js CARVE');
  for (const s of new Set(Object.values(JSON.parse(carve[1].replace(/'/g, '"').replace(/([{,]\s*)([a-z][\w-]*)\s*:/g, '$1"$2":'))).concat('sand'))) for (const p of ['RC_%_S', 'RC_%_M', 'RC_%_F', 'RS_%']) need.add(p.replace('%', s.toUpperCase()));
  const D = src('view/sound-director.js');
  // park lips, landings and grind loops: every material the director knows (mat())
  const mats = /in \{ ([A-Z]+: 1(?:, [A-Z]+: 1)*) \}/.exec(D); assert.ok(mats, 'director mat()');
  for (const m of mats[1].match(/[A-Z]+/g)) for (const p of ['LP_', 'LD_', 'GL_']) need.add(p + m);
  // the desert arena bosses (BOSS table): every part a clip can name, its arrival and its fall (a boss's own general tell is optional: the Arbiter's falls back to the gate's SF064)
  const B = /const BOSS = \{([\s\S]*?)\};\n/.exec(D); assert.ok(B, 'director BOSS');
  for (const line of B[1].split('\n')) { const k = /k: '([A-Z]+)'/.exec(line); if (!k) continue;
    const body = line.replace(/v: '[A-Z_]+'/, ''); for (const w of body.match(/'([A-Z]+)'/g) || []) { const part = w.slice(1, -1); if (part !== k[1]) need.add('BS_' + k[1] + '_' + part); }
    for (const s of ['CHUNK', 'DIE']) need.add('BS_' + k[1] + '_' + s); }
  for (const s of ['RISE', 'DAIS', 'STONES', 'OPEN', 'HUM']) need.add('PT_DESERT_' + s);
  for (const k of ['JAR', 'BALE', 'STOOL']) need.add('PR_' + k + '_KNOCK');
  const bad = [];
  for (const id of need) { const L = codes.get(id); if (!L) bad.push(id + ' is not in the manifest'); else for (const f of L) if (!found(f)) bad.push(id + ' has no file ' + f); }
  assert.deepEqual(bad, []);
});
