// What the body feels of the ride (src/view/ridectx.js), read off a half pipe pumped with the crouch held: the numbers the animation runtime takes as optional pose context.
// Finite everywhere and of the right sign: pressed into the transition, weightless in the air, the slope up the wall on the way up and down it on the way back, a time to the landing that runs down to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { placeSpec } from '../src/gen/world/places.js';
import { rideCtx } from '../src/view/ridectx.js';

const DT = 1 / 60;
test('press, slope, spin rate and time to landing on a half pipe pump: finite, and of the right sign', () => {
  const g = new Game(5, { duelist: 'wend', mode: 'run', world: 'regions', terrain: 'open', card: true, offers: false, difficulty: 'easy', plan: true, test: { id: 'test-park', husks: 0 } }); for (let i = 0; i < 3; i++) g.step(DT, { f: 0, r: 0, yaw: Math.PI });
  const sp = placeSpec('test-park'), T = sp.sizes.HALF, two = sp.ops.filter(o => o[0] === 'quarter' && o[9].R === T.R).sort((a, b) => a[2] - b[2]), mid = (two[0][4] + two[1][2]) / 2;
  const PK = g.map.world.parks, P = PK.byId['test-park'], p = g.p, r = p.ride, x = P.x - 92 * P.c - mid * P.s, z = P.z - 92 * P.s + mid * P.c;
  streamTo(x, z, 8, 1); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vy = 0; r.on = true; r.speed = 14; r.heading = Math.atan2(-P.s, P.c);
  const mem = {}; let pressMax = -9, pressAir = 9, upMax = 0, downMin = 0, airs = 0, wasG = true, tPrev = 0, tBad = 0, spinP = 0, spinN = 0, airSlope = 0, landErr = 0, tAt = null, flatPress = 9;
  for (let t = 0; t < 60 * 14; t++) {
    const spin = !p.grounded && r.vert ? (airs % 2 ? 1 : -1) : 0; g.step(DT, { f: 0, r: 0, yaw: 0, jump: true, spin });
    const ps = p.grounded ? PK.surface(p.x, p.z) : null, arc = ps && ps.arc, c = rideCtx(mem, p, r, DT, heightAt, arc);
    for (const k of ['press', 'slope', 'spinRate', 'tLand']) assert.ok(Number.isFinite(c[k]), k + ' is finite at ' + (t * DT).toFixed(2) + ' s: ' + c[k]);
    assert.ok(c.press >= -1 && c.press <= 1, 'press in -1..1');
    if (p.grounded) { if (!wasG && tAt) landErr = Math.max(landErr, Math.abs(tAt.t0 - (t - tAt.k) * DT)); tAt = null;
      const up = Math.sin(r.heading) * (arc ? arc.ux : 0) + Math.cos(r.heading) * (arc ? arc.uz : 0);
      if (arc && arc.cos < 0.9 && up > 0.5) upMax = Math.max(upMax, c.slope); if (arc && arc.cos < 0.9 && up < -0.5) downMin = Math.min(downMin, c.slope);
      if (arc && arc.cos > 0.6 && arc.cos < 0.95) pressMax = Math.max(pressMax, c.press); if (!arc && c.tLand === 0) flatPress = Math.min(flatPress, Math.abs(c.press)); assert.equal(c.tLand, 0, 'no time to landing on the ground'); }
    else { if (wasG) { airs++; tPrev = 9; } if (r.airT > 0.3) pressAir = Math.min(pressAir, c.press); airSlope = Math.max(airSlope, Math.abs(c.slope)); assert.ok(c.tLand >= 0, 'time to landing is not negative');
      if (c.tLand > tPrev + 0.02) tBad++; tPrev = c.tLand; if (!tAt && p.vy < 0) tAt = { t0: c.tLand, k: t };
      if (spin > 0) spinP = Math.max(spinP, c.spinRate); if (spin < 0) spinN = Math.min(spinN, c.spinRate); }
    wasG = p.grounded; }
  assert.ok(airs >= 5, airs + ' airs in 14 s');
  assert.ok(pressMax > 0.3, 'pressed into the transition: ' + pressMax.toFixed(2)); assert.ok(pressAir < -0.9, 'weightless in the air: ' + pressAir.toFixed(2)); assert.ok(flatPress < 0.05, 'no press on the flat: ' + flatPress.toFixed(2));
  assert.ok(upMax > 0.5, 'the slope is + up the wall: ' + upMax.toFixed(2)); assert.ok(downMin < -0.5, 'the slope is - down the wall: ' + downMin.toFixed(2)); assert.equal(airSlope, 0, 'no slope in the air');
  assert.equal(tBad, 0, 'the time to landing only runs down in an air'); assert.ok(landErr < 0.25, 'the time to landing read at the top of an air is right within 0.25 s: ' + landErr.toFixed(2));
  assert.ok(spinP > 3 && spinN < -3, 'the spin rate has the spin\'s sign: ' + spinP.toFixed(1) + ' / ' + spinN.toFixed(1));
});
