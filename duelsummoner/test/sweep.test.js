// The sweep and the roller (src/gen/world/places.js, src/sim/parkformat.js; owner, 1 Dec 2026): a quarter pipe laid along a path of points, open or a closed loop, and a row of rounded humps.
// 1. The validator: the argument lists, what is refused, what is said as a warning (a weld, a corner rounded more, a corner too tight for its run).
// 2. The seam of a closed loop: heights continuous across it, the coping one unbroken grind line round the loop (no notch, no overlap).
// 3. A sharp corner never pinches: the fillet is raised to the run and more, so the wall has no crease and its foot is a curve (a corner forced too tight is flagged, and the crease is measured there).
// 4. The roller: one smooth wave per hump, the humps meeting with no seam.
// 5. The ride: a closed ring ridden wall to wall with the crouch held never leaves it; with o.wall an air out (at 26 m/s too) falls back inside, the coping still grinds; without it the air out lands on the deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPark, validatePark, parkOps, moveOp } from '../src/sim/parkformat.js';
import { makePlaceFrom, evalLocal, MODE_SIM, MODE_VIEW, PART_T, placePieces, placeSurface, sweepNear, LIP_C, LIP_S, setPlace } from '../src/gen/world/places.js';
import { loadParkInto, ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { mk, run, I } from './ride-rig.mjs';

const errs = f => f.filter(x => x.level === 'error'), DT = 1 / 60, LIP88 = [0.0349, 0.9994];
const lot = (ops, extra) => Object.assign({ id: 'lot', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8], ...ops], gates: [{ side: '-v', u: 0, v: -40, w: 16 }] }, extra || {});
const ringPts = (n, R0, hs) => { const out = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, p = [Math.round(R0 * Math.cos(a) * 100) / 100, Math.round(R0 * Math.sin(a) * 100) / 100]; if (hs) p.push(hs[i % hs.length]); out.push(p); } return out; };
const placeOf = (rec, id) => { const B = buildPark(rec); assert.ok(B.ok, JSON.stringify(errs(B.faults))); const P = makePlaceFrom(Object.assign({}, B.spec, { id }), { asDesigned: true }); setPlace(P, 0, 0, 0, 0); return { P, B, sw: P.parts.find(p => p.t === PART_T.sweep), ro: P.parts.find(p => p.t === PART_T.roller) }; };
const H = (P, u, v) => evalLocal(P, u, v, MODE_SIM).h;

