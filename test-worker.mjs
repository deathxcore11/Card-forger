// The Worker's /api/meta/mtg route with every source stubbed: Magic Online and MTGTop8 work
// without a key; TopDeck covers the rest when TOPDECK_KEY is set. Cache, outages, bad formats.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

// Preview build settings are explicit and isolated, not copied credentials or
// production resource identifiers. Launch limits (owner's choice, 7 Dec 2026):
// 20 new condition-price cards a day per player, 600 a day and 12,000 a month in
// total; request caps are a backstop at twice that, since a cold card takes two.
{
  const config=JSON.parse(readFileSync(new URL('./wrangler.jsonc',import.meta.url),'utf8').replace(/^\s*\/\/.*$/gm,''));
  assert.equal(config.name,'cardforge2');
  assert.deepEqual(config.vars,{TCGPLAYER_WEB_TEST:'true',AI_LIMITS_ENABLED:'false',CONDITION_OWNER_ID:'94ea20a0-f250-4815-8391-de48dd14df98',CONDITION_DAILY_LIMIT:'1200',CONDITION_MONTHLY_LIMIT:'24000',CONDITION_MINUTE_LIMIT:'8',CONDITION_CARD_DAILY_LIMIT:'600',CONDITION_CARD_MONTHLY_LIMIT:'12000',CONDITION_PLAYER_DAILY_LIMIT:'20'});
  assert.deepEqual(Object.keys(config.previews).sort(),['durable_objects','vars']);
  const {CONDITION_OWNER_ID,...publicCaps}=config.vars;
  assert.deepEqual(config.previews.vars,publicCaps,'Preview does not gain the production owner exemption');
  assert.deepEqual(config.previews.durable_objects,config.durable_objects);
  for(const binding of config.previews.durable_objects.bindings)assert.deepEqual(Object.keys(binding).sort(),['class_name','name'],'no production script or namespace identifier is shared');
  console.log('PASS: explicit preview config preserves owner quotas and uses only isolated same-Worker Durable Objects, no credentials.');
}

const store = new Map();
globalThis.caches = { default: { match: async (r) => store.get(r.url)?.clone(), put: async (r, res) => void store.set(r.url, res.clone()) } };
let calls = { topdeck: 0, mtgo: 0, edh: 0, exports: 0 },
  down = false,
  edhRefused = false,
  lastBody = null;
