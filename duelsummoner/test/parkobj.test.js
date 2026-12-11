// Park objectives and pickups (DECIDED 2 Dec: park-design/park-objectives-pickups-1202.md).
// 1. Ride arcs: the three lines' numbers, a lip's columns, a rail's line and hops, a gap's throw, the reach check.
// 2. The loader: marks read 1 to 1, the old Boon mark, every fault a warning, gap names, secs; the two sample parks load clean.
// 3. The sim, on the sample parks (?test=test-objectives): each sign's zone fires its reward, the pickups, a timed park's clock and restart, the cleared state,
//    shards and keepsakes into the results and the save; a map with no objective marks makes no state; two runs of the same ride hash the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { buildPark, parkPlace } from '../src/sim/parkformat.js';
import { rideArcs, reachCheck, lineNumbers, railChains } from '../src/sim/ridearcs.js';
import { parkObjectives, OBJ_CODES, pickupLocalY } from '../src/sim/parkobjformat.js';
import { parkObjTick, objectivesOf, parkResults, pickupsOf } from '../src/sim/parkobj.js';
import { flowOf } from '../src/sim/ride.js';
import { placeSpec, toWorld } from '../src/gen/world/places.js';
import { SIGNS, GOALS, PICKUPS, PARKOBJ } from '../src/data/parkobj.js';
import { defaultMeta, applyParks, parkFeat, simMeta } from '../src/core/meta.js';
import { ITEMS } from '../src/data/items.js';
import { hashHex } from '../src/sim/hash.js';
import { echoBoss } from '../src/sim/specials.js';

const DT = 1 / 60, TAU = 2 * Math.PI;
const mk = (o = {}) => { const g = new Game(5, Object.assign({ duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true, test: { id: 'test-objectives', husks: 0 } }, o)); for (let i = 0; i < 3; i++) g.step(DT, { f: 0, r: 0, yaw: Math.PI }); return g; };
const listen = g => { const L = []; const e0 = g.emit.bind(g); g.emit = (t, a, b, c, d) => { L.push([t, a, b, c, d]); return e0(t, a, b, c, d); }; return L; };
const parkOf = (g, id) => g.map.world.parks.byId[id];
// the rider put at (u, v) of a park, y metres over its ground (mid: its middle at that world height), riding, grinding or in the air as asked; the objectives ticked without
// the rest of the sim. A put is a jump: the pickups' sweep starts there (a move: o.move)
function put(g, P, u, v, o = {}) { const p = g.p, w = toWorld(P, u, v); p.x = w[0]; p.z = w[1]; p.y = o.mid !== undefined ? o.mid - 1.2 : P.hc + (o.y || 0); p.grounded = !o.air; const r = p.ride; r.on = true; r.grind = o.grind ? { fake: true } : null;
  if (g.pobj && !o.move) { g.pobj.px = p.x; g.pobj.py = p.y; g.pobj.pz = p.z; } }
const at = (P, id) => pickupsOf(P).find(q => q.id === id);
function tick(g, n = 1) { for (let i = 0; i < n; i++) { g.t += DT; parkObjTick(g, DT); } }
const named = (L, t) => L.filter(e => e[0] === t);

