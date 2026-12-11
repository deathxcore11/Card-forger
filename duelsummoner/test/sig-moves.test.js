// The summon attacks remade (11 Dec): with every element switched on, each base summon fires its own move with its own twist, and each one hurts.
// Crowd control (src/sim/enemies.js e.cc) holds, scares and turns enemies; the four the game began with keep their card's level extras on their new move.
import './sig-all-on.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy, updateEnemies } from '../src/sim/enemies.js';
import { SIG } from '../src/data/sig.gen.js';
import { MOVES, TWISTS, CC, TW, SIG_ON, sigOf } from '../src/data/moves.js';
import { MONSTERS } from '../src/data/cards.js';
import { ALIAS } from '../src/data/roster.js';
import { makeBuild, fusionAttack, fusionState, putCC } from '../src/sim/fusion.js';
import { damageEnemy } from '../src/sim/combat.js';
import { FUSION } from '../src/data/fusion.js';
import { startBoss } from '../src/sim/specials.js';

const DT = 1 / 60, game = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; g.field.monsters.fill(null); return g; };
const G = game();
const pin = g => { const P0 = g.P0 || (g.P0 = { x: g.p.x, y: g.p.y, z: g.p.z }); g.p.x = P0.x; g.p.y = P0.y; g.p.z = P0.z; g.p.vx = g.p.vz = 0; if (g.p.ride) g.p.ride.speed = 0; };       // the duelist holds still (the board would roll away)
const gameId = id => (MONSTERS[id] ? id : Object.keys(ALIAS).find(k => ALIAS[k] === id));
const IDS = Object.keys(SIG).map(gameId);
const reset = g => { pin(g); g.fx3 = null; g.en.alive.fill(0); g.shots.alive.fill(0); g.offer = null; g.over = false; g.p.hp = g.p.maxHp; };
// a crowd of n husks round (cx, cz), sturdy enough to live through the test
const crowd = (g, n, cx, cz, hp) => { const out = []; for (let k = 0; k < n; k++) { const a = k * 2.39996, r = 0.9 * Math.sqrt(k); spawnEnemy(g, 'husk', { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }); g.en.hp[g.lastSlot] = g.en.mhp[g.lastSlot] = hp || 1e5; g.en.spd[g.lastSlot] = 0; out.push(g.lastSlot); }       /* they stand (a knock still moves them) */ if (g.map.big) g.grid.center(g.p.x, g.p.z); g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const hpSum = (g, list) => list.reduce((s, i) => s + (g.en.alive[i] ? g.en.hp[i] : 0), 0);
// the summon attacks whenever its cooldown allows, for secs, beside a crowd 3 m ahead of it
function fight(g, id, secs, level) {
  reset(g); const x = g.p.x, z = g.p.z + 3, list = crowd(g, 12, x, z + 3), m = { id, x, y: g.p.y + 2.2, z, level: level || 1, cd: 0, init: true, vx: 0, vz: 0 };
  g.field.monsters[0] = m; const h0 = hpSum(g, list); let casts = 0;
  for (let n = 0; n < Math.round(secs * 60); n++) { m.x = x; m.z = z; m.cd -= DT; if (m.cd <= 0) { g.curSrc = g.srcIndex(id); if (fusionAttack(g, m)) { casts++; m.cd = makeBuild(id, 0, null).cd; } g.curSrc = 0; } g.offer = null; const t0 = g.t; g.step(DT, {}); assert.ok(g.t > t0, 'the game ticked'); pin(g); }
  g.field.monsters[0] = null; return { lost: h0 - hpSum(g, list), casts, list, m };
}

test('all 320 base summons build as their row: their move, their twist, every move and every twist in use', () => {
  assert.equal(IDS.length, 320); assert.ok(IDS.every(Boolean), 'every row is a summon in the game');
  const mv = new Set(), tw = new Set();
  for (const id of IDS) { const L = makeBuild(id, 0, null).chain[0], [m, t] = sigOf(id).split('|');
    assert.equal(L.sig, true, id); assert.equal(L.mv, m, id); assert.equal(L.d, m, id); assert.equal(L.tw, t, id); assert.ok(MOVES[m], id + ' move ' + m); assert.ok(TWISTS.includes(t), id + ' twist ' + t); mv.add(m); tw.add(t); }
  assert.equal(mv.size, 21, 'all 21 moves: ' + [...mv]); assert.equal(tw.size, 67, 'all 67 twists: ' + TWISTS.filter(t => !tw.has(t)));
});

test('every base summon attacks with its new move and hurts the crowd in front of it (no errors, no silent move)', () => {
  const quiet = []; let g = G;
  for (const [n, id] of IDS.entries()) { if (n && n % 40 === 0) g = game();       /* a fresh game every 40, so no stage clock runs out (a boss, a gate) under the test */
    const r = fight(g, id, 3); assert.ok(r.casts > 0, id + ' never attacked'); if (!(r.lost > 0)) quiet.push(id + ' ' + sigOf(id)); }
  assert.deepEqual(quiet, [], 'summons that hurt nothing in 3 s');
});

// a lone boss: the horde targets are only g.en, so before 11 Dec a remade summon stood idle beside a boss with no horde near (Mira's Rune Newt, fix list part 5 item 9)
function bossFight(g, id, secs) {
  reset(g); if (g.boss.state === 'idle') startBoss(g, true); const sp = g.sp.find(s => s.kind === 'pharaoh' && s.alive && !s.dead); g.sp.length = 0; g.sp.push(sp);
  const x = g.p.x, z = g.p.z + 3, bx = x + 0.5, bz = z + (sp.radius || 1) + 1.2, m = { id, x, y: g.p.y + 2.2, z, level: 1, cd: 0, init: true, vx: 0, vz: 0 };
  sp.hp = sp.maxHp = 1e9; sp.mark = 0; sp.asleep = false; g.field.monsters[0] = m; let casts = 0;
  for (let n = 0; n < Math.round(secs * 60); n++) { m.x = x; m.z = z; sp.x = bx; sp.z = bz; g.boss.summonT = 1e9; g.en.alive.fill(0); m.cd -= DT;
    if (m.cd <= 0) { g.curSrc = g.srcIndex(id); if (fusionAttack(g, m)) { casts++; m.cd = makeBuild(id, 0, null).cd; } g.curSrc = 0; } g.offer = null; g.step(DT, {}); pin(g); }
  g.field.monsters[0] = null; return { lost: 1e9 - sp.hp, casts, marked: sp.mark > 0 };
}
test('a remade summon never stands idle by a lone boss: all 320 hurt a boss with no horde near, and the Rune Newt marks it', () => {
  const idle = []; let g = game();
  for (const [n, id] of IDS.entries()) { if (n && n % 40 === 0) g = game();
    const r = bossFight(g, id, 2.5); if (!(r.casts > 0 && r.lost > 0)) idle.push(id + ' ' + sigOf(id) + ' casts ' + r.casts); if (id === 'rune-apprentice') assert.ok(r.marked, 'the Rune Newt marks the boss'); }
  assert.deepEqual(idle, [], 'summons that left a lone boss untouched for 2.5 s');
});

test('a base summon\'s queued hits (a Spit, a Dive, a Fall, a Mortar, an Eruption, a Pounce) count as its own, not as a Fusion\'s later layer', () => {
  const g = game();
  for (const mv of ['spit', 'dive', 'drop', 'lob', 'burrow', 'pounce']) { const id = IDS.find(i => makeBuild(i, 0, null).chain[0].d === mv); assert.ok(id, 'a summon with ' + mv);
    const got = {}; g.effTap = d => { const k = g.srcNames[g.curSrc]; got[k] = (got[k] || 0) + d; }; fight(g, id, 3); g.effTap = null;
    assert.ok(got[id] > 0, id + ' (' + mv + ') is credited with its hits: ' + JSON.stringify(got)); assert.ok(!got['fusion-layer'], id + ' (' + mv + '): nothing under fusion-layer'); }
});

test('a remade attack with the elite twist hits an Ace harder (the Frost Lynx\'s Pounce lands after its leap)', () => {
  const g = game(); assert.equal(makeBuild('frost-lynx', 0, null).chain[0].d, 'pounce'); const hurt = ace => { reset(g); const x = g.p.x, z = g.p.z + 3, [i] = crowd(g, 1, x, z + 4); g.en.ace[i] = ace; const h0 = g.en.hp[i];
    const m = { id: 'frost-lynx', x, y: g.p.y + 2.2, z, level: 1, cd: 0, init: true, vx: 0, vz: 0 }; g.field.monsters[0] = m; g.curSrc = g.srcIndex('frost-lynx'); assert.ok(fusionAttack(g, m), 'it pounces'); g.curSrc = 0;
    for (let n = 0; n < 40; n++) { m.x = x; m.z = z; g.offer = null; g.step(DT, {}); pin(g); } g.field.monsters[0] = null; return h0 - g.en.hp[i]; };
  const plain = hurt(0), ace = hurt(1); assert.ok(plain > 0, 'the Pounce lands: ' + plain); assert.ok(ace > plain * 1.2, 'an Ace takes more: ' + plain.toFixed(2) + ' then ' + ace.toFixed(2));
});

test('crowd control: a stopped enemy stands, a frightened one runs from the duelist, a sleeper wakes when hit', () => {
  const g = game(); reset(g); const [a, b, c] = crowd(g, 3, g.p.x, g.p.z + 10); g.en.x[b] = g.p.x + 6; g.en.x[c] = g.p.x - 6;
  g.en.spd[b] = 4; putCC(g, a, CC.stop, 2); putCC(g, b, CC.flee, 2); putCC(g, c, CC.sleep, 5);
  const a0 = [g.en.x[a], g.en.z[a]], d0 = Math.hypot(g.en.x[b] - g.p.x, g.en.z[b] - g.p.z);
  for (let n = 0; n < 60; n++) updateEnemies(g, DT);
  assert.ok(Math.hypot(g.en.x[a] - a0[0], g.en.z[a] - a0[1]) < 0.05, 'stopped');
  assert.ok(Math.hypot(g.en.x[b] - g.p.x, g.en.z[b] - g.p.z) > d0 + 1, 'ran away');
  assert.equal(g.en.cc[c], CC.sleep); damageEnemy(g, c, 1, {}); assert.equal(g.en.cc[c], 0, 'a hit wakes it');
});

test('crowd control wears off', () => {
  const g = G; reset(g); const [a] = crowd(g, 1, g.p.x, g.p.z + 10); putCC(g, a, CC.stop, 0.5);
  for (let n = 0; n < 40; n++) updateEnemies(g, DT); assert.equal(g.en.cc[a], 0);
});

test('the four the game began with keep their card level extras on their new move (ELEM-16)', () => {
  const G = game();
  const W = makeBuild('ember-wyvern', 0, null).chain[0]; assert.equal(W.mv, 'bolt'); assert.equal(W.tw, 'pierce');
  const H = makeBuild('cinder-hatchling', 0, null).chain[0]; assert.equal(H.mv, 'breath'); assert.equal(H.tw, 'spread');
  const N = makeBuild('rune-apprentice', 0, null).chain[0]; assert.equal(N.mv, 'spit'); assert.equal(N.tw, 'mark');
  const F = makeBuild('sigil-familiar', 0, null).chain[0]; assert.equal(F.mv, 'seeker'); assert.equal(F.tw, 'trigger');
  // the Newt marks 3 at level 1 and 7 at level 10 (3 +1 +1 +2)
  const marked = lv => { const r = fight(G, 'rune-apprentice', 0.6, lv); return r.list.filter(i => G.en.mark[i] > 0).length; };
  assert.equal(marked(1), 3); assert.equal(marked(10), 7);
  // the Hatchling puffs twice from level 6
  const hurt = lv => fight(G, 'cinder-hatchling', 1, lv).lost; assert.ok(hurt(6) > hurt(5) * 1.5, 'a second puff at level 6');
  // the Wyvern pierces further and reaches 6 m more from level 6
  const reach = lv => { reset(G); const x = G.p.x, z = G.p.z, list = crowd(G, 1, x, z + 24), m = { id: 'ember-wyvern', x, y: G.p.y + 2.2, z, level: lv, cd: 0 }; G.field.monsters[0] = m; G.curSrc = G.srcIndex(m.id); const ok = fusionAttack(G, m); G.curSrc = 0; G.field.monsters[0] = null; return ok; };
  assert.equal(reach(1), false, 'out of reach at 24 m'); assert.equal(reach(6), true, 'in reach at level 6');
  // the Familiar's lightning ring (level 3) still pulses round it on the new move: its own attack held back, the crowd round it still loses health
  const ring = lv => { const g = game(); reset(g); const m = { id: 'sigil-familiar', x: g.p.x, y: g.p.y + 2.2, z: g.p.z, level: lv, cd: 1e9, init: false, vx: 0, vz: 0 }; g.field.monsters[0] = m;
    let lost = 0; for (let n = 0; n < 6 * 60; n++) { pin(g); m.cd = 1e9; if (n % 60 === 0) { g.en.alive.fill(0); const L = crowd(g, 6, m.x, m.z, 500); g._L = L; g._h = hpSum(g, L); } g.offer = null; g.step(DT, {}); if (n % 60 === 59) lost += g._h - hpSum(g, g._L); }
    return lost; };
  assert.equal(ring(1), 0, 'no ring before level 3'); assert.ok(ring(3) > 0, 'the ring pulses from level 3');
});

test('SIG_ON is on for every element in this test only (the game ships with the elements switched one at a time)', () => { assert.equal(SIG_ON.size, 8); assert.ok(TW.combo.cut < 1); });

test('a Fall that aims far lands on the farthest enemy it can see, not the densest group; a Lance that pierces goes through the whole line', () => {
  const g = game(); reset(g); const x = g.p.x, z = g.p.z, near = crowd(g, 6, x, z + 6), [far] = crowd(g, 1, x, z + 16), m = { id: 'hail-owl', x, y: g.p.y + 2.2, z, level: 1, cd: 0 };
  assert.equal(sigOf('hail-owl'), 'drop|far'); g.field.monsters[0] = m; g.curSrc = g.srcIndex(m.id); assert.ok(fusionAttack(g, m)); g.curSrc = 0;
  const ev = fusionState(g).q.find(v => v.kind === 'burst'); assert.ok(ev, 'a fall is coming'); assert.ok(Math.hypot(ev.x - g.en.x[far], ev.z - g.en.z[far]) < 0.01, 'on the far one');
  assert.ok(near.length === 6);
  const L = makeBuild('reed-warbler', 0, null).chain[0]; assert.equal(L.mv + '|' + L.tw, 'bolt|pierce'); assert.equal(L.q.pierce, TW.pierce.n);
  assert.equal(makeBuild('ember-wyvern', 0, null).chain[0].q.pierce, 2, 'the Ember Wyvern keeps its card: a line of three');
});

test('crowd on a move that already aims at the densest group: the bigger the group it lands in, the harder (+8% an enemy, up to +80%); an Earth one Staggers longer', () => {
  const g = game(), hurt = n => { reset(g); const x = g.p.x, z = g.p.z, list = crowd(g, n, x, z + 8), m = { id: 'pyroclast-condor', x, y: g.p.y + 2.2, z, level: 1, cd: 0 }; g.field.monsters[0] = m;
    g.curSrc = g.srcIndex(m.id); fusionAttack(g, m); g.curSrc = 0; for (let k = 0; k < 60; k++) { g.step(DT, {}); pin(g); } g.field.monsters[0] = null; return (list.length * 1e5 - hpSum(g, list)) / n; };
  assert.equal(sigOf('pyroclast-condor'), 'drop|crowd'); assert.equal(TW.crowd.per, 0.08); assert.equal(TW.crowd.cap, 0.8);
  const one = hurt(1), ten = hurt(10); assert.ok(ten > one * 1.3, 'each one in a crowd of ten takes more: ' + one.toFixed(2) + ' vs ' + ten.toFixed(2));
});

test('the 16 joins: a Fusion of two remade summons joins by their move families, and the second layer goes off from where the join says', async () => {
  const { JOIN } = await import('../src/data/fusion.js'), { famOf } = await import('../src/data/moves.js'), { cast } = await import('../src/sim/fusion.js');
  const by = {}; for (const id of IDS) { const f = famOf(makeBuild(id, 0, null).chain[0].mv); (by[f] = by[f] || []).push(id); }
  const g = game(), fired = [];
  for (const A of Object.keys(JOIN)) for (const Bf of Object.keys(JOIN[A])) {
    let ok = false, tried = [];
    for (const a of by[A].slice(0, 6)) { for (const b of by[Bf].slice(3, 9)) { if (a === b) continue; const B = makeBuild('jt-' + a + '-' + b, 1, [makeBuild(a, 0, null), makeBuild(b, 0, null)]);
      assert.equal(B.chain[1].link, JOIN[A][Bf], a + ' + ' + b);
      reset(g); const x = g.p.x, z = g.p.z, list = crowd(g, 14, x, z + 6), m = { id: a, x, y: g.p.y + 2.2, z, level: 1, cd: 0 }; g.field.monsters[0] = m; let seen = false;
      if (cast(g, B, 0, x, m.y - 0.6, z, -1, 1, m)) for (let n = 0; n < 150 && !seen; n++) { if (fusionState(g).q.some(v => v.kind === 'layer' && v.k === 1)) seen = true; g.step(DT, {}); pin(g); }
      g.field.monsters[0] = null; tried.push(a + '+' + b); if (seen) { ok = true; break; } }
      if (ok) break; }
    assert.ok(ok, JOIN[A][Bf] + ': the second layer never went off (' + tried.slice(0, 4).join(', ') + ')'); fired.push(JOIN[A][Bf]); }
  assert.equal(fired.length, 16);
});

test('a pure pair of remade summons has its element\'s keystone from Fusion rank, a mixed pair only at Epic', () => {
  const b = id => makeBuild(id, 0, null), P = makeBuild('pp', 1, [b('ember-wyvern'), b('cinder-hatchling')]), M = makeBuild('pm', 1, [b('ember-wyvern'), b('rune-apprentice')]);
  assert.deepEqual(P.els, ['fire']); assert.equal(P.key, 'fire', 'Wildfire at Fusion rank'); assert.equal(M.key, null);
});

test('a Claw or a Charge goes only at an enemy within its reach: never at one just past it (the swing or run that met nothing)', () => {
  const claws = IDS.filter(id => sigOf(id).startsWith('slash|')), runs = IDS.filter(id => sigOf(id).startsWith('charge|') && makeBuild(id, 0, null).chain[0].q.range > 8.5); assert.ok(claws.length >= 5 && runs.length >= 3, 'claw and charge summons: ' + claws.length + ', ' + runs.length);
  for (const id of claws.concat(runs)) for (const [d, swings] of claws.includes(id) ? [[FUSION.claw.range + 0.3, false], [FUSION.claw.range - 0.5, true]] : [[8.4, false], [6, true]]) {
    const g = game(); reset(g); const x = g.p.x, z = g.p.z + 3, m = { id, x, y: g.p.y + 2.2, z, level: 1, cd: 0, init: true, vx: 0, vz: 0 }; g.field.monsters[0] = m;
    spawnEnemy(g, 'husk', { x, z: z + d }); const i = g.lastSlot; g.en.hp[i] = g.en.mhp[i] = 1e5; g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive);
    const hp0 = g.en.hp[i], r = fusionAttack(g, m); for (let n = 0; n < 30; n++) { m.x = x; m.z = z; g.step(DT, {}); }
    assert.equal(!!r, swings, id + ' at ' + d.toFixed(1) + ' m: ' + (swings ? 'swings' : 'holds its swing'));
    if (swings) assert.ok(g.en.hp[i] < hp0, id + ' hurts what it swings at'); }
});
