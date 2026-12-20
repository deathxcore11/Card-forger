// The map 1 boss fights' music remake (owner's approval 19 Dec 9:44 PM ET; layer plan Library sound-1127/boss-ps2-1220/BOSS-MUSIC-GUIDE.md):
// five stems (A dread, B drive, C motif, D fury, E climax), the fight's moments, the sky arena's own sets and the fall sting.
import { test } from 'node:test';
import assert from 'node:assert';
import { plan, contextFor, sting, SEMI } from '../src/view/music-context.js';
import { BOSS_MUSIC, ARENA_MUSIC } from '../src/data/boss-music.js';
const gain = (P, s) => (P.files.find(f => f.file.endsWith('_' + s)) || {}).gain;

test('every remade fight is 32 bars with 64 chords and its own intro and fall', () => {
  for (const [k, B] of Object.entries(BOSS_MUSIC)) { assert.equal(B.bars, 32, k); assert.equal(B.chords.length, 64, k); assert.ok(B.intro && B.fall, k); }
  for (const t of ['morning', 'evening', 'night']) assert.ok(BOSS_MUSIC[contextFor('desert', t).boss.prefix], t + ' boss set is remade');
  for (const v of Object.values(ARENA_MUSIC)) assert.ok(BOSS_MUSIC[v], v);
});
test('watch, fight, phase two, last stand', () => {
  const ctx = contextFor('desert', 'morning');
  const W = plan({ scene: 'gate', ctx, bossEngaged: false }); assert.deepEqual(['A', 'B', 'C', 'D', 'E'].map(s => gain(W, s)), [1, 0, 0.8, 0, 0]);
  const F = plan({ scene: 'gate', ctx }); assert.deepEqual(['A', 'B', 'C', 'D', 'E'].map(s => gain(F, s)), [1, 1, 1, 0, 0]); assert.equal(F.rate, 1);
  const T = plan({ scene: 'gate', ctx, bossPhase2: true, bossHp: 0.45 }); assert.equal(gain(T, 'D'), 1); assert.equal(T.rate, SEMI);
  const L = plan({ scene: 'gate', ctx, bossPhase2: true, bossHp: 0.2, gear: 5 }); assert.equal(gain(L, 'E'), 1); assert.equal(L.rate, SEMI, 'never more than one step');
  assert.equal(F.key.chords.length, 64); assert.equal(F.key.root, BOSS_MUSIC.MB03_morning_.root); assert.equal(F.bpm, 102);
});
test('a hush drops drive, tune and fury at once and leaves the bed; danger drops the tune and closes a low-pass', () => {
  const ctx = contextFor('desert', 'night'), H = plan({ scene: 'gate', ctx, bossPhase2: true, bossHush: true });
  assert.deepEqual(['A', 'B', 'C', 'D'].map(s => gain(H, s)), [1, 0, 0, 0]); assert.ok(H.files.filter(f => /_[BCD]$/.test(f.file)).every(f => f.now));
  assert.ok(!plan({ scene: 'gate', ctx }).files.some(f => f.now), 'no snap outside a hush');
  const D = plan({ scene: 'gate', ctx, riderDanger: true }); assert.equal(gain(D, 'C'), 0); assert.equal(gain(D, 'B'), 1); assert.equal(D.lowpass, 900);
  assert.equal(plan({ scene: 'gate', ctx }).lowpass, 0);
});
test('the sky arena plays its boss\'s own set; the fall sting lands on the beat and takes the band out', () => {
  const ctx = contextFor('desert', 'night'), A = plan({ scene: 'arena', ctx, arenaBoss: 'arbiter' });
  assert.equal(A.set, 'boss:MA03_arbiter_'); assert.equal(A.bpm, 108); assert.ok(A.files.some(f => f.file === 'MA03_arbiter_D'));
  const S = sting('bossFall', ctx, 'MA03_arbiter_'); assert.equal(S.file, 'MAK03_arbiter'); assert.equal(S.musicOut, 1);
  assert.equal(sting('bossFall', contextFor('desert', 'evening')).file, 'MK03_evening');
  assert.equal(sting('bossFall', { boss: { prefix: 'MB09_x_' } }), null, 'no fall sting for a set without one');
});
test('a boss set from before the remake plays as it did', () => {
  const ctx = { ...contextFor('desert', 'morning'), boss: { prefix: 'MB09_x_', bpm: 99 } }, P = plan({ scene: 'gate', ctx });
  assert.deepEqual(P.files.map(f => f.file), ['MB09_x_A', 'MB09_x_B', 'MB09_x_C', 'MB09_x_E']); assert.equal(P.bpm, 99);
});
test('the Fifth Seat: a keeper with its own set plays it; without one the seat keeps its duel music by seals', () => {
  const ctx = contextFor('desert', 'night');
  for (const k of ['bellwether', 'blacksun', 'gravedigger', 'arbiter']) assert.ok(plan({ scene: 'arena', ctx, arenaBoss: k, seals: 1 }).set.startsWith('boss:MA03_'), k);
  assert.equal(plan({ scene: 'arena', ctx, seals: 2 }).set, 'arena');
});
