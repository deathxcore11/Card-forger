// The music in the picture, kept small (owner, 2 Dec): no world-wide beat or glow. What is left is
//  - the sky's light source (the sun disc, the great moon, the eclipse moon) swelling a little on the beat, by how full the Flow meter is and how fast the rider goes:
//    nothing at rest on an empty meter, at most SUN.max at full Flow and top speed. Reduce motion and Reduce flashing hold it still.
//  - the music muffled (a low-pass on the music bus, a little quieter) while a pick-3 offer or the pause screen is up, ramped in and out over MUFFLE.ramp seconds.
//  - offer cards bouncing gently on the beat (the UI kit's offer screens and the page's own offer screen).
// Pure numbers only: view/audio.js, view/engine.js and main.js do the work.

export const SUN = { max: 0.14, flowW: 0.6, speedW: 0.4, top: 26 };       // max: the swell at full (the disc's radius +14%, the halo and glow +28%); top: m/s that counts as full speed

const clamp01 = v => (v > 0 ? (v < 1 ? v : 1) : 0);
// how full the Flow meter is, 0..1: x1 is empty, x5 is full
export const flowFull = step => clamp01(((step || 1) - 1) / 4);
// the beat's shape for the sun: 1 on the beat, easing out and back in (no hard edge, never a flash)
export const sunEnvelope = ph => { const c = 0.5 + 0.5 * Math.cos(2 * Math.PI * (((ph % 1) + 1) % 1)); return c * c; };
// the swell now. ph: 0..1 through the beat; flow: 0..1; speed: m/s; calm: reduce motion or reduce flashing
export function sunPulse(ph, flow, speed, calm) {
  if (calm || !(ph >= 0 || ph < 0)) return 0;
  const k = SUN.flowW * clamp01(flow) + SUN.speedW * clamp01((speed || 0) / SUN.top);
  return SUN.max * k * sunEnvelope(ph);
}

// the muffle: where the music's low-pass sits and how loud the music is, open and muffled
export const MUFFLE = { open: 20000, shut: 650, gainOpen: 1, gainShut: 0.72, ramp: 0.3, q: 0.7 };
// the game's mode to the muffle: on under a pick-3 offer (level-up, chest, shrine) and the pause screen
export const muffleWanted = mode => mode === 'offer' || mode === 'pause';
export const muffleTarget = on => (on ? { freq: MUFFLE.shut, gain: MUFFLE.gainShut } : { freq: MUFFLE.open, gain: MUFFLE.gainOpen });
// the low-pass frequency t seconds into a ramp from one end to the other (exponential, as the audio graph ramps it); t >= ramp is the end
export function muffleFreqAt(from, to, t) { const u = clamp01(t / MUFFLE.ramp); return from * Math.pow(to / from, u); }

// a card's bounce on the beat: how far up (in the screen's own unit) at u = 0..1 through the bounce, a quick lift and a soft landing
export const BOUNCE = { lift: 1, ms: 380 };
export const bounceAt = u => { u = clamp01(u); return u < 0.3 ? Math.sin(u / 0.3 * Math.PI / 2) : Math.cos((u - 0.3) / 0.7 * Math.PI / 2) ** 2; };
// the bounce's length for a tempo: at most BOUNCE.ms, never longer than 70% of a beat
export const bounceMs = bpm => Math.min(BOUNCE.ms, 0.7 * 60000 / (bpm || 84));
