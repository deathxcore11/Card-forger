// The rules of the 5 Dec items plan (src/data/items4.js): the reworked older items, the bail family, the Fusion role items, the stat converters and the
// legendaries. g.v2 holds the ids owned (a stacking item holds its count); g.x4s the run's counters. items3.js calls in at its own hooks (rate, hit, after,
// kill, event, tick); the ride (bail, bank), the park zones, the Fusion engine and the field call the rest where they happen.
import { kOf, every, everyN, CHANCE_CAP } from './copies.js';
import { ITEMS } from '../data/items.js';
import { X4 } from '../data/items4.js';
import { ELEMENTS, elemBits } from '../data/elements.js';
import { MONSTERS, FUSIONS } from '../data/cards.js';
import { FORM } from '../data/fusion.js';
import { SUMMON_TIERS, rollSummon } from '../data/summonMods.js';
import { damageEnemy, addFx } from './combat.js';
import { splash } from './weapons.js';
import { def, damageOf, gainLevel, monsterMax } from './field.js';
import { rolesOf, roleElements, mapElement } from './roles.js';
import { sin, cos } from './dmath.js';
import { applyStatus, buildOf } from './fusion.js';
import { v2Trap } from './items3.js';
import { holdK, chainJumps, steadyKeep, tf } from './tomes.js';
import { teachGust } from './teach.js';

export const has = (g, id) => !!(g.v2 && g.v2[id]);
export const count = (g, id) => (g.v2 && g.v2[id]) | 0;
export const x4 = g => g.x4s || (g.x4s = { flag: null, spiteT: 0, railT: 0, chests: 0, scar: 0, scarN: 0, ledger: 0, breathT: -1e9, phoenix: -1, lift: null, grudge: null, procN: 0,
  wisps: 0, wisping: false, shattering: false, sealT: 0, reapK: 0, walls: [], husks: [], dawn: 0, molts: [], grimoire: 0, tributed: false, splitN: 0, shieldQ: [] });
const mons = g => (g.field ? g.field.monsters : []);
const ride = g => (g.p && g.p.ride && g.p.ride.on ? g.p.ride : null);
const speedOf = g => { const r = ride(g); return r ? r.speed || 0 : 0; };
const atTop = g => speedOf(g) >= X4.top;
const BIT = Object.fromEntries(Object.keys(ELEMENTS).map(k => [ELEMENTS[k].bit, k]));
const elName = bits => { for (const b of Object.keys(BIT)) if (bits & +b) return BIT[b]; return null; };
function nearEnemy(g, x, z, r, not) { const e = g.en; let best = -1, bd = r * r; for (let j = 0; j < e.max; j++) { if (!e.alive[j] || j === not) continue; const dx = e.x[j] - x, dz = e.z[j] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = j; } } return best; }
const srcMon = g => { const id = g.srcNames && g.srcNames[g.curSrc]; if (!id) return null; for (const m of mons(g)) if (m && m.id === id) return m; for (const m of g.ghosts || []) if (m.id === id) return m; return null; };

// ---- Second Spark: a missed status or item chance rolls once more (1 - (1 - p)^2); it never repeats what already landed. At most X4.procCap second rolls a tick.
export function roll(g, p, r) {
  if (r < p) return true; if (!has(g, 'second-spark')) return false; const s = x4(g); if (s.procN >= X4.procCap) return false; s.procN++;
  return g.rc() < p;
}

