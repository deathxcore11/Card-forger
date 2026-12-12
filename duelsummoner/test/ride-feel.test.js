// The arcade feel pass on the card (1 Dec 2026): one test per item of the feel checklist that the ride did not have or only half had. Sim only: nothing here says how it feels in the hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { CTRL, comboValue, flowOf } from '../src/sim/ride.js';
import { quartersNear } from '../src/sim/rails.js';
import { STEP, PI, I, mk, run, saw, flatSpot, put, fall, onRail, revertLanding } from './ride-rig.mjs';
import { padToCommand, BTN } from '../src/core/padmap.js';

test('b. crouch: holding the jump on the flat runs the card up past cruise toward its true top, and the charge fills', () => {
  const g = mk(), [x, z] = flatSpot(g); let r = put(g, x, z, 14, PI); run(g, 60, I); const coast = r.speed;
  r = put(g, x, z, 14, PI); run(g, 60, { ...I, jump: true }); assert.ok(coast < 15.5, 'no button: cruise, ' + coast.toFixed(1)); assert.ok(r.speed > 19, 'crouched for a second: ' + r.speed.toFixed(1) + ' m/s'); assert.equal(r.charge, 1, 'the charge the glow reads is full');
  run(g, 1, I); assert.ok(!g.p.grounded, 'release pops'); assert.equal(r.charge, 0);
});

test('c. stick back + grab on the ground is a 180 slide: the card comes out the other way with most of its speed (stick back alone only brakes)', () => {
  const g = mk(), [x, z] = flatSpot(g); let r = put(g, x, z, 16, PI); run(g, 1, { ...I, f: -1, grab: true }); run(g, 29, { ...I, f: -1 });
  assert.ok(r.combo.list.includes('Powerslide 180'), r.combo.list.join()); assert.ok(g.p.vz > 9, 'riding back the way it came at ' + g.p.vz.toFixed(1) + ' m/s after half a second');
  r = put(g, x, z, 16, PI); run(g, 30, { ...I, f: -1 }); assert.ok(g.p.vz < 0.1 && r.speed < 10, 'the brake alone: still the same way, slowed to ' + r.speed.toFixed(1));
});

test('d. landing by the nose against the travel: 50 degrees off lands clean, 70 is a sloppy stumble that costs speed, 88 bails', () => {
  const g = mk(), [x, z] = flatSpot(g), land = deg => { const r = put(g, x, z, 14, PI, 1.5, -3); r.spin = deg * PI / 180; fall(g, I); return r; };
  let r = land(50); assert.equal(r.landKind, 'clean'); assert.ok(!(r.bailT > 0), '50 degrees: no bail'); assert.ok(saw(g, 'landing', 'clean')); const v = r.speed;
  r = land(70); assert.equal(r.landKind, 'sloppy'); assert.ok(!(r.bailT > 0), '70 degrees: a stumble, not a bail'); assert.ok(r.speed < v * 0.85 && r.speed > v * 0.6, 'a small loss: ' + r.speed.toFixed(1) + ' against ' + v.toFixed(1)); assert.ok(r.stumbleT > 0);
  r = land(88); assert.equal(r.landKind, 'bail'); assert.ok(r.bailT > 0 && saw(g, 'bailed', 'angle'), '88 degrees: side on, a bail');
});

test('f. momentum: a clean landing along a downslope turns the fall into forward speed', () => {
  const g = mk(); let S = null; for (let r = 30; r < 900 && !S; r += 5) for (let a = 0; a < 6.28 && !S; a += 0.2) { const x = g.p.x + Math.cos(a) * r, z = g.p.z + Math.sin(a) * r; let ok = true; for (let k = 0; k < 14 && ok; k++) { const d = heightAt(x, z - k) - heightAt(x, z - k - 1); if (d < 0.22 || d > 0.5) ok = false; } if (ok) S = [x, z]; }
  assert.ok(S, 'a slope falling toward -z'); const r = put(g, S[0], S[1] - 3, 12, PI, 2, -8); fall(g, I);
  assert.ok(!(r.bailT > 0)); assert.ok(r.speed > 13.5, 'in at 12 m/s falling at 8: out at ' + r.speed.toFixed(2) + ' m/s (3% used to be all a slope gave)');
});

