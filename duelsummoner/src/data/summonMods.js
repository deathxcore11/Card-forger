// A summon is a weapon: a base attack (the Attack roll, not a slot) and up to three modifier slots opened by its rarity, plus a 4th slot that
// never comes from a roll (a Legendary item or a boon opens it). A summon's rarity is rolled, not written on its base (owner, 28 Nov): every copy offered in a run rolls a rarity from the duelist's luck,
// then several modifiers that fit the creature, each plus or minus inside the band of that rarity. Pure data and one pure roll; no sim state.
import { RARITY, tierMul } from './rarity.js';
export const SUMMON_TIERS = ['common', 'uncommon', 'rare', 'epic', 'mythic'];
// odds: the share of rolls at no luck; n: how many modifier slots it opens (the base Attack is not one); lo..hi: the band every modifier is drawn from
export const SUMMON_RARITY = {
  common: { odds: 50, n: 0, lo: -0.10, hi: 0.08 },
  uncommon: { odds: 28, n: 1, lo: -0.05, hi: 0.14 },
  rare: { odds: 14, n: 2, lo: 0.02, hi: 0.22 },
  epic: { odds: 6, n: 3, lo: 0.08, hi: 0.32 },
  mythic: { odds: 2, n: 3, lo: 0.15, hi: 0.45 }
};
export const SLOTS = 3;                                 // slots a roll can open; the 4th is gold and comes only from an item or a boon
export const SLOT_OPENS = ['uncommon', 'rare', 'epic'];   // the rarity that opens slot 1, 2 and 3 (a card's dim sockets say so)
export const LEVEL_STEP = { common: 0.03, uncommon: 0.04, rare: 0.05, epic: 0.07, mythic: 0.10 };       // what a level-up grows one modifier by, by the rarity it rolled
export const LUCK_TILT = 3;       // each tier up is (1 + LUCK_TILT x luck) times likelier than at no luck: 30% luck makes a mythic about 11.8 in 100. Luck past RARITY.summonLuckCap (src/data/rarity.js) tilts no further
// what a modifier changes: power = attack damage, tempo = attacks per second, reach = how far it attacks, size = how wide its attack lands (and its body, a little), growth = extra damage per level
export const SUMMON_STATS = { power: 'Attack', tempo: 'Attack speed', reach: 'Reach', size: 'Size', growth: 'Growth' };
// the first modifier is always the base attack; the rest are drawn by what the creature does (weights by job)
const BY_JOB = {
  Ranged: { reach: 4, tempo: 3, size: 1, growth: 2 }, Area: { size: 4, reach: 2, tempo: 2, growth: 2 }, Melee: { tempo: 4, size: 2, reach: 1, growth: 3 },
  Support: { reach: 3, size: 3, tempo: 2, growth: 2 }, Trick: { tempo: 3, reach: 3, size: 2, growth: 2 }, any: { tempo: 3, reach: 3, size: 3, growth: 2 }
};
// rng: a function returning 0..1; luck: the duelist's luck as a fraction; job: the creature's job; minTier: a floor (a chest's promise);
// ctx: the run's clock, stage and difficulty (src/data/rarity.js rarityCtx): an Epic copy takes an Epic's multiplier and a Mythic a Legendary's,
// so a Mythic is near impossible in the first minutes and grows with the run. Without ctx the table is used as it stands (the bench, the tools).
export function rollSummonTier(rng, luck, minTier, ctx) {
  const lo = Math.max(0, SUMMON_TIERS.indexOf(minTier || 'common')), tilt = 1 + LUCK_TILT * Math.min(RARITY.summonLuckCap, Math.max(0, luck || 0));
  const clock = ctx ? { minute: ctx.minute, stage: ctx.stage, difficulty: ctx.difficulty, luck: 0 } : null;       // luck is the tilt here, never counted twice
  let total = 0, up = 1; const w = SUMMON_TIERS.map((t, i) => { let v = i < lo ? 0 : SUMMON_RARITY[t].odds * up; if (clock && i >= 3) v *= tierMul(i === 3 ? 'epic' : 'legendary', clock); up *= tilt; total += v; return v; });       // plain multiplies, so every machine agrees
  let r = rng() * total, ti = lo; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) { ti = i; break; } }
  return SUMMON_TIERS[ti];
}
const drawIn = (R, rng) => { let v = Math.round((R.lo + (R.hi - R.lo) * rng()) * 100) / 100; if (v === 0) v = 0.01; return v; };
export function rollSummon(rng, luck, job, minTier, ctx, asTier) {       // asTier: the rarity is set, only the modifiers are rolled (Twin Leash's zone holds a common)
  const rarity = asTier || rollSummonTier(rng, luck, minTier, ctx), R = SUMMON_RARITY[rarity], W = Object.assign({}, BY_JOB[job] || BY_JOB.any), mods = {};
  mods.power = drawIn(R, rng);
  for (let k = 0; k < R.n; k++) { const ks = Object.keys(W); let t = 0; for (const s of ks) t += W[s]; let q = rng() * t, pick = ks[0]; for (const s of ks) { q -= W[s]; if (q < 0) { pick = s; break; } } delete W[pick]; mods[pick] = drawIn(R, rng); }
  return { rarity, mods };
}
// the 4th slot: one modifier at the copy's own band, any stat (not only its job's). Returns { k, v }
export function rollSlot4(rng, rarity) { const ks = Object.keys(SUMMON_STATS), k = ks[Math.min(ks.length - 1, Math.floor(rng() * ks.length))]; return { k, v: drawIn(SUMMON_RARITY[rarity] || SUMMON_RARITY.common, rng) }; }
// a level-up rolls a rarity like a weapon (same odds, same luck and run ctx) and grows one modifier by that rarity's step, or the base Attack when the copy has none.
// m: { rm, slot4 }. Returns { rarity, k, slot4, from, to } and does not change m (the caller applies it with applyStep)
export function rollLevelStep(rng, luck, ctx, m) {
  const rarity = rollSummonTier(rng, luck, null, ctx), rm = (m && m.rm) || {}, cand = Object.keys(rm).filter(k => k !== 'power');
  if (m && m.slot4) cand.push('slot4');
  const pick = cand.length ? cand[Math.min(cand.length - 1, Math.floor(rng() * cand.length))] : 'power';
  const slot4 = pick === 'slot4', k = slot4 ? m.slot4.k : pick, from = slot4 ? m.slot4.v : (rm[k] || 0), to = Math.round((from + LEVEL_STEP[rarity]) * 100) / 100;
  return { rarity, k, slot4, from, to, step: LEVEL_STEP[rarity] };
}
export function applyStep(m, st) { if (st.slot4 && m.slot4) m.slot4 = Object.assign({}, m.slot4, { v: Math.round((m.slot4.v + st.step) * 100) / 100 }); else { m.rm = m.rm || {}; m.rm[st.k] = Math.round(((m.rm[st.k] || 0) + st.step) * 100) / 100; } }
const pct = v => (v < 0 ? '\u2212' : '') + Math.abs(Math.round(v * 100));
export const stepText = st => '+' + Math.round(st.step * 100) + '% ' + SUMMON_STATS[st.k] + ' (' + pct(st.from) + ' to ' + pct(st.to) + ')';
// a Fusion keeps the best value of each stat across its parents, but only the best three non-power modifiers (the base Attack is not a slot)
export function mergeMods(a, b, keepAll) {       // keepAll: Chimera Heart keeps every modifier
  const all = {}; for (const m of [a, b]) for (const k of Object.keys(m || {})) if (all[k] === undefined || m[k] > all[k]) all[k] = m[k];
  const out = {}; if (all.power !== undefined) out.power = all.power;
  Object.keys(all).filter(k => k !== 'power').sort((x, y) => all[y] - all[x]).slice(0, keepAll ? 99 : SLOTS).forEach(k => { out[k] = all[k]; });
  return out;
}
// the 4th slot of a Fusion: carried over when either parent had one (the better one when both did)
export const mergeSlot4 = (a, b) => (a && b ? (b.v > a.v ? b : a) : a || b || null);
export const modOf = (m, k) => ((m && m.rm && m.rm[k]) || 0) + ((m && m.slot4 && m.slot4.k === k) ? m.slot4.v : 0);
// damage multiplier of a summon's own roll at its level
// the Growth tome (src/data/tomes.js): its share once for every GROWTH_EVERY levels past the first, smoothly (level 4 once, 7 twice, 10 three times); field.js recompute sets m.tGrowth
export const GROWTH_EVERY = 3;
export const powerOf = m => (1 + modOf(m, 'power')) * (1 + modOf(m, 'growth') * (((m && m.level) || 1) - 1) / 9) * ((m && m.colossus) || 1) * (1 + ((m && m.tGrowth) || 0) * (((m && (m.lvShare || m.level)) || 1) - 1) / GROWTH_EVERY);       // colossus: Colossus Collar's Giant (its damage share)
// "+12% Attack" lines for a card, in card order; the 4th slot (gold) comes last with gold: true. m is the roll's mods; slot4 is { k, v }
export function modLines(mods, slot4) {
  const L = Object.keys(mods || {}).map(k => ({ k, v: mods[k], text: (mods[k] > 0 ? '+' : '\u2212') + Math.abs(Math.round(mods[k] * 100)) + '% ' + SUMMON_STATS[k] }));
  if (slot4) L.push({ k: slot4.k, v: slot4.v, gold: true, text: (slot4.v > 0 ? '+' : '\u2212') + Math.abs(Math.round(slot4.v * 100)) + '% ' + SUMMON_STATS[slot4.k] });
  return L;
}
// the card's slot rows: [{ open, line? , opensAt }] x 3, for the dim sockets
export function slotRows(mods) { const others = Object.keys(mods || {}).filter(k => k !== 'power'); return SLOT_OPENS.map((r, i) => (others[i] ? { open: true, k: others[i], v: mods[others[i]] } : { open: false, opensAt: r })); }
