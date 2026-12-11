// D2 of the ledger fixes (Randall's yes, 11 Dec): a second beat for eight reactions, tied to their own two statuses, so no two pairs end the same way.
// Rules: src/sim/fusion.js beat2() and Sinkhole's zone in fusionTick; numbers: src/data/fusion.js RX_BEAT2 and RX12.Sinkhole.
import './sig-all-on.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { FUSION, RX_BEAT2, RX12 } from '../src/data/fusion.js';
import { TW } from '../src/data/moves.js';
import { ELEMENTS } from '../src/data/elements.js';
import { makeBuild, fusionState, fusionTick, applyStatus } from '../src/sim/fusion.js';

const B = makeBuild('ember-wyvern', 0, null);
const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const put = (g, offs, hp) => { const x0 = g.p.x + 6, z0 = g.p.z, out = []; for (const [dx, dz] of offs) { spawnEnemy(g, 'husk', { x: x0 + dx, z: z0 + dz }); g.en.hp[g.lastSlot] = g.en.mhp[g.lastSlot] = hp || 1e6; g.en.spd[g.lastSlot] = 0; out.push(g.lastSlot); }
  g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const run = (g, s) => { for (let k = 0; k < Math.round(s * 60); k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); } };
const has = (g, i, el) => !!(fusionState(g).el[i] & ELEMENTS[el].bit);
const fired = (g, name) => fusionState(g).reactBy[name] | 0;

test('Permafrost: the ground stays icy and Chills each enemy that crosses it, once', () => {
  const g = mk(), [a] = put(g, [[0, 0]]), S = fusionState(g); applyStatus(g, a, 'earth', B); applyStatus(g, a, 'ice', B); assert.equal(fired(g, 'Permafrost'), 1);
  const zn = S.zones.find(z => z.rx === 'Permafrost' && z.icy); assert.ok(zn, 'icy ground'); assert.equal(zn.t, RX_BEAT2.Permafrost.t);
  const [b] = put(g, [[1, 0]]); run(g, 0.3); assert.ok(has(g, b, 'ice') && S.chill[b] === 1, 'Chilled crossing it'); run(g, 1); assert.equal(S.chill[b], 1, 'once');
});

test('Overgrowth: an enemy held by its roots takes its Venom twice as fast', () => {
  const lost = og => { const g = mk(), [a] = put(g, [[0, 0]], 1e4), S = fusionState(g); for (let k = 0; k < 20; k++) applyStatus(g, a, 'poison', B); applyStatus(g, a, 'earth', B); assert.equal(fired(g, 'Overgrowth'), 1);
    assert.ok(S.og[a] > 0 && g.en.root[a] > 1); if (!og) S.og[a] = 0; const h0 = g.en.hp[a]; run(g, 1); return h0 - g.en.hp[a]; };
  const fast = lost(true), slow = lost(false); assert.ok(slow > 0); assert.ok(fast / slow > 1.6, fast + ' vs ' + slow);
});

test('Sandstorm: the sand scours what it pins: Shredded for the shred twist\'s time', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [1.5, 0]]), S = fusionState(g); applyStatus(g, a, 'earth', B); applyStatus(g, a, 'wind', B); assert.equal(fired(g, 'Sandstorm'), 1);
  assert.ok(Math.abs(S.shred[b] - TW.shred.t) < 1e-6);
});

test('Magnetise: when the pull ends, one arc runs through the clump and hits each enemy once', () => {
  const g = mk(), [a, b, c] = put(g, [[0, 0], [2, 0], [0, 2.5]]); applyStatus(g, a, 'earth', B); applyStatus(g, a, 'lightning', B); assert.equal(fired(g, 'Magnetise'), 1);
  const n = []; const em = g.emit.bind(g); g.emit = (ty, ...r) => { if (ty === 'hit') n.push(g.t); return em(ty, ...r); }; run(g, RX_BEAT2.Magnetise.after + 0.1);
  assert.equal(n.length, 3, 'all three of the clump, once each'); void b; void c;
});

test('Steam: each Chill on an enemy in it is spent, and its Burn lasts a second longer for each', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [1.5, 0]]), S = fusionState(g); applyStatus(g, a, 'ice', B); applyStatus(g, b, 'ice', B); applyStatus(g, b, 'ice', B); assert.equal(S.chill[b], 2);
  applyStatus(g, a, 'fire', B); assert.equal(fired(g, 'Steam'), 1); assert.equal(S.chill[b], 0, 'spent'); assert.ok(g.en.burn[b] >= ELEMENTS.fire.burn.dur + 2 * RX_BEAT2.Steam.perChill - 1e-6, 'burns longer: ' + g.en.burn[b]);
});

