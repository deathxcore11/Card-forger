// A park's objective zones and pickups, read 1 to 1 from its marks (DECIDED 2 Dec: park-design/park-objectives-pickups-1202.md). Pure: no page, no game.
//   parkObjectives(rec, warn)   { zones, pickups, secs } from rec.marks; warn(code, text, extra) hears every fault (all are warnings: a bad mark is left out, the park still rides)
//   objectiveFit(PO, P, warn)   with the park built: a zone whose goal has nothing to ride inside it (no rails for a lap, no bowl to pump) is said
//   pickupLocalY(pk, P)         a pickup's middle, metres over the park's ground: y over the top of its rel piece (that piece's own y plus its height; a piece stacked on a deck has
//                               y = the deck's top) or over the park's floor (rel null)
// The marks:
//   { k: 'objective', u, v, r, sign, goal: { kind, n, gap? }, id, reset? }   r in metres, 0 the whole park; sign boon | pick3 | press | wager | echo | draw;
//       goal kind laps | grind | pump | airs | gap | score | hold | survive (gap: the name or id of a gap mark; none: the gap mark nearest the zone); reset: false keeps progress on leaving
//   { k: 'pickup', u, v, y, item, rel, line?, id, face? }   item coin | token | hoop | shard | hourglass | keepsake; rel the editor piece id it sits over (null: over the ground);
//       line the ride line it was snapped to (cruise | fast | vert); face (degrees) a hoop's facing (none: square to the ride line through it)
//   { k: 'chest', u, v, y?, size: 'super' | 'lesser' } (also 'chest-super', 'chest-lesser'), { k: 'checkpoint', u, v, face? }, { k: 'gap', name, a: [u, v, y], b: [u, v, y] }: read as PO.chests, PO.checks, PO.gaps
//   { k: 'elite' | 'boss', u, v, who, r, leash, chest, unlock }, { k: 'enemyzone', u, v, r, wave }, { k: 'camp', u, v }, { k: 'duelmeet', u, v }: read as PO.foes, PO.ezones, PO.camps, PO.meets (src/sim/parkfoes.js)
//   { k: 'boon', u, v, r, goal: { t, n, gap? } }   the map maker's old Boon zone: read as an objective of sign boon (t lap or line: laps, air: airs, score, grind, gap, survive)
// A record's secs (seconds, optional) makes it a timed park: its clock runs from the way in, an Hourglass adds to it, and at zero the visit's progress starts again.
import { SIGNS, GOALS, PICKUPS, LINES, PARKOBJ } from '../data/parkobj.js';
import { PART_T, evalLocal, lastEval, MODE_SIM } from '../gen/world/places.js';

const isNum = v => typeof v === 'number' && Number.isFinite(v), r2 = v => Math.round(v * 100) / 100;
const LEGACY = { lap: 'laps', line: 'laps', laps: 'laps', air: 'airs', airs: 'airs', score: 'score', grind: 'grind', gap: 'gap', survive: 'survive', pump: 'pump', hold: 'hold' };
export const OBJ_CODES = ['objective-sign', 'objective-goal', 'objective-twice', 'objective-beacons', 'objective-gap', 'objective-fit', 'objective-r', 'pickup-item', 'pickup-line', 'pickup-rel', 'pickup-gold', 'pickup-shards', 'pickup-hourglass', 'park-secs', 'altar-twice', 'letter-ch', 'letter-altar', 'altar-letters', 'foe-leash', 'foe-chest', 'enemyzone-wave', 'enemyzone-r'];

