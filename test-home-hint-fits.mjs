// Regression, 15 Dec 2026 (bug hunt): on a 360-wide phone Home's rotating search hint read "What are the top Standard Meta d…".
// The field there is 326px wide with 22px of padding on each side, so 282px for text, and the browser keeps about 15px of that
// for the clear button. The hint is 295px wide in the field's own font. Yu-Gi-Oh! Home had one too ("How does a Synchro Summon
// work?", 269px), and a long card name of the player's own does the same. Since the repair a hint that does not fit its field
// is passed over, and the plain prompt stays when none fits.
//
// The exact inputs: the field as the browser reported it at 360 wide, and the width of every hint in the field's font
// (normal 400 16px "DM Sans"), read with the browser's own text measure on 15 Dec 2026. The three widest are the ones the
// browser itself called cut when they were typed into the field.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { hintRoom, pickHint, hintPool, startSearchHints, SEARCH_PROMPT, CLEAR_ROOM } = await import('./search-hints.js');
const WIDTHS = {
  "Akki Lavarunner // Tok-Tok, Volcano Born": 298.7, "What are the top Standard Meta decks?": 295.2,
  "How does a Synchro Summon work?": 268.9, "How does chain resolution work?": 243.2, "How many Prize cards do I take?": 238.3,
  "Cards that support Spellcasters": 235.8, "Best green Commander decks": 223.6, "Find a card or ask a question…": 221.9,
  "Ash Blossom & Joyous Spring": 217.9, "Budget Blue-Eyes deck ideas": 215.7, "What is a Rule Box Pokémon?": 215.5,
  "Cards that pair with Sol Ring": 208.9, "Mono-red aggro under $50": 202.7, "Best Trainers for a fire deck": 201.8,
  "Is this card Standard legal?": 199.4, "Sheoldred, the Apocalypse": 198.9, "Budget Pikachu deck ideas": 198.6,
  "What is the Forbidden list?": 198.3, "Build a Dark Magician deck": 197.7, "Exodia the Forbidden One": 192.4,
  "Top Meta decks right now": 189.8, "Build a budget Elves deck": 188.9, "Top Standard Meta decks": 188.7,
  "Is my deck Modern legal?": 187.3, "Build a Charizard ex deck": 185.7, "How does trample work?": 183.1,
  "Blue-Eyes White Dragon": 179.4, "Ragavan, Nimble Pilferer": 175.8, "How does retreat work?": 175.4,
  "Red-Eyes Black Dragon": 171.6, "Infinite Impermanence": 165.9, "Best hand traps to run": 165.4,
  "Swords to Plowshares": 161.2, "Craterhoof Behemoth": 160.6, "Dockside Extortionist": 157.4, "Professor's Research": 152.6,
  "What does ward do?": 152.4, "Atraxa, Grand Unifier": 152.2, "Called by the Grave": 145.6, "Accesscode Talker": 138.1,
  "Baronne de Fleur": 124.8, "Rayquaza VMAX": 118.5, "Monster Reborn": 117.8, "Umbreon VMAX": 116.8, "Snake-Eye Ash": 110.8,
  "Llanowar Elves": 107.5, "Kashtira Fenrir": 105.9, "Dark Magician": 103.7, "Gholdengo ex": 101.7, "Rhystic Study": 101.7,
  "Lightning Bolt": 100.9, "Thoughtseize": 98.5, "The One Ring": 97.8, "Counterspell": 94.6, "Pot of Greed": 93.6,
  "Gardevoir ex": 93.4, "Cyclonic Rift": 93.2, "Dragapult ex": 93.2, "Charizard ex": 91.6, "Miraidon ex": 85.3,
  "Rare Candy": 85.2, "Black Lotus": 84.1, "Maxx \"C\"": 63.1, "Mewtwo": 62, "Sol Ring": 58, "Pikachu": 57.3, "Mew ex": 55.4,
  "Lugia V": 54, "Raigeki": 51.4, "Eevee": 44, "Iono": 31.9,
};
const FIELD_360 = { box: 326, paddingLeft: 22, paddingRight: 22, border: 0, textRoom: 282, clearButton: 15 };
const OWNED_LONG = 'Akki Lavarunner // Tok-Tok, Volcano Born'; // a real 40-letter card name, the longest the pool takes
const CUT_AT_360 = ['Akki Lavarunner // Tok-Tok, Volcano Born', 'What are the top Standard Meta decks?', 'How does a Synchro Summon work?'];

