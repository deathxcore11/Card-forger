// The ride rig the feel and meter tests share: a rider put on the card on the open desert, stepped with a command, with every sim event kept.
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
import { newCombo } from '../src/sim/ride.js';
import { railsNear } from '../src/sim/rails.js';
export const STEP = 1 / 60, PI = Math.PI, I = { f: 0, r: 0, yaw: 0, jump: false, dash: false, slide: false, use: false, hold: false };
export const mk = o => { const g = new Game(4711, Object.assign({ mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', tidy: false, card: true }, o || {})); g.god = true; g.spawnAcc = -1e9; g.ev = []; return g; };
// step n ticks; every event the sim sends is kept on g.ev as [type, data]
export const run = (g, n, cmd) => { for (let i = 0; i < n; i++) { g.step(STEP, typeof cmd === 'function' ? cmd(i) : cmd || I); g.drainEvents((type, a, b, c, data) => g.ev.push([type, data])); } };
export const saw = (g, type, data) => g.ev.some(e => e[0] === type && (data === undefined || e[1] === data));
// 30 m of flat sand running toward -z with no rail near (with the camera at yaw 0 the stick forward is -z, heading pi)
export function flatSpot(g) { for (let r = 30; r < 900; r += 7) for (let a = 0; a < 6.28; a += 0.3) { const x = g.p.x + Math.cos(a) * r, z = g.p.z + Math.sin(a) * r, h = heightAt(x, z); let ok = h < 50 && railsNear(g, x, z - 15, 24).length === 0; for (let k = 1; k <= 34 && ok; k++) if (Math.abs(heightAt(x, z - k) - h) > 0.25 * k / 10 + 0.15) ok = false; if (!ok) continue; const C = g.colliders; if (C.ensure) C.ensure(x - 5, z - 36, x + 5, z + 2); if (C.list.some(c => Math.abs(c.x - x) < c.r + 1.5 && c.z < z + 2 && c.z > z - 36)) continue; return [x, z]; } throw new Error('no flat'); }
// the rider on the card at (x, z), on the ground (up = 0) or in the air, heading hd at speed v
export function put(g, x, z, v, hd, up, vy) { const p = g.p; streamTo(x, z, 60, 3); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vy = 0; p.vx = Math.sin(hd) * v; p.vz = Math.cos(hd) * v; run(g, 1, I); const r = p.ride;
  Object.assign(r, { on: true, heading: hd, speed: v, combo: newCombo(), bailT: 0, vert: false, vertPark: false, vertOut: undefined, wall: null, grind: null, loop: null, manual: false, stickOn: false, climbTop: undefined, spin: 0, flipT: 0, grabbing: false, crouch: 0, revertT: 0, revertHold: 0, sl180: null, noSnap: 0, grindOff: undefined, grindOwed: null });
  p.x = x; p.z = z; p.y = heightAt(x, z) + (up || 0); p.grounded = !up; p.vy = vy || 0; if (up) { r.airT = 0.3; r.lastLandVy = 0; } g.ev.length = 0; return r; }
export const fall = (g, cmd, max = 240) => { let t = 0; while (!g.p.grounded && t < max) { run(g, 1, typeof cmd === 'function' ? cmd(t) : cmd); t++; } return t; };

// a long level rail close over the ground
export function longRail(g) { for (let r = 20; r < 2500; r += 40) for (const k of [1, -1]) { const s = railsNear(g, g.p.x + k * r, g.p.z, 60).find(s => Math.hypot(s[3] - s[0], s[5] - s[2]) > 14 && Math.abs(s[4] - s[1]) < 0.3 && s[6] !== 'ring' && Math.abs(s[1] - heightAt((s[0] + s[3]) / 2, (s[2] + s[5]) / 2)) < 1.0); if (s) return s; } throw new Error('no rail'); }
export function onRail(g, v = 6) { const s = longRail(g), L = Math.hypot(s[3] - s[0], s[5] - s[2]), ux = (s[3] - s[0]) / L, uz = (s[5] - s[2]) / L, hd = Math.atan2(ux, uz), drop = () => { const r = put(g, s[0] + ux * 1.2, s[2] + uz * 1.2, v, hd, 0, 0), p = g.p; p.y = s[1] + 0.7; p.grounded = false; p.vy = -1; r.airT = 0.3; return r; }; return { s, L, ux, uz, hd, drop }; }

// a flip from 6 m with the revert tapped once just over the ground (let go again before touchdown)
export function revertLanding(g, x, z, key) { const r = put(g, x, z, 14, PI, 6, 0); run(g, 1, { ...I, flip: true }); let t = 0, air = true; let tapped = false; while (air && t < 200) { const c = { ...I }; if (!tapped && g.p.vy < 0 && g.p.y - heightAt(g.p.x, g.p.z) < 2.2) { tapped = true; Object.assign(c, key); } run(g, 1, c); t++; air = !g.p.grounded; } return r; }
