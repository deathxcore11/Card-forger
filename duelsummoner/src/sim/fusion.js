// The fusion rule v3 in the sim (numbers in src/data/fusion.js). A Fusion's attack is a chain of layers: layer 1 is the Line's own attack, fired by the summon;
// each later layer fires from the enemies the layer before it hit, a moment later, at a share of its own damage, and puts its own element on what it hits.
// Two elements on one enemy react, within limits: one reaction per enemy a second, a few a second for the whole build, only the strongest ground zone hurts.
// Kills fill the show-stopper meter; when it is full, a build with a Fusion fires one big move for each element it carries, back to back.
// Basic monsters keep their own attacks (src/sim/monsters.js); this file runs only for Fusions and only while g.fusionRule is 3.
import { kOf, every, everyN, CHANCE_CAP } from './copies.js';
import { smashProps } from './smash.js';
import { solidAt } from './colliders.js';
import { FUSION as F, kitOf, REACT_KIND, RX12, RX_BEAT2, STOPPERS, reactionOf, FORMS, FORM, LINK, DIRECTIONAL, hashKey, pickLink, LAB_KEY, joinOf, JOINS } from '../data/fusion.js';
import { FUSIONS, MONSTERS, MARKS } from '../data/cards.js';
import { ELEMENTS, elemBits } from '../data/elements.js';
import { KIND_LIST } from '../data/enemies.js';
import { CFG } from '../data/config.js';
import { damageEnemy, addFx, dropPickup, PICK_XP, chainFrom } from './combat.js';
import { damageOf, def } from './field.js';
import { fireShot, fireLob, fireHoming, KIND_FIRE } from './weapons.js';
import { monsterMul } from './ledger.js';
import { powerOf } from '../data/summonMods.js';
import { heightAt, moveXZ } from './terrain.js';
import { takeBuf, freeBuf } from './scratch.js';
import { sin, cos, atan2 } from './dmath.js';
import { purse } from './econ.js';
import { LINE_RANKS } from '../data/boonlines.js';
import { crownFirst, extraScale, reactTimes, godAt, godDur, meterKill, mutationOdds, rotBloom, x4Root, healP, lungeMul, roll } from './items4.js';
import { lingerK, holdK, spreadChance, echoK, overtureK, tf, tfBest } from './tomes.js';
import { moveKit, MV, TW, CC } from '../data/moves.js';
import { BEAT } from './beat.js';
import { teachMark, teachPush, teachReaction, teachPoison } from './teach.js';
import { kitTaunt } from './kits.js';
import { traitDmg, traitCastStart, traitCastEnd, traitHit, traitStatusLen, traitVenomCap, traitPoisoned, traitDeath, traitTick, traitApplied, ownerOf, traitDrift } from './traits.js';

const ELS = ['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark'], EI = Object.fromEntries(ELS.map((e, i) => [e, i]));
const COL = { fire: 0xf08040, ice: 0x8fd8f0, lightning: 0xffe060, poison: 0x8ad048, wind: 0xbfeee0, earth: 0xc09050, light: 0xfff0b0, dark: 0x8a5ac0 };
const bit = el => (ELEMENTS[el] ? ELEMENTS[el].bit : 0), cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';

// ---- builds: the chain of layers, by the rule ----
// parents: the two parent builds (the first is the Line), or none for a basic. Layers past the rank's cap fold into the last layer as echoes (FUS-16); elements carried are at most four.
export function makeBuild(id, rank, parents, capAdd) {
  let chain; const key = LAB_KEY[id] || id, forms = [], cap0 = F.layerCap[rank], capN = cap0 + (capAdd || 0);
  if (parents) { chain = parents[0].chain.slice(); const over = [];
    for (const l of parents[1].chain) { if (chain.length < capN) chain.push({ ...l, link: joinOf(chain[chain.length - 1], l) || pickLink(chain[chain.length - 1].d, key + chain.length), extra: chain.length >= cap0 || undefined }); else over.push(l); }       // Graftwright's Needle: a layer past the rank's cap is kept, marked extra (it hits at 30%)       // each graft's layer gets its link from the carrier before it
    // FUS-16: nothing is dropped. A layer past the cap, and the echoes a parent already carried, become echoes on the last layer: they add its element and riders
    const echoes = []; for (const p of parents) for (const l of p.chain) for (const ec of l.echoes || []) echoes.push(ec);
    for (const l of over) echoes.push({ el: l.el, riders: (l.q && l.q.riders) || [], tw: l.tw ? [l.tw] : [] });
    const last = chain.length - 1; chain[last] = { ...chain[last] }; delete chain[last].echoes; if (echoes.length) chain[last].echoes = echoes;
    for (const f of parents[0].forms) forms.push(f);
    if (parents[0].rank >= 1 && parents[1].rank >= 1) { const f = FORMS[hashKey(key) % FORMS.length]; if (!forms.includes(f) && forms.length < 2) forms.push(f); }       // a fusion of two fusions takes a form
    for (const f of parents[1].forms) if (!forms.includes(f) && forms.length < 2) forms.push(f); }
  else { const K = moveKit(id, kitOf(id) || { d: 'bite', dmg: 2, cd: 1, el: 'earth' }, !!(MONSTERS[id] && MONSTERS[id].joins)), q = K.q; chain = [{ d: K.d, mv: K.mv, nm: K.nm, tw: K.tw, sig: K.sig, q, el: q.el }]; }       // its move (src/data/moves.js): the engine's delivery, what the body acts out, its word in a name
  const els = []; for (const p of parents || [{ els: [chain[0].el] }]) for (const e of p.els) if (!els.includes(e) && els.length < 4) els.push(e);
  for (const ec of chain[chain.length - 1].echoes || []) if (!els.includes(ec.el) && els.length < 4) els.push(ec.el);
  const riders = []; for (const p of parents || [{ riders: chain[0].q.riders || [] }]) for (const r of p.riders || []) if (!riders.includes(r) && riders.length < 5) riders.push(r);       // the riders: the Line's, then the graft's, at most five (lab atkOf)
  for (const ec of chain[chain.length - 1].echoes || []) for (const r of ec.riders) if (!riders.includes(r) && riders.length < 5) riders.push(r);
  const tw = []; for (const p of parents || [{ tw: chain[0].tw ? [chain[0].tw] : [] }]) for (const t of p.tw || []) if (!tw.includes(t)) tw.push(t);       // the remade attacks' twists: every base summon's in it (both carry into a Fusion)
  for (const ec of chain[chain.length - 1].echoes || []) for (const t of ec.tw || []) if (!tw.includes(t)) tw.push(t);
  const A = parents ? parents[0] : null; let mult = F.rankMul[rank] * F.gameTier[rank], cd = A ? A.cd : chain[0].q.cd, size = 1;
  if (forms.includes('Giant')) { mult *= FORM.Giant.mult; size = FORM.Giant.size; if (!A.forms.includes('Giant')) cd *= FORM.Giant.cd; }       // one huge slow version
  if (forms.includes('Spiral')) { mult *= FORM.Spiral.mult; if (!A.forms.includes('Spiral')) cd *= FORM.Spiral.cd; }       // a constant turning stream
  return { id, rank, chain, els, riders, tw, T: Object.fromEntries(tw.map(t => [t, 1])), extra: extraOf(chain, els), forms, mult, cd, size, order: els.slice(), loop: rank >= 3, key: rank >= 4 || (rank >= 1 && els.length === 1 && chain.every(l => l.sig)) ? els[0] : null, twin: false, mut: null, name: nameOf(chain, els, forms) };
}
// the elements a build carries that none of its layers fire: layer 1's hits put them on too (lab atkOf r.extra)
const extraOf = (chain, els) => els.filter(e => !chain.some(l => l.el === e));
// ---- the mutation roll (lab fusion.js fuse): 80% standard, 15% Twin-Core, 5% Prismatic, from the run's seeded dice ----
// Rolled once per Fusion per run, when it is first made (src/sim/field.js doFusion), from the run's own fusion stream (src/sim/rng.js), so no other stream moves.
// Prismatic adds an element the build lacks (past the cap of three) and a secret rider. The draws are the lab's: one for the kind, then the element, then the rider.
const MUT_ELS = ['fire', 'ice', 'lightning', 'poison', 'wind', 'earth', 'light', 'dark'];       // the lab's order (FX_ELS), so a draw picks the same element
export function rollMutation(rng, els, M0) {
  const M = M0 || F.mutation, m = rng(); if (m < M.prism) { const el = MUT_ELS.filter(x => !els.includes(x)), rd = F.secretRiders; return { k: 'prism', el: el[(rng() * el.length) | 0], rider: rd[(rng() * rd.length) | 0] }; }
  return m < M.twin ? { k: 'twin' } : null;
}
// the run's roll for a Fusion: rolled on first ask and kept in g.fxMut (only the any-pair Fusions: the lab's named pairs and the Elder Secrets never roll)
export function mutationFor(g, id) {
  const D = FUSIONS[id]; if (!D || !D.from || !D.any || D.elder) return null;
  const T = g.fxMut || (g.fxMut = {}); if (!(id in T)) T[id] = rollMutation(g.rfx || g.rc, buildOf(id).els, g.v2 ? mutationOdds(g, F.mutation) : F.mutation);       // God's Thumbprint: 50, 30, 20
  return T[id];
}
// a build with its mutation on it
export function mutated(B, m) {
  if (!m) return B; const r = Object.assign({}, B, { mut: m.k, els: B.els.slice(), riders: B.riders.slice() });
  if (m.k === 'twin') r.twin = true; else { if (m.el && !r.els.includes(m.el)) r.els.push(m.el); if (m.rider && !r.riders.includes(m.rider)) r.riders.push(m.rider); }
  r.order = r.els.slice(); r.extra = extraOf(r.chain, r.els); r.name = nameOf(r.chain, r.els, r.forms); return r;
}
// the attack's name from its chain: its forms, the reaction its first two elements make (or its element), then the later layers last to first, then the Line's own
export function nameOf(chain, els, forms) { const rx = els.length > 1 ? reactionOf(els[0], els[1]) : null; return (forms || []).concat([rx || cap(els[0])], chain.slice(1).reverse().map(l => l.nm), [chain[0].nm]).join(' '); }
const BUILDS = {}, NEEDLE = {};
// Graftwright's Needle: the same Fusion with one more layer than its rank allows (its parents keep their own chains)
export function needleOf(id) { if (NEEDLE[id]) return NEEDLE[id]; const D = FUSIONS[id]; return NEEDLE[id] = D && D.from ? makeBuild(id, D.rank || 1, D.from.map(buildOf), 1) : buildOf(id); }
const MUTS = {};
// FUS-20: an Epic's keystone is its Line's element (B.key); a pure pair of remade summons (one element through every layer) has it from Fusion rank (the remade attacks, 11 Dec); a build also holds the keystone of every element whose boon line the run took to its capstone, if the build carries that element (B.keyx)
const keyOf = (B, el) => B.key === el || (!!B.keyx && B.keyx.includes(el));
const KEYX = new WeakMap();
export function buildFor(g, id) {
  const B0 = g.v2 && g.v2['graftwrights-needle'] ? needleOf(id) : buildOf(id), m = g.fxMut && g.fxMut[id]; let B = B0;
  if (m) { const k = (B0 === NEEDLE[id] ? 'n|' : '|') + id + '|' + m.k + '|' + (m.el || '') + '|' + (m.rider || ''); B = MUTS[k] || (MUTS[k] = mutated(B0, m)); }
  const held = {}; for (const b of g.blessings || []) held[b] = (held[b] | 0) + 1;
  const got = B.els.filter(el => B.key !== el && (held[el] | 0) > LINE_RANKS); if (!got.length) return B;
  let T = KEYX.get(B); if (!T) KEYX.set(B, T = {}); const k = got.join(); return T[k] || (T[k] = Object.assign({}, B, { keyx: got }));
}
// the move a summon's body acts out (the motion library's DSMotion.moveOf hook): its Line's first move; null for anything that is not a summon
export const moveOfSummon = id => (MONSTERS[id] || FUSIONS[id] ? buildOf(id).chain[0].mv : null);
export function buildOf(id) {
  if (BUILDS[id]) return BUILDS[id];
  const D = FUSIONS[id]; return BUILDS[id] = D && D.from ? makeBuild(id, D.rank || 1, D.from.map(buildOf)) : makeBuild(id, 0, null);
}

// ---- state, per game ----
export function fusionState(g) {
  if (g.fx3) return g.fx3;
  const n = g.en.max;
  g.fx3 = { casts: [], ci: 0, q: [], zones: [], bank: F.reactPerSec, loopCd: 0, meter: 0, kills0: g.kills | 0, elites0: g.elitesKilled | 0, reactions: 0, reactBy: {}, stoppers: 0, stopperNames: [], tick: 0, zoneT: 0, fling: 0, totems: [], pulses: 0,
    on: new Uint8Array(n), act: [], el: new Uint8Array(n), elT: new Float32Array(n * 8), rc: new Float32Array(n), venom: new Uint8Array(n), venomAcc: new Float32Array(n), chill: new Uint8Array(n), flask: new Uint8Array(n), shard: 8, kvx: new Float32Array(n), kvz: new Float32Array(n), zn: new Int32Array(n), maxLayer: 0,
    fs: new Uint8Array(n), swp: new Uint8Array(n), pushT: new Float32Array(n), erT: new Float32Array(n), levT: new Float32Array(n), shred: new Float32Array(n), lnkG: new Int32Array(n), lnkT: new Float32Array(n), lnkN: 0, helpers: [], traps: [], walls: [], gild: new Float32Array(n), ghost: new Uint8Array(n), blight: new Uint8Array(n), og: new Float32Array(n) }, installTwistHooks(g);       // the twists' state: shred and link timers, helpers, traps, walls
  return g.fx3;
}
const track = (S, i) => { if (!S.on[i]) { S.on[i] = 1; S.act.push(i); } };
function clear(S, i) { S.erT[i] = 0; S.pushT[i] = 0; S.levT[i] = 0; S.fs[i] = 0; S.swp[i] = 0; S.gild[i] = 0; S.ghost[i] = 0; S.blight[i] = 0; S.og[i] = 0; S.shred[i] = 0; S.lnkT[i] = 0; S.flask[i] = 0; S.on[i] = 0; S.el[i] = 0; S.rc[i] = 0; S.venom[i] = 0; S.venomAcc[i] = 0; S.chill[i] = 0; S.kvx[i] = 0; S.kvz[i] = 0; for (let k = 0; k < 8; k++) S.elT[i * 8 + k] = 0; }
// a knock: a velocity on the enemy that falls off, never a jump to a new spot
export function knock(g, i, dx, dz, speed) { const S = fusionState(g), l = Math.sqrt(dx * dx + dz * dz) || 1; if (g.en.ace[i]) speed *= 0.4; teachPush(g, !(S.pushT[i] > 0)); S.pushT[i] = 0.8; if (g.v2 && g.v2['long-lever']) { speed *= 1 + 0.4 * kOf(g, 'long-lever'); S.levT[i] = 2; } S.kvx[i] += dx / l * speed; S.kvz[i] += dz / l * speed; track(S, i); }       // Long Lever: 40% further, and pushed enemies take 10% more for 2 s (items3.js); pushT: Rebound Coil's window

// every enemy within r of (x, z), skip excepted
export function each(g, x, z, r, skip, fn) { const e = g.en, buf = takeBuf(), c = g.grid.query(x, z, r, buf); for (let k = 0; k < c; k++) { const j = buf[k]; if (j === skip || !e.alive[j]) continue; const dx = e.x[j] - x, dz = e.z[j] - z; if (dx * dx + dz * dz < r * r) fn(j, dx, dz); } freeBuf(); }
function nearestTo(g, x, z, r, skip, B) { const e = g.en, el = B && B.riders && B.riders.includes('elite'); let best = -1, bd = r * r; each(g, x, z, r, skip, (j, dx, dz) => { if (e.cc && e.cc[j] === 6) return; const d = dx * dx + dz * dz - (e.mark[j] > 0 ? 9 : 0) - (el && e.ace[j] ? 1e6 : 0); if (d < bd) { bd = d; best = j; } }); return best; }       // B with the elite rider: an Ace in range is aimed at first
// where a summon faces (the lab's S.face; the same rule the view turns it by, src/view/actors.js): its last aim while fresh, else its target while it circles it, else where it flies, else out from the duelist
function facing(g, m, face) { const e = g.en, mv = Math.sqrt((m.vx || 0) ** 2 + (m.vz || 0) ** 2); if (g.faceOf[m.id] !== undefined && g.t - (g.faceT || 0) < 0.6) return g.faceOf[m.id];
  if (m.tgt >= 0 && e.alive[m.tgt] && mv < 6) return atan2(e.x[m.tgt] - m.x, e.z[m.tgt] - m.z); return mv > 1.5 ? atan2(m.vx, m.vz) : face; }
// the lab's densest (sim.js densest): of the enemies within r, the one with the most enemies within rad of it (itself counted; an Ace reaches 0.8 m further, as the lab's near), the first found on a tie
function densestTo(g, x, z, r, rad) { const e = g.en; let best = -1, bs = 0; each(g, x, z, r, -1, j => { let n = 0; each(g, e.x[j], e.z[j], rad + 0.8, -1, (o, dx, dz) => { const rr = rad + (e.ace[o] ? 0.8 : 0); if (dx * dx + dz * dz <= rr * rr) n++; }); if (n > bs) { bs = n; best = j; } }); return best; }
function eachSpecial(g, x, z, r, fn) { for (const sp of g.sp) if (sp.alive && !sp.dead) { const dx = sp.x - x, dz = sp.z - z, rr = r + (sp.radius || 1); if (dx * dx + dz * dz < rr * rr) fn(sp); } }
export const freshMul = (id, L) => (FUSIONS[id] && L < F.freshTo ? 1 + F.fresh * (F.freshTo - L) / (F.freshTo - 1) : 1);       // a Fusion's early-level boost (F.fresh): +fresh at level 1, none from level freshTo
export const lvlOf = m => m ? monsterMul(m.id, m.lvShare || m.level || 1) / monsterMul(m.id, 1) * (1 + F.levelExtra * ((m.lvShare || m.level || 1) - 1)) * freshMul(m.id, m.lvShare || m.level || 1) * powerOf(m) : 1;       // level growth only: the rank is the build's own multiplier

// ---- one landed hit from layer k ----
// ctx: one cast of one layer: lvl (level growth), sc (a share from a link or a form), per (how often each later layer has fired from it)
function layerDamage(g, B, k, i, ctx, sc) {
  const S = fusionState(g), L = B.chain[k]; let n = L.q.dmg * B.mult * (F.layerScale[k] === undefined ? F.layerScale[F.layerScale.length - 1] : F.layerScale[k]) * ctx.lvl * (ctx.sc || 1) * (sc || 1) * (L.extra ? 0.3 : 1) * riderMul(g, B) * (g.v2 && k === 0 && FUSIONS[B.id] ? crownFirst(g, 0) : 1);       // Crown of Cards: a Fusion's first layer 25% more
  if (B.riders.includes('elite') && g.en.ace[i]) { n *= F.rider.elite; g.emit('fxrider', g.en.x[i], g.en.z[i], i, 'elite'); }       // hunts elites: 1.5x on an Ace
  if (B.tw.length) n *= twistMul(g, B, k, i, ctx); if (S.shred[i] > 0) n *= TW.shred.mul;       // the twists that change a hit (execute, ambush, grow, fuse); a shredded enemy takes more from every hit
  n *= traitDmg(g, ownerOf(g), i);       // the family trait of the summon that cast this (src/sim/traits.js)
  if (S.el[i] & bit('dark')) n *= keyOf(B, 'dark') ? 1.45 : 1.2;
  if ((S.el[i] & bit('light')) && roll(g, keyOf(B, 'light') ? 0.5 : 0.25, g.rc())) n *= 2;       // (Second Spark: a missed status chance rolls again)
  return n;
}
// the riders that scale every hit of the build (lab hit): blood (1.4x), low LP (up to 2x as health falls), coins held (1% a coin)
function riderMul(g, B) { const R = B.riders; if (!R || !R.length) return 1; let n = 1; const RD = F.rider;
  if (R.includes('blood')) n *= RD.blood; if (R.includes('lowlp') && g.p && g.p.maxHp) n *= 1 + Math.max(0, 1 - g.p.hp / g.p.maxHp); if (R.includes('coins')) n *= 1 + (g.coins | 0) * RD.coins; return n; }
