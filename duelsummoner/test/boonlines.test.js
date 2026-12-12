import { rideShrineDone } from '../src/sim/world.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { addBlessing, lineHeld } from '../src/sim/field.js';
import { BLESSINGS } from '../src/data/items.js'; import { BOON_LINES, LINE_RANKS } from '../src/data/boonlines.js';
import { offerCardsFromGame } from '../src/ui/dsui-map.js';
const artOf = c => 'bl-' + c.id;       // the offer's picture rule for a boon (src/view/offer.js artOf, a browser module)
const mk = () => { const g = new Game(4711, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; return g; };
const LINES = ['fire', 'ice', 'lightning', 'poison', 'wind', 'earth', 'light', 'dark', 'pack', 'card-storm', 'reaction', 'pain', 'greed', 'mark'];

test('boon lines: the 14 lines are boons of the ring, each with its bl- picture', () => {
  assert.deepEqual(Object.keys(BOON_LINES).sort(), LINES.slice().sort());
  for (const id of LINES) { assert.ok(BLESSINGS[id] && BLESSINGS[id].line && BLESSINGS[id].big); }
});

test('boon lines: three ranks add, the fourth take is the capstone, then the line is finished', () => {
  const g = mk(), a0 = g.mods.aff[0], b0 = g.mods.burnDur;
  for (let r = 1; r <= LINE_RANKS; r++) { addBlessing(g, 'fire', 1); assert.equal(lineHeld(g, 'fire'), r); }
  assert.ok(Math.abs(g.mods.aff[0] - a0 - 0.30) < 1e-9, 'three ranks of +10% Fire'); assert.ok(Math.abs(g.mods.burnDur - b0 - 1.5) < 1e-9);
  const d0 = g.mods.burnDps; addBlessing(g, 'fire', 2); assert.ok(Math.abs(g.mods.aff[0] - a0 - 0.70) < 1e-9, 'capstone +20% at x2'); assert.ok(Math.abs(g.mods.burnDps - d0 - 2) < 1e-9);
  addBlessing(g, 'fire', 1); assert.equal(lineHeld(g, 'fire'), 4, 'a finished line takes no fifth');
  const h = mk(), m0 = h.mods.monsterRate; addBlessing(h, 'pack', 1.4); assert.ok(h.mods.monsterRate > m0);
  const k = mk(), r0 = k.mods.aff.slice(); addBlessing(k, 'reaction', 1); assert.ok(Math.abs(k.mods.reactDmg - 0.08) < 1e-9, 'Reaction line: +8% reaction damage'); for (let i = 0; i < 8; i++) assert.ok(Math.abs(k.mods.aff[i] - r0[i]) < 1e-9, 'no element damage');
});

test('boon lines: a ring deals them with the next rank on the card, shown on the kit', () => {
  let g = null, s = null;
  for (let seed = 1; seed < 60 && !s; seed++) { g = new Game(seed, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); s = g.world.shrines.find(x => x.cards.some(c => BLESSINGS[c.id].line)); }
  assert.ok(s, 'some ring on the open desert deals a line');
  const c = s.cards.find(x => BLESSINGS[x.id].line); addBlessing(g, c.id, 1);
  rideShrineDone(g, s, null, false, 'A lap');       // (one boon ring, 11 Dec: a course shrine is ridden, never stood in; test/ride.test.js rides the courses)
  assert.equal(g.offer && g.offer.type, 'blessing'); const oc = g.offer.cards.find(x => x.id === c.id);
  assert.equal(oc.rank, 2); assert.match(oc.lineLabel, /line · rank 2 of 3$/);
  const kit = offerCardsFromGame(g.offer, x => ({ name: BLESSINGS[x.id].name, text: BLESSINGS[x.id].text, art: artOf(x) }), () => null).find(k => k.id === 'bl-' + c.id);
  assert.ok(kit, 'the kit card wears bl-' + c.id); assert.equal(kit.line, oc.lineLabel); assert.equal(kit.t, oc.text);
});

test('one boon ring: Full Moon Seal lifts a ridden shrine a tier too, unless the rider bailed while riding it (Bible v127)', () => {
  const g = mk(); g.v2 = { 'full-moon-seal': 1 };
  const [a, b] = g.world.shrines.filter(s => s.form !== 'stand'); assert.ok(a && b, 'two course shrines');
  for (const s of [a, b]) for (const c of s.cards) c.rarity = 'common';
  rideShrineDone(g, a, null, false, 'A lap'); assert.ok(a.cards.every(c => c.rarity === 'rare'), 'moon: Common to Rare'); g.offer = null;
  b.bailed = true; rideShrineDone(g, b, null, false, 'A lap'); assert.ok(b.cards.every(c => c.rarity === 'common'), 'a bail spoils the moon');
});
