// The test park (?test=test-park; owner, 1 Dec 2026: "the ramps are small and feel bad ... very janky and poorly put together"): one park for the feel of the ride.
// 1. Sizes: every skate piece meets the minimums that come from the card's own cruise speed (gen/world/places.js sizeRules), and the desert's rooms are counted against the same rules.
// 2. The world: the park alone on level sand, no enemies, no summons, no offers.
// 3. Seams: every transition meets its deck and its floor level and is one true arc between them, the spine has no slot at its crest, the sand round the pieces is flat.
// 4. The ride: a pad-style bot (test/parkbot.js) rides the four lines from the start deck and back to it: no stall, no bail, real airs off the quarters, the grinds, a manual, a transfer, a wall ride.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { enemyCount } from '../src/sim/enemies.js';
import { makePlace, sizeRules, placeSizes, sizeFaults, placeSpec, lipTag, CRUISE } from '../src/gen/world/places.js';
import { PARK_FILES } from '../src/data/parks/index.js';
import { PLANS } from '../src/data/plans/index.js';
import { SHAPES } from '../src/data/shapes/desert.js';
import { FEEL } from '../src/data/feel.js';
import { makeBot, LINES } from './parkbot.js';

const RULES = sizeRules(FEEL.ride.cruise), DT = 1 / 60, RIDER_H = 2.4;
const mk = () => { const g = new Game(5, { duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true, test: { id: 'test-park', husks: 0 } }); for (let i = 0; i < 3; i++) g.step(DT, { f: 0, r: 0, yaw: Math.PI }); return g; };
const parkOf = g => g.map.world.parks.byId['test-park'];
const at = (P, u, v) => { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; streamTo(x, z, 8, 1); return heightAt(x, z) - P.hc; };

test('sizes: every piece of the test park meets the minimums set by the cruise speed', () => {
  const P = makePlace('test-park', () => 0.5, {}), S = placeSizes(P), F = sizeFaults(P, RULES);
  assert.deepEqual(F, [], 'under size: ' + F.join('; '));
  const n = k => S.filter(s => s.kind === k).length; assert.ok(n('quarter') >= 6 && n('pool') >= 2 && n('mound') >= 3 && n('stairs') >= 1 && n('rail') >= 4 && n('ledge') >= 4, 'the park holds every piece');
  // the three new ramps keep the proportions of built ones, in rider heights: the mini ramp 1.5 riders high with its arc to 65 to 72 degrees and a flat of 1.4 heights; the half pipe 2.5 to 3 riders with its arc to
  // 85 to 90 degrees and a flat of 1 to 1.3 heights; the vert ramp taller, its arc to 90 degrees with 0.3 to 0.6 m of straight wall over it and a flat of 1 height. The long half pipe is kept beside them.
  const { VERT, HALF, MINI, BIG, RIDER } = placeSpec('test-park').sizes, sp = placeSpec('test-park'), Q = sp.ops.filter(o => o[0] === 'quarter');
  assert.ok(Math.abs(MINI.H / RIDER - 1.5) < 0.05 && MINI.deg >= 65 && MINI.deg <= 72 && Math.abs(MINI.flat / MINI.H - 1.4) < 0.02, 'the mini ramp');
  assert.ok(HALF.H / RIDER >= 2.5 && HALF.H / RIDER <= 3 && HALF.deg >= 85 && HALF.deg <= 90 && HALF.flat / HALF.H >= 1 && HALF.flat / HALF.H <= 1.3, 'the half pipe');
  assert.ok(VERT.H > HALF.H && VERT.deg === 90 && VERT.ext >= 0.3 && VERT.ext <= 0.6 && Math.abs(VERT.flat / VERT.H - 1) < 0.02 && Math.abs(VERT.R + VERT.ext - VERT.H) < 0.011, 'the vert ramp');
  assert.ok(BIG.R === 6.5 && BIG.deg === 78, 'the long half pipe is still there');
  const qs = S.filter(s => s.kind === 'quarter'); assert.ok(qs.every(q => q.run >= 0.4 * RULES.cruise), 'every transition is ridden for 0.4 s or more at cruise');
  for (const T of [VERT, HALF, MINI, BIG]) { const two = Q.filter(o => o[9].R === T.R && o[1] !== -102).sort((a, b) => a[2] - b[2]), flat = two[1][2] - two[0][4], want = T.flat || 13, wide = two[0][3] - two[0][1];       // the flat bottom between two facing transitions of one radius (the mini ramp: from a wall to the spine)
    assert.ok(two.length === 2 && (T === MINI ? flat > 2 * T.flat : Math.abs(flat - want) < 0.02), 'flat bottom ' + flat.toFixed(2) + ' m for a radius of ' + T.R); assert.ok(wide >= 30 && wide >= flat + 2 * T.w || T === MINI, 'a ramp is as wide as it is long between its copings: ' + wide);
    if (T.arc) { const cross = (2 * T.R * Math.asin(T.w / T.R) + (T.flat || 13)) / RULES.cruise, wall = T.R * Math.asin(T.w / T.R) / FEEL.ride.crouchTo; assert.ok(cross < 2.2 && wall > 0.15, 'coping to coping in ' + cross.toFixed(2) + ' s at cruise, a wall in ' + wall.toFixed(2) + ' s at the crouch'); } }
  const pool = S.filter(s => s.kind === 'pool').sort((a, b) => b.span - a.span)[0]; assert.ok(pool.span >= 4 * RULES.cruise && pool.depth[1] >= 5 && pool.depth[0] < pool.depth[1], 'the bowl is deep and wide with a shallow end');
});

