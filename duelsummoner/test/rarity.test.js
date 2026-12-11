// Rarity: Epics and Legendaries stay special. The table (src/data/rarity.js) is read by every roll of a run; these checks play the loot schedule
// of whole runs through the game's own rolls (tools/raritysample.mjs) and hold the owner's rules and the Bible's numbers:
// per Medium run about 3 to 6 Epics and 0 to 2 Legendaries are shown, the first Epic after minute 4 and the first Legendary after minute 10
// as a rule, a Legendary before minute 5 in under 3 runs in 100, Hard and later stages a little richer, luck a nudge and never a flood.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RARITY, TIERS, tierOdds, tierMul, rollTier, onsetOf } from '../src/data/rarity.js';
import { rollSummon } from '../src/data/summonMods.js';
import { rollItemTier } from '../src/sim/field.js';
import { rideShrineDone } from '../src/sim/world.js';
import { ENCOUNTERS } from '../src/data/encounters.js';
import { sampleRun } from '../tools/raritysample.mjs';
import { summarise } from '../tools/rarityreport.mjs';

const N = 300;
const runs = (diff, opts) => Array.from({ length: N }, (_, i) => sampleRun(diff, 1 + i, opts));
const all = s => s.rows.find(r => r.source === 'ALL');
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

test('rarity: a warmed-up stage 1 Medium chest is the Bible table (Gold 62/30/7/1, better Chest 0/79/19/2)', () => {
  const warm = { minute: 30, stage: 0, difficulty: 'medium', luck: 0 };
  for (const [src, want] of [['chest', [62, 30, 7, 1]], ['elite', [0, 79, 19, 2]]]) { const o = tierOdds(src, warm); TIERS.forEach((k, i) => assert.ok(Math.abs(o[k] * 100 - want[i]) < 1e-9, src + ' ' + k)); }
});

test('rarity: the clock opens Epics after 3:00 and Legendaries after 6:00; before that they are near zero', () => {
  assert.equal(onsetOf('legendary', 0), RARITY.onset.legendary.floor); assert.equal(onsetOf('legendary', 30), 1); assert.equal(onsetOf('common', 0), 1);
  const first = { minute: 2, stage: 0, difficulty: 'hard', luck: 0.3 };       // the richest early case: Hard and great luck
  assert.ok(tierOdds('elite', first).legendary < 0.003, 'an elite chest at 2:00 is a Legendary less than 3 times in 1000');
  assert.ok(tierOdds('chest', first).legendary < 0.001);
  assert.ok(tierOdds('chest', { minute: 2, stage: 0, difficulty: 'medium' }).epic < 0.015, 'a plain chest at 2:00 is rarely Epic');
  for (let m = 0; m < 40; m++) for (const k of ['epic', 'legendary']) assert.ok(tierMul(k, { minute: m + 1 }) >= tierMul(k, { minute: m }), k + ' weights never fall with the clock');
});

test('rarity: luck and Stakes nudge, never flood (x' + RARITY.luck.max + ' at most)', () => {
  const late = { minute: 36, stage: 2, difficulty: 'hard' }, none = tierOdds('elite', { ...late, luck: 0 }), huge = tierOdds('elite', { ...late, luck: 5 });
  assert.ok(huge.legendary / none.legendary <= RARITY.luck.max + 1e-9);
  assert.ok(huge.legendary < 0.15, 'even the richest chest of a run is a Legendary less than 15 times in 100: ' + huge.legendary.toFixed(3));
});

test('rarity: the sim rolls its chests from the table (Elite for a sealed chest or a Trophy)', () => {
  const g = { sc: 0, scTotal: 0, stage: 0, big: true, difficulty: 'medium', mods: { luck: 0 }, stakes: 30, rl: rng(7) }, n = 20000; let leg = 0, legE = 0;
  for (let i = 0; i < n; i++) { if (rollItemTier(g, {}) === 'legendary') leg++; if (rollItemTier(g, { trophy: true }) === 'legendary') legE++; }
  assert.ok(leg / n < 0.002 && legE / n < 0.004, 'at 0:00 a chest is almost never Legendary (' + leg + ', ' + legE + ' in ' + n + ')');
  g.scTotal = 24 * 60; g.stage = 2; let late = 0; for (let i = 0; i < n; i++) if (rollItemTier(g, { trophy: true }) === 'legendary') late++;
  assert.ok(late / n > 0.03 && late / n < 0.12, 'a Trophy in stage 3 is Legendary now and then: ' + (late / n).toFixed(3));
});

