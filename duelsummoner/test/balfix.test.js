// The balance sim's findings of 2 Dec 2026 (builder-notes/balance-sim-1202.md) that were bugs, each with the input that showed it.
// Every test here failed on the code the sim measured (7e335b1) and passes after the fix (qa/regression-log.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { startBoss } from '../src/sim/specials.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { damageEnemy, killEnemy } from '../src/sim/combat.js';
import { anyFusion, doFusion, pairPush, buildOffer } from '../src/sim/field.js';
import { fusionState, fusionTick } from '../src/sim/fusion.js';
import { FUSION } from '../src/data/fusion.js';
import { KINDS, KIND_LIST } from '../src/data/enemies.js';
import { FUSION_LIST, GODS, SECRETS, ELDER_SECRETS } from '../src/data/roster.js';
import { COURT_SUMMONS } from '../src/data/court.gen.js';
import { flowOf } from '../src/sim/ride.js';
import { heightAt } from '../src/sim/terrain.js';
import { sourceClass } from '../src/sim/ledger.js';
import { PI, I, mk as rideGame, run as rideRun, put, fall, flatSpot, saw } from './ride-rig.mjs';

// the run setup src/main.js starts (the big desert, flow v2, on the card)
const bigRun = (difficulty, seed = 1) => new Game(seed, { mode: 'run', duelist: 'kael', difficulty, terrain: 'open', world: 'regions', roster: true, theme: 'desert', card: true, flow: 'v2', plan: true });
const plain = (seed = 5) => { const g = new Game(seed, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'medium' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const logged = (g, name) => (g.dealtLog[name] || []).reduce((a, v) => a + (v || 0), 0);

test('1. Easy is easier than Medium, and Medium than Hard, at every stage-1 number of the big desert (Easy\'s boss had 5.6x Medium\'s HP)', () => {
  const row = {};
  for (const d of ['easy', 'medium', 'hard']) { const g = bigRun(d); startBoss(g, false, g.stageSpec.gate); const sp = g.sp.find(s => s.role === 'gate'); row[d] = { spawn: g.diff.spawn, hp: g.diff.hp, dmg: g.diff.dmg, boss: g.diff.boss, gateHp: sp.maxHp, capStart: g.diff.cap.start }; }
  for (const k of ['spawn', 'hp', 'dmg', 'boss', 'gateHp']) assert.ok(row.easy[k] < row.medium[k] && row.medium[k] < row.hard[k], k + ': ' + row.easy[k] + ' < ' + row.medium[k] + ' < ' + row.hard[k]);
  assert.ok(row.easy.capStart <= row.medium.capStart && row.medium.capStart <= row.hard.capStart, 'the enemy cap');
});

// a God (two named Fusions), a Secret (two Gods) and an Elder Secret (two Court God summons of different gods), each made the way play makes it: both parents at level 10, then doFusion
const namedFusion = id => { const N = FUSION_LIST.find(e => e.id === id); return anyFusion(N.parents[0], N.parents[1]); };
const godOf = id => { const G = GODS.find(e => e.id === id); return anyFusion(namedFusion(G.parents[0]), namedFusion(G.parents[1])); };
const fuse = (g, a, b) => { g.field.monsters = [{ id: a, level: 10, x: 0, y: 0, z: 0 }, { id: b, level: 10, x: 0, y: 0, z: 0 }, null, null]; const id = anyFusion(a, b); assert.ok(id, a + ' + ' + b); assert.ok(doFusion(g, id)); return id; };
test('2. a God Fusion and a Secret Fusion are counted, so the score\'s God and Secret terms pay (the counters were never raised)', () => {
  const G = GODS.find(e => e.id === 'sunpyre-regent'), g = plain(), s0 = g.score();
  fuse(g, namedFusion(G.parents[0]), namedFusion(G.parents[1]));
  assert.equal(g.fusions, 1); assert.equal(g.godFusions, 1, 'a God'); assert.equal(g.secretFusions, 0);
  const S = SECRETS.find(e => e.id === 'zenith-phoenix'); fuse(g, godOf(S.parents[0]), godOf(S.parents[1]));
  assert.equal(g.fusions, 2); assert.equal(g.godFusions, 1); assert.equal(g.secretFusions, 1, 'a Secret');
  const E = ELDER_SECRETS[0], a = COURT_SUMMONS.find(s => s.god === E.gods[0]).id, b = COURT_SUMMONS.find(s => s.god === E.gods[1]).id; fuse(g, a, b);
  assert.equal(g.secretFusions, 2, 'an Elder Secret counts with the Secrets');
  fuse(g, 'cinder-hatchling', 'kiln-snail'); assert.equal(g.fusions, 4); assert.equal(g.godFusions, 1); assert.equal(g.secretFusions, 2, 'a plain Fusion is neither');
  assert.ok(g.score() > s0); assert.equal(g.results({}).godFusions, 1); assert.equal(g.results({}).secretFusions, 2);
});

test('3. the damage log holds the damage that landed: a run-over Husk logs its health, not 9,999 (overkill is kept apart)', () => {
  const g = plain(); spawnEnemy(g, 'husk', { x: g.p.x + 5, z: g.p.z }); const i = g.lastSlot, hp = g.en.hp[i];
  g.curSrc = g.srcIndex('run-through'); damageEnemy(g, i, 9999, { noCrit: true }); g.curSrc = 0;
  assert.ok(!g.en.alive[i]); assert.ok(Math.abs(logged(g, 'run-through') - hp) < 1e-6, 'logged ' + logged(g, 'run-through') + ', health ' + hp);
  assert.ok(Math.abs(g.overkill - (9999 - hp)) < 1e-6, 'overkill ' + g.overkill);
  assert.ok(Math.abs(g.results({}).damagePerMinute['run-through'].reduce((a, v) => a + v, 0) - Math.round(hp)) <= 1, 'the results the save and the results screen read');
  spawnEnemy(g, 'husk', { x: g.p.x + 5, z: g.p.z }); const j = g.lastSlot; g.en.hp[j] = 1; g.en.burn[j] = 3; g.en.burnDps[j] = 600; const b0 = logged(g, 'burn');
  for (let k = 0; k < 3 && g.en.alive[j]; k++) g.step(1 / 60, I);
  assert.ok(!g.en.alive[j]); assert.ok(logged(g, 'burn') - b0 <= 1 + 1e-6, 'a burn tick logs at most the health it took: ' + (logged(g, 'burn') - b0));
});

test('4. damage with no source of its own is named: show-stoppers, venom, ground zones, the landing slam and blasts (it was all "other")', () => {
  const g = plain(), S = fusionState(g), crowd = n => { const out = []; for (let k = 0; k < n; k++) { spawnEnemy(g, 'husk', { x: g.p.x + 4 + (k % 4), z: g.p.z + 2 + ((k / 4) | 0) }); g.en.hp[g.lastSlot] = 1e6; out.push(g.lastSlot); } g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
  const ids = crowd(8);
  // venom: stacks on an enemy tick down
  S.venom[ids[0]] = 20; S.el[ids[0]] |= 8; S.elT[ids[0] * 8 + 3] = 4; S.on[ids[0]] = 1; S.act.push(ids[0]);
  // a ground zone
  S.zones.push({ x: g.p.x + 5, z: g.p.z + 2, r: 4, t: 2, dps: 40, el: 'fire', B: null, lvl: 1 });
  for (let k = 0; k < 60; k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); }
  assert.ok(logged(g, 'venom') > 0, 'venom'); assert.ok(logged(g, 'element-zone') > 0, 'zone');
  // a show-stopper: a Fusion on the field and a full meter
  g.field.monsters = [{ id: anyFusion('cinder-hatchling', 'kiln-snail'), level: 5, x: g.p.x, y: g.p.y + 2, z: g.p.z }, null, null, null]; S.meter = FUSION.meter; S.stopUntil = 0;
  for (let k = 0; k < 360; k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); }
  assert.ok(S.stoppers >= 1); assert.ok(logged(g, 'show-stopper') > 0, 'show-stopper');
  // a Sand Bloat's death blast, set off by a kill with no source
  spawnEnemy(g, 'bloat', { x: g.p.x + 5, z: g.p.z + 2.5 }); g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); assert.equal(KIND_LIST[g.en.kind[g.lastSlot]], KINDS.bloat, 'a Sand Bloat'); killEnemy(g, g.lastSlot);
  assert.ok(logged(g, 'blast') > 0, 'blast');
  assert.equal(logged(g, 'other'), 0, 'nothing is left unnamed: ' + JSON.stringify(Object.keys(g.dealtLog)));
  for (const n of ['show-stopper', 'venom', 'element-zone', 'landing-slam', 'blast', 'fusion-layer', 'reaction', 'knockback', 'spines', 'mark-blast', 'thorns', 'rolling-log', 'the-fifth', 'arena-seals', 'brace-break', 'grind-sparks'])
    assert.ok(sourceClass(n) < 0, n + ' carries no source class, so naming it changes no rule');
});

