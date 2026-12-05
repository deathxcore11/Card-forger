// The enemy rethink (owner, 5 Dec: 'if you're super fast and skating how are the enemies a threat if you just skate away'; his yes to all three parts the same day).
//   1. Packs ahead. A rider at speed does not meet single enemies dotted about: the spawns of the next few seconds come at once as one readable shape on the line ahead
//      (a row with a gate, a wedge, three clumps with lanes), marching at the rider. Small bodies are score (Run Through); from the second minute a pack may hold one braced big body
//      that costs speed and health to hit. The spawn count is the same as before: a pack borrows the next seconds' spawns.
//   2. Outriders. A few fast bodies that keep pace beside a rider whatever the speed. Each marks the ground where the rider will be (a red circle, 0.8 s), then cuts across onto it.
//      Steer off the circle or be in the air over it. Skating shakes one off: time in the air or on a rail, not plain speed.
//   3. Staying. A rider who stays in one place (a park, a boon zone, or just standing) is closed in on from all round, thicker the longer the stay. Riding off ends it.
// Deterministic: reads only the sim, rolls only g.rsp.
import { cos, sin } from './dmath.js';
import { heightAt } from './terrain.js';
import { addTele } from './combat.js';
import { isDashing } from './player.js';
import { CFG } from '../data/config.js';
import { KINDS } from '../data/enemies.js';
import { spawnEnemy, aheadFar, aiHit } from './enemies.js';

export const THREAT = {
  pack: { speed: 14, secs: 6, min: 6, max: 18, cone: 0.5, gate: 7, gap: 2.2, breakAt: 16, bigFrom: 90, bigChance: 0.5, brace: 1, root: 6 },
  out: { kind: 'hunter', hpK: 4, speed: 12, after: 5, first: 6, every: [14, 20], back: 38, wide: 6.5, lead: 1.5, paceK: 1.3, paceMin: 6, max: 34, pace: [2.2, 3.6], tell: 0.8, lunge: 0.25, hitR: 2.3, dmgK: 1.5, slow: 0.75, recover: 2.6, shake: 1.5, give: 95, stumble: 3 },
  stay: { r: 60, tau: 8, after: 6, ramp: 30, more: 0.6 }
};
const playing = g => g.big && !(g.opts && (g.opts.gym || g.opts.test));

// ---- 3. staying ----
export function stayTick(g, dt) {
  const p = g.p, T = THREAT.stay, S = g.stay || (g.stay = { x: p.x, z: p.z, t: 0 }), k = Math.min(1, dt / T.tau);
  S.x += (p.x - S.x) * k; S.z += (p.z - S.z) * k;       /* where the rider has been lately; a straight ride leaves it far behind */
  const dx = p.x - S.x, dz = p.z - S.z; if (dx * dx + dz * dz < T.r * T.r) S.t += dt; else S.t = Math.max(0, Math.min(S.t, T.after) - dt);       /* riding off (about 4 s straight at speed) ends the stay at once */
}
export const staying = g => !!g.stay && g.stay.t > THREAT.stay.after;
export const stayMul = g => (playing(g) && staying(g) ? 1 + THREAT.stay.more * Math.min(1, (g.stay.t - THREAT.stay.after) / THREAT.stay.ramp) : 1);

