// Elites and the boss: the Sealed Warden (4:00), the Twin Jackal Idols (6:00) and The Hollow King (8:00 or the Royal Gate).
import { CFG } from '../data/config.js';
import { atan2, cos, sin } from './dmath.js';
import { SPECIALS } from '../data/enemies.js';
import { RUN } from '../data/waves.js';
import { RUNSPEC, gateKOf } from '../data/stages.js';
import { K } from '../data/tuning.js';
import { SCALE, specialSize } from '../data/scale.js';
import { mightBracket, targetBracket, sourceBracket, affinityBracket, overtimeBracket, sourceClass } from './ledger.js';
import { ELEMENTS } from '../data/elements.js';
import { FIELD_RULES, MARKS } from '../data/cards.js';
import { REACTOR } from './field.js';
import { heightAt, moveXZ } from './terrain.js';
import { steerVec, walk, settle } from './steer.js';
import { addTele, addFx, explode, dropPickup, PICK_XP } from './combat.js';
import { isDashing } from './player.js';
import { spawnEnemy, spotNear } from './enemies.js';
import { updateGod, godDeath } from './court-fight.js';
import { updateSecret, secretDeath } from './secret.js';
import { updateDuel, duelDeath } from './duel.js';
import { parkFoeDrop, bossArrival } from './parkfoes.js';

const sv = { x: 0, z: 0, d: 0, direct: true }, spot = { x: 0, y: 0, z: 0 };
const DEG = Math.PI / 180;

