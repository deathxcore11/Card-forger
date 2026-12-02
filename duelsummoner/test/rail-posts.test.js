// A rail's posts stand on what is drawn right under them, and a rail over a gap hovers (src/view/placeView.js hand, postFoot; Randall 2 Dec 2026, Test Drop on 1847e83: "make sure
// its not having legs like that when it should be hover in between gaps"). Before: every post went down to the rail's foot height, the path's base, so a rail on a raised deck grew
// legs down the deck's side to the low ground, and a rail drawn high over open ground stood on long legs. Now: a post goes down to the drawn surface under it, and where that is more than
// POST_DROP (2.4 m) under the rail's top, or there is nothing, no post.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark } from '../src/sim/parkformat.js';
import { makePlaceFrom, setPlace } from '../src/gen/world/places.js';
import * as PV from '../src/view/placeView.js';

let nid = 0;
const lot = ops => ({ id: 'lot', A: 50, B: 50, ops: [['flat', -50, -50, 50, 50, 0, 8], ...ops], gates: [{ side: '-v', u: 0, v: -50, w: 16 }] });
const rail = (pts, y0) => ['sweep', pts, 0, y0 || 0, 0.9, 0, null, undefined, 'inner', { profile: 'rail' }];
const placeOf = rec => { const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(B.faults.filter(f => f.level === 'error'))); const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_rp' + (nid++) }), { asDesigned: true }); setPlace(P, 0, 0, 0, 0); return P; };
// the posts as drawn: upright quads 0.14 m wide; each post's foot (its lowest y + the 0.35 m it is sunk) by its spot
function posts(P) { const q = []; PV.buildPlaceMesh(P, new Proxy({ plain: false, quad: (a, b, c, d, n) => { if (n[1] === 0) q.push([a, b, c, d]); } }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }));
  const at = new Map(); for (const Q of q) { const xs = Q.map(p => p[0]), zs = Q.map(p => p[2]), ys = Q.map(p => p[1]), w = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    if (Math.abs(w - 0.14) > 0.01 || Math.max(...ys) - Math.min(...ys) < 0.3) continue; const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cz = (Math.max(...zs) + Math.min(...zs)) / 2;
    const k = Math.round(cx * 2) / 2 + ',' + Math.round(cz * 2) / 2, y = Math.min(...ys) + 0.35; if (!at.has(k) || y < at.get(k).foot) at.set(k, { x: cx, z: cz, foot: y }); }
  return [...at.values()]; }

test('a rail on the ground keeps its posts, on the ground', () => {
  const ps = posts(placeOf(lot([rail([[-20, 0], [20, 0]])])));
  assert.ok(ps.length >= 5, ps.length + ' posts'); for (const p of ps) assert.ok(Math.abs(p.foot) < 0.05, 'on the ground: ' + p.foot.toFixed(2));
});

test('a rail along a raised deck stands on the deck, never down its side (the 2 Dec shot)', () => {
  // a deck 2 m up, u -10..10, v 0..10; a rail along its edge, 0.9 m over it, laid with its foot at the ground as the path tool does
  const ps = posts(placeOf(lot([['flat', -10, 0, 10, 10, 2, 1], rail([[-9, 0.05, 2.9], [9, 0.05, 2.9]])])));
  assert.ok(ps.length >= 4, ps.length + ' posts'); for (const p of ps) assert.ok(Math.abs(p.foot - 2) < 0.05, 'on the deck at 2 m, not the ground: ' + p.foot.toFixed(2) + ' at ' + p.x.toFixed(1));
});

test('a rail across a gap hovers: posts only where the surface is within reach', () => {
  // two decks 2 m up with a 12 m gap between (u -4..8); the rail runs from one across to the other, 0.9 m over them
  const ps = posts(placeOf(lot([['flat', -20, -5, -4, 5, 2, 1], ['flat', 8, -5, 24, 5, 2, 1], rail([[-18, 0, 2.9], [22, 0, 2.9]])])));
  assert.ok(ps.some(p => p.x < -4) && ps.some(p => p.x > 8), 'posts on both decks');
  for (const p of ps) { assert.ok(p.x < -3.8 || p.x > 7.8, 'no post in the gap: one at u ' + p.x.toFixed(2)); assert.ok(Math.abs(p.foot - 2) < 0.05, 'each on its deck'); }
  // a rail 4 m over open ground: no legs at all
  assert.equal(posts(placeOf(lot([rail([[-20, 20, 4], [20, 20, 4]])]))).length, 0, 'a rail 4 m up hovers');
  assert.ok(PV.POST_DROP > 2.3 && PV.POST_DROP < 2.5);
});
