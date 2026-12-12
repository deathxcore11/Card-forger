// Pictures of the baked voxel models for the cards of an offer (an item's own model, a summon's body). View only.
// A model is fetched when first asked for, drawn once with the game's renderer into a small target from a three-quarter view, and kept as a data URL.
import { BLOCKS, loadMapModels, blockMerged, blockMats } from './models.js';
import { loadBoards, boardSpec } from './boards.js';
import { RICH_CHEST, modelOf, richGroup } from './lookswap.js';
const T = window.THREE, SIZE = 192, cache = new Map(), waiting = new Map();
let R = null, S = null, cam = null; const TG = new Map();       // a target per picture size: SIZE, and twice that for a picture shown large ('<id>@2x': a big moment's creature or chest)
const target = n => { let t = TG.get(n); if (!t) { t = { rt: new T.WebGLRenderTarget(n, n), buf: new Uint8Array(n * n * 4), cv: document.createElement('canvas') }; t.cv.width = t.cv.height = n; TG.set(n, t); } return t; };
export function initThumbs(renderer) { R = renderer; }
// the draws wait their turn: each one renders, reads the pixels back and encodes a PNG on the main thread, so a screen that asks for many at once
// (Board to Outfit: every outfit of the duelist) used to draw them all in one go and freeze the menu. Now the draws share about 6 ms a frame, at least one each frame
const jobs = [], raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : f => setTimeout(f, 16); let pumping = false;
function pump() { const t0 = performance.now(); do { const j = jobs.shift(); try { j(); } catch (e) { console.warn('thumb job', e.message); } } while (jobs.length && performance.now() - t0 < 6); if (jobs.length) raf(pump); else pumping = false; }
function later(fn) { jobs.push(fn); if (!pumping) { pumping = true; raf(pump); } }
let fuseArt = null;       // actors.js hands in how a Fusion's body is made: { leaves(id) the parent body ids to load, build(id) fuses it into BLOCKS['fx_' + id] }
export function setFusionArt(f) { fuseArt = f; }
function draw(id, n) {
  const model = BLOCKS[modelOf(id)]; if (!model || !R) return null; n = n || SIZE;       /* chestRich: the Chest model in the better Chest's palette (ITEM-09) */
  if (!S) { S = new T.Scene(); S.add(new T.HemisphereLight(0xfff3d6, 0x5a4a78, 0.72)); const sun = new T.DirectionalLight(0xffe2b0, 0.5); sun.position.set(2.5, 4, 3); S.add(sun); cam = new T.PerspectiveCamera(30, 1, 0.01, 500); }
  const { rt, buf, cv } = target(n);
  const geo = blockMerged(model, 0), M = blockMats(), mesh = new T.Mesh(geo, M.solid); if (id === RICH_CHEST) richGroup(mesh); faceCard(model, geo); geo.computeBoundingBox(); const bb = geo.boundingBox, c = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3()), dn = new T.Vector3(0.55, 0.38, 0.74), ri = new T.Vector3(0, 1, 0).cross(dn).normalize(), up = dn.clone().normalize().cross(ri), tf = Math.tan(15 * Math.PI / 180) / 1.05;
  const pa = geo.attributes.position.array, p = new T.Vector3(); let d = 0;
  for (let i = 0; i < pa.length; i += 3) { p.set(pa[i] - c.x, pa[i + 1] - c.y, pa[i + 2] - c.z); const z = p.dot(dn); d = Math.max(d, z + Math.abs(p.dot(ri)) / tf, z + Math.abs(p.dot(up)) / tf); }       // just far enough that every corner of the model is in the frame, with a small margin
  d = d || 1; S.add(mesh); cam.position.set(c.x + d * 0.55, c.y + d * 0.38, c.z + d * 0.74); cam.lookAt(c); cam.updateProjectionMatrix();
  const prevT = R.getRenderTarget(), prevC = R.getClearColor(new T.Color()), prevA = R.getClearAlpha();
  try { R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(S, cam); R.readRenderTargetPixels(rt, 0, 0, n, n, buf); }
  finally { R.setRenderTarget(prevT); R.setClearColor(prevC, prevA); S.remove(mesh); geo.dispose(); }
  const ctx = cv.getContext('2d'), img = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) img.data.set(buf.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4);       // the target reads bottom row first
  ctx.putImageData(img, 0, 0); return cv.toDataURL('image/png');
}
// a rider stands facing forward on its board (the owner's pick, 10 Dec 6:41 PM ET): in its picture the model's own card (and its trail) is turned a quarter
// under the feet, so it runs the way the rider faces (the model's +z) and the feet stand side by side on it, as in the ride
function faceCard(model, geo) {
  const on = new Set(); model.parts.forEach((p, i) => { if (p.name === 'card' || p.name === 'trail') on.add(i); }); if (!on.size || !model.parts.some(p => p.name === 'card') || !model.parts.some(p => p.name === 'legs' || p.name === 'torso')) return;       // a rider only (a Sleeve's card model has no body)
  const ci = model.parts.findIndex(p => p.name === 'card'), P = geo.attributes.position.array, N = geo.attributes.normal.array, A = geo.attributes.aPart.array;
  let cx = 0, cz = 0, n = 0; for (let v = 0; v < A.length; v++) if (A[v] === ci) { cx += P[v * 3]; cz += P[v * 3 + 2]; n++; } if (!n) return; cx /= n; cz /= n;
  for (let v = 0; v < A.length; v++) { if (!on.has(A[v])) continue; const k = v * 3, x = P[k] - cx, z = P[k + 2] - cz, nx = N[k], nz = N[k + 2]; P[k] = cx - z; P[k + 2] = cz + x; N[k] = -nz; N[k + 2] = nx; }
  geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; }
