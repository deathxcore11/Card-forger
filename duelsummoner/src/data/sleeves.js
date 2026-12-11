// Sleeves (the owner's yes, 5 Dec 4:46 PM ET, "Yes, and call them Sleeves"; Bible ch.7 CARD-12, the Bible's Sleeves tab is the reference).
// The 27 tomes of src/data/tomes.js are card sleeves: the same ids, stats, steps, TOME_MUL, earn feats and four slots, with a new name and a look on the board.
// Each slot has its own spot (src/view/sleeves.js): slot 1 wraps the deck, slot 2 lights the underglow and its ground pool, slot 3 braids round the board's
// own trail, slot 4 sends motes round the rider. One colour per family; violet stays for summons and Fusions, and no sleeve uses red (enemy warnings).
import { TOME_LIST } from './tomes.js';
import { exp } from '../sim/dmath.js';

// the six families: base is the light, glow the bright edge (Bargain is near-black, so its light is the bone glow)
export const SLEEVE_FAMILIES = {
  strike: { name: 'Strike', base: '#ff8a4c', glow: '#ffc49a' },
  reach: { name: 'Reach', base: '#e9c46a', glow: '#fff3c4' },
  hex: { name: 'Hex', base: '#5ef2ff', glow: '#c4fbff' },
  ward: { name: 'Ward', base: '#5fd08a', glow: '#c4f7d4' },
  ride: { name: 'Ride', base: '#ff5fae', glow: '#ffc2e0' },
  bargain: { name: 'Bargain', base: '#1c1a1f', glow: '#f1e9ff' }
};
// each stat's family and the small sign drawn on its sleeve (the sleeve art's motif)
export const SLEEVE_OF = {
  might: ['strike', 'chevron'], tempo: ['strike', 'tick'], growth: ['strike', 'bars'], edge: ['strike', 'shard'], ruin: ['strike', 'crack'],
  reach: ['reach', 'dash'], width: ['reach', 'ring'], pull: ['reach', 'arrowin'], luck: ['reach', 'star'],
  linger: ['hex', 'drip'], brand: ['hex', 'xmark'], spread: ['hex', 'vein'], chain: ['hex', 'link'], hold: ['hex', 'thorn'], affinity: ['hex', 'dots'], echo: ['hex', 'echo'],
  heart: ['ward', 'heart'], bulwark: ['ward', 'plate'], mend: ['ward', 'stitch'], grudge: ['ward', 'spike'],
  flow: ['ride', 'wave'], balance: ['ride', 'diamond'], steady: ['ride', 'dotline'], overture: ['ride', 'note'],
  toll: ['bargain', 'bell'], gamble: ['bargain', 'pip'], dread: ['bargain', 'eye']
};
const STAT = Object.fromEntries(TOME_LIST.map(t => [t.id, t.stat]));
export const sleeveFamily = id => (SLEEVE_OF[STAT[id] || id] || [null])[0];
export const sleeveMotif = id => (SLEEVE_OF[STAT[id] || id] || [null, 'dot'])[1];
// the light a sleeve draws in (additive light, so Bargain's near-black shows as its bone glow)
export const sleeveColor = id => { const f = SLEEVE_FAMILIES[sleeveFamily(id)]; return f ? (sleeveFamily(id) === 'bargain' ? f.glow : f.base) : '#ffffff'; };
export const sleeveName = stat => stat + ' Sleeve';
// the four spots, in slot order, and the beat each keeps (the wrap swells on the bar, the underglow every beat, the braid on beats 2 and 4, the motes off the beat)
export const SLEEVE_SPOTS = [
  { id: 'wrap', name: 'Deck wrap', beat: 'bar' },
  { id: 'under', name: 'Underglow', beat: 'beat' },
  { id: 'braid', name: 'Trail braid', beat: 'backbeat' },
  { id: 'motes', name: 'Rider motes', beat: 'off' }
];
// level is strength: faint at level 1, full at 99
export const sleeveStrength = lv => 0.22 + 0.78 * Math.sqrt(Math.max(0, Math.min(98, (lv || 1) - 1)) / 98);
// a level-up roll's rarity, read from the step it added (TOME_MUL), and its ring colour (the UI kit's rarity colours)
export const SLEEVE_ROLL_COLOR = { common: '#b9b2c8', uncommon: '#56d6c9', rare: '#ffd76b', epic: '#ff5fae', mythic: '#fff3c4' };
export const rollOfStep = mul => (mul >= 1.9 ? 'mythic' : mul >= 1.5 ? 'epic' : mul >= 1.3 ? 'rare' : mul >= 1.1 ? 'uncommon' : 'common');
// the beat pulses each spot keeps, from the beat count (beats since the bar began); all zero with Reduce motion
export function sleeveBeats(beat, reduce) {
  if (reduce) return [0, 0, 0, 0];
  const b = beat || 0, bf = b - Math.floor(b), bi = ((Math.floor(b) % 4) + 4) % 4;
  const kick = exp(-bf * 5), bar = bi === 0 ? exp(-bf * 2.4) : 0, snare = bi % 2 === 1 ? exp(-bf * 5) : 0, off = exp(-((bf + 0.5) % 1) * 5);
  return [bar, kick, snare, off];
}
// the families held in the four slots: { family: [slot indexes] }. Two or more of one family are tied by a thread of its light; four show its crest. Look only.
export function sleeveSets(slots) {
  const out = {}; (slots || []).forEach((s, i) => { if (!s) return; const f = sleeveFamily(s.id); if (f) (out[f] = out[f] || []).push(i); }); return out;
}