// an enemy a layer killed (lab die): Fire's spread (the Wildfire keystone: all within 4 m; else one neighbour when the Line is Fire), the dark curse that jumps, heal and coin riders.
// Read before clear(): the enemy's elements are still on it.
function onDeath(g, S, B, i, x, z) {
  const R = B.riders || [], burning = S.el[i] & bit('fire'), cursed = S.el[i] & bit('dark');
  traitDeath(g, B, ownerOf(g), i, x, z, 1);       // Crystal Cave's shatter, Fungus's spores
  const put = (j, el) => { S.el[j] |= bit(el); S.elT[j * 8 + EI[el]] = F.statusT * lingerK(g); track(S, j); };
  { const sp = spreadChance(g); if (sp > 0 && S.el[i] && roll(g, sp, g.rc())) { const j = nearestTo(g, x, z, F.rider.jump.r, i); if (j >= 0) { for (const el of ELS) if (S.el[i] & bit(el)) put(j, el); g.emit('fxrider', x, z, j, 'jump'); } } }       // the Spread tome: every status jumps to a neighbour
  if (burning) { if (keyOf(B, 'fire')) { each(g, x, z, F.wildfire.r, i, j => put(j, 'fire')); addFx(g, { type: 'ring', owner: 0, el: 'fire', x, y: heightAt(x, z) + 0.3, z, r: F.wildfire.r, dur: 0.3, color: COL.fire }); } else if (B.els[0] === 'fire') { const j = nearestTo(g, x, z, F.wildfire.r, i); if (j >= 0) put(j, 'fire'); } }
  if (cursed && (g.mods.curseJump | 0) > 0 && !(g.v2 && g.v2['gravediggers-spade'])) { let n = Math.round(g.mods.curseJump) + (R.includes('jump') ? 1 : 0); const near = []; each(g, x, z, F.rider.jump.r, i, (j, dx, dz) => { if (!(S.el[j] & bit('dark'))) near.push([dx * dx + dz * dz, j]); }); near.sort((a, b) => a[0] - b[0]); for (const [, j] of near.slice(0, n)) { put(j, 'dark'); g.emit('fxrider', x, z, j, 'jump'); } }       // Dark capstone: the Curse jumps to 1 more on death
  else if (cursed && R.includes('jump') && !(g.v2 && g.v2['gravediggers-spade'])) {       /* Gravedigger's Spade: the curse raises a husk instead of jumping */ const j = nearestTo(g, x, z, F.rider.jump.r, i); if (j >= 0) { put(j, 'dark'); g.emit('fxrider', x, z, j, 'jump'); } }
  if (R.includes('heal') && g.p && g.p.maxHp) { const h0 = g.p.hp; healP(g, g.p.maxHp * F.rider.heal, B.els.includes('light')); if (g.p.hp > h0) g.emit('fxrider', x, z, 0, 'heal'); }
  if (R.includes('coin') && roll(g, F.rider.coin, g.rc())) { purse(g, 1); g.emit('fxrider', x, z, 0, 'coin'); }
}
// (every rider that goes off tells the view: g.emit('fxrider', x, z, c, name), drawn by src/view/fusionfx.js onRider; nothing in the rules reads it)
// the riders that go off once a cast, from layer 1's first hit (lab hit, k = 0): split (three small shots), puddle (a ground zone), chain (a jump to the next enemy), pull (the crowd drawn in)
function castRiders(g, B, i, x, z, ctx, n) {
  const S = fusionState(g), R = B.riders, RD = F.rider, e = g.en, L = B.chain[0], sub = { lvl: ctx.lvl, sc: ctx.sc, per: [], sub: 1 };
  if (R.includes('split')) for (let s = 0; s < RD.split.n; s++) { const a = s * 2.0944 + g.t, ux = sin(a), uz = cos(a); let best = -1, bd = 1e9;
    each(g, x + ux * RD.split.range / 2, z + uz * RD.split.range / 2, RD.split.range / 2 + 1, i, (j) => { const ax = e.x[j] - x, az = e.z[j] - z, al = ax * ux + az * uz, pe = Math.abs(ax * uz - az * ux); if (al > 0 && al < RD.split.range && pe < 0.9 && al < bd) { bd = al; best = j; } });
    addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: heightAt(x, z) + 1, z, x2: x + ux * RD.split.range, y2: heightAt(x, z) + 1, z2: z + uz * RD.split.range, dur: 0.12, color: COL[L.el], seed: s });
    if (best >= 0) hit(g, B, 0, best, sub, RD.split.scale); }
  if (R.includes('split')) g.emit('fxrider', x, z, 0, 'split');
  if (R.includes('puddle')) { S0z(g, { x, z, r: RD.puddle.r, t: RD.puddle.t, dps: n * RD.puddle.share, el: L.el, B, lvl: ctx.lvl }); g.emit('fxrider', x, z, 0, 'puddle'); }
  if (R.includes('chain')) { const j = nearestTo(g, x, z, RD.chain.r, i); if (j >= 0) { addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: e.y[i] + 0.9, z, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.15, color: COL[L.el], seed: j }); damageEnemy(g, j, n * RD.chain.scale, { elem: bit(L.el), noChain: true }); if (e.alive[j]) carryStatuses(g, S, B, i, j, ctx.lvl); else tf(g, 'tfChainKills'); g.emit('fxrider', x, z, j, 'chain'); } }
  if (R.includes('pull') && ctx.ox !== undefined) g.emit('fxrider', x, z, atan2(ctx.ox - x, ctx.oz - z), 'pull');
  if (R.includes('pull') && ctx.ox !== undefined) each(g, x, z, RD.pull.r, i, j => { const dx = ctx.ox - e.x[j], dz = ctx.oz - e.z[j]; knock(g, j, dx, dz, Math.sqrt(dx * dx + dz * dz) * RD.pull.share * F.knockDecay); });       // 12% of the way to the summon: a velocity that falls off at knockDecay covers speed / knockDecay
}
// FUS-17: Lightning carries statuses. When a Charged enemy's hit jumps to another, every status on it (Venom stacks and chill included) jumps too
function carryStatuses(g, S, B, i, j, lvl) {
  if (!(S.el[i] & bit('lightning'))) return;
  for (const el of ELS) if ((S.el[i] & bit(el)) && el !== 'lightning' && g.en.alive[j]) { const t = S.elT[i * 8 + EI[el]]; status(g, j, el, B, 1, lvl); S.elT[j * 8 + EI[el]] = Math.max(S.elT[j * 8 + EI[el]], t); }
  if (S.venom[i] > S.venom[j] && (S.el[i] & bit('poison'))) S.venom[j] = S.venom[i];
  if (S.chill[i] > S.chill[j] && (S.el[i] & bit('ice'))) S.chill[j] = S.chill[i];
}
// FUS-17: Wind carries the ground. A wind hit at (x, z) blowing along (dx, dz) gives each zone and cloud near it a velocity; at most F.gust.max move at once, the oldest stop first
function gust(g, S, x, z, dx, dz) {
  const G = F.gust, l = Math.sqrt(dx * dx + dz * dz); if (l < 1e-6) return; const vx = dx / l * G.speed, vz = dz / l * G.speed, mv = S.moving || (S.moving = []);
  for (const zn of S.zones) { const ax = zn.x - x, az = zn.z - z; if (ax * ax + az * az > G.r * G.r) continue;
    zn.vx = vx; zn.vz = vz; zn.gt = G.t; if (!mv.includes(zn)) mv.push(zn); }
  while (mv.length > G.max) { const o = mv.shift(); o.vx = o.vz = 0; o.gt = 0; }
}
const S0z = (g, zn) => { fusionState(g).zones.push(zn); addFx(g, { type: 'ring', owner: 0, el: zn.el, x: zn.x, y: heightAt(zn.x, zn.z) + 0.2, z: zn.z, r: zn.r, dur: 0.3, color: COL[zn.el] }); };
function hit(g, B, k, i, ctx, sc) {
  const p0 = g.trOwn; g.trOwn = ctx.own || g.fxOwn || null;       // the summon whose hit this is: the family traits read it (src/sim/traits.js)
  try { return hit0(g, B, k, i, ctx, sc); } finally { g.trOwn = p0; }
}
function hit0(g, B, k, i, ctx, sc) {
  const e = g.en; if (!e.alive[i]) return;
  const S = fusionState(g), L = B.chain[k], x0 = e.x[i], z0 = e.z[i], c = g.curChain, V = g.v2; g.curChain = -1;
  const prevEl = V && V['spectrum-seal'] && k > 0 && B.chain[k - 1].el !== L.el ? B.chain[k - 1].el : null;       // Spectrum Seal: the layer before's element rides along
  const frozen = V && V['frost-mirror'] && (S.el[i] & bit('ice')) && e.root[i] > 0.6;
  if (V && V['tailwind-feather'] && !ctx.knot) ctx.knot = [x0, z0];       // Tailwind Feather: this cast's wind pulls toward its first hit
  g.lastCrit = 0;
  const ec = k === B.chain.length - 1 && L.echoes ? L.echoes : null;       // echoes on the last layer: the first adds 25% of this hit, the second 12%, later ones element and riders only
  let n = layerDamage(g, B, k, i, ctx, sc); if (ec) { const ech = V ? extraScale(g) : null; let sh = 0; for (let q = 0; q < ec.length && (ech !== null || q < F.echoDmg.length); q++) sh += ech !== null ? ech : F.echoDmg[q]; n *= 1 + sh * echoK(g); }       // the Echo tome: every echo hits harder       // Echo Chamber: every echo adds 25%
  g.hitFrom = ctx; damageEnemy(g, i, n, { elem: bit(L.el) | (ec ? ec.reduce((a, x) => a | bit(x.el), 0) : 0) | (prevEl ? bit(prevEl) : 0) | (k === 0 ? ctx.xel | 0 : 0), noChain: k > 0 || !!ctx.sub, critAdd: B.T.crit ? TW.crit.add : 0 }); g.hitFrom = null; g.curChain = c;
  const crit = g.lastCrit, dead = !e.alive[i];
  if (dead) { onDeath(g, S, B, i, x0, z0); clear(S, i); if (S.fling < 6) { S.fling++; g.emit('knock', x0, z0, atan2(x0 - g.p.x, z0 - g.p.z)); } }       // a kill by a layer throws the body up and away (at most six a second, so a crowd never turns to confetti)
  else { status(g, i, L.el, B, 0, ctx.lvl, ctx.knot); if (prevEl && e.alive[i]) { status(g, i, prevEl, B, 1, ctx.lvl, ctx.knot); S.elT[i * 8 + EI[prevEl]] *= 0.5; } if (k === 0) for (const xe of B.extra) if (e.alive[i]) status(g, i, xe, B, 0, ctx.lvl, ctx.knot); if (ec) for (const x of ec) if (e.alive[i] && x.el !== L.el) status(g, i, x.el, B, 0, ctx.lvl, ctx.knot); }       // layer 1 also puts on the elements no layer fires (lab: A.extra)
  traitHit(g, B, g.trOwn, i, crit, status, ctx.lvl);       // Thunder Drum's stagger, Frozen Sea's first Chill, Gem's chip, Stained Glass's second element
  if (S.lnkT[i] > 0 && !ctx.sub) linkShare(g, S, i, n, L.el);       // the link twist: a linked enemy shares what it takes
  if (ctx.sub) return;       // a rider's small shot: damage and element only, no links, no riders
  if (k === 0 && !ctx.r && B.riders.length) { ctx.r = 1; castRiders(g, B, i, x0, z0, ctx, n); }
  if (k > S.maxLayer) S.maxLayer = k;
  link(g, B, k, i, x0, z0, ctx, dead);
  if (B.tw.length) twistHit(g, B, k, i, x0, z0, ctx, n, dead);
  if (!V) return; const face = atan2(x0 - g.p.x, z0 - g.p.z);
  if (crit && V['razor-deck'] && B.chain[k + 1] && !((ctx.razor | 0) & (1 << k))) { ctx.razor = (ctx.razor | 0) | (1 << k); later(g, B, k + 1, x0, z0, i, ctx, F.layerDelay * 1.5, 0.5, face, false); }       // Razor Deck: a crit fires the next layer once more, at half
  if (dead && V['loop-seal'] && B.chain.length > 1 && k === B.chain.length - 1 && !ctx.lp) { ctx.lp = 1; g.event('itemfx', 'loop-seal'); S.q.push({ t: g.t + F.layerDelay * 2, kind: 'layer', B, k: 0, x: x0, z: z0, skip: -1, lvl: ctx.lvl, sc: (ctx.sc || 1) * (B.loop ? 0.25 : 0.5), face, fixed: false, lp: 1, own: ctx.own }); addFx(g, { type: 'ring', owner: 0, el: L.el, x: x0, y: heightAt(x0, z0) + 0.3, z: z0, r: 1.6, dur: 0.35, color: COL[L.el] }); }       // Loop Seal: the whole chain again from the kill, once per attack
  if (dead && frozen && S.shard >= 1 && !ctx.shard) { S.shard--; g.event('itemfx', 'frost-mirror'); S.q.push({ t: g.t + 0.08, kind: 'layer', B, k, x: x0, z: z0, skip: -1, lvl: ctx.lvl, sc: (ctx.sc || 1) * 0.5, face, fixed: false, lp: ctx.lp, shard: 1, own: ctx.own }); addFx(g, { type: 'ring', owner: 0, el: 'ice', x: x0, y: heightAt(x0, z0) + 0.4, z: z0, r: 1.3, dur: 0.3, color: COL.ice }); g.emit('chip', x0, z0, 8); }       // Frost Mirror: the shards repeat the killing layer at half (a shard never shatters again)
}
// the links that fire from a hit enemy: hit (at most fireFrom per cast), echo (twice, from the first hit only), kill (only when the hit kills, stronger).
// The carrier's own links (end, trail, nova) are fired by cast() itself.
function link(g, B, k, i, x, z, ctx, dead) {
  const N = B.chain[k + 1]; if (!N) return;
  const lk = N.link || 'hit', per = ctx.per || (ctx.per = []), n = per[k] | 0, lim = (F.fireFrom[k + 1] === undefined ? 1 : F.fireFrom[k + 1]) + (keyOf(B, 'lightning') ? 1 : 0), face = atan2(x - g.p.x, z - g.p.z);
  if (lk === 'hit' && n < lim) { per[k] = n + 1; later(g, B, k + 1, x, z, i, ctx, F.layerDelay, 1, face, false); }
  else if (AT_HIT[lk] && n < lim) { per[k] = n + 1; later(g, B, k + 1, x, z, -1, ctx, F.layerDelay, 1, face, false); }       // combo (a second strike on it), imprint (on the spot it struck), snare (what entered it)
  else if (lk === 'recoil' && n < lim) { per[k] = n + 1; later(g, B, k + 1, x, z, i, ctx, F.layerDelay, 1, ctx.sx === undefined ? face : atan2(x - ctx.sx, z - ctx.sz), true); }       // on out through the far side
  else if (lk === 'launch' && n < lim) { per[k] = n + 1; putCC(g, i, CC.stop, JOINS.launch.lift, 1, 0); later(g, B, k + 1, x, z, -1, ctx, JOINS.launch.delay, 1, face, false); }       // flung up (ccX 1: thrown up, for the view), it comes down as the next layer
  else if ((lk === 'spearhead' || (END_JOIN[lk] && !ENDS[B.chain[k].d])) && n < 1) { per[k] = 1; later(g, B, k + 1, x, z, -1, ctx, F.layerDelay, 1, face, false); }       // the first hit only (a Swarm or Quills has no end to flare from)
  else if (lk === 'branch' && n < 1) { per[k] = 1; const a = ctx.sx === undefined ? face : atan2(x - ctx.sx, z - ctx.sz); for (const s of [-1, 1]) later(g, B, k + 1, x, z, i, ctx, F.layerDelay, 1, a + s * JOINS.branch.spread, true); }
  else if (lk === 'echo' && n < 1) { per[k] = 1; later(g, B, k + 1, x, z, i, ctx, F.layerDelay, LINK.echo.scale, face, false); later(g, B, k + 1, x, z, i, ctx, F.layerDelay + LINK.echo.again, LINK.echo.scale, face, false); }
  else if (lk === 'kill' && dead && n < lim + LINK.kill.extra) { per[k] = n + 1; later(g, B, k + 1, x, z, i, ctx, LINK.kill.delay, LINK.kill.scale, face, false); }
}
const AT_HIT = { combo: 1, imprint: 1, snare: 1 }, END_JOIN = { flare: 1, seed: 1, hatch: 1, crater: 1, shrapnel: 1, cluster: 1 }, ENDS = { bolt: 1, seeker: 1, lob: 1, charge: 1, beam: 1, breath: 1, spit: 1, dive: 1, drop: 1, burrow: 1, roll: 1 };       // ENDS: the moves that end or land somewhere (cast carry)
// a Ground move's joins, from its middle: turret (the next layer aimed at the nearest), beacon (it comes down on the edge), bloom (again in the middle, in waves)
function groundLink(g, B, k, x, z, r, ctx) { const N = B.chain[k + 1]; if (!N) return; const nl = N.link, face = atan2(x - g.p.x, z - g.p.z);
  if (nl === 'turret') later(g, B, k + 1, x, z, -1, ctx, F.layerDelay, 1, face, false);
  else if (nl === 'beacon') for (let s = 0; s < JOINS.beacon.n; s++) { const a = face + s * 6.2832 / JOINS.beacon.n; later(g, B, k + 1, x + sin(a) * r, z + cos(a) * r, -1, ctx, F.layerDelay, 1, a, false); }
  else if (nl === 'bloom') for (let s = 0; s < JOINS.bloom.n; s++) later(g, B, k + 1, x, z, -1, ctx, F.layerDelay + s * JOINS.bloom.gap, 1, face, false); }
function later(g, B, k, x, z, skip, ctx, dt, sc, face, fixed) { fusionState(g).q.push({ t: onBeatT(g, g.t + dt, k), kind: 'layer', B, k, x, z, skip, lvl: ctx.lvl, sc: (ctx.sc || 1) * sc, face, fixed, lp: ctx.lp, shard: ctx.shard, own: ctx.own }); }
// on the music (ATK-23), only while the sim keeps the beat clock (opts.beat, src/sim/beat.js): a Fusion's second layer lands on the next eighth at least a quarter beat after
// the hit that set it off (the off-beat, after a carrier on the beat), a third and fourth on the next sixteenth after their own wait. Without the clock, the fixed wait stands.
function onBeatT(g, t, k) { const C = g.beat; if (!C || !g.opts || !g.opts.beat || k < 1 || !(C.bpm > 0)) return t; const st = 60 / (C.bpm * BEAT.sub), p = C.pos + (t - g.t) / st;
  let q = Math.ceil(p - 1e-6); if (k === 1) { q = Math.max(q, Math.ceil(C.pos + 1 - 1e-6)); if (q % 2) q++; } return g.t + (q - C.pos) * st; }
// a shot fired by layer 1 landed (src/sim/combat.js calls this while g.curChain names the cast)
export function chainHit(g, h, i, x, z, dead) {
  const S = fusionState(g), H = S.casts[h]; if (!H) return; const B = H.B;
  if (dead) { onDeath(g, S, B, i, x, z); clear(S, i); } else { status(g, i, B.chain[0].el, B, 0, H.lvl); for (const xe of B.extra || []) if (g.en.alive[i]) status(g, i, xe, B, 0, H.lvl); }
  if (!H.r && B.riders && B.riders.length) { H.r = 1; castRiders(g, B, i, x, z, H, B.chain[0].q.dmg * B.mult * H.lvl * (H.sc || 1) * riderMul(g, B)); }
  link(g, B, 0, i, x, z, H, dead);
  if (B.tw && B.tw.length) twistHit(g, B, 0, i, x, z, H, B.chain[0].q.dmg * B.mult * H.lvl * (H.sc || 1), dead);       // a remade attack's shot: its twist goes off where it lands
}

