import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPark } from '../src/sim/parkformat.js';
import { BOWLS, BOWL_KEYS, bowlOp } from '../src/data/bowlShapes.js';
import { makePlaceFrom, evalLocal, MODE_SIM, setPlace } from '../src/gen/world/places.js';
test('every bowl shape digs in clean: no creased floor, no walls meeting, its floor at its depth', () => {
  for (const k of BOWL_KEYS) {
    const rec = { id: 'park-test-bowl-' + k, name: k, map: 'desert', role: 'area', A: 64, B: 64, ops: [['flat', -64, -64, 64, 64, 0, 8], bowlOp(k, 0, 0)], mesh: [], marks: [], props: [], gates: [], lines: [] };
    const B = buildPark(rec); assert.ok(B.ok, k + ' builds');
    const bad = B.faults.filter(f => f.level === 'error' || /creases|meets another part|cannot round/.test(JSON.stringify(f)));
    assert.deepEqual(bad, [], k + ' has no crease or wall clash');
    const P = makePlaceFrom(Object.assign({}, B.spec, { id: 'x-' + k }), { asDesigned: true }); setPlace(P, 0, 0, 0, 0);
    let lo = 0; for (let u = -40; u <= 40; u += 2) for (let v = -30; v <= 30; v += 2) lo = Math.min(lo, evalLocal(P, u, v, MODE_SIM).h);
    assert.ok(Math.abs(lo + BOWLS[k].depth) < 0.05, k + ' is dug to its depth (' + lo + ')');
    assert.ok(Math.abs(evalLocal(P, 60, 60, MODE_SIM).h) < 0.01, k + ' leaves the ground round it level');
  }
});
