// The UI kit (src/ui/kit, global DSUI) mounted over the game: the main menu, duelist and map select, the Deck Box, Options, the pause screen and the results.
// The kit keeps its own state; this file fills it from the save and the run, and turns its 'act' events into the game's own actions.
import { courseHud, coursePlate, chorusHud, arenaHud, seatPointer, inSeat, dial } from './ride-presentation.js';
import { borrowRun, returnRun, inPractice } from './practice.js';
import { installPresentation } from './presentation.js';
import { collectionModel, collectionFooter } from './dsui-map.js';
import { rosterView } from './roster.js';
import { setSwitch, clearSwitches, restoreSwitches, snapshot } from '../core/switches.js';
import { claim } from '../core/meta.js';
import { BASICS } from '../data/roster.js';
import { summonProgress, summonLine } from '../core/summonUnlocks.js';
import { TOMES } from '../data/tomes.js';
import { UPGRADE_KEYS, recordsFromSave, loreFromSave, kitStateFromSave, applyKitToSave, priceTable, optFromSettings, applyOpt, handFromField, spellsFromField, dressSpellForKit, hudValues, handOps, spellOps, handKey, spellKey, offerScreenFor, offerCardsFromGame, chestKindOf, chestLineOf, castFromSave, itemCode } from './dsui-map.js';
import { ITEMS, BLESSINGS, liveItem } from '../data/items.js';
import { cardDef } from '../sim/field.js';
import { artOf, FINAL_CARDS } from '../view/offer.js';
import { ART_IDS } from '../data/itemArt.gen.js';
import { runClock, bossKit, rideKit, setKitBanner } from '../view/hud.js';
import { pauseRows } from '../view/parkObjText.js';
import { MONSTERS, FUSIONS, SPELLS, DUELISTS } from '../data/cards.js';
import { ENCOUNTERS } from '../data/encounters.js';
import { TOME_LIST, kitUnit } from '../data/tomes.js';
import { DECK_BOX } from '../data/meta.js';
import { rewardText } from '../view/menus.js';
import { summonMeta } from '../core/summonUnlocks.js';
import { OATHS, MAPS } from '../data/progress.js';
import { mapRecord, mapOpen, diffUnlocked, oathOpen, DIFF_ORDER, closestQuests, questProgress } from '../core/meta.js';
import { defaultFor } from './settings-schema.js';
import { deviceClass } from './device.js';
import { thumbInto, boardThumbInto, summonArt } from '../view/thumbs.js';
import { formOf } from '../data/cards.js';
import { rosterOf } from '../data/roster.js';
import { duelistOpen } from '../core/court.js';
import { COURT_STARTERS } from '../data/court.js';
import { GOD_NAMES, GOD_PRICE } from '../data/court.js';
import { suitOwned, boardOwned, suitEarned, suitPrice, buySuit, buyBoard, wear, worn, earnedBoards, wardrobeMeta, boardPrice } from '../core/wardrobe.js';
import { inApp } from '../core/appbridge.js';
import { DEV, exposeDev } from '../core/devgate.js';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const KIT_MAP = { ruins: 'open-desert' }, GAME_MAP = { 'open-desert': 'ruins' };       // the kit calls the first map by its name; every other id is the same
export const gameMapId = id => GAME_MAP[id] || id, kitMapId = id => KIT_MAP[id] || id;
const PADKEY = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', start: 'MENU', select: 'VIEW', up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT' };
const EL_OF = { fire: 'fire', lightning: 'lightning', ice: 'ice', earth: 'earth', wind: 'wind', water: 'water', light: 'light', dark: 'dark' };