export function make(kind, name, S, x, y, z) {
  return { size: SCALE.engineRef[kind === 'idol' ? 'idol' : kind], k: 1, kr: 1, kind, name, alive: true, dead: false, x, y, z, px: x, py: y, pz: z, pface: 0, vy: 0, dx: 0, dz: 0, face: 0, hp: S.hp, maxHp: S.hp, radius: S.radius, st: 0, stT: 0, cd: 0, atk: 0.5, flash: 0, twin: null, reviveT: 0, aux: 0, mark: 0, burn: 0, burnDps: 0 };
}
export function spawnWarden(g) {
  if (!spotNear(g, spot)) { spot.x = g.p.x + 25; spot.z = g.p.z; spot.y = heightAt(spot.x, spot.z); }
  const sp = make('warden', 'Sealed Warden', SPECIALS.warden, spot.x, spot.y, spot.z); sp.hp = sp.maxHp = SPECIALS.warden.hp * g.hpMul;
  g.sp.push(sp); g.event('banner', 'The Sealed Warden approaches. Hit it from behind.');
}
export function spawnIdols(g) {
  const S = SPECIALS.idol, a = make('idol', 'Twin Jackal Idol', S, 0, 0, 0), b = make('idol', 'Twin Jackal Idol', S, 0, 0, 0);
  if (!spotNear(g, spot)) { spot.x = g.p.x + 25; spot.z = g.p.z; spot.y = heightAt(spot.x, spot.z); }
  for (const [s, off] of [[a, -1.2], [b, 1.2]]) { s.x = s.px = spot.x + off; s.z = s.pz = spot.z; s.y = s.py = heightAt(s.x, s.z); s.hp = s.maxHp = S.hp * g.hpMul; }
  a.twin = b; b.twin = a; b.guard = true; a.hurt0 = a.hp; g.sp.push(a, b); g.event('banner', 'The Twin Jackal Idols hunt you. Fell both within 10 s.');
}
// A timed stage event (elite or timed boss) at a spot chosen when it was announced. engine decides which existing fight plays it.
// a sleeper wakes when the duelist comes within 18 m or when it is hit; its health is set from the stage clock at that moment
function wake(g, sp) {
  for (const q of [sp, sp.twin]) { if (!q || !q.asleep) continue; q.asleep = false; if (q.hpBase) q.maxHp = q.hp = q.hpBase * (g.hpMul || 1); q.cd = Math.max(q.cd || 0, 1.5); }
  g.event('banner', sp.name + ' wakes.'); g.emit('sleeperwake', sp.x, sp.z);
}
export function spawnSpecial(g, ev, at, quiet) {
  const hpm = g.hpMul * (ev.hpScale || 1) * (g.diff ? g.diff.boss : 1), Z = specialSize(ev.id, ev.engine);
  const tag = s => { s.role = ev.role; s.id = ev.id; s.drop = ev.drop; s.size = Z.h; s.radius = Z.radius; s.k = Z.k; s.kr = Z.kr; };      // big in the model and in the sim
  if (ev.engine === 'idols') {
    const S = SPECIALS.idol, a = make('idol', ev.name, S, 0, 0, 0), b = make('idol', ev.name, S, 0, 0, 0);
    for (const [s, off] of [[a, -1.2], [b, 1.2]]) { s.x = s.px = at.x + off; s.z = s.pz = at.z; s.y = s.py = heightAt(s.x, s.z); s.hp = s.maxHp = S.hp * hpm; tag(s); }
    a.twin = b; b.twin = a; b.guard = true; a.hurt0 = a.hp; g.sp.push(a, b); if (!quiet) g.event('banner', ev.name + ' hunt you. Fell both within 10 s.');
    if (ev.role === 'bossA' || ev.role === 'bossB') echoBoss(g, a);
  } else {
    const S = SPECIALS.warden, sp = make('warden', ev.name, S, at.x, at.y, at.z); sp.hp = sp.maxHp = S.hp * hpm; tag(sp);
    g.sp.push(sp); if (!quiet) g.event('banner', ev.name + ' approaches.' + (ev.role === 'elite' ? '' : ' Hit it from behind.'));
    if (ev.role === 'bossA' || ev.role === 'bossB') echoBoss(g, sp);
  }
}
// a park's Boss echo (src/sim/parkobj.js sets g.bossEcho): the next boss comes with its echo, a second body of it at 60% health that fights as an elite and drops its own chest
// (a second boss chest). Nothing happens on a run with no echo owed.
export function echoBoss(g, boss) {
  if (!(g.bossEcho > 0) || !boss) return null; g.bossEcho--;
  const S = SPECIALS.warden, a = boss.face || 0, x = boss.x + cos(a + 1.6) * 5, z = boss.z + sin(a + 1.6) * 5, e = make('warden', boss.name + "'s Echo", S, x, heightAt(x, z), z);
  e.hp = e.maxHp = boss.maxHp * 0.6; e.role = 'elite'; e.id = boss.id || 'warden'; e.drop = boss.drop === 'card' ? 'card' : null; e.echo = true; e.size = boss.size; e.radius = boss.radius; e.k = boss.k; e.kr = boss.kr; e.cd = 2;
  g.sp.push(e); g.event('banner', boss.name + ' comes with its echo.'); g.emit('bossecho', x, z, 0); return e;
}
export function startBoss(g, early, gate) {
  if (g.boss.state !== 'idle') return false;                       // one shared state: only one gate boss at a time
  const S = SPECIALS.pharaoh, B = gate ? (bossArrival(g) || g.map.arena.boss) : RUN.bossSpawn;       // a park's boss-arrival mark (a Level Builder park of the map) is where the gate boss lands, when there is one
  const sp = make('pharaoh', gate ? gate.name : S.name, S, B.x, heightAt(B.x, B.z), B.z); sp.hp = sp.maxHp = gate ? gate.hp * g.stageSpec.mult * g.diff.boss * (g.diff.gate || 1) * gateKOf(g.diff, g.stage) * (g.big ? 1 + 0.5 * Math.min(1, (g.stakes || 0) / 500) : 1) : S.hp * g.hpMul; sp.cd = 3; sp.aux = 6;
  if (gate) { const Z = specialSize(gate.id, 'pharaoh'); sp.role = 'gate'; sp.id = gate.id; sp.enrage = gate.enrage || 1; sp.size = Z.h; sp.radius = Z.radius; sp.k = Z.k; sp.kr = Z.kr; }
  g.sp.push(sp); echoBoss(g, sp); g.gateOpenedAt = early ? (gate ? g.sc : g.t) : -1; g.boss = { state: 'active', early: !!early, t0: g.t, phase: 1, sandT: 0, summonT: S.summon.every, trapT: 2 };
  if (!(gate && g.openFlow && !(gate.enrage > 1))) g.event('banner', gate ? gate.name + (gate.enrage > 1 ? ' is enraged by the Toll Bell.' : ' wakes.') : early ? 'You enter the Royal Gate early. The Hollow King wakes.' : 'The Hollow King wakes.');
  return true;
}

