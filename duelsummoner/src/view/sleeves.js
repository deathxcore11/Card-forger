// The Sleeves on the board (the owner's yes, 5 Dec 4:46 PM ET; Bible ch.7 CARD-12, ported from the Bible's Sleeves tab, bible/tool/plugins/bible-sleeves.js).
// Up to four sleeves a run, one spot each: slot 1 wraps the deck (see-through in the middle, so the board's own art shows), slot 2 lights the underglow and
// throws its pool on the ground, slot 3 braids round the board's own trail (the trail stays), slot 4 sends motes round the rider.
// A family has one colour (src/data/sleeves.js), a level grows a sleeve from faint (level 1) to full (99), a level-up roll shows as a ring in its rarity's colour
// at that spot (a ring, never a flash), each spot keeps one beat (wrap: the bar, underglow: every beat, braid: beats 2 and 4, motes: the off-beat) and nothing
// lights faster than once a beat. Reduce motion holds them still. They are the player's own effects, so Options > Visual > Effects fades them.
// Two or more of one family are tied by a thread of its light and swell together on the bar; four of one family show the family's crest on the wrap. Look only.
// Built in the board's own block frame (23 blocks long, nose at +x, like src/view/boards.js makeBoard), so the numbers are the Bible's.
import { sleeveMotif, sleeveColor, sleeveStrength, sleeveBeats, sleeveSets, SLEEVE_ROLL_COLOR, rollOfStep } from '../data/sleeves.js';

const T = window.THREE, BLOCK = 2.0 / 23;       // the board is 2.0 m long, 23 blocks

