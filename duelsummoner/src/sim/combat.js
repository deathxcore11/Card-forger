// Damage, status effects, explosions, drops and the little pools the view draws (telegraphs, effects).
import { kitDmg, kitKill } from './kits.js';
import { smashProps } from './smash.js';
import { K } from '../data/tuning.js';
import { sealKill } from './seals.js';
import { mightBracket, targetBracket } from './ledger.js';
import { CFG } from '../data/config.js';
import { KIND_LIST, KINDS } from '../data/enemies.js';
import { RUN } from '../data/waves.js';
import { FIELD_RULES, MARKS } from '../data/cards.js';
import { heightAt, moveXZ } from './terrain.js';
import { ELEMENTS } from '../data/elements.js';
import { aceFell, randomChest } from './aces.js';
import { rollRare } from './powerups.js';
import { procEvent } from './procs.js';
import { POWER } from '../data/powerups.js';
import { CAP, capTake } from './caps.js';
import { takeBuf, freeBuf } from './scratch.js';
import { sourceBracket, affinityBracket, overtimeBracket, sourceClass } from './ledger.js';
import { v2Hit, v2Crit, v2After, v2Kill, v2Burn, v2Hops } from './items3.js';
import { ruleHit, ruleDeath } from './desert.js';
import { takeGold } from './econ.js';
import { ECON } from '../data/economy.js';
import { healP, chainAdd } from './items4.js';
import { lingerK, tf } from './tomes.js';
import { teachKill, teachCrit } from './teach.js';

const KILL_KEY = ['', 'tfKillLightning', 'tfKillIce', 'tfKillPoison', 'tfKillWind', 'tfKillEarth', 'tfKillLight', 'tfKillDark'];
export const PICK_XP = 0, PICK_COIN = 1, PICK_HEART = 2;
const tmp = { x: 0, y: 0, z: 0 };

// ---- pools the view reads ----
export function makeTele(n) { const a = []; for (let i = 0; i < n; i++) a.push({ on: false, type: 0, x: 0, y: 0, z: 0, dx: 0, dz: 1, len: 0, w: 0, r: 0, arc: 0, t: 0, dur: 1, color: 0xff3020 }); return a; }
// type 0 line (from x,z along dx,dz, length len, width w), 1 disc (radius r), 2 fan (radius r, arc degrees, facing dx,dz)
export function addTele(list, spec) {
  for (let i = 0; i < list.length; i++) if (!list[i].on) { Object.assign(list[i], { on: true, t: 0, dur: 1, color: 0xff3020, arc: 0, len: 0, w: 0, r: 0, dx: 0, dz: 1 }, spec); return list[i]; }
  return null;
}
export function tickPool(list, dt) { for (let i = 0; i < list.length; i++) { const o = list[i]; if (o.on) { o.t += dt; if (o.t >= o.dur) o.on = false; } } }

