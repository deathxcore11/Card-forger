// Stakes: the big desert's in-run difficulty stat, shown as a percent (0 at the start). It rises with the difficulty chosen, the stage clock (a gentle +2% a minute), Wager Shrines, and items and boons that trade safety for power;
// it carries over from stage to stage. It raises the crowd (spawn density up to +500%, so 6x), a SMALL swarm hp and damage scale (up to +60% at the cap) and how hard bosses hit and how long they last, and it pays back in coins, XP, pickup and
// item luck, and score. A weak build that pushes it early hits a wall; a strong one that climbs it across stages 2 and 3 snowballs into big kill counts. Only one rare legendary item lowers it.
import { payGold } from './econ.js';
export const STAKES = { cap: 500, perMinute: 2, base: { easy: 0, medium: 30, hard: 70 }, hpAtCap: 0.6, dmgAtCap: 0.6, bossHp: 0.5, coin: 1 / 300, xp: 1 / 400, pickup: 1 / 250, luck: 1 / 400, score: 1 / 200, wager: [5, 10] };
export function stakesOf(g) {
  if (!g.big) return 0; let s = (STAKES.base[g.difficulty] || 0) + ((g.scTotal || 0) + (g.sc || 0)) / 60 * STAKES.perMinute + (g.stakesAdd || 0) + ((g.mods && g.mods.stakes) || 0) + (g.rflow ? (g.rflow.step - 1) * 5 : 0);
  return s < 0 ? 0 : s > STAKES.cap ? STAKES.cap : s;
}
export const stakesFrac = g => Math.min(1, (g.stakes || 0) / STAKES.cap);
export const stakesDensity = g => (1 + (g.stakes || 0) / 100) * (g.rflow && g.p && g.p.ride && g.p.ride.on ? 1 : 1);       // (riders meet more through Flow Stakes and the spawns ahead of the card, plan section 6)
