import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { addItem, addBlessing, doFusion, chooseCard, buildOffer, recompute } from '../src/sim/field.js';
import { rollSummon, rollLevelStep, applyStep, stepText, mergeMods, mergeSlot4, modLines, slotRows, SUMMON_TIERS, SUMMON_RARITY, LEVEL_STEP, LUCK_TILT } from '../src/data/summonMods.js';
import { RECIPES } from '../src/data/elements.js'; import { RARITY } from '../src/data/rarity.js'; import { ITEMS, BLESSINGS } from '../src/data/items.js';
const mk = () => { const g = new Game(4711, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; return g; };
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };
const odds = luck => { const t = 1 + LUCK_TILT * Math.min(RARITY.summonLuckCap, luck); let up = 1, w = SUMMON_TIERS.map(k => { const v = SUMMON_RARITY[k].odds * up; up *= t; return v; }), s = w.reduce((a, b) => a + b); return w.map(v => v / s); };

test('slots: other-modifier counts are 0, 1, 2, 3, 3 and power is always the base line', () => {
  assert.deepEqual(SUMMON_TIERS.map(t => SUMMON_RARITY[t].n), [0, 1, 2, 3, 3]);
  let s = 1; const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const t of SUMMON_TIERS) for (let i = 0; i < 40; i++) { const r = rollSummon(rng, 0, 'Ranged', t); assert.ok(SUMMON_TIERS.indexOf(r.rarity) >= SUMMON_TIERS.indexOf(t)); assert.ok('power' in r.mods); assert.equal(Object.keys(r.mods).length - 1, SUMMON_RARITY[r.rarity].n); if (r.rarity !== 'common' && r.rarity !== 'uncommon') for (const k in r.mods) assert.ok(r.mods[k] > 0, 'only Common and Uncommon roll a minus'); }
  const rows = slotRows({ power: 0.1, reach: 0.2 }); assert.deepEqual(rows.map(r => r.open), [true, false, false]); assert.deepEqual(rows.slice(1).map(r => r.opensAt), ['rare', 'epic']);
});

test('luck cap: 30 in 100 luck makes a Mythic 11.8 and an Epic 18.6 in 100 (no ctx)', () => {
  assert.equal(RARITY.summonLuckCap, 0.3);
  const o = odds(0.3); assert.ok(Math.abs(o[4] - 0.118) < 0.001, 'mythic ' + o[4]); assert.ok(Math.abs(o[3] - 0.186) < 0.001, 'epic ' + o[3]);
  const n0 = odds(0); assert.ok(Math.abs(n0[4] - 0.02) < 1e-9 && Math.abs(n0[3] - 0.06) < 1e-9);
  // and rollSummon itself agrees: a roll just under the Mythic share is Mythic at 0.3 luck, and luck past the cap tilts no further
  assert.equal(rollSummon(seq(0.99, 0.5, 0.5), 0.3, 'any').rarity, 'mythic'); assert.equal(rollSummon(seq(0.88, 0.5, 0.5), 0.3, 'any').rarity, 'epic'); assert.equal(rollSummon(seq(0.88, 0.5, 0.5), 0.9, 'any').rarity, 'epic');
});

test('level-up: each rarity grows one modifier by its step, or the Attack when there is none', () => {
  assert.deepEqual(LEVEL_STEP, { common: 0.03, uncommon: 0.04, rare: 0.05, epic: 0.07, mythic: 0.10 });
  const top = { common: 0.1, uncommon: 0.6, rare: 0.8, epic: 0.93, mythic: 0.999 };
  for (const t of SUMMON_TIERS) {
    const m = { rm: { power: 0.1, reach: 0.18 } }, st = rollLevelStep(seq(top[t], 0.7), 0, null, m);
    assert.equal(st.rarity, t); assert.equal(st.k, 'reach'); assert.equal(st.step, LEVEL_STEP[t]); applyStep(m, st); assert.ok(Math.abs(m.rm.reach - (0.18 + LEVEL_STEP[t])) < 1e-9); assert.equal(m.rm.power, 0.1);
    const b = { rm: { power: 0.1 } }, sb = rollLevelStep(seq(top[t], 0.7), 0, null, b); assert.equal(sb.k, 'power'); applyStep(b, sb); assert.ok(Math.abs(b.rm.power - (0.1 + LEVEL_STEP[t])) < 1e-9);
  }
  const m = { rm: { power: 0.1, reach: 0.18 } }; assert.equal(stepText(rollLevelStep(seq(0.85, 0.7), 0, null, m)), '+5% Reach (18 to 23)');
});

