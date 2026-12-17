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
    this._makeWake(T, scene);
    this._makeCrest(T,scene);
    const m = new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
    const g = this.glow = new T.Mesh(new T.RingGeometry(0.72, 1, 32), m); g.rotation.x = -Math.PI / 2; g.visible = false; g.renderOrder = 3; scene.add(g);
    const rim = new T.Mesh(new T.RingGeometry(1, 1.09, 32), new T.MeshBasicMaterial({ color: 0x1b1220, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide })); g.add(rim); this.rim = rim;       // an ink line round it, so the gold reads on pale sand
    const m2 = new T.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    const c = this.core = new T.Mesh(new T.CircleGeometry(0.45, 20), m2); c.rotation.x = -Math.PI / 2; c.visible = false; c.renderOrder = 3; scene.add(c);
  }
  get calm() { return !!this.fx.rm_; }
  // One reusable mesh with per-corner colour and alpha.
  _foil(T, scene, order, draw) {
    const xyz = [], rgba = [], indices = [];
    const vertex = (x, y, z, c, a) => {
      xyz.push(x, y, z);
      rgba.push(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, a);
    };
    const quad = (a, b, c, d, ink, alpha, end, fade) => {
      const k = xyz.length / 3, far = end === undefined ? ink : end, last = fade === undefined ? alpha : fade;
      vertex(a[0], a[1], a[2], ink, alpha); vertex(b[0], b[1], b[2], ink, alpha);
      vertex(c[0], c[1], c[2], far, last); vertex(d[0], d[1], d[2], far, last);
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    draw(quad);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
    geo.setIndex(indices);
    const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide });
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = order; mesh.visible = false; scene.add(mesh);
    return mesh;
  }
  _makeWake(T, scene) {
    const wine = 0x83265b, honey = 0xffbd42, ivory = 0xfff5c5;
    // Two wakes rise from the rear corners of the actual board. Drawing
    // from its interpolated position keeps them attached during a bank.
    this.wake = this._foil(T, scene, 3, q => {
      for (const side of [-1, 1]) {
        const p = (d, w, h) => [side * (0.39 + d * 0.055 + w), h, -d];
        q(p(0, -0.105, -0.04), p(0, 0.11, -0.04), p(1, 0.04, -0.07), p(1, -0.04, -0.07), 0xff7031, 0.96, wine, 0);
        q(p(0, -0.052, 0), p(0, 0.053, 0), p(1, 0.003, -0.03), p(1, -0.003, -0.03), ivory, 1, honey, 0.1);
        q(p(0, -0.06, 0.06), p(0, 0.055, 0.06), p(0.8, 0.01, 0.16), p(0.8, -0.01, 0.16), honey, 1, honey, 0);
        for (let i = 0; i < 6; i++) {
          const d = 0.18 + i * 0.158, x = 0.085 + ((i * 3) % 5) * 0.05, y = 0.014 + (i % 3) * 0.055;
          q(p(d - 0.026, x, y), p(d, x + 0.035, y), p(d + 0.07, x, y + 0.034), p(d, x - 0.035, y), ivory, 1, honey, 0.15);
        }
      }
    });
  }
  // Called after the actor has chosen its real board transform and visibility.
  trail(g, board, play, dt, still) {
    const rd = g.p && g.p.ride, on = board && board.visible && rd && rd.on && !g.over && !g.intro;
    const w = this.wake, speed = on ? Math.hypot(g.p.vx, g.p.vz) : 0;
    const aim = play && !still && speed > 3 && !rd.loop ? Math.min(1, (speed - 3) / 7) : 0;
    this.wakeK = aim === 0 ? 0 : (this.wakeK || 0) + (aim - (this.wakeK || 0)) * Math.min(1, dt * 12);
    w.visible = this.wakeK > 0.03;
    if (w.visible) {
      const a = Math.atan2(g.p.vx, g.p.vz), p = board.position, k = this.wakeK;
      const flow = g.rflow ? Math.max(0, Math.min(4, (g.rflow.step || 1) - 1)) / 4 : 0;
      w.position.set(p.x - Math.sin(a) * 0.84, p.y - 0.035, p.z - Math.cos(a) * 0.84);
      w.rotation.order = 'YXZ'; w.rotation.y = a; w.rotation.x = rd.flipT > 0 ? 0 : board.rotation.x;
      w.scale.set(1, 1, (2.05 + flow * 1.05 + 0.11 * Math.sin(16 * this.t)) * k);
      w.material.opacity = k * 0.93;
      w.material.color.setHex(g.rflow && g.rflow.boost > 1 ? 0x6dfbff : 0xffffff);
    }
  }
  // A landed chorus unfolds once from each rail of the deck. Keep the
  // middle empty so the board, rider and any warning ahead stay legible.
  // Geometry is shared across every bank in the run, never spawned per hit.
  _makeCrest(T,scene) {
    const white=0xfff6da, gilt=0xffc14c;
    this.crescents=[];
    for(const side of [-1,1]) {
      const fan=this._foil(T,scene,4,q=>{
        for(let i=0;i<5;i++) {
          // Cut the feathers from one fan, with the longer quill on top.
          const f=i/4, run=.98-.44*f, lift=.66-.57*f, back=.22+.66*f;
          const p=(u,w,h)=>[side*(run*u+w),lift*u+h,-back*u-w*.65];
          // A wine-coloured underside lets the ivory leading edge read
          // against noon sand as well as against the midnight deck.
          const tip=1.12-.18*f;
          q(p(.01,-.024,-.016),p(.39,.01,.084),p(tip,.01,.04),p(.70,-.05,-.076),0x592444,.93,0xaa374b,.73);
          q(p(.025,0,.004),p(.4,.015,.071),p(tip,0,.049),p(.65,0,-.013),gilt,1,0xff9651,.83);
          q(p(.11,.005,.027),p(.41,.016,.077),p(tip,0,.055),p(.67,0,.032),white,1,white,.98);
          const u=1.21-.19*f;
          q(p(u,-.025,.033),p(u-.063,0,.033),p(u,.025,.033),p(u+.063,0,.033),gilt,.94,white,.72);
        }
      });
      fan.rotation.order='YXZ';
      this.crescents.push(fan);
    }
    this.sunSeal=this._foil(T,scene,2,q=>{
      const p=(a,r)=>[Math.sin(a)*r,0,Math.cos(a)*r];
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8, reach=i%4===0?1.25:i%2===0?1.11:1;
        q(p(a-.17,.78),p(a+.17,.78),p(a+.17,.86),p(a-.17,.86),0x6c2c53,.46,0x6c2c53,.03);
        q(p(a-.17,.79),p(a+.17,.79),p(a+.17,.83),p(a-.17,.83),gilt,.65,white,.96);
        q(p(a-.053,.9),p(a,.85),p(a+.053,.9),p(a,reach),white,.95,gilt,.49);
        if(i%2===0)q(p(a-.115,.55),p(a,.41),p(a+.115,.55),p(a,.74),white,.03,gilt,.87);
      }
    });
    this.crestT=9;this.sealT=9;
  }
  _stamp(p,power,wing) {
    if(this.calm || !p.ride || !p.ride.on)return;
    const a=p.ride.heading;
    if (wing || this.sealT>.28) {
      this.sealT=0;this.sealPower=power;
      this.sunSeal.position.set(p.x,p.y+.14,p.z);
      this.sunSeal.rotation.y=a;
    }
    if (wing) { this.crestT=0;this.crestPower=power; }
  }
  _crestFrame(g,dt,on) {
    const mark=this.sunSeal, t=this.sealT+=dt, a=this.crestT+=dt;
    if (!on || this.calm || g.intro || g.over) { this.crestT=this.sealT=9; on=false; }
    mark.visible=!!on && t<.46;
    if (mark.visible) {
      const u=t/.46, s=(1+this.sealPower*2.5)*(1-Math.pow(1-u,4));
      mark.scale.set(s,1,s);mark.material.opacity=(1-u*u)*.87;
    }
    if(a>.68 && !this.crescents[0].visible) return;
    for(let j=0;j<2;j++){
      const fan=this.crescents[j],side=j===0?-1:1;
      fan.visible=!!on && a<.68;
      if(!fan.visible)continue;
      const p=g.p,r=p.ride,u=a/.68,k=Math.sin(Math.PI*Math.pow(u,.68));
      const yaw=r.heading, x=Math.sin(yaw), z=Math.cos(yaw);
      const span=(1.5+1.08*this.crestPower)*Math.max(.015,k);
      fan.position.set(p.x+side*.32*z-.64*x,p.y+.39,p.z-side*.32*x-.64*z);
      fan.rotation.set(.28-.56*u,yaw,side*(.2-.37*u),'YXZ');
      fan.scale.set(span,span,span*(.86+.7*u));
      fan.material.color.setHex(g.duelist==='senna'?0xffe5e8:0xb2fdff);
      fan.material.opacity=Math.min(1,(1-u)*2.55);
    }
  }
  _n(n) { return this.calm ? Math.max(1, Math.round(n / 3)) : n; }
  // sparks thrown from a point, fanned about a direction on the ground (dx, dz), with a little lift
  _spray(x, y, z, dx, dz, n, hex, speed, spread) { const fx = this.fx; for (let k = 0, N = this._n(n); k < N; k++) { const a = (Math.random() - 0.5) * spread, c = Math.cos(a), s = Math.sin(a), v = speed * (0.5 + Math.random() * 0.7);
    fx.spark(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5, (dx * c - dz * s) * v, 0.6 + Math.random() * 1.6, (dx * s + dz * c) * v, Math.random() < 0.5 ? hex : CREAM, 0.14 + Math.random() * 0.08, 0.28 + Math.random() * 0.14); } }
  // the sim's events (the main loop's onEvent hands every one over). p: the player, gy: the ground height under it
  event(type, a, b, c, data, p, gy) {
    const fx = this.fx, rd = p && p.ride; if (!rd) return; const x = p.x, z = p.z, y = (gy === undefined ? p.y : gy) + 0.08, hx = Math.sin(rd.heading), hz = Math.cos(rd.heading);
    if (type==='volley') this._stamp(p,.62+.38*Math.min(1,Math.max(0,(c-600)/2600)),true);
    else if (type==='seatbreak' || type==='parkgap') this._stamp(p,1,true);
    else if (type==='perfectpop') this._stamp(p,.42,false);
    else if (type==='banked' && data>=300 && this.crestT>.2) this._stamp(p,.27,false);
    if (type === 'landing') { if (data === 'clean' && this.air > 0.3) { fx.ring(x, y, z, 1.25, GOLD, 0.28); this._spray(x, y + 0.1, z, hx, hz, 8, GOLD, 2.2, 6.28); } this.air = 0; }
    else if (type === 'stumble') { this._spray(x, y + 0.1, z, -hz, hx, 7, SAND, 3.2, 1.2); this._spray(x, y + 0.1, z, hz, -hx, 7, SAND, 3.2, 1.2); fx.word(x, p.y + 1.9, z, 'Sloppy', '#ead2a0'); }
    else if (type === 'bailed') fx.word(x, p.y + 1.9, z, 'Bail', RED);
    else if (type === 'boost' && c === 1) { fx.ring(x, y, z, 1.6, CYAN, 0.3); this._spray(x - hx * 0.9, y + 0.15, z - hz * 0.9, -hx, -hz, 14, CYAN, 6, 0.7); fx.flash(0.1, '#46e0ff'); }       // the Boost Pop
  }
  // every frame, after the sim: the glow under the card, the slide sprays, and the tricks that come with no event of their own (read off the combo's list)
  frame(g, dt, gy) {
    const p = g.p, rd = p && p.ride && p.ride.on ? p.ride : null, G = this.glow, C = this.core; this.t += dt;
    this._crestFrame(g,dt,!!rd);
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
