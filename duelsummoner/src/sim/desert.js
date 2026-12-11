// The desert's codex enemies' own rules (data/enemies.js `rule`; codex.json and Bible ch. 8). Each rides on the swarm engine the enemy plays
// (sim/enemies.js), and each has the tell the codex names and a fair answer. The engines call in here: at spawn, each tick (an aura, or movement the
// rule takes over), on a hit (damageEnemy), on a death (killEnemy) and when an enemy bolt reaches the duelist (updateBolts).
import { KINDS, KIND_LIST } from '../data/enemies.js';
import { CFG } from '../data/config.js';
import { sin, cos } from './dmath.js';
import { walk } from './steer.js';
import { addFx, dropPickup, PICK_COIN } from './combat.js';
import { spawnEnemy } from './enemies.js';
import { placeObject } from './world.js';
import { knockOff } from './ride.js';

const WIND = 16, RANGED = { bolt: 1, beam: 1, seeker: 1, spit: 1, quills: 1, swarm: 1 }, MELEE = { charge: 1, slash: 1, bite: 1, sting: 1, grab: 1, pounce: 1, roll: 1, tail: 1 };       // the moves (src/data/moves.js): Shot and Touch; a Drop, a Ground move and a Breath are area
const COL = [0xf08040, 0xffe060, 0x8fd8f0, 0x8ad048, 0xbfeee0, 0xc09050, 0xfff0b0, 0x8a5ac0];       // by element bit index: the summons' own element colours (sim/fusion.js)
export const ELEMENT_COLOR = COL;

// The tells, for the sound (the sound thread's ask, 1 Dec): foe(x, z, kind id 7..22, what), what = tell | act | hop1..3 | pulse | glow:<element bit 0..7> | flash | turn | lift | crack | under | up | out | bite | net | hold.
// tell and act are the engine's wind-up and its strike (sim/enemies.js); the rest are the codex moves here. The Coin Thief's steal and the Urn Splitter's split keep their own events.
const foe = (g, i, what) => g.emit('foe', g.en.x[i], g.en.z[i], g.en.kind[i], what);

// ---- spawn ----
export function ruleSpawn(g, i, K) {
  const e = g.en;
  if (K.rule === 'resist') {       // the totem takes the element that has dealt the most this run, so the answer is the duelist's other one
    const T = g.elTally; let best = 0; if (T) for (let k = 1; k < 8; k++) if (T[k] > T[best]) best = k; e.xS[i] = best + 1; foe(g, i, 'glow:' + best);       // the totem glows that element (its bit, 0 to 7)
  } else if (K.rule === 'mirror') e.xT[i] = g.rsp() * K.mirror.period;       // the shards do not all turn at once
  else if (K.rule === 'burrow') foe(g, i, 'under');       // it goes under the sand: the ripple
}

// the hit's direction (from its source to the enemy), or null for an area hit; and whether it was a shot (a bolt, a beam, a seeker)
const dir = { x: 0, z: 0, ranged: false };
function hitDir(g, i, o) {
  const e = g.en;
  if (o.kx !== undefined) { const l = Math.sqrt(o.kx * o.kx + o.kz * o.kz); if (l < 1e-6) return null; dir.x = o.kx / l; dir.z = o.kz / l; dir.ranged = !!o.shot; return dir; }
  const H = g.hitFrom; if (!H || !H.d || !(RANGED[H.d] || MELEE[H.d])) return null;
  const hx = e.x[i] - H.sx, hz = e.z[i] - H.sz, l = Math.sqrt(hx * hx + hz * hz); if (l < 1e-6) return null;
  dir.x = hx / l; dir.z = hz / l; dir.ranged = !!RANGED[H.d]; return dir;
}

