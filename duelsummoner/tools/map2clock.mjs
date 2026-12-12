// How long the first act runs on the run clock in a normal run (the clock Map 2's start inherits): plays whole runs (tools/goodbot.mjs, the real run setup)
// until the second act starts and prints scTotal, the player's level and the wall time. Headless; reads, never changes a number.
//   node tools/map2clock.mjs [difficulty] [seed] [runs]
import { Game } from '../src/sim/game.js';
import { newGoodBot, goodRecord } from './goodbot.mjs';
import { gameOpts, metaFor } from './balancesim.mjs';
const [diff = 'hard', s0 = '1', n = '3'] = process.argv.slice(2);
for (let s = +s0; s < +s0 + +n; s++) {
  const w0 = performance.now(), g = new Game(s, gameOpts(diff, metaFor('full'), 'kael')), bot = newGoodBot('avg', s);
  while (!g.over && g.stage < 1 && g.tickN < 60 * 60 * 30) g.tick(goodRecord(g, bot));
  console.log(JSON.stringify({ seed: s, diff, reached: g.stage + 1, over: !!g.over, scTotal: Math.round(g.scTotal), simMin: +(g.t / 60).toFixed(1), level: g.level, summons: g.field.monsters.filter(Boolean).map(m => m.id + ':' + m.level), items: g.items.length, wall: Math.round((performance.now() - w0) / 1000) }));
}
