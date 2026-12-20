// Everything that moves in the scene: duelist, field monsters, the swarm (instanced per kind), elites and the boss,
// telegraphs and effects, pickups. Positions are blended between the last two sim ticks so any refresh rate looks smooth.
import { CFG } from '../data/config.js';
import { arenaSealSpots } from '../sim/world.js';
import { BOARDS } from '../data/boards.js';
import { litSeals } from '../sim/ride.js';
import { KIND_LIST, BOSS_COLORS as BC } from '../data/enemies.js';
import { ELEMENT_COLOR } from '../sim/desert.js';
import { MONSTERS, FUSIONS, formOf } from '../data/cards.js';
import { LEGACY_BODY } from '../data/basics.js';
import { detailLevel } from './grass.js';
import { MAP } from '../data/map.js';
import { SCALE, FOE_K, summonSize } from '../data/scale.js';
import { lightColumn } from './column.js';
import { facetedLambert, actorLit, setStains, setSkyTint, setTele } from './engine.js';
import { Ribbon } from './ribbon.js';
import { OwnEffects } from './ownfx.js';
import { RAMP, ELEMENTS } from '../data/fxramp.js';
import { Signatures } from './signature.js';
import { seeActor } from './seethrough.js';
import { ownColour } from './fxcolour.js';
import { statusLit, statusAttr } from './status.js';
import { creatureGeometry, creatureLit } from './creatures.js';
import { PICKUP_COLORS } from '../data/pickups.js';
import { POWERUPS } from '../data/powerups.js';
import { BLOCKS, blockGroup, blockMerged, animateBlocks, blockSwing } from './models.js';
import { riderModel } from '../data/court.js';
import { fusedBody } from './chimera.js';
import { setFusionArt } from './thumbs.js';
// a Fusion's fused body (the lab's v7 body rule): one body of its two parents' full forms. A parent that is itself a Fusion is fused first, even when it was
// never drawn (a Fusion of Fusions made straight from the bench or the Fusion Lab), so a Greater or Super Fusion always gets a body. Cached in BLOCKS['fx_' + id].
function fusedOf(id, depth = 0) {
  const k = 'fx_' + id; if (BLOCKS[k]) return BLOCKS[k]; const F = FUSIONS[id]; if (!F || !F.from || F.elder || depth > 6) return null;
  const P = F.from.map(p => { if (FUSIONS[p]) { const q = fusedOf(p, depth + 1); return q && q.rtId; } const k9 = bodyOf(p); return k9 && BLOCKS[k9] ? k9 : null; });
  if (!P[0] || !P[1]) return null; const M = fusedBody(P[0], P[1], 7); if (M) BLOCKS[k] = M; return M;
}
import { trickPose } from './trickpose.js';
import { boardSpec, makeBoard } from './boards.js';
import { SleeveView } from './sleeves.js';
import { kitShades } from '../sim/kits.js';
import { drawWires } from './wires.js';
import { makeRiderRig, poseRider, riderShot, restParts } from './motion.js';
import { rigSummon, summonAttack, poseSummon } from './summonmotion.js';       // a summon's body acts out its own move when it attacks (ATK-23 rule 4)
import { RIDE } from '../sim/ride.js';
import { isBetterChest, richGroup, richHex, BETTER_CHEST_SCALE, crownGeometry, crownMaterial } from './lookswap.js';
import { rideCtx } from './ridectx.js';
// the block look (?blocks=1): which block model draws which game actor (index.json ids). An actor with no entry, or whose file is missing, keeps its current look.
export const BLK_ENEMY = { 0: 'husk', 1: 'runner', 2: 'seer', 3: 'ram', 4: 'bloat', 5: 'scarab', 6: 'hunter' };
for (const K of KIND_LIST) if (K.model) BLK_ENEMY[K.id] = K.model;       // the desert's codex enemies wear their own baked bodies (e-ds-*)
const kindLift = K => (K.model ? 0 : (K.id === 3 ? 0.7 : K.id === 2 ? 1.2 : 0.85) * FOE_K);       // a codex enemy's body is fitted with its feet at its origin
// a map theme casts its own enemies over the sim kinds (husk the swarm, runner the rusher, seer the shooter, golem the charger, bloat the exploder, scarab the flyer, hunter the pack): set before the actors are built
export function setEnemyModels(prefix, have, night) { const job = { 0: 'swarm', 1: 'rusher', 2: 'shooter', 3: 'charger', 4: 'exploder', 5: 'flyer', 6: 'shielded' }; let ch = false; for (const k in job) { const d = 'e-' + prefix + '-' + job[k], n = 'n-' + prefix + '-' + job[k], id = night && have(n) ? n : d; if (have(id) && BLK_ENEMY[k] !== id) { BLK_ENEMY[k] = id; ch = true; } } return ch; }       // a map's own enemy bodies; at night the map's night creatures take over the jobs they have a body for. True when a body changed.
export function setBossModel(id, have) { if (have(id)) { BLK_SPECIAL.pharaoh = id; return true; } return false; }       // the stage boss wears the map's own boss body
const BLK_SUMMON = LEGACY_BODY;       // the roster renamed the Rune Apprentice to the Rune Newt and the Astral Magus to the Astral Strix (22 Nov)
const BLK_SPECIAL = { warden: 'warden', pharaoh: 'king', idol: 'jackalT' };       // the gate boss is the Hollow King; the Twin Jackal Idols are a pair (jackalT and jackalC)
const blkSummon = (id, form) => { const R = MONSTERS[id] && MONSTERS[id].roster ? MONSTERS[id].forms.map(f => f.modelId) : FUSIONS[id] && (FUSIONS[id].elder || FUSIONS[id].baked) ? FUSIONS[id].forms.map(f => f.modelId) : null, L = R || BLK_SUMMON[id]; const k = L && L[Math.min(form, L.length - 1)]; return k && BLOCKS[k] ? k : null; };       // a roster summon wears its own baked body for each form
function fusedLeaves(id, depth = 0) { const F = FUSIONS[id]; if (!F || !F.from || depth > 6) return []; return F.from.flatMap(p => FUSIONS[p] ? fusedLeaves(p, depth + 1) : [bodyOf(p)].filter(Boolean)); }       // the parent body ids a fused body is made from
setFusionArt({ leaves: fusedLeaves, build: fusedOf });       // a Fusion card's picture uses the same fused body as the field
const bodyOf = p => { const L = MONSTERS[p] && MONSTERS[p].roster ? MONSTERS[p].forms.map(f => f.modelId) : BLK_SUMMON[p]; return L && L[L.length - 1]; };
export const summonReady = id => { const D = MONSTERS[id]; if (D && D.roster) return D.forms.every(f => BLOCKS[f.modelId]); const F = FUSIONS[id]; return !(F && F.from) || !!(F.baked && BLOCKS[F.baked]) || F.from.every(summonReady); };       // its body files are loaded (a Fusion: its parents')

const T = window.THREE;
const lambert = (color, extra, k) => actorLit(facetedLambert(Object.assign({ color }, extra || {})), k || 1);
const outlineMat = () => { const m = new T.MeshBasicMaterial({ color: 0x1b1008, side: T.BackSide }); m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.05;'); }; return m; };       // the dark hull (a block enemy gets its own, so it swings with the parts)
const OUTLINE = new T.MeshBasicMaterial({ color: 0x1b1008, side: T.BackSide }); OUTLINE.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.05;'); };
const basic = (color, extra) => new T.MeshBasicMaterial(Object.assign({ color }, extra || {}));
const lerp = (a, b, t) => a + (b - a) * t;
const pl = (a, b, t) => (Math.abs(b - a) > 3 ? b : a + (b - a) * t);                // do not blend across a teleport
const turnLerp = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };


// Experience gem: a 6-sided crystal, prism body with a pointed 6-face tip and a flat chipped base (22 triangles, flat colours).
function gemGeometry() {
  const R = 0.5, yb = 0, ym = 0.55, yt = 1.05, n = 6, ring = (y, r, chip) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + 0.3, k = chip && i === 2 ? 0.7 : 1; return [Math.cos(a) * r * k, y, Math.sin(a) * r * k]; });
  const base = ring(yb, R * 0.8, true), mid = ring(ym, R, false), tip = [0, yt, 0], pos = [], col = [];
  const light = new T.Vector3(0.4, 0.8, 0.45).normalize(), dark = new T.Color(PICKUP_COLORS.xpUnder), midc = new T.Color(PICKUP_COLORS.xp), lit = new T.Color(PICKUP_COLORS.xpTip);
  const tri = (a, b, c) => {
    const u = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), nrm = u.cross(v).normalize();
    const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3; if (nrm.x * cx + nrm.z * cz < 0 && Math.abs(nrm.y) < 0.99 && nrm.y > -0.99) nrm.negate();
    const d = nrm.dot(light), colr = d > 0.55 ? lit : d > 0.05 ? midc : dark;
    for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); col.push(colr.r, colr.g, colr.b); }
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(base[i], base[j], mid[j]); tri(base[i], mid[j], mid[i]);        // side
    tri(mid[i], mid[j], tip);                                           // pointed tip
  }
  for (let i = 1; i < n - 1; i++) tri(base[0], base[i + 1], base[i]);   // flat base
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  return geo;
}
const SWAY_T = { value: 0 };
const SHOT_EL = [[2, 'lightning'], [4, 'ice'], [8, 'poison'], [16, 'wind'], [32, 'earth'], [64, 'light'], [128, 'dark']];
const SC_SCARAB = [1.04 * FOE_K, 0.52 * FOE_K, 1.3 * FOE_K];
const DANGER = new T.Color(1.0, 0.231, 0.188), EDGE = new T.Color(1.0, 0.851, 0.831);       // #ff3b30 and the pale edge #ffd9d4
// every non-own effect and every enemy warning writes stencil bit 2 where it draws; the own-effect fills test it (view/ownfx.js), so an own effect can never be drawn over a warning
const WARN = o => Object.assign(o, { stencilWrite: true, stencilRef: 4, stencilFunc: T.AlwaysStencilFunc, stencilWriteMask: 0x04, stencilFuncMask: 0xff, stencilFail: T.KeepStencilOp, stencilZFail: T.KeepStencilOp, stencilZPass: T.ReplaceStencilOp });
function instanced(geo, material, max) {
  const m = new T.InstancedMesh(geo, material, max);
  m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // upload only what is drawn: nothing at all while the mesh has no instances, and only the first `count` matrices otherwise (the rest of the buffer is never read). A mesh that is empty frame after frame costs no upload.
  const im = m.instanceMatrix; Object.defineProperty(im, 'needsUpdate', { get() { return false; }, set(v) { if (v === true && m.count > 0) { this.version++; this.updateRange.offset = 0; this.updateRange.count = m.count * 16; } } });
  return m;
}
const flat = geo => { geo.rotateX(-Math.PI / 2); return geo; };

function playerMesh(color) {
  const g = new T.Group();
  const robe = new T.Mesh(new T.CylinderGeometry(0.35, 0.65, 1.3, 6), lambert(color || 0x8a8a8a)); robe.position.y = 0.65;       // a plain grey stand-in, drawn only while the duelist's d2- model is not loaded
  const head = new T.Mesh(new T.BoxGeometry(0.45, 0.45, 0.45), lambert(0xa8a8a8)); head.position.y = 1.55;
  const lean = new T.Group(); lean.add(robe, head); g.add(lean); g.userData.body = robe; g.userData.lean = lean; g.userData.squash = 0;
  return g;
}

// ---- field monster meshes: the owner's models when loaded, simple original shapes otherwise ----
function wingMesh(color, span) {
  const wg = new T.BufferGeometry(), s = span;
  wg.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.3, s, 0.3, -0.3, 0, 0, -0.5, 0, 0, 0.3, 0, 0, -0.5, -s, 0.3, -0.3], 3)); wg.computeVertexNormals();
  return new T.Mesh(wg, lambert(color, { side: T.DoubleSide }));
}
function cone(r, h, color) { const m = new T.Mesh(new T.ConeGeometry(r, h, 5), lambert(color)); m.rotation.x = Math.PI / 2; return m; }

const PLACEHOLDER = {
  'ember-wyvern': () => { const g = new T.Group(), M = c => lambert(c), body = new T.Mesh(new T.IcosahedronGeometry(0.42, 0), M(0xd9502a)), head = new T.Mesh(new T.IcosahedronGeometry(0.24, 0), M(0xe86a34)), tail = new T.Mesh(new T.ConeGeometry(0.14, 0.9, 4), M(0xb8401f)), w = wingMesh(0xf0913a, 1.4);       // the stand-in when the model file is missing: a small round body, a head, a tail and wings (it was a bare cone that read as an arrow)
    body.scale.set(1, 0.85, 1.35); head.position.set(0, 0.2, 0.55); tail.rotation.x = -Math.PI / 2; tail.position.set(0, 0, -0.75); w.position.y = 0.15; g.add(body, head, tail, w); return g; },
  'cinder-hatchling': () => { const g = new T.Group(); const b = new T.Mesh(new T.IcosahedronGeometry(0.4, 0), lambert(0x3a3438)); b.position.y = 0.4; const c = cone(0.18, 0.5, 0xff7a20); c.position.set(0, 0.5, 0.4); g.add(b, c); return g; },
  'rune-apprentice': () => { const g = new T.Group(); const b = new T.Mesh(new T.ConeGeometry(0.4, 1.2, 6), lambert(0x6a4aa8)); const h = new T.Mesh(new T.OctahedronGeometry(0.28, 0), lambert(0xe8c39a)); h.position.y = 0.8; g.add(b, h); return g; },
  'sigil-familiar': () => { const g = new T.Group(); g.add(new T.Mesh(new T.OctahedronGeometry(0.4, 0), lambert(0xa57bff))); return g; },
  'twinflare-tyrant': () => { const g = new T.Group(); g.add(cone(0.7, 2.2, 0xb02a1a), wingMesh(0xff7a20, 2.6)); return g; },
  'astral-magus': () => { const g = new T.Group(); const b = new T.Mesh(new T.ConeGeometry(0.6, 1.8, 6), lambert(0x4a2a8a)); const o = new T.Mesh(new T.OctahedronGeometry(0.35, 0), basic(0xd8b0ff)); o.position.y = 1.2; g.add(b, o); return g; }
};

