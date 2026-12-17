// The run's opening (LOAD-08, DUEL-26), drawn: the player's own summoner's mouth rises behind the start ground with dust and stones, parts its lips on a
// turning vortex with its own effects, the duelist rides out on the card, the lips close and the face sinks. View only: the sim waits (Game.intro).
// Models: mouth-<duelist>-<m|e|n> (parts face, lipU, lipL; assets/models/maps/). The vortex colours and the hole, in blocks: assets/models/mouths/mouth-vortex.json.
// The plan (timeline, clock, spot, camera numbers) is src/view/mouthplan.js; each mouth's own effects are src/view/mouthfx.js.
import { blockGroup } from './models.js';
import { MOUTH_FX } from './mouthfx.js';
import { faceAt, smooth } from './mouthplan.js';
const T = window.THREE;

const SINK = 190;       // blocks the face stands below the ground before it rises and after it sinks
let VORTEX = null, vortexAsk = null;
export const vortexReady = () => !!(VORTEX && VORTEX.hole);       /* the opening waits for this as it waits for the face (the face can be in first: the menu draws it) */
export function loadVortex() { return vortexAsk || (vortexAsk = fetch('assets/models/mouths/mouth-vortex.json').then(r => (r.ok ? r.json() : null)).then(j => { VORTEX = j; return j; }).catch(() => null)); }

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// The five colours belong to the selected rider and time of day. Flow from
// the dark opening to the inner light, with a thin moving lip around the ring.
const FS = `uniform vec3 c0,c1,c2,c3,c4;
uniform float uT,uO,uCut;
varying vec2 vUv;
void main(){
 if(vUv.y<uCut)discard;
 vec2 p=vUv*2.-1.;
 float r=length(p);
 if(r>1.)discard;
 float angle=atan(p.y,p.x);
 float drift=angle*3.+log(0.18+r)*6.4-uT*1.85;
 float wave=.5+.5*sin(drift+sin(angle*5.+uT)*.24);
 float line=1.-smoothstep(.004,.14,abs(.52-wave));
 float rim=smoothstep(.72,.89,r)*(1.-smoothstep(.89,.98,r));
 float heart=1.-smoothstep(.01,.62,r);
 vec3 night=c0*vec3(.38,.24,.61);
 vec3 col=mix(night,c1*.73,(.27+wave*.42)*(1.-r*.81));
 col=mix(col,c1,.42*wave*wave+.16*line);
 col=mix(col,c2,.35*line+.23*heart);
 col=mix(col,c3,.39*heart+.54*rim);
 col=mix(col,c4,heart*heart*.74);
 col+=c4*rim*pow(max(0.,cos(5.*angle+uT*.62)),10.)*.34;
 gl_FragColor=vec4(mix(night,col,uO)*(1.-smoothstep(.95,1.,r)),1.);
}`;
let haloTex = null;
function halo() { if (haloTex) return haloTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (haloTex = new T.CanvasTexture(c)); }
const _cl = new T.Vector3();
const rgb = n => new T.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
const mixc = (a, b, k) => { const f = s => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k); return (f(16) << 16) | (f(8) << 8) | f(0); };