// ---- elements and reactions ----
export { status as statusOn };       // (tests: put one element on one enemy)
const durOf = (g, el) => { const M = g.mods; return (el === 'light' ? kOf(g, 'appraisers-loupe') : 0) + (el === 'ice' ? M.durIce : el === 'lightning' ? M.durLightning : el === 'poison' ? M.durPoison : el === 'wind' ? M.durWind : el === 'earth' ? M.durEarth : el === 'light' ? M.durLight : el === 'dark' ? M.durDark : 0) || 0; };
function status(g, i, el, B, depth, lvl, knot) {
  const S = fusionState(g), e = g.en, b = bit(el), had = S.el[i] & ~b; track(S, i);
  const wasEl = S.el[i] & b; S.el[i] |= b; S.elT[i * 8 + EI[el]] = ((el === 'poison' ? F.poisonT : F.statusT) + durOf(g, el) + traitStatusLen(g, ownerOf(g), el)) * lingerK(g);       // Linger: every status lasts longer; durOf: the element line's rank (LEDGER-12 b)
  traitApplied(g, B, ownerOf(g), i, el, wasEl, status, lvl, depth);       // D5: Core Light's second Reveal, Core Earth's amplifier
  const V = g.v2;
  if (el === 'ice') { S.chill[i]++; if (g.mods.iceCap > 0 && ((g.iceHits = (g.iceHits | 0) + 1) % 4) === 0) S.chill[i] += 2;       // Ice capstone: every 4th Ice hit adds two Chills
    if (S.chill[i] >= (keyOf(B, 'ice') ? 2 : 3) + (V && V['frost-mirror'] ? 1 : 0)) { e.root[i] = Math.max(e.root[i], 2 * holdK(g)); S.chill[i] = 0; tf(g, 'tfRoots'); } }       // Hold: roots last longer
  else if (el === 'poison') { if (wasEl && S.venom[i] > 0) { const st = venomSting(g, S, i); if (st > 0) { const s0 = g.nameSrc('venom'); damageEnemy(g, i, st, { noCrit: true, noChain: true, elem: b }); g.curSrc = s0; if (!e.alive[i]) return; } }       // ELEM-17 sting: the Venom already on it bites once, then the new stack lands
    S.venom[i] = Math.min(Math.min(255, traitVenomCap(g, ownerOf(g), venomCap(g, B, S, i) + Math.round(g.mods.venomCap || 0))), S.venom[i] + 1); teachPoison(g, S.venom[i]); traitPoisoned(g, ownerOf(g), i, !wasEl);       // Overgrowth Seed: no ceiling; Blight: twice the cap while Cursed
    if (V) { const d = rotBloom(g, i, S.venom[i], F.venom * F.poisonT); if (d > 0) { S.venom[i] = 0; S.venomAcc[i] = 0; addFx(g, { type: 'ring', owner: 0, el: 'poison', x: e.x[i], y: e.y[i] + 0.4, z: e.z[i], r: 1.8, dur: 0.35, color: COL.poison }); damageEnemy(g, i, d, { elem: b, noChain: true, noCrit: true }); if (!e.alive[i]) return; } } }       // Rot Bloom: every stack at once
  else if (el === 'earth') { if (!(e.root[i] > 0)) tf(g, 'tfRoots'); e.root[i] = Math.max(e.root[i], 0.5 * holdK(g)); if (V) x4Root(g, i, 'earth'); }       // Stonewake Idol: a stone wall where an Earth hit roots
  else if (el === 'wind') { if (V && V['tailwind-feather'] && knot) { const dx = knot[0] - e.x[i], dz = knot[1] - e.z[i]; if (dx * dx + dz * dz > 0.5) knock(g, i, dx, dz, 6); } else knock(g, i, e.x[i] - g.p.x, e.z[i] - g.p.z, 5); }       // Tailwind Feather: wind draws into a knot
  if (el === 'wind' && S.zones.length) gust(g, S, e.x[i], e.z[i], e.x[i] - g.p.x, e.z[i] - g.p.z);
  if (el === 'lightning' && depth === 0 && g.mods.chargeChain > 0 && e.alive[i]) chainFrom(g, i, e.x[i], e.z[i], B.chain[0].q.dmg * B.mult * lvl * 0.25, Math.max(1, Math.round(g.mods.chargeChain)));       // Lightning capstone: a Charged enemy chains on to 1 more
  const god = S.godUntil > g.t;       // a God Attack lifts ELEM-02's per-enemy and per-build reaction limits
  if (!had || (!god && S.rc[i] > 0) || depth >= 2 || (!god && S.bank < 1)) return;
  const others = ELS.filter(o => had & bit(o)), o = others[Math.floor(g.rc() * others.length) % others.length], name = reactionOf(el, o); if (!name) return;
  S.rc[i] = F.reactEvery; if (!god) S.bank--; S.reactions++; teachReaction(g); S.reactBy[name] = (S.reactBy[name] | 0) + 1;
  const kind = REACT_KIND[name], x = e.x[i], y = e.y[i], z = e.z[i], col = COL[el], base = B.chain[0].q.dmg * B.mult * lvl;
  addFx(g, { type: 'ring', owner: 0, el, x, y: y + 0.2, z, r: kind === 'spread' ? 4 : 3.2, dur: 0.35, color: col }); g.emit('reaction', x, z, 0, name);
  const first = !S.flask[i], times = (V && V['reaction-flask'] && first ? 2 : 1) * (V ? reactTimes(g, i) : 1) * (g.mods.reactTwice > 0 && !first && S.reactions % 5 === 0 ? 2 : 1); S.flask[i] = 1;       // Reaction line capstone: every 5th reaction goes off twice (the first on an enemy is the Flask's)       // Anchor Chain: a rooted or frozen enemy takes it twice       // Reaction Flask: the first reaction on an enemy goes off twice
  g.inReact = (g.inReact | 0) + 1; const s0 = g.nameSrc('reaction');       // (inReact: measuring only, tools/balancesim.mjs counts what reactions deal); a reaction keeps the source of the hit that set it off, else it is its own
  for (let rep = 0; rep < times; rep++) {
  if (RX12[name]) rx12(g, S, B, name, i, x, y, z, base * F.reactDmg * (1 + (g.mods.reactDmg || 0)), lvl, depth);       // the 12 reactions of light and dark, by name
  else if (kind === 'burst') { g.blastT = g.t; const rd = base * F.reactDmg * (1 + (g.mods.reactDmg || 0)) * ((F.reactBig && F.reactBig[name]) || 1), ig = name === 'Blast', PB = bit('poison');       // Blast: the Venom ignites and all of its damage lands at once (what it would still deal over the seconds it has left), then it is spent
    each(g, x, z, 3.2, -1, j => { let d = rd; if (ig && S.venom[j] > 0 && (S.el[j] & PB)) { d += S.venom[j] * F.venom * S.elT[j * 8 + EI.poison] * (V && V['overgrowth-seed'] ? 0.75 : 1) + S.venomAcc[j]; S.venom[j] = 0; S.venomAcc[j] = 0; } damageEnemy(g, j, d, { elem: bit(el), noChain: true }); }); eachSpecial(g, x, z, 3.2, sp => g.damageSpecial(sp, rd, x, z, { area: true, elem: bit(el) })); }
  else if (kind === 'zone') S.zones.push({ x, z, r: 2.6, t: 4, dps: base * 1.2, el, B, lvl, react: 1 });
  if (RX12[name]) { /* (ran above: none of the kinds' own steps below) */ }
  else if ((kind === 'spread' || kind === 'hold' || name === 'Steam') && B.els.includes('wind')) { S.zones.push({ x, z, r: F.cloud.r, t: F.cloud.t, dps: 0, el, B: null, lvl, cloud: [el, o] }); if (el === 'wind') gust(g, S, x, z, x - g.p.x, z - g.p.z); }       // a wind build leaves the reaction's cloud, which a gust drifts (one made by the gust itself starts moving at once)
  else if (kind === 'spread') each(g, x, z, 4, i, j => { for (const q of [el, o]) { S.el[j] |= bit(q); S.elT[j * 8 + EI[q]] = F.statusT * lingerK(g); } if (el === 'poison' || o === 'poison') S.venom[j] = Math.min(F.venomCap, S.venom[j] + 2); track(S, j); });
  else if (kind === 'hold') each(g, x, z, 3, -1, j => { e.root[j] = Math.max(e.root[j], 1.6 * holdK(g)); tf(g, 'tfRoots'); });
  else if (kind === 'pull') each(g, x, z, 5, i, (j, dx, dz) => knock(g, j, -dx, -dz, 8));
  else for (let k = 0; k < 8; k++) if (S.el[i] & (1 << k)) S.elT[i * 8 + k] = 9;
  if (RX_BEAT2[name]) beat2(g, S, B, name, x, y, z, base * F.reactDmg, lvl);       // D2: its second beat
  if (B.loop && (S.loopCd <= 0 || god)) { S.loopCd = F.loopCd; each(g, x, z, 3, -1, j => { damageEnemy(g, j, base * F.loop, { elem: bit(el), noChain: true }); if (e.alive[j]) for (const q of B.els) status(g, j, q, B, depth + 1, lvl); }); }       // one level deeper, so the depth guard ends the chain even while a God Attack lifts the cooldown
  }
  g.inReact--; g.curSrc = s0;
}

// D2 (ledger fixes, 11 Dec): the second beat of eight reactions, after their first (src/data/fusion.js RX_BEAT2); rd: a burst reaction's hit. Sinkhole's is in its zone (fusionTick).
function beat2(g, S, B, name, x, y, z, rd, lvl) {
  const e = g.en, X = RX_BEAT2[name];
  if (name === 'Permafrost' && !g.inIcy) { S.zones.push({ x, z, r: X.r, t: X.t, dps: 0, el: 'ice', icy: 1, got: [], B, lvl, rx: name }); g.emit('reaction2', x, z, 0, name); }       // the ground stays icy: it Chills each enemy that crosses it, once
  else if (name === 'Overgrowth') each(g, x, z, 3, -1, j => { if (e.root[j] > 0) { S.og[j] = e.root[j]; track(S, j); } });       // held by the roots, its Venom ticks faster (fusionTick)
  else if (name === 'Sandstorm') each(g, x, z, X.r, -1, j => { S.shred[j] = Math.max(S.shred[j], TW.shred.t); track(S, j); });       // the sand scours: Shredded
  else if (name === 'Magnetise') S.q.push({ t: g.t + X.after, kind: 'rxArc', x, z, r: X.r, n: rd * X.dmg });       // when the pull ends, one arc through the clump
  else if (name === 'Steam') each(g, x, z, 3.2, -1, j => { if (!(S.chill[j] > 0)) return; e.burn[j] = Math.max(e.burn[j], 0) + S.chill[j] * X.perChill; if (!(e.burnDps[j] > 0)) e.burnDps[j] = ELEMENTS.fire.burn.dps + g.mods.burnDps; S.chill[j] = 0; });       // Chill melts into Burn
  else if (name === 'Overload') each(g, x, z, 3.2, -1, j => { e.root[j] = Math.max(e.root[j], X.stagger * holdK(g)); if (!(e.burn[j] > 0)) { e.burn[j] = (ELEMENTS.fire.burn.dur + g.mods.burnDur) * lingerK(g); e.burnDps[j] = ELEMENTS.fire.burn.dps + g.mods.burnDps; } });       // a power cut: Staggered and left Burning
  else if (name === 'Thunderhead') S.zones.push({ x, z, r: X.r, t: X.t, dps: 0, el: 'lightning', strike: rd * X.dmg, every: X.every, st: 0, rx: name });       // the cloud stays and strikes (fusionTick)
}
// ELEM-17: what one poison hit's sting deals on enemy i: F.venomSting seconds of its Venom tick as fusionTick runs it (same Overgrowth Seed and Overgrowth roots factors)
export function venomSting(g, S, i) { return S.venom[i] * F.venom * F.venomSting * (g.v2 && g.v2['overgrowth-seed'] ? 0.75 : 1) * (S.og[i] > 0 && g.en.root[i] > 0 ? RX_BEAT2.Overgrowth.venom : 1); }
// Venom's ceiling on enemy i: Overgrowth Seed lifts it (255), the Rot keystone doubles it, and a Blighted enemy while Cursed takes twice its build's cap
function venomCap(g, B, S, i) { const V = g.v2, c = V && V['overgrowth-seed'] ? 255 : keyOf(B, 'poison') ? F.venomCapKey : F.venomCap; return S.blight[i] && (S.el[i] & bit('dark')) ? Math.min(255, c * RX12.Blight.mul) : c; }
// ---- the 12 reactions of light and dark (ATK-22; src/data/fusion.js RX_NEW, numbers RX12) ----
// on enemy i at (x, y, z), as status() sets them off; rd: a burst reaction's hit (reactDmg x the Line's layer-1 number). Light shows and shares; Dark does not end, or takes away.
function rx12(g, S, B, name, i, x, y, z, rd, lvl, depth) {
  const e = g.en, X = RX12[name], FB = bit('fire'), DB = bit('dark'), LB = bit('light'), face = atan2(x - g.p.x, z - g.p.z);
  const put = (j, q, t) => { S.el[j] |= bit(q); const o = j * 8 + EI[q]; S.elT[o] = Math.max(S.elT[o], (t || F.statusT) * lingerK(g)); track(S, j); };
  if (name === 'Solar Flare') {       // a white-hot flash: the Burning in it are Revealed first, then everything in it is hit, always a crit
    each(g, x, z, X.r, -1, j => { if (e.burn[j] > 0 || (S.el[j] & FB)) put(j, 'light'); });
    each(g, x, z, X.r, -1, j => { damageEnemy(g, j, rd * X.dmg, { elem: FB | LB, noChain: true, critAdd: 1 }); }); eachSpecial(g, x, z, X.r, sp => g.damageSpecial(sp, rd * X.dmg, x, z, { area: true, elem: FB | LB }));
    addFx(g, { type: 'ring', owner: 0, el: 'light', x, y: y + 0.4, z, r: X.r, dur: 0.3, color: COL.light }); }
  else if (name === 'Refract') {       // the light splits into rays out of the frozen enemy (the first straight on, away from you); each hits the first few on its line and Chills them
    for (let s = 0; s < X.rays; s++) { const a = face + s * 6.2832 / X.rays, ux = sin(a), uz = cos(a), on = [];
      each(g, x + ux * X.len / 2, z + uz * X.len / 2, X.len / 2 + X.w, i, j => { const ax = e.x[j] - x, az = e.z[j] - z, al = ax * ux + az * uz, pe = Math.abs(ax * uz - az * ux); if (al > 0 && al < X.len && pe < X.w) on.push([al, j]); });
      on.sort((p, q) => p[0] - q[0]); for (const [, j] of on.slice(0, X.per)) { damageEnemy(g, j, rd * X.dmg, { elem: bit('ice') | LB, noChain: true }); if (e.alive[j]) status(g, j, 'ice', B, depth + 1, lvl); }
      addFx(g, { type: 'bolt', owner: 0, el: 'light', x, y: y + 0.9, z, x2: x + ux * X.len, y2: y + 0.9, z2: z + uz * X.len, dur: 0.18, color: COL.light, seed: s }); } }
  else if (name === 'Judgement') {       // a pillar on the enemy, then its chain: every hit of it crits
    const C = ELEMENTS.lightning.chain, o = { elem: LB | bit('lightning'), noChain: true, critAdd: 1 }, done = [i]; let d = rd * X.dmg, fx = x, fy = y, fz = z;
    addFx(g, { type: 'bolt', owner: 0, el: 'light', x, y: y + 12, z, x2: x, y2: y, z2: z, dur: 0.25, color: COL.light, seed: i + 1, w: 0.4 }); damageEnemy(g, i, d, o);
    for (let h = 0; h < X.hops; h++) { const j = nearestOut(g, fx, fz, C.radius, done); if (j < 0) break; done.push(j); d *= C.falloff;
      addFx(g, { type: 'bolt', owner: 0, el: 'lightning', x: fx, y: fy + 0.9, z: fz, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.3, seed: j + 1, w: 0.12 }); fx = e.x[j]; fy = e.y[j]; fz = e.z[j]; damageEnemy(g, j, d, o); } }
  else if (name === 'Purge') {       // light burns the Venom off: each Venomed enemy near takes what its Venom would still deal, at once, and the Venom is spent; you heal a little for each
    const PB = bit('poison'), V = g.v2; let n = 0;
    each(g, x, z, X.r, -1, j => { if (!(S.el[j] & PB) || !(S.venom[j] > 0)) return; const o = j * 8 + EI.poison, v = S.venom[j] * F.venom * S.elT[o] * (V && V['overgrowth-seed'] ? 0.75 : 1) + S.venomAcc[j];
      S.venom[j] = 0; S.venomAcc[j] = 0; S.el[j] &= ~PB; S.elT[o] = 0; n++; damageEnemy(g, j, rd * X.dmg + v, { elem: PB | LB, noChain: true }); });
    if (n && g.p && g.p.maxHp) { healP(g, g.p.maxHp * X.heal * Math.min(n, X.most), true); g.emit('fxrider', x, z, 0, 'heal'); } }
  else if (name === 'Aurora') S.zones.push({ x, z, r: X.r, t: X.t, dps: 0, el: 'light', B: null, lvl, cloud: ['light'], push: X.push, vx: sin(face) * X.speed, vz: cos(face) * X.speed, gt: X.t, rx: name });       // a curtain drifting away from you: Reveals and pushes what it passes
  else if (name === 'Gild') { putCC(g, i, CC.stop, X.t); S.gild[i] = X.t * (e.ace[i] ? 0.4 : 1); track(S, i); }       // a gold statue; killed while gilded, a coin (rxDie)
  else if (name === 'Ghostfire') { S.ghost[i] = X.jumps + 1; put(i, 'fire'); if (!(e.burn[i] > 0)) { e.burn[i] = (ELEMENTS.fire.burn.dur + g.mods.burnDur) * lingerK(g); e.burnDps[i] = ELEMENTS.fire.burn.dps + g.mods.burnDps; } }       // the Burn holds while Cursed (fusionTick); on death it jumps with the Curse (rxDie)
  else if (name === 'Gravefrost') {       // it Freezes now and bursts: shards hit and Curse those near
    e.root[i] = Math.max(e.root[i], 2 * holdK(g)); S.chill[i] = 0; tf(g, 'tfRoots');
    each(g, x, z, X.r, i, j => { damageEnemy(g, j, rd * X.dmg, { elem: bit('ice') | DB, noChain: true }); if (e.alive[j]) put(j, 'dark'); }); g.emit('chip', x, z, 8);
    addFx(g, { type: 'ring', owner: 0, el: 'ice', x, y: y + 0.4, z, r: X.r, dur: 0.3, color: COL.ice }); }
  else if (name === 'Black Arc') {       // a chain that jumps only to Cursed enemies, and never weakens
    const done = [i]; let fx = x, fy = y, fz = z;
    for (let h = 0; h < X.hops; h++) { let best = -1, bd = X.r * X.r; each(g, fx, fz, X.r, -1, (j, dx, dz) => { if (!(S.el[j] & DB) || done.includes(j)) return; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = j; } }); if (best < 0) break; done.push(best);
      addFx(g, { type: 'bolt', owner: 0, el: 'dark', x: fx, y: fy + 0.9, z: fz, x2: e.x[best], y2: e.y[best] + 0.9, z2: e.z[best], dur: 0.3, color: COL.dark, seed: best + 1, w: 0.12 }); fx = e.x[best]; fy = e.y[best]; fz = e.z[best];
      damageEnemy(g, best, rd * X.dmg, { elem: bit('lightning') | DB, noChain: true }); } }
  else if (name === 'Blight') { S.blight[i] = 1; S.venom[i] = Math.min(venomCap(g, B, S, i), Math.max(1, S.venom[i] * X.mul)); teachPoison(g, S.venom[i]); put(i, 'poison', F.poisonT); }       // the Venom doubles now, may stack to twice the cap, and does not run out while Cursed (fusionTick)
  else if (name === 'Shroud') S.zones.push({ x, z, r: X.r, t: X.t, dps: 0, el: 'dark', B: null, lvl, cloud: ['dark'], wander: X.wander, rx: name });       // a dark cloud: what stands in it is Cursed, loses sight of you and wanders
  else if (name === 'Sinkhole') S.zones.push({ x, z, r: X.r, t: X.t, dps: 0, el: 'earth', pit: rd * X.dmg, got: [], hold: X.hold, curse: 1, pull: X.pull, speed: X.speed, react: 1, crush: X.crush, crushMost: X.crushMost, rx: name });       // a pit: what falls in is held, hit once and Cursed; those near are dragged toward it
}
// the nearest live enemy within r of (x, z) that is not in done
function nearestOut(g, x, z, r, done) { let best = -1, bd = r * r; each(g, x, z, r, -1, (j, dx, dz) => { if (done.includes(j)) return; const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = j; } }); return best; }
// while Cursed: Ghostfire keeps its Burn lit, Blight keeps its Venom from running out (an enemy no longer Cursed lets both go)
function rxHold(g, S, i) { const e = g.en; if (!(S.el[i] & bit('dark'))) { S.ghost[i] = 0; S.blight[i] = 0; return; }
  if (S.ghost[i]) { const o = i * 8 + EI.fire; S.el[i] |= bit('fire'); if (S.elT[o] < 0.5) S.elT[o] = 0.5; if (!(e.burn[i] > 0.5)) { e.burn[i] = 0.5; if (!(e.burnDps[i] > 0)) e.burnDps[i] = ELEMENTS.fire.burn.dps + g.mods.burnDps; } }
  if (S.blight[i] && (S.el[i] & bit('poison'))) { const o = i * 8 + EI.poison; if (S.elT[o] < 0.5) S.elT[o] = 0.5; } }
