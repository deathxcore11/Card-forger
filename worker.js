import {pokemonMetaRoute} from './pokemon-meta-route.js';
import {deckColorsOf} from './deck-colors.js';
import {RELEASE} from './release-record.js';
import {proxyForgePlayRequest} from './deploy/forge-host/src/app-route.mjs';
import { progressRoute } from './play-econ-route.js';
import { checkNativeBackendRequest, withNativeResponseHeaders, createSupabaseBearerVerifier, isNativeAdmitted, releaseNativeAdmission } from './native-backend-contract.js';
import { NATIVE_ORIGIN } from './native-service-policy.js';
import { SUPABASE } from './config.js';
import { ANDROID_BETA, ANDROID_BETA_OLD_APK, ANDROID_NATIVE_TEST, PREVIOUS_NATIVE_TEST, androidBetaDownload, nativeTestInfo } from './android-beta.js';
export {DailyCards} from './daily-card-route.js';
import {dailyCardRoute} from './daily-card-route.js';
export {ConditionPriceCache} from './condition-cache.js';
import {conditionFeedRoute} from './condition-feed-route.js';
import {weeklyCurationRoute,scheduledWeeklyCuration} from './weekly-curation-route.js';
import {newsPulseRoute} from './news-pulse-route.js';
import {mtgWikiReferenceRoute,wikiReferenceRoute} from './mtg-wiki-reference.js';
export { AiReviewLimits } from './ai-review-route.js';
import {recentHistoryRoute} from './recent-history.js';
import {ygoSetPriceRoute} from './ygo-set-prices.js';
import {ygoPriceRoute} from './ygo-prices.js';
import {archivePriceRoute} from "./historical-archive.js";
import {pokemonPriceRoute} from "./pokemon-prices.js";
import {mtgTcgPriceRoute} from "./mtg-tcg-route.js";
import {pokemonArtRoute, tcgplayerSetsRoute} from "./pokemon-art.js";
import {magicSetArtwork,packArtwork,packArtFallbacks} from "./set-art.js";
// Card backs from each game's own image host (Scryfall, the Pokémon TCG site, YGOPRODeck).
const CARD_BACKS={mtg:'https://backs.scryfall.io/normal/0/a/0aeebaf5-8c7d-4636-9e82-8c27447861f7.jpg',ptcg:'https://tcg.pokemon.com/assets/img/global/tcg-card-back-2x.jpg',ygo:'https://images.ygoprodeck.com/images/cards/back_high.jpg'};
import { watchRoute, historyRoute, recordDailyPrices } from "./pricefeed.js";
import { TOPDECK_API, TOPDECK_FORMATS, WARM_FORMATS, normalizeTopdeck, topdeckBody } from "./topdeck.js";
import { MTGO_SLUGS, MTGO_INDEX, mtgoEventSlugs, parseMtgoEvent, normalizeMtgo, MTGTOP8_FORMAT, mtgtop8Events, mtgtop8Pages, pickMtgtop8Events, mtgtop8EventUrl, parseMtgtop8Event, mtgtop8ExportUrl, parseMtgtop8Export, normalizeMtgtop8, accentRestorer } from "./mtgmeta.js";
// Cloudflare Worker: serves the static site, plus a cached image route for
// Yu-Gi-Oh! card art and Pokémon set/rarity symbols (from pokesymbols.com). Each image
// is fetched once and kept in Cloudflare's cache for 30 days instead of being hotlinked.
const MONTH = 60 * 60 * 24 * 30;