test('the op list and the validator: the sweep and the roller, every argument checked', () => {
  const L = parkOps(), sw = L.find(o => o.kind === 'sweep'), ro = L.find(o => o.kind === 'roller');
  assert.deepEqual(sw.args.map(a => a.name), ['pts', 'closed', 'y0', 'H', 'R', 'lip', 'deck', 'side', 'o']);
  assert.deepEqual(ro.args.map(a => a.name), ['u', 'v', 'face', 'n', 'run', 'H', 'gap', 'wide', 'y0', 'o']);
  assert.deepEqual(sw.args.find(a => a.name === 'side').of, ['inner', 'outer', 'left', 'right']); assert.ok(sw.args.find(a => a.name === 'o').keys.wall);
  const good = lot([['sweep', ringPts(10, 24), 1, 0, 6, 0, LIP88, 3, 'inner', { wall: true, mat: 6 }], ['sweep', [{ u: -30, v: -30, h: 2 }, { u: -10, v: -30, h: 3.6, r: 4 }, { u: -10, v: -20 }], 0, 0, 3], ['roller', -30, 30, 0, 4, 8, 1.2, 0, 10, 0, { taper: 2 }]]);
  const B = buildPark(good); assert.ok(B.ok, JSON.stringify(errs(B.faults))); assert.deepEqual(B.spec.ops[2][1], [[-30, -30, 2], [-10, -30, 3.6, 4], [-10, -20]], 'points given as { u, v, h, r } are written as arrays');
  const bad = lot([['sweep', [], 0, 0, 3], ['sweep', [[0, 0], [1, 1]], 1, 0, 3], ['sweep', [[0, 0], [99, 0]], 0, 0, 3], ['sweep', [[0, 0], [10, 0, 40]], 0, 0, 3], ['sweep', [[0, 0], [10, 0]], 0, 0, 3, 0, null, 3, 'up'],
    ['sweep', [[0, 0], [10, 0]], 0, 0, 3, 0, null, 3, 'inner', { wall: 'high' }], ['sweep', [[0, 0], [10, 0], [3, 0], [3, 10]], 0, 0, 3], ['sweep', [[0, 0], [10, 0]], 0, 0, 3, 0.5], ['roller', 0, 0, 0, 0, 8, 1], ['roller', 0, 0, 'north', 3, 8, 1], ['roller', 0, 0, 0, 3, 8, 1, 0, 8, 0, { mat: 99 }]]);
  const F = validatePark(bad), has = (re) => F.some(f => f.level === 'error' && re.test(f.text));
  for (const re of [/op 1 sweep: pts is not a list/, /op 2 sweep: a closed loop needs 3 points/, /op 3 sweep: pts point 1 \[99, 0\] is outside/, /op 4 sweep: pts point 1: h 40/, /op 5 sweep: side is "up"/, /op 6 sweep: o.wall/, /op 7 sweep: the path doubles back on itself at point 1/, /op 8 sweep: R 0.5 is under 1/,
    /op 9 roller: n 0 is under 1/, /op 10 roller: face is not a number/, /op 11 roller: o.mat/]) assert.ok(has(re), re + ' in ' + JSON.stringify(F.map(f => f.text)));
  const weld = validatePark(lot([['sweep', [[-20, -20], [20, -20], [20, 20], [-20, 20], [-19, -19]], 0, 0, 3]]));       // open, its ends 1.4 m apart: welded into one point
  assert.deepEqual(errs(weld), []); assert.ok(weld.some(f => f.code === 'sweep' && /welded into one point: a closed loop/.test(f.text)), JSON.stringify(weld));
  const far = validatePark(lot([['sweep', [[-20, -20], [20, -20], [20, 20], [-20, 20], [-17, -20]], 0, 0, 3]])); assert.ok(!far.some(f => /welded/.test(f.text)), 'ends 3 m apart stay open');
  const crossed = validatePark(lot([['sweep', [[-20, 0], [20, 0]], 0, 0, 3, 0, null, 3, 'left'], ['quarter', -5, -2, 5, 6, 1, 1, 0, 3]])); assert.ok(errs(crossed).some(f => f.code === 'overlap' && /sweep/.test(f.text)), 'a quarter through a sweep\'s wall');
  const moved = moveOp(['sweep', [[0, 0, 3], { u: 1, v: 2 }], 0, 1, 3], 5, -5, 2); assert.deepEqual(moved, ['sweep', [[5, -5, 3], { u: 6, v: -3 }], 0, 3, 3], 'moveOp: the points move, a point\'s own height does not');
});

