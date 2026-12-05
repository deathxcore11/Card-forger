// The 5 Dec items and spells plan (owner's yes, 2:07 PM ET): the duelist never attacks, the cut items are never dealt where the game ships, and the
// items a fresh save starts with are the 30 of the approved write-up (ITEM-03). design/items-plan-1205.js holds the whole plan; tools/plan-check.mjs checks it.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { itemPool, artOk } from '../src/sim/field.js';
import { ITEMS, BLESSINGS, liveItem } from '../src/data/items.js'; import { STARTER } from '../src/data/starter.js';
import { QUESTS } from '../src/data/quests.js'; import { ITEMS_V2 } from '../design/items-v2.js';
import { defaultMeta, simMeta } from '../src/core/meta.js';
import { STAT_INFO } from '../src/data/stats.js';

const app = (seed, meta) => new Game(seed, { mode: 'run', duelist: 'wend', difficulty: 'easy', roster: true, itemArt: true, meta: meta || simMeta(defaultMeta()) });
const IDLE = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };

test('no card throw: a minute of a run with the horde close never fires a shot from the duelist', () => {
  const g = app(31); let throws = 0; const name = g.srcIndex('card-throw');
  for (let i = 0; i < 3600; i++) { g.step(1 / 60, IDLE); if (g.offer) g.choose(0); for (let k = 0; k < g.shots.max; k++) if (g.shots.alive[k] && g.shots.src && g.shots.src[k] === name) throws++; }
  assert.equal(throws, 0); assert.equal(g.mods.cardRate, undefined, 'no card throw rate in the stats');
  assert.ok(!STAT_INFO.some(s => s.mod === 'cardRate'), 'no Draw stat on the sheet'); assert.equal(BLESSINGS.tempo, undefined, 'no Boon of Tempo');
});

test('cut items: where the game ships, no chest, Witness Stone or quest deals an item the plan cut', () => {
  const cut = Object.keys(ITEMS).filter(id => !liveItem(id)); assert.ok(cut.length >= 110, 'the older items are marked cut: ' + cut.length);
  assert.ok(liveItem('dune-kite') && liveItem('canyon-spur') && liveItem('ruin-chalk'), 'the three land items stay');
  for (const seed of [3, 9, 27]) { const g = app(seed); for (const t of ['common', 'rare', 'epic', 'legendary']) for (const id of itemPool(g, t)) assert.ok(liveItem(id) && artOk(g, id), id + ' dealt'); if (g.world.broker) for (const s of g.world.broker.stock) assert.ok(liveItem(s.id), s.id + ' at the Stones'); }
  for (const q of QUESTS) if (q.reward && q.reward.item) assert.ok(liveItem(q.reward.item), q.id + ' hands out ' + q.reward.item);
});

test('ITEM-03: a fresh save starts with the 30 items the write-up opens from the start, and every other item in the game has a quest', () => {
  const start = ITEMS_V2.filter(x => x.unlock && x.unlock.kind === 'start').map(x => x.id).sort();
  assert.deepEqual(STARTER.items.slice().sort(), start); assert.deepEqual(defaultMeta().unlockedItems.slice().sort(), start);
  for (const id of Object.keys(ITEMS)) if (liveItem(id) && !STARTER.items.includes(id)) assert.ok(QUESTS.some(q => q.reward && q.reward.item === id), id + ' has a quest');
  const g = app(5); for (const t of ['common', 'rare', 'epic', 'legendary']) for (const id of itemPool(g, t)) assert.ok(STARTER.items.includes(id), id + ' is not open on a fresh save');
});
