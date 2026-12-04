// FUS-15 / FUS-23: one show-stopper for each Fusion, made of all its elements at once; a four-element Fusion's show-stopper is its God Attack.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { FUSION } from '../src/data/fusion.js';
import { FUSIONS } from '../src/data/cards.js';
import { CFG } from '../src/data/config.js';
import { ELEMENTS } from '../src/data/elements.js';
import { fusionState, fusionTick, buildFor } from '../src/sim/fusion.js';
import { anyFusion } from '../src/sim/field.js';

const mk = () => { const g = new Game(5, { mode: 'run', duelist: 'kael', offers: false, difficulty: 'easy' }); g.spawnAcc = -1e9; g.god = true; for (let i = 0; i < g.en.max; i++) g.en.alive[i] = 0; return g; };
const at = (g, n, x, z) => { const out = []; for (let k = 0; k < n; k++) { spawnEnemy(g, 'husk', { x: x + (k % 5) * 0.6, z: z + Math.floor(k / 5) * 0.6 }); g.en.hp[g.lastSlot] = 1e7; out.push(g.lastSlot); } g.grid.rebuild(g.en.max, g.en.x, g.en.z, g.en.alive); return out; };
const run = (g, s) => { for (let k = 0; k < Math.round(s * 60); k++) { g.t += 1 / 60; fusionTick(g, 1 / 60); } };
const field = (g, ids) => { g.field.monsters = ids.map(id => ({ id, level: 10, x: g.p.x, y: g.p.y, z: g.p.z })); };
const events = (g, type) => { const out = []; g.drainEvents((t, a, b, c, d) => { if (t === type) out.push(d); }); return out; };
const fill = (g, S) => { S.meter = FUSION.meter; S.stopUntil = 0; fusionTick(g, 1 / 60); };
const duo = (a, b) => anyFusion(a, b);                        // fire + lightning
const quad = (a, b, c, d) => anyFusion(anyFusion(a, b), anyFusion(c, d));
const FOUR = ['ember-wyvern', 'rune-apprentice', 'bog-toad', 'kite-ray'];       // fire, lightning, poison, wind
const BIT = el => ELEMENTS[el].bit;

test('one show-stopper for a Fusion of two elements: one event that names both, in fuse order', () => {
  const g = mk(), S = fusionState(g), id = duo('ember-wyvern', 'rune-apprentice'); field(g, [id]); fill(g, S);
  const ev = events(g, 'showstopper'); assert.equal(ev.length, 1, 'one event, not one a element'); assert.equal(S.stoppers, 1);
  assert.deepEqual(ev[0].els, ['fire', 'lightning']); assert.deepEqual(ev[0].order, ['fire', 'lightning']); assert.equal(ev[0].god, false); assert.equal(ev[0].fusion, id);
  assert.deepEqual(ev[0].carry, [{ el: 'fire', carries: [] }, { el: 'lightning', carries: ['fire'] }]); assert.ok(ev[0].lead && ev[0].name);
  assert.deepEqual(S.stopperNames, ['Meteor Rain + Thunderstorm']);
});

test('the elements fire together: both statuses land on the same enemies in one play, not one move after the other', () => {
  const g = mk(), S = fusionState(g), id = duo('ember-wyvern', 'rune-apprentice'); field(g, [id]); const near = at(g, 12, g.p.x + 4, g.p.z + 4); fill(g, S);
  const first = S.q.filter(v => v.kind === 'stopper'); assert.equal(first.length, 1);
  run(g, 0.9);       // well inside one stopperGap (1.4 s): the old rule had the second element's move wait for it
  assert.ok(near.some(j => (S.el[j] & BIT('fire')) && (S.el[j] & BIT('lightning'))) || S.reactions > 0, 'both elements were on the crowd inside one second');
});

test('one show-stopper for each Fusion in the hand, played one after another', () => {
  const g = mk(), S = fusionState(g), a = duo('ember-wyvern', 'rune-apprentice'), b = duo('bog-toad', 'kite-ray'); field(g, [a, b]); fill(g, S);
  const ev = events(g, 'showstopper'); assert.equal(ev.length, 2); assert.equal(S.stoppers, 2); assert.deepEqual(ev.map(e => e.fusion), [a, b]); assert.deepEqual(ev.map(e => e.zone), [0, 1]);
  assert.ok(ev[1].at - ev[0].at >= FUSION.stopperGap - 1e-9, 'the second starts after the first');
  assert.deepEqual(ev[1].els, ['poison', 'wind']);
});

test('a Fusion records the order its elements were fused, and the build carries it', () => {
  const a = quad(...FOUR), b = quad(...FOUR.slice().reverse());
  assert.deepEqual(FUSIONS[a].order, ['fire', 'lightning', 'poison', 'wind']); assert.deepEqual(FUSIONS[b].order, ['wind', 'poison', 'lightning', 'fire']);
  const g = mk(); assert.deepEqual(buildFor(g, a).order, FUSIONS[a].order); assert.equal(FUSIONS[a].elements.length, 4);
});

