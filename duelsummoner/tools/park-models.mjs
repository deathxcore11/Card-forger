// Builds src/data/parkModels.gen.js: every map 1 model a park can place, for the park loader (src/sim/parkformat.js) and __dsBench.list().parkModels.
// Dev tool. Reads (0) tools/park-extra-ids.txt (the asset panel's other models), (1) the game's baked model list assets/models/maps/index.json (art in the game), (2) the ride height grids src/data/shapes (models that ride their own shape),
// (3) the models thread's index.json files of the map 1 prop zips (footprints and ride blocks), (4) the models thread's generator sources (each model's w meta: ride blocks, danger, knock, breakable).
// Every map 1 prop the game has baked (pp-, pp2-, pin-, the -look variants; rows in assets/models/maps/index.json with map open-desert) is listed, its footprint and ride blocks from that index when no zip gives them.
//   node tools/park-models.mjs <dir of unzipped prop zips (each with index.json)> <dir of the generator sources> [gen file names...]   (no gen files: every genN.js in the folder, in order)
import { readFileSync, readdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { KIT_SHAPES, ORCHARD_LANDMARKS } from '../src/data/shapes/index.js';

const ROOT = new URL('..', import.meta.url).pathname, [zipDir, genDir, ...genFiles] = process.argv.slice(2);
if (!zipDir || !genDir) { console.error('usage: node tools/park-models.mjs <zip dir> <gen dir> [gen files]'); process.exit(1); }
const GEN = genFiles.length ? genFiles : readdirSync(genDir).filter(f => /^gen\d+\.js$/.test(f)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)));

// the generator sources, run with a stand-in for the voxel builder: only the model list and each model's meta are kept, no blocks are made
const DEFS = {}, dummy = new Proxy(function () { return dummy; }, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : dummy), apply: () => dummy });
const ctx = { DEFS, W_IDS: [], console, Math, JSON, Object, Array, String, Number, hash3: () => 0.5, G: () => 0,
  def(id, name, kind, build) { DEFS[id] = { id, name, kind, parts: [] }; try { build({ part: n => DEFS[id].parts.push(n) }); } catch (e) { /* a part builder that needs the real voxel runtime */ } } };
ctx.wdef = (id, name, group, vox, mk, w = {}) => { ctx.def(id, name, group, M => M.part('s')); DEFS[id].vox = vox; DEFS[id].w = Object.assign({ map: 'open-desert', group }, w); };
const C = vm.createContext(ctx);
for (const f of GEN) { const src = readFileSync(join(genDir, f), 'utf8'); for (let k = 0; k < 80; k++) { try { vm.runInContext(src, C, { filename: f }); break; } catch (e) { const m = /(\w+) is not defined/.exec(e.message); if (m) { C[m[1]] = dummy; continue; } console.warn(f + ': ' + e.message); break; } } }

// footprints from the zips' index files
const FOOT = {};
for (const d of readdirSync(zipDir)) { const p = join(zipDir, d, 'index.json'); if (!statSync(join(zipDir, d)).isDirectory() || !existsSync(p)) continue; for (const m of JSON.parse(readFileSync(p, 'utf8'))) FOOT[m.id] = m; }
const GAME = {}; for (const m of JSON.parse(readFileSync(join(ROOT, 'assets/models/maps/index.json'), 'utf8'))) GAME[m.id] = m;
const SH = KIT_SHAPES, ART = id => existsSync(join(ROOT, 'assets/models/maps', id + '.ewv3'));       // art: the baked model file is in the game's assets

// the category a model is listed under in the park maker (the mechanics spec's groups)
const CAT = [
  ['danger', id => /^pp-danger-/.test(id)],
  ['marks', (id, w) => /^pin-/.test(id) || w.group === 'mechanic' || !!w.editorOnly],
  ['riding', id => /^p-/.test(id)],
  ['kits', id => /^(ao-)?k-/.test(id)],
  ['breakables', (id, w) => !!(w.breakable || w.knock || DEFS[id + '-break']) || id === 'urn'],
  ['buildings', id => /pyramid|mastaba|burial-vault|house|watchtower|temple-front|gatehouse|market-row|tomb-face|w-wall|w-arch|w-well|w-steps|w-tent$|rock-arch/.test(id)],
  ['trees', id => /palm|tree|tamarisk|deadtree/.test(id)],
  ['lore', id => /lion|statue|obelisk|king|column|lore-pillar|sarcophagus|skull|ribs|sun-disc|throne|bell-frame|banner|milestone|shrine-niche|grave-card|stonecard|goldstatue|scale-pan|card-deck|duel-table/.test(id)],
  ['camp', id => /tent|brazier|lantern|stool|camp-fire|offering-bowl|carpet|awning|crate|trough|bench|wind-chimes|cart|water-jar/.test(id)],
  ['arena', id => /arena-tiers|duel-dais|rival-standard|coffer/.test(id)],
  ['dressing', () => true]];
const catOf = (id, w) => CAT.find(([, f]) => f(id, w || {}))[0];
const r2 = v => Math.round(v * 100) / 100;
const shapeFoot = sh => { let h = 0; const bin = Buffer.from(sh.rle, 'base64'); for (let i = 0; i < bin.length; i += 2) h = Math.max(h, bin[i + 1] / 4); return { w: sh.w, d: sh.d, h: r2(h) }; };