// how much of an own area's true radius its lingering ground mark covers, by screen tier 1..5 (the ramp is measured as claimed screen share, test/browser-share.mjs)
const STK = [0, 1.0, 0.95, 1.0, 1.0, 1.0], STCAP = [0, 6, 6, 8, 10, 24];       // and the largest true radius a mark follows, so one huge cone cannot paint the screen
export class Actors {
  constructor(scene, assets, fx) {
    this.scene = scene; this.assets = assets || {}; this.fx = fx;
    this.sig = new Signatures(); this.sigRun = []; this._growSeen = new WeakMap(); this._marks = []; this._skyLight = false; this.vt = 0; this.fusionAt = undefined; this.ghosts = []; this._pg = true; this._pvy = 0; this._wasSwarm = new Uint8Array(CFG.enemy.max); this.burnMax = new Float32Array(CFG.enemy.max); this.hitRow = new Int8Array(CFG.enemy.max).fill(-1); this._tierSeen = new WeakMap(); this._stains = []; this._lead = null; this._skyOn = false; this.tier5 = false; this.labStatus = new Uint8Array(CFG.enemy.max); this._fc = new T.Color(); this.flashBright = ['fire', 'ice', 'lightning', 'poison', 'wind', 'earth', 'light', 'dark'].map(n => new T.Color(RAMP[n][1])); this.flashNeutral = new T.Color(0xf3e3c2); this.arcT = new Float32Array(CFG.enemy.max); this.spawnAge = new Float32Array(CFG.enemy.max); this._dustBudget = 0; this._ghostFresh = false;       // labStatus: the lab sets an element status code on a body (1 ice shell, 2 venom, 3 gust, 4 mire, 5 reveal, 6 shred) until the sim wires those elements
    this._white = new T.Color(0x666666); this._black = new T.Color(0x000000);
    this.player = playerMesh(); scene.add(this.player);
    this.d = new T.Object3D(); this.col = new T.Color(); this.white = new T.Color(0xffffff);
    this._plain = new T.Color(1, 1, 1); this._blue = new T.Color(1.06, 1.06, 1.06); this._gold = new T.Color(1.12, 1.12, 1.12);       // a bigger gem is only bigger and a touch lighter: gold and violet are never XP colours
    this.monsters = new Map(); this.specials = new Map(); this.chests = new Map();

    // the swarm: one instanced mesh per kind (+ eyes for the ground swarmers)
    const fitBlock = (bg, ref) => { ref.computeBoundingBox(); bg.computeBoundingBox(); const a = ref.boundingBox, b = bg.boundingBox, s = (a.max.y - a.min.y) / (b.max.y - b.min.y), F = new T.Matrix4().makeRotationY(Math.PI).multiply(new T.Matrix4().makeTranslation((a.min.x + a.max.x) / 2, a.min.y, (a.min.z + a.max.z) / 2)).multiply(new T.Matrix4().makeScale(s, s, s)).multiply(new T.Matrix4().makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2)); bg.applyMatrix4(F); bg.userData.fit = F; return bg; };       // the block model's height and foot matched to the old creature's, facing the same way
    const blockGeo = (id, lv, skin) => { const k = skin || BLK_ENEMY[id], cg0 = creatureGeometry(id); return k && BLOCKS[k] ? fitBlock(blockMerged(BLOCKS[k], lv, { indexed: true }), cg0 || (KIND_LIST[id].model ? new T.BoxGeometry(1, 1.25, 1).translate(0, 0.625, 0) : new T.BoxGeometry(1, 1.25, 1))) : null; };
    const kindOf = (K, far, skin) => {
      const bodyId = skin || BLK_ENEMY[K.id];
      const bgeo = blockGeo(K.id, far ? 1 : 0, bodyId), cg = bgeo ? null : creatureGeometry(K.id), geo = bgeo || cg || (K.id === 3 ? new T.BoxGeometry(1.1, 1.1, 1.1) : K.id === 4 ? new T.IcosahedronGeometry(0.8, 0) : new T.OctahedronGeometry(0.75, 0));
      geo.computeBoundingBox(); const bb = geo.boundingBox, mat = lambert(0xffffff, cg || bgeo ? { vertexColors: true, side: T.DoubleSide } : null, 0.3); if (cg) creatureLit(mat); statusLit(mat, bb.min.y, bb.max.y); if (bgeo) blockSwing(mat, BLOCKS[bodyId], bodyId, bgeo.userData.fit, this._swT || (this._swT = { value: 0 }));       // a block enemy swings its parts in the shader
      const body = instanced(geo, mat, CFG.enemy.max); statusAttr(geo, CFG.enemy.max);
      body.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CFG.enemy.max * 3), 3);
      const eye = !cg && !bgeo && K.eye ? instanced(new T.BoxGeometry(0.5, 0.12, 0.1), basic(0xe0a040), CFG.enemy.max) : null;
      const out = new T.InstancedMesh(geo, bgeo ? blockSwing(outlineMat(), BLOCKS[bodyId], bodyId, bgeo.userData.fit, this._swT) : OUTLINE, CFG.enemy.max); out.instanceMatrix = body.instanceMatrix; out.frustumCulled = false; out.count = 0; out.renderOrder = -1;       // a dark hull drawn behind each enemy, pushed out 5 cm: a clear outline against pale sand, one extra draw per kind
      scene.add(body, out); if (eye) scene.add(eye);
      geo.computeBoundingSphere(); const bs = geo.boundingSphere;       // (the cull below: the body's own sphere in its unscaled frame)
      return { K, body, out, eye, base: cg || bgeo ? new T.Color(1, 1, 1) : new T.Color(K.color), boost: cg || bgeo ? 2.4 : 1, fxArr: geo.attributes.aFx.array, fxNow: false, fxPrev: false, block: !!bgeo, bsY: bs.center.y, bsR: bs.radius + Math.abs(bs.center.x) + Math.abs(bs.center.z) };
    };
    // Delay these two extra instanced draws until the first grave wave.
    // The model may still be streaming when the arena starts.
    this._fitBearers = () => {
      const id = 'e-ds-coffin-bearer';
      if (this._bearerKind < 0 && BLOCKS[id]) {
        this._bearerKind = this.kinds.length;
        this.kinds.push(kindOf(KIND_LIST[0], false, id));
        this._counts = null;
      }
    };
    const buildKinds = () => { this._bearerKind = -1; this.kinds = KIND_LIST.map(K => kindOf(K, false));     for (const k of this.kinds.slice()) if (k.block) { k.farIdx = this.kinds.length; this.kinds.push(kindOf(k.K, true)); } };       // (a block kind also gets a half-detail far copy, its own instanced draw)
    buildKinds();
    this.rebuildSwarm = () => { for (const k of this.kinds) { scene.remove(k.body, k.out); if (k.eye) scene.remove(k.eye); k.body.geometry.dispose(); k.body.material.dispose(); } this._counts = null; buildKinds(); };       // the swarm's bodies changed (a night stage): build the instanced draws again
    this.shadeBody = instanced(new T.ConeGeometry(0.9, 3.0, 7), seeActor(basic(0x1d1030)), 24); this.shadeHood = instanced(new T.ConeGeometry(0.5, 1.0, 6), seeActor(basic(0x0b0716)), 24);
    this.shadeEye = instanced(new T.BoxGeometry(0.34, 0.07, 0.1), basic(0xc07bff), 24); this.shadeBell = instanced(new T.ConeGeometry(0.17, 0.3, 6), basic(0xe8c56a), 24);
    if (BLOCKS.toll) { const M = BLOCKS.toll, gg = blockMerged(M, 0), s = 3.7 / M.size.y, F = new T.Matrix4().makeTranslation(0, -1.5, 0).multiply(new T.Matrix4().makeScale(s, s, s)); gg.applyMatrix4(F); const mat = blockSwing(seeActor(basic(0xffffff, { vertexColors: true })), M, 'toll', F, this._swT || (this._swT = { value: 0 })); this.shadeBody.geometry = gg; this.shadeBody.material = mat; this._blockShade = true; }       // the block look: the shade's feet at the bottom of the old cone
    scene.add(this.shadeBody, this.shadeHood, this.shadeEye, this.shadeBell);
    this.marks = instanced(new T.OctahedronGeometry(0.22, 0), basic(0xc090ff), CFG.enemy.max); scene.add(this.marks);
    this.orbit = instanced(new T.CylinderGeometry(0.17, 0.17, 0.05, 12), basic(0xffd23f), 10); this.orbit.count = 0; scene.add(this.orbit);
    { const cg = new T.Group(), face = new T.Mesh(new T.BoxGeometry(0.46, 0.66, 0.03), basic(0xf2e6c4)), rim = new T.Mesh(new T.BoxGeometry(0.52, 0.72, 0.02), basic(0xd9a640)), pip = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.04), basic(0xe0b765)); pip.rotation.z = Math.PI / 4; cg.add(rim, face, pip); cg.visible = false; scene.add(cg); this.stray = cg; }          // Stray Card: the loose card that circles the duelist          // the Coin Rite: ten coins circling the duelist
    this.crests = instanced(crownGeometry(), crownMaterial(), 24); scene.add(this.crests); this.aceCol = new T.Color(1, 0.86, 0.5);          // the crown of an Elite of the horde (an Ace, ENEMY-10), and its gold tint
    this.spCrowns = new Map(); this._crownMat = crownMaterial();          // the crown each elite among the specials wears (a den's elite, the Hunter Captain, a Court add)

    this.cards = instanced(new T.BoxGeometry(0.5, 0.05, 0.7), basic(0xf3e3c2), CFG.card.max + 64);
    this.fire = instanced(new T.OctahedronGeometry(0.3, 0), basic(0xffffff), CFG.card.max + 64); this.fire.instanceColor = new T.InstancedBufferAttribute(new Float32Array((CFG.card.max + 64) * 3), 3);       // tinted per shot: amber for fire and plain shots, the element's own colour for the rest (a Fusion's or a roster summon's bolt)
    this.lob = instanced(new T.IcosahedronGeometry(0.4, 0), basic(0xffffff), 16); this.lob.instanceColor = new T.InstancedBufferAttribute(new Float32Array(16 * 3), 3);       // amber, never the orange-red that is reserved for enemy attacks
    const glow = () => basic(0xffc860, { transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false });
    this.lobGlow = instanced(new T.IcosahedronGeometry(0.4, 0), glow(), 16); this.fireGlow = instanced(new T.OctahedronGeometry(0.3, 0), glow(), CFG.card.max + 64); scene.add(this.lobGlow, this.fireGlow);
    this.bolts = instanced(new T.OctahedronGeometry(0.25, 0), basic(0xffffff), 64); this.bolts.instanceColor = new T.InstancedBufferAttribute(new Float32Array(64 * 3), 3);       // violet, or the element's colour for a seeker that is not lightning
    this.bolt2 = instanced(new T.BoxGeometry(0.2, 0.2, 1.4), basic(0xe0e8ff), 48);
    scene.add(this.cards, this.fire, this.lob, this.bolts, this.bolt2);
    // kinds 0 to 2: crystal, coin, heart. 3 to 11 are the big desert's pickups, each its own shape in its own colour: great heart (a big gem), purse (a sack), lodestar (a tetrahedron), stopped sand (an hourglass post), wind step (a ring), war drum (a drum), ward (a plate), seal burst (a many-sided stone), rumour shard (a tall shard); 12 and 13 (5 Dec): Storm of Cards (a card stack) and Second Wind (a round stone) until their pk- models land
    const rum = new T.OctahedronGeometry(0.3, 0); rum.scale(1, 1.8, 1);
    const pkBlk = (id, ref) => { const M = BLOCKS[id]; if (!M) return ref; ref.computeBoundingBox(); const g = blockMerged(M, 0), h = ref.boundingBox.max.y - ref.boundingBox.min.y, s = Math.max(h, 0.5) / M.size.y; g.translate(-(M.min[0] + M.max[0]) / 2, -(M.min[1] + M.max[1]) / 2, -(M.min[2] + M.max[2]) / 2); g.scale(s, s, s); g.userData.block = true; return g; };       // the block look: centred like the old shapes
    this.pk = [pkBlk('gem', gemGeometry()), pkBlk('coin', new T.CylinderGeometry(0.3, 0.3, 0.08, 10)), pkBlk('heart', new T.OctahedronGeometry(0.34, 0)), pkBlk('power', new T.OctahedronGeometry(0.55, 0)), new T.SphereGeometry(0.34, 8, 6), new T.TetrahedronGeometry(0.44), new T.CylinderGeometry(0.2, 0.3, 0.55, 6), new T.TorusGeometry(0.26, 0.08, 6, 12), new T.CylinderGeometry(0.32, 0.32, 0.34, 10), new T.BoxGeometry(0.46, 0.58, 0.14), new T.DodecahedronGeometry(0.34), rum, new T.BoxGeometry(0.44, 0.16, 0.6), new T.IcosahedronGeometry(0.36, 0)].map((geo, i) => { const pm = i >= 2 && POWERUPS[i] && POWERUPS[i].model; if (pm && BLOCKS[pm]) { const b = pkBlk(pm, geo); b.userData.own = true; return b; } return i >= 4 ? pkBlk('power', geo) : geo; }).map((geo, i) => {       // a pickup wears its own pk- model when it loaded (untinted); else the shared power stone in its colour
      const m = i === 0 ? instanced(geo, lambert(0xffffff, { vertexColors: true, emissive: 0x1a5f73 }), CFG.xp.max) : instanced(geo, basic(i < 3 ? [PICKUP_COLORS.xp, PICKUP_COLORS.coin, PICKUP_COLORS.heart][i] : POWERUPS[i].color), i < 3 ? CFG.xp.max : 64);
      if (i === 0) m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(CFG.xp.max * 3), 3);
      if (i === 1 && !geo.userData.block) geo.rotateX(Math.PI / 2); if (i >= 1 && geo.userData.block) { m.material = basic(i < 3 || geo.userData.own ? 0xffffff : POWERUPS[i].color, { vertexColors: true }); } scene.add(m); return m;
    });
    this.btrap = instanced(new T.BoxGeometry(1.2, 0.06, 1.7), basic(0x9a7432), 8);       // a face-down trap card: a dull gold card back (it was a violet square) scene.add(this.btrap);

    // telegraphs and effects (flat, drawn on the ground)
    const ghost = c => basic(c, WARN(Object.assign({ transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })));       // pulled toward the lens so a flat warning does not sink into a 20 cm bump of the designed ground
    this.teleLine = instanced(new T.BoxGeometry(1, 0.05, 1), ghost(0xffffff), 64); this.teleLine.instanceColor = new T.InstancedBufferAttribute(new Float32Array(64 * 3), 3);
    this.teleDisc = instanced(flat(new T.CircleGeometry(1, 28)), ghost(0xffffff), 128); this.teleDisc.instanceColor = new T.InstancedBufferAttribute(new Float32Array(128 * 3), 3);
    this.fxRing = instanced(flat(new T.RingGeometry(0.82, 1, 28)), ghost(0xffffff), 64); this.fxRing.instanceColor = new T.InstancedBufferAttribute(new Float32Array(64 * 3), 3);
    this.teleRing = instanced(flat(new T.RingGeometry(0.955, 1, 40)), ghost(0xffffff), 64); this.teleRing.instanceColor = new T.InstancedBufferAttribute(new Float32Array(64 * 3), 3);       // the thin pale outline of a blast circle
    for (const m of [this.teleLine, this.teleDisc, this.fxRing, this.teleRing]) m.layers.enable(3);       // layer 3 = enemy warnings: the Tablebreak priority mask draws only these
    scene.add(this.teleLine, this.teleDisc, this.fxRing, this.teleRing);
    // soft contact shadows: a dark radial blob under the duelist, summons and swarm enemies (cheap: one instanced quad, no shadow maps)
    { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(30,18,8,0.62)'); gr.addColorStop(0.45, 'rgba(30,18,8,0.52)'); gr.addColorStop(0.8, 'rgba(30,18,8,0.18)'); gr.addColorStop(1, 'rgba(30,18,8,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
      const tx = new T.CanvasTexture(cv); this.shadow = instanced(flat(new T.PlaneGeometry(2, 2)), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), CFG.enemy.max + 16); scene.add(this.shadow); }
    this.own = new OwnEffects(scene);       // the player's ground areas (rings, fans) through the own-effect material: ink rule, solid rim, keyhole, governor (view/ownfx.js)
    this.ribbon = new Ribbon(scene);       // the rune bolts of the Spellcaster summons: the lightning ribbon, one draw (view/ribbon.js)
    this.fans = new Map();                                       // one mesh per arc angle, made on demand
    this.sand = null; this.sandR = -1;
    this.puffs = [];
  }

  // an own effect takes its colour from the effect ramp by the element the sim names (bright tone); with no element it is the neutral card tone, never gold, XP cyan or violet, except a summon or seal effect, which keeps its violet
  _ownHex(o) { if (o.el && RAMP[o.el]) return ownColour(o.el); const c = o.color || 0, r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255; return (b > 200 && r > 120 && r < 230 && gg < 170) ? c : 0xf3e3c2; }
  // the hit flash takes the hitting element's bright tone (peak mix 0.6, never pure white); a hit with no element flashes the neutral card tone. The view learns the element from the hit event (the sim sends only the flags).
  // Death looks (spectacle spec 3.0): the kill event carries no element, but the hit that caused it was reported just before it, so the last hits of the frame (x, z, element mask) are kept and the nearest one names the element.
  // A fire kill leaves a ghost body that burns away bottom-up as a 6 step screen-door; a lightning kill leaves a 2 frame flat ink silhouette with a pale outline. View only: the pool of 48 is drawn in the enemy's own instanced mesh, so no extra draw.
  corpse(kind, x, z) {
    const H = this._hits; if (!H || !H.length) return; let best = -1, bd = 16; for (let i = 0; i < H.length; i += 3) { const dx = H[i] - x, dz = H[i + 1] - z, d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } }
    if (best < 0) return; const el = H[best + 2], type = (el & 1) ? 7 : (el & 2) ? 8 : 0; if (!type) return;       // bit 0 fire, bit 1 lightning
    this.sig.note(type === 7 ? 'fire' : 'lightning', this.fx.tick, x, z);
    const e = this.lastEn; if (!e) return; let face = 0, size = 1, y = NaN; for (let i = 0; i < e.max; i++) if (!e.alive[i] && e.x[i] === x && e.z[i] === z && e.kind[i] === kind) { face = e.face[i]; size = e.size[i]; y = e.y[i]; break; } if (y !== y) return;
    const P = this.corpses || (this.corpses = []), c = { kind, x, y, z, face, size, type, t: 0, seed: Math.random() };
    if (P.length >= 48) P.shift(); P.push(c); return true;
  }
  // the quick death: scale up 15% in 0.08 s, then collapse to nothing by 0.25 s (the sand puffs come from main); drawn in the enemy's own instanced mesh from a pool of 64
  pop(kind, x, z, fromX, fromZ) {
    const e = this.lastEn; if (!e || this.fx.rm_) return; let face = 0, size = 1, y = NaN; for (let i = 0; i < e.max; i++) if (!e.alive[i] && e.x[i] === x && e.z[i] === z && e.kind[i] === kind) { face = e.face[i]; size = e.size[i]; y = e.y[i]; break; } if (y !== y) return;
    const P = this.pops || (this.pops = []); if (P.length >= 64) P.shift(); let dx = x - (fromX === undefined ? x : fromX), dz = z - (fromZ === undefined ? z : fromZ); const l = Math.sqrt(dx * dx + dz * dz); if (l > 0.01) { dx /= l; dz /= l; } else { const a = Math.random() * 6.283; dx = Math.cos(a); dz = Math.sin(a); }
    const sp = 6 + Math.random() * 6, side = (Math.random() - 0.5) * 5; P.push({ kind, x, y, z, face, size, t: 0, seed: Math.random(), vx: dx * sp - dz * side, vz: dz * sp + dx * side, vy: 5 + Math.random() * 4.5, oy: 0, rx: (Math.random() - 0.5) * 14, rz: (Math.random() - 0.5) * 14 });       // a body with weight: thrown away from the blow in an arc, tumbling, one bounce
  }
  _pops(dt, counts) {
    const P = this.pops; if (!P || !P.length) return; const d = this.d;
    for (let n = P.length - 1; n >= 0; n--) {
      const c = P[n]; c.t += dt; if (c.t >= 0.8) { P.splice(n, 1); continue; }
      c.vy -= 24 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.oy += c.vy * dt; const gy = heightGround(c.x, c.z) - c.y; if (c.oy < gy) { c.oy = gy; if (c.vy < 0) { c.vy *= -0.4; c.vx *= 0.6; c.vz *= 0.6; if (!c.hit) { c.hit = true; this.fx.burst(c.x, c.y + c.oy + 0.2, c.z, 4, 0xd8c08a, 2.2, 1.2, 0.25, 0.35, 6); } } }
      const k = this.kinds[c.kind], K = k.K, idx = counts[c.kind]; if (idx >= CFG.enemy.max) continue;
      const sc = K.id === 5 ? SC_SCARAB : K.scale, mg = c.size, f = c.t < 0.06 ? 1 + 0.15 * c.t / 0.06 : c.t < 0.62 ? 1.15 : 1.15 * (1 - (c.t - 0.62) / 0.18);
      d.position.set(c.x, c.y + c.oy + kindLift(K), c.z); d.rotation.set(c.rx * c.t, c.face, c.rz * c.t); d.scale.set(sc[0] * mg * f, sc[1] * mg * f, sc[2] * mg * f); d.updateMatrix();
      k.body.setMatrixAt(idx, d.matrix); k.body.setColorAt(idx, k.base);
      const o3 = idx * 4, fa = k.fxArr; fa[o3] = 0; fa[o3 + 1] = 0; fa[o3 + 2] = c.seed; fa[o3 + 3] = 0; k.fs += (idx + 1) * 3; k.cs += (idx + 1) * 5; k.fxNow = true;
      if (k.eye) { d.position.set(c.x, c.y + 1.05 * FOE_K, c.z); d.scale.set(0.001, 0.001, 0.001); d.updateMatrix(); k.eye.setMatrixAt(idx, d.matrix); }
      counts[c.kind]++;
    }
  }
  _corpses(dt, counts) {
    const P = this.corpses; if (!P || !P.length) return; const d = this.d;
    for (let n = P.length - 1; n >= 0; n--) {
      const c = P[n], dur = c.type === 7 ? 0.5 : 0.267; c.t += dt; if (c.t >= dur) { P.splice(n, 1); continue; }       // lightning: the ink silhouette holds 4 frames (67 ms), then cracks into 4 falling shards over 200 ms
      const k = this.kinds[c.kind], K = k.K, idx = counts[c.kind]; if (idx >= CFG.enemy.max) continue;
      const sc = K.id === 5 ? SC_SCARAB : K.scale, mg = c.size;
      d.position.set(c.x, c.y + kindLift(K), c.z); d.rotation.set(0, c.face, 0); d.scale.set(sc[0] * mg, sc[1] * mg, sc[2] * mg); d.updateMatrix();
      k.body.setMatrixAt(idx, d.matrix); k.body.setColorAt(idx, k.base);
      const step = c.type === 7 ? Math.floor(c.t / dur * 6) / 6 : (c.t < 0.067 ? 0 : 1), o3 = idx * 4, fa = k.fxArr;
      if (c.type === 8 && step === 1 && !c.cracked) { c.cracked = true; this.fx.burstEl(c.x, c.y + 0.9, c.z, 4, 2, 2.2, 1.2, 0.8, 0.22, 20); }
      fa[o3] = step; fa[o3 + 1] = 0; fa[o3 + 2] = c.seed; fa[o3 + 3] = c.type; k.fs += (idx + 1) * (7 + step * 31 + c.type); k.cs += (idx + 1) * 5; k.fxNow = true;
      if (k.eye) { d.position.set(c.x, c.y + 1.05 * FOE_K, c.z); d.scale.set(0.001, 0.001, 0.001); d.updateMatrix(); k.eye.setMatrixAt(idx, d.matrix); }
      counts[c.kind]++;
    }
  }
  // Signature moments (spec 3.0): Cinder Card (fire) and Sky Seal (lightning), on a spike of kills (view/signature.js). World parts only: the card goes through the own-effect material, the seal through the lightning ribbon;
  // the screen parts (hit-stop 80 / 100 ms, one flash at the landing, one 2-tone impact frame) go through the director as a class B moment, so a moment that loses the screen still draws its world part. The impact frame is chosen from sim ticks.
  _signatures(g, dt, tier) {
    const fx = this.fx, hit = this.ownCtx ? this.sig.check(fx.tick, tier >= 2, fx.blocked) : null;
    if (hit) {
      const gm = fx.moment('sig-' + hit.el, 'B', { hitstop: hit.el === 'fire' ? 0.08 : 0.10 });
      if (gm.world) this.sigRun.push({ el: hit.el, x: hit.x, z: hit.z, y: g.p.y, t: 0, bolts: 0, cards: 0, screen: gm.screen, impactTick: fx.tick + (hit.el === 'fire' ? 4 : 12) });
      (this.sigLog || (this.sigLog = [])).push([fx.tick, hit.el, gm.screen, gm.world]);
    }
    const R = this.sigRun, rb = this.ribbon, SEG = (x, y, z, x2, y2, z2, w, seed, dur, amp) => rb.see({ x, y, z, x2, y2, z2, w, seed, dur, amp, t: 0, el: 'lightning' });
    for (let n = R.length - 1; n >= 0; n--) {
      const s = R[n]; s.t = this.sigHold !== undefined ? this.sigHold : s.t + dt; if (s.t >= (s.el === 'fire' ? 6 : 4)) { R.splice(n, 1); continue; }
      if (!s.impacted && fx.tick >= s.impactTick) { s.impacted = true; if (s.screen && !fx.rm_) this.impactFrame = s.el; }       // one frame, 2 tones, skipped when Reduce motion is on
      if (s.el === 'fire') {
        // a card rectangle (5 by 7) laid on the ground with a dark border line and, at first, the lava cracks inside; the flame wall rises along its four edges 40 m tall and burns away from the bottom up over 0.8 s; embers fall for 2 s more
        const oc = ownColour('fire'), sx = 6, sz = 8.4;
        this.own.card(s.x, s.y, s.z, sx, sz, 0x6b3a18, s.t < 0.9 ? 1 : 0, 0, 0);
        if (s.t < 0.8) this.own.wall(s.x, s.y, s.z, 7.2, 40, oc, s.t / 0.8, 0, sx, sz);
        if (s.t < 2.8) for (let k = Math.min(6, Math.floor(dt * 140 + Math.random())); k > 0; k--) { const a = Math.random() * 6.2832, c = Math.cos(a), sn = Math.sin(a), m = Math.max(Math.abs(c) / sx, Math.abs(sn) / sz); this.fx.sparkEl(s.x + c / m * 0.95, s.y + 6 + Math.random() * 28, s.z + sn / m * 0.95, (Math.random() - 0.5) * 1.5, -(3 + Math.random() * 3), (Math.random() - 0.5) * 1.5, 0, 0.2 + Math.random() * 0.12, 1.6); }
      } else {
        // the seal is ruler-straight: an exact hexagon of six thick segments drawn corner to corner in order over 6 frames, four clean card rectangles with one diagonal stroke each, each snapping on with a 1-frame bright fill;
        // then the trunk (wide at the top, jagged, three side branches), the gated flash at the landing and a six-pointed star on the ground that fades over 2 s
        const cx = s.x, cz = s.z, py = s.y + 30, hx = [], FR = 1 / 60;
        for (let i = 0; i < 6; i++) hx.push(cx + Math.cos(i / 6 * 6.2832) * 14, cz + Math.sin(i / 6 * 6.2832) * 14);
        while (s.bolts < Math.min(6, Math.floor(s.t / FR) + 1)) { const i = s.bolts++, j = (i + 1) % 6; SEG(hx[i * 2], py, hx[i * 2 + 1], hx[j * 2], py, hx[j * 2 + 1], 1.3, 7 + i, 1.4, 0); }
        const t0 = 0.12;
        while (s.cards < 4 && s.t >= t0 + s.cards * 0.04) { const k = s.cards++, a = 0.7854 + k * 1.5708, ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux, mx = cx + ux * 6.5, mz = cz + uz * 6.5, cn = [[-1.5, -2.1], [1.5, -2.1], [1.5, 2.1], [-1.5, 2.1]], P = q => [mx + ux * q[0] + vx * q[1], mz + uz * q[0] + vz * q[1]];
          for (let e = 0; e < 4; e++) { const p0 = P(cn[e]), p1 = P(cn[(e + 1) % 4]); SEG(p0[0], py, p0[1], p1[0], py, p1[1], 0.8, 31 + k * 5 + e, 1.2, 0); }
          const d0 = P(cn[0]), d1 = P(cn[2]); SEG(d0[0], py, d0[1], d1[0], py, d1[1], 0.8, 31 + k * 5 + 4, 1.2, 0); }
        for (let k = 0; k < 4; k++) { const tk = t0 + k * 0.04; if (s.t >= tk && s.t < tk + 0.02) { const a = 0.7854 + k * 1.5708; this.own.card(cx + Math.cos(a) * 6.5, py, cz + Math.sin(a) * 6.5, 1.5, 2.1, RAMP.lightning[0], 1, 1, a); } }
        if (s.t >= 0.3 && !s.trunk) {
          s.trunk = true; SEG(cx, py + 40, cz, cx, s.y, cz, 2.2, 99, 0.9, 1);
          for (let b = 0; b < 3; b++) { const h = [py + 24, py + 6, py - 12][b], sd = b % 2 ? -1 : 1; SEG(cx, h, cz, cx + sd * (7 + b * 2), h - 9, cz + (b - 1) * 5, 0.9, 120 + b, 0.7, 1); }
          this.fx.burstEl(cx, s.y + 0.5, cz, 24, 2, 8, 8, 0.4, 0.5, 14); this.fx.flash(0.4, RAMP.lightning[1]);
          const T0 = [90, 210, 330], T1 = [270, 30, 150], P = (d, r) => [cx + Math.cos(d * Math.PI / 180) * r, cz + Math.sin(d * Math.PI / 180) * r];
          for (const T of [T0, T1]) for (let i = 0; i < 3; i++) { const p0 = P(T[i], 5), p1 = P(T[(i + 1) % 3], 5); SEG(p0[0], s.y + 0.25, p0[1], p1[0], s.y + 0.25, p1[1], 0.8, 140 + i, 2.0, 0); }
        }
      }
    }
  }  hitAt(x, z, flags) { const el = flags >> 1; if (el) { const H = this._hits || (this._hits = []); if (H.length < 900) H.push(x, z, el); } const e = this.lastEn; if (!e) return; const ROW = [[1, 0], [2, 2], [4, 1], [8, 3], [16, 4], [32, 5], [64, 6], [128, 7]]; let row = -1; for (const [bit, r] of ROW) if (el & bit) { row = r; break; } let best = -1, bd = 1.44; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - x, dz = e.z[i] - z, d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } } if (best >= 0) this.hitRow[best] = row; }
  // a shot's colour by the element it carries (the flame bits, src/data/elements.js): fire or none keeps the old amber, the rest take their ramp's body tone (a lightning bolt, an ice lob)
  _shotCol(bits, amber) { const c = this._sc || (this._sc = new T.Color()); if (!bits || (bits & 1)) return c.setHex(amber); for (const [b, el] of SHOT_EL) if (bits & b) return c.setHex(RAMP[el][1]); return c.setHex(amber); }
  _sc0(hex) { return (this._sc || (this._sc = new T.Color())).setHex(hex); }
  _flashCol(i, base, boost) { const r = this.hitRow[i]; return this._fc.copy(base).lerp(r >= 0 ? this.flashBright[r] : this.flashNeutral, 0.6).multiplyScalar(boost || 1); }
  // Reach look tiers (spec 1.4): at +50% and +100% an own area effect steps up a tier: a thicker rim (ownfx), particles along its edge, and a lingering ground ring. The footprint is always the true sim size. The tier effects play once per effect record (a restarted pooled record counts as new).
  _tierFx(o, tier) {
    const prev = this._tierSeen.get(o); this._tierSeen.set(o, o.t); if (prev !== undefined && o.t >= prev) return; const el = o.el, row = ({ fire: 0, ice: 1, lightning: 2, poison: 3, wind: 4, earth: 5, light: 6, dark: 7 })[el], fx = this.fx, n = 14 * tier, hex = this._ownHex(o), arc = o.type === 'fan' ? (o.arc || 360) * Math.PI / 360 : Math.PI, ang0 = o.type === 'fan' ? Math.atan2(o.dz, o.dx) : 0;
    for (let k = 0; k < n; k++) { const a = o.type === 'fan' ? ang0 - arc + (k / (n - 1)) * arc * 2 : (k / n) * 6.2832, x = o.x + Math.cos(a) * o.r, z = o.z + Math.sin(a) * o.r; if (row !== undefined) fx.sparkEl(x, o.y + 0.3, z, Math.cos(a) * 1.5, 2.2 + tier, Math.sin(a) * 1.5, row, 0.14, 0.55); else fx.spark(x, o.y + 0.3, z, Math.cos(a) * 1.5, 2.2 + tier, Math.sin(a) * 1.5, hex, 0.14, 0.55); }
    fx.ring(o.x, o.y + 0.05, o.z, o.r, hex, 0.5 + 0.4 * tier);
  }
  // Growth through the tiers is measured in claimed screen share, not fill (the ink rule keeps painted-over fill near 5%): Tier 2 leaves ground marks that last 8 s (the stain map holds the 6 newest), Tier 3 adds knee-to-waist rims of the
  // element's silhouette on the edge of every round area, Tier 4 makes them mid-height walls (a third of the Tier 5 height) and tints the sky at 10%. The footprint is never enlarged: the wall stands on the true rule radius.
  _grow(o, s, rch) {
    if (s < 2 || !(o.r >= 2)) return;
    const el = o.el || 'fire', L = RAMP[el] || RAMP.fire, oc = ownColour(el), ground = el === 'dark' ? [L[0], L[1]] : el === 'ice' ? [L[2], L[0]] : [L[3], oc];
    const prev = this._growSeen.get(o); this._growSeen.set(o, o.t);
    const F = this._fp, mine = !!F && (o.x - F.x) * (o.x - F.x) + (o.z - F.z) * (o.z - F.z) < 9;       // no ground mark under the rider: the landing flourishes all centre on the card
    if (!mine && (prev === undefined || o.t < prev)) { const M = this._marks; M.push({ x: o.x, z: o.z, r: Math.min(o.r, STCAP[s]) * STK[s], hex: ground[0], hexK: ground[1], t: 0 }); if (M.length > 6) M.shift(); }
    this._lead = this._lead || el;
    if (s >= 3 && o.type !== 'fan' && !mine) this.own.wall(o.x, o.y, o.z, o.r, s >= 4 ? (24 + 40 * Math.min(1, rch / 1.5)) / 3 : 1.4, oc, 1, ELEMENTS.indexOf(el));
    if (s >= 4) this._skyLight = true;
  }
  // Tier 5 (spec 1.4): every large own area is stamped into the stain map and gets a hollow giant at its TRUE rule radius, 16 m tall at Reach +0% up to 40 m at +150%, its top rising and falling slowly at 0.5 Hz; the footprint is never enlarged
  _tier5(o, rch) { const el = o.el || 'fire', L = RAMP[el] || RAMP.fire, oc = ownColour(el); this._lead = this._lead || el; const ground = el === "dark" ? [L[0], L[1]] : el === "ice" ? [L[2], L[0]] : [L[3], oc]; this._stains.push({ x: o.x, z: o.z, r: Math.min(o.r, STCAP[5]) * STK[5], hex: ground[0], hexK: ground[1] }); const h = 24 + 40 * Math.min(1, rch / 1.5) + 1.5 * Math.sin(performance.now() / 1000 * Math.PI); this.own.wall(o.x, o.y, o.z, o.r, h, oc, 1, ELEMENTS.indexOf(el));
    const row = ({ fire: 0, ice: 1, lightning: 2, poison: 3, wind: 4, earth: 5, light: 6, dark: 7 })[el] || 0, dt = Math.min(0.05, this._dt || 0.016), n = Math.min(10, Math.floor(dt * 260 + Math.random()));       // the tongues break off as ember cards and sparks that rise and die
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.2832, x = o.x + Math.cos(a) * o.r, z = o.z + Math.sin(a) * o.r; this.fx.sparkEl(x, o.y + h * (0.05 + Math.random() * 0.5), z, (Math.random() - 0.5) * 2, 3 + Math.random() * 4, (Math.random() - 0.5) * 2, row, 0.18 + Math.random() * 0.14, 1.2 + Math.random()); } }
  // the enemy a chain jump reached gets the crawling outline for 300 ms (the nearest live enemy to the bolt's end point, within 1.5 m)
  _arcAt(g, x, z) { const e = g.en; let best = -1, bd = 2.25; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - x, dz = e.z[i] - z, d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } } if (best >= 0) this.arcT[best] = 0.3; }
  _fan(arc, max) {
    let f = this.fans.get(arc);
    if (!f) {
      const geo = flat(new T.CircleGeometry(1, 20, Math.PI / 2 - arc * Math.PI / 360, arc * Math.PI / 180));
      f = instanced(geo, basic(0xffffff, WARN({ transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })), max || 16);
      f.instanceColor = new T.InstancedBufferAttribute(new Float32Array((max || 16) * 3), 3); f.layers.enable(3); this.scene.add(f); this.fans.set(arc, f);
    }
    return f;
  }

  _blk(id, size, axis, flip) {
    const M = BLOCKS[id]; if (!M) return null; const bg = blockGroup(M), s = size / (axis === 'max' ? Math.max(M.size.x, M.size.y, M.size.z) : M.size.y); bg.root.scale.setScalar(s); if (flip) bg.root.rotation.y = Math.PI;
    const g = new T.Group(); g.add(bg.root); const rec = { id, bg, g, ph: Math.random() * 6 }; (this._blks || (this._blks = new Set())).add(rec); g.userData.blk = rec; return g;
  }
  // thrown enemies (feel pass): a small enemy ridden through flies up and away spinning, lands and poofs
  throwEnemy(x, z, heading) { const L = this._thrown || (this._thrown = []); let o = L.find(q => !q.on); if (!o) { if (L.length >= 12) return; const m = BLOCKS.husk ? this._blk('husk', 1.25 * FOE_K, 'y', true) : new T.Mesh(new T.BoxGeometry(0.8, 1.2, 0.6), lambert(0x6a5a48)); this.scene.add(m); o = { m }; L.push(o); }
    const s = 14, side = (Math.random() - 0.5) * 6; o.on = true; o.x = x; o.z = z; o.y = heightGround(x, z) + 0.3; o.vx = Math.sin(heading) * s + Math.cos(heading) * side; o.vz = Math.cos(heading) * s - Math.sin(heading) * side; o.vy = 7 + Math.random() * 3; o.rx = (Math.random() - 0.5) * 18; o.rz = (Math.random() - 0.5) * 18; o.ax = 0; o.az = 0; o.m.visible = true; }
  _thrownTick(dt) { for (const o of this._thrown || []) { if (!o.on) continue; o.vy -= 26 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.ax += o.rx * dt; o.az += o.rz * dt; const gy = heightGround(o.x, o.z); if (o.y <= gy && o.vy < 0) { o.on = false; o.m.visible = false; this.fx.burst(o.x, gy + 0.3, o.z, 14, 0xd9b872, 3, 3, 0.3, 0.5, 8); continue; } o.m.position.set(o.x, o.y, o.z); o.m.rotation.set(o.ax, Math.atan2(o.vx, o.vz), o.az); } }
  _blkAnimate(t) { if (!this._blks) return; for (const b of this._blks) { if (!b.g.parent) { this._blks.delete(b); continue; } if (b.mot) continue; if (b.g.visible && b.g.parent.visible !== false) animateBlocks(b.id, b.bg, t + b.ph); } }       // every block actor in the scene, from its baked hints
  // a Pounce or a Dive (the sim sets m.leapX, m.leapZ, m.leapT when it casts one, src/sim/fusion.js): the body goes to the spot and comes back.
  // Pounce: a low leap that lands as the hit lands (leapT s). Dive: it climbs first, then plunges onto the group. After the hit it holds a moment, then springs home.
  // Returns where to draw it this frame, or null when it is not leaping. The sim's own place for it (beside the rider) is never changed.
  _leap(m, ud, x, z, y, g) {
    const key = m.leapT > 0 ? m.leapX + ',' + m.leapZ + ',' + m.leapT : null, now = this.vt;
    if (key && key !== ud.lpKey && m.cd > 0) { ud.lpKey = key; ud.lp = { t0: now, dl: Math.max(0.15, m.leapT), tx: m.leapX, tz: m.leapZ, dive: m.leapT > 0.35, landed: false }; }
    const L = ud.lp; if (!L) return null; const HOLD = 0.14, BACK = 0.32, s = now - L.t0, gyT = heightGround(L.tx, L.tz) + 0.15;
    if (s > L.dl + HOLD + BACK || this.fx.rm_ && s > L.dl) { ud.lp = null; return null; }
    const ease = u => u * u * (3 - 2 * u); let w, lift;
    if (s < L.dl) { const u = s / L.dl;
      if (L.dive) { w = u < 0.55 ? 0.2 * ease(u / 0.55) : 0.2 + 0.8 * ease((u - 0.55) / 0.45); lift = u < 0.55 ? 5.5 * Math.sin(u / 0.55 * Math.PI / 2) : 5.5 * (1 - (u - 0.55) / 0.45) * (1 - (u - 0.55) / 0.45); }       // up first, then the plunge
      else { w = ease(u); lift = Math.sin(Math.PI * u) * 1.5; } }       // a low arc
    else if (s < L.dl + HOLD) { w = 1; lift = 0; if (!L.landed) { L.landed = true; this.fx.burst(L.tx, gyT, L.tz, 8, 0xd8c08a, 2.6, 1.4, 0.22, 0.45, 8); if (L.dive) this.fx.shake(0.06); } }       // it lands: a puff of dust (the hit's own ring and look are the attack's)
    else { const u = (s - L.dl - HOLD) / BACK; w = 1 - ease(u); lift = Math.sin(Math.PI * u) * 1.1; }       // springs home
    return { x: x + (L.tx - x) * w, z: z + (L.tz - z) * w, y: y + (gyT - y) * w + lift };
  }
  _monsterMesh(id, form) {
    let g;
    const size = summonSize(!!FUSIONS[id], form);                      // metres: form 1 / 2 / 3 = 0.5x / 1x / 2x the duelist, Fusions 2x to 3x
    let modelled = true;
    if (!summonReady(id)) { const e = new T.Group(); e.userData.pending = true; e.userData.formIdx = form; e.userData.size = size; this.scene.add(e); return e; }       // its body is still on the way (a few frames): nothing is drawn rather than a stand-in
    let bk = blkSummon(id, form);
    { const F = FUSIONS[id]; if (F && F.from && !F.elder && !(F.baked && bk)) { const M = fusedOf(id); if (M) bk = 'fx_' + id; } }       // a Fusion: one fused body of its two parents' full forms (the lab's v7 body rule)
    if (bk) { g = this._blk(bk, size, 'max', true); if (id === 'ember-wyvern' || id === 'twinflare-tyrant' || id === 'sigil-familiar') g.userData.fly = true; if (id === 'cinder-hatchling' || id === 'rune-apprentice') g.userData.walk = true; }       // the block look: the summon in its own form
    else if (id === 'rune-apprentice') { g = PLACEHOLDER[id](); modelled = false; g.userData.walk = true; this._attachStaff(g, false, size); }
    else if (!PLACEHOLDER[id]) { const e = new T.Group(); e.userData.pending = true; e.userData.formIdx = form; e.userData.size = size; this.scene.add(e); return e; }       // no body yet (a Fusion whose parents are still loading): wait, never throw
    else { modelled = false; g = PLACEHOLDER[id](); if (id === 'ember-wyvern' || id === 'twinflare-tyrant') g.userData.fly = true; if (id === 'cinder-hatchling') g.userData.walk = true; }
    { const F = FUSIONS[id], dl = detailLevel(); if (F && !F.elder && F.rank && g.userData.blk && dl !== 'low') { const dk = 'rd-' + ((F.elements || [])[0] || 'light') + '-' + (dl === 'medium' ? Math.min(F.rank, 3) : F.rank);       // FUS-09 rank dress, in the element of its first layer: none on low detail, and medium caps an Epic at the Super kit (an Epic kit is about 1,700 quads)
      if (BLOCKS[dk]) { const bb = new T.Box3().setFromObject(g), dr = this._blk(dk, Math.max(0.5, bb.max.y - bb.min.y), 'y'); if (dr) { dr.position.y = bb.min.y; g.add(dr); g.userData.dress = dk; } } } }
    g.userData.formIdx = form; g.userData.size = size; g.scale.setScalar(modelled ? 1 : size / 1.4);      // placeholder shapes are about 1.4 m tall at scale 1
    this.scene.add(g); return g;
  }

  // code-built staff in the right hand (the -X hand facing +Z): wood shaft, iron collar with four rivets, blue crystal cube with a cyan spiral rune
  _attachStaff(g, hasModel, bodyH) {
    const staff = new T.Group(), s = hasModel ? g.userData.scale : 1, L = 1.15 * (bodyH || 1.7) / s, u = ((bodyH || 1.7) / 1.7) / s;           // the staff is 1.15 times the figure's height (the crystal top is at most 1.3x), thickness in proportion
    const shaft = new T.Mesh(new T.CylinderGeometry(0.055 * u, 0.065 * u, L, 6), lambert(0x7a4a26)); shaft.position.y = L / 2; staff.add(shaft);
    const collar = new T.Mesh(new T.CylinderGeometry(0.1 * u, 0.1 * u, 0.12 * u, 8), lambert(0x5a5650)); collar.position.y = L; staff.add(collar);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, rv = new T.Mesh(new T.BoxGeometry(0.035 * u, 0.035 * u, 0.035 * u), lambert(0x9a968c)); rv.position.set(Math.cos(a) * 0.105 * u, L, Math.sin(a) * 0.105 * u); staff.add(rv); }
    const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.fillStyle = '#3a6cff'; x.fillRect(0, 0, 16, 16); x.strokeStyle = '#bff8ff'; x.lineWidth = 1; x.beginPath();
    for (let a = 0; a < 12; a += 0.2) { const r = 0.6 + a * 0.55, px = 8 + Math.cos(a) * r, py = 8 + Math.sin(a) * r; if (a === 0) x.moveTo(px, py); else x.lineTo(px, py); } x.stroke();
    const tex = new T.Texture(c); tex.magFilter = tex.minFilter = T.NearestFilter; tex.needsUpdate = true;
    const crystal = new T.Mesh(new T.BoxGeometry(0.3 * u, 0.3 * u, 0.3 * u), [0, 1, 2, 3, 4, 5].map(f => (f === 4 ? new T.MeshBasicMaterial({ map: tex }) : new T.MeshBasicMaterial({ color: 0x3a6cff }))));
    crystal.position.y = L + 0.26 * u; crystal.rotation.y = 0.3; staff.add(crystal);
    const hand = hasModel ? [-0.325, -0.016, -0.008] : [-0.5 / (hasModel ? 1 : 1), 0.5, 0.1];
    staff.position.set(hand[0], hand[1] - 0.0, hand[2]);
    staff.rotation.z = -0.06;
    (g.userData.root || g).add(staff); g.userData.staff = staff; g.userData.crystal = crystal;
    if (hasModel) { const m0 = g.userData.model, minY = m0.min[1], hh = m0.size.y; g.traverse(o => { if (o.isMesh && o.geometry === m0.solid) { const mat = o.material = o.material.clone(); mat.onBeforeCompile = sh => { sh.uniforms.uSwayT = SWAY_T; sh.uniforms.uSwayMin = { value: minY }; sh.uniforms.uSwayH = { value: hh }; sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uSwayT; uniform float uSwayMin; uniform float uSwayH;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float f = 1.0 - (position.y - uSwayMin) / (uSwayH * 0.3); if (f > 0.0) transformed.x += sin(uSwayT * 2.0 + position.y * 6.0) * 0.012 * f; }'); }; mat.needsUpdate = true; } }); g.userData.sway = true; }       // the robe sway runs in the vertex shader from one time uniform: no per-frame vertex loop and no upload
  }

  _specialMesh(sp) {
    const g = new T.Group(), r = sp.radius;
    const own = sp.look && BLOCKS[sp.look] ? sp.look : sp.id && BLOCKS['b-ds-' + sp.id] ? 'b-ds-' + sp.id : sp.kind === 'idol' && sp.twin && sp.x <= sp.twin.x && BLOCKS['b-ds-jackals'] ? 'b-ds-jackals' : null;       // the Twin Jackal Idols: the teal one wears b-ds-jackals, its crimson twin jackalC       /* a Court god and the summon it deals wear their baked looks (sp.look) */       /* a boss's own model (b-ds-<id>, the missing-models batch of 30 Nov); the engine's shared block when it has none */
    const bid = own || (sp.kind === 'idol' && sp.twin && sp.x > sp.twin.x ? 'jackalC' : BLK_SPECIAL[sp.kind]);
    if (bid && BLOCKS[bid]) g.add(this._blk(bid, SCALE.engineRef[sp.kind] || 3.9, 'y', true));       // the block look, built at the engine's reference height (data/scale.js) so the scale below makes the model exactly the boss's size in the sim (it was 5.8, 2.4 and 3.4 against refs of 5.9, 2.3 and 3.9: the warden drew 13% short of its hit size)
    else if (sp.kind === 'warden') {
      const body = new T.Mesh(new T.BoxGeometry(1.8, 2.6, 1.4), lambert(BC.warden.body)); body.position.y = 1.3;
      const head = new T.Mesh(new T.BoxGeometry(0.9, 0.8, 0.9), lambert(BC.warden.head)); head.position.y = 3.0;
      const shield = new T.Mesh(new T.BoxGeometry(2.6, 3.0, 0.3), lambert(BC.warden.shield)); shield.position.set(0, 1.6, 1.0);
      g.add(body, head, shield);
    } else if (sp.kind === 'idol') {
      const body = new T.Mesh(new T.OctahedronGeometry(0.95, 0), lambert(BC.idol.body)); body.position.y = 1.0; body.scale.set(0.8, 1.2, 1.4);
      const e1 = cone(0.18, 0.7, BC.idol.ear), e2 = cone(0.18, 0.7, BC.idol.ear); e1.rotation.x = e2.rotation.x = 0; e1.position.set(-0.3, 2.1, 0.5); e2.position.set(0.3, 2.1, 0.5);
      g.add(body, e1, e2);
    } else {
      const robe = new T.Mesh(new T.ConeGeometry(1.5, 4.2, 7), lambert(BC.pharaoh.robe)); robe.position.y = 2.1;
      const head = new T.Mesh(new T.BoxGeometry(0.9, 1.0, 0.9), lambert(BC.pharaoh.head)); head.position.y = 4.5;
      const crown = new T.Mesh(new T.ConeGeometry(0.7, 0.9, 5), lambert(BC.pharaoh.crown)); crown.position.y = 5.3;
      const blade = new T.Mesh(new T.BoxGeometry(0.2, 0.2, 4.2), lambert(BC.pharaoh.blade)); blade.position.set(1.3, 2.6, 2.0);
      g.add(robe, head, crown, blade);
    }
    g.userData.parts = g.children.slice();
    const ref = SCALE.engineRef[sp.kind === 'idol' ? 'idol' : sp.kind], base = (sp.size || ref) / ref; g.userData.base = base; g.scale.setScalar(base);
    if (sp.role === 'elite' || sp.role === 'captain') {                      // elite rim glow: a slightly larger gold back-face shell behind every part
      for (const part of g.userData.parts) { if (!part.geometry) continue; const rim = new T.Mesh(part.geometry, new T.MeshBasicMaterial({ color: 0xffc94a, side: T.BackSide })); rim.position.copy(part.position); rim.rotation.copy(part.rotation); rim.scale.copy(part.scale).multiplyScalar(1.09); g.add(rim); }
    }
    this.scene.add(g); return g;
  }

  _chestMesh(rich) {       // rich: the better Chest (ITEM-09), the same Chest in its richer palette and a little bigger
    if (BLOCKS.chestCard) { const g = this._blk('chestCard', 1.4 * (rich ? BETTER_CHEST_SCALE : 1), 'max', false); if (rich) richGroup(g); g.userData.seals = []; this.scene.add(g); return g; }       // the block look
    const g = new T.Group(), hx = h => (rich ? richHex(h) : h);
    const b = new T.Mesh(new T.BoxGeometry(1.6, 1.0, 1.1), lambert(hx(0x7a5a3a))); b.position.y = 0.5;
    const lid = new T.Mesh(new T.BoxGeometry(1.7, 0.4, 1.2), lambert(hx(0x9a7a4a))); lid.position.y = 1.2;
    const s1 = new T.Mesh(new T.OctahedronGeometry(0.25, 0), basic(hx(0xe8c56a))), s2 = s1.clone(); s1.position.set(-0.45, 0.8, 0.62); s2.position.set(0.45, 0.8, 0.62);
    g.add(b, lid, s1, s2); g.userData.seals = [s1, s2]; g.scale.setScalar(SCALE.chest * (rich ? BETTER_CHEST_SCALE : 1));        // larger than life so it reads from the gameplay camera
    this.scene.add(g); return g;
  }

  // easeOutBack: the summon pop
  _pop(u) { if (u >= 1) return 1; if (u <= 0) return 0; const c1 = 1.9, c3 = c1 + 1, v = u - 1; return 1 + c3 * v * v * v + c1 * v * v; }

  // a monster mesh has just been made: summon pop, or the form-change moment, or the delayed landing of a Fusion
  _enter(mesh, m, formSwap, g, x, z) {
    const ud = mesh.userData, fx = this.fx, y = mesh.position.y; ud.base = mesh.scale.x; ud.lv = m.level; ud.pulse = -9;
    if (this.fusionAt !== undefined && this.vt - this.fusionAt < 0.6) { ud.born = this.fusionAt + 1.0; ud.shock = 1; return; }
    ud.born = this.vt;
    if (formSwap) { fx.moment('formswap', 'A', { flash: 0.55, shake: 0.3 }); fx.ring(x, y, z, 4, 0xffffff, 0.55); fx.ring(x, y, z, 2.4, 0xffd56a, 0.4); fx.burst(x, y + 0.3, z, 36, 0xffe9a0, 6, 1.6, 0.24, 0.7, 8); }
    else { fx.ring(x, y, z, 2.4, 0xffd56a, 0.5); fx.burst(x, y + 0.3, z, 18, 0xffd56a, 2.5, 1.4, 0.22, 0.7, 8); }
  }
  _shock(ud, x, y, z) {
    const fx = this.fx; ud.shock = 0; fx.moment('arrival', 'A', { flash: 0.65, shake: 0.7 }); fx.ring(x, y, z, 9, 0xffffff, 0.7); fx.ring(x, y, z, 5, 0xffb060, 0.5); fx.burst(x, y + 1, z, 60, 0xfff0c0, 9, 6, 0.32, 0.9, 7); fx.beam(x, y, z, 0xfff0c0, 0.9);
  }

  // ---- Card Riding (code-made motion on the current model): the giant spell card under the feet, and how the rider stands on it
  // the reactive desert's lights: a gold seal over every stone card ground at least once, and a glow on each seal stone lit (warm while the combo is open, bright once its set is done)
  _lit(g, dt) {
    const L = g.rideLit; if (!L) { if (this.litG) this.litG.visible = false; return; }
    if (!this.litG) { this.litG = new T.Group(); this.scene.add(this.litG); this._litVer = -1; this._litGeo = new T.OctahedronGeometry(0.32, 0); this._litM = [new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.55 }), new T.MeshBasicMaterial({ color: 0xffd56a }), new T.MeshBasicMaterial({ color: 0xfff2c0 })]; }
    this.litG.visible = true;
    if (L.ver !== this._litVer) { this._litVer = L.ver; for (const c of this.litG.children.slice()) this.litG.remove(c);
      const add = (x, y, z, m, s) => { const o = new T.Mesh(this._litGeo, m); o.position.set(x, y, z); o.scale.set(s, s * 1.5, s); o.userData.y0 = y; this.litG.add(o); };
      for (const k in L.cards) { const c = L.cards[k]; add(c[0], c[1] + 0.9, c[2], this._litM[2], 1); }
      for (const s of litSeals(g)) add(s[0], s[1] + 2.2, s[2], this._litM[s[3] ? 1 : 0], s[3] ? 0.8 : 0.6); }
    const t = performance.now() / 1000; for (const o of this.litG.children) { o.rotation.y = t * 1.4 + o.position.x; o.position.y = o.userData.y0 + Math.sin(t * 2 + o.position.z) * 0.12; }
  }
  // the park lines' rolling logs (sim toys): a pale beam with gold bands, turning as it rolls
  // the gate arena's five seal stones while the fight is on: a sandstone plinth with a gem, gold once lit
  _arenaSeals(g) { const on = g.big && g.gate && g.gate.state === 'fight'; if (!this._as) { this._as = []; for (let k = 0; k < 5; k++) { const G = new T.Group(), base = new T.Mesh(new T.CylinderGeometry(0.55, 0.75, 1.6, 6), lambert(0xc9a878)), gem = new T.Mesh(new T.OctahedronGeometry(0.34, 0), new T.MeshBasicMaterial({ color: 0x8a7a68 })); base.position.y = 0.5; gem.position.y = 1.65; G.add(base, gem); G.userData.gem = gem; G.visible = false; this.scene.add(G); this._as.push(G); } }
    if (!on) { for (const G of this._as) G.visible = false; return; } const S = arenaSealSpots(g), A = g.arenaSeal; S.forEach((s, k) => { const G = this._as[k]; G.visible = true; G.position.set(s[0], s[1], s[2]); G.userData.gem.material.color.setHex(A && A.lit[k] ? 0xffd56a : 0x8a7a68); G.userData.gem.rotation.y += 0.03; }); }
  _rollers(g) { const L = (g.world && g.world.rollers) || []; if (!this._rl) this._rl = []; while (this._rl.length < L.length) { const G = new T.Group(), M = lambert(0xcbb48a), m = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 5, 8), M); m.rotation.z = Math.PI / 2; G.add(m); for (const s of [-1.6, 1.6]) { const b2 = new T.Mesh(new T.CylinderGeometry(0.53, 0.53, 0.25, 8), lambert(0xe0b24e)); b2.rotation.z = Math.PI / 2; b2.position.x = s; G.add(b2); } this.scene.add(G); this._rl.push(G); }
    const p = g.p; this._rl.forEach((G, i) => { const q = L[i]; if (!q) { G.visible = false; return; } const dx = q.x - p.x, dz = q.z - p.z; G.visible = dx * dx + dz * dz < 260 * 260; if (!G.visible) return; G.position.set(q.x, q.y + 0.45, q.z); G.rotation.order = 'YXZ'; G.rotation.y = Math.atan2(-q.az, q.ax); G.rotation.x = q.spin; }); }
  _board(g, p, px, py, pz, dt) {
    const rd = p.ride && p.ride.on ? p.ride : null;
    if (!this.boardG) { const G = this.boardG = new T.Group(), M = (c, e) => lambert(c, { emissive: e || 0x000000 }), B = (w, h, l, m, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, l), m); o.position.set(0, y, z || 0); G.add(o); return o; };
      // a giant spell card 1.25 m x 2 m: a dark ink rim so it reads on pale sand, a thick gold edge, a bright cream face, a deep art window and a big gold seal
      B(1.34, 0.08, 2.1, M(0x1b1220), 0.04); this._bEdge = B(1.25, 0.14, 2.0, M(0xe0b24e, 0x4a3410), 0.09); this._bFace = B(1.07, 0.03, 1.82, M(0xfff4d8, 0x5a4a2a), 0.17);
      B(0.86, 0.02, 0.98, M(0x23304f, 0x0c1424), 0.19, 0.18);
      const ring = new T.Mesh(new T.TorusGeometry(0.3, 0.055, 4, 18), M(0xffd56a, 0x6a4a10)); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.21, 0.18); G.add(ring);
      const star = new T.Mesh(new T.OctahedronGeometry(0.17, 0), M(0xfff2c0, 0x8a6a20)); star.scale.set(1, 0.3, 1); star.position.set(0, 0.22, 0.18); G.add(star);
      for (const zz of [-0.62, -0.75]) B(0.7, 0.02, 0.05, M(0xe0b24e, 0x3a2a08), 0.19, zz);
      this._bBack = B(1.07, 0.03, 1.82, M(0x7a2a3a, 0x2a0a12), -0.01); B(0.62, 0.02, 1.2, M(0xe0b24e, 0x4a3410), -0.03); B(0.36, 0.025, 0.36, M(0xfff2c0, 0x6a5020), -0.045);       // the card's back: a wine-red back with a gold panel and a light centre, so a flip shows a card, never a black slab
      G.visible = false; this.scene.add(G); this._spinV = 0; }
    const G = this.boardG; G.visible = !!rd && !(g.over && !g.won) && !window.__dsHideRider; if (!rd) { this._blockRide(g, G, null); return; }       // (the menu hides the rider for a duelist not yet won: its place holds a silhouette)
    { const bid = (g.opts && g.opts.board) || 'plain-back'; if (bid !== this._bId && BOARDS[bid]) { this._bId = bid; this._bEdge.material.color.setHex(BOARDS[bid].edge); this._bFace.material.color.setHex(BOARDS[bid].face); } }       // the chosen card back's colours       // (not this.player.visible: the rig hides the stand-in player mesh every frame)
    this._hover = (p.grounded ? 0.38 : 0.3) + 0.05 * Math.sin(this.vt * 2.4); if (p.grounded && !this._wasG && rd.airT === 0) this._landK = 1; this._wasG = p.grounded; if (this._landK > 0) this._landK = Math.max(0, this._landK - (dt || 0.016) / 0.18);       // a flying card: it hovers 0.3 to 0.45 m over the sand with a soft bob; a landing compresses the rider
    const yaw = rd.heading + rd.spin; G.position.set(px, py, pz); G.rotation.order = 'YXZ'; G.rotation.y = yaw;
    const P = this._pose = trickPose(rd);
    { const S = this._cardS || (this._cardS = { roll: 0, pitch: 0, yaw: 0, lift: 0 }), k = Math.min(1, (dt || 0.016) / 0.07);       // the card's held tilts (a grab, a grind, a manual, a wall) ease in and out over about a tenth of a second; a flip or a special turns at its own speed and ends level
      if (rd.flipT > 0 || rd.specialT > 0) { S.roll = S.pitch = S.yaw = 0; S.lift = P.lift; } else { S.roll += (P.roll - S.roll) * k; S.pitch += (P.pitch - S.pitch) * k; S.yaw += (P.yaw - S.yaw) * k; S.lift += (P.lift - S.lift) * k; P.roll = S.roll; P.pitch = S.pitch; P.yaw = S.yaw; P.lift = S.lift; } }
    const Tt = this._surfTilt(g, p, rd, px, py, pz, yaw + P.yaw, dt || 0.016);       // the card and the rider stand square to the ground under them: a bank, a transition, a vertical wall
    G.rotation.y = yaw + P.yaw; G.rotation.x = P.pitch + Tt.x - (rd.loop ? rd.loopTh || 0 : 0); G.rotation.z = P.roll + Tt.z; { const off = 0.02 + this._hover + P.lift; G.position.x += Tt.nx * off; G.position.y += Tt.ny * off; G.position.z += Tt.nz * off; }       // the trick poses (view/trickpose.js): the card turns under the duelist on its own axes for each trick
    if (P.trail) for (let k = 0; k < 3; k++) this.fx.spark(px + (Math.random() - 0.5) * 1.2, py + 0.4 + Math.random() * 1.2, pz + (Math.random() - 0.5) * 1.2, 0, 0.5, 0, Math.random() < 0.5 ? 0xffd56a : 0xfff2c0, 0.22, 0.5);       // a special: the gold card trail
    this._blockRide(g, G, rd);
    { if (!this._sleeves) { this._sleeves = new SleeveView(); G.add(this._sleeves.root); }       // the Sleeves (owner's yes 5 Dec): their four spots on the board, in its own frame (view/sleeves.js)
      const top = this._board3 ? 2.02 : this._bCard && BLOCKS.card ? BLOCKS.card.size.y * this._bCard.root.scale.y / (2.0 / 23) : 2.0, down = Math.max(0.05, G.position.y - heightAt(px, pz));
      this._sleeves.update(g.field && g.field.spells, { dt, top, groundDown: down, beat: window.__dsBeat, reduce: !!window.__dsCalm, op: this.own ? this.own.op : 1 }); }
    if (rd.speed > 13 && !rd.grind && Math.random() < 0.6) { const tx = px - Math.sin(yaw) * 1.05, tz = pz - Math.cos(yaw) * 1.05; this.fx.spark(tx, py + 0.12, tz, 0, 0.1, 0, 0xffd56a, 0.12, 0.22); }       // a thin short gold streak at speed (about a quarter of the old stream, no spread)
    if (rd.grind && Math.random() < 0.45) for (let k = 0; k < 1; k++) this.fx.spark(px + (Math.random() - 0.5) * 0.6, py + 0.1, pz + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 4, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 4, Math.random() < 0.5 ? 0xffd56a : 0xfff2c0, 0.32, 0.45);
  }
  // The ground's tilt under the card, as the pitch and roll that stand a thing with this yaw square to it, and the ground's normal (the card hovers and the rider stands along it, not along the world's up).
  // On an arc (a quarter ridden along its curve) the wall's angle comes from the arc itself, to vertical; elsewhere from the ground 0.6 m either side, to 60 degrees. In the air the tilt eases level, but over a
  // park lip it holds the wall's angle, nose down the wall, so the card leaves a vertical lip and comes back to it without turning in space. Eased over 0.08 s: it never snaps.
  _surfTilt(g, p, rd, x, y, z, yaw, dt) {
    const S = this._tilt || (this._tilt = { gx: 0, gz: 0, x: 0, z: 0, nx: 0, ny: 1, nz: 0 }); let gx = 0, gz = 0;
    const PK = g.map && g.map.world && g.map.world.parks, ps = PK && PK.surface ? PK.surface(p.x, p.z) : null, A = ps && ps.arc;
    if (rd.grind || rd.loop || rd.wall) { gx = 0; gz = 0; }
    else if (!p.grounded) { if (rd.vert && rd.vertPark && rd.vertTan > 0) { gx = -Math.sin(rd.heading) * rd.vertTan; gz = -Math.cos(rd.heading) * rd.vertTan; } }       // (the card's heading over the lip is back down the wall: the wall rises behind it)
    else if (A) { const c = Math.max(0.03, A.cos), t = Math.sqrt(1 - c * c) / c; gx = A.ux * t; gz = A.uz * t; }
    else { const e = 0.6, h = heightAt, dx = (h(p.x + e, p.z) - h(p.x - e, p.z)) / (2 * e), dz = (h(p.x, p.z + e) - h(p.x, p.z - e)) / (2 * e), m = Math.hypot(dx, dz), k = m > 1.73 ? 1.73 / m : 1; if (m < 3) { gx = dx * k; gz = dz * k; } }       // (a step or a wall's foot is not a slope)
    // ease the angle, not the slope (a slope runs to infinity at a vertical wall): the direction and the angle of the lean each follow
    const a1 = Math.atan(Math.hypot(gx, gz)), a0 = Math.hypot(S.gx, S.gz), k = Math.min(1, dt / 0.08), d1 = a1 > 1e-4 ? [gx, gz].map(v => v / Math.hypot(gx, gz)) : [0, 0]; S.gx += (d1[0] * a1 - S.gx) * k; S.gz += (d1[1] * a1 - S.gz) * k; void a0;
    const a = Math.hypot(S.gx, S.gz), ux = a > 1e-5 ? S.gx / a : 0, uz = a > 1e-5 ? S.gz / a : 0, sn = Math.sin(a), cs = Math.cos(a);       // the ground's normal leans away from the way up
    S.nx = -ux * sn; S.ny = cs; S.nz = -uz * sn;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), nf = S.nx * fx + S.nz * fz, nr = S.nx * rx + S.nz * rz;       // the normal in the card's own frame: forward, right
    S.z = Math.asin(Math.max(-1, Math.min(1, -nr))); S.x = Math.atan2(nf, S.ny);       // YXZ: a roll about the card's long axis, then a pitch, puts its up on the normal
    return S;
  }
  // the block look (?blocks=1): Kael riding and the ride card as block models. The card replaces the board's own pieces; the rider follows the board, and the skinned rig is hidden while riding.
  // the one model a duelist is drawn in, riding and on foot: its d2- base look (src/data/court.js riderModel), or the skin it wears once that skin's file is loaded
  _riderId(g) { const lk = window.__dsLook, base = riderModel(g.duelist); return lk && base && lk.startsWith(base + '-') && BLOCKS[lk] ? lk : base; }
  _missingLook(id) { const k = id || '(none)'; if (!this._missLogged) this._missLogged = new Set(); if (this._missLogged.has(k)) return; this._missLogged.add(k); console.warn('duelist model not loaded, a plain stand-in is drawn:', k); }
  _blockRide(g, G, rd) {
    const rid = this._riderId(g);       // the duelist's d2- look, or the skin it wears (the Wardrobe) once its model is loaded
    if (!BLOCKS[rid] || !BLOCKS.card) { if (!BLOCKS[rid]) this._missingLook(rid); return; }       // a model that is not there (not loaded yet, or missing): the plain stand-in is drawn, never an older look and never an error every frame
    if (this._bRide && this._bRide.id !== rid) { this.scene.remove(this._bRide.root); this._bRide = null; }
    if (!this._bCard) { this._bCard = blockGroup(BLOCKS.card); const c = this._bCard.root, m = BLOCKS.card; c.scale.setScalar(2.0 / m.size.z); c.position.y = 0.02; for (const ch of G.children) ch.visible = false; G.add(c); }
    if (!this._bRide) { this._bRide = blockGroup(BLOCKS[rid]); this._bRide.id = rid; this.scene.add(this._bRide.root); for (const n of ['card', 'trail']) if (this._bRide.p[n]) this._bRide.p[n].visible = false; }       // the model's own card and trail are never drawn here: the game draws the one board       // the card scaled to the board's 2 m length; the rider is the duelist's ride model, or its on-foot one
    { const want = boardSpec(g.duelist, window.__dsBoardId), wid = want ? want.id : null;       /* the rider's board (src/view/boards.js) in place of the card, when the board engine is loaded */
      if (this._board3 && this._board3.id !== wid) { G.remove(this._board3.root); try { this._board3.dispose(); } catch (e) { /* gone */ } this._board3 = null; this._bCard.root.visible = true; }
      if (!this._board3 && want) { const b = makeBoard(want, 2.0); if (b) { b.root.position.y = 0.02; G.add(b.root); this._bCard.root.visible = false; this._board3 = b; if (this.onBoard) this.onBoard(b.id); } }
      const B3 = this._board3; if (B3 && rd) { const fl = g.rflow ? (Math.min(5, g.rflow.step || 1) - 1) / 4 : 0, F = g.rflow, ch = F && F.boost !== undefined ? F.boost : 0;
        if (this._landK === 1 && !this._b3Landed) B3.land(this.vt); this._b3Landed = this._landK === 1; B3.update(this.vt, window.__dsBeat || this.vt * 2, fl, ch, window.__dsCalm ? 1 : 0); } }
    const on = G.visible && !!rd, Rr = this._bRide.root; Rr.visible = on; this._bRideOn = on; if (!on) return;
    const B0cast = this._riderMode === 'cast', P = this._pose || trickPose(rd), top = this._board3 ? 0.02 + 2.02 * this._board3.root.scale.y : 0.02 + BLOCKS.card.size.y * this._bCard.root.scale.y, cr = 1 - 0.22 * (P.crouch || 0); if (B0cast) { G.position.y -= P.lift; P.lift = 0; }       /* with a cast pose the card is where the rider is: it never drops away under a flip or rises through the shins in a grab */ { const Tt = this._tilt || { nx: 0, ny: 1, nz: 0 }, off = -P.lift + top + (B0cast ? 0 : P.bodyLift); Rr.position.set(G.position.x + Tt.nx * off, G.position.y + Tt.ny * off, G.position.z + Tt.nz * off); }       /* (the rider stands on the card along the ground's normal) */ Rr.rotation.order = 'YXZ'; { const tr = this._lastBH === undefined ? 0 : (rd.heading - this._lastBH) / Math.max(this._dt || 0.016, 0.004); this._lastBH = rd.heading; const want = Math.max(-0.35, Math.min(0.35, -tr * 0.09)); this._lean = (this._lean || 0) + (want - (this._lean || 0)) * Math.min(1, (this._dt || 0.016) * 9); }       // lean into a carve, up to 20 degrees, eased over about 0.12 s
    // The rider's pose, one owner a frame. Every part starts from rest. Cruising, a duelist with a cast in the animation runtime plays that cast's pose for the
    // ride state on the music's beat (view/motion.js); in a trick, and for a model with no cast, the game's own trick pose is written on the rest pose.
    const B = this._bRide; if (B.rig === undefined) B.rig = makeRiderRig({ root: B.p.root, p: B.p, idle: t => animateBlocks(B.id, B, t), unit: B.model.voxel || 0.06 }, g.duelist);
    const dt = this._dt || 0.016, steer = Math.max(-1, Math.min(1, -(this._lean || 0) / 0.35));
    const ctx = { beat: window.__dsBeat === undefined ? this.vt * 1.4 : window.__dsBeat, bpm: window.__dsBpm || 84, reduce: !!window.__dsCalm, speed: Math.min(1, (rd.speed || 0) / 26), turn: steer, RIDE: { flipTime: RIDE.flipTime, bailT: RIDE.bailT }, hurt: g.p.maxHp ? Math.max(0, 1 - g.p.hp / g.p.maxHp) : 0 };
    { const PKc = g.map && g.map.world && g.map.world.parks, psc = PKc && PKc.surface && g.p.grounded ? PKc.surface(g.p.x, g.p.z) : null; Object.assign(ctx, rideCtx(this._rctx || (this._rctx = {}), g.p, rd, dt, heightAt, psc && psc.arc)); }       // what the body feels of the ride: the press of a transition, the slope, the spin, the time to the landing
    ctx.brake = rd.brake || 0; ctx.stopped = !!rd.stopped; ctx.push = rd.push || 0;       // the brake leaned into, stood still, one push stroke (the sim's)
    let mode = B.rig ? poseRider(B.rig, rd, g.p, this.vt, dt, this._mem || (this._mem = {}), g.duelist, ctx) : null;
    if (!B.rig && !B.oneBoard) { B.oneBoard = true; for (const n of ['card', 'trail']) if (B.p[n]) B.p[n].visible = false; const r0 = B.p.root && B.p.root.userData.rest; if (B.p.card && B.p.legs && r0) r0.pos.y -= B.p.legs.position.y; }       // a model with no cast: its own card and trail are hidden all the same (the game draws the one board) and its soles are put on the board
    if (!mode) { restParts(B.p); animateBlocks(B.id, B, g.t); }
    this._riderMode = mode || 'old';
    const cast = mode === 'cast', sway = cast || rd.grind || rd.manual || rd.flipT > 0 || rd.grabbing ? 0 : Math.sin(this.vt * 1.7) * 0.035, comp = cast ? 0 : (this._landK || 0) * 0.18 + Math.min(1, (rd.crouch || 0) / 0.6) * 0.14;       // the cast has its own landing and ollie crouch
    Rr.scale.y = 1 - comp * 0.9;       /* squashed from the feet, which stay on the card (the root is at the soles) */
    { const yr = rd.heading + rd.spin + (cast ? 0 : P.bodyYaw), Tt = this._tilt, fx = Math.sin(yr), fz = Math.cos(yr), nf = Tt ? Tt.nx * fx + Tt.nz * fz : 0, nr = Tt ? Tt.nx * fz - Tt.nz * fx : 0, tx = Tt ? Math.atan2(nf, Tt.ny) : 0, tz = Tt ? Math.asin(Math.max(-1, Math.min(1, -nr))) : 0;       // the ground's tilt for the rider's own yaw, with the pose's lean on top
      Rr.rotation.set(tx + (cast ? 0 : P.bodyPitch + comp * 0.5), yr, tz + (cast ? 0 : P.bodyRoll + (this._lean || 0) + sway)); }       // a cast pose holds the whole body (its own crouch, lean and trick poses); the card's flips stay the game's (P.roll, P.pitch, P.yaw, P.lift). With no cast pose: the knees give on a landing, the idle sway, the crouch while the ollie charges and the lean into a carve
    if (!cast) for (const n in P.parts) { const pg = B.p[n]; if (pg) for (const ax in P.parts[n]) pg.rotation[ax] = P.parts[n][ax]; }
    { const h = B.p.head, mh = this.menuHead, k = this._mhd;       // the menus: the head turns toward the focused row or tile (main.js frontRiderOn), on top of the pose's own turn; a head the pose left alone this frame first loses last frame's turn
      if (h && k && h.rotation.y === k[2] && h.rotation.x === k[3]) { h.rotation.y -= k[0]; h.rotation.x -= k[1]; }
      if (h && mh) { h.rotation.y += mh[0]; h.rotation.x += mh[1]; this._mhd = [mh[0], mh[1], h.rotation.y, h.rotation.x]; } else this._mhd = null; }
  }
  // a one-shot on the rider (the hit when hurt): it plays once from its own beat, over the cruise
  riderShot(clip) { const g = this._g, rd = g && g.p && g.p.ride; if (!rd || !this._bRideOn) return false; return riderShot(rd, this._mem || (this._mem = {}), g.duelist, clip, { beat: window.__dsBeat || 0 }); }
  update(g, a, cam, head, dt) {
    this._dt = dt; this._g = g;
    dt = dt || 0.016; this.vt += dt;
    const d = this.d, p = g.p, e = g.en, t = g.t, fx = this.fx;
    if (this.fusionAt !== undefined && this.vt - this.fusionAt > 1.8) { this.fusionAt = undefined; }
    // hide anything standing between the camera and the duelist's head, or right at the camera
    const sx = head.x - cam.x, sy = head.y - cam.y, sz = head.z - cam.z, sl2 = sx * sx + sy * sy + sz * sz || 1;
    const blocked = (x, y, z, r, near) => {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z; let u = (dx * sx + dy * sy + dz * sz) / sl2; const nr = near || 3;
      if (dx * dx + dy * dy + dz * dz < nr * nr) return true;       // anything right at the camera hides (a big body within its own size of the lens never fills the screen)
      if (u < -0.02 || u > 0.97) return false;
      if (u > 0.84) return false;                                // enemies right at the duelist stay visible
      u = Math.max(0, u); const qx = dx - sx * u, qy = dy - sy * u, qz = dz - sz * u;
      return qx * qx + qy * qy + qz * qz < r * r;
    };

    // duelist
    const px = pl(p.px, p.x, a), py = pl(p.py, p.y, a), pz = pl(p.pz, p.z, a);
    this.player.position.set(px, py, pz);
    { const want = turnLerp(p.pface, p.face, a); if (this._by === undefined || g.t < 0.1) this._by = want; let d = want - this._by; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); this._by += Math.max(-1, Math.min(1, d)) * Math.min(1, dt * 14) * (Math.abs(d) > 0.02 ? 1 : 0) + (Math.abs(d) <= 0.02 ? d : 0); this.player.rotation.y = this._by; }       // the body turns to the move direction over about 0.1 s, never a snap
    this.player.userData.body.scale.y = p.sliding ? 0.55 : 1; this.player.rotation.x = p.sliding ? -0.5 : 0;
    this.player.visible = !(g.over && !g.won); this.player.scale.setScalar(g.oaths.small ? 0.5 : 1);                 // Small Oath: half size
    this._board(g, p, px, py, pz, dt); if (this._bRideOn) this.player.visible = false;
    { const id = this._riderId(g), M = BLOCKS[id], on = !!M && !this._bRideOn && !(g.over && !g.won); if (M && !this._bFoot) { this._bFoot = {}; } let F = this._bFoot && this._bFoot[id]; if (M && !F) { F = this._bFoot[id] = this._blk(id, 1.8, 'y', false); this.scene.add(F); }
      if (this._bFoot) for (const k in this._bFoot) this._bFoot[k].visible = on && k === id;
      if (on) { F.position.copy(this.player.position); F.rotation.y = this.player.rotation.y; F.scale.setScalar(g.oaths.small ? 0.5 : 1); this.player.visible = false; } }       // the block look on foot
    this._lit(g, dt); this._rollers(g); this._arenaSeals(g);
    {   // lean into movement, landing squash, dash trail, slide dust
      const ud = this.player.userData, lean = ud.lean, sp = Math.sqrt((p.vx || 0) * (p.vx || 0) + (p.vz || 0) * (p.vz || 0));
      const want = p.sliding || fx.rm_ ? 0 : Math.min(0.28, sp * 0.03);
      lean.rotation.x += (want - lean.rotation.x) * Math.min(1, dt * 12);
      if (!p.grounded) this._pvy = p.vy;
      if (p.grounded && !this._pg && this._pvy < -5) { ud.squash = 0.16; fx.burst(px, py + 0.1, pz, 8, 0xd8c08a, 2.2, 1.2, 0.22, 0.5, 6); if (this._pvy < -9) { fx.shake(Math.min(0.22, -this._pvy * 0.012)); fx.ring(px, py + 0.05, pz, 1.3, 0xd8c08a, 0.18); fx.burst(px, py + 0.1, pz, 14, 0xd8c08a, 3.2, 1.6, 0.3, 0.6, 8); } }       // a heavy landing kicks the camera and throws a ring of dust
      if (p.dashT > 0 && !this._pd) { fx.shake(0.07); }       // dash start
      this._pd = p.dashT > 0;
      this._pg = p.grounded;
      if (ud.squash > 0) { ud.squash = Math.max(0, ud.squash - dt); const k = ud.squash / 0.16 * 0.28; lean.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5); } else if (lean.scale.y !== 1) lean.scale.set(1, 1, 1);
      if (p.dashT > 0) for (let k = 0; k < 2; k++) fx.spark(px + (Math.random() - 0.5) * 0.4, py + 0.4 + Math.random() * 1.0, pz + (Math.random() - 0.5) * 0.4, 0, 0.3, 0, 0x9fe8ff, 0.4, 0.3);
      else if (p.sliding && Math.random() < 0.7) fx.spark(px, py + 0.1, pz, (Math.random() - 0.5) * 2, 0.8 + Math.random(), (Math.random() - 0.5) * 2, 0xc9b184, 0.25, 0.4);
    }

    // monsters on the field
    const live = this._live || (this._live = new Set()); live.clear();
    const tuneHit = (this.tune || 0) > 0.55 && (this._tuneWas || 0) <= 0.55; this._tuneWas = this.tune || 0;       // a note of the tune: each summon sheds a few sparks of its element, so they sing with the melody (main.js sets tune from musicAccents)
    const shd = kitShades(g), drawList = (g.ghosts && g.ghosts.length) || shd.length ? g.field.monsters.concat(g.ghosts || [], shd.map(s => s.m)) : g.field.monsters;       // (g.ghosts: Molting Stone's copies, drawn as their card; Corvin's shades: a summon that left fights on, src/sim/kits.js)
    drawList.forEach((m, k) => {
      if (!m) return; live.add(m);
      let mesh = this.monsters.get(m); const form = formOf(m.id, m.level);
      let formSwap = false;
      if (mesh && mesh.userData.pending && summonReady(m.id)) { this.scene.remove(mesh); mesh = null; }       // its body has arrived
      if (mesh && mesh.userData.formIdx !== form) { this.scene.remove(mesh); mesh = null; formSwap = true; }          // crossing level 5 or 10 swaps the model
      const lg = m.lunge > 0 ? Math.sin(Math.PI * (1 - m.lunge / 0.22)) * 1.6 * (m.lungeK || 1) : 0; let x = pl(m.px, m.x, a) + (m.lungeX || 0) * lg, z = pl(m.pz, m.z, a) + (m.lungeZ || 0) * lg;       // a Fusion's claws: the summon lunges 1.6 m at what it swipes, then springs back
      if (!mesh) { mesh = this._monsterMesh(m.id, form); this.monsters.set(m, mesh); mesh.position.set(x, heightGround(x, z), z); this._enter(mesh, m, formSwap, g, x, z); }
      let y = pl(m.py, m.y, a);
      const ud = mesh.userData;
      { const L = this._leap(m, ud, pl(m.px, m.x, a), pl(m.pz, m.z, a), y, g); if (L) { x = L.x; z = L.z; y = L.y; } }       // a Pounce or a Dive: the body goes to the spot and back
      if (ud.walk) y = heightGround(x, z) + Math.abs(Math.sin(t * 7 + k)) * 0.08;      // the Hatchling walks beside you
      else y += 0;
      mesh.position.set(x, y, z);
      const tgt = g.faceOf[m.id];
      const mv = Math.hypot(m.vx || 0, m.vz || 0); let wantFace;
      // where it looks (owner, 4 Dec: "summons just face the same directions, no life to them"): at what it fights; else at the nearest enemy it can see; else, on the move, down its path with a glance to its own side;
      // else, at rest, it looks around on its own clock, and now and then back at its duelist. Each summon has its own phase (k), so no two turn together.
      if (tgt !== undefined && t - (g.faceT || 0) < 0.6) wantFace = tgt;
      else if (m.tgt >= 0 && g.en.alive[m.tgt]) wantFace = Math.atan2(g.en.x[m.tgt] - x, g.en.z[m.tgt] - z);
      else { const ni = g.nearest ? g.nearest(x, z, 45) : -1, ph = k * 2.39;
        if (ni >= 0) wantFace = Math.atan2(g.en.x[ni] - x, g.en.z[ni] - z);
        else if (mv > 1.5) wantFace = Math.atan2(m.vx, m.vz) + (k % 2 ? -1 : 1) * 0.35 + Math.sin(t * 0.7 + ph) * 0.45;
        else { const cyc = (t * 0.11 + k * 0.37) % 1; wantFace = cyc > 0.82 ? Math.atan2(p.x - x, p.z - z) : Math.atan2(p.x - x, p.z - z) + Math.PI + Math.sin(t * 0.43 + ph) * 1.1 + Math.sin(t * 0.17 + ph * 1.7) * 0.6; } }
      mesh.rotation.y = turnLerp(mesh.rotation.y, wantFace, 0.2);
      if (ud.crit) {                                                        // a rigged creature plays its own clips: arrive when summoned, attack when its cooldown restarts, else it hovers
        let trig = null; if (!ud.arrived && this.vt >= ud.born) { ud.arrived = true; trig = 'arrive'; }
        if (m.cd > (m._lastCdV || 0) + 0.2) trig = 'attack';
        ud.crit.update('fly', dt, trig);
      }
      if (ud.fly) { const hv = mv > 1.5 ? Math.atan2(m.vx, m.vz) : (ud.hv || 0), tr = dt > 0 ? Math.atan2(Math.sin(hv - (ud.hv || 0)), Math.cos(hv - (ud.hv || 0))) / dt : 0; ud.hv = hv; ud.bank = (ud.bank || 0) + (Math.max(-0.55, Math.min(0.55, -tr * 0.12)) - (ud.bank || 0)) * Math.min(1, dt * 6); mesh.rotation.z = Math.sin(t * 5 + k) * 0.18 * (fx.rm_ ? 0.5 : 1) + ud.bank; mesh.rotation.x = Math.sin(t * 3.3 + k) * 0.08 + Math.min(0.3, mv * 0.018); mesh.position.y += Math.sin(t * 4 + k) * 0.08; }       // a flyer banks into its turns and dips its nose as it speeds up
      if (ud.walk) mesh.rotation.z = Math.sin(t * 7 + k) * 0.06;
      if (!ud.fly && !ud.walk && !ud.crit) {       // every other body is alive too: it rides the air with its own slow bob, leans into its run, rolls into its turns, and shakes itself now and then
        const hv = mesh.rotation.y, tr = dt > 0 ? Math.atan2(Math.sin(hv - (ud.hv === undefined ? hv : ud.hv)), Math.cos(hv - (ud.hv === undefined ? hv : ud.hv))) / dt : 0; ud.hv = hv;
        ud.bank = (ud.bank || 0) + (Math.max(-0.3, Math.min(0.3, -tr * 0.07)) - (ud.bank || 0)) * Math.min(1, dt * 5);
        const sz = ud.size || 1.4, calm = fx.rm_ ? 0.4 : 1, hop = (t * 0.19 + k * 0.41) % 1, sh = hop < 0.09 ? Math.sin(hop / 0.09 * Math.PI) : 0;       // a short shake about every 5 s, each on its own clock
        mesh.rotation.z = (Math.sin(t * 1.3 + k * 1.9) * 0.035 + Math.sin(t * 22) * 0.05 * sh) * calm + ud.bank;
        mesh.rotation.x = Math.sin(t * 1.1 + k * 2.7) * 0.03 * calm + Math.min(0.2, mv * 0.012);
        mesh.position.y += (Math.sin(t * 1.7 + k * 2.1) * 0.05 + sh * 0.06) * sz * calm; ud.breathe = 1 + Math.sin(t * 2.3 + k * 1.3) * 0.018 * calm;
      }
      if (tuneHit) { const D = MONSTERS[m.id] || FUSIONS[m.id], el = D && D.elements && D.elements[0], hx = el && RAMP[el] ? ownColour(el) : 0xf3e3c2, sz = (mesh.userData.size || 1.4); for (let q = 0; q < 4; q++) { const an = q * 1.5708 + t; fx.spark(x + Math.cos(an) * sz * 0.5, y + sz * (0.4 + 0.2 * q), z + Math.sin(an) * sz * 0.5, Math.cos(an) * 0.8, 1.2, Math.sin(an) * 0.8, hx, 0.22, 0.45); } }
      if (ud.blk && ud.mot === undefined) ud.mot = rigSummon(mesh, m.id);       // (once: null when the body has no parts or the runtime is off)
      const beatNow = window.__dsBeat === undefined ? this.vt * 1.4 : window.__dsBeat;
      if (m.cd > (m._lastCdV || 0) + 0.2) { m._atkAt = t; if (ud.breath) this._breath(mesh, m, g); if (ud.mot) summonAttack(ud.mot, beatNow); }
      if (ud.mot) poseSummon(ud.mot, t, dt, beatNow, window.__dsBpm || 84, !!window.__dsCalm);
      m._lastCdV = m.cd;
      if (ud.glow) { const per = ud.glowPeriod || 1.6, lo = ud.glowPeriod ? 0.6 : 0.7, atk = t - (m._atkAt || -9) < 0.3 ? 0.5 : 0; ud.glow.material.color.setRGB(1, 0.45, 0.1).multiplyScalar(Math.min(1.5, lo + (1 - lo) * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 / per)) + atk)); }
      if (ud.staff) {                                                   // idle bob, robe sway, staff raises on cast
        const cast = t - (g.castAt || -9) < 0.3; ud.staff.rotation.x = cast ? -0.7 : 0; mesh.position.y += Math.sin(t * Math.PI * 2 * 0.6) * 0.02;
        if (ud.sway) SWAY_T.value = t;
      }
      if (ud.puffs) this._emitPuffs(mesh, m, g);
      // summon pop, attack squash and stretch, level-up pulse
      const su = this._pop((this.vt - ud.born) / 0.45); mesh.visible = this.vt >= ud.born && !blocked(x, y + ud.size * 0.5, z, ud.size * 0.5);      // a big summon never hides the duelist
      if (ud.shock && this.vt >= ud.born) this._shock(ud, x, y, z);
      let sxz = 1, sy = ud.breathe || 1; const as = t - (m._atkAt || -9);
      if (as >= 0 && as < 0.1) { const k = 1 - as / 0.1; sxz = 1 + 0.14 * k; sy = 1 - 0.16 * k; } else if (as >= 0.1 && as < 0.22) { const k = 1 - (as - 0.1) / 0.12; sxz = 1 - 0.08 * k; sy = 1 + 0.12 * k; }
      if (m.level > ud.lv) { ud.lv = m.level; ud.pulse = this.vt; fx.ring(x, y, z, 2.6, 0xc9a3ff, 0.45); fx.burst(x, y + 0.3, z, 14, 0xd9b8ff, 2, 1.3, 0.2, 0.6, 8); }
      const pu = this.vt - ud.pulse; if (pu >= 0 && pu < 0.35) { const k = Math.sin(pu / 0.35 * Math.PI) * 0.18; sxz += k; sy += k; }
      if (fx.rm_) { sxz = 1; sy = 1; }
      if (m.shadeT > 0) this._shade(mesh, m.shadeT);       /* Corvin's Last Rites: the summon's own body, see-through violet, fading in its last 0.6 s */
      const half = (g.oaths.small ? 0.5 : 1) * (m.colossus ? 1.5 : 1) * (m.ghost ? 0.85 : 1);       // Colossus Collar's Giant; a molted copy a little smaller
      mesh.scale.set(ud.base * sxz * su * half, ud.base * sy * su * half, ud.base * sxz * su * half);
    });
    for (const [m, mesh] of this.monsters) if (!live.has(m)) {
      this.monsters.delete(m);
      if (this.fusionAt !== undefined && this.vt - this.fusionAt < 0.6) { mesh.userData.g0 = this.vt; mesh.userData.sx = mesh.position.x; mesh.userData.sz = mesh.position.z; this.ghosts.push(mesh); this._ghostFresh = true; }
      else this.scene.remove(mesh);
    }
    this._updateGhosts();
    this._updatePuffs(g.t, cam); this._updateFlames(g.t);

    // Toll Shades
    { let n = 0; const sk = SCALE.shade.h / 3.4;
      for (const s of g.shades) {
        const x = pl(s.px, s.x, a), y = lerp(s.py, s.y, a), z = pl(s.pz, s.z, a), age = g.t - s.born, rise = Math.min(1, age / 0.7), bob = Math.sin(t * 2 + n) * 0.15;
        d.position.set(x, y + 1.5 * sk * rise - (1 - rise) * 2, z); d.rotation.set(0, s.face, 0); d.scale.set(sk, sk * rise, sk); d.updateMatrix(); this.shadeBody.setMatrixAt(n, d.matrix);
        d.position.set(x, y + 3.2 * sk * rise + bob * 0.3 - (1 - rise) * 2, z); d.scale.set(sk, sk * rise, sk); d.updateMatrix(); this.shadeHood.setMatrixAt(n, d.matrix);
        d.position.set(x + Math.sin(s.face) * 0.35 * sk, y + 2.9 * sk * rise + bob * 0.3 - (1 - rise) * 2, z + Math.cos(s.face) * 0.35 * sk); d.scale.set(sk, sk, sk); d.updateMatrix(); this.shadeEye.setMatrixAt(n, d.matrix);
        d.position.set(x - Math.cos(s.face) * 0.95 * sk, y + 1.5 * sk * rise + Math.sin(t * 5 + n) * 0.08 - (1 - rise) * 2, z + Math.sin(s.face) * 0.95 * sk); d.rotation.set(0, s.face, Math.sin(t * 5 + n) * 0.5); d.scale.set(sk, sk, sk); d.updateMatrix(); this.shadeBell.setMatrixAt(n, d.matrix);
        if (Math.random() < dt * 1.5) fx.spark(x, y + 2.5, z, 0, 0.6, 0, 0xc07bff, 0.18, 0.6);
        n++;
      }
      for (const mm of [this.shadeBody, this.shadeHood, this.shadeEye, this.shadeBell]) { mm.count = this._blockShade && mm !== this.shadeBody ? 0 : n; mm.instanceMatrix.needsUpdate = true; }
    }
    // swarm
    if (this._swT) this._swT.value = t; this._blkAnimate(t); this._thrownTick(dt);       // the block swarm's swing clock
    // only the bodies the camera can see are drawn: an instanced kind draws every instance it is given, so a crowd behind the camera cost its full triangles twice (body and hull) every frame
    // (300 husks behind the rider: about 0.9 million triangles for one on screen). The sphere is the body's own at its largest scale, swell and hit stretch, plus 1.5 m for the walk and the camera's shake.
    const camO = this.ownCtx && this.ownCtx.camera, cullF = camO && !window.__dsSky ? this._cullF || (this._cullF = new T.Frustum()) : null, cS = this._cullS || (this._cullS = new T.Sphere());
    if (cullF) { camO.updateMatrixWorld(); const m = this._cullM || (this._cullM = new T.Matrix4()); m.multiplyMatrices(camO.projectionMatrix, camO.matrixWorldInverse); cullF.setFromProjectionMatrix(m); }
    if (e.bearer && this._bearerKind < 0) this._fitBearers();
    this.lastEn = e; let nearN = 0; this._dustBudget = 4; const counts = this._counts || (this._counts = this.kinds.map(() => 0)); counts.fill(0); for (const kk of this.kinds) { kk.fxNow = false; kk.cs = 0; kk.fs = 0; } const mc = this._mc || (this._mc = { n: 0 }); mc.n = 0; let cc = 0;
    for (let i = 0; i < e.max; i++) {
      if (!e.alive[i]) { this._wasSwarm[i] = 0; continue; }
      { const rl = this._relo || (this._relo = new Uint8Array(e.max)); if (e.relo && rl[i] !== e.relo[i]) { rl[i] = e.relo[i]; this._wasSwarm[i] = 0; } }       /* put somewhere new: it climbs out of the sand there */
      if (!this._wasSwarm[i]) { this._wasSwarm[i] = 1; this.spawnAge[i] = 0; if (this._dustBudget > 0) { this._dustBudget--; const fd = (e.x[i] - px) * (e.x[i] - px) + (e.z[i] - pz) * (e.z[i] - pz) > 1600; fx.burst(e.x[i], e.y[i] + 0.15, e.z[i], fd ? 9 : 6, 0xc9a874, fd ? 2.6 : 1.8, fd ? 4.5 : 2.6, fd ? 0.55 : 0.28, 0.8, 5); } }       // the sand bursts where it climbs out: a taller, chunkier plume far away so the eye reads it as a spawn, not a pop
      this.spawnAge[i] += dt; const sage = this.spawnAge[i], rise = sage < 0.8 ? 1 - (sage / 0.8) * (2 - sage / 0.8) : 0;       // owner, 29 Nov: the 0.35 s rise read as things popping in. It now climbs out of the sand over 0.8 s, easing out
      const x = pl(e.px[i], e.x[i], a), y = pl(e.py[i], e.y[i], a), z = pl(e.pz[i], e.z[i], a);
      let ki = e.bearer && e.bearer[i] && this._bearerKind >= 0 ? this._bearerKind : e.kind[i]; { const k0 = this.kinds[ki]; if (k0.farIdx !== undefined) { const fs = this._farSt || (this._farSt = new Uint8Array(e.max)), d2 = (x - px) * (x - px) + (z - pz) * (z - pz); if (sage < 0.02) fs[i] = d2 > 1024 ? 1 : 0; else if (d2 > 1225) fs[i] = 1; else if (d2 < 841) fs[i] = 0; if (fs[i]) ki = k0.farIdx; } }       // block look: the half-detail copy beyond about 32 m, with a 29 to 35 m band so a body walking along the line never flickers between the two
      const k = this.kinds[ki], K = k.K, n = counts[ki];
      { const ddx = x - px, ddz = z - pz; if (ddx * ddx + ddz * ddz < 20) nearN++; }
      if (blocked(x, y + 0.9, z, 2.4, 3 + (K.radius || 0.5) * 4 * (e.size[i] || 1))) continue;
      if (cullF) { const s0 = K.id === 5 ? SC_SCARAB : K.scale, m0 = Math.max(s0[0], s0[1], s0[2]) * (e.size[i] || 1) * 1.25; cS.center.set(x, y + kindLift(K) + k.bsY * m0, z); cS.radius = k.bsR * m0 + 1.5; if (!cullF.intersectsSphere(cS)) continue; }
      const hit = e.flash[i] > 0; let bob; if (K.fly) bob = Math.sin(t * 9 + i) * 0.08; else { const bp = this._bp || (this._bp = new Float32Array(e.max * 3)), j3 = i * 3; if (sage < 0.02) { bp[j3] = i; bp[j3 + 1] = x; bp[j3 + 2] = z; } const spd = Math.min(14, Math.hypot(x - bp[j3 + 1], z - bp[j3 + 2]) / Math.max(dt, 0.004)); bp[j3 + 1] = x; bp[j3 + 2] = z; bp[j3] += spd / 1.3 * dt * Math.PI; bob = Math.abs(Math.sin(bp[j3])) * (K.id === 0 ? 0.04 : 0.15) * Math.min(1, spd / 1.5); }       // the hop follows ground speed (one hop per 1.3 m), and stops when the enemy stands
      let sc = K.scale, pulse = 1; if (K.id === 5) sc = SC_SCARAB;       // the Tomb Scarab is drawn 1.3x so it can be picked out of a crowd (the sim hitbox is unchanged)
      if (K.id === 4 && e.st[i] === 1) pulse = 1 + 0.25 * Math.sin(t * 30);                        // Sand Bloat swelling before it bursts
      const face = turnLerp(e.pface[i], e.face[i], a);
      const grow = 1 - rise * 0.6;
      let sunk = 0; if (K.rule) {       // the desert rules' tells (sim/desert.js)
        if (K.rule === 'burrow' && e.st[i] !== 1) { sunk = K.scale[1] * 1.25 * 0.8; if (Math.random() < dt * 10) fx.burst(x, y + 0.1, z, 2, 0xc9a874, 1.4, 1.2, 0.2, 0.45, 5); }       // a moving ripple in the sand
        else if (K.rule === 'heal' && !(e.burn[i] > 0) && Math.random() < dt * 8) fx.burst(x, y + 1.8, z, 1, 0x6fd08a, 0.4, 0.9, 0.32, 1.0, -0.4);       // green smoke trail
        else if (K.rule === 'thief' && e.loot[i] > 0 && Math.random() < dt * 12) fx.burst(x, y + 0.3, z, 1, 0xffd23f, 0.5, 0.6, 0.14, 0.6, 4);       // a gold trail behind what it stole
      }
      d.position.set(x, y + kindLift(K) + bob - rise * 1.7 - sunk, z); d.rotation.set(hit && !fx.rm_ ? 0.32 : 0, face, 0);
      const mgs = e.size[i];                                                    // merged past the cap: bigger, up to 1.5x
      d.scale.set(sc[0] * pulse * grow * mgs * (hit ? 1.2 : 1), sc[1] * pulse * grow * mgs * (hit ? 0.85 : 1), sc[2] * pulse * grow * mgs * (hit ? 1.2 : 1)); d.updateMatrix();
      k.body.setMatrixAt(n, d.matrix); k.body.setColorAt(n, hit ? this._flashCol(i, e.ace[i] ? this.aceCol : k.base, k.boost) : (e.ace[i] ? this.aceCol : k.base)); if (hit) k.cs += (n + 1) * (7 + this.hitRow[i] + 3); else { this.hitRow[i] = -1; if (e.ace[i]) k.cs += (n + 1) * 3; }
      if (K.rule === 'resist' && !hit && e.xS[i]) { const tc = this._tc || (this._tc = new T.Color()); tc.setHex(ELEMENT_COLOR[e.xS[i] - 1]); k.body.setColorAt(n, tc); k.cs += (n + 1) * (11 + e.xS[i]); }       // the totem glows its element
      { const bn = Math.max(e.burn[i], this.fuseBurn ? this.fuseBurn[i] : 0); let bf = 0;       /* fuseBurn: the rule's fire status (src/view/fusionfx.js) */ if (bn > 0) { if (this.burnMax[i] < bn) this.burnMax[i] = bn; const bm = this.burnMax[i]; bf = Math.max(0.02, Math.min(1, (bm - bn) / 0.4 + 0.02, bn / (0.35 * bm))); } else this.burnMax[i] = 0;
        let ar = 0; if (this.arcT[i] > 0) { this.arcT[i] -= dt; ar = 1; } const fa = k.fxArr, o3 = n * 4, lc = this.labStatus[i]; fa[o3] = bf; fa[o3 + 1] = ar; fa[o3 + 2] = (i * 0.6180339) % 1; fa[o3 + 3] = lc; k.fs += (n + 1) * (bf * 13 + ar * 7 + lc * 3); if (bf > 0 || ar > 0 || lc > 0) k.fxNow = true; }
      if (k.eye) {
        d.position.set(x + Math.sin(face) * 0.62 * sc[0], y + 1.05 * FOE_K + bob, z + Math.cos(face) * 0.62 * sc[0]); d.scale.set(1, 1, 1); d.updateMatrix(); k.eye.setMatrixAt(n, d.matrix);
      }
      counts[ki]++;
      if (e.ace[i] && cc < 24) { d.position.set(x, y + 2.1 * mgs + 0.35 + Math.sin(t * 3 + i) * 0.06, z); d.rotation.set(0.12 * Math.sin(t * 2 + i), t * 0.9 + i, 0); d.scale.setScalar(Math.max(1, mgs * 0.9)); d.updateMatrix(); this.crests.setMatrixAt(cc++, d.matrix); }
      if (e.mark[i] > 0) { d.position.set(x, y + 2.3 + Math.sin(t * 4) * 0.1, z); d.rotation.set(0, t * 3, 0); d.scale.set(1, 1.4, 1); d.updateMatrix(); this.marks.setMatrixAt(mc.n++, d.matrix); }
    }
    this._nearN = nearN; this._pops(dt, counts); this._corpses(dt, counts); if (this._hits) this._hits.length = 0;
    this.kinds.forEach((k, i) => { k.body.count = counts[i]; k.out.count = counts[i]; k.body.instanceMatrix.needsUpdate = true; if (k.cs !== k.csPrev || counts[i] !== k.cPrev) k.body.instanceColor.needsUpdate = true; k.csPrev = k.cs; k.cPrev = counts[i]; { const a = k.body.geometry.attributes.aFx; if ((k.fxNow || k.fxPrev) && (k.fs !== k.fsPrev || counts[i] !== k.fcPrev || k.fxNow !== k.fxPrev)) { a.updateRange.offset = 0; a.updateRange.count = counts[i] * 4; a.needsUpdate = true; } k.fsPrev = k.fs; k.fcPrev = counts[i]; k.fxPrev = k.fxNow; } if (k.eye) { k.eye.count = counts[i]; k.eye.instanceMatrix.needsUpdate = true; } });
    this.marks.count = mc.n; this.marks.instanceMatrix.needsUpdate = true; this.crests.count = cc; this.crests.instanceMatrix.needsUpdate = true;

    // elites and the boss
    const spLive = this._spLive || (this._spLive = new Set()); spLive.clear();
    for (const sp of g.sp) {
      if (!sp.alive) continue; spLive.add(sp);
      let mesh = this.specials.get(sp); if (!mesh && sp.look && !BLOCKS[sp.look] && !sp.park) continue;       /* (a park's elite or guardian whose figure has no model of its own is drawn as its engine's own: never left undrawn) */       /* a Court look still loading: nothing is drawn until it is there, never a stand-in */
      if (!mesh) { mesh = this._specialMesh(sp); mesh.traverse(o => { if (o.material && !o.material._seeActor) { o.material._seeActor = true; seeActor(o.material); } }); this.specials.set(sp, mesh); mesh.userData.born = this.vt; fx.ring(sp.x, sp.y, sp.z, 5, 0xe8b84a, 0.7); fx.burst(sp.x, sp.y + 1, sp.z, 24, 0xe8b84a, 4, 6, 0.3, 0.8, 6); fx.moment('special', 'B', { shake: 0.25 }); }
      mesh.scale.setScalar((0.3 + 0.7 * this._pop((this.vt - mesh.userData.born) / 0.6)) * mesh.userData.base);
      const x = pl(sp.px, sp.x, a), y = pl(sp.py, sp.y, a), z = pl(sp.pz, sp.z, a);
      mesh.position.set(x, y, z); mesh.rotation.y = turnLerp(sp.pface, sp.face, a);
      mesh.rotation.z = sp.dead ? Math.PI / 2 : 0; mesh.position.y = y + (sp.dead ? 0.8 : 0);
      mesh.userData.parts.forEach(m => { if (m.material && m.material.color) m.material.emissive = sp.flash > 0 ? this._white : this._black; });
      if (sp.role === 'elite' && !sp.dead) {       /* ENEMY-10: every elite wears a crown, floating just over its head and turning slowly; sized to the body, never a label */
        let cr = this.spCrowns.get(sp); if (!cr) { const k = mesh.scale.x || 1, bb = new T.Box3().setFromObject(mesh), top = (bb.max.y - mesh.position.y) / k; cr = new T.Mesh(crownGeometry(), this._crownMat); cr.frustumCulled = false; cr.userData.top = isFinite(top) && top > 0.5 ? top : 2; cr.userData.s = Math.max(1, Math.min(2.4, cr.userData.top / 2.2)); this.scene.add(cr); this.spCrowns.set(sp, cr); }
        const k = mesh.scale.x || 1; cr.visible = mesh.visible !== false; cr.position.set(x, mesh.position.y + cr.userData.top * k + 0.3 + Math.sin(t * 3) * 0.06, z); cr.rotation.set(0.12 * Math.sin(t * 2), t * 0.9, 0); cr.scale.setScalar(cr.userData.s * Math.min(1, k / (mesh.userData.base || 1)));
      } else if (this.spCrowns.has(sp)) { this.scene.remove(this.spCrowns.get(sp)); this.spCrowns.delete(sp); }
    }
    for (const [sp, mesh] of this.specials) if (!spLive.has(sp)) { this.scene.remove(mesh); this.specials.delete(sp); }
    for (const [sp, cr] of this.spCrowns) if (!spLive.has(sp)) { this.scene.remove(cr); this.spCrowns.delete(sp); }

    // chests
    const chLive = this._chLive || (this._chLive = new Set()); chLive.clear();
    for (const c of g.chests) { if (c.open) continue; chLive.add(c); let m = this.chests.get(c); if (!m) { m = this._chestMesh(c.kind !== 'reactor' && isBetterChest(c)); if (c.kind === 'reactor') { m.traverse(o => { if (o.material && o.material.color) { o.material = o.material.clone(); o.material.color.setHex(0xb26bff); if (o.material.emissive) o.material.emissive.setHex(0x3a1560); } }); m.scale.multiplyScalar(1.25); m.userData.reactor = true; } { const col = lightColumn(11, 0.26, c.kind === 'reactor' ? 0xb26bff : 0xffd27a); col.scale.setScalar(1 / m.scale.x); m.add(col); m.userData.col = col; } this.chests.set(c, m); }       /* found by its column of light, not by a label (src/view/column.js) */ if (m.userData.reactor) m.rotation.y = t * 1.2;       // a Fusion Reactor: the chest body in the Fusion violet, larger, turning
      m.position.set(c.x, c.y + Math.abs(Math.sin(t * 2 + c.x)) * 0.12, c.z); if (m.userData.col) m.userData.col.userData.fade((0.82 + 0.18 * Math.sin(t * 2.4)) * Math.max(0.12, Math.min(1, (Math.hypot(g.p.x - c.x, g.p.z - c.z) - 3) / 12))); m.userData.seals.forEach((s, i) => { s.rotation.y = t * 2 + i; }); if (Math.random() < dt * 3) fx.spark(c.x + (Math.random() - 0.5) * 1.6, c.y + 1.2 + Math.random(), c.z + (Math.random() - 0.5), 0, 0.6, 0, c.kind === 'reactor' ? 0xb26bff : 0xffe08a, 0.22, 0.5); }
    for (const [c, m] of this.chests) if (!chLive.has(c)) {
      if (c.open) { const q = m.position; fx.beam(q.x, q.y, q.z, 0xffe9a0, 0.9); fx.ring(q.x, q.y, q.z, 3.5, 0xffd56a, 0.5); fx.burst(q.x, q.y + 0.3, q.z, 26, 0xffd56a, 3, 1.5, 0.22, 0.9, 6); fx.cards(q.x, q.y + 0.5, q.z, 3); }
      this.scene.remove(m); this.chests.delete(c);
    }

    // projectiles
    const s = g.shots; let nc = 0, nf = 0, nl = 0, nh = 0, ngl = 0, ngf = 0;
    for (let i = 0; i < s.max; i++) {
      if (!s.alive[i]) continue;
      d.position.set(pl(s.px[i], s.x[i], a), pl(s.py[i], s.y[i], a), pl(s.pz[i], s.z[i], a)); d.scale.set(1, 1, 1);
      const k = s.kind[i];
      { const ex = d.position.x - cam.x, ey = d.position.y - cam.y, ez = d.position.z - cam.z; if (ex * ex + ey * ey + ez * ez < 6.25) continue; }       // a shot within 2.5 m of the camera is not drawn (it would fill the frame)
      if (k === 0) { d.rotation.set(0, Math.atan2(s.vx[i], s.vz[i]) + t * 14, 0); d.updateMatrix(); this.cards.setMatrixAt(nc++, d.matrix); }
      else if (k === 2) { d.rotation.set(t * 5, t * 4, 0); d.updateMatrix(); this.lob.setColorAt(nl, this._shotCol(s.flame[i], 0xffb340)); this.lob.setMatrixAt(nl++, d.matrix); d.scale.set(1.9, 1.9, 1.9); d.updateMatrix(); this.lobGlow.setMatrixAt(ngl++, d.matrix); }
      else if (k === 3) { if (nh < 64) { d.rotation.set(t * 9, t * 11, 0); d.updateMatrix(); this.bolts.setColorAt(nh, (s.flame[i] & ~2) ? this._shotCol(s.flame[i] & ~2, 0xa57bff) : this._sc0(0xa57bff)); this.bolts.setMatrixAt(nh++, d.matrix); } }       // homing bolts have their own mesh (violet)
      else { d.rotation.set(0, t * 12, 0); d.updateMatrix(); this.fire.setColorAt(nf, this._shotCol(s.flame[i], 0xffb040)); this.fire.setMatrixAt(nf++, d.matrix); d.scale.set(1.9, 1.9, 1.9); d.updateMatrix(); this.fireGlow.setMatrixAt(ngf++, d.matrix); }
    }
    this.bolts.count = nh; this.bolts.instanceMatrix.needsUpdate = true; if (nh) this.bolts.instanceColor.needsUpdate = true; this.lobGlow.count = ngl; this.fireGlow.count = ngf; this.lobGlow.instanceMatrix.needsUpdate = this.fireGlow.instanceMatrix.needsUpdate = true;
    { const S = this.shadow, dd = this.d; let ns = 0;       // contact shadows follow the ground under everything that walks
      const put = (x, z, r, y) => { if (ns >= S.instanceMatrix.count) return; const gy = heightGround(x, z), up = y === undefined ? 0 : Math.max(0, y - gy); dd.position.set(x, gy + 0.07, z); dd.rotation.set(0, 0, 0); dd.scale.setScalar(r * Math.max(0.16, 1 / (1 + up * up * 0.35))); dd.updateMatrix(); S.setMatrixAt(ns++, dd.matrix); };      // a shadow under everything, smaller (so lighter) the higher it is
      for (const m of g.field.monsters) if (m) { const me = this.monsters.get(m); if (me && me.visible && !me.userData.crit) put(me.position.x, me.position.z, 0.85 * (me.userData.size || 1), me.position.y - 0.3); }       // every summon hovers beside the card (2.8 m up): its shadow shrinks to a small soft spot instead of a dark hole on the sand
      const e = g.en, cp = cam; for (let i = 0; i < e.max; i++) if (e.alive[i]) { const dx = e.x[i] - cp.x, dz = e.z[i] - cp.z; if (dx * dx + dz * dz < 3600) put(e.x[i], e.z[i], 0.75 + KIND_LIST[e.kind[i]].radius * 1.2, e.y[i]); }
      S.count = ns; S.instanceMatrix.needsUpdate = true; }
    { const O = this.orbit; if (g.frenzyT > 0) { const dd = this.d; O.count = 10; for (let k = 0; k < 10; k++) { const an = this.vt * 3 + k * 0.6283; dd.position.set(px + Math.cos(an) * 1.8, p.y + 1.1 + Math.sin(this.vt * 4 + k) * 0.15, pz + Math.sin(an) * 1.8); dd.rotation.set(Math.PI / 2, 0, an + this.vt * 5); dd.scale.set(1, 1, 1); dd.updateMatrix(); O.setMatrixAt(k, dd.matrix); } O.instanceMatrix.needsUpdate = true; } else O.count = 0; }
    { const c = g.v2s && g.v2s.stray, S = this.stray; S.visible = !!c; if (c) { S.position.set(c.x, c.y + Math.sin(this.vt * 3) * 0.12, c.z); S.rotation.set(0.25, c.a + Math.PI / 2 + Math.sin(this.vt * 2) * 0.3, Math.sin(this.vt * 2.6) * 0.2); } }
    this.cards.count = nc; this.fire.count = nf; this.lob.count = nl; if (nf) this.fire.instanceColor.needsUpdate = true; if (nl) this.lob.instanceColor.needsUpdate = true;
    this.cards.instanceMatrix.needsUpdate = this.fire.instanceMatrix.needsUpdate = this.lob.instanceMatrix.needsUpdate = true;
    let nb = 0;
    for (const b of g.eb) { if (!b.on) continue; d.position.set(lerp(b.px, b.x, a), b.y, lerp(b.pz, b.z, a)); d.rotation.set(0, Math.atan2(b.vx, b.vz), 0); d.scale.set(1, 1, 1); d.updateMatrix(); this.bolt2.setMatrixAt(nb++, d.matrix); }
    this.bolt2.count = nb; this.bolt2.instanceMatrix.needsUpdate = true;

    // pickups: crystals glow in a slow pulse and bob, coins spin
    this.pk[0].material.emissiveIntensity = 0.75 + 0.3 * Math.sin(t * 4);
    const m = g.pick, pc = this.pk.map(() => 0);
    for (let i = 0; i < m.max; i++) {
      if (!m.alive[i]) continue; const kk = m.kind[i]; { const cx = m.x[i] - cam.x, cy = m.y[i] - cam.y, cz = m.z[i] - cam.z; if (cx * cx + cy * cy + cz * cz < 6.25) continue; }       // a pickup flying in past the lens is never drawn huge across the screen
      if (kk === 0) {                                          // crystal: tilted 20 degrees, one turn per 2.5 s, bobs 6 cm; size and tint by value
        const v = m.val[i], sz = (v >= 20 ? 0.5 : v >= 5 ? 0.35 : 0.25) * SCALE.pickup, col = v >= 20 ? this._gold : v >= 5 ? this._blue : this._plain;
        d.position.set(m.x[i], m.y[i] + 0.12 + Math.sin(t * 3 + i) * 0.1, m.z[i]); d.rotation.set(0.35, t * Math.PI * 2 / 2.5 + i, 0); d.scale.setScalar(sz * (1 + 0.1 * Math.sin(t * 4 + i))); d.updateMatrix();
        this.pk[0].setMatrixAt(pc[0], d.matrix); this.pk[0].setColorAt(pc[0], col); pc[0]++; continue;
      }
      d.position.set(m.x[i], m.y[i] + Math.sin(t * 3 + i) * 0.1, m.z[i]); d.rotation.set(0, t * 3, 0); d.scale.setScalar(SCALE.pickup * (kk >= 3 ? 1.5 : 1)); d.updateMatrix(); this.pk[kk].setMatrixAt(pc[kk]++, d.matrix);
    }
    if (Math.random() < dt * 25) { const j = Math.floor(Math.random() * m.max); if (m.alive[j]) fx.spark(m.x[j], m.y[j] + 0.9, m.z[j], 0, 0.7, 0, m.kind[j] === 1 ? 0xffe08a : m.kind[j] === 2 ? 0xff9aa8 : m.kind[j] >= 3 ? POWERUPS[m.kind[j]].color : 0xe6c8ff, 0.16, 0.4); }
    { let nh = 0; if (!this.pkHalo) { const hg = new T.RingGeometry(0.55, 0.85, 24); hg.rotateX(-Math.PI / 2); this.pkHalo = instanced(hg, basic(0xffffff, { transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }), 96); this.pkHalo.instanceColor = new T.InstancedBufferAttribute(new Float32Array(96 * 3), 3); this.scene.add(this.pkHalo); this._hc = new T.Color(); }       // every power-up stands in a soft pulsing ring of its own colour, so it reads from across a dune (low, never a beam)
      for (let i = 0; i < m.max && nh < 96; i++) { if (!m.alive[i] || m.kind[i] < 3) continue; const s = 1.6 + 0.35 * Math.sin(t * 4 + i); d.position.set(m.x[i], m.y[i] - 0.42, m.z[i]); d.rotation.set(0, 0, 0); d.scale.set(s, 1, s); d.updateMatrix(); this.pkHalo.setMatrixAt(nh, d.matrix); this._hc.setHex(POWERUPS[m.kind[i]].color); this.pkHalo.setColorAt(nh, this._hc); nh++; }
      this.pkHalo.count = nh; this.pkHalo.instanceMatrix.needsUpdate = true; if (nh) this.pkHalo.instanceColor.needsUpdate = true; }
    this.pk.forEach((mm, i) => { mm.count = pc[i]; mm.instanceMatrix.needsUpdate = true; if (i === 0) mm.instanceColor.needsUpdate = true; });
    let nt = 0; for (const tr of g.btraps) { if (!tr.on) continue; d.position.set(tr.x, tr.y + 0.05, tr.z); d.rotation.set(0, 0.2, 0); d.scale.set(1, 1, 1); d.updateMatrix(); this.btrap.setMatrixAt(nt++, d.matrix); }
    this.btrap.count = nt; this.btrap.instanceMatrix.needsUpdate = true;

    this._telegraphs(g);
    this._sand(g);
  }

  // a shade (Corvin's Last Rites, src/sim/kits.js): the body keeps its shape and moves, drawn unlit in see-through violet; its own materials, so it fades alone
  _shade(mesh, left) {
    const ud = mesh.userData; if (!ud.shadeMats) { const solid = new T.MeshBasicMaterial({ vertexColors: true, color: 0xb89cff, transparent: true, opacity: 0.68, depthWrite: false }), glow = new T.MeshBasicMaterial({ vertexColors: true, color: 0xe6dcff, transparent: true, opacity: 0.8, depthWrite: false });
      ud.shadeMats = [solid, glow]; mesh.traverse(o => { if (!o.isMesh || !o.material) return; let M = o.material.type === 'MeshBasicMaterial' && !o.isSkinnedMesh ? glow : solid; if (o.isSkinnedMesh) { M = solid.clone(); M.skinning = true; ud.shadeMats.push(M); } else if (!o.geometry.attributes.color) { M = M.clone(); M.vertexColors = false; ud.shadeMats.push(M); } o.material = M; }); ud.shadeOp = ud.shadeMats.map(M => M.opacity); }       /* (a rigged body skins; a body without vertex colours is tinted flat) */
    const k = Math.min(1, left / 0.6); ud.shadeMats.forEach((M, i) => { M.opacity = ud.shadeOp[i] * k; });
  }
  _updateGhosts() {                                              // the two parents of a Fusion spiral into each other before the new monster lands
    if (!this.ghosts.length) return;
    if (this._ghostFresh) { let cx = 0, cz = 0; for (const m of this.ghosts) { cx += m.userData.sx; cz += m.userData.sz; } this._gc = [cx / this.ghosts.length, cz / this.ghosts.length]; this._ghostFresh = false; }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const m = this.ghosts[i], ud = m.userData, u = (this.vt - ud.g0) / 1.0;
      if (u >= 1) { this.scene.remove(m); this.ghosts.splice(i, 1); continue; }
      const dx = ud.sx - this._gc[0], dz = ud.sz - this._gc[1], r0 = Math.sqrt(dx * dx + dz * dz) + 0.6, ang = Math.atan2(dz, dx) + u * u * 12, r = r0 * (1 - u);
      m.position.set(this._gc[0] + Math.cos(ang) * r, m.position.y + 0.02, this._gc[1] + Math.sin(ang) * r); m.rotation.y += 0.5; m.scale.setScalar((ud.base || 1) * (1 - u * 0.7));
      if (this.fx.rm_ === false && Math.random() < 0.5) this.fx.spark(m.position.x, m.position.y + 0.5, m.position.z, 0, 0.5, 0, 0xffd56a, 0.3, 0.4);
    }
  }

  _telegraphs(g) {
    const d = this.d, col = this.col;
    let nl = 0, nd = 0, nr2 = 0; const fanN = new Map(); setTele(g.tele, g.p.x, g.p.z);
    for (const o of g.tele) {
      if (!o.on) continue;
      const f = Math.min(1, o.t / o.dur);
      // enemy warnings (spec 2.5): exact danger red, unlit, at the true sim footprint, a thin pale edge, and a fill that follows the tell timer (it grows with the wind-up, so an early tell is mostly outline)
      if (o.type === 0) {                                       // marked lane: pale edges for the whole footprint, a red fill that runs out from the caster with the timer
        const yaw = Math.atan2(o.dx, o.dz), fl = Math.max(0.05, o.len * f);
        if (nl + 3 <= 64) {
          d.position.set(o.x + o.dx * fl / 2, o.y + 0.08, o.z + o.dz * fl / 2); d.rotation.set(0, yaw, 0); d.scale.set(o.w, 1, fl); d.updateMatrix(); this.teleLine.setMatrixAt(nl, d.matrix); this.teleLine.setColorAt(nl, DANGER); nl++;
          for (const sd of [-1, 1]) { const ox = Math.cos(yaw) * sd * o.w / 2, oz = -Math.sin(yaw) * sd * o.w / 2; d.position.set(o.x + o.dx * o.len / 2 + ox, o.y + 0.1, o.z + o.dz * o.len / 2 + oz); d.rotation.set(0, yaw, 0); d.scale.set(0.12, 1, o.len); d.updateMatrix(); this.teleLine.setMatrixAt(nl, d.matrix); this.teleLine.setColorAt(nl, EDGE); nl++; }
        }
      } else if (o.type === 1) {                                // blast circle: a thin pale outline at the true radius, a red fill that grows to it
        d.rotation.set(0, 0, 0); d.position.set(o.x, o.y + 0.1, o.z); d.scale.set(o.r, 1, o.r); d.updateMatrix(); if (nr2 < 64) { this.teleRing.setMatrixAt(nr2, d.matrix); this.teleRing.setColorAt(nr2, EDGE); nr2++; }
        d.position.y = o.y + 0.12; d.scale.set(Math.max(0.05, o.r * f), 1, Math.max(0.05, o.r * f)); d.updateMatrix(); this.teleDisc.setMatrixAt(nd, d.matrix); this.teleDisc.setColorAt(nd, DANGER); nd++;
      } else {
        const fan = this._fan(Math.round(o.arc)), n = fanN.get(fan) || 0, rf = Math.max(0.05, o.r * f);
        d.position.set(o.x, o.y + 0.1, o.z); d.rotation.set(0, Math.atan2(o.dx, o.dz), 0); d.scale.set(rf, 1, rf); d.updateMatrix();
        fan.setMatrixAt(n, d.matrix); fan.setColorAt(n, DANGER); fanN.set(fan, n + 1);
      }
    }    this.teleLine.count = nl; this.teleDisc.count = nd; this.teleRing.count = nr2; this.teleRing.instanceMatrix.needsUpdate = true; this.teleRing.instanceColor.needsUpdate = true;
    for (const mm of [this.teleLine, this.teleDisc]) { mm.instanceMatrix.needsUpdate = true; mm.instanceColor.needsUpdate = true; }
    // effects: expanding rings and fading fans
    let nr = 0; this._stains.length = 0; this._lead = null; this.own.begin(); this._fp = g.p; const rch = g.mods.reach || 0, tier = rch >= 1.0 ? 2 : rch >= 0.5 ? 1 : 0, stier = this.tier5 ? 5 : rch >= 1.0 ? 4 : rch >= 0.7 ? 3 : rch >= 0.3 ? 2 : 1; this.own.tier = tier; this._skyLight = false;       // stier: the five screen tiers, from Reach (Tier 5 is the Overtime one)
    for (const o of g.fx) {
      if (!o.on) continue;
      if (o.type === 'bolt') { if (this.ribbon.see(o) && o.el === 'lightning') this._arcAt(g, o.x2, o.z2); continue; }
      const f = Math.min(1, o.t / o.dur), fade = 1 - f;
      if (o.type === 'wake') { if (this.ownCtx) { const ha = heightGround(o.ax, o.az), hb = heightGround(o.bx, o.bz), hm = heightGround((o.ax + o.bx) / 2, (o.az + o.bz) / 2), flat = Math.abs(ha - hb) < 0.35 && Math.abs(hm - (ha + hb) / 2) < 0.35, n = flat ? 1 : Math.max(2, Math.min(10, Math.ceil(o.r / 1.5))), yw = Math.atan2(o.dz, o.dx); for (let q = 0; q < n; q++) { const u = (q + 0.5) / n, cx = o.ax + (o.bx - o.ax) * u, cz = o.az + (o.bz - o.az) * u; this.own.card(cx, (flat ? Math.max(ha, hb, hm) : heightGround(cx, cz)) + 0.06, cz, o.r / n * (n > 1 ? 1.08 : 1), o.hw, 0xff8a30, fade, 0, yw); } } continue; }       // the Ember Wake laid on the land in short pieces, each at the ground under it, so a long line over dunes never floats as a beam (the sim's rectangle is the same)       // the Ember Wake: the sim's rectangle itself (half length r, half width hw), lit from the Wyvern to the line's end
      if (o.vr) { d.rotation.set(0, 0, 0); d.position.set(o.x, o.y + 0.15, o.z); const r = Math.min(o.r, o.vr) * (0.35 + 0.65 * f); d.scale.set(r, 1, r); d.updateMatrix(); this.fxRing.setMatrixAt(nr, d.matrix); this.fxRing.setColorAt(nr, col.setHex(0xffd56a).multiplyScalar(0.4 + 0.6 * fade)); nr++; continue; }       // the landing slam: one thin gold ring, at most 6 m, 0.4 s
      if (o.owner === 0 && this.ownCtx) { if (!this.own.hideAll) { if (tier > 0) this._tierFx(o, tier); if (this.tier5 && o.r >= 8) this._tier5(o, rch); else this._grow(o, stier, rch); } if (o.type === 'ring') { const F = this._fp; if (!(F && (o.x - F.x) * (o.x - F.x) + (o.z - F.z) * (o.z - F.z) < 9)) this.own.area(o.x, o.y + 0.15, o.z, o.r * (0.35 + 0.65 * f), this._ownHex(o), false, 0, 1, 0, 0.4 + 0.6 * fade); } else this.own.area(o.x, o.y + 0.15, o.z, o.r, this._ownHex(o), true, o.dx, o.dz, o.arc / 2, 0.3 + 0.7 * fade); continue; }
      if (o.type === 'ring') {
        d.rotation.set(0, 0, 0); d.position.set(o.x, o.y + 0.15, o.z); const r = o.r * (0.35 + 0.65 * f); d.scale.set(r, 1, r); d.updateMatrix();
        this.fxRing.setMatrixAt(nr, d.matrix); this.fxRing.setColorAt(nr, col.setHex(o.color).multiplyScalar(0.4 + 0.6 * fade)); nr++;
      } else {
        const fan = this._fan(Math.round(o.arc)), n = fanN.get(fan) || 0;
        d.position.set(o.x, o.y + 0.15, o.z); d.rotation.set(0, Math.atan2(o.dx, o.dz), 0); d.scale.set(o.r, 1, o.r); d.updateMatrix();
        fan.setMatrixAt(n, d.matrix); fan.setColorAt(n, col.setHex(o.color).multiplyScalar(0.3 + 0.7 * fade)); fanN.set(fan, n + 1);
      }
    }
    if (this.capBurst) { const cb = this.capBurst; cb.t += this._dt || 0.016; const u = cb.t / 0.7; if (u >= 1) this.capBurst = null; else this.own.area(cb.x, cb.y + 0.15, cb.z, 6 * (1 - (1 - u) * (1 - u)) + 0.3, cb.hex, false, 0, 1, 0, 1 - u * 0.5); }
    { const dtm = this._dt || 0.016, M = this._marks; for (let i = M.length - 1; i >= 0; i--) { M[i].t += dtm; if (M[i].t > 8) M.splice(i, 1); else if (stier >= 2 && !this.own.hideAll) this._stains.push(M[i]); } if (this._stains.length > 6) this._stains.length = 6; }
    this._signatures(g, this._dt || 0.016, tier);
    if (this.tier5 && this._lead) { const L = RAMP[this._lead] || RAMP.fire; if (this._stains.length >= 6) this._stains.length = 5; this._stains.push({ x: g.p.x, z: g.p.z, r: 11, hex: L[3], hexK: ownColour(this._lead) }); setStains(this._stains); setSkyTint(L[3], L[2], 0.45); this._skyOn = true; } else if (this._stains.length) { setStains(this._stains); if (this._skyLight && this._lead) { const L = RAMP[this._lead] || RAMP.fire; setSkyTint(L[3], L[2], 0.1); this._skyOn = true; } else if (this._skyOn) { setSkyTint(0, 0, 0); this._skyOn = false; } this._stainOn = true; } else if (this._skyOn || this._stainOn) { setStains([]); setSkyTint(0, 0, 0); this._skyOn = false; this._stainOn = false; }
    if (this.ownCtx && g.wires && g.wires.length) drawWires(this.own, g, heightGround, window.__dsBeat);       /* Rook's tripwires on the ground (src/view/wires.js) */
    this.ribbon.tick(); if (this.ownCtx && this.ownExtra) this.ownExtra(this.own); if (this.ownCtx && this.ownHooks) for (const h of this.ownHooks) h(this.own);       // ownHooks: the rule's ground zones (src/view/fusionfx.js), the show-stopper (src/view/showstopper.js)
    if (this.ownCtx) { const c = this.ownCtx; this.own.end(c.camera, g.p, c.renderer.internalSize ? { w: c.renderer.internalSize.x, h: c.renderer.internalSize.y } : { w: 960, h: 540 }, this._dt); }
    this.fxRing.count = nr; this.fxRing.instanceMatrix.needsUpdate = true; this.fxRing.instanceColor.needsUpdate = true;
    for (const [fan, mesh] of this.fans) { mesh.count = fanN.get(mesh) || 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }

  _sand(g) {
    const b = g.boss, on = b.state === 'active' && b.phase === 3 && b.sandR !== undefined;
    if (!on) { if (this.sand) this.sand.visible = false; return; }
    if (!this.sand) { this.sand = new T.Mesh(new T.RingGeometry(10, 33, 48), basic(0xe8b84a, { transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false })); this.sand.rotation.x = -Math.PI / 2; this.sand.position.y = 0.12; this.scene.add(this.sand); }
    this.sand.visible = true;
    const ac = (g.map && g.map.arena && g.map.arena.center) || { x: 0, z: 0 };
    this.sand.position.x = ac.x; this.sand.position.z = ac.z; this.sand.position.y = (g.sp[0] ? g.sp[0].y : 0) + 0.12;
    if (Math.abs(b.sandR - this.sandR) > 0.4) { this.sandR = b.sandR; this.sand.geometry.dispose(); this.sand.geometry = new T.RingGeometry(b.sandR, 33, 48); }
  }

  // ---- Hatchling nose smoke: 2 nostrils, a puff every 0.35 s, 8 puffs each, half-transparent for the last 40% ----
  _emitPuffs(mesh, m, g) {
    const ud = mesh.userData; if (!this.assets.puff || !ud.model || !ud.model.nostrils.length) return;
    m._puff = m._puff || { t: 0, pool: [], burst: 0 };
    const S = m._puff, s = ud.scale;
    S.t -= 1 / 60;
    if (m.cd > (m._lastCd || 0) + 0.2) S.burst = 3;                // it just attacked
    m._lastCd = m.cd;
    const spawn = (nIdx) => {
      let pf = S.pool.find(q => !q.on);
      if (!pf) { if (S.pool.length >= 8) return; const sp = new T.Sprite(new T.SpriteMaterial({ map: this.assets.puff, color: 0xdddddd, transparent: true, depthWrite: false })); this.scene.add(sp); pf = { sp, on: false }; S.pool.push(pf); this.puffs.push(pf); }
      const nos = ud.model.nostrils[nIdx], v = new T.Vector3(nos[0], nos[1], nos[2]).applyMatrix4(ud.root.matrixWorld);
      Object.assign(pf, { on: true, born: g.t, x: v.x, y: v.y, z: v.z, side: nIdx === 0 ? -1 : 1, yaw: mesh.rotation.y, s });
      pf.sp.visible = true;
    };
    if (S.t <= 0) { S.t = 0.35; spawn(0); spawn(1); }
    if (S.burst > 0) { S.burst--; spawn(S.burst % 2); }
  }
  // Twinflare Tyrant fire breath: a few flame puffs fly forward from the snout (front of the model), fading to half opacity
  _breath(mesh, m, g) {
    if (!this.assets.puff) return;
    this.flames = this.flames || [];
    const fwd = new T.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion), origin = mesh.position.clone().add(fwd.clone().multiplyScalar(1.6)).add(new T.Vector3(0, 0.3, 0));
    for (let k = 0; k < 7; k++) {
      let f = this.flames.find(q => !q.on);
      if (!f) { const sp = new T.Sprite(new T.SpriteMaterial({ map: this.assets.puff, color: 0xff8a30, transparent: true, depthWrite: false })); this.scene.add(sp); f = { sp, on: false }; this.flames.push(f); }
      f.on = true; f.born = g.t + k * 0.03; f.o = origin; f.dir = fwd.clone().add(new T.Vector3((k % 3 - 1) * 0.12, (k % 2) * 0.05, 0)).normalize(); f.sp.visible = true;
    }
  }
  _updateFlames(now) {
    for (const f of this.flames || []) {
      if (!f.on) continue; const u = (now - f.born) / 0.45;
      if (u < 0) { f.sp.visible = false; continue; } f.sp.visible = true;
      if (u >= 1) { f.on = false; f.sp.visible = false; continue; }
      f.sp.position.copy(f.o).addScaledVector(f.dir, 1 + u * 9); const s = 0.25 + u * 0.8; f.sp.scale.set(s, s, 1); f.sp.material.opacity = u < 0.6 ? 1 : 0.5;
    }
  }
  _updatePuffs(now) {
    for (const pf of this.puffs) {
      if (!pf.on) continue;
      const u = (now - pf.born) / 1.4;
      if (u >= 1) { pf.on = false; pf.sp.visible = false; continue; }
      const s = pf.s, rise = 0.32 * s * u, drift = 0.1 * s * u, wob = Math.sin(u * 9 + pf.side) * 0.04 * s;
      pf.sp.position.set(pf.x + Math.sin(pf.yaw) * drift + Math.cos(pf.yaw) * wob, pf.y + rise, pf.z + Math.cos(pf.yaw) * drift - Math.sin(pf.yaw) * wob);
      const size = (0.05 + 0.11 * u) * s; pf.sp.scale.set(size, size, 1);
      pf.sp.material.opacity = u < 0.6 ? 1 : 0.5;                // half-transparent blend, no smooth fade
    }
  }
}

import { heightAt } from '../sim/terrain.js';
function heightGround(x, z) { const h = heightAt(x, z); return h >= 50 ? 0 : h; }




























