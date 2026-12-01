// Trick test hooks, from the address only (?trick=<id> or #trick=<id>, ?special=inf or #special=inf); with neither, nothing here runs.
// trick=<id>: ONE quiet line of text at the top of the view, the move's name, a dot, its input. It brightens for a moment when that exact move registers (the sim's 'trick' event). No box, no panel.
// special=inf: the Special meter is kept full.
// The table maps an id to the sim's own trick name (src/sim/ride.js: FLIPS, GRABS, GRINDS, SPECIALS and the named moves) and to its input on a pad and on touch.
// Pad words are the skate layout's (src/core/padmap.js): Ollie the bottom face button, Flip the left, Grab the right, Grind the top, Spin the two bumpers, Revert the left trigger, Special both bumpers or the right stick pressed.
const DIR = { up: 'stick up', right: 'stick right', down: 'stick down', left: 'stick left' };
const row = (name, pad, touch, match) => ({ name, pad, touch: touch || pad, match: match || (n => n === name) });
export const TRICKS = {
  'flip-up': row('Impossible', 'Flip + ' + DIR.up + ', in the air'), 'flip-right': row('Heelflip', 'Flip + ' + DIR.right + ', in the air'), 'flip-down': row('Pop Shuvit', 'Flip + ' + DIR.down + ', in the air'), 'flip-left': row('Kickflip', 'Flip (or Flip + ' + DIR.left + '), in the air'),
  'flip-double': row('Double Flip', 'Flip, then Flip again before the first one ends'),
  'grab-up': row('Nosegrab', 'hold Grab + ' + DIR.up + ', in the air; let go before landing'), 'grab-right': row('Indy', 'hold Grab + ' + DIR.right + ', in the air; let go before landing'), 'grab-down': row('Method', 'hold Grab + ' + DIR.down + ' on the way up; let go before landing'), 'grab-left': row('Melon', 'hold Grab (or Grab + ' + DIR.left + '), in the air; let go before landing'),
  'grind-none': row('50-50', 'Grind beside a rail, stick let go; it counts when the grind ends'), 'grind-up': row('Nosegrind', 'Grind beside a rail with the ' + DIR.up + '; it counts when the grind ends'), 'grind-down': row('5-0', 'Grind beside a rail with the ' + DIR.down + '; it counts when the grind ends'), 'grind-side': row('Boardslide', 'Grind beside a rail with the stick left or right; it counts when the grind ends'),
  'move-manual': row('Manual', 'with a combo open, on the ground: flick the stick up then down (or down then up), or press Revert (left trigger)', 'with a combo open, on the ground: flick the stick up then down (or down then up), or press REVERT'),
  'move-revert': row('Revert', 'Revert (left trigger; right trigger in the air) just before touching down from a drop', 'REVERT just before touching down from a drop'),
  'move-spin': row('Spin', 'hold a bumper in the air (or the stick hard left or right with no forward); half a turn or more, landed', 'stick hard left or right in the air, no forward; half a turn or more, landed', n => / Spin$/.test(n)),
  'move-wallride': row('Wall Ride', 'in the air at speed, meet a tall wall at a glancing angle (auto grind off: hold Grind)'),
  'move-wallplant': row('Wallplant', 'Ollie during a wall ride'),
  'move-slamdrop': row('Slam Drop', 'Grab + ' + DIR.down + ' on the way down'),
  'move-powerslide': row('Powerslide', 'Grab on the ground (with the stick back: the 180 slide)', null, n => n === 'Powerslide' || n === 'Powerslide 180'),
  'special-flip': row('Deck Shuffle', 'meter full: stick up then down, then Flip (or both bumpers, or the right stick pressed)', 'meter full: stick up then down, then FLIP (or SPECIAL)'),
  'special-grab': row('Tableflip', 'meter full: stick up then down, then Grab'),
  'special-grind': row('Seal Grind', 'meter full, on a grind: stick up then down, then Grind (or both bumpers)', 'meter full, on a grind: stick up then down, then GRIND (or SPECIAL)'),
};
// { trick: an id of the table or null, special: true for special=inf }
export function parseTrickTest(search, hash) {
  const s = String(search || ''), h = String(hash || ''), m = /[?&]trick=([a-z0-9-]+)/.exec(s) || /^#(?:.*&)?trick=([a-z0-9-]+)/.exec(h), sp = /[?&]special=inf\b/.test(s) || /^#(?:.*&)?special=inf\b/.test(h);
  return { trick: m && TRICKS[m[1]] ? m[1] : null, special: sp };
}
export const trickLine = (id, touch) => { const T = TRICKS[id]; return T ? T.name + ' · ' + (touch ? T.touch : T.pad) : ''; };
export const trickHit = (id, name) => { const T = TRICKS[id]; return !!(T && T.match(String(name))); };
// the page's side: the one line. Returns { hit(name) } or null with no trick asked for.
export function mountTrickLine(doc, id, touch) {
  if (!TRICKS[id]) return null; const el = doc.createElement('div'); el.textContent = trickLine(id, touch);
  el.style.cssText = 'position:fixed;left:0;right:0;top:9%;z-index:40;text-align:center;font:600 14px/1.2 system-ui,sans-serif;color:#fff;opacity:.38;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,.7);transition:opacity .9s ease-out';
  doc.body.appendChild(el); let timer = 0;
  return { el, hit(name) { if (!trickHit(id, name)) return false; el.style.transition = 'none'; el.style.opacity = '1'; clearTimeout(timer); timer = setTimeout(() => { el.style.transition = 'opacity .9s ease-out'; el.style.opacity = '.38'; }, 450); return true; } };
}
