// A summon's body acts out its own move when it attacks (look rule 4 of ATK-23, Bible ch.6: "the body acts it out"). View only.
// The 21 move clips are the animation thread's (src/view/motion/m5-creatures.js, 'atk_' + move; a summon's 'attack' clip is its own move,
// read from the sim through DSMotion.moveOf = moveOfSummon in main.js). Here a block-built summon is wrapped in the motion rig once, and
// between attacks the rig only replays the block's own baked idle (the same animateBlocks the actors ran before), so nothing else changes.
// On an attack the clip starts 0.8 of a beat before its release (t .5), so the strike shows at once and still lands on the music.
import { motionOn } from './motion.js';
import { animateBlocks } from './models.js';
import { MONSTERS, FUSIONS } from '../data/cards.js';

const LEAD = 0.8;       // beats of the wind-up shown before the release
// the motion library names a creature by its model definition and its Codex row (the Bible tool's); the game has neither, so each rigged summon gets a minimal one
function describe(id) {
  const G = window, D = MONSTERS[id] || FUSIONS[id]; if (!D) return false; const name = String(D.name || id), el = String((D.elements || [])[0] || 'earth').toLowerCase();
  const defs = (typeof DEFS !== 'undefined' && DEFS) || G.DEFS || (G.DEFS = {}); if (!defs[id]) defs[id] = { name, kind: 'summon' };       // (the block runtime, once loaded, holds the page's DEFS as a top-level const that hides window.DEFS: use it when it is there)
  const B = G.BIBLE || (G.BIBLE = {}), cx = B.codex || (B.codex = []), n = name.split(',')[0].split(':')[0].trim(); if (!cx.some(r => r.n === n)) cx.push({ n, el });
  return true;
}
// wrap a block summon (its group's userData.blk: { id, bg }) in the rig; null when the runtime, the body or the parts are missing
export function rigSummon(mesh, id) {
  const M = window.DSMotion, rec = mesh && mesh.userData.blk; if (!motionOn() || !M || !M.rig || !M.game || !M.creature || !rec || !rec.bg || !rec.bg.p || !rec.bg.p.root) return null;
  try {
    if (!describe(id)) return null; const bg = rec.bg, parts = Object.keys(bg.p).filter(n => n !== 'root'); if (!parts.length) return null;
    if (!M.creature(id, parts)) return null;
    const R = M.rig({ g: bg.p.root, p: bg.p, anim: (p, t) => animateBlocks(rec.id, bg, t + rec.ph) }, { anim: true, unit: bg.model.voxel || 0.06 });
    rec.mot = true;       // the actors' block idle loop leaves it to the rig from now on
    return { R, cr: { id, parts, act: null, actT0: 0 }, M };
  } catch (e) { return null; }
}
// the summon attacked: play its own move from LEAD beats before the release
export function summonAttack(st, beat) { if (!st) return; st.cr.act = 'attack'; st.cr.actT0 = beat - LEAD; st.cr.motion = null; }
// one frame: the move while it plays, else the block's own idle on the rest pose
export function poseSummon(st, t, dt, beat, bpm, reduce) {
  if (!st) return; const M = st.M;
  try {
    if (st.cr.act) { const P = M.game.creaturePose(st.cr, t, { beat, bpm, reduce }); if (P && !P.done) { M.game.applyPose(st.R, P, dt, { time: t, reduce }); return; } st.cr.act = null; }
    M.apply(st.R, {}, dt, { time: t, reduce });
  } catch (e) { st.cr.act = null; }
}
