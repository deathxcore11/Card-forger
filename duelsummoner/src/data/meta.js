// Between-run progress: gold buys permanent Deck Box upgrades (prices from the Bible's chapter 18, ECON-07: the built price at rank 1, up to eight times it at rank 5); quests unlock cards and items for the Card Library.
// All numbers here. The sim only ever sees the result (opts.meta), so runs stay deterministic from the seed.
export const DECK_BOX = {
  maxLp:       { name: 'Max LP', text: '+5 max LP a rank', cost: [20, 60, 210, 550, 1280], per: { maxLp: 5 } },
  moveSpeed:   { name: 'Move speed', text: '+2% move speed a rank', cost: [20, 70, 220, 580, 1360], per: { move: 0.02 } },
  pickupRange: { name: 'Pickup range', text: '+10% pickup range a rank', cost: [20, 40, 160, 450, 1040], per: { pickup: 0.10 } },
  xpGain:      { name: 'XP gain', text: '+4% XP a rank', cost: [30, 80, 270, 680, 1520], per: { xp: 0.04 } },
  coinGain:    { name: 'Tribute gain', text: '+5% Tribute a rank', cost: [20, 60, 200, 500, 1200], per: { coinMult: 0.05 } },
  luck:        { name: 'Luck', text: '+2% luck a rank', cost: [30, 80, 270, 680, 1520], per: { luck: 0.02 } },
  armour:      { name: 'Armour', text: '+1 armour at ranks 2 and 4', cost: [40, 100, 330, 800, 1760], perRank: [{}, { armour: 1 }, {}, { armour: 1 }, {}] },
  redraws:     { name: 'Redraws', text: '+1 Redraw at ranks 2 and 4', cost: [40, 100, 300, 750, 1680], perRank: [{}, { redraws: 1 }, {}, { redraws: 1 }, {}] },
  banishes:    { name: 'Exiles', text: '+1 Exile at ranks 3 and 5', cost: [40, 100, 330, 800, 1760], perRank: [{}, {}, { banishes: 1 }, {}, { banishes: 1 }] },
  startLevel:  { name: 'Starting monster level', text: 'Your starter monster begins +1 level at ranks 3 and 5', cost: [50, 140, 420, 1000, 2240], perRank: [{}, {}, { startLevel: 1 }, {}, { startLevel: 1 }] },
  chestReroll: { name: 'Chest Redraw', text: 'One extra free Redraw on chests at rank 1 (+1 more at rank 4)', cost: [30, 90, 300, 750, 1680], perRank: [{ chestRedraws: 1 }, {}, {}, { chestRedraws: 1 }, {}] },
  openingHand: { name: 'Opening Hand', text: 'Start the run with a random unlocked Sleeve, rank 1; a second at rank 5', cost: [60, 150, 450, 1050, 2400], perRank: [{ openingHand: 1 }, {}, {}, {}, { openingHand: 1 }] }
};

export { STARTER, OLD_STARTER } from './starter.js';

// Quests are data in data/quests.js (tabs, rarity, goal, reward).
export { QUESTS } from './quests.js';
