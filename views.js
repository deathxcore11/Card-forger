import {warChestMarkup,chestResume,CHEST_ICON} from './war-chest.js';
import {deckViewer,deckCardAttrs,deckShell} from './deck-viewer.js';
import {discoverCardMarkup,artistCredit} from './card-discovery.js';
import {versionsMarkup} from './release-status.js';
import {mtgWikiPageMarkup,mtgWikiCredit} from './mtg-wiki-ui.js';
import {setAtmosphere,packButton} from './set-experience.js';
import {motionTiltOn} from './mobile-tilt.js';
import {priceOriginBadge,priceOriginNote} from './price-origin.js';
import {browseSets,setBrowserControls,setBrowserRows,setBrowserDetail} from './set-browser.js';
import {magicOwnedCard,magicOwnedPicture,anyPrintingTag,ANY_ART,ANY_SPOKEN} from './magic-owned-detail.js';
import {myPrintingPrice} from './mtg-tcgprice.js';
import {renderMagicMatchups} from './magic-matchups-ui.js';
import {buildMatchupPlan} from './matchup-plan.js';
import {themeSettings,settingsTabs,normalizeSettingsTab,normalizeTheme,readTheme} from './settings-theme.js';
import {GRID_SIZES,normalizeGridSize,readGridSize,readGridPinch} from './grid-settings.js';
import {cHead,cSwitch,cLevel,cChoice,cGo,cOpen,cSection} from './console-settings.js';
import {valuePageOverview,valueTopLots,valuePageAttrs} from './value-page.js';
import {finishEffectsOn} from './finish-preview.js';
import {finishAttrs,finishPreview} from './finish-preview.js';
import {deckBoxMarkup} from './deck-box.js';
import {detailSetSummary,detailOwnedSummary,miniPrintingMarkup} from './card-detail-extras.js';
import {passwordField,passwordRules} from './auth-form.js';
import {detailOwnedGroups} from './quick-quantity.js';
import {profileArt,profileAvatar,profilePhotoControl} from './profile-art.js';
import {infoPanel} from './app-info.js';
import {buyContext,compactPriceSummary,selectedFinish,detailTabs,detailPanel} from "./pricing-presentation.js";
import { homeValue, homeEdition, homeDeckShelf } from "./home-ui.js";
import {interactiveRules} from './rule-learning.js';
import {brandMark,brandStaticMark} from './brand.js';
import {conditionBadge,conditionValue} from './condition-value.js';
import { coachModel } from './ai-review.js';
import { rankPairs } from "./pairing.js";
import { APP_VERSION } from "./config.js";
import { matchupsTab, fieldStore, computeMatchups } from "./matchups-ui.js";
import { profileOf, simulateMatchup, gamePlan, recordOf, blend, listSig, forList, simulatePod, podProfile, trustedSim, matchupBlock, canBorrowResults } from "./matchup.js";
import { mtgConstructedPower } from "./deckpower.js";
import { isCommanderLike } from "./formats.js";
import { mtgMetaKey } from "./power.js";
import { scoutingRows, competitiveScore, competitiveTier } from "./scouting.js";
import {buildOverlay} from "./build-overlay.js";
import { tierCardHtml } from "./tier-card.js";
import { atLeastOne } from "./deckaudit.js";
import {budgetComparisonHtml} from './deck-optimizer.js';
import {effectText,ruleCardContext} from './rule-dex.js';
import {collectionSortControls,compareCollectionRows} from "./collection-sort.js";
import { hapticsOn } from "./feel.js";
import { audioSettings } from "./audio.js";
import { tradePanel } from "./trade.js";
import { skeletonGrid, cardBleed, savedStamp } from "./ui.js";
import { pickBanner, bannerHead } from "./collection-banner.js";
import { searchFanMarkup } from "./search-fan.js";
import { trackedQuote, priceHistoryHtml, alertsPanel, alertStatus } from "./pricehist.js";
import { installNudge, installCardMarkup } from "./install.js";
import {knownSetCount,setRowContent,setYearSections,setProgressMarkup,setCardFacets,filterSortSetCards} from './set-list-ui.js';
import { worksWith, watchOuts, loadMtgSynergy } from "./mtg-synergy.js";
import { playGuide, playedAlongside, guideHtml, cardRules } from "./guide.js";
import { ICON, actionIcon, labelIcon } from "./icons.js";
import { searchEmblem } from "./home-search.js";
import { tierOf, tierAttrs, tierStyle, tierGem } from "./tier.js";
import { emblemChips, rowEmblem, hasEmblem, impactScore, tradeAdvice, tradeAdviceHtml, deckEmblems, deckEmblemHtml, cardMetaUsage, cardMetaTab, hasCardMeta } from "./importance.js";
import { tileChrome } from "./tiles.js";
import {viewControl,selectionControl,selectionMark,selectionTray,historyPanel,quoteModel,priceOverview} from "./workbench-ui.js";
import { binderShelf } from "./binders.js";
// Screen renderers. Each returns HTML for #content; interaction is wired by
// data-act / data-change / data-input attributes handled centrally in app.js.
import { metaState, MTG_META_FORMATS, DEFAULT_MTG_META_FORMAT, allCachedMeta } from "./meta.js";
import { mtgPower, powerPanel, powerChip, powerEligibility, shownPower, powerReadiness, powerPageHtml } from "./power.js";
import { factBox, overviewFacts } from "./facts.js";
import { ensureTcgPrices } from "./mtg-tcgprice.js";
import { S, meta, inv, deckById, currentDeck, priceOf } from "./store.js";
import { searchAnswerMarkup } from "./answer-state.js";
import {
  esc, safeHref, usd, pct, signed, art, cardImage, img, manaCost, colorDots, segmented,
  options, bar, ring, curveChart, empty, setBadge, referencePrintingPills, sym, symbolText, setIconUrl,
} from "./ui.js";
import {
  cardKey as key, sumQty, rulesText, typeText, isLand, validateDeck,
  atLeastLands, aggregateCards, commanderEligible, isBasic, cardPrice, namePrice, inventory, inCommandZone,
} from "./core.js";
import { deckComparison, comparisonTotals } from "./deck-flow.js";
import { printingState } from "./confidence.js";
import { complexity } from "./planner.js";
import {
  engineProfile, engineRoles, goldfish, scoreGrade, diffCards, deckValue,
  collectionValue, lotPrice, lotValuation, swapImpact, applySwapsToCards, cardSig,
} from "./insights.js";
import { bracketEstimate, manaBase, manaBaseExplanation, isOut, deckReview, explainSwap, podSpeed } from "./extras.js";
// Commander chips say the official bracket, as the real game does; other formats keep the meta Tier.
const deckBracket = (d) => { if (String(d?.format || "").toLowerCase() !== "commander") return null; try { const b = bracketEstimate(d, S.catalog)?.bracket; return Number.isInteger(b) ? b : null; } catch { return null; } };
import { buildability, rankBuildable } from "./share.js";
import { formatsFor } from "./builder.js";
import { gameBinders, gameSwitch, homeHero, homeToday, heroFor, quickTiles, randomTools, draftPath, nextCard, startHidden, savedSearches } from "./tcg.js";
import { FORMATS as ALL_FORMATS, formatOf, hasCommander, canLead, legalityIn, LEGALITY_WORD, sizeLabel } from "./formats.js";
import { cloudInfo, summarize, statusLabel } from "./cloud.js";
import { presenceShared } from "./play-presence.js";

/* ---------- shared deck math ---------- */

export function rowsFor(d) {
  return deckComparison(d, S.state.collection, S.state.decks, S.catalog).map((r) => ({
    ...r,
    price: priceOf(r.name),
  }));
}
export function totalsFor(d) {
  return comparisonTotals(rowsFor(d));
}
export function goldfishFor(d, cards = d.cards, tag = "") {
  const sig = d.id + "|" + tag + "|" + JSON.stringify(cards) + "|" + d.commander;
  if (!S.ui.gold.has(sig)) {
    if (S.ui.gold.size > 40) S.ui.gold.clear();
    S.ui.gold.set(sig, goldfish({ ...d, cards }, S.catalog));
  }
  return S.ui.gold.get(sig);
}
// Cover: the commander, else the first creature or planeswalker, else any spell; a land only when nothing else has art.
const coverRank = (c) => /\b(Creature|Planeswalker)\b/.test(c.type_line || "") ? 0 : /\bLand\b/.test(c.type_line || "") ? 2 : 1;
const coverOf = (d) => {
  const lead = meta(d.commander);
  if (lead && art(lead)) return art(lead);
  const pool = d.cards.map((c) => meta(c.name)).filter((c) => c && art(c));
  return art(pool.reduce((best, c) => (!best || coverRank(c) < coverRank(best) ? c : best), null));
};

export const deckArtwork = d => d && Array.isArray(d.cards) && d.cards.every(c=>c&&typeof c.name==='string') ? img(coverOf(d), '') : '';

/* ---------- Home ---------- */

export function home() {
  const st = S.state, value = collectionValue(st.collection, S.catalog, st.printings, st.decks);
  return `<section class="home-intro" data-home-overview="mtg">${homeHero("mtg")}<div class="home-intro-content">${homeToday("mtg")}<div class="home-overview home-value-overview">${homeValue({ game: "mtg", ...value, decks: st.decks.length, history: st.valueHistory, valueRoute: "#collection/value" })}</div>
  ${st.example ? `<div class="note warn">Example data is loaded. Reset it in Settings before adding real cards.</div>` : ""}
  ${homeDeckShelf("mtg", deck => ({ format: formatOf(deck).name, artHTML: coverOf(deck) ? img(coverOf(deck), '') : '' }))}
  </div></section>${quickTiles("mtg")}
  ${homeEdition("mtg")}`;
}

const glossary = () => `<details class="glossary"><summary>New to Commander? 60-second glossary</summary><dl>
    <dt>100 cards, one copy each</dt><dd>Your commander plus 99 others. Basic lands are the main exception to the one-copy rule.</dd>
    <dt>Color identity</dt><dd>Every card must fit inside your commander’s colors.</dd>
    <dt>Ramp · Draw · Removal</dt><dd>Extra mana, more cards, and answers to threats. Most decks want about 10 · 10 · 8 of them.</dd>
    <dt>Engine score</dt><dd>A 0–100 build-health check of those ingredients plus synergy and curve. It is not a win rate.</dd>
    <dt>Owned vs. deck</dt><dd>A deck is a plan. Your collection is what you physically own. Importing a deck never adds cards to your collection.</dd>
  </dl></details>`;

// Three steps for a new visitor; disappears once they have cards and a deck.
function mtgNext(d, copies) {
  if (!d && !copies)
    return nextCard({ title: "Add your collection", text: "Paste a list or upload a ManaBox, Moxfield, Archidekt or CSV export — or scan cards with your camera. Then CardStashy shows what you can build.", actions: `<button class="btn" data-act="importCollection">↥ Import a list</button><button class="btn ghost" data-act="go" data-to="#scan">▧ Scan</button><button class="btn ghost" data-act="loadExample">Explore an example</button>` });
  if (!d) return ""; // Discovery is the shared art-led section above.
  const t = totalsFor(d),
    f = formatOf(d),
    main = sumQty(d.cards),
    r = deckReview(d, S.catalog, S.state.collection, S.state.decks);
  return nextCard({
    eyebrow: "Continue your deck",
    title: esc(d.name),
    art: coverOf(d),
    stats: [[`${main}/${f.size}`, f.name], [`${t.missing}`, t.missing === 1 ? "missing copy" : "missing copies"], [`${usd(t.pricedGap, 0)}${t.unpriced ? "+" : ""}`, "to finish"], [r.length ? `${r.length}` : "✓", r.length ? "to review" : "reviewed"]],
    text: r.length ? `Next: ${esc(r[0].title)}` : t.missing ? "Nothing to review — get the missing copies to finish." : main < f.size ? `${((n) => `${n} slot${n === 1 ? "" : "s"}`)(f.size - main)} still open.` : "Complete. Playtest it or start another.",
    actions: `<button class="btn" data-act="go" data-to="#deck/${esc(d.id)}/cards">Open deck</button>${t.missing ? `<button class="btn ghost" data-act="go" data-to="#deck/${esc(d.id)}/shop">Shop missing</button>` : ""}`,
  });
}
function startPath() {
  const st = S.state,
    hasCards = st.collection.length > 0,
    hasDeck = st.decks.length > 0;
  if (hasCards && hasDeck) return "";
  const step = (n, done, title, text, actions) =>
    done
      ? `<li class="step done"><span class="step-n" aria-hidden="true">✓</span><div><b>${title}</b></div></li>`
      : `<li class="step"><span class="step-n" aria-hidden="true">${n}</span><div><b>${title}</b><p class="muted small">${text}</p><div class="actions wrap">${actions}</div></div></li>`;
  return `<section class="panel start"><div class="row between"><p class="eyebrow">Start here · about 5 minutes</p><button class="link small" data-act="hideStart" data-game="mtg">Hide</button></div><h2>Three steps to your first deck</h2><ol class="steps">
    ${step(1, hasCards, "Add the cards you own", "Paste a list or upload a ManaBox, Moxfield, Archidekt or CSV export. Or scan cards with your camera.", `<button class="btn small" data-act="importCollection">Add my cards</button>`)}
    ${step(2, hasDeck, "Pick a deck to aim for", "Import a list you like, start from a commander, or browse precons and shared decks to see what you can almost build.", `<button class="btn small" data-act="go" data-to="#decks/ideas">Find deck ideas</button>`)}
    ${step(3, false, "See what’s missing and what it costs", "Each deck shows what you own, what you need, the price to finish, and a review of anything off.", hasDeck ? `<button class="btn small" data-act="go" data-to="#deck/active/cards">Open my deck</button>` : `<span class="muted small">Unlocks after step 2.</span>`)}
  </ol><p class="foot">Everything is saved on this device. Export a backup in Settings any time.</p></section>`;
}

// A tournament-cache completion only refreshes noninteractive score leaves.
// Keep every containing deck button and unrelated Home control in place.
export function refreshDeckScores(root) {
  for (const node of root?.querySelectorAll?.('[data-deck-score]') || []) {
    if (node.isConnected === false) continue;
    const deck = deckById(node.dataset.deckScore);
    if (!deck) continue;
    const html = powerChip(mtgPower(deck),{tier:true,bracket:deckBracket(deck)});
    if (node.innerHTML !== html) node.innerHTML = html;
  }
}

// A small emblem per format family on the deck tile: crown for Commander, shield for the
// rotating formats, star for the eternal ones.
const FORMAT_EMBLEM={crown:'<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',shield:'<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z"/>',star:'<path d="M12 2l2.5 7.5H22l-6 4.5 2.5 7.5L12 17l-6.5 4.5L8 14 2 9.5h7.5z"/>'};
function formatEmblem(f){const k=f.commander?'crown':/standard|pioneer|alchemy|brawl/i.test(f.name)?'shield':'star';return `<svg class="format-emblem" viewBox="0 0 24 24" aria-hidden="true">${FORMAT_EMBLEM[k]}</svg>`;}

export function deckTile(d, wide = false, {playSelection = null} = {}) {
  // Owned and to-find cover the physical pool (main and sideboard share copies); no prices
  // on a deck tile. The size line counts the main deck against the format, like the deck page.
  const rows = rowsFor(d), t = comparisonTotals(rows), main = sumQty(d.cards), side = sumQty(d.side || []),
    cover = coverOf(d),
    commander = d.commander ? meta(d.commander) : null,
    target = formatOf(d).size,
    owned = t.copies ? t.covered / t.copies : 0;
  return `<button class="deck-tile ${wide ? "wide" : ""}" ${typeof playSelection==='boolean' ? `data-act="playSelectDeck" data-play-deck="${esc(d.id)}" aria-pressed="${playSelection}" aria-label="Select ${esc(d.name)}"` : `data-act="go" data-to="#deck/${esc(d.id)}"`}>
    <span class="tile-art">${img(cover, d.name)}</span>
    <span class="tile-shade"></span>
    <span class="tile-top"><span class="deck-format-stack"><span class="chip dark deck-format-emblem">${formatEmblem(formatOf(d))}${esc(formatOf(d).name)}</span>${deckBoxMarkup(d,{images:d.cards.slice(0,3).map(r=>cardImage(meta(r.name)))})}</span>${Array.isArray(commander?.color_identity) ? colorDots(commander) : ""}</span>
    <span class="tile-body">
      <b>${esc(d.name)}</b>
      <small>${esc(formatOf(d).commander ? d.commander || "No commander yet" : mtgPower(d).plan)} · ${main}/${target}${side ? ` · ${side} sideboard` : ""}</small>
      <span class="tile-stats"><span data-deck-score="${esc(d.id)}">${powerChip(mtgPower(d),{tier:true,bracket:deckBracket(d)})}</span><span class="tile-owned"><em>${Math.round(owned * 100)}%</em> owned</span><span class="tile-find">${t.missing ? `<em>${t.missing}</em> to find` : t.copies ? "Ready" : ""}</span></span>
      ${bar(owned, "thin")}
    </span>
  </button>`;
}

/* ---------- Search ---------- */

function searchFan() {
  const seen = new Set(), pool = [];
  for (const entry of S.state.collection) {
    const c = magicOwnedCard(entry, S.state.printings?.[entry.printingId]), src = c && cardImage(c);
    if (src && !seen.has(key(c.name))) { seen.add(key(c.name)); pool.push({ name: c.name, art: img(src, c.name) }); }
  }
  return searchFanMarkup(pool, "card");
}

const COLOR_ID = [["W", "White"], ["U", "Blue"], ["B", "Black"], ["R", "Red"], ["G", "Green"], ["WU", "Azorius WU"], ["UB", "Dimir UB"], ["BR", "Rakdos BR"], ["RG", "Gruul RG"], ["GW", "Selesnya GW"], ["WB", "Orzhov WB"], ["UR", "Izzet UR"], ["BG", "Golgari BG"], ["RW", "Boros RW"], ["GU", "Simic GU"], ["WUBRG", "All five"], ["C", "Colorless"]];
const MTG_SORTS = [["", "Best match"], ["name", "Name"], ["usdAsc", "Price: low to high"], ["usd", "Price: high to low"], ["released", "Newest"], ["cmc", "Mana value"], ["edhrec", "Most played (EDHREC)"], ["rarity", "Rarity"]];
// Every active filter as a removable chip, so nothing restricts results invisibly.
export function mtgFilterChips(f) {
  const L = (list, v) => (list.find((x) => x[0] === v) || [v, v])[1],
    chips = [];
  if (f.fits) chips.push(["fits", `Fits ${f.fits}`]);
  if (f.format) chips.push(["format", `Legal in ${ALL_FORMATS.find((x) => x.legality === f.format)?.name || f.format}`]);
  if (f.color) chips.push(["color", `Identity within ${L(COLOR_ID, f.color)}`]);
  if (f.cardColor) chips.push(["cardColor", `Color: ${{ W: "White", U: "Blue", B: "Black", R: "Red", G: "Green", M: "Multicolor", C: "Colorless" }[f.cardColor]}`]);
  if (f.type) chips.push(["type", f.type]);
  if (f.rarity) chips.push(["rarity", f.rarity[0].toUpperCase() + f.rarity.slice(1)]);
  if (f.mv) chips.push(["mv", `Mana value ${f.mv}`]);
  if (f.set) chips.push(["set", `Set ${f.set.toUpperCase()}`]);
  if (String(f.maxPrice ?? "").trim()) chips.push(["maxPrice", `At most ${usd(Number(f.maxPrice))}`]);
  if (f.own) chips.push(["own", f.own === "owned" ? "Owned" : "Not owned"]);
  if (f.sort) chips.push(["sort", `Sort: ${L(MTG_SORTS, f.sort)}`]);
  return chips;
}
export const chipRow = (chips, act, clearAct) =>
  chips.length ? `<div class="filter-chips" aria-label="Active filters">${chips.map(([k, l]) => `<button class="fchip" data-act="${act}" data-field="${esc(k)}" aria-label="Remove ${esc(l)}"><span class="fchip-label">${esc(l)}</span> <span aria-hidden="true">×</span></button>`).join("")}<button class="link small" data-act="${clearAct}">Clear all</button></div>` : "";
export const savedRow = (list, runAct, delAct) =>
  list.length ? `<div class="saved-searches"><span class="muted small">Saved:</span>${list.map((x, i) => `<span class="schip"><button data-act="${runAct}" data-i="${i}">${esc(x.label)}</button><button data-act="${delAct}" data-i="${i}" aria-label="Delete saved search ${esc(x.label)}">×</button></span>`).join("")}</div>` : "";

export function search() {
  const db = S.ui.db,
    f = db.filters,
    chips = mtgFilterChips(f),
    shown = db.results.filter((c) => (f.own === "owned" ? inv(c.name).owned > 0 : f.own === "missing" ? !inv(c.name).owned : true));
  return `<div class="page-head"><h1>Search cards</h1>${viewControl("mtg","search")}</div>
  <div class="searchbar search-query"><input id="dbTerm" type="search" data-suggest="mtg" value="${esc(db.term)}" placeholder="Name, set + number, or text" data-input="dbTerm" data-enter="dbSearch" aria-label="Search all cards" autocomplete="off" enterkeyhint="search"></div>${searchAnswerMarkup()}
  <div class="search-tools" aria-label="Search shortcuts"><button class="chip tool-chip" data-act="compareOpen" aria-label="Compare cards">${actionIcon("compare")}<span>Compare</span></button><button class="chip tool-chip" data-act="go" data-to="#sets" aria-label="Browse sets">${actionIcon("sets")}<span>Sets</span></button><button class="chip tool-chip" data-act="mtgWikiOpen" aria-label="Open Wiki">${actionIcon("wiki")}<span>Wiki</span></button><button class="chip tool-chip" data-act="dbRandom" aria-label="Random card">${actionIcon("random")}<span>Random</span></button></div>
  ${chipRow(chips, "dbChip", "dbClear")}
  ${savedRow(savedSearches("mtg"), "dbSaved", "dbSavedDel")}
  <details class="filters" id="magic-search-filters"><summary>${labelIcon("filter")}<span>Filters</span>${chips.length ? `<b class="filters-count">${chips.length}<span class="sr-only"> on</span></b>` : ""}<span class="filters-chev" aria-hidden="true">${actionIcon("chevron")}</span></summary>
    <p class="list-head">Color</p>
    <div class="filter-pips" role="group" aria-label="Card color">${[["W","White"],["U","Blue"],["B","Black"],["R","Red"],["G","Green"],["M","Multicolor"],["C","Colorless"]].map(([k,l])=>`<button class="filter-pip" data-act="dbColorChip" data-value="${k}" aria-pressed="${f.cardColor===k}" aria-label="${l}" title="${l}"><i class="pip pip-${k}">${k==="M"?"":k==="C"?"◇":""}</i></button>`).join("")}</div>
    <div class="grid2">
    <label>Sort<select data-change="dbFilter" data-field="sort">${options(MTG_SORTS, f.sort || "")}</select></label>
    <label>Type<select data-change="dbFilter" data-field="type">${options([["", "Any"], ...["creature", "instant", "sorcery", "artifact", "enchantment", "land", "planeswalker", "legendary creature"].map((x) => [x, x])], f.type)}</select></label>
    <label>Legal in<select data-change="dbFilter" data-field="format">${options([["", "Any format"], ...ALL_FORMATS.filter((x) => x.legality).map((x) => [x.legality, x.name])], f.format)}</select></label>
    <label>Max price $<input type="number" min="0" step="0.5" value="${esc(f.maxPrice)}" data-change="dbFilter" data-field="maxPrice" placeholder="Any"></label>
    <label class="span2">Show<select data-change="dbFilter" data-field="own">${options([["", "All cards"], ["owned", "Cards I own"], ["missing", "Cards I don’t own"]], f.own || "")}</select></label>
    </div>
    <details class="advanced" id="magic-search-advanced"><summary>Advanced</summary><div class="grid2">
    <label>Rarity<select data-change="dbFilter" data-field="rarity">${options([["", "Any"], ["common", "Common"], ["uncommon", "Uncommon"], ["rare", "Rare"], ["mythic", "Mythic"], ["special", "Special"]], f.rarity || "")}</select></label>
    <label>Mana value<select data-change="dbFilter" data-field="mv">${options([["", "Any"], ...["0", "1", "2", "3", "4", "5", "6", "7+"].map((x) => [x, x])], f.mv || "")}</select></label>
    <label title="Commander rules: every mana symbol on the card must be within these colors">Commander identity<select data-change="dbFilter" data-field="color">${options([["", "Any"], ...COLOR_ID], f.color)}</select></label>
    <label>Set code<input value="${esc(f.set || "")}" placeholder="e.g. FDN" maxlength="6" data-change="dbFilter" data-field="set" autocapitalize="characters"></label>
    </div><p class="foot">The search box also takes Scryfall syntax, e.g. <code>t:angel o:draw id&lt;=w</code>.</p></details>
  </details>
  ${db.results.length ? `<div class="row between"><span class="muted small">${db.total.toLocaleString()} card${db.total === 1 ? "" : "s"}${f.own ? ` · ${shown.length} ${f.own === "owned" ? "owned" : "not owned"} among loaded cards` : ""}</span><button class="link small" data-act="dbSave">☆ Save this search</button></div>` : ""}
  ${db.error ? `<div class="note warn">${esc(db.error)}</div>` : db.note && db.results.length ? `<p class="small muted">${esc(db.note)}</p>` : ""}
  ${f.own && db.results.length && !shown.length ? `<p class="small muted">None of the loaded cards are ${f.own === "owned" ? "in your collection" : "missing from your collection"}. ${db.next ? "Load more, or " : ""}<button class="link small" data-act="dbChip" data-field="own">show all</button>.</p>` : ""}
  ${db.busy && !db.results.length ? skeletonGrid() : ""}
  ${
    db.results.length
      ? `<div class="card-grid">${shown
          .map((c) => {
            const own = inv(c.name).owned;
            return `<button class="grid-card" ${finishAttrs('mtg',c,{})} data-act="card" data-name="${esc(c.name)}" ${tierAttrs(tierOf("mtg", c.rarity, c.prices?.usd ?? c.prices?.usd_foil))}>${img(cardImage(c), c.name, "card-img")}${tileChrome("mtg", c)}<span class="grid-meta"><span class="ellip">${esc(c.name)} ${setBadge(c)}</span><span>${usd(c.prices?.usd ?? c.prices?.usd_foil)}</span></span>${own ? `<span class="owned-badge">×${own}</span>` : ""}</button>`;
          })
          .join("")}</div>`
      : `${!db.term.trim() && !db.busy && !db.error ? searchFan() : ""}<div class="hints"><p class="muted small">Try:</p>${[["Cheap card draw", "o:\"draw a card\" usd<1"], ["Angels", "t:angel"], ["Red legends", "t:legendary t:creature id=r"], ["Token makers", "o:\"create\" o:token"]]
          .map(([l, q]) => `<button class="chip" data-act="dbTry" data-q="${esc(q)}">${esc(l)}</button>`)
          .join("")}</div>`
  }${db.next ? `<button class="btn ghost block" data-act="dbMore" ${db.busy ? "disabled" : ""}>${db.busy ? "Loading…" : db.error ? "Retry loading more" : "Load more"}</button>` : ""}`;
}

/* ---------- Card sheet ---------- */

const RARITY = { common: "Common", uncommon: "Uncommon", rare: "Rare", mythic: "Mythic", special: "Special", bonus: "Bonus" };
// Legality chips on a card: the common paper formats up front, everything else one tap away.
function deckLegalLine(c, deck) {
  const f = formatOf(deck),
    l = legalityIn(c, f);
  if (!l) return "";
  return `<p class="small deck-legal ${l === "legal" ? "ok-text" : l === "restricted" ? "warn-text" : "bad-text"}">${l === "legal" ? "✓" : l === "restricted" ? "▲" : "●"} ${esc(LEGALITY_WORD[l])} in ${esc(f.name)} <span class="muted">(${esc(deck.name)})</span>${l === "restricted" ? " — one copy only" : ""}</p>`;
}
const MAIN_LEGAL = ["standard", "pioneer", "modern", "legacy", "vintage", "pauper", "commander", "brawl"];

export const setIcon = (code, rarity = "common", size = 18) =>
  code
    ? `<span class="set-icon r-${esc(rarity || "common")}" style="--icon:url('${esc(setIconUrl(code))}');width:${size}px;height:${size}px" title="${esc(String(code).toUpperCase())} · ${esc(RARITY[rarity] || rarity || "")}" aria-hidden="true"></span>`
    : "";

const FINISH = { nonfoil: "Regular", foil: "Foil", etched: "Etched" };
const priceOfFinish = (p, f) => p?.prices?.[f === "nonfoil" ? "usd" : "usd_" + f] ?? null;
function facesOf(c) {
  return c.card_faces?.length && !c.oracle_text ? c.card_faces : [c];
}

// Tabs shared by every game's card page.
export const cardTabs = detailTabs;
export const cardPanel = detailPanel;

// Price sources Scryfall reports, per finish.
const MTG_SOURCES = [
  ["tcgplayer", "TCGplayer", "USD", { nonfoil: "usd", foil: "usd_foil", etched: "usd_etched" }],
  ["cardmarket", "Cardmarket", "EUR", { nonfoil: "eur", foil: "eur_foil" }],
  ["cardhoarder", "Cardhoarder (MTGO)", "TIX", { nonfoil: "tix" }],
];
const money = (v, cur) => (v === null || v === undefined || v === "" ? "—" : cur === "USD" ? usd(v) : cur === "EUR" ? "€" + Number(v).toFixed(2) : Number(v).toFixed(2) + " tix");

// The card's Play guide tab: what it does, when to play it, synergies and cards that pair well.
function mtgCardGuide(c, rulings = "", ruleLinks = "") {
  loadMtgSynergy();
  const g = playGuide("mtg", c),
    cache = S.ui.guide?.["mtg:" + c.name];
  return guideHtml("mtg", c, g, {
    alongside: playedAlongside("mtg", c, allCachedMeta()),
    alongsideAttrs: (x) => `data-act="card" data-name="${esc(x.name)}"`,
    alongsideName: (x) => x.name,
    worksWith: worksWith(c, { owned: (n) => inv(n).owned }),
    watch: watchOuts(c),
    complements: cache?.cards || [],
    complementsLoading: !cache || cache.loading,
    complementsNote: cache?.note || "",
    rules: cardRules("mtg", c),
    rulings,
    ruleLinks,
  });
}

