// The field: 4 Monster Zones and 4 shared Spell and Trap Zones, level-up offers, Redraw / Banish / Pass, and Fusion.
import { kitStarter, kitFusionLevels, kitChestExtra, kitExtraCard, kitLeave } from './kits.js';
import { traitRing } from './traits.js';
import { v2Build, v2Event, v2Egg, v2MaxHp, v2Bell, v2BellUsed, v2Took, v2Sleeve } from './items3.js';
import { MONSTERS, FUSIONS, SPELLS, DUELISTS, OFFER, LEVELS, FIELD_RULES, XP, formOf } from '../data/cards.js';
import { rollSummon, mergeMods, mergeSlot4, rollSlot4, rollLevelStep, applyStep, stepText, powerOf, modOf, SUMMON_TIERS } from '../data/summonMods.js';
import { rollTier, rarityCtx, RARITY } from '../data/rarity.js';       // every rarity roll's odds, clock and luck
import '../data/basics.js';
import '../data/court.js';
import { SECRET_WAKES } from '../data/secretWakes.js';       // the Court's summons and Wend, Senna and the five gods join MONSTERS and DUELISTS (the Court's summons are owned only once won)       // the whole roster joins MONSTERS (offered only in a game made with { roster: true })
import '../data/duelists.js';       // the rest of the cast joins DUELISTS: the 16 duelists of the maps and the 8 secret duelists, each with its model, mouth, main summon and words
import { BOARDS } from '../data/boards.js';
import { addFx } from './combat.js';
import { monsterMul, knee } from './ledger.js';
import { STAT_BY_MOD } from '../data/stats.js';
import { ART_IDS } from '../data/itemArt.gen.js';
import { buildProcs, procEvent } from './procs.js';
import { K } from '../data/tuning.js';
import { RECIPES, TIERS, ELEMENTS } from '../data/elements.js';
import { fuseRoles, primaryRole } from '../data/roles.js';
import { elderOf, rosterOf, FUSION_LIST, GODS, SECRETS } from '../data/roster.js';
import { ITEMS, BLESSINGS, ITEM_CAPS, liveItem } from '../data/items.js';
import { canTake, itemCard, copyEff } from './copies.js';
import { addLineTake, nextRank, rankLabel, lineSays } from '../data/boonlines.js';
import { payGold } from './econ.js';
import { mutationFor } from './fusion.js';
const passGold = (g, n) => { if (g.big) return payGold(g, 'places', n); g.coins += n; return n; };       // the big desert: gold from the act's places share
import { ENCOUNTERS } from '../data/encounters.js';
import { elemBits } from '../data/elements.js';
import { X4 } from '../data/items4.js';
import { teachTier, teachFusion, teachAltar, teachSummonIn } from './teach.js';
import { healP, offerExtra, stepsPerLevel, keepAllMods, eggWarm, x4Spell, x4, x4Tribute } from './items4.js';
import { tomeStats, tomeStep, tf, leaves } from './tomes.js';
import { sleeveLevelDead } from './sleeveCaps.js';
import { TOMES, stepLine, BOUND_PAGES } from '../data/tomes.js';
const E_ALTAR = ENCOUNTERS.altar;

// the first levels come about every 30 s (the recordings), easing to the old curve by level 9 so Fusion timing is not pushed back
const earlyMul = level => 1 + (XP.early || 0) * Math.max(0, (XP.earlyTo - level) / (XP.earlyTo - 1));
export const xpNeeded = level => (XP.table ? tableXp(level) : XP.base + XP.perLevel * level + (XP.quad || 0) * level * level) * earlyMul(level);
function tableXp(level) { const T = XP.table; if (level <= T.length) return T[level - 1]; let v = T[T.length - 1]; for (let k = T.length; k < level; k++) v *= XP.tail; return v; }       // a data table of XP per level, then a steady climb (plain loops, so every machine agrees)

export function makeField(duelistId, rng, seed) {
  const D0 = DUELISTS[duelistId] || DUELISTS.kael, st = kitStarter(duelistId, seed), D = st ? Object.assign({}, D0, { start: st }) : D0;       // Straw's Stuffing: a random duelist's main summon (src/sim/kits.js)
  const f = { duelist: duelistId, monsters: [null, null, null, null], spells: [null, null, null, null], redraws: OFFER.redraws, banishes: OFFER.banishes, banished: new Set(), picks: 0, firstFusionAt: -1, bonusM: [0, 0, 0, 0], bonusS: [0, 0, 0, 0], start: D.start };
  f.monsters[0] = newMonster(D.start, 1, rng); if (rng) { const r = rollSummon(rng, 0, (MONSTERS[D.start] || {}).job, null, { minute: 0, stage: 0 }); f.monsters[0].rar = r.rarity; f.monsters[0].rm = r.mods; }       // the starter is a rolled copy too
  return f;
}
// Later stages borrow a real hand. The player still has to ride, land the
// seals, fight the live boss and choose their cards with normal game rules.
export function equipPractice(g, stage) {
  const f = g.field, m = f.monsters, rank = stage === 2 ? 4 : stage === 3 ? 7 : 10;
  const extras = ['rune-apprentice', 'gale-ferret', 'burrow-mole'];
  m[0].level = rank;
  for (let i = 0; i < Math.min(3, stage); i++) {
    const id = extras[i];
    if (MONSTERS[id] && id !== m[0].id) m[i + 1] = newMonster(id, rank, g.rcos);
  }
  const tomes = ['tome-reach', 'tome-heart', 'tome-tempo', 'tome-might'];
  const boosts = stage === 4 ? [5, 6, 6, 8] : stage === 3 ? [3, 3, 4, 0] : [2, 2, 0, 0];
  for (let i = 0; i < 4; i++) if (boosts[i]) {
    f.spells[i] = {id:tomes[i], level:boosts[i], sum:boosts[i], cd:0, rootFx:0, born:i};
    g.spellsSet = i + 1;
  }
  g.level = stage === 2 ? 16 : stage === 3 ? 38 : 65;
  g.xpNeed = xpNeeded(g.level);
  recompute(g);
  g.p.hp = g.p.maxHp;
}
function newMonster(id, level, rng) { return { id, level, cd: 0.1, ang: (rng ? rng() : 0) * 6.28, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0 }; }

export const def = id => MONSTERS[id] || FUSIONS[id];
export const isFused = id => !!FUSIONS[id];
export const monsterMax = id => (isFused(id) ? LEVELS.fusedMax : LEVELS.monsterMax);
export const trapOrSpell = id => SPELLS[id];
// the Fusion Reactor (owner, 28 Nov): a rarer drop from bosses and now and then an elite. It offers every Fusion that is ready, a Fusion of a Fusion included (that one only here), and an Overcharge so it is never wasted
export const REACTOR = { eliteChance: 0.15, overchargeCoins: 60 };
const REACTOR_CARDS = { overcharge: { name: 'Overcharge', kind: 'oneshot', rarity: 'rare', text: 'Every summon on your field gains a level. With every summon at its cap: ' + 60 + ' Tribute.' } };
export const isNested = id => { const F = FUSIONS[id]; return !!(F && F.from && F.from.some(p => FUSIONS[p])); };
export function cardDef(id) { return MONSTERS[id] || FUSIONS[id] || SPELLS[id] || REACTOR_CARDS[id] || (isCoins(id) ? COIN_CARD : undefined); }
// the Coin Purse card (owner, 9 Dec): with every zone and Sleeve slot taken, a level-up has spots nothing can fill (no new Sleeve without a free slot);
// each becomes a Coin Purse, the run's own coin purse pickup, paying coins by the tier it rolls (OFFER.coinCard). Ids coins-0, coins-1 ... one a spot
export const COIN_CARD = { name: 'Coin Purse', kind: 'coins', rarity: 'common', text: 'A fistful of Tribute.', art: 'pk-coin-purse' };
const COIN_TIERS = Object.keys(OFFER.coinCard);
// one hand never deals two Coin Purses of the same tier: a tier already in the hand steps up to the next free one (down only from the top); no extra roll, so the rest of the run's luck is unchanged
export function purseTier(out, r) {
  const has = t => out.some(c => c.kind === 'coins' && c.rarity === t); if (!has(r)) return r;
  const i = COIN_TIERS.indexOf(r), free = COIN_TIERS.filter(t => !has(t));
  return free.find(t => COIN_TIERS.indexOf(t) > i) || free[free.length - 1] || r;
}
export const isCoins = id => /^coins-\d+$/.test(String(id));

