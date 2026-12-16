// The buttons under a deck's header on a phone. Found in a real browser on the live site on 16 Dec 2026 (344 to 412 wide):
// the row was kept on one line up to 700px wide, so the box under the header grew as wide as the labels and pushed the last
// button, and the Original / Budget / My cards switch under it, off the page.
//   - a meta deck at 360 wide: "Save deck | Cheapest way in | Magic Online event" made a row of 430.3px in a 326px column;
//   - a shared deck link: "Make my version | Save to Inspiration | Copy list", 417.4px in 328px;
//   - a Yu-Gi-Oh! deck of one's own: "War Chest | Export .ydk | Game Night", 339.7px in 328px (and in 312px at 344 wide);
//   - a deck the builder made: the row also holds the plan and power chips and the budget field (a full-width item), so
//     "Save deck" was 30px wide with its label spilling out and "Rebuild" ended 64px past the screen (436px on a 60-card deck).
// The label widths below were read in that browser (15px bold, the text alone). The sums they give for the old code match what
// the browser measured to a tenth of a pixel, which is the check on this file's arithmetic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deckShell} from './deck-viewer.js';

const css = readFileSync(new URL('./deck-viewer.css', import.meta.url), 'utf8');
const TEXT = {'Save deck': 74.9, 'Save draft': 75.1, 'Save adaptation': 119.4, 'Cheapest way in': 121.1, 'Magic Online event': 140.3, 'YGOPRODeck': 100.1, 'Limitless': 66.1,
  'Make my version': 122.8, 'Save to Inspiration': 136.3, 'Copy list': 64.3, 'War Chest': 76.4, 'Export .ydk': 82.5, 'Export list': 74.7, 'Game Night': 86.8, 'Share': 42.1,
  'Use deck': 67.4, 'Craft 23 now': 93.2, 'Coach this deck': 153.8};
const GAP = 10, BORDER = 2, PLATE = 28;          // the row's gap; a button's two 1px borders; the Practice plate's base (2 x 14px, no border)
const sheet = w => w - 34, page = w => w - 32;   // the column a deck sheet and a deck page leave on a phone, as the browser read them
const near = (a, b, what) => assert(Math.abs(a - b) < 0.15, `${what}: ${a.toFixed(2)} is not ${b}`);
const sum = a => a.reduce((x, y) => x + y, 0);

// ---- the markup the rules lean on -------------------------------------------------------------------------------------
const meta = deckShell({game: 'mtg', source: 'meta', title: 'Izzet Prowess', stats: [{value: '75', label: 'cards'}],
  actions: [{label: 'Save deck', primary: true}, {label: 'Cheapest way in'}, {html: '<a class="btn ghost" href="#">Magic Online event</a>'}], versions: '<div class="seg"></div>'});
assert.match(meta, /<section class="deck-hero ds-hero"[^>]* data-deck-source="meta"[^>]*>[\s\S]*<\/section>\s*<div class="ds-head">/, 'the box under the header is the header\'s next sibling, and the header names its source');
assert.match(meta, /<div class="ds-actions"><button type="button" class="btn ds-primary"[^>]*>Save deck<\/button><button type="button" class="btn ghost"[^>]*>Cheapest way in<\/button><a class="btn ghost"[^>]*>Magic Online event<\/a><\/div>/, 'the buttons are the row\'s own children, the gold one first');
assert.match(meta, /<div class="ds-versions">/, 'the switch sits in the same box, under the row');

