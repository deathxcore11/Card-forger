// Turns tools/balancesim.mjs output files into markdown tables (one column group per difficulty / skill / save).
//   node tools/balancereport.mjs a.json b.json ... > report.md
import { readFileSync } from 'node:fs';

const files = process.argv.slice(2); if (!files.length) { console.error('usage: node tools/balancereport.mjs <balancesim json> ...'); process.exit(1); }
const groups = [];
for (const f of files) { const d = JSON.parse(readFileSync(f, 'utf8')), c = d.config; groups.push({ key: c.difficulty + ' / ' + c.skill + (c.meta && c.meta !== 'full' ? ' / ' + c.meta : ''), rows: d.runs.filter(r => r.result !== 'error'), errors: d.runs.filter(r => r.result === 'error').length, wall: d.wallSec }); }

const med = a => { const s = a.filter(x => x !== null && x !== undefined && !Number.isNaN(x)).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const pct = (a, p) => { const s = a.filter(x => x !== null && x !== undefined).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : null; };
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const f1 = v => v === null || v === undefined ? '-' : (Math.round(v * 10) / 10).toString();
const f0 = v => v === null || v === undefined ? '-' : Math.round(v).toString();
const pc = (n, d) => d ? Math.round(100 * n / d) + '%' : '-';
const table = (head, rows) => '| ' + head.join(' | ') + ' |\n|' + head.map(() => '---').join('|') + '|\n' + rows.map(r => '| ' + r.join(' | ') + ' |').join('\n') + '\n';
const out = [];
const H = ['metric', ...groups.map(g => g.key)];
const metric = (name, fn) => [name, ...groups.map(g => fn(g.rows, g))];

out.push('## Outcomes\n');
out.push(table(H, [
  metric('runs', (r, g) => r.length + (g.errors ? ' (+' + g.errors + ' failed to finish)' : '')),
  metric('win (last stage boss down)', r => pc(r.filter(x => x.result === 'win').length, r.length)),
  metric('death', r => pc(r.filter(x => x.result === 'death').length, r.length)),
  metric('timeout', r => pc(r.filter(x => x.result === 'timeout').length, r.length)),
  metric('median run clock at end (min)', r => f1(med(r.map(x => x.endRunMin)))),
  metric('median sim time at end (min)', r => f1(med(r.map(x => x.endSimMin)))),
  metric('stage reached (mean)', r => f1(mean(r.map(x => x.stageReached)))),
  metric('reached the sky arena (Hard) / won there', r => r.some(x => x.difficulty === 'hard') ? pc(r.filter(x => x.sky && x.sky.state !== 'mouth').length, r.length) + ' / ' + pc(r.filter(x => x.sky && x.sky.state === 'won').length, r.length) : '-'),
  metric('level at end (median)', r => f0(med(r.map(x => x.level)))),
  metric('kills (median)', r => f0(med(r.map(x => x.kills)))),
  metric('gold earned (median)', r => f0(med(r.map(x => x.gold)))),
  metric('items / boons at end (mean)', r => f1(mean(r.map(x => x.items))) + ' / ' + f1(mean(r.map(x => x.boons)))),
  metric('Fusions per run (mean, min-max)', r => f1(mean(r.map(x => x.fusionCount))) + ' (' + Math.min(...r.map(x => x.fusionCount)) + '-' + Math.max(...r.map(x => x.fusionCount)) + ')'),
  metric('runs with 4-6 Fusions', r => pc(r.filter(x => x.fusionCount >= 4 && x.fusionCount <= 6).length, r.length)),
  metric('first Fusion (median run min)', r => f1(med(r.map(x => x.fusions[0] ? x.fusions[0].min : null)))),
  metric('God / Secret Fusions (total)', r => r.reduce((s, x) => s + x.gods, 0) + ' / ' + r.reduce((s, x) => s + x.secrets, 0)),
  metric('Flow specials / chorus strikes per run (mean)', r => f1(mean(r.map(x => x.specials))) + ' / ' + f1(mean(r.map(x => x.chorusStrikes || 0)))),
  metric('wall s per run (median)', r => f1(med(r.map(x => x.wallSec))))
]));

out.push('\n## Deaths: when and by what\n');
for (const g of groups) {
  const d = g.rows.filter(x => x.result === 'death'); if (!d.length) { out.push('**' + g.key + '**: no deaths.\n'); continue; }
  const by = {}; for (const x of d) { const k = x.killedBy + ' | ' + x.deathPhase + ' | stage ' + x.stageReached; by[k] = (by[k] || 0) + 1; }
  out.push('**' + g.key + '** (' + d.length + ' deaths; run clock at death: median ' + f1(med(d.map(x => x.endRunMin))) + ', range ' + f1(Math.min(...d.map(x => x.endRunMin))) + '-' + f1(Math.max(...d.map(x => x.endRunMin))) + ')\n');
  out.push(table(['killed by', 'phase', 'stage', 'runs'], Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, n]) => [...k.split(' | '), n])));
}

