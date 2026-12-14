// The unlocks that stand in the desert's squares (src/sim/squares.js unlockSpots, wireUnlocks): Juno's Grave Road, the Nemesh hunt's first act, the two secret areas. Headless only: positions are fed to the
// tick, nothing was ridden on a real run and nothing was seen. The records are the Library's Claude squares (src/data/squares).
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { squaresInto, squarePlan, unlockSpots, wireUnlocks } from '../src/sim/squares.js';
import { SQUARE_FILES, SQUARE_SLOTS, SQUARE_REV } from '../src/data/squares/index.js';
import { huntSpots, setHuntSquares, huntTick } from '../src/sim/hunt.js';
import { SECRET_AREAS, secretSpot, setSecretSquares } from '../src/sim/secret.js';
import { Game } from '../src/sim/game.js'; import { put, run, I } from './ride-rig.mjs';

const recs = {}; for (const f of SQUARE_FILES) { const r = JSON.parse(readFileSync(new URL('../src/data/squares/' + f + '-' + SQUARE_REV + '.json', import.meta.url), 'utf8')); recs[r.id] = r; }
const opts = () => ({ mode: 'run', duelist: 'kael', offers: false, difficulty: 'hard', card: true, terrain: 'open', tidy: false, big: true });
const boot = () => { const o = opts(), R = squaresInto(o, recs, SQUARE_SLOTS), g = new Game(3, o); g.god = true; g.spawnAcc = -1e9; g.ev = []; return { g, R }; };
test.after(() => { setHuntSquares(null); setSecretSquares(null); });

test('squares: the squares hold the hunt, the Unsealed One, the Grave Road and the Sleeping Ace, so no old place stays for them', () => {
  const { R } = boot(); assert.deepEqual(R.faults, []); assert.deepEqual(R.taken.sort(), ['graveroad', 'hunt', 'sleeping-ace', 'unsealed']);
  const left = R.placed.flatMap(p => p.pinned.map(q => q.id)); assert.deepEqual(left, [], 'nothing pinned in these squares');
  const S = huntSpots(); assert.equal(S.discs.length, 4); assert.equal(S.seats.length, 4); assert.ok(S.seat5 && S.plot);
  assert.ok(Math.abs(S.road.x) < 1e-9 && S.road.b - S.road.a > 600 && S.road.w === 16, JSON.stringify(S.road));
  for (const s of [...S.discs, ...S.seats, S.seat5, S.plot]) assert.ok(Math.abs(s.x) <= 384 && Math.abs(s.z - 896) <= 384, 'inside Tomb Field');
});
test('squares: Juno\'s feat counts when the Grave Road is ridden end to end in Tomb Field, and not when the rider leaves it', () => {
  const { g } = boot(), R = huntSpots().road; let z = R.a - 4;
  for (; z <= R.b + 4 && !g.tfRoadDone; z += 2) { put(g, R.x, z, 10, 0, 0, 0); run(g, 1, { ...I, f: 1, yaw: Math.PI }); g.p.x = R.x; g.p.z = z; }
  assert.equal(g.tfRoadDone, 1); assert.equal(g.tf.tfGraveRoad, 1);
  const { g: h } = boot(); for (z = R.a - 4; z <= R.b + 4; z += 2) { const x = z > R.a + 330 ? R.x + 80 : R.x; put(h, x, z, 10, 0, 0, 0); run(h, 1, { ...I, f: 1, yaw: Math.PI }); h.p.x = x; h.p.z = z; }
  assert.ok(!h.tfRoadDone, 'off the road in the middle: not counted');
});
test('squares: the hunt\'s first act (four stones landed by, the road ridden) opens act two from the squares\' marks', () => {
  const { g } = boot(), M = huntSpots(), R = M.road; g.stage = 0;
  put(g, 0, 0, 0, 0, 0, 0); const r = g.p.ride;
  for (const s of M.discs) { put(g, s.x, s.z, 6, 0, 0, 0); r.on = true; g.p.grounded = false; r.combo.n = 1; huntTick(g, 0.016); g.p.grounded = true; huntTick(g, 0.016); }
  assert.ok(g.hunt && g.hunt.discs.every(v => v), 'the four stones: ' + JSON.stringify(g.hunt && g.hunt.discs));
  for (let z = R.a - 4; z <= R.b + 4; z += 2) { put(g, R.x, z, 10, 0, 0, 0); g.p.ride.on = true; huntTick(g, 0.016); }
  assert.equal(g.hunt.road, 1); assert.equal(g.hunt.step, 1, 'act one done');
});
test('squares: the Unsealed One and the Sleeping Ace have standable ground at their marks', () => {
  boot(); const spots = unlockSpots(recs, squarePlan(recs, SQUARE_SLOTS).placed);
  for (const id of ['unsealed', 'sleeping-ace']) { const A = SECRET_AREAS.find(a => a.id === id), s = secretSpot(A), pt = spots['secret.' + id][0]; assert.ok(s, id + ' has a spot'); assert.ok(Math.hypot(s.x - pt.x, s.z - pt.z) < 45, id + ' within 45 m of its mark: ' + Math.hypot(s.x - pt.x, s.z - pt.z)); }
});
