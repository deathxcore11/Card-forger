// Reads tools/unlockpace.mjs saves and says, for every item unlock task, at what hour of play its goal lands (median over the saves), and the goal
// that would land it in its window (UNLOCK-19): Commons over the first ten runs, Rares 3-20 h, Epics 20-40 h, Legendaries 30-60 h. Inside a rarity the
// tasks keep the order their first-guess goals land in and are spread evenly over the window. A FIXED goal (a flag, or a number the item itself names)
// is never moved; the report only says where it lands.
//   node tools/unlockpace-report.mjs save1.json save2.json ... [--json out.json] [--only id,id,...]
// --only: set just these tasks; inside each rarity they keep the order their first time lands in (the "do it once" order) and are spread over the
// window on their own; every other task keeps its goal and the report only says where it lands now.
import { readFileSync, writeFileSync } from 'node:fs';
import { ITEM_TASKS } from '../src/data/quests2.js';
import { ITEMS } from '../src/data/items.js';

const argv = process.argv.slice(2), files = argv.filter(a => a.endsWith('.json') && argv[argv.indexOf(a) - 1] !== '--json'), outJ = argv.includes('--json') ? argv[argv.indexOf('--json') + 1] : null;
const saves = files.map(f => JSON.parse(readFileSync(f, 'utf8')).rows);
const ONLY = argv.includes('--only') ? new Set(argv[argv.indexOf('--only') + 1].split(',')) : null;
export const FIXED = new Set(['best.tfFlow', 'best.tfElement4', 'best.fullMods', 'best.tfLowWin', 'total.godFusions']);
const WIN = { common: null, rare: [3, 20], epic: [20, 40], legendary: [30, 60] };
const med = a => { const b = a.filter(v => v !== null && v !== undefined).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
// the hour (and run) a save first holds stat >= goal; null when it never does
const landAt = (rows, stat, goal) => { for (const r of rows) if ((r.stats[stat] || 0) >= goal) return r; return null; };
// a save's value of stat at hour h (the last run that ended by then)
const valueAt = (rows, stat, h) => { let v = 0; for (const r of rows) { if (r.hours > h) break; v = r.stats[stat] || 0; } return v; };
const runHour = (rows, n) => (rows[n - 1] ? rows[n - 1].hours : null);
const nice = v => { if (v < 20) return Math.max(1, Math.floor(v)); const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.floor(v / p) * p; };       // two significant figures, rounded down (rounding up put some goals past half the saves)
const out = [];
for (const rar of ['common', 'rare', 'epic', 'legendary']) {
  const all = ITEM_TASKS.filter(r => ITEMS[r[0]].rarity === rar).map(([id, stat, goal]) => ({ id, stat, goal, h: med(saves.map(s => { const x = landAt(s, stat, goal); return x ? x.hours : 999; })), run: med(saves.map(s => { const x = landAt(s, stat, goal); return x ? x.run : 999; })),
    once: med(saves.map(s => { const x = landAt(s, stat, 1); return x ? x.hours : 999; })) }));
  const rows = ONLY ? all.filter(r => ONLY.has(r.id)) : all;
  if (ONLY) { rows.sort((a, b) => a.once - b.once); for (const r of all) if (!ONLY.has(r.id)) out.push({ id: r.id, rarity: rar, keep: false, stat: r.stat, oldGoal: r.goal, oldHour: r.h, oldRun: r.run, target: null, goal: r.goal, hour: r.h, run: r.run, fixed: true, untouched: true }); }
  else rows.sort((a, b) => a.h - b.h);
  rows.forEach((r, i) => {
    const f = (i + 0.5) / rows.length, target = rar === 'common' ? med(saves.map(s => runHour(s, 1 + Math.round(f * 9)))) : WIN[rar][0] + f * (WIN[rar][1] - WIN[rar][0]);
    let goal = r.goal; if (!FIXED.has(r.stat)) {       // the goal (two significant figures) whose median landing hour is nearest the target; a best plateaus, so a value-at-the-hour goal is not enough
      const hourOf = v => med(saves.map(s => { const x = landAt(s, r.stat, v); return x ? x.hours : 999; }));
      const cands = [...new Set(saves.flatMap(s => s.map(x => nice(x.stats[r.stat] || 0))).filter(v => v > 0))];
      const lo = rar === 'common' ? 0 : WIN[rar][0], hi = rar === 'common' ? med(saves.map(s => runHour(s, 10))) : WIN[rar][1], inWin = h => h >= lo && h <= hi;
      let best = null, bd = Infinity, bin = false; for (const c of cands) { const h = hourOf(c); if (h === 999) continue; const w = inWin(h), d = Math.abs(h - target); if ((w && !bin) || (w === bin && (d < bd || (d === bd && c > best)))) { bd = d; best = c; bin = w; } }
      if (best !== null && (bin || r.h !== 999 || ONLY)) goal = best; else r.keep = true; }       // nothing lands in the window and the bot never reaches the first guess: the first guess stays (a human ride or a better bot must set it)
    const nh = med(saves.map(s => { const x = landAt(s, r.stat, goal); return x ? x.hours : 999; })), nr = med(saves.map(s => { const x = landAt(s, r.stat, goal); return x ? x.run : 999; }));
    out.push({ id: r.id, rarity: rar, keep: !!r.keep, stat: r.stat, oldGoal: r.goal, oldHour: r.h, oldRun: r.run, target: Math.round(target * 10) / 10, goal, hour: nh, run: nr, fixed: FIXED.has(r.stat) });
  });
}
const f1 = v => (v === 999 ? 'never' : v === null ? '-' : (Math.round(v * 10) / 10).toString());
console.log('| Item | Stat | First guess | lands (h / run) | New count | lands (h / run) | Window target h |');
console.log('|---|---|---|---|---|---|---|');
for (const r of out) console.log(`| ${ITEMS[r.id].name} | ${r.stat} | ${r.oldGoal.toLocaleString('en-US')} | ${f1(r.oldHour)} / ${f1(r.oldRun)} | ${r.untouched ? 'same ' : r.fixed ? 'fixed ' : r.keep ? 'kept ' : ''}${r.goal.toLocaleString('en-US')} | ${f1(r.hour)} / ${f1(r.run)} | ${f1(r.target)} |`);
if (outJ) writeFileSync(outJ, JSON.stringify(out, null, 1));
