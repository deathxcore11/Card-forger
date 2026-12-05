// The economy from a fresh save (the 5 Dec plan): consecutive runs by the good-player bot, the gold each run pays (its Star Chips and the quests it
// finishes), spent between runs in the Deck Box in a player's likely order, and the run on which Fusion, Redraw and Exile are bought. It also reads a fresh
// save's first minute (the card throw is gone): when the first kill lands and how many kills minute one has.
//   node tools/econsim.mjs [saves=3] [runs=6] [--difficulty easy] [--skill weak|avg|strong] [--maxmin 20] [--out file.json]
import { writeFileSync } from 'node:fs';
import { Game } from '../src/sim/game.js';
import { newGoodBot, goodRecord } from './goodbot.mjs';
import { defaultMeta, simMeta, applyRun, buySystem, systemState } from '../src/core/meta.js';
import { SYSTEMS } from '../src/data/systems.js';

const argv = process.argv.slice(2), num = argv.filter(a => /^\d+$/.test(a)).map(Number), val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const SAVES = num[0] || 3, RUNS = num[1] || 6, DIFF = val('--difficulty', 'easy'), MAXMIN = +val('--maxmin', 20), OUT = val('--out', null), SKILL = val('--skill', 'avg');
// what a player buys first: a second summon, then the build tools, then more zones and the menu pages
const WANT = ['mz2', 'fusion', 'redraw', 'sz2', 'exile', 'mz3', 'pass', 'quests', 'bestiary', 'sz3', 'mz4', 'records', 'wardrobe', 'stakes', 'pool', 'oaths', 'sz4'];
const COST = Object.fromEntries(SYSTEMS.map(s => [s.id, s.cost]));
const saves = [];
for (let sv = 1; sv <= SAVES; sv++) {
  const meta = defaultMeta(); let gold = 0; const runs = [], bought = {};
  for (let r = 1; r <= RUNS; r++) {
    const seed = sv * 1000 + r, g = new Game(seed, { mode: 'run', difficulty: DIFF, duelist: meta.duelists[0] || 'wend', meta: simMeta(meta), terrain: 'open' }), bot = newGoodBot(SKILL, seed);
    let firstKill = null, kills60 = null;
    while (!g.over && !g.won && g.t < MAXMIN * 60) { g.tick(goodRecord(g, bot)); if (firstKill === null && g.kills > 0) firstKill = Math.round(g.t * 10) / 10; if (kills60 === null && g.t >= 60) kills60 = g.kills; }
    const chips = Math.floor(g.starChips()), report = g.results({ runId: 'econ-' + seed }), done = applyRun(meta, report); let questGold = 0; for (const q of done) if (q.reward && q.reward.chips) questGold += q.reward.chips;
    gold += chips + questGold; const buys = [];
    for (let again = true; again;) { again = false; for (const id of WANT) if (systemState(meta, id) === 'ready' && gold >= COST[id]) { const left = buySystem(meta, gold, id); if (left !== null) { gold = left; buys.push(id); if (!bought[id]) bought[id] = r; again = true; break; } } }
    runs.push({ run: r, minutes: Math.round(g.t / 6) / 10, result: g.won ? 'win' : g.over ? 'death' : 'timeout', firstKill, kills60, kills: g.kills, chips, questGold, buys, goldLeft: gold });
    process.stderr.write('save ' + sv + ' run ' + r + ': ' + runs[runs.length - 1].result + ' at ' + runs[runs.length - 1].minutes + ' min, first kill ' + firstKill + ' s, minute one ' + kills60 + ' kills, +' + (chips + questGold) + ' gold, bought ' + (buys.join(' ') || 'nothing') + '\n');
  }
  saves.push({ save: sv, runs, boughtOnRun: bought });
}
const at = id => saves.map(s => s.boughtOnRun[id] || null), first = saves.flatMap(s => s.runs.map(r => r.firstKill)).filter(v => v !== null), m1 = saves.map(s => s.runs[0].kills60);
const summary = { difficulty: DIFF, skill: SKILL, saves: SAVES, runs: RUNS, fusionOnRun: at('fusion'), redrawOnRun: at('redraw'), exileOnRun: at('exile'), firstKillSec: { median: first.sort((a, b) => a - b)[first.length >> 1], max: first[first.length - 1] }, freshMinuteOneKills: m1 };
console.log(JSON.stringify(summary, null, 1));
if (OUT) writeFileSync(OUT, JSON.stringify({ summary, saves }, null, 1));
