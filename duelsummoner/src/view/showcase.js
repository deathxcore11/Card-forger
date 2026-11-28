// The showcase: one live 3D stage for menus (the Bestiary's big picture, later the offer screens). A block model stands on a lit plinth in its rarity
// or element colour, turns slowly, plays its own part motion and breathes with the music's beat; a drag turns it by hand. View only.
// One small WebGL canvas is reused: showcaseInto() moves it into a slot, and it stops drawing as soon as it leaves the page.
import { BLOCKS, loadMapModels, blockGroup, animateBlocks } from './models.js';
import { beat } from './audio.js';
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
  glow = new T.Mesh(new T.CircleGeometry(1.7, 48), new T.MeshBasicMaterial({ color: 0xe8c46e, transparent: true, opacity: 0.22, depthWrite: false })); glow.rotation.x = -Math.PI / 2; S.add(glow);
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, s: spin }; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } });
  cv.addEventListener('pointermove', e => { if (drag) spin = drag.s + (e.clientX - drag.x) * 0.012; });
  const up = () => { drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  return true;
}
// frame the model: scaled to about 1.5 m tall or 1.9 m across, standing on the plinth; the plinth fits its footprint and the camera fits both
function place(bg) {
  const box = new T.Box3().setFromObject(bg.root), sz = box.getSize(new T.Vector3()), k = Math.min(1.5 / Math.max(0.01, sz.y), 1.9 / Math.max(0.01, sz.x, sz.z));
  bg.root.scale.setScalar(k); box.setFromObject(bg.root); const c = box.getCenter(new T.Vector3()), s2 = box.getSize(new T.Vector3());
  bg.root.position.set(-c.x, 0.08 - box.min.y, -c.z); bg.h = s2.y; bg.r = Math.max(0.55, Math.hypot(s2.x, s2.z) / 2 * 0.95);
}
function frame(now) {
  raf = 0; if (!cv || !cv.isConnected) return;       // left the page: stop until the next showcaseInto
  const w = cv.clientWidth, h = cv.clientHeight; if (w > 0 && h > 0 && (cv.width !== Math.round(w * R.getPixelRatio()) || cv.height !== Math.round(h * R.getPixelRatio()))) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  const t = now / 1000, dt = Math.min(0.05, last ? t - last : 0); last = t; const calm = reduce(), B = beat();
  if (!drag) spin += dt * (calm ? 0.15 : 0.45);
  if (cur) { cur.pivot.rotation.y = spin; animateBlocks(cur.id, cur.bg, calm ? 0 : t); cur.pivot.position.y = calm ? 0 : 0.04 * Math.sin(t * 1.6); }
  const hh = cur ? cur.bg.h : 1.3, pr = cur ? cur.bg.r : 1, rad = Math.max(pr * 1.05, hh * 0.62), d = rad / 0.249 * 1.08;       // 0.249 = tan(14 deg), half the field of view
  plinth.scale.set(pr, 1, pr); ring.scale.set(pr, pr, 1); glow.scale.setScalar(pr);
  cam.position.set(0, hh * 0.5 + d * 0.3, d); cam.lookAt(0, hh * 0.42, 0);
  const pulse = calm ? 0 : B.pulse; glow.material.opacity = 0.16 + 0.14 * pulse; ring.scale.multiplyScalar(1 + 0.025 * pulse);
  R.render(S, cam); raf = requestAnimationFrame(frame);
}
// show model `id` live inside element `slot`; colour = the plinth ring and glow (rarity or element). Returns false when there is no WebGL.
export function showcaseInto(slot, id, colour) {
  if (!slot || !setup()) return false; if (cv.parentNode !== slot) slot.appendChild(cv);
  const col = new T.Color(colour || '#E8C46E'); ring.material.color.copy(col); glow.material.color.copy(col);
  if (!cur || cur.id !== id) {
    want = id; if (cur) { S.remove(cur.pivot); cur = null; }
    loadMapModels([id]).then(() => { if (want !== id || !BLOCKS[id] || (cur && cur.id === id)) return; const bg = blockGroup(BLOCKS[id]), pivot = new T.Group(); pivot.add(bg.root); place(bg); S.add(pivot); cur = { id, bg, pivot }; spin = -0.5; });
  }
  if (!raf) raf = requestAnimationFrame(frame); return true;
}
