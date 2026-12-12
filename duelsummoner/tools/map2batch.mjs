// Map 2 batch: runs tools/map2sim.mjs cases in one process (same results as one process per case; checked on tome-luck:40 seed 1). SIM-ONLY.
//   node tools/map2batch.mjs <jobs file> <shard> <shards>   (a job line: <out tag> <case label> <map2sim args>; rows go to /home/user/scratch/m2/<tag>.jsonl)
import { readFileSync, appendFileSync } from 'node:fs';
import { runCase } from './map2sim.mjs';
import { handOf } from './map2start.mjs';
const [file, k, n] = process.argv.slice(2);
const lines = readFileSync(file, 'utf8').trim().split('\n').filter((_, i) => i % +n === +k);
for (const l of lines) {
  const p = l.split(/\s+/), tag = p[0], label = p[1], a = p.slice(2), val = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  let element = val('--element', 'fire'), hand = null;
  if (element === 'mixed') { hand = ['fire', 'ice', 'lightning', 'poison'].map(e => handOf(e)[0]); element = 'fire'; }
  const items = val('--item', '') ? val('--item', '').split(',') : [], sleeves = val('--sleeve', '') ? val('--sleeve', '').split(',').map(s => { const [id, lv] = s.split(':'); return { id, level: +lv || 1 }; }) : [];
  let r; try { r = runCase({ element, hand, seed: +val('--seed', 1), difficulty: val('--difficulty', 'hard'), level: +val('--level', 4), items, sleeves, maxMin: +val('--maxmin', 20), fuse: a.includes('--fuse') }); } catch (e) { r = { error: String(e.message) }; }
  appendFileSync(`/home/user/scratch/m2/${tag}.jsonl`, JSON.stringify({ case: label, seed: +val('--seed', 1), ...r }) + '\n');
}
