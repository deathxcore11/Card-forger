// The showcase: one live 3D stage for menus (the Bestiary's big picture, later the offer screens). A block model stands on a lit plinth in its rarity
// or element colour, turns slowly, plays its own part motion and breathes with the music's beat; a drag turns it by hand. View only.
// One small WebGL canvas is reused: showcaseInto() moves it into a slot, and it stops drawing as soon as it leaves the page.
import { BLOCKS, loadMapModels, blockGroup, animateBlocks } from './models.js';
import { beat } from './audio.js';
import { RICH_CHEST, modelOf, richGroup } from './lookswap.js';
const T = window.THREE;
let R = null, S = null, cam = null, cv = null, cur = null, plinth = null, ring = null, glow = null, raf = 0, last = 0, drag = null, spin = 0, want = '';
const reduce = () => document.body.classList.contains('rm') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

function setup() {
  if (R) return true;
  cv = document.createElement('canvas'); cv.className = 'showcase';
  try { R = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true }); } catch (e) { R = null; return false; }
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setClearColor(0x000000, 0);
  S = new T.Scene(); cam = new T.PerspectiveCamera(28, 1, 0.01, 200);
  S.add(new T.HemisphereLight(0xfff3d6, 0x3a2f58, 0.78)); const sun = new T.DirectionalLight(0xffe2b0, 0.62); sun.position.set(2.4, 4, 3.2); S.add(sun);
  const rim = new T.DirectionalLight(0x9fd8ff, 0.35); rim.position.set(-3, 2, -3); S.add(rim);
  plinth = new T.Mesh(new T.CylinderGeometry(1, 1.08, 0.16, 40), new T.MeshLambertMaterial({ color: 0x2a2232 })); S.add(plinth);       // a low stone drum
  ring = new T.Mesh(new T.TorusGeometry(1.02, 0.025, 6, 64), new T.MeshBasicMaterial({ color: 0xe8c46e })); ring.rotation.x = Math.PI / 2; S.add(ring);
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; { const x = gc.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }       // a soft pool of light that fades to nothing, so no hard edge shows
  glow = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), new T.MeshBasicMaterial({ color: 0xe8c46e, map: new T.CanvasTexture(gc), transparent: true, opacity: 0.4, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.005; S.add(glow);
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, s: spin }; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } });
  cv.addEventListener('pointermove', e => { if (drag) spin = drag.s + (e.clientX - drag.x) * 0.012; });
  const up = () => { drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  return true;
}
// fit a model: scaled to at most `tall` high and `wide` across, standing on y = 0 at the centre (bg.h height, bg.r footprint radius)
function fit(bg, tall, wide) {
  const box = new T.Box3().setFromObject(bg.root), sz = box.getSize(new T.Vector3()), k = Math.min(tall / Math.max(0.01, sz.y), wide / Math.max(0.01, sz.x, sz.z));
  bg.root.scale.setScalar(k); box.setFromObject(bg.root); const c = box.getCenter(new T.Vector3()), s2 = box.getSize(new T.Vector3());
  bg.root.position.set(-c.x, -box.min.y, -c.z); bg.h = s2.y; bg.r = Math.max(0.3, Math.hypot(s2.x, s2.z) / 2 * 0.95);
}
const ease = x => { x = Math.max(0, Math.min(1, x)); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };       // ease out with a small overshoot
// the scene: spec.solo = one model on the plinth (Bestiary); spec.base = a source model (a chest, the Witness Stones, the Broker) with
// spec.rise = one model that rises out of it after the lid opens, or spec.orbit = several models circling above it.
function frame(now) {
  raf = 0; if (!cv || !cv.isConnected || !cv.getClientRects().length) return;       // left the page or hidden: stop until the next call
  const w = cv.clientWidth, h = cv.clientHeight; if (w > 0 && h > 0 && (cv.width !== Math.round(w * R.getPixelRatio()) || cv.height !== Math.round(h * R.getPixelRatio()))) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const t = now / 1000, dt = Math.min(0.05, last ? t - last : 0); last = t; const calm = reduce(), B = beat();
  if (!drag) spin += dt * (calm ? 0.15 : 0.45);
  let hh = 1.3, pr = 1;
  if (cur) {
    const age = calm ? 9 : t - cur.t0, base = cur.base, top = base ? base.bg.h : 0; cur.pivot.rotation.y = base ? spin * 0.25 - 0.35 : spin;
    if (base) { animateBlocks(base.id, base.bg, calm ? 0 : t, { open: age > 0.3 }); pr = Math.max(0.8, base.bg.r * 1.1); hh = top; }
    if (base && age > 0.32 && cur.lidTop === undefined) { base.bg.root.updateMatrixWorld(true); cur.lidTop = new T.Box3().setFromObject(base.bg.root).max.y - cur.pivot.position.y; }       // the open chest's full height, lid included (owner, 29 Nov: the item sank into the lid)
    if (cur.rise) { const r = cur.rise, u = ease((age - 0.4) / 0.8), rest = base ? Math.max(top * 1.05 + 0.15, (cur.lidTop || top * 1.5) + 0.14) : 0; r.g.visible = age > 0.35; r.g.position.y = top * 0.55 + u * (rest - top * 0.55) + (calm ? 0 : 0.05 * Math.sin(t * 2)); /* it rises out of the chest and comes to rest clear of the open lid */ r.g.scale.setScalar(Math.max(0.05, u)); r.g.rotation.y = spin * 2 - cur.pivot.rotation.y; animateBlocks(r.id, r.bg, calm ? 0 : t); if (base) hh = Math.max(hh, r.g.position.y + r.bg.h); else { hh = r.bg.h; pr = r.bg.r; r.g.position.y = calm ? 0 : 0.04 * Math.sin(t * 1.6); r.g.scale.setScalar(1); r.g.visible = true; r.g.rotation.y = 0; } }
    if (cur.orbit.length) { const n = cur.orbit.length, R0 = Math.max(0.9, pr * 0.95); cur.orbit.forEach((o, i) => { const u = ease((age - 0.3 - i * 0.12) / 0.7), a = spin * 0.9 + i * 6.2832 / n; o.g.visible = age > 0.25 + i * 0.12; o.g.scale.setScalar(Math.max(0.05, u)); o.g.position.set(Math.sin(a) * R0 * u, top * 0.75 + 0.25 + (calm ? 0 : 0.08 * Math.sin(t * 2 + i * 2)), Math.cos(a) * R0 * u); o.g.rotation.y = -a + spin; animateBlocks(o.id, o.bg, calm ? 0 : t); hh = Math.max(hh, o.g.position.y + o.bg.h); }); pr = Math.max(pr, R0 + 0.35); }
  }
  const rad = Math.max(pr * 1.05, hh * 0.62), d = rad / 0.249 * 1.08;       // 0.249 = tan(14 deg), half the field of view
  plinth.scale.set(pr, 1, pr); ring.scale.set(pr, pr, 1); glow.scale.setScalar(pr);
  cam.position.set(0, hh * 0.5 + d * 0.3, d); cam.lookAt(0, hh * 0.45, 0);
  const pulse = calm ? 0 : B.pulse; glow.material.opacity = 0.32 + 0.2 * pulse; ring.scale.multiplyScalar(1 + 0.025 * pulse);
  R.render(S, cam); raf = requestAnimationFrame(frame);
}
const keyOf = spec => JSON.stringify([spec.solo, spec.base, spec.rise, spec.orbit]);
// build a stage from spec inside element `slot`; colour = the plinth ring and glow. Returns false when there is no WebGL.
export function stageInto(slot, spec, colour) {
  if (!slot || !setup()) return false; if (cv.parentNode !== slot) slot.appendChild(cv);
  const col = new T.Color(colour || '#E8C46E'); ring.material.color.copy(col); glow.material.color.copy(col);
  const key = keyOf(spec);
  if (!cur || cur.key !== key) {
    want = key; if (cur) { S.remove(cur.pivot); cur = null; }
    const ids = [spec.solo, spec.base, spec.rise].concat(spec.orbit || []).filter(Boolean);
    loadMapModels(ids).then(() => {
      if (want !== key || (cur && cur.key === key)) return;
      const pivot = new T.Group(), mk = (id, tall, wide) => { const src = modelOf(id); if (!BLOCKS[src]) return null; const bg = blockGroup(BLOCKS[src]); if (id === RICH_CHEST) richGroup(bg.root); fit(bg, tall, wide); const g = new T.Group(); g.add(bg.root); pivot.add(g); return { id, bg, g }; };
      const C = { key, pivot, t0: performance.now() / 1000, base: null, rise: null, orbit: [] };
      if (spec.solo) { C.rise = mk(spec.solo, 1.5, 1.9); }
      else { C.base = spec.base ? mk(spec.base, 1.15, 1.6) : null; if (spec.rise) C.rise = mk(spec.rise, 0.95, 1.1); for (const id of spec.orbit || []) { const o = mk(id, 0.6, 0.7); if (o) C.orbit.push(o); } }
      pivot.position.y = 0.08; S.add(pivot); cur = C; spin = -0.5;
    });
  }
  if (!raf) raf = requestAnimationFrame(frame); return true;
}
// one model on the plinth (the Bestiary's big picture)
export const showcaseInto = (slot, id, colour) => stageInto(slot, { solo: id }, colour);