/* ---------- the motifs: one white sign in a unit cell, drawn on a canvas (the sleeve art's sign, small) */
function motif(c, m, x, y, s) {
  const h = s / 2; c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.5, s * 0.11); c.lineCap = c.lineJoin = 'round';
  const P = pts => { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0] * h, q[1] * h) : c.moveTo(q[0] * h, q[1] * h))); };
  const dot = (a, b, r) => { c.beginPath(); c.arc(a * h, b * h, r * h, 0, 7); c.fill(); };
  switch (m) {
    case 'chevron': P([[-0.7, 0.5], [0, -0.3], [0.7, 0.5]]); c.stroke(); P([[-0.7, 0.05], [0, -0.75], [0.7, 0.05]]); c.stroke(); break;
    case 'tick': for (let i = -1; i <= 1; i++) { P([[i * 0.55, -0.6], [i * 0.55, 0.6]]); c.stroke(); } break;
    case 'bars': [[-0.6, 0.2], [0, -0.2], [0.6, -0.65]].forEach(([a, b]) => { c.fillRect((a - 0.17) * h, b * h, 0.34 * h, (0.7 - b) * h); }); break;
    case 'shard': P([[0, -0.85], [0.4, 0], [0, 0.85], [-0.4, 0]]); c.closePath(); c.fill(); break;
    case 'crack': P([[-0.2, -0.85], [0.15, -0.3], [-0.25, 0.1], [0.2, 0.5], [-0.05, 0.85]]); c.stroke(); break;
    case 'dash': P([[-0.85, 0], [0.85, 0]]); c.stroke(); dot(0.85, 0, 0.14); break;
    case 'ring': c.beginPath(); c.arc(0, 0, 0.6 * h, 0, 7); c.stroke(); dot(0, 0, 0.15); break;
    case 'arrowin': P([[-0.8, 0], [-0.15, 0]]); c.stroke(); P([[-0.45, -0.32], [-0.12, 0], [-0.45, 0.32]]); c.stroke(); P([[0.8, 0], [0.15, 0]]); c.stroke(); P([[0.45, -0.32], [0.12, 0], [0.45, 0.32]]); c.stroke(); break;
    case 'star': P([[0, -0.85], [0.2, -0.2], [0.85, 0], [0.2, 0.2], [0, 0.85], [-0.2, 0.2], [-0.85, 0], [-0.2, -0.2]]); c.closePath(); c.fill(); break;
    case 'drip': c.beginPath(); c.moveTo(0, -0.8 * h); c.quadraticCurveTo(0.6 * h, 0.1 * h, 0, 0.7 * h); c.quadraticCurveTo(-0.6 * h, 0.1 * h, 0, -0.8 * h); c.fill(); break;
    case 'xmark': P([[-0.6, -0.6], [0.6, 0.6]]); c.stroke(); P([[0.6, -0.6], [-0.6, 0.6]]); c.stroke(); break;
    case 'heart': c.beginPath(); c.moveTo(0, 0.75 * h); c.bezierCurveTo(-1.1 * h, -0.1 * h, -0.45 * h, -0.95 * h, 0, -0.35 * h); c.bezierCurveTo(0.45 * h, -0.95 * h, 1.1 * h, -0.1 * h, 0, 0.75 * h); c.fill(); break;
    case 'dots': dot(-0.5, 0.3, 0.2); dot(0.5, 0.3, 0.2); dot(0, -0.45, 0.2); break;
    case 'link': c.beginPath(); c.ellipse(-0.3 * h, 0, 0.42 * h, 0.25 * h, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(0.3 * h, 0, 0.42 * h, 0.25 * h, 0, 0, 7); c.stroke(); break;
    case 'vein': P([[0, 0.85], [0, 0], [-0.55, -0.65]]); c.stroke(); P([[0, 0], [0.55, -0.65]]); c.stroke(); P([[0, 0.35], [0.45, 0.05]]); c.stroke(); break;
    case 'echo': for (let r = 0.25; r < 0.9; r += 0.3) { c.beginPath(); c.arc(-0.4 * h, 0, r * h, -0.9, 0.9); c.stroke(); } break;
    case 'plate': P([[-0.6, -0.7], [0.6, -0.7], [0.6, 0.1], [0, 0.8], [-0.6, 0.1]]); c.closePath(); c.fill(); break;
    case 'stitch': P([[-0.75, 0], [0.75, 0]]); c.stroke(); for (let i = -1; i <= 1; i++) { P([[i * 0.45 - 0.15, -0.35], [i * 0.45 + 0.15, 0.35]]); c.stroke(); } break;
    case 'spike': P([[-0.7, 0.7], [-0.35, -0.6], [0, 0.7], [0.35, -0.6], [0.7, 0.7]]); c.stroke(); break;
    case 'thorn': c.beginPath(); c.moveTo(-0.8 * h, 0.3 * h); c.quadraticCurveTo(0, -0.6 * h, 0.8 * h, 0.3 * h); c.stroke(); P([[-0.3, -0.08], [-0.42, -0.5]]); c.stroke(); P([[0.3, -0.08], [0.42, -0.5]]); c.stroke(); break;
    case 'note': dot(-0.25, 0.45, 0.25); P([[-0.02, 0.45], [-0.02, -0.75], [0.5, -0.5]]); c.stroke(); break;
    case 'wave': c.beginPath(); c.moveTo(-0.85 * h, 0); c.bezierCurveTo(-0.45 * h, -0.7 * h, -0.15 * h, -0.7 * h, 0, 0); c.bezierCurveTo(0.15 * h, 0.7 * h, 0.45 * h, 0.7 * h, 0.85 * h, 0); c.stroke(); break;
    case 'diamond': P([[0, -0.7], [0.7, 0], [0, 0.7], [-0.7, 0]]); c.closePath(); c.stroke(); P([[-0.85, 0], [0.85, 0]]); c.stroke(); break;
    case 'dotline': dot(-0.6, 0, 0.16); dot(0, 0, 0.16); dot(0.6, 0, 0.16); break;
    case 'bell': c.beginPath(); c.moveTo(-0.6 * h, 0.45 * h); c.quadraticCurveTo(-0.5 * h, -0.8 * h, 0, -0.8 * h); c.quadraticCurveTo(0.5 * h, -0.8 * h, 0.6 * h, 0.45 * h); c.closePath(); c.fill(); dot(0, 0.7, 0.15); break;
    case 'pip': c.strokeRect(-0.65 * h, -0.65 * h, 1.3 * h, 1.3 * h); dot(-0.3, -0.3, 0.14); dot(0, 0, 0.14); dot(0.3, 0.3, 0.14); break;
    case 'eye': c.beginPath(); c.moveTo(-0.85 * h, 0); c.quadraticCurveTo(0, -0.75 * h, 0.85 * h, 0); c.quadraticCurveTo(0, 0.75 * h, -0.85 * h, 0); c.stroke(); dot(0, 0, 0.22); break;
    default: dot(0, 0, 0.4);
  }
  c.restore();
}
/* ---------- the textures, made once per sign and kept */
const TEX = {};
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (key, make) => TEX[key] || (TEX[key] = new T.CanvasTexture(make()));
const spriteTex = m => tex('sp-' + m, () => { const c = cv(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); motif(x, m, 32, 32, 40); return c; });
const tileTex = m => { const t = tex('tl-' + m, () => { const c = cv(64, 32), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 32); x.globalCompositeOperation = 'lighter'; motif(x, m, 32, 16, 24); return c; }); t.wrapS = T.RepeatWrapping; return t; };
// the wrap: a sleeve's border band of its sign round a clear middle, a keyline and a faint foil sheen; a full set adds the family crest
const wrapTex = (m, crest) => tex('wr-' + m + (crest ? '-c' : ''), () => { const W = 512, H = 288, c = cv(W, H), x = c.getContext('2d'), b = 44, g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, 'rgba(255,255,255,.07)'); g.addColorStop(0.55, 'rgba(255,255,255,.02)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H); x.clearRect(b + 6, b + 6, W - 2 * b - 12, H - 2 * b - 12);
  x.fillStyle = 'rgba(255,255,255,.38)'; x.fillRect(0, 0, W, b); x.fillRect(0, H - b, W, b); x.fillRect(0, 0, b, H); x.fillRect(W - b, 0, b, H);
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6); x.lineWidth = 2; x.strokeRect(b + 4, b + 4, W - 2 * b - 8, H - 2 * b - 8);
  for (let i = 0; i < 12; i++) { motif(x, m, (i + 0.5) * W / 12, b / 2, 20); motif(x, m, (i + 0.5) * W / 12, H - b / 2, 20); }
  for (let j = 1; j < 5; j++) { motif(x, m, b / 2, j * H / 5, 18); motif(x, m, W - b / 2, j * H / 5, 18); }
  if (crest) { x.globalAlpha = 0.5; motif(x, m, W / 2, H / 2, 110); x.globalAlpha = 1; x.beginPath(); x.arc(W / 2, H / 2, 78, 0, 7); x.lineWidth = 3; x.stroke(); }
  return c; });
