// The shared per-map palette: one look-and-colour system for every piece, built pieces and models alike (the owner, 2 Dec 2026). The JSON shape is documented at the top of
// src/data/palettes/desert.js. A palette changes colours only: how a piece rides never depends on it, and the sim never reads it.
// Pure: no page, no game. Colours are '#rrggbb' strings in the data and 0xrrggbb numbers once compiled (compilePalette); null where a colour is optional (cols.none, trims.off, a role as made).
//   compilePalette(raw)      { ok, pal, faults: [text], warn: [text] }: the palette checked and turned into numbers; a palette with a fault is not ok and not used
//   applyLook(pal, name)     the effective palette with a look's overrides laid over it (the same palette back for no look, 'base' or a name the palette has not)
//   paletteById(id)          a built-in palette (compiled), null for an id it has not
//   defaultPaletteFor(map)   the built-in palette a map uses when its record names none
//   activePalette()          the palette the paint and the meshes use now; setActivePalette(p) changes it (src/view/placeView.js usePalette is the page's call)
import { PALETTES } from '../../data/palettes/index.js';

export const MAT_NAMES = ['sand', 'paving', 'worn-paving', 'terrace', 'steps', 'stone', 'ledge-stone', 'pool-tile', 'channel', 'dark-soil', 'metal', 'wood'];
export const PATTERNS = ['paving', 'tile', 'stone', 'sand', 'soil', 'metal', 'wood'];
export const COL_NAMES = ['none', 'ember', 'bone', 'rust', 'teal', 'gold', 'night', 'black'];
export const TRIM_NAMES = ['off', 'ember', 'gold', 'teal'];
export const DANGER_NAMES = ['quicksand', 'embers', 'tar', 'scarab-nest'];
export const ROLE_NAMES = ['stone', 'trim', 'cloth', 'wood', 'metal', 'plant', 'glow'];
export const FIXTURE_NAMES = ['gold', 'goldDark', 'iron', 'arch', 'archRim', 'urn', 'urnDark', 'fire', 'fireHi', 'water', 'waterHi'];       // (and statue: two colours)
export const MAT_FIELDS = ['joint', 'dark', 'light', 'wall', 'band', 'bandHi'];       // the single colours a mat may carry besides its tones
const MAP_DEFAULT = { desert: 'open-desert', 'ashen-orchard': 'ashen-orchard' };

// a colour word: '#rgb', '#rrggbb' or a 24-bit number -> number; undefined for anything else
export function colorOf(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 && v <= 0xffffff ? v : undefined;
  if (typeof v === 'string') { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v.trim()); if (m) { let h = m[1]; if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; return parseInt(h, 16); } }
  return undefined;
}
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);

