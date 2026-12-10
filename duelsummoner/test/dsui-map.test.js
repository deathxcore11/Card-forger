import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/core/save.js';
import { kitStateFromSave, applyKitToSave, optFromSettings, applyOpt, handFromField, priceTable, UPGRADE_KEYS } from '../src/ui/dsui-map.js';
import { DECK_BOX } from '../src/data/meta.js';

test('a fresh save gives the kit no unlocks and no ranks', () => {
  const k = kitStateFromSave(freshSave()); assert.deepEqual(k.unl, {}); assert.deepEqual(k.ranks, {}); assert.equal(k.gold, 0);
});
test('what the kit bought goes into the save, gold and a rank included', () => {
  const s = freshSave(); s.starChips = 500;
  const ok = applyKitToSave(s, { gold: 350, unl: { mz2: true, mz3: true }, ranks: { 0: 2 } });
  assert.ok(ok); assert.deepEqual(s.meta.systems, ['mz2', 'mz3']); assert.equal(s.meta.deck[UPGRADE_KEYS[0]], 2); assert.equal(s.starChips, 350);
});
test('a system whose needs are not owned, or one the game does not sell, is never taken', () => {
  const s = freshSave(); applyKitToSave(s, { gold: 0, unl: { mz4: true, pin: true }, ranks: {} });
  assert.deepEqual(s.meta.systems, []);
});
test('the kit reads the save back to the same state', () => {
  const s = freshSave(); s.starChips = 40; applyKitToSave(s, { gold: 40, unl: { bestiary: true }, ranks: { 3: 1 } });
  const k = kitStateFromSave(s); assert.deepEqual(k.unl, { bestiary: true }); assert.deepEqual(k.ranks, { 3: 1 });
});
test('the twelve upgrades stand in the kit order and the prices come from the game', () => {
  assert.equal(UPGRADE_KEYS.length, 12); assert.deepEqual(priceTable().deck[7], DECK_BOX[UPGRADE_KEYS[7]].cost);
});
test('options round trip through the settings', () => {
  const st = {}; assert.ok(applyOpt(st, 'vMusic=35')); assert.equal(st.volMusic, 35); assert.ok(applyOpt(st, 'reduce=1')); assert.equal(st.reduceMotion, true);
  assert.ok(applyOpt(st, 'gfx=0')); assert.equal(st.detail, 'low'); assert.equal(applyOpt(st, 'nothing=1'), false);
  const o = optFromSettings(st, () => undefined); assert.equal(o.vMusic, 35); assert.equal(o.reduce, 1); assert.equal(o.gfx, 0);
});
test('a field becomes the kit zones', () => {
  const h = handFromField([{ id: 'a', level: 3, rar: 'rare' }, null], m => ({ name: 'A', art: 'x', el: 'fire' }));
  assert.equal(h[0].lv, 3); assert.equal(h[0].r, 'r'); assert.equal(h[0].main, true); assert.equal(h[1], null); assert.equal(h.length, 4);
});

import { loreFromSave } from '../src/ui/dsui-map.js';
test('lore: line 2 opens after ten summoning runs, line 3 at level 10', () => {
  const names = id => [{ a: 'Rune Newt' }[id], { a: 'Rune Apprentice' }[id]];
  const L = loreFromSave({ sumRuns: { a: 10 }, sumBest: { a: 10, b: 3 } }, names);
  assert.equal(L.summoned['Rune Newt'], 10); assert.equal(L.summoned['Rune Apprentice'], 10); assert.equal(L.maxed['Rune Newt'], true);
  const M = loreFromSave({ sumRuns: { a: 4 }, sumBest: { a: 9 } }, names);
  assert.equal(M.summoned['Rune Newt'], 4); assert.ok(!M.maxed['Rune Newt']);
});