test('Overload: those caught are Staggered and left Burning', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [1.5, 0]]); applyStatus(g, a, 'fire', B); applyStatus(g, a, 'lightning', B); assert.equal(fired(g, 'Overload'), 1);
  for (const i of [a, b]) { assert.ok(g.en.root[i] >= RX_BEAT2.Overload.stagger - 1e-6, 'Staggered'); assert.ok(g.en.burn[i] > 0, 'Burning'); }
});

test('Thunderhead: the cloud stays and strikes a Charged enemy under it once a second', () => {
  const g = mk(), [a, b] = put(g, [[0, 0], [3.6, 0]]), S = fusionState(g); applyStatus(g, a, 'lightning', B); applyStatus(g, b, 'lightning', B); const h0 = g.en.hp[b];
  applyStatus(g, a, 'wind', B); assert.equal(fired(g, 'Thunderhead'), 1); assert.equal(g.en.hp[b], h0, 'outside the burst');
  assert.ok(S.zones.find(z => z.rx === 'Thunderhead')); S.elT[b * 8 + 1] = 9; S.el[a] &= ~ELEMENTS.lightning.bit; S.elT[a * 8 + 1] = 0;       // only b stays Charged
  run(g, 2.2); assert.ok(g.en.hp[b] < h0, 'struck from the cloud');
});

test('Sinkhole: what is in the pit stays Cursed, and when it closes it crushes them by how many are in it', () => {
  const g = mk(), [a, b, c] = put(g, [[0, 0], [0.8, 0], [0, 0.8]], 1000); applyStatus(g, a, 'earth', B); applyStatus(g, a, 'dark', B); assert.equal(fired(g, 'Sinkhole'), 1);
  run(g, 0.5); const h = [a, b, c].map(i => g.en.hp[i]); for (const i of [a, b, c]) assert.ok(has(g, i, 'dark'));
  run(g, RX12.Sinkhole.t); const k = Math.min(RX12.Sinkhole.crushMost, RX12.Sinkhole.crush * 3);
  [a, b, c].forEach((i, n) => assert.ok(h[n] - g.en.hp[i] >= 1000 * k - 1e-6, 'crushed: ' + (h[n] - g.en.hp[i])));
});

test('the view hears four second beats as a reaction2 event with the reaction\'s name: icy ground, a Thunderhead strike, the Magnetise arc, the Sinkhole crush', () => {
  const heard = g => { const n = []; const em = g.emit.bind(g); g.emit = (ty, a, b, c, d) => { if (ty === 'reaction2') n.push(d); return em(ty, a, b, c, d); }; return n; };
  { const g = mk(), [a] = put(g, [[0, 0]]), n = heard(g); applyStatus(g, a, 'earth', B); applyStatus(g, a, 'ice', B); assert.deepEqual(n, ['Permafrost']); }
  { const g = mk(), [a] = put(g, [[0, 0], [2, 0]]), n = heard(g); applyStatus(g, a, 'earth', B); applyStatus(g, a, 'lightning', B); assert.deepEqual(n, []); run(g, RX_BEAT2.Magnetise.after + 0.1); assert.deepEqual(n, ['Magnetise']); }
  { const g = mk(), [a, b] = put(g, [[0, 0], [3.6, 0]]), S = fusionState(g), n = heard(g); applyStatus(g, a, 'lightning', B); applyStatus(g, b, 'lightning', B); applyStatus(g, a, 'wind', B);
    S.elT[b * 8 + 1] = 9; S.el[a] &= ~ELEMENTS.lightning.bit; S.elT[a * 8 + 1] = 0; run(g, 2.2); assert.ok(n.length >= 2 && n.every(x => x === 'Thunderhead'), n.join()); }
  { const g = mk(), [a] = put(g, [[0, 0], [0.8, 0]], 1000), n = heard(g); applyStatus(g, a, 'earth', B); applyStatus(g, a, 'dark', B); run(g, RX12.Sinkhole.t + 0.5); assert.deepEqual(n, ['Sinkhole']); }
});
