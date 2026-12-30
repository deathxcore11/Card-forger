// Play progression is authoritative on the server. The account-scoped cache only makes the last
// confirmed wallet available while the next read is on its way.
import {privateKey} from './account-scope.js';
const CACHE = 'cardstashy-play-econ-state-v1';
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasWallet = value => record(value) && record(value.wallet);
const failure = (code, reconcile = false) => Object.assign(
  Error(MESSAGES[code] || 'Play rewards are unavailable right now. Try again in a moment.'), {code, reconcile});
const validRows = rows => Array.isArray(rows) && rows.length <= 250 && rows.every(row =>
  typeof row?.name === 'string' && row.name.trim() && row.name.length <= 160 &&
  Number.isInteger(row.qty) && row.qty >= 1 && row.qty <= 250);

// play_save_deck returns the saved row, or just the deleted ID. A partial save must leave the editor dirty.
function deckConfirmed(sent, deck) {
  if (!record(deck)) return false;
  if (sent.delete === true) return !!sent.id && deck.deleted === sent.id;
  if (typeof deck.id !== 'string' || !deck.id.trim() || (sent.id && sent.id !== deck.id)) return false;
  return Array.isArray(deck.cards) && sent.cards.length === deck.cards.length && sent.cards.every((row, i) => {
    const saved = deck.cards[i];
    return saved?.name === row.name && saved.qty === row.qty &&
      (saved.board || 'main') === (row.board || 'main') &&
      (!/^[0-9a-f-]{36}$/i.test(row.id || '') || saved.id === row.id);
  });
}

function confirmed(path, sent, out) {
  if (!record(out)) return false;
  if (path === 'deck') return deckConfirmed(sent, out.deck);
  if (path === 'reroll') return record(out.counters);
  if (path === 'style') return Array.isArray(out.styles);
  if (!hasWallet(out.state)) return false;
  switch (path) {
    case 'open': return record(out.pack) && String(out.pack.id) === String(sent.id) &&
      Array.isArray(out.pack.contents) && out.pack.contents.length > 0 && out.pack.contents.every(record);
    case 'craft': return record(out.card) && typeof out.card.name === 'string';
    case 'holo': return record(out.holo) && typeof out.holo.name === 'string';
    case 'forge': return record(out.forged);
    case 'precon': return typeof out.deck?.id === 'string' && !!out.deck.id;
    case 'claim': return Array.isArray(out.claimed) && record(out.delta);
    case 'secretlair': return Array.isArray(out.styles) && record(out.secretLair);
    case 'sloffer': return Array.isArray(out.styles) && record(out.secretLairStore);
    case 'landcraft': return Array.isArray(out.styles) && out.landStyle === sent.id;
    case 'landstyle': return Array.isArray(out.styles);
    case 'buy': return true;
    default: return false;
  }
}