test('sizes: the desert rooms against the same rules: as designed, and as built by the ride-size rule (the count may only go down)', t => {
  assert.equal(CRUISE, FEEL.ride.cruise, 'the generator sizes rooms for the cruise speed of the feel table');
  const planned = new Set(PLANS.desert.places.map(p => p[0])), count = asDesigned => { const bad = []; let rooms = 0, pieces = 0, qs = 0, qShort = 0;
    for (const sp of PARK_FILES.desert) { if (!planned.has(sp.id)) continue; rooms++; const P = makePlace(sp.id, () => 0.5, { shapeOf: id => SHAPES[id], asDesigned }), F = sizeFaults(P, RULES).filter(f => !/^(rail|ledge)/.test(f)); pieces += F.length; if (F.length) bad.push(sp.id.replace('desert-', '') + ':' + F.length);
      for (const q of placeSizes(P)) if (q.kind === 'quarter') { qs++; if (q.run < RULES.transRun - 0.05) qShort++; } }
    return { bad, rooms, pieces, qs, qShort }; }, D = count(true), B = count(false);
  t.diagnostic('as designed: ' + D.bad.length + ' of ' + D.rooms + ' rooms, ' + D.pieces + ' pieces under size, ' + D.qShort + ' of ' + D.qs + ' quarters under ' + RULES.transRun.toFixed(1) + ' m of run');
  t.diagnostic('as built: ' + B.bad.length + ' rooms, ' + B.pieces + ' pieces, ' + B.qShort + ' quarters. Rooms for the design thread: ' + B.bad.join(' '));
  assert.ok(D.rooms >= 100); assert.ok(B.qShort <= 6, B.qShort + ' quarters still short'); assert.ok(B.bad.length <= 67 && B.pieces <= 231, B.bad.length + ' rooms, ' + B.pieces + ' pieces under size'); assert.ok(B.pieces < D.pieces);
});

test('the world: the park alone on level sand, nothing alive in it', () => {
  const g = mk(), P = parkOf(g), p = g.p; assert.ok(P, 'the place is laid'); assert.equal(g.map.world.plan.places.length, 1);
  assert.ok(Math.abs(p.y - P.hc - 5) < 0.05 && Math.abs(p.x - P.x) < 0.5, 'the rider stands on the start deck, 5 m up');
  for (const [u, v] of [[-150, 0], [150, 0], [0, 150], [0, -150], [-200, 200], [220, -180], [300, 40], [-40, -300]]) assert.ok(Math.abs(at(P, u, v)) < 0.06, 'level sand at ' + u + ', ' + v + ': ' + at(P, u, v).toFixed(2));
  for (let i = 0; i < 600; i++) g.step(DT, { f: 1, r: 0, yaw: Math.PI });
  assert.equal(enemyCount(g.en), 0, 'no enemies'); assert.ok(g.field.monsters.every(m => !m), 'no summons'); assert.ok(!g.offer, 'no offers');
});

