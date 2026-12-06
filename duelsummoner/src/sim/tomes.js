// The tome rules (the 5 Dec plan, src/data/tomes.js): what the held tomes add to the stat sheet (field.js recompute calls tomeStats), the step a
// tome card rolls, and the run counters that earn the fifteen earned tomes (results.js hands g.tf to core/meta.js applyRun, the quests read total.tf* and best.tf*).
import { TOMES, TOME_MUL, tomeValue, DREAD, TRIPWIRE } from '../data/tomes.js';
import { rollSummonTier, GROWTH_EVERY } from '../data/summonMods.js';
import { rarityCtx } from '../data/rarity.js';
import { ELEMENTS } from '../data/elements.js';
import { MONSTERS, FUSIONS } from '../data/cards.js';

// ceilings on what tomes add (the stats that already have one keep it: crit, crit damage, width, pickup, tempo's knee)
export const TOME_CAPS = { tReach: 1.0, linger: 2.0, hold: 2.0, spread: 1, steady: 0.75, bulwark: 1.0 };

// the step a tome card rolls: a rarity, as a summon's level step does, and the rarity sets the size (TOME_MUL). Gamble rolls x0.5 to x2 instead.
const GAMBLE_TIER = mul => (mul >= TOME_MUL.mythic ? 'mythic' : mul >= TOME_MUL.epic ? 'epic' : mul >= TOME_MUL.rare ? 'rare' : mul >= TOME_MUL.uncommon ? 'uncommon' : 'common');
export function tomeStep(g, id) {
  if (id === 'tome-gamble') { const mul = Math.round((0.5 + 1.5 * g.rl()) * 100) / 100; return { rarity: GAMBLE_TIER(mul), mul }; }
  const rarity = rollSummonTier(g.rl, ((g.mods && g.mods.luck) || 0) + ((g.mods && g.mods.sleeveLuck) || 0), null, rarityCtx(g));       /* Card Storm's ranks: Sleeve rolls only */
  const big = id === 'tome-hold' && g.field && g.field.duelist === 'rook' ? 1 + TRIPWIRE.step : 1;       /* Rook's passive, Tripwire: Hold Sleeve steps 40% bigger */
  return { rarity, mul: TOME_MUL[rarity] * big };
}

const soft = (x, at) => (x <= at ? x : at + (x - at) / 2);
const AFF = { 1: 0, 2: 1, 4: 2, 8: 3, 16: 4, 32: 5, 64: 6, 128: 7 };
const defOf = id => MONSTERS[id] || FUSIONS[id];
// every held tome's stat, added to the sheet M (note names the source for the stat panel)
export function tomeStats(g, M, note) {
  for (const k of ['tReach', 'tGrowth', 'linger', 'tChain', 'spread', 'tEcho', 'bulwark', 'mend', 'grudge', 'hold', 'overture', 'steady', 'dread']) M[k] = M[k] || 0;
  const f = g.field; if (!f) return; const boost = 1 + (M.sleeveBoost || 0);       /* Card Storm's capstone: every Sleeve's stat */
  for (const s of f.spells) {
    if (!s || !TOMES[s.id]) continue; const t = TOMES[s.id], sum = s.sum === undefined ? s.level : s.sum, v = tomeValue(s.id, sum) * boost;
    switch (t.stat) {
      case 'might': case 'gamble': M.dmgMult += v; note('dmgMult', t.card, v); break;
      case 'tempo': M.monsterRate += v; note('monsterRate', t.card, v); break;
      case 'reach': M.tReach += v; break;
      case 'width': M.reach += v; note('reach', t.card, v); break;
      case 'growth': M.tGrowth += v; break;
      case 'edge': M.crit += v; note('crit', t.card, v); break;
      case 'ruin': M.critDmg += v; note('critDmg', t.card, v); break;
      case 'linger': M.linger += v; break;
      case 'brand': M.markBonus += v; note('markBonus', t.card, v); break;
      case 'heart': M.maxLp += Math.round(v); note('maxLp', t.card, Math.round(v)); break;
      case 'pull': M.pickup += v; note('pickup', t.card, v); break;
      case 'luck': M.luck += v; note('luck', t.card, v); break;
      case 'affinity': for (const m of f.monsters) { const D = m && defOf(m.id); if (D) for (const el of D.elements) M.aff[AFF[ELEMENTS[el].bit] | 0] += v; } break;
      case 'chain': M.tChain += v; break;
      case 'spread': M.spread += v; break;
      case 'echo': M.tEcho += v; break;
      case 'bulwark': M.bulwark += v; break;
      case 'mend': M.mend += v; break;
      case 'grudge': M.grudge += v; break;
      case 'hold': M.hold += v; break;
      case 'overture': M.overture += v; break;
      case 'flow': M.flowHold += v; note('flowHold', t.card, v); break;
      case 'balance': M.rideBal += v; note('rideBal', t.card, v); break;
      case 'steady': M.steady += v; break;
      case 'toll': M.toll += 1; M.dmgMult += v; note('dmgMult', t.card, v); break;
      case 'dread': { M.dread += v; const xp = soft(sum * DREAD.xp, DREAD.soft) * boost, gold = soft(sum * DREAD.gold, DREAD.soft) * boost; M.xp += xp; M.coinMult += gold; note('xp', t.card, xp); note('coinMult', t.card, gold); break; }
    }
  }
  for (const k of Object.keys(TOME_CAPS)) if (M[k] > TOME_CAPS[k]) M[k] = TOME_CAPS[k];
  if (M.dread > DREAD.enemyCap) M.dread = DREAD.enemyCap;
  for (const m of f.monsters) if (m) { m.tReach = M.tReach; m.tGrowth = M.tGrowth; }       // what each summon reads on its own (field.js param, summonMods.js powerOf)
  tfElement4(g);
}

