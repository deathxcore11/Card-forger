// Which picture a summon's card shows: one rule for every card (level-up offer, hand, pause, menus). Data only, so a test can sweep every summon and Fusion.
import { MONSTERS, FUSIONS, formOf } from './cards.js';
// the bodies of the six hand-made summons (the same table the field uses)
export const HAND_BODY = { 'ember-wyvern': ['wyv1', 'wyv2', 'wyv3'], 'cinder-hatchling': ['hat1', 'hat2', 'hat3'], 'sigil-familiar': ['familiar'], 'twinflare-tyrant': ['tyrant'], 'rune-apprentice': ['newt'], 'astral-magus': ['strix'] };
// the picture id of a summon or a Fusion at its level, one rule for every card (level-up offer, hand, pause): its own baked body at its form, else a hand-made body,
// else, for a Fusion, the fused body the field draws ('fx_' + id, made by thumbInto). '' when it has none.
export function summonArt(id, level) {
  const D = MONSTERS[id] || FUSIONS[id]; if (!D) return ''; const f = formOf(id, level || 1);
  if ((D.roster || D.elder || D.baked) && D.forms) return (D.forms[f] || D.forms[0]).modelId;
  if (HAND_BODY[id]) return HAND_BODY[id][Math.min(f, HAND_BODY[id].length - 1)];
  return FUSIONS[id] && FUSIONS[id].from && !FUSIONS[id].elder ? 'fx_' + id : '';
}