// ---- a summon's attack rate (added, like Tempo)
export function x4Rate(g, m) {
  const V = g.v2, s = x4(g); let r = 0;
  if (V['rally-flag'] && s.flag && s.flag.t > 0) { const dx = m.x - s.flag.x, dz = m.z - s.flag.z; if (dx * dx + dz * dz < X4.flag.r * X4.flag.r) r += X4.flag.rate * kOf(g, 'rally-flag'); }
  if (V['spite-bell'] && s.spiteT > 0) r += X4.spite.rate * kOf(g, 'spite-bell');
  if (V['wheel-bearing']) r += X4.bearing * kOf(g, 'wheel-bearing') * Math.min(1, speedOf(g) / X4.top);
  if (V['stonewake-idol'] && (def(m.id).elements || []).includes('earth')) r += X4.stonewake.rate;
  return r;
}
// ---- a hit's damage multiplier (cls 0: a summon's hit)
export function x4Hit(g, i, el, cls) {
  const V = g.v2, s = x4(g), r = ride(g), p = g.p; let k = 1;
  if (V['tithe-bowl']) k *= 1 + X4.tithe * kOf(g, 'tithe-bowl') * s.chests;
  if (V['scar-ledger']) k *= 1 + s.scar;
  if (cls !== 0) return k;
  if (V['crown-of-cards']) k *= 1 + X4.crown.all;
  if (V['manual-pose'] && r && r.manual) k *= 1 + X4.manual * kOf(g, 'manual-pose');
  if (atTop(g)) { if (V['runners-resolve']) k *= 1 + X4.resolve * kOf(g, 'runners-resolve'); if (V['sandstorm-mantle']) k *= 1 + X4.mantle; }
  if (V['updraft-charm'] && r && !p.grounded) k *= 1 + X4.updraft * kOf(g, 'updraft-charm');
  if (V['kite-string'] && s.lift && s.lift[i] > 0) k *= 1 + X4.kite.bonus * kOf(g, 'kite-string');
  if (V['fifth-hand']) k *= 1 - X4.fifthHand;
  if (V['ledger-of-lines']) k *= 1 + s.ledger;
  if (V['grudge-knot'] && s.grudge && s.grudge.on) { const m = srcMon(g); if (m && rolesOf(m.id).includes('Answer')) { k *= 1 + X4.grudge * kOf(g, 'grudge-knot'); s.grudge.hit = m; } }
  return k;
}
// ---- after a hit landed on enemy i (crit: it was a crit)
export function x4After(g, i, d, el, cls, x, z, dead, crit) {
  const V = g.v2, s = x4(g), e = g.en;
  if (V['kite-string'] && !dead && (el & ELEMENTS.wind.bit) && !e.ace[i]) { const L = s.lift || (s.lift = new Float32Array(e.max)); L[i] = X4.kite.t; e.root[i] = Math.max(e.root[i], X4.kite.t); }
  if (V['shatter-crits'] && crit && !s.shattering && d > 0) { s.shattering = true; const y = e.y[i]; addFx(g, { type: 'ring', owner: 0, el: elName(el), x, y: y + 0.4, z, r: X4.shatter.r, dur: 0.3, color: 0xfff0d0 }); splash(g, x, y, z, X4.shatter.r, d * X4.shatter.dmg, el); s.shattering = false; }
  if (cls === 0 && s.grudge && s.grudge.hit && s.grudge.el && !dead && ELEMENTS[s.grudge.el] && srcMon(g) === s.grudge.hit) applyStatus(g, i, s.grudge.el, buildOf(s.grudge.hit.id), 1);       // Grudge Knot: the Answer creature's attack carries the element that hit you
}
// ---- enemy i has just died (cls: the source class of the killing hit)
export function x4Kill(g, i, cls) {
  const V = g.v2, s = x4(g), e = g.en, x = e.x[i], z = e.z[i];
  if (V['wisp-lantern'] && cls === 0 && !s.wisping && s.wisps < X4.wisp.cap) {       // a wisp carries the killer's first layer on; a wisp's own kill frees none
    const m = srcMon(g), j = m ? nearEnemy(g, x, z, X4.wisp.r, i) : -1;
    if (j >= 0) { s.wisps++; s.wisping = true; addFx(g, { type: 'bolt', owner: 0, el: (def(m.id).elements || [])[0] || null, x, y: e.y[i] + 1, z, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.3, seed: j + 7, w: 0.07, color: 0xd8f0ff }); damageEnemy(g, j, damageOf(m) * X4.wisp.dmg, { noChain: true, elem: elemBits(def(m.id).elements) }); s.wisping = false; g.emit('wisp', x, z, j); }
  }
  if (V['reapers-bargain'] && (g.stagesCleared | 0) > 0) { if (++s.reapK >= X4.reaper.every) { s.reapK = 0; for (const m of mons(g)) if (m) gainLevel(g, m, 1); g.event('banner', 'Reaper\'s Bargain: every summon grows a level.'); } }
  if (V['gravediggers-spade'] && g.fx3 && (g.fx3.el[i] & ELEMENTS.dark.bit) && s.husks.length < X4.spade.max) { s.husks.push({ x, z, t: X4.spade.t, tick: 0 }); g.emit('husk', x, z, s.husks.length); addFx(g, { type: 'ring', owner: 0, el: 'dark', x, y: e.y[i] + 0.2, z, r: 1.4, dur: 0.5, color: 0x8a5ac0 }); }
}
// ---- the duelist was hurt by an enemy (elem: the hit's element bits, or 0)
export function x4Hurt(g, elem) { const V = g.v2; if (V && V['grudge-knot']) { const el = elName(elem) || mapElement(g); x4(g).grudge = { on: true, el, hit: null }; } }
// one more layer on a summon's attack: a hit on its nearest enemy, as another card's attack (src) at share k
function layerShot(g, m, src, k, color) {
  const i = nearEnemy(g, m.x, m.z, 30, -1); if (i < 0) return; const e = g.en, prev = g.curSrc, els = def(src.id).elements || []; g.curSrc = g.srcIndex(m.id);
  addFx(g, { type: 'bolt', owner: 0, el: els[0] || null, x: m.x, y: m.y, z: m.z, x2: e.x[i], y2: e.y[i] + 0.9, z2: e.z[i], dur: 0.22, seed: i + 5, w: 0.09, color });
  damageEnemy(g, i, (src.dmg !== undefined ? src.dmg : damageOf(src)) * k, { noChain: true, elem: elemBits(els) }); g.curSrc = prev;
}
// a summon attacked: Grudge Knot's charge is spent by the Answer summon's attack; Twin Clasp, Living Grimoire and Tribute Altar add their layers
export function x4Attacked(g, m) {
  const V = g.v2, s = x4(g); if (s.grudge && s.grudge.hit === m) s.grudge = null; if (s.layering) return; s.layering = true;
  try {
    if (V['twin-sleeve'] && m.level >= 10 && MONSTERS[m.id] && !m.ghost) { const M = mons(g), i = M.indexOf(m), nb = (M[i - 1] && MONSTERS[M[i - 1].id] ? M[i - 1] : null) || (M[i + 1] && MONSTERS[M[i + 1].id] ? M[i + 1] : null); if (nb) layerShot(g, m, nb, X4.twinSleeve, 0xe0d0ff); }       // Twin Sleeve: an unfused tier three fires its neighbour's attack too
    if (m.grimoire > 0) { layerShot(g, m, m, m.grimoire, 0xc0a0ff); m.grimoire = 0; }       // Living Grimoire: a Spell level-up's layer, on the next attack
    if (s.tribute && !m.ghost) layerShot(g, m, s.tribute, X4.tribute, 0xffe0a0);       // Tribute Altar: the given-up summon's attack, on every other summon
  } finally { s.layering = false; }
}
// Tribute Altar: a level 10 summon given up at the Altar of Tribute (once a run) lends its first attack to every other summon
export function x4Tribute(g, m) {
  if (!has(g, 'tribute-altar') || !m || m.level < 10) return; const s = x4(g); if (s.tributed) return; s.tributed = true;
  s.tribute = { id: m.id, dmg: damageOf(m) }; g.event('banner', 'Tribute Altar: every summon carries ' + def(m.id).name + '\'s attack.'); g.emit('tributealtar', m.x, m.z, 0);
}
// Shell Fragment: a gust pushes every enemy within 5 m back 3 m and hits it for 4
export function X4_GUST(g) {
  const p = g.p, e = g.en, S = X4.shell, prev = g.curSrc; g.curSrc = g.srcIndex('shell-fragment');
  const caught = []; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z, d2 = dx * dx + dz * dz; if (d2 < S.r * S.r && d2 > 1e-6) { const d = Math.sqrt(d2); if (!e.ace[i]) { e.x[i] += dx / d * S.push; e.z[i] += dz / d * S.push; } damageEnemy(g, i, S.dmg * kOf(g, 'shell-fragment'), { noChain: true, noCrit: true, elem: ELEMENTS.wind.bit }); caught.push(i); } }
  g.curSrc = prev; teachGust(g, caught.length); if (caught.length && has(g, 'trap-spring')) v2Trap(g, caught);       /* Gust Spring: the gust that took Gust Ward's place */ addFx(g, { type: 'ring', owner: 2, el: 'wind', x: p.x, y: p.y + 0.3, z: p.z, r: S.r, dur: 0.35, color: 0xe0f0e0 }); g.emit('gust', p.x, p.z, S.r);
}
// ---- a chest was opened (a Card Chest, a Sealed Chest or a park chest)
export function x4Chest(g) { if (has(g, 'tithe-bowl')) x4(g).chests++; }
// ---- a trick landed clean (Rally Flag drops its flag where you land)
export function x4Land(g) { if (has(g, 'rally-flag')) { const p = g.p; x4(g).flag = { x: p.x, z: p.z, t: X4.flag.t }; addFx(g, { type: 'ring', owner: 2, x: p.x, y: p.y + 0.2, z: p.z, r: X4.flag.r, dur: 0.5, color: 0xe0b765 }); g.emit('rallyflag', p.x, p.z, 0); } }

