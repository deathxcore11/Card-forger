// What a fresh save can already use (the big desert is a roguelite: you start with very little and unlock the rest by playing, src/data/quests2.js).
//   cards: the level-up pool (4 creatures, 3 spells and a trap and more, 12 in all); items: the chest pool (30 items, ITEM-03); boons: what a shrine can offer (4); pickups: what a vase can drop (6 of the 10).
export const STARTER = {
  cards: ['ember-wyvern', 'cinder-hatchling', 'rune-apprentice', 'sigil-familiar', 'swift-draw', 'collectors-eye', 'heart-of-the-cards', 'runners-sash', 'gust-ward', 'pack-drill', 'elemental-litany', 'widening-rite'],
  // ITEM-03: the 30 items the approved write-up opens from the start (design/items-v2.js, unlock kind start); the other approved and new items open on the ladder
  items: ['tamers-whistle', 'kindling-pouch', 'thorn-bracer', 'deep-purse', 'marking-chalk', 'grind-wax', 'flint-chip', 'static-sock', 'frost-pebble', 'chest-bell', 'vase-dust', 'rally-flag', 'heart-crumb', 'egg-warmer', 'spare-sleeve',
    'split-sigil', 'glass-leash', 'elite-bounty', 'heart-locket', 'split-deck', 'tithe-bowl', 'dune-kite', 'canyon-spur', 'ruin-chalk',
    'golden-ring', 'blood-ink', 'hollow-egg', 'blood-ledger', 'heart-of-the-horde', 'loop-seal'],
  boons: ['might', 'swiftness', 'vigor', 'guard'],
  pickups: [2, 3, 4, 5, 7, 9],
  duelists: ['wend', 'senna'],       // the two free duelists (DUEL-13, DUEL-35); Kael and every other duelist are won on their maps
  stages: 1
};
// what a save from before the unlock ladder already owns (kept whole when it is migrated)
export const OLD_STARTER = {
  cards: ['ember-wyvern', 'cinder-hatchling', 'rune-apprentice', 'sigil-familiar', 'swift-draw', 'collectors-eye', 'heart-of-the-cards', 'runners-sash', 'gust-ward'],
  items: ['worn-duel-glove', 'sand-sandals', 'cracked-hourglass', 'scarab-charm', 'clay-heart', 'lucky-coin', 'whetstone-tablet', 'travelling-cloak', 'lodestone', 'bandaged-hand', 'bronze-scale', 'dueling-boots'],
  boons: ['might', 'swiftness', 'vigor', 'haste', 'guard', 'plenty', 'renewal'],
  duelists: ['kael', 'mira']
};