// The card's Meta tab: where it's played, the decks that play it, and decks to build around it.
function mtgCardMeta(c) {
  const fmt = S.ui.mtgMeta?.format || DEFAULT_MTG_META_FORMAT,
    M = metaState("mtg:" + fmt),
    usage = cardMetaUsage("mtg", c),
    label = (MTG_META_FORMATS.find((f) => f[0] === fmt) || [fmt, fmt])[1],
    slug = c.name.toLowerCase().split(" // ")[0].replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return cardMetaTab("mtg", c, usage, {
    deckAttrs: (set, d) => `data-act="mtgProven" data-format="${esc(set.format)}" data-key="${esc(d.key)}"`,
    buildAttrs: `data-act="buildFrom" data-name="${esc(c.name)}"`,
    loadAttrs: M.data && Date.now() - M.at < 12 * 3600e3 ? "" : `data-act="cardMetaLoad" data-key="mtg:${esc(fmt)}"`,
    loadLabel: `Load ${label} tournament results`,
    busy: M.busy,
    extra: `<a class="btn ghost" href="https://edhrec.com/cards/${esc(slug)}" target="_blank" rel="noopener">Commander decks on EDHREC</a>`,
  }) + `<p class="foot">From the tournament results you’ve opened on Meta decks (${esc(usage.loaded.join(", ") || "none yet")}). Open other formats there to add them.</p>`;
}

