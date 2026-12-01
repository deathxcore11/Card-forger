// The Court in a run (Bible DUEL-36, DUEL-37, RUN-27): a god is met after the night's boss falls on Hard, once every map has been cleared on Hard.
// On Hard the god is met in the sky arena in the great boss's place (sim/sky.js enterSky), sealed like it; courtArm (a mouth laid flat where the last boss fell) is left for a run that carries a god off Hard.
// A god opens by dealing its starting God summon and calls its other three, one an act (four acts, at 100, 75, 50 and 25 percent of its life). Each summon it deals stands beside it
// and its attack is the god's attack for that act: a bolt, line or mark summon fires a fan of bolts, a lob, pulse or plant summon drops a marked ring where the rider is.
// The god's death is a win banked in the run report (godBeaten); the save's beatGod (core/court.js) records it and opens its Court God summons.
import { COURT_GODS, COURT_SUMMONS, GOD_NAMES, COURT_ROWS } from '../data/court.js';
import { atan2, cos, sin } from './dmath.js';
import { heightAt } from './terrain.js';
import { addTele, addFx } from './combat.js';
import { SPECIALS } from '../data/enemies.js';

export const COURT = { gateR: 4, gateOut: 12, hpK: 3, size: 9, ref: 4.5, radius: 2.2, keep: 13, speed: 5, cd: 2.2, addCd: 3.4, addHp: 0.08, addSize: 4, addSpeed: 5.5,
  bolt: 0.35, ring: 0.6, ringR: 4, ringT: 1.1, acts: [0.75, 0.5, 0.25] };
const ORDER = COURT_GODS.filter(g => g !== 'kinginyellow');

// every map cleared on Hard opens the Court (DUEL-36). maps: the ids; cleared(map) true when that map has a Hard clear
export const courtOpenFor = (maps, cleared) => maps.length > 0 && maps.every(m => cleared(m));
// the god a run meets: the first of the four not yet beaten; the King only once the other four are (DUEL-36); with all five beaten, one by the seed
export function godToMeet(beaten, seed = 0) {
  const b = beaten || {}, next = ORDER.find(g => !b[g]); if (next) return next;
  if (!b.kinginyellow) return 'kinginyellow';
  return COURT_GODS[Math.abs(seed | 0) % COURT_GODS.length];
}
export const godDeck = god => { const L = COURT_SUMMONS.filter(s => s.god === god); return [...L.filter(s => s.starting), ...L.filter(s => !s.starting)].map(s => s.id); };
const deliveryOf = id => (COURT_ROWS[id] && COURT_ROWS[id].d) || 'bolt';
const isRing = d => d === 'lob' || d === 'pulse' || d === 'plant';

