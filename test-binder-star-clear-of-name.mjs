// Guards the star button of a binder pocket against covering the card's name.
// Seen 16 Dec 2026 in a real browser on the live site (4.3.241, signed out), 360 wide, a binder of nine real cards:
// the star's foot stood 4.34px inside the name's line. The tallest letters of a name begin 2.33px down that line, so
// the star covered the tops of the last letters of every name that reached under it: 94 pixels of "The One Ring",
// 71 of "Lightning B…", 288 over the nine pockets (pictures taken with and without the stars at three pixels a point,
// and compared). After the repair, measured the same way on this code: no pixel of any name is covered.
// The repair is for phones (to 540 wide). On a wider screen the lifted star hid the lower third of a creature's
// power and toughness (seen at 1280 wide), so there the star keeps its place: see the last block.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = f => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
const style = read('style.css'), polish = read('polish.css');
const px = (re, src, what) => { const m = re.exec(src); assert(m, 'style rule found: ' + what); return m.slice(1).map(Number); };

// The pocket, from its foot up: its own padding, the caption's foot padding, the version line, the gap, the name line.
// (style.css pads the pocket twice; the later rule, 4px, is the one in force.)
const pads = [...style.matchAll(/\n\.stash-pocket ?\{[^}]*?\bpadding: ?(\d+)px;/g)].map(m => +m[1]); assert(pads.length, 'style rule found: the pocket');
const pocketPad = pads.at(-1);
const [gap, capTop, capFoot] = px(/\n\.pocket-caption \{ display:grid; gap:(\d+)px; padding:(\d+)px \d+px (\d+)px; \}/, style, 'the caption');
const [nameSize, nameLine] = px(/\n\.pocket-caption b \{ display:block; font-size:(\d+)px; line-height:([\d.]+);/, style, 'the name line');
const [versionSize] = px(/\n\.pocket-caption small \{ font-size:(\d+)px;/, style, 'the version line');
const [, pageLine] = px(/\n  font: (\d+)px\/([\d.]+) "DM Sans"/, style, 'the page\'s line height, which the version line takes');
const nameTop = pocketPad + capFoot + versionSize * pageLine + gap + nameSize * nameLine;   // 35.35px above the pocket's inner foot
assert(Math.abs(nameTop - 35.35) < 0.01, 'premise: the name\'s line begins 35.35px above the pocket\'s inner foot (is ' + nameTop + ')');

// The star's foot. On every screen it is placed by style.css (which sets it twice; the later rule is the one in
// force). Up to 540 wide the last stylesheet lifts it.
const feet = [...style.matchAll(/\n\.pocket-star ?\{[^}]*?\bbottom: ?(\d+)px/g)].map(m => +m[1]);
assert(feet.length >= 2, 'premise: the star is placed from the pocket\'s foot');
const wideFoot = feet.at(-1);
const lift = /\n@media \(max-width: (\d+)px\) \{ \.pocket-star \{ bottom: (\d+)px; \} \}/.exec(polish);
assert(lift, 'the repair stands in the last stylesheet, for phones only');
const [reach, foot] = lift.slice(1).map(Number), into = nameTop - foot;
assert(![...polish.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|\n)\.pocket-star ?\{[^}]*?\bbottom:/g)].length, 'no rule of the last stylesheet lifts the star on every screen');
// The tallest letters begin 2.33px down the name's line (read from a picture at three pixels a point); the star's
// foot must stop a clear pixel short of them.
assert(into <= 1.3, `the star's foot stops before a name's tallest letters: it is ${into.toFixed(2)}px inside the name's line, and they begin 2.33px in`);
// It still straddles the picture's foot, as it was drawn: the picture ends above the caption's top padding.
const [starSize] = px(/\n\.pocket-star\{bottom:\d+px;right:\d+px;border-radius:\d+px;width:(\d+)px;height:\d+px;/, style, 'the star\'s size');
const pictureFoot = nameTop + capTop;
for (const f of [foot, wideFoot]) assert(f < pictureFoot && f + starSize > pictureFoot, 'the star still stands across the picture\'s foot');

// The lift must not cost a creature its numbers. Seen 16 Dec 2026 at 1280 wide, where a pocket's picture is 260.9px
// tall: with the star lifted on every screen, the lower third of "15/15" and of a planeswalker's loyalty was hidden.
// Read from that picture: the digits stand from 6.6% to 9.6% of the picture's height above its foot.
const DIGITS_FOOT = 0.066, DIGITS_TOP = 0.096;
// Measured in the browser at each width: the picture's height in a binder pocket (px), up to its cap.
const PICTURE = {344: 98.9, 360: 106.4, 390: 120.4, 430: 139, 480: 162.4, 520: 181, 521: 173.6, 530: 177.8, 540: 182.5, 541: 182.9, 546: 185.3, 560: 191.8, 599: 210, 600: 204.9, 700: 251.5, 768: 260.9, 1280: 260.9};
const oldTop = wideFoot + starSize - pictureFoot;    // how far the star's top stands above the picture's foot, where it was drawn
assert(Math.abs(oldTop - 17.65) < 0.01, 'premise: the star as drawn stands 17.65px up the picture (is ' + oldTop + ')');
assert(Object.keys(PICTURE).map(Number).some(w => w === reach), 'the lift ends at a width whose picture was measured');
// Where the star is lifted, the star as drawn already hid those digits wholly: the lift hides nothing more.
for (const [w, h] of Object.entries(PICTURE)) if (+w <= reach)
  assert(h * DIGITS_TOP <= oldTop, `at ${w} wide the digits (to ${(h * DIGITS_TOP).toFixed(1)}px up the picture) were already under the star as drawn (${oldTop.toFixed(2)}px): the lift costs nothing`);
// And it ends there: at the next width measured, the lift would cost some of those digits.
const next = Object.keys(PICTURE).map(Number).filter(w => w > reach).sort((a, b) => a - b).find(w => PICTURE[w] * DIGITS_TOP > oldTop);
assert(next && next - reach <= 6, `the lift ends close to the first width where it would hide digits (it ends at ${reach}, digits are hidden from ${next})`);
// Past that width the star keeps its drawn place, and on the largest picture it only touches the digits' feet.
const widest = Math.max(...Object.values(PICTURE));
assert(oldTop - widest * DIGITS_FOOT <= 1, `on the largest picture the star covers ${(oldTop - widest * DIGITS_FOOT).toFixed(2)}px of the digits' feet, no more than a pixel`);
assert(foot + starSize - pictureFoot - widest * DIGITS_FOOT > 4, 'premise of that check: lifted, the star would stand more than 4px into those digits');

console.log(`binder star: ok (to ${reach} wide its foot is ${into.toFixed(2)}px inside the name's line, the tallest letters begin 2.33px in; wider it keeps its place under a creature's numbers)`);