// current value of one attack parameter at the monster's level (base plus level 3/6/8 extras)
export function param(m, name) {
  const D = def(m.id), base = D.attack[name] || 0; let v = base;
  for (const lv of Object.keys(D.fx)) if (m.level >= +lv && D.fx[lv][name] !== undefined) v += D.fx[lv][name];
  if (m.rm) { if (name === 'length' || name === 'range') v *= 1 + modOf(m, 'reach'); else if (name === 'splash' || name === 'ring' || name === 'explodeRadius' || name === 'arc') v *= 1 + modOf(m, 'size'); }       // this copy's own roll (src/data/summonMods.js)
  if (m.tReach && (name === 'length' || name === 'range')) v *= 1 + m.tReach;       // the Reach tome (recompute sets it on every summon)
  return v;
}
export const damageOf = m => param(m, 'dmg') * monsterMul(m.id, m.lvShare || m.level) * powerOf(m);       // lvShare: Crown of Many's shared level (damage only)          // base x level x form x tier (the Ledger, section 8)

// ---- derived stats from spells ----
// ---- summons as weapons (SUM-13): level-up steps and the 4th slot ----
// the steps `n` level-ups would give this summon, rolled in order on a copy (a level card shows them; applyCard applies them)
function levelSteps(g, m, n) {
  const tmp = { rm: Object.assign({}, m.rm), slot4: m.slot4 }, out = [];
  for (let i = 0, N = n * (g.v2 ? stepsPerLevel(g) : 1); i < N; i++) { const st = rollLevelStep(g.rl, g.mods.luck, rarityCtx(g), tmp); applyStep(tmp, st); out.push(st); }       // Twin Forge: two modifiers grow a level
  return out;
}
function levelGrow(g, m, n, steps) {
  steps = steps || levelSteps(g, m, n); for (const st of steps) applyStep(m, st);
  if (steps.length) g.event('banner', def(m.id).name + ': ' + steps.map(stepText).join(', ') + '.');
}
// opens the gold 4th slot on one summon: one modifier at its own band, any stat
export function openSocket(g, m, src) { if (!m || m.slot4) return false; m.slot4 = Object.assign(rollSlot4(g.rl, m.rar || 'common'), { src }); return true; }
// the Fourth Socket item (D7, 11 Dec) opens the 4th slot on every summon in hand (also on one that arrives later); nothing else does; runs after every recompute
function syncSockets(g) {
  if (!g.rl || !g.items || !g.field || !g.items.includes('fourth-socket')) return;
  for (const m of g.field.monsters) if (m && !m.slot4) openSocket(g, m, 'item');
}
// a boon opens it on one summon. There is no pick screen yet, so the strongest summon in hand takes it
export function strongestSummon(f) { let best = null, bv = -1; for (const m of f.monsters) if (m) { const v = damageOf(m); if (!m.slot4 && v > bv) { bv = v; best = m; } } return best; }
export function recompute(g) { recomputeStats(g); syncSockets(g); }
function recomputeStats(g) {
  v2Build(g);
  const f = g.field, M = { reach: 0, burnDps: 0, burnDur: 0, markDur: 0, markBonus: 0, move: 0, dash: 0, maxLp: 0, pickup: 0, xp: 0, markExplode: null, monsterRate: 0,
    sleeveLuck: 0, sleeveBoost: 0, coinMult: 0, luck: 0, crit: 0, dashCd: 0, regen: 0, armour: 0, airJumps: 0, bossDmg: 0, talisman: 0, freeChestEvery: 0, bell: 0, dmgMult: 0, drill: [0, 0, 0, 0, 0], aff: [0, 0, 0, 0, 0, 0, 0, 0], toll: 0, locket: 0,
    stakes: 0, critDmg: 0, drillMon: 0, drillTrap: 0, drillSpell: 0, jumpH: 0, killHeal: 0, heartMul: 0, vaseLuck: 0, sight: 0, thorns: 0, ridePop: 0, rideBal: 0, rideSpin: 0, flowHold: 0, slamSize: 0, grindSpeed: 0, duneAir: 0, canyonVert: 0, ruinGrind: 0,
    durIce: 0, durLightning: 0, durPoison: 0, durWind: 0, durEarth: 0, durLight: 0, durDark: 0, iceCap: 0, chargeChain: 0, venomCap: 0, liftMore: 0, staggerMore: 0, revealCrit: 0, curseJump: 0, landPip: 0, comboWin: 0, reactDmg: 0, reactTwice: 0 };
  const WHOLE = { armour: 1, maxLp: 1, airJumps: 1 };
  const addMods = (mods, mul) => { mul = mul || 1; for (const k of Object.keys(mods)) if (k in M && typeof M[k] === 'number') M[k] += WHOLE[k] ? Math.round(mods[k] * mul) : mods[k] * mul; };
  if (g.metaMods) addMods(g.metaMods);
  if (g.big && g.opts && g.opts.board && BOARDS[g.opts.board]) addMods(BOARDS[g.opts.board].mods);       // the board's lean                                    // Deck Box ranks
  const src = {};                                                                   // stat mod key -> [[source name, value], ...]
  const note = (key, name, v) => { if (v && STAT_BY_MOD[key]) (src[key] || (src[key] = [])).push([name, v]); };
  if (g.metaMods) for (const k of Object.keys(g.metaMods)) note(k, 'Deck Box', g.metaMods[k]);
  const nth = {}; for (const id of (g.items || [])) { const n = nth[id] = (nth[id] | 0) + 1; addMods(ITEMS[id].mods, liveItem(id) && n > 1 ? copyEff(n) - copyEff(n - 1) : 1);       // a live item's later copies by the falling returns (ITEM-01)
    for (const k of Object.keys(ITEMS[id].mods)) note(k, ITEMS[id].name, ITEMS[id].mods[k]); }
  const lineN = {};
  (g.blessings || []).forEach((id, i) => { const m = (g.blessingMult && g.blessingMult[i]) || 1; if (BLESSINGS[id].line) { lineN[id] = (lineN[id] | 0) + 1; addLineTake(M, id, lineN[id], m); return; } addMods(BLESSINGS[id].mods, m); for (const k of Object.keys(BLESSINGS[id].mods)) note(k, BLESSINGS[id].name, WHOLE[k] ? Math.round(BLESSINGS[id].mods[k] * m) : BLESSINGS[id].mods[k] * m); });
  tomeStats(g, M, note);       // the Spells are tomes (5 Dec): one stat each, for every summon and its Fusions (src/sim/tomes.js)
  if (f.duelist === 'oren') { let lv = 0; for (const s of f.spells) if (s) lv += s.level; const v = Math.min(BOUND_PAGES.cap, BOUND_PAGES.perLevel * lv); M.monsterRate += v; note('monsterRate', 'Bound Pages', v); }       /* Oren: every Sleeve level held */
  M.drill[0] += M.drillMon; M.drill[2] += M.drillTrap; M.drill[3] += M.drillSpell;       // the big desert's items feed the source brackets the same way a Drill spell does
  for (const m of f.monsters) if (m && m.id === 'astral-magus') M.markExplode = { radius: param(m, 'explodeRadius'), dmg: param(m, 'explodeDmg') };
  // Tempo has a ceiling (it approaches x3): linear up to +100%, then a knee
  M.monsterRateRaw = M.monsterRate; M.monsterRate = knee(M.monsterRate, K.tempoKnee, K.tempoKneeK);
  M.raw = {}; for (const k of Object.keys(ITEM_CAPS)) { M.raw[k] = M[k]; if (M[k] > ITEM_CAPS[k]) M[k] = ITEM_CAPS[k]; }
  if (M.reach > K.reachCap) M.reach = K.reachCap;       // Reach: the one cap, however many sources stack (Widening Rite, Surveyor's Lens, a future Secret Fusion trait)
  M.raw.pickup = M.pickup; if (M.pickup > K.magCap) M.pickup = K.magCap;       // Magnet is clamped at K.magCap (+180%), not at the old item ceiling that cut Collector's Eye 5 to +10%          // ceilings on stacked stats; the raw sum stays for the stat panel
  g.sheetSrc = src; g.mods = M; buildProcs(g);
  const maxHp = g.oaths && g.oaths.glass ? 1 : v2MaxHp(g, g.cfgHp + M.maxLp);                  // Glass Oath: 1 LP and it cannot be raised
  if (maxHp !== g.p.maxHp) g.p.maxHp = maxHp;
}

