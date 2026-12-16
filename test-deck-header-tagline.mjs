// Guards the deck header's tag line on a phone. Measured in a real browser at 360 and 390 wide on 15 Dec 2026 for every format
// name of the three games (115 header variants): "My deck · Yu-Gi-Oh! · Advanced (TCG)" wrapped with the "·" starting the
// second line (76 of 115 at 360, 37 at 390), tags ran under the menu button at 360, a wrapped status was a centred blob, and
// the "Incomplete draft" note ran 9 to 15px off the screen. The repair is CSS only, because the app reads this markup, so this
// test pins the rules and the markup.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deckShell} from './deck-viewer.js';

const css = readFileSync(new URL('./deck-viewer.css', import.meta.url), 'utf8');
const BOX = '.ds-hero:is([data-deck-source="play"],[data-deck-source="mine"])';
// The last rule for a selector, with the at-rule it sits in.
const last = sel => { const i = css.lastIndexOf(sel + '{'); assert(i >= 0, 'rule exists: ' + sel); const m = css.lastIndexOf('@media', i);
  return {i, body: css.slice(i + sel.length + 1, css.indexOf('}', i)), media: css.slice(m, css.indexOf('{', m))}; };
const decl = (body, d) => body.split(';').map(s => s.trim()).includes(d);

// The name column keeps its own width, so nothing in it can run under the menu button.
const id = last(`${BOX} .deck-hero-id`);
assert.equal(id.media, '@media(max-width:520px)', 'phone only');
assert(decl(id.body, 'grid-template-columns:minmax(0,1fr)'), 'the name column cannot grow with its widest tag');

// A line never starts with the separator: every tag carries it just outside its own box on the left, where the gap between two
// things on one line is. At a line's start that place lies past the line's left edge, and the line clips it.
const line = last(`${BOX} .deck-hero-eyebrow`);
assert.equal(line.media, '@media(max-width:520px)', 'phone only');
assert(decl(line.body, '--ds-sep:21px') && decl(line.body, 'column-gap:var(--ds-sep)') && decl(line.body, 'overflow-x:clip'), 'the line gives the width back and clips the strip');
const gate = css.lastIndexOf('@supports (overflow-x:clip){@media(max-width:520px){');
assert(gate >= 0 && gate < line.i && !css.slice(gate, line.i).includes('}}'), 'the clipped layout only where the browser can clip one axis');
const tag = last(`${BOX} .deck-hero-eyebrow .chip`);
assert(decl(tag.body, 'position:relative'), 'the separator is placed from its own tag');
// 16 Dec 2026, real browser, 344 / 360 / 390 wide, the same 115 variants: while the separator sat inside the tag's box and the
// tag was pulled left by its width, the first tag of every line reached 21px past the line's edge, and the dark backing the
// glass theme gives a tag was cut square there (115 of 115 variants). A tag's box now holds only its words.
assert(!/margin-left/.test(tag.body), 'no tag is pulled past the line\'s edge, so its backing keeps its round end');
assert(decl(tag.body, 'white-space:normal'), 'a tag wider than the whole column wraps instead of running under the menu button');
const sep = last(`${BOX} .deck-hero-eyebrow .chip+.chip::before`);
assert(css.slice(0, sep.i).trimEnd().endsWith(`${BOX} .deck-hero-eyebrow .chip::before,`), 'the first tag carries a separator too, so every line start is cut the same way');
for (const d of ['content:"·"', 'position:absolute', 'top:0', 'right:calc(100% + 4px)', 'width:calc(var(--ds-sep) - 4px)', 'margin:0', 'text-align:center']) assert(decl(sep.body, d), 'separator box: ' + d);
assert(sep.i > gate, 'the separator box belongs to the clipped layout');
// Wider screens keep the rule they had.
assert(css.includes(`${BOX} .deck-hero-eyebrow .chip+.chip::before{content:"·";margin:0 7px;color:#aab0bd}`), 'the wide-screen separator is untouched');

// A status that has to wrap stays inside the column and keeps a tidy shape.
const pill = last(`${BOX} .deck-hero-eyebrow .review-badge`);
assert.equal(pill.media, '@media(max-width:520px)');
for (const d of ['max-width:100%', 'border-radius:17px', 'text-align:start', 'text-wrap:balance']) assert(decl(pill.body, d), 'status pill: ' + d);
assert(/\.review-badge\s*\{[^}]*min-height:\s*34px/.test(readFileSync(new URL('./style.css', import.meta.url), 'utf8')), '17px is half of the pill height, so a one-line pill looks as before');

// The "Incomplete draft" note stays on the screen.
const pop = last('.ds-hero .ds-note-pop');
assert.equal(pop.media, '@media(max-width:520px)');
assert(decl(pop.body, 'width:min(320px,calc(100vw - 118px))'), 'the note is no wider than the room right of its tag');

// The markup the app reads is unchanged: one "My deck" tag, one "Game · Format" tag, the status, in that order.
const html = deckShell({game: 'ygo', source: 'mine', title: 'Angelechy · Original', badge: 'My deck',
  format: '<span class="chip dark">Yu-Gi-Oh! · Advanced (TCG)</span>',
  legality: '<button class="review-badge ok" data-act="tIssues" data-deck="d1">✓ Legal in Advanced (TCG)</button>',
  stats: [{value: '40', label: 'main · 15 extra'}]});
assert(html.includes('<p class="deck-hero-eyebrow"><span class="chip dark ds-badge">My deck</span><span class="chip dark">Yu-Gi-Oh! · Advanced (TCG)</span><button class="review-badge ok" data-act="tIssues" data-deck="d1">✓ Legal in Advanced (TCG)</button></p>'), 'tag line markup is what the app reads');
console.log('deck header tag line: ok');
