// The family traits (SUM-02, LEDGER-12 f; Randall's yes 11 Dec): every base summon of a family carries the family's one shared trait, and each trait is one rule here.
// The words are the plan's (src/data/roster-plan.gen.js families[].trait, shown on the card by roster.js familyTrait). Numbers the words leave open are TRAIT below, starting values.
// Built so far: every written trait except Shadow ("cannot be targeted": a summon has no hit points and nothing targets it) and Fossil ("return after being knocked out": a summon is never knocked out).
// Core and Song have no trait written: waiting on the owner's yes to the drafts. Only a base summon carries a trait; a Fusion, God or Secret does not.
// Pure sim: no browser, no clock, no random of its own (the combat stream is the caller's).
import { rosterOf } from '../data/roster.js';
import { heightAt } from './terrain.js';
import { solidAt } from './colliders.js';
import { CC } from '../data/moves.js';
import { each, fusionState, putCC } from './fusion.js';
import { dropPickup, PICK_COIN, damageEnemy } from './combat.js';
import { healP } from './items4.js';

export const TRAIT = {
  forge: { perItem: 0.01 }, volcano: { mul: 1.2, secs: 5 }, candle: { perTen: 0.01, cap: 0.3 }, 'desert-sun': { mul: 1.15, open: 7 },
  'storm-cloud': { mul: 1.2 }, magnet: { reach: 12, pull: 3 }, 'deep-glow': { mul: 1.2, secs: 4 }, 'thunder-drum': { every: 3, mul: 1.25, stop: 0.5 },
  glacier: { cut: 0.2 }, snowfall: { more: 2 }, 'crystal-cave': { share: 0.15, r: 2.6 }, dawn: { mul: 1.25, secs: 60 }, stars: { per: 0.01, cap: 0.3 },
  'temple-bell': { pips: 1 }, grave: { per: 0.01, every: 50, cap: 0.3 }, moon: { strong: 1.2, weak: 0.9, cycle: 20 }, nightmare: { mul: 1.25 },
  mountain: { mul: 1.2, rise: 1 }, dune: { slow: 0.15, drop: 0.5, keep: 4, r: 1.6, max: 10 }, swamp: { slow: 0.10 }, garden: { every: 40, heal: 1 },
  fang: { capMul: 2 }, flock: { per: 0.04 }, twister: { mul: 1.2 }, 'seed-drift': { r: 9, turn: 3.2 }, fungus: { r: 2.4, t: 4 }, 'frozen-sea': {}, 'stained-glass': {}
};
const FAM = new Map();
export function famOf(id) { let f = FAM.get(id); if (f === undefined) { const r = rosterOf(id); f = r && r.kind === 'basic' && r.family ? r.family : ''; FAM.set(id, f); } return f; }
export const famOfM = m => (m ? famOf(m.id) : '');
// the summon whose hit this is: a cast in the middle of a layer (hit() sets g.trOwn), else the summon that is casting
export const ownerOf = g => g.trOwn || g.fxOwn || null;
export const onField = (g, fam, except) => { let n = 0; if (g.field) for (const m of g.field.monsters) if (m && m !== except && famOf(m.id) === fam) n++; return n; };
const ELB = { fire: 1, lightning: 2, ice: 4, poison: 8, wind: 16, earth: 32, light: 64, dark: 128 };

