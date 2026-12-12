// Player-side projectiles (cards, fire lines, fireballs, homing bolts), enemy bolts, and pickups.
import { teachTribute } from './teach.js';
import { sealPick } from './seals.js';
import { traitShot, DRIFT } from './traits.js';
import { v2Event } from './items3.js';
import { purse } from './econ.js';
import { CFG } from '../data/config.js';
import { RUN } from '../data/waves.js';
import { heightAt, moveXZ } from './terrain.js';
import { damageEnemy, explode, addFx, PICK_XP, PICK_COIN, PICK_HEART } from './combat.js';
import { collectPowerup } from './powerups.js';
import { procEvent } from './procs.js';
import { POWER, POWERUPS, PICK_CHASE } from '../data/powerups.js';
import { breakVasesNear } from './world.js';
import { netHit } from './desert.js';
import { sin, cos, atan2 } from './dmath.js';
import { solidAt } from './colliders.js';
import { smashProps } from './smash.js';
import { healP, splitShot, wallStops } from './items4.js';
import { X4 } from '../data/items4.js';

export const KIND_CARD = 0, KIND_FIRE = 1, KIND_LOB = 2, KIND_HOMING = 3;
const MAXHITS = 6;

export function makeShots(max) {
  const f = () => new Float32Array(max);
  return { max, alive: new Uint8Array(max), kind: new Uint8Array(max), flame: new Uint8Array(max), pierce: new Int8Array(max), nHit: new Uint8Array(max), hits: new Int32Array(max * MAXHITS),
    src: new Uint8Array(max), chain: new Int16Array(max).fill(-1), x: f(), y: f(), z: f(), vx: f(), vy: f(), vz: f(), life: f(), dmg: f(), splash: f(), tx: f(), tz: f(), t0: f(), dur: f(), target: new Int32Array(max), speed: f(),
    px: f(), py: f(), pz: f(), drift: new Uint8Array(max) };
}
export function makePickups(max) { return { max, alive: new Uint8Array(max), kind: new Uint8Array(max), val: new Float32Array(max), x: new Float32Array(max), y: new Float32Array(max), z: new Float32Array(max), age: new Float32Array(max), far: new Uint8Array(max), ht: new Float32Array(max).fill(-1), hd: new Float32Array(max) }; }
export function makeBolts(max) { const a = []; for (let i = 0; i < max; i++) a.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, life: 0, dmg: 0, r: 0.9, px: 0, pz: 0 }); return a; }

function slot(s) { for (let i = 0; i < s.max; i++) if (!s.alive[i]) return i; return -1; }
function init(s, i, kind, x, y, z, flame, dmg) {
  s.alive[i] = 1; s.kind[i] = kind; s.x[i] = s.px[i] = x; s.y[i] = s.py[i] = y; s.z[i] = s.pz[i] = z; s.flame[i] = flame | 0; s.dmg[i] = dmg; s.nHit[i] = 0; s.pierce[i] = 0; s.target[i] = -1; s.vx[i] = s.vy[i] = s.vz[i] = 0; if (s.drift) s.drift[i] = 0;
}

