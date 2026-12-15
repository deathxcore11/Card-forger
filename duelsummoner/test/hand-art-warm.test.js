// Review desk item 6 (14 Dec): the run's first summon card started blank, because its picture was only drawn when the hand first asked for it.
// The bridge now draws the first summon's picture while the player picks a duelist or a map.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/ui/dsui-bridge.js', import.meta.url), 'utf8');
test('the first summon card is drawn before the run starts', () => {
  const line = src.split('\n').find(l => l.includes("ui.on('navstart'") && l.includes('summonArt('));
  assert.ok(line, 'a navstart hook draws the start summon');
  assert.match(line, /'map'/); assert.match(line, /\.start/);
});