// ---- the run HUD and the offers
import { handOps, spellOps, spellsFromField, dressSpellForKit, offerScreenFor, offerCardsFromGame, chestKindOf, chestLineOf, hudValues, spellKitId } from '../src/ui/dsui-map.js';
const mon = (n, lv, extra) => Object.assign({ n, lv, r: 'c', id: n + lv, main: false, fus: false, el: 'fire' }, extra);
test('handOps: a filled zone is a summon, a higher level is levels', () => {
  const a = [mon('A', 1), null, null, null], b = [mon('A', 3), mon('B', 1), null, null];
  assert.deepEqual(handOps(a, b).map(o => [o.op, o.i, o.n]), [['level', 0, 2], ['summon', 1, undefined]]);
  assert.deepEqual(handOps(a, a), []);
});
test('handOps: two zones that become a Fusion are one fuse, not a summon and a clear', () => {
  const a = [mon('A', 10), mon('B', 10), null, null], b = [mon('F', 1, { fus: true }), null, null, null];
  const ops = handOps(a, b); assert.equal(ops.length, 1); assert.deepEqual([ops[0].op, ops[0].a, ops[0].b], ['fuse', 0, 1]);
});
test('spells: every tome keeps a zone, in order, with the game totals (the sum of its steps); an old Spell id is not drawn', () => {
  const out = spellsFromField([{ id: 'tome-linger', level: 2, sum: 2 }, { id: 'tome-might', level: 3, sum: 4.33 }], dressSpellForKit);
  assert.equal(out[0].id, 'cd-tome-linger'); assert.equal(out[0].tot, 16); assert.equal(out[1].id, 'cd-tome-might'); assert.equal(out[1].tot, 30.3); assert.equal(out[2], null);
  assert.equal(spellKitId('runners-sash'), null); assert.equal(spellKitId('pack-drill'), null);
  assert.equal(spellsFromField([{ id: 'tome-heart', level: 5 }], dressSpellForKit)[0].tot, 60, 'a held tome with no sum counts its level as common steps');
});
test('spellOps: a new Spell is set, a higher level carries its step', () => {
  const a = [{ id: 'cd-tome-might', lv: 1, tot: 21 }, null, null, null], b = [{ id: 'cd-tome-might', lv: 2, tot: 42 }, { id: 'cd-tome-tempo', lv: 1, tot: 28 }, null, null];
  const ops = spellOps(a, b); assert.equal(ops[0].step, 21); assert.equal(ops[1].fresh, true);
});
test('offers: the kit takes level-ups, shrines and item chests only', () => {
  assert.equal(offerScreenFor({ type: 'level', cards: [] }), 'levelup'); assert.equal(offerScreenFor({ type: 'blessing', cards: [] }), 'shrine');
  assert.equal(offerScreenFor({ type: 'shop', cards: [] }), null);
  const ch = { type: 'chest', itemChest: true, cards: [{ kind: 'item', id: 'x' }] };
  assert.equal(offerScreenFor(ch, id => id === 'x'), 'chest'); assert.equal(offerScreenFor(ch, () => false), null); assert.equal(offerScreenFor({ type: 'chest', cards: [{ kind: 'item', id: 'x' }] }, () => true), null);
  const wi = { type: 'item', cards: [{ kind: 'item', id: 'x' }, { kind: 'item', id: 'y' }] };       /* free item picks: the kit when every item has a picture, else the old screen */
  const sh = { type: 'shop', cards: [{ kind: 'item', id: 'x', price: 30 }, { kind: 'item', id: 'y', price: 60 }] }, al = { type: 'altar', cards: [{ kind: 'tribute', id: 'a' }, { kind: 'banish', id: 'b' }] };       /* the Broker and the altar: the kit when every card has a picture */
  assert.equal(offerScreenFor(sh, () => true), 'broker'); assert.equal(offerScreenFor(sh, id => id === 'x'), null);
  assert.equal(offerScreenFor(al, () => true, () => true), 'altar'); assert.equal(offerScreenFor(al, () => true, c => c.id === 'a'), null); assert.equal(offerScreenFor(al, () => true), null);
  const fu = { type: 'fusion', cards: [{ kind: 'fusion', id: 'f' }] }, re = { type: 'reactor', cards: [{ kind: 'fusion', id: 'f' }, { kind: 'overcharge', id: 'overcharge' }] };       /* a chest's Fusion choice and the reactor */
  assert.equal(offerScreenFor(fu, () => true, () => true), 'fusepick'); assert.equal(offerScreenFor(re, () => true, () => true), 'fusepick'); assert.equal(offerScreenFor(re, () => true, c => c.kind === 'fusion'), null);
  const fa = { type: 'final', cards: [{ kind: 'final', id: 'close' }, { kind: 'final', id: 'duelon' }], leave: false };       /* the Final Altar: the kit only once both pictures exist */
  assert.equal(offerScreenFor(fa, () => true, () => true), 'finalpick'); assert.equal(offerScreenFor(fa, () => true, c => c.id === 'close'), null); assert.equal(offerScreenFor(fa, () => true), null);
  assert.equal(offerScreenFor(wi, () => true), 'witness'); assert.equal(offerScreenFor(wi, id => id === 'x'), null); assert.equal(offerScreenFor({ type: 'item', cards: [] }, () => true), null);
});
test('offerCardsFromGame: items climb Common, Rare, Epic, Legendary; a summon roll climbs to Mythic (ITEM-07)', () => {
  const [it, mo] = offerCardsFromGame({ cards: [{ kind: 'item', id: 'x', rarity: 'legendary' }, { kind: 'monster', id: 'y', rarity: 'legendary', to: 2 }] }, () => ({ name: 'n' }));
  assert.deepEqual(it.lad, ['c', 'r', 'e', 'l']); assert.equal(it.r, 'l'); assert.deepEqual(mo.lad, ['c', 'u', 'r', 'e', 'm']); assert.equal(mo.r, 'm');
});
test('offerCardsFromGame: zone, levels and the rarity ladder', () => {
  const o = { cards: [{ kind: 'monster', id: 'm1', rarity: 'rare', to: 5 }, { kind: 'monster', id: 'm2', rarity: 'common', isNew: true, to: 1 }, { kind: 'blessing', id: 'might', rarity: 'rare' }] };
  const c = offerCardsFromGame(o, x => ({ name: 'N' + x.id, text: 'One. Two.', art: 'a', zone: x.id === 'm1' ? 1 : 3 }));
  assert.equal(c[0].line, 'Summon · zone II · L4 → L5'); assert.deepEqual(c[0].lad, ['c', 'u', 'r']); assert.equal(c[0].t, 'One.');
  assert.equal(c[1].line, 'New summon · takes zone IV'); assert.equal(c[2].line, 'Blessing'); assert.deepEqual(c[2].lad, []);
});
test('chestKindOf and hudValues', () => {
  assert.equal(chestKindOf({ trophy: true }), 2); assert.equal(chestKindOf({ kind: 'sealed' }), 1); assert.equal(chestKindOf({}), 0);
  const v = hudValues({ p: { hp: 20.2, maxHp: 100 }, level: 3, xpCur: 5, xpNeed: 20, coins: 7, kills: 2, stakes: 150 }, { clock: '1:00', area: 'X' });
  assert.deepEqual([v.lp, v.lpPct, v.low, v.xpPct, v.stakes], [21, 21, true, 25, 1.5]);
});

