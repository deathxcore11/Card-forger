// Guards layout faults seen in a real browser on a phone (360 to 390 wide), 15 Dec:
// the Home meta card art credit on the eyebrow, the deck header stat box breaking labels inside
// a part, the danger disclosures in Settings losing the list-row layout, a lone red dot, a cut-off
// "Saved" stamp, a word broken in the compact collection no-art tile, the "Watch an example" link, and (B8) the deck
// header's number box on the smallest phones.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deckShell} from './deck-viewer.js';
import {savedStamp} from './ui.js';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const polish = read('./polish.css'), dvCss = read('./deck-viewer.css'), cs = read('./console-settings.css');
const views = read('./views.js'), coll = read('./collection-display.css');

// B2: the exact labels that broke at 390 wide.
const html = deckShell({game: 'mtg', source: 'mine', title: 'Boros Burn', stats: [
  {value: '60/60', label: 'cards · 15 sideboard'}, {value: '4/75', label: 'owned'},
  {value: '$103+', label: 'to finish · some unpriced'}, {value: '56', label: 'power', attrs: 'data-act="deckTab" data-id="engine"'}]});
assert(html.includes('<span class="ds-stat-part">to finish</span><span class="ds-stat-sep"> · </span><span class="ds-stat-part">some unpriced</span>'), 'label splits into parts');
assert(html.includes('<span class="ds-stat-part">cards</span><span class="ds-stat-sep"> · </span><span class="ds-stat-part">15 sideboard</span>'));
assert(html.includes('<b>4/75</b><span>owned</span>'), 'a one-part label stays plain');
const plain = s => s.replace(/<[^>]*>/g, '');
assert.equal(html.split('ds-stat-part').length, 5, 'two labels, two parts each');
assert(plain(html.slice(html.indexOf('$103+'))).startsWith('$103+to finish · some unpriced'), 'other sources still read "to finish · some unpriced"');
const evil = deckShell({game: 'mtg', source: 'mine', title: 't', stats: [{value: '1', label: 'a<b · c'}]});
assert(evil.includes('a&lt;b') && !evil.includes('a<b'), 'label with < is escaped');
// Other deck sources have no box: their markup stays exactly as it was.
const metaHtml = deckShell({game: 'mtg', source: 'meta', title: 'Boros Burn', stats: [{value: '$103+', label: 'to finish · some unpriced'}, {value: '4/75', label: 'owned'}]});
assert(metaHtml.includes('<b>$103+</b><span>to finish · some unpriced</span>'), 'meta source keeps the plain label');
assert(!metaHtml.includes('ds-stat-part'), 'no part markup outside the box');
const playHtml = deckShell({game: 'mtg', source: 'play', title: 't', stats: [{value: '60', label: 'cards · 15 sideboard'}]});
assert(playHtml.includes('<span class="ds-stat-part">cards</span><span class="ds-stat-sep"> · </span><span class="ds-stat-part">15 sideboard</span>'), 'Play decks get the parts too');
const box = ':is([data-deck-source="play"],[data-deck-source="mine"])';
assert(dvCss.includes(`.ds-hero${box} .ds-stats{`), 'stats box rule');
const boxRule = dvCss.slice(dvCss.indexOf(`.ds-hero${box} .ds-stats{`)); 
assert(boxRule.slice(0, boxRule.indexOf('}')).includes('grid-auto-columns:auto'), 'box columns take their width from content');
assert(dvCss.includes(`.ds-hero${box} .ds-stat-part{display:block}`));
assert(dvCss.includes(`.ds-hero${box} .ds-stat-sep{display:none}`));
// Seen at 768 and 1280 wide: the box has room there, so a label keeps its one line and its "·" (stacking is for narrow boxes only).
const wide = dvCss.slice(dvCss.indexOf('@media(min-width:700px){\n .ds-hero' + box + ' .ds-stat-part,'));
assert(wide.startsWith('@media(min-width:700px){'), 'wide-screen rule for the stat labels');
assert(wide.slice(0, wide.indexOf('\n}')).includes(`.ds-hero${box} .ds-stat-part,.ds-hero${box} .ds-stat-sep{display:inline}`), 'parts and separator sit in one line on a wide screen');
assert(wide.slice(0, wide.indexOf('\n}')).includes(`.ds-hero${box} .ds-stat span{white-space:nowrap}`), 'and the label cannot break inside a part');

// B8: the number box on a small phone (360 to 411 wide), measured in a real browser on 15 Dec 2026. On the code before, a
// Commander deck's header ("100/100" cards, "99/100" owned, "$1,234+ to finish · some unpriced", "power unavailable") pushed a
// word up to 5px out of its cell at 360 to 393 wide, and the price label went back onto three lines. The repair is CSS only,
// because the app reads this markup, so the rules and the markup they look for are pinned here.
const cmdr = deckShell({game: 'mtg', source: 'mine', title: 'Chishiro', stats: [
  {value: '100/100', label: 'cards'}, {value: '99/100', label: 'owned'},
  {value: '$1,234+', label: 'to finish · some unpriced', tone: 'warn'}, {value: '—', label: 'power unavailable', attrs: 'data-act="deckTab" data-id="engine"'}]});