// ---- 1. packs ----
export function packDue(g) { const r = g.p.ride; return playing(g) && !!r && r.on && r.speed > THREAT.pack.speed && !staying(g); }
// the slots of a shape, [across, along] in metres from its middle (along: + is further from the rider)
export function packSlots(form, n, gate, P) {
  const out = [], s = P.gap;
  if (form === 0) { for (let k = 0, i = 0; out.length < n && k < 400; k++) { const row = k & 1, j = k >> 1, a = (j & 1 ? -1 : 1) * ((j + 1) >> 1) * s + (row ? s / 2 : 0); if (Math.abs(a - gate) < P.gate / 2) continue; out.push([a, row * s * 1.4]); i++; } }       /* two rows across the line with a gate */
  else if (form === 1) { for (let k = 0; out.length < n; k++) { const j = (k + 1) >> 1, a = (k & 1 ? -1 : 1) * j * s * 0.9; out.push([a, j * s * 0.8]); } }       /* a wedge, its point at the rider: pick a side */
  else { for (let k = 0; out.length < n; k++) { const c = k % 3 - 1, m = (k / 3) | 0, a = m * 2.4, d = m ? 1.1 + 0.5 * Math.sqrt(m) : 0; out.push([c * (P.gate + 5) + cos(a) * d * 1.3, sin(a) * d * 1.3]); } }       /* three clumps with lanes between */
  return out;
}
// the next seconds' spawns as one shape ahead. first: the kind already rolled; pick(): the next kind; room: how many more may live; rate: spawns a second now. Returns how many were made
export function spawnPack(g, first, pick, room, rate, te) {
  const P = THREAT.pack, p = g.p, r = p.ride, e = g.en, far = aheadFar(r.speed), ux = sin(r.heading), uz = cos(r.heading), rx = uz, rz = -ux;
  let cx = 0, cz = 0, have = false;
  for (let k = 0; k < 6; k++) { const a = r.heading + (g.rsp() - 0.5) * P.cone, d = far - 30 * g.rsp(), x = p.x + sin(a) * d, z = p.z + cos(a) * d, h = heightAt(x, z); if (h >= 38) continue; if (!have) { cx = x; cz = z; have = true; }
    const ey = p.y + 2.6; let hid = false; for (let q = 1; q <= 8 && !hid; q++) { const f = q / 9.5; if (heightAt(p.x + (x - p.x) * f, p.z + (z - p.z) * f) > ey + (h + 1.2 - ey) * f + 0.3) hid = true; }
    if (hid) { cx = x; cz = z; break; } }       /* behind a rise first, so the pack comes over the crest */
  if (!have) return 0;
  const n = Math.max(1, Math.min(room, Math.max(P.min, Math.min(P.max, Math.round(rate * P.secs))))), form = Math.floor(g.rsp() * 3) % 3, gate = (g.rsp() - 0.5) * 12, S = packSlots(form, n, gate, P);
  let made = 0, big = n >= 8 && te >= P.bigFrom && g.rsp() < P.bigChance;
  for (let k = 0; k < S.length; k++) { const x = cx + rx * S[k][0] + ux * S[k][1], z = cz + rz * S[k][0] + uz * S[k][1];
    if (big && k === S.length - 1) { if (spawnEnemy(g, 'golem', { x, z })) { const i = g.lastSlot; e.root[i] = P.root; e.brace[i] = P.brace; e.icpt[i] = 0; g.emit('brace', x, z, 0); made++; } continue; }       /* the braced big body stands in the shape (the same blocker the route's contest stands) */
    if (!spawnEnemy(g, k ? pick() : first, { x, z })) continue; const i = g.lastSlot; e.icpt[i] = 2; e.mx[i] = -ux; e.mz[i] = -uz; made++; }
  if (made) { g.packs = (g.packs || 0) + 1; g.emit('pack', cx, cz, form); }
  return made;
}