test('g. grind: the button takes a rail 3.5 m to the side from the ground, and a second grind in the same combo tips sooner than the first', () => {
  const g = mk(), R = onRail(g), { s, ux, uz, hd } = R, mx = (s[0] + s[3]) / 2 - ux * 4, mz = (s[2] + s[5]) / 2 - uz * 4;
  let r = put(g, mx - uz * 3.5, mz + ux * 3.5, 12, hd); run(g, 3, I); assert.ok(!r.grind && g.p.grounded, 'riding beside the rail, not on it'); run(g, 1, { ...I, grind: true }); assert.ok(r.grind, 'GRIND from the ground took the rail'); assert.ok(r.speed >= 6, 'at grind speed');
  r = R.drop(); run(g, 6, I); assert.ok(r.grind, 'dropped onto the rail'); assert.equal(r.grind.rep, 0); while (r.grind && r.grind.run < 1.2) run(g, 1, I); assert.ok(r.grind, 'still on it at 1.2 s'); const first = Math.abs(r.bal);
  run(g, 1, { ...I, jump: true }); assert.ok(!r.grind, 'jumped off'); const p = g.p; p.x = s[0] + ux * 1.2; p.z = s[2] + uz * 1.2; p.y = s[1] + 0.7; p.vy = -1; r.heading = hd; r.speed = 6; run(g, 1, { ...I, grind: true }); run(g, 5, I);
  assert.ok(r.grind, 'on the rail again, the combo still open'); assert.equal(r.grind.rep, 1, 'the second grind of the combo'); while (r.grind && r.grind.run < 1.2) run(g, 1, I); assert.ok(r.grind);
  assert.equal(first, 0, 'the first grind is still steady at 1.2 s'); assert.ok(Math.abs(r.bal) > 0.005, 'the repeat is already tipping at 1.2 s: ' + r.bal.toFixed(3));
});

test('h. combo glue: a Revert holds the combo open about half a second (then it banks), and an up-down flick in that time rides it on as a manual', () => {
  const g = mk(); g.world.stones.length = 0; const [x, z] = flatSpot(g), F = flowOf(g); let r = revertLanding(g, x, z, { revert: true });       // (the flat spot is 3 m from a Witness Stone, which now pays a pick for score banked there)
  assert.ok(r.combo.list.includes('Revert') && !r.manual && !(r.bailT > 0), r.combo.list.join()); assert.equal(F.banked | 0, 0, 'not banked on touchdown'); const open = comboValue(r.combo); assert.ok(open > 0);
  run(g, 20, I); assert.equal(F.banked | 0, 0, 'still open a third of a second later'); assert.ok(comboValue(r.combo) >= open);
  run(g, 20, I); assert.ok(F.banked >= open, 'banked once the half second ran out: ' + F.banked); assert.ok(saw(g, 'banked'));
  const b0 = F.banked; r = revertLanding(g, x, z, { revert: true }); run(g, 3, { ...I, f: 1 }); run(g, 3, { ...I, f: -1 }); run(g, 2, I);
  assert.ok(r.manual, 'the flick started a manual'); run(g, 40, I); assert.ok(r.manual && F.banked === b0 && comboValue(r.combo) > 0, 'the manual carries the combo past the half second');
});