// ---- Fusion ----
// Any two summons fuse (owner, 27 Nov): both at level 10; the Fusion starts again at level 1 and can fuse again at 10, up to rank 4 (Epic). The two named pairs keep their own Fusions.
// An any-pair Fusion is made on demand (anyFusion) and lives in FUSIONS like the named ones; its attack and body come from the fusion rule (src/sim/fusion.js, src/view/chimera.js).
export const rankOf = id => { const D = FUSIONS[id]; return D ? (D.rank || 1) : 0; };
const RANK_NAME = ['', 'Fusion', 'Greater Fusion', 'Super Fusion', 'Epic Fusion'];
// The lab's naming rule (src/lab/fusion.js fuse, lab Version 7): the newest two graft words, the Line's own last word, then Prime at rank 3 and Apex at rank 4,
// so a fusion of fusions never repeats its parent's name. A Fusion keeps its core (the Line's last word) and its words (newest first, at most three) for the next fusion.
export function fusionName(a, b, rank) {
  const A = def(a), B = def(b), plain = s => s.replace(/, form \d/, '').replace(/ (Prime|Apex)$/, '').split(' ');
  const core = (A && A.core) || plain(A.name).pop(), gw = (B && B.words && B.words[0]) || plain(B.name)[0], words = [...new Set([gw, ...((A && A.words) || [])])].filter(x => x !== core).slice(0, 3);
  return { core, words, name: words.slice(0, 2).join('-') + ' ' + core + (rank === 3 ? ' Prime' : rank === 4 ? ' Apex' : '') };
}
// FUS-18: a Fusion carries the set of its parents' roles (a creature with no set holds its one role); the elements it carries, in the order they were fused, are its .order (FUS-23)
const rolesOfId = id => { const D = MONSTERS[id] || FUSIONS[id]; return (D && D.roles) || [(D && D.role) || 'Strike']; };
function stampFusion(D, a, b, els) { D.roles = fuseRoles([rolesOfId(a), rolesOfId(b)]); D.role = primaryRole(D.roles); D.order = els.slice(); }
export function anyFusion(a, b) {
  const named = RECIPES.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)); if (named) return named.result;
  { const EL = elderOf(a, b); if (EL) { const id = 'es:' + EL.id; if (!FUSIONS[id]) { const A = def(a), B = def(b), at = Object.assign({}, A.attack || B.attack || { kind: 'line', dmg: 2.5, cd: 0.9, length: 16, pierce: 1, speed: 32 }); if (at.dmg) at.dmg *= 2.5;       // an Elder Secret: two Court God summons of different gods (roster.js ELDER_SECRETS), above the Secrets; its hit is the God rule's 2.5x of the Line (FUS-10), its own move not yet coded
        FUSIONS[id] = { name: EL.name, type: A.type, elements: [...new Set(A.elements.concat(B.elements))].slice(0, 3), from: [a, b], rank: 4, elder: true, rarity: 'legendary', forms: [{ fromLevel: 1, modelId: EL.modelId, scale: 1 }], text: 'An Elder Secret: ' + A.name + ' and ' + B.name + ', fused across two gods.', attack: at, fx: {}, fxText: {}, any: true }; stampFusion(FUSIONS[id], a, b, FUSIONS[id].elements); } return id; } }
  const rank = Math.max(rankOf(a), rankOf(b)) + 1; if (rank > 4 || a === b) return null;
  const id = 'fx:' + a + '+' + b; if (FUSIONS[id]) return id;
  const A = def(a), B = def(b), { core, words, name } = fusionName(a, b, rank);       // the lab's naming rule (src/lab/fusion.js fuse)
  const els = []; for (const e of A.elements.concat(B.elements)) if (!els.includes(e) && els.length < 4) els.push(e);
  FUSIONS[id] = { name, core, words, type: A.type, elements: els, flame: els.includes('fire'), from: [a, b], rank, rarity: ['common', 'rare', 'epic', 'legendary', 'legendary'][rank], forms: [{ fromLevel: 1, modelId: id, scale: 0.7 }, { fromLevel: 5, modelId: id, scale: 0.85 }, { fromLevel: 8, modelId: id, scale: 1 }],
    text: RANK_NAME[rank] + ' of ' + A.name + ' and ' + B.name + '.', attack: { kind: 'line', dmg: 2.5, cd: 0.9, length: 16, pierce: 1, speed: 32 }, fx: {}, fxText: {}, any: true };
  stampFusion(FUSIONS[id], a, b, els);
  { const N = namedOf(a, b); if (N) { FUSIONS[id].named = N.id; if (N.roles) { FUSIONS[id].roles = fuseRoles([FUSIONS[id].roles, N.roles]); FUSIONS[id].role = primaryRole(FUSIONS[id].roles); } if (N.model) { FUSIONS[id].baked = N.model; if (N.name) FUSIONS[id].name = N.name; FUSIONS[id].forms = FUSIONS[id].forms.map(f => Object.assign({}, f, { modelId: N.model })); } } }       // a pair the roster names (a named Fusion, a God, a Secret) wears its baked body (fx-*, god-*, sec-*) and that body's own name; the attack stays the fusion rule's
  return id;
}
// the roster's named entry for a pair, either order: two basics make a named Fusion, two named Fusions a God, two Gods a Secret (src/data/roster.js parents). A Fusion made in play answers by its .named.
let chimeraOn = false;       // Chimera Key, while fusionsReady looks for pairs: a chimera stands in for the named Fusion of its elements, so it may climb into a God recipe
const standIn = id => { const D = FUSIONS[id]; if (!D || D.named || !D.any || (D.rank || 1) !== 1) return null; const E = D.elements || [], hit = FUSION_LIST.find(e => e.elements.length === E.length && e.elements.every(x => E.includes(x))) || FUSION_LIST.find(e => e.elements.every(x => E.includes(x))); return hit ? hit.id : null; };
const rosterKey = id => (FUSIONS[id] ? FUSIONS[id].named || (chimeraOn ? standIn(id) : null) : (rosterOf(id) || {}).id) || null;
export function namedOf(a, b) { const A = rosterKey(a), B = rosterKey(b); if (!A || !B || A === B) return null; const has = e => e.parents.length === 2 && e.parents.includes(A) && e.parents.includes(B); return FUSION_LIST.find(has) || GODS.find(has) || SECRETS.find(has) || null; }
export function fusionsReady(g) {
  if (g.field.noFusion) return [];       /* Fusion is bought in the Deck Box, and needs two Monster Zones */
  chimeraOn = !!(g.v2 && g.v2['chimera-key']); try { return readyPairs(g); } finally { chimeraOn = false; }
}
function readyPairs(g) {
  const f = g.field, out = [], FL = FIELD_RULES.fusionLevel, bell = v2Bell(g), M = f.monsters.filter(m => m && m.level >= (bell ? 7 : FL));       // Seventh Bell: once a stage, one of the pair may be level 7
  const seen = new Set(); for (let i = 0; i < M.length; i++) for (let j = 0; j < M.length; j++) { if (i === j || (bell && M[i].level < FL && M[j].level < FL)) continue; const pk = [M[i].id, M[j].id].sort().join('|'); if (seen.has(pk)) continue; const id = anyFusion(M[i].id, M[j].id); if (id && !out.includes(id) && !(FUSIONS[id] && !FUSIONS[id].any && FUSIONS[id].from[0] !== M[i].id)) { out.push(id); seen.add(pk); } }       // one Fusion per pair: the summon that has been on the field longest is the Line       // the first is the Line: each order is its own Fusion (a named pair only one way)
  return out.slice(0, 4);
}
// the monsters of a Fusion pair you field that are not both at the Fusion level yet, lower first; .relax is set once the higher of the two has reached OFFER.fusionPushAt
// A named pair (RECIPES) comes first. Since any two summons fuse (owner, 27 Nov), with no named pair on the field the pair is the two highest-level summons that can fuse
// (ties: the higher rank, then the earlier zone), so a run climbs one pair to the Fusion as the loop says (pick, level to 10, fuse, repeat). Read-only: it never registers a Fusion.
const canFuse = (a, b) => a !== b && (!!RECIPES.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)) || !!elderOf(a, b) || Math.max(rankOf(a), rankOf(b)) < 4);
const pushIds = (ma, mb, FL) => { const ids = [ma, mb].filter(m => m.level < FL).sort((x, y) => x.level - y.level).map(m => m.id); ids.relax = Math.max(ma.level, mb.level) >= OFFER.fusionPushAt; return ids; };
export function pairPush(g) {
  const f = g.field, FL = FIELD_RULES.fusionLevel;
  if (g.v2 && g.v2['chimera-key'] && g.rl() < X4.chimeraKey) { const none = []; none.relax = false; return none; }       // Chimera Key: the named partner is pushed half as often
  for (const r of RECIPES) {
    const ma = f.monsters.find(m => m && m.id === r.a), mb = f.monsters.find(m => m && m.id === r.b); if (!ma || !mb) continue;
    if (ma.level >= FL && mb.level >= FL) continue;
    return pushIds(ma, mb, FL);
  }
  if (!f.noFusion) {
    const M = f.monsters.map((m, z) => (m ? { m, z } : null)).filter(Boolean).sort((x, y) => y.m.level - x.m.level || rankOf(y.m.id) - rankOf(x.m.id) || x.z - y.z).map(x => x.m);
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { if ((M[i].level >= FL && M[j].level >= FL) || !canFuse(M[i].id, M[j].id)) continue; return pushIds(M[i], M[j], FL); }
  }
  const none = []; none.relax = false; return none;
}
export function doFusion(g, id) {
  const r = RECIPES.find(x => x.result === id) || (FUSIONS[id] && FUSIONS[id].from && { a: FUSIONS[id].from[0], b: FUSIONS[id].from[1], tier: 'fusion' }); if (!r) return false;
  const f = g.field, ia = f.monsters.findIndex(m => m && m.id === r.a), ib = f.monsters.findIndex(m => m && m.id === r.b);
  if (ia < 0 || ib < 0) return false;
  { const P = g.sumPeak || (g.sumPeak = {}); for (const m of [f.monsters[ia], f.monsters[ib]]) if (m.level > (P[m.id] || 0)) P[m.id] = m.level; (g.fusedPairs || (g.fusedPairs = [])).push([r.a, r.b]); }       // what the unlock rules need to know of the parents
  { const pa = f.monsters[ia], pb = f.monsters[ib], nm = newMonster(id, Math.min(LEVELS.fusedMax, TIERS[r.tier].startLevel + kitFusionLevels(g)), g.rcos);       /* Brann's Tempered: 2 levels higher */ nm.rm = mergeMods(pa.rm, pb.rm, g.v2 && keepAllMods(g)); if (g.v2 && keepAllMods(g)) x4(g).chimeraSkip = (x4(g).chimeraSkip | 0) + 1;       /* Chimera Heart: every modifier, and the next level-up is the price */ { const s4 = mergeSlot4(pa.slot4, pb.slot4); if (s4) nm.slot4 = s4; } nm.rar = SUMMON_TIERS[Math.max(SUMMON_TIERS.indexOf(pa.rar || 'common'), SUMMON_TIERS.indexOf(pb.rar || 'common'))]; if (pa.colossus || pb.colossus) nm.colossus = pa.colossus || pb.colossus;       /* Colossus Collar: the Giant stays a Giant */ f.monsters[Math.min(ia, ib)] = nm; } f.monsters[Math.max(ia, ib)] = null;      // takes one zone, frees the other
  if (g.v2 && (g.sumPeak[r.a] < FIELD_RULES.fusionLevel || g.sumPeak[r.b] < FIELD_RULES.fusionLevel)) v2BellUsed(g);
  if (f.firstFusionAt < 0) f.firstFusionAt = g.t;
  teachFusion(g, id, !!mutationFor(g, id));       // the item unlock tasks (chimeras, mutations, an early Fusion: src/sim/teach.js); the lab's mutation roll (80% standard, 15% Twin-Core, 5% Prismatic), once per Fusion per run, from the run's fusion dice
  g.fusions++; if (leaves(id) >= 4) tf(g, 'tfQuads'); { const k = fusionKind(id); if (k === 'god') g.godFusions++; else if (k === 'secret') g.secretFusions++; }       // the score's God and Secret terms and the save's God Fusion count read these
  g.fusionIds.push(id); recompute(g); g.event('banner', FUSIONS[id].name + ' is summoned!'); g.event('summon', id); g.event('fused', id);
  return true;
}
// a secret duelist's opening (UNLOCK-16, src/data/secretWakes.js): a run as Thrum starts with the Fusion of his Pendulum Mantis and Rod Heron already made, both brought to the
// Fusion level first so the Fusion is the one any run would make. The others' openings are data only (their maps are not made). Returns true when an opening was applied.
export function wakeOpening(g) {
  const W = SECRET_WAKES[g.field && g.field.duelist], O = W && W.opening; if (!O || !O.built || O.kind !== 'fusion') return false;
  const f = g.field, [a, b] = O.parents, FL = FIELD_RULES.fusionLevel, ia = f.monsters.findIndex(m => m && m.id === a); if (ia < 0 || !MONSTERS[b]) return false;
  const ib = f.monsters.findIndex((m, i) => !m && i !== ia); if (ib < 0) return false;
  f.monsters[ia].level = FL; f.monsters[ib] = newMonster(b, FL, g.rcos); f.monsters[ib].rar = f.monsters[ia].rar;
  const id = anyFusion(a, b); if (!id || !doFusion(g, id)) { f.monsters[ib] = null; return false; }
  g.event('banner', 'Thrum keeps time: the run opens with ' + FUSIONS[id].name + ' already made.'); return true;
}
// what a Fusion is: 'god' when the roster names it a God (two named Fusions), 'secret' for a Secret (two Gods) or an Elder Secret (two Court God summons of different gods), else 'fusion'
export function fusionKind(id) { const D = FUSIONS[id]; if (!D) return null; if (D.elder) return 'secret'; const N = D.named ? rosterOf(D.named) : null; return N && (N.kind === 'god' || N.kind === 'secret') ? N.kind : 'fusion'; }

