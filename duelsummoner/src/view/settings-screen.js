// The Settings screen drawn from the schema (src/ui/settings-schema.js): six tabs, the rows of the current device class, each row's control by kind. Values live in save.settings; the four legacy keys keep their old names (shake, fpsCap) so the game reads them unchanged.
import { devOn } from '../core/devgate.js';
import { TABS, visibleRows, defaultFor, ROW_BY_ID } from '../ui/settings-schema.js';
const LEGACY = { camShake: 'shake', frameRate: 'fpsCap' };
const TAB_LABEL = { game: 'Game', display: 'Display', controls: 'Controls', sound: 'Sound', access: 'Access', account: 'Account' };
const SECTION_LABEL = { all: null, controller: 'Controller', touch: 'Touch', kbm: 'Keyboard and mouse', reset: null };
// Rows the game reads today. Only these show to players; a row appears when it is connected. ?dev=1 (or window.__showAllRows) shows every row, marked, so the rest can be built against the real screen.
export const WIRED = new Set(['fov', 'camShake', 'detail', 'reduceMotion', 'frameRate', 'damageNumbers', 'lookSpeed', 'dragLook', 'mouseLook', 'invertLook', 'invertMouse', 'vibration', 'bigMoments', 'duelistMarker', 'camAssist', 'rideLayout', 'rideHelpers', 'volMaster', 'volMusic', 'volBattle', 'volRewards', 'volInterface', 'volWorld']);
const showAll = () => (typeof window !== 'undefined' && (window.__showAllRows || devOn('dev')));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const CHOICE = { near: 'Near', standard: 'Standard', far: 'Far', off: 'Off', gentle: 'Gentle', strong: 'Strong', big: 'Big hits', all: 'All', balanced: 'Balanced', nearest: 'Nearest', strongest: 'Strongest', small: 'Small', medium: 'Medium', large: 'Large',
  turns: 'Turns with camera', north: 'North up', battery: 'Battery', performance: 'Performance', match: 'Match screen', auto: 'Auto', low: 'Low', high: 'High', quicklook: 'In Quick Look', always: 'Always', hold: 'Hold', toggle: 'Toggle', letters: 'Letters', shapes: 'Shapes',
  swapped: 'Swapped letters', plain: 'Plain', choose: 'Choose…', light: 'Light', smooth: 'Smooth', none: 'None', vertical: 'Vertical', horizontal: 'Horizontal', both: 'Both', floating: 'Floating', fixed: 'Fixed', largest: 'Largest', full: 'Full', soft: 'Soft', redgreen: 'Red-green',
  blueyellow: 'Blue-yellow', contrast: 'High contrast', subtle: 'Subtle', normal: 'Normal', twice: 'Press twice', nameAvatar: 'Name and avatar', name: 'Name only' };
