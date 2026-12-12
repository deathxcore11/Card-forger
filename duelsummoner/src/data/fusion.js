// The fusion rule v3 (approved in the fusion lab, 27 Nov). Every number here is a starting point, not tuned.
// An attack is a chain of layers. Layer 1 is the Line's own attack (the first parent); each graft's attack is the next layer and fires from the enemies the layer before it hit.
// Rank sets the multiplier; the parents set the kit. Super Fusions add the reaction loop, Epic Fusions a keystone by the Line's element.
export const FUSION = {
  rankMul: [1, 1.25, 1.6, 2, 2.5],          // by rank: Basic, Fusion, Greater, Super, Epic (x the Line's own damage)
  gameTier: [1, 1, 1, 1, 1],                // the game-only Fusion boost (it was 2.2 at every Fusion rank) is off: a Fusion's hits are the lab's (rank multiplier x its layers). The owner's call, 2 Dec
  fresh: 1.5, freshTo: 20,                  // a new Fusion starts at level 1: its hits get +fresh at level 1, fading to nothing by level freshTo, so a fresh Fusion is not weaker than the
                                            // two level-10 parents it replaced (the owner's call, 2 Dec: keep the Fusion push, buff early Fusions so stage bosses fall faster)
  levelExtra: 0.04,                         // each level past 1 adds this share on top of the game's level growth: it stands in for the old per-level extras (a wider cone, more marks)
  layerCap: [1, 2, 3, 4, 4],                // layers an attack may carry, by rank
  echoDmg: [0.25, 0.12],                    // FUS-16: layers past the cap fold into the last layer as echoes; the first adds this share of that layer's hit, the second this, later ones add element and riders only
  gust: { speed: 3, t: 2, r: 4, max: 8 },   // FUS-17: wind carries the ground: a wind hit gives the zones and reaction clouds within r of it a velocity (m/s) along the gust for t s; at most max move at once, the oldest stop first
  cloud: { r: 3, t: 3 },                    // a reaction cloud a wind build leaves (Miasma, Firestorm, Blizzard, Sandstorm, Steam): it keeps the pair's statuses on what stands in it, and drifts with a gust
  layerScale: [1, 0.6, 0.45, 0.35],         // each layer's damage, a share of that layer's own number
  fireFrom: [0, 2, 2, 1],                   // layer k fires from at most this many of the enemies the layer before it hit
  layerDelay: 0.07,                         // seconds between a hit and the next layer firing from it
  layerReach: 0.65,                         // a later layer's range, a share of its own
  statusT: 3, poisonT: 4,                   // seconds an element stays on an enemy
  reactEvery: 1,                            // one reaction per enemy per this many seconds
  reactPerSec: 4,                           // reactions a second for the whole build
  reactDmg: 1.5,                            // a burst reaction hits for this x the Line's layer-1 number (1 until 2 Dec: reactions landed 2% of all damage in the balance sim)
  reactBig: { Eclipse: 2.5 },               // a burst reaction that hits harder than the rest: Eclipse spends Light and Dark in one very large hit (ch. 6.2; the stat engine's Eclipse R is 2.5)
  venom: 0.15, venomCap: 20, venomCapKey: 40,       // poison: damage a second per stack (x the rank multiplier)
  venomSting: 1,                            // ELEM-17 (Randall 12 Dec): every poison hit also lands this many seconds of the Venom already on the target, at once
  burnDps: 1.2,                             // fire on an enemy: damage a second (x the rank multiplier)
  loop: 0.5, loopCd: 0.5,                   // Super and up: every reaction pulses again at this share, at most this often
  meter: 24, meterElite: 4,                 // the show-stopper meter: kills to fill it (an elite counts 4)
  // FUS-18 roles: a role's moment is a hit of every element the creature carries. ward: damage cut per carried element (CALL-65, 30% to test); dmg: a moment hit, x the Line's layer-1 number;
  // r: the moment's reach round the duelist (m); answerEvery: one answer per enemy per this many seconds (SUM-10); mendEvery/mendHeal: a heal pulse, share of max Life Points; healCap: most a build heals a second (SUM-10)
  role: { ward: 0.3, dmg: 1, r: 3, answerEvery: 1, mendEvery: 6, mendHeal: 0.02, mendDmg: 0.6, mendR: 5, healCap: 0.03 },
  // FUS-23 God Attack (a Fusion that carries `elements` elements): plays dur s; every enemy within the spawn ring takes a hit of every element (all x the Fusion's show-stopper number);
  // lead: the hit weight of the element fused 1st, 2nd, 3rd, 4th (the order decides what leads); stagger: seconds between the elements' on-screen hits, in fuse order
  god: { elements: 4, dur: 3, all: 0.5, lead: [1.25, 1, 0.85, 0.7], stagger: 0.18 },
  stopperGap: 1.4, stopperMul: 3,           // show-stoppers: seconds between moves, damage x the Line's layer-1 number
  claw: { range: 3.8, arc: 2.2, layerRange: 2.8, knock: 9, layerKnock: 4, lunge: 0.22 },       // claws: a real melee arc in front (radians); a later layer rakes all round. Knockback is a velocity (m/s), it decays
  knockDecay: 6,                            // knockback velocity falls off at this rate a second
  // a Totem (plant) stands where it is planted and pulses (lab sim.js cast 'plant' and the totem loop in simTick): the Line's own lasts life s and pulses every kit cd, ahead m in front of the summon,
  // only while an enemy is within find m, and never while its last one stands; a later layer's lasts layerLife s and pulses every layerRate s, at most cap totems standing for one summon
  totem: { life: 8, layerLife: 3, layerRate: 0.8, ahead: 2.5, find: 30, cap: 5 },
  // ---- lab Version 7 rules the game did not run before (design/fusion-lab/sim.js, src/lab/fusion.js); the lab's numbers ----
  mutation: { prism: 0.05, twin: 0.2 },     // the mutation roll, one draw from the run's seeded dice: under 0.05 Prismatic, under 0.2 Twin-Core (15%), else standard (80%)
  twin: { delay: 0.15, scale: 0.6 },        // Twin-Core: every attack fires a second time at 60%, 0.15 s later
  secretRiders: ['split', 'puddle', 'chain', 'pull', 'heal', 'jump', 'coin'],       // Prismatic: one of these joins the riders (and an element the build lacks joins its elements)
  aftershock: { delay: 0.4, scale: 0.4 },   // Earth keystone: every attack repeats at 40%, 0.4 s later
  eye: { r: 12, min: 3, share: 0.15 },      // Wind keystone: every attack drags the crowd within 12 m (past 3 m) 15% of the way in
  wildfire: { r: 4 },                       // Fire keystone: a burning enemy that dies sets everything within 4 m alight (without it, one neighbour, when the Line is Fire)
  rider: { blood: 1.4, bloodCost: 1, coins: 0.01, elite: 1.5, split: { n: 3, range: 5, scale: 0.4 }, puddle: { r: 2.4, t: 3, share: 0.5 }, chain: { r: 7, scale: 0.7 },
    pull: { r: 5, share: 0.12 }, heal: 0.01, coin: 0.3, jump: { r: 6 }, spines: { near: 3, crowd: 3, every: 2, n: 8, range: 7, scale: 0.5 } }       // heal: a share of max health a kill (the lab: 1 LP of 100)
};