// Sinkhole closes (D2): it crushes each enemy still in it for crush of its max health for every enemy in it, at most crushMost
function sinkClose(g, S, zn) { const e = g.en, in_ = []; each(g, zn.x, zn.z, zn.r, -1, j => { if (!e.ace[j]) in_.push(j); }); if (!in_.length) return; g.emit('reaction2', zn.x, zn.z, 0, 'Sinkhole'); const k = Math.min(zn.crushMost, zn.crush * in_.length), s0 = g.nameSrc('reaction'); g.inReact = 1;
  for (const j of in_) if (e.alive[j]) damageEnemy(g, j, e.mhp[j] * k, { elem: bit('earth') | bit('dark'), noChain: true }); g.inReact = 0; g.curSrc = s0; addFx(g, { type: 'ring', owner: 0, el: 'dark', x: zn.x, y: heightAt(zn.x, zn.z) + 0.2, z: zn.z, r: zn.r, dur: 0.35, color: COL.dark }); }
// an enemy died by any hit (src/sim/combat.js killEnemy, through g.fxDie): Gild's coin, Ghostfire's jump. Its statuses are still on it.
function rxDie(g, i) {
  const S = g.fx3, e = g.en, x = e.x[i], z = e.z[i];
  if (S.gild[i] > 0) { S.gild[i] = 0; purse(g, 1); g.emit('fxrider', x, z, 0, 'coin'); }
  if (S.ghost[i] > 1 && (S.el[i] & bit('dark'))) { const j = nearestTo(g, x, z, RX12.Ghostfire.r, i); if (j >= 0) { for (const q of ['fire', 'dark']) { S.el[j] |= bit(q); const o = j * 8 + EI[q]; S.elT[o] = Math.max(S.elT[o], F.statusT * lingerK(g)); }
    track(S, j); S.ghost[j] = Math.max(S.ghost[j], S.ghost[i] - 1); if (!(e.burn[j] > 0)) { e.burn[j] = (ELEMENTS.fire.burn.dur + g.mods.burnDur) * lingerK(g); e.burnDps[j] = ELEMENTS.fire.burn.dps + g.mods.burnDps; } g.emit('fxrider', x, z, j, 'jump'); } }
  S.ghost[i] = 0;
}

// ---- casting a layer ----
// k = 0 is the summon itself (m); later layers start where the layer before them hit (skip = the enemy that set it off).
// face: the heading to use when there is nothing to aim at (and always, when fixed: a nova spoke, a Volley side shot, the Spiral's turn).
// Returns false when there is nothing to hit, else { face }.
export function cast(g, B, k, x, y, z, skip, lvl, m, face, fixed, sc) {
  const e = g.en, L = B.chain[k], q = L.q, d = L.d, col = COL[L.el], el = bit(L.el), me = k === 0 && !!m, RM = g.curRM, sz = (B.size || 1) * (k ? F.layerReach : 1) * (RM && RM.size ? 1 + RM.size : 1);       // RM: the attacking copy's own roll (set round its attack in monsters.js)
  const R = (q.range || 10) * sz * (k ? 1 : g.reachK || 1) * (RM && RM.reach ? 1 + RM.reach : 1) * (me && m.tReach ? 1 + m.tReach : 1),       /* the Reach tome: the summon's own attack reaches further */ ctx = { lvl, sc: sc || 1, per: [], lp: (g.castTag & 1) || 0, shard: (g.castTag & 2) ? 1 : 0, xel: k === 0 && m && d === 'beam' && g.v2 && g.v2['prism-lens'] ? prismOf(g, m) : 0, sx: x, sz: z, d, ox: k === 0 ? x : undefined, oz: k === 0 ? z : undefined, own: me ? m : g.fxOwn }, N = B.chain[k + 1], nl = N ? N.link || 'hit' : null;
  if (face === undefined || face === null) face = atan2(x - g.p.x, z - g.p.z);
  let t = -1; const aim = r => { if (fixed) return -1; t = target(g, x, z, r, skip, B, ctx.own); if (t >= 0) face = atan2(e.x[t] - x, e.z[t] - z); return t; };
  const pick = r => { t = target(g, x, z, r, skip, B, ctx.own); if (t >= 0) face = atan2(e.x[t] - x, e.z[t] - z); return t; };       // a one-enemy move finds its enemy even when its layer fires along a fixed heading
  const ux = () => sin(face), uz = () => cos(face);
  // the carrier's own links for the next layer: where a moving carrier ends its flight, along its path, or a nova at once from where it stands
  const carry = (len, flight) => { if (!N) return; const fx = ux(), fz = uz();
    if (nl === 'end') later(g, B, k + 1, x + fx * len, z + fz * len, -1, ctx, F.layerDelay + flight, 1, face, true);
    else if (nl === 'trail') for (let s = 1; s <= LINK.trail.n; s++) { const dd = Math.min(len, s * LINK.trail.every); later(g, B, k + 1, x + fx * dd, z + fz * dd, -1, ctx, F.layerDelay + flight * dd / Math.max(1, len), 1, face + (s % 2 ? 1.5708 : -1.5708), true); }
    else if (END_JOIN[nl]) { const ex = x + fx * len, ez = z + fz * len, t0 = F.layerDelay + flight;       /* the joins from where it ends or lands (src/data/fusion.js JOIN) */
      if (nl === 'flare') later(g, B, k + 1, ex, ez, -1, ctx, t0 + JOINS.flare.delay, 1, face, false);
      else if (nl === 'seed' && d === 'beam') for (let s = 1; s <= JOINS.seed.n; s++) later(g, B, k + 1, x + fx * len * s / JOINS.seed.n, z + fz * len * s / JOINS.seed.n, -1, ctx, t0, 1, face, false);
      else if (nl === 'shrapnel') for (let s = 0; s < JOINS.shrapnel.dirs; s++) later(g, B, k + 1, ex, ez, -1, ctx, t0, 1, face + s * 6.2832 / JOINS.shrapnel.dirs, true);
      else if (nl === 'cluster') for (let s = 0; s < JOINS.cluster.n; s++) { const a = face + s * 6.2832 / JOINS.cluster.n; later(g, B, k + 1, ex + sin(a) * JOINS.cluster.ring, ez + cos(a) * JOINS.cluster.ring, -1, ctx, t0, JOINS.cluster.scale, a, false); }
      else later(g, B, k + 1, ex, ez, -1, ctx, t0, 1, face, false); } };       // seed, hatch, crater: right where it ends
  const nova = () => { if (nl !== 'nova') return; if (DIRECTIONAL.includes(N.d)) { const n = k ? LINK.nova.layerDirs : LINK.nova.dirs; for (let s = 0; s < n; s++) later(g, B, k + 1, x, z, -1, ctx, F.layerDelay, 1, face + s * 6.2832 / n, true); }
    else for (let s = 0; s < 3; s++) { const a = face + s * 2.0944; later(g, B, k + 1, x + sin(a) * LINK.nova.ring, z + cos(a) * LINK.nova.ring, -1, ctx, F.layerDelay, 1, a, true); } };
  const line = (len, w) => { const fx = ux(), fz = uz(); each(g, x + fx * len / 2, z + fz * len / 2, len / 2 + w, skip, j => { const ax = e.x[j] - x, az = e.z[j] - z, al = ax * fx + az * fz, pe = Math.abs(ax * fz - az * fx); if (al > -0.5 && al < len && pe < w) hit(g, B, k, j, ctx); });
    addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.6, z, x2: x + fx * len, y2: y + 0.6, z2: z + fz * len, dur: 0.15, color: col, seed: (g.t * 60) | 0 }); spLine(g, B, k, x, z, fx, fz, len, w, ctx); };
  if (k === 0 && (d === 'bolt' || d === 'seeker' || d === 'lob')) {       // the summon's own shot: a real projectile that carries the cast with it
    if (d === 'lob') { t = densestTo(g, x, z, R, q.splash || 3); if (t >= 0) face = atan2(e.x[t] - x, e.z[t] - z); else if (!fixed) return false; }       // the lab's first-layer Mortar: at the densest group in range (sim.js cast 'lob'), fixed or not
    else if (aim(R) < 0 && !fixed) return false;
    const dist = t >= 0 ? Math.sqrt((e.x[t] - x) ** 2 + (e.z[t] - z) ** 2) : R, tx = t >= 0 ? e.x[t] : x + ux() * R, tz = t >= 0 ? e.z[t] : z + uz() * R, ty = t >= 0 ? e.y[t] + 0.9 : y;
    const h = S0(g, ctx), dmg = q.dmg * B.mult * lvl * ctx.sc * riderMul(g, B), c0 = g.curChain; ctx.B = B; g.curChain = h;
    if (d === 'bolt') { fireShot(g, KIND_FIRE, x, y, z, tx, ty, tz, q.speed, R / q.speed, dmg, { flame: el, pierce: q.pierce || 0, burst: q.burst || 0 }); carry(R, R / q.speed); }
    else if (d === 'seeker' && t >= 0) { const hi = fireHoming(g, x, y, z, t, q.speed, 2.5, dmg); if (hi >= 0) g.shots.flame[hi] = el; carry(dist, dist / q.speed); }
    else { fireLob(g, x, y, z, tx, tz, q.flight || 0.7, dmg, (q.splash || 3) * sz, el); carry(dist, q.flight || 0.7); }
    g.curChain = c0; nova(); if (m) g.faceOf[m.id] = face; return { face };
  }
  if (d === 'bolt' || d === 'beam' || d === 'charge') { const len = d === 'charge' ? Math.min(R, 8) : R; if (aim(len) < 0 && (me || !fixed && !k)) return false;       // a Charge aims only as far as it runs (until 11 Dec it aimed at its 12 m range and ran 8)
    line(len, d === 'charge' ? 1.4 : 1.1); carry(len, 0); nova(); return { face }; }       // (a beam's hashed link is never end or trail: it is not a moving carrier)
  if (d === 'seeker') { if (aim(R * 1.4) < 0) return false; addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.6, z, x2: e.x[t], y2: e.y[t] + 0.9, z2: e.z[t], dur: 0.15, color: col, seed: t }); hit(g, B, k, t, ctx); carry(Math.sqrt((e.x[t] - x) ** 2 + (e.z[t] - z) ** 2), 0.1); nova(); return { face }; }
  if (d === 'lob' || d === 'burrow') { let tx, tz; if (d === 'burrow' && !k) { if (me) { t = densestTo(g, x, z, R, q.radius || 3); if (t < 0) return false; tx = e.x[t]; tz = e.z[t]; face = atan2(tx - x, tz - z); } else { tx = x; tz = z; } }       // the lab's first-layer Eruption (sim.js cast 'drop'): the summon's own under the densest group in range, a form's copy where it stands
    else if (aim(k ? 9 : R) >= 0) { tx = e.x[t]; tz = e.z[t]; } else if (fixed) { tx = x + ux() * 6; tz = z + uz() * 6; } else return false; const r = (q.splash || q.radius || 3) * sz, fl = d === 'burrow' ? 0.3 : 0.35;
    fusionState(g).q.push({ t: g.t + fl, kind: 'burst', B, k, x: tx, z: tz, r, lvl, sc: ctx.sc, root: d === 'burrow' ? 0.6 : 0, lp: ctx.lp, shard: ctx.shard, own: ctx.own }); carry(Math.sqrt((tx - x) ** 2 + (tz - z) ** 2), fl); nova(); return { face }; }       /* a burrow's hashed link is never end or trail */
  // ---- the remade moves (src/data/moves.js MV): one enemy (Fang, Stinger, Grip), a leap (Pounce), a plunge (Dive), a fall (Fall), a roll (Wheel), a whip (Lash), a glob (Spit), helpers (Swarm), spines (Quills) ----
  if (d === 'bite' || d === 'sting' || d === 'grab') { const M = MV[d], r = (k ? M.layer : (q.reach || M.reach)) * (B.size || 1); if (pick(r) < 0) return false;
    if (me) lunge(g, m, B, face);
    hit(g, B, k, t, ctx); if (e.alive[t]) { if (d === 'grab') e.root[t] = Math.max(e.root[t], M.hold * holdK(g)); else if (M.knock && !e.ace[t]) knock(g, t, e.x[t] - x, e.z[t] - z, M.knock); }
    spHit(g, B, k, x, z, r, ctx, 1); addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.4, z, x2: e.x[t], y2: e.y[t] + 0.9, z2: e.z[t], dur: 0.1, color: col, seed: t }); if (!k) g.emit('swipe', x, z, 0); nova(); return { face }; }
  if (d === 'pounce' || d === 'dive' || d === 'drop') { const M = MV[d], rr = k ? 9 : R; let tx, tz;
    if (d === 'pounce') { if (pick(rr) < 0) return false; tx = e.x[t]; tz = e.z[t]; }
    else { t = B.T.far || B.T.follow ? target(g, x, z, rr, skip, B, ctx.own) : densestTo(g, x, z, rr, q.radius || M.radius); if (t < 0) return false; tx = e.x[t]; tz = e.z[t]; face = atan2(tx - x, tz - z); }
    const r = (q.radius || M.radius) * sz, dl = d === 'pounce' ? M.leap : M.delay;
    if (d === 'drop') addFx(g, { type: 'ring', owner: 0, el: L.el, x: tx, y: heightAt(tx, tz) + 0.15, z: tz, r, dur: dl, color: col });       // the warning ring before it falls
    fusionState(g).q.push({ t: g.t + dl, kind: 'burst', B, k, x: tx, z: tz, r, lvl, sc: ctx.sc, knock: M.knock || 0, lp: ctx.lp, shard: ctx.shard, own: ctx.own, sx: x, sz: z });
    if (me) { m.leapX = tx; m.leapZ = tz; m.leapT = dl; g.faceOf[m.id] = face; if (d === 'pounce') lunge(g, m, B, face); }       // (the view: the body goes to the spot)
    carry(Math.sqrt((tx - x) ** 2 + (tz - z) ** 2), dl); nova(); return { face }; }
  if (d === 'roll') { const M = MV.roll, len = Math.min(k ? 9 : R, M.range); t = densestTo(g, x, z, len, 2.5); if (t >= 0) face = atan2(e.x[t] - x, e.z[t] - z); else if (me || !fixed) return false;
    const fx = ux(), fz = uz(), w = M.w * sz; if (me) lunge(g, m, B, face);
    each(g, x + fx * len / 2, z + fz * len / 2, len / 2 + w, skip, j => { const ax = e.x[j] - x, az = e.z[j] - z, al = ax * fx + az * fz, pe = ax * fz - az * fx; if (al > -0.5 && al < len && Math.abs(pe) < w) { hit(g, B, k, j, ctx); if (e.alive[j] && !e.ace[j]) knock(g, j, pe > 0 ? fz : -fz, pe > 0 ? -fx : fx, M.knock); } });       // each one in its path is thrown aside
    spLine(g, B, k, x, z, fx, fz, len, w, ctx); addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.3, z, x2: x + fx * len, y2: y + 0.3, z2: z + fz * len, dur: 0.2, color: col, seed: (g.t * 60) | 0 }); carry(len, 0.25); nova(); return { face }; }
  if (d === 'tail') { const M = MV.tail, r = (k ? M.layer : (q.radius || M.radius)) * sz; let any = false; each(g, x, z, r, skip, () => { any = true; }); if (!any && me) return false;
    if (me) lunge(g, m, B, face);
    each(g, x, z, r, skip, (j, dx, dz) => { hit(g, B, k, j, ctx); if (e.alive[j] && !e.ace[j]) knock(g, j, dx, dz, M.knock); });
    spHit(g, B, k, x, z, r, ctx, 1); addFx(g, { type: 'ring', owner: 0, el: L.el, x, y, z, r, dur: 0.25, color: col }); if (!k) g.emit('swipe', x, z, 0); nova(); return { face }; }
  if (d === 'spit') { const M = MV.spit; if (pick(k ? 9 : R) < 0) return false; const tx = e.x[t], tz = e.z[t], dist = Math.sqrt((tx - x) ** 2 + (tz - z) ** 2), fl = Math.min(0.5, dist / (q.speed || M.speed)), r = (q.splash || M.splash) * sz;
    fusionState(g).q.push({ t: g.t + fl, kind: 'burst', B, k, x: tx, z: tz, r, lvl, sc: ctx.sc, lp: ctx.lp, shard: ctx.shard, own: ctx.own, sx: x, sz: z });
    addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.5, z, x2: tx, y2: e.y[t] + 0.9, z2: tz, dur: fl, color: col, seed: t }); if (me) g.faceOf[m.id] = face; carry(dist, fl); nova(); return { face }; }
  if (d === 'swarm') { const M = MV.swarm; if (pick(k ? 9 : R) < 0) return false; const n = k ? 2 : (q.n || M.n); for (let s = 0; s < n; s++) helper(g, B, x + sin(face + s * 2.1) * 0.8, z + cos(face + s * 2.1) * 0.8, ctx, ctx.own, 'swarm', 0, k);
    if (me) g.faceOf[m.id] = face; nova(); return { face }; }
  if (d === 'quills') { const M = MV.quills, rr = (q.range || M.range) * sz; let any = false; each(g, x, z, rr, skip, () => { any = true; }); if (!any && me) return false;
    for (let s = 0; s < M.n; s++) { const a = face + s * 6.2832 / M.n, fx = sin(a), fz = cos(a); let best = -1, bd = 1e9;
      each(g, x + fx * rr / 2, z + fz * rr / 2, rr / 2 + 1, skip, j => { const ax = e.x[j] - x, az = e.z[j] - z, al = ax * fx + az * fz; if (al > 0 && al < rr && Math.abs(ax * fz - az * fx) < M.w && al < bd) { bd = al; best = j; } });
      if (best >= 0) hit(g, B, k, best, ctx, M.share); addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.4, z, x2: x + fx * rr, y2: y + 0.4, z2: z + fz * rr, dur: 0.12, color: col, seed: s }); }
    spHit(g, B, k, x, z, rr, ctx, M.share); nova(); return { face }; }
  if (d === 'mark') { const pick = []; each(g, x, z, k ? 8 : R, skip, (j, dx, dz) => { if (e.mark[j] <= 0) pick.push([dx * dx + dz * dz, j]); }); if (!pick.length) return false; pick.sort((a, b) => a[0] - b[0]);
    for (const [, j] of pick.slice(0, k ? 3 : q.marks)) { teachMark(g, j); e.mark[j] = (MARKS.duration + (g.mods ? g.mods.markDur : 0)) * lingerK(g); addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.4, z, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.12, color: col, seed: j }); hit(g, B, k, j, ctx); } nova(); return { face }; }
  if (d === 'breath') { if (aim(R) < 0 && me) return false; const fx = ux(), fz = uz(), ca = cos((q.arc || 60) / 2 * 0.0174533);
    each(g, x, z, R, skip, (j, dx, dz) => { const dd = Math.sqrt(dx * dx + dz * dz) || 1; if ((dx * fx + dz * fz) / dd > ca) hit(g, B, k, j, ctx); }); spLine(g, B, k, x, z, fx, fz, R, R * 0.5, ctx); addFx(g, { type: 'fan', owner: 0, el: L.el, x, y, z, r: R, arc: q.arc || 60, dx: fx, dz: fz, dur: 0.25, color: col }); carry(R, 0); nova(); return { face }; }
  if (d === 'plant') {       // a Totem (lab sim.js cast 'plant'): it stands where it is planted and pulses from fusionTick
    const TT = F.totem, S = fusionState(g), own = ctx.own; let px = x, pz = z;
    if (me) { for (const o of S.totems) if (o.own === own && o.k === 0) return false; if (nearestTo(g, x, z, TT.find, -1, B) < 0) return false; const f = facing(g, m, face); px = x + sin(f) * TT.ahead; pz = z + cos(f) * TT.ahead; }       // the summon's own: one at a time, ahead of it, once anything is near
    else { let n = 0; for (const o of S.totems) if (o.own === own) n++; if (n >= TT.cap) return false; }
    const T = { x: px, z: pz, t: k ? TT.layerLife : TT.life, life: k ? TT.layerLife : TT.life, cd: 0, B, k, r: (q.radius || 5) * sz, rate: k ? TT.layerRate : q.cd, lvl, own, lp: ctx.lp, shard: ctx.shard, el: L.el };
    S.totems.push(T); g.emit('fxtotem', px, pz, 0, T); nova(); return { face }; }       // (the view draws it: 0 planted, 1 a pulse)
  if (d === 'pulse') { const r = (q.radius || 5) * sz; let any = false; each(g, x, z, r, skip, () => { any = true; }); if (!any && me) return false; addFx(g, { type: 'ring', owner: 0, el: L.el, x, y, z, r, dur: 0.35, color: col }); each(g, x, z, r, skip, j => hit(g, B, k, j, ctx)); spHit(g, B, k, x, z, r, ctx, 1); groundLink(g, B, k, x, z, r, ctx); nova(); return { face }; }
  // claws: from the summon, a real melee swipe in front with a lunge and a knock (a velocity, not a jump); as a later layer, phantom claws rake all round the point.
  // It swings only at an enemy within its reach (until 11 Dec it aimed 0.6 m further than it hit, so most swings at an enemy coming in met nothing)
  const C = F.claw, lk = !k && g.v2 ? lungeMul(g) : 1, r = (k ? C.layerRange : C.range) * (B.size || 1) * lk, arc = k ? 6.3 : C.arc;       // Lunge Spur: 40% farther (ITEM-10, 12 Dec), through everything in the arc
  if (!k) { if (aim(r) < 0 && me) return false; if (m) { m.lunge = C.lunge; m.lungeK = lk; m.lungeX = ux(); m.lungeZ = uz(); g.faceOf[m.id] = face; if (B.riders.includes('blood')) { if (g.p && !g.god) g.p.hp = Math.max(1, g.p.hp - F.rider.bloodCost); g.emit('fxrider', m.x, m.z, face, 'blood'); } } }       // blood: the summon's own claw costs 1 LP (never the last)
  const fx = ux(), fz = uz(), ca = cos(arc / 2);
  each(g, x, z, r, skip, (j, dx, dz) => { const dd = Math.sqrt(dx * dx + dz * dz) || 1; if (arc < 6.2 && (dx * fx + dz * fz) / dd < ca) return; hit(g, B, k, j, ctx, j === t ? 1 : 0.7); if (e.alive[j] && !e.ace[j]) knock(g, j, dx, dz, k ? C.layerKnock : C.knock); });
  if (!k) eachSpecial(g, x, z, r, sp => g.damageSpecial(sp, q.dmg * B.mult * lvl * ctx.sc, x, z, { elem: el }));
  addFx(g, arc < 6.2 ? { type: 'fan', owner: 0, el: L.el, x, y, z, r, arc: arc * 57.2958, dx: fx, dz: fz, dur: 0.2, color: col } : { type: 'ring', owner: 0, el: L.el, x, y, z, r, dur: 0.25, color: col });
  if (!k) g.emit('swipe', x, z, 0);
  nova(); return { face };
}
// Prism Lens: the elements of the summons beside this one in the Monster Zones
export function prismOf(g, m) { const M = g.field.monsters, i = M.indexOf(m); let b = 0; for (const q of [M[i - 1], M[i + 1]]) if (q) for (const el of (buildOf(q.id).els || [])) b |= bit(el); return b; }
// one of the four hand-made starters attacks by its own card (its wake, burst, ring and marks are kept); its hits still join the rule: they apply the element's status and can react (Bible ELEM-16)
export function openCast(g, m) { const B = buildFor(g, m.id); return S0(g, { lvl: lvlOf(m), sc: 1, per: [], lp: 0, shard: 0, B }); }
function S0(g, H) { const S = fusionState(g), h = S.ci; S.casts[h] = H; S.ci = (S.ci + 1) % 256; return h; }

