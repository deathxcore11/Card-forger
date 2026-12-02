// Reads the lines tools/raritytap.mjs wrote (or tools/raritysample.mjs) and prints, per difficulty and per source, the Epics and Legendaries
// a run is shown, and the minute the first of each comes. A summon copy's Mythic counts as its Legendary.
// usage: node tools/rarityreport.mjs <file.jsonl> [--md]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const tierOf = r => (r === 'mythic' ? 'legendary' : r);
const med = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const f1 = v => (v === null ? '-' : v.toFixed(1));
export function summarise(rs) {
  const by = {}, all = { ep: [], lg: [], fe: [], fl: [], early: 0, n: rs.length, mins: 0, cards: 0 };
  const S = k => by[k] || (by[k] = { ep: [], lg: [], fe: [], fl: [], early: 0, seen: 0, cards: 0 });
  for (const r of rs) {
    all.mins += r.end / 60;
    const per = {}, P = k => per[k] || (per[k] = { ep: 0, lg: 0, fe: null, fl: null, cards: 0 }); let ae = 0, al = 0, afe = null, afl = null;
    for (const o of r.offers) for (const [src, rar] of o.c) {
      const p = P(src), t = tierOf(rar), m = o.t / 60; p.cards++; all.cards++;
      if (t === 'epic') { p.ep++; ae++; if (p.fe === null) p.fe = m; if (afe === null) afe = m; }
      if (t === 'legendary') { p.lg++; al++; if (p.fl === null) p.fl = m; if (afl === null) afl = m; }
    }
    for (const k of Object.keys(per)) { const s = S(k), p = per[k]; s.seen++; s.cards += p.cards; s.ep.push(p.ep); s.lg.push(p.lg); if (p.fe !== null) s.fe.push(p.fe); if (p.fl !== null) { s.fl.push(p.fl); if (p.fl < 5) s.early++; } }
    all.ep.push(ae); all.lg.push(al); if (afe !== null) all.fe.push(afe); if (afl !== null) { all.fl.push(afl); if (afl < 5) all.early++; }
  }
  const row = (k, s, n) => ({ source: k, cardsPerRun: +(s.cards / n).toFixed(1), epicPerRun: +(s.ep.reduce((a, b) => a + b, 0) / n).toFixed(2), legPerRun: +(s.lg.reduce((a, b) => a + b, 0) / n).toFixed(2), firstEpicMed: med(s.fe), firstLegMed: med(s.fl), runsWithLeg: Math.round(100 * s.fl.length / n), legBefore5: +(100 * s.early / n).toFixed(1) });
  const rows = Object.keys(by).sort().map(k => row(k, by[k], rs.length)); rows.push(row('ALL', all, rs.length));
  return { n: rs.length, meanMin: +(all.mins / Math.max(1, rs.length)).toFixed(1), rows };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const MD = process.argv.includes('--md'), runs = readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const groups = {}; for (const r of runs) (groups[r.diff || '?'] || (groups[r.diff || '?'] = [])).push(r);
  for (const d of Object.keys(groups)) {
    const s = summarise(groups[d]);
    console.log(`\n${d}: ${s.n} runs, mean ${s.meanMin} min`);
    const H = ['source', 'cards/run', 'epic/run', 'leg/run', '1st epic min (med)', '1st leg min (med)', 'runs with leg %', 'leg < 5 min %'];
    if (MD) { console.log('| ' + H.join(' | ') + ' |'); console.log('|' + H.map(() => '---').join('|') + '|'); }
    else console.log(H.join(' | '));
    for (const r of s.rows) { const c = [r.source, r.cardsPerRun, r.epicPerRun, r.legPerRun, f1(r.firstEpicMed), f1(r.firstLegMed), r.runsWithLeg, r.legBefore5]; console.log(MD ? '| ' + c.join(' | ') + ' |' : c.join(' | ')); }
  }
}