// Yu-Gi-Oh! tournament meta from YGOPRODeck (it doesn't allow cross-site calls), cached 6 hours.
const META_TTL = 60 * 60 * 6;
async function ygoMeta(url, ctx) {
  const offset = Math.max(0, Math.min(200, parseInt(url.searchParams.get("offset") || "0", 10) || 0)),
    since = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get("since") || "") ? url.searchParams.get("since") : "2024-01-01",
    src =
      url.pathname === "/api/meta/ygo/decks"
        ? `https://ygoprodeck.com/api/decks/getDecks.php?format=Tournament%20Meta%20Decks&offset=${offset}`
        : `https://ygoprodeck.com/api/top/getFormat.php?format=Tournament%20Meta%20Decks&dateStart=${since}`;
  const key = new Request("https://cardforge.cache/" + encodeURIComponent(src));
  const hit = await caches.default.match(key);
  if (hit) return hit;
  const upstream = await fetch(src, { headers: { Accept: "application/json", "User-Agent": "CardStashy (deck helper)" } });
  if (!upstream.ok) return new Response(JSON.stringify({ error: "Meta source unavailable" }), { status: 502, headers: { "Content-Type": "application/json" } });
  const res = new Response(await upstream.text(), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${META_TTL}` } });
  ctx.waitUntil(caches.default.put(key, res.clone()));
  return res;
}

// Magic tournament results from TopDeck.gg (needs the TOPDECK_KEY secret). Fresh for 12 hours;
// the last good result is kept for 30 days and served (marked stale) if TopDeck is down.
const MTG_TTL = 60 * 60 * 12,
  LAST_GOOD_TTL = 60 * 60 * 24 * 30;
const json = (body, status = 200, maxAge = 0) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" } });
// Commander moved from EDHTop16 to MTGTop8: its own key, so no location serves the old empty month.
const mtgKey = (format, days, kind = "fresh") => new Request(`https://cardforge.cache/mtg/${kind}/${encodeURIComponent(format)}${format === "EDH" ? "-mtgtop8" : ""}/${days}`);

const UA = { "User-Agent": "CardStashy deck helper (cached, a few requests a day)" };
// Keyless sources first: Magic Online's official decklists, MTGTop8 for Commander.
async function fetchMtgo(format, days) {
  const idx = await fetch(MTGO_INDEX, { headers: UA });
  if (!idx.ok) throw Error("Magic Online decklists unavailable (" + idx.status + ")");
  const slugs = mtgoEventSlugs(await idx.text(), format, { days });
  if (!slugs.length) throw Error("No recent Magic Online events for " + format);
  const pages = await Promise.all(slugs.map((x) => fetch("https://www.mtgo.com/decklist/" + x.slug, { headers: UA }).then((r) => (r.ok ? r.text() : "")).then(parseMtgoEvent).catch(() => null)));
  const data = normalizeMtgo(pages.filter(Boolean), { format, days });
  // An empty month is an outage (events listed before their lists are published), never a result:
  // throwing keeps the last good lists and stops an empty reply being cached for 12 hours.
  if (!data.decks.length) throw Error("Magic Online listed no decks yet for " + format);
  return { ...data, fetchedAt: new Date().toISOString() };
}
// MTGTop8 serves Latin-1 HTML. A reply that is not a page (an error or a bot check) is an
// outage, so the last good lists stay instead of an empty month.
async function mtgtop8Text(url, { page = true } = {}) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw Error("MTGTop8 unavailable (" + r.status + ")");
  const type = r.headers.get("Content-Type") || "";
  if (page ? !/text\/html/i.test(type) : !/text\/plain/i.test(type)) throw Error("MTGTop8 sent an unexpected reply");
  return new TextDecoder(/utf-8/i.test(type) ? "utf-8" : "windows-1252").decode(await r.arrayBuffer());
}
// Deck lists never change once published: each is kept for a month and fetched once.
const deckKey = (id) => new Request(`https://cardforge.cache/mtgtop8/deck/${encodeURIComponent(id)}`);
// Accented card names (a few hundred), from Scryfall's list of every card name, kept a month.
const ACCENTED_KEY = new Request("https://cardforge.cache/scryfall/accented-card-names");
async function accentedCardNames() {
  const hit = await caches.default.match(ACCENTED_KEY);
  if (hit) return hit.json();
  const r = await fetch("https://api.scryfall.com/catalog/card-names", { headers: { ...UA, Accept: "application/json" } });
  if (!r.ok) throw Error("Scryfall card names unavailable (" + r.status + ")");
  const names = ((await r.json())?.data || []).filter((n) => typeof n === "string" && /[^\x00-\x7f]/.test(n));
  await caches.default.put(ACCENTED_KEY, json(names, 200, LAST_GOOD_TTL));
  return names;
}
const MTGTOP8_EVENTS = 8,
  MTGTOP8_PLACES = 4,
  MTGTOP8_NEW_LISTS = 40;
