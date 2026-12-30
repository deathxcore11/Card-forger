// Offline regression coverage for Play editor, import and Merchant actions. Exercise
// the app's real handlers with delayed replies, then render their state through the UI.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {collectionMarkup, craftPlan, deckBuilderMarkup, decksMarkup, shopMarkup} from './play-econ-ui.js';
import {copyCap, legalFormats, ownedByName} from './play-econ-rules.js';
import {mainLandFirst} from './land-styles.js';

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
function section(start, end) {
  const a = app.indexOf(start), b = app.indexOf(end, a + start.length);
  assert(a >= 0 && b > a, 'Cannot find action block starting with ' + start);
  return app.slice(a, b);
}
const actions = [
  section('function invalidatePlayForm(', 'const preconUi='),
  section('const billRarity=', '\n'),
  section('const craftIdOf=', '// Drag a card from the pool'),
  section('A.playFinderCraftAll=', 'C.playFinderSort='),
  section('function landRows(', '// Mixed land styles'),
  section('I.playEconDeckName=', 'A.playEconToApp='),
  section('A.playEconSaveEdit=', "document.addEventListener('submit'"),
].join('\n');

function pending() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return {promise, resolve, reject};
}
const copy = value => JSON.parse(JSON.stringify(value));
const response = (data, status = 200) => ({ok: status === 200, status, json: async () => data});
const card = (name, rarity = 'common') => ({name, rarity, id: 'p-' + name, oracle_id: 'o-' + name, legalities: {standard: 'legal'}});
const draft = () => ({id: null, name: 'Blue', format: 'Standard', dirty: true,
  cards: [{name: 'Fog', qty: 2, id: 'fog-print'}, {name: 'Mist', qty: 1}],
  side: [{name: 'Leaf', qty: 1, board: 'side', set: 'abc', number: '9'}]});

function harness() {
  const state = {wallet: {coins: 100, seal_c: 9, seal_u: 2, seal_r: 2, seal_m: 0}, cards: [], decks: [], packs: []};
  const saves = [], stamps = [], notices = [], timers = [];
  const facts = new Map(['Fog', 'Mist'].map(name => [name, card(name)]));
  const playEcon = {
    snapshot: () => ({state}),
    saveDeck: async deck => { saves.push(copy(deck)); return {id: deck.id || 'saved-deck'}; },
    craft: async id => { stamps.push(id); },
  };
  const ctx = {
    A: {}, C: {}, I: {}, econUi: {edit: draft()}, finderUi: {}, playEcon, finderFacts: facts, econFacts: {card: () => null},
    craftRarity: {id: name => facts.get(name)?.id, rarity: name => facts.get(name)?.rarity},
    legalFormats, ownedByName, copyCap, craftPlan, mainLandFirst,
    FormData: class { constructor(form) { this.form = form; } get(key) { return this.form[key]; } },
    fetch: async () => { throw Error('Unexpected lookup'); },
    Date: {now: () => ctx.now}, now: 1000,
    setTimeout(fn, ms) {
      if (ms === 150) { queueMicrotask(fn); return 0; } // Between 75-name batches.
      timers.push({fn, ms}); return timers.length;
    },
    clearTimeout(id) { if (timers[id - 1]) timers[id - 1].cancelled = true; },
    notices, stamps, saves, timers, state, paints: 0,
    toast: text => notices.push(text), haptic() {}, refreshPlayMenu() { ctx.paints++; }, refreshSheet() {},
    render: fn => fn(playEcon.snapshot(), ctx.econUi),
  };
  runInNewContext(actions, ctx, {filename: 'app.js (Play actions)'});
  return ctx;
}

// An input event should remove only stale content and reset its submit button
// in place. Replacing the form would destroy the user's typing position.
function change(ctx, handler, value, stale, label) {
  const button = {disabled: true, textContent: 'Waiting…'}, removed = [];
  const form = {
    parentElement: {querySelectorAll: selector => selector.split(',').map(s => ({remove: () => removed.push(s.trim())}))},
    querySelector: selector => selector === 'button' ? button : null,
  };
  const before = ctx.paints;
  ctx.I[handler]({form, value});
  assert.deepEqual(removed.sort(), stale.sort());
  assert.deepEqual(button, {disabled: false, textContent: label});
  assert.equal(ctx.paints, before, 'editing should leave the active input in place');
}
const editList = (ctx, value) => change(ctx, 'playEconImportText', value, ['.pe-shortfall', '[data-import-error]'], 'Check the list');
const editSearch = (ctx, value) => change(ctx, 'playEconFindText', value, ['.pe-press-result', '.pe-press-empty'], 'Find');