const day = new Date().toISOString().slice(0, 10);
const mtgoEvent = JSON.stringify({ event_id: "1", description: "Pioneer Challenge 32", starttime: day + " 15:00:00.0", type: "TOURNAMENT", site_name: "pioneer-challenge-32-" + day + "1", player_count: { players: "60" }, standings: [{ loginid: "7", rank: "1" }], final_rank: [{ loginid: "7", rank: "1" }], winloss: [{ loginid: "7", wins: "7", losses: "1" }], decklists: [{ loginid: "7", player: "Ana", main_deck: [{ qty: "4", card_attributes: { card_name: "Thoughtseize", card_type: "SORCRY" } }, { qty: "4", card_attributes: { card_name: "Fable of the Mirror-Breaker", card_type: "ENCHMT" } }, { qty: "20", card_attributes: { card_name: "Swamp", card_type: "LAND  " } }], sideboard_deck: [] }] });
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.startsWith("https://topdeck.gg/")) {
    calls.topdeck++;
    lastBody = JSON.parse(init.body);
    assert.equal(init.headers.Authorization, "test-key", "the key goes in the Authorization header");
    if (down) return new Response("{}", { status: 500 });
    return new Response(JSON.stringify([{ TID: "t1", tournamentName: "Highlander Weekly", startDate: 1760000000, topCut: 8, standings: [{ name: "A", standing: 1, archetype: "Jeskai Control", decklist: "~~Mainboard~~\n1 Counterspell" }] }]));
  }
  if (url === "https://www.mtgo.com/decklists") {
    calls.mtgo++;
    if (down) return new Response("", { status: 503 });
    return new Response(`<a href="/decklist/pioneer-challenge-32-${day}1">x</a>`);
  }
  if (url.startsWith("https://www.mtgo.com/decklist/")) return new Response(`<script>window.MTGO.decklists.data = ${mtgoEvent};\n</script>`);
  if (url === "https://api.scryfall.com/catalog/card-names") return new Response(JSON.stringify({ data: ["Sol Ring", "Lim-D\u00fbl's Vault", "Island"] }), { headers: { "Content-Type": "application/json" } });
  if (url.startsWith("https://www.mtgtop8.com/")) {
    // Latin-1 pages, as MTGTop8 sends them.
    const latin1 = (text, type = "text/html; charset=ISO-8859-1") => new Response(new Uint8Array([...text].map((c) => c.charCodeAt(0))), { headers: { "Content-Type": type } });
    const dmy = day.slice(8, 10) + "/" + day.slice(5, 7) + "/" + day.slice(2, 4);
    if (url === "https://www.mtgtop8.com/format?f=cEDH") {
      calls.edh++;
      if (edhRefused) return new Response("<html>Just a moment...</html>", { status: 403, headers: { "Content-Type": "text/html" } });
      return latin1(`<tr class=hover_tr><td width=70% class=S14><a href=event?e=7&f=cEDH>cEDH Open Palacio de Red\xf3n</a></td><td><img src=/graph/bigstar.png height=20></td><td align=right width=12% class=S12>${dmy}</td></tr><tr class=hover_tr><td><a href=event?e=8&f=cEDH>Bracket 3 Commander Tournament</a></td><td><img src=/graph/star.png></td><td class=S12>${dmy}</td></tr>`);
    }
    if (url === "https://www.mtgtop8.com/event?e=7&f=cEDH")
      return latin1(`<div>64 players - ${dmy}</div>Source: <a target=_blank href=https://topdeck.gg/event/cedh-open>topdeck.gg</a><div style="width:42px;" align=center class=S14>1</div><a href=?e=7&d=70&f=cEDH>Kinnan</a><a class=player href=search?player=P>P</a><div style="width:42px;" align=center class=S14>2</div><a href=?e=7&d=71&f=cEDH>Broken</a><div style="width:42px;" align=center class=S14>5-8</div><a href=?e=7&d=72&f=cEDH>Not fetched</a>`);
    if (url === "https://www.mtgtop8.com/mtgo?d=70") {
      calls.exports++;
      return latin1("1 Lim-Dul's Vault\r\n1 Island\r\n97 Forest\r\n\r\nSideboard\r\n1 Kinnan, Bonder Prodigy\r\n", "text/plain;charset=ISO-8859-1");
    }
    if (url === "https://www.mtgtop8.com/mtgo?d=71") return latin1("1 Sol Ring\r\n", "text/plain;charset=ISO-8859-1");
  }
  throw Error("unexpected " + url);
};
const worker = (await import("./worker.js")).default;
const ctx = { waitUntil: (p) => p };
const get = (path, env) => worker.fetch(new Request("https://site.test" + path), env, ctx);
const noKey = { ASSETS: { fetch: () => new Response("asset") } },
  env = { ...noKey, TOPDECK_KEY: "test-key" };

// No key needed for Magic Online formats or Commander.
let d = await (await get("/api/meta/mtg?format=Pioneer", noKey)).json();
assert.equal(d.source, "Magic Online (official decklists)");
assert.equal(d.decks[0].place, "1st");
assert.equal(d.decks[0].record, "7-1");
assert.match(d.decks[0].name, /Fable of the Mirror-Breaker|Thoughtseize/, "named by its key cards");
assert.ok(d.decks[0].main.find((r) => r.name === "Swamp").land);
d = await (await get("/api/meta/mtg?format=EDH", noKey)).json();
assert.equal(d.source, "MTGTop8 (competitive Commander)");
assert.equal(d.archetypes[0].name, "Kinnan, Bonder Prodigy");
assert.equal(d.decks.length, 1, "a list that is not a legal 100-card Commander deck is left out, not guessed");
assert.equal(d.decks[0].commander, "Kinnan, Bonder Prodigy");
assert.equal(d.decks[0].event, "cEDH Open Palacio de Red\u00f3n", "Latin-1 pages are decoded");
assert.deepEqual([d.decks[0].place, d.decks[0].players, d.decks[0].player], ["1st", 64, "P"]);
assert.equal(d.decks[0].url, "https://www.mtgtop8.com/event?e=7&d=70&f=cEDH");
assert.deepEqual([d.coverage.events, d.coverage.topSlots, d.coverage.withList, d.coverage.missing], [1, 2, 1, 1], "precon-bracket events are skipped; only the top four are fetched");
assert.ok(!d.decks[0].main.some((r) => r.name === "Kinnan, Bonder Prodigy"), "the commander isn't counted twice");
assert.ok(d.decks[0].main.find((r) => r.name === "Forest").land);
assert.ok(d.decks[0].main.some((r) => r.name === "Lim-D\u00fbl's Vault"), "accents MTGTop8 drops are restored from the real card names");
await new Promise((res) => setTimeout(res, 10));
await get("/api/meta/mtg?format=Pioneer", noKey);
assert.equal(calls.mtgo, 1, "second request is served from cache");