test('a closed loop welds shut: heights continuous across the seam (with heights changing round it), one coping grind line with no notch and no overlap', () => {
  const { P, sw } = placeOf(lot([['sweep', ringPts(9, 26, [3, 4.2, 5.4, 6, 4.8]), 1, 0, 6, 0, LIP88, 3, 'inner']]), '_seam'), S = sw.sw, f = S.prims[0], tu = f.k === 0 ? f.tu : 0, tv = f.k === 0 ? f.tv : 0;
  assert.equal(f.k, 0); assert.ok(S.closed && S.varH);
  const nu = -tv * S.fs, nv = tu * S.fs, o = f.a;       // across the seam (the start of the loop's first piece) at depths down the wall, and along the deck behind it
  for (const dd of [-1.5, 0.3, 1, 2, 3, 4, 5]) { const row = []; for (let k = -40; k <= 40; k++) { const t = k * 0.025; row.push(H(P, o.u + tu * t + nu * dd, o.v + tv * t + nv * dd)); }
    let worst = 0; for (let k = 1; k + 1 < row.length; k++) worst = Math.max(worst, Math.abs(row[k + 1] - 2 * row[k] + row[k - 1]));
    assert.ok(Math.abs(row[41] - row[39]) < 0.01, 'depth ' + dd + ': ' + row[39].toFixed(3) + ' to ' + row[41].toFixed(3) + ' across the seam'); assert.ok(worst < 0.002, 'depth ' + dd + ': no notch along the wall across the seam (' + worst.toExponential(2) + ')'); }
  // the coping: every piece starts where the last one ended, at its height, bending less than the grind's 50 degrees; the last ends on the first's start; together they are the loop's length once
  const cope = P.rails.filter(r => r.type === 'coping' && r.op === 1), n = cope.length; let len = 0;
  for (let i = 0; i < n; i++) { const a = cope[i], b = cope[(i + 1) % n], L = Math.hypot(a.b[0] - a.a[0], a.b[2] - a.a[2]), Lb = Math.hypot(b.b[0] - b.a[0], b.b[2] - b.a[2]); len += L;
    assert.ok(Math.hypot(a.b[0] - b.a[0], a.b[2] - b.a[2]) < 1e-9 && Math.abs(a.b[1] - b.a[1]) < 1e-9, 'piece ' + i + ' meets the next'); assert.ok(((a.b[0] - a.a[0]) * (b.b[0] - b.a[0]) + (a.b[2] - a.a[2]) * (b.b[2] - b.a[2])) / L / Lb > 0.64, 'piece ' + i + ' bends gently'); }
  assert.ok(Math.abs(len - S.len) < 0.05 * S.len / 10 + 0.3, 'the coping runs round once: ' + len.toFixed(2) + ' of ' + S.len.toFixed(2));
  // one grind line: from any piece the grind's own rule (an end within 0.25 m, at its height, bending under 50 degrees) leads round every piece and back
  const seen = new Set([0]); let cur = 0; for (let k = 0; k < n; k++) { const a = cope[cur], nx = cope.findIndex((q, j) => j !== cur && Math.hypot(q.a[0] - a.b[0], q.a[2] - a.b[2]) < 0.25 && Math.abs(q.a[1] - a.b[1]) < 0.3); assert.ok(nx >= 0, 'piece ' + cur + ' leads on'); cur = nx; seen.add(cur); }
  assert.equal(cur, 0, 'back where it started'); assert.equal(seen.size, n, 'every piece on the one line');
  // the lip height at the coping is the point's height, and the rail sits 0.16 over it
  for (const c of cope) { const mu = (c.a[0] + c.b[0]) / 2, mv = (c.a[2] + c.b[2]) / 2, q = sweepNear(S, mu, mv), du = q.nu, dv = q.nv, deck = H(P, mu - du * 0.3, mv - dv * 0.3); assert.ok(Math.abs(deck - ((c.a[1] + c.b[1]) / 2 - 0.16)) < 0.05, 'the deck behind the coping at the lip height: ' + deck.toFixed(2) + ' vs ' + ((c.a[1] + c.b[1]) / 2 - 0.16).toFixed(2)); }       // (the coping's own piece is straight: its middle a hair off the curve)
  // the vert lines (as a quarter's): one per coping piece, pointing out over the lip
  const pc = placePieces(P), park = pc.quarters.filter(q => q[6] === 'park'); assert.equal(park.length, n);
  for (const q of park) assert.ok(q[0] * q[3] + q[2] * q[4] > 0, 'out of the ring: ' + q);
  { const c = S.cope[3], mu = (c.a[0] + c.b[0]) / 2, mv = (c.a[2] + c.b[2]) / 2, q = sweepNear(S, mu, mv), su = mu + q.nu * 2, sv = mv + q.nv * 2, A = placeSurface(P, su, sv).arc; assert.ok(A && A.ux * c.ou + A.uz * c.ov > 0.99 && A.top > 2, 'the wall is ridden along its arc, the way up it square to the coping: ' + JSON.stringify(A)); }
});

