// UNLOCK-14 (Randall, 11 Dec 12:35 PM ET): the duelists a feat opens. Each row is one quest (src/data/quests.js builds them), read by the duelist screen's lock line too.
// stat is a path into the saved progress (core/meta.js statValue). The desert's rows are built now; the other maps' rows wait for those maps (a row with no map built
// is not listed). Thrum and Nemesh are not feats: Thrum wakes at the desert's altar when its letters are spelled and is beaten there, Nemesh is the hunt (src/sim/hunt.js).
export const FEATS = [
  { id: 'straw',  stat: 'total.runs',          goal: 3,    rarity: 'Plain',  name: 'Three Runs In',        text: 'Finish 3 runs.', short: 'Finish 3 runs.' },
  { id: 'brann',  stat: 'total.slams',         goal: 300,  rarity: 'Plain',  name: 'Stone Dropper',        text: 'Land 300 landing slams in total.', short: 'Land 300 landing slams.' },
  { id: 'juno',   stat: 'total.tfGraveRoad',   goal: 1,    rarity: 'Bright', name: 'The Long Post Road',   text: 'Ride the Grave Road end to end without leaving it or bailing.', short: 'Ride the Grave Road end to end, no bail.' },
  { id: 'pell',   stat: 'total.tfWagers',      goal: 3,    rarity: 'Bright', name: 'Called Every Bluff',   text: 'Win the Dealer\'s Gap wager 3 times.', short: 'Win the Dealer\'s Gap wager 3 times.' },
  { id: 'vesh',   stat: 'total.tfHuskKills',   goal: 1000, rarity: 'Bright', name: 'A Hollow Welcome',     text: 'Defeat 1,000 Dust Husks in total.', short: 'Defeat 1,000 Dust Husks.' },
  { id: 'corvin', stat: 'secret.sleeping-ace', goal: 1,    rarity: 'Gilded', name: 'Woke the Old Ace',     text: 'Dig among the Great Spine\'s bones and beat the Sleeping Ace.', short: 'Dig in the Great Spine and beat the Sleeping Ace.' },
  { id: 'oren',   stat: 'best.tomeLevel',      goal: 30,   rarity: 'Gilded', name: 'Bound to Win',         text: 'Take one Sleeve to level 30 in one run.', short: 'Take one Sleeve to level 30 in one run.' },
  { id: 'mira',   stat: 'total.grindSec',      goal: 600,  rarity: 'Plain',  name: 'Runes Aplenty',        text: 'Grind for 10 minutes in total.', short: 'Grind for 10 minutes in total.' }
];
export const FEAT_OF = Object.fromEntries(FEATS.map(f => [f.id, f]));
// the word each altar spells (UNLOCK-14): its own duelist's name, else SUMMON (an altar with no duelist named wakes the map's first)
// HELD (Bible UNLOCK-16, Randall's call 11 Dec 3:35 PM ET): secret duelists are no longer woken by spelling their name, so every altar spells SUMMON again until the new ways are decided.
export const ALTAR_NAMES = false;
export const altarWord = who => (ALTAR_NAMES && who && /^[a-z]+$/.test(who) ? who.toUpperCase() : 'SUMMON');
