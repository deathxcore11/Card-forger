// The fusion rule v3 in the sim (numbers in src/data/fusion.js). A Fusion's attack is a chain of layers: layer 1 is the Line's own attack, fired by the summon;
// each later layer fires from the enemies the layer before it hit, a moment later, at a share of its own damage, and puts its own element on what it hits.
// Two elements on one enemy react, within limits: one reaction per enemy a second, a few a second for the whole build, only the strongest ground zone hurts.
// Kills fill the show-stopper meter; when it is full, a build with a Fusion fires one big move for each element it carries, back to back.
// Basic monsters keep their own attacks (src/sim/monsters.js); this file runs only for Fusions and only while g.fusionRule is 3.
import { smashProps } from './smash.js';
import { solidAt } from './colliders.js';
import { FUSION as F, kitOf, REACT_KIND, STOPPERS, reactionOf, FORMS, FORM, LINK, DIRECTIONAL, hashKey, pickLink, LAB_KEY } from '../data/fusion.js';
import { FUSIONS, MONSTERS, MARKS } from '../data/cards.js';
import { ELEMENTS } from '../data/elements.js';
import { KIND_LIST } from '../data/enemies.js';
import { CFG } from '../data/config.js';
import { damageEnemy, addFx } from './combat.js';
import { fireShot, fireLob, fireHoming, KIND_FIRE } from './weapons.js';
import { monsterMul } from './ledger.js';
import { powerOf } from '../data/summonMods.js';
import { heightAt, moveXZ } from './terrain.js';
import { takeBuf, freeBuf } from './scratch.js';
import { sin, cos, atan2 } from './dmath.js';
import { purse } from './econ.js';
import { LINE_RANKS } from '../data/boonlines.js';
import { crownFirst, extraScale, reactTimes, godAt, godDur, meterKill, mutationOdds, rotBloom, x4Root, healP, lungeMul, roll } from './items4.js';
import { lingerK, holdK, spreadChance, echoK, overtureK, tf } from './tomes.js';
import { moveKit } from '../data/moves.js';

const ELS = ['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark'], EI = Object.fromEntries(ELS.map((e, i) => [e, i]));
const COL = { fire: 0xf08040, ice: 0x8fd8f0, lightning: 0xffe060, poison: 0x8ad048, wind: 0xbfeee0, earth: 0xc09050, light: 0xfff0b0, dark: 0x8a5ac0 };
const bit = el => (ELEMENTS[el] ? ELEMENTS[el].bit : 0), cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';

// ---- builds: the chain of layers, by the rule ----
// parents: the two parent builds (the first is the Line), or none for a basic. Layers past the rank's cap fold into the last layer as echoes (FUS-16); elements carried are at most four.
export function makeBuild(id, rank, parents, capAdd) {
  let chain; const key = LAB_KEY[id] || id, forms = [], cap0 = F.layerCap[rank], capN = cap0 + (capAdd || 0);
  if (parents) { chain = parents[0].chain.slice(); const over = [];
    for (const l of parents[1].chain) { if (chain.length < capN) chain.push({ ...l, link: pickLink(chain[chain.length - 1].d, key + chain.length), extra: chain.length >= cap0 || undefined }); else over.push(l); }       // Graftwright's Needle: a layer past the rank's cap is kept, marked extra (it hits at 30%)       // each graft's layer gets its link from the carrier before it
    // FUS-16: nothing is dropped. A layer past the cap, and the echoes a parent already carried, become echoes on the last layer: they add its element and riders
    const echoes = []; for (const p of parents) for (const l of p.chain) for (const ec of l.echoes || []) echoes.push(ec);
    for (const l of over) echoes.push({ el: l.el, riders: (l.q && l.q.riders) || [] });
    const last = chain.length - 1; chain[last] = { ...chain[last] }; delete chain[last].echoes; if (echoes.length) chain[last].echoes = echoes;
    for (const f of parents[0].forms) forms.push(f);
    if (parents[0].rank >= 1 && parents[1].rank >= 1) { const f = FORMS[hashKey(key) % FORMS.length]; if (!forms.includes(f) && forms.length < 2) forms.push(f); }       // a fusion of two fusions takes a form
    for (const f of parents[1].forms) if (!forms.includes(f) && forms.length < 2) forms.push(f); }
  else { const K = moveKit(id, kitOf(id) || { d: 'bite', dmg: 2, cd: 1, el: 'earth' }), q = K.q; chain = [{ d: K.d, mv: K.mv, nm: K.nm, tw: K.tw, q, el: q.el }]; }       // its move (src/data/moves.js): the engine's delivery, what the body acts out, its word in a name
  const els = []; for (const p of parents || [{ els: [chain[0].el] }]) for (const e of p.els) if (!els.includes(e) && els.length < 4) els.push(e);
  for (const ec of chain[chain.length - 1].echoes || []) if (!els.includes(ec.el) && els.length < 4) els.push(ec.el);
  const riders = []; for (const p of parents || [{ riders: chain[0].q.riders || [] }]) for (const r of p.riders || []) if (!riders.includes(r) && riders.length < 5) riders.push(r);       // the riders: the Line's, then the graft's, at most five (lab atkOf)
  for (const ec of chain[chain.length - 1].echoes || []) for (const r of ec.riders) if (!riders.includes(r) && riders.length < 5) riders.push(r);
  const A = parents ? parents[0] : null; let mult = F.rankMul[rank] * F.gameTier[rank], cd = A ? A.cd : chain[0].q.cd, size = 1;
  if (forms.includes('Giant')) { mult *= FORM.Giant.mult; size = FORM.Giant.size; if (!A.forms.includes('Giant')) cd *= FORM.Giant.cd; }       // one huge slow version
  if (forms.includes('Spiral')) { mult *= FORM.Spiral.mult; if (!A.forms.includes('Spiral')) cd *= FORM.Spiral.cd; }       // a constant turning stream
  return { id, rank, chain, els, riders, extra: extraOf(chain, els), forms, mult, cd, size, order: els.slice(), loop: rank >= 3, key: rank >= 4 ? els[0] : null, twin: false, mut: null, name: nameOf(chain, els, forms) };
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
// FUS-20: an Epic's keystone is its Line's element (B.key); a build also holds the keystone of every element whose boon line the run took to its capstone, if the build carries that element (B.keyx)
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
  return g.fx3 = { casts: [], ci: 0, q: [], zones: [], bank: F.reactPerSec, loopCd: 0, meter: 0, kills0: g.kills | 0, elites0: g.elitesKilled | 0, reactions: 0, reactBy: {}, stoppers: 0, stopperNames: [], tick: 0, zoneT: 0, fling: 0, totems: [], pulses: 0,
    on: new Uint8Array(n), act: [], el: new Uint8Array(n), elT: new Float32Array(n * 8), rc: new Float32Array(n), venom: new Uint8Array(n), venomAcc: new Float32Array(n), chill: new Uint8Array(n), flask: new Uint8Array(n), shard: 8, kvx: new Float32Array(n), kvz: new Float32Array(n), zn: new Int32Array(n), maxLayer: 0 };
}
const track = (S, i) => { if (!S.on[i]) { S.on[i] = 1; S.act.push(i); } };
function clear(S, i) { S.flask[i] = 0; S.on[i] = 0; S.el[i] = 0; S.rc[i] = 0; S.venom[i] = 0; S.venomAcc[i] = 0; S.chill[i] = 0; S.kvx[i] = 0; S.kvz[i] = 0; for (let k = 0; k < 8; k++) S.elT[i * 8 + k] = 0; }
// a knock: a velocity on the enemy that falls off, never a jump to a new spot
export function knock(g, i, dx, dz, speed) { const S = fusionState(g), l = Math.sqrt(dx * dx + dz * dz) || 1; if (g.en.ace[i]) speed *= 0.4; S.kvx[i] += dx / l * speed; S.kvz[i] += dz / l * speed; track(S, i); }

