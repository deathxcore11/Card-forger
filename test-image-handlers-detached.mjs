// Guards a real fault seen live: inline image onload/onerror handlers threw
// "Cannot read properties of null (reading 'classList')" (seven times on one visit to the Pokemon
// Sets list) when the list re-rendered while pictures were loading and the image was already off
// the page. Also guards the missing set symbol for the Pokemon 30th Classic Collection (404 x35).
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {pkSetSymbol, pkCatalogueSymbolSources} from './emblems.js';
import {img} from './ui.js';
import {setRowContent} from './set-list-ui.js';

// C1
const c30 = {id: '30th-c', name: '30th Classic Collection'};
assert(pkSetSymbol(c30).includes('img/pks/s/30th-celebration.png'));
assert(!pkSetSymbol(c30).includes('30th-classic-collection'));
assert.equal(pkCatalogueSymbolSources(c30)[0], 'img/pks/s/30th-celebration.png');
assert(pkSetSymbol({id: 'cel25cc', name: 'Celebrations: Classic Collection'}).includes('img/pks/s/celebrations.png'));
assert.equal(pkCatalogueSymbolSources({id: 'me05', name: 'Pitch Black'})[0], 'img/pks/s/pitch-black.png');

// C2 lint over the whole class
const files = readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.js'));
const handlerRe = /\bon(?:load|error)=(?:"([^"]*)"|'([^']*)'|\\"([^"]*?)\\")/g;
const bare = /(?:parentElement|parentNode|ElementSibling)\.(?!\?)|closest\([^)]*\)\.(?!\?)/;
const offenders = [];
let scanned = 0;
for (const f of files) {
  const text = readFileSync(new URL('./' + f, import.meta.url), 'utf8');
  for (const m of text.matchAll(handlerRe)) {
    const body = m[1] ?? m[2] ?? m[3] ?? '';
    scanned++;
    // A guard in front of a sibling write is the accepted form; strip it, then look for bare property access.
    const rest = body.replace('if(this.nextElementSibling)this.nextElementSibling.', '');
    const bad = bare.test(rest);
    const mutate = /outerHTML=|insertAdjacentHTML\(/.test(body) && !/parentNode/.test(body.slice(0, body.search(/outerHTML=|insertAdjacentHTML\(/)));
    if (bad || mutate) offenders.push(`${f}: ${body}`);
  }
}
assert(scanned >= 20, 'scan found only ' + scanned + ' handlers');
assert.deepEqual(offenders, [], 'unguarded handlers:\n' + offenders.join('\n'));

// C2 behaviour: run each real handler against an image that is already off the page.
const decode = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const handlers = html => [...html.matchAll(/\bon(?:load|error)="([^"]*)"/g)].map(m => decode(m[1]));
const sources = {
  ui_img: img('https://example.invalid/a.jpg', 'x'),
  pk_symbol: pkSetSymbol({id: 'zz', name: 'Some Set'}),
  catalogue: setRowContent({name: 'Some Set', code: 'ZZ', pokemonSet: {id: 'zz', name: 'Some Set'}}),
};
let ran = 0;
for (const [label, html] of Object.entries(sources)) {
  const list = handlers(html);
  assert(list.length > 0, label + ' has a handler to run');
  for (const body of list) {
    const stub = {hidden: false, src: 'x', alt: 'x', dataset: {f: '1', fb: '<i></i>', symbolNext: 'y'}, parentElement: null, parentNode: null, nextElementSibling: null,
      closest: () => null, remove() {}, getAttribute: () => '',
      insertAdjacentHTML() { throw new Error('NoModificationAllowedError'); },
      set outerHTML(v) { throw new Error('NoModificationAllowedError'); }};
    assert.doesNotThrow(() => new Function(body).call(stub), label + ': ' + body);
    ran++;
  }
}
assert(ran >= 4, 'ran ' + ran + ' handlers');
console.log('PASS test-image-handlers-detached (' + scanned + ' handlers scanned, ' + ran + ' run)');