test('seams: transitions meet their decks and floors, the spine has no slot, the sand between the pieces is flat', () => {
  const g = mk(), P = parkOf(g), sp = placeSpec('test-park'), bad = [];
  for (const o of sp.ops) if (o[0] === 'quarter') { const [, u0, v0, u1, v1, , dir, y0, , q] = o, H = q.R * (1 - q.lip[0]) + (q.ext || 0), lip = dir > 0 ? v1 : v0, foot = dir > 0 ? v0 : v1, spine = u0 === -102;       // (the park's quarters all run along v)
    for (let u = u0 + 1; u < u1; u += 5) { const deck = at(P, u, lip + dir * 0.3), fl = at(P, u, foot - dir * 0.4), near = at(P, u, foot + dir * 0.3); if (!spine && Math.abs(deck - (y0 + H)) > 0.05) bad.push('deck at u ' + u + ' v ' + lip.toFixed(1) + ': ' + deck.toFixed(2) + ' for ' + (y0 + H).toFixed(2)); if (Math.abs(fl - y0) > 0.03 || near - y0 > 0.06) bad.push('foot at u ' + u + ' v ' + foot.toFixed(1) + ': ' + fl.toFixed(2) + ', ' + near.toFixed(2));
      // the ridden face is the arc itself: every sample of it lies on the circle of the quarter's radius (no stair, no flat spot)
      for (let d = 0.25; d < q.R * q.lip[1] - 0.1; d += 0.25) { const h = at(P, u, foot + dir * d), want = q.R - Math.sqrt(q.R * q.R - d * d); if (Math.abs(h - want) > 0.04) { bad.push('arc at u ' + u + ' v ' + (foot + dir * d).toFixed(2) + ': ' + h.toFixed(2) + ' for ' + want.toFixed(2)); break; } } } }
  { const T = sp.sizes.MINI, vs = sp.ops.find(o => o[0] === 'quarter' && o[1] === -102 && o[6] > 0)[4]; for (let u = -101; u <= -83; u += 0.5) { let top = -9; for (const v of [vs - 0.05, vs, vs + 0.05]) top = Math.min(top === -9 ? 9 : top, at(P, u, v)); if (top < T.H - 0.16) bad.push('spine crest at u ' + u + ': ' + top.toFixed(2)); } }
  for (const [u, v] of [[0, -52], [0, 0], [-56, 0], [-56, -60], [60, -4], [92, -20], [64, 20], [-50, 70], [0, 94], [100, 100], [-120, -100], [50, -70]]) if (Math.abs(at(P, u, v)) > 0.03) bad.push('floor at ' + u + ', ' + v + ': ' + at(P, u, v).toFixed(2));
  for (let a = 0; a < 6.28; a += 0.2) { const u = 36 + Math.cos(a) * 19.5, v = 30 + Math.sin(a) * 19.5; if (Math.hypot(u - 10, v - 50) < 21) continue; if (Math.abs(at(P, u, v)) > 0.03) bad.push('bowl deck at ' + u.toFixed(0) + ', ' + v.toFixed(0)); }
  // no step anywhere on the three lanes' centre lines except where a piece is built to have one (0.25 m samples: a rise over 0.5 m in one sample is a wall)
  const onArc = (u, v) => sp.ops.some(o => o[0] === 'quarter' && u > o[1] && u < o[3] && v > o[2] - 0.3 && v < o[4] + 0.3);
  const steps = []; for (const [u, v0, v1] of [[0, -100, 20], [-92, -55, 103], [-80, -55, 103], [85, -50, 2]]) { let h0 = at(P, u, v0); for (let v = v0 + 0.25; v <= v1; v += 0.25) { const h = at(P, u, v); if (Math.abs(h - h0) > 0.5 && !onArc(u, v)) steps.push(u + ', ' + v + ': ' + (h - h0).toFixed(2)); h0 = h; } }
  assert.deepEqual(bad, [], bad.slice(0, 8).join('; ')); assert.deepEqual(steps.filter(s => !/^-(92|80), 101:/.test(s)), [], 'a step on a lane: ' + steps.join('; '));
});

