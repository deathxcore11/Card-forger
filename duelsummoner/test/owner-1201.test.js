// The owner's play on a fold in tablet mode, 1 Dec (touch only, no controller): four faults, each with the input that broke.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { freshSave, loadSave } from '../src/core/save.js';
import { simMeta } from '../src/core/meta.js';
import { duelistOpen } from '../src/core/court.js';
import { DUELISTS, OFFER } from '../src/data/cards.js';
import { KitTouch } from '../src/core/kittouch.js';
import * as FIELD from '../src/sim/field.js';
const openLevel = g => { g.pendingLevels = 1; g.offer = null; FIELD.openLevelOffer(g); };

// 1. No touch stick and no buttons in the run. The kit's own touch layer is the one on screen now; this is the game's half: what the layer reports becomes the action map.
test('touch: the stick, buttons and look drag drive the one action map; a controller press hands over and a touch takes it back', () => {
  const input = { use: false }, looks = [], T = new KitTouch(input, { look: (dx, dy) => looks.push([dx, dy]) });
  assert.equal(input.touch, T.state);
  T.event({ k: 'move', x: 0, y: -1, mag: 1 }); assert.equal(T.state.f, 0, 'outside a run the thumbs do nothing');
  T.setEnabled(true);
  T.event({ k: 'move', x: 0, y: -1, mag: 1 }); assert.equal(T.state.f, 1, 'the stick pushed up the screen is forward'); assert.equal(T.state.r, 0);
  T.event({ k: 'move', x: 0.6, y: 0.2, mag: 0.63 }); assert.ok(T.state.r > 0.5 && T.state.f < 0);
  T.event({ k: 'move', x: 0, y: 0, mag: 0 }); assert.equal(T.state.f, 0); assert.equal(T.state.r, 0);
  for (const [id, key] of [['ollie', 'jump'], ['flip', 'dash'], ['grab', 'slide'], ['revert', 'revert'], ['special', 'special'], ['boost', 'boost']]) { T.event({ k: 'btn', id, down: true }); assert.equal(T.state[key], true, id); T.event({ k: 'btn', id, down: false }); assert.equal(T.state[key], false, id + ' let go'); }
  T.event({ k: 'btn', id: 'action', down: true }); assert.equal(T.state.use, true); assert.equal(input.use, true, 'Action is a press and a hold'); T.event({ k: 'btn', id: 'action', down: false });
  T.event({ k: 'btn', id: 'spinl', down: true }); assert.equal(T.state.spin, -1); T.event({ k: 'btn', id: 'spinr', down: true }); assert.equal(T.state.spin, 0); T.event({ k: 'btn', id: 'spinl', down: false }); assert.equal(T.state.spin, 1); T.event({ k: 'btn', id: 'spinr', down: false });
  T.event({ k: 'look', dx: 12, dy: -3 }); assert.deepEqual(looks, [[12, -3]]);
  T.poll({ move: { x: 0, y: -0.8, mag: 0.8 }, down: { ollie: 1 } }); assert.ok(T.state.f > 0.7 && T.state.jump, 'the live state is read each frame');
  T.poll({ move: { x: 0, y: 0, mag: 0 }, down: {} }); assert.ok(!T.held(), 'a release the page never heard still lets go');
  T.lastTouch = -1e9; assert.equal(T.padUsed(), true, 'a controller press with no thumb down: the pad is in hand'); assert.equal(T.padMode, true); assert.equal(T.padUsed(), false);
  T.event({ k: 'btn', id: 'ollie', down: true }); assert.equal(T.padMode, false, 'the next touch takes it back'); assert.equal(T.padUsed(), false, 'a pad press under a held thumb changes nothing'); assert.equal(T.state.jump, true);
  T.setEnabled(false); assert.ok(!T.held(), 'leaving the run lets every button go');
});
test('touch: the Boost button reaches the sim as its own boost input, and the three touch rows of Options are kept in the settings', async () => {
  const { quantise, decode } = await import('../src/sim/input.js'); const { OPT_ROWS, applyOpt, optFromSettings } = await import('../src/ui/dsui-map.js');
  globalThis.window = globalThis.window || { addEventListener() {} }; const { Input } = await import('../src/core/input.js');
  const I = Object.create(Input.prototype); I.keys = {}; I.yaw = 0; I.touch = { boost: true }; const c = decode(quantise(I.command())); assert.ok(c.dash && c.kb, 'Boost is the dash with the boost mark');
  I.touch = { dash: true }; const c2 = decode(quantise(I.command())); assert.ok(c2.dash && !c2.kb, 'Flip is not a boost'); I.touch = { spin: -1 }; assert.equal(decode(quantise(I.command())).spin, -1);
  const s = {}; for (const k of ['tHand', 'tSize', 'tStick']) assert.ok(OPT_ROWS[k], k + ' is a row the game keeps');
  assert.deepEqual([optFromSettings(s).tHand, optFromSettings(s).tSize, optFromSettings(s).tStick], [0, 1, 0]);
  assert.ok(applyOpt(s, 'tHand=1') && applyOpt(s, 'tSize=2') && applyOpt(s, 'tStick=1')); assert.deepEqual([optFromSettings(s).tHand, optFromSettings(s).tSize, optFromSettings(s).tStick], [1, 2, 1]);
});

