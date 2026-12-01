import test from 'node:test';
import assert from 'node:assert/strict';
import { partRotations, tricking, motionRide } from '../src/view/motion.js';
test('partRotations keeps only the rotations of parts the model has', () => {
  const R = partRotations({ parts: { armL: { rz: 0.5, px: 2 }, cape: { rx: 0.1 }, slab: { px: 1 } } }, n => n === 'armL');
  assert.deepEqual(R, { armL: { z: 0.5 } });
});
test('a trick keeps the game poses; the view copy never writes to the ride state', () => {
  assert.equal(tricking({}), false); assert.equal(tricking({ flipName: 'Kickflip' }), true); assert.equal(tricking({ specialT: 0.4 }), true);
  const rd = { speed: 3 }, v = motionRide(rd, 'kael', {}); v.motion.x = 1; v.cast = 'kael';
  assert.equal(v.speed, 3); assert.equal(rd.cast, undefined); assert.equal(rd.motion, undefined);
});

// ---- the owner's 1 Dec play: the rider's moves were "crazy and random". The cast's part turns were added every frame onto parts nothing put back,
// so the arms wound round; the body half of each move was dropped; the model stood a quarter turn off its stance; the beat was not the music's.
import { readFileSync } from 'node:fs';
import { makeRiderRig, poseRider, restParts, STANCE } from '../src/view/motion.js';
class V { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } clone() { return new V(this.x, this.y, this.z); } copy(o) { this.x = o.x; this.y = o.y; this.z = o.z; return this; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; } }
class Grp { constructor() { this.children = []; this.position = new V(); this.rotation = new V(); this.scale = new V(1, 1, 1); this.userData = {}; this.name = ''; } add(k) { if (k.parent) k.parent.remove(k); k.parent = this; this.children.push(k); } remove(k) { const i = this.children.indexOf(k); if (i >= 0) this.children.splice(i, 1); k.parent = null; } traverse(f) { f(this); for (const k of this.children) k.traverse(f); } }
function wendModel() {       // the parts of the starter's ride model, at about its pivots (blocks)
  const root = new Grp(), p = { root }, at = { card: [0, 1, 0], legs: [0, 2, 0], torso: [0, 14, 0], armL: [5, 22, 0], armR: [-5, 22, 0], head: [0, 26, 0], scarf: [0, 24, -2], cape: [0, 22, -3] };
  for (const n in at) { const g = new Grp(); g.name = n; g.position.set(...at[n]); g.userData.rest = { pos: g.position.clone(), scale: g.scale.clone() }; root.add(g); p[n] = g; }
  root.userData.rest = { pos: root.position.clone(), scale: root.scale.clone() }; return { root, p, idle: () => {} };
}
function withRuntime() {
  globalThis.window = globalThis; globalThis.location = globalThis.location || { search: '' }; globalThis.THREE = { Group: Grp };
  if (!globalThis.DSMotion) (0, eval)(readFileSync(new URL('../src/view/ds-motion.js', import.meta.url), 'utf8'));
  return globalThis.DSMotion;
}
test('the rider cruising: twenty seconds of frames never wind a part round, and the pose is the same whatever came before', () => {
  const M = withRuntime(); assert.ok(M && M.CAST && M.CAST.wend, 'the starter has a cast in the animation runtime');
  const A = wendModel(), R = makeRiderRig(A, 'wend'); assert.ok(R, 'the rider is rigged'); assert.equal(R.demo.rotation.y, STANCE, 'the model is turned to its sideways stance inside the game frame');
  const rd = { on: true, speed: 9, heading: 0, spin: 0, airT: 0, combo: 0 }, pl = { grounded: true, vy: 0, charge: 0 }, mem = {}, bpm = 84; let worst = 0;
  for (let f = 0; f < 1200; f++) { const t = f / 60, ctx = { beat: t * bpm / 60, bpm, turn: Math.sin(t) * 0.5, speed: 9, RIDE: { flipTime: 0.42, bailT: 0.6 } };
    assert.equal(poseRider(R, rd, pl, t, 1 / 60, mem, 'wend', ctx), 'cast');
    for (const n of ['armL', 'armR', 'head', 'torso', 'legs']) for (const ax of ['x', 'y', 'z']) worst = Math.max(worst, Math.abs(A.p[n].rotation[ax])); }
  assert.equal(R.lift.position.y, 0, 'the rider is never lifted off the game\'s card'); assert.equal(R.lift.rotation.x, 0); assert.equal(R.board.rotation.x, 0);
  assert.ok(worst < 1.6, 'no part turns past a quarter turn while cruising (worst ' + worst.toFixed(2) + ' rad; the old code reached whole turns within seconds)');
  // the same instant on a fresh rig that only ever saw the last second: the pose does not depend on the frames before it
  const A2 = wendModel(), R2 = makeRiderRig(A2, 'wend'), mem2 = {}; for (let f = 1140; f < 1200; f++) { const t = f / 60; poseRider(R2, rd, pl, t, 1 / 60, mem2, 'wend', { beat: t * bpm / 60, bpm, turn: Math.sin(t) * 0.5, speed: 9, RIDE: { flipTime: 0.42, bailT: 0.6 } }); }
  for (const n of ['armL', 'armR', 'head']) for (const ax of ['x', 'y', 'z']) assert.ok(Math.abs(A.p[n].rotation[ax] - A2.p[n].rotation[ax]) < 0.12, n + '.' + ax + ' after 20 s matches a rig that started a second ago');
});
// 1 Dec, the owner on the gym: "kinda janky ... make it smooth between actions": a trick cut from the cast's pose to the game's own trick pose in one frame.
// Now the cast poses the rider in every ride state and the runtime blends each change of move from the pose last shown.
test('a trick is the cast\'s too, and the change into it is blended: no part turns more than 0.6 rad in one frame of a flip started from a cruise', () => {
  withRuntime(); const A = wendModel(), R = makeRiderRig(A, 'wend'), mem = {}, pl = { grounded: true, vy: 0 }, ctx = f => ({ beat: f / 60 * 1.4, bpm: 84, speed: 0.4, RIDE: { flipTime: 0.42, bailT: 0.6 } });
  for (let f = 0; f < 120; f++) poseRider(R, { on: true, speed: 9 }, pl, f / 60, 1 / 60, mem, 'wend', ctx(f));
  const names = ['armL', 'armR', 'head', 'torso', 'legs'], snap = () => names.map(n => [A.p[n].rotation.x, A.p[n].rotation.y, A.p[n].rotation.z]); let last = snap(), worst = 0, moved = 0;
  for (let f = 120; f < 146; f++) { const k = (f - 120) / 60; assert.equal(poseRider(R, { on: true, speed: 9, flipName: 'Card Flip', flipDir: 0, flipT: Math.max(0.001, 0.42 - k), airT: k }, { grounded: false, vy: 3 }, f / 60, 1 / 60, mem, 'wend', ctx(f)), 'cast', 'the cast poses the trick');
    const now = snap(); now.forEach((r, i) => r.forEach((v, a) => { const d = Math.abs(v - last[i][a]); worst = Math.max(worst, d); moved = Math.max(moved, Math.abs(v)); })); last = now; }
  assert.ok(moved > 0.2, 'the flip has a pose of its own (' + moved.toFixed(2) + ' rad)'); assert.ok(worst < 0.6, 'the largest turn of a part in one frame is ' + worst.toFixed(2) + ' rad');
  A.p.armL.rotation.z = 2; A.p.armL.position.y += 3; restParts(A.p); assert.equal(A.p.armL.rotation.z, 0); assert.equal(A.p.armL.position.y, A.p.armL.userData.rest.pos.y);
});

