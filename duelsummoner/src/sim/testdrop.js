// The test drop (?test=<place id>): the hand-built desert with the rider put at one place's first gate, facing in. No stage clock, no offers, no enemies
// (husks: n keeps n husks round the rider, as the ride gym does). A reset puts the rider back at the drop point at once. Tools and feel checks only: a reset is not on the replay tape.
import { heightAt, streamTo } from './terrain.js';
import { spawnEnemy, enemyCount } from './enemies.js';
import { sin, cos, atan2 } from './dmath.js';
import { makeRide } from './ride.js';
import { placeSpec } from '../gen/world/places.js';
import { duelTick } from './duel.js';

const PI = 3.141592653589793, R4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], IN = { '-v': [0, 1], '+v': [0, -1], '-u': [1, 0], '+u': [-1, 0] };
const ID = '([A-Za-z0-9][A-Za-z0-9_-]*)';

// '?test=<id>' in the query, or '#test=<id>' or '#test-<id>' in the hash; husks=<n> in either. Returns { id, husks } or null.
export function parseTestDrop(search, hash) {
  const s = String(search || ''), h = String(hash || '');
  const m = new RegExp('[?&]test=' + ID).exec(s) || new RegExp('^#(?:.*&)?test[=-]' + ID).exec(h); if (!m) return null;
  const k = /[?&]husks=(\d+)/.exec(s) || /[#&]husks=(\d+)/.exec(h);
  return { id: m[1], husks: k ? Math.min(200, +k[1]) : 0 };
}

// Where a room's first gate stands in the world and which way is in. room: a room spec (gates: [{ side, u, v, w }], A, B); place: where the plan puts it { x, z, rot (quarter turns) }.
// The point is `inset` metres inside the gate. heading is the card's (travel = sin, cos); yaw is the camera's (heading + pi). A room with no gates is entered from its south side (-v).
export function dropPoint(room, place, inset = 4) {
  const B = (room && room.B) || 0, g = (room && room.gates && room.gates[0]) || { side: '-v', u: 0, v: -B }, n = IN[g.side] || IN['-v'];
  const [c, s] = R4[(place.rot || 0) & 3], u = g.u + n[0] * inset, v = g.v + n[1] * inset, dx = n[0] * c - n[1] * s, dz = n[0] * s + n[1] * c;
  const heading = atan2(dx, dz), y0 = heading + PI, yaw = y0 > PI ? y0 - 2 * PI : y0, r2 = q => Math.round(q * 100) / 100;
  return { x: r2(place.x + u * c - v * s), z: r2(place.z + u * s + v * c), heading, yaw, side: g.side || '-v' };
}

// window.__dsTestRoom: a room given as json takes the place of the room of the same id (same ops as src/data/parks), before any world is built. False when no room has that id.
export function useTestRoom(room) {
  const sp = room && room.id ? placeSpec(room.id) : null; if (!sp) return false;
  const keep = { map: sp.map, room: sp.room }; for (const k of Object.keys(sp)) delete sp[k]; Object.assign(sp, keep, room); if (sp.room === undefined) delete sp.room; return true;
}

export function testDropPoint(g) {
  const T = g.opts && g.opts.test, PK = g.map && g.map.world && g.map.world.parks, P = T && PK && PK.byId && PK.byId[T.id];
  return P ? Object.assign(dropPoint(placeSpec(T.id), P), { name: P.name || (placeSpec(T.id) || {}).name || T.id }) : null;
}

// Put the rider at the drop point, standing still, facing in. Returns the drop point, or null when the plan has no place of that id (the rider keeps the map's own start).
export function testDrop(g) {
  if (g.tdropMap !== g.map) { g.tdropMap = g.map; g.tdrop = testDropPoint(g); }
  const ck = g.pobj && g.pobj.check && g.pobj.check.map === g.map ? g.pobj.check : null, d = ck || g.tdrop, p = g.p; if (!d || !p) return null;       // a checkpoint touched in the park is where a reset comes back to (src/sim/parkmarks.js)
  streamTo(d.x, d.z, 49, 3); if (g.colliders && g.colliders.ensure) g.colliders.ensure(d.x - 130, d.z - 130, d.x + 130, d.z + 130);
  p.x = p.px = d.x; p.z = p.pz = d.z; p.y = p.py = heightAt(d.x, d.z); p.vx = p.vz = p.vy = 0; p.grounded = true; p.sliding = false; p.face = p.pface = d.heading; p.heldT = 0;
  p.ride = makeRide(); p.ride.heading = d.heading; g._sqForce = true; g.map.startYaw = d.yaw;
  return d;
}

// The run's tick in a test drop, in place of the stage clock: the first tick on a map drops the rider; husks come back round the rider when asked for.
export function testTick(g) {
  g.opts.offers = false; if (g.tdropMap !== g.map) testDrop(g);
  if (g.opts.test && (g.opts.test.id === 'test-park' || g.opts.test.id === 'test-objectives' || g.opts.test.sandbox) && g.field && !(g.arena && g.arena.on)) { const M = g.field.monsters; for (let i = 0; i < M.length; i++) M[i] = null; }       // the test park and a sandbox park (src/sim/parkload.js) are the ride alone: no summons (owner, 1 Dec); the bench arena keeps its summons
  if (g.opts.test && g.opts.test.mechanics) duelTick(g, 1 / 60);       // a duelist a park's altar or meeting spot woke waits to be met (src/sim/duel.js: off the run's map only such a duelist ticks)
  const n = (g.opts.test && g.opts.test.husks) | 0;
  for (let k = 0; k < 2 && enemyCount(g.en) < n; k++) { const a = g.rsp() * 6.283185307179586, d = 25 + g.rsp() * 35; spawnEnemy(g, 'husk', { x: g.p.x + sin(a) * d, z: g.p.z + cos(a) * d }); }
}