// ---- a summon that is a Fusion attacks by the rule, with its forms. Returns false when it found nothing to hit (it tries again next tick).
export function fusionAttack(g, m) { const o0 = g.fxOwn, c0 = g.fxCasting; g.fxOwn = m; g.fxCasting = m; traitCastStart(g, m); try { return attackAs(g, m); } finally { g.fxOwn = o0; g.fxCasting = c0; traitCastEnd(g); } }       // fxOwn: whose casts these are (a form's copies and the satellites too), so each summon's totems are its own
// ---- the four the game began with keep their card's level extras on their new move (Bible ELEM-16; src/data/cards.js fx): the Lance's pierce, length and end burst,
// the Spit's marks, the Swarm's damage and speed, the Breath's longer cone and second puff (count). The ember strip and the Seal Ring stay in src/sim/monsters.js (param wake, ring).
const LVX = new WeakMap(), LVMAP = { length: 'range', splash: 'range', dmg: 'dmg', pierce: 'pierce', speed: 'speed', burst: 'burst' };
function starterLv(B, m) {
  const D = MONSTERS[m.id], L = B.chain[0]; if (!D || !D.joins || !L.sig || !D.fx) return B;
  const lv = m.level || 1; let T = LVX.get(B); if (!T) LVX.set(B, T = {}); if (T[lv]) return T[lv];
  const q = Object.assign({}, L.q), A = D.attack; let marks = A.marks || 0, puff = A.count || 1;
  for (const l of Object.keys(D.fx)) if (lv >= +l) for (const k of Object.keys(D.fx[l])) { const v = D.fx[l][k];
    if (LVMAP[k]) q[LVMAP[k]] = (q[LVMAP[k]] || 0) + v; else if (k === 'marks') marks += v; else if (k === 'count') puff += v; }
  if (marks) q.marks = marks; if (puff > 1) q.puff = puff;
  const chain = B.chain.slice(); chain[0] = Object.assign({}, L, { q });
  return (T[lv] = Object.assign({}, B, { chain }));
}
// ---- a remade attack never stands idle by a boss or an elite (the specials, g.sp; the horde targets above are only g.en). With no enemy of the horde in its reach it
// aims at the nearest special in reach; a build that marks (the Rune Newt's card) marks an unmarked one first even with the horde round it (fix list part 5, item 9).
// A sleeper and a park's foe that is not fighting yet are left alone (the duelist wakes the one, chooses the other). An old shape keeps its old aim until its element switches.
function reachOf(g, B, m) { const L = B.chain[0], q = L.q, d = L.d, M = MV[d] || {}, RM = g.curRM, sz = (B.size || 1) * (RM && RM.size ? 1 + RM.size : 1);
  const R = (q.range || 10) * sz * (g.reachK || 1) * (RM && RM.reach ? 1 + RM.reach : 1) * (m.tReach ? 1 + m.tReach : 1);       // the same reach as cast's
  if (d === 'bite' || d === 'sting' || d === 'grab') return (q.reach || M.reach) * (B.size || 1);
  if (d === 'tail') return (q.radius || M.radius) * sz; if (d === 'pulse') return (q.radius || 5) * sz; if (d === 'quills') return (q.range || M.range) * sz;
  if (d === 'roll') return Math.min(R, M.range); if (d === 'charge') return Math.min(R, 8); if (d === 'seeker') return R * 1.4;
  if (d === 'plant') return F.totem.ahead + (q.radius || 5) * sz; if (d === 'slash') return F.claw.range * (B.size || 1);
  return R; }
function bossAim(g, B, m, x, z) {
  if (!g.sp.length) return null; const r = reachOf(g, B, m), mk = !!B.T.mark; let best = null, bd = Infinity, free = null, fd = Infinity;
  for (const sp of g.sp) { if (!sp.alive || sp.dead || sp.asleep || (sp.park && !sp.park.eng)) continue; const dx = sp.x - x, dz = sp.z - z, d = dx * dx + dz * dz, rr = r + (sp.radius || 1); if (d >= rr * rr) continue;
    if (d < bd) { bd = d; best = sp; } if (mk && !(sp.mark > 0) && d < fd) { fd = d; free = sp; } }
  if (free) return free; if (!best || nearestTo(g, x, z, r, -1, B) >= 0) return null; return best; }
function bossCast(g, B, m, sp, x, y, z, lvl, sc) {
  const L = B.chain[0], q = L.q, d = L.d, M = MV[d] || {}, col = COL[L.el], face = atan2(sp.x - x, sp.z - z), sy = (sp.y || heightAt(sp.x, sp.z)) + 1, S = fusionState(g);
  const ctx = { lvl, sc: sc || 1, per: [], lp: 0, shard: 0, own: m, sx: x, sz: z }, dist = Math.sqrt((sp.x - x) ** 2 + (sp.z - z) ** 2);
  if (d === 'plant') { const TT = F.totem; for (const o of S.totems) if (o.own === m && o.k === 0) return false; const px = x + sin(face) * TT.ahead, pz = z + cos(face) * TT.ahead;       // the Totem goes down between it and the boss
    const T = { x: px, z: pz, t: TT.life, life: TT.life, cd: 0, B, k: 0, r: (q.radius || 5) * (B.size || 1), rate: q.cd, lvl, own: m, lp: 0, shard: 0, el: L.el }; S.totems.push(T); g.emit('fxtotem', px, pz, 0, T); g.faceOf[m.id] = face; return { face }; }
  g.faceOf[m.id] = face; if (B.T.mark) sp.mark = Math.max(sp.mark || 0, MARKS.duration * lingerK(g));
  if (CROWDED[d] || d === 'spit') {       // a Mortar, a Dive, a Fall, an Eruption and a Spit land on the boss as they land on a group: the same burst, the same delay
    const dl = d === 'lob' ? (q.flight || M.flight || 0.7) : d === 'burrow' ? 0.3 : d === 'spit' ? Math.min(0.5, dist / (q.speed || M.speed)) : d === 'drop' || d === 'dive' ? M.delay : 0.35, r = (q.splash || q.radius || M.splash || M.radius || 3) * (B.size || 1);
    if (d === 'drop') addFx(g, { type: 'ring', owner: 0, el: L.el, x: sp.x, y: heightAt(sp.x, sp.z) + 0.15, z: sp.z, r, dur: dl, color: col });
    else if (d === 'dive') { m.leapX = sp.x; m.leapZ = sp.z; m.leapT = dl; }
    else addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.5, z, x2: sp.x, y2: sy, z2: sp.z, dur: Math.max(0.12, dl), color: col, seed: (g.t * 60) | 0 });
    S.q.push({ t: g.t + dl, kind: 'burst', B, k: 0, x: sp.x, z: sp.z, r, lvl, sc: ctx.sc, root: d === 'burrow' ? 0.6 : 0, lp: 0, shard: 0, own: m, sx: x, sz: z });
  } else {       // every other move lands its one hit on the boss (a Touch move lunges at it; the Warden's shield still blocks it from the front)
    g.damageSpecial(sp, q.dmg * B.mult * lvl * ctx.sc * riderMul(g, B), x, z, { elem: bit(L.el) });
    if (PAYS[d] || d === 'charge') { lunge(g, m, B, face); g.emit('swipe', x, z, 0); }
    addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.5, z, x2: sp.x, y2: sy, z2: sp.z, dur: 0.15, color: col, seed: (g.t * 60) | 0 });
  }
  if (B.chain.length > 1) later(g, B, 1, sp.x, sp.z, -1, ctx, F.layerDelay, 1, face, false);       // a Fusion's next layer goes off at the boss, as it would at its enemy
  return { face }; }
function attackAs(g, m) {
  let B = starterLv(buildFor(g, m.id), m), sc = 1, nx = null; if (B.tw.length) { nx = castTwists(g, B, m); B = nx.B; sc = nx.sc; }       // the twists that change this cast (copy, swap, count, store, absorb, build, beat, volley)
  if (g.fxBoostT > g.t && g.fxBoost !== m) sc *= TW.boost.mul;       // the boost twist: another summon's hit lit this one up
  const Fm = B.forms, lvl = lvlOf(m), d = B.chain[0].d, dir = DIRECTIONAL.includes(d), x = m.x, y = m.y - 0.6, z = m.z; let r;
  if (Fm.includes('Spiral')) { if (nearestTo(g, x, z, 30, -1) < 0) return false; const f = g.t * FORM.Spiral.turn; r = dir && d !== 'charge' ? cast(g, B, 0, x, y, z, -1, lvl, m, f, true, sc) : cast(g, B, 0, x + sin(f) * 4, y, z + cos(f) * 4, -1, lvl, null, f, true, sc); }       // a constant turning stream
  else { const sp = B.chain[0].sig ? bossAim(g, B, m, x, z) : null; r = sp ? bossCast(g, B, m, sp, x, y, z, lvl, sc) : cast(g, B, 0, x, y, z, -1, lvl, m, undefined, false, sc); }
  if (!r) return false; const f = r.face;
  if (B.tw.length) afterCast(g, B, m, f, lvl, sc, x, y, z, nx);
  if (Fm.includes('Volley')) for (const s of [-1, 1]) { if (dir) cast(g, B, 0, x, y, z, -1, lvl, null, f + s * FORM.Volley.spread, true, FORM.Volley.scale * sc); else cast(g, B, 0, x + cos(f) * s * FORM.Volley.side, y, z - sin(f) * s * FORM.Volley.side, -1, lvl, null, f, false, FORM.Volley.scale * sc); }       // three wide
  if (Fm.includes('Mirror')) { const px = x + sin(f) * FORM.Mirror.dist, pz = z + cos(f) * FORM.Mirror.dist; addFx(g, { type: 'ring', owner: 0, el: 'dark', x: px, y: heightAt(px, pz) + 0.3, z: pz, r: 1.4, dur: 0.3, color: 0xb26bff }); cast(g, B, 0, px, heightAt(px, pz) + 1.6, pz, -1, lvl, null, f + 3.1416, false, FORM.Mirror.scale * sc); }       // a phantom twin behind the crowd copies it
  if (Fm.includes('Storm')) { const list = []; each(g, x, z, 30, -1, j => list.push(j)); for (let s = 0; s < FORM.Storm.n && list.length; s++) { const j = list[Math.floor(g.rc() * list.length) % list.length], e = g.en; cast(g, B, 0, e.x[j] + (g.rc() - 0.5) * 3, e.y[j] + 6, e.z[j] + (g.rc() - 0.5) * 3, -1, lvl, null, g.rc() * 6.2832, dir, FORM.Storm.scale * sc); } }       // it also falls from the sky on three enemies
  // after the attack (lab tick): Twin-Core fires it again at 60%, the Earth keystone repeats it at 40%, the Wind keystone drags the crowd in
  if (B.chain[0].q.puff > 1) for (let s = 1; s < B.chain[0].q.puff; s++) fusionState(g).q.push({ t: g.t + TW.puff.gap * s, kind: 'again', B, m, lvl, sc });       // the Cinder Hatchling's second puff (its level 6)
  if (B.twin) fusionState(g).q.push({ t: g.t + F.twin.delay, kind: 'again', B, m, lvl, sc: F.twin.scale });
  if (keyOf(B, 'earth')) fusionState(g).q.push({ t: g.t + F.aftershock.delay, kind: 'again', B, m, lvl, sc: F.aftershock.scale });
  if (keyOf(B, 'wind')) each(g, x, z, F.eye.r, -1, (j, dx, dz) => { const d = Math.sqrt(dx * dx + dz * dz); if (d > F.eye.min) knock(g, j, -dx, -dz, d * F.eye.share * F.knockDecay); });
  if (Fm.includes('Orbit') && B.chain.length > 1) for (let s = 0; s < FORM.Orbit.n; s++) { const a = g.t * 1.8 + s * 2.0944, px = m.x + sin(a) * FORM.Orbit.r, pz = m.z + cos(a) * FORM.Orbit.r; if (nearestTo(g, px, pz, 14, -1) >= 0) cast(g, B, 1, px, m.y, pz, -1, lvl, null, a, false, FORM.Orbit.scale); }       // three satellites fire the later layers
  return true;
}
export const fusionCd = m => buildOf(m.id).cd;

