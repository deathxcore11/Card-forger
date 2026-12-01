// The streamed world's per-tick upkeep: load the 64 m terrain chunks round the duelist (nearest first, one a tick), make the solid props of the near cells, and hand the sim the things each 256 m cell holds
// (a pocket to do, vases, a boss ring) the first time the duelist comes within about 420 m of it. Nothing here changes the answer to a question: heights and props are the same whether or not they were loaded early.
import { heightAt, streamTo } from './terrain.js';
import { cos, sin } from './dmath.js';
import { placeObject } from './world.js';
import { E_VASE_HP } from './streamcfg.js';

const Q = 256, REACH = 420;
// kinds the sim has only one of: a second one of those becomes a stone, so a pocket is never empty
export function streamWorld(g, max) {
  const m = g.map; if (!m || !m.big || !g.world) return;
  const p = g.p; streamTo(p.x, p.z, max === undefined ? 1 : max, 6);
  prefetch(g, m, p);
  if (g.colliders && g.colliders.ensure) g.colliders.ensure(p.x - 120, p.z - 120, p.x + 120, p.z + 120);
  const qx = Math.floor(p.x / Q), qz = Math.floor(p.z / Q); if (g._sq === qx * 100000 + qz && !g._sqForce) return; g._sq = qx * 100000 + qz; g._sqForce = false;
  if (!g.streamed) g.streamed = new Set();
  const r = Math.ceil(REACH / Q);
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const cx = qx + i, cz = qz + j, key = (cx + 128) * 512 + (cz + 128); if (g.streamed.has(key)) continue;
    const C = m.cell(cx, cz), x0 = cx * Q, z0 = cz * Q; if (Math.max(0, Math.abs(p.x - x0 - Q / 2) - Q / 2) ** 2 + Math.max(0, Math.abs(p.z - z0 - Q / 2) - Q / 2) ** 2 > REACH * REACH) continue;
    g.streamed.add(key); placeCell(g, m, C);
  }
}
// build the cells ahead before they are needed (a cell's dressing costs about 5 ms): one cell every fourth tick, the nearest first along the rider's heading up to 640 m ahead, plus the ring round the duelist.
// The colliders and the pockets then find them cached, so crossing a cell boundary at speed costs nothing. (Caches only: it never changes what a cell holds.)
function prefetch(g, m, p) {
  if (!m.dressCell || ((g.tickN | 0) & 3)) return; const done = g._pre || (g._pre = new Set()), v = Math.sqrt(p.vx * p.vx + p.vz * p.vz), ux = v > 1 ? p.vx / v : 0, uz = v > 1 ? p.vz / v : 0;
  let best = null, bs = 1e9;
  for (let s = 0; s <= 640; s += 64) for (const side of [0, -96, 96]) { const x = p.x + ux * s - uz * side, z = p.z + uz * s + ux * side, cx = Math.floor(x / Q), cz = Math.floor(z / Q), key = (cx + 128) * 512 + (cz + 128); if (done.has(key)) continue; const sc = s + Math.abs(side); if (sc < bs) { bs = sc; best = [cx, cz, key]; } if (v <= 1) break; }
  if (!best) { const qx = Math.floor(p.x / Q), qz = Math.floor(p.z / Q); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const cx = qx + i, cz = qz + j, key = (cx + 128) * 512 + (cz + 128); if (done.has(key)) continue; const sc = Math.abs(i) + Math.abs(j); if (sc < bs) { bs = sc; best = [cx, cz, key]; } } }       // the line ahead is ready: fill the ring round the duelist (a turn or a stop needs it)
  if (!best) return; done.add(best[2]); m.cell(best[0], best[1]); m.dressCell(best[0], best[1]);
}
// every placed thing stands on ground the rider can reach: a spot on top of a mesa or a structure (more than 1.2 m above the open ground there) moves out to the nearest open ground
export function reachable(m, x, z) { if (!m.viewFn || heightAt(x, z) - m.viewFn(x, z) < 1.2) return [x, z]; for (let r = 4; r <= 90; r += 4) for (let k = 0; k < 12; k++) { const a = k * 0.5236 + r, qx = x + cos(a) * r, qz = z + sin(a) * r; if (heightAt(qx, qz) < 50 && heightAt(qx, qz) - m.viewFn(qx, qz) < 0.4) return [qx, qz]; } return [x, z]; }
const put = (g, m, type, x, z, extra) => { [x, z] = reachable(m, x, z); const y = heightAt(x, z); if (y >= 50) return null; return placeObject(g, type, Object.assign({ x, y, z }, extra)); };
function placeCell(g, m, C) {
  const W = g.world;
  for (const b of C.blocks) if (!m.blocks.includes(b)) m.blocks.push(b);
  if (C.ring) { const y = heightAt(C.ring.x, C.ring.z); m.bossRings.push({ x: C.ring.x, z: C.ring.z, r: 14, y }); }
  for (const pk of C.pockets) {
    let kind = pk.type;
    if (kind === 'altar' && W.altar) kind = 'stone'; if (kind === 'broker' && (W.broker || (g.oaths && g.oaths.pauper))) kind = 'shrine';
    if (kind === 'vases') vases(g, pk); else put(g, m, kind, pk.x, pk.z, kind === 'cchest' ? { free: ((Math.floor(pk.x * 7 + pk.z * 13) % 10) + 10) % 10 < 7, mimic: !!(g.opts && g.opts.theme === 'desert') && ((Math.floor(pk.x * 7 + pk.z * 13) % 10) + 10) % 10 >= 7 && ((Math.floor(pk.x * 3 + pk.z * 5) % 3) + 3) % 3 === 0 } : kind === 'shrine' && pk.type !== 'shrine' ? { form: 'stand' } : undefined);       // a shrine standing in for a broker has no course: stand in it       // seven chests in ten are free, the rest cost coins
    m.encounters.push({ type: kind, x: pk.x, z: pk.z });
  }
  for (const e of C.extras) vases(g, e);
  if (m.dressCell) for (const e of m.dressCell(C.qx, C.qz).parkPots || []) vases(g, e);
  if (m.dressCell) for (const q of m.dressCell(C.qx, C.qz).rollLogs || []) (g.world.rollers || (g.world.rollers = [])).push({ x: q[0], y: q[1], z: q[2], ax: q[3], az: q[4], vx: 0, vz: 0, t: 0, spin: 0 });       // the park lines' logs: a slam near one sends it rolling       // the park lines' pots: ride through them for coins
}
function vases(g, v) {
  for (const [dx, dz, banded] of v.vases) { const x = v.x + dx, z = v.z + dz, y = heightAt(x, z); if (y >= 50) continue; g.world.vases.push({ x, y, z, alive: true, banded: !!banded, hp: E_VASE_HP }); }
}