// A save captures its own draft. Typing, changing format or editing rows while
// the network is busy must preserve the edits and still attach the first id.
{
  const ctx = harness(), {A, I, C, econUi, playEcon, saves, notices} = ctx;
  const first = pending(), save = playEcon.saveDeck;
  playEcon.saveDeck = async deck => { await save(deck); return first.promise; };
  const saving = A.playEconSaveEdit();
  assert.match(ctx.render(deckBuilderMarkup), /data-act="playEconSaveEdit"[^>]*disabled[^>]*>Saving…/);
  await A.playEconSaveEdit();
  assert.equal(saves.length, 1, 'double tap submits once');
  I.playEconDeckName({value: 'Green'});
  C.playEconDeckFormat({value: 'Modern'});
  econUi.edit.cards[0].qty++;
  assert.deepEqual(saves[0].cards, [...draft().cards, ...draft().side]);
  first.resolve({id: 'first-save'});
  await saving;
  assert.equal(econUi.edit.busy, false);
  assert.equal(econUi.edit.dirty, true);
  assert.match(notices.at(-1), /latest edits/i);
  playEcon.saveDeck = save;
  await A.playEconSaveEdit();
  assert.deepEqual(saves[1], {id: 'first-save', name: 'Green', format: 'Modern', cards: [...econUi.edit.cards, ...econUi.edit.side]});
  assert.equal(econUi.edit.dirty, false);
  assert.match(ctx.render(deckBuilderMarkup), /data-act="playEconSaveEdit"[^>]*>Save</);
}
{
  const ctx = harness(), {A, playEcon, econUi} = ctx;
  const first = pending();
  playEcon.saveDeck = () => first.promise;
  const saving = A.playEconSaveEdit();
  econUi.edit = draft();
  first.resolve({id: 'previous-deck'});
  await saving;
  assert.deepEqual(econUi.edit, draft(), 'a late save cannot change the next editor');
  assert.deepEqual(ctx.notices, []);
  playEcon.saveDeck = async () => { throw Error('Offline'); };
  await A.playEconSaveEdit();
  assert.equal(econUi.edit.dirty, true);
  assert.equal(econUi.edit.busy, false);
  assert.deepEqual(ctx.notices, []);
}
for (const mutate of [e => e.cards[0].qty++, e => e.side.pop(), e => { e.lands = {Island: 'chosen-print'}; }]) {
  const ctx = harness(), reply = pending();
  ctx.playEcon.saveDeck = () => reply.promise;
  const saving = ctx.A.playEconSaveEdit();
  mutate(ctx.econUi.edit);
  reply.resolve({id: 'saved-blue'});
  await saving;
  assert.equal(ctx.econUi.edit.dirty, true, 'a non-title edit made during save must remain dirty');
  assert.equal(ctx.econUi.edit.id, 'saved-blue');
}

// A checked list is only valid for that exact text. Older successes and older
// failures must both leave a newer check alone, even for repeated queries.
for (const lateFailure of [false, true]) {
  const ctx = harness(), {A, I, econUi} = ctx;
  const first = pending();
  ctx.fetch = () => first.promise;
  const old = A.playEconCheckDeck({list: '1 Old'});
  assert.match(ctx.render(decksMarkup), /data-input="playEconImportText"/);
  assert.match(ctx.render(decksMarkup), /disabled[^>]*>Checking…/);
  editList(ctx, 'Deck\n60 island (ABC) 2\nSideboard\n1x Fog');
  await A.playEconSaveDeck();
  assert.equal(ctx.saves.length, 0);
  ctx.fetch = async (_, opts) => {
    assert.deepEqual(JSON.parse(opts.body).identifiers, [{name: 'island'}, {name: 'Fog'}]);
    return response({data: [card('Island'), card('Fog')]});
  };
  await A.playEconCheckDeck({list: econUi.check.text});
  const checked = econUi.check;
  assert.deepEqual(copy(checked.rows), [{name: 'Island', qty: 60}, {name: 'Fog', qty: 1, board: 'side'}]);
  assert.equal(checked.format, 'Standard');
  const paints = ctx.paints;
  if (lateFailure) first.reject(Error('Offline'));
  else first.resolve(response({data: [card('Old')]}));
  await old;
  assert.equal(econUi.check, checked);
  assert.equal(ctx.paints, paints);
  assert.match(ctx.render(decksMarkup), /data-act="playEconSaveDeck"/);
  I.playEconImportName({value: 'Blue'});
  editList(ctx, '1 Mist');
  assert.equal(econUi.check.name, 'Blue');
  assert.doesNotMatch(ctx.render(decksMarkup), /data-act="playEconSaveDeck"/);
  await A.playEconSaveDeck();
  assert.equal(ctx.saves.length, 0, 'a previously checked list cannot be saved after editing');
}

