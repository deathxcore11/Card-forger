// The desert sky arena as the owner's brief (1 Dec) and the approved sketch have it (data/parks/desert-sky.js, sim/sky.js), ridden with the real physics:
// 1. The layout: one closed ring of half pipe, the coping a circle 60 m from the middle all the way round (no gap, no seam), an invisible wall over it all
//    the way round, the floor flat and clean for the boss fight but for the dais, the altar and the eight pillars.
// 2. Wall to wall: from the floor at 12 points round the ring, straight at the pipe with the crouch held: up the wall, off the lip, back down inside, no bail.
// 3. Airing out hard (the stick forward up the wall, at 14 and 26 m/s, at 8 points) and thrown at the wall (26 m/s, square and glancing): turned back in
//    every time, never out past the coping, never stuck on the wall (back on the ground and rolling inside 4 s); the control throw with the wall
//    taken away goes out.
// 4. The coping grinds all the way round: dropped on it at 8 points (every other one going the other way), the grind runs on over the pieces, and over the loop's seam both ways.
// 5. The altar and its dais: the banks are ridden up and over; the altar stone is solid (ridden at, the card never ends inside it).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mk, run, STEP, I } from './ride-rig.mjs';
import { heightAt } from '../src/sim/terrain.js';
import { skyArm, enterSky, SKY } from '../src/sim/sky.js';
import { SKY_FLOOR, SKY_COPE, SKY_R, SKY_PILLARS, SKY_DAIS, SKY_PIPE } from '../src/data/parks/desert-sky.js';
import { newCombo } from '../src/sim/ride.js';

function arena() {
  const g = mk({ difficulty: 'hard' }); run(g, 2); skyArm(g, g.p.x, g.p.z); assert.ok(enterSky(g), 'up to the sky');
  const S = g.sky; for (const o of g.sp) o.alive = false; g.sp = []; g.court = null; S.state = 'idle';       // the arena alone: no boss, no seals, no card home (only the catch runs)
  const p = g.p, r = p.ride, floor = SKY.deck + SKY_FLOOR;
  const put = (u, v, face, speed, up, vy) => { p.x = S.cx + u; p.z = S.cz + v; p.y = heightAt(p.x, p.z) + (up || 0); p.grounded = !up; p.vy = vy || 0; p.vx = Math.cos(face) * speed; p.vz = Math.sin(face) * speed;
    Object.assign(r, { on: true, speed, heading: Math.atan2(Math.cos(face), Math.sin(face)), combo: newCombo(), bailT: 0, vert: false, vertPark: false, vertOut: undefined, wall: null, grind: null, manual: false, crouch: 0, spin: 0, flipT: 0 }); if (up) { r.airT = 0.3; r.lastLandVy = 0; } };
  const rad = () => Math.hypot(p.x - S.cx, p.z - S.cz);
  return { g, S, p, r, put, rad, floor };
}
// step and watch: each landing (radius, height over the floor), the furthest out the card got, bails, how long since it last touched down
function watch(A, n, cmd, stop) {
  const { g, p } = A, out = { lands: [], bails: [], far: 0, catches: 0, airLong: 0 };
  let was = p.grounded, air = 0;
  for (let k = 0; k < n; k++) {
    g.step(STEP, cmd(k)); g.drainEvents(ty => { if (ty === 'bailed') out.bails.push(k); if (ty === 'skycatch') out.catches++; });
    const rr = A.rad(); if (rr > out.far) out.far = rr;
    if (!p.grounded) { air += STEP; if (air > out.airLong) out.airLong = air; } else air = 0;
    if (!was && p.grounded) { out.lands.push({ r: +rr.toFixed(2), y: +(p.y - A.floor).toFixed(2) }); if (stop && stop(out)) break; }
    was = p.grounded;
  }
  return out;
}
const toWall = A => () => ({ f: 0, r: 0, yaw: A.r.heading + Math.PI, jump: true });