// ---- the show-stopper meter and its moves ----
// FUS-15: one show-stopper for each Fusion on the field, made of all its elements at once (its Attack Fusion): the elements fire together in the order they were fused, each carrying the statuses of the ones fused before it.
// A Fusion that carries four elements plays its God Attack instead (FUS-23, godAttack below). The Fusions play one after another, stopperGap apart, in zone order.
function stoppers(g, S) {
  const fs = []; for (const m of g.field.monsters) { if (!m || !FUSIONS[m.id]) continue; const B = buildFor(g, m.id); fs.push({ m, B, P: B.chain[0].q.dmg * B.mult * lvlOf(m) * F.stopperMul }); }
  if (!fs.length) return false;
  S.meter = 0; S.stopperNames = []; let t = g.t + 0.35, god = false; tf(g, 'tfStoppers');
  fs.forEach((f, zone) => {
    const B = f.B, els = (B.order || B.els).slice(), isGod = g.v2 ? godAt(g, els.length) : els.length >= F.god.elements, names = els.map(e => STOPPERS[e]); S.stopperNames.push(names.join(' + ')); god = god || isGod; S.stoppers++;
    const dur = isGod ? (g.v2 ? godDur(g, F.god.dur) : F.god.dur) : F.stopperGap;       // Eclipse Crown: three elements make a God Attack, 2 s long
    S.q.push({ t, kind: 'stopper', els, P: f.P, rank: B.rank, B, god: isGod, fusion: f.m.id, zone });
    g.event('showstopper', { fusion: f.m.id, zone, name: B.name, els, names, order: els.slice(), rank: B.rank, god: isGod, lead: B.chain[0].d, carry: els.map((el, k) => ({ el, carries: els.slice(0, k) })), at: t, dur, power: f.P, radius: isGod ? CFG.spawn.max : 0 });
    t += dur; });
  g.event('banner', (god ? 'God Attack: ' : '') + S.stopperNames.join(' + '));
  S.stopUntil = t + 1; return true;
}
// B: the show-stopper's build, so a survivor takes the move's element (lab ult hurt)
function hurtAll(g, x, z, r, n, el, then, B, carry) { const e = g.en; each(g, x, z, r, -1, (j, dx, dz) => { damageEnemy(g, j, n, { elem: bit(el), noChain: true }); if (e.alive[j] && B) { for (const c of carry || []) status(g, j, c, B, 1, 1); status(g, j, el, B, 1, 1); } if (e.alive[j] && then) then(j, dx, dz); }); eachSpecial(g, x, z, r, sp => g.damageSpecial(sp, n, x, z, { area: true, elem: bit(el) })); }
function stopperMove(g, S, ev) {
  const p = g.p, e = g.en, el = ev.el, P = ev.P, col = COL[el], ring = (x, z, r) => addFx(g, { type: 'ring', owner: 0, el, x, y: heightAt(x, z) + 0.3, z, r, dur: 0.5, color: col });
  const randomEnemy = () => { const list = []; each(g, p.x, p.z, 30, -1, j => list.push(j)); return list.length ? list[Math.floor(g.rc() * list.length) % list.length] : -1; };
  if (el === 'fire') for (let j = 0; j < 7 + ev.rank * 2; j++) S.q.push({ t: g.t + j * 0.13, kind: 'hitAt', B: ev.B, el, n: P, r: 4.5, pick: 1 });       // Meteor Rain
  else if (el === 'ice') for (let w = 0; w < 3; w++) S.q.push({ t: g.t + w * 0.28, kind: 'ringAt', B: ev.B, el, n: P, R: 5 + w * 5.5, root: 2.5 });       // Glacier
  else if (el === 'lightning') for (let j = 0; j < 10 + ev.rank * 2; j++) S.q.push({ t: g.t + j * 0.1, kind: 'hitAt', B: ev.B, el, n: P * 1.2, r: 2.5, pick: 1, mark: 1 });       // Thunderstorm
  else if (el === 'poison') { S.zones.push({ x: p.x, z: p.z, r: 11, t: 5, dps: P * 0.5, el, B: null, lvl: 1, src: 'show-stopper' }); ring(p.x, p.z, 11); each(g, p.x, p.z, 11, -1, j => { S.venom[j] = Math.max(S.venom[j], 10); S.el[j] |= bit('poison'); S.elT[j * 8 + EI.poison] = F.poisonT; track(S, j); }); }       // Plague Bloom
  else if (el === 'wind') { each(g, p.x, p.z, 24, -1, (j, dx, dz) => knock(g, j, -dx + dz * 0.6, -dz - dx * 0.6, 14)); S.q.push({ t: g.t + 1.2, kind: 'ringAt', B: ev.B, el, n: P * 1.5, R: 0, r: 8, knock: 12 }); }       // Cyclone: drawn in, then blown out
  else if (el === 'earth') { const a0 = g.rc() * 6; for (let l = 0; l < 5; l++) for (let s = 0; s < 10; s++) S.q.push({ t: g.t + s * 0.05, kind: 'hitAt', B: ev.B, el, n: P * 1.3 / 3, r: 2.4, x: p.x + sin(a0 + l * 1.2566) * (2.5 + s * 1.9), z: p.z + cos(a0 + l * 1.2566) * (2.5 + s * 1.9), root: 2 }); }       // Faultline
  else if (el === 'light') { const a0 = g.faceYaw || 0; for (let j = 0; j < 18; j++) S.q.push({ t: g.t + j * 0.07, kind: 'beamAt', B: ev.B, el, n: P * 0.8, a: a0 + j * 0.349 }); }       // Sunlance
  else { each(g, p.x, p.z, 30, -1, j => { S.el[j] |= bit('dark'); S.elT[j * 8 + EI.dark] = 6; track(S, j); }); S.q.push({ t: g.t + 1, kind: 'ringAt', B: ev.B, el, n: P * 1.5, R: 0, r: 26, pull: 1 }); }       // Eclipse
  void e; void randomEnemy;
}
// every element of the Fusion at once, in fuse order: element k fires its move and carries the statuses of the k elements fused before it (ev.carry on each queued hit)
function playStopper(g, S, ev) {
  const W = ev.god ? F.god.lead : null;
  ev.els.forEach((el, k) => { const n0 = S.q.length; stopperMove(g, S, { ...ev, el, P: ev.P * (W ? W[Math.min(k, W.length - 1)] : 1) }); const carry = ev.els.slice(0, k); for (let q = n0; q < S.q.length; q++) S.q[q].carry = carry; });
}
// FUS-23: the God Attack of a Fusion that carries four elements. For F.god.dur seconds it lifts ELEM-02's limits (one reaction per enemy a second, four a second for the build, only the strongest ground zone hurts)
// and ELEM-09's (the reaction loop's own wait), and every enemy within the spawn ring (CFG.spawn.max, the sim's edge of the screen) takes a hit of every element, in fuse order. The first element leads (F.god.lead);
// the order sets what leads and what carries what, so the same four elements fused in another order play another attack.
function godAttack(g, S, ev) {
  S.godUntil = g.t + (g.v2 ? godDur(g, F.god.dur) : F.god.dur); S.gods = (S.gods | 0) + 1; const R = CFG.spawn.max, p = g.p;
  ev.els.forEach((el, k) => S.q.push({ t: g.t + k * F.god.stagger, kind: 'godAll', B: ev.B, el, n: ev.P * F.god.all * F.god.lead[Math.min(k, F.god.lead.length - 1)], R, carry: ev.els.slice(0, k) }));
  playStopper(g, S, ev); void p;
}
function runEvent(g, S, ev) {
  const p = g.p, e = g.en;
  if (ev.kind === 'again') { const m = ev.m; if (m && g.field.monsters.includes(m)) cast(g, ev.B, 0, m.x, m.y - 0.6, m.z, -1, ev.lvl, m, undefined, false, ev.sc); return; }       // Twin-Core and Aftershock: the summon's own attack again, aimed afresh
  if (ev.kind === 'rxArc') { let px = ev.x, pz = ev.z; g.emit('reaction2', ev.x, ev.z, 0, 'Magnetise'); g.inReact = 1; each(g, ev.x, ev.z, ev.r, -1, j => { addFx(g, { type: 'bolt', owner: 0, el: 'lightning', x: px, y: heightAt(px, pz) + 1, z: pz, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.2, seed: j + 1, w: 0.1 }); px = e.x[j]; pz = e.z[j]; damageEnemy(g, j, ev.n, { elem: bit('lightning') | bit('earth'), noChain: true }); }); g.inReact = 0; return; }       // Magnetise's arc through the clump (D2)
  if (ev.kind === 'layer') { g.castTag = (ev.lp ? 1 : 0) | (ev.shard ? 2 : 0); g.fxOwn = ev.own; const r = cast(g, ev.B, ev.k, ev.x, heightAt(ev.x, ev.z) + 1, ev.z, ev.skip, ev.lvl, null, ev.face, ev.fixed, ev.sc); g.castTag = 0; g.fxOwn = undefined;
    if (r && ev.k >= 1) g.emit('payload', ev.x, ev.z, ev.k, ev.B.id); return; }       // a later layer went off: its move's sound plays now (src/view/sound-director.js payload)
  if (ev.kind === 'burst') { traitDrift(g, ev, COL.wind); const ctx = { lvl: ev.lvl, sc: ev.sc || 1, per: [], lp: ev.lp, shard: ev.shard, knot: ev.knot, own: ev.own, sx: ev.sx, sz: ev.sz }, BD = ev.B.chain[ev.k].d; let stag = 0;
    if (ev.B.T && ev.B.T.crowd && CROWDED[BD]) { let n = 0; each(g, ev.x, ev.z, ev.r, -1, () => { n++; }); ctx.sc *= 1 + Math.min(TW.crowd.cap, TW.crowd.per * n); if (ev.B.chain[ev.k].el === 'earth') stag = Math.min(TW.crowd.stagCap, TW.crowd.stag * n); }       /* the crowd twist on a move that already aims at the densest group: the bigger the group it lands in, the harder (an Earth one Staggers longer) */
    addFx(g, { type: 'ring', owner: 0, el: ev.B.chain[ev.k].el, x: ev.x, y: heightAt(ev.x, ev.z) + 0.3, z: ev.z, r: ev.r, dur: 0.35, color: COL[ev.B.chain[ev.k].el] }); each(g, ev.x, ev.z, ev.r, -1, (j, dx, dz) => { if (ev.root) e.root[j] = Math.max(e.root[j], ev.root * holdK(g)); hit(g, ev.B, ev.k, j, ctx); if (stag && e.alive[j] && e.root[j] > 0) e.root[j] += stag * holdK(g); if (ev.knock && e.alive[j] && !e.ace[j]) knock(g, j, dx, dz, ev.knock); }); spHit(g, ev.B, ev.k, ev.x, ev.z, ev.r, ctx, 1); return; }
  if (ev.kind === 'twring') { burstAt(g, ev.B, ev.k, ev.x, ev.z, ev.r, { lvl: ev.lvl, sc: ev.sc, own: ev.own }, ev.share, -1); return; }       // an echo or a fuse going off
  if (ev.kind === 'swallow') { const sub = { lvl: ev.lvl, sc: ev.sc, per: [], sub: 1, own: ev.own }; for (const j of ev.ids) if (e.alive[j]) { e.cc[j] = 0; knock(g, j, ev.fx, ev.fz, TW.swallow.throw); hit(g, ev.B, ev.k, j, sub, TW.swallow.share); } return; }       // spat back out along the attack, as a hit
  if (ev.kind === 'stopper') { g.emit('stopper', g.p.x, g.p.z, ev.zone | 0, ev.god ? 1 : 0); if (ev.god) godAttack(g, S, ev); else playStopper(g, S, ev); return; }
  if (ev.kind === 'godAll') { addFx(g, { type: 'ring', owner: 0, el: ev.el, x: p.x, y: p.y + 0.3, z: p.z, r: ev.R, dur: 0.6, color: COL[ev.el] }); hurtAll(g, p.x, p.z, ev.R, ev.n, ev.el, null, ev.B, ev.carry); return; }
  let x = ev.x, z = ev.z;
  if (ev.pick) { const list = []; each(g, p.x, p.z, 30, -1, j => list.push(j)); if (!list.length) return; const j = list[Math.floor(g.rc() * list.length) % list.length]; x = e.x[j]; z = e.z[j]; if (ev.mark) { teachMark(g, j); e.mark[j] = MARKS.duration * lingerK(g); } }
  if (ev.kind === 'hitAt') { addFx(g, { type: 'ring', owner: 0, el: ev.el, x, y: heightAt(x, z) + 0.3, z, r: ev.r, dur: 0.4, color: COL[ev.el] }); hurtAll(g, x, z, ev.r, ev.n, ev.el, ev.root ? j => { e.root[j] = Math.max(e.root[j], ev.root * holdK(g)); } : null, ev.B, ev.carry); return; }
  if (ev.kind === 'ringAt') { const R = ev.R, r = ev.r || R + 3;
    addFx(g, { type: 'ring', owner: 0, el: ev.el, x: p.x, y: p.y + 0.3, z: p.z, r: R || r, dur: 0.45, color: COL[ev.el] });
    hurtAll(g, p.x, p.z, r, ev.n, ev.el, (j, dx, dz) => { if (R) { const d = Math.sqrt(dx * dx + dz * dz); if (Math.abs(d - R) > 3) return; } if (ev.root) e.root[j] = Math.max(e.root[j], ev.root * holdK(g)); if (ev.knock) knock(g, j, dx, dz, ev.knock); if (ev.pull) knock(g, j, -dx, -dz, 10); }, ev.B, ev.carry); return; }
  if (ev.kind === 'beamAt') { const ux = sin(ev.a), uz = cos(ev.a); addFx(g, { type: 'bolt', owner: 0, el: ev.el, x: p.x, y: p.y + 1, z: p.z, x2: p.x + ux * 24, y2: p.y + 1, z2: p.z + uz * 24, dur: 0.18, color: COL[ev.el], seed: (ev.a * 100) | 0 });
    each(g, p.x + ux * 12, p.z + uz * 12, 13.8, -1, j => { const ax = e.x[j] - p.x, az = e.z[j] - p.z, al = ax * ux + az * uz, pe = Math.abs(ax * uz - az * ux); if (al > 0 && al < 24 && pe < 1.8) { damageEnemy(g, j, ev.n, { elem: bit(ev.el), noChain: true }); if (ev.B && e.alive[j]) { for (const c of ev.carry || []) status(g, j, c, ev.B, 1, 1); status(g, j, ev.el, ev.B, 1, 1); } } }); }
}

// ---- the remade attacks: moves and twists (src/data/moves.js MV, TW; the owner's yes, 11 Dec) ----
// A build carries the twists of every base summon in it (B.tw, and B.T to look one up); both carry into a Fusion. A summon that kept its old attack carries none, so none of
// this runs for it. The twists that are an old rider under its own name (split, puddle, pull, heal, coin, blood, elite, laststand) run as riders above.
const ONE = { bite: 1, sting: 1, grab: 1, spit: 1, seeker: 1 }, CROWDED = { lob: 1, burrow: 1, dive: 1, drop: 1 };       // CROWDED: the moves that already aim at the densest group       // the one-enemy moves: pierce carries on behind the enemy
const PAYS = { slash: 1, bite: 1, sting: 1, grab: 1, pounce: 1, roll: 1, tail: 1 };       // the body goes there and pays the blood rider in its lunge
const subOf = ctx => ({ lvl: ctx.lvl, sc: ctx.sc || 1, per: [], sub: 1, own: ctx.own });       // a small extra hit: damage and element only
// the summon's lunge (a one-enemy move, a leap, a roll, a whip): the view throws the body at it; the blood rider costs 1 LP here
function lunge(g, m, B, face) { m.lunge = F.claw.lunge; m.lungeK = 1; m.lungeX = sin(face); m.lungeZ = cos(face); g.faceOf[m.id] = face;
  if (B.riders.includes('blood')) { if (g.p && !g.god) g.p.hp = Math.max(1, g.p.hp - F.rider.bloodCost); g.emit('fxrider', m.x, m.z, face, 'blood'); } }
// crowd control on an enemy (src/sim/enemies.js ccMove): an Ace never sleeps, flees or turns, and is held for less
export function putCC(g, i, kind, t, x, z, dmg) {
  const e = g.en; if (!e.alive[i] || !e.cc) return; if (e.ace[i]) { if (kind === CC.sleep || kind === CC.flee || kind === CC.turn || kind === CC.convert) return; t *= 0.4; }
  if (e.cc[i] && e.cc[i] !== kind && e.ccT[i] > t) return;       // a longer hold of another kind stands
  if (e.cc[i] !== kind || e.ccT[i] < t) e.ccT[i] = t; e.cc[i] = kind; e.ccX[i] = x || 0; e.ccZ[i] = z || 0; e.ccD[i] = dmg || 0; e.wind[i] = 0; if (e.st[i] === 1) e.st[i] = 0;
}
// a summon's target by its twists: the one it follows, the farthest, the densest group; else the nearest (marked first, Aces first with the elite rider)
function target(g, x, z, r, skip, B, own) {
  const T = B.T, e = g.en; if (!T || !(T.follow || T.far || T.crowd)) return nearestTo(g, x, z, r, skip, B);
  if (T.follow && own && own.fol >= 0 && e.alive[own.fol] && own.fol !== skip && (e.x[own.fol] - x) ** 2 + (e.z[own.fol] - z) ** 2 < r * r) return own.fol;
  let t = -1; if (T.far) { let bd = -1; each(g, x, z, r, skip, (j, dx, dz) => { const d = dx * dx + dz * dz; if (d > bd) { bd = d; t = j; } }); } else if (T.crowd) t = densestTo(g, x, z, r, TW.crowd.rad);
  if (t < 0) t = nearestTo(g, x, z, r, skip, B); if (T.follow && own) own.fol = t; return t;
}
// a ring of small hits (an echo, a fuse, a corpse, a trap, a shatter)
function burstAt(g, B, k, x, z, r, ctx, share, skip, el) { const L = B.chain[k], c = el || L.el, sub = subOf(ctx);
  addFx(g, { type: 'ring', owner: 0, el: c, x, y: heightAt(x, z) + 0.3, z, r, dur: 0.3, color: COL[c] }); each(g, x, z, r, skip, j => hit(g, B, k, j, sub, share));
  eachSpecial(g, x, z, r, sp => g.damageSpecial(sp, L.q.dmg * B.mult * ctx.lvl * (ctx.sc || 1) * share, x, z, { area: true, elem: bit(c) })); }
// a remade attack reaches a boss in its area too (an old shape that only touched the horde keeps doing that until its element switches)
function spHit(g, B, k, x, z, r, ctx, share) { const L = B.chain[k]; if (!L.sig || k) return; eachSpecial(g, x, z, r, sp => g.damageSpecial(sp, L.q.dmg * B.mult * ctx.lvl * (ctx.sc || 1) * share, x, z, { area: true, elem: bit(L.el) })); }
function spLine(g, B, k, x, z, fx, fz, len, w, ctx) { const L = B.chain[k]; if (!L.sig || k) return;
  for (const sp of g.sp) if (sp.alive && !sp.dead) { const ax = sp.x - x, az = sp.z - z, al = ax * fx + az * fz, rr = sp.radius || 1; if (al > -0.5 && al < len + rr && Math.abs(ax * fz - az * fx) < w + rr) g.damageSpecial(sp, L.q.dmg * B.mult * ctx.lvl * (ctx.sc || 1), x, z, { elem: bit(L.el) }); } }
