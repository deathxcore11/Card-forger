// The Level Builder's game marks that stand in a park and do something when ridden (they were accepted by the park format and did nothing): danger floors, chests, checkpoints and named gaps.
// Called from the park objectives' tick (src/sim/parkobj.js, live only with pobjLive); each park's lists are made once in setupPark (marksState). Deterministic: no random roll here.
//   danger floors  a floor tile painted quicksand, embers, tar or scarabs (a part with .danger: a style mat on a floor op, or a danger prop's tile). The Bible (level-builder-contents-1201 section 8):
//                  "ride onto one and the rider falls with its own animation and loses a little health (5% of full to start, to tune). They come back at the start of the ramp or line they
//                  came from, with a short grace ... Scarab nest: bites, and a swarm lifts." The game had no danger code of its own before (the tiles were looks only), so these are the Bible's numbers.
//   chests         { k: 'chest', size } opens once per visit by riding into it, once the park is cleared (a park with no objectives: open from the start); pays through openChest (src/sim/field.js)
//   checkpoints    riding within CHECK_R of one makes it the park's return point (g.pobj.check): a Test Drop reset (src/sim/testdrop.js) and a danger fall bring the rider back there
//   named gaps     the rider in the air crossing the a-b line of a gap mark scores the gap's name as a trick (src/sim/ride.js gapTrick), once per air
// Events (view and sound): parkchest (x, z, 1 super | 0 lesser, key)  checkpoint (x, z, 0, key)  parkgap (x, z, points, name)  dangerfall (x, z, hp lost, danger)  chestlocked (x, z, 0, key)
import { toLocal, toWorld, evalLocal, MODE_SIM } from '../gen/world/places.js';
import { dropAt } from './parkload.js';
import { gapTrick, knockOff } from './ride.js';
import { spawnEnemy } from './enemies.js';
import { X4 } from '../data/items4.js';
import { spendLp } from './items4.js';

export const DANGER = { hp: 0.05, grace: 1.2, back: 3, scarabs: 2, sample: 0.5 };       // hp: 5% of full LP (the Bible, "to tune"); back: the rider returns to where it was up to this many seconds before (the start of the line it came from); grace: seconds of i-frames after the fall ("a short grace"); scarabs: the swarm a nest lifts (a real run only)
export const CHEST_R = 2, CHECK_R = 3;       // a chest takes the rider within 2 m (the model is 1.6 m wide); a checkpoint within about 3 m (the editor's own wording)
const NAME = { quicksand: 'Quicksand', embers: 'Ember coals', 'ember-coals': 'Ember coals', lava: 'Ember coals', tar: 'Tar pit', 'scarab-nest': 'Scarab nest', scarabs: 'Scarab nest' };

// the nearest the rider's body core (its middle, 0.6 m either way) came to a point over one tick's move (a to b)
export function sweptNear(k, a, b) {
  let best = 1e9; for (let s = 0; s <= 4; s++) { const t = s / 4, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t, dy = k.y - y, ey = dy > 0.6 ? dy - 0.6 : dy < -0.6 ? dy + 0.6 : 0, d = Math.sqrt((k.x - x) * (k.x - x) + ey * ey + (k.z - z) * (k.z - z)); if (d < best) best = d; }
  return best;
}
const hazardCache = new WeakMap();
// a place's danger floors (parts), once per built place
export function hazardsOf(P) {
  if (!P || !Array.isArray(P.parts)) return [];
  let h = hazardCache.get(P.parts); if (!h) { h = P.parts.filter(p => p.danger); hazardCache.set(P.parts, h); } return h;
}
// the park's lists of chests, checkpoints and gaps, from its objectives record (PO) and the built place P
export function marksState(P, PO) {
  const floor = (u, v) => evalLocal(P, Math.max(-P.A, Math.min(P.A, u)), Math.max(-P.B, Math.min(P.B, v)), MODE_SIM).h;
  const chests = (PO.chests || []).map(c => { const w = toWorld(P, c.u, c.v), y = P.hc + (c.y !== null ? c.y : floor(c.u, c.v)); return { id: c.id, i: c.i, size: c.size, u: c.u, v: c.v, x: w[0], y, z: w[1], open: false, hint: false }; });
  const checks = (PO.checks || []).map(c => { const d = dropAt(P, c.u, c.v, c.face), y = P.hc + (c.y !== null ? c.y : floor(c.u, c.v)); return { id: c.id, i: c.i, u: c.u, v: c.v, x: d.x, y, z: d.z, heading: d.heading, yaw: d.yaw, face: c.face }; });
  const gaps = (PO.gaps || []).map(q => ({ i: q.i, name: q.name, a: q.a, b: q.b }));
  return { chests, checks, gaps };
}

