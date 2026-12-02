// The Fifth (park goals, 29 Nov 2026; doc "How riding works at speed in the parks"): every place has sets of five with one missing (the map's story: the fifth never came).
// Touch the four that stand, each within 6 s of the last, then land on the empty fifth spot: the fifth sounds, the place is done for the run and its small enemies are cleared.
// Data: the place spec's fives [{ what, missing, pts: [[u, y, v] x5] }] (Library duel-summoner/park-design). Pure sim: no view, no randomness.
import { placeSpec, toWorld } from '../gen/world/places.js';
import { damageEnemy } from './combat.js';
export const FIFTH = { touch: 4.5, land: 5.5, pts: 2500, keep: 6 };       /* keep: seconds a set stays lit after its last touch (one line, not one combo: landings bank the combo) */
const stOf = (g, P, k) => { const S = g.fifths || (g.fifths = new Map()), key = P.id + '#' + k; let s = S.get(key); if (!s) { s = { done: false, last: -1e9, mask: 0 }; S.set(key, s); } return s; };
function setsNear(g, x, z) { const PK = g.map && g.map.world && g.map.world.parks; if (!PK) return []; const out = [];
  for (const P of PK.near(x, z, 0)) { if (P.type !== 'place') continue; const sp = placeSpec(P.kind); if (!sp || !sp.fives) continue; sp.fives.forEach((F, k) => out.push({ P, F, k })); } return out; }
// each tick on the card: the standing ones touched within FIFTH.keep s of each other; landed: the card just touched down (the landing that can sound the fifth)
export function fifthTick(g, p, r, landed) {
  for (const { P, F, k } of setsNear(g, p.x, p.z)) { const s = stOf(g, P, k); if (s.done) continue;
    if (g.t - s.last > FIFTH.keep) s.mask = 0;
    let all = true; for (let i = 0; i < 5; i++) { if (i === F.missing) continue; const q = F.pts[i], w = toWorld(P, q[0], q[2]), dx = w[0] - p.x, dz = w[1] - p.z;
      if (!(s.mask & (1 << i)) && dx * dx + dz * dz < FIFTH.touch * FIFTH.touch) { s.mask |= 1 << i; s.last = g.t; if (s.mask === (1 << i)) { const m = toWorld(P, F.pts[F.missing][0], F.pts[F.missing][2]); g.emit('fivepass', m[0], m[1], F.missing); } }
      if (!(s.mask & (1 << i))) all = false; }
    if (!landed || !all) continue;
    const q = F.pts[F.missing], m = toWorld(P, q[0], q[2]), dx = m[0] - p.x, dz = m[1] - p.z; if (dx * dx + dz * dz > FIFTH.land * FIFTH.land) continue;
    s.done = true; g.fifthsDone = (g.fifthsDone || 0) + 1; g.emit('fifth', m[0], m[1], k); g.event('banner', 'The Fifth sounds: ' + (P.name || 'the place') + ' is clear');
    const e = g.en; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const ex = e.x[i] - P.x, ez = e.z[i] - P.z, u = ex * P.c + ez * P.s, v = -ex * P.s + ez * P.c; if (u > -P.A - 6 && u < P.A + 6 && v > -P.B - 6 && v < P.B + 6) { const s0 = g.nameSrc('the-fifth'); damageEnemy(g, i, 1e6, { noCrit: true }); g.curSrc = s0; } }
    return FIFTH.pts; }
  return 0;
}
