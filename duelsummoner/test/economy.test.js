import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { newBot, botRecord } from '../tools/bot.mjs';
import { perfectRun, potOf, takeGold, runGold, goldOut } from '../src/sim/econ.js';
import { DECK_BOX } from '../src/data/meta.js'; import { GOD_PRICE } from '../src/data/court.js'; import { BOARD_PRICE } from '../src/core/wardrobe.js';
import { chestPrice } from '../src/sim/world.js';
const big = (seed, difficulty) => new Game(seed, { mode: 'run', duelist: 'kael', difficulty, terrain: 'open' });

test('economy: the most a run can pay sits at the top of each mode (about 500, 1,410 and 3,460)', () => {
  const near = (v, t) => assert.ok(Math.abs(v - t) / t < 0.12, v + ' vs ' + t);
  near(perfectRun('easy'), 500); near(perfectRun('medium'), 1410); near(perfectRun('hard'), 3460);
});

test('economy: an act pays from its pot; killing faster does not add to it; nothing in the first minute; chests are not bought', () => {
  const g = big(3, 'easy'), P = potOf(g); assert.equal(Math.round(P.kills + P.lines + P.places), 230);
  g.sc = 0; assert.equal(goldOut(g, 'kills'), 0, 'the kills share is dealt across the act'); assert.equal(goldOut(g, 'places'), Math.floor(P.places));
  g.sc = 720; let n = 0; for (let i = 0; i < 1000; i++) n += takeGold(g, 'kills', 3); assert.equal(n, Math.floor(P.kills), 'a wipe build empties the share and no more');
  g.t = 59; g.coinsGained = 500; assert.equal(runGold(g), 0); g.t = 180; assert.equal(runGold(g), 500 + 9, 'what was picked up and 3 gold a minute');
  assert.equal(chestPrice(g), 0);
});

test('economy: a bot playing 3 minutes of Easy banks about what an early death should (Bible: 25), far from the 801 coins it once picked up', () => {
  const g = big(1, 'easy'), bot = newBot({ focus: false, world: true });
  while (!g.over && g.t < 180) g.tick(botRecord(g, bot));
  const gold = g.starChips(); assert.ok(gold >= 10 && gold <= 60, 'gold at 3:00: ' + gold);
});

test('economy: Deck Box prices are chapter 18', () => {
  assert.deepEqual(DECK_BOX.maxLp.cost, [20, 60, 210, 550, 1280]); assert.deepEqual(DECK_BOX.openingHand.cost, [60, 150, 450, 1050, 2400]);
  assert.equal(Object.values(DECK_BOX).reduce((a, u) => a + u.cost.reduce((x, y) => x + y, 0), 0), 32960);
  assert.equal(GOD_PRICE, 15000); assert.deepEqual(BOARD_PRICE, { C: 150, U: 500, R: 1500, E: 5000 });
});
