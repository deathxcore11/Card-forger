// The rules of a run. No drawing, no DOM: the view reads this state, tests and the run simulator drive it directly.
import { kitBeat, kitTick, kitSave } from './kits.js';
import { runGold } from './econ.js';
import { v2Event, v2SkipLevel } from './items3.js';
import { x4Spikes } from './items4.js';
import { tf } from './tomes.js';
import { ITEMS3 } from '../data/items3.js';
import { CFG } from '../data/config.js';
import { sealInit, sealHit } from './seals.js';
import { RUN } from '../data/waves.js';
import { SpatialGrid } from '../core/grid.js';
import { makeStreams } from './rng.js';
import { hashHex } from './hash.js';
import { CLASSIC_MAP } from '../data/maps.js';
import { loadMap, mapKey } from './terrain.js';
import { makeCaps, refillCaps } from './caps.js';
import { resetBufs } from './scratch.js';
import { guardMit } from './ledger.js';
import { K } from '../data/tuning.js';
import { SCORE } from '../data/tuning.js';
import { OATH_BY_ID } from '../data/progress.js';
import { initRun, updateStages, descentTick, finalChoice, xpScale } from './stages.js';
import { quantise, decode, emptyRecord, MENU_TAKE, MENU_REDRAW, MENU_PASS, MENU_LEAVE, MENU_BANISH } from './input.js';
import { Flow } from './flow.js';
import { makePlayer, updatePlayer } from './player.js';
import { makeEnemies, updateEnemies, spawnEnemy, spawnRate, enemyCount } from './enemies.js';
import { makeShots, makePickups, makeBolts, updateShots, updateBolts, updatePickups } from './weapons.js';
import { makeTele, makeFx, tickPool, addFx, explode, damageEnemy } from './combat.js';
import { updateSpecials, damageSpecial, startBoss } from './specials.js';
import { updateSpawner } from './spawner.js';
import { updateMonsters, updateTraps, onPlayerHurt } from './monsters.js';
import { chainHit } from './fusion.js';
import { wardResist, mapElement, onHitLanded, onPipBreak } from './roles.js';
import { aiHit } from './enemies.js';
import { makeField, recompute, xpNeeded, openLevelOffer, openChest, chooseCard, redraw, banish, pass, leaveChest, fusionsReady, wakeOpening } from './field.js';
import { MAP } from '../data/map.js';
import { buildWorld, emptyWorld, updateWorld, nearestProp, useProp } from './world.js';
import { makeFog, revealFog } from './fog.js';
import { SPELLS, DUELISTS, poolOk } from '../data/cards.js';
import { runResults } from './results.js';

const STEP = 1 / 60;

import { BUILD_VERSION } from './results.js';
import { streamWorld } from './stream.js';
import { secretTick } from './secret.js';
import { placeTick } from './placename.js';
import { brokerTick } from './broker.js';
import { challengeTick } from './challenge.js';
import { testTick } from './testdrop.js';
import { lineTick } from './skateLines.js';
import { parkObjTick } from './parkobj.js';
import { arenaTick, riderUntargetable } from './arena.js';
import { duelTick } from './duel.js';
import { traitSave, traitHurt } from './traits.js';
import { huntTick } from './hunt.js';
import { courtWaysTick } from './court-ways.js';
import { thrumTick } from './wake.js';
import { procEvent } from './procs.js';
import '../data/feel.js';
import { spawnEnemy as spawnE, enemyCount as countE } from './enemies.js';
import { sin as sinG, cos as cosG } from './dmath.js';
import { isTempo, applyTempo, beatTick } from './beat.js';
import { storyNear, readStory } from './story.js';
// the ride gym (?gym=1): no stage clock, no offers; 40 husks kept round the duelist, 25 to 60 m out, inside the arena
function gymTick(g, dt) { g.opts.offers = false; const G = g.map && g.map.world && g.map.world.gym; if (!G) return; for (let k = 0; k < 2 && countE(g.en) < 40; k++) { const a = g.rsp() * 6.283185307179586, d = 25 + g.rsp() * 35, x = g.p.x + sinG(a) * d, z = g.p.z + cosG(a) * d, dx = x - G.x, dz = z - G.z; if (dx * dx + dz * dz < G.r * G.r) spawnE(g, 'husk', { x, z }); } }       // the feel table writes its numbers into the sim at load
const BUILD_VERSION_REPLAY = BUILD_VERSION;
const EV_START = 1024, EV_MAX = 1 << 16;       // the event ring: starts at 1,024 and grows to 65,536
export class Game {
  constructor(seed = 1, opts = {}) {
    this.opts = opts;
    this.en = makeEnemies(CFG.enemy.max);
    this.shots = makeShots(CFG.card.max + 64);
    this.pick = makePickups(CFG.xp.max);
    this.grid = new SpatialGrid(2, MAP.half, CFG.enemy.max);
    this.flow = new Flow();
    this.nearBuf = new Int32Array(CFG.enemy.max);
    this.nearBuf2 = new Int32Array(64);
    this.tele = makeTele(64); this.fx = makeFx(48); this.eb = makeBolts(48);
    this.btraps = []; for (let i = 0; i < 8; i++) this.btraps.push({ on: false, x: 0, y: 0, z: 0, life: 0, by: '' });
    this.evCap = EV_START; this.evType = new Array(EV_START).fill(''); this.evData = new Array(EV_START).fill(null); this.evA = new Float64Array(EV_START); this.evB = new Float64Array(EV_START); this.evC = new Float64Array(EV_START); this.evT = new Float64Array(EV_START); this.evHead = 0; this.evTail = 0; this.evDropped = 0;
    this._cmd = {}; this._rec = emptyRecord(); this.tape = null; this.map = CLASSIC_MAP;
    this.reset(seed, opts.duelist);
    this._own = new Set(Object.keys(this));       // the fields a new Game has; reset() clears every other one (made on first use during a run)
  }

