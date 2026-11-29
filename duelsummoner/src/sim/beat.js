// The beat clock (owner 29 Nov 2026: "The entire game is the music"; sound thread's rule set, 29 Nov). The sim never reads audio time. It keeps its own count of
// sixteenth notes, and the band's tempo and phase reach it as a tick input (a reserved code in the record's menu field, so tapes keep their format and replay
// bit for bit). The view sends one when a set starts, when the rate steps on a phrase line, on resume, and when the band drifts more than a few ms from the sim.
// With opts.beat on, summons still fire at their own rate (shots a second, so damage does not move with the music), but each shot waits for the next sixteenth.
export const TEMPO_FLAG = 0x40000000, BEAT = { bpm: 84, sub: 4 };       /* bpm: until the view sends the band's tempo (sims and bots); sub: grid steps a beat */
// bpm (effective, after the playback rate, in sim seconds) and phase (0..1 of a beat) to one int: flag | bpm*100 in 15 bits | phase in 14 bits
export const encodeTempo = (bpm, phase) => TEMPO_FLAG | ((Math.max(1, Math.min(32767, Math.round(bpm * 100))) & 0x7fff) << 14) | (Math.floor((phase - Math.floor(phase)) * 16384) & 0x3fff);
export const isTempo = code => (code & TEMPO_FLAG) !== 0;
export function beatOf(g) { return g.beat || (g.beat = { bpm: (g.opts && g.opts.bpm) || BEAT.bpm, pos: 0, steps: 0, n: 0 }); }
export function applyTempo(g, code) { const B = beatOf(g), bpm = ((code >>> 14) & 0x7fff) / 100, ph = (code & 0x3fff) / 16384, whole = Math.floor(B.pos / BEAT.sub);
  let pos = (whole + ph) * BEAT.sub; if (pos - B.pos > BEAT.sub / 2) pos -= BEAT.sub; else if (B.pos - pos > BEAT.sub / 2) pos += BEAT.sub;       /* the nearest beat with that phase: a re-anchor never jumps a whole beat */
  B.bpm = bpm; B.pos = Math.max(B.pos - 0.999, pos); }       /* never back more than one step, so a step is not counted twice */
// once a tick, before anything that fires: steps = grid steps crossed this tick (0 most ticks, 1 on a sixteenth)
export function beatTick(g, dt) { const B = beatOf(g), p0 = B.pos; B.pos += dt * B.bpm / 60 * BEAT.sub; B.steps = Math.floor(B.pos) - Math.floor(p0); if (B.steps < 0) B.steps = 0; B.n += B.steps; }
export const onGrid = g => !!(g.beat && g.beat.steps > 0);