// straight shot at a point (card throw, fire line)
export function fireShot(g, kind, x, y, z, tx, ty, tz, speed, life, dmg, o) {
  const s = g.shots, i = slot(s); if (i < 0) return -1;
  o = o || {}; init(s, i, kind, x, y, z, o.flame, dmg); if (s.split) s.split[i] = 0; s.src[i] = g.curSrc; s.chain[i] = g.curChain >= 0 ? g.curChain : -1;       // a Fusion cast this shot carries (src/sim/fusion.js): its next layer fires from what it hits
  const dx = tx - x, dy = ty - y, dz = tz - z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  s.vx[i] = dx / l * speed; s.vy[i] = dy / l * speed; s.vz[i] = dz / l * speed; s.life[i] = life; s.pierce[i] = o.pierce || 0; s.speed[i] = speed; s.splash[i] = o.burst || 0; traitShot(g, s, i);       // (Seed Drift's shots drift: traits.js) burst: a fire line's end burst radius (before Reach), dmg x BURST_SHARE
  return i;
}
export function fireLob(g, x, y, z, tx, tz, flight, dmg, splash, flame) {
  const s = g.shots, i = slot(s); if (i < 0) return -1;
  init(s, i, KIND_LOB, x, y, z, flame, dmg); s.src[i] = g.curSrc; s.chain[i] = g.curChain >= 0 ? g.curChain : -1;
  s.tx[i] = tx; s.tz[i] = tz; s.t0[i] = 0; s.dur[i] = flight; s.splash[i] = splash; s.life[i] = flight + 0.5; s.vx[i] = x; s.vz[i] = z; s.vy[i] = y;   // vx,vz,vy hold the start point
  return i;
}
export function fireHoming(g, x, y, z, target, speed, life, dmg, sp) {       // sp: an elite or boss to chase (target is then -2 - its index in g.sp)
  const s = g.shots, i = slot(s); if (i < 0) return -1;
  init(s, i, KIND_HOMING, x, y, z, false, dmg); s.src[i] = g.curSrc; s.chain[i] = g.curChain >= 0 ? g.curChain : -1;
  s.target[i] = sp ? -2 - g.sp.indexOf(sp) : target; s.speed[i] = speed; s.life[i] = life; s.vy[i] = 0;
  const e = g.en; let dx = (sp ? sp.x : e.x[target]) - x, dz = (sp ? sp.z : e.z[target]) - z; const l = Math.sqrt(dx * dx + dz * dz) || 1; s.vx[i] = dx / l * speed; s.vz[i] = dz / l * speed;
  return i;
}

const near = new Int32Array(CFG.enemy.max);

