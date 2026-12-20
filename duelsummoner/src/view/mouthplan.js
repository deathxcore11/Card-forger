// The plan of the run's opening (LOAD-08, DUEL-26): which mouth, how its clock runs, where it stands and where the camera looks. Pure: no page, no THREE,
// so test/mouth-intro.test.js checks it in node. The drawing is src/view/mouthintro.js.
import { mouthCue } from '../data/mouthcues.js';

export const mouthId = (duelist, time) => 'mouth-' + duelist + '-' + String(time || 'evening').charAt(0);
export const seenKey = (map, time) => (map || 'ruins') + '|' + (time || 'evening');
export const RIDE_OUT = 7;       // metres from the hole to where the rider lands (the spawn)
const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export { sm as smooth };

// the timeline of one mouth, from its sound's hit times (src/data/mouthcues.js): the face rises to part, the lips open by open, the card gathers in the
// vortex from open - 0.2 and leaves on ride, landing on the spawn at land; the lips close from close and meet on shut, the face is gone at sunk; the camera
// falls in behind the rider from shut to sunk, which is the end
export function mouthTimeline(id) { const c = mouthCue(String(id || '').replace(/^mouth-/, '')); return Object.assign(c, { gather: c.open - 0.2, land: c.ride + 1.4, fall: c.shut + 0.5 * (c.sunk - c.shut), end: c.sunk + 0.45 }); }       /* the camera falls in only once the face is half down, and ends after it is gone: it never passes through the face (review desk item 5) */

// how the opening's own clock (c, seconds since it started) maps onto the mouth's timeline (t):
//  full: the whole mouth, as the sound times it (about 8.2 s); reduce (Reduce motion): the same, twice as fast, no shudder or shake;
//  cut (a map and time of day already seen): two seconds, the face up and open fast, the card out, then closed and gone as the camera falls in
export const CUT_LEN = 2;
export function playLength(mode, TL) { return mode === 'cut' ? CUT_LEN : mode === 'reduce' ? TL.end / 2 : TL.end; }
export function timeAt(c, mode, TL) {
  if (mode === 'reduce') return Math.min(TL.end, c * 2);
  if (mode !== 'cut') return Math.min(TL.end, c);
  const K = [[0, 0], [0.45, TL.open], [0.55, TL.ride - 0.3], [1.45, TL.land], [CUT_LEN, TL.end]];       // (c, t) keys, linear between
  for (let i = 1; i < K.length; i++) if (c <= K[i][0]) { const [c0, t0] = K[i - 1], [c1, t1] = K[i]; return t0 + (t1 - t0) * (c - c0) / (c1 - c0); }
  return TL.end;
}

// where the mouth stands: behind the spawn (opposite the opening view), or the nearest turn of that with clear, level ground to the spawn and room for the face.
// yaw: the view's yaw (it looks along -sin, -cos). free(x, z): open, level ground. Returns the mouth's spot and (dx, dz), the way out of it toward the spawn.
export function mouthSpot(sx, sz, yaw, free) {
  const back = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  const ok = a => { const ux = Math.sin(a), uz = Math.cos(a); for (let d = 1; d <= RIDE_OUT + 3; d += 1) if (!free(sx + ux * d, sz + uz * d)) return false; for (const s of [-2.8, 2.8]) if (!free(sx + ux * RIDE_OUT - uz * s, sz + uz * RIDE_OUT + ux * s)) return false; for (let d = 1; d <= 10; d += 3) if (!free(sx - ux * d, sz - uz * d)) return false; return true; };       // (and room in front for the camera)
  let a = back; for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, Math.PI]) if (ok(back + da)) { a = back + da; break; }
  const ux = Math.sin(a), uz = Math.cos(a); return { x: sx + ux * RIDE_OUT, z: sz + uz * RIDE_OUT, dx: -ux, dz: -uz };
}

// the rider in the mouth's own metres: z out of the hole toward the spawn (RIDE_OUT is the spawn), y above the ground; on: drawn
export function riderAt(t, TL) {
  const w = sm((t - TL.gather) / (TL.ride - TL.gather)), e = Math.max(0, Math.min(1, (t - TL.ride) / (TL.land - TL.ride))), out = 1 - Math.pow(1 - e, 2.2);
  return { z: -0.84 + w * 0.6 + out * (RIDE_OUT + 0.24), y: Math.sin(Math.PI * e) * 1.8, on: t > TL.gather, landed: t >= TL.land, speed: t > TL.ride && t < TL.land ? 9 : 0 };
}

// the intro camera in the mouth's frame, before it falls in: d metres out from the spawn (away from the mouth), h up, side to the right; look: 0 at the
// face, 1 at the rider (it stops halfway, so the face keeps its top in frame); lift: the once-only rise that shows the faces and the sky; fall: 0 the intro camera, 1 the run camera (smooth, so it ends exactly there)
export function camAt(t, TL, reduce) {
  const dolly = sm(t / TL.open), lift = reduce ? 0 : 1.7 * Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, (t - TL.part) / (TL.close + 0.4 - TL.part)))), 2);
  const o = sm((t - TL.gather) / (TL.land - TL.gather + 0.3));       // as the card rides out the camera swings out to the side and back: the rider crosses clear of the face, and the whole face stays in frame with headroom
  return { d: 8.6 - 2.55 * dolly + 0.68 * o, h: 1.32 + lift + 0.44 * o, side: 2.1 - 1.3 * dolly + 3.86 * o, lift, look: 0.43 * o, fall: sm((t - TL.fall) / (TL.end - TL.fall)) };
}

// the face's own movement: rise and sink (0 to 1 up), lips open (0 to 1), and its shudder in blocks: on the way up and down, a judder on each of the four
// knocks, still on the silent fifth. ground: the soft ground shake the camera feels (0 to 1). No shudder or shake under Reduce motion.
const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2), seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
export function faceAt(t, TL, reduce) {
  const rise = ease(seg(t, 0, TL.part)), open = ease(seg(t, TL.part, TL.open)) * (1 - ease(seg(t, TL.close, TL.shut))), sink = ease(seg(t, TL.shut, TL.sunk)), up = rise * (1 - sink);
  let shake = 0, drop = 0, ground = 0;
  if (!reduce) {
    const still = t >= TL.fifth && t < TL.fifth + 0.32, moving = t < TL.part || (t > TL.shut && t < TL.sunk);
    if (moving && !still) { shake = Math.sin(t * 34) * 0.24; ground = t < TL.part ? 0.6 : 0.4; }
    for (const k of TL.knocks || []) { const a = t - k; if (a >= 0 && a < 0.22) { shake += Math.sin(a * 47) * Math.exp(-a * 16) * 1.1; drop += Math.exp(-a * 22) * 1.2; ground += Math.exp(-a * 14); } }
  }
  return { rise, open, sink, up, shake, drop, ground: Math.min(1, ground) };
}
