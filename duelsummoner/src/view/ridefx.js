// What the card ride tells the player, drawn (view only: it reads the ride state and the sim's events and never writes to either).
//   a landing: clean = a small gold ring and a few gold sparks at the card; sloppy = sparks off the card's edge and one short word; a bail = one short word
//              (the dust and the shake of a bail are the main loop's own)
//   the crouch charge: a gold glow under the card that grows with ride.charge, and beats softly once it is full
//   the 180 slide and the revert: a spray of sand off the card's edge for as long as the slide lasts
//   a wall plant and a wall bounce: a burst on the wall side; a boost pop: a cyan ring, a jet of sparks behind the card and a light flash
// Colours: gold e0b765 for the ride, cyan 46e0ff for a boost, red ff3b30 for the bail word only. Everything sits at the card, low on the screen, and is gone within
// half a second (the words within a second). With reduce motion: no flash, no beat on the glow, a third of the sparks.
const GOLD = 0xe0b765, CREAM = 0xfff2c0, SAND = 0xead2a0, CYAN = 0x46e0ff, RED = '#ff3b30';
export class RideFx {
  constructor(scene, fx, T) {
    this.fx = fx; this.air = 0; this.list = null; this.n = 0; this.rev = false; this.t = 0;
    const m = new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
    const g = this.glow = new T.Mesh(new T.RingGeometry(0.72, 1, 32), m); g.rotation.x = -Math.PI / 2; g.visible = false; g.renderOrder = 3; scene.add(g);
    const rim = new T.Mesh(new T.RingGeometry(1, 1.09, 32), new T.MeshBasicMaterial({ color: 0x1b1220, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide })); g.add(rim); this.rim = rim;       // an ink line round it, so the gold reads on pale sand
    const m2 = new T.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const c = this.core = new T.Mesh(new T.CircleGeometry(0.45, 20), m2); c.rotation.x = -Math.PI / 2; c.visible = false; c.renderOrder = 3; scene.add(c);
  }
  get calm() { return !!this.fx.rm_; }
  _n(n) { return this.calm ? Math.max(1, Math.round(n / 3)) : n; }
  // sparks thrown from a point, fanned about a direction on the ground (dx, dz), with a little lift
  _spray(x, y, z, dx, dz, n, hex, speed, spread) { const fx = this.fx; for (let k = 0, N = this._n(n); k < N; k++) { const a = (Math.random() - 0.5) * spread, c = Math.cos(a), s = Math.sin(a), v = speed * (0.5 + Math.random() * 0.7);
    fx.spark(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5, (dx * c - dz * s) * v, 0.6 + Math.random() * 1.6, (dx * s + dz * c) * v, Math.random() < 0.5 ? hex : CREAM, 0.14 + Math.random() * 0.08, 0.28 + Math.random() * 0.14); } }
  // the sim's events (the main loop's onEvent hands every one over). p: the player, gy: the ground height under it
  event(type, a, b, c, data, p, gy) {
    const fx = this.fx, rd = p && p.ride; if (!rd) return; const x = p.x, z = p.z, y = (gy === undefined ? p.y : gy) + 0.08, hx = Math.sin(rd.heading), hz = Math.cos(rd.heading);
    if (type === 'landing') { if (data === 'clean' && this.air > 0.3) { fx.ring(x, y, z, 1.25, GOLD, 0.28); this._spray(x, y + 0.1, z, hx, hz, 8, GOLD, 2.2, 6.28); } this.air = 0; }
    else if (type === 'stumble') { this._spray(x, y + 0.1, z, -hz, hx, 7, SAND, 3.2, 1.2); this._spray(x, y + 0.1, z, hz, -hx, 7, SAND, 3.2, 1.2); fx.word(x, p.y + 1.9, z, 'Sloppy', '#ead2a0'); }
    else if (type === 'bailed') fx.word(x, p.y + 1.9, z, 'Bail', RED);
    else if (type === 'boost' && c === 1) { fx.ring(x, y, z, 1.6, CYAN, 0.3); this._spray(x - hx * 0.9, y + 0.15, z - hz * 0.9, -hx, -hz, 14, CYAN, 6, 0.7); fx.flash(0.1, '#46e0ff'); }       // the Boost Pop
  }
  // every frame, after the sim: the glow under the card, the slide sprays, and the tricks that come with no event of their own (read off the combo's list)
  frame(g, dt, gy) {
    const p = g.p, rd = p && p.ride && p.ride.on ? p.ride : null, G = this.glow, C = this.core; this.t += dt;
    if (!rd || (g.over && !g.won)) { G.visible = C.visible = false; this.list = null; this.rev = false; this.air = 0; return; }
    if (!p.grounded && !rd.grind) this.air += dt;
    const hx = Math.sin(rd.heading), hz = Math.cos(rd.heading), y = (gy === undefined ? p.y : gy) + 0.16;       /* over the ground marks, under the card (which hovers at 0.3 m and more) */
    // the crouch charge
    const ch = p.grounded && rd.crouch > 0 ? Math.max(0, Math.min(1, rd.charge || 0)) : 0; this.ch = (this.ch || 0) + (ch - (this.ch || 0)) * Math.min(1, dt * (ch > (this.ch || 0) ? 14 : 9)); const k = this.ch;
    if (k > 0.02) { const beat = k > 0.97 && !this.calm ? 0.08 * Math.sin(this.t * 14) : 0, R = 0.9 + 1.0 * k + beat; G.visible = C.visible = true; G.position.set(p.x, y, p.z); C.position.set(p.x, y + 0.01, p.z); G.scale.setScalar(R); C.scale.setScalar(0.6 + 0.9 * k);
      G.material.opacity = 0.35 + 0.6 * k; this.rim.material.opacity = 0.25 + 0.4 * k; C.material.opacity = 0.1 + 0.3 * k * k; G.material.color.setHex(k > 0.97 ? CREAM : GOLD); }
    else G.visible = C.visible = false;
    // the 180 slide: sand off the leading edge for as long as it lasts; the revert: off both rails of the card
    if (rd.sl180 && p.grounded) this._spray(p.x + hx * 0.8, y + 0.05, p.z + hz * 0.8, hx, hz, 5, SAND, 5.5, 1.5);
    const rev = rd.revertSlideT > 0; if (rev && p.grounded) { if (!this.rev) this.fx.ring(p.x, y, p.z, 1.1, CYAN, 0.24); this._spray(p.x, y + 0.05, p.z, -hz, hx, 2, SAND, 3.4, 0.9); this._spray(p.x, y + 0.05, p.z, hz, -hx, 2, SAND, 3.4, 0.9); } this.rev = rev;
    // wall plant, wall bounce: a burst where the card met the wall
    const L = rd.combo && rd.combo.list; if (L !== this.list) { this.list = L; this.n = L ? L.length : 0; }
    else if (L && L.length > this.n) { for (let i = this.n; i < L.length; i++) { const nm = L[i];
        if (nm === 'Wallplant' || nm === 'Wall Bounce') { const wx = p.x - hx * 0.9, wz = p.z - hz * 0.9; this.fx.ring(wx, p.y + 0.6, wz, nm === 'Wall Bounce' ? 1.5 : 1.1, GOLD, 0.26); this._spray(wx, p.y + 0.5, wz, hx, hz, nm === 'Wall Bounce' ? 14 : 9, GOLD, 4.5, 1.6); } }
      this.n = L.length; }
  }
}