export function updateShots(g, dt) {
  const s = g.shots, e = g.en;
  for (let i = 0; i < s.max; i++) {
    if (!s.alive[i]) continue;
    g.curSrc = s.src[i]; g.curChain = s.chain[i];
    s.px[i] = s.x[i]; s.py[i] = s.y[i]; s.pz[i] = s.z[i];
    s.life[i] -= dt;
    const kind = s.kind[i];
    if (kind === KIND_LOB) {
      s.t0[i] += dt; const t = Math.min(1, s.t0[i] / s.dur[i]);
      s.x[i] = s.vx[i] + (s.tx[i] - s.vx[i]) * t; s.z[i] = s.vz[i] + (s.tz[i] - s.vz[i]) * t;
      s.y[i] = s.vy[i] + (heightAt(s.tx[i], s.tz[i]) + 0.3 - s.vy[i]) * t + 4 * 3 * t * (1 - t);
      if (t >= 1) {
        s.alive[i] = 0;
        splash(g, s.tx[i], heightAt(s.tx[i], s.tz[i]), s.tz[i], s.splash[i], s.dmg[i], s.flame[i]);
      }
      continue;
    }
    if (kind === KIND_HOMING) {
      let t = s.target[i]; const tsp = t <= -2 ? g.sp[-2 - t] : null;
      if (tsp && tsp.alive && !tsp.dead) {           // chasing an elite or boss
        const dx = tsp.x - s.x[i], dz = tsp.z - s.z[i], l = Math.sqrt(dx * dx + dz * dz) || 1, k = Math.min(1, dt * 9);
        s.vx[i] += (dx / l * s.speed[i] - s.vx[i]) * k; s.vz[i] += (dz / l * s.speed[i] - s.vz[i]) * k;
        s.vy[i] += ((tsp.y + 1.2 - s.y[i]) / l * s.speed[i] - s.vy[i]) * k;
      } else {
      if (t < 0 || !e.alive[t]) { t = g.nearest(s.x[i], s.z[i], 30); s.target[i] = t; }
      if (t >= 0) {
        const dx = e.x[t] - s.x[i], dz = e.z[t] - s.z[i], l = Math.sqrt(dx * dx + dz * dz) || 1, k = Math.min(1, dt * 9);
        s.vx[i] += (dx / l * s.speed[i] - s.vx[i]) * k; s.vz[i] += (dz / l * s.speed[i] - s.vz[i]) * k;
        s.vy[i] += ((e.y[t] + 0.9 - s.y[i]) / l * s.speed[i] - s.vy[i]) * k;
      }
      }
    }
    if (s.drift[i] && kind !== KIND_LOB) { const n = g.nearest(s.x[i], s.z[i], DRIFT.r); if (n >= 0) { const dx = e.x[n] - s.x[i], dz = e.z[n] - s.z[i], l = Math.sqrt(dx * dx + dz * dz) || 1, sp = Math.sqrt(s.vx[i] * s.vx[i] + s.vz[i] * s.vz[i]) || 1, k = Math.min(1, DRIFT.turn * dt); s.vx[i] += (dx / l * sp - s.vx[i]) * k; s.vz[i] += (dz / l * sp - s.vz[i]) * k; } }       // Seed Drift: the shot turns toward the nearest enemy
    s.x[i] += s.vx[i] * dt; s.y[i] += s.vy[i] * dt; s.z[i] += s.vz[i] * dt;
    if (s.life[i] <= 0 || s.y[i] < heightAt(s.x[i], s.z[i])) { if (s.life[i] > 0 && g.big) g.emit('chip', s.x[i], s.z[i], 3, g.map.regionAt ? g.map.regionAt(s.x[i], s.z[i]).type : -1); s.alive[i] = 0; endBurst(g, s, i); continue; }       // a shot that ends on rock or a wall knocks chips off it
    if (kind !== KIND_HOMING && g.colliders && g.colliders.big) { const c = solidAt(g.colliders, s.x[i], s.z[i], 0.25); if (c && s.y[i] < c.top + 0.2) {       // a standing prop is in the way: a breakable one is smashed and takes one pierce (or the shot), anything else stops the shot
      if (c.brk) smashProps(g, c.x, c.z, 0.2); else g.emit('chip', s.x[i], s.z[i], 5);
      if (c.brk && s.pierce[i] > 0) s.pierce[i]--; else { s.alive[i] = 0; endBurst(g, s, i); continue; } } }
    breakVasesNear(g, s.x[i], s.z[i], 0.9);
    const hr = CFG.card.hitRadius;
    const nc = g.grid.query(s.x[i], s.z[i], hr + 0.5, near);
    let dead = false;
    for (let n = 0; n < nc && !dead; n++) {
      const j = near[n]; if (!e.alive[j]) continue;
      const hx = e.x[j] - s.x[i], hz = e.z[j] - s.z[i];
      if (hx * hx + hz * hz < hr * hr && Math.abs(e.y[j] + 0.9 - s.y[i]) < 1.5) {
        let seen = false; for (let h = 0; h < s.nHit[i]; h++) if (s.hits[i * MAXHITS + h] === j) { seen = true; break; }
        if (seen) continue;
        damageEnemy(g, j, s.dmg[i], { elem: s.flame[i], kx: s.vx[i], kz: s.vz[i], shot: 1 });
        if (s.nHit[i] < MAXHITS) s.hits[i * MAXHITS + s.nHit[i]++] = j;
        if (g.v2 && s.nHit[i] === 1 && splitShot(g) && !(s.split && s.split[i])) splitOff(g, s, i, j);       // Split Sigil
        if (s.pierce[i] > 0) s.pierce[i]--; else dead = true;
      }
    }
    if (!dead) for (const sp of g.sp) {                                // elites and the boss
      if (!sp.alive || sp.dead) continue;
      const hx = sp.x - s.x[i], hz = sp.z - s.z[i], r = sp.radius + 0.4;
      if (hx * hx + hz * hz < r * r && s.y[i] > sp.y - 0.3 && s.y[i] < sp.y + Math.max(3, sp.size || 0)) {
        const l = Math.sqrt(s.vx[i] * s.vx[i] + s.vz[i] * s.vz[i]) || 1;
        g.damageSpecial(sp, s.dmg[i], sp.x - s.vx[i] / l * 5, sp.z - s.vz[i] / l * 5, { elem: s.flame[i] });   // attacker is "behind" the shot
        dead = true; break;
      }
    }
    if (dead) { s.alive[i] = 0; endBurst(g, s, i); }
  }
  g.curSrc = 0; g.curChain = -1;
}
export let AREA_SHARE = 0.35; export const setAreaShare = v => { AREA_SHARE = v; };       // an added area part (the Wake strip, the line's end burst, the Seal Ring) deals this share of the main hit to each target in it
function endBurst(g, s, i) { if (s.kind[i] === KIND_FIRE && s.splash[i] > 0) splash(g, s.x[i], heightAt(s.x[i], s.z[i]), s.z[i], s.splash[i], s.dmg[i] * AREA_SHARE, s.flame[i]); }

