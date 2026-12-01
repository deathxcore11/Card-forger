// The 8-minute wave table (bible "Enemies and waves"), plus the boss clock and the Royal Gate.
export const RUN = {
  maxAlive: 300,
  // spawns per second; linear between rows. The last row (8:00) is the rate while the boss is up.
  rate: [[0, 0.3], [60, 0.4], [120, 0.9], [180, 1.4], [240, 2.0], [300, 3.0], [360, 4.5], [420, 6], [480, 3]],   // was 1, 2, 3, 4, 4, 6, 7, 9: eased 1:00 to 5:00 by about 25%
  bossRate: 3,
  surge: { count: [100, 120], hpMul: 0.5, waitSeconds: 25 },                  // the named surges (about 40% and 70% of the stage clock, and the gate wake): Husks closing in from a ring, at this share of their HP
  // from this second on, each spawn rolls these chances in order; whatever is left over is a Husk
  mix: [
    { from: 0,   chance: {} },
    { from: 15,  chance: { runner: 0.2 } },                                  // a second kind inside the first quarter minute, so the horde is never one shape (owner's playtest, 27 Nov)
    { from: 30,  chance: { scarab: 0.08, runner: 0.25 } },                   // flyers from 0:30 so roofs are not safe
    { from: 75,  chance: { scarab: 0.08, runner: 0.25, seer: 0.06 } },
    { from: 150, chance: { scarab: 0.1, runner: 0.24, seer: 0.06, bloat: 0.06 } },
    { from: 300, chance: { scarab: 0.12, runner: 0.22, seer: 0.06, bloat: 0.08 } }
  ],
  caps: { seer: 4, bloat: 6, golem: 3 },
  // the desert's codex enemies (data/enemies.js DESERT_KINDS): the Bible names them but places none in the waves, so on the desert map each spawn first
  // rolls this table by wave time (chosen by the builder, 1 Dec: early the simple ones, later the shooters, controllers and supports); a miss falls to the mix above
  desertMix: [
    { from: 40,  chance: { spearHusk: 0.05, coinThief: 0.02 } },
    { from: 90,  chance: { spearHusk: 0.05, coinThief: 0.02, bowman: 0.03, slingHusk: 0.03, urnSplitter: 0.03 } },
    { from: 150, chance: { spearHusk: 0.05, coinThief: 0.02, bowman: 0.03, slingHusk: 0.03, urnSplitter: 0.03, bombBeetle: 0.03, shieldHusk: 0.03, burrower: 0.02, netThrower: 0.02, abyssHand: 0.02 } },
    { from: 220, chance: { spearHusk: 0.05, coinThief: 0.02, bowman: 0.03, slingHusk: 0.03, urnSplitter: 0.03, bombBeetle: 0.03, shieldHusk: 0.03, burrower: 0.02, netThrower: 0.02, abyssHand: 0.02, stoneBeast: 0.02, censer: 0.02, totem: 0.015, mirrorShard: 0.02, ballista: 0.01 } }
  ],
  desertCaps: { bowman: 3, slingHusk: 3, netThrower: 2, ballista: 1, stoneBeast: 2, censer: 2, totem: 2, abyssHand: 3, burrower: 3, mirrorShard: 3, shieldHusk: 4 },                                      // most of each kind alive at once
  golem: { from: 180, every: 20 },                                           // one Ram Golem every 20 s from 3:00
  elites: { warden: 240, idols: 360 },
  ring: { from: 420, every: 30, count: 40, radius: 24 },                     // the Last Audience: 40 Husks in a ring
  bossAt: 480,
  // Overtime: from 8:00 the run does not end. Hunters spawn and grow stronger every 30 s with no cap, so every run ends eventually.
  overtime: { from: 480, stepSeconds: 30, baseRate: 2, rateStep: 0.35, hpGrowth: 1.22, dmgGrowth: 1.10, speedGrowth: 1.02, speedCap: 1.6 },
  enemyDamagePerMinute: 0.06, enemyDamageFrom: 180,                          // enemy damage rises 6% a minute, starting at 3:00 (was 0:00)
  gate: { x: 0, z: -57, radius: 5.5, earliest: 360, earlyStarChips: 50 },   // Royal Gate: early entry from 6:00
  bossSpawn: { x: 0, z: -12 },
  starChips: { perKills: 10, perElite: 20, boss: 100 },
  // drops
  coinChance: 0.40, coinEarly: { until: 150, mult: 3.5 }, heartChance: 1 / 50, heartHeal: 15
};







