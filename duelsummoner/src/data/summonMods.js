// A summon's rarity is rolled, not written on its base (owner, 28 Nov): every copy offered in a run rolls a rarity from the duelist's luck,
// then several modifiers that fit the creature, each plus or minus inside the band of that rarity. Pure data and one pure roll; no sim state.
import { RARITY, tierMul } from './rarity.js';
export const SUMMON_TIERS = ['common', 'uncommon', 'rare', 'epic', 'mythic'];
// odds: the share of rolls at no luck; n: how many modifiers; lo..hi: the band every modifier is drawn from
export const SUMMON_RARITY = {
  common: { odds: 50, n: 2, lo: -0.10, hi: 0.08 },
  uncommon: { odds: 28, n: 2, lo: -0.05, hi: 0.14 },
  rare: { odds: 14, n: 3, lo: 0.02, hi: 0.22 },
  epic: { odds: 6, n: 4, lo: 0.08, hi: 0.32 },
  mythic: { odds: 2, n: 5, lo: 0.15, hi: 0.45 }
};
export const LUCK_TILT = 3;       // each tier up is (1 + LUCK_TILT x luck) times likelier than at no luck: 10% luck makes a mythic about 2.9 times as common. Luck past RARITY.summonLuckCap (src/data/rarity.js) tilts no further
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
export function rollSummon(rng, luck, job, minTier, ctx) {
  const lo = Math.max(0, SUMMON_TIERS.indexOf(minTier || 'common')), tilt = 1 + LUCK_TILT * Math.min(RARITY.summonLuckCap, Math.max(0, luck || 0));
  const clock = ctx ? { minute: ctx.minute, stage: ctx.stage, difficulty: ctx.difficulty, luck: 0 } : null;       // luck is the tilt here, never counted twice
  let total = 0, up = 1; const w = SUMMON_TIERS.map((t, i) => { let v = i < lo ? 0 : SUMMON_RARITY[t].odds * up; if (clock && i >= 3) v *= tierMul(i === 3 ? 'epic' : 'legendary', clock); up *= tilt; total += v; return v; });       // plain multiplies, so every machine agrees
  let r = rng() * total, ti = lo; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r < 0) { ti = i; break; } }
  const rarity = SUMMON_TIERS[ti], R = SUMMON_RARITY[rarity], W = Object.assign({}, BY_JOB[job] || BY_JOB.any), mods = {};
  const draw = () => { let v = Math.round((R.lo + (R.hi - R.lo) * rng()) * 100) / 100; if (v === 0) v = 0.01; return v; };
  mods.power = draw();
  for (let k = 1; k < R.n; k++) { const ks = Object.keys(W); let t = 0; for (const s of ks) t += W[s]; let q = rng() * t, pick = ks[0]; for (const s of ks) { q -= W[s]; if (q < 0) { pick = s; break; } } delete W[pick]; mods[pick] = draw(); }
  return { rarity, mods };
}
// a Fusion keeps the better of its parents' modifiers
export function mergeMods(a, b) { const out = {}; for (const m of [a, b]) for (const k of Object.keys(m || {})) if (out[k] === undefined || m[k] > out[k]) out[k] = m[k]; return out; }
export const modOf = (m, k) => (m && m.rm && m.rm[k]) || 0;
// damage multiplier of a summon's own roll at its level
export const powerOf = m => (1 + modOf(m, 'power')) * (1 + modOf(m, 'growth') * (((m && m.level) || 1) - 1) / 9);
// "+12% Attack" lines for a card
export function modLines(mods) { return Object.keys(mods || {}).map(k => ({ k, v: mods[k], text: (mods[k] > 0 ? '+' : '−') + Math.abs(Math.round(mods[k] * 100)) + '% ' + SUMMON_STATS[k] })); }