// ---- the old code: one line whatever the labels need --------------------------------------------------------------------
// A button's natural width was its text, 10px each side (14px for the gold one) and the border.
const oldNeed = labels => sum(labels.map((l, i) => TEXT[l] + (i === 0 ? 28 : 20) + BORDER)) + GAP * (labels.length - 1);
near(oldNeed(['Save deck', 'Cheapest way in', 'Magic Online event']), 430.3, 'the meta deck row the browser measured');
near(oldNeed(['Make my version', 'Save to Inspiration', 'Copy list']), 417.4, 'the shared deck row the browser measured');
near(oldNeed(['War Chest', 'Export .ydk', 'Game Night']), 339.7, 'the Yu-Gi-Oh! own-deck row the browser measured');
for (const w of [344, 360, 390, 412]) assert(oldNeed(['Save deck', 'Cheapest way in', 'Magic Online event']) > sheet(w) + 50, `on the old code the meta deck row ran more than 50px past the column at ${w} wide`);
near(oldNeed(['Save deck', 'Cheapest way in', 'Magic Online event']) - sheet(360), 104.3, '"Magic Online event" ended this far past the column at 360 wide, as the browser read it');
assert(oldNeed(['War Chest', 'Export .ydk', 'Game Night']) > page(360) && oldNeed(['War Chest', 'Export .ydk', 'Game Night']) > page(344), 'and "Game Night" stuck out at 344 and 360 wide');

// ---- the repair, read from the stylesheet ------------------------------------------------------------------------------
const at = css.indexOf('/* The buttons under a deck\'s header on a phone (16 Dec 2026).');
assert(at > 0, 'the repair is in deck-viewer.css');
const fix = css.slice(at);
assert(at > css.indexOf('+.ds-head .ds-actions{flex-wrap:nowrap;max-width:620px}'), 'it comes after the one-row rule it corrects (equal weight, so the later one wins)');
assert(fix.includes('\n.ds-head{grid-template-columns:minmax(0,1fr)}\n'), 'the box under the header is never wider than the page');
const phone = fix.match(/@media\(max-width:(\d+)px\)\{\n \.ds-hero\[data-deck-source\]\+\.ds-head \.ds-actions\{flex-wrap:wrap\}\n \.ds-hero\[data-deck-source\]\+\.ds-head \.ds-actions>\.btn:not\(\.cs-plate\)\{min-width:auto;padding-inline:(\d+)px;flex-basis:(\d+)px\}\n \.ds-hero\[data-deck-source\]\+\.ds-head \.ds-actions>\.ds-primary:not\(\.cs-plate\)\{flex-basis:(\d+)px\}\n \.ds-hero\[data-deck-source\]\+\.ds-head \.ds-actions>\.deck-coach-action>\.btn\{min-width:auto;padding-inline:(\d+)px\}\n\}/);
assert(phone, 'on a phone the row of every source may wrap, and a button is never narrower than its label');
const [, phoneTo, PAD, BASE, BASE_GOLD, COACH_PAD] = phone.map(Number);
assert.equal(phoneTo, 700, 'the same range as the one-row rule (700px and under)');
assert.equal(COACH_PAD, PAD, 'the coach button keeps the same side room as the others');
// A button's share of the row is counted from what its old padding came to, so a row that fitted keeps its sizes.
assert.equal(BASE, 20 + BORDER, 'a plain button\'s share starts from the old 10px each side and the border');
assert.equal(BASE_GOLD, 28 + BORDER, 'the gold button\'s from the old 14px each side and the border');
const full = fix.match(/@media\(max-width:(\d+)px\)\{\n \.ds-hero:not\(\[data-deck-source="play"\],\[data-deck-source="mine"\]\)\+\.ds-head \.ds-actions:has\(>\.btn:nth-child\(3\)\)>\.ds-primary\{flex-basis:100%\}\n\}/);
assert(full, 'three long labels: the gold button takes the first line (not on a deck of one\'s own or a Play deck)');
const FULL_TO = +full[1];
assert(css.includes('.ds-actions>.deck-budget-inline{flex:1 0 100%'), 'the built deck\'s budget field is a full-width item of the row: a row that cannot wrap cannot hold it');

