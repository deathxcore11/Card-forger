// The duelists' kits: the desert's eight (below) and the two starters, Wend and Senna (STARTER_KIT). Bible ch.10, DUEL-24; UNLOCK-14 homes: each duelist's ride card trait and passive, as the duelist data words them
// (src/data/duelists.gen.js card / trait / passive). Brann, Pell, Juno, Straw, Vesh and Corvin are the Bible's words; Nemesh and Thrum were drafted on 13 Dec and
// taken by Randall's tap the same day ("Yes, build both as drafted", 9:46 AM ET). Kael (ride.js), Rook (wires.js, tomes.js), Mira (ride.js) and Oren (field.js) keep
// their own older hooks.
// Numbers the words leave open are KIT below, starting values, untuned (no Map 1 balance tests: Randall, 11 Dec).
// Pure sim: no browser, no clock. Where a kit needs a coin flip it hashes the run's seed with a count, so no random stream moves.
//
//   Brann   Anvil Slab   a heavy card: spins are slower and landing slams Stagger (held 0.5 s, the game's Stagger length)
//           Tempered     taunting summons (the Guard job's taunt twist) pull from a wider ring; every Fusion you make starts 2 levels higher
//   Pell    Wild Card    each landed trick flips a coin: heads, that trick counts twice toward Flow
//           House Edge   every 50 Tribute held gives summons +3% damage; a Chest offers one more item to pick from
//   Juno    Tailwind     top speed 12% higher; riding fast builds Flow on its own (and holds it)
//           Tailwind     summons attack 2% faster for every Flow step held, kept for 3 s after Flow drops
//   Straw   Barn Door    tricks give double Flow and a bail costs one more Flow step
//           Stuffing     starts with a random duelist's main summon each run; every level-up offers one extra summon from outside your pool
//   Vesh    Empty Hand   below half LP: rides 15% faster, and a hit (a net, a fall mark) never breaks the combo or Flow
//           Hollow Hand  summons gain 1% damage per 2% LP missing; the first hit each stage that would down you leaves you at 1 LP
//   Corvin  Grave Marker an enemy killed while you are in the air leaves a soul that feeds Flow
//           Last Rites   summons never fall in this game, so Randall picked a reading (tap 13 Dec 9:50 AM ET, "Shade when a summon leaves"): a summon that leaves
//                        the field (a swap card, a Tribute) fights on as a shade for 5 s at double attack speed, then fades
//   Nemesh  Five-Face Tablet  every fifth trick of a combo counts twice toward Flow, and that combo's landing slam Staggers
//           Riddle       every 20 s the toughest enemy near you is named (marked); the summon that kills it hits twice as hard for its next attack
//   Thrum   Metronome    a landing on the beat gives 50% more Flow
//           Keeps Time   summons hit 25% harder on beats one and three of the bar; every fourth bar a bolt strikes the biggest enemy near you and chains
//
// Events (view and sound): kit (x, z, n, name)  name = 'wildcard' heads | 'soul' a Grave Marker soul | 'riddle' an enemy named | 'riddled' the named one fell |
//                                               'bolt' Thrum's bar bolt | 'save' Hollow Hand's 1 LP | 'tablet' the fifth trick |
//                                               'shade' n = 1 a shade rises, 0 it fades (a view is not built: headless only)
import { CC } from '../data/moves.js';
import { MONSTERS, FUSIONS, DUELISTS } from '../data/cards.js';
import { CAST } from '../data/duelists.gen.js';
import { ELEMENTS } from '../data/elements.js';
import { BEAT, beatOf } from './beat.js';
import { RIDE, FLOW } from './ride.js';
import { flowTop } from './items4.js';
import { damageEnemy } from './combat.js';
import { damageOf } from './field.js';

export const KIT = {
  brann: { spin: 0.8, stagger: 0.5, taunt: 1.5, fusionLevels: 2 },
  pell: { per: 50, dmg: 0.03, chestExtra: 1 },
  juno: { top: 0.12, from: 0.7, xpPerSec: 260, rate: 0.02, keep: 3 },
  straw: { flow: 2, bailSteps: 1 },
  vesh: { below: 0.5, speed: 0.15, per: 0.01, step: 0.02 },
  corvin: { soul: 90, shade: 5, rate: 2 },
  nemesh: { every: 5, stagger: 0.5, nameEvery: 20, r: 30, mul: 2, keep: 1.5 },
  thrum: { beatFlow: 0.5, span: 0.125, mul: 1.25, boltBars: 4, boltR: 20, boltK: 3 }
};
export const KIT_IDS = Object.keys(KIT);

