// A pad-style ride bot and the lines of the test park (src/data/parks/test-park.js). The bot gives the sim what a controller gives it: an analog stick toward a waypoint in the place's own
// frame (never behind the card: that is the brake), the camera swinging round behind the card, buttons by step, hands off the stick in the air and level on a rail. Used by test/test-park.test.js
// in node and by the headless ride (the same code injected into the page), so the ride that is filmed is the ride that is tested.
// a pad-style ride bot: analog stick toward waypoints (place-local u, v), buttons by step. Works in node and in the page.
export function makeBot(g, P, heightAt, script) {
  const toW = (u, v) => [P.x + u * P.c - v * P.s, P.z + u * P.s + v * P.c], toL = (x, z) => { const dx = x - P.x, dz = z - P.z; return [dx * P.c + dz * P.s, -dx * P.s + dz * P.c]; };
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const B = { i: 0, t: 0, st: 0, yaw: g.p.ride ? g.p.ride.heading + Math.PI : 0, log: [], cur: null, done: false, flags: {}, airT0: 0, lastList: 0, stall: 0 };
  const open = () => { const S = script[B.i]; B.cur = { n: S.name || ('step' + B.i), t0: +B.t.toFixed(2), vmin: 99, vmax: 0, air: [], hi: 0, ev: [], bails: 0 }; B.st = 0; };
  const close = why => { const c = B.cur; c.t1 = +B.t.toFixed(2); c.end = why; c.vmin = +c.vmin.toFixed(1); c.vmax = +c.vmax.toFixed(1); c.hi = +c.hi.toFixed(1); B.log.push(c); B.i++; if (B.i >= script.length) B.done = true; else open(); };
  open();
  B.step = function (dt) {
    if (B.done) return { f: 0, r: 0, yaw: B.yaw };
    const S = script[B.i], p = g.p, r = p.ride, c = B.cur, cmd = { f: 0, r: 0, yaw: B.yaw, jump: false, flip: false, grab: false, grind: false, revert: false, spin: 0, dash: false, kb: false };
    const [u, v] = toL(p.x, p.z);
    if (S.to) { const [tx, tz] = toW(S.to[0], S.to[1]), dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1, Dx = dx / d, Dz = dz / d;
      let Ex = Dx, Ez = Dz; if (r && r.on && p.grounded) { const hd = r.heading, da = wrap(Math.atan2(Dx, Dz) - hd), lim = 1.25; if (Math.abs(da) > lim) { const a2 = hd + (da > 0 ? lim : -lim); Ex = Math.sin(a2); Ez = Math.cos(a2); } }       // never the stick behind the card (that is the brake): a turn is carved round
      const fx = -Math.sin(B.yaw), fz = -Math.cos(B.yaw), rx = -fz, rz = fx; const k = S.stick === undefined ? 1 : S.stick; cmd.f = (Ex * fx + Ez * fz) * k; cmd.r = (Ex * rx + Ez * rz) * k;
      if (d < (S.reach || 5)) { close('reached'); return cmd; } }
    if (!p.grounded && r.on && !r.grind && !r.wall && !(S.air && S.air.steer)) { cmd.f = 0; cmd.r = 0; }       // hands off the stick in the air (the stick spins the card there)
    if (r.grind || r.manual) { cmd.r = 0; cmd.f = 0; }       // on a rail or in a manual the stick is the balance: hands level
    if (S.cmd) Object.assign(cmd, typeof S.cmd === 'function' ? S.cmd(B, p, r, u, v) : S.cmd);
    if (!p.grounded && r.on && !r.grind && S.air) { const a = r.airT || 0; if (S.air.flip && a > 0.06 && a < 0.14) cmd.flip = true; if (S.air.grab && a > (S.air.flip ? 0.55 : 0.08) && a < (S.air.grabTo || 0.32)) cmd.grab = true; if (S.air.spin && a > 0.05 && a < (S.air.spinTo || 0.38)) cmd.spin = S.air.spin; if (S.air.revert && p.vy < -4 && p.y - heightAt(p.x, p.z) < 1.2) cmd.revert = true; if (S.air.grind) cmd.grind = (Math.floor(a * 20) % 2) === 0; }
    // the pad's camera: swings round behind the card
    if (r && r.on) { const want = r.heading + Math.PI, d = wrap(want - B.yaw), lim = 2.2 * dt; B.yaw += d > lim ? lim : d < -lim ? -lim : d; }
    // log
    let landed = false; const sp = r ? r.speed : 0; if (sp < c.vmin) c.vmin = sp; if (sp > c.vmax) c.vmax = sp;
    const F = { air: !p.grounded, grind: !!(r && r.grind), manual: !!(r && r.manual), wall: !!(r && r.wall), bail: !!(r && r.bailT > 0), vert: !!(r && r.vert) };
    if (F.air && !B.flags.air) B.airT0 = B.t; if (!F.air && B.flags.air && B.t - B.airT0 > 0.15) { c.air.push(+(B.t - B.airT0).toFixed(2)); if (S.land && B.t - B.airT0 > 0.4) landed = true; }
    if (F.air) c.hi = Math.max(c.hi, p.y - heightAt(p.x, p.z));
    for (const k of ['grind', 'manual', 'wall', 'bail']) if (F[k] && !B.flags[k]) { c.ev.push(k + '@' + B.t.toFixed(1)); if (k === 'bail') c.bails++; }
    if (r && r.combo && r.combo.n !== B.lastN) { if (r.combo.n > (B.lastN || 0) && r.combo.list.length) c.ev.push(r.combo.list[r.combo.list.length - 1]); B.lastN = r.combo.n; }
    B.flags = F; B.t += dt; B.st += dt;
    if (landed) close('landed'); else if (S.wait !== undefined && B.st >= S.wait) close('time'); else if (B.st >= (S.max || 14)) close('TIMEOUT at u ' + u.toFixed(0) + ' v ' + v.toFixed(0));
    return cmd;
  };
  return B;
}

