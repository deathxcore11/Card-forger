// Enemy numbers from the game bible. Edit here to rebalance; nothing in src/sim hard-codes a value.
// Swarm kinds live in typed arrays (fast, 300 at once); elites and the boss are single objects (see SPECIALS).
import { SCALE, FOE_K } from './scale.js';
const R = k => SCALE.swarm[k].r;                                   // hit and contact radius come from the one SCALE table
export const KINDS = {
  husk:   { id: 0, name: 'Dust Husk',   hp: 4,  speed: 4.2, touch: 8, radius: R('husk'), reach: 1.45, color: 0x6e604c, scale: [1, 1.25, 1], eye: true },
  runner: { id: 1, name: 'Husk Runner', hp: 2,  speed: 7.0, touch: 5, radius: R('runner'), reach: 1.3, color: 0x9a8a70, scale: [0.7, 1.0, 0.7], eye: true },
  seer:   { id: 2, name: 'Glass Seer',  hp: 8,  speed: 2.5, touch: 0, radius: R('seer'), reach: 1.2, color: 0x7a8290, scale: [0.8, 1.8, 0.8],
            shot: { dmg: 9, every: 3.4, telegraph: 0.8, speed: 20, life: 1.1, radius: 0.8, keepMin: 8, keepMax: 14, range: 18, width: 0.9 } },   // was dmg 12, every 2.6, speed 26
  golem:  { id: 3, name: 'Ram Golem',   hp: 30, speed: 3.0, touch: 0, radius: R('golem'), reach: 1.6, color: 0x4a5260, scale: [1.5, 1.3, 1.5],
            rush: { dmg: 25, speed: 16, telegraph: 1.0, duration: 1.0, cooldown: 6, trigger: 18, width: 2.6 } },
  bloat:  { id: 4, name: 'Sand Bloat',  hp: 10, speed: 3.5, touch: 0, radius: R('bloat'), reach: 1.5, color: 0x4a4034, scale: [1.3, 1.1, 1.3],
            blast: { radius: 3, dmg: 20, fuse: 0.7, trigger: 2.4 } },
  hunter: { id: 6, name: 'Overtime Hunter', hp: 12, speed: 6.0, touch: 10, radius: R('hunter'), reach: 1.5, color: 0x2a3038, scale: [0.95, 1.5, 0.95], eye: true },
  scarab: { id: 5, name: 'Tomb Scarab', hp: 5,  speed: 5.0, touch: 6, radius: R('scarab'), reach: 1.3, color: 0x7a8290, scale: [0.8, 0.4, 1.0], fly: true, hover: 1.2 }
};
// The desert's codex enemies (codex.json, Bible ch. 8; bodies e-ds-*, the missing-models batch of 30 Nov). Each plays one of the swarm engines above
// (`as`: husk walk-and-swipe, seer aim-and-fire, golem lane rush, bloat fuse and burst) tuned to its codex line; job, tell and answer are the codex's words.
// `rule`: the codex's extra move on top of the engine (sim/desert.js), each with the tell the codex names and its answer. h: drawn height in metres (from the baked model).
const DS = (id, name, job, as, h0, o0) => { const h = h0 * FOE_K, o = Object.assign({}, o0, { radius: o0.radius * FOE_K, reach: (o0.reach || 1.4) * FOE_K }); if (o.hover) o.hover *= FOE_K; return Object.assign({ id, name, job, as, model: 'e-ds-' + name.toLowerCase().replace(/ /g, '-'), desert: true, touch: 0, color: 0x504838 + id * 0x040302,       // a dust shade of its own (the kill burst's colour; the body is the baked model)
    scale: [h / 1.25, h / 1.25, h / 1.25], eye: false }, o); };
