// Pickups chase a fast rider (the 5 Dec plan): they fly 12 m/s faster than the rider is going, and anything pulled for 1.5 s lands.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { updatePickups } from '../src/sim/weapons.js'; import { dropPickup, PICK_COIN } from '../src/sim/combat.js';
import { PICK_CHASE } from '../src/data/powerups.js';
const DT = 1 / 60;
const mk = () => { const g = new Game(11, { mode: 'run', duelist: 'kael', offers: false }); g.god = true; g.spawnAcc = -1e9; for (let i = 0; i < g.pick.max; i++) g.pick.alive[i] = 0; return g; };
const slotOf = g => { for (let i = 0; i < g.pick.max; i++) if (g.pick.alive[i]) return i; return -1; };

test('the numbers asked for', () => { assert.equal(PICK_CHASE.over, 12); assert.equal(PICK_CHASE.snap, 1.5); });

test('a coin in reach chases a rider going 40 m/s (faster than the old 32 m/s ceiling) and lands within 1.5 s of being pulled', () => {
  const g = mk(), p = g.p; p.vx = 40; p.vz = 0; dropPickup(g, PICK_COIN, p.x - 3, p.y, p.z, 1); const i = slotOf(g); assert.ok(i >= 0); g.pick.age[i] = 1;       // a settled coin just behind the rider
  const coins0 = g.coins + (g.coinsGained || 0); let t = 0, pulledAt = -1, best = 0;
  for (; t < 4 && g.pick.alive[i]; t += DT) {
    const x0 = g.pick.x[i], z0 = g.pick.z[i]; p.x += p.vx * DT; updatePickups(g, DT);
    if (pulledAt < 0 && g.pick.ht[i] >= 0) pulledAt = t;
    if (g.pick.alive[i] && g.pick.ht[i] > 0.05) best = Math.max(best, Math.hypot(g.pick.x[i] - x0, g.pick.z[i] - z0) / DT);
  }
  assert.equal(g.pick.alive[i], 0, 'collected');
  assert.ok(pulledAt >= 0 && t - pulledAt <= PICK_CHASE.snap + 3 * DT, 'landed ' + (t - pulledAt).toFixed(2) + ' s after the pull began');
  assert.ok(best >= 40 + 12 - 1 || t - pulledAt < 0.2, 'flew at least rider + 12 m/s: ' + best.toFixed(1));
  assert.ok(g.coins + (g.coinsGained || 0) >= coins0, 'the coin was banked');
});

test('a pickup held back by a wall still lands once pulled for 1.5 s', () => {
  const g = mk(), p = g.p; p.vx = 0; p.vz = 0; dropPickup(g, PICK_COIN, p.x + 4, p.y, p.z, 1); const i = slotOf(g);
  g.pick.ht[i] = 0; g.pick.age[i] = 1; g.pick.x[i] = p.x + 4; let t = 0;
  for (; t < 3 && g.pick.alive[i]; t += DT) { const x = g.pick.x[i]; updatePickups(g, DT); if (g.pick.alive[i] && t < PICK_CHASE.snap - 0.1) g.pick.x[i] = x; }       // a wall: it never moves on its own
  assert.equal(g.pick.alive[i], 0, 'it landed'); assert.ok(t <= PICK_CHASE.snap + 3 * DT, 'by ' + t.toFixed(2) + ' s');
});
