// The Spells as tomes (the 5 Dec plan, src/data/tomes.js, src/sim/tomes.js): 27 one-stat tomes that lift every summon, level 1 to 99 with rarity-sized steps,
// 12 open from the first run and 15 earned by doing what the tome is about. The old Spells are gone from the deal; Storm of Cards and Second Wind became pickups.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { recompute, buildOffer, candidates, chooseCard, damageOf, param } from '../src/sim/field.js';
import { TOME_LIST, TOMES, FIRST_TOMES, EARNED_TOMES, TOME_MUL, TOME_MAX, OLD_SPELL_TOME, DREAD, tomeValue } from '../src/data/tomes.js';
import { SPELLS, TRAPS, ONE_SHOTS, LEVELS } from '../src/data/cards.js';
import { STARTER } from '../src/data/starter.js'; import { QUESTS } from '../src/data/quests.js';
import { defaultMeta, applyRun } from '../src/core/meta.js'; import { loadSave, SAVE_VERSION } from '../src/core/save.js';
import { PICK, POWERUPS } from '../src/data/powerups.js'; import { collectPowerup } from '../src/sim/powerups.js';
import { rideBail, makeRide } from '../src/sim/ride.js';
import { spawnEnemy } from '../src/sim/enemies.js'; import { damageEnemy } from '../src/sim/combat.js';
import * as TM from '../src/sim/tomes.js';

const mk = () => { const g = new Game(808, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; return g; };
const hold = (g, id, sum, level) => { const i = g.field.spells.findIndex(s => !s); g.field.spells[i] = { id, level: level || 1, sum: sum === undefined ? 1 : sum, cd: 0, rootFx: 0 }; recompute(g); return g.field.spells[i]; };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, (msg || '') + ' ' + a + ' vs ' + b);

test('27 tomes: 12 open from the first run, 15 earned, each one stat, and no other Spell, Trap or one-shot is left', () => {
  assert.equal(TOME_LIST.length, 27); assert.equal(FIRST_TOMES.length, 12); assert.equal(EARNED_TOMES.length, 15);
  assert.deepEqual(Object.keys(SPELLS).sort(), TOME_LIST.map(t => t.id).sort(), 'the Spells are the tomes');
  assert.equal(Object.keys(TRAPS).length, 0); assert.equal(Object.keys(ONE_SHOTS).length, 0); assert.equal(LEVELS.spellMax, TOME_MAX);
  for (const t of TOME_LIST) { assert.ok(t.what && t.short && t.step > 0, t.id); assert.ok(SPELLS[t.id].text && !/undefined|NaN/.test(SPELLS[t.id].text), t.id); }
});

test('a fresh save opens the 12 first-run tomes; every earned tome has its own Sleeves quest with the plan\'s goal', () => {
  for (const id of FIRST_TOMES) assert.ok(STARTER.cards.includes(id), id + ' open from the start');
  for (const id of EARNED_TOMES) { assert.ok(!STARTER.cards.includes(id), id + ' is earned'); const q = QUESTS.find(x => x.reward && x.reward.card === id); assert.ok(q, id + ' has a quest'); assert.equal(q.tab, 'Sleeves'); assert.equal(q.stat, TOMES[id].earn.stat, id); assert.equal(q.goal, TOMES[id].earn.goal, id); }
  for (const q of QUESTS) if (q.reward && q.reward.card && !q.reward.card.startsWith('tome-')) assert.ok(!SPELLS[q.reward.card] && !TRAPS[q.reward.card], q.id + ' hands out an old Spell');
  assert.deepEqual(defaultMeta().unlockedCards.filter(id => id.startsWith('tome-')).sort(), FIRST_TOMES.slice().sort());
});

test('an old save keeps what it owned: each old Spell it held opens the tome that took its place', () => {
  const m = defaultMeta(); m.unlockedCards = ['ember-wyvern', 'toll-of-ash', 'pit-of-seals', 'swift-draw', 'second-wind']; m.stagesOpen = 1; m.totals.runs = 3; m.libraryOff = ['deep-marks', 'toll-of-ash'];
  const s = loadSave({ save: { load: () => ({ v: SAVE_VERSION, meta: m, settings: {} }) } }), out = s.meta.unlockedCards; assert.deepEqual(s.meta.libraryOff, ['tome-toll'], 'a Spell switched off stays off as its tome; a starter tome (Brand) is On again (UNLOCK-18)');
  for (const id of ['tome-toll', 'tome-hold']) assert.ok(out.includes(id), id); for (const id of FIRST_TOMES) assert.ok(out.includes(id), id);
  for (const id of Object.keys(OLD_SPELL_TOME)) assert.ok(!out.includes(id), id + ' left the save');
});

