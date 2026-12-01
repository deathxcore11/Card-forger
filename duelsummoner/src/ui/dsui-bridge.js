// The UI kit (src/ui/kit, global DSUI) mounted over the game: the main menu, duelist and map select, the Deck Box, Options, the pause screen and the results.
// The kit keeps its own state; this file fills it from the save and the run, and turns its 'act' events into the game's own actions.
import { loreFromSave, kitStateFromSave, applyKitToSave, priceTable, optFromSettings, applyOpt, handFromField, spellsFromField } from './dsui-map.js';
import { MONSTERS, FUSIONS, SPELLS, TRAPS } from '../data/cards.js';
import { OATHS, MAPS } from '../data/progress.js';
import { mapOpen, diffUnlocked, oathOpen, DIFF_ORDER } from '../core/meta.js';
import { defaultFor } from './settings-schema.js';
import { deviceClass } from './device.js';
import { thumbInto, HAND_BODY } from '../view/thumbs.js';
import { formOf } from '../data/cards.js';
import { rosterOf } from '../data/roster.js';
import { duelistOpen } from '../core/court.js';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const KIT_MAP = { ruins: 'open-desert' }, GAME_MAP = { 'open-desert': 'ruins' };       // the kit calls the first map by its name; every other id is the same
export const gameMapId = id => GAME_MAP[id] || id, kitMapId = id => KIT_MAP[id] || id;
const PADKEY = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', start: 'MENU', select: 'VIEW', up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT' };
const EL_OF = { fire: 'fire', lightning: 'lightning', ice: 'ice', earth: 'earth', wind: 'wind', water: 'water', light: 'light', dark: 'dark' };

