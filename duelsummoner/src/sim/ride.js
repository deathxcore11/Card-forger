// Card Riding (big desert only). Above about 10.5 m/s the duelist kicks a giant spell card under their feet and rides it; below about 7 m/s on the ground they step off and run. Monsters, spells and traps keep fighting on their own.
// Riding: downhill builds speed, uphill and soft sand bleed it, flats keep it; top speed about 24 m/s; the stick carves. Jump: hold to crouch (up to 0.5 s), release to pop 2.2 to 4.5 m. In the air: dash is a flip (8 directions by the stick),
// slide held is a grab (worth more the longer it is held; you cannot land holding it), the stick left or right spins (counted in 180s). Near a rail in the air the card snaps on (auto-grind) or with use: speed is kept along the
// edge, a balance bar drifts and the stick corrects it; losing it is a bail. A clean landing (card within 30 degrees of the travel line, not mid-flip, not holding a grab) banks the combo: points x the number of distinct tricks.
// Holding slide as you land rides a manual (a balance trick that keeps the combo open); use as you land from a steep drop is a revert. A bail loses the open combo and a Flow step and knocks you down for 0.6 s.
// The arcade feel pass (1 Dec): crouching (the jump held) runs the card up to its true top; stick back + grab is a 180 slide; a landing is clean, sloppy or a bail by the nose against the travel; a park lip air goes straight up
// and only a held jump or trigger airs out; a clean landing down a slope turns the fall into speed; GRIND takes a rail from the ground and a repeat grind tips sooner; a Revert holds the combo half a second and a manual has a balance;
// the jump just before a head-on wall in the air bounces back off it; up, up, release is a Boost Pop (test/ride-feel.test.js).
// Flow (section 2): steps x1 to x5 fed by banked combos, one step lost after about 10 s without one. It multiplies damage (x1 to x2), XP and coins (x1 to x3) and score (x1 to x5), and adds 5% Stakes a step above 1.
// Every banked landing slams: a shockwave of 4 to 14 m whose damage comes from the combo just banked (capped by the Flow step). Grinding throws sparks that hurt enemies within 2.5 m of the rail.
import { kitTrick as starterTrick, kitBank } from './starterkits.js';
import { teachBank } from './teach.js';
import { reachable } from './stream.js';
import { CFG } from '../data/config.js';
import { heightAt, moveXZ } from './terrain.js';
import { atan2, cos, sin } from './dmath.js';
import { resolveColliders } from './colliders.js';
import { smashProps } from './smash.js';
import { explode, damageEnemy, dropPickup, PICK_COIN } from './combat.js';
import { ECON } from '../data/economy.js';
import { aiHit } from './enemies.js';
import { KIND_LIST } from '../data/enemies.js';
import { breakVasesNear, rideShrineDone } from './world.js';
import { shrineCourse } from '../gen/world/world.js';
import { railsNear, sealsNear, sealSet, pipesNear, kickersNear, quartersNear } from './rails.js';
import { answerTrick } from './answers.js';
import { MONSTERS, FUSIONS, formOf } from '../data/cards.js';
import { elemBits } from '../data/elements.js';
import { splash } from './weapons.js';
import { fifthTick } from './fifth.js';
import { x4Bank, x4Bail, flowTop, phoenix, giveWard } from './items4.js';
import { landPipSec } from '../data/items.js';
import { balanceK, tfBest } from './tomes.js';
import { boundFolio } from './field.js';
import { layWire } from './wires.js';
import { brokerBank, brokerBail } from './broker.js';
import { pocketBank, pocketBail, pocketLand } from './pockets.js';
import { thrumLand } from './wake.js';
import { kitTrick, kitBankFlow, kitSlam, kitBailSteps, kitKeepsCard, kitTop, kitSpin } from './kits.js';

export const RIDE = { mountAt: 10.5, dismountAt: 7, top: 24, push: 6, pushTo: 12.5, friction: 0.55, soft: 2.2, downhill: 10, carve: 2.6, airTurn: 1.0, crouchMax: 0.5, popLo: 2.2, popHi: 4.5,
  snap: 2.4, flipTime: 0.42, spinRate: 9.42, landTol: 0.52, bailT: 0.6, revertWin: 0.28, balDrift: 0.9, balFix: 2.6, sparkR: 2.5, sparkDmg: 7, sparkEvery: 0.2, gravity: 28, kickRun: 0.4, kickTo: 12.5, brake: 16, holdMin: 8.5, crouchPush: 9, crouchTo: 26, sloppyTol: 1.396, sloppyKeep: 0.8, sloppyPay: 0.5, fallToSpeed: 0.8, wallTall: 1.6 };       // wallTall: a wall ride needs a wall that stands this far over the card (a ledge or a kerb brushed in the air is not a wall)
// the arcade feel pass (1 Dec): crouching (jump held) pushes the card to crouchTo, its true top on the flat; a landing up to landTol off straight is clean, up to sloppyTol a stumble (sloppyKeep of the speed, sloppyPay of the combo), past it a bail; a clean landing down a slope turns fallToSpeed of the fall along the slope into speed
// bowls and pipes (owner, 28 Nov): a face costs less speed going up than it gives coming down, a wall is ridden up from a slow roll, and the speed taken up a wall comes back on the way down
// the grind balance (owner, 28 Nov): a rail is risk and reward. The card sits steady for `calm` seconds, then starts to tip, harder the longer the run; steer against the lean to hold it. The points per second
// climb with the run, tipping right over is a bail that loses the combo, and JUMP leaves the rail cleanly (no rail takes the card back for `offLock` seconds unless GRIND is pressed).
export const GRIND = { calm: 1.4, lean: 0.45, leanGrow: 0.13, sway: 0.3, swayGrow: 0.055, fix: 2.2, growCap: 9, assist: 0.55, payGrow: 0.2, payCap: 3, offLock: 1.1, chain: 0.6, hopSide: 5, pressSnap: 1.5, repeat: 0.35, repeatCap: 4, keepAlong: 0.3 };       // keepAlong: the share of a grind's entry speed that must already run along the rail (the rest of the card's speed turns onto it: 1 Dec, a rail met at an angle used to take up to 60% of the speed)       // pressSnap: GRIND pressed searches this much wider, from the ground too; repeat: every grind after the first in one combo tips this much faster (up to repeatCap repeats)
// the manual's balance (RIDE-03): steady for calm seconds, then it tips back onto the tail, harder with time and with each manual already in the combo; the stick along the card holds it.
// Tipped right back is a bail; pushed right forward the nose comes down and the manual banks, so there is always a clean way off
export const MANUAL = { calm: 1.0, lean: 0.4, leanGrow: 0.12, sway: 0.28, swayGrow: 0.05, fix: 1.6, growCap: 9, repeat: 0.35, repeatCap: 4 };
export const BOWL = { uphill: 0.55, vertFrom: 5, keep: 0.96, pump: 1.06, lineT: 3.5, chainStep: 0.15, chainMax: 10 };       // the bowl line: each clean landing in a park bowl banks at once (slam, Flow) and is one link; links must follow within lineT seconds (the biggest bowl is 46 m lip to lip, 3.3 s at cruise); a link whose trick differs from the link before it raises the pay by chainStep, up to chainMax steps (x2.5), and a repeat holds it; a bail or the timer ends the line
// controls v2 (owner, 27 Nov, design/controls-v2.md): four face buttons each do one job, the stick picks the trick. By stick direction: up, right, down, left (no direction: the left one).
export const FLIPS = ['Impossible', 'Heelflip', 'Pop Shuvit', 'Kickflip', 'Double Flip'], GRABS = ['Nosegrab', 'Indy', 'Method', 'Melon'], GRINDS = ['50-50', 'Nosegrind', '5-0', 'Boardslide'];
export const FLIP_POSE = [2, 4, 8, 0];       // the pose each flip uses (src/view/trickpose.js): an impossible pitches, a heelflip rolls back, a shuvit spins the card flat, a kickflip rolls
export const SPECIALS = { flip: 'Deck Shuffle', grab: 'Tableflip', grind: 'Seal Grind' };       // up then down on the stick, then a face button, once the special meter is full (touch: the Special button)
// carve, charge, launch (world v3 section 7): the numbers are in src/data/feel.js (FEEL.launch) and copied here by applyFeel
export const LAUNCH = { startSpeed: 12, holdSpeed: 4, chargeT: 0.6, perfectT: 0.15, perfectK: 1.25, perfectPts: 250, carryK: 0.09, carryFrom: 12, tuck: 1.25, flatLandKeep: 0.9, boostSpeed: 7, boostCost: 0.34, boostRefill: 0.08, boostPerPoint: 1 / 3000 };
// the speed rules (doc "How riding works at speed in the parks", 29 Nov; on with opts.feel3, the proof build): Catch, a rail's snap grows with speed; Hold, a rail rides at its own pace and
// keeps keep of the surplus as real speed, the rest stored and given back as the card leaves it; Pay, an air jump on the card (items' airJumps) spends airCost of the boost, which rails fill at fill a second; Dive, a slam drop aims at the rail below
export const FEEL3 = { pace: 15, keep: 0.4, fill: 0.35, airCost: 0.25, airH: 3.2, snapMax: 6, snapFrom: 14, snapPer: 16, diveLook: 0.9 };
const F3 = g => !!(g.opts && g.opts.feel3);
export const HALT = { pivot: 12, face: 0.35, ease: 0.15, stroke: 0.5, strokeEvery: 0.9 };       // the true stop: the pivot on the spot (rad/s) and how near the stick's way the card must face before it pushes off; the pose's brake ease, and its push strokes (s)
export const CTRL = { comboT: 2.5, iframes: 0.25, slamDropVy: -32, slamClear: 9, wallplantH: 1.6, wallplantSpeed: 4, powerslideTurn: 7, fallMul: 1.6, hang: 0.45, hangVy: 2, hangAfter: 0.45, powerslideBrake: 10, nosegrindSpeed: 1.25, fiveOhSpark: 1.8, slide180T: 0.25, slide180Keep: 0.7, revertHold: 0.5, plantWin: 0.3, plantH: 1.2, plantKeep: 0.8, boostPop: 5, boostPopWin: 0.6 };       // slide180: stick back + GRAB on the ground slides to a stop and comes out the other way; revertHold: a Revert holds the combo open this long; plant: jump just before a head-on wall in the air bounces back with height; boostPop: up, up on the stick while crouched, then release
export const POINTS = { flip: 300, grab: 200, grabPerSecond: 420, spin180: 260, grind: 120, grindPerSecond: 160, manualPerSecond: 90, revert: 180, special: 3000, bigAir: 100, vert: 250, lip: 60, loop: 800, smash: 150, crest: 150, closeCall: 120, cardLit: 400, seal: 250, sealSet: 2500 };
export const FLOW = { need: [0, 1800, 4200, 7500, 12000], idle: 10, dmgPerStep: 0.05, gainPerStep: 0.3, stakesPerStep: 5, slamR: [4, 14], slamDiv: 22, slamCapPerStep: 45 };

export const makeRide = () => ({ on: false, heading: 0, speed: 0, crouch: 0, jumpWas: false, dashWas: false, useWas: false, flipT: 0, flipName: '', flipK: 0, grabbing: false, grabT: 0, grabName: '', spin: 0, airT: 0,
  grind: null, manual: false, bal: 0, bailT: 0, combo: newCombo(), lastLandVy: 0, revertT: 0, sparkT: 0, rvy: 0, specialReady: false });
export const newCombo = () => ({ pts: 0, names: {}, n: 0, list: [], seals: {} });
export const comboValue = c => Math.round(c.pts * Math.max(1, Object.keys(c.names).length));
export const lineMul = r => 1 + BOWL.chainStep * Math.min(BOWL.chainMax, Math.max(0, (r.chainUp || 0) - 1));
const comboWin = g => CTRL.comboT + ((g.mods && g.mods.comboWin) || 0);       // Boon of the Long Line: the combo stays open longer on the ground
const endLine = (g, r) => { if (r.chain > 0) g.event('lineend', r.chain); r.chain = 0; r.chainUp = 0; r.chainSig = ''; };
const AUTO = { 'Lip Air': 1, 'Big Air': 1, 'Crest Launch': 1, Vert: 1, Quarter: 1 };       // what the ground does for the rider: these never count as the trick of a link
function addTrick(g, r, name, base) {
  const c = r.combo, k = c.names[name] || 0; let v = base; for (let i = 0; i < k; i++) v *= 0.75;
  starterTrick(g, c, v);       /* Senna's Gone Ahead and First Light (src/sim/starterkits.js) */
  c.names[name] = k + 1; c.pts += v; c.n++; c.list.push(name); if (c.list.length > 6) c.list.shift(); r.comboT = comboWin(g); g.event('trick', name); if (!AUTO[name]) boundFolio(g); if (!AUTO[name]) kitTrick(g, c, name, v);       /* the desert duelists' card traits (src/sim/kits.js) */       /* Oren's Bound Folio */       // every new trick refills the 2.5 s combo timer
}
// a named gap cleared in the air (a park's gap mark, src/sim/parkmarks.js): one trick of its own name, worth a flip's points (no gap value is set in the Bible; the first named trick's weight), the combo's rules as for any trick; returns what it added
export function gapTrick(g, r, name) { const before = r.combo.pts; addTrick(g, r, name, POINTS.flip); return Math.round(r.combo.pts - before); }
const dir8 = (cmd) => { const f = cmd.f || 0, s = cmd.r || 0; if (f * f + s * s < 0.16) return 0; let a = atan2(s, f); if (a < 0) a += 6.283185307; return Math.round(a / 0.785398) % 8; };
const dir4 = (cmd) => { const f = cmd.f || 0, s = cmd.r || 0; if (f * f + s * s < 0.16) return 0; return Math.abs(f) >= Math.abs(s) ? (f > 0 ? 0 : 2) : (s > 0 ? 1 : 3); };
const dirN = cmd => { const f = cmd.f || 0, s = cmd.r || 0; return f * f + s * s < 0.16 ? -1 : dir4(cmd); };
const wrapA = a => { while (a > 3.141592653589793) a -= 6.283185307179586; while (a < -3.141592653589793) a += 6.283185307179586; return a; };
// the stick after a vert or a wallie (owner, 28 Nov: "the half pipes dont work"): the card turns round at the lip but the camera is still facing the wall, so a stick held forward would steer it straight back out.
// Until the ride camera has swung round, a stick still held the way it was is read turned by what the card turned and the camera has not: holding forward keeps riding forward, back and forth across a bowl or a half pipe. A stick moved to aim somewhere else is read as it is.
function flipStick(g, r, h0) { const dh = wrapA(r.heading - h0); if (!r.stickOn) { r.stickOn = true; r.stickRot = dh; r.stickYaw0 = g.camYaw || 0; r.stickRef = h0; } else r.stickRot += dh; r.stickIdle = 0; r.stickT = 3; }       // stickRot is left unwrapped: two flips that add to a full turn still need the camera to come round