// ---- danger floors ----
// the danger under the rider (its name), only when it stands on the ground on the tile
function dangerUnder(P, p) {
  if (!p.grounded) return null; const L = toLocal(P, p.x, p.z), u = L[0], v = L[1]; if (Math.abs(u) > P.A || Math.abs(v) > P.B) return null;
  const e = evalLocal(P, u, v, MODE_SIM), part = e.part; if (!part || !part.danger) return null;
  return Math.abs(p.y - (P.hc + e.h)) <= 0.6 ? part.danger : null;
}
export function dangerTick(g, S, PS, P, dt) {
  const p = g.p, d = dangerUnder(P, p), was = !!S.onDanger; S.onDanger = !!d;
  if (!d) {       // safe ground: a point to come back to, every half second, the last few seconds kept
    if (p.grounded) { S.safeT = (S.safeT || 0) + dt; if (S.safeT >= DANGER.sample || !S.safe.length) { S.safeT = 0; const h = p.ride && p.ride.on ? p.ride.heading : p.face; S.safe.push({ x: p.x, y: p.y, z: p.z, heading: h }); while (S.safe.length > Math.ceil(DANGER.back / DANGER.sample)) S.safe.shift(); } }
    return;
  }
  if (was) return;       // one fall each time the rider comes onto a tile
  const hp = p.maxHp * DANGER.hp, name = NAME[d] || d;
  const lost = g.hurtPlayer(hp, true, name) ? hp : 0;
  g.emit('dangerfall', p.x, p.z, lost, d);
  if (d === 'scarab-nest' || d === 'scarabs') { g.event('banner', 'The scarab nest bites.'); if (!g.opts.test) for (let k = 0; k < DANGER.scarabs; k++) spawnEnemy(g, 'scarab', { x: p.x + (k ? 1.5 : -1.5), z: p.z }); }
  else g.event('banner', name + '.');
  knockOff(g);       // the fall: the ride's own bail (its animation, the combo ends)
  const to = S.safe.length ? S.safe[0] : returnPoint(g, S);
  if (to) { teleport(g, S, to); p.iframeT = Math.max(p.iframeT || 0, DANGER.grace); g.grace = Math.max(g.grace || 0, DANGER.grace); }
  S.safe.length = 0; S.safeT = 0; S.onDanger = false;
}
function teleport(g, S, to) {
  const p = g.p; p.x = p.px = to.x; p.z = p.pz = to.z; if (to.y !== undefined) p.y = p.py = to.y; p.vx = p.vz = p.vy = 0; p.grounded = true;
  if (p.ride) { p.ride.speed = 0; if (to.heading !== undefined) p.ride.heading = to.heading; } if (to.heading !== undefined) p.face = p.pface = to.heading;
  S.px = p.x; S.py = p.y; S.pz = p.z;
}
// where a fall with nothing better brings the rider: the last checkpoint, else the drop point
function returnPoint(g, S) { const c = S.check && S.check.map === g.map ? S.check : null; return c || (g.tdrop ? { x: g.tdrop.x, z: g.tdrop.z, heading: g.tdrop.heading } : null); }