// every enemy within r of (x, z), skip excepted
export function each(g, x, z, r, skip, fn) { const e = g.en, buf = takeBuf(), c = g.grid.query(x, z, r, buf); for (let k = 0; k < c; k++) { const j = buf[k]; if (j === skip || !e.alive[j]) continue; const dx = e.x[j] - x, dz = e.z[j] - z; if (dx * dx + dz * dz < r * r) fn(j, dx, dz); } freeBuf(); }
function nearestTo(g, x, z, r, skip, B) { const e = g.en, el = B && B.riders && B.riders.includes('elite'); let best = -1, bd = r * r; each(g, x, z, r, skip, (j, dx, dz) => { const d = dx * dx + dz * dz - (e.mark[j] > 0 ? 9 : 0) - (el && e.ace[j] ? 1e6 : 0); if (d < bd) { bd = d; best = j; } }); return best; }       // B with the elite rider: an Ace in range is aimed at first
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
  const put = (j, el) => { S.el[j] |= bit(el); S.elT[j * 8 + EI[el]] = F.statusT * lingerK(g); track(S, j); };
  { const sp = spreadChance(g); if (sp > 0 && S.el[i] && roll(g, sp, g.rc())) { const j = nearestTo(g, x, z, F.rider.jump.r, i); if (j >= 0) { for (const el of ELS) if (S.el[i] & bit(el)) put(j, el); g.emit('fxrider', x, z, j, 'jump'); } } }       // the Spread tome: every status jumps to a neighbour
  if (burning) { if (keyOf(B, 'fire')) { each(g, x, z, F.wildfire.r, i, j => put(j, 'fire')); addFx(g, { type: 'ring', owner: 0, el: 'fire', x, y: heightAt(x, z) + 0.3, z, r: F.wildfire.r, dur: 0.3, color: COL.fire }); } else if (B.els[0] === 'fire') { const j = nearestTo(g, x, z, F.wildfire.r, i); if (j >= 0) put(j, 'fire'); } }
  if (cursed && R.includes('jump') && !(g.v2 && g.v2['gravediggers-spade'])) {       /* Gravedigger's Spade: the curse raises a husk instead of jumping */ const j = nearestTo(g, x, z, F.rider.jump.r, i); if (j >= 0) { put(j, 'dark'); g.emit('fxrider', x, z, j, 'jump'); } }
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
  const e = g.en; if (!e.alive[i]) return;
  const S = fusionState(g), L = B.chain[k], x0 = e.x[i], z0 = e.z[i], c = g.curChain, V = g.v2; g.curChain = -1;
  const prevEl = V && V['spectrum-seal'] && k > 0 && B.chain[k - 1].el !== L.el ? B.chain[k - 1].el : null;       // Spectrum Seal: the layer before's element rides along
  const frozen = V && V['frost-mirror'] && (S.el[i] & bit('ice')) && e.root[i] > 0.6;
  if (V && V['tailwind-feather'] && !ctx.knot) ctx.knot = [x0, z0];       // Tailwind Feather: this cast's wind pulls toward its first hit
  g.lastCrit = 0;
  const ec = k === B.chain.length - 1 && L.echoes ? L.echoes : null;       // echoes on the last layer: the first adds 25% of this hit, the second 12%, later ones element and riders only
  let n = layerDamage(g, B, k, i, ctx, sc); if (ec) { const ech = V ? extraScale(g) : null; let sh = 0; for (let q = 0; q < ec.length && (ech !== null || q < F.echoDmg.length); q++) sh += ech !== null ? ech : F.echoDmg[q]; n *= 1 + sh * echoK(g); }       // the Echo tome: every echo hits harder       // Echo Chamber: every echo adds 25%
  g.hitFrom = ctx; damageEnemy(g, i, n, { elem: bit(L.el) | (ec ? ec.reduce((a, x) => a | bit(x.el), 0) : 0) | (prevEl ? bit(prevEl) : 0) | (k === 0 ? ctx.xel | 0 : 0), noChain: k > 0 || !!ctx.sub }); g.hitFrom = null; g.curChain = c;
  const crit = g.lastCrit, dead = !e.alive[i];
  if (dead) { onDeath(g, S, B, i, x0, z0); clear(S, i); if (S.fling < 6) { S.fling++; g.emit('knock', x0, z0, atan2(x0 - g.p.x, z0 - g.p.z)); } }       // a kill by a layer throws the body up and away (at most six a second, so a crowd never turns to confetti)
  else { status(g, i, L.el, B, 0, ctx.lvl, ctx.knot); if (prevEl && e.alive[i]) { status(g, i, prevEl, B, 1, ctx.lvl, ctx.knot); S.elT[i * 8 + EI[prevEl]] *= 0.5; } if (k === 0) for (const xe of B.extra) if (e.alive[i]) status(g, i, xe, B, 0, ctx.lvl, ctx.knot); if (ec) for (const x of ec) if (e.alive[i] && x.el !== L.el) status(g, i, x.el, B, 0, ctx.lvl, ctx.knot); }       // layer 1 also puts on the elements no layer fires (lab: A.extra)
  if (ctx.sub) return;       // a rider's small shot: damage and element only, no links, no riders
  if (k === 0 && !ctx.r && B.riders.length) { ctx.r = 1; castRiders(g, B, i, x0, z0, ctx, n); }
  if (k > S.maxLayer) S.maxLayer = k;
  link(g, B, k, i, x0, z0, ctx, dead);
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
  else if (lk === 'echo' && n < 1) { per[k] = 1; later(g, B, k + 1, x, z, i, ctx, F.layerDelay, LINK.echo.scale, face, false); later(g, B, k + 1, x, z, i, ctx, F.layerDelay + LINK.echo.again, LINK.echo.scale, face, false); }
  else if (lk === 'kill' && dead && n < lim + LINK.kill.extra) { per[k] = n + 1; later(g, B, k + 1, x, z, i, ctx, LINK.kill.delay, LINK.kill.scale, face, false); }
}
function later(g, B, k, x, z, skip, ctx, dt, sc, face, fixed) { fusionState(g).q.push({ t: g.t + dt, kind: 'layer', B, k, x, z, skip, lvl: ctx.lvl, sc: (ctx.sc || 1) * sc, face, fixed, lp: ctx.lp, shard: ctx.shard, own: ctx.own }); }
// a shot fired by layer 1 landed (src/sim/combat.js calls this while g.curChain names the cast)
export function chainHit(g, h, i, x, z, dead) {
  const S = fusionState(g), H = S.casts[h]; if (!H) return; const B = H.B;
  if (dead) { onDeath(g, S, B, i, x, z); clear(S, i); } else { status(g, i, B.chain[0].el, B, 0, H.lvl); for (const xe of B.extra || []) if (g.en.alive[i]) status(g, i, xe, B, 0, H.lvl); }
  if (!H.r && B.riders && B.riders.length) { H.r = 1; castRiders(g, B, i, x, z, H, B.chain[0].q.dmg * B.mult * H.lvl * (H.sc || 1) * riderMul(g, B)); }
  link(g, B, 0, i, x, z, H, dead);
}

