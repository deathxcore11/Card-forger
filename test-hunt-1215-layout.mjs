// Guards layout faults seen in a real browser on a phone (360 to 390 wide), 15 Dec:
// the Home meta card art credit on the eyebrow, the deck header stat box breaking labels inside
// a part, the danger disclosures in Settings losing the list-row layout, a lone red dot, a cut-off
// "Saved" stamp, a word broken in the compact collection no-art tile, and the "Watch an example" link.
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
console.log('PASS test-hunt-1215-layout');
