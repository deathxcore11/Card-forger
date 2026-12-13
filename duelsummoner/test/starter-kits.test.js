// Wend's and Senna's kits (DUEL-15, DUEL-35; Randall's tap "Yes, as drafted" 13 Dec 9:31 AM ET). Before 13 Dec both starters had no card, trait or passive at all.
// Unit tests on the ride's bank; nothing here was seen in a real match.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { flowOf, rideBank, gapTrick, newCombo, makeRide } from '../src/sim/ride.js';
import { kitHaste, KIT_TEXT, STARTER_KIT } from '../src/sim/starterkits.js';
import { DUELISTS } from '../src/data/cards.js';
import '../src/data/duelists.js';

const mk = duelist => { const g = new Game(4711, { mode: 'run', duelist, offers: false, terrain: 'open', difficulty: 'easy' }); g.god = true; g.spawnAcc = -1e9; g.p.ride = g.p.ride || makeRide(); g.p.ride.on = true; return g; };
// bank a combo of one 1,000-point trick (with or without a grind in it) from an empty Flow meter, and return the Flow it added
function bankOne(g, grind) { const F = flowOf(g), r = g.p.ride; F.step = 1; F.xp = 0; r.combo = Object.assign(newCombo(), { pts: 1000, n: 1, names: { Kickflip: 1 }, list: ['Kickflip'], gr: grind ? 1 : 0 }); rideBank(g); return F.xp; }

test('Wend, Arrives Late: a clean landing that ends a grind or manual gives 25% more Flow, a plain one the same as anyone', () => {
  const base = bankOne(mk('kael'), true), plain = bankOne(mk('wend'), false), line = bankOne(mk('wend'), true);
  assert.ok(base > 0); assert.equal(plain, base, 'no grind or manual: no bonus');
  assert.ok(Math.abs(line - base * 1.25) < 1e-6, 'a grind in the combo: +25% (' + line + ' vs ' + base + ')');
  const g = mk('wend'), F = flowOf(g), r = g.p.ride; F.step = 1; F.xp = 0; r.combo = Object.assign(newCombo(), { pts: 1000, n: 1, names: { Manual: 1 }, list: ['Manual'] }); rideBank(g);
  assert.ok(Math.abs(F.xp - base * 1.25) < 1e-6, 'a manual counts too');
});

test('Wend, The One Who Arrives: summons attack 10% faster for 3 s after a clean landing; nobody else gets it', () => {
  const g = mk('wend'); assert.equal(kitHaste(g), 0); bankOne(g, false); assert.equal(kitHaste(g), STARTER_KIT.haste);
  g.t += 2.9; assert.equal(kitHaste(g), 0.1); g.t += 0.2; assert.equal(kitHaste(g), 0, 'gone after 3 s');
  const k = mk('kael'); bankOne(k, true); assert.equal(kitHaste(k), 0);
});

test('Senna, Gone Ahead + First Light: the first trick of a combo gives 25% more Flow, and summons attack 10% faster for 3 s from the combo start', () => {
  const run = d => { const g = mk(d), F = flowOf(g), r = g.p.ride; F.step = 1; F.xp = 0; r.combo = newCombo(); gapTrick(g, r, 'Gap A'); const h = kitHaste(g); g.t += 1; gapTrick(g, r, 'Gap B'); const c = r.combo, first = 300 / c.pts; rideBank(g); return { xp: F.xp, h, first }; };
  const k = run('kael'), s = run('senna');
  assert.equal(k.h, 0); assert.equal(s.h, 0.1, 'First Light starts with the first trick');
  assert.ok(Math.abs(s.xp - k.xp * (1 + 0.25 * s.first)) < 1e-6, 'the first trick\'s share of the bank gets +25% (' + s.xp + ' vs ' + k.xp + ')');
});

test('both starters show their card, trait and passive (equal numbers)', () => {
  assert.equal(DUELISTS.wend.rideStyle.name, 'Blank Card'); assert.equal(DUELISTS.senna.rideStyle.name, 'Folded Card');
  for (const id of ['wend', 'senna']) { assert.equal(DUELISTS[id].rideStyle.text, KIT_TEXT[id].trait); assert.equal(DUELISTS[id].passive, KIT_TEXT[id].passive); assert.ok(/25% more Flow/.test(KIT_TEXT[id].trait) && /3 s.*10% faster/.test(KIT_TEXT[id].passive)); }
});