export function mountKit(env) {
  const DSUI = window.DSUI; if (!DSUI) return null;
  const save = env.save, meta = () => save.meta, host = document.getElementById('dsui'), body = document.body;
  // the game's own prices replace the kit's stand-ins; rows the game does not sell are taken off the shelves
  { const P = priceTable(), keep = new Set(Object.keys(P.sys)); const U = DSUI.unlocks;
    for (let i = U.length - 1; i >= 0; i--) { const u = U[i]; if (/^(beat|god)-/.test(u.id)) continue; if (keep.has(u.id)) u.cost = P.sys[u.id]; else U.splice(i, 1); }
    DSUI.data.deck.forEach((u, i) => { if (P.deck[i]) u.costs = P.deck[i]; });
    for (const u of U) if (u.need) u.need = u.need.filter(n => keep.has(n) || /^(beat|god)-/.test(n)); }

  // ---- pictures: the game's own renders, taken once and kept
  const cache = new Map(); let ui = null;
  const art = id => {
    id = String(id || ''); if (cache.has(id)) return cache.get(id) || BLANK;
    let url = null;
    if (id.startsWith('d2-')) { const p = env.portraits && env.portraits[id.slice(3)]; url = p && p.tile || null; }       // the two skinned rigs have their own head-and-shoulders tile
    if (!url && !id.startsWith('board:') && !/^mouth/.test(id)) {       // every other look is a baked model: drawn once from its file (d2-, sx-, cg- and the rest)
      const probe = { hidden: true, set src(u) { cache.set(id, u); if (ui) for (const im of ui.el.querySelectorAll('img[data-art="' + id + '"]')) im.src = u; } };
      try { thumbInto(probe, id); } catch (e) { /* no such model */ }
      if (cache.has(id)) return cache.get(id);
    }
    cache.set(id, url); return url || BLANK;
  };
  const clock = () => { const A = env.audio(), mc = env.musicClock(); if (!mc || !A.ctx) return null; return { bpm: mc.bpm, beats: (mc.bar || 0) * 4 + (A.ctx.currentTime - mc.startTime) * mc.bpm / 60 }; };

  ui = DSUI.mount(host, { shadow: true, game: true, art, clock, state: {} });
  DSUI.setSave(ui, 'new');
  const S = ui.state;

  // ---- what the player may pick comes from the save
  const own = DSUI.own, DIFFS = DIFF_ORDER;
  own.duelist = (s, d) => duelistOpen(meta(), d.id);
  own.map = (s, i) => { const m = DSUI.data.maps[i]; return !!m && mapOpen(meta(), gameMapId(m.id)); };
  own.diff = (s, i) => diffUnlocked(meta(), gameMapId(s.map), DIFFS[i] || 'easy');
  const known = own.known; own.known = (s, d) => duelistOpen(meta(), d.id) || known(s, d);

  function fromSave() {
    const k = kitStateFromSave(save); Object.assign(S, { gold: k.gold, unl: k.unl, ranks: k.ranks, earned: [], bought: {}, fresh: S.fresh || {}, runGold: 0 }); Object.assign(S, DSUI.charges(S));
    S.opt = optFromSettings(save.settings, id => defaultFor(id, deviceClass()));
    const d = env.sel(); S.duelist = S.dSelId = duelistOpen(meta(), d.duelist) ? d.duelist : meta().duelists[0] || 'kael'; S.map = kitMapId(d.map); S.diff = Math.max(0, DIFFS.indexOf(d.difficulty)); if (!own.diff(S, S.diff)) S.diff = 0;
    S.oaths = [];
    Object.assign(S, loreFromSave(meta(), id => { const m = MONSTERS[id] || FUSIONS[id], r = rosterOf(id); return [m && m.name, r && r.name]; }));       // Bestiary lore: line 1 on meeting, 2 after ten summons, 3 at level 10
  }
  fromSave();
  let synced = '';
  const sync = () => {       // what the kit bought or set goes into the save
    const was = JSON.stringify([save.starChips, meta().systems, meta().deck]);
    const changed = applyKitToSave(save, S); if (changed && JSON.stringify([save.starChips, meta().systems, meta().deck]) !== was) { env.persist(); }
    synced = was;
  };

  // ---- the run's own numbers, for the pause screen and results
  const dressMon = m => { const D = MONSTERS[m.id] || FUSIONS[m.id] || {}, f = formOf(m.id, m.level), art = D.roster && D.forms ? (D.forms[f] || D.forms[0]).modelId : HAND_BODY[m.id] ? HAND_BODY[m.id][Math.min(f, HAND_BODY[m.id].length - 1)] : '';
    return { name: D.name || m.id, art, fus: !!D.from, el: EL_OF[(D.elements || [])[0]] || 'dark' }; };
  const dressSpell = s => ({ id: s.id, tot: undefined });
  function fromRun(g) {
    S.hand = handFromField(g.field.monsters, dressMon); S.spells = spellsFromField(g.field.spells, dressSpell);
    const items = {}; for (const id of g.items || []) items[id] = 1; S.items = Object.keys(items).slice(0, 6);
    Object.assign(S, { kills: g.kills | 0, level: g.level | 0, runGold: g.coins | 0, stakes: Math.round(g.stakes || 0) / 100 });
    const t = Math.floor(g.sc || g.t || 0); S.clock = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    const m = MAPS.find(x => x.id === (g.opts && g.opts.map)); if (m) S.map = kitMapId(m.id);
  }

  // ---- showing and hiding
  let on = false;
  const setOn = v => { on = v; body.classList.toggle('kit-on', v); if (v) { try { ui.el.focus({ preventScroll: true }); } catch (e) { /* no focus */ } } };
  const showTitle = () => { fromSave(); env.leaveLegacy(); setOn(true); ui.show('title', { instant: !ui.cur, push: false }); return true; };
  const startRun = () => {       // the kit's Ride: begin the run the player picked
    const duelist = duelistOpen(meta(), S.duelist) ? S.duelist : meta().duelists[0], map = gameMapId(S.map), difficulty = DIFFS[S.diff] || 'easy';
    const oaths = (S.oaths || []).map(i => (typeof i === 'number' ? OATHS[i] : OATHS.find(o => o.id === i))).filter(o => o && oathOpen(meta(), o.id)).map(o => o.id);
    setOn(false); env.begin('run', { duelist, difficulty, oaths, map });
  };
  DSUI.startRun = () => startRun();

  const doors = { bestiary: () => env.legacy('library'), pool: () => env.legacy('library', 'Loadout'), quests: () => env.legacy('quests') };
  const soon = { records: 'Records', looks: 'The Wardrobe' };       // doors the kit has a page for, but the page holds sample numbers; the game has no real one yet
  ui.on('sfx', e => { if (env.sfx) env.sfx(e.name, e.arg, e.step); });
  const title = DSUI.screens.title, kitDoor = title.acts.door;
  title.acts.door = (u, id) => {
    if (doors[id] && own.has(S, id)) { sync(); setOn(false); doors[id](); return; }
    if (soon[id]) { u.emit('sfx', { name: 'no' }); u.toast({ color: '#ff8a4c', cap: soon[id], title: 'Not in this build yet' }); return; }
    kitDoor(u, id);
  };
  DSUI.screens.pause.back = () => { setOn(false); env.resume(); };
  ui.on('act', e => {
    if (e.screen === 'deckbox') { sync(); return; }
    if (e.screen === 'options' && e.name === 'set') { if (applyOpt(save.settings, e.arg)) { env.applySettings(); env.persist(); } return; }
    if (e.screen === 'pause' && e.name === 'go') {
      if (e.arg === 'hud') { setOn(false); env.resume(); }
      else if (e.arg === 'results') env.endRun();
      return;
    }
    if (e.screen === 'results' && e.name === 'go' && e.arg === 'title') env.toMenu();
  });
  ui.on('nav', e => { if (e.from === 'deckbox' || e.from === 'options') sync(); });
  // B on the pause screen resumes (the kit's own back); the title's back asks to leave, which a web page cannot do
  const api = {
    ui, get on() { return on; },
    showTitle,
    mode(m, g) {
      if (m === 'start') { if (!on) showTitle(); else if (!ui.cur) ui.show('title', { instant: true }); }
      else if (m === 'pause') { fromRun(g); setOn(true); ui.show('pause', { push: false, instant: true }); }
      else if (m === 'dead') { fromRun(g); setOn(true); }
      else if (m === 'play' || m === 'offer') setOn(false);
    },
    results(g, info) {       // the run is over: the kit's tally banks what the run picked up
      fromRun(g); S.won = !!g.bossKilled; S.gold = Math.max(0, save.starChips - info.chips); S.runGold = info.chips; S.kills = g.kills | 0;
      setOn(true); ui.show('results', { push: false, instant: true });
    },
    press(name) { const k = PADKEY[name]; if (on && k) ui.press(k); return on; },
    sync
  };
  return api;
}
