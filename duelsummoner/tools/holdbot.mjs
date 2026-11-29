// The player who only holds forward (owner, 28 Nov 9:57 PM ET: "the half pipes dont work"): no aiming, the stick held up the whole time, the camera turned only by the ride camera
// the way src/main.js turns it (camera assist; faster in a park's lip air). Rides the start bowl and the nearest half pipe of each seed for 30 s and counts what that player gets.
// Pass per run: at least 6 lip airs, and no more than 10 s outside the room (rolling straight out through a door is allowed, so a run is not a fail for that alone).
// node tools/holdbot.mjs [seed ...] [--assist 0|1.4|3]
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
const args = process.argv.slice(2), ai = args.indexOf('--assist'), K = ai >= 0 ? +args[ai + 1] : 1.4, seeds = args.filter((a, i) => /^\d+$/.test(a) && (ai < 0 || i !== ai + 1)).map(Number);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function run(seed, pick, ang, V) {
  const g = new Game(seed, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', card: true, places: false }); g.god = true; /* (the bowl and half pipe rooms: the maps with skate places are ridden by their own checks) */ g.spawnAcc = -1e9;
  const PK = g.map.world.parks, p = g.p; let P = null, x, z, hx, hz;
  if (pick === 'bowl') { P = PK.forced[0]; const ex = Math.cos(ang), ez = Math.sin(ang), R = P.R0 + 3; x = P.x + ex * R; z = P.z + ez * R; hx = -ex; hz = -ez; }
  else { const sp = g.map.world.spawn, L = []; for (let j = -6; j < 6; j++) for (let i = -6; i < 6; i++) { const q = PK.roomOf(i, j); if (q && q.type === 'halfpipe') L.push(q); } L.sort((a, b) => Math.hypot(a.x - sp.x, a.z - sp.z) - Math.hypot(b.x - sp.x, b.z - sp.z)); P = L[0]; if (!P) return null;
    const off = Math.sin(ang) * P.A * 0.5; x = P.x + P.c * off; z = P.z + P.s * off; hx = -P.s; hz = P.c; }
  streamTo(x, z, 140, 6); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; p.vx = hx * V; p.vz = hz * V; let yaw = Math.atan2(-hx, -hz);
  g.step(1 / 60, { f: 1, r: 0, yaw }); const r = p.ride; r.heading = Math.atan2(hx, hz); r.speed = V; r.on = true;
  let airs = 0, wasV = false, out = 0;
  for (let t = 0; t < 30 * 60; t++) { if (r.vert && !wasV) airs++; wasV = !!r.vert; g.step(1 / 60, { f: 1, r: 0, yaw });
    if (r.on && K > 0) { const d = wrap(r.heading + Math.PI - yaw); yaw += d * Math.min(1, (r.vert && r.vertPark ? Math.max(K, 3) : K) / 60); }
    const s = PK.surface(p.x, p.z); if (!s || s.P !== P || s.kind === 'skirt') out += 1 / 60; }
  return { room: P.type + ' ' + P.tier, airs, outside: +out.toFixed(1), ok: airs >= 6 && out <= 10 };
}
let fails = 0, n = 0;
for (const seed of seeds.length ? seeds : [3, 5, 21]) for (const pick of ['bowl', 'halfpipe']) for (const ang of [0, 1.3, 2.6, 4]) { const q = run(seed, pick, ang, 12); if (!q) continue; n++; if (!q.ok) fails++; console.log(seed, pick, ang, JSON.stringify(q)); }
console.log('assist', K, 'runs', n, 'failed', fails);
