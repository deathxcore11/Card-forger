// A park op's style (the park maker, 1 Dec 2026): { surf, tint, trim }, palette words that each map turns into its own materials and colours, so a park reshades by changing its map.
//   surf: the ground material (a MAT name of gen/world/places.js, or its number), or a danger tile's look (quicksand, embers, tar, scarab-nest: looks only, no hazard yet)
//   tint: a colour laid over the surface's own paint (none, ember, bone, rust, teal, gold, night, black; never violet)
//   trim: the light on its coping or edge (off, ember, gold, teal), carried on the part for the beat glow (not drawn yet)
// gen/world/places.js lays the resolved style (spec._style by op index) on the parts each op made.
// Pure: no page, no game. resolveStyle never throws: an unknown word falls back to the plain look and says so in warn.
import { MAT } from './places.js';

export const STYLE_MAPS = ['desert'];       // the maps with a palette of their own; any other map reads the desert's and is warned
const TINTS = { desert: { none: null, ember: 0xff6a3d, bone: 0xefe6cf, rust: 0xa4472a, teal: 0x2fa39a, gold: 0xe8b14a, night: 0x2c2a48, black: 0x1a1716 } };
const TRIMS = { desert: { off: null, ember: 0xff6a3d, gold: 0xe8b14a, teal: 0x3fc7bd } };
// a danger tile: the material under it and the colour over it (each map reskins the same four)
const DANGER = { desert: { quicksand: [MAT.sand, 0xb08850, 0.5], embers: [MAT.stone, 0xff5a2a, 0.6], tar: [MAT.soil, 0x141018, 0.75], 'scarab-nest': [MAT.sand, 0x6a4a2a, 0.55] } };
const DANGER_ALIAS = { scarabs: 'scarab-nest', 'ember-coals': 'embers', lava: 'embers' };
export const TINT_K = 0.45;       // how strongly a tint is laid over the surface's own colour
// a prop's look and tint (the level editor's right-click "Model look" and its tint swatches), drawn by the game on the prop's baked model:
//   look: a palette recipe of assets/models/looks-desert.js (base keeps the model as made), or a model id (a shape look, -lookN: that model is drawn instead)
//   tint: a TINTS word; the model is drawn multiplied by the tint's colour taken 35% toward white (as the editor lays it)
export const PROP_LOOKS = ['base', 'bleached', 'dusk', 'scorched', 'gilt', 'verdigris', 'bone'];
export const PROP_TINT_WHITE = 0.35;
// the colour a prop's model is multiplied by for tint word t (0xrrggbb), null for none, undefined for a word the map does not have
export function propTintC(t, mapId) {
  const m = STYLE_MAPS.includes(mapId) ? mapId : 'desert', c = TINTS[m][t]; if (c === undefined || c === null) return c;
  const ch = s => Math.round(((c >> s) & 255) + (255 - ((c >> s) & 255)) * PROP_TINT_WHITE); return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
const MAT_BY_N = Object.fromEntries(Object.entries(MAT).map(([k, v]) => [v, k]));

// the words each slot takes, for list().parkStyle and the format notes
export function styleKeys(mapId) {
  const m = STYLE_MAPS.includes(mapId) ? mapId : 'desert';
  return { map: m, surf: Object.keys(MAT).concat(Object.keys(DANGER[m])), surfNumbers: Object.assign({}, MAT), danger: Object.keys(DANGER[m]), tint: Object.keys(TINTS[m]), trim: Object.keys(TRIMS[m]) };
}
export const isStyle = o => !!o && typeof o === 'object' && !Array.isArray(o) && ('surf' in o || 'tint' in o || 'trim' in o);

// { surf, tint, trim } -> { mat, matName, tintC, tintK, trim, trimC, danger, warn: [] } for one map. Fields left out are not set.
export function resolveStyle(st, mapId) {
  const out = { warn: [] }; if (!st || typeof st !== 'object') return out;
  let m = mapId || 'desert'; if (!STYLE_MAPS.includes(m)) { out.warn.push('style: map "' + m + '" has no palette of its own, the desert\'s is used'); m = 'desert'; }
  const s = st.surf;
  if (s !== undefined && s !== null && s !== '') {
    const d = DANGER_ALIAS[s] || s;
    if (typeof s === 'number' && MAT_BY_N[s]) { out.mat = s; out.matName = MAT_BY_N[s]; }
    else if (typeof s === 'string' && MAT[s]) { out.mat = MAT[s]; out.matName = s; }
    else if (typeof d === 'string' && DANGER[m][d]) { const D = DANGER[m][d]; out.mat = D[0]; out.matName = MAT_BY_N[D[0]]; out.tintC = D[1]; out.tintK = D[2]; out.danger = d; }
    else out.warn.push('style: unknown surf "' + s + '", the piece keeps its own material');
  }
  const t = st.tint;
  if (t !== undefined && t !== null && t !== '' && t !== 'none') {
    if (t === 'violet' || t === 'purple') out.warn.push('style: tint "' + t + '" is never used (violet is kept for summons and seals), no tint');
    else if (TINTS[m][t] !== undefined) { if (out.danger) out.warn.push('style: a danger tile keeps its own colour, tint "' + t + '" is not laid over it'); else { out.tintC = TINTS[m][t]; out.tintK = TINT_K; } }
    else out.warn.push('style: unknown tint "' + t + '", no tint');
  }
  const r = st.trim;
  if (r !== undefined && r !== null && r !== '' && r !== 'off') { if (TRIMS[m][r] !== undefined) { out.trim = r; out.trimC = TRIMS[m][r]; } else out.warn.push('style: unknown trim "' + r + '", no trim'); }
  return out;
}
