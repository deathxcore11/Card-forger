// The Options screen the player sees (owner 29 Nov 2026, 6:08 PM: "basic roguelike settings", Controls, Sound and Visual, "do not make up
// stuff", only what the game really does; preview approved 6:37 PM, "love it"). Every row here is read by the game today: src/main.js
// applySettings and src/view/audio.js setVolumes. A row stores into one or more of the schema's keys (src/ui/settings-schema.js), so saves
// keep their names. Pure: no DOM, unit-tested.
import { defaultFor } from './settings-schema.js';
export const OPT_TABS = ['controls', 'sound', 'visual'];
export const OPT_TAB_LABEL = { controls: 'Controls', sound: 'Sound', visual: 'Visual' };
// the disk names the game reads: shake keeps its old name. Frame rate is stored as frameRate, the name applySettings reads (the old screen
// wrote fpsCap, which nothing reads, so its Frame rate row did nothing).
const LEGACY = { camShake: 'shake' };
const KEEP = { reduceMotion: 1, fov: 1, detail: 1, shake: 1 };       /* written even at their default (the old screen did the same) */
const seg = (choices, labels) => ({ kind: 'seg', choices, labels });
const sld = (lo, hi, step) => ({ kind: 'slider', lo, hi, step });
// ctx: { cls ('phone' | 'thor' | 'portal' | 'pc'), pad (a controller is connected), input ('pad' | 'touch' | 'keys') }
const hasPad = c => !!c.pad || c.cls === 'thor' || c.cls === 'portal';
const hasTouch = c => c.cls === 'phone' || c.cls === 'portal';
export const OPTIONS = [
  Object.assign({ id: 'camSpeed', tab: 'controls', label: 'Camera speed', keys: ['lookSpeed', 'dragLook', 'mouseLook'],
    help: c => (c.input === 'pad' ? 'How fast the right stick turns the camera.' : c.input === 'touch' ? 'How fast dragging turns the camera.' : 'How fast the mouse turns the camera.') }, sld(1, 10, 1)),
  Object.assign({ id: 'invertCam', tab: 'controls', label: 'Invert camera', keys: ['invertLook', 'invertMouse'], help: () => 'Flip the camera\'s up and down, or left and right.' },
    seg(['none', 'vertical', 'horizontal', 'both'], ['Off', 'Up and down', 'Left and right', 'Both'])),
  Object.assign({ id: 'camAssist', tab: 'controls', label: 'Camera follow', keys: ['camAssist'], help: () => 'While you ride, the camera swings round behind you.' }, seg(['off', 'gentle', 'strong'], ['Off', 'Gentle', 'Strong'])),
  Object.assign({ id: 'vibration', tab: 'controls', label: 'Vibration', keys: ['vibration'], help: () => 'How strongly the controller rumbles.', show: hasPad }, sld(0, 100, 10)),
  Object.assign({ id: 'glyphs', tab: 'controls', label: 'Button icons', keys: ['glyphs'], help: () => 'Auto shows the marks of the controller in your hand.', show: hasPad },
    seg(['auto', 'letters', 'shapes', 'swapped'], ['Auto', 'A B X Y', '✕ ○ □ △', 'B A Y X'])),
  Object.assign({ id: 'rideHelpers', tab: 'controls', label: 'Riding assist', keys: ['rideHelpers'], help: () => 'Catches rails and steadies landings when you play by touch.', show: hasTouch }, seg(['on', 'off'], ['On', 'Off'])),
  Object.assign({ id: 'volMaster', tab: 'sound', label: 'Master', keys: ['volMaster'], help: () => 'Everything at once.' }, sld(0, 100, 5)),
  Object.assign({ id: 'volMusic', tab: 'sound', label: 'Music', keys: ['volMusic'], help: () => 'The map\'s music and the menu themes.' }, sld(0, 100, 5)),
  Object.assign({ id: 'volEffects', tab: 'sound', label: 'Effects', keys: ['volBattle', 'volWorld', 'volRewards'], help: () => 'Fights, riding, rewards and the world around you.' }, sld(0, 100, 5)),
  Object.assign({ id: 'volInterface', tab: 'sound', label: 'Menus', keys: ['volInterface'], help: () => 'Clicks and chimes on menus and cards.' }, sld(0, 100, 5)),
  Object.assign({ id: 'detail', tab: 'visual', label: 'Graphics', keys: ['detail'], help: () => 'Low runs smoother on older phones.' }, seg(['low', 'medium', 'high'], ['Low', 'Medium', 'High'])),
  Object.assign({ id: 'frameRate', tab: 'visual', label: 'Frame rate', keys: ['frameRate'], help: () => 'Screen runs at your display\'s own rate.' }, seg([30, 60, 90, 120, 'match'], ['30', '60', '90', '120', 'Screen'])),
  Object.assign({ id: 'fov', tab: 'visual', label: 'Field of view', keys: ['fov'], help: () => 'How wide the camera sees.' }, sld(80, 115, 5)),
  Object.assign({ id: 'camShake', tab: 'visual', label: 'Screen shake', keys: ['camShake'], help: () => 'How hard hits shake the view.' }, sld(0, 100, 10)),
  Object.assign({ id: 'fxOpacity', tab: 'visual', label: 'Effects', keys: ['fxOpacity'], help: () => 'Auto fades your summons\' effects as they pile up. Boss tells and warnings never fade.' }, seg(['auto', 100, 75, 50, 25], ['Auto', '100%', '75%', '50%', '25%'])),
  Object.assign({ id: 'damageNumbers', tab: 'visual', label: 'Damage numbers', keys: ['damageNumbers'], help: () => 'Numbers over enemies when they are hit.' }, seg(['off', 'big', 'all'], ['Off', 'Big hits', 'All'])),
  Object.assign({ id: 'duelistMarker', tab: 'visual', label: 'Player marker', keys: ['duelistMarker'], help: () => 'A small mark over your duelist when the screen gets busy.' }, seg([true, false], ['On', 'Off'])),
  Object.assign({ id: 'reduceMotion', tab: 'visual', label: 'Reduce motion', keys: ['reduceMotion'], help: () => 'Less shake, flashing and camera sway.' }, seg([true, false], ['On', 'Off']))
];
export const OPT_BY_ID = Object.fromEntries(OPTIONS.map(o => [o.id, o]));
export const optionsFor = (tab, ctx) => OPTIONS.filter(o => o.tab === tab && (!o.show || o.show(ctx || {})));