const newRun = (seed, duelist) => new Game(seed, { duelist: duelist || 'wend', mode: 'run', difficulty: 'easy', meta: simMeta(freshSave().meta), roster: true, itemArt: true });
// Sleeve slots full (owner, 9 Dec): a level-up deals only the Sleeves held, to level them; a new Sleeve only while a slot is free. Until 9 Dec the 1 Dec
// fix topped a full field up to three with swap cards, and a Sleeve swap card dealt a new Sleeve into a full slot: these two tests failed on that code.
// What is still short of three is Coin Purses (owner's tap, 9 Dec), but only in a hand with fewer than two real cards (owner's tap, 11 Dec: "Only when
// little is left"): two real cards stay a hand of two, and the two-in-three upgrade rule never shortens a hand below two.
const sleeveNewWhenFull = g => !g.field.spells.some(s => !s) && g.offer.cards.some(c => c.kind === 'spell' && c.isNew);
test('a new save (one Monster Zone, one Sleeve slot): once the slot is full a level-up never deals a new Sleeve, the held one still levels, every hand holds two real cards or is topped up to three with Coin Purses', () => {
  const g = newRun(5); let heldUp = 0, purses = 0, twos = 0;
  assert.equal(g.field.monsters.length, 1); assert.equal(g.field.spells.length, 1);
  for (let i = 0; i < 40; i++) {
    openLevel(g); assert.ok(g.offer, 'level-up ' + (i + 1) + ' opened no offer');
    const c = g.offer.cards, real = c.filter(x => x.kind !== 'coins').length; assert.ok(c.length === OFFER.size || (c.length === 2 && real === 2), 'level-up ' + (i + 1) + ' deals ' + c.length + ' cards (' + c.map(x => x.id).join(', ') + ')');
    if (c.some(x => x.kind === 'coins')) assert.ok(real < 2, 'a Coin Purse only in a hand with fewer than two real cards (' + c.map(x => x.id).join(', ') + ')'); if (c.length === 2) twos++;
    if (c.some(x => x.kind === 'coins')) { purses++; assert.ok(c.every((x, k) => x.kind !== 'coins' || c.slice(k).every(y => y.kind === 'coins')), 'Coin Purses come last'); }
    assert.equal(new Set(c.map(x => x.id)).size, c.length, 'no card twice in one hand');
    assert.ok(!sleeveNewWhenFull(g), 'level-up ' + (i + 1) + ': a new Sleeve with every slot full (' + c.map(x => x.id).join(', ') + ')');
    assert.ok(!c.some(x => x.kind === 'spell' && x.swapFor), 'no Sleeve swap card');
    const held = g.field.spells[0]; if (held && c.some(x => x.id === held.id && !x.isNew)) heldUp++;
    { const sw = c.findIndex(x => x.swapFor); g.choose(i % 4 === 3 && sw >= 0 ? sw : 0); }
    assert.equal(g.field.monsters[0].id, DUELISTS.wend.start, 'the main summon is never swapped out');
  }
  assert.ok(heldUp >= 10, 'the held Sleeve is offered to level up (' + heldUp + ' of 40)'); assert.ok(twos >= 5, 'two real cards stay a hand of two (' + twos + ' of 40)'); assert.ok(purses >= 10, 'Coin Purses fill the hands with one real card left (' + purses + ' of 40)');
});
test('Sleeves: with a free slot new ones are plain cards; with every slot full only the held ones come; a full Monster Zone row still gets summon swap cards', () => {
  const g = newRun(9); openLevel(g); assert.ok(!g.offer.cards.some(c => c.swapFor), 'a free Sleeve slot: plain new cards');
  assert.ok(g.offer.cards.some(c => c.kind === 'spell' && c.isNew), 'a free slot deals new Sleeves');
  g.choose(g.offer.cards.findIndex(c => c.kind === 'spell')); const held = g.field.spells[0].id;
  for (let i = 0; i < 12; i++) { openLevel(g); assert.ok(!sleeveNewWhenFull(g), 'slot full: no new Sleeve'); for (const c of g.offer.cards) if (c.kind === 'spell') assert.equal(c.id, held); g.choose(0); }
  const m = freshSave().meta; m.systems = (m.systems || []).concat(['mz2']); const h = new Game(9, { duelist: 'wend', mode: 'run', difficulty: 'easy', meta: simMeta(m), roster: true, itemArt: true });
  let sw = -1; for (let i = 0; i < 20 && sw < 0; i++) { openLevel(h); if (h.field.monsters.every(Boolean)) sw = h.offer.cards.findIndex(c => c.kind === 'monster' && c.swapFor); if (sw < 0) h.choose(Math.max(0, h.offer.cards.findIndex(c => c.kind === 'monster' && c.isNew))); }
  assert.ok(sw >= 0, 'two summons on two zones: a summon swap card tops the hand up'); const c = h.offer.cards[sw], out = c.swapFor; h.choose(sw);
  assert.ok(h.field.monsters.some(x => x && x.id === c.id) && !h.field.monsters.some(x => x && x.id === out), 'the new summon takes the zone of the one it names');
  assert.equal(h.field.monsters[0].id, DUELISTS.wend.start, 'never the main summon');
});

