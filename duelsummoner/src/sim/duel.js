// Meeting a duelist (Bible DUEL-24, DUEL-25, DUEL-26, RIVAL-02, RIVAL-06 and the duel rules of chapter 8.5 that still stand).
// From Medium up a map's two duelists wait at a rival ring the run's seed picks: the first when the evening begins (Medium and Hard), the second when the night
// begins (Hard). Each comes through its own mouth, waits on its card at the ring's mark and does nothing until the rider comes to it and presses the action
// button. Then: a short lore moment (its one line; on Hard its hint too) while the horde in the ring falls back, its summons one by one (the main creature first),
// and the duel. The duel's rules: the ring is 30 m and the horde thins to a third in it; the duelist takes 25% less for each of its living summons, so the summons
// fall first; a fallen summon is called again after 12 s with a 1.2 s tell; at 66% and 33% of its life it breaks away for 3 s; every move has a tell of 0.6 s or
// more; at most 2 of its shots are in the air; nothing it does is contact damage; no hit takes more than a quarter of the rider's life. Ride out of the ring for
// 4 s and it lets you go, keeping the life it has, and you may come back. Beat it: it is earned (the run's report carries it, core/duelists.js), its mouth opens
// again and it leaves through it. Lose: the run ends, as any death does.
// Where the Bible is open: a duelist of a map fields its main creature (the game's data holds no second or third creature for it yet); a secret duelist fields its
// four. Life, level and damage are a planned table (DUEL.plan), set by which duelist it is, never rolled. Two bars are 4 s.
// Events for the view and the sound (g.emit(type, a, b, c, data)):
//   duelmouth(x, z, act, id)   its mouth opens at the ring and it comes out to wait (act 0 morning, 1 evening, 2 night: the mouth is mouth-<id>-m | -e | -n)
//   duelmeet(x, z, hint, id)   the lore moment begins (hint 1: on Hard it also drops its hint); the kit's 'meet' screen belongs here, for DUEL.meet seconds
//   duelon(x, z, 0, id)        the duel begins        duelcall(x, z, i, summon id)   its i-th summon comes out (again after a fall)
//   dueltell(x, z, kind, id)   a move's tell: 0 a thrown line, 1 a marked ring, 2 the show-stopper, 3 a summon being called back
//   duelfree(x, z, 0, id)      it let the rider go     duelwon(x, z, secret, id)      it is beaten     duelleave(x, z, act, id)   its mouth opens again and it is gone
import { DUELISTS, MONSTERS } from '../data/cards.js';
import { duelistsOf, mouthOf, DUEL_MAPS } from '../data/duelists.js';
import { SPECIALS } from '../data/enemies.js';
import { placeSpec, toWorld } from '../gen/world/places.js';
import { heightAt } from './terrain.js';
import { atan2, cos, sin } from './dmath.js';
import { addTele, addFx } from './combat.js';
import { body } from './court-fight.js';

