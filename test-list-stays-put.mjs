// Guards a long list against jumping when the page is drawn again after a tap.
// Seen 16 Dec 2026 in a real browser on the live site (4.3.241, signed out), 360x800, a pasted list of 18 real cards:
// one tap on the minus button of a row far down the list, and the pressed button moved under the finger. Compact view
// 121px and 318px, Gallery 826px, 898px and 358px, List 539px, a deck page 607px, Yu-Gi-Oh! Gallery 550px. After
// the jump the plus button was off the screen. Search did the same: after "Add to collection" on the 149th of 175
// results for "goblin", the card stood 678px lower once the sheet closed.
// Three causes, each shown by taking it out of the repair in the browser (the pressed button then moved 485px, 106px
// and 128px): (1) a row scrolled off screen is skipped and stands at the height it was last drawn at, but a redraw
// makes every row anew, so each stood at the stylesheet's guess (138px with its frame, where a Compact row is 123px);
// (2) the page was laid out once without its view class (cleared at the start of the redraw, set at its end, and the
// focus restored in between asks for a layout); (3) the "New here?" guide went on top after that first layout and
// pushed the page down by its height. After the repair, on this code: 18 rows in 6 lists at 344, 360 and 1280 wide,
// and 6 search results at 360 and 1280: no move.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SKIPPED_ROWS, MOST_ROWS, rowKey, readRowHeights, keepRowHeights} from './row-heights.js';

const read = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');

