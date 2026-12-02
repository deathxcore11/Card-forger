// The path pieces (src/gen/world/places.js sweepBuild, src/sim/parkformat.js; the level builder's smart sweeps, 2 Dec 2026): every piece drawn along a path of points is a profile of the one sweep op,
// ['sweep', pts, closed, y0, H, R, lip, deck, side, { profile }], so it shares the sweep's path, weld and corner rule.
// 1. The validator: the profile and its keys checked, what is refused (an open funbox, a closed flight of stairs) and what is said (a corner rounded more, a short span, a short rail, a steep flight).
// 2. The shapes: heights along and across each path (a bank high to low, a kicker's launch lip, a ledge's and a wall's band, the stairs' steps, the funbox's deck), the grind lines and the weld.
// 3. The ride, in a running game: up a path bank onto its deck, off a path kicker into the air, grinding a path rail and a path ledge round their bends, a wall ride on a path wall, down a flight of
//    path stairs and its handrail, over a path funbox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark, validatePark, parkOps } from '../src/sim/parkformat.js';
import { makePlaceFrom, evalLocal, MODE_SIM, MODE_VIEW, MODE_BASE, PART_T, placePieces, sweepNear, setPlace, placeSizes } from '../src/gen/world/places.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { mk, run, I } from './ride-rig.mjs';

const errs = f => f.filter(x => x.level === 'error'), DT = 1 / 60;
const lot = (ops, extra) => Object.assign({ id: 'lot', A: 50, B: 50, ops: [['flat', -50, -50, 50, 50, 0, 8], ...ops], gates: [{ side: '-v', u: 0, v: -50, w: 16 }] }, extra || {});
const path = (pts, H, o, more) => ['sweep', pts, (more && more.closed) || 0, 0, H, 0, null, more && more.deck !== undefined ? more.deck : undefined, (more && more.side) || 'inner', o];
let nid = 0;
const placeOf = rec => { const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(errs(B.faults))); const P = makePlaceFrom(Object.assign({}, B.spec, { id: '_pp' + (nid++) }), { asDesigned: true }); setPlace(P, 0, 0, 0, 0); return { P, B, sw: P.parts.find(p => p.t === PART_T.sweep) }; };
const H = (P, u, v, m) => evalLocal(P, u, v, m === undefined ? MODE_SIM : m).h;
// grind pieces of one kind lead one into the next (an end within 0.25 m at its height, bending under 50 degrees): the number of pieces on the one line from the first
const oneLine = (rails) => { let cur = 0, n = 1; for (;;) { const a = rails[cur], nx = rails.findIndex((q, j) => j !== cur && Math.hypot(q.a[0] - a.b[0], q.a[2] - a.b[2]) < 0.25 && Math.abs(q.a[1] - a.b[1]) < 0.3); if (nx < 0 || nx === 0) return { n, back: nx === 0 };
  const L = Math.hypot(a.b[0] - a.a[0], a.b[2] - a.a[2]), b = rails[nx], Lb = Math.hypot(b.b[0] - b.a[0], b.b[2] - b.a[2]); assert.ok(((a.b[0] - a.a[0]) * (b.b[0] - b.a[0]) + (a.b[2] - a.a[2]) * (b.b[2] - b.a[2])) / L / Lb > 0.64, 'the line bends gently'); cur = nx; n++; if (n > rails.length) return { n, back: false }; } };