// ---- the ride: a combo banked (v: its points, n: how many tricks it held). Returns the Flow fill multiplier.
export function x4Bank(g, v, n) {
  const V = g.v2; if (!V) return 1; const s = x4(g); let fill = 1;
  if (V['ledger-of-lines']) { const add = X4.ledger.add * v / X4.ledger.per; s.ledger += s.ledger >= X4.ledger.soft ? add * 0.5 : add; }
  if (V['lone-wolf'] && nearEnemy(g, g.p.x, g.p.z, X4.loneR, -1) < 0) fill *= 1 + X4.lone * kOf(g, 'lone-wolf');
  if (V['overture-reed'] && n > 0 && g.fx3) g.fx3.trickMeter = (g.fx3.trickMeter || 0) + n * X4.overture.trick * (V['echo-chamber'] ? X4.echoChamber.meter : 1);
  if (v > 0) x4Land(g);
  return fill;
}
// the highest Flow step a run may reach (Phoenix Board holds it at x4)
export const flowTop = g => (has(g, 'phoenix-board') ? X4.phoenixCap : 5);
// ---- the ride: Phoenix Board catches the first bail of a stage (not a net: that is a knock-off, not a bail of the rider's own). True when it caught this one.
export function phoenix(g, why) {
  if (!has(g, 'phoenix-board') || why === 'netted') return false; const s = x4(g), stage = g.stagesCleared | 0; if (s.phoenix === stage) return false;
  s.phoenix = stage; g.event('banner', 'Phoenix Board catches the bail.'); g.emit('phoenix', g.p.x, g.p.z, 0); return true;
}
// ---- the ride: a bail. Returns { keep: points to bank, steps: Flow steps to drop, flowKeep: share of the new step's Flow meter kept (Steady, CARD-13) }
export const STEADY_CAP = 0.75;       // Soft Wheels and the Steady tome together never keep more than three quarters of the combo
export function x4Bail(g, r, why, pts) {
  const V = g.v2, st = steadyKeep(g); tf(g, 'tfBails'); const flowKeep = Math.min(STEADY_CAP, st); if (!V) return { keep: st > 0 ? Math.round(pts * flowKeep) : 0, steps: 1, flowKeep }; const s = x4(g);
  let steps = 1, keep = 0;
  { const share = (V['soft-wheels'] ? Math.min(X4.softWheelsMax, X4.softWheels * count(g, 'soft-wheels')) : 0) + st; if (share > 0) keep = Math.round(pts * Math.min(STEADY_CAP, share)); }       // Soft Wheels and Steady
  if (V['scar-ledger']) { s.scarN++; s.scar += s.scar >= X4.scar.past ? X4.scar.after : X4.scar.add; steps = 2; }
  if (V['catch-breath'] && g.t - s.breathT >= every(g, 'catch-breath', X4.catchBreath)) { s.breathT = g.t; steps = 0; g.event('banner', 'Catch Breath holds your Flow.'); }
  if (V['spite-bell']) { for (const m of mons(g)) if (m) m.cd = 0; s.spiteT = X4.spite.t; g.emit('spitebell', g.p.x, g.p.z, 0); }
  if (V['ledger-of-lines']) s.ledger = Math.max(0, s.ledger - X4.ledger.bail);
  return { keep, steps, flowKeep };       // CARD-13: Steady (not Soft Wheels) also keeps that share of the Flow meter of the step the bail leaves
}
// ---- the park zones: a boon zone's fill from banked points, and what a bail leaves of it
export const zoneFill = g => 1 + X4.sealChalk * Math.min(X4.sealChalkMax, count(g, 'seal-chalk'));
export const zoneBailKeep = g => Math.min(CHANCE_CAP, X4.sealWax * kOf(g, 'seal-wax'));
export const fullMoon = g => has(g, 'full-moon-seal');

