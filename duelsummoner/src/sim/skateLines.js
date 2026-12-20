// The Open Desert's illuminated lines. The course is taken from the riding
// path stored in each place. The world, collision and the authored paths
// stay untouched. No extra RNG calls, loot tables or permanent flags.
import { toWorld } from '../gen/world/places.js';
import { length2 } from './dmath.js';
import { gapTrick, rideBank } from './ride.js';

// A square can replace a room. Fields 3 and 4 name a fallback on the
// surrounding plan, never a secret. Prefer the original course if intact.
const COURSES = [
  [['desert-vendor-04', 'Down out of the wind'], ['desert-chest-11', 'Through the cards'], ['desert-the-stepped-arena', 'Down the tiers']],
  [['desert-special-08', 'Gallery to gallery'], ['desert-vendor-13', 'Along the span'], ['desert-rival-10', 'Fallen lintels', 'desert-vendor-03', 'From the fire']],
  [['desert-the-long-wall', 'Ledge row', 'desert-chest-08', 'Over the spina'], ['desert-rival-18', 'The swept watch'], ['desert-the-arbiters-seat', 'The appeal', 'desert-chest-05', 'Into the pit']]
];
const WIDTH = 4.1, COUNT = 5;

function course(P, name, colour) {
  if (!P || !P.lines) return null;
  const line = P.lines.find(l => l.name === name);
  if (!line || !line.pts || line.pts.length < COUNT) return null;
  const marks = [], pts = line.pts;
  for (let k = 0; k < COUNT; k++) {
    const i = Math.round(k * (pts.length-1)/(COUNT-1));
    const a = pts[i], b = pts[i+1] || pts[i-1], w = toWorld(P,a[0],a[2]), f = toWorld(P,b[0],b[2]);
    const l = length2(f[0]-w[0],f[1]-w[1]);
    if (l < .001) return null;
    const s = k === COUNT-1 ? -1/l : 1/l;
    const prev = marks[k-1];
    marks.push({ x:w[0], y:P.hc+a[1], z:w[1], dx:(f[0]-w[0])*s, dz:(f[1]-w[1])*s,
      grace:prev ? Math.max(4,1+length2(w[0]-prev.x,w[1]-prev.z)/7) : 0 });
  }
  return { name, park:P.name, id:P.id, colour, marks, done:false };
}

export function layLines(g) {
  g.lines78 = null;
  if (!g.big || g.mode !== 'run' || g.opts.map !== 'ruins' || g.opts.theme !== 'desert' ||
      g.opts.test || g.opts.gym || !g.opts.plan || g.opts.practice78 === 4) return;
  const W = g.map && g.map.world, ids = W && W.parks && W.parks.fixed && W.parks.byId;
  const plan = COURSES[g.stage];
  if (!ids || !plan) return;
  const routes = [];
  for (let k = 0; k < plan.length; k++) {
    const pair = plan[k], L = course(ids[pair[0]],pair[1],k) ||
      (pair.length > 2 ? course(ids[pair[2]],pair[3],k) : null);
    if (L) routes.push(L);
  }
  if (routes.length) g.lines78 = { routes, active:-1, n:0, until:0, earned:0,
    bank:0, last:-1, wave:0, result:'', show:0, x:g.p.x, y:g.p.y, z:g.p.z };
}

// Swept in the riding plane so a fast card can hit a gate between steps.
// A high ollie counts. Travelling underneath the span or teleporting doesn't.
function touched(q, y, x, z, dx, dy, dz, dd) {
  const t = Math.max(0,Math.min(1,((q.x-x)*dx+(q.z-z)*dz)/dd));
  const u = x+t*dx-q.x, v = z+t*dz-q.z, h = y + t*dy - q.y;
  return h >= -1.9 && h <= 10 && u*u+v*v <= WIDTH*WIDTH;
}

function finish(g, s, won) {
  const L = s.routes[s.active];
  if (won) {
    L.done = true;
    s.earned++;
    g.emit('parkgap',g.p.x,g.p.z,Math.round(g.rflow.banked-s.bank),L.name);
  }
  s.result = won ? 'banked' : 'miss';
  s.show = g.t + (won ? 2.6 : 1.6);
  s.last = s.active;
  s.active = -1;
  s.n = 0;
}

export function lineTick(g) {
  const s = g.lines78;
  if (!s) return;
  if (g.sky || g.over || g.won) { g.lines78 = null; return; }
  const p = g.p, r = p.ride, x = s.x, y = s.y, z = s.z;
  const dx = p.x-x, dy = p.y-y, dz = p.z-z, dd = dx*dx+dz*dz;
  s.x = p.x; s.y = p.y; s.z = p.z;
  if (s.active >= 0 && s.n === COUNT) {
    if (g.rflow && g.rflow.banked > s.bank) finish(g,s,true);
    else if (!r || !r.on || r.bailT > 0 || !r.combo.names[s.routes[s.active].name]) finish(g,s,false);
    return;
  }
  if (!r || !r.on || r.bailT > 0 || dd > 64 || Math.abs(dy)>8 || g.t > s.until && s.active >= 0) {
    if (s.active >= 0) finish(g,s,false);
    return;
  }
  if (dd < .0004 || s.earned === s.routes.length) return;
  if (s.active < 0) {
    if (dd < .005) return;
    for (let i = 0; i < s.routes.length; i++) {
      const L = s.routes[i], q = L.marks[0];
      if (L.done || Math.abs(q.x-p.x)>13 || Math.abs(q.z-p.z)>13) continue;
      if (touched(q,y,x,z,dx,dy,dz,dd)) { s.active = i; s.show = 0; break; }
    }
    if (s.active < 0) return;
  }
  const L = s.routes[s.active], q = L.marks[s.n];
  if (!touched(q,y,x,z,dx,dy,dz,dd)) return;
  s.n++;
  s.wave = g.t;
  if (s.n < COUNT) {
    s.until = g.t + L.marks[s.n].grace;
    g.emit('checkpoint',q.x,q.z,s.n,L.name);
    return;
  }
  // One named gap at most per line per act. A combo in progress must be
  // landed as usual. A bail discards the trick and reopens the course.
  s.bank = (g.rflow && g.rflow.banked) || 0;
  gapTrick(g,r,L.name);
  if (p.grounded && !r.grind && !r.manual && !(r.revertHold>0) && !r.grindOwed) {
    rideBank(g);
    if (g.rflow && g.rflow.banked > s.bank) finish(g,s,true);
  }
}
