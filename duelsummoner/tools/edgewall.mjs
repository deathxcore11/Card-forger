// Edge wall test (owner, 28 Nov: "uniform mountains the player can't get across"): on every map, ride at the mountain ring from 60 m in at 12 to 45 m/s on 16 headings (straight on and
// glancing), jumping and holding forward the whole way; the rider must never pass the top of the quarter pipe (edgeQ 12.5) and never stand on the range.
import { Game } from '../src/sim/game.js';
import { heightAt, streamTo } from '../src/sim/terrain.js';
const maps = process.argv[2] ? process.argv[2].split(',') : ['desert', 'ashen-orchard', 'dawn-causeway', 'frostbound-archive', 'kite-steppe', 'sporefen', 'starless-vault', 'stormglass-flats'];
let worst = -1e9, bad = 0, runs = 0; const rows = [];
for (const theme of maps) { let mw = -1e9;
  for (let k = 0; k < 16; k++) {
    const g = new Game(31 + k, { mode: 'run', duelist: 'kael', offers: false, terrain: 'open', difficulty: 'easy', card: true, theme }); g.god = true; g.spawnAcc = -1e9; const p = g.p, EQ = g.map.edgeQ;
    const a = k * 0.39 + 0.1, ex = Math.cos(a), ez = Math.sin(a); let d = 15600; for (let t = 0; t < 8; t++) d -= (EQ(ex * d, ez * d) + 60) * 0.9;
    const x = ex * d, z = ez * d, v = 12 + (k % 6) * 6.6, glance = (k % 4) * 0.35, yaw = Math.atan2(-ex, -ez) - glance;
    streamTo(x, z, 160, 8); p.x = x; p.z = z; p.y = heightAt(x, z); p.grounded = true; g.step(1 / 60, { f: 1, r: 0, yaw }); p.ride.heading = Math.atan2(ex, ez) + glance; p.ride.speed = v; p.vx = Math.sin(p.ride.heading) * v; p.vz = Math.cos(p.ride.heading) * v;
    let maxQ = -1e9, maxY = 0; for (let t = 0; t < 600; t++) { g.step(1 / 60, { f: 1, r: 0, yaw, jump: (t % 40) < 3 }); if (t % 30 === 0) streamTo(p.x, p.z, 160, 8); const q = EQ(p.x, p.z); if (q > maxQ) maxQ = q; if (p.y > maxY) maxY = p.y; }
    runs++; if (maxQ > 12.5) bad++; mw = Math.max(mw, maxQ); worst = Math.max(worst, maxQ); if (maxQ > 12.5) rows.push(theme + ' k' + k + ' v' + v.toFixed(0) + ' q' + maxQ.toFixed(1) + ' y' + maxY.toFixed(0));
  }
  rows.push(theme + ": deepest " + mw.toFixed(1) + " m past the foot"); console.log(rows[rows.length - 1]);
}
console.log(rows.join('\n')); console.log(JSON.stringify({ runs, crossed: bad, deepest: +worst.toFixed(1) }));