{
  const ctx = harness(), {A, I, econUi, playEcon} = ctx;
  let calls = 0;
  ctx.fetch = async () => { calls++; return response({data: []}); };
  for (const list of [' ', '1 Fog\nbad <line>', '0 Fog', '251 Fog', '1 ' + 'a'.repeat(161), '1 Fog\n'.repeat(251)]) {
    await A.playEconCheckDeck({list});
    const html = ctx.render(decksMarkup);
    assert.match(html, /data-import-error role="alert"/);
    if (list.includes('<line>')) {
      assert.match(html, /bad &lt;line&gt;/);
      assert.doesNotMatch(html, /bad <line>/);
    }
    assert.doesNotMatch(html, /data-act="playEconSaveDeck"/);
    await A.playEconSaveDeck();
  }
  assert.equal(calls, 0, 'reject invalid lines before any lookup');
  assert.equal(ctx.saves.length, 0);
  ctx.fetch = async () => response({data: [card('Fog')]});
  await A.playEconCheckDeck({list: '1 Fog\n2 Missing'});
  assert.match(econUi.check.error, /Missing/);
  assert.equal(econUi.check.rows, undefined);
  ctx.fetch = async () => response({data: null});
  await A.playEconCheckDeck({list: '1 Fog'});
  assert.match(econUi.check.error, /try again/i);

  const batches = [];
  ctx.fetch = async (_, opts) => {
    const {identifiers} = JSON.parse(opts.body);
    batches.push(identifiers.length);
    return response({data: identifiers.map(({name}) => card(name))});
  };
  await A.playEconCheckDeck({list: Array.from({length: 76}, (_, i) => '1 Card ' + i).join('\r\n')});
  assert.deepEqual(batches, [75, 1]);
  assert.equal(econUi.check.rows.length, 76);
  I.playEconImportName({value: 'First'});
  const reply = pending(), save = playEcon.saveDeck;
  playEcon.saveDeck = async deck => { await save(deck); return reply.promise; };
  const saving = A.playEconSaveDeck();
  await A.playEconSaveDeck();
  assert.equal(ctx.saves.length, 1);
  I.playEconImportName({value: 'Renamed'});
  await A.playEconCheckDeck({list: econUi.check.text});
  reply.resolve({id: 'existing'});
  await saving;
  assert.equal(econUi.check.name, 'Renamed');
  assert.equal(econUi.check.id, 'existing');
  playEcon.saveDeck = save;
  const lookup = ctx.fetch;
  ctx.fetch = async () => response(null, 503);
  await A.playEconCheckDeck({list: econUi.check.text});
  assert.match(econUi.check.error, /try again/i);
  ctx.fetch = lookup;
  await A.playEconCheckDeck({list: econUi.check.text});
  await A.playEconSaveDeck();
  assert.equal(ctx.saves[1].id, 'existing');
  assert.equal(ctx.saves[1].name, 'Renamed');
  assert.equal(econUi.check, null);
}
{
  const ctx = harness(), {A, econUi} = ctx;
  ctx.fetch = async () => response({data: [{...card('Island'), legalities: {standard: 'legal', standardbrawl: 'legal'}}]});
  await A.playEconCheckDeck({list: '60 Island'});
  assert.match(ctx.render(decksMarkup), /data-act="playEconSaveDeck"[^>]*disabled/);
  await A.playEconSaveDeck();
  assert.equal(ctx.saves.length, 0);
  A.playEconImportFormat({dataset: {econFormat: 'Standard Brawl'}});
  await A.playEconCheckDeck({list: '60 Island'});
  assert.match(ctx.render(decksMarkup), /data-econ-format="Standard Brawl" aria-pressed="true"/);
  const reply = pending();
  ctx.playEcon.saveDeck = () => reply.promise;
  const saving = A.playEconSaveDeck();
  editList(ctx, '1 Leaf');
  reply.resolve({id: 'islands'});
  await saving;
  assert.deepEqual(copy(econUi.check), {name: '', text: '1 Leaf'}, 'a delayed save must preserve a new paste');
  assert.deepEqual(ctx.notices, []);
}
for (const heading of ['Deck', 'Main Deck:', '// Mainboard']) {
  const ctx = harness();
  ctx.fetch = async () => response({data: [card('Island'), card('Fog')]});
  await ctx.A.playEconCheckDeck({list: 'Sideboard\n1 Fog\n' + heading + '\n60 Island'});
  assert.equal(ctx.econUi.check.format, 'Standard', heading);
  await ctx.A.playEconSaveDeck();
  assert.deepEqual(ctx.saves[0].cards, [{name: 'Fog', qty: 1, board: 'side'}, {name: 'Island', qty: 60}]);
}
{
  const ctx = harness(), full = 'Whisper // Echo';
  ctx.fetch = async () => response({data: [card('Island'), card(full, 'uncommon')]});
  await ctx.A.playEconCheckDeck({list: '52 Island\n4 whisper\n4 Whisper // Echo'});
  const check = ctx.econUi.check;
  assert.equal(check.format, 'Casual', 'the front and full name share a four-copy limit');
  assert.match(ctx.render(decksMarkup), /stamp 4 cards/);
  assert.equal(check.rarity.get(full), 'uncommon');
  await ctx.A.playEconSaveDeck();
  assert.deepEqual(ctx.saves[0].cards.map(c => c.name), ['Island', full, full]);
  ctx.fetch = async () => response({data: [card('Whisper'), card(full)]});
  await ctx.A.playEconCheckDeck({list: '1 Whisper\n1 Whisper // Echo'});
  assert.equal(ctx.econUi.check.rows[0].name, 'Whisper', 'an exact result takes priority over a front-face alias');
}