export function mountKit(env) {
  const DSUI = window.DSUI; if (!DSUI) return null;
  installPresentation(DSUI);
  const save = env.save, meta = () => save.meta, host = document.getElementById('dsui'), body = document.body;
  // the game's own prices (chapter 18) are the kit's: features, upgrades, boards and the Court; rows the game does not sell are taken off the shelves
  { const P = priceTable(), keep = new Set(Object.keys(P.sys)); const U = DSUI.unlocks;
    for (const d of DSUI.data.duelists || []) (d.boards || []).forEach((b, k) => { b.coins = boardPrice(d, k); });
    for (let i = U.length - 1; i >= 0; i--) { const u = U[i]; if (/^god-/.test(u.id)) { u.cost = GOD_PRICE; continue; } if (/^beat-/.test(u.id)) continue; if (keep.has(u.id)) u.cost = P.sys[u.id]; else U.splice(i, 1); }
    DSUI.data.deck.forEach((u, i) => { if (P.deck[i]) u.costs = P.deck[i]; const D = DECK_BOX[UPGRADE_KEYS[i]]; if (!u.model) u.model = 'db-' + String(u.n).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); if (D) { u.n = D.name; u.t = D.text; } });       /* its model keeps the kit's name (db-coin-gain for Gold gain) */       /* names and words from the game's own Deck Box too (5 Dec: Opening Hand said Spell) */
    for (const u of U) if (u.need) u.need = u.need.filter(n => keep.has(n) || /^(beat|god)-/.test(n)); }
  // the Spells are the game's tomes (5 Dec): the kit's list and its units come from src/data/tomes.js, so a zone shows the stat it lifts and its total
  if (DSUI.SPELL) { for (const k of Object.keys(DSUI.SPELL)) delete DSUI.SPELL[k]; for (const t of TOME_LIST) DSUI.SPELL['cd-' + t.id] = kitUnit(t.id); }
  DSUI.data.spells = TOME_LIST.map(t => ({ id: 'cd-' + t.id, n: t.card, r: 'c', t: SPELLS[t.id].text, kind: 'Sleeve' }));
  // the items are the game's live items (the 5 Dec plan): the Collection and the chests list every item a run can deal, with the game's own name, rarity and text
  { const RL = { common: 'c', rare: 'r', epic: 'e', legendary: 'l' }; DSUI.data.items = Object.keys(ITEMS).filter(liveItem).map(id => ({ id: 'it-' + id, n: ITEMS[id].name, r: RL[ITEMS[id].rarity] || 'c', t: ITEMS[id].text })); }

  // ---- pictures: the game's own renders, taken once and kept
  const optDefault = id => (id === 'touchSize' ? (deviceClass() === 'phone' ? 'large' : 'medium') : defaultFor(id, deviceClass()));       // a phone's short screen gets the large touch buttons unless the player chose
  const cache = new Map(); let ui = null;
  const art = id => {
    id = String(id || ''); if (cache.has(id)) return cache.get(id) || BLANK;
    let url = null;
    if (id.startsWith('board:')) {       // a board: the boards engine's own board, drawn once (src/view/thumbs.js boardThumbInto)
      const probe = { hidden: true, set src(u) { cache.set(id, u); if (ui) for (const im of ui.el.querySelectorAll('img[data-art="' + id + '"]')) im.src = u; } };
      try { boardThumbInto(probe, id.slice(6)); } catch (e) { /* no such board */ }
      if (cache.has(id)) return cache.get(id);
      return BLANK;       // drawn when the engine has loaded: the probe fills every <img> that asks for it
    }
    if (!url && !/^mouth/.test(id)) {       // every other look is a baked model: drawn once from its file (d2-, sx-, cg- and the rest)
      const probe = { hidden: true, set src(u) { cache.set(id, u); if (ui) for (const im of ui.el.querySelectorAll('img[data-art="' + id + '"]')) im.src = u; } };
      try { thumbInto(probe, id); } catch (e) { /* no such model */ }
      if (cache.has(id)) return cache.get(id);
    }
    cache.set(id, url); return url || BLANK;
  };
  const clock = () => { const A = env.audio(), mc = env.musicClock(); if (!mc || !A.ctx) return null; return { bpm: mc.bpm, beats: (mc.bar || 0) * 4 + (A.ctx.currentTime - mc.startTime) * mc.bpm / 60 }; };

  // the world behind the front screens: each names its view (start, menu, duelist, vista) and the duelist it shows; the game's camera and rider follow (src/main.js menuCamera)
  const VIEW = { start: 'start', title: 'menu', duelist: 'duelist', board: 'duelist', outfit: 'duelist', map: 'vista', practice78: 'vista', arena78: 'vista', loadout: 'vista' }, SCREEN_FRONT = new Set(['start', 'title', 'duelist', 'board', 'outfit', 'map', 'practice78']);
  // focus: where the focused row or tile sits on the stage (0..1 each way), for the rider's head (src/view/frontCam.js). A front screen change names its view as it starts (navstart),
  // so the camera moves while the words are dealt out and in
  let focusAt = null;
  const roster = rosterView(env, () => pushView());
  const pushView = to => { if (!ui || !env.view || ui.role !== 'primary') return; const cur = to || ui.cur; if (!cur) return; const S = ui.state, d = DSUI.data.duelists.find(x => x.id === (cur === 'duelist' ? S.dSelId || S.duelist : S.duelist));
    const locked = cur === 'duelist' && !!d && !duelistOpen(meta(), d.id);
    // Unknown duelists have a sealed card. Do not put one behind that
    // card on either 3D stage, even while the locked silhouette is exiting.
    const sealed = locked && d.group === 'secret';
    const live = cur === 'duelist' && !!d && !sealed && !S.dDark && roster.show(ui, d.id, locked);
    if (!live) roster.hide();
    env.view({ name: VIEW[cur] || 'menu', duelist: sealed ? S.duelist : d ? d.id : null, roster: live || sealed,
      hide: cur === 'start' || cur === 'title' || (cur === 'duelist' && !!d && (locked || !!S.dDark)), focus: to ? null : focusAt }); };
  ui = DSUI.mount(host, { shadow: true, game: true, art, bigArt: true, clock, state: {}, hero: (slot, spec, u) => { pushView();
    /* a screen with its own sky (Run results and the like) has no world behind it, so its one model is drawn as a picture in its slot, as the kit's gallery does */
    if (slot && spec && typeof spec === 'object' && !u.el.classList.contains('over')) slot.innerHTML = u.img(spec.board ? 'board:' + spec.board : spec.model, 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain'); } });
  if (inApp()) ui.setPad('touch');       // in the app the touch layer is up from the first frame (the app names a pad kind at boot even with no controller); a real pad press puts it away, the next touch brings it back
  DSUI.setSave(ui, 'new');
  if (DEV) exposeDev('__dsKit', ui);       /* a test hook on dev pages only (tools/menu-sweep.cjs shows each screen through it) */
  const S = ui.state; S.gameItems = true;       // the game's item list makes the item toasts (kit DSUI.took leaves items to it)

  // ---- what the player may pick comes from the save
  const own = DSUI.own, DIFFS = DIFF_ORDER;
  own.duelist = (s, d) => duelistOpen(meta(), d.id);
  own.map = (s, i) => { const m = DSUI.data.maps[i]; return !!m && mapOpen(meta(), gameMapId(m.id)); };
  own.chal = (s, i) => { const m = DSUI.data.maps[i]; return !!m && (mapRecord(meta(), gameMapId(m.id), 'hard', 'run').cleared || []).length > 0; };       // Challenges open once the land and its boss are beaten on Hard: a won full run on Hard (it ends at the sky arena boss and the Last Hand)
  own.diff = (s, i) => diffUnlocked(meta(), gameMapId(s.map), DIFFS[i] || 'easy');
  const known = own.known; own.known = (s, d) => duelistOpen(meta(), d.id) || known(s, d);
  own.suit = (s, d, i) => suitOwned(meta(), d, i); own.board = (s, d, k) => boardOwned(meta(), d, k); own.suitEarned = (s, d, i) => suitEarned(meta(), d, i); own.suitPrice = (s, d, i) => suitPrice(d, i);       // the Wardrobe: what the save owns (src/core/wardrobe.js)
  // Collection: what the save has found. Summons by their name, items and Spells by their id, Fusions once made. No record is kept of which foes you have met, so the Foes tab lists every one.
  { const was = own.summon; own.summon = (s, sm) => was(s, sm) || ((S.summoned || {})[sm.n] | 0) > 0; }
  own.item = (s, i) => (meta().itemsFound || []).includes(DSUI.data.items[i].id.replace(/^it-/, ''));
  own.spell = (s, i) => (meta().unlockedCards || []).includes(DSUI.data.spells[i].id.replace(/^cd-/, ''));
  own.foe = () => true;
  own.made = (s, f) => { const m = summonMeta(meta()), seen = new Set((m.fusionsSeen || []).concat(Object.keys(m.sumBest || {}).filter(id => m.sumBest[id] > 0))); return [...seen].some(id => FUSIONS[id] && FUSIONS[id].name === f.n); };
  // Deck Box, Tasks shelf: the feats closest to done, from the save. A feat pays out the moment it is done (src/core/meta.js evaluateQuests).
  // An outfit prize is named and drawn from the duelist's own suits (the game's words say only "Unlocks an outfit")
  const suitOfOutfit = id => { for (const d of DSUI.data.duelists || []) { const s = (d.suits || []).find(x => x.id === 'd2-' + id); if (s) return s; } return null; };
  DSUI.tasksNow = () => closestQuests(meta(), 12).map(({ q }) => { const o = q.reward && q.reward.outfit, s = o ? suitOfOutfit(o) : null;
    return { n: q.name, t: q.text, reward: (q.reward && q.reward.item ? 'Unlocks an item' : rewardText(q.reward)) + (s ? ': ' + s.n : ''),       /* a locked item is never named before it is earned (UNLOCK-19) */ pic: s ? s.id : null, p: questProgress(meta(), q) / q.goal }; });
  const dOf = id => DSUI.data.duelists.find(x => x.id === id);
  const wardrobeState = () => { const m = meta(), suit = {}, board = {}, bought = {}; for (const d of DSUI.data.duelists) { const w = worn(m, d.id); suit[d.id] = w.suit; board[d.id] = w.board; for (let k = 1; k < d.boards.length; k++) if (boardOwned(m, d, k)) bought['board:' + d.id + ':' + k] = true; }
    return { suit, board, bought, earned: earnedBoards(m, DSUI.data.duelists) }; };

  function fromSave() {
    const k = kitStateFromSave(save); Object.assign(S, { gold: k.gold, unl: Object.assign({}, k.unl, { bestiary: true, quests: true, wardrobe: true, records: true }), ranks: k.ranks, earned: [], bought: {}, fresh: S.fresh || {}, runGold: 0 });       // Bestiary, Quests, Wardrobe and Records are free from the start (BUILD-SPEC item 9) Object.assign(S, DSUI.charges(S));
    S.opt = optFromSettings(save.settings, optDefault); S.optDef = optFromSettings({}, optDefault); ui.reduce(S.opt.reduce === 1);       // a saved Reduce motion calms the kit from the start (not only once the row is flipped); optDef: what Options' Reset tab goes back to, this device's own defaults
    const L = env.last && env.last(), d = L ? { duelist: L.duelist, map: L.map, difficulty: L.diff } : env.sel(); S.duelist = S.dSelId = duelistOpen(meta(), d.duelist) ? d.duelist : COURT_STARTERS[0]; S.map = kitMapId(d.map); S.diff = Math.max(0, DIFFS.indexOf(d.difficulty)); if (!own.diff(S, S.diff)) S.diff = 0;
    S.oaths = []; Object.assign(S, wardrobeState()); S.cast = castFromSave(meta());       // duelist select: each of the cast as the save knows it
    Object.assign(S, loreFromSave(meta(), id => { const m = MONSTERS[id] || FUSIONS[id], r = rosterOf(id); return [m && m.name, r && r.name]; }));       // Bestiary lore: line 1 on meeting, 2 after ten summons, 3 at level 10
  }
  fromSave();
  let synced = '';
  const sync = () => {       // what the kit bought or set goes into the save
    const key = () => JSON.stringify([save.starChips, meta().systems, meta().deck, wardrobeMeta(meta()), meta().duelists]), was = key();
    let changed = applyKitToSave(save, S);
    for (const id of Object.keys(S.bought || {})) { const m = /^board:([a-z0-9]+):(\d+)$/.exec(id), d = m && dOf(m[1]); if (d && buyBoard(meta(), d, +m[2])) changed = true; }       // an earned board bought on the Deck Box's shelf
    if (changed && key() !== was) { env.persist(); }
    synced = was;
  };

  // ---- the run's own numbers, for the pause screen and results
  const dressMon = m => { const D = MONSTERS[m.id] || FUSIONS[m.id] || {}, f = formOf(m.id, m.level), art = summonArt(m.id, m.level);
    return { name: D.name || m.id, art, fus: !!D.from, el: EL_OF[(D.elements || [])[0]] || 'dark' }; };
  const dressSpell = dressSpellForKit;
  const itemArt = id => (ITEMS[id] && ITEMS[id].v2 ? 'it-' + id : null);
  const finalArt = c => (ART_IDS.has('cd-final-' + c.id) ? 'cd-final-' + c.id : null);       // the Final Altar's pictures (models thread); until both land the old screen keeps it
  const kitOfferScreen = o => offerScreenFor(o, id => !!itemArt(id), c => (c.kind === 'final' ? !!finalArt(c) : !!artOf(c, c.kind === 'monster' || c.kind === 'fusion' ? cardDef(c.id) : null)));       // which kit screen shows the game's offer (null: the old screen keeps it); offer() and wants() must agree
  function fromRun(g) {
    S.hand = handFromField(g.field.monsters, dressMon); S.spells = spellsFromField(g.field.spells, x => dressSpell(x, g));
    const items = {}; for (const id of g.items || []) if (itemArt(id)) items[itemArt(id)] = 1; S.items = Object.keys(items);       /* every item carried: Pause lists them all (no ride row since 10 Dec) */
    S.act = g.stage | 0;
    S.fifth = inSeat(g);
    S.sealCode = g.sealCode || '';       /* the map's code: off the stage banner, on Pause */
    Object.assign(S, { kills: g.kills | 0, level: g.level | 0, runGold: g.coins | 0, stakes: Math.round(g.stakes || 0) / 100 });
    const t = Math.floor(g.sc || g.t || 0); S.clock = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    const m = MAPS.find(x => x.id === (g.opts && g.opts.map)); if (m) S.map = kitMapId(m.id);
    S.parks = pauseRows(g);       // the park objectives met this run (src/sim/parkobj.js): the pause lists each park's zones
  }


  // ---- the run HUD: the kit's life, XP, clock, zones, Spells and items over the world, driven from the sim each frame (only what changed)
  const hudBody = document.body;
  const setHud = v => { hudBody.classList.toggle('kit-hud', v); host.inert = false; if (!v) hudOn = false; else hudOn = true; };       // the HUD holds the kit's touch layer, so the mount is never inert: its pieces take no pointer but the layer's own (index.html, body.kit-hud #dsui)
  let hudOn = false;
  const parts = DSUI.screens.hud.parts, noop = () => {};
  /* block-cut (the owner's approved look, 10 Dec): stepped plates with a flat face and a darker side. Life top left (its number, ten burn blocks, the level and its bar), the clock
     top centre (the sun, the time left, the stage's bar to the boss), coins top right; Flow the biggest plate at the bottom with the combo over it; the place name only on entry.
     The kill count and Stakes live in Pause */
  const runEdge = (St, u) => `${seatPointer}${coursePlate}<div class="lowv" data-on="low:on"></div>
   <div class="abs hb hlife" data-on="low:low" style="left:3q;top:3q"><div class="hl-a"><span class="hlab">LIFE</span><span class="hnum" data-t="lp">${St.lp}</span></div>
     <div class="hl-b"><span class="hlab dim">LEVEL <span data-t="level">${St.level}</span></span><div class="hseg"><b data-w="lpPct" style="width:${St.lpPct}%"></b></div><div class="hxp"><b data-w="xpPct" style="width:${St.xpPct}%"></b></div></div></div>
   <div class="abs harea" data-on="areaOn:on" style="left:3q;top:21q" data-t="area">${St.area || ''}</div>
   <div class="abs hb hclock plate" data-pause style="left:50%;top:2.4q;transform:translateX(-50%)"><div class="hc-r"><i class="hsun"></i><span class="hlab" data-t="clockL">${St.clockL || ''}</span><span class="hnum" data-t="clockN">${St.clockN || St.clock || ''}</span><span class="pz">II</span></div><div class="hstg"><b data-w="stagePct" style="width:${St.stagePct || 0}%"></b><i></i></div></div>
   <div class="abs hb hcoin kcoins" style="right:3q;top:3q"><i class="hcn"></i><span class="hnum" data-t="runGold">${St.runGold}</span></div>
   <div class="abs hb kboss" data-on="bossOn:on" style="left:50%;top:15.6q;width:64q;transform:translateX(-50%);text-align:center"><div class="hlab burn" data-t="bossCap">${St.bossCap || ''}</div><div class="kbn" data-on="bossCard:slam" data-t="bossName">${St.bossName || ''}</div><div class="hseg hboss"><b data-w="bossPct" style="width:${St.bossPct || 0}%"></b></div></div>
   <div class="abs kride" data-on="rideOff:off" style="left:50%;bottom:2.4q;transform:translateX(-50%)">
     <div class="hup"><div class="grind kbal" data-on="balOn:on"><div style="position:relative"><div class="trk"></div><div class="ndl" data-w="balPct" style="left:0;width:50%"></div></div></div>
       <div class="hcombo"><span data-t="rideTricks"></span> <b data-t="rideScore"></b> <em data-t="rideBank"></em></div></div>
     ${dial}</div>
   <div class="abs" data-part="hand" style="left:0;bottom:0;width:76q;height:24q"></div>
   <div class="abs hsl" style="right:3q;bottom:2.4q;display:flex;flex-direction:column;align-items:flex-end;gap:1q"><div style="display:flex;gap:.8q" data-part="spells"></div></div>`;       /* no item row (owner's tap 10 Dec 4:01 PM ET): each item shows once as a toast when picked up (run.show), the list lives in Pause */
  // the same id the pause screen and the offers return to: in a run it is the game's HUD, with no keys of its own (the sim reads the controls)
  DSUI.define('hud', { name: 'In-run HUD', group: 'The run', kind: 'world', over: true, look: 'b', parts, edge: (St, u) => runEdge(St, u) + (DSUI.touchHTML ? DSUI.touchHTML(St, u) : ''), stage: () => '', keys: {}, back: noop, enter(u) { if (DSUI.touchBind) DSUI.touchBind(u); } });       // with the kit's touch layer (shown only while the thumbs are the input in hand)
  window.addEventListener('touchstart', () => { if (ui.pad !== 'touch') ui.setPad('touch'); }, { passive: true, capture: true });       // a touch anywhere brings the touch marks and the touch layer back, also after a controller was in hand
  let prevHand = null, prevSpells = null, lastHand = '', lastSpells = '', lastG = null, resync = 0, itemsG = null, itemsSeen = new Set();
  const hudState = g => {
    const hand = handFromField(g.field.monsters, dressMon), spells = spellsFromField(g.field.spells, x => dressSpell(x, g));
    return { hand, spells, hk: handKey(hand), sk: spellKey(spells) };
  };
  const setZones = g => {       // the zones the save owns, from the field (the kit counts them by what was bought)
    const U = S.unl || (S.unl = {}); ['mz2', 'mz3', 'mz4'].forEach((k, i) => { U[k] = g.field.monsters.length > i + 1; }); ['sz2', 'sz3', 'sz4'].forEach((k, i) => { U[k] = g.field.spells.length > i + 1; });
  };
  let areaWas = '', areaT = 0, placeNm = '', placeT = -1e9, wasPlace = false;       // the place name shows for five seconds when it changes (a run's start, the next stage), then the plate is gone
  const PLACE_MS = () => Math.max(3200, Math.min(6000, 8 * ui.beatMs()));       /* UI-11: a Place's name holds for two bars of the band, then slides out */
  let wasSeat = false, bearing = null, meter = -1, colour78 = -1, feathers = -1, tier = 0, flowAt = -10;
  const values = g => { const now = performance.now(), hold = PLACE_MS(), placeOn = !!placeNm && now - placeT < hold, placeText = !!placeNm && now - placeT < hold + 900, area = placeText ? placeNm : (g.stageSpec && g.stageSpec.name) || '' /* the name stays on the plate while it slides out */, clock = runClock(g), m = /^(STAGE \d+|DUEL ON)\s*(.*)$/.exec(clock), sp = g.stageSpec;
    if (area !== areaWas) { const back = wasPlace && !placeText; areaWas = area; wasPlace = placeText; areaT = placeText ? placeT : back ? -1e9 : now; }       /* back to the stage's name after a Place: it does not show again */
    const stagePct = g.duelOn ? 100 : sp && sp.clock > 0 ? Math.round(Math.min(100, Math.max(0, (g.sc || 0) / sp.clock * 100)) * 10) / 10 : 0;       /* the stage's clock run down so far: the bar ends at the boss */
    const energy = Math.max(0,Math.min(100,Math.round((g.rflow && g.rflow.meter || 0)*1000)/10));
    if (meter !== energy) {
      ui.el.style.setProperty('--meter78',String(100-energy));
      ui.el.classList.toggle('is-charged',energy >= 100);
      ui.el.classList.toggle('is-draining',meter>=100 && energy===0);
      meter = energy;
    }
    const crest=chorusHud(g);
    if (crest.wings!==feathers) {
      feathers=crest.wings;
      ui.el.classList.toggle('has-wing',feathers>0);
      for (let i=1;i<=6;i++) ui.el.classList.toggle('wing'+i,i<feathers);
    }
    const step=g.rflow && g.rflow.step || 1;
    if(step!==tier) { flowAt=tier && step>tier ? g.t : -10; tier=step; }
    if(!crest.chorus78 && g.t>=flowAt && g.t-flowAt<1.2) crest.chorus78='Flow';
    const seat = arenaHud(g);
    if (wasSeat !== !!seat) {
      wasSeat = !!seat;
      body.classList.toggle('at-seat',wasSeat);
      ui.el.classList.toggle('at-seat',wasSeat);
      bearing = null;
    }
    const route = courseHud(g);
    const entering=!!(g.sky && g.sky.state==='mouth');
    body.classList.toggle('last-mouth',entering);
    ui.el.classList.toggle('last-mouth',entering);
    if (route.lineOn && route.lineStyle !== colour78) {
      colour78 = route.lineStyle;
      ui.el.style.setProperty('--route78',['#7cfde0','#ffd389','#ffabca'][colour78]);
    }
    ui.el.classList.toggle('clear78',!!route.lineDone);
    const angle = seat ? seat.angle : route.lineAngle;
    if (angle != null && bearing !== angle) {
      bearing = angle;
      ui.el.style.setProperty('--bearing',bearing + 'deg');
    }
    ui.el.classList.toggle('danger78',!!(seat && seat.danger78));
    ui.el.classList.toggle('open-seal',!!(seat && seat.shieldDown));
    return Object.assign(hudValues(g, { clock, area }), { clockL: m ? m[1] : '', clockN: m ? m[2] : clock, stagePct, areaOn: placeText ? placeOn : !!area && now - areaT < 5000 }, bossKit(g), rideKit(g), seat, route, crest); };
  // the pieces the kit's own HUD has no style for (the boss bar's slam, the ride meter's Flow pips, a game banner's long line), in the kit's tokens and q units
  { const css = document.createElement('style'), q = n => `calc(var(--q)*${n})`;
    css.textContent = `.kboss{opacity:0;transition:opacity .3s}.kboss.on{opacity:1}.kbn.slam{animation:dsui-slam .42s cubic-bezier(.2,1.5,.3,1) both;color:var(--ember)}
      .kride{background:radial-gradient(ellipse at 50% 55%,rgba(9,6,15,.7),rgba(9,6,15,.35) 60%,transparent 80%)}.kride .kbal{position:relative;left:auto;top:auto;width:${q(22)};margin:0 auto ${q(1.4)};height:0;overflow:visible}.kride .kbal.on{height:auto}
      .fpip{display:block;width:${q(2.2)};height:${q(1.2)};transform:skewX(-20deg);background:rgba(9,6,15,.85);box-shadow:inset 0 0 0 ${q(.15)} var(--line);transition:background .2s}.fpip.on{background:var(--cyan);box-shadow:0 0 ${q(1)} var(--cyan)}
      .pz{display:none}.dsui.pad-touch .pz{display:inline-block;margin-left:${q(1.6)};font-size:${q(3)};padding:${q(.5)} ${q(1.4)};vertical-align:${q(.4)};box-shadow:inset 0 0 0 ${q(.25)} var(--gold-d);border-radius:${q(1)};color:var(--gold)}.dsui.pad-touch [data-pause]{pointer-events:auto}
      .banner.game .bt{font-size:${q(3)};max-width:${q(120)};margin:0 auto;line-height:1.15}.banner.game .orn{width:${q(30)}}`;
    { const root = ui.el.getRootNode(); let done = false;       /* after the kit's own sheet: the kit's CSS is an adopted sheet, which comes after every <style> in the cascade, so a rule here with the same weight lost (the grind balance meter sat 75q down, off the screen, since 7580ee3) */
      try { if (root && root.adoptedStyleSheets && root.adoptedStyleSheets.length) { const sh = new CSSStyleSheet(); sh.replaceSync(css.textContent); root.adoptedStyleSheets = [...root.adoptedStyleSheets, sh]; done = true; } } catch (e) {}
      if (!done) (root || document.head).appendChild(css); } }
  let kb = null, kbKind = '', held = null;
  const kitBanner = (t, upd) => {       // the game's banners on the kit's own banner: one at a time, the game's queue keeps the timing
    if (t == null) { held = null; if (kb) kb.classList.remove('on'); kb = null; kbKind = ''; return; }
    if (/^(FLOW x|The last Mouth opens|The Fifth Seat\.|A seal breaks\.|Signature line)/.test(t)) return;
    if (inSeat(lastG) && / seals again\.|^The great boss falls/.test(t)) return;
    if (lastG && (lastG.items || []).some(id => ITEMS[id] && String(t).startsWith(ITEMS[id].name + ': '))) return;       /* an item's own banner (sim addItem): the item's toast says it once */
    if (!hudOn || ui.cur !== 'hud') return;
    if (ui._mom && ui._mom.kind === 'boss' && ui._mom.name && String(t).includes(ui._mom.name)) { ui._mom.line(t); return; }       /* a boss arriving: its banner is the line under its name */
    if (ui._mom) { held = [t, upd]; if (kb) kb.classList.remove('on'); kb = null; kbKind = ''; return; }       /* a big moment has the screen: the banner waits and shows when it ends, if the game still holds it */
    const kind = String(t).replace(/[0-9]+/g, '#');       // the same banner again, or the same words with new numbers: the line changes, the banner does not start over
    if ((upd || kind === kbKind) && kb && kb.classList.contains('on')) { const n = kb.querySelector('.bt'); if (n && n.textContent !== t) n.textContent = t; return; }
    kbKind = kind;
    quiet = true; try { kb = ui.banner({ title: t, tone: /boss|hunt|horde|wake|rises|gate|time is up/i.test(t) ? 'ember' : /flow/i.test(t) ? 'cyan' : 'gold', hold: 60000 }); } finally { quiet = false; } kb.classList.add('game');       // the game's banners kept their own sounds: the kit's banner sting is for the kit's moments
  };
  setKitBanner(kitBanner);
  let cardT = 0, quiet = false, bossUp = false, wakeLp = null, wakeFx = null, meetM = null, meetLater = [];
  const run = {
    show(g) {
      if (!g || !g.field) return; const fresh = lastG !== g; lastG = g; if (fresh) { areaWas = ''; placeNm = ''; placeT = -1e9; wasPlace = false; wakeLp = wakeFx = null; } setZones(g); fromRun(g);
      const h = hudState(g); if (fresh || ui.cur !== 'hud') { prevHand = h.hand; prevSpells = h.spells; lastHand = h.hk; lastSpells = h.sk; }
      Object.assign(S, values(g), { act: g.stage | 0 }); S.items = (S.items || []).slice(); if (fresh) S._fresh = true;
      setHud(true); if (ui.cur !== 'hud') ui.show('hud', { instant: true, push: false }); else ui.stay();       /* a menu page still on its way in is dropped: the run has the HUD */
    },
    frame(g) {
      if (!hudOn || ui.cur !== 'hud' || !g.field) return;
      const v = values(g); ui.set(v); if (DSUI.hudWake) { if (wakeLp != null && v.lp < wakeLp) DSUI.hudWake(ui, '.hlife'); if (wakeFx != null && v.flowX !== wakeFx) DSUI.hudWake(ui, '.hflow'); } wakeLp = v.lp; wakeFx = v.flowX;       /* the see-through HUD: a hit wakes the life plate, a Flow change the Flow plate */
      if (!!v.bossOn !== bossUp) { bossUp = !!v.bossOn; ui.el.classList.toggle('boss-up', bossUp); }       /* the boss's plate under the clock: the game's banners drop below it */
      const h = hudState(g);
      if (h.hk !== lastHand) {
        const ops = handOps(prevHand, h.hand); S.hand = prevHand.map(m => (m ? Object.assign({}, m) : null)); let anim = false;
        for (const o of ops) {
          if (o.op === 'summon') { DSUI.life.summon(ui, Object.assign({}, o.entry), o.i); anim = true; }
          else if (o.op === 'level') { for (let k = 0; k < o.n; k++) { const before = S.hand[o.i] && S.hand[o.i].lv; DSUI.life.level(ui, o.i, { r: o.entry.r, quiet: k < o.n - 1 }); if (S.hand[o.i] && S.hand[o.i].lv === before) break; }
            if (S.hand[o.i]) { S.hand[o.i].id = o.entry.id; const z = ui.el.querySelector('[data-part="hand"] [data-zone="' + o.i + '"] img'); if (z && o.entry.id) { z.dataset.art = o.entry.id; z.src = ui.art(o.entry.id); } } anim = true; }
          else if (o.op === 'fuse') { DSUI.life.fuse(ui, o.a, o.b, { n: o.entry.n, id: o.entry.id, el: o.entry.el }); anim = true; }
        }
        prevHand = h.hand; lastHand = h.hk;
        if (!anim) { S.hand = h.hand; ui.refresh('hand'); }
        else { clearTimeout(resync); resync = setTimeout(() => { if (ui.cur === 'hud' && handKey(handFromField(g.field.monsters, dressMon)) === lastHand) { S.hand = prevHand.map(m => (m ? Object.assign({}, m) : null)); ui.refresh('hand'); } }, 2400); }
      }
      if (h.sk !== lastSpells) {
        const ops = spellOps(prevSpells, h.spells); let anim = false; if (!S.spells) S.spells = [null, null, null, null];
        S.spells = prevSpells.map(m => (m ? Object.assign({}, m) : null));
        for (const o of ops) if (o.op === 'spell') { DSUI.life.spell(ui, o.id, o.fresh ? { step: o.tot, quiet: false } : { step: o.step }); anim = true; }
        prevSpells = h.spells; lastSpells = h.sk; S.spells = h.spells.map(m => (m ? Object.assign({}, m) : null)); if (!anim) ui.refresh('spells');
      }
      { const fresh = itemsG !== g; if (fresh) { itemsG = g; itemsSeen = new Set(g.items || []); }       /* an item picked up: one toast in the toast lane, whatever gave it (a chest, a stone, the Broker, a park); its banner is not shown (kitBanner) */
        for (const id of g.items || []) if (!itemsSeen.has(id)) { itemsSeen.add(id); const D = ITEMS[id]; if (!D) continue; const r = itemCode(D.rarity); ui.toast({ r, art: itemArt(id) || '', cap: DSUI.RN[r] + ' item · yours', title: D.name, text: D.text, burst: 14, color: DSUI.RCOL[r] }); } }
      const it = []; for (const id of g.items || []) { const a = itemArt(id); if (a && !it.includes(a)) it.push(a); }
      if (it.join() !== (S.items || []).join()) { S.items = it; ui.refresh('items'); }
    },
    // an offer the kit shows: a level-up, a shrine, a free item pick, an item chest. Returns false when the old screen keeps it
    offer(g) {
      const o = g.offer, scr = kitOfferScreen(o); if (!scr) return false;
      fromRun(g); S.level = g.level | 0; setHud(false);
      const rds = (o.freeRedraws || 0) + g.field.redraws, ban = g.field.banishes | 0, card = o.type === 'level' || o.type === 'chest';
      const U = S.unl || (S.unl = {}); U.redraw = card && !(g.field.noRedraw && !o.freeRedraws); U.exile = card && ban > 0; U.pass = o.type === 'level' && !g.field.noPass; S.redraws = rds; S.exiles = ban; banish = false;
      if (scr === 'chest') { S.chest = { kind: chestKindOf(o.chest), line: chestLineOf(o.chest), item: 'it-' + o.cards[0].id, leave: !!o.leave }; S.chestRedraws = 0; S.offer = null; }
      else { const look = c => { if (c.kind === 'final') { const F = FINAL_CARDS[c.id] || {}; return { name: F.name, text: F.text, art: finalArt(c) || '', zone: -1 }; }
          const D = c.kind === 'blessing' ? BLESSINGS[c.id] : c.kind === 'item' ? ITEMS[c.id] : c.kind === 'monster' || c.kind === 'fusion' ? cardDef(c.id) : SPELLS[c.id] || cardDef(c.id) || {};
          const zi = c.kind === 'monster' || c.kind === 'fusion' ? g.field.monsters.findIndex(m => m && m.id === c.id) : g.field.spells.findIndex(m => m && m.id === c.id);
          const out = c.swapFor ? (c.kind === 'monster' ? cardDef(c.swapFor) : SPELLS[c.swapFor]) : null;       /* a swap card names the card that leaves its zone */
          return { name: D && D.name, text: (c.kind === 'spell' && c.text) || (D && D.text), art: artOf(c, c.kind === 'monster' || c.kind === 'fusion' ? D : null) || '', el: ((D && D.elements) || [])[0], zone: zi >= 0 ? zi : c.swap >= 0 ? c.swap : zi, swapName: out && out.name }; };
        const again = ui.cur === scr && scr === 'broker';       /* a Broker buy: the same stall again, its cards already face up, the focus kept */
        S.offer = { kind: scr === 'shrine' ? 'shrine' : scr === 'witness' ? 'item' : scr === 'broker' ? 'shop' : scr === 'altar' ? 'altar' : scr === 'fusepick' ? 'fuse' : scr === 'finalpick' ? 'final' : 'level', cards: offerCardsFromGame(o, look, el => EL_COLOUR[el]), keep: again }; S.chest = null;
        if (scr === 'broker') { S.offer.coins = g.coins | 0; S.offer.cards.forEach((k, i) => { const c = o.cards[i]; k.price = c.price | 0; k.sold = !!c.sold; k.cant = !c.sold && g.coins < c.price; }); }
        if (scr === 'fusepick') { const re = o.type === 'reactor'; S.offer.cap = re ? 'Fuse, or overcharge your field' : 'Both parents are level 10'; S.offer.title = re ? 'Fusion Reactor' : 'Fusion'; }
        if (scr === 'altar') { const up = (ENCOUNTERS.altar && ENCOUNTERS.altar.tributeBonus) || 2; S.offer.cards.forEach((k, i) => { const c = o.cards[i], tr = c.kind === 'tribute'; k.lad = []; k.r = ''; k.what = tr ? 'tribute' : 'exile';
          k.line = tr ? (c.zone === 'spell' ? 'Your Sleeve' : 'Your summon') + ' · L' + (c.level | 0) : 'Never yours'; k.t = tr ? 'Let it go to empty its ' + (c.zone === 'spell' ? 'Sleeve slot' : 'Summon slot') + '. The next ' + (c.zone === 'spell' ? 'Sleeve' : 'summon') + ' placed there starts ' + up + ' levels up.' : 'Gone from every offer for the rest of the run. Nothing on your field is lost.'; }); }
        if (scr === 'fusepick') S.offer.cards.forEach((k, i) => { const D = cardDef(o.cards[i].id) || {}; k.parents = (D.from || []).map(p => ({ n: (cardDef(p) || {}).name || p, art: artOf({ id: p, kind: 'monster', to: 10 }, cardDef(p)) || '' })); });       /* the reveal shows the two cards given up */
        if (scr === 'finalpick') S.offer.cards.forEach((k, i) => { k.what = 'final'; k.line = o.cards[i].id === 'close' ? 'The run ends' : 'Then Overtime'; });
        if (scr === 'witness') { const press = o.cards.some(c => c.press); S.offer.cap = press ? 'The Press' : o.source && o.source.park ? 'Park prize' : 'Witness Stones'; S.offer.title = press ? 'Copy one you hold' : 'Take one'; } }
      S.ofSeed = (S.ofSeed || 0) + 1; if (!S.offer || !S.offer.keep) S.ofSel = scr === 'altar' ? 0 : 1;
      setOn(true); ui.show(scr, { instant: !ui.cur || !!(S.offer && S.offer.keep), push: false }); return true;
    }
  };
  let banish = false; const EL_COLOUR = { fire: '#ff8a40', lightning: '#ffe060', ice: '#8fd8f0', poison: '#8ad048', wind: '#bfeee0', earth: '#c09050', light: '#fff0b0', dark: '#b080ff', water: '#5aa0ff' };
  // the kit's picks go back to the game's own offer codes, after the kit's take animation has played (the sim waits meanwhile)
  const later = (fn, ms) => setTimeout(() => { if (env.offerOpen && env.offerOpen()) fn(); }, ms);
  ui.on('act', e => {
    if (e.screen === 'levelup' || e.screen === 'shrine' || e.screen === 'witness' || e.screen === 'broker' || e.screen === 'altar' || e.screen === 'fusepick' || e.screen === 'finalpick') {
      if (e.name === 'taken') { const i = +e.arg, b = banish; banish = false; later(() => env.offerAct(b ? 'banish' : 'take', i), 560); }
      else if (e.name === 'pass') env.offerAct('pass'); else if (e.name === 'leave') env.offerAct('leave'); else if (e.name === 'redraw') env.offerAct('redraw');
    } else if (e.screen === 'chest' && e.name === 'taken') later(() => env.offerAct('take', 0), 560);       // after the card's take (the kit shows the run again at 540 ms)
  });
  // Redraw (Y) and Exile (X) ask the game; the kit's own versions only shuffled a sample
  for (const id of ['levelup', 'shrine', 'witness', 'broker', 'altar', 'fusepick', 'finalpick']) { const sc = DSUI.screens[id], keys = sc.keys = Object.assign({}, sc.keys);
    keys.Y = u => { if (id !== 'levelup' || !own.tool(S, 'redraw') || S.redraws < 1) return u.emit('sfx', { name: 'no' }); u.emit('act', { screen: id, name: 'redraw' }); };
    keys.X = u => { if (id !== 'levelup' || !own.tool(S, 'exile') || S.exiles < 1) return u.emit('sfx', { name: 'no' }); banish = !banish; u.toast({ color: '#ff8a4c', cap: 'Exile', title: banish ? 'Pick a card to send away' : 'Exile off' }); };
    if (id === 'finalpick') sc.back = u => u.emit('sfx', { name: 'no' });       // the Final Altar must be answered (the game's offer has leave: false)
    else if (id !== 'levelup') { const back = sc.back; sc.back = u => { u.emit('act', { screen: id, name: 'leave' }); back(u); }; } }       // (a shrine or a free item left for later: the game keeps it)
  { const sc = DSUI.screens.chest, back = sc.back; sc.back = u => { const w = u.el.querySelector('.rvw'); if (w && w.classList.contains('ph-1')) return back(u); u.emit('sfx', { name: 'no' }); }; }       // an item chest cannot be left

  // ---- showing and hiding
  let on = false;
  const setOn = v => { on = v; body.classList.toggle('kit-on', v); if (!v) { roster.hide(); body.classList.remove('kit-pick'); } if (v) { try { ui.el.focus({ preventScroll: true }); } catch (e) { /* no focus */ } } };
  // The one rule of the run: while the kit is not in front (on is false: the game is in play under its HUD) the kit draws its HUD and no other screen.
  // Every door of the bridge sets on before it shows a screen, so only a stray ask is refused here: a controller button read by the kit on the HUD, a menu page still on its way in when the run began.
  { const show0 = ui.show; ui.show = (id, o) => (!on && id !== 'hud' ? ui : show0(id, o)); }
  { const PICK = new Set(['levelup', 'shrine', 'witness', 'broker', 'altar', 'fusepick', 'finalpick', 'chest']), show1 = ui.show; ui.show = (id, o) => { const r = show1(id, o); body.classList.toggle('kit-pick', on && PICK.has(ui.cur)); return r; }; }       // a pick on the kit's cards: the page's own field chips (#zones) step away, they sat on the prompts (index.html)
  const showTitle = () => { returnRun(save); fromSave(); env.leaveLegacy(); setOn(true); ui.show('start', { instant: !ui.cur, push: false }); return true; };
  const startRun = () => { returnRun(save);       // the kit's Ride: begin the run the player picked
    const duelist = duelistOpen(meta(), S.duelist) ? S.duelist : COURT_STARTERS[0], map = gameMapId(S.map), difficulty = DIFFS[S.diff] || 'easy';
    const oaths = (S.oaths || []).map(i => (typeof i === 'number' ? OATHS[i] : OATHS.find(o => o.id === i))).filter(o => o && oathOpen(meta(), o.id)).map(o => o.id);
    const go = entry => { setOn(false); env.begin('run', { duelist, difficulty, oaths, map, entry: !!entry }); };
    // from land select the run is entered through the chosen land's window (kit DSUI.frontEnter); from anywhere else (Play again, the Loadout) it begins as before
    const mi = DSUI.data.maps.findIndex(m => m.id === S.map), md = DSUI.data.maps[mi];
    if (ui.cur === 'map' && md && DSUI.frontEnter && DSUI.frontEnter(ui, { i: mi, name: md.name, cap: 'Morning · ' + (['Easy', 'Medium', 'Hard'][S.diff || 0]) }, () => go(true))) return;
    go(false);
  };
  DSUI.practicing = () => inPractice(save);
  DSUI.practiceMenu = back => {
    S.testRider = S.duelist === 'senna' ? 'senna' : 'wend';
    S.testBack = back;
    ui.show('practice78');
  };
  DSUI.ridePractice = (n,id,keeper=0) => {
    if (!(n >= 1 && n <= 5) || !Number.isInteger(n)) return;
    // Full practice begins at the Morning drop on Hard. The real difficulty
    // determines the stage count. Later cards are earned in the run.
    const stage = n === 5 ? 1 : n;
    const rider = id === 'senna' ? id : 'wend';
    borrowRun(save,stage,rider,n===5);
    S.testStage = n; S.testRider = rider; S.testKeeper = n===4 && Number.isInteger(keeper) && keeper>=1 && keeper<=4 ? keeper : 0;
    setOn(false);
    env.begin('run', { duelist:rider, map:'ruins', oaths:[], difficulty:['easy','medium','hard','hard','hard'][n-1], practice78:stage, trial78:n===3 || n===5 ? 1 : S.testKeeper });
  };
  DSUI.leavePractice = page => {
    returnRun(save);
    env.toMenu();
    fromSave(); S.testBack = 'title'; setOn(true);
    ui.show(page, {push:false, instant:true});
  };
  DSUI.startRun = () => startRun();

  const doors = { bestiary: () => env.legacy('library'), pool: () => env.legacy('library', 'Loadout'), quests: () => env.legacy('quests') };
  // ---- Records: the kit's page, filled from the save (src/ui/dsui-map.js recordsFromSave)
  const records = () => recordsFromSave(save, DSUI.data.maps, gameMapId, i => own.map(S, i), GOD_NAMES);
  if (DSUI.ledger) DSUI.ledger('records', 'Records', 'Your bests, on one page', () => records().rows,
    () => ({ cap: 'All your rides', rows: records().side }));       // the kit draws it: the last plate on the grid, a box on the old page
  // ---- the Wardrobe: wearing is saved; an earned skin is bought here with gold, an earned board on the Deck Box's shelf
  { const L = DSUI.screens.looks, A = L.acts = Object.assign({}, L.acts), nope = (u, title) => { u.emit('sfx', { name: 'no' }); if (title) u.toast({ color: '#ff8a4c', cap: 'Wardrobe', title }); };
    A.suit = (u, i) => { i = +i; const d = dOf(S.duelist); if (!d) return;
      if (!suitOwned(meta(), d, i)) {
        if (i === d.suits.length - 1) return nope(u, 'Own every other skin and all ten boards first');
        if (!suitEarned(meta(), d, i)) return nope(u, 'Win ' + i + ' run' + (i > 1 ? 's' : '') + ' as ' + d.name + ' to earn it');
        const left = buySuit(meta(), d, i, save.starChips); if (left < 0) return nope(u, (suitPrice(d, i) - save.starChips) + ' Tribute short');
        save.starChips = left; S.gold = left; u.emit('sfx', { name: 'buy', arg: 'unl' }); u.toast({ color: '#e9c46a', cap: 'Bought', title: d.suits[i].n }); }
      wear(meta(), d, 'suit', i); Object.assign(S, wardrobeState()); env.persist(); u.refresh(); };
    A.board = (u, k) => { k = +k; const d = dOf(S.duelist); if (!d) return; if (!boardOwned(meta(), d, k)) return nope(u, boardEarnedText(d, k));
      wear(meta(), d, 'board', k); Object.assign(S, wardrobeState()); env.persist(); u.refresh(); };
    const boardEarnedText = (d, k) => (S.earned || []).some(e => e.d === d.id && e.k === k) ? 'Earned: buy it in the Deck Box' : 'Not earned yet'; }
  // the kit's touch layer (RIDE-20): its events go to the game's input (the look drag in pixels); the game feeds back the Boost charge, the Special and the Use prompt
  ui.on('touch', e => { if (!env.touch || !hudOn) return; env.touch(e.k === 'look' ? { k: 'look', dx: e.dx * (ui.q || 8), dy: e.dy * (ui.q || 8) } : e); });
  ui.el.addEventListener('pointerup', e => { if (hudOn && ui.cur === 'hud' && ui.pad === 'touch' && e.target.closest && e.target.closest('[data-pause]') && env.pause) env.pause(); });       // on a touch screen the clock plate is the pause button (it wears a small pause mark there)
  let fedBoost = -1, fedSpecial = null, fedUse = null;
  const touchFeed = f => { if (!hudOn || ui.cur !== 'hud') { fedBoost = -1; fedSpecial = fedUse = null; return; } const b = Math.round(Math.max(0, Math.min(1, +f.boost || 0)) * 20) / 20, p = {}; if (b !== fedBoost) p.boost = fedBoost = b; if (!!f.special !== fedSpecial) p.specialOn = fedSpecial = !!f.special; if (p.boost !== undefined || p.specialOn !== undefined) ui.set(p); if (!!f.use !== fedUse) { fedUse = !!f.use; DSUI.touchUse(ui, fedUse ? 'USE' : ''); } };
  ui.on('moment', e => { document.body.classList.toggle('bmOn', !!e.on); if (!e.on && held) { const h = held; held = null; kitBanner(h[0], h[1]); } });       /* a big moment (a Fusion forming, a boss arriving): the page's own labels, hints and minimap step back with the HUD */
  ui.on('sfx', e => { if (env.sfx && !quiet) env.sfx(e.name, e.arg, e.step); });
  const title = DSUI.screens.title, kitDoor = title.acts.door;
  title.acts.door = (u, id) => {
    if (doors[id] && own.has(S, id)) { sync(); setOn(false); doors[id](); return; }
    if (id === 'wardrobe' || id === 'records') fromSave();       // the pages read the save as it is now
    kitDoor(u, id);
  };
  DSUI.screens.pause.back = () => { setOn(false); env.resume(); };
  // ---- the Collection's Items and Sleeves (UNLOCK-18): the model, the footer, and the switches and Claim done on the save (src/core/switches.js), with one Undo
  DSUI.collModel = kind => collectionModel(meta(), kind);
  DSUI.collFoot = kind => collectionFooter(meta(), kind);
  const nameOf = id => (ITEMS[id] ? ITEMS[id].name : TOMES[id] ? TOMES[id].card : id);
  const WHY = { tool: 'Buy the Offer Pool Switch in the Deck Box.', toolMust: 'Buy Must Pick in the Deck Box to set a Must.', starter: 'A starter: always on. Can be your Must.', rarity: 'Epic and Legendary items can’t be a Must.', floor: 'One of these has to stay on.' };
  let undoSnap = null;
  DSUI.collAct = (name, id) => {
    const m = meta();
    if (name === 'undo') { if (undoSnap) { restoreSwitches(m, undoSnap); undoSnap = null; env.persist(); } return null; }
    if (name === 'claim') { sync(); const g = claim(m, Math.floor(save.starChips || 0), id); if (g === null) return { no: true }; save.starChips = g; env.persist(); return { gold: g, msg: { t: nameOf(id) + ' is yours.' } }; }
    if (name === 'clear') { const snap = clearSwitches(m, id); undoSnap = snap; env.persist(); return { msg: { t: 'Every switch is On again.', undo: true } }; }
    const snap = snapshot(m), r = setSwitch(m, id, name);
    if (!r.ok) return { no: true, msg: { t: r.why === 'tool' && name === 'must' ? WHY.toolMust : WHY[r.why] || WHY.tool } };
    undoSnap = snap; env.persist();
    return { msg: r.replaced ? { t: nameOf(r.replaced) + ' is no longer your Must.', undo: true } : { t: name === 'off' ? 'Never offered in your runs.' : name === 'must' ? (ITEMS[id] ? 'Your first ' + ITEMS[id].rarity[0].toUpperCase() + ITEMS[id].rarity.slice(1) + ' Chest gives it.' : 'Offered at your first level-up with room.') : 'Offered as normal in your runs.', undo: true } };
  };
  // a locked summon's feat on its Collection page (src/core/summonUnlocks.js), by the kit's name for it
  { const byName = new Map(BASICS.map(b => [b.name, b.id]));
    DSUI.summonInfo = n => { const id = byName.get(n); if (!id) return null; const [have, need] = summonProgress(meta(), id); return { p: need ? have / need : 0, task: summonLine(id), count: need > 1 ? have + ' / ' + need : '' }; }; }
  ui.on('act', e => {
    if (e.screen === 'deckbox') { sync(); return; }
    if (e.screen === 'duelist' && e.name === 'woke') { sync(); S.cast = castFromSave(meta()); return; }       // a duelist's use bought on duelist select (the kit sends woke once its gold and row are set)
    if (e.screen === 'options' && e.name === 'set') { if (applyOpt(save.settings, e.arg)) { env.applySettings(); env.persist(); } return; }
    if (e.screen === 'pause' && e.name === 'go') {
      if (e.arg === 'hud') { setOn(false); env.resume(); }
      else if (e.arg === 'results') env.endRun();
      return;
    }
    if (e.screen === 'results' && e.name === 'go' && e.arg === 'title') env.toMenu();
  });
  ui.on('nav', e => { if (e.from === 'deckbox' || e.from === 'options') sync(); });
  ui.on('navstart', e => pushView(e.to));
  ui.on('navstart', e => { if (e.to !== 'map' && e.to !== 'duelist') return; const d = DUELISTS[ui.state.dSelId || ui.state.duelist] || DUELISTS.kael; if (d.start) art(summonArt(d.start, 1)); });       /* (the field's own rule: src/sim/field.js makeField) */       /* the run's first summon card is drawn while the player picks a map, so the hand never starts on a blank card (review desk item 6) */
  ui.on('focus', n => { if (!SCREEN_FRONT.has(ui.cur)) return; const st = ui.dom.stage.getBoundingClientRect(), r = n.getBoundingClientRect(); if (!st.width) return; focusAt = [(r.left + r.width / 2 - st.left) / st.width, (r.top + r.height / 2 - st.top) / st.height]; if (ui.cur === 'duelist') pushView(); else if (env.view) env.view({ focus: focusAt }); });
  ui.on('nav', e => { pushView(); if (e.from === 'duelist' && e.to === 'board' && duelistOpen(meta(), S.duelist)) { save.last = Object.assign({}, save.last, { duelist: S.duelist }); env.persist(); } });       // the last duelist picked is the one the start screen shows next time
  // B on the pause screen resumes (the kit's own back); the title's back asks to leave, which a web page cannot do
  const api = {
    ui, get on() { return on; },
    showTitle,
    hudIn() { if (DSUI.hudIn) DSUI.hudIn(ui); },
    frontOpen() { if (ui._fe && DSUI.frontOpen) DSUI.frontOpen(ui); },
    frontHold(ms) { if (ui._fe && DSUI.frontHold) DSUI.frontHold(ui, ms); },       // the run behind the land's window is still being built: keep the night wall up a little longer       // the run is there behind the land's window (map built, opening placed): the window opens onto it       // the run is first seen (after its opening): the HUD plates slide in from their edges
    mode(m, g) {
      if (m !== 'play' && m !== 'offer') setHud(false);
      if (m === 'start') { if (!on) showTitle(); else if (!ui.cur) ui.show('start', { instant: true }); }
      else if (m === 'pause') { fromRun(g); setOn(true); ui.show('pause', { push: false, instant: true }); }
      else if (m === 'dead') { fromRun(g); setOn(true); }
      else if (m === 'play') { setOn(false); run.show(g); }
      else if (m === 'offer') { setOn(false); setHud(false); }
      else setHud(false);
    },
    frame(g) { if (on) setOn(false); if (!hudOn || ui.cur !== 'hud') run.show(g); run.frame(g); },       // called every frame of play: whatever came before, play has the HUD in front and no menu (checked here, not hoped for)
    bossCard(name, live) { if (inSeat(live || lastG)) return true;
      if (!hudOn) return false;
      const g = lastG, sp = g && (g.sp || []).find(x => x && x.alive && x.name === name), b = g ? bossKit(g) : {}, pic = sp ? sp.look || (sp.id ? 'b-ds-' + sp.id : '') : '';       /* the boss's own model, drawn once (a model with no picture draws nothing: no stand-in) */
      if (meetM && meetM.name === name) { meetM.end(); meetM = null; }       /* a duelist's duel starting right after their meeting: the meeting was the big moment, the name only slams on the boss bar */
      else if (name) DSUI.bigMoment(ui, { kind: 'boss', name, cap: b.bossName === name ? b.bossCap : 'Boss', art: pic });
      ui.set({ bossCard: false }); requestAnimationFrame(() => ui.set({ bossCard: true })); clearTimeout(cardT); cardT = setTimeout(() => ui.set({ bossCard: false }), 2500); return true; },       // the stage boss's name slams on the kit's boss bar
    place(name) { if (!hudOn || !name) return false; const nm = String(name); ui.atBeat(1, () => { placeNm = nm; placeT = performance.now(); }); return true; },       /* UI-11: entering a Place (sim placeEnter): its name slides in on the next beat on the area plate (left, under the life plate, never over the duelist) */
    meet(id) { if (!hudOn || !DSUI.meetMoment) return false;       /* a duelist met in a run (sim duelmeet): their figure and line over the ride, no buttons; the duel starting (duelon) ends it */
      const D0 = DUELISTS[id], d = dOf(id); if (!D0 || !D0.line) return false; const [nm, ti] = String(D0.name).split(',');
      meetLater = []; meetM = DSUI.meetMoment(ui, { id, name: nm.trim(), title: d && d.title ? d.title : (ti || '').trim(), line: D0.line }); return true; },
    meetEnd() { if (meetM) { meetM.end(); meetM = null; } const l = meetLater; meetLater = []; return l; },       /* the banners that waited for the duel (a Hard hint), for the game to show now */
    meeting(text) { if (!meetM || !meetM.live()) return false; if (!meetM.says(text)) meetLater.push(text); return true; },       /* the meeting's own line, which the game also banners, is on the plate; any other banner (a Hard hint) waits for the duel to start: the game's queue would let it lapse behind the meeting */
    fusion(id, name, from) { if (!hudOn || ui.cur !== 'hud') return false;       /* a Fusion forming in play: the big moment, its parents beside it */
      const D = cardDef(id) || {}, F = (from || D.from || []).slice(0, 2);
      DSUI.bigMoment(ui, { kind: 'fusion', name: name || D.name || 'Fusion', art: artOf({ id, kind: 'fusion', to: 1 }, D) || '', line: F.length === 2 ? F.map(p => (cardDef(p) || {}).name || p).join(' + ') : '', parents: F.map(p => ({ n: (cardDef(p) || {}).name || p, art: artOf({ id: p, kind: 'monster', to: 10 }, cardDef(p)) || '' })) }); return true; },
    wants: g => !!kitOfferScreen(g.offer),
    offer: g => run.offer(g),
    results(g, info) {       // the run is over: the kit's tally banks what the run picked up
      if (inPractice(save)) {
        S.kills = g.kills | 0; S.testTime = Math.floor(g.t / 60) + ':' + String(Math.floor(g.t % 60)).padStart(2,'0');
        S.testFinish = g.won ? 'Victory' : g.p && g.p.hp <= 0 ? 'Defeated' : 'Practice complete';
        setOn(true); ui.show('trialEnd', {push:false, instant:true}); return;
      }
      fromRun(g); S.won = !!g.bossKilled; S.gold = Math.max(0, save.starChips - info.chips); S.runGold = info.chips; S.kills = g.kills | 0;
      S.tally = [['Defeated', g.kills | 0], ['Best combo', Math.round((g.rflow && g.rflow.best) || 0)], ['Park goals', g.pobj ? g.pobj.cleared.length : 0], ['Chests', g.chestsOpenedTotal | 0], ['Fusions', g.fusions | 0]];       // the run's own numbers (the kit's results drew sample ones)
      S.near = (DSUI.tasksNow ? DSUI.tasksNow() : []).slice(0, 3).map(t => [t.n, t.t, Math.max(0, Math.min(1, t.p || 0))]);       // the save's closest quests
      setOn(true); ui.show('results', { push: false, instant: true });
    },
    press(name) { const k = PADKEY[name]; if (on && k) ui.press(k); return on; },
    // a system Back (Android's, or the app's DS_BACK) on a kit screen steps back one screen as B does (main.js systemBack): every kit screen but the start screen and the
    // main menu (nothing to step back to: there it arms leaving the game) and the pause screen (there it resumes). The page's own back search cannot see the kit's screens
    canBack() { return on && !!ui.cur && ui.cur !== 'start' && ui.cur !== 'title' && ui.cur !== 'pause'; },
    back() { if (on) ui.back(); return on; },
    touchFeed,
    touchRects() { if (!hudOn || ui.cur !== 'hud' || ui.pad !== 'touch') return []; return Array.from(ui.el.querySelectorAll('[data-tc] [data-tb]')).filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect()); },       // where the touch buttons are, for the page's own pieces to keep clear
    hudRects() { if (!hudOn || ui.cur !== 'hud') return []; return Array.from(ui.el.querySelectorAll('.edge .in > .abs, [data-tc] [data-tb], .pops .pop, .toasts .toast')).filter(e => { if (!e.offsetWidth) return false; const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05; }).map(e => e.getBoundingClientRect()); },       // the kit HUD's own panels, touch buttons, pops and toasts, which the page's document cannot see (shadow root): damage numbers and world labels keep off them (fx._underHud; a chest's label was cut by the evolve banner)
    padIn(id) { ui.setPad(/playstation|dualsense|dualshock|sony/i.test(id || '') ? 'ps' : /nintendo|switch|joy-con/i.test(id || '') ? 'nin' : 'xbox'); },       // a controller button was pressed: its marks, and the touch layer goes away
    sync
  };
  return api;
}
