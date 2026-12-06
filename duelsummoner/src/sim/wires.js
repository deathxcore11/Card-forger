// Rook's tripwires (the owner's yes, 5 Dec 6:51 PM ET; plan doc "Rook, the last Trap kit"). A landing leaves a tripwire where he touches down, laid across the line he
// rode; the first enemy across it is held (TRIPWIRE.hold s, longer with the Hold Sleeve) and the summon nearest it strikes it at once. The player never attacks:
// the wire only holds, the summon does the hitting. The wire is spent on its snap; at most TRIPWIRE.max are out, a new one taking the oldest's place.
// g.wires: [{ ax, az, bx, bz, x, y, z, t }] (the view draws them, src/view/wires.js). g.tf.tfSnaps counts the snaps (his board "Snap 300 enemies on your tripwires").
import { TRIPWIRE } from '../data/tomes.js';
import { holdK, tf } from './tomes.js';
import { strikeWith, nearMon } from './items3.js';
import { addFx } from './combat.js';
import { sin, cos } from './dmath.js';

export const isRook = g => !!(g.field && g.field.duelist === 'rook');
// a landing (the ride banked a combo): lay a wire across heading h, centred where the card touched down
export function layWire(g, h) {
  if (!isRook(g)) return null; const p = g.p, W = g.wires || (g.wires = []), half = TRIPWIRE.len / 2, ux = cos(h), uz = -sin(h);
  const w = { ax: p.x - ux * half, az: p.z - uz * half, bx: p.x + ux * half, bz: p.z + uz * half, x: p.x, y: p.y, z: p.z, t: 0 };
  W.push(w); while (W.length > TRIPWIRE.max) W.shift(); g.wiresLaid = (g.wiresLaid | 0) + 1; g.emit('wire', p.x, p.z, h); return w;
}
// the squared distance from (x, z) to wire w
function d2To(w, x, z) {
  const vx = w.bx - w.ax, vz = w.bz - w.az, L = vx * vx + vz * vz, u = L > 0 ? Math.max(0, Math.min(1, ((x - w.ax) * vx + (z - w.az) * vz) / L)) : 0, dx = w.ax + vx * u - x, dz = w.az + vz * u - z;
  return dx * dx + dz * dz;
}
// each tick: a wire snaps on the first enemy across it
export function wireTick(g, dt) {
  const W = g.wires; if (!W || !W.length) return; const e = g.en, S2 = TRIPWIRE.snap * TRIPWIRE.snap, R = TRIPWIRE.len / 2 + TRIPWIRE.snap;
  for (let k = W.length - 1; k >= 0; k--) {
    const w = W[k]; w.t += dt; let hit = -1;
    for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const cx = e.x[i] - w.x, cz = e.z[i] - w.z; if (cx * cx + cz * cz > R * R) continue; if (d2To(w, e.x[i], e.z[i]) <= S2) { hit = i; break; } }
    if (hit < 0) continue; W.splice(k, 1); snap(g, w, hit);
  }
}
function snap(g, w, i) {
  const e = g.en, x = e.x[i], z = e.z[i]; if (!e.ace[i]) { if (!(e.root[i] > 0)) tf(g, 'tfRoots'); e.root[i] = Math.max(e.root[i], TRIPWIRE.hold * holdK(g)); }       // an Ace shrugs the hold off; the strike still comes
  tf(g, 'tfSnaps'); addFx(g, { type: 'ring', owner: 2, x, y: e.y[i] + 0.2, z, r: 1.6, dur: 0.35, color: 0xffc04a }); g.emit('wiresnap', x, z, 0);
  const m = g.field && g.field.monsters ? nearMon(g, x, z) : null; if (m) strikeWith(g, m, [i]);
}
