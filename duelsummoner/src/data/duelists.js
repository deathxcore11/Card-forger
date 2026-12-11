// The whole cast as DUELISTS entries (Bible DUEL-11, DUEL-16, DUEL-24, DUEL-26, DUEL-27; chapter 18 for the prices): Wend and Senna, the 16 duelists of the eight maps,
// the 8 secret duelists and the 5 gods. Each carries its d2- model, its mouth, its main summon (the one it starts a run with and fields first in a duel) and how it is
// unlocked: earned by beating it on its map, then its use is bought with gold. The words (line, idle, hint, lore; a secret duelist's hunt and four summons) are the
// duelist thread's, in duelists.gen.js (tools/duelist-data.mjs). Who rides free from the first second is not decided here (data/starter.js, core/court.js).
import { SECRET_WAKES } from './secretWakes.js';
import { FEAT_OF } from './unlockFeats.js';
import { MONSTERS, DUELISTS } from './cards.js';
import './basics.js';
import { STARTER_SUMMON, GOD_PRICE } from './court.js';
import { CAST } from './duelists.gen.js';
export { CAST };

// the eight maps in their order, by the game's theme id; a map's duelists can be earned only where its duels are built
export const CAST_MAPS = ['desert', 'ashen-orchard', 'frostbound-archive', 'kite-steppe', 'stormglass-flats', 'sporefen', 'dawn-causeway', 'starless-vault'];
export const DUEL_MAPS = ['desert'];
// gold for a duelist's use (chapter 18): 500 for a rival of the first two maps up to 2,000 for one of the last two (a step every two maps: 44,000 for the 24), 3,000 for a secret duelist
export const RIVAL_PRICE = [500, 500, 1000, 1000, 1500, 1500, 2000, 2000], SECRET_PRICE = 3000, SECRET_SUMMON_PRICE = 500;
// the difficulty a duelist is met and earned on (DUEL-24): the first from Medium up, the second and the secret on Hard
export const MEET_ON = { 1: 'medium', 2: 'hard', 3: 'hard' };
const DIFF_NAME = { medium: 'Medium', hard: 'Hard' }, DIFFS = ['easy', 'medium', 'hard'];

export const CAST_BY_ID = Object.fromEntries(CAST.map(d => [d.id, d]));
function unlockOf(d) {
  if (d.group === 'start') return { how: 'start', price: 0 };
  if (d.group === 'god') return { how: 'court', price: GOD_PRICE };
  return { how: d.group === 'secret' ? 'hunt' : 'duel', map: d.map, mapName: d.mapName, difficulty: MEET_ON[d.order], price: d.group === 'secret' ? SECRET_PRICE : RIVAL_PRICE[CAST_MAPS.indexOf(d.map)], built: DUEL_MAPS.includes(d.map) };
}
for (const d of CAST) {
  const had = DUELISTS[d.id] || {}, main = d.main || STARTER_SUMMON[d.id] || had.start;
  if (!MONSTERS[main]) throw new Error('duelist ' + d.id + ': no main summon ' + main);
  DUELISTS[d.id] = Object.assign({ second: null }, had, {
    name: had.court ? had.name : d.name + ', ' + d.title, start: main, group: d.group, map: d.map, mapName: d.mapName, order: d.order, element: d.element,
    model: d.model, mouth: d.mouth, mouthName: d.mouthName, rideStyle: had.rideStyle || (d.card ? { name: d.card, text: d.trait } : null), passive: d.passive,
    line: d.line, idle: d.idle, hint: d.hint, lore: d.lore, hunt: d.hunt || null, summons: d.summons || null, unlock: unlockOf(d) });
}
// the four secret duelists with a way of their own (UNLOCK-16): earned on their way's map, which the lock line names; built only where the way runs (src/data/secretWakes.js)
for (const [id, W] of Object.entries(SECRET_WAKES)) { const D = DUELISTS[id]; if (D && D.unlock) Object.assign(D.unlock, { map: W.map, mapName: W.mapName, built: !!W.built, wake: true }); }
// a map's three: { first, second, secret } (ids), or null for a map with none
export function duelistsOf(map) { const L = CAST.filter(d => d.map === map), at = n => (L.find(d => d.order === n) || {}).id || null; return L.length ? { first: at(1), second: at(2), secret: at(3) } : null; }
// the mouth a duelist comes through at a time of day (act 0 morning, 1 evening, 2 night)
export const mouthOf = (id, act) => (DUELISTS[id] ? DUELISTS[id].mouth + '-' + 'men'[Math.max(0, Math.min(2, act | 0))] : null);
export const metOn = (id, difficulty) => { const u = DUELISTS[id] && DUELISTS[id].unlock; return !!(u && u.difficulty) && DIFFS.indexOf(difficulty) >= DIFFS.indexOf(u.difficulty); };
// the line a locked duelist shows: where it is earned, or, on a map whose duels are not built, only the map's name
export function lockLine(id) {
  const D = DUELISTS[id], u = D && D.unlock; if (!u) return '';
  if (u.how === 'start') return 'Yours from the first run.';
  if (u.how === 'court') return 'Beat it in the Court Beyond the Seal, then ' + u.price.toLocaleString('en-US') + ' Tribute.';
  if (FEAT_OF[id]) return FEAT_OF[id].short;       // a feat opens it (UNLOCK-14)
  if (!u.built) return u.mapName;
  const who = D.name.split(',')[0], where = u.mapName.replace(/^The /, 'the ');
  return (u.how === 'hunt' ? 'Find and beat ' + who + ' in ' + where + ' on Hard' : 'Beat ' + who + ' in ' + where + ' on ' + DIFF_NAME[u.difficulty] + (u.difficulty === 'medium' ? ' or Hard' : '')) + ', then ' + u.price.toLocaleString('en-US') + ' Tribute.';
}