test('a sharp corner never pinches: the fillet is raised over the run, the wall has no crease and its foot is a curve; a corner forced too tight is flagged (and the crease is there)', () => {
  const lipH = 4, w = lipH / (1 - LIP_C) * LIP_S;
  const sq = (s, extra) => lot([['sweep', [[-s, -s, lipH, 0], [s, -s, lipH, 0], [s, s, lipH, 0], [-s, s, lipH, 0]], 1, 0, lipH, 0, null, 2, 'inner', extra || {}]]);       // r 0 at every corner: as sharp as it can be asked
  const F = validatePark(sq(30)); assert.deepEqual(errs(F), []); assert.ok(F.filter(f => /raised to/.test(f.text)).length === 4, 'each corner said: ' + JSON.stringify(F.map(f => f.text)));
  const crease = (P, s) => {       // the slope along the wall square to the corner's bisector (the diagonal), read one side of it: zero on a smooth wall, the wall's own slope on a crease
    let worst = 0; const S0 = P.parts.find(p => p.t === PART_T.sweep).sw; for (const k of [0.25, 0.45, 0.65, 0.85]) {
      for (let t = 0; t < 400; t++) { const m = s - t * 0.025, q = sweepNear(S0, m, m); if (q && q.d > 0 && Math.abs(q.d - w * k) < 0.03) { const e = 0.04, h0 = H(P, m, m), h1 = H(P, m + e, m - e); worst = Math.max(worst, Math.abs(h1 - h0) / e); break; } } }
    return worst; };
  const { P, sw } = placeOf(sq(30), '_corner'), arcs = sw.sw.prims.filter(p => p.k === 1);
  assert.equal(arcs.length, 4); for (const a of arcs) assert.ok(a.r >= w + 1 - 1e-6, 'fillet ' + a.r.toFixed(2) + ' m over the run ' + w.toFixed(2) + ' m and a metre');
  assert.ok(crease(P, 30) < 0.12, 'no crease down the corner: ' + crease(P, 30).toFixed(3));
  for (const a of arcs) for (let k = 0; k <= 8; k++) { const ph = k / 8 * a.th, cs = Math.cos(ph), sn = Math.sin(ph), du = a.d0u * cs - a.d0v * sn * a.turn, dv = a.d0v * cs + a.d0u * sn * a.turn, rf = a.r - w - 0.05;       // the foot of the wall round the corner: a curve of radius r - w, the floor level there and the wall rising off it
    assert.ok(Math.abs(H(P, a.cu + du * rf, a.cv + dv * rf)) < 0.01, 'the floor at the foot'); assert.ok(H(P, a.cu + du * (a.r - w + 0.6), a.cv + dv * (a.r - w + 0.6)) > 0.005, 'the wall rising off it'); }
  // too tight: a 9 m square cannot take a fillet over its run; it is said, and the crease the rule prevents is there
  const cut = lot([['sweep', [[-30, -30, lipH, 0], [30, -30, lipH, 0], [30, 28, lipH, 0], [28, 30, lipH, 0], [-30, 30, lipH, 0]], 1, 0, lipH, 0, null, 2, 'inner']]);       // the corner cut by a 2.8 m side: its two fillets cannot reach over the run
  const T = validatePark(cut); assert.ok(T.filter(f => f.code === 'sweep' && /floor creases/.test(f.text)).length === 2, JSON.stringify(T.map(f => f.text)));
  const tight = placeOf(cut, '_tight'); assert.ok(crease(tight.P, 29) > 0.3 && crease(tight.P, 29) > 5 * crease(P, 30), 'the measure sees that crease: ' + crease(tight.P, 29).toFixed(3) + ' against ' + crease(P, 30).toFixed(3));
  // a corner turning the other way (the floor on its outside) only rounds the coping
  const outer = placeOf(lot([['sweep', [[-30, -30], [30, -30], [30, 30]], 0, 0, lipH, 0, null, 2, 'outer']]), '_outer'); assert.ok(outer.sw.sw.prims.filter(p => p.k === 1).every(a => a.r <= 2.01), 'the coping is rounded 2 m');
});