export function parkObjectives(rec, warn) {
  const W = warn || (() => {}), marks = Array.isArray(rec && rec.marks) ? rec.marks : [], zones = [], pickups = [], chests = [], checks = [], foes = [], ezones = [], camps = [], meets = [], seen = {}; let altar = null;
  const EP = rec && rec.editor && Array.isArray(rec.editor.pieces) ? rec.editor.pieces.filter(q => q && q.id !== undefined && q.id !== null) : null, pieces = EP ? new Map(EP.map(q => [String(q.id), q])) : null;
  const gaps = marks.map((m, i) => (m && m.k === 'gap' && Array.isArray(m.a) && Array.isArray(m.b) ? { i, id: m.id, name: m.name, a: m.a, b: m.b } : null)).filter(Boolean);
  marks.forEach((m, i) => {
    if (!m || typeof m !== 'object' || !isNum(m.u) || !isNum(m.v)) return;
    const at = { mark: i, at: [m.u, m.v] };
    if (m.k === 'objective' || m.k === 'boon') {
      const legacy = m.k === 'boon', sign = legacy ? 'boon' : m.sign, G = m.goal && typeof m.goal === 'object' ? m.goal : {}, kind = legacy ? LEGACY[G.t || G.kind] : G.kind;
      if (!SIGNS[sign]) { W('objective-sign', 'mark ' + i + ' objective: unknown sign "' + sign + '" (boon, pick3, press, wager, echo or draw): left out', at); return; }
      if (!GOALS[kind]) { W('objective-goal', 'mark ' + i + ' ' + sign + ': unknown goal "' + (legacy ? G.t : G.kind) + '" (laps, grind, pump, airs, gap, score, hold or survive): left out', at); return; }
      if (seen[sign]) { W('objective-twice', 'mark ' + i + ': a second ' + SIGNS[sign].name + ' zone (one of each sign per park; mark ' + seen[sign] + ' has it): left out', at); return; }
      if (zones.length >= PARKOBJ.maxBeacons) { W('objective-beacons', 'mark ' + i + ' ' + sign + ': over ' + PARKOBJ.maxBeacons + ' objectives in one park (at most ' + PARKOBJ.maxBeacons + ' beacons): left out', at); return; }
      let r = isNum(m.r) ? m.r : 0; if (r < 0) { W('objective-r', 'mark ' + i + ' ' + sign + ': r ' + r + ' under 0, read as the whole park', at); r = 0; } else if (r > 0 && r < 2) { W('objective-r', 'mark ' + i + ' ' + sign + ': r ' + r + ' m under the 2 m smallest, read as 2', at); r = 2; }
      let n = isNum(G.n) && G.n > 0 ? G.n : GOALS[kind].n; if (G.n !== undefined && !(isNum(G.n) && G.n > 0)) W('objective-goal', 'mark ' + i + ' ' + sign + ': goal n ' + JSON.stringify(G.n) + ' is not a positive number, read as ' + n, at);
      const goal = { kind, n };
      if (kind === 'gap') { const want = G.gap, gp = want !== undefined && want !== null ? gaps.find(q => q.id === want || q.name === want) : nearestGap(gaps, m.u, m.v, r);
        if (!gp) { W('objective-gap', 'mark ' + i + ' ' + sign + ': ' + (want ? 'no gap mark named "' + want + '"' : 'no gap mark in the park') + ' for its gap goal: left out', at); return; }
        goal.n = 1; goal.gap = { a: gp.a.slice(0, 3), b: gp.b.slice(0, 3), name: gp.name || 'the gap' }; }
      seen[sign] = String(i);
      zones.push({ id: typeof m.id === 'string' || isNum(m.id) ? String(m.id) : 'z' + i, i, u: m.u, v: m.v, r, sign, goal, reset: m.reset !== false, legacy });
      return;
    }
    if (m.k === 'chest' || m.k === 'chest-super' || m.k === 'chest-lesser') { chests.push({ i, id: typeof m.id === 'string' || isNum(m.id) ? String(m.id) : 'c' + i, u: m.u, v: m.v, y: isNum(m.y) ? m.y : null, size: m.k === 'chest-lesser' || (m.k === 'chest' && m.size === 'lesser') ? 'lesser' : 'super' }); return; }
    if (m.k === 'checkpoint') { checks.push({ i, id: typeof m.id === 'string' || isNum(m.id) ? String(m.id) : 'k' + i, u: m.u, v: m.v, y: isNum(m.y) ? m.y : null, face: isNum(m.face) ? m.face : 90 }); return; }       // (face in degrees counter-clockwise from +u; a start mark's own default, 90)
    if (m.k === 'altar') { if (!altar) altar = { i, u: m.u, v: m.v, y: isNum(m.y) ? m.y : null, who: typeof m.who === 'string' ? m.who : null, face: isNum(m.face) ? m.face : 0 }; else W('altar-twice', 'mark ' + i + ': a second altar (one per park): left out', at); return; }
    if (m.k === 'letter') { const ch = String(m.ch || '').toLowerCase(); if (!/^[a-z]$/.test(ch)) { W('letter-ch', 'mark ' + i + ' letter: no letter ch: left out', at); return; }
      pickups.push({ id: typeof m.id === 'string' || isNum(m.id) ? String(m.id) : 'l' + i, i, u: m.u, v: m.v, y: isNum(m.y) ? m.y : 1.2, item: 'letter', ch, rel: null, line: null, face: isNum(m.face) ? m.face : null, relY: null, relH: null, order: isNum(m.i) ? m.i : pickups.length }); return; }
    if (m.k === 'elite' || m.k === 'boss') {       // an elite spot or a guardian spot: it waits at the mark (src/sim/parkfoes.js); r is its aggro ring, leash the ring it follows to
      const boss = m.k === 'boss'; let r = isNum(m.r) && m.r > 0 ? m.r : boss ? 20 : 14, leash = isNum(m.leash) && m.leash > 0 ? m.leash : boss ? 32 : 24;
      if (leash < r) { W('foe-leash', 'mark ' + i + ' ' + m.k + ': leash ' + leash + ' m is inside its aggro ring ' + r + ' m, read as ' + r, at); leash = r; }
      let chest = boss ? 'super' : 'lesser'; if (m.chest !== undefined && m.chest !== null && m.chest !== chest) W('foe-chest', 'mark ' + i + ' ' + m.k + ': chest "' + m.chest + '" is read as ' + chest + ' (an elite drops a lesser chest, a guardian a super one)', at);
      foes.push({ i, id: typeof m.id === 'string' || isNum(m.id) ? String(m.id) : 'f' + i, kind: m.k, u: m.u, v: m.v, y: isNum(m.y) ? m.y : null, who: typeof m.who === 'string' && m.who ? m.who : null, r, leash, chest, unlock: typeof m.unlock === 'string' && m.unlock ? m.unlock : null }); return; }
    if (m.k === 'enemyzone') { let r = isNum(m.r) && m.r > 0 ? m.r : 24; if (m.r !== undefined && !(isNum(m.r) && m.r > 0)) W('enemyzone-r', 'mark ' + i + ' enemyzone: r ' + JSON.stringify(m.r) + ' is not a positive number, read as 24', at);
      let wave = m.wave === undefined || m.wave === null ? 'husks' : m.wave; if (!['husks', 'scarabs', 'mixed', 'none'].includes(wave)) { W('enemyzone-wave', 'mark ' + i + ' enemyzone: wave "' + wave + '" (husks, scarabs, mixed or none): read as husks', at); wave = 'husks'; }
      ezones.push({ i, u: m.u, v: m.v, r, wave }); return; }
    if (m.k === 'camp') { camps.push({ i, id: typeof m.id === 'string' || isNum(m.id) ? String(m.id) : 'camp' + i, u: m.u, v: m.v, y: isNum(m.y) ? m.y : null }); return; }
    if (m.k === 'duelmeet') { meets.push({ i, u: m.u, v: m.v, face: isNum(m.face) ? m.face : 0 }); return; }
    if (m.k === 'pickup') {
      if (!PICKUPS[m.item]) { W('pickup-item', 'mark ' + i + ' pickup: unknown item "' + m.item + '" (coin, token, hoop, shard, hourglass or keepsake): left out', at); return; }
      let line = m.line; if (line !== undefined && line !== null && !LINES.includes(line)) { W('pickup-line', 'mark ' + i + ' ' + m.item + ': unknown line "' + line + '" (cruise, fast or vert), not used', at); line = null; }
      const rel = m.rel === undefined || m.rel === null || m.rel === '' ? null : String(m.rel);
      if (rel && pieces && !pieces.has(rel)) W('pickup-rel', 'mark ' + i + ' ' + m.item + ': rel "' + rel + '" names no piece of the park: its height is read over whatever is under it', at);
      const pc = rel && pieces ? pieces.get(rel) : null, relY = pc && isNum(pc.y) ? pc.y : null, relH = pc && pc.p && isNum(pc.p.H) ? pc.p.H : null;       // the piece's own y (the top it is stacked on) and its height
      pickups.push({ id: typeof m.id === 'string' || isNum(m.id) ? String(m.id) : 'p' + i, i, u: m.u, v: m.v, y: isNum(m.y) ? m.y : 1.2, item: m.item, rel, line: line || null, face: isNum(m.face) ? m.face : null, relY, relH });
    }
  });
  const count = k => pickups.filter(q => q.item === k).length, at0 = { mark: -1 };
  if (count('coin') > PARKOBJ.goldPark) W('pickup-gold', count('coin') + ' gold coins in one park: over ' + PARKOBJ.goldPark + ', the places share of the first act\'s pot (the rest pays nothing once the pot is out)', at0);
  if (count('shard') && count('shard') !== PARKOBJ.shards) W('pickup-shards', count('shard') + ' card shards: a park holds ' + PARKOBJ.shards + ' (the third makes its summon buyable)', at0);
  let secs = null; if (rec && rec.secs !== undefined && rec.secs !== null) { if (isNum(rec.secs) && rec.secs > 0) secs = rec.secs; else W('park-secs', 'secs ' + JSON.stringify(rec.secs) + ' is not a positive number of seconds: the park is not timed', at0); }
  if (count('hourglass') && !secs) W('pickup-hourglass', 'an Hourglass in a park with no secs: it adds time only to a timed park', at0);
  const letters = pickups.filter(q => q.item === 'letter');
  if (letters.length && !altar) W('letter-altar', letters.length + ' SUMMON letters and no altar: the word wakes nobody', at0);
  if (altar && !letters.length) W('altar-letters', 'an altar and no SUMMON letters: its duelist never wakes', at0);
  return { zones, pickups, secs, altar, chests, checks, foes, ezones, camps, meets, gaps: gaps.filter(q => q.a.length >= 2 && q.b.length >= 2 && q.a.slice(0, 2).concat(q.b.slice(0, 2)).every(isNum)).map(q => ({ i: q.i, name: typeof q.name === 'string' && q.name ? q.name : 'Gap', a: q.a.slice(0, 3), b: q.b.slice(0, 3) })) };
}
function nearestGap(gaps, u, v, r) {
  let best = null, bd = 1e9; for (const q of gaps) { const mu = (q.a[0] + q.b[0]) / 2, mv = (q.a[1] + q.b[1]) / 2, d = Math.sqrt((mu - u) * (mu - u) + (mv - v) * (mv - v)); if ((r <= 0 || d <= r) && d < bd) { bd = d; best = q; } } return best;
}
export const insideZone = (Z, P, u, v) => (Z.r > 0 ? (u - Z.u) * (u - Z.u) + (v - Z.v) * (v - Z.v) <= Z.r * Z.r : Math.abs(u) <= P.A && Math.abs(v) <= P.B);
// what a zone holds to ride: rails (any grind line but a bowl's coping), a bowl (a pool part), a pipe (a lip: a quarter, a pool, a channel, a swept quarter), a gap mark
export function zoneHolds(Z, P) {
  const out = { rail: false, bowl: false, pipe: false, gap: Z.goal.kind === 'gap' };
  for (const R of P.rails || []) if (R.type !== 'coping' && insideZone(Z, P, (R.a[0] + R.b[0]) / 2, (R.a[2] + R.b[2]) / 2)) { out.rail = true; break; }
  for (const p of P.parts || []) { const cu = (p.u0 + p.u1) / 2, cv = (p.v0 + p.v1) / 2;
    if (p.t === PART_T.pool && (insideZone(Z, P, cu, cv) || (p.C || []).some(C => insideZone(Z, P, C[0], C[1])))) { out.bowl = true; out.pipe = true; }
    else if ((p.t === PART_T.quarter || p.t === PART_T.chan || (p.t === PART_T.sweep && p.sw.pro === 'quarter')) && overlaps(Z, P, p)) { out.pipe = true; if (p.t === PART_T.sweep && p.sw.closed) out.bowl = true; } }
  if (!out.rail) for (const R of P.rails || []) if (R.type === 'coping' && insideZone(Z, P, (R.a[0] + R.b[0]) / 2, (R.a[2] + R.b[2]) / 2)) { out.coping = true; break; }
  return out;
}
const overlaps = (Z, P, p) => { if (Z.r <= 0) return true; const cu = Math.max(p.u0, Math.min(p.u1, Z.u)), cv = Math.max(p.v0, Math.min(p.v1, Z.v)); return (cu - Z.u) * (cu - Z.u) + (cv - Z.v) * (cv - Z.v) <= Z.r * Z.r; };
export function objectiveFit(PO, P, warn) {
  for (const Z of PO.zones) { const H = zoneHolds(Z, P), need = GOALS[Z.goal.kind].needs;
    const miss = need.filter(k => !(H[k] || (k === 'rail' && H.coping))); if (miss.length) warn('objective-fit', 'mark ' + Z.i + ' ' + Z.sign + ': goal ' + Z.goal.kind + ' asks for ' + miss.join(', ') + ' inside its ring and there is none', { mark: Z.i, at: [Z.u, Z.v] }); }
}
// the floor of the park under a point (the terrain brush's ground, else 0), and the top of the piece under a point (the highest ground or rail within 1.5 m: a sweep's invisible wall is not a top)
function floorAt(P, u, v) {
  for (const p of P.parts || []) if (p.t === PART_T.ground && u >= p.u0 && u <= p.u1 && v >= p.v0 && v <= p.v1) { const fu = (u - p.gu) / p.step, fv = (v - p.gv) / p.step, i = Math.max(0, Math.min(p.nu - 2, Math.floor(fu))), j = Math.max(0, Math.min(p.nv - 2, Math.floor(fv))), a = fu - i, b = fv - j, h = (ii, jj) => p.h[jj * p.nu + ii] || 0;
    return p.y + h(i, j) * (1 - a) * (1 - b) + h(i + 1, j) * a * (1 - b) + h(i, j + 1) * (1 - a) * b + h(i + 1, j + 1) * a * b; }
  return 0;
}
function topAt(P, u, v) {
  let top = -1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const uu = Math.max(-P.A, Math.min(P.A, u + i * 1.5)), vv = Math.max(-P.B, Math.min(P.B, v + j * 1.5)), h = evalLocal(P, uu, vv, MODE_SIM).h; if (!lastEval().fence && h > top) top = h; }
  for (const R of P.rails || []) { const du = R.b[0] - R.a[0], dv = R.b[2] - R.a[2], L2 = du * du + dv * dv; let t = L2 > 1e-9 ? ((u - R.a[0]) * du + (v - R.a[2]) * dv) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = R.a[0] + du * t - u, z = R.a[2] + dv * t - v; if (x * x + z * z <= 2.25) { const y = R.a[1] + (R.b[1] - R.a[1]) * t; if (y > top) top = y; } }
  return top > -1e9 ? top : 0;
}
// rel names an editor piece: its top is the piece's own y (the top it is stacked on, 0 on the sand) plus its height H (the level builder's record: editor.pieces[].y, .p.H);
// a piece with no H (a pipe, a bowl) or a record with no editor pieces: the highest ground or rail within 1.5 m, never under the piece's own y
export function pickupLocalY(pk, P) {
  if (!pk.rel) return r2(pk.y + floorAt(P, pk.u, pk.v));
  if (isNum(pk.relY) && isNum(pk.relH)) return r2(pk.y + pk.relY + pk.relH);
  const t = topAt(P, pk.u, pk.v); return r2(pk.y + (isNum(pk.relY) ? Math.max(pk.relY, t) : t));
}
