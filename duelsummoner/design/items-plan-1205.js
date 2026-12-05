// The 5 Dec items and spells plan, as ids: what the game must hold once the plan is built, and what it must not deal.
// The owner approved the plan on 5 Dec (2:07 PM ET) and its additions the same afternoon. test/items-plan.test.js and tools/plan-check.mjs read this list,
// so nothing in the plan is lost on the way into the game and nothing cut comes back.

// the 57 approved items coded before 5 Dec (data/items3.js), kept; Rally Flag, Tithe Bowl, Blood Purse and Shell Fragment are reworked in place
export const KEPT = ['echo-bell', 'tamers-whistle', 'kindling-pouch', 'thorn-bracer', 'deep-purse', 'marking-chalk', 'grind-wax', 'flint-chip', 'static-sock', 'frost-pebble',
  'chest-bell', 'vase-dust', 'trainers-treat', 'landing-pad', 'lucky-tooth', 'rally-flag', 'heart-crumb', 'tier-ribbon', 'opening-bell', 'bounty-tag', 'shell-fragment',
  'conductor-rod', 'tithe-bowl', 'trick-trophy', 'marksmans-wax', 'growth-ring', 'glass-leash', 'rail-echo', 'elite-bounty', 'heart-locket', 'glass-deck', 'sealed-hourglass',
  'heart-of-the-horde', 'blood-ink', 'golden-ring', 'slam-bell', 'kindling-crown', 'hollow-egg', 'riders-covenant', 'chorus-horn', 'graftwrights-needle', 'razor-deck',
  'seventh-bell', 'spectrum-seal', 'loop-seal', 'crown-of-many', 'mirror-card', 'storm-jar', 'frost-mirror', 'overgrowth-seed', 'tailwind-feather', 'blood-purse',
  'prism-lens', 'reaction-flask', 'card-sharps-sleeve', 'trap-spring', 'stray-card'];
// the three land items of the older set, approved and kept as they play
export const LAND = ['dune-kite', 'canyon-spur', 'ruin-chalk'];
// approved items that were not coded yet (5 of them legendary)
export const TO_CODE = ['twin-sleeve', 'living-grimoire', 'tribute-altar', 'gods-thumbprint', 'colossus-collar', 'chimera-key', 'ouroboros-band', 'stonewake-idol', 'dawn-lens',
  'gravediggers-spade', 'twin-leash', 'blood-ledger', 'aspect-vial', 'split-sigil', 'molting-stone', 'mentors-collar', 'lunge-spur', 'split-deck', 'egg-warmer', 'spare-sleeve'];
// older items reworked to fit the ride (Fortress Pose is Manual Pose now, Quiet Boots is Rail Ward)
export const REWORKED = ['crown-of-cards', 'manual-pose', 'rail-ward', 'runners-resolve', 'sandstorm-mantle', 'lone-wolf'];
// new: keep it when you bail, the Fusion roles, and the stat converters
export const BAIL = ['soft-wheels', 'catch-breath', 'seal-wax', 'spite-bell', 'scar-ledger', 'phoenix-board'];
export const ROLE = ['ember-ward', 'field-dressing', 'grudge-knot', 'anchor-chain', 'echo-chamber', 'overture-reed', 'pit-seal'];
export const CONVERTERS = ['updraft-charm', 'kite-string', 'wheel-bearing', 'spiked-ward', 'rot-bloom', 'shatter-crits', 'seal-chalk', 'full-moon-seal'];
// the new legendaries (21 legendaries in all with the 7 coded and the 5 approved): one copy each, a run may hold any number of different ones (owner, 5 Dec 2:21 PM)
export const NEW_LEGENDARIES = ['fifth-hand', 'eclipse-crown', 'chimera-heart', 'ledger-of-lines', 'wildcard-crown', 'reapers-bargain', 'twin-forge', 'second-spark', 'wisp-lantern'];
export const ALL_ITEMS = [...KEPT, ...LAND, ...TO_CODE, ...REWORKED, ...BAIL, ...ROLE, ...CONVERTERS, ...NEW_LEGENDARIES];

// the Spells: 27 one-stat tomes (12 from the first run, 15 earned), level 1 to 99, each step sized by the rolled rarity
export const TOMES_FIRST = ['might', 'tempo', 'reach', 'width', 'growth', 'edge', 'ruin', 'linger', 'brand', 'heart', 'pull', 'luck'];
export const TOMES_EARNED = ['affinity', 'chain', 'spread', 'echo', 'bulwark', 'mend', 'grudge', 'hold', 'overture', 'flow', 'balance', 'steady', 'toll', 'gamble', 'dread'];
export const TOMES = [...TOMES_FIRST, ...TOMES_EARNED].map(s => 'tome-' + s);

// what leaves: the older items (every one but the three land items and the six reworked), the old Spells, the Boon of Tempo and the duelist's card throw
export const CUT_SPELLS = ['swift-draw', 'runners-sash', 'gust-ward', 'pit-of-seals', 'storm-of-cards', 'second-wind', 'pack-drill', 'collectors-eye', 'heart-of-the-cards',
  'elemental-litany', 'widening-rite', 'kindling-rite', 'deep-marks', 'toll-of-ash'];
export const CUT_BOONS = ['tempo'];
// Storm of Cards and Second Wind live on as pickups
export const NEW_PICKUPS = ['storm-of-cards', 'second-wind'];

// the game fixes that came with the plan's reference notes (each is checked in code by tools/plan-check.mjs)
export const FIXES = ['card throw removed', 'pickups fly rider speed + 12 m/s and snap in after 1.5 s', 'Effects opacity under Display (Auto)', 'portal map pin and edge arrow once it has come',
  'exiling a whole rarity falls back and never deals an empty offer', 'Fusion 150 gold, Redraw 100, Exile 150'];