// Play lens card actions: copies in the Play collection, add to a Play deck, start one, or get it.
// How the card shows up in current tournament lists (popularity, the deck that plays it most);
// tapping opens Play's Build a deck filtered to lists with the card. No prices.
function playMetaStats(play, name) {
  const rows = (play.meta?.(name) || []).slice(0, 3);
  if (!rows.length) return "";
  return `<div class="play-card-meta" role="group" aria-label="In current tournament lists">${rows.map((m) => `<button class="play-card-meta-row" data-act="playCardDecks" data-format="${esc(m.format)}" data-name="${esc(name)}" aria-label="${esc(m.format)}: in ${m.lists} of ${m.total} list${m.total === 1 ? "" : "s"}. Most played in ${esc(m.top)}. Find decks with it."><b>${Math.max(1, Math.round(m.share * 100))}%</b><span>${esc(m.format)}</span><small>${esc(m.top)}</small></button>`).join("")}</div>`;
}
// Builder open: add or take out copies of this card; Craft 1 to 4 copies with seals.
function playEditActions(play, name, shown, craftOnly = null) {
  const e = craftOnly === true ? null : play.edit, k = craftOnly === false ? null : play.craft?.(name, shown);
  if (!e && !k?.room) return "";
  const q = e ? e.qty(name) : 0;
  return `<div class="play-card-build">
    ${e ? `<div class="play-card-step" role="group" aria-label="Copies in ${esc(e.name)}"><button class="btn ghost" data-act="playEconStep" data-econ-card="${esc(name)}" data-econ-step="-1" ${q ? "" : "disabled"} aria-label="Take one out of the deck">−</button><b>${q} in deck</b><button class="btn" data-act="playEconStep" data-econ-card="${esc(name)}" data-econ-step="1" ${q >= e.copies ? "disabled" : ""} aria-label="Add one to the deck">+</button></div>` : ""}
    ${k?.room ? `<div class="play-card-craft" role="group" aria-label="Craft with ${esc(k.label)} seals">${Array.from({ length: k.room }, (_, i) => i + 1).map((n) => `<button class="pe-craft-n" data-act="playCraftCopies" data-name="${esc(name)}" data-card-id="${esc(k.id)}" data-n="${n}" ${n > k.seals ? "disabled" : ""} aria-label="Craft ${n} for ${n} ${esc(k.label)} seal${n > 1 ? "s" : ""}">${sealIconMini(k.seal)}<b>${n}</b></button>`).join("")}</div>` : ""}
  </div>`;
}
const SEAL_MINI = { c: ["#9aa1a9", "#5d636b"], u: ["#d9e3ea", "#7e8d99"], r: ["#f1cf7c", "#a77a23"], m: ["#f28a4b", "#a8381b"] };
const sealIconMini = (key) => { const [a, b] = SEAL_MINI[key] || SEAL_MINI.c; return `<svg class="pe-seal" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13.5" fill="${a}"/><circle cx="16" cy="16" r="8.4" fill="none" stroke="${b}" stroke-width="1.6"/><path d="M16 10.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="${b}"/></svg>`; };
// The card the Play card view shows, for "Use artwork" (app.js reads it back).
let playShown = null;
export const playShownCard = () => playShown;
// Play card view: Overview keeps your copies and decks; "Get it" (where Prices sits in the app)
// holds every way to get the card in Play: craft with seals, holo, its pack at the Merchant, its
// set, and the tournament decks that run it. Never real prices.
function playOwnLine(play, name, shown) {
  const n = Math.min(play.owned(name, shown), 4);
  return `<p class="play-card-own"><span class="pe-pips" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span><b>${n ? `${n} of 4 in your Play collection` : "Not in your Play collection yet"}</b></p>`;
}
// Secret Lair art styles you unlocked for this card: pick one for your copies, or the card's own art.
function playStyleRow(play, name, shown) {
  const st = play.styles?.(name, shown); if (!st) return "";
  const pick = (print, label, img, on) => `<button class="play-style${on ? " on" : ""}" data-act="playCardStyle" data-oracle="${esc(st.oracle)}" data-print="${esc(print)}" aria-pressed="${on}" aria-label="${esc(label)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="play-style-own">Own art</span>`}</button>`;
  return `<div class="play-styles" role="group" aria-label="Secret Lair art for your copies"><h3>Secret Lair art</h3><div class="play-style-row">${pick("", "Show the card's own art", "", !st.on)}${st.list.map((x, i) => pick(x.id, `Show Secret Lair art ${i + 1}${x.on ? ", in use" : ""}`, x.i, x.on)).join("")}</div></div>`;
}
function playCardActions(play, name, shown) {
  playShown = shown || null;
  const n = Math.min(play.owned(name, shown), 4), decks = play.decks || [];
  return `<section class="card-secondary-actions play-card-actions" aria-label="Play collection and deck actions">
    ${playOwnLine(play, name, shown)}
    ${playStyleRow(play, name, shown)}
    ${playEditActions(play, name, shown, false)}
    <div class="card-actions"><div class="ca-main">
      ${n < 4 ? `<button class="btn" data-act="cardTab" data-tab="get">${n ? "Get more copies" : "Get it"}</button>` : ""}
      ${decks.length ? `<details class="play-card-decks"><summary class="btn${n < 4 ? " ghost" : ""}">Add to deck</summary><div class="play-card-deck-list">${decks.map(d => `<button class="btn ghost small" data-act="playCardToDeck" data-econ-deck="${esc(d.id)}" data-name="${esc(name)}">${esc(d.name || "Untitled deck")}</button>`).join("")}</div>${n ? "" : `<p class="play-card-grey">Greyed in the deck until it is in your Trunk.</p>`}</details>` : ""}
      <button class="btn ghost" data-act="playCardNewDeck" data-name="${esc(name)}">New deck</button>
    </div></div></section>`;
}
function playGetPanel(play, name, shown) {
  const n = Math.min(play.owned(name, shown), 4), set = shown?.set || "";
  const st = n < 4 ? play.stamp?.(name, shown) : null;
  const stamp = (c, label, holo) => `<button class="btn${holo ? " ghost" : ""} play-stamp" data-act="playCardStamp" data-econ-card="${esc(st.id)}" data-holo="${holo ? 1 : 0}" ${st.seals >= c ? "" : "disabled"} aria-label="${esc(label)} for ${c} ${esc(st.rarity)} seal${c === 1 ? "" : "s"}, you have ${st.seals}">${label} · ${c} ${esc(st.rarity)} seal${c === 1 ? "" : "s"}</button>`;
  const holo = play.holo?.(name, shown);
  return `<section class="play-get" aria-label="Get this card in Play">
    ${playOwnLine(play, name, shown)}
    ${n < 4 ? `<div class="play-get-block"><h3>Craft with seals</h3>${play.craft?.(name, shown)?.room ? playEditActions(play, name, shown, true) : st ? stamp(1, "Stamp it", false) : `<p class="muted small">This printing can't be stamped. Try another printing on Overview.</p>`}</div>` : ""}
    ${(st?.canFoil || holo?.can) ? `<div class="play-get-block"><h3>Holo</h3>${st?.canFoil ? stamp(st.holoCost, "Stamp holo", true) : `<button class="btn ghost" data-act="playCardHolo" data-oracle="${esc(holo.oracle)}" ${holo.afford ? "" : "disabled"}>Make holo · ${holo.cost} ${esc(holo.seal)} seal${holo.cost === 1 ? "" : "s"}</button>`}</div>` : ""}
    ${set ? `<div class="play-get-block"><h3>Packs and precons</h3><div class="ca-main"><button class="btn${n < 4 ? "" : " ghost"}" data-act="playCardGet" data-name="${esc(name)}" data-code="${esc(set)}">Its pack at the Merchant</button><button class="btn ghost" data-act="playLensSet" data-code="${esc(set)}">See the whole set</button>${n < 4 ? `<button class="btn ghost" data-act="playCardPrecon" data-name="${esc(name)}" data-code="${esc(set)}">Find it in a precon</button>` : ""}</div></div>` : ""}
    ${(() => { const m = playMetaStats(play, name); return m ? `<div class="play-get-block"><h3>Decks that run it</h3>${m}</div>` : ""; })()}
  </section>`;
}

export function cardSheet(c, ctx = {}) {
  const name = c.name,
    shown = ctx.print || c, // the printing currently being looked at
    // Meta shows only for cards with meta data; Versions lives in Overview's printings strip.
    play = ctx.play || null, // Play lens: Play collection and decks, never prices (play-progression.md)
    tabList = [["overview", "Overview", "info"], ...(hasCardMeta("mtg", c) ? [["meta", "Meta", "trophy"]] : []), ["guide", "Play guide", "ideas"], ...(play ? [["get", "Get it", "bag"]] : [["prices", "Prices", "bag"]])],
    asked = ["legal", "rulings"].includes(ctx.tab) ? "guide" : ctx.tab, // Rules & legality now live in the Play guide; Trade tab retired
    tab = tabList.some(([id]) => id === asked) ? asked : "overview",
    i = inv(name),
    inDecks = (play ? play.decks : S.state.decks).filter((d) => (d.cards || []).some((x) => key(x.name) === key(name))),
    deck = ctx.deckId ? deckById(ctx.deckId) : null,
    row = deck?.cards.find((x) => key(x.name) === key(name)),
    roles = engineRoles(c),
    faces = facesOf(shown),
    face = ctx.face && faces[ctx.face] ? ctx.face : 0,
    imgFaces = shown.card_faces?.filter((f) => f.image_uris),
    image = cardImage(shown, "normal", face),
    // A placeholder scan (foreign printing shown in English with a banner, display commanders)
    // borrows the clean art of a printing with the same illustration for the hero.
    clean = shown.image_status === "placeholder" ? (ctx.prints || []).find((p) => p.illustration_id && p.illustration_id === shown.illustration_id && p.image_status === "highres_scan" && p.image_uris?.art_crop) : null,
    heroArt = (imgFaces?.length > 1 ? imgFaces[face]?.image_uris?.art_crop : null) || art(clean || shown),
    chosen = S.state.priceChoices?.[key(name)],
    prints = ctx.prints || null,
    src = MTG_SOURCES.find((x) => x[0] === (ctx.source || "tcgplayer")) || MTG_SOURCES[0];
  if (!play) ensureTcgPrices([shown]);
  const priceFinish = selectedFinish("mtg", shown, ctx.priceFinish);
  const readableText = `<div class="cs-readable">${discoverCardMarkup('mtg',shown)}
  ${faces
    .map(
      (f, n) => `<section class="cd-text effect-card mtg" data-rule-card-context="${esc(JSON.stringify(ruleCardContext('mtg',shown)))}">
      <p class="eyebrow effect-label">Spellcraft · Rules text</p>${faces.length > 1 ? `<div class="row between"><b>${esc(f.name)}</b>${manaCost(f)}</div><p class="type-line">${esc(f.type_line || "")}</p>` : ""}
      ${f.oracle_text ? `<div class="oracle">${effectText("mtg",f.oracle_text)}</div>` : ""}
      ${f.flavor_text ? `<blockquote class="flavor"><small class="eyebrow">Flavour</small>${esc(f.flavor_text)}</blockquote>` : ""}
      <div class="row between small muted">${f.power !== undefined && f.power !== null ? `<span class="pt">${esc(f.power)}/${esc(f.toughness)}</span>` : shown.loyalty && !n ? `<span class="pt">Loyalty ${esc(shown.loyalty)}</span>` : "<span></span>"}${artistCredit("mtg", f.artist || shown.artist)}</div>
    </section>`,
    )
    .join("")}
  ${!c.full ? `<p class="muted small center" id="cardLoading">${ctx.detailsError ? `${esc(ctx.detailsError)} <button class="link small" type="button" data-act="magicVersionsMore" ${ctx.detailsBusy ? "disabled" : ""}>Retry</button>` : "Loading flavor text and printings…"}</p>` : ""}
  <div class="card-rules-entry"><button type="button" class="chip" data-act="learnGame" data-game="mtg">Interactive rules · how to play →</button></div>
  </div>`;
  const overview = `
    <div class="cs-card">
      <div class="cd-art-stack"><div class="cd-img" ${finishAttrs('mtg',shown,ctx,'detail')}><button class="cd-zoom" data-hold-card="true" data-entry="${esc(ctx.entryId||ctx.entry||'')}" data-act="zoomCard" data-src="${esc(image || "")}" data-hi="${esc(imgFaces?.length > 1 ? imgFaces[face]?.image_uris?.png || "" : shown.image_uris?.png || "")}" data-art="${esc(heroArt || "")}" data-name="${esc(name)}" aria-label="Enlarge ${esc(name)}">${img(image, name, "card-img")}</button></div>${imgFaces?.length > 1 ? `<button class="btn ghost small block" data-act="flipFace">↻ Flip to ${esc(imgFaces[face ? 0 : 1].name)}</button>` : ""}${finishPreview('mtg',shown,ctx)}<button class="btn ghost small card-profile-photo" data-act="cardProfilePhoto" data-name="${esc(name)}">Use as profile photo</button>${miniPrintingMarkup({game:'mtg',card:shown,cards:ctx.prints||[],busy:ctx.printsBusy||ctx.detailsBusy,error:ctx.printsError})}</div>
      <div class="cs-card-side">${readableText}${play ? "" : alertStatus("mtg",trackedQuote("mtg",shown)?.id,name)}

        ${inDecks.length ? `<p class="small own-line">In ${inDecks.map((d) => esc(d.name)).join(", ")}</p>` : ""}
        ${deck ? deckLegalLine(c, deck) : ""}
    ${row ? `<div class="panel tight"><div class="row between"><b>In ${esc(deck.name)}</b><span class="stepper"><button data-act="deckQty" data-name="${esc(name)}" data-delta="-1" aria-label="One fewer">−</button><b>${row.qty}</b><button data-act="deckQty" data-name="${esc(name)}" data-delta="1" aria-label="One more">＋</button></span></div>${key(name) !== key(deck.commander) ? `<button class="link danger small" data-act="deckRemove" data-name="${esc(name)}">Remove from deck</button>` : ""}</div>` : ""}
    <div class="cs-secondary"><div class="chips">${roles.map((r) => `<span class="chip role-${r.toLowerCase()}">${r}</span>`).join("")}${c.edhrec_rank ? `<span class="chip">EDHREC #${Number(c.edhrec_rank).toLocaleString()}</span>` : ""}${c.reserved ? `<span class="chip">Reserved List</span>` : ""}${c.game_changer ? `<span class="chip warn">Game Changer</span>` : ""}</div>
    ${factBox(overviewFacts(c, prints), c.oracle_id || name)}
    <div class="links research"><span class="muted small">Research</span>
      <a href="${esc(safeHref(c.scryfall_uri || "https://scryfall.com/search?q=" + encodeURIComponent(name)))}" target="_blank" rel="noopener">Scryfall</a>
      <a href="https://edhrec.com/cards/${esc(name.toLowerCase().split(" // ")[0].replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))}" target="_blank" rel="noopener">EDHREC</a>
      ${play ? "" : `<button class="link" data-act="cardPriceJump" data-target="sellers">Where to buy ›</button>`}
    </div></div>
    ${play ? playCardActions(play, name, shown) : `<section class="card-secondary-actions" aria-label="Collection and deck actions">
        ${detailOwnedGroups('mtg',S.state.collection,c,{compact:true})}
    <div class="card-actions">
      <div class="ca-main"><button class="btn ghost wishlist-toggle" data-act="cardWishlist" data-game="mtg" data-name="${esc(name)}" aria-pressed="${S.state.wishlist.some(w=>key(w.name)===key(name))}">${S.state.wishlist.some(w=>key(w.name)===key(name))?'♥':'♡'} Wishlist</button></div>
      <div class="ca-more"><button class="btn ghost small" data-act="cardDeckPicker" data-game="mtg" data-name="${esc(name)}">Add to deck</button><button class="btn ghost small" data-act="compareFrom" data-name="${esc(name)}">⇄ Compare</button>${isLand(c) ? "" : `<button class="btn ghost small" data-act="buildFrom" data-name="${esc(name)}">⚒ Build decks</button>`}${ctx.random ? `<button class="btn ghost small" data-act="dbRandom">🎲 Another</button>` : ""}</div>
    </div>
    </section>`}</div></div>`;
  const pricesTab = `${priceOverview("mtg",shown,ctx,Object.entries(shown.purchase_uris||{}))}<details class="market-details"><summary>Market details · sources & finishes</summary>
    <div class="src-row" role="group" aria-label="Price source">${MTG_SOURCES.map(([id, label]) => `<button class="chip pick ${id === src[0] ? "on" : ""}" aria-pressed="${id === src[0]}" data-act="priceSource" data-src="${id}">${esc(label)}</button>`).join("")}</div>
    <div class="price-table" style="--cols:${Object.keys(src[3]).length}"><div class="pt-head"><span></span>${Object.keys(src[3]).map((f) => `<b class="${f}">${FINISH[f]}</b>`).join("")}</div>
      <div class="pt-row"><span class="pt-label">${esc(shown.set_name || "This printing")} <small class="muted">${esc((shown.set || "").toUpperCase())} #${esc(shown.collector_number || "?")}</small></span>${Object.values(src[3]).map((k) => `<span>${money(shown.prices?.[k], src[2])}</span>`).join("")}</div>
    </div>
    <p class="foot">${esc(src[1])} ${src[2] === "TIX" ? "price for Magic Online tickets" : "market estimate"} from Scryfall, updated daily${shown.checkedAt ? " · checked " + esc(new Date(shown.checkedAt).toLocaleDateString()) : ""}. Condition prices (NM, LP…) and stock are on the store’s page.</p>
    ${prints ? `<p class="small">${ctx.printsComplete ? "Across" : "Among"} ${prints.length} ${ctx.printsComplete ? "printings" : "loaded printings"}: <b class="ok-text">${usd(cheapest(prints))}</b> cheapest · <b>${usd(dearest(prints))}</b> priciest <button class="link small" data-act="magicPrintings">Compare all →</button></p>` : ""}
    ${chosen ? `<p class="small">Your shopping price: <b>${usd(chosen.price)}</b> · ${esc(chosen.label)}</p>` : ""}
    </details>`;
  const rulings = ctx.rulings
    ? ctx.rulings.length
      ? `<ul class="rulings">${ctx.rulings.map((r) => `<li><p>${symbolText(r.comment)}</p><small class="muted">${esc(r.source === "wotc" ? "Wizards of the Coast" : "Scryfall")} · ${esc(r.published_at || "")}</small></li>`).join("")}</ul>`
      : `<p class="muted small">No official rulings for this card.</p>`
    : `<p class="muted small" id="rulingsLoading">Loading official rulings…</p>`;
  const ruleLinks = `<button class="chip tool-chip" data-act="go" data-to="#rules">Banlists &amp; format rules</button><button class="chip tool-chip" data-act="mtgWikiOpen" data-wiki-topic="${esc(name)}">Explore this card in Wiki</button>`;
  return `<div class="sheet-head overlay">${S.ui.sheetBack ? `<button class="icon" data-act="sheetBack" aria-label="Back to deck idea">←</button>` : "<span></span>"}<button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
  ${heroArt ? cardBleed("mtg", (cls) => `<img${cls ? ` class="${cls}"` : ""} src="${esc(heroArt)}" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('.cs-bleed')?.remove()">`) : ""}
  <div class="cs-banner"><div class="cs-hero mtg">${img(heroArt, name, "cs-art")}<div class="cs-shade"></div></div>
  <div class="cs-title"><div><h2>${esc(name)}</h2><p class="type-line">${esc(faces[face]?.type_line || typeText(shown))} ${play ? `<span class="card-owned-summary">Play · ${Math.min(play.owned(name, c), 4)} of 4</span>` : detailOwnedSummary(i.owned)}</p></div>${manaCost(faces[face] || shown)}</div></div>
  ${cardTabs(tab, tabList)}
  <div class="cs-overview-head" data-overview-only ${tab === "overview" ? "" : "hidden"}>${emblemChips("mtg", c)}
  <div class="cs-meta">
    ${(()=>{const st=S.ui.set,info=S.ui.sets.list.find(s=>s.code===shown.set)||(st.code===shown.set?st.info:null);return detailSetSummary({action:shown.set?(play?`data-act="playLensSet" data-code="${esc(shown.set)}"`:`data-act="set" data-code="${esc(shown.set)}"`):'',identity:`${setIcon(shown.set, shown.rarity, 24)}<span><b>${esc(shown.set_name || (shown.set || "").toUpperCase())}${shown.set?' <span class="set-go">›</span>':''}</b><small>${esc((shown.set || "").toUpperCase())} #${esc(shown.collector_number || "?")} · ${esc(RARITY[shown.rarity] || shown.rarity || "")}${shown.released_at ? " · " + esc(shown.released_at.slice(0, 4)) : ""}</small></span>`,progress:play?(st.code===shown.set&&st.cards?.length?playSetProgress(shown.set,st.cards,play):play.setProgress?.(shown.set)||null):magicSetProgress(shown.set,info)});})()}
    ${play ? "" : compactPriceSummary("mtg",shown,buyContext("mtg",shown,{...ctx,priceFinish},S.state))}
  </div></div>
  ${cardPanel("overview", tab, overview)}
  ${tabList.some(([id]) => id === "meta") ? cardPanel("meta", tab, mtgCardMeta(c)) : ""}
  ${cardPanel("guide", tab, mtgCardGuide(c, rulings, ruleLinks))}
  ${play ? cardPanel("get", tab, playGetPanel(play, name, shown)) : cardPanel("prices", tab, pricesTab)}
  ${tab === "trade" && !play ? cardPanel("trade", tab, mtgTradePanel(name, shown, ctx)) : ""}`;
}

// Trade tab: fair swaps from your collection and wishlist (trade.js).
function mtgTradePanel(name, shown, ctx={}) {
  const st = S.state,
    byName = new Map();
  // One offer item per physical lot: the same card in different printings or finishes is
  // worth different amounts, so copies are never priced at the most expensive printing.
  for (const e of st.collection) {
    if (!(e.qty > 0) || key(e.name) === key(name)) continue;
    const p = lotPrice(e, S.catalog, st.printings),
      pr = magicOwnedCard(e,st.printings?.[e.printingId]),
      label = [pr?.set_name || pr?.set?.toUpperCase?.() || "", e.finish && e.finish !== "nonfoil" ? e.finish : "", e.condition && e.condition !== "NM" ? e.condition : ""].filter(Boolean).join(" · "),
      k = [key(e.name), e.printingId || "", e.finish || "nonfoil", e.condition || ""].join("|"),
      x = byName.get(k) || { key: k, name: e.name + (label ? ` (${label})` : ""), price: p, qty: 0, art: img(cardImage(pr), e.name, "mini-art"), open: `data-act="card" data-name="${esc(e.name)}" data-entry="${esc(e.id)}"` };
    x.qty += e.qty;
    byName.set(k, x);
  }
  const wish = st.wishlist.map((w) => ({ key: key(w.name), name: w.name, price: priceOf(w.name), art: img(cardImage(meta(w.name)), w.name, "mini-art"), open: `data-act="card" data-name="${esc(w.name)}"` }));
  const p = Number(priceOfFinish(shown, "nonfoil")) || priceOf(name);
  const needMap=new Map();for(const d of st.decks)for(const r of aggregateCards(d.cards)){
   const k=key(r.name),qty=Math.max(0,r.qty-inv(r.name).available);if(!qty||k===key(name))continue;
   const old=needMap.get(k),card=meta(r.name);needMap.set(k,{key:k,name:r.name,price:priceOf(r.name),qty:Math.max(qty,old?.qty||0),priority:engineRoles(card).some(x=>['Ramp','Draw','Synergy'].includes(x))?3:2,deckName:d.name,art:img(cardImage(card),r.name,'mini-art'),open:`data-act="card" data-name="${esc(r.name)}"`});
  }
  return tradePanel({ key: key(name), name, price: p > 0 ? p : null, owned: inv(name).owned > 0 }, [...byName.values()], wish, {...ctx.tradeOptions,needs:[...needMap.values()]});
}

const allPrices = (prints) => prints.flatMap((p) => ["nonfoil", "foil", "etched"].map((f) => Number(priceOfFinish(p, f))).filter((x) => x > 0));
const cheapest = (prints) => (allPrices(prints).length ? Math.min(...allPrices(prints)) : null);
const dearest = (prints) => (allPrices(prints).length ? Math.max(...allPrices(prints)) : null);

/* ---------- Sets ---------- */

const SET_TYPES = {
  expansion: "Expansion", core: "Core set", masters: "Masters", commander: "Commander", draft_innovation: "Draft innovation",
  funny: "Un-set", starter: "Starter", box: "Box set", duel_deck: "Duel Decks", from_the_vault: "From the Vault",
  spellbook: "Spellbook", premium_deck: "Premium deck", arsenal: "Arsenal", planechase: "Planechase", archenemy: "Archenemy",
  masterpiece: "Masterpiece", promo: "Promo", token: "Tokens", memorabilia: "Memorabilia", alchemy: "Alchemy", minigame: "Minigame", treasure_chest: "Treasure chest", vanguard: "Vanguard",
};


// Sets count verified printing slots, not names, quantities or unresolved imports.
function ownedPrintings() {
  const m = new Map();
  for (const e of S.state.collection) {
    if (!e.printingVerified || !e.printingId || !(Number(e.qty) > 0)) continue;
    m.set(String(e.printingId), (m.get(String(e.printingId)) || 0) + Number(e.qty));
  }
  return m;
}

// A single verified progress snapshot feeds the tile, card popup and set page.
// A partial request does not erase already-known owned slots in the same set.
function magicSetProgressIndex() {
  const st=S.ui.set,owned=ownedPrintings(),known=new Map();
  // Build once for a catalogue render, not once for every visible tile.
  for(const card of [...Object.values(S.state.printings||{}),...(st.cards||[]).filter(p=>p?.set===st.code)]){
    if(!card?.id||!card.set)continue;if(!known.has(card.set))known.set(card.set,new Set());known.get(card.set).add(String(card.id));
  }
  return {owned,known};
}
export function magicSetProgress(code,info=null,index=null) {
  index ||= magicSetProgressIndex();
  const st=S.ui.set,active=st.code===code,loaded=active?new Set((st.cards||[]).filter(p=>p?.id&&p.set===code).map(p=>String(p.id))).size:0,known=index.known.get(code)||new Set(),total=active?knownSetCount(st.total)||knownSetCount(info?.card_count)||(st.complete?knownSetCount(loaded):null):knownSetCount(info?.card_count);
  return {key:'mtg:'+code,owned:code?[...known].filter(id=>index.owned.has(id)).length:null,total,known:known.size,loaded:active?loaded:known.size,complete:active&&!!st.complete&&total!==null&&loaded===total};
}

export function setsPage() {
  const st=S.ui.sets,result=browseSets(st.list,'mtg',st),progressIndex=magicSetProgressIndex();
  return `<div class="page-head"><div><p class="eyebrow">Explore the releases</p><h1>Magic sets</h1></div></div>
  ${setBrowserControls(result,{game:'mtg',state:st,prefix:'sets',source:'Scryfall'})}
  ${st.error?`<div class="note warn">${esc(st.error)} <button class="link" data-act="setsReload">Try again</button></div>`:''}
  ${!st.list.length&&st.busy?'<p class="muted center pad">Loading every set…</p>':''}
  ${setBrowserRows(result,x=>`<button class="set-row set-browser-tile" data-act="set" data-code="${esc(x.code)}">${setRowContent({name:x.name,ambient:true,magicSet:x,code:x.code.toUpperCase(),image:x.icon||setIconUrl(x.code),symbol:`<span class="set-icon" style="--icon:url('${esc(x.icon||setIconUrl(x.code))}')" aria-hidden="true"></span>`,detail:setBrowserDetail('mtg',x,result.today),count:x.card_count,progress:magicSetProgress(x.code,x,progressIndex)})}</button>`)}
  ${st.list.length&&!result.rows.length?empty('No sets match','Change a filter or choose All sets. No releases have been removed.'):''}
  ${result.rows.length>result.visible.length?`<button class="btn ghost block" data-act="setsMore">Show more · ${result.rows.length-result.visible.length} left</button>`:''}`;
}

// The Play lens: the same set page, but ownership is the Play collection (by card, any printing),
// prices give way to copies owned, and cards not owned are greyed like Arena. Data comes from app.js.
const NO_PLAY = {byOracle: new Map(), byName: new Map(), decks: [], coins: 0, price: 500, owned: () => 0, setProgress: () => null}; // signed out or still loading: still no prices
// app.js hands in the Play lens source, so this file never imports Play code (the wall).
let playLensSource = () => null;
export const setPlayLensSource = fn => { playLensSource = typeof fn === "function" ? fn : () => null; };
export const playLensNow = () => playLensSource() || NO_PLAY;
const playLens = () => (S.ui.lens === "play" ? playLensNow() : null);
function playSetProgress(code, cards, lens) {
  const oracles = new Set(cards.map(c => c.oracle_id).filter(Boolean)), have = [...oracles].filter(o => lens.byOracle.get(o) > 0).length;
  return {key: "play:" + code, owned: have, total: oracles.size || null, loaded: oracles.size, known: oracles.size, complete: !S.ui.set.busy};
}
export function setPage() {
  const st = S.ui.set,
    info = st.info,
    lens = playLens(),
    owned = ownedPrintings(),
    q = st.q.trim().toLowerCase(),
    ownedOf = (c) => lens ? lens.byOracle.get(c.oracle_id) || 0 : owned.get(String(c.id)) || 0,
    price = (c) => { const value=st.finish && st.finish!=="all" ? cardPrice(c,st.finish) : ["nonfoil","foil","etched"].map(f=>cardPrice(c,f)).find(v=>v!=null); return value==null?NaN:Number(value); },
    all = [...new Map(st.cards.filter(c=>c.id && c.set===st.code).map(c=>[c.id,c])).values()];
  const progress = setProgressMarkup({...(lens ? playSetProgress(st.code, all, lens) : magicSetProgress(st.code,info)),previous:st.progressSnapshot});
  st.progressSnapshot = progress.snapshot;
  const facets = setCardFacets(all,"mtg");
  let list = filterSortSetCards(all,"mtg",{q,rarity:st.rarity,finish:st.finish,sort:st.sort}).filter(c=>st.filter === "all" || (st.filter === "owned" ? ownedOf(c) : !ownedOf(c)));
  if (st.sort === "price" && !lens) list = list.slice().sort((a, b) => (Number.isFinite(price(b))?price(b):-1) - (Number.isFinite(price(a))?price(a):-1));
  const rarities = facets.rarities;
  return `<div class="set-hero set-overview" data-audit-frame>${setAtmosphere("mtg",info||{code:st.code},all[0])}<div class="set-identity">${info ? `<span class="set-icon huge" style="--icon:url('${esc(info.icon_svg_uri || setIconUrl(info.code))}')" aria-hidden="true"></span>` : ""}
    <div class="set-hero-main">${lens ? `<button class="link small" data-act="playLensBack">← Trunk</button>` : `<button class="link small" data-act="go" data-to="#sets">← All sets</button>`}
      <h1>${esc(info?.name || st.code.toUpperCase())}</h1>
      <p class="muted small">${info ? `${esc(info.code.toUpperCase())} · ${esc(SET_TYPES[info.set_type] || info.set_type || "")} · ${esc(info.released_at || "")}` : ""}</p>
    </div></div>${all.length ? progress.html : ""}${lens ? `<button class="btn set-open-pack play-lens-buy" data-act="playLensBuy" data-code="${esc(st.code)}" ${lens.coins < lens.price ? "disabled" : ""}>Buy a pack <span>${lens.price.toLocaleString()} coins</span></button>` : packButton("mtg",info,{ready:st.loaded&&!st.busy&&!st.error&&all.length>0})}</div>
  ${st.error ? `<div class="note warn">${esc(st.error)} <button class="link" data-act="setReload">Try again</button></div>` : ""}
  <div class="set-card-toolbar"><div class="searchbar"><input type="search" value="${esc(st.q)}" placeholder="Search this set" data-input="setSearch" aria-label="Search this set" autocomplete="off"></div>
  <div class="set-controls">${segmented("setFilter", st.filter, [["all", "All"], ["owned", "Owned"], ["missing", "Missing"]])}
    <select data-change="setRarity" aria-label="Rarity">${options([["all", "All rarities"], ...rarities.map((r) => [r, RARITY[r] || r])], st.rarity)}</select>
    ${facets.finishes.length?`<select data-change="setFinish" aria-label="Finish">${options([["all","All finishes"],...facets.finishes.map(f=>[f,({nonfoil:"Nonfoil",foil:"Foil",etched:"Etched"})[f]||f])],st.finish||"all")}</select>`:""}
    <select data-change="setSort" aria-label="Sort">${options([["number", "Set order"], ...(lens ? [] : [["price", "Price: high to low"]]), ["name", "Name"], ["set","Set"], ["rarity","Rarity"], ["finish","Finish"]], st.sort)}</select>${viewControl("mtg", "set")}</div></div>
  <div class="list-bar set-results"><p class="muted small">${st.busy ? `Loading ${all.length ? all.length + " of " + (st.total || "…") : ""} cards…` : all.length ? `${list.length.toLocaleString()} card${list.length === 1 ? "" : "s"}` : ""}</p></div>
  <div class="card-grid set-grid">${list
    .slice(0, st.limit)
    .map((c) => {
      const i = st.cards.indexOf(c),
        n = ownedOf(c),
        other = !lens && !n && inv(c.name).owned;
      return `<button ${finishAttrs('mtg',c,{priceFinish:st.finish&&st.finish!=='all'?st.finish:''})} class="grid-card ${n ? "own" : ""}${lens && !n ? " play-missing" : ""}" data-act="card" data-name="${esc(c.name)}" data-set-i="${i}" data-set-finish="${esc(st.finish&&st.finish!=="all"?st.finish:"")}" ${tierAttrs(tierOf("mtg", c.rarity, lens ? null : Number.isFinite(price(c)) ? price(c) : null))}>${img(cardImage(c, "normal"), c.name, "card-img")}${tileChrome("mtg", c)}<span class="grid-meta"><span class="ellip">#${esc(c.collector_number)} ${esc(c.name)}</span><span>${lens ? (n ? `${Math.min(n, 4)} of 4` : "Not owned") : Number.isFinite(price(c)) ? usd(price(c)) : "—"}</span></span>${n ? `<span class="owned-badge">×${n}</span>` : other ? `<span class="owned-badge other" title="You own a different printing">other ed.</span>` : ""}</button>`;
    })
    .join("")}</div>
  ${list.length > st.limit ? `<button class="btn ghost block" data-act="setMore">Show more · ${(list.length - st.limit).toLocaleString()} left</button>` : ""}
  ${!st.busy && st.loaded && !list.length ? empty("No cards match", "Change the filters above.") : ""}`;
}

/* ---------- Deck generator (every format) ---------- */

const tierLabel = (t) => (t.variant ? `${t.variant}${t.coversText ? ` · ${t.coversText}` : ""}` : t.budget===Infinity ? "No budget limit" : t.budget ? `Up to $${t.budget}${t.upTo ? "–" + t.upTo : ""}` : "Your cards only");

function tierCard(t, i, mode, tierList = null) {
  const p = mtgPower({ ...t, id: `tier-preview-${i}` }),
    sizeComplete = t.total >= t.size && (!formatOf(t.format).exact || t.total === t.size),
    complete = sizeComplete && !p.readiness?.provisional && (!t.preparedByAsk || t.legalChecked === true && !t.unverifiedConstraints?.length),
    power = complete ? shownPower(p) : null,
    shown = S.ui.build.openTier === i,
    groups = { Creatures: [], Spells: [], Lands: [], Other: [] };
  for (const r of t.cards) {
    const c = meta(r.name),
      g = !c ? "Other" : isLand(c) ? "Lands" : /\bCreature\b/.test(typeText(c)) ? "Creatures" : "Spells",
      free = Math.min(r.qty, t.preparedByAsk ? t.availableCopies?.[key(r.name)] ?? 0 : S.ui.build.avail?.(r.name) ?? 0),
      referencePrice = t.preparedByAsk ? t.referencePrices?.[key(r.name)] ?? null : priceOf(r.name),
      basic = isBasic(c) || /^(Plains|Island|Swamp|Mountain|Forest|Wastes)$/.test(r.name);
    const need = Math.max(0, r.qty - free), tt = tierOf("mtg", c?.rarity || "", referencePrice), why = r.why === "Already in your list" ? "Kept in this version" : r.why || "";
    // The same card tile as the deck page: art with price, set and mana, owned or needed.
    const tile = `<div class="lot deck-row tier-row ${need ? "short" : ""}" data-tier="${tt.key}" style="${tierStyle(tt)}"><button class="lot-art" ${finishAttrs('mtg',c,{})} data-act="card" data-name="${esc(r.name)}" aria-label="Open ${esc(r.name)}">${img(cardImage(c), r.name)}${c ? tileChrome("mtg", c) : ""}<span class="art-price">${usd(referencePrice)}</span></button><div class="lot-info"><button class="lot-name" data-act="card" data-name="${esc(r.name)}">${esc(r.name)}</button><span class="lot-sub">${manaCost(c)}${why ? `<small class="muted">${esc(why)}</small>` : ""}</span><span class="own ${need ? "no" : "yes"}">${need ? "Need " + need : "Owned"}</span></div><div class="lot-side"><span class="tier-qty">×${r.qty}</span></div></div>`;
    groups[g].push({ qty: r.qty, name: r.name, tile, need, art: img(art(c), r.name, "mini-art"), act: `data-act="card" data-name="${esc(r.name)}"`, why, status: free >= r.qty ? "✓ Owned" : `Need ${r.qty - free}`, ok: free >= r.qty });
  }
  for (const k of Object.keys(groups)) groups[k].sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
  return tierCardHtml({
    title: `${t.total < t.size ? `Draft — ${t.size - t.total} slot${t.size - t.total === 1 ? "" : "s"} open · ` : ""}${esc(t.preparedByAsk ? (t.budgetBasis === "owned" ? "Owned-cards draft" : `Requested ${t.budgetBasis === "total" ? "whole-deck" : "purchase"} budget: ${t.budget===Infinity?"unlimited":usd(t.budget)}`) : tierLabel(t))}`,
    format: t.format,
    legal: !sizeComplete ? { ok: false, text: t.total < t.size ? "Incomplete" : "Wrong deck size" } : !complete ? { ok: false, text: "Needs review" } : { ok: true, text: t.preparedByAsk ? "Legality checked" : "Legal" },
    cost: t.cost, unknown: t.unknown, difficulty: t.difficulty, power, powerUnavailable: power == null, powerKind: t.powerKind, engine: power == null ? null : t.engine, complete,
    sizeText: `${t.total}/${t.size} cards`, owned: t.total ? t.owned / t.total : 0,
    evidence: t.proven ? `Tournament candidate · ${t.label}` : "", warnings: t.warnings.filter((w) => !/slots? still open/.test(w)),
    notes: (t.preparedByAsk ? `<p class="small muted">${esc(t.buildAround)}${t.commander ? ` · Commander: ${esc(t.commander)}` : ""} · ${t.lands} land${t.lands === 1 ? "" : "s"}. ${esc(t.commanderReason || "")}. ${t.budgetBasis === "total" ? "Whole-deck budget" : t.budgetBasis === "owned" ? "Owned cards only" : "Purchase budget"}: ${t.budget===Infinity?"unlimited":usd(t.budget)}.</p><p class="small ${t.withinBudget?"muted":"warn-text"}">Whole-deck estimate: ${t.totalEstimate===null?`${usd(t.pricedSubtotal)} priced subtotal + ${t.unpricedCopies} unpriced ${t.unpricedCopies === 1 ? "copy" : "copies"}`:usd(t.totalEstimate)}. To buy: ${t.purchaseEstimate===null?`${usd(t.pricedPurchaseSubtotal)} priced subtotal + ${t.unpricedPurchaseCopies} unpriced ${t.unpricedPurchaseCopies === 1 ? "copy" : "copies"}`:usd(t.purchaseEstimate)}. Includes basic lands; excludes tax and shipping. Estimates, not checkout totals. Prices and owned counts are a snapshot${t.preparedAt?` from ${esc(t.preparedAt.slice(0,16).replace("T"," "))} UTC`:""}; ask again to refresh.</p>` : "") + budgetComparisonHtml(t, i, "tierAlternative") + (tierList ? draftPath(tierList, i, tierLabel) : ""),
    open: shown,
    groups: ["Creatures", "Spells", "Lands", "Other"].map((name) => ({ name, rows: groups[name] })),
    toggle: `data-act="tierToggle" data-i="${i}"`,
    save: mode === "fill" ? `data-act="tierApply" data-i="${i}"` : `data-act="tierSave" data-i="${i}"`,
    saveLabel: mode === "fill" ? (complete ? "Use this version" : "Use this draft") : (complete ? "Save as deck" : "Save draft"),
    buy: `data-act="tierBuy" data-i="${i}"`, need: Object.values(groups).flat().reduce((a, r) => a + r.need, 0),
    more: mode === "fill" ? [{ icon: "copy", label: "Copy deck list", note: "Paste into any deck site", attrs: `data-act="tierCopy" data-i="${i}"` }] : [
      { icon: "sword", label: complete ? "Save and see matchups" : "Save draft and see matchups", note: "How it does against the decks winning now", attrs: `data-act="tierSaveGo" data-i="${i}" data-to="matchups"` },
      { icon: "cardStack", label: complete ? "Save and playtest" : "Save draft and playtest", note: "Draw opening hands", attrs: `data-act="tierSaveGo" data-i="${i}" data-to="playtest"` },
      { icon: "copy", label: "Copy deck list", note: "Arena / MTGO text", attrs: `data-act="tierCopy" data-i="${i}"` },
    ],
  });
}

export function buildSheet() {
  const B = S.ui.build,
    tiers = B.results[B.format] || null,
    prepared = tiers?.length === 1 && tiers[0].preparedByAsk,
    seed = meta(prepared ? tiers[0].buildAround : B.seed),
    fmts = seed ? formatsFor(seed, ALL_FORMATS) : [];
  return `<div class="sheet-head"><h2 class="build-heading">${brandMark("brand-idle")}<span>Build decks</span></h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
  <div class="build-seed">${img(art(seed), prepared ? tiers[0].buildAround : B.seed, "mini-art")}<div><small class="muted">Built around</small><b>${esc(prepared ? tiers[0].buildAround : B.seed)}</b>${seed ? colorDots(seed) : ""}</div>${prepared ? "" : `<button class="btn ghost small" data-act="buildRandom" data-format="${esc(B.format)}">🎲 Random card</button>`}</div>
  ${prepared ? `<p class="muted small">An unsaved draft prepared from your request and checked against app card data. Review every card and warning below. Save as deck keeps this exact list; nothing is changed until you choose it.</p>` : `  <p class="muted small">Pick a format for a complete, legal deck at each budget, using your cards first. Basic lands are included; missing copies count toward the purchase estimate.</p>
  <div class="fmt-chips">${fmts.map((f) => `<button class="chip pick ${f.name === B.format ? "on" : ""}" ${B.busy?"disabled":""} data-act="buildFormat" data-format="${esc(f.name)}">${esc(f.name)}</button>`).join("") || '<span class="muted small">This card isn’t legal in any constructed format.</span>'}</div>
  <label class="custom-budget">Purchase budget $<input id="buildCustom" type="number" min="0" max="100000" step="1" value="${esc(B.custom ?? "")}" placeholder="Blank = unlimited" ${B.busy?"disabled":""} data-change="buildCustom"></label>
`}
  ${B.busy ? buildOverlay(B.msg) : B.msg ? `<p class="small ${B.error ? "warn-text" : "muted"}" role="status">${esc(B.msg)}</p>` : ""}
  ${tiers ? `<div class="tiers">${tiers.map((t, i) => tierCard(t, i, "build", tiers)).join("")}</div>${tiers.length > 1 ? `<button class="btn ghost block" data-act="tierSaveAll">Save all ${tiers.length} versions</button>` : ""}` : ""}
  <p class="foot">${prepared ? "AI chose the request parameters; the app assembled and checked this draft. It is a starting point, not a tournament-tested list or a verified combo explanation." : "Built from your cards first, then what today's tournament decks play. A strong start, not a tuned tournament list. Prices are daily estimates."}</p>`;
}

function fillAnyPanel(d, fm, count) {
  const B = S.ui.build,
    tiers = B.fillDeck === d.id ? B.results.__fill : null;
  return `<section class="panel"><p class="eyebrow">${esc(fm.name)}</p><button class="btn ghost" data-act="optimizeMtgDeck">Compare budget builds</button><h2>${count < fm.size ? `Fill ${((n) => `${n} open slot${n === 1 ? "" : "s"}`)(fm.size - count)}` : "Complete this list"}</h2>
  <p class="muted small">Keeps every card you chose, then completes the deck with ${esc(fm.name)}-legal cards in its colors — your cards first, then the best affordable ones. One version per budget.</p>
  ${count > fm.size ? `<div class="notice warn">${((n) => `${n} card${n === 1 ? "" : "s"}`)(count - fm.size)} above the ${fm.size}-card consistency target. <button class="btn ghost small" data-act="reviewTrim">Review cuts</button></div>` : ""}
  ${count === fm.size ? `<button class="btn" data-act="suggestFormatUpgrades" ${B.busy ? "disabled" : ""}>Find paired upgrades</button><p class="muted small">Same-role spell swaps within your $${esc(d.budget ?? 25)} purchase budget. Suggestions are heuristics, not measured win rates.</p>` : ""}
  ${B.fillDeck === d.id && B.formatSwaps?.length ? `<div class="list">${B.formatSwaps.map((swap,i)=>`<article class="panel"><div class="swap-art-pair"><div>${img(art(meta(swap.cardOut)),swap.cardOut,"mini-art")}<small class="muted">OUT</small><b>${esc(swap.cardOut)}</b></div><span aria-hidden="true">→</span><div>${img(art(meta(swap.cardIn)),swap.cardIn,"mini-art")}<small class="ok-text">IN</small><b>${esc(swap.cardIn)}</b></div></div><p class="small muted">${esc(swap.reason)}</p><button class="btn ghost small" data-act="applyFormatUpgrade" data-i="${i}">Swap 1 copy · ${usd(swap.cost)} to buy</button></article>`).join("")}</div>` : ""}
  <div class="actions"><button class="btn" data-act="fillAny" ${B.busy || count > fm.size ? "disabled" : ""}>${B.busy && B.fillDeck === d.id ? "Building…" : tiers ? "↻ Rebuild" : "Build versions"}</button></div>
  ${B.busy && B.fillDeck === d.id ? buildOverlay(B.msg, { title: "Building your deck versions", note: "Filling the open slots at each budget, then checking every version with Deck Power. This can take up to a minute." }) : B.fillDeck === d.id && B.msg ? `<p class="small muted" role="status">${esc(B.msg)}</p>` : ""}
  </section>
  ${tiers ? `<div class="tiers">${tiers.map((t, i) => tierCard(t, i, "fill", tiers)).join("")}</div>` : ""}`;
}

/* ---------- Buy this card ---------- */

const nameSearch = (name) => [
  ["TCGplayer", "https://www.tcgplayer.com/search/magic/product?productLineName=magic&q=" + encodeURIComponent(name)],
  ["Card Kingdom", "https://www.cardkingdom.com/catalog/search?filter%5Bname%5D=" + encodeURIComponent(name)],
  ["Cardmarket", "https://www.cardmarket.com/en/Magic/Products/Search?searchString=" + encodeURIComponent(name)],
];

export function buySheet(ctx) {
  const p = ctx.print || meta(ctx.name) || { name: ctx.name },
    name = ctx.name,
    finish = selectedFinish("mtg",p,ctx.finish),
    est = quoteModel("mtg",p,finish)?.value ?? null,
    low = cheapest(ctx.back?.prints || []),
    i = inv(name);
  return `<div class="sheet-head"><button class="icon" data-act="buyBack" aria-label="Back to card details">←</button><h2>Buy this card</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
  <div class="buy-card">${img(p.image_uris?.small || p.card_faces?.[0]?.image_uris?.small, name, "buy-thumb")}<div class="buy-id"><b>${esc(name)}</b><span class="small">${p.set ? setIcon(p.set, p.rarity, 14) : ""} ${esc(p.set_name || "Printing not recorded")}</span><span class="small muted">${p.set ? `${esc(p.set.toUpperCase())} #${esc(p.collector_number || "?")} · ` : ""}${esc((p.lang || "en").toUpperCase())} · ${esc(FINISH[finish])}</span></div></div>
  ${priceOverview("mtg",p,{...ctx,priceFinish:finish},[...Object.entries(p.purchase_uris||{}),...nameSearch(name)])}
  <div class="actions wrap"><button class="btn ghost" data-act="buyCompare">Compare cheaper printings${low !== null && est !== null && low < est ? ` · from ${usd(low)}` : ""}</button><button class="btn" data-act="own" data-name="${esc(name)}">＋ Add to collection</button></div>
  <p class="foot">${i.owned ? `You own ${i.owned}. ` : ""}Opening a store never changes your collection. Use “Add to collection” after the card arrives.</p>`;
}

/* ---------- Compare two cards ---------- */

export function compareSheet() {
  const [a, b] = S.ui.compare,
    d = currentDeck(),
    side = (c, i) =>
      c
        ? `<div class="cmp-side">${img(cardImage(c), c.name, "card-img")}<b>${esc(c.name)}</b>${manaCost(c)}<span class="muted small">MV ${c.cmc} · ${usd(priceOf(c.name))}</span><div class="chips">${engineRoles(c).map((r) => `<span class="chip">${r}</span>`).join("") || '<span class="muted small">No core role</span>'}</div><span class="small">${inv(c.name).available} free in collection</span><span class="small muted">${complexity(c).level}</span></div>`
        : `<div class="cmp-side pick"><input id="cmp${i}" placeholder="Card name" data-enter="compareLookup" data-i="${i}"><button class="btn ghost" data-act="compareLookup" data-i="${i}">Look up</button></div>`;
  let verdict = "";
  if (a && b) {
    const lines = [],
      dm = (b.cmc || 0) - (a.cmc || 0),
      dp = (priceOf(b.name) ?? 0) - (priceOf(a.name) ?? 0),
      ra = engineRoles(a),
      rb = engineRoles(b);
    lines.push(dm === 0 ? "Same mana value." : `${esc(b.name)} costs ${Math.abs(dm)} ${dm < 0 ? "less" : "more"} mana.`);
    lines.push(`Price difference ${signed(dp, (x) => usd(x))}.`);
    const gained = rb.filter((r) => !ra.includes(r)),
      lost = ra.filter((r) => !rb.includes(r));
    if (gained.length) lines.push("Gains: " + gained.join(", ") + ".");
    if (lost.length) lines.push("Loses: " + lost.join(", ") + ".");
    if (d && d.cards.some((x) => key(x.name) === key(a.name)) && !d.cards.some((x) => key(x.name) === key(b.name))) {
      const imp = swapImpact(d, { cut: a.name, add: b.name, cost: inv(b.name, d.id).available ? 0 : priceOf(b.name) || 0 }, S.catalog);
      lines.push(`In <b>${esc(d.name)}</b>: engine score ${signed(imp.delta)}.`);
      verdict = `<div class="panel tight"><p>${lines.join(" ")}</p><button class="btn" data-act="compareSwap">Swap into ${esc(d.name)}</button></div>`;
    } else verdict = `<div class="panel tight"><p>${lines.join(" ")}</p></div>`;
  }
  return `<div class="sheet-head"><h2>Compare cards</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><div class="cmp">${side(a, 0)}<div class="cmp-vs">vs</div>${side(b, 1)}</div>${verdict}${a || b ? `<button class="link" data-act="compareReset">Clear</button>` : ""}`;
}

/* ---------- Collection ---------- */

// The header band shows an illustration from your own collection (the art crop, never the card
// frame): the card you pinned, otherwise one of your cards that changes every hour.
function collectionBannerItems() {
  return S.state.collection.map((entry) => {
    const c = magicOwnedCard(entry, S.state.printings?.[entry.printingId]), art = c?.image_uris?.art_crop || c?.card_faces?.[0]?.image_uris?.art_crop;
    return art ? { id: c.id || c.name, name: c.name, sources: [art] } : null;
  }).filter(Boolean);
}

export function collection() {
  const tab = S.ui.collTab;
  const banner = pickBanner(collectionBannerItems(), S.state.settings.collectionBanner?.mtg);
  return `${bannerHead(banner, `<h1>Collection</h1><div class="head-actions">${S.ui.collTab === "cards" ? viewControl("mtg","collection")+selectionControl("mtg") : ""}<button class="icon" data-act="collMenu" aria-label="More collection actions">⋯</button></div>`)}
  ${segmented("collTab", tab === "wishlist" ? "cards" : tab, [["cards", "Cards", "cardStack"], ["binders", "Binders", "binder"], ["value", "Value", "history"]])}
  ${tab === "binders" ? binderShelf(S.state.collection.map(entry => { const c=magicOwnedCard(entry,S.state.printings?.[entry.printingId]); return {entry,card:c,image:cardImage(c),game:"mtg",owned:true}; }),"mtg",S.state.settings.binders || []) : tab === "value" ? collectionValueView() : collectionCards(tab === "wishlist")}`;
}

function collectionCards(wantedOnly = false) {
  const st = S.state;
  if (wantedOnly) S.ui.collFilter = "wanted";
  const wanted = wishlistItems();
  if (!st.collection.length && !wanted.length)
    return empty("Start with the cards in front of you", "Add one card, scan it, or import a ManaBox / Moxfield / CSV export. Nothing counts as owned until you add it.", `<button class="btn" data-act="addCard">Add a card</button><button class="btn ghost" data-act="importCollection">Import a list</button>`);
  const value = collectionValue(st.collection, S.catalog, st.printings, []);
  return `<p class="summary-line">${((n) => `<b>${n}</b> ${n === 1 ? "copy" : "copies"}`)(sumQty(st.collection))} · ${((n) => `<b>${n}</b> name${n === 1 ? "" : "s"}`)(new Set(st.collection.map((e) => key(e.name))).size)} · <b data-count="${Math.round(value.total)}" data-money="1">${usd(value.total, 0)}</b>${value.unpriced ? ` <span class="muted">(${value.unpriced} unpriced)</span>` : ""}${wanted.length ? ` · <b>${wanted.length}</b> on wishlist` : ""}</p>
  <div class="coll-tools"><div class="collection-primary-tools">${collectionSortControls('mtg',S.ui.collSort,S.ui.collDirection)}<input type="search" value="${esc(S.ui.q.coll)}" placeholder="Search name, set, binder…" data-input="collSearch" aria-label="Search collection"></div><div class="filter-pills"><select data-change="collFilter" aria-label="Filter">${options([["all", "Owned + wishlist"], ["owned", "Owned only"], ["wanted", "Wishlist"], ["meta", "★ Meta & staples"], ["spare", "Not in a deck"], ["review", "Printing to review"], ["foil", "Foils"], ["unpriced", "Unpriced"]], S.ui.collFilter)}</select></div></div>
  <div id="collList">${collectionList()}</div>`;
}

// Owned cards worth trading or holding, from tournament play rates (see importance.js).
function mtgTradeAdvice() {
  const st = S.state,
    used = new Map(),
    items = new Map();
  for (const d of st.decks) for (const c of aggregateCards(d.cards)) used.set(key(c.name), Math.max(used.get(key(c.name)) || 0, c.qty));
  for (const e of st.collection) {
    const k = key(e.name),
      x = items.get(k) || { key: k, name: e.name, card: meta(e.name), qty: 0, inDecks: used.get(k) || 0, price: lotPrice(e, S.catalog, st.printings) };
    const p=lotPrice(e,S.catalog,st.printings);x.value=(x.value||0)+(p??0)*e.qty;x.unpriced=!!x.unpriced||p==null;
    x.qty += e.qty;x.price=x.unpriced?null:x.value/x.qty;
    items.set(k, x);
  }
  return tradeAdviceHtml("mtg", tradeAdvice("mtg", [...items.values()]), (x) => `data-act="card" data-name="${esc(x.name)}"`, (p) => usd(p));
}

export function collectionList() {
  const st = S.state,
    q = S.ui.q.coll.toLowerCase(),
    used = new Map();
  for (const d of st.decks) for (const c of aggregateCards(d.cards)) used.set(key(c.name), (used.get(key(c.name)) || 0) + c.qty);
  const order = new Map(st.collection.map((e, i) => [e.id, i]));
  let list = st.collection.filter((e) => {
    if (q && ![e.name, e.set, e.setName, e.location].some((v) => (v || "").toLowerCase().includes(q))) return false;
    switch (S.ui.collFilter) {
      case "spare": return !used.has(key(e.name));
      case "meta": return hasEmblem("mtg", meta(e.name));
      case "review": return !e.printingVerified;
      case "foil": return e.finish !== "nonfoil";
      case "unpriced": return lotPrice(e, S.catalog, st.printings) === null;
    }
    return true;
  });
  // Wanted cards (wishlist copies you don't own yet) sit in the same list, greyed out.
  const f = S.ui.collFilter;
  if (f === "wanted") list = [];
  if (f === "all" || f === "wanted" || !f)
    list = list.concat(wishlistItems().filter((w) => !q || w.name.toLowerCase().includes(q)).map((w, i) => ({ id: "w:" + w.id, name: w.name, qty: 0, wanted: w })));
  const val = e => {const unit=e.wanted?priceOf(e.name,e.wanted.finish):lotPrice(e,S.catalog,st.printings);return unit==null?null:unit*(e.wanted?1:e.qty);};
  const descriptor=e=>{const c=e.wanted?meta(e.name):magicOwnedCard(e,st.printings?.[e.printingId]),colors=c?.color_identity;
   return {id:e.id,name:e.name,set:e.setName||c?.set_name||e.set||'',number:e.collectorNumber||c?.collector_number,
    date:e.set?S.ui.sets.list.find(s=>s.code===e.set)?.released_at||(c?.set===e.set?c.released_at:''):c?.released_at||'',
    value:val(e),impact:c?impactScore('mtg',c):null,rarity:c?.rarity||e.rarity||'',recent:Number.isFinite(Date.parse(e.addedAt))?Date.parse(e.addedAt):order.get(e.id),
    color:colors?(colors.length>1?6:colors.length?'WUBRG'.indexOf(colors[0]):5):null,mv:c?.cmc};};
  list.sort((a,b)=>compareCollectionRows(descriptor(a),descriptor(b),S.ui.collSort,S.ui.collDirection));
  const total = list.length;
  list = list.slice(0, S.ui.collLimit);
  if (!total) return `<p class="muted center pad">No cards match.</p>`;
  return `<div class="list display-list deal">${list
    .map((e, i) => {
      if (e.wanted) {
        const c = meta(e.name),
          p = priceOf(e.name, e.wanted.finish);
        const t = tierOf("mtg", c?.rarity, p);
        return `<div class="lot wanted" data-tier="${t.key}" style="--i:${Math.min(i, 24)};${tierStyle(t)}"><button class="lot-art" ${finishAttrs('mtg',c,{priceFinish:e.wanted.finish})} data-act="card" data-name="${esc(e.name)}" aria-label="Open ${esc(e.name)} (on your wishlist, not owned)">${img(cardImage(c), e.name)}${c ? tileChrome("mtg", c) : ""}<span class="want-tag" aria-hidden="true">${actionIcon("heart")}Wishlist</span></button><div class="lot-info"><button class="lot-name" data-act="card" data-name="${esc(e.name)}">${esc(e.name)}</button><span class="lot-sub"><span class="want-chip">${e.wanted.need > 1 ? `Need ${e.wanted.need}` : "Not owned"}</span>${manaCost(c)}${S.state.decks.some((d) => d.cards.some((x) => key(x.name) === key(e.name))) ? "<span>In a deck</span>" : ""}</span></div><div class="lot-side"><span class="price">${usd(p === null ? null : p * e.wanted.need)}</span><span class="want-actions"><button class="btn small want-got" data-act="own" data-name="${esc(e.name)}">＋ Got it</button><button class="want-x" data-act="wishRemove" data-id="${esc(e.wanted.id)}" aria-label="Remove ${esc(e.name)} from wishlist">×</button></span></div></div>`;
      }
      const c = magicOwnedCard(e,st.printings?.[e.printingId]),
        valuation=lotValuation(e,S.catalog,st.printings), unit = valuation.price,
        // A copy saved by name only borrows the catalog's picture for its name, and nothing else (magic-owned-detail.js).
        pic = magicOwnedPicture(e,c,meta(e.name));

      const t = tierOf("mtg", c?.rarity, unit);
      return `<div class="lot" data-tier="${t.key}" style="--i:${Math.min(i, 24)};${tierStyle(t)}">${selectionMark("mtg",e.id)}
        <button class="lot-art" ${finishAttrs('mtg',e.printingVerified?c:null,{priceFinish:e.finish||'nonfoil'})} data-act="card" data-name="${esc(e.name)}" data-entry="${esc(e.id)}" aria-label="Open ${esc(e.name)}${pic.anyPrinting ? ANY_SPOKEN : ""}">${img(cardImage(pic.card), e.name, pic.anyPrinting ? ANY_ART : "")}${c ? tileChrome("mtg", c) : ""}${pic.anyPrinting ? anyPrintingTag() : ""}${tierGem(t)}</button>
        <div class="lot-info"><button class="lot-name" data-act="card" data-name="${esc(e.name)}" data-entry="${esc(e.id)}">${esc(e.name)}${rowEmblem("mtg", c)} ${setBadge(c || {set:e.set,set_name:e.setName,collector_number:e.collectorNumber}, {physical:true,unspecified:!e.set&&!e.printingVerified})}</button>
          <span class="lot-sub">${manaCost(c)}<span>${esc((e.set || e.setName || "Any printing").toUpperCase())}${e.collectorNumber ? " #" + esc(e.collectorNumber) : ""}${e.finish !== "nonfoil" ? ` · <b class="foil">${esc(e.finish)}</b>` : ""}${e.location ? " · " + esc(e.location) : ""}</span></span>
          ${e.lookupFailed ? `<button class="tag warn" data-act="editLot" data-id="${esc(e.id)}">Not found — tap to fix name</button>` : !c ? `<span class="tag muted">Exact printing unavailable</span>` : ""}
        </div>
        <div class="lot-side"><span class="lot-value"><button class="price link" data-act="buyCard" data-name="${esc(e.name)}" data-lot="${esc(e.id)}" data-finish="${esc(e.finish||"nonfoil")}" aria-label="Price history and sellers for ${esc(e.name)}">${usd(unit === null ? null : unit * e.qty)}</button>${conditionBadge(e,[],priceOriginNote(valuation))}${priceOriginBadge(valuation)}</span>
          <span class="stepper"><button data-act="qty" data-id="${esc(e.id)}" data-delta="-1" aria-label="Remove one">−</button><b>${e.qty}</b><button data-act="qty" data-id="${esc(e.id)}" data-delta="1" aria-label="Add one">＋</button></span>
          <button class="link small" data-act="editLot" data-id="${esc(e.id)}">Edit</button>
        </div>
      </div>`;
    })
    .join("")}</div>${selectionTray("mtg")}${total > list.length ? `<button class="btn ghost block" data-act="collMore">Show more (${total - list.length})</button>` : ""}`;
}

function collectionValueView() {
  const st = S.state,
    v = collectionValue(st.collection, S.catalog, st.printings, st.decks),
    spareCopies = sumQty(v.spare), spareUnpriced = sumQty(v.spare.filter(t=>t.value===null)),
    rows = st.collection.map(entry => ({entry, card:magicOwnedCard(entry,st.printings?.[entry.printingId]), standard:meta(entry.name), unit:lotPrice(entry,S.catalog,st.printings),valuation:lotValuation(entry,S.catalog,st.printings)}));
  if (!st.collection.length && !st.valueHistory?.length) return empty("No value to track yet", "Add cards to start recording your collection’s value over time.");
  return `<div ${valuePageAttrs("mtg")}>
  ${valuePageOverview({game:"mtg",value:v,history:st.valueHistory || [],rows})}
  ${mtgTradeAdvice()}
  ${alertsPanel("mtg")}
  ${valueTopLots({game:"mtg",rows})}
  <section class="panel"><div class="row between"><div><h3>Trade binder</h3><p class="muted small">Owned cards no deck uses: ${spareCopies} ${spareCopies===1?'copy':'copies'} · ${usd(spareCopies>0&&spareUnpriced===spareCopies?null:v.spareValue)}${spareUnpriced?' known subtotal':''}</p></div>${v.spare.length ? `<button class="btn ghost small" data-act="copySpare">Copy list</button>` : ""}</div><div class="list compact">${v.spare
    .slice(0, 30)
    .map((t) => `<button class="mini-row" data-act="card" data-name="${esc(t.name)}"><span class="ellip">${t.qty > 1 ? t.qty + "× " : ""}${esc(t.name)}</span><b>${usd(t.value)}</b></button>`)
    .join("") || `<p class="muted small">${st.collection.length?'Every card you own is used by a deck.':'No spare cards yet.'}</p>`}</div></section>
  <p class="foot">Totals combine usable condition quotes, general market references and your own values. Seller offers may differ.</p></div>`;
}

export function wishlistItems() {
  return S.state.wishlist
    .map((w) => ({ ...w, need: Math.max(0, w.qty - inv(w.name).available) }))
    .filter((w) => w.need > 0);
}

export function costBlock(sub, total, budget, label) {
  const st = S.state;
  return `<div class="cost"><span>Cards</span><b>${usd(sub)}</b></div>
  <div class="cost"><label>Shipping $<input type="number" min="0" step="0.01" value="${st.settings.shipping}" data-change="setting" data-field="shipping"></label><label>Tax %<input type="number" min="0" max="100" step="0.1" value="${st.settings.tax}" data-change="setting" data-field="tax"></label></div>
  <div class="cost total"><span>Estimated total</span><b>${usd(total)}</b></div>
  ${budget !== undefined && budget !== null ? `<p class="small ${total > budget ? "warn-text" : "ok-text"}">${total > budget ? usd(total - budget) + " over" : usd(budget - total) + " under"} your ${usd(budget, 0)} ${label}.</p>` : ""}`;
}

/* ---------- Decks ---------- */

export function decks() {
  const tab = S.ui.decksTab;
  // With no decks yet, the empty state below owns Import and New; the header does not repeat them.
  const emptyMine = tab === "mine" && !S.state.decks.length;
  return `<div class="page-head"><h1>Decks</h1>${emptyMine ? "" : `<div class="head-actions"><button class="btn small ghost wc-open" data-act="warChest">${CHEST_ICON}War Chest</button><button class="btn small" data-act="importDeck">↥ Import</button><button class="btn small ghost" data-act="newDeck">＋ New</button></div>`}</div>
  ${segmented("decksTab", tab, [["mine", "My decks", "decks"], ["ideas", "Ideas", "ideas"], ["inspiration", "Meta decks", "trophy"]])}<div class="random-tools"><button class="btn ghost small" data-act="randomDeck" aria-label="Random Commander deck">🎲 Random Commander</button><button class="btn ghost small" data-act="randomDeckOptions" data-home="1" aria-label="Random deck in any format">🎲 Random deck</button></div>
  ${tab === "ideas" ? ideasView() : tab === "inspiration" ? inspirationView() : myDecks()}`;
}

function myDecks() {
  const st = S.state;
  if (!st.decks.length)
    return empty("No decks yet", "Import a decklist to see artwork, what you already own and what it costs to finish — or start a fresh draft around a commander.", `<button class="btn" data-act="importDeck">Import a deck</button><button class="btn ghost" data-act="newDeck">New draft</button>`);
  const q = S.ui.q.shelf.toLowerCase(),
    list = st.decks.filter((d) => [d.name, d.commander].some((v) => (v || "").toLowerCase().includes(q)));
  return `${st.decks.length > 4 ? `<div class="toolbar"><input type="search" value="${esc(S.ui.q.shelf)}" placeholder="Search decks…" data-input="shelfSearch" aria-label="Search decks"></div>` : ""}<div id="shelfList" class="deck-grid">${list.map((d) => deckTile(d)).join("") || '<p class="muted">No decks match.</p>'}</div>`;
}

export function shelfList() {
  const q = S.ui.q.shelf.toLowerCase();
  return S.state.decks.filter((d) => [d.name, d.commander].some((v) => (v || "").toLowerCase().includes(q))).map((d) => deckTile(d)).join("") || '<p class="muted">No decks match.</p>';
}

function ideasView() {
  const I = S.ui.ideas,
    visible = I.cache.filter((i) => I.filter === "all" || i.plan === I.filter),
    plans = [...new Set(I.cache.map((i) => i.plan))];
  return `<section class="panel build-own"><h3>Build from my cards</h3><p class="muted small">Find commanders and strategies your collection supports, then explore complete plans at your budget.</p>
  <div class="toolbar"><button class="btn" data-act="analyze" ${I.busy ? "disabled" : ""}>${I.busy ? "Analyzing…" : I.cache.length ? "↻ Re-analyze" : "Analyze my collection"}</button><label class="check"><input type="checkbox" data-change="ideasOwned" ${I.ownedOnly ? "checked" : ""}> Owned commanders only</label>${plans.length > 1 ? `<select data-change="ideaFilter" aria-label="Strategy">${options([["all", "All strategies"], ...plans.map((p) => [p, p])], I.filter)}</select>` : ""}</div></section>
  ${I.busy ? buildOverlay(I.msg, { title: "Reading your collection", note: "Checking which commanders and strategies your cards already support. Large collections can take a minute.", id: "ideasMsg" }) : I.msg ? `<p class="muted small" role="status">${esc(I.msg)}</p>` : ""}
  ${
    visible.length
      ? `<div class="deck-grid">${visible
          .slice(0, I.limit)
          .map((i) => {
            const idx = I.cache.indexOf(i);
            return `<article class="idea"><button class="idea-art" data-act="openIdea" data-i="${idx}" aria-label="See the full ${esc(i.commander.name)} deck">${img(art(i.commander), i.commander.name)}<span class="chip dark">${esc(i.plan)}</span></button><div class="idea-body"><button class="idea-title" data-act="openIdea" data-i="${idx}">${esc(i.commander.name)}</button><small>${esc(i.reason)}</small><div class="row between small"><span><b>${i.available}</b>/100 from your cards</span><span>${i.themeCards} on-plan</span></div>${bar(i.available / 100, "thin")}<div class="actions"><button class="btn small" data-act="openIdea" data-i="${idx}">View deck</button><button class="btn small ghost" data-act="saveIdea" data-i="${idx}">Save as deck</button></div></div></article>`;
          })
          .join("")}</div>${visible.length > I.limit ? `<button class="btn ghost block" data-act="ideasMore">Show more</button>` : ""}`
      : I.cache.length
        ? `<p class="muted">No ideas match this filter.</p>`
        : !S.state.collection.length
          ? empty("Ideas come from your cards", "Add your collection and CardStashy finds the commanders and strategies it already supports. No collection yet? Try the example, or browse decks you can almost build.", `<button class="btn" data-act="importCollection">↥ Import collection</button><button class="btn ghost" data-act="loadExample">Try example collection</button><button class="btn ghost" data-act="go" data-to="#decks/inspiration">✧ Explore starter decks</button>`)
          : empty("Find what your cards want to be", "Analysis loads card data for your whole collection in a few batched requests, then tries every legendary creature you own as a commander.")
  }`;
}

// Recent tournament results through the site's Worker: Magic Online (constructed), MTGTop8 (Commander),
// TopDeck.gg when a key is set. Matched against your cards.
const scryArt = (name) => (name ? `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}&format=image&version=art_crop` : "");
// Each meta deck gets its own art: its cover card first, then its commanders and most-played spells.
const BASIC_LAND = /^(Snow-Covered )?(Plains|Island|Swamp|Mountain|Forest)$|^Wastes$/;
const metaArtNames = (cover, deck) => [cover, ...(deck?.commanders || []).map((r) => r.name), ...[...(deck?.main || [])].filter((r) => !r.land && !BASIC_LAND.test(r.name)).sort((x, y) => y.qty - x.qty).map((r) => r.name)].filter(Boolean);
const uniqueCover = (names, used) => { const pick = names.find((n) => !used.has(n)) || names[0] || ""; if (pick) used.add(pick); return pick; };
const SOURCE_CREDIT = {
  "Magic Online (official decklists)": `Decklists from <a href="https://www.mtgo.com/decklists" target="_blank" rel="noopener">Magic Online</a> (Wizards of the Coast).`,
  "MTGTop8 (competitive Commander)": `Results and decklists from <a href="https://www.mtgtop8.com/format?f=cEDH" target="_blank" rel="noopener">MTGTop8</a>; most events are reported through <a href="https://topdeck.gg" target="_blank" rel="noopener">TopDeck.gg</a>.`,
  "TopDeck.gg": `Data provided by <a href="https://topdeck.gg" target="_blank" rel="noopener">TopDeck.gg</a>.`,
};
function tournamentPanel() {
  const fmt = S.ui.mtgMeta?.format || DEFAULT_MTG_META_FORMAT,
    M = metaState("mtg:" + fmt),
    data = M.data,
    edh = fmt === "EDH",
    label = (MTG_META_FORMATS.find((f) => f[0] === fmt) || [fmt, fmt])[1],
    chips = `<div class="fmt-chips" role="group" aria-label="Tournament format">${MTG_META_FORMATS.map(([id, name]) => `<button class="chip pick ${id === fmt ? "on" : ""}" data-act="mtgMetaFormat" data-id="${esc(id)}" aria-pressed="${id===fmt}">${esc(name)}</button>`).join("")}</div>`;
  let body;
  if (!data && M.busy) body = `<p class="muted small">Loading recent ${esc(label)} results…</p>`;
  else if (!data && M.error) body = `<div class="note warn">${esc(M.error)} <button class="link" data-act="mtgMetaReload">Try again</button></div>`;
  else if (!data) body = `<p class="muted small">Loading…</p>`;
  else {
    const c = data.coverage || {},
      decks = data.decks.slice(0, 30),
      usedArt = new Set(),
      rowArt = new Set(),
      when = new Date(data.fetchedAt || M.at).toLocaleDateString([], { month: "short", day: "numeric" });
    const counts =
      c.challenges !== undefined
        ? `${c.challenges} Challenge${c.challenges === 1 ? "" : "s"} (${c.players.toLocaleString()} ${c.players === 1 ? "entry" : "entries"}, ${c.challengeLists} ranked list${c.challengeLists === 1 ? "" : "s"} published)${c.leagues ? ` + ${c.leagueLists} League 5-0 list${c.leagueLists === 1 ? "" : "s"} from ${c.leagues} League${c.leagues === 1 ? "" : "s"} (field size not published)` : ""}`
        : `${c.events} event${c.events === 1 ? "" : "s"}${c.players ? ` · ${c.players.toLocaleString()} ${c.players === 1 ? "entry" : "entries"}` : ""} · ${data.decks.length} published list${data.decks.length === 1 ? "" : "s"}`;
    body = `<details class="meta-source"><summary>${esc(label)} · last ${data.days} days · ${esc(String(data.source).replace(/\s*\(.*\)$/, ""))} · updated ${esc(when)}${data.stale ? " · <span class=\"warn-text\">last good data</span>" : ""}</summary><p>Tournament-backed: ${counts}. ${esc(data.shareNote || "Shares are of the published lists shown here — not overall popularity or win rate.")}${data.labelNote ? " " + esc(data.labelNote) : ""}</p></details>
      ${
        data.decks.length || data.archetypes.length
          ? `<div class="section-head"><h2>${edh ? "Top commanders" : "Top decks right now"}</h2><button class="link small" data-act="mtgMetaReload">⟳ Refresh</button></div><div class="arch-grid">${data.archetypes
              .slice(0, 8)
              .map((a) => {
                const art = a.art || scryArt(uniqueCover(metaArtNames(a.cover, data.decks.find((d) => d.key === a.best)), usedArt));
                return `<button class="arch ${art ? "has-art" : "no-cover"}" data-act="mtgProven" data-key="${esc(a.best)}" ${a.best ? "" : "disabled"}>${art ? `<img class="arch-art" src="${esc(art)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span class="arch-art arch-art-fallback" aria-hidden="true"></span>`}<span class="arch-body"><b class="clamp2">${esc(a.name)}</b><small>${edh && Number.isFinite(a.conversion) ? `${(a.share * 100).toFixed(1)}% of entries · ${Math.round(a.conversion * 100)}% top-cut rate` : `${a.lists} list${a.lists === 1 ? "" : "s"} · ${Math.round(a.share * 100)}%`}</small>${bar(a.share / (data.archetypes[0]?.share || 1))}</span></button>`;
              })
              .join("")}</div>
      <div class="section-head"><h2>Recent top lists</h2></div><div class="list">${decks
        .map((d) => {
          const names = [...d.commanders, ...d.main],
            total = names.reduce((a, r) => a + r.qty, 0),
            have = names.reduce((a, r) => a + Math.min(r.qty, inv(r.name).owned), 0),
            cost = names.reduce((a, r) => a + Math.max(0, r.qty - inv(r.name).owned) * (Number(meta(r.name)?.prices?.usd) || 0), 0),
            priced = names.every((r) => meta(r.name) || r.land),
            cover = d.art || scryArt(uniqueCover(metaArtNames(d.cover, d), rowArt));
          return `<button class="meta-row" data-act="mtgProven" data-key="${esc(d.key)}"><span class="meta-art">${cover ? `<img class="mini-art" src="${esc(cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span><span class="meta-main"><b class="ellip">${esc(d.name)}</b><small class="muted ellip">${esc(d.place)} · ${esc(d.event)}${d.players ? ` · ${d.players} players` : ""}${d.record ? " · " + esc(d.record) : ""}</small><span class="meta-own">${bar(total ? have / total : 0)}<small>${total ? Math.round((have / total) * 100) : 0}% owned${priced && have < total ? ` · ${usd(cost, 0)} to finish` : ""}</small></span></span></button>`;
        })
        .join("")}</div>`
          : `<p class="muted small">No ${esc(label)} events with published lists recently. Try another format.</p>`
      }
      <p class="foot">${SOURCE_CREDIT[data.source] || ""}</p>`;
  }
  return `<section class="panel"><h3>Tournament results</h3>${chips}${body}</section>`;
}