// What each move is called in an attack's name (src/data/moves.js; a layer carries its own word as nm, since an old Seeker row still reads Swarm)
import { MOVES, famOf, SIG_ON } from './moves.js';
export const LAYER_NAME = Object.assign(Object.fromEntries(Object.entries(MOVES).map(([k, v]) => [k, v[1]])), { mark: 'Brand' });

// The kits: each creature's own attack as a layer. The four playable basics use the game's own numbers (src/data/cards.js); the rest are from the lab, for the roster, keyed by roster name.
export const KITS = {
  'ember-wyvern': { d: 'bolt', dmg: 2, cd: 0.65, range: 20, pierce: 2, speed: 34, el: 'fire' },
  'cinder-hatchling': { d: 'lob', dmg: 3, cd: 1.4, range: 22, splash: 3, flight: 0.7, el: 'fire' },
  'rune-apprentice': { d: 'mark', dmg: 2, cd: 1, range: 24, marks: 3, el: 'lightning' },
  'sigil-familiar': { d: 'seeker', dmg: 3, cd: 0.5, range: 26, speed: 22, el: 'lightning' },
  golem: { d: 'plant', dmg: 2, cd: 1.2, range: 10, radius: 5, el: 'earth', riders: ['taunt'] },
  lynx: { d: 'dash', dmg: 5, cd: 1.5, range: 14, el: 'ice', riders: ['elite'] },
  rime: { d: 'pulse', dmg: 2, cd: 1.3, radius: 6, el: 'ice', riders: ['split'] },
  firefly: { d: 'beam', dmg: 1.2, cd: 0.5, range: 18, el: 'light', riders: ['heal'] },
  shade: { d: 'bite', dmg: 3, cd: 0.7, el: 'dark', riders: ['jump'] },
  mole: { d: 'drop', dmg: 5, cd: 2, range: 16, radius: 3.5, el: 'earth' },
  toad: { d: 'lob', dmg: 1.5, cd: 1.6, range: 18, splash: 3, flight: 0.8, el: 'poison', riders: ['puddle'] },
  hedgehog: { d: 'dash', dmg: 3, cd: 1.8, range: 12, el: 'poison', riders: ['spines'] },
  ferret: { d: 'dash', dmg: 2.5, cd: 0.9, range: 9, el: 'wind', riders: ['chain'] },
  ray: { d: 'beam', dmg: 1.6, cd: 0.6, range: 16, el: 'wind', riders: ['pull'] },
  imp: { d: 'bite', dmg: 4, cd: 0.6, el: 'fire', riders: ['blood'] },
  bonepup: { d: 'bite', dmg: 3, cd: 0.55, el: 'dark', riders: ['lowlp'] },
  crab: { d: 'bite', dmg: 3.5, cd: 0.7, el: 'earth', riders: ['coin'] },
  kit: { d: 'bolt', dmg: 3, cd: 0.9, range: 18, pierce: 1, speed: 24, el: 'light', riders: ['chain', 'coins'] }
};

