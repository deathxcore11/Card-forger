// The Level Builder's foe, camp and meeting marks in the game: elite spots, guardian spots, enemy zones, camps, duelist meeting spots and the boss's landing.
// Called from the park objectives' tick (src/sim/parkobj.js, live only with pobjLive); each park's lists are made once in setupPark (foesState). Reuses the game's own systems:
//   elite spot     { k: 'elite', who, r: 14, leash: 24 }  one of the stage's own elites (spawnSpecial, src/sim/specials.js: the Sealed Warden's engine, the same hit, slam and health table as the
//                  stage's elite event). It stands at the mark until the rider comes inside r (or hits it), then chases and fights while the rider is inside leash; past leash it walks home and
//                  heals (specials.js parkFoeAct). Dead, it drops a lesser chest (the Chest table: a free 'park' chest) at its spot; once per run (a Test Drop: once per load, loadParkInto clears the state).
//                  `who` names a stage event (herald, jailer, executioner for an elite; warden, idols, coffins, mirror, masks, heir for a guardian); any other name is the stage's own usual one.
//   guardian spot  { k: 'boss', who, r: 20, leash: 32, unlock }  the same, from the stage's mini boss event, and a super chest (a sealed chest: the Elite table). unlock, a string, is kept in
//                  the run's results (results.js parks.unlocks, core/meta.js applyParks: meta.parkUnlocks), the way a park's shards and keepsakes are.
//   enemy zone     { k: 'enemyzone', r: 24, wave }  in a run, while the rider is in the park the horde's spawns come from inside the ring (zoneSpawn, called by stages.js spawner) and are of the
//                  wave's kind (husks: husks, scarabs: scarabs, mixed: the stage's own mix, none: nothing spawns in that park). In a Test Drop, a small steady trickle of that wave kind.
//   camp           { k: 'camp' }  riding within CAMP.r of it heals the rider by a rest's share of the missing life (RUNSPEC.descentHeal, the Descent's: the game's only rest) once per visit, and
//                  holds the Press (src/sim/press.js; his tap 11 Dec 4:53 PM ET, where the Broker's old shop stood): stay in its light (PRESS.light) while your summons make PRESS.kills
//                  kills and it presses a second copy of an item you hold; leaving the light resets the count; two pressings, then the plate cracks.
//   meeting spot   { k: 'duelmeet' }  src/sim/duel.js rivalRings counts a built place's mark as a rival ring for a run; a Test Drop wakes the map's first duelist there (wakeAltar) to be met.
//   boss landing   { k: 'bossarrive' }  startBoss (src/sim/specials.js) lands the stage's gate boss there (bossArrival). A Test Drop has no gate boss: it does nothing there.
// Events (view and sound): parkfoe (x, z, 1 guardian | 0 elite, key) a foe stands at its spot   parkfoefall (x, z, 1 guardian | 0 elite, key)  it fell, its chest is down   camprest (x, z, healed, key)
//   parkunlock (x, z, 0, unlock)  a guardian's unlock was won   parkmeet (x, z, 0, key)  a duelist waits at a meeting spot
import { toWorld, placeSpec } from '../gen/world/places.js';
import { heightAt } from './terrain.js';
import { spawnSpecial } from './specials.js';
import { spawnEnemy, enemyCount } from './enemies.js';
import { wakeAltar } from './duel.js';
import { PRESS, newPress, pressEarn } from './press.js';
import { STAGES, RUNSPEC } from '../data/stages.js';
import { cos, sin } from './dmath.js';
import { healP } from './items4.js';

const TAU = 6.283185307179586;
export const CAMP = { r: 6, dy: 6 };       // riding within 6 m (the brief) of the camp's mark, and within 6 m of its height
export const TRICKLE = { every: 2.5, max: 6 };       // a Test Drop's enemy zone: one spawn every 2.5 s while fewer than 6 foes stand
const ZONE_KIND = { husks: 'husk', scarabs: 'scarab' };