export function damageSpecial(g, sp, dmg, fromX, fromZ, o) {
  if (!sp.alive || sp.dead) return false;
  if (sp.asleep) wake(g, sp);
  if (sp.park && !sp.park.eng) { sp.park.eng = true; sp.back = false; }       // a park's foe that is hit fights, from wherever it was hit
  o = o || {};
  if (sp.kind === 'warden' && !o.area) {                           // the shield blocks everything from the front
    const f = SPECIALS.warden.shieldHalfArc * DEG, tx = fromX - sp.x, tz = fromZ - sp.z, tl = Math.sqrt(tx * tx + tz * tz) || 1;
    if ((tx / tl) * sin(sp.face) + (tz / tl) * cos(sp.face) > cos(f)) { g.event('block', { x: sp.x, y: sp.y + 1.5, z: sp.z }); sp.flash = 0.05; return false; }
  }
  // brackets 1, 2, 3, 4 and 8, the same as for the swarm: Might, the Drill of the source, the hit's element, Hunter, Overtime
  const el = o.elem || (o.flame ? ELEMENTS.fire.bit : 0); let cls = g.srcClassOf[g.curSrc]; if (cls === undefined) cls = g.srcClassOf[g.curSrc] = sourceClass(g.srcNames[g.curSrc]);
  let b3 = 1; if (el) { let sum = 0, cnt = 0; for (let k = 0; k < 8; k++) if (el & (1 << k)) { sum += g.mods.aff[k]; cnt++; } b3 = affinityBracket(sum / cnt); }
  const b4m = sp.mark > 0 ? targetBracket(MARKS.bonus + g.mods.markBonus) : 1;       // bracket 4 reads the mark on a boss or an elite too
  let d = dmg * b4m * mightBracket(g.mods.dmgMult + (g.drumT > 0 ? 0.5 : 0) + (g.buf ? g.buf.might : 0)) * targetBracket(g.mods.bossDmg) * (cls >= 0 ? sourceBracket(g.mods.drill[cls]) : 1) * b3 * (g.otStep > 0 ? overtimeBracket(g.otStep) : 1);
  let crit = 0;
  if (!o.noCrit && g.rc() < FIELD_RULES.critChance + g.mods.crit) { d *= Math.min(K.critCap, K.critBase + g.mods.critDmg); crit = 1; }
  if (sp.kind === 'idol' && sp.guard && sp.twin && sp.twin.alive && !sp.twin.dead) { d *= SPECIALS.idol.guardTake; g.event('block', { x: sp.x, y: sp.y + 1.5, z: sp.z }); }       // the guarding twin turns most of a hit: strike the one that attacks
  if (sp.guardK !== undefined) d *= sp.guardK;       // a duelist takes a quarter less for each of its living summons (sim/duel.js, Guard)
  if (sp.seat78===4 && g.sky && g.sky.duel78 && g.sky.duel78.guard>0 &&
      g.sky.duel78.resist===g.srcNames[g.curSrc]) d*=.68;
  if (sp.sealK !== undefined) d *= sp.sealK;       // a sealed boss in the sky arena takes a tenth (sim/sky.js, BOSS-05)
  { const land = d < sp.hp ? d : sp.hp > 0 ? sp.hp : 0; g.logDealt(land, d - land); if (g.effTap) g.effTap(land); }       /* landed damage, overkill apart; effTap: measuring only (tools/balancesim.mjs) */ g.emit('hit', d, sp.x, sp.z, crit | ((o.elem || 0) << 1));
  if (el & ELEMENTS.fire.bit) { sp.burn = ELEMENTS.fire.burn.dur + g.mods.burnDur; sp.burnDps = ELEMENTS.fire.burn.dps + g.mods.burnDps; }
  sp.hp -= d; sp.flash = 0.12;
  if (sp.hp > 0) return false;
  onDeath(g, sp);
  return true;
}