// 1 Dec, the owner on the test park: "animations bad and crazy and 2 boards". The moves are written in blocks and the game's models are in metres (one block
// is the model's voxel, 0.06 m), so a crouch dropped the body about 1.5 m and every bob was 16 times too big; and the model's own card was drawn over the game's board.
test('a rider model in metres: the moves are scaled by its voxel, its own card and trail are hidden, and the soles sit at the rig origin (the board top)', () => {
  withRuntime(); const U = 0.06, A = wendModel(); for (const n in A.p) { A.p[n].position.multiplyScalar(U); if (A.p[n].userData.rest) A.p[n].userData.rest.pos.multiplyScalar(U); A.p[n].visible = true; } A.unit = U;
  const R = makeRiderRig(A, 'wend'); assert.ok(R); assert.equal(A.p.card.visible, false, 'the model\'s own card is hidden: the game draws the one board'); assert.ok(Math.abs(R.feetY - 2 * U) < 1e-9, 'the feet are at the legs pivot, in metres');
  assert.ok(Math.abs(R.demo.position.y + R.feetY) < 1e-9, 'the model is lowered by its feet height, so the soles are at the rig origin');
  const rd = { on: true, speed: 14, heading: 0, spin: 0, crouch: 0.6, airT: 0 }, pl = { grounded: true, vy: 0 }, mem = {}; let lo = 1e9, hi = -1e9;
  for (let f = 0; f < 600; f++) { const t = f / 60; poseRider(R, rd, pl, t, 1 / 60, mem, 'wend', { beat: t * 84 / 60, bpm: 84, speed: 0.5, turn: 0, RIDE: { flipTime: 0.42, bailT: 0.6 } });
    const y = A.p.torso.position.y + A.p.torso.parent.position.y + R.rider.position.y + R.demo.position.y; lo = Math.min(lo, y); hi = Math.max(hi, y); }
  assert.ok(lo > 0.3 && hi < 1.0, 'the torso stays between 0.3 m and 1 m over the soles through a held crouch (it was driven about 1.5 m down): ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
});

// 1 Dec, the owner's second recording: "animation on ollie is goofy, dude jumps off the board". The feet are measured against the board top (the rig's origin)
// through a charge, a pop, the air, a flip, a grab and the landing, with the sim's fields as the ride writes them.
test('the feet stay on the card: on it exactly in a charge, an ollie, the air, a grab and a landing, and never more than 0.4 m over it while the card flips', () => {
  withRuntime(); const U = 0.06, A = wendModel(); for (const n in A.p) { A.p[n].position.multiplyScalar(U); if (A.p[n].userData.rest) A.p[n].userData.rest.pos.multiplyScalar(U); A.p[n].visible = true; } A.unit = U;
  const R = makeRiderRig(A, 'wend'), mem = {}, rd = { on: true, speed: 14, heading: 0, spin: 0, crouch: 0, airT: 0 }, pl = { grounded: true, vy: 0 };
  const feet = () => { let y = A.p.legs.position.y, o = A.p.legs.parent; while (o) { y += o.position.y; o = o.parent; } return y; }; let flipMax = 0, flipFrames = 0;
  for (let f = 0; f < 110; f++) { const t = f / 30;
    rd.crouch = f >= 10 && f < 22 ? (f - 10) / 30 : 0;
    if ((f >= 22 && f < 50) || (f >= 70 && f < 95)) { const k = f >= 70 ? f - 70 : f - 22; pl.grounded = false; pl.vy = 9 - k * 0.65; rd.airT = k / 30; } else { if (!pl.grounded) rd.lastLandVy = pl.vy; pl.grounded = true; pl.vy = 0; rd.airT = 0; }
    const flip = f >= 28 && f < 40; rd.flipT = flip ? 0.42 - (f - 28) / 30 : 0; rd.flipName = flip ? 'Card Flip' : ''; rd.flipDir = 0; rd.grabbing = f >= 76 && f < 88; rd.grabName = rd.grabbing ? 'Indy' : '';
    assert.equal(poseRider(R, rd, pl, t, 1 / 30, mem, 'wend', { beat: t * 1.4, bpm: 84, speed: 0.5, turn: 0, RIDE: { flipTime: 0.42, bailT: 0.6 } }), 'cast');
    const y = feet(); if (flip) { flipFrames++; flipMax = Math.max(flipMax, y); assert.ok(y > -0.02 && y < 0.4, 'frame ' + f + ' (flip): the feet are ' + y.toFixed(2) + ' m over the card'); } else assert.ok(Math.abs(y) < 0.02, 'frame ' + f + ': the feet are ' + y.toFixed(2) + ' m off the card (air ' + !pl.grounded + ', grab ' + rd.grabbing + ')'); }
  assert.ok(flipFrames === 12, 'the flip was played'); assert.equal(A.p.card.visible, false, 'the model\'s own card stays hidden through every move');
});
