// main.js keeps one Game and calls reset(seed) for every new run. A reset Game must play tick for tick like a new one: no state from the last run
// (its surge clock, banked ride combos, landmarks found, offer pacing, Flow) may carry over, or the run differs from its own replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { hashHex } from '../src/sim/hash.js';
import { newBot, botRecord } from '../tools/bot.mjs';
import { simMeta, defaultMeta } from '../src/core/meta.js';

const opts = () => ({ mode: 'run', duelist: 'kael', difficulty: 'medium', world: 'regions', terrain: 'open', roster: true, card: true, flow: 'v2', meta: simMeta(defaultMeta()), theme: 'desert', plan: true });
function play(g, secs, trace) {
  const bot = newBot({ focus: true }), hs = [];
  for (let i = 0; i < secs * 60 && !g.over; i++) { if (g.offer) g.choose(0); g.tick(botRecord(g, bot)); g.drainEvents(() => {}); if (trace) hs.push(hashHex(g)); }
  return hs;
}

test('a Game reset after a run plays tick for tick like a new Game', () => {
  const A = new Game(11, opts()); A.god = true; play(A, 75, false);       // past the first surge (68 s on the desert's stage clock)
  A.reset(23, 'kael'); A.god = true; const reused = play(A, 30, true);
  const B = new Game(23, opts()); B.god = true; const fresh = play(B, 30, true);
  assert.equal(reused.length, fresh.length);
  const first = reused.findIndex((h, i) => h !== fresh[i]);
  assert.equal(first, -1, 'the reused Game parts from a new one at tick ' + first);
  assert.equal(A.score(), B.score());
});
