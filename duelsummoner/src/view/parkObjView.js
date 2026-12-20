// Park objectives and pickups, drawn (DECIDED 2 Dec: park-design/park-objectives-pickups-1202.md section 1). The park language in three layers:
//   the beacon (where): each objective throws its sign into the sky on a beam of its colour, seen from far over the dunes, the sign turned to the camera and kept readable with distance,
//     both swelling on the beat; done, the beam goes out and the sign goes dark (the sound director plays its falling note on the beacon's off);
//   the objective card (what pays what): on the way into a park its name and objectives slide in at the top left for about 3 s, then fold into a small tracker (src/view/parkObjText.js);
//   the ground meter (how close): the zone is invisible; its ring shows on the ground only while the rider is inside, filling in the sign's colour, the sign's ground glyph lighting a quarter at a time.
// The pickups are the map 1 models pp-pk-*, centred on their middle and turning slowly; a hoop stands square to its ride line. Everything here reads the sim (g.pobj, src/sim/parkobj.js) and
// the park's own marks; nothing goes back. Sound: beacon (x, z, on, sign) only when a beacon lights or goes dark (the director pulses lit ones itself), parkcard when the card slides in.
import { makeLineView } from './skateLines.js';
import { BLOCKS, blockGroup } from './models.js';
import { objectivesOf, parkKey, pobjLive, pickupsOf } from '../sim/parkobj.js';
import { toWorld } from '../gen/world/places.js';
import { SIGNS, SIGN_IDS, PICKUPS, PARKOBJ, pickupModel, WORD } from '../data/parkobj.js';
import { cardHtml, trackerHtml, PARK_CSS } from './parkObjText.js';
const T = window.THREE;

