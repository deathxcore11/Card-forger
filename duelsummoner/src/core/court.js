// The Court in the save (Bible DUEL-36, DUEL-37, ECON-16): meta.court = { beaten: {god: 'easy'|'medium'|'hard'}, bought: {god: true}, summons: [Court God summon ids won] }.
// Wend and Senna are free from the first second. A god is a silhouette until it is beaten, then it is played once its use is bought; its starting summon is dealt on any win, its other three on Hard.
// Pure data rules, no browser. Nothing in the game fights a god yet, so beatGod is called by the tests and, later, by the god's fight.
import { COURT_GODS, COURT_STARTERS, GOD_PRICE, godSummons } from '../data/court.js';
export const courtMeta = meta => { const c = meta.court || (meta.court = {}); if (!c.beaten) c.beaten = {}; if (!c.bought) c.bought = {}; if (!c.summons) c.summons = []; return c; };
export const isGod = id => COURT_GODS.includes(id);
export const duelistOpen = (meta, id) => (meta.duelists || []).includes(id) || COURT_STARTERS.includes(id) || (isGod(id) && !!courtMeta(meta).bought[id]);
export function beatGod(meta, god, difficulty) {
  const c = courtMeta(meta); if (!isGod(god)) return [];
  const rank = ['easy', 'medium', 'hard'], d = rank.includes(difficulty) ? difficulty : 'easy'; if (!c.beaten[god] || rank.indexOf(d) > rank.indexOf(c.beaten[god])) c.beaten[god] = d;
  const fresh = godSummons(god, d === 'hard').filter(id => !c.summons.includes(id)); c.summons.push(...fresh); return fresh;
}
// buying a god's use: refused until it is beaten, or when the gold is short; returns the new gold or -1
export function buyGod(meta, god, gold, price = GOD_PRICE) {
  const c = courtMeta(meta); if (!isGod(god) || !c.beaten[god] || c.bought[god] || gold < price) return -1; c.bought[god] = true; return gold - price;
}
