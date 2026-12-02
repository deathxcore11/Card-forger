// The owner's rule (2 Dec): a model that was replaced is no longer in the game or the code. Every duelist rides, stands and is shown in its d2- look through one
// path (src/data/court.js riderModel), with its skins d2-<id>-1..10 as the kit's suits name them; no older look is loaded or kept as a fallback.
// List of what was removed and why: builder-notes/old-models-removed-1202.md in the Library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as COURT from '../src/data/court.js';       // (a namespace: on the old code each test still runs and fails on its own)
import { CAST } from '../src/data/duelists.gen.js';
import { NEW_MODEL_IDS } from '../src/data/models-new.gen.js';

const riderModel = (id, k) => (COURT.riderModel ? COURT.riderModel(id, k) : null);
const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const files = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : /\.m?js$/.test(n) ? [p] : []; });

test('every duelist of the cast has its d2- look and ten skins, by one path', () => {
  assert.equal((COURT.RIDER_IDS || []).length, CAST.length); assert.equal(CAST.length, 31); const LOOK_SKINS = COURT.LOOK_SKINS; assert.equal(LOOK_SKINS, 10);
  for (const d of CAST) {
    assert.equal(riderModel(d.id), 'd2-' + d.id, d.id); assert.equal(riderModel(d.id), d.model, d.id);
    for (let k = 1; k <= LOOK_SKINS; k++) assert.equal(riderModel(d.id, k), 'd2-' + d.id + '-' + k);
    assert.equal(riderModel(d.id, 11), 'd2-' + d.id); assert.equal(riderModel(d.id, -1), 'd2-' + d.id);
  }
  assert.equal(riderModel('nobody'), null);
});

test('the kit shows each duelist in the same looks the run draws (suit i is riderModel(id, i))', () => {
  const root = {}; new Function('globalThis', 'window', readFileSync(join(SRC, 'ui/kit/dsui-data.js'), 'utf8'))(root, root);
  for (const d of root.DSUI.data.duelists) d.suits.forEach((s, i) => assert.equal(s.id, riderModel(d.id, i), d.id + ' suit ' + i));
});

test('no replaced model is loaded or named in src/', () => {
  const bad = [];
  const old = [/\bkaelRide\b/, /duelist-(kael|mira)-anim/, /mon-ember-wyvern-f1-rig/, /\.ewv\.b64/, /['"]r-(kael|mira|vesh|oren|tessa|juno|corvin|pell|ilse|rook|saba|brann|quill|sorrel|hale|straw)(-\d)?['"]/, /['"]practice['"]/];
  const duelIds = new Set(CAST.map(d => d.id));
  for (const p of files(SRC)) {
    const rel = p.slice(SRC.length).replace(/\\/g, '/'); if (/\.gen\.js$/.test(rel)) continue;       // generated lists of files present in the pack
    const text = readFileSync(p, 'utf8');
    for (const re of old) if (re.test(text)) bad.push(rel + ' names ' + re);
    for (const m of text.matchAll(/['"]([a-z][a-z-]*[a-z])([123])['"]/g)) if (NEW_MODEL_IDS.has('hm-' + m[1] + '-' + m[2])) bad.push(rel + ' names the generator look ' + m[1] + m[2] + ' (hm-' + m[1] + '-' + m[2] + ' replaced it)');
    for (const m of text.matchAll(/loadBlocks\(\[([^\]]*)\]/g)) for (const q of m[1].matchAll(/'([^']+)'/g)) if (duelIds.has(q[1])) bad.push(rel + ' loads the old block look ' + q[1]);
  }
  assert.deepEqual(bad, []);
});