async function fetchMtgtop8(days = 14) {
  const first = await mtgtop8Text(MTGTOP8_FORMAT),
    found = mtgtop8Events(first);
  if (!found.length) throw Error("MTGTop8 listed no Commander events");
  const more = mtgtop8Pages(first)[0];
  if (more) found.push(...mtgtop8Events(await mtgtop8Text(more).catch(() => "")));
  const picked = pickMtgtop8Events(found, { days, limit: MTGTOP8_EVENTS });
  const events = (
    await Promise.all(
      picked.map((e) =>
        mtgtop8Text(mtgtop8EventUrl(e.id))
          .then((html) => ({ ...parseMtgtop8Event(html, e.id), name: e.name }))
          .catch(() => null),
      ),
    )
  )
    .filter((e) => e && e.entries.length)
    .map((e) => ({ ...e, date: e.date || picked.find((p) => p.id === e.id).date, entries: e.entries.filter((x) => x.rank <= MTGTOP8_PLACES) }));
  const cache = caches.default,
    lists = new Map(),
    // Without the name list, lists still load; only accented names stay unaccented.
    realName = accentRestorer(await accentedCardNames().catch(() => []));
  let fetched = 0;
  for (const e of events)
    for (const { deckId } of e.entries) {
      if (lists.has(deckId)) continue;
      const hit = await cache.match(deckKey(deckId));
      if (hit) {
        lists.set(deckId, await hit.json());
        continue;
      }
      if (fetched >= MTGTOP8_NEW_LISTS) continue;
      fetched++;
      const list = parseMtgtop8Export(await mtgtop8Text(mtgtop8ExportUrl(deckId), { page: false }).catch(() => ""), realName);
      if (!list) continue;
      lists.set(deckId, list);
      await cache.put(deckKey(deckId), json(list, 200, LAST_GOOD_TTL));
    }
  const data = normalizeMtgtop8(events, lists, { days });
  if (!data.decks.length) throw Error("MTGTop8 returned no Commander lists");
  return { ...data, fetchedAt: new Date().toISOString() };
}
async function fetchMtg(env, format, days) {
  if (format === "EDH") {
    try {
      return await fetchMtgtop8(Math.min(days, 14));
    } catch (e) {
      if (!env.TOPDECK_KEY) throw e;
    }
  } else if (MTGO_SLUGS[format]) {
    try {
      return await fetchMtgo(format, Math.min(days, 14));
    } catch (e) {
      if (!env.TOPDECK_KEY) throw e;
    }
  }
  if (!env.TOPDECK_KEY) throw Object.assign(Error("This format needs a TopDeck.gg API key on the Worker (secret TOPDECK_KEY)."), { notConfigured: true });
  return fetchTopdeck(env, format, days);
}
async function fetchTopdeck(env, format, days) {
  const r = await fetch(TOPDECK_API, { method: "POST", headers: { Authorization: env.TOPDECK_KEY, "Content-Type": "application/json" }, body: JSON.stringify(topdeckBody(format, days)) });
  if (!r.ok) throw Error(r.status === 401 ? "TopDeck rejected the API key" : r.status === 429 ? "TopDeck rate limit reached" : "TopDeck error " + r.status);
  return { ...normalizeTopdeck(await r.json(), { format, days }), fetchedAt: new Date().toISOString() };
}
// Each deck's colours, worked out here once so no phone has to load every card of every deck to answer "best red deck".
// A card's colours never change, so they are kept for a month and only names not seen before are asked for (75 a request).
const COLOR_KEY = new Request("https://cardforge.cache/scryfall/card-colors-v1");
export async function addDeckColors(data, fetchImpl = fetch) {
  const names = [...new Set((data.decks || []).flatMap((d) => (d.main || []).filter((c) => !c.land).map((c) => String(c.name || "").split(" // ")[0])))].filter(Boolean);
  if (!names.length) return data;
  const hit = await caches.default.match(COLOR_KEY).catch(() => null),
    known = hit ? await hit.json().catch(() => ({})) : {},
    low = (n) => n.toLowerCase(),
    missing = names.filter((n) => !(low(n) in known));
  let added = 0;
  // At most 12 requests a run: the rest is picked up by the next run, and those decks go out without colours until then.
  for (let i = 0; i < missing.length && i < 75 * 12; i += 75) {
    const chunk = missing.slice(i, i + 75);
    const r = await fetchImpl("https://api.scryfall.com/cards/collection", { method: "POST", headers: { ...UA, Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ identifiers: chunk.map((name) => ({ name })) }) }).catch(() => null);
    if (!r?.ok) break;
    const body = await r.json().catch(() => null);
    for (const c of body?.data || []) {
      const row = { type_line: c.type_line || c.card_faces?.[0]?.type_line || "", colors: c.colors?.length ? c.colors : c.card_faces?.[0]?.colors || [] };
      for (const n of [c.name, String(c.name || "").split(" // ")[0], ...(c.card_faces || []).map((f) => f.name)]) if (n) known[low(n)] = row;
      added++;
    }
    // A name the card database does not know is remembered too, so it is not asked for again every run.
    for (const nf of body?.not_found || []) if (nf?.name) known[low(nf.name)] = null;
  }
  if (added) await caches.default.put(COLOR_KEY, json(known, 200, LAST_GOOD_TTL)).catch(() => {});
  for (const d of data.decks || []) {
    const colors = deckColorsOf((d.main || []).filter((c) => !c.land), (n) => known[low(String(n || "").split(" // ")[0])] || null);
    if (colors != null) d.colors = colors;
  }
  return data;
}
// The edge cache is separate in every Cloudflare data centre, and the daily refresh only fills the one it runs in. Seen 13 Nov
// 2026: a phone near a data centre with nothing cached waited 16 to 62 seconds while the Worker rebuilt the whole feed from the
// tournament pages, and search sat on "Looking…". So each finished feed is also saved once in durable storage that every data
// centre reads. A request is answered from the nearest copy; rebuilding happens on the daily schedule, never while a phone waits,
// except the very first time a format is asked for.
const FEED_STALE_MS = 26 * 60 * 60 * 1000;
const feedStore = (env) => (env?.DAILY_CARDS ? env.DAILY_CARDS.get(env.DAILY_CARDS.idFromName("shared-feeds-v1")) : null);
async function savedFeed(env, key) {
  const store = feedStore(env);
  if (!store) return null;
  try {
    const r = await store.fetch(`https://feeds.internal/?feed=${encodeURIComponent(key)}`);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
async function saveFeed(env, key, data) {
  const store = feedStore(env);
  if (!store) return;
  try {
    // The store answers with the feed's saved days (daily-card-route.js feedHistory), which go out with the feed.
    const r = await store.fetch(`https://feeds.internal/?feed=${encodeURIComponent(key)}`, { method: "PUT", body: JSON.stringify(data) });
    return r.ok ? (await r.json()).history || null : null;
  } catch {
    return null;
  }
}
// A copy saved before colours were worked out (seen 13 Nov: every live feed, hours after the release that added them) gets
// them after the reply, so the next reader has them and no phone loads every card of every deck to answer "red deck". One
// try a quarter of an hour for each feed, so a card database that is down is not asked on every request.
const needsColors = (d) => !!d?.decks?.length && !d.decks.some((x) => typeof x.colors === "string");
async function colorSavedFeed(env, format, days, key, data) {
  const cache = caches.default,
    tried = new Request(`https://cardforge.cache/mtg/colors-tried/${encodeURIComponent(key)}`);
  if (await cache.match(tried)) return;
  await cache.put(tried, json({ at: Date.now() }, 200, 900));
  const copy = structuredClone(data);
  await addDeckColors(copy);
  if (needsColors(copy)) return;
  await Promise.all([cache.put(mtgKey(format, days), json(copy, 200, 600)), saveFeed(env, key, copy)]);
}
async function mtgMeta(env, format, days, ctx, { force = false } = {}) {
  const cache = caches.default,
    key = `mtg:${format}${format === "EDH" ? "-mtgtop8" : ""}:${days}`;
  if (!force) {
    const hit = await cache.match(mtgKey(format, days));
    // Empty entries cached by an earlier outage are skipped so they refetch.
    if (hit) {
      const cached = await hit.json();
      if (cached?.decks?.length) {
        if (ctx && needsColors(cached)) ctx.waitUntil(colorSavedFeed(env, format, days, key, cached).catch(() => {}));
        return cached;
      }
    }
    const saved = await savedFeed(env, key);
    if (saved?.decks?.length) {
      const age = Date.now() - (Date.parse(saved.fetchedAt || "") || 0),
        stale = age > FEED_STALE_MS;
      const work = [cache.put(mtgKey(format, days), json(saved, 200, stale ? 600 : Math.max(600, Math.min(MTG_TTL, Math.round((FEED_STALE_MS - age) / 1000)))))];
      // A copy the daily refresh missed is still sent at once; the rebuild runs after the reply.
      if (stale && ctx) work.push(mtgMeta(env, format, days, null, { force: true }).catch(() => {}));
      if (!stale && ctx && needsColors(saved)) work.push(colorSavedFeed(env, format, days, key, saved).catch(() => {}));
      if (ctx) ctx.waitUntil(Promise.all(work));
      else await work[0];
      return saved;
    }
  }
  try {
    const data = await fetchMtg(env, format, days);
    await addDeckColors(data).catch(() => {});
    const history = await saveFeed(env, key, data);
    if (history) data.history = history;
    const put = (kind, ttl) => cache.put(mtgKey(format, days, kind), json(data, 200, ttl));
    const work = Promise.all([put("fresh", MTG_TTL), put("good", LAST_GOOD_TTL)]);
    if (ctx) ctx.waitUntil(work);
    else await work;
    return data;
  } catch (e) {
    const old = await cache.match(mtgKey(format, days, "good"));
    const oldData = old ? await old.json() : null;
    if (oldData?.decks?.length) return { ...oldData, stale: true, staleReason: e.message };
    const saved = force ? await savedFeed(env, key) : null;
    if (saved?.decks?.length) return { ...saved, stale: true, staleReason: e.message };
    throw e;
  }
}
async function mtgRoute(url, env, ctx) {
  const days = [7, 14, 30, 60, 90].includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 30;
  if (url.pathname === "/api/meta/mtg/coverage") {
    if (!env.TOPDECK_KEY) return json({ error: "not_configured", message: "The TopDeck.gg coverage report needs the TOPDECK_KEY secret. Magic Online and MTGTop8 data work without it." }, 503);
    const rows = [];
    for (const f of WARM_FORMATS) {
      try {
        const d = await mtgMeta(env, f, days, ctx);
        rows.push({ format: f, ...d.coverage, lists: d.decks.length, archetypes: d.archetypes.length, newest: d.events[0]?.date || "", stale: !!d.stale, fetchedAt: d.fetchedAt });
      } catch (e) {
        rows.push({ format: f, error: e.message });
      }
    }
    return json({ source: "TopDeck.gg", days, participantMin: 16, checkedAt: new Date().toISOString(), formats: rows });
  }
  const format = url.searchParams.get("format") || "";
  if (!TOPDECK_FORMATS.includes(format) && !MTGO_SLUGS[format]) return json({ error: "unknown_format", formats: [...new Set([...Object.keys(MTGO_SLUGS), ...TOPDECK_FORMATS])] }, 400);
  try {
    return json(await mtgMeta(env, format, days, ctx), 200, 600);
  } catch (e) {
    return e.notConfigured ? json({ error: "not_configured", message: e.message }, 503) : json({ error: "upstream", message: e.message }, 502);
  }
}

// Google Lens refuses uploads posted from another website (it checks Origin), so the scanner's
// "Search with Google Lens" sends the picture here; the Worker uploads it and returns the results link.
export async function lensUpload(request, url, fetchImpl = fetch) {
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  if (request.method !== "POST") return json({ error: "POST a picture." }, 405);
  const origin = request.headers.get("Origin");
  if (!isNativeAdmitted(request) && origin && origin !== url.origin) return json({ error: "Not allowed." }, 403);
  const type = request.headers.get("Content-Type") || "";
  if (!/^image\/(jpeg|png|webp)$/.test(type)) return json({ error: "Send a JPEG, PNG or WebP picture." }, 415);
  const img = await request.arrayBuffer();
  if (!img.byteLength || img.byteLength > 6 * 1024 * 1024) return json({ error: "Picture too large." }, 413);
  const form = new FormData();
  form.append("encoded_image", new File([img], "card." + type.split("/")[1], { type }));
  const up = await fetchImpl("https://lens.google.com/v3/upload?hl=en", { method: "POST", body: form, redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36" } }).catch(() => null);
  const loc = up?.headers.get("Location") || "";
  if (!up || up.status < 300 || up.status > 399 || !/^https:\/\/(www\.)?google\.[a-z.]+\//.test(loc)) return json({ error: "Google Lens didn’t answer." }, 502);
  return json({ url: loc });
}

// Android app (a Trusted Web Activity built with PWABuilder or Bubblewrap): Android shows this
// site full-screen inside the app only when this file names the app and its signing key. Add the
// package name and the SHA-256 fingerprint(s) from the packaging step; empty means no app yet.
export const ANDROID_APPS = [
  { package: "dev.workers.deathxcore11.cardforge2.twa", sha256: ["89:18:F5:EC:D8:0C:08:48:7D:D0:84:9E:A7:84:BF:2A:02:07:0F:5E:D0:B0:AD:82:D3:83:CF:42:2F:60:5D:65"] },
  // Android beta (downloads/): its sign-in link https://cardstashy.com/auth/android/callback opens the app.
  { package: "com.cardstashy.app", sha256: ["E6:E4:01:A6:1B:7B:1B:9A:52:5B:A0:6F:F6:9E:7E:B7:6B:7E:D3:C4:A9:A8:83:1C:61:F1:56:4E:AA:DC:3F:55"] },
  // The native Android app: the same release certificate, the same sign-in return link (Google and email sign-in).
  { package: "com.cardstashy.app.nativetest", sha256: ["E6:E4:01:A6:1B:7B:1B:9A:52:5B:A0:6F:F6:9E:7E:B7:6B:7E:D3:C4:A9:A8:83:1C:61:F1:56:4E:AA:DC:3F:55"] },
];
export function assetLinks(apps = ANDROID_APPS) {
  if (!apps.length) return new Response("No Android app registered yet.", { status: 404 });
  const body = apps.map((a) => ({ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: a.package, sha256_cert_fingerprints: a.sha256 } }));
  return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
}

export const PRICE_CRON = "41 7 * * *";

const handlers = {
  // Daily refresh of the popular formats, so visitors rarely wait on TopDeck.
  async scheduled(event, env, ctx) {
    // Separate trigger for shared price history (each run has its own request budget).
    if (event?.cron === PRICE_CRON) {
      try {
        await recordDailyPrices(env);
      } catch {}
      return;
    }
    if (event?.cron === '17 6 * * *') {
      try { const result=await scheduledWeeklyCuration(env, {loadMtg:format=>mtgMeta(env,format,30,null)}); if(['deadline','unavailable'].includes(result.status))console.warn('Shared weekly curation paused; unclaimed feeds remain due and existing snapshots remain available.'); }
      catch { console.warn('Shared weekly curation could not complete; existing snapshots remain available.'); }
    }
    for (const f of WARM_FORMATS) {
      try {
        await mtgMeta(env, f, 30, null, { force: true });
      } catch {}
    }

  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Planeswalk is off for now (Randall 7 Dec): its page is not served (.assetsignore), and any old link lands on Play.
    if (/^\/planeswalk(?:\.html|\/)?$/.test(url.pathname)) return Response.redirect(new URL('/#play', url).href, 302);
    const forge = proxyForgePlayRequest(request, env);
    if (forge) return forge;
    if (url.pathname.startsWith('/api/progress/')) {
      let verifyBearer = null;
      try { verifyBearer = createSupabaseBearerVerifier({ url: env.SUPABASE_URL || SUPABASE.url, key: env.SUPABASE_ANON_KEY || SUPABASE.key, fetcher: fetch }); } catch {}
      return progressRoute(request, env, { verifyBearer });
    }
    if (url.pathname === '/api/reference/mtg-wiki') return mtgWikiReferenceRoute(request);
    if (url.pathname === '/api/reference/wiki') return wikiReferenceRoute(request);
    if (url.pathname === '/api/daily-card') return dailyCardRoute(request, env);
    if (url.pathname === '/api/news') return newsPulseRoute(request, url, ctx);
    if (url.pathname === '/api/community' || url.pathname === '/api/meta/curation') return weeklyCurationRoute(request, url, env);
    // Ask, the deck coach and the matchup read no longer use AI: the app answers from its own data (answer-search.js, coach-plan.js,
    // matchup-plan.js), and the scanner reads cards on the device (scan-fuse.js). No route here calls a model any more.
    if (url.pathname === "/api/ai/matchup" || url.pathname === "/api/ai/deck-review" || url.pathname === "/api/ai/ask" || url.pathname === "/api/ai/identify-card")
      return new Response(JSON.stringify({ error: "This feature now runs in the app, with no AI. Update CardStashy to use it.", code: "ai_removed" }), { status: 410, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
    // Booster pack artwork for the pack opener, served same-origin and cached for a month.
    const packImage=url.pathname.match(/^\/img\/pack\/(mtg|ptcg|ygo)\.jpg$/);
    if(packImage){
      const code=url.searchParams.get('code')||'',name=url.searchParams.get('name')||'';
      if(!/^[a-z0-9]{0,8}$/i.test(code)||name.length>120||!(code||name))return new Response('Invalid set',{status:400});
      const hit=await caches.default.match(request);if(hit)return hit;
      try{
        // TCGplayer's single booster pack first, then the set's own product shot (YGOPRODeck set image,
        // MTGJSON's booster box), so a pack never comes back empty because one catalogue lacks it.
        const urls=[];try{const art=await packArtwork(packImage[1],{code,name});if(art)urls.push(art.url);}catch{}
        urls.push(...await packArtFallbacks(packImage[1],{code,name}));
        let upstream=null;for(const u of urls){try{const r=await fetch(u,{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'CardStashy (booster pack artwork)'}});if(r.ok&&/^image\//.test(r.headers.get('Content-Type')||'')){upstream=r;break;}}catch{}}
        if(!upstream)return new Response('No pack artwork',{status:404,headers:{'Cache-Control':'public, max-age=21600'}});
        const res=new Response(upstream.body,{headers:{'Content-Type':upstream.headers.get('Content-Type')||'image/jpeg','Cache-Control':`public, max-age=${MONTH}`,'X-Art-Source':'tcgcsv / TCGplayer','Access-Control-Allow-Origin':'*'}});ctx.waitUntil(caches.default.put(request,res.clone()));return res;
      }catch{return new Response('Pack artwork unavailable',{status:503,headers:{'Cache-Control':'no-store'}});}
    }
    // Each game's own card back for face-down pack cards, served same-origin and cached for a month.
    const backImage=url.pathname.match(/^\/img\/back\/(mtg|ptcg|ygo)\.jpg$/);
    if(backImage){
      const hit=await caches.default.match(request);if(hit)return hit;
      try{const upstream=await fetch(CARD_BACKS[backImage[1]],{signal:AbortSignal.timeout(15000)});if(!upstream.ok||!/^image\//.test(upstream.headers.get('Content-Type')||''))return new Response('Card back unavailable',{status:404,headers:{'Cache-Control':'public, max-age=3600'}});
        const res=new Response(upstream.body,{headers:{'Content-Type':upstream.headers.get('Content-Type'),'Cache-Control':`public, max-age=${MONTH}`,'Access-Control-Allow-Origin':'*'}});ctx.waitUntil(caches.default.put(request,res.clone()));return res;
      }catch{return new Response('Card back unavailable',{status:503,headers:{'Cache-Control':'no-store'}});}
    }
    const setImage=url.pathname.match(/^\/img\/mtg-set\/([a-z0-9]{2,8})\.jpg$/i);
    if(setImage){
      const hit=await caches.default.match(request);if(hit)return hit;
      try{const art=await magicSetArtwork(setImage[1]);if(!art)return new Response('No product artwork',{status:404,headers:{'Cache-Control':'public, max-age=3600'}});
        const upstream=await fetch(art.url,{signal:AbortSignal.timeout(15000)});if(!upstream.ok)return new Response('Product artwork unavailable',{status:404});
        const res=new Response(upstream.body,{headers:{'Content-Type':upstream.headers.get('Content-Type')||'image/jpeg','Cache-Control':`public, max-age=${MONTH}`,'X-Art-Source':'MTGJSON / TCGplayer'}});ctx.waitUntil(caches.default.put(request,res.clone()));return res;
      }catch{return new Response('Product artwork unavailable',{status:503});}
    }
    if (url.pathname.startsWith("/img/ptcg/")) return pokemonArtRoute(request, url, ctx);
    if (url.pathname === "/api/tcgplayer/sets") return tcgplayerSetsRoute(url, ctx);
    if (url.pathname === "/.well-known/assetlinks.json") return assetLinks();
    if (url.pathname === "/api/lens") return lensUpload(request, url);
    if (url.pathname === "/api/prices/recent") return recentHistoryRoute(url,ctx);
    if (url.pathname === "/api/prices/archive") return archivePriceRoute(url,ctx);
    if (url.pathname === "/api/prices/conditions") return conditionFeedRoute(url,env,ctx,fetch,{request});
    if (url.pathname === "/api/prices/yugioh-set") return ygoSetPriceRoute(url,ctx);
    if (url.pathname === "/api/prices/yugioh") return ygoPriceRoute(url,ctx);
    if (url.pathname === "/api/prices/pokemon") return pokemonPriceRoute(url,ctx);
    if (url.pathname === "/api/prices/mtg-tcg") return mtgTcgPriceRoute(url,ctx);
    if (url.pathname === "/api/prices/watch") return watchRoute(request, env);
    if (url.pathname === "/api/prices/history") return historyRoute(url, env, ctx);
    if (["/api/meta/ptcg/tournaments","/api/meta/ptcg/standings","/api/meta/ptcg/pairings"].includes(url.pathname)) return pokemonMetaRoute(request,url,ctx);
    if (url.pathname === "/api/meta/mtg" || url.pathname === "/api/meta/mtg/coverage") return mtgRoute(url, env, ctx);
    if (url.pathname === "/api/meta/ygo/decks" || url.pathname === "/api/meta/ygo/top") return ygoMeta(url, ctx);
    const m = url.pathname.match(/^\/img\/ygo\/(s\/|a\/)?(\d{1,12})\.jpg$/),
      pk = url.pathname.match(/^\/img\/pks\/(s|r)\/([a-z0-9_-]{1,80})\.png$/);
    if (!m && !pk) return env.ASSETS.fetch(request);
    const cache = caches.default;
    const hit = await cache.match(request);
    if (hit) return hit;
    let src, type;
    if (pk) {
      src = `https://pokesymbols.com/images/tcg/${pk[1] === "s" ? "sets/symbols" : "rarities"}/${pk[2]}.png`;
      type = "image/png";
    } else {
      const folder = m[1] === "s/" ? "cards_small" : m[1] === "a/" ? "cards_cropped" : "cards";
      src = `https://images.ygoprodeck.com/images/${folder}/${m[2]}.jpg`;
      type = "image/jpeg";
    }
    const upstream = await fetch(src, { cf: { cacheEverything: true, cacheTtl: MONTH } });
    if (!upstream.ok) return new Response("Image not found", { status: 404 });
    const res = new Response(upstream.body, { headers: { "Content-Type": type, "Cache-Control": `public, max-age=${MONTH}, immutable` } });
    ctx.waitUntil(cache.put(request, res.clone()));
    return res;
  },
};

// Native PKCE callbacks belong to the Android verifier, never the web app.
const ANDROID_CALLBACK_PATH = '/auth/android/callback';
const ANDROID_CALLBACK_HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>Return to CardStashy on Android</title></head><body><main><h1>Return to CardStashy on Android</h1><p>This sign-in link belongs to the Android app. Open CardStashy on your Android device to continue.</p><p>If sign-in did not finish or this link did not open the app, start sign-in again inside the Android app and use a fresh link. This web page cannot complete Android sign-in.</p><p>Keep this window private. You can close it after returning to the app.</p></main></body></html>';
function androidCallbackLanding(request, url) {
  // Reserve callback-like aliases too: never send their code to the SPA fallback.
  let path = url.pathname;
  for (let i = 0; i < 4 && path.includes('%'); i++) {
    try { const next = decodeURIComponent(path); if (next === path) break; path = next; } catch { break; }
  }
  if (path !== ANDROID_CALLBACK_PATH && !path.startsWith(ANDROID_CALLBACK_PATH + '/')) return null;
  const headers = {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
    'Content-Security-Policy': "default-src 'none'; script-src 'none'; style-src 'none'; img-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  };
  const canonical = url.origin === 'https://cardstashy.com' && url.pathname === ANDROID_CALLBACK_PATH;
  if (!canonical) return new Response(request.method === 'HEAD' ? null : 'Not found.', { status: 404, headers });
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed.', { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  return new Response(request.method === 'HEAD' ? null : ANDROID_CALLBACK_HTML, { status: 200, headers });
}

// Preserve all legacy web paths except the explicitly required signed-in AI POST.
export default {
  ...handlers,
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if(url.pathname==='/api/releases/current'&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:JSON.stringify({...RELEASE,nativeTest:nativeTestInfo()}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}});

    const callback = androidCallbackLanding(request, url);
    if (callback) return callback;
    if (url.pathname === ANDROID_BETA.href) { const apk = await androidBetaDownload(request, env); if (apk) return apk; }
    if (url.pathname === ANDROID_NATIVE_TEST.href) { const apk = await androidBetaDownload(request, env, ANDROID_NATIVE_TEST); if (apk) return apk; }
    // A client that cached the previous release verifies that build's original hash.
    if (url.pathname === PREVIOUS_NATIVE_TEST.href) { const apk = await androidBetaDownload(request, env, PREVIOUS_NATIVE_TEST); if (apk) return apk; }
    // Only a file that no longer exists reaches the Worker: an older APK link goes to the current one.
    if ((request.method === 'GET' || request.method === 'HEAD') && ANDROID_BETA_OLD_APK.test(url.pathname) && url.pathname !== ANDROID_BETA.href)
      return new Response(null, { status: 302, headers: { Location: ANDROID_BETA.href, 'Cache-Control': 'no-store' } });
    const native = request.headers.get('Origin') === NATIVE_ORIGIN;
    const aiPost = request.method === 'POST' && /^\/api\/ai\/(?:ask|deck-review|matchup|identify-card)$/.test(url.pathname);
    if (!native && !aiPost) return handlers.fetch(request, env, ctx);
    let verifyBearer;
    if (aiPost) {
      try { verifyBearer = createSupabaseBearerVerifier({ url: env.SUPABASE_URL || SUPABASE.url, key: env.SUPABASE_ANON_KEY || SUPABASE.key, fetcher: fetch }); } catch {}
    }
    const admission = await checkNativeBackendRequest(request, { verifyBearer });
    if (!admission.allowed) return admission.response;
    if (admission.route?.play) {
      try { return withNativeResponseHeaders(await proxyForgePlayRequest(admission.request, env), admission); }
      finally { releaseNativeAdmission(admission.request); }
    }
    try { return withNativeResponseHeaders(await handlers.fetch(request, env, ctx), admission); }
    finally { releaseNativeAdmission(request); }
  },
};