// what one hit by `own` on enemy i is multiplied by (damage traits)
const OPEN = new WeakMap();
export function traitDmg(g, own, i) {
  const fam = famOfM(own); if (!fam || !TRAIT[fam]) return 1;
  const T = TRAIT[fam], S = g.fx3, e = g.en, sm = S ? S.el[i] : 0; let n = 1;
  switch (fam) {
    case 'forge': n = 1 + T.perItem * (g.items ? g.items.length : 0); break;
    case 'volcano': n = g.blastT !== undefined && g.t - g.blastT < T.secs ? T.mul : 1; break;
    case 'desert-sun': { let o = OPEN.get(own); if (!o || g.t - o.t > 1) { o = { t: g.t, v: !g.colliders || !solidAt(g.colliders, own.x, own.z, T.open) }; OPEN.set(own, o); } n = o.v ? T.mul : 1; break; }
    case 'storm-cloud': { let wet = (sm & ELB.ice) !== 0; if (!wet && S && S.zones.length) for (const z of S.zones) { const dx = e.x[i] - z.x, dz = e.z[i] - z.z; if (dx * dx + dz * dz < z.r * z.r) { wet = true; break; } } n = wet ? T.mul : 1; break; }
    case 'deep-glow': n = g.hurtAt !== undefined && g.t - g.hurtAt < T.secs ? T.mul : 1; break;
    case 'dawn': n = (g.sc < T.secs || (g.bossAt !== undefined && g.t - g.bossAt < T.secs)) ? T.mul : 1; break;
    case 'stars': { if (g.starsAt !== g.tickN) { g.starsAt = g.tickN; let c = 0; if (S) for (const j of S.act) if (e.alive[j] && (S.el[j] & ELB.light)) c++; g.starsN = c; } n = 1 + Math.min(T.cap, T.per * g.starsN); break; }
    case 'grave': n = 1 + Math.min(T.cap, T.per * Math.floor((g.kills - (g.stageKills0 | 0)) / T.every)); break;
    case 'moon': { const idx = g.field ? g.field.monsters.indexOf(own) : 0; n = ((g.t + (idx & 1) * T.cycle / 2) % T.cycle) < T.cycle / 2 ? T.strong : T.weak; break; }
    case 'nightmare': n = ((sm & ELB.dark) || (e.cc && e.cc[i] === CC.flee)) ? T.mul : 1; break;
    case 'mountain': n = heightAt(own.x, own.z) > heightAt(e.x[i], e.z[i]) + T.rise ? T.mul : 1; break;
    case 'flock': n = 1 + T.per * onField(g, 'flock', own); break;
    case 'twister': n = (sm & ELB.wind) ? T.mul : 1; break;
    case 'thunder-drum': n = g.fxLoud === own ? T.mul : 1; break;
    default: n = 1;
  }
  return n;
}
// attack speed (Candle): the share the summon's clock runs faster, 1% for every ten seconds it has stood on the field, up to 30%
export function traitTempo(g, m, dt) {
  if (famOf(m.id) !== 'candle') return 1; m.age = (m.age || 0) + dt; return 1 + Math.min(TRAIT.candle.cap, TRAIT.candle.perTen * Math.floor(m.age / 10));
}
// the summon is about to cast (fusion.js fusionAttack): Thunder Drum counts its attacks, Magnet pulls the loose coins and XP in
export function traitCastStart(g, m) {
  const fam = famOf(m.id); if (!fam) return;
  if (fam === 'thunder-drum') { m.drumN = (m.drumN | 0) + 1; g.fxLoud = m.drumN % TRAIT['thunder-drum'].every === 0 ? m : null; }
  else if (fam === 'magnet') { const P = g.pick, T = TRAIT.magnet, px = g.p.x, pz = g.p.z; for (let k = 0; k < P.max; k++) if (P.alive[k]) { const dx = px - P.x[k], dz = pz - P.z[k], d = Math.sqrt(dx * dx + dz * dz); if (d > 0.8 && d < T.reach) { const s = Math.min(T.pull, d - 0.5) / d; P.x[k] += dx * s; P.z[k] += dz * s; } } }
}
export const traitCastEnd = g => { g.fxLoud = null; };
// a landed hit (fusion.js hit): Thunder Drum's louder third attack Staggers; Frozen Sea's first hit on an enemy Chills; Gem drops a chip on a crit; Stained Glass adds a second element
export function traitHit(g, B, own, i, crit, status, lvl) {
  const fam = famOfM(own); if (!fam) return; const e = g.en, S = fusionState(g);
  if (fam === 'thunder-drum' && g.fxLoud === own && e.alive[i]) putCC(g, i, CC.stop, TRAIT['thunder-drum'].stop);
  else if (fam === 'frozen-sea') { if (!S.fs[i] && e.alive[i]) { S.fs[i] = 1; status(g, i, 'ice', B, 0, lvl); } }
  else if (fam === 'gem') { if (crit) dropPickup(g, PICK_COIN, e.x[i], e.y[i], e.z[i], 1); }
  else if (fam === 'stained-glass' && e.alive[i]) { const own0 = B.chain[0].el; let second = null; if (g.field) for (const m of g.field.monsters) { if (!m || m === own) continue; const D = rosterOf(m.id); const el = D && D.element; if (el && el !== own0) { second = el; break; } } if (second) status(g, i, second, B, 1, lvl); }
}
// a status was just put on enemy i by `own` (fusion.js status): Snowfall's Chill lasts longer; Swamp's Venom slows; Fang's Venom stacks higher; Garden heals as it poisons
export function traitStatusLen(g, own, el) { return famOfM(own) === 'snowfall' && el === 'ice' ? TRAIT.snowfall.more : 0; }
export const traitVenomCap = (g, own, cap) => (famOfM(own) === 'fang' ? cap * TRAIT.fang.capMul : cap);
export function traitPoisoned(g, own, i, fresh) {
  const fam = famOfM(own); if (!fam) return;
  if (fam === 'swamp') fusionState(g).swp[i] = 1;
  else if (fam === 'garden' && fresh) { g.gardenN = (g.gardenN | 0) + 1; if (g.gardenN % TRAIT.garden.every === 0) healP(g, TRAIT.garden.heal); }
}
// an enemy died (fusion.js onDeath, before its statuses are cleared)
export function traitDeath(g, B, own, i, x, z, lvl) {
  const fam = famOfM(own); if (!fam) return; const S = fusionState(g), e = g.en;
  if (fam === 'crystal-cave' && (S.el[i] & ELB.ice) && e.root[i] > 0) { const T = TRAIT['crystal-cave'], d = e.mhp[i] * T.share; each(g, x, z, T.r, i, j => damageEnemy(g, j, d, { noCrit: true, noChain: true, elem: ELB.ice })); }
  else if (fam === 'fungus' && (S.el[i] & ELB.poison)) { const T = TRAIT.fungus; S.zones.push({ x, z, r: T.r, t: T.t, dps: 0, el: 'poison', B: null, lvl, cloud: ['poison'] }); }
}
// every tick: Dune's sand trail and Swamp's slow, written as a share of speed on the enemies they hold (enemies.js reads e.slowK once and clears it)
export function traitTick(g, dt) {
  const e = g.en, S = g.fx3;
  if (S && S.act.length) for (const j of S.act) if (S.swp[j]) { if (e.alive[j] && (S.el[j] & ELB.poison)) { if (e.slowK[j] < TRAIT.swamp.slow) e.slowK[j] = TRAIT.swamp.slow; } else S.swp[j] = 0; }
  if (!g.field) return;
  for (const m of g.field.monsters) {
    if (!m || famOf(m.id) !== 'dune') continue; const T = TRAIT.dune, tr = m.trail || (m.trail = []);
    m.trT = (m.trT || 0) - dt; if (m.trT <= 0) { m.trT = T.drop; tr.push({ x: m.x, z: m.z, t: T.keep }); if (tr.length > T.max) tr.shift(); }
    for (let k = tr.length - 1; k >= 0; k--) { tr[k].t -= dt; if (tr[k].t <= 0) { tr.splice(k, 1); continue; } each(g, tr[k].x, tr[k].z, T.r, -1, j => { if (e.slowK[j] < T.slow) e.slowK[j] = T.slow; }); }
  }
}
// a park ring or a chest was used (field.js chooseCard): Temple Bell gives a shield pip (a Ward block)
export function traitRing(g) { if (g.field && onField(g, 'temple-bell')) g.wardHits = (g.wardHits | 0) + TRAIT['temple-bell'].pips; }
// the damage the player takes: Glacier takes a fifth off while the rider grinds
export function traitHurt(g, n) { const r = g.p.ride; return r && r.grind && onField(g, 'glacier') ? n * (1 - TRAIT.glacier.cut) : n; }
// Seed Drift: a shot fired by its summon turns a little toward the nearest enemy each tick (weapons.js updateShots reads s.drift)
export function traitShot(g, s, i) { if (s.drift && famOfM(ownerOf(g)) === 'seed-drift') s.drift[i] = 1; }
export const DRIFT = TRAIT['seed-drift'];