test('4b. the landing slam is logged as landing-slam on the big desert', () => {
  const g = rideGame(), [x, z] = flatSpot(g), F = flowOf(g); g.spawnAcc = -1e9;
  put(g, x, z, 14, PI, 6, 0); for (let k = 0; k < 10; k++) { spawnEnemy(g, 'husk', { x: x + (k % 5) - 2, z: z - 3 - ((k / 5) | 0) }); g.en.hp[g.lastSlot] = 1e6; }
  rideRun(g, 1, { ...I, flip: true }); rideRun(g, 20, { ...I, spin: 1 }); fall(g, I);
  assert.ok(F.slams >= 1, 'it slammed'); assert.ok(logged(g, 'landing-slam') > 0, JSON.stringify(Object.keys(g.dealtLog)));
});

test('5. a stage boss\'s attacks are named for that boss (deaths read "The Hollow King blade" while The Stone Arbiter was on screen)', () => {
  const g = bigRun('medium'), p = g.p, x0 = p.x, z0 = p.z; g.spawnAcc = -1e9; startBoss(g, false, g.stageSpec.gate); const sp = g.sp.find(s => s.role === 'gate'); assert.equal(sp.name, 'The Stone Arbiter');
  const stand = (x, z) => { p.x = x; p.z = z; p.y = heightAt(x, z); p.vx = p.vz = 0; p.grounded = true; };       // (on the ground where the run starts, which is streamed and level)
  sp.x = x0; sp.z = z0 - 3; sp.y = heightAt(sp.x, sp.z); stand(x0, z0); p.ride = null; p.hp = p.maxHp = 1e6; sp.face = 0; sp.st = 1; sp.stT = 1 / 120; g.grace = 0;
  g.step(1 / 60, I);
  assert.ok(Object.keys(g.damageBy).includes('The Stone Arbiter\'s blade'), JSON.stringify(g.damageBy));
  // phase two lays face-down cards round the rider: each one carries the boss that laid it
  sp.x = x0 + 15; sp.z = z0; sp.y = heightAt(sp.x, sp.z); sp.hp = sp.maxHp * 0.5; let t = 0; while (!g.btraps.some(b => b.on) && t++ < 600) { stand(x0, z0); g.step(1 / 60, I); }
  const T = g.btraps.find(b => b.on); assert.ok(T, 'a card was laid'); assert.equal(T.by, 'The Stone Arbiter');
  stand(T.x, T.z); g.grace = 0; p.iframeT = 0; g.step(1 / 60, I);
  assert.ok(Object.keys(g.damageBy).some(k => k === 'The Stone Arbiter\'s face-down card'), JSON.stringify(g.damageBy));
  assert.ok(!Object.keys(g.damageBy).some(k => /Hollow King|Pharaoh/.test(k)), 'no other boss is named');
});

