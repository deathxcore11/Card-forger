// A spot parked far off the world (the gate and its arena wait at 1e7 until the door rises) must never throw a chunk near the rider out of the height ring.
// Before: reading the parked arena's seal spots evicted the chunk that shares its ring slot, so a gate fight with the arena parked built two 64 m chunks every tick.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, ensureChunk, chunkLoaded } from '../src/sim/terrain.js';
import { arenaSealSpots } from '../src/sim/world.js';
import { gameOpts, metaFor } from '../tools/balancesim.mjs';

test('a parked arena is read without evicting the chunk that shares its ring slot, and reads the same heights', () => {
  const g = new Game(1206, gameOpts('easy', metaFor('fresh'), 'wend')), c = g.map.arena.center;
  assert.ok(g.map.big && c.x === 1e7 && c.z === 1e7, 'the big map parks its arena at 1e7');
  const ci = Math.floor(c.x) >> 6, cj = Math.floor(c.z) >> 6, near = [ci & 15, (cj & 15) - 16];       // (9, -6): the same ring slot as the parked chunk, next to the world's middle
  const ver = ensureChunk(near[0], near[1]);
  const spots = arenaSealSpots(g);
  assert.ok(chunkLoaded(near[0], near[1]), 'the chunk near the rider is still in the ring');
  assert.equal(ensureChunk(near[0], near[1]), ver, 'and was not built again');
  for (const s of spots) { const i = Math.floor(s[0]), j = Math.floor(s[2]), qi = i >> 6, qj = j >> 6, buf = new Float32Array(64 * 64); g.map.fillSim(qi * 64, qj * 64, 64, buf, g.map.exactAt ? new Int32Array(64 * 64) : undefined);
    assert.equal(s[1], buf[(j - qj * 64) * 64 + (i - qi * 64)], 'a parked height is the generator\'s own'); assert.equal(heightAt(s[0], s[2]), s[1]); }
});