// ---- checkpoints ----
export function checkTick(g, S, PS, P, a, b) {
  for (const k of PS.checks) {
    if (sweptNear({ x: k.x, y: k.y + 1.2, z: k.z }, a, b) > CHECK_R) continue;
    if (S.check && S.check.id === k.id && S.check.key === PS.key && S.check.map === g.map) continue;
    S.check = { id: k.id, key: PS.key, map: g.map, x: k.x, z: k.z, heading: k.heading, yaw: k.yaw, side: 'start', name: PS.name };
    g.emit('checkpoint', k.x, k.z, 0, PS.key); g.event('banner', 'Checkpoint.'); }
}

// ---- chests ----
export function chestsOpen(PS) { return PS.tokens > 0 || PS.zones.length > 0 ? PS.cleared : true; }       // a park with objectives: when it is cleared; with none, from the start
export function chestTick(g, S, PS, P, a, b) {
  const open = chestsOpen(PS);
  for (const c of PS.chests) { if (c.open) continue;
    if (sweptNear({ x: c.x, y: c.y + 0.6, z: c.z }, a, b) > CHEST_R) { c.hint = false; continue; }
    if (!open && g.v2 && g.v2['blood-purse']) {       // Blood Purse: a sealed chest opens early for 15% of full LP, paid as you ride into it
      const lp = Math.ceil(g.p.maxHp * X4.purse); if (g.p.hp > lp) { g.p.hp -= lp; g.bloodPaid = (g.bloodPaid || 0) + lp; spendLp(g, lp); g.emit('bloodpurse', c.x, c.z, lp, PS.key); g.event('banner', 'Blood Purse: ' + lp + ' LP opens the chest.'); c.open = true; S.queue.push({ type: 'chest', size: c.size }); g.emit('parkchest', c.x, c.z, c.size === 'super' ? 1 : 0, PS.key); continue; }
      if (!c.hint) { c.hint = true; g.event('banner', 'Blood Purse: this chest takes ' + lp + ' LP. You have too little.'); } continue; }
    if (!open) { if (!c.hint) { c.hint = true; g.emit('chestlocked', c.x, c.z, 0, PS.key); g.event('banner', 'The chest is sealed until this area\'s objectives are done.'); } continue; }
    c.open = true; S.queue.push({ type: 'chest', size: c.size });
    g.emit('parkchest', c.x, c.z, c.size === 'super' ? 1 : 0, PS.key); }
}

// ---- named gaps ----
// the rider in the air crossing the a-b line within its span: a gap, once per air
export function gapTick(g, S, PS, P, r) {
  const p = g.p; if (!PS.gaps.length) return;
  if (p.grounded || !r) { S.gapDone = null; return; }
  if (!S.wasAir) return;       // an air's first tick has no earlier air point
  const a = toLocal(P, S.px, S.pz), b = toLocal(P, p.x, p.z), done = S.gapDone || (S.gapDone = {});
  for (const G of PS.gaps) { if (done[G.i]) continue;
    const du = G.b[0] - G.a[0], dv = G.b[1] - G.a[1], D2 = du * du + dv * dv; if (D2 < 1e-6) continue;
    const sa = (a[0] - G.a[0]) * dv - (a[1] - G.a[1]) * du, sb = (b[0] - G.a[0]) * dv - (b[1] - G.a[1]) * du;       // which side of the line, before and after
    if (!((sa < 0 && sb >= 0) || (sa > 0 && sb <= 0))) continue;
    const f = sa / (sa - sb), cu = a[0] + (b[0] - a[0]) * f, cv = a[1] + (b[1] - a[1]) * f, t = ((cu - G.a[0]) * du + (cv - G.a[1]) * dv) / D2;
    if (t < 0 || t > 1) continue;
    done[G.i] = true; const pts = gapTrick(g, r, G.name); g.emit('parkgap', p.x, p.z, pts, G.name); }
}