test('the op list and the validator: the profiles and their keys, what is refused and what is said', () => {
  const sw = parkOps().find(o => o.kind === 'sweep'), keys = sw.args.find(a => a.name === 'o').keys;
  for (const k of ['profile', 'run', 'ease', 'wide', 'rise', 'rails', 'cope']) assert.ok(keys[k], 'o.' + k + ' is listed');
  for (const p of ['quarter', 'kicker', 'bank', 'funbox', 'ledge', 'wall', 'stairs', 'rail']) assert.ok(keys.profile.includes(p), p);
  const good = lot([path([[-30, 0, 3.6], [-10, 8], [10, 8, 1.2]], 3.6, { profile: 'bank' }), path([[-30, -30], [-10, -26], [10, -30]], 2.4, { profile: 'kicker' }), path([[-40, 30], [-20, 36], [0, 30]], 0.9, { profile: 'ledge' }),
    path([[20, -40], [40, -30], [40, -10]], 4, { profile: 'wall', wide: 1.2 }), path([[20, 0], [30, 10], [30, 25]], 2.4, { profile: 'stairs', rails: [-2, 2] }), path([[10, 40], [25, 44], [40, 40]], 0.9, { profile: 'rail' }),
    path([[-45, -45], [-35, -45], [-35, -35], [-45, -35]], 1.5, { profile: 'funbox' }, { closed: 1 })]);
  const G = buildPark(good); assert.ok(G.ok, JSON.stringify(errs(G.faults)));
  assert.deepEqual(G.faults.filter(f => f.code === 'sweep'), [], 'nothing said of a good set: ' + JSON.stringify(G.faults.filter(f => f.code === 'sweep').map(f => f.text)));
  const bad = lot([path([[0, 0], [10, 0]], 2, { profile: 'halfpipe' }), path([[-20, -20], [0, -20], [0, 0]], 1.5, { profile: 'funbox' }), path([[-20, 20], [0, 20], [0, 40], [-20, 40]], 2, { profile: 'stairs' }, { closed: 1 }),
    path([[0, 0], [10, 0]], 2, { profile: 'bank', run: 99 }), path([[0, 0], [10, 0]], 2, { profile: 'stairs', rise: 2 }), path([[0, 0], [10, 0]], 2, { profile: 'bank', ease: 5 }), path([[0, 0], [10, 0]], 2, { profile: 'stairs', rails: 'both' })]);
  const F = validatePark(bad), has = re => F.some(f => f.level === 'error' && re.test(f.text));
  for (const re of [/op 1 sweep: o.profile is "halfpipe"/, /op 2 sweep: a funbox is a closed outline: its ends are 28.28 m apart/, /op 3 sweep: stairs cannot be a closed loop/, /op 4 sweep: o.run 99 is not a length/, /op 5 sweep: o.rise 2/, /op 6 sweep: o.ease/, /op 7 sweep: o.rails is not a list/])
    assert.ok(has(re), re + ' in ' + JSON.stringify(F.map(f => f.text)));
  const said = validatePark(lot([path([[-30, 0], [0, 0, 0.9, 0], [0, 20]], 0.9, { profile: 'ledge', wide: 2 }), path([[-30, -10], [-29.7, -10], [-28, -12]], 0.9, { profile: 'rail' }), path([[10, 0], [12, 0]], 0.9, { profile: 'rail' }),
    path([[20, -40], [20, -38]], 3, { profile: 'stairs' }), path([[-30, 30], [0, 30]], 2, { profile: 'ledge' }), path([[-30, -30], [0, -30]], 2, { profile: 'bank' }, { side: 'left' }), path([[20, 30], [40, 30]], 2.4, { profile: 'bank', wall: true }), path([[20, 20], [40, 20]], 2.4, { profile: 'bank' }).map((x, j) => (j === 5 ? 6 : x))]));
  const w = re => said.some(f => f.level === 'warn' && re.test(f.text));
  for (const re of [/op 1 sweep: corner at point 1: radius 0 m raised to 1.25 m \(half its width 1 m and 0.25 m\), so its inside edge has no crease/, /op 2 sweep: points 0 and 1 are 0.3 m apart: a span under 0.5 m/, /op 3 sweep: the path is 2 m long: too short for a rail/,
    /op 4 sweep: stairs .*steeper than 40 degrees|op 4 sweep: stairs 10 steps over 2 m/, /op 5 sweep: a ledge over 1.4 m high is a block/, /op 7 sweep: o.wall is for a quarter/, /op 8 sweep: R is for a quarter or a kicker/])
    assert.ok(w(re), re + ' in ' + JSON.stringify(said.map(f => f.text)));
  assert.deepEqual(errs(said), [], 'all warnings, the park still rides');
  const tight = validatePark(lot([path([[-30, 0], [-20, 0], [-20, 0.8], [-10, 0.8]], 0.9, { profile: 'wall', wide: 3 })]));
  assert.ok(tight.some(f => f.code === 'sweep' && /too short for a .* corner; rounded to .* under half its width 1.5 m: its inside edge creases/.test(f.text)), 'a too-tight corner on a wall: ' + JSON.stringify(tight.map(f => f.text)));
});

