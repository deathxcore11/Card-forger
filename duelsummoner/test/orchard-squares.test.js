// Ashen Orchard's seven squares (approved draft 3, 14 Dec) on its stepped 3x3: the baked plan, a run on it, and a Level Builder test drop on the orchard map
// (the orchard's terraces have no built-in rooms, so the world made no parks at all and a test-drop park was refused: "the park was built but is not in the world").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { squaresInto } from '../src/sim/squares.js';
import { ORCHARD_SQUARE_SLOTS, SQUARE_SETS } from '../src/data/squares/index.js';
import { SQUARES_BAKED } from '../src/data/squares/orchard-baked.gen.js';
import { SQUARES_BAKED as DESERT_BAKED } from '../src/data/squares/baked.gen.js';
import { PLANS } from '../src/data/plans/index.js';
import { rowLevel } from '../src/gen/world/bands.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { Game } from '../src/sim/game.js';
import { mk, run, I } from './ride-rig.mjs';

test('the orchard plan holds the seven squares on their rows; the hub and the Great Kiln yard stay empty', () => {
  assert.deepEqual(SQUARES_BAKED.faults, []); assert.equal(SQUARES_BAKED.plan.map, 'ashen-orchard');
  assert.deepEqual(SQUARES_BAKED.placed.map(p => p.slot), [0, 1, 2, 3, 5, 6, 8]);
  for (const p of SQUARES_BAKED.placed) { assert.equal(p.id, ORCHARD_SQUARE_SLOTS[p.slot]); assert.equal(p.y, rowLevel(PLANS['ashen-orchard'].land.bands, Math.floor(p.slot / 3)), p.id + ' sits on its row'); }
  assert.equal(SQUARE_SETS['ashen-orchard'].slots, ORCHARD_SQUARE_SLOTS);
});

test('a run on the orchard starts at the hub and rides out into its squares', () => {
  const o = { duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', plan: true, theme: 'ashen-orchard', difficulty: 'easy' };
  squaresInto(o, null, ORCHARD_SQUARE_SLOTS, SQUARES_BAKED); assert.equal(o.mapId, 'ashen-orchard');
  const g = new Game(7, o), W = g.map.world; assert.equal(W.plan.map, 'ashen-orchard');
  assert.deepEqual(Object.keys(W.parks.byId).sort(), Object.values(ORCHARD_SQUARE_SLOTS).sort());
  assert.ok(Math.abs(g.p.x) < 1 && Math.abs(g.p.z) < 1, 'the drop is the hub\'s middle');
  g.god = true; g.ev = []; run(g, 60 * 20, { ...I, f: 1 }); assert.ok(Number.isFinite(g.p.x) && Number.isFinite(g.p.y) && Number.isFinite(g.p.z), 'the rider is somewhere after 20 s');
  assert.ok(Math.hypot(g.p.x, g.p.z) > 20, 'the rider rode off the drop');
});

test('a Level Builder park test-drops on the orchard map', () => {
  ensureCustom(); const g = mk({ plan: true, theme: 'ashen-orchard', test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I);
  const rec = { id: 'yard', name: 'Yard', map: 'ashen-orchard', A: 64, B: 64, ops: [['flat', -64, -64, 64, 64, 0, 8]], mesh: [], gates: [{ side: '-v', u: 0, v: -64, w: 16 }], lines: [], marks: [], props: [] };
  const res = loadParkInto(g, rec, { start: { u: 0, v: -50 } }); assert.ok(res.ok, JSON.stringify(res.faults)); assert.ok(customPlace(g), 'the park is in the orchard world');
});

test('a square shows its own name in the run, never the draft\'s working title (both maps)', () => {
  const names = [...SQUARES_BAKED.specs, ...DESERT_BAKED.specs].map(sp => sp.name);
  assert.equal(names.length, 12);
  for (const n of names) assert.ok(n && !/draft|claude|\(|:/i.test(n), 'a player-facing name: ' + n);
  assert.ok(names.includes('The Ash Drifts') && names.includes('Tomb Field') && names.includes('Mill Wheel Run'), names.join(', '));
});