// ---- 1. ride arcs ----
test('ride arcs: the three lines come from the ride sim (a lip air tops out 2.4, 3.7 and 4.9 m over the coping)', () => {
  const N = lineNumbers(), top = k => N.lipVy[k] * N.lipVy[k] / (2 * N.g);
  assert.deepEqual(Object.keys(N.speed), ['cruise', 'fast', 'vert']);
  assert.ok(Math.abs(top('cruise') - 2.4) < 0.05 && Math.abs(top('fast') - 3.7) < 0.05 && Math.abs(top('vert') - 4.9) < 0.05, 'lip tops ' + ['cruise', 'fast', 'vert'].map(top).map(v => v.toFixed(2)).join(' '));
  const q = placeSpec('test-park').ops.find(o => o[0] === 'quarter'), A = rideArcs(q);
  for (const line of ['cruise', 'fast', 'vert']) { const L = A.filter(a => a.kind === 'lip' && a.line === line); assert.ok(L.length > 5, line + ' lip columns along the coping');
    for (const a of L) { const ys = a.pts.map(p => p[1]); assert.ok(a.pts.every(p => p[0] === a.at[0] && p[2] === a.at[1]), 'a lip column is straight up (the launch lock)'); assert.ok(Math.abs(Math.max(...ys) - (a.top + 1.2 + a.apex)) < 0.02, 'its top is the rider\'s middle at the apex'); } }
});
test('ride arcs: a rail gives its grind line and the hops off its ends; a gap the throw from a to b both ways; a gap too long gives none', () => {
  const R = rideArcs(['ledgeLine', 30, -44, 31.2, -8, 0.9, 5]);
  const grind = R.filter(a => a.kind === 'rail' && a.line === 'cruise'), hops = R.filter(a => a.kind === 'rail' && a.line === 'fast');
  assert.equal(grind.length, 1); assert.equal(hops.length, 2);
  assert.ok(grind[0].pts.every(p => Math.abs(p[1] - (0.9 + 1.2)) < 0.05), 'the grind line runs 1.2 m over the ledge top');
  const G = rideArcs({ k: 'gap', a: [-44, -32, 2.4], b: [-44, -24, 2.4] });
  assert.equal(G.length, 4, 'cruise and fast, both ways');
  for (const a of G) { const s = a.pts[0], e = a.pts[a.pts.length - 1], b = s[2] < -28 ? -24 : -32; assert.ok(Math.abs(e[2] - b) < 0.3 && Math.abs(e[1] - (2.4 + 1.2)) < 0.05, 'the throw comes down on b'); assert.ok(Math.max(...a.pts.map(p => p[1])) > 3.6, 'over the gap'); }
  assert.equal(rideArcs({ k: 'gap', a: [0, 0, 0], b: [0, 0, 80] }).length, 0, 'an 80 m gap cannot be made');
});
test('reach check: a point on a line passes, off it misses by how far, a line can be asked for, the rolling line is added on the ground', () => {
  const q = placeSpec('test-park').ops.find(o => o[0] === 'quarter'), A = rideArcs(q), a = A.find(x => x.kind === 'lip' && x.line === 'fast');
  const on = reachCheck(a.pts[4], A); assert.ok(on.pass && on.miss === 0);
  const off = reachCheck([a.at[0], a.top + 1.2 + 11, a.at[1]], A); assert.ok(!off.pass && Math.abs(off.miss - (11 - 4.9 - PARKOBJ.catch)) < 0.1, 'miss ' + off.miss);
  const hi = [a.at[0], a.top + 1.2 + 4.0, a.at[1]];
  assert.ok(!reachCheck(hi, A, { line: 'cruise' }).pass && reachCheck(hi, A, { line: 'vert' }).pass, 'a 4 m air is the vert line\'s, not cruise\'s');
  const yard = rideArcs(placeSpec('test-objectives'));
  assert.ok(!reachCheck([0, 1.2, -32], yard).pass && reachCheck([0, 1.2, -32], yard, { ground: 0 }).pass, 'a hoop over the sand is on the rolling line');
  for (const k of objectivesOf({ type: 'place', kind: 'test-objectives' }).pickups.filter(k => k.item === 'coin')) assert.ok(reachCheck([k.u, k.rel === 'ledge' ? 0.9 + 1.2 : 0.9 + 1.2, k.v], yard).pass, k.id + ' is on a grind line');
});

