// The Wardrobe in the save (Bible DUEL-38, DUEL-22, ECON-17): every character's base look and ten skins, and ten boards. Pure, no browser.
// meta.wardrobe = { wear: {duelist: {suit, board}}, suits: ['<duelist>:<i>' bought], boards: ['<duelist>:<k>' bought] }.
// A thing is EARNED first, then BOUGHT with gold: boards on the Deck Box's Unlocks shelf (the kit's own rows), skins in the Wardrobe.
// What this build can tell from the save:
//   boards: k 0 comes with the character; "Clear <map>" (as the character when it says so), "Clear any map on Hard as ...", "Clear all three maps on Hard as ...",
//           "Ride one N combo as ..." and "Snap N enemies on your tripwires in one run as ..." are read from the map records, the character's best combo and best snaps. Any other rule is not tracked yet, so that board stays locked.
//   skins:  the Bible leaves how a skin is earned open ("earned on a map"). Read here as: skin i (1 to 9) is earned by winning i runs as that character.
//           Prices are the Bible's recommended ladder (ECON-17): 300 Common, 1,000 Uncommon, 3,000 Rare, 10,000 for a god's Epic. The master skin (10) is never bought:
//           it is yours once the other nine skins and all ten boards are (DUEL-38).
import { MAPS } from '../data/progress.js';
const DIFFS = ['easy', 'medium', 'hard'];
export const SUIT_PRICE = { common: 300, uncommon: 1000, rare: 3000, epic: 10000 };
// boards (ECON-08): 150 Common, 500 Uncommon, 1,500 Rare, 5,000 Epic; every board of a god is Epic; the first board comes with the character
export const BOARD_PRICE = { C: 150, U: 500, R: 1500, E: 5000 };
export const boardPrice = (d, k) => (k === 0 ? 0 : d.group === 'god' ? BOARD_PRICE.E : BOARD_PRICE[(d.boards[k] || {}).r] || BOARD_PRICE.C);
export function wardrobeMeta(meta) { const w = meta.wardrobe || (meta.wardrobe = {}); if (!w.wear) w.wear = {}; if (!w.suits) w.suits = []; if (!w.boards) w.boards = []; return w; }
const rec = (meta, map, d) => (meta.maps || {})[map + ':' + d] || { cleared: [] };
const clearedBy = (meta, map, who, diffs = DIFFS) => diffs.some(d => { const c = rec(meta, map, d).cleared || []; return who ? c.includes(who) : c.length > 0; });
const mapByName = text => MAPS.find(m => text.toLowerCase().startsWith(m.name.toLowerCase()) || text.toLowerCase().startsWith('the ' + m.name.toLowerCase()));
// is board k of duelist d (the kit's entry: {id, boards: [{earn, coins}]}) earned in this save? false when its rule is not one this build tracks
export function boardEarned(meta, d, k) {
  if (k === 0) return true; const b = d.boards[k]; if (!b) return false; const t = String(b.earn || ''), who = / as [A-Z]/.test(t) ? d.id : null;
  if (/^Clear all three maps on Hard/.test(t)) return MAPS.every(m => clearedBy(meta, m.id, who, ['hard']));
  if (/^Clear any map on Hard/.test(t)) return MAPS.some(m => clearedBy(meta, m.id, who, ['hard']));
  let m = /^Clear (.+)$/.exec(t); if (m) { const map = mapByName(m[1]); return !!map && clearedBy(meta, map.id, who); }
  m = /^Ride one ([\d,]+) combo/.exec(t); if (m) return (((meta.mastery || {})[d.id] || {}).combo || 0) >= +m[1].replace(/,/g, '');
  m = /^Snap ([\d,]+) enemies on your tripwires in one run/.exec(t); if (m) return (((meta.mastery || {})[d.id] || {}).snaps || 0) >= +m[1].replace(/,/g, '');       // Rook's tripwires (src/sim/wires.js): the best run's snaps
  return false;
}
export const boardOwned = (meta, d, k) => k === 0 || wardrobeMeta(meta).boards.includes(d.id + ':' + k);
export const suitPrice = (d, i) => (d.group === 'god' ? SUIT_PRICE.epic : SUIT_PRICE[(d.suits[i] || {}).tier] || SUIT_PRICE.common);
export const suitEarned = (meta, d, i) => i === 0 || (i < d.suits.length - 1 && (((meta.mastery || {})[d.id] || {}).wins || 0) >= i);
export function suitOwned(meta, d, i) {
  if (i === 0) return true; const w = wardrobeMeta(meta), last = d.suits.length - 1;
  if (i < last) return w.suits.includes(d.id + ':' + i);
  for (let j = 1; j < last; j++) if (!w.suits.includes(d.id + ':' + j)) return false;
  for (let k = 0; k < d.boards.length; k++) if (!boardOwned(meta, d, k)) return false; return true;
}
// buying a skin: refused until it is earned, for the master skin, or when the gold is short. Returns the gold left, or -1
export function buySuit(meta, d, i, gold) {
  if (i <= 0 || i >= d.suits.length - 1 || suitOwned(meta, d, i) || !suitEarned(meta, d, i)) return -1; const p = suitPrice(d, i); if (gold < p) return -1;
  wardrobeMeta(meta).suits.push(d.id + ':' + i); return gold - p;
}
// the kit bought an earned board on the Deck Box's shelf
export function buyBoard(meta, d, k) { if (k <= 0 || boardOwned(meta, d, k) || !boardEarned(meta, d, k)) return false; wardrobeMeta(meta).boards.push(d.id + ':' + k); return true; }
// what is worn, only ever something owned
export function wear(meta, d, what, i) { const w = wardrobeMeta(meta), cur = w.wear[d.id] || (w.wear[d.id] = { suit: 0, board: 0 }); if (what === 'suit' ? !suitOwned(meta, d, i) : !boardOwned(meta, d, i)) return false; cur[what] = i; return true; }
export const worn = (meta, id) => Object.assign({ suit: 0, board: 0 }, wardrobeMeta(meta).wear[id] || {});
// the kit's earned list: [{d, k}] of every earned board, across every character (the Deck Box shelf lists the ones not yet bought)
export const earnedBoards = (meta, duelists) => { const out = []; for (const d of duelists) for (let k = 1; k < d.boards.length; k++) if (boardEarned(meta, d, k)) out.push({ d: d.id, k }); return out; };
