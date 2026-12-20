// The minimap and the full map: a height-shaded picture of the stage (north up), under a fog of war. Unexplored ground is hidden; the Gate, chests, stones, the broker and enemies
// show only on explored ground. The same drawing serves the small round disc in the corner and the big map screen.
import { chartBounds, chartLines, skyMap, vellum } from './field-chart.js';
import { MAP } from '../data/map.js';
import { heightAt, WALL } from '../sim/terrain.js';
import { exploredAt, FOG_CELL, FOG_TILE, tileKey } from '../sim/fog.js';

// the see-through ride HUD (owner's tap 10 Dec 9:21 PM ET): under the kit's ride HUD the small map's ground is glass (the HUD's body alpha .42: unlit ground
// at .9 of it, lit ground at .7 of it plus .3), while the dots, the arrow and the marks stay whole. The big map screen stays solid.
export const MAP_GLASS = 0.42;
const glassA = () => (typeof document !== 'undefined' && document.body && document.body.classList.contains('kit-hud') ? MAP_GLASS : 1);
const SIZE = 168, TEX = 220, TIER = [[168, 138, 88], [196, 166, 108], [214, 190, 132], [226, 208, 158], [236, 224, 186], [244, 238, 214]];

function paintBase(size, map) {
  const base = document.createElement('canvas'); base.width = base.height = size;
  const tex = document.createElement('canvas'); tex.width = tex.height = TEX;
  const tc = tex.getContext('2d'), img = tc.createImageData(TEX, TEX), span = MAP.half * 2 / TEX;
  const v2 = map && map.heights, TIER = [[168, 138, 88], [196, 166, 108], [214, 190, 132], [226, 208, 158], [236, 224, 186], [244, 238, 214]];
  for (let j = 0; j < TEX; j++) for (let i = 0; i < TEX; i++) {
    const x = -MAP.half + (i + 0.5) * span, z = -MAP.half + (j + 0.5) * span, h = heightAt(x, z), o = (j * TEX + i) * 4;
    let r, g, b;
    if (h >= WALL || (map && map.open && h > 33)) { r = 40; g = 28; b = 22; }       // the mountains of the open desert read as the dark outside
    else if (v2) {                                                                         // a designed map: tiers as tones (a step every 3 m), cliffs as dark lines, the arena bright, ramps and the road in their own tone, pits dark
      const t = TIER[Math.max(0, Math.min(5, Math.floor(h / 3) + 1))]; r = t[0]; g = t[1]; b = t[2]; if (h < -0.3) { r *= 0.6; g *= 0.6; b *= 0.6; }
      let cliff = 0; for (const [dx, dz] of [[span, 0], [0, span], [-span, 0], [0, -span]]) { const q = heightAt(x + dx, z + dz); if (q < WALL && Math.abs(q - h) > 1.6) cliff = 1; else if (q >= WALL && h < WALL) cliff = 2; }
      if (cliff === 1) { r *= 0.38; g *= 0.34; b *= 0.3; } else if (cliff === 2) { r = 70; g = 52; b = 40; }
      const k = (Math.floor(z + MAP.half)) * (MAP.half * 2) + Math.floor(x + MAP.half), fl = map.cellFlags[k]; if (fl & 8) { r = 210; g = 150; b = 90; } else if (fl & 256) { r = Math.min(255, r + 30); g = Math.min(255, g + 30); b = Math.min(255, b + 40); }
    }
    else { const k = Math.min(1, h / 30); r = 150 + k * 100; g = 115 + k * 105; b = 70 + k * 100; if (h > 0) { r *= 0.92; g *= 0.92; b *= 0.92; } }
    img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
  }  tc.putImageData(img, 0, 0);
  const c = base.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(tex, 0, 0, size, size);
  const s = size / (MAP.half * 2), X = x => (x + MAP.half) * s, big = size > 300;
  c.lineWidth = big ? 2 : 1.5; c.font = (big ? 'bold 15px' : 'bold 9px') + ' "Courier New", monospace'; c.textAlign = 'center';
  if (v2 && map._road) { c.strokeStyle = '#7a5a30'; c.lineWidth = big ? 3 : 2; c.beginPath(); map._road.main.forEach((q, k) => { if (k) c.lineTo(X(q[0]), X(q[1])); else c.moveTo(X(q[0]), X(q[1])); }); c.stroke(); }
  (map ? map.districts : []).forEach(d => {
    c.strokeStyle = d.color; let lx, ly;
    if (v2) { lx = X(d.cx); ly = X(d.cz) + 3; }       // a designed map names its districts (the full name on the big map), no outline
    else if (d.shape === 'circle') { c.beginPath(); c.arc(X(d.cx), X(d.cz), d.r * s, 0, 7); c.stroke(); lx = X(d.cx); ly = X(d.cz) + 3; }
    else { c.strokeRect(X(d.x0), X(d.z0), (d.x1 - d.x0) * s, (d.z1 - d.z0) * s); lx = X((d.x0 + d.x1) / 2); ly = X((d.z0 + d.z1) / 2) + 3; }
    c.lineWidth = big ? 4 : 3; c.strokeStyle = '#000b'; const label = v2 && big ? d.name : d.short; c.strokeText(label, lx, ly); c.lineWidth = big ? 2 : 1.5; c.fillStyle = d.color; c.fillText(label, lx, ly);
  });
  return base;
}