// ---- offers ----
function rarityRoll(g) { return rollTier('card', rarityCtx(g), g.rl); }       // the tier a level-up slot asks for: src/data/rarity.js (clock, stage, difficulty and luck)
const ORDER = ['common', 'rare', 'epic', 'legendary'];

// every card the duelist can be offered right now
export function candidates(g, minRarity, open) {
  const f = g.field, c = [], free = !!open || f.monsters.some(m => !m), freeS = !!open || f.spells.some(s => !s);       /* open: as if a zone of each kind were free (the swap cards of a full field, swapCards below) */
  const minI = minRarity ? ORDER.indexOf(minRarity) : 0;
  const push = (id, kind, isNew, to) => { if (MONSTERS[id] && MONSTERS[id].god && !courtPush(g, f, c, id, isNew, to)) return; const RB = MONSTERS[id] && MONSTERS[id].roster; if (RB && !(g.opts && g.opts.roster)) return; if (MONSTERS[id] && g.unlockedSummons && !g.unlockedSummons.has(id)) return; if (MONSTERS[id] && isNew && g.pool && !g.pool.has(id)) return;       /* only the run's chosen pool deals new summons (LOAD-02); one already on the field still levels and fuses */       /* a save owns 8 summons at first and unlocks the rest (src/core/summonUnlocks.js) */ if (!RB && g.unlockedCards && (MONSTERS[id] || SPELLS[id]) && !g.unlockedCards.has(id)) return;       /* the roster's basics are all in the pool of a roster game (their unlock rules are not set yet) */ const d = cardDef(id); if (f.banished.has(id)) return; if (kind === 'monster') { const own = f.monsters.find(x => x && x.id === id); if (isNew) c.push({ id, kind, isNew, to, any: true, rarity: 'common' }); else if (!minI) c.push({ id, kind, isNew, to, rarity: FUSIONS[id] ? d.rarity || 'common' : (own && own.rar) || 'common', roll: own && own.rm, slot4: own && own.slot4 }); return; }       /* a base summon has no rarity of its own: a new copy rolls one when it is dealt (below); an upgrade shows the copy on the field */ if (ORDER.indexOf(d.rarity || 'common') >= minI) c.push({ id, kind, isNew, to, rarity: d.rarity || 'common' }); };
  for (const id of Object.keys(MONSTERS)) {
    const m = f.monsters.find(x => x && x.id === id);
    if (m) { if (m.level < monsterMax(id)) push(id, 'monster', false, m.level + 1); }
    else if (free && !f.monsters.some(x => x && FUSIONS[x.id] && FUSIONS[x.id].from.includes(id))) push(id, 'monster', true, 1);
  }
  for (const id of Object.keys(FUSIONS)) { const m = f.monsters.find(x => x && x.id === id); if (m && m.level < LEVELS.fusedMax) push(id, 'monster', false, m.level + 1); }
  for (const id of Object.keys(SPELLS)) {
    const s = f.spells.find(x => x && x.id === id);
    if (s) { if (s.level < LEVELS.spellMax && !sleeveLevelDead(g, id)) push(id, 'spell', false, s.level + 1); } else if (freeS && !sleeveLevelDead(g, id)) push(id, 'spell', true, Math.min(LEVELS.spellMax, 1 + bonusFree(f.spells, f.bonusS)));       /* a Sleeve whose stat is full is never dealt (Bible 7.2, src/sim/sleeveCaps.js) */
  }
  return c;
}