function inspirationView() {
  const st = S.state,
    q = S.ui.q.ref.toLowerCase(),
    refs = (st.references || []).filter((d) => [d.name, d.commander, d.source?.author, d.source?.website].some((v) => (v || "").toLowerCase().includes(q)));
  return `${tournamentPanel()}${finderPanel()}
  <h2 class="section-title">Saved decks</h2><p class="muted">Save decks you admire — community lists, shared links or precons — with credit to the creator. Match them to your cards and build your own version.</p>
  <div class="toolbar"><button class="btn" data-act="importReference">↥ Save a deck idea</button>${(st.references || []).length > 3 ? `<input type="search" value="${esc(S.ui.q.ref)}" placeholder="Search saved ideas…" data-input="refSearch">` : ""}</div>
  <div class="deck-grid">${refs
    .map((d) => {
      const t = comparisonTotals(rowsFor({ ...d, id: "reference:" + d.id }));
      return `<article class="idea"><div class="idea-art">${img(coverOf(d), d.name)}<span class="chip dark">${esc(d.source?.kind || d.format)}</span></div><div class="idea-body"><b>${esc(d.name)}</b><small>${esc(d.commander || "")}${d.source?.author ? " · by " + esc(d.source.author) : ""}${d.source?.website ? " · " + esc(d.source.website) : ""}</small><div class="row between small"><span><b>${t.covered}</b>/${t.copies} owned</span><span>${usd(t.pricedGap, 0)} to finish</span></div>${bar(t.copies ? t.covered / t.copies : 0, "thin")}<div class="actions wrap"><button class="btn small" data-act="copyRef" data-id="${esc(d.id)}">Build my version</button>${d.source?.url ? `<a class="link small" href="${esc(safeHref(d.source.url))}" target="_blank" rel="noopener noreferrer">Original</a>` : ""}<button class="link small" data-act="exportRef" data-id="${esc(d.id)}">Export</button><button class="link small danger" data-act="deleteRef" data-id="${esc(d.id)}">Remove</button></div></div></article>`;
    })
    .join("")}</div>
  <section class="panel"><h3>Precons</h3><p class="muted small">Find a preconstructed Commander deck by product name (MTGJSON), preview it against your collection, then save it.</p><div class="toolbar"><button class="btn ghost" data-act="loadPrecons" ${S.ui.precon.busy ? "disabled" : ""}>${S.ui.precon.index.length ? "Reload list" : "Load precon list"}</button>${S.ui.precon.index.length ? `<input type="search" value="${esc(S.ui.q.precon)}" placeholder="Product or deck name…" data-input="preconSearch">` : ""}</div>${S.ui.precon.msg ? `<p class="muted small">${esc(S.ui.precon.msg)}</p>` : ""}<div id="preconList">${preconList()}</div></section>`;
}

/* ---------- Decks I can almost build ---------- */

// Free copies per card (owned minus copies reserved or locked in assembled decks), computed once.
export function availability() {
  const owned = new Map(),
    held = new Map();
  for (const e of S.state.collection) {
    const k = key(e.name);
    owned.set(k, (owned.get(k) || 0) + e.qty);
    held.set(k, (held.get(k) || 0) + (e.reserved || 0));
  }
  for (const d of S.state.decks) if (d.locked) for (const c of d.cards) held.set(key(c.name), (held.get(key(c.name)) || 0) + c.qty);
  return (name) => Math.max(0, (owned.get(key(name)) || 0) - (held.get(key(name)) || 0));
}

// "Assume I have basic lands" (on by default): basics are left out of cost and ownership, and shown separately.
const basic = (n) => S.ui.finder.basics && isBasic(meta(n));

export function finderCandidates() {
  const avail = availability(),
    out = [];
  for (const d of S.state.references || [])
    out.push({ kind: "saved", id: d.id, deck: d, source: d.source?.kind === "Shared deck" ? `Shared by ${d.source.author || "a player"}` : d.source?.kind === "MTGJSON precon" ? "Precon" : d.source?.author ? `by ${d.source.author}` : "Saved deck" });
  const savedNames = new Set((S.state.references || []).map((d) => key(d.name)));
  for (const p of S.ui.finder.precons) if ((p.format || "Commander") === "Commander" && !savedNames.has(key(p.name))) out.push({ kind: "precon", id: p.file, deck: p, source: `Precon · ${p.released?.slice(0, 4) || ""}` });
  for (const x of out) {
    x.score = buildability(x.deck, avail, (n) => priceOf(n), basic);
    x.identity = meta(x.deck.commander)?.color_identity || [];
  }
  return out;
}

function finderPanel() {
  const F = S.ui.finder,
    all = finderCandidates(),
    list = rankBuildable(all, { maxCost: F.max === "" ? null : Number(F.max), query: F.q, colors: F.colors, sort: F.sort }),
    noCards = !S.state.collection.length;
  return `<section class="panel finder"><p class="eyebrow">Find decks</p><h2>Decks you can almost build</h2>
  <p class="muted small">Decks ranked by what it costs to finish them from your collection.${noCards ? " <b>Add your collection first</b>, until then every card counts as missing." : ""}</p>
  <div class="finder-controls">
    <label>Max to finish $<input type="number" min="0" step="5" value="${esc(F.max)}" placeholder="Any" data-change="finderMax"></label>
    <label>Colors<select data-change="finderColors">${options([["", "Any"], ["W", "White"], ["U", "Blue"], ["B", "Black"], ["R", "Red"], ["G", "Green"]], F.colors)}</select></label>
    <label>Sort<select data-change="finderSort">${options([["cost", "Cheapest to finish"], ["owned", "Most owned"]], F.sort)}</select></label>
    <label class="check span-all"><input type="checkbox" data-change="finderBasics" ${F.basics ? "checked" : ""}> Assume I have basic lands <span class="muted">(lands are listed separately)</span></label>
    <label class="span-all">Commander or deck<input type="search" value="${esc(F.q)}" placeholder="e.g. Atraxa, tokens" data-input="finderSearch" autocomplete="off"></label>
  </div>
  <div class="row between wrap"><span class="muted small">${all.length ? `${list.length} of ${all.length} deck${all.length === 1 ? "" : "s"}` : "No decks checked yet"}${F.msg ? " · " + esc(F.msg) : ""}</span><button class="btn ghost small" data-act="finderPrecons" ${F.busy ? "disabled" : ""}>${F.busy ? "Checking…" : F.precons.length ? "Check 10 more precons" : "Check the 10 newest precons"}</button></div>
  <div class="finder-list">${list
    .slice(0, F.limit)
    .map((x) => {
      const sc = x.score,
        top = sc.need.slice(0, 3).map((n) => esc(n.name)).join(", ");
      return `<article class="finder-item"><div class="finder-art">${img(art(meta(x.deck.commander)) || art(meta(x.deck.cards[0]?.name)), x.deck.name)}</div><div class="finder-main">
        <div class="row between"><b class="ellip">${esc(x.deck.name)}</b><span class="chip">${esc(x.source)}</span></div>
        <small class="muted ellip">${colorDots(meta(x.deck.commander))} ${esc(x.deck.commander || "")}</small>
        <div class="row between small"><span><b>${pct(sc.ratio)}</b> owned · need ${sc.missing}</span><span><b>${sc.missing ? usd(sc.cost) : "$0"}</b>${sc.unknown ? ` <span class="muted">+ ${sc.unknown} unknown</span>` : ""} to finish</span></div>
        ${bar(sc.ratio, "thin")}
        ${sc.skipped ? `<small class="warn-text">Assumes you have ${sc.skipped} basic lands — not counted from your collection</small>` : ""}
        ${sc.missing ? `<details><summary class="small">Missing cards${top ? ` · priciest: ${top}` : ""}</summary><div class="list compact">${sc.need.map((n) => `<button class="mini-row" data-act="card" data-name="${esc(n.name)}"><span class="ellip">${n.qty > 1 ? n.qty + "× " : ""}${esc(n.name)}</span><span class="small">${n.price === null ? "Unknown" : usd(n.price * n.qty)}</span></button>`).join("")}</div></details>` : `<p class="small ok-text">You own every card.</p>`}
        <div class="actions wrap"><button class="btn small" data-act="finderBuild" data-kind="${x.kind}" data-id="${esc(x.id)}">Make my version</button>${x.kind === "precon" ? `<button class="btn ghost small" data-act="finderSave" data-id="${esc(x.id)}">Save</button>` : ""}</div>
      </div></article>`;
    })
    .join("")}</div>
  ${list.length > F.limit ? `<button class="btn ghost block" data-act="finderMore">Show more</button>` : ""}
  ${all.length && !list.length ? `<p class="muted small">No decks match — raise the price limit or clear the filters.</p>` : ""}
  <p class="foot">Prices are Scryfall estimates. Making your own copy doesn't change your collection.</p></section>`;
}

/* ---------- Shared deck page (#shared/…) ---------- */

