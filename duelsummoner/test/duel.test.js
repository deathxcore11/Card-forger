// Meeting a duelist (Bible DUEL-24, DUEL-25): none on Easy; the map's first waits at a rival ring in the evening from Medium up, its second at night on Hard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { jumpToStage } from '../src/sim/stages.js';
import { damageSpecial } from '../src/sim/specials.js';
import { emptyRecord } from '../src/sim/input.js';
import { runResults } from '../src/sim/results.js';
import { defaultMeta, simMeta, applyRun } from '../src/core/meta.js';
import { duelMeta, duelistState } from '../src/core/duelists.js';
import { DUEL, duelistsFor, rivalRings, ringFor, meetSecs } from '../src/sim/duel.js';
import { heightAt } from '../src/sim/terrain.js';

const mk = (seed, difficulty, meta) => { const g = new Game(seed, { mode: 'run', difficulty, duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2', meta: meta ? simMeta(meta) : undefined }); g.god = true; g.spawnAcc = -1e9; return g; };
const run = (g, n, cmd) => { for (let i = 0; i < n; i++) g.tick(Object.assign(emptyRecord(), cmd || {})); };
const log = g => { const L = []; g.drainEvents((type, a, b, c, data) => L.push({ type, a, b, c, data })); return L; };
const goTo = (g, x, z) => { g.p.x = x; g.p.z = z; g.p.y = heightAt(x, z); g.p.vx = g.p.vz = g.p.vy = 0; g.p.grounded = true; if (g.p.ride) g.p.ride.speed = 0; };
const quiet = g => { g.spawnAcc = -1e9; g.en.alive.fill(0); g.evState.fill(2); g.sc = Math.min(g.sc, 100); };
const SEC = 60;

test('who waits: nobody on Easy or in the morning; Brann in the evening from Medium up; Pell at night on Hard', () => {
  assert.deepEqual([0, 1, 2].map(s => duelistsFor('desert', s, 'easy').length), [0, 0, 0]);
  assert.deepEqual([0, 1, 2].map(s => duelistsFor('desert', s, 'medium').map(d => d[0])), [[], ['brann'], []]);
  assert.deepEqual([0, 1, 2].map(s => duelistsFor('desert', s, 'hard').map(d => d[0])), [[], ['brann'], ['pell']]);
  const e = mk(41, 'easy'); run(e, 3); assert.equal(e.duels.list.length, 0);
  const m = mk(41, 'medium'); run(m, 3); assert.equal(m.duels.list.length, 0, 'the morning has no duelist');
});
test('the ring is one of the map\'s twenty rival rings, picked by the run seed', () => {
  const g = mk(41, 'medium'); jumpToStage(g, 1); log(g); run(g, 2);
  const R = rivalRings(g); assert.equal(R.length, 20); const D = g.duels.list[0], at = ringFor(g, 1, 0);
  assert.equal(D.id, 'brann'); assert.equal(D.ring, at.id); assert.deepEqual([D.x, D.z], [at.mx, at.mz]); assert.equal(D.state, 'wait'); assert.equal(D.mouth, 'mouth-brann-e');
  assert.deepEqual(D.pips, [DUEL.plan.first.level], 'the pips above the ring: one for each summon, lit to its level');
  const ev = log(g).find(e => e.type === 'duelmouth'); assert.deepEqual([ev.a, ev.b, ev.c, ev.data], [D.x, D.z, 1, 'brann']);
  const rings = new Set(); for (let s = 1; s <= 40; s++) { const h = mk(s, 'medium'); jumpToStage(h, 1); run(h, 2); rings.add(h.duels.list[0].ring); if (s === 41) break; }
  assert.ok(rings.size >= 8, 'different seeds, different rings: ' + rings.size);
  const same = mk(41, 'medium'); jumpToStage(same, 1); run(same, 2); assert.equal(same.duels.list[0].ring, D.ring, 'the same seed, the same ring');
  assert.ok(!g.sp.some(o => o.kind === 'duelist'), 'while it waits it is no target');
});
test('a duel: nothing starts until the button; the lore moment; the main creature; Guard; a fallen summon comes back; riding out; the win', () => {
  const meta = defaultMeta(), g = mk(41, 'medium', meta); jumpToStage(g, 1); run(g, 2); quiet(g); const D = g.duels.list[0];
  goTo(g, D.x + 2, D.z); run(g, 30); assert.equal(D.state, 'wait', 'they do not come to you, and standing there starts nothing'); assert.ok(/\{use\}: duel Brann/.test(g.stagePrompt));
  log(g); run(g, 1, { buttons: 8 }); assert.equal(D.state, 'meet'); let L = log(g);
  const mt = L.find(e => e.type === 'duelmeet'); assert.deepEqual([mt.c, mt.data], [0, 'brann']); assert.ok(L.some(e => e.type === 'banner' && /Four stones/.test(e.data)), 'its one line');
  // the meeting holds until its line is out a word at a time plus a short beat (the owner's tap 11 Dec), never less than before
  assert.ok(D.meetT >= DUEL.meet && D.meetT < 6, 'the meeting holds ' + D.meetT + ' s'); assert.ok(meetSecs({ line: 'One two three four five six seven eight nine ten eleven twelve' }) > meetSecs({ line: 'One two' }), 'a longer line holds longer');
  run(g, Math.round(D.meetT * SEC) - 10); assert.equal(D.state, 'meet'); assert.ok(!g.sp.some(o => o.kind === 'dsummon'));
  run(g, 12); assert.equal(D.state, 'duel'); L = log(g);
  const call = L.find(e => e.type === 'duelcall'); assert.deepEqual([call.c, call.data], [0, 'pebble-golemling'], 'the main creature first');
  const B = D.sp, add = D.adds[0]; assert.equal(B.look, 'd2-brann'); assert.equal(add.card, 'pebble-golemling'); assert.equal(g.duelK, DUEL.horde, 'the horde thins to a third in the ring');
  // Guard
  run(g, 2); let hp = B.hp; damageSpecial(g, B, 100, B.x, B.z, { noCrit: true }); const guarded = hp - B.hp;
  damageSpecial(g, add, add.maxHp * 50, add.x, add.z, { noCrit: true }); assert.ok(!add.alive); run(g, 2);
  hp = B.hp; damageSpecial(g, B, 100, B.x, B.z, { noCrit: true }); const open = hp - B.hp; assert.ok(Math.abs(guarded / open - 0.75) < 0.01, 'a quarter less while its summon lives: ' + guarded / open);
  // the summon is called again after 12 s, with a tell 1.2 s ahead
  log(g); run(g, Math.round((DUEL.resummon - DUEL.resummonTell) * SEC) - 20); goTo(g, D.cx, D.cz); assert.equal(D.adds.filter(a => a.alive).length, 0);
  run(g, 40); assert.ok(log(g).some(e => e.type === 'dueltell' && e.c === 3 && e.data === 'pebble-golemling')); run(g, Math.round(DUEL.resummonTell * SEC) + 10); assert.equal(D.adds.filter(a => a.alive).length, 1);
  // ride out of the ring: after 4 s they let you go, and keep the life they had
  goTo(g, D.cx + DUEL.ringR + 20, D.cz); run(g, Math.round(DUEL.outSec * SEC) + 5); assert.equal(D.state, 'wait'); assert.ok(!g.sp.some(o => o.alive && (o.kind === 'duelist' || o.kind === 'dsummon')));
  assert.ok(log(g).some(e => e.type === 'duelfree')); assert.equal(g.duelK, 1); const left = D.hp; assert.ok(left > 0 && left < B.maxHp);
  // come back and win
  goTo(g, D.x + 2, D.z); run(g, 2); run(g, 1, { buttons: 8 }); run(g, Math.round(D.meetT * SEC) + 3); assert.equal(D.state, 'duel'); assert.ok(D.sp.hp <= left + 1e-6 && D.sp.hp < D.sp.maxHp, 'it comes back with the life it had, not healed');
  for (const a of D.adds) damageSpecial(g, a, a.maxHp * 50, a.x, a.z, { noCrit: true }); run(g, 2);
  g.t = Math.max(g.t, 61); const gold0 = g.starChips(); log(g);
  for (let k = 0; k < 400 && D.sp; k++) damageSpecial(g, D.sp, D.sp.maxHp, D.sp.x, D.sp.z, { noCrit: true });
  assert.equal(D.state, 'won'); assert.deepEqual(g.duelsWon, ['brann']); assert.equal(g.duelGold, DUEL.gold.first); assert.ok(g.starChips() - gold0 >= DUEL.gold.first, 'the first win pays 100 gold at the run\'s end');
  L = log(g); const won = L.find(e => e.type === 'duelwon'); assert.deepEqual([won.c, won.data], [0, 'brann']);
  run(g, Math.round(DUEL.leaveSec * SEC) + 3); assert.equal(D.state, 'left'); assert.ok(log(g).some(e => e.type === 'duelleave' && e.data === 'brann'), 'the mouth opens again and they leave through it');
  const r = runResults(g, {}); assert.deepEqual(r.duelsWon, ['brann']); applyRun(meta, r); assert.equal(duelMeta(meta).earned.brann, 'medium'); assert.equal(duelistState(meta, 'brann').state, 'earned');
  const again = mk(41, 'medium', meta); assert.deepEqual(again.opts.meta.duels, ['brann']);
});
test('a duel is fair: every move has a tell of 0.6 s or more, at most two shots in the air, and no hit takes more than a quarter of your life', () => {
  const g = mk(43, 'hard'); g.god = false; g.p.maxHp = g.p.hp = 40; jumpToStage(g, 2); run(g, 2); quiet(g); const D = g.duels.list[0]; assert.equal(D.id, 'pell'); assert.equal(D.mouth, 'mouth-pell-n');
  goTo(g, D.x + 2, D.z); run(g, 2); log(g); run(g, 1, { buttons: 8 }); assert.ok(log(g).some(e => e.type === 'duelmeet' && e.c === 1), 'on Hard the duelist also drops its hint'); run(g, Math.round(D.meetT * SEC) + 3);
  assert.ok(DUEL.tell >= 0.6 && DUEL.ringTell >= 0.6 && DUEL.showTell >= 0.6 && DUEL.resummonTell >= 0.6);
  let worst = 0, most = 0, tells = 0, hurt = 0;
  for (let k = 0; k < 50 * SEC && D.state === 'duel' && !g.over; k++) {
    quiet(g); const hp0 = g.p.hp; goTo(g, D.cx, D.cz); g.p.hp = g.p.maxHp; const before = g.p.hp; g.tick(emptyRecord()); const took = before - g.p.hp; if (took > 0) hurt++; worst = Math.max(worst, took);
    most = Math.max(most, D.air.filter(t => t > g.t).length); g.drainEvents(type => { if (type === 'dueltell') tells++; }); assert.ok(hp0 > 0);
  }
  assert.ok(tells > 8, 'it attacks, each with its tell: ' + tells); assert.ok(most <= DUEL.shots, 'shots in the air: ' + most); assert.ok(hurt > 0, 'a rider who stands still is hit');
  assert.ok(worst <= g.p.maxHp * DUEL.hitCap + 1e-6, 'the worst hit ' + worst + ' of ' + g.p.maxHp);
});