test('ride arcs on the level builder\'s pieces: stacked on a deck they start from their own y; a path rail is one line with its per-point heights; a closed loop has no end hop', () => {
  const rec = { A: 80, B: 80, ops: [['flat', -80, -80, 80, 80, 0, 8], ['mound', 10, -10, 30, 10, 0, 2.4, [0, 0, 0, 0]],
    ['sweep', [[14, -4], [14, 4]], 0, 2.4, 1.2, 0, null, 0, 'inner', { profile: 'kicker' }],       // a kicker stacked on the 2.4 m deck (y0 = the deck's top)
    ['sweep', [[-30, -10], [-20, -10], [-20, 0], [-30, 0]], 1, 0, 0.9, 0, null, 0, 'inner', { profile: 'rail' }],       // a closed rail loop
    ['sweep', [[-30, 20], [-20, 20, 1.6], [-10, 20, 0.6]], 0, 0, 0.9, 0, null, 0, 'inner', { profile: 'rail' }],       // a rail with its own heights per point
    ['mound', -60, -70, 60, -30, 0, 2.4, [0, 0, 0, 0]], ['sweep', [[-40, -60], [-10, -60], [-10, -40], [-40, -40]], 1, 2.4, 2.4, 0, null, 0, 'inner', { profile: 'quarter' }]] };       // a closed swept quarter on a deck
  const B = buildPark(rec); assert.ok(B.ok); const A = rideArcs(rec);
  const kick = A.filter(a => a.kind === 'kicker'); assert.ok(kick.length >= 2);
  for (const a of kick) { const s0 = a.pts[0], e = a.pts[a.pts.length - 1]; assert.ok(s0[1] - 1.2 > 3.3 && s0[1] - 1.2 < 3.7, 'off the kicker\'s lip at 2.4 + 1.2 m'); assert.ok(Math.abs(e[1] - (2.4 + 1.2)) < 0.05 && e[0] > 14, 'down on the deck'); }
  const rails = A.filter(a => a.kind === 'rail'), grind = rails.filter(a => a.line === 'cruise'), hops = rails.filter(a => a.line === 'fast');
  assert.equal(grind.length, 2, 'two rails, two grind lines'); assert.equal(hops.length, 2, 'only the open rail\'s two ends');
  const loop = grind.find(a => a.closed), bent = grind.find(a => !a.closed); assert.ok(loop && bent);
  assert.ok(loop.pts.every(p => Math.abs(p[1] - 2.1) < 0.01) && Math.abs(loop.pts[0][0] - loop.pts[loop.pts.length - 1][0]) < 0.01 && Math.abs(loop.pts[0][2] - loop.pts[loop.pts.length - 1][2]) < 0.01, 'the loop comes back to its start');
  assert.ok(Math.abs(Math.max(...bent.pts.map(p => p[1])) - (1.6 + 1.2)) < 0.01 && Math.abs(bent.pts[bent.pts.length - 1][1] - (0.6 + 1.2)) < 0.01, 'the bent rail keeps its heights');
  assert.ok(reachCheck([-20, 1.6 + 1.2, 20], A, { line: 'cruise' }).pass, 'a coin over the rail\'s high point is on it');
  const lips = A.filter(a => a.kind === 'lip' && a.line === 'cruise'); assert.ok(lips.length > 20 && lips.every(a => a.top > 4.6 && a.top < 4.85), 'the stacked pipe\'s lips stand at 2.4 + 2.4 m');
  assert.equal(railChains(parkPlace(B.spec).rails).length, 2);
});
test('a pickup over a stacked piece: y over that piece\'s own y plus its height (the builder\'s editor pieces); with none, over what is under it', () => {
  const rec = { A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8], ['mound', -10, -10, 10, 10, 0, 2.4, [0, 0, 0, 0]], ['sweep', [[0, -4], [0, 4]], 0, 2.4, 1.2, 0, null, 0, 'inner', { profile: 'kicker' }]],
    editor: { v: 1, pieces: [{ id: 'deck1', k: 'deck', u: 0, v: 0, y: 0, p: { H: 2.4 } }, { id: 'kick1', k: 'kicker', u: 0, v: 0, y: 2.4, p: { H: 1.2 } }, { id: 'bowl1', k: 'bowl', u: 30, v: 30, y: 0, p: { r: 8 } }] },
    marks: [{ k: 'pickup', id: 'a', u: 3, v: 0, y: 1.5, item: 'coin', rel: 'kick1' }, { k: 'pickup', id: 'b', u: -6, v: 0, y: 1.2, item: 'coin', rel: 'deck1' }, { k: 'pickup', id: 'c', u: -30, v: -30, y: 1.2, item: 'coin', rel: null },
      { k: 'pickup', id: 'd', u: -6, v: 0, y: 1.2, item: 'coin', rel: 'nope' }] };
  const W = [], PO = parkObjectives(rec, c => W.push(c)), P = parkPlace(buildPark(rec).spec), y = id => pickupLocalY(PO.pickups.find(k => k.id === id), P);
  assert.equal(y('a'), 5.1, 'over the kicker: its y 2.4 plus its H 1.2'); assert.equal(y('b'), 3.6, 'over the deck'); assert.equal(y('c'), 1.2, 'over the sand');
  assert.equal(y('d'), 3.6, 'a rel naming no piece: over what is under it'); assert.deepEqual(W, ['pickup-rel']);
});
// ---- 2. the loader ----
test('the loader: objective and pickup marks 1 to 1, the old Boon mark, gap names, secs; every fault a warning naming its mark', () => {
  const W = [], warn = (code, text, x) => W.push({ code, text, mark: x && x.mark });
  const rec = { A: 40, B: 40, secs: 60, marks: [
    { k: 'gap', id: 'g1', name: 'The Long One', a: [0, -10, 1], b: [0, 10, 1] },
    { k: 'objective', id: 'w', u: 0, v: 0, r: 12, sign: 'wager', goal: { kind: 'gap', gap: 'The Long One' } },
    { k: 'boon', u: 5, v: 5, r: 8, goal: { t: 'lap', n: 2 } },
    { k: 'objective', u: 1, v: 1, r: 0, sign: 'pick3', goal: { kind: 'score' } },
    { k: 'objective', u: 1, v: 1, r: 1, sign: 'draw', goal: { kind: 'pump', n: -2 } },
    { k: 'objective', u: 2, v: 2, sign: 'boon', goal: { kind: 'laps' } },
    { k: 'objective', u: 2, v: 2, sign: 'press', goal: { kind: 'hold' } },
    { k: 'objective', u: 2, v: 2, sign: 'violet', goal: { kind: 'laps' } },
    { k: 'objective', u: 2, v: 2, sign: 'echo', goal: { kind: 'dance' } },
    { k: 'objective', u: 2, v: 2, sign: 'echo', goal: { kind: 'gap', gap: 'nope' } },
    { k: 'pickup', id: 'h', u: 3, v: 4, item: 'hoop', rel: 'piece-1', line: 'fast', face: 90 },
    { k: 'pickup', u: 3, v: 4, y: 2.5, item: 'gem' },
    { k: 'pickup', u: 3, v: 4, item: 'coin', line: 'sideways' },
    { k: 'pickup', u: 3, v: 4, item: 'hourglass' }] };
  const PO = parkObjectives(rec, warn);
  assert.equal(PO.secs, 60);
  assert.deepEqual(PO.zones.map(z => z.sign), ['wager', 'boon', 'pick3', 'draw'], 'at most four, one of each sign');
  const [w, b, p, d] = PO.zones;
  assert.deepEqual(w.goal, { kind: 'gap', n: 1, gap: { a: [0, -10, 1], b: [0, 10, 1], name: 'The Long One' } }); assert.equal(w.id, 'w'); assert.equal(w.r, 12);
  assert.ok(b.legacy && b.goal.kind === 'laps' && b.goal.n === 2, 'the old Boon mark reads as sign boon, lap -> laps');
  assert.ok(p.r === 0 && p.goal.n === GOALS.score.n, 'r 0 is the whole park; n left out is the goal\'s starting n');
  assert.ok(d.r === 2 && d.goal.n === GOALS.pump.n, 'r under 2 read as 2, a bad n read as the starting n');
  assert.deepEqual(PO.pickups.map(k => [k.item, k.y, k.rel, k.line, k.face]), [['hoop', 1.2, 'piece-1', 'fast', 90], ['coin', 1.2, null, null, null], ['hourglass', 1.2, null, null, null]]);
  const codes = W.map(f => f.code);
  for (const c of ['objective-twice', 'objective-beacons', 'objective-sign', 'objective-goal', 'objective-r', 'pickup-item', 'pickup-line']) assert.ok(codes.includes(c), c + ' said');
  assert.ok(W.every(f => OBJ_CODES.includes(f.code)), 'every code is a listed one');
  assert.ok(W.find(f => f.code === 'objective-sign').mark === 7, 'a fault names its mark');
  // through the validator: all warnings, the park still rides; the hourglass, gold and shard counts
  const B = buildPark({ A: 40, B: 40, ops: [['flat', -40, -40, 40, 40, 0, 8]], marks: rec.marks.concat([{ k: 'pickup', u: 0, v: 0, item: 'shard' }]).concat(Array.from({ length: PARKOBJ.goldPark + 1 }, (_, i) => ({ k: 'pickup', u: i - 20, v: 0, item: 'coin' }))) });
  assert.ok(B.ok, 'objective faults never refuse a park');
  const bc = B.faults.map(f => f.code); for (const c of ['pickup-gold', 'pickup-shards', 'objective-fit']) assert.ok(bc.includes(c), c + ' from the validator');
  assert.ok(B.faults.filter(f => OBJ_CODES.includes(f.code)).every(f => f.level === 'warn'));
  const noSecs = []; parkObjectives({ marks: [{ k: 'pickup', u: 0, v: 0, item: 'hourglass' }], secs: 'soon' }, c => noSecs.push(c)); assert.deepEqual(noSecs.sort(), ['park-secs', 'pickup-hourglass']);
});
test('the sample parks: six signs over two parks, every pickup item, both load with no objective fault', () => {
  const signs = [], items = new Set();
  for (const id of ['test-objectives', 'test-objectives-b']) {
    const B = buildPark(placeSpec(id)); assert.ok(B.ok, id + ' loads');
    assert.deepEqual(B.faults.filter(f => OBJ_CODES.includes(f.code)), [], id + ' has no objective fault');
    const PO = objectivesOf({ type: 'place', kind: id }); assert.ok(PO.zones.length <= PARKOBJ.maxBeacons); for (const Z of PO.zones) signs.push(Z.sign); for (const k of PO.pickups) items.add(k.item);
  }
  assert.deepEqual(signs.sort(), Object.keys(SIGNS).sort()); assert.deepEqual([...items].sort(), Object.keys(PICKUPS).filter(k => k !== 'letter').sort(), 'every pickup item (the SUMMON letters have their own test, park-letters)');
  assert.equal(objectivesOf({ type: 'place', kind: 'test-objectives-b' }).secs, 90);
});

