// Guards layout faults seen in a real browser on a phone (360 to 390 wide), 15 Dec:
// the Home meta card art credit on the eyebrow, the deck header stat box breaking labels inside
// a part, the danger disclosures in Settings losing the list-row layout, a lone red dot, a cut-off
// "Saved" stamp, a word broken in the compact collection no-art tile, the "Watch an example" link, (B8) the deck
// header's number box on the smallest phones, (B10) labels that stood on two lines beside one-line neighbours, (B11) two
// tab rows that ran off the right edge (Settings sections, the Sets page's release families), and (B12) storage sizes
// in Settings that read like mistakes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deckShell} from './deck-viewer.js';
import {savedStamp, storageSize, pendingScans} from './ui.js';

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
// B5: the value of the Settings backup line has 146px at 344 wide (a folded Fold) and 154px at 360, in 14px bold. "Saved Dec 16,
// 3:32 AM" is 150px and "Saved May 28, 12:59 PM" 159px (all four read in the browser): the stamp was cut at 344 at any hour and
// at 360 from 10 o'clock on. The stamp is the time for a save today (103px at most), the day for an earlier save this year
// (94px) and the day with its year for an older one (135px).
const when = (y, m, d, h = 0, min = 0, sec = 0) => new Date(y, m - 1, d, h, min, sec), oneSpace = (t) => t.replace(/[\u202f\u00a0]/g, ' ');
assert.equal(oneSpace(savedStamp(when(2026, 12, 16, 22, 32, 13), when(2026, 12, 16, 23, 59), 'en-US')), '10:32 PM', 'a save today shows its time, without seconds');
assert.equal(oneSpace(savedStamp(when(2026, 12, 16, 3, 32), when(2026, 12, 16, 3, 33), 'en-US')), '3:32 AM');
assert.equal(savedStamp(when(2026, 12, 15, 23, 59), when(2026, 12, 16, 0, 1), 'en-US'), 'Dec 15', 'yesterday shows its day, even two minutes later');
assert.equal(savedStamp(when(2026, 5, 28, 12, 59), when(2026, 12, 16), 'en-US'), 'May 28', 'an earlier day this year shows no time');
assert.equal(savedStamp(when(2025, 5, 28, 12, 59), when(2026, 12, 16), 'en-US'), 'May 28, 2025', 'an older save shows its year');
assert.equal(savedStamp(when(2025, 12, 16, 22, 32), when(2026, 12, 16, 22, 33), 'en-US'), 'Dec 16, 2025', 'the same day a year earlier is not today');
assert.equal(savedStamp(when(2026, 11, 16, 22, 32), when(2026, 12, 16, 22, 33), 'en-US'), 'Nov 16', 'the same day a month earlier is not today');
assert.equal(savedStamp('not a date', new Date(), 'en-US'), '');
assert(views.includes('savedStamp(st.lastSavedAt)') && views.includes("value:savedAt ? `Saved ${savedAt}` : ''"), 'the backup line still says Saved and when');
// B6
const miss = coll.split('\n').find(l => l.includes('.lot-art .img-missing {'));
assert(miss && !miss.includes('overflow-wrap: anywhere'), 'no mid-word wrap');
assert(coll.includes('.lot-art .img-missing small { display: none; }'));
// B7
assert(polish.includes('.context-guide .link{white-space:nowrap}'));
// B9: on a phone the deck's search box shares one line with the group menu and "+ Add" (deck-viewer.css, 700px and under).
// That leaves its words 90px at 360 wide, 74px at 344 (a folded Fold) and 50px at 320, because the browser also keeps room
// for the clear button while the box is empty. "Search this deck" (116px) showed as "Search this d" at 360 wide and measured
// cut up to 385 wide; "Search deck" (86px) still showed as "Search dec" at 344. The box says "Search" (48px), an empty box
// gives the clear button's room back, and the box's label still says "Search deck". Seen whole at 320, 344 and 360 wide.
assert(views.includes('placeholder="Search" data-input="deckSearch" aria-label="Search deck"'), 'the deck search box fits its word from 320 wide up');
assert(!/placeholder="Search (this )?deck"/.test(views), 'no longer wording in the deck search box');
assert(dvCss.includes('.deck-toolbar{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;margin:10px 0 8px}'), 'the one-line phone toolbar this wording was measured in');
assert(dvCss.includes('.deck-toolbar>input[type=search]:placeholder-shown::-webkit-search-cancel-button{display:none}'), 'an empty box does not keep room for the clear button');
// B10: a label on two lines where its neighbours sit on one, read in a real browser on 15 Dec 2026 (the live site, phone widths).
// Tabs that share a row in equal parts: the row is `room` wide, each tab needs `need` on one line (icon, gap and padding included).
// On the old code a tab broke its label when its equal part was narrower than its need, although the row held all of them.
const twoLinesOld = (room, gap, needs) => needs.filter(n => n > (room - gap * (needs.length - 1)) / needs.length + 0.05);
const fitsOneLine = (room, gap, needs) => needs.reduce((a, b) => a + b, 0) + gap * (needs.length - 1) <= room;
const DECKS_TABS = [97.1, 70, 110.5], AUTH_TABS = [63, 134.7];   // My decks, Ideas, Meta decks; Log in, Create account
const decksRoom = w => w - 32 - 4, authRoom = w => w - 86;          // the strip's inner width, as the browser read it (324px and 274px at 360 wide)
assert.deepEqual(twoLinesOld(decksRoom(360), 2, DECKS_TABS), [110.5], '"Meta decks" did not fit a third of the row at 360 wide');
assert.deepEqual(twoLinesOld(decksRoom(344), 2, DECKS_TABS), [110.5], 'nor at 344');
assert.deepEqual(twoLinesOld(decksRoom(390), 2, DECKS_TABS), [], 'it fits a third from 390 wide, which is why the wider walks never saw it');
assert.deepEqual(twoLinesOld(authRoom(344), 4, AUTH_TABS), [134.7], '"Create account" did not fit half of the row at 344 wide');
assert.deepEqual(twoLinesOld(authRoom(360), 4, AUTH_TABS), [], 'it fits half the row at 360');
for (const w of [320, 344, 360, 389]) { assert(fitsOneLine(decksRoom(w), 2, DECKS_TABS), `the three Decks tabs fit one line at ${w} wide`); assert(fitsOneLine(authRoom(w), 4, AUTH_TABS), `Log in and Create account fit one line at ${w} wide`); }
assert(!fitsOneLine(decksRoom(315), 2, DECKS_TABS), 'under 320 wide the Decks tabs do not fit one line, so the rule starts at 320');
const mediaRule = (css, re) => { const m = css.match(re); return m ? m[1] : null; };
assert.equal(mediaRule(polish, /@media \(min-width: (\d+)px\) \{ \.seg > button\[data-act="decksTab"\], \.auth-tabs > button \{ white-space: nowrap; \} \}/), '320', 'the tabs of the Decks page and of the account switch keep their label on one line from 320 wide');
assert(/segmented\("decksTab", tab, \[\["mine", "My decks", "decks"\], \["ideas", "Ideas", "ideas"\], \["inspiration", "Meta decks", "trophy"\]\]\)/.test(views), 'the three labels this was measured with (Magic)');
assert(/segmented\("decksTab", tab, \[\["mine", "My decks", "decks"\], \["ideas", "Ideas", "ideas"\], \["inspiration", "Meta decks", "trophy"\]\]\)/.test(read('./tcg.js')), 'and the same three in Yu-Gi-Oh! and Pokémon');
assert(views.includes('[["login","Log in"],["signup","Create account"]]') && views.includes('<nav class="auth-tabs" role="tablist"'), 'the two labels of the account switch');
// The link beside the result count: the count is a sentence and wraps, the link is a label and does not.
assert(polish.includes('.row.between > .link:is([data-act="tSaveSearch"], [data-act="dbSave"]) { flex: none; white-space: nowrap; }'), '"Save this search" stays on one line beside the count');
assert(read('./tcg.js').includes('<div class="row between"><p class="muted small" role="status">${count}</p><button class="link small" data-act="tSaveSearch">☆ Save this search</button></div>'), 'the Yu-Gi-Oh! and Pokémon row it is in');
assert(views.includes('<button class="link small" data-act="dbSave">☆ Save this search</button></div>') && views.includes('<div class="row between"><span class="muted small">${db.total.toLocaleString()} card'), 'and the Magic row');
// "Try a turn": six step buttons; the longest label ("2. Upkeep & draw") needs 126px on one line. The panel leaves the row
// the page's width less 74px (less 66px up to 380 wide, where the panel's own padding is smaller), with 6px between buttons.
// Read in the browser: 101px a button at 390 wide and 115px at 430 on the old code, three in a row; 155px and 175px now.
const style = read('./style.css');
assert(style.includes('.rule-learning .learn-step-rail { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; }'), 'three in a row is the base rule');
const smallPanelTo = +mediaRule(style, /@media \(max-width:(\d+)px\) \{\n \.rule-learning \.learn-disclosure \{ padding:16px; \}\n \.rule-learning \.learn-step-rail \{ grid-template-columns:repeat\(2,minmax\(0,1fr\)\); \}/);
assert.equal(smallPanelTo, 380, 'the small-phone rule the old layout ended at');
const stepWidth = (w, twoUpTo) => { const n = w <= twoUpTo ? 2 : 3; return (w - (w <= smallPanelTo ? 66 : 74) - 6 * (n - 1)) / n; };
assert.equal(+stepWidth(390, smallPanelTo).toFixed(1), 101.3, 'the old layout at 390 wide, as the browser read it');
assert.equal(+stepWidth(430, smallPanelTo).toFixed(1), 114.7, 'and at 430');
assert([381, 390, 412, 430, 463].every(w => stepWidth(w, smallPanelTo) < 126), 'on the old code the longest label did not fit a button from 381 to 463 wide');
const twoUpTo = Math.max(smallPanelTo, +(mediaRule(polish, /@media \(max-width: (\d+)px\) \{ \.rule-learning \.learn-step-rail \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \} \}/) || 0));
for (const w of [330, 344, 360, 380, 381, 390, 412, 430, 479, 480, 600]) assert(stepWidth(w, twoUpTo) >= 126, `a step button holds "2. Upkeep & draw" on one line at ${w} wide (it is ${stepWidth(w, twoUpTo).toFixed(1)}px, the label needs 126px)`);
assert.equal(twoUpTo, 479, 'two in a row up to 479 wide; three in a row need 480 for the longest label');
assert.equal(+stepWidth(320, twoUpTo).toFixed(1), 124, 'known: at 320 wide a button is 124px, 2px short for that one label (as before the repair)');
// B11: two tab rows ran off the right edge on a phone (read on the live site on 16 Dec 2026). Studio standard U2: every control is
// reachable without sideways scrolling on a phone.
// Settings: five sections, 12px capitals. Their words alone are 46.2, 54.2, 65.1, 58.7 (Data with its unread dot) and 33.2px wide;
// the row's inside is the page's width less 48px (312px at 360 wide). With 8px each side they need 337.4px, so "Help" read "HEL".
const consoleCss = read('./console-settings.css');
assert(consoleCss.includes('.c-settings .settings-tabs button{position:relative;flex:0 0 auto;min-width:0;min-height:48px;padding:12px 8px 13px;'), 'the Settings tabs kept their own width and 8px each side');
const SETTINGS_WORDS = [46.2, 54.2, 65.1, 58.7, 33.2], settingsRoom = w => w - 48, settingsNeed = side => SETTINGS_WORDS.reduce((a, b) => a + b, 0) + 2 * side * SETTINGS_WORDS.length;
assert.equal(+settingsNeed(8).toFixed(1), 337.4, 'what the five tabs needed, as the browser read it');
assert([344, 360, 375, 385].every(w => settingsNeed(8) > settingsRoom(w)), 'on the old code the Settings tabs ran off the row from 344 to 385 wide');
const settingsFix = polish.match(/@media \(max-width: (\d+)px\) \{ \.c-settings \.settings-tabs button \{ flex: 1 0 auto; padding-inline: (\d+)px; \} \.c-settings \.settings-tabs \.release-dot \{ margin-inline-start: (\d+)(?:px)?; \} \}/);
assert(settingsFix, 'on a narrow phone the Settings tabs share the row from a small side room, and the unread dot keeps to its word');
const [settingsTo, settingsSide, dotLead] = settingsFix.slice(1).map(Number);
// The unread dot hangs after "Data": 7px from the word (the tab's own gap) plus a 5px lead-in and 5px after it. With the tabs this
// close the lead-in left it 11.5px from DATA and 11.5px from HELP at 344 wide. Without the lead-in the Data tab is 5px narrower.
assert(read('./style.css').includes('.release-dot{display:inline-block;flex:none;width:8px;height:8px;border-radius:50%;background:#ef5261;box-shadow:0 0 0 2px var(--surface);margin-inline:5px}'), 'the dot\'s own 5px on each side');
assert.equal(dotLead, 0, 'on these phones the dot has no lead-in');
const DOT_LEAD = 5, NARROW_WORDS = SETTINGS_WORDS.map((w, i) => i === 3 ? w - (DOT_LEAD - dotLead) : w), narrowNeed = side => NARROW_WORDS.reduce((a, b) => a + b, 0) + 2 * side * NARROW_WORDS.length;
assert.equal(+narrowNeed(settingsSide).toFixed(1), 282.4, 'what the five tabs need at their small side room');
for (let w = 331; w <= settingsTo; w++) assert(narrowNeed(settingsSide) <= settingsRoom(w), `the five Settings tabs fit their row at ${w} wide`);
assert(narrowNeed(settingsSide) > settingsRoom(330), 'under 331 wide the row still scrolls');
assert(settingsNeed(8) <= settingsRoom(settingsTo + 1), 'and from the next pixel up they fit at their old 8px a side');
const settingsSideAt = w => settingsSide + (settingsRoom(w) - narrowNeed(settingsSide)) / (2 * NARROW_WORDS.length);
assert(Math.abs(settingsSideAt(settingsTo) - 8) < 0.6, 'at the top of the range the shared room comes to about the old 8px a side, so the row does not jump');
assert.deepEqual([344, 360].map(w => NARROW_WORDS.map(x => +(x + 2 * settingsSideAt(w)).toFixed(1))), [[54.9, 62.9, 73.8, 62.4, 41.9], [58.1, 66.1, 77, 65.6, 45.1]], 'the tabs\' widths at 344 and 360 wide, within a tenth of a pixel of what the browser read');
const dotGaps = w => [7 + dotLead, DOT_LEAD + 2 * settingsSideAt(w)];   // from DATA to the dot, from the dot to HELP
for (const w of [344, 360]) assert(dotGaps(w)[1] > dotGaps(w)[0] * 1.8, `at ${w} wide the dot is plainly nearer to Data than to Help`);
// Sets: four release families, each an icon (16px and a 7px gap) and a word in 11px. With the icon they are 96, 89.2, 63.4 and 61.7px
// (Magic; the middle one is 82.9px in Yu-Gi-Oh! and 84.3px in Pokémon), 2px apart, in a row whose inside is the page less 60px
// (300px at 360 wide). At 10px each side they needed 396.3px, so "All sets" lay wholly off the screen.
const setsCss = read('./sets-ui.css');
assert(setsCss.includes('.set-browser-quick>button{flex:1 0 auto;min-width:0;min-height:44px;'), 'the Sets tabs grow to fill their row, so a small side room shows only where the row is tight');
assert(setsCss.includes('padding:8px 12px;white-space:nowrap') && setsCss.includes('.set-browser-quick>button{padding:7px 10px}'), 'their old side room: 12px, 10px up to 380 wide');
assert(polish.includes('.label-ico .ico { width: 16px; height: 16px;') && /:is\(\.seg, \.set-browser-quick, nav\.tabs\) > button, \.cs-tabs > button \{\n  position: relative; z-index: 1; display: inline-flex; align-items: center; justify-content: center; gap: 7px;/.test(polish), 'a tab icon is 16px with 7px to its word');
assert(polish.includes('.cs-tabs[aria-label="Card details"] > button .label-ico { display: none; }'), 'the card page\'s tabs already go without icons on a phone');
const ICON = 16 + 7, setsRoom = w => w - 60, oldSide = w => w <= 380 ? 10 : 12;
const setsNeed = (words, side, icons) => words.reduce((a, b) => a + b, 0) - (icons ? 0 : ICON * words.length) + 2 * (words.length - 1) + 2 * side * words.length;
const FAMILIES = {mtg: [96, 89.2, 63.4, 61.7], ygo: [96, 82.9, 63.4, 61.7], ptcg: [96, 84.3, 63.4, 61.7]};
assert.equal(+setsNeed(FAMILIES.mtg, oldSide(360), true).toFixed(1), 396.3, 'what the four tabs needed at 360 wide, as the browser read it');
for (const [g, words] of Object.entries(FAMILIES)) for (const w of [344, 360, 390, 412, 430]) {
  assert(setsNeed(words, oldSide(w), true) > setsRoom(w), `${g}: on the old code the four Sets tabs ran off the row at ${w} wide`);
  const upToLast = setsNeed(words.slice(0, 3), oldSide(w), true) + 2; if (w <= 360) assert(upToLast >= setsRoom(w), `${g}: and at ${w} wide "All sets" began past the row's end, wholly out of sight`);
}
const setsFix = polish.match(/@media \(max-width: (\d+)px\) \{ \.set-browser-quick\[aria-label="Release families"\] > button \.label-ico \{ display: none; \} \.set-browser-quick\[aria-label="Release families"\] > button \{ padding-inline: (\d+)px; \} \}/);
assert(setsFix, 'on a phone the Sets tabs go without icons and share the row from a small side room');
// The same strip also builds two rows inside Play that scroll by design (13 achievement types; set formats). The first form of this
// repair reached them too, behind a sign-in where nobody had looked (found in the polish pass). It names the Sets page's row only.
assert(read('./set-browser.js').includes('<div class="set-browser-quick" role="group" aria-label="Release families"'), 'the Sets page\'s row is the one named "Release families"');
assert(read('./play-deeds-ui.js').includes('class="set-browser-quick pd-tabs" role="group" aria-label="Achievement type"') && read('./play-econ-ui.js').includes('<div class="set-browser-quick" role="group" aria-label="Format"'), 'Play\'s two rows carry other names');
assert(!/\.set-browser-quick > button(?: \.label-ico)? \{ (?:display: none|padding-inline)/.test(polish), 'no phone rule of this repair reaches every strip of that kind');
const [setsTo, setsSide] = setsFix.slice(1).map(Number);
for (const [g, words] of Object.entries(FAMILIES)) for (let w = 320; w <= setsTo; w++) assert(setsNeed(words, setsSide, false) <= setsRoom(w), `${g}: all four Sets tabs are on screen at ${w} wide`);
for (const [g, words] of Object.entries(FAMILIES)) assert(setsNeed(words, oldSide(setsTo + 1), true) <= setsRoom(setsTo + 1), `${g}: from the next pixel up the four fit with their icons`);
assert.equal(setsTo, 480, 'the same width at which the card page\'s tabs drop their icons');
// B12: Settings, Data, Storage read "0.3 MB used by this site · about 10240 MB allowed" and "0 pending · ~0.0 MB" (seen in a
// browser on 15 Dec 2026). Megabytes under 1024, gigabytes from there, and no size for nothing pending.
const MB = 1048576, appJs = read('./app.js');
assert.equal(storageSize(10240 * MB, 0), '10 GB', 'the exact allowance that read "10240 MB"');
assert.equal(storageSize(0.3 * MB), '0.3 MB', 'a small size reads as it did');
assert.equal(storageSize(512 * MB, 0), '512 MB');
assert.equal(storageSize(1023.4 * MB, 0), '1023 MB');
assert.equal(storageSize(1023.6 * MB, 0), '1 GB', 'never "1024 MB"');
assert.equal(storageSize(61035 * MB, 0), '59.6 GB', 'a phone with a large allowance');
assert.equal(storageSize(1536 * MB), '1.5 GB');
assert.equal(storageSize(undefined), '0.0 MB');
assert.equal(pendingScans(0, 2), '0 pending', 'nothing pending has no size');
assert.equal(pendingScans(3, 1.26 * MB), '3 pending · ~1.3 MB');
assert(appJs.includes('`${storageSize(s.usage)} used by this site`') && appJs.includes('` · about ${storageSize(s.quota,0)} allowed`') && appJs.includes('batch=pendingScans(scan.count,scan.chars*2)'), 'the storage panel uses these');
assert(!/toFixed\(0\)\} MB allowed|pending · ~\$\{\(scan\.chars/.test(appJs), 'and no longer writes megabytes at any size');
console.log('PASS test-hunt-1215-layout');
