// UI-11 (11 Dec): entering a Place slides its name in for a moment (the view and the wording thread own the look and the words) and the sound thread chimes: one 'placeEnter' event, once per entry.
// The place the rider stands in is found four times a second; leaving it and coming back is a new entry, but never within 3 s of the last one (a rider on the edge does not flicker).
import { toLocal, PLACE_NAMES } from '../gen/world/places.js';
const EVERY = 0.25, GAP = 3;
export function placeTick(g, dt) {
  const W = g.map && g.map.world, PK = W && W.parks; if (!PK || !PK.inRect || g.over) return;
  const S = g.placeNm || (g.placeNm = { t: 0, in: null, at: -1e9 }); S.t -= dt; if (S.t > 0) return; S.t = EVERY; const p = g.p;
  let here = null; for (const P of PK.inRect(p.x - 1, p.z - 1, p.x + 1, p.z + 1)) { if (P.id === 'pstart' || !PLACE_NAMES[P.id]) continue; const [u, v] = toLocal(P, p.x, p.z); if (Math.abs(u) <= P.A && Math.abs(v) <= P.B) { here = P; break; } }
  const id = here ? here.id : null; if (id === S.in) return; S.in = id;
  if (id && g.t - S.at >= GAP) { S.at = g.t; g.emit('placeEnter', here.x, here.z, 0, PLACE_NAMES[id]); }
}
