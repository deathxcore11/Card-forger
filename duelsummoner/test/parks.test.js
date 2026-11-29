// Park rooms (owner, 28 Nov: each map is a grid of skate-park rooms placed by the seed). The bowl room on the desert: where the seed lays it, the shape of its ground, and the bowl rule in the ride.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Q } from '../src/gen/world/world.js';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { lineMul } from '../src/sim/ride.js';

const SEEDS = [3, 21, 77, 5, 99], d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const worlds = new Map(), world = s => { if (!worlds.has(s)) worlds.set(s, makeWorld(s, 0, { places: false })); return worlds.get(s); };       // the older bowl and half pipe rooms (places: false): the ride rules are checked on them; the desert's skate places have their own tests below
const rooms = W => { const out = W.parks.forced.slice(); for (let j = -6; j < 6; j++) for (let i = -6; i < 6; i++) { const P = W.parks.roomOf(i, j); if (P) out.push(P); } return out; };

test('the same seed lays the same parks, and two seeds lay different ones', () => {
  const a = makeWorld(3, 0, { places: false }), b = makeWorld(3, 0, { places: false }), c = world(21), sig = W => rooms(W).map(P => [P.id, P.x, P.z, P.kind, P.tier, P.R0, P.D, P.hc].join(',')).join(';');
  assert.equal(sig(a), sig(b)); assert.notEqual(sig(a), sig(c));
});

test('every seed has a start park: an easy bowl ahead of the spawn (owner, 28 Nov 9:57 PM ET), at most 220 m out, clear of the first kill bowl and of every block', () => {
  for (const s of SEEDS) { const W = world(s), P = W.parks.forced[0]; assert.ok(P, 'seed ' + s + ' has a start park'); assert.equal(P.type, 'bowl');
    const d = d2(P, W.spawn), fx = -Math.sin(W.startYaw), fz = -Math.cos(W.startYaw); assert.ok(((P.x - W.spawn.x) * fx + (P.z - W.spawn.z) * fz) / d > 0.6, 'seed ' + s + ': in the opening view'); assert.ok(d > P.R && d < 230, 'seed ' + s + ' start park ' + d.toFixed(0) + ' m out');
    if (W.killBowl) assert.ok(d2(P, W.killBowl) > W.killBowl.out + P.R0, 'clear of the kill bowl');
    const qx = Math.floor(P.x / Q), qz = Math.floor(P.z / Q); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const B of W.cell(qx + i, qz + j).blocks || []) assert.ok(Math.hypot(B.cx - P.x, B.cz - P.z) > P.R0 + 4, 'no block inside the bowl'); }
});

test('the room grid deals parks to about a third of the cells; until a type has its own builder its card is a bowl or a half pipe', () => {
  const W = world(3); let cards = 0, cells = 0; for (let j = -12; j < 12; j++) for (let i = -12; i < 12; i++) { cells++; if (W.parks.typeOf(i, j)) cards++; }
  assert.ok(cards / cells > 0.25 && cards / cells < 0.4, cards + ' of ' + cells); const T = { bowl: 0, halfpipe: 0 }; for (const P of rooms(W)) T[P.type]++; assert.ok(T.bowl > 5 && T.halfpipe > 5, JSON.stringify(T));
});

test('a bowl is a flat floor at its depth, a wall that steepens to the lip, a level deck, no doors (you drop in and air out), and a lip to grind all the way round', () => {
  for (const s of SEEDS) for (const P of rooms(world(s)).filter(q => q.type === 'bowl').slice(0, 3)) { const W = world(s), pc = W.parks.pieces(P), h = (x, z) => W.baseH(x, z) - P.hc;
    assert.ok(Math.abs(h(P.x, P.z) + P.D) < 0.05, 'floor at the depth');
    assert.ok(pc.coping.length >= 6 && pc.quarters.length === pc.coping.length, 'a lip round the rim: ' + pc.coping.length);
    assert.equal(pc.doors.length, 0, 'a bowl has no doors: you drop in and air out');
    for (const q of pc.coping) { const mx = (q[0] + q[3]) / 2, mz = (q[2] + q[5]) / 2, ox = mx - P.x, oz = mz - P.z, l = Math.hypot(ox, oz); assert.ok(Math.abs(h(mx + ox / l * 1.5, mz + oz / l * 1.5)) < 0.6, 'the deck is level behind the lip'); assert.ok(h(mx - ox / l * 1.2, mz - oz / l * 1.2) < -0.5, 'the wall drops inside the lip'); }
    for (const d of pc.doors) { let worst = 0, prev = h(d.x + d.ux * 3, d.z + d.uz * 3); for (let t = 2; t >= -P.D / 0.3 - 2; t -= 1) { const y = h(d.x + d.ux * t, d.z + d.uz * t); worst = Math.max(worst, Math.abs(y - prev)); prev = y; } assert.ok(worst < 0.75, 'a door ramp is rideable (' + worst.toFixed(2) + ' m a metre)'); } }
});

