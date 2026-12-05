// Sleeves (the owner's yes, 5 Dec 4:46 PM ET; Bible ch.7 CARD-12): the 27 tomes are card sleeves, named "<Stat> Sleeve", one spot per slot on the board,
// one colour per family, level is strength, a level-up ring in the roll's colour, a beat per spot, sets tie by family. Stats, steps and ids are unchanged.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOME_LIST, TOME_MUL } from '../src/data/tomes.js';
import { SPELLS } from '../src/data/cards.js';
import { ITEMS } from '../src/data/items.js';
import { QUESTS, QUEST_TABS } from '../src/data/quests.js';
import { SYSTEMS } from '../src/data/systems.js';
import { SLEEVE_FAMILIES, SLEEVE_OF, sleeveFamily, sleeveColor, sleeveStrength, sleeveBeats, sleeveSets, rollOfStep, SLEEVE_ROLL_COLOR, SLEEVE_SPOTS } from '../src/data/sleeves.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('every one of the 27 is a Sleeve by name, in one of the six families, with the agreed colours', () => {
  assert.equal(TOME_LIST.length, 27);
  for (const t of TOME_LIST) { assert.equal(SPELLS[t.id].name, t.name + ' Sleeve'); assert.ok(SLEEVE_OF[t.stat], t.stat + ' has a family'); assert.ok(SLEEVE_FAMILIES[sleeveFamily(t.id)]); }
  assert.equal(Object.keys(SLEEVE_OF).length, 27);
  const fam = f => TOME_LIST.filter(t => sleeveFamily(t.id) === f).map(t => t.stat).sort();
  assert.deepEqual(fam('strike'), ['edge', 'growth', 'might', 'ruin', 'tempo']); assert.deepEqual(fam('reach'), ['luck', 'pull', 'reach', 'width']);
  assert.deepEqual(fam('hex'), ['affinity', 'brand', 'chain', 'echo', 'hold', 'linger', 'spread']); assert.deepEqual(fam('ward'), ['bulwark', 'grudge', 'heart', 'mend']);
  assert.deepEqual(fam('ride'), ['balance', 'flow', 'overture', 'steady']); assert.deepEqual(fam('bargain'), ['dread', 'gamble', 'toll']);
  assert.equal(SLEEVE_FAMILIES.strike.base, '#ff8a4c'); assert.equal(SLEEVE_FAMILIES.reach.base, '#e9c46a'); assert.equal(SLEEVE_FAMILIES.hex.base, '#5ef2ff'); assert.equal(SLEEVE_FAMILIES.ward.base, '#5fd08a'); assert.equal(SLEEVE_FAMILIES.ride.base, '#ff5fae');
  assert.equal(sleeveColor('tome-toll'), SLEEVE_FAMILIES.bargain.glow, 'Bargain draws in its bone glow (near-black adds no light)');
  for (const t of TOME_LIST) { const c = parseInt(sleeveColor(t.id).slice(1), 16), r = c >> 16, g = (c >> 8) & 255, b = c & 255; assert.ok(!(r > 180 && g < 80 && b < 80), t.stat + ' is not red'); assert.ok(!(b > 160 && r > 100 && g < 90), t.stat + ' is not violet'); }
});

test('level is strength, a roll names its rarity from the step, beats keep their spots, sets tie by family', () => {
  assert.ok(Math.abs(sleeveStrength(1) - 0.22) < 1e-9); assert.equal(sleeveStrength(99), 1); for (let l = 1; l < 99; l++) assert.ok(sleeveStrength(l + 1) > sleeveStrength(l));
  for (const [k, v] of Object.entries(TOME_MUL)) { assert.equal(rollOfStep(v), k); assert.ok(SLEEVE_ROLL_COLOR[k]); }
  assert.deepEqual(SLEEVE_SPOTS.map(s => s.beat), ['bar', 'beat', 'backbeat', 'off']);
  const on = sleeveBeats(0); assert.ok(on[0] > 0.99 && on[1] > 0.99 && on[2] === 0, 'the downbeat: the bar and the beat, not the backbeat');
  assert.ok(sleeveBeats(1)[2] > 0.99 && sleeveBeats(1)[0] === 0, 'beat 2: the backbeat'); assert.ok(sleeveBeats(0.5)[3] > 0.99, 'the off-beat');
  assert.deepEqual(sleeveBeats(0, true), [0, 0, 0, 0], 'Reduce motion holds them still');
  const S = sleeveSets([{ id: 'tome-might' }, { id: 'tome-edge' }, { id: 'tome-pull' }, null]); assert.deepEqual(S.strike, [0, 1]); assert.deepEqual(S.reach, [2]);
});

