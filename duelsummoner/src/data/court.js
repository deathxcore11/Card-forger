// The Court Beyond the Seal and the two starters (Bible DUEL-33, DUEL-36, DUEL-37, DUEL-42): Wend and Senna ride from the first minute; a god is played once it is beaten and its use is bought.
// Registers the duelists, Dawn Wren (Senna's main), the 20 Court God summons and the 34 secret summons as playable cards. The names, elements, jobs and texts are the Library's;
// the attack NUMBERS are the job's own template (the same one the roster's basics get), not tuned: the Bible's numbers for these are still open.
import { KIT_TEXT } from './starterkit.js';
import { MONSTERS, DUELISTS } from './cards.js';
import { ANSWERS } from './answers.js';
import { COURT_GODS, COURT_STARTERS, COURT_SKINS, COURT_SUMMONS, SECRET_SUMMONS } from './court.gen.js';
import { CAST } from './duelists.gen.js';
import { baseRole } from './roles.js';
export { COURT_GODS, COURT_STARTERS, COURT_SKINS, COURT_SUMMONS, SECRET_SUMMONS };

export const GOD_NAMES = { doorwright: 'The Doorwright', lookingsky: 'The Looking Sky', tallyman: 'The Tallyman', choir: 'The Choir Below', kinginyellow: 'The King in Yellow' };
export const GOD_PRICE = 15000;       // gold, to play a beaten god (ECON-08 and ECON-16, chapter 18; the kit's Court rows take this number)

// one delivery per summon: a word in its text, else its job's usual
const BASE = { bolt: { dmg: 2.4, cd: 0.8, range: 20, pierce: 1, speed: 30 }, lob: { dmg: 3, cd: 1.4, range: 22, splash: 3, flight: 0.7 }, mark: { dmg: 1, cd: 1, range: 24, marks: 3 },
  pulse: { dmg: 2, cd: 1.3, radius: 6 }, plant: { dmg: 2, cd: 1.2, range: 10, radius: 5 }, dash: { dmg: 3.5, cd: 1.4, range: 12 }, beam: { dmg: 1.5, cd: 0.55, range: 17 }, seeker: { dmg: 2.6, cd: 0.6, range: 24, speed: 22 } };
const JOB_D = { Melee: 'dash', Ranged: 'bolt', Area: 'lob', Trick: 'mark', Support: 'pulse', Guard: 'plant' };
const WORDS = [[/\bmarks?\b|names one|marked/i, 'mark'], [/lob|throws|drops|breath|kicks|spits/i, 'lob'], [/dive|burrow|dash|rides the slipstream|charges/i, 'dash'], [/web|line|ties|reels|drags|writes|jet/i, 'beam'],
  [/ring|nova|song|croak|pulse|floor of light|rings its/i, 'pulse'], [/wall|dome|stands|kneels|plants|mushroom|stakes/i, 'plant']];
export function deliveryOf(job, text) { for (const [re, d] of WORDS) if (re.test(text || '')) return d; return JOB_D[job] || 'bolt'; }
const ANSWER = { Melee: { on: 'land', cd: 1.2, gen: 'burst', text: 'A clean landing: it strikes where you land.' }, Area: { on: 'air', cd: 2, gen: 'storm', text: 'Big air: a wide burst of its element where you land.' },
  Ranged: { on: 'flip', cd: 0.8, gen: 'haste', text: 'Each flip: it attacks again at once.' }, Trick: { on: 'spin', cd: 1.2, gen: 'mark', text: 'A landed spin of 360 or more marks the 3 nearest enemies.' },
  Guard: { on: 'grab', cd: 2, gen: 'mend', text: 'Each grab mends you a little.' }, Support: { on: 'manual', cd: 0.9, gen: 'drill', text: 'Each second of a manual: your monsters strike again sooner.' } };
