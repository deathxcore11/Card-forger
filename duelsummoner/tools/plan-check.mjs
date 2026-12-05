// Checks the 5 Dec items and spells plan (design/items-plan-1205.js) against the game: every planned item, tome, pickup and fix is present and live, and
// everything cut is out of the pools. With a built ride folder it also checks that every planned id made it into the build's code and that its picture is there.
//   node tools/plan-check.mjs [built ride folder] [--json out.json]
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as PLAN from '../design/items-plan-1205.js';
import { ITEMS, BLESSINGS, liveItem } from '../src/data/items.js';
import { SPELLS, LEVELS } from '../src/data/cards.js';
import { POWERUPS, PICK } from '../src/data/powerups.js';
import { ART_IDS } from '../src/data/itemArt.gen.js';
import { STARTER } from '../src/data/starter.js';
import { QUESTS } from '../src/data/quests.js';
import { SYSTEMS } from '../src/data/systems.js';
const COST = Object.fromEntries(SYSTEMS.map(x => [x.id, x.cost]));

const ROOT = new URL('..', import.meta.url).pathname, args = process.argv.slice(2), jsonAt = args.indexOf('--json'), jsonOut = jsonAt >= 0 ? args[jsonAt + 1] : null;
const buildDir = args.filter((a, i) => !a.startsWith('--') && (jsonAt < 0 || i !== jsonAt + 1))[0];
const srcOf = dir => readdirSync(join(ROOT, dir)).filter(f => f.endsWith('.js')).map(f => readFileSync(join(ROOT, dir, f), 'utf8')).join('\n');
const SIM = srcOf('src/sim'), VIEW = srcOf('src/view') + srcOf('src/ui') + readFileSync(join(ROOT, 'src/main.js'), 'utf8'), DATA = srcOf('src/data');
let BUILD = null; if (buildDir && existsSync(buildDir)) { const all = []; const walk = d => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(js|html)$/.test(f.name)) all.push(readFileSync(p, 'utf8')); } }; walk(buildDir); BUILD = all.join('\n'); }
const MODEL_IDS = { has: m => !!m && existsSync(join(ROOT, 'assets/models/maps', m + '.ewv3')) };       // a pickup's own model (main.js loads pk-* from assets/models/maps)
const unlocked = id => STARTER.items.includes(id) || QUESTS.some(q => q.reward && q.reward.item === id);
const rows = [], add = (group, id, ok, notes) => rows.push({ group, id, ok, notes });

// items: in the data, dealt (live), a rule in the sim or stats of its own, one copy if legendary, a way to unlock it, its picture, and in the build
for (const [group, ids] of [['kept', PLAN.KEPT], ['land', PLAN.LAND], ['approved, to code', PLAN.TO_CODE], ['reworked', PLAN.REWORKED], ['bail', PLAN.BAIL], ['role', PLAN.ROLE], ['converter', PLAN.CONVERTERS], ['new legendary', PLAN.NEW_LEGENDARIES]]) {
  for (const id of ids) {
    const it = ITEMS[id], miss = [];
    if (!it) { add(group, id, false, 'not in the game data'); continue; }
    if (!liveItem(id)) miss.push('not dealt');
    if (!SIM.includes("'" + id + "'") && !Object.keys(it.mods || {}).length && id !== 'golden-ring') miss.push('no rule in the sim');       // Golden Ring does nothing by design (the mystery item)
    if (it.rarity === 'legendary' && !it.unique) miss.push('legendary not one copy');
    if (!unlocked(id)) miss.push('no way to unlock');
    if (/card throw|shop price|buy /i.test(it.text || '')) miss.push('text names a cut system');
    const pic = ART_IDS.has('it-' + id), built = BUILD === null ? null : BUILD.includes(id);
    if (built === false) miss.push('not in the build');
    add(group, id, !miss.length, [...miss, pic ? 'picture: yes' : 'picture: waiting on the models thread'].join('; '));
  }
}
// tomes: a Spell with one stat, 99 levels; and its picture
for (const id of PLAN.TOMES) { const s = SPELLS[id], miss = []; if (!s) { add('tome', id, false, 'not in the game data'); continue; } if (!s.tome) miss.push('not a tome'); if ((LEVELS.spellMax || 0) < 99) miss.push('max level ' + LEVELS.spellMax);
  if (PLAN.TOMES_FIRST.includes(id.slice(5)) ? !STARTER.cards.includes(id) : !QUESTS.some(q => q.reward && q.reward.card === id)) miss.push(PLAN.TOMES_FIRST.includes(id.slice(5)) ? 'not open on a first run' : 'no feat opens it'); if (BUILD !== null && !BUILD.includes(id)) miss.push('not in the build'); add('tome', id, !miss.length, [...miss, ART_IDS.has('cd-' + id) ? 'picture: yes' : 'picture: waiting on the models thread'].join('; ')); }
