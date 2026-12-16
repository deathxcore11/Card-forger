// Guards a fault seen on 15 Dec in the app's own pictures of the deck Power page (the app draws this page from the
// website's code): an unfinished deck has no Power yet, and its upgrade row still printed the line, as
// "Power null → null". The row now prints the Power line only when both numbers are known, the way the planned
// swaps below it already do. The exact row that showed it: Izzet Tempo, 14 of 60 cards, Lightning Bolt → Goblin Instigator.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = file => readFileSync(new URL('./' + file, import.meta.url), 'utf8');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// The row's own template, taken from the source and run with the swap that showed the fault.
function rowTemplate(file) {
  const src = read(file), start = src.indexOf('`<div class="pwp-sw pwp-own">');
  assert(start > 0, `${file}: the owned-card upgrade row is still built from a pwp-sw pwp-own template`);
  const end = src.indexOf('</div>`', start);
  assert(end > start, `${file}: the upgrade row template ends with </div>`);
  return new Function('x', 'esc', 'return ' + src.slice(start, end + '</div>`'.length));
}
const noPower = {cut: 'Lightning Bolt', add: 'Goblin Instigator', why: 'Card advantage goes from 0 to 1 (aim about 10).', before: null, after: null};
const rated = {...noPower, before: 41, after: 44};

for (const file of ['views.js', 'tcg.js']) {
  const row = rowTemplate(file);
  const missing = row(noPower, esc);
  assert(!/null|undefined/.test(missing), `${file}: an upgrade row without a Power never prints "null": ${missing}`);
  assert(!missing.includes('Power'), `${file}: an upgrade row without a Power leaves the Power line out`);
  assert(missing.includes('Lightning Bolt') && missing.includes('Goblin Instigator') && missing.includes('Card advantage goes from 0 to 1'), `${file}: the swap and its reason still show`);
  const half = row({...noPower, before: 41}, esc);
  assert(!half.includes('Power'), `${file}: one known number is not enough for a Power line`);
  const known = row(rated, esc);
  assert(known.includes('<em>Power 41 → 44</em>'), `${file}: a rated deck keeps its "Power 41 → 44" line`);
  assert(!read(file).includes('<small>${esc(x.why)}</small><em>Power ${x.before} → ${x.after}</em>'), `${file}: the unguarded Power line is gone`);
}

// The planned swaps under it already had this guard; it must stay.
assert(read('views.js').includes('${s.powerBefore != null && s.powerAfter != null ? `<small>Power ${s.powerBefore} → ${s.powerAfter}</small>` : ""}'), 'views.js: planned swaps keep their guard');

// On the same page: one rules check to fix reads "1 rules check to fix" (the app's picture read "1 rules checks to fix").
const views = read('views.js');
assert(!views.includes('${issues.length} rules checks to fix'), 'views.js: the count of rules checks takes a singular form');
assert(views.includes('${issues.length} rules check${issues.length === 1 ? "" : "s"} to fix'), 'views.js: "1 rules check to fix", "2 rules checks to fix"');

console.log('coach-power-line: ok');