// The room the rule may allow at 360 wide: the 282px for text less 20px for the clear button (the browser really keeps 15px).
const room360 = 262, real360 = FIELD_360.textRoom - FIELD_360.clearButton;
assert.deepEqual(Object.keys(WIDTHS).filter((t) => WIDTHS[t] > real360).sort(), [...CUT_AT_360].sort(), 'the three hints the browser called cut');

// 1. The rotation itself, on a stand-in for the page: the field as measured, the browser's text measure from the table.
function page({ game, width, owned = [] }) {
  const field = { dataset: { homeSearch: game }, value: '', placeholder: SEARCH_PROMPT, hidden: false,
    classList: { add() {}, remove() {} }, getClientRects: () => [{}], getBoundingClientRect: () => ({ width }) };
  const measured = [];
  const doc = { hidden: false, activeElement: null, defaultView: { getComputedStyle: () => ({ paddingLeft: '22px', paddingRight: '22px', borderLeftWidth: '0px', borderRightWidth: '0px', fontStyle: 'normal', fontWeight: '400', fontSize: '16px', fontFamily: '"DM Sans"' }) },
    createElement: (tag) => { assert.equal(tag, 'canvas'); return { getContext: () => ({ font: '', measureText: (t) => { measured.push(t); assert(t in WIDTHS, `a width is known for "${t}"`); return { width: WIDTHS[t] }; } }) }; },
    querySelector: (sel) => (sel === 'input[data-home-search]' ? field : null), addEventListener: (type, fn) => { doc.on = { type, fn }; } };
  field.ownerDocument = doc;
  const real = { setInterval: globalThis.setInterval, setTimeout: globalThis.setTimeout, now: performance.now };
  let tick = null, clock = 0; const shown = [];
  globalThis.setInterval = (fn) => { tick = fn; return { unref() {} }; };
  globalThis.setTimeout = (fn) => { fn(); return 0; };
  performance.now = () => clock;
  try {
    startSearchHints({ ownedNames: () => owned, root: doc });
    for (let i = 0; i < 120; i++) { clock += 4200; tick(); shown.push(field.placeholder); }
  } finally { globalThis.setInterval = real.setInterval; globalThis.setTimeout = real.setTimeout; performance.now = real.now; }
  return { shown, field, doc, measured };
}
for (const game of ['mtg', 'ptcg', 'ygo']) {
  const all = hintPool(game, [OWNED_LONG]);
  assert(all.includes(OWNED_LONG), 'the pool takes a 40-letter card name of the player\'s own');
  const { shown } = page({ game, width: FIELD_360.box, owned: [OWNED_LONG] });
  const hints = new Set(shown.slice(1));
  for (const t of hints) assert(WIDTHS[t] <= real360, `${game} at 360 wide: "${t}" (${WIDTHS[t]}px) is shown although the field leaves ${real360}px`);
  for (const t of CUT_AT_360) assert(!hints.has(t), `${game} at 360 wide: "${t}" is passed over`);
  for (const t of all.filter((x) => WIDTHS[x] <= room360)) assert(hints.has(t), `${game} at 360 wide: "${t}" fits and is still shown`);
  assert(!hints.has(SEARCH_PROMPT), `${game}: with hints that fit, the rotation does not fall back to the plain prompt`);
  // On a wide field every hint shows, the long ones too.
  const wide = new Set(page({ game, width: 600, owned: [OWNED_LONG] }).shown.slice(1));
  for (const t of all) assert(wide.has(t), `${game} on a wide field: "${t}" is shown`);
}
// A field too narrow for any hint keeps the plain prompt, and focusing the field brings the plain prompt back.
{
  const { shown, field, doc } = page({ game: 'mtg', width: 120 });
  assert(shown.every((t) => t === SEARCH_PROMPT), 'no hint fits a 120px field: the plain prompt stays');
  field.placeholder = 'Sol Ring'; assert.equal(doc.on.type, 'focusin'); doc.on.fn({ target: { ...field, matches: () => true, set placeholder(v) { field.placeholder = v; } } });
  assert.equal(field.placeholder, SEARCH_PROMPT);
}
// A browser that cannot measure shows every hint, as before the repair.
{
  const field = { dataset: { homeSearch: 'mtg' }, value: '', placeholder: SEARCH_PROMPT, classList: { add() {}, remove() {} }, getClientRects: () => [{}], getBoundingClientRect: () => ({ width: 326 }),
    ownerDocument: { defaultView: { getComputedStyle: () => ({}) }, createElement: () => ({ getContext: () => null }) } };
  const doc = { hidden: false, activeElement: null, querySelector: () => field, addEventListener() {} };
  const real = { setInterval: globalThis.setInterval, setTimeout: globalThis.setTimeout, now: performance.now }; let tick = null, clock = 0; const shown = new Set();
  globalThis.setInterval = (fn) => { tick = fn; return { unref() {} }; }; globalThis.setTimeout = (fn) => { fn(); return 0; }; performance.now = () => clock;
  try { startSearchHints({ root: doc }); for (let i = 0; i < 60; i++) { clock += 4200; tick(); shown.add(field.placeholder); } }
  finally { globalThis.setInterval = real.setInterval; globalThis.setTimeout = real.setTimeout; performance.now = real.now; }
  assert(shown.has('What are the top Standard Meta decks?'), 'without a text measure the rotation is unchanged');
}
// 2. The room: never more than the browser really leaves, so nothing that passes can be cut.
assert.equal(hintRoom({ width: FIELD_360.box, paddingLeft: FIELD_360.paddingLeft, paddingRight: FIELD_360.paddingRight }), room360);
assert.equal(hintRoom({ width: 136, paddingLeft: 14, paddingRight: 14, borderLeft: 1, borderRight: 1 }), 136 - 30 - CLEAR_ROOM, 'padding and border both come off');
assert(room360 <= real360, `the room the rule allows (${room360}px) is within what the browser leaves (${real360}px)`);
assert(CLEAR_ROOM >= FIELD_360.clearButton, 'the clear button\'s room is covered');
assert(WIDTHS['What are the top Standard Meta decks?'] > room360, 'the hint that was cut does not fit');
assert(WIDTHS[SEARCH_PROMPT] <= room360, 'the plain prompt fits a 360-wide phone');
assert.deepEqual(Object.keys(WIDTHS).filter((t) => WIDTHS[t] > room360).sort(), [...CUT_AT_360].sort(), 'and no other hint is passed over at 360 wide');

