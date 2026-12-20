// Swarm enemies in flat typed arrays. Six kinds, each asking the player to move differently (see data/enemies.js).
import { CFG } from '../data/config.js';
import { atan2, cos, pow, sin } from './dmath.js';
import { KINDS, KIND_LIST } from '../data/enemies.js';
import { RUN } from '../data/waves.js';
import { heightAt } from './terrain.js';
import { resolveColliders } from './colliders.js';
import { steerVec, walk, settle, lineClear } from './steer.js';
import { addTele, killEnemy, damageEnemy } from './combat.js';
import { CC, TW } from '../data/moves.js';
import { isDashing } from './player.js';
import { MAP } from '../data/map.js';
import { ACES } from '../data/stages.js';
import { ruleSpawn, rulePre, rulePost, turnSlow } from './desert.js';
import { staying, outriderAct, THREAT } from './threat.js';

import { K as K2 } from '../data/tuning.js';
const HUNTER = KINDS.hunter.id, HUSK = KINDS.husk.id, RUNNER = KINDS.runner.id, SEER = KINDS.seer.id, GOLEM = KINDS.golem.id, BLOAT = KINDS.bloat.id, SCARAB = KINDS.scarab.id;
const actOf = K => (K.as ? KINDS[K.as].id : K.id);
export const KIND_ID = Object.fromEntries(Object.keys(KINDS).map(k => [k, KINDS[k].id]));

export function makeEnemies(max) {
  const f = () => new Float32Array(max);
  return {
    max, alive: new Uint8Array(max), kind: new Uint8Array(max), st: new Uint8Array(max),
    x: f(), y: f(), z: f(), vy: f(), hp: f(), atk: f(), flash: f(), face: f(), spd: f(), dx: f(), dz: f(),
    stT: f(), ax: f(), az: f(), mark: f(), burn: f(), burnDps: f(), root: f(), slow: f(), slowK: f(), shy: f(), shyCd: f(), fresh: new Uint8Array(max),
    px: f(), py: f(), pz: f(), pface: f(),                      // previous tick, for smooth drawing
    mrg: new Uint8Array(max), size: f(),                        // enemies merged into this one past the cap, and its size factor (1 to 1.5)
    ace: new Uint8Array(max),                                   // 1 = an Ace monster (star crest, big, tough, may drop a Trophy Chest)
    wind: f(),                                                  // AI v1: a melee wind-up in progress (seconds left); it holds one of the attack tokens
    icpt: new Uint8Array(max),                                  // AI v1: an interceptor (it runs to where the rider will be, not where it is)
    brace: f(),                                                 // AI v1: a line blocker's brace (seconds of tell left, then -1 while braced)
    mhp: f(),                                                   // its full health (a heal stops there; a split halves it)
    mx: f(), mz: f(),                                           /* a pack member's march (sim/threat.js): the way it walks until the rider is close */
    out: new Uint8Array(max), oT: f(), oSide: f(), oShk: f(),   /* an outrider (sim/threat.js): its state (1 pace, 2 tell, 3 cut across, 4 fall back), a timer, its side, how shaken it is */
    relo: new Uint8Array(max),                                  /* counts each time this slot is put somewhere new (a spawn or a move ahead), so the view plays the climb out of the sand again and never slides a body across the map */
    xS: new Uint8Array(max), xT: f(), gen: new Uint8Array(max), loot: f(), lx: f(), lz: f(),       // the desert rules (sim/desert.js): a state, a timer, a split's generation, stolen coins, a locked landing spot
    cc: new Uint8Array(max), ccT: f(), ccX: f(), ccZ: f(), ccD: f()       // crowd control from a summon's twist (src/data/moves.js CC): its kind, seconds left, a point or heading, the damage it deals its own when turned
  };
}
export function enemyCount(e) { let c = 0; for (let i = 0; i < e.max; i++) c += e.alive[i]; return c; }