// the twists that change how hard one hit lands
function twistMul(g, B, k, i, ctx) {
  const T = B.T, e = g.en, S = fusionState(g); let n = 1;
  if (T.execute && (e.root[i] > 0 || e.cc[i] === CC.stop || e.cc[i] === CC.sleep || S.kvx[i] * S.kvx[i] + S.kvz[i] * S.kvz[i] > TW.execute.stagger * TW.execute.stagger)) n *= TW.execute.mul;       // held, asleep, stunned or staggered
  if (ctx.sx !== undefined) { const ax = e.x[i] - ctx.sx, az = e.z[i] - ctx.sz, l = Math.sqrt(ax * ax + az * az) || 1;
    if (T.ambush && (sin(e.face[i]) * ax + cos(e.face[i]) * az) / l > TW.ambush.behind) n *= TW.ambush.mul;       // it faces away from where the hit came from
    if (T.grow) n *= 1 + TW.grow.k * Math.min(1, l / TW.grow.at); }       // harder the further it went
  if (T.fuse && k === 0 && !ctx.sub) n *= TW.fuse.now;       // the fuse lands light; its burst comes after
  return n;
}
// the link twist: a linked enemy shares what it takes with the rest of its link
function linkShare(g, S, i, n, el) { const G = S.lnkG[i], e = g.en; for (let q = 0; q < S.act.length; q++) { const j = S.act[q]; if (j !== i && S.lnkG[j] === G && S.lnkT[j] > 0 && e.alive[j]) damageEnemy(g, j, n * TW.link.share, { elem: bit(el), noChain: true, noCrit: true }); } }
const nearN = (g, x, z, r, skip, n) => { const nb = []; each(g, x, z, r, skip, (j, dx, dz) => nb.push([dx * dx + dz * dz, j])); nb.sort((a, b) => a[0] - b[0] || a[1] - b[1]); return nb.slice(0, n).map(v => v[1]); };
// one landed hit of a build with twists: Control and Hunt on the enemy; Path, Timing and Ground once a cast, from its first hit; the kill twists
function twistHit(g, B, k, i, x, z, ctx, n, dead) {
  const T = B.T, e = g.en, S = fusionState(g), L = B.chain[k], own = ctx.own, first = !ctx.tf, sx = ctx.sx === undefined ? x : ctx.sx, sz = ctx.sz === undefined ? z : ctx.sz, base = L.q.dmg * B.mult * ctx.lvl * (ctx.sc || 1), marked = e.mark[i] > 0;
  ctx.tf = 1;
  if (e.alive[i]) {
    if (T.hold) e.root[i] = Math.max(e.root[i], TW.hold.t * holdK(g));
    if (T.push && !e.ace[i]) knock(g, i, x - sx, z - sz, TW.push.speed);
    if (T.lift) putCC(g, i, CC.stop, TW.lift.t, 1, 0);       // (ccX 1: thrown up, for the view)
    if (T.stun) putCC(g, i, CC.stop, TW.stun.t);
    if (T.slow) e.slow[i] = Math.max(e.slow[i], TW.slow.t);
    if (T.sleep) putCC(g, i, CC.sleep, TW.sleep.t);
    if (T.fear) putCC(g, i, CC.flee, TW.fear.t);
    if (T.blind) { const a = atan2(x - sx, z - sz) + 1.5708; putCC(g, i, CC.wander, TW.blind.t, sin(a), cos(a)); }
    if (T.confuse) putCC(g, i, CC.turn, TW.confuse.t, 0, 0, base * TW.confuse.share);
    if (T.convert && own && !(own.cvT > g.t)) { own.cvT = g.t + TW.convert.t; putCC(g, i, CC.convert, TW.convert.t, 0, 0, base * TW.convert.share); }       // one on your side at a time
    if (T.interrupt && (e.wind[i] !== 0 || e.st[i] === 1)) { e.wind[i] = 0; e.st[i] = 0; e.atk[i] = Math.max(e.atk[i], 0.5); }
    if (T.mark && (!L.q.marks || first)) { teachMark(g, i); e.mark[i] = Math.max(e.mark[i], MARKS.duration * lingerK(g)); if (L.q.marks > 1) for (const j of nearN(g, x, z, TW.mark.r, i, L.q.marks - 1)) { teachMark(g, j); e.mark[j] = Math.max(e.mark[j], MARKS.duration * lingerK(g)); } }       // the Rune Newt spits its card's marks (3, more by level) round the one it hit
    if (T.shred) { S.shred[i] = TW.shred.t; if (e.brace[i]) e.brace[i] = 0; track(S, i); }
    if (T.shatter && (S.el[i] & bit('ice')) && e.root[i] > 0) { e.root[i] = 0; burstAt(g, B, k, x, z, TW.shatter.r, ctx, TW.shatter.share, i, 'ice'); }
    if (T.trigger && marked) { e.mark[i] = 0; burstAt(g, B, k, x, z, TW.trigger.r, ctx, TW.trigger.share, -1); for (const v of S.q) if (v.fuse && (v.x - x) ** 2 + (v.z - z) ** 2 < 9) v.t = g.t; }       // sets off a mark and the fuses near it
    if (T.deep) for (let s = 1; s < TW.deep.n && e.alive[i]; s++) status(g, i, L.el, B, 2, ctx.lvl);
    if (T.spread) for (const j of nearN(g, x, z, TW.spread.r, i, TW.spread.n)) status(g, j, L.el, B, 1, ctx.lvl);
    if (T.cleanse) { const o = S.el[i] & ~bit(L.el); if (o) { let c = 0; for (let q = 0; q < 8; q++) if (o & (1 << q)) { c++; S.elT[i * 8 + q] = 0; } S.el[i] &= ~o; if (o & bit('poison')) { S.venom[i] = 0; S.venomAcc[i] = 0; }
      damageEnemy(g, i, base * TW.cleanse.share * c, { elem: bit(L.el), noChain: true }); if (g.p && g.p.maxHp) healP(g, g.p.maxHp * TW.cleanse.heal * c, false); } }
    if (T.link && first && e.alive[i]) { const G = S.lnkN = S.lnkN + 1; for (const j of [i].concat(nearN(g, x, z, TW.link.r, i, TW.link.n))) { S.lnkG[j] = G; S.lnkT[j] = TW.link.t; track(S, j); } }
  }
  if (first && k === 0) {
    if (T.bounce) { let px = x, pz = z, sc = 1; const done = [i], sub = subOf(ctx);
      for (let h = 0; h < TW.bounce.n; h++) { let j = -1, bd = TW.bounce.r * TW.bounce.r; each(g, px, pz, TW.bounce.r, -1, (q, dx, dz) => { const d = dx * dx + dz * dz; if (d < bd && !done.includes(q)) { bd = d; j = q; } }); if (j < 0) break;
        sc *= TW.bounce.falloff; addFx(g, { type: 'bolt', owner: 0, el: L.el, x: px, y: heightAt(px, pz) + 1, z: pz, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.12, color: COL[L.el], seed: j }); px = e.x[j]; pz = e.z[j]; done.push(j); hit(g, B, k, j, sub, sc); } }
    if (T.pierce && L.d !== 'bolt') { const dx = x - sx, dz = z - sz, l = Math.sqrt(dx * dx + dz * dz) || 1, fx = dx / l, fz = dz / l, P = TW.pierce, sub = subOf(ctx);
      each(g, x + fx * P.behind / 2, z + fz * P.behind / 2, P.behind / 2 + 1, i, j => { const ax = e.x[j] - x, az = e.z[j] - z, al = ax * fx + az * fz; if (al > 0 && al < P.behind && Math.abs(ax * fz - az * fx) < 1) hit(g, B, k, j, sub, P.share); }); }
    if (T.echo) S.q.push({ t: g.t + TW.echo.delay, kind: 'twring', B, k, x, z, r: TW.echo.r, share: TW.echo.share, lvl: ctx.lvl, sc: ctx.sc || 1, own });
    if (T.fuse) S.q.push({ t: g.t + TW.fuse.delay, kind: 'twring', fuse: 1, B, k, x, z, r: TW.fuse.r, share: TW.fuse.burst, lvl: ctx.lvl, sc: ctx.sc || 1, own });
    if (T.time) { each(g, x, z, TW.time.r, -1, j => { e.slow[j] = Math.max(e.slow[j], TW.time.slow); }); putCC(g, i, CC.stop, TW.time.stop); }
    if (T.linger) S0z(g, { x, z, r: TW.linger.r, t: TW.linger.t, dps: base * TW.linger.share, el: L.el, B, lvl: ctx.lvl });
    if (T.wall) { const dx = x - sx, dz = z - sz, l = Math.sqrt(dx * dx + dz * dz) || 1; S.walls.push({ x, z, nx: dx / l, nz: dz / l, t: TW.wall.t, el: L.el }); g.emit('fxtwist', x, z, 0, 'wall'); }
    if (T.pit) S.zones.push({ x, z, r: TW.pit.r, t: TW.pit.t, dps: 0, el: L.el, B, lvl: ctx.lvl, pit: base * TW.pit.share, got: [] });
    if (T.weather) S.zones.push({ x, z, r: TW.weather.r, t: TW.weather.t, dps: 0, el: L.el, B: null, lvl: ctx.lvl, cloud: [L.el], slow: 1 });
    if (T.swallow) { const ids = []; each(g, x, z, TW.swallow.r, -1, j => { if (ids.length < TW.swallow.n && !e.ace[j]) { ids.push(j); putCC(g, j, CC.stop, TW.swallow.t); } });
      if (ids.length) S.q.push({ t: g.t + TW.swallow.t, kind: 'swallow', B, k, ids, fx: x - sx, fz: z - sz, lvl: ctx.lvl, sc: ctx.sc || 1, own }); }
  }
  if (dead) {
    if (T.corpse) burstAt(g, B, k, x, z, TW.corpse.r, ctx, TW.corpse.share, i);
    if (T.combo && own && !ctx.cb) { ctx.cb = 1; if (g.fxCasting === own) own.cmb = 1; else if (own.cd > 0) own.cd *= TW.combo.cut; }       // a kill brings the next attack sooner (src/sim/monsters.js)
    if (T.brood && own) helper(g, B, x, z, subOf(ctx), own, 'brood', 0, 0);
    if (T.loot && roll(g, TW.loot.chance, g.rc())) dropPickup(g, PICK_XP, x, heightAt(x, z) + 0.5, z, 1);
  }
  if (T.boost && own) { g.fxBoost = own; g.fxBoostT = g.t + TW.boost.t; }
}
// a small helper (a Swarm's cloud, an orbit, the brood): it flies to the nearest enemy and hits it, or circles its summon; the view draws it from 'fxhelper'
function helper(g, B, x, z, ctx, own, kind, a, k) {
  const S = fusionState(g), M = MV.swarm; let n = 0; for (const H of S.helpers) if (H.own === own) n++; if (n >= (kind === 'brood' ? TW.brood.cap : M.cap)) return;
  const orb = kind === 'orbit', H = { x, z, y: heightAt(x, z) + 1.5, B, k: k || 0, ctx, own, kind, t: orb ? TW.orbit.life : M.life, hits: orb ? 1e9 : M.hits, cd: 0, a: a || 0, el: B.chain[k || 0].el, share: orb ? TW.orbit.share : M.share };
  S.helpers.push(H); g.emit('fxhelper', x, z, 0, H);
}
// helpers, traps and walls, each tick
function groundTick(g, S, dt) {
  const e = g.en, cs = g.curSrc, gk = trowelK(g);       // Mason's Trowel: ground effects last 40% longer (they count down slower)
  for (const H of S.helpers) { H.t -= dt; H.cd -= dt; if (H.t <= 0) continue; const o = H.own; if (o && o.id && g.srcIndex) g.curSrc = g.srcIndex(o.id);
    if (H.kind === 'orbit') { if (!o || !g.field.monsters.includes(o)) { H.t = 0; continue; } H.a += TW.orbit.speed * dt; H.x = o.x + sin(H.a) * TW.orbit.r; H.z = o.z + cos(H.a) * TW.orbit.r; H.y = o.y;
      if (H.cd > 0) continue; let any = false; each(g, H.x, H.z, 1.2, -1, j => { any = true; hit(g, H.B, 0, j, H.ctx, H.share); }); if (any) H.cd = TW.orbit.every; continue; }
    const j = nearestTo(g, H.x, H.z, MV.swarm.seek, -1, H.B); if (j < 0) continue; const dx = e.x[j] - H.x, dz = e.z[j] - H.z, d = Math.sqrt(dx * dx + dz * dz) || 1, st = Math.min(d, MV.swarm.speed * dt);
    H.x += dx / d * st; H.z += dz / d * st; H.y = e.y[j] + 1;
    if (d < 1.1 && H.cd <= 0) { H.cd = MV.swarm.every; H.hits--; hit(g, H.B, H.k, j, H.ctx, H.share); if (H.hits <= 0) H.t = 0; } }
  if (S.helpers.length) S.helpers = S.helpers.filter(H => H.t > 0);
  g.teachGround = 1;       // traps and walls are ground effects (Mason's Trowel's task)
  for (const T of S.traps) { T.t -= dt * gk; if (T.t <= 0) continue; let any = false; each(g, T.x, T.z, TW.trap.near, -1, () => { any = true; }); if (!any) continue;
    T.t = 0; if (T.own && T.own.id && g.srcIndex) g.curSrc = g.srcIndex(T.own.id); burstAt(g, T.B, 0, T.x, T.z, TW.trap.r, T.ctx, TW.trap.share, -1); g.emit('fxtwist', T.x, T.z, 1, 'trap'); }
  if (S.traps.length) S.traps = S.traps.filter(T => T.t > 0);
  for (const W of S.walls) { W.t -= dt * gk; if (W.t <= 0) continue; const px = -W.nz, pz = W.nx, hl = TW.wall.len / 2, inW = (x, z) => { const ax = x - W.x, az = z - W.z; return Math.abs(ax * px + az * pz) < hl && Math.abs(ax * W.nx + az * W.nz) < TW.wall.w; };
    each(g, W.x, W.z, hl + 1, -1, j => { if (inW(e.x[j], e.z[j])) knock(g, j, W.nx, W.nz, TW.wall.push); });       // what walks into the wall is put back out on the far side
    if (g.eb) for (const b of g.eb) if (b.on && inW(b.x, b.z)) b.on = false; }       // and it stops shots
  if (S.walls.length) S.walls = S.walls.filter(W => W.t > 0);
  g.curSrc = cs;
}
const twOf = (g, m) => { if (!m || !(FUSIONS[m.id] && FUSIONS[m.id].from || MONSTERS[m.id])) return null; const B = buildFor(g, m.id); return B.tw && B.tw.length ? B : null; };
// the twists that act on their own each tick: store charges while idle, taunt draws the crowd, absorb and reflect take enemy shots
function twistTick(g, S, dt) {
  const e = g.en, p = g.p;
  for (const m of g.field.monsters) { const B = twOf(g, m); if (!B) continue; const T = B.T;
    if (T.store && (m.store || 0) < TW.store.cap && nearestTo(g, m.x, m.z, 20, -1) < 0) m.store = Math.min(TW.store.cap, (m.store || 0) + TW.store.idle * dt);
    if (T.taunt) { m.tauT = (m.tauT || 0) - dt; if (m.tauT <= 0) { m.tauT = TW.taunt.every; const at = [[m.x, m.z]]; for (const o of S.totems) if (o.own === m) at.push([o.x, o.z]);
      for (const [px, pz] of at) each(g, px, pz, TW.taunt.r * kitTaunt(g), -1, j => putCC(g, j, CC.lure, TW.taunt.t, px, pz)); g.emit('fxtwist', m.x, m.z, 0, 'taunt'); } }
    if ((T.absorb || T.reflect) && g.eb) for (const b of g.eb) { if (!b.on) continue; const r2 = TW.reflect.r * TW.reflect.r; if ((b.x - m.x) ** 2 + (b.z - m.z) ** 2 > r2 && (b.x - p.x) ** 2 + (b.z - p.z) ** 2 > r2) continue; b.on = false;
      if (T.reflect) { const j = nearestTo(g, b.x, b.z, 20, -1); if (j >= 0) { const cs = g.curSrc; if (g.srcIndex) g.curSrc = g.srcIndex(m.id); fireShot(g, KIND_FIRE, b.x, b.y, b.z, e.x[j], e.y[j] + 0.9, e.z[j], 30, 1, B.chain[0].q.dmg * B.mult * lvlOf(m), { flame: bit(B.chain[0].el) }); g.curSrc = cs; } }
      else m.abs = Math.min(TW.absorb.cap, (m.abs | 0) + 1);
      g.emit('fxtwist', b.x, b.z, 0, T.reflect ? 'reflect' : 'absorb'); }
  }
}
// the twists that answer a hit on the duelist (src/sim/game.js hurtPlayer): store charges, absorb soaks a share; thorns hurt what is near; revive saves one death a stage
function twistGuard(g, n) { if (!g.field) return n; for (const m of g.field.monsters) { const B = twOf(g, m); if (!B) continue; const T = B.T;
    if (T.store) m.store = Math.min(TW.store.cap, (m.store || 0) + TW.store.hurt);
    if (T.absorb && (m.abs | 0) < TW.absorb.cap) { m.abs = (m.abs | 0) + 1; n *= 1 - TW.absorb.cut; g.emit('fxtwist', m.x, m.z, 0, 'absorb'); } }
  return n; }
function twistThorns(g) { if (!g.field) return; for (const m of g.field.monsters) { const B = twOf(g, m); if (!B || !B.T.thorns) continue; const L = B.chain[0], n = L.q.dmg * B.mult * lvlOf(m) * TW.thorns.share, cs = g.curSrc; if (g.srcIndex) g.curSrc = g.srcIndex(m.id);
    each(g, g.p.x, g.p.z, TW.thorns.r, -1, j => damageEnemy(g, j, n, { elem: bit(L.el), noChain: true })); g.curSrc = cs; addFx(g, { type: 'ring', owner: 0, el: L.el, x: g.p.x, y: g.p.y + 0.3, z: g.p.z, r: TW.thorns.r, dur: 0.3, color: COL[L.el] }); } }
function twistSave(g) { if (!g.field || !g.p) return false; const k = g.stagesCleared | 0, R = g.fxRev || (g.fxRev = {}); if (R[k]) return false;
  for (const m of g.field.monsters) { const B = twOf(g, m); if (!B || !B.T.revive) continue; R[k] = 1; g.p.hp = g.p.maxHp * TW.revive.hp; g.emit('fxtwist', m.x, m.z, 0, 'revive'); const D = MONSTERS[m.id] || FUSIONS[m.id]; if (g.event) g.event('banner', (D ? D.name : 'A summon') + ' saves you from death.'); return true; }
  return false; }
function installTwistHooks(g) { g.fxGuard = twistGuard; g.fxThorns = twistThorns; g.fxSave = twistSave; g.fxDie = rxDie; }       // fxDie: Gild's coin and Ghostfire's jump, on any death
// on the music's beat (the sim's own beat clock; without one, the first quarter of each beat at the default tempo)
const beatNow = g => (g.beat ? Math.floor(g.beat.pos) % BEAT.sub === 0 : ((g.t * BEAT.bpm / 60) % 1) < TW.beat.win);
// copy: a neighbour summon's move, with this summon's element and numbers; swap: the element moves round with each attack
const CPY = new WeakMap(), SWP = new WeakMap();
function copyOf(B, N) { let T = CPY.get(B); if (!T) CPY.set(B, T = new Map()); let C = T.get(N.id); if (C) return C; const L = B.chain[0], NL = N.chain[0];
  C = Object.assign({}, B, { chain: [Object.assign({}, NL, { el: L.el, tw: L.tw, sig: L.sig, q: Object.assign({}, NL.q, { dmg: L.q.dmg, cd: L.q.cd, el: L.el }) })].concat(B.chain.slice(1)) }); T.set(N.id, C); return C; }
function swapOf(B, s) { let T = SWP.get(B); if (!T) SWP.set(B, T = []); if (T[s]) return T[s]; const L = B.chain[0], el = ELS[(EI[L.el] + s * 2) % 8];
  return T[s] = Object.assign({}, B, { chain: [Object.assign({}, L, { el, q: Object.assign({}, L.q, { el }) })].concat(B.chain.slice(1)) }); }
// before a cast: the twists that change it (read only; afterCast spends the charges once it fired)
function castTwists(g, B, m) {
  const T = B.T; let sc = 1, bld = 0;
  if (T.copy) { const M = g.field.monsters, i = M.indexOf(m), nb = []; for (const q of [M[i - 1], M[i + 1]]) if (q && q !== m) nb.push(q); if (nb.length) B = copyOf(B, buildFor(g, nb[((m.cpy | 0) + 1) % nb.length].id)); }
  if (T.swap && ((m.swp | 0) + 1) % 4) B = swapOf(B, ((m.swp | 0) + 1) % 4);
  if (T.count && ((m.cnt | 0) + 1) % TW.count.n === 0) sc *= TW.count.mul;
  if (T.store && m.store > 0) sc *= 1 + TW.store.per * m.store;
  if (T.absorb && m.abs > 0) sc *= 1 + TW.absorb.share * m.abs;
  if (T.build) { bld = g.t - (m.bldT === undefined ? -1e9 : m.bldT) < TW.build.gap ? Math.min(TW.build.cap, (m.bld | 0) + 1) : 0; sc *= 1 + TW.build.per * bld; }
  if (T.beat && beatNow(g)) sc *= TW.beat.mul;
  if (T.volley) sc *= TW.volley.share;
  return { B, sc, bld };
}
// after a cast that fired: spend the charges, then the twists that add to it
function afterCast(g, B, m, f, lvl, sc, x, y, z, nx) {
  const T = B.T, S = fusionState(g), L = B.chain[0], d = L.d;
  if (T.copy) m.cpy = (m.cpy | 0) + 1; if (T.swap) m.swp = ((m.swp | 0) + 1) % 4; if (T.count) m.cnt = (m.cnt | 0) + 1; if (T.store) m.store = 0; if (T.absorb) m.abs = 0; if (T.build) { m.bld = nx.bld; m.bldT = g.t; }
  if (T.volley) for (const s of [-1, 1]) { if (DIRECTIONAL.includes(d) || ONE[d]) cast(g, B, 0, x, y, z, -1, lvl, null, f + s * TW.volley.spread, true, sc); else cast(g, B, 0, x + cos(f) * s * TW.volley.side, y, z - sin(f) * s * TW.volley.side, -1, lvl, null, f, false, sc); }       // three at once
  if (T.return) S.q.push({ t: g.t + TW.return.delay, kind: 'again', B, m, lvl, sc: sc * TW.return.share });       // back again on the way home
  if (T.orbit && !S.helpers.some(H => H.own === m && H.kind === 'orbit')) for (let s = 0; s < TW.orbit.n; s++) helper(g, B, m.x, m.z, { lvl, sc, per: [], sub: 1, own: m }, m, 'orbit', s * 6.2832 / TW.orbit.n, 0);
  if (T.trap) { let n = 0; for (const q of S.traps) if (q.own === m) n++; if (n < TW.trap.cap) { const px = x + sin(f) * TW.trap.ahead, pz = z + cos(f) * TW.trap.ahead; S.traps.push({ x: px, z: pz, t: TW.trap.life, own: m, B, ctx: { lvl, sc, own: m } }); g.emit('fxtwist', px, pz, 0, 'trap'); } }
  if (T.decoy && !(m.dcT > g.t)) { m.dcT = g.t + TW.decoy.every; const px = x + sin(f) * TW.decoy.ahead, pz = z + cos(f) * TW.decoy.ahead; each(g, px, pz, TW.decoy.r, -1, j => putCC(g, j, CC.lure, TW.decoy.t, px, pz)); g.emit('fxtwist', px, pz, 0, 'decoy'); }
  if (T.shield && g.p && g.p.maxHp) { m.shN = (m.shN | 0) + 1; if (m.shN % TW.shield.every === 0) { g.p.shield = Math.min(g.p.maxHp * TW.shield.cap, (g.p.shield || 0) + g.p.maxHp * TW.shield.share); g.emit('fxtwist', m.x, m.z, 0, 'shield'); } }
  if (T.trail) { const dps = L.q.dmg * B.mult * lvl * sc * TW.trail.share; for (let s = TW.trail.every; s <= TW.trail.len; s += TW.trail.every) S.zones.push({ x: x + sin(f) * s, z: z + cos(f) * s, r: TW.trail.r, t: TW.trail.t, dps, el: L.el, B, lvl }); addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: heightAt(x, z) + 0.2, z, x2: x + sin(f) * TW.trail.len, y2: heightAt(x, z) + 0.2, z2: z + cos(f) * TW.trail.len, dur: 0.3, color: COL[L.el], seed: 7 }); }
  if (B.riders.includes('blood') && !PAYS[d] && g.p && !g.god) { g.p.hp = Math.max(1, g.p.hp - F.rider.bloodCost); g.emit('fxrider', m.x, m.z, f, 'blood'); }
}