export function sharedPage() {
  const sh = S.ui.shared;
  if (sh.error) return empty("Can’t open this deck", esc(sh.error), `<button class="btn" data-act="go" data-to="#home">Go home</button>`);
  if (!sh.deck) return `<p class="muted center pad">Opening shared deck…</p>`;
  const d = { ...sh.deck, id: "shared" },
    avail = availability(),
    sc = buildability(d, avail, (n) => priceOf(n), basic),
    p = engineProfile(d, S.catalog),
    br = d.format === "Commander" ? bracketEstimate(d, S.catalog) : null,
    fm = formatOf(d),
    v = validateDeck(d, S.catalog, [], []),
    rules = v.issues,
    target = fm.size,
    g = goldfishFor(d),
    lands = p.counts.Lands,
    nonCmd = sumQty(d.cards.filter((c) => !fm.commander || key(c.name) !== key(d.commander))),
    odds = nonCmd >= 7 ? atLeastLands(nonCmd, lands, 7, 3) : null,
    // The link carries the sideboard too; it is listed after the main deck groups, and like the
    // deck page it counts only copies the main deck has not already taken.
    side = aggregateCards(d.side || []),
    mainQty = new Map(aggregateCards(d.cards).map((c) => [key(c.name), c.qty])),
    groups = {};
  for (const c of aggregateCards(d.cards)) {
    const m = meta(c.name),
      t = key(c.name) === key(d.commander) ? "Commander" : !m ? "Unresolved" : isLand(m) ? "Lands" : (["Creature", "Planeswalker", "Artifact", "Enchantment", "Instant", "Sorcery", "Battle"].find((x) => typeText(m).includes(x)) || "Other") + "s";
    (groups[t] = groups[t] || []).push(c);
  }
  const order = ["Commander", "Creatures", "Planeswalkers", "Artifacts", "Enchantments", "Instants", "Sorcerys", "Battles", "Others", "Lands", "Unresolved"];
  return `${deckShell({game:"mtg",source:"shared",artHtml:img(art(meta(d.commander)) || art(meta(d.cards[0]?.name)), d.name, "hero-art"),title:d.name,
    back:`<button class="icon light" data-act="go" data-to="#home" aria-label="Home">←</button>`,
    badge:"Shared deck",format:`<span class="chip dark">Magic · ${esc(fm.name)}</span>${fm.commander ? colorDots(meta(d.commander)) : ""}`,
    line:`${fm.commander ? esc(d.commander || "") : ""}${fm.commander && d.author ? " · " : ""}${d.author ? `by <b>${esc(d.author)}</b>` : ""}`,
    stats:[
      {value:`${sumQty(d.cards)}/${target}`,label:"cards",tone:(fm.exact ? sumQty(d.cards) === target : sumQty(d.cards) >= target) ? "" : "warn"},
      {value:shownPower(mtgPower(d)) ?? "—",label:shownPower(mtgPower(d)) == null ? "power unavailable" : "power"},
      ...(br ? [{value:br.bracket,label:"bracket est."}] : []),
      {value:d.budget !== null ? usd(d.budget, 0) : "—",label:"budget"}],
    actions:[{label:"Make my version",primary:true,attrs:'data-act="sharedBuild"'},{label:"Save to Inspiration",attrs:'data-act="sharedSave"'},{label:"Copy list",attrs:'data-act="sharedCopy"'}]})}
  ${d.about ? `<section class="panel"><h3>About this deck</h3><p class="about">${esc(d.about)}</p><p class="foot">Written by ${esc(d.author || "the person who shared it")}.</p></section>` : ""}
  <section class="panel"><div class="row between"><h3>Match against my collection</h3><span class="chip ${sc.missing ? "" : "ok"}">${pct(sc.ratio)} owned</span></div>
    ${S.state.collection.length ? `<div class="kpis small"><div class="kpi"><b>${sc.owned}</b><span>you own</span></div><div class="kpi"><b>${sc.missing}</b><span>missing</span></div><div class="kpi"><b>${usd(sc.cost, 0)}</b><span>to finish${sc.unknown ? ` · ${sc.unknown} unknown` : ""}</span></div></div>${bar(sc.ratio, "good")}` : `<p class="muted small">Add your collection to see what you already own. <button class="link" data-act="importCollection">Import collection</button></p>`}
    <p class="foot">Counts only your free copies${sc.skipped ? ` and assumes you have the ${sc.skipped} basic lands (change this under Decks → Find decks)` : ""}. The person who shared this can’t see your collection, and their link doesn’t include theirs.</p></section>
  <section class="panel"><h3>Automated checks</h3>
    <ul class="checks">
      <li class="${rules.length ? "bad-text" : "ok-text"}">${rules.length ? `● ${rules.length} check${rules.length === 1 ? "" : "s"} outstanding: ${esc(rules.slice(0, 3).map((i) => i.text).join(" "))}` : "✓ Card count, colors, legality and copy limits pass"}</li>
      <li>Lands <b>${lands}</b> · ramp <b>${p.counts.Ramp}</b> · draw <b>${p.counts.Draw}</b> · removal <b>${p.counts.Removal}</b> · average mana value <b>${p.avg === null ? "—" : p.avg.toFixed(2)}</b></li>
      ${odds !== null ? `<li>${pct(odds)} of opening hands have 3+ lands</li>` : ""}
      ${g ? `<li>Test games: ${pct(g.landsBy4)} hit 4 lands by turn 4${g.commander ? ` · commander on curve ${pct(g.commander.onCurve ?? 0)}` : ""}</li>` : ""}
      ${br ? `<li>Bracket estimate <b>${br.bracket} · ${esc(br.name)}</b>${br.reasons.length ? ` (${esc(br.reasons.join(", "))})` : ""}</li>` : ""}
    </ul><p class="foot">Calculated by CardStashy from the list and card text — simulations and estimates, not win rates.</p></section>
  <section class="panel"><h3>Full list</h3>${[...order.filter((t) => groups[t]).map((t) => [t === "Sorcerys" ? "Sorceries" : t, groups[t]]), ...(side.length ? [["Sideboard", side]] : [])]
    .map(([title, rows]) => `<p class="list-head">${title} <span class="muted">${sumQty(rows)}</span></p><div class="list compact">${rows
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => {
        const have = Math.min(c.qty, Math.max(0, avail(c.name) - (title === "Sideboard" ? mainQty.get(key(c.name)) || 0 : 0)));
        return `<button class="mini-row" data-act="card" data-name="${esc(c.name)}"><span class="row ellip">${manaCost(meta(c.name))}<span class="ellip">${c.qty}× ${esc(c.name)}</span></span><span class="small ${S.state.collection.length ? (have >= c.qty ? "ok-text" : "warn-text") : "muted"}">${S.state.collection.length ? (have >= c.qty ? "owned" : "need " + (c.qty - have)) : usd(priceOf(c.name))}</span></button>`;
      })
      .join("")}</div>`)
    .join("")}</section>
  <p class="foot share-legal">CardStashy is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. &copy;Wizards of the Coast LLC.</p>`;
}

export function shareSheet(d, link = "") {
  return `<div class="sheet-head"><h2>Share this deck</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
  <p class="muted small">Anyone with the link can view the list, match it against their own collection and make their own version. No account needed.</p>
  <label class="field">Shown as creator<input id="shareAuthor" maxlength="60" value="${esc(S.state.settings.authorName || "")}" placeholder="Your name or handle"></label>
  <label class="field">About this deck <span class="muted small">(optional)</span><textarea id="shareAbout" rows="5" maxlength="1500" placeholder="How it wins, what to keep in an opening hand, weak spots, budget swaps…">${esc(d.about || "")}</textarea></label>
  <div class="note"><b>What’s shared:</b> deck name, commander, format, focus, budget, your note and the card list.<br><b>Never shared:</b> your collection, which cards you own, values or play log.</div>
  <button class="btn block" data-act="shareMake">${link ? "Update link" : "Create link"}</button>
  ${link ? `<div class="share-link"><input id="shareLink" readonly value="${esc(link)}" aria-label="Share link"><div class="actions wrap"><button class="btn" data-act="shareCopy">Copy link</button>${typeof navigator !== "undefined" && navigator.share ? `<button class="btn ghost" data-act="shareNative">Share…</button>` : ""}<a class="btn ghost" href="${esc(safeHref(link))}" target="_blank" rel="noopener">Preview</a></div><p class="foot">${link.length.toLocaleString()} characters. The link holds the list itself, so changes you make later need a new link.</p></div>` : ""}`;
}

export function preconList() {
  const q = S.ui.q.precon.toLowerCase();
  if (!S.ui.precon.index.length) return "";
  return `<div class="list compact">${S.ui.precon.index
    .filter((d) => /commander/i.test(d.type || "") || q)
    .filter((d) => (d.name + " " + d.code + " " + d.type).toLowerCase().includes(q))
    .sort((a, b) => String(b.releaseDate || "").localeCompare(String(a.releaseDate || "")))
    .slice(0, 30)
    .map((d) => `<button class="mini-row" data-act="previewPrecon" data-file="${esc(d.fileName)}"><span class="ellip">${esc(d.name)} <span class="muted">· ${esc(d.code)} ${esc((d.releaseDate || "").slice(0, 4))}</span></span><span class="link">Preview</span></button>`)
    .join("") || '<p class="muted small">No match.</p>'}</div>`;
}

/* ---------- Deck page ---------- */

export function deckPage() {
  const d = currentDeck();
  if (!d) return empty("Deck not found", "It may have been deleted.", `<button class="btn" data-act="go" data-to="#decks">Back to decks</button>`);
  const t = totalsFor(d),
    mainCopies = sumQty(d.cards), sideCopies = sumQty(d.side || []),
    p = engineProfile(d, S.catalog),
    v = deckValue(d.cards, S.catalog, S.state.priceChoices),
    fm = formatOf(d),
    target = fm.size,
    // No shopping on the Deck page: what is missing is a collection filter, not a store.
    // "upgrade" is the Fill panel ("Fill N slots" opens it); the old Matchups tab folded into Power.
    tab = S.ui.deckTab === "shop" ? "cards" : S.ui.deckTab === "matchups" ? "engine" : S.ui.deckTab,
    tabs = [["cards", "Cards", "cardStack"], ["rules", "Rules", "book"], ["engine", "Power", "trophy"], ["versions", "Versions", "viewStacks"], ["playtest", "War Chest", "random"]];
  const power = shownPower(mtgPower(d)), countOk = fm.exact ? mainCopies === target : mainCopies >= target;
  return `${deckShell({game:"mtg",source:"mine",artHtml:img(coverOf(d), d.name, "hero-art"),title:d.name,
    back:`<button class="icon light" data-act="go" data-to="#decks" aria-label="Back to decks">←</button>`,
    menu:`<button class="ds-menu" data-act="deckMenu" aria-label="Deck options for ${esc(d.name)}" title="Rename, format, deck box, delete">⋯</button>`,
    badge:"My deck",
    format:`<span class="chip dark" title="${esc(sizeLabel(fm))}${fm.note ? " · " + esc(fm.note) : ""}">Magic · ${esc(fm.name)}</span>${fm.commander ? colorDots(meta(d.commander)) : ""}${d.locked ? '<span class="chip dark">Assembled</span>' : ""}`,
    // Brief 4: the incomplete-draft note is a tag beside "to review"; a tap shows the details under it.
    legality:reviewBadge(d) + (mainCopies < target ? (() => { const warns = (d.buildDiagnostics?.warnings || []).slice(0, 2); return warns.length ? `<details class="ds-note-tag warn"><summary>Incomplete draft</summary><div class="ds-note-pop"><p class="small"><b>Incomplete draft: ${((n) => `${n} ${n === 1 ? "slot remains" : "slots remain"}`)(target - mainCopies)}</b></p>${warns.map(w => `<p class="small">${esc(w)}</p>`).join("")}</div></details>` : `<span class="ds-note-tag warn" title="Incomplete draft: ${((n) => `${n} ${n === 1 ? "slot remains" : "slots remain"}`)(target - mainCopies)}">Incomplete draft</span>`; })() : ""),
    line:fm.commander ? `<span class="deck-hero-commander">${esc(d.commander || "No commander yet")}</span>` : "",
    stats:[
      {value:`${mainCopies}/${target}`,label:"cards"+(sideCopies ? ` · ${sideCopies} sideboard` : ""),tone:countOk ? "" : "warn"},
      {value:`${t.covered}/${t.copies}`,label:"owned"},
      // An incomplete draft has empty slots, so a purchase total would mislead.
      mainCopies < target ? {value:`${target - mainCopies}`,label:target - mainCopies === 1 ? "open slot" : "open slots",tone:"warn"} : {value:usd(t.pricedGap, 0)+(t.unpriced ? "+" : ""),label:t.unpriced ? "to finish · some unpriced" : "to finish"},
      {value:power ?? "—",label:power == null ? "power unavailable" : "power",attrs:`data-act="deckTab" data-id="engine"${deckBracket(d) != null ? ` data-bracket="${deckBracket(d)}"` : ""}`}],
    owned:t.copies ? t.covered / t.copies : 0,
    actions:[
      {html:`<button class="btn ds-primary deck-play-cpu cs-plate" data-act="deckPlayCpu" data-id="${esc(d.id)}" data-desktop-play-entry="practice" hidden disabled><span class="cs-plate-label">Practice</span></button>`},
      {label:"War Chest",attrs:'data-act="deckTab" data-id="playtest"'},
      {label:"Share",attrs:'data-act="deckShare"'}]})}
  <nav class="tabs" role="tablist">${tabs.map(([id, l, icon]) => `<button role="tab" aria-selected="${tab === id}" class="${tab === id ? "on" : ""}" data-act="deckTab" data-id="${id}">${labelIcon(icon)}${l}</button>`).join("")}</nav>
  ${fm.commander && !canLead(meta(d.commander), fm) && tab !== "engine" ? `<button class="note warn block-note" data-act="deckTab" data-id="engine">⚠ No ${fm.commander === "planeswalker" ? "Oathbreaker" : "commander"} set — tap to choose one so colors and synergy are checked.</button>` : ""}
  <div class="deck-body" data-tab="${tab}">${{ rules: ()=>interactiveRules("mtg", {format:d.format}), cards: (d, t) => deckCards(d, t, p.curve), engine: deckEngine, matchups: deckMatchups, upgrade: deckUpgrade, versions: deckVersions, playtest: (d) => warChestMarkup({deck:{id:d.id,name:d.name},resume:chestResume("mtg")}) + `<section class="wc-draw" id="chestDraw"><h3>Draw a hand</h3>${deckPlaytest(d)}</section>`, shop: deckShop }[tab](d, t)}</div>`;
}

function reviewBadge(d) {
  const r = deckReview(d, S.catalog, S.state.collection, S.state.decks),
    bad = r.some((x) => x.level === "bad");
  return r.length
    ? `<button class="review-badge ${bad ? "bad" : "warn"}" data-act="deckReview">${bad ? "●" : "▲"} ${r.length} to review</button>`
    : `<button class="review-badge ok" data-act="deckReview">✓ Nothing to review</button>`;
}

export function deckReviewSheet(d) {
  const r = deckReview(d, S.catalog, S.state.collection, S.state.decks);
  return `<div class="sheet-head"><h2>Deck review</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
  ${
    r.length
      ? `<p class="muted small">${r.length} thing${r.length > 1 ? "s" : ""} worth a look in ${esc(d.name)}. <span class="bad-text">●</span> breaks a rule · <span class="warn-text">▲</span> worth reviewing.</p>
  <div class="review-list">${r
    .map(
      (x) => `<div class="review-item ${x.level}"><span class="review-icon" aria-hidden="true">${x.level === "bad" ? "●" : "▲"}</span><div class="review-main">
      <div class="row between"><b>${esc(x.title)}</b><span class="chip">${x.level === "bad" ? "Rule" : x.heuristic ? "Guideline" : "Check"}</span></div>
      <p class="small muted">${esc(x.detail)}</p>
      ${x.cards?.length ? `<p class="small">${x.cards.slice(0, 8).map((n) => `<button class="link" data-act="card" data-name="${esc(n)}" data-deck="${esc(d.id)}">${esc(n)}</button>`).join(", ")}${x.cards.length > 8 ? ` +${x.cards.length - 8} more` : ""}</p>` : ""}
      ${x.action ? `<button class="btn ghost small" data-act="${x.action.act}"${x.action.id ? ` data-id="${esc(x.action.id)}"` : ""}${x.action.role ? ` data-role="${x.action.role}"` : ""}>${esc(x.action.label)} →</button>` : ""}
    </div></div>`,
    )
    .join("")}</div>`
      : `<div class="empty"><div class="empty-mark" aria-hidden="true">✓</div><h3>Nothing to review</h3><p>Card count, colors, legality and copy limits pass${sumQty(d.cards) >= formatOf(d).size * 0.9 ? ", and land, ramp, draw and removal counts are in normal ranges" : ""}.</p></div>`
  }
  <p class="foot">Refresh before an event. Guidelines are rules of thumb, not requirements.</p>`;
}

const CATS = ["Commander", "Creatures", "Planeswalkers", "Artifacts", "Enchantments", "Instants", "Sorceries", "Battles", "Lands", "Unresolved"];

// Meta / staple tally for the deck, and owned staples that could replace no-emblem cards.
function mtgDeckEmblems(d) {
  const f = formatOf(d),
    cmd = hasCommander(d) && d.commander ? meta(d.commander) : null,
    ident = new Set(cmd?.color_identity || []),
    rows = aggregateCards(d.cards).map((c) => ({ key: key(c.name), name: c.name, card: meta(c.name), qty: c.qty })),
    inDeck = new Set(rows.map((r) => r.key)),
    seen = new Set(),
    spares = [];
  for (const e of S.state.collection) {
    const k = key(e.name);
    if (inDeck.has(k) || seen.has(k)) continue;
    seen.add(k);
    spares.push({ key: k, name: e.name, card: meta(e.name), spare: inv(e.name).available });
  }
  const isCreature = (c) => /Creature/.test(typeText(c) || "");
  const res = deckEmblems("mtg", rows, spares, {
    fits: (c) => (!f.legality || legalityIn(c, f) === "legal") && (!cmd || (c.color_identity || []).every((x) => ident.has(x))) && !isLand(c),
    sameSlot: (a, b) => isCreature(a) === isCreature(b),
    protect: (r) => isLand(r.card) || (cmd && key(r.name) === key(d.commander)),
  });
  return deckEmblemHtml("mtg", res, {
    cardAttrs: (x) => `data-act="card" data-name="${esc(x.name)}"`,
    swapAttrs: (s) => `data-act="deckEmbSwap" data-out="${esc(s.out.name)}" data-in="${esc(s.in.name)}"`,
  });
}

// The card area, Arena style: one toolbar (search, filter chips, grouping, view), the cards,
// then what the deck needs and how to take it to the table. Adding a card opens from the toolbar.
const DECK_CHIPS = [["all", "All"], ["creatures", "Creatures"], ["spells", "Spells"], ["lands", "Lands"], ["missing", "Missing"]];
// The deck's mana curve on the Cards tab (insights.js engineProfile: spells only). Each bar is a mana value filter on the list.
export function deckCurve(curve = [], picked = []) {
  const max = Math.max(1, ...curve), labels = ["0", "1", "2", "3", "4", "5", "6", "7+"];
  return `<div class="deck-curve" role="group" aria-label="Mana curve">${labels.map((l, i) => { const k = curve[i] || 0, on = picked.includes(i);
    return `<button type="button" class="deck-curve-bar${on ? " on" : ""}" data-act="deckMana" data-mv="${i}" aria-pressed="${on}" aria-label="Mana value ${l}, ${k} card${k === 1 ? "" : "s"}"><em>${k || ""}</em><u style="height:${Math.round(k / max * 100)}%"></u><s>${l}</s></button>`; }).join("")}</div>`;
}
function deckCards(d, t, curve = null) {
  const target = formatOf(d).size, mainCopies = sumQty(d.cards), short = mainCopies < target;
  const filter = DECK_CHIPS.some(([id]) => id === S.ui.deckFilter) ? S.ui.deckFilter : "all";
  const chips = DECK_CHIPS.filter(([id]) => id !== "missing" || t.missing).map(([id, label]) => `<button type="button" class="deck-chip${id === filter ? " on" : ""}" data-act="deckChip" data-id="${id}" aria-pressed="${id === filter}">${label}${id === "missing" ? ` <b>${t.missing}</b>` : ""}</button>`).join("");
  const fill = short ? (d.format === "Commander" ? `<button class="btn ghost" data-act="deckTab" data-id="upgrade">Fill ${((n) => `${n} slot${n === 1 ? "" : "s"}`)(target - mainCopies)}</button>` : `<button class="btn ghost" data-act="formatSearch">Find ${esc(formatOf(d).name)} cards</button>`) : "";
  const need = t.missing ? `<b>${t.missing}</b> not in your collection yet` : "Every listed card is in your collection";
  return `${curve ? deckCurve(curve, S.ui.deckMana || []) : ""}<div class="deck-toolbar">
    <input type="search" value="${esc(S.ui.q.deck)}" placeholder="Search" data-input="deckSearch" aria-label="Search deck">
    <div class="deck-chips" role="group" aria-label="Show">${chips}</div>
    <select class="deck-group" data-change="deckSort" aria-label="Group by">${options([["type", "By type"], ["mv", "By mana value"], ["role", "By role"], ["price", "By price"]], S.ui.deckSort)}</select>
    <button type="button" class="deck-add-toggle" data-act="deckAddToggle" aria-expanded="false" aria-controls="deckAddRow" title="Add a card">+ Add</button>
    ${viewControl("mtg","deck")}
  </div>
  <div class="add-row deck-add-row" id="deckAddRow" hidden><input id="deckAddName" placeholder="Add a card by name" data-enter="deckAdd" aria-label="Card name to add" autocomplete="off"><button class="btn" data-act="deckAdd">Add</button></div>
  ${deckViewer("mtg",`<div id="deckList">${deckList(d)}</div>${mtgSideboard(d)}`,{controls:false})}
  ${mtgDeckEmblems(d)}
  <section class="deck-table-footer" aria-label="Take it to the table">
    <div><h3>Take it to the table</h3><p><span>${t.covered}/${t.copies} owned</span> · ${need}</p>${bar(t.copies ? t.covered / t.copies : 0)}</div>
    <div class="deck-table-actions">${fill}${t.missing ? `<button class="btn ghost" data-act="acquire">I got cards</button>` : ""}<button class="btn ghost" data-act="deckCopy">Copy list</button><button class="btn ghost" data-act="gameNight">Game Night</button><button class="btn" data-act="deckExport">Export list</button></div>
  </section>`;
}

// Matchups: this deck against the decks winning in its format, then the games you log.
export const mtgFieldKey = (d) => { const mk = mtgMetaKey(d); return mk ? mk + "|" + (metaState(mk)?.at || 0) : null; };
function deckMatchups(d) { return renderMagicMatchups({...d,art:coverOf(d)}); }
// Commander: four-player pods against the decks winning Commander tournaments (cEDH). Your deck
// and three of them, seats shuffled; an even share is 25%. Speed comes from each list's bracket
// and speed cards (podSpeed), so a precon isn't treated like a tournament deck.
const podMemo = new Map();
function commanderPods(d, fm, mk, st, base) {
  const pod = { ...base, pod: true, modelNote: "each deck's kill turn from its bracket, fast mana and tutors, the table aiming its answers at whoever is ahead", fieldLabel: "in Commander tournaments (cEDH)" };
  if (!mk) return matchupsTab({ ...pod, unsupported: "Commander tournament results aren't loaded yet." });
  if (sumQty(d.cards) < fm.size) return matchupsTab({ ...pod, unsupported: `Finish the deck first: pods compare complete ${fm.size}-card decks (this one has ${sumQty(d.cards)}).` });
  const fkey = mtgFieldKey(d);
  if (!st.field || st.fieldKey !== fkey) { const cached = metaState(mk)?.data ? fieldStore.get(fkey) : null; if (cached?.every((f) => f.shift != null)) { st.field = cached; st.fieldKey = fkey; } }
  if (!st.field?.length || st.fieldKey !== fkey) return matchupsTab({ ...pod, field: [] });
  const rows = d.cards.map((r) => ({ qty: r.qty, c: meta(r.name) })).filter((r) => r.c), p = mtgPower(d),
    // The same 100-card goldfish and counts the field's decks are measured with.
    cp = mtgConstructedPower(d, S.catalog, key, fm.size),
    me = podProfile(profileOf("mtg", { ...p, goldfish: cp.goldfish, stats: cp.stats }, rows), podSpeed(d, S.catalog));
  if (!me) return matchupsTab({ ...pod, unsupported: "This deck's cards are still loading. Open the Power tab once, then come back." });
  // A copy of a field archetype keeps that archetype's calibration.
  const twin = p.match?.sim >= 0.6 ? st.field.find((f) => String(f.name).toLowerCase() === String(p.match.archetype).toLowerCase()) : null;
  const sig = fkey + "|" + JSON.stringify(d.cards) + "|" + (twin?.shift ?? 0);
  if (!podMemo.has(sig)) podMemo.set(sig, simulatePod(me, st.field, { shift: twin?.shift ?? 0 }));
  const res = podMemo.get(sig);
  if (!res) return matchupsTab({ ...pod, unsupported: "Couldn't simulate pods for this deck." });
  const sims = st.field.map((f) => ({ ...f, sim: { win: res.per.get(f) ?? res.win, onPlay: res.seats[0], onDraw: res.seats[3], reasons: res.reasons }, plan: null }));
  return matchupsTab({ ...pod, ...fieldSummary(sims, d.results || [], st, mtgListSig(d)), podWin: res.win, seats: res.seats, speed: me.speed });
}
// The calibration of the field archetype this deck copies (see calibrateField), else 0.
export const mtgBias = (p, field) => { const m = p?.match; if (!canBorrowResults(p)) return 0; const f = (field || []).find((x) => String(x.name).toLowerCase() === String(m.archetype).toLowerCase()); return f?.bias || 0; };
export const mtgListSig = (d) => listSig({ main: d.cards, side: d.side || [] });
// Only games played with this exact list feed the numbers; earlier lists stay in the history.
export function fieldSummary(sims, results, st, sig) {
  const { current, earlier } = forList(results, sig),
    field = sims.map((m) => { const rec = recordOf(current, m.name); return { ...m, rec, shown: blend(m.sim.win, rec), open: st.openName === m.name }; }),
    tot = field.reduce((a, m) => a + (m.share || 0), 0) || 1;
  return { field, sig, earlier: earlier.length, fieldWin: field.reduce((a, m) => a + m.shown * (m.share || 0), 0) / tot, record: recordOf(current), history: [...results].sort((a, b) => String(b.at).localeCompare(String(a.at))) };
}

// The sideboard: up to 15 cards swapped in between games. Not part of the main-deck count,
// Deck Power or the shopping total above; its own cost is shown here.
function mtgSideboard(d) {
  const side = (d.side || []).filter((r) => r.qty > 0);
  if (!side.length) return "";
  const n = sumQty(side),
    rows = aggregateCards(side).map((r) => { const c = meta(r.name), main = sumQty(d.cards.filter((m) => key(m.name) === key(r.name))), available = inventory(S.state.collection, r.name, S.state.decks, d.id).available, own = Math.min(r.qty, Math.max(0, available - main)), price = namePrice(c, (finish) => priceOf(r.name, finish)); return { ...r, c, own, price, cost: price === null ? 0 : (r.qty - own) * price }; }),
    cost = rows.reduce((a, r) => a + r.cost, 0),
    need = rows.reduce((a, r) => a + r.qty - r.own, 0),
    unpriced = rows.filter((r) => r.qty > r.own && r.price === null).reduce((a, r) => a + r.qty - r.own, 0),
    // Unpriced isn't owned: say what's missing even when it has no price yet.
    status = !need ? "all owned ✓" : `${need} to get${cost ? " · " + usd(cost, 0) : ""}${unpriced ? ` · ${unpriced} unpriced` : ""}`;
  return `<details class="group side-group" open><summary><span>Sideboard <em>${n}</em>${n > 15 ? ` <span class="warn-text small">· over 15</span>` : ""}</span><span class="muted small">${status}</span></summary>
    <p class="small muted">Swapped in between games. Not counted in the ${esc(String(formatOf(d).size))}-card deck${n > 15 ? "; tournament sideboards are at most 15 cards" : ""}.</p>
    <div class="list compact" data-deck-list>${rows.sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name)).map((r) => `<button class="mini-row art-row" ${deckCardAttrs(r.name,r.qty,"side",r.c)} data-act="card" data-name="${esc(r.name)}">${img(cardImage(r.c), r.name, "mini-art")}<span class="ellip">${r.qty}× ${esc(r.name)}</span><span class="small ${r.own >= r.qty ? "ok-text" : "warn-text"}">${r.own >= r.qty ? "✓ Owned" : `Need ${r.qty - r.own}`}</span></button>`).join("")}</div></details>`;
}

export function deckList(d = currentDeck(), opts = {}) {
  // Read-only previews use the same card rows without inheriting unrelated deck
  // filters, writable actions, or mixing sideboard copies into the main list.
  const readOnly = opts.readOnly === true, unfiltered = opts.unfiltered === true;
  const leaders = readOnly ? [...new Set([d.commander, ...(d.commanders || [])].map(x => typeof x === 'string' ? x : x?.name).filter(Boolean))] : [];
  if (readOnly) {
    const cards = [...(d.cards || d.main || [])];
    if (!opts.preserveExactList) for (const name of leaders) if (!cards.some(r => key(r.name) === key(name))) cards.push({name, qty: 1});
    d = {...d, cards, commander: d.commander || leaders[0] || ''};
  }
  const q = unfiltered ? '' : S.ui.q.deck.toLowerCase();
  // The curve's bars (deckCurve): spells at the mana values picked. Lands and the commander are not on the curve (engineProfile).
  const manaPick = unfiltered || readOnly ? [] : (S.ui.deckMana || []);
  // Shopping aggregates both zones, but editable main-deck rows must show the
  // main quantity. The sideboard is rendered separately below the main list.
  let rows = rowsFor({...d, side: []}).map(r => readOnly && leaders.some(n => key(n) === key(r.name)) ? {...r, category: 'Commander'} : r).filter(
    (r) =>
      (!q || r.name.toLowerCase().includes(q)) &&
      (!manaPick.length || (r.category !== 'Commander' && !inCommandZone(d, r.name) && !!meta(r.name) && !isLand(meta(r.name)) && manaPick.includes(Math.max(0, Math.min(7, Math.floor(Number(meta(r.name).cmc) || 0)))))) &&
      (unfiltered || S.ui.deckFilter === "all" ||
        (S.ui.deckFilter === "missing" && r.missing > 0) ||
        (S.ui.deckFilter === "creatures" && /Creature/.test(meta(r.name)?.type_line || "")) ||
        (S.ui.deckFilter === "lands" && /\bLand\b/.test(meta(r.name)?.type_line || "")) ||
        (S.ui.deckFilter === "spells" && !!meta(r.name) && !/Creature|\bLand\b/.test(meta(r.name)?.type_line || "")) ||
        (S.ui.deckFilter === "owned" && r.missing === 0) ||
        (S.ui.deckFilter === "unresolved" && !meta(r.name))),
  );
  let groups;
  const mv = (r) => meta(r.name)?.cmc ?? 99;
  if (S.ui.deckSort === "mv") {
    groups = new Map();
    for (const r of rows.sort((a, b) => mv(a) - mv(b) || a.name.localeCompare(b.name))) {
      const c = meta(r.name),
        g = r.category === "Commander" ? "Commander" : c && isLand(c) ? "Lands" : !c ? "Unresolved" : "Mana value " + Math.min(7, Math.floor(Number(c.cmc) || 0)) + (c.cmc >= 7 ? "+" : "");
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(r);
    }
    // The spells by mana value, then any card still loading, then Lands (bench-filter.js benchByMana's order).
    const last = ["Unresolved", "Lands"];
    groups = new Map([...groups].sort(([a], [b]) => (a === "Commander" ? -2 : last.indexOf(a)) - (b === "Commander" ? -2 : last.indexOf(b))));
  } else if (S.ui.deckSort === "role") {
    groups = new Map();
    for (const r of rows.sort((a, b) => a.name.localeCompare(b.name))) {
      const c = meta(r.name),
        g = r.category === "Commander" ? "Commander" : !c ? "Unresolved" : isLand(c) ? "Lands" : engineRoles(c)[0] || "Threats & synergy";
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(r);
    }
  } else if (S.ui.deckSort === "price") {
    groups = new Map([["By price", rows.sort((a, b) => (b.price ?? -1) - (a.price ?? -1))]]);
  } else {
    groups = new Map(CATS.map((c) => [c, rows.filter((r) => r.category === c).sort((a, b) => mv(a) - mv(b) || a.name.localeCompare(b.name))]));
  }
  const html = [...groups]
    .filter(([, list]) => list.length)
    .map(([g, list]) => {
      const val = list.reduce((a, r) => a + (r.price ?? 0) * r.qty, 0);
      return `<details class="group" open><summary><span>${esc(g)} <em>${sumQty(list)}</em></span><span class="muted small">${usd(val)}</span></summary><div class="list display-list" data-deck-list>${list.map((r) => deckRow(r,d,opts)).join("")}</div></details>`;
    })
    .join("");
  const sideRows = readOnly && d.side?.length ? rowsFor({...d, cards: d.side, side: [], commander: '', commanders: []}) : [];
  const sideHtml = sideRows.length ? `<details class="group side-group" open><summary><span>Sideboard <em>${sumQty(sideRows)}</em></span></summary><div class="list display-list" data-deck-list>${sideRows.map(r => deckRow(r,d,{...opts,zone:'side'})).join('')}</div></details>` : '';
  return html + sideHtml || `<p class="muted center pad">No cards match.</p>`;
}