// Formats only TopDeck covers need the key.
let r = await get("/api/meta/mtg?format=Canadian%20Highlander", noKey);
assert.equal(r.status, 503);
assert.equal((await r.json()).error, "not_configured");
r = await get("/api/meta/mtg?format=Canadian%20Highlander&days=30", env);
assert.equal(r.status, 200);
assert.equal((await r.json()).decks[0].name, "Jeskai Control");
assert.deepEqual([lastBody.game, lastBody.format, lastBody.last, lastBody.participantMin], ["Magic: The Gathering", "Canadian Highlander", 30, 16]);

// Outage: the last good result is served, marked stale.
for (const k of [...store.keys()]) if (k.includes("/fresh/")) store.delete(k);
down = true;
d = await (await get("/api/meta/mtg?format=Pioneer", noKey)).json();
assert.equal(d.stale, true);
assert.equal(d.decks.length, 1, "keeps showing the last good data during an outage");
down = false;

// A deck list is fetched once: the next refresh reads it from the cache.
for (const k of [...store.keys()]) if (k.includes("/fresh/")) store.delete(k);
await get("/api/meta/mtg?format=EDH", noKey);
assert.equal(calls.exports, 1, "published lists are cached, not fetched again");

// A bot check or outage at MTGTop8 is an outage, not an empty month: the last good lists stay.
for (const k of [...store.keys()]) if (k.includes("/fresh/")) store.delete(k);
edhRefused = true;
d = await (await get("/api/meta/mtg?format=EDH", noKey)).json();
assert.equal(d.stale, true);
assert.equal(d.decks[0].commander, "Kinnan, Bonder Prodigy");
edhRefused = false;

assert.equal((await get("/api/meta/mtg?format=Bogus", env)).status, 400);
assert.equal((await get("/api/meta/mtg/coverage", noKey)).status, 503, "the TopDeck coverage report needs the key");
assert.equal(await get("/index.html", env).then((x) => x.text()), "asset", "other paths still serve the site");
console.log("PASS: Worker Magic meta — Magic Online and MTGTop8 without a key, TopDeck fallback with it, cache, stale fallback, format check.");

// Google Lens upload goes through the Worker (Lens rejects cross-site posts).
{
  const { lensUpload } = await import("./worker.js");
  const url = new URL("https://app.example/api/lens");
  const req = (h = {}, body = new Uint8Array([1, 2, 3])) => new Request(url, { method: "POST", body, headers: { "Content-Type": "image/jpeg", ...h } });
  const fakeOk = async (u, o) => { assert.equal(u, "https://lens.google.com/v3/upload?hl=en"); assert.ok(o.body.get("encoded_image")); return new Response(null, { status: 303, headers: { Location: "https://www.google.com/search?vsrid=x&udm=26" } }); };
  assert.equal((await (await lensUpload(req({ Origin: "https://app.example" }), url, fakeOk)).json()).url, "https://www.google.com/search?vsrid=x&udm=26");
  assert.equal((await lensUpload(req({ Origin: "https://evil.example" }), url, fakeOk)).status, 403);
  assert.equal((await lensUpload(req({ "Content-Type": "text/plain" }), url, fakeOk)).status, 415);
  assert.equal((await lensUpload(req(), url, async () => new Response("no", { status: 403 }))).status, 502);
  assert.equal((await lensUpload(req(), url, async () => new Response(null, { status: 302, headers: { Location: "https://evil.example/" } }))).status, 502);
  console.log("PASS: Lens upload proxy — same-site only, images only, Google links only.");
}

