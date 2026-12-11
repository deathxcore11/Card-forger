// The summon attacks remade (the owner's yes, 11 Dec). A base summon's attack is a move (what its body does) + its element's status + one twist (what its card promises).
// Damage and cooldown stay each summon's own numbers (src/data/attacks.gen.js); the move sets the shape, the twist the one extra thing. Keys only here: the words are the design data's.
// Elements switch to the new attacks one at a time (SIG_ON), each after a balance sim; until then a summon keeps its old delivery, renamed to the move it is (LEGACY_D).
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

// the elements whose base summons attack the new way
export const SIG_ON = new Set([]);
export const sigOf = id => SIG[id] || SIG[ALIAS[id]] || null;

// a kit as the attack engine reads it: d (the engine's delivery), mv (the move the body acts out and the sound plays), nm (its word in an attack's name), tw (its twist), q (its numbers)
export function moveKit(id, q0) {
  const s = SIG_ON.has(q0.el) ? sigOf(id) : null;
  if (!s) { const d = LEGACY_D[q0.d] || q0.d; return { d, mv: LEGACY_MV[d] || d, nm: LEGACY_NAME[q0.d] || d, tw: null, q: q0 }; }
  const [mv, tw] = s.split('|'); return { d: mv, mv, nm: MOVES[mv][1], tw, q: q0 };
}