// The two starters' kits (Bible DUEL-15, DUEL-35; Randall's tap "Yes, as drafted" 13 Dec 9:31 AM ET; built by "Deep polish Duel Summoner" in 79f71a10 as starterkits.js,
// folded in here so the ride has one set of hooks). Equal in every number: Wend, the Latecomer, is paid for finishing, Senna, the Forerunner, for starting.
//   Wend, Blank Card.  Arrives Late: a clean landing that ends a grind or manual gives 25% more Flow.  The One Who Arrives: for 3 s after a clean landing, summons attack 10% faster.
//   Senna, Folded Card. Gone Ahead: the first trick of every combo gives 25% more Flow.  First Light: for 3 s after a combo starts, summons attack 10% faster.
// "Clean landing" is a bank (src/sim/ride.js bank: every clean landing, a manual set down, a line closed); a sloppy landing is still clean, a bail never banks.
import { STARTER_KIT, KIT_TEXT } from '../data/starterkit.js';       // (data, so src/data/court.js can read the words without loading the sim)
export { STARTER_KIT, KIT_TEXT };
// the attack-speed share the starters' passive gives now (kitRate folds it in)
export const kitHaste = g => (g.kitHasteT !== undefined && g.t < g.kitHasteT ? STARTER_KIT.haste : 0);
const haste = g => { g.kitHasteT = g.t + STARTER_KIT.hasteSec; };

