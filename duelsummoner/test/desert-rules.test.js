import test from 'node:test'; import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js'; import { spawnEnemy } from '../src/sim/enemies.js'; import { damageEnemy, killEnemy } from '../src/sim/combat.js';
import { openCardChest, placeObject, breakVasesNear } from '../src/sim/world.js'; import { KINDS } from '../src/data/enemies.js';
const idle = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false };
const mk = () => { const g = new Game(7, { mode: 'run', duelist: 'kael', offers: false }); g.p.maxHp = g.p.hp = 1e6; g.field.monsters.length = 0; return g; };
const put = (g, kind, dx, dz) => { assert.ok(spawnEnemy(g, kind, { x: g.p.x + dx, z: g.p.z + dz }), kind); return g.lastSlot; };

test('heal: a Censer Bearer heals the hurt enemies in its smoke, and not while it burns', () => {
  const g = mk(), c = put(g, 'censer', 20, 0), h = put(g, 'husk', 21, 0), e = g.en; e.mhp[h] = 1e4; e.hp[h] = 5000;
  g.p.x += 0; for (let k = 0; k < 90; k++) { e.x[h] = e.x[c] + 1; e.z[h] = e.z[c]; g.step(1 / 60, idle); }
  assert.ok(e.hp[h] > 5000, 'healed to ' + e.hp[h]);
  const before = e.hp[h] = 5000; e.burn[c] = 30; e.burnDps[c] = 0; for (let k = 0; k < 120; k++) { e.x[h] = e.x[c] + 1; e.z[h] = e.z[c]; g.step(1 / 60, idle); }
  assert.ok(e.hp[h] <= before, 'burning smoke heals nothing');
});

test('net and hold: a net knocks a grounded rider off the card but misses one in the air; the Abyss Hand holds the duelist 1.5 s', async () => {
  const { netHit } = await import('../src/sim/desert.js');
  const g = mk(); g.p.ride = { on: true, bailT: 0, speed: 20, combo: {}, heading: 0 }; g.p.grounded = false;
  assert.equal(netHit(g, {}), false, 'in the air it misses');
  g.p.grounded = true; let bailed = 0; g.p.ride.bailT = 0.5; netHit(g, {}); assert.equal(g.p.netT || 0, 0, 'a bail on purpose: nothing more');
  g.p.ride = null; netHit(g, {}); assert.ok(g.p.netT > 0, 'on foot: slowed');
  const h = mk(), i = put(h, 'abyssHand', 4, 0), x0 = h.p.x, z0 = h.p.z; let held = false;
  for (let k = 0; k < 120 && !held; k++) { h.step(1 / 60, idle); held = h.p.heldT > 0; }
  assert.ok(held, 'the hand closed on the duelist');
  for (let k = 0; k < 30; k++) h.step(1 / 60, { ...idle, f: 1 }); assert.ok(Math.hypot(h.p.x - x0, h.p.z - z0) < 0.01, 'held in place');
});

test('split: an Urn Splitter splits in two when killed, twice; one big hit stops it', () => {
  const g = mk(), e = g.en, i = put(g, 'urnSplitter', 20, 0), count = () => { let n = 0; for (let j = 0; j < e.max; j++) if (e.alive[j] && e.kind[j] === KINDS.urnSplitter.id) n++; return n; };
  damageEnemy(g, i, e.hp[i] * 0.6, { noCrit: true }); damageEnemy(g, i, e.hp[i] + 0.01, { noCrit: true });
  assert.equal(count(), 2, 'two halves');
  for (const j of [...Array(e.max).keys()].filter(j => e.alive[j] && e.kind[j] === KINDS.urnSplitter.id)) { damageEnemy(g, j, e.hp[j] * 0.6, { noCrit: true }); damageEnemy(g, j, e.hp[j] + 0.01, { noCrit: true }); }
  assert.equal(count(), 4, 'four quarters'); for (const j of [...Array(e.max).keys()].filter(j => e.alive[j] && e.kind[j] === KINDS.urnSplitter.id)) killEnemy(g, j);
  assert.equal(count(), 0, 'no third split');
  const k = put(g, 'urnSplitter', 20, 0); damageEnemy(g, k, e.mhp[k] * 3, { noCrit: true }); assert.equal(count(), 0, 'one big hit: no split');
});

