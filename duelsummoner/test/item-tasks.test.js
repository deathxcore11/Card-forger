// UNLOCK-19 (Randall's tap 12 Dec 2:01 PM ET, "Yes, use the full list"): every locked item's unlock task teaches the item, and the 41 new counters behind them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ITEMS, liveItem } from '../src/data/items.js';
import { STARTER } from '../src/data/starter.js';
import { ITEM_TASKS, ITEM_TASK_AFTER, taskText, timeText } from '../src/data/quests2.js';
import { QUESTS } from '../src/data/quests.js';
import { defaultMeta, applyRun, evaluateQuests, statValue, closestQuests } from '../src/core/meta.js';
import { TEACH } from '../src/data/teach.js';
import * as T from '../src/sim/teach.js';

const locked = Object.keys(ITEMS).filter(id => liveItem(id) && !STARTER.items.includes(id));
const NEW = ['total.tricks', 'total.tribute', 'total.tierUps', 'total.openKills', 'total.markKills', 'total.hitsTaken', 'total.marked', 'total.groundKills', 'total.pushes', 'best.topSpeedSec', 'total.loneSec', 'best.comboTricks', 'total.beamKills', 'total.reactions', 'total.gustCaught', 'total.manualSec', 'best.holdCrowd', 'total.topSpeedSec', 'best.wardsHeld', 'total.cleanZones', 'best.commonLevel', 'total.tier3', 'best.tier3Field', 'total.meleeKills', 'total.revealKills', 'best.fewHitStage', 'total.burnElites', 'best.poisonStack', 'total.crits', 'total.chimeras', 'best.flow5Sec', 'best.earlyFusion', 'best.elementsRun', 'best.fiveField', 'best.modRarity', 'best.postBossKills', 'best.kills', 'total.altarGifts', 'total.mutations', 'best.oneSummonShare', 'best.fullMods'];

test('one teaching task for each of the 91 locked items, and the item quests are those tasks', () => {
  assert.equal(locked.length, 91);
  assert.deepEqual(ITEM_TASKS.map(r => r[0]).sort(), locked.slice().sort());
  const Q = QUESTS.filter(q => q.reward && q.reward.item && locked.includes(q.reward.item));
  assert.equal(Q.length, 91);
  for (const q of Q) { const row = ITEM_TASKS.find(r => r[0] === q.reward.item); assert.equal(q.stat, row[1]); assert.equal(q.goal, row[2]); assert.equal(q.text, taskText(row[3], row[2])); }
});

test('a task never names an item, and its quest name hides the item too', () => {
  const names = Object.values(ITEMS).map(I => I.name).filter(n => n.length > 3);
  for (const q of QUESTS.filter(q => q.reward && q.reward.item && locked.includes(q.reward.item))) for (const n of names) {
    assert.ok(!q.text.includes(n), q.id + ' text names ' + n); assert.ok(!q.name.includes(n), q.id + ' name names ' + n);
  }
});

test('the words: numbers, times and the thresholds from data/teach.js', () => {
  assert.equal(timeText(120), '2 minutes'); assert.equal(timeText(30), '30 seconds'); assert.equal(timeText(90), '1 minute 30 seconds');
  const q = id => QUESTS.find(x => x.id === 'unlock-item-' + id);
  assert.equal(q('lucky-tooth').text, 'Pick up 1,000 Tribute in total.'.replace('1,000', q('lucky-tooth').goal.toLocaleString('en-US')));
  assert.ok(q('glass-deck').text.includes(TEACH.fewHits + ' hits or fewer'));
  assert.ok(!/\{\w+\}/.test(QUESTS.map(x => x.text).join(' ')), 'no placeholder left in any task');
});