test('the roller: one smooth wave per hump, the humps meeting with no seam, the sides rounded, laid along its face', () => {
  const { P, ro } = placeOf(lot([['roller', -30, 0, 0, 4, 8, 1.2, 0, 10, 0]]), '_roller'); assert.ok(ro);
  const row = []; for (let a = -1; a <= 33; a += 0.05) row.push(H(P, -30 + a, 0));
  let maxSlope = 0, maxBend = 0; for (let k = 1; k + 1 < row.length; k++) { maxSlope = Math.max(maxSlope, Math.abs(row[k + 1] - row[k - 1]) / 0.1); maxBend = Math.max(maxBend, Math.abs(row[k + 1] - 2 * row[k] + row[k - 1]) / 0.0025); }
  const peaks = row.filter((h, k) => k > 0 && k + 1 < row.length && h > row[k - 1] && h >= row[k + 1]);
  assert.equal(peaks.length, 4, 'four humps'); assert.ok(peaks.every(h => Math.abs(h - 1.2) < 0.01), 'each 1.2 m high');
  const wave = 1.2 / 2 * (2 * Math.PI / 8) ** 2;       // the steepest bend of a 1.2 m hump 8 m long
  assert.ok(maxBend < wave * 1.05, 'no seam, no kink: the ground bends at most as one wave does (' + maxBend.toFixed(3) + ' vs ' + wave.toFixed(3) + ')'); assert.ok(maxSlope < 1.2 * Math.PI / 8 * 1.02, 'its slope is the wave\'s');
  for (const a of [8, 16, 24]) assert.ok(H(P, -30 + a, 0) < 1e-6, 'the humps meet at the floor at ' + a + ' m');
  const side = []; for (let b = -5.5; b <= 5.5; b += 0.05) side.push(H(P, -26, b)); for (let k = 1; k + 1 < side.length; k++) assert.ok(Math.abs(side[k + 1] - 2 * side[k] + side[k - 1]) < 0.01, 'its sides are rounded');
  const turned = placeOf(lot([['roller', 0, -30, 90, 2, 6, 1, 4, 6, 0]]), '_roller2'); assert.ok(Math.abs(H(turned.P, 0, -27) - 1) < 0.01 && H(turned.P, 0, -22) < 1e-6 && Math.abs(H(turned.P, 0, -17) - 1) < 0.01, 'face 90 runs north, a 4 m gap between');
  assert.equal(evalLocal(P, -26, 0, MODE_VIEW).h, evalLocal(P, -26, 0, MODE_SIM).h, 'the view draws what the card rides');
});

// ---- the ride, in a running game (node): a ring of a half pipe's height (2.5 riders, an 88 degree lip, as the level editor's half), 12 points round a 26 m circle
const RING = (o) => ({ id: 'ring', A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8], ['sweep', ringPts(12, 26), 1, 0, 6, 0, LIP88, 4, 'inner', o || {}]], marks: [{ k: 'start', u: 0, v: 0, face: 0 }] });
function ringRide(o) {
  ensureCustom(); const g = mk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); run(g, 1, I); const res = loadParkInto(g, RING(o), {}); assert.ok(res.ok, JSON.stringify(errs(res.faults)));
  const P = customPlace(g), S = P.parts.find(q => q.t === PART_T.sweep).sw, p = g.p, r = p.ride;
  const loc = () => { const dx = p.x - P.x, dz = p.z - P.z; return [dx * P.c + dz * P.s, -dx * P.s + dz * P.c]; };
  const put = (u, v, face, speed, up, vy) => { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c, du = Math.cos(face), dv = Math.sin(face); streamTo(x, z, 8, 1); p.x = x; p.z = z; p.y = heightAt(x, z) + (up || 0); p.grounded = !up; p.vy = vy || 0; r.on = true; r.speed = speed; r.heading = Math.atan2(du * P.c - dv * P.s, du * P.s + dv * P.c); if (up) { r.airT = 0.3; r.lastLandVy = 0; } };
  const dAt = () => { const [u, v] = loc(), q = sweepNear(S, u, v); return q ? q.d : Math.hypot(u, v) < 20 ? 99 : -99; };       // + inside the coping, - behind it (99: on the ring's floor, -99: out past the deck)
  return { g, P, S, p, r, loc, put, dAt };
}
const watch = (R, n, cmd, stop) => { const { g, p } = R, out = { airs: [], bails: [], worst: 99, events: [] }; let was = p.grounded, top = -99;
  for (let k = 0; k < n; k++) { const d = R.dAt(); if (d < out.worst) out.worst = d; g.step(DT, cmd(k)); g.drainEvents((ty, a, b, c, dd) => { if (ty === 'bailed') out.bails.push(dd); out.events.push(ty); });
    if (was && !p.grounded) top = p.y; if (!p.grounded && p.y > top) top = p.y; if (!was && p.grounded) { out.airs.push({ d: +R.dAt().toFixed(2), y: +(p.y - R.P.hc).toFixed(2), peak: +(top - R.P.hc - 6).toFixed(2) }); if (stop && stop(out)) break; } was = p.grounded; }
  return out; };

