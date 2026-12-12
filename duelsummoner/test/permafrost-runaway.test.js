// Regression (found 12 Dec by the unlock pace runs, tools/unlockpace.mjs save 2 run 7: Hard, Brann, seed 200007, the save's run meta in fixtures):
// Permafrost's icy ground chilled an enemy into another Permafrost inside the same zone pass, the new icy ground joined that pass, and the zone list
// grew without end inside one tick until the run ran out of memory (at tick 34,593). Headless and bot-played, the exact input that broke.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/sim/game.js';
import { newGoodBot, goodRecord } from '../tools/goodbot.mjs';
import { gameOpts } from '../tools/balancesim.mjs';

test('icy ground laid during a zone pass waits for the next pass (no runaway zone list)', () => {
  const F = JSON.parse(readFileSync(new URL('./fixtures/permafrost-runaway-meta.json', import.meta.url), 'utf8'));
  const g = new Game(F.seed, gameOpts(F.dif, F.sim, F.duelist)), bot = newGoodBot('avg', F.seed);
  const P0 = Array.prototype.push; let most = 0;
  Array.prototype.push = function (...a) { if (this.length > 200000) { Array.prototype.push = P0; throw new Error('runaway list at tick ' + g.tickN); } return P0.apply(this, a); };
  try { while (!g.over && !g.won && g.tickN < 35000) { g.tick(goodRecord(g, bot)); if (g.fx3 && g.fx3.zones.length > most) most = g.fx3.zones.length; } }
  finally { Array.prototype.push = P0; }
  assert.ok(g.tickN >= 34600 || g.over || g.won, 'the run went past the tick that broke');
  assert.ok(most < 2000, 'zones stayed few: ' + most);
});
