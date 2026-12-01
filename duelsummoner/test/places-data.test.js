// Parks given as data (src/data/parks, designed in the map thread) build through the same ops as the built-in places.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerPlaces, placesFor, makePlace, evalLocal, MODE_SIM, MODE_VIEW, placePieces, setPlace } from '../src/gen/world/places.js';

const spec = { id: 't-bowl-yard', name: 'Test Bowl Yard', map: 'testmap', A: 40, B: 30,
  ops: [['flat', -40, -30, 40, 30, 0, 1], ['quarter', -40, 24, 40, 30, 1, 1, 0, 2.4], ['flat', -40, 28, 40, 30, 2.4, 4],
    ['pool', [[-10, 0, 12], [8, 2, 9]], 0, 2.5, 4.5, [8, 2], [-10, 0]], ['stairSet', 0, 1, 20, 26, -24, -18, 0, 1.2, 4, [-21], true], ['ledgeLine', -30, -20, -18, -19, 0.6, 5], ['rail', [-35, 0.9, -10], [-25, 0.9, -10], 'rail']],
  mesh: [{ k: 'palm', u: 30, v: -25, y: 0, s: 1 }], lines: [{ name: 'A', text: 'a' }, { name: 'B', text: 'b' }] };

test('a data park registers for its map and builds its ground', () => {
  registerPlaces('testmap', [spec]);
  assert.deepEqual(placesFor('testmap', 'dunes'), ['t-bowl-yard', 'baths', 'aqueduct', 'temple']); assert.deepEqual(placesFor('testmap', 'terraces'), ['t-bowl-yard']);
  assert.deepEqual(placesFor('no-such-map', 'dunes'), ['baths', 'aqueduct', 'temple']);
  const P = makePlace('t-bowl-yard', () => 0.5, { asDesigned: true }); setPlace(P, 0, 0, 0, 0);
  assert.equal(P.A, 40); assert.equal(P.lines.length, 2);
  const deep = evalLocal(P, -10, 0, MODE_SIM).h; assert.ok(deep < -4.3 && deep > -4.7, 'deep end ' + deep);
  const shallow = evalLocal(P, 8, 2, MODE_SIM).h; assert.ok(shallow < -2.3 && shallow > -2.7, 'shallow end ' + shallow);
  assert.ok(Math.abs(evalLocal(P, 23, -21.5, MODE_SIM).h - 0.6) < 0.35, 'stairs are a ramp in the sim');
  assert.equal(evalLocal(P, -24, -19.5, MODE_VIEW).h, 0.6, 'the ledge stands');
  const pc = placePieces(P); assert.ok(pc.rails.length >= 4, 'handrail, ledge, rail and coping lines');
});
