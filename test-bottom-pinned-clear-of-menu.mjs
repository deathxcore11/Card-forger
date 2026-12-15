// Guards everything pinned to the bottom of the screen against the bottom menu. Measured in a real browser on the live code on
// 15 Dec 2026: the menu shows up to 1199px wide, but the pop-up message sat 18px from the bottom at every width and hid
// Collection, Search and Decks for about four seconds (a tap on Collection was swallowed). From 701 to 1199 the Collection
// selection tray stuck behind the menu, from 900 to 1199 the Compare tray lay on it, and a friend's challenge letter lay on it
// up to 1199. With a tray up the message also covered the tray's buttons. The repair is CSS only, so this test pins the rules.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
const style = read('style.css'), polish = read('polish.css'), play = read('play-menu.css'), index = read('index.html'), feedback = read('feedback-layer.js');

// 1. The menu's own breakpoint.
assert(style.includes('@media(max-width:1199px){.topbar>.top-nav{display:none}.bottom-nav{display:grid}'), 'the bottom menu must still show up to 1199px: if the menu\'s breakpoint moves, every pinned rule below must move with it');
assert(play.includes('@media(min-width:1200px){.play-nav{display:none!important}}'), 'Play\'s own menu must still hide from 1200px: if the menu\'s breakpoint moves, every pinned rule below must move with it');

// 2. polish.css loads last.
const links = [...index.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map(m => (m[0].match(/href="([^"]+)"/) || [])[1]);
assert(links.length > 0 && links[links.length - 1] === 'polish.css', 'polish.css must be the last stylesheet in index.html, the pinned rules win only because it loads last');

// 3. The rules in polish.css: every occurrence of a selector, its body, and the at-rule that encloses it ('' when none).
const enclosing = i => { let depth = 0;
  for (let k = i - 1; k >= 0; k--) {
    if (polish[k] === '}') depth++;
    else if (polish[k] === '{') { if (depth === 0) { const s = Math.max(polish.lastIndexOf('}', k - 1), polish.lastIndexOf(';', k - 1), polish.lastIndexOf('*/', k - 1) + 1) + 1;
        return polish.slice(s, k).trim(); } depth--; }
  }
  return ''; };
const all = sel => { const out = []; let from = 0;
  for (;;) { const i = polish.indexOf(sel + '{', from); if (i < 0) break;
    // a real rule starts at the beginning of a line or after "{" or "}"
    const before = polish.slice(0, i).trimEnd().slice(-1);
    if (i === 0 || before === '' || before === '}' || before === '{' || before === '/' || polish[i - 1] === '\n' || polish[i - 1] === ' ') out.push({i, body: polish.slice(i + sel.length + 1, polish.indexOf('}', i)), media: enclosing(i)});
    from = i + 1; }
  return out; };
const one = (sel, media, body) => { const r = all(sel); assert.equal(r.length, 1, `exactly one rule for ${sel}`);
  assert.equal(r[0].media, media, `${sel} must sit in ${media || 'no at-rule'}`); assert.equal(r[0].body.trim(), body, `${sel} body`); return r[0]; };
const nav = 'calc(var(--nav-h) + env(safe-area-inset-bottom) + 14px)';
one('body:where(:not([data-view="scan"]):not(.practice-table-open)) :where(#app)>#toast', '@media(max-width:1199px)', `bottom:${nav}`);
one('body:where(:not(.practice-table-open)) .cs-challenge-letter', '@media(max-width:1199px)', `bottom:${nav}`);
one('.batch-tray', '@media(min-width:701px) and (max-width:1199px)', 'bottom:calc(var(--nav-h) + env(safe-area-inset-bottom) + 18px)');
one('.compare-tray', '@media(min-width:900px) and (max-width:1199px)', 'bottom:calc(90px + env(safe-area-inset-bottom))');
const expectList = (sel, want) => { const r = all(sel); assert.equal(r.length, want.length, `${sel}: ${want.length} rules`);
  want.forEach(([media, body], n) => { assert.equal(r[n].media, media, `${sel} rule ${n + 1} must sit in ${media || 'no at-rule'}`); assert.equal(r[n].body.trim(), body, `${sel} rule ${n + 1} body`); });
  for (let n = 1; n < r.length; n++) assert(r[n].i > r[n - 1].i, `${sel}: the narrower rule comes later`); };
expectList('body:has(:where(#content) .batch-tray) :where(#app)>#toast', [
  ['', 'bottom:94px'], ['@media(max-width:1199px)', 'bottom:calc(var(--nav-h) + env(safe-area-inset-bottom) + 94px)'], ['@media(max-width:700px)', 'bottom:218px']]);
expectList('body.choosing-compare :where(#app)>#toast', [
  ['', 'bottom:112px'], ['@media(max-width:1199px)', 'bottom:calc(env(safe-area-inset-bottom) + 178px)']]);

// 4. The rules these depend on are still in style.css.
assert(style.includes('bottom:max(18px,env(safe-area-inset-bottom));pointer-events:none}'), 'the plain message rule keeps bottom:max(18px,env(safe-area-inset-bottom)): a message inside a sheet or dialog keeps this place');
for (const s of ['body:has(.scan-workspace.is-grid) #toast', 'body:has(.scan-grid-error) #toast', 'body:has(.scan-select-bar.is-open) #toast']) assert(style.includes(s), 'the Scan screen keeps its own message rule: ' + s);
assert(/\.batch-tray \{ position:sticky; bottom:18px;/.test(style), '.batch-tray keeps bottom:18px as its base');
assert(/@media\(max-width:700px\) \{[^\n]*\.batch-tray \{ bottom:100px; \}/.test(style), '.batch-tray keeps bottom:100px inside @media(max-width:700px) (the message\'s 218px is 100px + the tray\'s two rows + a gap)');
assert(/\.compare-tray \{ position:fixed; z-index:45; bottom:calc\(90px \+ env\(safe-area-inset-bottom\)\);/.test(style), '.compare-tray keeps bottom:calc(90px + env(safe-area-inset-bottom)) as its base');

// 5. The message is still mounted where the CSS expects it.
assert(feedback.includes("el.id==='toast'&&host===document.body?(document.getElementById('app')||host):host"), 'feedback-layer.js must still put the message on #app for the main page');

console.log('bottom-pinned-clear-of-menu: ok');