test('5b. riding into a big enemy at speed is labelled with that enemy (it read "a big body", 2 of the first 8 Hard deaths after the fixes)', () => {
  const g = rideGame(); g.god = false; const [x, z] = flatSpot(g); put(g, x, z, 14, PI);
  spawnEnemy(g, 'golem', { x: g.p.x, z: g.p.z - 4 }); rideRun(g, 40, { ...I, f: 1 });
  assert.ok((g.damageBy['Ram Golem'] || 0) > 0, 'the Ram Golem is named: ' + JSON.stringify(g.damageBy)); assert.equal(g.damageBy['a big body'], undefined);
});

test('6. a Special banked within 6 s of a chorus strike does not strike again (the Special skipped the chorus gate)', () => {
  const g = rideGame(), [x, z] = flatSpot(g), F = flowOf(g); g.world.stones = []; assert.ok(g.field.monsters.some(Boolean), 'a summon to strike'); // a Witness Stone near the spot would open a pick
  const special = () => { put(g, x, z, 14, PI, 6, 0); F.meter = 1; rideRun(g, 1, { ...I, special: true }); assert.ok(g.p.ride.combo.special, 'the Special went off'); fall(g, I); return saw(g, 'volley'); };
  assert.equal(special(), true, 'the first Special strikes');
  assert.equal(special(), false, 'a second one a moment later waits for the gate');
  g.t += 6.1; assert.equal(special(), true, 'after 6 s it strikes again');
});

