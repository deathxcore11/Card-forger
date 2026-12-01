// The cast in the save (Bible DUEL-11, DUEL-20, DUEL-24, UNLOCK-01): a duelist is earned by beating it in a duel on its map, then its use is bought with gold.
//   meta.duels = { earned: {id: 'medium' | 'hard'}, wins: {id: n}, summons: [secret summon ids earned] }; a bought duelist joins meta.duelists (the ones that can ride),
//   a bought secret summon joins meta.summons. Wend, Senna and the gods keep their own rules (core/court.js). Pure data rules, no browser.
import { DUELISTS } from '../data/cards.js';
import { metOn, lockLine, SECRET_SUMMON_PRICE } from '../data/duelists.js';
import { duelistOpen, isGod, courtMeta } from './court.js';
import { summonMeta } from './summonUnlocks.js';
const RANK = ['easy', 'medium', 'hard'];
export const duelMeta = meta => { const d = meta.duels || (meta.duels = {}); if (!d.earned) d.earned = {}; if (!d.wins) d.wins = {}; if (!d.summons) d.summons = []; return d; };
// a duel won in a run: the duelist is earned if this difficulty is one it is earned on (a first duelist met again on Hard is already earned and is not earned twice);
// a secret duelist's four summons are earned by the same win. Returns what is new: { duelist, summons }
export function earnDuelist(meta, id, difficulty) {
  const D = DUELISTS[id], M = duelMeta(meta), out = { duelist: null, summons: [] }; if (!D || !D.unlock || !D.unlock.difficulty) return out;
  M.wins[id] = (M.wins[id] || 0) + 1;       // every win counts: a later win opens its next look (DUEL-20)
  if (!metOn(id, difficulty)) return out;
  if (!M.earned[id]) { M.earned[id] = difficulty; out.duelist = id; } else if (RANK.indexOf(difficulty) > RANK.indexOf(M.earned[id])) M.earned[id] = difficulty;
  for (const s of D.summons || []) if (!M.summons.includes(s)) { M.summons.push(s); out.summons.push(s); }
  return out;
}
// buying an earned duelist's use: refused until it is earned, when it is already yours, or when the gold is short; returns the new gold or -1
export function buyDuelist(meta, id, gold) {
  const D = DUELISTS[id], M = duelMeta(meta); if (!D || !D.unlock || !M.earned[id] || (meta.duelists || []).includes(id) || gold < D.unlock.price) return -1;
  (meta.duelists || (meta.duelists = [])).push(id); return gold - D.unlock.price;
}
export function buySecretSummon(meta, id, gold, price = SECRET_SUMMON_PRICE) {
  const M = duelMeta(meta); summonMeta(meta); if (!M.summons.includes(id) || meta.summons.includes(id) || gold < price) return -1;
  meta.summons.push(id); return gold - price;
}
// what a duelist screen shows for one of the cast: 'open' (it can ride), 'earned' (beaten: buy its use for price), or 'locked' with the line that says where it waits
export function duelistState(meta, id) {
  const D = DUELISTS[id]; if (!D) return null;
  if (duelistOpen(meta, id)) return { state: 'open', price: 0, line: '' };
  const u = D.unlock || {}, earned = isGod(id) ? !!courtMeta(meta).beaten[id] : !!duelMeta(meta).earned[id];
  return earned ? { state: 'earned', price: u.price || 0, line: '' } : { state: 'locked', price: u.price || 0, line: lockLine(id), map: u.mapName || '', built: u.built !== false };
}