// a Court God summon (DUEL-37): dealt only once its god is beaten (opts.meta.court lists the ones won), and very rarely; one already on the field levels as any summon. Returns false when the caller is done with it
export const COURT_DRAW = 0.03;
function courtPush(g, f, c, id, isNew, to) {
  const won = g.opts && g.opts.meta && g.opts.meta.court, own = f.monsters.find(x => x && x.id === id);
  if (own || !isNew) { if (own && !f.banished.has(id)) c.push({ id, kind: 'monster', isNew: false, to, rarity: own.rar || 'common', roll: own.rm, slot4: own.slot4 }); return false; }
  if (!won || !won.includes(id) || f.banished.has(id) || g.rl() >= COURT_DRAW) return false;
  c.push({ id, kind: 'monster', isNew: true, to, any: true, rarity: 'common' }); return false;
}
function bonusFree(slots, bonus) { const i = slots.findIndex((x, k) => !x && bonus[k] > 0); return i >= 0 ? bonus[i] : 0; }
// Offer rules: an owned monster's upgrade is in at most one of the three slots, and in at most 2 of any 3 consecutive offers
// (a Redraw or Banish rebuilds the current offer and is exempt, so spending one is how you ask for more).
const nOffer = g => OFFER.size + (g.v2 ? offerExtra(g) : 0);       // Twin Forge: one more card
export function buildOffer(g, minRarity, reroll) {
  const f = g.field, D = DUELISTS[f.duelist] || DUELISTS.kael, pool = candidates(g, minRarity), out = [];
  const H = g.upgHist || (g.upgHist = []), isUp = c => c.kind === 'monster' && !c.isNew;
  const push = pairPush(g), allow = reroll || H.length < 2 || !(H[H.length - 1] && H[H.length - 2]) || push.relax;
  const dropUps = () => { for (let i = pool.length - 1; i >= 0; i--) if (isUp(pool[i])) pool.splice(i, 1); };
  const take = c => { out.push(c); const i = pool.indexOf(c); if (i >= 0) pool.splice(i, 1); if (isUp(c)) dropUps(); };
  const shortOf = () => pool.filter(c => !isUp(c)).length + (f.monsters.some(m => !m) ? 0 : swapCards(g, []).length);       // the real cards a hand could hold without a summon's level
  const relaxed = !allow && OFFER.purseOnlyShort && shortOf() < 2;       // the two-in-three rule never leaves a hand short: a Coin Purse is not a choice (owner, 10 Dec)
  if (!allow && !relaxed) dropUps();
  if (push.length && minRarity) { const extra = candidates(g).find(c => c.id === push[0] && !c.isNew); if (extra && !pool.some(x => x.id === extra.id)) pool.push(extra); }       // a chest's rarity floor never hides the Fusion pair's upgrade
  const seen = g.upgSeen || (g.upgSeen = {}); g.offerN = (g.offerN || 0) + (reroll ? 0 : 1);
  if (!reroll && g.lastOffered) { const avoid = new Set(g.lastOffered), keep = pool.filter(c => !(c.isNew && avoid.has(c.id))); if (keep.length >= nOffer(g)) { pool.length = 0; pool.push(...keep); } }       // a new card you passed on does not come straight back
  // forced cards: the partner monster by level 3
  if (g.level >= OFFER.secondMonsterByLevel && !f.monsters.some(m => m && (m.id === D.second || (FUSIONS[m.id] && FUSIONS[m.id].from.includes(D.second))))) {
    const c = pool.find(x => x.id === D.second && x.isNew); if (c) take(c);
  }
  if (OFFER.guaranteeMonsterUpgrade && (allow || relaxed) && out.length < nOffer(g) && !out.some(isUp)) {
    const ups = pool.filter(x => x.kind === 'monster' && !x.isNew), pu = push.length ? ups.find(x => x.id === push[0]) : null;
    if (pu) take(pu); else if (ups.length) { let best = ups[0]; for (const u of ups) if ((seen[u.id] === undefined ? -1 : seen[u.id]) < (seen[best.id] === undefined ? -1 : seen[best.id])) best = u; take(best); }       // the guaranteed upgrade rotates to the monster offered longest ago
  }
  while (out.length < nOffer(g) && pool.length) {
    const want = rarityRoll(g);
    let tier = pool.filter(c => c.any || c.rarity === want);
    if (!tier.length) for (let d = 1; d < 4 && !tier.length; d++) tier = pool.filter(c => c.rarity === ORDER[Math.max(0, ORDER.indexOf(want) - d)]) || [];
    if (!tier.length) tier = pool;
    take(tier[Math.floor(g.rl() * tier.length)]);
  }
  if (!minRarity && !reroll) { const zm = f.monsters.some(x => !x) ? -1 : lowestSwap(f, D); const xc = kitExtraCard(g, out, zm); if (xc) { const r = rollSummon(g.rl, g.mods.luck, (MONSTERS[xc.id] || {}).job, null, rarityCtx(g)); xc.rarity = r.rarity; xc.roll = r.mods; delete xc.any; out.push(xc); } }       // Straw's Stuffing: one extra summon from outside the pool (src/sim/kits.js)
  if (out.length < nOffer(g) && !minRarity) { const sw = swapCards(g, out); while (out.length < nOffer(g) && sw.length) out.push(sw.splice(Math.floor(g.rl() * sw.length), 1)[0]); }       // a level-up deals three: a full field is topped up with swap cards
  if (!minRarity && !(OFFER.purseOnlyShort && out.length >= 2)) for (let k = 0; out.length < nOffer(g); k++) { let r = rarityRoll(g); r = purseTier(out, r); const n = OFFER.coinCard[r] || OFFER.passCoins; out.push({ id: 'coins-' + k, kind: 'coins', isNew: false, rarity: r, amount: n, text: COIN_CARD.text + ' +' + n + ' Tribute.' }); }       // and what is still short is Coin Purses
  const leashOnly = g.x4s && g.x4s.leash >= 0 && !f.monsters.some((x, k) => !x && k !== g.x4s.leash);       // Twin Leash: when its zone is the only one free, a new summon comes common
  for (const c of out) if (c.any) { const r = rollSummon(g.rl, g.mods.luck, (MONSTERS[c.id] || {}).job, minRarity === 'legendary' ? 'epic' : minRarity, rarityCtx(g), leashOnly ? 'common' : null); c.rarity = r.rarity; c.roll = r.mods; delete c.any; }       // each new summon dealt is its own copy: rarity from luck, then its modifiers
  for (const c of out) if (c.kind === 'monster' && !c.isNew) { const own = f.monsters.find(x => x && x.id === c.id); if (own && c.to > own.level) c.steps = levelSteps(g, own, c.to - own.level); }       // the level card names its step: each level-up rolls a rarity like a weapon
  for (const c of out) if (c.kind === 'spell' && TOMES[c.id]) { const st = tomeStep(g, c.id); c.rarity = st.rarity; c.mul = st.mul; c.text = stepLine(c.id, st.mul); }       // a tome card rolls its rarity, and the rarity sizes its step (TOME_MUL; Gamble x0.5 to x2)
  for (const c of out) { if (isUp(c)) seen[c.id] = g.offerN; } if (!reroll) g.lastOffered = out.map(c => c.id); else g.lastOffered = out.map(c => c.id);
  const flag = out.some(isUp); if (reroll && H.length) H[H.length - 1] = flag; else H.push(flag); if (H.length > 3) H.shift();
  return out;
}