// ---- the tick: queued layers and moves, statuses, zones, knocks, the meter ----
const tmp = { x: 0, y: 0, z: 0 };
// the source a queued event's hits are logged under (src/sim/game.js nameSrc): the show-stopper's moves; a later layer, a burst, a repeat, an echo or a swallow under the summon or Fusion
// that cast it, as its helpers, traps and Totems are (before 11 Dec all of them went to 'fusion-layer', so a base summon's Spit, Dive, Fall, Mortar and Eruption counted as a Fusion's)
const EV_SRC = { rxArc: 'reaction', stopper: 'show-stopper', godAll: 'show-stopper', hitAt: 'show-stopper', ringAt: 'show-stopper', beamAt: 'show-stopper', layer: 'fusion-layer', burst: 'fusion-layer', again: 'fusion-layer' };
// Trap-Layer's Spool (D4): the first time an enemy stands in a ground effect, the nearest summon's first hit lands on it at 30%, once per enemy per effect
function spool(g, zn, j) {
  const seen = zn.seen || (zn.seen = new Set()); if (seen.has(j) || !g.field) return; seen.add(j);
  const e = g.en; let best = null, bd = 1e18; for (const m of g.field.monsters) { if (!m || m.x === undefined) continue; const dx = m.x - e.x[j], dz = m.z - e.z[j], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = m; } }
  if (!best) return; const s0 = g.curSrc; if (g.srcIndex) g.curSrc = g.srcIndex(best.id);
  damageEnemy(g, j, damageOf(best) * 0.3 * (kOf(g, 'trap-layers-spool') || 1), { elem: elemBits(def(best.id).elements), noChain: true, noCrit: true }); g.curSrc = s0;
}
// Rebound Coil (D4): a pushed enemy that runs into another deals 8% of its max health (at most 300) to the one it hits; both are Staggered 0.5 s; once a push
function rebound(g, S, i) {
  const e = g.en, buf = takeBuf(), c = g.grid.query(e.x[i], e.z[i], 1.6, buf); let hitJ = -1;
  for (let k = 0; k < c; k++) { const j = buf[k]; if (j === i || !e.alive[j]) continue; const dx = e.x[j] - e.x[i], dz = e.z[j] - e.z[i]; if (dx * dx + dz * dz < 1.2) { hitJ = j; break; } }
  freeBuf(); if (hitJ < 0) return; S.pushT[i] = 0;
  putCC(g, i, CC.stop, 0.5); putCC(g, hitJ, CC.stop, 0.5); damageEnemy(g, hitJ, Math.min(300 * (kOf(g, 'rebound-coil') || 1), e.mhp[hitJ] * 0.08 * (kOf(g, 'rebound-coil') || 1)), { noCrit: true, noChain: true });
}
const trowelK = g => 1 / (1 + 0.4 * kOf(g, 'masons-trowel'));       // Mason's Trowel: ground effects last 40% longer a copy, by the falling returns
export function fusionTick(g, dt) {
  const S = fusionState(g), e = g.en;
  S.bank = Math.min(F.reactPerSec, S.bank + F.reactPerSec * dt); S.shard = Math.min(8, S.shard + 8 * dt); S.fling = Math.max(0, S.fling - 6 * dt); if (S.loopCd > 0) S.loopCd -= dt;
  if (S.q.length) { const due = S.q.filter(v => v.t <= g.t); if (due.length) { S.q = S.q.filter(v => v.t > g.t); for (const v of due) { const s0 = g.curSrc, o = v.own || v.m, nm = EV_SRC[v.kind] || 'fusion-layer'; if (!s0) g.curSrc = g.srcIndex(nm === 'fusion-layer' && o && o.id ? o.id : nm); const t0 = g.trOwn; if (o && o.id) g.trOwn = o; runEvent(g, S, v); g.trOwn = t0; g.curSrc = s0; } } }       // (a queued event is the cast's summon's still: the family traits read g.trOwn)
  // statuses and knocks, on the enemies that carry any
  let w = 0, nPoison = 0, nFrozen = 0;       // how many carry Venom / are frozen right now (the best of the run earns Quill and Ilse's feats)
  for (let n = 0; n < S.act.length; n++) {
    const i = S.act[n];
    if (!e.alive[i]) { clear(S, i); continue; }
    if (S.rc[i] > 0) S.rc[i] -= dt;
    if (S.ghost[i] || S.blight[i]) rxHold(g, S, i); if (S.gild[i] > 0) S.gild[i] -= dt;       // Ghostfire's Burn and Blight's Venom do not run out while Cursed
    for (let k = 0; k < 8; k++) { const o = i * 8 + k; if (S.elT[o] > 0) { S.elT[o] -= dt; if (S.elT[o] <= 0) { S.el[i] &= ~(1 << k); if (k === EI.poison) S.venom[i] = 0; } } }
    if (S.el[i] & 8) nPoison++; if ((S.el[i] & 4) && e.root[i] > 0) nFrozen++;
    if (S.og[i] > 0) S.og[i] -= dt;
    if (S.venom[i] > 0 && (S.el[i] & bit('poison'))) { S.venomAcc[i] += S.venom[i] * F.venom * dt * (g.v2 && g.v2['overgrowth-seed'] ? 0.75 : 1) * (S.og[i] > 0 && e.root[i] > 0 ? RX_BEAT2.Overgrowth.venom : 1); if (S.venomAcc[i] >= 1) { const v = S.venomAcc[i], s0 = g.nameSrc('venom'); S.venomAcc[i] = 0; damageEnemy(g, i, v, { noCrit: true, elem: bit('poison') }); g.curSrc = s0; if (!e.alive[i]) { clear(S, i); continue; } } }
    if (S.pushT[i] > 0) S.pushT[i] -= dt; if (S.levT[i] > 0) S.levT[i] -= dt;
    if (g.v2 && g.v2['rebound-coil'] && S.pushT[i] > 0 && S.kvx[i] * S.kvx[i] + S.kvz[i] * S.kvz[i] > 16) rebound(g, S, i);
    if (S.kvx[i] || S.kvz[i]) { tmp.x = e.x[i]; tmp.y = e.y[i]; tmp.z = e.z[i]; moveXZ(tmp, S.kvx[i] * dt, S.kvz[i] * dt, KIND_LIST[e.kind[i]].radius, CFG.enemy.stepUp); e.x[i] = tmp.x; e.z[i] = tmp.z;
      { const v2 = S.kvx[i] * S.kvx[i] + S.kvz[i] * S.kvz[i]; if (v2 > 36 && g.colliders) { const c = solidAt(g.colliders, e.x[i], e.z[i], KIND_LIST[e.kind[i]].radius); if (c) { const v = Math.sqrt(v2); if (c.brk) smashProps(g, e.x[i], e.z[i], KIND_LIST[e.kind[i]].radius + 0.2); else { S.kvx[i] *= -0.3; S.kvz[i] *= -0.3; g.emit('chip', e.x[i], e.z[i], v); } { const s0 = g.nameSrc('knockback'); damageEnemy(g, i, 4 + v * 0.6, { noChain: true, noCrit: true }); g.curSrc = s0; } if (!e.alive[i]) { clear(S, i); continue; } } } }       // weight: an enemy thrown into a prop breaks it, thrown into rock it stops dead; both hurt
      const f = Math.max(0, 1 - F.knockDecay * dt); S.kvx[i] *= f; S.kvz[i] *= f; if (S.kvx[i] * S.kvx[i] + S.kvz[i] * S.kvz[i] < 0.04) S.kvx[i] = S.kvz[i] = 0; }
    if (S.shred[i] > 0) S.shred[i] -= dt; if (S.lnkT[i] > 0) S.lnkT[i] -= dt;
    if (!S.el[i] && !S.kvx[i] && !S.kvz[i] && S.rc[i] <= 0 && !(S.shred[i] > 0) && !(S.lnkT[i] > 0) && !(S.gild[i] > 0) && !(S.og[i] > 0)) { S.on[i] = 0; continue; }
    S.act[w++] = i;
  }
  S.act.length = w; traitTick(g, dt);       // Dune's sand trail and Swamp's slow (src/sim/traits.js)
  if (nPoison) tfBest(g, 'tfPoisoned', nPoison); if (nFrozen) tfBest(g, 'tfFrozen', nFrozen);
  // ground zones: an enemy standing in several takes only the strongest; they hurt four times a second
  g.teachGround = 1;       // kills in the zones and totems below are ground-effect kills (Mason's Trowel's task, src/sim/teach.js)
  if (S.zones.length) { S.zoneT -= dt; for (const zn of S.zones) { zn.t -= dt * trowelK(g); if (zn.gt > 0) { zn.x += zn.vx * dt; zn.z += zn.vz * dt; zn.gt -= dt; if (zn.gt <= 0) zn.vx = zn.vz = 0; } } for (const zn of S.zones) if (zn.t <= 0 && zn.crush && !zn.shut) { zn.shut = 1; sinkClose(g, S, zn); } S.zones = S.zones.filter(zn => zn.t > 0); if (S.moving) S.moving = S.moving.filter(zn => zn.t > 0 && zn.gt > 0);
    if (S.zoneT <= 0) { S.zoneT = 0.25; S.tick++; S.zones.sort((a, b) => b.dps - a.dps);
      for (const zn of S.zones.slice()) { if (zn.cloud) {       /* a pass over the zones as they stood: one a reaction lays during the pass (Permafrost's icy ground chilling into another Permafrost) starts next pass. Until 12 Dec it joined the same pass, and icy ground laying icy ground could grow without end inside one tick (a run ran out of memory, save 2 run 7 of tools/unlockpace.mjs) */ each(g, zn.x, zn.z, zn.r, -1, j => { for (const q of zn.cloud) { S.el[j] |= bit(q); S.elT[j * 8 + EI[q]] = Math.max(S.elT[j * 8 + EI[q]], F.statusT); if (q === 'poison' && !S.venom[j]) S.venom[j] = 1; } track(S, j); if (zn.slow) e.slow[j] = Math.max(e.slow[j], 0.3); if (zn.push) knock(g, j, zn.vx || 0, zn.vz || 0, zn.push); if (zn.wander) { const a = j * 2.39996 + zn.x; putCC(g, j, CC.wander, zn.wander, sin(a), cos(a)); } }); continue; }       // (weather: it slows what stands in it; Aurora pushes along its drift; Shroud: each wanders its own way)
        if (zn.icy) { each(g, zn.x, zn.z, zn.r, -1, j => { if (zn.got.includes(j)) return; zn.got.push(j); g.inIcy = 1; status(g, j, 'ice', zn.B, 1, zn.lvl); g.inIcy = 0; }); continue; }       // Permafrost's icy ground: a Chill for each that crosses it, once (a Permafrost it sets off lays no more icy ground: 12 Dec, icy ground laying icy ground ran a run out of memory)
        if (zn.strike !== undefined) { zn.st -= 0.25; if (zn.st > 0) continue; let best = -1, bd = Infinity; each(g, zn.x, zn.z, zn.r, -1, (j, dx, dz) => { const d = dx * dx + dz * dz; if (d < bd && ((S.el[j] & bit('lightning')) || (e.cc[j] === CC.stop && e.ccX[j] === 1))) { bd = d; best = j; } }); if (best < 0) continue; zn.st = zn.every;       /* Thunderhead: one Charged or lifted enemy under it a second */
          const s1 = g.nameSrc('reaction'); g.inReact = 1; const by = e.y[best]; g.emit('reaction2', e.x[best], e.z[best], 0, 'Thunderhead'); addFx(g, { type: 'bolt', owner: 0, el: 'lightning', x: e.x[best], y: by + 9, z: e.z[best], x2: e.x[best], y2: by + 0.9, z2: e.z[best], dur: 0.2, seed: best + 1, w: 0.18 }); damageEnemy(g, best, zn.strike, { elem: bit('lightning') | bit('wind'), noChain: true }); g.inReact = 0; g.curSrc = s1; continue; }
        const s0 = g.nameSrc(zn.src || 'element-zone'); if (zn.pit !== undefined) { g.inReact = zn.react | 0; if (zn.curse) each(g, zn.x, zn.z, zn.r, -1, j => { S.el[j] |= bit('dark'); S.elT[j * 8 + EI.dark] = Math.max(S.elT[j * 8 + EI.dark], F.statusT); track(S, j); });       /* Sinkhole: what is inside stays Cursed */ each(g, zn.x, zn.z, zn.r, -1, j => { if (e.ace[j] || zn.got.includes(j)) return; zn.got.push(j); putCC(g, j, CC.stop, zn.hold || TW.pit.stop); damageEnemy(g, j, zn.pit, { elem: bit(zn.el), noChain: true }); if (zn.curse && e.alive[j]) { S.el[j] |= bit('dark'); S.elT[j * 8 + EI.dark] = Math.max(S.elT[j * 8 + EI.dark], F.statusT); track(S, j); } });
          if (zn.pull) each(g, zn.x, zn.z, zn.pull, -1, (j, dx, dz) => { if (dx * dx + dz * dz > zn.r * zn.r * 0.25) knock(g, j, -dx, -dz, zn.speed); }); g.curSrc = s0; continue; }       // a pit: each enemy falls in once (Sinkhole: held longer, Cursed, and those near dragged in)
        each(g, zn.x, zn.z, zn.r, -1, j => { if (S.zn[j] === S.tick && !(S.godUntil > g.t)) return; S.zn[j] = S.tick; if (g.v2 && g.v2['trap-layers-spool']) spool(g, zn, j); g.inReact = zn.react | 0; damageEnemy(g, j, zn.dps * 0.25, { noCrit: true, elem: bit(zn.el), noChain: true }); if (e.alive[j] && zn.B && !(S.el[j] & bit(zn.el))) status(g, j, zn.el, zn.B, 1, zn.lvl); }); g.curSrc = s0; } g.inReact = 0; } }
  // the totems (lab simTick): each counts down and, once its wait is over and an enemy is within its reach, pulses on everything there with its layer (one cast a pulse: riders, links)
  if (S.totems.length) { for (const T of S.totems) { T.t -= dt * trowelK(g); T.cd -= dt; if (T.t <= 0 || T.cd > 0) continue; let any = false; each(g, T.x, T.z, T.r, -1, () => { any = true; }); if (!any && !T.k && T.B.chain[0].sig) eachSpecial(g, T.x, T.z, T.r, sp => { if (!sp.asleep) any = true; }); if (!any) continue;       /* a remade Totem pulses at a lone boss too */
      T.cd = T.rate; S.pulses++; const own = T.own, y = heightAt(T.x, T.z), cs = g.curSrc, ctx = { lvl: T.lvl, sc: 1, per: [], lp: T.lp, shard: T.shard, d: 'plant', own, ox: T.k === 0 && own ? own.x : undefined, oz: T.k === 0 && own ? own.z : undefined };       // sc 1: the lab's totem hits at full share, whatever cast planted it
      if (own && own.id && g.srcIndex) g.curSrc = g.srcIndex(own.id); else g.nameSrc('fusion-layer');
      addFx(g, { type: 'ring', owner: 0, el: T.el, x: T.x, y: y + 0.3, z: T.z, r: T.r, dur: 0.35, color: COL[T.el] }); g.emit('fxtotem', T.x, T.z, 1, T);
      each(g, T.x, T.z, T.r, -1, j => hit(g, T.B, T.k, j, ctx)); spHit(g, T.B, T.k, T.x, T.z, T.r, ctx, 1); groundLink(g, T.B, T.k, T.x, T.z, T.r, ctx); g.curSrc = cs; }
    S.totems = S.totems.filter(T => T.t > 0); }
  g.teachGround = 0;
  // the spines rider (lab tick): crowded by three enemies within 3 m, the summon fires eight spines all round, every 2 s (each spine pierces once)
  if (g.field) for (const m of g.field.monsters) { if (!m || !(FUSIONS[m.id] && FUSIONS[m.id].from || MONSTERS[m.id] && MONSTERS[m.id].roster)) continue; const B = buildFor(g, m.id); if (!B.riders.includes('spines')) continue;
    const SP = F.rider.spines; m.spT = (m.spT || 0) - dt; if (m.spT > 0) continue; let n = 0; each(g, m.x, m.z, SP.near, -1, () => { n++; }); if (n < SP.crowd) continue; m.spT = SP.every;
    const ctx = { lvl: lvlOf(m), sc: 1, per: [], sub: 1 }, s0 = g.nameSrc('spines');
    for (let s = 0; s < SP.n; s++) { const a = s * 0.7854, ux = sin(a), uz = cos(a), on = []; each(g, m.x + ux * SP.range / 2, m.z + uz * SP.range / 2, SP.range / 2 + 1, -1, j => { const ax = e.x[j] - m.x, az = e.z[j] - m.z, al = ax * ux + az * uz, pe = Math.abs(ax * uz - az * ux); if (al > 0 && al < SP.range && pe < 0.9) on.push([al, j]); });
      on.sort((p, q) => p[0] - q[0]); for (const [, j] of on.slice(0, 2)) hit(g, B, 0, j, ctx, SP.scale);
      addFx(g, { type: 'bolt', owner: 0, el: B.chain[0].el, x: m.x, y: m.y - 0.6, z: m.z, x2: m.x + ux * SP.range, y2: m.y - 0.6, z2: m.z + uz * SP.range, dur: 0.12, color: COL[B.chain[0].el], seed: s }); }
    g.curSrc = s0; g.emit('fxrider', m.x, m.z, g.field.monsters.indexOf(m), 'spines'); }
  if (S.helpers.length || S.traps.length || S.walls.length) { groundTick(g, S, dt); g.teachGround = 0; }
  if (g.field) twistTick(g, S, dt);
  // the meter: kills fill it (an elite counts more); full, it fires once a Fusion is on the field
  const dk = (g.kills | 0) - S.kills0, de = (g.elitesKilled | 0) - S.elites0; S.kills0 = g.kills | 0; S.elites0 = g.elitesKilled | 0;
  const tm = S.trickMeter || 0; S.trickMeter = 0;       // Overture Reed: the tricks banked since the last tick (src/sim/items4.js x4Bank)
  if (S.stopUntil > g.t) return;       // the meter stays empty while the moves play out
  if (dk > 0 || de > 0 || tm > 0) S.meter = Math.min(F.meter, S.meter + ((Math.max(0, dk) + Math.max(0, de) * (F.meterElite - 1)) * (g.v2 ? meterKill(g) : 1) + tm) * overtureK(g));       // Overture: the show-stopper charges faster       // Echo Chamber and Overture Reed slow the kills' share
  if (S.meter >= F.meter) stoppers(g, S);
}
// the summon's lunge, for the view: how far forward it is thrown right now (0 to 1)
export const lungeOf = m => m.lunge > 0 ? sin(3.14159265 * (1 - m.lunge / F.claw.lunge)) : 0;
export const applyStatus = (g, i, el, B, lvl) => status(g, i, el, B, 0, lvl || 1);       // for the tests
