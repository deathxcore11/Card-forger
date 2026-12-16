// Guards a pop-up message against rising under the finger that has just pressed.
// Seen 16 Dec 2026 in a real browser (the hunt's own branch, signed out, 360x800, a pasted list of 18 real cards in
// Compact view): two quick taps on a row's minus button at 222,689. The first tap took one copy off and its message
// rose to 72,655-288,721, with its Undo button at 211,668-271,708, under the finger. The second tap landed on Undo
// and put the copy back: four copies stayed four. (The message was lifted off the bottom menu by this hunt's first
// round, so this exact fault was never released; a message takes taps while it shows, style.css "#toast.show".)
// After the repair, seen the same way: the message shows under the header, and both taps count.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');

// The page's press listener is caught as the module loads, the way the browser registers it.
const listeners = [];
const hadDocument = 'document' in globalThis, oldDocument = globalThis.document;
globalThis.document = {addEventListener: (type, fn, options) => listeners.push({type, fn, options})};
const {coversTap, notePress, messageAtTop, TAP_FRESH_MS, TAP_REACH} = await import('./feedback-layer.js');
if (hadDocument) globalThis.document = oldDocument; else delete globalThis.document;

// 1. The exact input: the press, and the box the message rose to.
const BOX = {left: 72, top: 655, right: 288, bottom: 721}, TAP = {x: 222, y: 689, at: 1000};
assert.equal(coversTap(BOX, TAP, 1400), true, 'the message of the first tap rises onto the spot pressed 0.4 seconds before');
assert.equal(coversTap(BOX, TAP, TAP.at), true, 'and onto a spot pressed this instant');
assert.equal(coversTap(BOX, TAP, TAP.at + TAP_FRESH_MS), true, 'a press stays fresh for the whole of its time');
assert.equal(coversTap(BOX, TAP, TAP.at + TAP_FRESH_MS + 1), false, 'an older press is not a finger still at work there');
assert.equal(coversTap(BOX, TAP, TAP.at - 1), false, 'a press from the future (a clock that went back) is not trusted');
assert.equal(coversTap(BOX, {...TAP, y: 300}, 1400), false, 'a press far up the page leaves the message where it rises');
assert.equal(coversTap(BOX, {...TAP, y: BOX.bottom + TAP_REACH}, 1400), true, 'a finger covers its reach: a press just under the box counts');
assert.equal(coversTap(BOX, {...TAP, y: BOX.bottom + TAP_REACH + 1}, 1400), false, 'one pixel past that reach does not');
assert.equal(coversTap(BOX, {...TAP, x: BOX.left - TAP_REACH}, 1400), true, 'the reach holds to the left');
assert.equal(coversTap(BOX, {...TAP, x: BOX.right + TAP_REACH + 1}, 1400), false, 'and ends to the right');
assert.equal(coversTap(BOX, {...TAP, y: BOX.top - TAP_REACH - 1}, 1400), false, 'and above');
assert.equal(coversTap(null, TAP, 1400), false, 'no box, no answer');
assert.equal(coversTap(BOX, null, 1400), false, 'no press, no answer');
assert(TAP_FRESH_MS >= 1000 && TAP_FRESH_MS <= 3800, 'a press counts for at least a second (two quick taps) and no longer than a message shows');
assert(TAP_REACH >= 20 && TAP_REACH <= 44, 'a finger\'s reach is about half a 44px control');

// 2. The page: a message on the main page, read as it starts to rise (20px under its resting place).
const RISE = 20;
const rect = (top, bottom, left = BOX.left, right = BOX.right) => ({left, right, top, bottom, width: right - left, height: bottom - top});
const node = (over = {}) => ({parentElement: {id: 'app'}, getBoundingClientRect: () => rect(BOX.top + RISE, BOX.bottom + RISE), ...over});
class Matrix { constructor(text) { const m = /^matrix\(([^)]+)\)$/.exec(text || ''); this.m42 = m ? +m[1].split(',')[5] : 0; } }
const view = (over = {}) => ({innerHeight: 800, DOMMatrixReadOnly: Matrix,
  getComputedStyle: () => ({position: 'fixed', transform: `matrix(1, 0, 0, 1, -108, ${RISE})`, ...over.style}), ...over.view});
const press = (x, y, at, own = false) => notePress({clientX: x, clientY: y, target: {closest: sel => own && sel === '#toast' ? {} : null}}, at);

assert.equal(messageAtTop(node(), {view: view(), now: 0}), false, 'before any press the message rises from the foot');

