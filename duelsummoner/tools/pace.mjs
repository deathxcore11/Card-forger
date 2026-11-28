// Pace probe: one stage of the real run setup (open terrain, the block roster, a fresh save) played by the bot, sampled each minute.
// It answers the run-feel questions quickly: how often a level-up comes, how big the horde is, how fast kills and power grow.
// usage: node tools/pace.mjs [seeds] [--min N] [--difficulty easy|medium|hard] [--god]
import { Game } from '../src/sim/game.js';
import { newBot, botRecord } from './bot.mjs';
import { simMeta, defaultMeta } from '../src/core/meta.js';
import { enemyCount } from '../src/sim/enemies.js';
const argv = process.argv.slice(2), val = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const N = Number(argv.find(a => /^\d+$/.test(a)) || 1), MIN = Number(val('--min', 8)), DIF = val('--difficulty', 'easy'), GOD = argv.includes('--god');
const out = [];
for (let s = 0; s < N; s++) {
  const w0 = Date.now(), g = new Game(11 + s, { mode: 'run', duelist: 'kael', difficulty: DIF, world: 'regions', terrain: 'open', roster: true, card: true, flow: 'v2', meta: simMeta(defaultMeta()) }); g.god = GOD;
  const bot = newBot({ focus: true }), rows = []; let m = 0, lastK = 0, lastL = 1, peak = 0, dmg0 = 0;
  for (let i = 0; i < MIN * 3600 && !g.over; i++) {
    g.tick(botRecord(g, bot)); const alive = enemyCount(g.en); if (alive > peak) peak = alive;
    if (g.sc >= (m + 1) * 60) { m++; rows.push({ min: m, level: g.level, ups: g.level - lastL, kills: g.kills, kpm: g.kills - lastK, alive, peak, hp: Math.round(g.p.hp), coins: g.coins | 0, summons: g.field.monsters.filter(Boolean).map(x => x.id + ' L' + x.level).join(', ') }); lastK = g.kills; lastL = g.level; peak = 0; }
  }
  out.push({ seed: 11 + s, over: g.over, killedBy: g.killedBy || null, wallSec: +((Date.now() - w0) / 1000).toFixed(1), rows });
}
for (const o of out) { console.log('seed', o.seed, 'over', o.over, o.killedBy || '', 'wall', o.wallSec + 's'); for (const r of o.rows) console.log(' ' + String(r.min).padStart(2) + ' min  lv ' + String(r.level).padStart(2) + ' (+' + r.ups + ')  kills ' + String(r.kills).padStart(4) + ' (+' + String(r.kpm).padStart(3) + ')  alive ' + String(r.alive).padStart(3) + ' peak ' + String(r.peak).padStart(3) + '  hp ' + String(r.hp).padStart(3) + '  coins ' + r.coins + '  ' + r.summons); }
