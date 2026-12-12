// What a save has not bought yet (the Deck Box, Bible ECON-07, the owner 29 Nov 9:21 and 9:34 PM ET: "It basically just unlocks more features of the game").
// A new save has Play, Deck Box and Options on its menu, one Monster Zone, one Sleeve slot, a roster of 8, and no Fusion, Redraw, Exile or Pass.
// Every feature is bought once, in gold, in the Deck Box. The prices are the Bible's chapter 18 table (ECON-07); they are data, so changing one changes nothing else.
//   shelf: where it sits in the Deck Box;  cost: gold;  needs: ids that must be owned first (a zone before the next zone, two zones before Fusion)
const F = (id, shelf, name, text, cost, needs) => ({ id, shelf, name, text, cost, needs: needs || [] });
export const SHELVES = [
  { id: 'menu', name: 'The menu', text: 'Pages of the main menu that are not there until you buy them.' },
  { id: 'hand', name: 'The hand', text: 'What you can field and do in a run.' },
  { id: 'roster', name: 'The roster', text: 'How many summons you may bring. It starts at 8 and ends at 16.' }
];
export const SYSTEMS = [
  F('bestiary', 'menu', 'The Bestiary', 'A page of every summon you have found.', 50),
  F('quests', 'menu', 'Quests', 'Goals that unlock cards, items and looks.', 100),
  F('wardrobe', 'menu', 'The Wardrobe', 'Boards and skins.', 250),
  F('records', 'menu', 'Records', 'Your bests: each place, each map, your last runs.', 300),
  F('stakes', 'menu', 'Stakes', 'Raise the stakes of a run for a better reward.', 500),
  F('oaths', 'menu', 'Oaths', 'Swear a vow before a run.', 800),
  F('mz2', 'hand', 'Second Summon slot', 'Field a second summon.', 50),
  F('mz3', 'hand', 'Third Summon slot', 'Field a third summon.', 150, ['mz2']),
  F('mz4', 'hand', 'Fourth Summon slot', 'Field a fourth summon.', 450, ['mz3']),
  F('sz2', 'hand', 'Second Sleeve slot', 'Wear a second Sleeve.', 80),
  F('sz3', 'hand', 'Third Sleeve slot', 'Wear a third Sleeve.', 250, ['sz2']),
  F('sz4', 'hand', 'Fourth Sleeve slot', 'Wear a fourth Sleeve.', 750, ['sz3']),
  F('fusion', 'hand', 'Fusion', 'The Fuse card joins your level-ups once two summons are at level 10.', 150, ['mz2']),       // 300 until the 5 Dec plan: Fusion by run 3 or 4
  F('pass', 'hand', 'Pass', 'Skip a level-up and take a little gold for it.', 100),
  F('redraw', 'hand', 'Redraw', 'Deal a level-up again. Two a run, more from the Redraws upgrade.', 100),       // 200 until 5 Dec
  F('exile', 'hand', 'Exile', 'Ban a card from the rest of the run. The offer is dealt again, so the level-up is never lost.', 150),       // 300 until 5 Dec
  F('pool', 'hand', 'Offer Pool Switch', 'Switch items and Sleeves off in the Collection, so your runs never offer them. Stays until you change it.', 400, ['bestiary']),       // 400: ECON-07 (Bible thread, 12 Dec)
  F('mustpick', 'hand', 'Must Pick', 'Choose one item and one Sleeve your runs always bring. The item comes in your first Chest of its rarity; the Sleeve at your first level-up with room.', 300, ['pool'])       // UNLOCK-18 (12 Dec); 300 is a stand-in like every price
];
// Claim (UNLOCK-01, UNLOCK-18): what a ready item or Sleeve costs, by rarity. The Bible's UNLOCK-11 table (bible/src/data-unlocks.json "price"), a stand-in like every price
export const UNLOCK_PRICE = { common: 150, rare: 500, epic: 1500, legendary: 5000 };
const ROSTER_PRICE = { 9: 150, 10: 250, 11: 400, 12: 600, 13: 1000, 14: 1500, 15: 2500, 16: 4000 };
for (let n = 9; n <= 16; n++) SYSTEMS.push(F('r' + n, 'roster', 'Roster slot ' + n, 'Bring ' + n + ' summons into a run.', ROSTER_PRICE[n], n > 9 ? ['r' + (n - 1)] : []));
export const SYSTEM_BY_ID = Object.fromEntries(SYSTEMS.map(s => [s.id, s]));
export const ROSTER_START = 8, ROSTER_MAX = 16;
// the Deck Box itself is always there; the upgrades inside it are unlocked by buying them with gold (data/meta.js)
export const DECK_BOX_QUESTS = 0;
// a save from before the shelves keeps what it already had: every feature the old build gave every player, and the old staged tools it had bought
export const LEGACY_FREE = ['bestiary', 'quests', 'wardrobe', 'records', 'stakes', 'oaths', 'mz2', 'mz3', 'sz2', 'sz3', 'fusion'];
export const LEGACY_MAP = { redraw: 'redraw', pass: 'pass', exile: 'exile', pool: 'pool', zoneM: 'mz4', zoneS: 'sz4' };