// Search responses are tied to the submitted request, including when a user
// changes their mind and types the same query again.
for (const lateFailure of [false, true]) {
  const ctx = harness(), {A, econUi} = ctx;
  const first = pending();
  ctx.fetch = () => first.promise;
  const old = A.playEconFind({card: 'Mist'});
  assert.match(ctx.render(shopMarkup), /data-input="playEconFindText"/);
  assert.match(ctx.render(shopMarkup), /disabled[^>]*>Finding…/);
  editSearch(ctx, 'Leaf');
  editSearch(ctx, 'Mist');
  ctx.fetch = async () => response(card('Misty River', 'bonus'));
  await A.playEconFind({card: 'Mist'});
  const paints = ctx.paints;
  if (lateFailure) first.reject(Error('Offline'));
  else first.resolve(response(card('Mist')));
  await old;
  assert.equal(ctx.paints, paints);
  assert.equal(econUi.press.card.id, 'p-Misty River');
  assert.match(ctx.render(shopMarkup), /data-econ-card="p-Misty River"[^>]*disabled[^>]*><svg[^>]*data-seal="m"/);
  ctx.state.wallet.seal_m = 1;
  assert.match(ctx.render(shopMarkup), /data-econ-card="p-Misty River"\s*><svg/);
  editSearch(ctx, 'Other');
  assert.doesNotMatch(ctx.render(shopMarkup), /data-act="playEconCraft"/);
}
{
  const ctx = harness();
  for (const [reply, reason] of [
    [response(null, 404), /No card/],
    [response(null, 503), /Try again/],
    [response({...card('Mist'), id: ''}), /No card/],
    [response({...card('Mist'), set: 'SLD'}), /Secret Lair/],
  ]) {
    ctx.fetch = async () => reply;
    await ctx.A.playEconFind({card: 'Mist'});
    assert.match(ctx.econUi.press.error, reason);
    assert.doesNotMatch(ctx.render(shopMarkup), /data-act="playEconCraft"/);
  }
}

// The format label differs from its legality key. Repeated rows spend the
// player's inventory and the format's copy allowance once per name.
{
  const legal = new Map([['Island', {standardbrawl: 'legal'}]]);
  assert.deepEqual(legalFormats([{name: 'Island', qty: 60}], legal), ['Standard Brawl']);
  const plan = (qty, owned) => craftPlan(
    ['abc', 'def'].map(set => ({name: 'Fog', qty, set})), new Map([['Fog', owned]]),
    () => 'common', {seal_c: 9}, name => copyCap(name, 'Standard'));
  const one = plan(1, 1);
  assert.equal(one.missing, 1);
  assert.equal(one.craftable, 1);
  const four = plan(4, 0);
  assert.equal(four.missing, 4);
  assert.equal(four.need.c, 4);
  assert.deepEqual(four.rows, [{name: 'Fog', miss: 4, seal: 'c', now: 4}]);
}