const cells = cmdr.slice(cmdr.indexOf('class="ds-stats"'));
const cellList = cells.match(/<(?:span|button) class="ds-stat(?: [^"]*)?"[^>]*>/g) || [];
assert.equal(cellList.length, 4, 'four cells in the box');
assert(cells.startsWith('class="ds-stats"><span class="ds-stat"'), 'the cells are direct children of the box (the rules count them with >.ds-stat:nth-child)');
assert(/<button class="ds-stat" type="button"[^>]*><b>—<\/b><span>power unavailable<\/span><\/button><\/div>/.test(cells), 'the Power cell is the last cell, a button, and its label is one plain span');
assert.equal((cells.slice(0, cells.indexOf('</div>')).match(/<button/g) || []).length, 1, 'only the Power cell is a button');
assert.equal(cellList[2], '<span class="ds-stat warn" >', 'the price cell is the third cell');
assert(cells.includes('<span class="ds-stat warn" ><b>$1,234+</b><span><span class="ds-stat-part">to finish</span>'), 'and it carries the parts the fold rule looks for');
const small = dvCss.slice(dvCss.indexOf('/* The number box on a small phone (15 Dec 2026).'));
assert(small.startsWith('/* The number box on a small phone'), 'the small-phone block is in deck-viewer.css');
const pad3 = dvCss.indexOf(`@media(max-width:520px){.ds-hero${box} .ds-stat{padding:10px 3px}`);
assert(pad3 >= 0 && dvCss.indexOf('/* The number box on a small phone') > pad3, 'the small-phone rules come after the 520px padding rule (same weight, so the later one wins)');
const mediaBlock = q => { const i = small.indexOf(q + '{\n'); assert(i >= 0, 'small-phone block has ' + q); return small.slice(i, small.indexOf('\n}', i)); };
assert(mediaBlock('@media(max-width:699px)').includes(`.ds-hero${box} .ds-stats:has(>.ds-stat:nth-child(5)){grid-auto-columns:minmax(min-content,auto)}`), 'a box with five numbers never makes a cell narrower than its longest word');
assert(!mediaBlock('@media(max-width:699px)').includes('.ds-stats{grid-auto-columns:minmax'), 'the min-content floor is for five-cell boxes only: on a four-cell box it left the price label 0.2px short at 430');
assert(mediaBlock('@media(max-width:429px)').includes(`.ds-hero${box} .ds-stats:has(>.ds-stat:nth-child(3) .ds-stat-part) button.ds-stat>span{max-width:min-content}`), 'with a two-part price label in the box, "power unavailable" folds to its own two lines');
const tiny = mediaBlock('@media(max-width:411px)');
assert(tiny.includes(`.ds-hero${box} .ds-stat{padding:10px 2px}`), 'a cell gives up 1px of side padding under 412px');
assert(tiny.includes(`.ds-hero${box} .ds-stat b{font-size:clamp(16px,calc(16px + (100vw - 360px) * .0625),18px)}`), 'numbers ease from 18px to 16px, never under 16px');
assert(tiny.includes(`.ds-hero${box} .ds-stat span{font-size:clamp(10px,calc(10px + (100vw - 360px) * .03125),11px);letter-spacing:0}`), 'labels ease from 11px to 10px, never under 10px');
assert(/\n\.ds-stat\{[^}]*;min-width:0;/.test(dvCss), 'cells may shrink (min-width:0): that is why the columns start from nothing and the rules above are needed');

// B1
const mq = polish.slice(polish.lastIndexOf('@media (max-width: 599px) {'));
assert(mq.includes('#content .home-meta-card:not(.home-meta-empty) .home-meta-copy { padding-top: 34px; }'));
assert(/#content \.home-meta-stage \.home-meta-card \.community-art \.community-art-caption \{[^}]*white-space: nowrap/.test(mq));
// B3
assert(cs.includes('.c-open.account-delete>summary.c-line{display:flex'));
assert(cs.includes('.c-open.account-delete{width:auto'));
// B4
const at = views.indexOf("cHead('Install or update CardStashy')");
assert(at >= 0);
const block = views.slice(at, views.indexOf('</div>`', at));
assert(block.includes('installCardMarkup(') && !block.includes('releaseDot()'), 'no lone dot before the install card');
// B5
const s = savedStamp('2026-12-15T23:25:13Z', new Date('2026-12-16T00:00:00Z'), 'en-US');
assert(!/:\d\d:\d\d/.test(s) && s.includes('Dec 15') && s.length <= 16, s);
const old = savedStamp('2025-03-02T12:00:00Z', new Date('2026-12-16T00:00:00Z'), 'en-US');
assert(old.includes('2025') && !/\d:\d\d/.test(old), old);
assert.equal(savedStamp('not a date', new Date(), 'en-US'), '');
assert(views.includes('savedStamp(st.lastSavedAt)'));
// B6
const miss = coll.split('\n').find(l => l.includes('.lot-art .img-missing {'));
assert(miss && !miss.includes('overflow-wrap: anywhere'), 'no mid-word wrap');
assert(coll.includes('.lot-art .img-missing small { display: none; }'));
// B7
assert(polish.includes('.context-guide .link{white-space:nowrap}'));
// B9: on a phone the deck's search box shares one line with the group menu and "+ Add" (deck-viewer.css, 700px and under).
// At 360 wide that leaves it about 94px of text, and "Search this deck" showed as "Search this d". The box says what its
// label already said.
assert(views.includes('placeholder="Search deck" data-input="deckSearch" aria-label="Search deck"'), 'the deck search box fits its words on the smallest phones');
assert(!views.includes('placeholder="Search this deck"'));
assert(dvCss.includes('.deck-toolbar{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;margin:10px 0 8px}'), 'the one-line phone toolbar this wording was measured in');
console.log('PASS test-hunt-1215-layout');
