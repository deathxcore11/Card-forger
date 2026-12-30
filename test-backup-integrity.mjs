// Exercise the live Settings actions and workspace transaction. Only the picker,
// account changes, confirmation and storage boundaries are simulated.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {blank, slim} from './store.js';
import {validateWorkspace, backupEnvelope} from './confidence.js';
import {normalizeHomeDeckActivity} from './home-deck-activity.js';
import {recoverySummary, recoveryKey, appendRecoverySnapshot, createRecoverySnapshot, readRecoverySnapshots} from './recovery-store.js';

const app = fs.readFileSync(new URL('./app.js', import.meta.url), 'utf8');
function extract(from, until) {
  const start = app.indexOf(from), end = app.indexOf(until, start);
  assert.ok(start >= 0 && end > start, from);
  return app.slice(start, end);
}
const actions = [
  extract('const stripCache =', 'function setSaveStatus('),
  extract('function queueWorkspaceWrite(transaction)', 'async function commit('),
  extract('const mutationScope=', 'function scopedEditDeck('),
  extract('function backupPayload()', 'A.restoreRecovery=async'),
  extract('async function readBackup(file)', 'A.undoRestore = async')
].join('\n');
const file = state => new Blob([JSON.stringify(state)], {type: 'application/json'});
const choose = state => ({files: [file(state)]});
const delayed = () => {
  let resolve;
  const promise = new Promise(r => {resolve = r;});
  return {promise, resolve};
};
function harness() {
  const messages = [], prompts = [], records = new Map(), downloads = [];
  const existing = {...blank(), collection: [{id: 'mine', name: 'Lightning Bolt', finish: 'nonfoil', qty: 1}]};
  const c = {
    A: {}, C: {}, S: {state: structuredClone(existing), catalog: {}, catalogDirty: false},
    Blob, backupEnvelope, readRecoverySnapshots, key: name => name.toLowerCase(), fileSafe: name => name,
    document: {getElementById: () => null}, download: (name, text) => downloads.push({name, text}),
    accountGeneration: 1, owner: 'alice', accountLocked: false, conditionWorkspaceRevision: 1,
    cloudInfo: () => ({user: c.owner ? {id: c.owner} : null}),
    status: {textContent: ''}, $: id => id === '#backupCheck' ? c.status : null,
    ask: async message => {prompts.push(message); return true;}, toast: message => messages.push(message),
    structuredClone, blank, slim, validateWorkspace, normalizeHomeDeckActivity,
    recoverySummary, recoveryKey, appendRecoverySnapshot, createRecoverySnapshot,
    commitQueue: Promise.resolve(), workspaceTransition: null, lastUndo: null, STORAGE: 'workspace', RECOVERY: 'prior',
    accountStorageOptions: () => ({}), readRecord: async key => records.get(key),
    writeRecords: async entries => {for (const [key, value] of entries) records.set(key, structuredClone(value));},
    afterLocalSave() {}, render() {}, saveCatalogSoon() {}
  };
  vm.runInNewContext(actions, c);
  const untouched = () => {
    assert.deepEqual(c.S.state, existing);
    assert.equal(records.size, 0);
    assert.deepEqual(c.S.catalog, {});
    assert.equal(c.S.catalogDirty, false);
  };
  return {c, messages, prompts, records, downloads, untouched};
}

const valid = backupEnvelope({...blank(), cache: {bolt: {name: 'Lightning Bolt'}}, tcg: {
  ygo: {collection: [{id: 'one', cardId: 'same', qty: 1}, {id: 'two', cardId: 'same', qty: 2}]},
  ptcg: {decks: [{id: 'deck', zones: {main: [], extra: [], side: []}}]}
}});

for (const invalid of [
  {...valid, collection: undefined}, {...valid, tcg: []},
  {...valid, tcg: {ptcg: null}}, {...valid, tcg: {ptcg: {decks: [{zones: {}}]}}},
  {...valid, tcg: {ygo: {collection: [{cardId: 'missing-quantity'}, ...valid.tcg.ygo.collection]}}},
  {...valid, tcg: {ygo: {collection: [{cardId: 'x', qty: '2'}]}}},
  {...valid, tcg: {ptcg: {wishlist: {}}}}
]) {
  const {c, prompts, messages, untouched} = harness();
  await c.C.checkBackup(choose(invalid));
  assert.match(c.status.textContent, /^✕/);
  await c.C.restoreBackup(choose(invalid));
  assert.equal(prompts.length, 0);
  assert.match(messages[0], /^Restore failed/);
  untouched();
}

{
  const {c, prompts, messages, records} = harness();
  await c.C.checkBackup(choose({...blank(), version: 2}));
  assert.match(c.status.textContent, /^✓/);
  await c.C.checkBackup(choose(valid));
  assert.match(c.status.textContent, /3 card copies, 1 deck/);
  await c.C.restoreBackup(choose(valid));
  assert.equal(prompts.length, 1);
  assert.equal(c.S.state.tcg.ygo.collection[0].qty, 3);
  assert.equal(records.get('prior').collection[0].id, 'mine');
  assert.equal(records.get(recoveryKey('alice')).snapshots.length, 1);
  assert.equal(c.S.catalog.bolt.name, 'Lightning Bolt');
  assert.deepEqual(messages, ['Backup restored.']);
}

for (const action of ['checkBackup', 'restoreBackup']) {
  const {c, prompts, messages, untouched} = harness();
  const gate = delayed();
  const request = c.C[action]({files: [{size: 100, text: () => gate.promise}]});
  c.owner = 'bob';
  c.accountGeneration++;
  gate.resolve(JSON.stringify(valid));
  await request;
  assert.equal(c.status.textContent, '');
  assert.deepEqual(prompts, []);
  assert.deepEqual(messages, []);
  untouched();
}