// ---- elements and reactions ----
function status(g, i, el, B, depth, lvl, knot) {
  const S = fusionState(g), e = g.en, b = bit(el), had = S.el[i] & ~b; track(S, i);
  S.el[i] |= b; S.elT[i * 8 + EI[el]] = (el === 'poison' ? F.poisonT : F.statusT) * lingerK(g);       // Linger: every status lasts longer
  const V = g.v2;
  if (el === 'ice') { S.chill[i]++; if (S.chill[i] >= (keyOf(B, 'ice') ? 2 : 3) + (V && V['frost-mirror'] ? 1 : 0)) { e.root[i] = Math.max(e.root[i], 2 * holdK(g)); S.chill[i] = 0; tf(g, 'tfRoots'); } }       // Hold: roots last longer
  else if (el === 'poison') { S.venom[i] = Math.min(V && V['overgrowth-seed'] ? 255 : keyOf(B, 'poison') ? F.venomCapKey : F.venomCap, S.venom[i] + 1);       // Overgrowth Seed: no ceiling
    if (V) { const d = rotBloom(g, i, S.venom[i], F.venom * F.poisonT); if (d > 0) { S.venom[i] = 0; S.venomAcc[i] = 0; addFx(g, { type: 'ring', owner: 0, el: 'poison', x: e.x[i], y: e.y[i] + 0.4, z: e.z[i], r: 1.8, dur: 0.35, color: COL.poison }); damageEnemy(g, i, d, { elem: b, noChain: true, noCrit: true }); if (!e.alive[i]) return; } } }       // Rot Bloom: every stack at once
  else if (el === 'earth') { if (!(e.root[i] > 0)) tf(g, 'tfRoots'); e.root[i] = Math.max(e.root[i], 0.5 * holdK(g)); if (V) x4Root(g, i, 'earth'); }       // Stonewake Idol: a stone wall where an Earth hit roots
  else if (el === 'wind') { if (V && V['tailwind-feather'] && knot) { const dx = knot[0] - e.x[i], dz = knot[1] - e.z[i]; if (dx * dx + dz * dz > 0.5) knock(g, i, dx, dz, 6); } else knock(g, i, e.x[i] - g.p.x, e.z[i] - g.p.z, 5); }       // Tailwind Feather: wind draws into a knot
  if (el === 'wind' && S.zones.length) gust(g, S, e.x[i], e.z[i], e.x[i] - g.p.x, e.z[i] - g.p.z);
  const god = S.godUntil > g.t;       // a God Attack lifts ELEM-02's per-enemy and per-build reaction limits
  if (!had || (!god && S.rc[i] > 0) || depth >= 2 || (!god && S.bank < 1)) return;
  const others = ELS.filter(o => had & bit(o)), o = others[Math.floor(g.rc() * others.length) % others.length], name = reactionOf(el, o); if (!name) return;
  S.rc[i] = F.reactEvery; if (!god) S.bank--; S.reactions++; S.reactBy[name] = (S.reactBy[name] | 0) + 1;
  const kind = REACT_KIND[name], x = e.x[i], y = e.y[i], z = e.z[i], col = COL[el], base = B.chain[0].q.dmg * B.mult * lvl;
  addFx(g, { type: 'ring', owner: 0, el, x, y: y + 0.2, z, r: kind === 'spread' ? 4 : 3.2, dur: 0.35, color: col }); g.emit('reaction', x, z, 0, name);
  const times = (V && V['reaction-flask'] && !S.flask[i] ? 2 : 1) * (V ? reactTimes(g, i) : 1); S.flask[i] = 1;       // Anchor Chain: a rooted or frozen enemy takes it twice       // Reaction Flask: the first reaction on an enemy goes off twice
  g.inReact = (g.inReact | 0) + 1; const s0 = g.nameSrc('reaction');       // (inReact: measuring only, tools/balancesim.mjs counts what reactions deal); a reaction keeps the source of the hit that set it off, else it is its own
  for (let rep = 0; rep < times; rep++) {
  if (kind === 'burst') { const rd = base * F.reactDmg * ((F.reactBig && F.reactBig[name]) || 1), ig = name === 'Blast', PB = bit('poison');       // Blast: the Venom ignites and all of its damage lands at once (what it would still deal over the seconds it has left), then it is spent
    each(g, x, z, 3.2, -1, j => { let d = rd; if (ig && S.venom[j] > 0 && (S.el[j] & PB)) { d += S.venom[j] * F.venom * S.elT[j * 8 + EI.poison] * (V && V['overgrowth-seed'] ? 0.75 : 1) + S.venomAcc[j]; S.venom[j] = 0; S.venomAcc[j] = 0; } damageEnemy(g, j, d, { elem: bit(el), noChain: true }); }); eachSpecial(g, x, z, 3.2, sp => g.damageSpecial(sp, rd, x, z, { area: true, elem: bit(el) })); }
  else if (kind === 'zone') S.zones.push({ x, z, r: 2.6, t: 4, dps: base * 1.2, el, B, lvl, react: 1 });
  if ((kind === 'spread' || kind === 'hold' || name === 'Steam') && B.els.includes('wind')) { S.zones.push({ x, z, r: F.cloud.r, t: F.cloud.t, dps: 0, el, B: null, lvl, cloud: [el, o] }); if (el === 'wind') gust(g, S, x, z, x - g.p.x, z - g.p.z); }       // a wind build leaves the reaction's cloud, which a gust drifts (one made by the gust itself starts moving at once)
  else if (kind === 'spread') each(g, x, z, 4, i, j => { for (const q of [el, o]) { S.el[j] |= bit(q); S.elT[j * 8 + EI[q]] = F.statusT * lingerK(g); } if (el === 'poison' || o === 'poison') S.venom[j] = Math.min(F.venomCap, S.venom[j] + 2); track(S, j); });
  else if (kind === 'hold') each(g, x, z, 3, -1, j => { e.root[j] = Math.max(e.root[j], 1.6 * holdK(g)); tf(g, 'tfRoots'); });
  else if (kind === 'pull') each(g, x, z, 5, i, (j, dx, dz) => knock(g, j, -dx, -dz, 8));
  else for (let k = 0; k < 8; k++) if (S.el[i] & (1 << k)) S.elT[i * 8 + k] = 9;
  if (B.loop && (S.loopCd <= 0 || god)) { S.loopCd = F.loopCd; each(g, x, z, 3, -1, j => { damageEnemy(g, j, base * F.loop, { elem: bit(el), noChain: true }); if (e.alive[j]) for (const q of B.els) status(g, j, q, B, depth + 1, lvl); }); }       // one level deeper, so the depth guard ends the chain even while a God Attack lifts the cooldown
  }
  g.inReact--; g.curSrc = s0;
}