const SPLASH_EL = [[1, 'fire'], [2, 'lightning'], [4, 'ice'], [8, 'poison'], [16, 'wind'], [32, 'earth'], [64, 'light'], [128, 'dark']];
export const splashEl = flame => { for (const [b, el] of SPLASH_EL) if (flame & b) return el; return null; };
export function splash(g, x, y, z, r, dmg, flame) {
  r *= g.reachK;       // Reach scales area: a splash is an area kind
  addFx(g, { type: 'ring', owner: 0, el: splashEl(flame), x, y, z, r, dur: 0.35, color: (flame & 1) ? 0xff8a30 : 0x7fe8ff });       // the element it carries draws its own blast (an ice or poison lob landed as a plain cyan ring before)
  breakVasesNear(g, x, z, r);
  const e = g.en, nc = g.grid.query(x, z, r, near);
  for (let k = 0; k < nc; k++) { const j = near[k]; if (!e.alive[j]) continue; const dx = e.x[j] - x, dz = e.z[j] - z; if (dx * dx + dz * dz < r * r) damageEnemy(g, j, dmg, { elem: flame }); }
  for (const sp of g.sp) if (sp.alive && !sp.dead) { const dx = sp.x - x, dz = sp.z - z; if (dx * dx + dz * dz < (r + sp.radius) * (r + sp.radius)) g.damageSpecial(sp, dmg, x, z, { area: true, elem: flame }); }
}

// ---- enemy bolts ----
// Split Sigil: a shot's first hit splits it in two, each half at 55%, neither splitting again nor hitting that enemy
function splitOff(g, s, i, j) {
  const sp = s.split || (s.split = new Uint8Array(s.max)); sp[i] = 1; const prev = g.curSrc, pc = g.curChain, v = s.speed[i] || Math.sqrt(s.vx[i] * s.vx[i] + s.vz[i] * s.vz[i]) || 20; g.curSrc = s.src[i]; g.curChain = -1;
  for (const a of [0.45, -0.45]) { const c = cos(a), sn = sin(a), vx = s.vx[i] * c + s.vz[i] * sn, vz = s.vz[i] * c - s.vx[i] * sn, k = fireShot(g, s.kind[i], s.x[i], s.y[i], s.z[i], s.x[i] + vx, s.y[i] + s.vy[i], s.z[i] + vz, v, Math.max(0.35, s.life[i]), s.dmg[i] * X4.splitSigil, { flame: s.flame[i] });
    if (k >= 0) { sp[k] = 1; s.hits[k * MAXHITS] = j; s.nHit[k] = 1; } }
  g.curSrc = prev; g.curChain = pc;
}
export function updateBolts(g, dt) {
  const p = g.p;
  for (const b of g.eb) {
    if (!b.on) continue;
    b.px = b.x; b.pz = b.z;
    b.life -= dt; b.x += b.vx * dt; b.z += b.vz * dt;
    if (b.life <= 0 || heightAt(b.x, b.z) > b.y + 0.4) { b.on = false; continue; }
    if (g.x4s && g.x4s.walls.length && wallStops(g, b.x, b.z)) { b.on = false; g.emit('chip', b.x, b.z, 4); continue; }       // Stonewake Idol: a stone wall stops an enemy shot
    if (b.kind !== 2 && g.colliders && g.colliders.big) { const c = solidAt(g.colliders, b.x, b.z, 0.2); if (c && b.y < c.top + 0.2) { b.on = false; g.emit('chip', b.x, b.z, 4); continue; } }       // a standing prop is cover: an enemy bolt stops on it
    const dx = p.x - b.x, dz = p.z - b.z;
    if (dx * dx + dz * dz < b.r * b.r && Math.abs(p.y + 0.9 - b.y) < (b.kind === 1 ? 1.0 : 1.4)) { if (b.kind === 1 && !netHit(g, b)) continue; b.on = false; if (g.aiHitFn) g.aiHitFn(g, b.x - b.vx * 0.5, b.z - b.vz * 0.5); g.hurtPlayer(b.dmg, true, b.src); }       // (the AI check counts where a shot came from)
  }
}

