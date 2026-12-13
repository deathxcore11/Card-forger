// Stepped land for a 3 by 3 map (Ashen Orchard, Randall 13 Dec: its own 3x3, "same way as the desert"). Each row of three squares is one level terrace; the 128 m band between two
// rows steps from one level to the next in terraces of `step` metres: flat treads with a steep riser between them (a drop going downhill, a wall coming up), and a ramp lane every
// `ramps` metres across the band (the slope runs the whole band, so a rider or a walker can always climb back). The squares' own ground is flat at their row's level.
// Plan coordinates: x east, z north (src/sim/squares.js). rows = [north, hub, south] levels over the plan's base (0 = the base level the world adds, 11 m).
// Pure numbers only (no Math.sqrt, no trig): the sim and the view read the same heights on every machine.
import { CELL, BAND, STEP } from '../../data/layoutDesert.js';

const sstep = (a, b, v) => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };
const HALF = CELL / 2;
// a row's level: 0 north, 1 hub row, 2 south (the slot's row is Math.floor(slot / 3))
export const rowLevel = (B, row) => B.rows[Math.max(0, Math.min(2, row))];
// the land's level at (x, z), metres over the plan's base
export function bandLevel(B, x, z) {
  const rows = B.rows, a = z >= 0 ? 1 : 2, top = z >= 0 ? 0 : 1;       // the band north of the hub row joins rows 1 and 0; the band south of it joins rows 2 and 1
  const lo = HALF, hi = STEP - HALF, d = z >= 0 ? z : -z;              // the band lies from 384 m to 512 m out from the hub row's middle
  if (d <= lo) return rows[1];
  if (d >= hi) return rows[z >= 0 ? 0 : 2];
  const u = z >= 0 ? (d - lo) / BAND : 1 - (d - lo) / BAND;           // 0 at the southern row's edge of this band, 1 at the northern row's edge
  const hS = rows[a], hN = rows[top], dh = hN - hS, n = Math.max(1, Math.round((dh < 0 ? -dh : dh) / (B.step || 5)));
  const w = (B.riser || 1.5) / (BAND / n), s = u * n; let k = 0;       // n risers, one in the middle of each n-th of the band, each `riser` metres wide
  for (let i = 1; i <= n; i++) k += sstep(i - 0.5 - w / 2, i - 0.5 + w / 2, s);
  const stepped = hS + dh * (k / n);
  if (!B.ramps) return stepped;
  const R = B.ramps, q = x / R, c = (q >= 0 ? Math.floor(q + 0.5) : -Math.floor(-q + 0.5)) * R, off = x - c, dl = off < 0 ? -off : off, hw = (B.rampW || 16) / 2;
  const m = 1 - sstep(hw, hw + 6, dl); if (m <= 0) return stepped;
  return stepped * (1 - m) + (hS + dh * sstep(0, 1, u)) * m;          // the ramp lane: one smooth slope over the whole band
}
