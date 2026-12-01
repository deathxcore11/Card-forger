// Controller map (owner 29 Nov 2026: controller support on the Thor, Bluetooth pads and PC, the skate-game layout he sent, "context sensitive ... a good
// smart system", played best on a controller). Pure: a Gamepad-shaped object in, the game's command out, so it is unit-tested without a browser.
// Standard mapping, by position: 0 bottom face, 1 right face, 2 left face, 3 top face, 4 L1, 5 R1, 6 L2, 7 R2, 8 Select, 9 Start, 10 L3, 11 R3, 12..15 d-pad.
//
// On the card (the skate layout):           On foot (the duelist only steps off for menus and gates):
//   bottom   ollie (hold to load the pop)      bottom  jump
//   left     flip                              right   dash
//   right    grab (down + grab in the air: Slam Drop)    R1  slide
//   top      ACTION when something answers it (open, talk, enter, buy; hold for gates and shrines), else grind
//   L1 / R1  spin left / right; both at once: the special
//   L2       revert and manual                 top or left  ACTION
//   R2       boost (spends the charge) on the ground; in the air the revert, at a park lip the Transfer (the sim reads it: src/sim/ride.js)
//   d-pad    steers and picks trick directions when the stick is at rest
//   R3       the special
//   left stick ride, right stick camera, Start pause, Select map (src/core/padnav.js). Triggers count from half pressure.
export const DEAD = 0.18, TRIG = 0.5;
export const BTN = { BOTTOM: 0, RIGHT: 1, LEFT: 2, TOP: 3, L1: 4, R1: 5, L2: 6, R2: 7, SELECT: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT_D: 14, RIGHT_D: 15 };
const dead = v => (Math.abs(v) < DEAD ? 0 : v);
// ctx: { riding, layout ('skate' | 'onfoot'), actionNear (something within reach answers the action button), was: { action } (edge memory, kept by the caller) }
export function padToCommand(p, cmd, ctx) {
  const btn = i => { const b = p.buttons && p.buttons[i]; return !!b && (b.pressed || (b.value || 0) >= TRIG); };
  const lx = dead((p.axes && p.axes[0]) || 0), ly = dead((p.axes && p.axes[1]) || 0);
  if (lx || ly) { cmd.r = lx; cmd.f = -ly; }
  else if (ctx.riding && ctx.layout !== 'onfoot') { const dx = (btn(BTN.RIGHT_D) ? 1 : 0) - (btn(BTN.LEFT_D) ? 1 : 0), dy = (btn(BTN.UP) ? 1 : 0) - (btn(BTN.DOWN) ? 1 : 0); if (dx || dy) { const k = dx && dy ? 0.7071 : 1; cmd.r = dx * k; cmd.f = dy * k; } }       /* on the card the d-pad steers and picks trick directions like the stick */
  const was = ctx.was || (ctx.was = {});
  if (ctx.riding && ctx.layout !== 'onfoot') {
    const top = btn(BTN.TOP), act = top && !!ctx.actionNear, l1 = btn(BTN.L1), r1 = btn(BTN.R1), both = l1 && r1;
    cmd.jump = cmd.jump || btn(BTN.BOTTOM); cmd.flip = cmd.flip || btn(BTN.LEFT); cmd.grab = cmd.grab || btn(BTN.RIGHT);
    cmd.grind = cmd.grind || (top && !act);       /* the top button grinds unless something here answers it: then it acts */
    cmd.use = cmd.use || (act && !was.action); cmd.hold = cmd.hold || act; was.action = act;
    if (!both) cmd.spin = (r1 ? 1 : 0) - (l1 ? 1 : 0) || cmd.spin;
    cmd.special = cmd.special || both || btn(BTN.R3);
    cmd.revert = cmd.revert || btn(BTN.L2);
    if (btn(BTN.R2)) { cmd.dash = true; cmd.kb = true; }       /* boost: the sim reads dash with kb as the card boost, never as a flip */
  } else {
    cmd.jump = cmd.jump || btn(BTN.BOTTOM); cmd.dash = cmd.dash || btn(BTN.RIGHT); cmd.slide = cmd.slide || btn(BTN.R1); cmd.spin = (btn(BTN.R2) ? 1 : 0) - (btn(BTN.L1) ? 1 : 0) || cmd.spin;
    const a = btn(BTN.LEFT) || btn(BTN.TOP); cmd.use = cmd.use || (a && !was.action); cmd.hold = cmd.hold || a; was.action = a;
  }
  return cmd;
}
// Which face labels the pad wears, from its id: the action button is drawn as the top face in that family's own mark.
export function padFamily(id) { const s = String(id || '').toLowerCase();
  if (/054c|dualsense|dualshock|playstation/.test(s)) return 'ps';
  if (/057e|nintendo|pro controller|joy-con/.test(s)) return 'nin';
  return 'xbox'; }
export const FACE = { ps: ['✕', '○', '□', '△'], xbox: ['A', 'B', 'X', 'Y'], nin: ['B', 'A', 'Y', 'X'], plain: ['South', 'East', 'West', 'North'] };       /* by position: bottom, right, left, top */
// Settings, Button glyphs: auto (the pad in hand), letters, shapes, swapped (Nintendo), plain (positions)
const BY_GLYPHS = { letters: 'xbox', shapes: 'ps', swapped: 'nin', plain: 'plain' };
export const marksFor = (id, glyphs) => BY_GLYPHS[glyphs] || padFamily(id);
export const faceLabel = (family, pos) => (FACE[family] || FACE.xbox)[pos];
// the mark of one face button for the pad in hand, in the browser (window.__dsPadId and window.__dsGlyphs are set by the view)
export const faceNow = pos => { const w = typeof window !== 'undefined' ? window : {}; return faceLabel(marksFor(w.__dsPadId, w.__dsGlyphs), pos); };
// the shoulder and trigger names each family prints on its pad
export const SHOULDER = { ps: { L1: 'L1', R1: 'R1', L2: 'L2', R2: 'R2' }, xbox: { L1: 'LB', R1: 'RB', L2: 'LT', R2: 'RT' }, nin: { L1: 'L', R1: 'R', L2: 'ZL', R2: 'ZR' }, plain: { L1: 'L1', R1: 'R1', L2: 'L2', R2: 'R2' } };
export const shoulderNow = k => { const w = typeof window !== 'undefined' ? window : {}; return (SHOULDER[marksFor(w.__dsPadId, w.__dsGlyphs)] || SHOULDER.xbox)[k]; };