// the lines of the test park (place-local u east, v north)
const J = { jump: true };
const tapJ = (t0, len) => (B) => ({ jump: B.st > t0 && B.st < t0 + len });
export const LINES = {
  middle: [
    { name: 'deck: roll in', to: [0, -70], max: 6 },
    { name: 'roll-in to flat', to: [0, -50], max: 6 },
    { name: 'pyramid up (ollie off top)', to: [0, -18], max: 6, cmd: (B, p, r, u, v) => ({ jump: v > -30 && v < -22 }), air: { flip: 1 } },
    { name: 'pyramid down, flat', to: [0, 8], max: 6 },
    { name: 'drop into bowl', to: [2, 40], max: 6 },
    { name: 'bowl: deep west wall air', to: [-60, 60], wait: 4.2, air: { grab: 1 } },
    { name: 'bowl: carve the north wall east', to: [-8, 74], max: 6, reach: 4 },
    { name: 'bowl: carve on round', to: [16, 60], max: 6, reach: 4 },
    { name: 'bowl: over the hip', to: [36, 30], max: 8, reach: 5 },
    { name: 'bowl: east wall air', to: [70, 30], wait: 2.6, air: { flip: 1 } },
    { name: 'bowl: transfer out south', to: [36, -4], max: 10, reach: 5, cmd: (B, p, r, u, v) => ({ jump: true }) },
    { name: 'home: south past the planter', to: [46, -66], max: 10 },
    { name: 'home: up the east bank', to: [10, -85], max: 10 },
    { name: 'deck turn north', to: [0, -80], max: 6, reach: 3 },
  ],
  east: [
    { name: 'roll in', to: [8, -52], max: 8 },
    { name: 'round the bowl east', to: [62, 8], max: 12 },
    { name: 'to terrace bank', to: [58, 76], max: 12, reach: 4 },
    { name: 'up the bank', to: [84, 82], max: 8, reach: 4 },
    { name: 'turn to stairs', to: [85, 68], max: 6, reach: 3 },
    { name: 'stairs: ollie to down rail', to: [85, 36], max: 8, reach: 4, cmd: (B, p, r, u, v) => ({ jump: v < 64 && v > 59.5, grind: v < 59 && v > 50 && !r.grind }) },
    { name: 'manual the pad', to: [85, 0], max: 8, reach: 3, cmd: (B, p, r, u, v) => ({ jump: p.grounded && v < 36 && v > 31, flip: !p.grounded && v < 30 && v > 29, revert: v < 27 && v > 4 }) },
    { name: 'to long ledge', to: [93, -8], max: 6, reach: 3 },
    { name: 'grind long ledge', to: [97.6, -50], max: 10, reach: 4, cmd: (B, p, r, u, v) => ({ jump: B.st > 0.15 && B.st < 0.4, grind: B.st > 0.45 && !r.grind }) },
    { name: 'line up the curved rail', to: [85, -44], max: 8, reach: 2.5 },
    { name: 'to curved rail', to: [84.4, -58], max: 8, reach: 2.5 },
    { name: 'grind curved rail', to: [62, -84], max: 10, reach: 6, cmd: (B, p, r, u, v) => ({ jump: B.st > 0.05 && B.st < 0.3, grind: B.st > 0.35 && !r.grind }) },
    { name: 'home: up the east bank', to: [10, -85], max: 10 },
    { name: 'deck turn north', to: [0, -80], max: 6, reach: 3 },
  ],
  // the west lane, south to north: up the bank and a drop in, the mini ramp and its spine, the half pipe, the vert ramp, the big half pipe. A wall air is hands off; an air out is the crouch held with the stick forward
  west: [
    { name: 'roll in', to: [-6, -52], max: 8 },
    { name: 'west along the south side', to: [-60, -68], max: 12 },
    { name: 'round to the mini ramp bank', to: [-88, -66], max: 8, reach: 4 },
    { name: 'up the bank, launch into the mini ramp', to: [-92, -36], wait: 4, land: 1, reach: 1 },
    { name: 'mini: spine wall air', to: [-92, -17], wait: 3, land: 1, reach: 1, air: { grab: 1 } },
    { name: 'mini: south wall air', to: [-92, -70], wait: 3, land: 1, air: { flip: 1 } },
    { name: 'mini: over the spine', to: [-92, -17], wait: 3, land: 1, reach: 1, cmd: (B, p, r, u, v) => ({ jump: v > -39 && v < -29 }) },
    { name: 'mini: north wall air', to: [-92, 10], wait: 3, land: 1, air: { grab: 1 } },
    { name: 'mini: back over the spine', to: [-92, -44], wait: 3, land: 1, reach: 1, cmd: (B, p, r, u, v) => ({ jump: v < -22 && v > -32 }) },
    { name: 'mini: south wall air 2', to: [-92, -70], wait: 3, land: 1 },
    { name: 'mini: over the spine again', to: [-92, -17], wait: 3, land: 1, reach: 1, cmd: (B, p, r, u, v) => ({ jump: v > -39 && v < -29 }) },
    { name: 'mini: air out to the deck', to: [-92, -10.5], max: 6, reach: 2.5, cmd: () => ({ jump: true }) },
    { name: 'up the bank, drop into the half pipe', to: [-92, 8.5], max: 8, reach: 3 },
    { name: 'half: north wall air', to: [-92, 40], wait: 3, land: 1, air: { grab: 1 } },
    { name: 'half: south wall air', to: [-92, -20], wait: 3, land: 1, air: { flip: 1 } },
    { name: 'half: north wall air 2', to: [-106, 40], wait: 3, land: 1, air: { spin: 1, spinTo: 0.34 } },
    { name: 'half: south wall air 2', to: [-112, -14], wait: 3, land: 1, air: { grab: 1 } },
    { name: 'half: grind the north coping', to: [-97, 40], wait: 5, reach: 1, land: 1, cmd: (B, p, r, u, v) => ({ grind: v > 16 && !r.grind, jump: !!r.grind && r.grind.time > 0.9 }), air: { steer: 1 } },
    { name: 'half: back to the middle', to: [-92, 8.5], max: 8, reach: 4 },
    { name: 'half: air out north to the deck', to: [-92, 22.5], max: 8, reach: 2.5, cmd: () => ({ jump: true }) },
    { name: 'up the bank, drop into the vert ramp', to: [-92, 42.6], max: 8, reach: 3.5 },
    { name: 'vert: north wall air', to: [-92, 80], wait: 3.4, land: 1, air: { grab: 1 } },
    { name: 'vert: south wall air', to: [-92, 10], wait: 3.4, land: 1, air: { flip: 1 } },
    { name: 'vert: north wall air 2', to: [-92, 80], wait: 3.4, land: 1, air: { grab: 1 } },
    { name: 'vert: south wall air 2', to: [-92, 10], wait: 3.4, land: 1 },
    { name: 'vert: air out north to the deck', to: [-92, 58], max: 8, reach: 2.5, cmd: () => ({ jump: true }) },
    { name: 'down the bank, drop into the big half pipe', to: [-92, 82], max: 8, reach: 4 },
    { name: 'big: north wall air', to: [-92, 120], wait: 3, land: 1, air: { grab: 1 } },
    { name: 'big: south wall air', to: [-92, 50], wait: 3, land: 1, air: { flip: 1 } },
    { name: 'big: out the open east side', to: [-56, 84], max: 10 },
    { name: 'home south', to: [-56, 0], max: 14 },
    { name: 'home south 2', to: [-54, -70], max: 14 },
    { name: 'home: bank foot', to: [-46, -85], max: 14, reach: 4 },
    { name: 'home: up the west bank', to: [-10, -85], max: 10 },
    { name: 'deck turn north', to: [0, -80], max: 6, reach: 3 },
  ],
  // one line through the whole park for the film: roll-in, pyramid, the bowl (deep wall air, carve, hip, shallow wall air), out east, terrace, stairs and down rail, revert to manual on the pad, the wall ride, the curved rail home
  clip: [
    { name: 'deck: roll in', to: [0, -70], max: 6 },
    { name: 'roll-in to flat', to: [0, -50], max: 6 },
    { name: 'pyramid: ollie, flip', to: [0, -18], max: 6, cmd: (B, p, r, u, v) => ({ jump: v > -30 && v < -22 }), air: { flip: 1 } },
    { name: 'flat', to: [0, 8], max: 6 },
    { name: 'drop into bowl', to: [2, 40], max: 6 },
    { name: 'bowl: deep wall air, grab', to: [-60, 60], wait: 4.2, air: { grab: 1 } },
    { name: 'bowl: carve the north wall', to: [-8, 74], max: 6, reach: 4 },
    { name: 'bowl: carve on round', to: [16, 60], max: 6, reach: 4 },
    { name: 'bowl: over the hip', to: [36, 30], max: 8, reach: 5 },
    { name: 'bowl: transfer out east', to: [64, 36], max: 10, reach: 4, cmd: () => ({ jump: true }) },
    { name: 'up the terrace bank', to: [84, 82], max: 10, reach: 4 },
    { name: 'turn to stairs', to: [85, 68], max: 6, reach: 3 },
    { name: 'stairs: ollie to down rail', to: [85, 36], max: 8, reach: 4, cmd: (B, p, r, u, v) => ({ jump: v < 64 && v > 59.5, grind: v < 59 && v > 50 && !r.grind }) },
    { name: 'revert, manual the pad', to: [85, 0], max: 8, reach: 3, cmd: (B, p, r, u, v) => ({ revert: (!p.grounded && !r.grind && v < 40) || (p.grounded && v < 30 && v > 4) }) },
    { name: 'round the ledge end', to: [101, 16], max: 8, reach: 3 },
    { name: 'line up the wall bank', to: [104, 4], max: 8, reach: 2.5 },
    { name: 'wall ride', to: [125, -40], wait: 3, cmd: (B, p, r, u, v) => ({ jump: u > 107 && u < 110 && p.grounded }) },
    { name: 'off the wall', to: [100, -56], max: 8, reach: 4 },
    { name: 'home along the south side', to: [62, -88], max: 10 },
    { name: 'home: up the east bank', to: [10, -85], max: 10 },
    { name: 'deck turn north', to: [0, -80], max: 6, reach: 3 },
  ],
  wall: [
    { name: 'roll in', to: [6, -52], max: 8 },
    { name: 'east along the south side', to: [44, -62], max: 12 },
    { name: 'round to the bank', to: [76, -50], max: 12, reach: 4 },
    { name: 'to bank-to-ledge', to: [76, -24], max: 12, reach: 4 },
    { name: 'up the bank, ollie', to: [54, -26], max: 6, reach: 3, cmd: (B, p, r, u, v) => ({ jump: p.grounded && u < 69 && u > 63.5 }), air: { grind: 1, steer: 1 } },
    { name: 'bank to ledge grind', to: [59.3, -52], max: 8, reach: 5, cmd: (B, p, r) => ({ grind: !p.grounded && !r.grind }) },
    { name: 'round south', to: [68, -60], max: 8 },
    { name: 'flat rail, northbound', to: [77, -48], max: 12, reach: 3 },
    { name: 'flat rail grind', to: [77, -12], max: 8, reach: 4, cmd: (B, p, r, u, v) => ({ jump: B.st > 0.05 && B.st < 0.3, grind: B.st > 0.35 && !r.grind }) },
    { name: 'round to the wall', to: [92, 30], max: 10 },
    { name: 'line up south', to: [104, 20], max: 10, reach: 3 },
    { name: 'wall ride', to: [116, -20], wait: 3.2, cmd: (B, p, r, u, v) => ({ jump: u > 108.5 && p.grounded }) },
    { name: 'wall: off south', to: [100, -50], max: 8 },
    { name: 'home', to: [62, -88], max: 14 },
    { name: 'home: up the east bank', to: [10, -85], max: 10 },
  ],
};