// ---- damage to swarm enemies ----
export function damageEnemy(g, i, dmg, o) {
  const e = g.en; if (!e.alive[i]) return false;
  o = o || {};
  if (g.totemN || KIND_LIST[e.kind[i]].rule) { dmg = ruleHit(g, i, dmg, o); if (!(dmg > 0)) return false; }       // the desert rules: a shield, a mirror, the sand, a totem (sim/desert.js)
  let d = dmg;
  const el = o.elem || (o.flame ? ELEMENTS.fire.bit : 0), BD = g.bracketDmg, b4 = e.mark[i] > 0 ? targetBracket(MARKS.bonus + g.mods.markBonus) : 1, b1 = mightBracket(g.mods.dmgMult + (g.drumT > 0 ? 0.5 : 0) + (g.buf ? g.buf.might : 0)) * (g.rflow ? 1 + (g.rflow.step - 1) * 0.05 : 1);
  let cls = g.srcClassOf[g.curSrc]; if (cls === undefined) cls = g.srcClassOf[g.curSrc] = sourceClass(g.srcNames[g.curSrc]);
  const b2 = cls >= 0 ? sourceBracket(g.mods.drill[cls]) : 1, b8 = g.otStep > 0 ? overtimeBracket(g.otStep) : 1;
  let b3 = 1; if (el) { let sum = 0, cnt = 0; for (let k = 0; k < 8; k++) if (el & (1 << k)) { sum += g.mods.aff[k]; cnt++; } b3 = affinityBracket(sum / cnt); }
  if (g.fx3 && g.fx3.el[i]) { const sm = g.fx3.el[i], M = g.mods; if ((sm & 16) && M.liftMore) d *= 1 + M.liftMore; if ((sm & 32) && M.staggerMore) d *= 1 + M.staggerMore; }
  if (g.fx3 && g.fx3.erT[i] > g.t) d *= 1.12;       // Core Earth (D5): an enemy a Core Earth summon Staggered takes 12% more from every summon for 2 s       // the Wind and Earth capstones: lifted and Staggered enemies take more
  d *= b4 * b1 * b2 * b3 * b8; if (g.v2) d *= v2Hit(g, i, el, cls, dmg);
  if (cls === 0 && g.field && g.field.duelist) d *= kitDmg(g);       // the desert duelists' passives on summon hits (src/sim/kits.js)                                                    // brackets 4, 1 (knee), 2, 3 and 8: add within a bracket, multiply across
  let crit = 0;
  if (!o.noCrit && (g.rc() < FIELD_RULES.critChance + g.mods.crit + (o.critAdd || 0) + (g.fx3 && (g.fx3.el[i] & 64) ? g.mods.revealCrit || 0 : 0) || (g.v2 && v2Crit(g, i, cls)))) {       /* critAdd: the crit twist */ d *= Math.min(K.critCap, K.critBase + g.mods.critDmg); crit = 1; g.lastCrit = 1; teachCrit(g); if (g.procs && g.procs.length) procEvent(g, 'crit', { x: e.x[i], y: e.y[i], z: e.z[i] }); }
  if (BD) { const x1 = b1 - 1, x2 = b2 - 1, x3 = b3 - 1, x4 = b4 - 1, x5 = crit ? K.critBase - 1 : 0, x8 = b8 - 1, tot = x1 + x2 + x3 + x4 + x5 + x8; if (tot > 1e-9) { const sh = d / tot; BD[1] += sh * x1; BD[2] += sh * x2; BD[3] += sh * x3; BD[4] += sh * x4; BD[5] += sh * x5; BD[8] += sh * x8; } }       // where the damage came from, for the end-of-run screen (each bracket's share of the extra damage; no logs, so it stays inside the sim's maths rule)
  { const land = d < e.hp[i] ? d : e.hp[i] > 0 ? e.hp[i] : 0; g.logDealt(land, d - land); if (g.effTap) g.effTap(land); }       /* the log keeps the damage that landed, overkill apart (g.overkill); effTap: measuring only (tools/balancesim.mjs) */ if (el) { const T = g.elTally || (g.elTally = new Float64Array(8)); T[31 - Math.clz32(el & -el)] += d; }       // which element has dealt the most this run (a Totem Carrier resists it)
  e.hp[i] -= d; e.flash[i] = 0.07; g.emit('hit', d, e.x[i], e.z[i], crit | (el << 1));       // flags for the view: bit 0 crit, bits 1+ element mask
  if (e.cc && e.cc[i] === 2) e.cc[i] = 0;       // a hit wakes a sleeper (the sleep twist, src/data/moves.js CC.sleep)
  if (el & ELEMENTS.fire.bit) v2Burn(g, i, (ELEMENTS.fire.burn.dur + g.mods.burnDur) * lingerK(g), ELEMENTS.fire.burn.dps + g.mods.burnDps);
  const fresh = e.fresh[i]; e.fresh[i] = 0;
  const chainAfter = (el & ELEMENTS.lightning.bit) && !o.noChain;
  if (o.kx !== undefined) {
    const l = Math.sqrt(o.kx * o.kx + o.kz * o.kz) || 1, k = o.knock === undefined ? (e.ace[i] ? 0 : CFG.enemy.knock) : o.knock;       // a card hit pushes a swarm enemy 0.4 m away; an Ace is not pushed by it (a named push such as the Gust Ward still moves everything)
    tmp.x = e.x[i]; tmp.y = e.y[i]; tmp.z = e.z[i];
    moveXZ(tmp, o.kx / l * k, o.kz / l * k, KIND_LIST[e.kind[i]].radius, CFG.enemy.stepUp);
    e.x[i] = tmp.x; e.z[i] = tmp.z;
  }
  const x0 = e.x[i], z0 = e.z[i];
  const dead = e.hp[i] <= 0; if (dead) killEnemy(g, i);
  if (g.curChain >= 0 && g.fxHit) { const c = g.curChain; g.curChain = -1; g.fxHit(g, c, i, x0, z0, dead); g.curChain = c; }       // a Fusion's shot landed: its next layer fires from here (src/sim/fusion.js)
  if (chainAfter) chain(g, i, x0, z0, d * ELEMENTS.lightning.chain.falloff, 1 + v2Hops(g) + chainAdd(g));       // Conductor Rod, Spare Link
  if (g.v2) v2After(g, i, d, el, cls, x0, z0, dead, fresh, crit);
  return dead;
}

