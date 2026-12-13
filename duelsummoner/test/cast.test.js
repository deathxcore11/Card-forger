// The cast as unlocks (Bible DUEL-11, DUEL-16, DUEL-24, DUEL-27; chapter 18): every duelist is a DUELISTS entry with its model, mouth, main summon, words and unlock rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DUELISTS, MONSTERS } from '../src/data/cards.js';
import { Game } from '../src/sim/game.js';
import { CAST, CAST_MAPS, duelistsOf, mouthOf, lockLine, metOn, RIVAL_PRICE, SECRET_PRICE } from '../src/data/duelists.js';
import { NEW_MODEL_IDS } from '../src/data/models-new.gen.js';
import { defaultMeta, applyRun } from '../src/core/meta.js';
import { STARTER } from '../src/data/starter.js';
import { duelMeta, earnDuelist, buyDuelist, buySecretSummon, duelistState } from '../src/core/duelists.js';
import { duelistOpen } from '../src/core/court.js';

const lib = '/mnt/project-files/duel-summoner/duelist-redesign-1129/court/';
const json = f => { try { return JSON.parse(readFileSync(lib + f, 'utf8')); } catch { return null; } };
test('the cast: 2 starters, 16 duelists of the maps (Vesh and Oren among them), 8 secret duelists and 5 gods, each with its model, mouth and main summon', () => {
  assert.equal(Object.keys(DUELISTS).length, 31); const n = g => CAST.filter(d => d.group === g).length; assert.deepEqual([n('start'), n('rival'), n('secret'), n('god')], [2, 16, 8, 5]);
  assert.ok(DUELISTS.vesh && DUELISTS.oren); const mains = new Set();
  for (const d of CAST) { const D = DUELISTS[d.id];
    assert.equal(D.model, 'd2-' + d.id); assert.ok(NEW_MODEL_IDS.has(D.model), D.model + ' is a baked body'); assert.equal(D.mouth, 'mouth-' + d.id); assert.ok(D.mouthName);
    assert.ok(MONSTERS[D.start], d.id + ' main ' + D.start); assert.ok(!mains.has(D.start), D.start + ' is the main of one duelist only'); mains.add(D.start);
    assert.ok(D.lore && D.idle, d.id + ' has its lore and its idle'); if (d.group !== 'start') assert.ok(D.line, d.id + ' has a line');
    const g = new Game(3, { mode: 'run', duelist: d.id, offers: false, difficulty: 'easy' }); if (d.id === 'thrum') assert.deepEqual(g.fusionIds, ['fx:' + D.start + '+sx-thrum-rod-heron'], 'Thrum opens with his main already fused (UNLOCK-16)'); else if (d.id === 'straw') assert.notEqual(g.field.monsters[0].id, D.start, 'Straw starts with a random duelist\'s main (Stuffing, src/sim/kits.js); its Field Crow is its duel main'); else assert.equal(g.field.monsters[0].id, D.start, d.id + ' starts a run with its main summon'); }
  assert.deepEqual([DUELISTS.brann.start, DUELISTS.pell.start, DUELISTS.nemesh.start, DUELISTS.wend.start, DUELISTS.kael.start, DUELISTS.mira.start], ['pebble-golemling', 'coin-crab', 'sx-nemesh-riddle-cub', 'dust-lark', 'ember-wyvern', 'rune-apprentice']);
  assert.equal(mouthOf('pell', 2), 'mouth-pell-n'); assert.equal(mouthOf('brann', 1), 'mouth-brann-e');
});
test('the cast: two world-duel rivals and a hunted secret a map (the secret map: its hunted secret only), the first earned from Medium, the second and the secret on Hard; a secret duelist has a four-step hunt and four summons', () => {
  assert.deepEqual(duelistsOf('desert'), { first: 'brann', second: 'pell', secret: 'nemesh' }); assert.deepEqual(CAST_MAPS, ['desert', 'ashen-orchard', 'frostbound-archive', 'secret'], 'MAP-30');
  assert.deepEqual(duelistsOf('secret'), { first: null, second: null, secret: 'matins' }); assert.equal(duelistsOf('kite-steppe'), null, 'a cut map has no duelists');
  for (const m of CAST_MAPS.filter(m => m !== 'secret')) { const T = duelistsOf(m); assert.ok(T && T.first && T.second && T.secret, m);
    assert.deepEqual([DUELISTS[T.first].unlock.difficulty, DUELISTS[T.second].unlock.difficulty, DUELISTS[T.secret].unlock.difficulty], ['medium', 'hard', 'hard']);
    const S = DUELISTS[T.secret]; assert.equal(S.hunt.length, 4); assert.equal(S.summons.length, 4); assert.equal(S.summons[0], S.start); for (const id of S.summons) assert.ok(MONSTERS[id] && /^sx-/.test(id)); }
  assert.ok(!metOn('brann', 'easy') && metOn('brann', 'medium') && metOn('brann', 'hard') && !metOn('pell', 'medium') && metOn('pell', 'hard') && !metOn('wend', 'hard'));
  assert.equal(CAST.filter(d => d.group === 'rival').reduce((a, d) => a + DUELISTS[d.id].unlock.price, 0) + 8 * SECRET_PRICE, 44000, 'the 24 cost 44,000 in all'); assert.deepEqual([RIVAL_PRICE[0], RIVAL_PRICE[1]], [500, 2000]);
});
test('the cast: the words are the duelist thread\'s (court-meet-lines.json, secret-duelists-data.json)', { skip: !json('court-meet-lines.json') }, () => {
  const M = json('court-meet-lines.json').duelists, S = json('secret-duelists-data.json').duelists;
  for (const id of Object.keys(M)) for (const k of ['idle', 'hint', 'lore']) assert.equal(DUELISTS[id][k], M[id][k], id + ' ' + k);
  for (const id of ['doorwright', 'lookingsky', 'tallyman', 'choir', 'kinginyellow']) assert.equal(DUELISTS[id].line, M[id].line); assert.equal(DUELISTS.wend.line, '', 'Wend has no line: he is you');
  for (const d of S) { const D = DUELISTS[d.id]; for (const k of ['lore', 'line', 'idle']) assert.equal(D[k], d[k]); assert.deepEqual(D.hunt, d.hunt); assert.deepEqual(D.summons, d.summons.map(s => s.id)); assert.ok(d.modelIds.includes(D.model) && d.mouthIds.includes(D.mouth + '-n')); }
});
test('the cast: earned on its map, then bought with gold; a map whose duels are not built shows only its name; the free starters are not changed here', () => {
  const meta = defaultMeta(), free = meta.duelists.slice(); assert.deepEqual(free, STARTER.duelists);
  assert.deepEqual(duelistState(meta, 'brann'), { state: 'locked', price: 500, line: 'Land 300 landing slams.', map: 'The Open Desert', built: true });
  assert.deepEqual(duelistState(meta, 'juno'), { state: 'locked', price: 1000, line: 'Ride the Grave Road end to end, no bail.', map: 'The Open Desert', built: true });       // (UNLOCK-14: a feat names itself; Brann is still earned by beating him too)
  assert.equal(lockLine('nemesh'), 'Find and beat Nemesh in the Open Desert on Hard, then 3,000 Tribute.'); assert.equal(duelistState(meta, 'wend').state, 'open');
  assert.equal(buyDuelist(meta, 'brann', 9999), -1, 'not before it is earned');
  assert.deepEqual(earnDuelist(meta, 'pell', 'medium'), { duelist: null, summons: [] }, 'Pell is earned on Hard only');
  applyRun(meta, { duelist: free[0], mode: 'run', difficulty: 'medium', result: 'loss', duelsWon: ['brann'] }); assert.equal(duelMeta(meta).earned.brann, 'medium');
  assert.equal(duelistState(meta, 'brann').state, 'earned'); assert.ok(!duelistOpen(meta, 'brann')); assert.equal(buyDuelist(meta, 'brann', 499), -1); assert.equal(buyDuelist(meta, 'brann', 700), 200);
  assert.ok(duelistOpen(meta, 'brann')); assert.equal(duelistState(meta, 'brann').state, 'open'); assert.equal(buyDuelist(meta, 'brann', 700), -1, 'once');
  const r = { duelist: free[0], mode: 'run', difficulty: 'hard', result: 'loss', duelsWon: ['brann', 'nemesh'] }; applyRun(meta, r);
  assert.deepEqual(r.newDuelists, ['nemesh'], 'Brann, met again on Hard, is not earned twice'); assert.deepEqual(r.newSecretSummons, DUELISTS.nemesh.summons); assert.equal(duelMeta(meta).wins.brann, 2);
  assert.equal(buySecretSummon(meta, 'sx-nemesh-ridge-jackal', 500), 0); assert.ok(meta.summons.includes('sx-nemesh-ridge-jackal')); assert.equal(buySecretSummon(meta, 'sx-ashmaw-grate-whelp', 500), -1);
  assert.equal(buyDuelist(meta, 'nemesh', 3000), 0); assert.deepEqual(meta.duelists.slice(0, free.length), free);
});