const credit = (g, sp) => { g.roleKills[sp.role || 'other']++; g.emit('elitefall', sp.x, sp.z); };
function dropChest(g, x, y, z, sp) {
  if (sp && sp.park) { dropPickup(g, PICK_XP, x + 1.2, y, z, 30); parkFoeDrop(g, sp); return; }       // a park's elite or guardian: its own chest at its spot (src/sim/parkfoes.js)
  dropPickup(g, PICK_XP, x + 1.2, y, z, 30);
  if (sp && sp.drop === 'card') { g.world.cchests.push({ x, y, z, open: false, rarity: 'rare', drop: true }); g.event('banner', 'A chest drops.'); g.emit('lootdrop', x, z); }
  else { g.chests.push({ x, y, z, open: false, kind: 'sealed' }); g.event('banner', 'A chest appears.'); g.emit('lootdrop', x, z); }
  if (g.opts.roster && sp && ((sp.role && sp.role !== 'elite') || g.rl() < REACTOR.eliteChance)) { g.chests.push({ x: x - 2.6, y, z: z + 1.2, open: false, kind: 'reactor' }); g.event('banner', 'A Fusion Reactor drops.'); g.emit('lootdrop', x - 2.6, z + 1.2); }       // every boss, and now and then an elite
}

function onDeath(g, sp) {
  if (sp.kind === 'god' || sp.kind === 'godling') { godDeath(g, sp); return; }
  if (sp.kind === 'secret') { secretDeath(g, sp); return; }
  if (sp.kind === 'duelist' || sp.kind === 'dsummon') { duelDeath(g, sp); return; }
  if (sp.kind === 'warden') { sp.alive = false; credit(g, sp); if (!sp.role || sp.id === 'warden') g.wardenKilled = true; g.elitesKilled++; dropChest(g, sp.x, sp.y, sp.z, sp); g.event('banner', sp.role ? sp.name + ' falls.' : 'The Sealed Warden falls.'); if (sp.role === 'bossB') g.bDown = true; }
  else if (sp.kind === 'idol') {
    const tw = sp.twin;
    if (tw.dead) {                                                 // the other is already waiting: both down in time
      sp.alive = false; tw.alive = false; tw.dead = false; g.elitesKilled++; credit(g, sp); dropChest(g, sp.x, sp.y, sp.z, sp);
      g.event('banner', 'Both idols are broken.'); if (sp.role === 'bossB') g.bDown = true;
    } else if (!tw.alive) { sp.alive = false; }
    else { sp.dead = true; sp.hp = 0; sp.reviveT = SPECIALS.idol.reviveSeconds; g.event('banner', 'Fell the other twin within 10 s.'); }
  } else if (sp.kind === 'pharaoh' && sp.role === 'gate') {
    sp.alive = false; g.boss.state = 'dead'; g.elitesKilled++; g.gateDown = sp; credit(g, sp); g.event('banner', sp.name + ' falls.');
  } else if (sp.kind === 'pharaoh') {
    sp.alive = false; g.boss.state = 'dead'; g.elitesKilled++; credit(g, sp); g.bossKilled = true; g.won = true;
    g.event('banner', 'The Hollow King falls. You win. Overtime goes on. Pause to end the run.');
    g.en.alive.fill(0);
  }
}

const o = { x: 0, y: 0, z: 0, vy: 0, dx: 0, dz: 0 };
function load(sp) { o.x = sp.x; o.y = sp.y; o.z = sp.z; o.vy = sp.vy; o.dx = sp.dx; o.dz = sp.dz; }
function store(sp) { sp.x = o.x; sp.y = o.y; sp.z = o.z; sp.vy = o.vy; sp.dx = o.dx; sp.dz = o.dz; }
function turn(sp, want, rate, dt) {
  let d = want - sp.face; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  sp.face += Math.max(-rate * dt, Math.min(rate * dt, d));
}
function chase(g, sp, spd, dt) {
  load(sp); steerVec(g, o, g.p.x, g.p.y, g.p.z, sv, true);       // an elite already on the field aims at where the card is going
  if (!(sv.direct && sv.d < sp.radius + 0.8)) walk(g, o, sv.x, sv.z, spd, dt, Math.min(sp.radius, SCALE.walkRadiusCap), CFG.enemy.stepUp);
  settle(o, dt); store(sp);
}

