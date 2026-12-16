// "Any printing" in the app (owner's tap, 16 Dec 2026): a Magic copy saved by name only wears the catalog's picture for its name
// under the mark; a copy that names a set never borrows. Runs the bundled Collection engine (assets/collection-engine.js) in Node
// with two real Scryfall cards (scripts/fixtures, fetched 16 Dec) and checks what the app's Kotlin reads from it:
// the Cards rows (anyPrinting), the binder pocket, the star message and the saved-copy notice.
// node scripts/test-any-printing.mjs [bundle]   (build the bundle first: node scripts/export-collection-engine.mjs <web root>)
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const here = dirname(fileURLToPath(import.meta.url));
const bundle = process.argv[2] || join(here, '../app/src/main/assets/collection-engine.js');
const ctx = {console, setTimeout, clearTimeout}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext('globalThis.__tz=null', ctx);
vm.runInContext(readFileSync(bundle, 'utf8'), ctx, {filename: 'collection-engine.js'});
const C = ctx.Collection, fx = f => JSON.parse(readFileSync(join(here, 'fixtures', f), 'utf8'));
const bolt = fx('scryfall-lightning-bolt.json'), cs = fx('scryfall-counterspell.json');
const lot = (id, name, set) => ({id, name, qty: 1, set, collectorNumber: '', printingId: null, printingVerified: false, nameVerified: true, reserved: 0, location: '', finish: 'nonfoil', condition: 'NM', language: 'en'});
// The 16 Dec case: a list pasted by name. Counterspell names a set: it must not borrow.
C.load(JSON.stringify({version: 3, collection: [lot('a1', 'Lightning Bolt', ''), lot('a2', 'Counterspell', 'mh2')], decks: [], wishlist: [], notes: [],
  settings: {binders: [{id: 'b1', game: 'mtg', title: 'All', rule: 'all', value: '', color: '#333'}]}}), JSON.stringify({'lightning bolt': bolt, counterspell: cs}));
const rows = JSON.parse(C.cards('mtg', '{}')).rows, row = n => rows.find(r => r.name === n);
assert.equal(row('Lightning Bolt').anyPrinting, 'Any printing');
assert.match(row('Lightning Bolt').picture?.src || '', /cards\.scryfall\.io/);
assert.equal(row('Lightning Bolt').price, '—');
assert.equal(row('Counterspell').anyPrinting, '');
assert.equal(row('Counterspell').picture?.src || '', '');
const pockets = JSON.parse(C.binder('mtg', 'b1', 0)).pockets, pocket = n => pockets.find(p => p.name === n);
assert.equal(pocket('Lightning Bolt').version, 'Any printing');
assert.match(pocket('Lightning Bolt').picture?.src || '', /cards\.scryfall\.io/);
assert.match(pocket('Lightning Bolt').aria, /any printing$/);
assert.ok(!/scryfall/.test(pocket('Counterspell').picture?.src || ''));
const a1 = JSON.parse(C.card('mtg', JSON.stringify({name: 'Lightning Bolt', entry: 'a1'}))).owned;
assert.match(a1.line, /marked “Any printing”/);
assert.deepEqual(a1.buttons.map(b => b.act), ['editLot']);
const a2 = JSON.parse(C.card('mtg', JSON.stringify({name: 'Counterspell', entry: 'a2'}))).owned;
assert.equal(a2.line, 'No other printing’s artwork or price is substituted.');
C.act('featureBinderCard', JSON.stringify({binder: 'b1', game: 'mtg', entry: 'a1'}));
let said = '';
for (let i = 0; i < 100 && !said; i++) { await new Promise(r => setTimeout(r, 30)); ctx.__host?.pump?.(Date.now()); const p = JSON.parse(C.actPoll()); if (p.done) said = p.toasts?.[0]?.text || '(none)'; }
assert.equal(said, 'Starred · 1/9. It shows on the cover once its exact printing is picked.');
console.log('any printing: 15 checks pass');
