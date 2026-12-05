// Roles in the sim (FUS-18, SUM-09, SUM-10): the summons on the field give the duelist a role's moment, and every moment is a hit of every element the creature carries.
// A Fusion carries the set of its parents' roles (src/data/roles.js) and all its elements, so each of its role moments hits with each of them.
//   Ward   a pip breaks (the pip is a Ward block: game.js hurtPlayer): enemies within r catch every element.   Ward also cuts the damage of an enemy hit of a carried element, and its status does not stick.
//   Answer a hit landed on the duelist: the enemies round the duelist take it back, one answer per enemy per second.
//   Hold   a hit landed: the same, from a body wrapped in its elements, so what hits it catches them.
//   Mend   a heal pulse every mendEvery seconds: heals a little (never more than healCap of max Life Points a second) and the wave hits the enemies it passes with every element.
import { FUSION as F } from '../data/fusion.js';
import { FUSIONS, MONSTERS } from '../data/cards.js';
import { ELEMENTS } from '../data/elements.js';
import { THEMES } from '../data/themes.js';
import { damageEnemy } from './combat.js';
import { buildFor, applyStatus, each, lvlOf } from './fusion.js';
import { healP, wardResistAdd, emberWardMul, x4Mend } from './items4.js';
import { bulwarkK, mendK, grudgeK, tf } from './tomes.js';

const bit = el => (ELEMENTS[el] ? ELEMENTS[el].bit : 0);
export const rolesOf = id => { const D = MONSTERS[id] || FUSIONS[id]; return (D && D.roles) || [(D && D.role) || 'Strike']; };
const RS = g => g.roleS || (g.roleS = { t: new Float32Array(g.en.max), mend: 0, winT: -1, winAmt: 0 });
// the creatures on the field that carry a role
const bearers = (g, role) => { const out = []; if (g.field) for (const m of g.field.monsters) if (m && rolesOf(m.id).includes(role)) out.push(m); return out; };
// the elements a role's creatures carry on the field, in the order they come (zone order, then each creature's fuse order), once each
export function roleElements(g, role) { const els = []; for (const m of bearers(g, role)) for (const e of buildFor(g, m.id).els) if (!els.includes(e)) els.push(e); return els; }

// Ward: 30% less damage from an enemy hit of an element a Ward creature carries (one cut an element, never stacking across two Wards), and that element's status does not stick
// an enemy's hit carries its map's element (the Open Desert: earth), only so a Ward's resistance applies; it puts no status on the duelist
export const mapElement = g => { const T = THEMES[(g.opts && g.opts.theme) || 'desert']; return (T && T.element) || null; };
export const wardResist = (g, el) => (el && roleElements(g, 'Ward').includes(el) ? Math.min(WARD_TOP, (F.role.ward + (g.v2 ? wardResistAdd(g) : 0)) * bulwarkK(g)) : 0);       // Ember Ward: 25% more; the Bulwark tome: the shield holds more
const WARD_TOP = 0.8;       // a Ward never cuts more than 80% of a hit
export const statusSticks = (g, el) => !(el && roleElements(g, 'Ward').includes(el));

// one role moment: for every creature that carries the role, a hit of each element it carries on the enemies within r of (x, z). Returns how many enemies were hit.
export function roleMoment(g, role, x, z, o) {
  const bs = bearers(g, role); if (!bs.length) return 0; const R = F.role, r = (o && o.r) || R.r, mul = (o && o.mul) || 1, RSt = RS(g), e = g.en;
  const targets = []; each(g, x, z, r, -1, j => { if (role === 'Answer' && RSt.t[j] > g.t) return; targets.push(j); });       // one answer per enemy per second
  const used = []; if (!targets.length && role !== 'Mend') return 0;
  const s0 = g.nameSrc('role-' + role.toLowerCase()), tk = role === 'Answer' ? grudgeK(g) : role === 'Ward' ? bulwarkK(g) : 1;       // Grudge: Answer creatures hit back harder; Bulwark: a Ward burns back harder
  for (const m of bs) { const B = buildFor(g, m.id), lvl = lvlOf(m), n = B.chain[0].q.dmg * B.mult * lvl * R.dmg * mul * tk;
    for (const el of B.els) { if (!used.includes(el)) used.push(el); for (const j of targets) { if (!e.alive[j]) continue; damageEnemy(g, j, n, { elem: bit(el), noChain: true }); if (e.alive[j]) applyStatus(g, j, el, B, lvl); else if (role === 'Answer') tf(g, 'tfAnswerKills'); } } }
  g.curSrc = s0;
  if (role === 'Answer') for (const j of targets) RSt.t[j] = g.t + R.answerEvery;
  g.emit('rolemoment', x, z, targets.length, { role, els: used });
  return targets.length;
}
// a hit landed on the duelist (game.js hurtPlayer): the Answer and Hold moments
export function onHitLanded(g) { if (!g.field || !g.p) return; roleMoment(g, 'Answer', g.p.x, g.p.z); roleMoment(g, 'Hold', g.p.x, g.p.z); }
// a Ward pip broke
export function onPipBreak(g) { if (g.field && g.p) roleMoment(g, 'Ward', g.p.x, g.p.z, g.v2 ? { mul: emberWardMul(g) } : undefined); }       // Ember Ward: twice over
// the heal a build may take now: at most healCap of max Life Points in any second
function healRoom(g, want) { const S = RS(g), cap = F.role.healCap * g.p.maxHp; if (g.t - S.winT >= 1) { S.winT = g.t; S.winAmt = 0; } const n = Math.max(0, Math.min(want, cap - S.winAmt)); S.winAmt += n; return n; }
// the Mend pulse, every mendEvery seconds while a Mend creature is on the field
export function roleTick(g, dt) {
  if (!g.field || !g.p || g.over) return; const S = RS(g); if (!bearers(g, 'Mend').length) { S.mend = 0; return; }
  const mk = mendK(g); S.mend += dt; if (S.mend < F.role.mendEvery / mk) return; S.mend = 0;       // the Mend tome: pulses come sooner and heal more
  const h = healRoom(g, F.role.mendHeal * g.p.maxHp * mk); if (h > 0 && g.p.hp < g.p.maxHp) { const got = healP(g, h, roleElements(g, 'Mend').includes('light')); if (got > 0) tf(g, 'tfMendHeal', got); g.emit('rolemend', g.p.x, g.p.z, h); }
  roleMoment(g, 'Mend', g.p.x, g.p.z, { r: F.role.mendR, mul: F.role.mendDmg }); if (g.v2) x4Mend(g);       // Field Dressing
}