// A park's elite or guardian (src/sim/parkfoes.js): it stands at its spot until the rider is inside r of it, fights while the rider is inside leash, and walks home and heals when the rider is past
// leash. True when it acts as an ordinary elite this tick.
function parkFoeAct(g, sp, dt) {
  const pk = sp.park, p = g.p, dx = p.x - pk.hx, dz = p.z - pk.hz, d2 = dx * dx + dz * dz;
  if (!pk.eng && d2 < pk.r * pk.r) { pk.eng = true; sp.back = false; g.event('banner', sp.name + ' stirs.'); }
  else if (pk.eng && d2 > pk.leash * pk.leash) { pk.eng = false; sp.back = true; sp.st = 0; }
  if (pk.eng) return true;
  if (sp.flash > 0) sp.flash -= dt;
  const hx = sp.hx - sp.x, hz = sp.hz - sp.z, hd = Math.sqrt(hx * hx + hz * hz);
  if (hd < 0.8) { if (sp.back) { sp.back = false; sp.hp = sp.maxHp; } return false; }       // home: it waits (and is whole again when it came back from a chase)
  if (!sp.back) return false;
  load(sp); walk(g, o, hx / hd, hz / hd, SPECIALS.warden.speed * 1.5, dt, Math.min(sp.radius, SCALE.walkRadiusCap), CFG.enemy.stepUp); settle(o, dt); store(sp); sp.face = atan2(hx, hz);
  return false;
}
export function updateSpecials(g, dt) {
  const p = g.p;
  for (const sp of g.sp) {
    if (!sp.alive) continue;
    if (sp.park && !sp.dead && !parkFoeAct(g, sp, dt)) continue;
    if (sp.asleep) { if (sp.flash > 0) sp.flash -= dt; const sx = p.x - sp.x, sz = p.z - sp.z; if (sx * sx + sz * sz < 18 * 18) wake(g, sp); else continue; }       // asleep: no move, no attack, no bar
    const mul = g.dmgMul * (sp.enrage || 1), kr = sp.kr || 1;
    if (sp.flash > 0) sp.flash -= dt;
    if (sp.mark > 0) sp.mark -= dt;
    if (sp.burn > 0) { sp.burn -= dt; const bd = sp.burnDps * dt, land = bd < sp.hp ? bd : sp.hp > 0 ? sp.hp : 0; sp.hp -= bd; { const prev = g.curSrc; g.curSrc = g.srcIndex('burn'); g.logDealt(land, bd - land); g.curSrc = prev; } if (sp.hp <= 0) { onDeath(g, sp); continue; } }
    const dx = p.x - sp.x, dz = p.z - sp.z, d = Math.sqrt(dx * dx + dz * dz) || 0.001;

    if (sp.kind === 'warden') {
      const S = SPECIALS.warden;
      if (sp.st === 1) {                                           // slam windup, circle shown
        sp.stT -= dt;
        if (sp.stT <= 0) {
          sp.st = 0; sp.cd = S.slam.cooldown;
          if (d < S.slam.radius * kr && Math.abs(p.y - sp.y) < 2.5) g.hurtPlayer(S.slam.dmg * mul, true, 'Sealed Warden slam');
          addFx(g, { type: 'ring', owner: 1, x: sp.x, y: sp.y, z: sp.z, r: S.slam.radius * kr, dur: 0.5, color: 0xff5030 });
        }
        continue;
      }
      turn(sp, atan2(dx, dz), S.turnRate, dt);
      sp.cd -= dt;
      chase(g, sp, S.speed, dt);
      if (sp.cd <= 0 && d < S.slam.trigger * kr) {
        sp.st = 1; sp.stT = S.slam.telegraph;
        addTele(g.tele, { type: 1, x: sp.x, y: sp.y, z: sp.z, r: S.slam.radius * kr, dur: S.slam.telegraph });
      }
    } else if (sp.kind === 'idol') {
      const S = SPECIALS.idol;
      if (sp.dead) {                                               // fallen: the revive timer counts down over the body
        sp.reviveT -= dt;
        if (sp.reviveT <= 0) { sp.dead = false; sp.hp = sp.maxHp * S.reviveHpFraction; sp.hurt0 = sp.hp; g.event('banner', 'An idol rises again.'); }
        continue;
      }
      const I = g.mode !== 'classic' && g.diff ? g.diff.idol : null, spd = I ? I.speed : S.speed, bite = I ? I.bite : S.bite;      // difficulty table: bite and speed
      const tw = sp.twin;
      if (tw && (tw.dead || !tw.alive)) sp.guard = false;       // alone: it attacks
      else if (tw && !sp.guard && sp.hurt0 - sp.hp >= sp.maxHp * S.swapAt) { sp.guard = true; tw.guard = false; tw.hurt0 = tw.hp; g.event('banner', 'The idols swap. The other one attacks.'); g.emit('idolswap', tw.x, tw.z); }       // hurt: they swap
      if (sp.guard && tw) {       // the guard keeps between the duelist and its twin, and does not bite
        load(sp); const gx = tw.x + (p.x - tw.x) * 0.35, gz = tw.z + (p.z - tw.z) * 0.35, ux = gx - sp.x, uz = gz - sp.z, ul = Math.sqrt(ux * ux + uz * uz);
        if (ul > 0.6) walk(g, o, ux / ul, uz / ul, spd * 0.8, dt, Math.min(sp.radius, SCALE.walkRadiusCap), CFG.enemy.stepUp); settle(o, dt); store(sp); sp.face = atan2(dx, dz); continue;
      }
      chase(g, sp, spd, dt); sp.face = atan2(dx, dz);
      sp.atk -= dt;
      if (d < S.reach * kr && Math.abs(p.y - sp.y) < CFG.enemy.vReach && sp.atk <= 0 && g.grace <= 0 && !isDashing(p)) { sp.atk = CFG.enemy.attackCd; g.hurtPlayer(bite * mul, false, 'Twin Jackal Idol'); }
    } else if (sp.kind === 'pharaoh') {
      if (!sp.seat78) updatePharaoh(g, sp, dt, dx, dz, d);
    }
    else if (sp.kind === 'god' || sp.kind === 'godling') updateGod(g, sp, dt);
    else if (sp.kind === 'secret') updateSecret(g, sp, dt);
    else if (sp.kind === 'duelist' || sp.kind === 'dsummon') updateDuel(g, sp, dt);
  }
  // sand closes in during the last phase
  if (g.boss.state === 'active' && g.boss.phase === 3) {
    const S = SPECIALS.pharaoh.sand, b = g.boss;
    b.sandT += dt; b.sandR = S.rStart + (S.rEnd - S.rStart) * Math.min(1, b.sandT / S.seconds);
    b.tickT = (b.tickT || 0) - dt;
    const ac = (g.map && g.map.arena && g.map.arena.center) || { x: 0, z: 0 };       // measured from the arena centre, not the world origin
    const r = Math.sqrt((p.x - ac.x) * (p.x - ac.x) + (p.z - ac.z) * (p.z - ac.z));
    if (b.tickT <= 0) { b.tickT = S.tick; if (r > b.sandR && r < 34 && p.y < 1.5) g.hurtPlayer(S.dps * S.tick, true, 'the rising sand'); }
  }
  // face-down trap cards
  for (const t of g.btraps) {
    if (!t.on) continue;
    t.life -= dt; if (t.life <= 0) { t.on = false; continue; }
    const T = SPECIALS.pharaoh.traps, dx = p.x - t.x, dz = p.z - t.z;
    if (dx * dx + dz * dz < T.stepRadius * T.stepRadius && Math.abs(p.y - t.y) < 1.5) { t.on = false; explode(g, t.x, t.y, t.z, T.burstRadius, T.dmg * g.dmgMul, 0, 0xb050ff, (t.by || 'the boss') + '\'s face-down card'); }
  }
}