// the picture of model `id` into <img> `el` (now if it is ready, else when it has loaded); the img stays hidden if there is no such model
export function thumbInto(el, id) {
  if (!R || !id) return; const have = cache.get(id); if (have) { el.src = have; el.hidden = false; return; }
  if (cache.has(id)) return;       // known missing
  let L = waiting.get(id); if (L) { L.push(el); return; } L = [el]; waiting.set(id, L);
  const big = /@2x$/.test(id), mid = big ? id.slice(0, -3) : id, n = big ? SIZE * 2 : SIZE;
  const fx = mid.startsWith('fx_') && fuseArt, need = fx ? fuseArt.leaves(mid.slice(3)) : [modelOf(mid)];       // a Fusion's fused body: its parents' bodies load first, then the body is fused (the field's own rule)
  loadMapModels(need).then(() => later(() => { let url = null; try { if (fx) fuseArt.build(mid.slice(3)); url = draw(mid, n) || (fx && need[0] ? draw(need[0], n) : null); }       /* no fused body (the block runtime is missing): its first parent's body, never a blank card */ catch (e) { console.warn('thumb', id, e.message); } cache.set(id, url); waiting.delete(id); if (url) for (const q of L) { q.src = url; q.hidden = false; } }));
}
// A board's picture (the Wardrobe, the Deck Box, a board toast): the boards engine's own board for id ('wend-3'), drawn once from above its near side, without its trail
const BW_ = 288, BH_ = 160; let brt = null, bS = null, bcam = null, bbuf = null, bcv = null;
function drawBoard(spec) {
  if (!R || !spec) return null; const api = window.BOARDS.make(spec, { shadow: false });
  if (!brt) { brt = new T.WebGLRenderTarget(BW_, BH_); bS = new T.Scene(); bS.add(new T.HemisphereLight(0xfff3d6, 0x5a4a78, 0.8)); const sun = new T.DirectionalLight(0xffe2b0, 0.6); sun.position.set(-2, 5, 3); bS.add(sun); bcam = new T.PerspectiveCamera(30, BW_ / BH_, 0.1, 2000); bbuf = new Uint8Array(BW_ * BH_ * 4); bcv = document.createElement('canvas'); bcv.width = BW_; bcv.height = BH_; }
  const g = api.g; for (const o of [api.trail, api.land, api.halo]) if (o && o.parent) o.parent.remove(o);       // the board alone: no trail, landing ring or glow sprite
  if (api.update) api.update(0, 0, 0, 0, 1);
  bS.add(g); g.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(api.face || g); bb.min.y = Math.min(bb.min.y, 0); const c = bb.getCenter(new T.Vector3()), sz = bb.getSize(new T.Vector3());       // the face's box: the land ring's plane is wider than the board
  const t = Math.tan(15 * Math.PI / 180), d = Math.max(sz.x / (2 * t * bcam.aspect), (sz.z * 0.8 + sz.y) / (2 * t)) * 1.12;
  bcam.position.set(c.x, c.y + d * 0.78, c.z + d * 0.63); bcam.lookAt(c); bcam.updateProjectionMatrix();
  const prevT = R.getRenderTarget(), prevC = R.getClearColor(new T.Color()), prevA = R.getClearAlpha();
  try { R.setRenderTarget(brt); R.setClearColor(0x000000, 0); R.clear(); R.render(bS, bcam); R.readRenderTargetPixels(brt, 0, 0, BW_, BH_, bbuf); }
  finally { R.setRenderTarget(prevT); R.setClearColor(prevC, prevA); bS.remove(g); try { api.dispose(); } catch (e) { /* already gone */ } }
  const ctx = bcv.getContext('2d'), img = ctx.createImageData(BW_, BH_);
  for (let y = 0; y < BH_; y++) img.data.set(bbuf.subarray((BH_ - 1 - y) * BW_ * 4, (BH_ - y) * BW_ * 4), y * BW_ * 4);
  ctx.putImageData(img, 0, 0); return bcv.toDataURL('image/png');
}
// the picture of board `id` ('<duelist>-<k>') into `el`, once the boards engine is there; nothing when the engine or the board is missing
export function boardThumbInto(el, id) {
  const key = 'board:' + id; if (!R || !id) return; const have = cache.get(key); if (have) { el.src = have; el.hidden = false; return; }
  if (cache.has(key)) return;
  let L = waiting.get(key); if (L) { L.push(el); return; } L = [el]; waiting.set(key, L);
  loadBoards().then(ok => later(() => { let url = null; if (ok) try { const ch = String(id).replace(/-\d+$/, ''), sp = boardSpec(ch, id); url = sp && sp.id === id ? drawBoard(sp) : null; } catch (e) { console.warn('board thumb', id, e.message); }
    cache.set(key, url); waiting.delete(key); if (url) for (const q of L) { q.src = url; q.hidden = false; } }));
}
export { HAND_BODY, summonArt } from '../data/summonArt.js';