// ---- the row as a browser lays it out -----------------------------------------------------------------------------------
// One flex row that may wrap: an item starts from its base, is never narrower than its floor (label + side room + border), and the
// free room of a line is shared by the grow numbers. kind: 'mine' (a deck of one's own, a Play deck: the gold one grows 1.25),
// 'other' (meta, shared, wiki, built). The Practice plate has no floor (it clips), the coach button does not grow.
function row(w, col, kind, labels, {plate = false, coach = false} = {}) {
  const items = labels.map((label, i) => {
    const gold = i === 0, isCoach = coach && label === 'Coach this deck', floor = plate && gold ? 0 : TEXT[label] + 2 * PAD + BORDER;
    let base = plate && gold ? PLATE : gold ? BASE_GOLD : BASE, grow = kind === 'mine' && gold ? 1.25 : 1;
    if (isCoach) { base = floor; grow = 0; }
    if (kind === 'other' && gold && labels.length >= 3 && !coach && w <= FULL_TO) base = col;   // the first line to itself under 480 wide
    return {label, floor, base, grow, hyp: Math.max(base, floor)};
  });
  const lines = [[]];
  for (const it of items) { const line = lines[lines.length - 1]; if (line.length && sum(line.map(x => x.hyp)) + GAP * line.length + it.hyp > col + 0.01) lines.push([it]); else line.push(it); }
  for (const line of lines) {
    const frozen = new Map();
    for (let pass = 0; pass < 6; pass++) {
      const open = line.filter(x => !frozen.has(x)), room = col - GAP * (line.length - 1) - sum([...frozen.values()]) - sum(open.map(x => x.base)), grows = sum(open.map(x => x.grow)) || 1;
      let again = false;
      for (const x of open) { const got = x.base + Math.max(0, room) * x.grow / grows; if (got < x.floor - 1e-9) { frozen.set(x, x.floor); again = true; } else x.w = got; }
      if (!again) break;
    }
    for (const [x, w] of frozen) x.w = w;
  }
  return lines.map(line => line.map(x => ({label: x.label, w: x.w, floor: x.floor})));
}
const whole = (lines, col, what) => { for (const line of lines) { for (const b of line) assert(b.w >= b.floor - 0.05, `${what}: "${b.label}" has ${b.w.toFixed(1)}px, its label needs ${b.floor.toFixed(1)}px`);
  assert(sum(line.map(b => b.w)) + GAP * (line.length - 1) <= col + 0.05, `${what}: a line of the row is wider than the column`); } };
const widths = line => line.map(b => +b.w.toFixed(1));

