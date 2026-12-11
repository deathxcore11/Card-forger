// The lab's Totem and its aim, in the game (src/sim/fusion.js, numbers FUSION.totem in src/data/fusion.js; the lab: design/fusion-lab/sim.js cast 'plant', 'lob', 'drop' and the totem loop in simTick).
// A plant Line plants a totem 2.5 m ahead of the summon that stands 8 s and pulses every kit cd (1.2 s for the Kiln Snail) while an enemy is in its reach; the summon plants no other while it stands.
// A plant as a later layer leaves a 3 s totem that pulses every 0.8 s, at most five standing. A first-layer lob (and the summon's own drop) aims at the densest group in range, not the nearest enemy.
import './sig-all-off.mjs';       // the older shapes, which fire examples here (the remade attacks: test/sig-moves.test.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { FUSION } from '../src/data/fusion.js';
import { makeBuild, buildOf, fusionState, fusionTick, cast } from '../src/sim/fusion.js';
import { anyFusion } from '../src/sim/field.js';
import { arenaOn, arenaCentre } from '../src/sim/arena.js';
import { ensureCustom, customPlace, CUSTOM_ID } from '../src/sim/parkload.js';
import { ATTACKS } from '../design/fusion-lab/attacks-320.js';
import { mk as rideMk, run as rideRun, I } from './ride-rig.mjs';

