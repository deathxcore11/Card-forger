// Unlock pace (UNLOCK-19): one save played from new by the good-player bot, run after run in the real run setup (tools/balancesim.mjs gameOpts),
// with the gold each run pays spent between runs (the Deck Box in econsim's order, then Claim on every ready item, cheapest first) and the hardest
// difficulty the save has opened. After every run it writes the save's value of every stat an item unlock task reads, with the play time so far,
// so tools/unlockpace-report.mjs can say at what hour any goal would land. Headless and bot-played: riding counts need a human ride as well.
//   node tools/unlockpace.mjs --save 1 [--hours 60] [--runs 400] [--skill avg] [--maxmin 60] --out file.json
import { writeFileSync } from 'node:fs';
import { Game } from '../src/sim/game.js';
import { newGoodBot, goodRecord } from './goodbot.mjs';
import { gameOpts } from './balancesim.mjs';
import { defaultMeta, simMeta, applyRun, buySystem, systemState, statValue, readyOf, claim, claimPrice, diffUnlocked, DIFF_ORDER } from '../src/core/meta.js';
import { SYSTEMS } from '../src/data/systems.js';
import { ITEM_TASKS } from '../src/data/quests2.js';

const argv = process.argv.slice(2), val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const SAVE = +val('--save', 1), HOURS = +val('--hours', 60), RUNS = +val('--runs', 400), SKILL = val('--skill', 'avg'), MAXMIN = +val('--maxmin', 60), OUT = val('--out', null);
const WANT = ['mz2', 'fusion', 'redraw', 'sz2', 'exile', 'mz3', 'pass', 'quests', 'bestiary', 'sz3', 'mz4', 'records', 'wardrobe', 'stakes', 'pool', 'oaths', 'sz4'];
const COST = Object.fromEntries(SYSTEMS.map(s => [s.id, s.cost]));
const HEAP = +val('--heapgb', 2.5) * 1e9;
// the biggest arrays, sets and maps hanging off the game, two levels deep (to name a runaway)
function bigParts(g) { const out = []; const size = v => (Array.isArray(v) ? v.length : v instanceof Set || v instanceof Map ? v.size : v && typeof v === 'object' && !ArrayBuffer.isView(v) ? Object.keys(v).length : 0);
  for (const k of Object.keys(g)) { const v = g[k]; out.push([k, size(v)]); if (v && typeof v === 'object' && !ArrayBuffer.isView(v) && !Array.isArray(v)) for (const k2 of Object.keys(v)) out.push([k + '.' + k2, size(v[k2])]); }
  return out.sort((a, b) => b[1] - a[1]).slice(0, 8); }
const STATS = [...new Set(ITEM_TASKS.map(r => r[1]))];

const meta = defaultMeta(); let gold = 0, hours = 0; const rows = [];
for (let n = 1; n <= RUNS && hours < HOURS; n++) {
  const seed = SAVE * 100000 + n, map = 'ruins', dif = [...DIFF_ORDER].reverse().find(d => diffUnlocked(meta, map, d)) || 'easy';
  const g = new Game(seed, gameOpts(dif, simMeta(meta), meta.duelists[n % meta.duelists.length] || 'wend')), bot = newGoodBot(SKILL, seed), LIM = MAXMIN * 3600;
  let big = null;
  while (!g.over && !g.won && g.tickN < LIM && g.callN < LIM * 2) { g.tick(goodRecord(g, bot)); if (g.tickN % 1800 === 0 && process.memoryUsage().heapUsed > HEAP) { big = bigParts(g); break; } }       // a run that runs away with memory ends there and is reported
  if (big) process.stderr.write('save ' + SAVE + ' run ' + n + ' HEAP over ' + (HEAP / 1e9) + ' GB at ' + (g.tickN / 3600).toFixed(1) + ' sim min; biggest parts: ' + JSON.stringify(big) + '\n');
  const runMin = ((g.scTotal || 0) + g.sc) / 60, r = g.results({ runId: 'pace-' + seed }); r.map = r.map || map;
  const done = applyRun(meta, r); hours += runMin / 60;
  gold += Math.floor(g.starChips()); for (const q of done) if (q.reward && q.reward.chips) gold += q.reward.chips;
  const buys = [];
  for (let again = true; again;) { again = false;
    for (const id of WANT) if (systemState(meta, id) === 'ready' && gold >= COST[id]) { const left = buySystem(meta, gold, id); if (left !== null) { gold = left; buys.push(id); again = true; } }
    for (const id of readyOf(meta).slice().sort((a, b) => claimPrice(a) - claimPrice(b))) { const left = claim(meta, gold, id); if (left !== null) { gold = left; buys.push('claim:' + id); again = true; } } }
  const stats = {}; for (const s of STATS) stats[s] = statValue(meta, s);
  rows.push({ run: n, heap: !!big, dif, duelist: g.duelist, result: g.won ? 'win' : g.over ? 'death' : 'timeout', runMin: Math.round(runMin * 10) / 10, hours: Math.round(hours * 1000) / 1000, gold, done: done.map(q => q.id), buys, stats });
  process.stderr.write(`save ${SAVE} run ${n} ${dif} ${rows[rows.length - 1].result} ${runMin.toFixed(1)} min, ${hours.toFixed(2)} h, items ${meta.unlockedItems.length}, ready ${readyOf(meta).length}\n`);
  if (OUT) writeFileSync(OUT, JSON.stringify({ save: SAVE, skill: SKILL, rows }));
}