const F0 = g => flowOf(g);
export function flowOf(g) { return g.rflow || (g.rflow = { step: 1, xp: 0, idle: 0, best: 0, slams: 0, banked: 0 }); }
export const flowDamage = g => (g.rflow ? 1 + (g.rflow.step - 1) * FLOW.dmgPerStep : 1);
export const flowGain = g => (g.rflow ? 1 + (g.rflow.step - 1) * FLOW.gainPerStep : 1);
export const flowStakes = g => (g.rflow ? (g.rflow.step - 1) * FLOW.stakesPerStep : 0);
function specialTick(g, r, F, flipP, grabP, grindP, specialP) {
  if ((F.meter || 0) < 1 || !(flipP || grabP || grindP || specialP)) return false;
  const D = r.dirT || [-9, -9, -9, -9], upDown = r.clk - D[0] < 0.5 && r.clk - D[2] < 0.5 && D[2] >= D[0];       // up then down on the stick within half a second
  if (!upDown && !specialP) return false;
  const key = specialP ? (r.grind ? 'grind' : 'flip') : flipP ? 'flip' : grabP ? 'grab' : 'grind'; if (key === 'grind' && !r.grind && !specialP) return false;
  addTrick(g, r, SPECIALS[key], (POINTS.flip + POINTS.grab) * (typeof RIDE.specialMul === 'number' ? RIDE.specialMul : 3)); r.combo.special = true; r.specialName = SPECIALS[key]; r.specialT = 0.9; F.meter = 0; r.dirT = null; g.emit('special', g.p.x, g.p.z, 0); return true;
}
function bank(g, r) {
  const c0 = r.combo, special = !!r.combo.special, n = r.combo.n, v = Math.round(comboValue(r.combo) * lineMul(r)), F = flowOf(g); r.combo = newCombo(); if (v <= 0) return;
  if (g.mods.landPip > 0 && (g.t - (g.landPipAt === undefined ? -1e9 : g.landPipAt)) >= landPipSec(g.mods.landPip)) { g.landPipAt = g.t; giveWard(g, 'landing'); }       // Boon of the Clean Landing: a banked landing gives a shield pip, at most one per its wait
  teachBank(g, n, v);       // tricks landed, and the most in one combo (the item unlock tasks, src/sim/teach.js)
  const fill = g.v2 ? x4Bank(g, v, n) : 1, top = g.v2 ? flowTop(g) : 5;       // the 5 Dec items: Lone Wolf fills Flow faster, Ledger of Lines and Overture Reed count the line, Rally Flag drops; Phoenix Board holds Flow at x4
  F.meter = Math.min(1, (F.meter || 0) + v * (RIDE.meterPerPoint || 1 / 2500)); r.bankSpecial = special;
  F.idle = 0; F.xp += v * fill + kitBank(g, c0, v * fill) + kitBankFlow(g, c0, v, fill); F.banked += v;       /* + the starters' trait, Wend's Arrives Late or Senna's Gone Ahead (src/sim/starterkits.js) */ if (v > F.best) F.best = v;
  if (g.big && v >= ECON.linePoints) { const p = g.p, h = r.heading || 0; g.coinShare = 'lines'; dropPickup(g, PICK_COIN, p.x + sin(h) * 4, p.y, p.z + cos(h) * 4, Math.floor(v / ECON.linePoints)); g.coinShare = null; }       // a landed line throws its gold ahead of the card
  while (F.step < top && F.xp >= FLOW.need[F.step]) { F.xp -= FLOW.need[F.step]; F.step++; g.event('flowup', F.step); tfBest(g, 'tfFlow', F.step); }       // the best Flow earns the Flow tome
  if (F.step >= top) F.xp = Math.min(F.xp, FLOW.need[top - 1]);
  r.specialReady = F.step === 5;
  // the landing slam: radius and damage from the combo just banked, capped by the Flow step
  const p = g.p, rad = Math.min(FLOW.slamR[1], FLOW.slamR[0] + v / 900) * (1 + (g.mods.slamSize || 0)), dmg = Math.min(FLOW.slamCapPerStep * F.step, 6 + v / FLOW.slamDiv);
  { const s0 = g.nameSrc('landing-slam'); explode(g, p.x, p.y, p.z, rad, 0, dmg, 0xffd56a, 'Landing slam'); g.curSrc = s0; } F.slams++; kitSlam(g, c0, p.x, p.z, rad);       // Brann's and Nemesh's slams Stagger       // named, so the results screen and the balance sim can tell the slam from 'other'
  for (const L of g.world.rollers || []) { const dx = L.x - p.x, dz = L.z - p.z, d = Math.sqrt(dx * dx + dz * dz); if (d < rad + 3 && L.t <= 0) { const k = (dx * L.az - dz * L.ax) >= 0 ? 1 : -1; L.vx = -L.az * k * 9; L.vz = L.ax * k * 9; L.t = 4; L.vx += dx / (d || 1) * 2; L.vz += dz / (d || 1) * 2; g.emit('rolllog', L.x, L.z, 0); } }       // a log near the slam rolls away, across its length
  if (g.field && g.field.duelist === 'kael') { g.curSrc = g.srcIndex('ember-rider'); splash(g, p.x, p.y, p.z, rad * 0.7, 3 + F.step, 1); g.curSrc = 0; }       // Kael's ride style, Ember Rider: the slam leaves the ground burning
  layWire(g, r.heading || 0);       /* Rook's ride style, Tripwire: the landing leaves a tripwire across his line (src/sim/wires.js) */
  // summon flourishes: each summon on the field adds its element to the slam, bigger with each evolution form; a Fusion adds a double ring
  if (g.field && g.field.monsters) for (const m of g.field.monsters) { if (!m) continue; const D = MONSTERS[m.id] || FUSIONS[m.id]; if (!D) continue; const fu = !!FUSIONS[m.id], fm = formOf(m.id, m.level), el = elemBits(D.elements), R = (fu ? 6 : 3) + fm * 1.5, dm = (fu ? 12 : 4) + fm * 3; g.curSrc = g.srcIndex(m.id); splash(g, p.x, p.y, p.z, R, dm, el); if (fu) splash(g, p.x, p.y, p.z, R * 0.55, dm * 0.6, el); g.curSrc = 0; g.emit('flourish', p.x, p.z, (el & 1 ? 1 : el & 2 ? 2 : 0) + 10 * fm + (fu ? 100 : 0)); }
  { const s0 = g.nameSrc('landing-slam'), T = g.map && g.map.regionAt ? g.map.regionAt(p.x, p.z).type : -1;       // the land answers the slam (its hits are the slam's)
    if (T === 2) { for (let k = 0; k < 5; k++) { const a = k * 1.2566 + r.heading, d = rad * 0.9; explode(g, p.x + sin(a) * d, p.y, p.z + cos(a) * d, rad * 0.45, 0, dmg * 0.5, 0xfff2c0, 'Star crack'); } g.emit('slamland', p.x, p.z, 2); }
    else if (T === 0) { const e = g.en, R2 = (rad * 1.7) * (rad * 1.7); for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z, d2 = dx * dx + dz * dz; if (d2 < R2 && d2 > rad * rad) { const d = Math.sqrt(d2); e.x[i] += dx / d * 3; e.z[i] += dz / d * 3; damageEnemy(g, i, dmg * 0.35, { noCrit: true }); } } g.emit('slamland', p.x, p.z, 0); }
    else if (T === 3 || r.lastLoopT > g.t - 2) { r.echo = { t: 0.35, x: p.x, y: p.y, z: p.z, rad, dmg: dmg * 0.6 }; g.emit('slamland', p.x, p.z, 3); } g.curSrc = s0; }
  // every summon on the field strikes at once with the landing (their cooldowns end now)
  if (g.field && g.field.monsters && (r.bankSpecial || v >= 600) && !((r.volleyT || -9) > g.t - 6)) { r.volleyT = g.t; g.chorusN = (g.chorusN || 0) + 1; let n = 0; for (const m of g.field.monsters) if (m) { m.cd = Math.min(m.cd, 0); n++; } if (n) g.emit('volley', p.x, p.z, v); }       // the chorus strike: a combo of 600 or more (two or three tricks) or a Special, at most every 6 s (a Special shares the gate: RIDE-07 makes a landed combo the strike, and no rule lets a Special skip its wait)
  g.score2 = (g.score2 || 0) + v * F.step; g.emit('slam', p.x, p.z, rad); g.event('banked', v); brokerBank(g, v); pocketBank(g, v);
}
// for the tests and tools: a bail or a bank of the open combo, as the ride does them
export const rideBail = (g, why) => { const r = g.p.ride; if (r) bail(g, r, why || 'balance'); };
export const rideBank = g => { const r = g.p.ride; if (r) bank(g, r); };
export function knockOff(g) { const r = g.p.ride; if (!r || !r.on || r.bailT > 0 || kitKeepsCard(g)) return false; bail(g, r, 'netted'); return true; }       // the Net Thrower's net: a rider on the card is knocked off; one already bailing is not
function bail(g, r, why) {
  if (g.v2 && phoenix(g, why)) { r.manual = false; r.grabbing = false; r.flipT = 0; r.spin = 0; bank(g, r); return; }       // Phoenix Board: once a stage the bail is caught, the card lands clean and the combo banks
  const pts = Math.round(comboValue(r.combo) * lineMul(r)), X = x4Bail(g, r, why, pts);       // the bail family: Soft Wheels keeps some of the combo, Catch Breath holds Flow, Scar Ledger drops two steps, Spite Bell fires
  endLine(g, r); r.vertPark = false; brokerBail(g); pocketBail(g); shrineBail(g);
  if (r.sealRun && Object.keys(r.sealRun).length) { r.sealRun = {}; litOf(g).ver++; } r.combo = newCombo(); r.grind = null; r.grindOwed = null;       // a bail puts the lit seal stones out
  r.manual = false; r.grabbing = false; r.flipT = 0; r.spin = 0; r.bailT = RIDE.bailT; r.speed *= 0.35; r.crouch = 0;
  const F = flowOf(g); for (let k = (X ? X.steps : 1) + kitBailSteps(g); k > 0 && F.step > 1; k--) { F.step--; g.event('flowdown', F.step); } F.xp = 0; F.idle = 0; g.emit('bail', g.p.x, g.p.z, 0); g.event('bailed', why || '');
  if (X && X.flowKeep > 0 && F.step < (g.v2 ? flowTop(g) : 5)) F.xp = Math.round(X.flowKeep * FLOW.need[F.step]);       // CARD-13: Steady keeps that share of the Flow meter of the step the bail leaves (Catch Breath, Scar Ledger pick the step)
  if (X && X.keep > 0) { F.banked += X.keep; g.score2 = (g.score2 || 0) + X.keep * F.step; g.event('banked', X.keep); g.event('banner', X.keep + ' points kept.'); }       // Soft Wheels, the Steady tome
}

