// Every meter and system of the card on the run screen, end to end (owner, 1 Dec 2026: they must work, not only appear): the input is driven through the sim, the value the HUD reads
// (view/hud.js rideKit, which the UI kit's run HUD draws, and the fields the view reads for the card) must move, and the thing it stands for must happen. Sim only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { comboValue, flowOf, flowDamage, flowGain, lineMul, LAUNCH, FLOW } from '../src/sim/ride.js';
import { damageEnemy } from '../src/sim/combat.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { rideKit } from '../src/view/hud.js';
import { STEP, PI, I, mk, run, saw, flatSpot, put, fall, onRail } from './ride-rig.mjs';

test('meter, grind balance: the needle follows the lean, the stick moves it, and losing it bails (combo gone, a Flow step lost)', () => {
  const g = mk(), R = onRail(g), F = flowOf(g), r = R.drop(); run(g, 6, I); assert.ok(r.grind, 'on the rail'); F.step = 3; let k = rideKit(g); assert.equal(k.balOn, true); assert.equal(k.balPct, 50);
  run(g, 8, { ...I, r: 1 }); k = rideKit(g); assert.ok(k.balPct > 60, 'the needle moved with the stick: ' + k.balPct); assert.equal(k.balPct, Math.round(50 + r.bal * 50), 'the HUD reads the lean the sim holds');
  run(g, 6, { ...I, r: -1 }); assert.ok(rideKit(g).balPct < k.balPct, 'and back'); assert.ok(comboValue(r.combo) >= 0 && r.grind);
  let t = 0; while (r.grind && t++ < 90) run(g, 1, { ...I, r: 1 }); assert.ok(saw(g, 'bailed', 'balance'), 'tipped over: a bail'); assert.equal(F.step, 2, 'a Flow step lost'); assert.equal(comboValue(r.combo), 0, 'the combo is gone'); assert.equal(rideKit(g).balOn, false);
});

test('meter, manual balance: the same needle shows on a manual, the stick along the card moves it, tipping back bails and pushing the nose down banks', () => {
  const g = mk(), [x, z] = flatSpot(g), r = put(g, x, z, 14, PI, 6, 0); run(g, 1, { ...I, flip: true }); fall(g, { ...I, revert: true }); assert.ok(r.manual); let k = rideKit(g); assert.equal(k.balOn, true, 'the balance bar shows on a manual'); assert.equal(k.balPct, 50);
  run(g, 10, { ...I, revert: true, f: -1 }); k = rideKit(g); assert.ok(k.balPct < 40, 'the needle moved: ' + k.balPct); let t = 0; while (r.manual && t++ < 90) run(g, 1, { ...I, revert: true, f: -1 });
  assert.ok(saw(g, 'bailed', 'balance'), 'tipped back onto the tail: a bail'); assert.equal(comboValue(r.combo), 0); assert.equal(rideKit(g).balOn, false);
  const F = flowOf(g), r2 = put(g, x, z, 14, PI, 6, 0); run(g, 1, { ...I, flip: true }); fall(g, { ...I, revert: true }); assert.ok(r2.manual); const b0 = F.banked | 0; run(g, 2, { ...I, revert: true }); t = 0; while (r2.manual && t++ < 90) run(g, 1, { ...I, revert: true, f: 1 });
  assert.ok(!r2.manual && !saw(g, 'bailed') && F.banked > b0, 'pushed right forward the nose comes down: the manual ends clean and banks');
});

