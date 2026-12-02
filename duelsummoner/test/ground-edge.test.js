// A park's painted ground rolls smoothly into the land round it (src/gen/world/places.js groundGrid, placeH; Randall 2 Dec 2026, Test Drop of his sunken yard: hills painted up to
// the square's edge ended in a sheer wall, "make sure maps can go over smooth in the over all map and grid"). The cause: the ground grid's last row and column read as 0, so the edge
// blend started from 0 at the edge itself while the cell beside it stood 4 m up. Now the far edge reads its own painted height and the land rolls down from it over the blend.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark } from '../src/sim/parkformat.js';
import { makePlaceFrom, setPlace, placeH, evalLocal, MODE_BASE } from '../src/gen/world/places.js';

test('a hill painted up to the edge rolls down into the land, no wall', () => {
  const A = 40, step = 2, n = A / step * 2 + 1, h = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h.push(+(4.2 * i / (n - 1)).toFixed(3));       // a slope up to 4.2 m on the +u edge
  const rec = { id: 'edge', name: 'Edge', map: 'desert', A, B: A, ground: { step, nu: n, nv: n, h }, ops: [], gates: [{ side: '-v', u: 0, v: -A, w: 16 }] };
  const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(B.faults.filter(f => f.level === 'error'))); const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_edge' }), { asDesigned: true }); setPlace(P, 0, 0, 0, 0);
  assert.ok(Math.abs(evalLocal(P, A, 0, MODE_BASE).h - 4.2) < 0.01, 'the far edge reads its painted height: ' + evalLocal(P, A, 0, MODE_BASE).h);
  let last = placeH(P, A - 1, 0, 0), steep = 0; for (let u = A - 1 + 0.25; u <= A + P.blend + 2; u += 0.25) { const y = placeH(P, u, 0, 0); steep = Math.max(steep, Math.abs(y - last) / 0.25); last = y; }
  assert.ok(steep < 0.35, 'no wall at the edge: steepest 1 in ' + (1 / steep).toFixed(1));
  assert.ok(Math.abs(placeH(P, A + P.blend + 1, 0, 0)) < 1e-9, 'the land beyond the blend');
});
