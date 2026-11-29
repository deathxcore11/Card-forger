// Park bots (park plan, "how we prove it is good"): ride every bowl room near the start of a seed from 16 entry directions at three speeds and count what a rider gets.
// The bot aims with the camera (camHand), the way a player who turns the camera by hand does; tools/holdbot.mjs is the player who only holds forward.
// A run: start on the deck 3 m outside the lip, ride straight in, aim the stick at the next piece of wall for 20 s (a flip in every lip air), then steer for the nearest door and leave (a bowl has none: straight out with the jump held, a Transfer over the lip). --straight keeps the stick along the card's own heading instead.
// Pass per run: at least 3 lip airs, the longest unbroken bowl line (landing after landing, each banked) 12 s or more (8 s at the slowest speed), never slower than 2 m/s for a whole second, and outside the park within 30 s of turning for the door.
// node tools/parkbot.mjs [seed] [how many parks]
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
const seed = +(process.argv[2] || 3), MAXP = +(process.argv[3] || 3), AIM = !process.argv.includes('--straight'), SPEEDS = [14, 18, 22], YQ = Math.PI / 1024, wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const mk = () => { const g = new Game(seed, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', card: true }); g.god = true; g.spawnAcc = -1e9; return g; };
const g0 = mk(), W = g0.map.world, PK = W.parks; if (!PK) { console.log('no parks on this map'); process.exit(0); }
const rooms = PK.forced.slice(); for (let j = -8; j < 8; j++) for (let i = -8; i < 8; i++) { const P = PK.roomOf(i, j); if (P) rooms.push(P); }
const TIER = process.argv.includes('--tier') ? process.argv[process.argv.indexOf('--tier') + 1] : null; if (TIER) for (let i = rooms.length - 1; i >= 0; i--) if (rooms[i].tier !== TIER) rooms.splice(i, 1);       // --tier hard: only bowls of that size
rooms.sort((a, b) => Math.hypot(a.x - W.spawn.x, a.z - W.spawn.z) - Math.hypot(b.x - W.spawn.x, b.z - W.spawn.z));
// the stick: along the card's own heading, or (the default) toward the nearest piece of wall within 40 degrees of it, the way a player lines up the next wall and steers off a door. The input record floors the yaw to 1024 steps, so half a step is added.
const aimAt = (pc, P, p, r) => { if (!AIM || !p.grounded) return r.heading; const hx = Math.sin(r.heading), hz = Math.cos(r.heading); let best = null, bs = 0.766;
  for (const q of pc.quarters) { const dx = q[0] - p.x, dz = q[2] - p.z, d = Math.hypot(dx, dz); if (d < 5 || hx * q[3] + hz * q[4] < 0.2) continue; const dot = (dx * hx + dz * hz) / d, face = (dx * q[3] + dz * q[4]) / d; if (face < 0.7) continue; const sc = dot + face * 0.1; if (dot > 0.766 && sc > bs) { bs = sc; best = q; } }
  return best ? Math.atan2(best[0] - p.x, best[2] - p.z) : r.heading; };
const ONE = process.argv.includes('--one') ? process.argv[process.argv.indexOf('--one') + 1].split(',').map(Number) : null;       // --one k,speed prints one run
const rows = []; let fails = 0;
for (const P of rooms.slice(0, MAXP)) { const pc = PK.pieces(P), res = [];
  for (const v of SPEEDS) for (let k = 0; k < 16; k++) { if (ONE && (ONE[0] !== k || ONE[1] !== v)) continue; const g = mk(), p = g.p, a = k * Math.PI / 8, ex = Math.cos(a), ez = Math.sin(a), R = P.R0 + 3, x = P.x + ex * R, z = P.z + ez * R;
    streamTo(x, z, 120, 6); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vx = -ex * v; p.vz = -ez * v; let yaw = Math.atan2(ex, ez);
    g.step(1 / 60, { f: 1, r: 0, yaw }); const r = p.ride; r.heading = Math.atan2(-ex, -ez); r.speed = v; r.on = true;
    let verts = 0, wasVert = false, combo = 0, best = 0, links = 0, slow = 0, stuck = false, bails = 0, tricks = 0, minSp = 99, flipAt = -1;
    g.on && g.on('bail', () => bails++);
    for (let t = 0; t < 20 * 60; t++) { const cmd = { f: 1, r: 0, yaw: wrap(aimAt(pc, P, p, r) + Math.PI + YQ), camHand: AIM }; if (r.vert && !wasVert) { verts++; flipAt = t + 2; } wasVert = !!r.vert; if (t === flipAt) { cmd.flip = true; tricks++; }
      g.step(1 / 60, cmd); if (ONE && (t % 6 === 0 || (ONE[2] && t >= ONE[2] * 60 && t < ONE[2] * 60 + 24)) && t < 900) console.log((t / 60).toFixed(1), 'r', Math.hypot(p.x - P.x, p.z - P.z).toFixed(1), 'y', (p.y - P.hc).toFixed(1), 'gh', (heightAt(p.x, p.z) - P.hc).toFixed(1), 'sp', r.speed.toFixed(1), p.grounded ? 'G' : 'A', r.vert ? 'V' : '', r.grind ? 'GR' : '', r.bailT > 0 ? 'BAIL' : '', 'n', r.combo.n, r.combo.list.slice(-1)[0] || '', 'vy', p.vy.toFixed(1), 'rvy', (r.rvy || 0).toFixed(1), 'hd', (wrap(r.heading) * 57.3).toFixed(0), 'pos', (p.x - P.x).toFixed(1), (p.z - P.z).toFixed(1));
      if (r.chain > 0) { combo += 1 / 60; if (combo > best) best = combo; } else combo = 0; if (r.chain > links) links = r.chain; if (r.speed < 2 && p.grounded) { slow += 1 / 60; if (slow > 1) stuck = true; } else slow = 0; if (p.grounded) minSp = Math.min(minSp, r.speed); if (r.bailT > 0 && r.bailT > (r.bailWas || 0)) bails++; r.bailWas = r.bailT; }
    let outT = -1; const inPark = () => Math.hypot(p.x - P.x, p.z - P.z) < P.R0 + P.deck;
    for (let t = 0; t < 30 * 60 && outT < 0; t++) { let bd = 1e9, door = null; for (const d of pc.doors) { const dd = Math.hypot(d.x - p.x, d.z - p.z); if (dd < bd) { bd = dd; door = d; } } const ox = p.x - P.x, oz = p.z - P.z, ol = Math.hypot(ox, oz) || 1, tx = door ? door.x + door.ux * 12 : P.x + ox / ol * (P.R0 + 12), tz = door ? door.z + door.uz * 12 : P.z + oz / ol * (P.R0 + 12), want = Math.atan2(tx - p.x, tz - p.z); g.step(1 / 60, { f: 1, r: 0, yaw: wrap(want + Math.PI + YQ), camHand: true, jump: !door && (!r.grind || t % 20 < 10) }); if (!inPark()) outT = t / 60; }
    const need = v === 14 ? 8 : 12, ok = verts >= 3 && best >= need && !stuck && outT >= 0; if (!ok) fails++; res.push({ v, k, verts, best: +best.toFixed(1), stuck, outT: +outT.toFixed(1), bails, minSp: +minSp.toFixed(1), ok }); }
  const by = v => res.filter(q => q.v === v), line = v => by(v).map(q => (q.ok ? 'P' : 'F') + q.verts + '/' + Math.round(q.best) + (q.stuck ? 's' : '') + (q.outT < 0 ? 'x' : '') + (q.bails ? 'b' + q.bails : '')).join(' ');
  rows.push({ park: P.id, kind: P.kind, tier: P.tier, size: +(2 * P.R0).toFixed(0), depth: +P.D.toFixed(1), pass: res.filter(q => q.ok).length + ' of ' + res.length, exitWorst: Math.max(...res.map(q => q.outT)).toFixed(1), bails: res.reduce((s, q) => s + q.bails, 0), v14: line(14), v18: line(18), v22: line(22) }); }
for (const r of rows) console.log(JSON.stringify(r)); console.log('runs failed:', fails);