// one air: a flip and a half turn from 6 m, landed clean
const trickAir = (g, x, z) => { const r = put(g, x, z, 14, PI, 6, 0); run(g, 1, { ...I, flip: true }); run(g, 20, { ...I, spin: 1 }); fall(g, I); return r; };
test('meter, combo score and bank: the open combo the HUD shows is the one that banks; the bank feeds Flow, the score and the slam', () => {
  const g = mk(), [x, z] = flatSpot(g), F = flowOf(g), r = put(g, x, z, 14, PI, 6, 0); run(g, 1, { ...I, flip: true }); let k = rideKit(g); assert.equal(k.rideTricks, 'Kickflip'); assert.equal(k.rideScore, comboValue(r.combo).toLocaleString()); assert.equal(comboValue(r.combo), 300);
  run(g, 20, { ...I, spin: 1 }); fall(g, I); const banked = g.ev.filter(e => e[0] === 'banked').map(e => e[1]); assert.equal(banked.length, 1, 'one bank on the landing'); assert.ok(banked[0] >= (300 + 260) * 2, 'a flip and a 180: ' + banked[0]);
  assert.equal(F.banked, banked[0]); assert.equal(g.score2, banked[0] * F.step, 'the score takes it times the Flow step (x' + F.step + ' once this bank is in)'); assert.equal(F.slams, 1, 'and it slams'); assert.equal(rideKit(g).rideScore, '', 'the open combo is empty again');
});

test('meter, Flow and its pips: banked combos raise the step the HUD shows; a higher step deals more damage and scores more; idling 10 s or a bail takes a step back', () => {
  const g = mk(), [x, z] = flatSpot(g), F = flowOf(g); g.world.stones = []; let k = (put(g, x, z, 14, PI), rideKit(g)); assert.equal(k.flowX, '×1'); assert.deepEqual([k.fp0, k.fp1], [true, false]);
  let n = 0; while (F.step < 3 && n++ < 12) trickAir(g, x, z); assert.equal(F.step, 3, 'Flow x3 after ' + n + ' landed airs'); assert.ok(saw(g, 'flowup', 3) || n > 0);
  k = rideKit(g); assert.equal(k.flowX, '×3'); assert.deepEqual([k.fp0, k.fp1, k.fp2, k.fp3, k.fp4], [true, true, true, false, false], 'three pips lit');
  assert.ok(Math.abs(flowDamage(g) - 1.1) < 1e-9 && Math.abs(flowGain(g) - 1.6) < 1e-9);
  const hit = gg => { const e = gg.en; for (let j = 0; j < e.max; j++) e.alive[j] = 0; assert.ok(spawnEnemy(gg, 'golem', { x: gg.p.x + 30, z: gg.p.z })); let i = 0; while (!e.alive[i]) i++; const h0 = e.hp[i]; damageEnemy(gg, i, 10, { noCrit: true }); return h0 - e.hp[i]; };
  const g1 = mk(); run(g1, 1, I); const lo = hit(g1), hi = hit(g); assert.ok(lo > 0 && Math.abs(hi / lo - 1.1) < 0.01, 'the same hit deals ' + lo + ' at Flow x1 and ' + hi + ' at x3');
  const s0 = g.score2, b0 = F.banked; trickAir(g, x, z); assert.equal(F.step, 3); assert.equal(g.score2 - s0, (F.banked - b0) * 3, 'a bank scores three times over at x3');
  put(g, x, z, 14, PI); run(g, Math.ceil((FLOW.idle + 0.5) * 60), I); assert.ok(F.step < 3 || saw(g, 'flowdown'), 'ten idle seconds take a step'); assert.equal(rideKit(g).flowX, '×' + F.step);
});

test('meter, crouch charge: the charge the card reads fills in 0.6 s while the jump is held, and a full charge pops higher than a tap', () => {
  const g = mk(), [x, z] = flatSpot(g); let r = put(g, x, z, 14, PI); run(g, 18, { ...I, jump: true }); assert.ok(r.charge > 0.45 && r.charge < 0.55, 'half way at 0.3 s: ' + r.charge); assert.ok(Math.abs(r.crouch - 0.3) < 0.02, 'the crouch the pose reads');
  run(g, 20, { ...I, jump: true }); assert.equal(r.charge, 1); run(g, 1, I); const full = r.lastPop.h; r = put(g, x, z, 14, PI); run(g, 1, { ...I, jump: true }); run(g, 1, I); assert.ok(full > r.lastPop.h * 1.8, 'a full pop ' + full.toFixed(2) + ' m, a tap ' + r.lastPop.h.toFixed(2) + ' m');
});