// ---- 2. outriders ----
const outWant = g => { const d = g.difficulty || (g.opts && g.opts.difficulty) || 'medium'; return d === 'easy' ? 1 : d === 'hard' ? (g.t > 240 ? 3 : 2) : g.t > 120 ? 2 : 1; };
export function outriderSpawn(g, dt) {
  const O = THREAT.out, p = g.p, r = p.ride;
  if (!playing(g) || !r || !r.on || r.speed < O.speed || staying(g) || (g.gate && g.gate.state === 'fight')) { g.outFast = 0; return; }
  g.outFast = (g.outFast || 0) + dt; if (g.outFast < O.after) return;
  g.outT = (g.outT === undefined ? O.first : g.outT) - dt; if (g.outT > 0) return; g.outT = O.every[0] + g.rsp() * (O.every[1] - O.every[0]);
  const e = g.en; let n = 0; for (let i = 0; i < e.max; i++) if (e.alive[i] && e.out[i]) n++; if (n >= outWant(g)) return;
  const side = g.rsp() < 0.5 ? -1 : 1, ux = sin(r.heading), uz = cos(r.heading), x = p.x - ux * O.back + uz * side * O.wide * 2, z = p.z - uz * O.back - ux * side * O.wide * 2;
  if (!spawnEnemy(g, O.kind, { x, z })) return; const i = g.lastSlot;
  e.out[i] = 1; e.oSide[i] = side; e.oT[i] = O.pace[0] + g.rsp() * (O.pace[1] - O.pace[0]); e.oShk[i] = 0; e.icpt[i] = 0; e.hp[i] *= O.hpK; e.mhp[i] = e.hp[i]; g.outriders = (g.outriders || 0) + 1; g.emit('foe', x, z, KINDS[O.kind].id, 'outrider');
}
// one outrider's tick (from updateEnemies, in place of its kind's engine). o: its body; d: its distance to the rider
export function outriderAct(g, i, K, o, dt, d, rooted, mul) {
  const O = THREAT.out, e = g.en, p = g.p, r = p.ride, on = !!r && r.on, v = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
  const drop = () => { e.out[i] = 0; e.icpt[i] = 0; };
  if (!on || d > O.give) { drop(); return; }
  { const off = !p.grounded || !!r.grind; e.oShk[i] = off ? e.oShk[i] + dt : Math.max(0, e.oShk[i] - 0.5 * dt);       /* shaken by skating: time in the air or on a rail */
    if (e.oShk[i] >= O.shake && e.out[i] !== 3) { drop(); e.root[i] = Math.max(e.root[i], O.stumble); g.shook = (g.shook || 0) + 1; g.emit('foe', o.x, o.z, K.id, 'shook'); return; } }
  if (rooted) return;
  const ux = v > 1 ? p.vx / v : sin(r.heading), uz = v > 1 ? p.vz / v : cos(r.heading), side = e.oSide[i] || 1;
  const go = (tx, tz, spd) => { const dx = tx - o.x, dz = tz - o.z, l = Math.sqrt(dx * dx + dz * dz); if (l < 1e-4) return 0; const st = Math.min(l, spd * dt), nx = o.x + dx / l * st, nz = o.z + dz / l * st, h = heightAt(nx, nz); if (h >= 50) return l; o.x = nx; o.z = nz; o.y = h; o.vy = 0; o.dx = dx / l; o.dz = dz / l; return l - st; };
  if (e.out[i] === 1) {       /* draw level and pace */
    const w = O.wide + sin(g.t * 1.3 + i) * 1.2, left = go(p.x + ux * O.lead + uz * side * w, p.z + uz * O.lead - ux * side * w, Math.min(O.max, Math.max(O.paceMin, v * O.paceK + 4)));
    if (left < 3 && v > 6) { e.oT[i] -= dt; if (e.oT[i] <= 0 && p.grounded) { e.out[i] = 2; e.oT[i] = O.tell; e.lx[i] = p.x + p.vx * (O.tell + O.lunge); e.lz[i] = p.z + p.vz * (O.tell + O.lunge);       /* the mark: where the rider will be when it lands */
      addTele(g.tele, { type: 1, x: e.lx[i], y: heightAt(e.lx[i], e.lz[i]), z: e.lz[i], r: O.hitR, dur: O.tell + O.lunge, color: 0xff3020 }); g.emit('foe', o.x, o.z, K.id, 'tell'); } }
  } else if (e.out[i] === 2) {       /* the tell: it holds its line beside the rider */
    go(p.x + ux * O.lead + uz * side * (O.wide + 1.5), p.z + uz * O.lead - ux * side * (O.wide + 1.5), Math.min(O.max, v * O.paceK + 4)); e.oT[i] -= dt; if (e.oT[i] <= 0) { e.out[i] = 3; e.oT[i] = O.lunge; }
  } else if (e.out[i] === 3) {       /* the cut across, onto the mark */
    const dx = e.lx[i] - o.x, dz = e.lz[i] - o.z, l = Math.sqrt(dx * dx + dz * dz); go(e.lx[i], e.lz[i], l / Math.max(e.oT[i], dt)); e.oT[i] -= dt;
    if (e.oT[i] <= 0) { const hx = p.x - e.lx[i], hz = p.z - e.lz[i]; g.outLunges = (g.outLunges || 0) + 1;
      if (hx * hx + hz * hz < O.hitR * O.hitR && Math.abs(p.y - o.y) < CFG.enemy.vReach && g.grace <= 0 && !isDashing(p) && !g.over) { aiHit(g, o.x, o.z); g.hurtPlayer(K.touch * mul * O.dmgK, false, 'Outrider'); r.speed *= O.slow; g.outHits = (g.outHits || 0) + 1; }
      g.emit('foe', o.x, o.z, K.id, 'act'); e.out[i] = 4; e.oT[i] = O.recover; e.oSide[i] = -side; }
  } else {       /* it falls back, then comes up the other side */
    go(p.x - ux * 10 + uz * e.oSide[i] * O.wide, p.z - uz * 10 - ux * e.oSide[i] * O.wide, Math.max(4, v * 0.8)); e.oT[i] -= dt; if (e.oT[i] <= 0) { e.out[i] = 1; e.oT[i] = O.pace[0] + g.rsp() * (O.pace[1] - O.pace[0]); }
  }
}