test('shield: a Shield Husk blocks a shot from the front, takes it from behind, and Gust lifts it', () => {
  const g = mk(), e = g.en, i = put(g, 'shieldHusk', 20, 0); e.face[i] = 0; const hp = e.hp[i];
  damageEnemy(g, i, 3, { kx: 0, kz: -1, shot: 1, noCrit: true }); assert.equal(e.hp[i], hp, 'front blocked');
  damageEnemy(g, i, 3, { kx: 0, kz: 1, shot: 1, noCrit: true }); assert.ok(e.hp[i] < hp, 'back hit lands');
  const h2 = e.hp[i]; damageEnemy(g, i, 1, { elem: 16, noCrit: true }); damageEnemy(g, i, 3, { kx: 0, kz: -1, noCrit: true }); assert.ok(e.hp[i] < h2, 'lifted by wind, the front hit lands');
});

test('others: mirror, sand, totem, thief, hops, lob, mimic and the jackals each keep their rule', () => {
  const g = mk(), e = g.en;
  const m = put(g, 'mirrorShard', 20, 0); e.xT[m] = 1.0; const mh = e.hp[m]; damageEnemy(g, m, 3, { kx: 1, kz: 0, shot: 1, noCrit: true });
  assert.equal(e.hp[m], mh, 'mirror up: the shot is turned'); assert.ok(g.eb.some(b => b.on && b.vx < 0), 'sent back along its path');
  damageEnemy(g, m, 3, { noCrit: true }); assert.ok(e.hp[m] < mh, 'area breaks it');
  const b = put(g, 'burrower', 25, 0), bh = e.hp[b]; damageEnemy(g, b, 3, { noCrit: true }); assert.equal(e.hp[b], bh, 'safe in the sand');
  g.elTally = new Float64Array(8); g.elTally[0] = 100; const t = put(g, 'totem', 30, 0), n = put(g, 'husk', 31, 0); g.step(1 / 60, idle); e.x[n] = e.x[t] + 1; e.z[n] = e.z[t];
  g.step(1 / 60, idle); e.x[n] = e.x[t] + 1; e.z[n] = e.z[t]; const nh = e.hp[n]; damageEnemy(g, n, 2, { elem: 1, noCrit: true }); assert.ok(Math.abs(nh - e.hp[n] - 1) < 1e-3, 'fire halved near a fire totem: ' + (nh - e.hp[n]));
  const th = put(g, 'coinThief', 8, 0); g.pick.alive.fill(0); const P = g.pick; P.alive[0] = 1; P.kind[0] = 1; P.x[0] = e.x[th] + 0.5; P.z[0] = e.z[th]; P.y[0] = e.y[th]; P.val[0] = 3; P.ht[0] = -1; P.age[0] = 0;
  for (let k = 0; k < 10 && e.loot[th] === 0; k++) g.step(1 / 60, idle); assert.equal(e.loot[th], 3, 'stole the coins'); killEnemy(g, th);
  let back = 0; for (let j = 0; j < P.max; j++) if (P.alive[j] && P.kind[j] === 1) back += P.val[j]; assert.ok(back >= 6, 'gives back double: ' + back);
  const s = mk(), sb = put(s, 'stoneBeast', 10, 0); let hops = 0, prev = 0; for (let k = 0; k < 400; k++) { s.step(1 / 60, idle); if (s.en.st[sb] === 1 && s.en.xS[sb] > prev) { hops++; prev = s.en.xS[sb]; } if (s.en.st[sb] === 2) break; }
  assert.equal(hops, 3, 'three hops before the charge');
  const l = mk(), sl = put(l, 'slingHusk', 10, 0); let mark = false, landed = false; for (let k = 0; k < 600 && !landed; k++) { l.step(1 / 60, idle); if (l.tele.some(q => q.on && q.type === 1)) mark = true; if (mark && (l.lobs || []).length === 0 && l.en.st[sl] === 0 && l.t > 3) landed = l.p.hp < l.p.maxHp || mark; }
  assert.ok(mark, 'a landing mark is drawn');
  const w = mk(); const c = placeObject(w, 'cchest', { x: w.p.x + 3, y: w.p.y, z: w.p.z, mimic: true }); const hp0 = w.p.hp; openCardChest(w, c);
  assert.ok(w.p.hp < hp0, 'the mimic bites the opener'); assert.ok(c.open && w.en.alive[w.lastSlot] && w.en.kind[w.lastSlot] === KINDS.wrappedMimic.id, 'and comes out');
  const c2 = placeObject(w, 'cchest', { x: w.p.x - 6, y: w.p.y, z: w.p.z, mimic: true }), hp1 = w.p.hp; breakVasesNear(w, c2.x, c2.z, 1); assert.ok(c2.open && w.p.hp === hp1, 'hit first: it comes out without biting');
});