test('the shapes: a bank high to low with its deck, a kicker\'s launch lip, a ledge and a wall band, the stairs\' steps and handrails, a rail, a funbox; the quarter high to low', () => {
  // a straight bank along u, its crest on v = 0, facing south (right of a path drawn east): 3.6 m at its west end, 1.2 m at its east end, a 3 m deck behind
  const { P: B } = placeOf(lot([path([[-30, 0, 3.6], [30, 0, 1.2]], 2, { profile: 'bank', ease: 0 }, { side: 'right', deck: 3 })]));
  for (const [u, Hh] of [[-30, 3.6], [0, 2.4], [30, 1.2]]) { const run = 2.2 * Hh + 0.7; assert.ok(Math.abs(H(B, u === -30 ? -29.9 : u === 30 ? 29.9 : u, 0.05) - Hh) < 0.06, 'the crest at ' + u + ': ' + H(B, u, 0.05));
    if (u === 0) { assert.ok(Math.abs(H(B, 0, -run / 2) - Hh / 2) < 0.05, 'half way down the slope, half the height'); assert.ok(H(B, 0, -run - 0.1) < 1e-6, 'the floor past its foot'); assert.ok(Math.abs(H(B, 0, 2.5) - Hh) < 0.02, 'the deck behind it'); assert.ok(H(B, 0, 3.4) < 1e-6, 'past the deck: the floor'); } }
  // a kicker: one arc to its lip; the slope at the lip is the 32 degree launch angle; nothing behind it
  const { P: K } = placeOf(lot([path([[-20, 4], [20, 4]], 2.4, { profile: 'kicker' }, { side: 'right' })]));
  { const e = 0.05, top = H(K, 0, 4 - 0.02), sl = (H(K, 0, 4 - 0.02) - H(K, 0, 4 - 0.02 - e)) / e; assert.ok(Math.abs(top - 2.4) < 0.02, 'the lip at 2.4 m'); assert.ok(Math.abs(Math.atan(sl) * 57.3 - 32) < 2.5, 'the lip at 32 degrees: ' + (Math.atan(sl) * 57.3).toFixed(1)); assert.ok(H(K, 0, 4.3) < 1e-6, 'a sheer drop behind the lip'); assert.ok(H(K, 0, 4 - 8) < 0.02, 'its foot 7.7 m out'); }
  assert.equal(placePieces(K).quarters.filter(q => q[6] === 'park').length, 0, 'no vert lines: a kicker is ground to ride, not a bowl wall');
  // a ledge round a bend: its top 0.9 m across its width, the floor past it, one grind line down the middle round the bend
  const { P: L } = placeOf(lot([path([[-30, 0], [0, 0], [0, 30]], 0.9, { profile: 'ledge', wide: 1.2 })]));
  assert.ok(Math.abs(H(L, -15, 0.55) - 0.9) < 1e-9 && Math.abs(H(L, -15, -0.55) - 0.9) < 1e-9 && H(L, -15, 0.7) === 0, 'a 1.2 m band at 0.9 m'); assert.equal(H(L, -15, 0, MODE_BASE), 0, 'not in the smooth far ground (as a ledge)');
  const lr = L.rails.filter(r => r.type === 'ledge'); assert.ok(lr.length > 20); assert.ok(lr.every(r => Math.abs(r.a[1] - 0.9) < 1e-9), 'the grind line on its top'); assert.deepEqual(oneLine(lr), { n: lr.length, back: false }, 'one grind line round the bend');
  assert.ok(L.mesh.filter(m => m.k === 'edge').length === lr.length, 'a gold edge on every piece');
  // a wall: solid to the sim, drawn by the columns, 4 m high; nothing to grind
  const { P: W } = placeOf(lot([path([[-20, 10], [0, 16], [20, 10]], 4, { profile: 'wall' })]));
  assert.equal(H(W, 0, 15.8), 4); assert.equal(H(W, 0, 15.8, MODE_VIEW), 4); assert.equal(H(W, 0, 17), 0); assert.equal(W.rails.length, 0);
  // stairs: up a curved path from the floor to 2.4 m: ridden as a ramp, drawn as 8 steps of 0.3 m; a handrail each side 0.9 m over the nosings
  const { P: S, sw } = placeOf(lot([path([[-20, -20], [-20, 0], [0, 10]], 2.4, { profile: 'stairs', rails: [-2.5, 2.5] })]));
  assert.equal(sw.sw.steps, 8); const lv = new Set(); let last = -1;
  for (let v = -20; v <= -2; v += 0.25) { const s = H(S, -20, v), q = H(S, -20, v, MODE_VIEW); assert.ok(q >= s - 1e-9 && q - s < 0.3 + 1e-9, 'a step over the ramp line'); assert.ok(s >= last - 1e-9, 'climbing'); last = s; lv.add(q.toFixed(2)); }
  assert.ok([...lv].every(x => Math.abs(+x / 0.3 - Math.round(+x / 0.3)) < 1e-6), 'whole steps: ' + [...lv]); assert.ok(Math.abs(H(S, -0.2, 10) - 2.4) < 0.05, 'the top at 2.4 m'); assert.equal(H(S, -20, -20.5), 0, 'the floor before the first step');
  const hr = S.rails.filter(r => r.type === 'rail'); assert.equal(oneLine(hr.slice(0, hr.length / 2)).n, hr.length / 2, 'each handrail one line'); for (const r of hr) { const q = sweepNear(sw.sw, r.a[0], r.a[2]); assert.ok(q && Math.abs(Math.abs(q.d) - 2.5) < 0.05, 'the rail 2.5 m across'); }
  { const r = hr[3]; assert.ok(Math.abs(r.a[1] - H(S, r.a[0], r.a[2]) - 0.9) < 0.08, 'the rail 0.9 m over the ramp line'); }
  // a rail: 0.9 m over the floor along a curve, posts every ~2.4 m, no ground
  const { P: R } = placeOf(lot([path([[-20, 0], [0, 6], [20, 0]], 0.9, { profile: 'rail' })])), rr = R.rails.filter(r => r.type === 'rail');
  assert.ok(rr.every(r => Math.abs(r.a[1] - 0.9) < 1e-9)); assert.deepEqual(oneLine(rr), { n: rr.length, back: false }); assert.equal(H(R, 0, 6), 0, 'a rail adds no ground');
  const hands = R.mesh.filter(m => m.k === 'hand'), posts = hands.reduce((n, m) => n + (m.post & 1 ? 1 : 0) + (m.post & 2 ? 1 : 0), 0); assert.equal(hands.length, rr.length); assert.ok(posts >= 10 && posts <= 22, posts + ' posts on ' + rr.length + ' pieces');
  // a funbox: a closed outline 20 m square, a level deck inside at 1.5 m, banks down its outside, a weld where an open outline's ends meet within 2 m
  const fb = placeOf(lot([path([[-10, -10], [10, -10], [10, 10], [-10, 10], [-9, -9]], 1.5, { profile: 'funbox' })]));
  assert.ok(fb.sw.sw.closed && fb.B.faults.some(f => /welded into one point/.test(f.text)), 'welded shut');
  for (const [u, v] of [[0, 0], [5, 5], [-8, 8], [9.5, 0]]) assert.equal(H(fb.P, u, v), 1.5, 'the deck at [' + u + ', ' + v + ']');
  assert.ok(Math.abs(H(fb.P, 12, 0) - 0.75) < 0.01, 'half way down its bank, half its height (the eased slope is symmetric): ' + H(fb.P, 12, 0)); assert.equal(H(fb.P, 14.1, 0), 0, 'its foot 4 m out (2.2 H + 0.7)');
  assert.equal(H(fb.P, 0, 0, MODE_VIEW), 1.5, 'drawn as ridden');
  // the quarter high to low: the sweep's own per-point heights (unchanged)
  const { P: Q, sw: qs } = placeOf(lot([['sweep', [[-30, 0, 6], [30, 0, 2]], 0, 0, 4, 0, null, 3, 'right']]));
  assert.ok(qs.sw.varH); assert.ok(Math.abs(H(Q, -29.9, 0.1) - 6) < 0.05 && Math.abs(H(Q, 0, 0.1) - 4) < 0.05 && Math.abs(H(Q, 29.9, 0.1) - 2) < 0.05, 'high to low along the coping');
  // sizes: a path bank and stairs measured as the game's own
  const sz = placeSizes(B).concat(placeSizes(S)); assert.ok(sz.some(s => s.kind === 'bank' && s.path && s.H === 1.2) && sz.some(s => s.kind === 'stairs' && s.path && s.n === 8), JSON.stringify(sz));
});