test('the player reads Sleeve, never Spell: tabs, Deck Box, quests, offers, pause, HUD, kit', () => {
  assert.ok(QUEST_TABS.includes('Sleeves') && !QUEST_TABS.includes('Spells')); const said = QUESTS.filter(q => /\bSpells?\b/.test(q.tab + ' ' + q.name + ' ' + q.text)).map(q => q.id); assert.deepEqual(said, ['unlock-item-trap-spring'], 'no quest says Spell (Spell Spring\'s own name waits on the Bible thread)');
  for (const id of ['sz2', 'sz3', 'sz4']) { const s = SYSTEMS.find(x => x.id === id); assert.match(s.name, /Sleeve slot/); assert.ok(!/Spell/.test(s.name + s.text)); }
  for (const f of ['view/menus.js', 'view/pause.js', 'view/offer.js', 'view/metaui.js', 'view/hud.js', 'ui/dsui-map.js', 'ui/kit/dsui-screens.js', 'ui/settings-schema.js', 'data/systems.js', 'data/quests.js']) {
    const strs = (src(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').match(/(['"`])(?:(?!\1)[^\\\n]|\\.)*\1/g) || []).filter(x => /\bSpells?\b|\bSPELL\b/.test(x));
    assert.deepEqual(strs, [], f + ' still shows Spell');
  }
});

test('the three items that held the word are renamed, ids kept', () => {
  assert.equal(ITEMS['card-sharps-sleeve'].name, "Card Sharp's Cuff"); assert.equal(ITEMS['twin-sleeve'].name, 'Twin Clasp'); assert.equal(ITEMS['spare-sleeve'].name, 'Spare Link');
  for (const [id, it] of Object.entries(ITEMS)) if (!it.cut) assert.ok(!/Sleeve/.test(it.name), id + ': only the Spell cards are Sleeves');
  assert.deepEqual(Object.keys(ITEMS).filter(id => !ITEMS[id].cut && /\bSpells?\b/.test(ITEMS[id].name + ' ' + ITEMS[id].text)), ['trap-spring'], 'only Spell Spring still says Spell: its name and trigger wait on the Bible thread');
});

test('the board wears them: one view in the board frame, faded by Effects opacity, still under Reduce motion', () => {
  const a = src('view/actors.js'); assert.match(a, /import \{ SleeveView \} from '\.\/sleeves\.js';/); assert.match(a, /this\._sleeves\.update\(g\.field && g\.field\.spells, \{[^}]*reduce: !!window\.__dsCalm, op: this\.own \? this\.own\.op : 1 \}\)/);
  const v = src('view/sleeves.js'); assert.match(v, /sleeveBeats\(/); assert.match(v, /\* op;/); assert.match(v, /SLEEVE_ROLL_COLOR\[rollOfStep/);
});

test('the kit says Sleeve too: its 27 entries are "<Stat> Sleeve", and the Deck Box rows take the game\'s own names and words', () => {
  const r = {}; new Function('globalThis', 'window', src('ui/kit/dsui-data.js'))(r, r); const d = r.DSUI.data;
  assert.equal(d.spells.length, 27); for (const s of d.spells) { assert.equal(s.kind, 'Sleeve'); assert.equal(s.n, SPELLS[s.id.replace(/^cd-/, '')].name); }
  assert.ok(!d.deck.some(u => /\bSpells?\b/.test(u.n + ' ' + u.t)), 'no Deck Box row says Spell');
  assert.match(src('ui/dsui-bridge.js'), /const D = DECK_BOX\[UPGRADE_KEYS\[i\]\]; if \(D\) \{ u\.n = D\.name; u\.t = D\.text; \}/);
});
