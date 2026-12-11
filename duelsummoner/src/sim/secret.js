// The desert's secret areas and their secret bosses (Bible BOSS-02, catalog "Places and difficulty", the codex's four secret bosses; 20.1 the story).
// Each secret area is a hidden spot inside one of the desert's built places, where the catalog says the area is: nothing marks it on the map, and only
// a faint ring of dust shows within a few metres of it. Riding onto it, when its one ask is met, wakes its secret boss beside it, in its own baked body.
//   Under the seal stones: the open fifth plot of The Four Graves (the five sealers kept a piece each; the desert has four of their graves) -> the Unsealed One
//   Buried bones: the bones of The Great Spine, dug for a bar (hold {use}) -> the Sleeping Ace (it lost one duel and lay down here)
//   Star gate: The Dealer's Gap, its wager won twice in one run (win, ride out, come back, win again; a loss between does not reset it) -> the Starless Dealer, on the second win (proposed rule, 1 Dec)
//   Mirage oasis: The Spire Oasis, at night -> the First Summon
// Simplest readings where the Bible is open: each wakes once a run, on any difficulty; each fights on the shared boss engine (sim/court-fight.js: bolt fans
// and marked rings, by its delivery), not yet its own codex rule; a win is recorded on the save (meta.secrets) and pays gold banked between runs, never an
// in-run reward. The desert's secret duelist hunt (DUEL-17) is not tied to these areas by the Bible and is not part of them.
import PLAN from '../data/plans/desert.js';
import { PARK_FILES } from '../data/parks/index.js';
import { heightAt } from './terrain.js';
import { cos, sin } from './dmath.js';
import { body, hover, attack, ringTick } from './court-fight.js';
import { addFx } from './combat.js';
import { gapTick, gapSpots } from './gap.js';