// Reactions: two elements on one enemy. The kind says what the reaction does.
export const REACTIONS = { 'fire+ice': 'Steam', 'fire+lightning': 'Overload', 'fire+poison': 'Blast', 'fire+wind': 'Firestorm', 'earth+fire': 'Magma', 'ice+lightning': 'Shatter', 'ice+poison': 'Preserve', 'ice+wind': 'Blizzard', 'earth+ice': 'Permafrost',
  'lightning+poison': 'Conduct', 'lightning+wind': 'Thunderhead', 'earth+lightning': 'Magnetise', 'poison+wind': 'Miasma', 'earth+poison': 'Overgrowth', 'earth+wind': 'Sandstorm', 'dark+light': 'Eclipse' };
export const REACT_KIND = { Steam: 'burst', Overload: 'burst', Blast: 'burst', Shatter: 'burst', Eclipse: 'burst', Thunderhead: 'burst', Magma: 'zone', Firestorm: 'spread', Miasma: 'spread', Blizzard: 'spread', Conduct: 'spread', Prism: 'spread',
  Permafrost: 'hold', Overgrowth: 'hold', Sandstorm: 'hold', Magnetise: 'pull', Preserve: 'keep', Hex: 'keep',
  'Solar Flare': 'burst', Refract: 'spread', Judgement: 'burst', Purge: 'burst', Aurora: 'zone', Gild: 'hold', Ghostfire: 'keep', Gravefrost: 'burst', 'Black Arc': 'spread', Blight: 'keep', Shroud: 'zone', Sinkhole: 'pull' };       // (the 12 below: the kind is only the look the view falls back on; the rules run them by name, RX12)
// The 12 reactions of light and dark (ATK-22, decided 11 Dec): they replace the Prism and Hex fallbacks once both elements of the pair are remade (SIG_ON in src/data/moves.js); until then the old fallback stands.
export const RX_NEW = { 'fire+light': 'Solar Flare', 'ice+light': 'Refract', 'light+lightning': 'Judgement', 'light+poison': 'Purge', 'light+wind': 'Aurora', 'earth+light': 'Gild',
  'dark+fire': 'Ghostfire', 'dark+ice': 'Gravefrost', 'dark+lightning': 'Black Arc', 'dark+poison': 'Blight', 'dark+wind': 'Shroud', 'dark+earth': 'Sinkhole' };