{
  const {c, prompts, messages, untouched} = harness();
  let reads = 0;
  const input = {files: [{size: 60_000_001, text: async () => {reads++; return JSON.stringify(valid);}}]};
  await c.C.checkBackup(input);
  await c.C.restoreBackup(input);
  assert.equal(reads, 0);
  assert.match(c.status.textContent, /60 MB/);
  assert.match(messages[0], /60 MB/);
  assert.deepEqual(prompts, []);
  untouched();
}

{
  const {c, messages, untouched} = harness();
  const input = choose(valid);
  c.ask = async () => false;
  await c.C.restoreBackup(input);
  assert.equal(input.value, '', 'picker allows retrying the same file');
  assert.deepEqual(messages, []);
  untouched();
}

{
  const {c, prompts, messages, untouched} = harness();
  const gate = delayed();
  const request = c.C.restoreBackup({files: [{size: 1, text: () => gate.promise}]});
  c.accountGeneration += 2; // signed out and back into the same account
  gate.resolve('bad');
  await request;
  assert.deepEqual(prompts, []);
  assert.deepEqual(messages, []);
  untouched();
}

{
  const {c, messages} = harness();
  c.owner = null;
  await c.C.restoreBackup(choose({...valid, cache: {broken: {card_faces: [null]}, ...valid.cache}}));
  assert.equal(c.S.state.tcg.ygo.collection[0].qty, 3);
  assert.equal(c.S.catalog.broken, undefined);
  assert.equal(c.S.catalog.bolt.name, 'Lightning Bolt');
  assert.deepEqual(messages, ['Backup restored.']);
}

for (const phase of ['confirmation', 'journal', 'replaced workspace', 'failed write']) {
  const {c, messages, untouched} = harness();
  const switchOwner = () => { c.accountGeneration++; c.owner = 'bob'; };
  if (phase === 'confirmation') c.ask = async () => { switchOwner(); return true; };
  if (phase === 'journal') c.readRecord = async () => { switchOwner(); };
  if (phase === 'replaced workspace') c.ask = async () => { c.conditionWorkspaceRevision++; return true; };
  if (phase === 'failed write') c.writeRecords = async () => { throw Error('disk full'); };
  await c.C.restoreBackup(choose(valid));
  if (phase === 'failed write') assert.match(messages[0], /disk full/);
  else assert.deepEqual(messages, []);
  untouched();
}

{
  const {c, untouched} = harness();
  const gate = delayed(), input = {files: [{size: 1, text: () => gate.promise}]};
  const first = c.C.checkBackup(input);
  input.files = [file(valid)];
  await c.C.checkBackup(input);
  gate.resolve('bad');
  await first;
  assert.match(c.status.textContent, /^✓/);
  const later = c.C.checkBackup(choose(valid));
  c.status = null;
  await later;
  untouched();
}

{
  const {c, messages, records, downloads} = harness();
  c.S.state.settings.authorName = 'Éowyn 🃏';
  const cache = {'lightning bolt': {name: 'Lightning Bolt', oracle_text: 'Éclair'}};
  c.S.catalog = structuredClone(cache);
  const before = structuredClone(c.S.state);
  const envelope = backupEnvelope(before);
  const fullBytes = file({...envelope, cache}).size, coreBytes = file(envelope).size;
  assert.ok(coreBytes > JSON.stringify(envelope).length, 'the fixture must require multibyte UTF-8');
  // Exercise the production serializer at smaller, exact byte boundaries.
  const encode = c.backupFileText;
  let limit = fullBytes;
  c.backupFileText = (state, optional) => encode(state, optional, limit);
  c.A.exportBackup();
  assert.equal(new Blob([downloads[0].text]).size, fullBytes);
  assert.deepEqual(JSON.parse(downloads[0].text).cache, cache);
  for (limit of [fullBytes - 1, coreBytes]) {
    c.A.exportBackup();
    const saved = JSON.parse(downloads.at(-1).text);
    assert.ok(!('cache' in saved));
    assert.deepEqual(saved, {...envelope, exportedAt: saved.exportedAt});
    assert.equal(file(saved).size, coreBytes);
    await c.C.checkBackup(choose(saved));
    assert.match(c.status.textContent, /^✓/);
  }
  limit = coreBytes - 1;
  c.A.exportBackup();
  assert.equal(downloads.length, 3);
  assert.match(messages.at(-1), /60 MB/);
  const snapshot = createRecoverySnapshot(before, {id: 'earlier', owner: 'alice'});
  records.set(recoveryKey('alice'), appendRecoverySnapshot(null, snapshot));
  await c.A.downloadRecovery({dataset: {id: 'earlier'}});
  assert.equal(downloads.length, 3);
  assert.match(messages.at(-1), /60 MB/);
  limit = coreBytes;
  await c.A.downloadRecovery({dataset: {id: 'earlier'}});
  assert.equal(downloads.length, 4);
  assert.equal(new Blob([downloads.at(-1).text]).size, coreBytes);
  assert.deepEqual(c.S.state, before);
  assert.deepEqual(c.S.catalog, cache);
}

{
  const {c, messages, downloads} = harness();
  const gate = delayed();
  c.readRecord = () => gate.promise;
  const earlier = c.A.downloadRecovery({dataset: {id: 'earlier'}});
  c.owner = 'bob';
  c.accountGeneration++;
  gate.resolve(appendRecoverySnapshot(null, createRecoverySnapshot(c.S.state, {id: 'earlier', owner: 'alice'})));
  await earlier;
  assert.deepEqual(downloads, []);
  assert.deepEqual(messages, []);
}

console.log('PASS: backup checks and restores isolate delayed callbacks and reject lossy migration. UTF-8 exports retain all player records or stop before download.');