test('h. a manual has a balance: left alone it tips over and bails; the stick along the card holds it; letting the button go banks it', () => {
  const tip = hold => { const g = mk(), [x, z] = flatSpot(g), r = put(g, x, z, 14, PI, 6, 0); run(g, 1, { ...I, flip: true }); fall(g, { ...I, revert: true }); assert.ok(r.manual, 'a manual from the held trigger'); let t = 0;
    while (r.manual && t < 60 * 20) { run(g, 1, { ...I, revert: true, f: hold ? (r.bal > 0.1 ? -1 : r.bal < -0.1 ? 1 : 0) : 0 }); t++; if (hold && t >= hold) break; } return { g, r, t }; };
  const A = tip(0); assert.ok(saw(A.g, 'bailed', 'balance'), 'left alone the manual tips over'); assert.ok(A.t > 70 && A.t < 60 * 15, 'after ' + (A.t / 60).toFixed(1) + ' s');
  const B = tip(A.t + 90); assert.ok(B.r.manual && !saw(B.g, 'bailed'), 'held with the stick it outlasts that by 1.5 s'); assert.ok(Math.abs(B.r.bal) < 1);
  const F = flowOf(B.g), b0 = F.banked | 0; run(B.g, 1, I); assert.ok(!B.r.manual && F.banked > b0, 'the button let go: the manual and its combo bank');
});

test('i. head-on into a wall in the air with the jump pressed: the card plants and bounces back with height (without the jump it is still a bail)', () => {
  const g = mk(); let C = null; for (let r = 30; r < 1200 && !C; r += 5) for (let a = 0; a < 6.28 && !C; a += 0.1) { const x = g.p.x + Math.cos(a) * r, z = g.p.z + Math.sin(a) * r, h = heightAt(x, z); let ok = true; for (let k = 1; k < 8 && ok; k++) if (Math.abs(heightAt(x, z - k) - h) > 0.4) ok = false; if (ok && heightAt(x, z - 10) - h > 6 && heightAt(x, z - 9) - h > 6) C = [x, z]; }
  assert.ok(C, 'a cliff face'); let r = put(g, C[0], C[1] - 5.5, 14, PI, 1.5, 3); const y0 = g.p.y; run(g, 1, { ...I, jump: true }); let top = y0; run(g, 40, () => { top = Math.max(top, g.p.y); return I; });
  assert.ok(r.combo.list.includes('Wall Bounce') || saw(g, 'trick', 'Wall Bounce'), 'planted: ' + g.ev.map(e => e.join(':')).join(' ')); assert.ok(!saw(g, 'bailed'), 'no bail'); assert.ok(g.p.vz > 5, 'going back the way it came'); assert.ok(top - y0 > 1.5, 'with height: ' + (top - y0).toFixed(1) + ' m');
  r = put(g, C[0], C[1] - 5.5, 14, PI, 1.5, 3); run(g, 40, I); assert.ok(saw(g, 'bailed', 'wall'), 'no jump: the wall still wins');
});

test('j. the Boost Pop: up, up on the stick while crouched, then release, and the pop leaves 5 m/s faster', () => {
  const g = mk(), [x, z] = flatSpot(g), go = taps => { const r = put(g, x, z, 14, PI); run(g, 24, i => ({ ...I, jump: true, f: taps && (i < 4 || (i >= 8 && i < 12)) ? 1 : 0 })); const v = r.speed; run(g, 1, I); return { r, gain: r.speed - v }; };
  const A = go(true); assert.ok(!g.p.grounded && saw(g, 'trick', 'Boost Pop'), 'a Boost Pop'); assert.ok(A.gain > CTRL.boostPop - 0.5, 'gained ' + A.gain.toFixed(1) + ' m/s on the pop'); assert.ok(A.r.lastPop.boost);
  const B = go(false); assert.ok(!saw(g, 'trick', 'Boost Pop') && B.gain < 1, 'a plain pop gains nothing');
});