export const DESERT_KINDS = {
  spearHusk:  DS(7,  'Spear Husk', 'Swarm', 'golem', 1.74, { hp: 6, speed: 4.0, radius: 0.7, tell: 'Spear drawn back, red line', answer: 'Sidestep, hit it from the side',
                rush: { dmg: 12, speed: 14, telegraph: 0.6, duration: 0.25, cooldown: 3, trigger: 4.5, width: 1.0 } }),          // stops 3 m out and thrusts in a line
  bowman:     DS(8,  'Throne Bowman', 'Shooter', 'seer', 1.74, { hp: 8, speed: 3.0, radius: 0.7, tell: 'Red sight line for 0.7 seconds', answer: 'Change direction when the line locks',
                shot: { dmg: 10, every: 3, telegraph: 0.7, speed: 34, life: 0.7, radius: 0.6, keepMin: 10, keepMax: 16, range: 22, width: 0.5 } }),
  slingHusk:  DS(9,  'Sling Husk', 'Shooter', 'seer', 1.68, { hp: 7, speed: 3.4, radius: 0.7, tell: 'Whirls the sling', answer: 'Keep moving', rule: 'lob', lob: { flight: 1.0, radius: 1.8 },
                shot: { dmg: 8, every: 3.2, telegraph: 0.9, speed: 14, life: 1.1, radius: 1.0, keepMin: 7, keepMax: 12, range: 15, width: 1.2 } }),
  ballista:   DS(10, 'Ballista Crew', 'Shooter', 'seer', 1.20, { hp: 24, speed: 1.8, radius: 1.0, tell: 'Lane lights for a full second', answer: 'Leave the lane, kill the crew', rule: 'pierce',
                shot: { dmg: 18, every: 5, telegraph: 1.0, speed: 16, life: 2.2, radius: 1.0, keepMin: 14, keepMax: 22, range: 32, width: 1.6 } }),
  stoneBeast: DS(11, 'Stone Beast', 'Charger', 'golem', 1.44, { hp: 26, speed: 3.2, radius: 1.0, reach: 1.6, tell: 'Counts the hops with a growl each', answer: 'Dodge on the third', rule: 'hops', hops: { n: 3, every: 0.45, up: 4.5 },
                rush: { dmg: 20, speed: 18, telegraph: 1.0, duration: 0.9, cooldown: 5, trigger: 16, width: 2.2 } }),
  bombBeetle: DS(12, 'Bomb Beetle', 'Exploder', 'bloat', 0.84, { hp: 6, speed: 5.5, radius: 0.6, boom: true, tell: 'Whine rises, landing mark', answer: 'Keep moving, shoot it early for a chain', rule: 'dive', hover: 2.2,
                blast: { radius: 3, dmg: 18, fuse: 0.9, trigger: 7 } }),
  abyssHand:  DS(13, 'Abyss Hand', 'Controller', 'bloat', 1.80, { hp: 10, speed: 3.0, radius: 0.7, tell: 'Dark circle under your feet', answer: 'Step out before it closes', rule: 'hold', hold: 1.5,
                blast: { radius: 2.2, dmg: 10, fuse: 1.0, trigger: 6 } }),
  netThrower: DS(14, 'Net Thrower', 'Controller', 'seer', 1.74, { hp: 9, speed: 3.2, radius: 0.7, tell: 'Net whirls, arc drawn', answer: 'Stay in the air, or bail on purpose', rule: 'net', net: { slow: 2 },
                shot: { dmg: 6, every: 4, telegraph: 0.9, speed: 12, life: 1.2, radius: 1.4, keepMin: 6, keepMax: 11, range: 14, width: 2.0 } }),
  censer:     DS(15, 'Censer Bearer', 'Support', 'husk', 1.98, { hp: 14, speed: 2.8, radius: 0.7, touch: 4, tell: 'Green smoke trail', answer: 'Kill it first, or burn the smoke', rule: 'heal', heal: { radius: 4.5, every: 1, hp: 3 } }),
  totem:      DS(16, 'Totem Carrier', 'Support', 'husk', 2.94, { hp: 18, speed: 2.6, radius: 0.8, touch: 4, tell: 'The totem glows that element', answer: 'Use your second element', rule: 'resist', resist: { radius: 6, mul: 0.5 } }),
  shieldHusk: DS(17, 'Shield Husk', 'Shielded', 'husk', 1.62, { hp: 20, speed: 2.6, radius: 0.8, touch: 8, tell: 'Shield up', answer: 'Flank it, or lift it with Gust', rule: 'shield', shield: { arc: 60, turn: 1.2, lift: 2.5 } }),
  mirrorShard: DS(18, 'Mirror Shard', 'Shielded', 'husk', 1.26, { hp: 12, speed: 3.4, radius: 0.6, touch: 5, tell: 'Flashes when it is about to turn a shot', answer: 'Melee and Area', rule: 'mirror', mirror: { period: 4, flash: 0.6, up: 2 } }),
  coinThief:  DS(19, 'Coin Thief Scarab', 'Trickster', 'husk', 0.72, { hp: 5, speed: 7.5, radius: 0.5, touch: 3, reach: 1.2, tell: 'Coin jingle, gold trail', answer: 'Chase it for all it stole and more', rule: 'thief', thief: { seek: 14, grab: 1.2 } }),
  burrower:   DS(20, 'Dune Burrower', 'Trickster', 'bloat', 1.38, { hp: 12, speed: 4.5, radius: 0.7, tell: 'A moving ripple in the sand', answer: 'Stand on rock, hit it as it surfaces', rule: 'burrow',
                blast: { radius: 2.4, dmg: 12, fuse: 0.9, trigger: 2.4 } }),
  urnSplitter: DS(21, 'Urn Splitter', 'Trickster', 'husk', 1.44, { hp: 10, speed: 3.6, radius: 0.7, touch: 6, tell: 'Cracks glow before each split', answer: 'Kill it with one big hit, or freeze it', rule: 'split', split: { times: 2, hp: 0.5, size: 0.8 } }),
  // never in the wave mix: it waits inside a chest at its spot on the desert (sim/desert.js) and comes out when the chest is hit or opened
  wrappedMimic: DS(22, 'Wrapped Mimic', 'Trickster', 'husk', 0.84, { hp: 30, speed: 5.0, radius: 0.7, touch: 10, tell: 'The lid breathes', answer: 'Hit chests once before opening', rule: 'mimic', bite: 14 })
};
for (const k of Object.keys(KINDS)) { const K = KINDS[k]; K.scale = K.scale.map(v => v * FOE_K); K.reach *= FOE_K; if (K.hover) K.hover *= FOE_K; }       // the seven swarm kinds were drawn and reached against 1.8 m; the desert kinds above are already times FOE_K
Object.assign(KINDS, DESERT_KINDS);
// the bosses' codex lines (what it does: its job; Bible ch. 8). The timed and gate bosses are in data/stages.js and wear b-ds-<id>; the four secret bosses
// wake in the desert's secret areas (sim/secret.js), and `secret` says how each is found.
export const BOSS_CODEX = {
  jackals: { name: 'Twin Jackal Idols', job: 'One guards while the other attacks; kill both within 10 seconds' },
  arbiter: { name: 'The Stone Arbiter', job: 'Resists whatever dealt most of your damage this run' },
  jailer: { name: 'Chainbound Jailer', job: 'Chains two points and sweeps the line between them' },
  coffins: { name: 'Coffin Sentinels', job: 'Four coffins open in turn and fire down the sides' },
  mirror: { name: 'Mirror Duelist', job: 'Copies your strongest summon at half strength' },
  weaver: { name: 'The Seal Weaver', job: 'Seals one of your zones at a time until you break its loom' },
  executioner: { name: 'Royal Executioner', job: 'One huge overhead blow', tell: 'A full second wind-up', answer: 'Punish the long recovery' },
  masks: { name: 'Court of Three Masks', job: 'Three masks, each immune to all but one element, trading places' },
  heir: { name: 'The Hollow Heir', job: 'Fights as a second duelist with its own summons' },
  unsealed: { name: 'The Unsealed One', job: 'A sealed giant in five pieces; each piece you free fights beside it', secret: 'Under the seal stones: the open fifth plot of the Four Graves' },
  'sleeping-ace': { name: 'The Sleeping Ace', job: 'Wakes one bone at a time and copies the last summon that hit it', secret: 'Buried bones: dig among the bones of the Great Spine' },
  'starless-dealer': { name: 'Starless Dealer', job: 'Deals three cards face down; you pick one, it plays the other two', secret: 'Star gate: win the wager of the Dealer\'s Gap twice in one run' },
  'first-summon': { name: 'The First Summon', job: 'A chimera of the fusions you have made most', secret: 'Mirage oasis: the Spire Oasis, at night' }
};
// the boss stand-ins' colours, from the enemy palette only (dust, grave, bone): gold, XP cyan, violet and danger red are never an enemy colour
export const BOSS_COLORS = { warden: { body: 0x4a5260, head: 0x9a8a70, shield: 0x7a8290 }, idol: { body: 0x6e604c, ear: 0x2a3038 }, pharaoh: { robe: 0x2a3038, head: 0x9a8a70, crown: 0x4a5260, blade: 0x7a8290 } };
export const KIND_LIST = Object.values(KINDS).sort((a, b) => a.id - b.id);   // indexed by id

export const SPECIALS = {
  warden: { name: 'Sealed Warden', hp: 250, speed: 3.5, radius: 1.5, turnRate: 1.4, shieldHalfArc: 55,       // degrees; hits from the front are blocked
            slam: { dmg: 20, radius: 5, trigger: 5.5, telegraph: 1.0, cooldown: 4 } },
  idol:   { name: 'Twin Jackal Idol', hp: 250, speed: 6.0, radius: 0.9, bite: 15, reach: 1.7, reviveSeconds: 10, reviveHpFraction: 0.6, guardTake: 0.3, swapAt: 0.25 },
  pharaoh: {
    name: 'The Hollow King', hp: 3000, speed: 4.0, radius: 1.5, phase2: 0.66, phase3: 0.33,
    blade: { dmg: 30, arcDeg: 100, range: 9, telegraph: 1.0, cooldown: 5 },
    summon: { every: 12, count: 10 },                              // phase 1 only
    traps: { count: 3, every: 10, burstRadius: 3, dmg: 25, stepRadius: 1.3, lifetime: 30, max: 6, spread: 14 },   // phase 2
    sand: { rStart: 32, rEnd: 10, seconds: 60, dps: 6, tick: 0.5 }  // phase 3: the arena edge fills with sand
  }
};




