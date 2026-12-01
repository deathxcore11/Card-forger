// The game inside the CardStashy app (Adventures > Duel Summoner). The app opens this page in a WebView whose user agent carries
// " CardStashyDS", and talks to it through three small hooks; in a browser none of this runs.
//   window.DS_PAD.press(name, 'down' | 'up')        a controller button (a b x y lb rb lt rt up down left right start select ls rs)
//   window.DS_PAD.axes(lx, ly, rx, ry, lt, rt)      the sticks, -1..1, and the triggers, 0..1, on every change
//   window.DS_PAD.kind = 'xbox' | 'ps' | 'nin'      the pad's maker, for the button marks (set by the app before the first press)
// Button names are by position, as on an Xbox pad: a is the bottom face button, b the right one, x the left, y the top.
//   window.DS_BACK()                                 the system Back: 'stay' when the game used it, 'leave' to close the game
// and, when the app gives it, window.CardStashyDS.exit() closes the game from its own Leave button.
// The bridged pad looks like a standard-mapping Gamepad, so every reader (padnav pickPad, the ride and the menus) takes it unchanged.
export const inApp = () => typeof navigator !== 'undefined' && / CardStashyDS/.test(navigator.userAgent || '');
const IX = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, +v || 0));
export const bridgePad = { id: 'CardStashy app controller (STANDARD GAMEPAD)', index: 99, connected: false, mapping: 'standard', timestamp: 0,
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })), axes: [0, 0, 0, 0] };
function wake() { if (!bridgePad.connected) { bridgePad.connected = true; try { window.dispatchEvent(new Event('gamepadconnected')); } catch (e) { /* no window */ } } }
export function padPressBridge(name, kind) {
  const i = IX[String(name || '').toLowerCase()]; if (i === undefined) return false; wake();
  const on = kind !== 'up', b = bridgePad.buttons[i]; b.pressed = on; b.touched = on; b.value = on ? 1 : 0;
  bridgePad.connected = true; bridgePad.timestamp = typeof performance !== 'undefined' ? performance.now() : Date.now(); return true;
}
export function padAxesBridge(lx, ly, rx, ry, lt, rt) {
  wake();
  const A = bridgePad.axes; A[0] = clamp(lx, -1, 1); A[1] = clamp(ly, -1, 1); A[2] = clamp(rx, -1, 1); A[3] = clamp(ry, -1, 1);
  if (lt !== undefined) { const v = clamp(lt, 0, 1); bridgePad.buttons[6].value = v; bridgePad.buttons[6].pressed = v > 0.5; }
  if (rt !== undefined) { const v = clamp(rt, 0, 1); bridgePad.buttons[7].value = v; bridgePad.buttons[7].pressed = v > 0.5; }
  bridgePad.connected = true; bridgePad.timestamp = typeof performance !== 'undefined' ? performance.now() : Date.now(); return true;
}
// the pads the game reads: the WebView's own, then the bridged one once the app has sent anything
// the button marks follow the pad's maker, which the app sets as window.DS_PAD.kind ('xbox' | 'ps' | 'nin'); padmap's padFamily reads the id
const KIND_ID = { xbox: 'Xbox controller via CardStashy (STANDARD GAMEPAD)', ps: 'PlayStation DualSense via CardStashy (STANDARD GAMEPAD)', nin: 'Nintendo Pro Controller via CardStashy (STANDARD GAMEPAD)' };
// A real controller: the standard mapping, or at least two sticks and a full face of buttons. A USB microphone, a headset or a keyboard that shows up as a
// "gamepad" with a few buttons and no sticks is not one: it never hides the touch layer, never names itself as the controller and never steers.
export const realPad = p => !!p && p.connected !== false && (p.buttons || []).length >= 10 && (p.axes || []).length >= 4 && (p.mapping === 'standard' || (p.buttons || []).length >= 12);
export function allPads() {
  if (typeof window !== 'undefined' && window.DS_PAD && KIND_ID[window.DS_PAD.kind]) bridgePad.id = KIND_ID[window.DS_PAD.kind];
  if (inApp()) return bridgePad.connected ? [bridgePad] : [];       /* inside the app only the bridge counts, so no press is read twice */
  const own = typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads() || []).filter(realPad) : [];
  return bridgePad.connected ? own.concat([bridgePad]) : own;
}
export function installBridge(onBack) {
  if (typeof window === 'undefined') return;
  window.DS_PAD = Object.assign(window.DS_PAD || {}, { press: padPressBridge, axes: padAxesBridge });
  window.DS_BACK = () => { try { return onBack() === 'leave' ? 'leave' : 'stay'; } catch (e) { return 'stay'; } };
}
export function appExit() { try { if (window.CardStashyDS && window.CardStashyDS.exit) { window.CardStashyDS.exit(); return true; } } catch (e) { /* no app */ } return false; }