test('l. the pad: the d-pad steers the card when the stick rests; the boost trigger in the air is the revert and spends no boost', () => {
  const pad = (btns, axes) => ({ axes: axes || [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: btns.includes(i), value: btns.includes(i) ? 1 : 0 })) }), ctx = () => ({ riding: true, layout: 'skate', was: {} });
  let c = padToCommand(pad([BTN.UP]), { f: 0, r: 0 }, ctx()); assert.equal(c.f, 1); c = padToCommand(pad([BTN.DOWN, BTN.LEFT_D]), { f: 0, r: 0 }, ctx()); assert.ok(c.f < -0.7 && c.r < -0.7);
  c = padToCommand(pad([BTN.UP], [0.9, 0]), { f: 0, r: 0 }, ctx()); assert.ok(c.r > 0.8 && c.f === 0, 'the stick wins over the d-pad'); c = padToCommand(pad([BTN.UP]), { f: 0, r: 0 }, { riding: false, was: {} }); assert.equal(c.f, 0, 'on foot the d-pad is left to the menus');
  const g = mk(), [x, z] = flatSpot(g), F = flowOf(g), r = revertLanding(g, x, z, { dash: true, kb: true }); assert.ok(r.combo.list.includes('Revert'), 'the right trigger tapped in the air reverts: ' + r.combo.list.join()); assert.ok(F.boost > 0.99, 'no boost spent in the air: ' + F.boost);
});

// a park bowl (the start park, no auto-grind so the coping does not take a glancing card): roll in off square and keep going; every lip air is measured against the lip line it left

function bowl(off, key, secs = 8) {
  const g = new Game(3, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', card: true, places: false, autoGrind: false }); g.god = true; g.spawnAcc = -1e9;
  const P = g.map.world.parks.forced[0], p = g.p, x = P.x + P.R0 + 3, z = P.z; streamTo(x, z, 120, 6); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; g.step(STEP, { f: 0, r: 0, yaw: 0 }); const r = p.ride; r.heading = Math.atan2(-1, 0) + off; r.speed = 16; r.on = true;
  const out = { g, P, drift: [], transfers: 0 }; let was = false, pop = null;
  for (let t = 0; t < 60 * secs; t++) { g.step(STEP, Object.assign({ f: 0, r: 0, yaw: 0 }, key || {})); g.drainEvents((type, a, b, c, d) => { if (type === 'trick' && d === 'Transfer') out.transfers++; }); const air = !!(r.vert && r.vertPark);
    if (air && !was) { let q = null, bd = 9; for (const c of quartersNear(g, p.x, p.z, 6)) { if (c[6] !== 'park') continue; const dx = p.x - c[0], dz = p.z - c[2], into = Math.abs(dx * c[3] + dz * c[4]); if (Math.abs(-dx * c[4] + dz * c[3]) < c[5] / 2 && into < bd) { bd = into; q = c; } } pop = q ? { x: p.x, z: p.z, tx: -q[4], tz: q[3] } : null; }
    if (pop && p.grounded) { out.drift.push(Math.abs((p.x - pop.x) * pop.tx + (p.z - pop.z) * pop.tz)); pop = null; } was = air; }
  out.dist = Math.hypot(p.x - P.x, p.z - P.z); return out;
}
test('e. the lip launch lock: an air off a bowl lip taken well off square goes straight up the wall, with no drift along the lip, and comes back in; no button, no way out', () => {
  const o = bowl(0.6), d = o.drift.slice().sort((a, b) => a - b); assert.ok(d.length >= 4, d.length + ' lip airs'); assert.ok(d[Math.floor(d.length / 2)] < 0.05, 'the usual drift along the lip: ' + d[Math.floor(d.length / 2)].toFixed(2) + ' m (it was 0.7 m and more)'); assert.ok(d[d.length - 1] < 0.45, 'the worst: ' + d[d.length - 1].toFixed(2));
  assert.equal(o.transfers, 0, 'no Transfer without a button'); assert.ok(o.dist < o.P.R0 + 4, 'still in the bowl after 8 s');
});
test('e. leaving on purpose: either trigger held at the lip airs the card out over the coping (the jump held does too: test/bowl-exit.test.js)', () => {
  for (const key of [{ dash: true, kb: true }, { revert: true }]) { const o = bowl(0.3, key, 4); assert.ok(o.transfers >= 1, 'a Transfer with ' + Object.keys(key)[0]); assert.ok(o.dist > o.P.R0 + 6, 'out of the bowl: ' + o.dist.toFixed(0) + ' m from its middle'); }
});
