// The unlock ladder of the big desert: every item, boon and pickup a fresh save does not start with is its own quest, made here from the catalog so none is forgotten and the pace is one curve.
// A new player gets something on almost every run for the first ten runs (the first goals are 1 run, 2 runs, 3 runs, 60 kills, 8 vases ...) and the full game takes about 40 to 60 hours (the last goals are 100+ runs and
// tens of thousands of kills). Ten measures are dealt round-robin over the boons and pickups; every item has its own teaching task (ITEM_TASKS below, UNLOCK-19).
import { ITEMS, BLESSINGS, liveItem } from './items.js';
import { STARTER } from './starter.js';
import { POWERUPS } from './powerups.js';
import { BOARDS } from './boards.js';
import { TEACH } from './teach.js';

const METRICS = [
  { stat: 'total.runs',        a: 1,  end: 200,     text: g => 'Finish ' + g + ' run' + (g > 1 ? 's' : '') + '.', name: 'Another Run' },
  { stat: 'total.kills',       a: 60, end: 150000,  text: g => 'Defeat ' + g + ' enemies in total.', name: 'Sand Cleaner' },
  { stat: 'total.vases',       a: 8,  end: 4000,    text: g => 'Break ' + g + ' vases in total.', name: 'Clay Breaker' },
  { stat: 'total.chests',      a: 3,  end: 1500,    text: g => 'Open ' + g + ' chests in total.', name: 'Chest Opener' },
  { stat: 'found.items',       a: 3,  end: 100,     text: g => 'Find ' + g + ' different items.', name: 'Collector' },
  { stat: 'total.minutes',     a: 8,  end: 3000,    text: g => 'Survive ' + g + ' minutes in total.', name: 'Long Walk' },
  { stat: 'total.doorsFound',  a: 1,  end: 150,     text: g => 'Find and wake ' + g + ' door' + (g > 1 ? 's' : '') + '.', name: 'Door Finder' },
  { stat: 'total.deaths',      a: 2,  end: 120,     text: g => 'Fall ' + g + ' times (every fall teaches).', name: 'Learned the Hard Way' },
  { stat: 'total.pickups',     a: 4,  end: 3000,    text: g => 'Take ' + g + ' pickups in total.', name: 'Magpie' },
  { stat: 'total.boons',       a: 1,  end: 1500,    text: g => 'Take ' + g + ' boons from shrines.', name: 'Shrine Walker' }
];
// the ride quests (card riding plan section 7): ride boons, land items and boards are earned by riding
const RIDE_METRICS = [
  { stat: 'total.slams',    a: 10,  end: 25000, text: g => 'Bank ' + g + ' landing slams in total.', name: 'Slam Down' },
  { stat: 'best.combo',     a: 800, end: 60000, text: g => 'Bank a combo worth ' + g + ' in one go.', name: 'Combo' },
  { stat: 'total.grindSec', a: 10,  end: 8000,  text: g => 'Grind ' + g + ' seconds in total.', name: 'Rail Time' },
  { stat: 'total.sealSets', a: 1,   end: 300,   text: g => 'Light ' + g + ' seal set' + (g > 1 ? 's' : '') + '.', name: 'Seal Lighter' },
  { stat: 'total.loops',    a: 1,   end: 400,   text: g => 'Ride ' + g + ' full pipe loop' + (g > 1 ? 's' : '') + '.', name: 'Looper' }
];
const isRideItem = id => !!(ITEMS[id] && ITEMS[id].mods && (ITEMS[id].mods.duneAir || ITEMS[id].mods.canyonVert || ITEMS[id].mods.ruinGrind));
const LEGEND = [
  ['best.stagesCleared', 3, 'Beyond the Desert II', 'Clear all three stages in one run.'], ['best.hardStages', 1, 'Hard Door', 'Clear a stage on Hard.'], ['best.mediumFull', 1, 'Middle Road', 'Clear both acts on Medium.'],
  ['best.level', 40, 'Overflowing', 'Reach level 40 in one run.'], ['best.timeSurvived', 2000, 'The Long Dark', 'Survive 33 minutes in one run.'], ['total.doorsFound', 50, 'Doorkeeper', 'Find and wake 50 doors.'],
  ['total.bossKills', 25, 'Giant Slayer', 'Defeat 25 bosses.'], ['total.godFusions', 1, 'Beyond Fusion II', 'Make a God Fusion.'], ['best.hardStages', 3, 'Hard Road', 'Clear all three stages on Hard.'], ['mastery.any', 5, 'Master Duelist', 'Reach mastery rank 5 with any duelist.']
];
const FAM_ORDER = ['v2', 'card', 'monster', 'spell', 'trap', 'move', 'defence', 'economy', 'explore', 'risk'];
// the locked items in unlock order: commons first, then rares, epics, legendaries. Only the items in the game (liveItem): the older items left on 5 Dec (ITEM-06)
function ordered(rarity, skip) {
  const by = {}; for (const id of Object.keys(ITEMS)) if (ITEMS[id].rarity === rarity && liveItem(id) && !isRideItem(id) && !STARTER.items.includes(id) && !skip.has(id)) (by[ITEMS[id].fam] || (by[ITEMS[id].fam] = [])).push(id);
  const out = []; for (let k = 0; ; k++) { let any = false; for (const f of FAM_ORDER) if (by[f] && by[f][k]) { out.push(by[f][k]); any = true; } if (!any) break; }
  return out;
}
// the first five goals of a measure are a, 2a, 3a, 4a, 5a (so the first runs each unlock something); after that they climb by a steady ratio to m.end, about 40 to 60 hours of play in
const ipow = (r, k) => { let v = 1; for (let i = 0; i < k; i++) v *= r; return v; };       // integer powers by multiplication (no Math.pow in data)
const ratioFor = (x, m) => { let lo = 1, hi = x; for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (ipow(mid, m) < x) lo = mid; else hi = mid; } return (lo + hi) / 2; };       // the m-th root of x by bisection
const goalsOf = (m, n) => { const out = [], r = ratioFor(m.end / (m.a * 5), Math.max(1, n - 5)); for (let k = 0; k < n; k++) { let v = k < 5 ? m.a * (k + 1) : m.a * 5 * ipow(r, k - 4); v = Math.round(v); if (v <= (out[k - 1] || 0)) v = (out[k - 1] || 0) + 1; out.push(v); } return out; };
// ---- the item unlock tasks (UNLOCK-19, DECIDED by Randall's tap 12 Dec 2:01 PM ET "Yes, use the full list"; Library duel-summoner/bible/design/item-tasks-1212/item-unlock-tasks-1212.md).
// Every locked item's task makes the player do the thing the item rewards, before owning it, so the unlock is the lesson. A task never names its own item (a locked tile is "? ? ?").
// [item id, stat, goal, text]. In the text {n} is the goal, {nw} the goal as a word, {t} the goal in seconds as time, {s} a plural s; {open} {lone} {few} {early} read src/data/teach.js.
// The goals were set 12 Dec from headless bot saves (tools/unlockpace.mjs, tools/unlockpace-report.mjs) into the windows: Commons in the first ten runs (four saves of the weak bot,
// spread over runs 1-10), Rares about 3-20 h, Epics 20-40 h, Legendaries 30-60 h (four saves of the average bot, about 60 h each). Bot-played: riding counts (tricks, bails, air, top speed, manuals, grinds, combos, Flow) still need a human ride. A flag or a number the item
// itself names is not moved, and a goal the bot never reached keeps its first guess (Growth Ring, Grudge Knot, Sealed Hourglass, Eclipse Crown, Ledger of Lines, Living Grimoire, Fourth Socket).
export const ITEM_TASKS = [
  ["trainers-treat", "total.elitesKilled", 3, "Defeat {n} Elite{s}."],
  ["landing-pad", "total.tricks", 890, "Land {n} tricks in total."],
  ["lucky-tooth", "total.tribute", 2000, "Pick up {n} Tribute in total."],
  ["tier-ribbon", "total.tierUps", 22, "Raise a summon to a new tier {n} time{s}."],
  ["opening-bell", "total.openKills", 36, "Defeat {n} enemies in a stage's first {open} seconds, in total."],
  ["bounty-tag", "total.markKills", 2300, "Defeat {n} marked enemies in total."],
  ["shell-fragment", "total.hitsTaken", 460, "Take {n} hits in total."],
  ["stray-card", "total.marked", 2500, "Mark {n} enemies in total."],
  ["soft-wheels", "total.tfBails", 250, "Bail {n} time{s}."],
  ["catch-breath", "best.tfFlow", 3, "Reach Flow x{n}."],
  ["seal-chalk", "total.boons", 1, "Take {n} boon{s} from shrines."],
  ["masons-trowel", "total.groundKills", 4300, "Defeat {n} enemies with ground effects."],
  ["long-lever", "total.pushes", 10000, "Push {n} enemies."],
  ["echo-bell", "total.markKills", 51000, "Defeat {n} marked enemies in total."],
  ["runners-resolve", "best.topSpeedSec", 89, "Ride at top speed for {t} in one run."],
  ["lone-wolf", "total.loneSec", 8100, "Ride {t} in total with no enemy within {lone} metres."],
  ["conductor-rod", "total.tfChainKills", 2000, "Defeat {n} enemies with chain jumps."],
  ["trick-trophy", "best.comboTricks", 17, "Land a combo of {n} tricks."],
  ["marksmans-wax", "total.marked", 64000, "Mark {n} enemies in total."],
  ["growth-ring", "best.tfElement4", 1, "Field four summons of one element."],
  ["rail-echo", "total.grindSec", 790, "Grind for {t} in total."],
  ["prism-lens", "total.beamKills", 24000, "Defeat {n} enemies with beams."],
  ["reaction-flask", "total.reactions", 25000, "Set off {n} reactions in total."],
  ["card-sharps-sleeve", "best.level", 100, "Reach level {n} in one run."],
  ["trap-spring", "total.gustCaught", 130, "Catch {n} enemies in the gust you make when hurt. (Opens once you own the item that makes that gust.)"],
  ["manual-pose", "total.manualSec", 760, "Hold manuals for {t} in total."],
  ["rail-ward", "best.tfGrindSec", 100, "Grind for {t} in one run."],
  ["seal-wax", "total.boons", 4, "Take {n} boons from shrines."],
  ["spite-bell", "total.tfBails", 1800, "Bail {n} times."],
  ["ember-ward", "total.tfWardBlocks", 660, "Block {n} hits with Wards."],
  ["field-dressing", "total.tfMendHeal", 6100, "Heal {n} with Mend."],
  ["grudge-knot", "total.tfAnswerKills", 50, "Defeat {n} enemies with Answer summons."],
  ["anchor-chain", "total.tfRoots", 19000, "Root {n} enemies."],
  ["pit-seal", "total.holdCrowds", 170, "Gather 8 enemies round one Hold summon at once, {n} time{s}."],
  ["updraft-charm", "total.airSec", 9000, "Spend {t} in the air in total."],
  ["kite-string", "total.tfKillWind", 26000, "Defeat {n} enemies with Wind."],
  ["wheel-bearing", "total.topSpeedSec", 1500, "Ride at top speed for {t} in total."],
  ["spiked-ward", "total.wardsFull", 58, "Hold 3 Wards at once, {n} time{s}."],
  ["full-moon-seal", "total.cleanZones", 4, "Fill {n} boon zones without a bail."],
  ["twin-leash", "total.common10", 50, "Raise {n} common summon{s} to level 10."],
  ["molting-stone", "total.tier3", 160, "Raise {n} summons to tier three in total."],
  ["mentors-collar", "total.tier3Pairs", 150, "Have two tier three summons on the field at once, {n} time{s}."],
  ["lunge-spur", "total.meleeKills", 16000, "Defeat {n} enemies with melee summons."],
  ["appraisers-loupe", "total.revealKills", 51000, "Defeat {n} revealed enemies."],
  ["trap-layers-spool", "total.groundKills", 44000, "Defeat {n} enemies with ground effects."],
  ["rebound-coil", "total.pushes", 120000, "Push {n} enemies in total."],
  ["crown-of-cards", "total.fusions", 290, "Make {n} Fusions."],
  ["sandstorm-mantle", "total.topSpeedSec", 3700, "Ride at top speed for {t} in total."],
  ["glass-deck", "total.fewHitStages", 46, "Clear {n} stage{s} taking {few} hits or fewer."],
  ["sealed-hourglass", "best.overtimeSeconds", 60, "Survive {t} past the stage clock in one run."],
  ["slam-bell", "total.slams", 62000, "Bank {n} landing slams in total."],
  ["kindling-crown", "total.burnElites", 510, "Defeat {n} Elites while they burn."],
  ["crown-of-many", "best.level", 110, "Reach level {n} in one run."],
  ["mirror-card", "found.items", 95, "Find {n} different items."],
  ["storm-jar", "total.tfKillLightning", 25000, "Defeat {n} enemies with Lightning."],
  ["frost-mirror", "total.tfKillIce", 47000, "Defeat {n} enemies with Ice."],
  ["overgrowth-seed", "total.tfKillPoison", 77000, "Defeat {n} enemies with Poison."],
  ["tailwind-feather", "total.tfKillWind", 71000, "Defeat {n} enemies with Wind."],
  ["blood-purse", "total.chests", 1600, "Open {n} Chests."],
  ["scar-ledger", "total.tfBails", 9600, "Bail {n} times."],
  ["phoenix-board", "total.bigCombos", 100, "Bank {n} combo{s} worth 20,000 or more."],
  ["echo-chamber", "total.tfQuads", 16, "Make a Fusion of four summons {n} time{s}."],
  ["overture-reed", "total.tfStoppers", 10000, "Fire {n} show-stoppers."],
  ["rot-bloom", "best.poisonStack", 240, "Put {n} poison stacks on one enemy."],
  ["shatter-crits", "total.crits", 130000, "Land {n} crits."],
  ["chimera-key", "total.chimeras", 200, "Make {n} chimeras."],
  ["ouroboros-band", "total.lowClears", 11, "Clear {n} stage{s} below 20% health."],
  ["stonewake-idol", "total.tfKillEarth", 35000, "Defeat {n} enemies with Earth."],
  ["dawn-lens", "total.tfKillLight", 130000, "Defeat {n} enemies with Light."],
  ["gravediggers-spade", "total.tfKillDark", 200000, "Defeat {n} enemies with Dark."],
  ["riders-covenant", "total.flow5Holds", 19, "Hold Flow x5 for 60 seconds, {n} time{s}."],
  ["chorus-horn", "total.kills", 1800000, "Defeat {n} enemies in total."],
  ["graftwrights-needle", "total.tfQuads", 25, "Make a Fusion of four summons {n} times."],
  ["razor-deck", "total.crits", 190000, "Land {n} crits."],
  ["seventh-bell", "total.earlyFusions", 110, "Make {n} Fusion{s} in a stage's first {early} minutes."],
  ["spectrum-seal", "total.rainbowRuns", 6, "Use all eight elements in one run, {n} time{s}."],
  ["fifth-hand", "total.fiveFieldStages", 52, "Clear {n} stage{s} with five summons on the field. (Opens once you own an item that opens a fifth Summon slot.)"],
  ["eclipse-crown", "total.godFusions", 1, "Make a God Fusion."],
  ["chimera-heart", "total.fusions", 420, "Make {n} Fusions."],
  ["ledger-of-lines", "best.combo", 60000, "Bank a combo worth {n} in one go."],
  ["wildcard-crown", "total.legendMods", 5, "Give {n} summon{s} a Legendary modifier."],
  ["reapers-bargain", "best.postBossKills", 67000, "Defeat {n} enemies after a stage boss falls, in one run."],
  ["twin-forge", "best.level", 110, "Reach level {n} in one run."],
  ["second-spark", "total.tfStatusKills", 1000000, "Defeat {n} enemies that carry a status."],
  ["wisp-lantern", "best.kills", 69000, "Defeat {n} enemies in one run."],
  ["twin-sleeve", "total.tier3Quads", 2, "Have four tier three summons on the field at once, {n} time{s}."],
  ["living-grimoire", "best.tomeLevel", 20, "Raise a Sleeve to level {n}."],
  ["tribute-altar", "total.altarGifts", 5, "Give up {n} level 10 summon{s} at an Altar of Tribute."],
  ["gods-thumbprint", "total.mutations", 74, "Get {n} mutations when you fuse."],
  ["colossus-collar", "total.oneSummonStages", 5, "Clear {n} stage{s} where one summon deals half of the damage."],
  ["fourth-socket", "best.fullMods", 4, "Fill every modifier slot on {nw} summons at once."],
];
// the two tasks that open only once another item is yours (no locked name is shown)
export const ITEM_TASK_AFTER = { 'trap-spring': 'shell-fragment', 'fifth-hand': 'twin-leash' };
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const num = n => n.toLocaleString('en-US');
export function timeText(sec) { const m = Math.floor(sec / 60), s = sec % 60, part = (v, w) => v + ' ' + w + (v === 1 ? '' : 's'); return m && s ? part(m, 'minute') + ' ' + part(s, 'second') : m ? part(m, 'minute') : part(s, 'second'); }
export function taskText(t, goal) {
  return t.replace(/\{(\w+)\}/g, (all, k) => k === 'n' ? num(goal) : k === 'nw' ? (WORDS[goal] || num(goal)) : k === 't' ? timeText(goal) : k === 's' ? (goal === 1 ? '' : 's') : k === 'open' ? String(TEACH.openSec) : k === 'lone' ? String(TEACH.loneR) : k === 'few' ? String(TEACH.fewHits) : k === 'early' ? String(TEACH.earlySec / 60) : all);
}
const RAR_WORD = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' }, RAR_TAB = { common: 'Plain', rare: 'Bright', epic: 'Gilded', legendary: 'Mythic' };
// the quest for one item, from its row (its name is the rarity only, so the Tasks shelf never shows a locked item's name)
export function itemTask(id) {
  const row = ITEM_TASKS.find(r => r[0] === id); if (!row || !ITEMS[id]) return null; const r = ITEMS[id].rarity;
  return Object.assign({ id: 'unlock-item-' + id, tab: 'Items', name: 'Hidden ' + RAR_WORD[r] + ' item', text: taskText(row[3], row[2]), rarity: RAR_TAB[r], stat: row[1], goal: row[2], reward: { item: id } }, ITEM_TASK_AFTER[id] ? { after: ITEM_TASK_AFTER[id] } : {});
}
export function ladderQuests(skip) {
  skip = skip || new Set();
  const targets = [];
  for (const id of ordered('common', skip)) targets.push(['item', id, 'Plain']);
  for (const id of Object.keys(BLESSINGS)) if (BLESSINGS[id].big && !BLESSINGS[id].ride && !BLESSINGS[id].line && !STARTER.boons.includes(id)) targets.push(['boon', id, 'Plain']);
  for (const k of Object.keys(POWERUPS)) if (!STARTER.pickups.includes(+k)) targets.push(['pickup', +k, 'Bright']);
  for (const id of ordered('rare', skip)) if (!isRideItem(id)) targets.push(['item', id, 'Bright']);
  for (const id of ordered('epic', skip)) targets.push(['item', id, 'Gilded']);
  const per = METRICS.map((m, mi) => Math.ceil((targets.length - mi) / METRICS.length)), goals = METRICS.map((m, mi) => goalsOf(m, per[mi])), used = METRICS.map(() => 0), out = [];
  targets.forEach(([kind, id, rarity], i) => {
    const mi = i % METRICS.length, m = METRICS[mi], goal = goals[mi][used[mi]++];
    const label = kind === 'item' ? ITEMS[id].name : kind === 'boon' ? BLESSINGS[id].name : POWERUPS[id].name;
    const task = kind === 'item' ? itemTask(id) : null; if (task) { out.push(task); return; }       // an item: its teaching task (UNLOCK-19). The round-robin still deals over every target, so the boons' and pickups' goals stay as they were
    out.push({ id: 'unlock-' + kind + '-' + id, tab: kind === 'item' ? 'Items' : 'General', name: m.name + ': ' + label, text: m.text(goal), rarity, stat: m.stat, goal, reward: { [kind]: id } });
  });
  ordered('legendary', skip).forEach((id, i) => { const task = itemTask(id); if (task) { out.push(task); return; } const L = LEGEND[i % LEGEND.length]; out.push({ id: 'unlock-item-' + id, tab: 'Items', name: L[2] + ': ' + ITEMS[id].name, text: L[3], rarity: 'Mythic', stat: L[0], goal: L[1], reward: { item: id } }); });
  // the ride quests: ride boons, land items and boards, dealt round-robin over the five riding measures
  const rt = []; for (const id of Object.keys(BLESSINGS)) if (BLESSINGS[id].ride && !STARTER.boons.includes(id)) rt.push(['boon', id, 'Plain']); for (const id of Object.keys(ITEMS)) if (isRideItem(id) && !STARTER.items.includes(id)) rt.push(['item', id, 'Bright']); for (const id of Object.keys(BOARDS)) if (!BOARDS[id].start) rt.push(['board', id, 'Bright']);
  const rper = RIDE_METRICS.map((m, mi) => Math.ceil((rt.length - mi) / RIDE_METRICS.length)), rgoals = RIDE_METRICS.map((m, mi) => goalsOf(m, rper[mi])), rused = RIDE_METRICS.map(() => 0);
  rt.forEach(([kind, id, rarity], i) => { const mi = i % RIDE_METRICS.length, m = RIDE_METRICS[mi], goal = rgoals[mi][rused[mi]++], label = kind === 'item' ? ITEMS[id].name : kind === 'boon' ? BLESSINGS[id].name : BOARDS[id].name; out.push({ id: 'unlock-' + kind + '-' + id, tab: 'Riding', name: m.name + ': ' + label, text: m.text(goal), rarity, stat: m.stat, goal, reward: { [kind]: id } }); });
  return out;
}
