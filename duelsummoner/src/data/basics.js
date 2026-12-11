// The whole roster as playable summons: every basic of the roster (src/data/roster.js, 320) becomes a monster card beside the four the game began with.
// Its attack is its own row of the attack table (src/data/attacks.gen.js), fired by the layered attack engine as a one-layer build (src/sim/fusion.js);
// its three forms are its three baked bodies (assets/models/maps/<id>1..3, or the older block bodies of the first eighteen).
// A game takes them into its offers only when it is made with { roster: true } (the app does; the older tests keep the four-card pool).
import { MONSTERS, FUSIONS } from './cards.js';
import { BASICS, ALIAS } from './roster.js';
import { ATTACK_ROWS } from './attacks.gen.js';
import { ANSWERS } from './answers.js';
import { moveKit, sigActive } from './moves.js';

// the trick each roster summon answers, by its job (the four hand-made cards keep their own)
const JOB_ANSWER = {
  Melee: { on: 'land', cd: 1.2, gen: 'burst', text: 'A clean landing: it strikes where you land.' },
  Area: { on: 'air', cd: 2, gen: 'storm', text: 'Big air: a wide burst of its element where you land.' },
  Ranged: { on: 'flip', cd: 0.8, gen: 'haste', text: 'Each flip: it attacks again at once.' },
  Trick: { on: 'spin', cd: 1.2, gen: 'mark', text: 'A landed spin of 360 or more marks the 3 nearest enemies.' },
  Guard: { on: 'grab', cd: 2, gen: 'mend', text: 'Each grab mends you a little.' },
  Support: { on: 'manual', cd: 0.9, gen: 'drill', text: 'Each second of a manual: your monsters strike again sooner.' }
};

const LEGACY_KIND = { bolt: 'line', beam: 'line', dash: 'line', cone: 'line', lob: 'lob', drop: 'lob', plant: 'lob', pulse: 'lob', mark: 'mark', seeker: 'homing', bite: 'homing' };
const TYPE = { insect: 'Insect', beast: 'Beast', bird: 'Winged Beast', fish: 'Fish', reptile: 'Reptile', plant: 'Plant', spirit: 'Spirit', construct: 'Construct', dragon: 'Dragon' };
const SCALE = [0.7, 0.85, 1], FROM = [1, 5, 8];       // a base summon evolves at level 5 and again at level 8; level 10 is its cap (owner, 28 Nov)
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const taken = new Set(Object.keys(MONSTERS).concat(Object.keys(ALIAS || {}), Object.values(ALIAS || {})));
export const ROSTER_IDS = [];
for (const b of BASICS) {
  if (MONSTERS[b.id] || taken.has(b.id)) continue;       // the four the game began with keep their hand-made cards
  const q0 = ATTACK_ROWS[b.id]; if (!q0) continue; const q = moveKit(b.id, q0).q;       // its move's numbers (src/data/moves.js): a Touch move's reach is how close it holds
  const forms = FROM.map((lv, i) => ({ fromLevel: lv, modelId: (b.forms[i] && b.forms[i].model) || b.id + (i + 1), scale: SCALE[i], baked: true }));
  MONSTERS[b.id] = { name: b.name, type: TYPE[b.bodyFamily] || cap(b.bodyFamily || 'creature'), elements: [q.el || b.element], rarity: b.rarity || 'common', partner: b.partner, roster: true, job: b.job, role: b.role, roles: b.roles.slice(), forms,
    text: b.text.replace(/\bLP\b/g, 'health') + '.', attack: { kind: LEGACY_KIND[q0.d] || 'homing', dmg: q.dmg, cd: q.cd, range: q.range || q.reach || 20, speed: q.speed || 26, length: q.range || q.reach || 20, pierce: q.pierce || 0, splash: q.splash || 3, flight: q.flight || 0.7 }, fx: {}, fxText: {} };
  ANSWERS[b.id] = [JOB_ANSWER[b.job] || JOB_ANSWER.Melee]; ROSTER_IDS.push(b.id);
}
// a starter whose element moved to the remade attacks: its card says what it does now (the Bible's row), and its level steps name the new move (ELEM-16: same steps, mapped)
const STARTER_NOW = { 'cinder-hatchling': { text: 'Breathes a short fire cone; a Burning enemy passes its Burn to the nearest neighbour.', fxText: { 3: 'cone +0.75 m', 6: 'a second puff', 10: 'cone +1.75 m' } },
  'rune-apprentice': { text: 'Spits marks onto 3 enemies; the next hit on a mark sets off a chain.' },
  'sigil-familiar': { text: 'Fast homing strikes that set off every mark, brand and fuse they touch.', fxText: { 3: '+1 damage, a 5 m lightning ring every 4 s', 6: 'faster strikes', 10: '+2 damage, the ring grows to 6 m' } } };
for (const id of Object.keys(STARTER_NOW)) if (MONSTERS[id] && sigActive(id, MONSTERS[id].elements[0])) Object.assign(MONSTERS[id], STARTER_NOW[id]);
// the body files a summon needs (its three forms), for the view to fetch before it draws it
export const bodyIds = id => { const D = MONSTERS[id]; if (!D && FUSIONS[id] && (FUSIONS[id].elder || FUSIONS[id].baked)) return [...new Set(FUSIONS[id].forms.map(f => f.modelId))];       /* an Elder Secret's baked body (es-*), or a named pair's (fx-*, god-*, sec-*) */
  return D && D.roster ? D.forms.filter(f => f.baked).map(f => f.modelId) : []; };
// the block bodies of the four hand-made cards (and the two named Fusions), by form; the view draws them, the bench names them
export const LEGACY_BODY = { 'ember-wyvern': ['wyv1', 'wyv2', 'wyv3'], 'cinder-hatchling': ['hat1', 'hat2', 'hat3'], 'sigil-familiar': ['familiar'], 'twinflare-tyrant': ['tyrant'], 'rune-apprentice': ['newt'], 'astral-magus': ['strix'] };       // the roster renamed the Rune Apprentice to the Rune Newt and the Astral Magus to the Astral Strix (22 Nov)
// the summon's full-form body as a block recipe id: the id the lab's fuse(a, b) takes (a roster basic: hm-<id>-3 or its older block body)
export const labBodyOf = id => { const D = MONSTERS[id], L = D && D.roster ? D.forms.map(f => f.modelId) : LEGACY_BODY[id]; return L ? L[L.length - 1] : null; };
// the lab's id for a summon: its body recipe, or for a Fusion fx_<Line>__<graft> of its parents' lab ids (what the fused-body runtime names it, src/view/chimera.js)
export function labIdOf(id) { const F = FUSIONS[id]; if (F && F.from && !F.elder && !LEGACY_BODY[id]) { const a = labIdOf(F.from[0]), b = labIdOf(F.from[1]); return a && b ? 'fx_' + a + '__' + b : null; } return labBodyOf(id); }