// ---- the ride, in a running game (node)
function rideIn(ops) {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I); const res = loadParkInto(g, lot(ops, { marks: [{ k: 'start', u: 0, v: -45, face: 90 }] }), {}); assert.ok(res.ok, JSON.stringify(errs(res.faults)));
  const P = customPlace(g), S = P.parts.find(q => q.t === PART_T.sweep).sw, p = g.p, r = p.ride;
  const loc = () => { const dx = p.x - P.x, dz = p.z - P.z; return [dx * P.c + dz * P.s, -dx * P.s + dz * P.c]; };
  const head = face => { const du = Math.cos(face), dv = Math.sin(face); return Math.atan2(du * P.c - dv * P.s, du * P.s + dv * P.c); };
  const put = (u, v, face, speed, up, vy) => { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; streamTo(x, z, 8, 1); p.x = x; p.z = z; p.y = heightAt(x, z) + (up || 0); p.grounded = !up; p.vy = vy || 0; r.on = true; r.speed = speed; r.heading = head(face); r.bailT = 0; if (up) { r.airT = 0.3; r.lastLandVy = 0; } };
  const go = (n, cmd, each) => { const out = { bails: [], tricks: [], air: 0, maxAir: 0, top: -99 }; let t = 0;
    for (let k = 0; k < n; k++) { g.step(DT, cmd ? cmd(k) : { f: 0, r: 0, yaw: r.heading + Math.PI }); g.drainEvents((ty, a, b, c, dd) => { if (ty === 'bailed') out.bails.push(dd); if (ty === 'trick') out.tricks.push(dd); });
      const y = p.y - P.hc; if (y > out.top) out.top = y; if (!p.grounded) { t += DT; out.maxAir = Math.max(out.maxAir, t); } else t = 0; if (each) each(k, y); }
    return out; };
  return { g, P, S, p, r, loc, put, go };
}