// Swap cards: with every Monster Zone full, a level-up used to deal only the levels of what is held (one summon on a new save: the same cards every
// time, then fewer, then none). The hand is topped up to three with summons of the run's pool that are not on the field: taking one puts it in the zone
// of the lowest-level summon, which leaves the field. The duelist's main summon and a Fusion are never swapped out, so with one Monster Zone the other
// summons wait for a second zone (bought in the Deck Box). Sleeves are never swapped (owner, 9 Dec): with every Sleeve slot full a level-up deals only
// the Sleeves held, to level them; a new Sleeve comes only while a slot is free (candidates above).
function lowestSwap(f, D) { let b = -1; f.monsters.forEach((x, i) => { if (x && x.id !== (f.start || D.start) && !FUSIONS[x.id] && (b < 0 || x.level < f.monsters[b].level)) b = i; }); return b; }
export function swapCards(g, have) {
  const f = g.field, D = DUELISTS[f.duelist] || {}, held = new Set((have || []).map(c => c.id)), out = [];
  const lowest = (slots, ok) => { let b = -1; slots.forEach((x, i) => { if (x && ok(x) && (b < 0 || x.level < slots[b].level)) b = i; }); return b; };
  const zm = f.monsters.some(x => !x) ? -1 : lowest(f.monsters, m => m.id !== (f.start || D.start) && !FUSIONS[m.id]);
  if (zm < 0) return out;
  for (const c of candidates(g, null, true)) {
    if (!c.isNew || held.has(c.id)) continue;
    if (c.kind === 'monster' && !f.monsters.some(x => x && x.id === c.id)) out.push(Object.assign(c, { to: 1, swap: zm, swapFor: f.monsters[zm].id }));
  }
  return out;
}

// two summons at their cap: the level-up that follows offers their Fusion, first in the row (owner, 28 Nov); on the big desert a chest no longer does (CARD-01, 11 Dec)
function withFusion(g, cards) {
  const ready = fusionsReady(g).filter(id => !isNested(id)); if (!ready.length || cards.some(c => c.kind === 'fusion')) return cards;       // a third parent is added at a Reactor, never here
  const fc = { id: ready[0], kind: 'fusion', isNew: true, to: 1, rarity: 'epic' };
  return [fc].concat(cards.slice(0, Math.max(0, nOffer(g) - 1)));
}
// the order a hand is dealt in (owner, 10 Dec: "summons always first"): buildOffer takes the forced and guaranteed cards first, so a summon's level sat in
// the first spot of nearly every hand. The real cards are laid out in a shuffled order; a ready Fusion stays first (28 Nov) and Coin Purses stay last.
// The order comes from a hash of the run's seed and the moment, never from a random stream, so what is dealt and every stream stay as they were.
export function dealOrder(g, cards) {
  const f = g.field || {}, head = cards.length && cards[0].kind === 'fusion' ? 1 : 0; let end = cards.length; while (end > head && cards[end - 1].kind === 'coins') end--;
  let h = ((g.seed | 0) ^ Math.imul((g.offerN | 0) + 1, 0x9E3779B1) ^ Math.imul((g.level | 0) + 7, 0x85EBCA6B) ^ Math.imul(((f.redraws | 0) << 4) + (f.banishes | 0) + 1, 0xC2B2AE35)) >>> 0;
  const next = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
  for (let i = end - 1; i > head; i--) { const j = head + Math.floor(next() * (i - head + 1)), t = cards[i]; cards[i] = cards[j]; cards[j] = t; }
  return cards;
}
export function openLevelOffer(g) {
  const cards = dealOrder(g, withFusion(g, buildOffer(g))); if (g.v2) v2Sleeve(g, cards); const must = mustSleeve(g, cards);
  if (!cards.length) { passGold(g, OFFER.passCoins); g.pendingLevels--; g.event('banner', 'Nothing to offer. +' + OFFER.passCoins + ' Tribute.'); return; }
  g.offer = { type: 'level', cards, leave: false, ...(must ? { mustSleeve: must } : {}) };
  g.event('offer', null);
}
// Must Sleeve (UNLOCK-18): the save's Must Sleeve is dealt as one card of the normal offer at the first level-up with a free Sleeve slot; once dealt (taken or
// passed) it is not forced again. It takes the place of the last real card (a ready Fusion stays first, Coin Purses stay last), so the offer is never bigger.
function mustSleeve(g, cards) {
  const M = g.opts && g.opts.meta && g.opts.meta.must, id = M && M.sleeve, f = g.field; if (!id || g.mustSleeveDone || !f.spells.some(s => !s)) return null;
  if (f.spells.some(s => s && s.id === id) || f.banished.has(id)) { g.mustSleeveDone = true; return null; }
  g.mustSleeveDone = true; if (cards.some(c => c.id === id)) return id;
  const c = candidates(g).find(x => x.id === id && x.isNew); if (!c) return null;
  let at = cards.length; while (at > 0 && cards[at - 1].kind === 'coins') at--;
  if (at > 0 && cards[at - 1].kind !== 'fusion' && cards.length >= nOffer(g)) cards[at - 1] = Object.assign({}, c, { must: true }); else cards.splice(at, 0, Object.assign({}, c, { must: true }));
  return id;
}
// ---- the big desert's chests: one item each ----
const TIERS4 = ['common', 'rare', 'epic', 'legendary'];
export const isBetterChest = chest => !!chest && (chest.kind === 'sealed' || !!chest.trophy || !!chest.guaranteed);       // the better Chest (ITEM-09): an elite's Trophy, a sealed chest, a Wager's prize; the view draws it in its richer look
export function rollItemTier(g, chest) {
  if (g.forceChest) return g.forceChest;       // test hook only
  const sealed = isBetterChest(chest);       // the better Chest rolls the Elite table
  return rollTier(sealed ? 'elite' : 'chest', rarityCtx(g, (g.stakes || 0) * RARITY.stakesLuck), g.rl);       // the odds, the clock and the stage are all in src/data/rarity.js
}
// the app offers only items that have their own picture (opts.itemArt): a chest never shows a card without one (owner, 28 Nov). The picture is the item's it- model
// in the game's model list (data/itemArt.gen.js, tools/item-art.mjs), so a new item joins the chests the day its model lands; the balance sim passes itemArt 'all'
// to deal the whole planned pool. Cut items (5 Dec plan) are never dealt where the game ships (the app and the balance sim set itemArt); the old test modes keep their old pools.
export const itemHasArt = id => ART_IDS.has('it-' + id);
export const artOk = (g, id) => !(g.opts && g.opts.itemArt) || (liveItem(id) && (g.opts.itemArt === 'all' || itemHasArt(id)));
export function itemPool(g, tier) { return Object.keys(ITEMS).filter(id => (g.big || !ITEMS[id].big) && artOk(g, id) && ITEMS[id].rarity === tier && canTake(g, id) && (!g.unlockedItems || g.unlockedItems.has(id))); }
// Pick 1 of 3 (the score sign, and the Witness Stones: src/sim/pockets.js): an item; step 1 one, step 2 a choice of two, step 3 a choice of three; each card's tier rolled like a chest's
export function pickOffer(g, n, source) {
  const ids = [], cards = []; for (let k = 0; k < n; k++) { let ti = TIERS4.indexOf(rollItemTier(g, { kind: 'chest' })), pool = []; while (ti >= 0 && !(pool = itemPool(g, TIERS4[ti]).filter(id => !ids.includes(id))).length) ti--;
    if (!pool.length) for (ti = 0; ti < 4 && !pool.length; ti++) pool = itemPool(g, TIERS4[ti]).filter(id => !ids.includes(id)); if (!pool.length) break; const id = pool[Math.floor(g.rl() * pool.length)]; ids.push(id); cards.push(itemCard(g, id)); }
  if (!cards.length) { g.event('banner', 'This place has nothing left to give.'); return false; }
  g.offer = { type: 'item', cards, leave: true, source }; g.event('offer', null); return true;
}
// the offer a chest opens: one item of the rolled tier (a tier with nothing left steps down); null when there is nothing at all
export function itemChestOffer(g, chest) {
  if (!chest.rolled) chest.rolled = rollItemTier(g, chest);
  let ti = TIERS4.indexOf(chest.rolled), ids = itemPool(g, TIERS4[ti]); while (!ids.length && ti > 0) { ti--; ids = itemPool(g, TIERS4[ti]); }
  if (!ids.length) for (ti = 0; ti < 4 && !ids.length; ti++) ids = itemPool(g, TIERS4[ti]);
  if (!ids.length) return null; let id = ids[Math.floor(g.rl() * ids.length)]; const tier = ITEMS[id].rarity; chest.rarity = chest.rolled = tier;
  // Must item (UNLOCK-18): the first Chest of the run whose roll lands on the Must's rarity gives it in place of the drawn pick. The roll and the loot stream are untouched
  const M = g.opts && g.opts.meta && g.opts.meta.must, must = M && M.item; let isMust = false;
  if (must && !g.mustItemDone && ITEMS[must] && ITEMS[must].rarity === tier) { g.mustItemDone = true; if (ids.includes(must)) { id = must; isMust = true; } }
  const cards = [itemCard(g, id)]; for (let k = kitChestExtra(g); k > 0; k--) { const rest = ids.filter(x => !cards.some(c => c.id === x)); if (!rest.length) break; cards.push(itemCard(g, rest[Math.floor(g.rl() * rest.length)])); }       // Pell's House Edge: one more item to pick from
  return { type: 'chest', itemChest: true, cards, leave: false, chest, reveal: tier, ...(isMust ? { must: true } : {}) };
}
export function openChest(g, chest) {
  if (chest.kind === 'reactor') { g.offer = { type: 'reactor', cards: fusionsReady(g).map(id => ({ id, kind: 'fusion', isNew: true, to: 1, rarity: 'epic' })).concat([{ id: 'overcharge', kind: 'overcharge', isNew: true, to: 1, rarity: 'rare' }]), leave: true, chest }; g.event('offer', null); return; }
  const ready = g.big ? [] : fusionsReady(g);       // CARD-01 (his tap 11 Dec 4:53 PM ET): on the big desert a chest gives items only, never a Fusion; a Fusion comes from a level-up
  if (ready.length) { g.offer = { type: 'fusion', cards: ready.map(id => ({ id, kind: 'fusion', isNew: true, to: 1, rarity: 'epic' })), leave: true, chest }; }
  else if (g.big) { const o = itemChestOffer(g, chest); if (!o) { g.event('banner', 'Nothing in this chest you can use.'); return; } g.offer = o; }
  else { const cards = dealOrder(g, buildOffer(g, OFFER.chestRarityFloor)); if (!cards.length) { g.event('banner', 'Nothing in this chest you can use.'); return; } g.offer = { type: 'chest', cards, leave: true, chest }; }
  g.event('offer', null);
}