const who = g => (g.field && g.field.duelist) || '';
const is = (g, id) => who(g) === id;
const K = g => g.kitS || (g.kitS = { junoStep: 1, junoAt: -1e9, riddle: -1, riddleT: 0, dblSrc: -1, dblUntil: -1, bar: -1, saved: -1, flips: 0 });
const hash = (a, b) => { let h = (a ^ Math.imul(b + 1, 0x9E3779B1)) >>> 0; h ^= h >>> 16; h = Math.imul(h, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return h >>> 0; };
const lpShare = g => (g.p && g.p.maxHp > 0 ? Math.max(0, Math.min(1, g.p.hp / g.p.maxHp)) : 1);
export const veshLow = g => is(g, 'vesh') && lpShare(g) < KIT.vesh.below;
const riding = g => !!(g.p && g.p.ride && g.p.ride.on);
const inAir = g => riding(g) && !g.p.grounded;
// the beat's place: the share of the way through the current beat (0..1), the beat in the bar (0..3), and the bar
const beatAt = g => { const B = beatOf(g), b = B.pos / BEAT.sub; return { f: b - Math.floor(b), inBar: Math.floor(b) % 4, bar: Math.floor(b / 4) }; };
export const onTheBeat = g => { const f = beatAt(g).f; return f < KIT.thrum.span || f > 1 - KIT.thrum.span; };

// ---- the ride ----
// the top speed's multiplier (ride.js): Juno always, Vesh below half LP
export const kitTop = g => (is(g, 'juno') ? 1 + KIT.juno.top : veshLow(g) ? 1 + KIT.vesh.speed : 1);
// the spin rate's multiplier (ride.js): Brann's heavy card
export const kitSpin = g => (is(g, 'brann') ? KIT.brann.spin : 1);
// a trick was added to the open combo (ride.js addTrick), worth v: Pell's coin, Nemesh's fifth trick. What they add counts toward Flow only (c.kitFlow), paid when it lands.
export function kitTrick(g, c, name, v, auto) {
  const d = who(g);
  if (d === 'senna') { if (c.n === 1) { c.first = v; haste(g); } return; }       // Senna: the first trick of a combo, the ground's own included
  if (auto || (d !== 'pell' && d !== 'nemesh')) return;
  if (d === 'pell') { const S = K(g); S.flips++; if (hash(g.seed | 0, S.flips) & 1) { c.kitFlow = (c.kitFlow || 0) + v; c.heads = (c.heads | 0) + 1; } }
  else if ((c.own = (c.own | 0) + 1) % KIT.nemesh.every === 0) { c.kitFlow = (c.kitFlow || 0) + v; c.tablet = true; }
}
// a combo banked (ride.js bank): the Flow it adds beyond its own (v is its value, fill the items' Flow fill). c is the combo that just landed.
export function kitBankFlow(g, c, v, fill) {
  const d = who(g); let x = 0;
  if (d === 'wend') { haste(g); return (c.gr > 0 || !!c.names.Manual)       /* c.gr: the grinds this combo holds (ride.js grind start) */ ? v * fill * STARTER_KIT.flow : 0; }
  if (d === 'senna') return c.first > 0 && c.pts > 0 ? v * fill * STARTER_KIT.flow * Math.min(1, c.first / c.pts) : 0;
  if ((d === 'pell' || d === 'nemesh') && c.kitFlow > 0) x += c.kitFlow * Math.max(1, Object.keys(c.names).length) * fill;       // the trick's own share, as the combo counts it
  if (d === 'straw') x += v * fill * (KIT.straw.flow - 1);
  if (d === 'thrum' && onTheBeat(g)) x += v * fill * KIT.thrum.beatFlow;
  if (d === 'pell' && c.heads > 0 && g.p) g.emit('kit', g.p.x, g.p.z, c.heads, 'wildcard');
  if (d === 'nemesh' && c.tablet && g.p) g.emit('kit', g.p.x, g.p.z, 0, 'tablet');
  return Math.round(x);
}
// the landing slam just went off (ride.js bank) with radius rad at (x, z): Brann's slams Stagger; so does Nemesh's after a fifth trick
export function kitSlam(g, c, x, z, rad) {
  const d = who(g), t = d === 'brann' ? KIT.brann.stagger : d === 'nemesh' && c.tablet ? KIT.nemesh.stagger : 0; if (!t) return 0;
  const e = g.en, R2 = rad * rad; let n = 0;
  for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - x, dz = e.z[i] - z; if (dx * dx + dz * dz < R2) { putStop(g, i, t); n++; } }
  return n;
}
function putStop(g, i, t) {       // the same hold fusion.js putCC gives (an Ace is held 40% as long); written here so the ride does not pull in the Fusion engine
  const e = g.en; if (!e.cc) return; if (e.ace[i]) t *= 0.4; if (e.cc[i] && e.cc[i] !== CC.stop && e.ccT[i] > t) return;
  if (e.cc[i] !== CC.stop || e.ccT[i] < t) e.ccT[i] = t; e.cc[i] = CC.stop; e.wind[i] = 0; if (e.st[i] === 1) e.st[i] = 0;
}
// how many Flow steps a bail takes beyond the usual (ride.js bail): Straw's barn door
export const kitBailSteps = g => (is(g, 'straw') ? KIT.straw.bailSteps : 0);
// a hit that would knock the rider off (ride.js knockOff): Vesh below half LP keeps the card, the combo and Flow
export const kitKeepsCard = g => veshLow(g);