export const SECRET = { r: 3, wake: 60, show: 12, dig: 2, hpK: 1.2, size: 7, radius: 2, keep: 11, speed: 4.5, cd: 2.4, gold: 150, goldAgain: 25, gapWins: 2 };
export const SECRET_AREAS = [
  { id: 'unsealed', name: 'The Unsealed One', area: 'Under the seal stones', place: 'desert-secret-02', dir: [-0.62, 0.62], ask: 'enter', d: ['lob', 'mark'] },
  { id: 'sleeping-ace', name: 'The Sleeping Ace', area: 'Buried bones', place: 'desert-the-great-spine', dir: [0.55, -0.55], ask: 'dig', d: ['bolt', 'pulse'] },
  { id: 'starless-dealer', name: 'Starless Dealer', area: 'Star gate', place: 'desert-special-04', dir: [0.62, 0.62], ask: 'wintwice', d: ['mark', 'mark', 'lob'] },
  { id: 'first-summon', name: 'The First Summon', area: 'Mirage oasis', place: 'desert-vendor-12', dir: [-0.6, -0.6], ask: 'night', d: ['bolt', 'lob', 'mark'] }
];
const SPEC = {}; for (const s of PARK_FILES.desert || []) SPEC[s.id] = s;
const PLACE = {}; for (const q of PLAN.places) PLACE[q[0]] = q;
const PLAN_Y = 11;
// the squares' own marks (src/sim/squares.js): a secret area's spot as a point in a square, in place of the old place's corner (null: the old places)
let SQ_AT = null; export const setSecretSquares = m => { SQ_AT = m; };
// the hidden spot of an area: from the place's middle toward its corner, the first flat standable ground on the place's own level
export function secretSpot(A) {
  const pt = SQ_AT && SQ_AT[A.id];
  const q = pt ? [0, 0, pt.x, pt.z, 0, heightAt(pt.x, pt.z) - PLAN_Y] : PLACE[A.place], S = pt ? { A: 0, B: 0 } : SPEC[A.place]; if (!q || !S) return null;
  const lvl = q[5] + PLAN_Y, x0 = q[2] + A.dir[0] * S.A, z0 = q[3] + A.dir[1] * S.B;
  const flat = (x, z) => { const h = heightAt(x, z); if (h >= 38 || Math.abs(h - lvl) > 2.5) return null; for (const [a, b] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (Math.abs(heightAt(x + a, z + b) - h) > 0.3) return null; return h; };
  for (let r = 0; r <= 30; r += 1.5) for (let k = 0; k < (r ? 12 : 1); k++) { const x = x0 + cos(k * 0.5236) * r, z = z0 + sin(k * 0.5236) * r, h = flat(x, z); if (h !== null) return { x, y: h, z }; }
  return null;
}
const onDesert = g => !!(g.big && g.map && g.map.big && g.opts && g.opts.plan && (g.opts.theme || 'desert') === 'desert' && g.mode === 'run');
function askMet(g, A, s, dt) {
  if (A.ask === 'night') return g.stage >= 2;
  if (A.ask === 'dig') { const c = g._cmd; s.dig = c && (c.use || c.hold) ? (s.dig || 0) + dt : 0; g.stagePrompt = 'Hold {use}: dig'; return s.dig >= SECRET.dig; }
  return true;
}
export function secretTick(g, dt) {
  if (!onDesert(g) || (g.sky && g.sky.state !== 'mouth')) return;
  const T = g.secrets || (g.secrets = { at: {}, woke: {}, won: [] }), p = g.p;
  gapTick(g);
  for (const A of SECRET_AREAS) {
    if (T.woke[A.id]) continue;
    if (A.ask === 'wintwice') { if (g.gap && g.gap.wins >= SECRET.gapWins) wakeSecret(g, A, secretSpot(A) || gapSpots().prize); continue; }       // the Dealer comes on the second win, wherever the rider stands
    const pt = SQ_AT && SQ_AT[A.id], q = pt ? [0, 0, pt.x, pt.z] : PLACE[A.place]; if (!q) continue; const dx0 = p.x - q[2], dz0 = p.z - q[3]; if (dx0 * dx0 + dz0 * dz0 > 300 * 300) continue;
    let s = T.at[A.id]; if (s === undefined) s = T.at[A.id] = secretSpot(A); if (!s) continue;
    const dx = p.x - s.x, dz = p.z - s.z, d2 = dx * dx + dz * dz; if (d2 > SECRET.r * SECRET.r || Math.abs(p.y - s.y) > 3) { s.dig = 0; continue; }
    if (askMet(g, A, s, dt)) wakeSecret(g, A, s);
  }
}
export function wakeSecret(g, A, s) {
  const T = g.secrets || (g.secrets = { at: {}, woke: {}, won: [] }); T.woke[A.id] = true;
  const S = g.stageSpec, base = S && S.gate ? S.gate.hp * (S.mult || 1) * ((g.diff && g.diff.boss) || 1) : 2000, hp = Math.round(base * SECRET.hpK);
  const a = g.rsp() * 6.283185307, sp = body('secret', A.name, s.x + cos(a) * 8, s.z + sin(a) * 8, hp, SECRET.size, SECRET.radius);
  sp.role = 'secret'; sp.id = A.id; sp.look = 'b-ds-' + A.id; sp.secret = A.id; sp.del = A.d; sp.k2 = 0; sp.cd = 2;
  g.sp.push(sp); g.event('bosscard', A.name); g.event('banner', A.area + '. ' + A.name + ' wakes.'); g.emit('secretwake', s.x, s.z, 0, A.id);
  addFx(g, { type: 'ring', owner: 1, x: sp.x, y: sp.y, z: sp.z, r: 8, dur: 1, color: 0xe8c56a });
  return sp;
}
export function updateSecret(g, sp, dt) {
  ringTick(g, sp, dt); hover(g, sp, dt, SECRET.keep, SECRET.speed);
  sp.cd -= dt; if (sp.cd <= 0) { sp.cd = SECRET.cd * (sp.hp < sp.maxHp / 2 ? 0.8 : 1); attack(g, sp, sp.del[sp.k2++ % sp.del.length], 1); }
}
export function secretDeath(g, sp) {
  sp.alive = false; g.elitesKilled++; g.emit('elitefall', sp.x, sp.z); g.emit('gatedown', 9);
  const T = g.secrets || (g.secrets = { at: {}, woke: {}, won: [] }); T.won.push(sp.secret);
  const before = g.opts && g.opts.meta && g.opts.meta.secrets, again = !!(before && before.includes(sp.secret));
  g.secretGold = (g.secretGold || 0) + (again ? SECRET.goldAgain : SECRET.gold);       // banked at the run's end with the run's gold (game.starChips)
  g.event('banner', sp.name + ' falls. A secret kept: gold waits at the end of the run.');
}