test('parks never change the ground outside their own footprint, and landmarks sit where they sat without parks', () => {
  const A = world(3), B = makeWorld(3, 0, { parks: false, places: false }); let same = 0, n = 0;
  for (let i = 0; i < 400; i++) { const x = ((i * 7919) % 4000) - 2000, z = ((i * 104729) % 4000) - 2000; if (A.parks.near(x, z, 4).length) continue; n++; if (Math.abs(A.baseH(x, z) - B.baseH(x, z)) < 1e-9) same++; }
  assert.ok(n > 200); assert.equal(same, n);
});

// the bowl rule in the ride: a card that rolls at a park wall is carried to the lip, aired above it, and comes back down; each clean landing banks at once and is one more link of the bowl line
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function ride(seed, k, v, secs, flips = true) {
  const g = new Game(seed, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', card: true, places: false }); g.god = true; g.spawnAcc = -1e9;
  const W = g.map.world, P = W.parks.forced[0], p = g.p, a = k * Math.PI / 8, ex = Math.cos(a), ez = Math.sin(a), R = P.R0 + 3, x = P.x + ex * R, z = P.z + ez * R;
  streamTo(x, z, 120, 6); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vx = -ex * v; p.vz = -ez * v; g.step(1 / 60, { f: 1, r: 0, yaw: Math.atan2(ex, ez) }); const r = p.ride; r.heading = Math.atan2(-ex, -ez); r.speed = v; r.on = true;
  const out = { g, P, airs: 0, links: 0, lineSecs: 0, best: 0, top: -9, banks: [], bails: 0, minSpeed: 99, lineEnds: 0 }; let was = false, flipAt = -1;
  for (let t = 0; t < secs * 60; t++) { const cmd = { f: 1, r: 0, yaw: wrap(r.heading + Math.PI + Math.PI / 1024) }; if (r.vert && !was) { out.airs++; flipAt = t + 2; } was = !!r.vert; if (flips && t === flipAt) { cmd.flip = true; if (flips === 'vary') { const d = out.airs % 4; cmd.f = d === 0 ? 1 : d === 2 ? -1 : 0; cmd.r = d === 1 ? 1 : d === 3 ? -1 : 0; } }       // 'vary': a different flip each air (the stick picks it)
    g.step(1 / 60, cmd); g.drainEvents((type, a0, b0, c0, data) => { if (type === 'banked') out.banks.push(data); if (type === 'lineend') out.lineEnds++; });
    if (r.chain > 0) { out.lineSecs += 1 / 60; out.best = Math.max(out.best, out.lineSecs); } else out.lineSecs = 0; out.links = Math.max(out.links, r.chain || 0); out.mul = Math.max(out.mul || 1, lineMul(r)); if (r.vert) out.top = Math.max(out.top, p.y - P.hc); if (r.bailT > 0) out.bails++; if (p.grounded) out.minSpeed = Math.min(out.minSpeed, r.speed); }
  return out;
}

test('the bowl rule: straight across the start bowl a rider airs above the lip on each wall, banks every landing, and the line pays more a link', () => {
  const o = ride(3, 0, 18, 12, 'vary'), F = o.g.rflow;
  assert.ok(o.airs >= 6, o.airs + ' lip airs in 12 s'); assert.ok(o.top > 0.8 && o.top < 3.2, 'the air peaks above the coping: ' + o.top.toFixed(2) + ' m');
  assert.ok(o.best >= 9 && o.links >= 6, 'one line held ' + o.best.toFixed(1) + ' s, ' + o.links + ' links'); assert.equal(o.bails, 0); assert.ok(o.minSpeed > 8, 'never slow: ' + o.minSpeed.toFixed(1));
  assert.ok(o.banks.length >= 6, 'every landing banked: ' + o.banks.length); assert.ok(o.banks[5] > o.banks[0] * 1.5, 'with a different trick each air the sixth link pays more than the first: ' + o.banks[0] + ' then ' + o.banks[5]);
  assert.ok(F && F.banked > 0 && F.slams >= 6, 'Flow and slams are fed while the line runs');
});

test('the bowl rule: the same trick every air holds the pay, varied tricks cap at x2.5, and the line ends on its own 3.5 s after the last landing', () => {
  const same = ride(3, 0, 18, 14), vary = ride(3, 0, 18, 30, 'vary'); assert.ok(same.banks.length >= 6 && Math.max(...same.banks.slice(1)) <= same.banks[1] * 1.05 + 1, 'a repeated trick does not grow: ' + same.banks.slice(0, 7).join(' '));
  assert.ok(vary.links > 11); const base = same.banks[1], top = Math.max(...vary.banks); assert.ok(top > base * 2, 'varied tricks pay more: base ' + base + ', top ' + top); assert.ok(Math.abs(vary.mul - 2.5) < 1e-9 && same.mul <= 1.0001, 'the pay step: varied ' + vary.mul + ', same ' + same.mul);
  const g = new Game(3, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', card: true }); g.god = true; g.spawnAcc = -1e9; for (let i = 0; i < 30; i++) g.step(1 / 60, { f: 1, r: 0, yaw: 0 });
  const r = g.p.ride; r.chain = 4; r.chainT = 3.5; let t = 0, air = 0; while (r.chain > 0 && t < 900) { g.step(1 / 60, { f: 0, r: 0, yaw: 0 }); t++; if (!g.p.grounded) air++; } t -= air;       // (the timer only runs on the ground)
  assert.ok(t > 180 && t < 260, 'the line ended after ' + (t / 60).toFixed(2) + ' s');
});

test('a half pipe is a flat floor between two walls that rise to a lip with coping, its ends ramp up to the deck, and a rider holding only forward rides it back and forth', async () => {
  for (const s of SEEDS) { const W = world(s), L = rooms(W).filter(q => q.type === 'halfpipe'); assert.ok(L.length, 'seed ' + s + ' has a half pipe');
    for (const P of L.slice(0, 2)) { const h = (u, v) => W.baseH(P.x + u * P.c - v * P.s, P.z + u * P.s + v * P.c) - P.hc, pc = W.parks.pieces(P);
      assert.ok(Math.abs(h(0, 0) + P.D) < 0.05, 'floor at the depth'); for (const sd of [1, -1]) { assert.ok(Math.abs(h(0, sd * (P.B + 1.5))) < 0.3, 'deck level behind the lip'); assert.ok(h(0, sd * (P.B - 1.2)) < -0.5 && h(0, sd * (P.B - 1.2)) > h(0, sd * (P.B - 3)), 'the wall steepens to the lip'); }
      let worst = 0, prev = h(-P.A - 2, 0); for (let u = -P.A - 1; u <= P.A + 2; u += 1) { const y = h(u, 0); worst = Math.max(worst, Math.abs(y - prev)); prev = y; } assert.ok(worst < 0.75, 'the end ramps are rideable: ' + worst.toFixed(2));
      assert.ok(pc.coping.length >= 8 && pc.quarters.length === pc.coping.length && pc.doors.length === 2); } }
  const { execFileSync } = await import('node:child_process'), out = execFileSync('node', ['tools/holdbot.mjs', '21', '3'], { encoding: 'utf8' });
  assert.match(out, /failed 0/, out);
});

test('the open land is ground, groves and built places (owner, 28 Nov 9:57 PM ET): no loose kicker, ledge, rail, quarter pipe, beam, plateau or camp outside the parks, the kill bowl and the gym', () => {
  for (const s of SEEDS) { const W = world(s), sp = W.spawn, KB = W.killBowl; assert.equal(W.school.length, 0); assert.equal(W.wonder, null);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const D = W.dressCell(Math.floor(sp.x / Q) + i, Math.floor(sp.z / Q) + j), inKB = q => KB && Math.hypot(q[0] - KB.x, q[2] - KB.z) < KB.out + 40;
      for (const k of ['kickers', 'ledges', 'poles', 'quarters']) assert.equal(D[k].filter(q => !inKB(q)).length, 0, 'seed ' + s + ' ' + k); assert.equal(D.logs.length, 0); assert.equal((D.camps || []).length, 0); assert.equal(D.parkPots.length, 0); }
    assert.equal(W.climbOf(Math.floor(sp.x / Q) + 3, Math.floor(sp.z / Q)), null); }
});

// the skate places (owner, 29 Nov 10:30 AM ET): built places from the map's own buildings replace the bare bowls on the desert
test('every desert seed has a start place ahead of the spawn, clear of the kill bowl and every block, and the grid deals all three places', () => {
  for (const s of SEEDS) { const W = makeWorld(s, 0, {}), P = W.parks.forced[0]; assert.ok(P && P.type === 'place', 'seed ' + s + ' start place');
    const d = d2(P, W.spawn); assert.ok(d > 40 && d < 260, 'seed ' + s + ' start place ' + d.toFixed(0) + ' m out'); if (W.killBowl) assert.ok(d2(P, W.killBowl) > W.killBowl.out + P.R0, 'clear of the kill bowl');
    const qx = Math.floor(P.x / Q), qz = Math.floor(P.z / Q); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const B of W.cell(qx + i, qz + j).blocks || []) assert.ok(Math.hypot(B.cx - P.x, B.cz - P.z) > P.R0 + 4, 'no block inside the place');
    const kinds = new Set(); for (let j = -9; j < 9; j++) for (let i = -9; i < 9; i++) { const R = W.parks.roomOf(i, j); if (R && R.type === 'place') kinds.add(R.kind); } for (const k of ['aqueduct', 'baths', 'temple']) assert.ok(kinds.has(k), 'seed ' + s + ' deals ' + k); }
});