// ---- the summons ----
// the multiplier on one summon hit (combat.js damageEnemy, summon and Fusion hits only): Pell's Tribute, Vesh's missing LP, Thrum's beats, Nemesh's riddle
export function kitDmg(g) {
  const d = who(g); if (!d) return 1; let n = 1;
  if (d === 'pell') n *= 1 + KIT.pell.dmg * Math.floor((g.coins | 0) / KIT.pell.per);
  else if (d === 'vesh') n *= 1 + KIT.vesh.per * Math.floor((1 - lpShare(g)) / KIT.vesh.step + 1e-9);
  else if (d === 'thrum') { const b = beatAt(g).inBar; if (b === 0 || b === 2) n *= KIT.thrum.mul; }
  else if (d === 'nemesh') { const S = K(g); if (S.dblSrc >= 0 && g.curSrc === S.dblSrc && g.t <= S.dblUntil) n *= KIT.nemesh.mul; }
  return n;
}
// the attack rate's multiplier (monsters.js): Juno's Tailwind, the best Flow step held in the last 3 s
export function kitRate(g) {
  const d = who(g); if (d === 'wend' || d === 'senna') return 1 + kitHaste(g);
  if (d !== 'juno') return 1; const S = K(g), st = g.rflow ? g.rflow.step : 1;
  if (st >= S.junoStep) { S.junoStep = st; S.junoAt = g.t; } else if (g.t - S.junoAt > KIT.juno.keep) { S.junoStep = st; S.junoAt = g.t; }
  return 1 + KIT.juno.rate * (S.junoStep - 1);
}
// a summon is about to attack (monsters.js): Nemesh's riddle reward is spent on it
export function kitCast(g, m) {
  if (!m.riddle || !is(g, 'nemesh')) return; m.riddle = false; const S = K(g); S.dblSrc = g.srcIndex(m.id); S.dblUntil = g.t + KIT.nemesh.keep;       // the hits of that attack, its shots in flight included, for 1.5 s
}
// the taunt ring's multiplier (fusion.js taunt twist): Brann
export const kitTaunt = g => (is(g, 'brann') ? KIT.brann.taunt : 1);
// the levels a new Fusion starts above its tier's own (field.js doFusion): Brann
export const kitFusionLevels = g => (is(g, 'brann') ? KIT.brann.fusionLevels : 0);
// one more item to pick from in a Chest (field.js itemChestOffer): Pell
export const kitChestExtra = g => (is(g, 'pell') ? KIT.pell.chestExtra : 0);
// the run's starting summon (field.js makeField): Straw's is a random duelist's main summon, picked by the run's seed; null keeps the duelist's own
export function kitStarter(id, seed) {
  if (id !== 'straw') return null;
  const L = CAST.filter(d => (d.group === 'rival' || d.group === 'start') && d.id !== 'straw' && d.main && MONSTERS[d.main] && !FUSIONS[d.main]).map(d => d.main);
  return L.length ? L[hash(seed | 0, 77) % L.length] : null;
}
// Straw's extra card (field.js buildOffer, level-ups only): a summon from outside the save's pool (or any summon not in hand when the save has no pool), new to the field.
// It takes a free Monster Zone; with every zone full it is dealt as a swap card for the lowest summon (swapCards' own rule). Returns a card or null.
export function kitExtraCard(g, out, swapZone) {
  if (!is(g, 'straw')) return null; const f = g.field, pool = g.unlockedSummons, inHand = new Set(out.map(c => c.id)), free = f.monsters.some(m => !m);
  if (!free && swapZone < 0) return null;
  const ids = []; for (const id of Object.keys(MONSTERS)) { const D = MONSTERS[id]; if (D.god || id.startsWith('sx-') || (D.roster && !(g.opts && g.opts.roster))) continue; if (pool && pool.has(id)) continue; if (inHand.has(id) || f.monsters.some(m => m && (m.id === id || (FUSIONS[m.id] && FUSIONS[m.id].from.includes(id))))) continue; ids.push(id); }
  if (!ids.length) return null; const id = ids[hash(g.seed | 0, 1000 + (g.offerN | 0)) % ids.length];
  const c = { id, kind: 'monster', isNew: true, to: 1, rarity: (MONSTERS[id].rarity || 'common'), any: true, straw: true };
  if (!free) Object.assign(c, { swap: swapZone, swapFor: f.monsters[swapZone].id });
  return c;
}