const bandTex = (m, n) => tex('bd-' + m + '-' + n, () => { const W = 64 * n, c = cv(W, 48), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 48);
  g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.12, 'rgba(255,255,255,.22)'); g.addColorStop(0.88, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,.7)'); x.fillStyle = g; x.fillRect(0, 0, W, 48);
  for (let i = 0; i < n; i++) motif(x, m, (i + 0.5) * 64, 24, 26); return c; });
const glowTex = m => tex('gl-' + m, () => { const c = cv(256, 256), x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 6, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,.6)'); g.addColorStop(0.35, 'rgba(255,255,255,.24)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.globalAlpha = 0.8; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; motif(x, m, 128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84, 22); } return c; });
const ringTex = () => tex('ring', () => { const c = cv(128, 128), x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.stroke(); x.globalAlpha = 0.35; x.lineWidth = 16; x.stroke(); return c; });
const addMat = (map, extra) => new T.MeshBasicMaterial(Object.assign({ color: 0xffffff, map: map || null, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }, extra || {}));

const SEG = 48, NM = 44, RING_S = 0.7;
export class SleeveView {
  constructor() {
    const root = this.root = new T.Group(), inner = this.inner = new T.Group(); root.scale.setScalar(BLOCK); root.position.y = 0.02; inner.rotation.y = -Math.PI / 2; root.add(inner);
    const wrap = new T.Mesh(new T.PlaneGeometry(27.5, 15.5), addMat()); wrap.rotation.x = -Math.PI / 2; wrap.renderOrder = 3; inner.add(wrap);
    const walls = [[27.5, 0, 7.75, 0, 8], [27.5, 0, -7.75, 0, 8], [15.5, 13.75, 0, Math.PI / 2, 4], [15.5, -13.75, 0, Math.PI / 2, 4]].map(([len, x, z, ry, n]) => { const m = new T.Mesh(new T.PlaneGeometry(len, 3.2), addMat()); m.position.set(x, 0, z); m.rotation.y = ry; m.renderOrder = 3; m.n = n; inner.add(m); return m; });
    const pool = new T.Mesh(new T.PlaneGeometry(46, 30), addMat()); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 1; inner.add(pool);
    const under = new T.Mesh(new T.PlaneGeometry(26, 14), addMat()); under.rotation.x = Math.PI / 2; under.renderOrder = 1; inner.add(under);
    const braid = [0, 1].map(() => { const g = new T.PlaneGeometry(1, 1, SEG, 1); g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
      const m = new T.Mesh(g, addMat(null, { vertexColors: true })); m.frustumCulled = false; m.renderOrder = 2; inner.add(m); return m; });
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(NM * 3), 3));
    const motes = new T.Points(pg, new T.PointsMaterial({ size: 0.5, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true })); motes.frustumCulled = false; motes.renderOrder = 4; inner.add(motes);
    const seeds = Array.from({ length: NM }, (_, i) => ({ a: i * 2.399, r: 9 + (i * 7 % 5), y: 6 + (i * 13 % 26), w: 0.5 + (i % 3) * 0.22 }));
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(new Float32Array(4 * 3), 3));
    const links = new T.LineLoop(lg, new T.LineBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending })); links.frustumCulled = false; links.visible = false; inner.add(links);
    const rings = []; for (let i = 0; i < 6; i++) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), addMat(ringTex())); m.visible = false; m.renderOrder = 5; inner.add(m); rings.push({ m, t: -9, i: 0 }); }
    this.s = { wrap, walls, pool, under, braid, motes, seeds, links, rings }; this.last = [null, null, null, null]; this.top = 2.02; this.poolY = -4.4; this.t = 0;
  }
  // anchors of the four spots, in the board's block frame: the deck, the ground under it, the trail's start, the rider's chest
  anchor(i) { return [[0, this.top + 0.3, 0], [0, this.poolY + 0.2, 0], [-14, 0.8, 0], [0, this.top + 17, 0]][i]; }
  ring(i, col) {
    const R = this.s.rings.find(r => this.t - r.t > RING_S) || this.s.rings[0], a = this.anchor(i);
    R.m.position.set(a[0], a[1], a[2]); R.m.rotation.set(i === 2 ? 0 : -Math.PI / 2, i === 2 ? Math.PI / 2 : 0, 0); R.m.material.color.set(col); R.t = this.t; R.i = i; R.m.visible = true;
  }
  // slots: the run's four Sleeve slots (g.field.spells); top: the deck's height over the board's root in blocks; groundDown: metres from the board's root down to the
  // ground; beat: beats since the bar began; reduce: Reduce motion; op: the own-effects opacity (Options > Visual > Effects)
  update(slots, o) {
    const dt = Math.min(0.1, o.dt || 0.016), red = !!o.reduce, P = sleeveBeats(o.beat === undefined ? this.t * 2 : o.beat, red), op = Math.max(0.2, Math.min(1, o.op === undefined ? 1 : o.op));
    this.t += dt; const t = this.t, s = this.s; this.root.visible = true;       /* (the board group hides its children when the ride card first loads) */ this.top = o.top || 2.02; this.poolY = -Math.min(70, Math.max(1, (o.groundDown || 0.4) / BLOCK));
    const sets = sleeveSets(slots), bar = P[0];
    for (let i = 0; i < 4; i++) {
      const sp = slots && slots[i], on = !!sp, m = on ? sleeveMotif(sp.id) : null, C = on ? sleeveColor(sp.id) : '#ffffff', q = on ? sleeveStrength(sp.level) : 0, fam = on ? sets[Object.keys(sets).find(f => sets[f].includes(i))] : null, n = fam ? fam.length : 0;
      const pulse = (0.62 + 0.38 * Math.min(1, P[i] + (n >= 2 ? 0.5 * bar : 0))) * op;
      // a level-up: the step it added names its roll's rarity, and a ring in that colour opens at the spot
      const L = this.last[i]; if (on && L && L.id === sp.id && sp.level > L.level) { const sum = sp.sum === undefined ? sp.level : sp.sum, ls = L.sum === undefined ? L.level : L.sum; this.ring(i, SLEEVE_ROLL_COLOR[rollOfStep((sum - ls) / (sp.level - L.level))]); }
      else if (on && (!L || L.id !== sp.id)) this.ring(i, SLEEVE_ROLL_COLOR[rollOfStep((sp.sum === undefined ? 1 : sp.sum - (sp.level - 1)))]);       // a sleeve put on: its card's roll
      this.last[i] = on ? { id: sp.id, level: sp.level, sum: sp.sum } : null;
      if (i === 0) { s.wrap.visible = on; s.wrap.position.y = this.top + 0.12; if (on) { const mp = wrapTex(m, n === 4); if (s.wrap.material.map !== mp) { s.wrap.material.map = mp; s.wrap.material.needsUpdate = true; } s.wrap.material.color.set(C); s.wrap.material.opacity = Math.min(1, (0.35 + 0.65 * q) * pulse); }
        for (const w of s.walls) { w.visible = on; if (!on) continue; w.position.y = this.top - 1.1; const mp = bandTex(m, w.n); if (w.material.map !== mp) { w.material.map = mp; w.material.needsUpdate = true; } w.material.color.set(C); w.material.opacity = Math.min(1, (0.3 + 0.7 * q) * pulse); } }
      if (i === 1) { const far = Math.max(0, 1 - (-this.poolY * BLOCK - 1) / 5);       // the ground pool fades as the board climbs (gone by about 6 m up)
        [s.pool, s.under].forEach((w, j) => { w.visible = on && (j === 1 || far > 0); if (!w.visible) return; const mp = glowTex(m); if (w.material.map !== mp) { w.material.map = mp; w.material.needsUpdate = true; } w.material.color.set(C);
          w.material.opacity = Math.min(1, (0.3 + 0.7 * q) * pulse * (j ? 0.55 : 0.85 * far)); w.scale.setScalar(0.75 + 0.6 * q); w.position.y = j ? this.top - 3.2 : this.poolY + 0.08; }); }
      if (i === 2) { const len = 12 + 40 * q, x0 = -11.5, rad = 1.4 + 1.2 * q, spin = red ? 0 : t * 6, col = on ? new T.Color(C) : null;
        s.braid.forEach((w, j) => { w.visible = on; if (!on) return; const pa = w.geometry.attributes.position, ca = w.geometry.attributes.color, N = SEG + 1;
          for (let k = 0; k < N; k++) { const u = k / SEG, x = x0 - u * len, ph = j * Math.PI + u * 9 - spin, cy = 0.8 + Math.sin(ph) * rad, cz = Math.cos(ph) * rad, hw = (0.7 + 0.5 * q) * (1 - u * 0.55), f = Math.pow(1 - u, 1.2) * (0.35 + 0.65 * q) * pulse;
            pa.setXYZ(k, x, cy + hw, cz); pa.setXYZ(k + N, x, cy - hw, cz); ca.setXYZ(k, col.r * f, col.g * f, col.b * f); ca.setXYZ(k + N, col.r * f, col.g * f, col.b * f); }
          pa.needsUpdate = ca.needsUpdate = true; const mp = tileTex(m); if (w.material.map !== mp) { w.material.map = mp; w.material.needsUpdate = true; } mp.repeat.set(len / 4, 1); mp.offset.x = red ? 0 : (t * 1.5) % 1; }); }
      if (i === 3) { s.motes.visible = on; if (on) { const cnt = Math.round(6 + 38 * q), pa = s.motes.geometry.attributes.position; s.motes.geometry.setDrawRange(0, cnt);
          for (let k = 0; k < cnt; k++) { const z = s.seeds[k], a = z.a + t * z.w * (red ? 0 : 1), r = z.r * (1 + 0.22 * P[3]); pa.setXYZ(k, Math.cos(a) * r - 2, this.top + z.y, Math.sin(a) * r); }
          pa.needsUpdate = true; const mp = spriteTex(m); if (s.motes.material.map !== mp) { s.motes.material.map = mp; s.motes.material.needsUpdate = true; } s.motes.material.color.set(C); s.motes.material.opacity = Math.min(1, (0.35 + 0.45 * q) * pulse); s.motes.material.size = (0.12 + 0.1 * q) / 0.6;       /* small signs, 0.12 to 0.22 m (the camera's 62 degrees), so they never fog the rider on bright sand */ } }
    }
    // two or more of one family: a thread of its light joins their spots
    const big = Object.entries(sets).filter(([, a]) => a.length >= 2).sort((a, b) => b[1].length - a[1].length)[0];
    s.links.visible = !!big; if (big) { const pa = s.links.geometry.attributes.position; big[1].forEach((i, k) => { const a = this.anchor(i); pa.setXYZ(k, a[0], a[1], a[2]); }); s.links.geometry.setDrawRange(0, big[1].length); pa.needsUpdate = true;
      s.links.material.color.set(sleeveColor(slots[big[1][0]].id)); s.links.material.opacity = (0.4 + 0.5 * bar) * op; }
    for (const R of s.rings) { const k = (t - R.t) / RING_S; R.m.visible = k >= 0 && k < 1; if (R.m.visible) { const z = (R.i === 3 ? 14 : R.i === 1 ? 20 : 8) * (red ? 1.4 : 0.6 + 1.6 * k);       /* Reduce motion: the ring stays its size and only fades */ R.m.scale.set(z, z, 1); R.m.material.opacity = (1 - k) * 0.9 * op; } }
    return P;
  }
  dispose() { this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); if (this.root.parent) this.root.parent.remove(this.root); }
}
