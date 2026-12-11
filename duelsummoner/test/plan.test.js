import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { PLANS } from '../src/data/plans/index.js';
// the hand-built desert (owner, 29 Nov 2:47 PM ET: "Hand-built map, seeded run"): src/data/plans/desert.js, from the map thread's plan
const mk = seed => new Game(seed, { duelist: 'kael', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true });

test('plan: every room of the desert plan stands where the plan puts it, at its own level, the same for every seed', () => {
  const D = PLANS.desert; assert.equal(D.places.length, 108); assert.equal(D.places.filter(q => q[1] === 'special').length, 8, 'the 8 special rooms (30 Nov)');
  for (const seed of [5, 11]) { const W = mk(seed).map.world; assert.ok(W.plan, 'the plan is loaded');
    for (const [id, , x, z, rot, y] of D.places) { const P = W.parks.byId[id]; assert.ok(P, id + ' placed'); assert.equal(P.x, Math.round(x)); assert.equal(P.z, Math.round(z)); assert.equal(P.rot, rot); assert.ok(Math.abs(P.hc - (y + 11)) < 0.04, id + ' level ' + P.hc + ' vs ' + (y + 11)); } }
});

test('plan: the land is the designed ground inside the core, level with each room at its gates, and fades to the dunes outside with no step', () => {
  const W = mk(5).map.world;
  for (const [id] of PLANS.desert.places) { const P = W.parks.byId[id]; for (const [u, v] of [[0, -P.B - 3], [0, P.B + 3], [-P.A - 3, 0], [P.A + 3, 0]]) { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; assert.ok(Math.abs(W.planLand(x, z) - P.hc) < 1.6, id + ' gate ' + u + ',' + v + ': ' + W.planLand(x, z).toFixed(2) + ' vs ' + P.hc); } }
  for (const e of [0, 256]) for (let t = -1500; t <= 1500; t += 23) for (const [x, z, dx, dz] of [[t, -1408 - e, 0, -1], [t, 1408 + e, 0, 1], [-1408 - e, t, -1, 0], [1408 + e, t, 1, 0]]) { const a = W.baseH(x - dx * 0.05, z - dz * 0.05), b = W.baseH(x + dx * 0.05, z + dz * 0.05); assert.ok(Math.abs(a - b) < 0.35, 'no seam where the fade ' + (e ? 'ends' : 'starts') + ' at ' + x + ',' + z + ': ' + a.toFixed(2) + ' to ' + b.toFixed(2)); }
});

// the drop (owner, 2 Dec: "the middle square is always the starting zone", runs drop at its centre): the nearest clear, dry, flat ground to (0, 0),
// facing north; it replaced the plan's first start (outside the bell court's south gate) in a74a947
test('plan: the run drops on the nearest clear ground to the centre of the middle square, facing north; no seeded drops, landmarks, kill bowl or start park inside the map', () => {
  const g = mk(5), W = g.map.world, sp = g.map.spawn, d = Math.sqrt(sp.x * sp.x + sp.z * sp.z);
  assert.ok(d <= 240 && Math.abs(sp.x) < 384 && Math.abs(sp.z) < 384, 'in the middle square, near its centre: ' + JSON.stringify(sp));
  assert.equal(W.parks.near(sp.x, sp.z, 10).length, 0, 'clear of every room');
  assert.ok(Math.abs(W.startYaw - Math.PI) < 0.05, 'facing north: ' + W.startYaw);
  assert.equal(W.drops.length, 0); assert.ok(!W.killBowl); assert.equal(W.parks.forced.length, 0);
  for (let j = -2; j <= 1; j++) for (let i = -2; i <= 1; i++) assert.equal(W.landmark(i, j), null, 'no landmark ' + i + ',' + j);
  for (const q of g.map.sleepers) assert.equal(W.parks.near(q.x, q.z, 10).length, 0, q.role + ' sleeps off the rooms');
});

test('plan: a place on a cell corner is felt in all four quarters (29 Nov: only the quarter holding its centre had stairs, columns and rails)', () => {
  const W = mk(5).map.world, PK = W.parks;
  for (const [id] of PLANS.desert.places) { const P = PK.byId[id];
    for (const [u, v] of [[-P.A * 0.5, -P.B * 0.5], [P.A * 0.5, -P.B * 0.5], [-P.A * 0.5, P.B * 0.5], [P.A * 0.5, P.B * 0.5]]) { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c;
      assert.ok(PK.near(x, z, 0).includes(P), id + ' near at ' + u + ',' + v); assert.ok(PK.inRect(x - 1, z - 1, x + 1, z + 1).includes(P), id + ' inRect at ' + u + ',' + v); } }
  const P = PK.byId['desert-the-heralds-court'], at = (u, v) => [P.x + u * P.c - v * P.s, P.z + u * P.s + v * P.c];       /* the west deck (flat -56..-50, -34..14, 2.1 m up), in the quarter west and south of the centre: */
  for (const v of [-30, -20, 10]) { const w = at(-53, v), y = PK.h(w[0], w[1], 0); assert.ok(Math.abs(y - (P.hc + 2.1)) < 0.2, 'the west deck at v ' + v + ' stands 2.1 m up: ' + y + ' vs ' + P.hc); }
});
