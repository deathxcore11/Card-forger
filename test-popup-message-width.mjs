// Guards the width of a pop-up message (the note that rises from the foot of the screen) on a phone.
// Seen 16 Dec 2026 in a real browser on the live site (4.3.241, signed out), 360 wide, with real actions on a pasted
// list: no message was ever wider than half the screen, though its own rule allows the screen less 24px (336px).
//  - "−1 Counterspell" with its Undo button (Collection, remove one of two): a 193px box, the words on two lines.
//  - "−1 Lightning Bolt" with Undo: a 180px box, three lines.
//  - "Binder saved. Owned quantities are unchanged.": a 180px box, three lines.
//  - "Removed from the cover.": a 179px box, two lines.
// The cause: the message is centred from the middle of the screen (left: 50%, then pulled back by half its width),
// and a box placed that way sizes itself in the room to the right of that point, which is half the screen.
// After the repair, measured the same way on this code: 209px and 215px on one line, 336px on two lines, 202px on one.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
const style = read('style.css'), polish = read('polish.css'), settings = read('settings-theme.css');

// The premise: centred from the middle of the screen, allowed the screen less 24px, and its words may wrap.
const base = (/(?:^|\n)#toast \{\n([^}]*)\}/.exec(style) || [])[1] || '';
assert(/position: fixed; left: 50%;/.test(base) && /transform: translate\(-50%, 20px\);/.test(base), 'premise: the message is centred from the middle of the screen');
assert(style.includes('\n#toast.show { opacity: 1; transform: translate(-50%, 0); }'), 'premise: and stays centred while it shows');
const late = (/(?:^|\n)#toast\{([^}]*)\}/.exec(style) || [])[1] || '';
assert(/max-width:min\(520px,calc\(100vw - 24px\)\);/.test(late) && /white-space:normal;/.test(late), 'premise: it may be as wide as the screen less 24px, and its words may wrap');
assert(style.includes('\n#toast { display: flex; align-items: center; gap: 12px; }') && /\.toast-undo \{ flex: 0 0 auto;/.test(style), 'premise: the words and the Undo button share a row, and the button keeps its size');

// The repair: the message takes the width its words need (up to that max-width), not what half the screen leaves it.
assert(/(?:^|\n)#toast \{ width: max-content; \}/.test(polish), 'a pop-up message takes the width its words need, up to its max-width');
// Nothing after it in the last stylesheet sizes the message's own box again. A rule counts when the thing it dresses
// is the message itself (its selector ends in "#toast"), not a piece inside it, and when it sets width or max-width
// (min-width is not a size of its own).
const after = polish.slice(polish.search(/(?:^|\n)#toast \{ width: max-content; \}/) + 10).replace(/\/\*[\s\S]*?\*\//g, '');
const resized = [...after.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, sel, body]) => sel.split(',').some(one => /#toast(?:[.:[][^\s>+~]*)?$/.test(one.trim())) && /(?:^|;)\s*(?:max-)?width\s*:/.test(body))
  .map(([, sel]) => sel.trim());
assert.deepEqual(resized, [], 'no later rule sets another width on the message\'s own box');
// The check itself must be able to see such a rule, and must leave a piece inside the message alone.
const sees = css => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].some(([, sel, body]) => sel.split(',').some(one => /#toast(?:[.:[][^\s>+~]*)?$/.test(one.trim())) && /(?:^|;)\s*(?:max-)?width\s*:/.test(body));
assert(sees('#toast { width: 50%; }') && sees('@media (max-width: 400px) { .x, #toast.show { color: red; max-width: 10px } }'), 'the check sees a rule that sizes the message');
assert(!sees('#toast > span { min-width: 0; overflow-wrap: anywhere; }') && !sees('#toast { min-width: 0; }') && !sees('#toast .toast-undo { width: 60px; }'), 'and leaves a piece inside the message, and min-width, alone');

// A word too long for the box breaks inside it, under 360 wide only. Seen at 344 wide: "−1 Asmoranomardicadaistinaculdacar"
// (a real card, one word of 31 letters) beside Undo did not fit the 320px box, so the Undo button stood 7px out through
// the box's edge. Breaking the word at every width split it over three lines at 360, where no label may break inside a
// word (studio/standards.md U1); from 360 the 336px box holds it whole on its own line, Undo 9px inside the box's edge
// (both seen 16 Dec 2026 on this code).
const breakRule = /(?:^|\n)@media \(max-width: (\d+(?:\.\d+)?)px\) \{ #toast > span \{ min-width: 0; overflow-wrap: anywhere; \} \}/.exec(polish);
assert(breakRule, 'the words of a message may break inside a word that does not fit, so Undo stays inside the box');
assert(+breakRule[1] < 360 && +breakRule[1] >= 359, 'only under 360 wide: from 360 no label breaks inside a word');
assert(!/(?:^|\n)#toast > span \{[^}]*overflow-wrap/.test(polish), 'no rule breaks a message\'s words inside a word at every width');
assert(/#toast>span \{flex:1;min-width:0;overflow-wrap:anywhere;/.test(style), 'premise: the scanner\'s message already breaks such a word');

// The two places that give their message a width of their own keep it: their selectors outrank the plain "#toast".
assert(settings.includes('\n.settings-dialog #toast {left:24px;right:24px;bottom:18px;width:auto;max-width:520px;margin-inline:auto;transform:translateY(20px);'), 'the Settings dialog sizes its own message, from both edges');
assert(style.includes('\nbody[data-view="scan"] #app:has(.scan-workspace.is-camera) > #toast {position:relative;left:auto;bottom:auto;transform:none;opacity:1;display:none;flex:none;align-self:center;width:calc(100% - 2 * var(--gutter));max-width:720px;'), 'the scanner sizes its own message');

console.log('pop-up message width: ok (a message takes the width its words need, up to the screen less 24px)');
