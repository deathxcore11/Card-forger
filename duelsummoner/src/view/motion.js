// The animation runtime (src/view/ds-motion.js, window.DSMotion) seen from the actors: pure helpers, no Three.js state.
// A rider's cast pose is read for the duelist's own parts (arms, head, cape ...) while the rider is cruising; the trick poses stay with view/trickpose.js.
// ?motion=0 turns it off.
export const motionOn = () => typeof window !== 'undefined' && !!(window.DSMotion && window.DSMotion.game) && !/[?&]motion=0/.test(window.location.search);
export const hasCast = id => !!(motionOn() && window.DSMotion.CAST && window.DSMotion.CAST[id]);
// the ride state is the sim's: never write to it. A view copy reads through to it and keeps the motion memory of its own.
export const motionRide = (rd, cast, mem) => { const v = Object.create(rd); v.cast = cast; v.motion = mem; return v; };
// a trick is under way: the game's own pose rules keep the whole body
export const tricking = rd => !!(rd.flipName || rd.grabbing || rd.grind || rd.manual || rd.specialT > 0 || rd.wall || rd.bailT > 0 || rd.loop);
// the rotations (radians) of the named parts, for the parts a model has: { armL: { x, y, z } }
export function partRotations(P, has) { const out = {}; if (!P || !P.parts) return out; for (const n in P.parts) { if (!has(n)) continue; const q = P.parts[n], r = {}; for (const a of ['x', 'y', 'z']) if (q['r' + a]) r[a] = q['r' + a]; if (r.x || r.y || r.z) out[n] = r; } return out; }
// one frame: the part rotations of the duelist's cast, or null when there is none to apply
export function riderParts(rd, p, t, mem, cast, has, ctx) {
  if (!hasCast(cast) || tricking(rd)) return null;
  try { return partRotations(window.DSMotion.game.pose(motionRide(rd, cast, mem), p, t, ctx || {}), has); } catch (e) { return null; }
}