export function createPlayEcon({getAccessToken, fetchImpl = globalThis.fetch?.bind(globalThis), storage = globalThis.localStorage, onChange = () => {}} = {}) {
  function session(key, cached = true) {
    let state = null;
    if (cached) try {
      const value = JSON.parse(storage?.getItem(key) || 'null');
      if (hasWallet(value)) state = value;
    } catch {}
    return {key, state, loading: null, error: '', errorCode: '', pending: new Map(), tail: Promise.resolve()};
  }
  let active = session(privateKey(CACHE));
  function current() {
    const key = privateKey(CACHE);
    if (active.key !== key) active = session(key);
    return active;
  }
  const owns = s => s === active && s.key === privateKey(CACHE);
  const check = s => { if (!owns(s)) throw failure('sign_in'); };
  const setError = (s, e) => { s.error = e?.message || ''; s.errorCode = e ? e.code || 'failed' : ''; };
  function set(s, next) {
    check(s);
    if (!hasWallet(next)) return;
    s.state = next;
    try { storage?.setItem(s.key, JSON.stringify(next)); } catch {}
    onChange();
  }

  // Reads, spends and counter updates share a queue. Clearing the account starts an independent
  // queue immediately, even when a request on the old one has yet to finish.
  function enqueue(s, job) {
    const result = s.tail.then(job);
    s.tail = result.catch(() => {});
    return result;
  }
  async function call(s, path, payload) {
    check(s);
    const token = await getAccessToken?.();
    check(s);
    if (!token) throw failure('sign_in');
    const post = payload !== undefined;
    let response;
    try {
      response = await fetchImpl('/api/progress/' + path, {method: post ? 'POST' : 'GET', body: payload,
        headers: {Accept: 'application/json', Authorization: 'Bearer ' + token, ...(post ? {'Content-Type': 'application/json'} : {})},
        credentials: 'omit', cache: 'no-store'});
    } catch { check(s); throw failure('offline', post); }
    check(s);
    let out;
    try { out = await response.json(); } catch { out = null; }
    check(s);
    if (!response.ok) {
      const code = typeof out?.error === 'string' ? out.error : 'http_' + response.status;
      throw failure(code, code === 'pack_not_found' || [408, 425, 429].includes(response.status) || response.status >= 500);
    }
    return out;
  }

  // Called only from inside the queue. Recovery is a single GET. It must never request a starter,
  // repeat a debit, or wait on a public refresh that is queued behind this action.
  async function readState(s, starter = false) {
    let next = await call(s, 'state');
    check(s);
    if (!record(next) || (!hasWallet(next) && !(next.wallet == null && Array.isArray(next.shop)))) throw failure('invalid_state');
    if (starter && next.wallet?.starter_at == null) {
      const gift = await call(s, 'starter', '{}');
      check(s);
      if (!hasWallet(gift)) throw failure('invalid_state');
      next = {...next, ...gift, shop: next.shop};
    }
    if (!hasWallet(next)) throw failure('invalid_state');
    set(s, {...next, login: s.state?.login || null});
    return next;
  }
  const fresh = out => record(out.counters) ? {counters: out.counters} : {};
  function keep(s, out, extra = {}) {
    const previous = s.state, next = {...out.state};
    for (const field of ['rewardSet', 'shop', 'story', 'styles', 'secretLair', 'secretLairStore', 'preconStore'])
      if (!(field in next) && previous && field in previous) next[field] = previous[field];
    if (!record(next.counters)) next.counters = previous?.counters || {};
    if (!Array.isArray(next.claimed)) next.claimed = previous?.claimed || [];
    if (!Array.isArray(next.styles)) next.styles = [];
    return {...next, login: previous?.login || null, ...fresh(out), ...extra};
  }
  function apply(s, path, out) {
    if (path === 'reroll' || path === 'style') {
      if (s.state) set(s, {...s.state, ...(path === 'style' ? {styles: out.styles} : fresh(out))});
      return;
    }
    const next = keep(s, out);
    if (path === 'claim') next.claimed = out.claimed;
    if (Array.isArray(out.styles)) next.styles = out.styles;
    if (path === 'secretlair') next.secretLair = out.secretLair;
    if (path === 'sloffer') next.secretLairStore = out.secretLairStore;
    if (path === 'open' && Array.isArray(out.landStyles)) {
      const lands = out.landStyles.filter(id => !next.styles.some(x => x.id === id));
      const byId = new Map(out.pack.contents.map(c => [c.id, c]));
      next.styles = [...lands.map(id => ({id, o: byId.get(id)?.oracle_id || '', n: byId.get(id)?.name || '',
        i: '', on: false, src: 'landopen:' + out.pack.id})), ...next.styles];
    }
    set(s, next);
  }

  function run(label, path, body) {
    // Freeze the request while it waits (a deck may be edited again before its save starts).
    const s = current(), payload = JSON.stringify(body ?? {}), key = path + ':' + payload;
    if (s.pending.has(key)) return Promise.reject(failure('busy'));
    s.pending.set(key, label);
    const request = enqueue(s, async () => {
      try {
        check(s);
        setError(s);
        const sent = JSON.parse(payload);
        if (path === 'deck' && sent.delete !== true && !validRows(sent.cards)) throw failure('deck_size');
        if (path === 'deck' && sent.delete === true && !sent.id) throw failure('bad_deck');
        const out = await call(s, path, payload);
        check(s);
        if (!confirmed(path, sent, out)) throw failure('unconfirmed', true);
        if (path === 'deck') {
          // A confirmed save stays confirmed even when the follow-up list cannot be loaded.
          try { await readState(s); } catch (e) { check(s); setError(s, e); }
          check(s);
          return out.deck;
        }
        apply(s, path, out);
        check(s);
        return out;
      } catch (e) {
        check(s);
        if (e.reconcile) {
          try { await readState(s); } catch {}
          check(s);
        }
        setError(s, e);
        throw e;
      } finally {
        s.pending.delete(key);
        if (owns(s)) onChange();
      }
    });
    onChange();
    return request;
  }

  // Login and match notifications stay quiet on failure and never create a partial wallet.
  function report(path, body) {
    const s = current(), payload = JSON.stringify(body);
    return enqueue(s, async () => {
      try {
        const out = await call(s, path, payload);
        check(s);
        if (path === 'login') {
          if (!record(out?.login)) return null;
          if (out.state != null && !hasWallet(out.state)) return null;
          if (out.state || s.state) set(s, out.state ? keep(s, out, {login: out.login}) : {...s.state, ...fresh(out), login: out.login});
          return owns(s) ? out.login : null;
        }
        if (!record(out?.counters) || (path === 'match' ? typeof out.counted !== 'boolean' : !Array.isArray(out.counted))) return null;
        if (s.state) set(s, {...s.state, counters: out.counters});
        return owns(s) ? out : null;
      } catch { return null; }
    });
  }
  const tz = () => -new Date().getTimezoneOffset();
  return {
    snapshot() {
      const s = current();
      return {state: s.state, error: s.error, errorCode: s.errorCode, busy: s.pending.values().next().value || '', loading: !!s.loading};
    },
    refresh() {
      const s = current();
      if (s.loading) return s.loading;
      s.loading = enqueue(s, async () => {
        try {
          setError(s);
          const next = await readState(s, true);
          return owns(s) ? next : null;
        } catch (e) {
          if (!owns(s)) return null;
          setError(s, e);
          return s.state;
        } finally {
          s.loading = null;
          if (owns(s)) onChange();
        }
      });
      onChange();
      return s.loading;
    },
    open: id => run('open:' + id, 'open', {id, tz: tz()}),
    buy: setCode => run('buy', 'buy', {set: setCode, tz: tz()}),
    forge: (to, times = 1) => run('forge', 'forge', {to, times, tz: tz()}),
    precon: (file, format) => run('precon', 'precon', {file, format, tz: tz()}),
    login: () => report('login', {tz: tz()}),
    reportMatch: m => report('match', {...m, tz: tz()}),
    reportDeeds: (battle, deeds) => deeds?.length ? report('deeds', {battle, deeds}) : Promise.resolve(null),
    claim: (kind, id, step) => run('claim:' + kind + ':' + id + ':' + (step ?? ''), 'claim', {kind, id, step, tz: tz()}),
    holo: oracle => run('holo', 'holo', {oracle, tz: tz()}),
    craft: (cardId, holo = false) => run('craft', 'craft', {id: cardId, holo, tz: tz()}),
    reroll: (level, id) => run('reroll', 'reroll', level === 'weekly' ? {scope: 'weekly', id, tz: tz()} : {level, tz: tz()}),
    secretLair: week => run('secretlair', 'secretlair', {week, tz: tz()}),
    secretLairCard: (id, pay = 'coins', week) => run('sloffer', 'sloffer', {id, pay, week, tz: tz()}),
    style: (oracle, print = null) => run('style', 'style', {oracle, print}),
    noteStyle(style) {
      const s = current(), styles = s.state?.styles || [];
      if (style?.id && s.state && !styles.some(x => x.id === style.id)) set(s, {...s.state, styles: [{...style, on: false}, ...styles]});
    },
    landCraft: id => run('landcraft', 'landcraft', {id, tz: tz()}),
    landStyle: (id, all = false) => run('landstyle', 'landstyle', {id, all}),
    saveDeck: deck => run('deck', 'deck', deck),
    clear() {
      const previous = active;
      active = session(privateKey(CACHE), false);
      try { storage?.removeItem(previous.key); } catch {}
      onChange();
    },
  };
}