// ---- 3. the sim ----
test('a map with no objective marks makes no state and no event (the goldens hold)', () => {
  const g = mk({ test: { id: 'test-park', husks: 0 } }), L = listen(g);
  for (let i = 0; i < 240; i++) g.step(DT, { f: 1, r: 0, yaw: g.map.startYaw });
  assert.equal(g.pobj, undefined);
  assert.equal(L.filter(e => /^(parkin|zonefill|objlit|objdone|parkpick|parkclear|parktime)$/.test(e[0])).length, 0);
  assert.equal(parkResults(g), null);
});
test('the ride north from the gate: in the park, three hoops chained into Flow (150, 300, 450 XP)', () => {
  const g = mk(), L = listen(g), F0 = flowOf(g), xp0 = F0.xp + 0, step0 = F0.step;
  for (let i = 0; i < 240; i++) g.step(DT, { f: 1, r: 0, yaw: g.map.startYaw });
  assert.ok(g.pobj.cur === 'test-objectives' && g.pobj.parks['test-objectives'].visits === 1 && !named(L, 'parkin').length, 'in the park from the drop (its parkin went with the drop), one visit');
  assert.deepEqual(named(L, 'parkpick').filter(e => e[4] === 'hoop').map(e => e[3]), [1, 2, 3], 'one chain of three');
  const F = flowOf(g); assert.ok(F.step > step0 || F.xp - xp0 >= 900 - 1, 'Flow took 150 + 300 + 450');
  assert.deepEqual(g.pobj.parks['test-objectives'].pickups.filter(k => k.taken).map(k => k.id), ['hoop0', 'hoop1', 'hoop2']);
});
test('The Press: 4 s on the long ledge fires it; its card copies an item held, and its light can be held again for the second pressing', () => {
  const g = mk(), P = parkOf(g, 'test-objectives'), L = listen(g); const id = Object.keys(ITEMS).find(k => !ITEMS[k].unique && ITEMS[k].rarity === 'common'); g.items.push(id);
  put(g, P, 31, -36, { grind: true, y: 0.9 }); tick(g, 190);
  const Z = g.pobj.parks['test-objectives'].zones.find(z => z.sign === 'press'); assert.ok(!Z.done && Z.prog > 0.75 && Z.prog < 0.8, 'three quarters in 3 s');
  assert.deepEqual(named(L, 'zonefill').map(e => e[1]), [1, 2, 3], 'a ring quarter each quarter');
  tick(g, 61); assert.ok(Z.fired && Z.press && Z.press.uses === 1, 'one pressing made, one left (two, then the plate cracks)'); const done = named(L, 'objdone'); assert.equal(done.length, 1); assert.equal(done[0][4].sign, 'press');
  assert.ok(g.offer && g.offer.type === 'item' && g.offer.source.park && g.offer.cards.every(c => c.press && g.items.includes(c.id)), 'a copy of a held item');
});
test('Wager: the Sign Gap cleared in one clean air fires it: gold now and the Stakes up', () => {
  const g = mk(), P = parkOf(g, 'test-objectives'), L = listen(g), gold0 = g.coins, st0 = g.stakesAdd || 0;
  put(g, P, -44, -36, { y: 2.4 }); tick(g, 2);
  for (let k = 0; k <= 12; k++) { put(g, P, -44, -33 + k * 0.8, { y: 4, air: true }); tick(g); }
  put(g, P, -44, -22, { y: 2.4 }); g.emit('landing', 0, 0, 0, 'clean'); tick(g);
  assert.ok(named(L, 'objdone').some(e => e[4].sign === 'wager'), 'fired'); assert.ok(g.coins > gold0 && (g.stakesAdd || 0) > st0);
  // a bail on the far side does not count
  const g2 = mk(), P2 = parkOf(g2, 'test-objectives'), L2 = listen(g2); put(g2, P2, -44, -36, { y: 2.4 }); tick(g2, 2);
  for (let k = 0; k <= 12; k++) { put(g2, P2, -44, -33 + k * 0.8, { y: 4, air: true }); tick(g2); }
  put(g2, P2, -44, -22, { y: 2.4 }); g2.emit('landing', 0, 0, 0, 'bail'); tick(g2); assert.equal(named(L2, 'objdone').length, 0);
});
test('Boon: a lap of the ring rail lights it, a second lap lifts it, leaving opens the three boons', () => {
  const g = mk(), P = parkOf(g, 'test-objectives'), L = listen(g);
  let K = 0; const ride = n => { for (const end = K + n; K <= end; K++) { const a = -Math.PI / 2 + K / 120 * TAU; put(g, P, -34 + Math.cos(a) * 10, 26 + Math.sin(a) * 10, { grind: true, y: 0.9, move: true }); tick(g); } };
  ride(123); assert.equal(named(L, 'objlit').length, 1, 'lit at one lap'); assert.equal(named(L, 'objdone').length, 0, 'still counting');
  ride(120); const Z = g.pobj.parks['test-objectives'].zones.find(z => z.sign === 'boon'); assert.ok(Z.prog >= 2 && !Z.done);
  assert.equal(named(L, 'zonefill').length, 8, 'the ring fills again for the lift');
  put(g, P, -34, 0, {}); tick(g, 2);
  assert.ok(Z.done && g.offer && g.offer.type === 'blessing' && g.offer.source.park, 'leaving fires it: a blessing offer from the park');
  g.offer = null; tick(g, 2); assert.equal(g.offer, null, 'once a run');
});
test('Pick 1 of 3: a banked combo at the goal inside the ring opens a choice of three items', () => {
  const g = mk(), P = parkOf(g, 'test-objectives'), L = listen(g);
  put(g, P, 34, 27, { y: 2.4 }); tick(g); g.emit('banked', 0, 0, 0, 2400); tick(g);
  assert.ok(named(L, 'objdone').some(e => e[4].sign === 'pick3')); assert.ok(g.offer && g.offer.type === 'item' && g.offer.cards.length === 3);
  // a third of the way, then out: one item
  const g2 = mk(), P2 = parkOf(g2, 'test-objectives'); put(g2, P2, 34, 27, { y: 2.4 }); tick(g2); g2.emit('banked', 0, 0, 0, 900); tick(g2); assert.equal(g2.offer, null);
  put(g2, P2, 0, 0, {}); tick(g2, 2); assert.ok(g2.offer && g2.offer.cards.length === 1, 'step 1 gives one');
});
test('score goals add up: many small combos inside the ring fill it, a bail empties it', () => {
  const g = mk(), P = parkOf(g, 'test-objectives'), L = listen(g), Z = g => g.pobj.parks['test-objectives'].zones.find(z => z.sign === 'pick3');
  put(g, P, 34, 27, { y: 2.4 }); tick(g);
  for (let k = 0; k < 4; k++) { g.emit('banked', 0, 0, 0, 500); tick(g); }
  assert.equal(Z(g).best, 2000, 'four 500 combos make 2000');
  g.emit('bail', 0, 0, 0); tick(g); assert.equal(Z(g).best, 0, 'a bail empties it');
  for (let k = 0; k < 6; k++) { g.emit('banked', 0, 0, 0, 500); tick(g); }
  assert.ok(named(L, 'objdone').some(e => e[4].sign === 'pick3'), 'six 500 combos reach the 3000 goal');
});
test('the Echo Bowl: Boss echo (15 s in the ring), The Draw (two pump laps), tokens clear it, hourglass, shards and keepsake to the save', () => {
  const g = mk(), P = parkOf(g, 'test-objectives-b'), L = listen(g);
  put(g, P, -36, -36, {}); tick(g, 60 * 15 + 2);
  assert.equal(g.bossEcho, 1, 'the next boss comes with its echo');
  const PS = g.pobj.parks['test-objectives-b']; assert.equal(PS.secs, 90);
  const c0 = PS.clock; put(g, P, -8, -44, { mid: at(P, 'glass0').y }); tick(g); assert.ok(Math.abs(PS.clock - (c0 - DT + PARKOBJ.hourglass)) < 1e-6, 'an hourglass adds 8 s');
  // two laps round the bowl's floor
  for (let k = 0; k <= 244; k++) { const a = k / 120 * TAU; put(g, P, Math.cos(a) * 9, 6 + Math.sin(a) * 9, { y: -3, move: true }); tick(g); }
  assert.ok(named(L, 'objdone').some(e => e[4].sign === 'draw'), 'The Draw fired');
  assert.ok(PS.pickups.filter(k => k.item === 'coin').every(k => k.taken || k.fly >= 0), 'its coins fly to the rider');
  tick(g, 120); assert.ok(PS.pickups.filter(k => k.item === 'coin').every(k => k.taken), 'and are taken');
  for (const id of ['shard0', 'shard1', 'shard2', 'keepsake', 'token0', 'token1', 'token2', 'token3']) { const k = at(P, id); put(g, P, k.u, k.v, { mid: k.y }); tick(g); }
  assert.deepEqual(named(L, 'parkpick').filter(e => e[4] === 'token').map(e => e[3]), [1, 2, 3, 4]); assert.ok(!PS.cleared);
  const k = at(P, 'token4'); put(g, P, k.u, k.v, { mid: k.y }); tick(g);
  assert.equal(named(L, 'parkpick').filter(e => e[4] === 'token').pop()[3], -1, 'the last token'); assert.ok(PS.cleared && named(L, 'parkclear').length === 1);
  const R = parkResults(g); assert.deepEqual(R.cleared, ['test-objectives-b']); assert.equal(R.shards.length, 3); assert.equal(R.keepsakes.length, 1);
  const meta = defaultMeta(); applyParks(meta, R); assert.equal(meta.shards.length, 3); assert.equal(meta.keepsakes.length, 1); assert.equal(parkFeat(meta, R.map), 1);
  applyParks(meta, R); assert.equal(meta.shards.length, 3, 'kept once');
  // the next run: the shards and the keepsake are already had
  const g2 = mk({ meta: simMeta(meta) }), P2 = parkOf(g2, 'test-objectives-b'); put(g2, P2, 0, -50, {}); tick(g2);
  assert.ok(g2.pobj.parks['test-objectives-b'].pickups.filter(q => q.item === 'shard' || q.item === 'keepsake').every(q => q.taken));
});
test('a timed park: leaving it uncleared, or the clock running out, puts the visit\'s tokens back', () => {
  const g = mk(), P = parkOf(g, 'test-objectives-b'), L = listen(g);
  const take = id => { const k = at(P, id); put(g, P, k.u, k.v, { mid: k.y }); tick(g); put(g, P, 0, -50, {}); tick(g); };
  put(g, P, 0, -50, {}); tick(g); take('token0'); take('token1'); const PS = g.pobj.parks['test-objectives-b']; assert.equal(PS.left, 3);
  put(g, P, 0, -80, {}); tick(g); assert.equal(PS.left, 5, 'out: the tokens are back'); assert.equal(named(L, 'parkin').pop()[3], 0);
  put(g, P, 0, -50, {}); tick(g); take('token0'); assert.equal(PS.left, 4); tick(g, Math.ceil(PS.clock / DT) + 2);
  assert.equal(named(L, 'parktime').length, 1); assert.equal(PS.left, 5, 'time: back again'); assert.ok(PS.clock > 80, 'and the clock restarts');
});
test('the same ride twice hashes the same (the objectives draw no roll the ride did not)', () => {
  const run = () => { const g = mk(); for (let i = 0; i < 300; i++) g.step(DT, { f: 1, r: i % 90 < 30 ? 0.4 : 0, yaw: g.map.startYaw }); return [hashHex(g), JSON.stringify(parkResults(g)), flowOf(g).xp, g.pobj.parks['test-objectives'].pickups.filter(k => k.taken).length]; };
  assert.deepEqual(run(), run());
});
test('the Boss echo owed comes with the next boss: a second body at 60%, an elite with its own chest; none owed, none made', () => {
  const g = mk(), boss = { name: 'The Test King', id: 'gate-1', x: g.p.x + 20, z: g.p.z, face: 0, maxHp: 1000, drop: 'card' }, n0 = g.sp.length;
  assert.equal(echoBoss(g, boss), null); assert.equal(g.sp.length, n0);
  g.bossEcho = 1; const e = echoBoss(g, boss);
  assert.ok(e && e.echo && e.role === 'elite' && e.maxHp === 600 && e.hp === 600 && e.id === 'gate-1' && e.drop === 'card'); assert.equal(g.sp.length, n0 + 1); assert.equal(g.bossEcho, 0);
  assert.equal(echoBoss(g, boss), null, 'one echo per owed');
});