// 3. Picking: a hint that does not fit is passed over; with none that fits the answer is empty (the plain prompt stays).
{
  const pool = ['What are the top Standard Meta decks?', 'Sol Ring', 'How does trample work?'];
  assert.equal(pickHint(() => pool.shift(), (t) => WIDTHS[t] <= room360), 'Sol Ring');
  assert.deepEqual(pool, ['How does trample work?'], 'only the hints up to the one shown were drawn');
  let asked = 0; assert.equal(pickHint(() => { asked++; return 'What are the top Standard Meta decks?'; }, () => false), '');
  assert(asked > 1 && asked <= 80, 'it stops asking');
  assert.equal(pickHint(() => undefined, () => true), '', 'an empty pool gives nothing');
}

// The field still ends a too-long typed search with an ellipsis, and the app's own copy of the pool is untouched.
const polish = fs.readFileSync(new URL('./polish.css', import.meta.url), 'utf8');
assert(polish.includes('input[data-home-search] { text-overflow: ellipsis; }'));
assert.equal(hintPool('mtg', []).length, 23, 'the pool itself still holds every Magic hint (the app reads it)');
console.log(`PASS: Home's search hints fit their field (${Object.keys(WIDTHS).length} real hint widths; ${CUT_AT_360.length} passed over at 360 wide, every other hint still shown).`);
