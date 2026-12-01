// The test park (?test=test-park; owner, 1 Dec 2026: "the ramps are small and feel bad ... very janky and poorly put together"): one park for the feel of the ride.
// 1. Sizes: every skate piece meets the minimums that come from the card's own cruise speed (gen/world/places.js sizeRules), and the desert's rooms are counted against the same rules.
// 2. The world: the park alone on level sand, no enemies, no summons, no offers.
// 3. Seams: every transition meets its deck and its floor level, the spine has no slot at its crest, the sand round the pieces is flat.
// 4. The ride: a pad-style bot (test/parkbot.js) rides the four lines from the start deck and back to it: no stall, no bail, real airs off the quarters, the grinds, a manual, a transfer, a wall ride.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { enemyCount } from '../src/sim/enemies.js';
import { makePlace, sizeRules, placeSizes, sizeFaults, placeSpec } from '../src/gen/world/places.js';
import { PARK_FILES } from '../src/data/parks/index.js';
import { PLANS } from '../src/data/plans/index.js';
import { SHAPES } from '../src/data/shapes/desert.js';
import { FEEL } from '../src/data/feel.js';
import { makeBot, LINES } from './parkbot.js';

const RULES = sizeRules(FEEL.ride.cruise), DT = 1 / 60;
const mk = () => { const g = new Game(5, { duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true, test: { id: 'test-park', husks: 0 } }); for (let i = 0; i < 3; i++) g.step(DT, { f: 0, r: 0, yaw: Math.PI }); return g; };
const parkOf = g => g.map.world.parks.byId['test-park'];
const at = (P, u, v) => { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; streamTo(x, z, 8, 1); return heightAt(x, z) - P.hc; };

test('sizes: every piece of the test park meets the minimums set by the cruise speed', () => {
  const P = makePlace('test-park', () => 0.5, {}), S = placeSizes(P), F = sizeFaults(P, RULES);
  assert.deepEqual(F, [], 'under size: ' + F.join('; '));
  const n = k => S.filter(s => s.kind === k).length; assert.ok(n('quarter') >= 6 && n('pool') >= 2 && n('mound') >= 3 && n('stairs') >= 1 && n('rail') >= 4 && n('ledge') >= 4, 'the park holds every piece');
  const big = S.filter(s => s.kind === 'quarter' && s.H >= 5); assert.ok(big.length >= 4 && big.every(q => q.run >= 0.55 * RULES.cruise), 'the main quarters are ridden for over half a second at cruise');
  const sp = placeSpec('test-park'), qs = sp.ops.filter(o => o[0] === 'quarter' && o[8] === 5).map(o => [o[2], o[4]]).sort((a, b) => a[0] - b[0]);       // the flat between two facing transitions: 1.5 s at cruise or more
  const flats = []; for (let i = 0; i + 1 < qs.length; i++) flats.push(qs[i + 1][0] - qs[i][1]); assert.ok(Math.max(...flats) >= 2.5 * RULES.cruise, 'the half pipe has ' + Math.max(...flats).toFixed(0) + ' m of flat: room for a manual');
  const pool = S.filter(s => s.kind === 'pool').sort((a, b) => b.span - a.span)[0]; assert.ok(pool.span >= 4 * RULES.cruise && pool.depth[1] >= 5 && pool.depth[0] < pool.depth[1], 'the bowl is deep and wide with a shallow end');
});