test('the ride: a closed ring ridden wall to wall with the crouch held, 10 wall touches, never leaves the ring', () => {
  for (const face of [0, 0.35]) {       // straight across through a corner's fillet, and across two straight sides
    const R = ringRide(); R.put(-8 * Math.cos(face), -8 * Math.sin(face), face, 14);
    const o = watch(R, 60 * 60, () => ({ f: 0, r: 0, yaw: R.r.heading + Math.PI, jump: true }), x => x.airs.length >= 10);
    assert.deepEqual(o.bails, [], 'no bail'); assert.equal(o.airs.length, 10, '10 wall touches: ' + JSON.stringify(o.airs));
    assert.ok(o.worst > -0.05, 'never behind the coping (nearest ' + o.worst.toFixed(2) + ' m)'); assert.ok(o.airs.every(a => a.d > 0 && a.y < 6 && a.peak > 1 && a.peak < 4), 'each one up off the lip and back down on the wall: ' + JSON.stringify(o.airs));
  }
});

test('the ride: o.wall turns an air out back into the ring (the crouch and the stick forward, at 14 and 26 m/s, and thrown at it at 26 m/s); without it the air out lands on the deck; the coping still grinds', () => {
  const fwd = R => { let y0 = R.p.y; return () => { const up = R.p.grounded && R.p.y - R.P.hc > 1.8 && R.p.y > y0 + 1e-4; y0 = R.p.y; return { f: up ? 1 : 0, r: 0, yaw: R.r.heading + Math.PI, jump: true }; }; };
  const open = ringRide(); open.put(-8, 0, 0, 14); const a0 = watch(open, 60 * 8, fwd(open), x => x.airs.length >= 1);
  assert.ok(a0.airs.length === 1 && a0.airs[0].d < 0 && a0.worst < -1, 'no wall: out over the coping onto the deck behind it: ' + JSON.stringify(a0.airs));
  for (const v of [14, 26]) { const R = ringRide({ wall: true }); R.put(-8, 0, 0, v); const o = watch(R, 60 * 8, fwd(R), x => x.airs.length >= 1);
    assert.deepEqual(o.bails, []); assert.ok(o.airs.length === 1 && o.airs[0].d > 0 && o.worst > -0.6, v + ' m/s: fell back inside: ' + JSON.stringify(o.airs) + ', nearest ' + o.worst.toFixed(2)); }
  { const R = ringRide(), [u, v] = [Math.cos(0.26) * 21.5, Math.sin(0.26) * 21.5]; R.put(u, v, 0.26, 26, 7.5, 4); const o = watch(R, 60 * 6, () => ({ f: 0, r: 0, yaw: R.r.heading + Math.PI }), x => x.airs.length >= 1); assert.ok(o.worst < -5, 'no wall: the same throw leaves the ring (' + o.worst.toFixed(2) + ')'); }
  for (const ang of [0, 0.6]) { const R = ringRide({ wall: true }), [u, v] = [Math.cos(0.26) * 21.5, Math.sin(0.26) * 21.5];       // thrown out over the coping at 26 m/s, square and glancing
    R.put(u, v, 0.26 + ang, 26, 7.5, 4); const o = watch(R, 60 * 6, () => ({ f: 0, r: 0, yaw: R.r.heading + Math.PI }), x => x.airs.length >= 1);
    assert.ok(o.airs.length === 1 && o.airs[0].d > 0 && o.worst > -0.6, 'thrown at ' + ang + ' rad off square: back inside, ' + JSON.stringify(o.airs) + ', nearest ' + o.worst.toFixed(2)); assert.deepEqual(o.bails, [], 'no crash on the invisible wall'); }
  // the coping still grinds with the wall over it: dropped onto the loop's last piece going round, the grind runs on across the seam
  const R = ringRide({ wall: true }), c = R.S.cope[R.S.cope.length - 2], cu = (c.a[0] + c.b[0]) / 2, cv = (c.a[2] + c.b[2]) / 2, tu = c.b[0] - c.a[0], tv = c.b[2] - c.a[2];
  R.put(cu, cv, Math.atan2(tv, tu), 12, 1, -1); R.p.y = R.P.hc + c.a[1] + 0.16 + 0.6;
  let grind = 0, pieces = new Set(); for (let k = 0; k < 60 * 2; k++) { R.g.step(DT, { f: 0, r: 0, yaw: R.r.heading + Math.PI, grind: k < 20 }); if (R.r.grind) { grind += DT; pieces.add(R.r.grind.s.slice(0, 6).join(',')); } }
  assert.ok(grind > 1.2 && pieces.size >= 3, 'ground the coping ' + grind.toFixed(2) + ' s over ' + pieces.size + ' pieces, round the seam');
});
