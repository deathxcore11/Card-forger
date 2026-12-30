// Recovery tests for Play. No real account, storage, service or clock is required.
import assert from 'node:assert/strict';
import {setAccountScope, privateKey} from './account-scope.js';
import {createPlayEcon} from './play-econ-client.js';
import {progressRoute} from './play-econ-route.js';

const cacheKey = () => privateKey('cardstashy-play-econ-state-v1');
const wallet = coins => ({wallet: {coins, starter_at: '2026-12-01'}});
const id = '11111111-1111-1111-1111-111111111111';
const row = {name: 'Island', qty: 4, board: 'side', id};
const deck = {name: 'Test', format: 'Standard', cards: [row]};
function gate() {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  return {wait, release};
}
function client(handler, token = async () => 'token') {
  setAccountScope('first');
  const values = new Map(), calls = [], changes = [];
  const storage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key)};
  const econ = createPlayEcon({storage, getAccessToken: token, onChange: () => changes.push(econ.snapshot()),
    async fetchImpl(url, init) {
      const path = url.split('/').at(-1);
      const entry = {path, method: init.method, token: init.headers.Authorization, body: init.body && JSON.parse(init.body)};
      calls.push(entry);
      const result = await handler(entry, calls.length);
      return typeof result?.json === 'function' ? result : Response.json(result);
    }});
  return {econ, calls, changes, values, paths: () => calls.map(c => c.method + ' ' + c.path),
    cached: () => JSON.parse(values.get(cacheKey()) ?? 'null')};
}
const timeout = setTimeout(() => { throw Error('Play queue stalled'); }, 10000);

// The state read has to be recognizable before it can trigger a grant.
for (const bad of [null, [], {}, {wallet: null}, {wallet: ['bad'], shop: []}, {wallet: 'bad', shop: []}, new Response('oops')]) {
  const t = client(() => bad);
  assert.equal(await t.econ.refresh(), null);
  assert.deepEqual(t.paths(), ['GET state']);
  assert.equal(t.econ.snapshot().errorCode, 'invalid_state');
  assert.equal(t.cached(), null);
}
{
  const t = client(({path}) => path === 'state' ? {wallet: null, shop: ['set'], counters: {wins: 7}} : wallet(500));
  const first = t.econ.refresh();
  assert.equal(t.econ.refresh(), first);
  assert.equal(t.econ.snapshot().loading, true);
  await first;
  assert.deepEqual(t.paths(), ['GET state', 'POST starter']);
  assert.equal(t.cached().wallet.coins, 500);
  assert.deepEqual(t.cached().shop, ['set']);
  assert.equal(t.cached().counters.wins, 7);
}

// A suspended token request and the actions queued behind it cannot borrow another account's token.
{
  const entered = gate(), token = gate();
  let first = true;
  const t = client(() => wallet(25), async () => {
    if (!first) return 'new';
    first = false;
    entered.release();
    return token.wait;
  });
  const stale = assert.rejects(t.econ.buy('abc'), {code: 'sign_in'});
  const report = t.econ.reportMatch({id: 'old-match'});
  await entered.wait;
  setAccountScope('second');
  t.econ.clear();
  await t.econ.refresh();
  token.release('new');
  await stale;
  assert.equal(await report, null);
  assert.deepEqual(t.paths(), ['GET state']);
  assert.equal(t.calls[0].token, 'Bearer new');
  assert.equal(t.cached().wallet.coins, 25);
}

// The owner can change while the body is decoding. A late read must not even ask for the starter.
{
  const entered = gate(), decoded = gate();
  const t = client((_, n) => n === 1 ? {ok: true, async json() { entered.release(); return decoded.wait; }} : wallet(90));
  const firstKey = cacheKey(), old = t.econ.refresh();
  await entered.wait;
  setAccountScope('next');
  assert.equal(t.econ.snapshot().loading, false);
  await t.econ.refresh();
  const changes = t.changes.length;
  decoded.release({wallet: null, shop: []});
  assert.equal(await old, null);
  assert.equal(t.changes.length, changes);
  assert.equal(t.values.has(firstKey), false);
  assert.equal(t.cached().wallet.coins, 90);
  assert.deepEqual(t.paths(), ['GET state', 'GET state']);
}

// Clear also invalidates a request when the account ID stays the same. Neither its result nor
// its finally block can win over the new action, even with exactly the same label and arguments.
for (const switchOwner of [false, true]) {
  const first = gate(), second = gate(), entered = gate(), started = gate();
  const t = client(async (_, n) => {
    if (n === 1) { entered.release(); return first.wait; }
    started.release();
    return second.wait;
  });
  const old = assert.rejects(t.econ.buy('dmu'), {code: 'sign_in'});
  await entered.wait;
  t.econ.clear();
  if (switchOwner) setAccountScope('other');
  const next = t.econ.buy('dmu');
  await started.wait;
  first.release({state: wallet(555)});
  await old;
  assert.equal(t.cached(), null);
  assert.deepEqual(t.econ.snapshot(), {state: null, error: '', errorCode: '', busy: 'buy', loading: false});
  second.release({state: wallet(101)});
  await next;
  assert.equal(t.cached().wallet.coins, 101);
  assert.equal(t.econ.snapshot().busy, '');
}

