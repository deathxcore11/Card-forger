// The summon attacks remade (the owner's yes, 11 Dec). A base summon's attack is a move (what its body does) + its element's status + one twist (what its card promises).
// Damage and cooldown stay each summon's own numbers (src/data/attacks.gen.js); the move sets the shape, the twist the one extra thing. Keys only here: the words are the design data's.
// Elements switch to the new attacks one at a time (SIG_ON); fire had a balance sim, the rest get headless works-checks only (no balance tests on Map 1 until the owner's OK, 11 Dec). Until its element switches a summon keeps its old delivery, renamed to the move it is (LEGACY_D).
import { SIG } from './sig.gen.js';
import { ALIAS } from './roster.js';

// the 21 moves, in four families: Touch (the body goes there), Shot (something flies from it), Drop (it comes from above or below), Ground (it holds a place)
export const MOVES = {
  bite: ['Touch', 'Fang'], slash: ['Touch', 'Claw'], sting: ['Touch', 'Stinger'], charge: ['Touch', 'Charge'], pounce: ['Touch', 'Pounce'], roll: ['Touch', 'Wheel'], tail: ['Touch', 'Lash'], grab: ['Touch', 'Grip'],
  bolt: ['Shot', 'Lance'], beam: ['Shot', 'Ray'], breath: ['Shot', 'Breath'], spit: ['Shot', 'Spit'], swarm: ['Shot', 'Swarm'], seeker: ['Shot', 'Seeker'], quills: ['Shot', 'Quills'],
  lob: ['Drop', 'Mortar'], dive: ['Drop', 'Dive'], drop: ['Drop', 'Fall'], burrow: ['Drop', 'Eruption'],
  pulse: ['Ground', 'Nova'], plant: ['Ground', 'Totem']
};
export const FAMILIES = ['Touch', 'Shot', 'Drop', 'Ground'];
export const famOf = mv => (MOVES[mv] ? MOVES[mv][0] : 'Touch');
// the 67 twists, in seven kinds
export const TWIST_KINDS = {
  Path: ['pierce', 'return', 'bounce', 'split', 'volley', 'far', 'crowd', 'orbit', 'follow', 'trail', 'grow', 'echo'],
  Timing: ['fuse', 'store', 'count', 'build', 'beat', 'combo', 'time'],
  Ground: ['puddle', 'linger', 'trap', 'wall', 'pit', 'weather', 'link'],
  Control: ['hold', 'pull', 'push', 'lift', 'stun', 'slow', 'sleep', 'fear', 'blind', 'confuse', 'convert', 'interrupt', 'swallow'],
  Hunt: ['mark', 'elite', 'execute', 'crit', 'shred', 'shatter', 'ambush', 'trigger', 'deep', 'spread', 'corpse'],
  Body: ['taunt', 'thorns', 'absorb', 'reflect', 'decoy', 'copy', 'brood', 'swap', 'blood', 'laststand'],
  Gift: ['heal', 'shield', 'coin', 'loot', 'revive', 'cleanse', 'boost']
};
export const TWISTS = Object.values(TWIST_KINDS).flat();

// the old deliveries, before the remake. Four were renamed to the move they are: the claw arc is the Claw (slash), the dash the Charge, the cone the Breath, the old 'drop' the Eruption (burrow).
// The Brand ('mark') stays an engine delivery until its element switches (the remake makes Mark a twist). Each keeps the name it had in an attack's name.
export const LEGACY_D = { bite: 'slash', dash: 'charge', cone: 'breath', drop: 'burrow' };
const LEGACY_NAME = { bolt: 'Lance', lob: 'Mortar', mark: 'Brand', seeker: 'Swarm', cone: 'Breath', plant: 'Totem', dash: 'Charge', pulse: 'Nova', beam: 'Ray', bite: 'Claw', drop: 'Eruption' };
const LEGACY_MV = { mark: 'bolt' };       // what the body acts out for a delivery that is not a move (the Brand flicks its marks out like shots)

