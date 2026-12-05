// The straight drop's words and codes (src/core/bench.js): the pure part, with the game's own tables.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSetup, cleanSetup, encodeSetup, decodeSetup, parseHand, parseSpawn, dataTables, benchAsked, unlockAllMeta } from '../src/core/bench.js';
import { makeGate } from '../src/core/devgate.js';
import { freshSave, loadSave, writeSave } from '../src/core/save.js';
import { simMeta, zonesOf } from '../src/core/meta.js';
import { LEVELS } from '../src/data/cards.js';

const T = dataTables(), words = (search, hash) => makeGate({ search, hash }).devParam;
const clean = (search, hash) => { const w = []; return { S: cleanSetup(parseSetup(words(search, hash)), T, t => w.push(t)), w }; };

test('a setup goes through its DS1 code and comes back the same', () => {
  const S = { v: 1, rider: 'wend', board: 'wend-2', map: 'desert', at: 'desert-vendor-18', time: 'evening', diff: 'hard', hand: [{ name: 'ember-wyvern', level: 5 }, { fuse: ['cinder-hatchling', 'rune-apprentice'], level: 3 }],
    items: ['lucky-coin'], boons: ['might'], spells: [{ id: 'tome-tempo', level: 2 }], spawn: [{ kind: 'enemy', id: 'husk', n: 6 }], rules: { god: true, specialInf: true, clockFreeze: true, slow: 0.5 }, seed: 77 };
  const code = encodeSetup(S); assert.match(code, /^DS1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeSetup(code), S); assert.deepEqual(decodeSetup(code.slice(4)), S); assert.deepEqual(decodeSetup(JSON.stringify(S)), S);
  assert.equal(decodeSetup('DS1.not json at all'), null); assert.equal(decodeSetup(''), null);
  const { S: C, w } = clean('?setup=' + code); assert.deepEqual(w, []);
  assert.equal(C.at, 'desert-vendor-18'); assert.equal(C.rider, 'wend'); assert.equal(C.time, 'evening'); assert.equal(C.diff, 'hard'); assert.equal(C.seed, 77);
  assert.deepEqual(C.hand, S.hand); assert.deepEqual(C.rules, S.rules); assert.deepEqual(C.spawn, S.spawn); assert.deepEqual(C.spells, S.spells);
  assert.deepEqual(cleanSetup(decodeSetup(encodeSetup(C)), T).hand, C.hand);
});

test('a separate word wins over the same field of the setup word', () => {
  const code = encodeSetup({ at: 'desert-vendor-18', diff: 'hard', hand: [{ name: 'ember-wyvern', level: 5 }], rules: { god: true } });
  const { S } = clean('?setup=' + code + '&at=desert-chest-01&diff=easy&hand=sigil-familiar@2&slow=0.5');
  assert.equal(S.at, 'desert-chest-01'); assert.equal(S.diff, 'easy'); assert.deepEqual(S.hand, [{ name: 'sigil-familiar', level: 2 }]); assert.equal(S.rules.god, true); assert.equal(S.rules.slow, 0.5);
  assert.equal(clean('?setup=' + code + '&test=test-park').S.at, undefined); assert.equal(clean('?setup=' + code + '&test=test-park').S.test, 'test-park');
});

test('a hand: plain summons, and a Fusion whose plus came as a plus, a space or %2B', () => {
  assert.deepEqual(parseHand('ember-wyvern@5,rune-apprentice'), [{ name: 'ember-wyvern', level: 5 }, { name: 'rune-apprentice', level: 1 }]);
  const want = [{ fuse: ['ember-wyvern', 'cinder-hatchling'], level: 4 }];
  for (const s of ['ember-wyvern+cinder-hatchling@4', 'ember-wyvern cinder-hatchling@4', 'ember-wyvern%2Bcinder-hatchling@4', 'ember-wyvern%2bcinder-hatchling@4', ' ember-wyvern + cinder-hatchling @4']) assert.deepEqual(parseHand(s), want, s);
  for (const q of ['?hand=ember-wyvern+cinder-hatchling@4', '?hand=ember-wyvern%2Bcinder-hatchling@4', '?hand=ember-wyvern%20cinder-hatchling@4', '?hand=ember-wyvern%252Bcinder-hatchling@4']) assert.deepEqual(clean(q).S.hand, want, q);
  assert.deepEqual(clean('', '#hand=ember-wyvern+cinder-hatchling@4').S.hand, want);
});