// ---- what the rules read (each is 1 or 0 with no tome held) ----
const md = (g, k) => (g.mods && g.mods[k]) || 0;
export const reachK = m => 1 + (m.tReach || 0);                                                     // field.js param and fusion.js cast: summon range
export const growthK = (g, level) => 1 + md(g, 'tGrowth') * Math.max(0, (level || 1) - 1) / GROWTH_EVERY;       // Growth: its share once for every 3 levels past the first (summonMods.js powerOf)
export const lingerK = g => 1 + md(g, 'linger');                                                     // every status, mark and burn lasts longer
export const holdK = g => 1 + md(g, 'hold');                                                         // roots last longer
export const chainJumps = g => Math.floor(md(g, 'tChain'));
export const spreadChance = g => md(g, 'spread');
export const echoK = g => 1 + md(g, 'tEcho');                                                        // the share of every layer past the Fusion cap
export const bulwarkK = g => 1 + md(g, 'bulwark');
export const mendK = g => 1 + md(g, 'mend');
export const grudgeK = g => 1 + md(g, 'grudge');
export const overtureK = g => 1 + md(g, 'overture');
export const balanceK = g => 1 / (1 + md(g, 'rideBal'));                                             // grind and manual balance drift (Boon of Poise, Still Back and Balance all feed rideBal)
export const steadyKeep = g => md(g, 'steady');
export const dreadK = g => 1 + md(g, 'dread');                                                       // the horde's density

// ---- the earn counters: totals add across runs, bests keep the best run (core/meta.js applyRun) ----
export function tf(g, k, n) { const T = g.tf || (g.tf = {}); T[k] = (T[k] || 0) + (n === undefined ? 1 : n); }
export function tfBest(g, k, v) { const T = g.tf || (g.tf = {}); if (v > (T[k] || 0)) T[k] = v; }
// four summons of one element on the field
function tfElement4(g) {
  if (!g.field || (g.tf && g.tf.tfElement4)) return; const n = {};
  for (const m of g.field.monsters) { const D = m && defOf(m.id); if (D) for (const el of new Set(D.elements)) if ((n[el] = (n[el] | 0) + 1) >= 4) { tfBest(g, 'tfElement4', 1); return; } }
}
// how many base summons a Fusion holds (a Fusion of four summons earns Echo)
export function leaves(id) { const D = FUSIONS[id]; if (!D || !D.from) return 1; return D.from.reduce((n, p) => n + leaves(p), 0); }
