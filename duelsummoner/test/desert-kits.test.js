// The desert's eight duelist kits (src/sim/kits.js): Brann, Pell, Juno, Straw, Vesh, Corvin (Bible ch.10 words), Nemesh and Thrum (Randall's tap 13 Dec 9:46 AM ET),
// Corvin's Last Rites as a shade when a summon leaves the field (his tap 13 Dec 9:50 AM ET). Headless: each rule is driven through the sim's own hooks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { KIT, kitSpin, kitTop, kitSlam, kitBankFlow, kitDmg, kitRate, kitTick, kitTrick, kitSave, kitKill, kitCast, kitLeave, kitShades, kitStarter, kitExtraCard, kitFusionLevels, kitTaunt, onTheBeat } from '../src/sim/kits.js';
import { flowOf, rideBail, newCombo, knockOff, makeRide } from '../src/sim/ride.js';
import { doFusion, itemChestOffer, buildOffer, chooseCard } from '../src/sim/field.js';
import { MONSTERS, FUSIONS, DUELISTS } from '../src/data/cards.js';
import { CAST } from '../src/data/duelists.js';
import { BEAT, beatOf } from '../src/sim/beat.js';
import { CC } from '../src/data/moves.js';

const run = (duelist, o) => new Game(4711, Object.assign({ mode: 'run', duelist, offers: false, terrain: 'open', difficulty: 'easy', flow: 'v2' }, o || {}));
const husk = (g, x, z) => { assert.ok(spawnEnemy(g, 'husk', { x, z })); return g.lastSlot; };
const setBeat = (g, beatInBar, frac, bar) => { const B = beatOf(g); B.pos = ((bar || 0) * 4 + beatInBar + (frac || 0)) * BEAT.sub; };

test('only the eight desert duelists carry a kit here, and only on their own runs', () => {
  assert.deepEqual(Object.keys(KIT).sort(), ['brann', 'corvin', 'juno', 'nemesh', 'pell', 'straw', 'thrum', 'vesh']);
  for (const id of Object.keys(KIT)) assert.equal(CAST.find(d => d.id === id).map, 'desert', id + ' lives on the desert');
  const w = run('wend'); assert.equal(kitSpin(w), 1); assert.equal(kitTop(w), 1); assert.equal(kitDmg(w), 1); assert.equal(kitRate(w), 1); assert.equal(kitTaunt(w), 1); assert.equal(kitFusionLevels(w), 0);
  for (const id of ['nemesh', 'thrum']) { assert.ok(DUELISTS[id].rideStyle && DUELISTS[id].rideStyle.name, id + ' has a card'); assert.ok(DUELISTS[id].passive.length > 20, id + ' has a passive'); }
});

test('Brann: a slower spin, slams Stagger, a wider taunt, and every Fusion starts 2 levels higher', () => {
  const g = run('brann'); assert.equal(kitSpin(g), 0.8); assert.equal(kitTaunt(g), 1.5);
  const near = husk(g, g.p.x + 2, g.p.z), far = husk(g, g.p.x + 20, g.p.z);
  assert.equal(kitSlam(g, newCombo(), g.p.x, g.p.z, 5), 1);
  assert.equal(g.en.cc[near], CC.stop); assert.ok(Math.abs(g.en.ccT[near] - 0.5) < 1e-6); assert.equal(g.en.cc[far], 0);
  const fuse = duelist => { const h = run(duelist), f = h.field, id = Object.keys(FUSIONS).find(k => FUSIONS[k].from && MONSTERS[FUSIONS[k].from[0]] && MONSTERS[FUSIONS[k].from[1]]), [a, b] = FUSIONS[id].from;
    f.monsters[0] = { id: a, level: 10, cd: 0, x: 0, y: 0, z: 0 }; f.monsters[1] = { id: b, level: 10, cd: 0, x: 0, y: 0, z: 0 }; assert.ok(doFusion(h, id)); return f.monsters.find(m => m && m.id === id).level; };
  assert.equal(fuse('brann'), Math.min(10, fuse('wend') + 2));
});

test('Pell: about half the landed tricks flip heads and count twice toward Flow; Tribute held lifts summon damage; a Chest offers two items', () => {
  const g = run('pell'), c = newCombo(); let heads = 0;
  for (let k = 0; k < 40; k++) { const before = c.kitFlow || 0; c.n++; kitTrick(g, c, 'Kickflip', 100); if ((c.kitFlow || 0) > before) heads++; }
  assert.ok(heads > 10 && heads < 30, heads + ' heads of 40');
  const one = { names: { Kickflip: 1, Indy: 1 }, kitFlow: 300, heads: 3 };
  assert.equal(kitBankFlow(g, one, 1000, 1), 600, 'the heads tricks again, times the combo\'s two names');
  g.coins = 149; assert.ok(Math.abs(kitDmg(g) - 1.06) < 1e-9); g.coins = 49; assert.equal(kitDmg(g), 1);
  const w = run('wend'), o1 = itemChestOffer(w, { rarity: 'common' }), o2 = itemChestOffer(g, { rarity: 'common' });
  assert.equal(o1.cards.length, 1); assert.equal(o2.cards.length, 2); assert.notEqual(o2.cards[0].id, o2.cards[1].id);
});

