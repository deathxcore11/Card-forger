// A prop's look and tint on its baked model (the level editor's "Model look" and tint swatches), the same rules the editor draws with.
// The looks are the models thread's palette recipes, assets/models/looks-desert.js: a classic script that sets window.DS_LOOKS { LOOKS, ORDER, apply, palette, tint, family }.
// It is shared with the editor as it is, so it is loaded with a script tag, not imported. Missing or broken: props are drawn as made (fail soft).
let _p = null;
export function loadLooks(src = 'assets/models/looks-desert.js') {
  if (_p) return _p;
  const have = () => (typeof window !== 'undefined' && window.DS_LOOKS && typeof window.DS_LOOKS.apply === 'function' ? window.DS_LOOKS : null);
  if (have() || typeof document === 'undefined') return (_p = Promise.resolve(have()));
  _p = new Promise(res => { try { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => res(have()); s.onerror = () => { console.warn('looks: ' + src + ' did not load, props are drawn as made'); res(null); }; document.head.appendChild(s); } catch (e) { res(null); } });
  return _p;
}
export const looksReady = () => (typeof window !== 'undefined' && window.DS_LOOKS && typeof window.DS_LOOKS.apply === 'function' ? window.DS_LOOKS : null);

// a copy of a merged model geometry (position, normal, color) with each vertex colour put through the look (L: DS_LOOKS) and multiplied by tintC (0xrrggbb).
// palette: the model's EWV3 palette [{ r, g, b, glow }] (0..1), so each colour keeps its glow flag for the look's family rules. Null when there is nothing to change.
export function recolorGeo(geo, palette, look, tintC, L) {
  const doLook = !!(look && look !== 'base' && L && L.LOOKS && L.LOOKS[look]), doTint = Number.isFinite(tintC) && tintC !== null;
  if (!geo || (!doLook && !doTint)) return null;
  const glowOf = new Map(); for (const p of palette || []) { const k = (Math.round(p.r * 255) << 16) | (Math.round(p.g * 255) << 8) | Math.round(p.b * 255); if (!glowOf.has(k) || p.glow) glowOf.set(k, !!p.glow); }
  const tr = doTint ? ((tintC >> 16) & 255) / 255 : 1, tg = doTint ? ((tintC >> 8) & 255) / 255 : 1, tb = doTint ? (tintC & 255) / 255 : 1;
  const g = geo.clone(), c = g.attributes.color.array.slice(), memo = new Map();
  for (let i = 0; i < c.length; i += 3) {
    const k = (Math.round(c[i] * 255) << 16) | (Math.round(c[i + 1] * 255) << 8) | Math.round(c[i + 2] * 255); let o = memo.get(k);
    if (o === undefined) { o = doLook ? L.apply(k, !!glowOf.get(k), look) : k; memo.set(k, o); }
    c[i] = ((o >> 16) & 255) / 255 * tr; c[i + 1] = ((o >> 8) & 255) / 255 * tg; c[i + 2] = (o & 255) / 255 * tb;
  }
  g.attributes.color.array.set(c); g.attributes.color.needsUpdate = true;
  return g;
}