test('sizes: the desert rooms against the same rules (the count may only go down)', t => {
  const planned = new Set(PLANS.desert.places.map(p => p[0])), bad = []; let rooms = 0, pieces = 0;
  for (const sp of PARK_FILES.desert) { if (!planned.has(sp.id)) continue; rooms++; const P = makePlace(sp.id, () => 0.5, { shapeOf: id => SHAPES[id] }), F = sizeFaults(P, RULES).filter(f => !/^(rail|ledge)/.test(f)); pieces += F.length; if (F.length) bad.push(sp.id.replace('desert-', '') + ':' + F.length); }
  t.diagnostic(bad.length + ' of ' + rooms + ' rooms hold a transition, bowl, bank or stair under size (' + pieces + ' pieces): ' + bad.join(' '));
  assert.ok(rooms >= 100); assert.ok(bad.length <= 72 && pieces <= 285, bad.length + ' rooms, ' + pieces + ' pieces under size');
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
  for (const o of sp.ops) if (o[0] === 'quarter') { const [, u0, v0, u1, v1, , dir, y0, H] = o, lip = dir > 0 ? v1 : v0, foot = dir > 0 ? v0 : v1;       // (the park's quarters all run along v)
    for (let u = u0 + 1; u < u1; u += 5) { const top = at(P, u, lip - dir * 0.02), fl = at(P, u, foot - dir * 0.4), near = at(P, u, foot + dir * 0.3); if (Math.abs(top - (y0 + H)) > 0.08) bad.push('lip at u ' + u + ' v ' + lip.toFixed(1) + ': ' + top.toFixed(2)); if (Math.abs(fl - y0) > 0.03 || near - y0 > 0.06) bad.push('foot at u ' + u + ' v ' + foot.toFixed(1) + ': ' + fl.toFixed(2) + ', ' + near.toFixed(2)); } }
  for (let u = -108; u <= -76; u += 0.5) { let top = -9; for (let v = -12.6; v <= -11.4; v += 0.1) top = Math.max(top, at(P, u, v)); if (top < 3.6 - 0.1) bad.push('spine crest at u ' + u + ': ' + top.toFixed(2)); }
  for (const [u, v] of [[0, -52], [0, 0], [-56, 0], [-56, -60], [60, -4], [92, -20], [64, 20], [-50, 70], [0, 94], [100, 100], [-120, -100], [50, -70]]) if (Math.abs(at(P, u, v)) > 0.03) bad.push('floor at ' + u + ', ' + v + ': ' + at(P, u, v).toFixed(2));
  for (let a = 0; a < 6.28; a += 0.2) { const u = 36 + Math.cos(a) * 19.5, v = 30 + Math.sin(a) * 19.5; if (Math.hypot(u - 10, v - 50) < 21) continue; if (Math.abs(at(P, u, v)) > 0.03) bad.push('bowl deck at ' + u.toFixed(0) + ', ' + v.toFixed(0)); }
  // no step anywhere on the three lanes' centre lines except where a piece is built to have one (0.25 m samples: a rise over 0.5 m in one sample is a wall)
  const steps = []; for (const [u, v0, v1] of [[0, -100, 20], [-92, -46, 86], [85, -50, 2]]) { let h0 = at(P, u, v0); for (let v = v0 + 0.25; v <= v1; v += 0.25) { const h = at(P, u, v); if (Math.abs(h - h0) > 0.5) steps.push(u + ', ' + v + ': ' + (h - h0).toFixed(2)); h0 = h; } }
  assert.deepEqual(bad, [], bad.slice(0, 8).join('; ')); assert.deepEqual(steps.filter(s => !/^-92, (-12|-11\.75|30|40|88)/.test(s)), [], 'a step on a lane: ' + steps.join('; '));
});

for (const name of ['middle', 'east', 'west', 'wall']) test('the ride: the ' + name + ' line from the start deck and home again, pad style', () => {
  const g = mk(), P = parkOf(g), B = makeBot(g, P, heightAt, LINES[name]), bails = []; let n = 0, grindT = 0, grindMax = 0, manT = 0;
  while (!B.done && n++ < 60 * 150) { g.step(DT, B.step(DT)); const r = g.p.ride; if (r.grind) { grindT += DT; if (grindT > grindMax) grindMax = grindT; } else if (g.p.grounded) grindT = 0; if (r.manual) manT += DT; g.drainEvents((ty, a, b, c, d) => { if (ty === 'bailed') bails.push(d + ' at ' + B.t.toFixed(1) + ' s (' + (B.cur && B.cur.n) + ')'); }); }
  const L = B.log, ev = L.map(c => c.ev.join(' ')).join(' '), airs = [].concat(...L.map(c => c.air)), stuck = L.filter(c => /TIMEOUT/.test(c.end)).map(c => c.n + ': ' + c.end);
  assert.ok(B.done, 'the line ends'); assert.deepEqual(stuck, [], 'stalled'); assert.deepEqual(bails, [], 'bailed');
  assert.ok(Math.abs(g.p.y - P.hc - 5) < 0.3 && Math.abs(g.p.x - P.x) < 16 && g.p.ride.speed > 12, 'home on the start deck at speed: y ' + (g.p.y - P.hc).toFixed(1) + ', ' + g.p.ride.speed.toFixed(1) + ' m/s');
  if (name === 'middle') { assert.ok(airs.filter(a => a >= 0.8).length >= 4, 'four real airs off the bowl walls: ' + airs); assert.match(ev, /Transfer/); }
  if (name === 'west') { assert.ok(airs.filter(a => a >= 0.8).length >= 6, 'six real airs off the quarters and the spine: ' + airs); assert.match(ev, /Lip Air/); assert.equal(L.find(c => /spine: transfer/.test(c.n)).end, 'reached', 'over the spine'); }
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