// The page's own listener is the one that records a press, and it hears it before anything on the page can stop it.
const down = listeners.filter(l => l.type === 'pointerdown');
assert.equal(down.length, 1, 'the page listens for presses once');
assert.equal(down[0].options?.capture, true, 'it hears a press before the page\'s own handlers (which may stop it)');
assert.equal(down[0].options?.passive, true, 'and never holds up scrolling');
const realNow = globalThis.performance.now();
down[0].fn({clientX: TAP.x, clientY: TAP.y, target: {closest: () => null}});
assert.equal(messageAtTop(node(), {view: view(), now: realNow + 300}), true, 'the exact input, through the page\'s listener: the message goes to the top');

press(TAP.x, TAP.y, 1000);
assert.equal(messageAtTop(node(), {view: view(), now: 1400}), true, 'the exact input: the message goes to the top');
assert.equal(messageAtTop(node(), {view: view(), now: 1000 + TAP_FRESH_MS + 1}), false, 'a message that shows long after the press rises from the foot');
assert.equal(messageAtTop(node({parentElement: {id: 'sheet'}}), {view: view(), now: 1400}), false, 'a message inside a sheet or dialog is not moved');
assert.equal(messageAtTop(node({parentElement: null}), {view: view(), now: 1400}), false, 'nor one that is not on the page');
assert.equal(messageAtTop(node(), {view: view({style: {position: 'relative'}}), now: 1400}), false, 'the scanner\'s message is part of its page and is not moved');
assert.equal(messageAtTop(node({getBoundingClientRect: () => rect(96, 162)}), {view: view(), now: 1400}), false, 'a message that already shows at the top stays as it is');
assert.equal(messageAtTop(node({getBoundingClientRect: () => rect(0, 0, 0, 0)}), {view: view(), now: 1400}), false, 'a message with no box is not asked');
// The rise: the box is read 20px low. A press above the box as read, inside the reach of where it comes to rest, counts.
press(TAP.x, BOX.top - TAP_REACH + 2, 2000);
assert.equal(messageAtTop(node(), {view: view(), now: 2100}), true, 'the place a message comes to rest counts, not only where it starts to rise');
assert.equal(messageAtTop(node(), {view: view({style: {transform: 'none'}}), now: 2100}), false, 'premise of that check: without the rise the same press is out of reach');
// A browser that cannot read the rise still answers from the box as read.
press(TAP.x, TAP.y, 3000);
assert.equal(messageAtTop(node(), {view: view({view: {DOMMatrixReadOnly: class { constructor() { throw new Error('no matrix'); } }}}), now: 3100}), true, 'with no matrix reader the box as read still answers');
// A press on the message itself (its Undo button) is answered where the message stood.
press(240, 688, 4000, true);
assert.equal(messageAtTop(node(), {wasTop: false, view: view(), now: 4100}), false, 'Undo pressed at the foot is answered at the foot');
assert.equal(messageAtTop(node(), {wasTop: true, view: view(), now: 4100}), true, 'Undo pressed at the top is answered at the top');
assert.equal(messageAtTop(node(), {wasTop: true, view: view(), now: 4000 + TAP_FRESH_MS + 1}), false, 'but only while that press is fresh');
// A message the page already shows at the top (a page with a bar pinned at its foot) is not asked, even when the press
// was made right there: it is not rising from the foot.
press(222, 130, 5000);
assert.equal(messageAtTop(node({getBoundingClientRect: () => rect(96, 162)}), {view: view(), now: 5100}), false, 'a message already at the top is not moved, even under a press there');

// 3. The message is asked each time it shows, in this order: its old place is read, the class is taken off with
// "show" (so the box is read where a message rises from), "show" goes on, and only then is the answer put on.
const app = read('app.js');
const fn = (/\nfunction toast\(text, \{ undo = false \} = \{\}\) \{\n([\s\S]*?)\n\}\n/.exec(app) || [])[1] || '';
assert(fn, 'the message function is found in app.js');
const at = text => { const i = fn.indexOf(text); assert(i >= 0, 'the message function has: ' + text); return i; };
const wasTop = at('const wasTop = t.classList.contains("toast-top");'), off = at('t.classList.remove("show", "toast-top");'), flush = at('void t.offsetWidth;'),
  on = at('t.classList.add("show");'), asked = at('t.classList.toggle("toast-top", messageAtTop(t, { wasTop }));');
assert(wasTop < off && off < flush && flush < on && on < asked, 'old place read, class off, layout, show, then the answer: in that order');
assert(/import \{[^}]*\bmessageAtTop\b[^}]*\} from '\.\/feedback-layer\.js';/.test(app), 'app.js takes the question from feedback-layer.js');
assert(read('feedback-layer.js').includes("el.id==='toast'&&host===document.body?(document.getElementById('app')||host):host"), 'premise: a message on the main page is a child of #app');