const SCALE = [0.7, 0.85, 1], FROM = [1, 5, 8], TYPE = { Melee: 'Beast', Ranged: 'Winged Beast', Area: 'Spirit', Trick: 'Spirit', Support: 'Spirit', Guard: 'Construct' };
const KIND = { bolt: 'line', beam: 'line', dash: 'line', lob: 'lob', plant: 'lob', pulse: 'lob', mark: 'mark', seeker: 'homing' };
export const COURT_ROWS = {};       // their attack rows, beside the roster's 320 (the fusion loader reads both)
function add(id, name, el, job, rarity, text, models, extra) {
  const d = deliveryOf(job, text), mul = rarity === 'court' ? 1.3 : 1.15, b = BASE[d], row = { d, ...b, dmg: +(b.dmg * mul).toFixed(2), el, riders: [], from: 'court', forms: models };
  COURT_ROWS[id] = row;
  const forms = FROM.map((lv, i) => ({ fromLevel: lv, modelId: models[Math.min(i, models.length - 1)], scale: SCALE[i], baked: true }));
  MONSTERS[id] = { name, type: TYPE[job] || 'Spirit', elements: [el], rarity: rarity === 'court' ? 'epic' : rarity, partner: null, roster: true, court: true, job, role: baseRole(id, job), roles: [baseRole(id, job)], forms,
    text: text.replace(/\.$/, '') + '.', attack: { kind: KIND[d], dmg: row.dmg, cd: row.cd, range: row.range || 20, speed: row.speed || 26, length: row.range || 20, pierce: row.pierce || 0, splash: row.splash || 3, flight: row.flight || 0.7, marks: row.marks || 3 }, fx: {}, fxText: {}, ...extra };
  ANSWERS[id] = [ANSWER[job] || ANSWER.Melee];
}
export const COURT_IDS = [], SECRET_IDS = [];
for (const s of SECRET_SUMMONS) { add(s.id, s.name, s.element, s.job, s.rarity, s.attack, [s.id + '1', s.id + '2', s.id + '3'], { house: s.house }); SECRET_IDS.push(s.id); }
for (const s of COURT_SUMMONS) { add(s.id, s.name, s.element, s.job, 'court', s.attack, [s.id], { god: s.god }); COURT_IDS.push(s.id); }

// the duelists: Wend's main is the basic Dust Lark (DUEL-27; the Library's second Dust Lark is only its look in his house), Senna's Dawn Wren, a god's its starting God summon
export const STARTER_SUMMON = { wend: 'dust-lark', senna: 'sx-senna-dawn-wren' };
for (const g of COURT_GODS) STARTER_SUMMON[g] = COURT_SUMMONS.find(s => s.god === g && s.starting).id;
DUELISTS.wend = { name: 'Wend, the Latecomer', start: STARTER_SUMMON.wend, second: null, court: 'starter', rideStyle: { name: KIT_TEXT.wend.card, text: KIT_TEXT.wend.trait }, passive: KIT_TEXT.wend.passive };       // kits: src/sim/kits.js (numbers and words: src/data/starterkit.js) (13 Dec)
DUELISTS.senna = { name: 'Senna, the Forerunner', start: STARTER_SUMMON.senna, second: null, court: 'starter', rideStyle: { name: KIT_TEXT.senna.card, text: KIT_TEXT.senna.trait }, passive: KIT_TEXT.senna.passive };
for (const g of COURT_GODS) DUELISTS[g] = { name: GOD_NAMES[g], start: STARTER_SUMMON[g], second: null, court: 'god', rideStyle: { name: 'The Court', text: 'A god of the Court Beyond the Seal.' } };

// what a god's beaten-ness opens (DUEL-37): its starting God summon on any win; the other three on Hard
export const godSummons = (god, hard) => COURT_SUMMONS.filter(s => s.god === god && (s.starting || hard)).map(s => s.id);
// the model a duelist rides, stands and is shown in, for every duelist of the cast (the 29 Nov redesign, d2-<id>): its base look, or the skin it wears
// (1..LOOK_SKINS, d2-<id>-<n>); a skin that does not exist falls back to the base look. The one path for a duelist's body: the run, the menus and the Wardrobe.
export const LOOK_SKINS = 10;
const LOOK = Object.fromEntries(CAST.map(d => [d.id, d.model]));
export const RIDER_IDS = CAST.map(d => d.id);
export const riderModel = (id, skin = 0) => { const m = LOOK[id]; if (!m) return null; return skin >= 1 && skin <= LOOK_SKINS && Number.isInteger(skin) ? m + '-' + skin : m; };
