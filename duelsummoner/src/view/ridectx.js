// What the rider's body can feel of the ride, read off the sim each frame for the animation runtime (optional fields of the pose context; pure, no Three.js):
//   press     (normal force / weight) - 1, eased over 0.08 s, -1..1: pressed into the bottom of a transition (+), light over a crest, weightless in the air (-1)
//   slope     the ground's pitch along the travel, radians: + climbing, - dropping in, 0 in the air
//   spinRate  the turn of the card's spin, rad/s
//   tLand     seconds to touchdown, in the air only (the rise at the ride's gravity, the fall at its heavier one)
import { RIDE, CTRL } from '../sim/ride.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// mem: the caller's own memory object (one per rider). h(x, z): the ground's height. arc: the park's transition under the card, or null ({ R, cos, ux, uz }).
export function rideCtx(mem, p, rd, dt, h, arc) {
  const G = RIDE.gravity, fx = Math.sin(rd.heading || 0), fz = Math.cos(rd.heading || 0), v = rd.speed || 0; let slope = 0, n = 1, tLand = 0;
  if (!p.grounded && !rd.grind) {
    n = 0; const dy = Math.max(0, p.y - h(p.x, p.z)), vy = p.vy || 0, gf = G * (CTRL.fallMul || 1);
    if (vy > 0) { const up = vy / G, top = dy + vy * vy / (2 * G); tLand = up + Math.sqrt(2 * top / gf); } else tLand = (Math.sqrt(vy * vy + 2 * gf * dy) + vy) / gf;
  } else if (rd.grind) n = 1;
  else if (arc) { const c = clamp(arc.cos, 0, 1), into = fx * arc.ux + fz * arc.uz; slope = Math.acos(c) * clamp(into * 1.5, -1, 1); n = c + v * v * into * into / (arc.R * G); }       // on the arc: the weight's share on the wall plus what holds the card to the curve
  else { const e = 0.7, h0 = h(p.x, p.z), ha = h(p.x + fx * e, p.z + fz * e), hb = h(p.x - fx * e, p.z - fz * e), s = (ha - hb) / (2 * e), k = (ha + hb - 2 * h0) / (e * e);
    if (Math.abs(s) < 3 && Math.abs(ha - h0) < 1.2 && Math.abs(hb - h0) < 1.2) { slope = Math.atan(s); const c = Math.cos(slope); n = c + v * v * k * c * c * c / G; } }       // (a step or a wall's foot is not a slope)
  const k = Math.min(1, dt / 0.08), raw = clamp(n - 1, -1, 1); mem.press = mem.press === undefined ? raw : mem.press + (raw - mem.press) * k;
  const sp = rd.spin || 0, spinRate = mem.spin === undefined || dt <= 0 ? 0 : (sp - mem.spin) / dt; mem.spin = sp;
  return { press: clamp(mem.press, -1, 1), slope, spinRate: Math.abs(spinRate) < 60 ? spinRate : 0, tLand };       // (the spin is set back to 0 on a landing: that jump is not a turn)
}
