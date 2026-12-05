// The enemy rethink (owner, 5 Dec: 'if you're super fast and skating how are the enemies a threat if you just skate away'; measured then: on a straight two minute ride no enemy
// was within 10 m of the rider on average). Three parts, his yes to all (src/sim/threat.js): packs ahead, outriders, and the horde closing in on a rider who stays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { THREAT, packSlots, stayTick, staying, stayMul, outriderAct } from '../src/sim/threat.js';
import { spotNear, spawnEnemy } from '../src/sim/enemies.js';
import { KINDS } from '../src/data/enemies.js';

const IN = { f: 1, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };
const mk = d => { const g = new Game(4711, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: d || 'medium', card: true, flow: 'v2' }); g.god = true; return g; };

test('packs: a rider at speed meets the spawns as one shape ahead, made in one tick, marching at the rider, and the spawn count is borrowed, not added', () => {
  const g = mk(), e = g.en, p = g.p, was = new Uint8Array(e.max); let seen = 0, biggest = 0;
  for (let t = 0; t < 60 * 60; t++) { for (let k = 0; k < e.max; k++) was[k] = e.alive[k]; const pk = g.packs | 0; g.step(1 / 60, IN); if ((g.packs | 0) === pk) continue; seen++;
    const M = []; for (let k = 0; k < e.max; k++) if (e.alive[k] && !was[k] && e.icpt[k] === 2) M.push(k); if (M.length > biggest) biggest = M.length; if (M.length < 2) continue;
    const r = p.ride, ux = Math.sin(r.heading), uz = Math.cos(r.heading);
    for (const k of M) { const dx = e.x[k] - p.x, dz = e.z[k] - p.z, along = dx * ux + dz * uz, across = Math.abs(dx * uz - dz * ux); assert.ok(along > 55, 'a member is far ahead: ' + along); assert.ok(across < 60, 'and on the line: ' + across);
      assert.ok(Math.abs(e.mx[k] + ux) < 1e-5 && Math.abs(e.mz[k] + uz) < 1e-5, 'it marches at the rider'); }
    assert.ok(g.spawnAcc <= 0.5 - (M.length - 1) + 1, 'the pack borrowed the next spawns: ' + g.spawnAcc + ' for ' + M.length); }
  assert.ok(seen >= 5, seen + ' packs in a minute'); assert.ok(biggest >= THREAT.pack.min, 'a pack of ' + biggest);
});

test('pack shapes: a row keeps its gate open, a wedge has two arms, the clumps leave lanes', () => {
  const P = THREAT.pack, row = packSlots(0, 14, 3, P); assert.equal(row.length, 14); assert.ok(row.every(s => Math.abs(s[0] - 3) >= P.gate / 2), 'nobody stands in the gate'); assert.ok(row.some(s => s[0] < 3) && row.some(s => s[0] > 3), 'bodies both sides of it');
  const w = packSlots(1, 9, 0, P); assert.deepEqual(w[0], [0, 0], 'the point'); assert.ok(w.filter(s => s[0] < 0).length === 4 && w.filter(s => s[0] > 0).length === 4, 'two arms');
  const c = packSlots(2, 12, 0, P), lane = (P.gate + 5) / 2; assert.ok(c.every(s => Math.abs(Math.abs(s[0]) - lane) > 1.5), 'the lanes between the clumps are open: ' + c.map(s => s[0].toFixed(1)));
});

test('outriders: one comes up on a rider at speed, marks the ground and cuts across; on the mark it hits, off the mark or in the air over it it misses; skating shakes it off', () => {
  const g = mk(), e = g.en, p = g.p; let marked = false; for (let t = 0; t < 60 * 60; t++) { g.step(1 / 60, IN); for (let k = 0; k < e.max; k++) if (e.alive[k] && e.out[k] === 2) marked = true; }
  assert.ok(g.outriders >= 1, 'an outrider came'); assert.ok(marked && g.outLunges >= 1, 'it marked and cut across'); assert.ok(g.outHits >= 1, 'a rider who holds the line is hit');
  // the cut across, by hand: state 3 with the timer run out
  const K = KINDS.hunter, o = { x: 0, y: 0, z: 0, vy: 0, dx: 0, dz: 0 }, lunge = (off, up) => { for (let k = 0; k < e.max; k++) e.alive[k] = 0; assert.ok(spawnEnemy(g, 'hunter', { x: p.x + 3, z: p.z })); const i = g.lastSlot; e.out[i] = 3; e.oT[i] = 0.001; e.oSide[i] = 1; e.oShk[i] = 0; e.lx[i] = p.x + off; e.lz[i] = p.z;
    o.x = e.lx[i]; o.z = e.lz[i]; o.y = p.y - up; g.grace = 0; g.over = false; const h0 = g.outHits | 0; outriderAct(g, i, K, o, 1 / 60, 3, false, 1); assert.equal(e.out[i], 4, 'it falls back after'); return (g.outHits | 0) - h0; };
  p.ride.on = true; assert.equal(lunge(0, 0), 1, 'on the mark: hit'); assert.equal(lunge(THREAT.out.hitR + 0.5, 0), 0, 'off the mark: missed'); assert.equal(lunge(0, 3), 0, 'in the air over it: missed');
  for (let k = 0; k < e.max; k++) e.alive[k] = 0; spawnEnemy(g, 'hunter', { x: p.x + 6, z: p.z }); const i = g.lastSlot; e.out[i] = 1; e.oShk[i] = THREAT.out.shake - 0.01; e.oT[i] = 2; p.grounded = false;
  outriderAct(g, i, K, o, 1 / 60, 6, false, 1); assert.equal(e.out[i], 0, 'shaken off by time in the air'); assert.ok(e.root[i] >= THREAT.out.stumble - 0.01, 'it stumbles'); assert.equal(g.shook, 1);
});

test('staying: a rider who stays in one place is closed in on from near and thicker with time; riding off ends it', () => {
  const g = mk(), p = g.p, T = THREAT.stay; g.step(1 / 60, IN); g.stay = null; const x0 = p.x, z0 = p.z;
  for (let t = 0; t < 60 * (T.after + 1); t++) stayTick(g, 1 / 60); assert.ok(staying(g), 'staying after ' + T.after + ' s'); assert.ok(stayMul(g) > 1 && stayMul(g) < 1.1);
  for (let t = 0; t < 60 * T.ramp; t++) stayTick(g, 1 / 60); assert.ok(Math.abs(stayMul(g) - (1 + T.more)) < 1e-6, 'full pressure: ' + stayMul(g));
  p.ride.on = true; p.ride.speed = 20; const s = { x: 0, y: 0, z: 0 }; for (let k = 0; k < 20; k++) { assert.ok(spotNear(g, s)); assert.ok(Math.hypot(s.x - p.x, s.z - p.z) < 35, 'a rider circling at speed in one place: spawns come on the near ring, not 70 m ahead'); }
  for (let t = 0; t < 60 * 8; t++) { p.x += 20 / 60; stayTick(g, 1 / 60); } assert.ok(!staying(g), 'a straight ride ends it'); assert.equal(stayMul(g), 1); p.x = x0; p.z = z0;
});
