/* Duel Summoner UI kit: every screen. Each screen is a function of the state S and writes sizes in q (see dsui.js).
   A screen has: kind ('menu' | 'world' | 'pause'), sky, stage(S,ui), edge(S,ui) for corner-anchored HUD, comp(S,ui) for the
   companion panel, parts for the bits that change with focus, hero(S) for the one live model, keys, acts and back.
   Data comes from DSUI.data (made from the Codex and the boards data by ui/build.py); nothing here is typed in twice. */
(function (root) {
'use strict';
const DSUI = root.DSUI, D = () => (DSUI.data && !DSUI.data._gold ? DSUI.goldWords(DSUI.data) : DSUI.data);
const EL = { fire: '#ff7a3c', lightning: '#ffe94a', ice: '#b8ecff', light: '#fff3c4', dark: '#8f7ad6', earth: '#c9a15a', poison: '#a6ff4d', wind: '#9ff2c8' };
const ELS = ['fire', 'lightning', 'ice', 'light', 'dark', 'earth', 'poison', 'wind'];
const RC = { c: 't-c', u: 't-u', r: 't-r foil', e: 't-e foil', l: 't-l foil', m: 't-m foil', C: 't-c', U: 't-u', R: 't-r foil', E: 't-e foil' };
/* an outfit's tier, from the duelist thread's D2_OUTFITS: three common, three uncommon, three rare, then the epic master skin */
const TIERCOL = { common: '#b9b2c8', uncommon: '#56d6c9', rare: '#ffd76b', epic: '#ff5fae' };
const RN = { c: 'Common', u: 'Uncommon', r: 'Rare', e: 'Epic', l: 'Legendary', m: 'Mythic', C: 'Common', U: 'Uncommon', R: 'Rare', E: 'Epic' };
const RCOL = { c: '#b9b2c8', u: '#56d6c9', r: '#ffd76b', e: '#ff5fae', l: '#fff3c4', m: '#fff3c4', C: '#b9b2c8', U: '#56d6c9', R: '#ffd76b', E: '#ff5fae' };
/* the two ladders (ITEM-07): an item is what it is, a summon's rarity is how that copy rolled */
const LAD_ITEM = ['c', 'r', 'e', 'l'], LAD_ROLL = ['c', 'u', 'r', 'e', 'm'];
const tcl = r => 't-' + String(r || 'c').toLowerCase();
DSUI.RN = RN; DSUI.RCOL = RCOL;
const restart = (n, cls) => { if (!n) return; n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); };
const hype = (ui, col) => { ui.el.style.setProperty('--hy', col); ui.el.classList.add('hype'); };
const DIFF = [['Easy', 'Morning', 'Bosses come to you. No duelist waits.'], ['Medium', 'Morning, evening', 'A duelist waits at their ring.'], ['Hard', 'Morning, evening, night', 'The secret duelist, the sky arena, then the Last Hand.']];
const TIMES = ['Morning', 'Evening', 'Night'], TCOL = ['#ffd27a', '#ff7a8a', '#6f8aff'];
const esc = DSUI.esc, J = o => esc(JSON.stringify(o)), keepW = s => esc(s).replace(/(\S+-\S+)/g, '<span class="nw">$1</span>');       /* keepW: a hyphenated word stays whole on its line ("half-buried" never breaks as "half- / buried") */
const all = S => S.save === 'all';
/* Gold is the one currency (his words, 29 Nov 9:21 PM ET; ECON-02). S.gold is the bank. S.runGold is what this run has picked up so far,
   and the tally banks all of it. Nothing is bought inside a run: a place pays for its goal.
   The Codex still says coins and Star Chips in places, so the data is worded as gold once, where it comes in. */
const GOLD = '◈';
const gw = t => String(t == null ? '' : t).replace(/Star Chips?/g, 'Tribute').replace(/\b[Cc]oins?\b/g, 'Tribute').replace(/\b(\d[\d,]*) gold\b/g, '$1 Tribute').replace(/\bGold\b(?! [A-Z])/g, 'Tribute');
DSUI.goldWords = d => { if (!d || d._gold) return d; const f = (L, keys) => (L || []).forEach(x => keys.forEach(k => { if (typeof x[k] === 'string') x[k] = gw(x[k]); }));
  (d.deck || []).forEach(x => { if (!x.model) x.model = 'db-' + String(x.n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });       /* an upgrade's model keeps the name it was made under (db-coin-gain for Gold gain) */
  f(d.deck, ['n', 't']); f(d.oaths, ['t', 'reward']); f(d.quests, ['t', 'reward']); f(d.items, ['t']); f(d.boons, ['t']); f(d.summons, ['t']); f(d.foes, ['t']); (d.duelists || []).forEach(x => f(x.boards, ['earn', 'look'])); d._gold = true; return d; };
/* quests that speak of Traps are from before CARD-08: the kit leaves them out until the Codex is redone */
const questList = () => D().quests.filter(q => !/\bTraps?\b/.test(q.n + ' ' + q.t + ' ' + (q.reward || '')));
const duelist = id => D().duelists.find(d => d.id === id) || D().duelists[0];
/* a duelist's mouth face for the time of day of the run: morning on Easy, evening on Medium, night on Hard (DUEL-24, MODE rules) */
const mouthOf = (S, id) => 'mouth-' + id + '-' + 'men'[Math.min(2, S.diff || 0)];
const mapIx = id => Math.max(0, D().maps.findIndex(m => m.id === id));
const summon = n => D().summons.find(s => s.n === n);
const formId = (s, lv) => s.ids[Math.min(s.ids.length - 1, lv >= 8 ? 2 : lv >= 5 ? 1 : 0)];
/* what a save owns. 'new' is a fresh save: Wend, the Open Desert on Easy, eight summons. 'all' is everything */
const own = {
  /* Wend and Senna are the two starters. A Court god is a silhouette until you have beaten it (the game sets S.unl['beat-<god>']), and it is played only once its use is bought in the Deck Box for gold (DUEL-36, ECON-16, both PROPOSED; CALL-40 is the owner's) */
  duelist: (S, d) => all(S) || d.group === 'start' || (d.group === 'god' && !!(S.unl || {})['god-' + d.id]),
  known: (S, d) => d.group === 'god' ? all(S) || !!(S.unl || {})['beat-' + d.id] : (all(S) || d.group !== 'secret'),
  suit: (S, d, i) => all(S) || i === 0, suitEarned: (S, d, i) => all(S) || i === 0, suitPrice: (S, d, i) => 0,
  board: (S, d, k) => all(S) || k === 0 || !!(S.bought || {})['board:' + d.id + ':' + k],
  map: (S, i) => all(S) || i === 0,
  chal: (S, i) => all(S),       /* Challenges open once the land and its boss are beaten on Hard (owner 11 Dec; the bridge reads the save) */
  diff: (S, i) => all(S) || i === 0,
  summon: (S, s) => all(S) || !!s.own,
  fusion: S => all(S), item: (S, i) => all(S) || i < 3, foe: (S, i) => all(S) || i < 2, spell: (S, i) => all(S) || i < 3, made: (S, f) => all(S),
  /* the Deck Box is open from the first second. A door or a tool is yours once it is bought there (UNLOCK-05) */
  has: (S, id) => !!(S.unl || {})[id], door: (S, id) => !!(S.unl || {})[id], tool: (S, id) => !!(S.unl || {})[id]
};
DSUI.own = own;
/* BEST-06: the quiet lines on a Bestiary page. line1 opens when you first meet the creature, line2 after ten summons of it, line3 at its level 10 or the first Fusion made with it.
   A line that has not opened is not shown at all, not greyed (BEST-05). The game sets S.summoned = {name: count} and S.maxed = {name: true}. The hint field is for writers and never comes here. */
const slug = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function loreHTML(S, name, found) { const L = D().lore, e = L && L.lines[slug(name)]; if (!e || !found) return '';
  const on = [true, all(S) || ((S.summoned || {})[name] || 0) >= 10, all(S) || !!(S.maxed || {})[name]], tag = ['First met', 'Ten summoned', 'Level 10'];
  const rows = [e.line1, e.line2, e.line3].map((t, i) => (on[i] && t ? `<div class="lore"><span class="cap">${tag[i]}</span>${esc(t)}</div>` : '')).join(''); return rows ? `<div class="loreb">${rows}</div>` : ''; }
/* What the Deck Box sells besides upgrades (his words, 29 Nov 9:21 and 9:34 PM ET; UNLOCK-05, ECON-02, ECON-07, all PROPOSED): it unlocks the features of the game.
   A row is {sh: shelf, id, n, t, cost, need: [ids]}. S.unl = {id: true} is what the save has bought; the game sets the same key.
   The prices in this one table are the Bible's chapter 18 (ECON-07, ECON-08); the game sets its own over them when it mounts the kit. Nothing else in the kit knows a price. */
const slugN = n => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');       /* a Deck Box row's or an Oath's name as its model id (db-max-lp, oa-glass) */
const SHELF = ['The menu', 'The hand', 'The roster', 'The world', 'Upgrades', 'Unlocks'];
const UNL = [
  { sh: 0, id: 'bestiary', n: 'Bestiary', t: 'Every summon, Fusion, item and enemy you have met.', cost: 50 },
  { sh: 0, id: 'quests', n: 'Quests', t: 'What to chase next, and what each achievement opens.', cost: 100 },
  { sh: 0, id: 'wardrobe', n: 'Wardrobe', t: 'Suits and boards for the duelists you have won.', cost: 250 },
  { sh: 0, id: 'records', n: 'Records', t: 'Your best ride on every map.', cost: 300 },
  { sh: 0, id: 'stakes', n: 'Stakes', t: 'The Stakes number and the Wager Shrines: more enemies, and more of everything they drop.', cost: 500 },
  { sh: 0, id: 'oaths', n: 'Oaths', t: 'Swear a hard rule before a run, for a bigger score.', cost: 800 },
  { sh: 1, id: 'mz2', n: 'Second Summon slot', t: 'Field a second summon.', cost: 50 },
  { sh: 1, id: 'mz3', n: 'Third Summon slot', t: 'Field a third summon.', cost: 150, need: ['mz2'] },
  { sh: 1, id: 'mz4', n: 'Fourth Summon slot', t: 'Field a fourth summon.', cost: 450, need: ['mz3'] },
  { sh: 1, id: 'fusion', n: 'Fusion', t: 'Two level 10 summons become one. The Fuse card joins the level-up deal.', cost: 300, need: ['mz2'] },
  { sh: 1, id: 'sz2', n: 'Second Sleeve slot', t: 'Wear a second Sleeve.', cost: 80 },
  { sh: 1, id: 'sz3', n: 'Third Sleeve slot', t: 'Wear a third Sleeve.', cost: 250, need: ['sz2'] },
  { sh: 1, id: 'sz4', n: 'Fourth Sleeve slot', t: 'Wear a fourth Sleeve.', cost: 750, need: ['sz3'] },
  { sh: 1, id: 'pass', n: 'Pass', t: 'Take nothing from a level-up and ride on.', cost: 100 },
  { sh: 1, id: 'redraw', n: 'Redraw', t: 'Deal a level-up again. Two a run.', cost: 200 },
  { sh: 1, id: 'exile', n: 'Exile', t: 'Deal a level-up again, and the cards you sent away stay away. One a run.', cost: 300 },
  { sh: 1, id: 'pool', n: 'Offer Pool Switch', t: 'Switch items and Sleeves off in the Collection, so your runs never offer them. Stays until you change it.', cost: 400 },
  { sh: 1, id: 'mustpick', n: 'Must Pick', t: 'Choose one item and one Sleeve your runs always bring. The item comes in your first Chest of its rarity; the Sleeve at your first level-up with room.', cost: 300, need: ['pool'], isNew: true },
  { sh: 1, id: 'three', n: 'The three-way', t: 'A Reactor fuses three summons at once.', cost: 1000, need: ['fusion', 'mz3'] },
  { sh: 1, id: 'pin', n: 'Pin a God', t: 'Mark one God as your plan, and keep its recipe in view.', cost: 1500, need: ['fusion'] },
  { sh: 1, id: 'four', n: 'The Full Hand', t: 'All four summons fuse into one.', cost: 3000, need: ['three', 'mz4'] },
  { sh: 1, id: 'pin2', n: 'A second pin', t: 'Plan two Gods at once.', cost: 4000, need: ['pin'] }]
  .concat([150, 250, 400, 600, 1000, 1500, 2500, 4000].map((cost, k) => ({ sh: 2, id: 'r' + (9 + k), n: 'Roster place ' + (9 + k), t: 'One more summon in the roster a run deals from.', cost, need: k ? ['r' + (8 + k)] : [], num: 9 + k })))
  .concat([
  { sh: 3, id: 'press', n: 'The Press', t: 'The lit camp copies one of your items when its goal is done.', cost: 600 },
  { sh: 3, id: 'natives', n: 'The map lends', t: 'Up to four natives of the map join your roster for the run.', cost: 800 },
  { sh: 3, id: 'echo', n: "The boss's echo", t: 'Fight a boss you have beaten again, at the Arena.', cost: 1000 },
  { sh: 3, id: 'ring', n: 'The Gilded Ring', t: 'Opens the Gilded Ring in the world.', cost: 1500 }])
  /* the Court (DUEL-36, ECON-16): a god is played once it is beaten AND its use is bought. beat-<god> is set by the game when the god falls (it is not for sale, sh -1); god-<id> is the shelf row. 15,000 is the use of a god (ECON-08) */
  .concat([['doorwright', 'The Doorwright'], ['lookingsky', 'The Looking Sky'], ['tallyman', 'The Tallyman'], ['choir', 'The Choir Below'], ['kinginyellow', 'The King in Yellow']].reduce((a, [id, n]) => a.concat([{ sh: -1, id: 'beat-' + id, n: n + ' beaten', t: '', cost: 0 }, { sh: 3, id: 'god-' + id, n: 'Ride ' + n.replace(/^The /, 'the '), t: 'A god of the Court. Beat it first. It starts a run with its own God summon.', cost: 15000, need: ['beat-' + id], god: id }]), []));
const unl = id => UNL.find(u => u.id === id);
const allUnl = () => UNL.reduce((o, x) => { o[x.id] = true; return o; }, {});
DSUI.unlocks = UNL; DSUI.shelves = SHELF;
/* what the save's unlocks come to in a run: its summon zones (1 to 4), Spell Zones (1 to 4) and roster places (8 to 16) */
const monsterZones = S => 1 + ['mz2', 'mz3', 'mz4'].filter(k => own.has(S, k)).length;
const spellZones = S => 1 + ['sz2', 'sz3', 'sz4'].filter(k => own.has(S, k)).length;
const rosterMax = S => 8 + UNL.filter(u => u.sh === 2 && own.has(S, u.id)).length;
DSUI.monsterZones = monsterZones; DSUI.spellZones = spellZones; DSUI.rosterMax = rosterMax;
/* the items of the main menu that a purchase adds, in the order they stand (the first three, Play, Deck Box and Options, are always there) */
const MENU = [['bestiary', 'Bestiary', 'bestiary'], ['quests', 'Quests', 'quests'], ['pool', 'Loadout', 'loadout'], ['wardrobe', 'Wardrobe', 'looks'], ['records', 'Records', 'records'], ['stakes', 'Stakes', 'stakes'], ['oaths', 'Oaths', 'map']];
/* B goes back to where you came from; a screen opened cold goes to its home */
const backOr = home => ui => { const to = ui.stack.pop() || home; ui.emit('sfx', { name: 'back' }); ui.show(to, { push: false }); };
const isEarned = (S, d, k) => (S.earned || []).some(e => e.d === d.id && e.k === k);
const suitOf = (S, d) => d.suits[Math.min(d.suits.length - 1, (S.suit && S.suit[d.id]) || 0)];
const boardOf = (S, d) => d.boards[(S.board && S.board[d.id]) || 0];
const mainOf = d => (D().mains || {})[d.id] || summon(d.main.n) || D().summons[0];
/* Senna's Dawn Wren and each god's starting God summon come from data.mains. A duelist with none shows no main block instead of somebody else's */
const hasMain = d => !!((D().mains || {})[d.id] || summon(d.main.n));
function loadOf(S) { const d = duelist(S.duelist), m = mainOf(d); let L = (S.load || []).filter(n => n !== m.n && summon(n)); if (!L.length && !S.loadSet) L = D().summons.filter(s => s.own && s.n !== m.n).slice(0, 7).map(s => s.n); return [m.n].concat(L).slice(0, rosterMax(S)); }
/* ---------- the four summon zones and the four Spell Zones of a run (SCR-17, SCR-19).
   S.hand is four places: {n, lv 1..10, r, main, fus, id, el}, or null for an open zone. Zone I holds the main creature from the first second (LOAD-06).
   S.spells is four places too: {id, lv 1..99, tot}, or null. A Spell is one stat for all four summons and is always on. There are no Traps (CARD-08).
   The pool on the Loadout is 8 to 14 summons (LOAD-02); a run deals them into the four zones one level-up at a time. */
const ZN = ['I', 'II', 'III', 'IV'], ZX = i => 3.4 + i * 13.6;
/* a zone the save has not bought yet holds nothing, whatever the state says */
const zones = S => [0, 1, 2, 3].map(i => (i < monsterZones(S) && S.hand && S.hand[i]) || null);
const openZone = S => zones(S).findIndex((h, i) => !h && i < monsterZones(S));
const spells = S => [0, 1, 2, 3].map(i => (i < spellZones(S) && S.spells && S.spells[i]) || null);
/* the Spells: the one stat, the size of a common step, and its unit.
   The roll on a level card multiplies that step (CARD-08). A new save has three Spell Zones and the fourth is unlocked */
const SPELL = { 'cd-tome-might': ['Damage', 7, '%', 0], 'cd-tome-tempo': ['Attack speed', 5, '%', 0], 'cd-tome-reach': ['Range', 6, '%', 0], 'cd-tome-width': ['Size', 8, '%', 0], 'cd-tome-growth': ['Damage per level', 4, '%', 0], 'cd-tome-edge': ['Crit chance', 3, '%', 0], 'cd-tome-ruin': ['Crit damage', 12, '%', 0], 'cd-tome-linger': ['Status time', 8, '%', 0], 'cd-tome-brand': ['Mark damage', 6, '%', 0], 'cd-tome-heart': ['Life Points', 12, '', 0], 'cd-tome-pull': ['Pickup range', 15, '%', 0], 'cd-tome-luck': ['Luck', 3, '%', 0], 'cd-tome-affinity': ['Kinship', 5, '%', 1], 'cd-tome-chain': ['Chain jumps', 0.33, ' jumps', 1], 'cd-tome-spread': ['Status spread', 8, '%', 1], 'cd-tome-echo': ['Echo layers', 3, '%', 1], 'cd-tome-bulwark': ['Ward', 8, '%', 1], 'cd-tome-mend': ['Mend', 6, '%', 1], 'cd-tome-grudge': ['Answer', 8, '%', 1], 'cd-tome-hold': ['Root time', 6, '%', 1], 'cd-tome-overture': ['Show-stopper charge', 5, '%', 1], 'cd-tome-flow': ['Flow hold', 0.3, ' s', 1], 'cd-tome-balance': ['Balance', 5, '%', 1], 'cd-tome-steady': ['Combo kept', 4, '%', 1], 'cd-tome-toll': ['Toll damage', 10, '%', 1], 'cd-tome-gamble': ['Damage', 7, '%', 1], 'cd-tome-dread': ['Enemies, XP, Tribute', 5, '%', 1] };   /* the 27 tomes of the 5 Dec plan (the game fills this from src/data/tomes.js); the fourth number 1 is a tome opened by its feat */
const RMULT = { c: 1, u: 1.2, r: 1.4, e: 1.6, m: 2 };       /* the tome step by rarity (src/data/tomes.js TOME_MUL, decided 29 Nov) */
const spellPool = S => D().spells.filter(c => SPELL[c.id] && (!S || all(S) || !SPELL[c.id][3]));
const spellStat = id => (SPELL[id] || ['Power', 5, '%'])[0], spellStep = (id, r) => Math.round((SPELL[id] || ['', 5])[1] * (RMULT[r] || 1) * 10) / 10;
const spellAmt = (id, v) => '+' + (Math.round(v * 10) / 10) + (SPELL[id] || ['', 0, '%'])[2];
const spellTot = t => (t.tot != null ? t.tot : spellStep(t.id, 'c') * t.lv);
const formOf = lv => (lv >= 8 ? 3 : lv >= 5 ? 2 : 1);
const hArt = h => h.id || (summon(h.n) ? formId(summon(h.n), h.lv) : '');
const hEl = h => h.el || (summon(h.n) || {}).el || 'dark';
const spellOf = id => D().spells.find(c => c.id === id) || D().spells[0];
const fid = f => f.id || 'fuse:' + (f.pa || []).join('+');
const fusePair = S => { if (!own.has(S, 'fusion')) return null; const z = zones(S), t = [0, 1, 2, 3].filter(i => z[i] && z[i].lv >= 10); return t.length >= 2 ? [t[0], t[1]] : null; };
/* the kit's stand-in for the game's Fusion table: the named Fusion of the two if the Codex has one, or else one that has a model */
function fusionFor(a, b) { const fs = D().fusions, hit = fs.find(f => a.n !== b.n && f.parents.includes(a.n) && f.parents.includes(b.n)); if (hit) return hit; const w = fs.filter(f => f.id); let h = 0; for (const c of a.n + b.n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return w[h % w.length]; }
function zoneHTML(S, ui, i, o) { o = o || {}; const h = zones(S)[i], pair = fusePair(S), rdy = !!pair && pair.includes(i);
  const mid = (monsterZones(S) - 1) / 2, pos = o.rel ? 'position:relative;flex:none' : `left:${ZX(i)}q;bottom:${4.2 - Math.abs(i - mid) * .5}q;rotate:${(i - mid) * 2.2}deg;--zi:${i}`;
  if (i >= monsterZones(S)) return `<div class="zone open lock" data-zone="${i}" style="${pos}"><div class="card zc back"><span class="zopen">Deck<br>Box</span></div><div class="zfoot"><span class="zn">${ZN[i]}</span><div class="zpips"></div></div></div>`;
  if (!h) return `<div class="zone open" data-zone="${i}" style="${pos}"><div class="card zc back"><span class="zopen">Open<br>zone</span></div><div class="zfoot"><span class="zn">${ZN[i]}</span><div class="zpips"></div></div><span class="zsay"></span></div>`;
  const lv = h.lv, tag = lv >= 10 ? 'MAX' : h.fus ? 'FUSION' : h.main ? 'MAIN' : ''; let pips = '';
  for (let k = 1; k <= 10; k++) pips += `<b class="${k <= lv ? 'on' : ''}${k === 5 || k === 8 ? ' ms' : ''}${k === 10 ? ' cap' : ''}" style="--k:${k}"></b>`;
  return `<div class="zone${lv >= 10 ? ' max' : ''}${h.fus ? ' fus' : ''}${rdy ? ' rdy' : ''}" data-zone="${i}" style="${pos};--elc:${EL[hEl(h)] || '#b26bff'}">
    <div class="card zc ${h.fus ? 't-f foil' : RC[h.r] || 't-c'}" data-hand="${i}">${ui.img(hArt(h))}<i class="zsh"></i><span class="el"></span>${tag ? `<span class="ztag">${tag}</span>` : ''}<span class="zlv">${lv}</span>${o.rel ? '' : `<div class="zcd"><b data-sx="sc${i}"></b></div>`}</div>
    <div class="zfoot"><span class="zn">${ZN[i]}</span><div class="zpips">${pips}</div></div><i class="zcrown"></i><span class="zsay"></span></div>`; }
function spellHTML(S, ui, i, o) { o = o || {}; const t = spells(S)[i];
  if (!t) return i >= spellZones(S) ? `<div class="tw open lock" data-spell="${i}"><div class="tz"><div class="rune"><span class="tzn">✕</span></div></div><span class="tt">locked</span></div>` : `<div class="tw open" data-spell="${i}"><div class="tz"><div class="rune"><span class="tzn">${ZN[i]}</span></div></div>${o.rel ? '' : '<span class="tt">open</span>'}<span class="zsay"></span></div>`;
  const c = spellOf(t.id);
  return `<div class="tw" data-spell="${i}"><div class="tz"><div class="rune">${ui.img(c.id)}</div></div><span class="tk">${t.mx ? 'MAX' : t.lv}</span><span class="tt">${spellAmt(t.id, spellTot(t))}</span><span class="zsay"></span></div>`; }
/* one line for a Spell in a list: its name, its one stat, its total so far and its level */
function spellRow(S, ui, i) { const t = spells(S)[i], z = `<span class="num gold" style="width:2.6q;font-size:1.7q;flex:none">${ZN[i]}</span>`; if (!t) return `<div class="brow mut">${z}<span>${i >= spellZones(S) ? 'Locked · the Deck Box opens it' : 'Open zone'}</span></div>`; const c = spellOf(t.id);
  return `<div class="brow">${z}${ui.img(c.id, '')}<span class="bn"><span>${esc(c.n)}</span><small>${esc(spellStat(t.id))} ${spellAmt(t.id, spellTot(t))} for every summon</small></span><span class="num gold">${t.mx ? 'MAX' : 'L' + t.lv}</span></div>`; }
DSUI.zones = zones; DSUI.spells = spells; DSUI.SPELL = SPELL; DSUI.spellPool = spellPool; DSUI.fusePair = fusePair; DSUI.fusionFor = fusionFor;
const skyNow = S => 'map:' + S.map + ':' + (S.act || 0);
const skyMenu = S => 'map:' + S.map + ':' + (S.diff || 0);

/* ---------- small builders */
const head = (cap, title, extra) => `<div class="abs" style="left:6q;top:5q" data-in><div class="cap">${cap}</div><div class="disp gold" style="font-size:6.4q">${title}${extra || ''}</div></div>`;
const foot = (ui, list, hasComp) => `<div class="prompts" style="left:6q;bottom:3.6q">${list.join('')}${hasComp ? `<span class="vw">${ui.P('VIEW', 'Details')}</span>` : ''}</div>`;
const purse = S => `<div class="abs num gold" style="right:6q;top:5.4q;font-size:2.8q" data-in>${GOLD} <span data-t="gold">${S.gold}</span></div>`;
function seal(style, cls) { let i = ''; for (let k = 0; k < 4; k++) i += `<i style="transform:rotate(${k * 72}deg)"></i>`; return `<div class="seal ${cls || ''}" style="${style}">${i}</div>`; }
function card(ui, id, style, o) { o = o || {}; const pips = o.form ? `<div class="pips">${[1, 2, 3].map(k => `<b class="${k <= o.form ? 'on' : ''}"></b>`).join('')}</div>` : '';
  return `<div class="card ${RC[o.r] || 'r-c'} ${o.cls || ''}" ${o.attrs || ''} style="${style};${o.el ? `--elc:${EL[o.el] || o.el};` : ''}">${id ? ui.img(id, '', o.lock ? 'lock' : '') : ''}${o.el ? '<span class="el"></span>' : ''}${o.lv ? `<span class="lv">${o.lv}</span>` : ''}${pips}${o.extra || ''}</div>`; }
const tl = (a, b, cls) => `<div class="tl"><span>${a}</span><span class="num ${cls || ''}">${b}</span></div>`;
const cb = (cap, body, cls) => `<section class="cb ${cls || ''}">${cap ? `<div class="cap" style="margin-bottom:1q">${cap}</div>` : ''}${body}</section>`;
const tabsRow = (ui, names, on, style) => `<div class="tabs" style="${style}" data-in><span data-tabk="LB">${ui.g('LB')}</span>${names.map((n, i) => `<span class="tab ${i === on ? 'on' : ''}">${n}</span>`).join('')}<span data-tabk="RB">${ui.g('RB')}</span></div>`;
function mapBlock(S) { const pins = [['#ff8a4c', 30, 34], ['#5ef2ff', 62, 28], ['#e9c46a', 72, 58], ['#ff5fae', 40, 18], ['#9ff2c8', 48, 62]];
  return `<section class="cb map"><div class="mmap"><div class="ring"></div><div class="grid"></div>${pins.map(([c, x, y]) => `<span class="pin" style="--lc:${c};left:${x}%;top:${y}%"></span>`).join('')}<span class="me" style="left:52%;top:50%"></span>
   <div class="cap abs" style="left:3q;top:2.4q">${D().maps[mapIx(S.map)].name} · ${TIMES[S.act || 0]}</div><div class="num abs cy" style="left:3q;bottom:2.4q;font-size:2q">◆ <span data-t="lead">${esc(S.lead)}</span></div></div></section>`; }
const moreZones = (n, what) => n >= 4 ? '' : `<div class="brow mut" data-more><span class="num gold" style="width:2.6q;font-size:1.7q;flex:none">+</span><span>${4 - n} more ${what}${4 - n > 1 ? 's' : ''} · bought in the Deck Box</span></div>`;       /* the game's own line (not the kit's): a save with fewer than four zones says where the rest come from */
function buildBlock(S, ui) { const z = zones(S);
  const mz = monsterZones(S), sz = spellZones(S);
  return cb('Summon zones · ' + z.filter(Boolean).length + ' of ' + mz, z.slice(0, mz).map((h, i) => { const n = `<span class="num gold" style="width:2.6q;font-size:1.7q;flex:none">${ZN[i]}</span>`; if (!h) return `<div class="brow mut">${n}<span>Open zone</span></div>`;
      return `<div class="brow">${n}${ui.img(hArt(h), '')}<span class="bn"><span>${esc(h.n)}${h.fus ? ' <span class="vi">· Fusion</span>' : h.main ? ' <span class="mut">· main</span>' : ''}</span><small>${RN[h.r || 'c']} roll · ${h.lv >= 10 ? 'ready to fuse' : h.lv >= 8 ? 'last form' : h.lv >= 5 ? 'second form' : 'first form'}</small></span><span class="num ${h.lv >= 10 ? 'gold' : ''}">L${h.lv}</span></div>`; }).join('') + moreZones(mz, 'Summon slot')) +
  cb('Sleeve slots · ' + spells(S).filter(Boolean).length + ' of ' + sz, Array.from({ length: sz }, (_, i) => spellRow(S, ui, i)).join('') + moreZones(sz, 'Sleeve slot')) +
  cb('Items ' + S.items.length + ' of 6', `<div style="display:flex;gap:1q;flex-wrap:wrap">${S.items.map(id => ui.img(id, 'width:6.4q;height:6.4q;background:#1b1229')).join('')}</div>`); }

/* ====================================================================== HOME */
/* ====================================================================== THE FRONT SCREENS (BUILD-SPEC front-screens-1202)
   Start screen, main menu, duelist select, land select and loadout lie over the live world: the last map at its last time of day, with the last duelist standing in it
   (src/main.js menuCamera; the bridge passes each screen's view). No painted sky, no halo. Their pieces are f- classes written in q units below. */
const XP = p => `calc(var(--ex,0px) + var(--q)*${(p * 1.7778).toFixed(2)})`;       /* a stop at p% of the stage's width, in a scrim that reaches the window edges */
const QS = s => s.replace(/(-?\d*\.?\d+)q\b/g, 'calc(var(--q)*$1)');
DSUI.css = (DSUI.css || '') + QS(`
.dsui.over.k-menu .veil{display:none}
.dsui .f-press.foc,.dsui .f-mi.foc,.dsui .f-tile.foc,.dsui .f-land.foc,.dsui .f-diff.foc,.dsui .f-card.foc,.dsui .f-etab.foc,.dsui .f-row.foc,.dsui .f-txt.foc{outline:none}
.f-scrim{position:absolute;inset:calc(var(--ey,0px)*-1) calc(var(--ex,0px)*-1);pointer-events:none}
.f-blur{position:absolute;inset:calc(var(--ey,0px)*-1) calc(var(--ex,0px)*-1);pointer-events:none;backdrop-filter:blur(1.1q) saturate(.8);background:rgba(11,7,20,.62)}
.f-logo{font:700 12.5q/.84 var(--f-disp);color:var(--gold);text-shadow:-.35q 0 0 rgba(94,242,255,.55),.35q 0 0 rgba(255,95,174,.55),0 .5q 2.4q rgba(0,0,0,.45)}
.f-rule{height:.18q;background:linear-gradient(90deg,var(--gold),rgba(233,196,106,0))}
.f-press{left:0;right:0;bottom:12q;text-align:center;font:600 2.2q/1 var(--f-num);letter-spacing:.5em;text-transform:uppercase;color:var(--fg);text-shadow:0 .2q 1q rgba(0,0,0,.7);opacity:.55;transition:opacity .12s;cursor:pointer;outline:none}
.f-press b{color:#7be08a;font-weight:600}
.dsui.b .f-press,.f-press.foc{opacity:1}
.f-menu{position:absolute;left:6q;top:44q;display:flex;flex-direction:column;gap:1.1q;width:52q}
.f-mi{position:relative;padding:.9q 0 .9q 4.2q;cursor:pointer;outline:none;color:rgba(243,234,216,.72);font:700 4.6q/1 var(--f-disp);text-shadow:0 .25q 1.2q rgba(0,0,0,.55);transition:color .18s,transform .25s cubic-bezier(.2,.8,.2,1)}
.f-mi small{display:block;height:0;overflow:hidden;opacity:0;font:600 1.45q/1.3 var(--f-num);letter-spacing:.24em;text-transform:uppercase;color:var(--fg2);transition:opacity .2s,height .25s}
.f-mi::before{content:"";position:absolute;left:.6q;top:2.1q;width:1.5q;height:1.5q;transform:rotate(45deg) scale(0);border:.3q solid var(--gold);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.f-mi::after{content:"";position:absolute;left:4.2q;bottom:0;height:.18q;width:0;background:linear-gradient(90deg,var(--gold),rgba(233,196,106,0));transition:width .35s cubic-bezier(.2,.8,.2,1)}
.f-mi.foc{color:var(--gold);transform:translateX(.8q)}
.f-mi.foc small{height:2.2q;opacity:1;margin-top:.6q}
.f-mi.foc::before{transform:rotate(45deg) scale(1);transition:box-shadow .12s}
.dsui.b .f-mi.foc::before{box-shadow:0 0 1.4q .2q rgba(233,196,106,.55)}
.f-mi.foc::after{width:38q}
.f-name{font:700 7.2q/.9 var(--f-disp);color:var(--gold);text-shadow:0 .3q 1.6q rgba(0,0,0,.5)}
.f-sub{font:700 3.2q/1 var(--f-disp);color:var(--fg);opacity:.9}
.f-info{font:400 2.05q/1.45 var(--f-body);color:var(--fg);text-shadow:0 .15q .8q rgba(0,0,0,.7)}
.f-chip{display:inline-flex;align-items:center;gap:.7q;font:600 1.4q/1 var(--f-num);letter-spacing:.2em;text-transform:uppercase}
.f-dia{width:1.1q;height:1.1q;transform:rotate(45deg);display:inline-block}
.f-silhouette{position:absolute;pointer-events:none}
.f-silhouette img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:brightness(0) drop-shadow(0 0 1.2q rgba(155,107,255,.7))}
.f-land{position:absolute;cursor:pointer;outline:none;overflow:hidden;background:rgba(14,8,26,.62);box-shadow:inset 0 0 0 .12q rgba(233,196,106,.18);transition:transform .2s cubic-bezier(.2,.8,.2,1),box-shadow .2s}
.f-land .face{position:absolute;inset:0}
.f-land .lt{position:absolute;left:1.2q;right:1q;bottom:1.2q}
.f-land .lt .cap{font-size:1.05q;letter-spacing:.14em;color:var(--fg2);white-space:nowrap}
.f-land .lt .disp{font-size:2.3q;margin-top:.5q;color:var(--fg);line-height:1}
.f-land.sealed .disp{color:var(--fg3)}
.f-land .seal{position:absolute;left:50%;top:36%;width:7q;height:7q;transform:translate(-50%,-50%) rotate(45deg);border:.25q solid rgba(233,196,106,.35);border-radius:0;animation:none;opacity:1}
.f-land .soon{font:500 1.3q/1.35 var(--f-body);color:var(--fg3);margin-top:.6q}
.f-land.foc{transform:translateY(-.8q);box-shadow:inset 0 0 0 .22q var(--gold),0 1q 3q rgba(0,0,0,.5)}
.f-diff{position:absolute;cursor:pointer;outline:none;padding:2q 2.4q;background:linear-gradient(180deg,rgba(14,8,26,.55),rgba(14,8,26,.78));box-shadow:inset 0 0 0 .12q rgba(233,196,106,.16)}
.f-diff.foc{box-shadow:inset 0 0 0 .22q var(--gold)}
.f-diff.off{opacity:.5}
.f-diff .pips{display:flex;gap:.7q;position:absolute;right:2.2q;top:2.3q}
.f-diff .pips b{width:1.7q;height:1.7q;border-radius:50%}
.f-etab{display:flex;align-items:center;gap:.7q;padding:.9q 1.2q;font:600 1.3q/1 var(--f-num);letter-spacing:.16em;text-transform:uppercase;color:var(--fg2);cursor:pointer;outline:none;box-shadow:inset 0 -.2q 0 transparent}
.f-etab.on{color:var(--fg);box-shadow:inset 0 -.25q 0 var(--gold)}
.f-etab.foc{color:var(--gold)}
.f-card{position:absolute;cursor:pointer;outline:none;border-radius:.6q;background:linear-gradient(180deg,#1d1230,#120a1f);box-shadow:inset 0 0 0 .14q var(--rc,rgba(233,196,106,.25));transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s}
.f-card img{position:absolute;left:7%;top:7%;width:86%;height:72%;object-fit:contain}
.f-card img.lock{filter:brightness(0) drop-shadow(0 0 .2q rgba(155,107,255,.5));opacity:.7}
.f-card .cn{position:absolute;left:.6q;right:.6q;bottom:.7q;font:600 1.02q/1.15 var(--f-num);letter-spacing:.04em;text-align:center;color:var(--fg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-card.unk .cn{color:var(--fg3)}
.f-card .in{position:absolute;right:-.5q;top:-.5q;width:2.6q;height:2.6q;transform:rotate(45deg);background:var(--gold);box-shadow:0 0 1q rgba(233,196,106,.6)}
.f-card .in.main{background:var(--violet);box-shadow:0 0 1q rgba(178,107,255,.7)}
.f-card.off{opacity:.55}
.f-card.foc{transform:translateY(-.5q) scale(1.04);box-shadow:inset 0 0 0 .24q var(--gold),0 .8q 2q rgba(0,0,0,.5);z-index:2}
.f-slot{position:absolute;border-radius:.5q;background:rgba(14,8,26,.5);box-shadow:inset 0 0 0 .12q rgba(233,196,106,.18);overflow:hidden}
.f-slot img{position:absolute;left:8%;top:8%;width:84%;height:84%;object-fit:contain}
.f-slot.shut{background:transparent;box-shadow:inset 0 0 0 .1q rgba(185,169,201,.12)}
.f-slot.main{box-shadow:inset 0 0 0 .2q var(--violet)}
.f-zone{position:absolute;width:9q;height:9q;transform:rotate(45deg);box-shadow:inset 0 0 0 .16q rgba(233,196,106,.3);background:rgba(14,8,26,.5)}
.f-zone.on{box-shadow:inset 0 0 0 .22q var(--violet),0 0 1.4q rgba(178,107,255,.4)}
.f-zone.shut{opacity:.35}
.f-zone span{position:absolute;inset:0;display:grid;place-items:center;transform:rotate(-45deg);font:600 1.6q/1 var(--f-num);color:var(--fg2)}
.f-zone img{position:absolute;left:10%;top:10%;width:80%;height:80%;transform:rotate(-45deg);object-fit:contain}
`);

const DBEAT = 84;
const dealt = (html, d) => html.replace(/^<div class="prompts" style="/, `<div class="prompts" data-deal style="--d:${d};`);       /* a screen's prompts dealt in with the rest (the front of the game) */
const mapName = S => D().maps[mapIx(S.map)].name.replace(/^The /, '');

DSUI.define('start', { name: 'Start screen', group: 'Home', kind: 'menu', over: true, look: 'b', front: 'title', bpm: DBEAT,
  warm: S => [mouthOf(S, S.duelist)],
  stage(S, ui) { return `<div class="ux"><div class="ux-shade"></div><div class="ux-in"><div class="ux-name" data-deal style="--d:0">Duel${DSUI.crest || ''}<br>Summoner</div><div class="ux-sub" data-deal style="--d:1">THE UNFINISHED DUEL</div>
    <div class="ux-tap" data-f data-first data-id="press" data-act="go:title"><span data-deal style="--d:3"><b>A</b><i class="u-p">Press A to start</i><i class="u-t" style="font-style:normal"><i class="ux-pointer-start">Tap</i><i class="ux-key-start">Click</i> to start</i></span></div></div></div>`; },
  acts: { go(ui, to) { ui.show(to); } },
  back(ui) { ui.emit('act', { screen: 'title', name: 'leave-ask' }); } });

DSUI.define('title', { name: 'Main menu', group: 'Home', kind: 'menu', over: true, look: 'b', front: 'menu', bpm: DBEAT,
  warm: S => [mouthOf(S, S.duelist)],
  stage(S, ui) { const can = deckCan(S);
    const items = [['Play', mapName(S) + ' · ' + DIFF[S.diff || 0][0], 'play', 'm-play'], ['Collection', '', 'go:bestiary', 'door-bestiary'],
      ['Deck Box', can ? can + ' to buy' : '', 'go:deckbox', 'm-deck'], ['Options', '', 'go:options', 'm-opt']];
    if (DSUI.screens.practice78) items.splice(1, 0, ['Practice', 'Open Desert', 'tryRide', 'm-practice']);
    return `<div class="ux"><div class="ux-shade"></div><div class="ux-in"><div class="ux-name">Duel${DSUI.crest || ''}<br>Summoner</div><div class="ux-sub">THE UNFINISHED DUEL</div>
    <div class="ux-gold" data-deal style="--d:0">${gxGold(S)}</div>
    <div class="ux-list">${items.map(([nm, sub, act, id], i) => `<div class="ux-pl${i === 0 ? ' pri' : ''}" data-f ${i === 0 ? 'data-first' : ''} data-id="${id}" data-act="${act}" data-deal style="--d:${i + 1}">${DSUI.menuIcon ? DSUI.menuIcon(id) : ''}<span>${nm}</span>${sub ? `<em>${esc(sub)}</em>` : ''}</div>`).join('')}</div></div></div>
    `; },
  acts: { tryRide(ui) { DSUI.practiceMenu('title'); }, play(ui) { ui.state.mTab = 0; ui.state.dDark = false; ui.show('duelist'); }, go(ui, to) { ui.show(to); },
    door(ui, id) { const S = ui.state, x = MENU.find(y => y[0] === id); if (!x || !own.has(S, id)) return; if (S.fresh) delete S.fresh[id]; ui.show(x[2]); } },
  back(ui) { ui.show('start', { push: false }); } });

/* Quests on the grid (owner 10 Dec 6:47 PM ET, page version 17 "grid4"): the same feats as the Deck Box's Tasks, closest to done first, on big plates (name, the game's
   words, a ten-block bar, DONE); the picked one on the right with its prize and the one button. The detail always shows, so there is no Details button */
const questClaim = (ui, r) => { if (!r) return; if (Math.max(0, Math.min(1, r.p || 0)) >= 1) return ui.toast({ color: '#e9c46a', cap: 'Done', title: r.n, text: 'Its reward was paid when you finished it.' });
  ui.emit('sfx', { name: 'no' }); ui.shake(1); };
DSUI.define('quests', { name: 'Quests', group: 'Home', kind: 'menu', sky: skyMenu, look: 'b', back: backOr('title'),
  ...gxHooks('qsel', ui => DSUI.screens.quests.acts.go(ui)),
  parts: { gxl(S) { const L = taskRows(S), sel = Math.max(0, Math.min(L.length - 1, S.qsel | 0)); S.qsel = sel;
      return gxPlateList(L.map(r => { const p = Math.max(0, Math.min(1, r.p || 0)); return { n: r.n, t: r.words, p, tag: p >= 1 ? 'Done' : '' }; }), 'qsel', sel, 'Every achievement is done.'); },
    gxd(S, ui) { const L = taskRows(S); return gxTaskDet(ui, L[Math.max(0, Math.min(L.length - 1, S.qsel | 0))], 'Quest'); } },
  acts: { tile(ui) { DSUI.screens.quests.gxTile(ui); }, go(ui) { questClaim(ui, taskRows(ui.state)[ui.state.qsel | 0]); } },
  stage(S, ui) { if (this.look === 'b') return gxPlates(ui, { head: '<div class="gx-title">Quests</div>', big: true, foot: ui.P('B', 'Back') }); const qs = questList().slice(0, 8);
    return `${head('What to chase next', 'Quests')}${purse(S)}
    <div class="abs" style="left:6q;right:6q;top:20q;display:grid;grid-template-columns:1fr 1fr;gap:1.4q 3q">${qs.map((q, i) => { const p = all(S) ? (i < 6 ? 1 : (.25 + (i * 37 % 60) / 100)) : (i === 0 ? 1 : (i * 23 % 40) / 100); const done = p >= 1;
      return `<div class="rq rel ${done ? 'pulse' : ''}" data-f ${i === 0 ? 'data-first' : ''} data-id="q${i}" data-set="${J({ qsel: i })}" data-act="claim:${i}" data-in style="padding:1.6q 2.4q"><div style="display:flex;justify-content:space-between;gap:2q"><span class="disp" style="font-size:2.9q">${esc(q.n)}</span><span class="num ${done ? 'gold' : 'mut'}" style="font-size:1.9q">${done ? 'CLAIM' : Math.round(p * 100) + '%'}</span></div>
       <div class="f2" style="font-size:1.9q;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(q.t)}</div><div class="bar xp" style="height:.8q;margin-top:.8q"><b style="width:${Math.min(100, p * 100)}%"></b></div></div>`; }).join('')}</div>
    ${foot(ui, [ui.P('A', 'Claim', ''), ui.P('B', 'Back')], true)}`; },
  comp(S) { if (this.look === 'b') return ''; const q = questList()[S.qsel || 0]; return cb('Quest', `<div class="disp gold" style="font-size:4.6q">${esc(q.n)}</div><p class="f2" style="font-size:2.3q">${esc(q.t)}</p>`) + cb('Pays', tl('Reward', esc(q.reward || 'gold')) + tl('Kind', esc(q.sub || 'General'))); } });

/* The Deck Box: everything is bought here, with gold, between runs. Six shelves (ECON-07, PROPOSED).
   The menu: a new item on the main menu. The hand: zones, Fusion and the verbs of a level-up. The roster: places 9 to 16. The world: what the maps can do.
   Upgrades: ranks you keep, with every gold piece back on a refund. Unlocks: the use of a thing a feat earned (UNLOCK-02); S.earned = [{d: duelist id, k: board number}] comes from the game. */
const SHELF_SAYS = ['Bought once. It is on the main menu for good.', 'Bought once. It works in every run after.', 'Bought once, in order. A bigger roster makes more Fusions possible.', 'Bought once. The maps can do it from your next run.', 'Five ranks each. A refund gives all the Tribute back, always.', 'An achievement earned it. Tribute puts it to use.'];
const UPNEED = { Redraws: 'redraw', Exiles: 'exile' };
const doorSub = (S, id) => (id === 'bestiary' ? (all(S) ? 320 : 8) + ' / 320' : id === 'quests' ? (all(S) ? 6 : 1) + ' ready' : id === 'pool' ? 'roster of ' + loadOf(S).length : id === 'wardrobe' ? esc(duelist(S.duelist).name) : id === 'records' ? (all(S) ? '8 maps' : '1 map') : id === 'stakes' ? 'best ×' + (all(S) ? '4.6' : '1.2') : ((S.oaths || []).length || 'none') + ' sworn');
/* the picture on a shelf tile: {img} is one of our pictures, {mark} is a numeral on a card back or a rune */
function unlArt(S, id) { const d = duelist(S.duelist), m = mainOf(d), u = unl(id) || {}, fs = D().fusions.filter(f => f.id), foes = D().foes, o2 = D().summons.filter(s => s.own && s.n !== m.n);
  if (/^god-/.test(id)) return { img: 'd2-' + id.slice(4) };
  if (/^mz/.test(id)) return { mark: ZN[+id[2] - 1], cls: 'zc' }; if (/^sz/.test(id)) return { mark: ZN[+id[2] - 1], cls: 'hex' }; if (u.num) return { mark: u.num, cls: 'zc' };
  const img = { bestiary: m.ids[m.ids.length - 1], quests: 'gem', wardrobe: suitOf(S, d).id, records: 'chestRich', stakes: (foes.find(f => f.boss) || foes[0]).id, oaths: 'oa-' + slugN(((D().oaths || [])[0] || { n: 'glass' }).n.split(' ')[0]), fusion: fs.length ? fs[0].id : 'it-chimera-key', pass: 'ui-pass', redraw: 'ui-redraw', exile: 'ui-exile',
    pool: (o2[0] || m).ids[0], three: 'it-chimera-key', pin: fs.length ? fs[fs.length - 1].id : 'gem', four: fs.length > 2 ? fs[2].id : 'gem', pin2: fs.length > 1 ? fs[fs.length - 2].id : 'gem', press: (D().items[2] || D().items[0]).id, natives: (D().summons.find(s => !s.own) || m).ids[0], echo: (foes.filter(f => f.boss)[1] || foes[0]).id, ring: 'coin' }[id];
  return { img: img || 'gem' }; }
function shelfRows(S, sh) {
  if (sh < 4) return UNL.filter(u => u.sh === sh && u.sh >= 0 && !(/^god-/.test(u.id) && !all(S) && !own.has(S, 'beat-' + u.id.slice(4)) && !own.has(S, u.id))).map(u => { const nd = (u.need || []).find(k => !own.has(S, k)); return { kind: sh === 0 || u.id === 'pool' ? 'door' : 'unl', id: u.id, n: u.n, t: u.t, cost: u.cost, has: own.has(S, u.id), need: nd || null, art: unlArt(S, u.id) }; });
  if (sh === 4) return D().deck.map((u, i) => { const r = (S.ranks || {})[i] || 0, nd = UPNEED[u.n]; return { kind: 'up', id: i, n: u.n, t: u.t, cost: r < 5 ? u.costs[r] : 0, has: r >= 5, rank: r, need: nd && !own.has(S, nd) ? nd : null, model: upModel(u) }; });
  return (S.earned || []).filter(e => !(S.bought || {})['board:' + e.d + ':' + e.k]).map(e => { const d = duelist(e.d), b = d.boards[e.k]; return { kind: 'board', id: 'board:' + e.d + ':' + e.k, n: b.n, t: b.earn, cost: b.coins, has: false, art: { img: 'board:' + b.id }, r: b.r, who: d.name }; }); }
const upModel = u => u.model || (u.model = 'db-' + slugN(u.n));       /* set where the words turn to gold (DSUI.goldWords), before any rename */
/* what a row waits for: another purchase, or a god to be beaten */
const needName = k => /^beat-/.test(k) ? 'beating ' + unl(k).n.replace(/ beaten$/, '') : unl(k).n;
const canBuy = (S, r) => !r.has && !r.need && r.cost <= S.gold;
/* how many things on the shelves the gold in hand can buy now: the main menu says it under Deck Box */
const deckCan = S => [1, 2, 3, 4].reduce((n, sh) => n + shelfRows(S, sh).filter(r => canBuy(S, r)).length, 0);
DSUI.deckShelf = shelfRows;
/* ====================================================================== COLLECTION, DECK BOX, OPTIONS (BUILD-SPEC front-screens-1202, part 2)
   All three lie over the blurred last-map world like the Loadout: a left scrim, Grenze titles, Chakra caps, a gold underline on tabs, LB and RB to switch tabs. */
const ftabs = (ui, names, on, style) => `<div class="f-tabs" style="${style}" data-in><span data-tabk="LB">${ui.g('LB')}</span>${names.map((n, i) => `<span class="f-tab${i === on ? ' on' : ''}">${n}</span>`).join('')}<span data-tabk="RB">${ui.g('RB')}</span></div>`;

/* Collection: Summons, Fusions, Items, Spells, Foes. Y opens Records. A Fusion is listed only once you have made it. Items and Spells are cards with their own pictures, like summons; the Items tab is paged. */
const CT = ['Summons', 'Fusions', 'Items', 'Sleeves', 'Foes'];
const NOPIC_FOE = new Set(['husk', 'runner', 'hound', 'seer', 'ram', 'bloat', 'scarab', 'moth', 'wight', 'keeper', 'wraith', 'crawler']);       // the old foes still waiting for a picture (BUILD-SPEC)
const PAGE = 40;       // Items per page: four rows of ten cards
/* ----- the menu layout system (owner 10 Dec 5:43 and 5:46 PM ET, page versions 14 and 15, "grid" and "grid2"; look spec "Menu layout system"): the Collection, the Loadout
   and the Wardrobe. Drawn at 960 x 411 in u (one u is one pixel there: min(W / 960, H / 411)) on an opaque indigo ground, no world behind. Bands: header 16-48, body from 60
   to 59 off the bottom, footer 16 off the bottom; 32 margins; the tabs, the rail and Back share one left edge, the count and the detail panel one right edge. A wall of 92
   tiles (gap 10 across, 8 down) that scrolls, beside a 324 detail panel. Four text sizes (30 a name, 14 reading, 13 buttons and tabs, 11 small caps); gold only for the
   selection and the one primary button; sunset colours only inside windows. A tap on a tile picks it, the gold button acts (A on a tile acts too, with a pad) */
const UQ = s => s.replace(/(-?\d*\.?\d+)u\b/g, 'calc(var(--u)*$1)');
const gxTabs = (ui, names, on, act) => `<div class="gx-tabs"><span data-tabk="LB">${ui.g('LB')}</span>${names.map((n, i) => `<span class="gx-tab${i === on ? ' on' : ''}" data-f data-id="gt${i}" data-act="${act}:${i}">${n}</span>`).join('')}<span data-tabk="RB">${ui.g('RB')}</span></div>`;
const gxRail = (ui, cur) => { const rf = ui._gxRail; return `<div class="gx-rail">${ELS.map((e, i) => `<i class="${i === cur ? 'on' : ''}" data-f data-id="ge${i}" ${rf && i === cur ? 'data-first' : ''} data-act="el:${i}" style="--c:${EL[e]}"></i>`).join('')}</div>`; };
const gxTile = (ui, e, i, sel, key, rf) => `<div class="gx-t${e.lit ? ' fd' : ''}${i === sel ? ' sel' : ''}" data-f ${i === sel && !rf ? 'data-first' : ''} data-id="g${i}" data-set="${J({ [key]: i })}" data-act="tile:${i}"><span class="w"></span>${e.pic === false ? '' : ui.img(e.id, '', e.lit ? '' : e.er ? 'gx-grey' : 'gx-dim')}${e.tag ? `<em>${esc(e.tag)}</em>` : ''}</div>`;
/* o: key (the state's selection), L (the entries), head (tabs or a title), rail, foot (the footer prompts), tall (the Wardrobe's taller window), none (words for an empty wall) */
function gxWall(ui, o) { const S = ui.state, n = o.L.length, sel = Math.max(0, Math.min(n - 1, S[o.key] | 0)), rf = ui._gxRail; S[o.key] = sel;
  return `<div class="gx${o.rail ? '' : ' nr'}"><div class="gx-in">${o.head}<div class="gx-count" data-part="gxc"></div>${o.rail || ''}
    <div class="gx-grid">${n ? o.L.map((e, i) => gxTile(ui, e, i, sel, o.key, rf)).join('') : `<div class="gx-none">${esc(o.none || '')}</div>`}</div><div class="gx-sb"><i></i></div>
    <div class="gx-det${o.tall ? ' tall' : ''}" data-part="gxd"></div><div class="gx-ft">${o.foot}</div></div></div>`; }
/* e: id, pic, wide (a board: its picture is not drawn at 2x), lit, chip, chipc, st, n, unk (the name is hidden), t, go (the gold button's words) */
const gxDet = (ui, e) => !e ? '' : `<div class="gx-win${e.lit ? '' : ' unk'}"><i class="sun"></i><i class="d1"></i><i class="d2"></i></div>
  <div class="gx-art">${e.pic === false ? '' : (e.wide ? ui.img : ui.imgBig)(e.id, '', e.lit ? '' : e.er ? 'gx-grey' : 'gx-sil')}</div>
  <div class="gx-meta"><span class="chip" style="--c:${e.chipc || '#b9b2cf'}">${esc(e.chip)}</span><span class="st">${esc(e.st)}</span></div>
  <div class="gx-name${e.unk ? ' unk' : ''}">${esc(e.n)}</div><p class="gx-text${e.go ? ' go' : ''}">${esc(e.t || '')}</p>${e.go ? `<div class="gx-go" data-f data-id="gg" data-act="go">${esc(e.go)}</div>` : ''}`;
/* after a show: the picked tile in view and the scroll mark; each frame: the picked tile follows the selection; a tile's lights and tag after a change (gxRetag) */
function gxThumb(g) { const sb = g.nextElementSibling, th = sb && sb.firstElementChild; if (!th) return; const over = g.scrollHeight - g.clientHeight; sb.style.visibility = over > 1 ? '' : 'hidden'; g.classList.toggle('more', over > 1 && g.scrollTop < over - 2);
  if (over > 1) { const h = g.clientHeight / g.scrollHeight; th.style.height = (h * 100).toFixed(2) + '%'; th.style.top = (g.scrollTop / over * (1 - h) * 100).toFixed(2) + '%'; } }
function gxEnter(ui) { ui._gxRail = false; const g = ui.el.querySelector('.stage .gx-grid'); if (!g) return; g._sel = -1; g.addEventListener('scroll', () => gxThumb(g), { passive: true }); gxThumb(g); }
/* a scrolling wall or list shows whole rows only (owner 14 Dec, "nothing cut"): its height snaps to the rows that fit, so no tile or plate is cut by the footer */
function gxSnap(g) { const k = innerWidth + 'x' + innerHeight + ':' + g.children.length + ':' + g.className; if (g._snap === k) return; g._snap = k; g.style.height = ''; g.style.bottom = '';
  const t = g.querySelector('.gx-t,.gx-p,.gx-o'); if (!t || g.scrollHeight <= g.clientHeight + 1) return; const c = getComputedStyle(g), pt = parseFloat(c.paddingTop) || 0, pb = parseFloat(c.paddingBottom) || 0, gap = parseFloat(c.rowGap) || 0, rh = t.offsetHeight;
  if (!(rh > 0)) return; const n = Math.max(1, Math.floor((g.clientHeight - pt - pb + gap) / (rh + gap))); g.style.bottom = 'auto'; g.style.height = (n * (rh + gap) - gap + pt + pb) + 'px'; gxThumb(g); }
function gxSync(ui, key) { const g = ui.el.querySelector('.stage .gx-grid'); if (!g) return; gxSnap(g); const sel = ui.state[key] | 0; if (g._sel === sel) return; const first = g._sel < 0; g._sel = sel;
  [...g.children].forEach((t, i) => t.classList.toggle('sel', i === sel)); const t = g.children[sel]; if (!t || !t.matches('.gx-t,.gx-p,.gx-o')) return gxThumb(g);
  const pad = t.offsetHeight * .1, top = t.offsetTop - pad, bot = t.offsetTop + t.offsetHeight + pad; if (top < g.scrollTop) g.scrollTop = top; else if (bot > g.scrollTop + g.clientHeight) g.scrollTop = first ? top : bot - g.clientHeight; gxThumb(g); }
function gxRetag(ui, L) { const g = ui.el.querySelector('.stage .gx-grid'); if (!g) return; L.forEach((e, i) => { const t = g.children[i]; if (!t) return; t.classList.toggle('fd', !!e.lit); const im = t.querySelector('img'); if (im) { im.classList.toggle('gx-dim', !e.lit && !e.er); im.classList.toggle('gx-grey', !e.lit && !!e.er); }
  let m = t.querySelector('em'); if (!e.tag) { if (m) m.remove(); return; } if (!m) { m = document.createElement('em'); t.appendChild(m); } m.textContent = e.tag; }); }
/* the hooks every wall shares: a tap that focused a tile only picks it (the kit focuses, then activates, on one tap) */
function gxHooks(key, act) { return { moved(ui) { ui._gxFresh = true; Promise.resolve().then(() => { ui._gxFresh = false; }); },
  tick(ui) { if (this.look === 'b') gxSync(ui, key); }, enter(ui) { if (this.look === 'b') gxEnter(ui); }, gxTile(ui) { if (!ui._gxFresh && ui.pad !== 'touch') act(ui); } }; }       /* a declaration: Quests, above, takes it too */
DSUI.css += UQ(`
.dsui .gx{position:absolute;z-index:4;top:calc(var(--ey,0px) * -.5);bottom:calc(var(--ey,0px) * -.5);left:calc(var(--ex,0px) * -1);right:calc(var(--ex,0px) * -1);overflow:hidden;background:#17132a;color:var(--lbB);
  --u:min(calc((var(--q) * 177.78 + var(--ex,0px) * 2) / 960),calc((var(--q) * 100 + var(--ey,0px)) / 411));
  --gy:max(0px,calc(var(--q) * 100 + var(--ey,0px) - var(--u) * 411));--gw:min(var(--gy),230u);--gk:calc(1 + (var(--hg,1) - 1) * .5);--pad:max(8px,calc(12u * var(--hg,1)));--padP:max(10px,calc(16u * var(--hg,1)))}
.dsui .gx-in{position:absolute;top:0;bottom:0;left:calc(50% - var(--u) * 448);width:calc(var(--u) * 896)}
.dsui .gx-tabs{position:absolute;left:0;top:16u;display:flex;align-items:center;gap:8u}
.dsui .gx-tabs [data-tabk]{display:flex;align-items:center;cursor:pointer}
.dsui.pad-touch .gx-tabs [data-tabk]{display:none}
.dsui .gx-tab{box-sizing:border-box;height:32u;padding:0 14u 3u;display:flex;align-items:center;font:700 max(11px,13u)/1 var(--f-num);color:#b9b2cf;background:linear-gradient(#262040 0 calc(100% - 3u),#0d0a1c 0);border:max(1px,2u) solid #000;cursor:pointer;white-space:nowrap}
.dsui .gx-tab.on{color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 3u),var(--lbGd) 0)}
.dsui .gx [data-f].foc:not(.gx-t):not(.gx-p):not(.gx-o){outline:none;box-shadow:inset 0 0 0 max(2px,2u) #f2d58a}
.dsui .gx .gx-tab.on.foc,.dsui .gx .gx-go:not(.wait).foc{box-shadow:inset 0 0 0 max(2px,2u) #17132a}
.dsui.pad-touch .gx [data-f].foc{outline:none}
.dsui .gx-title{position:absolute;left:0;top:14u;height:32u;display:flex;align-items:center;font:800 30u/1 var(--f-disp);color:var(--lbB)}
.dsui .gx-count{position:absolute;right:0;top:16u;height:32u;display:flex;align-items:center;gap:6u;font:700 max(11px,13u)/1 var(--f-num);color:#b9b2cf;white-space:nowrap}
.dsui .gx-count b{font-size:22u;color:var(--lbB)}
.dsui .gx-rail{position:absolute;left:0;top:60u;width:28u;display:flex;flex-direction:column;gap:5u}
.dsui .gx-rail i{position:relative;display:block;width:28u;height:28u;cursor:pointer}
.dsui .gx-rail i::before{content:"";position:absolute;left:7u;top:7u;width:14u;height:14u;background:var(--c);transform:rotate(45deg);opacity:.45}
.dsui .gx-rail i.on{background:#262040;box-shadow:0 0 0 max(1px,2u) #000}
.dsui .gx-rail i.on::before{opacity:1}
.dsui .gx-grid{position:absolute;left:40u;top:56u;width:508u;bottom:55u;box-sizing:border-box;padding:4u;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain;display:grid;grid-template-columns:repeat(5,92u);grid-auto-rows:92u;gap:8u 10u;align-content:start}
.dsui .gx-grid::-webkit-scrollbar{display:none}
.dsui .gx.nr .gx-grid{left:-4u}
.dsui .gx-sb{position:absolute;left:550u;top:60u;bottom:59u;width:4u;background:#0d0a1c}
.dsui .gx.nr .gx-sb{left:506u}
.dsui .gx-sb i{position:absolute;left:0;top:0;width:100%;height:30%;background:#4a4560}
.dsui .gx-t{position:relative;box-sizing:border-box;width:92u;height:92u;border:max(1px,2u) solid #000;background:linear-gradient(#262040 0 calc(100% - 4u),#0d0a1c 0);cursor:pointer;transition:transform .16s cubic-bezier(.2,.9,.3,1)}
.dsui .gx-t .w{position:absolute;left:8u;right:8u;top:8u;height:66u;background:#100c20;clip-path:polygon(0 100%,0 30%,10% 30%,10% 16%,24% 16%,24% 6%,40% 6%,40% 0,60% 0,60% 6%,76% 6%,76% 16%,90% 16%,90% 30%,100% 30%,100% 100%)}
.dsui .gx-t.fd .w{background:linear-gradient(#5a2a86 0 30%,#a8327e 30% 55%,#e2683a 55% 78%,#f0a45c 78%)}
.dsui .gx-t img{position:absolute;left:50%;bottom:14u;translate:-50% 0;width:auto;height:auto;max-width:74u;max-height:58u;pointer-events:none}
.dsui .gx img.gx-grey,.dsui .ux-col img.gx-grey,.dsui .gx-art img.gx-grey{filter:grayscale(1) brightness(.5) contrast(.9)}
.dsui .gx img.gx-dim,.dsui .ux-col img.gx-dim{filter:brightness(0) invert(15%) sepia(100%) saturate(200%) hue-rotate(210deg) brightness(120%)}
.dsui .gx-t.sel{border-color:var(--lbG);box-shadow:0 0 0 max(1px,2u) var(--lbG);transform:translateY(-3u);z-index:2}
.dsui .gx-t em{position:absolute;right:-2u;top:-2u;font:700 max(9px,10u)/1 var(--f-num);font-style:normal;color:#17132a;background:var(--lbG);border:max(1px,2u) solid #000;padding:2u 5u 3u;white-space:nowrap}
.dsui .gx-none{grid-column:1 / -1;max-width:440u;padding-top:8u;font:400 max(12px,14u)/1.4 var(--f-body);color:#d8d0e8}
.dsui .gx-det{position:absolute;left:572u;top:60u;width:324u;bottom:16u}
.dsui .gx-win{position:absolute;left:0;right:0;top:24u;height:calc(172u + var(--gw));overflow:hidden;background:linear-gradient(#2a1c5a 0 20%,#5a2a86 20% 40%,#a8327e 40% 60%,#e2683a 60% 80%,#f0a45c 80%);clip-path:polygon(0 100%,0 26%,6% 26%,6% 14%,16% 14%,16% 6%,30% 6%,30% 0,70% 0,70% 6%,84% 6%,84% 14%,94% 14%,94% 26%,100% 26%,100% 100%)}
.dsui .gx-win i{position:absolute;display:block}
.dsui .gx-win .sun{left:62%;top:38%;width:64u;height:64u;border-radius:50%;background:#f0c24b;animation:gxSun 9s ease-in-out infinite}
.dsui .gx-win .d1{left:0;right:0;bottom:0;height:42%;background:#4a2378;clip-path:polygon(0 50%,14% 28%,28% 44%,44% 14%,60% 40%,74% 22%,88% 42%,100% 20%,100% 100%,0 100%)}
.dsui .gx-win .d2{left:0;right:0;bottom:0;height:22%;background:#211a3a;clip-path:polygon(0 30%,20% 60%,38% 16%,56% 52%,74% 10%,90% 46%,100% 24%,100% 100%,0 100%)}
.dsui .gx-win.unk{background:#100c20}
.dsui .gx-win.unk .sun{background:#211a3a}
.dsui .gx-win.unk .d1{background:#17132a}
.dsui .gx-win.unk .d2{background:#0d0a1c}
.dsui .gx-art{position:absolute;left:0;right:0;top:0;height:calc(188u + var(--gw));pointer-events:none}
.dsui .gx-art img{position:absolute;left:50%;bottom:0;translate:-50% 0;width:auto;height:auto;max-width:min(320u,calc(270u + var(--gw) * .5));max-height:calc(180u + var(--gw));transform-origin:50% 100%;filter:drop-shadow(-6u 7u 0 rgba(8,5,20,.5));animation:gxBob 4.6s ease-in-out infinite}
.dsui .gx-art img.gx-sil{filter:brightness(0) drop-shadow(max(1px,1.5u) 0 0 var(--lbG)) drop-shadow(min(-1px,-1.5u) 0 0 var(--lbG)) drop-shadow(0 max(1px,1.5u) 0 var(--lbG)) drop-shadow(0 min(-1px,-1.5u) 0 var(--lbG))}
.dsui .gx-meta{position:absolute;left:0;right:0;top:calc(208u + var(--gw));height:20u;display:flex;align-items:center;gap:8u}
.dsui .gx-meta .chip{flex:none;padding:2u 8u 3u;font:700 max(9px,11u)/1 var(--f-num);color:#17132a;background:var(--c);text-transform:uppercase}
.dsui .gx-meta .st{min-width:0;font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.04em;color:#b9b2cf;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .gx-name{position:absolute;left:0;right:0;top:calc(234u + var(--gw));font:800 30u/1.05 var(--f-disp);color:var(--lbB);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .gx-name.unk{font-family:var(--f-num);color:#8d86a8}
.dsui .gx-text{position:absolute;left:0;right:0;top:calc(272u + var(--gw));margin:0;font:400 max(12px,calc(14u * var(--gk,1)))/1.4 var(--f-body);color:#d8d0e8}
.dsui .gx-text.go{right:132u}
.dsui .gx-go{position:absolute;right:0;bottom:0;box-sizing:border-box;height:32u;padding:0 16u 3u;display:flex;align-items:center;font:700 max(11px,13u)/1 var(--f-num);color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 3u),var(--lbGd) 0);border:max(1px,2u) solid #000;cursor:pointer;white-space:nowrap}
.dsui .gx-det.tall .gx-win{top:30u;height:calc(200u + var(--gw))}
.dsui .gx-det.tall .gx-art{height:calc(233u + var(--gw))}
.dsui .gx-det.tall .gx-art img{max-width:min(320u,calc(220u + var(--gw)));max-height:calc(240u + var(--gw))}
.dsui .gx-det.tall .gx-meta{top:calc(242u + var(--gw))}
.dsui .gx-det.tall .gx-name{top:calc(266u + var(--gw))}
.dsui .gx-det.tall .gx-text{top:calc(300u + var(--gw))}
.dsui .gx-ft{position:absolute;left:0;bottom:16u;display:flex;gap:8u}
.dsui.look-b .gx .prompt{box-sizing:border-box;min-height:0;box-shadow:none;height:32u;padding:0 16u 3u;gap:8u;font:700 max(11px,13u)/1 var(--f-num);letter-spacing:0;color:var(--lbB);background:linear-gradient(#262040 0 calc(100% - 3u),#0d0a1c 0);border:max(1px,2u) solid #000;text-shadow:none}
@keyframes gxSun{0%,100%{transform:translateY(0)}50%{transform:translateY(6u)}}
@keyframes gxBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4u)}}
`);
/* ----- start screens, screens 2 and 3 of the start (owner's yes 11 Dec 12:53 and 1:53 PM ET, look page "menu0" and "Character select, screen 3"): the live world with no panel,
   drawn in u (one pixel at 960 x 411) on the same grid as the menus. A soft left shade only. */
const SCSS = UQ(`
.dsui .ux{position:absolute;z-index:4;top:calc(var(--ey,0px) * -.5);bottom:calc(var(--ey,0px) * -.5);left:calc(var(--ex,0px) * -1);right:calc(var(--ex,0px) * -1);overflow:hidden;color:var(--lbB);pointer-events:none;
  --u:min(calc((var(--q) * 177.78 + var(--ex,0px) * 2) / 960),calc((var(--q) * 100 + var(--ey,0px)) / 411));
  --gk:calc(1 + (var(--hg,1) - 1) * .5);--pad:max(8px,calc(12u * var(--hg,1)));--padP:max(10px,calc(16u * var(--hg,1)))}
.dsui .ux [data-f],.dsui .ux .ux-btn,.dsui .ux .ux-t{pointer-events:auto}
.dsui .ux-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(23,19,42,.55) 0,rgba(23,19,42,0) 38%)}
.dsui .ux-in{position:absolute;top:0;bottom:0;left:calc(50% - var(--u) * 480);width:calc(var(--u) * 960)}
.dsui .ux-name{position:absolute;left:32u;top:22u;font:800 46u/.92 var(--f-disp);color:#f2e6cb;text-shadow:3u 3u 0 rgba(23,19,42,.8)}
.dsui .ux-name{transform:scale(var(--hk,1));transform-origin:0 0}
.dsui .ux-sub{position:absolute;left:34u;top:calc(22u + 98u * var(--hk,1));font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.2em;color:#e3b06a;text-shadow:1u 1u 0 #000}
.dsui .ux-tap{position:absolute;inset:0;cursor:pointer;outline:none}
.dsui .ux-tap span{position:absolute;left:0;right:0;margin-inline:auto;width:max-content;bottom:32u;box-sizing:border-box;height:32u;padding:0 18u 3u;display:flex;align-items:center;gap:8u;font:700 max(11px,13u)/1 var(--f-num);color:#f2e6cb;background:rgba(23,19,42,.78);border:max(1px,2u) solid #000;animation:uxBreathe 2.4s ease-in-out infinite;white-space:nowrap}
.dsui .ux-tap b{display:none;width:20u;height:20u;border-radius:50%;background:#58a85a;border:max(1px,2u) solid #000;color:#000;font-size:11u;align-items:center;justify-content:center}
.dsui.pad-pad .ux-tap b{display:flex}
.dsui .ux-tap .u-t,.dsui.pad-pad .ux-tap .u-t{display:inline}
.dsui .ux-tap .u-p{display:none}.dsui.pad-pad .ux-tap .u-p{display:inline}.dsui.pad-pad .ux-tap .u-t{display:none}
@keyframes uxBreathe{0%,100%{opacity:.75}50%{opacity:1}}
.dsui .ux-list{position:absolute;left:32u;top:calc(22u + 158u * var(--hk,1));transform:scale(var(--hk,1));transform-origin:0 0;width:232u;display:flex;flex-direction:column;gap:8u;gap:round(nearest,calc(var(--u) * 8),8px)}       /* (its gaps on the 8 px grid) */
.dsui .ux-pl{box-sizing:border-box;height:32u;padding:0 14u 3u;display:flex;align-items:center;gap:8u;font:700 max(11px,13u)/1 var(--f-num);color:#f2e6cb;background:linear-gradient(#262040 0 calc(100% - 3u),#0d0a1c 0);border:max(1px,2u) solid #000;cursor:pointer;white-space:nowrap}
.dsui .ux-pl em{margin-left:auto;font:700 max(10px,10u)/1 var(--f-num);font-style:normal;letter-spacing:.06em;text-transform:uppercase;color:#b9b2cf;overflow:hidden;text-overflow:ellipsis}
.dsui .ux-pl.pri{color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 3u),var(--lbGd) 0)}
.dsui .ux-pl.pri em{color:#5a4410}
.dsui .ux [data-f].foc.ux-pl,.dsui .ux [data-f].foc.ux-b{outline:none;box-shadow:inset 0 0 0 max(2px,2u) #f2d58a}.dsui .ux [data-f].foc.ux-pl.pri,.dsui .ux [data-f].foc.ux-b.pri{box-shadow:inset 0 0 0 max(2px,2u) #17132a}       /* the focus ring in the palette and inside the plate's own edges, so the focused plate is never wider than the rest (owner's review desk, 14 Dec) */
.dsui.pad-touch .ux [data-f].foc{outline:none}
.dsui .ux-gold{position:absolute;right:32u;top:16u}.dsui .ux-gold .gx-gold{height:32u}
.dsui .ux-steps{position:absolute;left:0;right:0;top:16u;display:flex;gap:8u;align-items:center;justify-content:center}       /* centred over the middle, so the screen balances either side of it (owner, 14 Dec) */
.dsui .ux-steps span{box-sizing:border-box;height:32u;padding:0 14u 3u;display:flex;align-items:center;font:700 max(11px,13u)/1 var(--f-num);color:#8d86a8;background:rgba(23,19,42,.7);border:max(1px,2u) solid #000}
.dsui .ux-steps span.on{color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 3u),var(--lbGd) 0)}
.dsui .ux-steps i{width:8u;height:8u;background:#4a4560;transform:rotate(45deg)}
.dsui .ux-count{position:absolute;right:32u;top:16u;height:32u;display:flex;align-items:center;gap:6u;font:700 max(11px,13u)/1 var(--f-num);color:#b9b2cf;white-space:nowrap}
.dsui .ux-count b{font-size:22u;color:#f2e6cb}
.dsui .ux-col{position:absolute;left:28u;top:56u;width:104u;bottom:55u;box-sizing:border-box;padding:4u;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;display:flex;flex-direction:column;gap:8u}
.dsui .ux-col::-webkit-scrollbar{display:none}
.dsui .ux-col .gx-t{flex:none}
.dsui .ux-col .gx-t.sel{transform:translateX(4u)}
.dsui .ux-plate{position:absolute;left:604u;bottom:59u;width:324u;box-sizing:border-box;border:max(1px,2u) solid #000;background:linear-gradient(#211a3a 0 calc(100% - 7u),#0d0a1c 0);padding:var(--padP) var(--padP) calc(var(--padP) + 7u)}
.dsui .ux-plate .who{font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.04em;color:#e3b06a;display:flex}
.dsui .ux-plate .who b{color:#17132a;background:#e2683a;padding:2u 8u 3u}
.dsui .ux-pname{margin:12u 0 0;font:800 30u/1 var(--f-disp);color:#f2e6cb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .ux-ptitle{font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.04em;color:#b9b2cf;margin-top:6u;text-transform:uppercase}
.dsui .ux-pline{margin:12u 0 0;font:italic 400 max(12px,14u)/1.4 var(--f-body);color:#d8d0e8}
.dsui .ux-pkit{margin-top:12u;font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.04em;color:#c7a6ff;text-transform:uppercase}
.dsui .ux-ft{position:absolute;left:32u;right:32u;bottom:16u;display:flex;gap:8u;align-items:center}
.dsui .ux-b{box-sizing:border-box;height:32u;padding:0 16u 3u;display:flex;align-items:center;font:700 max(11px,13u)/1 var(--f-num);color:#f2e6cb;background:linear-gradient(#262040 0 calc(100% - 3u),#0d0a1c 0);border:max(1px,2u) solid #000;cursor:pointer;white-space:nowrap}
.dsui .ux-b.sec{color:#e3b06a}
.dsui.fit-short .ux-b,.dsui.fit-short .ux-steps span{height:max(34px,32u);font-size:max(13px,13u)}.dsui.fit-short .cs-g .ux-cap{font-size:max(8px,8.5u)}.dsui.fit-short .ux-pline{font-size:max(13px,14u)}       /* a phone on its side: the buttons and words a thumb and an eye need (owner, 14 Dec: "crampt") */
.dsui .ux-b.pri{margin-left:auto;color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 3u),var(--lbGd) 0)}
.dsui .ux-b.gap{margin-left:auto}
.dsui .ux-b.gap+.ux-b.pri{margin-left:0}
.dsui .cs-g{position:absolute;left:32u;top:60u;width:324u;bottom:59u;box-sizing:border-box;border:max(1px,2u) solid #000;background:rgba(23,19,42,.92);padding:9u 6u 9u 9u;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#4a4560 transparent;display:grid;grid-template-columns:repeat(var(--gc,4),var(--gt,62u));gap:6u;align-content:center;justify-content:center}
.dsui .cs-g[style*="--gt"] .gx-t{--u:calc(var(--gt) / 62)}
.dsui .cs-g .gx-t{width:62u;height:62u}.dsui .cs-g .gx-t .w{left:4u;right:4u;top:4u;height:42u}.dsui .cs-g .gx-t img{left:50%;top:2u;bottom:auto;translate:-50% 0;width:46u;height:46u;max-width:none;max-height:none;object-fit:contain}
.dsui .cs-g .ux-cap{position:absolute;left:0;right:0;bottom:3u;font:700 max(7px,8.5u)/1 var(--f-num);text-align:center;text-decoration:none;white-space:nowrap;overflow:hidden;color:#f2e6cb}.dsui .cs-g .gx-t:not(.fd) .ux-cap{color:#7d6d99}
.dsui .cs-g img.gx-dim{filter:brightness(0) invert(15%) sepia(100%) saturate(200%) hue-rotate(210deg) brightness(120%)}
.dsui .cs-seal{position:absolute;left:23u;top:17u;width:12u;height:12u;border:max(1px,2u) solid #4a4560;transform:rotate(45deg)}
.dsui.roster-live .cs-big{display:none}
.dsui .cs-big{position:absolute;left:330u;top:66u;width:260u;height:280u}.dsui .cs-big img{width:100%;height:100%;object-fit:contain;filter:brightness(0) drop-shadow(max(1px,1.5u) 0 0 var(--lbG)) drop-shadow(min(-1px,-1.5u) 0 0 var(--lbG)) drop-shadow(0 max(1px,1.5u) 0 var(--lbG)) drop-shadow(0 min(-1px,-1.5u) 0 var(--lbG));opacity:.92}
.dsui .cs-plate{top:60u;bottom:59u;padding:14u 16u 16u;display:flex;flex-direction:column;gap:9u;overflow:hidden}
.dsui .cs-hd{display:flex;justify-content:space-between;align-items:flex-start;gap:8u}.dsui .cs-nm{min-width:0}.dsui .cs-plate .ux-pname{margin:0}
.dsui .cs-el{flex:none;display:inline-flex;align-items:center;gap:5u;height:20u;padding:0 7u;font:700 max(9px,11u)/1 var(--f-num);border:max(1px,2u) solid #000;background:#17132a;color:var(--c)}.dsui .cs-el i{width:6u;height:6u;transform:rotate(45deg);background:var(--c)}
.dsui .cs-box{padding:7u 8u;background:#17132a;border:max(1px,2u) solid #000}.dsui .cs-main{display:flex;gap:10u;align-items:center}.dsui .cs-mi{width:40u;height:40u;object-fit:contain;flex:none}
.dsui .cs-ml{font:700 max(9px,12u)/1 var(--f-num);color:var(--violet);letter-spacing:.03em}.dsui .cs-ml b{color:#f2e6cb}.dsui .cs-mt{margin-top:4u;font:400 max(11px,12u)/1.3 var(--f-body);color:#cfc4e6}
.dsui .cs-lab{display:flex;justify-content:space-between;align-items:baseline;gap:8u;font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.06em;color:#e3b06a;text-transform:uppercase}.dsui .cs-lab em{font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:none;letter-spacing:0}
.dsui .cs-chips{margin-top:5u;display:flex;gap:4u}
.dsui .cs-chip{position:relative;width:24u;height:24u;box-sizing:border-box;border:max(1px,2u) solid #000;background:linear-gradient(135deg,var(--c1) 50%,var(--c2) 50%);cursor:pointer;display:flex;align-items:center;justify-content:center}
.dsui .cs-chip.er{filter:grayscale(1) brightness(.6)}.dsui .cs-chip.no{background:#100c20}.dsui .cs-chip.on{border-color:var(--lbG);box-shadow:0 0 0 max(1px,1u) var(--lbG)}
.dsui .cs-chip .cs-src{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}.dsui .cs-lock{width:8u;height:6u;margin-top:3u;background:#4a4560;position:relative}.dsui .cs-lock::before{content:"";position:absolute;left:1.5u;top:-5u;width:3u;height:4u;border:max(1px,1.5u) solid #4a4560;border-bottom:0;border-radius:3u 3u 0 0}
.dsui .ux [data-f].foc.cs-chip{outline:max(2px,2u) solid var(--lbC);outline-offset:max(1px,1u)}
.dsui .cs-say{margin:0;font:400 max(11px,12u)/1.35 var(--f-body);color:#cfc4e6}.dsui .cs-say b{color:#f2e6cb;font-weight:500}.dsui .cs-say.mut{color:#a99fbd}
.dsui .cs-hint{font:italic 400 max(12px,13u)/1.4 var(--f-body);color:#cfc4e6}
.dsui .cs-step{display:flex;gap:8u;align-items:flex-start;padding:7u 8u;background:#17132a;border:max(1px,2u) solid #000;font:400 max(11px,12.5u)/1.3 var(--f-body);color:#f1e9ff}.dsui .cs-box1{width:12u;height:12u;flex:none;margin-top:2u;border:max(1px,2u) solid #4a4560;box-sizing:border-box}.dsui .cs-step.done .cs-box1{background:var(--lbG);border-color:#000}
.dsui .cs-prog{margin-top:5u;display:flex;align-items:center;gap:8u;font:700 max(9px,11u)/1 var(--f-num);color:#b9b2cf}.dsui .cs-bar{flex:1;height:6u;background:#0d0a1c;border:1px solid #000}.dsui .cs-bar i{display:block;height:100%;background:var(--lbG)}
.dsui .cs-wake{align-self:flex-start;margin-left:0}
.dsui .nw{white-space:nowrap}
.dsui [data-fit]{text-wrap:balance}       /* no lone word on a last line */
.dsui .ux-mapl{position:absolute;left:32u;top:60u;width:324u;bottom:59u;display:flex;flex-direction:column;justify-content:space-between;gap:12u}       /* the Map step (owner 14 Dec, "centred and balanced, nothing cut"): the lands and who waits in the left column, the difficulties in the right, mirrored like duelist select */
.dsui .ux-lands{position:relative;flex:0 1 calc(200u * var(--hg,1) * var(--hg,1));min-height:0;display:flex;gap:10u;pointer-events:auto}
.dsui .ux-lc{position:relative;flex:1 1 0;min-width:0;box-sizing:border-box;padding:var(--pad);display:flex;flex-direction:column;gap:6u;border:max(1px,2u) solid #000;background:linear-gradient(#262040 0 calc(100% - 5u),#0d0a1c 0);cursor:pointer;transition:transform .16s cubic-bezier(.2,.9,.3,1)}
.dsui .ux-lc.won{border-color:#000;box-shadow:inset 0 0 0 max(1px,2u) #8f6e34}
.dsui .ux-lc.sel{border-color:var(--lbG);box-shadow:0 0 0 max(1px,2u) var(--lbG),inset 0 0 0 max(1px,2u) var(--lbG);transform:translateY(-4u)}
.dsui .ux-lc .fl-w{position:relative;flex:1 1 auto;min-height:36u;overflow:hidden;background:#120e24;clip-path:polygon(0 100%,0 26%,6% 26%,6% 14%,16% 14%,16% 6%,30% 6%,30% 0,70% 0,70% 6%,84% 6%,84% 14%,94% 14%,94% 26%,100% 26%,100% 100%)}
.dsui .ux-lc .fl-w canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.dsui .ux-lc .fl-w i{position:absolute}
.dsui .ux-lc .fl-sun{left:50%;top:50%;width:34u;height:34u;margin:-17u;border-radius:50%}
.dsui .ux-lc .fl-far{left:-10%;right:-10%;bottom:0;height:44%;clip-path:polygon(0 60%,12% 38%,26% 52%,40% 22%,55% 48%,68% 30%,84% 50%,100% 28%,100% 100%,0 100%)}
.dsui .ux-lc .fl-near{left:-10%;right:-10%;bottom:0;height:26%;clip-path:polygon(0 30%,18% 55%,34% 20%,52% 50%,70% 12%,86% 46%,100% 24%,100% 100%,0 100%)}
.dsui .ux-lc.shut .fl-w canvas,.dsui .ux-lc.shut .fl-w i:not(.fl-lock):not(.fl-door):not(.fl-door i){filter:saturate(.4) brightness(.32)}
/* the land not reached yet: a sealed stone door under the arch, two leaves of cut blocks and a dim gold seal across the seam */
.dsui .ux-lc .fl-door{left:12%;right:12%;top:22%;bottom:0;display:flex;gap:2u;background:#0d0a1c;padding:2u 2u 0}
.dsui .ux-lc .fl-door i{position:relative;flex:1;background:repeating-linear-gradient(#3a3358 0 calc(25% - 2u),#0d0a1c 0 25%),#3a3358;box-shadow:inset max(1px,2u) 0 0 #4a4560}
.dsui .ux-lc .fl-door i:last-child{background:repeating-linear-gradient(#332d50 0 calc(25% - 2u),#0d0a1c 0 25%),#332d50;box-shadow:inset min(-1px,-2u) 0 0 #262040}
.dsui .ux-lc .fl-lock{z-index:1;left:50%;top:58%;width:18u;height:18u;margin:-9u;background:#8f6e34;border:max(1px,2u) solid #0d0a1c;transform:rotate(45deg);box-shadow:inset 0 0 0 max(1px,3u) #5a4426}
.dsui .ux-lc b{flex:none;display:block;font:800 max(15px,calc(18u * var(--hg,1)))/1 var(--f-disp);color:#f2e6cb;white-space:nowrap;overflow:hidden}
.dsui .ux-lc small{flex:none;display:block;max-height:2.5em;overflow:hidden;font:700 max(11px,calc(10u * var(--hg,1)))/1.25 var(--f-num);letter-spacing:.04em;text-transform:uppercase;color:#b9b2cf}
.dsui .ux-lc.shut b{color:#8d86a8}
.dsui .ux-cap{position:absolute;left:5u;right:5u;bottom:3u;text-decoration:none;font:700 max(8px,9u)/1 var(--f-num);color:#d8d0e8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.dsui .ux-wait{position:relative;flex:none;box-sizing:border-box;padding:var(--pad);border:max(1px,2u) solid #000;background:linear-gradient(#211a3a 0 calc(100% - 4u),#0d0a1c 0)}       /* a panel of its own, so its words never sit on the bright land */
.dsui .ux-wait .cap{font:700 max(11px,calc(11u * var(--hg,1)))/1 var(--f-num);letter-spacing:.04em;color:#e3b06a;text-transform:uppercase;white-space:nowrap;overflow:hidden}
.dsui .ux-wr{display:flex;gap:8u;margin-top:8u}
.dsui .ux-wr div{flex:1 1 0;min-width:0;max-width:75u;text-align:center}
.dsui .ux-wr .ph{position:relative;height:calc(40u * var(--hg,1) * var(--hg,1));background:#100c20;border:max(1px,2u) solid #000}
.dsui .ux-wr .ph img{position:absolute;left:6%;top:6%;width:88%;height:88%;object-fit:contain}
.dsui .ux-wr em{display:block;margin-top:4u;font:700 max(11px,calc(10u * var(--hg,1)))/1.2 var(--f-num);font-style:normal;color:#b9b2cf;white-space:nowrap;overflow:hidden}
.dsui .ux-wl{margin-top:8u;max-height:2.5em;overflow:hidden;font:400 max(12px,calc(13u * var(--hg,1)))/1.25 var(--f-body);color:#d8d0e8;text-shadow:0 1px 2px #0d0a1c}
.dsui .ux-det{position:absolute;left:604u;top:60u;width:324u;bottom:59u;display:flex;flex-direction:column;justify-content:space-between;gap:8u}       /* both columns run from the header line to the footer line on every screen; a tall screen spaces the plates out */
.dsui .ux-df{position:relative;flex:none;box-sizing:border-box;padding:var(--pad);display:flex;flex-direction:column;justify-content:center;gap:calc(6u * var(--hg,1));border:max(1px,2u) solid #000;background:linear-gradient(#262040 0 calc(100% - 4u),#0d0a1c 0);cursor:pointer}
.dsui .ux-df .hd{display:flex;align-items:baseline;gap:10u;min-width:0}
.dsui .ux-df b{flex:none;display:block;margin-top:-.22em;font:800 calc(20u * var(--hg,1))/1 var(--f-disp);color:#f2e6cb}       /* (-.22em: the display face's ascent sits above its capitals, so its ink starts a pad from the top like every other edge) */
.dsui .ux-df small{flex:1 1 auto;min-width:0;display:block;white-space:nowrap;overflow:hidden;font:700 max(11px,calc(10u * var(--hg,1)))/1 var(--f-num);letter-spacing:.04em;color:#e3b06a;text-transform:uppercase}
.dsui .ux-df p{margin:0;min-height:0;max-height:2.4em;overflow:hidden;font:400 max(12px,calc(12u * var(--hg,1)))/1.2 var(--f-body);color:#d8d0e8}
.dsui .ux-df .pips{flex:none;align-self:center;display:flex;gap:4u}
.dsui .ux-df .pips i{display:block;width:8u;height:8u;background:var(--c)}
.dsui .ux-df.sel{border-color:var(--lbG);box-shadow:0 0 0 max(1px,2u) var(--lbG)}
.dsui .ux-ft.mf{display:grid;grid-template-columns:1fr auto 1fr}
.dsui .ux-ft.mf > .ux-b:first-child{justify-self:start}
.dsui .ux-ft.mf .ftm{display:flex;gap:8u}
.dsui .ux-ft.mf > .ux-b.pri{justify-self:end;margin-left:0}
.dsui .ux-df.off{cursor:default;background:linear-gradient(#1c1733 0 calc(100% - 4u),#0d0a1c 0)}
.dsui .ux-df.off b{color:#a9a2c6}
.dsui .ux-df.off small{color:#b89a6a}
.dsui .ux-df.off p{color:#cfc8e2}
.dsui .ux-df.off .pips i{opacity:.55}
.dsui .ux-df.off.pl{pointer-events:none}
@media (prefers-reduced-motion:reduce){.dsui .ux-tap span{animation:none}}
`);
DSUI.css = (DSUI.css || '') + SCSS;

/* ----- plates on the same grid (owner 10 Dec 6:41 and 6:47 PM ET, page versions 16 and 17, "grid3" and "grid4"; look spec "Deck Box on the grid", "Quests, Records, Stakes
   and Options on the grid"): where the wall had tiles, two columns of plates (267 wide) in the same body, the same detail panel on the right. A plate is its name (14), a line
   of words (13, the 92-tall plates only), then a ten-block bar or a small-caps state; a gold tag once it is done or yours. The list is a part, so a refresh keeps its scroll.
   e: n, t (words), st (small caps after the name), p and nb (the bar: share done and how many blocks), r and rc (small caps right of the bar), low and lowc (small caps
   where the bar would be), tag (the gold tag), dim (a sealed land), flat (it only explains: no tap) */
const gxBlocks = (p, n, cls) => { n = n || 10; const on = Math.round(Math.max(0, Math.min(1, p || 0)) * n); return `<span class="${cls || 'pb'}">${Array.from({ length: n }, (_, i) => `<i${i < on ? ' class="on"' : ''}></i>`).join('')}</span>`; };
const gxGold = S => `<span class="gx-gold"><i></i><span data-t="gold">${S.gold | 0}</span></span>`;
const gxPlate = (e, i, sel, key) => `<div class="gx-p${e.dim ? ' dim' : ''}${e.flat ? ' flat' : ''}${e.r ? ' hr' : ''}${e.tag ? ' tg' : ''}${!e.flat && i === sel ? ' sel' : ''}"${e.flat ? '' : ` data-f ${i === sel ? 'data-first' : ''} data-id="p${i}" data-set="${J({ [key]: i })}" data-act="tile:${i}"`}>
  <div class="h"><b>${esc(e.n)}</b>${e.st ? `<u>${esc(e.st)}</u>` : ''}</div>${e.t ? `<p>${esc(e.t)}</p>` : ''}${e.p != null ? gxBlocks(e.p, e.nb) : ''}${e.r ? `<s class="r ${e.rc || ''}">${esc(e.r)}</s>` : ''}${e.low ? `<s class="${e.lowc || ''}">${esc(e.low)}</s>` : ''}${e.tag ? `<em>${esc(e.tag)}</em>` : ''}</div>`;
const gxPlateList = (L, key, sel, none) => L.length ? L.map((e, i) => gxPlate(e, i, sel, key)).join('') : `<div class="gx-none">${esc(none || '')}</div>`;
/* o: head (tabs or a title, a part or not), big (92-tall plates), key, list (the part that draws the plates), foot. The gold count is the header's right edge */
const gxPlates = (ui, o) => `<div class="gx nr pl"><div class="gx-in">${o.head}<div class="gx-count">${gxGold(ui.state)}</div>
    <div class="gx-grid pl${o.big ? ' big' : ''}" data-part="${o.list || 'gxl'}"></div><div class="gx-sb"><i></i></div>
    <div class="gx-det${o.det ? ' ' + o.det : ''}" data-part="gxd"></div><div class="gx-ft">${o.foot}</div></div></div>`;
/* a prize, from the game's own reward words: gold ("60 Tribute"; the kit's own data still says Star Chips), or the picture of the card, item or duelist it unlocks */
function prizeOf(txt) { const s = String(txt || ''), g = s.match(/([\d,]+)\s*(gold|Star Chips)/i); if (g) return { gold: g[1], cap: s };
  const m = s.match(/^(?:Unlocks )?(card|item|duelist)s?:\s*(.+?)\.?$/i); if (!m) return { cap: s };
  const k = m[1].toLowerCase(), n = m[2].trim(), d = D(), by = (a, f) => (a || []).find(x => (x.n || x.name) === n);
  const id = k === 'card' ? ((by(d.spells) || {}).id || ((by(d.summons) || {}).ids || [])[0]) : k === 'item' ? (by(d.items) || {}).id : (by(d.duelists) ? 'd2-' + by(d.duelists).id : null);
  return { img: id || null, cap: s }; }
/* the art window with its prize: a stack of gold with the amount over it, or the picture with the reward's words on a plate */
const gxPrize = (ui, z) => `<div class="gx-win"><i class="sun"></i><i class="d1"></i><i class="d2"></i></div>${z && z.gold ? `<div class="gx-coin"><i></i><i></i><i></i><u>${esc(z.gold)}</u></div>`
  : `${z && z.img ? `<div class="gx-art${z.cap ? ' cp' : ''}">${ui.imgBig(z.img)}</div>` : ''}${z && z.cap ? `<div class="gx-cap">${esc(z.cap)}</div>` : ''}`}`;
/* the panel of a task or a quest: prize, TASK or QUEST chip with its state and bar, name, the game's words, and the one button: dark until it is done, then gold */
function gxTaskDet(ui, r, chip) { if (!r) return ''; const p = Math.max(0, Math.min(1, r.p || 0)), done = p >= 1, z = prizeOf(r.reward); if (r.pic && !z.gold && !z.img) z.img = r.pic;
  return `${gxPrize(ui, z)}<div class="gx-meta"><span class="chip" style="--c:var(--lbU)">${chip}</span><span class="st">${done ? 'Done' : p > 0 ? 'Under way' : 'Not started'}</span>${gxBlocks(p, 10, 'gx-bar')}</div>
    <div class="gx-name">${esc(r.n)}</div><p class="gx-text go">${esc(r.words || r.t || '')}</p>
    <div class="gx-go${done ? '' : ' wait'}" data-f data-id="gg" data-act="go">${done ? 'Claim' + (z.gold ? ' ' + esc(z.gold) + ' Tribute' : '') : 'Not done yet'}</div>`; }
DSUI.css += UQ(`
.dsui .gx-grid.pl{width:552u;grid-template-columns:repeat(2,267u);grid-auto-rows:calc(40u * var(--hg,1) + 13u)}
.dsui .gx-grid.pl.big{grid-auto-rows:calc(96u * var(--hg,1))}
.dsui .gx.pl .gx-sb{left:550u}
.dsui .gx-p{position:relative;box-sizing:border-box;border:max(1px,2u) solid #000;background:linear-gradient(#262040 0 calc(100% - 5u),#0d0a1c 0);cursor:pointer;transition:transform .16s cubic-bezier(.2,.9,.3,1)}
.dsui .gx-p.flat{cursor:default}
.dsui .gx-p.dim{background:linear-gradient(#1c1733 0 calc(100% - 5u),#0d0a1c 0)}
.dsui .gx-p.sel{border-color:var(--lbG);box-shadow:0 0 0 max(1px,2u) var(--lbG);transform:translateY(-3u);z-index:2}
.dsui .gx-p .h{position:absolute;left:var(--pad);right:var(--pad);top:calc(var(--pad) - 3u * var(--hg,1));display:flex;align-items:baseline;gap:8u}
.dsui .gx-grid.big .gx-p .h{top:calc(var(--pad) - 3u * var(--hg,1))}
.dsui .gx-p .h b{flex:1;min-width:0;font:600 max(12px,calc(14u * var(--gk,1)))/1.15 var(--f-body);color:var(--lbB);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .gx-p.tg .h{right:56u}
.dsui .gx-p .h u{flex:none;text-decoration:none;font:700 max(9px,calc(11u * var(--gk,1)))/1 var(--f-num);letter-spacing:.04em;color:#b9b2cf;text-transform:uppercase}
.dsui .gx-p p{position:absolute;left:var(--pad);right:var(--pad);top:calc(31u * var(--hg,1));margin:0;font:400 max(11px,calc(13u * var(--gk,1)))/1.3 var(--f-body);color:#b9b2cf;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.dsui .gx-p.dim .h b{color:#8d86a8}
.dsui .gx-p.dim p{color:#7d7698}
.dsui .gx-p .pb{position:absolute;left:var(--pad);right:var(--pad);top:calc(30u * var(--hg,1));display:flex;gap:3u}
.dsui .gx-p.hr .pb{right:calc(var(--pad) + 98u)}
.dsui .gx-grid.big .gx-p .pb{top:auto;bottom:calc(var(--pad) + 5u)}
.dsui .gx-p .pb i,.dsui .gx-bar i{flex:1;display:block;height:7u;background:#3a3358;border:max(1px,1u) solid #000}
.dsui .gx-p .pb i.on,.dsui .gx-bar i.on{background:var(--lbSa)}
.dsui .gx-p s{position:absolute;left:var(--pad);top:calc(30u * var(--hg,1));text-decoration:none;font:700 max(9px,calc(11u * var(--gk,1)))/1 var(--f-num);letter-spacing:.04em;color:var(--lbSa);text-transform:uppercase;white-space:nowrap}
.dsui .gx-p s.r{left:auto;right:var(--pad);top:calc(28u * var(--hg,1))}
.dsui .gx-grid.big .gx-p s{top:auto;bottom:calc(var(--pad) + 4u)}
.dsui .gx-p s.mut{color:#8d86a8}
.dsui .gx-p em{position:absolute;right:-2u;top:-2u;font:700 max(9px,10u)/1 var(--f-num);font-style:normal;color:#17132a;background:var(--lbG);border:max(1px,2u) solid #000;padding:2u 5u 3u;white-space:nowrap;text-transform:uppercase}
.dsui .gx-gold{display:inline-flex;align-items:center;gap:6u;box-sizing:border-box;height:28u;padding:0 10u 3u 8u;font:700 max(11px,13u)/1 var(--f-num);color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 4u),var(--lbGd) 0);border:max(1px,2u) solid #000}
.dsui .gx-gold i{display:block;width:10u;height:10u;background:#17132a;transform:rotate(45deg)}
.dsui .gx-meta .gx-bar{flex:1;max-width:150u;margin-left:auto;display:flex;gap:3u}
.dsui .gx-meta .gx-bar i{height:9u}
.dsui .gx-go.wait{color:#8d86a8;background:linear-gradient(#262040 0 calc(100% - 3u),#0d0a1c 0)}
.dsui .gx-coin{position:absolute;left:50%;top:calc(86u + var(--gw) * .6);width:120u;height:104u;translate:-50% 0;animation:gxBob 4.6s ease-in-out infinite;pointer-events:none}
.dsui .gx-coin i{position:absolute;left:0;display:block;box-sizing:border-box;width:120u;height:26u;background:linear-gradient(var(--lbG) 0 70%,var(--lbGd) 0);border:max(1px,2u) solid #000;box-shadow:-6u 7u 0 rgba(8,5,20,.5)}
.dsui .gx-coin i:nth-child(1){bottom:0}
.dsui .gx-coin i:nth-child(2){bottom:24u;left:8u}
.dsui .gx-coin i:nth-child(3){bottom:48u;left:-4u}
.dsui .gx-coin u{position:absolute;left:0;right:0;bottom:78u;text-align:center;text-decoration:none;font:700 30u/1 var(--f-num);color:var(--lbB);text-shadow:-2u 2u 0 rgba(8,5,20,.6)}
.dsui .gx-cap{position:absolute;left:50%;top:calc(170u + var(--gw));translate:-50% 0;max-width:300u;box-sizing:border-box;padding:3u 8u 4u;font:700 max(10px,11u)/1.2 var(--f-num);letter-spacing:.04em;color:var(--lbB);background:#0d0a1c;border:max(1px,2u) solid #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:uppercase}
.dsui .gx-art.cp img{bottom:26u}
.dsui .gx-mk{position:absolute;left:0;right:0;top:calc(70u + var(--gw) * .5);text-align:center;font:800 96u/1 var(--f-disp);color:var(--lbB);text-shadow:-6u 7u 0 rgba(8,5,20,.5);animation:gxBob 4.6s ease-in-out infinite;pointer-events:none}
.dsui .gx-lines{position:absolute;left:0;right:0;margin:0;font:400 max(11px,13u)/1.35 var(--f-body);color:#d8d0e8}
.dsui .gx-lines div{display:flex;justify-content:space-between;gap:12u;padding:2u 0 3u;border-bottom:max(1px,1u) solid #262040}
.dsui .gx-lines span{color:#b9b2cf}
.dsui .gx-lines p{margin:0;font-size:max(12px,14u);line-height:1.4}
.dsui .gx-lines b{font:700 max(11px,13u)/1.35 var(--f-num);color:var(--lbB);text-align:right;white-space:nowrap}
.dsui .gx-dl.low .gx-win{top:0;height:calc(150u + var(--gw))}
.dsui .gx-dl.low .gx-meta{top:calc(162u + var(--gw))}
.dsui .gx-dl.low .gx-name{top:calc(188u + var(--gw))}
.dsui .gx-dl.low .gx-lines{top:calc(228u + var(--gw))}
.dsui .gx-dl.bare .gx-meta{top:0}
.dsui .gx-dl.bare .gx-name{top:26u}
.dsui .gx-dl.bare .gx-lines{top:66u}
.dsui .gx-dl{position:absolute;inset:0}
.dsui .gx-dl.flow{display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain}
.dsui .gx-dl.flow::-webkit-scrollbar{display:none}
.dsui .gx-dl.flow > *{position:static;flex:none}
.dsui .gx.op .gx-det{top:16u}
.dsui .gx-dl.flow .gx-text{margin-top:10u}
.dsui .gx-legend{margin-top:16u}
.dsui .gx-legend h6{margin:0 0 6u;font:700 max(9px,calc(11u * var(--gk,1)))/1 var(--f-num);letter-spacing:.04em;color:#b9b2cf;text-transform:uppercase}
.dsui .gx-legend div{display:flex;align-items:flex-start;gap:10u;font:400 max(11px,calc(13u * var(--gk,1)))/1.45 var(--f-body);color:#d8d0e8}
.dsui .gx-legend div b{flex:0 0 84u;font:700 max(9px,calc(11u * var(--gk,1)))/calc(max(11px,calc(13u * var(--gk,1))) * 1.45) var(--f-num);letter-spacing:.04em;color:var(--lbSa);text-transform:uppercase}
.dsui .gx-legend .gk{flex:0 0 44u;display:flex;font-style:normal}
.dsui .gx-grid.gx-rows{top:58u;width:552u;display:flex;flex-direction:column;gap:0}
.dsui .gx-o{flex:none;position:relative;box-sizing:border-box;height:calc(32u * var(--hg,1));margin-top:-2u;padding:0 2u 3u var(--pad);display:flex;align-items:center;border:max(1px,2u) solid #000;background:linear-gradient(#262040 0 calc(100% - 5u),#0d0a1c 0);cursor:pointer}
.dsui .gx-o:first-child{margin-top:0}
.dsui .gx-o > b{flex:1;min-width:0;font:600 max(12px,calc(14u * var(--gk,1)))/1 var(--f-body);color:var(--lbB);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .gx-o > span{flex:none;display:flex;align-items:center;gap:4u;font:700 max(11px,calc(13u * var(--gk,1)))/1 var(--f-num);color:var(--lbSa)}
.dsui .gx-o s{display:flex;align-items:center;justify-content:center;width:28u;height:26u;text-decoration:none;font:700 max(14px,18u)/1 var(--f-num);color:#b9b2cf;cursor:pointer}
.dsui .gx-o .ob{display:flex;gap:2u;margin:0 6u 0 2u}
.dsui .gx-o .ob i{display:block;width:12u;height:7u;background:#3a3358;border:max(1px,1u) solid #000}
.dsui .gx-o .ob i.on{background:var(--lbSa)}
.dsui .gx-o .ov{min-width:34u;text-align:center}
.dsui .gx-o.sel{border-color:var(--lbG);box-shadow:0 0 0 max(1px,2u) var(--lbG);z-index:2}
`) + QS(`
.dsui.no-comp .vw{display:none}
.dsui.look-b .grow{position:relative;isolation:isolate;background:#000;clip-path:var(--hstp);box-shadow:none!important;padding:1.6q 3.4q 2.2q 2.4q}
.dsui.look-b .grow::before{content:"";position:absolute;left:2px;top:2px;right:2px;bottom:2px;z-index:-1;clip-path:var(--hstp);background:linear-gradient(90deg,var(--lbG) 0 .9q,transparent 0),linear-gradient(#211a3a 0 calc(100% - 1q),#0d0a1c 0)}
.dsui.look-b .grow .chroma{color:var(--lbB);text-shadow:-.3q .35q 0 rgba(8,5,20,.7)}
.dsui.look-b .grow .cap{color:var(--lbSa)}
.dsui .gx-pw{position:relative;flex:none;width:15q;height:15q;overflow:hidden;background:linear-gradient(#2a1c5a 0 20%,#5a2a86 20% 40%,#a8327e 40% 60%,#e2683a 60% 80%,#f0a45c 80%);clip-path:polygon(0 100%,0 26%,8% 26%,8% 14%,20% 14%,20% 6%,34% 6%,34% 0,66% 0,66% 6%,80% 6%,80% 14%,92% 14%,92% 26%,100% 26%,100% 100%)}
.dsui .gx-pw img{position:absolute;left:50%;bottom:4%;translate:-50% 0;width:auto;height:auto;max-width:88%;max-height:84%}
.dsui .gx-pw .mk{position:absolute;inset:0;display:flex;align-items:flex-end;justify-content:center;padding-bottom:1.6q;font:800 7q/1 var(--f-disp);color:var(--lbB);text-shadow:-.4q .5q 0 rgba(8,5,20,.6)}
`);
/* Collection on the wall (owner 10 Dec 5:43 PM ET): plate tabs and the found count (never a total) on top, the element rail for summons, the wall, the picked one on the right;
   Back and Records in the footer. It has no gold button: the game has no page to open for one yet */
function gxColl(S) { const t = S.bTab || 0, ce = ELS[S.bEl || 0];
  return DSUI.screens.bestiary.list(S, true).map(e => ({ id: e.id, pic: e.pic, lit: e.found, unk: !e.found, n: e.found ? e.n : '? ? ?', chip: t === 0 ? ce : t === 1 ? 'Fusion' : t === 2 ? 'Item' : t === 3 ? 'Sleeve' : e.found ? e.k : 'Foe', chipc: t === 0 ? EL[ce] : t === 1 ? '#b26bff' : null,
    st: !e.found ? 'Not found yet' : t === 1 ? 'Made · ' + e.m : e.sub, t: e.found ? e.t : (e.pic ? 'You can see its shape. ' : '') + 'Its name and page open when you ' + (t === 4 ? 'defeat it' : 'find it') + '.' })); }
const collG = (S, ui) => gxWall(ui, { key: 'bSel', L: gxColl(S), head: gxTabs(ui, CT, S.bTab || 0, 'tab'), rail: (S.bTab || 0) === 0 ? gxRail(ui, S.bEl || 0) : '', foot: ui.P('B', 'Back') + ui.P('Y', 'Records'),
  none: 'You have not made a Fusion yet. Two summons at level 10 fuse into one in a run, and each one you make is kept here.' });
DSUI.define('bestiary', { name: 'Collection', group: 'Home', kind: 'menu', over: true, look: 'b', back: backOr('title'),
  /* all: the whole tab (the grid in the look has no pages); k, m, elc, fus and bar are a tile's tag, meta line, element colour, Fusion and block */
  list(S, all) { const t = S.bTab || 0, d = D(), B = f => f ? 'fd' : '';
    if (t === 0) return d.summons.filter(s => s.el === ELS[S.bEl || 0]).map(s => { const f = own.summon(S, s); return { n: s.n, id: s.ids[0], r: s.r, sub: RN[s.r] + ' · ' + s.job + ' · ' + s.fam, t: s.t, found: f, pic: true, k: f ? 'Summon' : s.el, m: s.job + ' · ' + s.fam, elc: EL[s.el], bar: B(f) }; });
    if (t === 1) return d.fusions.filter(f => own.made(S, f)).map(f => ({ n: f.n, id: f.id, r: 'e', sub: 'Fusion · ' + f.el, t: f.t || '', found: true, pic: true, k: 'Fusion', m: f.el, fus: true, bar: 'fd' }));
    if (t === 2) { const L = d.items.map((x, i) => { const f = own.item(S, i); return { n: x.n, r: x.r, sub: RN[x.r] + ' item', t: x.t, found: f, id: x.id, pic: true, k: 'Item', m: RN[x.r], bar: B(f) }; }); return all ? L : L.slice((S.bEl || 0) * PAGE, (S.bEl || 0) * PAGE + PAGE); }
    if (t === 3) return d.spells.map((x, i) => { const f = own.spell(S, i); return { n: x.n, r: x.r, sub: RN[x.r] + ' Sleeve', t: x.t, found: f, id: x.id, pic: true, k: 'Sleeve', m: RN[x.r], bar: B(f) }; });
    return d.foes.map((x, i) => { const f = own.foe(S, i); return { n: x.n, id: x.id, sub: x.boss ? 'Boss' : 'Enemy · ' + x.sub, t: x.t, found: f, pic: !NOPIC_FOE.has(x.id), k: f ? (x.boss ? 'Boss' : 'Enemy') : 'Foe', m: x.boss ? '' : x.sub, bar: B(f) }; }); },
  counts(S) { const t = S.bTab || 0, d = D(), c = (a, f) => [a.filter(f).length, a.length];
    return t === 0 ? c(d.summons, s => own.summon(S, s)) : t === 1 ? c(d.fusions, f => own.made(S, f)) : t === 2 ? c(d.items, (x, i) => own.item(S, d.items.indexOf(x))) : t === 3 ? c(d.spells, (x) => own.spell(S, d.spells.indexOf(x))) : c(d.foes, x => own.foe(S, d.foes.indexOf(x))); },
  stage(S, ui) { if (this.look === 'b') return collG(S, ui); return `<div class="f-blur"></div><div class="abs" data-part="head" style="left:6q;top:5q"></div>${purse(S)}${ftabs(ui, CT, S.bTab || 0, 'left:6q;top:15.6q')}
    <div data-part="grid"></div><div class="abs" data-part="side" style="left:112q;top:22q;width:60q"></div>
    ${foot(ui, [ui.P('A', 'Look', ''), ui.P('Y', 'Records'), ui.P('B', 'Back')], false)}`; },
  parts: {
    head(S) { const [f, n] = DSUI.screens.bestiary.counts(S); return `<div class="cap">${f} of ${n} ${CT[S.bTab || 0].toLowerCase()} found</div><div class="disp gold" style="font-size:6.4q">Collection</div>`; },
    grid(S, ui) { const t = S.bTab || 0, L = DSUI.screens.bestiary.list(S), sel = Math.min(Math.max(0, L.length - 1), S.bSel || 0); let h = '';
      if (t === 0) h += `<div class="abs" style="left:6q;top:21.4q;display:flex;gap:.5q">${ELS.map((e, i) => `<div class="f-etab${i === (S.bEl || 0) ? ' on' : ''}" data-f data-id="bel${i}" data-set="${J({ bEl: i, bSel: 0 })}"><i class="f-dia" style="background:${EL[e]}"></i>${e}</div>`).join('')}</div>`;
      if (t === 2) h += `<div class="abs" style="left:6q;top:21.4q;display:flex;gap:.5q">${Array.from({ length: Math.ceil(D().items.length / PAGE) }, (_, i) => `<div class="f-etab${i === (S.bEl || 0) ? ' on' : ''}" data-f data-id="bpg${i}" data-set="${J({ bEl: i, bSel: 0 })}">Page ${i + 1}</div>`).join('')}</div>`;
      if (!L.length) return h + `<div class="abs f-info" style="left:6q;top:27q;width:96q;color:var(--fg2)">You have not made a Fusion yet. Two summons at level 10 fuse into one in a run, and each one you make is kept here.</div>`;
      const w = 9.2, hh = t === 4 ? 10.6 : 12.6, g = .8;
      return h + L.map((x, i) => `<div class="f-card${x.found ? '' : ' unk'}" data-f ${i === sel ? 'data-first' : ''} data-id="b${i}" data-set="${J({ bSel: i })}" style="left:${6 + (i % 10) * (w + g)}q;top:${(t === 0 || t === 2 || t === 3 ? 27 : 22) + Math.floor(i / 10) * (hh + g)}q;width:${w}q;height:${hh}q;--rc:${x.found ? (x.r ? RCOL[x.r] : t === 1 ? '#b26bff' : 'rgba(233,196,106,.3)') : 'rgba(185,169,201,.18)'}">${x.pic ? ui.img(x.id, '', x.found ? '' : 'lock') : '<div class="f-nopic">No picture<br>yet</div>'}<div class="cn">${x.found ? esc(x.n) : '? ? ?'}</div></div>`).join(''); },
    gxc(S) { const t = S.bTab || 0; return `<b>${DSUI.screens.bestiary.counts(S)[0]}</b> ${t === 1 ? 'made' : 'found'}`; },
    gxd(S, ui) { const L = gxColl(S); return gxDet(ui, L[Math.max(0, Math.min(L.length - 1, S.bSel | 0))]); },
    side(S) { const t = S.bTab || 0, L = DSUI.screens.bestiary.list(S), e = L[Math.min(Math.max(0, L.length - 1), S.bSel || 0)]; if (!e) return '';
      return `<div class="cap" style="color:${e.found && e.r ? RCOL[e.r] : 'var(--fg2)'}">${e.found ? esc(e.sub) : 'Not found yet'}</div>
        <div class="disp ${e.found ? 'gold' : ''}" style="font-size:4.6q;margin-top:.8q;${e.found ? '' : 'color:var(--fg3)'}">${e.found ? esc(e.n) : '? ? ?'}</div>
        <div class="f-info" style="font-size:1.8q;margin-top:1q">${e.found ? esc(e.t) : (e.txt ? '' : 'You can see its shape. ') + 'Its name and page open when you ' + (t === 4 ? 'defeat it' : t === 1 ? 'make it' : 'find it') + '.'}</div>`; } },
  keys: { LB(ui) { DSUI.screens.bestiary.turn(ui, CT.length - 1); }, RB(ui) { DSUI.screens.bestiary.turn(ui, 1); }, Y(ui) { ui.emit('sfx', { name: 'tab' }); ui.show('records'); } },
  turn(ui, by) { const S = ui.state; S.bTab = ((S.bTab || 0) + by) % CT.length; S.bSel = 0; S.bEl = 0; ui.emit('sfx', { name: 'tab' }); ui.show('bestiary', { instant: true, replace: true, push: false }); },
  ...gxHooks('bSel', () => {}),
  acts: { tab(ui, i) { const S = ui.state; if (+i === (S.bTab || 0)) return; S.bTab = +i; S.bSel = 0; S.bEl = 0; ui.emit('sfx', { name: 'tab' }); ui.show('bestiary', { instant: true, replace: true, push: false }); },
    tile(ui) { DSUI.screens.bestiary.gxTile(ui); },
    el(ui, i) { const S = ui.state; if (+i === (S.bEl || 0)) return; S.bEl = +i; S.bSel = 0; ui._gxRail = true; ui.emit('sfx', { name: 'tab' }); ui.show('bestiary', { instant: true, replace: true, push: false }); } } });

/* The Deck Box: Tasks (feats), The hand, The roster, The world, Upgrades. The menu shelf is gone: Bestiary, Quests, Wardrobe and Records are free from the start.
   Stakes and Oaths are on The world. A god's row stays hidden until that god is beaten. A board a feat earned still waits on one more shelf, Unlocks, while there is one to buy. */
const DTABS = ['Tasks', 'The hand', 'The roster', 'The world', 'Upgrades'];
const dkTabs = S => DTABS.concat((S.earned || []).some(e => !(S.bought || {})['board:' + e.d + ':' + e.k]) ? ['Unlocks'] : []);
const DSAYS = ['An achievement pays out the moment it is done. The closest ones come first.', 'Bought once. It works in every run after.', 'Bought once, in order. A bigger roster makes more Fusions possible.', 'Bought once. The maps can do it from your next run.', 'Five ranks each. A refund gives all the Tribute back, always.', 'An achievement earned it. Tribute puts it to use.'];
function taskRows(S) { const src = (DSUI.tasksNow && DSUI.tasksNow()) || S.tasks || questList().slice(0, 12).map((q, i) => ({ n: q.n, t: q.t, reward: q.reward, p: all(S) ? 1 : i === 0 ? 1 : (i * 23 % 40) / 100 }));
  return src.map(q => ({ kind: 'task', id: 'task:' + q.n, n: q.n, t: q.t + (q.reward ? ' Reward: ' + q.reward : ''), words: q.t, reward: q.reward, pic: q.pic || null, p: q.p, has: q.p >= 1 })); }
function dkRows(S, t) { if (t === 0) return taskRows(S); if (t === 3) return shelfRows(S, 0).filter(r => r.id === 'stakes' || r.id === 'oaths').concat(shelfRows(S, 3)); return shelfRows(S, t); }
/* Deck Box on the grid (owner 10 Dec 6:41 PM ET, page version 16 "grid3"): the shelves as plate tabs, the gold on the right edge. Tasks: the feats closest to done first,
   each a plate with a ten-block bar and a gold DONE tag; the picked one on the right with its prize in the window and one button, dark until it is done. The other shelves on
   the same plates: a price or what it waits for, the five ranks of an upgrade as blocks, a gold tag once it is yours. A feat pays out the moment it is done in the game, so
   a done task leaves the list there; Claim says so */
const dkNeed = r => r.kind === 'up' ? unl(r.need).n : needName(r.need).replace(/^(Summon Zone|Sleeve slot) /, 'Zone ').replace(/^Roster place /, 'place ');
const dkTabNames = S => dkTabs(S).map((n, i) => { const k = i ? dkRows(S, i).filter(r => canBuy(S, r)).length : 0; return n + (k ? ' · ' + k : ''); });
function dkPlate(S, r) { if (r.kind === 'task') { const p = Math.max(0, Math.min(1, r.p || 0)); return { n: r.n, p, tag: p >= 1 ? 'Done' : '' }; }
  const tag = r.has ? (r.kind === 'up' ? 'Max' : r.kind === 'door' ? 'Open' : 'Yours') : '', price = r.has ? '' : r.need != null ? 'After ' + dkNeed(r) : GOLD + ' ' + r.cost, pc = r.need != null || r.cost > S.gold ? 'mut' : '';
  return r.kind === 'up' ? { n: r.n, p: r.rank / 5, nb: 5, r: price, rc: pc, tag } : { n: r.n, low: price, lowc: pc, tag }; }
const RANKN = ['0', 'I', 'II', 'III', 'IV', 'V'];
function dkShelfDet(S, ui, t, r) { const name = dkTabs(S)[t], wide = r.kind === 'board', img = r.kind === 'up' ? r.model : r.art && r.art.img;
  const art = img ? `<div class="gx-art">${(wide ? ui.img : ui.imgBig)(img)}</div>` : r.art && r.art.mark ? `<div class="gx-mk">${esc(r.art.mark)}</div>` : '';
  const st = r.has ? (r.kind === 'up' ? 'Rank 5 of 5' : r.kind === 'door' ? 'Open' : 'Yours') : r.need != null ? 'Comes after ' + needName(r.need) : r.kind === 'up' ? 'Rank ' + r.rank + ' of 5' : GOLD + ' ' + r.cost;
  const go = r.id === 'stakes' && r.has ? ['Open', ''] : r.has ? null : r.need != null ? ['Not yet', ' wait'] : r.cost > S.gold ? ['Short by ' + GOLD + ' ' + (r.cost - S.gold), ' wait'] : [(r.kind === 'up' ? 'Rank ' + RANKN[r.rank + 1] : 'Buy') + ' · ' + GOLD + ' ' + r.cost, ''];
  return `<div class="gx-win"><i class="sun"></i><i class="d1"></i><i class="d2"></i></div>${art}
    <div class="gx-meta"><span class="chip" style="--c:var(--lbU)">${esc(name)}</span><span class="st">${esc(st)}</span>${r.kind === 'up' ? gxBlocks(r.rank / 5, 5, 'gx-bar') : ''}</div>
    <div class="gx-name">${esc(r.n)}</div><p class="gx-text${go ? ' go' : ''}">${esc(r.kind === 'board' ? r.who + ' · ' + RN[r.r] + ' board. ' + r.t : r.t)}</p>
    ${go ? `<div class="gx-go${go[1]}" data-f data-id="gg" data-act="go">${esc(go[0])}</div>` : ''}`; }
const dkG = (S, ui) => gxPlates(ui, { head: '<div data-part="gxh"></div>', foot: ui.P('B', 'Back') + (DSUI.screens.deckbox.tab(S) === 4 ? ui.P('Y', 'Refund all') : '') });
DSUI.define('deckbox', { name: 'Deck Box', group: 'Home', kind: 'menu', over: true, look: 'b', back: backOr('title'),
  tab: S => Math.min(S.dkTab || 0, dkTabs(S).length - 1),
  ...gxHooks('dkSel', ui => DSUI.screens.deckbox.acts.go(ui)),
  stage(S, ui) { const t = DSUI.screens.deckbox.tab(S); if (this.look === 'b') return dkG(S, ui);
    return `<div class="f-blur"></div>${head('Everything in the game is bought with Tribute', 'Deck Box')}${purse(S)}${ftabs(ui, dkTabs(S).map((n, i) => { const k = i ? dkRows(S, i).filter(r => canBuy(S, r)).length : 0; return n + (k ? ' · ' + k : ''); }), t, 'left:6q;top:15.6q')}
    <div data-part="rows"></div><div class="abs" data-part="side" style="left:112q;top:22q;width:60q"></div>
    ${foot(ui, [ui.P('A', t === 0 ? 'Claim' : 'Buy')].concat(t === 4 ? [ui.P('Y', 'Refund all')] : [], [ui.P('B', 'Back')]), false)}`; },
  parts: {
    gxh(S, ui) { return gxTabs(ui, dkTabNames(S), DSUI.screens.deckbox.tab(S), 'tab'); },
    gxl(S) { const t = DSUI.screens.deckbox.tab(S), L = dkRows(S, t), sel = Math.max(0, Math.min(L.length - 1, S.dkSel | 0)); S.dkSel = sel;
      return gxPlateList(L.map(r => dkPlate(S, r)), 'dkSel', sel, t ? 'Nothing is waiting. When an achievement earns you a board, it comes here to be bought.' : 'Every achievement is done.'); },
    gxd(S, ui) { const t = DSUI.screens.deckbox.tab(S), L = dkRows(S, t), r = L[Math.max(0, Math.min(L.length - 1, S.dkSel | 0))]; if (!r) return '';
      return r.kind === 'task' ? gxTaskDet(ui, r, 'Task') : dkShelfDet(S, ui, t, r); },
    rows(S) { const t = DSUI.screens.deckbox.tab(S), L = dkRows(S, t), sel = Math.min(Math.max(0, L.length - 1), S.dkSel || 0), two = L.length > 10, per = two ? Math.ceil(L.length / 2) : L.length, cw = two ? 50 : 104, top = 24, rh = Math.min(6.6, (87 - top) / Math.max(1, per));
      if (!L.length) return `<div class="abs f-info" style="left:6q;top:27q;width:96q;color:var(--fg2)">Nothing is waiting. When an achievement earns you a board, it comes here to be bought.</div>`;
      const price = r => r.kind === 'task' ? (r.has ? '<span>Done</span>' : `<span class="mut">${Math.round(r.p * 100)}%</span>`) : r.has ? `<span>${r.kind === 'up' ? 'Max' : r.kind === 'door' ? 'Open' : 'Yours'}</span>` : r.need != null ? `<span class="mut">after ${esc(r.kind === 'up' ? unl(r.need).n : needName(r.need).replace(/^(Summon Zone|Sleeve slot) /, 'Zone ').replace(/^Roster place /, 'place '))}</span>` : `<span class="${r.cost <= S.gold ? '' : 'mut'}">${GOLD} ${r.cost}</span>`;
      return L.map((r, i) => { const c = two ? Math.floor(i / per) : 0, k = two ? i % per : i;
        return `<div class="f-row${r.has ? ' done' : ''}${r.need != null ? ' need' : ''}" data-f ${i === sel ? 'data-first' : ''} data-id="k${t}-${i}" data-set="${J({ dkSel: i })}" data-act="buy:${i}" style="left:${6 + c * (cw + 2)}q;top:${top + k * rh}q;width:${cw}q;height:${rh - .4}q"><div class="l"><div class="disp">${esc(r.n)}</div>${two ? '' : `<div class="t">${esc(r.kind === 'board' ? r.who + ' · ' + RN[r.r] + ' board' : r.t)}</div>`}</div><div class="r num">${r.kind === 'up' ? `<span class="f-pips">${[1, 2, 3, 4, 5].map(n => `<b class="${n <= r.rank ? 'on' : ''}"></b>`).join('')}</span>` : ''}${price(r)}</div></div>`; }).join(''); },
    side(S) { const t = DSUI.screens.deckbox.tab(S), L = dkRows(S, t), r = L[Math.min(Math.max(0, L.length - 1), S.dkSel || 0)], name = dkTabs(S)[t];
      if (!r) return `<div class="cap">${name}</div><div class="f-info" style="margin-top:1.2q;color:var(--fg2)">Nothing is waiting.</div>`;
      return `<div class="cap">${name}${r.kind === 'up' ? ' · rank ' + r.rank + ' of 5' : ''}</div><div class="disp gold" style="font-size:4.6q;margin-top:.8q">${esc(r.n)}</div><div class="f-info" style="font-size:1.8q;margin-top:1.2q">${esc(r.t)}</div>
        ${r.kind === 'task' ? `<div class="f-prog"><b style="width:${Math.min(100, r.p * 100)}%"></b></div>` : ''}
        ${r.kind !== 'task' && !r.has ? `<div class="f-info" style="font-size:1.8q;margin-top:2q">${r.need != null ? 'Comes after ' + esc(needName(r.need)) + '. ' : ''}${r.cost > S.gold ? 'Short by ' + GOLD + ' ' + (r.cost - S.gold) : 'Left after: ' + GOLD + ' ' + (S.gold - r.cost)}</div>` : ''}
        <div class="f-info" style="font-size:1.6q;margin-top:2.4q;color:var(--fg2)">${DSAYS[t]}</div>`; } },
  acts: { tab(ui, i) { const S = ui.state; if (+i === DSUI.screens.deckbox.tab(S)) return; S.dkTab = +i; S.dkSel = 0; ui.emit('sfx', { name: 'tab' }); ui.show('deckbox', { instant: true, replace: true, push: false }); },
    tile(ui) { DSUI.screens.deckbox.gxTile(ui); },
    go(ui) { const S = ui.state; DSUI.screens.deckbox.acts.buy(ui, S.dkSel | 0, ui.el.querySelector('.stage .gx-p.sel') || ui.el.querySelector('.stage .gx-go')); },
    buy(ui, i, node) { const S = ui.state, t = DSUI.screens.deckbox.tab(S), r = dkRows(S, t)[i]; if (!r) return; const no = m => { ui.emit('sfx', { name: 'no' }); ui.shake(1); if (m) ui.toast({ color: '#ff8a4c', cap: 'Deck Box', title: m }); };
      if (r.kind === 'task') return r.has ? ui.toast({ color: '#e9c46a', cap: 'Done', title: r.n, text: 'Its reward was paid when you finished it.' }) : no('Not done yet');
      if (r.has) { if (r.id === 'stakes') { ui.emit('sfx', { name: 'tab' }); return ui.show('stakes'); } if (r.id === 'oaths') return ui.toast({ color: '#e9c46a', cap: 'Oaths', title: 'Swear them on the land screen' }); return no(); }
      if (r.need != null) return no(/^beat-/.test(r.need) ? 'Beat the god first' : 'Buy ' + unl(r.need).n + ' first'); if (S.gold < r.cost) return no(GOLD + ' ' + (r.cost - S.gold) + ' short');
      if (r.kind === 'door' || r.kind === 'unl') S.unl = Object.assign({}, S.unl, { [r.id]: true });
      else if (r.kind === 'up') { S.ranks = S.ranks || {}; S.ranks[r.id] = r.rank + 1; }
      else S.bought = Object.assign({}, S.bought, { [r.id]: true });
      Object.assign(S, DSUI.charges(S)); ui.set({ gold: S.gold - r.cost }); ui.emit('act', { screen: 'deckbox', name: 'bought', arg: r.kind + ':' + r.id }); ui.emit('sfx', { name: 'buy', arg: r.kind });
      ui.burstAt(node, { n: r.kind === 'up' ? 18 : 44, color: '#e9c46a', power: r.kind === 'up' ? .7 : 1.1 });
      if (r.kind !== 'up') { ui.flash('#e9c46a', .2); ui.shake(1); const lb = ui.el.classList.contains('look-b'), pic = r.art.img ? ui.img(r.art.img) : lb ? `<span class="mk">${esc(r.art.mark)}</span>` : `<span class="dkm ${r.art.cls} on" style="width:100%;height:100%;font-size:6q">${r.art.mark}</span>`;
        const n = ui.pop(`<div class="grow">${lb ? `<div class="gx-pw">${pic}</div>` : `<div class="card t-m foil unl">${pic}</div>`}<div><div class="cap vi" style="letter-spacing:.3em">${r.kind === 'board' ? 'Yours to ride' : 'Unlocked'}</div><div class="disp chroma" style="font-size:5.4q">${esc(r.n)}</div><div class="f2" style="font-size:2.1q">${r.kind === 'board' ? 'Wear it in the Wardrobe.' : 'It works from your next run.'}</div></div></div>`, ui.beatMs() * 6);
        ui.burstAt(n, { n: 70, colors: lb ? ['#f0c24b', '#f2e6cb', '#e3b06a'] : ['#e9c46a', '#ffffff', '#b26bff', '#5ef2ff'], power: 1.3 }); }
      if (r.kind === 'board') ui.show('deckbox', { instant: true, replace: true, push: false }); else ui.refresh(); } },
  refund(ui) { const S = ui.state; if (DSUI.screens.deckbox.tab(S) !== 4) return; let back = 0; D().deck.forEach((u, i) => { for (let k = 0; k < ((S.ranks || {})[i] || 0); k++) back += u.costs[k]; }); if (!back) return ui.emit('sfx', { name: 'no' }); S.ranks = {}; Object.assign(S, DSUI.charges(S)); ui.set({ gold: S.gold + back }); ui.emit('act', { screen: 'deckbox', name: 'refund', arg: back }); ui.refresh(); },
  keys: { LB(ui) { DSUI.screens.deckbox.turn(ui, dkTabs(ui.state).length - 1); }, RB(ui) { DSUI.screens.deckbox.turn(ui, 1); }, Y(ui) { DSUI.screens.deckbox.refund(ui); }, X(ui) { DSUI.screens.deckbox.refund(ui); } },
  turn(ui, by) { const S = ui.state, n = dkTabs(S).length; S.dkTab = ((DSUI.screens.deckbox.tab(S)) + by) % n; S.dkSel = 0; ui.emit('sfx', { name: 'tab' }); ui.show('deckbox', { instant: true, replace: true, push: false }); } });

DSUI.css += QS(`
.f-tabs{position:absolute;display:flex;align-items:center;gap:.6q}
.f-tab{padding:1q 1.6q;font:600 1.5q/1 var(--f-num);letter-spacing:.18em;text-transform:uppercase;color:var(--fg2);box-shadow:inset 0 -.22q 0 transparent;white-space:nowrap}
.f-tab.on{color:var(--fg);box-shadow:inset 0 -.25q 0 var(--gold)}
.f-row{position:absolute;display:flex;justify-content:space-between;align-items:center;gap:2q;padding:0 2q 0 3.4q;cursor:pointer;outline:none;border-bottom:.1q solid rgba(233,196,106,.1);transition:background .15s}
.f-row .l{min-width:0}
.f-row .disp{font:700 2.6q/1 var(--f-disp);color:var(--fg);text-shadow:0 .2q 1q rgba(0,0,0,.6)}
.f-row .t{font:400 1.45q/1.2 var(--f-body);color:var(--fg2);margin-top:.5q;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-row .r{display:flex;align-items:center;gap:1.4q;font:600 2q/1 var(--f-num);white-space:nowrap;color:var(--gold);flex:none}
.f-row .r .mut{color:var(--fg3)}
.f-row.need .disp{color:var(--fg3)}
.f-row.done .disp{color:var(--gold)}
.f-row.foc{background:linear-gradient(90deg,rgba(233,196,106,.17),rgba(233,196,106,0))}
.f-row.foc::before{content:"";position:absolute;left:.9q;top:50%;width:1.1q;height:1.1q;margin-top:-.55q;transform:rotate(45deg);border:.25q solid var(--gold)}
.dsui.b .f-row.foc::before{box-shadow:0 0 1.2q .2q rgba(233,196,106,.55)}
.f-pips{display:flex;gap:.4q}.f-pips b{width:1.8q;height:.8q;background:#2a1f3d}.f-pips b.on{background:var(--gold);box-shadow:0 0 .6q rgba(233,196,106,.6)}
.f-prog{height:.8q;margin-top:2q;background:#2a1f3d;position:relative}.f-prog b{position:absolute;left:0;top:0;bottom:0;background:var(--gold)}
.f-txt{position:absolute;display:flex;align-items:center;padding:0 1.4q;font:700 2q/1.1 var(--f-disp);cursor:pointer;outline:none;border-bottom:.1q solid rgba(233,196,106,.1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.f-txt.foc{background:linear-gradient(90deg,rgba(233,196,106,.17),rgba(233,196,106,0));box-shadow:inset .3q 0 0 var(--gold)}
.f-nopic{position:absolute;left:8%;right:8%;top:12%;font:600 1.1q/1.4 var(--f-num);letter-spacing:.1em;text-align:center;text-transform:uppercase;color:var(--fg3)}
.f-sl{display:inline-flex;align-items:center;gap:1.2q}.f-sl i{width:18q;height:.5q;background:#2a1f3d;position:relative;display:block}.f-sl i b{position:absolute;left:0;top:0;bottom:0;background:var(--gold)}
.f-ctl{display:flex;align-items:center;gap:1.2q;margin-bottom:1.1q;font:400 1.9q/1.25 var(--f-body);color:var(--fg)}
`);

/* what the unlocks and the upgrade ranks give a run: its Redraws, Exiles and Chest Redraws. No Redraw or Exile before its unlock */
DSUI.charges = S => { const rk = n => (S.ranks || {})[D().deck.findIndex(u => u.n === n)] || 0, a = rk('Redraws'), b = rk('Exiles'), c = rk('Chest Redraw');
  return { redraws: own.has(S, 'redraw') ? 2 + (a >= 2) + (a >= 4) : 0, exiles: own.has(S, 'exile') ? 1 + (b >= 3) + (b >= 5) : 0, chestRedraws: (c >= 1) + (c >= 4) }; };

/* Records and Stakes: two plain ledgers behind their doors. What they hold is PROPOSED here until the Bible says (Records: no rule yet. Stakes: RUN-21). */
DSUI.ledger = (...a) => ledger(...a);       /* the game fills Records from the save (src/ui/dsui-bridge.js) */
/* side(S): {cap, rows: [[words, number]]} (or, from an older bridge, its HTML) */
const sideHTML = sd => typeof sd === 'string' ? sd : sd ? cb(esc(sd.cap), sd.rows.map(([a, b]) => tl(esc(a), esc(b))).join('')) : '';
const gxLines = more => `<div class="gx-lines">${(more || []).map(([a, b]) => `<div><span>${esc(a)}</span>${b ? `<b>${esc(b)}</b>` : ''}</div>`).join('')}</div>`;
/* Records and Stakes on the grid (owner 10 Dec 6:47 PM ET, page version 17 "grid4"): a title and the gold, big plates (name, a state in small caps, a line of words).
   Records: a land you can ride is a bright plate, a sealed land a dark one with how to break its seal; the picked land's window and its bests on the right, a page of
   numbers for the rest, and the side's totals as the last plate. Nothing to press. Stakes only explains: its plates take no tap, and "What it pays" stands in the panel.
   (Its old "Your highest" numbers were the kit's own stand-ins, the game keeps no such record, so the grid leaves them out, as the approved page did.) */
function ledgerList(id, rows, side, S) { const L = rows(S).slice(); if (id === 'records') { const sd = side(S); if (sd && typeof sd === 'object') L.push({ n: sd.cap, v: '', sub: sd.rows.slice(0, 3).map(([a, b]) => a + ' ' + b).join(' · '), more: sd.rows }); } return L; }
const WIN = '<div class="gx-win{u}"><i class="sun"></i><i class="d1"></i><i class="d2"></i></div>';
function ledgerDet(id, L, sel, ui) {
  if (id === 'stakes') { const r = L.find(x => x.n === 'What it pays'); if (!r) return ''; return `${WIN.replace('{u}', '')}<div class="gx-coin"><i></i><i></i><i></i></div>
    <div class="gx-meta"><span class="chip" style="--c:var(--lbU)">Stakes</span><span class="st">${esc(r.n)}</span></div><div class="gx-name">${esc(r.v.charAt(0).toUpperCase() + r.v.slice(1))}</div><p class="gx-text">${esc(r.sub)}</p>`; }
  const r = L[sel]; if (!r) return ''; const meta = chip => `<div class="gx-meta"><span class="chip" style="--c:var(--lbU)">${chip}</span><span class="st">${esc(r.v)}</span></div>`;
  if (sel < D().maps.length) return `<div class="gx-dl low">${WIN.replace('{u}', r.off ? ' unk' : '')}${meta('Land')}<div class="gx-name${r.off ? ' unk' : ''}">${esc(r.n)}</div>${r.off ? `<div class="gx-lines"><p>${esc(r.sub)}</p></div>` : gxLines(r.more)}</div>`;
  return `<div class="gx-dl bare">${meta('Records')}<div class="gx-name">${esc(r.n)}</div>${gxLines(r.more)}</div>`; }
function ledger(id, name, cap, rows, side) {
  DSUI.define(id, { name, group: 'Home', kind: 'menu', sky: skyMenu, look: 'b', back: backOr('title'),
    ...(id === 'stakes' ? { enter(ui) { if (this.look === 'b') gxEnter(ui); } } : gxHooks(id + 'Sel', () => {})),       /* Stakes has nothing to pick */
    parts: {
      gxl(S) { const L = ledgerList(id, rows, side, S); if (id === 'stakes') return gxPlateList(L.filter(r => r.n !== 'What it pays').map(r => ({ n: r.n, t: r.sub, low: r.v, flat: true })), '', -1);
        const sel = Math.max(0, Math.min(L.length - 1, S[id + 'Sel'] | 0)); S[id + 'Sel'] = sel;
        return gxPlateList(L.map(r => ({ n: r.n, t: r.sub, st: r.v, dim: r.off })), id + 'Sel', sel); },
      gxd(S, ui) { const L = ledgerList(id, rows, side, S); return ledgerDet(id, L, Math.max(0, Math.min(L.length - 1, S[id + 'Sel'] | 0)), ui); } },
    acts: { tile() {} },
    stage(S, ui) { if (this.look === 'b') return gxPlates(ui, { head: `<div class="gx-title">${esc(name)}</div>`, big: true, foot: ui.P('B', 'Back') });
      const L = rows(S), sel = Math.min(L.length - 1, S[id + 'Sel'] || 0);
      return `${head(cap, name)}${purse(S)}<div class="abs" style="left:6q;right:6q;top:20q;display:grid;grid-template-columns:1fr 1fr;gap:1.4q 3q">${L.map((r, i) => `<div class="rq rel" data-f ${i === sel ? 'data-first' : ''} data-id="${id}${i}" data-set="${J({ [id + 'Sel']: i })}" data-in style="padding:1.6q 2.4q;${r.off ? 'opacity:.5' : ''}"><div style="display:flex;justify-content:space-between;gap:2q;align-items:baseline"><span class="disp" style="font-size:2.9q">${esc(r.n)}</span><span class="num ${r.off ? 'mut' : 'gold'}" style="font-size:2.1q">${esc(r.v)}</span></div><div class="f2" style="font-size:1.9q;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.sub)}</div></div>`).join('')}</div>${foot(ui, [ui.P('B', 'Back')], true)}`; },
    comp(S) { if (this.look === 'b') return ''; const L = rows(S), r = L[Math.min(L.length - 1, S[id + 'Sel'] || 0)]; return cb(name, `<div class="disp gold" style="font-size:4.6q">${esc(r.n)}</div><p class="f2" style="font-size:2.3q">${esc(r.sub)}</p>`) + cb('', r.more.map(([a, b]) => tl(a, esc(b))).join('')) + sideHTML(side(S)); } }); }
/* Records (ECON-07): your bests on one page. Each map's best run by mode, each place's best combo and line, the Last Hand's best score, the tallies of the last 20 runs. Later the daily seed and your own ghost (STUDIO-10) */
const MODES = ['Easy', 'Medium', 'Hard'];
ledger('records', 'Records', 'Your bests, on one page', S => { const a = all(S), rows = D().maps.map((m, i) => { const o = own.map(S, i), lv = a ? 3 - (i > 5 ? 1 : 0) - (i > 2 ? 1 : 0) : (o ? 1 : 0);
    if (!o) return { off: true, n: '? ? ?', v: 'sealed', sub: i > 0 ? 'Beat ' + D().maps[i - 1].name + ' to break its seal.' : 'Sealed.', more: [['Best run', 'none yet']] };
    const run = k => k < lv ? (a ? (184200 - i * 17350 - k * 52000).toLocaleString('en-US') : '12,480') + ' · ' + (a ? 36 - i * 2 - k * 9 : 3) + ':' + String(12 + k * 7).padStart(2, '0') : 'not ridden';
    return { n: m.name, v: lv ? MODES[lv - 1] : 'not cleared', sub: 'Best run, by mode: ' + (a ? MODES.slice(0, lv).map((x, k) => x[0] + ' ' + run(k).split(' ·')[0]).join(' · ') : 'Easy 12,480'), more: MODES.map((x, k) => ['Best run · ' + x, run(k)]).concat([['Best combo in a place', (a ? 48220 - i * 3100 : 12480).toLocaleString('en-US')], ['Best line in a place', (a ? 9400 - i * 480 : 2200).toLocaleString('en-US')]]) }; });
  const last = [['Best combo, per place', a ? '80 places' : '3 places', [['The best combo and the best line of every place you have ridden', ''], ['Top place', a ? 'The Herald\'s Court' : 'The Four Graves']]], ['The Last Hand', a ? '412,600' : 'not reached', [['Best score', a ? '412,600' : 'none yet'], ['Reached on', 'Hard only']]], ['The last 20 runs', a ? '14 won' : '1 fell', [['Runs shown', a ? '20' : '1'], ['Won', a ? '14' : '0'], ['Fell', a ? '6' : '1'], ['Longest', a ? '36:00' : '3:39']]]];
  return rows.concat(last.map(([n, v, more]) => ({ n, v, sub: more.filter(m => m[1]).map(m => m[0] + ' ' + m[1]).join(' · ') || more[0][0], more }))); },
  S => ({ cap: 'All your rides', rows: [['Runs', all(S) ? '212' : '1'], ['Tribute banked in all', GOLD + ' ' + (all(S) ? '148,300' : '61')], ['Fusions made', all(S) ? '96' : '0']] }));
ledger('stakes', 'Stakes', 'More enemies, and more of everything they drop', S => [
  { n: 'It starts from the difficulty', v: 'at the start', sub: 'A harder difficulty begins a run with higher Stakes.', more: [['Hard', 'starts highest'], ['Easy', 'starts lowest']] },
  { n: 'It climbs as you ride', v: '+2% a minute', sub: 'Every minute you stay alive, the band plays for more.', more: [['Each minute', '+2%'], ['Enemies, at the most', 'six times']] },
  { n: 'A Wager Shrine', v: 'a jump', sub: 'Stake at the gold mark, land the one line, collect at the prize.', more: [['The hard line', 'the full jump'], ['The safer line', 'pays less'], ['On the Open Desert', '2 shrines']] },
  { n: 'A risk item', v: 'while you hold it', sub: 'Some items raise the Stakes for as long as they ride with you.', more: [['Lasts', 'while you hold it']] },
  { n: 'High Flow', v: 'while it lasts', sub: 'Keep the combo alive and the Stakes stay up.', more: [['Lasts', 'while the Flow is high']] },
  { n: 'What it pays', v: 'everything', sub: 'More XP, Tribute, drops, rarity and score, along with more enemies.', more: [['XP and Tribute', 'more'], ['Drops and rarity', 'more'], ['Score', 'more']] }],
  S => ({ cap: 'Your highest', rows: [['Easy', '×' + (all(S) ? '3.1' : '1.2')], ['Medium', all(S) ? '×4.0' : 'not ridden'], ['Hard', all(S) ? '×4.6' : 'not ridden']] }));

/* Options: the three tabs and rows the owner approved (UI-09). Every row is one the game reads. */
const OPT = [
  ['Controls', [['camSpeed', 'Camera speed', 'slider', 'How fast the camera turns, for the input you are using now.'], ['invert', 'Invert camera', ['Off', 'On'], 'Flips up and down on the camera.'], ['follow', 'Camera follow', ['Off', 'Smooth', 'Tight'], 'How closely the camera swings behind the card.'], ['vibe', 'Vibration', ['Off', 'On'], 'Controller rumble. Pads only.'], ['icons', 'Button icons', ['Automatic', 'Letters', 'Shapes', 'Positions'], 'Which marks the prompts show. Automatic follows the pad in your hand.'], ['assist', 'Riding assist', ['Off', 'On'], 'Touch only: the card steers a little toward rails and ramps.'], ['tHand', 'Touch hand', ['Right', 'Left'], 'Touch only: which thumb holds the buttons. Left swaps the two sides.'], ['tSize', 'Touch buttons', ['Small', 'Medium', 'Large'], 'Touch only: how big the buttons are.'], ['tStick', 'Touch stick', ['Floating', 'Fixed'], 'Touch only: floating puts the stick where your thumb lands. Fixed keeps it in the corner.']]],
  ['Sound', [['vMaster', 'Master', 'slider', 'Everything.'], ['vMusic', 'Music', 'slider', 'The band.'], ['vFx', 'Effects', 'slider', 'Battle, riding, the world and rewards together.'], ['vMenu', 'Menus', 'slider', 'Clicks, cards and the mouth.']]],
  ['Visual', [['gfx', 'Graphics', ['Low', 'Medium', 'High'], 'How much the world draws.'], ['fps', 'Frame rate', ['30', '60', '120'], '120 where the screen allows it.'], ['fov', 'Field of view', 'slider', 'How wide the camera sees.'], ['shake', 'Screen shake', ['Off', 'Low', 'Full'], 'How hard big hits move the camera.'], ['fxop', 'Effects', ['Auto', '100%', '75%', '50%', '25%'], 'Auto fades your summons\' effects as they pile up. Boss tells, warnings and rails never fade.'], ['dmg', 'Damage numbers', ['Off', 'On'], 'The numbers over enemies.'], ['marker', 'Player marker', ['Off', 'On'], 'A ring under your card in a crowd.'], ['reduce', 'Reduce motion', ['Off', 'On'], 'Calms pulses, flashes and screen changes.']]]
];
/* the guide on Options' right side: what each button does on the card, by touch or by pad */
const TOUCH_GUIDE = [['Left thumb', 'Steer, anywhere on the left. Sideways in the air spins.'], ['Right thumb', 'Drag the empty right side to look around.'], ['OLLIE', 'Hold to load the pop.'], ['FLIP', 'Flips the card.'], ['GRAB', 'Grab. Down and grab in the air is the Slam Drop.'], ['GRIND', 'Reads USE when something near answers it.'], ['BOOST', 'Spends the charge.'], ['SPECIAL', 'Shows only when it is ready.'], ['Tap a card', 'Peek at a summon or Sleeve in a run.']];
const PAD_GUIDE = [['A', 'Ollie (hold to load the pop)'], ['X', 'Flip'], ['B', 'Grab'], ['Y', 'Action when something answers, or Grind'], ['LB', 'Spin left'], ['RB', 'Spin right'], ['LT', 'Revert and manual'], ['RT', 'Boost'], ['MENU', 'Pause'], ['VIEW', 'Map and build']];
/* Options on the grid (owner 10 Dec 6:47 PM ET, page version 17 "grid4"): the three tabs; every setting a full-width row changed in place with its arrows (a slider is a
   ten-block bar and its number); the picked one on the right with its words and the guide. Back and Reset tab in the footer, no gold button. A tap on a row picks it,
   a tap on an arrow changes it; with a pad, left and right change the picked row and A steps it on */
const optRow = (S, [k, n, kind], i, sel) => { const v = S.opt[k], ar = (d, c) => `<s data-f data-id="o${k}${d < 0 ? '-' : '+'}" data-adj="${k}" data-set="${J({ oSel: i })}" data-act="${d < 0 ? 'dn' : 'up'}:${k}">${c}</s>`;
  return `<div class="gx-o${i === sel ? ' sel' : ''}" data-f ${i === sel ? 'data-first' : ''} data-id="o${k}" data-adj="${k}" data-set="${J({ oSel: i })}" data-act="step:${k}"><b>${n}</b><span>${ar(-1, '‹')}${kind === 'slider' ? gxBlocks(v / 100, 10, 'ob') + `<span class="ov">${v}</span>` : `<span class="ov">${kind[v]}</span>`}${ar(1, '›')}</span></div>`; };
const optG = (S, ui) => `<div class="gx nr pl op"><div class="gx-in">${gxTabs(ui, OPT.map(o => o[0]), S.oTab || 0, 'otab')}<div class="gx-grid gx-rows" data-part="gxl"></div><div class="gx-sb"><i></i></div>
  <div class="gx-det" data-part="gxd"></div><div class="gx-ft">${ui.P('B', 'Back')}${ui.P('Y', 'Reset tab')}</div></div></div>`;
DSUI.define('options', { name: 'Options', group: 'Home', kind: 'menu', over: true, look: 'b',
  ...gxHooks('oSel', () => {}),
  stage(S, ui) { if (this.look === 'b') return optG(S, ui); return `<div class="f-blur"></div>${head('Every row here changes the game', 'Options')}${ftabs(ui, OPT.map(o => o[0]), S.oTab || 0, 'left:6q;top:15.6q')}
    <div data-part="rows"></div><div class="abs" data-part="side" style="left:112q;top:22q;width:60q"></div>
    ${foot(ui, [ui.P('A', 'Change'), ui.P('Y', 'Reset tab'), ui.P('B', 'Back')], false)}`; },
  parts: {
    gxl(S) { const rows = OPT[S.oTab || 0][1], sel = Math.max(0, Math.min(rows.length - 1, S.oSel | 0)); S.oSel = sel; return rows.map((r, i) => optRow(S, r, i, sel)).join(''); },
    gxd(S, ui) { const tab = OPT[S.oTab || 0], r = tab[1][S.oSel | 0] || tab[1][0], touch = ui.pad === 'touch';
      return `<div class="gx-dl flow"><div class="gx-name">${r[1]}</div><p class="gx-text">${r[3]}</p><div class="gx-legend"><h6>${touch ? 'On the card · touch' : 'On the card'}</h6>${(touch ? TOUCH_GUIDE : PAD_GUIDE).map(([b, w]) => `<div>${touch ? `<b>${b}</b>` : `<i class="gk">${ui.g(b)}</i>`}<span>${w}</span></div>`).join('')}</div></div>`; },
    rows(S) { const rows = OPT[S.oTab || 0][1], top = 24, rh = Math.min(6.6, 62 / rows.length);
      return rows.map(([k, n, kind], i) => { const v = S.opt[k];
        return `<div class="f-row" data-f ${i === 0 ? 'data-first' : ''} data-id="o${k}" data-adj="${k}" data-set="${J({ oSel: i })}" data-act="step:${k}" style="left:6q;top:${top + i * rh}q;width:100q;height:${rh - .4}q"><div class="l"><div class="disp">${n}</div></div><div class="r num">${kind === 'slider' ? `<span class="f-sl"><i><b style="width:${v}%"></b></i><span style="min-width:3.4q;text-align:right">${v}</span></span>` : `<span class="mut">‹</span><span>${kind[v]}</span><span class="mut">›</span>`}</div></div>`; }).join(''); },
    side(S, ui) { const tab = OPT[S.oTab || 0], r = tab[1][S.oSel || 0] || tab[1][0];
      return `<div class="cap">${tab[0]}</div><div class="disp gold" style="font-size:4.6q;margin-top:.8q">${r[1]}</div><div class="f-info" style="font-size:1.8q;margin-top:1.2q">${r[3]}</div>
        <div class="cap" style="margin-top:3.4q;margin-bottom:1.4q">${ui.pad === 'touch' ? 'On the card · touch' : 'On the card'}</div>${ui.pad === 'touch' ? TOUCH_GUIDE.map(([b, t]) => `<div class="f-ctl"><span class="gold num" style="display:inline-block;min-width:13q;font-size:1.6q;letter-spacing:.08em">${b}</span><span>${t}</span></div>`).join('') : PAD_GUIDE.map(([b, t]) => `<div class="f-ctl">${ui.g(b)}<span>${t}</span></div>`).join('')}`; } },
  adjust(ui, k, dir) { const S = ui.state, row = OPT[S.oTab || 0][1].find(r => r[0] === k); if (!row) return;
    if (row[2] === 'slider') S.opt[k] = Math.max(0, Math.min(100, S.opt[k] + dir * 5)); else S.opt[k] = (S.opt[k] + dir + row[2].length) % row[2].length;
    if (k === 'reduce') ui.reduce(S.opt[k] === 1); ui.emit('act', { screen: 'options', name: 'set', arg: k + '=' + S.opt[k] }); },
  acts: { step(ui, k) { const O = DSUI.screens.options; if (O.look === 'b' && (ui._gxFresh || ui.pad === 'touch')) return; O.adjust(ui, k, 1); ui.refresh(); },       /* on the grid a tap on a row picks it; its arrows change it */
    dn(ui, k) { DSUI.screens.options.adjust(ui, k, -1); ui.refresh(); ui.emit('sfx', { name: 'tick' }); }, up(ui, k) { DSUI.screens.options.adjust(ui, k, 1); ui.refresh(); ui.emit('sfx', { name: 'tick' }); },
    otab(ui, i) { const S = ui.state; if (+i === (S.oTab || 0)) return; S.oTab = +i; S.oSel = 0; ui.emit('sfx', { name: 'tab' }); ui.show('options', { instant: true, replace: true, push: false }); } },
  comp(S) { if (this.look === 'b') return ''; const r = OPT[S.oTab || 0][1][S.oSel || 0] || OPT[S.oTab || 0][1][0]; return cb(OPT[S.oTab || 0][0], `<div class="disp gold" style="font-size:4.4q">${r[1]}</div><p class="f2" style="font-size:2.4q">${r[3]}</p>`) + cb('', `<p class="mut" style="font-size:2.1q;margin:0">Every row here changes the game. Rows the game does not read are not shown.</p>`); },
  keys: { LB(ui) { ui.state.oTab = ((ui.state.oTab || 0) + 2) % 3; ui.state.oSel = 0; ui.show('options', { instant: true, push: false }); }, RB(ui) { ui.state.oTab = ((ui.state.oTab || 0) + 1) % 3; ui.state.oSel = 0; ui.show('options', { instant: true, push: false }); },
    Y(ui) { const S = ui.state, D0 = S.optDef || DSUI.optDefaults();       /* Reset tab: the rows of this tab go back to the defaults (the game's own for this device, S.optDef), each one sent like a change so the game hears it */
      for (const [k] of OPT[S.oTab || 0][1]) if (D0[k] !== undefined && S.opt[k] !== D0[k]) { S.opt[k] = D0[k]; if (k === 'reduce') ui.reduce(D0[k] === 1); ui.emit('act', { screen: 'options', name: 'set', arg: k + '=' + D0[k] }); }
      ui.refresh(); } } });

/* ====================================================================== BEFORE THE RUN */
/* duelist select, "outlines that speak" (owner's yes 10 Dec 2:31 PM ET, page version 8; rules: block-cut-look-spec.md "Outlines that speak").
   The riders not yet yours stand against the setting sun in a strip of the card windows' banded sky, as outlines. The light that climbs an outline from the
   board up is how far its feat has come; the ones you can meet now stand big on the near dune with a 5-block meter, the rest small and paler on the far ridge,
   where they only point the way. Tap one and it speaks on one plate. A done feat is fully lit, bobs on the beat, wears a Ready tag, and its plate sells its use
   for gold with one button. The ones riding with you sit in a row of tiles under the strip. The header counts who rides, who is ready and who is close, never
   a total. No name and no colours until a rider is yours. The game fills S.cast (src/ui/dsui-map.js castFromSave); the gallery, with no save, shows every
   rider not yet yours far away. A god not beaten is not drawn at all. */
const OL = { x: 6, y: 14, w: 106, h: 31.6 };
const castOf = (S, d) => (own.duelist(S, d) ? { st: 'own', p: 1 } : S.cast ? S.cast[d.id] || null : d.group === 'god' ? null : { st: 'far', p: 0, step: 0, where: 'Waits in ' + String(d.map || '').replace(/^The /, 'the ') + '.' });
/* an outline: the dark rider, then its light in three hard bands (sunburn, gold, bone) up to p of its height. Each layer is a copy of the picture coloured by its
   own drop shadow: the copy sits one height above its layer and the shadow lands one height below, so the shape is exact whatever the picture */
const olFig = (ui, id, s, p) => { const pic = ui.img('d2-' + id), L = (h, c) => `<span class="ol-l ol-up" style="height:${h >= 1 ? 100 : (3 + h * 86).toFixed(1)}%;--s:${s}q;--c:${c}">${pic}</span>`;       /* the pictures are square, the rider from 3% to about 90% of the height */
  return `<span class="ol-l ol-k" style="height:100%;--s:${s}q">${pic}</span>` + (p > 0 ? L(p, '#e2683a') + L(p * .67, '#f0c24b') + L(p * .22, '#f2e6cb') : ''); };
const olBlocks = (p, n, cls) => `<span class="${cls}">${Array.from({ length: n }, (_, i) => `<b${i < Math.round(p * n) ? ' class="on"' : ''}></b>`).join('')}</span>`;
/* a tap on a tile or outline first only chooses it (the rider swaps, the plate speaks); a second tap, or A, does the thing. A pad's A acts at once */
const tapOnly = (ui, n) => ui.pad === 'touch' && !!n && !!n.dataset && ui.state._tapId === n.dataset.id && performance.now() - (ui.state._tapAt || 0) < 150;
function olRow(S, ui) { const DD = D().duelists, sel = S.dSelId || S.duelist, rows = DD.map(d => [d, castOf(S, d)]).filter(([, c]) => c);
  const ownL = rows.filter(([, c]) => c.st === 'own'), near = rows.filter(([, c]) => c.st === 'ready').concat(rows.filter(([, c]) => c.st === 'near').sort((a, b) => b[1].p - a[1].p)), far = rows.filter(([, c]) => c.st === 'far');
  const seen = S.castSeen, now = {}; rows.forEach(([d, c]) => { now[d.id] = c.st === 'ready' ? 3 : c.step || 0; }); S.castSeen = now;       /* after a run, a rider whose feat moved steps forward */
  const fig = (d, c, x, b, s, cls, k) => `<div class="ol-f ${cls}${seen && (seen[d.id] || 0) < now[d.id] ? ' stepped' : ''}" data-f ${d.id === sel ? 'data-first' : ''} data-id="d-${d.id}" data-set="${J({ dSelId: d.id })}"${c.st === 'ready' ? ` data-act="wake:${d.id}"` : ''} style="left:${x.toFixed(2)}q;bottom:${b.toFixed(2)}q;width:${s}q;height:${s}q;--dl:${k * 40}ms">${olFig(ui, d.id, s, c.p)}${c.st === 'ready' ? '<span class="rdy">Ready</span>' : cls.indexOf('near') >= 0 ? olBlocks(c.p, 5, 'bar') : ''}</div>`;
  const fs = far.length > 14 ? 7.6 : 9, step = far.length > 1 ? Math.min(fs * .78, (OL.w - 4 - fs) / (far.length - 1)) : 0, x0 = (OL.w - (step * (far.length - 1) + fs)) / 2;
  let t = '<i class="sun"></i><i class="d1"></i>';
  far.forEach(([d, c], j) => { t += fig(d, c, x0 + j * step, 7.4 + ((j * 37) % 9) * .2, fs, 'far', j); });
  t += '<i class="d2"></i>';
  const ns = Math.min(16.5, (OL.w - 6) / Math.max(1, near.length) - 3), gap = (OL.w - near.length * ns) / (near.length + 1);
  near.forEach(([d, c], j) => { t += fig(d, c, gap + j * (ns + gap), 2.8, ns, 'near' + (c.st === 'ready' ? ' ready' : ''), 6 + j * 2); });
  const n = ownL.length, cols = n <= 18 ? 6 : Math.ceil(n / 3), ts = n <= 18 ? 9 : Math.max(4, (60 + 1.2) / cols - 1.2);
  const tiles = ownL.map(([d], k) => `<div class="ol-o" data-f ${d.id === sel ? 'data-first' : ''} data-id="d-${d.id}" data-set="${J({ dSelId: d.id })}" data-act="pick:${d.id}" style="--t:${ts.toFixed(2)}q;--dl:${k * 25}ms">${ui.img('d2-' + d.id)}</div>`).join('');
  return `<div class="ol-ridge" data-deal style="--d:1;left:${OL.x}q;top:${OL.y}q;width:${OL.w}q;height:${OL.h}q">${t}</div>
    <div class="abs cap ol-cap" data-deal style="--d:2;left:6q;top:${OL.y + OL.h + 2.4}q">Riding with you</div>
    <div class="ol-own" data-deal style="--d:2;left:6q;top:${OL.y + OL.h + 5.8}q;width:60q">${tiles}</div>`; }
/* character select (owner's yes 11 Dec 1:53 PM ET, "Character select, screen 3"): the world behind with no panel, the runner you picked big on the sand (the game's own live rider, three-quarter, with the idle sway),
   one column of the runners you have, and one plate: name, title, the line, the kit. "Who waits in the dark" opens the outlines strip below (the approved 10 Dec screen) and B comes back here. */
const CSTEPS = ['Duelist', 'Map'];
const csSteps = cur => `<div class="ux-steps" data-deal style="--d:0">${CSTEPS.map((n, i) => (i ? '<i></i>' : '') + `<span${i === cur ? ' class="on"' : ''}>${n}</span>`).join('')}</div>`;
const csKit = d => { const m = hasMain(d) ? mainOf(d) : null; return [d.el && d.el !== 'every element' ? d.el : '', m ? 'Main · ' + m.n : ''].filter(Boolean).join(' · '); };
const csLine = d => d.group === 'god' ? 'A Court god rides as your duelist and starts a run with its own God summon.' : d.id === 'wend' ? 'He has no line. He is you.' : d.id === 'senna' ? 'The second starter. The same coin ladder and boards as Wend, her own look and her own mouth.' : d.line ? '\u201c' + d.line + '\u201d' : '';
/* duelist select (owner's tap 12 Dec 9:36 AM ET "Yes, build it", mock-up https://claude.ai/artifact/5i1aswpJhrBcWUDcbTd5ZT, after Megabonk's character select):
   a grid on the left of every duelist in the cast order. Yours in the sunset window; a rival not yet yours is its dark shape; a secret duelist not yet yours is a sealed
   tile with no face and no name; a Court god is not drawn until it is yours. No totals. The panel on the right: name, title, element; yours adds the main summon and the
   Outfit and Board rows as two-colour chips (the colours are read off each look's own picture), a rival adds its steps from the save, a secret only the game's hint */
const csList = S => D().duelists.filter(d => d.group !== 'god' || own.duelist(S, d));
const csCol = (S, ui) => {
  const sel = S.dSelId || S.duelist, roster = csList(S);
  const open = roster.some(d => d.group === 'secret' && own.duelist(S, d));
  return roster.map(d => {
    const o = own.duelist(S, d), sealed = !o && d.group === 'secret';
    const art = sealed ? '<i class="cs-seal"></i>' : `<img src="assets/portraits/${esc(d.id)}.png" alt="" class="bust${o ? '' : ' gx-dim'}">`;
    return `<div class="gx-t cs-t cs-${esc(d.group)}${o ? ' fd' : ''}${sealed ? ' cs-unseen' : ''}${!open && sealed ? ' cs-small' : ''}${d.id === sel ? ' sel' : ''}" data-f ${d.id === sel ? 'data-first' : ''} data-id="d-${d.id}" data-set="${J({ dSelId: d.id })}"${o ? ` data-act="pick:${d.id}"` : ''} aria-label="${sealed ? 'Secret duelist' : esc(d.name)}"><span class="w"></span>${art}<u class="ux-cap">${sealed ? '?' : esc(d.name)}</u></div>`;
  }).join('');
};
/* a chip's two colours, read once from its picture when the picture has drawn (tick); until then the rarity colour */
const CHIPC = new Map();
function chipRead(img) { try { const c = chipRead.cv || (chipRead.cv = document.createElement('canvas')); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, 24, 24); x.drawImage(img, 0, 0, 24, 24);
  const p = x.getImageData(0, 0, 24, 24).data, B = new Map(); for (let i = 0; i < p.length; i += 4) { if (p[i + 3] < 200) continue; const k = (p[i] >> 4) << 8 | (p[i + 1] >> 4) << 4 | (p[i + 2] >> 4), b = B.get(k) || [0, 0, 0, 0]; b[0]++; b[1] += p[i]; b[2] += p[i + 1]; b[3] += p[i + 2]; B.set(k, b); }
  const L = [...B.values()].map(b => { const r = b[1] / b[0], g = b[2] / b[0], u = b[3] / b[0], mx = Math.max(r, g, u), mn = Math.min(r, g, u); return { c: [r, g, u], w: b[0] * (.3 + (mx ? (mx - mn) / mx : 0) * mx / 255) }; }).sort((a, b) => b.w - a.w);
  if (!L.length) return null; const a = L[0].c, far = L.find(e => Math.hypot(e.c[0] - a[0], e.c[1] - a[1], e.c[2] - a[2]) > 70) || L[1] || L[0], hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  return [hex(a), hex(far.c)]; } catch (e) { return null; } }
// Two starters, sixteen rivals, an expandable row of secret seals and any
// earned gods. Fit by roster state. Screen resizing is entirely CSS-driven.
function gridFit(ui) {
  const g = ui.el.querySelector('.stage .cs-g');
  if (!g || g._cards===g.firstElementChild) return;
  g._cards=g.firstElementChild;
  g.classList.toggle('has-gods',!!g.querySelector('.cs-god'));
  g.classList.toggle('has-secret',!g.querySelector('.cs-small'));
}
function chipTick(ui) { if (ui._csChips === 0) return; let left = 0; ui.el.querySelectorAll('.stage .cs-chip img').forEach(im => { const id = im.dataset.art, ch = im.parentNode; if (ch.dataset.c) return;
  const have = CHIPC.get(id); if (have) { ch.style.setProperty('--c1', have[0]); ch.style.setProperty('--c2', have[1]); ch.dataset.c = '1'; return; }
  if (!im.complete || im.naturalWidth < 8) { left++; return; } const c = chipRead(im); if (c) { CHIPC.set(id, c); ch.style.setProperty('--c1', c[0]); ch.style.setProperty('--c2', c[1]); } ch.dataset.c = '1'; }); ui._csChips = left; }
const csLooks = (S, d) => { const ws = (S.suit && S.suit[d.id]) || 0, wb = (S.board && S.board[d.id]) || 0, last = d.suits.length - 1;
  const suits = d.suits.map((x, i) => { const o = own.suit(S, d, i), er = !o && i !== last && own.suitEarned(S, d, i), p = own.suitPrice(S, d, i);
    return { k: 's', i, id: x.id, n: x.n, o, er, on: i === ws, col: i ? TIERCOL[x.tier] || '#ff5fae' : '#f2e6cb', tier: i === last ? 'Master skin' : i ? (x.tier ? x.tier[0].toUpperCase() + x.tier.slice(1) + ' outfit' : 'Outfit') : 'Base look',
      say: o ? (i === ws ? 'Wearing it.' : 'Yours. Tap to wear it.') : er ? 'Earned. Yours for ' + GOLD + ' ' + p.toLocaleString('en-US') + ' Tribute: tap to buy.' : i === last ? 'Opens when you own every other outfit and all ten boards.' : 'Win ' + i + ' run' + (i > 1 ? 's' : '') + ' as ' + d.name + ' to earn it.' }; });
  const boards = d.boards.map((b, k) => { const o = own.board(S, d, k), er = !o && isEarned(S, d, k);
    return { k: 'b', i: k, id: 'board:' + b.id, n: b.n, o, er, on: k === wb, col: RCOL[b.r], tier: RN[b.r] + ' board',
      say: o ? (k === wb ? 'Riding it.' : 'Yours. Tap to ride it.') : er ? 'Earned. It waits in the Deck Box: ' + GOLD + ' ' + b.coins + ' Tribute.' : 'Earn it: ' + b.earn }; });
  return { suits, boards }; };
const csChip = (ui, c, foc) => `<div class="cs-chip${c.o ? '' : c.er ? ' er' : ' no'}${c.on ? ' on' : ''}" data-f data-id="cs-${c.k}${c.i}" data-set="${J({ csF: c.k + c.i })}" data-act="${c.k === 's' ? 'suit' : 'board'}:${c.i}" style="--c1:${c.col};--c2:#4a4560" title="${esc(c.n)}">${ui.img(c.id, '', 'cs-src')}${c.o || c.er ? '' : '<i class="cs-lock"></i>'}</div>`;
const csPlate = (S, ui) => { const d = duelist(S.dInfo || S.dSelId || S.duelist), o = own.duelist(S, d), sealed = !o && d.group === 'secret', c = castOf(S, d) || {}, elc = EL[String(d.el).toLowerCase()] || 'var(--lbG)';
  const head = `<div class="cs-hd"><div class="cs-nm"><div class="ux-pname">${sealed ? '? ? ?' : esc(d.name)}</div><div class="ux-ptitle">${sealed ? 'A secret duelist' : esc(d.title || '')}</div></div>${sealed ? '' : d.el && d.el !== 'every element' ? `<span class="cs-el" style="--c:${elc}"><i></i>${esc(d.el)}</span>` : '<span class="cs-el" style="--c:#f2e6cb"><i></i>Every element</span>'}</div>`;
  if (sealed) return head + `<div class="cs-box cs-hint">${esc(c.where || 'Hidden somewhere. Its two duelists know where.')}</div><p class="cs-say mut">No name, no face and no outfits until you find them.</p>`;
  if (!o) { const bar = p => `<span class="cs-bar"><i style="width:${Math.round((p || 0) * 100)}%"></i></span>`;
    const step1 = c.st === 'near' ? `<div class="cs-step"><b class="cs-box1"></b><div><div>${esc(c.task)}</div><div class="cs-prog">${bar(c.p)}<span>Step ${c.step} of ${c.steps}</span></div></div></div>`
      : c.st === 'ready' ? `<div class="cs-step done"><b class="cs-box1"></b><div>${esc(c.where || (c.god ? 'Beaten in the Court.' : 'Beaten at their ring.'))}</div></div>`
      : `<div class="cs-step"><b class="cs-box1"></b><div><div>${esc(String(c.where || '').replace(new RegExp('^' + d.name + '\\. '), ''))}</div>${c.count ? `<div class="cs-prog">${bar(c.p)}<span>${esc(c.count)}</span></div>` : ''}</div></div>`;
    const wake = c.st === 'ready' ? `<div class="ux-b pri cs-wake" data-f data-id="ol-go" data-act="wake:${d.id}">Wake ${esc(d.name)} · ${GOLD} ${(c.price || 0).toLocaleString('en-US')}</div>` : `<div class="cs-step"><b class="cs-box1"></b><div>Wake ${esc(d.name)} with Tribute.</div></div>`;
    return head + `<div class="cs-lab">To ride with ${esc(d.name)}</div>${step1}${wake}${d.line ? `<blockquote class="cs-voice">“${esc(d.line)}”</blockquote>` : ''}${d.passive ? `<p class="cs-say mut">${esc(d.passive)}</p>` : ''}`; }
  const m = hasMain(d) ? mainOf(d) : null, sm = m && summon(m.n), L = csLooks(S, d), f = String(S.csF || ''), fl = f[0] === 'b' ? L.boards : L.suits, fc = fl[+f.slice(1)] || L.suits.find(x => x.on) || L.suits[0];
  const ws = L.suits.find(x => x.on) || L.suits[0], wb = L.boards.find(x => x.on) || L.boards[0];
  const kit = DSUI.starterStyle && DSUI.starterStyle[d.id];
  const move = line => {
    const i = line.indexOf(': '), body = line.slice(i+2);
    return `<div class="cs-skill"><strong>${esc(line.slice(0,i))}</strong><span>${esc(body.charAt(0).toUpperCase()+body.slice(1))}</span></div>`;
  };
  const attack = d.id === 'senna' ? 'Marks enemies for your summons.' : sm ? sm.t.replace(/[.]$/, '') + '.' : '';
  return head + (m ? `<div class="cs-box cs-main"><div class="cs-flight">${ui.img(m.ids[0], '', 'cs-mi')}</div><div><div class="cs-ml">Main summon<b>${esc(m.n)}</b></div>${attack ? `<div class="cs-mt">${esc(attack)}</div>` : ''}</div></div>` : '')
    + (kit ? `<div class="cs-skills">${move(kit.trait)}${move(kit.passive)}</div>` : '')
    + `<div class="cs-row"><div class="cs-lab"><span>Outfit</span><em style="color:${ws.col}">${esc(ws.n)}</em></div><div class="cs-chips">${L.suits.map(x => csChip(ui, x)).join('')}</div></div>`
    + `<div class="cs-row"><div class="cs-lab"><span>Board</span><em style="color:${wb.col}">${esc(wb.n)}</em></div><div class="cs-chips">${L.boards.map(x => csChip(ui, x)).join('')}</div></div>`
    + `<p class="cs-say"><b>${esc(fc.n)}</b> · ${fc.tier.toLowerCase() === fc.n.toLowerCase() ? '' : esc(fc.tier) + '. '}${esc(fc.say)}</p>`; };       /* a look named for its kind (the Base look) says it once */
DSUI.define('duelist', { name: 'Duelist select', group: 'Before the run', kind: 'menu', over: true, look: 'b', front: 'duel', bpm: DBEAT,
  back(ui) { if (ui.state.dDark) { ui.state.dDark = false; ui.show('duelist', { push: false, instant: true }); } else ui.show('title'); },
  mouth: S => mouthOf(S, S.duelist),
  warm: S => { const d = duelist(S.dSelId || S.duelist); if (d.group === 'secret' && !own.duelist(S, d)) return []; return [mouthOf(S, d.id)].concat(own.duelist(S, d) ? d.suits.map(x => x.id).concat(d.boards.map(b => 'board:' + b.id)) : []); },
  tick(ui) { if (!ui.state.dDark) { chipTick(ui); gridFit(ui); } },
  enter(ui) { ui._csChips = -1; },
  stage(S, ui) { S.dInfo = S.dSelId || S.duelist;
    if (!S.dDark) { const d = duelist(S.dInfo), o = own.door(S, 'wardrobe');
      return `<div class="ux cast"><div class="ux-shade"></div><div class="ux-in"><div data-part="head"></div><div class="cs-g" data-part="col" data-deal style="--d:1"></div>
        <div class="ux-plate cs-plate" data-part="info" data-deal style="--d:3"></div><div data-part="hero"></div>
        <div class="ux-ft" data-part="foot"></div></div></div>`; }
    return `<div class="ux"><div class="ux-shade" style="background:linear-gradient(rgba(23,19,42,.78),rgba(23,19,42,.45) 70%,rgba(23,19,42,.2))"></div></div><div class="abs" data-part="head" data-deal style="--d:0;left:6q;top:4.4q"></div>${olRow(S, ui)}
    <div class="f-silhouette" data-part="hero" style="left:121q;top:28q;width:36q;height:58q"></div>
    <div class="abs ol-plate" data-part="info" data-deal style="--d:3;left:68q;top:${OL.y + OL.h + 3}q;width:46q"></div>
    <div data-part="foot">${DSUI.screens.duelist.parts.foot(S, ui)}</div>`; },
  /* a new rider of yours rides in from the left once the old one has ridden out (main.js frontCam), so the plate changes after the landing; an outline speaks at once */
  moved(ui, n) { const S = ui.state; if (n && n.dataset) { S._tapId = n.dataset.id; S._tapAt = performance.now(); }
    if (!S.dDark) { const f = n && n.dataset && n.dataset.id || ''; if (/^cs-[sb]\d/.test(f)) { ui.refresh('info'); return; } }
    if (!S.dDark) ui.el.querySelectorAll('.cs-g .gx-t').forEach(t => t.classList.toggle('sel', t.dataset.id === 'd-' + (S.dSelId || S.duelist)));
    if (S.dInfo === (S.dSelId || S.duelist)) return; const d = duelist(S.dSelId || S.duelist), c = castOf(S, d);
    if (ui.el.classList.contains('roster-live') || !c || c.st !== 'own') { S.dInfo = d.id; ui.refresh('info'); ui.refresh('hero'); ui.refresh('foot'); return; }
    ui.after(ui.el.classList.contains('reduce') ? 0 : 560, () => { const now = S.dSelId || S.duelist; if (S.dInfo === now) return; S.dInfo = now; ui.refresh('info'); ui.refresh('hero'); ui.refresh('foot'); }); },
  parts: {
    foot(S, ui) { const d = duelist(S.dInfo || S.dSelId || S.duelist), o = own.duelist(S, d); if (!S.dDark) return `<div class="ux-b" data-f data-id="cs-back" data-act="back">Back</div>${o ? `<div class="ux-b pri" data-f data-id="cs-go" data-act="ride">Ride as ${esc(d.name)}</div>` : ''}`; return dealt(foot(ui, [o ? ui.P('A', 'Ride') : '', o && own.door(S, 'wardrobe') ? ui.P('Y', 'Wardrobe') : '', ui.P('B', 'Back')], false), 5); },
    col: csCol,
    head(S) { if (!S.dDark) return csSteps(0);       /* no count (owner 12 Dec 9:37 AM ET: "not needed") */
      const C = D().duelists.map(d => castOf(S, d)).filter(Boolean), n = C.filter(c => c.st === 'own').length, r = C.filter(c => c.st === 'ready').length, c = C.filter(x => x.st === 'near').length;
      return `<div class="cap">Choose your duelist</div><div class="ol-count">${n} riding with you${r ? ' · ' + r + ' ready to join' : ''}${c ? ' · ' + c + ' close' : ''}</div>`; },
    /* the live rider of yours stands in the world; one not yet yours is its outline here, with the same light, a gold rim and a slow sway */
    hero(S, ui) { if (!S.dDark) { const d = duelist(S.dInfo || S.dSelId || S.duelist); if (!own.duelist(S,d) && d.group === 'secret') return DSUI.sealedCard || ''; return own.duelist(S, d) || d.group === 'god' ? '' : `<div class="cs-big">${ui.imgBig('d2-' + d.id, '', 'gx-sil')}</div>`; } const d = duelist(S.dInfo || S.dSelId || S.duelist), c = castOf(S, d); return !c || c.st === 'own' ? '' : `<div class="ol-big${c.st === 'ready' ? ' ready' : ''}"><div class="ol-f big">${olFig(ui, d.id, 58, c.p)}</div></div>`; },
    info(S, ui) { if (!S.dDark) return csPlate(S, ui); const d = duelist(S.dInfo || S.dSelId || S.duelist), c = castOf(S, d); if (!c) return '';
      const said = d.line ? `<div class="line">“${esc(d.line)}”</div>` : '';
      if (c.st === 'own') { const m = hasMain(d) ? mainOf(d) : null, elc = EL[d.el] || 'var(--gold)';
        const line = d.group === 'god' ? 'A Court god rides as your duelist and starts a run with its own God summon.' : d.id === 'wend' ? '<i>He has no line. He is you.</i>' : d.id === 'senna' ? '<i>The second starter. The same coin ladder and boards as Wend, her own look and her own mouth.</i>' : `<i>“${esc(d.line || '')}”</i>`;
        return `<div class="ol-say own"><div class="who">Riding with you</div><div style="display:flex;align-items:baseline;gap:1.6q;flex-wrap:wrap"><span class="f-name">${esc(d.name)}</span><span class="f-sub">${esc(d.title)}</span></div>
          <div style="display:flex;gap:2.2q;align-items:center;flex-wrap:wrap;margin:1.2q 0 .9q">${d.el && d.el !== 'every element' ? `<span class="f-chip" style="color:${elc}"><i class="f-dia" style="background:${elc}"></i>${esc(d.el)}</span>` : ''}${m ? `<span class="f-chip" style="color:var(--violet)">Main · ${esc(m.n)}</span>` : ''}</div>
          <div class="task">${line}</div></div>`; }
      if (c.st === 'ready') { const short = (S.gold || 0) < c.price;
        return `<div class="ol-say"><div class="who">Feat done</div>${said}<div class="task">${c.god ? 'Beaten in the Court.' : 'Beaten at their ring.'} Their use is for sale.</div>${olBlocks(1, 10, 'pb')}
          <div class="go${short ? ' short' : ''}" data-f data-id="ol-go" data-act="wake:${d.id}">Wake · ${GOLD} ${c.price.toLocaleString('en-US')}</div>${short ? `<div class="num" style="margin-top:1q">You have ${GOLD} ${(S.gold || 0).toLocaleString('en-US')}</div>` : ''}</div>`; }
      if (c.st === 'near') return `<div class="ol-say"><div class="who">${esc(c.at)}</div>${said}<div class="task">${esc(c.task)}</div>${olBlocks(c.p, 10, 'pb')}<div class="num">Step ${c.step} of ${c.steps}</div></div>`;
      return `<div class="ol-say"><div class="who">Not met yet</div><div class="task">${esc(c.where)}</div></div>`; } },
  acts: {
    dark(ui) { ui.state.dDark = true; ui.show('duelist', { push: false, instant: true }); },
    ride(ui) { const S = ui.state, id = S.dSelId || S.duelist; DSUI.screens.duelist.acts.pick(ui, id); },
    ward(ui) { DSUI.screens.duelist.keys.Y(ui); },
    back(ui) { DSUI.screens.duelist.back(ui); },
    pick(ui, id, n) { if (tapOnly(ui, n) || (n && n.dataset && /^d-/.test(n.dataset.id) && ui.state._tapId === n.dataset.id && performance.now() - (ui.state._tapAt || 0) < 150)) return;       /* a click or tap on a tile only chooses it (the panel shows its looks); a second one, A, or Ride goes on */ const S = ui.state, d = duelist(id); if (!own.duelist(S, d)) { ui.emit('sfx', { name: 'no' }); return; } S.duelist = id; S.load = null; S.dDark = false; S.csF = ''; ui.show('map', { mouth: mouthOf(S, id) }); },
    /* a chip: yours is worn at once, an earned outfit is bought then worn (the bridge), anything else only speaks on the panel (no toast over the grid) */
    suit(ui, i) { const S = ui.state, d = duelist(S.dSelId || S.duelist); S.duelist = d.id; S.csF = 's' + i; if (own.suit(S, d, +i) || (+i !== d.suits.length - 1 && own.suitEarned(S, d, +i))) DSUI.screens.looks.acts.suit(ui, +i); else ui.emit('sfx', { name: 'no' }); ui.refresh('info'); },
    board(ui, k) { const S = ui.state, d = duelist(S.dSelId || S.duelist); S.duelist = d.id; S.csF = 'b' + k; if (own.board(S, d, +k)) DSUI.screens.looks.acts.board(ui, +k); else ui.emit('sfx', { name: 'no' }); ui.refresh('info'); },
    /* a done feat: its use is bought for gold here (the god's in the Deck Box too). The bridge copies it into the save when it hears woke */
    wake(ui, id, n) { if (n && n.dataset && n.dataset.id !== 'ol-go' && tapOnly(ui, n)) return;       /* the plate's Wake button acts on the first tap (only an outline's first tap just selects it) */ const S = ui.state, d = duelist(id), c = castOf(S, d); if (!c || c.st !== 'ready') return;
      if ((S.gold || 0) < c.price) { ui.emit('sfx', { name: 'no' }); ui.shake(1); ui.toast({ color: '#ff8a4c', cap: 'Duelist', title: GOLD + ' ' + (c.price - (S.gold || 0)).toLocaleString('en-US') + ' short' }); return; }
      S.unl = Object.assign({}, S.unl, { [(c.god ? 'god-' : 'duel-') + id]: true }); if (S.cast) S.cast = Object.assign({}, S.cast, { [id]: { st: 'own', p: 1 } });
      ui.set({ gold: S.gold - c.price }); ui.emit('act', { screen: 'duelist', name: 'woke', arg: id }); ui.emit('sfx', { name: 'buy', arg: 'duelist' });
      S.dSelId = S.dInfo = id; ui.show('duelist', { push: false, instant: true }); ui.flash('#e9c46a', .2);
      const t = ui.el.querySelector('.cs-g [data-id="d-' + id + '"]') || ui.el.querySelector('.ol-o[data-id="d-' + id + '"]'); if (t) ui.burstAt(t, { n: 44, color: '#e9c46a', power: 1.1 });
      ui.toast({ color: '#e9c46a', art: 'd2-' + id, cap: 'Rides with you', title: d.name, big: true, burst: 24 }); } },
  keys: { Y(ui) { const S = ui.state, d = duelist(S.dSelId || S.duelist); if (own.door(S, 'wardrobe') && own.duelist(S, d)) { S.duelist = d.id; ui.show('looks'); } } } });

/* board and outfit (owner's yes 11 Dec 1:00 PM ET, "Board, outfit and map, screen 4 of the start"): the same layout as character select. The runner stays big on the sand; the choices are one column of 92 windows
   (WORN or the price under each, not yours = a dark shape); one plate (chip, name, rarity and price, how to get it); the gold button moves on, or buys an earned outfit. Picking one that is yours wears it at once. */
const wardPick = kind => { const board = kind === 'board', next = board ? 'outfit' : 'map';
  const L = S => { S.wTab = board ? 1 : 0; return gxWard(S); };
  const worn = S => { const d = duelist(S.duelist); return ((board ? S.board : S.suit) || {})[d.id] | 0; };
  const sel = S => { const n = L(S).length; return Math.max(0, Math.min(n - 1, S.wSel | 0)); };
  const owned = (S, i) => { const d = duelist(S.duelist); return board ? own.board(S, d, i) : own.suit(S, d, i); };
  DSUI.define(kind, { name: board ? 'Board' : 'Outfit', group: 'Before the run', kind: 'menu', over: true, look: 'b', front: 'duel', bpm: DBEAT,
    back(ui) { ui.show(board ? 'duelist' : 'board', { push: false }); },
    warm: S => board ? duelist(S.duelist).suits.map(x => x.id) : [],
    stage(S, ui) { if (S._wFor !== kind + S.duelist) { S._wFor = kind + S.duelist; S.wSel = worn(S); }
      return `<div class="ux"><div class="ux-shade"></div><div class="ux-in"><div data-part="head"></div><div class="ux-col" data-part="col" data-deal style="--d:1"></div><div class="ux-plate" data-part="info" data-deal style="--d:3"></div>
        <div class="ux-ft" data-part="ft" data-deal style="--d:5"></div></div></div>`; },
    moved(ui) { const S = ui.state, i = sel(S); if (owned(S, i) && i !== worn(S)) DSUI.screens.looks.acts[board ? 'board' : 'suit'](ui, i); },
    parts: {
      head(S) { const n = L(S).filter(e => e.lit).length; return `${csSteps(board ? 1 : 2)}<div class="ux-count" data-deal style="--d:0"><b>${n}</b>&nbsp;${board ? 'BOARD' : 'OUTFIT'}${n === 1 ? '' : 'S'} YOURS</div>`; },
      col(S, ui) { const l = L(S), w = worn(S), c = sel(S); return l.map((e, i) => gxTile(ui, e, i, c, 'wSel').replace(/<\/div>$/, `<u class="ux-cap">${esc(e.n)}</u></div>`)).join(''); },
      info(S) { const e = L(S)[sel(S)]; if (!e) return ''; const o = owned(S, sel(S));
        return `<div class="who"><b>${o ? 'YOURS' : e.er ? 'EARNED' : 'NOT YET YOURS'}</b></div><div class="ux-pname">${esc(e.n)}</div><div class="ux-ptitle">${esc(e.st)}</div><p class="ux-pline" style="font-style:normal">${esc(e.t || '')}</p>`; },
      ft(S) { const e = L(S)[sel(S)] || {}, buy = !board && /^Buy/.test(e.go || '');
        return `<div class="ux-b" data-f data-id="w-back" data-act="back">Back</div>${buy ? `<div class="ux-b pri" data-f data-id="w-go" data-act="buy">${esc(e.go)}</div>` : `<div class="ux-b pri" data-f data-id="w-go" data-act="next">Choose ${next}</div>`}`; } },
    acts: { tile(ui) { }, back(ui) { DSUI.screens[kind].back(ui); }, next(ui) { ui.show(next); }, buy(ui) { DSUI.screens.looks.acts.suit(ui, sel(ui.state)); } } }); };
wardPick('board'); wardPick('outfit');

function mapFace(m, t) { const P = DSUI.getSky('map:' + m.id + ':' + t), sk = P.sky, n = sk.length; let stops = []; sk.forEach((c, i) => { stops.push(`${c} ${Math.round(i / n * 62)}%`, `${c} ${Math.round((i + 1) / n * 62)}%`); });
  return `background:linear-gradient(180deg,${stops.join(',')},${P.ridge} 62%,${P.ridge} 66%,${P.ground[1]} 66%,${P.ground[3]} 100%)`; }
/* land select: the vista from 8 m up behind eight land cards that all fit the width, the difficulty row with its time-of-day pips under them, and who waits there on the right */
const LAND = { x: 6, top: 10, g: 1.2, h: 43 }; LAND.w = (177.78 - 12 - 7 * LAND.g) / 8;
/* a land's window in the block-cut look: the map's own sky at the chosen time of day in five rippling bands (DSUI.look.drawDusk), its sun, its ridge and its ground */
const landPal = (m, t) => { const P = DSUI.getSky('map:' + m.id + ':' + t), c = P.skyC; return { bands: [c[1], c[2], c[3], c[4], c[5]], ridge: P.ridge, ground: P.ground[2], sun: P.disc, rim: P.rim }; };
DSUI.define('map', { name: 'Map and difficulty', group: 'Before the run', kind: 'menu', over: true, look: 'b', front: 'land', back: backOr('duelist'), bpm: DBEAT,
  tab: S => (own.door(S, 'oaths') ? S.mTab || 0 : 0),
  stage(S, ui) { const oa = DSUI.screens.map.tab(S) === 1;
    return `<div class="ux journey"><div class="ux-shade"></div><div class="ux-in">${csSteps(1)}<div class="ux-gold" data-deal style="--d:0;right:${own.door(S, 'oaths') ? 150 : 32}u">${gxGold(S)}</div>
    ${own.door(S, 'oaths') ? `<div style="position:absolute;right:32u;top:16u;pointer-events:auto">${tabsRow(ui, ['Maps', 'Oaths'], this.tab(S), 'position:static')}</div>` : ''}
    ${oa ? '' : '<div class="ux-mapl"><div class="ux-lands" data-part="cards"></div><div class="ux-wait" data-part="wait"></div></div><div class="ux-det" data-part="lower"></div>'}
    ${oa ? '<div data-part="lower"></div>' : ''}
    <div class="ux-ft mf" data-deal style="--d:5"><div class="ux-b" data-f data-id="m-back" data-act="back">Back</div><div class="ftm">${DSUI.practiceMenu && S.map === 'open-desert' ? '<div class="ux-b sec" data-f data-id="try-map" data-act="tryRide">Practice</div>' : ''}${own.has(S, 'pool') ? '<div class="ux-b sec" data-f data-id="m-load" data-act="load">Loadout</div>' : ''}${own.door(S, 'wardrobe') ? '<div class="ux-b sec" data-f data-id="m-ward" data-act="ward">Wardrobe</div>' : ''}</div><div class="ux-b pri" data-f data-id="m-go" data-act="go">Ride here</div></div></div></div>`; },
  /* each frame: the reached lands' windows ripple (30 a second; still under Reduce motion) */
  tick(ui, now) { const still = DSUI.look.still(ui); ui.el.querySelectorAll('.stage .fl-w canvas').forEach((cv, i) => { if ((still || cv.classList.contains('still')) && cv._n > 1) return; if (now - (cv._t || 0) < 32 && cv._n > 1) return; cv._t = now; cv._n = (cv._n || 0) + 1;
    const o = DSUI.look.fxBuf(cv, 2600, ui); if (o) DSUI.look.drawDusk(o, still ? 0 : now / 1000, i + 3, cv._pal || (cv._pal = JSON.parse(cv.dataset.pal))); }); },
  parts: {
    /* the lands you can ride, then one shut window for the next (its sky dim behind the door, no name, number or element: what lies on stays a secret); nothing past it */
    cards(S) { const t = S.diff || 0, M = D().maps, nx = M.findIndex((m, i) => !own.map(S, i)), L = M.map((m, i) => i).filter(i => own.map(S, i) || i === nx);
      return L.map((i, j) => { const m = M[i], o = own.map(S, i), sel = m.id === S.map, P = landPal(m, t);
        return `<div class="ux-lc${L.length > 2 ? ' narrow' : ''}${o ? ' won' : ' shut'}${sel ? ' sel' : ''}" data-f ${sel ? 'data-first' : ''} data-id="map${i}" ${o ? `data-set="${J({ map: m.id })}"` : ''} data-act="pick:${i}" data-deal style="--d:${j + 1}">
         <div class="fl-w"><canvas${o ? '' : ' class="still"'} data-pal='${JSON.stringify(P.bands)}'></canvas><i class="fl-sun" style="background:${P.sun};box-shadow:0 0 0 7px ${P.rim}"></i><i class="fl-far" style="background:${P.ridge}"></i><i class="fl-near" style="background:${P.ground}"></i>${o && DSUI.landCut ? DSUI.landCut(m.id,P.ridge) : ''}${o ? '' : '<i class="fl-door"><i></i><i></i></i><i class="fl-lock"></i>'}</div>
         ${o ? `<b data-fit>${esc(m.name.replace(/^The /, ''))}</b><small data-fit>Map ${i + 1} · ${esc(m.el)}</small>` : `<b data-fit>Further on</b><small data-fit>Clear ${esc(M[i - 1].name.replace(/^The /, ''))} to open it</small>`}</div>`; }).join(''); },
    lower(S, ui) { if (DSUI.screens.map.tab(S) === 1) return `<div class="abs" style="left:6q;right:6q;top:20q;display:grid;grid-template-columns:repeat(4,1fr);gap:1.4q">${D().oaths.map((o, i) => { const on = (S.oaths || []).includes(i);
        return `<div class="rq rel ${on ? 'pulse' : ''}" data-f data-id="oath${i}" data-act="oath:${i}" style="padding:1.6q 2q;min-height:20q;padding-right:9q">${ui.img('oa-' + slugN(o.n.split(' ')[0]), 'position:absolute;right:.8q;top:1q;width:8q;height:8q' + (on ? '' : ';filter:grayscale(.5) brightness(.7)'))}<div style="display:flex;justify-content:space-between"><span class="disp ${on ? 'gold' : ''}" style="font-size:3q">${esc(o.n)}</span><span class="num ${on ? 'ro' : 'mut'}" style="font-size:1.7q">${on ? 'SWORN' : ''}</span></div><div class="f2" style="font-size:1.9q;margin-top:.6q">${esc(o.t)}</div><div class="gold" style="font-size:1.7q;margin-top:.6q">${esc(o.reward)}</div></div>`; }).join('')}</div>`;
      const mi = mapIx(S.map), chal = own.chal(S, mi);
      return DIFF.map(([a, b, c], i) => { const o = own.diff(S, i), on = i === (S.diff || 0);
        return `<div class="ux-df${o ? '' : ' off'}${on ? ' sel' : ''}" data-f data-id="diff${i}" ${o ? `data-set="${J({ diff: i })}"` : ''} data-act="dpick:${i}" data-deal style="--d:${9 + i}">${DSUI.phase ? DSUI.phase(i) : ''}<div class="hd"><b>${a}</b><small data-fit>${b}</small><span class="pips">${TCOL.slice(0, i + 1).map(c2 => `<i style="--c:${c2}"></i>`).join('')}</span></div><p data-fit>${o ? keepW(c) : 'Beat ' + DIFF[i - 1][0] + ' here to open it.'}</p></div>`; }).join('') +
        `<div class="ux-df${chal ? '' : ' off pl'}" data-deal style="--d:12">${DSUI.phase ? DSUI.phase(3) : ''}<div class="hd"><b>Challenges</b><small data-fit>${chal ? 'Open' : 'Shut'}</small></div><p data-fit>${chal ? 'You beat this land and its boss on Hard. No challenge is set yet.' : 'Beat this land and its boss on Hard to open it.'}</p></div>`; },
    wait(S, ui) { const m = D().maps[mapIx(S.map)]; if (DSUI.screens.map.tab(S) === 1) return '';
      return `<div class="ux-wi" data-deal style="--d:12"><div class="cap">Who waits in ${esc(m.name)}</div><div class="ux-wr">${m.rivals.map(n => { const d = D().duelists.find(x => x.name === n); if (!d) return ''; const k = own.known(S, d) && (own.duelist(S, d) || d.group !== 'secret');
        return `<div><div class="ph">${k ? `<img src="assets/portraits/${esc(d.id)}.png" alt="">` : '<i class="sealed-land"></i>'}</div><em>${k ? esc(d.name) : '?'}</em></div>`; }).join('')}</div><div class="ux-wl" data-fit>${keepW(m.what || '')}</div></div>`; } },
  acts: { pick(ui, i) { const S = ui.state; if (!own.map(S, +i)) { ui.emit('sfx', { name: 'no' }); ui.toast({ color: '#ff8a4c', cap: 'Land', title: 'Clear ' + D().maps[Math.max(0, i - 1)].name + ' first' }); } },
    dpick(ui, i) { if (!own.diff(ui.state, +i)) ui.emit('sfx', { name: 'no' }); },
    go(ui) { const S = ui.state, i = mapIx(S.map); if (!own.map(S, i) || !own.diff(S, S.diff || 0)) { ui.emit('sfx', { name: 'no' }); return; } S.act = 0; DSUI.startRun(ui); },
    tryRide(ui) { DSUI.practiceMenu('map'); }, back(ui) { DSUI.screens.map.back(ui); }, load(ui) { if (own.has(ui.state, 'pool')) ui.show('loadout'); }, ward(ui) { if (own.door(ui.state, 'wardrobe')) ui.show('looks'); },
    ride(ui, i) { const S = ui.state; if (!own.map(S, +i)) { ui.emit('sfx', { name: 'no' }); ui.toast({ color: '#ff8a4c', cap: 'Land', title: 'Clear ' + D().maps[Math.max(0, i - 1)].name + ' first' }); return; } S.map = D().maps[i].id; S.act = 0; DSUI.startRun(ui); },
    diff(ui, i) { const S = ui.state; if (!own.diff(S, +i)) { ui.emit('sfx', { name: 'no' }); return; } S.diff = +i; S.act = 0; DSUI.startRun(ui); },
    oath(ui, i) { const S = ui.state; S.oaths = S.oaths || []; const k = S.oaths.indexOf(+i); if (k < 0) S.oaths.push(+i); else S.oaths.splice(k, 1); ui.refresh(); } },
  keys: { LB(ui) { DSUI.screens.map.flip(ui); }, RB(ui) { DSUI.screens.map.flip(ui); }, Y(ui) { if (own.door(ui.state, 'wardrobe')) ui.show('looks'); }, X(ui) { if (own.has(ui.state, 'pool')) ui.show('loadout'); } },
  flip(ui) { const S = ui.state; if (!own.door(S, 'oaths')) return; S.mTab = S.mTab ? 0 : 1; ui.emit('sfx', { name: 'tab' }); ui.show('map', { instant: true, replace: true, push: false }); } });
/* ----- the front of the game in the block-cut look (owner 10 Dec 12:30 PM ET; look spec "Front of the game"): the world behind, a slanted dark block panel behind the words
   on the menu and duelist select (no soft scrim), and every piece dealt in from the left (340 ms with a small overshoot, 55 ms apart) and out together (140 ms) */
DSUI.css += QS(`
.dsui .fpan{display:none}
.dsui.look-b .fpan{display:block;position:absolute;left:0;top:0;bottom:0;width:calc(var(--ex,0px) + 116q);background:#0d0a1cd6;clip-path:polygon(0 0,100% 0,84% 100%,0 100%);transform:translateX(-102%);transition:transform .45s cubic-bezier(.2,.8,.2,1);pointer-events:none}
.dsui.look-b .fpan::before{content:"";position:absolute;left:0;top:0;bottom:0;right:1.6q;background:#211a3acc;clip-path:polygon(0 0,100% 0,84% 100%,0 100%)}
.dsui.look-b[data-front=menu] .fpan{transform:translateX(calc(var(--ex,0px) + 76q - 100%))}
.dsui.look-b[data-front=menu] .fpan,.dsui.look-b[data-front=duel] .fpan{display:none}
@keyframes fr-in{0%{translate:-9q 0}100%{translate:0 0}}
@keyframes fr-fade{0%{opacity:0}100%{opacity:1}}
@keyframes fr-out{100%{opacity:0;translate:-9q 0}}
@keyframes fr-stamp{0%{scale:1.4;opacity:0}60%{opacity:1}100%{scale:1;opacity:1}}
.dsui.look-b .stage.enter [data-deal]{animation:fr-in .34s cubic-bezier(.2,1.2,.3,1) both,fr-fade .16s linear both;animation-delay:calc(var(--d,0) * 55ms + 110ms)}
.dsui.look-b .stage .redrawn [data-deal],.dsui.look-b .stage [data-deal].redrawn{animation:none}
.dsui.look-b .stage.fout [data-deal],.dsui.look-b .stage.fout .f-silhouette{animation:fr-out .14s ease-in both!important}
.dsui.reduce .stage [data-deal],.dsui.reduce .stage .f-name,.dsui.reduce .f-silhouette img{animation:none!important}
@media (prefers-reduced-motion:reduce){.dsui .stage [data-deal],.dsui .stage .f-name,.dsui .f-silhouette img,.dsui .fr-row i{animation:none!important}}
.dsui .fr-logo{font:800 17q/.84 var(--f-disp);color:var(--lbG);text-shadow:1.1q 1.1q 0 #000;white-space:nowrap;pointer-events:none}
.dsui .fr-logo.sm{font-size:8.6q;text-shadow:.6q .6q 0 #000}
.dsui .fr-sub,.dsui .fr-cap{font:700 3q/1 var(--f-num);letter-spacing:.06em;text-transform:uppercase;color:var(--lbB);text-shadow:.45q .45q 0 #000}
.dsui .fr-cap{color:var(--lbSa)}
.dsui .fr-purse{font:700 3.6q/1 var(--f-num);color:var(--lbG);padding:1.4q 2.4q 1.9q;background:linear-gradient(#2b2547 0 84%,#15112a 84%);border:max(2px,.5q) solid #000}
.dsui .fr-go{cursor:pointer;outline:none;padding:2.2q 4.6q 3q;font:700 4.4q/1 var(--f-num);color:var(--lbN);background:linear-gradient(var(--lbG) 0 84%,var(--lbGd) 84%);border:max(2px,.5q) solid #000;transition:filter .1s}
.dsui .fr-go b{color:inherit}
.dsui .fr-go .f-pt,.dsui.pad-touch .fr-go .f-pp{display:none}
.dsui.pad-touch .fr-go .f-pt{display:inline}
.dsui.b .fr-go{filter:brightness(1.16)}
.dsui .fr-rows{position:absolute;left:6q;top:29q;display:flex;flex-direction:column;align-items:flex-start;gap:1.6q}
.dsui .fr-row{position:relative;box-sizing:border-box;display:flex;align-items:center;gap:2.4q;height:10.4q;padding:0 4.4q 1.2q 3.4q;cursor:pointer;outline:none;font:700 7.4q/1 var(--f-disp);color:var(--lbB);text-shadow:.7q .7q 0 #000;border:max(2px,.5q) solid transparent;transition:background-color .1s}
.dsui .fr-row i{display:none;flex:none;width:2.8q;height:2.8q;background:var(--lbN);transform:rotate(45deg);transition:scale .1s}
.dsui .fr-row small{display:none;position:absolute;left:3.4q;top:100%;margin-top:.9q;white-space:nowrap;font:700 2.7q/1.2 var(--f-num);letter-spacing:.03em;text-transform:uppercase;color:var(--lbSa);text-shadow:.4q .4q 0 #000}
.dsui .fr-row.foc{height:12.4q;font-size:8.6q;color:var(--lbN);text-shadow:none;background:linear-gradient(var(--lbG) 0 86%,var(--lbGd) 86%);border-color:#000;margin-bottom:4.6q}
.dsui .fr-row.foc i,.dsui .fr-row.foc small{display:block}
.dsui.b .fr-row.foc i{scale:1.35}
.dsui.look-b .f-silhouette img{filter:grayscale(1) brightness(.3) contrast(1.15);opacity:.92;animation:fr-in .36s cubic-bezier(.2,1.3,.3,1) both,fr-fade .2s linear both}
.dsui.look-b .f-name{display:inline-block;font:800 9q/1 var(--f-disp);color:var(--lbG);text-shadow:.7q .7q 0 #000;transform-origin:0 70%;animation:fr-stamp .26s cubic-bezier(.2,1.3,.3,1) both}
.dsui.look-b .f-sub{font:700 3.4q/1 var(--f-num);color:var(--lbB);opacity:1;text-shadow:.4q .4q 0 #000}
.dsui.look-b .f-chip{font:700 2.4q/1 var(--f-num);letter-spacing:.04em;text-shadow:.35q .35q 0 #000}
.dsui.look-b .f-info{font:400 3q/1.4 var(--f-body);color:var(--lbB);text-shadow:.35q .35q 0 #000}
.dsui .fl-card{position:absolute;cursor:pointer;outline:none;transition:transform .2s cubic-bezier(.2,.8,.2,1)}
.dsui .fl-card .fl-sd{position:absolute;left:1q;top:1q;right:-1q;bottom:-1q;background:#000000a6;transition:inset .2s}
.dsui .fl-card .fl-f{position:absolute;inset:0;box-sizing:border-box;display:flex;flex-direction:column;gap:.6q;padding:22.6q 1.2q 1.2q 1.5q;background:linear-gradient(var(--lbF) 0 95%,var(--lbS) 95%);border:max(2px,.5q) solid #000}
.dsui .fl-card.won .fl-f{border-color:var(--lbG)}
.dsui .fl-card .fl-w{position:absolute;left:1.2q;right:1.2q;top:1.2q;height:20.4q;overflow:hidden;background:#120e24;clip-path:polygon(0 100%,0 34%,8% 34%,8% 22%,18% 22%,18% 12%,32% 12%,32% 4%,44% 4%,44% 0,56% 0,56% 4%,68% 4%,68% 12%,82% 12%,82% 22%,92% 22%,92% 34%,100% 34%,100% 100%)}
.dsui .fl-card .fl-w canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.dsui .fl-card .fl-w i{position:absolute}
.dsui .fl-sun{left:50%;top:50%;width:5.6q;height:5.6q;margin:-2.8q;border-radius:50%}
.dsui .fl-far{left:-10%;right:-10%;bottom:0;height:44%;clip-path:polygon(0 60%,12% 38%,26% 52%,40% 22%,55% 48%,68% 30%,84% 50%,100% 28%,100% 100%,0 100%)}
.dsui .fl-near{left:-10%;right:-10%;bottom:0;height:26%;clip-path:polygon(0 30%,18% 55%,34% 20%,52% 50%,70% 12%,86% 46%,100% 24%,100% 100%,0 100%)}
.dsui .fl-card.shut .fl-w canvas,.dsui .fl-card.shut .fl-w i:not(.fl-lock):not(.fl-door){filter:saturate(.55) brightness(.42)}
.dsui .fl-door{inset:0;background:linear-gradient(90deg,transparent 49.4%,rgba(0,0,0,.55) 49.4% 50.6%,transparent 50.6%),repeating-linear-gradient(180deg,rgba(14,10,30,.5) 0 .9q,rgba(14,10,30,.18) .9q 2.6q)}
.dsui .fl-lock{z-index:1;left:50%;top:56%;width:4.4q;height:3.8q;margin-left:-2.2q;background:var(--lbO);box-shadow:0 -1.9q 0 -.95q var(--lbO)}
.dsui .fl-f>*{flex:none}
.dsui .fl-k{font:700 1.9q/1.1 var(--f-num);color:var(--lbD);white-space:nowrap}
.dsui .fl-k .f-dia{margin-right:.7q;vertical-align:.1q}
.dsui .fl-n{font:800 3.1q/1 var(--f-disp);color:var(--lbB);text-shadow:.4q .4q 0 #000}
.dsui .fl-s{font:500 1.9q/1.2 var(--f-body);color:var(--lbD)}
.dsui .fl-card.shut .fl-n{color:var(--lbD)}
.dsui .fl-card.sel .fl-n{color:var(--lbG)}
.dsui .fl-card.foc{transform:translateY(-1.8q)}
.dsui .fl-card.foc .fl-sd{inset:2.4q -1.6q -2.4q 1.6q}
.dsui.look-b .f-diff{border-radius:0;box-shadow:none;background:linear-gradient(#262040 0 92%,#0d0a1c 92%);border:max(2px,.5q) solid #000;transition:transform .2s cubic-bezier(.2,.8,.2,1)}
.dsui.look-b .f-diff.on{background:linear-gradient(var(--lbG) 0 92%,var(--lbGd) 92%)}
.dsui.look-b .f-diff.on,.dsui.look-b .f-diff.on *{color:var(--lbN)!important;text-shadow:none}
.dsui.look-b .f-diff .pips b{border-radius:0;border:max(1px,.25q) solid #000}
.dsui.look-b .f-diff.foc{transform:translateY(-.8q);box-shadow:.8q .8q 0 #000}
.dsui.look-b .f-diff.off{opacity:.55}
.dsui.look-b .f-diff .f-chosen{display:none}
.dsui.look-b .fr-wait .cap{color:var(--lbSa);letter-spacing:.06em;text-shadow:.3q .3q 0 #000}
.dsui.look-b .fr-wait [style*="height:12q"]{background:var(--lbF)!important;box-shadow:none!important;border:max(1.5px,.4q) solid #000}
.dsui.look-b .fr-wait img.lock{filter:grayscale(1) brightness(.32) contrast(1.15)}
.dsui.look-b .fr-wait .f-info{font-size:2.4q}
.dsui.look-b .fr-wait .num{color:var(--lbB)!important;text-shadow:.3q .3q 0 #000}
.dsui .ol-ridge{position:absolute;overflow:hidden;box-sizing:border-box;border:max(2px,.5q) solid #000;background:linear-gradient(#2a1c5a 0 14%,#5a2a86 14% 30%,#a8327e 30% 46%,#e2683a 46% 60%,#f0a45c 60% 72%,#f0c24b 72%)}
.dsui .ol-ridge>i{position:absolute;display:block}
.dsui .ol-ridge .sun{left:68.9%;top:41.8%;width:18.8q;height:18.8q;border-radius:50%;background:#f2e6cb;animation:ol-sun 9s ease-in-out infinite}
.dsui .ol-ridge .d1{left:-4%;right:-4%;top:58.2%;height:50.6%;background:#5a2a66;clip-path:polygon(0 30%,12% 12%,24% 22%,38% 4%,52% 18%,66% 6%,80% 20%,92% 8%,100% 16%,100% 100%,0 100%)}
.dsui .ol-ridge .d2{left:-4%;right:-4%;top:84.8%;height:25.3%;background:#17132a;clip-path:polygon(0 24%,18% 6%,36% 20%,55% 2%,74% 18%,90% 6%,100% 14%,100% 100%,0 100%)}
.dsui .ol-f{position:absolute;cursor:pointer;outline:none;animation:ol-in .5s cubic-bezier(.2,.9,.3,1) both;animation-delay:calc(var(--dl,0ms) + 200ms)}
.dsui .ol-f .ol-l{position:absolute;left:0;right:0;bottom:0;overflow:hidden;pointer-events:none;--c:#3b1c56}
.dsui .ol-f .ol-l img{position:absolute;inset:auto;left:0;bottom:var(--s);width:100%;height:var(--s);object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 var(--s) 0 var(--c));opacity:1;animation:none}
.dsui .ol-f.near .ol-k,.dsui .ol-f.big .ol-k{--c:#120e24}
.dsui .ol-f .ol-up{animation:ol-up .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--dl,0ms) + 450ms)}
.dsui .ol-f.near .ol-up{animation:ol-up .9s cubic-bezier(.2,.8,.2,1) calc(var(--dl,0ms) + 450ms) both,ol-breathe 4.2s ease-in-out calc(var(--dl,0ms) + 1.4s) infinite}
.dsui .ol-f.near{filter:drop-shadow(.45q 0 0 #120e24) drop-shadow(-.45q 0 0 #120e24) drop-shadow(0 -.45q 0 #120e24)}
.dsui .ol-f.ready{animation:ol-in .5s cubic-bezier(.2,.9,.3,1) calc(var(--dl,0ms) + 200ms) both,ol-bob 1.43s ease-in-out calc(var(--dl,0ms) + 700ms) infinite}
.dsui .ol-f.stepped{animation:ol-step .9s cubic-bezier(.2,.8,.2,1) calc(var(--dl,0ms) + 300ms) both}
.dsui .ol-f.foc,.dsui .ol-f.near.foc{filter:drop-shadow(.45q 0 0 #f2e6cb) drop-shadow(-.45q 0 0 #f2e6cb) drop-shadow(0 -.45q 0 #f2e6cb) drop-shadow(0 .45q 0 #f2e6cb)}
.dsui .ol-f .bar{position:absolute;left:50%;bottom:-1.9q;width:max-content;transform:translateX(-50%);display:flex;gap:.4q}
.dsui .ol-f .bar b{position:static;display:block;flex:none;width:1.5q;height:1.1q;background:#3a3358;border:max(1px,.2q) solid #000}
.dsui .ol-f .bar b.on{background:var(--lbG)}
.dsui .ol-f .rdy{position:absolute;left:50%;top:-1.2q;transform:translateX(-50%);font:700 2.2q/1 var(--f-num);padding:.3q 1q .5q;background:var(--lbG);color:var(--lbN);border:max(1.5px,.4q) solid #000;white-space:nowrap;text-transform:uppercase}
.dsui .ol-big{position:absolute;left:50%;bottom:0;width:58q;height:58q;margin-left:-29q;transform-origin:50% 100%;animation:ol-idle 4.8s ease-in-out infinite}
.dsui .ol-big .ol-f{inset:0;cursor:default;animation:none;filter:drop-shadow(.45q 0 0 #f0c24b) drop-shadow(-.45q 0 0 #f0c24b) drop-shadow(0 -.45q 0 #f0c24b) drop-shadow(-1.4q 1.4q 0 rgba(8,5,20,.35))}
.dsui .ol-big .ol-up{animation:ol-up .9s cubic-bezier(.2,.8,.2,1) .1s both,ol-breathe 4.2s ease-in-out 1s infinite}
.dsui .ol-cap{font:700 2.3q/1 var(--f-num);color:var(--lbSa);letter-spacing:.03em;text-shadow:.3q .3q 0 #000}
.dsui .ol-count{margin-top:.8q;font:700 3q/1.1 var(--f-num);color:var(--lbB);text-shadow:.4q .4q 0 #000}
.dsui .ol-own{position:absolute;display:flex;flex-wrap:wrap;gap:1.2q}
.dsui .ol-o{position:relative;flex:none;width:var(--t);height:var(--t);box-sizing:border-box;border:max(1.5px,.4q) solid #000;background:var(--lbF);cursor:pointer;outline:none;transition:transform .2s cubic-bezier(.2,.8,.2,1);animation:ol-deal .32s cubic-bezier(.2,1.2,.3,1) calc(var(--dl,0ms) + 260ms) both}
.dsui .ol-o img{position:absolute;left:6%;top:4%;width:88%;height:94%;object-fit:contain;object-position:50% 100%}
.dsui .ol-o.foc{transform:translateY(-.6q);border-color:var(--lbG);box-shadow:0 0 0 max(1.5px,.35q) var(--lbG),.8q .8q 0 #000}
.dsui .ol-say{position:relative;box-sizing:border-box;padding:2q 2.4q 2.8q;background:linear-gradient(#262040 0 calc(100% - 1.2q),#0d0a1c calc(100% - 1.2q));border:max(2px,.4q) solid #000;box-shadow:inset 0 0 0 max(1.5px,.4q) var(--lbG);clip-path:polygon(0 1.6q,1.6q 1.6q,1.6q 0,calc(100% - 1.6q) 0,calc(100% - 1.6q) 1.6q,100% 1.6q,100% calc(100% - 1.6q),calc(100% - 1.6q) calc(100% - 1.6q),calc(100% - 1.6q) 100%,1.6q 100%,1.6q calc(100% - 1.6q),0 calc(100% - 1.6q));animation:fr-fade .25s linear both}
.dsui .ol-say .who{font:700 2.3q/1.2 var(--f-num);color:var(--lbSa);letter-spacing:.03em;text-transform:uppercase}
.dsui .ol-say .line{font:700 4q/1.04 var(--f-disp);color:var(--lbB);margin:.6q 0 1.2q}
.dsui .ol-say .task{font:400 2.6q/1.32 var(--f-body);color:var(--lbB)}
.dsui .ol-say .pb{display:flex;gap:.6q;margin:1.4q 0 .7q}
.dsui .ol-say .pb b{position:static;display:block;flex:1;height:1.8q;background:#3a3358;border:max(1px,.2q) solid #000}
.dsui .ol-say .pb b.on{background:var(--lbG)}
.dsui .ol-say .num{font:700 2.5q/1 var(--f-num);color:var(--lbG)}
.dsui .ol-say .go{display:inline-block;margin-top:1.4q;cursor:pointer;outline:none;font:700 2.9q/1 var(--f-num);padding:1q 2.4q 1.6q;border:max(2px,.4q) solid #000;background:linear-gradient(var(--lbG) 0 86%,var(--lbGd) 86%);color:var(--lbN)}
.dsui .ol-say .go.foc{box-shadow:0 0 0 max(1.5px,.4q) var(--lbB),.8q .8q 0 #000}
.dsui .ol-say .go.short{filter:saturate(.35) brightness(.75)}
.dsui .ol-say.own .f-name{font-size:7q}
@keyframes ol-sun{0%,100%{transform:translateY(0)}50%{transform:translateY(1q)}}
@keyframes ol-in{from{opacity:0;transform:translateY(2q)}to{opacity:1;transform:none}}
@keyframes ol-up{from{height:0}}
@keyframes ol-breathe{0%,100%{opacity:1}50%{opacity:.84}}
@keyframes ol-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-.8q)}}
@keyframes ol-step{0%{opacity:.5;transform:translateY(-5q) scale(.55)}100%{opacity:1;transform:none}}
@keyframes ol-idle{0%,100%{transform:rotate(-.8deg)}50%{transform:rotate(.8deg) translateY(-.4q)}}
@keyframes ol-deal{from{opacity:0;transform:translateY(1.6q) scale(.9)}to{opacity:1;transform:none}}
.dsui.reduce .ol-f,.dsui.reduce .ol-f *,.dsui.reduce .ol-big,.dsui.reduce .ol-ridge .sun,.dsui.reduce .ol-o,.dsui.reduce .ol-say{animation:none!important}
.dsui .stage.fout .ol-big{animation:fr-out .14s ease-in both!important}
`);
/* ----- entering a run from land select (look spec "Front of the game"): the rest of the screen is dealt out and a night wall closes round the chosen land's arched
   window; the run begins behind it, so what changes is seen only through the window; then the window grows until it is the whole screen (950 ms) while the world
   settles from a slight zoom (main.js), and the place name holds for two bars with one ornament line. go() begins the run; the bridge calls DSUI.frontOpen when the
   run is there. Reduce motion: no window, the run simply begins. Returns false when there is no window to go through */
const ARCH = [[0, 1], [0, .34], [.08, .34], [.08, .22], [.18, .22], [.18, .12], [.32, .12], [.32, .04], [.44, .04], [.44, 0], [.56, 0], [.56, .04], [.68, .04], [.68, .12], [.82, .12], [.82, .22], [.92, .22], [.92, .34], [1, .34], [1, 1]];
const archWall = (W, H, x, y, w, h) => 'polygon(evenodd,0 0,' + W + 'px 0,' + W + 'px ' + H + 'px,0 ' + H + 'px,0 0,' + ARCH.map(([a, b]) => (x + a * w).toFixed(1) + 'px ' + (y + b * h).toFixed(1) + 'px').join(',') + ',' + x.toFixed(1) + 'px ' + (y + h).toFixed(1) + 'px,0 0)';
DSUI.frontEnter = (ui, o, go) => {
  const el = ui.el, F = ui.dom.fe, card = el.querySelector('.stage .fl-card[data-id="map' + o.i + '"]'), win = card && card.querySelector('.fl-w');
  if (!F || !card || !win || stillUI(ui)) return false;       /* the caller begins the run as before */
  const er = el.getBoundingClientRect(), cr = card.getBoundingClientRect(), wr = win.getBoundingClientRect(), W = er.width, H = er.height;
  const x = wr.left - er.left, y = wr.top - er.top, w = wr.width, h = wr.height;
  const cl = card.cloneNode(true); cl.classList.remove('foc'); cl.classList.add('fe-card'); cl.removeAttribute('data-f'); cl.removeAttribute('data-deal');
  Object.assign(cl.style, { left: (cr.left - er.left) + 'px', top: (cr.top - er.top) + 'px', width: cr.width + 'px', height: cr.height + 'px', transformOrigin: (x + w / 2 - (cr.left - er.left)) + 'px ' + (y + h / 2 - (cr.top - er.top)) + 'px' });
  { const a = win.querySelector('canvas'), b = cl.querySelector('.fl-w canvas'); if (a && b && a.width) { b.width = a.width; b.height = a.height; b.getContext('2d').drawImage(a, 0, 0); } }       /* the window as it was, until the run is behind it */
  { const f = cl.querySelector('.fl-f'), cs = getComputedStyle(card.querySelector('.fl-f')), face = document.createElement('i'); face.className = 'fe-face';       /* the card's face, with the same arched hole, on its own layer under the pane (a clip on the face itself would cut the pane out too), so once the painted pane fades the run is seen through it */
    Object.assign(face.style, { backgroundColor: cs.backgroundColor, backgroundImage: cs.backgroundImage, clipPath: archWall(cr.width, cr.height, x - (cr.left - er.left), y - (cr.top - er.top), w, h) }); if (f) { f.style.background = 'none'; cl.insertBefore(face, f); } }
  const wall = document.createElement('div'); wall.className = 'fe-wall'; wall.style.clipPath = archWall(W, H, x, y, w, h);
  F.innerHTML = ''; F.appendChild(wall); F.appendChild(cl); F.classList.add('on'); el.classList.add('fe-on', 'hud-wait');
  ui.dom.stage.classList.add('fout'); ui.emit('sfx', { name: 'ok' });
  const t0 = performance.now(), E = ui._fe = { W, H, x, y, w, h, cl, wall, o, open: false, t0, until: t0 + 8000 };
  const watch = () => { if (ui._fe !== E || E.open) return; const n = performance.now(); if (n < E.until) { setTimeout(watch, E.until - n + 20); return; } DSUI.frontDone(ui); };
  setTimeout(go, 160); setTimeout(watch, 8000);       /* a run that never came: the wall does not stay (8 s, longer while the page says the run is still coming, never past 30 s) */
  return true; };
DSUI.frontOpen = ui => { const E = ui._fe; if (!E || E.open) return; E.open = true; const F = ui.dom.fe, { W, H, x, y, w, h, cl, wall } = E, cx = x + w / 2, cy = y + h / 2;
  const S = 1.03 * Math.max(cx / (cx - x), (W - cx) / (x + w - cx), (H - cy) / (y + h - cy), cy / Math.max(1, cy - (y + .34 * h)));       /* big enough that the arch's shoulders clear the top corners */
  const ease = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2), len = 950, pane = cl.querySelector('.fl-w'), beat = ui.beatMs(); let t0 = 0;
  function grow(now) { if (ui._fe !== E) return; const k = Math.min(1, (now - t0) / len), s = 1 + (S - 1) * ease(k);
    wall.style.clipPath = archWall(W, H, cx - (cx - x) * s, cy - (cy - y) * s, w * s, h * s); cl.style.transform = 'scale(' + s.toFixed(4) + ')';
    if (k < 1) { requestAnimationFrame(grow); return; }
    wall.remove(); cl.remove(); E.named = true;
    if (E.hud) { DSUI.frontDone(ui); DSUI.hudIn(ui); return; }       /* the run is already playable (it had no opening): the HUD now, no name */
    const nm = E.nm = document.createElement('div'); nm.className = 'fe-name'; nm.innerHTML = DSUI.Q(`<div class="fe-k">${esc(E.o.cap || '')}</div><div class="fe-n">${esc(E.o.name || '')}</div><i class="fe-orn"></i>`); F.appendChild(nm);
    setTimeout(() => { if (ui._fe !== E) return; nm.classList.add('out'); setTimeout(() => { if (ui._fe !== E) return; DSUI.frontDone(ui); }, 200); }, beat * 8); }
  requestAnimationFrame(() => requestAnimationFrame(now => { if (ui._fe !== E) return; if (pane) pane.classList.add('fe-clear'); t0 = now; grow(now); }));       /* two frames: the run has drawn behind the pane before it fades */
};
DSUI.frontHold = (ui, ms) => { const E = ui._fe; if (E && !E.open) E.until = Math.min(E.t0 + 30000, Math.max(E.until, performance.now() + (ms || 3000))); };
DSUI.frontDone = ui => { const F = ui.dom.fe; ui._fe = null; if (F) { F.innerHTML = ''; F.classList.remove('on'); } ui.el.classList.remove('fe-on', 'hud-wait'); };
/* the run's HUD plates slide in from their own edges when the run is first seen (life from the left, the clock from the top, Flow from the bottom, the keys from the right) */
/* While a land's window is opening the HUD waits (hud-wait); asked for then, it comes when the window is open (a run with no opening), or the place name leaves first */
DSUI.hudIn = ui => { const e = ui.el, E = ui._fe;
  if (E) { if (!E.named) { E.hud = true; return; } if (E.nm) E.nm.classList.add('out'); setTimeout(() => { if (ui._fe === E) DSUI.frontDone(ui); DSUI.hudIn(ui); }, 160); return; }
  e.classList.remove('hud-wait'); if (stillUI(ui)) return; e.classList.remove('hud-in'); void e.offsetWidth; e.classList.add('hud-in'); clearTimeout(ui._hudInT); ui._hudInT = setTimeout(() => e.classList.remove('hud-in'), 1300); };
DSUI.css += QS(`
.dsui .fe{position:absolute;inset:0;z-index:7;pointer-events:none;visibility:visible;display:none}
.dsui .fe.on{display:block}
.dsui .fe-wall{position:absolute;inset:0;background-color:#17132a;background-image:repeating-conic-gradient(#0000 0 25%,#0003 0 50%);background-size:4px 4px}
.dsui .fe .fl-card.fe-card{position:absolute;margin:0;translate:none;animation:none;will-change:transform}
.dsui .fe .fl-card.fe-card .fl-sd{display:none}
.dsui .fe .fe-face{position:absolute;inset:0}
.dsui .fe .fl-w{transition:opacity .15s linear}
.dsui .fe .fl-w.fe-clear{opacity:0}
.dsui .fe-name{position:absolute;left:0;right:0;top:6%;text-align:center;animation:fr-in .34s cubic-bezier(.2,1.2,.3,1) both,fr-fade .16s linear both}
.dsui .fe-name.out{animation:fr-out .14s ease-in both}
.dsui.hud-wait .edge{visibility:hidden}
.dsui .fe-k{font:700 3.2q/1 var(--f-num);letter-spacing:.06em;text-transform:uppercase;color:#e3b06a;text-shadow:.5q .5q 0 #000}
.dsui .fe-n{margin-top:1.2q;font:800 15q/1 var(--f-disp);color:#f2e6cb;text-shadow:1.1q 1.1q 0 #000}
.dsui .fe-orn{display:block;margin:1.6q auto 0;width:52q;height:1.4q;background:linear-gradient(90deg,#f0c24b 0 44%,#0000 44% 47%,#e2683a 47% 53%,#0000 53% 56%,#f0c24b 56%);box-shadow:.5q .5q 0 #000}
@keyframes fh-l{0%{translate:-34q 0}100%{translate:0 0}}
@keyframes fh-t{0%{translate:0 -20q}100%{translate:0 0}}
@keyframes fh-b{0%{translate:0 24q}100%{translate:0 0}}
@keyframes fh-r{0%{translate:40q 0}100%{translate:0 0}}
.dsui.hud-in .edge .hlife,.dsui.hud-in .edge .harea,.dsui.hud-in .edge .tc .tc-stick,.dsui.hud-in .edge .tc.lefty .tb{animation:fh-l .34s cubic-bezier(.2,1.2,.3,1) both}
.dsui.hud-in .edge .hclock,.dsui.hud-in .edge .hcoin{animation:fh-t .34s cubic-bezier(.2,1.2,.3,1) 55ms both}
.dsui.hud-in .edge .kride,.dsui.hud-in .edge [data-part=hand]{animation:fh-b .34s cubic-bezier(.2,1.2,.3,1) 110ms both}
.dsui.hud-in .edge .hsl,.dsui.hud-in .edge .tc .tb,.dsui.hud-in .edge .tc.lefty .tc-stick{animation:fh-r .34s cubic-bezier(.2,1.2,.3,1) 165ms both}
`);
/* The Wardrobe in the look (approved 10 Dec, page version 13): the rider stands in the world facing the camera and tries on the suit or board on the middle card as you
   move (the bridge sends it with the view); one not yours is its outline there and on its card. Suits and Boards are plate tabs, the count says what is yours (never "of 11"),
   and a board not yours wears its price as a gold tag. A or a tap on the middle card wears it (the bridge buys an earned skin first) */
const WT = ['Suits', 'Boards'];
/* the Wardrobe on the wall (owner 10 Dec 5:46 PM ET): Suits and Boards as tabs and no rail, each suit's and board's own picture, name and price, the picked one standing
   in the tall window. One earned but not bought is lit and wears its price; one not earned is a dark window with its shape and the game's words on how to earn it.
   The gold button wears it, buys an earned suit (a board is bought in the Deck Box), or is not there */
/* a suit or board not yours keeps its name, as the Wardrobe always showed it; only its window goes dark */
function gxWard(S) { const d = duelist(S.duelist), ws = (S.suit && S.suit[d.id]) || 0, wb = (S.board && S.board[d.id]) || 0;
  if (S.wTab === 1) return d.boards.map((b, k) => { const o = own.board(S, d, k), er = !o && isEarned(S, d, k);
    return { id: 'board:' + b.id, wide: true, lit: o, er, n: b.n, tag: o ? '' : GOLD + ' ' + b.coins, chip: 'Board', st: k === wb ? 'Riding' : RN[b.r] + ' board · ' + (o ? 'yours' : er ? 'earned' : 'not yours yet'),
      t: o ? b.look || '' : er ? 'Earned. It waits in the Deck Box: ' + b.coins + ' Tribute.' : 'Earn it: ' + b.earn + ' Then ' + b.coins + ' Tribute in the Deck Box.', go: o && k !== wb ? 'Ride it' : '' }; });
  return d.suits.map((x, i) => { const o = own.suit(S, d, i), master = i === d.suits.length - 1, er = !o && !master && own.suitEarned(S, d, i), p = own.suitPrice(S, d, i),
      kc = master ? 'Master skin' : i ? (x.tier ? x.tier[0].toUpperCase() + x.tier.slice(1) + ' outfit' : 'Outfit') : 'Base look';
    return { id: x.id, lit: o, er, n: x.n, tag: er ? GOLD + ' ' + p : '', chip: 'Suit', st: i === ws ? 'Wearing' : kc + ' · ' + (o ? 'yours' : er ? 'earned' : 'not yours yet'),
      t: o ? 'Yours.' : er ? 'Earned. Yours for ' + p + ' Tribute.' : master ? 'Opens when you own all of ' + d.name + "'s outfits and all ten boards." : 'Win ' + i + ' run' + (i > 1 ? 's' : '') + ' as ' + d.name + ' to earn it.',
      go: o ? (i === ws ? '' : 'Wear') : er ? 'Buy · ' + GOLD + ' ' + p : '' }; }); }
function wardG(S, ui) { const d = duelist(S.duelist); if (!S._wKeep) { S.wTab = 0; S.wSel = (S.suit && S.suit[d.id]) || 0; } S._wKeep = false;
  return gxWall(ui, { key: 'wSel', L: gxWard(S), head: gxTabs(ui, WT, S.wTab || 0, 'wtab'), tall: true, foot: ui.P('B', 'Back') }); }
DSUI.define('looks', { name: 'Wardrobe: suit and board', group: 'Before the run', kind: 'menu', sky: skyMenu, over: true, look: 'b', back: backOr('title'),
  ...gxHooks('wSel', ui => DSUI.screens.looks.acts.go(ui)),
  tab(ui, i) { const S = ui.state, d = duelist(S.duelist); i = ((i % 2) + 2) % 2; if (i === (S.wTab || 0)) return; S.wTab = i; S.wSel = i ? (S.board && S.board[d.id]) || 0 : (S.suit && S.suit[d.id]) || 0; S._wKeep = true; ui.emit('sfx', { name: 'tab' }); ui.show('looks', { instant: true, replace: true, push: false }); },
  keys: { LB(ui) { const L = DSUI.screens.looks; if (L.look === 'b') L.tab(ui, (ui.state.wTab || 0) + 1); }, RB(ui) { const L = DSUI.screens.looks; if (L.look === 'b') L.tab(ui, (ui.state.wTab || 0) + 1); } },
  stage(S, ui) { if (this.look === 'b') return wardG(S, ui); const d = duelist(S.duelist); return `${head('What ' + esc(d.name) + ' rides in', 'Wardrobe')}<div data-part="lists"></div>
    <div class="halo" style="right:10q;bottom:6q;width:60q;height:14q;--hc:rgba(94,242,255,.3)"></div><div class="abs" data-hero style="right:2q;top:4q;width:72q;height:88q"></div>
    <div class="abs" data-part="name" style="left:6q;top:80.5q;width:98q"></div>
    ${foot(ui, [ui.P('A', 'Wear'), ui.P('B', 'Back')], true)}`; },
  focusItem(S) { if (this.look === 'b') return S.wTab === 1 ? { board: S.wSel | 0 } : { suit: S.wSel | 0 }; const d = duelist(S.duelist), f = S.lSel || { suit: (S.suit && S.suit[d.id]) || 0 }; return f; },
  parts: {
    gxc(S) { const d = duelist(S.duelist), t = S.wTab || 0, n = t ? d.boards.filter((_, k) => own.board(S, d, k)).length : d.suits.filter((_, i) => own.suit(S, d, i)).length; return `<b>${n}</b> yours · ${esc(d.name)}`; },
    gxd(S, ui) { const L = gxWard(S); return gxDet(ui, L[Math.max(0, Math.min(L.length - 1, S.wSel | 0))]); },
    lists(S, ui) { const d = duelist(S.duelist), ns = d.suits.length, sw = Math.min(11, (98 - (ns - 1) * .9) / ns), ws = (S.suit && S.suit[d.id]) || 0, wb = (S.board && S.board[d.id]) || 0; let h = `<div class="cap abs" style="left:6q;top:17.5q">Suits · ${d.suits.filter((_, i) => own.suit(S, d, i)).length} of ${ns}</div>`;
      d.suits.forEach((s, i) => { const o = own.suit(S, d, i); h += `<div class="tile" data-f ${i === ws ? 'data-first' : ''} data-id="s${i}" data-set="${J({ lSel: { suit: i } })}" data-act="suit:${i}" style="left:${6 + i * (sw + .9)}q;top:21q;width:${sw}q;height:${sw * 1.36}q;box-shadow:inset 0 -.6q 0 ${i === ws ? 'var(--cyan)' : TIERCOL[s.tier] || 'transparent'}">${ui.img(s.id, '', o ? '' : 'lock')}${i === ns - 1 ? '<span class="cap abs" style="left:.6q;top:.5q;font-size:1.1q;color:var(--rose)">Master</span>' : ''}</div>`; });
      h += `<div class="cap abs" style="left:6q;top:${23.5 + sw * 1.36}q">Boards · ${d.boards.filter((_, k) => own.board(S, d, k)).length} of 10</div>`;
      const by = 27 + sw * 1.36; d.boards.forEach((b, k) => { const o = own.board(S, d, k); h += `<div class="tile" data-f data-id="bd${k}" data-set="${J({ lSel: { board: k } })}" data-act="board:${k}" style="left:${6 + (k % 5) * 19.8}q;top:${by + Math.floor(k / 5) * 13.4}q;width:18.9q;height:12.4q;background:#0e0918;box-shadow:inset 0 -.6q 0 ${k === wb ? 'var(--cyan)' : RCOL[b.r]}">${ui.img('board:' + b.id, 'left:0;top:0;width:100%;height:84%;object-fit:cover;' + (o ? '' : 'filter:grayscale(1) brightness(.3)'))}<span class="num abs" style="left:.9q;bottom:.9q;font-size:1.3q;color:${o ? 'var(--fg)' : 'var(--fg3)'};text-shadow:0 0 .4q #000">${o ? esc(b.n) : GOLD + ' ' + b.coins}</span></div>`; });
      return h; },
    name(S) { const d = duelist(S.duelist), f = DSUI.screens.looks.focusItem(S);
      if (f.board != null) { const b = d.boards[f.board], o = own.board(S, d, f.board); return `<span class="cap" style="color:${RCOL[b.r]}">${RN[b.r]} board ${f.board + 1} of 10</span> <span class="disp" style="font-size:3.4q;margin-left:1.4q">${esc(b.n)}</span><div class="f2" style="font-size:1.9q;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o ? esc(b.look || 'Yours.') : (isEarned(S, d, f.board) ? 'Earned. It waits in the Deck Box: ' + b.coins + ' gold.' : 'Earn it: ' + esc(b.earn) + ' Then ' + b.coins + ' gold in the Deck Box.')}</div>`; }
      const s = d.suits[f.suit], o = own.suit(S, d, f.suit), master = f.suit === d.suits.length - 1; const kc = master ? 'Master skin' : f.suit ? (s.tier ? s.tier[0].toUpperCase() + s.tier.slice(1) + ' outfit ' : 'Outfit ') + f.suit : 'Base look';
      return `${kc.toLowerCase() === String(s.n).toLowerCase() ? '' : `<span class="cap ${master ? 'ro' : ''}"${s.tier ? ` style="color:${TIERCOL[s.tier]}"` : ''}>${kc}</span> `}<span class="disp" style="font-size:3.4q;${kc.toLowerCase() === String(s.n).toLowerCase() ? '' : 'margin-left:1.4q'}">${esc(s.n)}</span><div class="f2" style="font-size:1.9q">${o ? 'Yours.' : master ? 'Opens when you own all of ' + esc(d.name) + "'s outfits and all ten boards." : 'Earned on a map, then bought with Tribute.'}</div>`; } },
  hero(S) { const d = duelist(S.duelist), f = DSUI.screens.looks.focusItem(S); return f.board != null ? { board: d.boards[f.board].id } : { model: d.suits[f.suit].id, lock: !own.suit(S, d, f.suit) }; },
  comp(S) { if (this.look === 'b') return '';       /* the wall's panel says it all; on a Fold a panel under the stage would put the stage at the top */
    const d = duelist(S.duelist), f = DSUI.screens.looks.focusItem(S);
    if (f.board != null) { const b = d.boards[f.board]; return cb(RN[b.r] + ' board', `<div class="disp gold" style="font-size:4.6q">${esc(b.n)}</div><p class="f2" style="font-size:2.2q">${esc(b.look)}</p>`) + cb('', tl('How it is earned', esc(b.earn)) + tl('Then bought for', b.coins ? GOLD + ' ' + b.coins : 'free') + tl('Power', 'none: a look only')) + cb('', `<p class="mut" style="font-size:2.1q;margin:0">Whatever the board, the trail shows Flow by its length and Charge by its coil.</p>`); }
    const s = d.suits[f.suit]; return cb('Suit', `<div class="disp gold" style="font-size:4.6q">${esc(s.n)}</div>`) + cb('', tl('Wearing', esc(suitOf(S, d).n)) + tl('Board', esc(boardOf(S, d).n)) + tl('Hats', 'none: the board is the hat')); },
  acts: { go(ui) { const S = ui.state, A = DSUI.screens.looks.acts; (S.wTab === 1 ? A.board : A.suit)(ui, S.wSel | 0); gxRetag(ui, gxWard(S)); }, wtab(ui, i) { DSUI.screens.looks.tab(ui, +i); }, tile(ui) { DSUI.screens.looks.gxTile(ui); },
    suit(ui, i) { const S = ui.state, d = duelist(S.duelist); if (!own.suit(S, d, +i)) return ui.emit('sfx', { name: 'no' }); S.suit = S.suit || {}; S.suit[d.id] = +i; ui.refresh(); },
    board(ui, k) { const S = ui.state, d = duelist(S.duelist); if (!own.board(S, d, +k)) return ui.emit('sfx', { name: 'no' }); S.board = S.board || {}; S.board[d.id] = +k; ui.refresh(); } },
  });

/* loadout: the world blurred behind; each element shows an 8 by 5 grid of whole cards inside the safe area; the right side shows the focused card, the 16 roster places, the zones that ride and the Spells */
const LC = { x: 6, y: 23.5, w: 8.4, h: 11.6, g: .9, cols: 8 };
/* the main creature always rides, so the Loadout counts it as yours even before its first summon */
const ldOwn = (S, s, m) => own.summon(S, s) || s.n === (m || mainOf(duelist(S.duelist)).n);
/* the Loadout on the wall (owner 10 Dec 5:46 PM ET): the title Roster and "N in · room for M" on top, the element rail, the wall with a gold MAIN or IN tag on each tile in
   the roster, the picked one on the right with one gold button that switches it on or off; Back and Ride in the footer. It opens on the main creature, found ones first */
function gxLoad(S) { const ld = loadOf(S); return DSUI.screens.loadout.list(S).map(s => { const o = ldOwn(S, s, ld[0]), inn = o && ld.includes(s.n), main = o && s.n === ld[0];
  return { id: s.ids[0], lit: o, unk: !o, n: o ? s.n : '? ? ?', tag: main ? 'MAIN' : inn ? 'IN' : '', chip: s.el, chipc: EL[s.el], st: !o ? 'Not found yet' : main ? 'Main · always rides' : inn ? 'In your roster' : 'Found · switched off',
    t: o ? s.t : 'You can see its shape. Its name and page open when you find it.', go: !o || main ? '' : inn ? 'Switch off' : 'Switch on' }; }); }
function loadG(S, ui) { if (!S._ldKeep) { const m = summon(loadOf(S)[0]), e = m ? ELS.indexOf(m.el) : -1; if (e >= 0) { S.ldEl = e; S.ldSel = Math.max(0, DSUI.screens.loadout.list(S).findIndex(s => s.n === m.n)); } } S._ldKeep = false;
  return gxWall(ui, { key: 'ldSel', L: gxLoad(S), head: '<div class="gx-title">Roster</div>', rail: gxRail(ui, S.ldEl || 0), foot: ui.P('B', 'Back') + ui.P('MENU', 'Ride', 'Ride') }); }
DSUI.define('loadout', { name: 'Loadout', group: 'Before the run', kind: 'menu', over: true, look: 'b', bpm: DBEAT,
  list(S) { const L = D().summons.filter(s => s.el === ELS[S.ldEl || 0]); return DSUI.screens.loadout.look === 'b' ? L.filter(s => ldOwn(S, s)).concat(L.filter(s => !ldOwn(S, s))) : L; },
  ...gxHooks('ldSel', ui => DSUI.screens.loadout.acts.go(ui)),
  stage(S, ui) { if (this.look === 'b') return loadG(S, ui); return `<div class="f-blur"></div>
    <div class="abs" data-part="head" style="left:6q;top:5.4q"></div><div data-part="grid"></div><div class="abs" data-part="side" style="left:96q;top:5.4q;width:76q"></div>
    ${foot(ui, [ui.P('A', 'Switch on or off'), ui.P('MENU', 'Ride', 'Ride'), ui.P('B', 'Back')], false)}`; },
  parts: {
    gxc(S) { return `<b>${loadOf(S).length}</b> in · room for ${rosterMax(S)}`; },
    gxd(S, ui) { const L = gxLoad(S); return gxDet(ui, L[Math.max(0, Math.min(L.length - 1, S.ldSel | 0))]); },
    head(S) { const L = loadOf(S); return `<div class="cap">Loadout · what a run deals from</div><div class="disp gold" style="font-size:5.2q;margin-top:.8q">Roster <span class="num" style="font:600 4q/1 var(--f-num)">${L.length} / ${rosterMax(S)}</span></div>`; },
    grid(S, ui) { const def = DSUI.screens.loadout, L = def.list(S), ld = loadOf(S), main = ld[0];
      let h = `<div class="abs" style="left:6q;top:17.4q;display:flex;gap:.5q">${ELS.map((e, i) => `<div class="f-etab${i === (S.ldEl || 0) ? ' on' : ''}" data-f data-id="lel${i}" data-set="${J({ ldEl: i, ldSel: 0 })}"><i class="f-dia" style="background:${EL[e]}"></i>${e}</div>`).join('')}</div>`;
      L.forEach((s, i) => { const o = ldOwn(S, s, ld[0]), inn = ld.includes(s.n), x = LC.x + (i % LC.cols) * (LC.w + LC.g), y = LC.y + Math.floor(i / LC.cols) * (LC.h + LC.g);
        h += `<div class="f-card${o ? '' : ' unk'}${o && !inn ? ' off' : ''}" data-f ${i === (S.ldSel || 0) ? 'data-first' : ''} data-id="ld${i}" data-set="${J({ ldSel: i })}" data-act="toggle:${i}" style="left:${x}q;top:${y}q;width:${LC.w}q;height:${LC.h}q;--rc:${o ? RCOL[s.r] : 'rgba(185,169,201,.18)'}">${ui.img(s.ids[0], '', o ? '' : 'lock')}<div class="cn">${o ? esc(s.n) : '? ? ?'}</div>${inn ? `<i class="in${s.n === main ? ' main' : ''}"></i>` : ''}</div>`; });
      return h; },
    side(S, ui) { const ld = loadOf(S), n = ld.length, cap = rosterMax(S), mz = monsterZones(S), sz = spellZones(S), s = DSUI.screens.loadout.list(S)[S.ldSel || 0], fo = s && ldOwn(S, s, ld[0]), m = summon(ld[0]);
      const slots = Array.from({ length: 16 }, (_, i) => { const x = i % 8 * 9.5, y = Math.floor(i / 8) * 11.5, nm = ld[i] && summon(ld[i]);
        return i >= cap ? `<div class="f-slot shut" style="left:${x}q;top:${y}q;width:8.6q;height:10.6q"></div>` : `<div class="f-slot${i === 0 ? ' main' : ''}" style="left:${x}q;top:${y}q;width:8.6q;height:10.6q">${nm ? ui.img(nm.ids[0]) : ''}</div>`; }).join('');
      return `<div class="cap" style="color:${fo ? RCOL[s.r] : 'var(--fg2)'}">${fo ? RN[s.r] + ' · ' + esc(s.job) + ' · ' + esc(s.fam) : 'Not found yet'}</div>
        <div class="disp ${fo ? 'gold' : ''}" style="font-size:4.6q;margin-top:.8q;${fo ? '' : 'color:var(--fg3)'}">${fo ? esc(s.n) : '? ? ?'}</div>
        <div class="f-info" style="font-size:1.8q;margin-top:1q;min-height:5.4q;color:${fo ? 'var(--fg)' : 'var(--fg2)'}">${fo ? esc(s.t) : 'You have not met this one. Its shape is all you know.'}</div>
        <div class="cap" style="margin-top:2.4q">Your roster · ${cap} places${cap < 16 ? ', 16 at the most' : ''}</div><div style="position:relative;height:23q;margin-top:1.4q">${slots}</div>
        <div class="cap" style="margin-top:2q">${['One rides', 'Two ride', 'Three ride', 'Four ride'][mz - 1]} at a time</div>
        <div style="position:relative;height:17q">${[0, 1, 2, 3].map(i => `<div class="f-zone${i === 0 ? ' on' : ''}${i >= mz ? ' shut' : ''}" style="left:${1.8 + i * 13}q;top:5.5q">${i === 0 && m ? ui.img(m.ids[0]) : `<span>${ZN[i]}</span>`}</div>`).join('')}</div>
        <div class="cap">Sleeves · ${sz} slot${sz > 1 ? 's' : ''}${sz < 4 ? ' · more in the Deck Box' : ''}</div>
        <div class="f-info" style="font-size:1.65q;margin-top:1q;color:var(--fg2)">Found in the run. A Sleeve is one stat for every summon, and it levels each time you take it again.</div>`; } },
  acts: { go(ui) { const S = ui.state; DSUI.screens.loadout.acts.toggle(ui, S.ldSel | 0); gxRetag(ui, gxLoad(S)); }, tile(ui) { DSUI.screens.loadout.gxTile(ui); },
    el(ui, i) { const S = ui.state; if (+i === (S.ldEl || 0)) return; S.ldEl = +i; S.ldSel = 0; S._ldKeep = true; ui._gxRail = true; ui.emit('sfx', { name: 'tab' }); ui.show('loadout', { instant: true, replace: true, push: false }); },
    toggle(ui, i) { const S = ui.state, s = DSUI.screens.loadout.list(S)[i], ld = loadOf(S), no = t => { ui.emit('sfx', { name: 'no' }); if (t) ui.toast({ color: '#ff8a4c', cap: 'The roster', title: t }); }; if (s && s.n === ld[0]) return no('Your main summon always rides'); if (!s || !own.summon(S, s)) return no('Not found yet');
      const k = ld.indexOf(s.n), cap = rosterMax(S); if (k >= 0) { ld.splice(k, 1); if (ld.length < 8) ui.toast({ color: '#ff8a4c', cap: 'The roster', title: 'Switch on ' + (8 - ld.length) + ' more to ride' }); } else if (ld.length < cap) ld.push(s.n); else return no(cap < 16 ? 'Your roster holds ' + cap + '. More places are in the Deck Box' : '16 is the most'); S.load = ld.slice(1); S.loadSet = true; ui.refresh(); } },
  keys: { MENU(ui) { if (loadOf(ui.state).length < 8) { ui.emit('sfx', { name: 'no' }); ui.toast({ color: '#ff8a4c', cap: 'The roster', title: 'Switch on at least 8' }); return; } DSUI.startRun(ui); } },
  back(ui) { if (loadOf(ui.state).length < 8) { ui.emit('sfx', { name: 'no' }); ui.toast({ color: '#ff8a4c', cap: 'The roster', title: 'Switch on at least 8' }); return; } backOr('title')(ui); } });

/* ====================================================================== THE RUN */
const PLACES = ["The Herald's Court", "The Arbiter's Seat", 'The Twin Jackals', 'The Caravan Pit', 'The Twin Cisterns', 'The Oasis Kidney', 'The Clover Tomb', 'The Dry Aqueduct', 'The Four Graves'];
const LEADS = [['#ff8a4c', 'Elite den', 'Grave Herald waits', '220 m'], ['#5ef2ff', 'The Word', 'The Four Graves', '340 m'], ['#e9c46a', 'Rest camp', 'The lit brazier', '410 m'], ['#ff5fae', 'Story', 'The Blank Face', '650 m'], ['#9ff2c8', 'Chest', 'Chest', '180 m']];
DSUI.define('intro', { name: 'Stage start and place names', group: 'The run', kind: 'world', world: S => 'temple', sky: skyNow,
  stage(S, ui) { const m = D().maps[mapIx(S.map)];
    return `<div class="ctr sh" style="top:9q" data-in="name"><div class="cap gold" style="letter-spacing:.4em">${esc(m.name)} · ${TIMES[S.act || 0]}</div><span class="orn"></span><div class="disp chroma" style="font-size:9.6q">${esc(S.area)}</div><span class="orn"></span></div>
    <div class="abs" style="left:0;right:0;bottom:11q;display:flex;justify-content:center;gap:2q">${LEADS.map(([c, a, b, dd], i) => `<div data-in="drop" data-f ${i === 2 ? 'data-first' : ''} data-id="lead${i}" data-act="lead:${i}" style="width:20q;height:28q;position:relative;background:linear-gradient(180deg,#2c1b44,#0f0a18);border-radius:1q;box-shadow:0 0 0 .3q ${c},0 0 2.4q ${c}66;margin-top:${[2, .6, 0, .6, 2][i]}q;transform:rotate(${[-6, -3, 0, 3, 6][i]}deg);padding:1.8q"><div class="cap" style="color:${c};font-size:1.4q">${a}</div><div class="disp" style="font-size:3q;margin-top:1q;line-height:1.05">${b}</div><div class="num f2 abs" style="bottom:1.6q;left:1.8q;font-size:1.8q">${dd}</div><b class="abs" style="right:1.8q;bottom:1.6q;width:1.2q;height:6q;background:linear-gradient(0deg,transparent,${c});box-shadow:0 0 1q ${c}"></b></div>`).join('')}</div>
    <div class="prompts" style="left:0;right:0;bottom:3.6q;justify-content:center">${ui.P('A', 'Mark this lead')}${ui.P('MENU', 'Ride', 'Ride')}</div>`; },
  comp(S, ui) { return mapBlock(S) + cb('Your hand of leads', LEADS.map(([c, a, b, dd]) => `<div class="tl"><span><i style="display:inline-block;width:1.4q;height:1.4q;transform:rotate(45deg);background:${c};margin-right:1.2q"></i>${b}</span><span class="num">${dd}</span></div>`).join('')); },
  acts: { lead(ui, i) { ui.set({ lead: LEADS[i][1] + ' · ' + LEADS[i][2] + ' · ' + LEADS[i][3] }); ui.show('hud', { push: false }); } },
  keys: { MENU(ui) { ui.show('hud', { push: false }); } }, back(ui) { ui.show('hud', { push: false }); } });

const WORD = 'FIFTH', WORD_LINE = 'Four came. The plot is still open.';
/* the parts of the HUD that change by whole pieces. ui.refresh('hand') redraws only that one.
   Left: the summon cards zone, four zones. Right: the Spell field, four Spell Zones, with the items over it (his words, 8:38 PM ET; all Spells since 8:59 PM) */
const HUDPARTS = {
  hand(S, ui) { const p = fusePair(S); return Array.from({ length: monsterZones(S) }, (_, i) => zoneHTML(S, ui, i)).join('') + (p ? `<div class="zlink" style="left:${ZX(p[0]) + 6}q;width:${ZX(p[1]) - ZX(p[0])}q;--za:${p[0]};--zb:${p[1]}"><b>Fuse</b></div>` : ''); },
  spells(S, ui) { return Array.from({ length: spellZones(S) }, (_, i) => spellHTML(S, ui, i)).join(''); },
  items(S, ui) { return S.items.map((id, i) => `<span data-item="${i}" style="display:block">${ui.img(id, 'width:5.2q;height:5.2q;background:rgba(20,13,32,.75);border-radius:.6q')}</span>`).join(''); } };
function hudEdge(S, ui, mini, noKit) {
  const bells = [0, 1, 2, 3].map(i => `<b class="bell" data-on="toll${i}"></b>`).join('') + '<b class="bell fifth" title="the silent fifth"></b>';
  const comp = [['#ff8a4c', 30], ['#5ef2ff', 48], ['#e9c46a', 63], ['#ff5fae', 80], ['#9ff2c8', 20]].map(([c, x]) => `<b style="position:absolute;left:${x}%;top:.5q;width:1.5q;height:1.5q;transform:rotate(45deg);background:${c};box-shadow:0 0 .8q ${c}"></b>`).join('');
  return `<div class="lowv" data-on="low:on"></div><div class="abs sh" style="left:3q;top:3q;width:38q">
     <div style="display:flex;justify-content:space-between;align-items:baseline" class="num"><span class="em" style="font-size:1.9q;letter-spacing:.16em">LIFE</span><span style="font-size:2.7q"><span data-t="lp">${S.lp}</span><span class="mut" style="font-size:1.8q"> / <span data-t="lpMax">${S.lpMax}</span></span></span></div>
     <div class="bar"><b data-w="lpPct" style="width:${S.lpPct}%"></b></div>
     <div style="display:flex;gap:1q;align-items:center;margin-top:.9q"><span class="num gold" style="font-size:1.9q">LV <span data-t="level">${S.level}</span></span><div class="bar xp" style="flex:1;height:.9q"><b data-w="xpPct" style="width:${S.xpPct}%"></b></div></div>
     <div class="cap" style="margin-top:1q;font-size:1.5q;color:var(--fg)" data-t="area">${esc(S.area)}</div>
     ${mini ? '' : `<div class="word">${WORD.split('').map((c, i) => `<b data-on="w${i}">${c}</b>`).join('')}</div>
     <div class="obj"><div class="num"><span data-t="goal">${esc(S.goal)}</span><span class="gold" data-t="goalPay">${esc(S.goalPay)}</span></div><div class="bar xp"><b data-w="goalPct" style="width:${S.goalPct}%"></b></div></div>`}</div>
   <div class="abs sh plate" style="left:50%;top:0;padding-top:2q;transform:translateX(-50%);text-align:center;width:58q">
     <div class="cap gold" style="font-size:1.4q">${TIMES[S.act || 0]} · Act ${['I', 'II', 'III'][S.act || 0]}</div>
     <div class="num" style="font-size:${mini ? 3.4 : 6.2}q;line-height:1" data-t="clock">${S.clock}</div>
     <div style="display:flex;gap:1.2q;justify-content:center;margin:.7q 0">${bells}</div>
     ${mini ? '' : `<div style="position:relative;height:2.6q;border-top:.15q solid rgba(233,196,106,.55);background:repeating-linear-gradient(90deg,rgba(233,196,106,.38) 0 .15q,transparent .15q 4q)">${comp}<span class="cap abs" style="left:50%;top:.3q;transform:translateX(-50%);font-size:1.3q">N</span></div>
     <div class="num cy" style="font-size:1.6q;margin-top:.3q" data-t="lead">${esc(S.lead)}</div>`}</div>
   <div class="abs sh num" style="right:3q;top:3q;text-align:right"><div style="font-size:2.7q" class="gold"><span data-t="runGold">${S.runGold}</span> ${GOLD}</div><div style="font-size:2q"><span data-t="kills">${S.kills}</span> defeated</div>${own.has(S, 'stakes') ? `<div style="font-size:1.8q" class="ro">Stakes ×<span data-t="stakes">${S.stakes}</span></div>` : ''}
     <div class="prompt" data-k="MENU" style="margin-top:1.2q;justify-content:flex-end">${ui.g('MENU')}<span data-pt="Pause" data-tt="Pause">Pause</span></div></div>
   ${mini ? '' : '<div class="abs" data-part="hand" style="left:0;bottom:0;width:76q;height:24q"></div>'}
   ${noKit ? '' : `<div class="abs hsl" style="right:3q;bottom:2.4q;display:flex;flex-direction:column;align-items:flex-end;gap:1q"><div style="display:flex;gap:.8q" data-part="spells"></div></div>`}`; }       /* no item row on the ride (owner's tap 10 Dec 4:01 PM ET): an item shows once as a toast when it is picked up, and the list lives in Pause */
function hudStage(S, ui, bare) { const d = duelist(S.duelist);
  return `${[['#ff8a4c', 22, 14], ['#5ef2ff', 40, 18], ['#e9c46a', 62, 12], ['#ff5fae', 78, 22]].map(([c, x, hh]) => `<div class="lamp" style="--lc:${c};left:${x}%;top:${40 - hh}q;height:${hh}q"></div>`).join('')}
    <div class="trail" style="top:66q;width:11q;height:34q"></div>
    <div class="abs float" style="left:50%;top:38q;width:34q;height:34q;margin-left:-17q">${ui.img(suitOf(S, d).id, 'width:100%')}</div>
    <div class="abs" id="dsui-dmg" style="inset:0;pointer-events:none"></div>
    ${bare ? '' : `<div class="prompts" style="left:calc(50% + 12q);top:46q;background:rgba(9,6,15,.72);padding:.9q 1.6q">${ui.P('Y', 'Open · Chest', 'Open chest')}</div>`}
    <div class="grind" data-on="grindOn:on"><div class="cap cy" style="text-align:center;font-size:1.4q;margin-bottom:1.2q">Balance · <span data-t="grindPay">${esc(S.grindPay)}</span></div><div style="position:relative"><div class="trk"></div><div class="ndl" data-w="grindPct" style="left:0;width:${S.grindPct}%"></div></div></div>
    <div class="abs sh combo plate" data-on="comboOff:off" style="left:50%;bottom:6q;padding:1q 6q;transform:translateX(-50%);text-align:center"><div class="cap ro" style="font-size:1.6q" data-t="comboTricks">${esc(S.comboTricks)}</div><div class="num chroma" style="font-size:4.2q"><span data-t="comboScore">${S.comboScore}</span> <span class="cy">×<span data-t="comboMult">${S.comboMult}</span></span></div></div>`; }
DSUI.define('hud', { name: 'In-run HUD', group: 'The run', kind: 'world', world: () => 'court', sky: skyNow, star: true, parts: HUDPARTS,
  warm: S => [DSUI.screens.meet.mouth(S)],
  edge: (S, ui) => hudEdge(S, ui, false) + DSUI.touchHTML(S, ui), stage: (S, ui) => hudStage(S, ui),
  comp: (S, ui) => mapBlock(S) + buildBlock(S, ui),
  keys: { MENU(ui) { ui.show('pause'); }, Y(ui) { ui.show('chest'); }, X(ui) { DSUI.levelUp(ui); } }, back(ui) { ui.show('pause'); },
  /* a run starts with the main creature in zone I (LOAD-06): it is summoned in as the stage opens */
  enter(ui) { const S = ui.state; DSUI.touchBind(ui); if (S._fresh) { S._fresh = false; ui.after(520, () => DSUI.life.summon(ui, null, 0)); } } });

/* ---------- the climb: how every reward opens. It starts at the lowest rarity and steps up to its own, one beat a step,
   and every step is louder: more light, more rays, more blocks, more shake, a higher note (sfx 'rarity', arg = the step).
   Items climb Common, Rare, Epic, Legendary. A summon's roll climbs Common, Uncommon, Rare, Epic, Mythic (ITEM-07). */
function climb(ui, rv, lad, r, o) { o = o || {}; const ti = Math.max(0, lad.indexOf(String(r).toLowerCase())), word = rv.querySelector('.rv-tier'), gems = rv.querySelectorAll('.rv-gems b'); let done = false, at = -1;
  const set = i => { at = i; rv.className = rv.className.replace(/\b(s\d|t-\w|idle)\b/g, '').replace(/\s+/g, ' ').trim() + ' go s' + i + ' ' + tcl(lad[i]); for (let k = 0; k <= i; k++) if (gems[k]) gems[k].classList.add('on'); if (word) { word.textContent = RN[lad[i]]; restart(word, 'st'); } };
  const ring = (i, big) => { const n = document.createElement('div'); n.className = 'rv-ring'; n.style.setProperty('--rs', (big ? 5 : 2.2) + i * (big ? 1.2 : .7)); rv.appendChild(n); setTimeout(() => n.remove(), 700); };
  const step = i => { if (done) return; set(i); ring(i); const col = RCOL[lad[i]]; hype(ui, col);
    ui.burstAt(rv, { n: 6 + i * i * 9, color: col, power: .6 + i * .28, size: .8 + i * .12 }); ui.shake(i); ui.emit('sfx', { name: 'rarity', arg: DSUI.rarityName(lad[i]), step: i });
    ui.atBeat(i === 0 && ui.ph > .6 ? 2 : 1, () => (i < ti ? step(i + 1) : open())); };
  function open() { if (done) return; done = true; if (at !== ti) set(ti); const col = RCOL[lad[ti]], top = ti === lad.length - 1; hype(ui, col); rv.classList.remove('go'); rv.classList.add('open'); ring(ti, true); if (ti >= 2) setTimeout(() => ring(ti, true), 150);
    ui.flash(col, .14 + ti * .06); ui.shake(ti + 1);
    ui.burstAt(rv, { n: 26 + ti * ti * 22, colors: top ? ['#ff5fae', '#ffd76b', '#5ef2ff', '#ffffff'] : [col, '#ffffff', col], power: 1 + ti * .3, size: 1 + ti * .15, life: .8 + ti * .15 });
    if (ti >= 2) ui.atBeat(1, () => ui.burstAt(rv, { n: 30 + ti * 20, colors: top ? ['#ff5fae', '#ffd76b', '#5ef2ff'] : [col, '#ffffff'], power: 1.2, up: true, spread: 1.2, g: 40 }));
    ui.emit('sfx', { name: 'reveal', arg: DSUI.rarityName(lad[ti]), step: ti }); if (o.done) o.done(ti); }
  step(0);
  return { skip() { if (!done) open(); } }; }
DSUI.climb = climb;

/* ---------- offers: three cards dealt from the hand face down, turned one at a time. A card's rarity climbs as it turns */
const MODS = ['Power', 'Speed', 'Reach', 'Size', 'Crit'];
function rnd(seed) { let h = (seed | 0) + 0x9e3779b9; return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }
/* a sample roll for the kit: an even spread so that every step can be seen. The game's own weights are 60, 27, 10 and 3 (SUM-08) */
const rollR = R => { const v = R(); return v < .3 ? 'c' : v < .55 ? 'u' : v < .77 ? 'r' : v < .93 ? 'e' : 'm'; };
function rollMods(R, r) { const band = { c: 6, u: 10, r: 16, e: 24, m: 34 }[r], n = { c: 2, u: 2, r: 3, e: 3, m: 4 }[r], lift = { c: 0, u: .1, r: .2, e: .3, m: .45 }[r], pool = MODS.slice(), out = [];
  for (let i = 0; i < n; i++) { const k = pool.splice(Math.floor(R() * pool.length), 1)[0]; let v = Math.round((R() * 1.3 - .35 + lift) * band); if (!v) v = 2; out.push([k, v]); } return out; }
/* S.offer = {kind, cards: [{id, n, line, t, r, lad, mods, elc, what, ix}]} comes from the game. With none, the kit deals a sample.
   No card has a price: nothing is bought inside a run (ECON-02) */
/* The level-up deal (SCR-19). While a zone is open it can deal a new summon from the pool; with four held it deals levels;
   with two at level 10 the first card is the Fuse card (FUS-03). A Spell is set in an open Spell Zone or levels where it is, and its card
   writes out the size of the step: a common step times the roll (CARD-08). */
DSUI.sampleOffer = (S, kind) => { const d = D(), seed = S.ofSeed || 0, R = rnd(seed * 7919 + kind.length);
  if (kind === 'item') { const L = d.items || []; return L.length ? [0, 1, 2].map(i => { const it = L[(seed * 3 + i * 7) % L.length]; return { id: it.id, n: it.n, line: 'Item', t: it.t, r: it.r, lad: [it.r], elc: '#e9c46a', what: 'item' }; }) : []; }
  if (kind === 'shop') return DSUI.sampleOffer(S, 'item').map((o, i) => Object.assign(o, { line: 'Item', price: 40 + 25 * i, sold: i === 2, cant: i === 1 }));
  if (kind === 'fuse') return DSUI.sampleOffer(S, 'level').map(o => Object.assign(o, { line: 'Fusion', r: 'e', lad: ['c', 'u', 'r', 'e'], mods: null, chips: null }));
  if (kind === 'final') return [['Close the Vault', 'The run ends', 'Bank the win and go to the results.', 'e'], ['Duel On', 'Then Overtime', 'The win is banked first. Then Overtime: endless hunters, a captain every 60 s, and the only place God Fusions can form.', 'l']].map(([n, line, t, r], i) => ({ id: i ? 'cd-final-duelon' : 'cd-final-close', n, line, t, r, lad: [r], elc: '#e9c46a', what: 'final' }));
  if (kind === 'altar') return DSUI.sampleOffer(S, 'level').map((o, i) => Object.assign(o, { line: i ? 'Exile' : 'Tribute', t: i ? 'Gone from every offer for the rest of the run. Nothing on your field is lost.' : 'Let it go to empty the slot. The next summon placed there starts 2 levels up.', lad: [], r: '', mods: null, chips: null, what: i ? 'exile' : 'tribute' }));
  if (kind === 'shrine') return [0, 1, 2].map(i => { const b = d.boons[(seed * 3 + i * 5) % d.boons.length]; return { id: b.id, n: b.n, line: 'Blessing', t: b.t, r: 'r', elc: '#ffd27a', what: 'boon' }; });
  const z = zones(S), up = [0, 1, 2, 3].filter(i => z[i] && z[i].lv < 10), fz = openZone(S), pair = fusePair(S), tm = spells(S), ft = tm.findIndex((t, i) => !t && i < spellZones(S)), out = [], used = [];
  const lvCard = i => { const a = z[i], s = summon(a.n), to = a.lv + 1, r = rollR(R);
    return { id: a.id || (s ? formId(s, to) : ''), n: a.n, line: `Summon · zone ${ZN[i]} · L${a.lv} → L${to}`, t: (a.fus ? '' : to === 5 ? 'Evolves into its second form. ' : to === 8 ? 'Evolves into its last form. ' : '') + (to === 10 ? 'Its last level. At level 10 it can fuse. ' : '') + (s ? s.t + '.' : 'A Fusion grows like any summon.'), r, lad: LAD_ROLL, mods: rollMods(R, r), elc: EL[hEl(a)], what: 'level', ix: i }; };
  const spellCard = fresh => { const pool = spellPool(S).filter(c => !tm.some(t => t && t.id === c.id) && !used.includes(c.id)), held = [0, 1, 2, 3].filter(i => tm[i] && tm[i].lv < 99 && !used.includes(tm[i].id)), r = rollR(R);
    if (ft >= 0 && pool.length && (fresh || !held.length)) { const c = pool[(seed * 3 + 1 + used.length) % pool.length]; used.push(c.id); return { id: c.id, n: c.n, line: `Sleeve · new · slot ${ZN[ft]}`, t: `${spellStat(c.id)} for every summon. It levels each time you take it again.`, r, lad: LAD_ROLL, chips: [`${spellAmt(c.id, spellStep(c.id, r))} ${spellStat(c.id)}`, `common step ${spellAmt(c.id, spellStep(c.id, 'c'))} × ${RMULT[r]}`], elc: '#e9c46a', what: 'spell', step: spellStep(c.id, r) }; }
    if (!held.length) return null; const i = held[(seed + used.length) % held.length], c = spellOf(tm[i].id), st = spellStep(c.id, r); used.push(c.id);
    return { id: c.id, n: c.n, line: `Sleeve · slot ${ZN[i]} · L${tm[i].lv} → L${tm[i].lv + 1}`, t: `${spellStat(c.id)} for every summon: ${spellAmt(c.id, spellTot(tm[i]))} now, ${spellAmt(c.id, spellTot(tm[i]) + st)} after.`, r, lad: LAD_ROLL, chips: [`${spellAmt(c.id, st)} ${spellStat(c.id)}`, `common step ${spellAmt(c.id, spellStep(c.id, 'c'))} × ${RMULT[r]}`], elc: '#e9c46a', what: 'spell', step: st }; };
  const newCard = () => { const pool = loadOf(S).map(summon).filter(s => s && (all(S) || s.own || s.n === loadOf(S)[0]) && !z.some(h => h && h.n === s.n)); if (fz < 0 || !pool.length) return null; const nw = pool[(seed * 5) % pool.length], r = rollR(R);
    return { id: nw.ids[0], n: nw.n, line: `New summon · takes zone ${ZN[fz]}`, t: nw.t + '.', r, lad: LAD_ROLL, mods: rollMods(R, r), elc: EL[nw.el], what: 'new' }; };
  if (pair) { const A = z[pair[0]], B = z[pair[1]], f = fusionFor(A, B); out.push({ id: fid(f), n: f.n, line: `Fusion · zone ${ZN[pair[0]]} + zone ${ZN[pair[1]]}`, t: `${A.n} and ${B.n} become one. It starts again at level 1, and zone ${ZN[pair[1]]} opens.`, r: 'm', elc: '#b26bff', what: 'fuse', a: pair[0], b: pair[1], f }); }
  else if (up.length) out.push(lvCard(up[(seed + 1) % up.length]));
  const t1 = spellCard(seed % 2 === 0); if (t1) out.push(t1); const n1 = newCard(); if (n1) out.push(n1);
  for (let k = 0; out.length < 3 && k < up.length; k++) { const i = up[(seed + 2 + k) % up.length]; if (!out.some(o => o.what === 'level' && o.ix === i)) out.push(lvCard(i)); }
  for (let k = 0; out.length < 3 && k < 3; k++) { const t2 = spellCard(k === 0); if (t2) out.push(t2); }
  /* a small hand still gets three cards: the same summon again, with a roll of its own */
  for (let k = 0; out.length < 3 && up.length && k < 3; k++) out.push(lvCard(up[(seed + k) % up.length]));
  return out.slice(0, 3); };
const offerOf = (S, kind) => (S.offer && S.offer.kind === kind && S.offer.cards) || DSUI.sampleOffer(S, kind);
/* an offer card; its words are sized in the css (oc-l, oc-n, oc-t), so a short phone screen (fit-short) can draw them wider and larger */
function offerCard(ui, o, i, n, sel, keep, row) { const left = row ? 4 + i * 32 : 88.89 - (n * 32 - 2) / 2 + i * 32, lad = o.lad || [], tl = (o.t || '').length, tlc = (tl > 110 ? ' tll' : tl > 64 ? ' tl' : '') + (o.sold ? ' sold' : o.cant ? ' cant' : '') + (o.what === 'tribute' || o.what === 'exile' ? ' w-' + o.what : '');       /* keep: the same screen again (a Broker buy), so the cards are already face up; row: a sliding row (more cards than the screen holds) */       /* (tl, tll: long words, which a short phone screen sets smaller, the longest under a smaller picture) */
  return `<div class="card ${keep ? 'fu' : 'deal'} ${o.what === 'fuse' ? 't-f foil' : lad.length ? tcl(keep ? lad[lad.length - 1] : lad[0]) + (keep && lad.length > 2 ? ' foil' : '') : 't-r'}${tlc}" data-f ${i === sel ? 'data-first' : ''} data-id="of${i}" data-set="${J({ ofSel: i })}" data-act="take:${i}" data-r="${o.r || ''}" data-lad="${lad.join(',')}" style="--i:${i};--n:${n};left:${left}q;top:18q;height:61q;width:30q;aspect-ratio:auto;--elc:${o.elc || '#e9c46a'}">
    <div class="abs" style="inset:0 0 auto 0;height:32q;background:radial-gradient(circle at 50% 62%,color-mix(in srgb,var(--rc) 55%,transparent),transparent 70%)"></div>${ui.img(o.id, 'left:14%;top:3.4q;width:72%')}
    ${lad.length ? `<div class="rib">${RN[keep ? lad[lad.length - 1] : lad[0]]}</div>` : o.what === 'fuse' ? '<div class="rib">Fusion</div>' : o.what === 'tribute' || o.what === 'exile' ? `<div class="rib">${o.what === 'tribute' ? 'Tribute' : 'Exile'}</div>` : ''}${o.price != null ? `<div class="oc-p num">${o.sold ? 'Sold' : o.price + ' coins'}</div>` : ''}
    <div class="abs oc-b" style="left:2q;right:2q;top:32q"><div class="cap gold oc-l">${esc(o.line)}</div><div class="disp oc-n">${esc(o.n)}</div><div class="f2 oc-t">${esc(o.t)}</div>${o.mods ? `<div class="mods">${o.mods.map(([k, v]) => `<span class="${v < 0 ? 'dn' : ''}">${v > 0 ? '+' : '−'}${Math.abs(v)}% ${k}</span>`).join('')}</div>` : ''}${o.chips ? `<div class="mods">${o.chips.map((c, k) => `<span class="${k ? 'dn' : ''}">${esc(c)}</span>`).join('')}</div>` : ''}</div>
    <div class="fd"></div></div>`; }
function flipCard(ui, c) { const lad = c.dataset.lad ? c.dataset.lad.split(',') : [], ti = Math.max(0, lad.indexOf(c.dataset.r)), rib = c.querySelector('.rib'); c.classList.remove('deal'); c.classList.add('fu'); restart(c, 'up'); ui.emit('sfx', { name: 'flip' });
  for (let k = 1; k <= ti; k++) ui.after(330 + (k - 1) * 150, () => { c.className = c.className.replace(/\bt-\w\b/, tcl(lad[k])).replace(/\b(up|tick)\b/g, '').replace(/\s+/g, ' '); if (k >= 2) c.classList.add('foil'); if (rib) rib.textContent = RN[lad[k]]; restart(c, 'tick'); ui.emit('sfx', { name: 'rarity', arg: DSUI.rarityName(lad[k]), step: k });
    ui.burstAt(c, { n: 4 + k * k * 5, color: RCOL[lad[k]], power: .6 + k * .25 }); if (k === ti && k >= 3) { ui.shake(k - 2); if (!c.classList.contains('ob')) ui.flash(RCOL[lad[k]], .08 + k * .03); } }); }       /* the block-cut card never flashes */
/* ---------- the block-cut look (the owner's pick, 10 Dec: Gothic night screens, the beat's sunset rings for the big moments; Library duel-summoner/ui/look-1210/block-cut-look-spec.md).
   A pick card is a stone slab with stepped corners. Its arch is a window onto a living dusk (bands that ripple like heat haze, stars, a sun, two dunes),
   and the model stands in front of the card and leans out of it as the card sways. Rarity is the material: Common plain, Uncommon a teal stamp, Rare a gold edge,
   Epic's art breaks out of the window, and the top rarities lose the window: the card fills with the sunset rings. Nothing glows and nothing flashes */
function obCard(ui, o, i, n, sel, keep) { const lad = o.lad || [], tl = (o.t || '').length, top = keep ? lad[lad.length - 1] : lad[0], w = o.what === 'tribute' || o.what === 'exile' ? ' w-' + o.what : '';
  const t = o.what === 'fuse' ? 't-f' : lad.length ? tcl(top) : w ? 't-c' : /^[curelm]$/.test(o.r || '') ? tcl(o.r) : 't-r', segs = String(o.line || '').split(' · '), tag = w ? (o.what === 'tribute' ? 'Tribute' : 'Exile') : segs[0], meta = w ? '' : segs.slice(1).join(' · ');
  const cls = `card ob ${keep ? 'fu' : 'deal'} ${t}${keep && lad.length > 2 ? ' foil' : ''}${tl > 110 ? ' tll' : tl > 64 ? ' tl' : ''}${o.sold ? ' sold' : o.cant ? ' cant' : ''}${w}${String(o.n || '').length > 15 ? ' nl' : ''}${o.mods || o.chips ? ' md' : ''}`;
  return `<div class="${cls}" data-f ${i === sel ? 'data-first' : ''} data-id="of${i}" data-set="${J({ ofSel: i })}" data-act="take:${i}" data-r="${o.r || ''}" data-lad="${lad.join(',')}" style="--i:${i};--elc:${o.elc || '#e9c46a'}">
    <i class="ob-sh"></i><div class="ob-tl"><div class="ob-p"><i><canvas class="ob-rg"></canvas></i></div><i class="ob-st"></i><div class="ob-w"><canvas></canvas><i class="ob-sun"></i><i class="ob-far"></i><i class="ob-near"></i></div>
    <div class="ob-a">${o.id ? ui.img(o.id, '', 'ob-sd') + ui.img(o.id) : ''}</div>
    <div class="ob-b"><div class="ob-k"><b>${esc(tag)}</b><em><i></i><i></i><i></i><i></i><i></i></em></div><div class="ob-n">${esc(o.n)}</div>${meta ? `<div class="ob-m">${esc(meta)}</div>` : ''}<div class="ob-t">${esc(o.t)}</div>${o.mods ? `<div class="mods">${o.mods.map(([k, v]) => `<span class="${v < 0 ? 'dn' : ''}">${v > 0 ? '+' : '−'}${Math.abs(v)}% ${k}</span>`).join('')}</div>` : ''}${o.chips ? `<div class="mods">${o.chips.map((c, k) => `<span class="${k ? 'dn' : ''}">${esc(c)}</span>`).join('')}</div>` : ''}</div>
    ${o.price != null ? `<div class="oc-p num">${o.sold ? 'Sold' : o.price + ' coins'}</div>` : ''}<div class="fd">${DSUI.sealedCard || ''}</div></div><i class="ob-mk"></i></div>`; }
/* the canvas drawings of the look, at a fraction of the screen's resolution: a canvas keeps its own buffer and redraws it each frame */
const hex3 = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], TAU = Math.PI * 2, BONE3 = [242, 230, 203];
const OB_DUSK = ['#2a1c5a', '#5a2a86', '#a8327e', '#e2683a', '#f0a45c'].map(hex3);
/* the ring palettes step up through the dusk and back down, so two neighbours are always close: sun for Fusions and the top rarities, night for bosses */
const RING_PAL = { sun: ['#2a1c5a', '#5a2a86', '#a8327e', '#e2683a', '#f0a45c', '#f0c24b', '#f0a45c', '#e2683a', '#a8327e', '#5a2a86'].map(hex3), night: ['#17132a', '#2a1c5a', '#5a2a86', '#a8327e', '#c9523f', '#a8327e', '#5a2a86', '#2a1c5a'].map(hex3) };
/* a canvas buffer at a fraction of the screen's resolution. Its size is measured only when the screen's size changes (ui.q) or the canvas is new: a size read inside
   the frame, after the frame's own writes, would force a layout every frame */
function fxBuf(cv, maxPx, ui) { const q = ui ? ui.q : 0; if (cv._q !== q || !cv._sz) { cv._q = q; cv._sz = [cv.clientWidth, cv.clientHeight]; }
  const [cw, ch] = cv._sz; if (!cw || !ch) return null; const px = Math.max(2, Math.sqrt(cw * ch / maxPx)), w = Math.max(12, Math.round(cw / px)), h = Math.max(12, Math.round(ch / px));
  let o = cv._fx; if (!o || o.w !== w || o.h !== h) { cv.width = w; cv.height = h; const ctx = cv.getContext('2d'); o = cv._fx = { ctx, img: ctx.createImageData(w, h), w, h, px }; } return o; }
const ringPulse = f => (f < .1 ? f / .1 : Math.exp(-(f - .1) * 4.5));       /* a soft rise and a slow settle */
/* the big-moment loop on the music's beats t: the rings flow outward without ever stopping (half a band a beat) and breathe with the beat; band edges blend across one
   drawn pixel; a faint six-way shimmer turns; every fourth beat a soft bone light rolls out and the field swells 2% (half that on the other beats). bw: band width in CSS px.
   Each pixel's distance and angle are kept with the buffer, so a frame is only sums and products (no root, no angle, no light outside its own thin ring) */
function drawRings(o, t, pal, bw, cx, cy) { const B = bw / o.px, n = Math.floor(t), f = t - n, down = n % 4 === 0, k = ringPulse(f) * (down ? 1 : .5), N = o.w * o.h;
  if (o.geo !== cx + ',' + cy) { o.geo = cx + ',' + cy; o.r0 = new Float32Array(N); o.ca = new Float32Array(N); o.sa = new Float32Array(N); const X = o.w * cx, Y = o.h * cy;
    for (let y = 0, i = 0; y < o.h; y++) for (let x = 0; x < o.w; x++, i++) { const dx = x - X, dy = y - Y, a = 6 * Math.atan2(dy, dx); o.r0[i] = Math.sqrt(dx * dx + dy * dy); o.ca[i] = Math.cos(a); o.sa[i] = Math.sin(a); } }
  const off = (.5 * t + .07 * Math.sin(TAU * t)) * B, isc = 1 / (1 + .02 * k), rot = t * .12, cR = .035 * Math.cos(rot), sR = .035 * Math.sin(rot), R = Math.hypot(o.w, o.h) * .6, fr = f * R * 1.2, igw = 1 / (B * .9), ga = down ? (1 - f) * .32 : 0;
  const d = o.img.data, P = RING_PAL[pal] || RING_PAL.sun, L = P.length, iB = 1 / B, e1 = 1 - 1 / B, r0 = o.r0, ca = o.ca, sa = o.sa;
  for (let i = 0, j = 0; i < N; i++) { const r = r0[i] * isc, v = (r - off) * iB, kf = Math.floor(v), q = v - kf, a = ((kf % L) + L) % L, c = P[a];
    let cr = c[0], cg = c[1], cb = c[2]; if (q > e1) { const m = (q - e1) * B, c2 = P[(a + 1) % L]; cr += (c2[0] - cr) * m; cg += (c2[1] - cg) * m; cb += (c2[2] - cb) * m; }
    const sh = 1 + ca[i] * cR - sa[i] * sR; cr *= sh; cg *= sh; cb *= sh;
    if (ga > 0) { const g = (r - fr) * igw, g2 = g * g; if (g2 < 9) { const gl = ga * Math.exp(-g2); cr += (BONE3[0] - cr) * gl; cg += (BONE3[1] - cg) * gl; cb += (BONE3[2] - cb) * gl; } }
    d[j++] = cr; d[j++] = cg; d[j++] = cb; d[j++] = 255; }
  o.ctx.putImageData(o.img, 0, 0); }
/* a card's window: the five dusk bands (or a land's own five: pal) with edges that ripple like heat haze, and a few stars blinking in the top bands (t in seconds: the window is calm on purpose).
   The ripple's waves are split into a part per column and a part per row, so no pixel takes a sine */
function drawDusk(o, t, seed, pal) { const BD = pal || OB_DUSK, W = o.w, H = o.h, sx = 97 / W, sy = 69 / H, bh = 69 / 5, ibh = 1 / bh, e = 1.2 / bh;
  if (!o.rows) { o.rows = new Float32Array(H * 3); for (let y = 0; y < H; y++) { const yy = y * sy; o.rows[y * 3] = yy; o.rows[y * 3 + 1] = Math.cos(yy * .05); o.rows[y * 3 + 2] = Math.sin(yy * .05); }
    o.cs = new Float32Array(W); o.cc = new Float32Array(W); o.c2 = new Float32Array(W); o.stars = [];
    for (let s = 0; s < 9; s++) o.stars.push([Math.floor((s * 37 + seed * 13) % W), Math.floor((s * 17 + seed * 7) % Math.max(1, H * .3)) + Math.round(H * .12), s * 1.7 + seed]); }
  const cs = o.cs, cc = o.cc, c2 = o.c2, rows = o.rows, c0 = .15 * Math.sin(t * .2);
  for (let x = 0; x < W; x++) { const u = x * sx, A = u * .11 + t * .55; cs[x] = 2.4 * Math.sin(A); cc[x] = 2.4 * Math.cos(A); c2[x] = 1.2 * Math.sin(u * .047 - t * .31); }
  const d = o.img.data; let i = 0;
  for (let y = 0; y < H; y++) { const yy = rows[y * 3], cb = rows[y * 3 + 1], sb = rows[y * 3 + 2];
    for (let x = 0; x < W; x++) { const v = (yy + cs[x] * cb + cc[x] * sb + c2[x]) * ibh + c0, fv = Math.floor(v), k = fv < 0 ? 0 : fv > 4 ? 4 : fv, q = v - fv, c = BD[k]; let r = c[0], g = c[1], b = c[2];
      if (q > 1 - e && k < 4 && v >= 0) { const m = (q - (1 - e)) / e, n2 = BD[k + 1]; r += (n2[0] - r) * m; g += (n2[1] - g) * m; b += (n2[2] - b) * m; }
      d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = 255; } }
  for (const st of o.stars) { const a = .35 + .35 * Math.sin(t * .9 + st[2]), p = (st[1] * W + st[0]) * 4; d[p] += (242 - d[p]) * a; d[p + 1] += (230 - d[p + 1]) * a; d[p + 2] += (203 - d[p + 2]) * a; }
  o.ctx.putImageData(o.img, 0, 0); }
const stillUI = ui => ui.el.classList.contains('reduce') || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
/* each frame on a pick: every card sways in 3D (about 5 degrees side to side, 3 up and down, each out of step) or leans toward the pointer or finger near it (up to 10);
   the sun and the dunes slide against the tilt, the model with it, and its hard shadow (a dark copy of the picture) slides across the card the other way, so the model
   reads as lifted off the card. Only transforms change each frame; the windows and rings redraw at 30 a second. All reads come before any write */
function obLive(ui, now) { const el = ui.el, still = stillUI(ui), t = now / 1000, beats = ui.beats || t * 2, q = ui.q;
  if (!ui._obPtr) { const P = ui._obPtr = { x: 0, y: 0, at: -1e9 }; el.addEventListener('pointermove', e => { P.x = e.clientX; P.y = e.clientY; P.at = performance.now(); }, { passive: true }); el.addEventListener('pointerleave', () => { P.at = -1e9; }); }
  const P = ui._obPtr, near = !still && now - P.at < 2500, L = [];
  el.querySelectorAll('.stage .card.ob').forEach((c, i) => { let s = c._ob; if (!s) s = c._ob = { c, tl: c.querySelector('.ob-tl'), sky: c.querySelector('.ob-w canvas'), sun: c.querySelector('.ob-sun'), far: c.querySelector('.ob-far'), near: c.querySelector('.ob-near'), art: c.querySelector('.ob-a img:not(.ob-sd)'), sd: c.querySelector('.ob-a img.ob-sd'), rg: c.querySelector('.ob-rg'), ph: i * 1.9, rx: 0, ry: 0, n: 0, i };
    if (still && s.n > 3) return; if (s.q !== q) { s.q = q; s.W = c.offsetWidth; if (s.sky) s.sky._q = null; if (s.rg) s.rg._q = null; }
    s.sq = false; if (s.n < 12 && !c.classList.contains('sq')) { const b = c.querySelector('.ob-b'); s.sq = !!b && b.scrollHeight > b.clientHeight + 1; }       /* words that still do not fit get a shorter window */
    s.rect = near ? c.getBoundingClientRect() : null; L.push(s); });
  for (const s of L) { const c = s.c, W = s.W; if (!W) continue; const k = W / 214, topR = /\bt-[lmf]\b/.test(c.className);
    if (s.sq) { c.classList.add('sq'); s.q = null; }
    let tx = still ? 0 : Math.sin(t * .7 + s.ph) * 5.5, ty = still ? 0 : Math.cos(t * .52 + s.ph * 1.3) * 3.2;
    if (s.rect) { const r = s.rect, dx = (P.x - (r.left + r.width / 2)) / r.width, dy = (P.y - (r.top + r.height / 2)) / r.height; if (Math.abs(dx) < 1.6 && Math.abs(dy) < 1.3) { tx = Math.max(-10, Math.min(10, dx * 12)); ty = Math.max(-8, Math.min(8, -dy * 10)); } }
    s.ry += (tx - s.ry) * (still ? 1 : .08); s.rx += (ty - s.rx) * (still ? 1 : .08); const ry = s.ry, rx = s.rx, bob = still ? 0 : Math.sin(t * 1.3 + s.ph) * 2, f = v => (v * k).toFixed(2) + 'px';
    s.tl.style.transform = `perspective(${Math.round(W * 4.2)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (s.sun) s.sun.style.transform = `translate(${f(-ry * .9)},${f(rx * .9 + (still ? 0 : Math.sin(t * .4 + s.ph) * 1.5))})`;
    if (s.far) s.far.style.transform = `translate(${f(-ry * .55)},${f(rx * .4)})`;
    if (s.near) s.near.style.transform = `translate(${f(-ry * .25)},${f(rx * .2)})`;
    const ax = ry * 1.7, ay = -rx * 1.5 - bob - 3; if (s.art) s.art.style.transform = `translate(${f(ax)},${f(ay)})`; if (s.sd) s.sd.style.transform = `translate(${f(ax - ry * 1.5 + 5)},${f(ay + rx * 1.2 + 9 + bob)})`;
    if (now - (s.dt || 0) >= 32 || s.n < 2) { s.dt = now; if (topR) { const o = s.rg && fxBuf(s.rg, 9000, ui); if (o) drawRings(o, still ? 0 : beats, 'sun', 16 * k, .5, .58); } else { const o = s.sky && fxBuf(s.sky, 7000, ui); if (o) drawDusk(o, still ? 0 : t, s.i); } }
    s.n++; } }
DSUI.look = { drawRings, drawDusk, fxBuf, still: stillUI, RING_PAL };
/* ---------- the big moments (look C on top of the block-cut screens): a Fusion forming and a boss arriving. The beat's sunset rings fill one side of the screen and
   flow outward on the music's own beats, the creature or boss stands large in front and rises and settles each beat (more on the downbeat), the name is the biggest
   thing read all run. A boss arrival letterboxes the ride for two bars of music. The layer lies under the run HUD, so the life, the clock and the thumbs stay on top.
   DSUI.bigMoment(ui, o): o = {kind: 'fusion' | 'boss', name, cap, line, art, parents: [{n, art}], ms}. Returns {line(text), end()} (DSUI.moment is the gallery's pops).
   While it shows, the HUD steps back (all but the touch keys) and the kit emits 'moment' {on, kind} so the page can hide its own labels too */
const PIPS5 = n => `<em>${[1, 2, 3, 4, 5].map(i => `<i${i > n ? ' class="o"' : ''}></i>`).join('')}</em>`;
DSUI.bigMoment = (ui, o) => { const el = ui.el, boss = o.kind === 'boss'; if (ui._mom) ui._mom.end(true);
  const m = document.createElement('div'); m.className = 'bm ' + (boss ? 'boss' : 'fus'); el.insertBefore(m, ui.dom.edge);
  const par = (o.parents || []).slice(0, 2).map((p, i) => `<div class="bm-pc" style="--r:${i ? 7 : -9}deg">${p.art ? ui.img(p.art) : ''}<span>${esc(p.n)}</span></div>`).join('');
  m.innerHTML = DSUI.Q(`<div class="bm-dk"></div>${boss ? '<i class="bm-lb t"></i><i class="bm-lb b"></i>' : ''}<div class="bm-rg"><canvas></canvas></div><div class="bm-art">${o.art ? ui.imgBig(o.art) : ''}</div>
    <div class="bm-tx"><div class="bm-eb">${esc(o.cap || (boss ? 'Boss' : 'Fusion'))}</div><div class="bm-nm">${esc(o.name || '')}</div>
    ${boss ? `<div class="bm-ln">${esc(o.line || '')}</div><div class="bm-bar">${'<i></i>'.repeat(16)}</div>` : `<div class="bm-tg"><b>Fusion</b>${PIPS5(5)}</div>${o.line ? `<div class="bm-ln">${esc(o.line)}</div>` : ''}${par ? `<div class="bm-par">${par}</div>` : ''}`}</div>`);
  const cv = m.querySelector('.bm-rg canvas'), img = m.querySelector('.bm-art img'), cur = ui.cur, b0 = ui.beats || 0, t0 = performance.now(), beats = boss ? 8 : 0, ms = o.ms || (boss ? 6000 : 2600), still = DSUI.look.still(ui);
  let done = false, raf = 0;
  const end = now => { if (done) return; done = true; cancelAnimationFrame(raf); el.classList.remove('bm-on'); if (ui._mom === api) { ui._mom = null; ui.emit('moment', { on: false, kind: o.kind }); } if (now) { m.remove(); return; } m.classList.remove('on'); setTimeout(() => m.remove(), 360); };
  const loop = now => { if (done) return; raf = requestAnimationFrame(loop);
    if (ui.cur !== cur || (beats && (ui.beats || 0) - b0 >= beats) || now - t0 > ms) return end();
    const t = ui.beats || now / 500, f = t - Math.floor(t), k = still ? 0 : ringPulse(f) * (Math.floor(t) % 4 === 0 ? 1 : .6), q = ui.q || 8;
    const o2 = fxBuf(cv, 60000, ui); if (o2 && (!still || !o2.n)) { drawRings(o2, still ? 0 : t, boss ? 'night' : 'sun', 7.3 * q, boss ? .62 : .58, boss ? .5 : .56); o2.n = 1; }
    if (img) img.style.transform = `translateY(${(-(boss ? 5 : 9) * .6 * k * q / 4.11).toFixed(2)}px) scale(${(1 + .012 * k).toFixed(4)})`; };
  const api = { kind: o.kind, name: o.name, line(t) { const n = m.querySelector('.bm-ln'); if (n) n.textContent = t; }, end: now => end(now) };
  ui._mom = api; el.classList.add('bm-on'); ui.emit('moment', { on: true, kind: o.kind }); requestAnimationFrame(() => { m.classList.add('on'); raf = requestAnimationFrame(loop); });
  return api; };
/* a single Fusion on offer (a chest's Fusion choice, both parents at level 10) is the Fusion's big moment: its name the biggest thing on screen, the two parents as the
   cards given up, the new creature large over the beat's rings. The creature is the one thing in hand (A or a tap takes it) */
const fuseReveal = (ui, o, cap, prompts) => `<div class="pk fr"><div class="bm-rg fr-rg"><canvas></canvas></div><div class="fr-art" data-f data-first data-id="of0" data-act="take:0">${o.id ? ui.imgBig(o.id) : ''}</div>
  <div class="pk-l"><div class="pk-h" data-in="name"><div class="pk-eb">${cap}</div><div class="bm-nm">${esc(o.n)}</div><div class="bm-tg"><b>${esc(String(o.line || 'Fusion').split(' · ')[0])}</b>${PIPS5(5)}</div>${o.t ? `<div class="fr-t">${esc(o.t)}</div>` : ''}
  ${(o.parents || []).length ? `<div class="bm-par">${o.parents.slice(0, 2).map((p, i) => `<div class="bm-pc" style="--r:${i ? 7 : -9}deg">${p.art ? ui.img(p.art) : ''}<span>${esc(p.n)}</span></div>`).join('')}</div>` : ''}</div><div class="prompts">${prompts}</div></div></div>`;
function frLive(ui, fr) { const cv = fr.querySelector('.fr-rg canvas'), img = fr.querySelector('.fr-art img'), still = stillUI(ui), t = ui.beats || performance.now() / 500, f = t - Math.floor(t), k = still ? 0 : ringPulse(f) * (Math.floor(t) % 4 === 0 ? 1 : .6), q = ui.q || 8;
  const o = cv && fxBuf(cv, 60000, ui); if (o && (!still || !o.n)) { drawRings(o, still ? 0 : t, 'sun', 7.3 * q, .58, .56); o.n = 1; }
  if (img) img.style.transform = `translateY(${(-9 * .6 * k * q / 4.11).toFixed(2)}px) scale(${(1 + .012 * k).toFixed(4)})`; }
function offerScreen(id, name, kind, title, capf, promptsf, own2) {
  DSUI.define(id, { name, group: 'The run', kind: 'pause', world: () => 'court', sky: skyNow, look: 'b',
    /* block-cut: the title and the buttons down the left, the cards across the rest of the screen at their full size, the world dimmed behind */
    stage(S, ui) { const O = offerOf(S, kind), keep = !!(S.offer && S.offer.keep), row = O.length > 4, sel = Math.min(S.ofSel == null ? 1 : S.ofSel, O.length - 1);
      if (this.look === 'b' && kind === 'fuse' && O.length === 1) return fuseReveal(ui, O[0], capf(S), promptsf(S, ui));
      if (this.look === 'b') return `<div class="pk" style="--n:${row ? 4 : O.length}"><div class="pk-l"><div class="pk-h" data-in="name"><div class="pk-eb">${capf(S)}</div><div class="pk-tt">${esc((S.offer && S.offer.kind === kind && S.offer.title) || title)}</div></div><div class="prompts">${promptsf(S, ui)}</div></div>
        <div class="pk-c${row ? ' orow' : ''}">${O.map((o, i) => obCard(ui, o, i, O.length, sel, keep)).join('')}</div></div>`;
      const cards = O.map((o, i) => offerCard(ui, o, i, O.length, sel, keep, row)).join('');
      return `<div class="ctr" style="top:4q" data-in="name"><div class="cap gold" style="letter-spacing:.4em">${capf(S)}</div><div class="disp chroma" style="font-size:6.4q">${esc((S.offer && S.offer.kind === kind && S.offer.title) || title)}</div></div>
      ${row ? `<div class="orow" style="--n:${O.length}">${cards}<i class="orow-end"></i></div>` : cards}<div class="prompts" style="left:0;right:0;justify-content:center;bottom:5q">${promptsf(S, ui)}</div>`; },
    enter(ui) { this._busy = false; [...ui.el.querySelectorAll('.stage .card.deal')].forEach((c, i) => ui.after(520 + i * 260, () => flipCard(ui, c))); },
    tick(ui, now) { if (this.look !== 'b') return; obLive(ui, now); const fr = ui.el.querySelector('.stage .fr'); if (fr) frLive(ui, fr); },
    /* the cards bounce gently on the band's beat while the music is muffled behind them: a quick lift of 0.9q and a soft landing, never longer than 70% of a beat (transform only, so the deal, flip and take keep their own translate and scale) */
    beat(ui) { if (ui.el.classList.contains('reduce') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      const lift = .9 * (ui.q || 8), ms = Math.min(380, .7 * ui.beatMs()), K = [0, .15, .3, .5, .75, 1].map(u => ({ offset: u, transform: 'translateY(' + (-lift * (u < .3 ? Math.sin(u / .3 * Math.PI / 2) : Math.cos((u - .3) / .7 * Math.PI / 2) ** 2)).toFixed(2) + 'px)' }));
      ui.el.querySelectorAll('.stage .card[data-id^="of"]').forEach(c => { if (!c.classList.contains('deal') && !c.classList.contains('taken') && !c.classList.contains('burn') && c.animate) c.animate(K, { duration: ms, easing: 'linear' }); }); },
    comp(S, ui) { const O = offerOf(S, kind), o = O[Math.min(S.ofSel == null ? 1 : S.ofSel, O.length - 1)]; return cb('Focused', `<div class="disp gold" style="font-size:4.6q">${esc(o.n)}</div><div class="cap" style="margin:.8q 0">${esc(o.line)}${o.lad ? ' · ' + RN[o.r] : ''}</div><p class="f2" style="font-size:2.3q">${esc(o.t)}</p>${o.mods ? `<div class="mods">${o.mods.map(([k, v]) => `<span class="${v < 0 ? 'dn' : ''}" style="font-size:1.9q">${v > 0 ? '+' : '−'}${Math.abs(v)}% ${k}</span>`).join('')}</div>` : ''}`) + buildBlock(S, ui); },
    acts: { take(ui, i, node) { const S = ui.state, def = DSUI.screens[id], o = offerOf(S, kind)[i]; if (def._busy || !o) return; if (own2 && own2.take) return own2.take(ui, i, node, o, def);
        def._busy = true; ui.emit('act', { screen: id, name: 'taken', arg: i });
        ui.el.querySelectorAll('.stage .card[data-id^="of"]').forEach(c => { c.classList.remove('deal', 'up', 'tick'); c.classList.add('fu', c === node ? 'taken' : 'burn'); });
        ui.burstAt(node, { n: 34, color: RCOL[o.r] || '#e9c46a', power: 1 }); ui.emit('sfx', { name: 'take', arg: DSUI.rarityName(o.r) });
        ui.after(540, () => { S.ofSeed = (S.ofSeed || 0) + 1; S.offer = null; if (o.what === 'fuse') { S.fuNow = { a: o.a, b: o.b }; ui.show('fusion', { push: false }); } else ui.show('hud', { push: false, then: () => DSUI.took(ui, o) }); }); } },
    keys: { Y(ui) { const S = ui.state; if (kind !== 'level' || !own.tool(S, 'redraw') || S.redraws < 1) return ui.emit('sfx', { name: 'no' }); S.redraws--; S.ofSeed = (S.ofSeed || 0) + 1; ui.show(id, { instant: true, push: false }); },
      X(ui) { const S = ui.state; if (kind !== 'level' || !own.tool(S, 'exile') || S.exiles < 1) return ui.emit('sfx', { name: 'no' }); S.exiles--; S.ofSeed = (S.ofSeed || 0) + 2; ui.show(id, { instant: true, push: false }); } },
    /* a level-up must be taken, unless the Pass tool is owned */
    back(ui) { const S = ui.state; if (kind === 'level') { if (!own.tool(S, 'pass')) return ui.emit('sfx', { name: 'no' }); ui.emit('act', { screen: id, name: 'pass' }); S.ofSeed = (S.ofSeed || 0) + 1; S.offer = null; } ui.show('hud', { push: false }); } }); }
offerScreen('levelup', 'Level-up offer', 'level', 'Choose one', S => 'Level ' + S.level, (S, ui) => ui.P('A', 'Take') + (own.tool(S, 'redraw') ? ui.P('Y', 'Redraw · ' + S.redraws) : '') + (own.tool(S, 'exile') ? ui.P('X', 'Exile · ' + S.exiles) : '') + (own.tool(S, 'pass') ? ui.P('B', 'Pass') : ''));
offerScreen('shrine', 'Shrine of blessings', 'shrine', 'The shrine answers', S => 'Shrine ring · one full lap', (S, ui) => ui.P('A', 'Take') + ui.P('B', 'Ride on'));
/* a free item: the Witness Stones, a park's prize, the Press (a copy of one held); the game names which in S.offer.cap and S.offer.title */
offerScreen('witness', 'Item', 'item', 'Take one', S => (S.offer && S.offer.kind === 'item' && S.offer.cap) || 'Witness Stones', (S, ui) => ui.P('A', 'Take') + ui.P('B', 'Leave it for later'));
/* the Relic Broker's stall: a buy keeps the stall open (the game sends the same screen again with that card sold), a sold or too-dear card says no */
offerScreen('broker', 'Relic Broker', 'shop', 'The Relic Broker', S => 'Coins · ' + ((S.offer && S.offer.coins) || 0), (S, ui) => ui.P('A', 'Buy') + ui.P('B', 'Leave the stall'), {
  take(ui, i, node, o, def) { if (o.sold || o.cant) { ui.emit('sfx', { name: 'no' }); if (node) restart(node, 'nope'); return; }
    def._busy = true; ui.emit('act', { screen: 'broker', name: 'taken', arg: i }); ui.burstAt(node, { n: 34, color: RCOL[o.r] || '#e9c46a', power: 1 }); ui.emit('sfx', { name: 'take', arg: DSUI.rarityName(o.r) });
    node.classList.add('sold'); const p = node.querySelector('.oc-p'); if (p) p.textContent = 'Sold'; } });
/* a Fusion choice from a chest (two parents at level 10) or the Fusion Reactor; the game names which in S.offer.cap and S.offer.title */
offerScreen('fusepick', 'Fusion choice', 'fuse', 'Fusion', S => (S.offer && S.offer.kind === 'fuse' && S.offer.cap) || 'Both parents are level 10', (S, ui) => ui.P('A', S.offer && S.offer.title === 'Fusion Reactor' ? 'Choose' : 'Fuse') + ui.P('B', 'Leave it for later'));
/* the Final Altar at the end of a won run: bank the win now, or bank it and ride on into Overtime; it must be answered */
offerScreen('finalpick', 'The Final Altar', 'final', 'The Final Altar', S => 'Victory · the win is banked', (S, ui) => ui.P('A', 'Choose'));
/* the Altar of Tribute: give up a card on the field, or exile one never owned; one use */
offerScreen('altar', 'Altar of Tribute', 'altar', 'Altar of Tribute', S => 'Tribute one of yours, or exile one', (S, ui) => ui.P('A', 'Choose') + ui.P('B', 'Leave it for later'));

/* a chest is earned, never bought: each kind says what earned it */
const CHESTS = [{ art: 'chestCard', n: 'Chest', how: "the place's goal", say: "You met the place's goal" }, { art: 'chestRich', n: 'Chest', how: 'the Word was spoken', say: 'The Word was spoken' }, { art: 'chestRich', n: 'Chest', how: 'an elite fell', say: 'An elite fell' }];       /* one Chest (ITEM-09): the better Chest is the Chest model in its richer palette */
/* the chest opening as a big moment (owner's yes 10 Dec 3:31 PM ET; look spec "Chest opening as a big moment"): the world dimmed, the sunset rings flowing on the right,
   the chest three times its old size bobbing slowly over a hard ground shadow, how it was earned and its name at title size on the left, a gold Open, and a dark
   Leave it only where the game lets a chest be left (S.chest.leave; the desert's item chests cannot be). Open throws the item out of the chest as a face-down card onto
   the pick screen; it turns and its rarity climbs one beat a step (no chest shows its rarity until it opens). A chest holds one item, so the line says so */
function chestB(S, ui, k, it) { const ch = S.chest || {}, leave = ch.leave !== false, lad = LAD_ITEM.slice(0, Math.max(0, LAD_ITEM.indexOf(it.r)) + 1);
  const card = obCard(ui, { id: it.id, n: it.n, line: 'Item', t: it.t, r: it.r, lad, elc: '#e9c46a', what: 'item' }, 0, 1, -1, false);
  return `<div class="cmw ph-0"><div class="cm"><div class="bm-rg"><canvas></canvas></div><i class="cm-gd"></i><div class="cm-ch" data-f data-first data-id="cm-ch" data-act="go">${ui.imgBig(k.art)}</div></div>
   <div class="pk" style="--n:1"><div class="pk-l"><div class="pk-h" data-in="name"><div class="cm-a"><div class="pk-eb">${esc(ch.line || k.say)}</div><div class="bm-nm">${esc(k.n).replace(' ', '<br>')}</div><div class="bm-ln">One item inside.</div></div>
     <div class="cm-b"><div class="pk-eb">${esc(k.n)}</div><div class="pk-tt">Yours</div></div></div>
     <div class="prompts" data-ph="0">${ui.P('A', 'Open')}${leave ? ui.P('B', 'Leave it') : ''}</div><div class="prompts" data-ph="1">${ui.P('A', 'Skip')}</div>
     <div class="prompts" data-ph="2">${ui.P('A', 'Take')}${DSUI.charges(S).chestRedraws ? ui.P('X', 'Redraw · ' + (S.chestRedraws || 0)) : ''}${leave ? ui.P('B', 'Leave it') : ''}</div></div>
   <div class="pk-c">${card}</div></div></div>`; }
/* each frame while the chest is shut or opening: the rings flow on the beat, the chest rises and settles once every four beats and its shadow narrows as it rises */
function cmLive(ui, w) { const cv = w.querySelector('.cm .bm-rg canvas'), img = w.querySelector('.cm-ch img'), gd = w.querySelector('.cm-gd'), still = stillUI(ui), t = ui.beats || performance.now() / 500, q = ui.q || 8;
  const o = cv && fxBuf(cv, 60000, ui); if (o && (!still || !o.n)) { drawRings(o, still ? 0 : t, 'sun', 7.3 * q, .55, .52); o.n = 1; }
  const up = still ? 0 : .5 - .5 * Math.cos(t * Math.PI / 2); if (img) img.style.transform = `translateY(${(-1.7 * q * up).toFixed(2)}px)`; if (gd) gd.style.transform = `scaleX(${(1 - .1 * up).toFixed(3)})`; }
/* the thrown card turns and climbs one beat a step, each step louder (the climb, on the block-cut card: a new material each step, no glow, no flash) */
function cardClimb(ui, c, o) { const lad = c.dataset.lad ? c.dataset.lad.split(',') : [], ti = Math.max(0, lad.indexOf(c.dataset.r)); let done = false, at = 0;
  const set = k => { at = k; c.className = c.className.replace(/\bt-\w\b/, tcl(lad[k])).replace(/\b(up|tick)\b/g, '').replace(/\s+/g, ' '); if (k >= 2) c.classList.add('foil'); restart(c, 'tick'); };
  const fin = () => { if (done) return; done = true; if (at !== ti) set(ti); const col = RCOL[lad[ti]] || '#e9c46a'; ui.burstAt(c, { n: 18 + ti * ti * 14, color: col, power: 1 + ti * .25, size: 1 + ti * .12 }); if (ti >= 3) ui.shake(1);
    ui.emit('sfx', { name: 'reveal', arg: DSUI.rarityName(lad[ti]), step: ti }); if (o && o.done) o.done(ti); };
  const step = k => { if (done) return; if (k > ti) return fin(); set(k); ui.emit('sfx', { name: 'rarity', arg: DSUI.rarityName(lad[k]), step: k }); ui.burstAt(c, { n: 4 + k * k * 5, color: RCOL[lad[k]], power: .6 + k * .25 }); ui.atBeat(1, () => step(k + 1)); };
  c.classList.remove('deal', 'out'); c.classList.add('fu'); restart(c, 'up'); ui.emit('sfx', { name: 'flip' }); ui.atBeat(1, () => (ti > 0 ? step(1) : fin()));
  return { skip: fin }; }
/* A (or a tap on the chest or the card): shut, open it; opening, skip to the end; open, take it */
function chestGo(ui, w) { const S = ui.state, def = DSUI.screens.chest, { it } = def.cur(S), c = w.querySelector('.card.ob'); if (!c || def._busy) return;
  if (w.classList.contains('ph-0')) { w.className = 'cmw ph-1'; ui.emit('sfx', { name: 'chest-open' }); const ch = w.querySelector('.cm-ch'), a = ch.getBoundingClientRect(), b = c.getBoundingClientRect();
    c.style.setProperty('--fx', (a.left + a.width / 2 - b.left - b.width / 2).toFixed(1) + 'px'); c.style.setProperty('--fy', (a.top + a.height * .55 - b.top - b.height / 2).toFixed(1) + 'px');
    c.classList.remove('deal'); restart(c, 'out'); ui.burstAt(ch, { n: 26, color: '#f0c24b', power: 1 }); def._c = null; def._skip = false;
    ui.after(560, () => { if (!c.isConnected) return; def._c = cardClimb(ui, c, { done() { w.className = 'cmw ph-2'; ui.refresh(); } }); if (def._skip) def._c.skip(); }); ui.refresh(); return; }
  if (w.classList.contains('ph-1')) { if (def._c) def._c.skip(); else def._skip = true; return; }
  def._busy = true; ui.emit('act', { screen: 'chest', name: 'taken', arg: it.id }); c.classList.remove('up', 'tick'); c.classList.add('taken'); ui.burstAt(c, { n: 34, color: RCOL[it.r] || '#e9c46a', power: 1 }); ui.emit('sfx', { name: 'take', arg: DSUI.rarityName(it.r) });
  ui.after(540, () => { S.ofSeed = (S.ofSeed || 0) + 1; S.chest = null; ui.show('hud', { push: false, then: () => DSUI.took(ui, { what: 'item', id: it.id, n: it.n, t: it.t, r: it.r, quiet: true }) }); }); }
/* S.chest = {kind: 0 | 1 | 2, item: 'it-...'} comes from the game. No chest shows its rarity until it opens (ITEM-03) */
DSUI.define('chest', { name: 'Chest: the climb', group: 'The run', kind: 'pause', world: () => 'temple', sky: skyNow, star: true, look: 'b',
  cur(S) { const c = S.chest || {}, pool = D().items; return { k: CHESTS[(c.kind == null ? (S.ofSeed || 0) : c.kind) % 3], it: (c.item && pool.find(i => i.id === c.item)) || pool[((S.ofSeed || 0) * 13 + 3) % pool.length] }; },
  stage(S, ui) { const { k, it } = this.cur(S), full = S.items.length >= 6, pr = 'left:0;right:0;justify-content:center;bottom:5q';
    if (this.look === 'b') return chestB(S, ui, k, it);
    return `<div class="rvw ph-0">
     <div class="abs" style="left:6q;top:6q" data-in><div class="cap">${esc(S.area)}</div><div class="disp gold" style="font-size:5.6q">${k.n}</div><div class="num gold" style="font-size:2.2q">${S.chest && S.chest.line ? esc(S.chest.line) : 'Earned · ' + k.how}</div></div>
     <div class="rv s0 t-c idle" style="left:60q;top:60q"><div class="rv-glow"></div><div class="rv-rays"></div><div class="rv-rays b"></div><div class="rv-beam"></div><div class="rv-chest">${ui.img(k.art)}</div><div class="rv-seam"></div><div class="rv-item">${ui.img(it.id)}</div><div class="rv-tier"></div><div class="rv-gems">${LAD_ITEM.map(r => `<b style="--gc:${RCOL[r]}"></b>`).join('')}</div></div>
     <div class="rv-info ${tcl(it.r)}" style="left:104q;top:26q;width:64q"><div class="rq rel" style="padding:4q 4.4q"><div class="cap" style="color:var(--rc);letter-spacing:.3em">${RN[it.r]} item</div><div class="disp gold" style="font-size:6q;margin:.6q 0 1.2q">${esc(it.n)}</div><p class="f2" style="font-size:2.5q;margin:0">${esc(it.t)}</p><div class="cap" style="margin-top:2.4q">${full ? 'Your six places are full' : 'Takes place ' + (S.items.length + 1) + ' of 6'}</div></div></div>
     <div class="prompts" data-ph="0" style="${pr}">${ui.P('A', 'Open')}${ui.P('B', 'Leave it')}</div>
     <div class="prompts" data-ph="1" style="${pr}">${ui.P('A', 'Skip')}</div>
     <div class="prompts" data-ph="2" style="${pr}">${ui.P('A', 'Take')}${DSUI.charges(S).chestRedraws ? ui.P('X', 'Redraw · ' + (S.chestRedraws || 0)) : ''}${ui.P('B', 'Leave it')}</div>
     <div data-f data-first data-act="go" style="position:absolute;left:36q;top:14q;width:48q;height:72q;opacity:0"></div></div>`; },
  comp(S, ui) { if (this.look === 'b') return '';       /* the big moment fills the screen; the old six empty places are not drawn (no empty slots) */
    return cb('Your items', `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1.4q">${Array.from({ length: 6 }, (_, i) => `<div style="aspect-ratio:1;background:#140d20;box-shadow:inset 0 0 0 .3q var(--line)">${S.items[i] ? ui.img(S.items[i], 'width:100%') : ''}</div>`).join('')}</div>`) +
      cb('The climb', LAD_ITEM.map(r => `<div class="tl"><span><i style="display:inline-block;width:1.4q;height:1.4q;transform:rotate(45deg);background:${RCOL[r]};margin-right:1.2q;box-shadow:0 0 1q ${RCOL[r]}"></i>${RN[r]}</span><span class="num" style="color:${RCOL[r]}">${D().items.filter(i => i.r === r).length}</span></div>`).join('')) + cb('', `<p class="mut" style="font-size:2.1q;margin:0">No chest shows its rarity until it opens. It starts at Common and climbs, one beat a step.</p>`); },
  enter() { this._busy = false; this._c = null; this._skip = false; },
  tick(ui) { const w = this.look === 'b' && ui.el.querySelector('.stage .cmw'); if (!w) return; if (!w.classList.contains('ph-2')) cmLive(ui, w); if (!w.classList.contains('ph-0')) obLive(ui, performance.now()); },
  acts: { take(ui) { const w = ui.el.querySelector('.stage .cmw'); if (w) chestGo(ui, w); },
    go(ui) { const cw = ui.el.querySelector('.stage .cmw'); if (cw) return chestGo(ui, cw); const S = ui.state, def = DSUI.screens.chest, w = ui.el.querySelector('.rvw'), rv = w.querySelector('.rv'), { k, it } = def.cur(S);
      if (w.classList.contains('ph-0')) {
        w.className = 'rvw ph-1'; ui.emit('sfx', { name: 'chest-open' }); def._c = climb(ui, rv, LAD_ITEM, it.r, { done() { w.className = 'rvw ph-2'; ui.refresh(); } }); ui.refresh(); }
      else if (w.classList.contains('ph-1')) { if (def._c) def._c.skip(); }
      else { ui.emit('act', { screen: 'chest', name: 'taken', arg: it.id }); S.ofSeed = (S.ofSeed || 0) + 1; S.chest = null; ui.show('hud', { push: false, then: () => DSUI.took(ui, { what: 'item', id: it.id, n: it.n, t: it.t, r: it.r, quiet: true }) }); } } },
  /* the Chest Redraw upgrade: send back what the chest gave and let it climb again */
  keys: { A(ui) { const w = ui.el.querySelector('.stage .cmw'); if (w) return chestGo(ui, w); DSUI.screens.chest.acts.go(ui); },
    X(ui) { const S = ui.state, def = DSUI.screens.chest, w = ui.el.querySelector('.rvw') || ui.el.querySelector('.stage .cmw'); if (!w || !w.classList.contains('ph-2') || !(S.chestRedraws > 0)) return ui.emit('sfx', { name: 'no' });
      const { k, it } = def.cur(S), pool = D().items.filter(i => i.id !== it.id); S.chestRedraws--; S.chest = { kind: CHESTS.indexOf(k), item: pool[Math.floor(Math.random() * pool.length)].id }; ui.emit('act', { screen: 'chest', name: 'redraw' }); ui.show('chest', { instant: true, push: false }); ui.press('A'); } },
  back(ui) { const w = ui.el.querySelector('.rvw') || ui.el.querySelector('.stage .cmw'), def = DSUI.screens.chest; if (w && w.classList.contains('ph-1')) { if (def._c) def._c.skip(); else def._skip = true; return; } if (def._busy || (ui.state.chest && ui.state.chest.leave === false)) return ui.emit('sfx', { name: 'no' }); ui.state.chest = null; ui.state.ofSeed = (ui.state.ofSeed || 0) + 1; ui.show('hud', { push: false }); } });

/* S.fuNow = {a, b} comes from the Fuse card of a level-up: the two zones that fuse. With none, the screen pages through the Codex */
DSUI.define('fusion', { name: 'Fusion', group: 'The run', kind: 'pause', sky: 'void',
  now: S => { const z = zones(S), n = S.fuNow; return n && z[n.a] && z[n.b] ? [z[n.a], z[n.b]] : null; },
  pick(S) { const p = this.now(S); return p ? fusionFor(p[0], p[1]) : D().fusions[(S.fuSel || 0) % D().fusions.length]; },
  stage(S, ui) { const f = this.pick(S), p = this.now(S), pa = p ? [hArt(p[0]), hArt(p[1])] : f.pa && f.pa[0] && f.pa[1] ? f.pa : ['wyv3', 'hat3'], names = p ? [p[0].n, p[1].n] : f.parents.filter(Boolean);
    return `${seal('left:58.9q;top:6q;width:60q', 'vio')}<div class="halo" style="left:48.9q;top:0;width:80q;height:80q;--hc:rgba(178,107,255,.4)"></div>
    <div class="abs" style="left:6q;top:22q;width:40q;opacity:.92" data-in>${ui.img(pa[0], 'width:100%')}</div><div class="abs" style="right:6q;top:22q;width:40q;opacity:.92;transform:scaleX(-1)" data-in>${ui.img(pa[1], 'width:100%')}</div>
    <div class="abs float" data-hero style="left:50.9q;top:2q;width:76q;height:66q"></div>
    <div class="ctr" style="bottom:12q" data-in="name"><div class="cap vi" style="letter-spacing:.4em">Fusion · ${(f.els && f.els.length ? f.els : [f.el]).filter(Boolean).join(' + ') || 'two become one'}</div><div class="disp chroma" style="font-size:8q">${esc(f.n)}</div><div class="f2" style="font-size:2.3q">${esc(names.length === 2 ? names.join(' L10 + ') + ' L10' : 'Two level 10 summons')}. Two zones become one${p ? ', and zone ' + ZN[Math.max(S.fuNow.a, S.fuNow.b)] + ' opens' : ''}.</div></div>
    <div class="prompts" style="left:0;right:0;justify-content:center;bottom:4q">${ui.P('A', 'Fuse')}${p ? '' : ui.P('X', 'Another')}${ui.P('B', 'Not now')}</div><div data-f data-first data-act="fuse" style="position:absolute;left:50.9q;top:2q;width:76q;height:66q;opacity:0"></div>`; },
  hero(S) { return { model: fid(DSUI.screens.fusion.pick(S)) }; },
  comp(S) { const f = DSUI.screens.fusion.pick(S); return cb('New summon', `<div class="disp vi" style="font-size:4.6q">${esc(f.n)}</div><p class="f2" style="font-size:2.3q">${esc(f.t || 'Something neither of them was.')}</p>`) + cb('What it keeps', tl('First parent\'s attack', 'kept') + tl('Second parent\'s attack', 'kept') + tl('A new layer', 'added', 'vi') + tl('Its sound', 'a chord of both')) + cb('', tl('Starts again at', 'level 1') + tl('Its zone', 'the lower of the two') + tl('The other zone', 'opens') + tl('Fuses again', 'at level 10')); },
  acts: { fuse(ui) { const S = ui.state, def = DSUI.screens.fusion, f = def.pick(S), p = S.fuNow && def.now(S) ? [S.fuNow.a, S.fuNow.b] : fusePair(S); S.fuNow = null; ui.show('hud', { push: false, then: () => { if (p) ui.after(260, () => DSUI.life.fuse(ui, p[0], p[1], f)); } }); } },
  keys: { X(ui) { if (ui.state.fuNow) return; ui.state.fuSel = ((ui.state.fuSel || 0) + 1) % D().fusions.length; ui.show('fusion', { instant: true, push: false }); } }, back(ui) { ui.state.fuNow = null; ui.show('hud', { push: false }); } });

/* Meeting a duelist on the layout (the owner's yes 11 Dec, look page version 19 "meet"; look spec "Meeting a duelist on the layout"): the world stays behind, no glow. The
   duelist's own picture stands big left of centre on the sand (286 tall at 960x411), three-quarter to you, with a hard shadow and a slow idle, as on the duelist select. The
   words sit where every detail panel sits (x604-928, bottom on the body line y352): a DUELIST chip and NAME · TITLE in small caps, then the line at title size arriving a word
   at a time. A tall screen gives the figure its spare height (--gw), as the detail windows do. Ride on sits where Back sits; Who else waits here, then Duel (the one gold button) end at the right. The same words and the same three choices as before */
const mtWords = t => esc(t).split(' ').map(w => `<span>${w}</span>`).join(' ');
DSUI.css += UQ(`
.dsui .gx.open{background:none}
.dsui .mt-sh{position:absolute;left:calc(168u - var(--gw) * .33);bottom:24u;width:calc(190u + var(--gw) * .66);height:14u;background:rgba(23,19,42,.45);clip-path:polygon(8% 0,92% 0,100% 100%,0 100%)}
.dsui .mt-who{position:absolute;left:calc(125u - var(--gw) * .5);bottom:30u;width:calc(286u + var(--gw));height:calc(286u + var(--gw));transform-origin:50% 100%;animation:mtIdle 4.8s ease-in-out infinite;pointer-events:none}
.dsui .mt-who img{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;filter:drop-shadow(-8u 8u 0 rgba(23,19,42,.35))}
.dsui .mt-tap{position:absolute;left:calc(150u - var(--gw) * .4);bottom:30u;width:calc(236u + var(--gw) * .8);height:calc(286u + var(--gw));cursor:pointer}
.dsui .gx .mt-tap.foc{outline:none !important}
.dsui .mt-plate{position:absolute;left:572u;bottom:59u;width:324u;box-sizing:border-box;border:max(1px,2u) solid #000;background:linear-gradient(#211a3a 0 calc(100% - 7u),#0d0a1c 0);padding:18u 18u 26u}
.dsui .mt-plate .who{display:flex;align-items:center;gap:8u;font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.04em;color:var(--lbSa);text-transform:uppercase;white-space:nowrap;overflow:hidden}
.dsui .mt-plate .who b{flex:none;padding:2u 8u 3u;font:inherit;color:#17132a;background:var(--lbU)}
.dsui .mt-line{margin:16u 0 0;font:800 30u/1.12 var(--f-disp);color:var(--lbB)}
.dsui .mt-line span{opacity:0;transition:opacity .3s}
.dsui .mt-line span.on,.dsui.reduce .mt-line span{opacity:1}
.dsui .gx-ft.r{left:auto;right:0}
.dsui.look-b .gx .prompt.pri{color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 3u),var(--lbGd) 0)}
.dsui.reduce .mt-who{animation:none}
@keyframes mtIdle{0%,100%{transform:perspective(600px) rotateY(-7deg) translateY(0)}25%{transform:perspective(600px) rotateY(0deg) translateY(-5u)}50%{transform:perspective(600px) rotateY(7deg) translateY(0)}75%{transform:perspective(600px) rotateY(0deg) translateY(-5u)}}
`);
DSUI.define('meet', { name: 'Duelist at their ring', group: 'The run', kind: 'world', world: () => 'evening', sky: S => 'map:' + S.map + ':1', bpm: 96, look: 'b',
  who(S) { const m = D().maps[mapIx(S.map)]; return D().duelists.find(d => d.name === m.rivals[(S.act || 0) > 1 ? 1 : (S.meetIx || 0) % 3]) || D().duelists[1]; },
  mouth(S) { return mouthOf(S, this.who(S).id); },
  /* the line comes in a word at a time (all at once with Reduce motion) */
  enter(ui) { const sp = ui.el.querySelectorAll('.stage .mt-line span'); if (!sp.length) return; if (ui.el.classList.contains('reduce')) { sp.forEach(n => n.classList.add('on')); return; }
    let i = 0; const step = () => { if (i < sp.length && sp[i].isConnected) { sp[i++].classList.add('on'); ui.after(170, step); } }; ui.after(260, step); },
  stage(S, ui) { const d = this.who(S);
    if (this.look === 'b') return `<div class="gx open mt"><div class="gx-in"><i class="mt-sh"></i><div class="mt-who">${ui.imgBig('d2-' + d.id)}</div><div class="mt-tap" data-f data-first data-act="duel"></div>
      <div class="mt-plate"><div class="who"><b>Duelist</b>${esc(d.name)} · ${esc(d.title)}</div><p class="mt-line">${mtWords('“' + d.line + '”')}</p></div>
      <div class="gx-ft">${ui.P('B', 'Ride on')}</div><div class="gx-ft r">${ui.P('X', 'Who else waits here')}${ui.P('Y', 'Duel').replace('class="prompt', 'class="prompt pri')}</div></div></div>`;
    return `<div class="halo" style="left:58.9q;top:8q;width:60q;height:60q;--hc:rgba(255,216,74,.4)"></div><div class="abs" data-hero style="left:48.9q;top:4q;width:80q;height:72q"></div>
    <div class="abs sh" style="left:6q;right:6q;bottom:8q" data-in><div class="cap gold" style="letter-spacing:.3em">${esc(d.name)} · ${esc(d.title)}</div><div class="disp" style="font-size:5q;margin-top:.8q;line-height:1.1">“${esc(d.line)}”</div></div>
    <div class="prompts" style="right:6q;top:6q;flex-direction:column;align-items:flex-end;gap:1.6q">${ui.P('Y', 'Duel')}${ui.P('X', 'Who else waits here')}${ui.P('B', 'Ride on')}</div><div data-f data-first data-act="duel" style="position:absolute;left:48.9q;top:4q;width:80q;height:72q;opacity:0"></div>`; },
  hero(S) { return { model: 'd2-' + DSUI.screens.meet.who(S).id }; },
  comp(S, ui) { const d = DSUI.screens.meet.who(S), m = mainOf(d); return cb('Their main summon', `<div style="display:flex;gap:2.4q;align-items:center"><div style="width:14q;flex:none">${card(ui, m.ids[m.ids.length - 1], 'position:relative;width:100%', { r: 'r', el: m.el, form: 3 })}</div><div><div class="disp" style="font-size:3.6q">${esc(m.n)}</div><div class="f2" style="font-size:2q">${d.group === 'secret' ? 'A secret duelist fields four.' : 'One creature, and it is strong.'}</div></div></div>`) +
      cb('The stakes', tl('Win', 'they are yours to ride as', 'gold') + tl('Lose', 'the run ends', 'em')) + (d.idle ? cb('While they wait', `<p class="f2" style="font-size:2.1q;margin:0">${esc(d.idle)}</p>`) : '') + (d.hint ? cb('On Hard they hint', `<p class="mut" style="font-size:2.1q;margin:0;font-style:italic">${esc(d.hint)}</p>`) : ''); },
  acts: { duel(ui) { ui.show('boss', { push: false }); } }, keys: { Y(ui) { ui.show('boss', { push: false }); }, X(ui) { ui.state.meetIx = ((ui.state.meetIx || 0) + 1) % 3; ui.show('meet', { instant: true, push: false }); } }, back(ui) { ui.show('hud', { push: false }); } });
/* Meeting a duelist in a run (the owner's tap 11 Dec 10:23 AM ET, "Show it, then the duel starts"; look spec "Meeting a duelist on the layout"): the same figure and words plate over
   the ride, the line a word at a time, no buttons; the game holds the meeting until the line is out plus a short beat (src/sim/duel.js DUEL.word, wordLead: the same 170 and 260 ms
   as here) and then starts the duel on its own, which ends this. The HUD steps back as for a big moment; a Hard hint is the game's banner once the duel starts.
   DSUI.meetMoment(ui, {id, name, title, line, ms}) returns {says(text), live(), end(now)} */
DSUI.css += UQ(`
.dsui .bm.meetm,.dsui .bm.meetm *{pointer-events:none}
.dsui .bm.meetm{z-index:6}
.dsui .bm.meetm .gx{top:0;bottom:0;left:0;right:0}
.dsui.mt-on .edge .in>.tc{opacity:.2;transition:opacity .25s}
`);
DSUI.meetMoment = (ui, o) => { const el = ui.el; if (ui._mom) ui._mom.end(true);
  const m = document.createElement('div'); m.className = 'bm meetm'; ui.dom.edge.after(m);       /* over the touch keys (z 5), which step back under it and still take a touch */
  m.innerHTML = DSUI.Q(`<div class="gx open mt"><div class="gx-in"><i class="mt-sh"></i><div class="mt-who">${ui.imgBig('d2-' + o.id)}</div>
    <div class="mt-plate"><div class="who"><b>Duelist</b>${esc(o.name)}${o.title ? ' · ' + esc(o.title) : ''}</div><p class="mt-line">${mtWords('“' + o.line + '”')}</p></div></div></div>`);
  let done = false; const sp = m.querySelectorAll('.mt-line span'), said = o.name + ': "' + o.line + '"';
  const end = now => { if (done) return; done = true; el.classList.remove('bm-on', 'mt-on'); if (ui._mom === api) { ui._mom = null; ui.emit('moment', { on: false, kind: 'meet' }); } if (now) { m.remove(); return; } m.classList.remove('on'); setTimeout(() => m.remove(), 360); };
  const api = { kind: 'meet', name: o.name, says: t => !done && t === said, live: () => !done, end: now => end(now) };
  ui._mom = api; el.classList.add('bm-on', 'mt-on'); ui.emit('moment', { on: true, kind: 'meet' });
  requestAnimationFrame(() => { m.classList.add('on'); if (el.classList.contains('reduce')) { sp.forEach(n => n.classList.add('on')); return; } const t0 = performance.now(); let i = 0; const step = () => { if (done) return; const n = Math.min(sp.length, Math.floor((performance.now() - t0 - 260) / 170) + 1); while (i < n) sp[i++].classList.add('on'); if (i < sp.length) setTimeout(step, 40); }; setTimeout(step, 260); });       /* by the clock, not by steps: a slow frame never puts the words behind the game's hold */
  setTimeout(() => end(), o.ms || 12000);       /* only if the game never says the duel began */
  return api; };

DSUI.define('boss', { name: 'Boss from the sky', group: 'The run', kind: 'world', world: () => 'night', sky: S => 'map:' + S.map + ':2', bpm: 102,
  who: S => D().foes.filter(f => f.boss)[(S.bossIx || 0) % D().foes.filter(f => f.boss).length],
  parts: HUDPARTS, edge: (S, ui) => hudEdge(S, ui, true),
  stage(S, ui) { const b = this.who(S);
    return `<div class="halo" style="left:53.9q;top:10q;width:70q;height:70q;--hc:rgba(255,95,174,.3)"></div><div class="abs" data-hero style="left:38.9q;top:16q;width:100q;height:70q" data-in="drop"></div>
    <div class="abs sh" style="left:50%;top:14q;transform:translateX(-50%);width:90q;text-align:center" data-in="name"><div class="disp chroma" style="font-size:5.4q">${esc(b.n)}</div><div class="bar boss" style="margin-top:1q;height:1.8q"><b style="width:100%"></b></div><div style="display:flex;justify-content:space-between;margin-top:.6q" class="cap"><span>${esc(b.tell ? 'Tell: ' + b.tell : b.sub)}</span><span>${esc(b.answer ? 'Answer: ' + b.answer : '')}</span></div></div>
    <div class="ctr sh" style="bottom:22q"><div class="cap ro" style="letter-spacing:.4em">The clock brings it to you</div></div>
    <div class="prompts" style="left:0;right:0;justify-content:center;bottom:4q">${ui.P('X', 'Next boss')}${ui.P('B', 'Back to the ride')}</div>`; },
  hero(S) { return { model: DSUI.screens.boss.who(S).id, spin: true, yaw: .3 }; },
  comp(S) { const b = DSUI.screens.boss.who(S); return cb('Boss · ' + esc(b.sub), `<div class="disp em" style="font-size:4.6q">${esc(b.n)}</div><p class="f2" style="font-size:2.3q">${esc(b.t)}</p>`) + cb('Read it', tl('Tell', esc(b.tell || 'one beat before every hit')) + tl('Your answer', esc(b.answer || 'ride round it'))) + (b.bio ? cb('', `<p class="mut" style="font-size:2.1q;margin:0;font-style:italic">${esc(b.bio)}</p>`) : '') + cb('', `<p class="mut" style="font-size:2.1q;margin:0">Every tell starts one beat before the hit. Reading the music is reading the fight.</p>`); },
  keys: { X(ui) { ui.state.bossIx = (ui.state.bossIx || 0) + 1; ui.show('boss', { instant: true, push: false }); }, MENU(ui) { ui.show('pause'); } }, back(ui) { ui.show('hud', { push: false }); } });

/* the game's own edit: the park objectives of the run (S.parks, from src/sim/parkobj.js through the bridge): each park met, the park the rider is in first, its zones with what
   each pays and how far it is (a fired one struck through), the others one line each; none met, nothing drawn */
const parkLine = P => `<div class="tl" style="font-size:1.9q;padding:.5q 0"><span><span class="disp gold" style="font-size:2.3q">${esc(P.name)}</span></span><span class="num mut" style="font-size:1.9q">${P.rows.filter(r => r.done).length} of ${P.rows.length} done${P.extra ? ' · ' + esc(P.extra) : ''}</span></div>`;
const parksBlock = S => (S.parks && S.parks.length ? `<div class="cap" style="margin-top:1.8q">Parks · objectives${S.parks.length > 2 ? ' · ' + S.parks.length + ' met this run' : ''}</div>${S.parks.slice(0, 2).map((P, i) => (i > 0 || !P.here ? parkLine(P) : `<div style="margin-top:.6q">
  <div style="display:flex;justify-content:space-between;align-items:baseline;gap:2q"><span class="disp gold" style="font-size:2.5q">${esc(P.name)}${P.here ? ' <span class="mut" style="font-size:1.7q;letter-spacing:.12em">· HERE</span>' : ''}</span><span class="num mut" style="font-size:1.9q">${esc(P.extra || '')}</span></div>
  ${P.rows.length ? P.rows.map(r => `<div class="tl" style="font-size:1.95q;padding:.45q 0;${r.done ? 'opacity:.5' : ''}"><span style="${r.done ? 'text-decoration:line-through' : ''}"><i style="display:inline-block;width:1.2q;height:1.2q;transform:rotate(45deg);background:${r.col};margin-right:1.3q"></i>${esc(r.goal)}</span><span class="num" style="color:${r.col};font-size:1.9q;letter-spacing:.08em">${esc(r.prize.toUpperCase())} · ${esc(r.state)}</span></div>`).join('') : '<div class="mut" style="font-size:2q">Pickups only</div>'}</div>`)).join('')}` : '');       // the park the rider is in, in full, and one more as a line (the panel holds no more)
/* Pause in the look (owner's yes 10 Dec 3:42 PM ET, look spec "Collection and Pause in the look"): the ride dimmed behind, the front menu's slanted panel with the clock, the time
   of day and the land over "Paused", the same rows as the front menu; on the right one plate with the run so far: the hand (bone cards, an open zone dark, a locked one not drawn),
   the Sleeves in use with what each gives, every item carried (the ride has no item row since 10 Dec 4:01 PM ET), then Defeated, Level and Gold picked up */
/* the run's list on Pause shows whole rows only: when it is longer than the plate it is cut into pages between rows (a heading stays with its first row), and a plate under
   it says how many more there are; a tap or A turns the page, and the last page leads back to the top. Measured once per screen size */
function pzFit(ui) { const L = ui.el.querySelector('.stage .pzl'), mo = ui.el.querySelector('.stage .pz-more'); ui._pzQ = ui.q; if (!L || !mo) return;
  const R = [...L.children].flatMap(n => n.classList.contains('pzi') ? [...n.children] : [n]); R.forEach(n => n.classList.remove('pz-off')); mo.classList.add('pz-off'); L._pg = null;
  if (L.scrollHeight <= L.clientHeight + 1) return; mo.innerHTML = '<i></i>0 more'; mo.classList.remove('pz-off'); const H = L.clientHeight - 2; let pg = 0, top = R[0].offsetTop;
  R.forEach((n, i) => { const lead = i > 0 && R[i - 1].classList.contains('pzk') && +R[i - 1].dataset.pg === pg && R[i - 1].offsetTop > top ? R[i - 1] : null;
    if (n.offsetTop > top && n.offsetTop + n.offsetHeight - top > H) { pg++; top = (lead || n).offsetTop; if (lead) lead.dataset.pg = pg; } n.dataset.pg = pg; });
  L._pg = { n: pg + 1, at: 0, R }; pzPage(L, mo, 0); }
function pzPage(L, mo, at) { const P = L._pg; if (!P) return; P.at = at; P.R.forEach(n => n.classList.toggle('pz-off', +n.dataset.pg !== at)); L.scrollTop = 0;
  const more = P.R.filter(n => n.classList.contains('pzr') && +n.dataset.pg > at).length; mo.innerHTML = at < P.n - 1 ? `<i></i>${more} more` : '<i class="up"></i>Back to the top'; }
function pauseB(S, ui) { const rows = [['Resume', 'hud'], ['Options', 'options']].concat(own.door(S, 'bestiary') ? [['Collection', 'bestiary']] : [], [[DSUI.practicing && DSUI.practicing() ? 'End practice' : 'Give up the run', 'results']]);
  const hand = [0, 1, 2, 3].filter(i => i < monsterZones(S)).map(i => { const h = zones(S)[i]; return h ? `<span class="pzc${h.main ? ' main' : ''}">${ui.img(hArt(h))}<b>${h.lv}</b></span>` : '<span class="pze"></span>'; }).join('');
  const sl = spells(S).filter(Boolean).map(t => { const c = spellOf(t.id); return `<div class="pzr">${ui.img(c.id)}<span>${esc(c.n)}</span><em>${spellAmt(t.id, spellTot(t))}</em><b>L${t.lv}</b></div>`; }).join('');
  const its = (S.items || []).map(id => { const it = D().items.find(x => x.id === id); return it ? `<div class="pzr">${ui.img(id)}<span>${esc(it.n)}</span></div>` : ''; }).join('');
  const parks = (S.parks || []).slice(0, 2).map(P => `<div class="pzr pzp"><span>${esc(P.name)}</span><em>${P.rows.filter(r => r.done).length} of ${P.rows.length} done</em></div>`).join('');
  return `<div class="abs fr-cap" data-deal style="--d:0;left:6q;top:5q"><span data-t="clock">${S.clock}</span> · ${S.fifth ? 'The Fifth Seat' : TIMES[S.act || 0] + ' · ' + esc(D().maps[mapIx(S.map)].name)}</div>
    <div class="abs fr-logo sm" data-deal style="--d:0;left:6q;top:9.6q">Paused</div>
    <div class="fr-rows" style="top:28q">${rows.map(([n, go], i) => `<div class="fr-row" data-f ${i === 0 ? 'data-first' : ''} data-id="p${i}" data-act="go:${go}" data-deal style="--d:${i + 1}"><i></i><span>${n}</span></div>`).join('')}</div>
    ${S.sealCode ? `<div class="abs fr-cap pz-seal" data-deal style="--d:5;left:6q;bottom:13q">Run code ${esc(S.sealCode)}</div>` : ''}
    <div class="pzs" data-deal style="--d:2"><div class="pzl"><div class="pzk">Your hand</div><div class="pzh">${hand}</div>
      ${sl ? `<div class="pzk">Sleeves</div>${sl}` : ''}${its ? `<div class="pzk">Items · ${S.items.length}</div><div class="pzi${S.items.length > 3 ? ' two' : ''}">${its}</div>` : ''}${parks ? `<div class="pzk">Parks</div>${parks}` : ''}</div><div class="pz-more pz-off" data-f data-id="pzm" data-act="more"></div>
      <div class="pzn"><div><span>Defeated</span><b>${S.kills | 0}</b></div><div><span>Level</span><b>${S.level | 0}</b></div><div><span>Gold picked up</span><b>${S.runGold | 0}</b></div>${own.has(S, 'stakes') ? `<div><span>Stakes</span><b>×${S.stakes}</b></div>` : ''}</div></div>
    ${dealt(foot(ui, [ui.P('A', 'Choose'), ui.P('B', 'Resume')], false), 6)}`; }
DSUI.define('pause', { name: 'Pause', group: 'The run', kind: 'pause', world: () => 'court', sky: skyNow, look: 'b', front: 'menu',
  enter(ui) { if (this.look === 'b') ui._pzQ = null; },
  tick(ui) { if (this.look === 'b' && ui._pzQ !== ui.q) pzFit(ui); },
  stage(S, ui) { if (this.look === 'b') return pauseB(S, ui); return `<div class="abs" style="left:6q;top:6q" data-in><div class="cap"><span data-t="clock">${S.clock}</span> · ${TIMES[S.act || 0]} · ${esc(D().maps[mapIx(S.map)].name)}</div><div class="disp gold" style="font-size:8q">Paused</div></div>
    <div class="menu" style="left:6q;top:27q;width:50q">${[['Resume', 'hud'], ['Options', 'options']].concat(own.door(S, 'bestiary') ? [['Collection', 'bestiary']] : [], [[DSUI.practicing && DSUI.practicing() ? 'End practice' : 'Give up the run', 'results']]).map(([n, go], i) => `<div class="mi" data-f ${i === 0 ? 'data-first' : ''} data-id="p${i}" data-act="go:${go}" data-in>${n}</div>`).join('')}</div>
    <div class="rq" style="left:64q;right:6q;top:6q;bottom:12q" data-in></div>
    <div class="abs" style="left:68q;right:10q;top:9q"><div class="cap">Summon zones</div><div style="display:flex;gap:2q;margin-top:1.2q">${[0, 1, 2, 3].map(i => zoneHTML(S, ui, i, { rel: true })).join('')}
       <div style="flex:1;min-width:0;margin-left:1q"><div class="cap">Items · ${S.items.length} of 6</div><div style="display:flex;gap:.8q;margin-top:1q;flex-wrap:wrap">${S.items.map(id => ui.img(id, 'width:7.4q;height:7.4q;background:#140d20')).join('')}</div></div></div>
     <div class="cap" style="margin-top:2.2q">Sleeve slots · each is one stat for every summon</div><div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 4q;margin-top:.8q">${[0, 1, 2, 3].map(i => spellRow(S, ui, i)).join('')}</div>
     <div style="margin-top:1.6q;display:grid;grid-template-columns:1fr 1fr;gap:0 4q">${tl('Defeated', S.kills)}${tl('Tribute picked up', S.runGold)}${tl('Level', S.level)}${own.has(S, 'stakes') ? tl('Stakes', '×' + S.stakes) : ''}</div>${parksBlock(S)}</div>
    ${foot(ui, [ui.P('A', 'Choose', ''), ui.P('B', 'Resume')], true)}`; },
  comp(S, ui) { if (this.look === 'b') return S.parks && S.parks.length ? cb('Parks', parksBlock(S)) : '';       /* the run's plate holds the rest; the sample leads were the kit's own */
    return mapBlock(S) + cb('Leads', LEADS.map(([c, a, b, dd]) => `<div class="tl"><span><i style="display:inline-block;width:1.4q;height:1.4q;transform:rotate(45deg);background:${c};margin-right:1.2q"></i>${b}</span><span class="num">${dd}</span></div>`).join('')); },
  acts: { go(ui, to) { if (to === 'hud') ui.show('hud', { push: false }); else if (to === 'results') { if (DSUI.practicing && DSUI.practicing()) return; ui.state.won = false; ui.show('results', { push: false }); } else ui.show(to); },
    more(ui) { const L = ui.el.querySelector('.stage .pzl'), mo = ui.el.querySelector('.stage .pz-more'); if (L && L._pg) { pzPage(L, mo, (L._pg.at + 1) % L._pg.n); ui.emit('sfx', { name: 'tab' }); } } }, back(ui) { ui.show('hud', { push: false }); } });

/* ====================================================================== AFTER */
DSUI.define('throat', { name: 'Stage clear: the tally', group: 'After', kind: 'world', over: true, sky: S => 'map:' + S.map + ':' + Math.min(2, (S.act || 0) + 1), bpm: 96,
  stage(S, ui) { const doors = [[D().boons[0].id, 'A boon', D().boons[0].n], ['it-chimera-key', 'A Reactor charge', 'Fuse sooner'], ['coin', 'Tribute', '+150']];
    return `<div class="abs sh" style="left:6q;top:8q;width:72q"><div class="cap gold" style="letter-spacing:.3em" data-in>${TIMES[S.act || 0]} cleared</div><div class="disp chroma" style="font-size:7q;margin-bottom:2q" data-in="name">The Stone Arbiter falls</div>
     ${[['Defeated', S.kills], ['Longest combo', 12480], ['Places done', 6], ['Chests', 4], ['Tribute picked up', S.runGold]].map(([a, b]) => `<div class="tl" data-tally style="font-size:2.8q"><span>${a}</span><span class="num" data-count="${b}">0</span></div>`).join('')}</div>
    <div class="abs" style="right:6q;top:10q;display:flex;gap:2.6q">${doors.map(([m, a, b], i) => `<div data-f ${i === 0 ? 'data-first' : ''} data-id="door${i}" data-act="door:${i}" data-in="drop" style="width:24q;height:56q;position:relative;background:linear-gradient(180deg,#2c1b44,#0f0a18);border-radius:1q;box-shadow:0 0 0 .3q var(--gold-d)">${ui.img(m, 'width:100%;margin-top:4q')}<div class="abs" style="bottom:2.4q;left:2q;right:2q"><div class="cap">${a}</div><div class="disp" style="font-size:3.2q;line-height:1.05">${esc(b)}</div></div></div>`).join('')}</div>
    <div class="abs cap" style="right:6q;top:69q;width:78q;text-transform:none;letter-spacing:.02em;font-size:2.2q;text-align:right">You keep riding. Steer through one door to take it.</div>`; },
  comp: (S, ui) => mapBlock(S) + cb('Next act', tl('Time', TIMES[Math.min(2, (S.act || 0) + 1)]) + tl('Band', '96 beats a minute') + tl('Your build', 'carries over')),
  acts: { door(ui, i) { const S = ui.state; if (+i === 2) S.runGold = (S.runGold || 0) + 150; S.act = Math.min(2, (S.act || 0) + 1); ui.set({ clock: '12:00', toll0: false, toll1: false, toll2: false, toll3: false }); S._t = 720; ui.show('intro', { push: false }); } }, back(ui) { ui.show('hud', { push: false }); } });

DSUI.define('results', { name: 'Run results', group: 'After', kind: 'pause', look: 'b', sky: S => 'map:' + S.map + ':1', world: () => 'court',
  /* block-cut (the owner's approved look, 10 Dec): the world where the run ended, dimmed; the title and the buttons down the left; the run as a bone paper slip that counts
     up one line per beat with the gold stamped last; the closest quests as tickets with ten gold blocks. S.tally and S.near come from the game (dsui-bridge.js results);
     the numbers below are the gallery's sample only */
  stage(S, ui) { const d = duelist(S.duelist), won = !!S.won, kept = S.runGold || S._bank || 0;
    const T = S.tally || [['Defeated', S.kills], ['Best combo', 18220], ['Park goals', 9], ['Chests', 4], ['Fusions', 2]], NR = S.near || [['Medium on this map', 'Beat the morning boss', 1], ['Board: ' + d.boards[3].n, d.boards[3].earn, .72], ['A new duelist', 'Beat one at their ring', .2]];
    const B = [['Ride again', 'again'], ['Deck Box', 'deckbox']].concat(own.has(S, 'pool') ? [['Loadout', 'loadout']] : [], [['Title', 'title']]);
    return `<div class="rs"><div class="rs-l"><div data-in="name"><div class="rs-eb">${won ? 'The great boss falls · ' + DIFF[S.diff || 0][0] : 'Fell at ' + esc(S.clock) + ' · ' + TIMES[S.act || 0]}</div><div class="rs-tt">${won ? 'The duel moves on' : 'The desert keeps you'}</div></div>
      <div class="rs-b">${B.map(([n, a], i) => `<div class="rb${i ? '' : ' go'}" data-f ${i === 0 ? 'data-first' : ''} data-id="r${i}" data-act="go:${a}">${n}</div>`).join('')}</div></div>
     <div class="rs-s" data-in><i class="rs-sh"></i><div class="rs-p"><div class="rs-k">Run slip · ${esc((S.area || mapName(S)) + ' · ' + DIFF[S.diff || 0][0])}</div><i class="rs-r"></i>
      ${T.map(([a, b]) => `<div class="rs-row" data-tally><span>${esc(a)}</span><b data-count="${b | 0}">0</b></div>`).join('')}<i class="rs-r"></i>
      <div class="rs-gold" data-tally><span>Gold banked</span><b class="rs-st" data-count="${kept}" data-pre="+">0</b></div></div></div>
     ${NR.length ? `<div class="rs-n" data-in><div class="rs-k">Nearly there</div>${NR.map(([a, b, v]) => `<div class="rs-t"><div class="rs-th"><span>${esc(a)}</span><b>${Math.round(v * 100)}%</b></div><div class="rs-tx">${esc(b)}</div><div class="rs-sg">${Array.from({ length: 10 }, (_, k) => `<i${k < Math.floor(v * 10 + 1e-6) ? ' class="on"' : ''}></i>`).join('')}</div></div>`).join('')}</div>` : ''}</div>
    <div class="prompts rs-pr">${ui.P('A', 'Choose', '')}${S.tally ? '' : ui.P('X', 'Win or fall', 'Win or fall')}<span class="vw">${ui.P('VIEW', 'Details')}</span></div>`; },
  /* (the game keeps no record of what ended a run or what it met first, so the panel says only what it knows: the old "What ended it" and "New in the Bestiary" were the kit's stand-ins) */
  comp(S) { return (S.won ? cb('You won', `<p class="f2" style="font-size:2.3q;margin:0">The last Mouth closes behind you. On Hard the gate in the sky arena stays open for the Last Hand.</p>`) : '') + cb('Tribute', tl('Picked up this run', '+ ' + (S._bank || 0)) + tl('Lost by falling', 'nothing') + tl('In the Deck Box now', GOLD + ' ' + S.gold)); },
  /* the tally banks everything the run picked up, won or lost (ECON-02) */
  enter(ui) { const S = ui.state; if (S.runGold > 0) { S._bank = S.runGold; S.gold = (S.gold || 0) + S.runGold; S.runGold = 0; ui.emit('act', { screen: 'results', name: 'banked', arg: S._bank }); ui.refresh(); } },
  acts: { go(ui, a) { if (a === 'again') DSUI.startRun(ui); else ui.show(a, { push: false }); } }, keys: { X(ui) { if (ui.state.tally) return; ui.state.won = !ui.state.won; ui.show('results', { instant: true, push: false }); } }, back: 'title' });       // (X flips won and fell in the gallery only: a real run's results say what happened)

/* ====================================================================== moments: every pop a run needs.
   Each one is a call the game makes when the thing happens. None of them takes the controls, and nothing stops the card. */
const ORD = ['first', 'second', 'third', 'fourth'];
const ARRIVE = [['The Grave Herald', 'The far bell you have been hearing turns out to be his.'], ['The Sealed Warden', ''], ['The Twin Jackal Idols', ''], ['The last minute', 'The band thins. The compass shows where it will walk in.']];
function dropItem(ui, r) { const S = ui.state, pool = D().items.filter(i => i.r === r), it = pool[Math.floor(Math.random() * pool.length)] || D().items[0];
  if (S.items.length >= 6) S.items.shift(); S.items.push(it.id); ui.refresh('items');
  ui.toast({ r: it.r, ladder: LAD_ITEM, names: RN, capTail: ' item', art: it.id, title: it.n, text: it.t }); }
/* ====================================================================== a summon's whole life in a run (SCR-18), and the Spell Zones (SCR-19).
   The game calls these when the thing happens. Each one changes the state, redraws its own zone and plays its animation. None takes the controls.
     DSUI.life.summon(ui, {n, lv, r}, zone)   a summon takes a zone: it flies in from the rider, lands, and its rim climbs to its roll. Returns the zone
     DSUI.life.fire(ui, zone)                 it attacks: the card kicks
     DSUI.life.level(ui, zone, {r})           +1 level: a pip and the number. At 5 and 8 it evolves. At 10 it is crowned
     DSUI.life.ready(ui)                      two are at level 10: a Fusion is ready (the game calls level; this follows by itself)
     DSUI.life.fuse(ui, a, b, fusion)         two zones become one, the higher zone opens. fusion = {n, id, el}
     DSUI.life.spell(ui, id, {r, step})       a Spell is set in an open Spell Zone, or levels where it is. r is the roll's rarity, step the gain of this level
   Between calls the game sets sc0..sc3 (0 to 1: how close each summon is to its next attack) with ui.set.
   DSUI.dmg(ui, n, x, y) draws a damage number at x%, y% of the stage. */
const zEl = (ui, i) => ui.el.querySelector(`[data-part="hand"] [data-zone="${i}"]`), tEl = (ui, i) => ui.el.querySelector(`[data-part="spells"] [data-spell="${i}"]`);
const still = ui => ui.el.classList.contains('reduce');
const fx = (n, cls, ms) => { if (!n) return; restart(n, cls); clearTimeout(n['_' + cls]); n['_' + cls] = setTimeout(() => n.classList.remove(cls), ms || 600); };
function say(z, word, col) { const n = z && z.querySelector('.zsay'); if (!n) return; n.textContent = word; n.style.setProperty('--sc', col || '#fff'); fx(n, 'go', 1500); }
function ring(z, col, big, delay) { if (!z) return; const n = document.createElement('i'); n.className = 'zring'; n.style.setProperty('--zc', col); n.style.setProperty('--rs', big || 2.4); if (delay) n.style.animationDelay = delay + 'ms'; z.appendChild(n); setTimeout(() => n.remove(), 720 + (delay || 0)); }
/* a copy of a zone as it was, laid over the new one for the length of a change (an evolve, a Fusion) */
function ghost(ui, z, cls) { if (!z || still(ui)) return null; const g = z.cloneNode(true); g.classList.add('zghost', cls); g.removeAttribute('data-zone'); g.querySelectorAll('[data-hand],[data-sx]').forEach(n => { n.removeAttribute('data-hand'); n.removeAttribute('data-sx'); }); g.querySelectorAll('.zring').forEach(n => n.remove()); return g; }
function growPop(ui, h, from, at) { const f = formOf(h.lv);
  if (ui.el.classList.contains('look-b') && ui.el.classList.contains('k-world')) return;       /* on the ride (look spec "Hero lane"): the summon's own card in the hand shows it (its new form, the step and the word on its plate), never a glowing pop over the rider */
  const n = ui.pop(`<div class="grow"><div class="card t-e">${ui.img(from, '', 'a1')}${ui.img(hArt(h), '', 'b2')}<span class="lv">${h.lv}</span><div class="pips">${[1, 2, 3].map(k => `<b class="${k <= f ? 'on' : ''}"></b>`).join('')}</div></div><div><div class="cap vi" style="letter-spacing:.3em">Level ${h.lv} · it evolves</div><div class="disp chroma" style="font-size:5.4q">${esc(h.n)}</div><div class="f2" style="font-size:2.1q">${f === 3 ? 'Its last form.' : 'Its second form.'} It does something new, not only more.</div></div></div>`, ui.beatMs() * 7);
  setTimeout(() => { if (n.isConnected) n.querySelector('.grow').classList.add('done'); }, at); }
DSUI.dmg = (ui, n, x, y) => { const host = ui.el.querySelector('#dsui-dmg'); if (!host || !(ui.state.opt || {}).dmg) return; const e = document.createElement('div'); e.className = 'dmg'; e.textContent = n; e.style.left = x + '%'; e.style.top = y + '%'; host.appendChild(e); setTimeout(() => e.remove(), 720); };
const life = DSUI.life = {
  summon(ui, entry, ix) { const S = ui.state; S.hand = zones(S);
    if (entry) { if (ix == null || ix < 0) ix = openZone(S); if (ix < 0 || ix >= monsterZones(S)) return -1; S.hand[ix] = Object.assign({ lv: 1, r: 'c' }, entry); }
    const h = S.hand[ix]; if (!h) return -1; ui.set({ ['sc' + ix]: 0 }); ui.refresh('hand');
    const z = zEl(ui, ix), c = z && z.querySelector('.zc'), col = EL[hEl(h)] || '#b26bff', ti = h.fus ? 0 : Math.max(0, LAD_ROLL.indexOf(h.r || 'c'));
    ui.emit('sfx', { name: 'summon', arg: DSUI.rarityName(h.r || 'c') }); if (!z) return ix;
    fx(c, 'zin', 600);
    if (ti > 0 && !still(ui)) { c.className = c.className.replace(/\bt-\w\b/, 't-c').replace(/\bfoil\b/, '');
      for (let k = 1; k <= ti; k++) ui.after(560 + k * 170, () => { if (!c.isConnected) return; c.className = c.className.replace(/\bt-\w\b/, tcl(LAD_ROLL[k])); if (k >= 2) c.classList.add('foil'); fx(c, 'tick', 300); ui.burstAt(c, { n: 4 + k * k * 4, color: RCOL[LAD_ROLL[k]], power: .5 + k * .2 }); ui.emit('sfx', { name: 'rarity', arg: DSUI.rarityName(LAD_ROLL[k]), step: k }); if (k === ti && k >= 3) ui.shake(k - 2); }); }
    ui.after(still(ui) ? 0 : 430, () => { ring(z, col, 2.6); ui.burstAt(c, { n: 26, colors: [col, '#ffffff', '#b26bff'], power: .9 }); say(z, h.main ? 'Main summon' : 'Summoned', col); });
    return ix; },
  fire(ui, ix) { const z = zEl(ui, ix), c = z && z.querySelector('.zc'); if (c) restart(c, 'fire'); },
  level(ui, ix, o) { o = o || {}; const S = ui.state; S.hand = zones(S); const h = S.hand[ix]; if (!h || h.lv >= 10) return;
    const zo = zEl(ui, ix), from = hArt(h), col = EL[hEl(h)] || '#b26bff'; h.lv++; if (o.r && LAD_ROLL.indexOf(o.r) > LAD_ROLL.indexOf(h.r || 'c')) h.r = o.r;
    const evo = !h.fus && (h.lv === 5 || h.lv === 8), g = evo ? ghost(ui, zo, 'chg') : null, T = g ? 520 : 0;
    ui.refresh('hand'); const z = zEl(ui, ix); if (!z) return; const c = z.querySelector('.zc'), pip = z.querySelectorAll('.zpips b')[h.lv - 1], num = z.querySelector('.zlv');
    if (evo) { if (g) { z.parentNode.appendChild(g); setTimeout(() => g.remove(), T); c.style.setProperty('--ed', T + 'ms'); fx(c, 'zevo', T + 560); }
      ui.emit('sfx', { name: 'grow', arg: formOf(h.lv) }); if (!o.quiet) growPop(ui, h, from, T);
      ui.after(T, () => { ring(z, '#b26bff', 3.2); ring(z, col, 2.2, 120); ui.burstAt(c, { n: 56, colors: ['#b26bff', '#ffffff', col], power: 1.1 }); ui.flash('#b26bff', .14); ui.shake(2); say(z, h.lv === 8 ? 'Final form' : 'Evolved', '#d9b8ff'); fx(pip, 'new', 500); fx(num, 'roll', 400); }); }
    else if (h.lv >= 10) life.crown(ui, ix);
    else { fx(c, 'tick', 300); fx(pip, 'new', 500); fx(num, 'roll', 400); say(z, 'Level ' + h.lv, col); ui.burstAt(pip || c, { n: 10, colors: [col, '#ffffff'], power: .5, size: .7 }); ui.emit('sfx', { name: 'summon-level', arg: h.lv }); } },
  /* level 10: the crown drops on. The game does not call this; level does */
  crown(ui, ix) { const S = ui.state, z = zEl(ui, ix); ui.emit('sfx', { name: 'max' }); if (!z) return; const c = z.querySelector('.zc');
    fx(z, 'maxin', 1000); fx(c, 'tick', 300); ring(z, '#e9c46a', 3); ring(z, '#ffffff', 2, 140); ui.burstAt(c, { n: 46, colors: ['#e9c46a', '#ffffff', '#fff3c4'], power: 1.1, up: true, spread: 2.4, g: 50 }); ui.shake(1); say(z, 'Level 10', '#ffd76b');
    const p = fusePair(S); if (p && p.includes(ix)) ui.atBeat(3, () => life.ready(ui)); },
  ready(ui) { const p = fusePair(ui.state); if (!p) return; ui.banner({ tone: 'violet', cap: 'Two at level 10', title: 'A Fusion is ready', sub: 'Your next level-up offers it.' }); ui.emit('sfx', { name: 'fuse-ready' });
    p.forEach(i => { const z = zEl(ui, i); if (z) { ring(z, '#b26bff', 2.8); ui.burstAt(z.querySelector('.zc'), { n: 18, color: '#b26bff', power: .7 }); } }); fx(ui.el.querySelector('.zlink'), 'in', 700); },
  fuse(ui, a, b, f) { const S = ui.state; S.hand = zones(S); const A = S.hand[a], B = S.hand[b]; if (!A || !B || a === b) return; f = f || fusionFor(A, B);
    const lo = Math.min(a, b), hi = Math.max(a, b), gs = [lo, hi].map(i => ghost(ui, zEl(ui, i), 'mrg')), T = gs[0] ? 500 : 0, col = EL[f.el || (f.els && f.els[0])] || EL[hEl(A)] || '#b26bff';
    S.hand[lo] = { n: f.n, lv: 1, r: 'm', fus: true, id: fid(f), el: f.el || (f.els && f.els[0]) || hEl(A) }; S.hand[hi] = null; ui.set({ ['sc' + lo]: 0, ['sc' + hi]: 0 });
    ui.refresh('hand'); ui.emit('sfx', { name: 'fuse', arg: f.n }); const host = ui.el.querySelector('[data-part="hand"]'), z = zEl(ui, lo), zo = zEl(ui, hi); if (!z) return; const c = z.querySelector('.zc');
    gs.forEach((g, k) => { if (!g) return; g.style.setProperty('--dx', k ? `calc(var(--q) * ${ZX(lo) - ZX(hi)})` : '0px'); g.style.setProperty('--sp', k ? '-200deg' : '200deg'); host.appendChild(g); setTimeout(() => g.remove(), T); });
    if (T) { c.style.setProperty('--ed', T + 'ms'); fx(c, 'zborn', T + 720); if (zo) { zo.style.setProperty('--ed', T + 'ms'); fx(zo, 'freed', T + 1500); } }
    ui.after(T, () => { ring(z, '#b26bff', 3.6); ring(z, '#ffffff', 2.4, 110); ring(z, col, 4.4, 230); ui.burstAt(c, { n: 96, colors: ['#b26bff', '#ffffff', '#ff5fae', '#5ef2ff'], power: 1.4, life: 1 }); ui.flash('#b26bff', .2); ui.shake(3); say(z, 'Fusion', '#d9b8ff'); if (zo) say(zo, 'Zone open', '#b9a9d6');
      ui.banner({ tone: 'violet', cap: A.n + ' + ' + B.n, title: f.n, sub: 'It starts again at level 1. Zone ' + ZN[hi] + ' is open.' }); }); },
  spell(ui, id, o) { o = o || {}; const S = ui.state; S.spells = spells(S); const c = spellOf(id), r = o.r || 'c', st = o.step != null ? o.step : spellStep(id, r); let i = S.spells.findIndex(t => t && t.id === id), fresh = false;
    if (i >= 0) { const t = S.spells[i]; if (t.lv >= 99) return i; t.tot = spellTot(t) + st; t.lv++; } else { i = S.spells.findIndex((t, k) => !t && k < spellZones(S)); if (i < 0) return -1; S.spells[i] = { id, lv: 1, tot: st }; fresh = true; }
    const t = S.spells[i], rc = RCOL[r] || '#e9c46a';
    ui.refresh('spells'); ui.emit('sfx', { name: 'spell', arg: DSUI.rarityName(r), step: fresh ? 0 : t.lv }); const w = tEl(ui, i);
    if (w) { w.style.setProperty('--uc', rc); fx(w, fresh ? 'set' : 'up', 700); ui.after(fresh && !still(ui) ? 300 : 0, () => { ring(w, fresh ? '#e9c46a' : rc, 2.4); ui.burstAt(w, { n: fresh ? 24 : 12 + LAD_ROLL.indexOf(r) * 6, colors: [rc, '#ffffff'], power: .8 }); say(w, fresh ? 'Sleeve set' : spellAmt(id, st), fresh ? '#e9c46a' : rc); }); }
    if (!o.quiet) ui.toast({ color: rc, art: c.id, cap: fresh ? `Sleeve · set in slot ${ZN[i]}` : `Sleeve · level ${t.lv} · ${RN[r]} roll`, title: c.n, text: fresh ? `${spellAmt(id, st)} ${spellStat(id)} for every summon` : `${spellAmt(id, st)} ${spellStat(id)} · ${spellAmt(id, spellTot(t))} in all` });
    return i; } };
/* what the game calls after a pick, so the HUD answers it */
DSUI.took = (ui, o) => { const S = ui.state, mods = (o.mods || []).map(([k, v]) => (v > 0 ? '+' : '−') + Math.abs(v) + '% ' + k).join(' · ');
  if (o.what === 'item') { if (S.gameItems) return;       /* in a run the game's own item list makes the one toast for every item, wherever it came from (dsui-bridge.js) */
    if (S.items.length >= 6) S.items.shift(); S.items.push(o.id); ui.refresh('items'); ui.toast({ r: o.r, art: o.id, cap: RN[o.r] + ' item · yours', title: o.n, text: o.t, burst: 14, color: RCOL[o.r] }); }
  else if (o.what === 'level' && zones(S)[o.ix]) { const h = zones(S)[o.ix], evo = !h.fus && (h.lv === 4 || h.lv === 7); life.level(ui, o.ix, o); if (!evo) ui.toast({ r: o.r, art: hArt(h), cap: RN[o.r] + ' roll · zone ' + ZN[o.ix], title: o.n + ' · L' + h.lv, text: mods, burst: 12, color: RCOL[o.r] }); }
  else if (o.what === 'new') { const i = life.summon(ui, { n: o.n, lv: 1, r: o.r }); if (i >= 0) ui.toast({ r: o.r, art: o.id, cap: RN[o.r] + ' roll · zone ' + ZN[i], title: o.n, text: mods || o.t, color: RCOL[o.r] }); }
  else if (o.what === 'spell') life.spell(ui, o.id, o);
  else if (o.what === 'fuse') life.fuse(ui, o.a, o.b, o.f);
  else if (o.what === 'tribute' || o.what === 'exile' || o.what === 'final') return;       /* the altars: the game's own banner says what was given up, sent away or chosen */
  else ui.toast({ r: o.r || 'r', art: o.id, cap: o.line || '', title: o.n, text: o.t, burst: 10, color: RCOL[o.r] || '#e9c46a' }); };
/* a summon's whole life in one go, for the Bible tool and the preview: summoned, levels, both evolves, level 10, a Fusion */
DSUI.lifeDemo = ui => { const S = ui.state, bm = ui.beatMs(), z = zones(S), main = z.find(h => h && h.main) || { n: mainOf(duelist(S.duelist)).n, lv: 6, r: 'r', main: true }, mate = all(S) ? 'Cinder Hatchling' : 'Bone Pup'; let t = 300; const at = (ms, fn) => { ui.after(t, fn); t += ms; };
  if (monsterZones(S) < 2 || !own.has(S, 'fusion')) { S.hand = [Object.assign({}, main, { lv: 1, r: main.r || 'c' }), z[1], z[2], z[3]]; ui.refresh('hand'); at(bm * 3, () => life.summon(ui, null, 0));
    for (let lv = 2; lv <= 10; lv++) at(bm * (lv === 5 || lv === 8 ? 4 : 1.5), () => life.level(ui, 0, { quiet: true })); at(bm * 2, () => ui.toast({ color: '#b26bff', cap: 'Level 10', title: 'It can go no higher alone', text: 'Fusion opens in the Deck Box.', big: true })); return; }
  const m3 = monsterZones(S) > 2 ? 2 : 1;
  S.hand = m3 === 2 ? [main, { n: mate, lv: 10, r: 'r' }, null, z[3] && z[3] !== main && z[3].n !== 'Ember Wyvern' && z[3].n !== mate ? z[3] : null] : [Object.assign({}, main, { lv: 10 }), null, null, null]; ui.refresh('hand');
  at(bm * 3, () => life.summon(ui, { n: 'Ember Wyvern', lv: 1, r: 'e' }, m3));
  for (let lv = 2; lv <= 10; lv++) at(bm * (lv === 5 || lv === 8 ? 4 : lv === 10 ? 7 : 1.5), () => life.level(ui, m3, { quiet: true }));
  at(bm, () => life.fuse(ui, m3 === 2 ? 1 : 0, m3)); };
DSUI.levelUp = ui => { const S = ui.state; if (ui.cur !== 'hud' && ui.cur !== 'moments') return; ui.set({ level: S.level + 1, xpPct: 0 });
  ui.banner({ slam: true, tone: 'gold', cap: 'Level up', title: 'Level ' + S.level, hold: ui.beatMs() * 2.4 }); ui.burstAt(ui.el.querySelector('.bar.xp'), { n: 46, color: '#e9c46a', power: 1.2 }); ui.shake(1); ui.emit('sfx', { name: 'levelup' });
  ui.atBeat(2, () => ui.show('levelup')); };
const heldIx = (S, f) => zones(S).findIndex(h => h && (!f || f(h)));
function needPair(ui) { const S = ui.state; S.hand = zones(S); if (fusePair(S)) return fusePair(S); const mate = () => ['Ember Wyvern', all(S) ? 'Cinder Hatchling' : 'Bone Pup', 'Bog Toad'].find(n => !S.hand.some(h => h && h.n === n));
  while (S.hand.filter(Boolean).length < 2 && openZone(S) >= 0) S.hand[openZone(S)] = { n: mate(), lv: 10, r: 'r' };
  [0, 1, 2, 3].filter(i => S.hand[i]).sort((x, y) => S.hand[y].lv - S.hand[x].lv || (S.hand[x].main ? 1 : 0) - (S.hand[y].main ? 1 : 0)).slice(0, 2).forEach(i => { S.hand[i].lv = 10; }); ui.refresh('hand'); return fusePair(S); }
/* A place pays for its goal, never for gold (his words, 9:21 PM ET). The four kinds of goal and what each earns. The HUD shows the one you are in:
   its words (goal), how far along (goalPct, 0 to 100) and what it earns (goalPay). The game sets the three values; the kit's run walks them. */
const GOALS = [
  { pay: 'Chest', art: 'chestCard', say: p => 'Score ' + (Math.round(p * 2) * 100).toLocaleString('en-US') + ' of 20,000', done: 'The score is made', got: 'A chest drops' },
  { pay: 'An item copy', art: 'it-chimera-key', say: p => 'Defeat ' + Math.round(p * .6) + ' of 60 here', done: 'The place is swept', got: 'It copies one of your items' },
  { pay: 'Chest', art: 'chestRich', say: p => 'Outlast the elite · 0:' + String(Math.max(0, 45 - Math.round(p * .45))).padStart(2, '0'), done: 'The elite falls', got: 'Its chest drops' },
  { pay: 'A boon', art: 'gem', say: p => 'Ring lap · ' + Math.round(p) + '%', done: 'The ring is closed', got: 'The shrine answers' }];
DSUI.goals = GOALS;
const goalSet = (ui, k, pct) => { const g = GOALS[k % GOALS.length]; ui.state.goalK = k % GOALS.length; ui.set({ goal: g.say(pct), goalPct: Math.round(pct), goalPay: g.pay }); };
/* a copy of one of your items: which one is the place's luck, so it climbs like any drop (his words: common to legendary by the seed and your luck) */
function copyItem(ui) { const S = ui.state; if (!S.items.length) return dropItem(ui, 'c'); const it = D().items.find(i => i.id === S.items[Math.floor(Math.random() * S.items.length)]) || D().items[0];
  if (S.items.length >= 6) S.items.shift(); S.items.push(it.id); ui.refresh('items'); ui.emit('act', { screen: ui.cur, name: 'copied', arg: it.id });
  ui.toast({ r: it.r, ladder: LAD_ITEM, names: RN, capTail: ' item · copied', art: it.id, title: it.n + ' ×2', text: 'The place made a second one. ' + it.t, big: true, hold: 5200 }); }
function goalDone(ui, k) { const S = ui.state; if (k == null) k = S.goalK || 0; const g = GOALS[k % GOALS.length]; goalSet(ui, k, 100); ui.emit('act', { screen: ui.cur, name: 'goal-done', arg: k }); ui.emit('sfx', { name: 'goal', arg: k });
  ui.banner({ tone: 'cyan', cap: S.area + ' · goal done', title: g.done, sub: g.got, hold: ui.beatMs() * 6 }); ui.burstAt(ui.el.querySelector('.obj'), { n: 30, color: '#5ef2ff', power: .9 });
  const nx = () => { let n = (k + 1) % 4; if (n === 1 && !own.has(S, 'press')) n = 2; return n; };
  ui.atBeat(3, () => { if (k % 4 === 1) copyItem(ui); else if (k % 4 === 3) { ui.toast({ color: '#ffd27a', art: 'gem', cap: 'Shrine ring', title: 'Choose a boon', text: 'One full lap, and nobody knocked you off.', burst: 18, big: true }); ui.atBeat(3, () => { ui.state.offer = null; ui.show('shrine'); }); } else ui.toast({ color: '#e9c46a', art: g.art, cap: 'Earned', title: g.pay, text: 'Ride through it to open it.', burst: 18 }); goalSet(ui, nx(), 0); }); }
const MOMENTS = [
  { id: 'life', n: 'A summon\'s whole life', rule: 'SCR-18', run: ui => DSUI.lifeDemo(ui) },
  { id: 'summoned', n: 'A summon takes a zone', rule: 'LOAD-06', run(ui) { const S = ui.state; S.hand = zones(S); if (monsterZones(S) < 2) return life.summon(ui, null, 0); let i = openZone(S); if (i < 0) { i = monsterZones(S) - 1; S.hand[i] = null; }
      const pool = loadOf(S).map(summon).filter(s => s && (all(S) || s.own) && !S.hand.some(h => h && h.n === s.n)), s = pool[Math.floor(Math.random() * pool.length)] || D().summons[9]; life.summon(ui, { n: s.n, lv: 1, r: LAD_ROLL[Math.floor(Math.random() * 5)] }, i); } },
  { id: 'slevel', n: 'A summon gains a level', rule: 'SUM-06', run(ui) { const S = ui.state; let i = heldIx(S, h => ![4, 7, 9, 10].includes(h.lv)); if (i < 0) { i = Math.max(0, heldIx(S)); S.hand = zones(S); if (!S.hand[i]) return; S.hand[i].lv = 1; } life.level(ui, i, { r: LAD_ROLL[Math.floor(Math.random() * 5)] }); } },
  { id: 'grow', n: 'A summon evolves · 5 and 8', rule: 'SUM-06', run(ui) { const S = ui.state; let i = heldIx(S, h => !h.fus && (h.lv === 4 || h.lv === 7)); if (i < 0) { i = heldIx(S, h => !h.fus && h.lv < 10 && summon(h.n) && summon(h.n).ids.length > 2); if (i < 0) i = heldIx(S, h => !h.fus); if (i < 0) return; S.hand[i].lv = S.hand[i].lv < 4 ? 4 : S.hand[i].lv < 7 ? 7 : 4; ui.refresh('hand'); } life.level(ui, i); } },
  { id: 'max', n: 'A summon reaches level 10', rule: 'SUM-06', run(ui) { const S = ui.state; let i = heldIx(S, h => h.lv === 9); if (i < 0) { i = heldIx(S, h => h.lv < 10); if (i < 0) { i = Math.max(0, heldIx(S)); } S.hand = zones(S); if (!S.hand[i]) return; S.hand[i].lv = 9; ui.refresh('hand'); } life.level(ui, i); } },
  { id: 'fusion', n: 'A Fusion is ready', rule: 'FUS-03', req: 'fusion', run(ui) { needPair(ui); life.ready(ui); } },
  { id: 'fuse', n: 'Two summons fuse', rule: 'FUS-01', req: 'fusion', run(ui) { const p = needPair(ui); if (p) life.fuse(ui, p[0], p[1]); } },
  { id: 'spell', n: 'A Sleeve is set', rule: 'CARD-08', run(ui) { const S = ui.state; S.spells = spells(S); if (!S.spells.some((t, k) => !t && k < spellZones(S))) S.spells[spellZones(S) - 1] = null; const pool = spellPool(S).filter(c => !S.spells.some(t => t && t.id === c.id)); life.spell(ui, pool[Math.floor(Math.random() * pool.length)].id, { r: LAD_ROLL[Math.floor(Math.random() * 5)] }); } },
  { id: 'spellup', n: 'A Sleeve levels', rule: 'CARD-08', run(ui) { const S = ui.state, h = spells(S).filter(Boolean); life.spell(ui, h.length ? h[Math.floor(Math.random() * h.length)].id : 'cd-tome-might', { r: LAD_ROLL[Math.floor(Math.random() * 5)] }); } },
  { id: 'reactor', n: 'A Reactor drops', rule: 'FUS-04', req: 'fusion', run: ui => ui.toast({ color: '#b26bff', art: 'it-chimera-key', cap: 'Fusion Reactor', title: 'Ride through it', text: 'Every ready Fusion, and the only three-way.', burst: 26, big: true }) },
  { id: 'level', n: 'Level up', rule: 'CARD-01', run: ui => DSUI.levelUp(ui) },
  { id: 'drop-c', n: 'Item drop · Common', rule: 'ITEM-04', run: ui => dropItem(ui, 'c') },
  { id: 'drop-r', n: 'Item drop · Rare', rule: 'ITEM-04', run: ui => dropItem(ui, 'r') },
  { id: 'drop-e', n: 'Item drop · Epic', rule: 'ITEM-04', run: ui => dropItem(ui, 'e') },
  { id: 'drop-l', n: 'Item drop · Legendary', rule: 'ITEM-05', run: ui => dropItem(ui, 'l') },
  { id: 'area', n: 'Area name', rule: 'UI-07', run(ui) { const S = ui.state; ui.banner({ cap: D().maps[mapIx(S.map)].name + ' · ' + TIMES[S.act || 0], title: S.area }); } },
  { id: 'bell', n: 'A bell tolls', rule: 'RUN-04', run(ui) { const S = ui.state; let i = [0, 1, 2, 3].find(k => !S['toll' + k]); if (i == null) { ui.set({ toll0: false, toll1: false, toll2: false, toll3: false }); i = 0; } ui.set({ ['toll' + i]: true });
      ui.banner({ tone: 'rose', cap: 'The ' + ORD[i] + ' bell', title: ARRIVE[i][0], sub: ARRIVE[i][1] }); ui.burstAt(ui.el.querySelectorAll('.bell')[i], { n: 16, color: '#e9c46a', power: .6 }); } },
  { id: 'boss', n: 'The boss comes', rule: 'RUN-05', run(ui) { const S = ui.state; ui.set({ toll0: true, toll1: true, toll2: true, toll3: true, clock: '0:00' }); ui.banner({ tone: 'ember', slam: true, cap: 'Four tolls. On the fifth, a footstep', title: D().maps[mapIx(S.map)].boss, hold: ui.beatMs() * 6 }); ui.shake(3); ui.flash('#ff8a4c', .22); ui.burst(88.9, 30, { n: 70, colors: ['#ff8a4c', '#ffd76b', '#ffffff'], power: 1.4 }); } },
  { id: 'elite', n: 'An elite falls, its chest drops', rule: 'GOAL-12', run: ui => ui.toast({ color: '#ff8a4c', art: 'chestRich', cap: 'Elite down', title: 'Its chest drops', text: 'Ride through it to take it.', burst: 18 }) },
  { id: 'letter', n: 'A letter of the Word', rule: 'GOAL-04', run(ui) { const S = ui.state; let i = [0, 1, 2, 3, 4].find(k => !S['w' + k]); if (i == null) { ui.set({ w0: false, w1: false, w2: false, w3: false, w4: false }); i = 0; } ui.set({ ['w' + i]: true }); ui.burstAt(ui.el.querySelectorAll('.word b')[i], { n: 14, color: '#e9c46a', power: .6 });
      if (i === 4) { ui.banner({ cap: 'The Word is spoken', title: WORD, sub: WORD_LINE }); ui.flash('#e9c46a', .16); ui.atBeat(4, () => ui.toast({ color: '#e9c46a', art: 'chestRich', cap: 'The Word', title: 'A chest drops', text: 'Ride through it to take it.', burst: 18 })); }
      else ui.toast({ color: '#e9c46a', cap: 'The Word · ' + (i + 1) + ' of 5', title: WORD.split('').map((c, k) => (k <= i ? c : '·')).join(' '), text: i === 3 ? 'The fifth turns above the empty place.' : '' }); } },
  { id: 'goal', n: 'Score goal step', rule: 'GOAL-07', run(ui) { const S = ui.state; S._goal = ((S._goal || 0) % 3) + 1; if (S._goal === 3) return goalDone(ui, 0); goalSet(ui, 0, S._goal * 33); ui.toast({ color: '#5ef2ff', cap: 'Score goal · step ' + S._goal + ' of 3', title: ['One clean line', 'Three times that'][S._goal - 1], text: 'Keep the combo inside the place.', burst: 12 + S._goal * 8 }); } },
  { id: 'earned', n: "A place's goal is done", rule: 'ECON-02', run(ui) { const S = ui.state; S._gk = ((S._gk == null ? -1 : S._gk) + 1) % 3; goalDone(ui, [2, 0][S._gk % 2]); } },
  { id: 'copy', n: 'An item is copied', rule: 'ECON-07', req: 'press', run: ui => copyItem(ui) },
  { id: 'ring', n: 'A shrine ring: one full lap', rule: 'ECON-02', run(ui) { ui.state._ring = 5; goalSet(ui, 3, 0); ui.set({ grindOn: true, grindPay: 'one full lap' }); } },
  { id: 'grind', n: 'Grind: the balance meter', rule: 'RIDE-03', run(ui) { ui.state._grind = 4.2; ui.set({ grindOn: true }); } },
  { id: 'combo', n: 'A combo is banked', rule: 'UI-06', run(ui) { const S = ui.state; ui.toast({ color: '#ff5fae', cap: 'Combo banked · ×' + S.comboMult, title: S.comboScore, text: S.comboTricks, burst: 20 }); } },
  { id: 'stakes', n: 'Stakes rise', rule: 'RUN-21', req: 'stakes', run(ui) { const S = ui.state, v = (Math.min(6, +S.stakes + .2)).toFixed(1); ui.set({ stakes: v }); ui.toast({ color: '#ff5fae', cap: 'Stakes', title: '×' + v, text: 'More enemies. More of everything.', burst: 10 }); } },
  { id: 'low', n: 'Life is low', rule: 'SUM-01', run(ui) { ui.state._low = 6; ui.set({ low: true, lp: 18, lpPct: 18 }); ui.shake(2); } },
  { id: 'feat', n: 'A feat is done', rule: 'UNLOCK-03', run(ui) { const L = questList(), q = L[Math.floor(Math.random() * L.length)]; ui.toast({ color: '#e9c46a', big: true, art: 'gem', cap: 'Achievement', title: q.n, text: q.reward, burst: 30, hold: 5200 }); } },
  { id: 'duelist', n: 'A duelist is won', rule: 'RUN-03', run(ui) { const S = ui.state, m = D().maps[mapIx(S.map)], d = D().duelists.find(x => x.name === m.rivals[0]) || D().duelists[1];
      const n = ui.pop(`<div class="grow" style="box-shadow:inset .5q 0 0 var(--gold)"><div style="width:22q;height:26q;flex:none;position:relative">${ui.img('d2-' + d.id, 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain')}</div><div><div class="cap gold" style="letter-spacing:.3em">Duel won · ${esc(d.title)}</div><div class="disp chroma" style="font-size:6.4q">${esc(d.name)} is yours</div><div class="f2" style="font-size:2.1q">Buy their use with Tribute in the Deck Box, then ride as them.</div></div></div>`, ui.beatMs() * 9);
      ui.burstAt(n, { n: 90, colors: ['#e9c46a', '#ffffff', '#ff5fae'], power: 1.4 }); ui.flash('#e9c46a', .2); ui.shake(2); ui.emit('sfx', { name: 'won' }); } },
  { id: 'board', n: 'A board is earned', rule: 'BOARD', run(ui) { const S = ui.state, d = duelist(S.duelist), k = 2 + Math.floor(Math.random() * 7), b = d.boards[k]; if (!isEarned(S, d, k)) S.earned = (S.earned || []).concat([{ d: d.id, k }]); ui.toast({ r: b.r.toLowerCase(), ladder: ['c', 'u', 'r', 'e'], names: RN, capTail: ' board · earned', art: 'board:' + b.id, title: b.n, text: 'It waits in the Deck Box: ' + b.coins + ' Tribute.', big: true, hold: 5200 }); } },
  { id: 'bestiary', n: 'New in the Bestiary', rule: 'UNLOCK-03', req: 'bestiary', run(ui) { const f = D().foes[1 + Math.floor(Math.random() * (D().foes.length - 1))]; ui.toast({ color: '#b26bff', art: f.id, cap: 'New in the Bestiary', title: f.n, text: f.sub || '' }); } }
];
DSUI.moments = MOMENTS;
const momentOk = (S, m) => !m.req || own.has(S, m.req);
DSUI.moment = (ui, id) => { const m = MOMENTS.find(x => x.id === id); if (m && !momentOk(ui.state, m)) { ui.emit('sfx', { name: 'no' }); ui.toast({ color: '#ff8a4c', art: unlArt(ui.state, m.req).img, cap: 'Not unlocked yet', title: unl(m.req).n, text: 'It opens in the Deck Box.' }); return; } if (m) { ui.emit('act', { screen: ui.cur, name: 'moment', arg: id }); m.run(ui); } };
DSUI.define('moments', { name: 'Every pop in a run', group: 'The run', kind: 'world', world: () => 'court', sky: skyNow, star: true, parts: HUDPARTS,
  edge: (S, ui) => hudEdge(S, ui, false),
  stage: (S, ui) => hudStage(S, ui, true) + `<div class="mom">${MOMENTS.map((m, i) => `<div class="${momentOk(S, m) ? '' : 'off'}" data-f ${i === 0 ? 'data-first' : ''} data-id="m${i}" data-act="m:${m.id}">${esc(m.n)}</div>`).join('')}</div>`,
  comp: (S, ui) => cb('Every pop in a run', MOMENTS.map(m => tl(esc(m.n), m.rule, 'mut')).join('')),
  acts: { m(ui, id) { DSUI.moment(ui, id); } }, keys: { MENU(ui) { ui.show('pause'); } }, back(ui) { ui.show('hud', { push: false }); } });

/* ====================================================================== demo state, and a small run so the HUD can be played with */
DSUI.optDefaults = () => ({ camSpeed: 50, invert: 0, follow: 1, vibe: 1, icons: 0, assist: 1, tHand: 0, tSize: 1, tStick: 0, vMaster: 70, vMusic: 70, vFx: 70, vMenu: 70, gfx: 2, fps: 2, fov: 50, shake: 2, dmg: 1, marker: 1, reduce: 0 });
/* a run in the middle, for the kit: 'all' is deep into one, 'new' is a first run a few minutes in */
DSUI.demoRun = save => (save === 'all'
  ? { hand: [{ n: 'Dust Lark', lv: 8, r: 'r', main: true }, { n: 'Ember Wyvern', lv: 10, r: 'e' }, { n: 'Cinder Hatchling', lv: 9, r: 'u' }, null], spells: [{ id: 'cd-tome-might', lv: 7, tot: 63 }, { id: 'cd-tome-tempo', lv: 3, tot: 19.9 }, { id: 'cd-tome-width', lv: 12, tot: 116 }, null], items: ['it-tailwind-feather', 'it-overgrowth-seed', 'it-storm-jar', 'it-seventh-bell'] }
  : { hand: [{ n: 'Dust Lark', lv: 4, r: 'c', main: true }, null, null, null], spells: [{ id: 'cd-tome-tempo', lv: 2, tot: 10 }, null, null, null], items: ['it-tailwind-feather'] });
/* what a save holds between runs, for the kit's two saves. 'new' is a save after its first run: 61 gold, no door, no tool, one board earned and waiting.
   'all' has every door and tool. The game sets the same keys: gold, doors, tools, ranks, earned, bought */
DSUI.saveState = save => { const a = save === 'all', o = { gold: a ? 2400 : 61, unl: a ? allUnl() : {}, fusLog: a ? D().fusions.filter(f => f.id).slice(0, 6).map((f, i) => ({ id: f.id, map: D().maps[i % D().maps.length].name, mode: ['Hard', 'Medium', 'Hard', 'Easy', 'Medium', 'Hard'][i], lived: (3 + i) + ':' + String(12 + i * 7).padStart(2, '0'), kills: 612 + i * 288, dmg: 14200 + i * 6350, line: (4200 + i * 1900).toLocaleString('en-US'), end: ['was there when the run was won', 'fell with the rider', 'was there when the run was won', 'fell with the rider', 'was there when the run was won', 'fell with the rider'][i] })) : [], ranks: a ? { 0: 2, 2: 3, 4: 1 } : {}, earned: a ? [] : [{ d: 'wend', k: 2 }], bought: {}, fresh: {}, _shown: {}, runGold: a ? 673 : 38, mTab: 0, dkTab: 0, dkSel: 0 };
  return Object.assign(o, DSUI.charges(o)); };
DSUI.demoState = () => Object.assign({ save: 'all', duelist: 'wend', map: 'open-desert', diff: 0, act: 0, suit: {}, board: {}, ranks: { 0: 2, 2: 3, 4: 1 }, opt: DSUI.optDefaults(),
  lp: 86, lpMax: 100, lpPct: 86, xpPct: 42, level: 20, clock: '8:21', toll0: true, toll1: true, toll2: false, toll3: false, runGold: 673, kills: 811, stakes: '1.8', area: "The Herald's Court", lead: 'The Word · The Four Graves · 340 m',
  comboOff: false, comboTricks: 'Kickflip · 50-50 · Revert', comboScore: '12,480', comboMult: 4, sc0: .2, sc1: .7, sc2: .45, sc3: 0, _t: 501,
  w0: true, w1: true, w2: false, w3: false, w4: false, goal: 'Score 12,400 of 20,000', goalPct: 62, goalPay: 'Chest', goalK: 0, low: false, grindOn: false, grindPct: 50, grindPay: '+120',
  goalN: 1 }, DSUI.demoRun('all'), DSUI.saveState('all'));
DSUI.setSave = (ui, save) => { const S = ui.state; S.save = save; Object.assign(S, DSUI.demoRun(save), DSUI.saveState(save)); if (save !== 'all') { S.duelist = 'wend'; S.dSelId = 'wend'; S.map = 'open-desert'; S.diff = 0; S.suit = {}; S.board = {}; S.load = null; S.lSel = null; S.bSel = 0; S.oaths = []; }
  ui.show(ui.cur || 'title', { instant: true, push: false }); };
/* a run starts bare: the main creature in zone I, three open zones, no Spells, no items */
DSUI.startRun = ui => { const S = ui.state, m = mainOf(duelist(S.duelist)); S.act = 0; S._t = 720; S.won = false; S.hand = [{ n: m.n, lv: 1, r: 'c', main: true }, null, null, null]; S.spells = [null, null, null, null]; S.items = []; S.fuNow = null; S._fresh = true; S._bank = null; S.goalK = 0; Object.assign(S, DSUI.charges(S));
  ui.set({ clock: '12:00', lp: 100, lpPct: 100, xpPct: 0, level: 1, kills: 0, runGold: 0, goal: GOALS[0].say(0), goalPct: 0, goalPay: GOALS[0].pay, toll0: false, toll1: false, toll2: false, toll3: false, low: false, sc0: 0, sc1: 0, sc2: 0, sc3: 0 }); ui.show('intro', { push: false }); };
const TRICKS = ['Kickflip · 50-50 · Revert', 'Ollie · Tail grab', 'Smith grind · 360 flip', 'Manual · Slam drop', 'Air · Method · 5-0'];
const AUTO = ['area', 'slevel', 'drop-c', 'spellup', 'letter', 'drop-r', 'stakes', 'slevel', 'grind', 'bell', 'spellup', 'drop-e', 'elite', 'combo', 'slevel', 'bestiary', 'feat', 'drop-l', 'low'];
DSUI.demoTick = (ui, dt, beats) => { if (ui.cur !== 'hud' && ui.cur !== 'moments') return; const S = ui.state, auto = ui.cur === 'hud'; S._t = Math.max(0, (S._t || 501) - dt); S._c = (S._c || 0) + dt;
  const t = Math.ceil(S._t), p = { clock: Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') };
  p.kills = S.kills + (Math.random() < dt * 6 ? 1 : 0); p.runGold = S.runGold + (Math.random() < dt * 1.5 ? 1 : 0);
  p.boost = Math.min(1, (S.boost || 0) + dt * .1); p.specialOn = (S._c % 23) > 15;
  const ph = S._c % 11; p.comboOff = ph > 7 || !!S.grindOn; if (ph < 7) { p.comboTricks = TRICKS[Math.floor(S._c / 11) % TRICKS.length]; p.comboMult = 1 + Math.floor(ph / 1.6); p.comboScore = Math.round(ph * ph * 310 * p.comboMult / 4).toLocaleString('en-US'); }
  /* the demo's stand-in for the fight: each summon's attack bar fills, the card kicks, a number flies */
  const zz = zones(S); for (let i = 0; i < 4; i++) { const h = zz[i]; if (!h) { p['sc' + i] = 0; continue; }
    const v = (S['sc' + i] || 0) + dt / (1.5 + i * .5 - h.lv * .05); if (v >= 1) { p['sc' + i] = 0; life.fire(ui, i); DSUI.dmg(ui, Math.round((30 + h.lv * 14) * (.7 + Math.random() * .6)), 22 + Math.random() * 56, 34 + Math.random() * 22); } else p['sc' + i] = v; }
  if (S._low > 0) { S._low -= dt; if (S._low <= 0) p.low = false; } else { const lp = Math.max(18, Math.min(S.lpMax, Math.round(78 + 14 * Math.sin(S._c * .23) - 8 * Math.max(0, Math.sin(S._c * .9))))); p.lp = lp; p.lpPct = Math.round(lp / S.lpMax * 100); }
  if (S._grind > 0) { S._grind -= dt; const k = 4.2 - S._grind; p.grindPct = Math.round(50 + Math.sin(k * 3.1) * (10 + k * 7)); p.grindPay = '+' + Math.round(k * k * 60);
    if (S._grind <= 0) { p.grindOn = false; ui.set(p); ui.toast({ color: '#5ef2ff', cap: 'Clean way off', title: '+' + Math.round(4.2 * 4.2 * 60) + ' and a boon', text: 'Left the rail on purpose. Nothing lost.', burst: 16 }); } }
  /* the place's goal walks on by itself on the HUD; a shrine ring is one lap on the balance meter */
  if (S._ring > 0) { S._ring -= dt; const k = 5 - S._ring; p.goalPct = Math.min(100, Math.round(k * 20)); p.goal = GOALS[3].say(p.goalPct); p.grindPct = Math.round(50 + Math.sin(k * 2.7) * (8 + k * 5));
    if (S._ring <= 0) { p.grindOn = false; ui.set(p); goalDone(ui, 3); return; } }
  else if (auto && !(S._grind > 0)) { const k = S.goalK || 0, v = Math.min(100, (S.goalPct || 0) + dt * (k === 2 ? 4.5 : 3.5)); if (v >= 100) { ui.set(p); goalDone(ui, k); return; } p.goalPct = Math.round(v * 10) / 10; p.goal = GOALS[k].say(v); p.goalPay = GOALS[k].pay; }
  if (auto) { p.xpPct = Math.min(100, S.xpPct + dt * 3.2); S._m = (S._m || 0) + dt; if (S._m > 5.2) { S._m = 0; S._mi = (S._mi || 0) + 1; ui.set(p); let a = AUTO[S._mi % AUTO.length]; for (let k = 0; k < AUTO.length && !momentOk(S, MOMENTS.find(x => x.id === a)); k++) { S._mi++; a = AUTO[S._mi % AUTO.length]; } DSUI.moment(ui, a); return; } }
  ui.set(p); if (auto && S.xpPct >= 100) DSUI.levelUp(ui); };
{ const o = DSUI.order; o.splice(o.indexOf('moments'), 1); o.splice(o.indexOf('hud') + 1, 0, 'moments'); o.splice(o.indexOf('chest'), 1); o.splice(o.indexOf('levelup'), 0, 'chest'); }
/* ====================================================================== TOUCH CONTROLS (RIDE-20, PROPOSED)
   For a phone, a Fold or a tablet with no controller: the layer lies over the run (the HUD) and shows only while ui.pad is 'touch', so a controller, a keyboard or a mouse
   hides it at once. It sits in the HUD's edge layer, so it holds the real corners of the screen on a 20:9 phone and the whole lower half of a Fold.
   Layout is the one decided in ch. 3: left thumb steers anywhere (a floating stick), right thumb drags to look, an Ollie button, Flip and Grab, one Action button
   (GRIND, or USE when something answers it, RIDE-17) and Boost. Special lights up when it is ready. Tapping a summon or Spell card peeks at it.
   What it tells the game, all through ui.on('touch', fn):   {k:'move', x, y, mag}  -1..1 each, 0 on release     {k:'look', dx, dy}  in q units, per move
     {k:'btn', id, down}  id is ollie, flip, grab, action, boost, special, spinl, spinr or revert (every action a pad has, RIDE-20)     {k:'fuse', a, b}  the Fuse link was tapped (the kit's own demo only: in the game it opens the peek, kind f)     {k:'peek', kind, i, open}  a summon zone (z), Spell Zone (s), item (i) or the Fuse link (f) was tapped
   and the same live, to poll each frame: DSUI.touchState = {move:{x,y,mag}, down:{ollie,flip,grab,action,boost,special}}.
   Settings (Options, Controls, touch only): S.opt.tHand 0 right / 1 left, tSize 0 small / 1 medium / 2 large, tStick 0 floating / 1 fixed. */
const TB = [ /* id, label, mark, size in q, then the distance of its centre from the edge and the bottom in q: right-handed, and left-handed (raised over the summon cards, which stay bottom left) */
  ['ollie', 'OLLIE', 'A', 13.4, 14, 29, 14, 41], ['flip', 'FLIP', 'X', 10.6, 31.5, 22.5, 31.5, 34.5], ['grab', 'GRAB', 'B', 10.6, 27, 43, 27, 55], ['action', 'GRIND', 'Y', 10.6, 9.6, 47.6, 9.6, 59.6], ['boost', 'BOOST', 'RT', 9.6, 6.6, 63.4, 26, 69],
  ['spinl', '↺', 'LB', 7.4, 18, 62, 12.5, 72], ['spinr', '↻', 'RB', 7.4, 27, 66, 40, 69], ['revert', 'REV', 'LT', 7.4, 38.4, 44, 40.6, 52]];
DSUI.touchState = { move: { x: 0, y: 0, mag: 0 }, down: { ollie: 0, flip: 0, grab: 0, action: 0, boost: 0, special: 0, spinl: 0, spinr: 0, revert: 0 } };
/* each key's picture in the block-cut look (24 x 24, drawn as strokes): the turn keys by their turn, Grind's rail, Grab's hand, Boost's dash, Ollie's lift, Flip's card. Revert, Special and Use keep words */
const TBI = { spinl: 'M5 12a7 7 0 1 0 7-7h-3M9 2 6 5l3 3', spinr: 'M19 12a7 7 0 1 1-7-7h3M15 2l3 3-3 3', boost: 'M4 12h14M12 6l6 6-6 6M4 6v12', action: 'M2 16h20M6 16V9h12v7', grab: 'M6 20V9M10 20V5M14 20V5M18 20V9M6 20h12', ollie: 'M12 20V5M5 12l7-7 7 7', flip: 'M5 5h10v14H5zM18 8l3 3-3 3' };
DSUI.TOUCH_PICS = TBI;
const tcPref = S => ({ hand: (S.opt || {}).tHand | 0, size: ((S.opt || {}).tSize == null ? 1 : (S.opt || {}).tSize) | 0, stick: (S.opt || {}).tStick | 0 });
function touchHTML(S, ui) { const pf = tcPref(S);
  return `<div class="tc${pf.hand ? ' lefty' : ''} sz${pf.size}${pf.stick ? ' fixed' : ''}" data-tc>
    <div class="tc-z mv" data-tz="move"></div><div class="tc-z lk" data-tz="look"></div>
    <div class="tc-stick"><i class="tc-base"></i><i class="tc-knob"></i><span class="tc-hint">STEER</span></div>
    <div class="tc-look cap">LOOK · DRAG</div>
    ${TB.map(([id, lab, mk, sz, r, b, lr, lb]) => `<div class="tb ${id}" data-tb="${id}" style="--sz:${sz}q;--r:${r}q;--b:${b}q;--lr:${lr}q;--lb:${lb}q"><i class="tbr"></i>${TBI[id] ? `<svg class="tbi" viewBox="0 0 24 24"><path d="${TBI[id]}"/></svg>` : ''}<b class="tbl">${id === 'action' ? esc(S.tAct || lab) : lab}</b>${id === 'boost' ? '<em class="tbc"><u data-sx="boost"></u></em>' : ''}</div>`).join('')}
    <div class="tb special" data-tb="special" style="--sz:8q;--r:6.6q;--b:76q;--lr:8q;--lb:80q" data-on="specialOn:on"><i class="tbr"></i><b class="tbl">SPECIAL</b></div>
    <div class="tc-peek" data-peek></div></div>`; }
DSUI.touchHTML = touchHTML;
/* the card that a tap on a zone opens: it names the thing, says its level and its one line, and closes by itself */
function peekHTML(S, ui, kind, i) {
  if (kind === 'f') return `<div class="cap vi">Two at level 10</div><div class="pk-n">A Fusion is ready</div><div class="pk-t">Your next level-up offers it.</div>`;       /* the words of life.ready's banner */
  if (kind === 'z') { const h = zones(S)[i]; if (!h) return i >= monsterZones(S) ? `<div class="cap">Zone ${ZN[i]} · locked</div><div class="pk-t">The Deck Box opens it.</div>` : `<div class="cap">Zone ${ZN[i]} · open</div><div class="pk-t">The next summon a level-up deals lands here.</div>`;
    const s = summon(h.n) || {}; return `<div class="cap" style="color:${EL[hEl(h)] || '#fff'}">Zone ${ZN[i]} · ${esc(hEl(h))} · ${h.main ? 'main' : h.fus ? 'Fusion' : 'summon'}</div><div class="pk-n">${esc(h.n)} <span class="num gold">L${h.lv}</span></div><div class="pk-t">${esc(h.t || s.t || '')}</div><div class="pk-p">${Array.from({ length: 10 }, (_, k) => `<b class="${k < h.lv ? 'on' : ''}"></b>`).join('')}</div>`; }
  if (kind === 'i') { const it = D().items.find(x => x.id === (S.items || [])[i]); return it ? `<div class="cap">Item</div><div class="pk-n">${esc(it.n)}</div><div class="pk-t">${esc(it.t || '')}</div>` : ''; }
  const t = spells(S)[i]; if (!t) return `<div class="cap">Sleeve slot ${ZN[i]} · ${i >= spellZones(S) ? 'locked' : 'open'}</div><div class="pk-t">${i >= spellZones(S) ? 'The Deck Box opens it.' : 'The next Sleeve a level-up deals lands here.'}</div>`;
  const c = spellOf(t.id); return `<div class="cap">Sleeve slot ${ZN[i]}</div><div class="pk-n">${esc(c.n)} <span class="num gold">${t.mx ? 'MAX' : 'L' + t.lv}</span></div><div class="pk-t">${esc(spellStat(t.id))} ${spellAmt(t.id, spellTot(t))} for every summon.</div>`; }
DSUI.touchBind = ui => { const root = ui.el.querySelector('[data-tc]'); if (!root || root._b) return; root._b = 1;
  if (!ui.state.tAct) ui.state.tAct = 'GRIND';
  const T = DSUI.touchState, S0 = () => ui.state, stk = root.querySelector('.tc-stick'), knob = root.querySelector('.tc-knob'), hint = root.querySelector('.tc-hint');
  const R = () => ui.q || 8, ptr = {}; let peekT = 0;
  const rel = (e) => { const b = root.getBoundingClientRect(); const x = e.clientX - b.left, y = e.clientY - b.top, flip = root.classList.contains('lefty'); return { x: flip ? b.width - x : x, y, b, s: flip ? -1 : 1 }; };       /* x in the layer's own (mirrored, for the left hand) frame, where the stick is drawn; s turns a layer dx back into the screen's, so a thumb to the right always steers right */
  const setMove = (x, y) => { const m = Math.min(1, Math.hypot(x, y)); T.move.x = m ? x / Math.max(1, Math.hypot(x, y)) * m : 0; T.move.y = m ? y / Math.max(1, Math.hypot(x, y)) * m : 0; T.move.mag = m; ui.emit('touch', { k: 'move', x: T.move.x, y: T.move.y, mag: m }); };
  const btn = (id, d) => { if (T.down[id] === (d ? 1 : 0)) return; if (id === 'boost' && d && S0().boost > .05) ui.after(0, () => ui.set({ boost: 0 })); T.down[id] = d ? 1 : 0; ui.emit('touch', { k: 'btn', id, down: !!d }); if (d) ui.emit('sfx', { name: 'tick' }); };
  const closePeek = () => { const p = root.querySelector('.tc-peek'); p.classList.remove('on'); ui.emit('touch', { k: 'peek', open: false }); };
  const openPeek = (kind, i, node) => { const p = root.querySelector('.tc-peek'), nb = node.getBoundingClientRect(), rb = root.getBoundingClientRect(); p.innerHTML = DSUI.Q(peekHTML(S0(), ui, kind, i)); { const L = Math.max(R() * 2, Math.min(rb.width - R() * 38, nb.left - rb.left - R() * 3)); p.style.left = (root.classList.contains('lefty') ? rb.width - L - p.offsetWidth : L) + 'px'; }       /* L is on the screen; the left hand's layer is mirrored, so its own left is the screen's right (the card itself is turned back, css) */ p.style.bottom = (rb.bottom - nb.top + R() * 1.6) + 'px'; p.classList.add('on'); ui.emit('touch', { k: 'peek', kind, i, open: true }); ui.emit('sfx', { name: 'tick' }); clearTimeout(peekT); peekT = setTimeout(closePeek, 3200); };
  ui.el.addEventListener('pointerdown', e => { if (ui.pad !== 'touch' || ui.cur !== 'hud') return; const tgt = e.target, tb = tgt.closest && tgt.closest('[data-tb]');
    if (tb && root.contains(tb)) { const id = tb.dataset.tb; ptr[e.pointerId] = { t: 'b', id }; tb.classList.add('down'); btn(id, 1); try { tb.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); return; }
    const z = tgt.closest && tgt.closest('[data-tz]'); if (!z || !root.contains(z)) return; e.preventDefault();
    /* a card under the thumb: a quick tap opens it, a drag turns into the stick or the look, so the cards never steal the thumb that rides */
    const under = (ui.el.getRootNode().elementsFromPoint ? ui.el.getRootNode().elementsFromPoint(e.clientX, e.clientY) : []).find(n => n.matches && n.matches('[data-zone],[data-spell],[data-item],.zlink'));
    if (under) { ptr[e.pointerId] = { t: 'tap', node: under, x: e.clientX, y: e.clientY, at: performance.now(), z }; try { z.setPointerCapture(e.pointerId); } catch (x) {} return; }
    closePeek(); startZ(e, z);
    return;
  });
  const startZ = (e, z) => { const p0 = ptr[e.pointerId];
    if (z.dataset.tz === 'move') { const r = rel(e), fixed = root.classList.contains('fixed'), a = fixed ? { x: R() * 24, y: r.b.height - R() * 41 } : { x: Math.max(R() * 12, Math.min(r.b.width * .5 - R() * 4, r.x)), y: Math.max(R() * 26, Math.min(r.b.height - R() * 14, r.y)) };
      ptr[e.pointerId] = { t: 'm', ax: a.x, ay: a.y }; stk.style.setProperty('--sx', a.x + 'px'); stk.style.setProperty('--sy', a.y + 'px'); stk.classList.add('on'); knob.style.transform = ''; try { z.setPointerCapture(e.pointerId); } catch (x) {} if (fixed) { const dx = r.x - a.x, dy = r.y - a.y, m = Math.hypot(dx, dy) / (R() * 9); setMove(r.s * dx / (R() * 9), dy / (R() * 9)); knob.style.transform = `translate(${dx / Math.max(1, m)}px,${dy / Math.max(1, m)}px)`; } }
    else { ptr[e.pointerId] = { t: 'l', x: e.clientX, y: e.clientY }; root.classList.add('looking'); try { z.setPointerCapture(e.pointerId); } catch (x) {} } };
  ui.el.addEventListener('pointermove', e => { let p = ptr[e.pointerId]; if (!p) return;
    if (p.t === 'tap') { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < R() * 1.6) return; const z = p.z; delete ptr[e.pointerId]; closePeek(); startZ({ pointerId: e.pointerId, clientX: p.x, clientY: p.y }, z); p = ptr[e.pointerId]; if (!p) return; }
    if (p.t === 'm') { const r = rel(e), dx = r.x - p.ax, dy = r.y - p.ay, rad = R() * 9, m = Math.hypot(dx, dy), k = m > rad ? rad / m : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; setMove(r.s * dx / rad, dy / rad); }
    else if (p.t === 'l') { ui.emit('touch', { k: 'look', dx: (e.clientX - p.x) / R(), dy: (e.clientY - p.y) / R() });       /* screen pixels, so the left hand turns the same way */ p.x = e.clientX; p.y = e.clientY; } });
  const up = e => { const p = ptr[e.pointerId]; if (!p) return; delete ptr[e.pointerId];
    if (p.t === 'tap') { const zn = p.node; if (e.type === 'pointerup') { if (zn.classList.contains('zlink')) { const q = fusePair(S0()); if (q && ui.opts.game) openPeek('f', 0, zn); else if (q) { ui.emit('touch', { k: 'fuse', a: q[0], b: q[1] }); DSUI.life.fuse(ui, q[0], q[1]); } }       /* in the game the rules make a Fusion only from an offer, so the link says so; the kit's own demo plays the merge */ else if (zn.dataset.zone != null) openPeek('z', +zn.dataset.zone, zn); else if (zn.dataset.item != null) openPeek('i', +zn.dataset.item, zn); else openPeek('s', +zn.dataset.spell, zn); } return; }
    if (p.t === 'b') { btn(p.id, 0); const n = root.querySelector(`[data-tb="${p.id}"]`); if (n) { n.classList.remove('down'); DSUI.hudWake(ui, n); } }       /* a key let go stays solid 1.3 s, then fades to glass */
    else if (p.t === 'm') { setMove(0, 0); stk.classList.remove('on'); knob.style.transform = ''; } else if (p.t === 'l') root.classList.remove('looking'); };
  ui.el.addEventListener('pointerup', up); ui.el.addEventListener('pointercancel', up); };
/* ---------- the see-through ride HUD (owner's tap 10 Dec 9:21 PM ET; look spec "See-through ride HUD"). On the ride the BODY of each plate (life, timer, gold,
   Flow), every touch key and the minimap ground are glass: body alpha --ga .42, edge alpha --ge .75. Numbers, bars, icons and words stay whole with a 1 px
   dark edge; OLLIE and a ready SPECIAL keep 15% more body; the summon card's paper lightens, its art stays solid. A plate or key wakes solid for 1.3 s
   when it matters (a hit taken, Flow changes, a key held: class wk, DSUI.hudWake) and fades back over 250 ms; with Reduce motion it snaps. The edge is a
   ring (evenodd: the outer shape less the face's shape), so the glass is not darkened by a black plate under the face. Sizes and places do not change. */
try { if (typeof CSS !== 'undefined' && CSS.registerProperty) for (const name of ['--ga', '--ge']) CSS.registerProperty({ name, syntax: '<number>', inherits: true, initialValue: '1' }); } catch (e) { /* registered already, or no Houdini: the values still apply, only the fade is a cut */ }
DSUI.hudWake = (ui, sel, ms) => { const n = typeof sel === 'string' ? ui.el.querySelector(sel) : sel; if (!n) return; n.classList.add('wk'); clearTimeout(n._wk); n._wk = setTimeout(() => n.classList.remove('wk'), ms || 1300); };
DSUI.css += QS(`
.dsui.look-b.k-world{--ga:.42;--ge:.75;--ti:max(2px,.7q);
  --hring:polygon(evenodd,0 var(--hn),var(--hn) var(--hn),var(--hn) 0,calc(100% - var(--hn)) 0,calc(100% - var(--hn)) var(--hn),100% var(--hn),100% calc(100% - var(--hn)),calc(100% - var(--hn)) calc(100% - var(--hn)),calc(100% - var(--hn)) 100%,var(--hn) 100%,var(--hn) calc(100% - var(--hn)),0 calc(100% - var(--hn)),0 var(--hn),
    2px calc(2px + var(--hn)),2px calc(100% - 2px - var(--hn)),calc(2px + var(--hn)) calc(100% - 2px - var(--hn)),calc(2px + var(--hn)) calc(100% - 2px),calc(100% - 2px - var(--hn)) calc(100% - 2px),calc(100% - 2px - var(--hn)) calc(100% - 2px - var(--hn)),calc(100% - 2px) calc(100% - 2px - var(--hn)),calc(100% - 2px) calc(2px + var(--hn)),calc(100% - 2px - var(--hn)) calc(2px + var(--hn)),calc(100% - 2px - var(--hn)) 2px,calc(2px + var(--hn)) 2px,calc(2px + var(--hn)) calc(2px + var(--hn)),2px calc(2px + var(--hn)));
  --tring:polygon(evenodd,30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%,30% 0,
    calc(var(--ti) + (100% - 2 * var(--ti)) * .3) var(--ti),calc(var(--ti) + (100% - 2 * var(--ti)) * .7) var(--ti),calc(100% - var(--ti)) calc(var(--ti) + (100% - 2 * var(--ti)) * .3),calc(100% - var(--ti)) calc(var(--ti) + (100% - 2 * var(--ti)) * .7),
    calc(var(--ti) + (100% - 2 * var(--ti)) * .7) calc(100% - var(--ti)),calc(var(--ti) + (100% - 2 * var(--ti)) * .3) calc(100% - var(--ti)),var(--ti) calc(var(--ti) + (100% - 2 * var(--ti)) * .7),var(--ti) calc(var(--ti) + (100% - 2 * var(--ti)) * .3),calc(var(--ti) + (100% - 2 * var(--ti)) * .3) var(--ti))}
.dsui.look-b .hb{background:none;transition:--ga .25s,--ge .25s}
.dsui.look-b .hb:not(.abs){position:relative}
.dsui.look-b .hb.wk,.dsui.look-b .hb.kboss{--ga:1;--ge:1;transition:none}
.dsui.look-b .hb::before{background:linear-gradient(color-mix(in srgb,var(--hf) calc(var(--ga) * 100%),transparent) 0 calc(100% - 1.1q),color-mix(in srgb,var(--hs) calc(var(--ga) * 100%),transparent) 0)}
.dsui.look-b .hb::after{content:"";position:absolute;inset:0;z-index:-1;clip-path:var(--hring);background:rgba(0,0,0,var(--ge));pointer-events:none}
.dsui.look-b .hseg,.dsui.look-b .hxp,.dsui.look-b .hstg{background:color-mix(in srgb,#3a2f4a calc(var(--ga) * 80%),transparent)}
.dsui.look-b .hf-p .fpip:not(.on){background:color-mix(in srgb,#2b2547 calc(var(--ga) * 80%),transparent)}
.dsui.look-b.k-world .hb .hnum,.dsui.look-b.k-world .hb .hlab,.dsui.look-b .tb .tbl{text-shadow:1px 0 0 #000,-1px 0 0 #000,0 1px 0 #000,0 -1px 0 #000}
.dsui.look-b .tb,.dsui.look-b .tb.ollie,.dsui.look-b .tb.flip,.dsui.look-b .tb.grab,.dsui.look-b .tb.action,.dsui.look-b .tb.boost,.dsui.look-b .tb.spinl,.dsui.look-b .tb.spinr,.dsui.look-b .tb.revert,.dsui.look-b .tb.special.on,.dsui.look-b .tb.action.use{background:none;transition:scale .08s,filter .08s,--ga .25s,--ge .25s}
.dsui.look-b .tb.down,.dsui.look-b .tb.wk,.dsui.look-b .tb.action.use{--ga:1;--ge:1;transition:scale .08s,filter .08s}
.dsui.look-b .tb::after{content:"";position:absolute;inset:0;z-index:-1;clip-path:var(--tring);background:rgba(0,0,0,var(--ge));pointer-events:none}
.dsui.look-b .tb::before{background:linear-gradient(color-mix(in srgb,#2b2547 calc(var(--ga) * 100%),transparent) 0 82%,color-mix(in srgb,#15112a calc(var(--ga) * 100%),transparent) 82%)}
.dsui.look-b .tb.ollie::before{background:linear-gradient(color-mix(in srgb,var(--lbG) calc((var(--ga) * .85 + .15) * 100%),transparent) 0 84%,color-mix(in srgb,#a87f1f calc((var(--ga) * .85 + .15) * 100%),transparent) 84%)}
.dsui.look-b .tb.special.on::before{background:linear-gradient(color-mix(in srgb,#a8327e calc((var(--ga) * .85 + .15) * 100%),transparent) 0 82%,color-mix(in srgb,#5a2a86 calc((var(--ga) * .85 + .15) * 100%),transparent) 82%)}
.dsui.look-b .tb.action.use::before{background:linear-gradient(var(--lbB) 0 82%,#b9a67e 82%)}
.dsui.look-b .tb .tbi{filter:drop-shadow(1px 0 0 #000) drop-shadow(-1px 0 0 #000) drop-shadow(0 1px 0 #000) drop-shadow(0 -1px 0 #000)}
.dsui.look-b.k-world .zone .zc{background:linear-gradient(color-mix(in srgb,#f2e6cb calc((var(--ga) * .6 + .4) * 100%),transparent) 0 calc(100% - 1.1q),color-mix(in srgb,#b9a67e calc((var(--ga) * .6 + .4) * 100%),transparent) 0)}
.dsui.look-b.reduce .hb,.dsui.look-b.reduce .tb{transition:none}
`);
DSUI.touchUse = (ui, label) => { ui.state.tAct = label ? 'USE' : 'GRIND'; const t = ui.el.querySelector('.tb.action .tbl'); if (t) t.textContent = ui.state.tAct; const n = ui.el.querySelector('.tb.action'); if (n) n.classList.toggle('use', !!label); };

/* the pages of the Home group lie over the blurred last-map world, like the Loadout (BUILD-SPEC: all pages share the same look) */
['quests', 'looks', 'records', 'stakes'].forEach(id => { const sc = DSUI.screens[id]; if (!sc || sc.kind === 'world') return; const st = sc.stage; sc.over = true; if (st) sc.stage = function (S, ui) { return (sc.look === 'b' ? '' : '<div class="f-blur"></div>') + st.call(sc, S, ui); }; });       /* the grid's ground is opaque: no blur under it */
/* ----- Collection = Unlocks, with run switches (UNLOCK-18: owner's tap "Yes, build all of it" 12 Dec 11:47 AM ET; mock https://claude.ai/artifact/V3hVJ8WpuMQvjehAdTrrJ7,
   builder brief Library duel-summoner/ui/unlocks-1212/builder-brief.md). Tabs Duelists, Summons, Sleeves, Items, Boards; Fusions and Foes keep their pages (gxColl above).
   The same grid at 960 x 411 and on the open fold: the rail at x32 (one diamond a group, a tap jumps to it), the wall x76-576 of 92 tiles in groups with headers, the
   detail from x604, the footer Back, Clear (n), the switch summary and the primary button bottom right. Rarity is the material: Rare a foil edge, Epic breaks out of its
   tile, Legendary's sunset fills it. Locked is a dark shape with no name; the light climbs it in bone, gold and sunburn bands as the feat fills. Gold is only the
   selection marker, the primary button and the name in the detail. The game fills Items and Sleeves (DSUI.collModel) and does the switches (DSUI.collAct);
   without the game (the kit's own gallery) the kit's data stands in. */
const UT = ['Duelists', 'Summons', 'Sleeves', 'Items', 'Boards', 'Fusions', 'Foes'], UT_OLD = { 5: 1, 6: 4 };       /* Fusions and Foes are the old tabs 1 and 4 */
const MATC = { c: '#8d86a8', r: '#f0c24b', e: '#b26bff', l: '#e2683a' };
const uTab = S => Math.max(0, Math.min(UT.length - 1, S.uTab == null ? 3 : S.uTab | 0));
DSUI.RULE = { off: 'Never offered in your runs.', mustItem: r => 'Your first ' + r + ' Chest gives it.', mustSleeve: 'Offered at your first level-up with room.', starter: 'A starter: always on. Can be your Must.',
  noMust: 'Epic and Legendary items can’t be a Must.', tool: 'Buy the Offer Pool Switch in the Deck Box.', toolMust: 'Buy Must Pick in the Deck Box to set a Must.', on: 'Offered as normal in your runs.' };
/* the kit's own stand-in for the game's model (gallery only): owned by own.item / own.spell, switches in S.sw */
function uDemo(S, kind) { const d = D(), sw = S.sw || {}, L = kind === 'items' ? d.items : d.spells, R = ['c', 'r', 'e', 'l'], N = { c: 'Common', r: 'Rare', e: 'Epic', l: 'Legendary' };
  const ent = (x, i) => { const o = kind === 'items' ? own.item(S, i) : own.spell(S, i); return { id: x.id.replace(/^(it|cd)-/, ''), art: x.id, n: x.n, rar: x.r, text: x.t, owned: o, ready: !o && i % 9 === 4, p: o ? 1 : (i * 37 % 10) / 10, task: 'Find it in a run.', count: '', sw: o ? sw[x.id] || 'on' : null, starter: i < 2, why: o ? { off: i < 2 ? 'starter' : null, must: kind === 'items' && /[el]/.test(x.r) ? 'rarity' : null } : null, price: 150, earned: '' }; };
  return kind === 'items' ? R.map(r => ({ key: r, label: N[r], mat: r, tiles: L.map(ent).filter(e => e.rar === r) })) : [{ key: 'all', label: 'Sleeves', color: '#e9c46a', tiles: L.map(ent) }]; }
/* the groups of a tab: { key, label, sub, color or mat (the rail diamond), tiles: [entry] } */
function uGroups(S) { const t = uTab(S), d = D();
  if (t === 2 || t === 3) { const k = t === 3 ? 'items' : 'sleeves', G = DSUI.collModel ? DSUI.collModel(k) : uDemo(S, k);
    return G.map(g => ({ ...g, sub: g.tiles.filter(e => e.owned).length + ' yours' + (g.tiles.some(e => e.sw === 'off') ? ' · ' + g.tiles.filter(e => e.sw === 'off').length + ' off' : ''), tiles: g.tiles.map(e => ({ ...e, kind: k === 'items' ? 'item' : 'sleeve', unk: !e.owned && !e.ready })) })).filter(g => g.tiles.length); }
  if (t === 1) return ELS.map(el => { const L = d.summons.filter(s => s.el === el).map(s => { const o = own.summon(S, s), inf = (DSUI.summonInfo && DSUI.summonInfo(s.n)) || {};
      return { kind: 'summon', id: s.n, art: s.ids[0], n: s.n, rar: s.r === 'u' ? 'c' : s.r, text: s.t, owned: o, ready: false, p: o ? 1 : inf.p || 0, task: inf.task || 'Unlocked by play.', count: inf.count || '', unk: !o, sub2: s.job + ' · ' + s.fam }; });
    return { key: el, label: el[0].toUpperCase() + el.slice(1), color: EL[el], sub: L.filter(e => e.owned).length + ' yours', tiles: L }; });
  if (t === 0) { const C = S.cast || {}, G = [['start', 'Starters'], ['rival', 'Rivals'], ['secret', 'Sealed']];
    return G.map(([g, label]) => { let hint = false; const L = d.duelists.filter(x => x.group === g).map(x => { const c = C[x.id] || {}, o = own.duelist(S, x);
      if (g === 'secret' && !o) { const h = !hint && c.st !== 'far' ? (hint = true, x.hint || '') : ''; return { kind: 'duelist', id: x.id, art: 'd2-' + x.id, n: '? ? ?', plate: true, unk: true, owned: false, ready: c.st === 'ready', p: 0, task: h || 'Its name is sealed.', count: '' }; }
      return { kind: 'duelist', id: x.id, art: 'd2-' + x.id, n: x.name, owned: o, ready: !o && c.st === 'ready', flat: !o && c.st !== 'ready', p: o ? 1 : c.p || 0, text: x.title, task: c.where || '', count: c.count || '', price: c.price, unk: false }; });
      return { key: g, label, color: '#8d86a8', sub: L.filter(e => e.owned).length + ' yours', tiles: L }; }).filter(g => g.tiles.length); }
  if (t === 4) return d.duelists.filter(x => own.duelist(S, x) && x.group !== 'god').map(x => ({ key: x.id, label: x.name, color: '#8d86a8', tiles: (x.boards || []).map((b, k) => { const o = own.board(S, x, k), er = !o && isEarned(S, x, k);
      return { kind: 'board', id: 'board:' + x.id + ':' + k, art: 'board:' + b.id, wide: true, n: o || er ? b.n : '? ? ?', rar: ({ c: 'c', u: 'c', r: 'r', e: 'e', l: 'l' })[b.r] || 'c', text: b.look || '', owned: o, ready: er, p: o || er ? 1 : 0, task: b.earn || '', count: '', price: b.coins, unk: !o && !er }; }) }))
    .map(g => ({ ...g, sub: g.tiles.filter(e => e.owned).length + ' yours' })).filter(g => g.tiles.length);
  return []; }
const uFlat = G => G.reduce((a, g) => a.concat(g.tiles), []);
const uReadyN = (S, t) => { const s = S.uTab; S.uTab = t; const n = uFlat(uGroups(S)).filter(e => e.ready).length; S.uTab = s; return n; };
/* a tile: the slab, the arch window, the model (lit, or dark with the light climbing it), the marks */
const uMark = e => e.sw === 'must' ? '<b class="umk must" title="Must"></b>' : e.sw === 'off' ? '<b class="umk off" title="Off"></b>' : '';
function uArt(ui, e, big) { const im = (big && !e.wide ? ui.imgBig : ui.img)(e.art, '', 'ua'); if (e.owned || e.ready) return `<span class="ulc${e.sw === 'off' ? ' grey' : ''}">${im}</span>`;
  if (e.flat) return `<span class="ulc dk">${im}</span>`; return `<span class="ulc dk" style="--p:${Math.max(0, Math.min(1, e.p || 0)).toFixed(3)}">${im}<i class="ult"></i></span>`; }
const uTile = (ui, e, i, sel) => `<div class="ul-t m-${e.rar || 'c'}${e.owned || e.ready ? ' own' : ''}${e.plate ? ' plate' : ''}${e.flat ? ' flat' : ''}${e.wide ? ' wide' : ''}${i === sel ? ' sel' : ''}" data-f ${i === sel ? 'data-first' : ''} data-id="u${i}" data-set="${J({ uSel: i, uMsg: null, uArm: 0 })}" data-act="tile:${i}">
  <span class="us"></span>${e.plate ? '<span class="uq">? ? ?</span>' : `<span class="uw"></span>${uArt(ui, e)}`}${e.flat ? `<span class="unm">${esc(e.n)}</span>` : ''}${e.ready ? '<span class="urd">READY</span>' : ''}${uMark(e)}</div>`;
function uWall(S, ui) { const G = uGroups(S), sel = Math.max(0, Math.min(uFlat(G).length - 1, S.uSel | 0)); S.uSel = sel; let i = 0;
  return G.map((g, gi) => `<div class="ul-g${g.tiles.length <= 2 ? ' short' : ''}" data-g="${gi}"><div class="ul-gh"><b>${esc(g.label)}</b><span>${esc(g.sub || '')}</span></div><div class="ul-gt">${g.tiles.map(e => uTile(ui, e, i++, sel)).join('')}</div></div>`).join('') || '<div class="gx-none">Nothing here yet.</div>'; }
const uRail = (S, ui) => { const G = uGroups(S); return G.length > 1 ? `<div class="ul-rail">${G.map((g, gi) => `<i data-f data-id="ur${gi}" data-act="jump:${gi}" class="${g.mat ? 'm-' + g.mat : ''}" style="--c:${g.color || MATC[g.mat] || '#8d86a8'}" title="${esc(g.label)}"></i>`).join('')}</div>` : ''; };
const uSel = S => { const L = uFlat(uGroups(S)); return L[Math.max(0, Math.min(L.length - 1, S.uSel | 0))] || null; };
const KIND = { item: 'Item', sleeve: 'Sleeve', summon: 'Summon', duelist: 'Duelist', board: 'Board' };
const RNI = { c: 'Common', r: 'Rare', e: 'Epic', l: 'Legendary' };
function uRule(S, e) { const R = DSUI.RULE; if (S.uMsg) return S.uMsg; if (!e || !e.sw) return null;
  if (e.sw === 'off') return { t: R.off }; if (e.sw === 'must') return { t: e.kind === 'item' ? R.mustItem(RNI[e.rar]) : R.mustSleeve };
  if (e.starter) return { t: R.starter }; if (e.why && e.why.must === 'rarity') return { t: R.noMust }; if (e.why && e.why.off === 'tool') return { t: R.tool }; return { t: R.on }; }
function uDet(S, ui) { const e = uSel(S); if (!e) return ''; const lit = e.owned || e.ready, p = lit ? 1 : Math.max(0, Math.min(1, e.p || 0));
  const st = e.ready ? 'READY' : !lit ? 'LOCKED' : e.sw ? e.sw.toUpperCase() : 'YOURS', chip = KIND[e.kind] || 'Item', sub = e.kind === 'summon' ? e.sub2 : e.kind === 'duelist' ? '' : RNI[e.rar] || '';
  const sw = e.owned && e.sw ? `<div class="ul-swl"><b>IN YOUR RUNS</b><span>STAYS UNTIL YOU CHANGE IT</span></div><div class="ul-sw">${['off', 'on', 'must'].map(k => { const dis = k !== 'on' && e.why && e.why[k];
    return `<span class="ul-sb${e.sw === k ? ' on' : ''}${dis ? ' dis' : ''}" data-f data-id="us-${k}" data-act="sw:${k}">${k[0].toUpperCase() + k.slice(1)}</span>`; }).join('')}</div>` : '';
  const task = !e.owned && e.task ? `<div class="ul-task"><div><span>${esc(e.task)}</span>${e.count ? `<b>${esc(e.count)}</b>` : ''}</div>${gxBlocks(p, 10, 'ul-bar')}</div>` : '';
  const R = uRule(S, e);
  return `<div class="ul-win${lit ? '' : ' unk'}" style="--sun:${(1 - p).toFixed(3)}"><i class="sky"></i><i class="sun"><u></u></i><i class="far"></i><i class="near"></i>
    <div class="ul-art${e.wide ? ' wide' : ''}">${e.plate ? '<span class="uq">? ? ?</span>' : uArt(ui, e, true)}</div>
    <div class="ul-chips"><span class="k" style="--c:${e.kind === 'summon' ? EL[ELS.find(x => (uGroups(S).find(g => g.tiles.includes(e)) || {}).key === x)] || '#f2e6cb' : e.kind === 'sleeve' ? (uGroups(S).find(g => g.tiles.includes(e)) || {}).color || '#f2e6cb' : '#f2e6cb'}">${chip}</span><span class="s">${esc(sub)}</span><span class="st${e.ready || e.sw === 'must' ? ' hi' : ''}">${st}</span></div></div>
    <div class="ul-info"><div class="ul-name${lit || e.flat ? '' : ' unk'}">${esc(e.unk ? '? ? ?' : e.n)}</div>${lit && e.text ? `<p class="ul-text">${esc(e.text)}</p>` : ''}${task}${sw}
    ${R ? `<div class="ul-rule">${R.cls ? `<span class="${R.cls}">` : '<span>'}${esc(R.t)}</span>${R.undo ? '<span class="ul-undo" data-f data-id="uundo" data-act="undo">Undo</span>' : ''}</div>` : ''}
    ${e.owned && e.earned ? `<div class="ul-earn"><b>EARNED</b><span>${esc(e.earned)}</span></div>` : ''}</div>`; }
function uFoot(S, ui) { const t = uTab(S), e = uSel(S), sw = t === 2 || t === 3, F = sw && DSUI.collFoot ? DSUI.collFoot(t === 3 ? 'items' : 'sleeves') : sw ? { clear: 0, summary: '' } : null;
  const clear = F && F.clear ? `<span class="ul-b${S.uArm ? ' arm' : ''}" data-f data-id="uclr" data-act="clear">${S.uArm ? 'Clear all ' + F.clear + '?' : 'Clear (' + F.clear + ')'}</span>` : '';
  const sum = F && F.summary ? `<span class="ul-sum"><b>SWITCHES</b><span>${esc(F.summary)}</span></span>` : '<span class="ul-sum"></span>';
  const go = e && e.ready ? (e.kind === 'duelist' ? ['Wake at duelist select', ''] : e.price != null && e.price > (S.gold | 0) ? ['Need ' + GOLD + ' ' + (e.price - (S.gold | 0)) + ' more', ' wait'] : ['Claim' + (e.price != null ? ' · ' + GOLD + ' ' + e.price : ''), '']) : null;
  return `<span class="ul-b" data-f data-id="uback" data-act="back">Back</span>${clear}${sum}${go ? `<span class="ul-b pri${go[1]}" data-f data-id="ugo" data-act="claim">${esc(go[0])}</span>` : ''}`; }
const collU = (S, ui) => `<div class="gx ul"><div class="gx-in"><div class="ul-title">Collection</div><div data-part="uh"></div><div class="gx-count">${gxGold(S)}</div><div data-part="ur"></div>
  <div class="ul-wall" data-part="uw"></div><div class="gx-sb"><i></i></div><div class="ul-det" data-part="ud"></div><div class="ul-ft" data-part="uf"></div></div></div>`;
const uTabs = (S, ui) => `<div class="gx-tabs ul-tabs"><span data-tabk="LB">${ui.g('LB')}</span>${UT.map((n, i) => { const k = i < 5 ? uReadyN(S, i) : 0; return `<span class="gx-tab${i === uTab(S) ? ' on' : ''}" data-f data-id="ut${i}" data-act="utab:${i}">${n}${k ? ' · ' + k : ''}</span>`; }).join('')}<span data-tabk="RB">${ui.g('RB')}</span></div>`;
/* the light climbs the model's own shape: its mask is the picture itself, set once the picture has drawn (the probe fills it after the first frame) */
/* where the model stands in its picture, top and bottom as shares of the height (its own alpha), kept per picture */
const SPAN = new Map();
function uSpan(im) { if (!im.naturalHeight || im.src.length < 200) return null; if (SPAN.has(im.src)) return SPAN.get(im.src);
  let v = null; try { const w = im.naturalWidth, h = im.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h).data; let t = -1, b = -1;
    for (let y = 0; y < h && t < 0; y++) for (let k = 0; k < w; k++) if (d[(y * w + k) * 4 + 3] > 24) { t = y; break; }
    for (let y = h - 1; y >= 0 && b < 0; y--) for (let k = 0; k < w; k++) if (d[(y * w + k) * 4 + 3] > 24) { b = y + 1; break; }
    if (t >= 0 && b > t) v = [(t / h).toFixed(3), (b / h).toFixed(3)]; } catch (e) { v = null; }
  SPAN.set(im.src, v); return v; }
function uMasks(ui) { for (const im of ui.el.querySelectorAll('.stage .ulc.dk img')) { const lt = im.nextElementSibling; if (!lt) continue; const box = [im.offsetLeft, im.offsetTop, im.offsetWidth, im.offsetHeight].join();
  if (lt._src !== im.src) { lt._src = im.src; const u = 'url("' + im.src + '")'; lt.style.webkitMaskImage = u; lt.style.maskImage = u; const v = uSpan(im); if (v) { lt.style.setProperty('--t', v[0]); lt.style.setProperty('--b', v[1]); } }
  if (lt._box !== box) { lt._box = box; Object.assign(lt.style, { left: im.offsetLeft + 'px', top: im.offsetTop + 'px', width: im.offsetWidth + 'px', height: im.offsetHeight + 'px' }); } } }       /* the light sits on the picture's own box, so its bands measure the model, not the cell */
function uScroll(ui) { const w = ui.el.querySelector('.stage .ul-wall'), t = w && w.querySelector('.ul-t.sel'); if (!w || !t || w._sel === t) return; w._sel = t;
  const a = t.offsetTop + t.parentNode.offsetTop - w.offsetTop, top = t.getBoundingClientRect().top - w.getBoundingClientRect().top + w.scrollTop; if (top < w.scrollTop + 8) w.scrollTop = top - 26; else if (top + t.offsetHeight > w.scrollTop + w.clientHeight - 8) w.scrollTop = top + t.offsetHeight - w.clientHeight + 12; void a; gxThumb(w); }
/* the old page, kept for the old look and for Fusions and Foes */
const bOld = DSUI.screens.bestiary, oldStage = bOld.stage, oldTick = bOld.tick, oldEnter = bOld.enter;
bOld.stage = function (S, ui) { if (this.look !== 'b') return oldStage.call(this, S, ui); const t = uTab(S); if (t >= 5) { S.bTab = UT_OLD[t]; return collG(S, ui).replace('<div class="gx-in">', '<div class="gx-in"><div class="ul-title">Collection</div>').replace(/<div class="gx-tabs">[\s\S]*?<\/div>/, uTabs(S, ui)); } return collU(S, ui); };
Object.assign(bOld.parts, { uh: uTabs, ur: uRail, uw: uWall, ud: uDet, uf: uFoot });
bOld.tick = function (ui) { if (this.look === 'b' && uTab(ui.state) < 5) { uMasks(ui); uScroll(ui); return; } if (oldTick) oldTick.call(this, ui); };
bOld.enter = function (ui) { const w = ui.el.querySelector('.stage .ul-wall'); if (w) { w._sel = null; w.addEventListener('scroll', () => gxThumb(w), { passive: true }); return; } if (oldEnter) oldEnter.call(this, ui); };
const uShow = ui => ui.show('bestiary', { instant: true, replace: true, push: false });
const uTurn = (ui, by) => { const S = ui.state; S.uTab = (uTab(S) + by + UT.length) % UT.length; S.uSel = 0; S.bSel = 0; S.bEl = 0; S.uMsg = null; S.uArm = 0; ui.emit('sfx', { name: 'tab' }); uShow(ui); };
bOld.keys.LB = ui => uTurn(ui, -1); bOld.keys.RB = ui => uTurn(ui, 1);
bOld.keys.X = ui => { const t = uTab(ui.state); if (t === 2 || t === 3) bOld.acts.clear(ui); };
const uDo = (ui, name, id) => { const S = ui.state, r = DSUI.collAct ? DSUI.collAct(name, id) : uDemoAct(S, name, id);
  if (r && r.no) { ui.emit('sfx', { name: 'no' }); ui.shake(1); } else ui.emit('sfx', { name: name === 'claim' ? 'buy' : 'tick' });
  S.uMsg = r && r.msg ? r.msg : null; if (r && r.gold != null) ui.set({ gold: r.gold }); ui.refresh(); return r; };
function uDemoAct(S, name, id) { const sw = S.sw || (S.sw = {}); if (name === 'off' || name === 'on' || name === 'must') { const was = Object.keys(sw).find(k => sw[k] === 'must' && name === 'must'); if (was) sw[was] = 'on'; sw['it-' + id] = sw['cd-' + id] = name; return { msg: was ? { t: 'Your old Must is no longer your Must.', undo: true } : null }; } if (name === 'clear') { S.sw = {}; return { msg: { t: 'Every switch is On again.', undo: true } }; } return null; }
Object.assign(bOld.acts, {
  utab(ui, i) { const S = ui.state; if (+i === uTab(S)) return; S.uTab = +i; S.uSel = 0; S.bSel = 0; S.bEl = 0; S.uMsg = null; S.uArm = 0; ui.emit('sfx', { name: 'tab' }); uShow(ui); },
  jump(ui, gi) { const S = ui.state, G = uGroups(S); let i = 0; for (let k = 0; k < +gi; k++) i += G[k].tiles.length; S.uSel = i; S.uMsg = null; ui.refresh(); const w = ui.el.querySelector('.stage .ul-wall'), g = w && w.querySelector('[data-g="' + gi + '"]'); if (g) { w.scrollTop = g.offsetTop - w.offsetTop; w._sel = w.querySelector('.ul-t.sel'); } },
  sw(ui, k) { const e = uSel(ui.state); if (!e || !e.owned || !e.sw) return; if (e.sw === k) return; uDo(ui, k, e.id); },
  undo(ui) { uDo(ui, 'undo'); ui.state.uMsg = null; ui.refresh(); },
  clear(ui) { const S = ui.state; if (!S.uArm) { S.uArm = 1; ui.emit('sfx', { name: 'tick' }); ui.refresh(); return; } S.uArm = 0; uDo(ui, 'clear', uTab(S) === 3 ? 'item' : 'sleeve'); },
  back(ui) { ui.back(); },
  claim(ui) { const S = ui.state, e = uSel(S); if (!e || !e.ready) return; if (e.kind === 'duelist') { ui.emit('sfx', { name: 'tab' }); S.dSelId = e.id; return ui.show('duelist'); }
    if (e.price != null && e.price > (S.gold | 0)) { ui.emit('sfx', { name: 'no' }); ui.shake(1); return; }
    if (e.kind === 'board') { S.bought = Object.assign({}, S.bought, { [e.id]: true }); ui.set({ gold: (S.gold | 0) - (e.price | 0) }); ui.emit('act', { screen: 'deckbox', name: 'bought', arg: 'board:' + e.id }); ui.emit('sfx', { name: 'buy', arg: 'board' }); return uShow(ui); }
    const r = uDo(ui, 'claim', e.id); if (r && !r.no) { const n = ui.el.querySelector('.stage .ul-t.sel'); ui.burstAt(n, { n: 44, colors: ['#f0c24b', '#f2e6cb', '#e3b06a'], power: 1.1 }); uShow(ui); } } });
DSUI.css += UQ(`
.dsui .gx.ul .gx-count{top:16u}
.dsui .ul-title{position:absolute;left:0;top:13u;height:34u;display:flex;align-items:center;font:800 30u/1 var(--f-disp);color:#f2e6cb}
.dsui .ul-tabs,.dsui .gx.ul .gx-tabs{left:150u;gap:6u}
.dsui .ul-tabs .gx-tab,.dsui .gx.ul .gx-tab{padding:0 10u 3u}
.dsui .ul-rail{position:absolute;left:0;top:64u;width:28u;display:flex;flex-direction:column;gap:8u}
.dsui .ul-rail i{position:relative;display:block;width:28u;height:28u;cursor:pointer}
.dsui .ul-rail i::before{content:"";position:absolute;left:6u;top:6u;width:16u;height:16u;box-sizing:border-box;border:max(1px,2u) solid var(--c);transform:rotate(45deg);background:#17132a}
.dsui .ul-rail i.m-r::before{border-color:#f0c24b #a8742a #a8742a #f0c24b}
.dsui .ul-rail i.m-e::before{border:0;background:linear-gradient(135deg,#5a2a86 0 33%,#a8327e 33% 66%,#e2683a 66%)}
.dsui .ul-rail i.m-l::before{border:max(1px,2u) solid #f0c24b;background:linear-gradient(135deg,#5a2a86 0 25%,#a8327e 25% 50%,#e2683a 50% 75%,#f0a45c 75%)}
.dsui .ul-rail i:not([class])::before,.dsui .ul-rail i[class=""]::before{background:var(--c);border-color:#0d0a1c}
.dsui .ul-wall{position:absolute;left:40u;top:56u;width:512u;bottom:55u;box-sizing:border-box;padding:4u 4u 18u;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain;display:flex;flex-wrap:wrap;gap:18u 10u;align-content:flex-start}
.dsui .ul-wall::-webkit-scrollbar{display:none}
.dsui .ul-wall.more{-webkit-mask-image:linear-gradient(#000 calc(100% - 40u),transparent);mask-image:linear-gradient(#000 calc(100% - 40u),transparent)}       /* a wall with more below fades out at its foot instead of cutting a row in half */
.dsui .gx.ul .gx-sb{left:556u}
.dsui .ul-g{flex:0 0 100%}
.dsui .ul-g.short{flex:0 0 auto}
.dsui .ul-gh{height:18u;display:flex;align-items:baseline;gap:8u;white-space:nowrap;overflow:hidden;margin-bottom:6u}
.dsui .ul-gh b{font:700 max(11px,13u)/1 var(--f-num);color:#f2e6cb}
.dsui .ul-gh span{font:500 max(10px,12u)/1 var(--f-num);color:#8a82a6}
.dsui .ul-gt{display:flex;flex-wrap:wrap;gap:12u 10u}
.dsui .ul-t{position:relative;flex:none;width:92u;height:92u;cursor:pointer;transition:transform .16s cubic-bezier(.2,.9,.3,1)}
.dsui .ul-t .us{position:absolute;inset:0;background:linear-gradient(#262040 0 calc(100% - 4u),#0d0a1c 0);clip-path:polygon(0 4u,4u 4u,4u 0,calc(100% - 4u) 0,calc(100% - 4u) 4u,100% 4u,100% calc(100% - 4u),calc(100% - 4u) calc(100% - 4u),calc(100% - 4u) 100%,4u 100%,4u calc(100% - 4u),0 calc(100% - 4u))}
.dsui .ul-t .uw{position:absolute;left:8u;right:8u;top:8u;bottom:12u;background:linear-gradient(#100c20 0 25%,#140f26 25% 50%,#17122b 50% 75%,#1b1530 75%);clip-path:polygon(0 100%,0 30%,10% 30%,10% 16%,24% 16%,24% 6%,40% 6%,40% 0,60% 0,60% 6%,76% 6%,76% 16%,90% 16%,90% 30%,100% 30%,100% 100%)}
.dsui .ul-t.own .uw{background:linear-gradient(#2a1c5a 0 20%,#3b2270 20% 40%,#5a2a86 40% 60%,#7a2c84 60% 80%,#a8327e 80%)}
.dsui .ul-t.m-r.own .us{box-shadow:inset 3u 3u 0 #f0c24b,inset -3u -3u 0 #a8742a}
.dsui .ul-t.m-r .us::after{content:"";position:absolute;inset:0;box-shadow:inset 3u 3u 0 #f0c24b,inset -3u -7u 0 #a8742a}
.dsui .ul-t.m-r:not(.own) .us::after{opacity:.35}
.dsui .ul-t.m-l.own .uw{left:0;right:0;top:0;bottom:4u;clip-path:none;background:linear-gradient(#2a1c5a 0 18%,#5a2a86 18% 36%,#a8327e 36% 54%,#e2683a 54% 72%,#f0a45c 72%)}
.dsui .ul-t .ulc{position:absolute;left:50%;bottom:16u;translate:-50% 0;display:block;line-height:0}
.dsui .ul-t .ulc img{display:block;width:auto;height:auto;max-width:74u;max-height:60u}
.dsui .ul-t.m-e.own .ulc img{max-width:84u;max-height:86u}
.dsui .ul-t.wide .ulc img{max-width:80u;max-height:52u}
.dsui .ulc.dk img{filter:brightness(0) invert(22%) sepia(35%) saturate(320%) hue-rotate(215deg) brightness(.85)}
.dsui .ulc.grey img{filter:grayscale(1) brightness(.45)}
.dsui .ulc .ult{position:absolute;left:0;top:0;width:0;height:0;--t:0;--b:1;background:linear-gradient(to bottom,#e2683a 0 calc((var(--t) + (var(--b) - var(--t)) * .333) * 100%),#f0c24b 0 calc((var(--t) + (var(--b) - var(--t)) * .667) * 100%),#f2e6cb 0);-webkit-mask-size:100% 100%;mask-size:100% 100%;clip-path:inset(calc((var(--t) + (1 - var(--p,0)) * (var(--b) - var(--t))) * 100%) 0 0 0)}
.dsui .ul-t .uq,.dsui .ul-art .uq{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 max(11px,13u)/1 var(--f-num);letter-spacing:.2em;color:#5e5878}
.dsui .ul-t.plate .us{background:linear-gradient(#1b1530 0 calc(100% - 4u),#0d0a1c 0)}
.dsui .ul-t .unm{position:absolute;left:4u;right:4u;bottom:6u;font:700 max(9px,10u)/1 var(--f-num);color:#b9b2cf;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .ul-t.flat .ulc{bottom:20u}
.dsui .ul-t .urd{position:absolute;left:4u;right:4u;bottom:4u;height:16u;background:#e3b06a;color:#17132a;font:700 max(9px,11u)/16u var(--f-num);text-align:center;letter-spacing:.06em}
.dsui .ul-t .umk{position:absolute;left:4u;top:4u;width:20u;height:20u;box-sizing:border-box}
.dsui .ul-t .umk.must{left:2u;top:2u;width:24u;height:24u;display:flex;align-items:center;justify-content:center;font:800 13u/1 var(--f-num);color:#17132a;background:#0d0a1c;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.dsui .ul-t .umk.must::before{content:"";position:absolute;inset:2.5u;background:#e3b06a;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.dsui .ul-t .umk.must{isolation:isolate}
.dsui .ul-t .umk.must::after{content:"!";position:relative}
.dsui .ul-t .umk.off{background:#0d0a1c;border:max(1px,2u) solid #f2e6cb;background-image:linear-gradient(135deg,transparent calc(50% - 1.3u),#f2e6cb calc(50% - 1.3u) calc(50% + 1.3u),transparent calc(50% + 1.3u))}
.dsui .ul-t.sel{transform:translateY(-4u);z-index:2;filter:drop-shadow(4u 4u 0 #0d0a1c)}
.dsui .ul-t.sel::after{content:"";position:absolute;left:34u;bottom:-12u;width:24u;height:6u;background:var(--lbG)}
.dsui .gx.ul [data-f].foc:not(.ul-t){outline:max(2px,2u) solid var(--lbC);outline-offset:max(1px,2u)}
.dsui.pad-touch .gx.ul [data-f].foc{outline:none}
.dsui .gx .ul-t.foc,.dsui .gx .hr-t.foc{outline:none !important}
.dsui .ul-det{position:absolute;left:572u;top:56u;width:324u;bottom:56u}
.dsui .ul-win{position:absolute;left:0;right:0;top:0;height:calc(108u + var(--gw));overflow:hidden;clip-path:polygon(0 100%,0 24%,6% 24%,6% 14%,16% 14%,16% 6%,30% 6%,30% 0,70% 0,70% 6%,84% 6%,84% 14%,94% 14%,94% 24%,100% 24%,100% 100%)}
.dsui .ul-win i{position:absolute;display:block}
.dsui .ul-win .sky{inset:0;background:linear-gradient(#2a1c5a 0 20%,#5a2a86 20% 40%,#a8327e 40% 60%,#e2683a 60% 80%,#f0a45c 80%)}
.dsui .ul-win .sun{right:14%;top:calc(16% + var(--sun,0) * 46%);width:52u;height:52u;border-radius:50%;background:#f0c24b;box-shadow:0 0 0 4u #a8327e,0 0 0 7u #f0c24b,0 0 0 11u #a8327e,0 0 0 13u #f0c24b;transition:top .9s ease-out}
.dsui .ul-win .far{left:-5%;right:-5%;bottom:22u;height:34%;background:#4a2378;clip-path:polygon(0 50%,14% 28%,28% 44%,44% 14%,60% 40%,74% 22%,88% 42%,100% 20%,100% 100%,0 100%)}
.dsui .ul-win .near{left:0;right:0;bottom:0;height:30u;background:#211a3a}
.dsui .ul-win.unk .sky{background:linear-gradient(#0d0a1c 0 20%,#100c20 20% 40%,#140f26 40% 60%,#17122b 60% 80%,#1b1530 80%)}
.dsui .ul-win.unk .far{background:#17132a}
.dsui .ul-art{position:absolute;left:0;right:0;top:0;bottom:24u;pointer-events:none}
.dsui .ul-art .ulc{position:absolute;left:50%;bottom:0;translate:-50% 0;line-height:0;animation:gxBob 4.6s ease-in-out infinite}
.dsui .ul-art .ulc img{display:block;width:auto;height:auto;max-width:min(300u,calc(220u + var(--gw)));max-height:calc(88u + var(--gw));filter:drop-shadow(-6u 6u 0 rgba(8,5,20,.55))}
.dsui .ul-art .ulc.dk img{filter:brightness(0) invert(22%) sepia(35%) saturate(320%) hue-rotate(215deg) brightness(.85)}
.dsui .ul-art .ulc.grey img{filter:grayscale(1) brightness(.45)}
.dsui .ul-chips{position:absolute;left:8u;right:8u;bottom:5u;height:18u;display:flex;align-items:center;gap:8u}
.dsui .ul-chips .k{padding:2u 7u 3u;font:700 max(9px,11u)/1 var(--f-num);text-transform:uppercase;color:#17132a;background:var(--c)}
.dsui .ul-chips .s{font:600 max(9px,11u)/1 var(--f-num);color:#d8d0e8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .ul-chips .st{margin-left:auto;padding:2u 7u 3u;font:700 max(9px,11u)/1 var(--f-num);color:#f2e6cb;background:#0d0a1c}
.dsui .ul-chips .st.hi{color:#17132a;background:#e3b06a}
.dsui .ul-info{position:absolute;left:0;right:0;top:calc(114u + var(--gw));display:flex;flex-direction:column;gap:7u}
.dsui .ul-name{font:800 28u/1 var(--f-disp);color:var(--lbG);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .ul-name.unk{font:700 22u/1 var(--f-num);letter-spacing:.2em;color:#8d86a8}
.dsui .ul-text{margin:0;font:400 max(11px,13u)/1.35 var(--f-body);color:#f2e6cb;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.dsui .ul-task>div{display:flex;gap:10u;align-items:flex-start;font:400 max(11px,13u)/1.3 var(--f-body);color:#f2e6cb}
.dsui .ul-task>div span{flex:1}
.dsui .ul-task>div b{font:700 max(11px,13u)/1.3 var(--f-num);color:#e3b06a;white-space:nowrap}
.dsui .ul-bar{display:flex;gap:3u;margin-top:5u}
.dsui .ul-bar i{flex:1;height:8u;background:#262040}
.dsui .ul-bar i.on{background:#e3b06a}
.dsui .ul-swl{display:flex;justify-content:space-between;font:700 max(8px,10u)/1 var(--f-num);letter-spacing:.06em;color:#b9b2c8}
.dsui .ul-swl span{font-weight:500;color:#8a82a6}
.dsui .ul-sw{display:flex;gap:4u}
.dsui .ul-sb{flex:1;height:max(36px,44u);display:flex;align-items:center;justify-content:center;font:700 max(12px,14u)/1 var(--f-num);color:#f2e6cb;background:#262040;cursor:pointer}
.dsui .ul-sb.on{color:#17132a;background:#f2e6cb}
.dsui .ul-sw .ul-sb.on:last-child{background:#e3b06a}
.dsui .ul-sb.dis{color:#5e5878;background:#1d1834}
.dsui .ul-rule{display:flex;align-items:center;gap:8u;min-height:28u;font:400 max(11px,13u)/1.3 var(--f-body);color:#b9b2c8}
.dsui .ul-rule>span:first-child{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .ul-undo{flex:none;height:28u;padding:0 12u;display:flex;align-items:center;background:#262040;color:#f2e6cb;font:700 max(11px,12u)/1 var(--f-num);cursor:pointer}
.dsui .ul-earn{display:none;gap:10u;align-items:center;padding-top:8u;border-top:1px solid #2b2448;font:400 max(11px,13u)/1.3 var(--f-body);color:#b9b2c8}
.dsui .ul-earn b{font:700 max(8px,10u)/1 var(--f-num);letter-spacing:.06em;color:#8a82a6}
@media (max-aspect-ratio:3/2){.dsui .ul-earn{display:flex}}
.dsui .ul-ft{position:absolute;left:0;right:0;bottom:16u;height:32u;display:flex;gap:8u;align-items:center}
.dsui .ul-b{box-sizing:border-box;height:32u;padding:0 16u 3u;display:flex;align-items:center;font:700 max(11px,13u)/1 var(--f-num);color:#f2e6cb;background:linear-gradient(#262040 0 calc(100% - 3u),#0d0a1c 0);cursor:pointer;white-space:nowrap}
.dsui .ul-b.arm{color:#17132a;background:linear-gradient(#e2683a 0 calc(100% - 3u),#8a3414 0)}
.dsui .ul-b.pri{margin-left:auto;color:#17132a;background:linear-gradient(var(--lbG) 0 calc(100% - 3u),var(--lbGd) 0)}
.dsui .ul-b.pri.wait{color:#8d86a8;background:linear-gradient(#262040 0 calc(100% - 3u),#0d0a1c 0);cursor:default}
.dsui .ul-sum{flex:1;min-width:0;display:flex;align-items:center;gap:8u;margin-left:4u;overflow:hidden}
.dsui .ul-sum b{flex:none;font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.06em;color:#b9b2c8;box-shadow:inset 0 0 0 1px #3a3358;padding:4u 8u}
.dsui .ul-sum span{font:400 max(11px,13u)/1 var(--f-body);color:#f2e6cb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui.reduce .ul-win .sun,.dsui.reduce .ul-art .ulc{transition:none;animation:none}
@media (prefers-reduced-motion:reduce){.dsui .ul-win .sun{transition:none}.dsui .ul-art .ulc{animation:none}}
`);

/* ----- Deck Box, "Hand and roster" (UNLOCK-18, owner's tap 12 Dec 11:47 AM ET; mock DeckBox.png): The hand and The roster become one tab of tiles in rows. Summon slots,
   Sleeve slots, the level-up tools, the run switches, then the roster: the places you own with summon art, "+1" (the next place and its price) and one shut FURTHER ON
   plate. Never numbered empty boxes, which would tell a total. An empty slot is fanned cards with the last one empty and lifted. One tile size, 92; tools are stepped
   octagons 92 x 72. The footer: Back, and "Buy · ◆ n" (or "Need ◆ n more"; on an owned switch "Set switches", which opens the Collection on Items). */
const HR_VIS = S => [0, 1, 3, 4].concat(dkTabs(S).length > 5 ? [5] : []);       /* The roster (2) lives inside Hand and roster (1) */
const HR_NAME = { 1: 'Hand and roster' };
const HR_ORD = ['First', 'Second', 'Third', 'Fourth'];
function hrGroups(S) { const H = shelfRows(S, 1), by = id => H.find(r => r.id === id), L = loadOf(S), sm = n => (summon(n) || {}).ids, sp = D().spells;
  const slot = (k, i) => { if (i === 0) return { kind: 'slot', id: k + '1', n: HR_ORD[0] + (k === 'mz' ? ' Summon slot' : ' Sleeve slot'), t: k === 'mz' ? 'Your main summon rides here.' : 'Wear one Sleeve.', has: true, art: k === 'mz' ? (sm(L[0]) || [])[0] : (sp[0] || {}).id };
    const r = by(k + (i + 1)); if (!r) return null; const art = r.has ? (k === 'mz' ? (sm(L[i]) || [])[0] : (sp[i] || {}).id) : null; return { ...r, kind: 'slot', art }; };
  const G = [{ label: 'Summon slots', sub: 'what you field in a run', tiles: [0, 1, 2, 3].map(i => slot('mz', i)).filter(Boolean) },
    { label: 'Sleeve slots', sub: 'what you wear in a run', tiles: [0, 1, 2, 3].map(i => slot('sz', i)).filter(Boolean) },
    { label: 'Level-up tools', sub: '', tiles: ['fusion', 'redraw', 'exile', 'pass'].map(by).filter(Boolean).map(r => ({ ...r, kind: 'tool' })) },
    { label: 'Run switches', sub: 'set in the Collection', tiles: ['pool', 'mustpick'].map(by).filter(Boolean).map(r => ({ ...r, kind: 'tool', sw: true })) }];
  const R = shelfRows(S, 2), owned = 8 + R.filter(r => r.has).length, next = R.find(r => !r.has), ros = [];
  for (let i = 0; i < owned; i++) ros.push({ kind: 'place', id: 'place' + i, n: 'Roster place ' + (i + 1), t: 'A summon a run deals from.', has: true, art: (sm(L[i]) || [])[0] || null });
  if (next) ros.push({ ...next, kind: 'next', n: 'One more roster place', t: 'One more summon in the roster a run deals from.' }, { kind: 'further', id: 'further', n: 'Further on', t: 'More places open after this one.', has: false, flat: true });
  G.push({ label: 'Roster', sub: 'summons a run deals from', tiles: ros }); return G; }
const hrFlat = S => hrGroups(S).reduce((a, g) => a.concat(g.tiles), []);
const hrSel = S => { const L = hrFlat(S); return L[Math.max(0, Math.min(L.length - 1, S.hrSel | 0))] || null; };
const hrTag = (S, r) => r.has ? (r.kind === 'tool' ? '<span class="hr-y">Yours</span>' : '') : r.flat ? '' : r.need != null ? `<span class="hr-y">After ${esc(r.kind === 'slot' ? 'slot ' + (+String(r.need).slice(2)) : unl(r.need).n)}</span>` : `<span class="hr-p">${GOLD} ${r.cost}</span>`;
const hrFan = () => '<span class="hr-fan"><i></i><i></i><i></i></span>';
function hrTile(S, ui, r, i, sel) { const pic = r.art ? ui.img(r.art, '', '') : '';
  const inner = r.kind === 'tool' ? `<span class="hr-on">${esc(r.n)}</span>` : r.kind === 'further' ? '<span class="hr-fo">FURTHER ON</span>' : r.kind === 'next' ? '<span class="hr-plus">+1</span>' : r.has ? `<span class="ulc">${pic}</span>` : hrFan();
  return `<div class="hr-t ${r.kind}${r.has ? ' own' : ''}${r.need != null && !r.has ? ' need' : ''}${i === sel ? ' sel' : ''}" data-f ${i === sel ? 'data-first' : ''} data-id="h${i}" data-set="${J({ hrSel: i })}" data-act="tile:${i}"><span class="us"></span>${r.kind === 'tool' || r.kind === 'further' ? '' : '<span class="uw"></span>'}${inner}${hrTag(S, r)}</div>`; }
function hrWall(S, ui) { const G = hrGroups(S), n = G.reduce((a, g) => a + g.tiles.length, 0), sel = Math.max(0, Math.min(n - 1, S.hrSel | 0)); S.hrSel = sel; let i = 0;
  return G.map(g => `<div class="ul-g"><div class="ul-gh"><b>${esc(g.label)}</b><span>${esc(g.sub)}</span></div><div class="ul-gt">${g.tiles.map(r => hrTile(S, ui, r, i++, sel)).join('')}</div></div>`).join(''); }
function hrDet(S, ui) { const r = hrSel(S); if (!r) return ''; const st = r.has ? 'YOURS' : r.flat ? 'LATER' : r.need != null ? 'NOT YET' : r.cost > (S.gold | 0) ? 'SHORT' : 'CAN BUY';
  const chip = r.kind === 'slot' ? 'Slot' : r.kind === 'tool' ? (r.sw ? 'Run switch' : 'Tool') : 'Roster';
  const need = r.need != null && !r.has ? 'Needs ' + (unl(r.need) || {}).n + '.' : r.kind === 'slot' && !r.has && /[34]$/.test(r.id) ? 'Needs ' + (unl(r.id.slice(0, 2) + (+r.id[2] - 1)) || {}).n + ' (yours).' : '';
  const art = r.art ? `<div class="ul-art"><span class="ulc">${ui.imgBig(r.art)}</span></div>` : r.kind === 'tool' ? `<div class="ul-art"><span class="hr-big">${esc(r.n)}</span></div>` : r.kind === 'further' ? '' : `<div class="ul-art">${r.kind === 'next' ? '<span class="hr-big">+1</span>' : '<span class="hr-fan big"><i></i><i></i><i></i></span>'}</div>`;
  return `<div class="ul-win${r.has ? '' : ' unk'}" style="--sun:${r.has ? 0 : .7}"><i class="sky"></i><i class="sun"></i><i class="far"></i><i class="near"></i>${art}
    <div class="ul-chips"><span class="k" style="--c:#f2e6cb">${chip}</span><span class="s"></span><span class="st${st === 'CAN BUY' ? ' hi' : ''}">${st}</span></div></div>
    <div class="ul-info"><div class="ul-name">${esc(r.n)}</div><p class="ul-text all">${esc(r.t || '')}</p>${need ? `<div class="ul-rule"><span>${esc(need)}</span></div>` : ''}${r.isNew && !r.has ? '<div class="ul-rule"><span class="hr-new">New</span></div>' : ''}</div>`; }
function hrFoot(S, ui) { const r = hrSel(S); let go = null;
  if (r && r.has && r.sw) go = ['Set switches', ''];
  else if (r && !r.has && !r.flat && r.cost != null) go = r.need != null ? ['Buy ' + (unl(r.need) || {}).n + ' first', ' wait'] : r.cost > (S.gold | 0) ? ['Need ' + GOLD + ' ' + (r.cost - (S.gold | 0)) + ' more', ' wait'] : ['Buy · ' + GOLD + ' ' + r.cost, ''];
  return `<span class="ul-b" data-f data-id="hback" data-act="back">Back</span><span class="ul-sum"></span>${go ? `<span class="ul-b pri${go[1]}" data-f data-id="hgo" data-act="hbuy">${esc(go[0])}</span>` : ''}`; }
const hrTabs = (S, ui) => `<div class="gx-tabs ul-tabs"><span data-tabk="LB">${ui.g('LB')}</span>${HR_VIS(S).map(i => { const k = i ? dkRows(S, i).filter(r => canBuy(S, r)).length + (i === 1 ? dkRows(S, 2).filter(r => canBuy(S, r)).length : 0) : 0;
  return `<span class="gx-tab${i === DSUI.screens.deckbox.tab(S) ? ' on' : ''}" data-f data-id="gt${i}" data-act="tab:${i}">${HR_NAME[i] || dkTabs(S)[i]}${k ? ' · ' + k : ''}</span>`; }).join('')}<span data-tabk="RB">${ui.g('RB')}</span></div>`;
{ const dk = DSUI.screens.deckbox, oTab = dk.tab, oStage = dk.stage, oTick = dk.tick, oEnter = dk.enter;
  dk.tab = S => { const t = oTab(S); return t === 2 ? 1 : t; };
  dk.stage = function (S, ui) { if (this.look !== 'b') return oStage.call(this, S, ui); const t = dk.tab(S);
    if (t !== 1) return oStage.call(this, S, ui).replace('<div data-part="gxh"></div>', '<div class="ul-title">Deck Box</div><div data-part="hh"></div>');
    return `<div class="gx ul"><div class="gx-in"><div class="ul-title">Deck Box</div><div data-part="hh"></div><div class="gx-count">${gxGold(S)}</div>
      <div class="ul-wall hr" data-part="hw"></div><div class="gx-sb"><i></i></div><div class="ul-det" data-part="hd"></div><div class="ul-ft" data-part="hf"></div></div></div>`; };
  Object.assign(dk.parts, { hh: hrTabs, hw: hrWall, hd: hrDet, hf: hrFoot });
  dk.tick = function (ui) { if (this.look === 'b' && dk.tab(ui.state) === 1) return uScroll(ui); if (oTick) oTick.call(this, ui); };
  dk.enter = function (ui) { const w = ui.el.querySelector('.stage .ul-wall'); if (w) { w._sel = null; w.addEventListener('scroll', () => gxThumb(w), { passive: true }); return; } if (oEnter) oEnter.call(this, ui); };
  dk.turn = (ui, by) => { const S = ui.state, V = HR_VIS(S), k = V.indexOf(dk.tab(S)); S.dkTab = V[(k + by + V.length) % V.length]; S.dkSel = 0; S.hrSel = 0; ui.emit('sfx', { name: 'tab' }); ui.show('deckbox', { instant: true, replace: true, push: false }); };
  dk.keys.LB = ui => dk.turn(ui, -1); dk.keys.RB = ui => dk.turn(ui, 1);
  const oTile = dk.acts.tile, oGo = dk.acts.go;
  dk.acts.tile = function (ui, i, n) { if (dk.tab(ui.state) === 1) { if (!ui._gxFresh && ui.pad !== 'touch') dk.acts.hbuy(ui); return; } return oTile.call(this, ui, i, n); };
  dk.acts.go = function (ui) { if (dk.tab(ui.state) === 1) return dk.acts.hbuy(ui); return oGo.call(this, ui); };
  dk.acts.back = ui => ui.back();
  dk.acts.hbuy = ui => { const S = ui.state, r = hrSel(S); if (!r) return;
    if (r.has && r.sw) { S.uTab = 3; S.uSel = 0; ui.emit('sfx', { name: 'tab' }); return ui.show('bestiary'); }
    const t = r.kind === 'next' ? 2 : 1, i = dkRows(S, t).findIndex(x => x.id === r.id); if (i < 0) return; dk.acts.buy(ui, i, ui.el.querySelector('.stage .hr-t.sel'));
    if (dk.tab(S) !== 1) S.dkTab = 1; ui.show('deckbox', { instant: true, replace: true, push: false }); };
  /* buy() reads the rows of the tab on show: the roster's "+1" is bought on its own shelf, then the tab comes back */
  const oBuy = dk.acts.buy; dk.acts.buy = function (ui, i, node) { const S = ui.state, keep = S.dkTab; if (dk.tab(S) === 1 && node && node.classList.contains('next')) S.dkTab = 2; try { return oBuy.call(this, ui, i, node); } finally { S.dkTab = keep; } };
}
DSUI.css += UQ(`
.dsui .ul-wall.hr .ul-gt{gap:12u 10u}
.dsui .hr-t{position:relative;flex:none;width:92u;height:92u;cursor:pointer;transition:transform .16s cubic-bezier(.2,.9,.3,1)}
.dsui .hr-t .us{position:absolute;inset:0;background:linear-gradient(#262040 0 calc(100% - 4u),#0d0a1c 0);clip-path:polygon(0 4u,4u 4u,4u 0,calc(100% - 4u) 0,calc(100% - 4u) 4u,100% 4u,100% calc(100% - 4u),calc(100% - 4u) calc(100% - 4u),calc(100% - 4u) 100%,4u 100%,4u calc(100% - 4u),0 calc(100% - 4u))}
.dsui .hr-t .uw{position:absolute;left:8u;right:8u;top:8u;bottom:12u;background:linear-gradient(#100c20 0 25%,#140f26 25% 50%,#17122b 50% 75%,#1b1530 75%);clip-path:polygon(0 100%,0 30%,10% 30%,10% 16%,24% 16%,24% 6%,40% 6%,40% 0,60% 0,60% 6%,76% 6%,76% 16%,90% 16%,90% 30%,100% 30%,100% 100%)}
.dsui .hr-t.own .uw{background:linear-gradient(#2a1c5a 0 20%,#3b2270 20% 40%,#5a2a86 40% 60%,#7a2c84 60% 80%,#a8327e 80%)}
.dsui .hr-t .ulc{position:absolute;left:50%;bottom:14u;translate:-50% 0;line-height:0}
.dsui .hr-t .ulc img{display:block;width:auto;height:auto;max-width:74u;max-height:62u}
.dsui .hr-t.tool{height:72u;margin-top:10u}
.dsui .hr-t.tool .us{background:#262040;clip-path:polygon(0 16u,8u 16u,8u 8u,16u 8u,16u 0,calc(100% - 16u) 0,calc(100% - 16u) 8u,calc(100% - 8u) 8u,calc(100% - 8u) 16u,100% 16u,100% calc(100% - 16u),calc(100% - 8u) calc(100% - 16u),calc(100% - 8u) calc(100% - 8u),calc(100% - 16u) calc(100% - 8u),calc(100% - 16u) 100%,16u 100%,16u calc(100% - 8u),8u calc(100% - 8u),8u calc(100% - 16u),0 calc(100% - 16u))}
.dsui .hr-t.tool.own .us{background:#3b2a66}
.dsui .hr-on{position:absolute;left:6u;right:6u;top:14u;font:700 max(11px,13u)/1.15 var(--f-num);color:#f2e6cb;text-align:center}
.dsui .hr-p{position:absolute;left:4u;right:4u;bottom:4u;height:16u;background:#e3b06a;color:#17132a;font:700 max(9px,11u)/16u var(--f-num);text-align:center}
.dsui .hr-y{position:absolute;left:4u;right:4u;bottom:6u;font:600 max(9px,10u)/1 var(--f-num);color:#8a82a6;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dsui .hr-fan{position:absolute;left:50%;bottom:26u;width:40u;height:30u;translate:-50% 0}
.dsui .hr-fan i{position:absolute;bottom:0;width:18u;height:26u;box-sizing:border-box;background:#3a3358;border:max(1px,2u) solid #0d0a1c}
.dsui .hr-fan i:nth-child(1){left:0}.dsui .hr-fan i:nth-child(2){left:8u;background:#4a4560}
.dsui .hr-fan i:nth-child(3){left:20u;bottom:4u;background:#0d0a1c;border-color:#f0c24b}
.dsui .hr-t.need .hr-fan i:nth-child(3){border-color:#4a4560}
.dsui .hr-fan.big{bottom:34u;transform:scale(2);transform-origin:50% 100%}
.dsui .ul-text.all{display:block}
.dsui .hr-plus{position:absolute;left:0;right:0;top:32u;font:800 22u/1 var(--f-num);color:#f2e6cb;text-align:center}
.dsui .hr-t.further .us{background:#100c20}
.dsui .hr-fo{position:absolute;left:4u;right:4u;top:40u;font:700 max(8px,10u)/1 var(--f-num);letter-spacing:.08em;color:#5e5878;text-align:center}
.dsui .hr-t.sel{transform:translateY(-4u);z-index:2;filter:drop-shadow(4u 4u 0 #0d0a1c)}
.dsui .hr-t.sel::after{content:"";position:absolute;left:34u;bottom:-12u;width:24u;height:6u;background:var(--lbG)}
.dsui .hr-big{position:absolute;left:0;right:0;bottom:40u;font:800 34u/1 var(--f-disp);color:#f2e6cb;text-align:center;text-shadow:3u 3u 0 #0d0a1c}
.dsui .hr-new{padding:2u 8u 3u;background:#e3b06a;color:#17132a;font:700 max(9px,11u)/1 var(--f-num);letter-spacing:.06em;text-transform:uppercase;flex:none !important}
`);

})(typeof globalThis !== 'undefined' ? globalThis : window);
