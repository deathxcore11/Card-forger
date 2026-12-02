// The bench arena's view (dev only: loaded by src/main.js when src/core/bench.js turns the arena on; the rules are in src/sim/arena.js).
// A fixed camera about 60 degrees down over a clean round floor about 40 m across, with a dim floor beyond and no world: the map, its scenery, grass, water,
// far silhouettes, gate and threads are hidden while it is on. No rider (its body, board, shadow and marker are hidden), no HUD, prompts, minimap, FEEL or test-drop
// button: a small line at the top left says what is in the ring. The mouse wheel zooms (it starts at 0.6, closer than the whole ring; setArena({ zoom }) sets it, 0.45 to 2.4); orbit: true turns the camera slowly round the ring.
const T = window.THREE;
const PITCH = 60 * Math.PI / 180, ORBIT = 0.06, ZMIN = 0.45, ZMAX = 2.4;
const HIDE = ['dsui', 'topleft', 'topright', 'minimap', 'rideHud', 'rideHint', 'prompt', 'hint', 'banner', 'lowhp', 'speedlines', 'plate', 'arrow', 'zones', 'buffs', 'duelMarker', 'testReset', 'feelTog', 'feelPanel', 'boss', 'bosscard', 'fusion', 'tags', 'stats', 'devbar', 'buildLabel', 'debug', 'strip', 'stakes', 'rite', 'nextEvent'];

