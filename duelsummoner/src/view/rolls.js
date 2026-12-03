// A summon's card lines (SUM-13): the base Attack first, then three modifier slots (an unopened one is a dim socket that says which rarity opens it),
// then the gold 4th slot when an item or a boon opened it, and the level-up step when the card names one.
import { SLOT_OPENS, modLines } from '../data/summonMods.js';
const cap = s => s[0].toUpperCase() + s.slice(1);
export function rollsHtml(mods, slot4, steps, showSockets) {
  if (!mods) return '';
  const lines = modLines(mods), base = lines.find(l => l.k === 'power'), rest = lines.filter(l => l.k !== 'power');
  const chip = (l, cls) => '<span class="' + (cls || (l.v > 0 ? 'up' : 'dn')) + '">' + l.text + '</span>';
  let h = '<div class="rolls">';
  if (steps && steps.length) h += steps.map(st => '<span class="step">' + st.text + '</span>').join('');
  if (base) h += chip(base, (base.v > 0 ? 'up' : 'dn') + ' base');
  for (let i = 0; i < 3; i++) h += rest[i] ? chip(rest[i]) : (showSockets === false ? '' : '<span class="sock">Opens at ' + cap(SLOT_OPENS[i]) + '</span>');
  if (slot4) h += chip(modLines({}, slot4).pop(), 'gold');
  return h + '</div>';
}
