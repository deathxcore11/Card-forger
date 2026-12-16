// Guards a real fault seen live: this exact Modern Burn list was planned as "Control" and the coach
// told the player that Monastery Swiftspear and Eidolon of the Great Revel were off-plan ("a small
// beater that trades poorly late"). Burn has 12 creatures and its burn spells counted as interaction.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {S, blank} from './store.js';
import {setMtgTags} from './mtg-tags.js';
import {mtgConstructedPower} from './deckpower.js';

const key = n => String(n).toLowerCase();
S.state = blank();
setMtgTags(JSON.parse(fs.readFileSync(new URL('./mtg-tags.json', import.meta.url), 'utf8')));
const fixture = JSON.parse(fs.readFileSync(new URL('./tests/fixtures/boros-burn-cards.json', import.meta.url), 'utf8'));
S.catalog = fixture.cards;

const BURN = [['Goblin Guide', 4], ['Monastery Swiftspear', 4], ['Eidolon of the Great Revel', 4], ['Lightning Bolt', 4], ['Lava Spike', 4], ['Rift Bolt', 4],
  ['Boros Charm', 4], ['Lightning Helix', 4], ['Skewer the Critics', 4], ['Searing Blaze', 2], ['Skullcrack', 2], ['Inspiring Vantage', 4], ['Sacred Foundry', 4],
  ['Sunbaked Canyon', 4], ['Fiery Islet', 2], ['Mountain', 6]].map(([name, qty]) => ({name, qty}));
assert.equal(BURN.reduce((a, r) => a + r.qty, 0), 60);
for (const r of BURN) assert(fixture.cards[key(r.name)], 'fixture has ' + r.name);

const res = mtgConstructedPower({cards: BURN}, fixture.cards, key, 60);
assert(res.plan.startsWith('Aggro'), 'Burn plan is ' + res.plan);
const plan = res.parts.find(p => String(p.label).startsWith('Plan'));
assert(plan, 'Plan part exists');
for (const c of plan.cards || []) assert(!/^(Goblin Guide|Monastery Swiftspear|Eidolon of the Great Revel)/.test(c.name), 'off-plan: ' + c.name);
assert(!/trades poorly/.test(plan.why || ''), plan.why);

// Guard: the rule changes no plan across the real placing lists (40 to 80 cards).
const B = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./test-fixtures/power-bench.json.gz', import.meta.url))));
S.catalog = B.mtg.cards;
const counts = {};
for (const c of B.mtg.cases) {
  const n = c.cards.reduce((a, r) => a + r.qty, 0);
  if (n < 40 || n > 80) continue;
  const r = mtgConstructedPower({cards: c.cards}, B.mtg.cards, key, c.fmt === 'EDH' ? 100 : 60);
  if (!r.stats) continue;
  const first = r.plan.split(/\s/)[0];
  counts[first] = (counts[first] || 0) + 1;
}
assert.deepEqual(counts, {Aggro: 67, Control: 44, Midrange: 15, Ramp: 12});
console.log('PASS test-power-burn-plan');