export const PARK_OBJ_MODELS = [...SIGN_IDS.map(k => 'pp-sign-' + k), ...SIGN_IDS.map(k => 'pp-sign-' + k + '-ground'), ...Object.values(PICKUPS).map(P => P.model), ...[...new Set(WORD)].map(c => 'pp-letter-' + c)];
const NEAR = 520, FAR = 640, BEAM_H = 110, SIGN_Y = 17;
const BEAM_VS = `varying float vY; varying float vE; void main() { vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vE = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`;
const BEAM_FS = `uniform vec3 uC; uniform float uA; varying float vY; varying float vE; void main() { float a = uA * pow(vE, 1.5) * (1.0 - smoothstep(0.35, 1.0, vY)) * smoothstep(0.0, 0.015, vY); gl_FragColor = vec4(uC * a, a); }`;
const HALO_FS = `uniform vec3 uC; uniform float uA; varying vec2 vU; void main() { float d = length(vU - 0.5) * 2.0; float a = uA * pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(uC * a, a); }`;
const HALO_VS = `varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_VS = `attribute float aT; attribute float aE; varying float vT; varying float vE; void main() { vT = aT; vE = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FS = `uniform vec3 uC; uniform float uFill; uniform float uA; uniform float uP; varying float vT; varying float vE;
  void main() { float band = smoothstep(0.0, 0.1, vE) * (1.0 - smoothstep(0.9, 1.0, vE)), core = smoothstep(0.16, 0.3, vE) * (1.0 - smoothstep(0.7, 0.84, vE));
    float on = step(vT, uFill), tick = step(0.985, fract(vT * 4.0 + 0.0075)), head = on * smoothstep(uFill - 0.025, uFill, vT);
    vec3 fill = min(vec3(1.0), uC * (1.12 + 0.3 * uP)); fill = mix(fill, vec3(1.0, 0.98, 0.9), head * 0.55);       // the filled arc in the sign's colour, its leading end brighter
    vec3 c = mix(vec3(0.16, 0.12, 0.09), fill, on * core);       // the empty arc a dark groove, and a dark keyline down both edges of the fill: it reads on sand of any colour
    c = mix(c, vec3(1.0, 0.96, 0.85), tick * core * (1.0 - on) * 0.8);       // the quarter marks on the empty groove
    float a = uA * band * mix(0.46, 1.0, on) + uA * tick * core * 0.35; gl_FragColor = vec4(c, min(1.0, a)); }`;

export function createParkObjView(o) {
  const { scene, groundY, sound, beat, fx } = o, calm = o.calm || (() => false), V = new Map();
  const root = new T.Group(); root.name = 'parkObjects'; scene.add(root);       // everything of the parks' in one group, so the menus can keep it out of their view (show)
  const lines = makeLineView(root);
  const col = new T.Color();
  // ---- the page: the card and the tracker ----
  const st = document.createElement('style'); st.textContent = PARK_CSS; document.head.appendChild(st);
  const card = document.createElement('div'); card.id = 'pobCard'; card.innerHTML = '<div class="pob-in"></div>'; document.body.appendChild(card);
  const track = document.createElement('div'); track.id = 'pobTrack'; document.body.appendChild(track);
  const cardOn = on => { card.classList.toggle('on', on); document.body.classList.toggle('pobOn', on); };       // (body.pobOn: the ride hint steps aside on a narrow screen, where it sat on the card's right end: parkObjText.js)
  const ui = { key: null, cardT: 0, html: '', shown: false }, nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;       // cardT: when the card folds, in wall seconds (a slow frame never holds it)
  // ---- one park's things, made when the camera comes within NEAR and dropped past FAR ----
  const modelCentre = {};
  function centreOf(id) { if (modelCentre[id]) return modelCentre[id]; const bg = blockGroup(BLOCKS[id]), b = new T.Box3().setFromObject(bg.root), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()); return (modelCentre[id] = { c, s }); }
  function ownMats() { return { solid: new T.MeshLambertMaterial({ vertexColors: true, transparent: true }), glow: new T.MeshBasicMaterial({ vertexColors: true, transparent: true }) }; }
  function beacon(Z, sign) {
    const S = SIGNS[sign], g = new T.Group(), y0 = groundY(Z.x, Z.z); col.setHex(S.col);
    const mk = (r0, r1, a) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r0, BEAM_H, 14, 1, true), new T.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, uniforms: { uC: { value: col.clone() }, uA: { value: a } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.position.y = BEAM_H / 2; m.frustumCulled = false; m.renderOrder = 5; g.add(m); return m; };
    const core = mk(0.32, 0.5, 0.95), glow = mk(1.4, 2.6, 0.32);
    const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ vertexShader: HALO_VS, fragmentShader: HALO_FS, uniforms: { uC: { value: col.clone() }, uA: { value: 0.55 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); halo.renderOrder = 6;
    const id = S.model, sg = new T.Group(), mats = ownMats(); let model = null;
    if (BLOCKS[id]) { const bg = blockGroup(BLOCKS[id], 0, mats), C = centreOf(id); bg.root.position.set(-C.c.x, -C.c.y, -C.c.z); sg.add(bg.root); model = bg; }
    halo.position.z = -0.6; sg.add(halo); g.add(sg); g.position.set(Z.x, y0, Z.z); root.add(g);
    return { g, sg, core, glow, halo, mats, model, y0, x: Z.x, z: Z.z, sign, snd: S.sound, size: model ? Math.max(centreOf(id).s.x, centreOf(id).s.y) : 5, lit: true, k: 1, sent: false };
  }
  function pickup(k) {
    const P = PICKUPS[k.item], id = pickupModel(k), g = new T.Group(), mats = ownMats();
    if (BLOCKS[id]) { const bg = blockGroup(BLOCKS[id], 0, mats), C = centreOf(id); bg.root.position.set(-C.c.x, -C.c.y, -C.c.z); g.add(bg.root); }
    else { const m = new T.Mesh(new T.IcosahedronGeometry(0.5, 0), new T.MeshBasicMaterial({ color: P.col, transparent: true })); g.add(m); }
    const inner = g; const outer = new T.Group(); outer.add(inner);
    if (k.item === 'hoop') { const n = new T.Vector3(k.n[0], k.n[1], k.n[2]).normalize(); outer.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n); }
    outer.position.set(k.x, k.y, k.z); root.add(outer);
    return { g: outer, inner, mats, item: k.item, ph: (k.x * 0.37 + k.z * 0.61) % 6.28, gone: -1, k };
  }
  function ring(PS, Z) {       // the ground meter: a band round the zone that follows the ground, and the sign's ground glyph at its middle
    const R = Z.r, N = Math.max(64, Math.min(220, Math.round(R * 6))), W = 0.6, pos = [], aT = [], aE = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = t * Math.PI * 2;       // from north (+z), clockwise as it is seen on screen from above (the scene shows east, +x, on the left of north)
      for (const [e, rr] of [[0, R - W], [1, R + W]]) { const x = Z.x - Math.sin(a) * rr, z = Z.z + Math.cos(a) * rr; pos.push(x, groundY(x, z) + 0.14, z); aT.push(t); aE.push(e); } }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('aT', new T.Float32BufferAttribute(aT, 1)); geo.setAttribute('aE', new T.Float32BufferAttribute(aE, 1)); geo.setIndex(idx);
    col.setHex(SIGNS[Z.sign].col); const mat = new T.ShaderMaterial({ vertexShader: RING_VS, fragmentShader: RING_FS, uniforms: { uC: { value: col.clone() }, uFill: { value: 0 }, uA: { value: 0 }, uP: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const mesh = new T.Mesh(geo, mat); mesh.renderOrder = 3; mesh.frustumCulled = false; root.add(mesh);
    const gid = 'pp-sign-' + Z.sign + '-ground'; let glyph = null;
    if (BLOCKS[gid]) { const bg = blockGroup(BLOCKS[gid], 0, ownMats()), C = centreOf(gid), s = Math.min(1.6, Math.max(0.8, R / 8)); bg.root.position.set(-C.c.x, -C.c.y + C.s.y / 2, -C.c.z); const gg = new T.Group(); gg.add(bg.root); gg.scale.setScalar(s); gg.position.set(Z.x, groundY(Z.x, Z.z) + 0.04, Z.z); root.add(gg);
      for (const q of ['q1', 'q2', 'q3', 'q4']) if (bg.p[q]) bg.p[q].visible = false; glyph = { g: gg, bg, shown: 0, pop: [0, 0, 0, 0] }; }
    return { mesh, mat, glyph, a: 0 };
  }
  function build(P, game) {
    const PO = objectivesOf(P); if (!PO) return null; const key = parkKey(P), S = game.pobj, PS = S && S.parks[key];
    const zones = PS ? PS.zones : PO.zones.map(Z => { const w = toWorld(P, Z.u, Z.v); return { sign: Z.sign, x: w[0], z: w[1], r: Z.r, done: false }; });
    const v = { key, P, beacons: [], pickups: [], chests: [], rings: {}, specPicks: null };
    zones.forEach((Z, i) => { const w = Z.r > 0 ? Z : { x: P.x, z: P.z }; const b = beacon({ x: w.x, z: w.z }, Z.sign); b.i = i; if (Z.done) { b.lit = false; b.k = 0; } v.beacons.push(b); });
    if (!PS) v.specPicks = pickupsOf(P);
    // chests (the standing marker's model, drawn here so an opened one can go): where the mark puts it, over the ground
    for (const c of PO.chests || []) { const id = 'pp-chest-' + c.size, w = toWorld(P, c.u, c.v), g = new T.Group(), mats = ownMats(); if (!BLOCKS[id]) continue;
      const bg = blockGroup(BLOCKS[id], 0, mats), C = centreOf(id); bg.root.position.set(-C.c.x, -C.c.y + C.s.y / 2, -C.c.z); g.add(bg.root); g.position.set(w[0], c.y !== null ? P.hc + c.y : groundY(w[0], w[1]), w[1]); root.add(g);
      v.chests.push({ g, mats, i: v.chests.length, gone: -1 }); }
    return v;
  }
  function drop(v) {
    for (const b of v.beacons) { root.remove(b.g); b.core.geometry.dispose(); b.glow.geometry.dispose(); b.core.material.dispose(); b.glow.material.dispose(); b.halo.geometry.dispose(); b.halo.material.dispose(); b.mats.solid.dispose(); b.mats.glow.dispose(); }
    for (const q of v.pickups) { root.remove(q.g); q.mats.solid.dispose(); q.mats.glow.dispose(); }
    for (const q of v.chests) { root.remove(q.g); q.mats.solid.dispose(); q.mats.glow.dispose(); }
    for (const k of Object.keys(v.rings)) dropRing(v.rings[k]);
  }
  function dropRing(R) { root.remove(R.mesh); R.mesh.geometry.dispose(); R.mat.dispose(); if (R.glyph) root.remove(R.glyph.g); }
  const send = (b, on) => { if (sound) sound('beacon', b.x, b.z, on ? 1 : 0, b.snd); b.sent = on; };
  // ---- each frame ----
  let tAcc = 0, uiT = 0;
  function update(game, dt, camera) {
    dt = Math.min(0.1, dt || 0.016); tAcc += dt; const live = game && game.p && pobjLive(game), W = game && game.map && game.map.world, PK = W && W.parks;
    if (!live || !PK || !PK.near) { lines.update(null,camera,0,true); if (V.size) { for (const v of V.values()) drop(v); V.clear(); } hideUi(); return; }
    const cx = camera.position.x, cz = camera.position.z, S = game.pobj;
    // parks in and out of range
    if ((uiT -= dt) <= 0 || !V.size) { uiT = 0.5; const seen = new Set();
      for (const P of PK.near(cx, cz, NEAR)) { if (P.type !== 'place' || !objectivesOf(P)) continue; const key = parkKey(P); seen.add(key); if (!V.has(key)) { const v = build(P, game); if (v) V.set(key, v); } }
      for (const [key, v] of V) if (!seen.has(key) && Math.hypot(v.P.x - cx, v.P.z - cz) > FAR + v.P.A) { drop(v); V.delete(key); } }
    const B = beat ? beat() : { pulse: 0 }, pulse = calm() ? 0 : B.pulse || 0;
    lines.update(game,camera,pulse,calm());
    for (const v of V.values()) { const PS = S && S.parks[v.key];
      // beacons
      for (const b of v.beacons) { const Z = PS ? PS.zones[b.i] : null, done = !!(Z && Z.done);
        if (b.lit && done) { b.lit = false; send(b, false); if (fx) fx.burst(b.x, b.y0 + SIGN_Y, b.z, 18, SIGNS[b.sign].col, 7, 3, 0.5, 0.9, 6); }
        if (b.lit && !b.sent) send(b, true);
        b.k += ((b.lit ? 1 : 0) - b.k) * Math.min(1, dt * (b.lit ? 3 : 1.4));
        const dx = cx - b.x, dz = cz - b.z, d = Math.hypot(dx, dz), sc = Math.max(1, Math.min(4.2, d / 70)) * (1 + 0.05 * pulse * b.k);
        b.core.material.uniforms.uA.value = (0.75 + 0.3 * pulse) * b.k; b.glow.material.uniforms.uA.value = (0.26 + 0.14 * pulse) * b.k; b.core.visible = b.glow.visible = b.k > 0.01;
        b.halo.material.uniforms.uA.value = (0.45 + 0.25 * pulse) * b.k; b.halo.scale.setScalar(b.size * 1.9);
        b.sg.rotation.y = Math.atan2(dx, dz); b.sg.scale.setScalar(sc); b.sg.position.y = SIGN_Y * (0.82 + 0.18 * b.k) + (sc - 1) * b.size * 0.35 + Math.sin(tAcc * 1.3 + b.i) * 0.25 * b.k;
        const lv = 0.3 + 0.7 * b.k; b.mats.solid.color.setRGB(lv, lv * (0.95 + 0.05 * b.k), lv * (0.9 + 0.1 * b.k)); b.mats.glow.color.setScalar(0.25 + 0.75 * b.k); }
      // pickups: the sim's (positions, taken, the Draw's flight) once the park is visited, else the park's own marks
      const picks = PS ? PS.pickups : v.specPicks;
      if (picks && v.pickups.length !== picks.length) { for (const q of v.pickups) root.remove(q.g); v.pickups = picks.map(k => { const q = pickup(k); if (k.taken) { q.g.visible = false; q.gone = 9; } return q; }); }
      if (picks) for (let i = 0; i < picks.length; i++) { const k = picks[i], q = v.pickups[i]; if (!q) continue; q.k = k;
        if (k.taken && q.gone < 0) { q.gone = 0; if (fx) fx.burst(q.g.position.x, q.g.position.y, q.g.position.z, 10, PICKUPS[k.item].col, 5, 2, 0.35, 0.6, 4); }
        if (!k.taken && q.gone >= 0) { q.gone = -1; q.g.visible = true; q.g.scale.setScalar(1); q.mats.solid.opacity = q.mats.glow.opacity = 1; }       // (a timed park's restart puts its tokens back)
        if (q.gone >= 0) { q.gone += dt; const u = Math.min(1, q.gone / 0.28); q.g.scale.setScalar(1 + 0.7 * u); q.mats.solid.opacity = q.mats.glow.opacity = 1 - u; q.g.visible = u < 1; continue; }
        q.g.position.set(k.x, k.y + (k.item === 'hoop' ? 0 : Math.sin(tAcc * 2 + q.ph) * 0.14), k.z);
        if (k.item === 'hoop') q.g.scale.setScalar(1 + 0.035 * pulse); else q.inner.rotation.y = tAcc * (k.item === 'hourglass' ? 0.8 : 1.9) + q.ph; }
      // chests: shown until the sim says this visit's is open (it comes back on the next visit)
      for (const q of v.chests) { const c = PS && PS.chests[q.i], open = !!(c && c.open);
        if (open && q.gone < 0) { q.gone = 0; if (fx) fx.burst(q.g.position.x, q.g.position.y + 0.6, q.g.position.z, 14, 0xe0b765, 6, 2.5, 0.4, 0.7, 5); }
        if (!open && q.gone >= 0) { q.gone = -1; q.g.visible = true; q.g.scale.setScalar(1); q.mats.solid.opacity = q.mats.glow.opacity = 1; }
        if (q.gone >= 0) { q.gone += dt; const u = Math.min(1, q.gone / 0.35); q.g.scale.setScalar(1 + 0.3 * u); q.mats.solid.opacity = q.mats.glow.opacity = 1 - u; q.g.visible = u < 1; } }
      // the ground meter of each zone the rider is inside
      if (PS) PS.zones.forEach((Z, i) => { let R = v.rings[i]; const want = Z.in && !Z.done && Z.r > 0;
        if (want && !R) R = v.rings[i] = ring(PS, Z);
        if (!R) return; R.a += ((want ? 1 : 0) - R.a) * Math.min(1, dt * (want ? 6 : 3));
        const f = Z.done ? 1 : Z.sign === 'boon' && Z.prog > 1 ? Z.prog - Math.floor(Z.prog) : Math.min(1, Z.prog);
        R.mat.uniforms.uFill.value += (f - R.mat.uniforms.uFill.value) * Math.min(1, dt * 10); R.mat.uniforms.uA.value = R.a; R.mat.uniforms.uP.value = pulse;
        if (R.glyph) { const G = R.glyph, n = Z.lit ? 4 : Math.min(4, Z.q); for (let k = 0; k < 4; k++) { const part = G.bg.p['q' + (k + 1)]; if (!part) continue; const on = k < n; if (on && !part.visible) { part.visible = true; G.pop[k] = 1; } if (!on) part.visible = false;
            G.pop[k] = Math.max(0, G.pop[k] - dt * 3); part.scale.setScalar(1 + 0.35 * G.pop[k]); }
          for (const m of [G.bg.root]) m.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = R.a; } }); G.g.visible = R.a > 0.02; }
        if (!want && R.a < 0.02) { dropRing(R); delete v.rings[i]; } });
    }
    // the card and the tracker
    const PSnow = S && S.cur ? S.parks[S.cur] : null;
    if (!PSnow) hideUi(); else {
      if (ui.cardT > 0 && nowS() >= ui.cardT) { ui.cardT = 0; cardOn(false); track.classList.add('on'); }
      const h = trackerHtml(PSnow); if (h !== ui.html && ui.cardT <= 0) { ui.html = h; track.innerHTML = h; } }
  }
  function hideUi() { if (ui.shown) { cardOn(false); track.classList.remove('on'); ui.shown = false; ui.key = null; ui.cardT = 0; } }
  // the sim's events (src/sim/parkobj.js)
  let lastGame = null;
  function event(type, a, b, c, data) {
    const S = lastGame && lastGame.pobj;
    if (type === 'parkin') { if (c) { const PS = S && S.parks[data]; if (!PS) return; ui.key = data; ui.shown = true; card.firstChild.innerHTML = cardHtml(PS); track.classList.remove('on'); cardOn(true); ui.cardT = nowS() + PARKOBJ.cardSecs; ui.html = '';
        if (sound && (PS.zones.length || PS.tokens)) sound('parkcard'); } else if (ui.key === data) hideUi(); return; }
    if (type === 'objdone' || type === 'parkclear' || type === 'objlit') { track.classList.remove('flash'); void track.offsetWidth; track.classList.add('flash'); if (type === 'parkclear' && fx) fx.ring(a, groundY(a, b) + 0.2, b, 10, 0xf8dc8a, 1.1); }
  }
  // after the sound's room is set again (its beacons are cleared then): every lit beacon is sent once more
  function relight() { for (const v of V.values()) for (const b of v.beacons) if (b.lit) send(b, true); }
  const hasObjectives = (P) => !!(P && objectivesOf(P));
  return { update(game, dt, camera) { lastGame = game; update(game, dt, camera); }, show(on) { root.visible = !!on; }, event, relight, hasObjectives, reset() { for (const v of V.values()) drop(v); V.clear(); hideUi(); } };
}