// 4. The class moves the message under the header, and no other rule that places a message outweighs it.
const index = read('index.html');
const sheets = [...index.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map(m => (m[0].match(/href="([^"?]+)/) || [])[1]).filter(f => f && !f.startsWith('assets/'));
assert(sheets.at(-1) === 'polish.css', 'premise: polish.css is the last stylesheet');
const polish = read('polish.css');
const TOP = 'html body:not([data-view="scan"]):not(.practice-table-open) #app > #toast.toast-top';
assert(polish.includes(`\n${TOP} { bottom: auto; top: calc(env(safe-area-inset-top) + 76px); }`), 'the class puts the message under the header, the place it has on pages with a bar pinned at the foot');
assert(polish.includes(':is(.pl-startbar,.sticky-summary,.sticky-bar)) :where(#app)>#toast{bottom:auto;top:calc(env(safe-area-inset-top) + 76px)}'), 'premise: that is the same place');
// A selector's weight: ids, then classes, attributes and pseudo-classes, then element names.
const split = list => { const out = []; let depth = 0, from = 0; [...list].forEach((ch, i) => { if (ch === '(' || ch === '[') depth++; else if (ch === ')' || ch === ']') depth--; else if (ch === ',' && !depth) { out.push(list.slice(from, i)); from = i + 1; } }); out.push(list.slice(from)); return out.map(s => s.trim()).filter(Boolean); };
const heavier = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const weight = sel => { const w = [0, 0, 0]; let i = 0; const word = () => { const m = /^[\w-]+/.exec(sel.slice(i)); i += m ? m[0].length : 0; return m ? m[0] : ''; };
  while (i < sel.length) { const ch = sel[i];
    if (ch === '#') { i++; word(); w[0]++; }
    else if (ch === '.') { i++; word(); w[1]++; }
    else if (ch === '[') { i = sel.indexOf(']', i) + 1; w[1]++; }
    else if (ch === ':') { const element = sel[i + 1] === ':'; i += element ? 2 : 1; const name = word(); let inner = null;
      if (sel[i] === '(') { let depth = 0, k = i; do { if (sel[k] === '(') depth++; else if (sel[k] === ')') depth--; k++; } while (depth > 0); inner = sel.slice(i + 1, k - 1); i = k; }
      if (element) w[2]++;
      else if (name === 'where') { /* weighs nothing */ }
      else if (['is', 'not', 'has'].includes(name)) { const best = split(inner).map(weight).sort(heavier).at(-1) || [0, 0, 0]; best.forEach((n, k) => { w[k] += n; }); }
      else w[1]++; }
    else if (/[a-zA-Z]/.test(ch)) { word(); w[2]++; }
    else i++; }
  return w; };
assert.deepEqual(weight(TOP), [2, 3, 2], 'the weight of the rule that moves a message to the top');
assert.deepEqual(weight('body:has(:where(#content) :is(.pl-startbar,.sticky-summary,.sticky-bar)) :where(#app)>#toast'), [1, 1, 1], 'the weight reader counts :has, :is and :where as a browser does');
assert.deepEqual(weight('body[data-view="scan"] #app:has(.scan-workspace.is-camera) > #toast'), [2, 3, 1], 'and the scanner\'s own rule');
// Every rule, in every stylesheet, whose subject is the message itself and that sets where it stands from top or foot.
const placing = [];
for (const file of sheets) { const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, sels, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { if (!/(?:^|;)\s*(?:top|bottom|inset|inset-block)\s*:/.test(body)) continue;
    for (const one of split(sels.trim())) if (/#toast(?:[.:[][^\s>+~]*)?$/.test(one)) placing.push({file, sel: one, important: /(?:^|;)\s*(?:top|bottom|inset|inset-block)\s*:[^;]*!important/.test(body)}); } }
assert(placing.length >= 15, `premise: the rules that place a message are found (${placing.length})`);
assert.equal(placing.filter(r => r.sel === TOP).length, 1, 'the rule that moves a message to the top is written once');
assert.deepEqual(placing.filter(r => r.important).map(r => r.sel), [], 'no rule places a message with !important (that would outweigh every selector)');
// The scanner's own rules are out of its way by name; of the rest, none may weigh as much.
const rivals = placing.filter(r => r.sel !== TOP && heavier(weight(r.sel), weight(TOP)) >= 0);
assert.deepEqual(rivals.map(r => `${r.file}: ${r.sel}`), [], 'no other rule that places a message weighs as much as the one that moves it to the top');
assert(/:not\(\[data-view="scan"\]\)/.test(TOP) && /:not\(\.practice-table-open\)/.test(TOP) && /#app > #toast/.test(TOP), 'the scanner and a practice table keep their own places, and a message inside a sheet or dialog is not reached');
// A message takes taps while it shows: that is why its place matters.
assert(read('style.css').includes('#toast.show{pointer-events:auto}'), 'premise: a message takes taps while it shows');

console.log(`message not under the tap: ok (${placing.length} rules place a message; the one that moves it to the top outweighs them all)`);
