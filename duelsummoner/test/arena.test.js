// The bench arena (src/sim/arena.js, dev only): the spawn ring, the rider out of play (cannot be hurt, cannot end the run, pinned at the centre as the summons' anchor),
// the steady horde, and the setup words (arena=1 with test=custom) in the bench's pure part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, arenaOn, arenaOff, arenaLive, arenaSpawn, arenaTick, ringSpots, riderUntargetable, arenaCentre } from '../src/sim/arena.js';
import { ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { enemyCount, spawnEnemy } from '../src/sim/enemies.js';
import { parseSetup, cleanSetup, BENCH_FNS } from '../src/core/bench.js';
import { mk, run, I } from './ride-rig.mjs';

const game = () => { ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I); g.god = false; return g; };
const alive = g => { const e = g.en, out = []; for (let i = 0; i < e.max; i++) if (e.alive[i]) out.push(i); return out; };

test('the ring: spawns stand on the edge, all round the centre, never inside the floor', () => {
  const g = game(); const P = customPlace(g); arenaOn(g, { centre: () => ({ x: P.x, z: P.z }) }); run(g, 1, I);
  const c = arenaCentre(g); assert.ok(Math.abs(c.x - P.x) < 1e-6 && Math.abs(c.z - P.z) < 1e-6, 'the centre is the park\'s middle');
  const spots = ringSpots(g, 24); assert.equal(spots.length, 24);
  for (const s of spots) { const d = Math.hypot(s.x - c.x, s.z - c.z); assert.ok(d >= ARENA.r + 0.99 && d <= ARENA.r + 2.6, 'on the edge ring: ' + d.toFixed(2)); }
  const q = [0, 0, 0, 0]; for (const s of spots) q[(s.x > c.x ? 1 : 0) + (s.z > c.z ? 2 : 0)]++; assert.ok(q.every(n => n >= 3), 'all round: ' + q);
  for (const i of alive(g)) g.en.alive[i] = 0; assert.equal(arenaSpawn(g, 'husk', 12), 12); assert.equal(enemyCount(g.en), 12);
  for (const i of alive(g)) { const d = Math.hypot(g.en.x[i] - c.x, g.en.z[i] - c.z); assert.ok(d > ARENA.r, 'spawned outside the floor, walking in: ' + d.toFixed(2)); }
  run(g, 120, I); let closer = 0; for (const i of alive(g)) if (Math.hypot(g.en.x[i] - c.x, g.en.z[i] - c.z) < ARENA.r) closer++;
  assert.ok(closer >= 6, 'after 2 s the horde has walked in toward the summons (' + closer + ' of ' + enemyCount(g.en) + ' inside)');
});

test('the rider: untargetable, never hurt, never ends the run, pinned at the centre as the anchor', () => {
  const g = game(); arenaOn(g, {}); run(g, 2, I); const c = arenaCentre(g);
  assert.ok(riderUntargetable(g)); const hp = g.p.hp;
  assert.equal(g.hurtPlayer(9999, true, 'test', 0), false, 'a hit on the anchor lands nothing'); assert.equal(g.p.hp, hp); assert.equal(g.over, false);
  g.ev.length = 0; g.hurtPlayer(50, false, 'test', 0); run(g, 1, I); assert.ok(!g.ev.some(e => e[0] === 'hurt'), 'no hurt is sent (no flinch, no shake)');
  for (let k = 0; k < 40; k++) spawnEnemy(g, 'husk', { x: c.x + Math.sin(k) * 1.5, z: c.z + Math.cos(k) * 1.5 });       // a crowd right on the anchor
  run(g, 600, () => ({ f: 1, r: 0.6, yaw: 0, dash: 1, jump: 1 }));       // ten seconds of input that would ride away
  assert.equal(g.over, false, 'the run goes on'); assert.equal(g.p.hp, g.p.maxHp, 'whole');
  assert.ok(Math.hypot(g.p.x - c.x, g.p.z - c.z) < 1e-6, 'still at the centre'); assert.ok(Math.abs(g.p.vx) + Math.abs(g.p.vz) < 1e-9, 'still');
  arenaOff(g); assert.ok(!arenaLive(g)); assert.ok(!riderUntargetable(g));
});

test('the summons stay with the anchor, at their normal leash, and are not cleared by a sandbox park', () => {
  const g = game(); g.opts.test.sandbox = true; arenaOn(g, {}); const c = arenaCentre(g);
  g.field.monsters[0] = { id: 'ember-wyvern', level: 3, cd: 0.1, ang: 0, x: c.x, y: g.p.y, z: c.z, px: c.x, py: g.p.y, pz: c.z };
  run(g, 240, I); const m = g.field.monsters[0]; assert.ok(m, 'kept (a sandbox park clears summons only outside the arena)');
  assert.ok(Math.hypot(m.x - c.x, m.z - c.z) <= 18 + 4.5, 'within the leash of its slot round the anchor: ' + Math.hypot(m.x - c.x, m.z - c.z).toFixed(1));
});

test('the steady horde tops up to n from the edge, of the kinds asked for in turn', () => {
  const g = game(); for (const i of alive(g)) g.en.alive[i] = 0; arenaOn(g, { horde: 20, kind: 'husk,golem' }); run(g, 400, I);
  const n = enemyCount(g.en); assert.ok(n >= 14 && n <= 20, 'about 20 kept: ' + n);
  const kinds = new Set(alive(g).map(i => g.en.kind[i])); assert.ok(kinds.size >= 2, 'both kinds');
  assert.ok(g.arena.made >= 20);
  arenaOn(g, { horde: 0 }); for (const i of alive(g)) g.en.alive[i] = 0; run(g, 60, I); assert.equal(enemyCount(g.en), 0, 'horde 0 stops the stream');
});

test('the bench words: arena=1 with test=custom, horde=n; refused without test=custom; setArena is a bench call', () => {
  const w = o => n => (o[n] === undefined ? null : o[n]);
  const S = cleanSetup(parseSetup(w({ test: 'custom', arena: '1', horde: '30' })));
  assert.equal(S.arena, true); assert.equal(S.horde, 30); assert.equal(S.test, 'custom');
  const warns = []; const T = cleanSetup(parseSetup(w({ arena: '1', go: '1' })), undefined, t => warns.push(t)); assert.equal(T.arena, undefined); assert.ok(warns.some(t => /arena=1 needs test=custom/.test(t)));
  assert.ok(BENCH_FNS.includes('setArena'));
});

test('toughness: hp multiplies the hit points of enemies the arena spawns, and only those', () => {
  const g = game(); const P = customPlace(g); arenaOn(g, { centre: () => ({ x: P.x, z: P.z }) }); run(g, 1, I);
  for (const i of alive(g)) g.en.alive[i] = 0; arenaSpawn(g, 'husk', 1); const base = g.en.hp[g.lastSlot];
  arenaOn(g, { hp: 6 }); arenaSpawn(g, 'husk', 1); const i = g.lastSlot;
  assert.ok(Math.abs(g.en.hp[i] - base * 6) < 1e-6, 'six times: ' + g.en.hp[i] + ' vs ' + base); assert.equal(g.en.mhp[i], g.en.hp[i]);
  arenaOn(g, { hp: 'x' }); assert.equal(g.arena.hp, 1);
});