test('the ride: up a curved path bank onto its deck (at most a small pop off its rounded crest), and off a path kicker into the air, landing clean', () => {
  { const R = rideIn([path([[-20, 10], [0, 14], [20, 10]], 2.4, { profile: 'bank' }, { side: 'right', deck: 6 })]); R.put(0, -2, Math.PI / 2, 11);
    let onDeck = 0; const o = R.go(60 * 1.6, null, () => { const [u, v] = R.loc(); if (v > 14.5 && v < 20 && R.p.grounded && Math.abs(R.p.y - R.P.hc - 2.4) < 0.05) onDeck++; });
    assert.deepEqual(o.bails, []); assert.ok(onDeck >= 3, 'rode up onto the deck at 2.4 m (' + onDeck + ' ticks there; top ' + o.top.toFixed(2) + ')'); assert.ok(o.maxAir < 0.5 && o.top < 2.4 + 0.5, 'at most a small pop off its rounded crest at 14 m/s, landing on the deck: ' + o.maxAir.toFixed(2) + ' s, ' + o.top.toFixed(2) + ' m'); }
  { const R = rideIn([path([[-15, 0], [0, 3], [15, 0]], 2.4, { profile: 'kicker' }, { side: 'right' })]); R.put(0, -16, Math.PI / 2, 14);
    let lipY = 0, landV = 0, flew = false; const o = R.go(60 * 3, null, (k, y) => { const [u, v] = R.loc(); if (!R.p.grounded) flew = true; if (flew && R.p.grounded && !landV) landV = v; });
    assert.deepEqual(o.bails, [], 'landed clean'); assert.ok(o.maxAir > 0.7, 'off the lip into the air: ' + o.maxAir.toFixed(2) + ' s'); assert.ok(o.top > 2.4 + 1.0, 'over a metre above the lip: ' + o.top.toFixed(2)); assert.ok(landV > 8, 'landed well past the kicker (v ' + landV.toFixed(1) + ')');
    assert.ok(o.tricks.includes('Kicker'), 'it counts as a kicker: ' + o.tricks); }
});

