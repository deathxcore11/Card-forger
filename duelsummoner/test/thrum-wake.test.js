// Thrum's way in (UNLOCK-16, his tap "Yes, all four" 11 Dec 4:39 PM ET; src/sim/wake.js) and his opening (a run as Thrum starts with Pendulum Mantis + Rod Heron fused).
// Headless only: the rider is put on each seat and the beat clock is set by hand; nothing was ridden to the music and nothing was seen.
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { thrumTick, thrumLand } from '../src/sim/wake.js';
import { huntSpots } from '../src/sim/hunt.js';
import { beatOf } from '../src/sim/beat.js';
import { THRUM, SECRET_WAKES } from '../src/data/secretWakes.js';
import { DUELISTS } from '../src/data/cards.js';
import { lockLine } from '../src/data/duelists.js';
import { put } from './ride-rig.mjs';

const mk = (o) => { const g = new Game(77, Object.assign({ mode: 'run', duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2', difficulty: 'hard', tidy: false, card: true }, o || {})); g.god = true; g.spawnAcc = -1e9; g.stage = 2; g.ev = []; return g; };
const at = (g, s, bar, step) => { beatOf(g).pos = bar * THRUM.barSteps + (step || 0); put(g, s.x, s.z, 6, 0, 0, 0); g.p.ride.on = true; thrumTick(g); };
const off = g => { g.p.z += 300; thrumTick(g); };
const duel = g => g.duels && g.duels.list.find(d => d.id === 'thrum');
function wake(g, bars, landStep) { const M = huntSpots(), A = { x: M.seat5.x + 30, y: 0, z: M.seat5.z }; g.world.altar = A; bars.forEach((b, k) => { at(g, M.seats[k], b, 4); off(g); });
  g.p.x = A.x; g.p.z = A.z; beatOf(g).pos = landStep; thrumTick(g); thrumLand(g, 'clean'); return duel(g); }

test('Thrum: the four sealers\' seats one per bar, then the altar on the next downbeat: lightning, and Thrum waits there to be fought', () => {
  const g = mk(); const D = wake(g, [10, 11, 12, 13], 14 * THRUM.barSteps); assert.ok(D, 'Thrum stepped out'); assert.equal(D.role, 'secret'); assert.deepEqual(D.deck, DUELISTS.thrum.summons);
  assert.ok(g.thrum.woke);
});
test('Thrum: a bar skipped, two seats in one bar, seats out of order or a landing off the downbeat break the count', () => {
  assert.ok(!wake(mk(), [10, 11, 13, 14], 15 * THRUM.barSteps), 'a bar skipped');
  assert.ok(!wake(mk(), [10, 11, 11, 12], 13 * THRUM.barSteps), 'two seats in one bar');
  assert.ok(!wake(mk(), [10, 11, 12, 13], 14 * THRUM.barSteps + 6), 'landed half a beat late');
  { const g = mk(), M = huntSpots(); at(g, M.seats[1], 10); off(g); assert.equal(g.thrum.next, 0, 'the second seat first counts nothing'); }
});
test('Thrum: only at night on a Hard desert run', () => {
  assert.ok(!wake(mk({ difficulty: 'medium' }), [10, 11, 12, 13], 14 * THRUM.barSteps), 'not on Medium');
  const g = mk(); g.stage = 1; assert.ok(!wake(g, [10, 11, 12, 13], 14 * THRUM.barSteps), 'not in the evening');
});
test('Thrum: a run as Thrum opens with his Fusion made; his lock line names the Open Desert; the other three ways are data, not built', () => {
  const g = new Game(3, { mode: 'run', duelist: 'thrum', offers: false, difficulty: 'easy' }); assert.equal(g.fusions, 1); assert.deepEqual(g.fusionIds, ['fx:sx-thrum-pendulum-mantis+sx-thrum-rod-heron']);
  assert.equal(g.field.monsters.filter(Boolean).length, 1, 'one zone holds the Fusion');
  assert.equal(lockLine('thrum'), 'Find and beat Thrum in the Open Desert on Hard, then 3,000 Tribute.');
  for (const id of ['mossmere', 'hush', 'gloam']) { assert.equal(SECRET_WAKES[id].built, false); assert.equal(SECRET_WAKES[id].opening.built, false); assert.equal(lockLine(id), SECRET_WAKES[id].mapName); }
});
