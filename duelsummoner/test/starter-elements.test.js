// Bible ELEM-16: the four starters keep their own attacks and level effects, and their hits join the element rule: the hit applies the element, and Fire from the Wyvern meeting Ice from a Rime Sprite is Steam.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { MONSTERS } from '../src/data/cards.js';
import { newBot, botRecord } from '../tools/bot.mjs';

test('the four starters join the element rule and keep their level effects', () => {
  for (const id of ['ember-wyvern', 'cinder-hatchling', 'rune-apprentice', 'sigil-familiar']) assert.equal(MONSTERS[id].joins, true, id);
  assert.ok(MONSTERS['ember-wyvern'].fx[3].wake && MONSTERS['ember-wyvern'].fx[10].burst, 'the Wyvern keeps its wake and burst');
});
test('an Ember Wyvern beside a Rime Sprite makes Steam in a real run tick', () => {
  const g = new Game(1, { mode: 'run', difficulty: 'easy', duelist: 'kael', roster: true }); g.god = true; const bot = newBot({ focus: true, world: true });
  g.field.monsters[0] = { ...g.field.monsters[0], id: 'ember-wyvern' }; g.field.monsters[1] = { ...g.field.monsters[0], id: 'rime-sprite', level: 1 };
  for (let i = 0; i < 60 * 420; i++) g.tick(botRecord(g, bot));
  assert.ok((g.fx3.reactBy.Steam | 0) > 0, 'Steam: ' + JSON.stringify(g.fx3.reactBy));
});
