// Rarity: the one table every roll in a run reads (item chests, elite chests, ring boons, level-up card tiers, summon copies).
// The owner's rules: Epics and Legendaries must not be common; nobody is broken in the first 5 minutes of a long run; an early Legendary from
// great luck can happen, but not often; early Legendaries are rare and grow with the stage and the clock. The Bible (ITEM-05, RUN-29 and the
// chest odds of ch. 13) says: no Epic before 3:00 and no Legendary before 6:00 of the first act without rare luck, Legendary odds start near
// zero in stage 1 and grow with the stage, Gold chests 62/30/7/1 and Elite chests 40/38/18/4.
//
// How a roll is made: a source's table is the odds once the run has warmed up. Each Epic and Legendary weight is then multiplied by
//   onset(minute of the run)  x  (1 + perStage x stage index)  x  difficulty  x  luck
// and a tier is drawn. Common and Rare keep their weights, so what the multipliers take from the top goes back to the bottom.
// Pure data and pure functions: no sim state, so the sim, the tools and the tests all roll the same way.

export const TIERS = ['common', 'rare', 'epic', 'legendary'];

export const RARITY = {
  // the warmed-up odds of each source, in parts of 100
  tables: {
    chest: { common: 62, rare: 30, epic: 7, legendary: 1 },       // a plain chest won at a place (the Bible's Gold table)
    elite: { common: 0, rare: 79, epic: 19, legendary: 2 },      // the better Chest (ITEM-09, 11 Dec: it was 40/38/18/4): an elite's Trophy, a sealed chest, a Wager's prize, the gate's chests (the Bible's Elite table)
    boon: { common: 58, rare: 32, epic: 8, legendary: 2 },        // each of a ring's three boons
    card: { common: 66, rare: 31.5, epic: 2.3, legendary: 0.2 }   // the tier a level-up slot asks for (Spells carry their own rarity; this picks which). Forty or more slots a stage, so it is the leanest
  },
  // the clock: before `from` minutes of the run a tier's weight is `floor` of its table; it climbs smoothly to the whole table by `full`
  onset: {
    epic: { from: 3, full: 10, floor: 0.15 },
    legendary: { from: 6, full: 22, floor: 0.03 }
  },
  perStage: { epic: 0.1, legendary: 0.3 },                      // each later stage adds this share of the table (stage 2: x1.3 Legendary, stage 3: x1.6)
  difficulty: { easy: 0.9, medium: 1, hard: 1.15 },              // Hard pays a little better, Easy a little less
  luck: { gain: 1, max: 1.4 },                                  // 10% luck makes Epics and Legendaries 1.1 times as likely; luck never takes them past 1.4 times
  stakesLuck: 1 / 800,                                          // Stakes pay back in item luck: 100% Stakes counts as 12.5% luck on a chest
  // a ring ridden well: Flow x3 makes each boon at least Rare and Flow x5 at least Epic (src/sim/ride.js); the clean extra lap lifts a boon one
  // step but no higher than this, so a lap turns a Common into a Rare and never makes an Epic or a Legendary: those come from the roll and from Flow
  liftTop: 'rare',
  // summon copies keep their own five words and odds (SUM-08); their Epic and Mythic weights take the same clock, stage and difficulty
  // multipliers as an Epic and a Legendary here, and their luck tilt reads luck no higher than this
  summonLuckCap: 0.3
};

const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// how much of a tier's table weight is open at this minute of the run (1 for common and rare)
export function onsetOf(tier, minute) {
  const o = RARITY.onset[tier]; if (!o) return 1;
  return o.floor + (1 - o.floor) * smooth(((minute || 0) - o.from) / (o.full - o.from));
}
export const luckMul = luck => Math.min(RARITY.luck.max, 1 + RARITY.luck.gain * Math.max(0, luck || 0));
// the multiplier on a tier's weight: ctx = { minute, stage, difficulty, luck }
export function tierMul(tier, ctx) {
  if (tier !== 'epic' && tier !== 'legendary') return 1;
  const c = ctx || {};
  return onsetOf(tier, c.minute) * (1 + (RARITY.perStage[tier] || 0) * Math.max(0, c.stage | 0)) * (RARITY.difficulty[c.difficulty] || 1) * luckMul(c.luck);
}
// a source's weights now
export function tierWeights(source, ctx) {
  const T = RARITY.tables[source] || RARITY.tables.chest, w = {};
  for (const k of TIERS) w[k] = T[k] * tierMul(k, ctx);
  return w;
}
// the chance of each tier now, as fractions (for the tools and the tests)
export function tierOdds(source, ctx) {
  const w = tierWeights(source, ctx); let t = 0; for (const k of TIERS) t += w[k]; const o = {}; for (const k of TIERS) o[k] = w[k] / t; return o;
}
// one draw: rng is a function returning 0..1 (the sim passes its seeded loot stream)
export function rollTier(source, ctx, rng) {
  const w = tierWeights(source, ctx); let t = 0; for (const k of TIERS) t += w[k];
  let r = rng() * t; for (const k of TIERS) { r -= w[k]; if (r < 0) return k; } return 'common';
}
// the context of a run right now: the minute of the whole run, the stage, the difficulty, and luck (the duelist's, plus what Stakes pay back)
export function rarityCtx(g, extraLuck) {
  return { minute: ((g.scTotal || 0) + (g.sc || 0)) / 60, stage: g.big ? g.stage | 0 : 0, difficulty: g.difficulty || 'medium', luck: ((g.mods && g.mods.luck) || 0) + (extraLuck || 0) };
}