export const DUEL = {
  ringR: 30, horde: 1 / 3, guard: 0.25, reach: 5, meet: 2.5, word: 0.17, wordLead: 0.26, wordFade: 0.3, meetBeat: 0.8, dealEvery: 4, breakAt: [0.66, 0.33], breakSec: 3, resummon: 12, resummonTell: 1.2,
  tell: 0.7, ringTell: 1.1, ringR2: 4, shots: 2, shotSpeed: 16, shotLife: 2.2, hitCap: 0.25, outSec: 4, leaveSec: 3, showEvery: 40, showTell: 1.5, showR: 6,
  size: 2.2, radius: 1.1, keep: 12, speed: 6, orbit: 0.5, cd: 2.8, addSize: 2.6, addKeep: 8, addSpeed: 5, addCd: 3.4, fallBack: 12,
  // planned, by which duelist it is: its life as a share of the act's boss, each summon's as a share of its own, the level its summons stand at, and how hard a hit lands (of the boss's blade)
  plan: { first: { lp: 0.45, add: 0.15, level: 5, dmg: 0.5 }, second: { lp: 0.6, add: 0.15, level: 8, dmg: 0.6 }, secret: { lp: 1.2, add: 0.2, level: 10, dmg: 0.75 } },
  gold: { first: 100, second: 100, secret: 200 }       // the first win over each (chapter 18), banked with the run's gold
};
const RANK = ['easy', 'medium', 'hard'];
const hash = (a, b, c) => (Math.imul((a | 0) ^ Math.imul(b + 7, 0x9E3779B1) ^ Math.imul(c + 3, 0x85EBCA6B), 0x27D4EB2F) >>> 0);
const parksOf = g => { const PK = g.map && g.map.world && g.map.world.parks; return PK && PK.fixed && PK.byId ? PK : null; };
const themeOf = g => (g.opts && g.opts.theme) || 'desert';
export const duelMap = g => !!(g.big && g.mode === 'run' && DUEL_MAPS.includes(themeOf(g)) && parksOf(g) && !(g.sky && g.sky.state !== 'mouth'));
// the map's rival rings, in a set order: [{ id, x, z (the ring's middle), mx, mz (where the duelist waits) }]
export function rivalRings(g) {
  const PK = parksOf(g), out = []; if (!PK) return out;
  // a built place's rival mark (room 'rival'), else a Level Builder park's duelist meeting spot (src/sim/parkfoes.js), is where a duelist waits
  for (const id of Object.keys(PK.byId).sort()) { const P = PK.byId[id], sp = placeSpec(P.kind || id); if (!sp) continue; const L = sp.marks || [], m = (sp.room === 'rival' && L.find(k => k.k === 'rival')) || L.find(k => k.k === 'duelmeet' && Number.isFinite(k.u) && Number.isFinite(k.v)); if (!m) continue;
    const w = toWorld(P, m.u, m.v); out.push({ id, x: P.x, z: P.z, mx: w[0], mz: w[1], face: m.face || 0 }); }
  return out;
}
// the ring the seed picks for the n-th duelist of an act
export function ringFor(g, stage, n) { const L = rivalRings(g); return L.length ? L[hash(g.seed, stage, n) % L.length] : null; }
// who waits in an act at a difficulty: [[id, role]]
export function duelistsFor(theme, stage, difficulty) {
  const T = duelistsOf(theme), d = RANK.indexOf(difficulty), out = []; if (!T) return out;
  if (stage === 1 && d >= 1 && T.first) out.push([T.first, 'first']);
  if (stage === 2 && d >= 2 && T.second) out.push([T.second, 'second']);
  return out;
}
const state = g => g.duels || (g.duels = { stage: -1, list: [] });
const levelForm = (id, level) => { const F = (MONSTERS[id] && MONSTERS[id].forms) || []; let f = F[0]; for (const q of F) if (level >= q.fromLevel) f = q; return f ? f.modelId : id; };
export function makeDuel(g, id, role, x, z, cx, cz, ring) {
  const D0 = DUELISTS[id], P = DUEL.plan[role] || DUEL.plan.first, deck = role === 'secret' ? D0.summons.slice() : [D0.start];
  const D = { id, role, name: D0.name.split(',')[0], x, z, y: heightAt(x, z), cx, cz, ring: ring || null, face: atan2(g.p.x - x, g.p.z - z), state: 'wait', t: 0, act: g.stage, mouth: mouthOf(id, g.stage), model: D0.model,
    deck, pips: deck.map(() => P.level), dealt: 0, dealT: 0, back: [], adds: [], sp: null, hp: -1, phase: 0, breakT: 0, outT: 0, showT: DUEL.showEvery, air: [], useWas: true };
  state(g).list.push(D); g.emit('duelmouth', x, z, g.stage, id); g.event('banner', 'A mouth opens far off. Someone rides out of it and waits.');
  return D;
}
// a park's altar: the SUMMON word spelled in it wakes its duelist (src/sim/parkobj.js), who rises at the altar and waits there as a ring's duelist does; who: the altar's
// own duelist, else the map's first. Returns the duelist, or null when there is none to wake.
export function wakeAltar(g, who, x, z) {
  const T = duelistsOf(themeOf(g)) || {}, id = who && DUELISTS[who] ? who : T.first && DUELISTS[T.first] ? T.first : null; if (!id) return null;
  const D = makeDuel(g, id, 'first', x, z, x, z, null); D.park = true; return D;
}
function arrive(g, T) {
  T.stage = g.stage; T.list = T.list.filter(D => D.park && D.state !== 'gone');       // (a duelist a park's altar woke stays until it is done)
  duelistsFor(themeOf(g), g.stage, g.difficulty).forEach(([id, role], n) => { const R = ringFor(g, g.stage, n); if (R) makeDuel(g, id, role, R.mx, R.mz, R.x, R.z, R.id); });
}
export function duelTick(g, dt) {
  g.duelK = 1; if (!duelMap(g)) { if (g.duels) for (const D of g.duels.list) if (D.park) tickOne(g, D, dt); return; }       // off the run's map (a park ridden alone): only an altar's duelist
  const T = state(g); if (T.stage !== g.stage) arrive(g, T);
  for (const D of T.list) tickOne(g, D, dt);
}
function tickOne(g, D, dt) {
  const p = g.p, cmd = g._cmd, use = !!(cmd && cmd.use);
  if (D.state === 'wait') {
    const dx = p.x - D.x, dz = p.z - D.z; D.face = atan2(dx, dz);       // it turns to watch the rider pass
    if (dx * dx + dz * dz < DUEL.reach * DUEL.reach && Math.abs(p.y - D.y) < 3 && !(g.gate && g.gate.state === 'fight')) {
      g.stagePrompt = '{use}: duel ' + D.name;
      if (use && !D.useWas) meet(g, D);
    }
    D.useWas = use; return;
  }
  D.useWas = use;
  if (D.state === 'meet') { D.t += dt; fallBack(g, D, dt); g.grace = Math.max(g.grace || 0, 0.2); if (D.t >= (D.meetT || DUEL.meet)) begin(g, D); return; }
  if (D.state === 'won') { D.t += dt; if (D.t >= DUEL.leaveSec) { D.state = 'left'; g.emit('duelleave', D.x, D.z, D.act, D.id); } return; }
  if (D.state !== 'duel') return;
  if (!D.sp || !D.sp.alive) { letGo(g, D); return; }       // the act's boss swept the field: the duel is off, and it waits again
  const ox = p.x - D.cx, oz = p.z - D.cz, inside = ox * ox + oz * oz < DUEL.ringR * DUEL.ringR;
  if (inside) { D.outT = 0; g.duelK = DUEL.horde; } else { D.outT += dt; if (D.outT >= DUEL.outSec) { letGo(g, D); return; } }
  if (D.dealt < D.deck.length) { D.dealT -= dt; if (D.dealT <= 0) { deal(g, D, D.dealt++); D.dealT = DUEL.dealEvery; } }       // one more every two bars
  for (let k = D.back.length - 1; k >= 0; k--) { const B = D.back[k], t0 = B.t; B.t -= dt;
    if (t0 > DUEL.resummonTell && B.t <= DUEL.resummonTell) { const s = spotBy(D.sp, B.i); B.x = s[0]; B.z = s[1]; addTele(g.tele, { type: 1, x: B.x, y: heightAt(B.x, B.z), z: B.z, r: 2, dur: DUEL.resummonTell }); g.emit('dueltell', B.x, B.z, 3, D.deck[B.i]); }
    if (B.t <= 0) { D.back.splice(k, 1); deal(g, D, B.i, B.x, B.z); } }
  let alive = 0; for (const a of D.adds) if (a.alive) alive++;
  D.sp.guardK = Math.max(0, 1 - DUEL.guard * alive);       // Guard: kill the summons first
  if (D.sp.guardK === 0) D.sp.burn = 0;       // fully guarded: nothing burns through
}
// the horde inside the ring falls back to its edge while the duelist speaks
function fallBack(g, D, dt) {
  const e = g.en, R = DUEL.ringR;
  for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - D.cx, dz = e.z[i] - D.cz, d = Math.sqrt(dx * dx + dz * dz); if (d >= R || d < 1e-6) continue;
    const st = Math.min(R - d, DUEL.fallBack * dt), x = e.x[i] + dx / d * st, z = e.z[i] + dz / d * st, h = heightAt(x, z); if (h < 50) { e.x[i] = x; e.z[i] = z; e.y[i] = h; } }
}
// how long the meeting holds (the owner's tap 11 Dec 10:23 AM ET): its line a word at a time, as the kit's plate shows it (src/ui/kit/dsui-screens.js DSUI.meetMoment:
// the first word at wordLead, then one every word s, each fading in over wordFade), plus a short beat; never less than DUEL.meet. A Hard hint is a banner after it, as before.
const words = s => (s ? String(s).split(' ').length : 0);
export const meetSecs = D0 => { const n = words(D0.line); return n ? Math.max(DUEL.meet, DUEL.wordLead + (n - 1) * DUEL.word + DUEL.wordFade + DUEL.meetBeat) : DUEL.meet; };
function meet(g, D) {
  const D0 = DUELISTS[D.id], hard = g.difficulty === 'hard' && !!D0.hint;
  D.state = 'meet'; D.t = 0; g.stagePrompt = ''; D.meetT = meetSecs(D0);
  g.emit('duelmeet', D.x, D.z, hard ? 1 : 0, D.id);
  if (D0.line) g.event('banner', D.name + ': "' + D0.line + '"'); if (hard) g.event('banner', D.name + ': "' + D0.hint + '"');
}
function begin(g, D) {
  const S = g.stageSpec, P = DUEL.plan[D.role], base = S && S.gate ? S.gate.hp * (S.mult || 1) * ((g.diff && g.diff.boss) || 1) : SPECIALS.pharaoh.hp, hp = Math.round(base * P.lp);
  const sp = body('duelist', D.name, D.x, D.z, hp, DUEL.size, DUEL.radius);
  sp.role = 'duel'; sp.id = 'duel-' + D.id; sp.look = D.model; sp.duel = D; sp.face = D.face; sp.cd = 2; if (D.hp > 0) sp.hp = D.hp;       // it keeps the life it had when it let the rider go
  g.sp.push(sp); D.sp = sp; D.adds = []; D.back = []; D.dealt = 0; D.dealT = 0; D.outT = 0; D.state = 'duel'; D.t = 0;
  g.event('bosscard', D.name); g.emit('duelon', D.x, D.z, 0, D.id);
}
const spotBy = (sp, i) => { const a = sp.face + [-1.3, 1.3, -2.4, 2.4][i % 4]; return [sp.x + sin(a) * 6, sp.z + cos(a) * 6]; };
function deal(g, D, i, x, z) {
  const id = D.deck[i], M = MONSTERS[id], P = DUEL.plan[D.role]; if (x === undefined) [x, z] = spotBy(D.sp, i);
  const add = body('dsummon', M ? M.name : id, x, z, Math.round(D.sp.maxHp * P.add), DUEL.addSize, 1.1);
  add.role = 'duel'; add.look = levelForm(id, P.level); add.duel = D; add.di = i; add.card = id; add.level = P.level; add.cd = 1.6 + 0.5 * i; add.lob = !!(M && M.attack && (M.attack.kind === 'lob'));
  g.sp.push(add); D.adds.push(add);
  g.event('banner', D.name + ' summons ' + add.name + '.'); g.emit('duelcall', x, z, i, id);
  addFx(g, { type: 'ring', owner: 1, x, y: add.y, z, r: 4, dur: 0.7, color: 0xe8c56a });
}
function letGo(g, D) {
  for (const a of D.adds) a.alive = false; D.adds = []; D.back = [];
  if (D.sp) { D.hp = D.sp.hp; D.sp.alive = false; D.sp = null; }
  D.state = 'wait'; D.useWas = true; D.outT = 0; g.emit('duelfree', D.x, D.z, 0, D.id); g.event('banner', D.name + ' lets you go.');
}
// ---- the moves: each has a tell, then lands ----
const hitOf = (g, D, k) => Math.min(SPECIALS.pharaoh.blade.dmg * (g.dmgMul || 1) * DUEL.plan[D.role].dmg * k, g.p.maxHp * DUEL.hitCap);
const inAir = (g, D) => { D.air = D.air.filter(t => t > g.t); return D.air.length; };
function tellLine(g, sp, k) {
  const p = g.p, a = atan2(p.x - sp.x, p.z - sp.z); sp.aim = { a, t: DUEL.tell, k };
  addTele(g.tele, { type: 0, x: sp.x, y: sp.y, z: sp.z, dx: sin(a), dz: cos(a), len: DUEL.shotSpeed * DUEL.shotLife, w: 0.9, dur: DUEL.tell }); g.emit('dueltell', sp.x, sp.z, 0, sp.duel.id);
}
function tellRing(g, sp, r, dur, k, kind) {
  const p = g.p; sp.ring = { x: p.x, z: p.z, y: p.y, t: dur, r, k };
  addTele(g.tele, { type: 1, x: p.x, y: p.y, z: p.z, r, dur }); g.emit('dueltell', p.x, p.z, kind, sp.duel.id);
}
function land(g, sp, dt) {
  const D = sp.duel, p = g.p;
  if (sp.aim) { sp.aim.t -= dt; if (sp.aim.t <= 0) { const A = sp.aim; sp.aim = null;
    const b = g.eb.find(o => !o.on); if (b) { Object.assign(b, { on: true, x: sp.x, y: sp.y + 1.6, z: sp.z, px: sp.x, pz: sp.z, vx: sin(A.a) * DUEL.shotSpeed, vz: cos(A.a) * DUEL.shotSpeed, life: DUEL.shotLife, dmg: hitOf(g, D, A.k), r: 0.9, src: sp.name, kind: 0 }); D.air.push(g.t + DUEL.shotLife); } } }
  if (sp.ring) { const R = sp.ring; R.t -= dt; if (R.t <= 0) { sp.ring = null; const dx = p.x - R.x, dz = p.z - R.z;
    if (dx * dx + dz * dz < R.r * R.r && Math.abs(p.y - R.y) < 2.5) g.hurtPlayer(hitOf(g, D, R.k), true, sp.name);
    addFx(g, { type: 'ring', owner: 1, x: R.x, y: R.y, z: R.z, r: R.r, dur: 0.45, color: 0xb050ff }); } }
}
// it keeps `keep` metres from the rider, circles them, and never leaves its ring
function ride(g, sp, dt, keep, spd, orbit) {
  const D = sp.duel, p = g.p, dx = p.x - sp.x, dz = p.z - sp.z, d = Math.sqrt(dx * dx + dz * dz) || 1, st = Math.max(-spd, Math.min(spd, d - keep)) * dt;
  let x = sp.x + dx / d * st + (-dz / d) * orbit * spd * dt, z = sp.z + dz / d * st + (dx / d) * orbit * spd * dt;
  const rx = x - D.cx, rz = z - D.cz, r = Math.sqrt(rx * rx + rz * rz), R = DUEL.ringR - 2; if (r > R) { x = D.cx + rx / r * R; z = D.cz + rz / r * R; }
  const h = heightAt(x, z); if (h < 50) { sp.x = x; sp.z = z; sp.y = h; } sp.face = atan2(dx, dz);
}
export function updateDuel(g, sp, dt) {
  const D = sp.duel; if (!D || D.state !== 'duel') return;
  land(g, sp, dt);
  if (sp.kind === 'dsummon') {
    ride(g, sp, dt, DUEL.addKeep, DUEL.addSpeed, sp.di % 2 ? -DUEL.orbit : DUEL.orbit); sp.cd -= dt;
    if (sp.cd <= 0 && !sp.aim && !sp.ring) { if (sp.lob) { sp.cd = DUEL.addCd; tellRing(g, sp, DUEL.ringR2, DUEL.ringTell, 0.6, 1); } else if (inAir(g, D) + pending(D) < DUEL.shots) { sp.cd = DUEL.addCd; tellLine(g, sp, 0.6); } else sp.cd = 0.4; }
    return;
  }
  const f = sp.hp / sp.maxHp, ph = DUEL.breakAt.filter(t => f <= t).length;
  if (ph > D.phase) { D.phase = ph; D.breakT = DUEL.breakSec; g.emit('bossphase', ph + 1); }
  if (D.breakT > 0) { D.breakT -= dt; ride(g, sp, dt, DUEL.ringR, DUEL.speed * 1.5, 0); return; }       // it breaks away: no move for 3 s
  ride(g, sp, dt, DUEL.keep, DUEL.speed, DUEL.orbit);
  sp.cd -= dt; D.showT -= dt;
  if (sp.cd <= 0 && !sp.aim && !sp.ring) {
    if (D.showT <= 0) { D.showT = DUEL.showEvery; sp.cd = DUEL.cd; tellRing(g, sp, DUEL.showR, DUEL.showTell, 1, 2); }       // the show-stopper
    else if (inAir(g, D) + pending(D) < DUEL.shots) { sp.cd = DUEL.cd; tellLine(g, sp, 1); }       // a Spell throw
    else sp.cd = 0.4;
  }
}
const pending = D => { let n = D.sp && D.sp.aim ? 1 : 0; for (const a of D.adds) if (a.alive && a.aim) n++; return n; };
export function duelDeath(g, sp) {
  const D = sp.duel; sp.alive = false; sp.aim = null; sp.ring = null; if (!D) return;
  if (sp.kind === 'dsummon') { g.emit('elitefall', sp.x, sp.z); g.event('banner', sp.name + ' is sent back.'); if (D.state === 'duel') D.back.push({ i: sp.di, t: DUEL.resummon }); return; }
  for (const a of D.adds) a.alive = false; D.adds = []; D.back = []; D.sp = null; D.state = 'won'; D.t = 0; D.hp = 0;
  g.elitesKilled++; g.emit('elitefall', sp.x, sp.z);
  const W = g.duelsWon || (g.duelsWon = []); if (!W.includes(D.id)) W.push(D.id);
  const before = g.opts && g.opts.meta && g.opts.meta.duels, first = !(before && before.includes(D.id));
  if (first) g.duelGold = (g.duelGold || 0) + (DUEL.gold[D.role] || 0);       // the first win over each: banked at the run's end (game.starChips)
  g.emit('duelwon', D.x, D.z, D.role === 'secret' ? 1 : 0, D.id);
  g.event('banner', D.name + ' is beaten.' + (first ? ' ' + D.name + ' can be yours: gold buys their use.' : '') + ' Their mouth opens again.');
}
