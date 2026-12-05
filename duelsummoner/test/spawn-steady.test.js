// Owner, 5 Dec: 'enemy spawns are weird, you can see them little in the distance going crazy fast all around and then they just appear in front'.
// An enemy put 70 to 110 m ahead of a rider was past the 60 m 'fell behind' line on the same tick, so it was put somewhere new every tick (about 80 moves a second),
// and one move in three dropped it on the near ring. In the big desert: an enemy in the band ahead of the rider stays where it is; one left behind is moved at most 8 a second;
// while riding fast nothing is put on the near ring; and each move counts on e.relo, so the view plays the climb out of the sand again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { AHEAD, aheadFar, lostFar } from '../src/sim/enemies.js';

const IN = { f: 1, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };
const mk = () => { const g = new Game(4711, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'medium', card: true, flow: 'v2' }); g.god = true; return g; };

test('a rider at speed: no enemy is moved twice in a row, none is dropped near, and moves stay under the budget', () => {
  const g = mk(), e = g.en, p = g.p, T = 60, lx = new Float32Array(e.max), lz = new Float32Array(e.max), was = new Uint8Array(e.max), lastMove = new Int32Array(e.max).fill(-999), rl = new Uint8Array(e.max);
  let moves = 0, near = 0, again = 0, uncounted = 0, nearSpawn = 0;
  for (let t = 0; t < 60 * T; t++) {
    for (let k = 0; k < e.max; k++) { was[k] = e.alive[k]; lx[k] = e.x[k]; lz[k] = e.z[k]; rl[k] = e.relo[k]; }
    const sp0 = g.spawned; g.step(1 / 60, IN); const born = g.spawned !== sp0, fast = p.ride && p.ride.on && p.ride.speed > AHEAD.allAt + 1;
    for (let k = 0; k < e.max; k++) { if (!e.alive[k]) continue; const d = Math.hypot(e.x[k] - p.x, e.z[k] - p.z);
      if (!was[k]) { if (fast && d < 50 && t > 120 && !e.out[k]) nearSpawn++;       /* (an outrider comes up from behind on purpose: test/threat.test.js) */ continue; }
      if (!born && Math.hypot(e.x[k] - lx[k], e.z[k] - lz[k]) > 5) {       /* (a tick with a spawn is skipped: a dead enemy's slot may have been taken by a new one) */ moves++; if (d < 50) near++; if (t - lastMove[k] < 30) again++; lastMove[k] = t; if (e.relo[k] === rl[k]) uncounted++; } }
  }
  assert.ok(p.ride.speed > 14, 'the rider is at speed: ' + p.ride.speed);
  assert.ok(moves > 0 && g.relocated / T <= AHEAD.rate + 0.5, g.relocated / T + ' moves a second (the old code: about 80)');
  assert.equal(again, 0, 'no enemy moved again within half a second');
  assert.equal(near, 0, 'no enemy moved to within 50 m of a rider at speed');
  assert.equal(nearSpawn, 0, 'no enemy spawned within 50 m of a rider at speed');
  assert.equal(uncounted, 0, 'every move counts on e.relo (the view plays the rise again)');
});

test('the band ahead of a rider is not lost; behind it is; standing, 75 m is the line', () => {
  const g = mk(), p = g.p; g.step(1 / 60, IN); p.ride.on = true; p.ride.speed = 20; p.ride.heading = 0; const far = aheadFar(20);       // heading 0 is +z
  assert.equal(lostFar(g, p, p.x, p.z + 100, 100), false, '100 m dead ahead stays');
  assert.equal(lostFar(g, p, p.x, p.z + far + AHEAD.slack + 5, far + AHEAD.slack + 5), true, 'past the band is lost');
  assert.equal(lostFar(g, p, p.x, p.z - 100, 100), true, '100 m behind is lost');
  assert.equal(lostFar(g, p, p.x + 100, p.z, 100), true, '100 m to the side is lost');
  assert.equal(lostFar(g, p, p.x, p.z - 70, 70), false, '70 m is still in play');
  p.ride.speed = 0; assert.equal(lostFar(g, p, p.x, p.z + 100, 100), true, 'standing: 100 m anywhere is lost');
  assert.equal(aheadFar(10), AHEAD.max); assert.ok(aheadFar(30) > AHEAD.max, 'a faster rider gets a deeper band');
});

test('a flyer in the big desert is not pinned to the old arena circle: it closes on a rider far from the origin', () => {
  const g = mk(), e = g.en, p = g.p; g.spawnAcc = -1e9; for (let t = 0; t < 60 * 30; t++) g.step(1 / 60, IN);
  const ox = p.x, oz = p.z;
  for (let k = 0; k < e.max; k++) e.alive[k] = 0;
  const far = Math.hypot(p.x, p.z) > 260 ? 1 : 0; e.alive[0] = 1; e.kind[0] = 5; e.hp[0] = e.mhp[0] = 1e6; e.spd[0] = 5; e.x[0] = p.x + Math.sin(p.ride.heading) * 60; e.z[0] = p.z + Math.cos(p.ride.heading) * 60; e.y[0] = p.y + 1;
  let best = 1e9; for (let t = 0; t < 60 * 6; t++) { g.step(1 / 60, IN); if (e.alive[0]) best = Math.min(best, Math.hypot(e.x[0] - p.x, e.z[0] - p.z)); }
  assert.ok(far, 'the rider is well outside the old 195 m circle: ' + Math.hypot(ox, oz)); assert.ok(best < 8, 'the flyer met the rider: closest ' + best);
});