// Flags a card that breaks the deck's format: banned, not legal, or restricted.
function legalTag(c, d) {
  const l = c ? legalityIn(c, formatOf(d)) : null;
  return l === "banned" ? '<span class="tag bad">Banned</span>' : l === "not_legal" ? '<span class="tag bad">Not legal</span>' : l === "restricted" ? '<span class="tag warn">Restricted</span>' : "";
}

function deckRow(r, d, opts = {}) {
  const readOnly = opts.readOnly === true, action = opts.cardAction || "card", deckAttr = readOnly ? '' : ` data-deck="${esc(d.id)}"`;
  const c = meta(r.name),
    ok = r.missing === 0,
    t = tierOf("mtg", c?.rarity, r.price ?? c?.prices?.usd ?? c?.prices?.usd_foil);
  return `<div class="lot deck-row ${readOnly || ok ? "" : "short"}" ${deckCardAttrs(r.name,r.qty,opts.zone||"main",c,r.category==="Commander"?"Commander":"")} data-tier="${t.key}" style="${tierStyle(t)}">
    <button class="lot-art" ${finishAttrs('mtg',c,{})} data-act="${esc(action)}" data-name="${esc(r.name)}"${deckAttr}>${img(cardImage(c), r.name)}${c ? tileChrome("mtg", c) : ""}<span class="art-price">${usd(r.price)}</span></button>
    <div class="lot-info"><button class="lot-name" data-act="${esc(action)}" data-name="${esc(r.name)}"${deckAttr}>${esc(r.name)} ${setBadge(c)}</button>
      <span class="lot-sub">${manaCost(c) || (c ? "" : '<span class="tag warn">Unresolved</span>')}${legalTag(c, d)}</span>
      ${readOnly ? '' : `<span class="own ${ok ? "yes" : "no"}">${ok ? "Owned" : r.covered ? `${r.covered}/${r.qty} owned · need ${r.missing}` : "Need " + r.missing}${r.reserved ? ` · ${r.reserved} in other decks` : ""}</span>`}
    </div>
    <div class="lot-side">${readOnly ? `<span class="chip">${r.qty}×${r.category === "Commander" ? " · Commander" : ""}</span>` : r.category === "Commander" ? `<span class="chip">Commander</span>` : `<span class="stepper"><button data-act="deckQty" data-name="${esc(r.name)}" data-delta="-1" aria-label="One fewer ${esc(r.name)}">−</button><b>${r.qty}</b><button data-act="deckQty" data-name="${esc(r.name)}" data-delta="1" aria-label="One more ${esc(r.name)}">＋</button></span>`}</div>
  </div>`;
}

function deckGridCard(r) {
  const c = meta(r.name);
  return `<button ${finishAttrs('mtg',c,{})} class="grid-card ${r.missing ? "short" : ""}" data-act="card" data-name="${esc(r.name)}" data-deck="${esc(currentDeck().id)}">${img(cardImage(c), r.name, "card-img")}${c ? tileChrome("mtg", c) : ""}<span class="grid-set">${setBadge(c)}</span><span class="grid-meta"><span>${r.qty > 1 ? r.qty + "× " : ""}${r.missing ? "need " + r.missing : "owned"}</span><span>${usd(r.price)}</span></span></button>`;
}

/* Engine */

// Card by card: exact odds to see each card, with its job in the deck (same table as Pokémon and
// Yu-Gi-Oh!, Magic's own draws: opening 7, and 9 cards by turn 3 on the draw).
function mtgCardByCard(d, pw) {
  const rows = aggregateCards(d.cards).filter((r) => !/^(?:Snow-Covered )?(Plains|Island|Swamp|Mountain|Forest|Wastes)$/i.test(r.name)),
    N = sumQty(d.cards) - (formatOf(d).commander && d.commander ? 1 : 0);
  if (!rows.length || !N) return "";
  const pct = (x) => Math.round(x * 100) + "%",
    chips = (name) => (pw.roles?.get(key(name)) || []).map((r) => `<span class="role-chip">${esc(r)}</span>`).join("");
  return `<section class="panel"><h3>Card by card</h3><p class="muted small">Chance to see at least one copy (exact odds): in your opening 7, and by turn 3 on the draw (9 cards). Labels show each card's job in the deck.</p>
    <table class="metrics"><thead><tr><th>Card</th><th class="num">Qty</th><th class="num" title="Opening hand of 7">In 7</th><th class="num" title="By turn 3 on the draw: 9 cards">By T3</th></tr></thead><tbody>${rows
      .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name))
      .map((r) => `<tr><td><button class="link odds-name" data-act="card" data-name="${esc(r.name)}" data-deck="${esc(d.id)}">${esc(r.name)}</button><span class="role-chips">${chips(r.name)}</span></td><td class="num">${r.qty}</td><td class="num">${pct(atLeastOne(N, r.qty, 7))}</td><td class="num">${pct(atLeastOne(N, r.qty, 9))}</td></tr>`)
      .join("")}</tbody></table></section>`;
}
function mtgMostValuable(d) {
  const top = aggregateCards(d.cards).map((r) => ({ ...r, p: priceOf(r.name) })).filter((r) => r.p).sort((a, b) => b.p * b.qty - a.p * a.qty).slice(0, 5);
  if (!top.length) return "";
  return `<section class="panel"><h3>Most valuable cards</h3><div class="list compact">${top.map((r) => `<button class="mini-row" data-act="card" data-name="${esc(r.name)}" data-deck="${esc(d.id)}"><span class="ellip">${r.qty}× ${esc(r.name)}</span><span class="small">${usd(r.p * r.qty)}</span></button>`).join("")}</div></section>`;
}

// Deck coach hooks: owned cards that could join this deck, and the app's own re-score of a swap.
export function mtgCoachHooks(d, pw) {
  return {
    candidates: () => {
      const f = formatOf(d), inDeck = new Set(d.cards.map((r) => key(r.name))), ident = isCommanderLike(d) || f.commander ? meta(d.commander)?.color_identity : null;
      const owned = [...new Set(S.state.collection.map((e) => e.name))].map(meta).filter((c) => c && !inDeck.has(key(c.name)) && !isBasic(c) && (!f.legality || ["legal", "restricted"].includes(legalityIn(c, f))) && (!ident || (c.color_identity || []).every((x) => ident.includes(x))));
      const target = meta(d.commander) || aggregateCards(d.cards).map((r) => meta(r.name)).filter((c) => c && !isLand(c)).sort((a, b) => (d.cards.find((r) => r.name === b.name)?.qty || 0) - (d.cards.find((r) => r.name === a.name)?.qty || 0))[0];
      const ranked = target ? rankPairs("mtg", target, owned.map((card) => ({ card, owned: true })), { max: 30 }).map((x) => x.card) : [];
      // Lands and role cards for Power's weak areas join the pool; Power itself then probes them.
      const roles = engineRoles, weak = new Set((pw.parts || []).filter((x) => x.ratio < 0.9).map((x) => x.key));
      const fits = owned.filter((c) => ((weak.has("Lands") || weak.has("Mana")) && isLand(c)) || roles(c).some((r) => weak.has(r)));
      // Only cards the deck can legally play: the same deck check Power uses, card by card.
      const had = new Set(powerReadiness("mtg", d, f, meta).issues), legal = (c) => !powerReadiness("mtg", { ...d, cards: [...d.cards, { name: c.name, qty: 1 }] }, f, meta).issues.some((i) => !had.has(i) && i.includes(c.name));
      return [...new Set([...fits.slice(0, 30), ...ranked, ...owned])].filter(legal).slice(0, 60);
    },
    // How many owned cards have their card data loaded: the coach looks for swaps again when this grows.
    poolSize: () => { let n = 0; for (const e of S.state.collection) if (meta(e.name)) n++; return n; },
    probe: (card) => mtgPower({ ...d, id: d.id + "~probe", cards: [...d.cards, { name: card.name, qty: 1 }] }).parts,
    // The decks this list would face: the top archetypes in the app's tournament data, each with
    // its most-played cards across that archetype's placing lists.
    field: () => {
      const mk = mtgMetaKey(d), data = mk ? metaState(mk).data : null;
      return (data?.archetypes || []).filter((a) => a.share > 0).slice(0, 8).map((a) => {
        const lists = (data.decks || []).filter((x) => (x.archetype || x.name) === a.name), by = new Map();
        for (const l of lists) for (const r of [...(l.main || []), ...(l.commanders || []).map((x) => (typeof x === "string" ? { name: x, qty: 1 } : x))]) if (!/^(?:snow-covered )?(?:plains|island|swamp|mountain|forest|wastes)$/i.test(r.name)) by.set(r.name, (by.get(r.name) || 0) + r.qty);
        return { name: a.name, share: a.share, lists: lists.length, rows: [...by].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([name, n]) => ({ name, qty: Math.max(1, Math.round(n / Math.max(1, lists.length))), c: meta(name) })) };
      }).filter((f) => f.rows.length).slice(0, 5);
    },
    // The app's matchup simulation against each top deck (null until the tournament field is loaded).
    matchups: () => { const m = phMatchups(d, pw); return m?.all?.length ? m : null; },
    rescore: (out, add) => {
      if (out.zone !== "main") throw Error("main deck only");
      const p2 = mtgPower({ ...d, id: d.id + "~coach", cards: applySwapsToCards(d.cards, [{ cut: out.row.name, add: add.name }]) });
      return { before: shownPower(pw), after: shownPower(p2), beforeIssues: pw.readiness?.issues, issues: p2.readiness?.issues, beforeParts: pw.parts, afterParts: p2.parts };
    },
  };
}


/* ---------- The merged Power view: power, ramp, how it wins, meta, matchups, upgrades ---------- */
// Tier and Bracket are the game's own words: Brackets 1-5 for Commander, Tier 1-3 for constructed
// (same score bands competitiveTier already uses). No score means no tier, never a guess.
function phTier(d, pw) {
  if (d.format === "Commander") { const b = bracketEstimate(d, S.catalog); return { word: `Bracket ${b.bracket}`, sub: b.name }; }
  const c = competitiveScore(pw);
  if (c == null) return { word: "Tier not rated yet", sub: "needs tournament data" };
  return c >= 88 ? { word: "Tier 1", sub: "vs. what's winning now" } : c >= 75 ? { word: "Tier 2", sub: "vs. what's winning now" } : c >= 62 ? { word: "Tier 3", sub: "vs. what's winning now" } : { word: "Below Tier 3", sub: "vs. what's winning now" };
}
// Strong and weak matchups from the same simulation the old Matchups tab ran (field from the
// tournament lists, 2,000 games each). Returns null until the field is loaded.
function phMatchups(d, pw, p) {
  const mk = mtgMetaKey(d);
  if (!mk) return { none: "No tournament field exists for this format, so there is nothing to simulate against." };
  const st = ((S.ui.mu ||= {})[d.id] ||= { first: true }), fkey = mtgFieldKey(d), fm = formatOf(d);
  if (st.busy) return { busy: st.msg || "Simulating matchups…" };
  if (sumQty(d.cards) < fm.size) return { none: `Finish the deck first: matchups compare complete ${fm.size}-card decks.` };
  if (!st.field?.length || st.fieldKey !== fkey) { const cached = metaState(mk)?.data ? fieldStore.get(fkey) : null; if (cached?.every((f) => f.shift != null || f.bias != null || f.profile)) { st.field = cached; st.fieldKey = fkey; } }
  if (!st.field?.length || st.fieldKey !== fkey) return { load: true, error: st.error };
  const rows = d.cards.map((r) => ({ qty: r.qty, c: meta(r.name) })).filter((r) => r.c);
  let sims, even = 0.5;
  if (d.format === "Commander") {
    even = 0.25;
    const cp = mtgConstructedPower(d, S.catalog, key, fm.size), me = podProfile(profileOf("mtg", { ...pw, goldfish: cp.goldfish, stats: cp.stats }, rows), podSpeed(d, S.catalog));
    if (!me) return { none: "This deck's cards are still loading." };
    const sig = "ph|" + fkey + "|" + JSON.stringify(d.cards);
    if (!podMemo.has(sig)) podMemo.set(sig, simulatePod(me, st.field, {}));
    const res = podMemo.get(sig);
    if (!res) return { none: "Couldn't simulate pods for this deck." };
    sims = st.field.map((f) => ({ ...f, sim: { win: res.per.get(f) ?? res.win, reasons: res.reasons } }));
  } else {
    const me = profileOf("mtg", mtgConstructedPower(d, S.catalog, key, fm.size), rows);
    if (!me) return { none: "This deck's cards are still loading." };
    sims = computeMatchups(fkey + "|" + mtgListSig(d), st.field, me, () => null, (a, b) => simulateMatchup("mtg", a, b), mtgBias(pw, st.field));
  }
  const f = fieldSummary(sims, d.results || [], st, mtgListSig(d)).field.map((m) => ({ name: m.name, share: m.share, w: m.shown, why: (m.sim.reasons || [])[0] || "", sim: m.sim, profile: m.profile }));
  const strong = f.filter((m) => m.w >= even + 0.05).sort((a, b) => b.w - a.w).slice(0, 3),
    weak = f.filter((m) => m.w <= even - 0.05).sort((a, b) => a.w - b.w).slice(0, 3);
  return { strong, weak, even, n: f.length, all: f, me: d.format === "Commander" ? null : profileOf("mtg", mtgConstructedPower(d, S.catalog, key, fm.size), rows) };
}
// The read for one opponent, drawn under its row (the phone app opens it in place; the website opens its matchup sheet instead).
function phRead(d, M, x) {
  const R = x.sim?.reasons || [];
  if (!M.me || !x.profile || x.sim?.onPlay == null) return `<div class="pwp-read">${R.map((r) => `<p class="pwp-text">${esc(r)}</p>`).join("")}</div>`;
  const plan = buildMatchupPlan({ request: { player: { name: d.name, cards: [] }, opponent: { name: x.name, cards: [] } }, me: M.me, op: x.profile, sim: { ...x.sim, win: x.w }, mode: "bo1" });
  const pc = (v) => Math.round(v * 100) + "%";
  return `<div class="pwp-read"><div class="pwp-tiles"><div class="pwp-tile ${plan.onPlay >= 0.45 ? "" : "w"}"><b>${pc(plan.onPlay)}</b>when you go first</div><div class="pwp-tile ${plan.onDraw >= 0.45 ? "" : "w"}"><b>${pc(plan.onDraw)}</b>when you go second</div></div>${plan.scenarios.map((sc) => `<p class="pwp-eyebrow">${esc(sc.title)}</p><p class="pwp-text">${esc(sc.plan)}</p>${sc.risk ? `<p class="pwp-text"><b>Watch for.</b> ${esc(sc.risk)}</p>` : ""}`).join("")}<p class="pwp-foot">${esc(plan.disclaimer)}</p></div>`;
}
function phMatchRow(m, cls) { return `<div class="pwp-m"><span><b>${esc(m.name)}</b>${m.why ? `<small>${esc(m.why)}</small>` : ""}</span><em class="${cls}">${Math.round(m.w * 100)}%</em></div>`; }

function powerHub(d, pw, p, issues) {
  const score = shownPower(pw), tier = phTier(d, pw), g = pw.goldfish, fm = formatOf(d);
  const cnt = (...ks) => { for (const k of ks) if (p.counts[k] !== undefined) return p.counts[k]; return null; };
  const chips = [[cnt("Lands"), "lands"], [cnt("Creatures"), "creatures"], [cnt("Interaction", "Removal"), "interaction"], [cnt("Card flow", "Draw"), "card flow"], [p.avg === null ? null : p.avg.toFixed(2), "avg cost"]].filter(([n]) => n !== null && n !== undefined);
  const st = pw.strategic, drivers = st?.dimensions?.length ? st.dimensions.map((x) => ({ label: x.label, ratio: x.ratio })) : (pw.parts || []).filter((x) => x.max).slice(0, 4).map((x) => ({ label: x.label, ratio: x.earned / x.max }));
  const tempo = g ? { dist: g.turnDist, note: g.turnDist ? "modeled turn to reach 20 damage" : "", tiles: (g.metrics || []).slice(0, 4).map((x) => ({ v: x.pct ? Math.round(x.value * 100) + "%" : x.value.toFixed(1), label: x.label, ok: x.bad ? x.value <= x.good : x.value >= x.good })) } : null;
  // Damage sources are parsed from the goldfish line "… comes from A (58%), B (30%) …".
  const sources = [...String(g?.winCon || "").matchAll(/([^,()]+?) \((\d+)%\)/g)].map((x) => ({ name: x[1].replace(/^.*comes from\s+/i, "").trim(), share: +x[2] / 100 })).slice(0, 4);
  const chains = [...(pw.engine?.links || []).reduce((mp, x) => { const text = "wants " + String(x.need).replace(/^type:(\w+)/i, (m, t) => t[0].toUpperCase() + t.slice(1) + " Energy") + ": " + x.providers.slice(0, 3).map((q) => `${q.qty}× ${q.name}`).join(", "); const e = mp.get(text); e ? e.heads.push(x.payoff) : mp.set(text, { heads: [x.payoff], text }); return mp; }, new Map()).values()].slice(0, 3).map((e) => ({ head: e.heads.join(" and "), text: e.text }));
  const wins = { sources, chains, text: sources.length ? "" : g?.winCon || "" };
  const m = pw.match, c = pw.ctx || {};
  const metaInfo = { match: m ? { archetype: m.archetype, sim: m.sim, lists: m.lists, share: m.share, missing: (m.missing || []).slice(0, 3), extra: (m.extra || []).slice(0, 3) } : null, field: c.field || [] };
  const risks = (pw.strategicRisk?.axes || []).map((a) => ({ label: a.label, copies: a.copies }));
  const colorTotal = Object.values(p.pips).reduce((a, b) => a + b, 0), srcTotal = Object.values(p.sources).reduce((a, b) => a + b, 0), colors = Object.keys(p.pips).filter((k) => p.pips[k] > 0 || p.sources[k] > 0);
  const curve = curveChart(p.curve) + (colors.length ? `<div class="pwp-colors">${colors.map((k) => `<div class="meter two"><span>${sym(k)}</span><span class="pair">${bar(colorTotal ? p.pips[k] / colorTotal : 0, "c-" + k)}${bar(srcTotal ? p.sources[k] / srcTotal : 0, "c-" + k + " faint")}</span><b class="small">${pct(colorTotal ? p.pips[k] / colorTotal : 0)} cost · ${pct(srcTotal ? p.sources[k] / srcTotal : 0)} lands</b></div>`).join("")}</div>` : "");
  // The coach lives on this page: what to fix, the opening hand, and swaps Power has re-scored.
  const C = coachModel("mtg", d, meta, pw, mtgCoachHooks(d, pw));
  // Against the field: closest list, the top decks with simulated odds (tap one for the read), and what can break.
  const M = phMatchups(d, pw, p), even = M.even ?? 0.5, mst = (S.ui.mu ||= {})[d.id];
  if (M.load && !M.error && mst && !mst.auto) { mst.auto = true; setTimeout(() => globalThis.dispatchEvent?.(new Event("cardstashy-want-matchups")), 0); }
  const oppRow = (x) => { const tone = x.w >= even + 0.05 ? "up" : x.w <= even - 0.05 ? "down" : ""; const open = mst?.read === x.name; return `<button class="pwp-opp" data-act="amPick" data-name="${esc(x.name)}"${mst?.read !== undefined ? ` aria-expanded="${open}"` : ""}><span><b>${esc(x.name)}</b><small>${x.share ? Math.round(x.share * 100) + "% of the field" : ""}${x.why ? (x.share ? " · " : "") + esc(x.why) : ""}</small></span><em class="${tone}">${Math.round(x.w * 100)}%<i>${tone === "up" ? "Good" : tone === "down" ? "Tough" : "Close"}</i></em></button>${open ? phRead(d, M, x) : ""}`; };
  const breaks = (C.pressure || []).slice(0, 2).map((x) => `<p class="pwp-text"><b>${esc(x.threat.replace(/^Something shuts off your /, "").replace(/^./, (ch) => ch.toUpperCase()))}.</b> ${esc(x.impact)} ${esc(x.backup)}</p>`).join("");
  const mt = metaInfo.match;
  const fieldCard = `<section class="pwp-card"><div class="pwp-row"><h3>Against the field</h3>${M.all?.length ? `<small>2,000 games each${even < 0.5 ? " · four-player pods" : ""}</small>` : ""}</div>${mt ? `<p class="pwp-text">Closest tournament list: <b>${esc(mt.archetype)}</b>, ${Math.round(mt.sim * 100)}% the same.</p>` : ""}${M.none ? `<p class="pwp-text">${esc(M.none)}</p>` : M.busy ? `<p class="pwp-text" role="status">${esc(M.busy)}</p>` : M.load ? (M.error ? `<p class="pwp-text warn-text">${esc(M.error)}</p><button class="btn ghost pwp-btn" data-act="muRun">Try again</button>` : `<p class="pwp-text" role="status">Simulating against the decks winning right now…</p>`) : [...M.all].sort((x, y) => (y.share || 0) - (x.share || 0)).slice(0, 5).map(oppRow).join("")}${breaks ? `<h3>Where it can break</h3>${breaks}` : ""}<button class="btn ghost pwp-btn" data-act="amOpen" data-tab="setup">Pick any other deck</button></section>`;
  const coachSwaps = C.swaps.length ? [...C.swaps].sort((x, y) => y.after - y.before - (x.after - x.before)).slice(0, 4).map((x) => `<div class="pwp-sw pwp-own"><span class="o">${esc(x.cut)}</span><i>→</i><span class="n">${esc(x.add)}</span><small>${esc(x.why)}</small>${x.before != null && x.after != null ? `<em>Power ${x.before} → ${x.after}</em>` : ""}<button class="btn ghost pwp-btn" data-act="coachSwap" data-cut="${esc(x.cut)}" data-add="${esc(x.add)}">Swap 1 copy</button></div>`).join("") : C.busy ? `<p class="pwp-text" role="status">Trying swaps from the cards you own…</p>` : `<p class="pwp-text">No card you own raises this deck's Power right now.</p>`;
  const fromLists = C.field && (C.field.core.length || C.field.missing.length) ? `<p class="pwp-text">Tournament lists like this one also play: ${esc([...new Set([...C.field.core, ...C.field.missing])].filter((n) => !C.swaps.some((x) => x.add === n)).slice(0, 6).join(", "))}.</p>` : "";
  const ownHead = `<div class="pwp-row"><h3>Upgrades</h3><small>from cards you own</small></div>${coachSwaps}${fromLists}`;
  // Upgrades.
  const U = S.ui.upgrade, B = S.ui.build;
  let up;
  if (d.format === "Commander") {
    const plans = U.deckId === d.id ? U.plans : {}, plan = plans[U.budget];
    up = `<section class="pwp-card" id="pwpUpgrades">${ownHead}${plan?.swaps?.length ? plan.swaps.slice(0, 4).map((s) => `<div class="pwp-sw"><span class="o">${esc(s.cut)}</span><i>→</i><span class="n">${esc(s.add)}</span>${s.powerBefore != null && s.powerAfter != null ? `<small>Power ${s.powerBefore} → ${s.powerAfter}</small>` : ""}</div>`).join("") : ""}${U.msg ? `<small role="status" id="upMsg">${esc(U.msg)}</small>` : ""}<button class="btn pwp-btn" data-act="upRun" ${U.busy ? "disabled" : ""}>${U.busy ? "Working…" : plan ? "↻ Refresh" : "Find upgrades"}</button>${plan ? `<details class="pwp-more"><summary>Review and apply swaps</summary>${swapPanel(d)}${swapResults(d, plan)}</details>` : ""}</section>`;
  } else {
    const swaps = B.fillDeck === d.id ? B.formatSwaps || [] : [], count = sumQty(d.cards);
    up = `<section class="pwp-card" id="pwpUpgrades">${ownHead}${swaps.map((s, i) => `<div class="pwp-sw"><span class="o">${esc(s.cardOut)}</span><i>→</i><span class="n">${esc(s.cardIn)}</span><small>${esc(s.reason)}</small><button class="btn ghost pwp-btn" data-act="applyFormatUpgrade" data-i="${i}">Swap 1 copy</button></div>`).join("")}${count === fm.size ? `<button class="btn pwp-btn" data-act="suggestFormatUpgrades" ${B.busy ? "disabled" : ""}>${swaps.length ? "↻ Refresh" : "Find paired upgrades"}</button>` : ""}<details class="pwp-more"><summary>${count < fm.size ? "Fill open slots and compare budgets" : "Complete this list and compare budgets"}</summary>${fillAnyPanel(d, fm, count)}</details></section>`;
  }
  const foot = `Estimates from this list: ${g ? g.runs.toLocaleString() + " solitaire trials, " : ""}${pw.sims?.length ? "3,000 shuffles, " : ""}tournament lists. Not match results. Rules checks: <b class="${issues.length ? "warn-text" : "ok-text"}">${issues.length ? issues.length + " to fix" : "pass"}</b>`;
  return powerPageHtml({ score, tier: tier.word, plan: pw.plan || pw.lens || "", sub: score == null ? powerEligibility(pw).reason : tier.sub, chips, drivers, tempo, wins, meta: metaInfo, risks, curve, upgrades: up, foot, coach: C, fieldCard, game: "mtg" });
}

function deckEngine(d) {
  const p = engineProfile(d, S.catalog),
    v = validateDeck(d, S.catalog, S.state.collection, S.state.decks),
    issues = v.issues.filter((i) => i.kind !== "count"),
    colorTotal = Object.values(p.pips).reduce((a, b) => a + b, 0),
    srcTotal = Object.values(p.sources).reduce((a, b) => a + b, 0),
    colors = Object.keys(p.pips).filter((k) => p.pips[k] > 0 || p.sources[k] > 0);
  const pw = mtgPower(d);
  const fm0 = formatOf(d);
  if (fm0.commander && !canLead(meta(d.commander), fm0)) return commanderPicker(d);
  return `${p.unknown ? `<div class="note warn">${p.unknown} ${p.unknown === 1 ? "card has" : "cards have"} no card data yet, so ${p.unknown === 1 ? "it isn’t" : "they aren’t"} counted. <button class="link" data-act="refreshDeck">Load card data</button></div>` : ""}${powerHub(d, pw, p, issues)}
  ${d.format === "Commander" ? `<details class="pwp-more"><summary>Why Bracket ${bracketEstimate(d, S.catalog).bracket}</summary>${bracketPanel(d)}</details>` : ""}
  <details class="pwp-more"><summary>Mana base and payment</summary>${manaBasePanel(d, p)}</details>
  ${issues.length ? `<details class="pwp-more"><summary>${issues.length} rules check${issues.length === 1 ? "" : "s"} to fix</summary><ul class="issues">${issues.slice(0, 40).map((i) => `<li>${esc(i.text)}</li>`).join("")}</ul></details>` : ""}`;
}

const nameLinks = (names, d) =>
  names.map((n) => `<button class="link" data-act="card" data-name="${esc(n)}" data-deck="${esc(d.id)}">${esc(n)}</button>`).join(", ");

function bracketPanel(d) {
  const b = bracketEstimate(d, S.catalog),
    f = b.found,
    line = (label, list, hint = "") =>
      list.length ? `<p class="small"><b>${label} (${list.length}):</b> ${nameLinks([...new Set(list)], d)}${hint ? ` <span class="muted">${hint}</span>` : ""}</p>` : "";
  return `<section class="panel bracket-panel"><div class="bracket-head"><span class="bracket-num b${b.bracket}" aria-hidden="true">${b.bracket}</span><div><p class="eyebrow">Commander bracket estimate</p><h2>Bracket ${b.bracket} · ${esc(b.name)}</h2><p class="muted small">${esc(b.text)}</p></div></div>
  <div class="bracket-scale" role="img" aria-label="Bracket ${b.bracket} of 5">${[1, 2, 3, 4, 5].map((n) => `<span class="${n === b.bracket ? "on" : n < b.bracket ? "past" : ""}">${n}</span>`).join("")}</div>
  <p class="small">${b.reasons.length ? "Why: " + esc(b.reasons.join(" · ")) + "." : "No Game Changers, mass land denial or stacked tutors and extra turns found."}${b.lower.length ? ` To reach bracket ${b.bracket - 1}: ${esc(b.lower.join(", "))}.` : ""}</p>
  ${b.unknown ? `<p class="small warn-text">${b.unknown} ${b.unknown === 1 ? "card has" : "cards have"} no card data yet and ${b.unknown === 1 ? "wasn’t" : "weren’t"} checked.</p>` : ""}
  <details><summary class="small"><b>What CardStashy counted</b></summary>
    ${line("Game Changers", f.gameChangers)}${line("Tutors", f.tutors)}${line("Extra turns", f.extraTurns)}${line("Mass land denial", f.landDenial)}${line("Fast mana", f.fastMana, "(not a bracket rule, but it speeds a deck up)")}
    ${Object.values(f).every((l) => !l.length) ? '<p class="muted small">Nothing flagged.</p>' : ""}
  </details>
  <p class="foot">A floor from card text, not a verdict. Two-card infinite combos and how you play the deck also count, so use this to start your Rule 0 talk.</p></section>`;
}

