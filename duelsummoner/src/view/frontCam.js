// The front of the game: the title, the main menu, duelist select and land select are one world and one rider (Library
// duel-summoner/ui/look-1210/block-cut-look-spec.md, "Front of the game"). Changing screen moves the camera and never cuts:
// a push in for the menu, closer and round for duelist select, a climb for land select. The rider stands three-quarter toward the
// camera in the right third with a slow breathing turn, the head turns toward the focused row or tile, and a new duelist rides in
// from the left after the old one has ridden out to the right. Entering a run, the world settles from a slight zoom.
// Pure: numbers in, numbers out (no page, no THREE, no kit), so the app's own host runs this same file. main.js keeps one state
// (frontState), calls frontStep once a frame with the view the kit sent, and applies frontCam's camera and the rider's turn.

const D2R = Math.PI / 180;
// per view: yaw round the map's view heading (degrees), dist back from the rider, eye above the rider's feet, the look target's height,
// side (negative: the look target sits left of the rider, so the rider stands right of centre), ahead (the look target that far out along
// the view), fov (degrees, vertical, for a 16:9 window) and turn: the board's heading from pointing at the camera, radians. A rider faces
// forward on the board (the owner's pick, 10 Dec 6:41 PM ET), its front the board's nose, so 0 faces the camera square on; about -0.52 is
// three-quarter, the face turned toward the left of the screen, where the words are (the same face as the approved sideways front, a quarter turn less)
export const FRONT_POSE = {
  start: { yaw: -30, dist: 8, eye: 1.5, ly: 2.6, side: -1.8, ahead: 0, fov: 46, turn: -0.52 },
  menu: { yaw: -22.3, dist: 6.4, eye: 1.45, ly: 2.21, side: -1.21, ahead: 0, fov: 45.8, turn: -0.57 },
  duelist: { yaw: -20, dist: 6.0, eye: 1.45, ly: 1.5, side: 0, ahead: 0, fov: 42, turn: -0.5 },       // character select: the runner stands whole between the two panels (main.js frameRider fits it to the screen; owner, 14 Dec)
  vista: { yaw: 0, dist: 2.5, eye: 8, ly: -0.8, side: 0, ahead: 40, fov: 64, turn: -0.52 },
};
export const RIDE_TURN = 0.09;       // seconds: a duelist riding out or in turns its nose the way it goes, so it never slides across the screen sideways
const KEYS = ['yaw', 'dist', 'eye', 'ly', 'side', 'ahead', 'fov', 'turn'];
export const SWAP = { out: 0.2, in: 0.36, far: 7, wait: 1.6 };       // the duelist swap: seconds out and in, metres off to each side, the longest wait for a model to load
export const ROLL = 0.9;       // character select: the runner rolls in from the right on its board over this many seconds (the spec's 0.9 s)
export const DRIFT = Math.PI / 18;       // the start and the menu: the camera drifts slowly, about 18 seconds each way
export const ENTRY = { zoom: 0.9, len: 1.4 };       // entering a run: the field of view starts this much narrower and settles over len seconds

export function frontState() { return { p: null, view: '', shown: null, swap: null, gone: false, t: 0, hy: 0, hp: 0, ox: 0, oz: 0, speed: 0, ride: 0, adj: { k: 1, s: 0, l: 0 } }; }       // adj: the framing the screen asks for on top of the pose (main.js frameRider: distance times k, look target s metres right and l up)

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const backOut = x => { const c = 1.1; x -= 1; return 1 + (c + 1) * x * x * x + c * x * x; };       // ends with one small overshoot: the bounce of a landing