// their numbers: starting values (no balance tests on Map 1); dmg is x a burst reaction (reactDmg x the Line's layer-1 number)
export const RX12 = {
  'Solar Flare': { r: 3.5, dmg: 1 },                                  // a white-hot flash: the Burning in it are Revealed, and its hit on everything in it always crits
  Refract: { rays: 3, len: 8, w: 0.9, per: 3, dmg: 0.6 },             // 3 rays out of the enemy, each hits the first 3 on its line and Chills them
  Judgement: { dmg: 1.5, hops: 3 },                                   // a pillar on the enemy, then a chain of 3 jumps; every hit of it crits
  Purge: { r: 3.2, dmg: 0.5, heal: 0.005, most: 3 },                  // each Venomed enemy near: its Venom lands at once as one hit and is spent; you heal 0.5% of max health for each (at most 3)
  Aurora: { r: 3, t: 4, speed: 2.5, push: 3 },                        // a curtain that drifts away from you: Reveals and pushes what it passes
  Gild: { t: 1.5 },                                                   // a gold statue for 1.5 s (an Ace 0.6 s); killed while gilded, a coin
  Ghostfire: { jumps: 4, r: 6 },                                      // the Burn holds while Cursed; on death fire and Curse jump to the nearest within 6 m, 4 times at most
  Gravefrost: { r: 3.2, dmg: 0.6 },                                   // it Freezes now and bursts: shards hit and Curse those within 3.2 m
  'Black Arc': { hops: 6, r: 6, dmg: 1 },                             // a chain that jumps only to Cursed enemies within 6 m, up to 6 times, at full damage every jump
  Blight: { mul: 2 },                                                 // the Venom doubles now and may stack to twice the cap; while Cursed it does not run out
  Shroud: { r: 3.5, t: 4, wander: 0.6 },                              // a dark cloud: what stands in it is Cursed and wanders
  Sinkhole: { r: 2.5, t: 3, hold: 1.5, pull: 5.5, speed: 6, dmg: 0.6, crush: 0.03, crushMost: 0.15 } };       // a pit: each enemy that falls in is held, hit once and Cursed; those within 5.5 m are dragged toward it; what is in it stays Cursed, and when it closes it crushes them for 3% of their max health for each enemy in it (15% at most)
// D2 (ledger fixes, Randall's yes 11 Dec): a second beat for eight reactions, tied to their own two statuses, so no two pairs end the same way (numbers are starting values)
export const RX_BEAT2 = {
  Permafrost: { r: 3, t: 3 },              // the ground stays icy 3 s and Chills each enemy that crosses it, once
  Overgrowth: { venom: 2 },                // while held by its roots, an enemy's Venom ticks twice as fast
  Sandstorm: { r: 3 },                     // the sand scours: those it pins are Shredded (the shred twist: 4 s, 25% more from every hit)
  Magnetise: { after: 0.6, r: 3.5, dmg: 0.5 },       // when the pull ends, one arc runs through the clump: every enemy in it once at 50% of a burst
  Steam: { perChill: 1 },                  // each Chill on an enemy in the steam is spent, and its Burn lasts 1 s longer for each
  Overload: { stagger: 1 },                // a power cut: those caught are Staggered 1 s and left Burning
  Thunderhead: { r: 4, t: 3, every: 1, dmg: 0.5 } };       // the cloud stays 3 s and strikes one Charged or lifted enemy under it a second, at 50% of a burst
export function reactionOf(a, b) { if (a === b) return null; const k = [a, b].sort().join('+'); return REACTIONS[k] || (RX_NEW[k] && SIG_ON.has(a) && SIG_ON.has(b) ? RX_NEW[k] : a === 'light' || b === 'light' ? 'Prism' : a === 'dark' || b === 'dark' ? 'Hex' : null); }

// Show-stoppers: the move of each element. A Fusion fires one show-stopper, made of the moves of all the elements it carries at once (FUS-15).
export const STOPPERS = { fire: 'Meteor Rain', ice: 'Glacier', lightning: 'Thunderstorm', poison: 'Plague Bloom', wind: 'Cyclone', earth: 'Faultline', light: 'Sunlance', dark: 'Eclipse' };
// Epic keystones, by the Line's element
export const KEYSTONES = { fire: 'Wildfire: when a burning enemy dies, its fire jumps to everything within 4 m', ice: 'Deep freeze: freezes on the second chill, not the third', lightning: 'Live wire: every layer fires from one more enemy',
  poison: 'Rot: venom stacks to 40, not 20', wind: 'Eye of the storm: every attack drags the crowd toward it', earth: 'Aftershock: every attack repeats at 40%', light: 'Lens: light crits half the time, not a quarter', dark: 'Debt: cursed enemies take 45% more, not 20%' };