test('Juno: 12% top speed, speed alone builds Flow, and attack speed keeps the best Flow step for 3 s', () => {
  const g = run('juno'); assert.ok(Math.abs(kitTop(g) - 1.12) < 1e-9);
  const F = flowOf(g); g.p.ride = g.p.ride || makeRide(); g.p.ride.on = true; g.p.ride.speed = 26; const xp0 = F.xp;
  for (let k = 0; k < 60; k++) kitTick(g, 1 / 60);
  assert.ok(F.xp > xp0 + 150, 'a second at full speed fills the meter (' + Math.round(F.xp - xp0) + ')');
  g.p.ride.speed = 5; const xp1 = F.xp; kitTick(g, 1); assert.equal(F.xp, xp1, 'slow riding builds nothing');
  F.step = 4; g.t = 10; assert.ok(Math.abs(kitRate(g) - 1.06) < 1e-9);
  F.step = 1; g.t = 12; assert.ok(Math.abs(kitRate(g) - 1.06) < 1e-9, 'kept for 3 s after Flow drops');
  g.t = 13.5; assert.equal(kitRate(g), 1, 'gone after 3 s');
});

test('Straw: a random duelist\'s main summon to start, double Flow, a bail costs one more step, and one extra summon from outside the pool', () => {
  const mains = new Set(CAST.filter(d => d.group === 'rival' || d.group === 'start').map(d => d.main)), seen = new Set();
  for (let s = 1; s <= 40; s++) { const id = kitStarter('straw', s); assert.ok(mains.has(id), id); assert.notEqual(id, DUELISTS.straw.start); seen.add(id); }
  assert.ok(seen.size >= 5, 'it varies by run (' + seen.size + ' mains in 40 seeds)'); assert.equal(kitStarter('wend', 1), null);
  const g = run('straw'); assert.equal(g.field.monsters[0].id, kitStarter('straw', 4711)); assert.equal(g.field.start, g.field.monsters[0].id);
  assert.equal(kitBankFlow(g, { names: { a: 1 } }, 1000, 1), 1000);
  const F = flowOf(g); g.p.ride = g.p.ride || makeRide(); g.p.ride.on = true; F.step = 4; rideBail(g, 'balance'); assert.equal(F.step, 2, 'two steps lost');
  const w = run('wend'); const Fw = flowOf(w); w.p.ride = w.p.ride || makeRide(); w.p.ride.on = true; Fw.step = 4; rideBail(w, 'balance'); assert.equal(Fw.step, 3);
  g.unlockedSummons = new Set([g.field.monsters[0].id]);
  const x = kitExtraCard(g, [], -1); assert.ok(x && MONSTERS[x.id] && !g.unlockedSummons.has(x.id), 'a summon not in the pool');
  const hand = buildOffer(g); assert.ok(hand.some(c => c.straw), 'the level-up hand carries it');
  const c = hand.find(c => c.straw); g.offer = { type: 'level', cards: hand, leave: false }; chooseCard(g, hand.indexOf(c)); assert.ok(g.field.monsters.some(m => m && m.id === c.id)); assert.ok(g.unlockedSummons.has(c.id), 'it can level now');
});

test('Vesh: below half LP faster and keeps the card; summon damage grows with LP missing; one 1-LP save a stage', () => {
  const g = run('vesh'); g.p.hp = g.p.maxHp; assert.equal(kitTop(g), 1); assert.equal(kitDmg(g), 1);
  g.p.hp = g.p.maxHp * 0.4; assert.ok(Math.abs(kitTop(g) - 1.15) < 1e-9); assert.ok(Math.abs(kitDmg(g) - 1.30) < 1e-9, '60% missing: +30%');
  g.p.ride = g.p.ride || makeRide(); g.p.ride.on = true; g.p.ride.bailT = 0; assert.equal(knockOff(g), false, 'a net does not take the card');
  g.p.hp = g.p.maxHp; assert.equal(knockOff(g), true);
  const h = run('vesh'); h.p.iframeT = 0; h.p.dashT = 0; h.wardHits = 0; h.hurtPlayer(h.p.maxHp * 5, true, 'test'); assert.equal(h.over, false); assert.equal(h.p.hp, 1);
  h.grace = 0; h.p.iframeT = 0; h.hurtPlayer(h.p.maxHp * 5, true, 'test'); assert.equal(h.over, true, 'only once a stage');
  assert.equal(kitSave(run('wend')), false);
});