const out = {};
// the game's own map 1 models (the 77 the park pieces list counts): scenery, small set pieces, riding pieces, landmark kits. The far skyline (f-*) comes only through the panel's extra list, under skyline.
const OLD = new Set([...Object.keys(GAME).filter(id => /^(w-|p-|k-)/.test(id) && (GAME[id].map === 'open-desert')), 'urn', 'stonecard', 'goldstatue', ...Object.keys(SH).filter(id => /^(w-|p-|k-)/.test(id)), ...ORCHARD_LANDMARKS, ...Object.keys(GAME).filter(id => /^ao-w-/.test(id) && GAME[id].map === 'ashen-orchard')]);       // (the Ashen Orchard landmarks, 13 Dec: map 2 kits a 3x3 square may place; and its scenery, ao-w-, 14 Dec)
for (const id of [...OLD].sort()) {
  const g = GAME[id], fp = g ? g.footprint : null, f = fp ? { w: r2(fp.width), d: r2(fp.depth), h: r2(fp.height) } : SH[id] ? shapeFoot(SH[id]) : null; if (!f) continue;
  out[id] = { id, name: (g && g.name) || id, cat: catOf(id, {}), w: f.w, d: f.d, h: f.h, ride: null, kinds: SH[id] ? ['shape'] : [], art: ART(id), shape: !!SH[id] };
  if (id === 'urn') out[id].breakable = true;
}
// the models thread's map 1 props (pp-, pp2-, pin-, and the baked -look variants): every one the game has baked or the zips list. Footprint and ride blocks: the game's own index row first
// (it describes the baked file the game draws: the rider-scale rebake of 2 Dec carries its scaled sizes and ride metres there), then the source's w meta, then the zip's index.
// A -lookN model is a look of its base model (lookOf): it keeps the base's danger, knock and breakable. Mechanics looks (letters, altars, chests, break pieces) are listed too, under marks; editor pins are editorOnly.
const isProp = id => /^(pp|pp2|pin)-/.test(id), baseOf = id => { const m = /^(.*)-look\d+$/.exec(id); return m ? m[1] : null; };
const PP = new Set([...Object.keys(DEFS).filter(id => isProp(id) && DEFS[id].w), ...Object.keys(FOOT).filter(isProp), ...Object.keys(GAME).filter(id => isProp(id) && GAME[id].map === 'open-desert')]);
for (const id of [...PP].sort()) {
  const ix = GAME[id] || FOOT[id] || {}, base = baseOf(id), D = DEFS[id] || {}, B = base ? DEFS[base] || {} : {}, w = Object.assign({ group: ix.group }, B.w || {}, D.w || {}), fp = ix.footprint || (GAME[id] && GAME[id].footprint);
  if (!fp) { console.warn('no footprint for ' + id + ', skipped'); continue; }
  const ride = (GAME[id] && GAME[id].ride) || (D.w && D.w.ride) || ix.ride || null, cid = base || id;
  const e = { id, name: D.name || ix.name || id, cat: catOf(cid, w), w: r2(fp.width), d: r2(fp.depth), h: r2(fp.height), ride, kinds: ride ? Object.keys(ride).filter(k => !/^note/.test(k)) : [], art: ART(id), shape: false };
  if (w.danger) e.danger = w.danger; if (w.knock) e.knock = true; if (w.breakable || DEFS[cid + '-break']) e.breakable = true; if (w.stack) e.stack = w.stack; if (w.lore) e.lore = true;
  if (w.editorOnly || /^pin-/.test(id)) e.editorOnly = true; if (w.breakOf || /-break$/.test(id)) e.breakOf = w.breakOf || id.replace(/-break$/, ''); if (base) e.lookOf = base;
  out[id] = e;
}
// the other models the level builder's asset panel offers (tools/park-extra-ids.txt, one id a line: items, the desert's creatures, enemies and bosses, the far skyline, the sky arena kit,
// the broker): placed as look-only props, drawn from their baked file, a tall one solid at its middle. Their footprint is the game index's.
const XCAT = { item: 'items', creature: 'figures', enemy: 'figures', boss: 'figures', npc: 'figures', far: 'skyline', 'sky-arena': 'arena', prop: 'lore', mechanic: 'marks' };
for (const id of readFileSync(join(ROOT, 'tools/park-extra-ids.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean)) {
  if (out[id]) continue; const g = GAME[id], fp = g && g.footprint; if (!fp) { console.warn('extra ' + id + ': not in the game index, skipped'); continue; }
  out[id] = { id, name: g.name || id, cat: XCAT[g.group || g.kind] || 'dressing', w: r2(fp.width), d: r2(fp.depth), h: r2(fp.height), ride: null, kinds: [], art: ART(id), shape: false };
}
const ids = Object.keys(out).sort();
const text = '// GENERATED by tools/park-models.mjs from the map 1 model lists (the game\'s baked models, the ride height grids, the models thread\'s prop zips and their sources). Do not edit by hand.\n'
  + '// id: { name, cat (park maker group), w, d, h (footprint metres: x, z, height), ride (ride blocks in metres, model origin at its foot centre, +z front), kinds, art (baked into the game\'s assets), shape (rides its own height grid), breakable, knock, danger, editorOnly, breakOf, lookOf (a shape look of that model) }\n'
  + 'export const PARK_MODELS = {\n' + ids.map(id => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(out[id])).join(',\n') + '\n};\n';
writeFileSync(join(ROOT, 'src/data/parkModels.gen.js'), text);
console.log(ids.length + ' models, ' + ids.filter(i => out[i].art).length + ' with art in the game, ' + ids.filter(i => out[i].kinds.length).length + ' that ride');