// ---- casting a layer ----
// k = 0 is the summon itself (m); later layers start where the layer before them hit (skip = the enemy that set it off).
// face: the heading to use when there is nothing to aim at (and always, when fixed: a nova spoke, a Volley side shot, the Spiral's turn).
// Returns false when there is nothing to hit, else { face }.
export function cast(g, B, k, x, y, z, skip, lvl, m, face, fixed, sc) {
  const e = g.en, L = B.chain[k], q = L.q, d = L.d, col = COL[L.el], el = bit(L.el), me = k === 0 && !!m, RM = g.curRM, sz = (B.size || 1) * (k ? F.layerReach : 1) * (RM && RM.size ? 1 + RM.size : 1);       // RM: the attacking copy's own roll (set round its attack in monsters.js)
  const R = (q.range || 10) * sz * (k ? 1 : g.reachK || 1) * (RM && RM.reach ? 1 + RM.reach : 1) * (me && m.tReach ? 1 + m.tReach : 1),       /* the Reach tome: the summon's own attack reaches further */ ctx = { lvl, sc: sc || 1, per: [], lp: (g.castTag & 1) || 0, shard: (g.castTag & 2) ? 1 : 0, xel: k === 0 && m && d === 'beam' && g.v2 && g.v2['prism-lens'] ? prismOf(g, m) : 0, sx: x, sz: z, d, ox: k === 0 ? x : undefined, oz: k === 0 ? z : undefined, own: me ? m : g.fxOwn }, N = B.chain[k + 1], nl = N ? N.link || 'hit' : null;
  if (face === undefined || face === null) face = atan2(x - g.p.x, z - g.p.z);
  let t = -1; const aim = r => { if (fixed) return -1; t = nearestTo(g, x, z, r, skip, B); if (t >= 0) face = atan2(e.x[t] - x, e.z[t] - z); return t; };
  const ux = () => sin(face), uz = () => cos(face);
  // the carrier's own links for the next layer: where a moving carrier ends its flight, along its path, or a nova at once from where it stands
  const carry = (len, flight) => { if (!N) return; const fx = ux(), fz = uz();
    if (nl === 'end') later(g, B, k + 1, x + fx * len, z + fz * len, -1, ctx, F.layerDelay + flight, 1, face, true);
    else if (nl === 'trail') for (let s = 1; s <= LINK.trail.n; s++) { const dd = Math.min(len, s * LINK.trail.every); later(g, B, k + 1, x + fx * dd, z + fz * dd, -1, ctx, F.layerDelay + flight * dd / Math.max(1, len), 1, face + (s % 2 ? 1.5708 : -1.5708), true); } };
  const nova = () => { if (nl !== 'nova') return; if (DIRECTIONAL.includes(N.d)) { const n = k ? LINK.nova.layerDirs : LINK.nova.dirs; for (let s = 0; s < n; s++) later(g, B, k + 1, x, z, -1, ctx, F.layerDelay, 1, face + s * 6.2832 / n, true); }
    else for (let s = 0; s < 3; s++) { const a = face + s * 2.0944; later(g, B, k + 1, x + sin(a) * LINK.nova.ring, z + cos(a) * LINK.nova.ring, -1, ctx, F.layerDelay, 1, a, true); } };
  const line = (len, w) => { const fx = ux(), fz = uz(); each(g, x + fx * len / 2, z + fz * len / 2, len / 2 + w, skip, j => { const ax = e.x[j] - x, az = e.z[j] - z, al = ax * fx + az * fz, pe = Math.abs(ax * fz - az * fx); if (al > -0.5 && al < len && pe < w) hit(g, B, k, j, ctx); });
    addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.6, z, x2: x + fx * len, y2: y + 0.6, z2: z + fz * len, dur: 0.15, color: col, seed: (g.t * 60) | 0 }); };
  if (k === 0 && (d === 'bolt' || d === 'seeker' || d === 'lob')) {       // the summon's own shot: a real projectile that carries the cast with it
    if (d === 'lob') { t = densestTo(g, x, z, R, q.splash || 3); if (t >= 0) face = atan2(e.x[t] - x, e.z[t] - z); else if (!fixed) return false; }       // the lab's first-layer Mortar: at the densest group in range (sim.js cast 'lob'), fixed or not
    else if (aim(R) < 0 && !fixed) return false;
    const dist = t >= 0 ? Math.sqrt((e.x[t] - x) ** 2 + (e.z[t] - z) ** 2) : R, tx = t >= 0 ? e.x[t] : x + ux() * R, tz = t >= 0 ? e.z[t] : z + uz() * R, ty = t >= 0 ? e.y[t] + 0.9 : y;
    const h = S0(g, ctx), dmg = q.dmg * B.mult * lvl * ctx.sc * riderMul(g, B), c0 = g.curChain; ctx.B = B; g.curChain = h;
    if (d === 'bolt') { fireShot(g, KIND_FIRE, x, y, z, tx, ty, tz, q.speed, R / q.speed, dmg, { flame: el, pierce: q.pierce || 0 }); carry(R, R / q.speed); }
    else if (d === 'seeker' && t >= 0) { const hi = fireHoming(g, x, y, z, t, q.speed, 2.5, dmg); if (hi >= 0) g.shots.flame[hi] = el; carry(dist, dist / q.speed); }
    else { fireLob(g, x, y, z, tx, tz, q.flight || 0.7, dmg, (q.splash || 3) * sz, el); carry(dist, q.flight || 0.7); }
    g.curChain = c0; nova(); if (m) g.faceOf[m.id] = face; return { face };
  }
  if (d === 'bolt' || d === 'beam' || d === 'charge') { if (aim(R) < 0 && (me || !fixed && !k)) return false; const len = d === 'charge' ? Math.min(R, 8) : R; line(len, d === 'charge' ? 1.4 : 1.1); if (d !== 'beam') carry(len, 0); nova(); return { face }; }
  if (d === 'seeker') { if (aim(R * 1.4) < 0) return false; addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.6, z, x2: e.x[t], y2: e.y[t] + 0.9, z2: e.z[t], dur: 0.15, color: col, seed: t }); hit(g, B, k, t, ctx); carry(Math.sqrt((e.x[t] - x) ** 2 + (e.z[t] - z) ** 2), 0.1); nova(); return { face }; }
  if (d === 'lob' || d === 'burrow') { let tx, tz; if (d === 'burrow' && !k) { if (me) { t = densestTo(g, x, z, R, q.radius || 3); if (t < 0) return false; tx = e.x[t]; tz = e.z[t]; face = atan2(tx - x, tz - z); } else { tx = x; tz = z; } }       // the lab's first-layer Eruption (sim.js cast 'drop'): the summon's own under the densest group in range, a form's copy where it stands
    else if (aim(k ? 9 : R) >= 0) { tx = e.x[t]; tz = e.z[t]; } else if (fixed) { tx = x + ux() * 6; tz = z + uz() * 6; } else return false; const r = (q.splash || q.radius || 3) * sz, fl = d === 'burrow' ? 0.3 : 0.35;
    fusionState(g).q.push({ t: g.t + fl, kind: 'burst', B, k, x: tx, z: tz, r, lvl, sc: ctx.sc, root: d === 'burrow' ? 0.6 : 0, lp: ctx.lp, shard: ctx.shard, own: ctx.own }); if (d === 'lob') carry(Math.sqrt((tx - x) ** 2 + (tz - z) ** 2), fl); nova(); return { face }; }
  if (d === 'mark') { const pick = []; each(g, x, z, k ? 8 : R, skip, (j, dx, dz) => { if (e.mark[j] <= 0) pick.push([dx * dx + dz * dz, j]); }); if (!pick.length) return false; pick.sort((a, b) => a[0] - b[0]);
    for (const [, j] of pick.slice(0, k ? 3 : q.marks)) { e.mark[j] = (MARKS.duration + (g.mods ? g.mods.markDur : 0)) * lingerK(g); addFx(g, { type: 'bolt', owner: 0, el: L.el, x, y: y + 0.4, z, x2: e.x[j], y2: e.y[j] + 0.9, z2: e.z[j], dur: 0.12, color: col, seed: j }); hit(g, B, k, j, ctx); } nova(); return { face }; }
  if (d === 'breath') { if (aim(R) < 0 && me) return false; const fx = ux(), fz = uz(), ca = cos((q.arc || 60) / 2 * 0.0174533);
    each(g, x, z, R, skip, (j, dx, dz) => { const dd = Math.sqrt(dx * dx + dz * dz) || 1; if ((dx * fx + dz * fz) / dd > ca) hit(g, B, k, j, ctx); }); addFx(g, { type: 'fan', owner: 0, el: L.el, x, y, z, r: R, arc: q.arc || 60, dx: fx, dz: fz, dur: 0.25, color: col }); nova(); return { face }; }
  if (d === 'plant') {       // a Totem (lab sim.js cast 'plant'): it stands where it is planted and pulses from fusionTick
    const TT = F.totem, S = fusionState(g), own = ctx.own; let px = x, pz = z;
    if (me) { for (const o of S.totems) if (o.own === own && o.k === 0) return false; if (nearestTo(g, x, z, TT.find, -1, B) < 0) return false; const f = facing(g, m, face); px = x + sin(f) * TT.ahead; pz = z + cos(f) * TT.ahead; }       // the summon's own: one at a time, ahead of it, once anything is near
    else { let n = 0; for (const o of S.totems) if (o.own === own) n++; if (n >= TT.cap) return false; }
    const T = { x: px, z: pz, t: k ? TT.layerLife : TT.life, life: k ? TT.layerLife : TT.life, cd: 0, B, k, r: (q.radius || 5) * sz, rate: k ? TT.layerRate : q.cd, lvl, own, lp: ctx.lp, shard: ctx.shard, el: L.el };
    S.totems.push(T); g.emit('fxtotem', px, pz, 0, T); nova(); return { face }; }       // (the view draws it: 0 planted, 1 a pulse)
  if (d === 'pulse') { const r = (q.radius || 5) * sz; let any = false; each(g, x, z, r, skip, () => { any = true; }); if (!any && me) return false; addFx(g, { type: 'ring', owner: 0, el: L.el, x, y, z, r, dur: 0.35, color: col }); each(g, x, z, r, skip, j => hit(g, B, k, j, ctx)); nova(); return { face }; }
  // claws: from the summon, a real melee swipe in front with a lunge and a knock (a velocity, not a jump); as a later layer, phantom claws rake all round the point
  const C = F.claw, lk = !k && g.v2 ? lungeMul(g) : 1, r = (k ? C.layerRange : C.range) * (B.size || 1) * lk, arc = k ? 6.3 : C.arc;       // Lunge Spur: twice as far, through everything in the arc
  if (!k) { if (aim(r + 0.6) < 0 && me) return false; if (m) { m.lunge = C.lunge; m.lungeK = lk; m.lungeX = ux(); m.lungeZ = uz(); g.faceOf[m.id] = face; if (B.riders.includes('blood')) { if (g.p && !g.god) g.p.hp = Math.max(1, g.p.hp - F.rider.bloodCost); g.emit('fxrider', m.x, m.z, face, 'blood'); } } }       // blood: the summon's own claw costs 1 LP (never the last)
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
export function fusionAttack(g, m) { const o0 = g.fxOwn; g.fxOwn = m; try { return attackAs(g, m); } finally { g.fxOwn = o0; } }       // fxOwn: whose casts these are (a form's copies and the satellites too), so each summon's totems are its own
function attackAs(g, m) {
  const B = buildFor(g, m.id), Fm = B.forms, lvl = lvlOf(m), d = B.chain[0].d, dir = DIRECTIONAL.includes(d), x = m.x, y = m.y - 0.6, z = m.z; let r;
  if (Fm.includes('Spiral')) { if (nearestTo(g, x, z, 30, -1) < 0) return false; const f = g.t * FORM.Spiral.turn; r = dir && d !== 'charge' ? cast(g, B, 0, x, y, z, -1, lvl, m, f, true) : cast(g, B, 0, x + sin(f) * 4, y, z + cos(f) * 4, -1, lvl, null, f, true); }       // a constant turning stream
  else r = cast(g, B, 0, x, y, z, -1, lvl, m);
  if (!r) return false; const f = r.face;
  if (Fm.includes('Volley')) for (const s of [-1, 1]) { if (dir) cast(g, B, 0, x, y, z, -1, lvl, null, f + s * FORM.Volley.spread, true, FORM.Volley.scale); else cast(g, B, 0, x + cos(f) * s * FORM.Volley.side, y, z - sin(f) * s * FORM.Volley.side, -1, lvl, null, f, false, FORM.Volley.scale); }       // three wide
  if (Fm.includes('Mirror')) { const px = x + sin(f) * FORM.Mirror.dist, pz = z + cos(f) * FORM.Mirror.dist; addFx(g, { type: 'ring', owner: 0, el: 'dark', x: px, y: heightAt(px, pz) + 0.3, z: pz, r: 1.4, dur: 0.3, color: 0xb26bff }); cast(g, B, 0, px, heightAt(px, pz) + 1.6, pz, -1, lvl, null, f + 3.1416, false, FORM.Mirror.scale); }       // a phantom twin behind the crowd copies it
  if (Fm.includes('Storm')) { const list = []; each(g, x, z, 30, -1, j => list.push(j)); for (let s = 0; s < FORM.Storm.n && list.length; s++) { const j = list[Math.floor(g.rc() * list.length) % list.length], e = g.en; cast(g, B, 0, e.x[j] + (g.rc() - 0.5) * 3, e.y[j] + 6, e.z[j] + (g.rc() - 0.5) * 3, -1, lvl, null, g.rc() * 6.2832, dir, FORM.Storm.scale); } }       // it also falls from the sky on three enemies
  // after the attack (lab tick): Twin-Core fires it again at 60%, the Earth keystone repeats it at 40%, the Wind keystone drags the crowd in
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
  if (ev.kind === 'layer') { g.castTag = (ev.lp ? 1 : 0) | (ev.shard ? 2 : 0); g.fxOwn = ev.own; cast(g, ev.B, ev.k, ev.x, heightAt(ev.x, ev.z) + 1, ev.z, ev.skip, ev.lvl, null, ev.face, ev.fixed, ev.sc); g.castTag = 0; g.fxOwn = undefined; return; }
  if (ev.kind === 'burst') { const ctx = { lvl: ev.lvl, sc: ev.sc || 1, per: [], lp: ev.lp, shard: ev.shard, knot: ev.knot, own: ev.own }; addFx(g, { type: 'ring', owner: 0, el: ev.B.chain[ev.k].el, x: ev.x, y: heightAt(ev.x, ev.z) + 0.3, z: ev.z, r: ev.r, dur: 0.35, color: COL[ev.B.chain[ev.k].el] }); each(g, ev.x, ev.z, ev.r, -1, j => { if (ev.root) e.root[j] = Math.max(e.root[j], ev.root * holdK(g)); hit(g, ev.B, ev.k, j, ctx); }); return; }
  if (ev.kind === 'stopper') { g.emit('stopper', g.p.x, g.p.z, ev.zone | 0, ev.god ? 1 : 0); if (ev.god) godAttack(g, S, ev); else playStopper(g, S, ev); return; }
  if (ev.kind === 'godAll') { addFx(g, { type: 'ring', owner: 0, el: ev.el, x: p.x, y: p.y + 0.3, z: p.z, r: ev.R, dur: 0.6, color: COL[ev.el] }); hurtAll(g, p.x, p.z, ev.R, ev.n, ev.el, null, ev.B, ev.carry); return; }
  let x = ev.x, z = ev.z;
  if (ev.pick) { const list = []; each(g, p.x, p.z, 30, -1, j => list.push(j)); if (!list.length) return; const j = list[Math.floor(g.rc() * list.length) % list.length]; x = e.x[j]; z = e.z[j]; if (ev.mark) e.mark[j] = MARKS.duration * lingerK(g); }
  if (ev.kind === 'hitAt') { addFx(g, { type: 'ring', owner: 0, el: ev.el, x, y: heightAt(x, z) + 0.3, z, r: ev.r, dur: 0.4, color: COL[ev.el] }); hurtAll(g, x, z, ev.r, ev.n, ev.el, ev.root ? j => { e.root[j] = Math.max(e.root[j], ev.root * holdK(g)); } : null, ev.B, ev.carry); return; }
  if (ev.kind === 'ringAt') { const R = ev.R, r = ev.r || R + 3;
    addFx(g, { type: 'ring', owner: 0, el: ev.el, x: p.x, y: p.y + 0.3, z: p.z, r: R || r, dur: 0.45, color: COL[ev.el] });
    hurtAll(g, p.x, p.z, r, ev.n, ev.el, (j, dx, dz) => { if (R) { const d = Math.sqrt(dx * dx + dz * dz); if (Math.abs(d - R) > 3) return; } if (ev.root) e.root[j] = Math.max(e.root[j], ev.root * holdK(g)); if (ev.knock) knock(g, j, dx, dz, ev.knock); if (ev.pull) knock(g, j, -dx, -dz, 10); }, ev.B, ev.carry); return; }
  if (ev.kind === 'beamAt') { const ux = sin(ev.a), uz = cos(ev.a); addFx(g, { type: 'bolt', owner: 0, el: ev.el, x: p.x, y: p.y + 1, z: p.z, x2: p.x + ux * 24, y2: p.y + 1, z2: p.z + uz * 24, dur: 0.18, color: COL[ev.el], seed: (ev.a * 100) | 0 });
    each(g, p.x + ux * 12, p.z + uz * 12, 13.8, -1, j => { const ax = e.x[j] - p.x, az = e.z[j] - p.z, al = ax * ux + az * uz, pe = Math.abs(ax * uz - az * ux); if (al > 0 && al < 24 && pe < 1.8) { damageEnemy(g, j, ev.n, { elem: bit(ev.el), noChain: true }); if (ev.B && e.alive[j]) { for (const c of ev.carry || []) status(g, j, c, ev.B, 1, 1); status(g, j, ev.el, ev.B, 1, 1); } } }); }
}