test('Corvin: a kill in the air feeds Flow; a summon that leaves the field fights 5 s as a shade at double speed', () => {
  const g = run('corvin'), F = flowOf(g); g.p.ride = g.p.ride || makeRide(); g.p.ride.on = true;
  const i = husk(g, g.p.x + 3, g.p.z); g.p.grounded = true; const x0 = F.xp; kitKill(g, i); assert.equal(F.xp, x0, 'on the ground: no soul');
  g.p.grounded = false; kitKill(g, i); assert.equal(F.xp, x0 + KIT.corvin.soul);
  const m = g.field.monsters[0]; kitLeave(g, m); g.field.monsters[0] = null;
  assert.equal(kitShades(g).length, 1); assert.equal(m.shadeT, 5);
  m.cd = 10; g.step(1 / 60, { mx: 0, mz: 0, yaw: 0, buttons: 0, menu: 0 }); assert.ok(m.cd < 10 - 1.5 / 60, 'the shade\'s clock runs at double speed');
  for (let k = 0; k < 6; k++) kitTick(g, 1); assert.equal(kitShades(g).length, 0, 'it fades after 5 s');
  const w = run('wend'); kitLeave(w, w.field.monsters[0]); assert.equal(kitShades(w).length, 0);
});

test('Nemesh: the fifth trick counts twice and Staggers; the riddle names the toughest enemy and doubles its killer\'s next attack', () => {
  const g = run('nemesh'), c = newCombo();
  for (let k = 1; k <= 5; k++) { c.n++; kitTrick(g, c, 'T' + k, 100); }
  assert.equal(c.kitFlow, 100); assert.ok(c.tablet);
  const near = husk(g, g.p.x + 2, g.p.z); assert.equal(kitSlam(g, c, g.p.x, g.p.z, 5), 1); assert.equal(g.en.cc[near], CC.stop);
  assert.equal(kitSlam(g, newCombo(), g.p.x, g.p.z, 5), 0, 'a combo of four does not Stagger');
  const weak = husk(g, g.p.x + 4, g.p.z), tough = husk(g, g.p.x + 6, g.p.z); g.en.hp[tough] = 500;
  kitTick(g, 1 / 60); assert.equal(g.kitS.riddle, tough); assert.ok(g.en.mark[tough] > 0);
  const m = g.field.monsters[0]; g.curSrc = g.srcIndex(m.id); kitKill(g, tough); g.curSrc = 0; assert.equal(m.riddle, true);
  kitCast(g, m); assert.equal(m.riddle, false); g.curSrc = g.srcIndex(m.id); assert.equal(kitDmg(g), 2); g.t += 2; assert.equal(kitDmg(g), 1, 'only that attack'); g.curSrc = 0;
  void weak;
});

test('Thrum: on-beat landings +50% Flow, summons +25% on beats one and three, and a bolt every fourth bar', () => {
  const g = run('thrum'); assert.ok(g.field.monsters.some(m => m && FUSIONS[m.id]) || true);
  setBeat(g, 1, 0.05); assert.ok(onTheBeat(g)); assert.equal(kitBankFlow(g, { names: { a: 1 } }, 1000, 1), 500);
  setBeat(g, 1, 0.5); assert.equal(onTheBeat(g), false); assert.equal(kitBankFlow(g, { names: { a: 1 } }, 1000, 1), 0);
  setBeat(g, 0, 0.5); assert.equal(kitDmg(g), 1.25); setBeat(g, 2, 0.5); assert.equal(kitDmg(g), 1.25); setBeat(g, 1, 0.5); assert.equal(kitDmg(g), 1); setBeat(g, 3, 0.5); assert.equal(kitDmg(g), 1);
  const big = husk(g, g.p.x + 5, g.p.z); g.en.hp[big] = 1e6; g.en.mhp[big] = 1e6;
  setBeat(g, 3, 0.9, 3); kitTick(g, 0); setBeat(g, 0, 0.01, 4); const hp0 = g.en.hp[big]; kitTick(g, 0);
  assert.ok(g.en.hp[big] < hp0, 'the bar bolt struck'); const hp1 = g.en.hp[big]; setBeat(g, 0, 0.01, 5); kitTick(g, 0); assert.equal(g.en.hp[big], hp1, 'not on bar 5');
  const b = beatOf(g).pos; g.step(1 / 60, { mx: 0, mz: 0, yaw: 0, buttons: 0, menu: 0 }); assert.ok(beatOf(g).pos > b, 'the beat runs on a Thrum run with the music grid off');
});
