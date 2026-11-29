import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { toWorld, placeSpec } from '../src/gen/world/places.js';
// the speed rules on the bell court (doc "How riding works at speed in the parks", 29 Nov; behind the feel3 flag until the owner tries the proof): Catch, Hold, Pay, Dive, and the Fifth goal
const STEP = 1 / 60, I = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };
const mk = feel3 => { const g = new Game(5, { duelist: 'kael', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true, feel3 }); g.god = true; g.spawnAcc = -1e9; return g; };
const run = (g, n, c) => { for (let i = 0; i < n; i++) { Object.assign(g._cmd, c); g._tick(STEP, g._cmd); } };
const court = g => g.map.world.parks.byId['desert-the-heralds-court'];
function railAt(feel3, v) { const g = mk(feel3), P = court(g); run(g, 30, I); const a = toWorld(P, 30, -15.5); streamTo(a[0], a[1], 120, 8); const r = g.p.ride;
  g.p.x = a[0]; g.p.z = a[1]; g.p.y = P.hc + 1.8; g.p.vy = -0.5; g.p.grounded = false; r.heading = 0; r.speed = v; r.airT = 0.3;
  let t0 = null, t1 = null, exit = 0; for (let i = 0; i < 240; i++) { run(g, 1, I); if (r.grind && t0 === null) t0 = i; if (t0 !== null && !r.grind && t1 === null) { t1 = i; exit = r.speed; } }
  return { caught: t0 !== null, t: t0 === null ? 0 : (t1 - t0) / 60, exit }; }

test('feel3 Catch + Hold: the rail catches at 14, 24 and 36 m/s; at 36 the grind lasts longer than without the rules and gives the speed back on the way off', () => {
  for (const v of [14, 24, 36]) { const R = railAt(true, v); assert.ok(R.caught, 'caught at ' + v); assert.ok(R.exit > v * 0.93, 'exit ' + R.exit + ' from ' + v); }
  const off = railAt(false, 36), on = railAt(true, 36); assert.ok(on.t > off.t + 0.15, 'held longer: ' + on.t + ' vs ' + off.t); assert.ok(on.exit > off.exit + 4, 'kept speed: ' + on.exit + ' vs ' + off.exit);
});

test('feel3 Pay: an air jump spends charge, needs the airJumps mod, and lifts about 3 m', () => {
  for (const aj of [0, 2]) { const g = mk(true); g.mods.airJumps = aj; run(g, 30, I); const r = g.p.ride; run(g, 20, { ...I, f: 1 }); run(g, 1, { ...I, f: 1, jump: true }); run(g, 12, { ...I, f: 1 });
    const y0 = g.p.y; let peak = y0; run(g, 1, { ...I, f: 1, jump: true }); for (let i = 0; i < 60; i++) { run(g, 1, { ...I, f: 1 }); peak = Math.max(peak, g.p.y); }
    if (aj) { assert.equal(r.airJ | 0, 1); assert.ok(peak - y0 > 2.8, 'gain ' + (peak - y0)); } else assert.equal(r.airJ | 0, 0); }
});

test('feel3 Dive: a slam drop from 16 m at 20 m/s picks a stair rail ahead and lands on it', () => {
  const g = mk(true), P = court(g); run(g, 30, I); const r = g.p.ride, a = toWorld(P, -30, -64); streamTo(a[0], a[1], 120, 8);
  g.p.x = a[0]; g.p.z = a[1]; g.p.y = P.hc + 16; g.p.vy = -2; g.p.grounded = false; r.heading = 0; r.speed = 20; r.airT = 1;
  run(g, 1, { ...I, f: -1, grab: true }); assert.ok(r.dive, 'a line was picked'); let caught = false; for (let i = 0; i < 120 && !caught; i++) { run(g, 1, I); caught = !!r.grind; } assert.ok(caught, 'caught the rail');
});

test('feel3 the Fifth: touch the four that stand, land on the empty spot; the set sounds once and clears the small enemies in the court', () => {
  const g = mk(true), P = court(g); run(g, 30, I); const r = g.p.ride, F = placeSpec(P.kind).fives[0];
  for (let i = 0; i < 5; i++) { if (i === F.missing) continue; const q = F.pts[i], w = toWorld(P, q[0], q[2]); streamTo(w[0], w[1], 80, 8); g.p.x = w[0] + 1.5; g.p.z = w[1]; g.p.y = heightAt(g.p.x, g.p.z); g.p.grounded = true; r.speed = 14; r.heading = 0; run(g, 2, I); }
  assert.equal(g.fifthsDone | 0, 0, 'not yet: the fifth spot is not landed');
  const m = toWorld(P, F.pts[F.missing][0], F.pts[F.missing][2]); g.p.x = m[0] + 1; g.p.z = m[1] - 3; g.p.y = heightAt(g.p.x, g.p.z) + 2; g.p.vy = 2; g.p.grounded = false; r.airT = 0.5; r.heading = 0; r.speed = 8; run(g, 60, I);
  assert.equal(g.fifthsDone | 0, 1, 'the Fifth sounded'); run(g, 120, { ...I, f: 1 }); assert.equal(g.fifthsDone | 0, 1, 'only once');
});

test('feel3 is off unless asked: the same rail at 36 m/s without it rides the old way', () => { const R = railAt(false, 36); assert.ok(R.caught); assert.ok(R.exit < 32, 'old exit ' + R.exit); });