export function compilePalette(raw) {
  const F = [], W = [];
  if (!isObj(raw)) return { ok: false, pal: null, faults: ['a palette is an object'], warn: W };
  if (raw._compiled) return { ok: true, pal: raw, faults: F, warn: W };
  const pal = { _compiled: true, v: raw.v, name: typeof raw.name === 'string' ? raw.name : '', map: typeof raw.map === 'string' ? raw.map : 'desert', mats: {}, cols: {}, trims: {}, dangers: {}, roles: {}, fixtures: {}, looks: {} };
  if (raw.v !== 1) F.push('v is ' + JSON.stringify(raw.v) + ', this game reads version 1');
  const col = (v, where, nullOk) => { if (v === null || v === undefined) { if (nullOk) return null; F.push(where + ' has no colour'); return 0; } const c = colorOf(v); if (c === undefined) { F.push(where + ' is ' + JSON.stringify(v) + ', not a colour'); return 0; } return c; };
  const need = (sect, names) => { if (!isObj(raw[sect])) { F.push(sect + ' is missing'); return false; } for (const n of names) if (raw[sect][n] === undefined) F.push(sect + '.' + n + ' is missing'); for (const n of Object.keys(raw[sect])) if (!names.includes(n)) W.push(sect + '.' + n + ' is not a name this game uses, ignored'); return true; };
  const mat = (m, where) => { const o = {}; if (!isObj(m)) { F.push(where + ' is not an object'); return o; }
    if (m.pattern !== undefined) { if (!PATTERNS.includes(m.pattern)) F.push(where + '.pattern "' + m.pattern + '" is not one of ' + PATTERNS.join(', ')); else o.pattern = m.pattern; }
    if (m.tones !== undefined) { if (!Array.isArray(m.tones) || !m.tones.length || m.tones.length > 8) F.push(where + '.tones is a list of 1 to 8 colours'); else o.tones = m.tones.map((c, i) => col(c, where + '.tones[' + i + ']')); }
    for (const k of MAT_FIELDS) if (m[k] !== undefined) o[k] = col(m[k], where + '.' + k); return o; };
  if (need('mats', MAT_NAMES)) for (const n of MAT_NAMES) if (raw.mats[n] !== undefined) { const m = mat(raw.mats[n], 'mats.' + n); if (!m.pattern) F.push('mats.' + n + '.pattern is missing'); if (!m.tones) F.push('mats.' + n + '.tones is missing'); pal.mats[n] = m; }
  if (need('cols', COL_NAMES)) for (const n of COL_NAMES) if (raw.cols[n] !== undefined) pal.cols[n] = col(raw.cols[n], 'cols.' + n, true);
  if (need('trims', TRIM_NAMES)) for (const n of TRIM_NAMES) if (raw.trims[n] !== undefined) pal.trims[n] = col(raw.trims[n], 'trims.' + n, true);
  if (need('dangers', DANGER_NAMES)) for (const n of DANGER_NAMES) { const d = raw.dangers[n]; if (d === undefined) continue; if (!isObj(d) || !MAT_NAMES.includes(d.mat) || !(d.k >= 0 && d.k <= 1)) { F.push('dangers.' + n + ' is { mat: a mat name, col, k: 0 to 1 }'); continue; } pal.dangers[n] = { mat: d.mat, col: col(d.col, 'dangers.' + n + '.col'), k: d.k }; }
  if (need('roles', ROLE_NAMES)) for (const n of ROLE_NAMES) if (raw.roles[n] !== undefined) pal.roles[n] = col(raw.roles[n], 'roles.' + n, true);
  if (isObj(raw.fixtures)) { for (const n of FIXTURE_NAMES) { if (raw.fixtures[n] === undefined) F.push('fixtures.' + n + ' is missing'); else pal.fixtures[n] = col(raw.fixtures[n], 'fixtures.' + n); }
    const st = raw.fixtures.statue; if (!Array.isArray(st) || st.length < 2) F.push('fixtures.statue is two colours'); else pal.fixtures.statue = [col(st[0], 'fixtures.statue[0]'), col(st[1], 'fixtures.statue[1]')]; } else F.push('fixtures is missing');
  if (raw.looks !== undefined && !isObj(raw.looks)) F.push('looks is an object of looks');
  else for (const [ln, L] of Object.entries(raw.looks || {})) { if (!isObj(L)) { F.push('looks.' + ln + ' is not an object'); continue; } const o = { name: typeof L.name === 'string' ? L.name : ln, mats: {}, cols: {}, trims: {}, roles: {}, fixtures: {} };
    for (const [n, m] of Object.entries(L.mats || {})) { if (!MAT_NAMES.includes(n)) { W.push('looks.' + ln + '.mats.' + n + ' is not a mat, ignored'); continue; } const mm = mat(m, 'looks.' + ln + '.mats.' + n); if (mm.pattern === undefined) delete mm.pattern; o.mats[n] = mm; }
    for (const [n, c] of Object.entries(L.cols || {})) { if (COL_NAMES.includes(n)) o.cols[n] = col(c, 'looks.' + ln + '.cols.' + n, true); else W.push('looks.' + ln + '.cols.' + n + ' ignored'); }
    for (const [n, c] of Object.entries(L.trims || {})) { if (TRIM_NAMES.includes(n)) o.trims[n] = col(c, 'looks.' + ln + '.trims.' + n, true); else W.push('looks.' + ln + '.trims.' + n + ' ignored'); }
    for (const [n, c] of Object.entries(L.roles || {})) { if (ROLE_NAMES.includes(n)) o.roles[n] = col(c, 'looks.' + ln + '.roles.' + n, true); else W.push('looks.' + ln + '.roles.' + n + ' ignored'); }
    for (const [n, c] of Object.entries(L.fixtures || {})) { if (n === 'statue' && Array.isArray(c) && c.length >= 2) o.fixtures.statue = [col(c[0], 'looks.' + ln + '.fixtures.statue[0]'), col(c[1], 'looks.' + ln + '.fixtures.statue[1]')]; else if (FIXTURE_NAMES.includes(n)) o.fixtures[n] = col(c, 'looks.' + ln + '.fixtures.' + n); else W.push('looks.' + ln + '.fixtures.' + n + ' ignored'); }
    pal.looks[ln] = o; }
  if (F.length) return { ok: false, pal: null, faults: F, warn: W };
  return { ok: true, pal, faults: F, warn: W };
}

const compiled = new Map();
export function paletteById(id) {
  if (compiled.has(id)) return compiled.get(id);
  const raw = PALETTES[id]; let pal = null; if (raw) { const c = compilePalette(raw); if (c.ok) pal = c.pal; else throw new Error('the built-in palette ' + id + ' is not valid: ' + c.faults.join('; ')); }
  compiled.set(id, pal); return pal;
}
export const defaultPaletteId = map => MAP_DEFAULT[map] || MAP_DEFAULT.desert;
export const defaultPaletteFor = map => paletteById(defaultPaletteId(map));
export const paletteIds = () => Object.keys(PALETTES);

// the palette with a look laid over it: the look's mats change only the fields it names, its cols, trims, roles and fixtures replace the same names
const withLook = new WeakMap();
export function applyLook(p, name) {
  const c = p && p._compiled ? p : compilePalette(p).pal; if (!c || typeof name !== 'string' || !name || name === 'base' || !c.looks[name]) return c;
  let M = withLook.get(c); if (!M) withLook.set(c, (M = new Map())); if (M.has(name)) return M.get(name);
  const L = c.looks[name], o = Object.assign({}, c, { look: name, mats: {}, cols: Object.assign({}, c.cols, L.cols), trims: Object.assign({}, c.trims, L.trims), roles: Object.assign({}, c.roles, L.roles), fixtures: Object.assign({}, c.fixtures, L.fixtures) });
  for (const n of Object.keys(c.mats)) o.mats[n] = L.mats[n] ? Object.assign({}, c.mats[n], L.mats[n]) : c.mats[n];
  M.set(name, o); return o;
}
export const lookNames = p => Object.keys((p && p._compiled ? p : defaultPaletteFor('desert')).looks);

let active = null;
export function setActivePalette(p) { const c = p ? (p._compiled ? p : compilePalette(p).pal) : null; active = c || null; return activePalette(); }
export const activePalette = () => active || defaultPaletteFor('desert');