// the moves' numbers. A summon that keeps its old shape keeps its own numbers; one that takes a new shape takes these (its damage and cooldown stay its own).
// reach/layer: how far a one-enemy move reaches from the summon / as a later layer; share: each small hit's part of the summon's damage
export const MV = {
  slash: {}, charge: { range: 12 }, breath: { range: 9, arc: 60 }, burrow: { range: 16, radius: 3.5 }, bolt: { range: 20, speed: 30, pierce: 0 }, beam: { range: 17 },
  seeker: { range: 24, speed: 22 }, lob: { range: 20, splash: 3, flight: 0.75 }, pulse: { radius: 6 }, plant: { range: 10, radius: 5 },
  bite: { reach: 3.8, layer: 3, knock: 4 },                                 // Fang: one enemy in reach, a lunge and a snap that knocks it back
  sting: { reach: 5.5, layer: 4 },                                          // Stinger: one enemy from further, no knock
  grab: { reach: 4.5, layer: 3.5, hold: 1.2 },                              // Grip: one enemy, held (rooted) hold s
  pounce: { range: 10, radius: 1.8, leap: 0.3, knock: 6 },                  // lands on its target leap s later: a small ring
  roll: { range: 12, w: 1.6, knock: 5 },                                    // a line to the densest group, knocking each aside
  tail: { radius: 3.4, layer: 2.8, knock: 8 },                              // a full ring round itself
  spit: { range: 14, splash: 1.8, speed: 20 },                              // a glob straight at one enemy, a small splat
  swarm: { range: 16, n: 3, life: 1.6, speed: 14, hits: 2, share: 0.25, every: 0.45, seek: 8, cap: 6 },       // n small helpers fly out, each hits twice
  quills: { range: 7, n: 8, share: 0.5, w: 0.9 },                           // n spines all round, each stops in the first enemy on its line
  dive: { range: 14, radius: 2.6, delay: 0.45, knock: 6 },                  // climbs, then plunges onto the densest group delay s later
  drop: { range: 18, radius: 3, delay: 0.7 }                                // a warning ring, then it falls on the densest group
};
// the twists' numbers (t: seconds, share: a part of the attack's own hit, r: metres)
export const TW = {
  pierce: { n: 9, behind: 6, share: 0.6 }, return: { delay: 0.35, share: 0.7 }, bounce: { n: 3, r: 6, falloff: 0.7 }, volley: { spread: 0.35, side: 4, share: 0.45 },
  crowd: { rad: 2.5, per: 0.08, cap: 0.8, stag: 0.1, stagCap: 1 }, orbit: { n: 2, r: 3.5, life: 3, speed: 2.4, share: 0.25, every: 0.5 }, trail: { every: 2, len: 10, r: 1.2, t: 2, share: 0.3 }, grow: { k: 0.6, at: 12 },
  echo: { delay: 0.25, r: 2, share: 0.5 }, fuse: { delay: 1, r: 2.5, now: 0.5, burst: 1 }, store: { cap: 5, idle: 1, hurt: 2, per: 0.3 }, count: { n: 4, mul: 2.5 },
  build: { per: 0.12, cap: 5, gap: 2 }, beat: { mul: 2, win: 0.25 }, combo: { cut: 0.25 }, time: { r: 4, slow: 1.5, stop: 0.6 },
  linger: { r: 3, t: 4, share: 0.3 }, trap: { life: 6, r: 2.5, near: 1.5, share: 1, cap: 3, ahead: 4 }, wall: { len: 6, t: 4, push: 6, w: 0.9 },
  pit: { r: 2.2, t: 3, stop: 1.5, share: 0.4 }, weather: { r: 5, t: 5 }, link: { n: 2, r: 5, t: 4, share: 0.3 },
  hold: { t: 1 }, push: { speed: 9 }, lift: { t: 0.8 }, stun: { t: 0.8 }, slow: { t: 2 }, sleep: { t: 3 }, fear: { t: 2 }, blind: { t: 2.5 },
  confuse: { t: 2.5, every: 0.9, share: 0.5 }, convert: { t: 4, share: 0.6 }, swallow: { n: 2, r: 2, t: 0.6, share: 1, throw: 12 },
  mark: { r: 8 }, puff: { gap: 0.3 },
  execute: { mul: 2, stagger: 3 }, crit: { add: 0.25 }, shred: { t: 4, mul: 1.25 }, shatter: { r: 2.5, share: 1 }, ambush: { mul: 2, behind: 0.3 }, trigger: { r: 2, share: 1 },
  deep: { n: 3 }, spread: { n: 2, r: 4 }, corpse: { r: 2.5, share: 0.6 },
  taunt: { r: 6, t: 1.5, every: 2 }, thorns: { share: 1, r: 3.5 }, absorb: { cap: 5, cut: 0.25, share: 0.3 }, reflect: { r: 4 }, decoy: { t: 3, r: 8, every: 4, ahead: 5 },
  brood: { cap: 4 }, shield: { every: 4, share: 0.03, cap: 0.15 }, loot: { chance: 0.06 }, revive: { hp: 0.3 }, cleanse: { share: 0.3, heal: 0.003 }, boost: { t: 2, mul: 1.2 }
};
// twists that are an old rider under its old name (src/data/fusion.js F.rider runs them); the rest run in src/sim/fusion.js by the build's twist set (B.T)
const TW_RIDER = { split: ['split'], puddle: ['puddle'], pull: ['pull'], heal: ['heal'], coin: ['coin', 'coins'], blood: ['blood'], elite: ['elite'], laststand: ['lowlp'] };
// crowd control on an enemy (src/sim/enemies.js e.cc, held e.ccT s): stop (stun, lift, swallow, a pit), sleep (until hit), flee, wander (blind), turn (confused: it hits its own),
// convert (on your side), lure (to the point e.ccX/ccZ: a taunt, a decoy)
export const CC = { stop: 1, sleep: 2, flee: 3, wander: 4, turn: 5, convert: 6, lure: 7 };