export function manaBasePanel(d, p) {
  const m = manaBase(d, S.catalog, p.pips, p.mana);
  if (!m.lands) return "";
  const rows = m.changes
    .map((x) => {
      const diff = x.want - x.now;
      return `<div class="mb-row">${sym(x.color)}<span>${esc(x.land)}</span><span class="num">${x.now}</span><span class="num muted">→</span><span class="num"><b>${x.want}</b></span><span class="num small ${diff ? (diff > 0 ? "up" : "down") : "muted"}">${diff ? signed(diff) : "ok"}</span></div>`;
    })
    .join("");
  return `<section class="panel"><div class="row between"><h3>Mana base</h3><span class="muted small">${m.lands} land${m.lands === 1 ? "" : "s"} · ${m.basicCount} basic</span></div>
  ${m.basicCount && m.canSuggest && rows ? `<p class="muted small">${esc(manaBaseExplanation(m).detail)}</p><div class="mb-table"><div class="mb-row head"><span></span><span>Basic</span><span class="num">Now</span><span></span><span class="num">Suggested</span><span></span></div>${rows}</div>${m.off ? "" : '<p class="small ok-text">No substantial basic-land change suggested by this guideline.</p>'}` : `<p class="muted small">${m.basicCount ? "No basic-land split recommended: " + (p.mana.complete ? "the modeled costs have no required colored payment." : "alternative or unsupported costs need a casting plan first.") : "No basic lands in this list, so there is nothing to rebalance."}</p>`}
  ${p.mana.notes.length ? `<div class="small mana-payment-notes"><b>Payment choices and limits</b><ul>${p.mana.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>` : ""}
  ${p.mana.cards.length ? `<details class="small"><summary>Cards counted in this estimate</summary><ul>${p.mana.cards.map(c => `<li>${c.qty}× ${nameLinks([c.name], d)} · ${esc(c.cost || "no mana cost")}</li>`).join("")}</ul></details>` : ""}
  <p class="foot">A basic-land guideline, not a casting guarantee. Nonbasic lands, mana abilities, timing, alternative costs and colorless/snow needs may change the right split. Commander color identity is checked separately.</p>
  ${m.tapped.length ? `<p class="small ${m.tooManyTapped ? "warn-text" : "muted"}">${m.tapped.length} land${m.tapped.length > 1 ? "s" : ""} always enter tapped${m.tooManyTapped ? " — that’s a lot; each one can cost you a turn-one or turn-two play" : ""}: ${nameLinks([...new Set(m.tapped)], d)}</p>` : ""}
  </section>`;
}

export function goldfishTable(g, b = null) {
  // [label, getter, higherIsBetter, kind]
  const rows = [
    ["Land drop on time (4 lands by turn 4)", (x) => x.landsBy4, true, "pct"],
    ["Stuck on ≤2 lands on turn 3", (x) => x.screw3, false, "pct"],
    ["Ramp cast by turn 3", (x) => x.earlyRamp, true, "pct"],
    ["Mana used, turns 1–" + g.turns, (x) => x.efficiency, true, "pct"],
  ];
  if (g.commander) {
    rows.unshift(["Commander cast on curve (turn " + Math.max(1, g.commander.cmc) + ")", (x) => x.commander?.onCurve ?? null, true, "pct"]);
    rows.push(["Average commander turn", (x) => x.commander?.avgTurn ?? null, false, "num"]);
  }
  rows.push(["Average mulligans", (x) => x.mulligans, false, "num"]);
  const fmt = (n, kind) => (n === null || n === undefined ? "—" : kind === "pct" ? pct(n) : n.toFixed(2));
  return `<table class="metrics">${b ? '<thead><tr><th></th><th class="num">Before</th><th class="num">After</th><th class="num">Δ</th></tr></thead>' : ""}<tbody>${rows
    .map(([label, f, higher, kind]) => {
      const now = f(g),
        before = b ? f(b) : null,
        delta = b && now !== null && before !== null ? now - before : null,
        tiny = delta === null || Math.abs(delta) < (kind === "pct" ? 0.005 : 0.005),
        cls = tiny ? "" : (delta > 0) === higher ? "up" : "down",
        shown = tiny ? "" : kind === "pct" ? signed(Math.round(delta * 100), (x) => x + " pts") : signed(Number(delta.toFixed(2)));
      return `<tr><td>${label}</td>${b ? `<td class="num muted">${fmt(before, kind)}</td>` : ""}<td class="num"><b>${fmt(now, kind)}</b></td>${b ? `<td class="num ${cls}">${shown}</td>` : ""}</tr>`;
    })
    .join("")}</tbody></table>`;
}

/* Upgrade lab */

export function commanderPicker(d) {
  const fm = formatOf(d),
    inDeck = aggregateCards(d.cards).map((c) => meta(c.name)).filter((c) => c && canLead(c, fm)),
    // Nothing legendary in the list: offer the legends the player owns (Randall 26 Nov: the typed box was the only way).
    owned = inDeck.length ? [] : aggregateCards(S.state.collection || []).map((c) => meta(c.name)).filter((c) => c && canLead(c, fm)).slice(0, 12),
    legends = inDeck.length ? inDeck : owned;
  return `<section class="panel pick-commander"><p class="eyebrow">One quick step</p><h2>Which card is your commander?</h2><p class="muted small">This deck doesn’t have a commander set, so CardStashy can’t tell your colors. Tap it below.</p>
  ${legends.length ? `<div class="list compact">${legends.map((c) => `<button class="mini-row" data-act="setCommander" data-name="${esc(c.name)}"><span class="row">${img(art(c), c.name, "mini-art")}<span class="ellip"><b>${esc(c.name)}</b></span></span>${colorDots(c)}</button>`).join("")}</div>` : `<p class="small">No legendary creatures were found in this list or your collection. Search for one below.</p>`}
  ${owned.length ? `<p class="muted small">Legends you own. Or search every card below.</p>` : ""}
  <div class="searchbar"><input id="cmdName" type="search" data-suggest="mtg" placeholder="Or search the commander’s name" data-enter="setCommander" autocomplete="off"><button class="btn ghost" data-act="setCommander">Set</button></div></section>`;
}

function deckUpgrade(d) {
  const fm = formatOf(d),
    target = fm.size,
    count = sumQty(d.cards);
  if (fm.commander && !canLead(meta(d.commander), fm)) return commanderPicker(d);
  if (d.format !== "Commander") return fillAnyPanel(d, fm, count);
  return `${count < target ? fillPanel(d, target - count) : ""}${swapPanel(d)}`;
}

function fillPanel(d, open) {
  const F = S.ui.fill,
    plan = F.deckId === d.id ? F.plan : null;
  return `<section class="panel"><p class="eyebrow">Step 1</p><h2>Fill ${open} open slot${open === 1 ? "" : "s"}</h2><p class="muted small">Keeps your picks and fills what the deck is short on, cards you own first. Budget covers what you'd buy.</p>
  <div class="chips">${[0, 10, 25, 50, 100].map((n) => `<button class="chip pick ${F.budget === n ? "on" : ""}" data-act="fillBudget" data-v="${n}">${n ? "$" + n : "Owned only"}</button>`).join("")}</div>
  <label class="custom-budget">Custom purchase budget ($)<input type="number" min="0" max="100000" step="0.01" value="${F.budget}" data-change="fillCustom" aria-label="Custom slot-filling budget"></label>
  <div class="grid2"><label>Target lands<input type="number" min="30" max="42" value="${F.lands}" data-change="fill" data-field="lands"></label><label class="check"><input type="checkbox" data-change="fill" data-field="simple" ${F.simple ? "checked" : ""}> Prefer simpler cards</label></div>
  <p class="muted small">Cards already in your list stay, and Fill builds around them. Add a card you always want:</p>
  <div class="searchbar"><input id="fillPinName" type="search" data-suggest="mtg" placeholder="Always include this card" data-enter="fillPin" autocomplete="off" aria-label="Card to always include"><button class="btn ghost" data-act="fillPin">Add</button></div>
  <button class="btn block" data-act="fillRun" ${F.busy ? "disabled" : ""}>${F.busy ? "Working…" : "Recommend cards"}</button>
  ${F.busy ? buildOverlay(F.msg, { title: "Finding cards for your deck", note: "Searching ramp, draw, removal, lands and budget picks in your colors, then filling the open slots. This can take up to a minute.", id: "fillMsg" }) : `<p class="muted small" role="status" id="fillMsg">${esc(F.msg)}</p>`}
  ${plan ? fillResults(d, plan) : ""}</section>`;
}

function fillResults(d, plan) {
  const before = { ...engineProfile(d, S.catalog), score: shownPower(mtgPower(d)) },
    after = { ...engineProfile(plan.deck, S.catalog), score: shownPower(mtgPower(plan.deck)) };
  return `<div class="impact">${impactCells(before, after, { cost: plan.cost })}</div>
  <div class="list compact">${plan.additions
    .map((a) => `<button class="mini-row" data-act="card" data-name="${esc(a.name)}"><span class="ellip">${a.qty > 1 ? a.qty + "× " : ""}${esc(a.name)} <span class="muted small">· ${esc(a.reason)}</span></span><b>${a.available > 0 ? "owned" : usd(a.price)}</b></button>`)
    .join("")}</div>
  ${plan.warnings.filter((w) => !/heuristic/i.test(w)).map((w) => `<p class="small warn-text">${esc(w)}</p>`).join("")}
  <button class="btn block" data-act="fillApply">Add ${((n) => `${n} card${n === 1 ? "" : "s"}`)(sumQty(plan.additions))} to deck</button><p class="foot">A version of your current list is saved first, so you can compare or undo.</p>`;
}

function impactCells(a, b, { cost = null, trade = null } = {}) {
  const cell = (label, x, y, higher = true, fmt = (n) => n) => {
    const delta = typeof x === "number" && typeof y === "number" ? y - x : null,
      cls = !delta ? "" : (delta > 0) === higher ? "up" : "down";
    return `<div class="imp"><small>${label}</small><b>${fmt(y)}</b>${delta ? `<em class="${cls}">${signed(Number(delta.toFixed(2)))}</em>` : ""}</div>`;
  };
  return [
    cell("Power", a.score, b.score, true, n => n ?? "Unavailable"),
    cell("Ramp", a.counts.Ramp, b.counts.Ramp),
    cell("Draw", a.counts.Draw, b.counts.Draw),
    cell("Removal", a.counts.Removal, b.counts.Removal),
    a.synergyLabel ? cell("Synergy", a.counts.Synergy, b.counts.Synergy) : "",
    cell("Avg MV", a.avg === null ? 0 : Number(a.avg.toFixed(2)), b.avg === null ? 0 : Number(b.avg.toFixed(2)), false),
    cost !== null ? `<div class="imp"><small>Spend</small><b>${usd(cost)}</b></div>` : "",
    trade !== null ? `<div class="imp" title="For reference only — not subtracted from what you spend"><small>Cut cards’ value (ref.)</small><b>${usd(trade)}</b></div>` : "",
  ].join("");
}

function swapPanel(d) {
  const U = S.ui.upgrade,
    plans = U.deckId === d.id ? U.plans : {},
    plan = plans[U.budget];
  return `<section class="panel"><p class="eyebrow">${sumQty(d.cards) < 100 ? "Step 2" : "Upgrade lab"}</p><h2>One-for-one upgrades</h2><button class="btn" data-act="optimizeMtgDeck">Compare budget builds</button><p class="muted small">Pick a budget to see suggested swaps, what each one changes, and what it costs.</p>
  <div class="chips">${[0, 10, 25, 50, 100].map((n) => `<button class="chip pick ${U.budget === n ? "on" : ""}" data-act="upBudget" data-v="${n}">${n ? "$" + n : "My cards ($0)"}</button>`).join("")}</div>
  <label class="custom-budget">Custom upgrade budget ($)<input type="number" min="0" max="100000" step="0.01" value="${U.budget}" data-change="upCustom" aria-label="Custom upgrade budget"></label>
  <label class="check small"><input type="checkbox" data-change="upTrade" ${U.tradeIn ? "checked" : ""}> Show what the cut cards are worth (reference only — never subtracted from what you spend)</label>
  <div class="row between"><label class="check"><input type="checkbox" data-change="upSimple" ${U.simple ? "checked" : ""}> Prefer simpler cards</label><button class="btn" data-act="upRun" ${U.busy ? "disabled" : ""}>${U.busy ? "Working…" : Object.keys(plans).length ? "↻ Refresh" : "Find upgrades"}</button></div>
  ${U.busy ? buildOverlay(U.msg, { title: "Comparing upgrades", note: "Testing one-for-one swaps at each budget and keeping only the ones that make the deck stronger. This can take up to a minute.", id: "upMsg" }) : `<p class="muted small" role="status" id="upMsg">${esc(U.msg)}</p>`}
  ${Object.keys(plans).length ? budgetLadder(d, plans) : ""}
  </section>
  ${plan ? swapResults(d, plan) : ""}`;
}

function budgetLadder(d, plans) {
  const base = shownPower(mtgPower(d));
  return `<table class="metrics ladder"><thead><tr><th>Budget</th><th class="num">Swaps</th><th class="num">Spend</th><th class="num">Power</th><th class="num">Per $</th></tr></thead><tbody>${Object.keys(plans).map(Number).sort((a,b)=>a-b)
    .filter((b) => plans[b])
    .map((b) => {
      const p = plans[b],
        after = shownPower(mtgPower({ ...d, cards: applySwapsToCards(d.cards, p.swaps) })),
        gain = after == null || base == null ? null : after - base;
      return `<tr class="${b === S.ui.upgrade.budget ? "on" : ""}" data-act="upBudget" data-v="${b}"><td>${b ? "$" + b : "$0"}</td><td class="num">${p.swaps.length}</td><td class="num">${usd(p.spent)}</td><td class="num">${after ?? "Unavailable"}${gain == null ? "" : ` <em class="${gain > 0 ? "up" : ""}">${signed(gain)}</em>`}</td><td class="num">${gain == null ? "—" : p.spent > 0 ? (gain / p.spent).toFixed(2) : gain > 0 ? "free" : "—"}</td></tr>`;
    })
    .join("")}</tbody></table>`;
}

function swapResults(d, plan) {
  const p = engineProfile(d, S.catalog),
    base = p.score,
    shownBefore = shownPower(mtgPower(d)),
    targets = Object.fromEntries(p.parts.map((x) => [x.key, x.target])),
    sel = S.ui.upgrade.selected,
    showTrade = S.ui.upgrade.tradeIn,
    comm = meta(d.commander);
  if (!plan.swaps.length)
    return `<section class="panel">${empty("No clear upgrades at this budget", "Nothing in reach improves the deck without giving up something it relies on. Try a higher budget, or load card data for your collection so owned cards can be suggested.")}</section>`;
  const sign = { gain: "+", lose: "−", same: "=" };
  return `<div class="swap-list">${plan.swaps
    .map((s, i) => {
      const add = meta(s.add),
        cut = meta(s.cut),
        imp = swapImpact(d, s, S.catalog, base),
        shownAfter = shownPower(mtgPower({ ...d, cards: applySwapsToCards(d.cards, [s]) })),
        why = explainSwap(cut, add, comm, p.counts, targets);
      return `<article class="swap ${sel.has(i) ? "on" : ""}">
        <label class="swap-check"><input type="checkbox" data-change="upPick" data-i="${i}" ${sel.has(i) ? "checked" : ""}> Use this swap</label>
        <div class="swap-pair">
          <button class="swap-card out" data-act="card" data-name="${esc(s.cut)}">${img(art(cut), s.cut, "swap-art")}<small>OUT</small><b>${esc(s.cut)}</b><span class="swap-mana">${manaCost(cut)}</span>${showTrade ? `<span class="muted small">ref. value ${usd(imp.cutValue)}</span>` : ""}</button>
          <span class="swap-arrow" aria-hidden="true">→</span>
          <button class="swap-card in" data-act="card" data-name="${esc(s.add)}">${img(art(add), s.add, "swap-art")}<small>IN</small><b>${esc(s.add)}</b><span class="swap-mana">${manaCost(add)}</span><span class="small">${s.owned ? '<b class="ok-text">You own a free copy</b>' : `Buy for <b>${usd(s.cost)}</b>`}</span></button>
        </div>
        <ul class="swap-why">${why.lines.map((l) => `<li class="${l.kind}"><span aria-hidden="true">${sign[l.kind]}</span>${esc(l.text)}</li>`).join("")}</ul>
        <p class="swap-choose small">${esc(why.choose)}</p>
        <div class="swap-facts"><span>Power <b class="${shownBefore != null && shownAfter != null && shownAfter > shownBefore ? "up" : ""}">${shownBefore ?? "Unavailable"} → ${shownAfter ?? "Unavailable"}</b></span><span>${s.owned ? "Cost <b>$0</b>" : `Cost <b>${usd(s.cost)}</b>`}</span><span class="chip">${esc(s.complexity === "Straightforward" ? "Simple to play" : s.complexity)}</span></div>
      </article>`;
    })
    .join("")}</div>
  <div class="sticky-summary" id="upSummary">${upgradeSummary(d, plan)}</div>`;
}

export function upgradeSummary(d, plan) {
  const sel = [...S.ui.upgrade.selected].map((i) => plan.swaps[i]).filter(Boolean),
    before = {...engineProfile(d,S.catalog),score:shownPower(mtgPower(d))},
    after = {...engineProfile({ ...d, cards: applySwapsToCards(d.cards, sel) }, S.catalog),score:shownPower(mtgPower({...d,cards:applySwapsToCards(d.cards,sel)}))},
    spend = sel.reduce((a, s) => a + (s.cost || 0), 0),
    trade = sel.reduce((a, s) => a + (priceOf(s.cut) ?? 0), 0);
  if (!sel.length) return `<p class="small center">Tick the swaps you like to see before → after.</p>`;
  return `<p class="eyebrow">Before → after · ${sel.length} swap${sel.length > 1 ? "s" : ""}</p><div class="impact">${impactCells(before, after, { cost: spend, trade: S.ui.upgrade.tradeIn ? trade : null })}</div><div class="actions"><button class="btn ghost small" data-act="upExport">↓ Buy list</button><button class="btn small" data-act="upApply">Apply ${sel.length}</button></div>`;
}

/* Versions */

function deckVersions(d) {
  const versions = d.versions || [];
  if (!versions.length)
    return `${empty("No saved versions yet", "Versions are saved automatically before imports, upgrades and slot-filling — or save one now. Then compare any two side by side.", `<button class="btn" data-act="snapshot">Save current version</button>`)}`;
  const V = S.ui.versions,
    pick = (id) => (id === "current" || !id ? { id: "current", label: "Current", cards: d.cards, date: null } : versions.find((v) => v.id === id)),
    A = pick(V.a && versions.some((v) => v.id === V.a) ? V.a : versions[0].id),
    B = pick(V.b === "current" || !versions.some((v) => v.id === V.b) ? "current" : V.b),
    choices = [...versions.map((v) => [v.id, `${v.label} · ${new Date(v.date).toLocaleDateString()}`]), ["current", "Current deck"]],
    pa = engineProfile({ ...d, cards: A.cards }, S.catalog),
    pb = engineProfile({ ...d, cards: B.cards }, S.catalog),
    ga = goldfishFor(d, A.cards, "A"),
    gb = goldfishFor(d, B.cards, "B"),
    va = deckValue(A.cards, S.catalog, S.state.priceChoices),
    vb = deckValue(B.cards, S.catalog, S.state.priceChoices),
    oa = comparisonTotals(rowsFor({ ...d, cards: A.cards })),
    ob = comparisonTotals(rowsFor({ ...d, cards: B.cards })),
    diff = diffCards(A.cards, B.cards),
    inCost = diff.added.reduce((a, c) => a + (priceOf(c.name) ?? 0) * c.qty, 0),
    outValue = diff.removed.reduce((a, c) => a + (priceOf(c.name) ?? 0) * c.qty, 0),
    games = (cards) => {
      const sig = cardSig(cards),
        n = S.state.notes.filter((x) => x.deckId === d.id && x.sig === sig);
      return n.length ? `${n.filter((x) => x.result === "Win").length}–${n.filter((x) => x.result === "Loss").length}` : "—";
    },
    row = (label, x, y, higher = true, fmt = (n) => n) => {
      const delta = typeof x === "number" && typeof y === "number" ? y - x : null,
        cls = !delta ? "" : higher === null ? "" : (delta > 0) === higher ? "up" : "down";
      return `<tr><td>${label}</td><td class="num muted">${fmt(x)}</td><td class="num"><b>${fmt(y)}</b></td><td class="num ${cls}">${delta ? signed(Number(delta.toFixed(2)), (n) => fmt(n)) : ""}</td></tr>`;
    };
  return `<section class="panel"><div class="grid2"><label>Before<select data-change="verA">${options(choices, A.id)}</select></label><label>After<select data-change="verB">${options(choices, B.id)}</select></label></div></section>
  <section class="panel"><h3>Side by side</h3><table class="metrics"><thead><tr><th></th><th class="num">Before</th><th class="num">After</th><th class="num">Δ</th></tr></thead><tbody>
    ${row("Power", shownPower(mtgPower({ ...d, cards: A.cards })), shownPower(mtgPower({ ...d, cards: B.cards })), true, n => n ?? "Unavailable")}
    ${row("Cards", sumQty(A.cards), sumQty(B.cards), null)}
    ${row("Lands", pa.counts.Lands, pb.counts.Lands, null)}
    ${row("Ramp", pa.counts.Ramp, pb.counts.Ramp)}
    ${row("Draw", pa.counts.Draw, pb.counts.Draw)}
    ${row("Removal", pa.counts.Removal, pb.counts.Removal)}
    ${row("Board wipes", pa.counts.Wipe, pb.counts.Wipe)}
    ${row("Protection", pa.counts.Protection, pb.counts.Protection)}
    ${pa.synergyLabel ? row("Synergy", pa.counts.Synergy, pb.counts.Synergy) : ""}
    ${row("Avg mana value", pa.avg === null ? 0 : Number(pa.avg.toFixed(2)), pb.avg === null ? 0 : Number(pb.avg.toFixed(2)), false)}
    ${row("Deck value", Number(va.total.toFixed(2)), Number(vb.total.toFixed(2)), null, (n) => usd(n))}
    ${row("Owned copies", oa.covered, ob.covered)}
    ${row("Still to buy", Number(oa.pricedGap.toFixed(2)), Number(ob.pricedGap.toFixed(2)), false, (n) => usd(n))}
    <tr><td>Recorded games (W–L)</td><td class="num muted">${games(A.cards)}</td><td class="num"><b>${games(B.cards)}</b></td><td></td></tr>
  </tbody></table></section>
  <section class="panel"><h3>Mana curve</h3><p class="muted small"><span class="key old"></span> before <span class="key"></span> after</p>${curveChart(pb.curve, pa.curve)}</section>
  ${ga && gb ? `<section class="panel"><h3>Test games</h3>${goldfishTable(gb, ga)}<p class="foot">Both versions play the same ${gb.games.toLocaleString()} shuffles, so differences come from the cards, not luck.</p></section>` : ""}
  <section class="panel"><div class="row between"><h3>What changed</h3><span class="muted small">${diff.added.length + diff.removed.length ? `in ${usd(inCost)} · out ${usd(outValue)}` : ""}</span></div>
  ${
    diff.added.length + diff.removed.length
      ? `<div class="diff"><div><p class="eyebrow down">Out · ${sumQty(diff.removed)}</p>${diff.removed.map((c) => `<button class="mini-row" data-act="card" data-name="${esc(c.name)}"><span class="ellip">${c.qty > 1 ? c.qty + "× " : ""}${esc(c.name)}</span><span class="muted">${usd(priceOf(c.name))}</span></button>`).join("") || '<p class="muted small">—</p>'}</div><div><p class="eyebrow up">In · ${sumQty(diff.added)}</p>${diff.added.map((c) => `<button class="mini-row" data-act="card" data-name="${esc(c.name)}"><span class="ellip">${c.qty > 1 ? c.qty + "× " : ""}${esc(c.name)}</span><span class="muted">${usd(priceOf(c.name))}</span></button>`).join("") || '<p class="muted small">—</p>'}</div></div>`
      : `<p class="muted small">These two versions have the same cards.</p>`
  }</section>
  <section class="panel"><div class="row between"><h3>History</h3><button class="btn ghost small" data-act="snapshot">Save current</button></div><div class="list compact">${versions
    .slice()
    .reverse()
    .map((v) => `<div class="mini-row"><span class="ellip"><b>${esc(v.label)}</b> <span class="muted small">${new Date(v.date).toLocaleString()} · ${((n) => `${n} card${n === 1 ? "" : "s"}`)(sumQty(v.cards))}${v.spent ? " · " + usd(v.spent) + " planned" : ""}</span></span><span class="row"><button class="link small" data-act="restoreVer" data-id="${esc(v.id)}">Restore</button><button class="link small danger" data-act="deleteVer" data-id="${esc(v.id)}" aria-label="Delete version">✕</button></span></div>`)
    .join("")}</div></section>`;
}

/* Playtest */

function deckPlaytest(d) {
  const cards = d.cards.filter((c) => !hasCommander(d) || key(c.name) !== key(d.commander)),
    p = engineProfile(d, S.catalog),
    total = sumQty(cards),
    odds = total >= 7 ? atLeastLands(total, p.counts.Lands, 7, 3) : null,
    hand = S.ui.hand?.deckId === d.id ? S.ui.hand : null,
    notes = S.state.notes.filter((n) => n.deckId === d.id).slice().reverse(),
    wins = notes.filter((n) => n.result === "Win").length,
    losses = notes.filter((n) => n.result === "Loss").length;
  // The three buttons share a wrapping row: once a hand is drawn ("New hand") they are 340px wide, and "Draw a card"
  // ran 10px past the edge of a 360px phone.
  return `${lifePanel()}<section class="panel"><div class="row between"><h3>Opening hand</h3><span class="muted small">${odds === null ? "" : pct(odds) + " of hands have 3+ lands"}</span></div>
  <div class="actions wrap"><button class="btn" data-act="draw7" ${total < 7 ? "disabled" : ""}>${hand ? "New hand" : "Draw 7"}</button><button class="btn ghost" data-act="mull" ${hand ? "" : "disabled"}>Mulligan</button><button class="btn ghost" data-act="drawOne" ${hand?.library.length ? "" : "disabled"}>Draw a card</button></div>
  ${hand ? `<p class="small">${((n) => `${n} land${n === 1 ? "" : "s"}`)(hand.hand.filter((n) => isLand(meta(n))).length)} · turn ${Math.max(1, hand.hand.length - 6)}${hand.mulls ? ` · mulligan ${hand.mulls} (bottom ${hand.mulls})` : ""}</p><div class="hand">${hand.hand.map((n) => `<button class="hand-card" data-act="card" data-name="${esc(n)}">${img(cardImage(meta(n)), n, "card-img")}</button>`).join("")}</div>` : `<p class="muted small">${total < 7 ? "Add more cards to draw a hand." : "The commander stays in the command zone."}</p>`}
  </section>
  <section class="panel"><div class="row between"><h3>Game log</h3><span class="chip">${wins}W · ${losses}L</span></div>
  <div class="log-form"><select id="logResult" aria-label="Result">${options([["Win", "Win"], ["Loss", "Loss"], ["Learning game", "Learning"]], "Win")}</select><input id="logTurn" type="number" min="1" max="40" placeholder="Turn" aria-label="Ending turn"><input id="logNote" placeholder="What worked or stalled?" maxlength="1000" aria-label="Note"><button class="btn" data-act="logGame">Save</button></div>
  <p class="foot">Games are tagged with the current deck version, so Versions can show real results next to the simulations.</p>
  ${notes.map((n) => `<div class="note-row"><span class="chip ${n.result === "Win" ? "ok" : n.result === "Loss" ? "warn" : ""}">${esc(n.result)}</span><span class="ellip small">${esc(n.date)}${n.turn ? " · T" + n.turn : ""} ${n.note ? "· " + esc(n.note) : ""}</span><button class="link small danger" data-act="deleteNote" data-id="${esc(n.id)}" aria-label="Delete game">✕</button></div>`).join("")}
  </section>`;
}

function lifePanel() {
  const g = S.ui.life;
  if (!g)
    return `<section class="panel"><div class="row between"><h3>Life tracker</h3><span class="muted small">Commander damage · poison · turns</span></div>
    <div class="actions wrap">${[2, 3, 4, 5, 6].map((n) => `<button class="btn ${n === 4 ? "" : "ghost"} small" data-act="lifeStart" data-n="${n}">${n} players</button>`).join("")}</div></section>`;
  return `<section class="panel life"><div class="row between"><h3>Turn ${g.turn}</h3><div class="row"><button class="btn ghost small" data-act="lifeTurn" data-delta="-1" aria-label="Previous turn">−</button><button class="btn small" data-act="lifeTurn" data-delta="1">Next turn</button></div></div>
  <div class="life-grid n${g.players.length}">${g.players
    .map((pl, i) => {
      const out = isOut(pl),
        step = (field, delta, label) => `<button data-act="lifeAdj" data-i="${i}" data-field="${field}" data-delta="${delta}" aria-label="${label}">${delta > 0 ? "+" : "−"}${Math.abs(delta) === 1 ? "" : Math.abs(delta)}</button>`;
      return `<div class="life-card ${out ? "out" : ""} ${i ? "" : "me"}"><input class="life-name" value="${esc(pl.name)}" data-change="lifeName" data-i="${i}" aria-label="Player name" maxlength="24">
      <div class="life-main">${step("life", -5, "Lose 5 life")}${step("life", -1, "Lose 1 life")}<b class="life-total" aria-live="polite">${pl.life}</b>${step("life", 1, "Gain 1 life")}${step("life", 5, "Gain 5 life")}</div>
      <div class="life-sub"><span>⚔ ${step("cmd", -1, "Remove commander damage")}<b class="${pl.cmd >= 15 ? "warn-text" : ""}">${pl.cmd}</b>${step("cmd", 1, "Add commander damage")}</span><span>☠ ${step("poison", -1, "Remove poison")}<b class="${pl.poison >= 7 ? "warn-text" : ""}">${pl.poison}</b>${step("poison", 1, "Add poison")}</span></div>
      ${out ? `<span class="chip warn life-out">Out</span>` : ""}</div>`;
    })
    .join("")}</div>
  <p class="foot">⚔ is commander damage taken and also comes off life; 21 from one commander is lethal. ☠ is poison; 10 is lethal.</p>
  <div class="actions wrap"><button class="btn small" data-act="lifeLog" data-result="Win">I won · log it</button><button class="btn ghost small" data-act="lifeLog" data-result="Loss">I lost · log it</button><button class="btn ghost small danger" data-act="lifeEnd">End without logging</button></div></section>`;
}

/* Shop */

function deckShop(d, t) {
  const rows = rowsFor(d).filter((r) => r.missing),
    sub = rows.reduce((a, r) => a + (r.price ?? 0) * r.missing, 0),
    st = S.state,
    total = (sub + (rows.length ? Number(st.settings.shipping) : 0)) * (1 + Number(st.settings.tax) / 100);
  if (!rows.length) return empty("You own every card in this deck", "Nothing to buy. Mark the deck as assembled from the ⋯ menu to reserve these copies so other decks can’t borrow them.");
  return `<div class="list">${rows
    .sort((a, b) => (b.price ?? -1) - (a.price ?? -1))
    .map((r) => {
      const c = meta(r.name);
      return `<div class="lot"><button class="lot-art" data-act="card" data-name="${esc(r.name)}" data-deck="${esc(d.id)}">${img(art(c), r.name)}</button><div class="lot-info"><button class="lot-name" data-act="card" data-name="${esc(r.name)}" data-deck="${esc(d.id)}">${esc(r.name)}</button><span class="lot-sub">Need ${r.missing}${S.state.priceChoices?.[key(r.name)] ? " · " + esc(S.state.priceChoices[key(r.name)].label) : ""}</span></div><div class="lot-side"><button class="price buy-link" data-act="buyCard" data-name="${esc(r.name)}" data-deck="${esc(d.id)}" aria-label="Buy ${esc(r.name)}">${r.price === null ? "Unknown" : usd(r.price * r.missing)} ›</button></div></div>`;
    })
    .join("")}</div>
  <section class="panel">${costBlock(sub, total, d.budget, "deck budget")}${t.unpriced ? `<p class="small warn-text">${t.unpriced} ${t.unpriced === 1 ? "copy has" : "copies have"} no price and ${t.unpriced === 1 ? "isn’t" : "aren’t"} included.</p>` : ""}
  <div class="actions wrap"><button class="btn" data-act="copyShopping" data-src="deck">${actionIcon("bag")}<span>Buy on TCGplayer</span></button><button class="btn ghost" data-act="exportMissing">↓ .txt</button><button class="btn ghost" data-act="acquire">I got cards</button><button class="btn ghost" data-act="proxies" data-scope="missing">🖨 Print proxies of missing</button></div>
  <p class="foot">Tap a card → Printings to price a specific edition. Reference prices from Scryfall; check the seller’s condition and shipping.</p></section>`;
}

/* ---------- Scan ---------- */

/* ---------- Settings ---------- */

/* ---------- Account ---------- */

const when = (iso) => (iso ? new Date(iso).toLocaleString() : "never");

export function signedOutAccount(a, mode = "login", photo = "") {
  const selected = ["login","signup","reset"].includes(mode) ? mode : "login";
  return `<section class="panel account auth-card"><div class="settings-card-heading"><span class="settings-secondary-brand">${brandStaticMark()}</span><div><p class="eyebrow">CARDSTASHY ACCOUNT</p><h2>Your account</h2></div></div><p class="muted small">Keep your collection and decks with you across devices.</p>
  ${a.providers.google ? `<button class="btn ghost block" data-act="signGoogle">Continue with Google</button><div class="auth-divider"><span>or use email</span></div>` : ""}
  ${a.authNotice ? `<p class="note warn" role="alert">${esc(a.authNotice)}</p>` : ""}
  ${a.providers.email ? `<nav class="auth-tabs" role="tablist" aria-label="Account access">${[["login","Log in"],["signup","Create account"]].map(([id,label]) => `<button role="tab" id="authTab-${id}" aria-controls="auth-${id}" aria-selected="${selected === id}" data-act="authTab" data-mode="${id}">${label}</button>`).join("")}</nav>
  <div id="authFeedback" class="auth-feedback ${esc(S.ui.authFeedback?.tone || "error")}" role="alert" aria-live="polite" ${S.ui.authFeedback?.message ? "" : "hidden"}>${esc(S.ui.authFeedback?.message || "")}</div>
  <div id="auth-login" class="auth-pane" role="tabpanel" aria-labelledby="authTab-login" ${selected === "login" ? "" : "hidden"}>
    <form data-auth-action="signPassword">
    <label class="field">Email address<input id="signEmail" name="email" required type="email" autocomplete="username" placeholder="you@example.com" aria-label="Login email address"></label>
    <label class="field">Password${passwordField('<input id="signPassword" name="password" required type="password" autocomplete="current-password" placeholder="Your password">','password')}</label>
    <button class="btn block" type="submit">Log in</button></form>
    <button class="link auth-secondary" data-act="authTab" data-mode="reset">Forgot password?</button>
    <details class="settings-disclosure"><summary>Email me a link instead</summary><p class="foot">Use the login email above. Open the link in this browser.</p><button class="btn ghost block" data-act="signEmail">Send sign-in link</button></details>
  </div>
  <div id="auth-signup" class="auth-pane" role="tabpanel" aria-labelledby="authTab-signup" ${selected === "signup" ? "" : "hidden"}>
    <form data-auth-action="createAccount">
    <label class="field">Email address<input id="signupEmail" name="email" required type="email" autocomplete="email" placeholder="you@example.com" aria-label="Account email address"></label>
    <label class="field">Password${passwordField('<input id="signupPassword" name="password" required type="password" autocomplete="new-password" minlength="8" placeholder="Create a password">','password')}</label>${passwordRules('signupPassword')}
    <label class="field">Confirm password${passwordField('<input id="signupConfirm" name="password_confirmation" required type="password" autocomplete="new-password" placeholder="Enter it again">','confirmation password')}</label>
    <button class="btn block" type="submit">Create account</button></form><p class="foot">${a.providers.confirmationRequired===false ? "Create your account, then start syncing." : "Check your email to finish creating your account."}</p>${a.providers.confirmationRequired===false ? "" : `<button class="link small" type="button" data-act="resendConfirm">Didn’t get the email? Resend confirmation email</button>`}
  </div>
  <div id="auth-reset" class="auth-pane" ${selected === "reset" ? "" : "hidden"}><h3>Reset your password</h3><p class="muted small">Enter your account email to request a reset link.</p><label class="field">Email address<input id="resetEmail" type="email" autocomplete="email" placeholder="you@example.com" data-enter="forgotPassword"></label><button class="btn block" data-act="forgotPassword">Send reset link</button><button class="link auth-secondary" data-act="authTab" data-mode="login">Back to log in</button></div>` : `<p class="muted small">Email sign-in is disabled for this site.</p>`}
  ${photo ? `<details class="settings-disclosure"><summary>Choose profile artwork</summary>${photo}</details>` : ""}
  <p class="auth-privacy">${ICON.sync}<span>Your collection stays private. Device saving works without an account.</span></p>
  <details class="settings-disclosure"><summary>Help with email links</summary><p class="foot">Check spam and open the newest link in the browser where you requested it. If a link has expired, request a new one.</p></details></section>`;
}

export function accountPanel() {
  const a = cloudInfo(),photo=profilePhotoControl(a.art?.avatar||S.state.settings.cardAvatar,a.profile||{}, {editAvatar:true});
  if (!a.configured)
    return `<section class="panel account"><h3>Account</h3><p class="muted small">Accounts aren’t switched on for this site yet, so everything is saved on this device. Export a backup to move it to another phone or computer.</p>${photo}</section>`;
  if (!a.ready)
    return `<section class="panel account"><h3>Account</h3><p class="muted small">${a.status.state === "error" ? esc(a.status.msg) : "Connecting…"}</p></section>`;
  if (a.recoveringPassword && a.user)
    return `<section class="panel account"><h3>Choose a new password</h3><p class="muted small">Your reset link was accepted. Set a password for your CardStashy account.</p><label class="field">New password${passwordField('<input id="resetPassword" type="password" autocomplete="new-password" minlength="8">','new password')}</label>${passwordRules('resetPassword')}<label class="field">Confirm password${passwordField('<input id="resetConfirm" type="password" autocomplete="new-password" data-enter="finishPasswordReset">','confirmation password')}</label><button class="btn block" data-act="finishPasswordReset">Save new password</button><button class="link small" data-act="signOut">Cancel and sign out</button></section>`;
  if (!a.user) return signedOutAccount(a, S.ui.authMode || "login", photo);
  const pr = a.profile || {},
    st = a.status,
    label = { synced: "Synced", syncing: "Syncing…", error: "Sync paused", decide: "Needs your decision", offline: "Offline — will sync when you’re back online", local: "Account sync not confirmed" }[st.state] || "Account sync not confirmed";
  const header = profileArt(a.art?.header || S.state.settings.profileHeader) || profileArt(a.art?.avatar || S.state.settings.cardAvatar),
    requests = S.ui.communityRequests || 0, friends = S.ui.communityFriends;
  // Console look: who you are, then one line per thing you can do (sync, friends, privacy, profile and sign-in).
  const syncValue = a.pending ? "Needs you" : label + (st.state === "synced" && st.at ? ` · ${when(st.at)}` : ""),
    tone = a.pending || st.state === "error" || st.state === "decide" ? "bad" : st.state === "synced" ? "good" : st.state === "local" ? "warn" : "";
  return `<section class="panel account c-account-panel"><div class="account-hub">
      <div class="account-hub-banner" aria-hidden="true">${header ? `<img src="${esc(header.image)}" alt="" onerror="this.hidden=true">` : ""}</div>
      <div class="account-hub-identity"><span class="account-hub-avatar">${profileAvatar(a.art?.avatar||S.state.settings.cardAvatar,pr)}</span><div><b>${esc(pr.username || pr.display_name || "Collector")}</b><small>${esc(a.user.email || "")}</small><span class="account-hub-meta"><span class="account-hub-privacy">Visible to friends only</span><button class="link small" data-act="myCommunity">View profile</button></span></div></div>
    </div>
    <div class="c-list">${cHead("Sync")}
    ${a.pending ? cGo({id:"decide", name:"Choose which copy to keep", act:"syncDecide", value:syncValue, tone, icon:"sync"}) : cGo({id:"sync", name:"Account sync", act:"syncNow", value:syncValue, tone, icon:"sync"}).replace('class="c-line c-go"', `class="c-line c-go sync-line ${esc(st.state)}"`)}
    ${st.state === "error" && st.msg ? `<p class="small bad-text c-status">${esc(st.msg)} Your cards are still saved on this device.</p>` : ""}
    ${cHead("Friends and privacy")}
    ${cGo({id:"friends", name:"Friends", act:"friendsOpen", value:[Number.isFinite(friends) ? `${friends} friend${friends===1?"":"s"}` : "", requests ? `${requests} waiting` : ""].filter(Boolean).join(" · "), tone:requests ? "warn" : "", icon:"friends"}).replace('class="c-line c-go"', 'class="c-line c-go account-hub-friends"')}
    ${cSwitch({id:"presence", name:"Show friends what I’m playing", change:"setPresence", on:presenceShared(), def:"On", icon:"community"})}
    ${cGo({id:"blocks", name:"Blocked accounts", act:"blockedAccounts", icon:"lock"})}
    ${cHead("Profile and sign-in")}
    ${cOpen({id:"edit", name:"Edit profile", icon:"edit", cls:"account-hub-edit", body:`${photo}<button class="btn ghost small" data-act="profileHeader">Choose profile header</button>
      <label class="field">Username<input id="pfUser" minlength="3" maxlength="30" required autocomplete="nickname" value="${esc(pr.username || "")}" placeholder="letters, numbers, _"></label>
      <label class="field">Bio<textarea id="pfBio" rows="2" maxlength="500">${esc(pr.bio || "")}</textarea></label>
      <button class="btn small" data-act="saveProfile">Save profile</button>`})}
    ${cGo({id:"reset", name:"Reset password", act:"accountResetPassword", icon:"lock"})}
    ${cGo({id:"signout", name:"Sign out", act:"signOut", icon:"logout"})}
    ${cOpen({id:"delete", name:"Delete account", danger:true, icon:"delete", cls:"settings-disclosure settings-danger account-delete", body:`<p class="foot"><a href="delete-account.html" target="_blank" rel="noopener">How account deletion works</a></p><button class="btn ghost danger" data-act="deleteAccount">Delete my account</button>`})}
    </div></section>`;
}

// Shown when both this device and the account have data, or when they changed separately.
export function syncDecideSheet(p, local) {
  const L = summarize(local),
    C = p.cloud ? summarize(p.cloud.data) : null,
    side = (title, x, extra) => `<div class="sync-side"><p class="eyebrow">${title}</p><b>${x.copies.toLocaleString()} card${x.copies === 1 ? "" : "s"}</b><span class="small">${x.names.toLocaleString()} different · ${x.decks} deck${x.decks === 1 ? "" : "s"} · ${x.wishlist} wishlist</span><span class="small muted">${extra}</span></div>`;
  if (p.kind === "offer")
    return `<div class="sheet-head"><h2>Save this device to your account?</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
    <p class="muted small">Your account is empty. Upload what’s on this device so it’s available everywhere you sign in.</p>
    ${side("This device", L, "Saved " + when(L.saved))}
    <div class="actions"><button class="btn" data-act="syncChoice" data-choice="device">Upload to my account</button><button class="btn ghost" data-act="syncChoice" data-choice="later">Not now</button></div>
    <p class="foot">Nothing on this device is removed.</p>`;
  return `<div class="sheet-head"><h2>${p.kind === "conflict" ? "Changed in two places" : "Which copy should we keep?"}</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
  <p class="muted small">${p.kind === "conflict" ? "Your account was updated on another device while this device also had changes. Pick one copy to keep." : "This device and your account both have cards, and they’re different."} The other copy is downloaded as a backup file. Keep that file before continuing. CardStashy doesn’t merge copies automatically, so cards are never counted twice.</p>
  <div class="sync-compare">${side("This device", L, "Saved " + when(L.saved))}${C ? side("Your account", C, "Saved " + when(p.cloud.updated_at) + (p.cloud.device ? " · " + esc(p.cloud.device) : "")) : ""}</div>
  <div class="actions wrap"><button class="btn" data-act="syncChoice" data-choice="account">Use account copy on this device</button><button class="btn ghost" data-act="syncChoice" data-choice="device">Replace account with device copy</button></div>
  <button class="link small" data-act="syncChoice" data-choice="later">Decide later (sync stays paused)</button>`;
}

export function settingsSaveCopy(info,state,feedback){
 const owner=info.user?.id||null;
 const current=feedback?.state===state&&feedback.owner===owner?feedback:null;
 if(!owner)return {label:current?.text||(state.lastSavedAt?'Saved on this device':'On this device'),detail:current?.cls==='bad'?'The latest change could not be saved. Try again before closing.':'Sign in to save a private copy online.',cls:current?.cls||''};
 if(current?.text==='Not saved')return {label:current.text,detail:'The latest change could not be saved. Try again before closing.',cls:'bad'};
 if(current?.text==='Saved on this device · waiting to sync')return {label:current.text,detail:'Saved here. Waiting to save these changes online.',cls:current.cls||''};
 if(current?.text==='Saving…')return {label:current.text,detail:'Saving changes on this device before sending them online.',cls:current.cls||''};
 const details={synced:'Your latest saved changes are online.',syncing:'Saving your latest changes online…',offline:'Offline. New changes are waiting on this device.',error:'Online saving is paused. Check your account status.',decide:'Choose which saved version to keep before online saving can continue.'};
 const labels={synced:'Saved online',syncing:'Saving online…',offline:'Offline · changes stay on this device',error:'Online saving paused',decide:'Choose which save to keep'};
 return {label:current?.text||labels[info.status?.state]||'Online save not confirmed',detail:details[info.status?.state]||'Online saving has not been confirmed.',cls:current?.cls||''};
}
export function settings({popup=false}={}) {
  // Settings in the Console look (owner's pick of mock-up 2, 14 Nov 2026): five sections, one line per setting, names and
  // values only. The web has no match preferences, so it has no Gameplay section; the app adds one.
  const st = S.state, tab = normalizeSettingsTab(S.ui.settingsTab),account=cloudInfo(),saveCopy=settingsSaveCopy(account,st,S.ui.saveFeedback);
  const recoveryNotice = cloudInfo().status?.recoveryNotice;
  const savedAt = st.lastSavedAt ? savedStamp(st.lastSavedAt) : "";
  const a = audioSettings(), root = globalThis.document?.documentElement;
  const theme = normalizeTheme(root?.dataset.theme || readTheme()), size = normalizeGridSize(root?.dataset.gridSize || readGridSize()),
    pinch = root?.dataset.gridPinch === 'on' || (!root?.dataset.gridPinch && readGridPinch());
  const glass = (() => { try { return localStorage.getItem("cardstashy-glass") !== "off"; } catch { return true; } })();
  const sound = cSection('sound', tab, cHead('Sound')
    + cSwitch({id:'sound', name:'Sound and music', change:'setSoundOn', on:a.on, def:'On', icon:'sound'})
    + cLevel({id:'master', name:'Master volume', change:'setMasterVolume', value:a.master*100})
    + cLevel({id:'music', name:'Music volume', change:'setMusicVolume', value:a.music*100})
    + cLevel({id:'sfx', name:'Effects volume', change:'setSfxVolume', value:a.sfx*100})
    + cSwitch({id:'soft', name:'Soft sounds in the app', change:'setAppSounds', on:a.app !== false, def:'On', icon:'sound'})
    + cHead('Vibration')
    + cSwitch({id:'tvib', name:'Tap vibration', change:'setHaptics', on:hapticsOn(), def:'On', icon:'vibrate'}));
  const display = cSection('app', tab, cHead('Theme')
    + cChoice({id:'theme', name:'Color mode', change:'setTheme', group:'settingsTheme', options:[['light','Light'],['dark','Dark'],['aura','Aura']], value:theme, def:'Dark', icon:'appearance'})
    + cHead('Cards')
    + cChoice({id:'size', name:'Card size', change:'setGridSize', group:'cardGridSize', options:GRID_SIZES.map(id => [id, id[0].toUpperCase() + id.slice(1)]), value:size, def:'Medium', icon:'grid'})
    + cSwitch({id:'pinch', name:'Pinch to resize card grids', change:'setGridPinch', on:pinch, def:'Off', icon:'grid'})
    + cSwitch({id:'foil', name:'Card lighting and foil', change:'setFinishEffects', on:finishEffectsOn(), def:'On', icon:'glare'})
    + cSwitch({id:'tilt', name:'Phone tilt in card views', change:'setMotionTilt', on:motionTiltOn(), def:'On', icon:'flip'})
    + cHead('Screen')
    + cSwitch({id:'glass', name:'Frosted glass', change:'setGlass', on:glass, def:'On', icon:'appearance'}));
  const accountPane = `<div id="settings-account" class="settings-pane c-pane c-account" role="tabpanel" aria-labelledby="settingsTab-account" ${tab === "account" ? "" : "hidden"}>${recoveryNotice ? `<div class="settings-sync-notice"><p class="small" role="status">${esc(recoveryNotice)}</p><button class="link" data-act="settingsTab" data-id="recovery">Review recovery copies →</button></div>` : ""}<div class="settings-account-layout">${accountPanel()}</div></div>`;
  const data = cSection('recovery', tab, cHead('Backup')
    + cGo({id:'export', name:'Download backup', act:'exportBackup', value:savedAt ? `Saved ${savedAt}` : '', icon:'download'})
    + `<p id="backupExportStatus" class="settings-operation-status c-status" role="status" aria-live="polite"></p>`
    + cGo({id:'restore', name:'Restore backup', file:'restoreBackup', icon:'upload'})
    + cGo({id:'check', name:'Check a backup file', file:'checkBackup', icon:'check'})
    + `<p id="backupCheck" class="c-status" role="status"></p>`
    + cGo({id:'undo', name:'Restore last safety copy', act:'undoRestore', icon:'history'})
    + cHead('Earlier saves')
    + cOpen({id:'saves', name:'Saved on this device', icon:'history', cls:'settings-history', body:`<div class="settings-history-body"><div class="settings-recovery-head"><p id="recoveryStatus" class="foot" role="status">Loading recovery copies…</p><button class="btn ghost small" data-act="recoveryRefresh">Refresh</button></div><div id="recoverySnapshots" class="settings-recovery-list" aria-label="Recovery copies"></div></div>`})
    + cHead('Storage')
    + `<p id="storageDetail" class="c-status" role="status">Checking device storage…</p><div id="storageBreakdown" class="settings-storage-breakdown c-status" aria-label="Storage details"></div>`
    + cGo({id:'clear', name:'Remove downloaded pictures', act:'clearCachedImages', icon:'delete'})
    + cGo({id:'persist', name:'Keep offline data', act:'persist', icon:'offline'})
    + `<p id="storageActionStatus" class="settings-operation-status c-status" role="status" aria-live="polite"></p>`
    + cHead('Reset')
    + cOpen({id:'reset', name:'Reset data and demo collection', danger:true, cls:'settings-disclosure settings-danger account-delete', icon:'warn', body:`<div class="actions wrap"><button class="btn ghost danger" data-act="reset">Clear this device</button><button class="btn ghost" data-act="loadExample">Replace with demo cards</button></div>`})
    + cHead('Install or update CardStashy') + `<div class="c-block">${installCardMarkup(brandStaticMark())}</div>`);
  const help = cSection('info', tab, cHead('This app')
    + `<div class="c-block">${versionsMarkup()}</div>`
    + cGo({id:'tour', name:'Replay tutorials', act:'replayTour', icon:'play', extra:'data-tour="1"'}).replace('class="c-line c-go"', 'class="c-line c-go settings-tour"')
    + cGo({id:'onboarding', name:'Reset onboarding', act:'resetOnboarding', icon:'refresh'}).replace('class="c-line c-go"', 'class="c-line c-go settings-tour"')
    + cHead('Guides') + `<div class="c-block">${infoPanel()}</div>`
    + cHead('About')
    + cOpen({id:'sources', name:'Card databases and prices', icon:'book', cls:'settings-disclosure settings-source', body:`<ul class="sources"><li><b>Magic:</b> Scryfall card data, images and reference prices; MTGJSON precon lists.</li><li><b>Pokémon:</b> TCGdex card data and images, with supplied TCGplayer and Cardmarket prices.</li><li><b>Yu-Gi-Oh!:</b> YGOPRODeck card data, alternate art, printings and reference prices.</li>${mtgWikiCredit()}<li><b>Imports:</b> Supported text and CSV exports from deck and collection tools.</li></ul><p class="foot">Prices are estimates; check edition, condition and shipping with the seller.</p>`})
    + cOpen({id:'about', name:'About CardStashy', icon:'info', cls:'settings-disclosure settings-source', body:`<p class="foot">CardStashy is an independent fan app, not affiliated with or endorsed by the publishers. Magic: The Gathering is a trademark of Wizards of the Coast; Yu-Gi-Oh! of Konami; Pokémon of Nintendo, Creatures and GAME FREAK. Cards and art belong to their owners.</p><span class="settings-version">Version ${APP_VERSION}</span>`})
    + `<p class="foot settings-legal c-block">CardStashy is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. &copy;Wizards of the Coast LLC.</p>`, {panel:false});
  return `<div class="settings-page c-settings">${popup?'':'<header class="settings-header c-title"><h1>Settings</h1></header>'}
  <div class="settings-save-overview c-save"><span class="settings-save-symbol" aria-hidden="true">${ICON.sync}</span><div><b data-settings-save-status class="save-status ${esc(saveCopy.cls)}" role="status">${esc(saveCopy.label)}</b><small data-settings-save-detail>${esc(saveCopy.detail)}</small></div>${tab==='account'?'':`<button class="link small" data-act="settingsTab" data-id="account">${account.user?'Account':'Sign in'}</button>`}</div>
  ${settingsTabs(tab)}
  ${sound}${display}${accountPane}${data}${help}</div>`;
}

/* ---------- Deck idea sheet ---------- */
export function ideaSheet(idea, deck, open, sel) {
  const d = { ...deck, id: "idea-preview" },
    rows = rowsFor(d),
    t = comparisonTotals(rows),
    p = mtgPower(d),
    sizeComplete = t.copies === 100,
    complete = sizeComplete && !p.readiness?.provisional,
    landCount = d.cards.reduce((n, r) => n + (isLand(meta(r.name)) ? r.qty : 0), 0),
    saveLabel = complete ? "Save 100-card list" : `Save ${t.copies}-card draft`,
    v = deckValue(d.cards, S.catalog, S.state.priceChoices),
    byCat = new Map(CATS.map((c) => [c, rows.filter((r) => r.category === c)]));
  return `<div class="sheet-head"><h2>${esc(idea.commander.name)}</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
  <div class="idea-hero">${img(art(idea.commander), idea.commander.name)}<span class="chip dark">${esc(idea.plan)}</span></div>
  <div class="impact"><div class="imp"><small>Cards</small><b>${t.copies}/100</b></div><div class="imp"><small>You own</small><b>${t.covered}</b></div><div class="imp"><small>${t.unpriced ? "Known purchase subtotal" : "Listed cards to buy"}</small><b>${usd(t.pricedGap, 0)}${t.unpriced ? "+" : ""}</b></div><div class="imp"><small>${shownPower(p) == null ? "Power unavailable" : "Power"}</small><b>${shownPower(p) ?? "—"}</b></div></div>
  ${t.unpriced ? `<p class="small warn-text">${t.unpriced} missing card ${t.unpriced === 1 ? "copy has" : "copies have"} no purchase price. Total purchase cost is unverified, not free.</p>` : ""}
  <p class="eyebrow">Build it with</p>
  <button class="btn block" data-act="ideaSaveAll" ${open.busy || open.error ? "disabled" : ""}>${saveLabel}</button>
  ${!complete ? `<div class="note warn">${!sizeComplete ? t.copies < 100 ? `${((n) => `${n} slot${n === 1 ? " remains" : "s remain"}`)(100-t.copies)}` : `${((n) => `${n} card${n === 1 ? "" : "s"}`)(t.copies-100)} over the limit` : "Deck legality or card-data checks need review"}. This is ${sizeComplete ? "an unchecked" : "an incomplete"} draft, not a finished deck. Power is unavailable until the list is complete and checked. ${landCount === 1 ? "1 land is" : `${landCount} lands are`} currently listed.</div>` : ""}
  ${(open.diagnostics?.warnings || []).map(w => `<p class="small warn-text">${esc(w)}</p>`).join("")}
  <div class="chips">${[Infinity, 0, 25, 50, 100].map((n) => `<button class="chip pick ${open.budget === n ? "on" : ""}" data-act="ideaBudget" data-v="${n}" ${open.busy ? "disabled" : ""}>${n === Infinity ? "No purchase cap" : n ? "+ $" + n + " of new cards" : "Only my cards"}</button>`).join("")}</div>
  <div class="custom-budget-row"><label>Custom purchase budget ($)<input id="ideaCustomBudget" type="number" min="0" max="100000" step="0.01" value="${open.budget === Infinity ? "" : open.budget}" placeholder="Blank = no cap" ${open.busy?"disabled":""}></label><button class="btn ghost" data-act="ideaCustomBudget" ${open.busy?"disabled":""}>Build with this budget</button></div>
  <p class="foot">Prices cover only the cards currently listed, not empty slots. A complete Commander deck needs 100 cards including its lands and commander. Shipping and tax are separate.</p>
  ${open.busy ? buildOverlay(open.msg, { title: "Building this deck", note: "Finding legal cards and priced or owned lands within your budget, then checking whether all 100 slots can be filled. This can take up to a minute.", id: "ideaMsg" }) : `<p class="muted small" id="ideaMsg" role="status">${esc(open.msg || (open.budget ? "" : "Owned-only starters can be incomplete. Choose a purchase budget or No purchase cap to attempt completion; missing data still needs to be resolved."))}</p>`}
  <div class="row between sel-bar"><span class="small" id="ideaSelCount">${sel.size ? sel.size + " selected" : "Tick cards to act on them"}</span><span class="row"><button class="link small" data-act="ideaSelect" data-mode="missing">Missing</button><button class="link small" data-act="ideaSelect" data-mode="all">All</button><button class="link small" data-act="ideaSelect" data-mode="none">None</button></span></div>
  ${deckViewer("mtg",[...byCat]
    .filter(([, l]) => l.length)
    .map(
      ([cat, list]) => `<details class="group" open><summary><span>${esc(cat)} <em>${sumQty(list)}</em></span><span class="muted small">${usd(list.reduce((a, r) => a + (r.price ?? 0) * r.qty, 0))}</span></summary><div class="list compact deck-compact-list" data-deck-list>${list
        .sort((a, b) => (meta(a.name)?.cmc ?? 99) - (meta(b.name)?.cmc ?? 99) || a.name.localeCompare(b.name))
        .map((r) => `<div class="pick-row deck-compact-row ${r.missing ? "short" : ""}" ${deckCardAttrs(r.name,r.qty,"main",meta(r.name))}><input type="checkbox" data-change="ideaPick" data-name="${esc(r.name)}" ${sel.has(r.name) ? "checked" : ""} aria-label="Select ${esc(r.name)}"><button class="pick-main" data-act="card" data-name="${esc(r.name)}">${img(cardImage(meta(r.name)), r.name, "deck-compact-art")}<span class="deck-compact-copy"><b>${r.qty > 1 ? r.qty + "× " : ""}${esc(r.name)}</b>${referencePrintingPills(meta(r.name))}<small class="${r.missing ? "warn-text" : "ok-text"}">${r.missing ? "Need " + r.missing : "Owned"}</small></span></button><span class="pick-side">${manaCost(meta(r.name))}<b>${usd(r.price)}</b></span></div>`)
        .join("")}</div></details>`,
    )
    .join(""))}
  ${S.state.decks.length ? `<div class="inline-pick"><select id="ideaDeckPick" aria-label="Deck">${options(S.state.decks.map((x) => [x.id, x.name]), S.state.activeDeck)}</select><button class="btn ghost" data-act="ideaToDeck">Add ticked to deck</button></div>` : ""}
  <p class="foot">Nothing changes until you tap a button. Buy sends only the cards you don't own to TCGplayer.</p>
  <div class="idea-actions">
    <button class="btn small" data-act="ideaSaveAll" ${open.busy || open.error ? "disabled" : ""}>${complete ? "Save as deck" : "Save draft"}</button>
    <span class="row"><button class="btn ghost small" data-act="ideaBuy" title="Copy buy list">🛒 Buy</button><button class="btn ghost small" data-act="ideaWish" title="Add ticked to wishlist">♡</button><button class="btn ghost small" data-act="ideaOwn" title="I own the ticked cards">＋ Own</button></span>
  </div>`;
}

export const wikiPage=state=>mtgWikiPageMarkup(state);