// Rows that fitted keep their sizes to the pixel (the browser's numbers on the live site and on the repaired code are the same).
assert.deepEqual(widths(row(360, page(360), 'mine', ['Practice', 'War Chest', 'Share'], {plate: true})[0]), [118.8, 94.6, 94.6], 'Magic, a deck of one\'s own at 360 wide');
assert.deepEqual(widths(row(390, page(390), 'mine', ['Practice', 'War Chest', 'Share'], {plate: true})[0]), [130.3, 103.8, 103.8], 'and at 390');
assert.deepEqual(widths(row(390, page(390), 'mine', ['War Chest', 'Export .ydk', 'Game Night'])[0]), [131.5, 103.2, 103.2], 'Yu-Gi-Oh!, a deck of one\'s own at 390 wide');
// The rows that broke, on the phones they broke on.
for (const w of [344, 360, 390, 412, 430, 479]) {
  for (const labels of [['Save deck', 'Cheapest way in', 'Magic Online event'], ['Save draft', 'Cheapest way in', 'Magic Online event'], ['Save deck', 'Cheapest way in', 'YGOPRODeck'], ['Save deck', 'Cheapest way in', 'Limitless']]) {
    const lines = row(w, sheet(w), 'other', labels); whole(lines, sheet(w), `${labels.join(' | ')} at ${w} wide`);
    assert.deepEqual(lines.map(l => l.length), [1, 2], `${labels.join(' | ')} at ${w} wide: the gold button, then the other two on one line`);
    near(lines[0][0].w, sheet(w), 'the gold button fills its line');
  }
  const shared = row(w, page(w), 'other', ['Make my version', 'Save to Inspiration', 'Copy list']); whole(shared, page(w), `a shared deck at ${w} wide`);
  assert.deepEqual(shared.map(l => l.length), [1, 2], `a shared deck at ${w} wide: two lines`);
  for (const labels of [['War Chest', 'Export .ydk', 'Game Night'], ['War Chest', 'Export list', 'Game Night'], ['Use deck', 'Craft 23 now', 'Copy list']]) {
    const lines = row(w, page(w), 'mine', labels); whole(lines, page(w), `${labels.join(' | ')} at ${w} wide`);
    assert.equal(lines.length, 1, `${labels.join(' | ')} at ${w} wide: a deck of one's own and a Play deck keep their one row`);
  }
  const mine = row(w, page(w), 'mine', ['Practice', 'War Chest', 'Share'], {plate: true}); whole(mine, page(w), `Practice | War Chest | Share at ${w} wide`); assert.equal(mine.length, 1, `Magic, a deck of one's own at ${w} wide: one row`);
  const budget = row(w, sheet(w), 'other', ['Save adaptation', 'Magic Online event']); whole(budget, sheet(w), `Budget at ${w} wide`); assert.equal(budget.length, 1, `Budget's two buttons stay side by side at ${w} wide`);
  const built = row(w, sheet(w), 'other', ['Save deck', 'Coach this deck'], {coach: true}); whole(built, sheet(w), `a built deck at ${w} wide`); assert.equal(built.length, 1, `a built deck at ${w} wide: Save deck and the coach share a line`);
}
// As the browser read the repaired rows.
assert.deepEqual(widths(row(360, sheet(360), 'other', ['Save deck', 'Cheapest way in', 'Magic Online event'])[1]), [158, 158], 'a meta deck at 360 wide: the two plain buttons halve their line');
assert.deepEqual(widths(row(344, sheet(344), 'other', ['Save deck', 'Cheapest way in', 'Magic Online event'])[1]), [145.7, 154.3], 'at 344 wide the long label takes what it needs');
assert.deepEqual(widths(row(360, page(360), 'mine', ['War Chest', 'Export .ydk', 'Game Night'])[0]), [110.7, 96.5, 100.8], 'Yu-Gi-Oh!, a deck of one\'s own at 360 wide');
assert.deepEqual(widths(row(344, page(344), 'mine', ['War Chest', 'Export .ydk', 'Game Night'])[0]), [94.7, 96.5, 100.8], 'and at 344');
assert.deepEqual(widths(row(360, sheet(360), 'other', ['Save deck', 'Coach this deck'], {coach: true})[0]), [148.2, 167.8], 'a built deck at 360 wide');
// From 480 wide the three long labels have their one row again.
for (const w of [480, 600, 700]) { const lines = row(w, sheet(w), 'other', ['Save deck', 'Cheapest way in', 'Magic Online event']); whole(lines, sheet(w), `a meta deck at ${w} wide`); assert.equal(lines.length, 1, `a meta deck at ${w} wide: one row`); }
assert.equal(FULL_TO, 479, 'the gold button has its own line up to 479 wide');
// Narrower than any phone in range (320 wide): the row wraps rather than run off the page.
{ const lines = row(320, page(320), 'mine', ['War Chest', 'Export .ydk', 'Game Night']); whole(lines, page(320), 'a Yu-Gi-Oh! own deck at 320 wide'); assert.equal(lines.length, 2, 'at 320 wide the third button goes to a second line'); }