test('the layout: one closed ring of pipe 120 m across with no gap, the invisible wall over all of it, a flat clean floor', () => {
  const A = arena(), { S, floor } = A, H = (u, v) => heightAt(S.cx + u, S.cz + v);
  let lipLo = 1e9, lipHi = -1e9, wallLo = 1e9, deckLo = 1e9;
  for (let k = 0; k < 720; k++) { const a = k / 720 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    const lip = H(c * (SKY_COPE - 0.05), s * (SKY_COPE - 0.05)); lipLo = Math.min(lipLo, lip); lipHi = Math.max(lipHi, lip);
    wallLo = Math.min(wallLo, H(c * (SKY_COPE + 0.8), s * (SKY_COPE + 0.8)));
    deckLo = Math.min(deckLo, H(c * (SKY_COPE + 2), s * (SKY_COPE + 2))); }
  assert.ok(lipLo > floor + SKY_PIPE.H - 0.8 && lipHi - lipLo < 0.15, 'the pipe stands the same at its lip all the way round, 5 cm in from the coping (' + (lipLo - floor).toFixed(2) + ' to ' + (lipHi - floor).toFixed(2) + ' m): no gap');
  assert.ok(wallLo >= floor + SKY_PIPE.H + SKY_PIPE.wall - 0.01, 'the invisible wall stands over the coping all the way round (lowest ' + (wallLo - floor).toFixed(1) + ' m over the floor)');
  assert.ok(deckLo > floor, 'the deck behind it all the way round');
  assert.equal(H(SKY_R + 1, 0), SKY.void, 'sky past the deck');
  // the floor: flat to the foot of the pipe, but for the dais, the altar and the pillars
  let bumps = 0, cells = 0; const off = (u, v) => Math.abs(u) + Math.abs(v) < SKY_DAIS.r + 2.2 * SKY_DAIS.H + 0.7 + 1.2 || SKY_PILLARS.some(([pu, pv]) => Math.abs(u - pu) < 1.7 && Math.abs(v - pv) < 1.7);
  for (let u = -52; u <= 52; u += 1) for (let v = -52; v <= 52; v += 1) { if (u * u + v * v > 52 * 52 || off(u, v)) continue; cells++; if (Math.abs(H(u, v) - floor) > 1e-6) bumps++; }
  assert.equal(bumps, 0, 'the floor is flat: ' + bumps + ' of ' + cells + ' cells off it');
  assert.ok(Math.abs(H(0, 0) - (floor + SKY_DAIS.H + 2)) < 0.01, 'the altar stone stands on the dais in the middle');
  for (const [u, v] of SKY_PILLARS) assert.ok(H(u, v) > floor + 8, 'a pillar at ' + u + ', ' + v);
  // the ride reads the arena's own ground: the pipe's arc and the wall over its coping
  assert.ok(S.parks && S.parks.surface(S.cx + 57, S.cz).arc, 'the pipe is ridden along its arc');
  assert.ok(S.parks.surface(S.cx + SKY_COPE + 0.8, S.cz).fence, 'the invisible wall turns the card back in');
  assert.ok(S.rails.filter(q => q[6] === 'coping').length > 200 && S.rails.quarters.length > 200, 'the coping all round is grind lines and vert lines');
});

test('wall to wall: from the floor at 12 points round the ring, up the pipe, off the lip and back inside, never out, no bail', t => {
  for (let k = 0; k < 12; k++) {
    const A = arena(), a = k / 12 * 2 * Math.PI + 0.13; A.put(Math.cos(a) * 44, Math.sin(a) * 44, a, 14);
    const o = watch(A, 60 * 12, toWall(A), x => x.lands.length >= 3);
    assert.deepEqual(o.bails, [], 'no bail at ' + k); assert.equal(o.catches, 0, 'never caught falling'); assert.ok(o.lands.length >= 3, k + ': three wall touches ' + JSON.stringify(o.lands));
    t.diagnostic(k + ': ' + JSON.stringify(o.lands) + ' furthest ' + o.far.toFixed(2));
    assert.ok(o.far < SKY_COPE + 0.35, k + ': never behind the coping (furthest out ' + o.far.toFixed(2) + ' m)');
  }
});

