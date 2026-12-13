// A park op's style (the park maker, 1 Dec 2026; the shared palette, 2 Dec 2026): { mat, col, trim }, palette words that the map's palette (src/data/palettes) turns into materials and colours,
// so a park reshades by changing its palette. The colours are looked up when a piece is painted, so an edit of the palette reaches every piece at once.
//   mat:  a palette mat (sand, paving, worn-paving, terrace, steps, stone, ledge-stone, pool-tile, channel, dark-soil, metal, wood) or a danger tile's look (quicksand, embers, tar, scarab-nest:
//         looks only, no hazard yet); null: the piece as built. It changes what the piece is painted in, never how it rides.
//   col:  a colour laid over the surface's own paint (none, ember, bone, rust, teal, gold, night, black; never violet)
//   trim: the light on its coping, grind edge and rails (off, ember, gold, teal; off keeps the gold and iron of the piece)
// The old words are read for ever, because saved maps use them: { surf, tint, trim } (surf is a MAT name of gen/world/places.js or its number, or a danger look; tint is col). When both are given the new keys win.
// gen/world/places.js lays the resolved style (spec._style by op index) on the parts, rails and mesh entries each op made.
// Pure: no page, no game. resolveStyle never throws: an unknown word falls back to the plain look and says so in warn.
import { MAT, SIM_MAT, MAT_NAME } from './places.js';
import { activePalette, defaultPaletteFor, compilePalette, lookNames } from './palette.js';

export const STYLE_MAPS = ['desert', 'ashen-orchard'];       // the maps with a palette of their own (each in src/data/palettes); any other map reads the desert's and is warned
export const TINT_K = 0.45;       // how strongly a col is laid over the surface's own colour
// the old MAT names of a surf word, as palette mats
const OLD_SURF = { pave: 'paving', pave2: 'worn-paving', terr: 'terrace', step: 'steps', stone: 'stone', ledge: 'ledge-stone', pool: 'pool-tile', chan: 'channel', sand: 'sand', soil: 'dark-soil', metal: 'metal', wood: 'wood' };
const DANGER_ALIAS = { scarabs: 'scarab-nest', 'ember-coals': 'embers', lava: 'embers' };
// a prop's col, drawn by the game on the prop's baked model: the model is multiplied by the col's colour taken 35% toward white (as the editor lays it)
export const PROP_TINT_WHITE = 0.35;

// the palette a style is read against: one given, else the active one when it is the map's, else the map's built-in
export function stylePalette(mapId, pal) {
  if (pal) { const c = pal._compiled ? pal : compilePalette(pal).pal; if (c) return c; }
  const a = activePalette(); return a.map === (mapId || 'desert') ? a : defaultPaletteFor(mapId);
}
// the look names a prop or a park may take: base (as made) and the palette's
export const propLooks = pal => ['base', ...lookNames(stylePalette('desert', pal))];
export const PROP_LOOKS = propLooks(defaultPaletteFor('desert'));       // (deprecated: the seed palette's looks; propLooks(palette) is the palette's own)
export const propTintC = (t, mapId, pal) => propColC(t, mapId, pal);       // (deprecated: the old name of propColC)
// the colour a prop's model is multiplied by for col word t (0xrrggbb), null for none, undefined for a word the palette has not
export function propColC(t, mapId, pal) {
  const P = stylePalette(mapId, pal), c = P.cols[t]; if (c === undefined || c === null) return c;
  const ch = s => Math.round(((c >> s) & 255) + (255 - ((c >> s) & 255)) * PROP_TINT_WHITE); return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

// the words each slot takes, for list().parkStyle and the format notes
export function styleKeys(mapId, pal) {
  const m = STYLE_MAPS.includes(mapId) ? mapId : 'desert', P = stylePalette(m, pal);
  return { map: m, mat: Object.keys(P.mats).concat(Object.keys(P.dangers)), col: Object.keys(P.cols), trim: Object.keys(P.trims), danger: Object.keys(P.dangers), look: Object.keys(P.looks), simMat: Object.assign({}, SIM_MAT),
    surf: Object.keys(MAT).concat(Object.keys(P.dangers)), surfNumbers: Object.assign({}, MAT), tint: Object.keys(P.cols) };       // (surf and tint: the old words, still read)
}
export const isStyle = o => !!o && typeof o === 'object' && !Array.isArray(o) && ('surf' in o || 'tint' in o || 'trim' in o || 'col' in o || typeof o.mat === 'string');       // (a number in mat is an op's own option, a palette word is style)

// { mat, col, trim } or the old { surf, tint, trim } -> { mat (the sim's MAT), pm (the palette mat), col, trim, danger, tintC, tintK, trimC, warn: [] } for one map. Fields left out are not set.
export function resolveStyle(st, mapId, pal) {
  const out = { warn: [] }; if (!st || typeof st !== 'object') return out;
  let m = mapId || 'desert'; if (!STYLE_MAPS.includes(m)) { out.warn.push('style: map "' + m + '" has no palette of its own, the desert\'s is used'); m = 'desert'; }
  const P = stylePalette(m, pal);
  const mk = st.mat !== undefined ? 'mat' : 'surf', s = st[mk];
  if (s !== undefined && s !== null && s !== '') {
    const d = DANGER_ALIAS[s] || s;
    let pm = null; if (typeof s === 'number') pm = MAT_NAME[s] || null; else if (typeof s === 'string') pm = P.mats[s] ? s : OLD_SURF[s] || null;
    if (pm && P.mats[pm]) { out.mat = SIM_MAT[pm]; out.pm = pm; }
    else if (typeof d === 'string' && P.dangers[d]) { const D = P.dangers[d]; out.mat = SIM_MAT[D.mat]; out.pm = D.mat; out.tintC = D.col; out.tintK = D.k; out.danger = d; }
    else out.warn.push('style: unknown ' + mk + ' "' + s + '", the piece keeps its own material');
  }
  const ck = st.col !== undefined ? 'col' : 'tint', t = st[ck];
  if (t !== undefined && t !== null && t !== '' && t !== 'none') {
    if (t === 'violet' || t === 'purple') out.warn.push('style: ' + ck + ' "' + t + '" is never used (violet is kept for summons and seals), no ' + ck);
    else if (P.cols[t] !== undefined) { if (out.danger) out.warn.push('style: a danger tile keeps its own colour, ' + ck + ' "' + t + '" is not laid over it'); else if (P.cols[t] !== null) { out.col = t; out.tintC = P.cols[t]; out.tintK = TINT_K; } }
    else out.warn.push('style: unknown ' + ck + ' "' + t + '", no ' + ck);
  }
  const r = st.trim;
  if (r !== undefined && r !== null && r !== '' && r !== 'off') { if (P.trims[r] !== undefined) { if (P.trims[r] !== null) { out.trim = r; out.trimC = P.trims[r]; } } else out.warn.push('style: unknown trim "' + r + '", no trim'); }
  return out;
}
// what a part paints over its own surface: { c, k } (a danger tile's look, or its col), or null. Read against the palette in force when it is painted.
export function partTint(p, P) {
  if (p.danger) { const D = P.dangers[p.danger]; return D ? { c: D.col, k: D.k } : null; }
  if (p.col) { const c = P.cols[p.col]; return c === undefined || c === null ? null : { c, k: TINT_K }; }
  return null;
}
