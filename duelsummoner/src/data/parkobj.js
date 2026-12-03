// Park objectives and pickups (DECIDED 2 Dec: park-design/park-objectives-pickups-1202.md). Data only: the six signs, the goals a zone can ask, the six pickups and the
// starting numbers (goal amounts and pickup values stay starting values until the simulator sets them). Read by the record loader (src/sim/parkobjformat.js), the sim
// (src/sim/parkobj.js), the view (src/view/parkObjView.js) and the format doc (tools/park-format-doc.mjs).

// The six signs. col: the sign's own colour (the beam, the ring's fill, the card's glyph); dark: its shade; sound: the voice the sound director gives it. Violet stays reserved
// for summons and seals: no sign uses it.
export const SIGNS = {
  boon: { name: 'Boon', col: 0xe3b04b, dark: 0x8f6420, sound: 'boon', model: 'pp-sign-boon', gives: 'Choose 1 of 3 boons, each with a rolled rarity. Extra laps lift all three.', best: ['laps', 'grind'] },
  pick3: { name: 'Pick 1 of 3', col: 0xe8dcb4, dark: 0x8d8268, sound: 'pick', model: 'pp-sign-pick3', gives: 'An item. Step 1 gives one, step 2 a choice of two, step 3 a choice of three.', best: ['score'] },
  press: { name: 'The Press', col: 0xc8955a, dark: 0x6b4a26, sound: 'press', model: 'pp-sign-press', gives: 'A second copy of one item you hold.', best: ['hold'] },
  wager: { name: 'Wager', col: 0xff7a45, dark: 0x8a2a14, sound: 'wager', model: 'pp-sign-wager', gives: 'Gold at once, and the Stakes rise for the rest of the run.', best: ['gap'] },
  echo: { name: 'Boss echo', col: 0xe0506a, dark: 0x6e1427, sound: 'echo', model: 'pp-sign-echo', gives: 'The next boss comes with its echo, a second body at 60%, and drops a second boss chest.', best: ['survive'] },
  draw: { name: 'The Draw', col: 0x55d6c8, dark: 0x1b6f6d, sound: 'draw', model: 'pp-sign-draw', gives: 'Every coin and XP crystal left on the map flies to you.', best: ['pump', 'airs'] }
};
export const SIGN_IDS = Object.keys(SIGNS);

// The goals. n: the starting amount (the simulator sets the real ones); unit: what n counts; text: the objective card's line ({n} is the amount); short: the tracker's.
// needs: the piece kinds inside the zone the goal is offered for (none: always offered).
export const GOALS = {
  laps: { n: 1, unit: 'laps', text: 'Grind a full lap of the rails in one combo', short: 'Lap the rails', needs: ['rail'] },
  grind: { n: 10, unit: 's', text: 'Grind for {n} s on rails inside the ring', short: 'Grind {n} s', needs: ['rail'] },
  pump: { n: 3, unit: 'laps', text: 'Pump {n} laps of the bowl without touching the flat', short: 'Pump the bowl x{n}', needs: ['bowl'] },
  airs: { n: 5, unit: 'airs', text: 'Land {n} airs over the coping inside the ring', short: '{n} airs', needs: ['pipe'] },
  gap: { n: 1, unit: 'gap', text: 'Clear {gap}', short: 'Clear the gap', needs: ['gap'] },
  score: { n: 3000, unit: 'pts', text: 'Build up score inside the ring without bailing, three steps', short: 'Build score', needs: [] },
  hold: { n: 10, unit: 'kills', text: 'Hold the ring while your summons make the kill count', short: 'Hold the ring', needs: [] },
  survive: { n: 30, unit: 's', text: 'Survive {n} s inside the ring while it wakes elites', short: 'Survive {n} s', needs: [] }
};
export const GOAL_IDS = Object.keys(GOALS);

// The six pickups. col: its colour; model: its voxel model (map 1 models, assets/models/maps). A pickup is centred on its middle.
export const PICKUPS = {
  coin: { name: 'Gold coin', col: 0xe0b765, model: 'pp-pk-coin', text: 'Gold, kept on death' },
  token: { name: 'Park token', col: 0x55d6c8, model: 'pp-pk-token', text: 'The last one clears the park' },
  hoop: { name: 'Hoop', col: 0xf0d080, model: 'pp-pk-hoop', text: 'Ride through; a chain within about 3 s feeds Flow' },
  shard: { name: 'Card shard', col: 0xf4ecd8, model: 'pp-pk-shard', text: 'Three per park; the third makes its summon buyable' },
  hourglass: { name: 'Hourglass', col: 0xecc995, model: 'pp-pk-hourglass', text: 'About +8 s on a timed park' },
  keepsake: { name: 'Keepsake', col: 0xcdbfa0, model: 'pp-pk-keepsake', text: 'Kept for good (GOAL-09)' },
  letter: { name: 'Letter', col: 0x55d6c8, model: 'pp-letter-s', text: 'Spell S-U-M-M-O-N: the last letter wakes the altar\'s duelist' }       // (its model is its own letter's: pickupModel)
};
export const pickupModel = k => (k.item === 'letter' && /^[a-z]$/.test(k.ch || '') ? 'pp-letter-' + k.ch : PICKUPS[k.item].model);
export const WORD = 'summon';       // the letters a park's altar wakes on
export const PICKUP_IDS = Object.keys(PICKUPS);
export const LINES = ['cruise', 'fast', 'vert'];

// Starting values. catch: how near (m) a rider's middle must pass to take a pickup (the reach badge's Pass); hoopChain: seconds to the next hoop for a chain;
// hoopXp: Flow points per hoop, times its place in the chain (capped at hoopCap); hourglass: seconds a timed park gains; maxBeacons: per park; shards: per park;
// tokens: the usual count per token park; boonLift: extra laps of a boon goal that each lift the three boons a tier (GOAL-17), up to 2; wagerGold: the gold a Wager pays.
export const PARKOBJ = { catch: 1, hoopChain: 3, hoopXp: 150, hoopCap: 6, hoopR: 1.8, hourglass: 8, maxBeacons: 4, shards: 3, tokens: [3, 7], boonLift: 2, wagerGold: 35, echoHp: 0.6,
  cardSecs: 3, surviveEvery: 10, goldPark: 38 };
export const RIDER_MID = 1.2;       // the rider's middle over the card (a rider is 2.4 m): arcs and pickups are measured there
