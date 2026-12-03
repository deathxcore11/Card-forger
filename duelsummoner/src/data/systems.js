// What a save has not bought yet (the Deck Box, Bible ECON-07, the owner 29 Nov 9:21 and 9:34 PM ET: "It basically just unlocks more features of the game").
// A new save has Play, Deck Box and Options on its menu, one Monster Zone, one Spell Zone, a roster of 8, and no Fusion, Redraw, Exile or Pass.
// Every feature is bought once, in gold, in the Deck Box. The prices are the Bible's chapter 18 table (ECON-07); they are data, so changing one changes nothing else.
//   shelf: where it sits in the Deck Box;  cost: gold;  needs: ids that must be owned first (a zone before the next zone, two zones before Fusion)
const F = (id, shelf, name, text, cost, needs) => ({ id, shelf, name, text, cost, needs: needs || [] });
export const SHELVES = [
  { id: 'menu', name: 'The menu', text: 'Pages of the main menu that are not there until you buy them.' },
  { id: 'hand', name: 'The hand', text: 'What you can field and do in a run.' },
  { id: 'roster', name: 'The roster', text: 'How many summons you may bring. It starts at 8 and ends at 16.' }
];
export const SYSTEMS = [
  F('bestiary', 'menu', 'The Bestiary', 'A page of every creature you have found.', 50),
  F('quests', 'menu', 'Quests', 'Goals that unlock cards, items and looks.', 100),
  F('wardrobe', 'menu', 'The Wardrobe', 'Boards and skins.', 250),
  F('records', 'menu', 'Records', 'Your bests: each place, each map, your last runs.', 300),
  F('stakes', 'menu', 'Stakes', 'Raise the stakes of a run for a better reward.', 500),
  F('oaths', 'menu', 'Oaths', 'Swear a vow before a run.', 800),
  F('mz2', 'hand', 'Second Monster Zone', 'Field a second summon.', 50),
  F('mz3', 'hand', 'Third Monster Zone', 'Field a third summon.', 150, ['mz2']),
  F('mz4', 'hand', 'Fourth Monster Zone', 'Field a fourth summon.', 450, ['mz3']),
  F('sz2', 'hand', 'Second Spell Zone', 'Set a second Spell.', 80),
  F('sz3', 'hand', 'Third Spell Zone', 'Set a third Spell.', 250, ['sz2']),
  F('sz4', 'hand', 'Fourth Spell Zone', 'Set a fourth Spell.', 750, ['sz3']),
  F('fusion', 'hand', 'Fusion', 'The Fuse card joins your level-ups once two summons are at level 10.', 300, ['mz2']),
  F('pass', 'hand', 'Pass', 'Skip a level-up and take a little gold for it.', 100),
  F('redraw', 'hand', 'Redraw', 'Deal a level-up again. Two a run, more from the Redraws upgrade.', 200),
  F('exile', 'hand', 'Exile', 'Ban a card from the rest of the run. The offer is dealt again, so the level-up is never lost.', 300),
  F('press', 'world', 'The Press', 'The lit camp copies one of your items when its goal is done.', 600),
  F('natives', 'world', 'The map lends', 'Up to four natives of the map join your roster for the run.', 800),
  F('echo', 'world', "The boss's echo", 'Fight a boss you have beaten again, at the Arena.', 1000),
  F('ring', 'world', 'The Gilded Ring', 'Opens the Gilded Ring in the world.', 1500),
  F('pool', 'hand', 'Offer Pool Switch', 'Turn cards and items off in the Bestiary before a run, so your offers stay lean.', 400, ['bestiary'])
];
const ROSTER_PRICE = { 9: 150, 10: 250, 11: 400, 12: 600, 13: 1000, 14: 1500, 15: 2500, 16: 4000 };
for (let n = 9; n <= 16; n++) SYSTEMS.push(F('r' + n, 'roster', 'Roster slot ' + n, 'Bring ' + n + ' summons into a run.', ROSTER_PRICE[n], n > 9 ? ['r' + (n - 1)] : []));
export const SYSTEM_BY_ID = Object.fromEntries(SYSTEMS.map(s => [s.id, s]));
export const ROSTER_START = 8, ROSTER_MAX = 16;
// the Deck Box itself is always there; the upgrades inside it are unlocked by buying them with gold (data/meta.js)
export const DECK_BOX_QUESTS = 0;
// a save from before the shelves keeps what it already had: every feature the old build gave every player, and the old staged tools it had bought
export const LEGACY_FREE = ['bestiary', 'quests', 'wardrobe', 'records', 'stakes', 'oaths', 'mz2', 'mz3', 'sz2', 'sz3', 'fusion'];
export const LEGACY_MAP = { redraw: 'redraw', pass: 'pass', exile: 'exile', pool: 'pool', zoneM: 'mz4', zoneS: 'sz4' };