test('airing out hard is turned back in by the wall at every point tried, never escapes, never sticks', t => {
  const fwd = A => { let y0 = A.p.y; return () => { const up = A.p.grounded && A.p.y - A.floor > 1.8 && A.p.y > y0 + 1e-4; y0 = A.p.y; return { f: up ? 1 : 0, r: 0, yaw: A.r.heading + Math.PI, jump: true }; }; };
  const res = [];
  for (const v of [14, 26]) for (let k = 0; k < 8; k++) {
    const A = arena(), a = k / 8 * 2 * Math.PI + 0.31; A.put(Math.cos(a) * 46, Math.sin(a) * 46, a, v);
    const o = watch(A, 60 * 8, fwd(A), x => x.lands.length >= 1);
    res.push(v + '@' + k + ' out to ' + o.far.toFixed(2) + ' land r ' + (o.lands[0] ? o.lands[0].r : '-'));
    assert.deepEqual(o.bails, [], v + ' m/s at ' + k + ': no bail'); assert.equal(o.catches, 0);
    assert.ok(o.lands.length === 1 && o.lands[0].r < SKY_COPE && o.far < SKY_COPE + 1.2, v + ' m/s at ' + k + ': fell back inside ' + JSON.stringify(o.lands) + ', furthest ' + o.far.toFixed(2));
  }
  t.diagnostic(res.join('; '));
  { const A = arena(), sw = A.S.P.parts.find(q => q.sw && q.sw.pro === 'quarter'), a = 0.7; sw.fence = 0;       // the control: the same throw with the wall taken away leaves the arena
    A.put(Math.cos(a) * 58.5, Math.sin(a) * 58.5, a, 26, 7.5, 4); const o = watch(A, 60 * 3, () => ({ f: 0, r: 0, yaw: A.r.heading + Math.PI }));
    t.diagnostic('control, no wall: out to ' + o.far.toFixed(1) + ' m, caught ' + o.catches); assert.ok(o.far > SKY_COPE + 3, 'without the wall the throw goes out (' + o.far.toFixed(1) + ')'); }
  for (const ang of [0, 0.5, 1.0]) for (let k = 0; k < 4; k++) {       // thrown out over the coping at 26 m/s, square and glancing
    const A = arena(), a = k / 4 * 2 * Math.PI + 0.7; A.put(Math.cos(a) * 58.5, Math.sin(a) * 58.5, a + ang, 26, 7.5, 4);
    const o = watch(A, 60 * 6, () => ({ f: 0, r: 0, yaw: A.r.heading + Math.PI }), x => x.lands.length >= 1);
    assert.ok(o.lands.length === 1 && o.lands[0].r < SKY_COPE && o.far < SKY_COPE + 1.2, 'thrown at ' + ang + ' rad off square at ' + k + ': back inside ' + JSON.stringify(o.lands) + ', furthest ' + o.far.toFixed(2));
    assert.deepEqual(o.bails, [], 'no crash on the invisible wall'); assert.ok(o.airLong < 4, 'never held in the air on the wall (' + o.airLong.toFixed(2) + ' s)');
    // never stuck: rolling on inside afterwards
    t.diagnostic('thrown ' + ang + '@' + k + ': out to ' + o.far.toFixed(2) + ', land r ' + (o.lands[0] ? o.lands[0].r : '-') + ', longest air ' + o.airLong.toFixed(2) + ' s');
    const after = watch(A, 60 * 2, () => ({ f: 0, r: 0, yaw: A.r.heading + Math.PI }));
    assert.ok(A.rad() < SKY_COPE && A.r.speed > 1, 'still rolling inside after (' + A.r.speed.toFixed(1) + ' m/s at r ' + A.rad().toFixed(1) + ')'); void after;
  }
});