// The two-tap purchase is scoped to a particular list, quantity and printing.
// No second row should be purchased after an interrupted stamp.
{
  const ctx = harness(), {A, econUi, playEcon, stamps, notices, finderFacts} = ctx;
  econUi.nameFact = name => finderFacts.get(name);
  await A.playCraftAll();
  assert.match(ctx.render(deckBuilderMarkup), /data-act="playCraftAll"[^>]*>Craft 3 now/);
  const firstExpiry = ctx.timers.find(t => t.ms === 5000);
  econUi.edit.name = 'A different deck';
  await A.playCraftAll();
  firstExpiry.fn();
  assert(econUi.craftArmed, 'the previous timeout cannot disarm a new confirmation');
  ctx.now += 5001;
  await A.playCraftAll();
  assert.equal(stamps.length, 0, 'an expired confirmation never spends seals');
  finderFacts.get('Fog').id = 'new-printing';
  await A.playCraftAll();
  assert.equal(stamps.length, 0, 'a changed quote needs fresh confirmation');
  const slow = pending();
  playEcon.craft = async id => {
    stamps.push(id);
    if (stamps.length === 1) await slow.promise;
    else throw Error('Unconfirmed');
  };
  const buying = A.playCraftAll();
  assert.match(ctx.render(deckBuilderMarkup), /data-act="playCraftAll"[^>]*disabled[^>]*>Crafting…/);
  await A.playCraftAll();
  assert.deepEqual(stamps, ['new-printing'], 'ignore extra taps during the purchase');
  slow.resolve();
  await buying;
  assert.deepEqual(stamps, ['new-printing', 'new-printing']);
  assert.equal(econUi.crafting, false);
  assert.match(notices.at(-1), /1 card crafted.*stopped.*Trunk/i);
  assert.deepEqual([...econUi.justCrafted], ['Fog']);
}
{
  const ctx = harness(), {A, finderUi, stamps, finderFacts} = ctx;
  ctx.finderRowFor = () => ({row: {shortfall: {missing: [{name: 'Fog', need: 1}, {name: 'Mist', need: 1}]}}});
  const craft = finderKey => A.playFinderCraftAll({dataset: {finderKey}});
  await craft('one');
  await craft('two');
  assert.equal(stamps.length, 0, 'a different finder list cannot reuse confirmation');
  await craft('two');
  assert.deepEqual(stamps, ['p-Fog', 'p-Mist']);
  assert.equal(finderUi.crafting, false);
  finderFacts.delete('Mist');
  await craft('two');
  await craft('two');
  assert.equal(stamps.length, 2, 'a missing printing blocks the entire batch');
}
{
  const ctx = harness(), {A, stamps, playEcon, notices} = ctx;
  const step = {dataset: {name: 'Fog', n: '3'}, closest: () => null};
  const first = pending();
  playEcon.craft = async id => { stamps.push(id); await first.promise; };
  const buying = A.playCraftCopies(step);
  await A.playCraftCopies(step);
  ctx.econUi = {}; // Account changed before the first response came back.
  first.resolve();
  await buying;
  assert.deepEqual(stamps, ['p-Fog']);
  assert.deepEqual(notices, []);
  assert.equal(ctx.econUi.justCrafted, undefined);
}

// Count actual, actionable tiles, including the final card and a split holo.
{
  const ctx = harness();
  const cards = Array.from({length: 324}, (_, i) => ({
    n: 'Card ' + String(i + 1).padStart(3, '0'), o: 'oracle-' + (i + 1), r: 'common', c: i ? 1 : 2, h: i ? 0 : 1,
  }));
  ctx.state.cards = cards;
  const trunk = ctx.render(collectionMarkup);
  assert.match(trunk, /324 of 324 cards/);
  assert.equal(trunk.match(/data-play-card="1"/g)?.length, 325);
  assert.match(trunk, /data-oracle="oracle-1" data-play-finish="foil"/);
  assert.match(trunk, /data-oracle="oracle-324"/);
  for (const mode of ['mine', 'all']) {
    ctx.econUi.cardQuery = 'Card';
    ctx.econUi.pool = {mode, cards: cards.map(c => card(c.n)), more: mode === 'all'};
    const pool = ctx.render(deckBuilderMarkup);
    assert.equal(pool.match(/class="pe-pool-open"/g)?.length, 324, mode);
    assert.match(pool, /aria-label="Add Card 324 to the deck"/);
    if (mode === 'all') assert.match(pool, /data-act="playEconPoolMore"/);
  }
}
console.log('PASS: Play saves, pasted lists, delayed searches, craft confirmations and large Trunk and builder grids.');