for (const name of ['middle', 'east', 'west', 'wall']) test('the ride: the ' + name + ' line from the start deck and home again, pad style', () => {
  const g = mk(), P = parkOf(g), B = makeBot(g, P, heightAt, LINES[name]), bails = []; let n = 0, grindT = 0, grindMax = 0, manT = 0, grindV = 99;
  while (!B.done && n++ < 60 * 150) { g.step(DT, B.step(DT)); const r = g.p.ride; if (r.grind) { grindT += DT; if (grindT > grindMax) grindMax = grindT; if (/coping/.test(r.grind.s[6]) && r.grind.speed < grindV) grindV = r.grind.speed; } else if (g.p.grounded) grindT = 0; if (r.manual) manT += DT; g.drainEvents((ty, a, b, c, d) => { if (ty === 'bailed') bails.push(d + ' at ' + B.t.toFixed(1) + ' s (' + (B.cur && B.cur.n) + ')'); }); }
  const L = B.log, ev = L.map(c => c.ev.join(' ')).join(' '), airs = [].concat(...L.map(c => c.air)), stuck = L.filter(c => /TIMEOUT/.test(c.end)).map(c => c.n + ': ' + c.end);
  assert.ok(B.done, 'the line ends'); assert.deepEqual(stuck, [], 'stalled'); assert.deepEqual(bails, [], 'bailed');
  assert.ok(Math.abs(g.p.y - P.hc - 5) < 0.3 && Math.abs(g.p.x - P.x) < 16 && g.p.ride.speed > 12, 'home on the start deck at speed: y ' + (g.p.y - P.hc).toFixed(1) + ', ' + g.p.ride.speed.toFixed(1) + ' m/s');
  if (name === 'middle') { assert.ok(airs.filter(a => a >= 0.8).length >= 4, 'four real airs off the bowl walls: ' + airs); assert.match(ev, /Transfer/); }
  if (name === 'west') { assert.ok(airs.filter(a => a >= 0.8).length >= 12, 'twelve real airs off the walls of the four ramps: ' + airs); assert.match(ev, /Lip Air/); assert.ok(L.filter(c => /over the spine/.test(c.n)).every(c => c.end === 'landed' && /Transfer/.test(c.ev.join(' '))), 'over the spine three times');
    assert.ok(L.filter(c => /^(mini|half|vert|big): .* wall air/.test(c.n)).every(c => c.end === 'landed' && /Lip Air/.test(c.ev.join(' '))), 'a lip air off each wall of each ramp');
    assert.ok(grindMax >= 0.8 && grindV >= 12 && /half: grind/.test(L.find(c => /grind@/.test(c.ev.join(' '))).n), 'a grind along the half pipe coping of ' + grindMax.toFixed(1) + ' s at ' + grindV.toFixed(1) + ' m/s');
    assert.ok(L.filter(c => /air out/.test(c.n)).length === 3 && L.filter(c => /air out/.test(c.n)).every(c => c.end === 'reached' && /Transfer/.test(c.ev.join(' '))), 'an air out to the deck from the mini ramp, the half pipe and the vert ramp'); }
  if (name === 'east') { assert.ok(grindMax >= 1.5, 'the long ledge or the curved rail is one grind of ' + grindMax.toFixed(1) + ' s'); assert.ok(manT >= 0.5, 'a manual across the pad: ' + manT.toFixed(1) + ' s'); assert.ok((ev.match(/grind@/g) || []).length >= 3, 'down rail, long ledge, curved rail: ' + ev); }
  if (name === 'wall') { assert.match(ev, /wall@/, 'a wall ride'); assert.ok((ev.match(/grind@/g) || []).length >= 2, 'the bank to ledge and the flat rail: ' + ev); }
});

test('the ride: the whole park in one line (the filmed line): roll-in, bowl, transfer, down rail, manual, wall ride, home', () => {
  const g = mk(), P = parkOf(g), B = makeBot(g, P, heightAt, LINES.clip), bails = []; let n = 0, wallT = 0, manT = 0;
  while (!B.done && n++ < 60 * 150) { g.step(DT, B.step(DT)); const r = g.p.ride; if (r.wall) wallT += DT; if (r.manual) manT += DT; g.drainEvents((ty, a, b, c, d) => { if (ty === 'bailed') bails.push(d + ' at ' + B.t.toFixed(1) + ' s (' + (B.cur && B.cur.n) + ')'); }); }
  const ev = B.log.map(c => c.ev.join(' ')).join(' '), stuck = B.log.filter(c => /TIMEOUT/.test(c.end)).map(c => c.n);
  assert.ok(B.done); assert.deepEqual(stuck, [], 'stalled'); assert.deepEqual(bails, [], 'bailed'); assert.ok(B.t < 60, 'the line takes ' + B.t.toFixed(0) + ' s');
  assert.match(ev, /Lip Air/); assert.match(ev, /Transfer/); assert.match(ev, /grind@/); assert.ok(manT >= 0.5, 'manual ' + manT.toFixed(1) + ' s'); assert.ok(wallT >= 0.6, 'wall ride ' + wallT.toFixed(1) + ' s');
  assert.ok(Math.abs(g.p.y - P.hc - 5) < 0.3, 'home on the start deck');
});