// Every write observes the preceding state. Identical overlapping spends fail quietly instead
// of issuing a second command or allowing a second success toast.
{
  const first = gate(), entered = gate();
  const t = client(async ({path, body}) => {
    if (path === 'state') { entered.release(); return first.wait; }
    if (path === 'buy') return {state: wallet(body.set === 'one' ? 500 : 0), counters: {bought: body.set === 'one' ? 1 : 2}};
    if (path === 'login') return {login: {day: 'today'}, counters: {bought: 2, wins: 1}};
    if (path === 'match') return {counted: false, counters: {bought: 2, wins: 2}};
    return {counted: ['d1'], counters: {bought: 2, wins: 2, deeds: 1}};
  });
  const read = t.econ.refresh();
  await entered.wait;
  const one = t.econ.buy('one'), two = t.econ.buy('two');
  await assert.rejects(t.econ.buy('one'), {code: 'busy'});
  const login = t.econ.login(), match = t.econ.reportMatch({id: 'match-1'}), deeds = t.econ.reportDeeds('a1b1', ['d1']);
  assert.deepEqual(t.paths(), ['GET state']);
  assert.equal(t.econ.snapshot().busy, 'buy');
  first.release({...wallet(1000), counters: {bought: 0}, preconStore: {week: 7}, story: ['won']});
  await Promise.all([read, one, two, login, deeds]);
  assert.equal((await match).counted, false);
  assert.deepEqual(t.paths(), ['GET state', 'POST buy', 'POST buy', 'POST login', 'POST match', 'POST deeds']);
  assert.deepEqual(t.cached().counters, {bought: 2, wins: 2, deeds: 1});
  assert.equal(t.cached().wallet.coins, 0);
  assert.equal(t.cached().preconStore.week, 7);
  assert.equal(t.cached().login.day, 'today');
  assert.deepEqual(t.cached().story, ['won']);
}
{
  const t = client(({path}) => path === 'state' ? {...wallet(10), counters: {ok: 1}} : {counted: 'false', counters: {ok: 0}});
  await t.econ.refresh();
  assert.equal(await t.econ.reportMatch({id: 'bad-match'}), null);
  assert.deepEqual(t.cached().counters, {ok: 1});
}
{
  const t = client(() => ({login: {fresh: false}, counters: {wins: 4}}));
  await t.econ.login();
  assert.equal(t.cached(), null);
  assert.equal(t.econ.snapshot().state, null);
}

// A dropped or incomplete answer may hide a debit. Recover once using GET only. Never retry the spend.
for (const [action, reply, code = 'unconfirmed'] of [
  [e => e.buy('dmu'), new Response('not json')],
  [e => e.buy('dmu'), {state: {wallet: []}}],
  [e => e.buy('dmu'), new Response('unavailable', {status: 503}), 'http_503'],
  [e => e.buy('dmu'), Error('offline'), 'offline'],
  [e => e.open(2), {state: wallet(1)}],
  [e => e.open(2), {state: wallet(1), pack: {id: 3, contents: [{id: 'x'}]}}],
  [e => e.open(2), Response.json({error: 'pack_not_found'}, {status: 404}), 'pack_not_found'],
  [e => e.craft(id), {state: wallet(1)}],
  [e => e.holo(id), {state: wallet(1)}],
  [e => e.forge('r'), {state: wallet(1)}],
  [e => e.precon('file', 'Standard'), {state: wallet(1)}],
  [e => e.claim('daily', 'q'), {state: wallet(1)}],
  [e => e.reroll('easy'), {counters: []}],
  [e => e.style(id), {}],
  [e => e.saveDeck(deck), {deck: {cards: deck.cards}}],
  [e => e.saveDeck(deck), {deck: {id, cards: []}}],
  [e => e.saveDeck(deck), {deck: {id, cards: [{...row, qty: 1}]}}],
  [e => e.saveDeck({...deck, id}), {deck: {...deck, id: 'different'}}],
  [e => e.saveDeck({id, delete: true}), {deck: {id}}],
  [e => e.saveDeck({id, delete: true}), {deck: {deleted: 'different'}}],
]) {
  const t = client(({path}) => {
    if (path === 'state') return wallet(80);
    if (reply instanceof Error) throw reply;
    return reply;
  });
  await assert.rejects(action(t.econ), {code});
  assert.deepEqual(t.calls.map(c => c.method), ['POST', 'GET']);
  assert.equal(t.calls[1].path, 'state');
  assert.equal(t.cached().wallet.coins, 80);
  assert.equal(t.econ.snapshot().errorCode, code);
  assert.equal(t.econ.snapshot().busy, '');
}
{
  const entered = gate(), recovery = gate();
  const t = client(async ({path}, n) => {
    if (n === 1) return {state: wallet(3)};
    if (path === 'state') { entered.release(); return recovery.wait; }
    return {state: wallet(60)};
  });
  const invalid = assert.rejects(t.econ.open(7), {code: 'unconfirmed'});
  await entered.wait;
  assert.equal(t.econ.snapshot().busy, 'open:7');
  await assert.rejects(t.econ.open(7), {code: 'busy'});
  const next = t.econ.buy('dmu');
  assert.deepEqual(t.paths(), ['POST open', 'GET state']);
  recovery.release({wallet: null, shop: []});
  await Promise.all([invalid, next]);
  assert.deepEqual(t.paths(), ['POST open', 'GET state', 'POST buy']);
  assert.equal(t.cached().wallet.coins, 60);
  assert.equal(t.econ.snapshot().errorCode, '');
}
{
  const t = client(() => Response.json({error: 'short_coins'}, {status: 409}));
  await assert.rejects(t.econ.buy('dmu'), {code: 'short_coins'});
  assert.deepEqual(t.paths(), ['POST buy']);
}
{
  const t = client(() => ({state: wallet(77), pack: {id: 7, contents: [{name: 'Island', id}]}, landStyles: [id]}));
  assert.equal((await t.econ.open('7')).pack.id, 7);
  assert.equal(t.cached().styles[0].n, 'Island');
}