test('7. any two summons fuse, so the pair push works for any fielded pair, not only the two named recipes (runs made about 2 Fusions, the first near 10:00-12:00)', () => {
  // Ember Wyvern and Rune Newt are not a named recipe (their partners Cinder Hatchling and Sigil Familiar are not on the field), but they fuse (anyFusion)
  const g = plain(); g.level = 10; g.field.monsters[0] = { id: 'ember-wyvern', level: 5, cd: 0 }; g.field.monsters[1] = { id: 'rune-apprentice', level: 3, cd: 0 };
  assert.ok(anyFusion('ember-wyvern', 'rune-apprentice'), 'the two fuse');
  const p = pairPush(g); assert.deepEqual([...p], ['rune-apprentice', 'ember-wyvern'], 'the lower partner first'); assert.equal(p.relax, true, 'the higher one is past the push level');
  let withUp = 0, lower = 0; for (let n = 0; n < 200; n++) { g.upgHist = [true, true]; const ups = buildOffer(g).filter(c => c.kind === 'monster' && !c.isNew); if (ups.length) withUp++; if (ups.some(c => c.id === 'rune-apprentice')) lower++; }
  assert.equal(withUp, 200, 'every offer holds the pair\'s upgrade, even after two upgrade offers in a row (it was starved: 0 of 200)'); assert.equal(lower, 200, 'and it is the lower partner\'s');
  // the pair is the two highest-level summons; a pair both at the Fusion level is waiting for its Fusion, so the next pair is pushed; no Fusion bought, no push
  g.field.monsters[2] = { id: 'sigil-familiar', level: 1, cd: 0 }; g.field.monsters[3] = { id: 'cinder-hatchling', level: 2, cd: 0 };
  assert.deepEqual([...pairPush(g)], ['cinder-hatchling', 'ember-wyvern'], 'a named recipe on the field comes first');
  g.field.monsters[3] = { id: 'lantern-firefly', level: 2, cd: 0 }; g.field.monsters[1].level = 10; g.field.monsters[0].level = 10;
  assert.deepEqual([...pairPush(g)], ['sigil-familiar'], 'Rune Newt is level 10 and Sigil Familiar is its named partner'); g.field.monsters[2] = null;
  assert.deepEqual([...pairPush(g)], ['lantern-firefly'], 'the two at level 10 wait for their Fusion; the next pair is the highest that is not');
  g.field.noFusion = true; assert.equal(pairPush(g).length, 0, 'no Fusion bought: no push');
});
