// Cards, levels, offers and Fusion rules. All numbers here; src/sim reads them by name.
// Rules (owner, 22 Nov): monsters level 1 to 10 with three forms (levels 1, 5, 10); Fusion needs both named partners at level 10;
// a Fusion is a new monster from level 1 with its own three forms; Spells are tomes, level 1 to 99, and never fuse (5 Dec).
import { TOME_LIST, TOME_MAX, cardText } from './tomes.js';
export const XP = { table: [9.7,14.7,20.3,26.3,32.9,39.9,47.5,55.5,64.1,73.1,82.7,92.7,103.3,114.3,125.9,137.9,150.5,163.5,177.1,191.1,205.7,220.7,236.3,252.3], tail: 1.07, base: 2.5, perLevel: 0.35, quad: 0.038, early: 0, earlyTo: 9 };         // xp to go from level L to L+1 = base + perLevel * L + quad * L * L
export const LEVELS = { monsterMax: 10, fusedMax: 10, spellMax: TOME_MAX };
export const OFFER = {
  size: 3, redraws: 2, banishes: 1, passCoins: 6,
  coinCard: { common: 6, rare: 12, epic: 18, legendary: 30 },        // a Coin Purse card fills a level-up spot nothing else can (owner, 9 Dec): its rolled tier sets its coins (common = a pass)
  // the tier each slot asks for is rolled from src/data/rarity.js (the 'card' table, with the run's clock, stage, difficulty and luck)
  secondMonsterByLevel: 3,                                           // the duelist's partner monster is forced into an offer by here
  chestRarityFloor: 'rare',
  fusionPushAt: 3,                                                   // once one partner of a Fusion pair you field is this level, the pair's upgrades are offered in every offer (not 2 of 3), the lower partner first
  purseOnlyShort: true,                                              // a Coin Purse fills only a hand with fewer than two real cards: two real cards stay a hand of two (owner, 11 Dec)
  guaranteeMonsterUpgrade: true                                       // every offer holds at least one upgrade for a monster you already field
};
// the run's pool (Bible LOAD-02, the owner 29 Nov 8:48 PM ET: "8 is the minimume and 14 is the top", then 8 to 16 at 9:34 PM): the summons switched on for a run, four on the field at a time
export const POOL = { min: 8, max: 16 };
export function poolOk(ids) { const n = new Set(ids || []).size; return n >= POOL.min && n <= POOL.max; }
export const FIELD_RULES = { monsterZones: 4, spellTrapZones: 4, fusionLevel: 10, critChance: 0.05, playerCardDamage: 2, playerCardCooldown: 0.8 };
export const MARKS = { duration: 6, bonus: 0.30 };

// Three forms per monster: young (level 1), grown (5), full (10). Each form is its own model; until more art arrives
// every form reuses the monster's one model at 0.7 / 0.85 / 1.0 scale.
const forms = id => [{ fromLevel: 1, modelId: id, scale: 0.7 }, { fromLevel: 5, modelId: id, scale: 0.85 }, { fromLevel: 8, modelId: id, scale: 1.0 }];