// ---- the Fusion engine
export const crownFirst = (g, k) => (k === 0 && has(g, 'crown-of-cards') ? 1 + X4.crown.first : 1);
export const extraScale = g => (has(g, 'echo-chamber') ? X4.echoChamber.echo : null);
export const reactTimes = (g, i) => (has(g, 'anchor-chain') && g.en.root[i] > 0 ? 2 : 1);
export const godAt = (g, n) => (has(g, 'eclipse-crown') ? n >= 3 : n >= 4);
export const godDur = (g, d) => (has(g, 'eclipse-crown') ? X4.eclipseDur : d);
export const meterKill = g => (has(g, 'echo-chamber') ? X4.echoChamber.meter : 1) * (has(g, 'overture-reed') ? X4.overture.kills : 1);
export const mutationOdds = (g, M) => (has(g, 'gods-thumbprint') ? { prism: X4.thumb.prism, twin: X4.thumb.prism + X4.thumb.twin } : M);
// Rot Bloom: a poison hit may set off every stack at once (bosses and elites at half); returns the burst
export function rotBloom(g, i, stacks, perStack) { if (!has(g, 'rot-bloom') || stacks <= 0 || !roll(g, X4.rot.chance, g.rc())) return 0; const d = stacks * perStack * (g.en.ace[i] ? X4.rot.boss : 1); g.emit('rotbloom', g.en.x[i], g.en.z[i], stacks); return d; }