// returns true when the ride moved the duelist this tick (the run code then skips its own movement)
export function rideTick(g, dt, cmd, mx, mz, hasInput) {
  if (g.opts && g.opts.noRide) return false;       // a walker (the bots' control group)
  const p = g.p, r = p.ride || (p.ride = makeRide()), F = flowOf(g);
  r.stx = hasInput ? mx : 0; r.stz = hasInput ? mz : 0; r.jumpHeld = !!cmd.jump; r.xferHeld = !!(cmd.revert || (cmd.dash && cmd.kb)); r.grindHeld = !!(cmd.grind || cmd.use);       // (a trigger held at a park lip is the Transfer too)
  r.landKind = r.landKindT > 0 ? r.landKind : ''; if (r.landKindT > 0) r.landKindT -= dt; if (r.stumbleT > 0) r.stumbleT -= dt; if (r.revertSlideT > 0) r.revertSlideT -= dt;       // (for the view: the last landing's kind for 1.2 s, the stumble and the revert slide while they play)       // (the jump held as the card meets a park lip is a Transfer out, see pop)
  if (r.stickOn) { r.stickIdle = hasInput ? 0 : (r.stickIdle || 0) + dt; r.stickT -= dt; const cd = wrapA((g.camYaw || 0) - r.stickYaw0), e = wrapA(r.stickRot - cd); if (!r.on || cmd.camHand || r.stickIdle > 0.4 || r.stickT <= 0 || Math.abs(e) < 0.2) r.stickOn = false; else if (hasInput && Math.abs(wrapA(atan2(mx, mz) - r.stickRef - cd)) < 1.3) { const c = cos(e), s = sin(e), nx = mx * c + mz * s; mz = mz * c - mx * s; mx = nx; } }       // see flipStick: only the stick still held the way it was (forward into the wall), never while the player turns the camera by hand (then the stick goes where the camera looks)
  if (hasInput && r.on && !r.stickOn && !cmd.camHand) { const cf = (g.camYaw || 0) + 3.141592653589793; if (Math.abs(wrapA(atan2(mx, mz) - cf)) < 0.5 && Math.abs(wrapA(r.heading - cf)) < 1.2) { const PK = parksOf(g), ps = PK && PK.surface(p.x, p.z); if (ps && ps.kind !== 'skirt') { mx = sin(r.heading); mz = cos(r.heading); } } }       // in a park, a stick held forward while the ride camera trails the card means straight on, not toward where the lagging camera looks (else every crossing drifts and the line rolls out of the end of a half pipe)
  if (r.on) { shrineRide(g, p, r, dt); if (F3(g)) fifthTick(g, p, r, false); } rollersTick(g, dt);
  if (F.step > 1) { F.idle += dt; if (F.idle > FLOW.idle + (g.mods.flowHold || 0)) { F.step--; F.idle = 0; F.xp = 0; g.event('flowdown', F.step); } }
  const hs = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
  if (!r.on) p.iframeT = 0;
  if (!r.on) {
    // (riding on speed alone starts only from a foot slide, and only once the card has been kicked out this run: running down a hill never puts anyone on the card)
    // kick the card out: SLIDE pressed after at least 0.4 s of running at full speed mounts at once, anywhere, flat sand included (and a fast enough slide or slope still mounts on its own)
    const slidePress = !!cmd.slide && !r.slideWas; r.slideWas = !!cmd.slide; if (slidePress && r.runT > 0) r.kickArm = true; if (!cmd.slide) r.kickArm = false;       // a press a moment early still counts while it is held
    r.runT = p.grounded && hasInput && hs >= 6 && p.dashT <= 0 ? (r.runT || 0) + dt : 0;       // running (soft sand slows the run to about 7 m/s, so the bar is 6)
    if ((slidePress || (cmd.slide && r.kickArm)) && r.runT >= RIDE.kickRun) { r.on = true; r.heading = atan2(p.vx, p.vz); r.speed = Math.max(hs, RIDE.kickTo); r.combo = newCombo(); r.jumpWas = !!cmd.jump; r.dashWas = !!cmd.dash; r.useWas = !!cmd.use; r.manualHold = true; p.sliding = false; r.runT = 0; g.rideKicks = (g.rideKicks || 0) + 1; g.emit('ride', 1, 0, 0); }
    else if (g.opts && g.opts.card) { r.on = true; r.heading = hs > 0.5 ? atan2(p.vx, p.vz) : (p.face || 0); r.speed = Math.max(hs, LAUNCH.startSpeed); r.combo = newCombo(); r.jumpWas = !!cmd.jump; r.dashWas = !!cmd.dash; r.useWas = !!cmd.use; p.sliding = false; g.rideKicks = (g.rideKicks || 0) + 1; g.emit('ride', 1, 0, 0); }       // always on the card (owner, 27 Nov): the run starts on it and never leaves it
    else if (p.grounded && p.sliding && hs >= RIDE.mountAt && p.dashT <= 0 && (g.rideKicks || 0) > 0) { r.on = true; r.heading = atan2(p.vx, p.vz); r.speed = hs; r.combo = newCombo(); r.jumpWas = !!cmd.jump; r.dashWas = !!cmd.dash; r.useWas = !!cmd.use; p.sliding = false; g.emit('ride', 1, 0, 0); }
    else return false;
  }
  const jumpPress = !!cmd.jump && !r.jumpWas, jumpRel = !cmd.jump && r.jumpWas, dashPress = !!cmd.dash && !r.dashWas && !cmd.kb, usePress = !!cmd.use && !r.useWas;
  const flipPress = !!cmd.flip && !r.flipWas, grindPress = !!cmd.grind && !r.grindWas, grabPress = !!cmd.grab && !r.grabWas, spinPress = !!cmd.spin && !r.spinWas; r.flipWas = !!cmd.flip; r.grindWas = !!cmd.grind; r.grabWas = !!cmd.grab; r.spinWas = !!cmd.spin;       // the feel pass: keyboard J flips, K grabs, L grinds, Q and E spin (Shift is the revert on the keyboard, so it never flips)
  const trigAir = !!(cmd.dash && cmd.kb) && !p.grounded && !r.grind, revertPress = (!!cmd.revert && !r.revertWas) || (trigAir && !r.trigAirWas); r.revertWas = !!cmd.revert; r.trigAirWas = trigAir; if (jumpPress) r.jumpPT = (r.clk || 0);       /* the boost trigger in the air is the revert (on the ground it boosts) */ const specialPress = !!cmd.special && !r.specialWas; r.specialWas = !!cmd.special;
  if (r.iT > 0) r.iT -= dt; p.iframeT = r.iT > 0 ? r.iT : 0;       // i-frames from an ollie pop or a Slam Drop landing
  r.clk = (r.clk || 0) + dt; if (r.specialT > 0) r.specialT -= dt;
  if (r.grindOwed && !r.grind && r.clk - r.grindOff >= GRIND.chain) { addTrick(g, r, r.grindOwed[0], r.grindOwed[1]); r.grindOwed = null; }       // a rail line that ran out: paid once, as one trick, when no next piece took the card
  { const B = F; B.boost = Math.min(1, (B.boost === undefined ? 1 : B.boost) + LAUNCH.boostRefill * dt); if (cmd.dash && cmd.kb && !r.boostWas && B.boost >= LAUNCH.boostCost && !(r.bailT > 0) && (r.grind || (p.grounded && !r.pw))) { B.boost -= LAUNCH.boostCost; r.speed = Math.min(RIDE.top + 4, r.speed + LAUNCH.boostSpeed); r.boostT = 0.35; g.emit('boost', p.x, p.z, 0); } r.boostWas = !!(cmd.dash && cmd.kb); if (r.boostT > 0) r.boostT -= dt; }
  const fy = cmd.f || 0; let flick = false; if (fy > 0.7 && !r.upHeld) { r.up2 = r.up1; r.up1 = r.clk; }       /* the last two pushes up on the stick (the Boost Pop) */ if (fy > 0.7) { if (r.dnT !== undefined && r.clk - r.dnT < 0.25 && !r.upHeld) r.flickPend = r.clk; r.upT = r.clk; r.upHeld = true; } else r.upHeld = false; if (fy < -0.7) { if (r.upT !== undefined && r.clk - r.upT < 0.25 && !r.dnHeld) r.flickPend = r.clk; r.dnT = r.clk; r.dnHeld = true; } else r.dnHeld = false;       // Shift: a short card boost from the boost meter, which landed tricks fill
  if (r.flickPend !== undefined) { if (Math.abs(fy) < 0.3) { flick = true; r.flickPend = undefined; } else if (r.clk - r.flickPend > 0.3) r.flickPend = undefined; }       // a flick is let go at once: held back it stays a brake       // up then down quickly, or down then up: a manual
  { const d = dir4(cmd), m = (cmd.f || 0) * (cmd.f || 0) + (cmd.r || 0) * (cmd.r || 0); if (m > 0.36) (r.dirT || (r.dirT = [-9, -9, -9, -9]))[d] = r.clk; }
  r.jumpWas = !!cmd.jump; r.dashWas = !!cmd.dash; r.useWas = !!cmd.use; if (!cmd.slide) r.manualHold = false; if (r.manualHold) cmd = Object.assign({}, cmd, { slide: false });
  if (r.bailT > 0) { r.bailT -= dt; r.speed = Math.max(0, r.speed - 18 * dt); step(g, p, r, dt); groundFollow(g, p, r, dt); if (r.bailT <= 0 && r.speed < RIDE.dismountAt) dismount(g, p, r); return true; }
  if (r.echo) { r.echo.t -= dt; if (r.echo.t <= 0) { const E = r.echo, s0 = g.nameSrc('landing-slam'); r.echo = null; explode(g, E.x, E.y, E.z, E.rad, 0, E.dmg, 0xffe08a, 'Echo slam'); g.curSrc = s0; g.emit('slam', E.x, E.z, E.rad); } }
  if (r.loop) { loopTick(g, p, r, dt); return true; }
  if (r.grind) { grindTick(g, p, r, dt, cmd, jumpPress); return true; }
  if (p.grounded && r.speed >= 13 && !(r.loopCd > 0)) { for (const q of pipesNear(g, p.x, p.z, 9)) { const [x, y, z, ux, uz, R] = q, dx = p.x - x, dz = p.z - z, al = dx * ux + dz * uz, lat = Math.abs(-dx * uz + dz * ux), hx = sin(r.heading), hz = cos(r.heading), dot = hx * ux + hz * uz;
    if (lat < 1.3 && Math.abs(dot) > 0.85 && Math.abs(al) < 0.9) { const d = dot > 0 ? 1 : -1; r.loop = { x: x + ux * al, y: p.y, z: z + uz * al, ux: ux * d, uz: uz * d, R, th: 0 }; addTrick(g, r, 'Full Pipe', POINTS.loop); g.emit('loop', x, z, R); return true; } } }       // a full pipe at 13 m/s or more: the card sticks and rides the loop
  if (r.loopCd > 0) r.loopCd -= dt;
  if (p.grounded) {
    // carve toward the stick; slope, sand and pushing
    // pulling the stick back brakes (no carve): below 7 m/s the duelist steps off and runs
    if (r.chain > 0) { r.chainT -= dt; if (r.chainT <= 0) endLine(g, r); }       // the bowl line runs out on the ground
    if (r.revertHold > 0 && !r.manual) { r.revertHold -= dt; if (r.revertHold <= 0) bank(g, r); }       // a Revert held the combo open: with no manual and no new pop in that time it banks
    if (flick && !r.manual && comboValue(r.combo) > 0) startManual(g, r, true);       // up-down or down-up on the ground with a combo open: a manual
    if (r.sl180) { const S = r.sl180; S.t -= dt; r.speed = Math.max(0, S.v * S.t / CTRL.slide180T); if (S.t <= 0) { r.sl180 = null; r.heading += 3.141592653589793; r.speed = S.v * CTRL.slide180Keep; } step(g, p, r, dt); if (p.grounded) groundFollow(g, p, r, dt); return true; }       // the 180 slide: the card slides on to a stop, then rides out the other way
    if (r.arc) r.vertG = Math.max(r.vertG || 0, 1.5); if (r.vertG > 0) r.vertG -= dt;       // on a transition, and for 1.5 s after it or after a lip air or a wall turn, the stick behind is never the brake
    if (r.vertG > 0 && !r.manual && hasInput && (mx * sin(r.heading) + mz * cos(r.heading)) < -0.5) { mx = -mx; mz = -mz; }       /* the card has just been turned round by a wall: a stick still held the way that was forward steers along the travel as it did before the turn (it used to carve the card round to face it; with the true stop it would park the rider in the middle of a pump) */
    if (r.vertG > 0) r.vertG -= dt; let back = !r.manual && !(r.vertG > 0) && hasInput && (mx * sin(r.heading) + mz * cos(r.heading)) < -0.5;       // for 1.5 s after a vert the stick behind is not a brake: the card carves round instead
    if (back && grabPress && r.speed > 6) { r.sl180 = { t: CTRL.slide180T, v: r.speed }; r.pslide = true; addTrick(g, r, 'Powerslide 180', 120); g.emit('slide180', p.x, p.z, 0); step(g, p, r, dt); if (p.grounded) groundFollow(g, p, r, dt); return true; }
    if (hasInput && !back) { const want = r.manual ? r.heading + (mx * cos(r.heading) - mz * sin(r.heading)) * 1.2 : atan2(mx, mz) /* in a manual the stick's sideways part steers; along the card it is the balance */, d = wrapA(want - r.heading), sk = Math.max(0, Math.min(1, (r.speed - 8) / 22)), lim = (RIDE.turnLow !== undefined ? RIDE.turnLow + (RIDE.turnHigh - RIDE.turnLow) * sk : RIDE.carve) * dt; const ease = Math.abs(d) * Math.min(1, 10 * dt), st = Math.min(lim, ease); r.heading += d > 0 ? st : -st; }       // a carve eases into the line the stick asks for (a capped rate that settles, never a robotic stop)
    if (back) { r.speed = Math.max(0, r.speed - RIDE.brake * dt); if (r.speed < 0.3 && !cmd.grab && !r.halt) { r.speed = 0; r.halt = true; r.haltRel = false; } }       /* the stick back is the brake, down to a true stop: the card stays where it is, facing the way it was going (no kick turn) */
    if (r.halt) {       // stopped: it stays stopped with the stick back or let go. The stick let go and pushed a new way (or rolled off the back), or the crouch: the card pivots on the spot to face the stick, then pushes off
      const sb = hasInput && (mx * sin(r.heading) + mz * cos(r.heading)) < -0.5; if (!hasInput) r.haltRel = true;
      let go = (hasInput && (r.haltRel || !sb)) || (cmd.jump && !sb) || r.manual;
      if (go && hasInput) { const d = wrapA(atan2(mx, mz) - r.heading), lim = HALT.pivot * dt; r.heading += d > lim ? lim : d < -lim ? -lim : d; if (Math.abs(d) > HALT.face) go = false; }
      if (go) r.halt = false; else { r.speed = 0; r.brake = Math.min(1, (r.brake || 0) + (sb ? dt : -dt) / HALT.ease); if (r.brake < 0) r.brake = 0; r.stopped = true; r.push = 0; r.pushPh = 0; r.crouch = 0; r.charge = 0; step(g, p, r, dt); if (p.grounded) groundFollow(g, p, r, dt); return true; } }
    r.brake = Math.max(0, Math.min(1, (r.brake || 0) + (back ? dt : -dt) / HALT.ease)); r.stopped = r.speed < 0.3;       // for the rider's pose: the brake leaned into (0..1), stood still
    const ax = sin(r.heading), az = cos(r.heading), dh = heightAt(p.x + ax * 1.2, p.z + az * 1.2) - heightAt(p.x, p.z), slope = r.arc || dh > 0.9 ? 0 : dh / 1.2;       // (an arc neither takes speed on the way up nor gives it on the way down: what the card has in a pipe is what the push or the crouch gave it)
    let acc = -slope * RIDE.downhill * (slope > 0 ? BOWL.uphill : 1) * (cmd.jump && slope < 0 ? LAUNCH.tuck : 1) - RIDE.friction;       // a tuck (crouching) down a face adds a little speed       // pump: crouching down the back of a roller or into a dip gains more
    // a wall steeper than about 40 degrees ahead at speed (a half-pipe, a bowl wall): the card goes up it and comes back down facing the other way (vert air)
    if (dh / 1.2 > 0.85 && dh < 3 && r.speed > BOWL.vertFrom && !r.manual && !r.pw && heightAt(p.x + ax * 3, p.z + az * 3) - heightAt(p.x, p.z) > 2.7) { p.vy = Math.min(12, Math.max(7, r.speed * 0.6)); p.grounded = false; r.airT = 0; r.vert = true; r.vertKeep = r.speed; r.vertN = r.combo.n + 1; r.vertG = 1.5; r.heading += 3.141592653589793; flipStick(g, r, r.heading - 3.141592653589793); r.speed *= 0.18; r.lastLandVy = 0; addTrick(g, r, 'Vert', POINTS.vert); g.emit('ollie', 2, 0, 0); if (g.mods.canyonVert > 0 && g.map.regionAt && g.map.regionAt(p.x, p.z).type === 3) { p.hp = Math.min(p.maxHp, p.hp + 3 * g.mods.canyonVert); F.idle = Math.max(-g.mods.canyonVert, F.idle - g.mods.canyonVert); } return true; }       /* Canyon Spur */ if (slope > 0.12 && g.map.regionAt && g.map.regionAt(p.x, p.z).type === 0) acc -= RIDE.soft;
    const wk = g.windT > 0 ? 2 : 1, fwd = hasInput && (mx * ax + mz * az) > 0.5; if (RIDE.pushMax !== undefined) { if (!back && r.speed < RIDE.pushTo * wk) acc += RIDE.push * wk; if (fwd && r.speed < RIDE.pushMax * wk) acc += RIDE.push * wk; } else if (fwd && r.speed < RIDE.pushTo * wk) acc += RIDE.push * wk;
    { const pushing = !back && !r.manual && !cmd.jump && (RIDE.pushMax !== undefined ? r.speed < RIDE.pushTo * wk || (fwd && r.speed < RIDE.pushMax * wk) : fwd && r.speed < RIDE.pushTo * wk); r.pushT = (r.pushT || 0) - dt; if (pushing && r.pushT <= 0) { r.pushT = HALT.strokeEvery; r.pushPh = HALT.stroke; }
      if (r.pushPh > 0) { r.pushPh -= dt; r.push = r.pushPh > 0 ? Math.max(0, Math.min(1, sin(3.141592653589793 * (1 - r.pushPh / HALT.stroke)))) : 0; } else r.push = 0; }       // one push stroke about every 0.9 s while the card is being pushed up to its speed: a pulse for the rider's pose (the speed itself is the same smooth push as ever)
    if (cmd.jump && !back && !r.manual && r.speed < RIDE.crouchTo * wk) acc += RIDE.crouchPush;       // crouched (the jump held): the card digs in and runs up to its true top
    const top = RIDE.top * (1 + g.mods.move * 0.5) * kitTop(g); r.speed = Math.max(fwd ? Math.min(r.speed, RIDE.holdMin) : 0, Math.min(top, r.speed + acc * dt)); if (fwd && r.speed < RIDE.holdMin) r.speed = Math.min(RIDE.holdMin, r.speed + RIDE.push * 2 * dt);       // the stick held forward kicks along: a dune climb never drops the rider below 8.5 m/s
    if (revertPress && !r.manual && comboValue(r.combo) > 0) startManual(g, r, false);       // the manual button on the ground, with a combo open: a manual
    if (cmd.grab && !r.manual) { if (!r.pslide) { r.pslide = true; addTrick(g, r, 'Powerslide', 120); } r.speed = Math.max(0, r.speed - CTRL.powerslideBrake * dt); if (hasInput) { const want = atan2(mx, mz), d = wrapA(want - r.heading), lim = CTRL.powerslideTurn * dt; r.heading += d > lim ? lim : d < -lim ? -lim : d; } } else r.pslide = false;       // grab on the ground: a Powerslide, a sharp drift that kills speed
    if (r.manual) { manualTick(g, p, r, dt, cmd, jumpPress, hasInput ? mx * ax + mz * az : 0); if (!r.manual) return true; }
    if ((grindPress || (usePress && !/\{use\}/.test(g.prompt || ''))) && !r.manual && trySnap(g, p, r, cmd, true, true)) return true;       // GRIND pressed on the ground beside a rail, a ledge or a lip: the card hops onto it
    // the ollie: hold to crouch, release to pop
    if (cmd.jump) r.crouch = Math.min(LAUNCH.chargeT, r.crouch + dt); r.charge = Math.min(1, r.crouch / LAUNCH.chargeT);       // (charge 0..1: the glow)       // the crouch charge builds over 0.6 s and holds
    if (jumpRel && r.crouch > 0 && r.pw && wallUp(g, p, r)) { r.relT = r.clk; r.relK = Math.min(1, r.crouch / LAUNCH.chargeT); r.crouch = 0; r.charge = 0; }       // the jump let go on the way up a ramp's wall is not an ollie off the wall (that threw the card out over the deck): the lip launches it, straight up and back in, or out with the stick held forward
    if (jumpRel && r.crouch > 0) { const lip = lipAhead(g, p, r), perfect = lip >= 0 && lip <= LAUNCH.perfectT, carry = slope > 0.04 ? Math.max(0, r.speed - LAUNCH.carryFrom) * LAUNCH.carryK * Math.min(1, slope * 4) : 0;       // a pop just before a lip or a crest: a Perfect Pop; the speed carried up a face adds height
      const h = ((RIDE.popLo + (RIDE.popHi - RIDE.popLo) * Math.min(1, r.crouch / LAUNCH.chargeT)) * (perfect ? LAUNCH.perfectK : 1) + carry) * (1 + (g.mods.ridePop || 0)); const bp = r.up2 !== undefined && r.clk - r.up2 < CTRL.boostPopWin && r.clk - r.up1 < CTRL.boostPopWin; if (bp) { r.speed = Math.min(RIDE.top + 4, r.speed + CTRL.boostPop); r.up1 = r.up2 = undefined; r.boostT = 0.35; addTrick(g, r, 'Boost Pop', 100); g.emit('boost', p.x, p.z, 1); }       /* up, up, release: the pop leaves faster (set up before a ramp) */ r.lastPop = { h, speed: r.speed, perfect, carry, boost: bp }; if (perfect) { addTrick(g, r, 'Perfect Pop', LAUNCH.perfectPts); g.emit('perfectpop', p.x, p.z, 0); } p.vy = Math.sqrt(2 * RIDE.gravity * h * (1 + g.mods.jumpH)); p.grounded = false; r.crouch = 0; r.charge = 0; r.airT = 0; r.iT = CTRL.iframes; p.iframeT = r.iT; g.emit('ollie', h, 0, 0); }
    if (cmd.jump && !r.pw && climbOut(g, p, r)) return true;       // the jump held against a wall in a skate place: the card airs up onto its top (no pit in a place ever keeps the rider)
    step(g, p, r, dt); if (p.grounded) groundFollow(g, p, r, dt); if (p.grounded && (kickerTick(g, p, r) || quarterTick(g, p, r))) return true; if (!p.grounded && r.pw && !r.vert && !r.grind && p.vy > 0 && quarterTick(g, p, r, true)) return true;       // thrown off the top of a park wall a step short of its lip: that is the lip air too
    if (p.grounded && !r.manual && !(hasInput && (mx * sin(r.heading) + mz * cos(r.heading)) > -0.3) && !cmd.jump && !(r.vertG > 0) && r.speed < RIDE.dismountAt && !(back && g.opts && g.opts.card)) { bank(g, r); dismount(g, p, r); }       // only a stop, the brake or a bail takes the rider off: never while pushing forward or charging an ollie
    return true;
  }
  // in the air
  r.halt = false; r.stopped = false; r.push = 0; r.pushPh = 0; if (r.brake > 0) r.brake = Math.max(0, r.brake - dt / HALT.ease);
  if (revertPress && !r.grind && !r.wall && r.on) {
    if (r.vert && r.vertPark && r.vertTan > 0 && p.vy > 0) { const ox = -sin(r.heading), oz = -cos(r.heading), PK = parksOf(g), q = PK && PK.surface(p.x + ox * 1.2, p.z + oz * 1.2);       // over a lip, rising, with another transition falling away behind it (a spine): the transfer input carries the card over the peak into it with all its speed
      if (q && q.arc && q.arc.ux * ox + q.arc.uz * oz < -0.5) { r.heading = atan2(ox, oz); r.vertOut = undefined; r.speed = r.vertKeep || r.speed; r.vertTan = 0; r.noSnap = r.clk + CLIMB.noSnap; r.revertT = 0; r.revEat = true; addTrick(g, r, 'Transfer', POINTS.lip); g.emit('ollie', 2, 0, 0); } }
    else if (!r.vert) { const A = arcAt(g, p), hx = sin(r.heading), hz = cos(r.heading);       // off a deck, over the transition below: the transfer input pulls the card straight down onto the wall, and it rides out with its speed (a drop in from the air)
      if (A && hx * A.ux + hz * A.uz < -0.2 && p.y - heightAt(p.x, p.z) > 0.6) { r.vert = true; r.vertPark = true; r.vertKeep = Math.max(r.speed, RIDE.pushTo); r.vertN = r.combo.n + 1; r.vertOut = r.heading; r.vertTan = Math.sqrt(1 - A.cos * A.cos) / (A.cos > 0.03 ? A.cos : 0.03); r.speed = ARC.drift; p.vy = Math.min(p.vy, -14); r.revertT = 0; r.revEat = true; } }
  }
  if (F3(g) && jumpPress && !r.grind) { const B = F0(g), b0 = B.boost === undefined ? 1 : B.boost; if ((r.airJ || 0) < (g.mods.airJumps | 0) && b0 >= FEEL3.airCost) { B.boost = b0 - FEEL3.airCost; r.airJ = (r.airJ || 0) + 1; p.vy = Math.max(p.vy, Math.sqrt(2 * RIDE.gravity * FEEL3.airH)); r.slamDrop = false; r.dive = null; addTrick(g, r, 'Air Jump', 50); g.emit('ollie', 2, 0, 0); } }       /* Pay: an air jump spends the charge */
  if (r.dive) { const D = r.dive, dx = D.x - p.x, dz = D.z - p.z, d = Math.sqrt(dx * dx + dz * dz), dy = p.y - D.y, vv = -p.vy, tf = dy > 0 ? (Math.sqrt(vv * vv + 2 * RIDE.gravity * dy) - vv) / RIDE.gravity : 0.05; if (d > 0.3) r.heading = atan2(dx, dz); r.speed = Math.min(D.keep * 2 + 12, d / Math.max(0.05, tf)); }       /* Dive: the drop steers onto the line it picked */
  r.sl180 = null; r.charge = 0; r.airT += dt; if (g.rflow) g.rflow.airSec = (g.rflow.airSec || 0) + dt; if (hasInput && (mx * sin(r.heading) + mz * cos(r.heading)) < -0.5) r.speed = Math.max(0, r.speed - RIDE.brake * 0.5 * dt);       // pulling back in the air still slows the card
  if (hasInput) { const want = atan2(mx, mz), lock = r.vertOut !== undefined, d = wrapA(want - (lock ? r.vertOut : r.heading)), lim = RIDE.airTurn * dt, st = d > lim ? lim : d < -lim ? -lim : d; if (lock) r.vertOut += st; else r.heading += st; }       // over a park lip the card is locked to the wall's own line: the stick only aims the ride back down
  if (r.flipT > 0) { r.flipT = Math.max(0, r.flipT - dt); r.flipK = 1 - r.flipT / RIDE.flipTime; }
  const twoDirs = r.dirT && r.dirT.filter(t0 => r.clk - t0 < 0.35).length >= 2;
  if (false && (dashPress || (cmd.slide && !r.grabbing && !r.slideAirWas)) && twoDirs && r.specialReady && F.step === 5) { r.specialReady = false; addTrick(g, r, 'Royal Flush', POINTS.special); explode(g, p.x, p.y, p.z, 16, 0, 120, 0xfff2c0, 'Royal Flush'); F.step = 1; F.xp = 0; for (const q of g.field.monsters) if (q) q.cd = 0; g.emit('volley', p.x, p.z, 9); g.emit('special', p.x, p.z, 0); r.slideAirWas = !!cmd.slide; r.dirT = null; return true; }       // two directions then a face button, Flow full: the special
  r.slideAirWas = !!cmd.slide;
  const sp = specialTick(g, r, F, flipPress || dashPress, grabPress, grindPress, specialPress);
  if (!sp && (dashPress || flipPress)) { if (r.flipT > 0 && r.flipT < RIDE.flipTime - 0.05 && !r.doubled) { r.doubled = true; r.flipName = FLIPS[4]; r.flipT = RIDE.flipTime; r.flipK = 0; addTrick(g, r, r.flipName, POINTS.flip * (r.airT > 0.5 ? 1.6 : 1.2)); }       // tapped again mid-flip: a Double Flip, worth more with air to spare
    else if (r.flipT <= 0) { const d = dirN(cmd), k = d < 0 ? 3 : d; r.flipName = FLIPS[k]; r.flipT = RIDE.flipTime; r.flipK = 0; r.flipDir = FLIP_POSE[k]; r.doubled = false; addTrick(g, r, r.flipName, POINTS.flip); answerTrick(g, 'flip', p.x, p.y, p.z); } }
  if (!sp && (cmd.slide || cmd.grab) && !r.grabbing && r.flipT <= 0 && !r.slamDrop) { const d = dirN(cmd);
    if (d === 2 && p.vy < 0 && grabPress) { r.slamDrop = true; p.vy = Math.min(p.vy, CTRL.slamDropVy); addTrick(g, r, 'Slam Drop', 250); g.emit('ollie', 3, 0, 0); if (F3(g)) r.dive = diveTarget(g, p, r); }       // down + grab on the way down: a Slam Drop, straight down
    else { r.grabbing = true; r.grabT = 0; r.grabName = GRABS[d < 0 ? 3 : d]; } }
  if (r.grabbing) { if (cmd.slide || cmd.grab) r.grabT += dt; else { r.grabbing = false; const k = r.grabName === 'Method' ? 1.6 : r.grabName === 'Indy' ? 1.2 : 1; addTrick(g, r, r.grabName, (POINTS.grab + POINTS.grabPerSecond * r.grabT) * k); answerTrick(g, 'grab', p.x, p.y, p.z); } }       // Method: huge Flow (and it must be let go early enough: a held grab bails); Indy a little more
  const sx = cmd.r || 0; if (cmd.spin) r.spin += (cmd.spin > 0 ? 1 : -1) * RIDE.spinRate * (1 + (g.mods.rideSpin || 0)) * kitSpin(g) * dt; else if (sx * sx > 0.36 && !hasForward(cmd) && !r.wall) r.spin += (sx > 0 ? 1 : -1) * RIDE.spinRate * (1 + (g.mods.rideSpin || 0)) * kitSpin(g) * dt;       // the shoulders spin (pad), or the stick left or right
  if (false && usePress && r.specialReady && F.step === 5) { r.specialReady = false; addTrick(g, r, 'Royal Flush', POINTS.special); explode(g, p.x, p.y, p.z, 16, 0, 120, 0xfff2c0, 'Royal Flush'); F.step = 1; F.xp = 0; for (const q of g.field.monsters) if (q) q.cd = 0; g.emit('volley', p.x, p.z, 9); g.emit('special', p.x, p.z, 0); }
  // grind: auto-snap onto a rail while coming down, or with use
  if ((usePress || grindPress || (!(g.opts && g.opts.autoGrind === false) && !(r.clk < (r.noSnap || 0)))) && trySnap(g, p, r, cmd, usePress || grindPress || p.vy <= 1.5, usePress || grindPress)) return true;       // auto-grind as the card comes down, unless switched off (then GRIND snaps it)
  if (flick) r.manualArm = r.clk;
  if (r.revEat) r.revEat = false; else if (usePress || jumpPress || revertPress) r.revertT = RIDE.revertWin;       // a tap of USE or of OLLIE just before touching down: a revert
  else if (r.revertT > 0) r.revertT -= dt;
  r.lastLandVy = p.vy;
  if (r.wall) { const W = r.wall; W.t -= dt; const wallThere = heightAt(p.x - W.nx * 1.0, p.z - W.nz * 1.0) > p.y + 0.4;
    if (jumpPress && W.t < RIDE.wallT - 0.05) { r.wall = null; p.vy = Math.sqrt(2 * RIDE.gravity * RIDE.popHi * CTRL.wallplantH); r.speed += CTRL.wallplantSpeed; r.heading = atan2(sin(r.heading) + W.nx * 0.8, cos(r.heading) + W.nz * 0.8); r.airT = 0; r.iT = CTRL.iframes; addTrick(g, r, 'Wallplant', (POINTS.wallRide || 220) * 1.5); g.emit('ollie', 3, 0, 0); }       // ollie off a wall: a Wallplant, big height and speed
    else if (W.t <= 0 || !wallThere) r.wall = null;
    else { step(g, p, r, dt); p.vy = -RIDE.wallSink; p.y += p.vy * dt; const h0 = heightAt(p.x, p.z); if (p.y <= h0) { p.y = h0; r.wall = null; land(g, p, r, cmd); } return true; } }
  if (!(r.climbTop !== undefined && climbHold(p, r))) step(g, p, r, dt);
  const Gk = RIDE.gravity * (p.vy < 0 ? (r.slamDrop ? 1 : CTRL.fallMul) : 1) * (r.airT > CTRL.hangAfter && p.vy < CTRL.hangVy && p.vy > -CTRL.hangVy ? CTRL.hang : 1);       // a heavier arc: falls faster than it rises; a short hang at the top of big air only
  const h = heightAt(p.x, p.z); p.y += p.vy * dt - 0.5 * Gk * dt * dt; p.vy -= Gk * dt;
  if (p.y <= h) { p.y = h; land(g, p, r, cmd); }
  return true;
}
// seconds until the card reaches a lip: the end of a kicker, or a crest where the ground ahead starts to fall away (-1: none within 0.4 s)
export function lipAhead(g, p, r) {
  const ax = sin(r.heading), az = cos(r.heading), v = Math.max(1, r.speed), h0 = heightAt(p.x, p.z);
  const k = kickerAt(g, p, r); if (k) return Math.max(0, (k.len - k.a) / v);
  for (let s = 0.02; s <= 0.4; s += 0.02) { const d = v * s, h1 = heightAt(p.x + ax * d, p.z + az * d), h2 = heightAt(p.x + ax * (d + 1.5), p.z + az * (d + 1.5)); const s1 = (h1 - h0) / Math.max(0.3, d), s2 = (h2 - h1) / 1.5; if (s1 > -0.03 && s2 < s1 - 0.15 && s2 < 0.05) return s; }       // a crest: the climb (or the flat) ahead turns over into a fall
  return -1;
}
const hasForward = cmd => Math.abs(cmd.f || 0) > 0.6;
// a transition the card rides along its arc (gen/world/places.js, a quarter built with arc): { cos of the wall's angle here, ux, uz the way up it, top the height of its coping, vert }, or null
// the parks the ride reads: the sky arena's own ground while it is up (sim/sky.js S.parks: its pipe, its lip, its invisible wall), never the land's below it
const parksOf = g => { const S = g.sky; if (S && S.parks && S.state !== 'mouth') return S.parks; return g.map && g.map.world && g.map.world.parks; };
const arcAt = (g, p) => { const PK = parksOf(g), ps = PK && PK.surface(p.x, p.z); return ps && ps.arc ? (ps.arc.d = ps.d, ps.arc) : null; };
export const ARC = { lipCos: 0.1, lipD: 0.2, drift: 0.15, drift70: 0.5, popLo: 11.6, popHi: 14.2, stack: 0.5, clean: 1.03 };       // popLo, popHi: the card leaves at 11.6 to 14.2 m/s, 2.4 to 3.6 m over the coping (1 to 1.5 riders);       // the card leaves an arc's lip once the wall is within 6 degrees of vertical (or 0.2 m from a lip that is not); over a vertical lip it drifts back in at 0.15 m/s, so it comes down on the wall it left
// a sweep's invisible wall ahead of the card (gen/world/places.js, o.wall): { ux, uz } the way back in, or null
export const FENCE = { keep: 0.6 };
function fenceAhead(g, p, ax, az) { const PK = parksOf(g); if (!PK || !PK.surface) return null; for (const k of [0.5, 0.9, 1.4]) { const q = PK.surface(p.x + ax * k, p.z + az * k); if (q && q.fence) return q.fence; } return null; }
function step(g, p, r, dt) {
  const ax = sin(r.heading), az = cos(r.heading); p.vx = ax * r.speed; p.vz = az * r.speed; p.face = r.heading;
  let ak = 1, onArc = false; if (p.grounded) { const A = arcAt(g, p); if (A) { onArc = true; const into = ax * A.ux + az * A.uz, kOf = c => { const sl = Math.sqrt(1 - c * c) / c * into; return 1 / Math.sqrt(1 + sl * sl); }, c0 = A.cos > 0.05 ? A.cos : 0.05, tm = Math.sqrt(1 - c0 * c0) + 0.5 * r.speed * dt * kOf(c0) * into / A.R, cm = tm < 1 ? Math.sqrt(1 - tm * tm) : 0; ak = kOf(cm > 0.05 ? cm : 0.05);       /* (the wall's angle half a step on: the curve is followed, not its tangent) */ const adv = r.speed * dt * ak * (ax * A.ux + az * A.uz), room = A.d - 0.02; if (!A.hip && adv > room && adv !== 0) ak *= (room > 0 ? room : 0) / adv; } }       /* (never across the lip in one step: the lip lets the card go; a card stopped, or running along the lip, right at it is not clamped: 0 / 0 made its place NaN) */       // on a transition ridden along its arc the speed is the speed over the curve: the steeper the wall, the less of it is travel across the ground (at a vertical lip the card climbs straight up)
  let blocked = moveXZ(p, p.vx * dt * ak, p.vz * dt * ak, CFG.player.radius, (r.pw = parkWall(g, p)) ? (onArc ? 99 : 3.2) : p.grounded ? 1.4 : CFG.player.stepUp);       // a park bowl's wall is ground to ride, never a wall to hit; the card hovers, so a kerb, a step or a ledge up to 1.4 m is floated over, never a stop
  if (blocked && !p.grounded) { const Fw = fenceAhead(g, p, ax, az); if (Fw) { const vn = ax * Fw.ux + az * Fw.uz; if (vn < 0) { r.heading = atan2(ax - 2 * vn * Fw.ux, az - 2 * vn * Fw.uz); r.speed *= FENCE.keep; if (r.vertOut !== undefined) r.vertOut = r.heading; } blocked = 0; } }       // a sweep's invisible wall (a sky arena's rim): the card is turned back in off it, never a crash or a wall ride on air
  if (blocked && RIDE.headOn !== undefined) {
    const nx = blocked & 1 ? (ax > 0 ? -1 : 1) : 0, nz = blocked & 2 ? (az > 0 ? -1 : 1) : 0, into = -(ax * nx + az * nz) / (Math.sqrt(nx * nx + nz * nz) || 1), square = (blocked & 3) === 3 || into > sin(RIDE.headOn * 0.017453292519943295);
    if (!square) {       // glancing: along the wall, most of the speed kept; in the air at speed it is a wall ride
      const tx = nx ? 0 : ax, tz = nz ? 0 : az, tl = Math.sqrt(tx * tx + tz * tz) || 1; r.heading = atan2(tx / tl, tz / tl); if (!(r.deflT > g.t)) r.speed *= RIDE.deflectKeep; r.deflT = g.t + 0.35;       /* one price per glance: a stick held into the wall slides the card along it, never grinds it down tick by tick */
      if (!p.grounded && r.speed >= RIDE.wallMin && !r.wall && (!(g.opts && g.opts.autoGrind === false) || r.grindHeld) && heightAt(p.x - nx * 0.9, p.z - nz * 0.9) - p.y > RIDE.wallTall) { r.wall = { t: RIDE.wallT, nx, nz }; p.vy = Math.max(p.vy, 0); addTrick(g, r, 'Wall Ride', POINTS.wallRide || 220); g.emit('ollie', 2, 0, 0); }
    } else if (p.grounded && r.speed > 10 && !(r.wallieT > g.t)) { r.wallieT = g.t + 1; p.grounded = false; p.vy = 6; r.airT = 0; r.lastLandVy = 0; r.speed *= 0.75; r.heading += Math.PI; flipStick(g, r, r.heading - Math.PI); addTrick(g, r, 'Wallie', 150); g.emit('ollie', 2, 0, 0); }       // head-on on the ground: the card pops back off the wall (never a dead stop)
    else if (!p.grounded && r.speed > 4 && (r.jumpHeld || r.clk - (r.jumpPT === undefined ? -9 : r.jumpPT) < CTRL.plantWin)) { const h0 = r.heading; r.jumpPT = undefined; r.wall = null; r.vertOut = undefined; r.heading += Math.PI; flipStick(g, r, h0); p.vy = Math.sqrt(2 * RIDE.gravity * RIDE.popHi * CTRL.plantH); r.speed = Math.max(6, r.speed * CTRL.plantKeep); r.airT = 0; r.lastLandVy = 0; r.iT = CTRL.iframes; addTrick(g, r, 'Wall Bounce', (POINTS.wallRide || 220) * 1.2); g.emit('ollie', 3, 0, 0); }       // head-on in the air with the jump: the card plants on the wall and bounces back with height
    else if (!p.grounded && r.speed > 10) bail(g, r, 'wall');
    else { r.speed = Math.max(4, r.speed * 0.5); r.heading += Math.PI * 0.5; }       // slow and square: turn along it, keep rolling
  }
  else if (blocked && p.grounded && r.speed > 6 && !(r.wallieT > g.t)) { r.wallieT = g.t + 1; p.grounded = false; p.vy = 6; r.airT = 0; r.lastLandVy = 0; r.speed *= 0.75; r.heading += r.heading > 0 ? -0.35 : 0.35; addTrick(g, r, 'Wallie', 150); g.emit('ollie', 2, 0, 0); }       // a mesa foot or a wall met at speed: the card pops up off it (a wallie) and turns away
  else if (blocked) { const fast = r.speed > 15; r.speed = p.grounded ? Math.max(Math.min(r.speed, 4), r.speed * 0.6) : r.speed * 0.5; if (!p.grounded && fast) { bail(g, r, 'wall'); } }       // only a fast crash into a wall in the air bails; a slow bump on the ground slows the card but never kills it dead
  if (r.speed > 9) smashProps(g, p.x, p.z, CFG.player.radius + 0.3, true, c => { r.speed *= 0.93; addTrick(g, r, 'Smash', c.pts || POINTS.smash); });       // at speed the card goes through a prop, not round it: a small price in speed, a trick in the line
  resolveColliders(g.colliders, p, CFG.player.radius);
  if (r.speed > 12) { const n = breakVasesNear(g, p.x, p.z, 1.6); for (let i = 0; i < n; i++) addTrick(g, r, 'Smash', POINTS.smash); }
  sealTouch(g, p, r); if (r.speed > 14) closeCall(g, p, r);
  if (r.speed > 8 && RIDE.knock) runThrough(g, p, r);
}
// the feel pass: riding through small enemies throws them (a trick kill that counts toward the combo); a big one (golem, hunter) hops the card over it instead of stopping it
const SMALL = [1, 1, 1, 0, 1, 1, 0];       // by kind id: husk, runner, seer, golem, bloat, scarab, hunter
function runThrough(g, p, r) {
  const e = g.en, ax = sin(r.heading), az = cos(r.heading);
  for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z; if (dx * dx + dz * dz > 1.7 * 1.7 || Math.abs(e.y[i] - p.y) > 1.6) continue;
    if (SMALL[e.kind[i]] && !e.ace[i]) { g.curSrc = g.srcIndex ? g.srcIndex('run-through') : 0; damageEnemy(g, i, 9999, {}); g.curSrc = 0; if (!e.alive[i]) { addTrick(g, r, 'Run Through', RIDE.knock.points); g.emit('knock', e.x[i], e.z[i], r.heading); } }
    else if (p.grounded && !(r.bumpT > g.t)) { r.bumpT = g.t + 0.6; const v = r.speed;       // a big body (a golem, a hunter, an Ace) met at speed (AI v1 threat 1): the card loses 40% of its speed and the rider takes contact damage by speed, a stagger, never a bail unless stalled
      const who = (KIND_LIST[e.kind[i]] || {}).name || 'a big body';       // the body's own name on the kill-source label (it read 'a big body')
      if (v < 4) { bail(g, r, 'stalled'); g.hurtPlayer(6, true, who); }
      else { r.speed *= 0.6; aiHit(g, e.x[i], e.z[i]); g.hurtPlayer(Math.round(3 + v * 0.5), true, who); { const s0 = g.nameSrc('run-through'); damageEnemy(g, i, 20, { kx: ax, kz: az, knock: 1.2 }); g.curSrc = s0; } g.emit('stagger', p.x, p.z, v); } } }
}
// ---- shrines you ride (plan section 10): Ring Shrine, one lap of its ring rail grinded (a second lap lifts the tier); Gate Shrine, its five arches threaded in one go
const TWO_PI = 6.283185307179586, wrapPi = a => (a > 3.141592653589793 ? a - TWO_PI : a < -3.141592653589793 ? a + TWO_PI : a);
export function shrineTier(g) { const st = flowOf(g).step; return st >= 5 ? 'epic' : st >= 3 ? 'rare' : null; }       // the boon ring's Flow floor (a ridden shrine's and a park Boon zone's alike)
// rolling logs: roll for 4 s, slowing, flattening enemies in the way
export function rollersTick(g, dt) {
  for (const L of g.world.rollers || []) { if (L.t <= 0) continue; L.t -= dt; const k = Math.max(0, L.t / 4); L.x += L.vx * k * dt; L.z += L.vz * k * dt; L.y = heightAt(L.x, L.z); L.spin += 9 * k * dt; const e = g.en; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - L.x, dz = e.z[i] - L.z; if (dx * dx + dz * dz < 5) { const s0 = g.nameSrc('rolling-log'); damageEnemy(g, i, 12 * dt * 10, { noCrit: true }); g.curSrc = s0; } } }
}
// Full Moon Seal on a ridden shrine (one boon ring, Bible v127): a bail near a shrine already being ridden spoils its moon tier
function shrineBail(g) { const p = g.p; for (const s of (g.world && g.world.shrines) || []) { if (s.done || s.form === 'stand' || !(s.charge > 0)) continue; const dx = p.x - s.x, dz = p.z - s.z; if (dx * dx + dz * dz <= 70 * 70) s.bailed = true; } }
export function shrineRide(g, p, r, dt) {
  for (const s of g.world.shrines || []) {
    if (s.done || s.form === 'stand') continue; const dx = p.x - s.x, dz = p.z - s.z; if (dx * dx + dz * dz > 70 * 70) continue; const C = s.course || (s.course = shrineCourse(s.x, s.z));
    if (C.kind === 'ring') {
      const on = r.grind && r.grind.s[6] === 'ring' && Math.abs(r.grind.s[7] - s.x) < 1.5 && Math.abs(r.grind.s[8] - s.z) < 1.5;
      if (on) { const a = atan2(dz, dx); if (s.rLast !== undefined && s.rIdle < 0.8) s.ra += wrapPi(a - s.rLast); else s.ra = 0; s.rLast = a; s.rIdle = 0;
        const laps = Math.floor(Math.abs(s.ra) / TWO_PI); s.charge = Math.max(s.charge, Math.min(0.98, Math.abs(s.ra) / TWO_PI) * 5);
        if (laps >= 1 && !s.lap1) { s.lap1 = true; g.event('banner', 'A full lap of the Ring Shrine. Another clean lap lifts it.'); }
        if (laps >= 2) rideShrineDone(g, s, shrineTier(g), true, 'Two laps'); }
      else { s.rIdle = (s.rIdle || 0) + dt; if (s.lap1 && s.rIdle > 0.8) rideShrineDone(g, s, shrineTier(g), false, 'A lap'); }
    } else if (C.kind === 'bowl') {       // three laps ridden inside the marker stones (6 to 16 m out) within 20 s; under 12 s lifts the tier
      const d = Math.sqrt(dx * dx + dz * dz), a = atan2(dz, dx); if (d > 5 && d < 17) { if (s.bLast !== undefined) s.ba += wrapPi(a - s.bLast); else { s.ba = 0; s.bT = 0; } s.bLast = a; s.bT += dt; s.charge = Math.max(s.charge, Math.min(0.98, Math.abs(s.ba) / (3 * TWO_PI)) * 5);
        if (s.bT > 20) { s.ba = 0; s.bT = 0; } if (Math.abs(s.ba) >= 3 * TWO_PI) rideShrineDone(g, s, shrineTier(g), s.bT < 12, 'Three laps'); } else s.bLast = undefined;
    } else if (C.kind === 'spire') {       // air over the spire: clear its top by 0.3 m within 2 m of it; 2 m clear or a trick in that air lifts the tier
      const sp = C.spire, ex = p.x - sp.x, ez = p.z - sp.z, top = heightAt(sp.x, sp.z) + sp.h; if (!p.grounded && ex * ex + ez * ez < 3.5 * 3.5 && p.y > top + 0.3) { s.sp = Math.max(s.sp || 0, p.y - top); s.spTr = s.spTr || r.combo.n; }
      if (s.sp && p.grounded) rideShrineDone(g, s, shrineTier(g), s.sp > 2 || r.combo.n > (s.spTr || 0), 'Over the spire');
    } else if (C.kind === 'pipe') {       // one clean loop of its full pipe
      if (r.loop && Math.abs(r.loop.x - C.pipe.x) < 3 && Math.abs(r.loop.z - C.pipe.z) < 3) s.inLoop = true; if (s.inLoop && !r.loop) { s.inLoop = false; if (r.bailT <= 0) rideShrineDone(g, s, shrineTier(g), false, 'A loop'); }
    } else {
      s.gIdle = (s.gIdle || 0) + dt; if (s.gIdle > 6) { s.gn = 0; s.gDir = 0; }
      const prev = s.gPrev || (s.gPrev = []); C.arches.forEach((A, i) => { const ax = p.x - A.x, az = p.z - A.z, d = ax * A.ux + az * A.uz, lat = Math.abs(-ax * A.uz + az * A.ux), was = prev[i]; prev[i] = d;
        if (was === undefined || (was < 0) === (d < 0) || lat > 1.8 || p.y - heightAt(A.x, A.z) > 3.3) return;
        const dir = d > was ? 1 : -1, want = dir > 0 ? (s.gn || 0) : 4 - (s.gn || 0); if ((s.gDir && s.gDir !== dir) || i !== want) { s.gn = 0; s.gDir = 0; if (!((dir > 0 && i === 0) || (dir < 0 && i === 4))) return; }
        s.gDir = dir; s.gn = (s.gn || 0) + 1; s.gIdle = 0; s.charge = Math.max(s.charge, s.gn * 0.98); g.emit('arch', A.x, A.z, s.gn);
        if (s.gn >= 5) rideShrineDone(g, s, shrineTier(g), false, 'Five arches'); });
    }
  }
}
// a trunk, a cactus or a stone card passed within a hand of the card at speed: Close Call (once per thing for 4 s, and at most one a second, so pressing on two blockers side by side never farms it)
function closeCall(g, p, r) {
  const C = g.colliders; if (!C || !C.grid) return; if (g.t - (r.ccT || -9) < 1) return; const seen = r.ccSeen || (r.ccSeen = new Map()); const i0 = Math.floor((p.x - 3) / C.CELL), i1 = Math.floor((p.x + 3) / C.CELL), j0 = Math.floor((p.z - 3) / C.CELL), j1 = Math.floor((p.z + 3) / C.CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const a = C.grid.get(i * 4096 + j); if (!a) continue; for (const c of a) { if (c === r.ccLast || p.y > c.top || g.t - (seen.get(c) ?? -9) < 4) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.sqrt(dx * dx + dz * dz) - c.r - CFG.player.radius; if (d < 0.9) { r.ccLast = c; r.ccT = g.t; if (seen.size > 64) seen.clear(); seen.set(c, g.t); addTrick(g, r, 'Close Call', POINTS.closeCall); return; } } }
}
// a set's stones stay lit for 15 s from the first, through landings; a bail puts them out
// a seal stone lights as the card passes over it (within 2 m, on the ground or in the air); light all five of one set inside one combo and the set opens a free chest
function sealTouch(g, p, r) {
  for (const s of sealsNear(g, p.x, p.z, 3.0)) {
    const sid = s[3], dy = p.y - s[1]; if (dy < -1 || dy > 5) continue; const L = litOf(g); if (L.sealsDone[sid]) continue;
    const run = r.sealRun || (r.sealRun = {}); let E = run[sid]; if (!E || g.t - E.t > 15) { E = run[sid] = { k: [], t: g.t }; L.ver++; } const have = E.k, key = s[0] + ',' + s[2]; if (have.includes(key)) continue; have.push(key); addTrick(g, r, 'Seal', POINTS.seal); answerTrick(g, 'seal', s[0], s[1], s[2]); L.ver++; g.emit('seal', s[0], s[2], have.length);
    if (have.length >= sealSet(g, sid).length) { L.sealsDone[sid] = true; L.ver++; flowOf(g).sets = (flowOf(g).sets || 0) + 1; addTrick(g, r, 'Seal Set', POINTS.sealSet); const [tx, tz] = reachable(g.map, s[0] + sin(r.heading) * 6, s[2] + cos(r.heading) * 6); const wonder = sid === -1; g.world.cchests.push({ x: tx, y: heightAt(tx, tz), z: tz, open: false, rarity: wonder ? 'epic' : null, drop: true, trophy: true, seal: true }); g.emit('sealset', tx, tz, wonder ? 1 : 0); g.event('banner', wonder ? 'The wonder wakes: an epic chest rises.' : 'The seal stones wake: a chest rises.'); }
  }
}
export function litOf(g) { return g.rideLit || (g.rideLit = { cards: {}, sealsDone: {}, ver: 0 }); }
// the seal stones glowing now: every finished set, and the stones lit in the open combo
export function litSeals(g) { const L = litOf(g), r = g.p.ride, out = []; for (const sid in L.sealsDone) for (const s of sealSet(g, +sid)) out.push([s[0], s[1], s[2], 1]); if (r && r.sealRun) for (const sid in r.sealRun) { const E = r.sealRun[sid]; if (L.sealsDone[sid] || g.t - E.t > 15) continue; for (const k of E.k) { const [x, z] = k.split(',').map(Number); const s = sealSet(g, +sid).find(q => q[0] === x && q[2] === z); if (s) out.push([s[0], s[1], s[2], 0]); } } return out; }
function groundFollow(g, p, r, dt) {
  const lift = kickerLift(g, p, r), h = heightAt(p.x, p.z) + lift, prev = p.y;       // on a kicker's face the ground is the ramp (so the card climbs it instead of being thrown off its foot)
  if (lift > 0) { r.rvy = 0; p.y = h; return; }
  if ((r.arc = arcAt(g, p))) { const A = r.arc; r.landSnap = false; r.rvy = 0;
    if (prev - h > 0.35 && Math.abs(prev - A.top) < 0.25 && !(r.clk - (r.dropT === undefined ? -9 : r.dropT) < 0.5) && A.d > 0.03 && A.d < r.speed * dt + 0.05 && sin(r.heading) * A.ux + cos(r.heading) * A.uz < -0.2) { r.dropT = r.clk;       /* (once per drop in: at 26 m/s on a 70 to 78 degree lip the next step down the wall looked like another roll off the deck, and the card was put back on the lip tick after tick, showing its speed and going nowhere) */ const sh = A.d - 0.03; p.x += A.ux * sh; p.z += A.uz * sh; r.arc = arcAt(g, p) || A; p.y = heightAt(p.x, p.z); return; }       // a drop in: rolled off the deck over the coping, the card tips onto the top of the wall and rides it down (it does not sail out over the flat)
    p.y = h; return; }       // an arc holds the card all the way up and down: only its lip lets go (quarterTick)       // an arc holds the card all the way up and down: only its lip lets go (quarterTick)
  if (r.landSnap) { r.landSnap = false; r.rvy = 0; if (h >= prev - 0.35) { p.y = h; return; } }       // the first step after a landing: settling onto the ground is not a climb (it used to count as one, and threw the card off the next downslope)       // on the face: climb it; the lip throws the card (kickerTick), never a crest halfway up
  if (r.pw && h - prev > -1.5) { const PK = parksOf(g), ps = PK && PK.surface(p.x, p.z); if (ps && (ps.kind === 'wall' || ps.kind === 'floor') && ps.d > 1) { r.rvy = Math.min(Math.max(0, (h - prev) / Math.max(dt, 1e-4)), r.speed * 0.6); p.y = h; return; } }       // inside a park bowl the transition holds the card, up and down: only the lip throws it (the 2 m ground lattice leaves small kinks on a wall that used to launch it out over the lip)
  const kick = r.kickFace; r.kickFace = false;       // (a park's path kicker: on its face last step)
  if (h >= prev - 0.35) { const rvy = (h - prev) / Math.max(dt, 1e-4), sx = sin(r.heading), sz = cos(r.heading), ahead = (heightAt(p.x + sx * 0.8, p.z + sz * 0.8) - h) / 0.8 * r.speed;
    if (rvy > 0) { const PK = parksOf(g), ps = PK && PK.surface && PK.surface(p.x, p.z); if (ps && ps.kick) r.kickFace = true; }       // a path kicker's face steepens to its lip: the climb is carried to the lip itself, where the ground falls away below
    if (r.rvy > 4 && ahead < r.rvy * 0.35 && rvy > 0 && !r.kickFace) { p.y = h; p.grounded = false; p.vy = r.rvy * 0.95; r.airT = 0; r.lastLandVy = 0; if (r.rvy > 3 && r.speed > 13) { addTrick(g, r, 'Crest Launch', POINTS.crest); g.emit('crest', p.x, p.z, 0); } r.rvy = 0; return; }       // the lip of a ramp or a crest: the climb carries the card into the air
    r.rvy = Math.min(rvy, r.speed * 0.6); p.y = h; return; }       // the climb rate, capped at a 31-degree ramp: a step in the ground is not a launcher
  // the ground falls away faster than the card can follow: off the crest into the air, carrying the climb
  p.grounded = false; p.vy = Math.max(0, r.rvy) * 0.9; r.airT = 0;
  if (kick && r.rvy > 3) { p.vy = r.rvy; r.lastLandVy = 0; addTrick(g, r, 'Kicker', 80); g.emit('ollie', 3, 0, 0); return; }       // off a path kicker's lip: all the climb, and it counts as the world's kickers do
  if (r.rvy > 3 && r.speed > 13) { p.vy *= 1.15; addTrick(g, r, 'Crest Launch', POINTS.crest); g.emit('crest', p.x, p.z, 0); }       // a dune crest taken fast throws the card up a little more, and counts
}
const startManual = (g, r, flick) => { r.manual = true; r.manualFlick = !!flick; r.bal = 0; r.manualT = 0; r.comboT = comboWin(g); r.revertHold = 0; r.manFwdIgn = true; r.manRep = (r.combo.names.Manual || 0); };       // (a stick already held forward as the manual starts does not tip it: it counts once it has been let go)
function land(g, p, r, cmd) { r.climbTop = undefined; if (r.vert) r.vertG = 1.5;       /* (down from a lip air: the 1.5 s run from the landing, not from the pop) */ r.revertHold = 0; if (r.vertOut !== undefined) { r.heading = r.vertOut; r.vertOut = undefined; }
  if (r.dive) { r.speed = Math.max(r.speed, r.dive.keep); r.dive = null; } r.airJ = 0; if (F3(g)) { const v = fifthTick(g, p, r, true); if (v) addTrick(g, r, 'The Fifth', v); }
  p.grounded = true; r.landSnap = true; r.rvy = 0; const vy = r.lastLandVy || p.vy; p.vy = 0; const hop = r.chain > 0 && !r.vert && r.airT < 0.45 && r.combo.n === 0;       // a short hop off a bowl wall or a roller is not the end of a bowl line
  const bigAir = !r.vertPark && r.airT > (RIDE.bigAirT || 1.1); if (bigAir) addTrick(g, r, 'Big Air', POINTS.bigAir * r.airT);       // (a park lip air is as long as the wall makes it: not a Big Air)
  const halves = Math.round(Math.abs(r.spin) / 3.141592653589793), rem = Math.abs(Math.abs(r.spin) - halves * 3.141592653589793);
  if (halves > 0) addTrick(g, r, (halves * 180) + ' Spin', POINTS.spin180 * halves);
  // landing assist (touch, on by default; only at Flow x1 and x2): a wider landing angle, a flip nearly done counts, a grab still held is let go on touchdown
  const assist = !!(g.opts && g.opts.rideAssist) && flowOf(g).step <= 2; let letGo = false; if (assist && r.grabbing) { letGo = true; r.grabbing = false; addTrick(g, r, r.grabName, POINTS.grab + POINTS.grabPerSecond * r.grabT); }
  let clean = !r.grabbing && r.flipT <= (assist ? 0.16 : 0.1) && rem <= (assist ? 1.5708 : RIDE.sloppyTol); const sloppy = clean && rem > (assist ? RIDE.sloppyTol : RIDE.landTol);       // the nose against the travel: to landTol it snaps straight, to sloppyTol it stumbles, past it the card is side on and bails
  const why = r.grabbing ? 'grab' : r.flipT > 0.1 ? 'flip' : 'angle';       // a flip with 0.1 s or less to go finishes on touchdown (the feel pass: the finish grace)
  if (!clean && g.v2 && phoenix(g, why)) { clean = true; r.grabbing = false; }       // Phoenix Board: the bad landing is caught and lands clean
 r.spin = 0; r.flipT = 0; r.airT = 0;       // (the reason is read before the flip clock is cleared)
  r.landKind = clean ? (sloppy ? 'sloppy' : 'clean') : 'bail'; r.landKindT = 1.2; g.event('landing', r.landKind); pocketLand(g, r.landKind); thrumLand(g, r.landKind);
  if (!clean) { r.vert = false; r.vertKeep = 0; bail(g, r, why); return; }
  if (sloppy) { r.combo.pts *= RIDE.sloppyPay; r.stumbleT = 0.35; g.emit('stumble', p.x, p.z, rem); }
  if (r.vert) { r.vert = false; const tricked = r.combo.n > (r.vertN || 0), onArc = r.vertTan > 0 && !!arcAt(g, p), k = tricked ? BOWL.pump : onArc ? ARC.clean : BOWL.keep, cap = onArc ? Math.max(r.vertKeep || 0, RIDE.crouchTo) : RIDE.top;       /* (back on an arc clean: all the speed taken up the wall and 3% more, 6% after a trick, up to the crouch's own top: each pass can go a little higher, to a cap) */ r.speed = Math.min(cap, Math.max(r.speed, (r.vertKeep || 0) * k)); r.vertBack = r.speed; r.vertKeep = 0; } else r.vertBack = 0;       // back down a wall: the speed taken up it comes back, so two walls are a half pipe; a trick in that air pumps a little more
  if (r.slamDrop) { r.slamDrop = false; r.iT = CTRL.iframes; p.iframeT = r.iT; const R2 = CTRL.slamClear * CTRL.slamClear; for (const b of g.eb || []) if (b.on && (b.x - p.x) * (b.x - p.x) + (b.z - p.z) * (b.z - p.z) < R2) b.on = false; g.emit('slamdrop', p.x, p.z, 0); }       // a Slam Drop lands: i-frames, and the enemy shots near it are wiped (the slam itself fires as the combo banks)
  let rev = false; if (r.revertT > 0 && vy < -4) { addTrick(g, r, 'Revert', POINTS.revert); r.revertT = 0; rev = true; r.revertSlideT = 0.3; if (cmd.revert) { startManual(g, r, false); return; } }       // a revert chains into a manual while the button is held
  if (letGo) r.manualHold = true;       // the slide still held from the grab is not a manual
  if (r.manualArm !== undefined && r.clk - r.manualArm < 0.4) { r.manualArm = undefined; startManual(g, r, true); return; }       // flicked just before landing: land into a manual
  if ((cmd.revert || (cmd.slide && !letGo)) && comboValue(r.combo) > 0) { startManual(g, r, false); return; }       // the manual button held on landing: a manual, the combo stays open (C held still works)
  if (halves >= 2) answerTrick(g, 'spin', p.x, p.y, p.z); if (bigAir) answerTrick(g, 'air', p.x, p.y, p.z);
  if (bigAir && g.mods.duneAir > 0 && g.map.regionAt && g.map.regionAt(p.x, p.z).type === 0) { const k = 1 + 0.6 * g.mods.duneAir, s0 = g.nameSrc('dune-kite'); explode(g, p.x, p.y, p.z, 6 * k, 0, 14 * k, 0xf3c978, 'Dune Kite'); g.curSrc = s0; g.emit('slam', p.x, p.z, 6 * k); }       // Dune Kite
  { const ax = sin(r.heading), az = cos(r.heading), down = (heightAt(p.x, p.z) - heightAt(p.x + ax * 2, p.z + az * 2)) / 2, fall = atan2(-(vy || 0), Math.max(1, r.speed)), slope = atan2(down, 1), mis = Math.abs(fall - slope) * 57.3;       // AI v1 feel table: the angle between the fall and the ground along the travel
    if (r.vertBack > 0 && arcAt(g, p)) { r.speed = r.vertBack * (sloppy ? RIDE.sloppyKeep : 1); r.vertBack = 0; } else {       // back down onto an arc from its own lip: the speed taken up the wall and no more (the wall is steep enough that the fall would otherwise all run out as speed)
    r.speed *= down > 0.15 && mis < 20 ? 1.03 : mis < 35 ? 0.85 : 0.7; if (sloppy) r.speed *= RIDE.sloppyKeep;
    else if (down > 0.05 && mis < 35 && vy < 0) r.speed = Math.min(Math.max(r.speed, RIDE.top * (1 + g.mods.move * 0.5) * kitTop(g)), r.speed + -vy * down / Math.sqrt(1 + down * down) * RIDE.fallToSpeed);       // a clean landing in a transition: the fall runs out along the slope as speed
    if (r.vertBack > r.speed) r.speed = r.vertBack; r.vertBack = 0; } }       // along a downslope: all the speed and a little more; under 35 degrees off: 85%; worse: 70%, never a bail       // a landing on a downslope, along it, keeps all its speed
  F0(g).boost = Math.min(1, (F0(g).boost || 0) + comboValue(r.combo) * LAUNCH.boostPerPoint);       // landed tricks fill the boost
  { const e = g.en, tricked = Object.keys(r.combo.names).length > 0; if (tricked) for (let i = 0; i < e.max; i++) { if (!e.alive[i] || SMALL[e.kind[i]]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z; if (dx * dx + dz * dz < 9) { e.brace[i] = 0; e.root[i] = 0; const s0 = g.nameSrc('brace-break'); damageEnemy(g, i, 60, { kx: dx, kz: dz, knock: 4 }); g.curSrc = s0; addTrick(g, r, 'Brace Break', 300); g.emit('bracebreak', e.x[i], e.z[i], 0); g.emit('knock', e.x[i], e.z[i], r.heading); } } }       // a trick landed on a big body breaks its brace and throws it
  if (hop) { g.emit('land', p.x, p.z, -vy); return; }
  if (rev) { r.revertHold = CTRL.revertHold; r.vertPark = false; g.emit('land', p.x, p.z, -vy); return; }       // the Revert: the card slides round on the ramp and the combo stays open for a moment, for a manual or the next pop
  // the bowl line (owner, 28 Nov: back and forth in a bowl pulling tricks while the horde comes): a clean landing back down a park wall, or anywhere in the park while a line is going, is one more link
  if (r.vertPark || (r.chain > 0 && inBowl(g, p))) { const sig = r.combo.list.filter(n => !AUTO[n]).join('+'); r.vertPark = false; r.chain = (r.chain || 0) + 1; if (sig && sig !== r.chainSig) r.chainUp = (r.chainUp || 0) + 1; if (sig) r.chainSig = sig; else r.combo = newCombo();       /* an air with no trick of the rider's own keeps the line alive and pays nothing */ r.chainT = BOWL.lineT; g.emit('parkland', p.x, p.z, -vy); g.event('line', r.chain); } else endLine(g, r);
  bank(g, r); answerTrick(g, 'land', p.x, p.y, p.z); g.emit('land', p.x, p.z, -vy);
}
function manualTick(g, p, r, dt, cmd, jumpPress, along) {
  if (r.manualFlick) { if (jumpPress) { r.manual = false; r.manualFlick = false; addTrick(g, r, 'Manual', POINTS.manualPerSecond * (r.manualT || 0)); r.crouch = 0.001; return; } }       // a flick manual ends with an ollie, the combo still open
  else if (!cmd.slide && !cmd.revert) { r.manual = false; addTrick(g, r, 'Manual', POINTS.manualPerSecond * (r.manualT || 0)); bank(g, r); return; }
  const mt0 = r.manualT || 0; r.manualT = mt0 + dt; if (Math.floor(r.manualT) > Math.floor(mt0)) answerTrick(g, 'manual', p.x, p.y, p.z);
  r.comboT = comboWin(g);       // a manual holds the combo open; the balance is what ends it
  if (r.manFwdIgn && !(along > 0.5)) r.manFwdIgn = false; const inp = r.manFwdIgn || Math.abs(along) < 0.3 ? 0 : along;
  { const k = Math.min(MANUAL.growCap, Math.max(0, r.manualT - MANUAL.calm)), ez = (g.opts && g.opts.rideAssist ? GRIND.assist : 1) * balanceK(g), rp = 1 + MANUAL.repeat * Math.min(MANUAL.repeatCap, r.manRep || 0);
    if (r.manualT > MANUAL.calm / rp) r.bal += (r.bal * (MANUAL.lean + MANUAL.leanGrow * k) - Math.abs(sin(r.manualT * 2.3)) * (MANUAL.sway + MANUAL.swayGrow * k)) * ez * rp * dt;       // (it sags back onto the tail in pulses, so the hold is a push forward)
    r.bal += inp * MANUAL.fix * dt; }
  if (r.bal >= 1) { r.manual = false; r.manualFlick = false; r.bal = 0; addTrick(g, r, 'Manual', POINTS.manualPerSecond * r.manualT); bank(g, r); }       // pushed right forward: the nose comes down, the manual ends clean and banks (the way off on purpose)
  else if (r.bal <= -1) { r.manual = false; r.bal = 0; bail(g, r, 'balance'); }       // tipped back onto the tail: a bail, the combo is lost
}
// Dive: the rail or lip under the card's line of fall that it can reach, nearest first (looks ahead by the speed it carries)
function diveTarget(g, p, r) { const hx = sin(r.heading), hz = cos(r.heading), look = r.speed * FEEL3.diveLook, cx = p.x + hx * look * 0.5, cz = p.z + hz * look * 0.5; let best = null, bs = 1e18;
  for (const s of railsNear(g, cx, cz, Math.max(10, look))) { const dx = s[3] - s[0], dz = s[5] - s[2], L2 = dx * dx + dz * dz; if (L2 < 0.25) continue; let t = ((cx - s[0]) * dx + (cz - s[2]) * dz) / L2; t = Math.max(0.1, Math.min(0.9, t));
    const qx = s[0] + dx * t, qz = s[2] + dz * t, qy = s[1] + (s[4] - s[1]) * t, ox = qx - p.x, oz = qz - p.z, d2 = ox * ox + oz * oz, dy = p.y - qy; if (dy < 1.5) continue; const d = Math.sqrt(d2); if (d > 4 && (ox * hx + oz * hz) / d < 0.2) continue;
    const vv = -Math.min(p.vy, CTRL.slamDropVy), tf = (Math.sqrt(vv * vv + 2 * RIDE.gravity * dy) - vv) / RIDE.gravity; if (d > (r.speed * 2 + 12) * tf) continue; const sc = d2 + dy * dy * 0.2; if (sc < bs) { bs = sc; best = { x: qx, z: qz, y: qy, keep: r.speed }; } }
  return best; }
// ---- grinds
function trySnap(g, p, r, cmd, down, press) {
  const rails = railsNear(g, p.x, p.z, 8), SR = (F3(g) ? Math.min(FEEL3.snapMax, RIDE.snap * (1 + Math.max(0, (r.dive ? r.dive.keep : r.speed) - FEEL3.snapFrom) / FEEL3.snapPer)) : RIDE.snap) * (press ? GRIND.pressSnap : 1); let best = null, bd = SR * SR;
  for (const s of rails) {
    const dx = s[3] - s[0], dz = s[5] - s[2], L2 = dx * dx + dz * dz; if (L2 < 0.25) continue; let t = ((p.x - s[0]) * dx + (p.z - s[2]) * dz) / L2; if (t < 0.02 || t > 0.98) continue;
    const qx = s[0] + dx * t, qz = s[2] + dz * t, qy = s[1] + (s[4] - s[1]) * t, d2 = (qx - p.x) * (qx - p.x) + (qz - p.z) * (qz - p.z), dy = p.y - qy;
    if (s[6] === 'coping' && !cmd.grind && !cmd.use) { const hs0 = Math.sqrt(p.vx * p.vx + p.vz * p.vz), al = Math.abs(p.vx * dx + p.vz * dz) / Math.sqrt(L2); if (r.vert || al < 0.7 * hs0) continue; }       // a bowl's lip takes the card by itself only when it is travelling along the lip; dropping in, rolling out or coming down from a vert air crosses it (GRIND held always takes it)
    if (dy < (down ? (press ? -1.2 : -0.8) : 0.15) || dy > (down ? 2.4 : 1.4) || d2 >= bd || (!down && d2 > (F3(g) ? Math.max(2.6, SR * SR * 0.45) : 2.6))) continue; bd = d2; best = { s, t, L: Math.sqrt(L2) };       // still rising: it takes the rail once the card is just over its top (jump near a rail and it grinds, no pixel aim)
  }
  if (!best) return false; r.vertOut = undefined; r.sl180 = null; r.revertHold = 0;
  if (r.dive) { p.vx = sin(r.heading) * r.dive.keep; p.vz = cos(r.heading) * r.dive.keep; r.dive = null; }       /* a dive caught by a rail: it rides on at the speed the card had */
  const s = best.s, ux = (s[3] - s[0]) / best.L, uz = (s[5] - s[2]) / best.L, along = p.vx * ux + p.vz * uz, hs = Math.max(Math.sqrt(p.vx * p.vx + p.vz * p.vz), r.vert ? r.vertKeep || 0 : 0);       // (out of a lip air the card has the speed it took up the wall, not the crawl it hangs over the coping with: a coping grind runs at about 0.7 of it)
  let dir = along >= 0 ? 1 : -1; if (Math.abs(along) < 0.3 * hs) { const cy = g.camYaw || 0, sx = -sin(cy) * (cmd.f || 0) + cos(cy) * (cmd.r || 0), sz = -cos(cy) * (cmd.f || 0) - sin(cy) * (cmd.r || 0), st = sx * ux + sz * uz; if (st > 0.3) dir = 1; else if (st < -0.3) dir = -1; }       // met nearly square on: the stick picks which way the card goes along it
  const chain = r.grindOff !== undefined && r.clk - r.grindOff < GRIND.chain;       // the next piece of the same line: the lean and the run carry on
  if (!chain && r.grindOwed) { addTrick(g, r, r.grindOwed[0], r.grindOwed[1]); r.grindOwed = null; }
  const rp = chain ? r.grindRep || 0 : (r.combo.gr || 0); if (!chain) r.combo.gr = rp + 1; r.grindRep = rp;       // how many grinds this combo already holds: each makes the next tip faster
  r.grind = { rep: rp, s, t: best.t, L: best.L, dir, run: chain ? r.grindRun || 0 : 0, speed: Math.max(6, Math.abs(along) * GRIND.keepAlong + hs * (1 - GRIND.keepAlong)) * (1 + (g.mods.grindSpeed || 0)), time: chain && r.grindOwed ? r.grindOwed[2] : 0, name: chain && r.grindOwed ? r.grindOwed[0] : GRINDS[cmd.f > 0.4 ? 1 : cmd.f < -0.4 ? 2 : Math.abs(cmd.r || 0) > 0.4 ? 3 : 0] };
  if (F3(g) && !chain) { const pace = FEEL3.pace * (1 + (g.mods.grindSpeed || 0)); if (r.grind.speed > pace) { const sur = r.grind.speed - pace; r.grind.speed = pace + FEEL3.keep * sur; r.grind.store = (1 - FEEL3.keep) * sur; } } r.airJ = 0;
  if (r.grind.name === 'Nosegrind' && !chain) r.grind.speed *= CTRL.nosegrindSpeed; r.comboT = comboWin(g);       // a new rail refills the combo timer; a Nosegrind is faster
  r.grindOwed = null; if (!chain) r.bal = 0; r.flipT = 0; r.grabbing = false; p.vy = 0; p.grounded = false; g.emit('grind', 1, 0, 0);
  if (s[6] === 'card') { const L = litOf(g), key = s[7] + ',' + s[8]; if (!L.cards[key]) { L.cards[key] = [(s[0] + s[3]) / 2, s[1], (s[2] + s[5]) / 2]; L.ver++; addTrick(g, r, 'Lit Card', POINTS.cardLit); g.emit('cardlit', L.cards[key][0], L.cards[key][2], s[1]); } }       // a stone card lights for good the first time it is ground
  return true;
}
function grindTick(g, p, r, dt, cmd, jumpPress) {
  const G = r.grind, s = G.s, ux = (s[3] - s[0]) / G.L, uz = (s[5] - s[2]) / G.L, slope = (s[4] - s[1]) / G.L * G.dir;
  G.speed = Math.max(4, Math.min(RIDE.top, G.speed + (-slope * 12 - 0.35) * dt)); G.t += G.dir * G.speed * dt / G.L; G.time += dt;
  r.comboT = comboWin(g); G.run = (G.run || 0) + dt; r.grindRun = G.run;       // a rail holds the combo open; the balance is what ends it
  { const rp = 1 + GRIND.repeat * Math.min(GRIND.repeatCap, G.rep || 0), k = Math.min(GRIND.growCap, Math.max(0, G.run - GRIND.calm / rp)), ez = (g.opts && g.opts.rideAssist ? GRIND.assist : 1) * rp * balanceK(g);
    if (G.run > GRIND.calm / rp) r.bal += (r.bal * (GRIND.lean + GRIND.leanGrow * k) + sin(G.run * 1.9) * (GRIND.sway + GRIND.swayGrow * k)) * ez * dt;
    r.bal += (cmd.r || 0) * GRIND.fix * dt; }
  const pay = () => POINTS.grind + POINTS.grindPerSecond * G.time * Math.min(GRIND.payCap, 1 + GRIND.payGrow * G.run);
  if (G.t <= 0 || G.t >= 1) { const ex = G.t >= 1 ? s[3] : s[0], ez = G.t >= 1 ? s[5] : s[2], over = Math.abs(G.t >= 1 ? G.t - 1 : G.t) * G.L;       // a rail in pieces is one rail (a bowl's coping round its curve, a curved or kinked rail): at the end of a piece the card goes on along the next
    for (const n of railsNear(g, ex, ez, 2)) { if (n === s || n[6] !== s[6]) continue; const a = Math.sqrt((n[0] - ex) * (n[0] - ex) + (n[2] - ez) * (n[2] - ez)) < 0.25, b = Math.sqrt((n[3] - ex) * (n[3] - ex) + (n[5] - ez) * (n[5] - ez)) < 0.25; if (!a && !b) continue; const L = Math.sqrt((n[3] - n[0]) * (n[3] - n[0]) + (n[5] - n[2]) * (n[5] - n[2])) || 1; if (((n[3] - n[0]) * ux + (n[5] - n[2]) * uz) / L * (a ? 1 : -1) * G.dir < 0.6 || Math.abs((a ? n[1] : n[4]) - (G.t >= 1 ? s[4] : s[1])) > 0.3) continue;       /* (the next piece of the same rail: it meets this end, at its height, and bends less than about 50 degrees: a curved rail, a kinked rail, a rail up and over a box) */ G.s = n; G.L = L; G.dir = a ? 1 : -1; G.t = a ? over / L : 1 - over / L; return grindTick(g, p, r, 0, cmd, jumpPress); } }
  const done = G.t <= 0 || G.t >= 1, fell = r.bal >= 1 || r.bal <= -1;
  const t = Math.max(0, Math.min(1, G.t)); p.x = s[0] + (s[3] - s[0]) * t; p.z = s[2] + (s[5] - s[2]) * t; p.y = s[1] + (s[4] - s[1]) * t + 0.08; p.vx = ux * G.dir * G.speed; p.vz = uz * G.dir * G.speed; r.heading = atan2(p.vx, p.vz); r.speed = G.speed; p.face = r.heading;
  F0(g).grindSec = (F0(g).grindSec || 0) + dt; if (F3(g)) { const B = F0(g); B.boost = Math.min(1, (B.boost === undefined ? 1 : B.boost) + FEEL3.fill * dt); }       /* contact fills the air */
  r.sparkT -= dt; if (r.sparkT <= 0) { r.sparkT = RIDE.sparkEvery; sparks(g, p); if (g.field && g.field.duelist === 'mira') { const e = g.en; for (let i = 0; i < e.max; i++) if (e.alive[i] && (e.x[i] - p.x) * (e.x[i] - p.x) + (e.z[i] - p.z) * (e.z[i] - p.z) < 36) e.mark[i] = Math.max(e.mark[i], 3); } answerTrick(g, 'grind', p.x, p.y, p.z); } sealTouch(g, p, r);       // seal stones light from a rail too
  if (fell) { r.grind = null; r.noSnap = r.clk + GRIND.offLock; r.bal = 0; bail(g, r, 'balance'); p.grounded = false; p.vy = 0; return; }       // tipped over: the grind's points and the combo are lost
  if (done || jumpPress) { r.grind = null; if (jumpPress) addTrick(g, r, G.name, pay()); else r.grindOwed = [G.name, pay(), G.time]; p.grounded = false; p.vy = jumpPress ? Math.sqrt(2 * RIDE.gravity * RIDE.popLo) : 1.5; r.airT = 0; r.lastLandVy = 0;
    if (G.store) r.speed = G.speed + G.store;       /* the speed the rail held back comes out with the card */
    if (jumpPress) { r.noSnap = r.clk + GRIND.offLock; r.bal = 0; const sd = (cmd.r || 0) * GRIND.hopSide; p.vx += uz * G.dir * -sd; p.vz += ux * G.dir * sd; } else r.grindOff = r.clk; }       // JUMP: off the rail for good, to the side the stick points
}
function sparks(g, p) {
  const ru = g.mods.ruinGrind > 0 && g.map.regionAt && g.map.regionAt(p.x, p.z).type === 4 ? g.mods.ruinGrind : 0, SR = (RIDE.sparkR + ru) * (g.p.ride && g.p.ride.grind && g.p.ride.grind.name === '5-0' ? CTRL.fiveOhSpark : 1), R2 = SR * SR;       // a 5-0 leaves a wide elemental trail       // Ruin Chalk
  const e = g.en; for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z; if (dx * dx + dz * dz < R2) { const s0 = g.nameSrc('grind-sparks'); damageEnemy(g, i, RIDE.sparkDmg * flowDamage(g) * (1 + 0.8 * ru), { noCrit: true }); g.curSrc = s0; } }
  g.emit('sparks', p.x, p.z, 0);
}
// round the inside of the hoop: the angle runs at speed over radius, the card upside down at the top; out the bottom going on the same way
function loopTick(g, p, r, dt) {
  const L = r.loop; L.th += Math.max(r.speed, 13) / L.R * dt; const th = Math.min(L.th, 6.283185307179586), al = sin(th) * L.R * 0.35 + (th / 6.283185307179586) * 1.2;
  p.x = L.x + L.ux * al; p.z = L.z + L.uz * al; p.y = L.y + L.R - cos(th) * L.R; p.vx = L.ux * r.speed; p.vz = L.uz * r.speed; p.vy = 0; p.grounded = false; r.heading = atan2(L.ux, L.uz); p.face = r.heading; r.loopTh = th;
  if (th >= 6.283185307179586) { r.loop = null; r.lastLoopT = g.t; flowOf(g).loops = (flowOf(g).loops || 0) + 1; r.loopTh = 0; r.loopCd = 0.8; p.grounded = true; p.y = heightAt(p.x, p.z); r.speed = Math.min(RIDE.top, r.speed * 1.05); }
}
// a kicker: on its ramp the card rises with it; off its lip at speed it launches (more air the faster), and counts
// a kicker: the ramp's height over the ground where the card is, when it rides up the face (from the front, along its heading); 0 elsewhere
function kickerAt(g, p, r) {
  const hx = sin(r.heading), hz = cos(r.heading);
  let best = null; for (const q of kickersNear(g, p.x, p.z, 10)) { const [x, y, z, ux, uz, len, w, h] = q, dx = p.x - x, dz = p.z - z, a = dx * ux + dz * uz + len / 2, b = Math.abs(-dx * uz + dz * ux); if (b > w / 2 + 0.3 || a < -0.2 || a > len + 0.4 || hx * ux + hz * uz < 0.35) continue; const k = { a: Math.max(0, a), len, h }, l = h * Math.min(1, k.a / len); if (!best || l > best.l) { best = k; best.l = l; } }
  return best;       // two faces overlapping: ride the higher one, so the ground never drops under the card
}
function kickerLift(g, p, r) { const k = kickerAt(g, p, r); return k ? k.h * Math.min(1, k.a / k.len) : 0; }
// off the lip at speed: launch, more air the faster, and it counts
function kickerTick(g, p, r) {
  if (r.speed < 4) return false; const k = kickerAt(g, p, r); if (!k) { r.kickA = -1; return false; }
  const lipNow = k.a >= k.len - 0.05, crossed = r.kickA >= 0 && r.kickA < k.len && k.a >= k.len - 0.6; r.kickA = k.a;
  if (lipNow || crossed) { p.y = heightAt(p.x, p.z) + k.h; p.grounded = false; p.vy = Math.min(12.5, 6.5 + r.speed * 0.3 + k.h * 0.8);       // at least ~0.75 s of air off any lip, at any ride speed
 r.airT = 0; r.lastLandVy = 0; r.kickA = -1; addTrick(g, r, 'Kicker', 80); g.emit('ollie', 3, 0, 0); return true; }
  return false;
}
// a quarter pipe cut into a hill face: riding up the face (uphill, within 4 m of its line) into the carved lip sends the card vert, back down facing out
const inBowl = (g, p) => { const PK = parksOf(g), ps = PK && PK.surface(p.x, p.z); return !!ps && ps.kind !== 'skirt'; };       // any clean landing inside the bowl keeps an open bowl line going (a hip, a transfer, an ollie on the floor)
const parkWall = (g, p) => { for (const q of quartersNear(g, p.x, p.z, 8)) if (q[6] === 'park') return true; return false; };       // inside a park bowl the wall is ridden to its lip (the lip line sends the card up), never popped half way
// is the card on a ramp's wall in a skate place, heading up it? (an arc, or a pool's or quarter's wall: the way up is down the slope of its distance from the lip)
function wallUp(g, p, r) {
  const PK = parksOf(g), ps = PK && PK.surface(p.x, p.z); if (!ps || (ps.kind !== 'wall' && ps.kind !== 'lip')) return false; const hx = sin(r.heading), hz = cos(r.heading);
  if (ps.arc) return hx * ps.arc.ux + hz * ps.arc.uz > 0.2;
  const e = 0.5, sd = (x, z) => { const q = PK.surface(x, z); return q && q.d !== undefined && q.d >= 0 ? q.d : null; }, a = sd(p.x + e, p.z), b = sd(p.x - e, p.z), c = sd(p.x, p.z + e), d = sd(p.x, p.z - e); if (a === null || b === null || c === null || d === null) return true;       // (at the very lip one of the four points is on the deck: that is the wall's top)
  const ux = b - a, uz = d - c, L = Math.sqrt(ux * ux + uz * uz); return L > 1e-3 && (hx * ux + hz * uz) / L > 0.2;
}
function quarterTick(g, p, r, loose) {
  const hx = sin(r.heading), hz = cos(r.heading);
  if (p.grounded && r.arc) { const A = r.arc, into = hx * A.ux + hz * A.uz; if (into < 0.2) return false;
    if (r.speed < BOWL.vertFrom) { if (A.cos < 0.7) { const h0 = r.heading; r.heading = atan2(hx - 2 * into * A.ux, hz - 2 * into * A.uz); flipStick(g, r, h0); r.speed = Math.max(r.speed, 6); } return false; }       // too slow to reach the lip: the card turns on the wall and rolls back in (never parked on a wall)
    return !A.hip && (A.vert ? A.cos < ARC.lipCos || A.d < 0.05 : A.d < ARC.lipD) ? pop(g, p, r, A.ux, A.uz, true, A) : false; }
  if (r.speed < BOWL.vertFrom) return false;
  for (const q of quartersNear(g, p.x, p.z, 6)) { const [x, y, z, ux, uz, w] = q, dx = p.x - x, dz = p.z - z, along = Math.abs(-dx * uz + dz * ux), into = dx * ux + dz * uz; const park = q[6] === 'park'; if (along > w / 2 || into < (park ? (loose ? -2 : -0.4) : -1.5) || (loose && !park) || into > 1.5 || hx * ux + hz * uz < (park ? 0.2 : 0.5) || (!park && r.speed < 9)) continue;       // a carved quarter pipe needs 9 m/s; a park bowl's wall takes the card up from a slow roll (the bowl rule); a park lip takes a glancing line too (down to about 78 degrees off square)
    return pop(g, p, r, ux, uz, park); }
  return park2(g, p, r, hx, hz);
}
// the bowl's own lip, where no lip line covers it (the inside corners of a clover or a kidney): the wall's outward direction comes from the bowl's shape, so a rider never sails out over the lip unaired
function park2(g, p, r, hx, hz) {
  if (!r.pw) return false; const PK = parksOf(g), ps = PK && PK.surface(p.x, p.z); if (!ps || ps.kind !== 'lip') return false;       // (a door has no lip: the way out stays open)
  const e = 0.5, sd = (x, z) => { const s = PK.surface(x, z); return s && s.d !== undefined ? s.d : null; }, a = sd(p.x + e, p.z), b = sd(p.x - e, p.z), c = sd(p.x, p.z + e), d = sd(p.x, p.z - e); if (a === null || b === null || c === null || d === null) return false;
  let ux = b - a, uz = d - c; const L = Math.sqrt(ux * ux + uz * uz); if (L < 1e-3) return false; ux /= L; uz /= L; if (hx * ux + hz * uz < 0.2) return false;       // (d grows inward, so outward is down its slope)
  return pop(g, p, r, ux, uz, true);
}
function pop(g, p, r, ux, uz, park, A) {
  const up = A ? 2 * RIDE.gravity * Math.max(0, A.top - p.y) : 0;       // (off an arc the card is let go a little under the coping: it is given the speed to finish the climb, so the air over the coping is the same)
  if (park && (((r.jumpHeld || (r.relT !== undefined && r.clk - r.relT < 0.6)) && (r.stx * ux + r.stz * uz > 0.25 || r.stx * sin(r.heading) + r.stz * cos(r.heading) > 0.5)) || r.xferHeld)) {       // (forward: along the card's travel, or out over the lip)
  p.vy = Math.sqrt(7.5 * 7.5 + up);       // (owner, 1 Dec: the crouch alone, held or let go at the lip, never takes the card out of a ramp: it goes up and comes back down the wall. Only the stick held out over the lip with it (forward, as the card meets the wall) airs out to the deck. The trigger is still the Transfer by itself)
  if (A) r.climbTop = A.top; p.grounded = false; r.airT = 0; r.crouch = 0; r.speed = A ? Math.max(7, Math.min(9, r.speed * 0.45)) /* (onto the deck behind the coping, 4 m of it, not over it) */ : Math.max(8, r.speed * 0.7); r.lastLandVy = 0; r.noSnap = r.clk + CLIMB.noSnap; addTrick(g, r, 'Transfer', POINTS.lip); g.emit('ollie', 2, 0, 0); return true; }       // the jump held at the lip: the card airs out over the coping onto the deck, the way out of a bowl (and onward)
  const hx = sin(r.heading), hz = cos(r.heading);
  p.vy = park ? Math.min(13, Math.max(9, r.speed * 0.62)) : Math.min(12, Math.max(7, r.speed * 0.6)); p.grounded = false; r.airT = 0; r.vert = true; r.vertKeep = r.speed; r.vertN = r.combo.n + 1; r.vertG = 1.5; if (A) p.vy = Math.min(ARC.popHi, Math.max(ARC.popLo, r.speed * 0.62));
  { const timed = park && r.relT !== undefined && r.clk - r.relT < 0.6, add = timed ? 2 * RIDE.gravity * (RIDE.popLo + (RIDE.popHi - RIDE.popLo) * (r.relK || 0)) * ARC.stack : 0; if (up || add) p.vy = Math.sqrt(p.vy * p.vy + up + add); r.relT = undefined; }       // the jump let go on the way up the wall: its ollie stacks on the lip's own launch (half its height: the lip already throws the card a rider and more over the coping); ridden off with nothing let go, the card still goes up, lower
  const hn = hx * ux + hz * uz, h0 = r.heading; if (park && hn < 0.85) r.heading = atan2(hx - 2 * hn * ux, hz - 2 * hn * uz); else r.heading += 3.141592653589793; flipStick(g, r, h0); if (park) { r.vertOut = r.heading; r.heading = atan2(-ux, -uz); }       // the launch lock: over the lip the card goes straight up the wall's own line (no drift along the lip) and falls back into the transition; it rides out on vertOut when it lands       // a park lip air taken near square comes straight back down the same line (the back-and-forth of a bowl); a glancing one comes off the wall the way a ball would, on along the bowl
  r.speed *= park ? 0.14 : 0.2; if (A) r.speed = A.vert ? ARC.drift : ARC.drift70; r.vertTan = A ? Math.sqrt(1 - A.cos * A.cos) / (A.cos > 0.03 ? A.cos : 0.03) : 0;       /* (for the view: the slope of the wall the card left, so it stays square to it over the lip) */ r.lastLandVy = 0; r.vertPark = park; if (park) r.rvy = 0;
  if (park) { const c = r.combo; c.pts += POINTS.lip; c.n++; c.list.push('Lip Air'); if (c.list.length > 6) c.list.shift(); r.comboT = comboWin(g); g.event('trick', 'Lip Air'); } else addTrick(g, r, 'Quarter', POINTS.vert);       // a park wall's own lift: a few points and a line in the list, never a trick of its own (it does not multiply the combo)
  g.emit('ollie', 2, 0, 0); if (park) g.emit('lipair', p.x, p.z, r.vertKeep); return true;
}
// the way out of any hole in a skate place (owner's rule: no slope ever traps the rider): rolling at a wall too tall to float over (more than 1.4 m, up to CLIMB.max) with the jump held,
// the card airs straight up and over onto its top, the same Transfer that takes it out over a bowl's coping. While it rises below the top it does not move on (it would only meet the wall);
// for noSnap seconds no coping or rail catches it, so a Transfer out of a bowl is never caught by the coping it just cleared and dropped back in.
export const CLIMB = { min: 1.4, max: 7, look: 2.4, over: 0.9, noSnap: 0.9 };
function climbOut(g, p, r) {
  const PK = parksOf(g), ps = PK && PK.surface(p.x, p.z); if (!ps || ps.kind === 'skirt') return false;
  const ax = sin(r.heading), az = cos(r.heading); let top = -1e9; for (let d = 0.6; d <= CLIMB.look + 1e-6; d += 0.3) { const y = heightAt(p.x + ax * d, p.z + az * d); if (y > top) top = y; }
  const rise = top - p.y; if (!(rise > CLIMB.min && rise <= CLIMB.max)) return false;
  p.vy = Math.sqrt(2 * RIDE.gravity * (rise + CLIMB.over)); p.grounded = false; r.airT = 0; r.crouch = 0; r.lastLandVy = 0; r.climbTop = top; r.speed = Math.max(6, Math.min(r.speed, 9)); r.noSnap = r.clk + CLIMB.noSnap;
  addTrick(g, r, 'Transfer', POINTS.lip); g.emit('ollie', 2, 0, 0); return true;
}
function climbHold(p, r) { if (p.vy > 0 && p.y < r.climbTop + 0.2) return true; r.climbTop = undefined; return false; }
function dismount(g, p, r) { if (g.opts && g.opts.card) { r.speed = Math.max(r.speed, LAUNCH.holdSpeed); return; }       // always on the card: a stop or a bail never takes the rider off
 r.on = false; r.runT = 0; r.slideWas = true; r.grind = null; r.manual = false; const ax = sin(r.heading), az = cos(r.heading); p.vx = ax * r.speed; p.vz = az * r.speed; g.emit('ride', 0, 0, 0); }