export class ArenaView {
  constructor(scene) {
    this.scene = scene; this.on = false; this.yaw = 0.6; this.zoom = 0.6; this.zoomTo = 0.6; this.orbit = false; this.r = 20; this.fit = 0; this.fitKey = '';
    const G = this.group = new T.Group(); G.visible = false; G.renderOrder = -1;
    const flat = geo => { geo.rotateX(-Math.PI / 2); return geo; }, mat = (hex, o) => new T.MeshBasicMaterial(Object.assign({ color: hex, fog: false }, o || {}));
    this.floor = new T.Mesh(flat(new T.CircleGeometry(400, 48)), mat(0x16141c)); this.floor.position.y = -0.02;       // the dim floor beyond the ring
    this.disc = new T.Mesh(flat(new T.CircleGeometry(1, 72)), mat(0x4c505a));       // the ring's floor: plain, light, flat (scaled to the radius)
    this.inner = new T.Mesh(flat(new T.RingGeometry(0.985, 1, 96)), mat(0x6a6f7c, { transparent: true, opacity: 0.7, depthWrite: false }));       // faint rings every 5 m read distance
    this.rim = new T.Mesh(flat(new T.RingGeometry(1, 1.06, 96)), mat(0xe2c27a));
    this.mid = new T.Mesh(flat(new T.CircleGeometry(0.6, 24)), mat(0x62677a));
    this.rings = []; for (let k = 1; k <= 11; k++) { const m = this.inner.clone(); this.rings.push(m); G.add(m); }
    G.add(this.floor, this.disc, this.rim, this.mid); scene.add(G);
    this.label = null; this.css = null; this.saved = null;
    this.wheel = e => { if (!this.on) return; e.preventDefault(); this.zoomTo = Math.max(ZMIN, Math.min(ZMAX, this.zoomTo * Math.exp(e.deltaY * 0.0012))); };
    if (typeof window !== 'undefined') window.addEventListener('wheel', this.wheel, { passive: false });
  }
  set(on, o) {
    o = o || {}; this.on = !!on; this.group.visible = this.on;
    if (o.orbit !== undefined) this.orbit = !!o.orbit; if (Number.isFinite(+o.zoom)) this.zoomTo = this.zoom = Math.max(ZMIN, Math.min(ZMAX, +o.zoom));
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('ds-arena', this.on);
    if (!this.css) { this.css = document.createElement('style'); this.css.textContent = HIDE.map(id => 'body.ds-arena #' + id).join(',') + '{display:none !important}' +
      '#arenaLine{position:fixed;left:14px;top:10px;z-index:70;font:12px/1.4 monospace;color:#f0e2c0;background:rgba(14,12,20,.62);border:1px solid #6b5a8c;border-radius:6px;padding:5px 9px;pointer-events:none;white-space:pre}'; document.head.appendChild(this.css); }
    if (!this.label) { this.label = document.createElement('div'); this.label.id = 'arenaLine'; document.body.appendChild(this.label); }
    this.label.style.display = this.on ? 'block' : 'none';
  }
  // the camera: fixed pitch, framed so the whole ring fits the screen at zoom 1
  cam(camera, g, input, dt) {
    const A = g.arena; if (!A) return; const cx = A.cx, cz = A.cz, cy = g.p.y; this.r = A.r || 20;
    if (this.orbit) this.yaw += dt * ORBIT; this.zoom += (this.zoomTo - this.zoom) * Math.min(1, dt * 8);
    const key = camera.fov.toFixed(2) + '|' + camera.aspect.toFixed(3) + '|' + this.r; if (key !== this.fitKey) { this.fitKey = key; this.fit = this._fit(camera); }
    const d = this.fit * this.zoom, h = d * Math.sin(PITCH), b = d * Math.cos(PITCH), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    camera.position.set(cx + sx * b, cy + h, cz + sz * b); camera.lookAt(cx, cy, cz);
    if (camera.far < d * 4) { camera.far = d * 4; camera.updateProjectionMatrix(); }
    if (input) { input.yaw = this.yaw; input.pitch = 0; }       // the summons keep their slots round the anchor, turned with the view (src/sim/monsters.js)
  }
  _fit(camera) {
    const V = camera.fov * Math.PI / 180, H = 2 * Math.atan(Math.tan(V / 2) * camera.aspect), R = this.r + 1.5;
    for (let d = 12; d < 400; d += 0.5) {
      const h = d * Math.sin(PITCH), b = d * Math.cos(PITCH), far = Math.atan2(h, b + R), near = Math.atan2(h, b - R);       // the angles down to the ring's far and near edge
      if (b - R > 0 || near > 0) { const spread = near - far, mid = Math.abs((near + far) / 2 - PITCH); if (spread + 2 * mid <= V * 0.97 && 2 * Math.atan2(R, Math.hypot(h, b)) <= H * 0.97) return d; }
    }
    return 60;
  }
  // every frame after the actors: the world and the rider hidden, the floor at the centre's height, the line
  frame(g, world, actors) {
    if (!this.on) { if (this.back) { this.back = false; for (const m of world) if (m) m.visible = true; if (actors) actors.hideRider = false; } return; }
    this.back = true; const A = g.arena; if (!A) return; const y = g.p.y;
    for (const m of world) if (m) m.visible = false;
    if (this.scene.fog) { this.scene.fog.near = 400; this.scene.fog.far = 900; }       // (put back by main when the arena goes off)
    this.floor.position.set(A.cx, y - 0.03, A.cz); this.disc.position.set(A.cx, y + 0.01, A.cz); this.disc.scale.setScalar(this.r); this.rim.position.set(A.cx, y + 0.02, A.cz); this.rim.scale.setScalar(this.r); this.mid.position.set(A.cx, y + 0.015, A.cz);
    this.rings.forEach((m, k) => { const rr = (k + 1) * 5; m.visible = rr < this.r; m.position.set(A.cx, y + 0.015, A.cz); m.scale.setScalar(rr); });
    if (actors) { actors.hideRider = true; for (const o of [actors.player, actors.rig && actors.rig.group, actors.rig && actors.rig.marker, actors.boardG, actors._bRide && actors._bRide.root]) if (o) o.visible = false; }
    if (this.label && (this.lt = (this.lt || 0) + 1) % 10 === 0) {
      let n = 0; const e = g.en; for (let i = 0; i < e.max; i++) n += e.alive[i];
      const S = g.fx3, names = S && S.stopUntil > g.t && S.stopperNames ? '\nshow-stopper: ' + S.stopperNames.join(' + ') : '', rx = S ? '  reactions ' + S.reactions : '';
      const mu = []; if (g.fxMut && g.field) for (const m of g.field.monsters) { const M = m && g.fxMut[m.id]; if (M) mu.push(M.k === 'twin' ? 'Twin-Core' : 'Prismatic +' + M.el + ' +' + M.rider); }       // the Fusions' mutations on the field
      this.label.textContent = 'ARENA  enemies ' + n + '  kills ' + (g.kills | 0) + (A.horde ? '  horde ' + A.horde : '') + rx + '  (wheel: zoom)' + (mu.length ? '\nmutation: ' + mu.join(', ') : '') + names;
    }
  }
}