test('rarity: a summon copy\'s Mythic is near impossible at the start and grows with the run', () => {
  const r = rng(11), n = 20000; let early = 0, late = 0;
  for (let i = 0; i < n; i++) { if (rollSummon(r, 0.3, 'any', null, { minute: 1, stage: 0, difficulty: 'medium' }).rarity === 'mythic') early++; if (rollSummon(r, 0, 'any', null, { minute: 30, stage: 1, difficulty: 'medium' }).rarity === 'mythic') late++; }
  assert.ok(early / n < 0.006, 'Mythic at 1:00 with 30% luck: ' + early); assert.ok(late / n > 0.015 && late / n < 0.05, 'Mythic in stage 2: ' + late);
});

test('rarity: a ridden ring\'s lap lifts a boon to Rare at most; Flow x5 still promises Epic', () => {
  const R = ENCOUNTERS.shrines.rarity, mk = rars => ({ cards: rars.map(r => ({ id: 'might', rarity: r, mult: R.mult[r] })), done: false }), g = { event() {}, emit() {}, items: [], blessings: [] };
  const s = mk(['common', 'rare', 'epic']); rideShrineDone(g, s, null, true, 'Two laps');
  assert.deepEqual(s.cards.map(c => c.rarity), ['rare', 'rare', 'epic']);
  const f = mk(['common', 'rare', 'epic']); rideShrineDone(g, f, 'epic', true, 'Two laps');
  assert.deepEqual(f.cards.map(c => c.rarity), ['epic', 'epic', 'epic'], 'Flow x5 makes each at least Epic, and nothing becomes Legendary');
});

test('rarity: ' + N + ' Medium runs show 3 to 6 Epics and 0 to 2 Legendaries, late, and almost never before minute 5', () => {
  const s = all(summarise(runs('medium')));
  assert.ok(s.epicPerRun >= 3 && s.epicPerRun <= 6, 'Epics a run: ' + s.epicPerRun);
  assert.ok(s.legPerRun > 0.1 && s.legPerRun <= 2, 'Legendaries a run: ' + s.legPerRun);
  assert.ok(s.firstEpicMed >= 4, 'first Epic, median minute: ' + s.firstEpicMed);
  assert.ok(s.firstLegMed >= 10, 'first Legendary, median minute: ' + s.firstLegMed);
  assert.ok(s.legBefore5 < 3, 'runs with a Legendary before 5:00: ' + s.legBefore5 + '%');
});

test('rarity: Hard and later stages pay a little more, Easy a little less, and luck only nudges', () => {
  const e = all(summarise(runs('easy'))), m = all(summarise(runs('medium'))), h = all(summarise(runs('hard'))), lucky = all(summarise(runs('medium', { luck: 0.3 })));
  assert.ok(e.epicPerRun < m.epicPerRun && m.epicPerRun < h.epicPerRun); assert.ok(e.legPerRun <= m.legPerRun && m.legPerRun < h.legPerRun);
  assert.ok(h.legPerRun <= 2.5, 'Hard Legendaries a run: ' + h.legPerRun); assert.ok(h.legBefore5 < 3 && e.legBefore5 < 3);
  assert.ok(lucky.legPerRun < 1,       // summon copies read luck up to 30% (SUM-13), so their Mythics count for more here than the 1.4 cap on items alone
     '30% luck, Legendaries a run: ' + lucky.legPerRun);
  assert.ok(lucky.legBefore5 < 3, '30% luck, a Legendary before 5:00: ' + lucky.legBefore5 + '%');
});

test('rarity: the rolls before the table broke these rules (the sampler\'s --old model), so the checks bite', () => {
  const s = all(summarise(runs('medium', { old: true })));
  assert.ok(s.epicPerRun > 6 && s.legBefore5 > 3, 'old: ' + s.epicPerRun + ' Epics, ' + s.legBefore5 + '% early Legendary');
});

test('rarity: one roll is one draw from the stream', () => {
  let n = 0; const r = () => { n++; return 0.5; }; rollTier('boon', { minute: 3 }, r); assert.equal(n, 1);
});
