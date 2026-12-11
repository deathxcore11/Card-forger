// The desert's squares placed in the world (src/sim/squares.js): a copy of the desert plan with a square at its slot, the old rooms inside its footprint gone, the world built from it.
// Headless only; the real squares are Library files, so this uses a small flat record of the same size.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { squarePlan, squareCentre } from '../src/sim/squares.js';
import { PLANS } from '../src/data/plans/index.js';
import { makeWorld } from '../src/gen/world/world.js';

const sq = id => ({ id, name: id, map: 'desert', A: 384, B: 384, ops: [['flat', -384, -384, 384, 384, 0, 8], ['flat', -20, -20, 20, 20, 0, 1]], gates: [{ side: '-v', u: 0, v: -384, w: 16 }] });
test('squares: the north slot is +z, a square stands at its slot centre and the rooms inside its footprint give way', () => {
  assert.deepEqual(squareCentre(1), { x: 0, z: 896 }); assert.deepEqual(squareCentre(6), { x: -896, z: -896 });
  const S = squarePlan({ a: sq('sq-a') }, { 1: 'a' }); assert.deepEqual(S.faults, []); assert.equal(S.placed.length, 1);
  const q = S.plan.places.find(p => p[0] === 'sq-a'); assert.ok(q && q[2] === 0 && q[3] === 896);
  for (const p of S.plan.places) if (p[0] !== 'sq-a' && !S.placed[0].pinned.some(k => k.id === p[0])) assert.ok(!(Math.abs(p[2]) <= 384 && Math.abs(p[3] - 896) <= 384), p[0] + ' is inside the square');
  assert.equal(S.plan.places.length, PLANS.desert.places.length - S.placed[0].removed.length + 1); assert.ok(S.placed[0].removed.length > 0);
  assert.equal(PLANS.desert.places.length, 108, 'the desert plan itself is left alone');
});
test('squares: a record the validator refuses is left out and said; the world builds from the plan and holds the square', () => {
  const bad = { id: 'sq-bad', A: 384, B: 384, ops: [['blob']] }; const S = squarePlan({ a: sq('sq-a'), b: bad }, { 1: 'a', 5: 'b', 8: 'missing' });
  assert.equal(S.faults.length, 2); assert.equal(S.placed.length, 1);
  const W = makeWorld(3, 0, { mapId: 'desert', plan: true, planObj: S.plan }); assert.ok(W.parks.byId['sq-a'], 'the square is in the world'); assert.ok(Math.abs(W.parks.byId['sq-a'].z - 896) < 1e-6);
});

test('squares: the unlocks\' old places and the Grave Road stay where they are inside a square, and the square says which', () => {
  const S = squarePlan({ a: sq('sq-a') }, { 1: 'a' }), ids = S.placed[0].pinned.map(p => p.id);
  assert.ok(ids.includes('desert-secret-02') && ids.includes('desert-secret-03'), 'the Nemesh hunt and the Unsealed One stand in the north square: ' + ids);
  for (const id of ids) assert.ok(S.plan.places.some(q => q[0] === id), id + ' kept');
  assert.equal(S.plan.roads.filter(r => r.lane === 'The Grave Road').length, PLANS.desert.roads.filter(r => r.lane === 'The Grave Road').length, 'the Grave Road is whole');
  assert.ok(!S.placed[0].removed.some(id => ids.includes(id)));
});