// lightning: arc to the nearest other enemy within a few metres for a fraction of the damage
var chainGrow = null; export function setChainGrow(fn) { chainGrow = fn; }       // Core Lightning (D5): sim/traits.js says how much harder each jump hits
function chain(g, from, x, z, dmg, hops) {
  const C = ELEMENTS.lightning.chain, e = g.en; let y = e.y[from]; const grow = chainGrow ? chainGrow(g) : 1;
  for (let h = 0; h < (hops || 1); h++) {       // one jump, or more with the Conductor Rod (a later jump may come back to an enemy already hit)
    const buf = takeBuf(), n = g.grid.query(x, z, C.radius, buf);
    let best = -1, bd = C.radius * C.radius;
    for (let k = 0; k < n; k++) { const j = buf[k]; if (j === from || !e.alive[j]) continue; const dx = e.x[j] - x, dz = e.z[j] - z, d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = j; } }
    freeBuf();
    if (best < 0) { if (g.v2 && g.v2['storm-jar'] && !g.v2s.jarOut) g.v2s.jar = Math.min(12, (g.v2s.jar | 0) + (hops || 1) - h); return; }       // Storm Jar: the jumps with nowhere to go are stored
    const bx = e.x[best], by = e.y[best], bz = e.z[best];
    addFx(g, { type: 'bolt', owner: 0, el: 'lightning', x: x, y: y + 0.9, z: z, x2: bx, y2: by + 0.9, z2: bz, dur: 0.3, seed: best + 1, w: 0.12 });       // the link arc: the record carries the source point as well as the target
    addFx(g, { type: 'ring', owner: 0, el: 'lightning', x: bx, y: by + 0.5, z: bz, r: 1.0, dur: 0.2, color: 0x7fe8ff });
    damageEnemy(g, best, dmg, { noCrit: true, noChain: true }); if (!e.alive[best]) tf(g, 'tfChainKills');       // a chain kill counts toward the Chain tome
    from = best; x = bx; y = by; z = bz; dmg *= C.falloff * grow;
  }
}
export const chainFrom = chain;

