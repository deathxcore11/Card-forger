// Map 2 batch: runs tools/map2sim.mjs cases in one process (same results as one process per case; checked on tome-luck:40 seed 1). SIM-ONLY.
//   node tools/map2batch.mjs <jobs file> <shard> <shards>   (a job line: <out tag> <case label> <map2sim args>; rows go to /home/user/scratch/m3/<tag>.jsonl)
import { readFileSync, appendFileSync } from 'node:fs';
import { runCase } from './map2sim.mjs';
import { handOf } from './map2start.mjs';
import { SIG_ON } from '../src/data/moves.js';
const [file, k, n] = process.argv.slice(2);
const lines = readFileSync(file, 'utf8').trim().split('\n').filter((_, i) => i % +n === +k);
for (const l of lines) {
  const p = l.split(/\s+/), tag = p[0], label = p[1], a = p.slice(2), val = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  let element = val('--element', 'fire'), hand = val('--hand', '') ? val('--hand', '').split(',') : null;       // --hand id,id,id,id: a purpose-built hand (round 2); --element then only names it
  if (element === 'mixed' && !hand) hand = ['fire', 'ice', 'lightning', 'poison'].map(e => handOf(e)[0]);
  if (element === 'mixed') element = 'fire';
  const items = val('--item', '') ? val('--item', '').split(',') : [], sleeves = val('--sleeve', '') ? val('--sleeve', '').split(',').map(s => { const [id, lv] = s.split(':'); return { id, level: +lv || 1 }; }) : [];
  const off = a.includes('--sigoff') && SIG_ON.has(element); if (off) { hand = hand || handOf(element); SIG_ON.delete(element); }       // --sigoff: this element's summons keep their old attacks for this case only
  let r; try { r = runCase({ element, hand, seed: +val('--seed', 1), difficulty: val('--difficulty', 'hard'), level: +val('--level', 4), items, sleeves, maxMin: +val('--maxmin', 20), fuse: a.includes('--fuse'), grow: a.includes('--grow'), chests: a.includes('--chests'), portal: a.includes('--portal') ? +val('--portal', 0) : null, ride: val('--ride', null), shrines: a.includes('--shrines'), clock: a.includes('--clock') ? +val('--clock', 0) : null }); } catch (e) { r = { error: String(e.message) }; }
  if (off) SIG_ON.add(element);
  appendFileSync(`${process.env.M2OUT || "/home/user/scratch/m2"}/${tag}.jsonl`, JSON.stringify({ case: label, seed: +val('--seed', 1), ...r }) + '\n');
}