// The pipes ridden the way a player rides them: dropped at the middle of the flat, the crouch held, hands off the stick. Each new ramp for 22 s: the card goes up the wall along its arc, leaves the lip going up,
// comes back down on the wall it left with the speed it took up, and crosses to the other wall, again and again, never stuck and never thrown out.
const put = (g, P, u, v, heading, speed) => { const p = g.p, x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; streamTo(x, z, 8, 1); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vy = 0; p.ride.on = true; p.ride.speed = speed; p.ride.heading = heading; };
const vOf = (g, P) => { const dx = g.p.x - P.x, dz = g.p.z - P.z; return -dx * P.s + dz * P.c; };
test('the ride: each new ramp pumped wall to wall for 22 s with the crouch held', () => {
  const sp = placeSpec('test-park'), { VERT, HALF, MINI } = sp.sizes;
  for (const [name, T] of [['mini', MINI], ['half', HALF], ['vert', VERT]]) {
    const two = sp.ops.filter(o => o[0] === 'quarter' && o[9].R === T.R && o[1] !== -102).sort((a, b) => a[2] - b[2]), lipS = name === 'mini' ? sp.ops.find(o => o[0] === 'quarter' && o[1] === -102 && o[6] < 0)[2] : two[0][2], lipN = two[1][4], mid = name === 'mini' ? two[1][2] - T.flat / 2 : (two[0][4] + two[1][2]) / 2;
    const g = mk(), P = parkOf(g), p = g.p, r = p.ride; put(g, P, -92, mid, Math.atan2(-P.s, P.c), 14);
    const airs = [], bails = []; let was = true, top = 0, v0 = 0, t0 = 0, slow = 0, slowMax = 0, climb = 0;
    for (let n = 0; n < 22 * 60; n++) { const y0 = p.y, g0 = p.grounded; g.step(DT, { f: 0, r: 0, yaw: r.heading + Math.PI, jump: true }); g.drainEvents((ty, a, b, c, d) => { if (ty === 'bailed') bails.push(d); });
      if (g0 && p.grounded && p.y - y0 > climb) climb = p.y - y0;       // the most the card rises in one step on the ground: a wall is climbed, never jumped up
      if (was && !p.grounded) { v0 = vOf(g, P); t0 = n; top = p.y; } if (!p.grounded && p.y > top) top = p.y; if (!was && p.grounded) airs.push({ v0, v1: vOf(g, P), over: top - P.hc - T.H, t: (n - t0) * DT, back: r.speed }); was = p.grounded;
      if (p.grounded && r.speed < 4) { slow += DT; if (slow > slowMax) slowMax = slow; } else slow = 0; }
    assert.deepEqual(bails, [], name + ': bailed'); assert.ok(slowMax < 0.3, name + ': stuck for ' + slowMax.toFixed(1) + ' s');
    assert.ok(airs.length >= 8, name + ': ' + airs.length + ' lip airs in 22 s'); assert.ok(climb <= 30 * DT + 0.01, name + ': the wall is climbed at the card\'s own speed, ' + climb.toFixed(2) + ' m in a step at most');
    for (const a of airs) { const lip = Math.abs(a.v0 - lipS) < Math.abs(a.v0 - lipN) ? lipS : lipN;
      assert.ok(Math.abs(a.v0 - lip) < 0.3 && Math.abs(a.v1 - lip) < 0.9 && (a.v1 - lip) * (mid - lip) > 0, name + ': up off the lip at ' + lip.toFixed(1) + ' and back down on the same wall: ' + a.v0.toFixed(2) + ' to ' + a.v1.toFixed(2));
      assert.ok(a.over >= RIDER_H && a.over <= 1.6 * RIDER_H, name + ': ' + a.over.toFixed(2) + ' m over the coping (1 to 1.5 riders)'); assert.ok(a.back >= 13.5, name + ': back on the wall at ' + a.back.toFixed(1) + ' m/s'); }
    const sides = airs.map(a => (Math.abs(a.v0 - lipS) < Math.abs(a.v0 - lipN) ? 'S' : 'N')).join(''); assert.match(sides, /^(NS)+N?$/, name + ': wall to wall, turn about: ' + sides);
  }
});
test('the ride: a drop in from the deck rides the wall down, and the crouch with the stick forward airs out to the deck', () => {
  const sp = placeSpec('test-park'), T = sp.sizes.VERT, two = sp.ops.filter(o => o[0] === 'quarter' && o[9].R === T.R).sort((a, b) => a[2] - b[2]), lipN = two[1][4];
  const g = mk(), P = parkOf(g), p = g.p, r = p.ride; put(g, P, -92, lipN + 3, Math.atan2(P.s, -P.c), 12);       // on the north deck, rolling south toward the coping
  let air = 0, drop = 0; for (let n = 0; n < 90; n++) { const y0 = p.y; g.step(DT, { f: 0, r: 0, yaw: r.heading + Math.PI }); if (!p.grounded) air++; if (y0 - p.y > drop) drop = y0 - p.y; if (p.y - P.hc < 0.05) break; }
  assert.ok(air === 0 && drop <= T.ext + 0.75 && p.y - P.hc < 0.05, 'the card tips over the coping and stays on the wall to the flat: ' + air + ' steps in the air, ' + drop.toFixed(2) + ' m at most in a step');
  let out = false; for (let n = 0; n < 60 * 6 && !out; n++) { g.step(DT, { f: 1, r: 0, yaw: r.heading + Math.PI, jump: true }); if (p.grounded && Math.abs(p.y - P.hc - T.H) < 0.05 && vOf(g, P) < two[0][2]) out = true; }
  assert.ok(out, 'out on a deck of the vert ramp');
});