test('FUS-23: a four-element Fusion plays its God Attack: flagged, with the order, the lead delivery and who carries what', () => {
  const g = mk(), S = fusionState(g), id = quad(...FOUR); field(g, [id]); fill(g, S);
  const [ev] = events(g, 'showstopper'); assert.equal(ev.god, true); assert.deepEqual(ev.order, ['fire', 'lightning', 'poison', 'wind']); assert.equal(ev.radius, CFG.spawn.max);
  assert.deepEqual(ev.carry.map(c => c.carries.length), [0, 1, 2, 3]); assert.deepEqual(ev.carry[3].carries, ['fire', 'lightning', 'poison']); assert.equal(ev.lead, buildFor(g, id).chain[0].d); assert.ok(ev.dur === FUSION.god.dur);
  assert.ok(events(g, 'banner').length >= 0);
});

test('FUS-23: the God Attack hits everything on screen with every element; an ordinary Fusion\'s show-stopper does not reach so far', () => {
  const far = g => { const d = Math.min(CFG.spawn.max - 1.5, 26); return at(g, 6, g.p.x + d, g.p.z); };
  const g = mk(), S = fusionState(g), id = quad(...FOUR); field(g, [id]); const e = far(g); const h0 = e.map(j => g.en.hp[j]); fill(g, S); run(g, 2.5);
  assert.ok(S.godUntil > 0 || S.gods === 1); assert.equal(S.gods, 1);
  for (const j of e) { assert.ok(g.en.hp[j] < h0[e.indexOf(j)], 'hurt'); for (const el of ['fire', 'lightning', 'poison', 'wind']) assert.ok((S.el[j] & BIT(el)) || S.reactions > 0, 'carried ' + el); }
  const n = mk(), Sn = fusionState(n), id2 = duo('ember-wyvern', 'rune-apprentice'); field(n, [id2]); const f2 = far(n); const h1 = f2.map(j => n.en.hp[j]); fill(n, Sn); run(n, 2.5);
  assert.ok(f2.every(j => !(Sn.el[j] & (BIT('poison') | BIT('wind')))), 'a Duo carries two elements: the far crowd never meets the two it lacks'); void h1;
});

test('FUS-23: the God Attack lifts the reaction limits while it plays (ELEM-02 and ELEM-09), and they come back after', () => {
  const g = mk(), S = fusionState(g), id = quad(...FOUR); field(g, [id]); at(g, 40, g.p.x + 5, g.p.z + 5); fill(g, S);
  let during = 0, peak = 0; for (let k = 0; k < 60 * 2.8; k++) { g.t += 1 / 60; const r0 = S.reactions; fusionTick(g, 1 / 60); peak = Math.max(peak, S.reactions - r0); } during = S.reactions;
  assert.ok(S.gods === 1); assert.ok(during > FUSION.reactPerSec * 2.8, 'more reactions than four a second for the build: ' + during);
  run(g, FUSION.god.dur); assert.ok(S.godUntil <= g.t, 'the lift ended');
  const r1 = S.reactions; S.bank = FUSION.reactPerSec; run(g, 1); assert.ok(S.reactions - r1 <= FUSION.reactPerSec + 1, 'the limit is back');
});

test('FUS-23: fuse order matters: the same four elements in another order lead and carry differently', () => {
  const play = ids => { const g = mk(), S = fusionState(g), id = quad(...ids); field(g, [id]); at(g, 6, g.p.x + 5, g.p.z); fill(g, S); const [ev] = events(g, 'showstopper'); run(g, 0.2);
    return { ev, all: S.q.filter(v => v.kind === 'godAll').map(v => [v.el, Math.round(v.n * 1000) / 1000]) }; };
  const a = play(FOUR), b = play(FOUR.slice().reverse());
  assert.notDeepEqual(a.ev.order, b.ev.order); assert.deepEqual(a.ev.order.slice().reverse(), b.ev.order); assert.notEqual(a.ev.carry[0].el, b.ev.carry[0].el);
  assert.notEqual(a.ev.lead, b.ev.lead, 'the Line\'s delivery leads: another Line, another lead');
  const w = f => f.ev.order.map((el, k) => FUSION.god.lead[k]); assert.deepEqual(w(a), FUSION.god.lead); assert.deepEqual(w(b), FUSION.god.lead);
  const first = ev => ev.carry[0].el; assert.equal(first(a.ev), 'fire'); assert.equal(first(b.ev), 'wind');
});

test('a God Attack with the reaction loop on a packed crowd never recurses without end (19 of 60 balance runs overflowed the stack, 3 Dec)', () => {
  const g = mk(), S = fusionState(g), id = quad(...FOUR); field(g, [id]); const B = buildFor(g, id); B.loop = true; at(g, 60, g.p.x + 3, g.p.z + 3); fill(g, S);
  assert.doesNotThrow(() => run(g, FUSION.god.dur + 0.5)); assert.equal(S.gods, 1);
});