// ---- duelist select (Outlines that speak): the line-up state comes from the save ----
import { castFromSave } from '../src/ui/dsui-map.js';
import { applyRun } from '../src/core/meta.js';
test('castFromSave: a fresh save owns the starters only; the desert rivals wait far until their difficulty opens', () => {
  const m = freshSave().meta, C = castFromSave(m);
  assert.equal(C.wend.st, 'own'); assert.equal(C.senna.st, 'own');
  assert.equal(C.brann.st, 'far'); assert.match(C.brann.where, /from Medium up\. Win on Easy there to open it\./);
  assert.equal(C.pell.st, 'far'); assert.match(C.pell.where, /on Hard\. Win on Medium there to open it\./);
  assert.equal(C.nemesh.st, 'far'); assert.match(C.nemesh.where, /^Hidden somewhere in /);
  for (const v of Object.values(C)) assert.ok(v.p >= 0 && v.p <= 1);
  assert.equal(Object.values(C).filter(v => v.st === 'ready').length, 0);       // nothing is ready on a fresh save, no god shows before it is beaten
});
test('castFromSave: the steps climb from the save (difficulty open, evening reached, beaten = ready at the game price)', () => {
  const m = freshSave().meta; m.diffUnlock = { ruins: ['medium'] };
  let c = castFromSave(m).brann; assert.equal(c.st, 'near'); assert.equal(c.step, 1); assert.match(c.task, /^Reach the evening on Medium or Hard/);
  applyRun(m, { map: 'ruins', difficulty: 'medium', mode: 'run', result: 'loss', stagesCleared: 1, duelist: 'wend' });
  c = castFromSave(m).brann; assert.equal(c.step, 2); assert.ok(Math.abs(c.p - 2 / 3) < 1e-9); assert.match(c.task, /^Beat them at their ring/);
  applyRun(m, { map: 'ruins', difficulty: 'medium', mode: 'run', result: 'loss', stagesCleared: 0, duelsWon: ['brann'] });
  c = castFromSave(m).brann; assert.equal(c.st, 'ready'); assert.equal(c.price, 500);
});
test('applyRun keeps the most stages cleared on the map record', () => {
  const m = freshSave().meta;
  applyRun(m, { map: 'ruins', difficulty: 'hard', mode: 'run', result: 'loss', stagesCleared: 2 });
  applyRun(m, { map: 'ruins', difficulty: 'hard', mode: 'run', result: 'loss', stagesCleared: 1 });
  assert.equal(m.maps['ruins:hard'].stages, 2);
});
test('waking a duelist: only an earned one goes into the save, and then it is owned', () => {
  const s = freshSave(); s.starChips = 600;
  applyKitToSave(s, { gold: 600, unl: { 'duel-brann': true }, ranks: {} }); assert.ok(!(s.meta.duelists || []).includes('brann'));       // not earned: never taken
  applyRun(s.meta, { map: 'ruins', difficulty: 'medium', mode: 'run', result: 'loss', duelsWon: ['brann'] });
  applyKitToSave(s, { gold: 100, unl: { 'duel-brann': true }, ranks: {} });
  assert.ok(s.meta.duelists.includes('brann')); assert.equal(s.starChips, 100); assert.equal(castFromSave(s.meta).brann.st, 'own');
  assert.deepEqual(kitStateFromSave(s).unl, { 'duel-brann': true });       // the starters never get a flag
});

// the chest's big moment (owner's yes 10 Dec 3:31 PM ET): one short line in the player's words for how the chest came; a chest is never free and never has a price
test('chestLineOf says how a chest came, never free, never a price', () => {
  const cases = [[{ park: true }, "You met the place's goal"], [{ seal: true }, 'A seal set lit'], [{ trophy: true }, 'An elite fell'], [{ kind: 'sealed' }, 'The Word was spoken'], [{ guaranteed: true }, 'The Word was spoken'], [{ drop: true }, 'A foe dropped it'], [{}, 'Found on the sand']];
  for (const [ch, want] of cases) { const s = chestLineOf(ch); assert.equal(s, want); assert.ok(!/free|price|coin|gold|\d|·/i.test(s), s); }
  assert.equal(chestLineOf(null), '');
});