// The lip rule (owner, 1 Dec): the crouch, held or let go at the lip, never takes the card out of a ramp. It goes straight up off the lip and comes back down into the same transition with its speed,
// stick at rest or held sideways. Only the stick held forward with it airs out onto the deck. On the mini ramp, the half pipe, the vert ramp and the round bowl.
const RAMPS = () => { const sp = placeSpec('test-park'), Z = sp.sizes, out = [];
  for (const [name, T] of [['mini', Z.MINI], ['half', Z.HALF], ['vert', Z.VERT]]) { const two = sp.ops.filter(o => o[0] === 'quarter' && o[9].R === T.R && o[1] !== -102).sort((a, b) => a[2] - b[2]), lipS = name === 'mini' ? sp.ops.find(o => o[0] === 'quarter' && o[1] === -102 && o[6] < 0)[2] : two[0][2], lipN = two[1][4];
    out.push({ name, u: -92, v: two[1][2] - T.flat / 2, north: true, deck: T.H, floor: 0, inside: (u, v) => v > lipS - 0.05 && v < lipN + 0.05 && u > -107 && u < -77 }); }
  out.push({ name: 'bowl', u: 36, v: 30, north: false, deck: 0, floor: -4.2, inside: (u, v) => Math.hypot(u - 36, v - 30) < 18.05 }); return out; };
const lipRun = (R, stick, walls) => { const g = mk(), P = parkOf(g), p = g.p, r = p.ride; put(g, P, R.u, R.v, R.north ? Math.atan2(-P.s, P.c) : Math.atan2(P.c, P.s), 14);
  const airs = [], bails = []; let was = true, top = -99, y0 = p.y, upV = 0;
  for (let n = 0; n < 60 * 70 && airs.length < walls; n++) { if (p.grounded) upV = r.speed; const h = p.y - P.hc - R.floor, H = R.deck - R.floor, up = p.grounded && h > 0.3 * H && p.y > y0 + 1e-4, rel = p.grounded && h > 0.6 * H && p.y > y0 + 1e-4; y0 = p.y;
    g.step(DT, { f: stick === 'fwd' && up ? 1 : 0, r: stick === 'side' && rel ? 1 : 0, yaw: r.heading + Math.PI, jump: !rel }); g.drainEvents((ty, a, b, c, d) => { if (ty === 'bailed') bails.push(d); });
    if (was && !p.grounded) top = p.y; if (!p.grounded && p.y > top) top = p.y;
    if (p.grounded && h < 0.3) { const dx = p.x - P.x, dz = p.z - P.z; if (!R.inside(dx * P.c + dz * P.s, -dx * P.s + dz * P.c)) break; }       // rolled out of a ramp's open end along its flat: the run is over
    if (!was && p.grounded) { const dx = p.x - P.x, dz = p.z - P.z, u = dx * P.c + dz * P.s, v = -dx * P.s + dz * P.c; if (top - P.hc - R.deck > 0.5) airs.push({ in: R.inside(u, v), y: p.y - P.hc, peak: top - P.hc - R.deck, u, v, upV, back: r.speed }); } was = p.grounded; }
  return { airs, bails }; };
for (const stick of ['none', 'side']) test('the lip rule: the crouch let go at the lip with the stick ' + (stick === 'none' ? 'at rest' : 'held sideways') + ' never leaves the ramp, 10 walls in a row', () => {
  for (const R of RAMPS()) { const { airs, bails } = lipRun(R, stick, 10);
    assert.deepEqual(bails, [], R.name + ': bailed'); assert.ok(stick === 'side' ? airs.length >= 3 : airs.length === 10, R.name + ': 10 lip airs (3 or more with the stick sideways, which carries the card along the ramp to its open end), got ' + airs.length);
    assert.ok(airs.every(a => a.in && a.y < R.deck - 0.3), R.name + ': every landing is back inside the ramp: ' + airs.map(a => a.u.toFixed(0) + ',' + a.v.toFixed(0) + (a.in ? '' : ' OUT')).join(' '));
    if (stick === 'none') assert.ok(airs.every(a => a.back >= a.upV - 0.01 && a.back <= Math.max(a.upV, FEEL.ride.crouchTo) * 1.031), R.name + ': back on the wall with the speed taken up it (a clean landing adds a little, to the cap): ' + airs.map(a => a.upV.toFixed(1) + '>' + a.back.toFixed(1)).join(' '));
    if (stick === 'none') for (let i = 1; i < airs.length; i++) assert.ok(airs[i].peak >= airs[i - 1].peak - 0.2, R.name + ': the peak over the lip grows or holds: ' + airs.map(a => a.peak.toFixed(2)).join(' ')); }
});
test('the lip rule: the stick held forward with the crouch let go at the lip airs out onto the deck', () => {
  for (const R of RAMPS()) { const { airs } = lipRun(R, 'fwd', 1); assert.ok(airs.length === 1 && !airs[0].in && Math.abs(airs[0].y - R.deck) < 0.1, R.name + ': out on the deck: ' + JSON.stringify(airs)); }
});