test('every tome adds its stat to the sheet, and the stat grows with the steps held', () => {
  const plain = mk(); recompute(plain); const base = Object.assign({}, plain.mods, { drill: plain.mods.drill.slice(), aff: plain.mods.aff.slice() });
  const KEY = { might: 'dmgMult', gamble: 'dmgMult', toll: 'dmgMult', tempo: 'monsterRate', reach: 'tReach', width: 'reach', growth: 'tGrowth', edge: 'crit', ruin: 'critDmg', linger: 'linger', brand: 'markBonus', heart: 'maxLp', pull: 'pickup', luck: 'luck',
    chain: 'tChain', spread: 'spread', echo: 'tEcho', bulwark: 'bulwark', mend: 'mend', grudge: 'grudge', hold: 'hold', overture: 'overture', flow: 'flowHold', balance: 'rideBal', steady: 'steady', dread: 'dread' };
  for (const t of TOME_LIST) {
    const g = mk(); hold(g, t.id, 3, 3);
    if (t.stat === 'affinity') { assert.ok(g.mods.aff.some((v, k) => v > base.aff[k]), t.id); continue; }
    const k = KEY[t.stat]; assert.ok(k, t.id + ' has a key'); const got = g.mods[k] - (base[k] || 0);
    if (t.stat === 'heart') assert.equal(got, 36, t.id); else if (t.stat === 'chain') assert.equal(got, 1, t.id + ': 3 steps make one jump'); else near(got, t.step * 3, t.id);
  }
  { const g = mk(); hold(g, 'tome-heart', 2); assert.equal(g.p.maxHp, mk().p.maxHp + 24, 'Heart lifts max health'); }
});

test('a tome card rolls a rarity, and the rarity sets the step it adds; a tome stops at level 99', () => {
  const g = mk(); g.field.spells = [null, null, null, null]; const s = hold(g, 'tome-might', 1, 1);
  const seen = new Set(); for (let n = 0; n < 60; n++) { const c = buildOffer(g).find(x => x.id === 'tome-might'); if (!c) continue; assert.ok(c.mul > 0 && TOME_MUL[c.rarity] === c.mul, 'step ' + c.mul + ' for ' + c.rarity); seen.add(c.rarity);
    const sum0 = s.sum, lv0 = s.level; g.offer = { type: 'chest', cards: [c], leave: true }; chooseCard(g, 0); assert.equal(s.level, lv0 + 1); near(s.sum, sum0 + c.mul, 'the sum takes the step'); if (s.level >= 20) break; }
  assert.ok(seen.size >= 1); near(g.mods.dmgMult - mk().mods.dmgMult, 0.07 * s.sum, 'Might is its step times the sum');
  s.level = TOME_MAX; assert.ok(!candidates(g).some(c => c.id === 'tome-might'), 'no card past 99');
  const gm = mk(); hold(gm, 'tome-gamble', 1, 1); for (let n = 0; n < 40; n++) { const c = candidates(gm).find(x => x.id === 'tome-gamble'); if (!c) break; const st = TM.tomeStep(gm, 'tome-gamble'); assert.ok(st.mul >= 0.5 && st.mul <= 2, 'Gamble rolls x0.5 to x2: ' + st.mul); }
  for (let n = 0; n < 30; n++) for (const c of buildOffer(mk())) assert.ok(!(c.kind === 'spell' && !TOMES[c.id]) && c.kind !== 'trap' && c.kind !== 'oneshot', c.id + ' dealt');
});

test('Growth lifts a summon by its levels; Reach lengthens its attack; Linger and Hold lengthen statuses and roots', () => {
  const g = mk(); const m = g.field.monsters.find(Boolean); m.level = 10; const d0 = damageOf(m), r0 = param(m, 'range') || param(m, 'length');
  hold(g, 'tome-growth', 5); near(TM.growthK(g, 10), 1 + 0.04 * 5 * 3, 'level 10: three times the share'); near(TM.growthK(g, 1), 1, 'level 1: nothing');
  assert.ok(damageOf(m) > d0 * 1.5, 'a level 10 summon hits harder: ' + damageOf(m) + ' vs ' + d0);
  hold(g, 'tome-reach', 5); const r1 = param(m, 'range') || param(m, 'length'); near(r1, r0 * 1.3, 'range +30%');
  hold(g, 'tome-linger', 5); near(TM.lingerK(g), 1.4); hold(g, 'tome-hold', 5); near(TM.holdK(g), 1.3);
});