test('unknown ids are skipped and said; levels are held inside the caps; a hand holds four', () => {
  const { S, w } = clean('?go=1&at=nowhere-9&rider=nobody&hand=ember-wyvern@99,not-a-summon@3,cinder-hatchling@0,rune-apprentice@-4,sigil-familiar@2,ember-wyvern@1&items=lucky-coin,no-item&boons=might,no-boon&spells=tome-tempo@120,no-spell&spawn=enemy:husk*6,enemy:nope*2,boss:warden,boss:nope,arena:desert-2,mega:desert,enemy:husk*100000&time=noon&diff=brutal&slow=0.01&profile=odd');
  assert.equal(S.at, undefined); assert.equal(S.rider, undefined); assert.equal(S.time, undefined); assert.equal(S.diff, undefined); assert.equal(S.profile, 'test'); assert.equal(S.go, true);
  assert.deepEqual(S.hand, [{ name: 'ember-wyvern', level: LEVELS.monsterMax }, { name: 'cinder-hatchling', level: 1 }, { name: 'rune-apprentice', level: 1 }, { name: 'sigil-familiar', level: 2 }]);
  assert.deepEqual(S.items, ['lucky-coin']); assert.deepEqual(S.boons, ['might']); assert.deepEqual(S.spells, [{ id: 'tome-tempo', level: LEVELS.spellMax }]);
  assert.deepEqual(S.spawn, [{ kind: 'enemy', id: 'husk', n: 6 }, { kind: 'boss', id: 'warden', n: 1 }, { kind: 'enemy', id: 'husk', n: 200 }]); assert.equal(S.rules.slow, 0.25);
  for (const k of ['nowhere-9', 'nobody', 'not-a-summon', 'no-item', 'no-boon', 'no-spell', 'nope', 'arena:desert-2', 'mega:desert', 'noon', 'brutal', 'odd', 'holds 4']) assert.ok(w.some(t => t.includes(k)), 'a warning names ' + k);
  assert.deepEqual(parseSpawn('enemy:husk*6, boss:idols'), [{ kind: 'enemy', id: 'husk', n: 6 }, { kind: 'boss', id: 'idols', n: 1 }]);
  const named = clean('?hand=twinflare-tyrant@12').S.hand; assert.deepEqual(named, [{ name: 'twinflare-tyrant', level: LEVELS.fusedMax }]);
});

test('the bench is asked for only by its own words, and never in a player build', () => {
  assert.equal(benchAsked(words('?gym=1&debug=1&test=test-park')), false); assert.equal(benchAsked(words('?go=1')), true); assert.equal(benchAsked(words('', '#at=desert-vendor-18')), true);
  assert.equal(benchAsked(makeGate({ search: '?go=1&at=desert-vendor-18&god=1', player: true }).devParam), false);
  assert.equal(clean('?debug=1').S.go, false); assert.equal(clean('?profile=player&go=1').S.profile, 'player');
});

test('the tables are the game\'s own, and every place of the desert plan is in them', () => {
  assert.ok(T.places.includes('desert-vendor-18')); assert.ok(T.places.length > 40); assert.ok(T.enemies.includes('husk')); assert.deepEqual(T.arena, []); assert.deepEqual(T.mega, []);
  assert.ok(T.bosses.includes('warden') && T.bosses.includes('idols') && T.bosses.includes('herald')); assert.ok(T.riders.includes('wend')); assert.ok(T.summons.length > 300);
});

test('unlock all keeps the save in the game\'s own format: it loads back, opens every zone and changes no paid rank', () => {
  const s = freshSave(); unlockAllMeta(s.meta); let disk = null; const host = { save: { load: () => disk, write: o => { disk = JSON.parse(JSON.stringify(o)); return true; } } };
  assert.equal(writeSave(host, s), true); const back = loadSave(host);
  assert.equal(back.v, s.v); assert.equal(zonesOf(back.meta, 'monster'), 4); assert.equal(zonesOf(back.meta, 'spell'), 4); assert.deepEqual(back.meta.deck, {}); assert.deepEqual(simMeta(back.meta).mods, {});
  assert.ok(back.meta.duelists.includes('kael')); assert.deepEqual(back.meta.diffUnlock.ruins, ['medium', 'hard']); assert.equal(back.starChips, 0);
  unlockAllMeta(back.meta); assert.equal(back.meta.systems.length, new Set(back.meta.systems).size);
});