// Oren's Bound Folio: every hundredth trick (BOUND_PAGES.every) his oldest Sleeve rolls a free level-up, a step like a picked card's (Card Storm's luck counts)
export function boundFolio(g) {
  const f = g.field; if (!f || f.duelist !== 'oren') return false; g.folioN = (g.folioN | 0) + 1; if (g.folioN % BOUND_PAGES.every) return false;
  let s = null, at = 1e9; f.spells.forEach((x, k) => { const b = x ? (x.born === undefined ? k : x.born) : 1e9; if (x && TOMES[x.id] && x.level < LEVELS.spellMax && !sleeveLevelDead(g, x.id) && b < at) { at = b; s = x; } }); if (!s) return false;
  const st = tomeStep(g, s.id); if (s.sum === undefined) s.sum = s.level; s.level += 1; s.sum += st.mul; recompute(g);
  g.event('banner', 'Bound Folio: ' + TOMES[s.id].card + ' rolls a free level (' + st.rarity + ').'); return true;
}
function applyCard(g, c) {
  const f = g.field;
  if (c.kind !== 'fusion' && c.kind !== 'overcharge' && !g.cardsPicked.includes(c.id)) g.cardsPicked.push(c.id);
  const D0 = MONSTERS[c.id] || FUSIONS[c.id]; if (D0 && D0.elements) g.elementsUsed |= elemBits(D0.elements);
  if (c.kind === 'fusion') { doFusion(g, c.id); return; }
  if (c.kind === 'overcharge') { let n = 0; for (const m of f.monsters) if (m && m.level < monsterMax(m.id)) { const before = formOf(m.id, m.level); m.level++; levelGrow(g, m, 1); evolve(g, m, before); n++; } if (!n) g.coins += REACTOR.overchargeCoins; recompute(g); g.event('banner', n ? 'Overcharge: ' + n + ' summon' + (n > 1 ? 's gain' : ' gains') + ' a level.' : 'Overcharge: +' + REACTOR.overchargeCoins + ' Tribute.'); return; }
  if (c.kind === 'monster') {
    if (c.straw && g.unlockedSummons) g.unlockedSummons.add(c.id);       // Straw's extra summon joins this run's pool, so it can level
    const m = f.monsters.find(x => x && x.id === c.id);
    if (m) { const before = formOf(m.id, m.level), from = m.level; m.level = c.to; levelGrow(g, m, c.to - from, c.steps); evolve(g, m, before); teachTier(g, m, from, m.level); if (g.v2) v2Event(g, 'tier', { m, from, to: m.level }); if (g.v2) { const w = eggWarm(g, { level: from }) - 1; if (w > 0) gainLevel(g, m, w * (c.to - from)); } } else {       // Egg Warmer: a third more under level 5
      const zok = k => !(g.x4s && g.x4s.leash === k && (c.rarity || 'common') !== 'common');       // Twin Leash's zone holds only a common summon
      let i = f.monsters.findIndex((x, k) => !x && f.bonusM[k] > 0 && zok(k)); if (i < 0) i = f.monsters.findIndex((x, k) => !x && zok(k));
      if (i < 0 && c.swap >= 0 && f.monsters[c.swap] && f.monsters[c.swap].id === c.swapFor) { i = c.swap; kitLeave(g, f.monsters[i]); f.monsters[i] = null; }       // a swap card: the summon it names leaves its zone
      if (i >= 0) { const start = Math.min(monsterMax(c.id), Math.max(1 + f.bonusM[i], g.v2 ? v2Egg(g) : 1)); f.bonusM[i] = 0; f.monsters[i] = newMonster(c.id, start, g.rcos); if (c.roll) { f.monsters[i].rar = c.rarity; f.monsters[i].rm = c.roll; } teachSummonIn(g, f.monsters[i]); g.event('summon', c.id); if (start > 1) g.event('banner', def(c.id).name + ' starts at level ' + start + ' (Tribute).'); }
    }
  } else if (c.kind === 'spell' || c.kind === 'trap') {
    const s = f.spells.find(x => x && x.id === c.id), mul = c.mul || 1, hp0 = g.p.maxHp;
    if (s) { const n = Math.max(0, c.to - s.level); if (s.sum === undefined) s.sum = s.level; s.level += n; s.sum += mul * n; if (g.v2) { const again = Math.min(LEVELS.spellMax - s.level, x4Spell(g)); if (again > 0) { s.level += again; s.sum += mul * again; } } } else {       // Living Grimoire, Split Deck: the extra level takes the same step
      let i = f.spells.findIndex((x, k) => !x && f.bonusS[k] > 0); if (i < 0) i = f.spells.findIndex(x => !x);
      if (i < 0 && c.swap >= 0 && f.spells[c.swap] && f.spells[c.swap].id === c.swapFor) { i = c.swap; f.spells[i] = null; }       // a swap card: the Spell it names leaves its zone
      if (i >= 0) { const start = Math.min(LEVELS.spellMax, 1 + f.bonusS[i]); f.bonusS[i] = 0; f.spells[i] = { id: c.id, level: start, sum: mul + (start - 1), cd: 0, rootFx: 0, born: g.spellsSet | 0 }; g.spellsSet = (g.spellsSet | 0) + 1; }       // a Tribute's extra levels come at a common step
    }
    if (TOMES[c.id]) g.emit('sleeve', 0, 0, 0, c.id);       /* the rider slides the Sleeve on (view: the Sleeve on clip) */
    if (TOMES[c.id] && TOMES[c.id].stat === 'heart') { recompute(g); if (g.p.maxHp > hp0) g.p.hp = Math.min(g.p.maxHp, g.p.hp + (g.p.maxHp - hp0)); }       // Heart: the new health comes filled
  }
  f.picks++; recompute(g);
}

