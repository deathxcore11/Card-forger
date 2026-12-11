import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { encodeTempo, isTempo, BEAT } from '../src/sim/beat.js';
import { hashHex } from '../src/sim/hash.js';
// the beat clock (owner 29 Nov: "The entire game is the music"; sound thread 29 Nov: rates stay in shots a second, each shot waits for the grid, the band's phase is an input)
const mk = (beat, seed = 7) => { const g = new Game(seed, { duelist: 'kael', mode: 'run', world: 'regions', terrain: 'open', card: true, difficulty: 'easy', offers: false, beat, bpm: 84 }); g.god = true; return g; };
const C = { f: 0.6, r: 0.25, yaw: 0.4 };
function fires(g, secs) { const at = []; let seen = g.evHead; for (let i = 0; i < secs * 60; i++) { g.step(1 / 60, C); for (; seen < g.evHead; seen++) { const k = seen & (g.evCap - 1); if (g.evType[k] === 'fire') at.push(g.t); } } return at; }

test('beat: every summon shot lands on a sixteenth of the beat clock', () => {
  const g = mk(true), at = fires(g, 40), step = 60 / 84 / BEAT.sub; assert.ok(at.length > 20, 'summons fired: ' + at.length);
  for (const t of at) { const x = t / step, off = (x - Math.round(x)) * step; assert.ok(Math.abs(off) <= 1 / 60 + 1e-9, 'shot at ' + t + ' is ' + off + ' s off the grid'); }
});

// Summed over four seeds: since Easy's stage 1 thinned out (2 Dec) one seed alone swings about 7% either way with where the enemies happen to be
// (seeds 7, 1, 2, 3, 4, 5 on Easy: +1.9% in all; on Medium -1.3%), so a single seed judged the world, not the beat.
test('beat: damage does not move with the music: shots in 120 s over four seeds match the free-running rate within 4%', () => {
  let a = 0, b = 0; for (const s of [7, 1, 2, 3]) { a += fires(mk(false, s), 120).length; b += fires(mk(true, s), 120).length; }
  assert.ok(a > 320, 'enough shots to judge: ' + a); assert.ok(Math.abs(b - a) / a < 0.04, 'free ' + a + ' vs on the beat ' + b); console.log('# shots free', a, 'on the beat', b);
});

test('beat: a tempo record re-anchors bpm and phase, is not read as a menu choice, and replays to the same state', () => {
  const code = encodeTempo(113 * 1.0595, 0.25); assert.ok(isTempo(code)); assert.ok(code > 0, 'fits a positive int32');
  const run = () => { const g = mk(true); g.step(5, C); g.step(1 / 60, { ...C, menu: code }); assert.ok(Math.abs(g.beat.bpm - 119.72) < 0.01, 'bpm ' + g.beat.bpm); const ph = g.beat.pos / BEAT.sub; assert.ok(Math.abs((ph - Math.floor(ph)) - 0.25) < 0.04, 'phase ' + ph); g.step(10, C); return hashHex(g); };
  assert.equal(run(), run());
});

test('beat: off by default; the old timing is untouched', () => { const g = new Game(7, { duelist: 'kael', mode: 'run', difficulty: 'easy', offers: false }); g.step(2, C); assert.equal(g.beat, undefined); });