test('level-up in the sim: picking an owned summon level card applies the step it named', () => {
  const g = mk(), m = g.field.monsters[0]; m.rm = { power: 0.05, tempo: 0.1 }; const before = JSON.stringify(m.rm), lv = m.level;
  const c = { id: m.id, kind: 'monster', isNew: false, to: lv + 1, rarity: 'common', steps: [{ rarity: 'rare', k: 'tempo', slot4: false, from: 0.1, to: 0.15, step: 0.05 }] };
  g.offer = { type: 'level', cards: [c], leave: false }; assert.ok(chooseCard(g, 0)); assert.equal(m.level, lv + 1); assert.notEqual(JSON.stringify(m.rm), before); assert.ok(Math.abs(m.rm.tempo - 0.15) < 1e-9);
  const cards = buildOffer(g); for (const k of cards) if (k.kind === 'monster' && !k.isNew) { assert.equal(k.steps.length, k.to - m.level); assert.ok(stepText(k.steps[0]).includes('% ')); }
});

test('4th slot: a Legendary item opens it on every summon in hand, rolled at the summon\'s band, any stat', () => {
  const g = mk(); g.field.monsters[1] = { id: g.field.monsters[0].id, level: 1, rar: 'mythic', rm: { power: 0.3 } }; g.field.monsters[0].rar = 'common';
  assert.ok(g.field.monsters.every(m => !m || !m.slot4));
  const id = Object.keys(ITEMS).find(k => ITEMS[k].rarity === 'legendary' && !ITEMS[k].big === false); addItem(g, id);
  for (const m of g.field.monsters) if (m) { assert.ok(m.slot4, 'opened'); const R = SUMMON_RARITY[m.rar || 'common']; assert.ok(m.slot4.v >= R.lo - 1e-9 && m.slot4.v <= R.hi + 1e-9); assert.equal(m.slot4.src, 'item'); assert.ok(modLines(m.rm, m.slot4).pop().gold); }
  const s = g.field.monsters[1].slot4; recompute(g); assert.deepEqual(g.field.monsters[1].slot4, s, 'opens once');
  const n0 = mk(); addItem(n0, Object.keys(ITEMS).find(k => ITEMS[k].rarity === 'rare')); assert.ok(!n0.field.monsters[0].slot4, 'a lesser item opens nothing');
});

test('4th slot: a boon opens it on one summon (the strongest; no pick screen yet)', () => {
  assert.ok(BLESSINGS.socket && BLESSINGS.socket.socket);
  const g = mk(), a = g.field.monsters[0]; a.rm = { power: 0.01 }; g.field.monsters[1] = { id: a.id, level: 9, rar: 'rare', rm: { power: 0.2 } };
  addBlessing(g, 'socket', 1); assert.ok(g.field.monsters[1].slot4 && g.field.monsters[1].slot4.src === 'boon'); assert.ok(!a.slot4);
});

test('fusion: best value per stat, but only the best three modifiers; a 4th slot carries over', () => {
  const m = mergeMods({ power: 0.1, tempo: 0.1, reach: 0.2 }, { power: 0.2, size: 0.3, growth: 0.05, reach: 0.15 });
  assert.deepEqual(m, { power: 0.2, size: 0.3, reach: 0.2, tempo: 0.1 }); assert.equal(Object.keys(m).length - 1, 3);
  assert.deepEqual(mergeSlot4(null, { k: 'size', v: 0.2 }), { k: 'size', v: 0.2 }); assert.equal(mergeSlot4(null, null), null);
  assert.equal(mergeSlot4({ k: 'size', v: 0.2 }, { k: 'reach', v: 0.3 }).k, 'reach');
  const r = RECIPES[0], g = mk(), f = g.field; f.monsters[0] = { id: r.a, level: 10, rar: 'rare', rm: { power: 0.1, tempo: 0.1, reach: 0.2, size: 0.12 }, slot4: { k: 'size', v: 0.2 } }; f.monsters[1] = { id: r.b, level: 10, rar: 'epic', rm: { power: 0.2, growth: 0.3, tempo: 0.15 } };
  assert.ok(doFusion(g, r.result)); const nm = f.monsters.find(x => x && x.id === r.result); assert.deepEqual(Object.keys(nm.rm).sort(), ['growth', 'power', 'reach', 'tempo']); assert.equal(nm.rm.tempo, 0.15); assert.equal(nm.slot4.k, 'size'); assert.equal(nm.rar, 'epic');
});