// ---- the effects player: small blocks placed from the mouth's time alone (so a skip or a cut shows exactly what that moment holds), two instanced meshes
const TAU = Math.PI * 2, fr = x => x - Math.floor(x), hh = (a, b) => fr(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453);
let BOX = null; const dummy = new T.Object3D(), col = new T.Color();
function inst(mat, max) { BOX = BOX || new T.BoxGeometry(1, 1, 1); const m = new T.InstancedMesh(BOX, mat, max); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3); return m; }
function blockLayer(parent, scale, max) {
  const glow = inst(new T.MeshBasicMaterial(), max), solid = inst(new T.MeshLambertMaterial(), max), g = new T.Group(); g.scale.setScalar(scale); g.add(glow, solid); parent.add(g);
  let ng = 0, ns = 0;
  const put = (solidp, x, y, z, sx, sy, sz, c, ry) => { const m = solidp ? solid : glow, i = solidp ? ns : ng; if (i >= max) return; dummy.position.set(x, y, z); dummy.rotation.set(0, ry || 0, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); col.setHex(c); m.instanceColor.setXYZ(i, col.r, col.g, col.b); if (solidp) ns++; else ng++; };
  return { g, put, begin() { ng = 0; ns = 0; }, end() { glow.count = ng; solid.count = ns; glow.instanceMatrix.needsUpdate = solid.instanceMatrix.needsUpdate = true; glow.instanceColor.needsUpdate = solid.instanceColor.needsUpdate = true; },
    dispose() { parent.remove(g); glow.material.dispose(); solid.material.dispose(); glow.dispose(); solid.dispose(); } };
}
// each mouth's own list (src/data from the duelist page), plus a breath out of the door as the card leaves. Units: design blocks (the group is scaled by P and the voxel).
function mouthFX(parent, id, opt) {
  const list = (MOUTH_FX[id] || []).slice(), L = blockLayer(parent, opt.scale, 3200);
  list.push({ k: 'puff', when: 'breath', p: [0, 24, 16], n: 50, c: [opt.vortex[3], opt.vortex[4]], v: 26, spread: 0.7, s: 1.3, life: 1.1 });
  const flares = []; for (const e of list) if (e.k === 'flare') { const sp = new T.Sprite(new T.SpriteMaterial({ map: halo(), color: e.c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); sp.position.set(e.p[0], e.p[1], e.p[2]); sp.scale.set(e.s, e.s, 1); L.g.add(sp); flares.push([e, sp]); }
  const solidK = e => e.k === 'dust' || e.bird || e.flat || (e.life || 0) >= 4 || (e.k === 'fall' && e.flat);
  const win = (e, TM, t) => { const R = TM.ride, W = { rise: [TM.rise, TM.part + 0.4], open: [TM.part, TM.close + 0.3], up: [TM.rise + 0.5, TM.shut + 0.3], sink: [TM.shut, TM.sunk], breath: [R - 0.25, R + 0.8], ride: [R - 0.1, R + 1.3] }[e.when] || [0, 99]; const a = Math.min(1, (t - W[0]) / 0.35, (W[1] - t) / 0.35); return a > 0 ? a : 0; };
  function update(t, TM) {
    L.begin(); const put = L.put;
    list.forEach((e, ei) => {
      const a = win(e, TM, t); if (e.k === 'flare' || a <= 0) return; const S = solidK(e), cs = e.c || [0xffffff], n = e.k === 'custom' ? 0 : Math.round((e.n || 12) * a), s = e.s || 1, Lf = e.life || 3;
      try {
        for (let i = 0; i < n; i++) {
          const ph = hh(i, ei + 1) * Lf, tt = t + ph, cy = Math.floor(tt / Lf), age = tt - cy * Lf, u = age / Lf, r1 = hh(i * 7 + cy, ei + 2), r2 = hh(i * 13 + cy, ei + 3), r3 = hh(i * 29 + cy, ei + 5), c = cs[i % cs.length];
          if (e.k === 'rise' || e.k === 'fall') { const B = e.box; let x = B[0] + (B[3] - B[0]) * r1; const y = e.k === 'rise' ? B[1] + (B[4] - B[1]) * r2 + age * e.v : B[4] - age * e.v - (B[4] - B[1]) * r2 * 0.3; let z = B[2] + (B[5] - B[2]) * r3;
            const d = e.drift || 0; x += Math.sin(age * 1.3 + r1 * 9) * d * 0.5 + (e.streak ? age * d * 0.6 : 0); z += Math.cos(age * 1.1 + r2 * 9) * d * 0.3; const k = s * (1 - u * u * (e.bubble ? 0 : 0.8));
            if (e.glyph) { put(S, x, y, z, k * 0.35, k * 1.4, 0.3, c); put(S, x + k * 0.4, y + k * 0.5, z, k * 0.9, k * 0.35, 0.3, c); } else if (e.flat) put(true, x, y, z, k, k * 1.3, 0.25, c, age * 2 + r1 * 6); else if (e.streak) put(S, x, y, z, k * e.streak, k * 0.4, k * 0.4, c); else put(S, x, y, z, k, k, k, c); }
          else if (e.k === 'pour') { const p = e.pts[i % e.pts.length], j = (r1 - 0.5) * 2, x = p[0] + j + Math.sign(p[0]) * age * 2, y = p[1] - 0.5 * 38 * age * age - (e.drip ? 0 : age * e.v), z = p[2] + (r2 - 0.5) * 2 + age * 1.5; if (y < 0) continue; put(S, x, y, z, s, e.drip ? s * 1.6 : s, s, c); }
          else if (e.k === 'spark') { const T2 = 1.2, ag = (t + hh(i, ei + 1) * T2) % T2, cy2 = Math.floor((t + hh(i, ei + 1) * T2) / T2), q1 = hh(i * 7 + cy2, ei + 2), q2 = hh(i * 13 + cy2, ei + 3), q3 = hh(i * 31 + cy2, ei + 7);
            const vx = (q1 - 0.5) * e.v * 0.8, vz = (q3 - 0.3) * e.v * 0.6, vy = e.v * (0.6 + 0.5 * q2), x = e.p[0] + vx * ag, y = e.p[1] + vy * ag - 0.5 * 48 * ag * ag, z = e.p[2] + vz * ag; if (y < 0) continue; const k = s * (1 - ag / T2 * 0.6); put(S, x, y, z, k, k, k, c); }
          else if (e.k === 'orbit') { const an = hh(i, ei + 9) * TAU + t * (e.w || 0.5) * (1 + 0.3 * hh(i, ei + 4)), rr = e.r * (0.75 + 0.5 * hh(i, ei + 6)), wob = (e.wob || 0) * Math.sin(t * 3 + i);
            const x = e.c3[0] + Math.cos(an) * rr + wob * 0.3, y = e.c3[1] + (hh(i, ei + 8) - 0.5) * e.h + Math.sin(t * 0.9 + i * 1.7) * 3 + wob, z = e.c3[2] + Math.sin(an) * rr * 0.7;
            if (e.bird) { const f = Math.sin(t * 12 + i * 2) * 0.9, ry = -an; put(true, x, y, z, s * 1.6, s * 0.8, s * 0.8, c, ry); put(true, x + Math.sin(an) * s * 1.1, y + f * s, z - Math.cos(an) * s * 1.1, s * 0.4, s * 0.25, s * 1.4, c, ry); put(true, x - Math.sin(an) * s * 1.1, y + f * s, z + Math.cos(an) * s * 1.1, s * 0.4, s * 0.25, s * 1.4, c, ry); }
            else if (e.eye) { const bl = Math.sin(t * 1.7 + i * 3) > 0.93 ? 0.15 : 1; put(false, x, y, z, s * 2.2, s * bl, s * 0.5, c); put(false, x, y, z + 0.3, s * 0.5, s * bl, s * 0.5, 0x0b0a10); }
            else if (e.shard) put(false, x, y, z, s * 0.45, s * 2.4, s * 0.45, c, an); else if (e.flat) put(true, x, y, z, s, s * 1.3, 0.25, c, an + Math.sin(t * 2 + i)); else put(S, x, y, z, s, s, s, c); }
          else if (e.k === 'suck') { const L2 = 1.6, ag = (t + hh(i, ei + 1) * L2) % L2, f = ag / L2, an = hh(i, ei + 2) * TAU + f * 5, rr = e.r * Math.pow(1 - f, 1.3); put(false, Math.cos(an) * rr, 24 + Math.sin(an) * rr * 1.1, (1 - f) * 30 + 4, s * (1 - f * 0.5), s * (1 - f * 0.5), s * (1 + f * 2), c); }
          else if (e.k === 'puff') { const L2 = e.life || 1.6, ag = (t + hh(i, ei + 1) * L2) % L2, cy2 = Math.floor((t + hh(i, ei + 1) * L2) / L2), q1 = hh(i * 7 + cy2, ei + 2) - 0.5, q2 = hh(i * 11 + cy2, ei + 3) - 0.5, sp = e.spread || 0.6, k = s * (1 + ag * 1.5) * (1 - ag / L2 * 0.5);
            if (e.flat) put(true, e.p[0] + q1 * sp * e.v * ag * 2, e.p[1] + q2 * sp * e.v * ag * 2, e.p[2] + e.v * ag, k, k * 1.3, 0.25, c, ag * 3); else put(S, e.p[0] + q1 * sp * e.v * ag * 2, e.p[1] + q2 * sp * e.v * ag * 2 + ag * 2, e.p[2] + e.v * ag, k, k, k, c); }
        }
        if (e.k === 'arc') { const seed = Math.floor(t * 10); e.pairs.forEach((pr, pi) => { if (hh(seed, pi + ei) < 0.35 * (1 / a)) return; const [A, B] = pr, len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), m = Math.ceil(len / 1.2); let off = [0, 0, 0];
          for (let j = 0; j <= m; j++) { const u = j / m, w = Math.sin(u * Math.PI); if (j % 3 === 0) off = [(hh(seed * 3 + j, pi) - 0.5) * 7 * w, (hh(seed * 5 + j, pi) - 0.5) * 7 * w, (hh(seed * 7 + j, pi) - 0.5) * 3 * w]; put(false, A[0] + (B[0] - A[0]) * u + off[0], A[1] + (B[1] - A[1]) * u + off[1], A[2] + (B[2] - A[2]) * u + off[2], e.s * 1.1, e.s * 1.1, e.s * 1.1, cs[j % 7 === 0 ? 0 : 1 % cs.length]); } }); }
        if (e.k === 'ring') { const E = e.every || 2, ag = t % E, f = ag / E, rr = (e.r0 || 2) + (e.r - (e.r0 || 2)) * f, m = 48; if (f < 0.9) e.pts.forEach(p => { for (let j = 0; j < m; j++) { const an = j / m * TAU, x = p[0] + Math.cos(an) * rr, yy = e.flat === 'xy' ? p[1] + Math.sin(an) * rr : p[1], z = e.flat === 'xy' ? p[2] : p[2] + Math.sin(an) * rr * 0.6, k = e.s * (1 - f * 0.7); put(false, x, yy, z, k, k, k, cs[j % cs.length]); } }); }
        if (e.k === 'custom') e.fn({ t, TM, a, put, hh, TAU, fr, S });
        if (e.k === 'flicker') e.pts.forEach((p, j) => { const f = 0.7 + 0.45 * Math.sin(t * 23 + j * 5) * Math.sin(t * 7 + j); put(false, p[0], p[1] + f * 0.8, p[2], e.s * 0.8 * f, e.s * 1.6 * f, e.s * 0.8 * f, cs[0]); put(false, p[0], p[1] + e.s * 1.6 * f, p[2], e.s * 0.45 * f, e.s * 0.9 * f, e.s * 0.45 * f, cs[1 % cs.length]); });
      } catch (err) { e.k = 'off'; }       // a broken piece goes quiet; the rest plays on
    });
    for (const [e, sp] of flares) { const a = win(e, TM, t); sp.material.opacity = a * (0.6 + 0.3 * Math.sin(t * 4)); sp.scale.setScalar(e.s * (0.9 + 0.15 * Math.sin(t * 3))); }
    L.end();
  }
  return { update, dispose() { for (const [, sp] of flares) sp.material.dispose(); L.dispose(); } };
}

// ---- the ground breaking: first a plume of sand thrown up at the spot (the first beat reads as the sand stirring, not as litter), then dust round the base and
// small stones that arc out, land and shrink away, as the face rises and as it sinks (blocks, in the map's own sand colours). Nothing is drawn within 3.5 m of the
// camera, so the camera never flies through a block as it falls in
function groundFX(parent, scale, c1, c2) {
  const L = blockLayer(parent, scale, 520), cam = new T.Vector3(), near = 3.5 / scale; let camOn = false;
  const put = (x, y, z, sx, sy, sz, c, ry) => { if (camOn && Math.hypot(x - cam.x, y - cam.y, z - cam.z) < near + sx) return; L.put(true, x, y, z, sx, sy, sz, c, ry); };
  function burst(t, t0, t1, n, seed, life0) {
    if (t < t0 || t > t1 + 1.6) return;
    for (let i = 0; i < n; i++) {
      const born = t0 + hh(i, seed) * (t1 - t0); if (t < born) continue; const ag = t - born, an = hh(i, seed + 1) * TAU, R0 = 30 + hh(i, seed + 2) * 14, q = hh(i, seed + 3), stone = i % 4 === 0 && born > t0 + 0.35 * (t1 - t0), life = (stone ? 1.5 : 1.3) * (life0 || 1);
      if (ag > life) continue;
      const x0 = Math.cos(an) * R0, z0 = Math.sin(an) * R0 * 0.55 + 6, out = stone ? 16 + q * 14 : 8 + q * 10, vy = stone ? 34 + q * 22 : 16 + q * 12, g = stone ? 60 : 9, fade = Math.min(1, (life - ag) / (life * 0.3));       // the last 30% of a life shrinks to nothing: no block pops away
      const x = x0 + Math.cos(an) * out * ag, z = z0 + Math.sin(an) * out * ag * 0.7, y = vy * ag - 0.5 * g * ag * ag; if (y < -1) continue;
      if (stone) { const k = (1.1 + q * 1.3) * fade; put(x, Math.max(0.5, y), z, k, k * 0.8, k, i % 3 ? c2 : c1, ag * 4 + q * 6); }
      else { const k = (2.2 + q * 2.6) * (1 + ag * 1.4) * (1 - ag / life * 0.7); put(x, y + k * 0.4, z, k, k * 0.8, k, i % 2 ? c1 : c2); }
    }
  }
  function plume(t, t0, t1, n, seed) {       // sand stirring at the spot before anything shows: low puffs welling up out of a widening ring
    if (t < t0 || t > t1 + 1.2) return;
    for (let i = 0; i < n; i++) {
      const born = t0 + hh(i, seed) * (t1 - t0); if (t < born) continue; const ag = t - born, life = 1.1 + hh(i, seed + 4) * 0.5; if (ag > life) continue;
      const an = hh(i, seed + 1) * TAU, R0 = 6 + hh(i, seed + 2) * 30 * Math.min(1, (born - t0) / (t1 - t0) + 0.3), q = hh(i, seed + 3), u = ag / life;
      const x = Math.cos(an) * (R0 + ag * 6), z = Math.sin(an) * (R0 + ag * 6) * 0.6 + 4, y = (14 + q * 20) * ag - 5 * ag * ag, k = (4.2 + q * 4) * (1 + u * 1.6) * (1 - u * u);
      put(x, y + k * 0.4, z, k, k * 0.7, k, i % 3 ? c1 : c2);
    }
  }
  return { update(t, TM, camLocal) {
    camOn = !!camLocal; if (camOn) cam.copy(camLocal).multiplyScalar(1 / scale);
    L.begin(); plume(t, 0, TM.part * 0.7, 90, 31); burst(t, TM.part * 0.25, TM.part, 150, 11); burst(t, TM.shut, TM.shut + 0.45 * (TM.sunk - TM.shut), 110, 23, 0.85); L.end(); }, dispose: () => L.dispose() };
}

// Light in gate space. The blocks are cut very finely at the brows and cheeks.
// Soft light on the vertical facets keeps that detail when the stone is moving.
// The original glazed blocks and the luminous eyes keep their own material.
const RELIEF_VS = `uniform vec3 uSky;
uniform vec3 uFire;
uniform float uBreath;
varying vec3 vStone;
void main(){
  vec3 n=normal;
  float key=dot(n,vec3(-.31,.63,.42));
  float rim=max(0.,-n.x)*.07 + max(0.,n.y)*.095;
  float luma=dot(color,vec3(.28,.58,.14));
  vec3 pigment=mix(vec3(luma),color,1.06);
  vec3 bounce=vec3(.086,.061,.113)+vec3(.043,.03,.012)*max(0.,-n.y);
  vStone=(pigment*(.695+.245*key)+bounce)*uSky+vec3(1.,.76,.56)*rim;
  vec2 portal=(position.xy+vec2(0.,1.2))*vec2(.51,.38);
  float d=dot(portal,portal);
  vStone+=uFire*(.028+uBreath*.26)*(1.-smoothstep(.3,2.05,d));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const RELIEF_FS = `varying vec3 vStone;void main(){gl_FragColor=vec4(vStone,1.);}`;

// Senna lifts her staff into the air stream. Let it trail behind her shoulder
// during the close-up, then ease back into the authored cruise as we pass her.
// Work on the freshly evaluated rig only. This does not touch the ride state.
export function presentRider(I, actor) {
  if (!I || !I.rider || !I.rider.on || I.duelist !== 'senna' || !actor._bRideOn) return;
  const B = actor._bRide;
  if (!B || B.id !== 'd2-senna' || !B.p.armL) return;
  const TL = I.TL, t = I.t, a = B.p.armL.rotation;
  const arc = (I.rm || I.mode === 'cut') ? 0 : Math.sin(Math.PI * smooth((t-TL.ride)/(TL.land-TL.ride)));
  const mix = 1 - (I.tail ? smooth(I.tail.k*1.4) : smooth((t-TL.fall)/(TL.end-TL.fall)*1.42));
  a.set(a.x + (-.14 - arc*.26 - a.x)*mix, a.y + (.45 - arc*.12 - a.y)*mix, a.z + (-.096 + arc*.068 - a.z)*mix);
}

// the mouth's meshes: the face with its hole, the two lips, the vortex disc behind the hole, a soft glow in front of it, its own effects and the ground breaking.
// null when the model or the hole is missing. ground: the map's ground colours { lit, lee } for the dust and the stones.
export function buildMouth(model, duelist, time, ground) {
  if (!model || !VORTEX || !VORTEX.hole) return null;
  const bg = blockGroup(model), p = bg.p; if (!p.face || !p.lipU || !p.lipL) return null;
  const v = model.voxel, H = VORTEX.hole, tod = String(time || 'evening').charAt(0), M = VORTEX.mouths && VORTEX.mouths[duelist], cols = (M && M.vortex && M.vortex[tod]) || [0x2a1050, 0x5a2a90, 0xa060e0, 0xf0b0ff, 0xffffff];
  const relief = new T.ShaderMaterial({ vertexColors: true, vertexShader: RELIEF_VS, fragmentShader: RELIEF_FS,
    uniforms: { uSky: { value: rgb(tod === 'n' ? 0x9f9acd : tod === 'e' ? 0xf8d4e6 : 0xfff1f4) },
      uFire: { value: rgb(cols[2]) }, uBreath: { value: 0 } } });
  for (const part of [p.face, p.lipU, p.lipL]) for (const mesh of part.children) {
    if (mesh.material && mesh.material.type === 'MeshLambertMaterial') mesh.material = relief;
  }
  const u = { uT: { value: 0 }, uO: { value: 0 }, uCut: { value: (0 - (H.MY - H.MH)) / (2 * H.MH) } }; cols.forEach((c, i) => { u['c' + i] = { value: rgb(c) }; });
  const disc = new T.Mesh(new T.PlaneGeometry(H.MW * 2 * v, H.MH * 2 * v), new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS }));
  disc.position.set(0, (H.MY - H.pivot - 0.5) * v, 0); p.face.add(disc);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: halo(), color: cols[3], blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.set(150 * v, 150 * v, 1); glow.position.set(0, (H.MY - H.pivot) * v, 18 * v); p.face.add(glow);
  const group = new T.Group(); group.add(bg.root);
  const G = ground || {}, dark = tod === 'n' ? 0.5 : tod === 'm' ? 0 : 0.15, c1 = mixc(G.lit || 0xd8b878, 0, dark), c2 = mixc(mixc(G.lit || 0xd8b878, 0x6a4422, 0.38), 0, dark);       /* both sand: the map's lee colour is a cool shadow tone and read as grey-blue rubble */
  const fx = mouthFX(bg.root, duelist, { scale: H.P * v, vortex: cols }), dirt = groundFX(group, H.P * v, c1, c2);
  return { group, bg, p, disc, glow, relief, fx, dirt, v, H, tod, rest: { u: p.lipU.userData.rest.pos.clone(), l: p.lipL.userData.rest.pos.clone() } };
}

// poses the mouth at its timeline time t (TL from mouthplan.mouthTimeline); returns faceAt's numbers (open, up, ground shake)
export function poseMouth(m, t, TL, reduce, camWorld) {
  const v = m.v, H = m.H, F = faceAt(t, TL, reduce);
  m.bg.root.position.set(F.shake * v, -SINK * v * (1 - F.up) - F.drop * v, 0);
  m.p.lipU.position.set(m.rest.u.x, m.rest.u.y + F.open * (H.MH + 5) * v, m.rest.u.z - F.open * 32 * v);
  m.p.lipL.position.set(m.rest.l.x, m.rest.l.y - F.open * (H.MY + 8) * v, m.rest.l.z);
  m.relief.uniforms.uBreath.value = F.open;
  m.disc.material.uniforms.uO.value = F.open; m.disc.material.uniforms.uT.value = t; m.glow.material.opacity = F.open * (m.tod === 'n' ? 0.48 : m.tod === 'm' ? 0.18 : 0.32);
  m.fx.update(t, TL); m.dirt.update(t, TL, camWorld ? m.group.worldToLocal(_cl.copy(camWorld)) : null);
  return F;
}
export function disposeMouth(m) { if (!m) return; m.fx.dispose(); m.dirt.dispose(); m.relief.dispose(); m.disc.geometry.dispose(); m.disc.material.dispose(); m.glow.material.dispose(); if (m.group.parent) m.group.parent.remove(m.group); }
