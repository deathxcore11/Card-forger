// Guards the star button of a binder pocket against covering the card's name.
// Seen 16 Dec 2026 in a real browser on the live site (4.3.241, signed out), 360 wide, a binder of nine real cards:
// the star's foot stood 4.34px inside the name's line. The tallest letters of a name begin 2.33px down that line, so
// the star covered the tops of the last letters of every name that reached under it: 94 pixels of "The One Ring",
// 71 of "Lightning B…", 288 over the nine pockets (pictures taken with and without the stars at three pixels a point,
// and compared). After the repair, measured the same way on this code: no pixel of any name is covered.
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

// The star's foot: the last rule that places it wins (style.css sets it twice, the repair is in the last stylesheet).
const feet = [...(style + '\n' + polish).matchAll(/\n\.pocket-star ?\{[^}]*?\bbottom: ?(\d+)px/g)].map(m => +m[1]);
assert(feet.length >= 2, 'premise: the star is placed from the pocket\'s foot');
const foot = feet.at(-1), into = nameTop - foot;
// The tallest letters begin 2.33px down the name's line (read from a picture at three pixels a point); the star's
// foot must stop a clear pixel short of them.
assert(into <= 1.3, `the star's foot stops before a name's tallest letters: it is ${into.toFixed(2)}px inside the name's line, and they begin 2.33px in`);
assert(/\n\.pocket-star \{ bottom: \d+px; \}/.test(polish), 'the repair stands in the last stylesheet');
// It still straddles the picture's foot, as it was drawn: the picture ends above the caption's top padding.
const [starSize] = px(/\n\.pocket-star\{bottom:\d+px;right:\d+px;border-radius:\d+px;width:(\d+)px;height:\d+px;/, style, 'the star\'s size');
assert(foot < nameTop + capTop && foot + starSize > nameTop + capTop, 'the star still stands across the picture\'s foot');

console.log(`binder star: ok (its foot is ${into.toFixed(2)}px inside the name's line; the tallest letters begin 2.33px in)`);