// Android app link file: 404 until an app is registered, then the Digital Asset Links format.
{
  const { assetLinks } = await import("./worker.js");
  assert.equal(assetLinks([]).status, 404);
  const r = assetLinks([{ package: "dev.cardstashy.app", sha256: ["AA:BB"] }]);
  const j = await r.json();
  assert.equal(j[0].target.package_name, "dev.cardstashy.app");
  assert.deepEqual(j[0].target.sha256_cert_fingerprints, ["AA:BB"]);
  assert.deepEqual(j[0].relation, ["delegate_permission/common.handle_all_urls"]);
  console.log("PASS: Android asset links file.");
}

// Deck colours are worked out on the server and sent with the feed, so "best red deck" on a phone needs no card lookups.
// Seen 13 Nov 2026: the app loaded every card of every deck to learn colours, and sat on "Looking…" on a slow connection.
{
  const { addDeckColors } = await import("./worker.js");
  const C = { "lightning strike": ["R"], "monastery swiftspear": ["R"], "opt": ["U"], "stormchaser drake": ["U"], "fable of the mirror-breaker": ["R"] };
  let asked = [];
  const scry = async (url, init) => {
    assert.equal(url, "https://api.scryfall.com/cards/collection");
    const names = JSON.parse(init.body).identifiers.map((i) => i.name); asked.push(...names);
    return new Response(JSON.stringify({ data: names.filter((n) => C[n.toLowerCase()]).map((n) => ({ name: n === "Fable of the Mirror-Breaker" ? "Fable of the Mirror-Breaker // Reflection of Kiki-Jiki" : n, type_line: "Instant", colors: n.startsWith("Fable") ? undefined : C[n.toLowerCase()], card_faces: n.startsWith("Fable") ? [{ name: "Fable of the Mirror-Breaker", colors: ["R"] }, { name: "Reflection of Kiki-Jiki", colors: ["R"] }] : undefined })), not_found: names.filter((n) => !C[n.toLowerCase()]).map((name) => ({ name })) }));
  };
  const feed = () => ({ decks: [
    { key: "red", main: [{ name: "Lightning Strike", qty: 4 }, { name: "Monastery Swiftspear", qty: 4 }, { name: "Fable of the Mirror-Breaker", qty: 4 }, { name: "Mountain", qty: 20, land: true }] },
    { key: "izzet", main: [{ name: "Lightning Strike", qty: 4 }, { name: "Opt", qty: 4 }, { name: "Stormchaser Drake", qty: 4 }, { name: "Island", qty: 20, land: true }] },
    { key: "unknown", main: [{ name: "Card Nobody Knows", qty: 8 }, { name: "Opt", qty: 4 }] },
  ] });
  let d = await addDeckColors(feed(), scry);
  assert.deepEqual(d.decks.map((x) => x.colors), ["r", "ur", undefined], "mono-red, blue-red, and no colours claimed for a deck whose cards are mostly unknown");
  assert.ok(!asked.includes("Mountain") && !asked.includes("Island"), "lands are not looked up");
  const first = asked.length; asked = [];
  d = await addDeckColors(feed(), scry);
  assert.equal(asked.length, 0, "a card's colours are asked for once (" + first + " names the first time), then kept");
  assert.deepEqual(d.decks.map((x) => x.colors), ["r", "ur", undefined]);
  // The card database is down: the feed still goes out, without colours, and the app falls back to its own lookup.
  store.clear();
  d = await addDeckColors(feed(), async () => new Response("", { status: 503 }));
  assert.deepEqual(d.decks.map((x) => x.colors), [undefined, undefined, undefined]);
  console.log("PASS: deck colours are added to the tournament feed on the server, cached, and left out when unknown.");
}