// ---- the tick: queued layers and moves, statuses, zones, knocks, the meter ----
const tmp = { x: 0, y: 0, z: 0 };
// the source a queued event's hits are logged under (src/sim/game.js nameSrc): the show-stopper's moves, or a Fusion's later layers, its bursts and its repeats
const EV_SRC = { stopper: 'show-stopper', godAll: 'show-stopper', hitAt: 'show-stopper', ringAt: 'show-stopper', beamAt: 'show-stopper', layer: 'fusion-layer', burst: 'fusion-layer', again: 'fusion-layer' };
export function fusionTick(g, dt) {
  const S = fusionState(g), e = g.en;
  S.bank = Math.min(F.reactPerSec, S.bank + F.reactPerSec * dt); S.shard = Math.min(8, S.shard + 8 * dt); S.fling = Math.max(0, S.fling - 6 * dt); if (S.loopCd > 0) S.loopCd -= dt;
  if (S.q.length) { const due = S.q.filter(v => v.t <= g.t); if (due.length) { S.q = S.q.filter(v => v.t > g.t); for (const v of due) { const s0 = g.nameSrc(EV_SRC[v.kind] || 'fusion-layer'); runEvent(g, S, v); g.curSrc = s0; } } }
  // statuses and knocks, on the enemies that carry any
  let w = 0;
  for (let n = 0; n < S.act.length; n++) {
    const i = S.act[n];
    if (!e.alive[i]) { clear(S, i); continue; }
    if (S.rc[i] > 0) S.rc[i] -= dt;
    for (let k = 0; k < 8; k++) { const o = i * 8 + k; if (S.elT[o] > 0) { S.elT[o] -= dt; if (S.elT[o] <= 0) { S.el[i] &= ~(1 << k); if (k === EI.poison) S.venom[i] = 0; } } }
    if (S.venom[i] > 0 && (S.el[i] & bit('poison'))) { S.venomAcc[i] += S.venom[i] * F.venom * dt * (g.v2 && g.v2['overgrowth-seed'] ? 0.75 : 1); if (S.venomAcc[i] >= 1) { const v = S.venomAcc[i], s0 = g.nameSrc('venom'); S.venomAcc[i] = 0; damageEnemy(g, i, v, { noCrit: true, elem: bit('poison') }); g.curSrc = s0; if (!e.alive[i]) { clear(S, i); continue; } } }
    if (S.kvx[i] || S.kvz[i]) { tmp.x = e.x[i]; tmp.y = e.y[i]; tmp.z = e.z[i]; moveXZ(tmp, S.kvx[i] * dt, S.kvz[i] * dt, KIND_LIST[e.kind[i]].radius, CFG.enemy.stepUp); e.x[i] = tmp.x; e.z[i] = tmp.z;
      { const v2 = S.kvx[i] * S.kvx[i] + S.kvz[i] * S.kvz[i]; if (v2 > 36 && g.colliders) { const c = solidAt(g.colliders, e.x[i], e.z[i], KIND_LIST[e.kind[i]].radius); if (c) { const v = Math.sqrt(v2); if (c.brk) smashProps(g, e.x[i], e.z[i], KIND_LIST[e.kind[i]].radius + 0.2); else { S.kvx[i] *= -0.3; S.kvz[i] *= -0.3; g.emit('chip', e.x[i], e.z[i], v); } { const s0 = g.nameSrc('knockback'); damageEnemy(g, i, 4 + v * 0.6, { noChain: true, noCrit: true }); g.curSrc = s0; } if (!e.alive[i]) { clear(S, i); continue; } } } }       // weight: an enemy thrown into a prop breaks it, thrown into rock it stops dead; both hurt
      const f = Math.max(0, 1 - F.knockDecay * dt); S.kvx[i] *= f; S.kvz[i] *= f; if (S.kvx[i] * S.kvx[i] + S.kvz[i] * S.kvz[i] < 0.04) S.kvx[i] = S.kvz[i] = 0; }
    if (!S.el[i] && !S.kvx[i] && !S.kvz[i] && S.rc[i] <= 0) { S.on[i] = 0; continue; }
    S.act[w++] = i;
  }
  S.act.length = w;
  // ground zones: an enemy standing in several takes only the strongest; they hurt four times a second
  if (S.zones.length) { S.zoneT -= dt; for (const zn of S.zones) { zn.t -= dt; if (zn.gt > 0) { zn.x += zn.vx * dt; zn.z += zn.vz * dt; zn.gt -= dt; if (zn.gt <= 0) zn.vx = zn.vz = 0; } } S.zones = S.zones.filter(zn => zn.t > 0); if (S.moving) S.moving = S.moving.filter(zn => zn.t > 0 && zn.gt > 0);
    if (S.zoneT <= 0) { S.zoneT = 0.25; S.tick++; S.zones.sort((a, b) => b.dps - a.dps);
      for (const zn of S.zones) { if (zn.cloud) { each(g, zn.x, zn.z, zn.r, -1, j => { for (const q of zn.cloud) { S.el[j] |= bit(q); S.elT[j * 8 + EI[q]] = Math.max(S.elT[j * 8 + EI[q]], F.statusT); if (q === 'poison' && !S.venom[j]) S.venom[j] = 1; } track(S, j); }); continue; }
        const s0 = g.nameSrc(zn.src || 'element-zone'); each(g, zn.x, zn.z, zn.r, -1, j => { if (S.zn[j] === S.tick && !(S.godUntil > g.t)) return; S.zn[j] = S.tick; g.inReact = zn.react | 0; damageEnemy(g, j, zn.dps * 0.25, { noCrit: true, elem: bit(zn.el), noChain: true }); if (e.alive[j] && zn.B && !(S.el[j] & bit(zn.el))) status(g, j, zn.el, zn.B, 1, zn.lvl); }); g.curSrc = s0; } g.inReact = 0; } }
  // the totems (lab simTick): each counts down and, once its wait is over and an enemy is within its reach, pulses on everything there with its layer (one cast a pulse: riders, links)
  if (S.totems.length) { for (const T of S.totems) { T.t -= dt; T.cd -= dt; if (T.t <= 0 || T.cd > 0) continue; let any = false; each(g, T.x, T.z, T.r, -1, () => { any = true; }); if (!any) continue;
      T.cd = T.rate; S.pulses++; const own = T.own, y = heightAt(T.x, T.z), cs = g.curSrc, ctx = { lvl: T.lvl, sc: 1, per: [], lp: T.lp, shard: T.shard, d: 'plant', own, ox: T.k === 0 && own ? own.x : undefined, oz: T.k === 0 && own ? own.z : undefined };       // sc 1: the lab's totem hits at full share, whatever cast planted it
      if (own && own.id && g.srcIndex) g.curSrc = g.srcIndex(own.id); else g.nameSrc('fusion-layer');
      addFx(g, { type: 'ring', owner: 0, el: T.el, x: T.x, y: y + 0.3, z: T.z, r: T.r, dur: 0.35, color: COL[T.el] }); g.emit('fxtotem', T.x, T.z, 1, T);
      each(g, T.x, T.z, T.r, -1, j => hit(g, T.B, T.k, j, ctx)); g.curSrc = cs; }
    S.totems = S.totems.filter(T => T.t > 0); }
  // the spines rider (lab tick): crowded by three enemies within 3 m, the summon fires eight spines all round, every 2 s (each spine pierces once)
  if (g.field) for (const m of g.field.monsters) { if (!m || !(FUSIONS[m.id] && FUSIONS[m.id].from || MONSTERS[m.id] && MONSTERS[m.id].roster)) continue; const B = buildFor(g, m.id); if (!B.riders.includes('spines')) continue;
    const SP = F.rider.spines; m.spT = (m.spT || 0) - dt; if (m.spT > 0) continue; let n = 0; each(g, m.x, m.z, SP.near, -1, () => { n++; }); if (n < SP.crowd) continue; m.spT = SP.every;
    const ctx = { lvl: lvlOf(m), sc: 1, per: [], sub: 1 }, s0 = g.nameSrc('spines');
    for (let s = 0; s < SP.n; s++) { const a = s * 0.7854, ux = sin(a), uz = cos(a), on = []; each(g, m.x + ux * SP.range / 2, m.z + uz * SP.range / 2, SP.range / 2 + 1, -1, j => { const ax = e.x[j] - m.x, az = e.z[j] - m.z, al = ax * ux + az * uz, pe = Math.abs(ax * uz - az * ux); if (al > 0 && al < SP.range && pe < 0.9) on.push([al, j]); });
      on.sort((p, q) => p[0] - q[0]); for (const [, j] of on.slice(0, 2)) hit(g, B, 0, j, ctx, SP.scale);
      addFx(g, { type: 'bolt', owner: 0, el: B.chain[0].el, x: m.x, y: m.y - 0.6, z: m.z, x2: m.x + ux * SP.range, y2: m.y - 0.6, z2: m.z + uz * SP.range, dur: 0.12, color: COL[B.chain[0].el], seed: s }); }
    g.curSrc = s0; g.emit('fxrider', m.x, m.z, g.field.monsters.indexOf(m), 'spines'); }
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