test('starting duelists: only Wend and Senna are free on a new save; Kael is locked, and a save from before loses only Kael', () => {
  const s = freshSave(); assert.deepEqual(s.meta.duelists, ['wend', 'senna']);
  assert.ok(duelistOpen(s.meta, 'wend') && duelistOpen(s.meta, 'senna')); for (const d of ['kael', 'mira', 'vesh', 'oren']) assert.ok(!duelistOpen(s.meta, d), d + ' is locked on a new save');
  const before = { v: 4, starChips: 310, runs: 6, records: { kael: { bestTime: 500, mostKills: 90, highestLevel: 12, runs: 6, bossKills: 1 } }, settings: {},
    meta: Object.assign(freshSave().meta, { duelists: ['kael', 'mira'], questsDone: ['duelist-mira'], outfits: ['kael-ash'], deck: { might: 2 }, systems: ['bestiary', 'mz2'], shelf: 2, buys: 3, mastery: { kael: { runs: 6, kills: 400 } }, starters: undefined }) };
  const l = loadSave({ save: { load: () => JSON.parse(JSON.stringify(before)), write: () => true } });
  assert.ok(!duelistOpen(l.meta, 'kael'), 'Kael was only the default: he is locked now'); assert.ok(duelistOpen(l.meta, 'mira'), 'a duelist a feat awarded stays');
  assert.deepEqual(l.meta.outfits, ['kael-ash']); assert.deepEqual(l.meta.deck, { might: 2 }); assert.deepEqual(l.meta.systems, ['bestiary', 'mz2']); assert.equal(l.starChips, 310); assert.equal(l.records.kael.runs, 6); assert.equal(l.meta.mastery.kael.runs, 6);
  const again = loadSave({ save: { load: () => JSON.parse(JSON.stringify(l)), write: () => true } }); assert.deepEqual(again.meta.duelists, l.meta.duelists, 'the change is made once');
});