// crossing level 5 or 10 swaps the monster to its next form with a short summon flash
// a part of a level from an item (Trainer's Treat, Growth Ring): two halves make a level, up to the summon's top level
export function gainLevel(g, m, amt) {
  m.frac = (m.frac || 0) + amt;
  while (m.frac >= 1 && m.level < monsterMax(m.id)) { m.frac -= 1; const before = formOf(m.id, m.level), from = m.level; m.level++; levelGrow(g, m, 1); evolve(g, m, before); g.event('banner', def(m.id).name + ' grows to level ' + m.level + '.'); teachTier(g, m, from, m.level); if (g.v2) v2Event(g, 'tier', { m, from, to: m.level }); }
}
function evolve(g, m, before) {
  if (formOf(m.id, m.level) === 2 && !g.fullForms.includes(m.id)) g.fullForms.push(m.id);          // reached its full form (unlock key dsfull:<monster>)
  if (formOf(m.id, m.level) <= before) return;
  addFx(g, { type: 'ring', owner: 2, x: m.x, y: m.y - 1, z: m.z, r: 3.5, dur: 0.6, color: 0xc090ff });
  g.event('banner', def(m.id).name + ' evolves!'); g.event('summon', m.id); g.event('evolve', m.id);
}

// Altar of Tribute: give up a fielded card, free its zone, and the next card placed there starts +2 levels
export function tributeCard(g, c) {
  const f = g.field, list = c.zone === 'monster' ? f.monsters : f.spells, bonus = c.zone === 'monster' ? f.bonusM : f.bonusS;
  if (c.zone === 'monster') teachAltar(g, list[c.index]); if (c.zone === 'monster' && g.v2) x4Tribute(g, list[c.index]);       // Tribute Altar
  if (c.zone === 'monster') kitLeave(g, list[c.index]);       // Corvin's Last Rites
  list[c.index] = null; bonus[c.index] = (bonus[c.index] || 0) + E_ALTAR.tributeBonus;
  recompute(g); g.event('banner', cardDef(c.id).name + ' is given up. The next card in that zone starts +' + E_ALTAR.tributeBonus + ' levels.');
}
export function addItem(g, id) { if (!canTake(g, id)) return false; g.items.push(id); recompute(g); g.event('banner', ITEMS[id].name + ': ' + ITEMS[id].text); return true; }
export const lineHeld = (g, id) => (g.blessings || []).reduce((n, b) => n + (b === id ? 1 : 0), 0);       // takes of one boon line so far this run
export function addBlessing(g, id, mult) { mult = mult || 1;
  if (BLESSINGS[id].line) { const rank = nextRank(lineHeld(g, id)); if (!rank) return; g.blessings.push(id); (g.blessingMult || (g.blessingMult = [])).push(mult); recompute(g); g.event('banner', rankLabel(id, rank) + '. ' + lineSays(id, rank, mult)); return; }
  g.blessings.push(id); (g.blessingMult || (g.blessingMult = [])).push(mult); if (BLESSINGS[id].socket) openSocket(g, strongestSummon(g.field), 'boon'); recompute(g); if (BLESSINGS[id].heal) healP(g, Math.round(BLESSINGS[id].heal * mult)); g.event('banner', BLESSINGS[id].name + '. ' + (BLESSINGS[id].fmt ? BLESSINGS[id].fmt(mult) : BLESSINGS[id].text)); }

export function chooseCard(g, idx) {
  const o = g.offer; if (!o || !o.cards[idx]) return false;
  const c = o.cards[idx];
  if (c.kind === 'item' || c.kind === 'blessing') g.emit(c.kind === 'item' ? 'item' : 'boon', ({ common: 0, rare: 1, epic: 2, legendary: 3 })[c.rarity || (ITEMS[c.id] || {}).rarity] | 0, 0, 0, c.id);       // the pick's sound: its rarity (a legendary item plays its own fanfare)
  if (c.kind === 'item') { addItem(g, c.id); if (g.v2) v2Took(g, c.id); if (o.itemChest) { procEvent(g, 'chest'); if (g.v2) v2Event(g, 'chest'); if (c.rarity === 'legendary') tf(g, 'tfLegendChests'); } }       // a legendary chest counts toward Gamble
  else if (c.kind === 'blessing') addBlessing(g, c.id, c.mult);
  else if (c.kind === 'banish') { g.field.banished.add(c.id); g.event('banner', cardDef(c.id).name + ' will no longer be offered.'); }
  else if (c.kind === 'tribute') tributeCard(g, c);
  else if (c.kind === 'coins') { const k = passGold(g, c.amount | 0); g.event('banner', COIN_CARD.name + ': +' + k + ' Tribute.'); }
  else applyCard(g, c);
  if (o.type === 'level') g.pendingLevels--;
  if (o.type === 'blessing' || o.chest || o.itemChest) traitRing(g);       // Temple Bell: a ring or a chest gives a shield pip
  if (o.source && (o.type === 'item' || o.type === 'altar')) o.source.used = true;
  if (o.chest) o.chest.open = true;
  g.offer = null; g.event('offer-closed', null);
  return true;
}
export function redraw(g) {
  const o = g.offer, f = g.field; if (!o || !(o.type === 'level' || o.type === 'chest') || o.itemChest) return false;
  if (o.freeRedraws > 0) o.freeRedraws--;                                 // Deck Box: free Redraws on chests
  else if (f.redraws > 0) f.redraws--; else return false; return reoffer(g, o);
}
// a Redraw or an Exile deals the offer again. A chest's rarity floor with nothing left at or above it falls back to any rarity, and an offer with nothing left
// at all closes as a pass would (a level-up pays its gold): an empty offer is never dealt (the 5 Dec plan, test/exile-rarity.test.js)
function reoffer(g, o) {
  const floor = o.floor || (o.type === 'chest' ? OFFER.chestRarityFloor : undefined);
  let cards = buildOffer(g, floor, true); if (!cards.length && floor) cards = buildOffer(g, undefined, true); if (o.type === 'level') cards = withFusion(g, cards);
  if (cards.length) { o.cards = dealOrder(g, cards); return true; }
  if (o.type === 'level') { passGold(g, OFFER.passCoins); g.pendingLevels--; g.event('banner', 'Nothing left to offer. +' + OFFER.passCoins + ' Tribute.'); } else g.event('banner', 'Nothing in this chest you can use.');
  g.offer = null; g.event('offer-closed', null); return true;
}
export function banish(g, idx) {
  const o = g.offer, f = g.field; if (!o || f.banishes <= 0 || !o.cards[idx] || !(o.type === 'level' || o.type === 'chest') || o.itemChest) return false;
  if (!isCoins(o.cards[idx].id)) f.banished.add(o.cards[idx].id); f.banishes--;       // a Coin Purse is no pool card: exiling one only deals the offer again
  return reoffer(g, o);
}
export function pass(g) {
  const o = g.offer; if (!o || o.type !== 'level' || g.field.noPass) return false;
  passGold(g, OFFER.passCoins); g.pendingLevels--; g.offer = null; g.event('offer-closed', null); return true;
}
export function leaveChest(g) { const o = g.offer; if (!o || !o.leave) return false; if (o.type === 'blessing' && o.source && !o.source.park) { o.source.done = false; o.source.charge = 0; o.source.idle = 0; } g.offer = null;       // declining a shrine keeps it, with the same three blessings, for later
   g.event('offer-closed', null); return true; }