test('the ride: grinding a curved path rail and a curved path ledge round their bends', () => {
  for (const [pro, Hh, type] of [['rail', 0.9, 'rail'], ['ledge', 0.6, 'ledge']]) {
    const R = rideIn([path([[-25, 0], [-5, 8], [5, 8], [25, 0]], Hh, { profile: pro })]), c = R.S.cope[2], cu = (c.a[0] + c.b[0]) / 2, cv = (c.a[2] + c.b[2]) / 2;
    R.put(cu, cv, Math.atan2(c.b[2] - c.a[2], c.b[0] - c.a[0]), 10, 1, -1); R.p.y = R.P.hc + c.a[1] + 0.6;
    let grind = 0; const pieces = new Set(); const o = R.go(60 * 3, k => ({ f: 0, r: 0, yaw: R.r.heading + Math.PI, grind: k < 20 }), () => { if (R.r.grind) { grind += DT; pieces.add(R.r.grind.s.slice(0, 6).join(',')); assert.equal(R.r.grind.s[6], type); } });
    assert.deepEqual(o.bails, []); assert.ok(grind > 1.5 && pieces.size >= 8, pro + ': ground ' + grind.toFixed(2) + ' s over ' + pieces.size + ' pieces, round both bends');
  }
});

test('the ride: a path wall rides as a wall (a wall ride along its curve in the air, a wallie off it head-on, never through it)', () => {
  const ops = [path([[-25, 10], [0, 16], [25, 10]], 4, { profile: 'wall', wide: 1 })];
  { const R = rideIn(ops); R.put(-4, 13.4, 0.5, 14, 2, 3); const o = R.go(60 * 1.5); assert.ok(o.tricks.includes('Wall Ride'), 'a wall ride: ' + o.tricks); assert.deepEqual(o.bails, []); }
  { const R = rideIn(ops); R.put(0, 6, Math.PI / 2, 12); let far = -99; const o = R.go(60 * 2, null, () => { far = Math.max(far, R.loc()[1]); }); assert.ok(far < 15.6, 'never through it (' + far.toFixed(2) + ')'); assert.ok(o.tricks.includes('Wallie'), 'popped back off it: ' + o.tricks); }
});