// ---- pickups: crystals, coins, hearts ----
const MAG = { x: 0, y: 0, z: 0 }, FLY_AFTER = 1.5, MAG_SETTLE = 0.28;
// the Draw (a park objective, src/sim/parkobj.js): every coin and XP crystal on the map flies to the duelist (crystals by their far flight, coins by the magnet from anywhere); returns how many
export function drawPickups(g) {
  const m = g.pick; let n = 0;
  for (let i = 0; i < m.max; i++) { if (!m.alive[i]) continue; if (m.kind[i] === PICK_XP) { m.far[i] = 1; if (m.age[i] < FLY_AFTER + 0.01) m.age[i] = FLY_AFTER + 0.01; n++; } else if (m.kind[i] === PICK_COIN) { if (m.ht[i] < 0) { m.ht[i] = 0; m.hd[i] = atan2(g.p.x - m.x[i], g.p.z - m.z[i]); } if (m.age[i] < MAG_SETTLE + 0.01) m.age[i] = MAG_SETTLE + 0.01; n++; } }
  return n;
}
export function updatePickups(g, dt) {
  const m = g.pick, p = g.p, range = CFG.xp.magnet * (1 + g.mods.pickup) * (g.frenzyT > 0 ? 2 : 1), chase = Math.sqrt(p.vx * p.vx + p.vz * p.vz) + PICK_CHASE.over;       // a pickup always flies faster than the rider is going
  const r = p.ride, PK = r && r.chain > 0 && g.map && g.map.world && g.map.world.parks, ps = PK && PK.surface(p.x, p.z), BP = ps && ps.kind !== 'skirt' ? ps.P : null, BR = BP ? (BP.R0 + (BP.deck || 0) + 3) * (BP.R0 + (BP.deck || 0) + 3) : 0;       // riding a bowl line, the whole bowl and its deck are in reach: what drops round the park comes in to the rider
  for (let i = 0; i < m.max; i++) {
    if (!m.alive[i]) continue;
    m.age[i] += dt;
    const dx = p.x - m.x[i], dz = p.z - m.z[i], d = Math.sqrt(dx * dx + dz * dz) || 0.001;
    // XP from a kill by one of your summons is out of walking reach: after 1.5 s it flies to the duelist from anywhere, faster the longer it waits, and lands 1.5 s after it set off (PICK_CHASE)
    const flying = m.far[i] && m.age[i] > FLY_AFTER && m.kind[i] === PICK_XP;
    if (flying && m.age[i] > FLY_AFTER + PICK_CHASE.snap) { m.x[i] = p.x; m.z[i] = p.z; m.y[i] = p.y + 1; }
    if (flying) {
      const o = MAG; o.x = m.x[i]; o.y = m.y[i]; o.z = m.z[i];
      let sp = Math.min(34, 12 + 10 * (m.age[i] - FLY_AFTER)); if (sp < chase) sp = chase;                 // a short speed-up as it flies in, never slower than the rider + 12 m/s
      const sw = (i & 1 ? 1 : -1) * sp * 0.55 * Math.max(0, 1 - (m.age[i] - FLY_AFTER) * 1.4);       // a curved path: it swings out to one side first and straightens as it speeds in
      moveXZ(o, (dx / d * sp - dz / d * sw) * dt, (dz / d * sp + dx / d * sw) * dt, 0.1, 12);   // never climbs a wall taller than 12 m
      m.x[i] = o.x; m.z[i] = o.z;
      const hh = heightAt(o.x, o.z); if (hh < 50) m.y[i] = Math.max(hh, 0) + 0.5;   // keep the old height over a wall cell
    } else if (m.age[i] > MAG_SETTLE && (m.ht[i] >= 0 || (d < range && Math.abs(p.y - m.y[i]) < 3 + range * 0.3) || (BP && (m.x[i] - BP.x) * (m.x[i] - BP.x) + (m.z[i] - BP.z) * (m.z[i] - BP.z) < BR))) {
      // the magnet curve (feedback-feel 3.3): a drop newer than 280 ms ignores the magnet; on entering range it hops 0.6 m over 120 ms, then flies at v = min(32, 6 + 60 t) m/s from the hop, steering
      // toward the duelist at up to 14 rad/s so the path curves; never slower than the rider's own speed + 12 (PICK_CHASE), and pulled for 1.5 s it lands in the pocket. Walls still stop it (12 m step).
      if (m.ht[i] < 0) { m.ht[i] = 0; m.hd[i] = atan2(dx, dz); }
      const t0 = m.ht[i]; m.ht[i] = t0 + dt; const t = m.ht[i];
      let da = atan2(dx, dz) - m.hd[i]; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const turn = 14 * dt; m.hd[i] += da > turn ? turn : da < -turn ? -turn : da;
      let v = Math.min(32, 6 + 60 * t); if (v < chase) v = chase;
      const o = MAG; o.x = m.x[i]; o.y = m.y[i]; o.z = m.z[i];
      moveXZ(o, sin(m.hd[i]) * v * dt, cos(m.hd[i]) * v * dt, 0.1, 12);
      m.x[i] = o.x; m.z[i] = o.z;
      const hh = heightAt(o.x, o.z), outQ = u => 1 - (1 - u) * (1 - u), hop = 0.6 * (outQ(Math.min(1, t / 0.12)) - outQ(Math.min(1, t0 / 0.12)));
      if (hh < 50) { const ty = p.y + 1.0, k = Math.min(1, v * dt / Math.max(d, 0.4)); m.y[i] += (ty - m.y[i]) * k + hop; if (m.y[i] < Math.max(hh, 0) + 0.3) m.y[i] = Math.max(hh, 0) + 0.3; }       // it rises to the chest point as it closes in
    }
    const snap = m.ht[i] > PICK_CHASE.snap || (flying && m.age[i] > FLY_AFTER + PICK_CHASE.snap);       // pulled for 1.5 s: it lands in the pocket (PICK_CHASE)
    if (snap || (d < CFG.xp.pick && (Math.abs(p.y + 1 - m.y[i]) < 2.5 || flying))) {
      m.alive[i] = 0; g.emit('pickup', m.kind[i], m.val[i]);
      addFx(g, { type: 'ring', owner: 2, x: m.x[i], y: m.y[i] - 0.3, z: m.z[i], r: 0.9, dur: 0.25, color: m.kind[i] === PICK_XP ? 0x46e0ff : m.kind[i] >= 3 && POWERUPS[m.kind[i]] ? POWERUPS[m.kind[i]].color : 0xe0b765 });   // sparkle on collect
      if (m.kind[i] === PICK_COIN) sealPick(g);
      if (m.kind[i] === PICK_XP) g.addXp(m.val[i]);
      else if (m.kind[i] === PICK_COIN && g.big) { const w = purse(g, m.val[i] || 1); teachTribute(g, w); if (g.v2) v2Event(g, 'coin', w); }       // gold: the bonuses add and stop at +50%; Flow does not raise it
      else if (m.kind[i] === PICK_COIN) { g.coinFrac += (m.val[i] || 1) * (1 + g.mods.coinMult) * (g.rflow ? 1 + (g.rflow.step - 1) * 0.3 : 1); const w = Math.floor(g.coinFrac); g.coins += w; g.coinsGained = (g.coinsGained || 0) + w; g.coinFrac -= w; if (g.v2) v2Event(g, 'coin', w); }
      else if (m.kind[i] === PICK_HEART) { if (!(g.v2 && v2Event(g, 'heart'))) healP(g, g.big ? POWER.heal * (1 + g.mods.heartMul) : RUN.heartHeal); }
      if (m.kind[i] >= 3) collectPowerup(g, m.kind[i], m.val[i]);       // a power-up is always collected (it was skipped once the duelist owned a proc item, though its sound played)
      if (m.kind[i] >= 2 && g.procs && g.procs.length) procEvent(g, 'pickup');
    }
  }
}
export { explode };