out.push('\n## Kills per minute by stage (sim time, gate fight included)\n');
out.push(table(H, [1, 2, 3].map(s => metric('stage ' + s, r => { const a = r.map(x => x.stages.find(q => q.stage === s)).filter(q => q && q.simMin > 1); return a.length ? f0(med(a.map(q => q.killsPerMin))) + ' (n ' + a.length + ')' : '-'; }))));

out.push('\n## Early power: kills and landed damage by run minute (median of runs alive then)\n');
const MINS = [1, 2, 3, 4, 5, 6, 8, 10, 12];
out.push(table(['run minute', ...groups.map(g => g.key + ' kills/min'), ...groups.map(g => g.key + ' dmg/min')], MINS.map(m => [m,
  ...groups.map(g => f0(med(g.rows.filter(x => x.killsByMin.length >= m).map(x => x.killsByMin[m - 1] - (m > 1 ? x.killsByMin[m - 2] : 0))))),
  ...groups.map(g => f0(med(g.rows.filter(x => x.damage.byMin.length > m - 1).map(x => x.damage.byMin[m - 1]))))])));

out.push('\n## Damage landed by source (overkill left out; share of all, mean of runs)\n');
const CL = ['rider', 'summons', 'fusions', 'items', 'spells', 'burn', 'elements', 'world', 'other'];
const CL_NAME = { other: 'other (no named source)', rider: 'rider (card throw, landing slams, run-through, sparks)', fusions: 'fusions (with their show-stoppers and later layers)', burn: 'burn and venom', elements: 'element zones, reactions with no other source', world: 'blasts and the world (bloats, mark blasts, logs, thorns)' };
const has = (r, c) => r.some(x => x.damage.byClass[c] !== undefined);       // a file from before 2 Dec has no elements or world class
out.push(table(H, [...CL.map(c => metric(CL_NAME[c] || c, r => (has(r, c) ? f1(100 * mean(r.map(x => (x.damage.byClass[c] || 0) / Math.max(1, x.damage.total)))) + '%' : '-'))),
  metric('of all: landed by reactions', r => f1(100 * mean(r.map(x => x.damage.reactions / Math.max(1, x.damage.total)))) + '%'),
  metric('damage logged by the game / damage landed', r => f1(mean(r.map(x => (x.damage.rawTotal || 0) / Math.max(1, x.damage.total)))) + 'x'),
  metric('with overkill / landed', r => (r.some(x => x.damage.overkill !== undefined) ? f1(mean(r.map(x => ((x.damage.rawTotal || 0) + (x.damage.overkill || 0)) / Math.max(1, x.damage.total)))) + 'x' : '-'))]));
out.push('\nTop named sources (share of landed damage, mean of runs):\n');
for (const g of groups) { const S = {}; for (const x of g.rows) for (const [k, v] of Object.entries(x.damage.bySource)) S[k] = (S[k] || 0) + v / Math.max(1, x.damage.total) / g.rows.length; out.push('- **' + g.key + '**: ' + Object.entries(S).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => k + ' ' + f1(100 * v) + '%').join(', ')); }

out.push('\n\n## Reactions\n');
out.push(table(H, [metric('reactions per minute (median)', r => f1(med(r.map(x => x.reactions.perMin)))), metric('reactions per run (median)', r => f0(med(r.map(x => x.reactions.total)))), metric('show-stoppers per run (median)', r => f0(med(r.map(x => x.reactions.stoppers))))]));
out.push('\nBy type, per minute (mean of runs):\n');
for (const g of groups) { const T = {}; for (const x of g.rows) for (const [k, v] of Object.entries(x.reactions.byType)) T[k] = (T[k] || 0) + v / Math.max(1 / 60, x.endSimMin) / g.rows.length; out.push('- **' + g.key + '**: ' + (Object.entries(T).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + f1(v)).join(', ') || 'none')); }

