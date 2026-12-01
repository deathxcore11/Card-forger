// The sim does not care how fast the screen draws: Game.fixed() runs whole 1/60 s ticks off an accumulator (at most 2 a frame), never a tick of the frame's own length.
// One scripted line (push off, crouch charge, ollie, brake to a stop; then a half pipe pumped), fed frame by frame at 30, 60 and 120 frames a second, ends in the same place at the same speed.
// The script changes only on 1/30 s lines, so every frame rate hands each tick the same input.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { quantise } from '../src/sim/input.js';
import { placeSpec } from '../src/gen/world/places.js';

const run = fps => {
  const g = new Game(5, { duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true, test: { id: 'test-park', husks: 0 } }); for (let i = 0; i < 3; i++) g.step(1 / 60, { f: 0, r: 0, yaw: Math.PI });
  const sp = placeSpec('test-park'), T = sp.sizes.HALF, two = sp.ops.filter(o => o[0] === 'quarter' && o[9].R === T.R).sort((a, b) => a[2] - b[2]), mid = (two[0][4] + two[1][2]) / 2;
  const P = g.map.world.parks.byId['test-park'], p = g.p, r = p.ride, h0 = Math.atan2(-P.s, P.c), yaw = h0 + Math.PI, rec = {};
  const put = (u, v, speed) => { const x = P.x + u * P.c - v * P.s, z = P.z + u * P.s + v * P.c; streamTo(x, z, 8, 1); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vy = 0; r.on = true; r.speed = speed; r.heading = h0; g.acc = 0; };
  const leg = (secs, script) => { const n = Math.round(secs * fps), o = { airs: 0, top: 0 }; let wasG = true; for (let k = 0; k < n; k++) { const t = Math.floor(k / fps * 30 + 1e-6) / 30; g.fixed(1 / fps, quantise(script(t), rec)); if (wasG && !p.grounded) o.airs++; wasG = p.grounded; o.top = Math.max(o.top, r.speed); }
    return Object.assign(o, { x: p.x, y: p.y, z: p.z, speed: r.speed }); };
  // leg 1, on the lane's open floor from a stop: 0 push off, 2 the crouch charged, 2.6 let go (the ollie), 4 the brake, to a stop
  put(-60, -40, 0); const a = leg(7, t => t < 2 ? { f: 1, r: 0, yaw } : t < 2.6 ? { f: 1, r: 0, yaw, jump: true } : t < 4 ? { f: 1, r: 0, yaw } : { f: -1, r: 0, yaw });
  // leg 2, in the half pipe: 12 s of the pump, the crouch held, hands off the stick
  put(-92, mid, 14); const b = leg(12, () => ({ f: 0, r: 0, yaw, jump: true }));
  return { a, b };
};

test('the same scripted line at 30, 60 and 120 frames a second ends within 0.25 m and 0.2 m/s', () => {
  const R30 = run(30), R60 = run(60), R120 = run(120);
  assert.ok(R60.a.airs === 1 && R60.a.top > 12, 'leg 1 was ridden: ' + R60.a.airs + ' ollie, ' + R60.a.top.toFixed(1) + ' m/s at its fastest'); assert.equal(R60.a.speed, 0, 'and it ends braked to a stop');
  assert.ok(R60.b.airs >= 6 && R60.b.top > 20, 'leg 2 was ridden: ' + R60.b.airs + ' lip airs, ' + R60.b.top.toFixed(1) + ' m/s at its fastest');
  for (const [name, o] of [['30', R30], ['120', R120]]) for (const k of ['a', 'b']) { const d = Math.hypot(o[k].x - R60[k].x, o[k].y - R60[k].y, o[k].z - R60[k].z);
    assert.ok(d <= 0.25, name + ' fps, leg ' + k + ': ends ' + d.toFixed(3) + ' m from where 60 fps ends'); assert.ok(Math.abs(o[k].speed - R60[k].speed) <= 0.2, name + ' fps, leg ' + k + ': ends at ' + o[k].speed.toFixed(2) + ' m/s, 60 fps at ' + R60[k].speed.toFixed(2)); assert.equal(o[k].airs, R60[k].airs, name + ' fps: the same airs'); }
});