// Attack kinds: line (piercing shot), lob (splash), mark, homing, cone. fx = extras gained at levels 3, 6 and 10.
export const MONSTERS = {
  'ember-wyvern': { name: 'Ember Wyvern', type: 'Dragon', elements: ['fire'], rarity: 'common', flame: true, partner: 'cinder-hatchling', forms: forms('ember-wyvern'),
    text: 'Fire line 20 m long, pierces 2. Level 3 leaves embers; level 10 bursts at the end.',
    attack: { kind: 'line', dmg: 2, cd: 0.65, length: 20, pierce: 2, speed: 34 },
    fx: { 3: { pierce: 1, wake: 1 }, 6: { length: 6 }, 10: { pierce: 2, burst: 5.5 } }, fxText: { 3: 'pierces +1, leaves an ember strip', 6: 'line +6 m', 10: 'pierces +2, a 5.5 m burst where the line ends' } },
  'cinder-hatchling': { name: 'Cinder Hatchling', type: 'Dragon', elements: ['fire'], rarity: 'common', flame: true, partner: 'ember-wyvern', forms: forms('cinder-hatchling'),
    text: 'Lobbed fireball, 3 m splash.',
    attack: { kind: 'lob', dmg: 3, cd: 1.4, splash: 3, range: 22, flight: 0.7, count: 1 },
    fx: { 3: { splash: 0.75 }, 6: { count: 1 }, 10: { splash: 1.75 } }, fxText: { 3: 'splash +0.75 m (3.75 m)', 6: 'a second fireball', 10: 'splash +1.75 m (5.5 m)' } },
  'rune-apprentice': { name: 'Rune Newt', type: 'Spellcaster', elements: ['lightning'], rarity: 'common', partner: 'sigil-familiar', forms: forms('rune-apprentice'),
    text: 'Marks the 3 nearest for 6 s; marked take +30%.',
    attack: { kind: 'mark', dmg: 1, cd: 1.0, marks: 3, range: 24 },
    fx: { 3: { marks: 1 }, 6: { marks: 1 }, 10: { marks: 2 } }, fxText: { 3: 'marks +1', 6: 'marks +1', 10: 'marks +2' } },
  'sigil-familiar': { name: 'Sigil Familiar', type: 'Spellcaster', elements: ['lightning'], rarity: 'common', partner: 'rune-apprentice', forms: forms('sigil-familiar'),
    text: 'Homing bolt at a marked enemy, else the nearest. Level 3 adds a lightning ring.',
    attack: { kind: 'homing', dmg: 3, cd: 0.5, speed: 22, range: 26 },
    fx: { 3: { dmg: 1, ring: 5 }, 6: { speed: 6 }, 10: { dmg: 2, ring: 1 } }, fxText: { 3: '+1 damage, a 5 m lightning ring every 4 s', 6: 'faster bolt', 10: '+2 damage, the ring grows to 6 m' } }
};
// the four the game began with keep their own attack and level effects, and their hits join the element rule (Bible ELEM-16)
for (const id of ['ember-wyvern', 'cinder-hatchling', 'rune-apprentice', 'sigil-familiar']) MONSTERS[id].joins = true;
export const FUSIONS = {
  'twinflare-tyrant': { name: 'Twinflare Tyrant', type: 'Dragon', elements: ['fire'], flame: true, from: ['ember-wyvern', 'cinder-hatchling'], forms: forms('twinflare-tyrant'),
    text: '60 degree cone, 14 m, about 11 damage a hit at level 1. Starts stronger than a level 10 basic.',
    attack: { kind: 'cone', dmg: 2.5, cd: 0.9, range: 14, arc: 60 }, fx: { 3: { range: 2 }, 6: { arc: 20 }, 10: { range: 3, arc: 20 } }, fxText: { 3: 'cone +2 m', 6: 'cone wider', 10: 'longest, widest cone' } },
  'astral-magus': { name: 'Astral Strix', type: 'Spellcaster', elements: ['lightning'], from: ['rune-apprentice', 'sigil-familiar'], forms: forms('astral-magus'),
    text: 'Marks 6. Marked enemies explode on defeat: 4 m, 8 damage.',
    attack: { kind: 'mark', dmg: 1, cd: 1.0, marks: 6, range: 26, explodeRadius: 4, explodeDmg: 8 }, fx: { 3: { marks: 2, explodeRadius: 0.75 }, 6: { explodeDmg: 4 }, 10: { marks: 2, explodeRadius: 0.75 } }, fxText: { 3: 'marks +2, blasts +0.75 m', 6: 'bigger blasts', 10: 'marks +2, blasts reach 5.5 m' } }
};
export function formOf(id, level) {
  const D = MONSTERS[id] || FUSIONS[id]; let f = 0;
  D.forms.forEach((fm, i) => { if (level >= fm.fromLevel) f = i; });
  return f;
}

// Spells (the 5 Dec plan, owner's yes 2:07 PM ET): the 27 tomes of src/data/tomes.js, one stat each for every summon and its Fusions, level 1 to 99,
// each level's step sized by the rarity its card rolls. The old Spells, Traps and one-shots left: their stats live on as tomes (OLD_SPELL_TOME),
// Gust Ward and Pit of Seals as items (Shell Fragment, Pit Seal), Storm of Cards and Second Wind as pickups (src/data/powerups.js).
export const SPELLS = Object.fromEntries(TOME_LIST.map(t => [t.id, { name: t.card, rarity: 'common', kind: 'spell', tome: true, stat: t.stat, text: cardText(t.id) }]));
export const ONE_SHOTS = {};
export const TRAPS = {};

export const DUELISTS = {
  kael: { name: 'Kael, Ember Tamer', start: 'ember-wyvern', second: 'cinder-hatchling', rideStyle: { name: 'Ember Rider', text: 'Your landing slams leave the ground burning.' } },
  mira: { name: 'Mira, Rune Scribe', start: 'rune-apprentice', second: 'sigil-familiar', rideStyle: { name: 'Rune Rider', text: 'Enemies near the rail you grind are marked.' } }
};

// Balance targets, checked by test/run-sim.mjs and tools/balance.mjs. Stage 1 pace: level-ups per minute 0-1, 2, 2-3, 3, 3, 3-4, 4-5 (about 20 by 7:00),
// 30 to 38 picks in all with chests and shrines, the first Fusion between 5:30 and 7:00. The full-run budget below is the old whole-run figure:
// a focused pair costs 18 level-ups (two monsters, 9 each) and maxing 4 monsters to 10 and 4 Spells/Traps to 5 costs 52, so no run maxes everything.
export const TARGETS = {
  levelUpsByEnd: 20, picksPerRun: [30, 38], focusedPairPicks: 18, maxEverythingPicks: 52,
  levelAt: [[60, 1], [120, 3], [180, 6], [240, 9], [300, 12], [360, 16], [420, 20]],   // [seconds, level] on Stage 1: about the middle of each minute's range (0-1, 2, 2-3, 3, 3, 3-4, 4-5 level-ups)
  firstFusionSeconds: [330, 420],                                     // 5:30 to 7:00 with focused picks
  secondFusionShare: 0.15                                             // runs that reach a second Fusion: rare, under 15%
};