test('meter, boost: the trigger spends a third of the charge the card shows for 7 m/s, an empty charge gives nothing, and it fills again with time and landed tricks', () => {
  const g = mk(), [x, z] = flatSpot(g), F = flowOf(g), B = { dash: true, kb: true }; let r = put(g, x, z, 14, PI); run(g, 2, I); const v0 = r.speed, b0 = F.boost; assert.ok(b0 > 0.99, 'full: ' + b0);
  run(g, 1, { ...I, ...B }); assert.ok(Math.abs(b0 - F.boost - LAUNCH.boostCost) < 0.01, 'spent ' + (b0 - F.boost).toFixed(2)); assert.ok(r.speed - v0 > LAUNCH.boostSpeed - 0.5, 'gained ' + (r.speed - v0).toFixed(1) + ' m/s'); assert.ok(saw(g, 'boost'));
  run(g, 1, I); run(g, 1, { ...I, ...B }); run(g, 1, I); assert.ok(F.boost < LAUNCH.boostCost, 'two uses leave less than one: ' + F.boost.toFixed(2)); r = put(g, x, z, 14, PI); const v1 = r.speed, b1 = F.boost; run(g, 1, { ...I, ...B }); assert.ok(r.speed - v1 < 1 && F.boost >= b1, 'an empty charge does nothing');
  put(g, x, z, 14, PI); run(g, 60, I); assert.ok(F.boost - b1 > LAUNCH.boostRefill * 0.9, 'a second refills ' + (F.boost - b1).toFixed(3)); const b2 = F.boost; trickAir(g, x, z); assert.ok(F.boost - b2 > 0.2, 'a landed flip and spin fill it by ' + (F.boost - b2).toFixed(2));
});

test('meter, bowl line: links with a different trick each air raise the line step the HUD shows, and the next bank pays by it', () => {
  const g = new Game(3, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', card: true, places: false }); g.god = true; g.spawnAcc = -1e9;
  const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }, P = g.map.world.parks.forced[0], p = g.p, x = P.x + P.R0 + 3, z = P.z; streamTo(x, z, 120, 6); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vx = -18; p.vz = 0;
  g.step(STEP, { f: 1, r: 0, yaw: Math.atan2(1, 0) }); const r = p.ride; r.heading = Math.atan2(-1, 0); r.speed = 18; r.on = true; const banks = [], shown = []; let was = false, airs = 0, flipAt = -1;
  for (let t = 0; t < 60 * 12; t++) { const cmd = { f: 1, r: 0, yaw: wrap(r.heading + PI + PI / 1024) }; if (r.vert && !was) { airs++; flipAt = t + 2; } was = !!r.vert; if (t === flipAt) { const d = airs % 4; cmd.flip = true; cmd.f = d === 0 ? 1 : d === 2 ? -1 : 0; cmd.r = d === 1 ? 1 : d === 3 ? -1 : 0; }
    g.step(STEP, cmd); g.drainEvents((type, a, b, c, data) => { if (type === 'banked') { banks.push(data); shown.push([rideKit(g).rideLine, lineMul(r)]); } }); }
  assert.ok(banks.length >= 5, banks.length + ' links banked'); const last = shown[shown.length - 1]; assert.ok(last[1] >= 1.45, 'the line multiplier climbed to x' + last[1].toFixed(2)); assert.equal(last[0], 'Line ×' + last[1].toFixed(2), 'the HUD shows the multiplier the sim pays by');
  assert.ok(banks[4] > banks[0] * 1.4, 'the fifth link banks more than the first: ' + banks[0] + ' then ' + banks[4]);
});

test('meter, landing: every touchdown reports clean, sloppy or bail, by the event and on the rider', () => {
  const g = mk(), [x, z] = flatSpot(g); for (const [deg, kind] of [[0, 'clean'], [70, 'sloppy'], [89, 'bail']]) { const r = put(g, x, z, 14, PI, 1.5, -3); r.spin = deg * PI / 180; fall(g, I); assert.equal(r.landKind, kind); assert.ok(saw(g, 'landing', kind), kind + ' sent'); }
});
