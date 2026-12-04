// Every card that can show a picture, checked against the model files of an assets folder: node tools/art-sweep.mjs <assets dir>
// Lists the cards whose picture would be blank (no rule gives them one, or the model file is not there). Run on a checkpoint before it ships. Exit 1 when any is missing.
import { readdirSync } from 'node:fs';
const { MONSTERS, SPELLS, TRAPS, ONE_SHOTS } = await import('../src/data/cards.js'); await import('../src/data/basics.js'); const F = await import('../src/sim/field.js');
const { ITEMS, BLESSINGS } = await import('../src/data/items.js'); const { summonArt } = await import('../src/data/summonArt.js');
const dir = process.argv[2]; if (!dir) { console.error('usage: node tools/art-sweep.mjs <assets dir>'); process.exit(2); }
const have = new Set(), walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) walk(d + '/' + e.name); else if (e.name.endsWith('.ewv3')) have.add(e.name.slice(0, -5)); } }; walk(dir + '/models');
const bad = [], need = (what, art) => { if (!art) bad.push(what + ': no picture rule'); else if (!art.startsWith('fx_') && !have.has(art)) bad.push(what + ': missing model ' + art); };
const ids = Object.keys(MONSTERS); let n = 0, fused = 0;
for (const id of ids) for (const lv of [1, 5, 10]) { n++; need('summon ' + id + ' L' + lv, summonArt(id, lv)); }
for (let i = 0; i < ids.length; i++) { const p = MONSTERS[ids[i]].partner, js = new Set([p && ids.indexOf(p), (i + 1) % ids.length, (i + 7) % ids.length, (i + 61) % ids.length]);       // each summon with its partner and three others: the named Fusions and a spread of the rest
  for (const j of js) { if (!(j >= 0) || j === i) continue; let f = null; try { f = F.anyFusion(ids[i], ids[j]); } catch (e) { /* not a pair */ } if (f) { fused++; need('fusion ' + f, summonArt(f, 10)); } } }
for (const k of [...Object.keys(SPELLS), ...Object.keys(TRAPS), ...Object.keys(ONE_SHOTS || {})]) { n++; need('card ' + k, 'cd-' + k); }
for (const k of Object.keys(ITEMS)) if (ITEMS[k].v2) { n++; need('item ' + k, 'it-' + k); }
for (const k of Object.keys(BLESSINGS)) { n++; need('boon ' + k, 'bl-' + k); }
need('overcharge', 'cd-overcharge');
console.log(n + ' cards and ' + fused + ' Fusions checked against ' + have.size + ' model files: ' + bad.length + ' blank'); for (const b of bad) console.log('  ' + b);
process.exit(bad.length ? 1 : 0);