export function spawnRate(t) {
  const T = RUN.rate;
  if (t <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (t <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }
  return T[T.length - 1][1];
}

// Pick a spot 22 to 30 m from the duelist on standable ground. Returns false if none found.
// is the spot (x, h, z) out of the rider's sight behind the land? The eye is 2.6 m over the card, the target the top of a body 1.2 m tall; eight samples along the line
function hiddenFromRider(p, x, h, z) {
  const ey = p.y + 2.6, ty = h + 1.2, dx = x - p.x, dz = z - p.z;
  for (let k = 1; k <= 8; k++) { const f = k / 9.5, gh = heightAt(p.x + dx * f, p.z + dz * f); if (gh > ey + (ty - ey) * f + 0.3) return true; }
  return false;
}
function ringSpot(g, out) {
  const S = CFG.spawn, p = g.p;
  g.spawnAhead = false;
  { const r = p.ride; if (g.big && r && r.on && r.speed > 10 && !staying(g) && g.rsp() < (r.speed > AHEAD.allAt ? 1 : AHEAD.share)) {       /* (a rider who stays in one place is closed in on from all round instead) */ const far = aheadFar(r.speed); let fx = 0, fz = 0, fh = 0, have = false;
    for (let k = 0; k < 6; k++) { const a = r.heading + (g.rsp() - 0.5) * AHEAD.cone, d = far - (AHEAD.max - AHEAD.min) + g.rsp() * (AHEAD.max - AHEAD.min), x = p.x + sin(a) * d, z = p.z + cos(a) * d, h = heightAt(x, z); if (h >= 38) continue;
      if (!have) { fx = x; fz = z; fh = h; have = true; }
      if (hiddenFromRider(p, x, h, z)) { out.x = x; out.z = z; out.y = h; g.spawnAhead = true; return true; } }       // owner, 29 Nov: enemies popping up on open sand in plain sight looked broken. A spot behind a dune crest is taken first, so the horde comes over the rise
    if (have) { out.x = fx; out.z = fz; out.y = fh; g.spawnAhead = true; return true; } } }       // no hidden spot in the cone: the first open one, where the view raises the enemy out of the sand       // AI v1: a rider rides INTO the horde: most spawns come up out of the haze ahead, in a 60 degree cone
  let have = false, bx = 0, bz = 0, bh = 0;
  for (let k = 0; k < S.tries; k++) {
    let a = g.rsp() * Math.PI * 2, d = S.min + g.rsp() * (S.max - S.min);
    if (g.big) { const cy = g.camYaw || 0, fx = -sin(cy), fz = -cos(cy); if (cos(a) * fx + sin(a) * fz > 0.26) a += Math.PI; }       // the big desert: never in front of the camera (75 degrees either side of where it looks); a new enemy comes in from the sides or behind and closes in
    const x = p.x + cos(a) * d, z = p.z + sin(a) * d, h = heightAt(x, z);
    if (h >= 50 || (g.map && g.map.open && h > 38)) continue;
    if (g.big && k < S.tries - 1 && !hiddenFromRider(p, x, h, z)) { if (!have) { have = true; bx = x; bz = z; bh = h; } continue; }       /* the big desert: a spot behind a rise first, so a new enemy walks into view */
    out.x = x; out.z = z; out.y = h; return true;
  }
  if (have) { out.x = bx; out.z = bz; out.y = bh; return true; }
  return false;
}
export function spotNear(g, out) { return ringSpot(g, out); }

const spot = { x: 0, y: 0, z: 0 };
function put(g, i, x, y, z, kind) {
  const e = g.en;
  e.x[i] = e.px[i] = x; e.y[i] = e.py[i] = y; e.z[i] = e.pz[i] = z; e.vy[i] = 0;
  if (KIND_LIST[kind].fly) e.y[i] = e.py[i] = y + KIND_LIST[kind].hover;
  e.relo[i] = (e.relo[i] + 1) & 255;
}

// Past the enemy cap a new spawn does not appear: it merges into the nearest enemy of the same kind. That enemy gains the merged HP, grows up
// (to 1.5x) and drops the summed reward when it dies, so the total HP and reward are kept while the screen stays readable.
export function mergeEnemy(g, kindName) {
  const e = g.en, K = KINDS[kindName || 'husk'];
  if (!ringSpot(g, spot)) return false;
  let best = -1, bd = 1e18;
  for (let i = 0; i < e.max; i++) if (e.alive[i] && e.kind[i] === K.id && !e.ace[i]) { const dx = e.x[i] - spot.x, dz = e.z[i] - spot.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
  if (best < 0) return false;
  const ot = K === KINDS.hunter ? Math.max(0, g.otStep || 0) : 0;
  e.hp[best] += K.hp * g.hpMul * pow(RUN.overtime.hpGrowth, ot); e.mhp[best] = Math.max(e.mhp[best], e.hp[best]);
  if (e.mrg[best] < 255) e.mrg[best]++;
  e.size[best] = 1 + Math.min(0.5, 0.05 * e.mrg[best]);
  g.merged = (g.merged || 0) + 1;
  return true;
}
// kindName: 'husk' ... 'scarab'. at: optional {x,z}; otherwise a spot on the spawn ring.
export function spawnEnemy(g, kindName, at) {
  const e = g.en, K = KINDS[kindName || 'husk'];
  let slot = -1;
  for (let i = 0; i < e.max; i++) if (!e.alive[i]) { slot = i; break; }
  if (slot < 0) return false;
  if (at && at.ring && g.big) { const p = g.p, cy = g.camYaw || 0, fx = -sin(cy), fz = -cos(cy), dx = at.x - p.x, dz = at.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1; if ((dx * fx + dz * fz) / d > 0.26 && d < 60) at = { x: p.x + dx / d * 62, z: p.z + dz / d * 62 }; }       // a ring round the duelist: the part in front of the camera starts 62 m out, beyond sight, and closes in
  if (at) { const h = heightAt(at.x, at.z); if (h >= 50) return false; spot.x = at.x; spot.z = at.z; spot.y = h; }
  else if (!ringSpot(g, spot)) return false;
  put(g, slot, spot.x, spot.y, spot.z, K.id);
  // The two grave guards share the Husk's stats, collision and XP. Never
  // let this optional skin leak to the next enemy that reuses the slot.
  if (at && at.bearer && K===KINDS.husk) {
    if (!e.bearer) e.bearer=new Uint8Array(e.max);
    e.bearer[slot]=1;
  } else if (e.bearer) e.bearer[slot]=0;
  e.alive[slot] = 1; e.kind[slot] = K.id; e.st[slot] = 0; e.stT[slot] = actOf(K) === SEER ? 1.2 : actOf(K) === GOLEM ? 2 : 0;
  const ot = K === KINDS.hunter ? Math.max(0, g.otStep || 0) : 0, O = RUN.overtime;
  e.mrg[slot] = 0; e.size[slot] = 1; e.ace[slot] = 0; e.slow[slot] = 0; e.slowK[slot] = 0; e.shy[slot] = 0; e.shyCd[slot] = 0; e.fresh[slot] = 1; e.wind[slot] = 0; e.icpt[slot] = (!at && g.spawnAhead) || K.id === RUNNER || (g.roleOf && g.roleOf[K.id] === 'interceptor') ? 1 : 0; e.brace[slot] = 0; e.out[slot] = 0; g.spawnAhead = false; g.lastSlot = slot;
  e.hp[slot] = K.hp * g.hpMul * pow(O.hpGrowth, ot); e.atk[slot] = 0.4; e.flash[slot] = 0; e.mark[slot] = 0; e.burn[slot] = 0; e.root[slot] = 0; e.cc[slot] = 0; e.ccT[slot] = 0;
  e.mhp[slot] = e.hp[slot]; e.xS[slot] = 0; e.xT[slot] = 0; e.gen[slot] = 0; e.loot[slot] = 0; if (K.rule) ruleSpawn(g, slot, K);
  e.spd[slot] = K.speed * (1 + (g.rsp() * 2 - 1) * CFG.enemy.speedJitter) * g.speedMul * Math.min(O.speedCap, pow(O.speedGrowth, ot));
  e.dx[slot] = 0; e.dz[slot] = 0; e.face[slot] = e.pface[slot] = 0;
  g.spawned++;
  return true;
}

// an Ace: an ordinary enemy of the kind asked for, made big and tough and marked for the crest
export function spawnAce(g, kindName) {
  if (!spawnEnemy(g, kindName)) return false;
  const e = g.en, i = g.lastSlot; e.ace[i] = 1; e.hp[i] *= ACES.hpMul; e.mhp[i] = e.hp[i]; e.size[i] = ACES.sizeMul; e.spd[i] *= ACES.speedMul; g.emit('ace', e.x[i], e.y[i], e.z[i]); return true;
}

const o = { x: 0, y: 0, z: 0, vy: 0, dx: 0, dz: 0 }, sv = { x: 0, z: 0, d: 0, direct: true };

// AI v1 (design/ai-v1.md): attack tokens, so a horde never lands forty hits in one frame, and every hit has a tell
export const TOKENS = { melee: 4, ranged: 3, tell: 0.4 };
export const AHEAD = { share: 0.65, cone: 1.05, min: 70, max: 110, lead: 2.2, allAt: 14, secs: 5.5, keep: 0.5, slack: 25, lost: 75, rate: 8 };
export const aheadFar = v => Math.max(AHEAD.max, v * AHEAD.secs);       /* the far edge of the band ahead: 110 m, or 5.5 s of riding when that is further */
/* owner, 5 Dec: 'you can see them little in the distance going crazy fast all around and then they just appear in front'. An enemy put 70 to 110 m ahead was over the 60 m line the same tick, so it was moved again every tick.
   In the big desert an enemy is lost only when it is over 75 m away and not in the band ahead of a rider; a lost one waits its turn (8 a second) and then climbs out of the sand at its new spot */
export function lostFar(g, p, x, z, d) {
  if (!g.big) return d > CFG.enemy.relocateDist;
  if (d <= AHEAD.lost) return false;
  const r = p.ride; if (r && r.on && r.speed > 6 && !staying(g) && d <= aheadFar(r.speed) + AHEAD.slack && ((x - p.x) * sin(r.heading) + (z - p.z) * cos(r.heading)) / d > AHEAD.keep) return false;
  return true;
}       // spawns ahead: the share of spawns, the cone (radians), the distance (past the fog wall); an interceptor leads the rider by up to 2.2 s
export function aiHit(g, x, z) { const p = g.p, A = g.aiStats || (g.aiStats = { ahead: 0, side: 0, behind: 0, maxWind: 0 }), v = Math.sqrt(p.vx * p.vx + p.vz * p.vz), dx = x - p.x, dz = z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1; if (v < 8) { A.slow = (A.slow || 0) + 1; return; } const c = (dx * p.vx + dz * p.vz) / (d * v); if (c > 0.35) A.ahead++; else if (c < -0.35) A.behind++; else A.side++; }       // where each landed hit came from, against the rider's travel       // (only hits taken while riding count for ahead, side and behind)
export function updateEnemies(g, dt) {
  if (g.stopT > 0) return; let windN = 0, windNew = 0, aimN = 0, aimNew = 0;       // Stopped Sand: every ordinary enemy stands still and cannot hurt
  const e = g.en, p = g.p, E = CFG.enemy, mul = g.dmgMul; let burnSum = 0;       // burn is summed over the tick and logged once, under its own source
  if (g.big) g.reloAcc = Math.min(4, (g.reloAcc || 0) + AHEAD.rate * dt);
  g.totemN = 0;       // the Totem Carriers' auras, gathered again this tick (sim/desert.js)
  if (g.lobs) for (let k = g.lobs.length - 1; k >= 0; k--) { const L = g.lobs[k]; L.t -= dt; if (L.t <= 0) { g.lobs.splice(k, 1); g.explodeAt(L.x, L.y, L.z, L.r, L.dmg, 0, L.src); } }       // the Sling Husk's stones land on their marks
  for (let i = 0; i < e.max; i++) {
    if (!e.alive[i]) continue;
    const K = KIND_LIST[e.kind[i]], kid = actOf(K), kid0 = K.id;       // kid: the engine it plays (a desert codex enemy plays one of the first kinds' engines, K.as)
    o.x = e.x[i]; o.y = e.y[i]; o.z = e.z[i]; o.vy = e.vy[i]; o.dx = e.dx[i]; o.dz = e.dz[i];

    if (e.mark[i] > 0) e.mark[i] -= dt;
    if (e.brace[i] > 0) { e.brace[i] -= dt; if (e.brace[i] <= 0) e.brace[i] = -1; }       // a blocker's shield tell, then braced
    if (e.wind[i] !== 0) { windN++; if (e.wind[i] > 0) { e.wind[i] -= dt; if (e.wind[i] <= 0) e.wind[i] = -1; } }       // a wind-up runs on whatever the enemy does; -1: it is due
    if (e.flash[i] > 0) e.flash[i] -= dt;
    if (e.burn[i] > 0) { const bd = e.burnDps[i] * dt; burnSum += bd < e.hp[i] ? bd : e.hp[i] > 0 ? e.hp[i] : 0; e.burn[i] -= dt; e.hp[i] -= bd; if (e.hp[i] <= 0) { killEnemy(g, i); continue; } }
    const rooted = e.root[i] > 0; if (rooted) e.root[i] -= dt;
    if (e.cc[i]) { e.ccT[i] -= dt; if (e.ccT[i] <= 0) e.cc[i] = 0; } const held = e.cc[i];       // crowd control: it walks as the twist says and never strikes the duelist

    let dx = p.x - o.x, dz = p.z - o.z, d = Math.sqrt(dx * dx + dz * dz) || 0.001;
    if (!e.out[i] && lostFar(g, p, o.x, o.z, d) && (!g.big || g.reloAcc >= 1) && spotNear(g, spot)) {                // fell behind: back to a spawn spot
      if (g.big) { g.reloAcc -= 1; g.relocated = (g.relocated || 0) + 1; if (g.spawnAhead || e.icpt[i] === 2) e.icpt[i] = 1; } g.spawnAhead = false;
      put(g, i, spot.x, spot.y, spot.z, kid); e.st[i] = 0;
      o.x = e.x[i]; o.y = e.y[i]; o.z = e.z[i]; o.vy = 0;
      dx = p.x - o.x; dz = p.z - o.z; d = Math.sqrt(dx * dx + dz * dz) || 0.001;
    }
    let spd = rooted ? 0 : e.spd[i]; if (e.slow[i] > 0) { e.slow[i] -= dt; spd *= 0.5; } if (e.slowK[i] > 0) { spd *= 1 - e.slowK[i]; e.slowK[i] = 0; }       // slowed (Frost Pebble): half speed
    if (kid === HUNTER && !rooted) { const fl = Math.min(K2.hunterBurst * CFG.player.speed * (1 + g.mods.move), Math.sqrt(p.vx * p.vx + p.vz * p.vz) * K2.chaseLead); if (fl > spd) spd = fl; }       // an Overtime hunter bursts to the duelist's real speed (up to 1.7x run speed)
    if (e.shyCd[i] > 0) e.shyCd[i] -= dt; if (e.shy[i] > 0) { e.shy[i] -= dt; if (e.atk[i] < 0.3) e.atk[i] = 0.3; }       // Shadow (SUM-14): an enemy a Shadow summon hit cannot target the rider for 1 s
    let touching = false;

    if (held) ccMove(g, i, K, o, dt, rooted ? 0 : spd, dx, dz, d, held);
    else if (e.out[i]) outriderAct(g, i, K, o, dt, d, rooted, mul);
    else if (!(K.rule && rulePre(g, i, K, o, dt, spd, dx, dz, d))) switch (kid) {
      case SCARAB: {                                                // flyer: ignores walls and height
        const k = Math.min(1, dt * 10);
        e.dx[i] += (dx / d - e.dx[i]) * k; e.dz[i] += (dz / d - e.dz[i]) * k;
        o.x += e.dx[i] * spd * dt; o.z += e.dz[i] * spd * dt;
        const ty = Math.max(p.y + K.hover + sin(g.t * 3 + i) * 0.3, heightAt(o.x, o.z) + 0.6);
        o.y += (ty - o.y) * Math.min(1, dt * 3);
        const r = g.big ? 0 : Math.sqrt(o.x * o.x + o.z * o.z); if (r > MAP.boundaryR - 1) {       /* the walled arena only: in the big desert this pinned every flyer to a 195 m circle round the map origin, so none ever reached the rider */ o.x *= (MAP.boundaryR - 1) / r; o.z *= (MAP.boundaryR - 1) / r; }
        touching = d < K.reach && Math.abs(p.y + 0.9 - o.y) < 1.6;
        o.dx = e.dx[i]; o.dz = e.dz[i];
        break;
      }
      case SEER: {
        const S = K.shot;
        if (e.st[i] === 1) { aimN++;                               // telegraph: stand still, then fire along the locked line
          e.stT[i] -= dt;
          if (e.shy[i] > 0) { e.st[i] = 0; e.stT[i] = Math.max(e.shy[i], 0.1); break; }       // Shadow (SUM-14): a shot it was aiming at the rider is dropped, and it aims again once it can see them
          if (e.stT[i] <= 0) { if (K.rule === 'lob') (g.lobs || (g.lobs = [])).push({ x: e.lx[i], y: heightAt(e.lx[i], e.lz[i]), z: e.lz[i], t: K.lob.flight, r: K.lob.radius, dmg: S.dmg * mul, src: K.name });       // a stone lobbed onto the mark drawn when it began to whirl
            else g.fireBolt(o.x, o.y + 1.0, o.z, e.ax[i] * S.speed, e.az[i] * S.speed, S.life, S.dmg * mul, S.radius, K.as ? K.name : 'Glass Seer bolt', K.rule === 'net' ? 1 : K.rule === 'pierce' ? 2 : 0);
            if (K.desert) g.emit('foe', o.x, o.z, kid0, 'act');
            e.st[i] = 0; e.stT[i] = S.every; }
          break;
        }
        e.stT[i] -= dt;
        steerVec(g, o, p.x, p.y, p.z, sv);
        if (d > S.keepMax) walk(g, o, sv.x, sv.z, spd, dt, K.radius, E.stepUp);
        else if (d < S.keepMin) walk(g, o, -dx / d, -dz / d, spd, dt, K.radius, E.stepUp);
        if (e.stT[i] <= 0 && !(e.shy[i] > 0) && d < S.range && (g.aimPrev | 0) + aimNew < TOKENS.ranged && lineClear(o.x, o.z, p.x, p.z, o.y)) { aimNew++;       // at most TOKENS.ranged shooters aiming at once
          { const tl = Math.min(K2.leadCap, S.telegraph + d / S.speed), lx = dx + p.vx * tl, lz = dz + p.vz * tl, ll = Math.sqrt(lx * lx + lz * lz) || 1; e.ax[i] = lx / ll; e.az[i] = lz / ll; }       // the bolt leads the duelist's real velocity
          e.st[i] = 1; e.stT[i] = S.telegraph; if (K.desert) g.emit('foe', o.x, o.z, kid0, 'tell');
          if (K.rule === 'lob') { const tl = S.telegraph + K.lob.flight; e.lx[i] = p.x + p.vx * tl * 0.5; e.lz[i] = p.z + p.vz * tl * 0.5; addTele(g.tele, { type: 1, x: e.lx[i], y: heightAt(e.lx[i], e.lz[i]), z: e.lz[i], r: K.lob.radius, dur: tl, color: 0xff7a20 }); }       // the landing mark, from the whirl to the landing
          else addTele(g.tele, { type: 0, x: o.x, y: o.y, z: o.z, dx: e.ax[i], dz: e.az[i], len: S.speed * S.life, w: S.width, dur: S.telegraph });
        }
        break;
      }
      case GOLEM: {
        const R = K.rush;
        if (e.st[i] === 1) {                                        // marked lane: leave it within 1 s
          e.stT[i] -= dt;
          if (K.hops) { const H = K.hops, n = Math.min(H.n, Math.floor((H.n * H.every - e.stT[i]) / H.every) + 1); if (n > e.xS[i] && e.stT[i] > 0.05) { e.xS[i] = n; o.vy = H.up; g.emit('foe', o.x, o.z, kid0, 'hop' + n); } }       // Stone Beast: three counted hops in the lane, the charge on the third
          if (e.stT[i] <= 0) { e.st[i] = 2; e.stT[i] = R.duration; e.atk[i] = 0; if (K.desert) g.emit('foe', o.x, o.z, kid0, 'act'); }
          break;
        }
        if (e.st[i] === 2) {
          e.stT[i] -= dt;
          o.dx = e.ax[i]; o.dz = e.az[i];
          const b = walk(g, o, e.ax[i], e.az[i], R.speed, dt, K.radius, E.stepUp); o.dx = e.ax[i]; o.dz = e.az[i];
          if (e.atk[i] <= 0 && d < K.reach + 0.5 && Math.abs(p.y - o.y) < E.vReach) { e.atk[i] = 5; g.hurtPlayer(R.dmg * mul, true, K.as ? K.name : 'Ram Golem rush'); }   // 5 s marker: one hit per rush
          if (e.stT[i] <= 0 || b) { e.st[i] = 0; e.stT[i] = R.cooldown; }
          break;
        }
        e.stT[i] -= dt;
        steerVec(g, o, p.x, p.y, p.z, sv);
        if (!(sv.direct && d < K.reach * 0.8)) walk(g, o, sv.x, sv.z, spd, dt, K.radius, E.stepUp);
        if (e.stT[i] <= 0 && d < R.trigger && Math.abs(p.y - o.y) < 1.5 && lineClear(o.x, o.z, p.x, p.z, o.y)) {
          const tg = K.hops ? K.hops.n * K.hops.every : R.telegraph; e.ax[i] = dx / d; e.az[i] = dz / d; e.st[i] = 1; e.stT[i] = tg; e.xS[i] = 0; if (K.desert) g.emit('foe', o.x, o.z, kid0, 'tell');
          addTele(g.tele, { type: 0, x: o.x, y: o.y, z: o.z, dx: e.ax[i], dz: e.az[i], len: R.speed * R.duration, w: R.width, dur: tg });
        }
        break;
      }
      case BLOAT: {
        const B = K.blast;
        const RL = K.rule, aimed = RL === 'dive' || RL === 'hold';       // Bomb Beetle dives, Abyss Hand rises: onto the spot the duelist stood on when the mark appeared
        if (e.st[i] === 1) {                                        // fuse lit: blast circle is shown on the ground
          e.stT[i] -= dt;
          if (aimed) { const tx = e.lx[i] - o.x, tz = e.lz[i] - o.z, tl = Math.sqrt(tx * tx + tz * tz); if (tl > 0.02) { const st = Math.min(tl, tl * dt / Math.max(e.stT[i], dt)); o.x += tx / tl * st; o.z += tz / tl * st; } o.y = heightAt(o.x, o.z) + (RL === 'dive' ? K.hover * Math.max(0, e.stT[i] / B.fuse) : 0); o.vy = 0; }
          if (e.stT[i] <= 0) { e.alive[i] = 0; if (K.desert) g.emit('foe', o.x, o.z, kid0, 'act'); g.explodeAt(o.x, o.y, o.z, B.radius, B.dmg * mul, B.dmg, K.as ? K.name : 'Sand Bloat');
            if (RL === 'hold') { const hx = p.x - o.x, hz = p.z - o.z; if (hx * hx + hz * hz < B.radius * B.radius && Math.abs(p.y - o.y) < 2) { p.heldT = K.hold; p.heldX = p.x; p.heldZ = p.z; g.emit('foe', p.x, p.z, kid0, 'hold'); } } }       // caught: held 1.5 s
          break;
        }
        steerVec(g, o, p.x, p.y, p.z, sv);
        walk(g, o, sv.x, sv.z, spd, dt, K.radius, E.stepUp);
        if (RL === 'dive') { o.y = heightAt(o.x, o.z) + K.hover; o.vy = 0; }       // over the pack
        if (d < B.trigger && Math.abs(p.y - (RL === 'dive' ? o.y - K.hover : o.y)) < (RL === 'burrow' ? 0.8 : 2)) {       // a Dune Burrower cannot come up under a duelist standing on rock
          e.st[i] = 1; e.stT[i] = B.fuse; if (aimed) { e.lx[i] = p.x; e.lz[i] = p.z; } if (K.desert) g.emit('foe', o.x, o.z, kid0, RL === 'burrow' ? 'up' : 'tell');       // the tell (sound: foe(x, z, kind id, what)); a Dune Burrower's is its surfacing
          addTele(g.tele, { type: 1, x: aimed ? p.x : o.x, y: aimed ? p.y : o.y, z: aimed ? p.z : o.z, r: B.radius, dur: B.fuse, color: RL === 'hold' ? 0x3a2448 : 0xff7a20 });       // the Abyss Hand's mark is the dark circle under your feet
        }
        break;
      }
      default: {                                                   // husk, runner
        if (e.icpt[i] === 2 && !(p.ride && p.ride.on && p.ride.speed > 8 && d > THREAT.pack.breakAt && (o.x - p.x) * p.vx + (o.z - p.z) * p.vz > 0)) e.icpt[i] = 1;       /* a pack breaks and goes for the rider when close, passed, or the rider stops */
        if (e.icpt[i] === 2) { sv.x = e.mx[i]; sv.z = e.mz[i]; sv.direct = true; sv.d = d; }       /* in its shape, marching at the rider */
        else if (e.icpt[i] && p.ride && p.ride.on && p.ride.speed > 8 && d > 6) { const lead = Math.max(0.4, Math.min(AHEAD.lead, d / Math.max(spd, 1) * 0.6)), tx = p.x + p.vx * lead - o.x, tz = p.z + p.vz * lead - o.z, tl = Math.sqrt(tx * tx + tz * tz) || 1; sv.x = tx / tl; sv.z = tz / tl; sv.direct = true; sv.d = tl; }       // an interceptor: it cuts across to where the rider will be
        else steerVec(g, o, p.x, p.y, p.z, sv);
        if (!(sv.direct && d < K.reach * 0.8)) walk(g, o, sv.x, sv.z, spd, dt, K.radius, E.stepUp);
        touching = d < K.reach && Math.abs(p.y - o.y) < E.vReach;
      }
    }

    // keep the pack from stacking: push away from close neighbours (swarm only; flyers pass over)
    if (kid !== SCARAB && K.rule !== 'dive') {
      const nc = g.grid.query(o.x, o.z, E.separation, g.nearBuf2);
      let px = 0, pz = 0;
      for (let n = 0; n < nc; n++) {
        const j = g.nearBuf2[n]; if (j === i || !e.alive[j] || e.kind[j] === SCARAB) continue;
        const ox = o.x - e.x[j], oz = o.z - e.z[j], od = ox * ox + oz * oz;
        if (od < E.separation * E.separation && od > 1e-6) { const q = Math.sqrt(od), push = (E.separation - q) * 0.5; px += ox / q * push; pz += oz / q * push; }
      }
      if (px !== 0 || pz !== 0) walk2(o, px, pz, K.radius);
      settle(o, dt);
    }
    if (g.colliders && kid !== SCARAB && K.rule !== 'dive' && !K.fly) { const c = COL_O; c.x = o.x; c.z = o.z; c.y = o.y; c.vx = 0; c.vz = 0; resolveColliders(g.colliders, c, K.radius); o.x = c.x; o.z = c.z; }       // a walker goes round a solid prop (a trunk, a statue, a wall's posts), as the rider does: what is seen is hit (flyers pass over)
    e.x[i] = o.x; e.y[i] = o.y; e.z[i] = o.z; e.vy[i] = o.vy;
    if (kid !== GOLEM || e.st[i] !== 2) { e.dx[i] = o.dx; e.dz[i] = o.dz; }
    if (e.st[i] !== 1 || kid === SEER || kid === GOLEM) { const f1 = kid === GOLEM && e.st[i] === 2 ? atan2(e.ax[i], e.az[i]) : atan2(dx, dz); e.face[i] = K.shield ? turnSlow(K, e.face[i], f1, dt) : f1; }
    if (K.rule) { rulePost(g, i, K, dt); if (!e.alive[i]) continue; }

    // touch damage: 0.9 s per enemy, plus the 0.25 s shared grace
    e.atk[i] -= dt; if (e.atk[i] < -1) e.atk[i] = -1;
    if (held) { /* held by a twist: no strike */ }
    else if (e.ace[i] && K.touch > 0 && kid !== SCARAB) {                  // an Ace's melee gives a tell: a red ground disc for 0.5 s before it lands, and a pack of Aces can take at most a quarter of max LP in any second
      if (e.st[i] === 1) {
        e.stT[i] -= dt;
        if (e.stT[i] <= 0) {
          e.st[i] = 0; e.atk[i] = E.attackCd; const reach = K.reach * (e.size[i] || 1) * 1.2 + 0.6;
          if (d < reach && Math.abs(p.y - o.y) < E.vReach && g.grace <= 0 && !isDashing(p) && !g.over) {
            const H = g.aceHits || (g.aceHits = []); while (H.length && g.t - H[0][0] > 1) H.shift();
            let used = 0; for (const h of H) used += h[1]; const allow = 0.25 * p.maxHp - used, want = K.touch * mul;
            if (allow > 0.5) { const dm = Math.min(want, allow); H.push([g.t, dm]); g.hurtPlayer(dm, false, K.name); } else e.atk[i] = 0.3;        // over the cap: the strike waits a moment
          }
        }
      } else if (touching && e.atk[i] <= 0 && g.grace <= 0 && !g.over) {
        e.st[i] = 1; e.stT[i] = 0.5; addTele(g.tele, { type: 1, x: o.x, y: o.y, z: o.z, r: K.reach * (e.size[i] || 1) * 1.2 + 0.6, dur: 0.5, color: 0xff3020 });
      }
    } else if (K.touch > 0 && !g.over) {       // AI v1: a melee hit is a wind-up of 0.4 s first (its tell), and only TOKENS.melee enemies may wind up at once; the rest press in and wait
      if (e.wind[i] < 0) { { e.wind[i] = 0; e.atk[i] = E.attackCd; const reach = K.reach * (e.size[i] || 1) + 0.9; if (d < reach && Math.abs(p.y - o.y) < E.vReach && g.grace <= 0 && !isDashing(p)) { aiHit(g, o.x, o.z); g.hurtPlayer(K.touch * mul, false, K.name); } } }
      else if (e.wind[i] === 0 && touching && e.atk[i] <= 0 && g.grace <= 0 && !isDashing(p) && (g.windPrev | 0) + windNew < TOKENS.melee) { e.wind[i] = TOKENS.tell; windNew++; windN++; addTele(g.tele, { type: 1, x: o.x, y: o.y, z: o.z, r: K.reach * (e.size[i] || 1) + 0.6, dur: TOKENS.tell, color: 0xff3020 }); }
    }
  }
  g.windPrev = windN; g.aimPrev = aimN + aimNew; { const A = g.aiStats || (g.aiStats = { ahead: 0, side: 0, behind: 0, maxWind: 0 }); if (windN > A.maxWind) A.maxWind = windN; }
  if (burnSum > 0) { const prev = g.curSrc; g.curSrc = g.srcIndex('burn'); g.logDealt(burnSum); g.curSrc = prev; }
}

import { moveXZ } from './terrain.js';
const COL_O = { x: 0, z: 0, y: 0, vx: 0, vz: 0 };       // (one reused probe for the prop push, no allocation per tick)
function walk2(o, px, pz, radius) { moveXZ(o, px, pz, radius, CFG.enemy.stepUp); }
// crowd control (put on by a summon's twist, src/sim/fusion.js putCC): held (stunned, lifted, asleep) it stands; afraid it runs from the duelist; blind it wanders on a heading;
// turned (confused, or converted to your side) it goes for the nearest other enemy and strikes it for e.ccD; lured it walks to the point (a taunting summon, a decoy)
const CCB = new Int32Array(64);
function ccMove(g, i, K, o, dt, spd, dx, dz, d, c) {
  const e = g.en; if (c === CC.stop || c === CC.sleep || spd <= 0) return;
  let ux = 0, uz = 0;
  if (c === CC.flee) { ux = -dx / d; uz = -dz / d; }
  else if (c === CC.wander) { ux = e.ccX[i]; uz = e.ccZ[i]; }
  else { let tx = e.ccX[i], tz = e.ccZ[i];
    if (c === CC.turn || c === CC.convert) { const nc = g.grid.query(o.x, o.z, 8, CCB); let best = -1, bd = 1e9;
      for (let n = 0; n < nc; n++) { const j = CCB[n]; if (j === i || !e.alive[j] || e.cc[j] === CC.convert) continue; const ax = e.x[j] - o.x, az = e.z[j] - o.z, q = ax * ax + az * az; if (q < bd) { bd = q; best = j; } }
      if (best < 0) return; tx = e.x[best]; tz = e.z[best];
      if (bd < (K.reach + 1) * (K.reach + 1) && e.atk[i] <= 0 && e.ccD[i] > 0) { e.atk[i] = TW.confuse.every; const s0 = g.nameSrc('turned'); damageEnemy(g, best, e.ccD[i], { noChain: true, noCrit: true }); g.curSrc = s0; } }
    const ax = tx - o.x, az = tz - o.z, l = Math.sqrt(ax * ax + az * az); if (l < 1.2) return; ux = ax / l; uz = az / l; }
  walk2(o, ux * spd * dt, uz * spd * dt, K.radius); o.dx = ux; o.dz = uz;
}


