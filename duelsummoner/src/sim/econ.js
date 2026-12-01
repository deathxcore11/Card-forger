// The act's pot (src/data/economy.js): what is left of each share, what has been dealt out so far, and the run's tally in gold.
import { ECON } from '../data/economy.js';
import { STAKES } from './stakes.js';
const act = g => Math.min(2, g.stage | 0);
export function potOf(g) {
  if (!g.pot || g.pot.stage !== (g.stage | 0)) { const a = act(g), m = ECON.potMul[g.difficulty] || 1; const T = ECON.pots[a] * m; g.pot = { stage: g.stage | 0, kills: T * ECON.share.kills, lines: T * ECON.share.lines, places: T * ECON.share.places, dealt: { kills: 0, lines: 0, places: 0 } }; }
  return g.pot;
}
// top Stakes raise the pot by up to stakesTop (the Stakes a mode starts with are already in potMul)
export const stakesMul = g => { const b = STAKES.base[g.difficulty] || 0, x = Math.max(0, (g.stakes || 0) - b) / Math.max(1, STAKES.cap - b); return 1 + ECON.stakesTop * Math.min(1, x); };
// how much of a share can be paid now: the released part of it less what was already dealt
export function goldOut(g, share) {
  const P = potOf(g), tot = P[share] * stakesMul(g), clock = (g.stageSpec && g.stageSpec.clock) || 720;
  const rel = ECON.release.includes(share) ? Math.min(1, (g.sc || 0) / clock) : 1;
  return Math.max(0, Math.floor(tot * rel - P.dealt[share]));
}
// take up to n whole gold from a share; returns what was granted
export function takeGold(g, share, n) { const k = Math.min(n | 0, goldOut(g, share)); if (k > 0) potOf(g).dealt[share] += k; return k > 0 ? k : 0; }
// the gold bonuses, added together, with their ceiling
export const goldBonus = g => 1 + Math.min(ECON.bonusCap, (g.mods && g.mods.coinMult) || 0);
// gold straight into the purse (a place's fountain paid at once), from a share
export function payGold(g, share, n) { const k = takeGold(g, share, n); if (k) purse(g, k); return k; }
export function purse(g, v) { g.coinFrac += v * goldBonus(g); const w = Math.floor(g.coinFrac); g.coins += w; g.coinsGained = (g.coinsGained || 0) + w; g.coinFrac -= w; return w; }
// a boss's fountain, counted on the tally
export function bossGold(g, sky) { g.bossGold = (g.bossGold || 0) + Math.round((sky ? ECON.skyBoss : ECON.boss[act(g)]) * (ECON.potMul[g.difficulty] || 1) * stakesMul(g) * goldBonus(g)); }       // a fountain is picked-up gold: Stakes and the bonuses count
// the tally: picked up, the wage, the fountains, a secret's gold; nothing inside the first minute
export function runGold(g) {
  if ((g.t || 0) < ECON.firstMinute) return 0;
  return (g.coinsGained | 0) + ECON.wage * Math.floor(g.t / 60) + (g.bossGold | 0) + (g.secretGold | 0) + (g.duelGold | 0);       // duelGold: the first win over a duelist (sim/duel.js)
}
// the most a run can pay, from the same numbers: every share of each act the mode plays, its bosses (and the sky boss on
// Hard), the wage for the mode's minutes, top Stakes and the gold bonuses at their ceiling
export const MODE_RUN = { easy: { acts: 1, minutes: 12 }, medium: { acts: 2, minutes: 24 }, hard: { acts: 3, minutes: 42, sky: true } };
export function perfectRun(diff) {
  const M = MODE_RUN[diff], m = ECON.potMul[diff] || 1; let pot = 0, boss = 0;
  for (let a = 0; a < M.acts; a++) { pot += ECON.pots[a] * m; boss += Math.round(ECON.boss[a] * m); }
  if (M.sky) boss += Math.round(ECON.skyBoss * m);
  return Math.floor((pot + boss) * (1 + ECON.stakesTop) * (1 + ECON.bonusCap)) + ECON.wage * M.minutes;
}
