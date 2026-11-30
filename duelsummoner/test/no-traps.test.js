// The owner, 29 Nov 2026, 8:59 PM ET (Bible CARD-08, CARD-10): "They're no longer called traps, they're just all spells".
// No text the player reads says Trap. Internal names and save keys keep the old word so saves still load.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS, QUEST_TABS } from '../src/data/quests.js';
import { ITEMS } from '../src/data/items.js';
import { SYSTEMS } from '../src/data/systems.js';
import { readFileSync, readdirSync } from 'node:fs';

const said = s => /\btraps?\b/i.test(String(s || ''));
test('no quest, quest tab or system says Trap', () => {
  assert.ok(!QUEST_TABS.some(said), QUEST_TABS.join(', '));
  for (const q of Object.values(QUESTS)) assert.ok(!said(q.text) && !said(q.name) && !said(q.tab), q.id + ': ' + q.text);
  for (const s of SYSTEMS) assert.ok(!said(s.name) && !said(s.text), s.id);
});
test('item texts do not say Trap (item ids keep the old word)', () => {
  for (const [id, it] of Object.entries(ITEMS)) assert.ok(!said(it.text), id + ': ' + it.text);
});
test('no string on any screen says Trap', () => {
  for (const f of readdirSync(new URL('../src/view/', import.meta.url)).filter(n => n.endsWith('.js')).map(n => 'view/' + n).concat(readdirSync(new URL('../src/ui/', import.meta.url)).filter(n => n.endsWith('.js')).map(n => 'ui/' + n), ['main.js'])) {
    const src = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of src.matchAll(/'[^'\n]*'|"[^"\n]*"|`[^`]*`/g)) assert.ok(!/\bTraps?\b|\bTRAP\b/.test(m[0]), f + '.js: ' + m[0]);
  }
});