// The rest of the transition rules (owner, 1 Dec), on the new ramps.
const stickTo = (yaw, dx, dz) => { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); return { f: dx * fx + dz * fz, r: dx * -fz + dz * fx }; };
test('transitions are tagged by their geometry: every ramp and bowl of the park is vert and ridden along its arc, no bank is', () => {
  const S = placeSizes(makePlace('test-park', () => 0.5, {})), tr = S.filter(s => s.kind === 'quarter' || s.kind === 'pool');
  assert.ok(tr.length >= 12 && tr.every(s => s.tag === 'vert' && s.arc), 'tags: ' + tr.map(s => s.tag + (s.arc ? '' : ' (not on its arc)')).join(' ')); assert.equal(lipTag(Math.cos(55 * Math.PI / 180)), 'bank'); assert.equal(lipTag(Math.cos(62 * Math.PI / 180)), 'transition');
});
test('the lip stacks: the crouch let go on the way up the wall goes higher off the lip than riding off it with nothing let go', () => {
  const R = RAMPS().find(q => q.name === 'half'), peak = rel => { const g = mk(), P = parkOf(g), p = g.p, r = p.ride; put(g, P, R.u, R.v, Math.atan2(-P.s, P.c), 16); let top = 0, y0 = p.y, air = false;
    for (let n = 0; n < 400; n++) { const up = p.grounded && p.y - P.hc > 3 && p.y > y0; y0 = p.y; g.step(DT, { f: 0, r: 0, yaw: r.heading + Math.PI, jump: rel === 'none' ? false : rel === 'let go' ? !up : true }); if (!p.grounded) { air = true; if (p.y > top) top = p.y; } else if (air) break; } return top - P.hc - R.deck; };
  const a = peak('none'), b = peak('held'), c = peak('let go'); assert.ok(a > 2 && c > a + 0.4 && c > b + 0.4, 'over the coping: ' + a.toFixed(2) + ' m ridden off, ' + b.toFixed(2) + ' m crouch held, ' + c.toFixed(2) + ' m let go on the wall');
});
test('off a coping grind, the jump with the stick outward hops to the deck', () => {
  const R = RAMPS().find(q => q.name === 'half'), T = placeSpec('test-park').sizes.HALF, g = mk(), P = parkOf(g), p = g.p, r = p.ride; put(g, P, -98, R.v, Math.atan2(-P.s, P.c), 16);
  let ground = 0, hop = false, done = false; for (let n = 0; n < 600 && !done; n++) { const yaw = r.heading + Math.PI, G = r.grind, st = G && G.time > 0.3 ? stickTo(yaw, -P.s, P.c) : { f: 0, r: 0 };       // (north: out over the north deck)
    g.step(DT, Object.assign({ yaw, grind: !hop, jump: !!(G && G.time > 0.3) }, st)); if (G && G.time > 0.3) hop = true; if (r.grind) ground = 0; if (hop && p.grounded) done = true; }
  const v = vOf(g, P); assert.ok(hop, 'the coping was ground'); assert.ok(done && Math.abs(p.y - P.hc - T.H) < 0.1 && v > R.v + 6, 'landed on the north deck: y ' + (p.y - P.hc).toFixed(2) + ' at v ' + v.toFixed(1));
});
test('a bank never locks: the crouch let go on the pyramid\'s bank launches the card forward along it', () => {
  const g = mk(), P = parkOf(g), p = g.p, r = p.ride; put(g, P, 0, -46, Math.atan2(-P.s, P.c), 14); let v0 = 0, dist = 0, air = 0, vert = false;
  for (let n = 0; n < 240; n++) { const v = vOf(g, P); g.step(DT, { f: 0, r: 0, yaw: r.heading + Math.PI, jump: v < -37 }); if (!p.grounded) { if (!air) v0 = vOf(g, P); air++; if (r.vert) vert = true; dist = vOf(g, P) - v0; } else if (air) break; }
  assert.ok(air > 12 && !vert && dist > 6 && r.speed > 10, 'an ollie up the bank: ' + (air * DT).toFixed(2) + ' s in the air, ' + dist.toFixed(1) + ' m on along it, ' + r.speed.toFixed(1) + ' m/s after');
});
test('a drop in from the air: off the deck, the transfer input pulls the card down onto the wall and it rides out with its speed', () => {
  const sp = placeSpec('test-park'), T = sp.sizes.VERT, two = sp.ops.filter(o => o[0] === 'quarter' && o[9].R === T.R).sort((a, b) => a[2] - b[2]), lipN = two[1][4];
  const g = mk(), P = parkOf(g), p = g.p, r = p.ride, bails = []; put(g, P, -92, lipN + 3.5, Math.atan2(P.s, -P.c), 12); let pulled = false, landV = 99, flat = -1;
  for (let n = 0; n < 300 && flat < 0; n++) { const v = vOf(g, P), was = p.grounded; g.step(DT, { f: 0, r: 0, yaw: r.heading + Math.PI, jump: n < 8, revert: !p.grounded && v < lipN - 0.3 && v > lipN - 2.5 }); g.drainEvents((ty, a, b, c, d) => { if (ty === 'bailed') bails.push(d); });
    if (!p.grounded && r.vert) pulled = true; if (!was && p.grounded && landV === 99) landV = vOf(g, P); if (p.grounded && p.y - P.hc < 0.05) flat = r.speed; }
  assert.deepEqual(bails, []); assert.ok(pulled && lipN - landV < 3 && lipN - landV > 0 && flat >= 12, 'down onto the wall ' + (lipN - landV).toFixed(2) + ' m in from the coping, on the flat at ' + flat.toFixed(1) + ' m/s');
});
test('a spine transfer: the transfer input in the air over the spine carries the card into the other transition with its speed', () => {
  const sp = placeSpec('test-park'), crest = sp.ops.find(o => o[0] === 'quarter' && o[1] === -102 && o[6] > 0)[4], g = mk(), P = parkOf(g), p = g.p, r = p.ride; put(g, P, -92, crest - 8, Math.atan2(-P.s, P.c), 15);
  let upV = 0, over = false, ev = ''; for (let n = 0; n < 300; n++) { if (p.grounded) upV = r.speed; const was = p.grounded; g.step(DT, { f: 0, r: 0, yaw: r.heading + Math.PI, revert: !p.grounded && p.vy > 0 && r.vert }); g.drainEvents((ty, a, b, c, d) => { if (ty === 'trick') ev += d + ' '; }); if (!was && p.grounded) { over = vOf(g, P) > crest + 0.5; break; } }
  assert.ok(over && r.speed >= upV * 0.9 && /Transfer/.test(ev), 'over the spine: ' + over + ', ' + upV.toFixed(1) + ' m/s up, ' + r.speed.toFixed(1) + ' m/s down the far side (' + ev + ')');
});