// a park's lists in the world, made once on its first visit
export function foesState(P, PO) {
  const at = (u, v) => toWorld(P, u, v);
  return {
    foes: (PO.foes || []).map(F => { const w = at(F.u, F.v); return { id: F.id, i: F.i, kind: F.kind, who: F.who, r: F.r, leash: F.leash, chest: F.chest, unlock: F.unlock, x: w[0], z: w[1], made: false, sp: null }; }),
    ezones: (PO.ezones || []).map(Z => { const w = at(Z.u, Z.v); return { i: Z.i, x: w[0], z: w[1], r: Z.r, wave: Z.wave }; }),
    camps: (PO.camps || []).map(C => { const w = at(C.u, C.v), y = P.hc + (C.y !== null ? C.y : 0); return { id: C.id, i: C.i, x: w[0], y, z: w[1], used: false, press: newPress(w[0], y, w[1]) }; }),
    meets: (PO.meets || []).map(M => { const w = at(M.u, M.v); return { i: M.i, x: w[0], z: w[1], made: false }; })
  };
}

// the stage event a foe plays: the named one when the stage table has it for that kind, else the stage's own usual elite or mini boss; health from the stage's own event
function eventFor(g, kind, who) {
  const spec = g.stageSpec || STAGES[0], roles = kind === 'boss' ? ['bossA', 'bossB'] : ['elite'];
  const own = spec.timeline.find(e => roles.includes(e.role)) || spec.timeline[0];
  let named = null; if (who) for (const S of STAGES) { const e = S.timeline.find(q => q.id === who && roles.includes(q.role)); if (e) { named = e; break; } }
  const pick = named || own;
  return { role: 'elite', id: pick.id, name: pick.name, engine: pick.engine, hpScale: own.hpScale, drop: null };
}
// one foe at its spot, asleep to the rider until it comes inside r (specials.js parkFoeAct). Both twins of an idols event carry the one shared state.
function spawnFoe(g, PS, F) {
  F.made = true; const ev = eventFor(g, F.kind, F.who), n0 = g.sp.length, at = { x: F.x, y: heightAt(F.x, F.z), z: F.z };
  spawnSpecial(g, ev, at, true);
  const st = { key: PS.key, kind: F.kind, r: F.r, leash: F.leash, chest: F.chest, unlock: F.unlock, hx: F.x, hz: F.z, eng: false, done: false };
  for (let k = n0; k < g.sp.length; k++) { const q = g.sp[k]; if (q.id !== ev.id) continue; q.park = st; q.hx = q.x; q.hz = q.z; if (F.who) q.look = F.who; if (F.kind === 'boss') q.guardian = true; }
  F.sp = g.sp[n0] || null; g.emit('parkfoe', F.x, F.z, F.kind === 'boss' ? 1 : 0, PS.key);
}
// its chest, at its spot, when it falls (called by specials.js dropChest): a super chest is the game's sealed chest (the Elite table), a lesser one a free park chest (the Chest table)
export function parkFoeDrop(g, sp) {
  const st = sp.park; if (!st || st.done) return; st.done = true;
  g.chests.push({ x: sp.x, y: sp.y, z: sp.z, open: false, kind: st.chest === 'super' ? 'sealed' : 'park', free: true, park: true }); g.event('banner', st.chest === 'super' ? 'A super chest appears.' : 'A lesser chest appears.'); g.emit('lootdrop', sp.x, sp.z);
  g.emit('parkfoefall', sp.x, sp.z, st.kind === 'boss' ? 1 : 0, st.key);
  const S = g.pobj; if (st.unlock && S) { S.unlocks = S.unlocks || []; if (!S.unlocks.includes(st.unlock)) S.unlocks.push(st.unlock); g.emit('parkunlock', sp.x, sp.z, 0, st.unlock); g.event('banner', 'Unlocked: ' + st.unlock + '.'); }
}

// the park's first visit: its foes stand, a Test Drop's meeting spot wakes the map's first duelist
export function foesEnter(g, S, PS) {
  PS.camps.forEach(C => { C.used = false; });
  S.ezones = PS.ezones.length ? PS.ezones : null; S.trickT = 0; S.trickN = 0;
  for (const F of PS.foes) if (!F.made) spawnFoe(g, PS, F);
  if (g.opts && g.opts.test) for (const M of PS.meets) if (!M.made) { M.made = true; const D = wakeAltar(g, null, M.x, M.z); if (D) { g.emit('parkmeet', M.x, M.z, 0, PS.key); g.event('banner', D.name + ' waits here to be met.'); } break; }       // (a run has its rings: duel.js rivalRings)
}
export function foesLeave(g, S, PS) { S.ezones = null; if (PS) for (const C of PS.camps) C.press.k = 0; }       // leaving the park leaves the Press's light