const label = (v, id) => (id === 'stickLayout' && v === 'swapped' ? 'Swapped' : typeof v === 'number' ? String(v) + (id === 'fxOpacity' ? '%' : '') : CHOICE[v] || String(v));
export function getVal(save, row, cls) { const k = LEGACY[row.id] || row.id, v = save.settings[k]; return v !== undefined && !(row.id === 'detail' && v === 'auto') ? v : defaultFor(row.id, cls); }
export function setVal(save, row, cls, v) { const k = LEGACY[row.id] || row.id; if (!(k in LEGACY) && !(k in { reduceMotion: 1, fov: 1, detail: 1, shake: 1, fpsCap: 1 }) && v === defaultFor(row.id, cls)) delete save.settings[k]; else save.settings[k] = v; }
function rowHtml(r, v, ctx) {
  const dis = r.greyInRun && ctx.inRun ? ' disabled' : '';
  let c = '';
  if (r.kind === 'segmented') c = '<span class="seg" data-row="' + r.id + '">' + r.choices.map(x => '<button data-v="' + esc(x) + '"' + (x === v ? ' class="on"' : '') + dis + '>' + esc(label(x, r.id)) + '</button>').join('') + '</span>';
  else if (r.kind === 'plate') c = '<select data-row="' + r.id + '"' + dis + '>' + r.choices.map(x => '<option value="' + esc(x) + '"' + (x === v ? ' selected' : '') + '>' + esc(label(x)) + (typeof x === 'number' && r.id === 'renderScale' ? '%' : '') + '</option>').join('') + '</select>';
  else if (r.kind === 'slider') c = '<input type="range" data-row="' + r.id + '" min="' + r.choices.lo + '" max="' + r.choices.hi + '" step="' + r.choices.step + '" value="' + v + '"' + dis + '><span class="sv" data-val="' + r.id + '">' + v + '</span>';
  else if (r.kind === 'switch') c = '<span class="seg" data-row="' + r.id + '"><button data-v="true"' + (v === true ? ' class="on"' : '') + dis + '>On</button><button data-v="false"' + (v === false ? ' class="on"' : '') + dis + '>Off</button></span>';
  else if (r.kind === 'danger') c = '<button class="dangerBtn" data-act="' + r.id + '"' + dis + '>Hold to reset</button>';
  else if (r.kind === 'action') c = '<button data-act="' + r.id + '"' + dis + '>Open</button>';
  else c = '<span class="dim">' + (r.id === 'version' ? esc(ctx.version || '') : '') + '</span>';
  return '<div class="srow" data-id="' + r.id + '"><span class="sl">' + esc(r.label) + (dis ? ' <small class="dim">(not during a run)</small>' : '') + (showAll() && !WIRED.has(r.id) && r.kind !== 'caption' ? ' <small class="dim">(dev: not connected)</small>' : '') + '</span><span class="sc">' + c + '</span></div>';
}
const rowsFor = (save, tab, ctx) => visibleRows(tab, Object.assign({}, ctx, { values: Object.fromEntries(Object.keys(ROW_BY_ID).map(id => [id, getVal(save, ROW_BY_ID[id], ctx.cls)])) })).filter(r => showAll() || WIRED.has(r.id));
export const tabsFor = (save, ctx) => TABS.filter(t => rowsFor(save, t, ctx).some(r => r.kind !== 'caption'));
export function settingsHtml(save, tab, ctx) {
  const rows = rowsFor(save, tab, ctx), TL = tabsFor(save, ctx);
  let last = null, body = '';
  for (const r of rows) { if (r.section !== last && SECTION_LABEL[r.section]) body += '<h3 class="ssec">' + SECTION_LABEL[r.section] + '</h3>'; last = r.section; body += rowHtml(r, getVal(save, r, ctx.cls), ctx); }
  return '<h2>SETTINGS</h2><div class="tabs">' + TL.map(t => '<button class="tab' + (t === tab ? ' sel' : '') + '" data-stab="' + t + '">' + TAB_LABEL[t] + '</button>').join('') + '</div><div class="panel sbody">' + body + '</div><div class="navRow"><button id="setBack" class="small">BACK</button><span class="dim">' + ctx.cls + '</span></div>';
}
// wires one drawn screen. onChange(id) lets the caller apply the live rows.
export function bindSettingsScreen(root, save, ctx, redraw, onChange) {
  const rowOf = id => ROW_BY_ID[id], fix = (r, raw) => (r.kind === 'switch' ? raw === 'true' : typeof r.choices?.[0] === 'number' || r.kind === 'slider' ? +raw : (r.choices || []).find(c => String(c) === raw) ?? raw);
  for (const sg of root.querySelectorAll('.seg[data-row]')) { const r = rowOf(sg.dataset.row); for (const b of sg.querySelectorAll('button')) b.onclick = () => { setVal(save, r, ctx.cls, fix(r, b.dataset.v)); onChange(r.id); redraw(); }; }
  for (const s of root.querySelectorAll('select[data-row]')) { const r = rowOf(s.dataset.row); s.onchange = () => { const raw = s.value, v = isNaN(+raw) ? raw : +raw; setVal(save, r, ctx.cls, v); onChange(r.id); }; }
  for (const i of root.querySelectorAll('input[type=range][data-row]')) { const r = rowOf(i.dataset.row); i.oninput = () => { const lab = root.querySelector('[data-val="' + r.id + '"]'); if (lab) lab.textContent = i.value; setVal(save, r, ctx.cls, +i.value); onChange(r.id, true); }; i.onchange = () => onChange(r.id); }
}

