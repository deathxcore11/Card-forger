import assert from 'node:assert/strict';
import {forgeRuleLine} from './experiments/forge-proof/forge-table.mjs';
import {symbolText} from './ui.js';

// The CPU card and the inspection overlay both use this rendering path.
const line = '{T}: Add {G}. (Activate only once.)';
const html = forgeRuleLine(line);
assert.equal(html, symbolText('{T}: Add {G}. ') + '<i>(Activate only once.)</i>');
assert.equal((html.match(/onerror="this\.replaceWith\(this\.alt\)"/g) || []).length, 2,
  'both symbols retain the offline text fallback');
assert.equal(forgeRuleLine('Pay ({2/W} or {U}). (Once.)'),
  'Pay <i>' + symbolText('({2/W} or {U})') + '</i>. <i>(Once.)</i>');
assert.equal(forgeRuleLine('(<b> & {G})'), '<i>' + symbolText('(<b> & {G})') + '</i>');
assert.equal(forgeRuleLine('An unfinished (remark {W}'), symbolText('An unfinished (remark {W}'));
console.log('PASS: Forge symbol fallbacks stay intact when formatting reminder text.');
