import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTERS, DUELISTS } from '../src/data/cards.js';
import { COURT_IDS, SECRET_IDS, COURT_SKINS, STARTER_SUMMON, riderModel } from '../src/data/court.js';
import { courtMeta, duelistOpen, beatGod, buyGod } from '../src/core/court.js';
import { defaultMeta, simMeta } from '../src/core/meta.js';
import { kitStateFromSave, applyKitToSave } from '../src/ui/dsui-map.js';
import { Game } from '../src/sim/game.js';
import { newBot, botRecord } from '../tools/bot.mjs';
test('the Court is in the data: 20 Court God summons, 34 secret summons, ten skins and a base look each', () => {
  assert.equal(COURT_IDS.length, 20); assert.equal(SECRET_IDS.length, 34);
  for (const id of ['wend', 'senna', 'doorwright', 'lookingsky', 'tallyman', 'choir', 'kinginyellow']) { assert.equal(COURT_SKINS[id].length, 11, id); assert.equal(riderModel(id), 'd2-' + id); assert.ok(DUELISTS[id].start && MONSTERS[DUELISTS[id].start], id); }
  assert.equal(riderModel('senna', 99), 'd2-senna'); assert.equal(MONSTERS['sx-senna-dawn-wren'].forms.length, 3); assert.equal(MONSTERS[STARTER_SUMMON.choir].forms[0].modelId, 'cg-choir-drowned-bell');
});
test('starters are free; a god opens when beaten and bought', () => {
  const m = defaultMeta(); assert.ok(duelistOpen(m, 'wend') && duelistOpen(m, 'senna')); assert.ok(!duelistOpen(m, 'kael'), 'Kael is won, not free'); assert.ok(!duelistOpen(m, 'choir'));
  assert.equal(buyGod(m, 'choir', 99999), -1);       // not beaten
  assert.deepEqual(beatGod(m, 'choir', 'easy'), ['cg-choir-drowned-bell']); assert.equal(buyGod(m, 'choir', 100), -1); assert.equal(buyGod(m, 'choir', 20000), 5000); assert.ok(duelistOpen(m, 'choir'));
  assert.equal(beatGod(m, 'choir', 'hard').length, 3); assert.equal(simMeta(m).court.length, 4);
});
test('the kit rows follow the save and a bought god goes back into it', () => {
  const save = { meta: defaultMeta(), starChips: 20000 }; beatGod(save.meta, 'tallyman', 'medium');
  const k = kitStateFromSave(save); assert.ok(k.unl['beat-tallyman'] && !k.unl['god-tallyman']);
  assert.ok(applyKitToSave(save, { unl: { 'god-tallyman': true, 'god-choir': true }, ranks: {}, gold: 5000 })); assert.ok(courtMeta(save.meta).bought.tallyman && !courtMeta(save.meta).bought.choir);
});
test('a run as Senna and as a god starts with their own summon and can level it', () => {
  for (const d of ['senna', 'wend', 'doorwright']) {
    const m = defaultMeta(), g = new Game(3, { mode: 'run', difficulty: 'easy', duelist: d, meta: simMeta(m), roster: true }); assert.equal(g.field.monsters[0].id, STARTER_SUMMON[d]);
    assert.ok(g.unlockedSummons.has(STARTER_SUMMON[d]));
    const bot = newBot({ focus: true }); for (let i = 0; i < 1800 && !g.over; i++) g.tick(botRecord(g, bot)); assert.ok(g.field.monsters.some(x => x && x.id === STARTER_SUMMON[d]));
  }
});