// a summon left the field (field.js: a swap card, a Tribute): Corvin's Last Rites keeps it fighting as a shade
export function kitLeave(g, m) {
  if (!m || !is(g, 'corvin')) return; const S = K(g), sh = S.shades || (S.shades = []);
  m.shadeT = KIT.corvin.shade; sh.push({ m }); g.emit('kit', m.x || 0, m.z || 0, 1, 'shade');
}
const NONE = [];
export const kitShades = g => (g.kitS && g.kitS.shades) || NONE;
// ---- the duelist ----
// once a stage a hit that would down you leaves you at 1 LP (game.js hurtPlayer): Vesh's Hollow Hand
export function kitSave(g) {
  if (!is(g, 'vesh')) return false; const S = K(g), st = g.stageN | 0; if (S.saved === st) return false;
  S.saved = st; g.p.hp = 1; g.event('banner', 'Hollow Hand: one more turn.'); g.emit('kit', g.p.x, g.p.z, 1, 'save'); return true;
}
// an enemy died (combat.js killEnemy, before it is cleared): Corvin's air souls, Nemesh's riddle
export function kitKill(g, i) {
  const d = who(g); if (d !== 'corvin' && d !== 'nemesh') return; const e = g.en;
  if (d === 'corvin') { if (!inAir(g) || !g.rflow) return; addFlow(g, KIT.corvin.soul); g.emit('kit', e.x[i], e.z[i], 1, 'soul'); return; }
  const S = K(g); if (S.riddle !== i) return; S.riddle = -1;
  const name = g.srcNames && g.srcNames[g.curSrc], m = g.field && name ? g.field.monsters.find(x => x && x.id === name) : null;
  if (m) { m.riddle = true; g.emit('kit', e.x[i], e.z[i], 1, 'riddled'); }
}
// Flow points straight onto the meter (a soul, Juno's speed): the steps rise as a banked combo's would
function addFlow(g, n) {
  const F = g.rflow; if (!F || !(n > 0)) return; F.xp += n; F.idle = 0; const top = g.v2 ? flowTop(g) : 5;
  while (F.step < top && F.xp >= FLOW.need[F.step]) { F.xp -= FLOW.need[F.step]; F.step++; g.event('flowup', F.step); }
  if (F.step >= top) F.xp = Math.min(F.xp, FLOW.need[top - 1]);
}
// Thrum keeps the beat clock running even when the music grid is off (game.js)
export const kitBeat = g => is(g, 'thrum');
// once a tick, after the player moves (game.js)
export function kitTick(g, dt) {
  const d = who(g); if (!d || !g.p) return; const p = g.p;
  if (d === 'corvin') { const sh = kitShades(g); for (let k = sh.length - 1; k >= 0; k--) { const m = sh[k].m; m.shadeT -= dt; if (m.shadeT <= 0) { sh.splice(k, 1); g.emit('kit', m.x || 0, m.z || 0, 0, 'shade'); } } return; }
  if (d === 'juno' && riding(g) && g.rflow) { const r = p.ride, top = RIDE.top * (1 + ((g.mods && g.mods.move) || 0) * 0.5) * kitTop(g); if (r.speed >= top * KIT.juno.from && !(r.bailT > 0)) addFlow(g, KIT.juno.xpPerSec * (r.speed / top) * dt); }
  else if (d === 'nemesh') {
    const S = K(g), e = g.en; if (S.riddle >= 0 && !e.alive[S.riddle]) S.riddle = -1;
    S.riddleT -= dt; if (S.riddleT > 0) return; S.riddleT = KIT.nemesh.nameEvery;
    let best = -1, bh = 0; const R2 = KIT.nemesh.r * KIT.nemesh.r;
    for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z; if (dx * dx + dz * dz < R2 && e.hp[i] > bh) { bh = e.hp[i]; best = i; } }
    if (best >= 0) { S.riddle = best; e.mark[best] = Math.max(e.mark[best], KIT.nemesh.nameEvery); g.emit('kit', e.x[best], e.z[best], 0, 'riddle'); }
  } else if (d === 'thrum') {
    const S = K(g), bar = beatAt(g).bar; if (S.bar < 0) { S.bar = bar; return; } if (bar === S.bar) return; S.bar = bar;
    if (bar % KIT.thrum.boltBars !== 0 || !g.field) return;
    const e = g.en, R2 = KIT.thrum.boltR * KIT.thrum.boltR; let best = -1, bh = 0;
    for (let i = 0; i < e.max; i++) { if (!e.alive[i]) continue; const dx = e.x[i] - p.x, dz = e.z[i] - p.z; if (dx * dx + dz * dz < R2 && e.hp[i] > bh) { bh = e.hp[i]; best = i; } }
    if (best < 0) return; let top = 0; for (const m of g.field.monsters) if (m) top = Math.max(top, damageOf(m)); if (!(top > 0)) return;
    const x = e.x[best], z = e.z[best], prev = g.curSrc; g.curSrc = g.srcIndex('keeps-time'); damageEnemy(g, best, top * KIT.thrum.boltK, { elem: ELEMENTS.lightning.bit }); g.curSrc = prev;       // lightning: it chains as any lightning hit does
    g.emit('kit', x, z, bar, 'bolt');
  }
}
// for the duelist screens and tests: whether a duelist's kit is built here
export const kitBuilt = id => KIT_IDS.includes(id) && !!DUELISTS[id];
