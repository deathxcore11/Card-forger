// Bible ch.7, 7.2 "A level-up is never dead" (5 Dec): a Sleeve whose stat has met its ceiling shows MAX and leaves the level-up offers, like a maxed weapon in
// Vampire Survivors. The exact inputs that broke (12 Dec, the coordinator's sweep): at common steps Spread and Bulwark hit their ceiling at level 13, Reach at 17,
// Steady at 19, Linger at 25, Hold at 34, and Edge and Width at 20 and 19 (the same at level 20 and 40 in the Map 2 round 1 runs); Luck stopped changing any roll
// past 0.4. The old code kept dealing all of them to level 99. These tests fail on the old code (no sleeveCaps.js, and candidates() offered every one).
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { recompute, candidates, buildOffer, boundFolio } from '../src/sim/field.js';
import { sleeveMaxed, sleeveLevelDead, CAPPED_SLEEVES, LUCK_TOP } from '../src/sim/sleeveCaps.js';
import { TOMES, BOUND_PAGES } from '../src/data/tomes.js';
import { spellsFromField, dressSpellForKit, spellKey } from '../src/ui/dsui-map.js';

const mk = (duelist, seed) => { const g = new Game(seed || 808, { mode: 'run', duelist: duelist || 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const hold = (g, id, level) => { const i = g.field.spells.findIndex(s => !s); g.field.spells[i] = { id, level, sum: level, cd: 0, rootFx: 0 }; recompute(g); return g.field.spells[i]; };
const offered = (g, id) => candidates(g).some(c => c.id === id && !c.isNew);

// [the Sleeve, the common level where it first adds nothing more, a level just under it]
const CASES = [['tome-spread', 13, 12], ['tome-bulwark', 13, 12], ['tome-reach', 17, 16], ['tome-steady', 19, 18], ['tome-linger', 25, 24], ['tome-hold', 34, 33],
  ['tome-edge', 20, 19], ['tome-width', 19, 18], ['tome-luck', 14, 13], ['tome-ruin', 25, 24], ['tome-pull', 12, 11]];

for (const [id, at, under] of CASES) test(TOMES[id].card + ': still dealt at level ' + under + ', MAX and never dealt again from level ' + at, () => {
  const g = mk(); hold(g, id, under);
  assert.equal(sleeveMaxed(g, id), false, 'under the ceiling'); assert.ok(offered(g, id), 'a level that still adds is dealt');
  const g2 = mk(); hold(g2, id, at);
  assert.equal(sleeveMaxed(g2, id), true, 'at the ceiling'); assert.equal(offered(g2, id), false, 'a level that adds nothing is never dealt');
  for (let n = 0; n < 40; n++) assert.ok(!buildOffer(g2).some(c => c.id === id), 'never in a hand');
});

test('every Sleeve with a hidden ceiling is covered, and the uncapped ones are never MAX however high they go', () => {
  assert.deepEqual(CASES.map(c => c[0]).sort(), CAPPED_SLEEVES.filter(id => id !== 'tome-heart' && id !== 'tome-affinity').sort());
  for (const id of Object.keys(TOMES)) { if (CAPPED_SLEEVES.includes(id)) continue; const g = mk(); hold(g, id, 99); assert.equal(sleeveMaxed(g, id), false, id); }
  assert.ok(Math.abs(LUCK_TOP - 0.4) < 1e-9, 'luck stops changing rolls at 0.4 (card and chest tiers); the summon tilt stops at 0.3');
});

test('Steady is full only on its own: Soft Wheels share the points kept, but only Steady keeps Flow after a bail (CARD-13)', () => {
  const g = mk(); g.items = ['soft-wheels', 'soft-wheels', 'soft-wheels']; hold(g, 'tome-steady', 4); assert.equal(sleeveMaxed(g, 'tome-steady'), false, 'Soft Wheels 0.6 + Steady 0.16: Steady still adds Flow kept');
  assert.ok(offered(g, 'tome-steady'));
});

test('a new Sleeve whose stat is already full from other sources is not dealt into a free slot', () => {
  const g = mk(); recompute(g); assert.ok(candidates(g).some(c => c.id === 'tome-edge' && c.isNew), 'dealt while crit has room');
  g.mods.crit = 0.6; assert.ok(!candidates(g).some(c => c.id === 'tome-edge'), 'crit full: Edge is not dealt');
});

test('Glass Oath holds 1 LP, so Heart is MAX from its first level', () => {
  const g = mk(); hold(g, 'tome-heart', 1); assert.equal(sleeveMaxed(g, 'tome-heart'), false);
  g.oaths = { glass: true }; assert.equal(sleeveMaxed(g, 'tome-heart'), true); assert.equal(offered(g, 'tome-heart'), false);
});

test('Affinity is MAX once every element on the field is at the Affinity ceiling', () => {
  const g = mk(); hold(g, 'tome-affinity', 10); assert.equal(sleeveMaxed(g, 'tome-affinity'), false);
  for (let k = 0; k < 8; k++) g.mods.aff[k] = 2; assert.equal(sleeveMaxed(g, 'tome-affinity'), true);
});

test('Oren: Bound Pages read every Sleeve level, so a full Sleeve still levels until the Pages are full, and the Folio skips a dead one', () => {
  const g = mk('oren'); hold(g, 'tome-spread', 13); assert.equal(sleeveMaxed(g, 'tome-spread'), true);
  assert.equal(sleeveLevelDead(g, 'tome-spread'), false, '13 levels is +26%, under the +60% cap'); assert.ok(offered(g, 'tome-spread'));
  const full = Math.ceil(BOUND_PAGES.cap / BOUND_PAGES.perLevel); g.field.spells[0].level = full; g.field.spells[0].sum = full; recompute(g);
  assert.equal(sleeveLevelDead(g, 'tome-spread'), true); assert.equal(offered(g, 'tome-spread'), false);
  hold(g, 'tome-might', 1); g.folioN = BOUND_PAGES.every - 1; assert.ok(boundFolio(g)); assert.equal(g.field.spells[0].level, full, 'the dead Spread is skipped'); assert.equal(g.field.spells[1].level, 2, 'Might takes the free level');
});

test('the kit zone and its key read MAX once the Sleeve is full', () => {
  const g = mk(); hold(g, 'tome-spread', 13);
  const z = spellsFromField(g.field.spells, s => dressSpellForKit(s, g)); assert.equal(z[0].mx, 1);
  const g2 = mk(); hold(g2, 'tome-spread', 12); const z2 = spellsFromField(g2.field.spells, s => dressSpellForKit(s, g2)); assert.equal(z2[0].mx, undefined);
  assert.notEqual(spellKey(z), spellKey(spellsFromField(g.field.spells, s => dressSpellForKit(s, null))), 'MAX changes the key, so the zone redraws');
});