// ---- a hit: returns the damage that gets through (0: none) ----
export function ruleHit(g, i, dmg, o) {
  const e = g.en, K = KIND_LIST[e.kind[i]], el = o.elem || (o.flame ? 1 : 0);
  if (g.totemN && el) for (let t = 0; t < g.totemN; t++) {       // Totem Carrier: enemies near it resist the totem's element
    const T = g.totems[t], dx = e.x[i] - T[0], dz = e.z[i] - T[1]; if ((el & T[2]) && dx * dx + dz * dz < T[3] * T[3]) { dmg *= KINDS.totem.resist.mul; break; }
  }
  switch (K.rule) {
    case 'burrow': if (e.st[i] !== 1) return 0; break;       // safe in the sand until it surfaces
    case 'shield': {
      if (e.xT[i] > 0) break;       // lifted: the shield is down
      if ((el & WIND) || o.knock !== undefined) { e.xT[i] = K.shield.lift; foe(g, i, 'lift'); e.root[i] = Math.max(e.root[i], K.shield.lift); g.event('block', { x: e.x[i], y: e.y[i] + 1.2, z: e.z[i] }); break; }       // Gust lifts it off its feet
      const h = hitDir(g, i, o); if (!h) break;       // area goes round the shield
      const fx = sin(e.face[i]), fz = cos(e.face[i]);
      if (-(h.x * fx + h.z * fz) > cos(K.shield.arc * Math.PI / 180)) { g.event('block', { x: e.x[i] + fx * 0.6, y: e.y[i] + 1.0, z: e.z[i] + fz * 0.6 }); return 0; }
      break;
    }
    case 'mirror': {
      if (!mirrorUp(e, i, K)) break;
      const h = hitDir(g, i, o); if (!h || !h.ranged) break;       // melee and area break it
      const S = 18, life = 1.4, back = Math.min(dmg, 14) * 0.6 * (g.dmgMul || 1);
      g.fireBolt(e.x[i] - h.x * 0.8, e.y[i] + 1.0, e.z[i] - h.z * 0.8, -h.x * S, -h.z * S, life, back, 0.6, 'Mirror Shard (turned shot)');
      g.event('block', { x: e.x[i], y: e.y[i] + 1.0, z: e.z[i] }); foe(g, i, 'turn'); return 0;
    }
    case 'split': e.xT[i] = dmg; break;       // the last hit's size: one hit as big as its health stops the split
  }
  return dmg;
}
export const mirrorUp = (e, i, K) => { const M = K.mirror, ph = e.xT[i] % M.period; return ph >= M.flash && ph < M.flash + M.up; };

// ---- each tick, before the engine: true when the rule moved the enemy itself ----
export function rulePre(g, i, K, o, dt, spd, dx, dz, d) {
  const e = g.en;
  if (K.rule === 'thief') {
    if (e.loot[i] > 0) { walk(g, o, -dx / d, -dz / d, spd, dt, K.radius, CFG.enemy.stepUp); o.dx = -dx / d; o.dz = -dz / d; return true; }       // it runs with what it took
    const m = g.pick, T = K.thief; let best = -1, bd = T.seek * T.seek;
    for (let j = 0; j < m.max; j++) if (m.alive[j] && m.kind[j] === PICK_COIN && m.ht[j] < 0) { const cx = m.x[j] - o.x, cz = m.z[j] - o.z, c2 = cx * cx + cz * cz; if (c2 < bd) { bd = c2; best = j; } }
    if (best < 0) return false;
    if (bd < T.grab * T.grab) { e.loot[i] += m.val[best]; m.alive[best] = 0; g.emit('steal', o.x, o.z); return true; }
    const cl = Math.sqrt(bd), ux = (m.x[best] - o.x) / cl, uz = (m.z[best] - o.z) / cl; walk(g, o, ux, uz, spd, dt, K.radius, CFG.enemy.stepUp); o.dx = ux; o.dz = uz; return true;
  }
  return false;
}