export function killEnemy(g, i) {
  const e = g.en; if (!e.alive[i]) return;
  teachKill(g, i);       // the item unlock tasks' kill counters (src/sim/teach.js)
  if ((g.fx3 && g.fx3.el[i]) || e.burn[i] > 0 || e.mark[i] > 0) tf(g, 'tfStatusKills');       // it died carrying a status: toward the Spread tome
  { const sm = g.fx3 ? g.fx3.el[i] : 0; if (e.kind[i] === 0) tf(g, 'tfHuskKills'); if (e.burn[i] > 0 || (sm & 1)) tf(g, 'tfBurnKills'); if (sm) for (let k = 1; k < 8; k++) if (sm & (1 << k)) tf(g, KILL_KEY[k]); }       // UNLOCK-14 counters: Dust Husks, enemies that died burning, and a status kill of each other element
  kitKill(g, i);       // Corvin's souls, Nemesh's riddle (src/sim/kits.js)
  e.alive[i] = 0; g.kills++; g.emit('kill', e.kind[i], e.x[i], e.z[i]); if (g.killBy) g.killBy[g.curSrc] = (g.killBy[g.curSrc] || 0) + 1;
  if (g.fxDie && (g.fx3.gild[i] > 0 || g.fx3.ghost[i])) g.fxDie(g, i);       // a gilded enemy drops a coin, Ghostfire jumps (src/sim/fusion.js rxDie)
  if (g.v2) { let c0 = g.srcClassOf[g.curSrc]; if (c0 === undefined) c0 = g.srcClassOf[g.curSrc] = sourceClass(g.srcNames[g.curSrc]); v2Kill(g, i, c0); }
  if (g.big) { if (g.mods.killHeal > 0 && g.kills % 20 === 0) healP(g, g.mods.killHeal); if (g.procs && g.procs.length) procEvent(g, 'kill', { x: e.x[i], y: e.y[i], z: e.z[i] }); } { let cl = g.srcClassOf[g.curSrc]; if (cl === undefined) cl = g.srcClassOf[g.curSrc] = sourceClass(g.srcNames[g.curSrc]); sealKill(g, cl); }
  if (g.mods.bell && g.kills % Math.max(10, Math.floor(K.bellEvery / g.mods.bell)) === 0 && capTake(g, CAP.BELL)) { const prev = g.curSrc; g.curSrc = g.srcIndex('graveyard-bell'); explode(g, e.x[i], e.y[i], e.z[i], 4, 0, K.bellBase, 0xc0c0ff); g.curSrc = prev; }       // Graveyard Bell: its own source, so the toll is the same whoever landed the kill
  const x = e.x[i], y = e.y[i], z = e.z[i], kind = KIND_LIST[e.kind[i]];
  const mg = e.mrg[i];                                                        // enemies merged into this one: their rewards are summed
  dropPickup(g, PICK_XP, x, y, z, 1 + mg);
  for (let k = 0; k <= mg; k++) {
    if (g.big) { if (g.rl() < ECON.killChance || g.frenzyT > 0) dropPickup(g, PICK_COIN, x + 0.6, y, z, ECON.killMaxDrop); }       // the big desert: gold from the act's kills pot, as much as it has dealt out (src/sim/econ.js)
    else if (g.rl() < RUN.coinChance * (g.diff.coin || 1) || g.frenzyT > 0) dropPickup(g, PICK_COIN, x + 0.6, y, z, (g.t < RUN.coinEarly.until ? RUN.coinEarly.mult : 1) * (g.frenzyT > 0 ? 2 : 1));      // the Coin Rite: every kill pays a coin, worth double       // the quiet first minutes pay a coin worth a few, so the first paid chest opens before 2:00
    if (g.rl() < RUN.heartChance) dropPickup(g, PICK_HEART, x - 0.6, y, z);
  }
  if (g.big && g.rl() < POWER.enemyChance) { const k = rollRare(g); if (k) dropPickup(g, k, x, y, z - 0.6); }       // the big desert: now and then a rare pickup from an ordinary kill
  if (e.ace[i]) aceFell(g, x, y, z); else if (g.big) randomChest(g, x, y, z);                                          // a star-crested Ace: extra reward and a chance of a Trophy Chest
  if (kind === KINDS.bloat || kind.boom) { const s0 = g.nameSrc('blast'); explode(g, x, y, z, kind.blast.radius, kind.blast.dmg * g.dmgMul, kind.blast.dmg, 0xff9030, kind.boom ? kind.name : 'Sand Bloat'); g.curSrc = s0; }       // a hit with no source of its own is named (game.js nameSrc)
  if (kind.rule) ruleDeath(g, i, kind, x, y, z);
  if (e.mark[i] > 0 && g.mods.markExplode && g.markDepth < K.explodeDepth && capTake(g, CAP.MARK_EXPLODE)) { g.markDepth++; const s0 = g.nameSrc('mark-blast'); explode(g, x, y, z, g.mods.markExplode.radius, 0, g.mods.markExplode.dmg, 0xb070ff); g.curSrc = s0; g.markDepth--; }       // victims of a mark blast do not blast again (depth), and the bucket holds a tick's worth (K.explodeBudget)
}