// one schema key, read and written the way the game reads it
function readKey(s, k, cls) { const d = LEGACY[k] || k, v = s[d]; if (v !== undefined && !(k === 'detail' && v === 'auto')) return v; const dv = defaultFor(k, cls); return dv === null || dv === undefined ? FALLBACK[k] : dv; }
function writeKey(s, k, cls, v) { const d = LEGACY[k] || k; if (!(d in KEEP) && v === defaultFor(k, cls)) delete s[d]; else s[d] = v; }
// what the game uses when a row has no default on this device class (the same fallbacks applySettings uses)
const FALLBACK = { lookSpeed: 5, dragLook: 5, mouseLook: 5, invertLook: 'none', invertMouse: false, vibration: 70, glyphs: 'auto', rideHelpers: 'on', camAssist: 'gentle' };
// the in-use look key, so Camera speed shows the speed of the input in hand
const lookKey = c => (c.input === 'pad' ? 'lookSpeed' : c.input === 'touch' ? 'dragLook' : 'mouseLook');
export function getOpt(s, id, ctx) {
  const o = OPT_BY_ID[id], c = ctx || {}, cls = c.cls || 'pc';
  if (id === 'camSpeed') return readKey(s, lookKey(c), cls);
  if (id === 'invertCam') { const il = readKey(s, 'invertLook', cls); return il !== 'none' ? il : readKey(s, 'invertMouse', cls) ? 'vertical' : 'none'; }
  return readKey(s, o.keys[0], cls);
}
export function setOpt(s, id, ctx, v) {
  const o = OPT_BY_ID[id], cls = (ctx && ctx.cls) || 'pc';
  if (id === 'invertCam') { writeKey(s, 'invertLook', cls, v); writeKey(s, 'invertMouse', cls, v === 'vertical' || v === 'both'); return; }       /* the mouse flips up and down only */
  for (const k of o.keys) writeKey(s, k, cls, v);
}
// one step left or right on a row: sliders by their step, choices by one, clamped at the ends
export function stepOpt(s, id, ctx, dir) {
  const o = OPT_BY_ID[id], v = getOpt(s, id, ctx);
  if (o.kind === 'slider') { const n = Math.max(o.lo, Math.min(o.hi, (+v || 0) + (dir > 0 ? o.step : -o.step))); if (n !== v) setOpt(s, id, ctx, n); return n; }
  const i = o.choices.findIndex(c => String(c) === String(v)), n = o.choices[Math.max(0, Math.min(o.choices.length - 1, (i < 0 ? 0 : i) + (dir > 0 ? 1 : -1)))];
  if (n !== v) setOpt(s, id, ctx, n); return n;
}
// A on a row: a two-way switch flips, a longer list steps on and wraps round
export function pressOpt(s, id, ctx) {
  const o = OPT_BY_ID[id]; if (o.kind === 'slider') return getOpt(s, id, ctx);
  const v = getOpt(s, id, ctx), i = o.choices.findIndex(c => String(c) === String(v)), n = o.choices[(i + 1) % o.choices.length]; setOpt(s, id, ctx, n); return n;
}
// Y: every row on the tab (all its keys, shown or not on this device) back to the default
export function resetTab(s, tab, ctx) { const cls = (ctx && ctx.cls) || 'pc';
  for (const o of OPTIONS) if (o.tab === tab) for (const k of o.keys) { const dv = defaultFor(k, cls); if (dv === null || dv === undefined) delete s[LEGACY[k] || k]; else writeKey(s, k, cls, dv); } }
