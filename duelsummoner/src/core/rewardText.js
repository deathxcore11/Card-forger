// The words for a quest's reward (Deck Box tasks, Quests, the old menus). Pure: data only.
import { MONSTERS, SPELLS } from '../data/cards.js';
import { ITEMS, BLESSINGS } from '../data/items.js';
import { POWERUPS } from '../data/powerups.js';
import { DUELIST_INFO } from '../data/progress.js';
import { CAST_BY_ID } from '../data/duelists.js';
// a duelist reward names any of the cast (DUELIST_INFO holds only the old four: a feat for Straw or any rival threw here and blanked the Deck Box and Quests, 12 Dec)
const duelistName = id => (DUELIST_INFO[id] || CAST_BY_ID[id] || { name: id }).name.split(',')[0];
export const rewardText = r => !r ? '' : r.chips ? r.chips + ' Tribute' : r.card ? 'Unlocks card: ' + (MONSTERS[r.card] || SPELLS[r.card] || { name: r.card }).name : r.item ? 'Unlocks item: ' + (ITEMS[r.item] ? ITEMS[r.item].name : r.item) :
  r.duelist ? 'Unlocks duelist: ' + duelistName(r.duelist) : r.boon ? 'Unlocks boon: ' + (BLESSINGS[r.boon] ? BLESSINGS[r.boon].name : r.boon) : r.pickup !== undefined ? 'Unlocks pickup: ' + (POWERUPS[r.pickup] ? POWERUPS[r.pickup].name : r.pickup) : r.outfit ? 'Unlocks an outfit' : r.regalia ? 'Unlocks Regalia' : '';