// ---- the duelist's Wards and hurts
export const wardResistAdd = g => Math.min(CHANCE_CAP, X4.emberWard.resist * kOf(g, 'ember-ward'));       // on top of the Ward role's cut (src/sim/roles.js wardResist)
export const emberWardMul = g => (has(g, 'ember-ward') ? 1 + (X4.emberWard.mul - 1) * kOf(g, 'ember-ward') : 1);
export const spikedThorns = g => X4.spiked * kOf(g, 'spiked-ward') * (g.wardHits | 0);
export const spikedElems = g => (has(g, 'spiked-ward') ? elemBits(roleElements(g, 'Ward')) : 0);
// Spiked Ward: a Ward blocks a hit, and thorns hit back round you for 10 a Ward held, with the Ward creatures' elements
export function x4Spikes(g, held) {
  if (!has(g, 'spiked-ward') || held <= 0) return; const p = g.p, e = g.en, n = X4.spiked * kOf(g, 'spiked-ward') * held, el = spikedElems(g), prev = g.curSrc; g.curSrc = g.srcIndex('spiked-ward');
  for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z; if (dx * dx + dz * dz < 3.5 * 3.5) damageEnemy(g, i, n, { elem: el, noChain: true, noCrit: true }); }
  g.curSrc = prev; addFx(g, { type: 'ring', owner: 2, el: elName(el), x: p.x, y: p.y + 0.3, z: p.z, r: 3.5, dur: 0.3, color: 0xd0c0a0 }); g.emit('spikes', p.x, p.z, n);
}
export function giveWard(g, why) { g.wardHits = Math.min(X4.wardMax, (g.wardHits | 0) + 1); g.emit('ward', 0, 0, 1, why || null); }
// a Mend pulse went out (Field Dressing)
export function x4Mend(g) { if (!has(g, 'field-dressing')) return; const p = g.p; if (p.netT > 0) p.netT = 0; else if (p.heldT > 0) p.heldT = 0; giveWard(g, 'field-dressing'); }       // a net's slow first, else a hold
// LP spent (Blood Ink, a Toll, Blood Purse): Blood Ledger pays it back as a shield, Ouroboros Band sets off the "when hurt" effects
export function spendLp(g, n) {
  if (n <= 0) return; const V = g.v2, s = x4(g);
  if (V && V['blood-ledger']) s.shieldQ.push({ t: g.t + every(g, 'blood-ledger', X4.bloodLedger), n });
  if (V && V['ouroboros-band'] && !s.ouro && g.hurtEffects && g.t - (s.ouroT === undefined ? -1e9 : s.ouroT) >= X4.ouroCd) { s.ouro = true; s.ouroT = g.t; try { g.hurtEffects(); } finally { s.ouro = false; } }       // at most once a second (Blood Ink spends a point an attack)
}
// every heal of the duelist goes through here: Ouroboros Band halves it, Dawn Lens takes 30% from a Light heal and keeps what overflowed full LP. Returns what was healed.
export function healP(g, want, light) {
  const p = g.p; if (!p || !(want > 0)) return 0; const n = g.v2 ? want * healMul(g, light) : want, h0 = p.hp; p.hp = Math.min(p.maxHp, p.hp + n); const got = p.hp - h0;       // (the clamp as every heal site had it)
  if (g.v2 && n > got) overheal(g, n - Math.max(0, got)); return got;
}
export const healMul = (g, light) => (has(g, 'ouroboros-band') ? X4.ouroboros : 1) * (light && has(g, 'dawn-lens') ? X4.dawn.heal : 1);
// Dawn Lens: healing the duelist could not use charges the lens
export function overheal(g, n) { if (!has(g, 'dawn-lens') || n <= 0) return; const s = x4(g); s.dawn += n; if (s.dawn < X4.dawn.full) return; s.dawn = 0; const e = g.en; let fired = 0;
  for (const m of mons(g)) { if (!m || !(def(m.id).elements || []).includes('light')) continue; const j = nearEnemy(g, m.x, m.z, 30, -1); if (j < 0) continue; fired++; addFx(g, { type: 'bolt', owner: 0, el: 'light', x: m.x, y: m.y, z: m.z, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.3, seed: j + 3, w: 0.16, color: 0xfff0b0 }); damageEnemy(g, j, damageOf(m) * 2, { elem: ELEMENTS.light.bit, noChain: true }); }
  if (fired) g.event('banner', 'Dawn Lens makes every Light summon fire.'); }

