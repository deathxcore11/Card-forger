// The events the sound thread asked for (1 Dec): gatefight(9, 0, 0, god) before godmeet, courtgate(gx, gz, 0, god), secretwake(x, z, 0, id) and the
// desert enemies' tells as foe(x, z, kind id 7..22, what). Args are g.emit(type, a, b, c, data).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { damageEnemy, killEnemy } from '../src/sim/combat.js';
import { courtArm, startGodFight } from '../src/sim/court-fight.js';
import { SECRET_AREAS, secretSpot, wakeSecret } from '../src/sim/secret.js';
import { mimicOut, netHit } from '../src/sim/desert.js';
import { KINDS } from '../src/data/enemies.js';

const idle = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false };
const mk = () => { const g = new Game(7, { mode: 'run', duelist: 'kael', offers: false }); g.p.maxHp = g.p.hp = 1e6; g.field.monsters.length = 0; g.spawnAcc = -1e9; return g; };
const log = g => { const L = []; g.drainEvents((type, a, b, c, data) => L.push({ type, a, b, c, data })); return L; };
const put = (g, kind, dx, dz) => { assert.ok(spawnEnemy(g, kind, { x: g.p.x + dx, z: g.p.z + dz }), kind); const i = g.lastSlot; g.en.hp[i] = g.en.mhp[i] = 1e7; return i; };       // tough: the duelist's own card does not end the tell
const whats = (L, kind) => L.filter(e => e.type === 'foe' && e.c === KINDS[kind].id).map(e => e.data);
const steps = (g, n) => { for (let k = 0; k < n; k++) g.step(1 / 60, idle); };

