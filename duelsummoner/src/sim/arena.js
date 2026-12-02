// The bench arena (dev only: reached through src/core/bench.js, arena=1 with test=custom or setArena()). A round, flat floor about 40 m across seen from above:
// no rider in play, only the summons fighting hordes that walk in from the edge. The rider stays in the sim as an invisible anchor pinned at the centre, so the summons
// keep their own slots and leash round it (src/sim/monsters.js); it cannot be hurt, cannot die and never ends the run. Enemies spawned in the arena stand on the edge ring.
// Nothing here runs unless g.arena is on; the bench is the only thing that turns it on.
import { spawnEnemy, enemyCount } from './enemies.js';
import { KINDS } from '../data/enemies.js';
import { heightAt } from './terrain.js';
import { sin, cos } from './dmath.js';

const TAU = 6.283185307179586;
export const ARENA = { r: 20, ring: 21, jitter: 0.12, streamCap: 160, streamEvery: 0.35, streamBatch: 4 };

// turn the arena on (o: { cx, cz } the centre, else the anchor's place when the first tick runs; r the floor radius; horde: n enemies kept coming, hp: a hit point multiplier for enemies the arena spawns (0.1 to 1000, default 1), kind: their kind (or a list, 'husk,golem', taken in turn), centre: fn(g) -> {x, z})
export function arenaOn(g, o) {
  o = o || {}; const A = g.arena && g.arena.on ? g.arena : { on: true, acc: 0, made: 0 };
  A.on = true; A.r = Number.isFinite(+o.r) && +o.r >= 8 ? Math.min(60, +o.r) : (A.r || ARENA.r); A.ring = A.r + 1;
  if (Number.isFinite(o.cx) && Number.isFinite(o.cz)) { A.cx = o.cx; A.cz = o.cz; } else if (!Number.isFinite(A.cx)) { A.cx = NaN; A.cz = NaN; }
  if (o.centre) A.centre = o.centre;
  if (o.hp !== undefined) A.hp = Number.isFinite(+o.hp) ? Math.max(0.1, Math.min(1000, +o.hp)) : 1;
  if (o.horde !== undefined) A.horde = Math.max(0, Math.min(ARENA.streamCap, o.horde | 0));
  if (o.kind !== undefined) { const L = (Array.isArray(o.kind) ? o.kind : String(o.kind).split(',')).map(s => String(s).trim()).filter(k => KINDS[k]); A.kinds = L.length ? L : ['husk']; } if (!A.kinds) A.kinds = ['husk'];
  A.kind = A.kinds.join(',');
  g.arena = A; return A;
}
export function arenaOff(g) { if (g.arena) g.arena.on = false; return g.arena || null; }
export const arenaLive = g => !!(g && g.arena && g.arena.on);
// enemies never take the anchor as a target that can be hurt (src/sim/game.js hurtPlayer asks this first)
export const riderUntargetable = g => arenaLive(g);

// where the centre is, once known (the anchor's own place at the first tick when nothing else gave one)
export function arenaCentre(g) {
  const A = g.arena; if (!A) return null;
  if (!Number.isFinite(A.cx)) { const c = A.centre ? A.centre(g) : null; if (c && Number.isFinite(c.x) && Number.isFinite(c.z)) { A.cx = c.x; A.cz = c.z; } else { A.cx = g.p.x; A.cz = g.p.z; } }
  return { x: A.cx, z: A.cz, y: heightAt(A.cx, A.cz) };
}

// n points on the edge ring, evenly spread from a turn the spawn stream picks (and a small jitter each), so a horde comes from every side
export function ringSpots(g, n, r) {
  const c = arenaCentre(g), R = r || g.arena.ring, a0 = g.rsp() * TAU, out = [];
  for (let k = 0; k < n; k++) { const a = a0 + k * TAU / Math.max(1, n) + (g.rsp() - 0.5) * ARENA.jitter * TAU / Math.max(1, n) * 4, d = R + g.rsp() * 1.5; out.push({ x: c.x + sin(a) * d, z: c.z + cos(a) * d }); }
  return out;
}
export function arenaSpawn(g, id, n) { let made = 0; const m = (g.arena && g.arena.hp) || 1; for (const at of ringSpots(g, n)) if (spawnEnemy(g, id, at)) { made++; if (m !== 1) { const e = g.en, i = g.lastSlot; e.hp[i] *= m; e.mhp[i] = e.hp[i]; } } if (g.arena) g.arena.made += made; return made; }       // hp: the arena's toughness, a hit point multiplier (arena only), so several elements land before a kill

// one tick, after the test drop's own tick: the anchor is pinned at the centre, whole and still; the steady stream tops the horde up from the edge
export function arenaTick(g, dt) {
  if (!arenaLive(g)) return;
  const A = g.arena, c = arenaCentre(g), p = g.p;
  p.x = p.px = c.x; p.z = p.pz = c.z; p.y = p.py = c.y; p.vx = p.vz = p.vy = 0; p.grounded = true; p.sliding = false; p.heldT = 0;
  if (p.ride) p.ride.speed = 0; p.hp = p.maxHp; g.grace = Math.max(g.grace || 0, 0.1);
  if (A.horde > 0) { A.acc += dt; if (A.acc >= ARENA.streamEvery) { A.acc = 0; const need = Math.min(ARENA.streamBatch, A.horde - enemyCount(g.en)); for (let k = 0; k < need; k++) { A.ki = ((A.ki | 0) + 1) % A.kinds.length; arenaSpawn(g, A.kinds[A.ki], 1); } } }
}
