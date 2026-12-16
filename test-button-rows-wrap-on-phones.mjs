// Guards button rows in sheets and panels on a phone.
// Seen 16 Dec 2026 in a real browser on the live site (4.3.241, signed out), 344, 360 and 390 wide:
//  - The sheet a saved copy without an exact printing opens (the exact input: "1 Sol Ring" imported by name, its tile
//    tapped): "Retry exact printing" and "Review saved copy" stood side by side, 360px of buttons in a sheet 310px wide.
//    "Review saved copy" ended at 377.2: 33px past a 344px screen, 17px past a 360px one, and the sheet scrolled sideways.
//  - "Use artwork as…" (hold a card, then that entry): "Avatar", "Profile header", "Collection banner" ended at 416 on
//    all three widths, so the last button was cut on every phone.
//  - A deck's War Chest, Opening hand: "Draw a card" ended at 347.3 on a 344px screen, and at 370.5 on 344 and 360 once a
//    hand was drawn (the first button then reads "New hand").
// A plain .actions row cannot wrap (studio standard U2: every control reachable without sideways scrolling). The three
// rows now use the site's own wrapping row, .actions.wrap. After the repair each button is whole at 344, 360 and 390 wide
// (measured the same way on this code).
// The first sheet, for that exact copy, now shows "Review saved copy" alone: with no confirmed printing on record
// "Retry exact printing" had nothing to reload and only reopened the same sheet. A copy whose printing is on record
// keeps both buttons, and they share the wrapping row.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {parseImport, previewImport, applyImport} from './confidence.js';
import {magicOwnedDetail, magicOwnedContext, magicOwnedNotice} from './magic-owned-detail.js';

const read = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
const style = read('style.css');