let MT = null;
export function setMinimapTheme(th) { MT = th && th.id !== 'desert' ? { ground: th.ground.tintA, water: th.water ? th.water[0] : 0 } : null; }
export class Minimap {
  constructor(canvas) {
    this.cv = canvas; canvas.width = SIZE; canvas.height = SIZE; this.ctx = canvas.getContext('2d'); this.map = null; this.base = null; this.big = null;
    this.tiny = document.createElement('canvas'); this.tinyV = -1; this.tinyKey = null;                     // the fog, one pixel per cell, scaled up with smoothing so its edge is soft
  }
  setMap(map) { this.map = map; this.tiles = new Map(); this.dimT = new Map(); this.base = map && map.big ? null : paintBase(SIZE, map); this.big = null; this.tinyV = -1; this.tfog = null; }
  // ---- the big world: the picture is built from the fog. Each 256 m tile is a 32 x 32 canvas, one pixel per 8 m cell, painted (height shade, a little hill shading) as the cell is first seen
  _cellPaint(g, i, j) {
    const T = FOG_TILE, tx = Math.floor(i / T), tz = Math.floor(j / T), key = tileKey(tx, tz); let t = this.tiles.get(key); if (!t) { const cv = document.createElement('canvas'); cv.width = cv.height = T; t = { cv, c: cv.getContext('2d'), tx, tz }; this.tiles.set(key, t); }
    const m = this.map, x = (i + 0.5) * FOG_CELL, z = (j + 0.5) * FOG_CELL, h = m.viewFn(x, z); let r, gg, b;
    if (h > 33) { r = 40; gg = 28; b = 22; } else { const tr = TIER[Math.max(0, Math.min(5, Math.floor(h / 4)))], sh = Math.max(-0.28, Math.min(0.28, (m.viewFn(x - 4, z - 3) - m.viewFn(x + 4, z + 3)) * 0.07)); r = tr[0] * (1 + sh); gg = tr[1] * (1 + sh); b = tr[2] * (1 + sh); }
    if (MT) { const k = (0.62 + 0.38 * Math.max(0, Math.min(1, h / 24))) * (1 + Math.max(-0.28, Math.min(0.28, (m.viewFn(x - 4, z - 3) - m.viewFn(x + 4, z + 3)) * 0.07))), c0 = m.waterY !== undefined && h < m.waterY && MT.water ? MT.water : MT.ground; r = Math.min(255, ((c0 >> 16) & 255) * k); gg = Math.min(255, ((c0 >> 8) & 255) * k); b = Math.min(255, (c0 & 255) * k); }       // a themed map paints its own ground colour (and its water)
    t.c.fillStyle = 'rgb(' + (r | 0) + ',' + (gg | 0) + ',' + (b | 0) + ')'; t.c.fillRect(i - tx * T, j - tz * T, 1, 1);
  }
  _syncTiles(g) {
    const f = g.fog; if (!f || !f.big) return;
    if (this.tfog !== f) { this.tfog = f; this.tiles = new Map(); for (const [key, arr] of f.tiles) { const tx = Math.floor(key / 512) - 128, tz = (key % 512) - 128; for (let k = 0; k < arr.length; k++) if (arr[k]) this._cellPaint(g, tx * FOG_TILE + (k % FOG_TILE), tz * FOG_TILE + ((k / FOG_TILE) | 0)); } }
    f.track = true; const a = f.added; for (let k = 0; k < a.length; k += 2) this._cellPaint(g, a[k], a[k + 1]); a.length = 0;
  }
  // the small map's unexplored ground: the same shading, dimmed, so the window is a readable picture of the land and not a black square (tiles painted one a frame)
  _dim(c, size, g, cx, cz, win, s, A = 1) {
    const T = FOG_TILE * FOG_CELL, D = this.dimT || (this.dimT = new Map()), x0 = Math.floor((cx - win / 2) / T), x1 = Math.floor((cx + win / 2) / T), z0 = Math.floor((cz - win / 2) / T), z1 = Math.floor((cz + win / 2) / T); let made = 0;
    c.save(); c.translate(size / 2 - cx * s, size / 2 - cz * s); c.imageSmoothingEnabled = true; c.globalAlpha = 0.42 * (A < 1 ? A * 0.7 + 0.3 : 1);
    for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) { const key = tileKey(tx, tz); let t = D.get(key);
      if (!t && made < 1) { made++; const cv = document.createElement('canvas'); cv.width = cv.height = FOG_TILE; const cc = cv.getContext('2d'), m = this.map; for (let j = 0; j < FOG_TILE; j++) for (let i = 0; i < FOG_TILE; i++) { const x = tx * T + (i + 0.5) * FOG_CELL, z = tz * T + (j + 0.5) * FOG_CELL, h = m.viewFn(x, z); let r, gg, b; if (h > 33) { r = 40; gg = 28; b = 22; } else { const tr = TIER[Math.max(0, Math.min(5, Math.floor(h / 4)))], sh = Math.max(-0.28, Math.min(0.28, (m.viewFn(x - 4, z - 3) - m.viewFn(x + 4, z + 3)) * 0.07)); r = tr[0] * (1 + sh); gg = tr[1] * (1 + sh); b = tr[2] * (1 + sh); } cc.fillStyle = 'rgb(' + (r | 0) + ',' + (gg | 0) + ',' + (b | 0) + ')'; cc.fillRect(i, j, 1, 1); } t = { cv }; D.set(key, t); }
      if (t) c.drawImage(t.cv, tx * T * s, tz * T * s, T * s, T * s); }
    c.restore();
  }
  // a window of the world (north up): the small map shows 360 m round the duelist, the big one the whole explored area
  _renderBig(c, size, g, yaw, big) {
    if (skyMap(c,size,g,yaw,big,big ? 1 : glassA())) return;
    this._syncTiles(g); const f = g.fog, b = f.bb; let cx = g.p.x, cz = g.p.z, win = 360;
    if (big) ({cx,cz,win}=chartBounds(g.p,b));
    const s = size / win, A = big ? 1 : glassA(); c.clearRect(0, 0, size, size); c.globalAlpha = A < 1 ? A * 0.9 : 1; c.fillStyle = 'rgb(12,10,18)'; c.fillRect(0, 0, size, size); c.globalAlpha = 1; if (big) vellum(c,size); else this._dim(c, size, g, cx, cz, win, s, A); c.save(); c.translate(size / 2 - cx * s, size / 2 - cz * s); c.imageSmoothingEnabled = true; c.globalAlpha = A < 1 ? A * 0.7 + 0.3 : 1; const T = FOG_TILE * FOG_CELL;
    for (const t of this.tiles.values()) { const x = t.tx * T, z = t.tz * T; if (x + T < cx - win / 2 || x > cx + win / 2 || z + T < cz - win / 2 || z > cz + win / 2) continue; c.drawImage(t.cv, x * s, z * s, T * s, T * s); }
    c.globalAlpha = 1; c.imageSmoothingEnabled = false; if (big) {
      c.restore(); chartLines(c,size,g,cx,cz,s);
      c.save(); c.translate(size/2-cx*s,size/2-cz*s);
    }
    this._icons(c, size, g, yaw, big, { s }); c.restore();
  }
  _fog(g) {
    const f = g.fog; if (!f) return null; if (this.tiny.width !== f.n) this.tiny.width = this.tiny.height = f.n;
    if (this.tinyV !== f.version || this.tinyKey !== f) {
      const c = this.tiny.getContext('2d'), img = c.createImageData(f.n, f.n);
      for (let k = 0; k < f.cells.length; k++) { const o = k * 4; img.data[o] = 12; img.data[o + 1] = 10; img.data[o + 2] = 18; img.data[o + 3] = f.cells[k] ? 0 : 238; }
      c.putImageData(img, 0, 0); this.tinyV = f.version; this.tinyKey = f;
    }
    return this.tiny;
  }
  _icons(c, size, g, yaw, big, view) {
    const s = view ? view.s : size / (MAP.half * 2), X = view ? (x => x * s) : (x => (x + MAP.half) * s), ex = (x, z) => exploredAt(g.fog, x, z), sq = (x, z, col, r) => { c.fillStyle = col; c.fillRect(X(x) - r, X(z) - r, r * 2, r * 2); c.lineWidth = 1; c.strokeStyle = '#000'; c.strokeRect(X(x) - r, X(z) - r, r * 2, r * 2); };
    const r0 = big ? 4 : 2.5;
    c.fillStyle = '#e0452c'; const e = g.en; for (let i = 0; i < e.max; i++) if (e.alive[i] && ex(e.x[i], e.z[i])) c.fillRect(X(e.x[i]) - 1, X(e.z[i]) - 1, 2, 2);
    const W = g.world;
    if (W) {
      for (const k of W.cchests || []) if (ex(k.x, k.z)) sq(k.x, k.z, k.open ? '#7a7a86' : '#ffffff', r0);          // chests: white, as nothing in a chest is bought (owner, 10 Dec); grey once open
      if (W.relic && !W.relic.taken && ex(W.relic.x, W.relic.z)) {                                                           // the screen-clear relic: a white four-point star with a dark edge, 1.6 times a chest mark, only once the ground there is explored
      const cx = X(W.relic.x), cy = X(W.relic.z), R = r0 * 1.6 * 1.5, q = R * 0.28; c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx + q, cy - q); c.lineTo(cx + R, cy); c.lineTo(cx + q, cy + q); c.lineTo(cx, cy + R); c.lineTo(cx - q, cy + q); c.lineTo(cx - R, cy); c.lineTo(cx - q, cy - q); c.closePath();
      c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#1a1020'; c.stroke();
    }
  for (const k of W.stones || []) if (ex(k.x, k.z)) sq(k.x, k.z, k.used ? '#6a6a72' : '#ffffff', r0);                                // Witness Stones: cyan, grey once used (they stay on the map so you know)
      for (const k of W.shrines || []) if (ex(k.x, k.z)) { const x = X(k.x), z = X(k.z); c.strokeStyle = k.done ? '#6a6a72' : '#ffffff'; c.lineWidth = big ? 3 : 2; c.beginPath(); c.arc(x, z, r0 + 1, 0, 7); c.stroke(); }          // Shrines of Tribute: a ring, grey once done
      for (const q of g.sp) if (q.asleep && q.alive && ex(q.x, q.z)) sq(q.x, q.z, '#ffa05a', r0 + 1);       // a sleeping elite or mini boss, marked once seen
      if (W.broker && ex(W.broker.x, W.broker.z)) sq(W.broker.x, W.broker.z, '#ffd23f', r0);                                          // the Broker
      if (W.altar && !W.altar.used && ex(W.altar.x, W.altar.z)) sq(W.altar.x, W.altar.z, '#c9a0ff', r0);                              // the Altar
    }
    if (g.map && g.map.gate && g.mode !== 'classic' && ex(g.map.gate.x, g.map.gate.z)) { const gx = X(g.map.gate.x), gz = X(g.map.gate.z), r = big ? 7 : 3.5; c.fillStyle = g.gate && g.gate.awake ? '#ff5a3a' : '#c0503a'; c.fillRect(gx - r, gz - r, r * 2, r * 2); c.strokeStyle = '#000'; c.lineWidth = 1; c.strokeRect(gx - r, gz - r, r * 2, r * 2); }
    // no pointer to a gate the fog of war has not shown yet: the red wind near it is the only guidance
    if (g.circle && g.circle.portal && g.mode !== 'classic') {       // the portal's pin, seen or not, once it has opened (the 5 Dec plan): a red ring with a bright core that pulses
      const x = X(g.circle.x), z = X(g.circle.z), R = (big ? 7 : 4.5) * (1 + 0.15 * Math.sin(performance.now() / 180)); c.lineWidth = big ? 3 : 2; c.strokeStyle = '#1a0806'; c.beginPath(); c.arc(x, z, R + 1.5, 0, 7); c.stroke();
      c.strokeStyle = '#ff5a40'; c.beginPath(); c.arc(x, z, R, 0, 7); c.stroke(); c.fillStyle = '#ffd0c0'; c.beginPath(); c.arc(x, z, R * 0.35, 0, 7); c.fill();
    }
    for (const ch of g.chests.concat(((g.world && g.world.cchests) || []).filter(k => k.drop))) if (!ch.open) {       // every drop still on the ground is pinned, seen or not (owner, 28 Nov)
      const cx = X(ch.x), cz = X(ch.z), q = big ? 1.7 : 1; c.fillStyle = (Math.floor(performance.now() / 350) % 2) ? '#ffe08a' : '#ff9d2a'; c.beginPath(); c.moveTo(cx, cz - 5 * q); c.lineTo(cx + 4 * q, cz); c.lineTo(cx, cz + 5 * q); c.lineTo(cx - 4 * q, cz); c.closePath(); c.fill(); c.lineWidth = 1; c.strokeStyle = '#000'; c.stroke();
    }
    if (g.pobj) for (const k of Object.keys(g.pobj.parks)) { const PS = g.pobj.parks[k], x = X(PS.x), z = X(PS.z), R = big ? 7 : 4;       // the park objectives: a park ridden this run is ringed in gold; a cleared one is stamped, a gold seal with a tick (on the overview too)
      c.lineWidth = big ? 2 : 1.5; c.strokeStyle = '#1a1020'; c.beginPath(); c.arc(x, z, R + 1, 0, 7); c.stroke(); c.strokeStyle = '#e3b04b'; c.beginPath(); c.arc(x, z, R, 0, 7); c.stroke();
      if (PS.cleared) { c.fillStyle = '#e3b04b'; c.beginPath(); c.arc(x, z, R - (big ? 1.5 : 1), 0, 7); c.fill(); c.strokeStyle = '#2a1a08'; c.lineWidth = big ? 2.2 : 1.4; c.beginPath(); c.moveTo(x - R * 0.45, z); c.lineTo(x - R * 0.1, z + R * 0.38); c.lineTo(x + R * 0.5, z - R * 0.4); c.stroke(); } }
    const px = X(g.p.x), pz = X(g.p.z), fx = -Math.sin(yaw), fz = -Math.cos(yaw), q = big ? 1.8 : 1;
    c.save(); c.translate(px, pz); c.rotate(Math.atan2(fx, -fz)); c.scale(q, q);
    c.beginPath(); c.moveTo(0, -7); c.lineTo(4.5, 5); c.lineTo(0, 2.5); c.lineTo(-4.5, 5); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#000'; c.stroke(); c.restore();
  }
  _render(c, size, base, g, yaw, big) {
    const A = big ? 1 : glassA(); c.clearRect(0, 0, size, size); c.globalAlpha = A < 1 ? A * 0.7 + 0.3 : 1; c.imageSmoothingEnabled = false; c.drawImage(base, 0, 0, size, size);
    const fog = this._fog(g); if (fog) { c.globalAlpha = A < 1 ? A * 0.9 : 1; c.imageSmoothingEnabled = true; c.drawImage(fog, 0, 0, size, size); c.imageSmoothingEnabled = false; }
    c.globalAlpha = 1; this._icons(c, size, g, yaw, big);
  }
  draw(g, yaw) { if (this.map && this.map.big) this._renderBig(this.ctx, SIZE, g, yaw, false); else if (this.base) this._render(this.ctx, SIZE, this.base, g, yaw, false); }
  drawFull(canvas, g, yaw) {
    const size = canvas.width; if (this.map && this.map.big) { this._renderBig(canvas.getContext('2d'), size, g, yaw, true); return; } if (!this.big || this.big.width !== size) this.big = paintBase(size, this.map);
    this._render(canvas.getContext('2d'), size, this.big, g, yaw, true);
  }
}