// ---- v4: links and forms (lab version 4, 27 Nov) ----
// LINKS: how a later layer fires from the one before. A moving carrier (bolt, seeker, lob, charge) uses hit, end, trail or kill; a standing one uses hit, nova, echo or kill.
// The choice is the carrier's delivery plus a hash of the pair, so the same pair always gives the same attack.
export const MOVING = ['bolt', 'seeker', 'lob', 'charge'], DIRECTIONAL = ['bolt', 'seeker', 'beam', 'breath', 'charge'];
export const LINK = { echo: { scale: 0.8, again: 0.5 }, kill: { scale: 1.6, delay: 0.05, extra: 1 }, trail: { n: 3, every: 4 }, nova: { dirs: 5, layerDirs: 3, ring: 4.5 } };
// FORMS: a fusion of two fusions gets up to two, from a hash of its id
export const FORMS = ['Volley', 'Mirror', 'Storm', 'Giant', 'Spiral', 'Orbit'];
export const FORM = { Volley: { spread: 0.42, side: 4, scale: 0.6 }, Mirror: { dist: 17, scale: 0.7 }, Storm: { n: 3, scale: 0.55 }, Giant: { mult: 2.2, cd: 1.8, size: 1.5 }, Spiral: { mult: 0.5, cd: 0.45, turn: 2.6 }, Orbit: { n: 3, r: 5.5, scale: 0.8 } };
export const hashKey = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
// THE JOINS (the remade attacks, the owner's yes 11 Dec): how a later layer fires from the layer before, by the two moves' families, Touch / Shot / Drop / Ground
// (src/data/moves.js). They replace the hashed links once both layers are remade (sig); until then a layer keeps its hashed link. A third and fourth layer join the layer before them.
// From a hit (fusion.js link): combo, imprint, snare (the hit spot), recoil (on through the far side), launch (thrown up, it comes down as the next), spearhead, branch (the first hit only).
// From where the carrier ends or lands (cast carry): flare (a half beat later), seed (a beam: along its line), hatch, crater, shrapnel (a star), cluster (a ring of small ones).
// From the middle of a Ground move (groundLink): turret (aimed at the nearest), beacon (on its edge), bloom (again in its middle, in waves).
export const JOIN = { Touch: { Touch: 'combo', Shot: 'recoil', Drop: 'launch', Ground: 'imprint' }, Shot: { Touch: 'spearhead', Shot: 'branch', Drop: 'flare', Ground: 'seed' },
  Drop: { Touch: 'hatch', Shot: 'shrapnel', Drop: 'cluster', Ground: 'crater' }, Ground: { Touch: 'snare', Shot: 'turret', Drop: 'beacon', Ground: 'bloom' } };
export const JOINS = { launch: { delay: 0.45, lift: 0.45 }, branch: { spread: 0.6 }, flare: { delay: 0.36 }, seed: { n: 3 }, shrapnel: { dirs: 5 }, cluster: { n: 3, ring: 3, scale: 0.6 }, beacon: { n: 3 }, bloom: { n: 2, gap: 0.36 } };
export const joinOf = (a, b) => (a.sig && b.sig ? JOIN[famOf(a.mv)][famOf(b.mv)] : null);
export const pickLink = (carrier, key) => (MOVING.includes(carrier) ? ['hit', 'end', 'trail', 'kill'] : ['hit', 'nova', 'echo', 'kill'])[hashKey(key) % 4];
// the lab's names for the playable Fusions, so a pair hashes to the same links here as in the lab
export const LAB_KEY = { 'twinflare-tyrant': 'tyrant', 'astral-magus': 'strix' };

// ---- the whole roster's attacks (lab version 6): one data-driven loader ----
// A creature's kit is, in order: the table above (the playable four and the lab's own creatures), then its row in the 320 imported rows (tools/attacks-import.mjs), by game id or roster id.
import { ATTACK_ROWS } from './attacks.gen.js';
import { ALIAS } from './roster.js';
import { COURT_ROWS } from './court.js';
export const kitOf = id => KITS[id] || ATTACK_ROWS[id] || COURT_ROWS[id] || ATTACK_ROWS[ALIAS[id]] || null;
