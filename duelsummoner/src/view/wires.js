// Rook's tripwires on the ground (src/sim/wires.js; the owner's yes, 5 Dec 6:51 PM ET): a thin copper-amber wire laid on the land in short pieces, each at the ground
// under it (so it never floats over a dune, as the Ember Wake is drawn), a warning lamp at each end that blinks on the beat, and a brighter pulse the moment it is laid.
// Amber, like his warning lamps (no red: red is for what hurts you). Drawn with the own-effects cards, so Effects opacity and Reduce motion treat it as his own.
export const WIRE_HEX = 0xffb84a, LAMP_HEX = 0xffd88a;
export function drawWires(own, g, ground, beat) {
  const W = g.wires; if (!W || !W.length) return 0; let n = 0; const b = typeof beat === 'number' ? beat : 0, blink = 0.55 + 0.45 * Math.max(0, Math.cos(b * Math.PI * 2));
  for (const w of W) {
    const vx = w.bx - w.ax, vz = w.bz - w.az, L = Math.sqrt(vx * vx + vz * vz) || 1, yaw = Math.atan2(vz, vx), pieces = Math.max(2, Math.min(8, Math.ceil(L / 1.5))), fresh = Math.max(0, 1 - w.t / 0.4);
    for (let q = 0; q < pieces; q++) { const u = (q + 0.5) / pieces, cx = w.ax + vx * u, cz = w.az + vz * u; own.card(cx, ground(cx, cz) + 0.07, cz, L / pieces / 2 * 1.06, 0.06 + 0.1 * fresh, WIRE_HEX, 0.8 + 0.2 * fresh, 1, yaw); n++; }
    for (const [x, z] of [[w.ax, w.az], [w.bx, w.bz]]) { own.area(x, ground(x, z) + 0.1, z, 0.35, LAMP_HEX, true, 0, 0, 0, blink); n++; }
  }
  return n;
}
