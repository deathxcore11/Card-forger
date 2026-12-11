// The animation runtime (src/view/ds-motion.js, window.DSMotion) seen from the actors: pure helpers, no Three.js state.
// A rider's cast pose is put on the whole rider (its body and its own parts) while it is cruising; the trick poses stay with view/trickpose.js.
// Every frame starts from the model's rest pose: nothing a pose wrote the frame before is left on a part.
// ?motion=0 turns it off.
import { devOn } from '../core/devgate.js';
export const motionOn = () => typeof window !== 'undefined' && !!(window.DSMotion && window.DSMotion.game) && !devOn('motion', '0');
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

// ---- the rider on the rig (one per ride model) ----
// The duelist models are built standing on their own card: the card long on the model's x, the rider facing its +z. The game's heading turns a model's +z
// to the way of travel, and the rider rides facing forward (the owner's pick, 10 Dec 6:41 PM ET: chest and eyes the way of travel, feet side by side on
// the board), so the rig is not turned (STANCE 0, it was a quarter turn for a sideways stance). The clips are written for a sideways rider; the runtime's
// forward frame (DSMotion.setFacing, rig opt fwd) keeps their leans along and across the ride and drops the look over the front shoulder.
export const STANCE = 0;
// model: { root (the group whose children are the parts), p (parts by name), idle(t), unit (metres in one block: the model file's voxel, 0.06) }. Every move is written in blocks; unit scales them. Returns the rig, or null when the runtime or the cast is missing.
export function makeRiderRig(model, cast) {
  if (!hasCast(cast) || !window.DSMotion.rig) return null;
  try {
    if (window.DSMotion.setFacing) window.DSMotion.setFacing(true);
    const st = window.DSMotion.CAST[cast].style || {}, U = model.unit || 1, R = window.DSMotion.rig({ g: model.root, p: model.p, anim: (p, t) => model.idle(t) }, { anim: true, unit: U, noSpin: st.noSpin, fwd: true, feetY: model.p.card ? (model.p.legs ? model.p.legs.position.y : 2 * U) : 0 });
    R.parts.demo.r.y = STANCE; R.demo.rotation.y = STANCE;
    // the model's own card and trail: the game draws the rider's board and its trail, so the model's are hidden (two boards otherwise), and the feet are put on the game's board
    for (const n of ['card', 'trail']) if (model.p[n]) model.p[n].visible = false;
    if (model.p.card) { R.parts.demo.p.y = -R.feetY; R.demo.position.y = -R.feetY; }
    for (const n in model.p) { const o = model.p[n]; if (o.userData && o.userData.rest) o.userData.rest.pos.copy(o.position); }       // the parts moved under the rig's groups: the model's own idle reads its rest places from here
    return R;
  } catch (e) { return null; }
}
// one frame. Cruising: the cast's pose for the ride state (idle sway, push, carve, air, landing), on the music's beat. In a trick: the rest pose with the model's
// own idle, for the game's trick pose to be written on top. Returns 'cast', 'rest', or null when it failed (the caller keeps the old path).
export function poseRider(R, rd, p, t, dt, mem, cast, ctx) {
  const M = window.DSMotion;
  try {
    // every ride state, tricks too, is the cast's (flips, grabs, grinds, manual, wall, revert, land, bail, specials: DSMotion.game.choose), so one system blends the whole rider
    const P = M.game.pose(motionRide(rd, cast, mem), p, t, ctx);
    if (P.body) { delete P.body.lift; delete P.body.board; }
    if (P.body && P.body.rider && !rd.flipName) delete P.body.rider.py;       // the feet stay on the card: they leave it (a third of a metre at most) only while the card flips under them, never in a plain ollie or in the air       // the card under the rider is the game's own (its height, flips and bank are the sim's): a pose never lifts the rider off it or turns a card of its own
    M.game.applyPose(R, P, dt, Object.assign({ time: t }, ctx)); return 'cast';
  } catch (e) { return null; }
}
// a one-shot the sim does not hold as a state (hit_light, hit_heavy, summon_in): it starts on its own grid line and plays once
export function riderShot(rd, mem, cast, clip, ctx) { if (!hasCast(cast)) return false; try { window.DSMotion.game.play(motionRide(rd, cast, mem), clip, ctx || {}); return true; } catch (e) { return false; } }
// put every part of a block model back to its rest place, turn and size (a model with no rig): rest is { pos, scale } saved when the model was built, and a part is built unturned
export function restParts(parts) { for (const n in parts) { const o = parts[n], r = o.userData && o.userData.rest; if (!r) continue; o.position.copy(r.pos); o.scale.copy(r.scale); o.rotation.set(0, 0, 0); } }
