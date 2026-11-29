// Park rooms check: how many parks a seed lays near the start, what they are, and a cross-section of the first bowl. node tools/parkcheck.mjs [seed]
import { makeWorld, Q } from '../src/gen/world/world.js';
const seed = +(process.argv[2] || 3), t0 = Date.now(), W = makeWorld(seed, 0, {}), P0 = W.parks;
console.log('world made in', Date.now() - t0, 'ms; spawn', W.spawn, 'kill bowl', W.killBowl && [W.killBowl.x, W.killBowl.z], 'forced', P0.forced.map(p => [p.x, p.z, p.kind, p.tier, +p.R0.toFixed(1), +p.D.toFixed(1)]));
let n = 0, cells = 0, types = {}; const rooms = [];
for (let j = -12; j < 12; j++) for (let i = -12; i < 12; i++) { cells++; const t = P0.typeOf(i, j); if (t) types[t] = (types[t] || 0) + 1; const P = P0.roomOf(i, j); if (P) { n++; rooms.push(P); } }
console.log('cells', cells, 'cards', types, 'bowl rooms laid', n);
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); const near = rooms.map(p => ({ id: p.id, kind: p.kind, tier: p.tier, R0: +p.R0.toFixed(1), D: +p.D.toFixed(1), fromStart: Math.round(d(p, W.spawn)) })).sort((a, b) => a.fromStart - b.fromStart).slice(0, 8); console.log(near);
const P = P0.forced[0] || rooms.sort((a, b) => d(a, W.spawn) - d(b, W.spawn))[0];
if (P) { let row = ''; for (let u = -P.R; u <= P.R; u += 2) row += (W.baseH(P.x + P.c * u, P.z + P.s * u) - P.hc).toFixed(1) + ' '; console.log('section through', P.id, P.kind, 'R0', P.R0.toFixed(1), 'D', P.D.toFixed(1), 'w', P.w.toFixed(1)); console.log(row); const pc = P0.pieces(P); console.log('coping', pc.coping.length, 'vert lines', pc.quarters.length, 'doors', pc.doors.length); const D = W.dressCell(Math.floor(P.x / Q), Math.floor(P.z / Q)); console.log('cell dress coping', D.coping.length, 'pquarters', D.pquarters.length, 'rooms', D.parkRooms.length); }