// ---- each tick, after the engine: the auras and the timers ----
export function rulePost(g, i, K, dt) {
  const e = g.en;
  switch (K.rule) {
    case 'heal': {       // Censer Bearer: a pulse of smoke heals the enemies in it; while it burns, the smoke is out
      e.xT[i] -= dt; if (e.xT[i] > 0) break; const H = K.heal; e.xT[i] = H.every;
      if (e.burn[i] > 0) break;
      foe(g, i, 'pulse');
      addFx(g, { type: 'ring', owner: 0, x: e.x[i], y: e.y[i] + 0.2, z: e.z[i], r: H.radius, dur: 0.5, color: 0x6fd08a });
      for (let j = 0; j < e.max; j++) { if (!e.alive[j] || j === i) continue; const ax = e.x[j] - e.x[i], az = e.z[j] - e.z[i]; if (ax * ax + az * az < H.radius * H.radius && e.hp[j] < e.mhp[j]) e.hp[j] = Math.min(e.mhp[j], e.hp[j] + H.hp * (g.hpMul || 1)); }
      break;
    }
    case 'resist': { const T = g.totems || (g.totems = []); const r = T[g.totemN] || (T[g.totemN] = [0, 0, 0, 0]); r[0] = e.x[i]; r[1] = e.z[i]; r[2] = 1 << (e.xS[i] - 1); r[3] = K.resist.radius; g.totemN++; break; }
    case 'shield': if (e.xT[i] > 0) e.xT[i] -= dt; break;
    case 'mirror': { e.xT[i] += dt; const M = K.mirror, ph = e.xT[i] % M.period; if (ph < dt) foe(g, i, 'flash');       /* once, as the flash begins */ if (ph < M.flash && ((ph / 0.15) | 0) % 2 === 0) e.flash[i] = Math.max(e.flash[i], 0.05); break; }       // it flashes before it turns shots
    case 'split': if (e.gen[i] < K.split.times && e.hp[i] < e.mhp[i] * 0.5 && !e.xS[i]) { e.xS[i] = 1; foe(g, i, 'crack'); }       /* once, as the cracks begin to glow */
      if (e.gen[i] < K.split.times && e.hp[i] < e.mhp[i] * 0.5 && ((g.t * 4) | 0) % 2 === 0) e.flash[i] = Math.max(e.flash[i], 0.03); break;       // its cracks glow before it splits
  }
}
// Shield Husk: slow to turn
export function turnSlow(K, from, to, dt) { let a = to - from; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; const m = K.shield.turn * dt; return from + Math.max(-m, Math.min(m, a)); }

// ---- a death ----
export function ruleDeath(g, i, K, x, y, z) {
  const e = g.en;
  if (K.rule === 'split') {
    const S = K.split, gen = e.gen[i]; if (gen >= S.times || e.root[i] > 0 || e.xT[i] >= e.mhp[i]) return;       // one big hit, or frozen: no split
    const hp = e.mhp[i] * S.hp, sz = (e.size[i] || 1) * S.size;
    for (const s of [-1, 1]) { if (!spawnEnemy(g, 'urnSplitter', { x: x + s * 0.7, z })) continue; const j = g.lastSlot; e.gen[j] = gen + 1; e.hp[j] = e.mhp[j] = hp; e.size[j] = sz; e.fresh[j] = 0; }
    g.emit('split', x, z);
  } else if (K.rule === 'thief' && e.loot[i] > 0) dropPickup(g, PICK_COIN, x, y, z, Math.ceil(e.loot[i] * 2));       // all it stole, and as much again
  else if (K.rule === 'mimic') { placeObject(g, 'cchest', { x, y, z }); g.event('banner', 'The Wrapped Mimic falls. Its chest is yours.'); }
}

// ---- the Wrapped Mimic: a chest at its spot that breathes ----
export function mimicOut(g, c, bit) {
  c.open = true; c.gone = true;
  if (!spawnEnemy(g, 'wrappedMimic', { x: c.x, z: c.z })) return;
  foe(g, g.lastSlot, 'out'); if (bit) foe(g, g.lastSlot, 'bite');
  if (bit) { g.hurtPlayer(KINDS.wrappedMimic.bite * (g.dmgMul || 1), true, 'Wrapped Mimic'); g.event('banner', 'The chest bites. A Wrapped Mimic.'); }
  else g.event('banner', 'The chest was a Wrapped Mimic.');
}
export function mimicsNear(g, x, z, r) {
  const W = g.world; if (!W || !W.mimics) return;
  for (const c of W.cchests) if (c.mimic && !c.open) { const dx = c.x - x, dz = c.z - z, rr = r + 0.9; if (dx * dx + dz * dz < rr * rr) mimicOut(g, c, false); }
}

// ---- the Net Thrower's net reaching the duelist: in the air it misses; on the card it knocks the rider off (a bail you took on purpose already did) ----
export function netHit(g, b) {
  const p = g.p; if (!p.grounded) return false;
  g.emit('foe', p.x, p.z, KINDS.netThrower.id, 'net');
  if (p.ride && p.ride.on) knockOff(g); else p.netT = KINDS.netThrower.net.slow;       // on foot: slowed instead
  return true;
}