const MESSAGES = {
  busy: 'That request is already in progress.',
  invalid_state: 'Couldn’t read your Play collection. Please try again.',
  unconfirmed: 'Couldn’t confirm the result. Check your Play collection before trying again.',
  offline: 'Couldn’t reach CardStashy. Check your connection.',
  deck_size: 'Check the deck before saving. Play supports up to 250 rows, 250 copies per row and 160 characters per card name.',
  bad_deck: 'That deck could not be found. Refresh your Play decks.',
  deck_limit: 'You have 100 Play decks. Remove one before saving a new deck.',
  sign_in: 'Sign in to use your Play collection.',
  not_configured: 'Play rewards are not switched on yet.',
  short_coins: 'Not enough coins for that pack yet.',
  short_balance: 'Not enough coins or seals for that.',
  no_seal: 'You need a seal of that rarity first.',
  have_max: 'You already have 4 copies of that card.',
  pack_not_found: 'That pack was already opened.',
  cards_unavailable: 'The cards for this pack could not be loaded. Your pack is safe; try again in a moment.',
  no_booster: 'Packs for that set are not available.',
  bad_card: 'That card cannot be stamped with a seal.',
  bad_forge: 'That seal cannot be forged.',
  bad_precon: 'That precon could not be opened.',
  not_earned: 'That reward is not ready yet.',
  rerolled: 'You already used that swap. Dailies get one a day, weeklies one a week.',
  quest_done: 'That quest is already done.',
  bad_reroll: 'That quest cannot be swapped.',
  bought: 'That Secret Lair is already yours.',
  no_offer: 'That card has left the Secret Lair store.',
  bundle_gone: 'That Secret Lair has left the Merchant. A new one is in.',
  no_bundle: 'No Secret Lair at the Merchant right now.',
  style_locked: 'Unlock that Secret Lair style first.',
  bad_style: 'That style could not be used.',
  have_style: 'You already have that land style.',
  no_craft_special: 'Special lands only come from packs.',
  all_holo: 'Every copy you own is already holo.',
  no_foil: 'This printing has no foil version.',
  claimed: 'You already claimed that reward.',
  not_ready: 'Quests open once the next update finishes.',
  no_reward_set: 'The reward packs are not ready yet. Try again in a moment.',
};

// The top bar's numbers, from a state (or null while signed out).
export function purse(state) {
  if (!state?.wallet) return null;
  const w = state.wallet;
  return {coins: w.coins | 0, seals: {c: w.seal_c | 0, u: w.seal_u | 0, r: w.seal_r | 0, m: w.seal_m | 0}, packs: (state.packs || []).length, xp: w.xp | 0};
}
