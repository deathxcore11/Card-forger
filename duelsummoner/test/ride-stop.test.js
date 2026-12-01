// The true stop (1 Dec): the stick back is the brake, smoothly down to nothing, and the card stays stopped, facing the way it was going, while the stick is back or let go: no kick turn, no nudge
// back up to a walk. Let go, the card keeps rolling; forward from a stop pushes off. To turn from a stop: let go and push the stick the new way, the card pivots on the spot, then pushes off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';

const DT = 1 / 60;
// on the flat floor of the test park's lane, heading north (stick forward is yaw = heading + pi: the camera behind the rider)
const mk = speed => { const g = new Game(5, { duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true, test: { id: 'test-park', husks: 0 } }); for (let i = 0; i < 3; i++) g.step(DT, { f: 0, r: 0, yaw: Math.PI });
  const P = g.map.world.parks.byId['test-park'], p = g.p, r = p.ride, u = -60, v = -40, x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; streamTo(x, z, 8, 1);
  p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vy = 0; r.on = true; r.speed = speed; r.heading = Math.atan2(-P.s, P.c); return { g, p, r, h0: r.heading }; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

test('the stick back from 14 m/s brakes to a stop and the card stays stopped for 2 s, facing the same way; let go, it still stays', () => {
  const { g, p, r, h0 } = mk(14), back = { f: -1, r: 0, yaw: h0 + Math.PI }; let t = 0, last = 14, up = 0, brakeMax = 0;
  while (r.speed > 0 && t < 3) { g.step(DT, back); t += DT; if (r.speed > last + 1e-9) up++; last = r.speed; brakeMax = Math.max(brakeMax, r.brake); }
  assert.ok(r.speed === 0 && t < 1.5, 'stopped in ' + t.toFixed(2) + ' s'); assert.equal(up, 0, 'the speed only falls: no nudge back up on the way down'); assert.ok(brakeMax > 0.9, 'the pose is told of the brake: ' + brakeMax.toFixed(2));
  const x = p.x, z = p.z; for (let i = 0; i < 120; i++) { g.step(DT, back); assert.equal(r.speed, 0, 'still stopped ' + (i * DT).toFixed(2) + ' s on'); }
  assert.ok(r.on && r.stopped === true, 'on the card, and the pose is told it stands still'); assert.ok(Math.abs(wrap(r.heading - h0)) < 0.02, 'no kick turn: facing the way it was going'); assert.ok(Math.hypot(p.x - x, p.z - z) < 0.01, 'it has not moved');
  for (let i = 0; i < 120; i++) { g.step(DT, { f: 0, r: 0, yaw: h0 + Math.PI }); assert.equal(r.speed, 0, 'the stick let go: still stopped'); }
  assert.ok(Math.abs(wrap(r.heading - h0)) < 0.02 && r.brake < 0.05);
});

test('the stick let go at 12 m/s: the card rolls on above 8 m/s for 4 s and more', () => {
  const { g, r, h0 } = mk(12); let low = 99; for (let i = 0; i < 60 * 4.5; i++) { g.step(DT, { f: 0, r: 0, yaw: h0 + Math.PI }); low = Math.min(low, r.speed); }
  assert.ok(low > 8, 'the slowest it rolled: ' + low.toFixed(1) + ' m/s');
});

test('from a stop the stick forward pushes off to 8.5 m/s within 1.5 s, in push strokes; the stick a new way pivots on the spot first', () => {
  const { g, p, r, h0 } = mk(14), back = { f: -1, r: 0, yaw: h0 + Math.PI }; for (let i = 0; i < 150; i++) g.step(DT, back); assert.equal(r.speed, 0);
  for (let i = 0; i < 6; i++) g.step(DT, { f: 0, r: 0, yaw: h0 + Math.PI });       // let go
  let t = 0, strokes = 0, was = 0, pushMax = 0; while (r.speed < 8.5 && t < 3) { g.step(DT, { f: 1, r: 0, yaw: h0 + Math.PI }); t += DT; if (r.push > 0 && was === 0) strokes++; was = r.push; pushMax = Math.max(pushMax, r.push); }
  assert.ok(t <= 1.5, '8.5 m/s in ' + t.toFixed(2) + ' s'); assert.ok(strokes >= 1 && pushMax > 0.9 && pushMax <= 1, strokes + ' push strokes, to ' + pushMax); assert.ok(Math.abs(wrap(r.heading - h0)) < 0.05, 'straight ahead');
  // again, and off to the right: stopped while it pivots, then away the new way
  const B = mk(14), bk = { f: -1, r: 0, yaw: B.h0 + Math.PI }; for (let i = 0; i < 150; i++) B.g.step(DT, bk); for (let i = 0; i < 6; i++) B.g.step(DT, { f: 0, r: 0, yaw: B.h0 + Math.PI });
  const x = B.p.x, z = B.p.z, right = { f: 0, r: 1, yaw: B.h0 + Math.PI }; B.g.step(DT, right); const turned = wrap(B.r.heading - B.h0); assert.ok(Math.abs(turned) > 0.1 && B.r.speed === 0, 'the card pivots where it stands');
  let n = 0; while (B.r.speed === 0 && n < 60) { B.g.step(DT, right); n++; } assert.ok(n < 20 && Math.hypot(B.p.x - x, B.p.z - z) < 0.3, 'pivoted in ' + n + ' ticks, on the spot');
  for (let i = 0; i < 60; i++) B.g.step(DT, right); assert.ok(Math.abs(Math.abs(wrap(B.r.heading - B.h0)) - Math.PI / 2) < 0.1 && B.r.speed > 6, 'away a quarter turn from where it faced, at ' + B.r.speed.toFixed(1) + ' m/s');
  // the stick held back all the while never turns the card round
  const C = mk(14), bc = { f: -1, r: 0, yaw: C.h0 + Math.PI }; for (let i = 0; i < 400; i++) C.g.step(DT, bc); assert.ok(C.r.speed === 0 && Math.abs(wrap(C.r.heading - C.h0)) < 0.02);
});

// (fault found riding the test park: after a wall the card faces back along the pipe and a stick still held the way that was forward read as stick back, the brake; with the true stop that parked the rider mid-pump)
test('a stick held in one world direction through 6 walls of a half pipe pump never brakes the card', async () => {
  const { placeSpec } = await import('../src/gen/world/places.js');
  for (const dir of [0, Math.PI]) for (const jump of [false, true]) {       // the stick held up the pipe, or down it; with the crouch and without (with it the stick forward at a lip airs out: then the walls are counted up to there)
    const { g, p, r, h0 } = mk(14), sp = placeSpec('test-park'), T = sp.sizes.HALF, two = sp.ops.filter(o => o[0] === 'quarter' && o[9].R === T.R).sort((a, b) => a[2] - b[2]), mid = (two[0][4] + two[1][2]) / 2, P = g.map.world.parks.byId['test-park'];
    const x = P.x - 92 * P.c - mid * P.s, z = P.z - 92 * P.s + mid * P.c; streamTo(x, z, 8, 1); p.x = x; p.z = z; p.y = heightAt(x, z); r.heading = h0; r.speed = 14;
    let walls = 0, wasG = true, low = 99, halted = 0, out = false;
    for (let t = 0; t < 60 * 20 && walls < 7 && !out; t++) { g.step(DT, { f: walls > 0 || dir === 0 ? 1 : 0, r: 0, yaw: h0 + Math.PI + dir, jump });       /* (the stick down the pipe is held from the first wall on: on the open flat before any wall it is the brake, as anywhere) */ if (wasG && !p.grounded) walls++; wasG = p.grounded; const v = (p.x - P.x) * -P.s + (p.z - P.z) * P.c; if (p.grounded && (v > two[1][4] + 0.5 || v < two[0][2] - 0.5)) out = true;
      if (p.grounded) { if (!out) low = Math.min(low, r.speed); if (r.halt || r.brake > 0.05) halted++; } }
    assert.ok(out ? jump : walls >= 6, 'dir ' + dir.toFixed(1) + ' crouch ' + jump + ': ' + walls + ' walls' + (out ? ', then aired out' : '')); assert.equal(halted, 0, 'dir ' + dir.toFixed(1) + ' crouch ' + jump + ': never braking'); assert.ok(low > 8, 'dir ' + dir.toFixed(1) + ' crouch ' + jump + ': slowest ' + low.toFixed(1) + ' m/s');
  }
});