// the last boss fell on Hard and the run carries a god: the mouth opens flat beside it
export function courtArm(g, x, z) {
  const god = g.opts && g.opts.court; if (!COURT_GODS.includes(god) || g.court) return false;
  const a = g.rsp() * 6.283185307, gx = x + cos(a) * COURT.gateOut, gz = z + sin(a) * COURT.gateOut;
  g.court = { god, state: 'gate', x: gx, z: gz, y: heightAt(gx, gz), act: 0 };
  g.event('banner', 'A mouth opens flat in the ground. ' + GOD_NAMES[god] + ' waits beyond it.'); g.emit('courtgate', gx, gz, 0, god);
  return true;
}
export function courtTick(g) {
  const C = g.court; if (!C || C.state !== 'gate') return;
  const dx = g.p.x - C.x, dz = g.p.z - C.z;
  g.stagePrompt = 'Ride into the mouth to meet ' + GOD_NAMES[C.god] + '.';
  if (dx * dx + dz * dz < COURT.gateR * COURT.gateR) startGodFight(g);
}
export function body(kind, name, x, z, hp, size, radius) {
  const y = heightAt(x, z);
  return { size, k: 1, kr: 1, kind, name, alive: true, dead: false, x, y, z, px: x, py: y, pz: z, pface: 0, vy: 0, dx: 0, dz: 0, face: 0, hp, maxHp: hp, radius, st: 0, stT: 0, cd: 1.5, atk: 0.5, flash: 0, twin: null, reviveT: 0, aux: 0, mark: 0, burn: 0, burnDps: 0 };
}
export function startGodFight(g) {
  const C = g.court; if (!C || C.state !== 'gate') return false;
  C.state = 'fight'; C.deck = godDeck(C.god); C.act = 0; C.t0 = g.t;
  g.en.alive.fill(0); g.circle = null; g.stagePrompt = '';
  const S = g.stageSpec, base = S && S.gate ? S.gate.hp * (S.mult || 1) * ((g.diff && g.diff.boss) || 1) : SPECIALS.pharaoh.hp, hp = Math.round(base * COURT.hpK);
  const a = atan2(g.p.x - C.x, g.p.z - C.z), sp = body('god', GOD_NAMES[C.god], C.x - sin(a) * 4, C.z - cos(a) * 4, hp, COURT.size, COURT.radius);
  sp.role = 'gate'; sp.id = 'god-' + C.god; sp.god = C.god; sp.look = 'd2-' + C.god; sp.face = a;
  g.sp.push(sp); C.sp = sp;
  g.event('bosscard', GOD_NAMES[C.god]); g.event('banner', GOD_NAMES[C.god] + ' rises from the mouth.'); g.emit('gatefight', 9, 0, 0, C.god); g.emit('godmeet', 0, sp.x, sp.z, C.god);
  deal(g, sp, 0);
  return true;
}
// a god deals the act's summon: it stands beside the god, with its own life, and sets the god's attack
function deal(g, god, i) {
  const C = g.court, id = C.deck[i]; if (!id) return; C.act = i; C.cur = id;
  const s = COURT_SUMMONS.find(x => x.id === id), a = god.face + (i % 2 ? 1.3 : -1.3), x = god.x + sin(a) * 6, z = god.z + cos(a) * 6;
  const add = body('godling', s ? s.name : id, x, z, Math.round(god.maxHp * COURT.addHp), COURT.addSize, 1.2);
  add.role = 'elite'; add.look = id; add.god = C.god; add.cd = 2; g.sp.push(add);
  g.event('banner', GOD_NAMES[C.god] + ' deals ' + (s ? s.name : id) + '.'); g.emit('godcall', i, x, z, id);
  addFx(g, { type: 'ring', owner: 1, x, y: add.y, z, r: 6, dur: 0.8, color: 0xe8c56a });
}
function bolts(g, sp, n, spread, dmg) {
  const p = g.p, base = atan2(p.x - sp.x, p.z - sp.z);
  for (let k = 0; k < n; k++) {
    const b = g.eb.find(o => !o.on); if (!b) break;
    const a = base + (k - (n - 1) / 2) * spread, v = 16;
    Object.assign(b, { on: true, x: sp.x, y: sp.y + 1.6, z: sp.z, px: sp.x, pz: sp.z, vx: sin(a) * v, vz: cos(a) * v, life: 2.6, dmg, r: 0.9, src: sp.name });
  }
}
export function attack(g, sp, d, dmgK) {
  const P = SPECIALS.pharaoh.blade.dmg * g.dmgMul;
  if (isRing(d)) { const p = g.p; sp.ring = { x: p.x, z: p.z, y: p.y, t: COURT.ringT, dmg: P * COURT.ring * dmgK }; addTele(g.tele, { type: 1, x: p.x, y: p.y, z: p.z, r: COURT.ringR, dur: COURT.ringT }); }
  else bolts(g, sp, d === 'mark' ? 5 : d === 'dash' || d === 'beam' ? 1 : 3, d === 'mark' ? 0.35 : 0.22, P * COURT.bolt * dmgK);
}
export function ringTick(g, sp, dt) {
  const R = sp.ring; if (!R) return; R.t -= dt; if (R.t > 0) return; sp.ring = null;
  const dx = g.p.x - R.x, dz = g.p.z - R.z;
  if (dx * dx + dz * dz < COURT.ringR * COURT.ringR && Math.abs(g.p.y - R.y) < 2.5) g.hurtPlayer(R.dmg, true, sp.name);
  addFx(g, { type: 'ring', owner: 1, x: R.x, y: R.y, z: R.z, r: COURT.ringR, dur: 0.45, color: 0xb050ff });
}
export function hover(g, sp, dt, keep, spd) {
  const dx = g.p.x - sp.x, dz = g.p.z - sp.z, d = Math.sqrt(dx * dx + dz * dz) || 1, want = d - keep, st = Math.max(-spd, Math.min(spd, want)) * dt;
  sp.x += dx / d * st; sp.z += dz / d * st; const h = heightAt(sp.x, sp.z); if (h < 50) sp.y = h; sp.face = atan2(dx, dz);
}
export function updateGod(g, sp, dt) {
  const C = g.court; if (!C) return;
  ringTick(g, sp, dt);
  if (sp.kind === 'godling') { hover(g, sp, dt, 7, COURT.addSpeed); sp.cd -= dt; if (sp.cd <= 0) { sp.cd = COURT.addCd; attack(g, sp, deliveryOf(sp.look), 0.6); } return; }
  const f = sp.hp / sp.maxHp, act = COURT.acts.filter(t => f <= t).length;
  if (act > C.act) { g.emit('bossphase', act + 1); deal(g, sp, act); }
  hover(g, sp, dt, COURT.keep, COURT.speed);
  sp.cd -= dt; if (sp.cd <= 0) { sp.cd = COURT.cd * (1 - 0.12 * C.act); attack(g, sp, deliveryOf(C.cur), 1); }
}
export function godDeath(g, sp) {
  sp.alive = false; const C = g.court;
  if (sp.kind === 'godling') { g.elitesKilled++; g.emit('elitefall', sp.x, sp.z); g.event('banner', sp.name + ' is sent back.'); return; }
  for (const o of g.sp) if (o.kind === 'godling') o.alive = false;
  g.elitesKilled++; g.roleKills.gate++; g.emit('elitefall', sp.x, sp.z); g.emit('gatedown', 9);
  if (C) { C.state = 'won'; g.godWon = { god: C.god, difficulty: g.difficulty, seconds: Math.round(g.t - (C.t0 || g.t)) }; }
  g.event('banner', sp.name + ' falls. The Court remembers you.');
}