// once a frame. v: { name: start | menu | duelist | vista, duelist, focus: [x, y] (0..1 across the stage, the focused row or tile) }.
// dt seconds; reduce: Reduce motion (the camera jumps to the screen's pose and a duelist swaps in place); ready(id): that duelist's model is loaded.
// F.shown is the duelist to draw now: the caller puts that model on the rider when it changes. F.gone: the rider is out of the frame (land select): hide it.
export function frontStep(F, v, dt, reduce, ready) {
  dt = clamp(dt || 0, 0, 0.1); F.t += dt;
  const T = FRONT_POSE[v.name] || FRONT_POSE.start, slow = v.name === 'vista' || F.view === 'vista';
  if (!F.p || reduce) { F.p = {}; for (const k of KEYS) F.p[k] = T[k]; }
  else { const a = 1 - Math.exp(-dt / (slow ? 0.3 : 0.22)); for (const k of KEYS) F.p[k] += (T[k] - F.p[k]) * a; }
  const prev = F.view; F.view = v.name;
  // the duelist: the old one rides out to the right, the new one rides in from the left once its model is there, and lands with a small bounce.
  // Land select (the vista): the rider rides out of the frame and stays out (F.gone: the caller hides the model), and rides back in after
  const want = v.duelist || F.shown, away = v.name === 'vista';
  if (F.shown === null || reduce) { F.shown = want; F.swap = null; F.gone = away; }
  else if ((want !== F.shown || away) && !F.swap) F.swap = { ph: 'out', t: 0 };
  if (!reduce && !F.swap && v.name === 'duelist' && (prev === 'start' || prev === 'menu')) F.swap = { ph: 'roll', t: 0 };       // first sight of the runner after the menu: it rolls in from the right
  let off = 0; F.speed = 0; if (!reduce) F.gone = false;
  F.dir = 1;
  if (F.swap && F.swap.ph === 'roll') { const S = F.swap; S.t += dt; const k = clamp(S.t / ROLL, 0, 1); off = SWAP.far * (1 - backOut(k)); F.speed = k < 0.8 ? 9 : 0; F.dir = -1; if (k >= 1) { F.swap = null; off = 0; F.speed = 0; } }
  else if (F.swap) { const S = F.swap; S.t += dt;
    if (S.ph === 'out') { const k = clamp(S.t / SWAP.out, 0, 1); off = SWAP.far * k * k; F.speed = k < 1 ? 9 : 0;
      if (k >= 1 && away) { S.t = SWAP.out; F.gone = true; }       // held out of the frame while land select is up
      else if (k >= 1 && want === F.shown) S.ph = 'back';       // asked for the one that just left: it comes straight back
      else if (k >= 1 && (ready(want) || S.t > SWAP.wait)) { F.shown = want; S.ph = 'in'; S.t = 0; } }
    if (S.ph === 'back') { S.ph = 'in'; S.t = 0; }
    if (S.ph === 'in') { const k = clamp(S.t / SWAP.in, 0, 1); off = -SWAP.far * (1 - backOut(k)); F.speed = k < 0.7 ? 9 : 0; if (k >= 1) { F.swap = null; off = 0; } } }
  F.off = off; F.ride = reduce ? 0 : F.ride + ((F.swap ? 1 : 0) - (F.ride || 0)) * (1 - Math.exp(-dt / RIDE_TURN));
  // the head toward the focused row or tile: left on the screen turns it left, lower down tilts it down (smoothed, never a snap)
  const fc = v.focus || [0.3, 0.45], hy = clamp((fc[0] - 0.72) * 0.7, -0.38, 0.1), hp = clamp((fc[1] - 0.42) * 0.5, -0.18, 0.22), b = reduce ? 1 : 1 - Math.exp(-dt / 0.15);
  F.hy += (hy - F.hy) * b; F.hp += (hp - F.hp) * b;
  return F;
}

// the camera and the rider for this frame. px, py, pz: where the rider stands; h0: the heading of the map's opening view (the way the
// menu looks); t: seconds (the slow drift). Returns the camera's place and look target, its fov, the rider's heading, the draw offset of the
// rider (x, z, metres, for the swap) and the head's turn (yaw, pitch, radians on the head, from the pose's own).
export function frontCam(F, px, py, pz, h0, t, reduce) {
  const P = F.p, fx = Math.sin(h0), fz = Math.cos(h0), still = reduce || F.view === 'duelist', A = F.adj || { k: 1, s: 0, l: 0 }, drift = still ? 0 : Math.sin(t * (F.view === 'start' || F.view === 'menu' ? DRIFT : 0.11)), a = (P.yaw + drift * 5) * D2R, d = (P.dist + (still ? 0 : Math.sin(t * 0.07) * 0.35)) * A.k;       // duelist select holds still: the rider stays centred between the panels (owner, 14 Dec)
  const ca = Math.cos(a), sa = Math.sin(a), bx = -fx * d, bz = -fz * d, ox = bx * ca + bz * sa, oz = -bx * sa + bz * ca;       // the camera's offset behind the rider, turned round the up axis by the yaw
  const x = px + ox, y = py + P.eye + (reduce ? 0 : Math.sin(t * 0.3) * 0.15 * clamp((P.eye - 2) / 6, 0, 1)), z = pz + oz;
  const ol = Math.hypot(ox, oz) || 1, gx = -ox / ol, gz = -oz / ol, rx = -gz, rz = gx;       // the way the camera looks (level) and its right
  const sd = P.side + A.s, lx = px + rx * sd + gx * P.ahead, ly = py + P.ly + A.l, lz = pz + rz * sd + gz * P.ahead;
  // the rider: front three-quarter toward the camera and turned toward the words, with a slow breathing turn of about 7 degrees each way
  const toCam = Math.atan2(x - px, z - pz), sway = reduce ? 0 : Math.sin(t * Math.PI * 2 / 4.8) * 7 * D2R;
  const stand = toCam + P.turn + sway, swapping = !!F.swap, go = Math.atan2(rx * (F.dir || 1), rz * (F.dir || 1));       // three-quarter, the board's nose a little left of the camera; riding out and in (to the right of the screen) the nose turns the way it goes
  let dw = go - stand; dw -= Math.round(dw / (2 * Math.PI)) * 2 * Math.PI; const face = stand + dw * (F.ride || 0);
  return { x, y, z, lx, ly, lz, fov: P.fov, face, dx: rx * (F.off || 0), dz: rz * (F.off || 0), speed: F.speed, headYaw: swapping ? 0 : F.hy, headPitch: swapping ? 0 : F.hp };
}

// the field of view's scale for the first seconds of a run entered from land select (t: seconds since the window opened; 1 after ENTRY.len)
export function frontEntryZoom(t) { if (!(t >= 0) || t >= ENTRY.len) return 1; const k = t / ENTRY.len, e = 1 - Math.pow(1 - k, 3); return ENTRY.zoom + (1 - ENTRY.zoom) * e; }
