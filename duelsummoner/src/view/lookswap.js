// Small look swaps drawn from the models the game already has (11 Dec, Bible v123-124):
//   ITEM-09 the better Chest: the same Chest model in a richer palette (wood -> wine lacquer, gold brighter) and a little bigger. Its name stays "Chest".
//   GOAL-19 the Broker's hat: the straw of his hat takes the colour of the tier his skating challenge has reached, live.
//   ENEMY-10 a crown: one small block crown, worn by every Elite.
const T = window.THREE;

export const BETTER_CHEST_SCALE = 1.15;       // "a little bigger"
// the better Chest's picture and stage model (the chest opening, Records, toasts): one name, drawn from the Chest model in the richer palette (thumbs.js, showcase.js)
export const RICH_CHEST = 'chestRich', modelOf = id => (id === RICH_CHEST ? 'chestCard' : id);
const hsl = { h: 0, s: 0, l: 0 }, cc = new T.Color();
// the richer palette, one colour at a time: browns (wood) turn to a deep wine lacquer, golds get brighter and fuller, darks and every other colour stay
export function richHex(hex) {
  cc.setHex(hex); cc.getHSL(hsl); const deg = hsl.h * 360;
  if (deg >= 18 && deg <= 50 && hsl.l < 0.62 && hsl.s > 0.12) cc.setHSL(345 / 360, Math.min(0.72, hsl.s * 1.25 + 0.12), hsl.l * 0.62);       // wood -> wine
  else if (deg >= 30 && deg <= 60 && hsl.l >= 0.62) cc.setHSL(44 / 360, Math.min(1, hsl.s * 1.25 + 0.1), Math.min(0.86, hsl.l * 1.02));       // gold, trim -> full gold
  return cc.getHex();
}
// a block model's vertex colours through richHex: the geometries are copied once per source and shared by every better Chest
const RICH = new WeakMap();
function richGeo(geo) {
  let r = RICH.get(geo); if (r) return r; r = geo.clone(); const c = r.attributes.color;
  if (c) { const k = new T.Color(); for (let i = 0; i < c.count; i++) { k.setRGB(c.getX(i), c.getY(i), c.getZ(i)); k.setHex(richHex(k.getHex())); c.setXYZ(i, k.r, k.g, k.b); } c.needsUpdate = true; }
  RICH.set(geo, r); return r;
}
export function richGroup(root) { root.traverse(o => { if (o.isMesh && o.geometry) o.geometry = richGeo(o.geometry); }); return root; }
// which chests are the better Chest: the same test that rolls the Elite table (src/sim/field.js rollItemTier)
export { isBetterChest } from '../sim/field.js';

// ---- the Broker's hat (GOAL-19). His block model (broker, part 'head') has a straw hat in two straw colours above y 0.36 of the head part.
const STRAW = [0xe8d498, 0xd8c080], HAT_Y = 0.36;
export const HAT_TIER = { common: 0xd9cfb8, rare: 0x4f9bf0, epic: 0xb06cf0, legendary: 0xffbf2a };       // the game's rarity colours (props RARITY), a little fuller so a hat reads from the ride camera
// gives the head its own copy of the geometry and returns setTier(name): the straw voxels take the tier's colour, keeping their own light and dark
export function brokerHat(bg) {
  const head = bg && bg.p && bg.p.head; if (!head) return null; const spots = [];
  head.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.color) return; o.geometry = o.geometry.clone(); const p = o.geometry.attributes.position, c = o.geometry.attributes.color, k = new T.Color();
    for (let i = 0; i < c.count; i++) { if (p.getY(i) < HAT_Y - 1e-3) continue; k.setRGB(c.getX(i), c.getY(i), c.getZ(i)); const hx = k.getHex(), si = STRAW.findIndex(s => Math.abs(((s >> 16) & 255) - ((hx >> 16) & 255)) + Math.abs(((s >> 8) & 255) - ((hx >> 8) & 255)) + Math.abs((s & 255) - (hx & 255)) < 12); if (si >= 0) spots.push([c, i, si ? 0.88 : 1]); } });
  if (!spots.length) return null; let was = '';
  return name => { if (name === was) return; was = name; const k = new T.Color(HAT_TIER[name] || HAT_TIER.common); const seen = new Set(); for (const [c, i, f] of spots) { c.setXYZ(i, k.r * f, k.g * f, k.b * f); seen.add(c); } for (const c of seen) c.needsUpdate = true; };
}

// ---- the crown (ENEMY-10): a band of gold blocks with five points and a red stone in front, about 0.8 m across at scale 1, centred on its band.
let CROWN = null;
export function crownGeometry() {
  if (CROWN) return CROWN; const pos = [], nor = [], col = [], M = new T.Matrix4(), q = new T.Quaternion(), S = new T.Vector3(1, 1, 1), P = new T.Vector3(), up = new T.Vector3(0, 1, 0), k = new T.Color();
  const box = (w, h, d, x, y, z, ry, hex) => { const g = new T.BoxGeometry(w, h, d).toNonIndexed(); q.setFromAxisAngle(up, ry); P.set(x, y, z); M.compose(P, q, S); g.applyMatrix4(M); k.setHex(hex); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(k.r, k.g, k.b); } g.dispose(); };
  const R = 0.34, N = 10;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; box(0.24, 0.16, 0.07, Math.sin(a) * R, 0, Math.cos(a) * R, a, 0xe0a82e); }       // the band
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; box(0.11, 0.2, 0.07, Math.sin(a) * R, 0.17, Math.cos(a) * R, a, 0xffd23f); box(0.06, 0.08, 0.06, Math.sin(a) * R, 0.31, Math.cos(a) * R, a, 0xfff0b8); }       // five points, each tipped pale
  box(0.1, 0.1, 0.05, 0, 0, R + 0.05, 0, 0xd8303a);       // the stone in front
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return (CROWN = g);
}
export const crownMaterial = () => new T.MeshBasicMaterial({ vertexColors: true });       // unlit, like the old star crest: it reads in the night stage too
