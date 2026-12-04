// The desert's skate places (bug from the player, 1 Dec 2026: "the bowls glitch with the ground and it is easy to get stuck inside"). The standing rule: no slope ever traps the rider;
// bowls are carved into the ground, pieces sit level and sunk in. Two checks on every bowl (pool) of every room of the hand-built desert, sim only:
// 1. the ground the sim rides inside a bowl is the bowl's own surface at that point, never above it (the sim used to read each 1 m cell at its middle, so on a 62 degree wall the
//    ground stood up to about a metre over the drawn wall on one side of every cell and the card sank into it);
// 2. a rider who drops into a bowl and then steers for the way out with the jump held (the Transfer: the crouch with the stick forward or out over the lip) is out on the deck within EXIT_S seconds, from every side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { PLANS } from '../src/data/plans/index.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { poolDepthAt, evalLocal, toWorld, toLocal, MODE_SIM } from '../src/gen/world/places.js';

const EXIT_S = 20, T_POOL = 6;
const mk = () => { const g = new Game(5, { duelist: 'kael', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true }); g.god = true; g.spawnAcc = -1e9; return g; };
const bowls = W => { const out = []; for (const [id] of PLANS.desert.places) { const P = W.parks.byId[id], pools = P.parts.filter(p => p.t === T_POOL); if (pools.length) out.push({ P, pools }); } return out; };

test('inside every desert bowl the sim rides the bowl surface itself: no ground stands above it anywhere in its footprint', () => {
  const g = mk(), L = bowls(g.map.world); assert.ok(L.length >= 30, L.length + ' rooms with bowls'); let n = 0, bad = 0, worst = 0, at = '';
  for (const { P, pools } of L) for (const pool of pools) for (let u = Math.ceil(pool.u0); u <= pool.u1; u += 1) for (let v = Math.ceil(pool.v0); v <= pool.v1; v += 1) for (const [a, b] of [[0.2, 0.2], [0.8, 0.5], [0.5, 0.8]]) {
    const pu = u + a, pv = v + b; if (poolDepthAt(pool, pu, pv) <= 0.2 || pu < -P.A || pu > P.A || pv < -P.B || pv > P.B) continue;       // (a few lobes reach past a room's edge: there the land is the room's skirt, not its bowl)
    const surf = evalLocal(P, pu, pv, MODE_SIM).h, [x, z] = toWorld(P, pu, pv); streamTo(x, z, 8, 1); const e = heightAt(x, z) - P.hc - surf; n++;
    if (e > 0.05) { bad++; if (e > worst) { worst = e; at = P.id + ' u ' + pu.toFixed(1) + ' v ' + pv.toFixed(1); } } }
  assert.ok(n > 20000, n + ' points'); assert.equal(bad, 0, bad + ' of ' + n + ' points stand above the bowl, up to ' + worst.toFixed(2) + ' m (' + at + ')');
});

test('a rider who drops into any desert bowl and heads for the deck with the jump held is out within ' + EXIT_S + ' s, from every side', () => {
  const g = mk(), W = g.map.world, p = g.p, fails = []; let runs = 0, entered = 0;
  for (const { P, pools } of bowls(W)) for (const pool of pools) {
    let best = -1e9, bu = 0, bv = 0; for (let u = Math.ceil(pool.u0); u <= pool.u1; u++) for (let v = Math.ceil(pool.v0); v <= pool.v1; v++) { const s = poolDepthAt(pool, u, v); if (s > best) { best = s; bu = u; bv = v; } }       // the bowl's deepest middle
    for (let k = 0; k < 8; k += 2) { const a = k * Math.PI / 4, du = Math.cos(a), dv = Math.sin(a); let m = 0; while (poolDepthAt(pool, bu + du * m, bv + dv * m) > 0 && m < 200) m += 0.25;
      const [sx, sz] = toWorld(P, bu + du * (m + 3), bv + dv * (m + 3)), [cx, cz] = toWorld(P, bu, bv), el = Math.hypot(cx - sx, cz - sz), hx = (cx - sx) / el, hz = (cz - sz) / el;       // start on the deck 3 m past the rim, rolling in toward the middle
      streamTo(sx, sz, 200, 4); p.x = sx; p.z = sz; p.y = heightAt(sx, sz); p.vx = hx * 12; p.vz = hz * 12; p.vy = 0; p.grounded = true;
      g.step(1 / 60, { f: 0, r: 0, yaw: Math.atan2(-hx, -hz) }); const r = p.ride; Object.assign(r, { on: true, heading: Math.atan2(hx, hz), speed: 12, bailT: 0, vert: false, wall: null, grind: null, loop: null, manual: false, stickOn: false, climbTop: undefined });
      let inside = false, out = -1, lat = null, px = p.x, pz = p.z, lift = false; runs++;
      for (let t = 0; t < 60 * (EXIT_S + 1); t++) {
        if (!p.grounded) lat = null; else if (lat === null) lat = r.heading + Math.PI; if (t % 60 === 0) { if (t > 60 * 9 && p.grounded && Math.hypot(p.x - px, p.z - pz) < 1) lat += 2; px = p.x; pz = p.z; }       /* (pressed against a stone card or a trunk on the floor for a second: steer off it) */ lift = p.grounded && r.speed === 0 && !lift;       /* (braked to a stop: the stick let go for a tick, then pushed again, turns the card on the spot and pushes off: the true stop, 1 Dec) */ g.step(1 / 60, t < 60 ? { f: 1, r: 0, yaw: Math.atan2(-hx, -hz) } : t < 60 * 9 ? { f: p.grounded && !lift ? 1 : 0, r: 0, yaw: Math.atan2(hx, hz), jump: !lift } : { f: p.grounded && !lift ? 1 : 0, r: 0, yaw: lat, jump: !lift });       // a second rolling in, then the stick toward the way it came (the camera behind the rider) and the jump held. Hands off the stick in the air: since the lip rule (1 Dec: the crouch alone never leaves a ramp, only the stick held forward or out over the lip with it does) a stick held sideways to a wall keeps the card in, so the rider lets go over each lip and steers for the way out again on the ground. In a bowl too small to carve round in (walls a few metres apart, 3 of 173 runs) that leaves the card going wall to wall across the way out, so after 8 s of it the rider does what the rule asks: the stick forward along the travel (the way the card came down, held until the next lip), into the next wall
        const [u, v] = toLocal(P, p.x, p.z), sd = Math.max(...pools.map(q => poolDepthAt(q, u, v)));
        if (sd > 1) inside = true; if (inside && sd < -1 && (p.y > P.hc + pool.y0 - 0.5 || Math.abs(u) > P.A || Math.abs(v) > P.B)) { out = t / 60; break; }
        if (inside && r.grind && sd < 0.5 && p.y > P.hc + pool.y0 - 0.5) { out = t / 60; break; } }       // out: on the deck round the bowl, or gone from the room, or up on the lip grinding its coping at deck height (4 Dec: a rider who rode the coping for the rest of the 20 s was counted as stuck; they are out of the bowl and step off either way)
      if (inside) entered++; if (inside && (out < 0 || out > EXIT_S)) fails.push(P.id + ' bowl ' + pools.indexOf(pool) + ' from ' + (k * 45) + ' deg'); } }
  assert.ok(entered > runs * 0.9, entered + ' of ' + runs + ' runs got into their bowl'); assert.deepEqual(fails, [], fails.length + ' of ' + entered + ' riders stuck in a bowl');
});
