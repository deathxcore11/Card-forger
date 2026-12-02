// A prop's model drawn in the palette's colours (src/gen/world/palette.js): every colour of the baked model plays a role (src/data/modelRoles.gen.js: stone, trim, cloth, wood, metal, plant, glow),
// and the palette says what each role becomes. A role the palette leaves null stays as made. A role colour is what the role's average colour (ROLE_REF there) turns into, and every colour of the
// role moves the same way: its hue turns by as much, its saturation and its lightness are scaled by as much. So the shading of the model survives (a lighter tone stays the lighter one) and so does
// the variety of its tones. Glow keeps its own lightness and takes the role colour's hue and saturation. A col multiplies the result.
import { ROLE_OF, ROLE_REF, MODEL_ROLE } from '../data/modelRoles.gen.js';

const rgb = c => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
function toHsl(c) { const [r, g, b] = rgb(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
function fromHsl(h, s, l) { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255); }
const clamp = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const REF = Object.fromEntries(Object.entries(ROLE_REF).map(([r, c]) => [r, toHsl(c)]));

// the role of one colour of a model (modelId: its own overrides first; glow: the palette entry is flagged glow)
export const roleOf = (k, glow, modelId) => (glow ? 'glow' : (modelId && MODEL_ROLE[modelId] && MODEL_ROLE[modelId][k]) || ROLE_OF[k] || null);
// what colour k (0xrrggbb) of role r becomes under the role colour rc
export function recolorTo(k, r, rc) {
  const [h, s, l] = toHsl(rc), [hv, sv, lv] = toHsl(k); if (r === 'glow') return fromHsl(h, s, lv);
  const [hr, sr, lr] = REF[r], dh = ((h - hr + 540) % 360) - 180;
  return fromHsl(hv + dh, clamp(sv * s / Math.max(sr, 0.02)), clamp(lv * l / Math.max(lr, 0.01)));
}
// a copy of a merged model geometry (position, normal, color) with each vertex colour put through the roles (roles: { role: 0xrrggbb | null }) and multiplied by tintC (0xrrggbb).
// palette: the model's EWV3 palette [{ r, g, b, glow }] (0..1), so each colour keeps its glow flag. Null when there is nothing to change.
export function recolorGeo(geo, palette, roles, tintC, modelId) {
  const doRoles = !!roles && Object.values(roles).some(c => Number.isFinite(c)), doTint = Number.isFinite(tintC) && tintC !== null;
  if (!geo || (!doRoles && !doTint)) return null;
  const glowOf = new Map(); for (const p of palette || []) { const k = (Math.round(p.r * 255) << 16) | (Math.round(p.g * 255) << 8) | Math.round(p.b * 255); if (!glowOf.has(k) || p.glow) glowOf.set(k, !!p.glow); }
  const tr = doTint ? ((tintC >> 16) & 255) / 255 : 1, tg = doTint ? ((tintC >> 8) & 255) / 255 : 1, tb = doTint ? (tintC & 255) / 255 : 1;
  const g = geo.clone(), c = g.attributes.color.array.slice(), memo = new Map();
  for (let i = 0; i < c.length; i += 3) {
    const k = (Math.round(c[i] * 255) << 16) | (Math.round(c[i + 1] * 255) << 8) | Math.round(c[i + 2] * 255); let o = memo.get(k);
    if (o === undefined) { o = k; if (doRoles) { const r = roleOf(k, !!glowOf.get(k), modelId), rc = r ? roles[r] : null; if (Number.isFinite(rc)) o = recolorTo(k, r, rc); } memo.set(k, o); }
    c[i] = ((o >> 16) & 255) / 255 * tr; c[i + 1] = ((o >> 8) & 255) / 255 * tg; c[i + 2] = (o & 255) / 255 * tb;
  }
  g.attributes.color.array.set(c); g.attributes.color.needsUpdate = true;
  return g;
}