// ---- the Options screen the player sees (src/ui/options.js): Controls, Sound and Visual, only rows the game reads ----
import { OPT_TABS, OPT_TAB_LABEL, optionsFor, getOpt, setOpt, stepOpt, pressOpt, resetTab, OPT_BY_ID } from '../ui/options.js';
import { faceNow, shoulderNow } from '../core/padmap.js';
const g = (t, cls) => '<i class="og' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</i>';
function optRowHtml(o, v, ctx) {
  let c;
  if (o.kind === 'slider') { const f = (v - o.lo) / (o.hi - o.lo) * 100;
    c = '<span class="osl"><input type="range" tabindex="-1" data-opt="' + o.id + '" min="' + o.lo + '" max="' + o.hi + '" step="' + o.step + '" value="' + v + '" style="--f:' + f.toFixed(1) + '%"><b class="ov">' + v + '</b></span>'; }
  else c = '<span class="oseg">' + o.choices.map((x, i) => '<span role="radio" aria-checked="' + (String(x) === String(v)) + '" data-optv="' + esc(x) + '"' + (String(x) === String(v) ? ' class="on"' : '') + '>' + esc(o.labels[i]) + '</span>').join('') + '</span>';
  return '<div class="orow" data-optrow="' + o.id + '" data-padfocus tabindex="0"><span class="ol"><b>' + esc(o.label) + '</b><small>' + esc(o.help(ctx)) + '</small></span>' + c + '</div>';
}
function sideHtml(tab, ctx) {
  if (tab === 'controls') {
    if (ctx.input === 'pad') { const F = faceNow, S = shoulderNow;
      return '<h3>On the card</h3><p>The top button acts when something near you answers it. Otherwise it grinds.</p><div class="omap">' +
        g(F(0)) + '<span>Ollie <em>(hold to load the pop)</em></span>' + g(F(2)) + '<span>Flip</span>' + g(F(1)) + '<span>Grab <em>(down + grab in the air: Slam Drop)</em></span>' +
        g(F(3)) + '<span>Grind, or Use near a door, chest, shrine or person</span>' + g(S('L1') + ' ' + S('R1'), 'sh') + '<span>Spin <em>(both together: the special)</em></span>' +
        g(S('L2'), 'sh') + '<span>Revert and manual</span>' + g(S('R2'), 'sh') + '<span>Boost</span>' + g('Start', 'sh') + '<span>Pause</span></div>'; }
    if (ctx.input === 'touch') return '<h3>Touch</h3><p>The stick sits under your left thumb. Drag anywhere else to look. The buttons on the right change with what is near you: GRIND by a rail, USE by a door, a chest or a person.</p>';
    return '<h3>Keyboard and mouse</h3><div class="omap">' + g('WASD', 'sh') + '<span>Ride</span>' + g('Mouse', 'sh') + '<span>Look</span>' + g('Space', 'sh') + '<span>Ollie</span>' +
      g('J', 'sh') + '<span>Flip <em>(or left click)</em></span>' + g('K', 'sh') + '<span>Grab <em>(or right click)</em></span>' + g('F', 'sh') + '<span>Grind</span>' + g('E', 'sh') + '<span>Use</span>' +
      g('Q E', 'sh') + '<span>Spin</span>' + g('Ctrl', 'sh') + '<span>Revert and manual</span>' + g('Shift', 'sh') + '<span>Boost</span>' + g('X', 'sh') + '<span>The special</span>' + g('Esc', 'sh') + '<span>Pause</span></div>';
  }
  if (tab === 'sound') return '<h3>Sound</h3><p>The music is the heart of the game. Hits and grinds are played in time with it, so Music and Effects each have their own slider.</p>';
  return '<h3>Visual</h3><p>Changes show at once on the world behind this panel.</p><p>Reduce motion also softens the beat pulse and the big impact frames.</p>';
}
export function optionsHtml(save, tab, ctx) {
  const s = save.settings, rows = optionsFor(tab, ctx).map((o, k) => optRowHtml(o, getOpt(s, o.id, ctx), ctx).replace('<div class="orow"', k ? '<div class="orow"' : '<div class="orow" data-padstart')).join(''), i = OPT_TABS.indexOf(tab), pad = ctx.input === 'pad';
  const prev = OPT_TABS[(i + OPT_TABS.length - 1) % OPT_TABS.length], next = OPT_TABS[(i + 1) % OPT_TABS.length];
  return '<div class="opts"><div class="ohead"><h2>OPTIONS</h2><div class="otabs">' + (pad ? '<button class="obump" data-nopad data-pad-lb data-otab="' + prev + '" tabindex="-1">' + esc(shoulderNow('L1')) + '</button>' : '<span hidden data-pad-lb data-otab="' + prev + '"></span>') +
    OPT_TABS.map(t => '<button class="otab' + (t === tab ? ' sel' : '') + '" data-otab="' + t + '">' + OPT_TAB_LABEL[t] + '</button>').join('') +
    (pad ? '<button class="obump" data-nopad data-pad-rb data-otab="' + next + '" tabindex="-1">' + esc(shoulderNow('R1')) + '</button>' : '<span hidden data-pad-rb data-otab="' + next + '"></span>') + '</div></div>' +
    '<div class="obody"><div class="opanel orows">' + rows + '</div><div class="opanel oside">' + sideHtml(tab, ctx) + '<button class="oreset" data-pad-y>Reset ' + OPT_TAB_LABEL[tab].toLowerCase() + ' to defaults</button></div></div>' +
    '<div class="ofoot">' + (pad ? '<span>' + g('◀ ▶') + ' Change</span><span>' + g(faceNow(0)) + ' Next</span><span>' + g(faceNow(3)) + ' Defaults</span>' : '') + '<button id="setBack" class="small" data-back>' + (pad ? g(faceNow(1)) + ' ' : '') + 'BACK</button></div></div>';
}
// wires the drawn Options. onChange(id, dragging) applies the change live; redraw() draws the screen again.
export function bindOptions(root, save, ctx, redraw, onChange, onTab) {
  const s = save.settings;
  for (const t of root.querySelectorAll('[data-otab]')) t.onclick = () => onTab(t.dataset.otab);
  for (const r of root.querySelectorAll('[data-optrow]')) {
    const id = r.dataset.optrow, o = OPT_BY_ID[id];
    r._step = dir => { stepOpt(s, id, ctx, dir); onChange(id); redraw(); };
    r.onclick = e => { if (e.target !== r) return; pressOpt(s, id, ctx); onChange(id); redraw(); };       /* A on the row (the pad ring clicks the row itself); a tap on a choice is handled below */
    for (const c of r.querySelectorAll('[data-optv]')) c.onclick = () => { const raw = c.dataset.optv, v = o.choices.find(x => String(x) === raw); setOpt(s, id, ctx, v); onChange(id); redraw(); };
    const inp = r.querySelector('input[type=range]');
    if (inp) { inp.oninput = () => { const v = +inp.value; setOpt(s, id, ctx, v); inp.style.setProperty('--f', ((v - o.lo) / (o.hi - o.lo) * 100).toFixed(1) + '%'); const b = r.querySelector('.ov'); if (b) b.textContent = v; onChange(id, true); }; inp.onchange = () => onChange(id); }
  }
  const rs = root.querySelector('[data-pad-y]'); if (rs) rs.onclick = () => { resetTab(s, ctx.tab, ctx); onChange('reset'); redraw(); };
}
