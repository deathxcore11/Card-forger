// The kits on screen (src/view/kitfx.js, Randall's tap 14 Dec 9:30 AM ET "Yes, build all ten as shown"): every sim 'kit' event name draws, the passives draw from the sim's
// own state, and the view never writes the sim (a run with no beat keeps no beat; no Game field changes). Headless, with the effect pieces recorded instead of drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { spawnEnemy } from '../src/sim/enemies.js';
import { kitLeave } from '../src/sim/kits.js';
import { KitFx } from '../src/view/kitfx.js';

const rec = () => { const calls = []; const P = new Proxy({}, { get: (o, k) => (...a) => { calls.push(k); } }); return { calls, P }; };
const run = duelist => new Game(4711, { mode: 'run', duelist, offers: false, terrain: 'open', difficulty: 'easy', flow: 'v2' });

test('every kit event the sim sends draws something', () => {
  for (const name of ['wildcard', 'tablet', 'riddle', 'riddled', 'bolt', 'soul', 'shade', 'save']) {
    const g = run('nemesh'), F = rec(), J = rec(), K = new KitFx(F.P, J.P); g.step(1 / 60, {});
    K.event(g, g.p.x + 5, g.p.z, 1, name); assert.ok(F.calls.length + J.calls.length > 0, name); assert.equal(K.drawn[name], 1, name);
  }
});
test('nothing flashes or bursts at the rider (Hero lane): kit events at the rider use rings, cards, words and low sparks only', () => {
  for (const name of ['wildcard', 'tablet', 'save']) { const g = run('pell'), F = rec(), J = rec(), K = new KitFx(F.P, J.P); g.step(1 / 60, {}); K.event(g, g.p.x, g.p.z, 2, name);
    assert.ok(!J.calls.includes('flash') && !F.calls.includes('flash'), name + ' flashes'); assert.ok(!F.calls.includes('burst') || name === 'tablet', name + ' bursts at the rider'); }
});
test('Corvin: a soul flies to the rider and lands; a shade smokes while it fights', () => {
  const g = run('corvin'), F = rec(), K = new KitFx(F.P, rec().P); g.step(1 / 60, {});
  K.event(g, g.p.x + 12, g.p.z, 1, 'soul'); assert.equal(K.souls.length, 1);
  for (let i = 0; i < 120 && K.souls.length; i++) K.frame(g, 1 / 60); assert.equal(K.souls.length, 0, 'the soul reached the rider');
  const m = g.field.monsters.find(Boolean); kitLeave(g, m); F.calls.length = 0; for (let i = 0; i < 12; i++) K.frame(g, 1 / 60); assert.ok(F.calls.includes('spark'), 'the shade smokes');
});
test('the view never writes the sim', () => {
  for (const d of ['wend', 'nemesh', 'thrum', 'juno', 'vesh', 'corvin', 'brann', 'straw']) {
    const g = run(d); for (let i = 0; i < 30; i++) g.step(1 / 60, {}); spawnEnemy(g, 'husk');
    const hadBeat = !!g.beat, keys = Object.keys(g).sort().join(), K = new KitFx(rec().P, rec().P);
    for (let i = 0; i < 60; i++) K.frame(g, 1 / 60); K.banked(g); K.slam(g, g.p.x, g.p.z, 6);
    assert.equal(!!g.beat, hadBeat, d + ' beat'); assert.equal(Object.keys(g).sort().join(), keys, d + ' fields');
  }
});