export function dropPickup(g, kind, x, y, z, val) {
  if (kind === PICK_COIN && g.big) { val = takeGold(g, g.coinShare || 'kills', val || 1); if (!val) return; }       // every coin on the big desert is gold from the act's pot: kills unless a place or a line throws it
  const m = g.pick; val = val || 1; const far = kind === PICK_XP && g.srcNames[g.curSrc] !== 'card-throw' ? 1 : 0;
  if (kind === PICK_XP) for (let i = 0; i < m.max; i++) if (m.alive[i] && m.kind[i] === PICK_XP && (m.x[i] - x) ** 2 + (m.z[i] - z) ** 2 < 1.44) { m.val[i] += val; if (far) m.far[i] = 1; return; }       // gems dropped within 1.2 m merge into one
  for (let i = 0; i < m.max; i++) if (!m.alive[i]) { m.alive[i] = 1; m.kind[i] = kind; m.x[i] = x; m.y[i] = y + 0.5; m.z[i] = z; m.val[i] = val; m.age[i] = 0; m.far[i] = far; m.ht[i] = -1; return; }
  if (kind >= 2) { let o = -1, oa = -1; for (let i = 0; i < m.max; i++) if (m.alive[i] && m.kind[i] === PICK_XP && m.age[i] > oa) { oa = m.age[i]; o = i; } if (o >= 0) { g.addXp(m.val[o]); m.kind[o] = kind; m.x[o] = x; m.y[o] = y + 0.5; m.z[o] = z; m.val[o] = val; m.age[o] = 0; m.far[o] = 0; m.ht[o] = -1; return; } }       // a heart or a power-up never vanishes in a full pool: it takes the oldest XP gem's slot and banks that gem's XP
  if (kind === PICK_XP) g.addXp(val);                                    // pool full: bank the XP directly
}

// ---- explosions: hurt the duelist (if pDmg) and every enemy and elite in range (if eDmg) ----
export function explode(g, x, y, z, r, pDmg, eDmg, color, src) {
  g.blastT = g.t;       // Volcano's trait: an explosion just went off
  if (!(pDmg > 0)) r *= g.reachK;       // Reach scales the player's own area bursts (the Locket nova, the Graveyard Bell, Mark blasts); a hostile blast (it hurts the duelist) never grows
  addFx(g, { type: 'ring', owner: pDmg > 0 ? 1 : 0, x, y, z, r, dur: src === 'Landing slam' ? 0.4 : 0.45, color: color || 0xff9030, vr: src === 'Landing slam' ? 6 : 0 });       // vr: the landing slam is drawn no wider than 6 m (view only; the hit is still its full radius)
  const p = g.p;
  if (pDmg > 0) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < r * r && Math.abs(p.y - y) < 2.5) { if (g.aiHitFn) g.aiHitFn(g, x, z); g.hurtPlayer(pDmg, true, src || 'an explosion'); } }
  if (eDmg > 0) {
    const e = g.en, buf = takeBuf(), n = g.grid.query(x, z, r, buf);       // its own list: a Bloat felled in this loop blasts inside it
    for (let k = 0; k < n; k++) {
      const i = buf[k]; if (!e.alive[i]) continue;
      const dx = e.x[i] - x, dz = e.z[i] - z;
      if (dx * dx + dz * dz < r * r) damageEnemy(g, i, eDmg, { noCrit: true });
    }
    freeBuf();
    for (const sp of g.sp) {
      if (!sp.alive) continue;
      const dx = sp.x - x, dz = sp.z - z;
      if (dx * dx + dz * dz < (r + sp.radius) * (r + sp.radius)) g.damageSpecial(sp, eDmg, x, z, { area: true });
    }
  }
}

export function addFx(g, spec) {
  if (spec.owner === 0 && g.colliders && g.colliders.big) { if (spec.type === 'ring' && (spec.r || 1) >= 1.5) smashProps(g, spec.x, spec.z, (spec.r || 1) * 0.8); else if (spec.type === 'fan') smashProps(g, spec.x + (spec.dx || 0) * (spec.r || 1) * 0.6, spec.z + (spec.dz === undefined ? 1 : spec.dz) * (spec.r || 1) * 0.6, (spec.r || 1) * 0.55); else if (spec.type === 'bolt' && spec.x2 !== undefined) smashProps(g, spec.x2, spec.z2, 0.9); }       // your side's blasts, swipes and bolts break the props they land on
  const list = g.fx;
  for (let i = 0; i < list.length; i++) if (!list[i].on) { Object.assign(list[i], { on: true, t: 0, dur: 0.4, r: 1, arc: 0, dx: 0, dz: 1, color: 0xff9030, owner: 2, el: null, vr: 0 }, spec); return list[i]; }
  return null;
}
export function makeFx(n) { const a = []; for (let i = 0; i < n; i++) a.push({ on: false, type: 'ring', owner: 2, el: null, x: 0, y: 0, z: 0, r: 1, arc: 0, dx: 0, dz: 1, t: 0, dur: 0.4, color: 0xff9030 }); return a; }

export { heightAt };



