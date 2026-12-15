// Guards a real fault seen in a browser: in Light theme the art glow behind a card page (.cs-bleed)
// darkened downwards with no Light rules, so the dark text on the first panels sat on a dark backdrop;
// and the War Chest button on Decks was pale gold on white.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const polish = readFileSync(new URL('./polish.css', import.meta.url), 'utf8');
const style = readFileSync(new URL('./style.css', import.meta.url), 'utf8');

const darkAt = polish.indexOf('#sheetBody > .cs-bleed::after { content: "";');
const lightHead = ':root[data-theme="light"] #sheetBody > .cs-bleed::after';
const lightAt = polish.indexOf(lightHead);
assert(darkAt >= 0, 'dark cs-bleed::after rule exists');
assert(lightAt > darkAt, 'Light cs-bleed::after rule exists and comes after the dark rule');
const lightRule = polish.slice(lightAt, polish.indexOf('}', lightAt));
assert(lightRule.includes('#f6f9fd'), 'Light gradient fades to the sheet light colour');
assert(!lightRule.includes('#0a0b10'), 'Light gradient has no dark stop');

for (const sel of ['.cs-bleed-glow > :is(img, .pk-crop)', '.frost .cs-bleed-fit']) {
  const at = polish.indexOf(':root[data-theme="light"] #sheetBody > .cs-bleed > ' + sel);
  assert(at >= 0, 'Light rule exists for ' + sel);
  const rule = polish.slice(at, polish.indexOf('}', at));
  const b = Number(/brightness\(([\d.]+)\)/.exec(rule)?.[1]);
  assert(b >= 1, sel + ' does not darken in Light (brightness ' + b + ')');
}

const wc = style.match(/:root\[data-theme="light"\] \.wc-open\{[^}]*\}/)?.[0];
assert(wc, 'Light rule for .wc-open exists');
assert(wc.includes('color:#674407'), 'War Chest button uses the dark gold text in Light');

const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
assert(contrast('#674407', '#ffffff') >= 4.5, 'new colour reads on white');
assert(contrast('#e8ce87', '#ffffff') < 2, 'the old pale gold on white is the fault');
console.log('PASS test-light-theme-contrast');