test('every stat a task reads is written somewhere: the 41 new counters by src/sim/teach.js, the rest by the save today', () => {
  const sim = readdirSync(new URL('../src/sim/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL('../src/sim/' + f, import.meta.url), 'utf8')).join('\n') + readFileSync(new URL('../src/core/meta.js', import.meta.url), 'utf8');
  const stats = new Set(ITEM_TASKS.map(r => r[1])), newUsed = NEW.filter(s => stats.has(s));
  assert.equal(new Set(NEW).size, 41); assert.equal(newUsed.length, 41, 'every new counter is used by a task');
  for (const s of stats) { const name = s.split('.')[1]; if (s === 'found.items') continue; assert.ok(sim.includes("'" + name + "'") || sim.includes('.' + name) || sim.includes(name + ':'), s + ' is never counted'); }
});

test('the run report\'s counters reach the save: totals add, bests keep the best run', () => {
  const m = defaultMeta(), run = (t, b) => applyRun(m, { result: 'loss', kills: 0, teach: { t, b } });
  run({ tricks: 40, crits: 7 }, { comboTricks: 6, kills: 900 }); run({ tricks: 70 }, { comboTricks: 4, kills: 1200 });
  assert.equal(statValue(m, 'total.tricks'), 110); assert.equal(statValue(m, 'total.crits'), 7);
  assert.equal(statValue(m, 'best.comboTricks'), 6); assert.equal(statValue(m, 'best.kills'), 1200);
  assert.equal(statValue(m, 'total.kills'), 0, 'the run\'s best kills never feed the kills total');
});

test('Gust Spring and Fifth Hand open only once Shell Fragment and Twin Leash are yours', () => {
  assert.deepEqual(ITEM_TASK_AFTER, { 'trap-spring': 'shell-fragment', 'fifth-hand': 'twin-leash' });
  const m = defaultMeta(); m.totals.gustCaught = 1e6; m.best.fiveField = 1;
  evaluateQuests(m); assert.ok(!m.ready.includes('trap-spring')); assert.ok(!m.ready.includes('fifth-hand'));
  assert.ok(!closestQuests(m, 500).some(x => x.q.id === 'unlock-item-trap-spring'), 'a closed task is not on the Tasks shelf');
  m.unlockedItems.push('shell-fragment', 'twin-leash'); evaluateQuests(m);
  assert.ok(m.ready.includes('trap-spring')); assert.ok(m.ready.includes('fifth-hand'));
});

test('an E task counts what an old save already holds', () => {
  const m = defaultMeta(); m.totals.grindSec = 5000; evaluateQuests(m); assert.ok(m.ready.includes('rail-echo'));
});

// ---- the counters on a small stand-in game (src/sim/teach.js) ----
function fake() {
  const n = 8, e = { max: n, alive: new Uint8Array(n).fill(1), mark: new Float32Array(n), ace: new Uint8Array(n), burn: new Float32Array(n), x: new Float32Array(n), z: new Float32Array(n) };
  return { en: e, fx3: { el: new Uint8Array(n) }, sc: 100, kills: 0, hitsTaken: 0, elementsUsed: 0, srcNames: ['other'], curSrc: 0, dealtLog: {}, field: { monsters: [] }, p: { x: 0, z: 0 } };
}
test('kill counters: the stage\'s first seconds, marked, ground, revealed, burning Elites', () => {
  const g = fake(); g.sc = TEACH.openSec - 1; g.en.mark[0] = 2; T.teachKill(g, 0);
  g.sc = 200; g.teachGround = 1; g.fx3.el[1] = 64; T.teachKill(g, 1); g.teachGround = 0;
  g.en.ace[2] = 1; g.en.burn[2] = 1; T.teachKill(g, 2); g.en.ace[3] = 1; T.teachKill(g, 3);
  const t = g.teach.t; assert.equal(t.openKills, 1); assert.equal(t.markKills, 1); assert.equal(t.groundKills, 1); assert.equal(t.revealKills, 1); assert.equal(t.burnElites, 1);
});
test('a mark counts once, until it runs out', () => {
  const g = fake(); T.teachMark(g, 0); g.en.mark[0] = 3; T.teachMark(g, 0); g.en.mark[0] = 0; T.teachMark(g, 0); assert.equal(g.teach.t.marked, 2);
});
test('tiers: a new tier, tier three, a common summon\'s level and the field\'s bests', () => {
  const g = fake(), a = { id: 'x', level: 10, rar: 'common', rm: { reach: 1, size: 1, tempo: 1 } }, b = { id: 'y', level: 10, rar: 'mythic', rm: {} };
  g.field.monsters = [a, b, null]; T.teachTier(g, a, 4, 10);
  assert.equal(g.teach.t.tierUps, 2); assert.equal(g.teach.t.tier3, 1); assert.equal(g.teach.b.commonLevel, 10);
  assert.equal(g.teach.b.tier3Field, 2); assert.equal(g.teach.b.fullMods, 1); assert.equal(g.teach.b.modRarity, 4);
});
test('a stage cleared: few hits, five on the field, one summon\'s share, and the kills after the first boss', () => {
  const g = fake(); g.field.monsters = [{ id: 'ember-wyvern' }, {}, {}, {}, {}]; g.dealtLog = { 'ember-wyvern': [10], 'card-throw': [5] };
  T.teachStageStart(g); g.dealtLog = { 'ember-wyvern': [10, 70], 'card-throw': [5, 30] }; g.hitsTaken = TEACH.fewHits; g.kills = 50; T.teachStageClear(g);
  assert.equal(g.teach.b.fewHitStage, 1); assert.equal(g.teach.b.fiveField, 1); assert.equal(g.teach.b.oneSummonShare, 70);
  g.hitsTaken = 100; g.kills = 1250; const r = T.teachResults(g); assert.equal(r.b.postBossKills, 1200); assert.equal(r.t.hitsTaken, 100); assert.equal(r.b.kills, 1250);
});
test('a stage cleared after too many hits does not count', () => { const g = fake(); T.teachStageStart(g); g.hitsTaken = TEACH.fewHits + 1; T.teachStageClear(g); assert.ok(!g.teach.b.fewHitStage); });

// ---- headless: a short real run fills the counters (bot-played; not a human ride) ----
test('headless: a real run of the big desert reports the counters', async () => {
  const { Game } = await import('../src/sim/game.js'); const { newGoodBot, goodRecord } = await import('../tools/goodbot.mjs'); const { gameOpts, metaFor } = await import('../tools/balancesim.mjs');
  const g = new Game(3, gameOpts('easy', metaFor('full'), 'kael')), bot = newGoodBot('avg', 3);
  for (let i = 0; i < 4 * 3600 && !g.over; i++) g.tick(goodRecord(g, bot));
  const r = g.results({ runId: 't' }); assert.ok(r.teach && r.teach.t && r.teach.b);
  assert.ok(r.teach.t.tricks > 0, 'tricks landed'); assert.ok(r.teach.t.crits > 0, 'crits'); assert.ok(r.teach.b.kills === r.kills);
  const m = defaultMeta(); applyRun(m, r); assert.equal(statValue(m, 'total.tricks'), r.teach.t.tricks);
});
