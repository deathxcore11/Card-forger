// Every summon that can appear in a loadout resolves to a picture. The kit's card draws the baked model named by the summon's id
// (src/ui/dsui-bridge.js art -> src/view/thumbs.js thumbInto -> assets/models/maps/<id>.ewv3, listed in maps/index.json).
// A summon whose id names no baked model shows a blank card. The ones the owner saw blank were Pebble Golemling, Coin Crab, Burrow Mole and the
// starting summons that still carry their first ids (wyv1, newt, rime, firefly, bonepup, toad, ferret): they are checked by name below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const kit = () => { const r = {}; new Function('globalThis', 'window', readFileSync(fileURLToPath(new URL('src/ui/kit/dsui-data.js', ROOT)), 'utf8'))(r, r); return r.DSUI.data; };
const baked = new Set(JSON.parse(readFileSync(fileURLToPath(new URL('assets/models/maps/index.json', ROOT)), 'utf8')).map(m => m.id));

test('every summon of the kit has a baked model for each of its forms', () => {
  const miss = []; for (const s of kit().summons) { if (!s.ids || !s.ids.length) miss.push(s.n + ' has no model id'); for (const id of s.ids || []) if (!baked.has(id)) miss.push(s.n + ': ' + id); }
  assert.deepEqual(miss, []);
});

test('the starting summons and the three Earth ones the owner saw blank have their own models', () => {
  const want = { 'Pebble Golemling': ['gol1', 'gol2', 'gol3'], 'Coin Crab': ['crab', 'crab2', 'crab3'], 'Burrow Mole': ['mole'], 'Ember Wyvern': ['wyv1', 'wyv2', 'wyv3'], 'Rune Newt': ['newt'], 'Rime Sprite': ['rime'],
    'Lantern Firefly': ['firefly', 'firefly1', 'firefly3'], 'Bone Pup': ['bonepup', 'bonepup2', 'bonepup3'], 'Bog Toad': ['toad', 'toad2', 'toad3'], 'Gale Ferret': ['ferret'] };
  const by = Object.fromEntries(kit().summons.map(s => [s.n, s]));
  for (const [n, ids] of Object.entries(want)) { assert.ok(by[n], n + ' is in the kit'); assert.deepEqual(by[n].ids, ids, n); for (const id of ids) assert.ok(baked.has(id), n + ' model ' + id + ' is baked'); }
});

test('no two summons share a card picture, so no card shows another summon', () => {
  const seen = new Map(), dup = []; for (const s of kit().summons) { const k = s.ids[0]; if (seen.has(k)) dup.push(s.n + ' = ' + seen.get(k)); seen.set(k, s.n); }
  assert.deepEqual(dup, []);
});