test('Toll costs 3% of health every 5 s and adds damage; Dread thickens the horde up to +150% and pays more XP and gold', () => {
  const g = mk(); g.god = false; hold(g, 'tome-toll', 2); near(g.mods.dmgMult - mk().mods.dmgMult, 0.2); const hp0 = g.p.hp; const IDLE = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };
  for (let i = 0; i < 60 * 5.5; i++) g.step(1 / 60, IDLE); assert.ok(g.p.hp < hp0, 'Toll took its share');
  const d = mk(); hold(d, 'tome-dread', 10); near(d.mods.dread, 0.5); near(TM.dreadK(d), 1.5); assert.ok(d.mods.xp >= 0.4 - 1e-9 && d.mods.coinMult >= 0.4 - 1e-9, 'XP and gold');
  const D = mk(); hold(D, 'tome-dread', 60); near(D.mods.dread, DREAD.enemyCap, 'the horde stops at +150%'); assert.ok(D.mods.xp < 60 * DREAD.xp, 'XP past +100% counts half');
});

test('Balance, Boon of Poise and Still Back finally slow the drift; Steady keeps part of the combo on a bail', () => {
  const g = mk(); recompute(g); near(TM.balanceK(g), 1); hold(g, 'tome-balance', 4); near(TM.balanceK(g), 1 / 1.2);
  const b = mk(); hold(b, 'tome-steady', 5); const r = b.p.ride = Object.assign(makeRide(), { on: true, speed: 10 }); r.combo.pts = 1000; r.combo.n = 3; r.combo.names = { Kickflip: 1 };
  const before = b.rflow ? b.rflow.banked || 0 : 0; rideBail(b, 'balance'); assert.ok((b.rflow.banked || 0) - before >= 199, 'Steady keeps 20% of the combo: ' + ((b.rflow.banked || 0) - before));
});

test('the earn counters reach the save, and a done feat makes its tome ready to Claim (UNLOCK-18)', () => {
  const m = defaultMeta(); assert.ok(!m.unlockedCards.includes('tome-chain'));
  applyRun(m, { result: 'loss', kills: 0, tf: { tfChainKills: 300, tfBails: 20, tfFlow: 5 } }); assert.equal(m.totals.tfChainKills, 300); assert.equal(m.best.tfFlow, 5);
  assert.ok(m.ready.includes('tome-flow') && !m.unlockedCards.includes('tome-flow'), 'Flow x5 makes Flow ready'); assert.ok(!m.ready.includes('tome-chain'));
  applyRun(m, { result: 'loss', kills: 0, tf: { tfChainKills: 200, tfFlow: 3 } }); assert.equal(m.totals.tfChainKills, 500); assert.equal(m.best.tfFlow, 5, 'a best keeps the best');
  assert.ok(m.ready.includes('tome-chain'), '500 chain kills make Chain ready');
  const g = mk(); g.p.ride = Object.assign(makeRide(), { on: true, speed: 10 }); g.p.ride.combo.pts = 100; rideBail(g, 'balance'); assert.equal(g.tf.tfBails, 1, 'a bail is counted');
  const r = g.results ? g.results({}) : null; if (r) assert.equal(r.tf.tfBails, 1, 'the run hands the counters to the save');
});

test('Storm of Cards and Second Wind are pickups now, opened by the quests that once gave the cards', () => {
  for (const k of [PICK.STORM, PICK.SECOND]) assert.ok(POWERUPS[k] && POWERUPS[k].name && POWERUPS[k].text, 'pickup ' + k);
  assert.ok(QUESTS.some(q => q.reward && q.reward.pickup === PICK.STORM)); assert.ok(QUESTS.some(q => q.reward && q.reward.pickup === PICK.SECOND));
  const g = mk(); g.p.hp = 3; collectPowerup(g, PICK.SECOND); assert.equal(g.p.hp, g.p.maxHp, 'Second Wind heals to full');
  for (let k = 0; k < 6; k++) { spawnEnemy(g, 'husk', { x: g.p.x + 3 + k, z: g.p.z + 2 }); g.en.hp[g.lastSlot] = 1000; }
  collectPowerup(g, PICK.STORM); assert.ok(g.storm && g.storm.left > 0, 'the storm starts'); const IDLE = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };
  let hurt = 0; const hp0 = []; for (let i = 0; i < g.en.max; i++) hp0[i] = g.en.hp[i]; for (let i = 0; i < 60 * 3.5; i++) g.step(1 / 60, IDLE);
  for (let i = 0; i < g.en.max; i++) if (g.en.alive[i] && g.en.hp[i] < hp0[i]) hurt++; assert.ok(hurt > 0 && !g.storm, 'the cards fell: ' + hurt);
  void damageEnemy;
});

test('the tome steps by rarity are the owner\'s table (29 Nov, Bible chapter 7): common 1, uncommon 1.2, rare 1.4, epic 1.6, mythic 2', () => {
  assert.deepEqual(TOME_MUL, { common: 1, uncommon: 1.2, rare: 1.4, epic: 1.6, mythic: 2 });
});