// ---- "Retry prices" in the price line ----------------------------------------------------------------------------------
assert(fix.includes('\n.ds-retry{white-space:nowrap}\n'), '"Retry prices" stays on one line');
assert(fix.includes('@media(max-width:699px){.ds-stat:has(>.ds-retry){flex-wrap:wrap}.ds-stat>.ds-retry{margin-left:0}}'), 'and goes under the sentence, flush with it, where the line has no room for both');
const cost = deckShell({game: 'mtg', source: 'meta', title: 't', stats: [{cls: 'ds-cost', value: '$1,978+', label: 'to finish · 2 cards without a price', more: '<button class="link ds-retry" data-act="provenRetry">Retry prices</button>'}]});
assert.match(cost, /<span class="ds-stat ds-cost" ><b>\$1,978\+<\/b><span>to finish · 2 cards without a price<\/span><button class="link ds-retry"[^>]*>Retry prices<\/button><\/span>/, 'the link is the price line\'s own child, after the sentence');
// Plan and Power on a 60-card deck the builder made (seen in the repaired row at 344 and 360 wide, flagged in the polish pass):
// beside its four chips the POWER label left "Max" alone on a third line. The chips are 69.3, 80.1, 68.6 and 56px, 8px apart
// (298px); with the label beside them they need 351.6px, and the sheet's row is the screen less 34px.
const expJs = readFileSync(new URL('./deck-experience.js', import.meta.url), 'utf8'), styleCss = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
assert(expJs.includes('`<div class="deck-budget-quick" role="group" aria-label="${label}"><span>${label}</span>${items.map('), 'a chip row is a label and then its chips');
assert(styleCss.includes('.deck-budget-quick{display:flex;flex-wrap:wrap;align-items:center;gap:8px;flex:1 1 100%}'), 'the chip row wraps, 8px apart');
const POWER_CHIPS = [69.3, 80.1, 68.6, 56], PLAN_CHIPS = [63.9, 86, 73.9], CHIP_GAP = 8, POWER_LABEL = 45.6, PLAN_LABEL = 33.4;
const chipsWide = chips => sum(chips) + CHIP_GAP * (chips.length - 1), beside = (label, chips) => label + CHIP_GAP + chipsWide(chips);
near(chipsWide(POWER_CHIPS), 298, 'the four Power chips on one line');
near(beside(POWER_LABEL, POWER_CHIPS), 351.6, 'the Power label and its chips on one line');
near(beside(PLAN_LABEL, PLAN_CHIPS), 281.2, 'the Plan label and its chips on one line');
const orphanTo = Math.ceil(beside(POWER_LABEL, POWER_CHIPS) + 34) - 1;      // the widest screen whose row cannot hold the label and four chips
assert.equal(orphanTo, 385, 'on the old code "Max" stood alone up to 385 wide');
for (const w of [344, 360, 384]) assert(beside(POWER_LABEL, POWER_CHIPS.slice(0, 3)) <= sheet(w) && beside(POWER_LABEL, POWER_CHIPS) > sheet(w), `old code at ${w} wide: three Power chips beside the label and the fourth alone under them`);
const above = css.match(/@media\(max-width:(\d+)px\)\{\.ds-actions>\.deck-budget-quick>span\{flex-basis:100%\}\}/);
assert(above, 'on narrow phones the Plan and Power labels stand above their chips');
const ABOVE_TO = +above[1];
assert(ABOVE_TO >= orphanTo, 'at every width where the label would push a chip off its line');
assert(ABOVE_TO - orphanTo <= 6, 'and no wider than that: at 390 wide the label sits beside its chips, as it does on the live site');
assert(beside(POWER_LABEL, POWER_CHIPS) <= sheet(ABOVE_TO + 1), 'from the next pixel up the label and its four chips share one line, as before');
for (let w = 332; w <= ABOVE_TO; w++) assert(chipsWide(POWER_CHIPS) <= sheet(w) && chipsWide(PLAN_CHIPS) <= sheet(w), `the chips of each row share one line at ${w} wide`);
assert(chipsWide(POWER_CHIPS) > sheet(331), 'under 332 wide the row is too narrow for the four Power chips, and one wraps as before');
console.log('PASS test-deck-header-row-on-phones');
