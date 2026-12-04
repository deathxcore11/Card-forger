// Status signatures (view only, no THREE, no sim reads): one shared look for each of the eight statuses, tinted by its element, drawn the way the delivery that carries it is shaped.
//   Burn (fire) scorch ring and rising embers, Chill (ice) frost ring and flecks, Charge (lightning) crackling zaps, Venom (poison) bubbles, Gust (wind) a turning blade,
//   Stagger (earth) cracks, Reveal (light) a sight ring with ticks, Curse (dark) a ring falling into a void.
// The look is one function per status; the delivery only decides WHERE it is drawn: a point (a lob, a drop, a mark, a totem), along a line (a bolt, a seeker, a charge), across a fan (a claw, a breath),
// round a ring (a nova). That is 8 looks and a handful of anchor layouts, not a look per attack. The bodies already carry their own status looks (src/view/status.js, fusionfx.js); this is the ground and delivery side.
import { Prims, COL } from './stopperlayers.js';

export const STATUS = { fire: 'burn', ice: 'chill', lightning: 'charge', poison: 'venom', wind: 'gust', earth: 'stagger', light: 'reveal', dark: 'curse' };
export const SHAPE = { bolt: 'line', seeker: 'line', dash: 'line', beam: 'line', wake: 'line', fan: 'fan', cone: 'fan', bite: 'fan', ring: 'ring', pulse: 'ring', lob: 'point', drop: 'point', mark: 'point', plant: 'point' };
export const MAX_ANCHORS = 5, SIG_AREAS_PER_ANCHOR = 3;
const cos = Math.cos, sin = Math.sin, TAU = Math.PI * 2;

// the anchors of a delivery of size r: out = flat [x, z, ux, uz, scale] x n; returns n. rec: { x, z, x2, z2, dx, dz, r, arc } (a sim effect record's fields, read only), f: 0..1 how far it has played
export function anchors(shape, rec, f, out) {
  const r = rec.r || 1; let n = 0; const put = (x, z, ux, uz, s) => { const o = n++ * 5; out[o] = x; out[o + 1] = z; out[o + 2] = ux; out[o + 3] = uz; out[o + 4] = s; };
  if (shape === 'line') { const dx = (rec.x2 - rec.x) || 0, dz = (rec.z2 - rec.z) || 0, l = Math.hypot(dx, dz) || 1; for (let i = 0; i < 4; i++) { const u = (i + 1) / 5; put(rec.x + dx * u, rec.z + dz * u, dx / l, dz / l, 0.55); } }
  else if (shape === 'fan') { const a0 = Math.atan2(rec.dz || 1, rec.dx || 0), half = Math.min(1.2, (rec.arc || 90) * Math.PI / 360); for (let i = 0; i < 3; i++) { const a = a0 + (i - 1) * half * 0.7; put(rec.x + cos(a) * r * 0.7, rec.z + sin(a) * r * 0.7, cos(a), sin(a), 0.6); } }
  else if (shape === 'ring') { const rr = r * (0.35 + 0.65 * f); for (let i = 0; i < MAX_ANCHORS; i++) { const a = i / MAX_ANCHORS * TAU; put(rec.x + cos(a) * rr, rec.z + sin(a) * rr, cos(a), sin(a), 0.6); } }
  else put(rec.x, rec.z, 0, 1, Math.min(1.6, 0.5 + r * 0.25));
  return n;
}

// one status look at one anchor: s the radius in metres, t seconds since it began, a strength 0..1, calm: nothing turns or steps. At most SIG_AREAS_PER_ANCHOR areas.
export function emitSig(P, el, x, z, s, t, a, calm) {
  const w = calm ? 0 : t;
  if (el === 'fire') { P.ring(x, z, s, a, 0); const u = (w * 1.4) % 1; P.disc(x + s * 0.3, z, s * 0.18 * (1 - u * 0.6), a, 0); P.disc(x - s * 0.25, z + s * 0.2, s * 0.14 * (1 - ((u + 0.5) % 1) * 0.6), a, 0); }
  else if (el === 'ice') { P.ring(x, z, s, a, 0); P.disc(x + s * 0.5, z + s * 0.3, s * 0.12, a, 0); P.disc(x - s * 0.55, z - s * 0.2, s * 0.1, a, 0); }
  else if (el === 'lightning') { const k = Math.floor(w * 8); for (let i = 0; i < 3; i++) P.fan(x, z, s * 1.3, a, 0, ((k * 5 + i * 7) % 13) / 13 * TAU, 2.2, false); }
  else if (el === 'poison') { P.ring(x, z, s * 0.8, a, 0); const u = (w * 0.9) % 1; P.disc(x + s * 0.2, z - s * 0.1, s * 0.22 * (0.3 + u * 0.7), a, 0); P.disc(x - s * 0.3, z + s * 0.2, s * 0.15 * (0.3 + ((u + 0.5) % 1) * 0.7), a, 0); }
  else if (el === 'wind') { P.fan(x, z, s, a, 0, w * 2.2, 22, true); P.fan(x, z, s, a, 0, w * 2.2 + Math.PI, 22, true); }
  else if (el === 'earth') { for (let i = 0; i < 3; i++) P.fan(x, z, s * 1.2, a, 0, i * 2.094 + 0.4, 3, false); }
  else if (el === 'light') { P.ring(x, z, s, a, 0); P.fan(x, z, s * 1.25, a, 0, 0.8, 2.5, false); P.fan(x, z, s * 1.25, a, 0, 0.8 + Math.PI, 2.5, false); }
  else if (el === 'dark') { const u = (w * 1.1) % 1; P.ring(x, z, Math.max(0.2, s * (1 - 0.8 * u)), a, 0); P.disc(x, z, s * 0.22, a, COL.body); }
}
export { Prims };