// ---- the field: what the items change on the zones (runs after every recompute, from v2Build)
export function x4Build(g) {
  const V = g.v2, f = g.field; if (!V || !f || !f.monsters) return; const s = x4(g), want = zonesAdd(g), had = s.zonesAdded | 0;
  for (let k = had; k < want; k++) { f.monsters.push(null); if (f.bonusM) f.bonusM.push(0); if (V['twin-leash'] && !(s.leash >= 0) && (k === want - 1 || !V['fifth-hand'])) s.leash = f.monsters.length - 1; }       // Fifth Hand, Twin Leash: a zone more
  if (want > had) { s.zonesAdded = want; if (f.monsters.length >= 2 && f.noFusion && f.fusionSys) f.noFusion = false; g.event('banner', 'A Summon slot opens.'); }
  if (V['colossus-collar'] && !s.colossus) { let best = null; for (const m of f.monsters) if (m && (!best || damageOf(m) > damageOf(best))) best = m;       // Colossus Collar: the strongest summon becomes the Giant, once
    if (best) { s.colossus = best.id; best.colossus = FORM.Giant.mult; g.event('banner', 'Colossus Collar: ' + def(best.id).name + ' takes the Giant form.'); g.emit('colossus', best.x, best.z, 0); } }
}
export const colossusCd = m => (m && m.colossus ? FORM.Giant.cd : 1);
export const offerExtra = g => (has(g, 'twin-forge') ? 1 : 0);
export const stepsPerLevel = g => (has(g, 'twin-forge') ? 2 : 1);
export const keepAllMods = g => has(g, 'chimera-heart');
export const zonesAdd = g => (has(g, 'fifth-hand') ? 1 : 0) + (has(g, 'twin-leash') ? 1 : 0);
export const eggWarm = (g, m) => (has(g, 'egg-warmer') && m.level < X4.eggWarmer.below ? 1 + X4.eggWarmer.xp * kOf(g, 'egg-warmer') : 1);
export const chainAdd = g => Math.round(X4.spareSleeve * kOf(g, 'spare-sleeve')) + chainJumps(g);       // Spare Link, and the Chain tome's jump every 3 steps
export const lungeMul = g => (has(g, 'lunge-spur') ? X4.lungeSpur : 1);
export const splitShot = g => has(g, 'split-sigil');
// a level changed on summon m (Molting Stone, Mentor's Collar)
export function x4Tier(g, m, from, to) {
  const V = g.v2, tier = L => (L >= 10 ? 3 : L >= 5 ? 2 : 1);
  if (V['molting-stone'] && tier(to) === 3 && tier(from) < 3 && !m.ghost) { const gh = { id: m.id, level: m.level, cd: 0.4, ang: 0, x: m.x, y: m.y, z: m.z, px: m.x, py: m.y, pz: m.z, ghost: X4.molting * kOf(g, 'molting-stone'), rar: m.rar, rm: Object.assign({}, m.rm), slot4: m.slot4 }; (g.ghosts || (g.ghosts = [])).push(gh); g.event('banner', def(m.id).name + ' sheds a copy of itself.'); g.emit('molt', m.x, m.z, 0); }       // Molting Stone: a copy at its level, for 20 s
  if (V['mentors-collar'] && tier(to) === 3 && to > from && !x4(g).mentoring) { let low = null; for (const q of mons(g)) if (q && q !== m && q.level < monsterMax(q.id) && (!low || q.level < low.level)) low = q; if (low) { x4(g).mentoring = true; gainLevel(g, low, X4.mentor * kOf(g, 'mentors-collar')); x4(g).mentoring = false; } }
}
// a Spell levelled up (Living Grimoire, Split Deck). Returns how many more times it is taken.
export function x4Spell(g) {
  const V = g.v2; if (!V) return 0; const s = x4(g); let again = 0;
  if (V['living-grimoire']) for (const m of mons(g)) if (m && m.level >= 10) m.grimoire = X4.grimoire;
  if (V['split-deck'] && ++s.splitN >= everyN(g, 'split-deck', X4.splitDeck)) { s.splitN = 0; again = 1; g.event('banner', 'Split Deck takes the Sleeve twice.'); }
  return again;
}
// a stage began (Wildcard Crown re-rolls every summon's modifiers a rarity higher)
export function x4Stage(g) {
  if (!has(g, 'wildcard-crown')) return; let n = 0;
  for (const m of mons(g)) { if (!m) continue; const up = SUMMON_TIERS[Math.min(SUMMON_TIERS.length - 1, SUMMON_TIERS.indexOf(m.rar || 'common') + 1)], r = rollSummon(g.rl, g.mods.luck, (MONSTERS[m.id] || {}).job, null, null, up); m.rar = up; m.rm = r.mods; n++; }
  if (n) { g.event('banner', 'Wildcard Crown re-rolls every summon, a rarity higher.'); g.emit('wildcard', g.p.x, g.p.z, n); }
}
export const hordeMul = g => (has(g, 'reapers-bargain') ? 1 + X4.reaper.denser : 1);
// a wall Stonewake Idol raised stops an enemy bolt
export function wallStops(g, x, z) { const s = g.x4s; if (!s || !s.walls.length) return false; for (const w of s.walls) { const dx = x - w.x, dz = z - w.z; if (dx * dx + dz * dz < X4.stonewake.r * X4.stonewake.r) return true; } return false; }
export function x4Root(g, i, el) { if (el === 'earth' && has(g, 'stonewake-idol')) { const s = x4(g); if (s.walls.length < 6 && !s.walls.some(w => (w.x - g.en.x[i]) ** 2 + (w.z - g.en.z[i]) ** 2 < 9)) { s.walls.push({ x: g.en.x[i], z: g.en.z[i], t: X4.stonewake.wall }); g.emit('stonewall', g.en.x[i], g.en.z[i], 0); } } }
// Pit Seal: is this creature a Hold creature
const isHold = m => rolesOf(m.id).includes('Hold');