// The premise: a plain row keeps its buttons on one line, the wrapping row lets them fold.
const rule = sel => { const m = style.match(new RegExp('(?:^|\\n)' + sel.replace(/[.>]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); assert(m, 'style.css has the rule ' + sel); return m[1]; };
assert(/display:\s*flex/.test(rule('.actions')) && !/flex-wrap/.test(rule('.actions')), 'a plain .actions row is one line of buttons');
assert(/flex-wrap:\s*wrap/.test(rule('.actions.wrap')), '.actions.wrap folds onto a second line');
assert(/max-width:\s*100%/.test(rule('.actions.wrap > .btn')), 'a button in a wrapping row is never wider than the row');

// The row that holds a button with this action, read from the markup.
const rowOf = (html, act) => { const i = html.indexOf(`data-act="${act}"`); assert(i >= 0, 'markup has the button ' + act); const open = html.lastIndexOf('<div class="', i); return html.slice(open, html.indexOf('>', open) + 1); };

// 1. The sheet a copy saved by name only opens. The exact input, through the site's own import (confidence.js) and the
//    functions the card handler calls for a saved copy (app.js A.card: magicOwnedDetail, magicOwnedContext, magicOwnedNotice).
const draft = previewImport(parseImport('1 Sol Ring'), [], 'button-rows-1216', []);
const saved = applyImport([], {...draft, lots: draft.lots.map(({rawRows, ...lot}) => ({...lot, nameVerified: true}))}, 'append', 'pasted', () => 'lot-sol-ring');
assert.deepEqual([saved.length, saved[0].name, saved[0].set, saved[0].printingId], [1, 'Sol Ring', '', null], 'the line is saved by name only');
const owned = magicOwnedDetail({collection: saved}, saved[0].id, saved[0].name);
assert.equal(owned.status, 'blocked', 'a copy without an exact printing opens the notice, not the card');
for (const ctx of [magicOwnedContext(owned), {...magicOwnedContext(owned), anyPrinting: true}]) {
  const notice = magicOwnedNotice(ctx);
  assert(notice.includes('>Review saved copy</button>'), 'the notice offers "Review saved copy", the button that ran off the screen');
  assert.equal(rowOf(notice, 'editLot'), '<div class="actions wrap">', 'its row can wrap');
  assert(!notice.includes('Retry exact printing'), 'and it stands alone: there is no printing on record to retry');
}
// The same sheet for a copy whose printing is on record (here still loading, and then with card data that does not
// match): both buttons, sharing the wrapping row, in the same order.
const exact = [{...saved[0], id: 'lot-bolt', name: 'Lightning Bolt', set: '2X2', collectorNumber: '117', printingId: 'f29ba16f-c8fb-42fe-aabf-87089cb214a7', printingVerified: true}];
for (const candidate of [undefined, {id: exact[0].printingId, game: 'mtg', name: 'Lightning Bolt', set: '2x2', collector_number: '999', finishes: ['nonfoil']}]) {
  const found = magicOwnedDetail({collection: exact}, 'lot-bolt', 'Lightning Bolt', candidate), notice = magicOwnedNotice(magicOwnedContext(found));
  assert.equal(found.status, candidate ? 'blocked' : 'loading');
  assert(notice.includes('>Retry exact printing</button>') && notice.includes('>Review saved copy</button>'), found.status + ': the notice offers both buttons');
  assert.equal(rowOf(notice, 'editLot'), '<div class="actions wrap">', '"Retry exact printing" and "Review saved copy" share a wrapping row');
  assert.equal(rowOf(notice, 'card'), '<div class="actions wrap">');
  assert(notice.indexOf('data-act="card"') > notice.indexOf('<div class="actions wrap">') && notice.indexOf('data-act="card"') < notice.indexOf('data-act="editLot"'), 'both buttons are in that row, in the same order');
}

// 2. "Use artwork as…": up to four buttons (Avatar, Profile header, Deck cover, Collection banner).
const app = read('app.js'), sheet = app.slice(app.indexOf('<h2>Use artwork as…</h2>'));
assert(sheet.length > 100, 'app.js draws the "Use artwork as…" sheet');
for (const act of ['quickArtworkAvatar', 'quickArtworkHeader', 'quickArtworkDeckCover', 'quickArtworkBanner']) assert(sheet.indexOf(`data-act="${act}"`) > 0 && sheet.indexOf(`data-act="${act}"`) < sheet.indexOf('</div>${coverTarget'), act + ' is in the row');
assert.equal(rowOf(sheet, 'quickArtworkAvatar'), '<div class="actions wrap">', 'the artwork buttons share a wrapping row');

// 3. A deck's Opening hand: Draw 7 / New hand, Mulligan, Draw a card.
const views = read('views.js'), hand = views.slice(views.indexOf('<h3>Opening hand</h3>'));
assert(hand.length > 100, 'views.js draws the Opening hand panel');
assert.equal(rowOf(hand, 'draw7'), '<div class="actions wrap">', 'the Opening hand buttons share a wrapping row');
assert(hand.indexOf('data-act="drawOne"') < hand.indexOf('</div>', hand.indexOf('data-act="draw7"')), '"Draw a card" is in the same row');
assert(hand.includes('${hand ? "New hand" : "Draw 7"}'), 'the first button grows to "New hand" once a hand is drawn: that is the width that must fit');

// 4. The rest of the kind. Every other row that cannot wrap and holds two or more buttons is listed here with how it was
//    checked. A new one fails this test: measure it at 344px wide (the narrowest phone in range), or use .actions.wrap.
const KNOWN = {
  'app-update.js: appUpdate + appUpdateLater': 'two short labels ("Update now", "Later"): about 195px of 310',
  'app-update.js: a.btn + appUpdateLater': 'two short labels ("Download", "Not now") beside the app icon',
  'app.js: play-load reload + return': 'two short labels ("Reload", "Return")',
  'app.js: addSave + addSaveRaw + addDelete': 'the edit sheet: one button and two text links; read whole at 344 and 360 (16 Dec sweep)',
  'app.js: impPreview + impApply': 'the collection import sheet: read whole at 344 and 360 (16 Dec sweep)',
  'app.js: dImpPreview + dImpSave': 'the deck import sheet: read whole at 344 and 360 (16 Dec sweep)',
  'install.js: install + installLater': 'two short labels ("Install", "Not now")',
  'tcg.js: tRestore + tDelVersion': 'one small button and one text link',
  'views.js: openIdea + saveIdea': 'two small buttons in a card that is the full column below 640px',
  'views.js: upExport + upApply': 'two small buttons ("↓ Buy list", "Apply 3")',
  'views.js: syncChoice + syncChoice': '"Upload to my account" + "Not now" end at 315.1; the sheet\'s inner edge is 327 at 344 wide (measured 16 Dec with this markup in a real sheet; the prompt itself is behind a sign-in)',
};
const found = [];
for (const f of readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.js') && !f.startsWith('test-') && !f.includes('.test.') && f !== 'sw.js').sort()) {
  const src = read(f);
  for (let i = src.indexOf('<div class="actions">'); i >= 0; i = src.indexOf('<div class="actions">', i + 1)) {
    const body = src.slice(i, src.indexOf('</div>', i));
    const buttons = body.match(/<button\b[^>]*>|<a\b[^>]*class="btn[^>]*>|<label\b[^>]*class="btn[^>]*>/g) || [];
    if (buttons.length < 2) continue;
    found.push(f + ': ' + buttons.map(b => (b.match(/data-act="([^"]+)"/) || [])[1] || (b.match(/data-play-load="([^"]+)"/) ? 'play-load ' + b.match(/data-play-load="([^"]+)"/)[1] : '') || (b.startsWith('<a') ? 'a.btn' : 'button')).join(' + ').replace('play-load reload + play-load return', 'play-load reload + return'));
  }
}
assert.deepEqual(found.sort(), Object.keys(KNOWN).sort(), 'every button row that cannot wrap was measured on a phone, or wraps.\nNew or changed rows: ' + found.filter(k => !(k in KNOWN)).join(' | ') + '\nGone: ' + Object.keys(KNOWN).filter(k => !found.includes(k)).join(' | '));

console.log(`button rows on phones: ok (3 repaired rows wrap, ${found.length} other rows that cannot wrap are on the measured list)`);
