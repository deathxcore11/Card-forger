// COPIES (ITEM-01, his tap 11 Dec 6:12 PM ET): a Common stacks to 5 copies, a Rare to 3 (src/data/items.js itemCap). Copies take the falling returns the
// Thornbound Locket already used: n copies act as 1, 2, 2.5, 2.8, toward 4 (tuning copyCap, copyK). A chance stops at 9 in 10; a cooldown or an "every N"
// count shrinks by the same curve.
import { K } from '../data/tuning.js';
import { ITEMS, itemCap } from '../data/items.js';
export const CHANCE_CAP = 0.9;
export const copyEff = n => (n > 0 ? 1 + (K.copyCap - 1) * (n - 1) / ((n - 1) + K.copyK) : 0);
export const held = (g, id) => (g.items ? g.items.reduce((a, x) => a + (x === id ? 1 : 0), 0) : 0);
// the strength of a live item's copies (0 when none held); g.v2 holds the counts (src/sim/items3.js v2Build)
export const kOf = (g, id) => copyEff((g.v2 && g.v2[id]) | 0);
export const chance = (g, id, p) => Math.min(CHANCE_CAP, p * kOf(g, id));
export const every = (g, id, n) => n / (kOf(g, id) || 1);       // a cooldown or a count, shrunk by the copies
export const everyN = (g, id, n) => Math.max(1, Math.round(n / (kOf(g, id) || 1)));
// one more copy may still be taken
export const canTake = (g, id) => !!ITEMS[id] && held(g, id) < itemCap(id);
// an offer card for an item: a held one shows as the next copy
export const itemCard = (g, id) => { const n = held(g, id); return { id, kind: 'item', isNew: n === 0, to: n + 1, rarity: ITEMS[id].rarity }; };