const DT = 1 / 60;
const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const place = (g, pts, hp) => { const out = []; for (const [x, z] of pts) { spawnEnemy(g, 'husk', { x, z }); g.en.hp[g.lastSlot] = hp || 1e6; out.push(g.lastSlot); } if (g.map.big) g.grid.center(g.p.x, g.p.z); g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const ring = (x, z, n, r) => Array.from({ length: n }, (_, k) => [x + Math.cos(k * 6.2832 / n) * r, z + Math.sin(k * 6.2832 / n) * r]);
// step only the rule's tick (the enemies stand still) and note every pulse of totem T: the times it pulsed and when it was gone
function watch(g, T, secs) { const S = fusionState(g), times = []; let gone = -1; for (let n = 0; n < Math.round(secs * 60); n++) { g.t += DT; fusionTick(g, DT);
  g.drainEvents((type, a, b, c, data) => { if (type === 'fxtotem' && c === 1 && data === T) times.push(g.t); }); if (gone < 0 && !S.totems.includes(T)) gone = g.t; } return { times, gone }; }

test('a plant Line plants a totem 2.5 m ahead that stands 8 s and pulses every 1.2 s (the lab\'s numbers), and the summon plants no other while it stands', () => {
  const id = anyFusion('kiln-snail', 'wick-moth'), B = buildOf(id); assert.equal(B.chain[0].d, 'plant'); assert.equal(B.chain[0].q.cd, 1.2);
  assert.deepEqual(FUSION.totem, { life: 8, layerLife: 3, layerRate: 0.8, ahead: 2.5, find: 30, cap: 5 });
  const g = mk(), x = g.p.x, z = g.p.z, m = { id, x, y: g.p.y + 2, z, level: 1 }; g.faceOf[id] = 0;       // facing +z
  place(g, ring(x, z + 2.5, 8, 2));
  const r = cast(g, B, 0, x, m.y - 0.6, z, -1, 1, m); assert.ok(r, 'it plants');
  const S = fusionState(g); assert.equal(S.totems.length, 1); const T = S.totems[0];
  assert.ok(Math.abs(T.x - x) < 1e-6 && Math.abs(T.z - (z + 2.5)) < 1e-6, 'ahead of the summon by 2.5 m: ' + (T.x - x) + ',' + (T.z - z));
  assert.equal(T.k, 0); assert.equal(T.r, 5); assert.equal(T.rate, 1.2);
  assert.equal(cast(g, B, 0, x, m.y - 0.6, z, -1, 1, m), false, 'no second totem while the first stands (the attack waits: the lab returns false, the cooldown is not spent)');
  const hp0 = g.en.hp[g.lastSlot], w = watch(g, T, 9);
  assert.equal(w.times.length, 7, 'pulses at 0, 1.2, ... 7.2 s: ' + w.times.map(t => t.toFixed(2)));
  for (let k = 1; k < w.times.length; k++) assert.ok(Math.abs(w.times[k] - w.times[k - 1] - 1.2) < DT + 1e-9, 'every 1.2 s: ' + (w.times[k] - w.times[k - 1]));
  assert.ok(Math.abs(w.gone - 8) < 2 * DT, 'gone after 8 s: ' + w.gone);
  assert.ok(g.en.hp[g.lastSlot] < hp0, 'the pulses hurt');
  assert.ok(cast(g, B, 0, x, m.y - 0.6, z, -1, 1, m), 'once it is gone the summon plants again');
});

test('a totem pulses only while an enemy is in its reach, and the summon plants only with an enemy within 30 m', () => {
  const id = anyFusion('kiln-snail', 'wick-moth'), B = buildOf(id), g = mk(), x = g.p.x, z = g.p.z, m = { id, x, y: g.p.y + 2, z, level: 1 }; g.faceOf[id] = 0;
  place(g, [[x + 40, z]]); assert.equal(cast(g, B, 0, x, m.y - 0.6, z, -1, 1, m), false, 'nothing within 30 m');
  place(g, [[x + 20, z]]); assert.ok(cast(g, B, 0, x, m.y - 0.6, z, -1, 1, m), 'an enemy 20 m off: it plants');
  const T = fusionState(g).totems[0]; assert.equal(watch(g, T, 9).times.length, 0, 'nothing within 5 m: it never pulses');
});

test('a plant as a later layer leaves a 3 s totem where the layer before hit, pulsing every 0.8 s; at most five stand', () => {
  const id = anyFusion('wick-moth', 'kiln-snail'), B = buildOf(id); assert.equal(B.chain[1].d, 'plant');
  const g = mk(), x = g.p.x + 6, z = g.p.z + 6; place(g, ring(x, z, 6, 1.5));
  assert.ok(cast(g, B, 1, x, 1, z, -1, 1, null, 0, false)); const S = fusionState(g), T = S.totems[0];
  assert.equal(T.k, 1); assert.ok(T.x === x && T.z === z, 'where it was cast'); assert.ok(Math.abs(T.r - 5 * FUSION.layerReach) < 1e-9, 'its reach: 5 m x 0.65');
  const w = watch(g, T, 4);
  assert.equal(w.times.length, 4, 'pulses at 0, 0.8, 1.6, 2.4 s: ' + w.times.map(t => t.toFixed(2)));
  for (let k = 1; k < w.times.length; k++) assert.ok(Math.abs(w.times[k] - w.times[k - 1] - 0.8) < DT + 1e-9);
  assert.ok(Math.abs(w.gone - (w.times[0] - DT) - 3) < 2 * DT, 'gone after 3 s');
  for (let n = 0; n < 7; n++) cast(g, B, 1, x, 1, z, -1, 1, null, 0, false);
  assert.equal(S.totems.length, 5, 'at most five stand');
});

test('a first-layer lob aims at the densest group in range, not at the nearest enemy (as the lab)', () => {
  const B = makeBuild('cinder-hatchling', 0, null); assert.equal(B.chain[0].d, 'lob');
  const g = mk(), x = g.p.x, z = g.p.z; place(g, [[x, z + 6]]); place(g, ring(x + 14, z, 6, 1.2));
  const r = cast(g, B, 0, x, g.p.y + 1, z, -1, 1, { id: 'cinder-hatchling', x, z });
  assert.ok(r, 'it fires'); assert.ok(Math.abs(r.face - Math.atan2(14, 0)) < 0.2, 'toward the group of six at 14 m (east), not the one at 6 m (north): ' + r.face.toFixed(2));
  // the summon's own Eruption (drop) the same way: it lands on the group
  const D = makeBuild('mole', 0, null), h = mk(); place(h, [[h.p.x, h.p.z + 5]]); place(h, ring(h.p.x - 10, h.p.z, 5, 1));
  assert.ok(cast(h, D, 0, h.p.x, h.p.y + 1, h.p.z, -1, 1, { id: 'mole', x: h.p.x, z: h.p.z }));
  const ev = fusionState(h).q.find(v => v.kind === 'burst'); assert.ok(ev && Math.hypot(ev.x - (h.p.x - 10), ev.z - h.p.z) < 1.3, 'the eruption lands in the group: ' + (ev && [ev.x - h.p.x, ev.z - h.p.z]));
});

// ---- against the lab, headless: pulses a minute for a plant Line once the fight is on ----
function lab() {
  const src = readFileSync(new URL('../src/lab/fusion.js', import.meta.url), 'utf8').split('\n'), pick = re => src.find(l => re.test(l));
  const sim = readFileSync(new URL('../design/fusion-lab/sim.js', import.meta.url), 'utf8'), at = 'p.cd=p.rate;';
  assert.ok(sim.includes(at), 'the lab\'s totem loop still resets its wait this way');
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, construct: () => any });
  const ctx = vm.createContext({ THREE: any, $: () => null, stage: { sc: { add() {}, remove() {} }, tgtC: { set() {} } }, document: any, window: {}, Math, Object, Array, Set, JSON });
  const head = [/^const FX=\{\}/, /^const FX_NAMED=/, /^const FX_REACT=/, /^const fxReact=/, /^const fxSpecies=/].map(pick).join('\n');
  vm.runInContext(head + '\nfunction burst(){}function flash(){}function bit(){}function bitsTick(){}function geos(){}function bitsInit(){}function spawn(){return {g:{}}}const reduce=true;\n' + sim.replace(at, at + 'S.pulses=(S.pulses||0)+1;') + '\n;globalThis.__={ATK,FX,S,simStart,simTick,simStop};', ctx);
  const L = ctx.__;
  for (const r of ATTACKS) if (r.atk && !L.ATK[r.id]) { const e = String(r.atk.el || r.element).toLowerCase(); L.ATK[r.id] = { ...r.atk, el: e[0].toUpperCase() + e.slice(1) }; }
  return L;
}
test('pulses a minute for a plant Line: the lab 52 at its 1.8 m creatures, the game 31 at rider scale, each within 10% (Kiln Snail + Wick Moth on tough enemies, after 10 s of fight)', () => {
  const L = lab(), lid = 'fx:kiln-snail+wick-moth'; L.FX[lid] = { rank: 1, from: ['kiln-snail', 'wick-moth'] };
  let lp = 0; for (let n = 0; n < 2; n++) { L.simStart(lid, true); L.S.scene = 'crowd'; let i = 0; for (; i < 300; i++) L.simTick(1 / 30, i / 30); L.S.pulses = 0; for (; i < 300 + 1800; i++) L.simTick(1 / 30, i / 30); lp += L.S.pulses / 2; L.simStop(); L.S.quiet = false; L.S.scene = null; }
  ensureCustom(); const g = rideMk({ plan: true, test: { id: CUSTOM_ID, husks: 0 } }); rideRun(g, 1, I); g.god = false;
  const P = customPlace(g); arenaOn(g, { hp: 100, horde: 30, centre: () => ({ x: P.x, z: P.z }) }); rideRun(g, 1, I); const c = arenaCentre(g);
  const id = anyFusion('kiln-snail', 'wick-moth'); g.field.monsters[0] = { id, level: 1, cd: 0.1, ang: 0, x: c.x, y: g.p.y, z: c.z, px: c.x, py: g.p.y, pz: c.z }; if (g.recompute) g.recompute();
  rideRun(g, 600, I); const S = fusionState(g), p0 = S.pulses; rideRun(g, 3600, I); const gp = S.pulses - p0;
  // The lab is drawn at the old creature size (1.8 m). Since creatures grew to rider scale (3 Dec, FOE_K 1.5) and attack reach stayed in metres, fewer of
  // the bigger enemies fit in a totem's reach: 47 pulses a minute at 1.8 m, 31 now. The owner kept the reach as it is (10 Dec 9:21 PM ET), so the game is
  // held to its own rate and the lab to its own: a change to either shows here.
  assert.ok(lp > 40 && Math.abs(lp - 52) <= 5, 'the lab pulses: ' + lp);
  assert.ok(Math.abs(gp - 31) / 31 <= 0.1, 'pulses a minute, lab ' + lp + ', game ' + gp + ' (31 expected at rider scale)');
  console.log('# pulses a minute: lab ' + lp + ', game ' + gp);
});
