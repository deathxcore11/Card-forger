// The picked Challenge of a run (UNLOCK-17; src/data/challenges.js). g.challenge = { id, done, failed, v }. Checked every tick; the run's result carries { id, done }.
import { challengeOf } from '../data/challenges.js';
import { flowOf } from './ride.js';
export function challengeInit(g) {
  const id = g.opts && g.opts.challenge; if (!id) return;
  const def = challengeOf((g.opts && g.opts.map) || 'ruins', id); if (def) g.challenge = { id, kind: def.kind, def, done: false, failed: false, v: 0 };
}
const finish = (g, C) => { if (C.done || C.failed) return; C.done = true; g.event('banner', 'Challenge done: ' + C.def.name + '.'); g.emit('challengeDone', g.p.x, g.p.z, 0); };
export function challengeTick(g, dt) {
  if (g.challenge === undefined) { g.challenge = null; challengeInit(g); }
  const C = g.challenge; if (!C || C.done || C.failed) return;
  if (C.kind === 'flow') { C.v = flowOf(g).step >= 2 ? C.v + dt : 0; if (C.v >= C.def.sec) finish(g, C); }       // a fall to the first step starts the five minutes again
  else if (C.kind === 'kills') { if (g.stage > 0) { if (g.kills < C.def.n) C.failed = true; } else if (g.kills >= C.def.n) finish(g, C); }
  else if (C.kind === 'nohit') { if (g.hitsTaken > 0) C.failed = true; }
}
export const challengeResult = g => { const C = g.challenge; if (!C) return null; return { id: C.id, done: C.kind === 'nohit' ? !!(g.won && g.hitsTaken === 0) : !!C.done }; };       // no hit: done when the run is won and nothing landed