test('the Court: courtgate carries the place and the god; gatefight(9, 0, 0, god) comes just before godmeet', () => {
  const g = new Game(5, { oldGen: true, mode: 'run', difficulty: 'medium', duelist: 'kael', offers: false, court: 'tallyman' }); log(g);
  assert.ok(courtArm(g, g.p.x + 30, g.p.z)); let L = log(g); const cg = L.find(e => e.type === 'courtgate');
  assert.ok(cg && cg.a === g.court.x && cg.b === g.court.z && cg.c === 0 && cg.data === 'tallyman');
  assert.ok(startGodFight(g)); L = log(g).filter(e => e.type === 'gatefight' || e.type === 'godmeet' || e.type === 'godcall');
  assert.deepEqual(L.map(e => e.type), ['gatefight', 'godmeet', 'godcall']);
  assert.deepEqual([L[0].a, L[0].b, L[0].c, L[0].data], [9, 0, 0, 'tallyman']); assert.equal(L[1].data, 'tallyman'); assert.ok(/^cg-tallyman-/.test(L[2].data));
});
test('a secret boss wakes with secretwake(x, z, 0, id), not a gate fight', () => {
  const g = new Game(5, { mode: 'run', difficulty: 'medium', duelist: 'kael', offers: false, terrain: 'open', plan: true, theme: 'desert', flow: 'v2' }); g.tick({ f: 0, r: 0 }); log(g);
  const A = SECRET_AREAS[1], s = secretSpot(A); wakeSecret(g, A, s); const L = log(g);
  assert.ok(!L.some(e => e.type === 'gatefight')); const w = L.find(e => e.type === 'secretwake'); assert.deepEqual([w.a, w.b, w.c, w.data], [s.x, s.z, 0, A.id]);
});
test('desert tells: each codex enemy says what it is doing as foe(x, z, kind id, what)', () => {
  // the engines: a wind-up is tell, the strike is act; the Stone Beast counts hop1, hop2, hop3
  for (const [kind, d, n] of [['spearHusk', 3, 240], ['bowman', 12, 400], ['slingHusk', 9, 400], ['ballista', 16, 500], ['netThrower', 8, 400], ['bombBeetle', 5, 200]]) {
    const g = mk(); put(g, kind, d, 0); log(g); steps(g, n); const W = whats(log(g), kind);
    assert.ok(W.indexOf('tell') >= 0 && W.indexOf('act') > W.indexOf('tell'), kind + ': tell then act, got ' + W.join(','));
  }
  { const g = mk(); put(g, 'stoneBeast', 10, 0); log(g); steps(g, 400); const W = whats(log(g), 'stoneBeast'); assert.deepEqual(W.slice(0, 5), ['tell', 'hop1', 'hop2', 'hop3', 'act']); }
  { const g = mk(); put(g, 'abyssHand', 4, 0); log(g); steps(g, 150); const W = whats(log(g), 'abyssHand'); assert.deepEqual(W.slice(0, 3), ['tell', 'act', 'hold']); }
  { const g = mk(), i = put(g, 'burrower', 1.5, 0); const L0 = log(g); assert.deepEqual(whats(L0, 'burrower'), ['under']); steps(g, 120); const W = whats(log(g), 'burrower'); assert.deepEqual(W.slice(0, 2), ['up', 'act']); assert.ok(i >= 0); }
  // the codex moves
  { const g = mk(); g.elTally = [0, 0, 9, 0, 0, 0, 0, 0]; put(g, 'totem', 20, 0); assert.deepEqual(whats(log(g), 'totem'), ['glow:2']); }
  { const g = mk(), c = put(g, 'censer', 20, 0); log(g); steps(g, 90); assert.ok(whats(log(g), 'censer').includes('pulse')); g.en.burn[c] = 30; g.en.burnDps[c] = 0; log(g); steps(g, 90); assert.ok(!whats(log(g), 'censer').includes('pulse'), 'no smoke while it burns'); }
  { const g = mk(), e = g.en, i = put(g, 'shieldHusk', 20, 0); log(g); damageEnemy(g, i, 1, { knock: 3, noCrit: true }); assert.deepEqual(whats(log(g), 'shieldHusk'), ['lift']); assert.ok(e.xT[i] > 0); }
  { const g = mk(), e = g.en, i = put(g, 'mirrorShard', 20, 0), M = KINDS.mirrorShard.mirror; log(g); steps(g, Math.ceil(M.period * 60) + 2); assert.equal(whats(log(g), 'mirrorShard').filter(w => w === 'flash').length, 1, 'one flash a turn');
    e.xT[i] = M.flash + 0.1; damageEnemy(g, i, 3, { kx: 0, kz: 1, shot: 1, noCrit: true }); assert.deepEqual(whats(log(g), 'mirrorShard'), ['turn']); }
  { const g = mk(), e = g.en, i = put(g, 'urnSplitter', 20, 0); log(g); damageEnemy(g, i, e.hp[i] * 0.6, { noCrit: true }); steps(g, 30); const L = log(g); assert.equal(whats(L, 'urnSplitter').filter(w => w === 'crack').length, 1, 'the crack, once');
    damageEnemy(g, i, e.hp[i] + 0.01, { noCrit: true }); assert.ok(log(g).some(ev => ev.type === 'split'), 'split keeps its own event'); }
  { const g = mk(); g.world.cchests.push({ x: g.p.x + 3, y: g.p.y, z: g.p.z, open: false, mimic: true }); log(g); mimicOut(g, g.world.cchests[g.world.cchests.length - 1], true); assert.deepEqual(whats(log(g), 'wrappedMimic'), ['out', 'bite']); }
  { const g = mk(); g.p.ride = null; g.p.grounded = true; log(g); netHit(g, {}); assert.deepEqual(whats(log(g), 'netThrower'), ['net']); }
  { const g = mk(), i = put(g, 'coinThief', 20, 0); assert.ok(i >= 0); assert.ok(/g\.emit\('steal'/.test(readFileSync(new URL('../src/sim/desert.js', import.meta.url), 'utf8')), 'steal keeps its own event'); }
  for (const g0 of [mk()]) { put(g0, 'husk', 6, 0); log(g0); steps(g0, 200); assert.ok(!log(g0).some(e => e.type === 'foe'), 'only the desert kinds (7 to 22) speak'); }
});
test('main.js hands godmeet, courtgate, godcall, secretwake and foe to the sound director unchanged, and warms every mouth with the menus', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), a = src.indexOf('function soundFor('), b = src.indexOf('\n}', a), fn = src.slice(a, b);
  for (const t of ['godmeet', 'courtgate', 'godcall', 'secretwake', 'foe']) assert.ok(!fn.includes("'" + t + "'"), t + ' has no route of its own');
  assert.ok(/\n  SD\.event\(type, a, b, c, data\);\s*$/.test(fn), 'what has no route goes to the director as it is'); assert.ok(/\.\.\.MOUTH_WARM/.test(src));
});