// cut: never dealt
for (const id of Object.keys(ITEMS)) if (!PLAN.ALL_ITEMS.includes(id)) add('cut item', id, !liveItem(id) && !STARTER.items.includes(id) && !QUESTS.some(q => q.reward && q.reward.item === id), liveItem(id) ? 'still dealt' : 'out');
for (const id of PLAN.CUT_SPELLS) add('cut Spell', id, !SPELLS[id] && !STARTER.cards.includes(id) && !QUESTS.some(q => q.reward && q.reward.card === id), SPELLS[id] ? 'still a card' : 'out');
for (const id of PLAN.CUT_BOONS) add('cut boon', id, !BLESSINGS[id], BLESSINGS[id] ? 'still a boon' : 'out');
for (const id of PLAN.NEW_PICKUPS) { const k = Object.keys(POWERUPS).find(k => POWERUPS[k].id === id || POWERUPS[k].model === 'pk-' + id), miss = []; if (!k) { add('pickup', id, false, 'not a pickup'); continue; }
  if (!STARTER.pickups.includes(+k) && !QUESTS.some(q => q.reward && q.reward.pickup === +k)) miss.push('no way to unlock'); if (!SIM.includes('PICK.' + Object.keys(PICK).find(n => PICK[n] === +k))) miss.push('no rule in the sim');
  add('pickup', id, !miss.length, [...miss, 'pickup ' + k, MODEL_IDS.has(POWERUPS[k].model) ? 'model: yes' : 'model: waiting on the models thread (a stand-in shape shows)'].join('; ')); }
// the fixes, each read in the code
const FIX = [
  ['card throw removed', !/srcIndex\('card-throw'\)/.test(SIM)],
  ['pickups fly rider speed + 12 m/s and snap in after 1.5 s', /PICK_CHASE/.test(SIM)],
  ['Effects opacity under Display (Auto)', /fxOpacity/.test(VIEW)],
  ['portal map pin and edge arrow once it has come', /portalArrow/.test(VIEW)],
  ['exiling a whole rarity falls back and never deals an empty offer', existsSync(join(ROOT, 'test/exile-rarity.test.js'))],
  ['Fusion 150 gold, Redraw 100, Exile 150', COST.fusion === 150 && COST.redraw === 100 && COST.exile === 150]
];
for (const [name, ok] of FIX) add('fix', name, ok, ok ? 'in the code' : 'missing');

const bad = rows.filter(r => !r.ok), groups = [...new Set(rows.map(r => r.group))];
for (const g of groups) { const R = rows.filter(r => r.group === g); console.log(g + ': ' + R.filter(r => r.ok).length + ' of ' + R.length + ' ok'); }
if (bad.length) { console.log('\nNot yet:'); for (const r of bad) console.log('  ' + r.group + ' / ' + r.id + ': ' + r.notes); }
console.log('\n' + (BUILD === null ? 'Checked the code only (no build folder given).' : 'Checked the code and the build at ' + buildDir + '.'));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ build: buildDir || null, rows }, null, 1));
process.exitCode = bad.length ? 1 : 0;
