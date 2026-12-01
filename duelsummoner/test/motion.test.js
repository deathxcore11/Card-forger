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