  syncGrid() { if (this.grid.half !== MAP.half) this.grid = new SpatialGrid(2, MAP.half, CFG.enemy.max); }       // the open desert is bigger than the old maps

  reset(seed = this.seed, duelist) {
    { const own = this._own; if (own) for (const k of Object.keys(this)) if (k !== '_own' && !own.has(k)) this[k] = undefined; }       // a reused Game plays like a new one: the surge clock, banked combos, landmarks found and offer pacing start again (undefined, not delete, keeps the object fast)
    this.seed = seed; this.streams = makeStreams(seed); this.rsp = () => this.streams.spawn.next(); this.rl = () => this.streams.loot.next(); this.rc = () => this.streams.combat.next(); this.rcos = () => this.streams.cosmetic.next(); this.rfx = () => this.streams.fusion.next(); this.fxMut = {}; this.benchHeld = null; this.duelist = duelist || this.duelist || 'kael';
    this.oathList = (this.opts.oaths || []).filter(id => OATH_BY_ID[id]); this.oaths = {}; for (const id of this.oathList) this.oaths[id] = true; sealInit(this);      // Oaths: run rules sworn before the run
    this.t = 0; this.kills = 0; this.xp = 0; this.level = 1; this.xpCur = 0; this.xpNeed = xpNeeded(1); this.pendingLevels = 0; this.coins = 0;
    this.over = false; this.ended = false; this.killedBy = null; this.damageBy = {}; this.lastSrc = null; this.won = false; this.otStep = -1; this.otAcc = 0; this.god = false; this.bossKilled = false; this.elitesKilled = 0; this.fusions = 0; this.winAt = 0;
    this.grace = 0; this.flash = 0; this.spawned = 0; this.spawnAcc = 0; this.hitsTaken = 0; this.alpha = 1; this.acc = 0;
    this.flowT = 0; this.ringT = 0; this.golemT = 0; this.storm = null; this.offer = null; this.prompt = ''; this.rflow = null;       // a new run starts at Flow x1 (flowOf builds it again), as its replay does
    this.dmgMul = 1; this.hpMul = 1; this.speedMul = 1; this.cfgHp = CFG.player.hp;
    this.flags = { warden: false, idols: false };
    this.items = []; this.blessings = []; this.blessingMult = []; this.vasesBroken = 0; this.talismanCd = 0; this.coinFrac = 0; this.frenzyT = 0; this.windT = 0; this.drumT = 0; this.stopT = 0; this.wardHits = 0;
    this.boss = { state: 'idle', early: false, phase: 1 };
    this.sp = []; this.chests = [];
    this.faceOf = {};
    this.p = makePlayer();
    this.mods = { reach: 0, burnDps: 0, burnDur: 0, markDur: 0, markBonus: 0, move: 0, dash: 0, maxLp: 0, pickup: 0, xp: 0, markExplode: null, monsterRate: 0 };
    const meta = this.opts.meta || null;                                    // permanent progress, handed in by the browser (pure data)
    this.metaMods = meta ? meta.mods : {};
    this.unlockedCards = meta ? new Set(meta.cards) : null; this.unlockedSummons = meta && meta.summons ? new Set(meta.roster ? meta.summons.slice(0, meta.roster) : meta.summons) : null;       /* the roster: 8 summons on a new save, up to 16 once bought; with no picker yet, the first ones owned */ if (this.unlockedSummons) { const DD = DUELISTS[this.duelist]; if (DD && DD.start) this.unlockedSummons.add(DD.start); for (const id of meta.court || []) this.unlockedSummons.add(id); }       /* the duelist's own main summon is always theirs; Court God summons won from a god sit outside the roster's size */ this.pool = poolOk(this.opts.pool) ? new Set(this.opts.pool) : null;       /* the summons switched on for this run (LOAD-02, 8 to 14); none given, or a wrong count, deals from every unlocked summon as before */ this.unlockedItems = meta ? new Set(meta.items) : null;       // ITEM-03: 30 items from the start (STARTER.items), the rest open through the unlock ladder (data/quests2.js)
    this.unlockedBoons = meta && meta.boons ? new Set(meta.boons) : null; this.unlockedPickups = meta && meta.pickups ? new Set(meta.pickups) : null;
    this.wardenKilled = false; this.trapEver = false;
    this.field = makeField(this.duelist, this.rcos, seed); if (this.unlockedSummons && this.field.start) this.unlockedSummons.add(this.field.start);       /* Straw's random starter is in this run's pool */ this.fog = makeFog();
    this.field.redraws += this.metaMods.redraws || 0; this.field.banishes += this.metaMods.banishes || 0;
    { const S = meta && meta.systems, f = this.field; if (S) { if (!S.redraw) { f.redraws = 0; f.noRedraw = true; } if (!S.exile) f.banishes = 0; if (!S.pass) f.noPass = true; const nM = 1 + (S.mz2 ? 1 : 0) + (S.mz3 ? 1 : 0) + (S.mz4 ? 1 : 0), nS = 1 + (S.sz2 ? 1 : 0) + (S.sz3 ? 1 : 0) + (S.sz4 ? 1 : 0); f.monsters.length = nM; f.bonusM.length = nM; f.spells.length = nS; f.bonusS.length = nS; if (!S.fusion || nM < 2) f.noFusion = true; f.fusionSys = !!S.fusion; } }       /* what a save has not bought yet in the Deck Box (src/data/systems.js): a new save has one Monster Zone, one Spell Zone, and no Redraw, Exile, Pass or Fusion */
    if (this.metaMods.startLevel) this.field.monsters[0].level = Math.min(10, 1 + this.metaMods.startLevel);
    recompute(this);
    this._openingHand();
    this.map = CLASSIC_MAP; if (mapKey() !== CLASSIC_MAP.key) { loadMap(CLASSIC_MAP); this.flow.col = null; this.flow.rebuild(); }
    this.world = this.opts.mode && this.opts.mode !== 'classic' ? emptyWorld() : buildWorld(this);       // stage runs: initRun builds the world on the generated map
    this.p.maxHp = this.oaths.glass ? 1 : this.cfgHp + this.mods.maxLp; this.p.hp = this.p.maxHp;
    this.en.alive.fill(0); this.shots.alive.fill(0); this.pick.alive.fill(0);
    this.tele.forEach(o => { o.on = false; }); this.fx.forEach(o => { o.on = false; }); this.eb.forEach(o => { o.on = false; }); this.btraps.forEach(o => { o.on = false; });
    if (this.p && this.map && this.map.big) this.grid.center(this.p.x, this.p.z); this.grid.rebuild(this.en.max, this.en.x, this.en.z, this.en.alive);
    this.flow.valid = false; this.evHead = this.evTail = 0;
    this.tickN = 0; this.levelUps = 0; this.trapsFired = 0; this.trapsSet = 0; this.maxMonsters = 0; this.gateOpenedAt = -1; this.godFusions = 0; this.secretFusions = 0;
    this.fusionIds = []; this.elementsUsed = 0; this.cardsPicked = []; this.fullForms = [];
    this.shades = []; this.shadeOn = false; this.shadeAge = 0; this.merged = 0; this.caps = makeCaps(); this.tollT = K.tollEverySec; this.upgHist = []; this.roleKills = { elite: 0, bossA: 0, bossB: 0, gate: 0, other: 0 }; this.callN = 0; this.endAt = -1; this.runs = this.runs || new Int32Array(6 * 4096); this.runN = 0;
    this.srcNames = ['other']; this.srcClassOf = []; this.bracketDmg = new Float64Array(10); this.curSrc = 0; this.markDepth = 0; this.dealtLog = {}; this.overkill = 0; this.fusionGuard = null; this.curChain = -1; this.fusionRule = this.opts && this.opts.fusionRule === 2 ? 2 : 3; this.fxHit = chainHit; this.aiHitFn = aiHit;       // the fusion rule: 3 = layered chains (src/sim/fusion.js); 2 = each Fusion's own fixed attack
    this.chestsOpenedTotal = 0; this.stagesCleared = 0; this.stageFacts = []; this.swiftChips = 0; this.duelOn = false; this.stagePrompt = ''; this.bDown = false; this.gateDown = null; this.desc = null; this.circle = null; this.altar = null; this.heat = 1;
    this.intro = this.opts.intro > 0 ? { t: 0, len: +this.opts.intro } : null;       // the run's opening (LOAD-08, the summoner's mouth): the world waits until the view ends it or its length runs out (opts.intro, seconds; 0 or unset: no wait, as every test and bot runs)
    if (this.mode !== 'classic') wakeOpening(this);       // a secret duelist's opening (Thrum: a Fusion already made; src/data/secretWakes.js)
    initRun(this);                                                  // opts.mode: 'classic' (default, one 8:00 stage), 'run' (three stages) or 'quick' (Quick Duel)
  }