// No slope may trap the rider (found riding the park: an air out of a pipe at 26 m/s, a roll north over the next deck, and the card stuck on the lip of the next pipe showing 26 m/s and going nowhere: the drop in
// put it back on the top of the wall every tick). The sweep: along the west lane, from a start every 3 m, north and south, at the cruise, the push and the crouch's top speed, hands off; over any half second
// on the ground with the card showing more than 5 m/s it has moved at least half of what that speed covers.
test('the west lane swept at 14, 18 and 26 m/s, both ways, across every deck edge, bank and lip: the card always moves at the speed it shows', () => {
  const g = mk(), P = parkOf(g), p = g.p, r = p.ride, bad = []; let runs = 0, wins = 0;
  for (const u of [-92, -99]) for (const s of [14, 18, 26]) for (const dir of [1, -1]) for (let v0 = -58; v0 <= 103; v0 += 3) {
    put(g, P, u, v0, dir > 0 ? Math.atan2(-P.s, P.c) : Math.atan2(P.s, -P.c), s); Object.assign(r, { vert: false, grind: null, wall: null, manual: false, halt: false, vertG: 0, vertOut: undefined, climbTop: undefined, bailT: 0, crouch: 0 }); runs++;
    const H = []; let worst = null;
    for (let t = 0; t < 60 * 4; t++) { g.step(DT, { f: 0, r: 0, yaw: r.heading + Math.PI }); H.push([p.x, p.y, p.z, r.speed, p.grounded && !r.grind && !(r.bailT > 0)]);
      if (H.length > 30) { const a = H[H.length - 31]; let ok = true, vs = 0, lo = 99; for (let k = H.length - 31; k < H.length; k++) { ok = ok && H[k][4]; vs += H[k][3]; if (H[k][3] < lo) lo = H[k][3]; }
        if (ok && lo > 5) { wins++; const d = Math.hypot(p.x - a[0], p.y - a[1], p.z - a[2]), want = 0.5 * (vs / 31) * 0.5; if (d < want && (!worst || d / want < worst[0])) { const [lu, lv] = [(p.x - P.x) * P.c + (p.z - P.z) * P.s, -(p.x - P.x) * P.s + (p.z - P.z) * P.c]; worst = [d / want, 'from v ' + v0 + (dir > 0 ? ' north' : ' south') + ' at ' + s + ' (u ' + u + '): at u ' + lu.toFixed(1) + ' v ' + lv.toFixed(2) + ' y ' + (p.y - P.hc).toFixed(2) + ' it moved ' + d.toFixed(2) + ' m in 0.5 s showing ' + (vs / 31).toFixed(1) + ' m/s']; } } } }
    if (worst) bad.push(worst[1]); }
  assert.ok(runs > 600 && wins > 20000, runs + ' runs, ' + wins + ' half seconds checked'); assert.deepEqual(bad.slice(0, 12), [], bad.length + ' of ' + runs + ' runs had the card showing a speed it was not moving at');
});