export function foesTick(g, S, PS, P, dt, E) {
  const p = g.p;
  if (PS.camps.length) {
    let near = null;
    for (const C of PS.camps) { const dx = p.x - C.x, dz = p.z - C.z; if (dx * dx + dz * dz > CAMP.r * CAMP.r || Math.abs(p.y - C.y) > CAMP.dy) continue; near = C;
      if (!C.used) { C.used = true; const lost = p.maxHp - p.hp, heal = healP(g, lost * RUNSPEC.descentHeal); g.emit('camprest', C.x, C.z, heal, PS.key); g.event('banner', 'You rest at the camp.' + (heal > 0 ? ' +' + Math.round(heal) + ' life.' : '')); } }
    for (const C of PS.camps) { const X = C.press; if (X.cracked) continue; const dx = p.x - C.x, dz = p.z - C.z, lit = dx * dx + dz * dz <= PRESS.light * PRESS.light && Math.abs(p.y - C.y) <= PRESS.dy;
      if (!lit) { if (X.k) g.emit('pressfill', C.x, C.z, 0, 0); X.k = 0; continue; }       // leaving the light resets the count
      const was = X.k; X.k += E && E.kills ? E.kills.length : 0; if (X.k !== was) g.emit('pressfill', C.x, C.z, Math.min(X.k, PRESS.kills), PRESS.kills);
      if (X.k >= PRESS.kills) { pressEarn(g, X, S.queue); g.event('banner', X.cracked ? 'The Press is ready: its last pressing.' : 'The Press is ready: a second copy of an item you hold.'); } }
  }
  if (PS.ezones.length && g.opts && g.opts.test) {       // a Test Drop: the wave trickles in so the zone can be tried (a run's own horde comes from zoneSpawn)
    S.trickT = (S.trickT || 0) + dt; if (S.trickT >= TRICKLE.every) { S.trickT = 0; const Z = PS.ezones[(S.trickN || 0) % PS.ezones.length]; S.trickN = (S.trickN || 0) + 1;
      if (Z.wave !== 'none' && enemyCount(g.en) < TRICKLE.max) { const kind = Z.wave === 'mixed' ? (S.trickN % 2 ? 'husk' : 'scarab') : ZONE_KIND[Z.wave], q = inZone(g, Z); spawnEnemy(g, kind, q); } }
  }
}
// a point inside a zone ring (the seeded spawn stream), never at its very middle
function inZone(g, Z) { const a = g.rsp() * TAU, d = Z.r * (0.25 + 0.75 * Math.sqrt(g.rsp())); return { x: Z.x + cos(a) * d, z: Z.z + sin(a) * d }; }

// the horde's spawn in a run (stages.js spawner): null when the rider is in no zone's park (the horde spawns as always); { none: true } in a 'none' zone; else the kind and the spot
export function zoneSpawn(g, kind) {
  const S = g.pobj, L = S && S.ezones; if (!L || (g.opts && g.opts.test)) return null;
  const Z = L[L.length > 1 ? Math.floor(g.rsp() * L.length) % L.length : 0]; if (Z.wave === 'none') return { none: true };
  return { kind: ZONE_KIND[Z.wave] || kind, at: inZone(g, Z) };
}

// where the gate boss lands: the bossarrive mark of a built place of the map (the one nearest the arena), else null (the map's own spot)
export function bossArrival(g) {
  const PK = g.map && g.map.world && g.map.world.parks; if (!PK || !PK.byId || (g.opts && g.opts.test)) return null;
  const ac = (g.map.arena && g.map.arena.center) || { x: 0, z: 0 }; let best = null, bd = 1e18;
  for (const id of Object.keys(PK.byId).sort()) { const P = PK.byId[id], sp = placeSpec(P.kind || id), m = sp && Array.isArray(sp.marks) ? sp.marks.find(k => k && k.k === 'bossarrive' && Number.isFinite(k.u) && Number.isFinite(k.v)) : null; if (!m) continue;
    const w = toWorld(P, m.u, m.v), d = (w[0] - ac.x) * (w[0] - ac.x) + (w[1] - ac.z) * (w[1] - ac.z); if (d < bd) { bd = d; best = { x: w[0], z: w[1] }; } }
  return best;
}
