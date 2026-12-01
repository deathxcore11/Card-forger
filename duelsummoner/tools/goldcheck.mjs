// The run's pay in gold against the economy's band (src/data/economy.js):
//   a bot plays the big desert on Easy for 3 minutes (the stock bot, mortal) and the run's tally is read as if it ended there;
//   a perfect Hard clear is the pot model: every share of every act taken, every boss and the sky boss, 42 minutes of wage,
//   top Stakes and the gold bonuses at their ceiling.   node tools/goldcheck.mjs [seeds=4] [minutes=3]
import { Game } from '../src/sim/game.js'; import { newBot, botRecord } from './bot.mjs';
import { perfectRun } from '../src/sim/econ.js';
const N = +(process.argv[2] || 4), MIN = +(process.argv[3] || 3), rows = [];
for (let seed = 1; seed <= N; seed++) {
  const g = new Game(seed, { mode: 'run', duelist: 'kael', difficulty: 'easy', terrain: 'open' }), bot = newBot({ focus: false, world: true });
  while (!g.over && g.t < MIN * 60) g.tick(botRecord(g, bot));
  rows.push({ seed, t: Math.round(g.t), died: !!g.over, kills: g.kills, picked: g.coinsGained | 0, gold: g.starChips() });
}
console.table(rows);
const gs = rows.map(r => r.gold).sort((a, b) => a - b); console.log('Easy at ' + MIN + ':00  gold median', gs[gs.length >> 1], 'range', gs[0], '-', gs[gs.length - 1]);
for (const d of ['easy', 'medium', 'hard']) console.log('perfect clear', d, perfectRun(d));