// the elements whose base summons attack the new way
export const SIG_ON = new Set(['fire', 'lightning', 'ice', 'poison', 'wind', 'earth', 'light', 'dark']);       // fire: 11 Dec (balance sim and goldens in its commit); lightning, ice, poison, wind, earth, light, dark: 11 Dec (headless checks only: no balance tests on Map 1 until the owner's OK)
export const sigOf = id => SIG[id] || SIG[ALIAS[id]] || null;
export const sigActive = (id, el) => SIG_ON.has(el) && !!sigOf(id);

// a kit as the attack engine reads it: d (the engine's delivery), mv (the move the body acts out and the sound plays), nm (its word in an attack's name), tw (its twist), q (its numbers)
export function moveKit(id, q0, card) {
  const s = SIG_ON.has(q0.el) ? sigOf(id) : null;
  if (!s) { const d = LEGACY_D[q0.d] || q0.d; return { d, mv: LEGACY_MV[d] || d, nm: LEGACY_NAME[q0.d] || d, tw: null, sig: false, q: q0 }; }
  const [mv, tw] = s.split('|'), riders = TW_RIDER[tw] || [], same = (LEGACY_D[q0.d] || q0.d) === mv;       // the twist takes the old riders' place
  const q = same ? Object.assign({}, q0, { d: mv, riders }) : Object.assign({ dmg: q0.dmg, cd: q0.cd, el: q0.el, from: q0.from, forms: q0.forms }, MV[mv], { d: mv, riders });
  if (tw === 'pierce' && mv === 'bolt' && !card) q.pierce = Math.max(q.pierce || 0, TW.pierce.n);       // the Ember Wyvern keeps its card's pierce 2 (a line of three) and its level extras
  return { d: mv, mv, nm: MOVES[mv][1], tw, sig: true, q };
}