  // Sim to view only through this queue. A ring that GROWS when the view falls behind (a frame of Overtime can kill hundreds of enemies, each with a hit, a kill and pickups), so no event is lost while the view drains once a frame;
  // only past EV_MAX (a harness that never drains) are the oldest dropped, and counted in evDropped. Nothing in the rules reads this queue.
  // emit(type, a, b, c) is for numeric events (hit, kill, pickup, levelup, hurt, bossphase, sound); event(type, text) carries UI text.
  emit(type, a, b, c, d) {
    if (this.evHead - this.evTail >= this.evCap) { if (this.evCap < EV_MAX) this._growEv(); else { this.evTail++; this.evDropped++; } }
    const i = this.evHead & (this.evCap - 1); this.evHead++;
    this.evType[i] = type; this.evA[i] = a || 0; this.evB[i] = b || 0; this.evC[i] = c || 0; this.evData[i] = d === undefined ? null : d; this.evT[i] = this.t;
  }
  _growEv() {
    const o = this.evCap, n = o * 2, ty = new Array(n).fill(''), da = new Array(n).fill(null), a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), t = new Float64Array(n);
    for (let k = this.evTail; k < this.evHead; k++) { const s = k & (o - 1), j = k & (n - 1); ty[j] = this.evType[s]; da[j] = this.evData[s]; a[j] = this.evA[s]; b[j] = this.evB[s]; c[j] = this.evC[s]; t[j] = this.evT[s]; }
    this.evType = ty; this.evData = da; this.evA = a; this.evB = b; this.evC = c; this.evT = t; this.evCap = n;
  }
  event(type, data) { this.emit(type, 0, 0, 0, data); }
  // calls fn(type, a, b, c, data, t) for every queued event, oldest first, then empties the queue
  drainEvents(fn) { while (this.evTail < this.evHead) { const i = this.evTail & (this.evCap - 1); this.evTail++; fn(this.evType[i], this.evA[i], this.evB[i], this.evC[i], this.evData[i], this.evT[i]); } }  enemyCount() { return enemyCount(this.en); }
  // Damage dealt by each source, per run minute (recording only, for before/after comparisons). curSrc is set around each attack.
  // d is the damage that landed (a hit is capped at the health it took: a run-over Husk is 9 or so, not 9,999); over, what went past it, is kept as one total
  srcIndex(name) { let i = this.srcNames.indexOf(name); if (i < 0) { i = this.srcNames.length; this.srcNames.push(name); } return i; }
  logDealt(d, over) {
    const name = this.srcNames[this.curSrc], m = Math.floor(this.mode !== 'classic' ? (this.scTotal + this.sc) / 60 : this.t / 60);
    const a = this.dealtLog[name] || (this.dealtLog[name] = []); a[m] = (a[m] || 0) + d; if (over > 0) this.overkill += over;
  }
  // a hit that has no source of its own (curSrc 0, 'other') is logged under the name of what made it: a show-stopper, venom, a ground zone, the landing slam, a blast.
  // Only an unnamed hit is named, and these names carry no source class (or an item's, which no rule reads), so every rule that reads a hit's class is unchanged.
  // Returns the source to put back: const s = g.nameSrc('venom'); ...; g.curSrc = s;
  nameSrc(name) { const prev = this.curSrc; if (!prev) this.curSrc = this.srcIndex(name); return prev; }
  fireBolt(x, y, z, vx, vz, life, dmg, r, src, kind) {       // kind: 1 a net (sim/desert.js), 2 a ballista bolt that no cover stops
    for (const b of this.eb) if (!b.on) { Object.assign(b, { on: true, x, y, z, vx, vz, life, dmg, r, px: x, pz: z, src: src || 'Glass Seer bolt', kind: kind || 0 }); return; }
  }
  explodeAt(x, y, z, r, pDmg, eDmg, src) { explode(this, x, y, z, r, pDmg, eDmg, undefined, src); }
  damageSpecial(sp, dmg, fx, fz, o) { return damageSpecial(this, sp, dmg, fx, fz, o); }

  // Advance by dt seconds in fixed sub-steps of at most 1/60 s. Paused while an offer is open.
  // THE entry point: one fixed 1/60 s tick from one quantised input record. No variable time ever reaches the rules.
  // While an offer (level-up, chest, Altar, shop, shrine) is open the world is frozen and the tick only reads rec.menu.
  tick(rec) {
    if (this.intro) { this.intro.t += STEP; if (this.intro.t >= this.intro.len) this.skipIntro(); return; }       // the opening: no tick is recorded or simulated (clock, spawns and harm all wait), so a replay never sees it
    this._record(rec);
    if (this.tape) this.tape.push([rec.mx, rec.mz, rec.yaw, rec.buttons, rec.menu]);
    if (rec.menu && isTempo(rec.menu)) { applyTempo(this, rec.menu); rec.menu = 0; }       /* the band's tempo and phase (src/sim/beat.js), not a menu choice */
    if (this.offer) { this._menu(rec.menu); return; }
    if (this.over) return;
    decode(rec, this._cmd); this._tick(STEP, this._cmd);
  }
  skipIntro() { if (!this.intro) return false; this.intro = null; return true; }       // the opening ends (played out, or skipped by a tap, A or Space); the next tick is the run's first
  _menu(code) {
    if (!code) return;
    if (code >= MENU_TAKE && code <= MENU_TAKE + 3) this.choose(code - MENU_TAKE);
    else if (code >= 30 && code < 50) this.choose(code - 30);
    else if (code === MENU_REDRAW) this.redraw(); else if (code === MENU_PASS) this.pass(); else if (code === MENU_LEAVE) this.leave();
    else if (code > MENU_BANISH && code <= MENU_BANISH + 4) this.banish(code - MENU_BANISH - 1);
  }
  // Every tick() call is kept as a run-length record: [count, mx, mz, yaw, buttons, menu] per run of identical input. This is the replay.
  _record(rec) {
    this.callN++;
    let r = this.runs, n = this.runN;
    if (n > 0 && r[n - 5] === rec.mx && r[n - 4] === rec.mz && r[n - 3] === rec.yaw && r[n - 2] === rec.buttons && r[n - 1] === (rec.menu | 0)) { r[n - 6]++; return; }
    if (n + 6 > r.length) { const g2 = new Int32Array(r.length * 2); g2.set(r); this.runs = r = g2; }
    r[n] = 1; r[n + 1] = rec.mx; r[n + 2] = rec.mz; r[n + 3] = rec.yaw; r[n + 4] = rec.buttons; r[n + 5] = rec.menu | 0; this.runN = n + 6;
  }
  // The verifiable record of this run: how to rebuild it, the input, and what it should end as.
  replayRaw() {
    const o = this.opts;
    return { v: 1, version: BUILD_VERSION_REPLAY, seed: this.seed, duelist: this.duelist, mode: this.mode, difficulty: this.difficulty, oaths: this.oathList.slice(), world: o.world === undefined ? null : o.world, offers: o.offers !== false, meta: o.meta || null,
      ticks: this.callN, runs: this.runs.slice(0, this.runN), ended: !!this.ended, endAt: this.ended ? this.endAt : -1, hash: hashHex(this), score: this.score() };
  }
  score() {
    const S = SCORE, R = this.roleKills;
    const sum = this.kills * S.kill + R.elite * S.elite + R.bossA * S.bossA + R.bossB * S.bossB + R.gate * S.gate + R.other * S.other + this.stagesCleared * S.stage +
      Math.floor(this.overtimeSeconds()) * S.overtimeSec + this.fusions * S.fusion + this.godFusions * S.god + this.secretFusions * S.secret + Math.floor((this.score2 || 0) / 10) + (this.lastHand ? this.lastHand.n * S.stage : 0);       // the Last Hand: every wave counts like a stage       // banked ride combos x their Flow step
    let pct = Math.round(this.diff.score * 100); for (const id of this.oathList) pct += OATH_BY_ID[id].scorePct;     // each Oath adds to the score multiplier
    return Math.floor(sum * pct / 100 * (this.big ? 1 + (this.stakes || 0) / 200 : 1));
  }
  startTape() { this.tape = []; return this.tape; }
  // For tests, bots and tools: dt seconds as whole ticks of the same fixed step. cmd may be a record or a { f, r, yaw, jump, dash, slide, use } command.
  step(dt, cmd) {
    const n = Math.max(1, Math.round(dt / STEP)), rec = quantise(cmd, this._rec);
    for (let i = 0; i < n && !this.over && !this.offer; i++) { this.tick(rec); rec.menu = 0; }
  }
  // For the browser: whole 1/60 s ticks from real time, at most 2 catch-up ticks (a longer stall is dropped, never simulated with a bigger dt).
  // The view only blends between the previous and current snapshot using the returned alpha.
  fixed(dt, rec) {
    this.acc += dt * (this.oaths.hasty ? 1.25 : 1);                          // Hasty Oath: the game runs 1.25x
    let ticks = 0;
    while (this.acc >= STEP && !this.over && !this.offer && ticks < 2) { this.tick(rec); this.acc -= STEP; ticks++; rec.buttons &= ~8; rec.menu = 0; }   // "use" is a one-tick press
    if (this.acc > STEP) this.acc = STEP;
    if (this.offer || this.over) this.acc = 0;
    this.alpha = this.acc / STEP;
    return this.alpha;
  }

  _snap() {
    const e = this.en, p = this.p;
    p.px = p.x; p.py = p.y; p.pz = p.z; p.pface = p.face;
    e.px.set(e.x); e.py.set(e.y); e.pz.set(e.z); e.pface.set(e.face);
    for (const sp of this.sp) { sp.px = sp.x; sp.py = sp.y; sp.pz = sp.z; sp.pface = sp.face; }
    for (const s of this.shades) { s.px = s.x; s.py = s.y; s.pz = s.z; }
  }

  _tick(dt, cmd) {
    resetBufs();
    const e = this.en;
    if (mapKey() !== this.map.key) { loadMap(this.map); this.syncGrid(); this.flow.rebuild(); }                   // the terrain is one global: reload if another game changed it
    this._snap();
    this.t += dt; this.tickN++;
    if (this.opts.beat || kitBeat(this)) beatTick(this, dt);       // Thrum's kit keeps time with the music grid off too
    if (this.mode !== 'classic' && this.desc) { descentTick(this, dt); return; }                 // the Descent: the world waits
    if (this.map.big) this.grid.center(this.p.x, this.p.z); this.grid.rebuild(e.max, e.x, e.z, e.alive);
    if (this.map.big && !(this.sky && this.sky.rails)) streamWorld(this);       // (the sky arena: the land below is not streamed)
    this.flowT -= dt;
    if (this.flowT <= 0 || !this.flow.valid) { this.flow.update(this.p.x, this.p.z); this.flowT = CFG.path.refresh; }
    updatePlayer(this, dt, cmd); kitTick(this, dt);       // the desert duelists' kits (src/sim/kits.js)
    { const p = this.p; if (p.heldT > 0) { p.heldT -= dt; p.x = p.heldX; p.z = p.heldZ; p.vx = p.vz = 0; if (p.ride) p.ride.speed = 0; } if (p.netT > 0) p.netT -= dt; }       // the Abyss Hand's hold; a net on foot
    if (this.p.hp > this.p.maxHp) this.p.hp = this.p.maxHp;

    if (this.opts.test) testTick(this); else if (this.opts.gym) gymTick(this, dt); else if (this.mode === 'classic') updateSpawner(this, dt); else { updateStages(this, dt); secretTick(this, dt); duelTick(this, dt); huntTick(this, dt); thrumTick(this); placeTick(this, dt); brokerTick(this, dt); challengeTick(this, dt); courtWaysTick(this, dt); }       // the ride gym has no stage clock: 40 husks that come back
    if (this.arena && this.arena.on) arenaTick(this, dt);       // the bench arena (dev only, src/sim/arena.js): the anchor pinned at the centre, the horde topped up from the edge
    updateEnemies(this, dt);
    updateSpecials(this, dt);
    updateMonsters(this, dt);
    updateTraps(this, dt);
    updateShots(this, dt);
    updateBolts(this, dt);
    updatePickups(this, dt);
    updateWorld(this, dt);
    lineTick(this);
    parkObjTick(this, dt);       // park objectives and pickups (src/sim/parkobj.js): nothing until the rider enters a park that has them
    { let mc = 0; for (let k = 0; k < 4; k++) if (this.field.monsters[k]) mc++; if (mc > this.maxMonsters) this.maxMonsters = mc; }
    tickPool(this.tele, dt); tickPool(this.fx, dt);
    refillCaps(this, dt);
    if (this.grace > 0) this.grace -= dt;
    if (this.flash > 0) this.flash -= dt;
    this._interact(cmd); revealFog(this);                                          // the map shows where you have been (high ground sees further)
    // after a level-up panel closes, the next one waits 3 s of play: a run of level-ups never becomes a run of panels
    if (this.offer) { this._offerWas = this.offer.type; this.offerGap = 0; } else if (this._offerWas === 'level') { this.offerGap = 3; this._offerWas = null; } else if (this.offerGap > 0) this.offerGap -= dt;
    if (!this.offer && this.pendingLevels > 0 && !(this.offerGap > 0) && this.opts.offers !== false) { openLevelOffer(this); if (this.offer) this._offerWas = this.offer.type; }
  }

  _interact(cmd) {
    const p = this.p; this.prompt = '';
    const prop = nearestProp(this);
    let chest = null, bd = 9;
    for (const c of this.chests) { if (c.open) continue; const dx = c.x - p.x, dz = c.z - p.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; chest = c; } }
    if (chest) {
      this.prompt = chest.kind === 'reactor' ? '{use}: the Fusion Reactor' : '{use}: open the chest' + (!this.big && fusionsReady(this).length ? ' (a Fusion is ready!)' : '');
      if (!this.offer && ((cmd && cmd.use) || (this.opts.autoLoot && !(chest.autoAt > this.t)))) { chest.autoAt = this.t + 5; this.autoOpening = !(cmd && cmd.use); openChest(this, chest); this.autoOpening = false; return; }       // loot is ridden through (owner, 28 Nov): passing a drop opens it, no button and no stopping; one left unpicked waits 5 s before it offers again
    }
    if (!chest && prop) {
      this.prompt = prop.text;
      const rideOpen = prop.type === 'cchest' || prop.type === 'stone';
      if (!this.offer && ((cmd && cmd.use) || (this.opts.autoLoot && rideOpen && !(prop.obj.autoAt > this.t)))) { prop.obj.autoAt = this.t + 5; useProp(this, prop); return; }       // every chest and Witness Stone opens as you pass (no chest is ever bought); a shrine, a broker or an altar still asks
    }
    if (!chest && !prop) { const st = storyNear(this); if (st) { this.prompt = '{use}: read'; if (cmd && cmd.use && !this.offer) readStory(this, st); return; } }       /* a story site's mark: the action button reads its line (src/sim/story.js) */
    if (!chest && !prop) for (const s of this.world.shrines) if (!s.done) { const dx2 = p.x - s.x, dz2 = p.z - s.z; if (dx2 * dx2 + dz2 * dz2 < 36) this.prompt = 'Hold the ring: ' + s.charge.toFixed(1) + ' / ' + 5 + ' s' + (s.charge > 0 && dx2 * dx2 + dz2 * dz2 > 20 ? ' (stay inside)' : ''); }
    if (this.mode !== 'classic') { if (!chest && !prop && this.stagePrompt) this.prompt = this.stagePrompt; return; }
    const G = RUN.gate, dx = p.x - G.x, dz = p.z - G.z;
    if (this.boss.state === 'idle' && this.t >= G.earliest && dx * dx + dz * dz < G.radius * G.radius) {
      if (!chest && !prop) this.prompt = '{use}: enter the Royal Gate (early, bonus gold)';
      if (cmd && cmd.use && !this.offer) startBoss(this, true);
    }
  }

  // Nearest living enemy within maxR of (x,z), or -1. Looks outward in growing rings of the grid.
  nearest(x, z, maxR) {
    const e = this.en, buf = this.nearBuf;
    for (let r = 8; ; r *= 2) {
      const reach = Math.min(r, maxR), c = this.grid.query(x, z, reach, buf);
      let best = -1, bd = reach * reach;
      for (let k = 0; k < c; k++) {
        const i = buf[k]; if (!e.alive[i]) continue;
        const dx = e.x[i] - x, dz = e.z[i] - z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0 || reach >= maxR) return best;
    }
  }

  hitEnemy(i, dmg, vx, vz) { return damageEnemy(this, i, dmg, { kx: vx, kz: vz }); }

  addXp(n) {
    const v = n * (1 + this.mods.xp) * xpScale(this);
    this.xp += v; this.xpCur += v;
    while (this.xpCur >= this.xpNeed) { this.xpCur -= this.xpNeed; this.level++; this.xpNeed = xpNeeded(this.level); this.pendingLevels++; if (this.v2 && v2SkipLevel(this)) this.pendingLevels--; this.levelUps++; this.emit('levelup', this.level); if (this.procs && this.procs.length) procEvent(this, 'level'); }
  }

  // flags (SPEC section 6): 1 SELF (the player's own cost: 1 HP floor, never kills, no grace, no dodge or Ward), 2 PIERCE, 4 TRUE (ignores Guard)
  // Reach scales AREA on area kinds only (spectacle spec 1.3): radius and length by the square root of the area factor, x1.58 at the +150% cap (K.reachCap). Arc angles and shot hit radii never change.
  get reachK() { return Math.sqrt(1 + Math.min(this.mods.reach || 0, K.reachCap)); }
  // elem: the element of an enemy hit, if it has one (FUS-18: a Ward summon that carries it cuts the hit)
  hurtPlayer(n, big, src, flags, elem) {
    flags = flags | 0; const SELF = (flags & 1) !== 0, bigF = big ? 1 : 0;
    // order: over, dash (dodge), god (hurt, which keeps the golden record), Talisman (ward), Guard, LP, then 'hurt' for a hit that landed
    if (this.over) return false;
    if (riderUntargetable(this)) return false;       // the bench arena: the anchor at the centre cannot be hurt and never ends the run
    if (!SELF && this.p.dashT > 0) { this.emit('dodge', n, bigF, 0, src || null); return false; }
    if (!SELF && this.p.iframeT > 0) { this.emit('dodge', n, bigF, 0, src || null); return false; }       // trick i-frames (an ollie pop, a Slam Drop landing, a Wallplant)
    if (this.god) { this.emit('hurt', n, bigF, SELF ? 1 : 0, src || null); return false; }
    if (!SELF && this.wardHits > 0) { if (this.v2) x4Spikes(this, this.wardHits); this.wardHits--; tf(this, 'tfWardBlocks'); this.event('banner', 'The Ward blocks the hit.' + (this.wardHits ? ' ' + this.wardHits + ' left.' : '')); this.emit('ward', n, bigF, 0, src || null); onPipBreak(this); return false; }
    if (!SELF && this.mods.talisman && this.talismanCd <= 0) { this.talismanCd = Math.max(6, 20 / this.mods.talisman); this.event('banner', 'The Paper Talisman blocks the hit.'); this.emit('ward', n, bigF, 0, src || null); return false; }
    if (!SELF) n *= 1 - wardResist(this, elem || mapElement(this));
    if (!SELF) n = traitHurt(this, n);       // Glacier: a fifth less while the rider grinds
    if (!(flags & 5)) n *= 1 - guardMit(this.mods.armour * K.guardPerArmour);       // Guard points through the hyperbola: never a flat cut, never above the cap
    if (!SELF && this.fxGuard) n = this.fxGuard(this, n);       // the summons' twists that answer a hit (absorb, store: src/sim/fusion.js twistGuard)
    if (!SELF && this.p.shield > 0) { const a = Math.min(this.p.shield, n); this.p.shield -= a; n -= a; this.emit('shield', a, this.p.shield, 0, src || null); }       // Blood Ledger's shield takes the hit first
    this.p.hp = SELF ? Math.max(Math.min(this.p.hp, 1), this.p.hp - n) : Math.max(0, this.p.hp - n);       // the 1 HP floor never raises LP already below 1
    src = src || 'unknown'; this.damageBy[src] = (this.damageBy[src] || 0) + n; this.lastSrc = src;
    if (!SELF) { this.hurtAt = this.t; this.hitsTaken++; this.flash = 0.25; this.grace = CFG.enemy.grace; sealHit(this); }
    this.emit('hurt', n, bigF, SELF ? 1 : 0, src);
    if (!SELF) { const pp = this.p, R = CFG.player.speed * (1 + this.mods.move), hs = Math.sqrt(pp.vx * pp.vx + pp.vz * pp.vz); if (hs > R) { const k = (R + (hs - R) * K.hopHitKeep) / hs; pp.vx *= k; pp.vz *= k; } pp.chain >>= 1; }       // a hit that lands takes half of the speed bonus
    onPlayerHurt(this, SELF);
    if (!SELF) onHitLanded(this);
    if (!SELF && this.big) { if (this.mods.thorns > 0) { const s0 = this.nameSrc('thorns'); explode(this, this.p.x, this.p.y, this.p.z, 3.5, 0, this.mods.thorns, 0xffb347, 'Thorns'); this.curSrc = s0; } if (this.procs && this.procs.length) procEvent(this, 'hurt'); } if (!SELF && this.v2) v2Event(this, 'hurt', elem | 0);
    if (!SELF && this.fxGuard) this.fxThorns(this);       // the thorns twist
    if (!SELF && this.p.hp <= 0 && !(this.fxGuard && this.fxSave(this)) && !traitSave(this) && !kitSave(this)) { this.over = true; this.killedBy = src; }       // the revive twist saves one death a stage
    return true;
  }
  // the "when hurt" effects with no hit: Ouroboros Band sets them off when LP is spent (src/sim/items4.js spendLp)
  hurtEffects() {
    if (this.over) return;
    if (this.big) { if (this.mods.thorns > 0) { const s0 = this.nameSrc('thorns'); explode(this, this.p.x, this.p.y, this.p.z, 3.5, 0, this.mods.thorns, 0xffb347, 'Thorns'); this.curSrc = s0; } if (this.procs && this.procs.length) procEvent(this, 'hurt'); }
    onHitLanded(this); if (this.v2) v2Event(this, 'hurt', 0);
  }

  // offer actions (UI and the run simulator both use these)
  choose(i) { if (this.offer && this.offer.type === 'final') return finalChoice(this, i); return chooseCard(this, i); }
  redraw() { return redraw(this); }
  banish(i) { return banish(this, i); }
  pass() { return pass(this); }
  leave() { return leaveChest(this); }

  // Deck Box "Opening Hand": start with random unlocked Spells already set
  _openingHand() {
    const n = this.metaMods.openingHand || 0; if (!n) return;
    const ids = Object.keys(SPELLS).filter(id => !this.unlockedCards || this.unlockedCards.has(id));
    for (let k = 0; k < n && ids.length; k++) { const id = ids.splice(Math.floor(this.rl() * ids.length), 1)[0], slot = this.field.spells.findIndex(x => !x); if (slot >= 0) this.field.spells[slot] = { id, level: 1, cd: 0, rootFx: 0 }; }
    recompute(this);
  }
  runStats() { return { time: this.t, kills: this.kills, level: this.level, fusions: this.fusions, bossKilled: this.bossKilled, wardenKilled: this.wardenKilled, overtime: this.overtimeSeconds(), trapSet: this.trapEver, chests: this.chestsOpenedTotal || 0, vases: this.vasesBroken }; }

  results(ctx) { return runResults(this, ctx); }
  overtimeSeconds() { return this.lastHand ? this.lastHand.t : this.mode !== 'classic' ? (this.duelOn ? this.otT : this.ot2 ? this.ot2.t : 0) : Math.max(0, this.t - RUN.overtime.from); }
  endRun() { if (!this.over) { this.over = true; this.ended = true; this.endAt = this.callN; } }

  starChips() {
    if (this.big) return runGold(this);       // the big desert: gold picked up, the wage, the fountains (src/sim/econ.js)
    const S = RUN.starChips;
    return Math.floor(this.kills / S.perKills) + S.perElite * (this.elitesKilled - (this.bossKilled ? 1 : 0)) + (this.bossKilled ? S.boss : 0) + (this.mode === 'classic' && this.boss.early && this.bossKilled ? RUN.gate.earlyStarChips : 0) + (this.swiftChips || 0) + (this.secretGold || 0) + (this.duelGold || 0);       // a secret boss beaten: gold banked at the run's end (sim/secret.js)
  }
}