test('the ride: down a curved flight of path stairs with no bail, and its handrail grinds', () => {
  const ops = [path([[0, -30], [0, -10], [15, 5]], 2.4, { profile: 'stairs', wide: 6, rails: [2] })];
  { const R = rideIn(ops); R.put(14.5, 4.5, Math.atan2(-15, -15), 9); let low = 99; const o = R.go(60 * 3.5, k => ({ f: 0, r: 0, yaw: R.r.heading + Math.PI }), () => { const [u, v] = R.loc(); if (Math.abs(u) < 3) low = Math.min(low, v); });
    assert.deepEqual(o.bails, []); assert.ok(low < -12, 'rode down the flight and round its bend (' + low.toFixed(1) + ')'); }
  { const R = rideIn(ops), rl = R.P.rails.filter(q => q.type === 'rail'), c = rl[4], cu = (c.a[0] + c.b[0]) / 2, cv = (c.a[2] + c.b[2]) / 2;
    R.put(cu, cv, Math.atan2(c.b[2] - c.a[2], c.b[0] - c.a[0]), 9, 1, -1); R.p.y = R.P.hc + (c.a[1] + c.b[1]) / 2 + 0.6;
    let grind = 0; const o = R.go(60 * 2.5, k => ({ f: 0, r: 0, yaw: R.r.heading + Math.PI, grind: k < 20 }), () => { if (R.r.grind) grind += DT; }); assert.deepEqual(o.bails, []); assert.ok(grind > 1, 'ground the stair rail ' + grind.toFixed(2) + ' s'); }
});

test('the ride: over a path funbox, up its bank, across its deck and off the far side', () => {
  const R = rideIn([path([[-8, -6], [8, -6], [10, 6], [-10, 6]], 1.5, { profile: 'funbox' }, { closed: 1 })]); R.put(0, -18, Math.PI / 2, 13);
  let deck = 0, past = false; const o = R.go(60 * 3, null, () => { const [u, v] = R.loc(); if (Math.abs(v) < 4 && Math.abs(R.p.y - R.P.hc - 1.5) < 0.3) deck++; if (v > 14) past = true; });
  assert.deepEqual(o.bails, []); assert.ok(deck > 3, 'over the deck at 1.5 m (' + deck + ' ticks)'); assert.ok(past, 'off the far side');
});

// a bowl dug into the ground (Randall 2 Dec 2026, yes 5:05 PM ET: his drawn closed shape as a bowl): a closed quarter with o.dig, floor at y0 = -3, its deck the ground
test('a dug-in drawn bowl: the floor is the whole inside at its depth, the walls rise to the coping at ground level, and a rider drops in and rides across', () => {
  const pts = [[-15, -10], [15, -10], [15, 10], [-15, 10]], op = ['sweep', pts, 1, -3, 3, 0, null, 2, 'inner', { profile: 'quarter', r: 6, dig: true }];
  const { P, B } = placeOf(lot([op])); assert.deepEqual(errs(B.faults), []);
  for (const m of [MODE_SIM, MODE_VIEW]) { assert.equal(H(P, 0, 0, m), -3, 'the middle of the floor'); assert.equal(H(P, 8, 4, m), -3, 'the floor near a wall'); assert.ok(Math.abs(H(P, 15.5, 0, m)) < 1e-9, 'the deck at ground level'); assert.equal(H(P, 25, 0, m), 0, 'the ground outside'); }
  let last = -3; for (let u = 9; u <= 15; u += 0.25) { const h = H(P, u, 0); assert.ok(h >= last - 1e-9, 'the wall climbs to the coping'); last = h; }
  assert.ok(Math.abs(last) < 0.05, 'up to the ground at the coping: ' + last);
  // without dig the inside is the park's ground (the old shape: a ring of walls standing on the ground)
  const { P: Q } = placeOf(lot([['sweep', pts, 1, -3, 3, 0, null, 2, 'inner', { profile: 'quarter', r: 6 }]])); assert.equal(H(Q, 0, 0), 0);
  // ride: dropped in on the floor, the rider rolls across it at the depth and stays on
  const R = rideIn([op]); R.put(-6, 0, 0, 8); const o = R.go(60); const L = R.loc();
  assert.equal(o.bails.length, 0, 'no bail'); assert.ok(Math.abs(R.p.y - R.P.hc + 3) < 0.3 && L[0] > -6, 'rolling on the floor 3 m down: y ' + (R.p.y - R.P.hc).toFixed(2) + ' at u ' + L[0].toFixed(1));
});