function updatePharaoh(g, sp, dt, dx, dz, d) {
  const S = SPECIALS.pharaoh, BR = S.blade.range * (sp.kr || 1), b = g.boss, p = g.p, mul = g.dmgMul * (sp.enrage || 1);
  const frac = sp.hp / sp.maxHp, phase = frac > S.phase2 ? 1 : frac > S.phase3 ? 2 : 3;
  if (phase !== b.phase) {
    b.phase = phase; g.emit('bossphase', phase);
    g.event('banner', phase === 2 ? 'Phase two: face-down cards cover the floor.' : 'Phase three: the sand rises.');
    addFx(g, { type: 'ring', owner: 1, x: sp.x, y: sp.y, z: sp.z, r: 12, dur: 0.8, color: 0xe8c56a });
  }
  if (sp.st === 1) {                                               // blade windup: marked arc
    sp.stT -= dt;
    if (sp.stT <= 0) {
      sp.st = 0; sp.cd = S.blade.cooldown;
      const fx = sin(sp.face), fz = cos(sp.face), l = d || 1, dot = (dx / l) * fx + (dz / l) * fz;
      if (d < BR && dot > cos(S.blade.arcDeg / 2 * DEG) && Math.abs(p.y - sp.y) < 2.5) g.hurtPlayer(S.blade.dmg * mul, true, sp.name + '\'s blade');       // named for the boss that swings it (every stage boss runs this engine)
      addFx(g, { type: 'fan', owner: 1, x: sp.x, y: sp.y, z: sp.z, r: BR, arc: S.blade.arcDeg, dx: fx, dz: fz, dur: 0.3, color: 0xffe0a0 });
    }
    return;
  }
  turn(sp, atan2(dx, dz), 2.5, dt);
  sp.cd -= dt;
  chase(g, sp, S.speed, dt);
  if (sp.cd <= 0 && d < BR - 1) {
    sp.st = 1; sp.stT = S.blade.telegraph;
    addTele(g.tele, { type: 2, x: sp.x, y: sp.y, z: sp.z, r: BR, arc: S.blade.arcDeg, dx: sin(sp.face), dz: cos(sp.face), dur: S.blade.telegraph });
  }
  if (phase === 1) {
    b.summonT -= dt;
    if (b.summonT <= 0) {
      b.summonT = S.summon.every;
      for (let k = 0; k < S.summon.count; k++) { const a = k / S.summon.count * 6.283; spawnEnemy(g, 'husk', { x: sp.x + cos(a) * 6, z: sp.z + sin(a) * 6 }); } if (g.gate && g.gate.state === 'fight') g.spawnAcc -= S.summon.count;       // during the gate fight the boss's adds count against the 40 percent horde, so the total stays near that rate
      g.event('banner', sp.name + ' summons Husks.');
    }
  }
  if (phase === 2) {
    b.trapT -= dt;
    if (b.trapT <= 0) {
      b.trapT = S.traps.every;
      let placed = 0;
      for (let tries = 0; tries < 30 && placed < S.traps.count; tries++) {
        const a = g.rsp() * 6.283, r = 3 + g.rsp() * S.traps.spread, x = p.x + p.vx * K.leadCap + cos(a) * r, z = p.z + p.vz * K.leadCap + sin(a) * r, h = heightAt(x, z);       // traps are laid where the duelist's real velocity takes them
        if (h >= 50 || Math.abs(h - p.y) > 1) continue;
        let slot = g.btraps.find(t => !t.on); if (!slot || g.btraps.filter(t => t.on).length >= S.traps.max) break;
        Object.assign(slot, { on: true, x, y: h, z, life: S.traps.lifetime, by: sp.name }); placed++;       // by: the boss that laid it, for the kill-source label
      }
    }
  }
}