// A deck save uses an internal GET, so a simultaneous public read cannot deadlock it. It stores
// exactly the list presented on submit, even when the caller edits it while the request waits.
{
  const t = client(({path, body}) => path === 'state' ? wallet(60) : {deck: body.delete ? {deleted: body.id} : {...body, id}});
  const copy = structuredClone(deck);
  const save = t.econ.saveDeck(copy);
  const read = t.econ.refresh();
  copy.cards[0].qty = 99;
  assert.deepEqual(await save, {...deck, id});
  await read;
  assert.deepEqual(await t.econ.saveDeck({id, delete: true}), {deleted: id});
  assert.deepEqual(t.paths(), ['POST deck', 'GET state', 'GET state', 'POST deck', 'GET state']);
}
{
  const t = client(({path}) => path === 'deck' ? {deck: {...deck, id}} : {wallet: null, shop: []});
  assert.equal((await t.econ.saveDeck(deck)).id, id);
  assert.deepEqual(t.paths(), ['POST deck', 'GET state']);
  assert.equal(t.econ.snapshot().errorCode, 'invalid_state');
}

// Exercise the real route against a fake SQL transport. Invalid rows never reach play_save_deck.
const rpc = [];
async function post(path, body) {
  const verifyBearer = async () => ({id: 'player'});
  const fetcher = async (url, init) => {
    const name = String(url).split('/').at(-1), args = JSON.parse(init.body);
    rpc.push({name, args});
    if (name === 'play_counters') return Response.json({});
    if (name === 'play_bump') return Response.json(null);
    assert.equal(name, 'play_save_deck');
    return Response.json(args.p_delete ? {deleted: args.p_id} : {id: args.p_id || id, cards: args.p_cards});
  };
  return progressRoute(new Request('https://example.test/api/progress/' + path,
    {method: 'POST', body: JSON.stringify(body)}), {SUPABASE_SERVICE_KEY: 'mock'}, {fetcher, verifyBearer});
}
const invalidRows = [undefined, null, {}, Array(251).fill(row), [null], [{}],
  ...['', ' ', 'x'.repeat(161), 5, true].map(name => [{...row, name}]),
  ...[null, undefined, false, '2a', -1, 0, 1.5, 251].map(qty => [{...row, qty}])];
for (const cards of invalidRows) {
  const t = client(() => { throw Error('must not post'); });
  await assert.rejects(t.econ.saveDeck({...deck, cards}), {code: 'deck_size'});
  assert.deepEqual(t.calls, []);
  const response = await post('deck', {...deck, cards});
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'deck_size');
}
assert.equal((await post('deck', {delete: true})).status, 400);
assert.equal((await post('deck', {...deck, id: 'malformed'})).status, 400);
assert.deepEqual(rpc, []);
const boundary = Array.from({length: 250}, () => ({name: 'x'.repeat(160), qty: 250}));
boundary[0] = row;
boundary[1] = {name: 'Commander', qty: 1, board: 'commander', set: 'fdn', number: '24'};
assert.equal((await post('deck', {...deck, cards: boundary})).status, 200);
assert.deepEqual(rpc[0].args.p_cards, boundary);
assert.equal((await (await post('deck', {id, delete: true})).json()).deck.deleted, id);
assert.equal(rpc[1].args.p_delete, true);
assert.equal((await post('match', {id: 'match-001', mode: 'quick', outcome: 'win', turns: 6, tz: 0})).status, 503);
clearTimeout(timeout);
console.log('play recovery ok');