test('the coping grinds all the way round: dropped on it at 8 points, the grind runs on over the pieces', t => {
  const runs = [];
  for (let k = 0; k < 8; k++) {
    const A = arena(), { S, p, r } = A, a = k / 8 * 2 * Math.PI + 0.05, R0 = SKY_COPE - 0.15;
    A.put(Math.cos(a) * R0, Math.sin(a) * R0, a + (k & 1 ? -1 : 1) * Math.PI / 2, 12, 1, -1); p.y = A.floor + SKY_PIPE.H + 0.16 + 0.6;
    let t = 0, pieces = new Set(), arc = 0, last = null;
    for (let i = 0; i < 60 * 4; i++) { A.g.step(STEP, { f: 0, r: 0, yaw: r.heading + Math.PI, grind: i < 20 }); A.g.drainEvents(() => {}); if (r.grind) { t += STEP; pieces.add(r.grind.s.slice(0, 6).join(',')); const an = Math.atan2(p.z - S.cz, p.x - S.cx); if (last !== null) { let d = an - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; arc += Math.abs(d); } last = an; } else last = null; }
    runs.push({ k, t: +t.toFixed(2), pieces: pieces.size, m: +(arc * SKY_COPE).toFixed(1) });
  }
  // across the loop's seam (its first point, half a step round from +u), both ways round: the grind runs on over it
  const seam = 0.5 / SKY_PIPE.n * 2 * Math.PI;
  for (const dir of [1, -1]) { const A = arena(), { S, p, r } = A, a = seam - dir * 0.15, R0 = SKY_COPE - 0.15;
    A.put(Math.cos(a) * R0, Math.sin(a) * R0, a + dir * Math.PI / 2, 12, 1, -1); p.y = A.floor + SKY_PIPE.H + 0.16 + 0.6;
    let lo = 9, hi = -9, gt = 0; for (let i = 0; i < 60 * 2; i++) { A.g.step(STEP, { f: 0, r: 0, yaw: r.heading + Math.PI, grind: i < 20 }); A.g.drainEvents(() => {}); if (r.grind) { gt += STEP; const an = Math.atan2(p.z - S.cz, p.x - S.cx); lo = Math.min(lo, an); hi = Math.max(hi, an); } }
    runs.push({ seam: dir, t: +gt.toFixed(2), from: +lo.toFixed(3), to: +hi.toFixed(3) }); assert.ok(gt > 1 && lo < seam - 0.02 && hi > seam + 0.02, 'ground over the seam going ' + (dir > 0 ? 'round' : 'back') + ': ' + JSON.stringify(runs[runs.length - 1])); }
  t.diagnostic(JSON.stringify(runs));
  for (const q of runs.filter(q => q.k !== undefined)) assert.ok(q.t > 1.2 && q.pieces >= 4 && q.m > 10, 'ground the coping at ' + q.k + ': ' + JSON.stringify(q));
});

test('the altar: the dais banks are ridden up and over, the altar stone is solid', () => {
  { const A = arena(); A.put(0, -30, Math.PI / 2 + 0.35, 12); let top = 0;
    const o = watch(A, 60 * 5, k => { if (A.p.y - A.floor > top) top = A.p.y - A.floor; return { f: 1, r: 0, yaw: A.r.heading + Math.PI }; });
    assert.deepEqual(o.bails, [], 'no bail over the dais'); assert.ok(top > SKY_DAIS.H - 0.05, 'up on the dais (' + top.toFixed(2) + ' m)'); }
  for (const face of [Math.PI / 2, 0, -Math.PI / 2 + 0.1]) { const A = arena(), from = face + Math.PI; A.put(Math.cos(from) * 16, Math.sin(from) * 16, face, 10);
    let inside = 0; watch(A, 60 * 4, () => { const u = A.p.x - A.S.cx, v = A.p.z - A.S.cz; if (Math.abs(u) < 1.5 && Math.abs(v) < 1.0 && A.p.y < A.floor + SKY_DAIS.H + 1.9) inside++; return { f: 1, r: 0, yaw: A.r.heading + Math.PI }; });
    assert.equal(inside, 0, 'never inside the altar stone, ridden at from ' + face.toFixed(2)); }
});