// ---- every tick
export function x4Tick(g, dt) {
  const V = g.v2; if (!V) return; const s = x4(g), p = g.p, e = g.en, r = ride(g); s.procN = 0; s.wisps = 0;
  if (s.flag && s.flag.t > 0) s.flag.t -= dt; if (s.spiteT > 0) s.spiteT -= dt;
  if (s.lift) for (let i = 0; i < e.max; i++) if (s.lift[i] > 0) s.lift[i] -= dt;
  if (V['rail-ward']) { if (r && r.grind) { s.railT += dt; const rw = every(g, 'rail-ward', X4.railWard); if (s.railT >= rw) { s.railT -= rw; giveWard(g, 'rail-ward'); g.event('banner', 'Rail Ward gives you a Ward.'); } } }
  if (V['sandstorm-mantle'] && atTop(g)) for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z; if (dx * dx + dz * dz < X4.mantleR * X4.mantleR) e.slow[i] = Math.max(e.slow[i], X4.mantleSlow * holdK(g)); }
  if (V['pit-seal']) { s.sealT -= dt; if (s.sealT <= 0) for (const m of mons(g)) { if (!m || !isHold(m)) continue; const near = []; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - m.x, dz = e.z[i] - m.z; if (dx * dx + dz * dz < X4.pitSeal.r * X4.pitSeal.r) near.push(i); }
    if (near.length >= X4.pitSeal.crowd) { s.sealT = every(g, 'pit-seal', X4.pitSeal.every); const prev = g.curSrc; g.curSrc = g.srcIndex('pit-seal'); addFx(g, { type: 'ring', owner: 0, el: 'earth', x: m.x, y: p.y + 0.2, z: m.z, r: X4.pitSeal.r, dur: 0.6, color: 0xe0b765 }); for (const i of near) { e.root[i] = Math.max(e.root[i], X4.pitSeal.root * holdK(g)); tf(g, 'tfRoots'); damageEnemy(g, i, X4.pitSeal.dmg, { noChain: true }); } g.curSrc = prev; g.emit('pitseal', m.x, m.z, near.length); if (has(g, 'trap-spring')) v2Trap(g, near); break; }       /* Hold lengthens the root; Spell Spring: the seal that took Pit of Seals' place */ } }
  for (let k = s.walls.length - 1; k >= 0; k--) if ((s.walls[k].t -= dt) <= 0) s.walls.splice(k, 1);
  for (let k = s.shieldQ.length - 1; k >= 0; k--) if (g.t >= s.shieldQ[k].t) { p.shield = Math.min(p.maxHp, (p.shield || 0) + s.shieldQ[k].n); s.shieldQ.splice(k, 1); }
  if (s.husks.length) { let best = null; for (const m of mons(g)) if (m && (!best || damageOf(m) > damageOf(best))) best = m; const prev = g.curSrc; g.curSrc = g.srcIndex('gravediggers-spade');
    for (let k = s.husks.length - 1; k >= 0; k--) { const h = s.husks[k]; h.t -= dt; h.tick -= dt; const j = nearEnemy(g, h.x, h.z, 12, -1); if (j >= 0) { const dx = e.x[j] - h.x, dz = e.z[j] - h.z, d = Math.sqrt(dx * dx + dz * dz) || 1; if (d > X4.spade.r) { h.x += dx / d * 6 * dt; h.z += dz / d * 6 * dt; } else if (h.tick <= 0) { h.tick = 1; damageEnemy(g, j, (best ? damageOf(best) : 4) * X4.spade.dps, { elem: ELEMENTS.dark.bit, noChain: true }); } } if (h.t <= 0) s.husks.splice(k, 1); }
    g.curSrc = prev; }
  if (g.ghosts) for (let k = g.ghosts.length - 1; k >= 0; k--) { const gh = g.ghosts[k]; if ((gh.ghost -= dt) <= 0) { g.ghosts.splice(k, 1); continue; }       // a molted copy flies beside the duelist and attacks as its card does
    const a = g.t * 1.3 + k * 2.1; gh.px = gh.x; gh.py = gh.y; gh.pz = gh.z; gh.x += (p.x + sin(a) * 3 - gh.x) * Math.min(1, dt * 4); gh.z += (p.z + cos(a) * 3 - gh.z) * Math.min(1, dt * 4); gh.y = p.y + 1.6;
    if ((gh.cd -= dt) <= 0) { const D = def(gh.id); gh.cd = (D.attack && D.attack.cd) || 1; layerShot(g, gh, gh, 1, 0xd8f0ff); } }
  void sin; void cos; void MONSTERS; void FUSIONS; void ITEMS;
}
