// Owner, 14 Dec (review desk, main menu): a brown boulder sat at the right edge of the menu, a dead tree baked into the ground right by the drop.
// The start is kept clear: no dead tree or cactus (nor its body) within 30 m of the drop. Old code: a dead tree 16.6 m from the menu's drop.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';

test('start clear: the menu desert keeps no dead tree or cactus within 30 m of the drop', () => {
  const g = new Game(47514, { mode: 'run', world: 'regions', terrain: 'open', roster: true, card: true, flow: 'v2', arch: 'f', plan: true }), W = g.map.world, sp = W.spawn, near = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const D = W.dressCell(Math.floor(sp.x / 256) + i, Math.floor(sp.z / 256) + j);
    for (const k of ['dead', 'cacti']) for (const q of D[k]) { const d = Math.hypot(q[0] - sp.x, q[2] - sp.z); if (d < 30) near.push(k + ' ' + d.toFixed(1)); } }
  assert.deepEqual(near, [], 'dress at the drop: ' + near.join(', '));
});
