// The Press (GOAL-16; his tap "Yes, build all six" 11 Dec 4:53 PM ET): a second printing of one item you hold. Nothing is bought (GOAL-15).
// It stands at every camp (the Level Builder's camp mark, where the Broker's old shop was: src/sim/parkfoes.js) and wherever a park places its press sign
// (src/sim/parkobj.js). Hold its light while your summons make the kill count; leaving the light resets the count.
// The plate: rolled once, on the first pressing, on the Elite table (the seed and your luck: rollItemTier). Strict: only an item you hold at or under the plate's
// rarity is pressed, never one above it, and only one still under its copy cap (ITEM-01: Commons 5, Rares 3, the rest one copy: src/sim/copies.js). A Legendary plate presses Epic or lower and gives
// both of its pressings at once, two picks. Two pressings, then the plate cracks. With nothing of yours at or under the plate, the pressing is kept for later.
// Events: presslit (x, z, plate 0..3, uses left)  a pressing is earned    presscrack (x, z, 0, 0)  the plate cracked
import { ITEMS } from '../data/items.js';
import { canTake, itemCard } from './copies.js';
import { rollItemTier } from './field.js';

export const PRESS = { uses: 2, kills: 10, light: 8, dy: 6 };
const TIERS = ['common', 'rare', 'epic', 'legendary'];
export const newPress = (x, y, z) => ({ x, y, z, uses: PRESS.uses, plate: null, k: 0, cracked: false });
export function pressPlate(g, P) { if (!P.plate) P.plate = rollItemTier(g, { kind: 'sealed' }); return P.plate; }
// the highest rarity the plate can press
export const pressTop = plate => (plate === 'legendary' ? 'epic' : plate);
// the items a pressing offers: every held item at or under the plate (no unique item), at most three, drawn from the seeded loot stream
export function pressCards(g, P) {
  const top = TIERS.indexOf(pressTop(pressPlate(g, P))), from = [...new Set(g.items || [])].filter(id => ITEMS[id] && canTake(g, id) && TIERS.indexOf(ITEMS[id].rarity) <= top), pick = [];
  while (pick.length < 3 && from.length) pick.push(from.splice(Math.floor(g.rl() * from.length), 1)[0]);
  return pick.map(id => Object.assign(itemCard(g, id), { press: true }));
}
// the light was held: queue the pressings it earns (one, or both on a Legendary plate) on `queue` (the park objectives' offer queue); returns how many
export function pressEarn(g, P, queue) {
  if (P.cracked || P.uses <= 0) return 0; const plate = pressPlate(g, P), n = plate === 'legendary' ? P.uses : 1;
  P.uses -= n; P.k = 0; for (let k = 0; k < n; k++) queue.push({ type: 'press', press: P });
  g.emit('presslit', P.x, P.z, TIERS.indexOf(plate), P.uses);
  if (P.uses <= 0) { P.cracked = true; g.emit('presscrack', P.x, P.z, 0, 0); }
  return n;
}
// one pressing, opened when no other pick is open
export function pressOffer(g, P) {
  const cards = pressCards(g, P), plate = pressPlate(g, P);
  if (!cards.length) { P.uses++; P.cracked = false; g.event('banner', 'The Press has a ' + plate + ' plate and nothing of yours at or under it to copy. The pressing waits.'); return false; }
  g.offer = { type: 'item', cards, leave: true, source: { park: true, press: true } }; g.event('offer', null);
  if (P.cracked) g.event('banner', 'The ' + plate + ' plate cracks after this pressing.');
  return true;
}