// A data centre with nothing cached answers from the shared saved feed at once: it never rebuilds the feed while a phone waits.
// Seen 13 Nov 2026 on the live site: 16, 34 and 62 seconds for the first request of a format, then under a second.
{
  const { DailyCards } = await import("./daily-card-route.js");
  const map = new Map(), object = new DailyCards({ storage: { get: async (k) => Array.isArray(k) ? new Map(k.filter((x) => map.has(x)).map((x) => [x, map.get(x)])) : map.get(k), put: async (k, v) => { if (typeof k === "object") for (const [x, y] of Object.entries(k)) map.set(x, y); else map.set(k, v); }, delete: async (k) => { for (const x of [].concat(k)) map.delete(x); }, getAlarm: async () => null, setAlarm: async () => {} } });
  const names = [], envS = { DAILY_CARDS: { idFromName: (n) => (names.push(n), n), get: () => ({ fetch: (url, init) => object.fetch(new Request(url, init)) }) } };
  const get = () => worker.fetch(new Request("https://x/api/meta/mtg?format=Pioneer&days=30"), envS, { waitUntil: (p) => p });
  store.clear(); calls.mtgo = 0;
  const a = await (await get()).json();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(calls.mtgo, 1, "the first request ever builds the feed");
  assert.ok(map.has("feed:mtg:Pioneer:30"), "and saves it where every data centre can read it");
  assert.deepEqual([...new Set(names)], ["shared-feeds-v1"], "in its own instance, apart from the daily cards");
  assert.ok(map.get("feed:mtg:Pioneer:30").parts >= 1 && [...map.keys()].filter((k) => k.startsWith("feed:mtg:Pioneer:30:")).every((k) => map.get(k).length <= 30000), "in pieces no larger than one stored value may be");
  assert.equal(map.get("days:mtg:Pioneer:30").length, 1, "and one line for today is kept for the feed's history");
  assert.equal(a.history.start, new Date().toISOString().slice(0, 10)); assert.deepEqual(a.history.days, [], "on the first day there is no earlier day to compare with");
  store.clear(); // another data centre: its own cache is empty
  down = true; // and the tournament site cannot even be reached
  const b = await (await get()).json();
  assert.equal(calls.mtgo, 1, "no rebuild while a phone waits");
  assert.equal(b.decks.length, a.decks.length); assert.equal(b.fetchedAt, a.fetchedAt); assert.ok(!b.stale);
  down = false;
  // A visitor cannot write or read the store through the daily-card address.
  const { dailyCardRoute } = await import("./daily-card-route.js");
  const r = await dailyCardRoute(new Request("https://cardstashy.com/api/daily-card?game=mtg&feed=mtg:Pioneer:30", { method: "PUT", body: "{}" }), envS);
  assert.equal(r.status, 405);
  // The feed's memory: one line a day, and the days a phone compares with. A day that was not saved is not invented.
  const { feedHistory } = await import("./daily-card-route.js");
  const arch = (...rows) => ({ archetypes: rows.map(([name, share]) => ({ name, share })) });
  let h = feedHistory(null, arch(["Izzet Prowess", 0.1]), "2026-11-01");
  assert.deepEqual(h, { days: [{ day: "2026-11-01", shares: { "Izzet Prowess": 0.1 } }], history: { start: "2026-11-01", today: "2026-11-01", days: [] } });
  h = feedHistory(h.days, arch(["Izzet Prowess", 0.12]), "2026-11-05");
  h = feedHistory(h.days, arch(["Izzet Prowess", 0.14]), "2026-11-06");
  h = feedHistory(h.days, arch(["Izzet Prowess", 0.2], ["Mono-Red Aggro", 0.05]), "2026-11-13");
  assert.deepEqual(h.history.days.map((d) => d.day), ["2026-11-01", "2026-11-06"], "the first saved day, and the saved day at or before a week ago");
  assert.equal(feedHistory(h.days, arch(["Izzet Prowess", 0.21]), "2026-11-13").days.length, 4, "the same day saved twice is one line");
  assert.equal(b.history?.start, a.history.start, "the saved copy carries the history too");
  console.log("PASS: a finished tournament feed is shared by every data centre; a cold one answers without rebuilding, and it remembers one line a day.");
}