out.push('\n\n## Fusions\n');
out.push(table(['Fusions in a run', ...groups.map(g => g.key)], [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n === 7 ? '7+' : n, ...groups.map(g => g.rows.filter(x => (n === 7 ? x.fusionCount >= 7 : x.fusionCount === n)).length)])));
out.push('\n' + table(H, [metric('Fusion minutes (all, median / p10-p90)', r => { const a = r.flatMap(x => x.fusions.map(q => q.min)); return a.length ? f1(med(a)) + ' / ' + f1(pct(a, 0.1)) + '-' + f1(pct(a, 0.9)) : '-'; }),
  metric('rank 1 / 2 / 3+', r => { const a = r.flatMap(x => x.fusions.map(q => q.rank)); return a.filter(v => v <= 1).length + ' / ' + a.filter(v => v === 2).length + ' / ' + a.filter(v => v >= 3).length; })]));

out.push('\n## Level and gold curves (median, run minute)\n');
const LM = [1, 2, 3, 5, 8, 10, 12, 15, 18, 21, 24, 30, 36];
out.push(table(['run minute', ...groups.map(g => g.key + ' level'), ...groups.map(g => g.key + ' gold')], LM.map(m => [m, ...groups.map(g => f0(med(g.rows.filter(x => x.levelByMin.length >= m).map(x => x.levelByMin[m - 1])))), ...groups.map(g => f0(med(g.rows.filter(x => x.goldByMin.length >= m).map(x => x.goldByMin[m - 1]))))])));

out.push('\n## Rarity of what was offered (per run, mean)\n');
out.push(table(H, [metric('cards and items offered', r => f0(mean(r.map(x => x.offers.n)))), metric('Epics seen', r => f1(mean(r.map(x => x.offers.epic)))), metric('Legendaries seen', r => f1(mean(r.map(x => x.offers.legendary)))),
  metric('runs with an Epic / a Legendary', r => pc(r.filter(x => x.offers.epic > 0).length, r.length) + ' / ' + pc(r.filter(x => x.offers.legendary > 0).length, r.length)),
  metric('first Epic / Legendary (median run min)', r => f1(med(r.map(x => x.offers.firstEpic))) + ' / ' + f1(med(r.map(x => x.offers.firstLegendary))))]));
out.push('\nBy offer source (Epic / Legendary per 100 cards offered):\n');
for (const g of groups) { const S = {}; for (const x of g.rows) for (const [k, v] of Object.entries(x.offers.bySource)) { const s = S[k] || (S[k] = { n: 0, epic: 0, legendary: 0 }); s.n += v.n; s.epic += v.epic; s.legendary += v.legendary; } out.push('- **' + g.key + '**: ' + Object.entries(S).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => k + ' ' + f1(100 * v.epic / v.n) + ' / ' + f1(100 * v.legendary / v.n) + ' (n ' + v.n + ')').join(', ')); }

out.push('\n\n## Time to kill: elites, mini bosses and stage bosses (seconds of sim time from arrival)\n');
const roles = []; for (const g of groups) for (const x of g.rows) for (const b of x.bosses) { const k = 'S' + b.stage + ' ' + b.role + ' (' + b.name + ')'; if (!roles.includes(k)) roles.push(k); }
roles.sort();
out.push(table(['who', ...groups.map(g => g.key + ' median (p90) [killed/met]')], roles.map(k => [k, ...groups.map(g => { const a = g.rows.flatMap(x => x.bosses.filter(b => 'S' + b.stage + ' ' + b.role + ' (' + b.name + ')' === k)); if (!a.length) return '-'; const t = a.map(b => b.ttk).filter(v => v !== null); return (t.length ? f1(med(t)) + ' (' + f1(pct(t, 0.9)) + ')' : '-') + ' [' + t.length + '/' + a.length + ']'; })])));

out.push('\n## LP lost by source (per run, mean)\n');
const LS = {}; for (const g of groups) for (const x of g.rows) for (const [k, v] of Object.entries(x.lpLost)) LS[k] = (LS[k] || 0) + v;
const topL = Object.entries(LS).sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e[0]);
out.push(table(['source', ...groups.map(g => g.key)], topL.map(k => [k, ...groups.map(g => f0(mean(g.rows.map(x => x.lpLost[k] || 0))))])));

console.log(out.join('\n'));