// 1. Every kind of row the stylesheets let the browser skip is a row whose height is kept.
const index = read('index.html');
const sheets = [...index.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map(m => (m[0].match(/href="([^"?]+)/) || [])[1]).filter(f => f && !f.startsWith('assets/'));
const skipped = new Set();
for (const file of sheets) for (const [, sels, body] of read(file).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
  if (/(?:^|;)\s*content-visibility\s*:\s*auto/.test(body)) for (const one of sels.split(',')) skipped.add((/\.[\w-]+$/.exec(one.trim()) || [''])[0]);
const kept = SKIPPED_ROWS.split(',');
// The Play page's deck shelves are skipped too, but no tap redraws them under the finger (not checked in a browser).
const notLists = ['.pe-dshelf'];
for (const kind of skipped) if (!notLists.includes(kind)) assert(kept.includes(kind), `rows of kind ${kind} are skipped off screen, so their heights must be kept across a redraw`);
for (const kind of ['.lot', '.card-tile', '.card-item', '.grid-card']) assert(skipped.has(kind) && kept.includes(kind), `premise: ${kind} is skipped off screen and kept`);
// The guesses that made the page longer than it was (the exact numbers of the fault).
const motion = read('brand-motion.css');
assert(motion.includes('.display-list > .lot, .card-grid > .grid-card { content-visibility: auto; contain-intrinsic-size: auto 120px;'), 'premise: a list row is guessed at 120px inside its frame');
assert(motion.includes('.view-gallery .display-list > .lot, .card-grid > .grid-card { contain-intrinsic-size: auto 420px; }'), 'premise: a Gallery tile and a search result are guessed at 420px');

// 2. Reading the heights. A row: its box, its padding and border, and the keyed part inside it.
const row = ({key = 'a', attr = 'entry', height = 123, pad = [8, 8], border = [1, 1], keyOnSelf = false} = {}) => {
  const part = {dataset: {[attr]: key}};
  const style = {}, props = {};
  return {
    dataset: keyOnSelf ? part.dataset : {}, matches: () => keyOnSelf, querySelector: () => keyOnSelf ? null : part,
    getBoundingClientRect: () => ({height}), css: {paddingTop: pad[0] + 'px', paddingBottom: pad[1] + 'px', borderTopWidth: border[0] + 'px', borderBottomWidth: border[1] + 'px'},
    style: {setProperty: (name, value) => { props[name] = value; }}, props, style_: style,
  };
};
const root = rows => ({querySelectorAll: sel => { assert.equal(sel, SKIPPED_ROWS); return rows; }});
const view = {getComputedStyle: el => el.css};

assert.equal(rowKey(row({key: 'e1'})), 'e1', 'a row is known by its saved copy');
assert.equal(rowKey(row({key: 'Goblin Guide', attr: 'name', keyOnSelf: true})), 'Goblin Guide', 'or by the name it carries itself (a search result)');
assert.equal(rowKey(row({key: 'c9', attr: 'id'})), 'c9', 'or by its card');
assert.equal(rowKey(null), '', 'nothing is known of no row');

const compact = row({key: 'bolt', height: 123}), exact = row({key: 'sol', height: 106}), twin1 = row({key: 'twin', height: 140}), twin2 = row({key: 'twin', height: 97});
const heights = readRowHeights(root([compact, exact, twin1, row({key: '', height: 50}), row({key: 'gone', height: 0}), twin2]), view);
assert.deepEqual([...heights.entries()], [['bolt', [105]], ['sol', [88]], ['twin', [122, 79]]], 'each row\'s inner height (its box less padding and border), by key, in page order; rows with no key or no box are left out');
assert.deepEqual([...readRowHeights(null, view)], [], 'no page, no heights');
assert.deepEqual([...readRowHeights(root([compact]), {})], [], 'no style reader, no heights');
const many = Array.from({length: MOST_ROWS + 1}, (_, i) => row({key: 'r' + i}));
assert.equal(readRowHeights(root(many), view).size, 0, 'a page with more rows than the cap is not read');
assert.equal(readRowHeights(root(many.slice(0, MOST_ROWS)), view).size, MOST_ROWS, 'one up to the cap is');

// 3. Telling the new rows. Each takes the height of the row it replaces, twins in turn; a new row with no old one is left to the guess.
const fresh = [row({key: 'twin'}), row({key: 'bolt'}), row({key: 'new'}), row({key: 'twin'}), row({key: 'sol'})];
assert.equal(keepRowHeights(root(fresh), heights), 4, 'four new rows are told a height');
assert.deepEqual(fresh.map(r => r.props['contain-intrinsic-block-size']), ['auto 122px', 'auto 105px', undefined, 'auto 79px', 'auto 88px'], 'as "auto <height>": it stands at that height until it is drawn, then remembers its own');
assert.equal(keepRowHeights(root([row()]), new Map()), 0, 'no heights read, nothing told');
assert.equal(keepRowHeights(null, heights), 0, 'no page, nothing told');

// 4. The redraw in app.js, in order.
const app = read('app.js');
assert(/import \{readRowHeights,keepRowHeights\} from '\.\/row-heights\.js';/.test(app), 'app.js takes the two steps from row-heights.js');
const start = app.indexOf('\nfunction render(');
assert(start > 0, 'the redraw is found');
const body = app.slice(start, app.indexOf('\n}\n', start));
const at = text => { const i = body.indexOf(text); assert(i >= 0, 'the redraw has: ' + text); return i; };
const pageHtml = at('const pageHtml='), read1 = at('const rowHeights=sameView?readRowHeights(content):null;'),
  classOn = at('$("#content").className=viewClass;'), swap = at('$("#content").innerHTML = pageHtml;'), keep = at('keepRowHeights($("#content"),rowHeights);'),
  guide = at('if(guideKey)content.insertAdjacentHTML?.("afterbegin",guidePrompt(guideKey));'), focus = at('restoreSearchFocus(content,searchFocus);');
assert(pageHtml < read1 && read1 < classOn && classOn < swap && swap < keep, 'the new page is made, the old rows are read, the view class goes on, the rows are swapped, the new rows are told: in that order');
assert(keep < guide && guide < focus, 'the guide goes on top before the focus is restored (that asks for a layout)');
assert.equal(body.slice(0, swap).match(/\$\("#content"\)\.className="";/g)?.length, 2, 'the view class is cleared before a swap only in the two pages that have none (rules, a shared deck of another game)');
assert(/const viewClass=viewClassNow\(\),sameView=previousDisclosureKey===disclosureKey&&/.test(body), 'heights are kept only for the same page in the same view');

// 5. The module ships: in the offline list and preloaded.
assert(read('sw.js').includes('"./row-heights.js",'), 'the offline copy includes row-heights.js');
assert(index.includes('<link rel="modulepreload" href="row-heights.js">'), 'index.html preloads row-heights.js');

console.log(`list stays put: ok (${kept.length} kinds of skipped row keep their heights across a redraw)`);
