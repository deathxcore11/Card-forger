import './app-motion.js';
import {cardDiscoverySpec} from './card-discovery.js';
import {checkRelease,acknowledgeRelease,onReleaseChange,releaseDot,releaseState} from './release-status.js';
import {appUpdateBanner,paintAppUpdate,onAppUpdate,startAppUpdate,installAppUpdate,cancelAppUpdate,dismissAppBanner,justUpdated,markAppInstalled,detectInstalledApp} from './app-update.js';
import {createDeckPipeline} from './deck-pipeline.js';
import {createDeckExperience,deckWorkspaceSignature} from './deck-experience.js';
import {createMtgWikiPageController} from './mtg-wiki-ui.js';
import {createWikiDeckHandoff} from './wiki-deck-handoff.js';
import {createWikiCardHandoff,parseWikiCardLink} from './wiki-card-handoff.js';
import { configureAiAuth, invalidateAiAuth } from './ai-auth.js';
import {openPackPreview,ptcgSetRarities,trimPackArt} from './pack-preview.js';
import {loadMtgBooster,mtgBoosterCards} from './mtg-boosters.js';
// Booster pack photos trim to the pack itself wherever they appear.
// A pack photo is trimmed of its studio background when it loads, and marked data-shown once the picture in place is final
// (not about to be swapped for its trimmed copy): the styles keep it out of sight until then.
document.addEventListener('load',e=>{const t=e.target;if(!t?.matches?.('img[data-pack-art]'))return;if(!t.closest?.('.pack-generic,.pack-custom'))trimPackArt(t);if(!t.dataset.trimming)t.dataset.shown='1';},true);
import {dailyDetails,todaySetMarkup,todayPackMarkup} from './home-today.js';
import {syncDesktopPlayEntries,playDeviceGate,watchPlayDeviceEligibility} from './desktop-play.js';
import {createPlaySetup} from './play-setup.js';
import {FORGE_PLAY_TEST_ENABLED} from './play-forge-feature.js';
import {forgeDeckSupport,forgeCpuDeckComplete} from './play-forge-setup-review.js';
import {parsePlayDeckImport} from './play-deck-import.js';
import {playMenuMarkup} from './play-menu.js';
import {setPlaymatChoice,mountPlaymatScene,nextPlaymat,unmountPlaymatScene} from './play-playmats.js';
import {lockPlayLandscape,releasePlayOrientation} from './play-orientation.js';
import {createPracticeOpponentBuilder,createRandomDeckProducer,RANDOM_DECK_FORMATS} from './play-opponent-build.js';
import {createRandomDeckQueue} from './play-random-queue.js';
import {forgeOptions,newForgeSeed,commanderHooks,forgeFit} from './deck-forge.js';
import {createPlayerMat} from './play-player-mat.js';
import {createPlayUpdateGate} from './play-update-gate.js';
import {constructedPrecon,constructedPreconCandidates,CONSTRUCTED_PRECON_TYPES} from './play-precon-formats.js';
import {createPracticeCardPreparation} from './play-card-preparation.js';
import {createForgeArtworkPreparation} from './play-forge-artwork.js';
import {createPracticeCatalogReview} from './play-catalog-review.js';
import {mountPracticePregame,resolvePracticePregame} from './play-pregame.js';
import {packEligible} from './set-experience.js';
import {setMotionTilt} from './mobile-tilt.js';
import {cachedImages,localStorageFootprint} from './settings-storage.js';
import {batchStorageSummary} from './scan-batch.js';
import {initGrid,applyGridSize,applyGridPinch} from './grid-settings.js';
import {createMagicMatchups,matchupFingerprint} from './magic-matchups-controller.js';
import {matchupState,resetMatchups,renderMagicMatchupSheet} from './magic-matchups-ui.js';
import {buildMatchupRequest,matchupImportNotice} from './ai-matchup-core.js';
import {initAura} from './aura.js';
import {initTheme,applyTheme,normalizeSettingsTab,activateSettingsTab} from './settings-theme.js';
import {initConsoleSettings,primeConsoleSettings} from './console-settings.js';
import {showDailyLogin} from './daily-login.js';
import {recoveryKey,syncBaselineKey,createRecoverySnapshot,appendRecoverySnapshot,readRecoverySnapshots,createSyncBaseline,recoverySummary} from './recovery-store.js';
import {mergeLegacyGameHistories,mergeValueHistory} from './value-history.js';
import {sharedBinderRows,sharedBinderValue} from './community-profile.js';
import {setFinishEffects} from './finish-preview.js';
import {createScryfallClient} from './scryfall-client.js';
import {selectPreviewFinish} from './finish-preview.js';
import {deckBoxMarkup,deckBoxFields,readDeckBox,createDeckBoxTransitions} from './deck-box.js';
import {setAccountScope} from './account-scope.js';
import {createAccountWorkspaces} from './account-workspaces.js';
import {mountFeedback,messageAtTop} from './feedback-layer.js';
import {readRowHeights,keepRowHeights} from './row-heights.js';
import {playSourceEntries,createPlayDeckSaver} from './play-deck-sources.js';
import {chooseQuickOpponent} from './play-quick-match.js';
import {quickStreak} from './play-match-record.js';
import {loadEngineCardNames,engineUnknownCards} from './play-engine-names.js';
import {readCpuOptions} from './play-cpu-options.js';
import {capturePracticeDeckContext} from './play-deck-context.js';
import {createCommunity,incomingRequestCount,sharedDeckCopy} from './community-profile.js';
import {addScannedEntry} from './collection-stack.js';
import {profileAvatar,profileArt,createProfileArtPicker} from './profile-art.js';
import {openTabletop} from './tabletop.js';
import {validCode as validTableCode} from './table-share.js';
import {openPlayByHand} from './play-by-hand.js';
import {openWarChest,chestResume,rollDice} from './war-chest.js';
import {createTableArtResolver} from './tabletop-themes.js';
import {INFO_TOPICS,findInfo} from './app-info.js';
import {attachHomeSearch,homeIntent,rankHomeCards,homeQueries,placeGlobalSearch,searchEmblem} from './home-search.js';
import {catalogState,catalogCandidate} from './scan-catalog.js';
import {createSettingsDialog} from './settings-dialog.js';
import { normalizeHomeDeckActivity, recordHomeDeckWork } from "./home-deck-activity.js";
import { syncGameTabs, attachGameTabs, attachHomeCommunity, refreshHomeCommunity, isHomeRevealCurrent, homeDeckReveal, refreshHomeValue, homeValueCoverage, homeMetaSnapshot } from "./home-ui.js";
import {attachRuleLearning} from './rule-learning.js';
import {configureConditionAuth,clearConditionAttempts,forgetConditionAttempt,loadConditionQuotes,applyConditionQuotes,conditionRequest,conditionQuoteEntry,CONDITION_IDENTITY} from './condition-feed.js';
import {createConditionRefreshScheduler,conditionCursorKey,selectConditionLots,changedConditionLots,conditionLotIdentity} from './condition-refresh-scheduler.js';
import {brandMark} from './brand.js';
import {syncDataLoading} from './data-loading.js';
import {ownedCardLots,quickQuantity,adjustOwnedLot} from './quick-quantity.js';
import {conditionName,conditionValue,conditionPriceHtml,conditionManualPlaceholder,attachConditionInfo} from './condition-value.js';
import { showAiReview, clearAiReviews, redealCoachHand } from './ai-review.js';
import {createAskNavigation,captureSheetForm,restoreSheetForm} from './ask-navigation.js';
import { openAsk, closeAsk, clearAskConversations } from './ai-ask.js';
import { isDeckBuildRequest } from './ai-deck-goal.js';
import { openJudge, closeJudge } from './judge-ui.js';
import { judgeAnswer } from './judge-search.js';
import { loadRulePack } from './rule-corpus.js';
import { PTCG_GLOSSARY, YGO_GLOSSARY } from './game-glossary-data.js';
import { makeAskTools } from './ai-tools.js';
import { ask, askText } from "./dialog.js";
import { attachHomeSwipe } from "./home-swipe.js";
import { routeSegments, normalizeRoute, gameSwitchRoute, historyEntry, createNavigationQueue } from "./game-navigation.js";
import { useMyPrices, myPriceKey, ensureTcgPrices } from "./mtg-tcgprice.js";
import { buyOnTcgplayer, massLines, copyPlain } from "./buy.js";
import {applySwapsToCards} from './insights.js';
import {ruleCardContext,showRuleHint,dismissRuleHint,attachRuleHover} from './rule-dex.js';
import {bestBudgetDecks,purchaseCost,comparePower,refineCandidates,towardDeck,spendUp,cardQuality} from './deck-optimizer.js';
import { playRate } from './importance.js';
import { budgetNotes, variantsFrom, difficultyOf } from './deck-optimizer.js';
import {attachCardGestures, CompareSelection, cardActionButtons, contextAction, contextHeader, deckContextShortcuts, HOLD_MS, moved as movedFrom} from './card-actions.js';
import {tcgCompareSheet} from './tcgcompare.js';
import {artworkHTML,artworkSources} from './artwork.js';
import {bannerPin} from './collection-banner.js';
import {attachAutomaticBrowse} from './auto-browse.js';
import { createPrintingPicker } from "./printing-picker.js";
import {magicOwnedDetail,magicOwnedCard,magicOwnedCurrent,magicOwnedContext,magicOwnedNotice,magicOwnedPicture} from './magic-owned-detail.js';
import { createScannerPrintingPicker } from "./scanner-printing.js";
import { createScannerLookup } from "./scanner-lookup.js";
import {SheetHistory,BROWSE_TYPES,sheetKey} from "./sheet-history.js";
import {handleArtworkError} from "./artwork.js";
import {selectedFinish,detailIdentity,captureDetailState,restoreDetailState,rememberDetailViewport,restoreDetailViewport,detailTabKey,createDetailJump,conditionBuyLink} from "./pricing-presentation.js";
import {syncDeckViewers,deckViewer} from './deck-viewer.js';
import {modeFor,registerWorkbench,quoteModel,recordQuote} from "./workbench-ui.js";
import { locationPicker, rememberLocation, chooseLocation } from "./collection-locations.js";
import { captureAuthFields, restoreAuthFields, authFeedback, togglePassword, syncPasswordRules } from "./auth-form.js";
import { formatUpgrades, applyFormatSwap } from "./format-upgrades.js";
import { cutToTarget } from "./deck-safety.js";
import { binderPage, binderMatches, BINDER_COLORS, attachBinderDrag, animateTurn, binderFavorites, binderCoverState, coverImages, starMessage, MAX_FAVORITES } from "./binders.js";
// CardStashy controller: persistence, routing, sheets and every user action.
// Screens live in views.js; deck/collection math in core.js, planner.js,
// strategy.js, deck-flow.js and insights.js.
import { metaState, loadMeta as loadMetaData, MTG_META_FORMATS, DEFAULT_MTG_META_FORMAT, allCachedMeta } from "./meta.js";
import {searchApp,parseQuery} from './universal-search.js';
import {planQuery,fixChoices,gameOfLabel} from './answer-search.js';
import {answerFor,answerMarkup,buildRequest,answerAbout} from './answer-run.js';
import {searchAnswer} from './answer-state.js';
import {readGameWikiArticle} from './mtg-wiki-client.js';
import {searchGameConcepts} from './game-wiki-knowledge.js';
import {communityState,communitySlideUrl} from './community-feed.js';
import { mtgPower, mtgMetaKey, asShown, shownPower } from "./power.js";
import { playedAlongside } from "./guide.js";
import { mtgPairQueries, rankPairs, edhPop } from "./pairing.js";
import { nextFact } from "./facts.js";
import { S, STORAGE, CATALOG_RECORD, RECOVERY, blank, uid, meta, inv, deckById, currentDeck, priceOf, cacheCard, slim } from "./store.js";
import { $, $$, esc, safeHref, usd, img, art, cardImage, options, segmented, customBudget, registerSetIcons, captureDisclosures, restoreDisclosures, storageSize, pendingScans } from "./ui.js";
import * as V from "./views.js";
import { refreshCheapest, cheapestKnown, findCheapestPrinting } from "./mtg-cheap.js";
import { readRecord, writeRecord, writeRecords, persistenceStatus, requestPersistence } from "./storage.js";
import {
  cardKey as key, sumQty, typeText, rulesText, isLand, commanderEligible, mergeDeckCard,
  cardPrice, namePrice, drawHand, exportDeck, exportDeckText, aggregateCards, physicalRequirements, inventory,
} from "./core.js";
import {
  parseImport, previewImport, applyImport, printingState, importErrorsCSV, exportCollectionCSV,
  validateWorkspace, backupEnvelope, deckRowsFromImport,
} from "./confidence.js";
import { parseDeckImport, acquireMissing } from "./deck-flow.js";
import { profileOf, simulateMatchup, podProfile, calibratePods } from "./matchup.js";
import { mtgConstructedPower } from "./deckpower.js";
import { fieldStore, celebrate, calibrateField } from "./matchups-ui.js";
import { completionPlan, commanderTheme } from "./planner.js";
import { identityFits } from "./core.js";
import { sourceCredit, mtgjsonDeck, collectionIdeas, upgradeSuggestions, applyUpgradeSwaps } from "./strategy.js";
import { searchQuery, rankByName, magicFilterError, hasMagicSearchQuery, magicSearchSpec, scryfallSearchPath, mergeMagicCards, loadMagicPrintingPage, captureSearchFocus, restoreSearchFocus } from "./catalog-tools.js";
import { promptInstall, dismissInstall, onInstallable, installGuide, installHelpMarkup } from "./install.js";
import { attachGlassSelects } from "./glass-select.js";
import { attachSuggest } from "./suggest.js";
import { shouldTour, openTour, resetOnboarding, markGuide, guidePrompt } from "./tour.js";
import { tourScenes } from "./tour-scenes.js";
import { haptic, hapticFor, flyToCollection, captureCollectionFlight, countUp, ripple, setHaptics, attachGestures, attachTilt } from "./feel.js";
import { setAudioSettings, viewMusic, setMusic, appSound } from "./audio.js";
import { alertSheet, setAlert, onAlert, alertText, priceSeries } from "./pricehist.js";
import { onSharedPrices, watchCards } from "./sharedprices.js";
import { mtgCollector, nameCandidates, textPhrases } from "./scan.js";
import { registerScanner, scanView } from "./scancam.js";
import { newGame, proxyList, proxySheetHTML, podSpeed } from "./extras.js";
import { sharePayload, encodeShare, decodeShare } from "./share.js";
import { FORMATS, formatOf, hasCommander, canLead, verifyLeader, sizeLabel } from "./formats.js";
import { buildTiers, buildDeck, formatsFor, themeQueries, BUDGET_TIERS, upgradePool, copyLimit, fitFor } from "./builder.js";
import * as T from "./tcg.js";
import { rulesPage, learnSheet } from "./rules.js";
import { GAMES, GAME_ICON, GAME_COLOR } from "./games.js";
import { ICON, actionIcon, decorateGlyphs } from "./icons.js";
import { startTabGlide } from "./tab-glide.js";
import { startSearchHints } from "./search-hints.js";
import { openZoom, zoomCardOptions } from "./zoom.js";
import {createPlayEcon,purse} from "./play-econ-client.js";
import {createAchievementToasts,doneSteps,newlyEarned} from "./play-achievement-toasts.js";
import {createPresence,presenceShared,rememberPresence} from "./play-presence.js";
import {matchCounters,questRows,playDay,achievementRows,achievementTitles} from "./play-achievements.js";
import {saveTitle,wornTitle} from "./play-titles.js";
import {econScreenMarkup,landView,shelfMarkup,ECON_VIEWS,purseMarkup,cardImageByName,head as econHead,craftPlan,packGoals,setPlayStyles,setPlayDeckCovers,playSetRows} from "./play-econ-ui.js";
setPlayDeckCovers(()=>S.state?.settings?.playDeckCovers);
import {rewardFlight} from "./reward-flight.js";
import {createNameFacts,createCraftRarity,clusterArchetypes,finderArchetypes,rankFinderLists,finderRow,trunkDeck,finderMarkup,finderDeckMarkup,FINDER_FORMATS,FINDER_SORTS,FINDER_FILTERS} from "./play-deck-finder.js";
import {createCardFacts,slimCard} from "./play-econ-cards.js";
import {emptyBench,benchToggle,benchQuery,benchColorQuery,BENCH_SORT_KEYS} from "./bench-filter.js";
import {deckEmblem} from "./play-deck-emblem.js";
import {landStyleList,deckLandStyle,isLandType,LAND_TYPES,addLandRow,stepLandRow,restyleLandRow,mainLandFirst,joinLandRows} from "./land-styles.js";
import {attachDeckArtDrag,edgeScroller,ghostFor,heroAt,heroCue,LIFT_MS,placeGhost,releaseGhost} from "./deck-art-drag.js";
import {stepDeckCard,ownedByName,deckShortfall,legalFormats,mtgjsonDeckRows,preconFace,PLAY_FORMATS,deckRules,copyCap,isBasicLand} from "./play-econ-rules.js";
import {STORY_ACTS} from "./story-acts.js";
import {createStoryProgress,loadAct,loadActPool,ownDeckFits,battleCleared,currentAct,currentBattle,actCleared} from "./story-client.js";
import {createLessonCoach,isLessonBattle,lessonsOff,lessonSetup,STACK_HOST_LIVE,STACK_LOCAL_LIVE} from "./story-lessons.js";
import {storyHomeMarkup,storyActMarkup,storyBattleMarkup,playScene,createStoryBubbles,starsRow,rewardText} from "./story-ui.js";
import {storyDeedsEarned} from "./story-deeds.js";
import { initCloud, pauseLocalConflict, communityRequest, presenceRequest, tableInviteRequest, cloudAccessToken, cloudInfo, realtimeClient, isEmptyWorkspace, statusLabel, scheduleSync, signInGoogle, signInEmail, signInPassword, createAccount, requestPasswordReset, finishPasswordReset, signOut, detachDeviceSync, saveProfile, resolvePending, syncNow, resendConfirmation, deleteAccount } from "./cloud.js";
import { afterHandRender, jump as questJump } from "./play-hand.js";
import { withSnapshot, collectionValue, recordValuePoint, cardSig, engineProfile, swapImpact, lotPrice } from "./insights.js";

/* =========================================================
   Persistence
   ========================================================= */

const stripCache = (s) => {
  const { cache, ...keep } = s;
  void cache;
  return keep;
};
const normalize = (s) => normalizeHomeDeckActivity(stripCache({ ...blank(), ...validateWorkspace(s) }));

function setSaveStatus(text, cls = "") {
  // Lookup and network-presence messages are not evidence of a saved change.
  if(!/^(?:Saving…|Not saved|Saved on this device(?: · .*)?|Synced to your account|Syncing…|Sync needs your decision)$/.test(text))return;
  S.ui.saveFeedback={text,cls,owner:cloudInfo().user?.id||null,state:S.state};
  for (const el of document.querySelectorAll("#saveStatus,[data-settings-save-status]")) {
    el.textContent = text;
    el.className = "save-status " + cls;
  }
  for(const el of document.querySelectorAll("[data-settings-save-detail]"))el.textContent=V.settingsSaveCopy(cloudInfo(),S.state,S.ui.saveFeedback).detail;
  // Account saving is shown inside Settings; browsing stays quiet.
}
// Glass look: frosted surfaces over a blurred copy of the game's daily-card art.
// The art is remembered per game so every screen shares the same backdrop.
initTheme();
initAura();
initGrid({onPinchStart:()=>endHold(),announce:message=>toast(message)});
const AMBIENT_KEY = "cardstashy-ambient-v1",
  GLASS_KEY = "cardstashy-glass";
const glassOn = () => {
  try {
    return localStorage.getItem(GLASS_KEY) !== "off";
  } catch {
    return true;
  }
};
function updateAmbient() {
  const g = document.body.dataset.game || "mtg",
    art = $("#ambient .amb-art");
  if (!art) return;
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(AMBIENT_KEY) || "{}") || {};
  } catch {}
  const hero = $("#homeHero .hh-art");
  // Pokémon's artwork surface is a crop wrapper, with the real image inside.
  const image = hero?.querySelector?.("img") || hero;
  const src = hero && !hero.hidden && image && !image.hidden ? image.currentSrc || image.getAttribute?.("src") : "";
  if (src && saved[g] !== src) {
    saved[g] = src;
    try {
      localStorage.setItem(AMBIENT_KEY, JSON.stringify(saved));
    } catch {}
  }
  const url = saved[g] || "";
  art.dataset.game = g;
  document.body.style.setProperty("--ambient-art-image", url ? `url("${url.replace(/"/g, "%22")}")` : "none");
  if (art.dataset.src !== url) {
    art.dataset.src = url;
    art.style.backgroundImage = "var(--ambient-art-image, none)";
  }
  document.body.classList.toggle("glass", glassOn());
}
// Emoji / stock symbols in any template become drawn icons (icons.js), right after each change.
let glyphQueued = false;
const glyphObserver = typeof MutationObserver !== "undefined" ? new MutationObserver(() => {
  if (glyphQueued) return;
  glyphQueued = true;
  requestAnimationFrame(() => {
    glyphQueued = false;
    const g = document.body.dataset.game || "mtg";
    decorateGlyphs($("#app"), g);
    decorateGlyphs($("#sheetBody"), g);
  });
}) : null;
// Shell icons are drawn once from icons.js so the nav, settings and brand share one style.
function decorateShell() {
  for (const b of $$(".bottom-nav [data-nav]")) {
    const span = b.querySelector("span");
    if(span&&b.dataset.nav==="search")span.innerHTML=searchEmblem();
    else if (span && ICON[b.dataset.nav]) span.innerHTML = ICON[b.dataset.nav];
  }
  const gear = $('.topbar [data-act="menu"]');
  if (gear) {gear.classList.add("profile-menu");gear.innerHTML = accountLocked ? profileAvatar(null,{}) : profileAvatar(cloudInfo().art?.avatar||S.state.settings.cardAvatar,cloudInfo().profile||{});gear.title="Profile & settings";}
  const mark = $(".brand .mark");
  if (mark) mark.innerHTML = brandMark("brand-idle");
  glyphObserver?.observe(document.body, { childList: true, subtree: true });
}

// Play mode chrome (Randall, 1 Nov): inside Play the top pill becomes Play's own. The other games'
// chips step aside, the purse sits in the pill, Collection, Decks and Sets open the Play versions,
// and the Play button reads "Collection" and leads back to the real app. The two collections never mix.
function playModeOn(){return T.game()==='mtg'&&(S.ui.view==='play'||S.ui.lens==='play');}
function syncPlayChrome(){
  const on=playModeOn(),bar=$('.topbar');
  document.body.dataset.mode=on?'play':'';
  let slot=$('#playPurse');
  if(on&&bar&&!slot){slot=document.createElement('div');slot.id='playPurse';slot.className='play-purse-slot';bar.querySelector('.top-nav')?.before(slot);}
  if(slot)slot.innerHTML=on?purseMarkup(playEcon.snapshot()):'';
  const label=on?'Collection':'Play';
  const hp=$('#headerPlay');if(hp&&hp.textContent!==label)hp.textContent=label;
  const bp=$('#bottomPlay');if(bp){const t=[...bp.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(t)t.textContent=label;}
  // The Play collection is the Trunk, so it never reads like the real Collection button beside it.
  for(const b of $$('.top-nav [data-nav="collection"],.bottom-nav [data-nav="collection"]')){const t=[...b.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(t){b.dataset.label||=t.textContent;t.textContent=on?'Trunk':b.dataset.label;}}
  syncPlayNav(on);
  if(on){const v=S.ui.view==='play'?playView:'collection';for(const b of $$('.top-nav [data-nav],.bottom-nav [data-nav]'))b.classList.toggle('on',b.dataset.nav==='collection'?['collection','set'].includes(v)||S.ui.lens==='play':b.dataset.nav==='decks'?['decks','deck'].includes(v):false);}
}
// Play's own bottom bar (Randall, 1 Nov): Collection (back to the real app), Trunk, Decks, Shop, Achievements.
// It stands in for the main bar only while Play is open, so the main app's bar never changes.
const PLAY_NAV_ICON={switch:'sync',collection:'collection',decks:'decks',shop:'bag',deeds:'trophy'};
const PLAY_NAV_ON={collection:['collection','set','packs'],decks:['decks','deck','finder'],shop:['shop'],deeds:['deeds']};
function syncPlayNav(on){
  const nav=$('.play-nav');if(!nav)return;
  if(nav.hidden===on)nav.hidden=!on;
  if(!on)return;
  if(!nav.dataset.drawn){for(const b of nav.querySelectorAll('[data-play-nav]')){const span=b.querySelector('span');if(span)span.innerHTML=ICON[PLAY_NAV_ICON[b.dataset.playNav]]||'';}nav.dataset.drawn='1';}
  const v=S.ui.view==='play'?playView:S.ui.lens==='play'?'set':'';
  for(const b of nav.querySelectorAll('[data-play-nav]')){const hit=(PLAY_NAV_ON[b.dataset.playNav]||[]).includes(v);b.classList.toggle('on',hit);if(hit)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
}
document.addEventListener('click',e=>{
  const b=e.target.closest?.('.play-nav [data-play-nav]');if(!b)return;
  e.preventDefault();
  const to=b.dataset.playNav;
  if(to==='switch'){go('#collection');return;}
  playView=to;playInspectOpen=false;if(to==='collection')econUi.tab='cards';if(to==='decks')setTimeout(loadPreconIndex,0);
  if(S.ui.view==='play'){refreshPlayMenu();scrollTo({top:0});}else go('#play');
});
// In Play mode the shared nav buttons open Play screens; the Play button leaves Play.
document.addEventListener('click',e=>{
  if(!playModeOn())return;
  const b=e.target.closest?.('.top-nav [data-nav],.bottom-nav [data-nav],.header-sets,.brand-home');if(!b)return;
  const nav=b.classList.contains('header-sets')?'sets':b.dataset.nav,to={collection:'collection',decks:'decks',sets:'collection',home:'home'}[nav];
  if(nav==='play'){e.preventDefault();e.stopImmediatePropagation();go('#collection');return;}
  if(!to)return;
  e.preventDefault();e.stopImmediatePropagation();
  playView=to;playInspectOpen=false;if(to==='decks')setTimeout(loadPreconIndex,0);if(nav==='sets')econUi.tab='sets';else if(nav==='collection')econUi.tab='cards';
  if(S.ui.view==='play'){refreshPlayMenu();scrollTo({top:0});}else go('#play');
},true);

const accountUiDefaults = structuredClone(S.ui);

// Saved locally; when signed in, the account copy follows a few seconds later.
function refreshHomeValueGlance() {
  if (S.ui.view !== 'home') return;
  useMyPrices(S.state.myPrices);
  const game = T.game(), state = game === 'mtg' ? S.state : T.gs(game);
  const value = game === 'mtg' ? collectionValue(state.collection, S.catalog, state.printings, state.decks) : T.collectionValue(game);
  refreshHomeValue(game, $('#content'), { ...value, decks: state.decks.length, history: game === 'mtg' ? state.valueHistory : T.readTcgValueHistory(game) });
}
function afterLocalSave() {
  refreshHomeValueGlance();
  if (cloudInfo().user) {
    const phase=cloudInfo().status?.state;
    if(["offline","error","decide"].includes(phase))setSaveStatus(...statusLabel());
    else setSaveStatus("Saved on this device · waiting to sync");
    scheduleSync();
  } else setSaveStatus("Saved on this device", "ok");
}

let catalogTimer;
function saveCatalogSoon() {
  if (!S.catalogDirty) return;
  clearTimeout(catalogTimer);
  catalogTimer = setTimeout(() => {
    S.catalogDirty = false;
    writeRecord(CATALOG_RECORD, S.catalog).catch(() => (S.catalogDirty = true));
  }, 1200);
}

function save({queued=false}={}) {
 const scope=mutationScope();
 const transaction=async()=>{
  if(!mutationCurrent(scope))return false;
  if(accountLocked && navigationReady)return Promise.resolve(false);
  S.state.lastSavedAt = new Date().toISOString();
  setSaveStatus("Saving…");
  saveCatalogSoon();
  return writeRecord(STORAGE, stripCache(S.state),accountStorageOptions())
    .then(() => (afterLocalSave(), true))
    .catch(() => {
      setSaveStatus("Not saved", "bad");
      toast("Couldn’t save on this device. Export a backup from Settings.");
      return false;
    });
 };
 return queued?transaction():queueWorkspaceWrite(transaction);
}

// Transactional change: mutate a copy, validate, write, then swap in.
// The state before the last undoable change (deck edits, removals, deletions).
let lastUndo = null;
let commitQueue = Promise.resolve();
let conditionWorkspaceRevision = 0;
let workspaceTransition = null;
let accountLocked=cloudInfo().configured,accountGeneration=0;
let valueHistoryReady=false, valueObservationPending=false;
const accountWorkspaces=createAccountWorkspaces({read:readRecord,write:writeRecords,getState:()=>stripCache(S.state),blank,normalize,storage:STORAGE,recovery:RECOVERY});
const accountStorageOptions=()=>({guardRecord:accountWorkspaces.guard});
function queueWorkspaceWrite(transaction) {
  const result = commitQueue.then(transaction, transaction);
  commitQueue = result.catch(() => {});
  return result;
}
// A replacement joins the same queue as edits, so no older edit can revive a cleared
// workspace. Recovery captures the latest committed state, not the state before waiting.
function replaceWorkspace(next, { recovery = false, clearRecovery = false, stamp = false, notify = false, guard = null, kind = "replace" } = {}) {
  const generation=accountGeneration;
  return queueWorkspaceWrite(async () => {
    if(generation!==accountGeneration)return false;
    if (guard && !await guard()) return false;
    const value = typeof next === "function" ? next() : next;
    if (typeof next === "function" && value == null) return false;
    const valid = normalize(structuredClone(value));
    if (stamp) valid.lastSavedAt = new Date().toISOString();
    const records = [[STORAGE, valid]];
    if (clearRecovery) records.unshift([RECOVERY, blank()]);
    else if (typeof recovery === "function" ? recovery(S.state) : recovery) {
      const owner=cloudInfo().user?.id||null;
      const raw=await readRecord(recoveryKey(owner));
      if(generation!==accountGeneration)return false;
      if (guard && !await guard()) return false;
      records.unshift([recoveryKey(owner),appendRecoverySnapshot(raw,createRecoverySnapshot(stripCache(S.state),{owner,label:"Before workspace replacement",reason:kind}))],[RECOVERY,stripCache(S.state)]);
    }
    const transition = workspaceTransition?.begin(valid, {kind});
    try { await writeRecords(records,accountStorageOptions()); }
    catch (error) { workspaceTransition?.failed(transition); throw error; }
    S.state = valid;
    conditionWorkspaceRevision++;
    lastUndo = null;
    workspaceTransition?.finished(transition);
    if (notify) afterLocalSave();
    return true;
  });
}
async function commit(fn, { msg = "", recovery = false, rerender = true, enrich = true, undo = "", guard = null, navigationWrite = false, recordDeckWork = true, observeValue = true, valueGames = null, scope = {account:accountGeneration,workspace:null} } = {}) {
  const accountTicket=scope.account;
  const scopeCurrent=()=>!accountLocked&&accountTicket===accountGeneration&&(navigationWrite||scope.workspace===null||scope.workspace===conditionWorkspaceRevision);
  const flight=typeof captureCollectionFlight==='function'&&/^Added\b/.test(msg||undo)?captureCollectionFlight(lastActTarget):null;
  const transaction = async () => {
    if(accountLocked||accountTicket!==accountGeneration)throw Error('Your account or workspace changed. Please try again in the current account.');
    // Confirm against the latest committed state, without allowing another queued edit to pass.
    if (guard && !await guard(S.state)) return;
    if(!scopeCurrent())throw Error("Your account or workspace changed. Please try again.");
    const before = undo ? structuredClone(stripCache(S.state)) : null;
    const previous = S.state;
    const next = structuredClone(stripCache(S.state));
    const out = fn(next);
    const valid = normalize(next);
    if (valueHistoryReady && !navigationWrite && observeValue) trackValue(valid, previous, valueGames);
    if (recordDeckWork && !navigationWrite) recordHomeDeckWork(previous, valid);
    valid.lastSavedAt = new Date().toISOString();
    const records = [[STORAGE, valid]];
    if (recovery) records.unshift([RECOVERY, stripCache(S.state)]);
    const transition = !navigationWrite && valid.settings.game !== previous.settings.game ? workspaceTransition?.begin(valid) : null;
    try { await writeRecords(records,accountStorageOptions()); }
    catch (error) { workspaceTransition?.failed(transition); throw error; }
    S.state = valid;
    workspaceTransition?.finished(transition);
    if(!scopeCurrent())throw Error("Your account or workspace changed. Please try again.");
    const changedLots = changedConditionLots(previous, valid);
    if (changedLots.length) setTimeout(() => refreshChangedConditions(changedLots), 0);
    afterLocalSave();
    saveCatalogSoon();
    if (rerender) {
      render();
      refreshSheet();
    }
    // Feel it: a removal buzzes twice, anything else gets the success beat; an added card flies
    // into Collection from where you tapped.
    const said = msg || undo;
    if (said) {
      const removed = /^(−|-|Removed|Deleted|Cleared|Undid)/.test(said);
      haptic(removed ? "warn" : "success");
      // Something kept (a card added, a deck or binder saved) gets a soft chime with its haptic.
      if (!removed && /^(Added|Saved|Moved|Cards added|Deck (saved|imported|updated))\b/.test(said)) appSound("COL-005");
      if (/^Added\b/.test(said)) flyToCollection(flight||lastActTarget);
    }
    if (undo) {
      lastUndo = { state: before, label: undo };
      toast(msg || undo, { undo: true });
    } else if (msg) toast(msg);
    if (enrich) setTimeout(autoEnrich, 50);
    return out;
  };
  return queueWorkspaceWrite(transaction);
}
const mutationScope=()=>({account:accountGeneration,workspace:conditionWorkspaceRevision});
const mutationCurrent=scope=>!accountLocked&&scope.account===accountGeneration&&scope.workspace===conditionWorkspaceRevision;
function scopedEditDeck(write){const id=currentDeck()?.id;return(fn,opts={})=>write(s=>{const i=s.decks.findIndex(d=>d.id===id);if(i<0)throw Error("This deck is no longer available.");s.decks[i]=fn(s.decks[i])||s.decks[i];},opts);}
function scopedCommit(){const scope=mutationScope();return (fn,opts={})=>commit(fn,{...opts,scope});}
commit.scoped=scopedCommit;
const safely = (p) => Promise.resolve(p).catch((e) => toast(e.message || String(e)));

/* =========================================================
   Card data (Scryfall)
   ========================================================= */

const api = createScryfallClient();
let lastActTarget = null;

async function resolve(name, fuzzy = false, refresh = false) {
  if (!String(name || "").trim()) throw Error("No card name given.");
  const c = meta(name);
  if (c && !refresh) return c;
  const d = await api("/cards/named?" + new URLSearchParams({ [fuzzy ? "fuzzy" : "exact"]: name }));
  return cacheCard(d, [name]);
}

async function resolveNames(names, progress = () => {}, refresh = false, current = () => true) {
  const wanted = [...new Map(names.filter(Boolean).map((n) => [key(n), n])).values()].filter((n) => refresh || !meta(n)),
    failed = [],
    matched = new Map(),
    retried = new Set();
  for (let i = 0; i < wanted.length; i += 75) {
    if(!current())return {failed,matched,total:wanted.length,cancelled:true};
    const chunk = wanted.slice(i, i + 75);
    progress(`Loading card data ${Math.min(i + 75, wanted.length)}/${wanted.length}…`);
    try {
      const r = await api("/cards/collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifiers: chunk.map((name) => ({ name: name.split(" // ")[0] })) }),
      });
      if(!current())return {failed,matched,total:wanted.length,cancelled:true};
      for (const c of r.data || []) {
        const aliases = chunk.filter((n) => key(n) === key(c.name) || key(n.split(" // ")[0]) === key(c.name.split(" // ")[0]) || c.card_faces?.some((f) => key(f.name) === key(n)));
        cacheCard(c, aliases);
        for (const a of aliases) matched.set(key(a), c.name);
      }
      for (const n of chunk) if (!matched.has(key(n))) failed.push(n);
    } catch (e) {
      if(!current())return {failed,matched,total:wanted.length,cancelled:true};
      // A batch the database couldn't be reached for gets one more pass after a cooldown.
      if (e?.network && !retried.has(i)) { retried.add(i); progress("The card database is busy; trying again…"); await new Promise((r) => setTimeout(r, 4000)); i -= 75; continue; }
      failed.push(...chunk);
    }
  }
  if(!current())return {failed,matched,total:wanted.length,cancelled:true};
  saveCatalogSoon();
  return { failed, matched, total: wanted.length };
}


/* =========================================================
   Automatic card lookup: exact printings (set + number) and names,
   batched 75 at a time. Runs on open, after imports and after edits.
   ========================================================= */
let enriching = false,
  enrichAgain = false;
async function autoEnrich() {
 const commit=scopedCommit(),scope=mutationScope();
  if (enriching) return void (enrichAgain = true);
  if (!navigator.onLine) return;
  const st = S.state,
    lots = st.collection.filter((e) => !e.printingVerified && !e.lookupFailed && e.set && e.collectorNumber),
    names = [
      ...st.collection.filter((e) => !e.lookupFailed).map((e) => e.name),
      ...st.decks.flatMap((d) => d.cards.map((c) => c.name)),
      ...(st.references || []).flatMap((d) => d.cards.map((c) => c.name)),
      ...st.wishlist.map((w) => w.name),
    ].filter((n) => n && !meta(n));
  const leaders=[...st.decks,...(st.references||[])].filter(d=>formatOf(d).id==="paupercommander"&&d.commander&&typeof meta(d.commander)?.pdhCommander!=="boolean");
  if (!lots.length && !names.length && !leaders.length) return;
  enriching = true;
  const status = (m) => setSaveStatus(m);
  try {
    const found = new Map(); // lot id -> card
    const keyOf = (set, num) => String(set).toLowerCase() + "#" + String(num).toLowerCase();
    for (let i = 0; i < lots.length; i += 75) {
      const chunk = lots.slice(i, i + 75);
      status(`Looking up printings ${Math.min(i + 75, lots.length)}/${lots.length}…`);
      try {
        const r = await api("/cards/collection", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifiers: chunk.map((e) => ({ set: e.set.toLowerCase(), collector_number: String(e.collectorNumber) })) }),
        });
        const bySet = new Map((r.data || []).map((c) => [keyOf(c.set, c.collector_number), c]));
        for (const e of chunk) {
          const c = bySet.get(keyOf(e.set, e.collectorNumber));
          if (c) {
            found.set(e.id, c);
            if (!meta(c.name)) cacheCard(c, [e.name]);
            else S.catalog[key(e.name)] = S.catalog[key(e.name)] || meta(c.name);
          }
        }
      } catch {}
    }
    const r = names.length ? await resolveNames(names, status) : { matched: new Map(), failed: [] };
    for(const d of leaders){const c=meta(d.commander);if(c)try{await verifyLeader(c,formatOf(d),api);S.catalogDirty=true;}catch{}}
    const failed = new Set(r.failed.map(key));
    await commit(
      (s) => {
        for (const e of s.collection) {
          const c = found.get(e.id);
          if (c) {
            s.printings[c.id] = slim({ ...c, checkedAt: new Date().toISOString() });
            Object.assign(e, { name: c.name, printingId: c.id, oracleId: c.oracle_id, set: c.set.toUpperCase(), setName: c.set_name, collectorNumber: c.collector_number, printingVerified: true, nameVerified: true });
            delete e.lookupFailed;
          } else if (r.matched.has(key(e.name))) {
            e.name = r.matched.get(key(e.name));
            e.nameVerified = true;
            delete e.lookupFailed;
          } else if (failed.has(key(e.name)) && !meta(e.name)) e.lookupFailed = true;
        }
        for (const d of [...s.decks, ...(s.references || [])]) for (const c of d.cards) if (r.matched.has(key(c.name))) c.name = r.matched.get(key(c.name));
      },
      { enrich: false, recordDeckWork: false },
    );
    if(!mutationCurrent(scope))return;
    trackValue();
    await save();
    const bad = S.state.collection.filter((e) => e.lookupFailed).length;
    setSaveStatus(bad ? `${bad} card${bad === 1 ? "" : "s"} not found` : "Cards up to date", bad ? "bad" : "ok");
  } catch (e) {
    setSaveStatus("Lookup paused", "bad");
  } finally {
    enriching = false;
    if (enrichAgain) {
      enrichAgain = false;
      setTimeout(autoEnrich, 200);
    }
  }
}

/* =========================================================
   Sets: index of every set (cached a few days) and full set lists
   ========================================================= */
const SET_INDEX = "cardforge-sets-v1";
async function loadSetIndex(force = false) {
  const ui = S.ui.sets, screen=navigationStamp();
  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(SET_INDEX) || "null");
  } catch {}
  if (cached?.sets?.length) {
    ui.list = cached.sets;
    ui.checkedAt = Number(cached.at) || 0;
    registerSetIcons(Object.fromEntries(cached.sets.map((x) => [x.code, x.icon])));
  }
  const fresh = cached?.sets?.length && Number(cached.at)>0 && Date.now()>=cached.at && Date.now() - cached.at < 864e5;
  if (ui.busy) return;
  if (fresh && !force) { ui.error=""; setTimeout(() => navigationCurrent(screen) && render(),0); return; }
  if (!navigator.onLine) {
    ui.error="You’re offline. Connect to refresh sets."+(ui.list.length?" Showing the last checked catalogue.":"");
    if(navigationCurrent(screen))render();
    return;
  }
  ui.busy = true;
  ui.error = "";
  if(navigationCurrent(screen))render();
  try {
    const r = await api("/sets");
    if(!Array.isArray(r.data)||!r.data.length||r.data.some(x=>!x?.code||!x?.name))throw Error('The source returned an empty or invalid set catalogue. Try again.');
    const sets = r.data.map((x) => ({ code: x.code, parent_set_code: x.parent_set_code || "", name: x.name, released_at: x.released_at || "", set_type: x.set_type, card_count: x.card_count, digital: !!x.digital, icon: x.icon_svg_uri }));
    ui.list = sets;
    ui.checkedAt = Date.now();
    registerSetIcons(Object.fromEntries(sets.map((x) => [x.code, x.icon])));
    try {
      localStorage.setItem(SET_INDEX, JSON.stringify({ at: ui.checkedAt, sets }));
    } catch {}
  } catch (e) {
    ui.error = e.message + (ui.list.length ? " Showing the last checked catalogue." : "");
  } finally {
    ui.busy = false;
    // Redraw with the official set symbols, unless the user is typing somewhere.
    if (navigationCurrent(screen) && !document.activeElement?.matches?.("input:not([data-input=setsSearch]), textarea, select")) render();
  }
}

// Every printing in a set, straight from Scryfall, so new sets appear as soon as Scryfall has them.
const setCache = new Map();
function loadSet(code,{join=false,resume=false}={}){
 const st=S.ui.set;if(join&&st.code===code&&st.busy&&st.loadPromise)return st.loadPromise;
 const job=loadSetCards(code,{resume});st.loadPromise=job;return job.finally(()=>{if(st.loadPromise===job)st.loadPromise=null;});
}
async function loadSetCards(code,{resume=false}={}) {
  const st = S.ui.set, generation = (st.generation || 0) + 1, screen=navigationStamp();
  st.generation = generation;
  const current = () => S.ui.set === st && st.code === code && st.generation === generation && navigationCurrent(screen);
  if (setCache.has(code)) {
    Object.assign(st, setCache.get(code), { loaded: true, busy: false, error: "", pagination: null });
    return render();
  }
  st.busy = true;
  st.error = "";
  st.complete = false;
  // Keep successful pages while retrying the failed request. A cursor belongs
  // to one exact set and is advanced only after a whole page is validated.
  const continuing=resume&&st.pagination?.code===code&&st.pagination.path;
  if(!continuing){st.cards=[];st.total=0;st.info=null;st.loaded=false;st.pagination=null;}
  try {
    if(!st.info){
      const info = await api("/sets/" + encodeURIComponent(code));
      if(!current())return;
      st.info = info;
    }
    if(T.game() === "mtg" && S.ui.view === "set")render();
    const cursor=continuing?st.pagination:{code,path:"/cards/search?" + new URLSearchParams({ q: "e:" + code, unique: "prints", order: "set", dir: "asc", include_extras: "true", include_variations: "true" }),seen:[]};
    st.pagination=cursor;
    const cards = new Map(st.cards.map(c=>[c.id,c]));
    const incomplete=()=>Error("The provider list is incomplete. Try again to finish loading this set.");
    while(cursor.path&&current()) {
      if(cursor.seen.length>=30){st.pagination=null;throw incomplete();}
      const path=cursor.path,d = await api(path);
      if(!current())return;
      if(!Array.isArray(d.data)||typeof d.has_more!=="boolean")throw incomplete();
      let next=null;
      if(d.has_more){
        // Never turn a missing, foreign or repeating next_page into a complete
        // catalogue (or silently request a different provider endpoint).
        let url;try{url=new URL(d.next_page);}catch{throw incomplete();}
        if(url.origin!=="https://api.scryfall.com"||url.pathname!=="/cards/search"||url.username||url.password||url.hash)throw incomplete();
        next=url.pathname+url.search;
        if(next===path||cursor.seen.includes(next))throw incomplete();
      }
      if(Number.isInteger(d.total_cards)&&d.total_cards>=0)st.total=d.total_cards;
      for(const c of d.data)if(c.id && c.set === code)cards.set(c.id,slim(c));
      st.cards = [...cards.values()];
      cursor.seen.push(path);cursor.path=next;
      if(T.game() === "mtg" && S.ui.view === "set")render();
    }
    if (current()) {
      if(st.total!==st.cards.length){st.pagination=null;throw incomplete();}
      st.loaded = true;
      st.complete = true;st.pagination=null;
      setCache.set(code, { info: st.info, cards: st.cards, total: st.total, complete: true });
      ensureTcgPrices(st.cards);
    }
  } catch (e) {
    if(current()){
      st.error = st.cards.length ? "Some cards didn’t load: " + e.message : e.message;
      st.loaded = !!st.cards.length;
    }
  } finally {
    if(current()){
      st.busy = false;
      if(T.game() === "mtg" && S.ui.view === "set")render();
    }
  }
}

/* =========================================================
   Shared deck links and the "almost build" finder
   ========================================================= */
async function openShared(code) {
  const sh = S.ui.shared, screen=navigationStamp();
  const current=()=>navigationCurrent(screen)&&S.ui.shared===sh&&sh.code===code&&S.ui.view==="shared";
  Object.assign(sh, { code, deck: null, error: "" });
  try {
    const deck = await decodeShare(code);
    if (!current()) return;
    sh.deck = deck;
    render();
    if (deck.game) {
      // Yu-Gi-Oh! / Pokémon: load every card by id, then redraw.
      await T.ensureMany(deck.game, ["main", "extra", "side"].flatMap((z) => (deck.zones[z] || []).map((r) => r.cardId)), () => current() && render());
      if (current()) render();
      return;
    }
    const r = await resolveNames(deck.cards.map((c) => c.name).concat(deck.commander || []));
    if (r.total && current()) render();
  } catch (e) {
    if (current()) sh.error = e.message;
    if (current()) render();
  }
}
// Link back to a shared deck for attribution; very long links fall back to the site address.
const sharedSourceURL = () => (location.href.length <= 2000 ? location.href : location.origin + location.pathname);

const PRECON_RECORD = "cardforge-precons-v1";
async function loadPreconCache() {
  const F = S.ui.finder,screen=navigationStamp();
  F.cacheLoaded = true;
  try {
    const rec = await readRecord(PRECON_RECORD);
    if (rec?.decks?.length) {
      F.precons = rec.decks;
      if(navigationCurrent(screen))render();
      const names = rec.decks.flatMap((d) => d.cards.map((c) => c.name)).filter((n) => !meta(n));
      if (names.length && navigator.onLine) {
        await resolveNames(names);
        if (navigationCurrent(screen) && S.ui.view === "decks") render();
      }
    }
  } catch {}
}

/* =========================================================
   Toast, sheet, download
   ========================================================= */

let toastTimer,toastNode,toastOwner;
const TOAST_OK = `<svg class="toast-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7.5 12.5 3 3 6-6.5"/></svg>`;
function toast(text, { undo = false, owner = null } = {}) {
  const t = mountFeedback(toastNode||=( $("#toast") || Object.assign(document.createElement("div"),{id:"toast"}))),
    ok = /^(Added|Saved|On the list|Alert saved|Copied|List copied|Switched|Moved|Updated|\+)/.test(text);
  t.setAttribute("role","status");t.setAttribute("aria-live","polite");
  t.innerHTML = `${ok ? TOAST_OK : ""}<span>${esc(text)}</span>${undo ? `<button class="toast-undo" data-act="undo">Undo</button>` : ""}`;
  t.classList.toggle("ok", ok);
  const wasTop = t.classList.contains("toast-top");
  t.classList.remove("show", "toast-top");
  void t.offsetWidth;
  t.classList.toggle("has-action", undo);
  t.classList.add("show");
  // Never under the finger: where the message would rise onto the spot just pressed, it shows at the top instead.
  t.classList.toggle("toast-top", messageAtTop(t, { wasTop }));
  clearTimeout(toastTimer);
  toastOwner = owner;
  toastTimer = setTimeout(() => { toastOwner = null; t.classList.remove("show", "has-action"); }, undo || /^Backup prepared/.test(text) ? 7000 : 3800);
}

let binderDragCleanup = null, lastSheetStep = "";
let wikiPageControllers={};
const currentWikiPage=()=>wikiPageControllers[T.game()];
const sheetTrail=new SheetHistory(), routeTrail=[];
let restoringSheet=false,pendingRoute=null;
function sheetSnapshot(){
 const ctx=S.ui.sheetCtx;if(!ctx||!BROWSE_TYPES.has(ctx.type))return null;
 return {ctx,html:$("#sheetBody").innerHTML,detailState:captureDetailState($("#sheetBody")),scroll:$("#sheetBody").scrollTop,route:location.hash,game:T.game(),pageScroll:window.scrollY,
   proven:ctx.type === "proven"?{...T.proven}:null,build:ctx.type === "tbuild"?{...T.ui(T.game()).build}:null};
}
function restoreSheet(snapshot){
 if(snapshot.proven)Object.assign(T.proven,snapshot.proven);
 if(snapshot.build)Object.assign(T.ui(snapshot.game).build,snapshot.build);
 restoringSheet=true;
 try{openSheet(snapshot.html,snapshot.ctx,snapshot.scroll);refreshSheet();wireSheetBack();restoreDetailState($("#sheetBody"),snapshot.detailState);}
 finally{restoringSheet=false;}
}
function wireSheetBack(){
 const head=$("#sheetBody")?.querySelector?.(".sheet-head");if(!head)return;
 let aiBack=head.querySelector('[data-act="askReturn"]');
 if(askNavigation?.atSheet&&!sheetTrail.length){if(!aiBack){aiBack=document.createElement("button");aiBack.className="btn ghost small";aiBack.dataset.act="askReturn";aiBack.textContent="← Back to AI";head.prepend(aiBack);}}else aiBack?.remove();
 let button=head.querySelector('[data-history-back]');
 if(!sheetTrail.length){if(button){if(button.dataset.originalAct){button.dataset.act=button.dataset.originalAct;button.setAttribute("aria-label",button.dataset.originalLabel||"Back");delete button.dataset.historyBack;delete button.dataset.originalAct;delete button.dataset.originalLabel;}else button.remove();}return;}
 if(!button){button=head.querySelector('[data-act="buyBack"],[data-act="marketBack"],[data-act="sheetBack"]');if(button){button.dataset.originalAct=button.dataset.act;button.dataset.originalLabel=button.getAttribute("aria-label")||"Back";}else{button=document.createElement("button");button.className="icon";button.innerHTML=ICON.back;head.prepend(button);}button.dataset.act="sheetHistoryBack";button.dataset.historyBack="1";button.setAttribute("aria-label","Back to previous card or deck");}
}

function wireRouteBack(){
 const main=$("#content");if(!main||!routeTrail.length||main.querySelector?.('[data-act="routeHistoryBack"]'))return;
 const saved=routeTrail.at(-1);if(saved.game!==T.game()){routeTrail.length=0;return;}
 const button=document.createElement("button");button.className="link browse-return";button.dataset.act="routeHistoryBack";button.textContent="← Back to "+(saved.ctx.name || "previous card or deck");main.prepend(button);
}
// Release projections belong to the current card, never to the global cache or another game.
function contextTcgCard(game, id, ctx = S.ui.sheetCtx) {
  if (!["ptcg", "ygo"].includes(game)) return null;
  const card = T.cardOf(game, id);
  if (!card || (card.game && card.game !== game)) return null;
  const contextId = ctx?.id ?? ctx?.card?.id;
  const scoped = ["tcard", "tadd", "market"].includes(ctx?.type) && ctx.game === game && String(contextId) === String(id);
  const membership = ctx?.setMembership;
  const source = scoped && membership?.membership === "set-response" && membership.game === game && String(membership.cardId) === String(id) && membership.releaseId === ctx.setId ? {...card,setContext:membership} : card;
  return scoped && (ctx.setId || ctx.setReleaseUnverified) ? T.setContextCard(game, source, ctx.setId, game === "ygo" ? T.currentYgoCatalogue() : T.ui(game).sets.list, {variantKey:ctx.setVariant || "",unverifiedRelease:!!ctx.setReleaseUnverified}) : card;
}
const detailContextIdentity=ctx=>detailIdentity(ctx,ctx?.type==="card"?ctx.print||meta(ctx.name):null);
function openSheet(html, ctx = null, scrollTop = 0) {
  askNavigation?.beforeSheet();
  dismissRuleHint();
  if (S.ui.sheetCtx !== ctx || $("#sheetBody")?.dataset?.detailIdentity !== detailContextIdentity(ctx)) dismissRulesGuide();
  const dlg = $("#sheet");
  if (S.ui.sheetCtx !== ctx || !dlg.open) T.cancelProvenBuild();
  const sameDetail = dlg.open && !!detailContextIdentity(ctx) && $("#sheetBody").dataset.detailIdentity === detailContextIdentity(ctx);
  const detailState = sameDetail && S.ui.sheetCtx === ctx ? captureDetailState($("#sheetBody")) : null;
  const keptArt = sameDetail ? collectLoadedArt($("#sheetBody")) : null, motion = sameDetail ? captureSheetMotion($("#sheetBody")) : null, stable = sameDetail ? collectSheetNodes($("#sheetBody")) : null;
  const cardPopup = ["card","tcard"].includes(ctx?.type);
  const enteringCard = cardPopup && (!dlg.open || sheetKey(S.ui.sheetCtx) !== sheetKey(ctx));
  dlg.dataset.cardPopup = String(cardPopup);
  if(!restoringSheet && $("#sheet").open)sheetTrail.push(sheetSnapshot(),ctx);
  pendingRoute=null;
  binderDragCleanup?.(); binderDragCleanup=null;
  const stepKey = [ctx?.type,ctx?.tab,ctx?.id || ctx?.name,ctx?.finish].join(":");
  S.ui.sheetCtx = ctx;
  $("#sheetBody").detailMountGeneration = ($("#sheetBody").detailMountGeneration || 0) + 1;
  $("#sheetBody").innerHTML = html;
  reuseLoadedArt($("#sheetBody"),keptArt,keepSheetNodes($("#sheetBody"),stable,keptArt));
  restoreSheetMotion($("#sheetBody"),motion);
  settleSheetArt($("#sheetBody"));
  syncDeckViewers();
  $("#sheetBody").dataset.detailIdentity = detailContextIdentity(ctx);
  if (lastSheetStep && lastSheetStep !== stepKey) {
    $("#sheetBody").classList.remove("sheet-step");
    void $("#sheetBody").offsetWidth;
    $("#sheetBody").classList.add("sheet-step");
  }
  lastSheetStep = stepKey;
  if (!dlg.open) {
    // Remember what opened the sheet so focus can return there, and stop the page behind from scrolling.
    sheetReturn = document.activeElement;
    document.documentElement?.classList.add("sheet-open");
    dlg.showModal();
  }
  if (enteringCard && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches && dlg.animate) {
    for (const animation of dlg.getAnimations?.() || []) if (animation.id === "card-popup-enter") animation.cancel();
    const animation = dlg.animate([{ opacity:0,transform:"translateY(18px) scale(.975)" },{ opacity:1,transform:"translateY(0) scale(1)" }],{duration:280,easing:"cubic-bezier(.16,1,.3,1)"});
    animation.id = "card-popup-enter";
  }
  $("#sheetBody").scrollTop = scrollTop;
  sheetScrolled();
  refreshConditionPrice();
  askNavigation?.sheetOpened();
  wireSheetBack();
  if (detailState) { restoreDetailState($("#sheetBody"),detailState); sheetScrolled(); }
  if (!sheetScrollWired) {
    sheetScrollWired = true;
    $("#sheetBody").addEventListener?.("scroll", sheetScrolled, { passive: true });
    // Fold/rotate in place: only recompute sticky-header clearance, not content.
    window.addEventListener?.("resize", () => {
      const body = $("#sheetBody"), ctx = S.ui.sheetCtx;
      if ($("#sheet").open && ["card","tcard"].includes(ctx?.type)) {
        restoreDetailViewport(body, detailContextIdentity(ctx) + ":" + (ctx.tab || "overview"), `${window.innerWidth}x${window.innerHeight}`, body.detailMountGeneration);
      }
      sheetScrolled();
    }, { passive: true });
  }
  if (ctx?.type === "binder") binderDragCleanup = attachBinderDrag($("#sheetBody"),(delta,how)=>A.binderPage({dataset:{page:String(ctx.page+delta)},how}));
}
// Emblems (meta staple, flexible staple…) come from cached tournament data. Fetch the current
// game's data quietly in the background once per session if it's missing or older than 12 hours.
const warmed = new Set();
function warmEmblems() {
  const screen=navigationStamp(), g = T.game(),
    k = g === "mtg" ? "mtg:" + mtgMetaFormat() : g;
  if (warmed.has(k)) return;
  warmed.add(k);
  const M = metaState(k);
  if (M.busy || (M.data && Date.now() - M.at < 12 * 3600e3)) return;
  setTimeout(() => loadMetaData(k).then(() => {
    // Home refreshes its own data in place. An emblem fetch must not replace a
    // carousel under an active touch; cached emblems appear on the next natural render.
    if (navigationCurrent(screen) && S.ui.view !== "home" && !document.querySelector("input:focus, textarea:focus") && !$("#sheet").open) render();
  }).catch(() => {}), 2500);
}
let sheetReturn = null,
  sheetScrollWired = false;
// Past the hero art, the floating ✕ gets a solid bar with the title, so it never sits on top of text.
function sheetScrolled() {
  const body = $("#sheetBody"),
    head = body?.querySelector?.(".sheet-head.overlay");
  if (!head) return;
  const ctx = S.ui.sheetCtx;
  if ($("#sheet").open && ["card","tcard"].includes(ctx?.type)) rememberDetailViewport(body, detailContextIdentity(ctx) + ":" + (ctx.tab || "overview"), `${window.innerWidth}x${window.innerHeight}`, body.detailMountGeneration);
  const on = body.scrollTop > 110;
  if (on && !head.querySelector(".sh-title")) {
    const t = document.createElement("b");
    t.className = "sh-title";
    t.textContent = body.querySelector("h2")?.textContent || "";
    head.firstElementChild?.after(t);
  }
  head.classList.toggle("scrolled", on);
  // Sticky offsets start at the padding edge, so the sheet's top padding comes off or content shows between header and rail.
  body.style?.setProperty?.("--card-tabs-top",Math.max(0,on?head.getBoundingClientRect().bottom-body.getBoundingClientRect().top-(parseFloat(globalThis.getComputedStyle?.(body)?.paddingTop)||0):0)+"px");
  const rail=body.querySelector('.cs-tabs'),selected=rail?.querySelector('[aria-selected="true"]'),indicator=rail?.querySelector('.cs-tab-indicator');
  if(indicator&&selected){indicator.style.left=selected.offsetLeft+'px';indicator.style.width=selected.offsetWidth+'px';indicator.style.top=selected.offsetTop+'px';indicator.style.height=selected.offsetHeight+'px';rail.dataset.indicatorReady='true';}
}
function closeSheet(rememberRoute=true) {
  if(askNavigation?.closeInternal())return;
  askNavigation?.discard();
  T.cancelProvenBuild();
  if (['matchup','matchup-import'].includes(S.ui.sheetCtx?.type) || sheetTrail.items?.some(item=>item.ctx?.type==='matchup')) aiMatchups.cancel();
  if (S.ui.sheetCtx?.type === "printing-picker") printingPicker.abandon();
  dismissRulesGuide();
  pendingRoute=rememberRoute && $("#sheet").open ? sheetSnapshot() : null;
  if(pendingRoute)pendingRoute.at=Date.now();
  sheetTrail.clear();
  binderDragCleanup?.(); binderDragCleanup=null;
  const dlg = $("#sheet");
  if (dlg.open) dlg.close();
  S.ui.sheetCtx = null;
}
function refreshSheet() {
  const ctx = S.ui.sheetCtx;
  if (!ctx || !$("#sheet").open) return;
  if (ctx.type === "matchup") {
    const body=$("#sheetBody"),top=body.scrollTop,deck=matchupContextDeck(ctx);
    body.innerHTML=deck?renderMagicMatchupSheet(deck,{...ctx,renderCards:cards=>V.deckList(cards,{readOnly:true,unfiltered:true,cardAction:'amCard'})}):'<div class="sheet-head"><h2>Matchup changed</h2><p>Reopen Matchups from the current deck. Nothing was saved.</p></div>';
    body.scrollTop=top;wireSheetBack();sheetScrolled();return;
  }
  if (["card","tcard","buy"].includes(ctx.type)) {
    if((ctx.type==='card'||ctx.type==='buy')&&ctx.ownedDetail){
      if(!magicOwnedCurrent(S.state,ctx.ownedDetail)){ctx.print=null;ctx.ownedNotice='This saved copy changed. Reopen it from your collection.';}
      else if(ctx.print){const exact=magicOwnedDetail(S.state,ctx.entryId,ctx.name,ctx.print);if(exact.status!=='ready'){ctx.print=null;ctx.ownedNotice=exact.reason;}}
      if(!ctx.print){$("#sheetBody").innerHTML=magicOwnedNotice(ctx);wireSheetBack();return;}
    }
    const c = ctx.type === "card" ? ctx.print || meta(ctx.name) : ctx.type === "tcard" ? contextTcgCard(ctx.game,ctx.id,ctx) : ctx.print;
    if (!c && ctx.type !== "buy") return;
    const body = $("#sheetBody"), same = body.dataset.detailIdentity === detailContextIdentity(ctx), saved = same ? captureDetailState(body) : null;
    const keptArt = same ? collectLoadedArt(body) : null, motion = same ? captureSheetMotion(body) : null, stable = same ? collectSheetNodes(body) : null;
    // A later redraw (prices, history arriving) keeps whatever the person is using at the same spot on screen,
    // and the card picture keeps its height until its replacement has loaded, so nothing collapses meanwhile.
    const artHeights=[...(body.querySelectorAll?.('.cd-zoom')||[])].map(el=>el.getBoundingClientRect().height);
    const held=body.contains?.(globalThis.document?.activeElement)&&globalThis.document.activeElement!==body?globalThis.document.activeElement:null,heldTop=held?.getBoundingClientRect().top,heldAct=held?.dataset?.act,heldKey=held&&(held.dataset.finish||held.dataset.edition||held.getAttribute('aria-label')||held.textContent);
    body.detailMountGeneration = (body.detailMountGeneration || 0) + 1;
    body.innerHTML = ctx.type === "card" ? V.cardSheet(c,ctx) : ctx.type === "tcard" ? T.tcgCardSheet(c,ctx) : V.buySheet(ctx);
    reuseLoadedArt(body,keptArt,keepSheetNodes(body,stable,keptArt));
    restoreSheetMotion(body,motion);
    settleSheetArt(body);
    body.dataset.detailIdentity = detailContextIdentity(ctx);
    wireSheetBack();
    (body.querySelectorAll?.('.cd-zoom')||[]).forEach((el,i)=>{const img=el.querySelector('img');if(!artHeights[i]||!img||img.complete)return;el.style.minHeight=artHeights[i]+'px';const free=()=>{el.style.minHeight='';};img.addEventListener('load',free,{once:true});img.addEventListener('error',free,{once:true});});
    restoreDetailState(body,saved);
    if(held&&Number.isFinite(heldTop)){const again=[...body.querySelectorAll(heldAct?`[data-act="${heldAct}"]`:'button,select,input,summary')].find(el=>(el.dataset.finish||el.dataset.edition||el.getAttribute('aria-label')||el.textContent)===heldKey);if(again)body.scrollTop+=again.getBoundingClientRect().top-heldTop;}
    sheetScrolled();
    return;
  }
  if (ctx.type === "idea") return openIdea(ctx.i);
  if (ctx.type === "proven") return tcgCtx.refreshProven?.();
  if (ctx.type === "tbuild") {
    const top = $("#sheetBody").scrollTop;
    $("#sheetBody").innerHTML = T.tcgBuildSheet();
    $("#sheetBody").scrollTop = top;
    return;
  }
  if (ctx.type === "build") {
    const top = $("#sheetBody").scrollTop;
    $("#sheetBody").innerHTML = V.buildSheet();
    $("#sheetBody").scrollTop = top;
    return;
  }
  if (ctx.type === "review") {
    const top = $("#sheetBody").scrollTop;
    $("#sheetBody").innerHTML = V.deckReviewSheet(deckById(ctx.deckId) || currentDeck());
    $("#sheetBody").scrollTop = top;
    return;
  }
}

function download(name, text, type = "text/plain") {
  const u = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1500);
}
async function copyText(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch {
    download("CardStashy_List.txt", text + "\n");
    toast("Clipboard blocked — downloaded as a text file instead.");
  }
}
const fileSafe = (s) => String(s).replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "deck";

/* =========================================================
   Routing
   ========================================================= */

const VIEWS = ["community", "home", "search", "collection", "decks", "deck", "scan", "settings", "sets", "set", "shared", "tdeck", "rules", "wiki", "play"];

function parseHash() {
  const segments = routeSegments(location.hash);
  const [v, a, b] = segments;
  const ui = S.ui,
    prev = ui.view + ui.deckId;
  ui.view = VIEWS.includes(v) ? v : "home";
  if (ui.view !== "set") ui.lens = "";
  if (ui.view === "collection" && ["cards", "binders", "value", "wishlist"].includes(a)) {
    ui.collTab = a;
    if(T.isTcg()) { T.ui().coll.tab = a === "wishlist" ? "cards" : a; if(a === "wishlist")T.ui().coll.show="wanted"; }
  }
  if (ui.view === "wiki") currentWikiPage()?.route(a,{query:b==="search"});
  // A shared Game Night table: #table/<code> opens it for watching, or for tapping when signed in.
  if (v === "table" && validTableCode(a)) queueMicrotask(() => A.joinTable(a));
  // An invite link: #play/join/<invite>.
  if (ui.view === "play" && a === "join" && /^[A-Za-z0-9_-]{43}$/.test(b || "")) queueMicrotask(() => openFriendInvite(b));
  if (ui.view === "shared" && a !== ui.shared.code) openShared(a);
  if (ui.view === "tdeck") { ui.tdeckId = a; if (b && ["cards","insights","matchups","upgrade","versions","playtest","rules"].includes(b)) (ui.tdeckTab ||= {})[T.game()+":"+a]=b; }
  if (ui.view === "set" && T.isTcg()) {
    if (!a) ui.view = "sets";
    else ui.tsetId = a;
  } else if (ui.view === "set") {
    // #set/<code>/play: the same set page through the Play lens (Play ownership, no prices).
    ui.lens = b === "play" ? "play" : "";
    if (ui.lens) queueMicrotask(() => econWake());
    if (!a) ui.view = "sets";
    else if (a.toLowerCase() !== ui.set.code) ui.set = { ...ui.set, code: a.toLowerCase(), info: null, cards: [], total: 0, loaded: false, busy: false, error: "", q: "", filter: "all", rarity: "all", finish: "all", complete: false, limit: 120 };
  }
  if (ui.view === "decks") ui.decksTab = ["mine", "ideas", "inspiration"].includes(a) ? a : "mine";
  if (ui.view === "deck") {
    const id = !a || a === "active" ? S.state.activeDeck : a;
    if (!deckById(id) && (!a || a === "active")) {
      ui.view = "decks";
      ui.decksTab = "mine";
      return true;
    }
    // The list's search and curve picks belong to the deck they were made on (deckFiltersFor), not to ui.deckId, which a
    // deck tile's menu sets ahead of opening that deck.
    if (id !== ui.deckFiltersFor) {
      ui.q.deck = "";
      ui.deckMana = [];
      ui.deckFiltersFor = id;
    }
    if (id !== ui.deckId) {
      ui.hand = null;
      ui.versions = { a: null, b: "current" };
    }
    ui.deckId = id;
    if (["cards", "engine", "matchups", "upgrade", "versions", "playtest", "shop", "rules"].includes(b)) ui.deckTab = b;
    if (id && id !== S.state.activeDeck && deckById(id)) {
      S.state.activeDeck = id;
      save();
    }
  }
  return prev !== ui.view + ui.deckId;
}

function go(hash) {
  if(normalizeRoute(hash)==="#settings"){settingsPopup.open();return Promise.resolve(true);}
  if(pendingRoute && Date.now()-pendingRoute.at<500 && pendingRoute.route!==hash && pendingRoute.game===T.game()){routeTrail.push(pendingRoute);if(routeTrail.length>12)routeTrail.shift();}pendingRoute=null;
  return navigate({ game: activeEntry?.game || T.game(), hash: normalizeRoute(hash), mode: "push" });
}

const autoLoaded = new Set();
let browseCleanup=null;
function attachBrowseObserver() {
 browseCleanup?.();
 browseCleanup=attachAutomaticBrowse($("#content"),{
  Observer:typeof IntersectionObserver === "undefined"?null:IntersectionObserver,
  dispatch:button=>A[button.dataset.act]?.(button),
  blocked:()=>!!document.querySelector?.('dialog[open]'),
  errorFor:action=>action === "dbMore"?S.ui.db.error:action === "setMore"?S.ui.set.error:action === "tMore"?T.ui(T.game()).search.error:action === "tSetMore"?T.ui(T.game()).set.error:action === "tSetsMore"?T.ui(T.game()).sets.error:false
 });
}

const autoMeta = new Set();
const savedDeckMetaRequests = new Map();
let lastPageKey = "";
const cheapChecked = new Set();
let tcgCheckedFor = "";
const disclosureStates=new Map();
let rulesGuideOrigin = null;
function currentRulesOrigin() {
  const game = T.game(), view = S.ui.view;
  const deck = view === "deck" && game === "mtg" ? deckById(S.ui.deckId) : view === "tdeck" && game !== "mtg" ? T.gs(game).decks.find(d => d.id === S.ui.tdeckId) : null;
  return { game, route: location.hash, deckFormat: deck?.format || "" };
}
function dismissRulesGuide() { closeJudge(); dismissRuleHint(); rulesGuideOrigin = null; }
function render() {
  for(const [game,controller] of Object.entries(wikiPageControllers))if(S.ui.view!=="wiki"||T.game()!==game)controller.cancel();
  if(accountLocked){
    const content=$('#content'),failed=cloudInfo().status.state==='error';if(content)content.innerHTML=failed?'<section class="empty account-opening" role="alert"><h2>Your saved data is protected</h2><p>'+esc(cloudInfo().status.msg)+'</p><button class="btn" onclick="location.reload()">Retry opening account</button></section>':'<section class="empty account-opening" role="status"><h2>Opening your account…</h2><p>Your cards and profile will appear here.</p></section>';
    const avatar=document.querySelector('.topbar [data-act="menu"]');if(avatar){delete avatar.dataset.avatarHtml;avatar.innerHTML=profileAvatar(null,{});}
    return;
  }
  if(settingsPopup?.isOpen){settingsPopup.refresh();return;}
  if (navigationPending && !navigationInstalling) return;
  const screen = navigationStamp();
  viewMusic(S.ui.view);
  if (rulesGuideOrigin && JSON.stringify(currentRulesOrigin()) !== JSON.stringify(rulesGuideOrigin)) dismissRulesGuide();
  if(S.ui.view==='collection'){setTimeout(refreshCollectionConditions,0);if(T.game()==='mtg')setTimeout(()=>refreshMagicCollectionPrices().catch(()=>{}),0);}
  useMyPrices(S.state.myPrices);
  // Painting an adopted workspace must not create device-specific price observations.
  // Owned printings Scryfall leaves unpriced get TCGplayer's price (once per collection size).
  if (S.ui.view === "collection" && String(S.state.collection.length)+":"+Math.floor(Date.now()/86400000) !== tcgCheckedFor) {
    tcgCheckedFor = String(S.state.collection.length)+":"+Math.floor(Date.now()/86400000);
    ensureTcgPrices(S.state.collection.map((e) => (e.printingVerified && S.state.printings?.[e.printingId]) || null).filter(Boolean));
  }
  const authFields=S.ui.view === "settings" && !cloudInfo().user ? captureAuthFields(document) : [];
  // Ordinary unsaved profile fields survive Settings→Settings game changes.
  // Authentication remains in the existing render-local path, never history/storage.
  const profileFields=S.ui.view === "settings" ? ["pfUser","pfBio"].flatMap(id=>{const field=$("#"+id);return field?[{id,value:field.value}]:[];}) : [];
  browseCleanup?.();
  const ui = S.ui;
  // The scanner keeps its camera stream across renders (or stops it when you leave the page).
  setTimeout(() => navigationCurrent(screen) && scanCtx.afterRender?.(), 0);
  warmEmblems();
  setTimeout(updateAmbient, 0);
  for (const b of $$("[data-nav]")) b.classList.toggle("on", b.dataset.nav === (ui.view === "deck" ? "decks" : ui.view === "set" || ui.view === "sets" || ui.view === "wiki" ? "search" : ui.view));
  document.querySelector(".header-sets")?.classList.toggle("on",["set","sets"].includes(ui.view));
  const wikiLaunch=document.querySelector(".header-wiki");if(wikiLaunch){wikiLaunch.hidden=false;wikiLaunch.classList.toggle("on",ui.view==="wiki");}
  document.body.dataset.view = ui.view;
  syncPlayChrome();
  const g = T.game();
  const content=$('#content'),previousDisclosureKey=content?.dataset?.disclosureKey;
  if(previousDisclosureKey)disclosureStates.set(previousDisclosureKey,captureDisclosures(content));
  if(disclosureStates.size>100)disclosureStates.delete(disclosureStates.keys().next().value);
  const disclosureKey=[g,ui.view,ui.deckId,ui.tdeckId,ui.set?.code,ui.tsetId,ui.collTab,ui.decksTab,ui.deckTab,...(ui.view === "collection" && g !== "mtg" ? [T.ui(g).coll.tab || "cards"] : [])].join(':');
  const searchFocus=["home","search","collection","wiki"].includes(ui.view) && previousDisclosureKey === disclosureKey ? captureSearchFocus(content) : null;
  if (searchFocus?.key === "id:dbTerm") searchFocus.value = ui.db.term;
  if(content?.dataset)content.dataset.disclosureKey=disclosureKey;
  const priorSectionRail=previousDisclosureKey === disclosureKey ? readSectionTabRail(content) : null;
  document.body.dataset.game = g;
  document.body.style?.setProperty("--game-color", GAME_COLOR[g]);
  syncGameTabs($("#gameTabs"), g);
  syncDesktopPlayEntries(g);
  // Opening a set shows a small logo loading card until its cards (and Pokémon card details) are in.
  {const U=g==="mtg"?ui.set:T.ui(g).set,waiting=ui.view==="set"&&!U.error&&!U.candidates?.length&&(U.busy||U.detailsBusy||!U.loaded||(g==="ptcg"&&U.loaded&&U.detailsTried!==U.generation+":"+U.id&&U.cards?.some(c=>(T.cardOf(g,c.id)||c).brief)));syncDataLoading(!!waiting);}
  refreshProfileAvatar();
  $(".brand-home")?.setAttribute?.("aria-current",ui.view==="home"?"page":"false");
  content?.setAttribute?.("aria-labelledby", `game-tab-${g}`);
  const views = {
    community:()=>community.page(), home: V.home, search: V.search, wiki:()=>V.wikiPage(currentWikiPage()?.state), collection: V.collection, decks: V.decks,
    deck: V.deckPage, play: renderPlayPage, scan: () => scanView("mtg", "Magic"), settings: V.settings, sets: V.setsPage, set: V.setPage, shared: V.sharedPage,
  };
  // Yu-Gi-Oh! and Pokémon share their own screens; Magic keeps its full set.
  const tcgViews = {
    home: T.tcgHome, search: T.tcgSearch, collection: T.tcgCollection, decks: T.tcgDecks, tdeck: () => T.tcgDeck(ui.tdeckId), sets: T.tcgSets, set: T.tcgSet,
    deck: T.tcgDecks,
    scan: () => scanView(g, GAMES[g].short),
  };
  if (g !== "mtg" && ui.view === "deck") ui.view = "decks";
  if (ui.view === "home") setTimeout(() => navigationCurrent(screen) && heroArt(g), 0);
  // The page's view class (Gallery, Compact, List) goes on with the new content, in the same step. It used to be
  // cleared here and set again at the end of this function, and in between the new page was laid out once without
  // it (restoring the focus asks for a layout): in the plain list's sizes, whatever view was chosen.
  const displayAreaNow=()=>["deck","tdeck"].includes(ui.view)?"deck":ui.view === "search"?"search":ui.view === "set"?"set":ui.view === "collection" && (g === "mtg" ? ui.collTab === "wishlist" : T.ui(g).coll.tab === "wishlist")?"wishlist":ui.view === "collection" && (g === "mtg" ? ui.collTab === "cards" : !T.ui(g).coll.tab || T.ui(g).coll.tab === "cards")?"collection":null;
  const viewClassNow=()=>{const area=displayAreaNow();return area ? "view-"+modeFor(g,area) : "";};
  if (ui.view === "rules") {
    $("#content").className="";
    $("#content").innerHTML = rulesPage(g, ui.rules[g] || (ui.rules[g] = { list: "", busy: false, error: "", data: {} }));
    restoreDisclosures(content,disclosureStates.get(disclosureKey));
    return;
  }
  if (ui.view === "shared" && ui.shared.deck?.game) {
    $("#content").className="";
    $("#content").innerHTML = T.tcgSharedPage(ui.shared.deck);
    restoreDisclosures(content,disclosureStates.get(disclosureKey));
    return;
  }
  deckBoxTransitions.beforeRender();
  const loadedArt=collectLoadedArt($("#content"));
  const pageHtml=(g !== "mtg" && tcgViews[ui.view] ? tcgViews[ui.view] : views[ui.view] || V.home)();
  // A redraw of the same page in the same view: each new row is told the height of the row it replaces (row-heights.js).
  const viewClass=viewClassNow(),sameView=previousDisclosureKey===disclosureKey&&([...(content?.classList||[])].find(c=>c.startsWith("view-"))||"")===viewClass;
  const rowHeights=sameView?readRowHeights(content):null;
  $("#content").className=viewClass;
  $("#content").innerHTML = pageHtml;
  keepRowHeights($("#content"),rowHeights);
  reuseLoadedArt($("#content"),loadedArt);
  deckBoxTransitions.afterRender();
  if(g==="mtg"&&ui.view==="play")afterHandRender(mode=>A.playStageMode({dataset:{stageMode:mode}}));
  syncDesktopPlayEntries(g);
  // A deck page's Practice button opens the Practice table, so the server engine warms while the page is open.
  if(g==="mtg"&&document.querySelector('[data-act="deckPlayCpu"]:not([hidden]):not(:disabled)'))warmForgeEngine(playSetup.snapshot());
  // The "New here?" guide goes on top before the focus is restored (that asks for a layout). It used to be added
  // after: the page was laid out once without it, then it pushed the whole page down, and the browser held on to
  // the first layout, so every redraw left a new player's list higher on the screen by the guide's height (127px
  // at 360 wide, seen 16 Dec 2026).
  const guideKey={collection:"save",decks:"build",scan:"scan"}[ui.view];
  if(guideKey)content.insertAdjacentHTML?.("afterbegin",guidePrompt(guideKey));
  restoreDisclosures(content,disclosureStates.get(disclosureKey));
  content.dataset.disclosureKey=disclosureKey;
  restoreSearchFocus(content,searchFocus);
  placeGlobalSearch(g,ui.view);
  if(ui.view==="wiki")currentWikiPage()?.mount();
  if(introPending)setTimeout(safeIntro,100);
  restoreSectionTabRail(content,priorSectionRail);
  if (ui.view === "home") { const appBanner=appUpdateBanner(); if(appBanner) content.insertAdjacentHTML("afterbegin",appBanner); refreshHomeCommunity(g, content).catch(() => {}); }
  if(!cloudInfo().user){restoreAuthFields(document,authFields);for(const field of document.querySelectorAll('#signupPassword,#resetPassword'))syncPasswordRules(field,document);}
  for(const {id,value} of profileFields){const field=$("#"+id);if(field)field.value=value;}
  const displayArea=displayAreaNow();
  $("#content").className=displayArea ? "view-"+modeFor(g,displayArea) : "";
  syncDeckViewers();
  if (comparison.active && comparison.game !== g) { comparison.cancel(); updateCompareTray(); }
  // A new page (not a refresh of the same one) glides in; totals count up.
  const pageKey = [g, ui.view, ui.collTab, ui.decksTab, ui.deckTab, g === "mtg" ? "" : T.ui(g).coll.tab, g === "mtg" ? "" : ui.tdeckTab?.[g+":"+ui.tdeckId]].join(":");
  if (pageKey !== lastPageKey) {
    lastPageKey = pageKey;
    $("#content").classList.add("page-enter");
    if (navDir) $("#content").classList.add(navDir === "back" ? "page-back" : "page-fwd");
    setTimeout(() => countUp($("#content")), 60);
  }
  attachBrowseObserver();
  // Check eligible lower-price quotes once per session, including basic lands.
  if (ui.view === "deck" && g === "mtg" && currentDeck() && !cheapChecked.has(currentDeck().id)) {
    const d = currentDeck();
    cheapChecked.add(d.id);
    refreshCheapest([...d.cards, ...(d.side || [])].map((r) => r.name), { api, key, limit: 80, format: formatOf(d).legality, reference: meta }).then((n) => n && navigationCurrent(screen) && render()).catch(() => {});
  }
  // Deck Power needs the field: load tournament results once per format, the first time a
  // Power tab opens without them.
  const metaBtn = $("#content [data-autoload-meta]");
  if (metaBtn && !autoMeta.has(metaBtn.dataset.autoloadMeta)) {
    autoMeta.add(metaBtn.dataset.autoloadMeta);
    setTimeout(() => metaBtn.isConnected && metaBtn.click(), 50);
  }
  // Matchups start simulating the first time the tab opens (once per deck per session).
  const runBtn = $("#content [data-autorun]");
  if (runBtn && !autoMeta.has("run:" + runBtn.dataset.autorun)) {
    autoMeta.add("run:" + runBtn.dataset.autorun);
    setTimeout(() => runBtn.isConnected && runBtn.click(), 80);
  }
  // Deck tiles lead with the Competitive score, so load each Magic format's tournament results
  // once when the deck list or Home shows decks in it.
  if (g === "mtg" && ["decks", "home"].includes(ui.view)) {
    const origin = { view: ui.view, route: disclosureKey, root: content, mount: content.firstElementChild, state: S.state, sheet: ui.sheetCtx };
    const current = () => navigationCurrent(screen) && T.game() === "mtg" && S.ui.view === origin.view && S.state === origin.state && S.ui.sheetCtx === origin.sheet &&
      $("#content") === origin.root && content.isConnected && content.firstElementChild === origin.mount && content.dataset.disclosureKey === origin.route;
    // Only noninteractive score leaves change. Search, deck buttons, value and
    // discovery controls remain mounted even when this shares Home's request.
    const paint = () => { if (current()) V.refreshDeckScores(content); };
    for (const k of new Set(S.state.decks.map((d) => mtgMetaKey(d)).filter(Boolean))) {
      const M = metaState(k), pending = savedDeckMetaRequests.get(k);
      if (pending) { pending.current = current; pending.paint = paint; continue; }
      if (M?.data || autoMeta.has(k)) continue;
      const request = { current, paint };
      savedDeckMetaRequests.set(k, request); autoMeta.add(k);
      setTimeout(() => {
        if (!request.current()) { savedDeckMetaRequests.delete(k); autoMeta.delete(k); return; }
        // Home may have started the same provider in its earlier microtask.
        // Subscribe to that promise; never launch a second request for it.
        const active = metaState(k);
        Promise.resolve(active.busy && active.promise ? active.promise : loadMetaData(k))
          .then(() => request.paint()).catch(() => {}).finally(() => savedDeckMetaRequests.delete(k));
      }, 200);
    }
  }
  if (ui.view === "settings") storageDetail();
  if (g !== "mtg") {
    const SU = T.ui(g).sets;
    if (["sets","collection"].includes(ui.view) && (!SU.list.length || !SU.checkedAt || Date.now()<SU.checkedAt || Date.now()-SU.checkedAt>=864e5) && !SU.busy && !SU.error) setTimeout(() => navigationCurrent(screen) && tcgCtx.loadSets?.(g), 0);
    // Pokémon set lists arrive without rarities and versions; fetch them straight away instead of asking.
    if (ui.view === "set" && g === "ptcg") { const U=T.ui(g).set,k=U.generation+":"+U.id; if (U.loaded && !U.busy && !U.detailsBusy && U.detailsTried !== k && U.cards.some(c=>(T.cardOf(g,c.id)||c).brief)) { U.detailsTried=k; setTimeout(() => navigationCurrent(screen) && A.tSetDetails?.(), 0); } }
    if (ui.view === "set" && ui.tsetId && T.ui(g).set.id !== ui.tsetId) { const id=ui.tsetId; setTimeout(() => navigationCurrent(screen) && tcgCtx.openSet?.(id, false, g), 0); }
    // Ideas, Meta decks and Deck Power need the current tournament meta.
    const metaKey = ui.view==='decks'&&ui.decksTab==='inspiration'?T.metaBrowseKey(g):g;
    const MS = T.metaState(metaKey);
    if ((ui.view === "tdeck" || (ui.view === "decks" && (!ui.decksTab || ["ideas", "inspiration", "mine"].includes(ui.decksTab)))) && !MS.busy && T.metaNeedsRefresh(metaKey) && !autoLoaded.has("meta" + metaKey + MS.at)) {
      autoLoaded.add("meta" + metaKey + MS.at);
      setTimeout(() => navigationCurrent(screen) && tcgCtx.loadMeta?.(g,false,metaKey), 0);
    }
    // Load card data and prices for what's on screen.
    const ids = ui.view === "collection" && (!T.ui(g).coll.tab || T.ui(g).coll.tab === "cards") ? [...document.querySelectorAll(".lot-art[data-id]")].map(e=>e.dataset.id) : ui.view === "collection" || (ui.view === "decks" && ui.decksTab === "ideas") ? T.gs(g).collection.map((e) => e.cardId) : ui.view === "tdeck" ? (T.gs(g).decks.find((d) => d.id === ui.tdeckId)?.zones ? ["main", "extra", "side"].flatMap((z) => T.gs(g).decks.find((d) => d.id === ui.tdeckId).zones[z].map((r) => r.cardId)) : []) : ui.view === "home" || ui.view === "decks" ? T.gs(g).decks.flatMap((d) => (d.zones.main || []).slice(0, 1).map((r) => r.cardId)) : [];
    const missing = ids.filter(id=>T.needsCardRefresh(g,T.cardOf(g,id)));
    const k = g + ui.view + Math.floor(Date.now()/3600000) + ":" + [...new Set(missing)].sort().join(",");
    if (missing.length && navigator.onLine && !autoLoaded.has(k)) {
      autoLoaded.add(k);
      T.ensureMany(g, missing, () => {}).then(() => navigationCurrent(screen) && (S.ui.view === "home" ? refreshHomeValueGlance() : render()));
    }
    return;
  }
  const deck = ui.view === "deck" ? currentDeck() : null;
  // Deck Power compares constructed lists with recent tournament decks for the same format.
  const mk = deck ? mtgMetaKey(deck) : null;
  if (mk && navigator.onLine && !autoLoaded.has("meta" + mk)) {
    const MS = metaState(mk);
    if (!MS.busy && (!MS.data || Date.now() - MS.at > 12 * 3600e3)) {
      autoLoaded.add("meta" + mk);
      loadMetaData(mk).then(() => navigationCurrent(screen) && render()).catch(() => {});
    }
  }
  if (deck && navigator.onLine && !autoLoaded.has(deck.id) && deck.cards.some((c) => !meta(c.name))) {
    autoLoaded.add(deck.id);
    resolveNames(deck.cards.map((c) => c.name)).then((r) => {
      if (r.total && navigationCurrent(screen)) render();
    });
  }
  if (ui.view === "decks" && ui.decksTab === "inspiration" && !ui.finder.cacheLoaded) loadPreconCache();
  if (ui.view === "decks" && ui.decksTab === "inspiration") loadMtgMeta();
  if (["sets","collection"].includes(ui.view) && (!ui.sets.list.length || !ui.sets.checkedAt || Date.now()<ui.sets.checkedAt || Date.now()-ui.sets.checkedAt>=864e5) && !ui.sets.busy && !ui.sets.error) loadSetIndex();
  if (ui.view === "set" && !ui.set.loaded && !ui.set.busy && !ui.set.error) loadSet(ui.set.code);
  if (ui.view === "decks" && ui.decksTab === "ideas" && !ui.ideas.cache.length && !ui.ideas.busy && !ui.ideas.ran) {
    ui.ideas.ran = true;
    setTimeout(() => navigationCurrent(screen) && buildIdeas(), 30);
  }
}

const tcgCtx = {};


// Every page remembers where you were. Going back (the browser's back, or a link to the page you
// came from, like "All sets") returns you to that spot instead of the top; going forward starts a
// new page at the top. Lists that fill in after the page draws (set grids, results) are waited for.
try { history.scrollRestoration = "manual"; } catch {}
const scrollMem = new Map();
let navDir = "", scrollRestore = 0;

function restoreScroll(top) {
  const run = ++scrollRestore, until = Date.now() + 2500;
  const stop = () => { scrollRestore++; off(); };
  const off = () => { for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) removeEventListener(e, stop, true); };
  for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(e, stop, { capture: true, once: true, passive: true });
  const step = () => {
    if (run !== scrollRestore) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    window.scrollTo(0, Math.min(top, Math.max(0, max)));
    if (max >= top - 2 || Date.now() > until) return off();
    requestAnimationFrame(step);
  };
  step();
}
// Public hashes stay compatible; entry metadata is the source of truth for the game.
let askNavigation=null;
let activeEntry = null, entrySequence = 0, navigationPending = false, navigationInstalling = false, suspendedGame = null, navigationReady = false, workspaceVisitRevision = 0;
const entryOrigins = new Map();
let rollbackHistoryId=null;
const makeEntry = (game, route, index) => ({ version:1, game, route, entryId:Date.now().toString(36)+"-"+(++entrySequence), index });
// A page re-renders several times while a set, binder or deck fills in (prices, details, owned counts).
// Each pass used to throw away every card image and decode it again, which made the grid blink.
// Loaded images are kept and moved into the new markup when the same picture is asked for again;
// the new tag's attributes win, so tier rings, classes and fallbacks stay current.
function collectLoadedArt(root){
  const map=new Map();if(!root?.querySelectorAll)return map;
  for(const im of root.querySelectorAll('img[src]')){if(!im.complete||!im.naturalWidth||im.hidden)continue;const src=im.getAttribute('src');const list=map.get(src);if(list)list.push(im);else map.set(src,[im]);}
  return map;
}
function reuseLoadedArt(root,map,skip){
  if(!map?.size||!root?.querySelectorAll)return;
  for(const fresh of root.querySelectorAll('img[src]')){
    if(skip?.has(fresh))continue;
    const list=map.get(fresh.getAttribute('src'));const old=list?.shift();if(!old)continue;
    for(const a of [...old.attributes])if(!fresh.hasAttribute(a.name))old.removeAttribute(a.name);
    for(const a of fresh.attributes)if(old.getAttribute(a.name)!==a.value)old.setAttribute(a.name,a.value);
    fresh.replaceWith(old);
  }
}
// A card page also redraws several times while it fills in (details, prices, history, owned counts),
// and each pass used to rebuild the header art and the big card: they blinked, replayed their
// entrance (header fading in, card swinging in with its shine) and restarted the header's slow drift.
// When the same card is redrawn, the parts that settle once (header glass, header art, big card) are
// kept whole if their markup is unchanged, so the big card keeps its foil and light layers too; other
// loaded pictures are reused, and running animations carry on from where they were.
const SHEET_STABLE=['.cs-bleed','.cs-hero','.cd-img'];
function collectSheetNodes(root){return root?.querySelectorAll?SHEET_STABLE.map(sel=>[...root.querySelectorAll(sel)]):null;}
// Returns the pictures inside the kept parts, which the image reuse pass must leave alone.
function keepSheetNodes(root,old,keptArt){
  const kept=new Set();
  if(!root?.querySelectorAll)return kept;
  SHEET_STABLE.forEach((sel,i)=>[...root.querySelectorAll(sel)].forEach((fresh,j)=>{
    const markup=fresh.outerHTML,was=old?.[i]?.[j];
    if(!was||was.sheetMarkup!==markup){fresh.sheetMarkup=markup;return;}
    fresh.replaceWith(was);
    for(const im of was.querySelectorAll('img')){kept.add(im);const list=keptArt?.get(im.getAttribute('src')),k=list?list.indexOf(im):-1;if(k>=0)list.splice(k,1);}
  }));
  return kept;
}
const SHEET_MOTION=['.cs-hero','.cs-banner .cs-art','.cd-img','.cs-bleed','.cs-panel'];
// A tab panel (the big card with its text on Overview) fades in when the card opens. Its own entrance is
// matched panel by panel, and a rebuilt panel that was already showing does not fade in again: each
// replay dimmed the big card and its text for a moment, several times while the page filled in.
const SHEET_MOTION_OWN=new Set(['.cs-panel']);
function captureSheetMotion(root){
  if(!root?.querySelectorAll)return null;
  return SHEET_MOTION.map(sel=>[...root.querySelectorAll(sel)].map(el=>({
    key:el.id||'',shone:el.dataset?.shone==='done',shining:el.classList?.contains('shine-once'),
    runs:(el.getAnimations?.({subtree:!SHEET_MOTION_OWN.has(sel)})||[]).filter(a=>a.animationName&&(a.startTime!=null||a.currentTime!=null)).map(a=>({name:a.animationName,pseudo:a.effect?.pseudoElement||null,start:a.startTime,t:a.currentTime}))
  })));
}
function restoreSheetMotion(root,saved){
  if(!saved||!root?.querySelectorAll)return;
  SHEET_MOTION.forEach((sel,i)=>[...root.querySelectorAll(sel)].forEach((el,j)=>{
    const own=SHEET_MOTION_OWN.has(sel),was=(el.id&&saved[i]?.find(w=>w.key===el.id))||(own&&el.id?null:saved[i]?.[j]);if(!was)return;
    // The big card already swept its light: it stays settled instead of swinging in again.
    if(was.shone)el.dataset.shone='done';
    if(was.shining){el.classList.add('shine-once');const run=was.runs.find(r=>r.name==='card-catch');setTimeout(()=>el.classList.remove('shine-once'),Math.max(0,1300-(run?.t||0)));}
    for(const a of el.getAnimations?.({subtree:!own})||[]){
      const run=was.runs.find(r=>r.name===a.animationName&&r.pseudo===(a.effect?.pseudoElement||null));
      // A panel whose fade had not begun yet shows at once rather than wait for it to restart.
      if(run&&(run.start!=null||!own)){if(run.start!=null)a.startTime=run.start;else a.currentTime=run.t;continue;}
      if(own&&a.animationName&&Number.isFinite(a.effect?.getComputedTiming?.().endTime))a.finish();
    }
  }));
}
// On a card page's first showing, the header art with the glass that carries it down the sheet, and the
// big card, each wait for their picture and then come in once. Shown before it, the blurred glass
// arrived first, the sharp art landed on it a moment later and the big card flashed an empty frame.
// A picture already loaded shows at once; a new printing's picture waits the same way.
const SHEET_SETTLE=[['art','.cs-bleed img, .cs-banner > .cs-hero img'],['card','.cd-img .cd-zoom img']];
function settleSheetArt(root){
  if(!root?.querySelectorAll||!root.dataset)return;
  const mark=(part,on)=>{const list=new Set((root.dataset.settling||'').split(' ').filter(Boolean));if(on)list.add(part);else list.delete(part);if(list.size)root.dataset.settling=[...list].join(' ');else delete root.dataset.settling;};
  root.settleState||={};
  for(const [part,sel] of SHEET_SETTLE){
    const pics=[...root.querySelectorAll(sel)],key=pics.map(im=>im.getAttribute('src')).join(' ');
    if(root.settleState[part]?.key===key)continue;
    const state={key};root.settleState[part]=state;
    if(pics.every(im=>im.complete)){mark(part,false);continue;}
    mark(part,true);
    const done=()=>{if(root.settleState[part]===state)mark(part,false);};
    Promise.all(pics.map(im=>im.decode?.().catch(()=>{}))).then(()=>(globalThis.requestAnimationFrame||setTimeout)(done));
    setTimeout(done,2500);
  }
}
const navigationStamp = () => ({ revision:navigation.revision, workspace:workspaceVisitRevision, game:T.game(), hash:location.hash });
const navigationCurrent = stamp => stamp.revision === navigation.revision && stamp.workspace === workspaceVisitRevision && stamp.game === T.game() && stamp.hash === location.hash;
function rememberScroll() { if(activeEntry) { scrollMem.set(activeEntry.entryId,window.scrollY); if(scrollMem.size>100)scrollMem.delete(scrollMem.keys().next().value); } }
function replaceEntry(entry) { history.replaceState({...history.state,cardstashy:entry},"",entry.route); }
function gameChangeBlocked({allowCardSheet=false,allowSettings=false}={}) {
  const chooser=S.ui.sheetCtx?.type === "game";
  return !!document.querySelector('#resetPassword')?.value || !!document.querySelector('#resetConfirm')?.value || !!document.querySelector('.tour[open], .zoom-overlay, [role="dialog"]') || [...document.querySelectorAll('dialog[open]')].some(d => !(allowSettings && d.id === "settingsDialog") && !(d.id === "sheet" && (chooser || allowCardSheet && ["card","tcard"].includes(S.ui.sheetCtx?.type))) && !d.matches?.("dialog.cf-dialog.closing"));
}
function suspendGame(target, workspace = false, kind = "") {
  if(suspendedGame){
    // A pending Undo may retain its source camera. A later game change or
    // unrelated replacement revokes that exception even before installation.
    if(target!==suspendedGame || workspace&&kind!=="undo")scanCtx.stopCamera?.();
    return true;
  }
  if(scanCtx.beforeGameChange?.(activeEntry?.game || T.game(),target,{workspace,kind}) === false)return false;
  suspendedGame=activeEntry?.game || T.game();
  dbInvalidate(false);
  if(T.isTcg())T.invalidateTcgSearch(T.game());
  if(S.ui.set?.busy) { S.ui.set.generation=(S.ui.set.generation||0)+1; S.ui.set.busy=false; }
  tcgCtx.invalidateNavigation?.();
  endHold(); heldTarget=null; browseCleanup?.(); browseCleanup=null;
  return true;
}
function clearGameContext() {
  closeSheet(false); sheetReturn=null; sheetTrail.clear(); routeTrail.length=0; pendingRoute=null;
  quickCard=null; comparison.cancel(); updateCompareTray(); S.ui.sheetBack=null;
  S.ui.deckId=null; S.ui.tdeckId=null; S.ui.tsetId=null;
  S.ui.shared={...S.ui.shared,code:"",deck:null,error:""};
}
function installNavigation(intent) {
    aiMatchups.cancel();
    const old=activeEntry, changedGame=old && old.game!==intent.game;
    const origin=entryOrigins.get(old?.entryId), returningParent=!changedGame && origin?.game===intent.game && origin.route===intent.hash ? origin : null;
    if(changedGame)clearGameContext();
    else if(S.ui.sheetCtx?.type === "printing-picker" || (old?.route!==intent.hash && (["matchup","matchup-import"].includes(S.ui.sheetCtx?.type) || sheetTrail.items?.some(item=>item.ctx?.type==="matchup"))))closeSheet(false);
    dismissRulesGuide();
    if(intent.mode === "push") {
      rememberScroll();
      if(old)replaceEntry({...old,scroll:window.scrollY});
      activeEntry=makeEntry(intent.game,intent.hash,(old?.index || 0)+1);
      history.pushState({...history.state,cardstashy:activeEntry},"",intent.hash);
      if(old)entryOrigins.set(activeEntry.entryId,old);
      if(entryOrigins.size>100)entryOrigins.delete(entryOrigins.keys().next().value);
    } else {
      activeEntry=intent.entry || makeEntry(intent.game,intent.hash,old?.index || 0);
      replaceEntry(activeEntry);
    }
    if(intent.wanted && intent.game!=="mtg")T.ui(intent.game).coll.show="wanted";
    if(suspendedGame){scanCtx.afterGameChange?.(intent.game);suspendedGame=null;}
    navDir=returningParent || intent.mode === "pop" && old && activeEntry.index<old.index ? "back" : "fwd";
    parseHash();
    navigationInstalling=true;
    try{render();}finally{navigationInstalling=false;navDir="";}
    if(intent.mode === "pop")restoreScroll(scrollMem.get(activeEntry.entryId) ?? activeEntry.scroll ?? 0);
    else if(returningParent)restoreScroll(scrollMem.get(returningParent.entryId) ?? returningParent.scroll ?? 0);
    else {scrollRestore++;window.scrollTo({top:0});}
}
const navigation = createNavigationQueue({
  readGame:T.game,
  persistGame:(game,current) => commit(s => {s.settings.game=game;}, {rerender:false,enrich:false,navigationWrite:true,guard:current}),
  pending:value => { navigationPending=value; const content=$("#content"); if(content){content.inert=value;content.setAttribute("aria-busy",String(value));} },
  install:installNavigation,
  failed:async (error,intent) => {
    // A superseded write may have completed. Reconcile to the still-visible game.
    if(activeEntry && T.game()!==activeEntry.game) {
      try{await commit(s=>{s.settings.game=activeEntry.game;},{rerender:false,enrich:false,navigationWrite:true});}
      catch{S.state.settings.game=activeEntry.game;}
    }
    if(suspendedGame){scanCtx.afterGameChange?.(suspendedGame);suspendedGame=null;}
    if(activeEntry) {
      restoreActiveHistory(intent);
    }
    navigationInstalling=true;try{render();}finally{navigationInstalling=false;}
    toast("Couldn’t switch games. Your current page and drafts are still here. "+(error.message || "Please try again."));
  },
});
// Undo/import/recovery/account adoption owns the workspace, including its game.
// Pause navigation while its existing serialized storage transaction settles.
// Older intents retire only on success; a failure lets the prior visit/intents resume.
workspaceTransition = {
  begin(next, {kind = "replace"} = {}) {
    if(!navigationReady)return null;
    // Legacy/blank workspaces intentionally omit game; resolve like T.game()
    // without adding or rewriting a saved setting during adoption.
    const source=activeEntry?.game || T.game(), target=GAMES[next.settings?.game] ? next.settings.game : "mtg";
    // Confirmed restore actions originate in Settings, which is not an editor.
    // Only those actions may retain that modal; passwords and other edits still block.
    if(gameChangeBlocked({allowCardSheet:kind==="undo"&&source===target,allowSettings:kind==="restore"||kind==="recovery-restore"}))throw Error("Close the current edit before replacing the workspace.");
    if(!suspendGame(target,true,kind))throw Error("Finish saving your scans before replacing the workspace.");
    const ticket=navigation.pause(); workspaceVisitRevision++;
    const route=source===target ? {game:target,hash:activeEntry?.route || normalizeRoute(location.hash)} : gameSwitchRoute(gameContext(source),target);
    return {ticket,source,route,undoSheet:kind==="undo"&&source===target&&["card","tcard"].includes(S.ui.sheetCtx?.type)?sheetSnapshot():null};
  },
  finished(transition) {
    if(!transition)return;
    const {ticket,route,undoSheet}=transition;
    // A newer user tab/link/traversal owns the destination. It must apply against
    // the adopted workspace, not let an older game write revive prior settings.
    try {
      if(!navigation.hasNewer(ticket)) {
        if(!undoSheet)clearGameContext(); entryOrigins.clear();
        installNavigation({...route,mode:"workspace",entry:makeEntry(route.game,route.hash,activeEntry?.index || 0)});
        if(undoSheet)refreshSheet();
      }
    } finally {navigation.resume(ticket,true);}
  },
  failed(transition) {
    if(!transition)return;
    if(!navigation.hasWork && suspendedGame) {scanCtx.afterGameChange?.(suspendedGame);suspendedGame=null;}
    navigation.resume(transition.ticket);
    if(!navigation.busy)render();
  },
};
function gameContext(source=activeEntry?.game || T.game()) {
  return {game:source,hash:activeEntry?.route || location.hash,view:S.ui.view,collectionTab:source==='mtg'?S.ui.collTab:T.ui(source).coll.tab,collectionShow:source==='mtg'?'':T.ui(source).coll.show,decksTab:S.ui.decksTab,origin:S.ui.sheetCtx?.origin};
}
function restoreActiveHistory(intent) {
  const distance=intent.mode === "pop" ? activeEntry?.index-intent.entry?.index : 0;
  if(Number.isInteger(distance)&&distance) {
    if(rollbackHistoryId===intent.entry?.entryId)return;
    rollbackHistoryId=intent.entry?.entryId;history.go(distance);
  } else if(activeEntry)replaceEntry(activeEntry);
}
function navigate(intent) {
  if(!navigationReady)return Promise.resolve(false);
  if((askNavigation?.active||askNavigation?.busy)&&!["pop","boot"].includes(intent.mode))return askNavigation.leave(true).then(()=>navigate(intent));
  const current=activeEntry || {game:T.game(),route:normalizeRoute(location.hash)};
  intent.hash=normalizeRoute(intent.hash);
  if(!navigation.busy && current.game===intent.game && current.route===intent.hash && !["pop","boot"].includes(intent.mode)) {render();return Promise.resolve(false);}
  if(intent.game!==current.game && (gameChangeBlocked() || !suspendGame(intent.game))) {
    if(intent.mode === "pop") {
      restoreActiveHistory(intent);
    }
    toast("Finish saving or close the current edit before switching games.");return Promise.resolve(false);
  }
  if(current.route!==intent.hash && !navigation.busy && !suspendedGame) {
    dbInvalidate(false); if(T.isTcg())T.invalidateTcgSearch(T.game());
    tcgCtx.invalidateNavigation?.();
    if(S.ui.set?.busy){S.ui.set.generation=(S.ui.set.generation||0)+1;S.ui.set.busy=false;}
  }
  return navigation.request(intent);
}
function switchGame(game) {
  if(!GAMES[game])return Promise.resolve(false);
  const source=activeEntry?.game || T.game();
  if(game===source && !navigation.busy)return Promise.resolve(false);
  const context=gameContext(source);
  const target=game===source ? {game,hash:activeEntry.route} : gameSwitchRoute(context,game);
  return navigate({...target,mode:game===source?'replace':'push'});
}
function applyHistory() {
  if(playerMatHost?.snapshot()?.phase==='playing'){
    const hash=normalizeRoute(location.hash),entry=historyEntry(history.state,hash);
    if(entry?.entryId!==activeEntry?.entryId||hash!==activeEntry?.route){restoreActiveHistory({mode:entry?'pop':'legacy',entry});playerMatHost.requestExit();}
    return;
  }
  if(askNavigation?.historyChanged())return;
  if(settingsPopup.historyChanged())return;
  if(!navigationReady)return;
  const hash=normalizeRoute(location.hash), known=historyEntry(history.state,hash);
  if(known?.entryId===activeEntry?.entryId)rollbackHistoryId=null;
  else if(known?.entryId===rollbackHistoryId)return;
  if(known && known.entryId===activeEntry?.entryId && known.route===activeEntry.route && !navigation.busy)return;
  rememberScroll();
  const entry=known || makeEntry(activeEntry?.game || T.game(),hash,(activeEntry?.index || 0)+1);
  // popstate and hashchange can describe the same traversal while its game write waits.
  if(navigationPending && pendingHistoryId===entry.entryId)return;
  pendingHistoryId=entry.entryId;
  void navigate({game:entry.game,hash,entry,mode:known?'pop':'legacy'}).finally(()=>{if(pendingHistoryId===entry.entryId)pendingHistoryId=null;});
}
let pendingHistoryId=null;
window.addEventListener("popstate",applyHistory);
window.addEventListener("hashchange",applyHistory);
// One Back for the whole app (Android's system Back gesture/button calls it through the native shell): the
// topmost layer closes first (a dropdown, the pack, a card page one step at a time), then the screen returns along
// the app's own history; a screen opened cold returns to its parent. Only with nothing left does Back leave the app.
const dialogOpenedAt=new WeakMap();let dialogTick=0;
if(typeof MutationObserver!=='undefined'&&document.documentElement)new MutationObserver(records=>{for(const r of records)if(r.target.tagName==='DIALOG'&&r.target.open)dialogOpenedAt.set(r.target,++dialogTick);}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
const topDialog=()=>[...document.querySelectorAll('dialog[open]')].sort((a,b)=>(dialogOpenedAt.get(b)||0)-(dialogOpenedAt.get(a)||0))[0]||null;
const parentRoute=hash=>/^#wiki\//.test(hash)?'#wiki':/^#(?:t?set)\//.test(hash)?'#sets':/^#(?:t?deck)\//.test(hash)?'#decks':/^#collection\/./.test(hash)?'#collection':'#home';
let backBusy=0;
function appBack(){
  const matchPhase=playerMatHost?.snapshot()?.phase;
  if(matchPhase==='playing'){playerMatHost.requestExit();return true;}
  if(matchPhase==='finished'){closePlayerMat();return true;}
  // A second Back while the first is still settling (a fast double swipe) does nothing rather than skipping a level.
  if(Date.now()-backBusy<250)return true;backBusy=Date.now();
  if(askNavigation?.busy)return true;
  const top=topDialog();
  if(top){
    if(top.id==='sheet'){if(S.ui.sheetCtx?.type!=='printing-picker'&&askNavigation?.back())return true;if(sheetTrail.length||S.ui.sheetCtx?.type==='printing-picker')A.sheetHistoryBack();else closeSheet();return true;}
    // Each dialog keeps its own Escape handling (the pack disposes itself, settings restore history…).
    const cancel=new Event('cancel',{cancelable:true});if(top.dispatchEvent(cancel)&&top.open)top.close();return true;
  }
  // Home is the root: Back there leaves the app (it never walks back through earlier game switches).
  const hash=normalizeRoute(location.hash);
  if(!hash||hash==='#home'||hash==='#')return false;
  if((activeEntry?.index||0)>0){history.back();return true;}
  void navigate({game:T.game(),hash:parentRoute(hash),mode:'replace'});return true;
}
globalThis.cardstashyBack=()=>{try{return appBack();}catch{return false;}};
// App links use the same history path, including same-hash game changes.
document.addEventListener("click",e=>{
  const a=e.target.closest?.('a[href^="#"]');
  if(!a || a.tagName!=="A" || e.defaultPrevented || e.button>0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
  e.preventDefault();go(a.getAttribute('href'));
},true);
// Old page actions cannot mutate a newly committed game's workspace while a write waits.
for(const name of ['click','input','change'])document.addEventListener(name,e=>{
  if(navigationPending && !e.target.closest?.('#gameTabs,[data-act="setGame"],a[href^="#"],[data-nav]')){e.preventDefault();e.stopImmediatePropagation();}
},true);

/* =========================================================
   Event delegation
   ========================================================= */

const A = {}; // click actions
wikiPageControllers=Object.fromEntries(['mtg','ygo','ptcg'].map(game=>[game,createMtgWikiPageController({game,active:()=>S.ui.view==='wiki'&&T.game()===game,root:()=>$('#content'),scope:()=>{const captured=mutationScope();return()=>mutationCurrent(captured);},navigate:(topic,{query=false}={})=>go('#wiki'+(topic?'/'+encodeURIComponent(topic)+(query?'/search':''):''))})]));
const wikiCardHandoff=createWikiCardHandoff({lookup:path=>api(path),openCard:printing=>A.card({dataset:{name:printing.name,readOnly:'true'},printing}),scope:()=>{const captured=mutationScope(),screen=navigationStamp();return()=>mutationCurrent(captured)&&navigationCurrent(screen)&&T.game()==='mtg';},notify:toast});
createWikiDeckHandoff({A,article:()=>currentWikiPage()?.state.response,game:T.game,scope:()=>{const captured=mutationScope(),screen=navigationStamp();return()=>mutationCurrent(captured)&&navigationCurrent(screen);},lookup:(_game,name)=>meta(name),hydrate:(names,status)=>resolveNames(names,status),openProven:spec=>tcgCtx.openProven(spec),notify:toast,
 exportText:text=>download('CardStashy-wiki-deck.txt',text,'text/plain'),
 card:(game,row,current)=>{if(!current())return null;const target=parseWikiCardLink(row.cardUrl,game);if(target?.kind==='printing')return wikiCardHandoff.open(target);if(row.set&&row.number)return toast('The linked printing could not be matched.');return A.card({dataset:{name:row.name,readOnly:'true'}});},
 importDeck:snapshot=>{deckImportSheet({text:snapshot.text,name:snapshot.title,format:snapshot.format||'60-card casual',commander:snapshot.commander,destination:'new',url:snapshot.source.url,kind:'Community deck',description:`Source decklist from ${snapshot.source.name}: ${snapshot.source.title}.`});if(!snapshot.format){const field=$('#dImpFormat'),choice=document.createElement('option'),preview=$('#dImpPreviewBtn');choice.value='';choice.textContent='Choose a format';choice.disabled=true;choice.selected=true;field.prepend(choice);field.value='';preview.disabled=true;$('#dImpCommanderRow').style.display='none';field.addEventListener('change',()=>{preview.disabled=!field.value;});}}
});
const deckPipeline=createDeckPipeline({S,T,api,resolve,resolveNames,cacheCard,meta,priceOf,inv,tcgCtx});
const randomBuildSeed=async request=>{if(request.game!=='mtg')return deckPipeline.resolveSeed(request);const f=formatOf(request.format),theme=String(request.theme||'').replace(/[^\p{L}\p{N} '-]/gu,'').slice(0,80);return cacheCard(await api('/cards/random?'+new URLSearchParams({q:`${f.legality?'f:'+f.legality:'game:paper'} -t:land ${f.commander?'is:commander':'-t:instant -t:sorcery'} ${theme?`(t:"${theme}" or o:"${theme}")`:''}`})));};
const deckExperience=createDeckExperience({pipeline:deckPipeline,A,S,T,meta,game:T.game,
 identity:()=>{const account=accountGeneration;return ()=>!accountLocked&&account===accountGeneration;},
 coachHooks:(result,deck)=>result.request.game==='mtg'?V.mtgCoachHooks(deck,result.power):T.tcgCoachHooks(result.request.game,deck,T.SOURCES[result.request.game].formats.find(f=>f.id===result.request.format),result.power),
 scope:()=>{const scope=mutationScope(),stamp=deckWorkspaceSignature(S.state);return ()=>mutationCurrent(scope)&&deckWorkspaceSignature(S.state)===stamp;},
 root:()=>$('#sheetBody'),isOpen:()=>$('#sheet').open&&S.ui.sheetCtx?.type==='deck-flow',
 paint:html=>{$('#sheetBody').innerHTML=html;wireSheetBack();},open:(html,request)=>openSheet(html,{type:'deck-flow',request}),
 onInput:fn=>document.addEventListener('input',e=>{if(e.target.matches('[data-flow-field]'))fn(e);}),
 random:randomBuildSeed,
 save:async(result,current)=>{const write=scopedCommit(),r=result.request,id=uid(),name=(r.seedCard?.name||result.deck.buildAround||'My deck')+' · '+r.formatName;
  if(!current())throw Error('Your workspace changed. Rebuild this deck.');
  const d=r.game==='mtg'?withSnapshot({...structuredClone(result.deck),id,name,budget:r.budget,versions:[]},'Generated'):{...structuredClone(result.deck),id,name,format:r.format,createdAt:new Date().toISOString()};
  await write(state=>{if(!current())throw Error('Your workspace changed.');if(r.game==='mtg')state.decks.push(d);else{state.tcg||={};state.tcg[r.game]||=T.gs(r.game);state.tcg[r.game].decks.push(d);}},{msg:'Saved to My decks.'});
 },export:text=>download('CardStashy-deck.txt',text,'text/plain'),
 card:async(game,row)=>{const account=accountGeneration;
  // A result from another game opens its card in that game; the assistant (whose conversation is kept
  // per game) closes first, since an open dialog otherwise holds the game switch.
  if(T.game()!==game){closeAsk();await switchGame(game);}if(account!==accountGeneration||accountLocked||T.game()!==game)return;return game==='mtg'?A.card({dataset:{name:row.name}}):A.tCard({dataset:{id:row.id,...(game==='ptcg'?{setVariant:row.selection?.variant||''}:{printing:row.selection?.printingKey||'',edition:row.selection?.edition||''})}});}
});
A.aiDeckReview = t => showAiReview(t.dataset.ai, render);
const C = {}; // change handlers
C.chooseLocation = t => chooseLocation(t);
const I = {}; // input handlers
// Branch beta setup uses the real account workspace and shared deck renderers.
// It does not start a manual/cosmetic game or adopt the candidate rules engine.
const readPlayAccount=()=>{const a=cloudInfo();return {user:a.user?{id:a.user.id}:null,profile:a.profile,art:{avatar:a.art?.avatar||S.state.settings.cardAvatar||null},switching:a.switching,locked:accountLocked,accountGeneration};};
// The Play table's decks: every Play deck and every Collection deck. Practice can use any of them;
// Quick Play shows them all but greys out any deck missing cards from your Trunk (Randall 3 Nov 22:31Z-23:06Z).
const PLAY_SINGLETON=['Commander','Standard Brawl','Oathbreaker'];
// The free Commander precons live only in the Play deck pickers (Practice, Quick Play, Multiplayer),
// never in Decks or the Trunk, and always play (Randall 4 Nov 00:40Z; data/play-starters/precons.json).
let freePrecons=null;
function loadFreePrecons(){if(freePrecons)return;freePrecons=[];fetchJSON('/data/play-starters/precons.json').then(j=>{freePrecons=(j?.decks||[]).filter(d=>d.format==='Commander').map(d=>({id:'free:'+d.key,name:d.name,format:'Commander',commander:d.rows.find(r=>r.commander)?.name||'',cards:d.rows.map(r=>({name:r.name,qty:r.qty,...(r.id?{printingId:r.id}:{})})),side:[],free:true,unlocked:true}));if(S.ui.view==='play')refreshPlayMenu();
 // Every free deck's commander art loads up front, so no picker tile waits on a lookup that never ran.
 const lead=[...new Set(freePrecons.map(d=>d.commander).filter(Boolean))];if(lead.length)resolveNames(lead,()=>{},false,()=>!accountLocked).then(()=>{if(S.ui.view==='play')refreshPlayMenu();}).catch(()=>{});}).catch(()=>{freePrecons=null;});}
function playTableDecks(){let st={};try{st=playEcon.snapshot().state||{};}catch{}const owned=ownedByName(st.cards||[]);if(st.wallet)loadFreePrecons();
 return [...(st.decks||[]).map(d=>{const row=r=>({name:String(r.name||''),qty:Math.max(1,r.qty|0),...(r.id?{printingId:String(r.id)}:{})}),cards=(d.cards||[]).filter(r=>r.board!=='side').map(row),side=(d.cards||[]).filter(r=>r.board==='side').map(row),format=d.format||'Standard';
  const commander=PLAY_SINGLETON.includes(format)?(cards.find(r=>r.qty===1&&/Legendary.*(Creature|Planeswalker)/.test(meta(r.name)?.type_line||''))?.name||''):'';
  return {id:d.id,name:d.name||'Untitled deck',format,commander,cards,side,unlocked:deckShortfall(cards,owned,new Map()).complete};}),
  ...(freePrecons||[]),
  ...(S.state.decks||[]).map(d=>({...d,collection:true,unlocked:deckShortfall((d.cards||[]).filter(r=>!r.board||r.board==='main'),owned,new Map()).complete}))];}
const playTableDeck=id=>playTableDecks().find(d=>d.id===id)||null;
const playLockedDecks=()=>new Set(playTableDecks().filter(d=>!d.unlocked).map(d=>d.id));
const playSetup = createPlaySetup({
  readAccount:readPlayAccount,
  readDecks:()=>playTableDecks(),
  parseImport:text=>parsePlayDeckImport(text,{parseDeckImport}),
  resolveNames:async names=>{const owner=cloudInfo().user?.id,generation=accountGeneration,current=()=>!accountLocked&&generation===accountGeneration&&owner===cloudInfo().user?.id;await resolveNames(names,()=>{},false,current);return {failed:current()?names.filter(name=>!meta(name)):[]};}
});
// One finished random deck per format waits in the background (Deck Forge
// builder, Casual, Varied), so Random and Quick Play don't wait on a build.
const playRandomProducer=createRandomDeckProducer({pipeline:deckPipeline,pickSeed:randomBuildSeed});
const playRandomQueue=createRandomDeckQueue({produce:playRandomProducer,readScope:()=>[cloudInfo().user?.id,accountGeneration,accountLocked],idle:()=>!document.hidden&&!playStarting&&!playerMatHost&&!playerMatRoot&&!practicePregame});
let playRandomWarmAt=0;
const warmPlayRandom=()=>{if(!cloudInfo().user?.id||accountLocked||Date.now()-playRandomWarmAt<30000)return;playRandomWarmAt=Date.now();const f=playSetup.snapshot().match.format;playRandomQueue.warm([...new Set([f,'Commander','Standard'])].filter(x=>RANDOM_DECK_FORMATS.includes(x)).flatMap(format=>[{format,targetBracket:null,deckStyle:'classic'},{format,targetBracket:null,deckStyle:'classic',power:'strong'}]));};
const playBuilders=Object.fromEntries(['player','opponent','cpu3','cpu4'].map(seat=>[seat,createPracticeOpponentBuilder({pipeline:deckPipeline,pickSeed:randomBuildSeed,queue:playRandomQueue,produce:playRandomProducer,
 readScope:()=>[cloudInfo().user?.id,accountGeneration,accountLocked,playSetup.snapshot().match.format],
 onSelect:deck=>playSetup.chooseTemporary(deck,{seat,sourceKind:'random'}),onChange:()=>refreshPlayMenu()})]));
const practiceOpponentBuilder=playBuilders.opponent;
// The deck and source in any seat: you, CPU 2, or a pod seat (CPU 3, CPU 4).
const playSeatDeck=(state,seat)=>seat==='player'?state.selected:seat==='opponent'?state.opponent:state.podDecks?.[seat]||null;
const playSeatSource=(state,seat)=>seat==='player'?state.selectedSource:seat==='opponent'?state.opponentSource:state.podSources?.[seat]||null;
const playBrowseSeat=state=>state.playStyle==='quick'?'player':state.inspectedSeat;
let playSources={scope:null,community:[],statuses:{}};
function currentPlaySources(){const scope=JSON.stringify([cloudInfo().user?.id||null,accountGeneration,accountLocked]);if(playSources.scope!==scope)playSources={scope,community:[],statuses:{}};return playSources;}
function readPlaySources(){const state=playSetup.snapshot(),cache=currentPlaySources(),format=state.match.format;return playSourceEntries({format,precons:S.ui.finder.precons,metaData:metaState('mtg:'+(format==='Commander'?'EDH':format)).data,community:state.profile.signedIn?cache.community:[],references:state.profile.signedIn?S.state.references:[]});}
const playSaver=createPlayDeckSaver({readScope:()=>({owner:cloudInfo().user?.id,generation:accountGeneration,locked:accountLocked}),readDecks:()=>S.state.decks,newId:uid,writeDeck:async deck=>{const write=scopedCommit();await write(st=>{st.decks.push(withSnapshot(deck,'Saved from Play'));},{enrich:false,msg:'Deck saved to Your decks.'});}});
const savedPlayCopy=deck=>playSaver.savedId(deck);
async function savePlayDeck(deck){const id=await playSaver.save(deck);refreshPlayMenu();return id;}
const cancelPlayBuilds=()=>{for(const builder of Object.values(playBuilders))builder.cancel();};
let quickStatus={busy:false,error:null},quickSequence=0;
A.playPlaymat=t=>{setPlaymatChoice(t.dataset.playmat);refreshPlayMenu();document.querySelector('.pl-mat>summary')?.focus({preventScroll:true});};
// Play home picks the mode; Quick Play and Practice then share one lobby. Inspect is a sheet over it.
let playView='home',playInspectOpen=false,playStageMode='quick',playSearchOpen=false;
// Quick Play and Practice: the deck search opens from the head's search button (it stays open while a query is typed).
A.playToggleSearch=()=>{playSearchOpen=!playSearchOpen;refreshPlayMenu();if(playSearchOpen)requestAnimationFrame(()=>document.getElementById('playDeckSearch')?.focus?.());};
// The Play stage: a mode tile only changes what the gold Play opens.
A.playStageMode=t=>{playStageMode=t.dataset.stageMode||'quick';refreshPlayMenu();};
A.playQuestTab=t=>questJump(t.dataset.questKind||'daily');
A.playOpenMode=t=>{if(t.dataset.playStyle==='quick'&&t.dataset.playDirect==='true')return quickStartNow(t);if(t.dataset.playStyle==='social'&&challenges[0]&&!letter)showLetter(challenges[0]);playView='lobby';playInspectOpen=false;A.playStyle(t);scrollTo({top:0});document.getElementById('playTitle')?.focus?.({preventScroll:true});};
// Quick Play with a deck already chosen goes straight into the match against a matched CPU (Randall,
// 1 Nov): no second pick on the setup screen. If the match can't open (sign-in, screen, a deck the engine
// refuses), the setup screen shows why, and it stays one tap away through "Change deck".
async function quickStartNow(t){A.playStyle(t);playInspectOpen=false;
 if(!playSetup.snapshot().selected){playView='lobby';refreshPlayMenu();return;}
 await A.playStartCandidate();
 if(!playerMatHost&&!practicePregame&&!playerMatRoot){playView='lobby';refreshPlayMenu();scrollTo({top:0});}}
A.playChangeDeck=t=>{playView='lobby';playInspectOpen=false;A.playStyle(t);scrollTo({top:0});A.playFocusDecks?.();};
A.playHome=()=>{playView='home';playInspectOpen=false;refreshPlayMenu();scrollTo({top:0});};
// Play progression (play-progression.md): the Play collection, coins, seals and packs. The server
// grants everything; this only asks it and shows the answer. Nothing here touches the real collection.
// Wallet and card-fact changes that land together (busy, result, done) share one Play repaint instead of a full
// render each; it runs before the awaiting button handler continues, so handlers still see the new screen.
let playPaint=false,storyPaint=0;
const playRepaint=()=>{if(playPaint)return;playPaint=true;queueMicrotask(()=>{playPaint=false;refreshPlayMenu();});};
// Story acts arrive one by one from the network: they share one repaint per frame.
const storyRepaint=()=>{if(!storyPaint)storyPaint=(globalThis.requestAnimationFrame||(f=>setTimeout(f,16)))(()=>{storyPaint=0;refreshPlayMenu();});};
// Live achievement toasts: compare the done steps of each new server state with the last one (play-achievement-toasts.js).
// A refresh or a fresh account only resets the baseline, so opening the app never replays old deeds.
let achSeen=null,achState=null;
const achToasts=createAchievementToasts({mount:el=>mountFeedback(el),unmount:el=>el.remove(),haptic,sound:id=>appSound(id,{gap:0,volume:.6}),
 onOpen:t=>{playView='deeds';econUi.deedTab=t.tab;if(document.body.classList.contains('practice-table-open'))return;if(S.ui.view==='play'){refreshPlayMenu();scrollTo({top:0});}else go('#play');}});
function achWatch(){const snap=playEcon.snapshot(),s=snap.state;if(s===achState)return;achState=s;if(!s?.counters){achSeen=null;return;}
 if(snap.loading||!achSeen){achSeen=doneSteps(s);return;}const fresh=newlyEarned(achSeen,s,s.config||{});achSeen=doneSteps(s);achToasts.push(fresh);}
const playEcon=createPlayEcon({getAccessToken:cloudAccessToken,onChange:()=>{achWatch();setPlayStyles(playEcon.snapshot().state?.styles||[]);syncPlayChrome();if(S.ui.view==='play')playRepaint();else if(S.ui.lens==='play'&&S.ui.view==='set')render();}});
// The Trunk sort sticks until the player picks another (default: Recently added).
function savedEconSort(){try{return localStorage.getItem('cardstashy-play-sort')||'';}catch{return '';}}
// The deck builder's own filters (bench-filter.js): the bar's colours, the Filters panel, its Sort (kept on this device) and the list's sort.
function savedBenchSort(){try{const v=localStorage.getItem('cardstashy-play-bench-sort')||'mv';return BENCH_SORT_KEYS.has(v)?v:'mv';}catch{return 'mv';}}
const freshBench=()=>({colors:[],filter:emptyBench(savedBenchSort()),open:false,deckSort:'type'});
let econUi={query:'',cardQuery:'',rarity:'',press:null,check:null,sort:savedEconSort(),bench:freshBench()},econSeen=null;
const econFacts=createCardFacts({onChange:()=>{if(S.ui.view==='play'&&ECON_VIEWS.has(playView))playRepaint();}});
// Read the wallet once per signed-in account per visit to Play; a new account starts clean.
// Rich presence (play-presence.js): what accepted friends see. A match line comes from the open table.
function presenceMatch(){try{if(!playerMatRoot)return null;const s=playerMatHost?.snapshot?.(),turn=s?.game?.status?.surface?.turn,setup=playSetup.snapshot();
 if(playerMatRoot.classList.contains('st-match'))return {kind:'story',act:storyUi.act,battle:storyBattle()?.title||'',turn};
 if(/^Friend/.test(playerMatRoot.getAttribute('aria-label')||''))return {kind:'friend',format:setup?.match?.format||'',turn};
 return {kind:setup?.playStyle==='practice'?'practice':'quick',format:setup?.match?.format||'',turn};}catch{return null;}}
const presence=createPresence({read:()=>({view:S.ui.view,playView,match:presenceMatch()}),send:(action,payload)=>presenceRequest(action,payload),enabled:()=>!!cloudInfo()?.user?.id&&presenceShared()});
C.setPresence=t=>{if(!rememberPresence(t.checked)){t.checked=!t.checked;return toast('Could not save that setting.');}void presence.setShare(t.checked);toast(t.checked?'Friends can see what you’re playing.':'Friends no longer see what you’re playing.');};
const econWake=()=>{const id=cloudInfo()?.user?.id||null;if(id===econSeen)return;if(id){presence.start();if(!presenceShared())void presenceRequest('hide');}if(econSeen!==null)playEcon.clear();econSeen=id;econUi={query:'',cardQuery:'',rarity:'',press:null,check:null,sort:savedEconSort(),bench:freshBench()};playView=ECON_VIEWS.has(playView)?'home':playView;if(id)setTimeout(()=>{if(econSeen!==id)return;playEcon.refresh().then(()=>econSeen===id&&playEcon.login()).then(l=>{if(econSeen===id&&l?.fresh)void showDailyLogin(l,{sound:()=>{haptic('success');appSound('PACK-005',{volume:.5,gap:0});}});}).catch(()=>{});},0);};
const econFocus=()=>requestAnimationFrame(()=>document.getElementById('playTitle')?.focus?.({preventScroll:true}));
A.playEconView=t=>{const v=t.dataset.econView;if(!ECON_VIEWS.has(v))return;playView=v;if(t.dataset.econTab)econUi.deedTab=t.dataset.econTab;if(v==='decks')loadPreconIndex();playInspectOpen=false;refreshPlayMenu();scrollTo({top:0});if(v==='shop'&&t.dataset.econFocus==='press')requestAnimationFrame(()=>document.querySelector('.pe-forge')?.scrollIntoView({block:'center',behavior:'smooth'}));else econFocus();};
// Secret Lair (play-secret-lair.js): this week's bundle, and the rare art styles rewards unlock.
const slToast=style=>{if(!style?.id)return;playEcon.noteStyle(style);setTimeout(()=>{toast(`Secret Lair art unlocked: ${style.n}.${style.card?' The card came with it.':''} Pick it in the card view.`);haptic('tick');},900);};
A.playEconReroll=async t=>{const weekly=t.dataset.econLevel==='weekly';try{await playEcon.reroll(t.dataset.econLevel,t.dataset.econId);toast(weekly?'Weekly quest swapped. One swap a week.':'Quest swapped. One swap a day.');haptic('tick');}catch{}};
A.playEconSlOffer=async t=>{const st=playEcon.snapshot().state?.secretLairStore;try{await playEcon.secretLairCard(t.dataset.econCard,t.dataset.econPay==='seal'?'seal':'coins',st?.week);const c=st?.offers?.find(x=>x.id===t.dataset.econCard);toast(`${c?.n||'The card'} is yours, in its Secret Lair art.`);haptic('tick');}catch{}};
A.playEconSecretLair=async t=>{try{const out=await playEcon.secretLair(t.dataset.econWeek);toast(`${out.secretLair?.title||'Secret Lair'} is yours. Every card is in your Trunk, in its Secret Lair art.`);haptic('tick');}catch{}};
A.playCardStyle=async t=>{try{await playEcon.style(t.dataset.oracle,t.dataset.print||null);refreshSheet?.();}catch{}};
A.playEconBuy=async t=>{try{await playEcon.buy(t.dataset.econSet);toast('Pack bought. It is waiting in Packs.');}catch{}};
// The Forge: strike lower seals into the next rarity; the new seal flares where it lands.
A.playEconForge=async t=>{const to=t.dataset.econTo,times=Number(t.dataset.econTimes)||1;try{const out=await playEcon.forge(to,times);haptic('success');appSound('PACK-005',{volume:.5,gap:0});
 const name={u:'uncommon',r:'rare',m:'mythic'}[to];toast(`Forged ${times} ${name} seal${times>1?'s':''}.`);
 requestAnimationFrame(()=>document.querySelectorAll(`.pe-forge-seal[data-seal="${to}"]`).forEach(el=>{el.classList.remove('struck');void el.offsetWidth;el.classList.add('struck');}));return out;}catch{}};
A.playEconCraft=async t=>{try{const out=await playEcon.craft(t.dataset.econCard);toast(out.card.name+' added to your Play collection.');}catch{}};
A.playEconRetry=()=>{playEcon.refresh();};
A.playCardHolo=async t=>{try{const out=await playEcon.holo(t.dataset.oracle);haptic('success');toast(`${out.holo.name} is now holo. It has its own tile in your Trunk.`);refreshSheet?.();}catch{}};
A.playEconDeedTab=t=>{econUi.deedTab=t.dataset.value||'journey';refreshPlayMenu();};
// Glory titles: open the picker, wear one (kept on this device, play-titles.js), close it.
A.playEconTitles=()=>{econUi.titleOpen=true;refreshPlayMenu();};
A.playEconTitlesClose=()=>{econUi.titleOpen=false;refreshPlayMenu();};
A.playEconTitlePick=t=>{saveTitle(t.dataset.title||'');econUi.titleOpen=false;refreshPlayMenu();};
// A claim lands like a reward: a jingle and haptic at the button, then the coins, seals and packs fly into the purse (reward-flight.js).
A.playEconClaim=async t=>{const {econKind:kind,econId:id,econStep:step}=t.dataset;const from=t.getBoundingClientRect(),before=purse(playEcon.snapshot().state);try{const out=await playEcon.claim(kind,id,step===undefined?undefined:Number(step));slToast(out.style);t.closest('.pd-card,.pd-quest')?.classList.add('struck');rewardFlight({from,delta:out.delta||{},before,big:kind==='ach'||kind==='weekly-all'});const d=out.delta||{},bits=[d.coins&&d.coins+(d.coins===1?' coin':' coins'),d.packs?.length&&d.packs.length+(d.packs.length===1?' pack':' packs'),...Object.entries(d.seals||{}).map(([k,v])=>v+' '+({c:'common',u:'uncommon',r:'rare',m:'mythic'})[k]+(v===1?' seal':' seals')),d.xp&&d.xp+' XP'].filter(Boolean);toast(bits.length?'Claimed: '+bits.join(', ')+'.':'Claimed.');}catch{}};
// The result banner's goals are the account's own server quests, with this match already counted:
// today's two quests and the weekly closest to done. Practice moves no quest, so it shows none.
function resultGoals(m){
 const s=playEcon.snapshot().state;if(!m||!cloudInfo()?.user?.id||!s?.wallet)return null;
 const mode=m.story?'story':m.friend?'friend':m.playStyle==='practice'?'practice':'quick';if(mode==='practice')return [];
 const day=playDay(-new Date().getTimezoneOffset()),before=s.counters||{},after={...before};
 for(const [k,v] of Object.entries(matchCounters({...m,mode},day,{friendsToday:before[`d:${day}:friend_matches`]||0})||{}))after[k]=(after[k]||0)+v;
 const was=questRows({counters:before,claimed:s.claimed||[],day}),now=questRows({counters:after,claimed:s.claimed||[],day}),old=new Map([...was.daily,...was.weekly].map(q=>[q.ref,q]));
 const week=[...now.weekly].sort((a,b)=>Number(a.done)-Number(b.done)||b.have/b.need-a.have/a.need)[0];
 return [...now.daily.filter(q=>q.level!=='first'),week].filter(Boolean).map(q=>({id:q.id,label:q.label,need:q.need,have:q.have,done:q.done,justDone:q.done&&!old.get(q.ref)?.done}));
}
// Finished matches move Play quests and achievements (Practice only its own honour deeds; friend matches count as played).
addEventListener('play:match-recorded',e=>{const m=e.detail||{};if(!cloudInfo()?.user?.id)return;const mode=m.story?'story':m.friend?'friend':m.playStyle==='practice'?'practice':'quick';
 const id=(crypto.randomUUID?.()||String(Date.now())+Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9_-]/g,'');
 const f=m.facts||{},facts={};for(const k of ['myTurns','minLife','startLife','maxLife','lifeGained','oppBigTurn','oppPoison','oppLibraryMin','oppHandMin','maxHand','maxCreatures','maxTokens','maxLands','maxPower','maxAttackers','maxFlyers','maxCounters','maxAttach','oppMaxCreatures','oppWipes','kills','losses','turnedUp'])if(Number.isSafeInteger(f[k]))facts[k]=f[k];if(f.tribes)facts.maxTribe=Math.max(0,...Object.values(f.tribes).filter(Number.isSafeInteger));
 playEcon.reportMatch({id,mode,outcome:m.outcome,format:m.format,turns:m.turns,myTurns:m.myTurns,life:m.life,opponentLife:m.opponentLife,onPlay:m.onPlay,durationMs:m.durationMs,colors:m.colors,seats:m.seats,difficulty:m.difficulty,facts:m.facts?facts:undefined});});
A.playEconRarity=t=>{econUi.rarity=t.dataset.econRarity||'';refreshPlayMenu();};
I.playEconSetQuery=t=>{econUi.setQuery=t.value;refreshPlayMenu();const f=document.querySelector('[data-input="playEconSetQuery"]');f?.focus({preventScroll:true});try{f.setSelectionRange(t.value.length,t.value.length);}catch{}};
A.playEconSetFormat=t=>{econUi.setFormat=t.dataset.value||'';refreshPlayMenu();};
I.playEconSetSearch=t=>{econUi.shopFocus='';econUi.query=t.value;refreshPlayMenu();const f=document.querySelector('[data-input="playEconSetSearch"]');f?.focus({preventScroll:true});try{f.setSelectionRange(t.value.length,t.value.length);}catch{}};
I.playEconCardSearch=t=>{econUi.cardQuery=t.value;refreshPlayMenu();};
// Opening: the server rolls the pack, then the pack opener plays it (the Play variant: no prices).
// A holo pull says it can be foil, so the reveal shows it in the app's foil finish.
const econPick=c=>({id:c.id,oracle_id:c.oracle_id,name:c.name,rarity:c.rarity,set:c.set,collector_number:c.number,image_uris:{normal:c.image,art_crop:c.art},finishes:c.foil?['nonfoil','foil']:['nonfoil'],...(c.foil?{packFoil:true}:{}),...(c.slot?{packSlot:c.slot}:{})});
// A Collector pack says so up front: a surprise one (an ordinary pack that turned) gets the bigger line.
const econPicks=out=>{const picks=out.pack.contents.map(econPick);if(out.pack.collector){picks.collector=true;picks.surprise=!!out.pack.surprise;}if(out.pack.god)picks.godPack=true;return picks;};
const econCollector=out=>out?.pack?.god?'God pack! Every card is a holo rare or mythic.':out?.pack?.surprise?'Collector pack surprise! Every card is holo.':out?.pack?.collector?'Collector pack: every card is holo.':'';
const econOpened=out=>{const bits=[];const sb=out.sealBonus||{};for(const [k,label] of [['c','common'],['u','uncommon'],['r','rare'],['m','mythic']])if(sb[k])bits.push('+1 '+label+' seal');if(out.landStyles?.length)bits.push('+'+out.landStyles.length+' land style'+(out.landStyles.length>1?'s':''));if(out.duplicateCoins)bits.push('+'+out.duplicateCoins+(out.duplicateCoins===1?' coin':' coins')+' from extra copies');return bits.join(' · ');};
// Opened cards fly into the Trunk one after another, each with a small tick (the app's add-to-collection flight).
const econLand=list=>list.slice(0,15).forEach((f,i)=>setTimeout(()=>{flyToCollection(f);haptic('tick');},i*85));
// The server rolls the pack before anything can show, so the pack shakes and glows right away while it does.
A.playEconOpen=async t=>{let out;const btn=t.closest?.('.pe-pack')||t;btn.classList.add('pe-pack--opening');btn.setAttribute('aria-busy','true');haptic('tap');
 try{out=await playEcon.open(t.dataset.econPack);slToast(out.style);}catch{return;}finally{btn.classList.remove('pe-pack--opening');btn.removeAttribute('aria-busy');}
 const name=c=>(playEcon.snapshot().state?.shop||[]).find(x=>x.code===c)?.name||c.toUpperCase();
 try{openPackPreview({game:'mtg',set:{code:out.pack.set,name:name(out.pack.set)},cards:[],variant:'play',drawn:econPicks(out),note:[econCollector(out),'Added to your Play collection.',econOpened(out)].filter(Boolean).join(' '),onCopy:copyPlain,isCurrent:()=>true,onLand:econLand,
  onNext:async()=>{const left=playEcon.snapshot().state?.packs||[],next=left.find(p=>p.set===out.pack.set)||left[0];if(!next)return null;out=await playEcon.open(next.id);return {picks:econPicks(out),set:{code:out.pack.set,name:name(out.pack.set)}};}});}catch(e){toast(e.message||'Could not show this pack.');}};
// Seal press: find a card by name on Scryfall, then stamp it with a seal of its rarity.
// Editing a field invalidates the result immediately, including responses still in flight.
// Keep the live textarea in place so typing and paste don't move the caret.
function invalidatePlayForm(t, selector, label){
 const form=t.form;if(!form)return;
 form.parentElement?.querySelectorAll(selector).forEach(el=>el.remove());
 const button=form.querySelector('button');if(button){button.disabled=false;button.textContent=label;}
}
I.playEconFindText=t=>{
 econUi.press={query:t.value};invalidatePlayForm(t,'.pe-press-result,.pe-press-empty','Find');
};
A.playEconFind=async form=>{
 const q=String(new FormData(form).get('card')||'').trim();if(!q)return;
 const pending=econUi.press={query:q,busy:true};refreshPlayMenu();
 try{
  const r=await fetch('https://api.scryfall.com/cards/named?fuzzy='+encodeURIComponent(q));
  if(!r.ok&&r.status!==404)throw Error();
  const c=r.ok?await r.json():null;if(pending!==econUi.press)return;
  econUi.press=!c?.oracle_id||!c.id?{query:q,error:'No card by that name.'}
   :String(c.set).toLowerCase()==='sld'?{query:q,error:'Choose a printing outside Secret Lair to stamp this card.'}
   :{query:q,card:c};
 }catch{if(pending!==econUi.press)return;econUi.press={query:q,error:'Could not search right now. Try again.'};}
 refreshPlayMenu();
};
I.playEconImportText=t=>{
 econUi.check={name:econUi.check?.name||'',text:t.value};
 invalidatePlayForm(t,'.pe-shortfall,[data-import-error]','Check the list');
};
A.playEconCheckDeck=async form=>{
 const text=String(new FormData(form).get('list')||''),rows=[];let board='';
 // Rechecking the same paste keeps the saved deck id, even if a lookup fails and is retried.
 const previous=econUi.check?.text===text?econUi.check:null;
 if(previous?.saving||previous?.busy)return;
 const pending=econUi.check={name:econUi.check?.name||'',text,busy:true,id:previous?.id,format:previous?.format};
 const fail=error=>{if(econUi.check===pending){econUi.check={...pending,busy:false,error};refreshPlayMenu();}};
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();
  if(/^(?:\/\/\s*)?side\s*board:?$/i.test(line)){board='side';continue;}
  if(/^(?:\/\/\s*)?(?:deck|main\s*deck|main\s*board):?$/i.test(line)){board='';continue;}
  if(!line||line.startsWith('//')||/^(?:companion|commander):?$/i.test(line))continue;
  const m=line.match(/^(\d+)x?\s+(.+?)(?:\s+\([A-Za-z0-9]{2,8}\)\s*\S*)?$/i);
  if(!m)return fail('Check this line before saving: '+line.slice(0,80));
  if(rows.length>=250||+m[1]<1||+m[1]>250||m[2].trim().length>160)return fail('Use up to 250 rows, 1–250 copies per row and card names up to 160 characters.');
  rows.push({name:m[2].trim(),qty:+m[1],...(board?{board}:{})});
 }
 if(!rows.length)return fail('Paste a list like "4 Lightning Bolt", one card per line.');
 refreshPlayMenu();
 try{
  const names=[...new Set(rows.map(r=>r.name))],rarity=new Map(),legal=new Map(),canonical=new Map();
  for(let i=0;i<names.length;i+=75){
   if(i)await new Promise(resolve=>setTimeout(resolve,150));
   if(econUi.check!==pending)return;
   const r=await fetch('https://api.scryfall.com/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:names.slice(i,i+75).map(name=>({name}))})});
   if(!r.ok)throw Error();
   const b=await r.json();if(econUi.check!==pending)return;
   if(!Array.isArray(b?.data))throw Error();
   // A front face and its full name share one copy limit and seal bill. Exact names win over aliases.
   for(const c of b.data){
    const full=c.name.toLowerCase(),front=full.split(' // ')[0];
    canonical.set(full,c.name);if(!canonical.has(front))canonical.set(front,c.name);
    rarity.set(c.name,c.rarity);legal.set(c.name,c.legalities||{});
   }
  }
  for(const r of rows){const hit=canonical.get(r.name.toLowerCase());if(!hit)return fail('Could not find '+r.name+'. Check its spelling and try again.');r.name=hit;}
  const formats=legalFormats(rows,legal);
  const format=formats.includes(pending.format)?pending.format:formats.length===1?formats[0]:formats.length?null:'Casual';
  econUi.check={...pending,busy:false,rows,rarity,formats,format};
  refreshPlayMenu();
 }catch{fail('Could not check the cards right now. Try again.');}
};
A.playEconImportFormat=t=>{if(econUi.check){econUi.check.format=t.dataset.econFormat;refreshPlayMenu();}};
I.playEconImportName=t=>{if(econUi.check)econUi.check.name=t.value;};
A.playEconSaveDeck=async()=>{
 const c=econUi.check;if(!c?.rows||!c.format||c.saving)return;
 const {name,format,id}=c;c.saving=true;
 try{
  const saved=await playEcon.saveDeck({...(id?{id}:{}),name:name||'Play deck',format,cards:c.rows});
  if(c!==econUi.check)return;
  if(c.name===name&&c.format===format){econUi.check=null;toast('Saved to your Play decks.');}
  else {c.id=saved.id;toast('Saved. Save again to include your latest changes.');}
 }catch{}finally{c.saving=false;refreshPlayMenu();}
};
// Precons: MTGJSON's published 60-card products, newest first. Opening one shows its exact printings.
const preconUi=()=>econUi.precon||(econUi.precon={});
async function loadPreconIndex(){const pc=preconUi();if(pc.index||pc.busy)return;pc.busy=true;pc.error='';refreshPlayMenu();
 try{const j=await fetchJSON('https://mtgjson.com/api/v5/DeckList.json');pc.index=(j.data||[]).filter(d=>CONSTRUCTED_PRECON_TYPES.includes(d?.type)&&typeof d.name==='string'&&/^[A-Za-z0-9_.-]+$/.test(d.fileName||'')).sort((a,b)=>String(b.releaseDate||'').localeCompare(String(a.releaseDate||''))||a.name.localeCompare(b.name));}
 catch{pc.error='Could not load the precon list right now.';}finally{pc.busy=false;refreshPlayMenu();}}
// Each tile shows its deck's face (commander, else the star card). MTGJSON's list has no cards, so the
// visible tiles' deck files are read three at a time and the answer is kept on the device.
const FACE_KEY='cs.preconFaces.v1';let faceQueue=0;
const faceCache=(()=>{try{return JSON.parse(localStorage.getItem(FACE_KEY)||'{}')||{};}catch{return {};}})();
function loadPreconFaces(){const pc=preconUi();if(!pc.index)return;pc.faces=pc.faces||faceCache;
 const q=(pc.query||'').trim().toLowerCase(),list=pc.index.filter(d=>!q||d.name.toLowerCase().includes(q)||(d.code||'').toLowerCase()===q||d.type.toLowerCase().includes(q)).slice(0,pc.limit||12).filter(d=>!pc.faces[d.fileName]&&!pc.faceTried?.has(d.fileName));
 pc.faceTried=pc.faceTried||new Set();let dirty=false;
 const next=async()=>{const e=list.shift();if(!e)return;pc.faceTried.add(e.fileName);
  try{const j=await fetchJSON('https://mtgjson.com/api/v5/decks/'+e.fileName.replace(/\.json$/,'')+'.json'),f=preconFace(j?.data||j);if(f){pc.faces[e.fileName]=f;dirty=true;}}catch{}
  await next();};
 if(!list.length)return;faceQueue++;
 Promise.all([next(),next(),next()]).then(()=>{if(dirty){try{localStorage.setItem(FACE_KEY,JSON.stringify(pc.faces));}catch{}refreshPlayMenu();}}).finally(()=>{faceQueue--;});}
A.playEconPrecons=()=>{preconUi().error='';loadPreconIndex();};
A.playEconPreconMore=()=>{const pc=preconUi();pc.limit=(pc.limit||12)+24;refreshPlayMenu();loadPreconFaces();};
I.playEconPreconQuery=t=>{const pc=preconUi();pc.query=t.value;pc.limit=12;refreshPlayMenu();loadPreconFaces();const f=document.querySelector('[data-input="playEconPreconQuery"]');f?.focus({preventScroll:true});try{f.setSelectionRange(t.value.length,t.value.length);}catch{}};
A.playEconPrecon=async t=>{const pc=preconUi(),entry=(pc.index||[]).find(d=>d.fileName===t.dataset.econFile);if(!entry||pc.busy)return;pc.busy=true;refreshPlayMenu();
 try{const j=await fetchJSON('https://mtgjson.com/api/v5/decks/'+entry.fileName.replace(/\.json$/,'')+'.json'),d=j?.data||j;const legal=constructedPrecon(j,entry);
  pc.open={file:entry.fileName,name:d.name||entry.name,product:entry.type,released:entry.releaseDate||'',formats:legal?.formats||[],rows:mtgjsonDeckRows(d)};}
 catch{pc.error='';toast('That precon could not be opened.');}finally{pc.busy=false;refreshPlayMenu();document.querySelector('.pe-precons')?.scrollIntoView({block:'start',behavior:'smooth'});}};
A.playEconPreconClose=()=>{preconUi().open=null;refreshPlayMenu();};
A.playEconBuyPrecon=async()=>{const o=preconUi().open;if(!o)return;try{const out=await playEcon.precon(o.file,o.formats[0]||'Casual');preconUi().open=null;toast(out.granted?`${o.name} is yours. ${out.granted} new card${out.granted===1?'':'s'} in your Trunk.`:`${o.name} is in your decks.`);haptic('tick');}catch{}};
A.playEconDeleteDeck=async t=>{if(!confirm('Delete this Play deck?'))return;try{await playEcon.saveDeck({id:t.dataset.econDeck,delete:true});}catch{}};
// Collection (Cards / Sets) and the deck builder. Filters are shared; facts come from Scryfall.
A.playEconCollTab=t=>{econUi.tab=t.dataset.id==='sets'?'sets':'cards';refreshPlayMenu();};
A.playEconColor=t=>{const k=t.dataset.econColor||'';econUi.color=econUi.color===k?'':k;refreshPlayMenu();};
C.playEconType=t=>{econUi.type=t.value||'';refreshPlayMenu();};
// Trunk bar: a chip's x clears that one filter; Reset clears type, rarity, set and sort. The sheet stays open while you set it.
A.playEconClearFilter=t=>{const k=t.dataset.econKey;if(k==='all'){econUi.type='';econUi.rarity='';econUi.set='';econUi.sort='';try{localStorage.removeItem('cardstashy-play-sort');}catch{}}else if(['type','rarity','set'].includes(k))econUi[k]='';else if(k==='sort'){econUi.sort='';try{localStorage.removeItem('cardstashy-play-sort');}catch{}}refreshPlayMenu();};
A.playEconCloseFilters=()=>{econUi.filtersOpen=false;refreshPlayMenu();};
document.addEventListener('toggle',e=>{if(e.target?.classList?.contains('pe-filter-sheet'))econUi.filtersOpen=e.target.open;},true);
A.playEconSet=t=>{const code=t.dataset.econSet||'';if(t.dataset.econFilter){econUi.set=code;return refreshPlayMenu();}econUi.set='';if(code)return go('#set/'+encodeURIComponent(code)+'/play');refreshPlayMenu();};
C.playEconSetPick=t=>{econUi.set=t.value||'';refreshPlayMenu();};
C.playEconSort=t=>{econUi.sort=t.value||'';try{localStorage.setItem('cardstashy-play-sort',econUi.sort);}catch{}refreshPlayMenu();};
// The deck builder's bar, chips, Filters panel, curve and list sort (bench-filter.js). Escape closes the panel (keydown below).
const benchUi=()=>econUi.bench||(econUi.bench=freshBench());
const benchNarrow=()=>matchMedia('(max-width:900px)').matches;
A.benchColor=t=>{const b=benchUi(),k=t.dataset.color;if(!k)return;b.colors=b.colors.includes(k)?b.colors.filter(x=>x!==k):[...b.colors,k];refreshPlayMenu();};
A.benchFilters=()=>{const b=benchUi();b.open=!b.open;refreshPlayMenu();requestAnimationFrame(()=>document.querySelector(b.open?'.pe-bench-close':'.pe-bench-open')?.focus({preventScroll:true}));};
A.benchPick=t=>{const b=benchUi();b.filter=benchToggle(b.filter,t.dataset.field,t.dataset.value);refreshPlayMenu();};
// A chip's × takes the chip away: focus goes to the chip that took its place (or the one before it), else Filters.
const benchChipFocus=at=>{const chips=[...document.querySelectorAll('.pe-bench-chips .fchip')];(chips[at]||chips[at-1]||document.querySelector('.pe-bench-open'))?.focus({preventScroll:true});};
A.benchChip=t=>{const b=benchUi(),at=[...document.querySelectorAll('.pe-bench-chips .fchip')].indexOf(t);b.filter=benchToggle(b.filter,t.dataset.field,t.dataset.value);refreshPlayMenu();if(!t.isConnected||document.activeElement===document.body)benchChipFocus(Math.max(0,at));};
C.benchSet=t=>{const b=benchUi();b.filter={...b.filter,set:t.value||''};refreshPlayMenu();};
A.benchSort=t=>{const b=benchUi(),v=t.dataset.value;if(!BENCH_SORT_KEYS.has(v))return;b.filter={...b.filter,sort:v};try{localStorage.setItem('cardstashy-play-bench-sort',v);}catch{}refreshPlayMenu();};
// The chips' Reset keeps the colours (they show on the bar); the panel's clears them too.
A.benchReset=t=>{const b=benchUi();if(!t?.dataset?.keepColors)b.colors=[];b.filter=emptyBench(b.filter.sort);refreshPlayMenu();if(document.activeElement===document.body)document.querySelector('.pe-bench-open')?.focus({preventScroll:true});};
A.benchCurve=t=>{const b=benchUi(),v=Number(t.dataset.mv);if(!Number.isInteger(v))return;const on=!b.filter.mana.includes(v);b.filter=benchToggle(b.filter,'mana',v);refreshPlayMenu();
 // Stacked (the deck above the pool): a bar turned on brings the pool into view when it is below the screen.
 if(on&&benchNarrow())requestAnimationFrame(()=>{const pool=document.querySelector('.pe-build-pool');if(pool&&pool.getBoundingClientRect().top>innerHeight*.6)pool.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});};
A.benchDeckSort=t=>{benchUi().deckSort=t.dataset.value==='mana'?'mana':'type';refreshPlayMenu();};
// The Play lens (play-progression.md): the app's own set page and card sheet read the Play collection
// and Play decks instead of prices. Read-only; every change still goes through the Play server.
// Signed out or still loading, the lens still holds the wall: no prices, nothing owned yet.
V.setPlayLensSource(()=>{const st=playEcon.snapshot().state||{};
 const byOracle=new Map((st.cards||[]).map(c=>[c.o,c.c])),byName=ownedByName(st.cards||[]);
 return {byOracle,byName,get decks(){return playEcon.snapshot().state?.decks||[];},coins:st.wallet?.coins|0,price:st.config?.packPrice||500,
  owned:(name,card)=>(card?.oracle_id&&byOracle.get(card.oracle_id))||byName.get(name)||byName.get(String(name).split(' // ')[0])||0,
  stamp:(name,card)=>{if(!card?.id||!card.oracle_id)return null;const key={common:'c',uncommon:'u',rare:'r',mythic:'m'}[card.rarity];if(!key)return null;const c=(st.cards||[]).find(x=>x.o===card.oracle_id),have=c?.c|0,seals=st.wallet?.['seal_'+key]|0,holo=1+Math.max(1,st.config?.holoSeals??2);
   return {id:card.id,have,seals,rarity:{c:'common',u:'uncommon',r:'rare',m:'mythic'}[key],key,holoCost:holo,canFoil:(card.finishes||[]).includes('foil'),sold:(st.shop||[]).some(x=>x.code===card.set)||st.rewardSet?.code===card.set};},
  holo:(name,card)=>{const c=(st.cards||[]).find(x=>x.o===card?.oracle_id)||(st.cards||[]).find(x=>x.n===name||x.n.split(' // ')[0]===name);if(!c)return null;const seal={common:'c',uncommon:'u',rare:'r',mythic:'m'}[c.r],cost=Math.max(1,st.config?.holoSeals??2);return {oracle:c.o,can:(c.h|0)<(c.c|0)&&!!seal,afford:(st.wallet?.['seal_'+seal]|0)>=cost,cost,seal:{c:'common',u:'uncommon',r:'rare',m:'mythic'}[seal]};},
  // While a deck is open in the builder, the card view adds and removes copies there.
  get edit(){const e=playView==='deck'&&econUi.edit;if(!e)return null;const copies=e.format==='Commander'?1:4;return {name:e.name||'this deck',qty:n=>(e.cards||[]).filter(c=>c.name===n).reduce((t,c)=>t+c.qty,0),copies};},
  // Craft with seals: one seal of the card's rarity per copy, up to 4 copies in the Trunk.
  craft:(name,card)=>{const seal={common:'c',uncommon:'u',rare:'r',mythic:'m',special:'r',bonus:'m'}[card?.rarity];const have=(card?.oracle_id&&byOracle.get(card.oracle_id))||byName.get(name)||0;if(!seal||!card?.id)return null;return {id:card.id,seal,room:Math.max(0,4-have),seals:st.wallet?.['seal_'+seal]|0,label:{c:'common',u:'uncommon',r:'rare',m:'mythic'}[seal]};},
  // Secret Lair styles unlocked for this card, and the one in use.
  styles:(name,card)=>{const c=(st.cards||[]).find(x=>x.o===card?.oracle_id)||(st.cards||[]).find(x=>x.n===name);const o=c?.o||card?.oracle_id||'';const list=(st.styles||[]).filter(x=>x.o===o);return list.length?{oracle:o,list,on:list.find(x=>x.on)||null}:null;},
  meta:name=>cardMetaStats(name),
  setProgress:code=>{const have=(st.cards||[]).filter(c=>(c.s||[]).includes(code)).length,total=econFacts.set(code)?.total||null;return {key:'play:'+code,owned:have,total,loaded:total||0,known:total||0,complete:true};}};});
A.playLensBack=()=>{playView='collection';econUi.tab='sets';go('#play');};
A.playLensSet=t=>{closeSheet();go('#set/'+encodeURIComponent(t.dataset.code)+'/play');};
A.playLensBuy=async t=>{try{await playEcon.buy(t.dataset.code);toast('Pack bought. It is waiting in Packs.');render();}catch(e){toast(e.message);}};
A.playCardToDeck=async t=>{const st=playEcon.snapshot().state,d=(st?.decks||[]).find(x=>x.id===t.dataset.econDeck);if(!d)return;
 const cards=stepDeckCard((d.cards||[]).filter(c=>!c.board).map(c=>({name:c.name,qty:c.qty|0})),t.dataset.name,1,new Map([[t.dataset.name,4]]),d.format);
 if(cards.reduce((a,c)=>a+c.qty,0)===(d.cards||[]).filter(c=>!c.board).reduce((a,c)=>a+(c.qty|0),0))return toast('No more copies of that card can go in '+(d.name||'that deck')+'.');
 try{await playEcon.saveDeck({id:d.id,name:d.name,format:d.format,cards:[...cards,...(d.cards||[]).filter(c=>c.board)]});toast('Added to '+(d.name||'your deck')+(ownedByName(st.cards||[]).get(t.dataset.name)?'.':'. It stays greyed until it is in your Trunk.'));refreshSheet?.();}catch(e){toast(e.message);}};
// Use artwork from the Play card view: avatar or profile header only, never the collection banner.
A.playCardArtwork=()=>{const card=V.playShownCard();if(!card)return;quickCard={game:'mtg',card,play:true};A.quickArtwork();};
// The precon that holds this card: precons of the card's set first, then a name match; opens it in Decks.
A.playCardPrecon=async t=>{const name=t.dataset.name,code=String(t.dataset.code||'').toLowerCase();closeSheet();playView='decks';go('#play');await loadPreconIndex();const pc=preconUi(),idx=pc.index||[];
 const pool=idx.filter(d=>String(d.code||'').toLowerCase()===code).slice(0,8);
 for(const e of pool){try{const j=await fetchJSON('https://mtgjson.com/api/v5/decks/'+e.fileName.replace(/\.json$/,'')+'.json'),d=j?.data||j,rows=mtgjsonDeckRows(d);if(rows.some(r=>r.name===name||r.name.split(' // ')[0]===name)){return A.playEconPrecon({dataset:{econFile:e.fileName}});}}catch{}}
 toast('No precon from this set has that card. Packs and seals still work.');};
A.playCardNewDeck=t=>{closeSheet();econUi.edit={id:null,name:'',format:'Standard',cards:[{name:t.dataset.name,qty:1}]};playView='deck';go('#play');};
// Get it at the Merchant: open the Merchant on that card's set with its pack highlighted (or the
// seal press with the card found, when the Merchant doesn't sell that set).
A.playCardGet=t=>{closeSheet();playView='shop';const code=t.dataset.code||'',sold=(playEcon.snapshot().state?.shop||[]).some(x=>x.code===code)||playEcon.snapshot().state?.rewardSet?.code===code;
 if(sold){econUi.query=code;econUi.shopFocus=code;econUi.press=null;}else{econUi.query='';econUi.shopFocus='';econUi.press={query:t.dataset.name,busy:false};}
 go('#play');setTimeout(()=>{const el=document.querySelector(sold?`.pe-pack--focus`:'.pe-press');el?.scrollIntoView({block:'center',behavior:'smooth'});},350);};
// Stamp an unowned card straight from its Play card view: 1 seal of its rarity, or the holo for 1 + 2.
A.playCardStamp=async t=>{const holo=t.dataset.holo==='1';try{const out=await playEcon.craft(t.dataset.econCard,holo);haptic('success');toast(`${out.card.name}${holo?' (holo)':''} is in your Trunk.`);refreshSheet?.();}catch{}};
A.playEconEditDeck=t=>{benchUi().open=false;const d=(playEcon.snapshot().state?.decks||[]).find(x=>x.id===t.dataset.econDeck);econUi.edit=d?{id:d.id,name:d.name,format:d.format||'Standard',cards:(d.cards||[]).filter(c=>!c.board).map(c=>({...c,qty:c.qty|0})),side:(d.cards||[]).filter(c=>c.board)}:{id:null,name:'',format:'Standard',cards:[]};playView='deck';refreshPlayMenu();scrollTo({top:0});requestAnimationFrame(()=>document.getElementById('playDeckTitle')?.focus?.({preventScroll:true}));};
// Play "Build a deck" (Untapped-style finder): the Trunk build plus meta lists,
// ranked by how much the player owns; missing cards greyed with seal costs.
const finderFacts=createNameFacts({onChange:()=>{if(S.ui.view!=='play')return;if(playView==='finder')finderRefresh();else if(playView==='deck'||playView==='finderDeck'||playView==='decks')refreshPlayMenu();}});
// Cheapest craftable rarity per card name (Untapped's lowest-rarity billing): the finder, the deck
// builder's craft bar and Craft all all bill and stamp that printing. Kept on this device.
let craftRarityTimer=0;
const craftRarity=createCraftRarity({onChange:()=>{if(S.ui.view!=='play')return;clearTimeout(craftRarityTimer);craftRarityTimer=setTimeout(()=>{if(playView==='finder')finderRefresh();else if(playView==='deck'||playView==='finderDeck')refreshPlayMenu();},200);}});
const billRarity=n=>craftRarity.rarity(n)||finderFacts.get(n)?.rarity||(playEcon.snapshot().state?.cards||[]).find(c=>c.n===n)?.r||'';
// Arena-style builder: cards not in the Trunk get their facts by name (rarity, art, the id that
// crafting stamps); "All cards" looks through every card legal in the deck's format (no prices).
function builderWants(snap){const owned=ownedByName(snap.state?.cards||[]),names=(econUi.edit?.cards||[]).map(c=>c.name).filter(n=>!owned.get(n));if(names.length){finderFacts.want(names);craftRarity.want(names);}
 if(econUi.pool?.mode==='all'){if(!(econUi.cardQuery||'').trim()){ensureShelves();requestAnimationFrame(observeShelves);return;}const k=poolKey();if(k!==econUi.pool.key&&!econUi.pool.timer)econUi.pool.timer=setTimeout(()=>{econUi.pool.timer=0;loadPool();},econUi.pool.key?350:0);}}
// All cards, shelf by shelf (Randall 6 Nov 23:46Z: only a set at a time, only when All is picked; deck-first shelves 23:47Z): with
// nothing typed, "For this deck" (Fill empty slots' own search, the format's most played cards, in the deck's colours) and then a
// shelf per set, newest first, each one Scryfall search (the pool's, with e:<set>) made only when the shelf scrolls into view.
const SHELF_KINDS=new Set(['core','expansion','masters','draft_innovation','commander']);
let shelfSetList=null,shelfSetLoad=null,shelfIO=null,shelfBusy=0;const shelfQueue=[];
function shelfSets(){if(shelfSetList)return Promise.resolve(shelfSetList);return shelfSetLoad||=fetch('https://api.scryfall.com/sets',{headers:{Accept:'application/json'}}).then(r=>r.ok?r.json():Promise.reject(Error()))
 .then(b=>{const today=new Date().toISOString().slice(0,10);shelfSetList=(b.data||[]).filter(x=>SHELF_KINDS.has(x.set_type)&&!x.digital&&!x.parent_set_code&&x.released_at&&x.released_at<=today&&x.card_count>0)
  .sort((a,c)=>c.released_at.localeCompare(a.released_at)).map(x=>({code:x.code,name:x.name,released:x.released_at}));return shelfSetList;}).catch(()=>{shelfSetLoad=null;return null;});}
function shelfQueries(){const saved={cardQuery:econUi.cardQuery,bench:benchUi()};econUi.cardQuery='';const base=poolQuery();econUi.bench={...saved.bench,colors:[],filter:emptyBench(saved.bench.filter.sort)};
 const id=new Set();let known=0;
 for(const c of econUi.edit?.cards||[]){if(isBasicLand(c.name))continue;const f=finderFacts.get(c.name)||econFacts.card((playEcon.snapshot().state?.cards||[]).find(x=>x.n===c.name)?.o)?.card;if(!f?.color_identity)continue;known++;f.color_identity.forEach(k=>id.add(k));}
 const fit=poolQuery()+' -t:land'+(known?' id<='+(['W','U','B','R','G'].filter(k=>id.has(k)).join('').toLowerCase()||'c'):'');Object.assign(econUi,saved);return {base,fit};}
// The set shelves follow the pool's search (format, colour, type) and "For this deck" its own (the deck's colours): adding a card in a
// new colour starts only that shelf over.
function ensureShelves(){const {base,fit}=shelfQueries();let Sh=econUi.shelves;
 if(!Sh||Sh.base!==base){const keep=Sh&&Sh.fit===fit?Sh.cards.fit:null;Sh=econUi.shelves={base,fit,sets:Sh?.sets||shelfSetList,setsError:false,cards:keep?{fit:keep}:{},asked:new Set(keep?['fit']:[]),open:new Set()};}
 else if(Sh.fit!==fit){Sh.fit=fit;delete Sh.cards.fit;Sh.asked.delete('fit');}
 if(!Sh.sets&&!Sh.setsError)shelfSetsFor(Sh);}
function shelfSetsFor(Sh){shelfSets().then(list=>{if(econUi.shelves!==Sh)return;if(list)Sh.sets=list;else Sh.setsError=true;refreshPlayMenu();});}
function observeShelves(){if(!('IntersectionObserver' in globalThis))return document.querySelectorAll('[data-shelf-pending]').forEach(el=>loadShelf(el.dataset.shelfPending));
 shelfIO||=new IntersectionObserver(es=>es.forEach(e=>{const k=e.target.dataset.shelfPending,Sh=econUi.shelves;
  // A shelf that failed (or the list of sets) asks again only once it has left the view and come back.
  if(k==='sets'?Sh?.setsError:Sh?.cards[k]?.error){if(!e.isIntersecting)e.target.dataset.away='1';else if(e.target.dataset.away){shelfIO.unobserve(e.target);loadShelf(k);}return;}
  if(e.isIntersecting){shelfIO.unobserve(e.target);loadShelf(k);}}),{rootMargin:'120px 0px'});
 shelfIO.disconnect();document.querySelectorAll('[data-shelf-pending]').forEach(el=>shelfIO.observe(el));}
function loadShelf(k){const Sh=econUi.shelves;if(!Sh||!k)return;
 // The list of sets failed: scrolling back to its note asks for it again.
 if(k==='sets'){if(Sh.setsError){Sh.setsError=false;shelfSetsFor(Sh);}return;}
 // A shelf that failed asks again when it comes back into view.
 if(Sh.cards[k]?.error){delete Sh.cards[k];Sh.asked.delete(k);}
 if(Sh.asked.has(k))return;Sh.asked.add(k);shelfQueue.push([Sh,k]);pumpShelves();}
// Two searches at a time and a tenth of a second apart at least (Scryfall asks for under ten a second); a shelf scrolled past before
// its turn comes is skipped (asked again if it comes back into view).
let shelfLastAt=0;
function shelfOnScreen(k){const el=document.querySelector(`[data-shelf="${CSS.escape(k)}"]`);if(!el)return false;const r=el.getBoundingClientRect();return r.bottom>-240&&r.top<innerHeight+240;}
function pumpShelves(){while(shelfBusy<2&&shelfQueue.length){const [Sh,k]=shelfQueue[0];if(econUi.shelves!==Sh){shelfQueue.shift();continue;}
 if(!shelfOnScreen(k)){shelfQueue.shift();Sh.asked.delete(k);shelfIO?.observe(document.querySelector(`[data-shelf="${CSS.escape(k)}"]`)||document.body);continue;}
 const wait=shelfLastAt+110-Date.now();if(wait>0){setTimeout(pumpShelves,wait);return;}shelfQueue.shift();shelfLastAt=Date.now();shelfBusy++;
 const q=k==='fit'?Sh.fit:Sh.base+' e:'+k,was=k==='fit'?Sh.fit:Sh.base;
 fetch(`https://api.scryfall.com/cards/search?${new URLSearchParams({q,order:'edhrec',unique:'cards'})}`,{headers:{Accept:'application/json'}}).then(async r=>{const body=await r.json().catch(()=>null);
  if(r.status===404||body?.code==='not_found')return {list:[],more:false};if(!r.ok||!body)throw Error();const list=(body.data||[]).map(slimCard);list.forEach(c=>finderFacts.put(c));return {list,more:!!body.has_more};})
  .then(v=>{if((k==='fit'?Sh.fit:Sh.base)===was)Sh.cards[k]={...v,at:Date.now()};else Sh.asked.delete(k);},()=>{Sh.cards[k]={list:[],error:'This shelf couldn’t load. Check your connection, then scroll back to try again.',at:Date.now()};})
  .finally(()=>{shelfBusy--;if(econUi.shelves===Sh)patchShelf(Sh,k);pumpShelves();});}}
// Only the shelf that landed is drawn again (the rest of the menu, and the shelves already turned over, stay as they are).
function patchShelf(Sh,k){const el=document.querySelector(`[data-shelf="${CSS.escape(k)}"]`),html=el&&shelfMarkup(Sh,k);if(html==null)return refreshPlayMenu();
 const left=el.querySelector('[data-shelf-row]')?.scrollLeft||0;el.outerHTML=html;const row=document.querySelector(`[data-shelf-row="${CSS.escape(k)}"]`);if(row)row.scrollLeft=left;observeShelves();}
A.playShelfAll=t=>{const Sh=econUi.shelves,k=t?.dataset?.shelf;if(!Sh||!k)return;Sh.open.add(k);patchShelf(Sh,k);};
function poolQuery(){const f=(econUi.edit?.format||'Standard').toLowerCase(),q=[`legal:${f}`,'game:paper'];const name=(econUi.cardQuery||'').trim().replace(/["\\]/g,'');if(name)q.push(`name:"${name}"`);
 // The bar's colours and the Filters panel's picks Scryfall can search (mana value, type, rarity, set); Does and copies are read on the page.
 const b=benchUi(),cq=benchColorQuery(b.colors);if(cq)q.push(cq);q.push(...benchQuery(b.filter));
 const lead=deckRules(econUi.edit?.format).commander?(econUi.edit.cards||[]).map(c=>finderFacts.get(c.name)||econFacts.card((playEcon.snapshot().state?.cards||[]).find(x=>x.n===c.name)?.o)?.card).find(c=>/Legendary/.test(c?.type_line||'')&&/Creature/.test(c?.type_line||'')):null;
 if(lead?.color_identity)q.push('id<='+(lead.color_identity.join('').toLowerCase()||'c'));return q.join(' ');}
const poolKey=()=>poolQuery()+'|'+benchUi().filter.sort;
// The panel's Sort as Scryfall's order (Most copies has none: the page sorts it).
const POOL_ORDER={mv:['cmc','asc'],name:['name','asc'],rarity:['rarity','desc'],new:['released','desc'],copies:['edhrec','auto']};
async function loadPool(more=false){const P=econUi.pool;if(!P||P.mode!=='all')return;const key=poolKey();if(P.busy&&P.key===key&&!more)return;const t=++P.ticket;P.busy=true;P.error='';if(!more){P.key=key;P.cards=[];P.page=1;}refreshPlayMenu();
 try{const [order,dir]=POOL_ORDER[benchUi().filter.sort]||POOL_ORDER.mv;const r=await fetch(`https://api.scryfall.com/cards/search?${new URLSearchParams({q:poolQuery(),order,dir,unique:'cards',page:String(P.page)})}`,{headers:{Accept:'application/json'}});const body=await r.json().catch(()=>null);if(t!==P.ticket)return;
  if(r.status===404||body?.code==='not_found'){P.more=false;}else if(!r.ok||!body)throw Error();else{const add=(body.data||[]).map(slimCard);add.forEach(c=>finderFacts.put(c));P.cards=[...P.cards,...add];P.more=!!body.has_more;P.page+=1;}}
 catch{if(t===P.ticket)P.error='Check your connection and try again.';}finally{if(t===P.ticket){P.busy=false;refreshPlayMenu();}}}
// The panel's Set stays when the other pool has it too.
A.playEconPool=t=>{if(t.dataset.id==='lands')return openLands();const mode=t.dataset.id==='all'?'all':'mine';econUi.pool={...(econUi.pool||{cards:[],ticket:0}),mode};const b=benchUi(),code=b.filter.set;
 if(code){const list=mode==='mine'?playSetRows(playEcon.snapshot().state,econFacts).map(x=>x.code):shelfSetList?.map(x=>x.code);if(list&&!list.includes(code))b.filter={...b.filter,set:''};}refreshPlayMenu();};
A.playEconPoolMore=()=>loadPool(true);
// A missing card's pack: the same Merchant jump as the card view's "Get it at the Merchant".
A.playGetPack=t=>A.playCardGet(t);
// Empty slots (a Trunk build that ran out of owned cards): fill them with the format's most-played
// cards in the deck's colours, one copy each; cards you don't own land greyed, ready to craft.
A.playFillSlots=async()=>{const e=econUi.edit;if(!e||econUi.filling)return;const size=deckRules(e.format).size,have=(e.cards||[]).reduce((t,c)=>t+c.qty,0),need=size-have;if(need<1)return;
 econUi.filling=true;refreshPlayMenu();const saved={cardQuery:econUi.cardQuery,bench:benchUi()};econUi.cardQuery='';econUi.bench={...saved.bench,colors:[],filter:emptyBench(saved.bench.filter.sort)};const q=poolQuery();Object.assign(econUi,saved);
 try{const inDeck=new Set((e.cards||[]).map(c=>key(c.name)));let added=0;
  for(let page=1;page<=3&&added<need;page++){const r=await fetch(`https://api.scryfall.com/cards/search?${new URLSearchParams({q:q+' -t:land',order:'edhrec',unique:'cards',page:String(page)})}`,{headers:{Accept:'application/json'}});const body=r.ok?await r.json().catch(()=>null):null;if(!body?.data)break;
   for(const c of body.data.map(slimCard)){if(added>=need)break;if(inDeck.has(key(c.name)))continue;finderFacts.put(c);inDeck.add(key(c.name));e.cards.push({name:c.name,qty:1});added++;}if(!body.has_more)break;}
  e.dirty=true;toast(added?`${added} suggested card${added>1?'s':''} added. Greyed ones are still to craft.`:'No suggestions found right now.');}
 catch{toast('Suggestions could not load. Check your connection.');}finally{econUi.filling=false;refreshPlayMenu();}};
const craftIdOf=name=>craftRarity.id(name)||finderFacts.get(name)?.id||econFacts.card((playEcon.snapshot().state?.cards||[]).find(c=>c.n===name||c.n.split(' // ')[0]===name)?.o)?.card?.id||'';
// A crafted row stamps in gold once (play-menu.css .pe-build-row--crafted).
let craftedTimer=0;const markCrafted=names=>{econUi.justCrafted=new Set(names);clearTimeout(craftedTimer);craftedTimer=setTimeout(()=>{econUi.justCrafted=null;},1400);};
async function craftCopies(id,n,name='',owner=econUi){
 let made=0;
 for(let i=0;i<n&&owner===econUi;i++){try{await playEcon.craft(id);made++;}catch{break;}}
 if(owner===econUi&&made&&name)markCrafted([...(econUi.justCrafted||[]),name]);
 return made;
}
A.playCraftCopies=async t=>{
 const owner=econUi,id=t.dataset.cardId||craftIdOf(t.dataset.name),n=Math.max(1,Math.min(4,Number(t.dataset.n)||1));
 if(owner.crafting)return;
 if(!id)return toast('That card is still loading. Try again in a moment.');
 owner.crafting=true;t.closest('details')?.removeAttribute('open');
 try{
  const made=await craftCopies(id,n,t.dataset.name,owner);if(!made||owner!==econUi)return;
  haptic('success');toast(made+' '+t.dataset.name+' crafted into your Play collection.'+(made<n?' Check your Trunk before trying again.':''));
 }finally{owner.crafting=false;refreshPlayMenu();refreshSheet?.();}
};
async function confirmCraft(ui,target,rows){
 const owner=econUi;if(ui.crafting||owner.crafting)return;
 if(!rows.length)return toast('No copies to craft right now.');
 if(rows.some(r=>!r.id))return toast('Wait for the cards to finish loading.');
 const signature=JSON.stringify([target,rows]),armed=ui.craftArmed;
 if(!armed||armed.owner!==owner||armed.signature!==signature||armed.until<=Date.now()){
  const token=ui.craftArmed={owner,signature,until:Date.now()+5000};refreshPlayMenu();
  setTimeout(()=>{if(ui.craftArmed===token){ui.craftArmed=false;refreshPlayMenu();}},5000);return;
 }
 ui.craftArmed=false;ui.crafting=owner.crafting=true;refreshPlayMenu();
 let made=0,stopped=false;
 try{for(const r of rows){
  if(owner!==econUi)return;
  const count=await craftCopies(r.id,r.n,r.name,owner);made+=count;
  if(count!==r.n){stopped=true;break;}
 }}finally{ui.crafting=owner.crafting=false;refreshPlayMenu();}
 if(owner!==econUi||!made)return;
 haptic('success');toast(made+' card'+(made===1?'':'s')+' crafted.'+(stopped?' Crafting stopped. Check your Trunk before trying again.':''));
}
const playDeckSignature=e=>JSON.stringify([e.id,e.name,e.format,e.cards,e.side,e.lands]);
A.playCraftAll=async()=>{
 const e=econUi.edit;if(!e||econUi.crafting)return;
 const st=playEcon.snapshot().state||{};
 const plan=craftPlan(e.cards||[],ownedByName(st.cards||[]),billRarity,st.wallet||{},n=>copyCap(n,e.format,finderFacts.get(n)?.legalities));
 await confirmCraft(econUi,playDeckSignature(e),plan.rows.filter(r=>r.now>0).map(r=>({id:craftIdOf(r.name),name:r.name,n:r.now})));
};
// Drag a card from the pool (or the list) onto the decklist to add one, or onto the header for the deck art
// (deck-art-drag.js). Touch: hold a moment (LIFT_MS) and the card lifts and goes any way; a quick swipe scrolls.
(()=>{let drag=null;const zone=()=>document.querySelector('[data-drop-deck]');const edge=edgeScroller((x,y)=>{if(drag?.ghost)heroCue(document,true,!!heroAt(x,y));});
 addEventListener('pointerdown',e=>{const el=e.target.closest?.('.pe-pool-card[data-drag-card],.pe-build-row[data-drag-card],.pe-lp-tile[data-drag-land]');if(!el||e.button>0||e.target.closest('.pe-pool-add,.pe-step,.pe-craft,button:not(.pe-pool-open):not(.pe-build-open):not(.pe-lp-tile)'))return;
  const d={el,name:el.dataset.dragCard,x:e.clientX,y:e.clientY,id:e.pointerId,ghost:null,lifted:false};drag=d;if(e.pointerType!=='mouse')d.timer=setTimeout(()=>{if(drag===d&&!d.ghost){d.lifted=true;el.classList.add('deck-art-ready');}},LIFT_MS);},{passive:true});
 addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.ghost){if(Math.hypot(dx,dy)<10)return;if(!drag.el.isConnected){clearTimeout(drag.timer);drag=null;return;}if(!drag.lifted&&e.pointerType==='touch'&&Math.abs(dy)>Math.abs(dx)*1.2){clearTimeout(drag.timer);drag.el.classList.remove('deck-art-ready');drag=null;return;}
   // A shelf's row scrolls sideways under a finger: a sideways swipe there is the row's, not a drag.
   if(!drag.lifted&&e.pointerType==='touch'&&drag.el.closest('[data-shelf-row]')&&Math.abs(dx)>=Math.abs(dy)){clearTimeout(drag.timer);drag=null;return;}
   const g=ghostFor(drag.el,document,'pe-drag-ghost');document.body.append(g);drag.ghost=g;drag.el.classList.remove('deck-art-ready');drag.el.classList.add('pe-dragging');heroCue(document,!!econUi.edit);}
  placeGhost(drag.ghost,e.clientX,e.clientY,dx);const hero=!!heroAt(e.clientX,e.clientY);heroCue(document,!!econUi.edit,hero);edge.at(e.clientX,e.clientY);
  const z=zone(),r=z?.getBoundingClientRect();z?.classList.toggle('pe-drop-on',!hero&&!!r&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom);});
 addEventListener('touchmove',e=>{if(drag?.ghost)e.preventDefault();},{passive:false});
 const end=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;edge.stop();clearTimeout(d.timer);d.el.classList.remove('deck-art-ready');if(!d.ghost){if(d.lifted&&e.type==='pointerup'&&d.el.dataset.landRow&&d.el.isConnected){const swallow=ev=>{ev.stopPropagation();ev.preventDefault();};addEventListener('click',swallow,{capture:true,once:true});setTimeout(()=>removeEventListener('click',swallow,{capture:true}),600);haptic('tap');holdLandRow(d.el.dataset.landRow,d.el.dataset.landId);}return;}d.el.classList.remove('pe-dragging');const z=zone();const on=z?.classList.contains('pe-drop-on');z?.classList.remove('pe-drop-on');
  const hero=e.type==='pointerup'&&!!heroAt(e.clientX,e.clientY);releaseGhost(d.ghost,hero?document.querySelector('.deck-hero'):null);heroCue(document,false);
  const swallow=ev=>{ev.stopPropagation();ev.preventDefault();};addEventListener('click',swallow,{capture:true,once:true});setTimeout(()=>removeEventListener('click',swallow,{capture:true}),0);
  if(e.type!=='pointerup')return;
  if(hero)return void safely(playDropArt(d.el,d.name));
  if(on&&d.el.matches('.pe-lp-tile')){const id=d.el.dataset.dragLand,st=econUi.landData?.byId.get(id);A.playLandAdd({dataset:{id}});if(st)requestAnimationFrame(()=>{const row=document.querySelector(`[data-land-row="${CSS.escape(st.type)}"][data-land-id="${CSS.escape(id)}"]`);if(row){row.classList.remove('pe-land-pop');void row.offsetWidth;row.classList.add('pe-land-pop');}});}else if(on&&d.el.matches('.pe-pool-card'))A.playEconStep({dataset:{econCard:d.name,econStep:'1'}});};
 addEventListener('pointerup',end);addEventListener('pointercancel',end);})();
// A Play deck's art from a dropped card: its art crop, kept in settings like the hold menu's "Use as deck cover".
async function playDropArt(el,name){const e=econUi.edit;if(!e)return;if(!e.id)return toast('Deck not saved.');
 const oracle=el.dataset.oracle||el.querySelector('[data-oracle]')?.dataset.oracle,full=oracle?econFacts.card(oracle)?.card:null,card=full||{name};
 const image=bannerImage('mtg',full)||cardImageByName(name,'art_crop'),ref={game:'mtg',card,play:true},target=deckCoverTarget(ref);if(!target)return;
 await saveDeckCover(ref,target,image,{undo:`${name} is the deck art.`});haptic('success');}
const finderUi={format:'Standard',rows:null,items:null,busy:false,error:'',limit:8,ticket:0,sort:'owned',filter:'all',query:'',total:null,trunk:null,clusters:null,clusterKey:'',lists:new Map(),seen:new Set(),status:new Map(),sealKey:'',counts:null};
const finderMetaKey=format=>'mtg:'+(format==='Commander'?'EDH':format);
const finderHasMeta=format=>MTG_META_FORMATS.some(([k])=>k===finderMetaKey(format).slice(4));
// Every meta list the service returns for the format (hundreds for the busy ones), ranked by names
// alone; only the rows on screen are built in full and have their card facts fetched.
const finderLists=format=>{if(!finderHasMeta(format))return [];const data=metaState(finderMetaKey(format)).data;return (data?.decks||[]).filter(d=>d?.key&&Array.isArray(d.main)).map(d=>{const commanders=(d.commanders||[]).map(r=>typeof r==='string'?{name:r,qty:1}:r);return {key:'meta:'+d.key,name:d.name||d.archetype||'Meta deck',archetype:d.archetype||d.name||'',source:'Meta',detail:[d.place,d.event].filter(Boolean).join(' · '),format,commander:commanders[0]?.name||'',cards:[...commanders,...d.main.filter(r=>!r.board||r.board==='main')]};});};
// Deck emblems on the Decks page (play-deck-emblem.js): card facts come from the finder's name facts,
// meta lists from the same tournament data the finder ranks (only once it has loaded).
const playDeckEmblemOf=d=>deckEmblem(d.cards||[],n=>finderFacts.get(n),finderHasMeta(d.format||'')?finderLists(d.format):[]);
function playDeckEmblemWants(snap){const decks=snap.state?.decks||[],open=econUi.precon?.open?.rows||[];void finderFacts.want([...decks.flatMap(d=>(d.cards||[]).map(r=>r.name)),...open.map(r=>r.name)]);}
const finderSeals=s=>({c:s?.wallet?.seal_c|0,u:s?.wallet?.seal_u|0,r:s?.wallet?.seal_r|0,m:s?.wallet?.seal_m|0});
function finderRefresh(){const snap=playEcon.snapshot(),s=snap.state;if(!s)return;const owned=ownedByName(s.cards||[]),ownedFact=new Map((s.cards||[]).map(c=>{const f=econFacts.card(c.o)?.card;return f?[f.name,f]:null;}).filter(Boolean));
 const cardOf=name=>finderFacts.get(name)||ownedFact.get(name)||ownedFact.get(String(name).split(' // ')[0])||null;
 if(finderUi.trunk?.format!==finderUi.format){const hooksOf=(lead,pool)=>{const h=commanderHooks(lead);return pool.filter(c=>(c.color_identity||[]).every(k=>(lead.color_identity||[]).includes(k))&&forgeFit(c,h,{leader:lead}).n>0).length;};
  finderUi.trunk={format:finderUi.format,list:trunkDeck({format:finderUi.format,ownedCards:s.cards||[],factOf:o=>econFacts.card(o)?.card||null,build:buildDeck,hooksOf})};}
 const lists=[...(finderUi.trunk.list?[finderUi.trunk.list]:[]),...finderLists(finderUi.format)],ck=finderUi.format+':'+lists.length+':'+(lists[0]?.key||'');
 if(finderUi.clusterKey!==ck){finderUi.clusterKey=ck;finderUi.clusters=clusterArchetypes(lists);finderUi.lists=new Map(lists.map(l=>[l.key,l]));}
 // Status counts by names alone: a missing card's rarity is pending until its cheapest printing is known.
 const seals=finderSeals(s),rarityOf=n=>craftRarity.rarity(n)||(craftRarity.busy&&!craftRarity.missed(n)?'':cardOf(n)?.rarity||(craftRarity.missed(n)?'rare':'')),ctx={owned,sort:finderUi.sort,query:finderUi.query,rarityOf,seals,clusters:finderUi.clusters};
 const every=rankFinderLists(lists,{...ctx,filter:'all'}),ranked=finderUi.filter==='all'?every:rankFinderLists(lists,{...ctx,filter:finderUi.filter});
 finderUi.counts={all:every.length,trunk:every.filter(x=>x.complete).length,craftable:every.filter(x=>x.complete||x.status==='craftable').length};
 const archs=finderArchetypes(ranked,finderUi.clusters),top=archs.slice(0,finderUi.limit);finderUi.total=ranked.length;finderUi.more=archs.length>finderUi.limit;finderUi.sealKey=JSON.stringify(seals);
 finderFacts.want(top.flatMap(a=>a.lead.list.cards.map(r=>r.name)));
 finderUi.items=top.map(a=>{const row=finderRow(a.lead.list,{owned,cardOf,seals,rarityOf:n=>craftRarity.rarity(n)}),was=finderUi.status.get(row.key);
  const item={row,arch:a,enter:!finderUi.seen.has(row.key),pop:!!was&&was!==row.status&&row.status!=='short'};finderUi.seen.add(row.key);finderUi.status.set(row.key,row.status);return item;});
 finderUi.rows=finderUi.items.map(x=>x.row);refreshPlayMenu();}
async function loadFinder(){const t=++finderUi.ticket,format=finderUi.format,s=playEcon.snapshot().state;finderUi.busy=true;finderUi.error='';finderUi.rows=null;finderUi.items=null;finderUi.trunk=null;refreshPlayMenu();
 try{await econFacts.wantCards((s?.cards||[]).map(c=>({o:c.o,id:c.p?.id})));const mk=finderMetaKey(format);if(finderHasMeta(format)&&!metaState(mk).data)await Promise.race([loadMetaData(mk).catch(()=>{}),new Promise(r=>setTimeout(r,6000))]);if(t!==finderUi.ticket)return;
  if(finderHasMeta(format)&&!finderLists(format).length)finderUi.error='Meta lists for this format could not load right now. Your Trunk build is still here.';
  // Cheapest rarities for every card the Trunk lacks across the format's lists, in the background.
  const owned=ownedByName(s?.cards||[]);craftRarity.want(finderLists(format).flatMap(l=>l.cards.map(r=>r.name)).filter(n=>!owned.get(n)));}
 catch{finderUi.error='Some deck lists could not load right now.';}
 finally{if(t===finderUi.ticket){finderUi.busy=false;finderRefresh();}}}
function finderView(snap){if(!finderUi.rows&&!finderUi.busy)queueMicrotask(loadFinder);else if(finderUi.rows&&!finderUi.busy&&JSON.stringify(finderSeals(snap.state))!==finderUi.sealKey)queueMicrotask(finderRefresh);
 // Rows rise in once; the next render (facts, seals) leaves them still.
 const items=finderUi.items;if(items)queueMicrotask(()=>items.forEach(x=>{x.enter=false;x.pop=false;}));
 return finderMarkup({headHtml:econHead('Build a deck',snap),format:finderUi.format,items:items||[],busy:finderUi.busy,error:finderUi.error,limit:finderUi.limit,total:finderUi.total,more:finderUi.more,sort:finderUi.sort,filter:finderUi.filter,counts:finderUi.counts,rarityBusy:craftRarity.busy,query:finderUi.query});}
A.playFinderFormat=t=>{const f=t.dataset.finderFormat;if(!FINDER_FORMATS.includes(f)||f===finderUi.format)return;finderUi.format=f;finderUi.limit=8;loadFinder();};
A.playFinderMore=()=>{finderUi.limit+=8;finderRefresh();};
// A finder deck opens as the app's own deck page (deckShell + deck viewer), Play data only.
// The row is built fresh on every paint, so crafting, facts and rarities land live.
function finderRowFor(key,s=playEcon.snapshot().state){const list=finderUi.lists.get(key)||(finderUi.trunk?.list?.key===key?finderUi.trunk.list:null);if(!list)return null;
 const owned=ownedByName(s?.cards||[]),ownedFact=new Map((s?.cards||[]).map(c=>{const f=econFacts.card(c.o)?.card;return f?[f.name,f]:null;}).filter(Boolean)),cardOf=n=>finderFacts.get(n)||ownedFact.get(n)||ownedFact.get(String(n).split(' // ')[0])||null;
 return {row:finderRow(list,{owned,cardOf,seals:finderSeals(s),rarityOf:n=>craftRarity.rarity(n)}),cardOf,owned};}
function finderDeckView(snap){const key=finderUi.open,hit=key&&finderRowFor(key,snap.state);if(!hit){queueMicrotask(()=>{playView='finder';refreshPlayMenu();});return '';}
 const {row,cardOf}=hit,names=row.list.cards.map(r=>r.name);finderFacts.want(names);craftRarity.want(names.filter(n=>!hit.owned.get(n)));
 const plan={rows:row.shortfall.missing.map(m=>({name:m.name,miss:m.need}))},goals=packGoals(plan,n=>cardOf(n),econFacts);
 return `<section class="play-menu pe-screen pf-deck-screen" aria-labelledby="playFinderDeckTitle">${finderDeckMarkup(row,{arch:finderUi.clusters?.of(key)?{name:finderUi.clusters.of(key).name}:null,cardOf,packGoals:goals,crafting:!!finderUi.crafting,armed:!!finderUi.craftArmed})}</section>`;}
A.playFinderOpen=t=>{const key=t.dataset.finderKey;if(!finderRowFor(key))return;finderUi.open=key;finderUi.craftArmed=false;finderUi.returnY=scrollY;playView='finderDeck';refreshPlayMenu();scrollTo({top:0});requestAnimationFrame(()=>document.getElementById('playFinderDeckTitle')?.focus?.({preventScroll:true}));};
A.playFinderBack=()=>{playView='finder';finderUi.open='';refreshPlayMenu();const y=finderUi.returnY||0;requestAnimationFrame(()=>scrollTo({top:y}));};
A.playFinderCopy=async t=>{const hit=finderRowFor(t.dataset.finderKey);if(!hit)return;const rows=new Map();for(const r of hit.row.list.cards)rows.set(r.name,(rows.get(r.name)||0)+(r.qty|0||1));
 try{await navigator.clipboard.writeText([...rows].map(([n,q])=>q+' '+n).join('\n'));toast('List copied.');}catch{toast('Copying is blocked here.');}};
// Craft all from the deck page: one tap arms it (5 s), the second spends seals at each card's cheapest rarity.
A.playFinderCraftAll=async t=>{const key=t.dataset.finderKey,hit=finderRowFor(key);if(!hit||finderUi.crafting)return;
 await confirmCraft(finderUi,key,hit.row.shortfall.missing.filter(m=>m.need>0).map(m=>({id:craftIdOf(m.name),name:m.name,n:m.need})));};
C.playFinderSort=t=>{finderUi.sort=FINDER_SORTS.some(([k])=>k===t.value)?t.value:'owned';finderUi.limit=8;finderRefresh();};
A.playFinderFilter=t=>{const f=t.dataset.finderFilter;if(!FINDER_FILTERS.some(([k])=>k===f)||f===finderUi.filter)return;finderUi.filter=f;finderUi.limit=8;finderRefresh();};
let finderQueryTimer=0;I.playFinderQuery=t=>{finderUi.query=t.value;clearTimeout(finderQueryTimer);finderQueryTimer=setTimeout(()=>{finderUi.limit=8;finderRefresh();const f=document.querySelector('[data-input="playFinderQuery"]');f?.focus({preventScroll:true});try{f.setSelectionRange(f.value.length,f.value.length);}catch{}},250);};
// Use / Build it: the list opens in the deck builder. Cards you don't own sit greyed there with
// their seal, ready to craft one by one or with Craft all; Save keeps it in your Play decks.
A.playFinderUse=t=>{const key=t.dataset.finderKey,s=playEcon.snapshot().state;let row=(finderUi.rows||[]).find(r=>r.key===key);
 // A variant opens the same way: built in full on tap.
 if(!row&&finderUi.lists.get(key))row=finderRow(finderUi.lists.get(key),{owned:ownedByName(s?.cards||[]),cardOf:n=>finderFacts.get(n),seals:finderSeals(s),rarityOf:n=>craftRarity.rarity(n)});if(!row)return;row.list.cards.forEach(r=>{const f=finderFacts.get(r.name);if(f)finderFacts.put(f);});
 const cards=[];for(const r of row.list.cards){const c=cards.find(x=>x.name===r.name);if(c)c.qty+=r.qty|0||1;else cards.push({name:r.name,qty:r.qty|0||1});}
 econUi.edit={id:null,name:row.name.slice(0,80),format:row.format,cards,dirty:true};benchUi().open=false;econUi.pool={mode:row.complete?'mine':'all',cards:[],ticket:0};playView='deck';refreshPlayMenu();scrollTo({top:0});requestAnimationFrame(()=>document.getElementById('playDeckTitle')?.focus?.({preventScroll:true}));};
A.playEconStep=t=>{const e=econUi.edit;if(!e)return;const name=t.dataset.econCard;e.cards=stepDeckCard(e.cards,name,Number(t.dataset.econStep)||0,new Map([[name,4]]),e.format);e.dirty=true;refreshPlayMenu();if(t.closest?.('#sheet'))refreshSheet?.();};
// Land styles (land-styles.js, Randall 16 Nov 2026): hold a basic under the deck, or pick Lands, and the card grid shows that
// land's styles. The baked list loads once, when the deck builder first opens. Styles already looked at are kept per device
// (cs.landSeen), so a style just got shows New, and its land a gold dot, until it is tapped.
const LAND_SEEN='cs.landSeen';let landLoad=null;
const landUi=()=>econUi.lands||(econUi.lands={type:'Forest',sort:'recent',focus:'',limit:60,busy:false,seen:null});
function ensureLands(){if(econUi.landData||landLoad)return;econUi.landError=false;landLoad=fetchJSON('/data/land-styles.json').then(d=>{if(!d?.styles)throw Error('no land styles');{const list=landStyleList(d);econUi.landData={data:d,list,byId:new Map(list.map(x=>[x.id,x]))};}}).catch(()=>{econUi.landError=true;landLoad=null;}).finally(()=>refreshPlayMenu());}
const saveLandSeen=s=>{try{localStorage.setItem(LAND_SEEN,JSON.stringify([...s].slice(-3000)));}catch{}};
function initLandSeen(){const L=landUi(),st=playEcon.snapshot().state;if(L.seen||!st)return;let s=null;try{const raw=localStorage.getItem(LAND_SEEN);if(raw)s=new Set(JSON.parse(raw));}catch{}
 // First time on this device: everything unlocked so far counts as seen, so only what comes next shows New.
 if(!s){s=new Set((st.styles||[]).map(x=>x.id));saveLandSeen(s);}L.seen=s;}
function openLands(type,held=null){const L=landUi();if(type&&LAND_TYPES.includes(type))L.type=type;L.focus=held?.id||'';L.held=held;L.limit=60;econUi.pool={...(econUi.pool||{cards:[],ticket:0}),mode:'lands'};ensureLands();initLandSeen();refreshPlayMenu();}
// The printing a land type uses in the deck being edited (the same order the picker shows).
function landInUse(type){const e=econUi.edit||{},ld=econUi.landData,st=playEcon.snapshot().state||{};if(!ld)return '';const own=econLandOwned();
 const chosen=Object.fromEntries((st.styles||[]).filter(x=>x.on&&LAND_TYPES.includes(x.n)).map(x=>[x.n,x.id]));return deckLandStyle(type,e.lands?.[type]||e.cards?.find(r=>r.name===type)?.id,own,chosen,ld.data.starter);}
function econLandOwned(){const ld=econUi.landData,st=playEcon.snapshot().state||{};return ld?landView(econUi,st,{}).owned:new Map();}
// On save every basic row carries its style's printing (a match shows only that art). Rows with a decklist printing
// (a precon's set and number) keep it until a style is picked for that land in this deck.
function landRows(rows,e){if(!econUi.landData)return rows;const own=econLandOwned(),st=playEcon.snapshot().state||{},starter=econUi.landData.data.starter;
 const chosen=Object.fromEntries((st.styles||[]).filter(x=>x.on&&LAND_TYPES.includes(x.n)).map(x=>[x.n,x.id]));
 // Mixed styles: a row with its own style keeps it (each row is its own style); one without takes the deck's main style.
 return joinLandRows(rows.map(r=>{if(!isLandType(r.name))return r;if(r.id)return {...r,id:deckLandStyle(r.name,r.id,own,chosen,starter)};if(r.set&&r.number)return r;const id=landInUse(r.name);return id?{...r,id}:r;}));}
// Mixed land styles (Randall 17 Nov, preview https://claude.ai/artifact/EzrgZVY4D9Qb8Y1rPkDyQ5). Rows of a land with no printing
// take the main style first, so a tap on the land bar and a drop of that style meet in one row.
function landRowsOwn(e,type){const main=landInUse(type);if(main)e.cards=joinLandRows(e.cards.map(r=>r.name===type&&!r.id&&!(r.set&&r.number)?{...r,id:main}:r));}
const landLabel=s=>`${s.set.toUpperCase()} ${s.num}`;
A.playLandAdd=t=>{const e=econUi.edit,id=t.dataset.id,st=econUi.landData?.byId.get(id);if(!e||!st)return;landRowsOwn(e,st.type);e.cards=addLandRow(e.cards,st.type,id);if(e.lands?.[st.type]===id)e.cards=mainLandFirst(e.cards,st.type,id);e.dirty=true;haptic('tap');if(t.dataset.quiet!=='1')toast(`+1 ${st.type}, ${landLabel(st)}`);refreshPlayMenu();};
// The land bar: one more of the main style (its own row); before the styles load, one more of that land as before.
A.playLandBar=t=>{const e=econUi.edit,type=t.dataset.econCard,id=econUi.landData?landInUse(type):'';if(!e)return;if(!id){ensureLands();return A.playEconStep({dataset:{econCard:type,econStep:'1'}});}A.playLandAdd({dataset:{id,quiet:'1'}});};
A.playLandStep=t=>{const e=econUi.edit;if(!e)return;e.cards=stepLandRow(e.cards,t.dataset.econCard,t.dataset.landId||'',Number(t.dataset.econStep)||0);e.dirty=true;
 const L=landUi();if(L.held&&!e.cards.some(r=>r.name===L.held.type&&(r.id||'')===L.held.id))L.held=null;refreshPlayMenu();};
// Hold a land row in the deck: the Lands tab opens on that row (lit gold); a style picked there changes only that row.
function holdLandRow(type,id){const L=landUi();openLands(type,{type,id:id||''});
 requestAnimationFrame(()=>document.querySelector('.pe-lp-bar')?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));}
A.playLandRestyle=t=>{const e=econUi.edit,L=landUi(),h=L.held,st=econUi.landData?.byId.get(t.dataset.id);if(!e||!h||!st)return;const n=e.cards.find(r=>r.name===h.type&&(r.id||'')===h.id)?.qty||0;
 e.cards=restyleLandRow(e.cards,h.type,h.id,st.id);e.dirty=true;L.held=null;L.focus=st.id;haptic('success');toast(`${n} ${st.type} now ${landLabel(st)}`);refreshPlayMenu();};
A.playLandHeldDone=()=>{landUi().held=null;refreshPlayMenu();};
A.playLandType=t=>{const L=landUi();L.type=t.dataset.id;L.focus='';L.held=null;L.limit=60;refreshPlayMenu();};
A.playLandSort=t=>{landUi().sort=t.dataset.id;refreshPlayMenu();};
A.playLandMore=()=>{landUi().limit+=60;refreshPlayMenu();};
A.playLandFocus=t=>{const L=landUi(),id=t.dataset.id;L.focus=id;if(L.seen&&!L.seen.has(id)){L.seen.add(id);saveLandSeen(L.seen);}refreshPlayMenu();};
A.playLandUse=t=>{const e=econUi.edit,st=econUi.landData?.byId.get(t.dataset.id);if(!e||!st)return;landRowsOwn(e,st.type);e.lands={...(e.lands||{}),[st.type]:st.id};e.cards=mainLandFirst(e.cards,st.type,st.id);e.dirty=true;haptic('tap');toast(`Main ${st.type}: ${landLabel(st)}`);refreshPlayMenu();};
A.playLandCraft=async t=>{const L=landUi(),id=t.dataset.id;if(L.busy)return;L.busy=true;refreshPlayMenu();try{await playEcon.landCraft(id);if(L.seen){L.seen.add(id);saveLandSeen(L.seen);}haptic('success');const s=econUi.landData?.list.find(x=>x.id===id);toast(s?`${s.setName} ${s.type} unlocked.`:'Land style unlocked.');}catch{}finally{L.busy=false;refreshPlayMenu();}};
A.playLandAll=async()=>{const L=landUi(),type=L.type,id=landInUse(type);if(!id||L.busy)return;L.busy=true;refreshPlayMenu();try{await playEcon.landStyle(id,true);const e=econUi.edit;if(e){landRowsOwn(e,type);e.lands={...(e.lands||{}),[type]:id};e.cards=mainLandFirst(e.cards,type,id);e.dirty=true;}const s=econUi.landData?.byId.get(id);toast(`Main ${type} in all your decks: ${s?landLabel(s):''}`);}catch{}finally{L.busy=false;refreshPlayMenu();}};
// Duals: back to Your cards with only lands showing, so two-colour lands are added from the same place.
A.playLandDuals=()=>{const b=benchUi();b.filter={...b.filter,types:['Land']};econUi.pool={...(econUi.pool||{cards:[],ticket:0}),mode:'mine'};refreshPlayMenu();};
// Hold a basic under the deck (about half a second) to open its styles; a quick tap still adds one.
(()=>{let hold=null;addEventListener('pointerdown',e=>{const el=e.target.closest?.('[data-land-hold],[data-land-row]');if(!el||e.button>0||e.target.closest('.pe-step'))return;clearTimeout(hold?.timer);hold=null;
  // Touch on a deck land row lifts it to drag out (LIFT_MS); letting go without moving opens its styles there, so no second timer.
  if(el.dataset.landRow&&e.pointerType!=='mouse'&&el.matches('[data-drag-card]'))return;
  hold={el,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{if(!hold)return;hold.fired=true;haptic('tap');const swallow=ev=>{ev.stopPropagation();ev.preventDefault();};addEventListener('click',swallow,{capture:true,once:true});setTimeout(()=>removeEventListener('click',swallow,{capture:true}),600);el.dataset.landRow?holdLandRow(el.dataset.landRow,el.dataset.landId):openLands(el.dataset.landHold);},450)};},{passive:true});
 addEventListener('pointermove',e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10){clearTimeout(hold.timer);hold=null;}},{passive:true});
 const stop=()=>{if(hold){clearTimeout(hold.timer);hold=null;}};addEventListener('pointerup',stop);addEventListener('pointercancel',stop);
 addEventListener('contextmenu',e=>{if(e.target.closest?.('[data-land-hold],[data-land-row]'))e.preventDefault();});
 // Keyboard: the menu key (or Shift+F10) on a land row opens its styles, as holding it does.
 addEventListener('keydown',e=>{if(e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return;const el=e.target.closest?.('[data-land-row]');if(!el)return;e.preventDefault();holdLandRow(el.dataset.landRow,el.dataset.landId);});})();
I.playEconDeckName=t=>{if(econUi.edit){econUi.edit.name=t.value;econUi.edit.dirty=true;}};
C.playEconDeckFormat=t=>{if(econUi.edit){econUi.edit.format=t.value;econUi.edit.dirty=true;refreshPlayMenu();}};
A.playEconToApp=async()=>{const e=econUi.edit;if(!e?.cards?.length)return;const commit=scopedCommit();const lead=e.format==='Commander'?e.cards.find(c=>c.qty===1&&/Legendary/.test(finderFacts.get(c.name)?.type_line||econFacts.card((playEcon.snapshot().state?.cards||[]).find(x=>x.n===c.name)?.o)?.t||'')):null;
 const d={id:uid(),name:(e.name||'Play deck').slice(0,100),format:e.format||'Standard',commander:lead?.name||'',strategy:'Auto',budget:0,locked:false,cards:[...e.cards.filter(c=>c!==lead).map(c=>({name:c.name,qty:c.qty})),...(e.side||[]).map(c=>({name:c.name,qty:c.qty|0||1,zone:'side'}))],versions:[]};
 await commit(s=>s.decks.push(d),{msg:`Copied “${d.name}” to My decks.`});};
A.playEconCopyList=()=>{const e=econUi.edit;if(!e?.cards?.length)return;copyText(e.cards.map(c=>`${c.qty} ${c.name}`).join('\n')+((e.side||[]).length?'\n\nSideboard\n'+e.side.map(c=>`${c.qty|0||1} ${c.name}`).join('\n'):''),'Decklist copied.');};
// Card meta from the cached tournament lists (no prices): share of lists, the archetype that
// plays it most, and a jump to Build a deck filtered to lists with the card.
function cardMetaStats(name){const out=[];for(const fmt of FINDER_FORMATS){const data=metaState('mtg:'+(fmt==='Commander'?'EDH':fmt)).data;const decks=(data?.decks||[]).filter(d=>Array.isArray(d.main));if(decks.length<8)continue;
 const want=key(name),hit=decks.filter(d=>[...(d.commanders||[]).map(r=>typeof r==='string'?r:r.name),...d.main.map(r=>r.name)].some(n=>key(n)===want||key(String(n).split(' // ')[0])===want));if(!hit.length)continue;
 const arch=new Map();for(const d of hit){const a=d.archetype||d.name||'';arch.set(a,(arch.get(a)||0)+1);}const top=[...arch].sort((a,b)=>b[1]-a[1])[0];
 out.push({format:fmt,share:hit.length/decks.length,lists:hit.length,total:decks.length,top:top?.[0]||'',topLists:top?.[1]||0});}
 return out.sort((a,b)=>b.share-a.share);}
A.playCardDecks=t=>{closeSheet();finderUi.format=FINDER_FORMATS.includes(t.dataset.format)?t.dataset.format:'Standard';finderUi.query=t.dataset.name||'';finderUi.sort='owned';finderUi.limit=8;finderUi.rows=null;playView='finder';go('#play');};
A.playEconSaveEdit=async()=>{
 const e=econUi.edit;if(!e?.cards?.length||e.busy)return;
 const sent=playDeckSignature(e);e.busy=true;refreshPlayMenu();
 try{
  const main=Object.entries(e.lands||{}).reduce((rows,[t,id])=>mainLandFirst(rows,t,id),e.cards);
  const d=await playEcon.saveDeck({id:e.id,name:e.name||'Play deck',format:e.format,cards:landRows([...main,...(e.side||[])],e)});
  if(econUi.edit!==e)return;
  e.dirty=sent!==playDeckSignature(e);e.id=d.id;
  toast(e.dirty?'Saved. Your latest edits still need saving.':'Saved to your Play decks.');
 }catch{}finally{e.busy=false;refreshPlayMenu();}
};
document.addEventListener('submit',e=>{const form=e.target.closest?.('form[data-submit]');if(!form||!A[form.dataset.submit])return;e.preventDefault();safely(A[form.dataset.submit](form));});
// The empty Quick Play seat takes you straight to your decks.
A.playFocusDecks=()=>{const list=document.getElementById('playDecksTitle');list?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});document.getElementById('playDeckSearch')?.focus?.({preventScroll:true});};
A.playOpenInspect=t=>{playSetup.inspectSeat(t.dataset.playSeat);playInspectOpen=true;refreshPlayMenu();document.querySelector('.pl-sheet-close')?.focus({preventScroll:true});};
A.playCloseInspect=()=>{if(!playInspectOpen)return;playInspectOpen=false;refreshPlayMenu();};
// The playmat sheet opens with the chosen mat in view.
document.addEventListener('toggle',e=>{if(e.target.matches?.('.pl-mat[open]'))e.target.querySelector('.pl-mat-opt[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});},true);
document.addEventListener('click',e=>{for(const d of document.querySelectorAll('.pl-format[open]'))if(!d.contains(e.target))d.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.ui.view==='play'&&playView==='deck'&&econUi.bench?.open&&!document.getElementById('sheet')?.open){e.preventDefault();A.benchFilters();return;}
 // The Filters sheet (900px and below) keeps Tab inside it, so focus never lands on the locked page behind the scrim.
 if(e.key==='Tab'&&S.ui.view==='play'&&playView==='deck'&&econUi.bench?.open&&benchNarrow()&&!document.getElementById('sheet')?.open){const panel=document.querySelector('.pe-bench-panel');
  const list=panel?[...panel.querySelectorAll('button,select,input,[tabindex]:not([tabindex="-1"])')].filter(n=>!n.disabled&&n.getClientRects().length):[];
  if(list.length){const first=list[0],last=list[list.length-1],at=document.activeElement;if(!panel.contains(at)){e.preventDefault();first.focus({preventScroll:true});}else if(e.shiftKey&&at===first){e.preventDefault();last.focus({preventScroll:true});}else if(!e.shiftKey&&at===last){e.preventDefault();first.focus({preventScroll:true});}}}if(e.key==='Escape')for(const d of document.querySelectorAll('.pl-format[open]'))d.open=false;if(e.key==='Escape'&&playInspectOpen&&S.ui.view==='play'){e.preventDefault();A.playCloseInspect();}});
A.playStyle=t=>{quickSequence++;quickStatus={busy:false,error:null};cancelPlayBuilds();const social=t.dataset.playStyle==='social';
 if(social&&!FRIEND_FORMATS.includes(playSetup.snapshot().match.format))playSetup.configure({format:'Commander'});
 if(!social&&friendRoom?.seat==='host'&&friendRoom.status==='open')void A.playFriendCancel();if(!social&&friendRoom?.seat==='guest'){friendRoom=null;forgetFriendInvite();}if(!social&&friendRoom?.target)friendRoom=null;
 playSetup.configure({mode:social?'friends':'cpu'});if(t.dataset.playStyle!=='social')playSetup.setPlayStyle(t.dataset.playStyle);if(t.dataset.playStyle==='quick'&&!quickDeckReady(playSetup.snapshot()))playSetup.clearSelection('player');refreshPlayMenu();};
// Quick Play deals only a deck whose cards are all in your Trunk.
const quickDeckReady=state=>!state.selected||state.selectedSource==='saved'&&!playLockedDecks().has(state.selected.id);
// Friend matches. The host opens a room with their deck and sends the invite link; the friend
// opens it (signing in first if needed: the invite waits in this tab), picks a deck and joins.
// The server starts one match; both players then open it on their own seat.
const FRIEND_INVITE_KEY='cs-friend-invite',FRIEND_FORMATS=['Commander','Standard','Modern'];
let friendRoom=null,friendPoll=null,friendRooms=null;
const roomsModule=()=>import('./play-forge-host-client.js');
const rooms=async()=>friendRooms||=(await roomsModule()).createFriendRooms({getAccessToken:cloudAccessToken});
// What the other player sees of you: your display name and profile picture.
// Your name goes to the other player with the Glory title you wear (play-titles.js), if you earned it.
const myTitle=()=>{try{const e=playEcon.snapshot().state;return e?wornTitle(achievementTitles(achievementRows({counters:e.counters||{},claimed:e.claimed||[],state:e}))):'';}catch{return '';}};
const myFriendCard=async()=>(await roomsModule()).friendPlayerCard({...playSetup.snapshot().profile,playTitle:myTitle()});
// An invite waiting from before sign-in opens as soon as Play shows for a signed-in player.
let inviteOpening=false;
const friendRoomView=()=>{
 const waiting=!friendRoom&&!inviteOpening&&pendingFriendInvite();
 if(waiting&&T.game()==='mtg'&&cloudInfo().user)queueMicrotask(()=>openFriendInvite(waiting));
 const face=card=>card&&{...card,avatarHtml:card.avatar!==undefined||card.avatar_url!==undefined?profileAvatar(card.avatar,card):profileAvatar(card.image&&card.crop?{game:'mtg',cardId:'friend',name:card.name||'Friend',image:card.image,...card.crop}:null,{display_name:card.name||'Friend',avatar_url:card.image&&!card.crop?card.image:''})};
 return friendRoom&&{...friendRoom,invite:undefined,target:face(friendRoom.target),opponent:face(friendRoom.opponent),link:friendRoom.seat==='host'&&friendRoom.status==='open'&&!friendRoom.target?inviteLink():null};
};
const setFriendRoom=patch=>{friendRoom=patch&&{...(friendRoom||{}),...patch};refreshPlayMenu();};
const stopFriendPoll=()=>{clearTimeout(friendPoll);friendPoll=null;};
const friendError=e=>e?.message&&!/^[A-Z_]+$/.test(e.message)?e.message:'The room could not be reached. Try again.'+(/^[A-Z_]{3,60}$/.test(e?.message||'')?' ('+e.message+')':'');
function pollFriendRoom(){
 stopFriendPoll();
 friendPoll=setTimeout(async()=>{
  const room=friendRoom;if(!room?.roomId||room.status!=='open'||(room.seat!=='host'&&!room.lobby))return;
  try{const next=await (await rooms()).read(room.roomId);if(friendRoom?.roomId!==room.roomId)return;
   if(next.status==='started'&&next.matchId){setFriendRoom({status:'started',opponent:next.opponent||null});return A.playFriendLaunch(next.matchId);}
   if(next.status==='open'&&next.lobby)setFriendRoom({you:next.you,them:next.them,opponent:next.opponent||room.opponent||null});
   if(next.status!=='open'){const who=room.target?.name||room.opponent?.name||'Your friend';if(room.lobby){setFriendRoom({status:null,roomId:null,lobby:false,you:null,them:null,error:next.status==='expired'?'This lobby timed out.':`${who} left the lobby.`});return;}setFriendRoom({status:null,roomId:null,error:room.target?(next.status==='declined'?`Not this time. ${who} can't play right now.`:next.status==='expired'?`${who} didn't answer this time. Try again later.`:'This challenge ended.'):next.status==='expired'?'Your invite expired. Make a new one.':'This room closed.'});return;}
  }catch{/* a missed look is retried */}
  pollFriendRoom();
 },2000);
}
A.playFriendCreate=async()=>{
 const state=playSetup.snapshot(),lobby=!!friendRoom?.target;if((!lobby&&!state.selected)||friendRoom?.busy)return;
 // A challenge goes out at once with no deck: both players pick one in the lobby and ready up.
 if(!lobby&&await playUpdates.beforeMatch())return;
 setFriendRoom({seat:'host',busy:true,error:null});
 try{const room=await (await rooms()).open(state.match.format,lobby?null:state.selected,await myFriendCard(),friendRoom?.target?.id||null,lobby);
  setFriendRoom({seat:'host',busy:false,roomId:room.roomId,invite:room.invite,status:'open',lobby:room.lobby===true,you:room.you,them:room.them,copied:false});pollFriendRoom();
 }catch(e){setFriendRoom({busy:false,error:friendError(e)});}
};
A.playFriendCancel=async()=>{
 const room=friendRoom;stopFriendPoll();if(!room?.roomId)return;friendRoom=room.target?{seat:'host',target:room.target}:null;refreshPlayMenu();
 try{await (await rooms()).cancel(room.roomId);}catch{if(room.lobby)toast('Couldn’t tell your friend you left. The lobby closes by itself in a few minutes.');/* it expires by itself */}
};
// The link is built here, at once, so the copy still counts as the player's own click.
const inviteLink=()=>friendRoom?.invite?'https://cardstashy.com/#play/join/'+friendRoom.invite:null;
let copiedTimer=0;
A.playFriendCopy=async()=>{
 const link=inviteLink();if(!link)return;
 let copied=false;
 try{await navigator.clipboard.writeText(link);copied=true;}
 catch{const field=document.getElementById('playInviteLink');if(field){field.focus();field.select();try{copied=document.execCommand('copy');}catch{/* the link stays selected */}}}
 if(!copied){toast('Copying was blocked. The link is selected: press Ctrl+C (or long-press) to copy it.');return;}
 setFriendRoom({copied:true});toast('Invite link copied. Send it to your friend.');
 clearTimeout(copiedTimer);copiedTimer=setTimeout(()=>{if(friendRoom?.copied)setFriendRoom({copied:false});},4000);
};
A.playFriendShare=async()=>{
 const link=inviteLink();if(!link)return;
 try{await navigator.share({title:'CardStashy match',text:`Play ${playSetup.snapshot().match.format} with me on CardStashy.`,url:link});}catch{/* the player closed the share sheet */}
};
// An invite link: kept in this tab through sign-in, then shown as the friend's room.
async function openFriendInvite(invite){
 try{sessionStorage.setItem(FRIEND_INVITE_KEY,invite);}catch{/* this visit only */}
 if(T.game()!=='mtg'||!cloudInfo().user||inviteOpening)return;
 inviteOpening=true;try{await showFriendInvite(invite);}finally{inviteOpening=false;}
}
async function showFriendInvite(invite){
 playView='lobby';playInspectOpen=false;
 try{const room=await (await rooms()).peek(invite);
  if(FRIEND_FORMATS.includes(room.format)&&playSetup.snapshot().match.format!==room.format)playSetup.configure({format:room.format});
  playSetup.configure({mode:'friends'});if(room.status!=='open')forgetFriendInvite();
  if(room.status==='started'&&room.matchId){friendRoom={seat:'guest',roomId:room.roomId,status:'started',invite,opponent:room.opponent||null};refreshPlayMenu();return A.playFriendLaunch(room.matchId);}
  if(room.lobby&&room.status==='open'){const joined=await (await rooms()).accept(invite,await myFriendCard());forgetFriendInvite();friendRoom={seat:'guest',lobby:true,roomId:room.roomId,status:'open',invite,opponent:joined.opponent||room.opponent||null,you:joined.you,them:joined.them};refreshPlayMenu();pollFriendRoom();return;}
  friendRoom={seat:'guest',roomId:room.roomId,status:room.status,invite,opponent:room.opponent||null,error:room.status==='open'?null:room.status==='started'?'This match is already full.':'This invite has ended. Ask your friend for a new one.'};
 }catch(e){playSetup.configure({mode:'friends'});friendRoom={seat:'host',error:friendError(e)};forgetFriendInvite();}
 refreshPlayMenu();
}
const pendingFriendInvite=()=>{try{return sessionStorage.getItem(FRIEND_INVITE_KEY);}catch{return null;}};
function forgetFriendInvite(){try{sessionStorage.removeItem(FRIEND_INVITE_KEY);}catch{/* nothing kept */}}
// Challenges (Randall, 1 Nov: option A). Crossed swords on a friend in the Friends list opens the
// Multiplayer lobby aimed at that friend; "Send challenge" delivers it to them alone for five minutes.
// The friend gets a sealed letter with Accept / Not now; "not now" is quiet and never says declined.
A.playChallenge=async person=>{
 if(!person?.id)return;
 if(T.game()!=='mtg'||S.ui.view!=='play')await navigate({game:'mtg',hash:'#play',mode:'push'});
 if(T.game()!=='mtg')return;
 if(friendRoom?.roomId&&friendRoom.status==='open'&&friendRoom.seat==='host')await A.playFriendCancel();
 A.playStyle({dataset:{playStyle:'social'}});playView='lobby';playInspectOpen=false;
 friendRoom={seat:'host',target:{id:person.id,name:person.label||person.username||person.display_name||'Friend',avatar:person.avatar??null,avatar_url:person.avatar_url||'',username:person.username||'',display_name:person.display_name||''}};
 refreshPlayMenu();scrollTo({top:0});
};
let challenges=[],challengeTimer=0,challengeFriends={at:0,owner:null,people:new Map()},letter=null;
const answeredChallenges=new Set();
// Only accepted friends can reach you; their names and pictures come from your own friends list.
async function friendPeople(force=false){
 const owner=cloudInfo().user?.id;
 if(!force&&challengeFriends.owner===owner&&Date.now()-challengeFriends.at<300000)return challengeFriends.people;
 const overview=await communityRequest('overview');
 challengeFriends={at:Date.now(),owner,people:new Map((overview?.people||[]).filter(p=>p.relationship==='accepted').map(p=>[p.id,p]))};
 return challengeFriends.people;
}
const inMatch=()=>!!(playerMatRoot||practicePregame||playStarting);
async function checkChallenges(){
 clearTimeout(challengeTimer);
 const owner=cloudInfo().user?.id;
 if(owner&&!accountLocked&&FORGE_PLAY_TEST_ENABLED&&document.visibilityState!=='hidden'&&!inMatch()){
  try{
   let [list,people]=await Promise.all([(await rooms()).challenges(),friendPeople()]);
   // A sender missing from the cached friends list is usually a friend accepted since: look again once, not after five minutes.
   if(list.some(c=>!people.has(c.fromId)&&!answeredChallenges.has(c.roomId)))people=await friendPeople(true);
   if(cloudInfo().user?.id===owner){
    const next=list.filter(c=>people.has(c.fromId)&&!answeredChallenges.has(c.roomId)).map(c=>({...c,friend:people.get(c.fromId)}));
    const changed=next.map(c=>c.roomId).join()!==challenges.map(c=>c.roomId).join();challenges=next;
    if(changed&&S.ui.view==='play')refreshPlayMenu();
    if(!letter&&challenges[0])showLetter(challenges[0]);
    if(letter&&!challenges.some(c=>c.roomId===letter.roomId))closeLetter();
   }
  }catch{/* checked again shortly */}
 }
 challengeTimer=setTimeout(checkChallenges,challenges.length?8000:20000);
}
function closeLetter(){letter?.node.remove();clearTimeout(letter?.timer);letter=null;}
function showLetter(c){
 closeLetter();
 const name=c.friend.username||c.friend.display_name||'A friend',node=document.createElement('aside');
 node.className='cs-challenge-letter';node.setAttribute('role','alertdialog');node.setAttribute('aria-labelledby','csLetterTitle');
 node.innerHTML=`<span class="cs-wax-seal" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4"/><path d="m7 17-3 3"/><path d="m3 19 2 2"/></svg></span><div class="cs-letter-who">${profileAvatar(c.friend.avatar,c.friend)}<span><b id="csLetterTitle">${esc(name)} challenges you</b><small>${esc(c.format)} · friend match</small></span></div><div class="cs-letter-actions"><button type="button" class="cs-letter-later">Not now</button><button type="button" class="cs-letter-accept">Accept</button></div>`;
 node.querySelector('.cs-letter-accept').onclick=()=>acceptChallenge(c);
 node.querySelector('.cs-letter-later').onclick=()=>declineChallenge(c);
 document.body.append(node);
 letter={roomId:c.roomId,node,timer:setTimeout(()=>{answeredChallenges.add(c.roomId);challenges=challenges.filter(x=>x.roomId!==c.roomId);closeLetter();if(S.ui.view==='play')refreshPlayMenu();},Math.max(0,c.expiresAt-Date.now()))};
 node.querySelector('.cs-letter-accept').focus({preventScroll:true});
}
async function acceptChallenge(c){
 answeredChallenges.add(c.roomId);challenges=challenges.filter(x=>x.roomId!==c.roomId);closeLetter();
 if(T.game()!=='mtg')await navigate({game:'mtg',hash:'#play',mode:'push'});
 if(T.game()!=='mtg')return;
 if(S.ui.view!=='play')await navigate({game:'mtg',hash:'#play',mode:'push'});
 A.playStyle({dataset:{playStyle:'social'}});await openFriendInvite(c.invite);
}
async function declineChallenge(c){
 answeredChallenges.add(c.roomId);challenges=challenges.filter(x=>x.roomId!==c.roomId);closeLetter();
 if(S.ui.view==='play')refreshPlayMenu();
 try{await (await rooms()).decline(c.roomId);}catch{/* it ends by itself in five minutes */}
 if(challenges[0])showLetter(challenges[0]);
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void checkChallenges();});
setTimeout(checkChallenges,4000);
const deckKey=d=>d?String(d.id||d.name||''):'';
// Lobby: choose your deck and tap Ready (tap again to undo). The match starts when both are ready.
A.playFriendReady=async()=>{
 const state=playSetup.snapshot(),room=friendRoom;if(!room?.lobby||!room.roomId||room.busy||room.status!=='open')return;
 const key=deckKey(state.selected),undo=!!room.you?.ready&&room.readyKey===key;
 if(!undo&&!state.selected)return;
 if(!undo&&await playUpdates.beforeMatch())return;
 setFriendRoom({busy:true,error:null});
 try{const next=await (await rooms()).ready(room.roomId,undo?{ready:false}:{deck:state.selected,ready:true,format:state.match.format});
  setFriendRoom({busy:false,you:next.you||room.you,them:next.them||room.them,readyKey:undo?null:key});
  if(next.matchId){setFriendRoom({status:'started'});await A.playFriendLaunch(next.matchId);}
 }catch(e){setFriendRoom({busy:false,error:friendError(e)});}
};
A.playFriendJoin=async()=>{
 const state=playSetup.snapshot(),room=friendRoom;if(!state.selected||room?.seat!=='guest'||room.busy)return;
 if(await playUpdates.beforeMatch())return; // the invite waits in this tab and reopens
 setFriendRoom({busy:true,error:null});
 try{const joined=await (await rooms()).join(room.invite,state.match.format,state.selected,await myFriendCard());
  forgetFriendInvite();
  setFriendRoom({busy:false,status:'started'});await A.playFriendLaunch(joined.matchId);
 }catch(e){setFriendRoom({busy:false,error:friendError(e)});}
};
// One Power and bracket read per deck per pick (the same estimates Collection shows).
const quickContexts=new WeakMap(),quickContext=deck=>{if(!quickContexts.has(deck))quickContexts.set(deck,capturePracticeDeckContext(deck).practiceContext);return quickContexts.get(deck);};
A.playFindOpponent=async()=>{
 const state=playSetup.snapshot();if(quickStatus.busy||!state.profile.signedIn||!state.selected)return false;
 const ticket=++quickSequence,scope=JSON.stringify([readPlayAccount(),state.selected,state.match]);quickStatus={busy:true,error:null};refreshPlayMenu();await new Promise(resolve=>requestAnimationFrame(resolve));
 // Random means every source: fetch the format's tournament lists too if this page has none yet (bounded wait).
 try{const metaKey='mtg:'+(state.match.format==='Commander'?'EDH':state.match.format),fmt=state.match.format;
 // Every source the app has: tournament meta, precons, your Play and Collection decks, community lists, and Deck Forge builds (Casual and Strong).
 await Promise.race([Promise.all([metaState(metaKey).data?null:loadMetaData(metaKey).catch(()=>{}),(readPlaySources().precons||[]).length?null:Promise.resolve(A.finderPrecons(fmt)).catch(()=>{})]),new Promise(resolve=>setTimeout(resolve,4000))]);
 // Only lists the engine can load are offered: a source that spells a card its own way, or a card newer than the engine, never reaches the table.
 const names=FORGE_PLAY_TEST_ENABLED?await loadEngineCardNames():null,unknown=engineUnknownCards(state.selected,names);if(unknown.length)throw Error(engineMissingText('Your deck',unknown));
 const sources=readPlaySources(),candidates=[...playTableDecks(),...Object.values(sources).flat().map(x=>x.deck),...playRandomQueue.peek(state.match.format)].filter(deck=>!FORGE_PLAY_TEST_ENABLED||forgeCpuDeckComplete(deck)&&!engineUnknownCards(deck,names).length);
 const result=chooseQuickOpponent({player:state.selected,candidates,difficulty:state.match.difficulty,streak:quickStreak(state.match.format),...(FORGE_PLAY_TEST_ENABLED?{candidateEligible:deck=>forgeDeckSupport(deck).status==='native-pending',nativeValidationPending:true}:{}),estimate:deck=>quickContext(deck).power.value,bracketOf:deck=>quickContext(deck).bracket?.value??null});
 const now=playSetup.snapshot();if(ticket!==quickSequence||JSON.stringify([readPlayAccount(),now.selected,now.match])!==scope)return false;playSetup.setQuickOpponent(result);return true;
 }catch(e){if(ticket===quickSequence)quickStatus.error=e.message;}finally{if(ticket===quickSequence){quickStatus.busy=false;refreshPlayMenu();}}
};
// Names the engine would refuse, said plainly; the first one is named.
const engineMissingText=(label,names)=>label+' has '+(names.length===1?'a card the rules engine can’t load yet: ':names.length+' cards the rules engine can’t load yet, including ')+names[0]+'.';
async function pickPodDecks(state,count){
 // Seats you filled keep your deck; only empty seats draw a random Commander deck.
 const chosen=['cpu3','cpu4'].slice(0,count).map(seat=>state.podDecks?.[seat]||null);
 if(chosen.every(Boolean))return playSetup.setExtraOpponents(chosen);
 try{if(!metaState('mtg:EDH').data)await Promise.race([loadMetaData('mtg:EDH').catch(()=>{}),new Promise(resolve=>setTimeout(resolve,4000))]);}catch{}
 const names=FORGE_PLAY_TEST_ENABLED?await loadEngineCardNames():null;
 const cardsOf=deck=>JSON.stringify([deck.commander||'',(deck.cards||[]).map(r=>String(r?.name||'').toLowerCase()).sort()]);
 const taken=new Set([state.selected,state.opponent,...chosen.filter(Boolean)].map(cardsOf)),picks=[];
 let pool=[...S.state.decks,...Object.values(readPlaySources()).flat().map(x=>x.deck)].filter(deck=>deck?.format==='Commander'&&(!FORGE_PLAY_TEST_ENABLED||forgeCpuDeckComplete(deck)&&!engineUnknownCards(deck,names).length));
 for(let i=0;i<count;i++){
  if(chosen[i]){picks.push(chosen[i]);continue;}
  const candidates=pool.filter(deck=>!taken.has(cardsOf(deck)));
  const result=chooseQuickOpponent({player:state.selected,candidates,difficulty:'Medium',estimate:deck=>quickContext(deck).power.value,bracketOf:deck=>quickContext(deck).bracket?.value??null,...(FORGE_PLAY_TEST_ENABLED?{candidateEligible:deck=>deck===state.selected||forgeDeckSupport(deck).status==='native-pending',nativeValidationPending:true}:{candidateEligible:()=>true})});
  if(taken.has(cardsOf(result.deck)))throw Error('Four-player games need more Commander decks. Load Precons or Meta in Practice, then try again.');
  taken.add(cardsOf(result.deck));picks.push(result.deck);
 }
 playSetup.setExtraOpponents(picks);
}
A.playSaveDeck=async()=>{const state=playSetup.snapshot(),deck=playSeatDeck(state,state.inspectedSeat);if(!deck)return;try{const job=savePlayDeck(deck);refreshPlayMenu();await job;}catch(e){toast(e.message);}finally{refreshPlayMenu();}};
A.playDeckSource=async t=>{playSetup.setSource(t.dataset.playSource);refreshPlayMenu();const source=t.dataset.playSource;if(['precons','community','meta'].includes(source)&&!(readPlaySources()[source]||[]).length)await A.playLoadSource();};
A.playLoadSource=async()=>{
 const state=playSetup.snapshot(),source=state.browse.source,cache=currentPlaySources(),format=state.match.format,key=source+':'+format;
 if(!['precons','community','meta'].includes(source)||cache.statuses[key]?.busy)return;
 const current=()=>currentPlaySources()===cache&&playSetup.snapshot().match.format===format;
 const jobStatus={busy:true,message:'Loading deck lists…'};cache.statuses[key]=jobStatus;refreshPlayMenu();
 try{
  if(source==='precons'){await A.finderPrecons(format);if(current())cache.statuses[key].message=S.ui.finder.msg||'Precon catalog loaded.';}
  else if(source==='meta'){const data=await loadMetaData('mtg:'+(format==='Commander'?'EDH':format),true);if(current())cache.statuses[key].message=[data.source,data.fetchedAt||''].filter(Boolean).join(' · ');}
  else{
   if(!state.profile.signedIn)throw Error('Sign in to load decks shared with you.');
   const overview=await communityRequest('overview');if(!current())return;
   const friends=(overview.people||[]).filter(p=>p.relationship==='accepted'),profiles=await Promise.allSettled(friends.slice(0,12).map(p=>communityRequest('profile',{target:p.id}).then(profile=>({profile,person:p}))));if(!current())return;
   const loaded=[];let unavailable=0;
   for(const result of profiles){if(result.status==='rejected'){unavailable++;continue;}const {profile,person}=result.value;for(const item of profile.items||[]){if(item.kind!=='deck'||item.game!=='mtg')continue;try{const deck=sharedDeckCopy(item,'play-community:'+person.id+':'+item.key);deck.source={...deck.source,author:profile.username||profile.display_name||person.username||'Community player'};loaded.push({key:person.id+':'+item.key,deck,detail:'Shared by '+deck.source.author});}catch{unavailable++;}}}
   cache.community=loaded;cache.statuses[key].message=`${loaded.length} shared decks loaded${friends.length>12?' · Showing decks from your first 12 friends':''}${unavailable?' · '+unavailable+' shared lists could not be loaded':''}. Public showcase is coming later.`;
  }
  if(current()){const entries=readPlaySources()[source]||[],names=[...new Set(entries.slice(0,24).map(e=>e.deck.commander||e.deck.cards?.find(r=>!['Forest','Plains','Island','Mountain','Swamp'].includes(r.name))?.name||e.deck.cards?.[0]?.name).filter(Boolean))];await resolveNames(names,()=>{},false,current);}
 }catch(e){if(current())cache.statuses[key]={busy:false,error:'Deck source could not load. Try again.'};}
 finally{if(currentPlaySources()===cache){cache.statuses[key].busy=false;refreshPlayMenu();}}
};
A.playPickSourceDeck=t=>{cancelPlayBuilds();const state=playSetup.snapshot(),entry=(readPlaySources()[state.browse.source]||[]).find(e=>e.key===t.dataset.playEntry);if(!entry)return toast('This source list changed. Choose it again.');try{playSetup.chooseTemporary(entry.deck,{seat:state.playStyle==='quick'?'player':state.inspectedSeat,sourceKind:entry.kind});refreshPlayMenu();focusNextPlaySelection();}catch(e){toast(e.message);}};
A.playRandomDeck=async()=>{const state=playSetup.snapshot();if(!state.profile.signedIn)return;const root=document.querySelector('.play-menu'),targetBracket=root?.querySelector('[data-opponent-bracket]')?.value||null,deckStyle=root?.querySelector('[data-opponent-style]')?.value||'classic';await playBuilders[state.playStyle==='quick'?'player':state.inspectedSeat].build({format:state.match.format,targetBracket,deckStyle});};
A.playCancelDeckBuild=()=>{const state=playSetup.snapshot();playBuilders[state.playStyle==='quick'?'player':state.inspectedSeat].cancel();};
A.playRandomOpponent=async()=>{playSetup.inspectSeat('opponent');return A.playRandomDeck();};
A.playCancelOpponentBuild=()=>practiceOpponentBuilder.cancel();
A.playUseSelectedOpponent=()=>{const state=playSetup.snapshot();if(!state.profile.signedIn||state.match.mode!=='cpu'||!state.selected)return;try{playSetup.chooseOpponent(state.selected);refreshPlayMenu();}catch(e){toast(e.message);}};
// Product activation stays gated until the real-deck/pregame/difficulty gates
// pass. The account/table lifecycle below is testable independently of activation.
const PLAY_MATCH_RELEASE_READY=true;
let playerMatHost=null,playerMatRoot=null,practicePregame=null,playStarting=false;
function closePlayerMat(){setMusic("play",null);void releasePlayOrientation();practicePregame?.destroy();practicePregame=null;playerMatHost?.detach();playerMatHost=null;playerMatRoot?.remove();playerMatRoot=null;unmountPlaymatScene();document.body.classList.remove('practice-table-open');const app=document.getElementById('app');if(app)app.inert=false;if(!accountLocked&&S.ui.view==='play'&&!syncDesktopPlayEntries(T.game()).eligible)refreshPlayMenu();document.querySelector('[data-act="playStartCandidate"]')?.focus({preventScroll:true});}
// A failed Play download must never leave the app inert behind an empty layer.
// The screen offers Return (restores the app) and Reload (fetches the current
// release, which also covers an old page asking for a chunk a deploy removed).
function playModuleFailed(error){
 if(!playerMatRoot)return;
 console.warn('Play module failed to load',error);
 playerMatRoot.innerHTML='<section class="empty play-load-failed" role="alertdialog" aria-labelledby="playLoadFailedTitle"><h1 id="playLoadFailedTitle">Play couldn’t load</h1><p>The match screen didn’t download. Check your connection, then reload to get the current version. Your decks and collection are unchanged.</p><div class="actions"><button class="btn" type="button" data-play-load="reload">Reload</button><button class="btn ghost" type="button" data-play-load="return">Return</button></div></section>';
 playerMatRoot.querySelector('[data-play-load="return"]').addEventListener('click',()=>closePlayerMat());
 playerMatRoot.querySelector('[data-play-load="reload"]').addEventListener('click',()=>{closePlayerMat();location.reload();});
 playerMatRoot.querySelector('[data-play-load="reload"]').focus({preventScroll:true});
}
const playUpdates=createPlayUpdateGate({checkRelease,notify:version=>toast(`Updating CardStashy${version==='replaced'?'':' to '+version}. Your account and decks stay saved.`),onReplaced:()=>updatePlayWhileIdle()});
// A newer release is installed while Play sits idle (on its home or lobby), never once a match is
// being set up: a reload between creating a match and opening it would lose that match (Randall, 1 Nov).
const playIdle=()=>S.ui.view==='play'&&!playStarting&&!playerMatHost&&!practicePregame&&!playerMatRoot&&!friendRoom?.roomId&&!friendRoom?.busy&&!inviteOpening;
let playUpdateChecked=false;
function updatePlayWhileIdle(){if(playIdle())void playUpdates.beforeMatch();}
A.playStartCandidate=async()=>{
 if(!PLAY_MATCH_RELEASE_READY)return toast('Practice integration is still being verified.');
 if(playStarting||playerMatHost||practicePregame||T.game()!=='mtg'||!syncDesktopPlayEntries('mtg').eligible)return;
 playStarting=true;forgeWarmAt=0; // this start claims the warm engine; warm again next time
 try{
 const initial=playSetup.snapshot();
 if(initial.playStyle==='quick'&&initial.match.mode==='cpu'&&!quickDeckReady(initial)){playSetup.clearSelection('player');refreshPlayMenu();return toast('Quick Play needs a deck with every card in your Trunk.');}
 if(initial.playStyle==='quick'&&initial.match.mode==='cpu'&&!initial.quickMatch){if(!await A.playFindOpponent())return;}
 if(T.game()!=='mtg'||S.ui.view!=='play'||!syncDesktopPlayEntries('mtg').eligible)return;
 const source=playSetup.snapshot();if(!source.selected||!source.opponent||source.match.mode!=='cpu')return toast('Choose both Practice decks first.');
 // A Commander pod: CPU 3 and CPU 4 play the decks you chose; an empty seat gets a random Commander deck (not yours, not CPU 2's, not each other's).
 if(source.playStyle==='practice'&&source.match.format==='Commander'&&Number(source.match.podSize)>2){
  const size=Number(source.match.podSize),levels=[source.match.difficulty,source.match.cpu3Level,source.match.cpu4Level].slice(0,size-1);
  if(globalThis.matchMedia?.('(pointer:coarse) and (max-width:900px)')?.matches&&levels.filter(l=>l==='Hard').length>1)return toast('Phones run one Hard CPU per game. Set the others to Easy or Normal.');
  try{await pickPodDecks(source,size-2);}catch(e){return toast(e.message);}
 }
 // Every list must load in the engine before the table opens; a refused name is said in the Play status line, not on a failed table.
 if(FORGE_PLAY_TEST_ENABLED){const names=await loadEngineCardNames(),seats=playSetup.snapshot();for(const [deck,label] of [[seats.selected,'Your deck'],[seats.opponent,'The CPU deck'],...(seats.extraOpponents||[]).map(o=>[o.deck,'A CPU deck'])]){const unknown=engineUnknownCards(deck,names);if(unknown.length){quickStatus={busy:false,error:engineMissingText(label,unknown)};return refreshPlayMenu();}}}
 if(await playUpdates.beforeMatch())return; // The page reopens Play on the current release.
 if(!document.getElementById('practiceTableStyles')){const css=document.createElement('link');css.id='practiceTableStyles';css.rel='stylesheet';css.href='experiments/phase-engine/match-table.css';document.head.append(css);}
 playerMatRoot=document.createElement('main');playerMatRoot.id='practicePlayerMat';playerMatRoot.setAttribute('data-playmat',nextPlaymat());playerMatRoot.setAttribute('aria-label','Practice player mat');document.body.append(playerMatRoot);mountPlaymatScene(playerMatRoot);document.body.classList.add('practice-table-open');void lockPlayLandscape();const app=document.getElementById('app');if(app)app.inert=true;
 const beginGame=async options=>{
  practicePregame?.destroy();practicePregame=null;
  const owner=cloudInfo().user?.id,generation=accountGeneration,current=()=>!accountLocked&&generation===accountGeneration&&owner===cloudInfo().user?.id;
  if(FORGE_PLAY_TEST_ENABLED){
   if(!document.getElementById('forgeHostedTableStyles')){const css=document.createElement('link');css.id='forgeHostedTableStyles';css.rel='stylesheet';css.href='play-forge-table.css';document.head.append(css);}
   let createForgePlayerMat,localClient;
   try{({createForgePlayerMat}=await import('./play-forge-player-mat.js'));
    // The Android app plays on the Forge engine inside the phone when it has one.
    const local=await import('./play-forge-local-client.js');if(local.localForgeAvailable()&&await local.localForgeCurrent())localClient=local.createForgeLocalClient;}
   catch(e){if(playerMatRoot)playModuleFailed(e);return;}
   if(!current()||!playerMatRoot)return;
   const cards=createForgeArtworkPreparation({selectionKey:key,isCurrent:current,
    resolveNames:(names,{isCurrent})=>resolveNames(names,()=>{},false,isCurrent),
    lookup:(name,id)=>id?S.state.printings?.[id]||storyPrints.get(id)||null:meta(name),fetchPrinting:id=>api('/cards/'+encodeURIComponent(id)),fetchPrintings:ids=>api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:ids.map(id=>({id}))})}).then(r=>r?.data||[])});
   playerMatHost=createForgePlayerMat({root:playerMatRoot,readAccount:readPlayAccount,readGoals:resultGoals,readSetup:()=>playSetup.snapshot(),getAccessToken:cloudAccessToken,createClient:localClient,
    prepareArtwork:cards.prepare,previewArtwork:cards.preview,previewLookup:cards.previewLookup,lookup:cards.lookup,resolveLate:(()=>{const late=new Set();let t=0;return name=>{late.add(name);clearTimeout(t);t=setTimeout(()=>{const names=[...late];late.clear();if(current())void resolveNames(names,()=>{},false,current);},250);};})(),onClose:closePlayerMat,onHome:()=>{closePlayerMat();go('#home');},onRematch:()=>{closePlayerMat();A.playStartCandidate();},
    // A finished match frees its engine after cleanup; warm the next one for a rematch.
    onFinished:()=>setTimeout(()=>warmForgeEngine(playSetup.snapshot(),{afterMatch:true}),4000)});
   try{await playerMatHost.start();}catch{/* The match screen presents the error and recovery action. */}return;
  }
  const cards=createPracticeCardPreparation({selectionKey:key,isCurrent:current,
   resolveNames:names=>resolveNames(names,()=>{},false,current),
   lookup:(name,id)=>id?S.state.printings?.[id]||null:meta(name),
   fetchPrinting:id=>api('/cards/'+encodeURIComponent(id))});
  playerMatHost=createPlayerMat({root:playerMatRoot,readAccount:readPlayAccount,readSetup:()=>playSetup.snapshot(),prepareArtwork:cards.prepare,reviewDecks:createPracticeCatalogReview({isCurrent:current,lookupNames:identifiers=>api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers})})}),lookup:cards.lookup,onClose:closePlayerMat,onSaveDeck:savePlayDeck,onHome:()=>{closePlayerMat();go('#home');},onRematch:()=>{closePlayerMat();A.playStartCandidate();}});
  try{await playerMatHost.start(options);}catch(e){toast(e.message);}
 };
 if(FORGE_PLAY_TEST_ENABLED)await beginGame({}); // Forge owns its opening decisions.
 else if(source.playStyle==='quick')await beginGame(resolvePracticePregame('random'));
 else practicePregame=mountPracticePregame({root:playerMatRoot,renderDeckArtwork:deck=>{const art=document.createElement('div');art.className='play-pregame-art';art.innerHTML=V.deckArtwork(deck);return art;},readAccount:readPlayAccount,readSetup:()=>playSetup.snapshot(),onCancel:closePlayerMat,onConfirm:beginGame});
 }finally{playStarting=false;}
};
// Both players open the friend match the server started, each on their own seat. The friend's
// deck stays hidden: their cards are looked up by name as they are played.
// The other player as they chose to show themselves; a room from an older server has no card.
const friendShown=card=>({name:card?.name||'Friend',image:card?.image||null,crop:card?.crop||null});
A.playFriendLaunch=async matchId=>{
 stopFriendPoll();
 if(playStarting||playerMatHost||practicePregame||T.game()!=='mtg')return;
 playStarting=true;
 try{
  const base=playSetup.snapshot();if(!base.selected)return toast('Pick your deck first.');
  for(const [id,href] of [['practiceTableStyles','experiments/phase-engine/match-table.css'],['forgeHostedTableStyles','play-forge-table.css']])if(!document.getElementById(id)){const css=document.createElement('link');css.id=id;css.rel='stylesheet';css.href=href;document.head.append(css);}
  playerMatRoot=document.createElement('main');playerMatRoot.id='practicePlayerMat';playerMatRoot.setAttribute('data-playmat',nextPlaymat());playerMatRoot.setAttribute('aria-label','Friend match player mat');document.body.append(playerMatRoot);mountPlaymatScene(playerMatRoot);document.body.classList.add('practice-table-open');void lockPlayLandscape();const app=document.getElementById('app');if(app)app.inert=true;
  const setup={...base,playStyle:'quick',lesson:null,opponent:{name:'Friend\'s deck',format:base.match.format,cards:[]},friend:friendShown(friendRoom?.opponent),friendMatch:{matchId}};
  const owner=cloudInfo().user?.id,generation=accountGeneration,current=()=>!accountLocked&&generation===accountGeneration&&owner===cloudInfo().user?.id;
  let createForgePlayerMat,lateTimer=0;const late=new Set();
  try{({createForgePlayerMat}=await import('./play-forge-player-mat.js'));}catch(e){if(playerMatRoot)playModuleFailed(e);return;}
  if(!current()||!playerMatRoot)return;
  const cards=createForgeArtworkPreparation({selectionKey:key,isCurrent:current,
   resolveNames:(names,{isCurrent})=>resolveNames(names,()=>{},false,isCurrent),
   lookup:(name,id)=>id?S.state.printings?.[id]||null:meta(name),fetchPrinting:id=>api('/cards/'+encodeURIComponent(id)),fetchPrintings:ids=>api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:ids.map(id=>({id}))})}).then(r=>r?.data||[])});
  playerMatHost=createForgePlayerMat({root:playerMatRoot,readAccount:readPlayAccount,readGoals:resultGoals,readSetup:()=>setup,getAccessToken:cloudAccessToken,
   prepareArtwork:cards.prepare,previewArtwork:cards.preview,previewLookup:cards.previewLookup,lookup:cards.lookup,resolveLate:name=>{late.add(name);clearTimeout(lateTimer);lateTimer=setTimeout(()=>{const names=[...late];late.clear();if(current())void resolveNames(names,()=>{},false,current);},250);},
   onClose:()=>{friendRoom=null;closePlayerMat();},onHome:()=>{friendRoom=null;closePlayerMat();go('#home');}});
  try{await playerMatHost.start();}catch{/* The match screen presents the error and recovery action. */}
 }finally{playStarting=false;}
};
// Story mode (story-mode-acts.md; Randall 1 Nov 18:05-18:11Z): acts of 8 battles on our Forge engine,
// talking-head scenes before each duel and speech bubbles from the seat portraits during it.
// Ordinary battles use the phone's engine when it has one; the boss always runs on the host.
const storyProgress=createStoryProgress({getAccessToken:cloudAccessToken,accountId:()=>cloudInfo()?.user?.id||null,onChange:()=>{if(S.ui.view==='play')refreshPlayMenu();}});
let storyUi={act:1,battle:null,seat:'hero',deck:'loaner',data:{},pools:{}};
const STORY_VIEWS=new Set(['story','storyAct','storyBattle']);
const STORY_LEVEL={Easy:'Easy',Normal:'Medium',Hard:'Hard'};
const storyAvatar=()=>{const p=playSetup.snapshot().profile||{};return /^https?:/.test(p.avatarUrl||'')?p.avatarUrl:'';};
const storyBattle=()=>storyUi.data[storyUi.act]?.battles.find(b=>b.id===storyUi.battle)||null;
// Story home reads every act at once: their arrivals share one Play repaint per frame, one offline notice
// covers them all, and an act's own-deck card pool loads only when that act is opened.
let storyFailNote=0;
function storyNeedAct(n,pool=true){
 if(!storyUi.data[n])loadAct(n).then(d=>{storyUi.data[n]=d;storyRepaint();}).catch(()=>{if(Date.now()-storyFailNote>4000){storyFailNote=Date.now();toast('Story could not load. Check your connection.');}});
 if(pool&&!storyUi.pools[n])loadActPool(n).then(p=>{if(!p)return;storyUi.pools[n]=p;storyRepaint();});
}
const storyGo=view=>{playView=view;playInspectOpen=false;refreshPlayMenu();scrollTo({top:0});requestAnimationFrame(()=>document.getElementById('playTitle')?.focus?.({preventScroll:true}));};
A.storyHome=()=>{storyProgress.wake();for(const a of STORY_ACTS)storyNeedAct(a.act,false);storyGo('story');};
A.storyOpenAct=t=>{const n=Number(t?.dataset?.storyAct||storyUi.act);if(!STORY_ACTS.some(a=>a.act===n))return;storyUi.act=n;storyNeedAct(n);storyGo('storyAct');setTimeout(()=>document.querySelector('.st-now')?.scrollIntoView({block:'nearest'}),120);};
A.storyOpenBattle=t=>{storyUi.battle=t.dataset.storyBattle;storyUi.seat='hero';storyUi.deck='loaner';storyUi.listSide='mine';storyUi.listOpen=false;storyGo('storyBattle');storyWantArt();storyWarm();
 // The boss runs on the host: start warming it while the player reads the setup (story-mode-acts.md A1).
 if(storyBattle()?.host)void import('./play-forge-host-client.js').then(m=>m.warmForgeHost({getAccessToken:cloudAccessToken})).catch(()=>{});};
// Story act page "Play as": the battle page with their side already chosen (story-act-and-collection brief A2).
A.storyPlayAs=t=>{A.storyOpenBattle(t);storyUi.seat='villain';refreshPlayMenu();};
A.storySeat=t=>{storyUi.seat=t.dataset.storySeat==='villain'?'villain':'hero';storyUi.deck='loaner';storyUi.listOpen=false;storyUi.listSide='mine';refreshPlayMenu();};
A.storyDeckPick=t=>{const id=t.dataset.storyDeck||'loaner';storyUi.listOpen=storyUi.deck===id?!storyUi.listOpen:true;storyUi.deck=id;storyUi.listSide='mine';if(storyUi.listOpen)storyWantArt();refreshPlayMenu();};
A.storyListSide=t=>{storyUi.listSide=t.dataset.storyList==='theirs'?'theirs':'mine';storyWantArt();refreshPlayMenu();};
// The decklists use the app's own deck viewer, so its card data loads first (the same lookups the deck pages use).
// Story decklists show the exact era printing of every card, basics included: the rows carry
// Scryfall ids, fetched once and swapped into the catalog only while the list renders.
const storyPrints=new Map(),storyPrintAsk=new Set();
const storyPrintJobs=new Set();
// Resolves once every id asked for so far is in storyPrints (or failed), so a match never starts on a half-loaded set of pins.
async function storyWantPrints(ids){const want=ids.filter(id=>id&&!storyPrints.has(id)&&!storyPrintAsk.has(id));if(!want.length){await Promise.allSettled([...storyPrintJobs]);return;}want.forEach(id=>storyPrintAsk.add(id));
 const job=(async()=>{for(let i=0;i<want.length;i+=75){try{const r=await api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:want.slice(i,i+75).map(id=>({id}))})});for(const c of r?.data||[])storyPrints.set(c.id,slim(c));}catch{want.slice(i,i+75).forEach(id=>storyPrintAsk.delete(id));}}})();storyPrintJobs.add(job);try{await job;}finally{storyPrintJobs.delete(job);}
 if(STORY_VIEWS.has(playView))refreshPlayMenu();}
function withStoryPrints(rows,fn){const saved=[];for(const r of rows){const c=r.id&&storyPrints.get(r.id);if(!c)continue;const k=key(r.name);saved.push([k,S.catalog[k]]);S.catalog[k]=c;}
 try{return fn();}finally{for(let i=saved.length-1;i>=0;i--){const [k,v]=saved[i];if(v===undefined)delete S.catalog[k];else S.catalog[k]=v;}}}
// Warm the engine as soon as a battle is open, the way the Practice deck page does.
function storyWarm(){const st=playSetup.snapshot();warmForgeEngine({...st,match:{...st.match,mode:'cpu'}});void import('./play-forge-player-mat.js').catch(()=>{});}
function storyWantArt(){const b=storyBattle();if(!b)return;void storyWantPrints([b.hero,b.villain,...(b.lessonDeck?[b.lessonDeck]:[])].flatMap(s=>s.deck.cards.map(r=>r.id)));const own=storyOwnDecks();const names=[...new Set([b.hero,b.villain].flatMap(s=>s.deck.cards.map(r=>r.name)).concat(own.flatMap(d=>d.cards.map(r=>r.name))))].filter(n=>!meta(n));if(names.length)void resolveNames(names,()=>{},false,()=>!accountLocked).then(()=>{if(STORY_VIEWS.has(playView))refreshPlayMenu();}).catch(()=>{});}
function storyOwnDecks(){const pool=storyUi.pools[storyUi.act]||null,owned=new Map((playEcon.snapshot().state?.cards||[]).map(c=>[c.n,c.c]));
 return (playEcon.snapshot().state?.decks||[]).map(d=>{let fits=ownDeckFits(d,pool);if(fits.ok){const sh=deckShortfall((d.cards||[]).filter(r=>r.board!=='side'),owned,new Map());if(!sh.complete)fits={ok:false,reason:'Some cards aren\'t in your Play collection yet.'};}const cards=(d.cards||[]).filter(r=>r.board!=='side'),lead=cards.find(r=>!/^(snow-covered )?(plains|island|swamp|mountain|forest)$/i.test(r.name));return {id:d.id,name:d.name||'Untitled deck',cards,fits,art:lead?cardImageByName(lead.name,'art_crop'):''};});}
// The Play home's Story header: the act you're on and how many of its battles are won.
const storyHomeAct=()=>{const p=storyProgress.snapshot().progress;return STORY_ACTS.find(a=>a.act===Math.min(currentAct(p),STORY_ACTS.length))||STORY_ACTS[0];};
function storyHomeProgress(){const p=storyProgress.snapshot().progress,act=storyHomeAct().act,won=Array.from({length:8},(_,i)=>battleCleared(p,`a${act}b${i+1}`)).filter(Boolean).length;return {act,won,done:currentAct(p)>STORY_ACTS.length};}
function storyMarkup(){
 const econ=playEcon.snapshot(),progress=storyProgress.snapshot().progress;
 const wait=`<section class="play-menu st-screen" aria-labelledby="playTitle"><header class="pl-head pe-head"><button class="pl-back" data-act="playHome" aria-label="Back to Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><div class="pl-head-title"><p class="eyebrow">Play</p><h1 id="playTitle" tabindex="-1">Story</h1></div></header><div class="st-loading" role="status">${brandMark('brand-loading')}</div></section>`;
 if(playView==='story')return storyHomeMarkup({progress,econ,actsData:storyUi.data});
 const data=storyUi.data[storyUi.act];if(!data){storyNeedAct(storyUi.act);return wait;}
 if(playView==='storyAct')return storyActMarkup({act:storyUi.act,data,progress,econ});
 const b=storyBattle();if(!b)return storyActMarkup({act:storyUi.act,data,progress,econ});
 const ownDecks=storyOwnDecks(),seat=storyUi.seat==='villain'&&battleCleared(progress,b.id)?'villain':'hero',other=seat==='hero'?'villain':'hero';
 const own=storyUi.deck!=='loaner'?ownDecks.find(d=>d.id===storyUi.deck):null,list=storyUi.listSide==='theirs'&&battleCleared(progress,b.id)?b[other].deck:own||b[seat].deck;
 return storyBattleMarkup({act:storyUi.act,data,battle:b,progress,econ,ui:storyUi,ownDecks,avatarUrl:storyAvatar(),listHtml:!storyUi.listOpen?'':withStoryPrints(list.cards,()=>playDeckPreview({name:list.name,format:'Vintage',cards:list.cards.map(r=>({name:r.name,qty:r.qty})),side:[]}))});
}
const storyDeck=(deck,id)=>({id,name:deck.name,format:'Vintage',cards:deck.cards.map(r=>({name:r.name,qty:r.qty,...(r.id?{printingId:r.id}:{})}))});
A.storyPlay=async({skipScene=false}={})=>{
 const data=storyUi.data[storyUi.act],b=storyBattle();if(!data||!b)return;
 if(playStarting||playerMatHost||practicePregame||T.game()!=='mtg')return;
 if(!cloudInfo()?.user?.id)return toast('Sign in to play Story mode.');
 const seat=storyUi.seat==='villain'&&battleCleared(storyProgress.snapshot().progress,b.id)?'villain':'hero',other=seat==='hero'?'villain':'hero';
 const own=storyUi.deck!=='loaner'?storyOwnDecks().find(d=>d.id===storyUi.deck&&d.fits.ok):null;
 // Story launches like Quick Play: decks known, coin flip by the engine, and the match is requested
 // straight away so it loads underneath the talking heads instead of after them.
 // Act 1 lessons: first hero-side play only, and only while lessons are on.
 const lessonRun=seat==='hero'&&isLessonBattle(b.id)&&!battleCleared(storyProgress.snapshot().progress,b.id)&&!lessonsOff();
 const base=playSetup.snapshot();
 const setup={...base,playStyle:'quick',match:{...base.match,mode:'cpu',format:'Vintage',difficulty:STORY_LEVEL[b.difficulty]||'Medium',startingPlayer:'random',podSize:2},
  selected:own?{id:own.id,name:own.name,format:'Vintage',cards:own.cards.map(r=>({name:r.name,qty:r.qty}))}:storyDeck(b[seat].deck,`story:${b.id}:${seat}`),opponent:storyDeck(lessonRun&&b.lessonDeck?b.lessonDeck.deck:b[other].deck,`story:${b.id}:${other}`),extraOpponents:[],story:{battle:b.id,seat,title:b.title,rival:(data.cast[b[other].who]||{}).name||'CPU'}};
 playStarting=true;let bubbles=null;
 try{
  for(const [id,href] of [['practiceTableStyles','experiments/phase-engine/match-table.css'],['forgeHostedTableStyles','play-forge-table.css']])if(!document.getElementById(id)){const css=document.createElement('link');css.id=id;css.rel='stylesheet';css.href=href;document.head.append(css);}
  playerMatRoot=document.createElement('main');playerMatRoot.id='practicePlayerMat';playerMatRoot.classList.add('st-match');playerMatRoot.dataset.storyAct=String(storyUi.act);if(b.mood)playerMatRoot.dataset.storyMood=b.mood;if(b.kind)playerMatRoot.dataset.storyKind=b.kind;playerMatRoot.setAttribute('data-playmat',nextPlaymat());playerMatRoot.setAttribute('aria-label','Story battle');document.body.append(playerMatRoot);mountPlaymatScene(playerMatRoot);document.body.classList.add('practice-table-open');void lockPlayLandscape();const app=document.getElementById('app');if(app)app.inert=true;
  const owner=cloudInfo().user?.id,generation=accountGeneration,current=()=>!accountLocked&&generation===accountGeneration&&owner===cloudInfo().user?.id;
  let createForgePlayerMat,localClient;
  try{({createForgePlayerMat}=await import('./play-forge-player-mat.js'));
   if(!b.host){const local=await import('./play-forge-local-client.js');if(local.localForgeAvailable()&&await local.localForgeCurrent())localClient=local.createForgeLocalClient;}}
  catch(e){if(playerMatRoot)playModuleFailed(e);return;}
  if(!current()||!playerMatRoot)return;
  // Stacked lesson draws go to the Forge host; the in-app engine only gets them once its APK has the port.
  if(lessonRun)setup.lesson=lessonSetup(b.id,localClient?STACK_LOCAL_LIVE:STACK_HOST_LIVE);
  const root=playerMatRoot;
  if(!skipScene){const lines=[...(b.slot===1&&seat==='hero'&&data.intro&&!battleCleared(storyProgress.snapshot().progress,b.id)?data.intro:[]),...b.scene,...(seat==='villain'&&b.villainScene?b.villainScene:[])];void playScene({lines,cast:data.cast,leftWho:b.hero.who,rightWho:b.villain.who,avatarUrl:storyAvatar(),title:b.title});}
  bubbles=createStoryBubbles({root,battle:b,cast:data.cast,playerSide:seat,avatarUrl:storyAvatar()});
  const coach=seat==='hero'?createLessonCoach({root,battle:lessonRun?b:{id:null},playerSide:seat}):null;
  const cards=createForgeArtworkPreparation({selectionKey:key,isCurrent:current,
   resolveNames:(names,{isCurrent})=>resolveNames(names,()=>{},false,isCurrent),
   lookup:(name,id)=>id?S.state.printings?.[id]||storyPrints.get(id)||null:meta(name),fetchPrinting:id=>api('/cards/'+encodeURIComponent(id)),fetchPrintings:ids=>api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:ids.map(id=>({id}))})}).then(r=>r?.data||[])});
  // Story pins every card to its era printing (data/story/act-N.json ids): load them in bulk before the table asks for art.
  const pinIds=[...new Set([b.hero,b.villain].flatMap(s=>s.deck.cards.map(r=>r.id)).filter(Boolean))],prepareCards=cards.prepare;cards.prepare=async(...a)=>{await storyWantPrints(pinIds);return prepareCards(...a);};
  let paid=false,rec=null;
  // The match record (on the play, turns, life) arrives just before the finished state.
  const onRec=e=>{if(e.detail?.story)rec=e.detail;};addEventListener('play:match-recorded',onRec);
  const finished=async outcome=>{bubbles?.finish(outcome);removeEventListener('play:match-recorded',onRec);if(outcome!=='win'||paid)return;paid=true;
   const seenStats=bubbles?.stats?.()||{};
   const out=await storyProgress.claim({battle:b.id,seat,deck:own?'own':'loaner'});if(out?.state)playEcon.refresh();slToast(out?.style);
   // Story deeds: what this win earned (story-deeds.js); the server re-checks and pays each once.
   const deeds=storyDeedsEarned(b.id,{...seenStats,...(rec?.facts||{}),seat,own:!!own,onPlay:typeof rec?.onPlay==='boolean'?rec.onPlay:null,endLife:rec?.life??rec?.facts?.endLife??seenStats.endLife},out?.refs||[]);
   if(deeds.length)void playEcon.reportDeeds(b.id,deeds);// the live achievement toast shows each counted deed
   const panel=root.querySelector('.play-match-result');if(panel){const note=document.createElement('p');note.className='st-result-note';const got=out?.paid||[],won=!own&&got.includes(`story:${b.id}:${seat==='villain'?'villain':'loaner'}`),rw=b.reward?.[seat]||{},coll=got.includes(`story:${b.id}:collector`);
    note.innerHTML=`${starsRow(storyProgress.snapshot().progress.battles?.[b.id])}<span>${won?rewardText(rw,b.rewardSet)+(coll?' and a Collector pack':'')+' added':coll?'A Collector pack added':out?.error?esc(out.error):own?'Your own deck earns XP. Win with the Story deck for the reward.':'Reward already claimed'}</span>`;panel.querySelector('.play-result-actions')?.before(note);}
   const ending=b.slot===8?(seat==='hero'?data.finale:data.villainFinale):b.after;
   if(ending?.length)setTimeout(()=>void playScene({lines:ending,cast:data.cast,leftWho:b.hero.who,rightWho:b.villain.who,avatarUrl:storyAvatar(),title:b.slot===8?'Act '+data.act+' finale':b.title}),2600);};
  const back=()=>{removeEventListener('play:match-recorded',onRec);bubbles?.destroy();bubbles=null;coach?.destroy();closePlayerMat();playView='storyAct';refreshPlayMenu();scrollTo({top:0});};
  playerMatHost=createForgePlayerMat({root,readAccount:readPlayAccount,readGoals:resultGoals,readSetup:()=>setup,getAccessToken:cloudAccessToken,createClient:localClient,
   prepareArtwork:cards.prepare,previewArtwork:cards.preview,previewLookup:cards.previewLookup,lookup:cards.lookup,resolveLate:(()=>{const late=new Set();let t=0;return name=>{late.add(name);clearTimeout(t);t=setTimeout(()=>{const names=[...late];late.clear();if(current())void resolveNames(names,()=>{},false,current);},250);};})(),onClose:back,onHome:back,onRematch:()=>{back();void A.storyPlay({skipScene:true});},
   onChange:state=>{bubbles?.update(state);coach?.update(state);if(state?.phase==='finished'&&state.outcome)void finished(state.outcome);},
   onFinished:()=>{}});
  try{await playerMatHost.start();}catch{/* The match screen presents the error and recovery action. */}
 }finally{playStarting=false;}
};
function playDeckPreview(deck) {
  if(!deck||!Array.isArray(deck.cards)||!Array.isArray(deck.side||[])||(deck.format!==undefined&&typeof deck.format!=='string')||[...deck.cards,...(deck.side||[])].some(row=>!row||typeof row.name!=='string'||!Number.isSafeInteger(row.qty)||row.qty<1))return '<p class="note warn">This deck needs review in Decks before its cards can be displayed.</p>';
  return deckViewer('mtg',V.deckList(deck,{readOnly:true,unfiltered:true,preserveExactList:true,cardAction:'playInspectCard'}));
}
// The engine for the next CPU match starts while the player picks decks, so the match
// itself only binds them. The host keeps a warm engine for 3 minutes; ask again after
// that, and never while a match is open.
let forgeWarmAt=0;
function warmForgeEngine(state,{afterMatch=false}={}){
 if(!FORGE_PLAY_TEST_ENABLED||!PLAY_MATCH_RELEASE_READY||state.match.mode!=='cpu'||!state.profile?.signedIn||playStarting||!afterMatch&&(playerMatHost||Date.now()-forgeWarmAt<150000))return;
 forgeWarmAt=Date.now();
 // The phone's own engine loads its card database once and keeps it; the server engine is warmed per match.
 // Refused (usually "busy": the last warm engine is still waiting), ask again in 30 s
 // instead of 150 s, so a fresh one follows soon after the 3-minute one ends.
 void import('./play-forge-local-client.js').then(local=>local.localForgeAvailable()?local.prepareLocalForge()
  :import('./play-forge-host-client.js').then(m=>m.warmForgeHost({getAccessToken:cloudAccessToken})).then(ok=>{if(!ok)forgeWarmAt=Date.now()-120000;})).catch(()=>{});
}
// The Android app gets Play ready from launch: it warms the engine as soon as the account
// is signed in, again whenever the app comes back to the screen, and every few minutes while
// someone is using it (the host keeps a warm engine for 3 minutes). It also fetches the art
// of the deck Play would start with, so the matchup and table open with their pictures.
// After 10 minutes without a touch it stops asking, so an idle phone holds no engine.
const NATIVE_WARM_IDLE_MS=600000;
function warmNativePlay(){
 let native=false;try{native=!!window.Capacitor?.isNativePlatform?.();}catch{}
 // The website does the same while Play is open (never from launch), so a player who
 // reads decks for a few minutes still starts on a warm engine and cached deck art.
 if(!FORGE_PLAY_TEST_ENABLED||!PLAY_MATCH_RELEASE_READY)return;
 let lastTouch=Date.now(),artFor='';
 const touched=()=>{lastTouch=Date.now();};
 for(const type of ['pointerdown','keydown'])addEventListener(type,touched,{passive:true,capture:true});
 // Launch and return-to-app warm once; the repeating tick only keeps a warm engine while Play is open.
 const tick=(once=false)=>{
  if((!once||!native)&&S.ui.view!=='play')return;
  if(document.hidden||accountLocked||T.game()!=='mtg'||Date.now()-lastTouch>NATIVE_WARM_IDLE_MS)return;
  const state=playSetup.snapshot();if(!state.profile?.signedIn)return;
  warmForgeEngine(state);
  const deck=state.selected,names=[...new Set([...(deck?.cards||[]),...(deck?.side||[])].map(row=>row?.name).filter(name=>typeof name==='string'))];
  const id=JSON.stringify([deck?.id,names.length]);if(!names.length||id===artFor)return;artFor=id;
  void resolveNames(names,()=>{},false,()=>!accountLocked).then(()=>{
   for(const name of names){const c=meta(name),face=c?.card_faces?.[0];for(const url of [c?.image_uris?.normal||face?.image_uris?.normal,c?.image_uris?.art_crop||face?.image_uris?.art_crop])if(url)new Image().src=url;}
  }).catch(()=>{artFor='';});
 };
 setTimeout(()=>tick(true),2000);setInterval(()=>tick(),30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){touched();tick(true);}});
 if(native)setTimeout(()=>void saveDeckArtOffline(),20000);
 // The phone's engine fetches this week's rules data once per launch (a few MB, only when newer).
 if(native)setTimeout(()=>void import('./play-forge-local-client.js').then(local=>local.updateLocalRules()).catch(()=>{}),15000);
}
// The app keeps every Magic picture it shows on the phone (CardStashyWebViewClient), so once per launch,
// in the background, it loads the art of all your Magic decks: tables and deck screens then open with
// their pictures, offline too. A few at a time, and never with Data Saver on.
async function saveDeckArtOffline(){
 try{if(navigator.connection?.saveData)return;}catch{}
 const names=[...new Set(S.state.decks.filter(d=>!d.game).flatMap(d=>[...(d.cards||[]),...(d.side||[])]).map(row=>row?.name).filter(name=>typeof name==='string'))];
 if(!names.length)return;
 try{await resolveNames(names,()=>{},false,()=>!accountLocked);}catch{}
 const urls=[...new Set(names.flatMap(name=>{const c=meta(name),faces=c?.card_faces||[];return [c?.image_uris?.normal,c?.image_uris?.art_crop,...faces.flatMap(f=>[f.image_uris?.normal,f.image_uris?.art_crop])];}).filter(url=>typeof url==='string'&&url.startsWith('https://cards.scryfall.io/')))].slice(0,3000);
 // The same deck art was saved on an earlier launch this week: don't walk (and decode) thousands of images again.
 let sig=urls.length+':';for(let i=0,h=0;i<urls.length;i++){for(const ch of urls[i])h=(h*31+ch.charCodeAt(0))|0;if(i===urls.length-1)sig+=h>>>0;}
 const SAVED_ART='cardstashy-offline-deck-art',week=7*864e5;
 try{const was=JSON.parse(localStorage.getItem(SAVED_ART)||'null');if(was?.sig===sig&&Date.now()-was.at<week)return;}catch{}
 let next=0;
 const load=url=>new Promise(done=>{const img=new Image();img.onload=img.onerror=()=>done();img.src=url;});
 await Promise.all(Array.from({length:3},async()=>{while(next<urls.length&&!accountLocked){if(document.hidden||playStarting||playerMatHost){await new Promise(r=>setTimeout(r,5000));continue;}await load(urls[next++]);}}));
 if(next>=urls.length&&!accountLocked)try{localStorage.setItem(SAVED_ART,JSON.stringify({sig,at:Date.now()}));}catch{}
}
function renderPlayPage() {
  if(T.game()!=='mtg')return '<section class="empty"><h1>Play</h1><p>Choose Magic in the game selector to prepare a CPU match.</p><a class="btn" href="#home">Return Home</a></section>';
  const device=syncDesktopPlayEntries('mtg');
  if(!device.eligible){const gate=playDeviceGate(device);return '<section class="empty play-device-guard"><span class="play-device-guard-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="9" height="16" rx="1.6"/><path d="M13.5 5.4 20.2 3.6a.8.8 0 0 1 1 .8v15.2a.8.8 0 0 1-1 .8l-6.7-1.8z"/><path d="M5.5 12h3m-1.3-1.5L8.7 12l-1.5 1.5"/></svg></span><h1>'+esc(gate.title)+'</h1><p>'+esc(gate.line)+'</p><a class="btn" href="#decks">Open Decks</a><a class="btn ghost" href="#home">Home</a></section>';}
  econWake();
  warmPlayRandom();
  storyProgress.wake();
  if(STORY_VIEWS.has(playView))return storyMarkup();
  if(ECON_VIEWS.has(playView)){const snap=playEcon.snapshot(),cards=snap.state?.cards||[];
   if(['collection','deck'].includes(playView))econFacts.wantCards(cards.map(c=>({o:c.o,id:c.p?.id})));
   if(playView==='collection'||econUi.set)econFacts.wantSets([...cards.flatMap(c=>c.s||[]),snap.state?.rewardSet?.code].filter(Boolean));
   if(playView==='packs')econFacts.wantSets((snap.state?.packs||[]).map(p=>p.set));
   if(playView==='shop'){const q=(econUi.query||'').trim().toLowerCase(),shop=snap.state?.shop||[];econFacts.wantSets([snap.state?.rewardSet?.code,...(q?shop.filter(x=>x.name.toLowerCase().includes(q)||x.code===q):shop).slice(0,q?60:24).map(x=>x.code)].filter(Boolean));}
   if(playView==='finder')return finderView(snap);
   if(playView==='finderDeck')return finderDeckView(snap);
   if(playView==='deck')builderWants(snap);
   if(playView==='decks')playDeckEmblemWants(snap);
   if(playView==='deck'){ensureLands();initLandSeen();}
   return econScreenMarkup(playView,snap,{...econUi,deckEmblem:playView==='decks'?playDeckEmblemOf:null,query:econUi.query,facts:econFacts,nameFact:n=>finderFacts.get(n),craftRarity:n=>craftRarity.rarity(n),craftId:n=>craftRarity.id(n)});}
  const state=playSetup.snapshot(),p=state.profile,tiles=new Map();state.opponentBuild=practiceOpponentBuilder.snapshot();state.deckBuild=playBuilders[state.playStyle==='quick'?'player':state.inspectedSeat].snapshot();const sources=readPlaySources(),sourceArt=new Map();for(const entries of Object.values(sources))for(const entry of entries)sourceArt.set(entry.key,V.deckArtwork(entry.deck));
  const locked=playLockedDecks();for(const summary of state.decks){const deck=playTableDeck(summary.id);if(summary.valid&&deck)tiles.set(summary.id,V.deckTile(deck,false,{playSelection:playSeatSource(state,playBrowseSeat(state))==='saved'&&playSeatDeck(state,playBrowseSeat(state))?.id===deck.id}));}
  const inspected=state.playStyle!=='quick'&&state.match.mode==='cpu'?playSeatDeck(state,state.inspectedSeat):state.selected;
  if(state.match.mode==='cpu')warmForgeEngine(state);
  if(!playUpdateChecked){playUpdateChecked=true;queueMicrotask(updatePlayWhileIdle);}
  if(playView==='home'){const st=playEcon.snapshot().state;econFacts.wantSets([...storyHomeAct().packSets,...(st?.packs||[]).map(p=>p.set),...(st?.shop||[]).slice(0,6).map(x=>x.code),...(st?.cards||[]).flatMap(c=>c.s||[])]);}
  return playMenuMarkup(state,{lockedDecks:locked,econ:playEcon.snapshot(),story:storyHomeProgress(),friendRoom:friendRoomView(),challengeCount:challenges.length,canShare:typeof navigator.share==='function',view:playView,inspectOpen:playInspectOpen,stageMode:playStageMode,searchOpen:playSearchOpen,econFacts,engine:FORGE_PLAY_TEST_ENABLED?'forge':'phase',sourceEntries:sources,sourceArt,cpuDifficulties:readCpuOptions({engine:FORGE_PLAY_TEST_ENABLED?'forge':'phase'}),quickStatus,sourceStatus:currentPlaySources().statuses[state.browse.source+':'+state.match.format]||{},savedCopy:savedPlayCopy(inspected),savePending:playSaver.isSaving(inspected),matchReleaseReady:PLAY_MATCH_RELEASE_READY,avatarMarkup:profileAvatar(p.avatarArt,{display_name:p.displayName,username:p.username,avatar_url:p.avatarUrl}),deckTiles:tiles,deckPreview:playDeckPreview(inspected),importPreview:playDeckPreview(state.reviewDeck),selectedArt:V.deckArtwork(inspected),matchupArt:{player:V.deckArtwork(state.selected),opponent:V.deckArtwork(state.opponent),cpu3:state.podDecks?.cpu3?V.deckArtwork(state.podDecks.cpu3):'',cpu4:state.podDecks?.cpu4?V.deckArtwork(state.podDecks.cpu4):''}});
}
// A Play redraw (a tap, a key, cards or facts arriving) keeps the field or button you were on: the same control is found again in
// the new markup (the bar's colour and the panel's copy apart) and gets focus and the caret back, so typing and Tab go on.
const PLAY_FOCUS_KEYS=['input','change','act','color','field','value','mv','econCard','econStep','econView','shelf','playOption','playValue'];
const playFocusIn=(el,root)=>{const d=el.dataset||{},attrs=PLAY_FOCUS_KEYS.filter(k=>d[k]!==undefined);if(!attrs.length)return null;
  const sel=el.tagName.toLowerCase()+attrs.map(k=>`[data-${k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${CSS.escape(d[k])}"]`).join(''),panel=!!el.closest('.pe-bench-panel');
  const same=[...root.querySelectorAll(sel)].filter(n=>!!n.closest('.pe-bench-panel')===panel);return {sel,panel,at:Math.max(0,same.indexOf(el))};};
const playFocusCapture=()=>{const el=document.activeElement,root=$('#content');if(!el||el===document.body||!root?.contains(el))return null;
  const key=playFocusIn(el,root);if(!key)return null;let start=null,end=null;try{if(typeof el.selectionStart==='number'){start=el.selectionStart;end=el.selectionEnd;}}catch{}return {...key,start,end};};
const playFocusRestore=f=>{if(!f)return;const now=document.activeElement;if(now&&now!==document.body&&now.isConnected)return;
  const same=[...($('#content')?.querySelectorAll(f.sel)||[])].filter(n=>!!n.closest('.pe-bench-panel')===f.panel),el=same[f.at]||same[0];if(!el||el.disabled)return;
  el.focus({preventScroll:true});if(f.start!=null)try{el.setSelectionRange(f.start,f.end);}catch{}};
const refreshPlayMenu=()=>{if(S.ui.view==='play'&&T.game()==='mtg'){
  const focus=playFocusCapture();
  const scrolls=[...document.querySelectorAll('[data-play-scroll]')].map(n=>[n.dataset.playScroll,n.scrollTop]),rows=[...document.querySelectorAll('[data-shelf-row]')].map(n=>[n.dataset.shelfRow,n.scrollLeft]);
  const importOpen=document.getElementById('playImportDisclosure')?.open;
  render();
  for(const [key,top]of scrolls){const node=document.querySelector(`[data-play-scroll="${key}"]`);if(node)node.scrollTop=top;}
  // A shelf you were swiping keeps its place when another shelf lands and the builder redraws.
  for(const [key,left]of rows){const node=document.querySelector(`[data-shelf-row="${CSS.escape(key)}"]`);if(node)node.scrollLeft=left;}
  const disclosure=document.getElementById('playImportDisclosure');if(disclosure&&importOpen!==undefined)disclosure.open=importOpen;
  if(disclosure)document.querySelector('.play-paste-pill')?.setAttribute('aria-expanded',String(disclosure.open));
  playFocusRestore(focus);
}};
function focusNextPlaySelection(){const state=playSetup.snapshot();const target=state.match.mode==='cpu'&&state.playStyle!=='quick'&&state.selected&&!state.opponent?document.querySelector('[data-act="playInspectSeat"][data-play-seat="opponent"]'):document.getElementById('playSelectedTitle');target?.focus({preventScroll:true});
 // On a phone the sticky Play bar would cover the CPU seat that is up next, so bring it to the middle.
 if(target?.dataset.playSeat==='opponent'&&matchMedia('(max-width:700px)').matches)target.closest('.pl-seat')?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
// In Practice, once your deck is in, the next pick goes to the CPU's seat (it used to replace yours).
A.playSelectDeck=t=>{cancelPlayBuilds();const before=playSetup.snapshot(),seat=before.playStyle==='quick'?'player':before.inspectedSeat;if(before.playStyle==='quick'&&before.match.mode==='cpu'&&playLockedDecks().has(t.dataset.playDeck))return toast('Some of its cards aren\'t in your Trunk yet. Practice can use it.');playSetup.selectDeck(t.dataset.playDeck,seat);const after=playSetup.snapshot();if(after.playStyle!=='quick'&&after.match.mode==='cpu'&&seat==='player'&&after.selected&&!after.opponent)playSetup.inspectSeat('opponent');refreshPlayMenu();focusNextPlaySelection();};
A.playInspectSeat=t=>{playSetup.inspectSeat(t.dataset.playSeat);refreshPlayMenu();};
A.playClearSelection=()=>{cancelPlayBuilds();playSetup.clearSelection(playSetup.snapshot().inspectedSeat);refreshPlayMenu();};
// Practice from a deck page: the Practice lobby with this saved deck in its own format.
A.deckPlayCpu=t=>{const d=deckById(t.dataset.id);if(!d)return;cancelPlayBuilds();quickSequence++;quickStatus={busy:false,error:null};if(['Standard','Commander','Modern','Pioneer','Legacy','Vintage','Pauper','Standard Brawl'].includes(d.format))playSetup.configure({format:d.format,mode:'cpu'});playSetup.setPlayStyle('practice');playSetup.selectDeck(d.id,'player');playView='lobby';playInspectOpen=false;Promise.resolve(go('#play')).then(()=>{scrollTo({top:0});document.getElementById('playTitle')?.focus?.({preventScroll:true});});};
// A deck's Play button opens Practice with that deck in your seat (Randall, 1 Nov): Practice is the one mode that
// needs no Play collection, so any real deck can go to the table there: pick the format, the CPUs, or a friend.
A.playTogglePaste=t=>{const d=document.getElementById('playImportDisclosure');if(!d)return;d.open=!d.open;t.setAttribute('aria-expanded',String(d.open));if(d.open){d.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});document.getElementById('playImportText')?.focus({preventScroll:true});}};
A.playConfigure=t=>{cancelPlayBuilds();quickSequence++;quickStatus={busy:false,error:null};playSetup.configure({[t.dataset.playOption]:t.dataset.playValue});refreshPlayMenu();document.querySelector(`[data-act="playConfigure"][aria-pressed="true"]`)?.focus({preventScroll:true});};
C.playMatchOption=t=>{cancelPlayBuilds();quickSequence++;quickStatus={busy:false,error:null};const key=t.dataset.playOption,value=t.value;playSetup.configure({[key]:value});refreshPlayMenu();document.querySelector(`[data-play-option="${key}"]${key==='mode'?':checked':''}`)?.focus({preventScroll:true});};
// Keyboards that compose a word (Gboard, Samsung) search when the word is done; redrawing
// the field mid-word would repeat the letters.
I.playDeckSearch=(t,e)=>{if(e?.isComposing)return;const start=t.selectionStart,end=t.selectionEnd;playSetup.searchDecks(t.value);refreshPlayMenu();const field=document.getElementById('playDeckSearch');field?.focus({preventScroll:true});try{field?.setSelectionRange(start,end);}catch{}};
A.playInspectCard=t=>A.card({dataset:{name:t.dataset.name,readOnly:'true'}});
I.playImportDraft=C.playImportDraft=t=>{
  const before=playSetup.snapshot();
  playSetup.updateDraft({[t.dataset.playField]:t.value});
  // An edit retires the old preview immediately. Preserve this exact field,
  // selection and scroll: all three fields intentionally share one handler.
  if(before.importStatus!=='idle'||before.error){
    const id=t.id,start=t.selectionStart,end=t.selectionEnd,scroll=t.scrollTop;
    refreshPlayMenu();const again=document.getElementById(id);again?.focus({preventScroll:true});
    try{again?.setSelectionRange(start,end);}catch{}if(again)again.scrollTop=scroll;
  }
};
A.playImportPreview=async()=>{const pending=playSetup.importDraft();refreshPlayMenu();await pending;refreshPlayMenu();};
A.playImportUse=()=>{cancelPlayBuilds();const state=playSetup.reviewImport(playSetup.snapshot().playStyle==='quick'?'player':playSetup.snapshot().inspectedSeat);refreshPlayMenu();if(!state.error)document.getElementById('playSelectedTitle')?.focus();};
function restoreSheetHistory() { const saved=sheetTrail.pop(); if(saved)restoreSheet(saved); else closeSheet(false); }
const printingPicker = createPrintingPicker({ A, C, I, openSheet, getContext:()=>S.ui.sheetCtx, getBody:()=>$("#sheetBody"), back:restoreSheetHistory });
registerWorkbench({A,C,commit,render,openSheet,closeSheet,refreshSheet,toast,
 getGame:T.game,
 getCard:(g,e,context)=>g === "mtg" ? (e.printingVerified && S.state.printings?.[e.printingId]) || (context?.print && key(context.print.name) === key(e.name) ? context.print : meta(e.name)) : contextTcgCard(g,e.cardId,context || null),
 links:(g,c)=>g === "mtg" ? Object.entries(c.purchase_uris||{}).map(([name,url])=>[name,url]) : T.SOURCES[g].buy(c),
 zoneFor:(g,c)=>T.SOURCES[g].zoneFor(c),ownKey:(g,c)=>T.SOURCES[g].ownKey(c)
});

// Yu-Gi-Oh! and Pokémon actions (tcg.js).
setTimeout(() => Object.assign(tcgCtx, { A, C, I, commit, render, openSheet, closeSheet, refreshSheet, toast, go, download, copyText, busy, rerenderKeepingFocus, writeRecord, invalidateMagicSearch: () => dbInvalidate(false), switchGame, navigationStamp, navigationCurrent, openPrintingPicker: printingPicker.open, openDeckFlow:request=>deckExperience.open(request) }) && (T.registerTcg(tcgCtx), registerCardMenus()), 0);

// Press and hold (data-hold="action"): runs that action instead of the tap's, with a haptic tick.
let holdTimer = null, heldTarget = null, holdAt = null;
const endHold = () => { clearTimeout(holdTimer); holdTimer = null; };
document.addEventListener("pointerdown", (e) => {
  const t = e.target.closest("[data-hold]");
  if (!t || t.disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
  endHold();
  holdAt = [e.clientX, e.clientY];
  holdTimer = setTimeout(() => { holdTimer = null; heldTarget = t; haptic("success"); safely(A[t.dataset.hold]?.(t)); }, 550);
});
// A drag of more than a few pixels is a scroll, not a hold.
document.addEventListener("pointermove", (e) => { if (holdTimer && Math.hypot(e.clientX - holdAt[0], e.clientY - holdAt[1]) > 10) endHold(); }, true);
for (const ev of ["pointerup", "pointercancel"]) document.addEventListener(ev, endHold, true);
document.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-hold]")) e.preventDefault(); });
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]");
  if (heldTarget && heldTarget === t) { heldTarget = null; e.preventDefault(); return; }
  heldTarget = null;
  if (!t || t.disabled) return;
  if(accountLocked && !['closeSettings','signOut','syncNow'].includes(t.dataset.act))return;
  const fn = A[t.dataset.act];
  if (!fn) return;
  if (t.tagName === "A" && t.getAttribute("href")) return;
  e.preventDefault();
  lastActTarget = t;
  haptic(hapticFor(t.dataset.act, t));
  safely(fn(t, e));
});
const comparison = new CompareSelection();
let quickCard = null, compareBusy = null;
function updateCompareTray() {
  // A new step retires only the previous comparison hint. Preserve newer feedback such as Undo.
  if (toastOwner === comparison) {
    clearTimeout(toastTimer);
    toastOwner = null;
    toastNode.classList.remove("show");
  }
  let tray = document.querySelector("#compareTray");
  if (!comparison.active) { tray?.remove(); document.body.classList.remove("choosing-compare"); return; }
  if (!tray) { tray = document.createElement("aside"); tray.id = "compareTray"; tray.className = "compare-tray"; tray.setAttribute("aria-label", "Choose cards to compare"); document.body.append(tray); }
  document.body.classList.add("choosing-compare");
  const first = comparison.cards[0];
  tray.innerHTML = `<div>${first ? artworkHTML(first,"compare-thumb") : actionIcon("compare")}<span><b>${first ? esc(first.name) : "Compare cards"}</b><small>${first ? "Tap another card to compare" : "Tap your first card"}</small></span></div><button class="icon" data-act="cancelCardCompare" aria-label="Cancel comparison">${actionIcon("close")}</button>`;
}
async function resolveActionCard(t) {
  const game = T.game(), dataset = {...t.dataset}, origin = S.ui.sheetCtx, route = location.hash, screen=navigationStamp();
  const matchingSheet = game === "mtg" ? origin?.type === "card" && key(origin.name) === key(dataset.name) : origin?.game === game && String(origin.id) === String(dataset.id);
  let card,ownedIdentity, setId=dataset.setId || (matchingSheet ? origin.setId : "") || "",setMembership=matchingSheet?origin.setMembership:null,setVariant=dataset.setVariant || dataset.setFinish || (matchingSheet ? origin.setVariant || origin.priceFinish : "") || "";
  if (game === "mtg") {
    if(dataset.entry){
      let owned=magicOwnedDetail(S.state,dataset.entry,dataset.name);ownedIdentity=owned.identity;
      if(owned.status==='loading'){
        try{owned=magicOwnedDetail(S.state,dataset.entry,dataset.name,await api('/cards/'+encodeURIComponent(owned.identity.printingId)));}
        catch(e){if(navigationCurrent(screen)&&T.game()===game&&location.hash===route&&S.ui.sheetCtx===origin)toast(e.message||'Could not load your exact saved printing. Try again.');return null;}
      }
      if(owned.status!=='ready'){toast(owned.reason);return null;}
      card=owned.card;setId=card.set;setVariant=owned.finish;
    }else if(dataset.setI !== undefined){
      const selected=S.ui.set.cards[Number(dataset.setI)];
      if(!selected || key(selected.name)!==key(dataset.name) || selected.set!==S.ui.set.code)return null;
      card=selected;setId=selected.set;
    }
    if(!dataset.entry){card ||= matchingSheet && origin.print ? origin.print : meta(dataset.name);card ||= await resolve(dataset.name, true);}
  } else {
    if(!setMembership && setId && T.ui(game).set.info?.id===setId){
      const membership=T.ui(game).set.cards.find(c=>String(c.id)===String(dataset.id))?.setContext;
      if(membership?.membership==='set-response'&&membership.game===game&&String(membership.cardId)===String(dataset.id)&&membership.releaseId===setId)setMembership={...membership};
    }
    card = await T.ensureCard(game, dataset.id);
    if(setId)card=T.setContextCard(game,setMembership?{...card,setContext:setMembership}:card,setId,T.ui(game).sets.list,{variantKey:setVariant});
    if(card?.setContext?.membership==='set-response')setMembership={...card.setContext};
  }
  if (!navigationCurrent(screen) || T.game() !== game || location.hash !== route || S.ui.sheetCtx !== origin) return null;
  if(ownedIdentity&&!magicOwnedCurrent(S.state,ownedIdentity))return null;
  if(setId)dataset.setId=setId;
  if(setVariant)dataset.setVariant=setVariant;
  return {game,card,dataset,setId,setMembership,setVariant,priceEdition:matchingSheet?origin.priceEdition||origin.edition||"":"",priceYgoEdition:matchingSheet?origin.priceYgoEdition||origin.ygoEdition||"":"",ygoPriceDefault:matchingSheet?origin.ygoPriceDefault||"":""};
}
// Keep quick +/- and manual values on the exact set slot that opened the menu.
// Other screens retain their existing gameplay/name-equivalent ownership behavior.
function quickCardLots(ref,entries) {
  if(!ref.setId)return ownedCardLots(entries,ref.card);
  if(ref.game==='mtg')return entries.filter(e=>Number(e.qty)>0&&e.printingVerified&&e.printingId===ref.card.id&&(!ref.setVariant||(e.finish||'nonfoil')===ref.setVariant));
  const release={...ref.card.setContext,id:ref.setId};
  return entries.filter(e=>T.ownedInSet(ref.game,ref.card,release,[e],T.ui(ref.game).sets.list)>0&&(!ref.setVariant||ref.setVariant==='reference'||ref.game!=='ptcg'||e.variant===ref.setVariant)&&(!ref.priceEdition||ref.game!=='ygo'||e.printing+'::'+e.rarity===ref.priceEdition)&&(!ref.priceYgoEdition||ref.game!=='ygo'||ref.ygoPriceDefault===ref.priceYgoEdition||e.edition===ref.priceYgoEdition));
}

function startCardCompare(game, first = null) {
  comparison.start(game,first); closeSheet(false); updateCompareTray();
  if (!["search","set","collection","deck","tdeck"].includes(S.ui.view)) go("#search");
  toast(first ? "Tap the second card. Scroll normally to find it." : "Tap two cards to compare. You can browse or search.", {owner:comparison});
}
async function pickCompareCard(t) {
  // Cancel and restart both replace the cards array, even on the same search page.
  const cards = comparison.cards;
  if (!comparison.active || compareBusy === cards) return;
  compareBusy = cards;
  try {
    const ref = await resolveActionCard(t); if (!ref || comparison.cards !== cards) return;
    const result = comparison.pick(ref.game,ref.card);
    if (result === "ignored") return;
    if (result === "duplicate") return toast("Choose a different card for the second slot.", {owner:comparison});
    updateCompareTray();
    if (result === "ready") {
      if (ref.game === "mtg") { S.ui.compare = [...comparison.cards]; openSheet(V.compareSheet(),{type:"compare"}); }
      else { T.ui(ref.game).compare = [...comparison.cards]; openSheet(tcgCompareSheet(ref.game,comparison.cards),{type:"tcompare"}); }
    }
  } finally { if (compareBusy === cards) compareBusy = null; }
}
// Play deck builder: hold, right-click or the menu key on a small card tile (deck row or pool card) opens
// Play's card actions, the same look as Collection's: open the card, or make its art the deck cover.
// Everywhere else in Play the gesture opens the Play card view as before.
function playHoldMenu(el){
 const e=playView==='deck'&&econUi.edit,name=el.dataset.name;if(!e?.id||!name||!el.closest?.('.pe-build-row,.pe-pool-card'))return false;
 const full=el.dataset.oracle?econFacts.card(el.dataset.oracle)?.card:null,card=full||{name},image=bannerImage('mtg',full)||cardImageByName(name,'art_crop');
 quickCard={game:'mtg',card,play:true,coverImage:image};haptic('tap');
 const pick=S.state.settings.playDeckCovers?.[e.id],isCover=!!pick?.name&&[name,name.split(' // ')[0]].includes(pick.name.split(' // ')[0]);
 openSheet(`<div class="context-menu context-card">${contextHeader({kind:'Card actions',name,meta:e.name||'',art:`<img class="quick-card-thumb" src="${esc(image)}" alt="" decoding="async" referrerpolicy="no-referrer">`})}<div class="context-group card-action-list" aria-label="Card actions">${contextAction('playHoldOpen','cardStack','Open card',{hint:'Copies, crafting and Secret Lair art',attrs:`data-name="${esc(name)}" data-play-card="1"${el.dataset.oracle?` data-oracle="${esc(el.dataset.oracle)}"`:''}`})}${isCover?contextAction('playHoldCoverReset','brush','Use the automatic deck cover',{hint:'This card is the cover now'}):contextAction('playHoldCover','brush','Deck cover',{hint:`Show this art on ${e.name||'this deck'}`})}</div></div>`,{type:'play-card-actions'});
 return true;
}
A.playHoldOpen=t=>A.card(t);
A.playHoldCover=async()=>{const ref=quickCard;if(!ref?.play)return;const target=deckCoverTarget(ref);if(!target)return closeSheet();if(!/^https:\/\//.test(String(ref.coverImage||'')))return toast('This card has no artwork to use.');await saveDeckCover(ref,target,ref.coverImage);closeSheet();toast(`${ref.card.name} is the deck art.`);};
A.playHoldCoverReset=async()=>{const ref=quickCard;if(!ref?.play)return;const target=deckCoverTarget(ref);if(!target)return closeSheet();await saveDeckCover(ref,target,null);closeSheet();toast(`${target.name} uses its automatic cover again.`);};
async function cardQuickMenu(t) {
  t?.closest?.("dialog.zoom")?.querySelector('[data-z="close"]')?.click();
  // Play has its own card actions (Play decks, Craft with seals, packs): right-click and long-press
  // there open the Play card view, never the collection app's menu.
  if (S.ui.view === "play" || S.ui.lens === "play") { const el = t?.dataset?.name ? t : t?.querySelector?.('[data-act="card"][data-name]') || t?.closest?.("[data-name]"); if (el?.dataset?.name && !playHoldMenu(el)) A.card(el); return; }
  const ref = t?.quickRef || await resolveActionCard(t); if (!ref) return;
  quickCard = ref; haptic("tap");
  const st = ref.game === "mtg" ? S.state : T.gs(ref.game);
  const lots=quickCardLots(ref,st.collection);ref.selectedLot=lots.some(e=>e.id===ref.selectedLot)?ref.selectedLot:lots.some(e=>e.id===ref.dataset.entry)?ref.dataset.entry:lots.length===1?lots[0].id:null;
  if(ref.selectedLot)ref.dataset.entry=ref.selectedLot;
  const wished = st.wishlist.some(w => ref.game === "mtg" ? key(w.name) === key(ref.card.name) : w.cardId === ref.card.id);
  openSheet(`<div class="context-menu context-card">${contextHeader({kind:'Card actions',name:ref.card.name,meta:ref.card.set_name||ref.card.set?.name||ref.card.typeLine||'',art:artworkHTML(ref.card,'quick-card-thumb')})}${cardActionButtons({game:ref.game,wished,existing:lots.length>0,quantityHtml:quickQuantity(lots,ref.selectedLot,ref.qtyBusy),second:comparison.active && comparison.cards.length>0})}<div class="context-group context-utilities">${lots.length?contextAction('quickPriceRefresh','refresh',ref.priceBusy?'Checking price…':'Refresh price',{disabled:!ref.selectedLot||ref.priceBusy}):''}${contextAction('quickArtwork','brush','Use artwork as…')}</div></div>`,{type:"card-actions",game:ref.game,id:ref.card.id,setId:ref.setId||"",setMembership:ref.setMembership,setVariant:ref.setVariant,priceEdition:ref.priceEdition,priceYgoEdition:ref.priceYgoEdition,ygoPriceDefault:ref.ygoPriceDefault});
}
// Hold a deck or binder tile for its quick actions, the same gesture as holding a card.
// Every action is also reachable inside the deck or binder; this is a shortcut, not a hiding place.
function tileMenu(tile) {
  haptic("tap");
  const to = tile.dataset.to || "", m = to.match(/^#(t?deck)\/(.+)$/);
  if (m) {
    const tcg = m[1] === "tdeck", id = decodeURIComponent(m[2]),
      d = tcg ? T.gs(T.game()).decks.find((x) => x.id === id) : S.state.decks.find((x) => x.id === id);
    if (!d) return;
    if(tcg)A.tDeckMenu({dataset:{id}});
    else A.deckMenu({dataset:{id}});
    return;
  }
  if (tile.dataset.binder) {
    openSheet(`<div class="sheet-head"><h2>Binder</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div>
      <div class="menu-list tile-menu"><button data-act="openBinder" data-game="${esc(tile.dataset.game || "")}" data-binder="${esc(tile.dataset.binder)}">${actionIcon("binder")}<span>Open binder</span></button><button data-act="editBinder" data-binder="${esc(tile.dataset.binder)}">${actionIcon("brush")}<span>Edit cover and cards</span></button></div>`, { type: "tileMenu" });
  }
}
A.tileOpen = (t) => {
  closeSheet(false);
  if (t.dataset.tcg) { (S.ui.tdeckTab ||= {})[T.game()+":"+t.dataset.deck] = t.dataset.tab; go("#tdeck/" + t.dataset.deck); }
  else go(`#deck/${t.dataset.deck}/${t.dataset.tab}`);
};
A.tileOptions = (t) => {
  closeSheet(false);
  if (t.dataset.tcg) A.tDeckMenu({ dataset: { id: t.dataset.deck } });
  else { S.ui.deckId = t.dataset.deck; A.deckMenu(); }
};
function attachTileHolds(root = document) {
  let press = null, timer = null;
  const TILE = ".deck-tile, .stash-binder[data-binder]",
    clear = () => { clearTimeout(timer); press?.tile.classList.remove("holding"); },
    cancel = () => { if(press)press.moved=true;clear(); },
    tileFor = target => {const tile=target.closest?.(TILE),control=target.closest?.('input,select,textarea,a,button');return tile&&(!control||control===tile)?tile:null;};
  root.addEventListener("pointerdown", (e) => {
    clear();const tile = tileFor(e.target);
    if (!tile || e.button !== 0 || e.isPrimary === false) { press = null; return; }
    press = { x: e.clientX, y: e.clientY, tile, held: false, pointerId:e.pointerId };
    const mine = press;
    setTimeout(() => mine === press && !mine.moved && tile.isConnected && tile.classList.add("holding"), 140);
    timer = setTimeout(() => { if (mine !== press || mine.moved || !tile.isConnected) return; mine.held = true; tile.classList.remove("holding"); tileMenu(tile); }, HOLD_MS);
  }, { passive: true });
  root.addEventListener("pointermove", (e) => { if (press && e.pointerId===press.pointerId && movedFrom(press, e))cancel(); }, { passive: true });
  root.addEventListener("pointerup", clear, { passive: true });
  root.addEventListener("pointercancel", cancel, { passive: true });
  root.addEventListener("scroll",cancel,{passive:true,capture:true});
  root.addEventListener("click", (e) => { if (e.detail!==0 && (press?.held||press?.moved) && e.target.closest?.(TILE)===press.tile) { e.preventDefault(); e.stopImmediatePropagation(); } press = null; }, true);
  root.addEventListener("contextmenu", (e) => { const tile = tileFor(e.target); if (!tile) return; e.preventDefault(); clear(); press=null; tileMenu(tile); });
  root.addEventListener("keydown",(e)=>{if(e.key!=='ContextMenu'&&!(e.key==='F10'&&e.shiftKey))return;const tile=tileFor(e.target);if(!tile)return;e.preventDefault();clear();press=null;tileMenu(tile);});
}
function registerCardMenus() {
  attachTileHolds();
  A.cancelCardCompare = () => { comparison.cancel(); updateCompareTray(); };
  A.compareOpen = A.tCompareOpen = () => startCardCompare(T.game());
  A.compareReset = () => startCardCompare("mtg");
  A.compareFrom = async t => {
 const ref = await resolveActionCard(t); if(ref)startCardCompare(ref.game,ref.card); };
  A.tCompareFrom = A.compareFrom;
  A.tCompareClear = t => { const G=T.game(), other=T.ui(G).compare?.[1-Number(t.dataset.i)]; startCardCompare(G,other); };
  A.quickCompare = () => {
    if (!quickCard || quickCard.game !== T.game()) return;
    if (comparison.active && comparison.game === quickCard.game) { closeSheet(false); return safely(pickCompareCard({dataset:quickCard.dataset})); }
    startCardCompare(quickCard.game,quickCard.card);
  };
  C.quickLot=t=>{if(quickCard){quickCard.selectedLot=t.value;cardQuickMenu({quickRef:quickCard});}};
  A.quickQty=async t=>{

    const ref=quickCard;if(!ref||ref.qtyBusy||ref.game!==T.game()||![-1,1].includes(Number(t.dataset.delta)))return;
    const lots=quickCardLots(ref,(ref.game==='mtg'?S.state:T.gs(ref.game)).collection),lot=lots.find(e=>e.id===ref.selectedLot)||(lots.length===1?lots[0]:null);if(!lot)return toast('Choose the saved version to change.');
    ref.qtyBusy=true;await cardQuickMenu({quickRef:ref});
    try{await A[ref.game==='mtg'?'qty':'tEntryQty']({dataset:{id:lot.id,delta:t.dataset.delta}});}finally{ref.qtyBusy=false;if(quickCard===ref&&S.ui.sheetCtx?.type==='card-actions')await cardQuickMenu({quickRef:ref});}
  };
  A.quickValueSave=async()=>{
  const commit=scopedCommit();
    const ref=quickCard;if(!ref||ref.qtyBusy||ref.game!==T.game())return;const input=document.querySelector('#quickLotValue'),raw=input?.value||'',value=raw===''?null:Number(raw);
    if(value!==null&&(!Number.isFinite(value)||value<0))return toast('Enter a non-negative value or leave it blank.');
    const selectedLot=ref.selectedLot;
    await commit(state=>{const st=ref.game==='mtg'?state:state.tcg[ref.game],e=quickCardLots(ref,st.collection).find(x=>x.id===selectedLot);if(e){e.manualValue=value;e.manualValueCondition=conditionName(e.condition);}}, {undo:'Updated this copy’s value.'});
    if(quickCard===ref)await cardQuickMenu({quickRef:ref});
  };
  A.quickPriceRefresh=async()=>{
    const ref=quickCard;if(!ref||ref.priceBusy||ref.game!==T.game())return;
    const lot=quickCardLots(ref,(ref.game==='mtg'?S.state:T.gs(ref.game)).collection).find(e=>e.id===ref.selectedLot);
    if(!lot)return toast('Choose a saved copy first.');
    const card=conditionCardFor(lot,ref.game);if(!card)return toast('Open the exact printing before checking its price.');
    ref.priceBusy=true;await cardQuickMenu({quickRef:ref});
    try{
      const result=await fetchConditionValue(card,lot,ref.game,null,{source:'explicit',retry:true,current:()=>quickCard===ref&&T.game()===ref.game});
      if(quickCard!==ref||T.game()!==ref.game)return;
      const quote=conditionValue(null,conditionQuoteEntry(card,{...lot,manualValue:null}),[...(card.conditionQuotes||[]),...(lot.conditionQuotes||[])]);
      toast(result.status==='deferred'&&result.reason==='offline'?'You are offline. Saved prices are still available.':quote.kind==='condition-quote'?'Price checked. Your own value is kept if set.':'No matching price returned. Saved values are kept.');
    }finally{ref.priceBusy=false;if(quickCard===ref&&S.ui.sheetCtx?.type==='card-actions')await cardQuickMenu({quickRef:ref});}
  };
  A.quickOwn = () => {
    if (!quickCard || quickCard.game !== T.game()) return;
    const {game,card} = quickCard;
    if (game === "mtg") addSheet(null,{card,name:card.name,set:card.set,number:card.collector_number,finish:quickCard.setVariant||undefined});
    else A.tOwn({dataset:{id:card.id,setId:quickCard.setId||"",setVariant:quickCard.setVariant||"",print:(quickCard.priceEdition||"").replace("::","|"),edition:quickCard.ygoPriceDefault===quickCard.priceYgoEdition?"":quickCard.priceYgoEdition||""},setMembership:quickCard.setMembership});
  };
  A.quickWish = async () => {

    if (!quickCard || quickCard.game !== T.game()) return;
    const {game,card} = quickCard;
    // The same toggle as the card page's Wishlist button: one identity rule, one write, Undo in the toast.
    closeSheet(false); await A.cardWishlist({dataset:{game,name:card.name,id:card.id}});
  };
  A.quickDeck = () => {
    if (!quickCard || quickCard.game !== T.game()) return;
    const decks=(quickCard.game === "mtg" ? S.state : T.gs(quickCard.game)).decks;
    openSheet(`<div class="sheet-head"><h2>Add to deck</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><p class="muted small">${esc(quickCard.card.name)} · Choose a deck</p><div class="card-action-list">${decks.map(d=>`<button data-act="quickDeckSave" data-deck="${esc(d.id)}"><span>${esc(d.name)}<small>${esc(d.format || "")}</small></span>${ICON.back}</button>`).join("")}</div>${!decks.length?'<p>Create your first deck, then add cards from this menu.</p>':''}<button class="btn ghost" data-act="${quickCard.game === "mtg" ? "newDeck" : "tNewDeck"}">Create a deck</button>`,{type:"card-deck-picker"});
  };
  A.quickDeckSave = async t => {

    if (!quickCard || quickCard.game !== T.game()) return;
    const {game,card}=quickCard;
    await A[game === "mtg" ? "addToDeck" : "tDeckAdd"]({dataset:{name:card.name,id:card.id,deck:t.dataset.deck}}); closeSheet(false);
  };
  A.quickBinder = () => {
    if (!quickCard || quickCard.game !== T.game()) return;
    const binders=(S.state.settings.binders || []).filter(b=>b.game===quickCard.game && b.rule==="location");
    openSheet(`<div class="sheet-head"><h2>${quickCard.dataset.entry ? "Move to binder" : "Add to binder"}</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><p class="muted small">Choose a physical binder for ${esc(quickCard.card.name)}. Filtered binders include matching cards automatically.</p><div class="card-action-list">${binders.map(b=>`<button data-act="quickBinderSave" data-binder="${esc(b.id)}"><span class="binder-swatch" style="--binder-color:${/^#[a-f0-9]{6}$/i.test(b.color)?b.color:'#7d75bb'}"></span><span>${esc(b.title)}</span></button>`).join("")}</div><button class="btn ghost" data-act="quickBinderNew">Create a binder</button>`,{type:"card-binder-picker"});
  };
  A.quickBinderSave = async t => {
  const commit=scopedCommit();
    if (!quickCard || quickCard.game !== T.game()) return;
    const {game,card,dataset}=quickCard,b=(S.state.settings.binders || []).find(b=>b.id===t.dataset.binder && b.game===game && b.rule==="location"); if(!b)return;
    if (dataset.entry) {
      await commit(s=>{const st=game==="mtg"?s:s.tcg[game],e=st.collection.find(e=>e.id===dataset.entry);if(!e)throw Error("This collection entry no longer exists.");e.location=rememberLocation(s,game,b.value);},{undo:"Moved card to binder",msg:`Moved to ${b.title}.`});closeSheet(false);return;
    }
    A.quickOwn(); const picker=document.querySelector(game==="mtg"?"#addLocationPicker":"#tLocPicker");
    if(picker){picker.value="location:"+b.value;chooseLocation(picker);}
  };
  A.quickBinderNew = () => { A.quickOwn(); const picker=document.querySelector(quickCard.game==="mtg"?"#addLocationPicker":"#tLocPicker");if(picker){picker.value="binder:new";chooseLocation(picker);} };
}
attachCardGestures({onSelect:target=>{
 const lot=target.closest?.('.lot'),input=lot?.querySelector?.('.batch-mark input');if(!input)return false;
 if(target.closest?.('label,input,select,.stepper,.lot-side'))return false;
 const button=target.closest?.('button');if(button&&!['card','tCard'].includes(button.dataset.act))return false;
 input.checked=!input.checked;C.batchToggle(input);return true;
},onHold:t=>safely(cardQuickMenu(t)),onPick:t=>safely(pickCompareCard(t)),choosing:()=>comparison.active});

document.addEventListener("pointerdown", ripple, { passive: true });
attachGestures({ closeSheet: () => A.closeSheet() });
// One shared shell measurement keeps sticky section tabs below the responsive
// game header through live viewport/fold changes without fixing workspace height.
function readSectionTabRail(content) {
  const rail=content?.querySelector?.(":scope > .tabs"),active=rail?.querySelector('[aria-selected="true"]');
  if(!rail||!active)return null;
  const box=rail.getBoundingClientRect(),tab=active.getBoundingClientRect();
  return {rail,active:active.dataset.id,left:rail.scrollLeft,width:box.width,visible:tab.left>=box.left-.5&&tab.right<=box.right+.5};
}
let sectionRailMemory=null;
function restoreSectionTabRail(content,previous=null) {
  const state=readSectionTabRail(content);if(!state){sectionRailMemory=null;return;}
  const rail=state.rail,active=rail.querySelector('[aria-selected="true"]');
  if(previous?.active===state.active){
    rail.scrollLeft=previous.left;
    // A visitor who deliberately scrolled away from the active item keeps that
    // position through same-section refreshes and viewport changes.
    if(!previous.visible){sectionRailMemory=readSectionTabRail(content);return;}
  }
  const box=rail.getBoundingClientRect(),tab=active.getBoundingClientRect();
  if(tab.left<box.left)rail.scrollLeft+=tab.left-box.left;
  else if(tab.right>box.right)rail.scrollLeft+=tab.right-box.right;
  sectionRailMemory=readSectionTabRail(content);
}
function observeShellHeader(header = document.querySelector(".topbar"), root = document.documentElement, view = window) {
  if (!header || !root) return () => {};
  let previous = -1, previousWidth = -1;
  const content=root.ownerDocument?.getElementById("content");
  const trackRail=event=>{if(event.target===content?.querySelector?.(":scope > .tabs"))sectionRailMemory=readSectionTabRail(content);};
  content?.addEventListener("scroll",trackRail,true);
  const measure = () => {
    const box=header.getBoundingClientRect(),height=Math.max(0,Math.ceil(box.height));
    if(Number.isFinite(box.width)&&box.width!==previousWidth){
      previousWidth=box.width;
      const rail=content?.querySelector?.(":scope > .tabs");
      restoreSectionTabRail(content,sectionRailMemory?.rail===rail?sectionRailMemory:null);
    }
    if (Number.isFinite(height) && height !== previous) {
      previous = height;
      root.style.setProperty("--shell-header-height", `${height}px`);
    }
  };
  measure();
  const observer = typeof view.ResizeObserver === "function" ? new view.ResizeObserver(measure) : null;
  if (observer) observer.observe(header);
  else view.addEventListener("resize", measure, { passive: true });
  return () => { observer?.disconnect(); content?.removeEventListener("scroll",trackRail,true); if (!observer) view.removeEventListener("resize", measure); };
}
attachGameTabs($("#gameTabs"));
attachHomeCommunity($("#content"));
attachHomeSwipe($("#content"), {
  enabled: () => !navigationPending && !comparison.active && !document.documentElement.classList.contains("sheet-open") && !gameChangeBlocked(),
  context: () => JSON.stringify([navigation.revision,workspaceVisitRevision,activeEntry?.entryId,location.hash]),
  current: () => S.state.settings.game || "mtg",
  switchGame: id => A.setGame({ dataset: { game: id } }),
});
attachTilt();
// Fold-out ⋯ menus close when you pick something or tap anywhere else.
document.addEventListener("click", (e) => {
  for (const m of document.querySelectorAll("details.tier-more[open]")) if (!m.contains(e.target) || e.target.closest(".tier-more-menu button")) m.open = false;
}, true);
// One rule for every card frame: a row or tile without its own tier takes it from its card
// picture, which always carries that exact printing's price (ui.js tierRing).
let tierQueued = false;
const tierSync = () => {
  tierQueued = false;
  for (const el of document.querySelectorAll(".lot:not([data-tier]), .grid-card:not([data-tier])")) {
    const i = el.querySelector("img[data-tier]");
    if (!i) continue;
    el.dataset.tier = i.dataset.tier;
    el.style.setProperty("--tier", i.style.getPropertyValue("--tier"));
  }
};
if (typeof MutationObserver !== "undefined") new MutationObserver(() => { if (!tierQueued) { tierQueued = true; requestAnimationFrame(tierSync); } }).observe(document.body, { childList: true, subtree: true });
attachRuleLearning();
const dismissConditionInfo=attachConditionInfo();
attachRuleHover();
attachSuggest({lookup:homeLookup});
attachGlassSelects();
configureConditionAuth(cloudAccessToken);
configureAiAuth(cloudAccessToken);
let conditionScheduler=createConditionRefreshScheduler();
function conditionCardFor(entry,game){
 const card=game==='mtg'?(entry.printingVerified&&S.state.printings?.[entry.printingId])||meta(entry.name):T.cardOf(game,entry.cardId);
 return card&&!card.brief&&!(game==='mtg'&&entry.printingVerified&&card.id!==entry.printingId)?card:null;
}
function conditionSelectionAllowed(card,entry,game){
 if(!card?.id||card.brief||!conditionRequest(card,entry,game))return false;
 // The provider key cannot encode dated YGO releases. Preserve both the raw
 // code/rarity collision guard and the scoped release proof before scheduling.
 if(game==='ygo'){
  if(entry.setReleaseUnverified)return false;
  const raw=T.cardOf(game,card.id)||card;
  const matches=(raw?.sets||[]).filter(p=>p.code===entry.printing&&(!entry.rarity||p.rarity===entry.rarity));
  if(matches.length>1)return false;
  if(entry.setReleaseId){
   const scoped=T.setContextCard(game,raw,entry.setReleaseId,T.currentYgoCatalogue());
   if(scoped?.setContext?.status!=='resolved'||scoped.setContext.printings.filter(p=>p.code===entry.printing&&p.rarity===entry.rarity&&!p.releasePriceAmbiguous).length!==1)return false;
  }
 }
 return true;
}
function fetchConditionValue(card,entry,game,done,options={}){
 const selected=conditionQuoteEntry(card,entry),workspaceRevision=conditionWorkspaceRevision;
 if(navigator.onLine===false)return Promise.resolve({changed:false,status:'deferred',reason:'offline'});
 if(!conditionSelectionAllowed(card,selected,game))return Promise.resolve({changed:false,status:'deferred',reason:'unverified-selection'});
 const current=()=>workspaceRevision===conditionWorkspaceRevision&&conditionSelectionAllowed(card,selected,game)&&(!options.current||options.current());
 const identityMatches=q=>{const resolved=conditionQuoteEntry(card,q);return CONDITION_IDENTITY.every(k=>String(resolved[k]||'')===String(selected[k]||''));};
 const cached=[...new Map([...(card.conditionQuotes||[]),...(selected.conditionQuotes||[])].filter(identityMatches).map(q=>[JSON.stringify(q),q])).values()];
 const value=conditionValue(null,selected,cached);
 if(value.kind==='manual'&&!options.retry)return Promise.resolve({changed:false,status:'manual'});
 const request=value.kind==='condition-quote'&&!options.retry?Promise.resolve({changed:false,status:'available',rawQuotes:cached,reused:true}):
  conditionScheduler.request(conditionRequest(card,selected,game),()=>{
   if(!conditionSelectionAllowed(card,selected,game))return {changed:false,status:'deferred',reason:'unverified-selection'};
   if(options.retry)forgetConditionAttempt(conditionRequest(card,selected,game));
   return loadConditionQuotes({...card,conditionQuotes:[...(card.conditionQuotes||[])]},selected,game);
  },{...options,current});
 return request.then(async result=>{
  if(workspaceRevision!==conditionWorkspaceRevision)return {changed:false,status:'deferred',reason:'workspace-changed'};
  if(!conditionSelectionAllowed(card,selected,game))return {changed:false,status:'deferred',reason:'unverified-selection'};
  let changed=false;
  if(['available','unpriced','unmapped'].includes(result.status)||result.rawQuotes?.length){
   // A shared request returns unbound response rows. Bind each caller separately,
   // including another serialized capture or a saved lot created while it ran.
   const rawQuotes=result.rawQuotes||result.quotes||[];
   changed=applyConditionQuotes(card,selected,rawQuotes).changed||!!result.changed;
   await queueWorkspaceWrite(async()=>{
    if(workspaceRevision!==conditionWorkspaceRevision||!conditionSelectionAllowed(card,selected,game))return;
    const canonical=conditionCardFor(selected,game);
    if(canonical&&canonical.id===card.id)changed=applyConditionQuotes(canonical,selected,rawQuotes).changed||changed;
    const lots=game==='mtg'?S.state.collection:T.gs(game).collection;
    let saved=false;
    for(const lot of lots)if((game==='mtg'?key(lot.name)===key(card.name):lot.cardId===card.id)&&
     !lot.setReleaseUnverified&&(!selected.setReleaseId||lot.setReleaseId===selected.setReleaseId)&&identityMatches(lot)&&
     conditionSelectionAllowed(card,lot,game)){
      const holder={conditionQuotes:lot.conditionQuotes||[]};
      if(applyConditionQuotes(holder,selected,rawQuotes).changed){lot.conditionQuotes=holder.conditionQuotes;saved=true;}
    }
    if(changed){if(game==='mtg'){S.catalogDirty=true;saveCatalogSoon();}else T.persistQuoteCache();}
    if(saved){changed=true;await save({queued:true});}
   });
  }
  const output={...result,changed};if(changed)refreshHomeValueGlance();if(current())done?.(output);return output;
 });
}
function refreshChangedConditions(changed){
 for(const {game,entry} of changed){
  const identity=conditionLotIdentity(entry),current=()=>{
   const lots=game==='mtg'?S.state.collection:T.gs(game).collection;
   return lots.some(lot=>lot.id===entry.id&&conditionLotIdentity(lot)===identity);
  };
  if(!current())continue;
  const card=conditionCardFor(entry,game);
  if(card)void fetchConditionValue(card,entry,game,result=>{if(result.changed&&S.ui.view==='collection'&&T.game()===game)render();},{source:'saved',current});
 }
}
let magicPriceRefresh=null;
const magicPriceAttempts=new Map();
async function refreshMagicCollectionPrices(force=false){
 const scope=mutationScope(),screen=navigationStamp(),write=scopedCommit();
 const current=()=>mutationCurrent(scope)&&navigationCurrent(screen)&&T.game()==='mtg';
 const result={total:0,refreshed:0,failed:0,skipped:0,cancelled:false,committed:false,offline:false};
 if(!current())return {...result,cancelled:true};
 if(navigator.onLine===false)return {...result,offline:true};
 const pending=magicPriceRefresh;
 if(pending?.current()){
  const previous=await pending.promise;
  // A manual refresh must not inherit the automatic pass's 150-card limit.
  if(force&&!pending.force&&current())return refreshMagicCollectionPrices(true);
  return previous;
 }
 const now=Date.now(),requests=new Map();
 for(const e of S.state.collection){
  const c=(e.printingVerified&&S.state.printings?.[e.printingId])||meta(e.name);
  if(!c?.id){
   if(force&&e.name){const token='name:'+key(e.name);requests.set(token,{token,name:e.name,identifier:{name:e.name.split(' // ')[0]}});}
   continue;
  }
  const time=Date.parse(c.checkedAt),token='id:'+c.id;
  if(force||((!Number.isFinite(time)||now-time>=86400000)&&now-(magicPriceAttempts.get(c.id)||0)>=3600000))requests.set(token,{token,card:c,identifier:{id:c.id}});
 }
 const queue=[...requests.values()].slice(0,force?5000:150);
 result.total=requests.size;result.skipped=result.total-queue.length;
 if(!queue.length)return result;
 const job={force,current,promise:null};
 magicPriceRefresh=job;
 job.promise=(async()=>{
  const updated=new Map();
  for(let i=0;i<queue.length&&current();i+=75){
   const batch=queue.slice(i,i+75);
   batch.forEach(r=>{if(r.card)magicPriceAttempts.set(r.card.id,now);});
   try{
    const data=await api('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:batch.map(r=>r.identifier)})});
    // cacheCard also evaluates personal alerts. Do not call it for a retired
    // account, workspace or game even though the catalogue itself is public.
    if(!current())break;
    const matched=new Set();
    for(const c of data.data||[]){
     const names=new Set([c.name,c.name?.split(' // ')[0],...(c.card_faces||[]).map(f=>f.name)].filter(Boolean).map(key));
     const matches=batch.filter(r=>r.card?r.card.id===c.id:names.has(key(r.name))||names.has(key(r.name.split(' // ')[0])));
     if(!c.id||!matches.length)continue;
     const old=matches.find(r=>r.card)?.card;
     const fresh=slim({...c,conditionQuotes:old?.conditionQuotes,checkedAt:new Date().toISOString()});
     updated.set(c.id,fresh);
     const aliases=matches.filter(r=>r.name).map(r=>r.name);
     if(aliases.length||meta(c.name)?.id===c.id)cacheCard(fresh,aliases);
     matches.forEach(r=>matched.add(r.token));
    }
    result.refreshed+=matched.size;result.failed+=batch.length-matched.size;
   }catch{if(current())result.failed+=batch.length;}
  }
  result.cancelled=!current();
  if(result.cancelled)return result;
  if(updated.size){
   saveCatalogSoon();
   result.committed=await write(s=>{
    for(const [id,fresh] of updated)if(s.printings?.[id])s.printings[id]={...fresh,conditionQuotes:s.printings[id].conditionQuotes||fresh.conditionQuotes};
    return true;
   },{guard:current,rerender:false,enrich:false,recordDeckWork:false,valueGames:["mtg"]})===true;
   result.cancelled=!current();
   if(!force&&result.committed&&current()&&S.ui.view==='collection')render();
  }
  return result;
 })();
 try{return await job.promise;}finally{if(magicPriceRefresh===job)magicPriceRefresh=null;}
}
function refreshCollectionConditions(){
 if(S.ui.view!=='collection'||!conditionScheduler.canScheduleCollection()||navigator.onLine===false)return;
 const game=T.game(),lots=game==='mtg'?S.state.collection:T.gs(game).collection,visibleIds=new Set();
 for(const node of document.querySelectorAll('#content [data-entry]')){
  const rect=node.getBoundingClientRect();if(rect.height>0&&rect.bottom>0&&rect.top<innerHeight)visibleIds.add(node.dataset.entry);
 }
 let cursor='';try{cursor=localStorage.getItem(conditionCursorKey(game))||'';}catch{}
 const eligible=entry=>{
  const card=conditionCardFor(entry,game);if(!conditionSelectionAllowed(card,entry,game))return false;
  if(['manual','condition-quote'].includes(conditionValue(null,conditionQuoteEntry(card,entry),[...(card.conditionQuotes||[]),...(entry.conditionQuotes||[])]).kind))return false;
  return !conditionScheduler.has(conditionRequest(card,entry,game));
 };
 const selected=selectConditionLots(lots,{cursor,visibleIds,eligible});
 try{if(selected.cursor)localStorage.setItem(conditionCursorKey(game),selected.cursor);}catch{}
 for(const entry of selected.entries){
  const card=conditionCardFor(entry,game),identity=conditionLotIdentity(entry);
  void fetchConditionValue(card,entry,game,result=>{if(result.changed&&S.ui.view==='collection'&&T.game()===game)render();},{source:'collection',current:()=>S.ui.view==='collection'&&T.game()===game&&
   (game==='mtg'?S.state.collection:T.gs(game).collection).some(lot=>lot.id===entry.id&&conditionLotIdentity(lot)===identity)});
 }
}
// Collection filtering updates only its list, without a full app render.
for(const event of ['input','change'])document.addEventListener(event,e=>{
 if(S.ui.view==='collection'&&e.target.closest?.('#content'))setTimeout(refreshCollectionConditions,0);
});
function refreshConditionPrice(retry=false){
 const node=$("#conditionPricePreview"),ctx=S.ui.sheetCtx;if(!node||!ctx)return;
 const raw=$("#lotManualValue")?.value??'',manualValue=raw===''?null:Number(raw);
 let entry,price,sourceCard,sourceGame,reference=null,referenceLabel='Reference price';
 if(ctx.type==='tadd'){
  const game=ctx.game;if(!['ptcg','ygo'].includes(game)||game!==T.game())return;const card=contextTcgCard(game,ctx.id,ctx),pr=$("#tPrint")?.value||'',[printing,rarity]=game==='ygo'?pr.split('|'):['',''];
  entry={cardId:card?.id,...(ctx.setId?{setReleaseId:ctx.setId}:{}),condition:$("#tCond")?.value,language:$("#tLanguage")?.value||'en',variant:game==='ptcg'?pr:'',printing:printing||'',rarity:rarity||'',edition:$("#tEdition")?.value||'',manualValue,manualValueCondition:conditionName($("#tCond")?.value)};
  entry=conditionQuoteEntry(card,entry);
  const exact = !ctx.setId || (card?.setContext?.status === 'resolved' && (game !== 'ygo' || card.setContext.printings.filter(p=>p.code===printing&&p.rarity===rarity&&!p.releasePriceAmbiguous).length === 1 && (T.cardOf(game,ctx.id)?.sets||[]).filter(p=>p.code===printing&&p.rarity===rarity).length === 1));
  price=exact?T.entryPrice(card,{...entry,manualValue:null}):null;
  if(exact){sourceCard=card;sourceGame=game;
   reference=T.referenceEntryPrice(card,entry);
   if(reference==null&&game==='ygo'){
    const matches=(card.sets||[]).filter(p=>p.code===printing&&p.rarity===rarity);
    if(matches.length===1){reference=matches[0].price??null;referenceLabel='Set reference · edition unverified';}
   }
  }
 }else if(ctx.type==='add'){
  const card=(ctx.entry?.printingVerified&&S.state.printings?.[ctx.entry.printingId])||ctx.lookup;entry={...ctx.entry,condition:$("#addCondition")?.value,finish:$("#addFinish")?.value,language:$("#addLanguage")?.value,manualValue,manualValueCondition:conditionName($("#addCondition")?.value)};
  price=conditionValue(cardPrice(card,entry.finish),{...entry,manualValue:null},card?.conditionQuotes||[]).price;
  const set=$('#addSet')?.value?.trim().toLowerCase(),number=$('#addNumber')?.value?.trim();
  if((set&&set!==String(card?.set||'').toLowerCase())||(number&&number!==String(card?.collector_number||'')))price=null;
  else {sourceCard=card;sourceGame='mtg';reference=cardPrice(card,entry.finish);}
 }else return;
 const referenceInfo={reference,referenceLabel,retryAction:sourceCard?'retryConditionPrice':'',buyLink:sourceCard?conditionBuyLink(sourceGame,sourceCard,entry):null};
 const paint=(value,quotes,lookup)=>{
  // A source response may arrive while the user edits their value. Read the
  // live field without replacing it; only exact card/condition changes retire
  // this response. This keeps the comparison current without a second fetch.
  const input=$("#lotManualValue"),raw=input?.value??'',currentEntry={...entry,manualValue:raw===''?null:Number(raw)};
  node.innerHTML=conditionPriceHtml(value,currentEntry,quotes,lookup);
  if(input)input.placeholder=conditionManualPlaceholder(currentEntry,quotes,lookup);
 };
 paint(price,[...(sourceCard?.conditionQuotes||[]),...(entry.conditionQuotes||[])],referenceInfo);
 const selectionKey=JSON.stringify([...CONDITION_IDENTITY.map(k=>entry[k]||''),entry.condition||'']);node.conditionSelectionKey=selectionKey;
 const current=()=>node.isConnected&&S.ui.sheetCtx===ctx&&node.conditionSelectionKey===selectionKey;
 if(sourceCard){
  if(price==null)paint(price,[...(sourceCard.conditionQuotes||[]),...(entry.conditionQuotes||[])],{...referenceInfo,status:'loading'});
  Promise.resolve(fetchConditionValue(sourceCard,entry,sourceGame,null,{source:'search',current,retry})).then(result=>{
   if(!current()||!result)return;
   const quotes=[...(sourceCard.conditionQuotes||[]),...(entry.conditionQuotes||[])],fresh=conditionValue(price,{...entry,manualValue:null},quotes).price;
   paint(fresh,quotes,{...referenceInfo,...result});
  });
 }
}
A.retryConditionPrice=()=>refreshConditionPrice(true);
document.addEventListener("change",e=>{if(e.target.matches?.("#addCondition,#addFinish,#addLanguage,#tCond,#tPrint,#tEdition,#tLanguage")){for(const n of document.querySelectorAll("#lotManualValue,#quickLotValue"))n.value="";refreshConditionPrice();}});
document.addEventListener("input",e=>{if(e.target.matches?.('#addSet,#addNumber')){if($('#lotManualValue'))$('#lotManualValue').value='';refreshConditionPrice();}else if(e.target.id==='lotManualValue')refreshConditionPrice();});
document.addEventListener("submit",e=>{
 const form=e.target.closest?.('[data-auth-action]');if(!form)return;
 e.preventDefault();const action=A[form.dataset.authAction];if(action)safely(action(form.querySelector('button[type="submit"]')));
});
document.addEventListener("change", (e) => {
  const t = e.target.closest("[data-change]");
  if (t && C[t.dataset.change]) safely(C[t.dataset.change](t, e));
});
document.addEventListener("input", (e) => {
  const t = e.target.closest("[data-input]");
  if (t && I[t.dataset.input]) I[t.dataset.input](t, e);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const t = e.target.closest("[data-enter]");
  if (!t || !A[t.dataset.enter]) return;
  e.preventDefault();
  safely(A[t.dataset.enter](t, e));
});
$("#sheet").addEventListener("click", (e) => {
  if (e.target.id === "sheet") A.closeSheet();
});
$("#sheet").addEventListener("cancel", (e) => {
  if (S.ui.sheetCtx?.type === "printing-picker") { e.preventDefault(); printingPicker.cancel(); }
  else if(askNavigation?.atSheet){e.preventDefault();askNavigation.backToAsk();}
});
$("#sheet").addEventListener("close", () => {
  // close() queues its event. A selection can already have opened the next sheet
  // by the time it arrives; that older event must not clear the new session.
  if ($("#sheet").open) return;
  T.cancelProvenBuild();
  if (['matchup','matchup-import'].includes(S.ui.sheetCtx?.type) || sheetTrail.items?.some(item=>item.ctx?.type==='matchup')) aiMatchups.cancel();
  printingPicker.abandon();
  sheetTrail.clear();
  binderDragCleanup?.(); binderDragCleanup=null;
  S.ui.sheetCtx = null;
  document.documentElement?.classList.remove("sheet-open");
  // Return focus to the button that opened the sheet, or its re-rendered twin.
  const back = sheetReturn;
  sheetReturn = null;
  if (back?.isConnected) back.focus({ preventScroll: true });
  else if (back?.dataset?.act) {
    const sel = `[data-act="${back.dataset.act}"]` + (back.dataset.name ? `[data-name="${CSS.escape(back.dataset.name)}"]` : "");
    document.querySelector(sel)?.focus({ preventScroll: true });
  }
});

const busy = (btn, text) => {
  if (!btn) return () => {};
  const old = btn.textContent;
  btn.disabled = true;
  if (text) btn.textContent = text;
  return () => {
    if (btn.isConnected) {
      btn.disabled = false;
      btn.textContent = old;
    }
  };
};

/* ---------- navigation ---------- */

A.go = (t) => {
  if(!askNavigation?.active&&!askNavigation?.busy)closeSheet();
  go(t.dataset.to);
};
A.closeSheet = () => S.ui.sheetCtx?.type === "printing-picker" ? printingPicker.cancel() : askNavigation?.backToAsk() || closeSheet(false);
A.sheetHistoryBack = () => S.ui.sheetCtx?.type === "printing-picker" ? printingPicker.cancel() : askNavigation?.back() || restoreSheetHistory();
A.askReturn = () => askNavigation?.backToAsk();
A.routeHistoryBack=()=>{const saved=routeTrail.pop();if(!saved || saved.game!==T.game())return;closeSheet(false);go(saved.route);setTimeout(()=>{if(location.hash!==saved.route)return;restoreSheet(saved);window.scrollTo(0,saved.pageScroll);},0);};
document.addEventListener?.("error",handleArtworkError,true);
// Refresh after the exact image (or its fallback) loads, without another render.
document.addEventListener?.("load",e=>{if(e.target?.closest?.("#homeHero"))updateAmbient();},true);
if(typeof MutationObserver !== "undefined"){
 new MutationObserver(()=>wireSheetBack()).observe($("#sheetBody"),{childList:true,subtree:true});
 new MutationObserver(()=>wireRouteBack()).observe($("#content"),{childList:true});
}
function binderRows(game, location = null) {
  const collection = game === "mtg" ? S.state.collection : T.gs(game).collection;
  return collection.filter(entry=>location === null || String(entry.location || "").trim()===location).map(entry=>{
    const c = game === "mtg" ? magicOwnedCard(entry,S.state.printings?.[entry.printingId]) : T.cardOf(game,entry.cardId);
    const variant = c?.variants?.find(v=>v.key===entry.variant);
    // standard: the catalog's card for the name. A pocket borrows its picture for a copy saved by name only (binders.js pocketPicture).
    return {entry,card:c,game,owned:true,standard:game === "mtg" ? meta(entry.name) : null,image:game === "mtg" ? cardImage(c) : variant?.image || c?.image || "",version:variant?.label || entry.variantLabel || [entry.set || c?.set?.id,entry.finish,entry.edition].filter(Boolean).join(" · ")};
  });
}
const binderById = id => (S.state.settings.binders || []).find(b=>b.id===id);
function showBinder(data,direction="next",keepScroll=false) {
  if(data.sharedItem){const item=data.sharedItem,rows=sharedBinderRows(item);data.page=Math.max(0,Math.min(Math.max(0,Math.ceil(rows.length/9)-1),data.page));openSheet(binderPage(rows,item.title,data.page,direction,{color:item.appearance?.color},{readOnly:true,cardAttrs:r=>`data-act="sharedCard" data-index="${r.index}"`})+sharedBinderValue(item),data,keepScroll?$("#sheetBody").scrollTop:0);return;}
  const b=binderById(data.binder), allRows=b?binderRows(b.game):binderRows(data.game,data.location),rows=b?allRows.filter(r=>binderMatches(r,b)):allRows;
  data.page=Math.max(0,Math.min(Math.max(0,Math.ceil(rows.length/9)-1),data.page));
  openSheet(binderPage(rows,b?.title || data.location || "Unsorted cards",data.page,direction,b,{collectionRows:allRows}),data,keepScroll?$("#sheetBody").scrollTop:0);
}
A.openBinder = t => {
  const game=t.dataset.game, b=binderById(t.dataset.binder);
  if (!["mtg","ptcg","ygo"].includes(game) || game !== T.game() || !b || b.game!==game) return;
  showBinder({type:"binder",game,location:t.dataset.location || "",binder:b?.id || "",page:0});
};
A.binderPage = t => {
  const data=S.ui.sheetCtx; if(data?.type!=="binder")return;
  const page=Number(t.dataset.page)||0, old=$("#sheetBody .stash-pocket-page");
  // Finish a turn still in flight before starting the next one.
  $("#sheetBody").querySelectorAll(".stash-leaf").forEach(x=>x.remove());
  const leaf=old?.cloneNode(true);
  showBinder({...data,page},page<data.page?"previous":"next",true);
  if(S.ui.sheetCtx?.page!==data.page) animateTurn($("#sheetBody"),leaf,page<data.page?-1:1,t.how||{});
};
function binderEditor(b=null) {
  const game=b?.game || T.game(), value=b?.value || "", returnPage=S.ui.sheetCtx?.type === "binder"?S.ui.sheetCtx.page:0;
  openSheet(`<div class="sheet-head"><h2>${b?"Binder settings":"New binder"}</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><label class="field">Binder name<input id="binderTitle" maxlength="60" value="${esc(b?.title || "")}" placeholder="Fire Pokémon, rare finds, land library…"></label><label class="field">Cards to include<select id="binderRule" data-change="binderRule">${options([["all","All my cards"],["set","A specific set"],["rare","Rare cards and above"],["rarity","An exact rarity"],["type","Card type"],["color","Color / energy / attribute"],["location","Cards placed in this binder"]],b?.rule || "location")}</select></label><label class="field" id="binderValueLabel"><span id="binderValueCaption">Filter value</span><input id="binderValue" maxlength="100" value="${esc(value)}" placeholder="e.g. base1, Rare, Fire, Land, W, LIGHT"></label><p id="binderFilterHint" class="foot">Set: use its code (Pokémon base1, Magic FDN, Yu-Gi-Oh! LOB). Type examples: Land, Creature, Trainer, Spell. Color examples: Fire, Water, W, U, B, R, G, DARK.</p><details class="binder-appearance"><summary>Cover appearance</summary><label class="field">Cover color<input id="binderColor" type="color" value="${esc(b?.color || BINDER_COLORS[(S.state.settings.binders || []).length % BINDER_COLORS.length])}"></label><label class="field">Background image URL (optional)<input id="binderBackground" type="url" value="${esc(b?.background?.startsWith("https:")?b.background:"")}" placeholder="https://…"></label><input id="binderBgData" type="hidden" value="${esc(b?.background?.startsWith("data:")?b.background:"")}"><label class="btn ghost file">Upload cover image<input type="file" accept="image/jpeg,image/png,image/webp" data-change="binderImage" hidden></label><span id="binderImageStatus" class="muted small">${b?.background?.startsWith("data:")?"Uploaded cover saved":""}</span><button class="link small" data-act="clearBinderImage">Clear image</button><p class="foot">Use an HTTPS image link or upload a photo. Star an owned card inside the binder to place it in the cover’s clear pocket.</p></details><button class="btn block" data-act="saveBinder" data-binder="${esc(b?.id || "")}" data-game="${esc(game)}">Save binder</button>${b?`<button class="link danger" data-act="removeBinder" data-binder="${esc(b.id)}">Delete binder</button><p class="foot">Your cards stay in the collection.</p>`:""}`,{type:"binder-editor",id:b?.id || "",returnPage});
  C.binderRule($("#binderRule"));
}
A.newBinder = ()=>binderEditor();
A.editBinder = t => {const b=binderById(t.dataset.binder);if(b)binderEditor(b);};
C.binderRule = t => {
 $("#binderValueLabel").hidden=["all","rare"].includes(t.value);
 const hints={location:["Location name (optional)","Leave blank to use the binder name. Assign cards here using Where it lives."],set:["Set code","Use the exact set code: Pokémon base1, Magic FDN, or Yu-Gi-Oh! LOB."],type:["Card type","Examples: Land, Creature, Trainer or Spell."],color:["Color / energy / attribute","Examples: Fire, Water, W, U, B, R, G or DARK."],rarity:["Rarity","Use the exact rarity name shown on your cards."]};
 if($("#binderValueCaption"))$("#binderValueCaption").textContent=(hints[t.value]||["Filter value"])[0];
 if($("#binderFilterHint")){ $("#binderFilterHint").hidden=!hints[t.value];$("#binderFilterHint").textContent=hints[t.value]?.[1]||""; }
};
C.binderImage = async t => {
  const file=t.files?.[0];if(!file)return;if(file.size>10*1024*1024)throw Error("Choose an image under 10 MB.");
  const bitmap=await createImageBitmap(file);try{const canvas=document.createElement("canvas"),ratio=Math.min(1,800/Math.max(bitmap.width,bitmap.height));canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);const image=canvas.toDataURL("image/jpeg",.7);if(image.length>350000)throw Error("That cover is too large. Try a simpler or smaller image.");if(!$("#binderBgData"))return;$("#binderBgData").value=image;$("#binderBackground").value="";$("#binderImageStatus").textContent="Cover image ready · saved when you save the binder";}finally{bitmap.close();}
};
A.clearBinderImage = ()=>{if($("#binderBgData"))$("#binderBgData").value="";if($("#binderBackground"))$("#binderBackground").value="";if($("#binderImageStatus"))$("#binderImageStatus").textContent="";};
A.saveBinder = async t => {
  const commit=scopedCommit();
  const title=$("#binderTitle").value.trim(),rule=$("#binderRule").value,game=t.dataset.game,value=rule==='set'?(game==='ygo'?$("#binderValue").value.trim().toUpperCase():$("#binderValue").value.trim().toLowerCase()):$("#binderValue").value.trim() || (rule === "location"?title:""),color=$("#binderColor").value,background=$("#binderBgData")?.value || $("#binderBackground").value.trim();
  if(!title)throw Error("Give your binder a name.");
  if(!["all","rare"].includes(rule)&&!value)throw Error("Enter the set, rarity, type, color or location to match.");
  if(!/^#[0-9a-f]{6}$/i.test(color))throw Error("Choose a valid cover color.");
  if(background && !background.startsWith("data:")){let url;try{url=new URL(background);}catch{throw Error("Use a valid HTTPS image URL.");}if(url.protocol!=="https:")throw Error("Background images must use HTTPS.");}
  if(background.startsWith("data:") && (!/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(background) || background.length>350000)) throw Error("Choose a smaller JPEG, PNG or WebP cover image.");
  const old=binderById(t.dataset.binder), b={id:old?.id || uid(),game,title,rule,value,color,background,featured:old?.featured || "",favorites:binderFavorites(old)};
  const returnPage=S.ui.sheetCtx?.returnPage || 0;
  await commit(st=>{st.settings.binders ||= [];if(b.rule === "location")rememberLocation(st,game,b.value);const at=st.settings.binders.findIndex(x=>x.id===b.id);if(at<0)st.settings.binders.push(b);else st.settings.binders[at]=b;},{rerender:false});
  closeSheet(); if(game==="mtg")S.ui.collTab="binders";else T.ui(game).coll.tab="binders";go("#collection/binders");render();if(old)setTimeout(()=>{if(T.game()===game)showBinder({type:"binder",game,binder:b.id,page:returnPage});},0);toast("Binder saved. Owned quantities are unchanged.");
};
A.removeBinder = async t => {
  const commit=scopedCommit();
 const b=binderById(t.dataset.binder);if(!b || b.game!==T.game())return;
 await commit(st=>{st.settings.binders=(st.settings.binders || []).filter(x=>x.id!==b.id);},{rerender:false,enrich:false,undo:`Deleted binder “${b.title}”. Your cards stay in the collection.`});
 closeSheet();render();
};
A.featureBinderCard = async t => {
  const commit=scopedCommit(),screen=navigationStamp();
  const data=S.ui.sheetCtx,b=binderById(data?.binder);if(data?.type!=="binder"||!b||b.game!==T.game())return;
  const current=()=>navigationCurrent(screen)&&S.ui.sheetCtx===data;
  const allRows=binderRows(b.game),rows=allRows.filter(r=>binderMatches(r,b)),id=t.dataset.entry;if(!rows.some(r=>r.entry.id===id))return;
  const remove=binderCoverState(b,rows,allRows).favorites.includes(id);
  let plan;
  const saved=await commit(st=>{const target=st.settings.binders.find(x=>x.id===b.id);target.favorites=plan.next;target.featured=target.favorites[0]||"";return true;},{rerender:false,enrich:false,observeValue:false,guard:st=>{
    if(!current())return false;
    const target=st.settings.binders?.find(x=>x.id===b.id&&x.game===b.game);if(!target)return false;
    const all=binderRows(target.game),matched=all.filter(r=>binderMatches(r,target));if(!matched.some(r=>r.entry.id===id))return false;
    const {favorites,unavailable,references}=binderCoverState(target,matched,all),on=favorites.includes(id);
    if(remove!==on)return false; // An earlier queued click already fulfilled this intent.
    if(!remove&&references.length>=MAX_FAVORITES){toast(unavailable.length?`All ${MAX_FAVORITES} saved cover slots are used, including ${unavailable.length} unavailable. Unstar a card or remove unavailable cover selections first.`:`A cover shows up to ${MAX_FAVORITES} cards. Unstar one first.`);return false;}
    plan={next:remove?references.filter(x=>x!==id):[...references,id],count:favorites.length+(remove?-1:1)};return true;
  }});
  if(!saved||!current())return;
  render();showBinder({...data},"next",true);
  toast(remove?"Removed from the cover.":starMessage(rows.find(r=>r.entry.id===id),plan.count));
};
A.clearUnavailableBinderFavorites = async t => {
  const commit=scopedCommit(),screen=navigationStamp(),data=S.ui.sheetCtx,b=binderById(data?.binder);
  if(data?.type!=="binder"||!b||b.game!==T.game()||t.dataset.binder!==b.id)return;
  const current=()=>navigationCurrent(screen)&&S.ui.sheetCtx===data;
  const allRows=binderRows(b.game),rows=allRows.filter(r=>binderMatches(r,b)),{unavailable}=binderCoverState(b,rows,allRows);
  if(!unavailable.length)return;
  let remove;
  const saved=await commit(st=>{const target=st.settings.binders.find(x=>x.id===b.id);target.favorites=binderFavorites(target).filter(id=>!remove.includes(id));target.featured=target.favorites[0]||"";return true;},{rerender:false,enrich:false,observeValue:false,undo:"Removed unavailable cover selections. Your collection is unchanged.",guard:st=>{
    if(!current())return false;
    const target=st.settings.binders?.find(x=>x.id===b.id&&x.game===b.game);if(!target)return false;
    const all=binderRows(target.game),stillUnavailable=binderCoverState(target,all.filter(r=>binderMatches(r,target)),all).unavailable;
    remove=unavailable.filter(id=>stillUnavailable.includes(id));return remove.length>0;
  }});
  if(!saved||!current())return;
  render();showBinder({...data},"next",true);
};
A.collTab = (t) => go("#collection/" + t.dataset.id);
A.decksTab = (t) => go("#decks/" + t.dataset.id);
A.deckTab = (t) => {
  closeSheet();
  go("#deck/" + currentDeck().id + "/" + t.dataset.id);
};
function matchupContextDeck(ctx=S.ui.sheetCtx){
 const deck=currentDeck();return ctx?.type==='matchup'&&T.game()==='mtg'&&deck?.id===ctx.deckId&&mutationCurrent(ctx.scope)&&matchupFingerprint(deck)===ctx.fingerprint?deck:null;
}
function renderMatchups(){render();if(S.ui.sheetCtx?.type==='matchup')refreshSheet();}
function openMatchup(tab='setup',side='player'){
 const deck=currentDeck();if(T.game()!=='mtg'||!deck)return;
 const ctx={type:'matchup',deckId:deck.id,fingerprint:matchupFingerprint(deck),scope:mutationScope(),tab:['setup','decks','analysis'].includes(tab)?tab:'setup',side:side==='opponent'?'opponent':'player',view:'compact',scenario:0};
 openSheet(renderMagicMatchupSheet(deck,{...ctx,renderCards:cards=>V.deckList(cards,{readOnly:true,unfiltered:true,cardAction:'amCard'})}),ctx);
}
const aiMatchups=createMagicMatchups({getDeck:()=>T.game()==='mtg'?currentDeck():null,state:matchupState,lookup:meta,loadMeta:async key=>{const data=await loadMetaData(key),cached=metaState(key);return {...data,stale:!!cached.error||Date.now()-cached.at>12*3600000,fetchedAt:cached.at?new Date(cached.at).toISOString():''};},metaKey:mtgMetaKey,resolveNames,capture:()=>({scope:mutationScope(),visit:navigationStamp()}),current:ticket=>mutationCurrent(ticket.scope)&&navigationCurrent(ticket.visit)&&T.game()==='mtg',render:renderMatchups,
 profile:d=>{const edh=!!d.commander||/commander|edh/i.test(d.format||''),cards=[...(d.cards||[])];if(d.commander&&!cards.some(r=>r.name===d.commander))cards.push({name:d.commander,qty:1});const rows=cards.map(r=>({qty:r.qty,c:meta(r.name)})).filter(r=>r.c);return profileOf('mtg',mtgConstructedPower({cards},S.catalog,key,edh?100:60),rows);}});
A.amOpen=t=>openMatchup(t.dataset.tab,t.dataset.side);
// Power page: tap a deck in "Against the field" for its read. The read uses the same adjusted odds the page shows.
A.amPick=async t=>{const deck=currentDeck();if(!deck)return;const st=matchupState(deck),name=t.dataset.name||'';aiMatchups.cancel();Object.assign(st,{question:name,colors:[],selectionMode:'top',result:null,opponent:null,error:''});
 const mu=(S.ui.mu||{})[deck.id],f=(mu?.field||[]).find(x=>x.name===name);st.shift=f?{name,by:(V.mtgBias(mtgPower(deck),mu.field)-(f.bias||0))/2}:null;
 openMatchup('analysis');await aiMatchups.select();if(matchupState(currentDeck())!==st||!st.opponent)return;await aiMatchups.analyze();};
A.coachRedeal=t=>{redealCoachHand(t.dataset.ai);render();};
A.coachSwap=async t=>{const commit=scopedCommit(),editDeck=scopedEditDeck(commit),d=currentDeck(),cut=t.dataset.cut,add=t.dataset.add;if(!d||!d.cards.some(r=>r.name===cut))throw Error('Your deck changed. Open Power again.');
 await resolveNames([add]);const cards=applySwapsToCards(d.cards,[{cut,add}]);await editDeck(d=>withSnapshot({...withSnapshot(d,'Before coach swap'),cards},'Coach swap'),{msg:`${add} in, ${cut} out. Previous list saved in Versions.`});render();};
globalThis.addEventListener?.('cardstashy-want-matchups',()=>{if(S.ui.view==='deck'&&T.game()==='mtg'&&currentDeck())void A.muRun();});
const amPresent=(key,allowed)=>t=>{const ctx=S.ui.sheetCtx;if(!matchupContextDeck(ctx))return;const value=t.dataset.id||t.dataset.mode||t.dataset.tab;if(!allowed.includes(value))return;ctx[key]=key==='scenario'?Number(value):value;refreshSheet();};
A.amTab=amPresent('tab',['setup','decks','analysis']);
A.amDeck=amPresent('side',['player','opponent']);
A.amView=amPresent('view',['gallery','compact','symbols']);
A.amScenario=amPresent('scenario',['0','1','2']);
A.amSelect=async()=>{const ctx=S.ui.sheetCtx;if(!matchupContextDeck(ctx))return;await aiMatchups.select();if(S.ui.sheetCtx===ctx&&matchupContextDeck(ctx)&&matchupState(currentDeck()).opponent){ctx.tab='decks';ctx.side='opponent';refreshSheet();}};
A.amAnalyze=()=>{const ctx=S.ui.sheetCtx;if(!matchupContextDeck(ctx))return;ctx.tab='analysis';refreshSheet();return aiMatchups.analyze();};
A.amCancel=()=>{aiMatchups.cancel();renderMatchups();};
A.amCard=t=>{const ctx=S.ui.sheetCtx,deck=matchupContextDeck(ctx);if(!deck)return;const state=matchupState(deck),opponent=state.opponent;const names=[...([deck,opponent].filter(Boolean).flatMap(d=>[...(d.cards||d.main||[]),...(d.side||[]),...(d.commanders||[]),...(d.commander?[d.commander]:[])])),...(state.request?.candidates||[])].map(r=>typeof r==='string'?r:r.name);if(!names.includes(t.dataset.name))return;return A.card({dataset:{name:t.dataset.name,readOnly:'1'}});};
const amChange=fn=>{const deck=matchupContextDeck();if(!deck)return;aiMatchups.cancel();const state=matchupState(deck);fn(state);state.result=null;state.request=null;renderMatchups();};
A.amColor=t=>amChange(state=>{const color=t.dataset.id;if(!'WUBRG'.includes(color)||color.length!==1)return;state.colors=state.colors.includes(color)?state.colors.filter(c=>c!==color):[...state.colors,color];state.opponent=null;});
A.amSelection=t=>amChange(state=>{state.selectionMode=t.dataset.id==='random'?'random':'top';state.opponent=null;});
A.amMode=t=>amChange(state=>{state.mode=t.dataset.id==='bo3'?'bo3':'bo1';});
I.amQuestion=t=>{const deck=matchupContextDeck();if(!deck)return;aiMatchups.cancel();const state=matchupState(deck);state.question=t.value.slice(0,500);state.result=null;state.request=null;if(state.opponent?.provenance?.kind==='meta')state.opponent=null;const position=t.selectionStart;renderMatchups();const input=document.querySelector('#sheetBody [data-input=amQuestion]');input?.focus();input?.setSelectionRange(position,position);};
let matchupImport=null;
A.amPaste=async()=>{
 const origin=S.ui.sheetCtx,deck=matchupContextDeck(origin);if(!deck)return;
 aiMatchups.cancel();const scope=mutationScope(),visit=navigationStamp(),fingerprint=matchupFingerprint(deck);let text='';
 try{text=await navigator.clipboard.readText();}catch{}
 if(S.ui.sheetCtx!==origin||!$('#sheet')?.open||!mutationCurrent(scope)||!navigationCurrent(visit)||matchupFingerprint(currentDeck())!==fingerprint)return;
 matchupImport={scope,visit,fingerprint,deckId:deck.id,format:deck.format,opponent:null};
 openSheet(`<div class="sheet-head"><h2>Preview an opponent</h2><p>Paste a Magic deck list. This will not save a deck or change your collection.</p></div><label>Opponent name<input id="amImportName" data-input="amImportEdit" maxlength="180" value="Pasted opponent"></label><label>Deck list<textarea id="amImportText" data-input="amImportEdit" rows="8" maxlength="40000" placeholder="4 Lightning Bolt&#10;20 Mountain">${esc(text.slice(0,40000))}</textarea></label><p class="muted">Format: ${esc(deck.format)}. The same format as your deck is required.</p><div id="amImportStatus" role="status"></div><div id="amImportPreview"></div><div class="actions wrap"><button class="btn" data-act="amImportPreview">Preview & match</button><button class="btn" id="amImportUse" data-act="amImportUse" disabled>Use opponent</button></div>`,{type:'matchup-import'});
};
const matchupImportCurrent=token=>matchupImport===token&&mutationCurrent(token.scope)&&navigationCurrent(token.visit)&&matchupFingerprint(currentDeck())===token.fingerprint&&S.ui.sheetCtx?.type==='matchup-import'&&$('#sheet')?.open;
I.amImportEdit=()=>{if(!matchupImport)return;matchupImport.revision=(matchupImport.revision||0)+1;matchupImport.opponent=null;$('#amImportUse').disabled=true;$('#amImportPreview').innerHTML='';$('#amImportStatus').textContent='List changed. Preview again before using this opponent.';};
A.amImportPreview=async()=>{
 const token=matchupImport;if(!token||!matchupImportCurrent(token)||token.busy)return;
 token.busy=true;token.opponent=null;$('#amImportUse').disabled=true;
 try{
  const inputText=$('#amImportText').value,inputName=$('#amImportName').value,inputRevision=token.revision||0;
  const parsed=parseDeckImport(inputText);if(!parsed.cards?.length)throw Error('Paste at least one recognizable card entry.');
  if(parsed.cards.length+(parsed.side?.length||0)>150)throw Error('Use no more than 150 distinct card entries.');
  if(parsed.multipleCommanders)throw Error('Paired commander text is not supported by this importer yet. Use a source list with explicit commander metadata.');
  const formatNotice=matchupImportNotice(parsed,token.format),noticeHtml=formatNotice?`<p class="note warn">${esc(formatNotice)}</p>`:'';
  $('#amImportPreview').innerHTML=noticeHtml;
  const names=[...parsed.cards,...(parsed.side||[])].map(row=>row.name);if(parsed.commander)names.push(parsed.commander);
  $('#amImportStatus').textContent='Matching card names…';await resolveNames(names);if(!matchupImportCurrent(token)||(token.revision||0)!==inputRevision||$('#amImportText').value!==inputText||$('#amImportName').value!==inputName)return;
  const missing=names.filter(name=>!meta(name)?.type_line);if(missing.length){const distinct=[...new Set(missing)];throw Error(`Could not verify complete card data for ${distinct.length} name${distinct.length === 1 ? "" : "s"}: ${distinct.slice(0,12).join('; ')}${distinct.length>12?'; and '+(distinct.length-12)+' more':''}. Check the names or try Preview & match again. No opponent was selected.`);}
  const opponent={...parsed,name:inputName.trim()||'Pasted opponent',format:token.format,provenance:{kind:'import',source:'Your pasted list'}};
  buildMatchupRequest({deck:currentDeck(),opponent,lookup:meta,mode:matchupState(currentDeck()).mode});
  token.opponent=opponent;
  $('#amImportPreview').innerHTML=noticeHtml+`<p>${((n) => `${n} main-deck card${n === 1 ? "" : "s"}`)(sumQty(parsed.cards))} · ${((n) => `${n} sideboard card${n === 1 ? "" : "s"}`)(sumQty(parsed.side||[]))}</p><div class="list compact">${parsed.cards.map(row=>`<div class="mini-row">${row.qty} × ${esc(row.name)}</div>`).join('')}</div>`;
  $('#amImportStatus').textContent='Names matched. Review the list and any format warnings before using it. Matching names does not verify format legality.';$('#amImportUse').disabled=false;
 }catch(error){if(matchupImportCurrent(token))$('#amImportStatus').textContent=error.message;}finally{token.busy=false;}
};
A.amImportUse=()=>{const token=matchupImport;if(!token?.opponent||!matchupImportCurrent(token))return;const state=matchupState(currentDeck());state.opponent=token.opponent;state.sampleCount=0;state.result=null;state.request=buildMatchupRequest({deck:currentDeck(),opponent:token.opponent,lookup:meta,mode:state.mode,question:state.question});matchupImport=null;const previous=sheetTrail.items.at(-1);if(previous?.ctx?.type==='matchup'){const saved=sheetTrail.pop();saved.ctx.tab='decks';saved.ctx.side='opponent';saved.scrollTop=0;restoreSheet(saved);}else openMatchup('decks','opponent');render();};

/* ---------- Legacy match logging (not the AI renderer) ---------- */
const muState = (d) => ((S.ui.mu ||= {})[d.id] ||= { first: true });
A.muRun = async () => {

  const d = currentDeck(), mk = d && mtgMetaKey(d);
  if (!d || !mk) return;
  const st = muState(d);
  if (st.busy) return;
  const msg = (m) => { st.msg = m; const el = $(".build-overlay [role=status]"); if (el) el.textContent = m; };
  Object.assign(st, { busy: true, error: "", msg: "Loading tournament results…" });
  render();
  try {
    const data = await loadMetaData(mk);
    const archs = (data?.archetypes || []).filter((a) => a.share > 0).slice(0, 8),
      lists = archs.map((a) => ({ a, list: data.decks.find((x) => x.key === a.best) || data.decks.find((x) => (x.archetype || x.name) === a.name) })).filter((x) => x.list?.main?.length);
    if (!lists.length) throw Error("No tournament decks to compare with right now.");
    await resolveNames([...new Set(lists.flatMap((x) => x.list.main.map((r) => r.name)))], (m) => msg("Loading the field's cards · " + m));
    const field = [];
    for (const [i, { a, list }] of lists.entries()) {
      msg(`Simulating against ${a.name} · ${i + 1} of ${lists.length}`);
      await new Promise((r) => setTimeout(r, 16));
      // Commander lists: 100 cards with their commanders, paced by bracket and speed cards.
      const edh = mk === "mtg:EDH", cards = edh ? [...list.main, ...(list.commanders || []).map((r) => (typeof r === "string" ? { name: r, qty: 1 } : r))] : list.main,
        rows = cards.map((r) => ({ qty: r.qty, c: meta(r.name) })).filter((r) => r.c),
        base = profileOf("mtg", mtgConstructedPower({ cards }, S.catalog, key, edh ? 100 : 60), rows),
        prof = edh ? podProfile(base, podSpeed({ cards }, S.catalog)) : base;
      const cover = meta(a.cover || "");
      if (prof) field.push({ key: list.key, format: mk.slice(4), name: a.name, share: a.share, art: cover?.image_uris?.art_crop || cover?.card_faces?.[0]?.image_uris?.art_crop || (a.cover ? `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(a.cover)}&format=image&version=art_crop` : ""), profile: prof });
    }
    if (mk === "mtg:EDH") { calibratePods(field); for (const f of field) f.bias = 0; }
    else calibrateField(field, (a, b, o) => simulateMatchup("mtg", a, b, o));
    st.field = field;
    st.fieldKey = V.mtgFieldKey(d);
    fieldStore.set(st.fieldKey, field);
    haptic("success");
  } catch (e) {
    st.error = e.message || "Couldn't load the field.";
  } finally {
    st.busy = false;
    render();
    setTimeout(() => countUp($("#content")), 60);
  }
};
// Their list, in the same deck window as Meta decks (the field may be cached from an earlier visit).
A.muSee = async (t) => {

  const mk = "mtg:" + t.dataset.format;
  if (!metaState(mk).data) await loadMetaData(mk).catch(() => null);
  if (!metaState(mk).data?.decks?.some((x) => x.key === t.dataset.key)) return toast("That tournament list is no longer in the current results. Simulate again to refresh the field.");
  A.mtgProven(t);
};
A.muFirst = (t) => { const d = currentDeck(); muState(d).first = t.dataset.v !== "second"; render(); };
// Log a game: one tap, kept on the deck (and synced with your account).
async function logGame(t, save) {
  const opp = t.dataset.opp || $("#" + t.dataset.act.replace(/Log$/, "") + "OtherName")?.value.trim();
  if (!opp) { toast("Type their deck first."); return null; }
  return { at: new Date().toISOString(), opp, res: t.dataset.res, first: save.first !== false, sig: V.mtgListSig(currentDeck()) };
}
A.muLog = async (t) => {
  const commit=scopedCommit();
  const d = currentDeck(), st = muState(d), g = await logGame(t, st);
  if (!g) return;
  st.openName = t.dataset.opp || null;
  if (g.res === "W") { haptic("success"); celebrate(t); }
  await commit((s) => { const x = s.decks.find((y) => y.id === d.id); (x.results ||= []).push(g); }, { msg: `${g.res === "W" ? "Win" : g.res === "L" ? "Loss" : "Draw"} vs ${g.opp} logged.` });
};
A.muUndo = async (t) => {
  const commit=scopedCommit();
  const d = currentDeck();
  await commit((s) => { const x = s.decks.find((y) => y.id === d.id); x.results = (x.results || []).filter((g) => g.at !== t.dataset.at); }, { msg: "Game removed." });
};
let settingsBaseState=null;
initConsoleSettings(document);
const settingsPopup=createSettingsDialog({beforeOpen:()=>{settingsBaseState=S.state;},dialog:$("#settingsDialog"),markup:()=>`<header class="settings-dialog-head"><div class="settings-brand-lockup">${brandMark("settings-brand-mark")}<div><p class="eyebrow">CARDSTASHY <span class="settings-scope">· ALL GAMES</span></p><h2 id="settingsDialogTitle">Settings</h2></div></div><button class="icon" data-act="closeSettings" aria-label="Close settings">${ICON.close||'✕'}</button></header>${V.settings({popup:true})}`,afterPaint:()=>{primeConsoleSettings($("#settingsDialog"));if(normalizeSettingsTab(S.ui.settingsTab)==='recovery'){storageDetail();void renderRecoverySnapshots();}},afterClose:scroll=>{profilePicker.close();if(settingsBaseState!==S.state||S.ui.view==='community')render();window.scrollTo({top:scroll,behavior:'instant'});setTimeout(safeIntro,50);}});
// The avatar is the account hub: profile, friends and sign-in open first.
A.menu = () => {S.ui.settingsTab='account';settingsPopup.open();if(!accountLocked&&cloudInfo().user)void community.refresh();};
A.addFriend=()=>community.add();
A.friendRequests=()=>community.requests();
A.blockedAccounts=()=>community.blocks();
A.myCommunity=()=>community.mine();
A.friendsOpen=()=>community.friends();
A.closeSettings = () => settingsPopup.close();

/* =========================================================
   Card sheet, compare, printings
   ========================================================= */

A.card = async (t) => {

  const screen=navigationStamp();
  S.ui.sheetBack = S.ui.sheetCtx?.type === "idea" && $("#sheet").open ? { type: "idea", i: S.ui.sheetCtx.i } : null;
  const name = t.dataset.name,
    ctx = { type: "card", name, entryId:t.dataset.entry||"", deckId: t.dataset.readOnly ? null : t.dataset.deck || (S.ui.view === "deck" ? currentDeck()?.id : null), random: !!t.dataset.random };
  // Play lens: from Play screens and Play set pages the sheet shows Play copies and Play decks, no prices.
  if (S.ui.view === "play" || S.ui.lens === "play") { ctx.play = V.playLensNow(); if (ctx.play) { ctx.entryId = ""; ctx.deckId = null; } }
  // A Play Trunk tile opens the copy it shows: its own printing, and foil for a holo copy.
  if (ctx.play && t.dataset.playCard) {
    const own = t.dataset.oracle ? econFacts.card(t.dataset.oracle)?.card : null;
    if (own?.id && (own.image_uris || own.card_faces?.[0]?.image_uris)) t.printing = own;
    if (t.dataset.playFinish === "foil") { ctx.priceFinish = "foil"; ctx.setVariant = "foil"; }
  }
  if(ctx.entryId){
    let owned=magicOwnedDetail(S.state,ctx.entryId,name);
    if(!owned.identity)return toast(owned.reason);
    // anyPrinting: this copy's tile wears the catalog's picture for its name, so the notice must not say no artwork is borrowed.
    Object.assign(ctx,magicOwnedContext(owned),{anyPrinting:magicOwnedPicture(owned.entry,null,meta(owned.entry?.name)).anyPrinting});
    if(owned.status!=='ready'){
      openSheet(magicOwnedNotice(ctx),ctx);
      if(owned.status!=='loading')return;
      try{
        const full=await api('/cards/'+encodeURIComponent(owned.identity.printingId));
        if(!navigationCurrent(screen)||S.ui.sheetCtx!==ctx||T.game()!=='mtg'||!$("#sheet").open)return;
        if(!magicOwnedCurrent(S.state,owned.identity)){ctx.ownedNotice='This saved copy changed. Reopen it from your collection.';refreshSheet();return;}
        owned=magicOwnedDetail(S.state,ctx.entryId,name,full);
        if(owned.status!=='ready')throw Error(owned.reason);
        Object.assign(ctx,magicOwnedContext({...owned,card:slim({...full,full:true,checkedAt:new Date().toISOString()})}));
      }catch(e){
        if(navigationCurrent(screen)&&S.ui.sheetCtx===ctx&&T.game()==='mtg'&&$("#sheet").open){ctx.ownedNotice=e.message;refreshSheet();}
        return;
      }
    }
    openSheet(V.cardSheet(ctx.print,ctx),ctx);
    loadCardExtras(ctx);
    return;
  }
  const print = t.printing || (t.dataset.setI !== undefined ? S.ui.set.cards[Number(t.dataset.setI)] : null);
  if (print?.id && key(print.name) === key(name) && (t.printing ? typeof print.set === "string" : print.set === S.ui.set.code)) {
    ctx.print = print;
    ctx.setId = print.set;
    ctx.priceFinish = t.dataset.playFinish === "foil" ? "foil" : selectedFinish("mtg",print,t.dataset.setFinish);
  }
  if(t.dataset.setI !== undefined && !ctx.print)return toast("This set changed. Open the card again.");
  let c = ctx.print || meta(name);
  if (!c) {
    openSheet(`<div class="sheet-head"><h2>${esc(name)}</h2><button class="icon" data-act="closeSheet">✕</button></div><p class="muted">Loading card data…</p>`, ctx);
    try {
      c = await resolve(name, true);
      if(!navigationCurrent(screen) || S.ui.sheetCtx !== ctx || T.game() !== "mtg" || !$("#sheet").open)return;
    } catch (e) {
      if(!navigationCurrent(screen) || S.ui.sheetCtx !== ctx || T.game() !== "mtg" || !$("#sheet").open)return;
      $("#sheetBody").innerHTML = `<div class="sheet-head"><h2>${esc(name)}</h2><button class="icon" data-act="closeSheet">✕</button></div><div class="note warn">${esc(e.message)}</div>${e?.network ? `<button class="btn small" data-act="card" data-name="${esc(name)}">Try again</button>` : `<p class="muted small">Check the spelling. You can fix the name by removing this card and adding the correct one.</p>`}${ctx.deckId ? `<button class="link danger" data-act="deckRemove" data-name="${esc(name)}">Remove from deck</button>` : ""}`;
      return;
    }
  }
  ctx.name = c.name;
  openSheet(V.cardSheet(c, ctx), ctx);
  loadCardExtras(ctx);
};

// Full card (flavor text, artist) + every paper printing with prices, loaded in the background.
async function loadCardExtras(ctx) {
  if (ctx.detailsBusy) return;
  let c = ctx.print || meta(ctx.name);
  const owned=ctx.ownedDetail,requestedPrint=ctx.print?.id,screen=navigationStamp(), still = () => navigationCurrent(screen) && S.ui.sheetCtx === ctx && $("#sheet").open && T.game()==='mtg' && (!requestedPrint||ctx.print?.id===requestedPrint) && (!owned||ctx.ownedDetail===owned&&magicOwnedCurrent(S.state,owned));
  ctx.detailsBusy = true;
  const oldDetailsError = ctx.detailsError;
  ctx.detailsError = "";
  if (!ctx.prints || ctx.printsError === oldDetailsError) ctx.printsError = "";
  try {
    if (c?.id && !c.full) {
      const full = await api("/cards/" + encodeURIComponent(c.id));
      if (!still()) {
        ctx.detailsError = ctx.printsError = "Extra details paused. Retry to finish loading this card.";
        return;
      }
      if (full.id !== c.id) throw Error("The card database returned a different printing. Retry this card’s details.");
      if(owned){const exact=magicOwnedDetail(S.state,owned.entryId,ctx.name,full);if(exact.status!=='ready')throw Error(exact.reason);}
      if(ctx.print){
        // Exact-printing enrichment stays in this sheet. It cannot replace the
        // name-wide default used by decks and the rest of the collection.
        if(full.id !== c.id)return;
        c = slim({ ...full, full: true, checkedAt: new Date().toISOString() });
        if(ctx.print.id === c.id)ctx.print = c;
      }else{
        c = cacheCard({ ...full, full: true }, [ctx.name]);
        saveCatalogSoon();
      }
      if (still()) refreshSheet();
    }
    if (!c?.oracle_id) return;
    if (!still()) return;
    // Hydrating a selected printing must not replace an already paged version list.
    if (!Array.isArray(ctx.prints)) await loadMagicVersions(ctx);

  } catch (e) {
    ctx.detailsError = ctx.printsError = e.message;
  } finally {
    ctx.detailsBusy = false;
    if (still()) refreshSheet();
  }
}
// Versions load one honest page at a time; a retry retains already verified printings.
async function loadMagicVersions(ctx, next = false) {
  if (ctx?.type !== "card" || ctx.printsBusy || (next && !ctx.printsNext)) return;
  const card = ctx.print || meta(ctx.name), cursor = next ? ctx.printsNext : null;
  const screen=navigationStamp(), still = () => navigationCurrent(screen) && S.ui.sheetCtx === ctx && $("#sheet").open && T.game() === "mtg";
  if (!still()) return;
  const token = Symbol("magic-versions");
  ctx.printsRequest = token; ctx.printsBusy = true; ctx.printsError = "";
  refreshSheet();
  try {
    const page = await loadMagicPrintingPage(card, { cursor, request: api });
    if (!still() || ctx.printsRequest !== token) return;
    const pages = [...(next ? ctx.printsPages || [] : []), ...(cursor ? [cursor] : [])];
    const repeated = page.nextCursor && pages.includes(page.nextCursor);
    ctx.prints = mergeMagicCards(next ? ctx.prints || [] : [], page.cards, { printings: true });
    ctx.printsNext = repeated ? null : page.nextCursor;
    ctx.printsComplete = !repeated && page.complete;
    ctx.printsTotal = page.total;
    ctx.printsPages = pages;
    ctx.pricesAt = new Date().toISOString();
    if (repeated) ctx.printsError = "The card database repeated a printing page. Showing the verified printings loaded so far.";
    ensureTcgPrices(page.cards);
  } catch (e) {
    if (still() && ctx.printsRequest === token) ctx.printsError = e.message;
  } finally {
    if (ctx.printsRequest === token) {
      ctx.printsBusy = false;
      if (!still() && !ctx.prints) ctx.printsError = "Printing lookup paused. Retry to load this card’s printings.";
      if (still()) refreshSheet();
    }
  }
}
A.viewPrint = (t) => {
  const ctx = S.ui.sheetCtx;
  if (!ctx?.prints) return;
  const print = ctx.prints[Number(t.dataset.i)];
  if (!print) return;
  ctx.print = print;
  ctx.setId = print.set || "";
  ctx.priceFinish = selectedFinish("mtg",print,ctx.priceFinish);
  ctx.entryId = ""; delete ctx.entry;
  delete ctx.ownedDetail; delete ctx.condition; delete ctx.language;
  ctx.setVariant = ctx.priceFinish;
  ctx.face = 0;
  refreshSheet();
  $("#sheetBody").scrollTo({ top: 0, behavior: globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};
// Continue or retry loading this card's details and printings (the Retry button on a paused load).
A.magicVersionsMore = () => {
  const ctx = S.ui.sheetCtx;
  if (ctx?.type !== "card" || ctx.detailsBusy) return;
  const card = ctx.print || meta(ctx.name);
  if (ctx.printsNext) return loadMagicVersions(ctx, true);
  return !card?.full ? loadCardExtras(ctx) : loadMagicVersions(ctx);
};
A.magicPrintings = () => {
  const ctx = S.ui.sheetCtx, card = ctx?.print || meta(ctx?.name);
  if (ctx?.type !== "card" || T.game() !== "mtg" || !card?.oracle_id) return toast("This card's verified Magic identity is not loaded yet. Try again in a moment.");
  return printingPicker.open({ game: "mtg", card, parentContext: ctx,
    loadPage: ({cursor, signal}) => loadMagicPrintingPage(card, { cursor, signal, request: api }),
    onSelect: (selection, parent) => {
      if (S.ui.sheetCtx !== parent || T.game() !== "mtg" || selection.card.oracle_id !== card.oracle_id) return;
      parent.print = selection.card;
      parent.setId = selection.releaseId;
      parent.priceFinish = selection.finish;
      // Viewing another printing/finish is not editing the lot that opened it.
      // Do not let artwork long-press or quantity actions inherit that old lot.
      parent.entryId = ""; delete parent.entry;
      delete parent.ownedDetail; delete parent.condition; delete parent.language;
      parent.setVariant = selection.finish;
      parent.face = 0;
      refreshSheet();
    }
  });
};
A.flipFace = () => {
  const ctx = S.ui.sheetCtx;
  ctx.face = ctx.face ? 0 : 1;
  refreshSheet();
};
A.setCommander = async (t) => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const name = t?.dataset?.name || $("#cmdName")?.value.trim();
  if (!name) return toast("Tap a card or type a name.");
  const c = await resolve(name, true),
    fm = formatOf(currentDeck());
  await verifyLeader(c,fm,api);
  if (!canLead(c, fm)) return toast(`${c.name} can’t lead a ${fm.name} deck.`);
  await editDeck((d) => ({ ...d, commander: c.name, name: d.name === "Imported deck" ? c.name.split(",")[0] + " deck" : d.name, cards: d.cards.some((x) => key(x.name) === key(c.name)) ? d.cards : [{ name: c.name, qty: 1 }, ...d.cards] }), { msg: c.name + " is now your commander." });
};

// Search pre-filtered to cards legal in this deck's format.
A.formatSearch = () => {
  const f = formatOf(currentDeck());
  S.ui.db.filters = { color: "", type: "", format: f.legality || "", maxPrice: "" };
  dbInvalidate();
  go("#search");
};

/* ---------- deck generator (every format) ---------- */
const poolCache = new Set();
// Fetch the cards a generator can choose from: format-legal, in the deck's colors.
async function loadFormatPool(f, colors, seed, progress) {
  const ci = colors.filter((c) => c !== "C").join("").toLowerCase() || "c",
    fq = f.legality ? "f:" + f.legality : "game:paper",
    themes = seed ? themeQueries(seed) : [],
    theme = themes.join("|"),
    key = f.id + "|" + ci + "|" + theme;
  const basics = (colors.length ? colors : ["C"]).map(c=>({W:"Plains",U:"Island",B:"Swamp",R:"Mountain",G:"Forest",C:"Wastes"})[c]).filter(Boolean);
  for (const name of basics) {
    progress(`Checking ${name} printing quotes…`);
    const current = await resolve(name).catch(() => null);
    try {
      const { card } = await findCheapestPrinting(name, { api, format: f.legality, reference: current, basicOnly: true });
      if (card && (!current || cardPrice(current) === null || cardPrice(card) < cardPrice(current) || (f.legality && !["legal", "restricted"].includes(current.legalities?.[f.legality])))) cacheCard(card);
    } catch {}
  }
  if (poolCache.has(key)) return;
  const queries = [
    ...themes.map(query => ["cards for its plan", `${fq} id<=${ci} -t:land ${query}`]),
    ["the format’s staples", `${fq} id<=${ci} -t:land`],
    ["budget picks", `${fq} id<=${ci} -t:land usd<=0.5`],
    ["efficient interaction", `${fq} id<=${ci} -t:land cmc<=3 (o:destroy or o:exile or o:counter)`],
    ["card flow", `${fq} id<=${ci} -t:land cmc<=3 (o:draw or o:search)`],
    ...(ci.length > 1 ? [["lands", `${fq} id<=${ci} t:land -t:basic`]] : []),
  ];
  for (const [label, q] of queries) {
    progress(`Finding ${label}…`);
    try {
      // Ask the provider for a lower-priced printing of each legal card;
      // this bounded candidate query is not complete market coverage.
      const r = await api("/cards/search?" + new URLSearchParams({ q: q + " prefer:usd-low", unique: "cards", order: "edhrec" }));
      for (const c of r.data || []) cacheCard(c);
    } catch {}
  }
  for (const b of colors.map((c) => ({ W: "Plains", U: "Island", B: "Swamp", R: "Mountain", G: "Forest", C: "Wastes" })[c]).filter(Boolean)) await resolve(b).catch(() => {});
  saveCatalogSoon();
  poolCache.add(key);
}
const tierList = () => [...new Set([...BUDGET_TIERS, ...(S.ui.build.custom !== "" && Number.isFinite(Number(S.ui.build.custom)) ? [Math.max(0, Number(S.ui.build.custom))] : [])])].sort((a, b) => a - b);
const buildMsg = (m) => {
  S.ui.build.msg = m;
  const el = $("#sheetBody [role=status]");
  if (el) el.textContent = m;
};
async function runBuild() {
  const B = S.ui.build,
    f = formatOf(B.format),
    seed = meta(B.seed);
  if (!seed || B.busy) return;
  B.busy = true;
  B.error = false;
  B.openTier = null;
  refreshSheet();
  try {
    if(f.id==="paupercommander"){await verifyLeader(seed,f,api);if(!canLead(seed,f))throw Error(`${seed.name} is not a verified Pauper Commander leader.`);saveCatalogSoon();}
    const colors = seed.color_identity?.length ? seed.color_identity : ["C"];
    await loadFormatPool(f, colors, seed, buildMsg);
    buildMsg("Building versions…");
    B.avail = V.availability();
    let candidates=buildTiers({format:f.name,seeds:[seed],catalog:S.catalog,available:B.avail,price:c=>priceOf(c.name),...(B.forgeFor===seed.name?forgeOptions(B.forge):{})},tierList());
    const baseline=B.baseDeck?deckById(B.baseDeck):null;if(baseline && formatOf(baseline).name===f.name)candidates.push({...baseline,total:sumQty(baseline.cards),size:f.size,warnings:[]});
    const mk=mtgMetaKey({format:f.name}),data=mk?await loadMetaData(mk).catch(()=>metaState(mk).data):null;
    const matching=(data?.decks || []).filter(d=>[...(d.commanders||[]),...(d.main||[])].some(r=>key(r.name)===key(seed.name))).slice(0,4);
    for(const d of matching){
      const commanders=(d.commanders||[]).map(r=>typeof r==='string'?{name:r,qty:1}:r);
      if(f.commander && !commanders.some(r=>key(r.name)===key(seed.name)))continue;
      const cards=aggregateCards([...commanders,...(d.main||[])]);await resolveNames(cards.map(r=>r.name));
      candidates.push({proven:d.key,source:sourceCredit({kind:'Tournament list',url:d.url,description:d.event}),label:d.event || d.name,format:f.name,commander:commanders[0]?.name || '',cards,total:sumQty(cards),size:f.size,warnings:[]});
    }
    const cost=d=>purchaseCost(d.cards,{key:r=>key(r.name),owned:r=>B.avail(r.name),price:r=>priceOf(r.name)});
    const evaluate=d=>mtgPower({...d,id:'builder:mtg'}),targets=[...candidates.filter(d=>d.proven),...candidates.slice(-1)],protectedKeys=new Set([seed.name]);
    candidates=await refineCandidates(candidates,{evaluate,cost,status:buildMsg,rounds:2,maxNeighbors:12,
      accept:d=>!evaluate(d).readiness?.provisional,
      neighbors:d=>targets.flatMap(target=>towardDeck(d,target,{protectedKeys,zoneOf:r=>/\bLand\b/.test(meta(r.name)?.type_line || '')?'land':'spell'}))});
    let tiers=bestBudgetDecks(candidates,tierList(),{evaluate,cost});
    // Spend toward each budget: stronger cards for the same plan until the list is within $10 of
    // the budget, as long as Power holds. The best version found (no limit) is the reference.
    // The field's own cards are the first place to look for stronger options in these colors.
    if(data?.decks?.length){
      const freq=new Map();for(const d of data.decks)for(const r of [...(d.main||[]),...(d.side||[])])if(!/^(?:Snow-Covered )?(Plains|Island|Swamp|Mountain|Forest|Wastes)$/i.test(r.name))freq.set(r.name,(freq.get(r.name)||0)+1);
      const names=[...freq].sort((a,b)=>b[1]-a[1]).slice(0,120).map(([n])=>n).filter(n=>!meta(n));
      if(names.length){buildMsg(`Loading ${names.length} tournament cards to compare…`);await resolveNames(names).catch(()=>{});}
    }
    const pool=upgradePool(f.name,S.catalog,colors),isLandName=n=>/\bLand\b/.test(meta(n)?.type_line || ''),
      fit=fitFor([seed],f.size),quality=c=>cardQuality(playRate('mtg',c),priceOf(c.name),fit(c))+(f.commander && c.edhrec_rank?Math.max(0,4-Math.log10(c.edhrec_rank)):0),
      mrows=d=>d.cards.map(r=>({key:key(r.name),zone:isLandName(r.name)?'land':'spell',qty:r.qty,card:meta(r.name) || {name:r.name}})),
      mswap=(d,w,c,n)=>{const cards=structuredClone(d.cards),out=cards.find(r=>key(r.name)===w.key);if(!out || out.qty<n)throw Error('swap');out.qty-=n;const hit=cards.find(r=>key(r.name)===key(c.name));if(hit)hit.qty+=n;else cards.push({name:c.name,qty:n,why:'Upgrade for this budget'});return {...d,cards:cards.filter(r=>r.qty>0),proven:null,label:d.label};};
    const budgets=tierList();
    for(const [i,t] of tiers.entries()){
      if(!t || !budgets[i])continue;
      buildMsg(`Spending toward ${budgets[i]===Infinity?'the best version':'$'+budgets[i]}…`);
      const protect=r=>r.zone==='land' || r.key===key(seed.name) || (!!t.commander && r.key===key(t.commander)) || playRate('mtg',r.card)>=25;
      const up=await spendUp(t,budgets[i],{pool,quality,rows:mrows,swap:mswap,cost,evaluate,protect,maxCopies:c=>copyLimit(c,f.name),tolerance:0,status:buildMsg});
      if(up.swaps.length)tiers[i]={...t,...up.deck,cost:up.cost,assessment:up.power,power:up.power.score,upgrades:up.swaps};
    }
    tiers=variantsFrom(budgetNotes(tiers.map(t=>t&&asShown(t)),budgets),budgets,d=>difficultyOf(d.cards.map(r=>{const c=meta(r.name);return {qty:r.qty,text:!c || /\bLand\b/.test(c.type_line || '')?null:c.oracle_text || (c.card_faces || []).map(x=>x.oracle_text || '').join(' ')};})));
    B.results[f.name]=tiers.filter(Boolean).map((winner,i)=>{const d=winner;return {...d,owned:d.cards.reduce((n,r)=>n+Math.min(r.qty,B.avail(r.name)),0)};});
    B.msg = `${((n) => `${n} budget version${n === 1 ? "" : "s"}`)(B.results[f.name].length)} · compared ${((n) => `${n} deck${n === 1 ? "" : "s"}`)(candidates.length)} using Power, legality and purchase cost. Prices are known eligible quotes from checked printings, not a complete market search.`;
  } catch (e) {
    B.msg = e.message;
    B.error = true;
  } finally {
    B.busy = false;
    refreshSheet();
  }
  // After the versions are on screen, check bounded eligible printing quotes
  // for their priciest cards, including basics, then refresh the estimate.
  const names = [...new Set((B.results[f.name] || []).flatMap((t) => t.cards.map((r) => r.name)))].sort((a, b) => (priceOf(b) ?? 0) - (priceOf(a) ?? 0));
  if (names.length) refreshCheapest(names, { api, key, limit: 40, format: f.legality, reference: meta }).then((n) => n && S.ui.sheetCtx?.type === "build" && refreshSheet()).catch(() => {});
}
// Tutorials run in a separate modal with disposable example data. Existing
// card forms and the camera screen stay mounted underneath it.
const tourArt = () => ({game:T.game(),scenes:tourScenes(T.game()),cssUrl:new URL('./style.css',import.meta.url).href});
let introPending=false;
const safeIntro=()=>{if(!introPending||S.ui.view!=='home'||document.querySelector('dialog[open]'))return;introPending=false;openTour(tourArt());};
A.replayTour = (t) => openTour({...tourArt(),lesson:t?.dataset?.lesson||'',choose:!t?.dataset?.lesson,onTry:key=>{
 if(S.ui.view==='scan'||$('#sheet')?.open){toast('Your current task is still open. Close it when you’re ready to try the example.');return;}
 settingsPopup.close();
 if(key==='tabletop')A.tabletop();else go(({find:'#home',save:'#collection',scan:'#scan',build:'#decks/inspiration'})[key]||'#home');
}});
const tableArtFor=createTableArtResolver(T.SOURCES);
const tableCloud={client:()=>realtimeClient(),signedIn:()=>!!cloudInfo().user,
 friends:async()=>cloudInfo().user?[...(await friendPeople()).values()].map(p=>({id:p.id,name:p.display_name||p.username})):[],
 invite:(to,code)=>tableInviteRequest('send',{to,code}),
 me:()=>{const p=cloudInfo().profile;return p?{name:p.display_name||p.username||''}:null;},
 // Seat art: cards from your own Collection, one per name.
 cards:game=>{const seen=new Set(),out=[];
  if(game==='mtg'){for(const e of S.state.collection||[]){const n=e?.name;if(!n||seen.has(n))continue;seen.add(n);out.push({name:n,url:'https://api.scryfall.com/cards/named?exact='+encodeURIComponent(n)+'&format=image&version=art_crop'});}}
  else for(const e of T.gs(game).collection||[]){const c=T.cardOf(game,e.cardId);if(!c?.name||seen.has(c.name))continue;const url=c.artDirect||c.art||c.image;if(url){seen.add(c.name);out.push({name:c.name,url});}}
  return out.sort((a,b)=>a.name.localeCompare(b.name));}};
// A friend's Game Night invite: checked every 30 s while signed in and out of a match; one question, then it is cleared.
const seenTableInvites=new Set();
async function checkTableInvites(){
 try{
  if(cloudInfo().user&&!accountLocked&&document.visibilityState!=='hidden'&&!inMatch()&&!document.querySelector('.tabletop-dialog')){
   const list=await tableInviteRequest('mine');
   for(const i of Array.isArray(list)?list:[]){
    if(!validTableCode(i.code)||seenTableInvites.has(i.code))continue;seenTableInvites.add(i.code);
    const yes=await ask(String(i.name||'A friend').slice(0,60)+' invites you to their Game Night table. Join?');
    tableInviteRequest('clear',{from:i.from});if(yes){A.joinTable(i.code);break;}
   }
  }
 }catch{/* checked again shortly */}
 setTimeout(checkTableInvites,30000);
}
setTimeout(checkTableInvites,8000);
A.tabletop=()=>openTabletop({game:T.game(),confirm:ask,judge:game=>A.askRules({dataset:{game}}),artFor:tableArtFor,cloud:tableCloud});
// Game Night: the same table, opened from a deck so its journal stays with that deck.
A.playByHand=t=>openPlayByHand(t.dataset.hand);
// Game Night opened from a deck page keeps that deck's journal; from the Decks header it opens without one.
A.gameNight=(panel='')=>{const inDeck=S.ui.view==='deck'||S.ui.view==='tdeck',d=!inDeck?null:T.game()==='mtg'?currentDeck():T.gs(T.game()).decks.find(x=>x.id===S.ui.tdeckId);openTabletop({game:T.game(),confirm:ask,judge:game=>A.askRules({dataset:{game}}),artFor:tableArtFor,cloud:tableCloud,deck:d?{id:d.id,name:d.name}:null,panel:typeof panel==='string'?panel:''});};
// The War Chest (war-chest.js): the deck page's tab and the Decks header both send their tools here.
const chestTool=tool=>{
 if(tool==='gameNight')return A.gameNight();
 if(tool==='share'||tool==='spirit'||tool==='journal')return A.gameNight(tool);
 if(tool==='dice'){const n=document.querySelector('[data-chest-result]');if(n)n.textContent=rollDice();return;}
 if(tool==='judge')return A.askRules({dataset:{game:T.game()}});
 if(tool==='lookup')return go('#search');
 if(tool==='draw')return document.getElementById('chestDraw')?.scrollIntoView({behavior:'smooth',block:'start'});
 if(tool==='goldfish')return T.game()==='mtg'?A.deckTab({dataset:{id:'engine'}}):A.tDeckTab({dataset:{deck:S.ui.tdeckId,id:'insights'}});
};
A.chestTool=t=>chestTool(t.dataset.tool);
A.warChest=()=>openWarChest({resume:chestResume(T.game()),onTool:chestTool});
A.joinTable=code=>{history.replaceState(null,'',location.pathname+location.search+'#home');openTabletop({game:T.game(),confirm:ask,artFor:tableArtFor,cloud:tableCloud,joinCode:code});};
A.dismissGuide=t=>{markGuide(t.dataset.id);markGuide('*');document.querySelectorAll('.context-guide[data-guide]').forEach(g=>g.remove());};
A.resetOnboarding=async()=>{
if(!await ask('Reset guide history? Only tutorials will reset. Your cards, decks, account and preferences stay saved.'))return;resetOnboarding();introPending=true;toast('Guides reset. The introduction will return on Home when you finish your current task.');};
A.helpOpen=t=>{const id=t?.dataset?.id||'start';if(!INFO_TOPICS.some(x=>x.id===id))return;S.ui.settingsTab='info';settingsPopup.open();A.settingsTab({dataset:{id:'info'}});const topic=document.getElementById('info-'+id);if(topic){topic.hidden=false;topic.open=true;topic.querySelector('summary')?.focus();topic.scrollIntoView({block:'nearest'});}};
A.infoGo=t=>{const topic=INFO_TOPICS.find(x=>x.id===t.dataset.id);if(!topic)return;if(topic.id==='tabletop')return A.tabletop();if(topic.route==='#settings')return A.settingsTab({dataset:{id:'account'}});settingsPopup.close();go(topic.route);};
document.addEventListener('compositionend',e=>{if(e.target?.id==='playDeckSearch')I.playDeckSearch(e.target);});
document.addEventListener('input',e=>{if(e.target.matches?.('#signupPassword,#resetPassword'))syncPasswordRules(e.target,e.target.closest('.account')||document);});
document.addEventListener('input',e=>{if(e.target.id!=='infoQuery')return;const matches=new Set(findInfo(e.target.value).map(t=>t.id)),root=e.target.closest('.info-centre');root.querySelectorAll('[data-info-topic]').forEach(n=>n.hidden=!matches.has(n.dataset.infoTopic));root.querySelector('#infoCount').textContent=matches.size+(matches.size===1?' topic':' topics');root.querySelector('.info-empty').hidden=matches.size>0;});
// Ask AI: the in-app assistant. Its tools are the app's own functions, run here on the device.
let askTools = null;
askNavigation=createAskNavigation({sheetKey,
 beforeLeaveSheet:()=>{if($('#sheetBody .build-overlay'))A.flowCancelBuild?.();},
 captureSheet:()=>{const snapshot=$('#sheet').open?sheetSnapshot():null;return snapshot?{...snapshot,trail:[...sheetTrail.items],form:captureSheetForm($('#sheetBody'))}:null;},
 restoreSheet:snapshot=>{sheetTrail.items=[...snapshot.trail];restoreSheet(snapshot);restoreSheetForm($('#sheetBody'),snapshot.form);},
 closeSheet:()=>{closeSheet(false);sheetReturn=null;},closeAsk
});
// Ask a Judge answers from the bundled rulebook (judge-search.js). No AI is called.
const judgeCard = async name => {
  const c = meta(name) || await resolve(name).catch(() => null); if (!c) return null;
  const text = [c.oracle_text, ...(c.card_faces || []).map(f => f.oracle_text)].filter(Boolean).join('\n');
  const r = c.id ? await api('/cards/' + encodeURIComponent(c.id) + '/rulings').catch(() => null) : null;
  return { name: c.name, text, keywords: c.keywords || [], rulings: (r?.data || []).map(x => ({ date: x.published_at || '', text: x.comment || '' })) };
};
A.askRules = (button, question = '') => {
  const scope = button?.closest?.('[data-learning-root]');
  const game = button?.dataset?.game || scope?.dataset?.game || T.game();
  const origin = currentRulesOrigin();
  const format = button?.dataset?.ruleFormat ?? scope?.dataset?.ruleFormat ?? (origin.game === game ? origin.deckFormat : "");
  let cards = [], references = [];
  const context = button?.closest?.('[data-rule-card-context]')?.dataset?.ruleCardContext;
  if (context) { const card = JSON.parse(context); if (card.game === game) cards = [card]; }
  if (button?.dataset?.rulesReferences) references = JSON.parse(button.dataset.rulesReferences);
  const trigger = button?.closest?.(".rule-glass") ? dismissRuleHint() || button : button;
  openJudge({ game, format, cards: cards.map(c => ({ name: c.name, text: c.text || '' })), trigger, question: typeof question === 'string' ? question : '', names: () => loadEngineCardNames(), card: judgeCard });
  rulesGuideOrigin = origin;
};
function ensureAskTools() {
  return askTools ||= makeAskTools({ S, T, A, go, navigationStamp, navigationCurrent, toast, esc, api, resolve, resolveNames, cacheCard, loadSetIndex, loadMetaData, metaState, MTG_META_FORMATS, allMeta: () => Object.fromEntries(Object.entries(allCachedMeta()).map(([k, v]) => [k, v.data])), priceOf, inv, meta, collectionValue, lotPrice, mtgPower, shownPower, tcgCtx, deckExperience,
    captureAskScope: () => { const scope=mutationScope(); return () => mutationCurrent(scope); },
    openMtgDraft: (draft, current) => {
      if (!current?.() || T.game() !== 'mtg') return toast("Your account or workspace changed. Ask again in the current workspace.");
      if (S.ui.build.busy) return toast("Your current Magic build is still running. Try this draft again when it finishes.");
      if (!draft?.preparedByAsk || !Array.isArray(draft.cards)) return toast("This draft is no longer available. Ask again.");
      const snapshot=structuredClone(draft);
      Object.assign(S.ui.build,{baseDeck:null,seed:snapshot.buildAround,format:snapshot.format,results:{[snapshot.format]:[snapshot]},msg:snapshot.note,openTier:0,custom:snapshot.budget===Infinity?"":String(snapshot.budget),busy:false,error:false,avail:name=>snapshot.availableCopies?.[key(name)]??0});
      openSheet(V.buildSheet(),{type:"build"});
    },
    openTcgBuild: async (g, id, budget, format, current) => {
      if (!current?.() || T.game() !== g) return toast("Your account or workspace changed. Ask again in the current workspace.");
      return A.tBuild({dataset:{id,format},initialBudget:budget>0?budget:"",buildCurrent:current});
    } });
}
A.askOpen = (options={}) => {
  ensureAskTools();
  const game=T.game(),account=accountGeneration,workspace=workspaceVisitRevision,route=location.hash;
  const current=()=>!accountLocked&&account===accountGeneration&&workspace===workspaceVisitRevision&&game===T.game()&&route===location.hash;
  const show=s=>s.kind==='build'&&s.game===game?safely(askNavigation.handoff(()=>askTools.open(s))):safely(askNavigation.leave(true).then(()=>askTools.open(s)));
  let prefill=typeof options.query==='string'?options.query:'';
  askNavigation.open({current,show:()=>{openAsk({game,prefill,tools:askTools,show,onClose:()=>askNavigation.rootClosed(),onRestart:()=>askNavigation.restart()});prefill='';}});
};
A.buildFrom = async t => {
 const scope=mutationScope(),c=meta(t.dataset.name)||await resolve(t.dataset.name,true);if(!mutationCurrent(scope))return;
 const formats=formatsFor(c,FORMATS);deckExperience.open({game:'mtg',seed:c.name,seedCard:c,format:formats[0]?.name||'Standard'});
};

A.optimizeMtgDeck = async () => {

 const d=currentDeck();if(!d)return;await resolveNames(d.cards.map(r=>r.name));
 const seed=d.commander || [...d.cards].filter(r=>!isLand(meta(r.name))).sort((a,b)=>b.qty-a.qty)[0]?.name;if(!seed)return;
 Object.assign(S.ui.build,{seed,baseDeck:d.id,results:{},format:formatOf(d).name,openTier:null,msg:''});openSheet(V.buildSheet(),{type:'build'});runBuild();
};
A.tierAlternative = t => {
 const B=S.ui.build,n=B.results[B.format]?.[Number(t.dataset.i)]?.nextUpgrade;if(!n)return;
 B.results[B.format].push({...n,owned:n.cards.reduce((sum,r)=>sum+Math.min(r.qty,B.avail(r.name)),0),nextUpgrade:null,explanation:'Outside the original budget. Review the actual purchase total before saving.',warnings:[...(n.warnings || [])]});
 B.openTier=B.results[B.format].length-1;refreshSheet();
};
A.buildFormat = (t) => {
  const B = S.ui.build;
  B.format = t.dataset.format;
  B.openTier = null;
  if (B.results[B.format]) refreshSheet();
  else runBuild();
};
C.buildCustom = (t) => {
  const B = S.ui.build;if(B.busy)return;
  B.custom = t.value === "" ? "" : String(Math.max(0, Math.min(100000, Number(t.value) || 0)));
  B.results = {};
  runBuild();
};
// A random build-around card that's legal (and can lead, if needed) in the chosen format.
A.learnGame = (t) => openSheet(learnSheet(t?.dataset?.game || T.game()), {type:"learn-game"});
let homeRevealPending = null, homePickBusy = null;
A.homeRandomDeck = () => A.randomDeckOptions({ dataset: { home: "1" } });
A.homeBuildReveal = () => {
 const pending = homeRevealPending;
 if (!pending || !isHomeRevealCurrent(pending.origin, { game:T.game(), view:S.ui.view, sheet:S.ui.sheetCtx, open:$("#sheet").open })) return;
 // The Magic builder owns one mutable state object until its current run settles.
 // Keep this revealed card retryable instead of relabelling an in-flight deck.
 if (pending.origin.game === "mtg" && S.ui.build.busy) return toast("Your current Magic build is still running. Try this card again when it finishes.");
 homeRevealPending = null;
 return pending.start();
};
A.randomDeckOptions = (t) => {
 homeRevealPending = null;
 const g=T.game(),formats=g === "mtg" ? FORMATS.filter(f=>f.id !== "limited") : T.formatsOf(g);
 openSheet(`<div class="sheet-head"><h2>Discover a deck</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><p class="muted">Choose a format. Leave the theme blank for a surprise.</p><label>Format<select id="randomFormat" required>${options([["","Choose a format"],...formats.map(f=>[f.id,f.name])],"")}</select></label><label>Optional theme or card type<input id="randomTheme" maxlength="80" placeholder="${g === "mtg" ? "Dragons, artifacts, graveyard…" : g === "ygo" ? "An archetype or monster type…" : "Fire, Water, Psychic…"}"></label><button class="btn block" data-act="randomDeckStart">Find my deck</button>`,{type:"random-deck-options",game:g,homeReveal:t?.dataset?.home === "1"});
};
A.randomDeckStart = async (t) => {

 const g=T.game(),id=$("#randomFormat")?.value,theme=$("#randomTheme")?.value.trim() || "";
 const f=(g === "mtg" ? FORMATS : T.formatsOf(g)).find(f=>f.id===id);
 if(!f)return toast("Choose a format first.");
 const picker = S.ui.sheetCtx, origin = { game:g, view:S.ui.view, sheet:picker };
 if (homePickBusy?.picker === picker) return;
 const pickRequest = { picker };
 const homePickCurrent = () => isHomeRevealCurrent(origin, { game:T.game(), view:S.ui.view, sheet:S.ui.sheetCtx, open:$("#sheet").open });
 const onPick = picker?.homeReveal ? (card, format, start) => {
   if (!homePickCurrent()) return;
   const context = { type:"home-deck-reveal", game:g, name:card.name, id:card.id };
   homeRevealPending = { origin:{ ...origin, sheet:context }, start };
   openSheet(homeDeckReveal({ name:card.name, format, imageHtml:artworkHTML(card, "home-reveal-card", true) }), context);
 } : null;
 const done = busy(t, "Finding your build-around…"); homePickBusy = pickRequest;
 try {
   if(g === "mtg") return await A.buildRandom({dataset:{format:f.id,theme},onPick});
   return await A.tRandomDeck({dataset:{format:f.id,theme},onPick,homePickCurrent:onPick ? homePickCurrent : null});
 } finally { if (homePickBusy === pickRequest) homePickBusy = null; done(); }
};
A.buildRandom = async (t) => {

  const B = S.ui.build,
    f = formatOf(t.dataset.format || B.format || "Standard"),
    lead = f.id==="paupercommander"?" is:paupercommander":f.commander === "planeswalker" ? " t:planeswalker" : f.commander ? " is:commander" : "",
    theme = String(t.dataset.theme || "").replace(/[^\p{L}\p{N} '-]/gu, "").slice(0,80),
    q = `${f.id==="paupercommander"?"game:paper":f.legality ? "f:" + f.legality : "game:paper"} -t:land -t:basic${lead}${theme ? ` (t:"${theme}" or o:"${theme}")` : ""}`;
  if (B.busy && !t.onPick) return toast("Your current Magic build is still running. Try again when it finishes.");
  if (!t.onPick && (!$("#sheet").open || S.ui.sheetCtx?.type !== "build")) {
    Object.assign(B, { seed: "", results: {}, msg: "Picking a random card…", format: f.name });
    openSheet(V.buildSheet(), { type: "build" });
  }
  const c = cacheCard(await api("/cards/random?" + new URLSearchParams({ q })));
  if(f.id==="paupercommander"){c.pdhCommander=true;c.pdhCommanderCheckedAt=new Date().toISOString();saveCatalogSoon();}
  const start = () => {
    if (B.busy) return toast("Your current Magic build is still running. Try again when it finishes.");
    // Random builds: Casual power, Varied picks, and a seed so the same deck can be rebuilt.
    Object.assign(B, { baseDeck:null,seed:c.name,results:{},format:f.name,openTier:null,forge:{power:'casual',variation:'varied',seed:newForgeSeed()},forgeFor:c.name });
    if (t.onPick) openSheet(V.buildSheet(), { type:"build" });
    return runBuild();
  };
  if (t.onPick) return t.onPick(c, f.name, start);
  return start();
};
A.tierToggle = (t) => {
  const B = S.ui.build,
    i = Number(t.dataset.i);
  B.openTier = B.openTier === i ? null : i;
  if (S.ui.sheetCtx?.type === "build") refreshSheet();
  else render();
};
function generatedDeck(t, seedName) {
  return withSnapshot({ id: uid(), name: `${t.unverifiedConstraints?.length?"Draft · ":""}${seedName.split(",")[0]} · ${t.format} · ${t.budget===Infinity?"unlimited":t.budget ? "$" + t.budget : "my cards"}`, format: t.format, commander: t.commander, goal:t.goal || "strongest", requestedStyle:t.requestedStyle || "", goalVerified:t.goalVerified === true, unverifiedConstraints:[...(t.unverifiedConstraints||[])], requiredCards:[...(t.requiredCards||[])], excludedCards:[...(t.excludedCards||[])], requestedColors:[...(t.requestedColors||[])], strategy: "Auto", budget: t.budget===Infinity?null:t.budget, locked: false, cards: t.cards.map((r) => ({ name: r.name, qty: r.qty })), versions: [], source: t.source || sourceCredit({ kind: "Generated", description: `Generated by CardStashy around ${seedName} with ${t.budget===Infinity?"an unlimited":`a $${t.budget}`} budget.${t.unverifiedConstraints?.length?" Unverified draft: infinite combos were not checked; the player explicitly allowed this uncertainty.":""}` }) }, "Generated");
}
A.tierSave = async (t) => {
  const commit=scopedCommit();
  const B = S.ui.build,
    tier = B.results[B.format]?.[Number(t.dataset.i)];
  if (!tier) return;
  await resolveNames(tier.cards.map(r=>r.name));
  const d = generatedDeck(tier, B.seed);
  await commit((s) => s.decks.push(d), { msg: `Saved “${d.name}”. Find it in My decks.` });
};
// Shopping follows the quote's exact printing, with user choices taking priority.
async function buyMtg(items) {
  const rows = [];
  for (const r of aggregateCards(items).filter(r => r.qty > 0)) {
    const choice = S.state.priceChoices?.[key(r.name)], c = meta(r.name);
    if (choice) {
      let chosen = choice.set && choice.cn ? { id: choice.id, name: r.name, set: choice.set, set_name: choice.setName, collector_number: choice.cn } : S.state.printings?.[choice.id] || (c?.id === choice.id ? c : null);
      if (!chosen && choice.id) {
        try { chosen = await api("/cards/" + encodeURIComponent(choice.id)); } catch {}
      }
      if (!chosen?.set || !chosen.collector_number || key(chosen.name) !== key(r.name) || chosen.id !== choice.id) {
        toast(`The selected printing for ${r.name} needs verification. Choose it again before creating its shopping list; no other printing was substituted.`);
        return true;
      }
      rows.push({ qty: r.qty, name: r.name.split(" // ")[0], set: chosen.set_name, code: chosen.set, num: chosen.collector_number, finish: choice.finish || "nonfoil" });
    } else {
      const low = cheapestKnown(key(r.name)), priced = low?.usd != null && low.set && (cardPrice(c) === null || low.usd <= cardPrice(c));
      rows.push({ qty: r.qty, name: r.name.split(" // ")[0], set: priced ? low.setName : c?.set_name, code: priced ? low.set : c?.set, num: priced ? low.cn : c?.collector_number, finish: "nonfoil" });
    }
  }
  // This app's Mass Entry serializer cannot transmit foil/etched finishes.
  // Preserve the requested finish in a checklist instead of silently losing it.
  if (rows.some(r => r.finish !== "nonfoil")) {
    await copyText(rows.map(r => `${r.qty} ${r.name}${r.code ? ` [${r.code.toUpperCase()}]${r.num ? " " + r.num : ""}` : ""} · ${r.finish}`).join("\n"), "Exact printing/finish checklist copied. Match these finishes at the seller; no cart was opened or purchase made.");
    return true;
  }
  return buyOnTcgplayer("mtg", await massLines("mtg", rows));
}
A.tierSaveGo = async (t) => {
  const commit=scopedCommit();
  const B = S.ui.build, tier = B.results[B.format]?.[Number(t.dataset.i)];
  if (!tier) return;
  await resolveNames(tier.cards.map(r=>r.name));
  const d = generatedDeck(tier, B.seed);
  await commit((s) => s.decks.push(d), { msg: `Saved “${d.name}”.` });
  closeSheet();
  go(`#deck/${d.id}/${t.dataset.to}`);
};
A.tierCopy = (t) => {
  const B = S.ui.build, tier = B.results[B.format]?.[Number(t.dataset.i)];
  if (tier) copyText(exportDeckText({ cards: tier.cards, side: tier.side || [] }), "Deck list copied.");
};
// Every missing copy, including basic lands, belongs in the purchase checklist.
A.tierBuy = async (t) => {

  const B = S.ui.build, tier = B.results[B.format]?.[Number(t.dataset.i)];
  if (!tier) return;
  const rows = tier.cards.map((r) => ({ qty: r.qty - Math.min(r.qty, tier.preparedByAsk ? tier.availableCopies?.[key(r.name)] ?? 0 : B.avail?.(r.name) ?? 0), name: r.name })).filter((r) => r.qty > 0);
  if (!(await buyMtg(rows))) toast("You own every card in this version.");
};
A.tierSaveAll = async () => {
  const commit=scopedCommit();
  const B = S.ui.build,
    tiers = B.results[B.format] || [];
  const ds = tiers.map((t) => generatedDeck(t, B.seed));
  await commit((s) => s.decks.push(...ds), { msg: `Saved ${((n) => `${n} deck${n === 1 ? "" : "s"}`)(ds.length)} to My decks.` });
};
// Non-Commander decks: complete the current list at several budgets.
A.suggestFormatUpgrades = async () => {

 const d=currentDeck(),B=S.ui.build,f=formatOf(d);if(B.busy)return;
 B.busy=true;B.fillDeck=d.id;B.msg="Finding same-role, lower-cost spells…";render();
 try{await resolveNames(d.cards.map(r=>r.name));const seeds=d.cards.map(r=>meta(r.name)).filter(c=>c&&!isLand(c));const colors=[...new Set(seeds.flatMap(c=>c.color_identity||[]))];
 await loadFormatPool(f,colors.length?colors:["C"],seeds[0],m=>{B.msg=m;render();});
 B.formatSwaps=formatUpgrades(d,S.catalog,{budget:Number.isFinite(Number(d.budget))?Number(d.budget):25,available:V.availability(),price:c=>priceOf(c.name),evaluate:next=>mtgPower(next)});B.swapSignature=JSON.stringify(d.cards);
 B.msg=B.formatSwaps.length?"Review each trade-off. Applying one swap preserves your card count and saves the previous version.":"No conservative same-role swaps found. Try a wider card pool; a lower mana value alone does not prove an upgrade.";
 }catch(e){B.msg=e.message;}finally{B.busy=false;render();}
};
A.applyFormatUpgrade = async t => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
 const B=S.ui.build,d=currentDeck(),swap=B.formatSwaps?.[Number(t.dataset.i)];if(!swap||B.fillDeck!==d.id||B.swapSignature!==JSON.stringify(d.cards))throw Error("Your deck changed. Refresh suggestions first.");
 const cards=applyFormatSwap(d,swap,S.catalog);await editDeck(d=>withSnapshot({...withSnapshot(d,"Before suggested swap"),cards},"Reviewed spell swap"),{msg:"One card in, one card out. Previous list saved in Versions."});B.formatSwaps=null;render();
};
A.reviewTrim = async () => {

  const d=currentDeck(); await resolveNames(d.cards.map(r=>r.name));
  const review=cutToTarget(d,S.catalog);
  openSheet(`<div class="sheet-head"><h2>Review consistency cuts</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><p class="muted">${review.total} → ${review.target} cards. Constructed Magic can allow more than 60. These are curve-based suggestions, not a tournament verdict.</p><div class="list">${review.cuts.map(r=>`<div class="mini-row">${img(art(meta(r.name)),r.name,"mini-art")}<span>${r.qty}× ${esc(r.name)}<small class="muted">${esc(r.reason)}</small></span></div>`).join("")}</div><button class="btn block" data-act="applyTrim" data-deck="${esc(d.id)}">Apply reviewed cuts</button>`,{type:"trim",deck:d.id,signature:JSON.stringify(d.cards),review});
};
A.applyTrim = async t => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const ctx=S.ui.sheetCtx, d=currentDeck();
  if(ctx?.type!=="trim" || ctx.deck!==d.id || ctx.signature!==JSON.stringify(d.cards))throw Error("The deck changed. Review the cuts again.");
  await editDeck(d=>withSnapshot({...withSnapshot(d,"Before consistency cuts"),cards:ctx.review.cards},"Consistency cuts"),{msg:"Cuts applied. Your previous list is saved in Versions."});closeSheet();
};
A.fillAny = async () => {

  const d = currentDeck(),
    B = S.ui.build,
    f = formatOf(d);
  if (B.busy) return;
  Object.assign(B, { busy: true, fillDeck: d.id, msg: "Loading card data…", openTier: null });
  render();
  try {
    await resolveNames(d.cards.map((c) => c.name));
    const spells = aggregateCards(d.cards).map((r) => ({ r, c: meta(r.name) })).filter((x) => x.c && !isLand(x.c)).sort((a, b) => b.r.qty - a.r.qty),
      lead = hasCommander(d) ? meta(d.commander) : null,
      seeds = [...(lead ? [lead] : []), ...spells.slice(0, 4).map((x) => x.c)].filter(Boolean),
      colors = lead ? lead.color_identity || [] : [...new Set(spells.flatMap((x) => x.c.color_identity || []))];
    if (!seeds.length) throw Error("Add at least one non-land card first — the deck is built around it.");
    await loadFormatPool(f, colors.length ? colors : ["C"], seeds[0], (m) => {
      B.msg = m;
      render();
    });
    B.avail = V.availability();
    B.results.__fill = buildTiers({ format: f.name, seeds, base: d.cards, catalog: S.catalog, available: B.avail, price: (c) => priceOf(c.name), colors: colors.length ? colors : null, commander: lead }, tierList());
    B.msg = "Each version keeps your cards and completes the deck. Pick one to apply — the current list is saved in Versions first.";
  } catch (e) {
    B.msg = e.message;
  } finally {
    B.busy = false;
    render();
  }
};
A.tierApply = async (t) => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const tier = S.ui.build.results.__fill?.[Number(t.dataset.i)];
  if (!tier) return;
  await editDeck((d) => withSnapshot({ ...withSnapshot(d, "Before filling"), cards: tier.cards.map((r) => ({ name: r.name, qty: r.qty })) }, `Filled at ${tier.budget ? "$" + tier.budget : "$0"}`), { msg: "Deck updated. The previous list is in Versions." });
  S.ui.build.results.__fill = null;
  render();
};

/* ---------- account ---------- */
A.settingsTab = (t) => {
  const tab=normalizeSettingsTab(t.dataset.id);
  S.ui.settingsTab=tab;
  activateSettingsTab(document,tab);
  primeConsoleSettings(document);
  if(tab==='recovery'){storageDetail();void renderRecoverySnapshots();}
};
C.setGridSize=t=>{const result=applyGridSize(t.value);toast(result.saved?'Saved card size on this device.':'Card size changed for this visit. Your browser could not save it.');};
C.setGridPinch=t=>{const result=applyGridPinch(t.checked);toast(result.saved?'Saved gesture preference on this device.':'Gesture preference changed for this visit. Your browser could not save it.');};
C.setTheme=t=>{const result=applyTheme(t.value);toast(result.saved?'Saved appearance on this device.':'Theme changed for this visit. Your browser could not save it.');};
document.addEventListener('keydown',e=>{
  const tab=e.target.closest?.('[data-act="settingsTab"][role="tab"]');
  if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  const tabs=[...tab.parentElement.querySelectorAll('[role="tab"]')],i=tabs.indexOf(tab);
  const next=tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length];
  e.preventDefault();A.settingsTab(next);next.focus();
});
A.authTab = (t) => {
  const mode = t.dataset.mode;
  if (!["login","signup","reset"].includes(mode)) return;
  S.ui.authMode = mode;
  S.ui.authFeedback=null;authFeedback(document,"");
  const email = $("#signEmail")?.value || "", field = mode === "signup" ? $("#signupEmail") : mode === "reset" ? $("#resetEmail") : null;
  if (field && !field.value) field.value = email;
  for (const pane of document.querySelectorAll(".auth-pane")) pane.hidden = pane.id !== "auth-" + mode;
  for (const button of document.querySelectorAll('[data-act="authTab"][role="tab"]')) button.setAttribute("aria-selected",String(button.dataset.mode === mode));
  document.querySelector("#auth-" + mode + " input")?.focus();
};
A.signGoogle = async (t) => {

  const done = busy(t, "Opening Google…");
  try {
    await signInGoogle();
  } finally {
    done();
  }
};
A.signEmail = async (t) => {

  const email = $("#signEmail")?.value.trim() || "",
    done = busy(t?.tagName === "BUTTON" ? t : $('[data-act="signEmail"]'), "Sending…");
  try {
    await signInEmail(email);
    toast("Check your email for the sign-in link. It opens CardStashy signed in.");
  } finally {
    done();
  }
};
let authSubmitting=false;
async function runAuth(t,loading,action) {
 if(authSubmitting)return;authSubmitting=true;authFeedback(document,"");S.ui.authFeedback=null;
 const done=busy(t,loading);
 try{const message=await action();for(const id of ["signPassword","signupPassword","signupConfirm"]){const field=$("#"+id);if(field)field.value="";}S.ui.authFeedback={message,tone:"success"};render();authFeedback(document,message,"success");}
 catch(e){const message=e.message || "Couldn’t connect. Please try again.";S.ui.authFeedback={message,tone:"error"};authFeedback(document,message,"error");}
 finally{authSubmitting=false;done();}
}
A.togglePassword=t=>togglePassword(t,document);
A.signPassword = t => runAuth(t,"Logging in…",async()=>{
 const email=$("#signEmail")?.value.trim() || "",password=$("#signPassword")?.value || "";
 await signInPassword(email,password);return "Signed in. Your private account is ready.";
});
A.createAccount = t => runAuth(t,"Creating account…",async()=>{
 const email=$("#signupEmail")?.value.trim() || "",password=$("#signupPassword")?.value || "",confirm=$("#signupConfirm")?.value || "";
 const data=await createAccount(email,password,confirm);
 if(data?.session)return "Account created. You’re signed in.";
 // Supabase hides existing accounts: an already-registered email comes back with no identities and no email is sent.
 if(data?.user && Array.isArray(data.user.identities) && !data.user.identities.length)return "That email already has an account. Log in, or use Forgot password.";
 return "Check your email to finish creating your account. If it hasn’t arrived, check spam or resend the confirmation email.";
});
A.resendConfirm = t => runAuth(t,"Sending…",async()=>{
 await resendConfirmation($("#signupEmail")?.value.trim() || $("#signEmail")?.value.trim() || "");
 return "Confirmation email sent again. Check your inbox and spam folder; use the newest link.";
});
A.forgotPassword = t => runAuth(t,"Sending…",async()=>{
 await requestPasswordReset($("#resetEmail")?.value.trim() || "");return "If an account exists, a reset link will arrive. Open it in this browser.";
});
A.accountResetPassword = async (t) => {

  const email = cloudInfo().user?.email || "", done = busy(t,"Sending…");
  try { await requestPasswordReset(email); toast("Check your email for a password-reset link. Open it in this browser."); } finally { done(); }
};
A.finishPasswordReset = async (t) => {

  const password = $("#resetPassword")?.value || "", confirmPassword = $("#resetConfirm")?.value || "";
  const done = busy(t?.tagName === "BUTTON" ? t : $('[data-act="finishPasswordReset"]'),"Saving…");
  try { await finishPasswordReset(password,confirmPassword); render(); toast("Password saved. You’re signed in."); }
  finally { for (const id of ["resetPassword","resetConfirm"]) if ($("#"+id)) $("#"+id).value = ""; done(); }
};
// Delete the account and everything synced to it (Google Play requires this in the app). Typed
// confirmation; then the player chooses whether this device's copy goes too.
A.deleteAccount = async (t) => {

  const owner = cloudInfo().user?.id, email = cloudInfo().user?.email || "your account";
  const v = await askText(`This permanently deletes ${email} and the collection, decks and profile synced to it. It can't be undone. Type DELETE to confirm.`, "", { title: "Delete account", ok: "Delete account", danger: true });
  if (v === null) return;
  if (v.trim() !== "DELETE") return toast("Account not deleted. Type DELETE in capitals to confirm.");
  if(owner!==cloudInfo().user?.id)return;
  const done = busy(t, "Deleting…");
  try { await deleteAccount(); }
  catch (e) { done(); return toast(e.message || "Couldn't delete the account. Try again."); }
  done();
  if (await ask("Your account is deleted. Also erase this account’s saved workspace on this device? Your guest workspace stays separate.", { ok: "Erase this device", cancel: "Keep on this device", danger: true })) {
    await accountWorkspaces.eraseArchived(owner);
  }
  go("#home");
  toast("Your account and its synced data were deleted.");
};
A.signOut = async () => {

  if (!await ask("Sign out? Your account’s cards and profile will be hidden. They’ll be here when you sign back in.")) return;
  const result = await signOut();
  render();
  toast(result?.synced ? "Signed out. Your account data is saved." : "Signed out. Unsynced changes are kept for this account on this device.");
};
A.syncNow = () => syncNow();
A.syncDecide = () => {
  const p = cloudInfo().pending;
  if (p) openSheet(V.syncDecideSheet(p, stripCache(S.state)), { type: "sync" });
};
A.syncChoice = async (t) => {

  const c = t.dataset.choice, pending = cloudInfo().pending;
  if (c === "device" && pending?.cloud && !await ask("Replace your account copy with this device’s? The account copy is downloaded as a backup first.")) return;
  if (pending !== cloudInfo().pending) return;
  closeSheet();
  await resolvePending(c,pending);
  render();
  if (c === "account") toast("Loaded your account copy. This device’s previous data was downloaded as a backup.");
};
A.saveProfile = async (t) => {

  const done = busy(t, "Saving…");
  try {
    const username=$("#pfUser").value.trim();
    if(!username)throw Error("Choose a username for your player profile.");
    await saveProfile({ display_name: username, username, bio: $("#pfBio").value });
    toast("Profile saved.");
  } finally {
    done();
  }
};

/* ---------- finder ---------- */
C.finderMax = (t) => {
  S.ui.finder.max = t.value === "" ? "" : String(Math.max(0, Number(t.value) || 0));
  render();
};
C.finderColors = (t) => {
  S.ui.finder.colors = t.value;
  render();
};
C.finderBasics = (t) => {
  S.ui.finder.basics = t.checked;
  render();
};
C.finderSort = (t) => {
  S.ui.finder.sort = t.value;
  render();
};
I.finderSearch = (t) => {
  S.ui.finder.q = t.value;
  rerenderKeepingFocus();
};
A.finderMore = () => {
  S.ui.finder.limit += 12;
  render();
};
// Download the next 10 Commander precons from MTGJSON and keep just their card lists.
// Play's 60-card constructed tabs check the next 10 published 60-card products instead.
A.finderPrecons = async (format) => {
  if (["Standard", "Pioneer", "Modern", "Legacy", "Vintage", "Pauper"].includes(format)) return loadConstructedPrecons(format);
  const commit=scopedCommit();
  const F = S.ui.finder,
    P = S.ui.precon;
  if (F.busy) return;
  F.busy = true;
  F.msg = "Loading the precon list…";
  render();
  try {
    if (!P.index.length) {
      const j = await fetchJSON("https://mtgjson.com/api/v5/DeckList.json");
      P.index = (j.data || []).filter((d) => typeof d.fileName === "string" && typeof d.name === "string");
    }
    const have = new Set(F.precons.map((p) => p.file)),
      next = P.index
        .filter((d) => d.type === "Commander Deck" && !have.has(d.fileName) && /^[A-Za-z0-9_.-]+$/.test(d.fileName))
        .sort((a, b) => String(b.releaseDate || "").localeCompare(String(a.releaseDate || "")))
        .slice(0, 10);
    if (!next.length) F.msg = "You’ve checked every Commander precon.";
    let i = 0;
    for (const d of next) {
      F.msg = `Checking ${++i}/${next.length}: ${d.name}…`;
      render();
      try {
        const raw = await fetchJSON("https://mtgjson.com/api/v5/decks/" + d.fileName.replace(/\.json$/, "") + ".json"), p = mtgjsonDeck(raw), ids = new Map();
        for (const c of [...((raw?.data || raw)?.commander || []), ...((raw?.data || raw)?.mainBoard || [])]) if (c?.identifiers?.scryfallId && !ids.has(key(c.name))) ids.set(key(c.name), c.identifiers.scryfallId);
        F.precons.push({ file: d.fileName, name: p.name || d.name, commander: p.commander, ...(p.multipleCommanders ? { commanders: p.commanders.map((name) => ({ name, qty: 1 })) } : {}), released: d.releaseDate || "", format: "Commander", cards: p.cards.map((c) => ({ name: c.name, qty: c.qty, ...(ids.get(key(c.name)) ? { printingId: ids.get(key(c.name)) } : {}) })) });
      } catch {}
    }
    F.msg = "Loading prices…";
    render();
    await resolveNames(F.precons.flatMap((p) => p.cards.map((c) => c.name)));
    await writeRecord(PRECON_RECORD, { at: new Date().toISOString(), decks: F.precons }).catch(() => {});
    F.msg = next.length ? `${F.precons.length} precon${F.precons.length === 1 ? "" : "s"} checked` : F.msg;
  } catch (e) {
    F.msg = "Couldn’t reach MTGJSON (" + e.message + ")";
  } finally {
    F.busy = false;
    render();
  }
};
async function loadConstructedPrecons(format) {
  const F = S.ui.finder, P = S.ui.precon;
  if (F.busy) return;
  F.busy = true;
  F.msg = "Loading the precon list…";
  try {
    if (!P.index.length) {
      const j = await fetchJSON("https://mtgjson.com/api/v5/DeckList.json");
      P.index = (j.data || []).filter((d) => typeof d.fileName === "string" && typeof d.name === "string");
    }
    P.checked ||= new Set();
    for (const p of F.precons) P.checked.add(p.file);
    const next = constructedPreconCandidates(P.index, format, { checked: P.checked });
    if (!next.length) { F.msg = `Every published ${format} precon has been checked.`; return; }
    let found = 0, i = 0;
    for (const d of next) {
      F.msg = `Checking ${++i}/${next.length}: ${d.name}…`;
      refreshPlayMenu();
      try {
        const deck = constructedPrecon(await fetchJSON("https://mtgjson.com/api/v5/decks/" + d.fileName.replace(/\.json$/, "") + ".json"), d);
        P.checked.add(d.fileName);
        if (deck) { F.precons.push(deck); if (deck.formats.includes(format)) found++; }
      } catch {}
    }
    await resolveNames(F.precons.filter((p) => p.formats).flatMap((p) => [...p.cards, ...(p.side || [])].map((c) => c.name)));
    await writeRecord(PRECON_RECORD, { at: new Date().toISOString(), decks: F.precons }).catch(() => {});
    F.msg = `${found} of ${next.length} checked products are legal in ${format}`;
  } catch (e) {
    F.msg = "Couldn’t reach MTGJSON (" + e.message + ")";
  } finally {
    F.busy = false;
  }
}
const preconCredit = (p) => sourceCredit({ url: "https://mtgjson.com/api/v5/decks/" + p.file, author: "Wizards of the Coast", kind: "MTGJSON precon", description: "Preconstructed deck list from MTGJSON." });
async function makeMyVersion(base, source, label) {
  const d = withSnapshot({ id: uid(), name: base.name + " · my version", format: base.format || "Commander", commander: base.commander || "", strategy: base.strategy || "Auto", budget: base.budget ?? S.state.settings.budget ?? 25, locked: false, about: base.about || "", source, cards: base.cards.map((c) => ({ name: c.name, qty: c.qty })), versions: [] }, label);
  await commit((s) => {
    s.decks.push(d);
    s.activeDeck = d.id;
  }, { msg: "Your version is ready. Your collection is unchanged." });
  go(`#deck/${d.id}/cards`);
}
A.finderBuild = async (t) => {

  if (t.dataset.kind === "saved") return A.copyRef(t);
  const p = S.ui.finder.precons.find((x) => x.file === t.dataset.id);
  if (p) await makeMyVersion(p, preconCredit(p), "From precon " + p.name);
};
A.finderSave = async (t) => {
  const commit=scopedCommit();
  const p = S.ui.finder.precons.find((x) => x.file === t.dataset.id);
  if (!p) return;
  await commit((s) => (s.references = [...(s.references || []), { id: uid(), name: p.name, format: "Commander", commander: p.commander, strategy: "Auto", locked: false, source: preconCredit(p), cards: p.cards }]), { msg: "Saved to your decks to watch." });
};

/* ---------- shared decks ---------- */
const sharedCredit = (d) => sourceCredit({ url: sharedSourceURL(), author: d.author, description: d.about, kind: "Shared deck" });
A.sharedBuild = async () => {

  const d = S.ui.shared.deck;
  if (d) await makeMyVersion(d, sharedCredit(d), "From a deck shared by " + (d.author || "a player"));
};
A.sharedSave = async () => {
  const commit=scopedCommit();
  const d = S.ui.shared.deck;
  if (!d) return;
  if ((S.state.references || []).some((r) => r.source?.url === sharedSourceURL())) return toast("Already in your saved decks.");
  await commit((s) => (s.references = [...(s.references || []), { id: uid(), name: d.name, format: d.format, commander: d.commander, strategy: d.strategy, about: d.about, locked: false, source: sharedCredit(d), cards: d.cards, side: d.side || [] }]), { msg: "Saved — find it under Decks → Find decks." });
};
A.sharedCopy = () => S.ui.shared.deck && copyText(exportDeckText(S.ui.shared.deck), "Decklist copied.");
A.deckShare = () => {
  const d = currentDeck();
  if (d) openSheet(V.shareSheet(d), { type: "share", deckId: d.id });
};
A.shareMake = async () => {
  const commit=scopedCommit();
  const ctx = S.ui.sheetCtx,
    author = $("#shareAuthor").value.trim().slice(0, 60),
    about = $("#shareAbout").value.trim().slice(0, 1500);
  await commit(
    (s) => {
      s.settings.authorName = author;
      const d = s.decks.find((x) => x.id === ctx.deckId);
      if (d) d.about = about;
    },
    { rerender: false, enrich: false },
  );
  const d = deckById(ctx.deckId),
    link = location.origin + location.pathname + "#shared/" + (await encodeShare(sharePayload(d, { author, about })));
  ctx.link = link;
  openSheet(V.shareSheet(d, link), ctx, $("#sheetBody").scrollTop);
};
A.shareCopy = () => copyText(S.ui.sheetCtx?.link || "", "Link copied — paste it anywhere.");
A.shareNative = async () => {

  const d = deckById(S.ui.sheetCtx?.deckId);
  try {
    await navigator.share({ title: d?.name || "CardStashy deck", text: "Check out my deck on CardStashy", url: S.ui.sheetCtx.link });
  } catch {}
};

/* ---------- sets ---------- */
A.openSetPack = async () => {
 const game=T.game(),screen=game==='mtg'?S.ui.set:T.ui(game).set,set=screen.info;
 if(!packEligible(game,set)||screen.busy||screen.error||!screen.loaded)return toast("Wait for this set to finish loading.");
 const scope=mutationScope(),ticket=accountGeneration,release=game==='mtg'?screen.code:screen.id;
 const isCurrent=()=>mutationCurrent(scope)&&ticket===accountGeneration&&T.game()===game&&S.ui.view==='set'&&(game==='mtg'?S.ui.set.code:T.ui(game).set.id)===release;
 const want=S.ui.packFeatured;S.ui.packFeatured=null;
 let cards=screen.cards;
 // Pull rates need every Pokémon card's rarity; summaries without one are filled from TCGdex first.
 if(game==='ptcg'&&cards.some(c=>!c.rarity)){toast("Shuffling the pack…");const map=await ptcgSetRarities(screen.id,set?.cardCount?.total||set?.count||cards.length).catch(()=>new Map());if(!isCurrent())return;cards=cards.map(c=>c.rarity||!map.has(String(c.id))?c:{...c,rarity:map.get(String(c.id))});}
 // Magic packs use the set's real booster sheets when they are baked (all cards they can give are
 // fetched once); otherwise, and offline, the era's pack table.
 let booster=null;
 if(game==='mtg'){const data=await loadMtgBooster(screen.code);if(!isCurrent())return;if(data){toast("Shuffling the pack…");const map=await mtgBoosterCards(data,cards).catch(()=>null);if(!isCurrent())return;if(map?.size)booster={data,cards:map};}}
 // Today's pack guarantees the Card of the Day on its first opening each day; after that it opens with the
 // set's normal pull rates like any other pack.
 const dayKey=want&&`cardstashy-today-pack:${game}:${want.date}:${want.id}`;let firstToday=!!want;try{if(dayKey&&localStorage.getItem(dayKey))firstToday=false;}catch{}
 // The Card of the Day is also the picture of today's stand-in pack, on every opening (Home's pack shows it all day).
 const dayCard=want?.game===game?cards.find(c=>String(c.id)===String(want.id))||(game==='mtg'?cards.find(c=>c.name===want.name)||want.card||null:null):null;
 const found=firstToday?dayCard:null,featured=found&&want.rarity?{...found,featuredRarity:want.rarity}:found;
 try{openPackPreview({game,set,cards,featured,standIn:dayCard,booster,hydrate:game==='ptcg'?c=>T.SOURCES.ptcg.get(String(c.id),{prices:true}):null,complete:game==='mtg'?screen.cards.length===set.card_count:screen.contents?.completeness==='complete',isCurrent,
  // A pulled card opens on its card page in the printing and finish that came out of the pack.
  onDetails:(c,pulled={})=>game==='mtg'?A.card({dataset:{name:c.name,...(pulled.finish?{setFinish:pulled.finish}:{})},printing:c}):A.tCard({dataset:{game,id:String(c.id),setId:set.id,...(pulled.priceFinish?{setVariant:pulled.priceFinish}:{}),...(game==='ygo'&&c.setContext?.printing?{printing:c.setContext.printing.code+'::'+c.setContext.printing.rarity}:{})}}),
  onWishlist:async cards=>{if(!isCurrent())throw Error("Your workspace changed. Please reopen the preview.");const saved=await commit(state=>{const st=game==='mtg'?state:state.tcg[game];for(const c of cards){const exists=st.wishlist.some(w=>game==='mtg'?key(w.name)===key(c.name):String(w.cardId)===String(c.id));if(!exists)st.wishlist.push({id:uid(),name:c.name,...(game==='mtg'?{finish:'nonfoil'}:{cardId:String(c.id)}),qty:1,addedAt:new Date().toISOString()});}return true;},{enrich:false,guard:()=>isCurrent(),scope});if(saved!==true)throw Error("Your workspace changed. Reopen this preview.");},
  onBuy:cards=>buyOnTcgplayer(game,cards.map(c=>`1 ${c.name}`),{what:'preview cards; check exact printings'})
 });
  // Today's guaranteed pull is claimed only once the pack has actually opened.
  if(featured)try{localStorage.setItem(dayKey,'1');}catch{}
 }catch(e){toast(e.message||"Could not open this preview.");}
};
A.set = (t) => {
  const code = t.dataset.code;
  if (!code) return;
  closeSheet();
  return go("#set/" + encodeURIComponent(code.toLowerCase()));
};
I.setsSearch = (t) => {
  S.ui.sets.q=t.value;S.ui.sets.limit=80;rerenderKeepingFocus();
};
const updateSetBrowser=(key,value)=>{S.ui.sets[key]=value;S.ui.sets.limit=80;render();};
A.setsFamily=t=>updateSetBrowser('family',t.dataset.value);
C.setsType=t=>updateSetBrowser('family',t.value);
C.setsRelease=t=>updateSetBrowser('release',t.value);
C.setsYear=t=>updateSetBrowser('year',t.value);
C.setsSort=t=>updateSetBrowser('sort',t.value);
C.setsAll=t=>updateSetBrowser('family',t.checked?'all':'main');
A.setsMore=()=>{S.ui.sets.limit=(S.ui.sets.limit||80)+80;render();};
A.setsReset=()=>{const st=S.ui.sets;for(const key of ['family','release','year','sort'])delete st[key];st.q='';st.all=false;st.limit=80;render();};
A.setsReload = () => {
  S.ui.sets.error = "";
  loadSetIndex(true);
};
A.setReload = () => {
  setCache.delete(S.ui.set.code);
  loadSet(S.ui.set.code,{resume:true});
  render();
};
I.setSearch = (t) => {
  S.ui.set.q = t.value;
  S.ui.set.limit = 120;
  rerenderKeepingFocus();
};
A.setFilter = (t) => {
  S.ui.set.filter = t.dataset.id;
  S.ui.set.limit = 120;
  render();
};
C.setFinish = (t) => {
  S.ui.set.finish = t.value;
  S.ui.set.limit = 120;
  render();
};
C.setRarity = (t) => {
  S.ui.set.rarity = t.value;
  S.ui.set.limit = 120;
  render();
};
A.setMore = () => {
  S.ui.set.limit += 240;
  render();
};
C.setSort = (t) => {
  S.ui.set.sort = t.value;
  render();
};
// Re-render a list while the user types, keeping the cursor in the search box.
function rerenderKeepingFocus() {
  const el = document.activeElement,
    sel = el?.dataset?.input,
    pos = el?.selectionStart;
  render();
  if (sel) {
    const again = $(`[data-input="${sel}"]`);
    if (again) {
      again.focus();
      try {
        again.setSelectionRange(pos, pos);
      } catch {}
    }
  }
}

/* ---------- home search & art ---------- */
const homeResultCache=new Map();
async function homeLookup(g,q){
 const k=g+':'+q.toLowerCase();if(homeResultCache.has(k))return homeResultCache.get(k);
 const cached=g==='mtg'?Object.values(S.catalog):Object.values(T.cache[g]||{}),pack=catalogState(g).pack;
 const local=[...cached];
 if(pack){const query=q.toLowerCase();for(const [name,indexes]of pack.names)if(name.includes(query)||name.startsWith(query.slice(0,3)))for(const i of indexes.slice(0,3))local.push(catalogCandidate(pack,i).card);}
 let cards=rankHomeCards(local,q,7,{byName:g==='mtg'}),error=false,corrected=false;
 if(cards.length<5){try{
   if(g==='mtg'){
    let data;try{data=await api('/cards/search?'+new URLSearchParams({q:q+' game:paper',unique:'prints',order:'released'}));}catch(e){if(e.status!==404&&!/404|no cards|not found|zero results|didn.t match/i.test(e.message||''))throw e;data={data:[]};}
    if(!data.data?.length){try{const c=await api('/cards/named?'+new URLSearchParams({fuzzy:q}));data={data:[c]};corrected=true;}catch(e){if(e.status!==404&&!/404|no cards|not found|zero results|ambiguous|didn.t match/i.test(e.message||''))throw e;}}
    cards=rankHomeCards([...cards,...(data.data||[])],q,7,{byName:true});
   }else{
    let result=await T.SOURCES[g].search({q,size:7,page:0});
    if(!result.cards.length&&q.length>=5){result=await T.SOURCES[g].search({q:q.slice(0,3),size:40,page:0});corrected=true;}
    cards=rankHomeCards([...cards,...result.cards.map(c=>T.cardOf(g,c.id)||c)],q);
   }
  }catch{error=true;}}
 const result={cards,error,corrected};if(!error){homeResultCache.set(k,result);if(homeResultCache.size>40)homeResultCache.delete(homeResultCache.keys().next().value);}return result;
}
async function openBuilderFor(request){
 if(request.game&&T.game()!==request.game&&await A.setGame({dataset:{game:request.game}})===false)return;
 return deckExperience.open(request);
}
async function submitHome(q,mode){
 q=String(q||'').trim();if(!q)return;const g=T.game();homeQueries[g]=q;
 // A deck request opens the deck builder set up from the words (format, budget, colours, theme). No AI is asked anywhere here.
 if(mode==='build'||isDeckBuildRequest(q))return openBuilderFor(buildRequest(isDeckBuildRequest(q)?q:`Build me a ${parseQuery(q).core} deck`,g).request);
 if((mode||homeIntent(q))==='ask'&&!isDeckBuildRequest(q)&&/\b(?:rules?|ruling|resolve|stack|trigger|can i (?:cast|summon|attack|activate)|when can)\b/i.test(q)){
  return A.askRules({dataset:{game:g}},q);
 }
 if(T.isTcg()){T.ui().search.q=q;await go('#search');if(T.game()===g)A.tSearch();}
 // Words typed in the top bar are a new search: a filter left on by an earlier one ("Legal in Commander" from a deck) does not narrow it.
 else{S.ui.db.term=q;S.ui.db.filters={color:"",type:"",format:"",maxPrice:""};dbInvalidate();await go('#search');if(T.game()===g)A.dbSearch();}
}
A.homeSearch=()=>submitHome($('#homeQ')?.value);
window.matchMedia?.("(min-width:1200px)").addEventListener?.("change",()=>placeGlobalSearch(T.game(),S.ui.view));
const deckBoxTransitions=createDeckBoxTransitions();
function refreshProfileAvatar(){
 const button=document.querySelector('.topbar [data-act="menu"]');if(!button)return;
 const a=cloudInfo(),requests=accountLocked?0:(S.ui.communityRequests||0),important=!accountLocked&&a.user&&(a.pending||a.status.state==='error');
 const html=(accountLocked ? profileAvatar(null,{}) : profileAvatar(a.art?.avatar||S.state.settings.cardAvatar,a.profile||{}))+releaseDot()+(important?'<span class="account-sync-notice" aria-hidden="true">!</span>':'')+(requests?`<span class="account-notice-badge" aria-hidden="true">${requests>99?'99+':requests}</span>`:'');
 button.setAttribute('aria-label',`Profile and settings${requests?`, ${requests} pending friend request${requests===1?'':'s'}`:''}${releaseState().unread?', unread release notes':''}${important?', account saving needs attention':''}`);
 // Compare with what was written, not innerHTML: the browser re-serializes (& in art URLs), so that never matched and the avatar reloaded on every account check.
 if(button.dataset.avatarHtml!==html){button.dataset.avatarHtml=html;button.innerHTML=html;}
 button.classList.add('profile-menu');button.title='Profile & settings';
}
async function saveProfileArtwork(kind,value){
 const next=profileArt(value);if(!next)throw Error('Invalid artwork');
 const previous={avatar:cloudInfo().art?.avatar||community.data?.art?.avatar||S.state.settings.cardAvatar||null,header:cloudInfo().art?.header||community.data?.art?.header||S.state.settings.profileHeader||null};
 const updated={...previous,[kind]:next},owner=cloudInfo().user?.id,generation=accountGeneration;
 if(owner)await communityRequest('save_art',updated);
 if(accountLocked||generation!==accountGeneration||cloudInfo().user?.id!==owner)throw Error('Your account changed. The artwork was not applied to this account.');
 try{await commit(s=>{s.settings[kind==='header'?'profileHeader':'cardAvatar']=next;},{rerender:false,enrich:false,recordDeckWork:false,guard:()=>{if(generation!==accountGeneration||cloudInfo().user?.id!==owner)throw Error('Your account changed.');return true;}});}
 catch(error){if(owner&&cloudInfo().user?.id===owner)await communityRequest('save_art',previous).catch(()=>{});throw error;}
}
const artworkSaved=()=>{refreshProfileAvatar();settingsPopup.refresh();void community.refresh();toast('Profile artwork saved.');};
const profilePicker=createProfileArtPicker({lookup:homeLookup,currentGame:T.game,read:()=>cloudInfo().art?.avatar||community.data?.art?.avatar||S.state.settings.cardAvatar,save:value=>saveProfileArtwork('avatar',value),onSaved:artworkSaved});
const headerPicker=createProfileArtPicker({purpose:'header',lookup:homeLookup,currentGame:T.game,read:()=>cloudInfo().art?.header||community.data?.art?.header||S.state.settings.profileHeader,save:value=>saveProfileArtwork('header',value),onSaved:artworkSaved});
const community=createCommunity({account:cloudInfo,request:communityRequest,presence:()=>presenceRequest('friends'),rerender:render,active:()=>S.ui.view==='community',challenge:FORGE_PLAY_TEST_ENABLED?person=>void A.playChallenge(person):null,localArt:()=>({avatar:S.state.settings.cardAvatar,header:S.state.settings.profileHeader}),toast,
 onChange:data=>{S.ui.communityRequests=incomingRequestCount(data);S.ui.communityFriends=data?(data.people||[]).filter(p=>p.relationship==='accepted').length:null;refreshProfileAvatar();if(settingsPopup.isOpen)settingsPopup.refresh();},
 copyDeck:async item=>{const generation=accountGeneration,owner=cloudInfo().user?.id;if(accountLocked||!owner)throw Error('Sign in before saving a deck.');const d=sharedDeckCopy(item,uid());await commit(state=>{(item.game==='mtg'?state:state.tcg[item.game]).decks.push(d);},{enrich:false,guard:()=>{if(accountLocked||generation!==accountGeneration||cloudInfo().user?.id!==owner)throw Error('Your account changed. Please try again.');return true;}});},
 editItem:async item=>{const generation=accountGeneration;if(accountLocked)return;await navigate({game:item.game,hash:item.kind==='binder'?'#collection':item.game==='mtg'?'#deck/'+item.key.slice(('deck:'+item.game+':').length)+'/cards':'#tdeck/'+item.key.slice(('deck:'+item.game+':').length),mode:'push'});if(generation!==accountGeneration||T.game()!==item.game)return;if(item.kind==='binder')A.editBinder({dataset:{binder:item.key.slice(7)}});},
 chooseArt:kind=>(kind==='header'?headerPicker:profilePicker).open(),editProfile:()=>{community.close();S.ui.settingsTab='account';settingsPopup.open();},signIn:()=>{S.ui.settingsTab='account';S.ui.authMode='login';S.ui.authFeedback=null;settingsPopup.open();document.querySelector('#signEmail')?.focus({preventScroll:true});},
 openArt:a=>openZoom({src:a.image,alt:a.name}),
 openShared:openSharedShowcase,
 showcaseChoices:()=>{
  const result=[];
  for(const b of S.state.settings.binders||[])result.push({key:'binder:'+b.id,kind:'binder',game:b.game,title:b.title,appearance:{color:b.color,background:b.background,cover:coverImages(binderRows(b.game).filter(r=>binderMatches(r,b)),binderFavorites(b),binderRows(b.game)).map(c=>c.image)},cards:binderRows(b.game).filter(r=>binderMatches(r,b)).map(r=>({id:r.card?.id||r.entry.cardId||r.entry.printingId,name:r.entry.name,qty:r.entry.qty,image:r.image,set:r.card?.set_name||r.card?.set?.name,number:r.card?.collector_number||r.card?.set?.number,version:r.version,referenceUSD:r.card?.prices?.usd??null}))});
  for(const game of ['mtg','ptcg','ygo'])for(const d of (game==='mtg'?S.state:T.gs(game)).decks){
   const rows=game==='mtg'?[...(d.cards||[]).map(r=>({...r,zone:'main'})),...(d.side||[]).map(r=>({...r,zone:'side'}))]:['main','extra','side'].flatMap(z=>(d.zones?.[z]||[]).map(r=>({...r,zone:z})));
   result.push({key:'deck:'+game+':'+d.id,kind:'deck',game,title:d.name,format:d.format,commander:d.commander,deckSchema:1,appearance:d.boxAppearance,cards:rows.map(r=>{const c=game==='mtg'?meta(r.name):T.cardOf(game,r.cardId);return {id:c?.id||r.cardId,name:c?.name||r.name,qty:r.qty,image:cardImage(c)||c?.image,set:c?.set_name||c?.set?.name,number:c?.collector_number||c?.set?.number,zone:r.zone};})});
  }
  return result;
 }});
async function openSharedShowcase(item,profileDialog){
 const who=cloudInfo().user?.id,generation=accountGeneration;
 if(T.game()!==item.game){profileDialog?.close();if(settingsPopup.isOpen){settingsPopup.close(false);const state={...history.state};delete state.cardstashySettings;history.replaceState(state,'',location.href);}if(BROWSE_TYPES.has(S.ui.sheetCtx?.type))closeSheet(false);try{await navigate({game:item.game,hash:'#community',mode:'push'});}finally{if(profileDialog?.isConnected&&who===cloudInfo().user?.id&&!profileDialog.open)profileDialog.showModal();}}
 if(generation!==accountGeneration||who!==cloudInfo().user?.id||T.game()!==item.game)return;
 if(item.kind==='binder'){showBinder({type:'binder',game:item.game,binder:item.key,sharedItem:item,page:0});return;}
 await tcgCtx.openProven({g:item.game,key:item.key,title:item.title,sharedItem:item,rows:item.cards.map((c,i)=>({key:String(i),name:c.name,qty:c.qty,owned:0,price:c.referenceUSD})),save:async()=>{
  if(!who||accountLocked||generation!==accountGeneration||who!==cloudInfo().user?.id)throw Error('Your account changed. Please try again.');
  const deck=sharedDeckCopy(item,uid());await commit(state=>{(item.game==='mtg'?state:state.tcg[item.game]).decks.push(deck);},{enrich:false,guard:()=>{if(!who||accountLocked||generation!==accountGeneration||who!==cloudInfo().user?.id)throw Error('Your account changed.');return true;}});toast('Saved to My decks. Your copy is ready to edit.');
 }});
}
A.sharedCard=async t=>{

 const ctx=S.ui.sheetCtx,item=ctx?.sharedItem||(ctx?.type==='proven'?T.proven.spec?.sharedItem:null),c=item?.cards[Number(t.dataset.index)];
 if(!c||item.game!==T.game())return;
 const generation=accountGeneration;
 if(item.game==='mtg'){
  let printing=Object.values(S.state.printings||{}).find(p=>p.id===c.id)||Object.values(S.catalog||{}).find(p=>p.id===c.id);
  if(!printing&&c.id)try{printing=slim(await api('/cards/'+encodeURIComponent(c.id)));}catch{if(generation===accountGeneration&&S.ui.sheetCtx===ctx)toast('This printing could not load. Please try again.');return;}
  if(generation!==accountGeneration||S.ui.sheetCtx!==ctx||!$('#sheet').open)return;
  await A.card({dataset:{name:c.name},printing});
 }else await A.tCard({dataset:{id:c.id}});
};
let communityNoticeChecked=0;
const checkCommunityNotices=()=>{if(document.hidden||accountLocked||!cloudInfo().user||Date.now()-communityNoticeChecked<30000)return;communityNoticeChecked=Date.now();void community.refresh();};
window.addEventListener('focus',checkCommunityNotices);document.addEventListener('visibilitychange',checkCommunityNotices);
A.profileSource=()=>{const a=profileArt(cloudInfo().art?.avatar||community.data?.art?.avatar||S.state.settings.cardAvatar);if(a)openZoom({src:a.image,alt:a.name});else profilePicker.open();};
A.profileHeader=()=>headerPicker.open();
// Collection banner art: a pin stays until the player changes it; without one the banner
// changes every hour (collection-banner.js).
const bannerImage=(game,card)=>game==='mtg'?card?.image_uris?.art_crop||card?.card_faces?.[0]?.image_uris?.art_crop:game==='ygo'?(/^\d{1,12}$/.test(String(card?.id||''))?`https://images.ygoprodeck.com/images/cards_cropped/${card.id}.jpg`:''):artworkSources(card,true)[0];
// Deck cover: from a card inside a deck view (Collection decks in all 3 games, or a Play deck) the
// card's art becomes that deck's cover on its tile and header, art only. Play decks keep the pick in
// settings because the Play deck row on the server holds only name, format and cards.
const deckCoverTarget=ref=>{
 if(ref.play)return playView==='deck'&&econUi.edit?.id?{kind:'play',id:econUi.edit.id,name:econUi.edit.name||'this deck',set:!!S.state.settings.playDeckCovers?.[econUi.edit.id]}:null;
 if(ref.game==='mtg'&&S.ui.view==='deck'){const d=deckById(S.ui.deckId);return d?{kind:'mtg',id:d.id,name:d.name,set:!!d.coverCard}:null;}
 if(ref.game!=='mtg'&&S.ui.view==='tdeck'&&T.game()===ref.game){const d=T.gs(ref.game).decks.find(x=>x.id===S.ui.tdeckId);return d?{kind:'tcg',id:d.id,name:d.name,set:!!d.coverCard}:null;}
 return null;};
async function saveDeckCover(ref,target,image,{undo=''}={}){
 // Load the new art first so the header swaps to a ready picture, never a blank one.
 if(image&&typeof Image!=='undefined')try{const im=new Image();im.src=image;await Promise.race([im.decode(),new Promise(r=>setTimeout(r,1500))]);}catch{}
 const pick=image?{...(target.kind==='tcg'?{id:String(ref.card.id)}:{}),name:String(ref.card.name||'').slice(0,200),image:String(image).slice(0,500)}:null;
 await commit(st=>{
  if(target.kind==='play'){const next={...(st.settings.playDeckCovers||{})};if(pick)next[target.id]=pick;else delete next[target.id];st.settings.playDeckCovers=next;return;}
  const d=(target.kind==='mtg'?st.decks:st.tcg[ref.game].decks).find(x=>x.id===target.id);if(!d)return;if(pick)d.coverCard=pick;else delete d.coverCard;
 },{enrich:false,observeValue:false,...(undo?{undo}:{})});
 if(target.kind==='play')refreshPlayMenu?.();
}
// Collection decks (all 3 games): drop a card on the header for the deck art (deck-art-drag.js). The Play builder has its own drag.
attachDeckArtDrag({canDrop:()=>(S.ui.view==='deck'||S.ui.view==='tdeck')&&document.querySelector('.deck-hero')?.dataset.deckSource==='mine',
 skip:el=>!!el.closest('.pe-builder,.pe-screen'),
 onDrop:el=>safely((async()=>{const ref=await resolveActionCard(el);if(!ref)return;const target=deckCoverTarget(ref),image=bannerImage(ref.game,ref.card);
  if(!target)return;if(!/^(https:\/\/|img\/)/.test(String(image||'')))return toast('This card has no artwork to use.');
  await saveDeckCover(ref,target,image,{undo:`${ref.card.name} is the deck art.`});haptic('success');})())});
// Up to four buttons share a wrapping row: side by side, three already reach 416px, past the edge of every phone.
A.quickArtwork=()=>{if(!quickCard)return;const ref=quickCard,pinned=!ref.play&&S.state.settings.collectionBanner?.[ref.game],canPin=!ref.play&&!!bannerPin(ref.game,ref.card,bannerImage(ref.game,ref.card)),coverTarget=deckCoverTarget(ref),coverImage=bannerImage(ref.game,ref.card),canCover=!!coverTarget&&/^(https:\/\/|img\/)/.test(String(coverImage||''));openSheet(`<div class="sheet-head"><h2>Use artwork as…</h2><button class="icon" data-act="closeSheet">✕</button></div><div class="actions wrap"><button class="btn" data-act="quickArtworkAvatar">Avatar</button><button class="btn ghost" data-act="quickArtworkHeader">Profile header</button>${canCover?'<button class="btn ghost" data-act="quickArtworkDeckCover">Deck cover</button>':''}${canPin?'<button class="btn ghost" data-act="quickArtworkBanner">Collection banner</button>':''}</div>${coverTarget?.set?'<p class="artwork-banner-reset"><button class="link" data-act="quickArtworkDeckCoverReset">Use the automatic deck cover again</button></p>':''}${pinned?'<p class="artwork-banner-reset"><button class="link" data-act="quickArtworkBannerRotate">Change the banner every hour again</button></p>':''}`,{type:"artwork-actions"});A.quickArtworkAvatar=()=>profilePicker.open({card:ref.card,game:ref.game});A.quickArtworkHeader=()=>headerPicker.open({card:ref.card,game:ref.game});
 A.quickArtworkBanner=async()=>{const pin=bannerPin(ref.game,ref.card,bannerImage(ref.game,ref.card));if(!pin)return toast('This card has no artwork to use.');await commit(st=>{st.settings.collectionBanner={...(st.settings.collectionBanner||{}),[ref.game]:pin};},{enrich:false,recordDeckWork:false,observeValue:false});closeSheet();toast(`${ref.card.name} is your Collection banner.`);};
 A.quickArtworkDeckCover=async()=>{if(!canCover)return;await saveDeckCover(ref,coverTarget,coverImage);closeSheet();toast(`${ref.card.name} is the deck art.`);};
 A.quickArtworkDeckCoverReset=async()=>{if(!coverTarget)return;await saveDeckCover(ref,coverTarget,null);closeSheet();toast(`${coverTarget.name} uses its automatic cover again.`);};
 A.quickArtworkBannerRotate=async()=>{await commit(st=>{const next={...(st.settings.collectionBanner||{})};delete next[ref.game];st.settings.collectionBanner=next;},{enrich:false,recordDeckWork:false,observeValue:false});closeSheet();toast('The Collection banner changes every hour again.');};};
A.cardProfileHeader=async t=>{
const ref=await resolveActionCard(t);if(ref)headerPicker.open({card:ref.card,game:ref.game});};
A.profilePhoto=()=>profilePicker.open();
A.cardProfilePhoto=async t=>{

 const image=zoomCardOptions(t.closest?.('.cd-art-stack')?.querySelector('[data-act="zoomCard"]')||t).src;
 const ref=await resolveActionCard(t);if(ref)profilePicker.open({card:ref.card,game:ref.game,image});
};
const ownedQuantityBusy=new Set();
A.cardOwnedQty=async t=>{
  const commit=scopedCommit();
 const game=t.dataset.game,id=t.dataset.lot,delta=Number(t.dataset.delta),generation=accountGeneration;
 if(game!==T.game()||![-1,1].includes(delta)||ownedQuantityBusy.has(id))return;
 const workspace=game==='mtg'?S.state:S.state.tcg[game],lot=workspace?.collection.find(e=>e.id===id);if(!lot)return;
 ownedQuantityBusy.add(id);t.disabled=true;
 try{
  await commit(state=>adjustOwnedLot(game==='mtg'?state:state.tcg[game],id,delta),{undo:delta<0?`−1 ${lot.name}`:'',guard:state=>!!(game==='mtg'?state:state.tcg[game])?.collection.find(e=>e.id===id)});
  if(generation!==accountGeneration)return;
  const group=[...document.querySelectorAll('[data-owned-group]')].find(n=>n.dataset.ownedGroup===id);
  if(group&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)group.querySelector('.owned-pill')?.animate?.([{transform:'scale(1)'},{transform:'scale(1.035)'},{transform:'scale(1)'}],{duration:240,easing:'ease-out'});
 }finally{ownedQuantityBusy.delete(id);if(t.isConnected)t.disabled=false;}
};
A.cardOwnedDetails=async t=>{

 const game=t.dataset.game,id=t.dataset.lot,generation=accountGeneration;
 if(game!==T.game())return;const ref=await resolveActionCard(game==='mtg'?{dataset:{...t.dataset,entry:id}}:t);
 if(ref&&generation===accountGeneration)await cardQuickMenu({quickRef:{...ref,selectedLot:id,dataset:{...ref.dataset,entry:id}}});
};
A.cardWishlist=async t=>{
  const commit=scopedCommit();
 const game=t.dataset.game,name=t.dataset.name,id=t.dataset.id;if(game!==T.game())return;
 // One wishlist toggle for the card page and the hold/right-click menu, by the game's identity rule (Magic by
 // name, Pokémon and Yu-Gi-Oh! by card id). Only the wishlist changes: owned copies, decks and the screen stay put.
 const matches=w=>game==='mtg'?key(w.name)===key(name):String(w.cardId)===String(id),current=game==='mtg'?S.state:T.gs(game);
 const adding=!current.wishlist.some(matches);
 await commit(state=>{const st=game==='mtg'?state:state.tcg[game];
  st.wishlist=st.wishlist.filter(w=>!matches(w));
  if(adding)st.wishlist.push({id:uid(),name,...(game==='mtg'?{finish:'nonfoil'}:{cardId:id}),qty:1,addedAt:new Date().toISOString()});
 },{enrich:false,undo:adding?'Added to wishlist.':'Removed from wishlist.'});
};
A.cardDeckPicker=t=>{
 const game=t.dataset.game;if(game!==T.game())return;
 const decks=(game==='mtg'?S.state:T.gs(game)).decks,ctx={type:'card-deck-picker',game,id:t.dataset.id,name:t.dataset.name};
 openSheet(`<div class="sheet-head"><h2>Add to deck</h2><button class="icon" data-act="closeSheet" aria-label="Close">✕</button></div><p>${esc(ctx.name)}</p>${decks.length?`<label>Deck<select id="${game==='mtg'?'toDeck':'tToDeck'}">${options(decks.map(d=>[d.id,d.name]),game==='mtg'?S.state.activeDeck:decks.at(-1).id)}</select></label><button class="btn block" data-act="cardDeckAdd">Add to deck</button>`:`<p class="muted">Create a deck first to add this card.</p><button class="btn" data-act="go" data-to="${game==='mtg'?'#decks':'#tdecks'}">Open Decks</button>`}`,ctx);
};
A.cardDeckAdd=async()=>{

 const ctx=S.ui.sheetCtx;if(ctx?.type!=='card-deck-picker'||ctx.game!==T.game())return;
 await A[ctx.game==='mtg'?'addToDeck':'tAddToDeck']({dataset:{id:ctx.id,name:ctx.name}});
 if(S.ui.sheetCtx===ctx)A.sheetHistoryBack();
};
// Everything in the app the search bar can reach, gathered from what is already on the device.
let searchSetWarm={};
function homeAppSources(g){
 const mtg=g==='mtg',decks=(mtg?S.state:T.gs(g)).decks||[],sets=mtg?S.ui.sets.list:(T.ui(g).sets?.list||[]);
 if(!sets.length&&!searchSetWarm[g]){searchSetWarm[g]=1;setTimeout(()=>{try{mtg?loadSetIndex():tcgCtx.loadSets?.(g);}catch{}},0);}
 const year=d=>String(d||'').slice(0,4);
 const meta=[];
 for(const [k,v] of Object.entries(allCachedMeta())){
  const data=v?.data;if(!data||!(mtg?k.startsWith('mtg:'):k===g||k.startsWith(g+':')))continue;
  const fmt=mtg?k.slice(4):(k.includes(':')?k.split(':')[1]:'');
  for(const a of (data.archetypes||[]).slice(0,40)){const key=a.best||a.representative?.key;if(!key)continue;
   meta.push({title:a.name,sub:[fmt,Number.isFinite(a.share)?(a.share*100).toFixed(a.share<.1?1:0)+'% of the field':''].filter(Boolean).join(' · '),kind:'meta',act:mtg?'mtgProven':'tMetaDeck',data:mtg?{key,format:fmt}:{key,metaKey:k}});}
 }
 const N=communityState(g).data;
 return {
  decks:decks.map(d=>({title:d.name||'Untitled deck',sub:[d.commander,d.format].filter(Boolean).join(' · '),route:(mtg?'#deck/':'#tdeck/')+encodeURIComponent(d.id)})),
  sets:sets.filter(x=>!x.digital).map(x=>({title:x.name,code:x.code||x.id||'',sub:[String(x.code||'').toUpperCase(),year(x.released_at||x.releaseDate||x.date)].filter(Boolean).join(' · '),icon:mtg?x.icon:'',act:mtg?'set':'tSet',data:mtg?{code:x.code}:{id:x.id}})),
  meta,
  wiki:[],
  news:(N?.items||[]).filter(x=>x.title).map(x=>({title:x.title,sub:typeof x.source==='string'?x.source:(x.source?.name||x.sourceName||''),url:communitySlideUrl(g,x)})).filter(x=>x.url),
 };
}
function homeLocal(g,q){
 const src=homeAppSources(g),P=parseQuery(q);
 src.wiki=searchGameConcepts(g,P.core,{limit:3}).map(c=>({title:c.label,sub:c.summary?String(c.summary).slice(0,90):'',route:'#wiki/'+encodeURIComponent(c.label)}));
 const found=searchApp(q,src);
 // A deck nobody has made yet: offer to build it, the one place AI earns its spot.
 const hasDeck=found.sections.some(s=>(s.id==='deck'||s.id==='meta')&&s.items.some(i=>i.score<=2));
 const theme=P.core.replace(/\b\w/g,c=>c.toUpperCase());
 found.build=P.hint==='deck'&&!hasDeck&&P.core.length>=3?`${/^[aeiou]/i.test(theme)?'an':'a'} ${theme} deck`:null;
 found.skipCards=!!found.build;
 return found;
}
function runHomeItem(item,g){
 if(T.game()!==g)return;
 if(item.url){window.open(item.url,'_blank','noopener');return;}
 if(item.act){const fn=A[item.act];if(fn)return fn({dataset:{...item.data}});return;}
 if(item.route)return go(item.route);
}
// The search box answers questions from the app's own data: answer-search.js reads the words, the same lookups
// Ask used run here on the device, and no AI is called. What the open screen shows fills "this set / this card".
const homeAnswer={
 choices:fixChoices,
 plan(g0,q,fix={}){
  const g=gameOfLabel(fix.game)||g0,mtg=g==='mtg',sets=(mtg?S.ui.sets.list:(T.ui(g).sets?.list||[]))||[],view=S.ui.view,ctx=S.ui.sheetCtx;
  const openSet=view==='set'?sets.find(x=>String(mtg?x.code:x.id).toLowerCase()===String(mtg?S.ui.set?.code:S.ui.tsetId||T.ui(g).set?.id||'').toLowerCase()):null;
  const card=ctx?.type==='card'&&ctx.name?{name:ctx.name}:null;
  return planQuery(q,{game:g,about:answerAbout(),myDecks:(mtg?S.state.decks:T.gs(g).decks).map(d=>d.name),fix:{format:fix.format,game:gameOfLabel(fix.game)||undefined},formatLast:{mtg:S.ui.mtgMeta?.format||undefined},sets:sets.filter(x=>!x.digital).map(x=>({id:mtg?x.code:x.id,code:x.code||x.id,name:x.name})),screen:{set:openSet?{id:mtg?openSet.code:openSet.id,code:openSet.code||openSet.id,name:openSet.name}:null,card}});
 },
 run(plan){
  const tools=ensureAskTools();
  return answerFor(plan,tools,{judge:async(game,question)=>judgeAnswer(await loadRulePack(game),question,{glossary:game==='ptcg'?PTCG_GLOSSARY:game==='ygo'?YGO_GLOSSARY:[]}),wikiArticle:async(game,title)=>{const d=await readGameWikiArticle(game,title);return d?.status==='available'?d.article:null;},cardSearch:async({game,q,order,dir,limit})=>{
   if(game!=='mtg')return [];
   // null: the card database did not answer (said as that); []: it answered and nothing matched.
   const d=await api('/cards/search?'+new URLSearchParams({q:q+' game:paper',order,dir,unique:'cards'})).catch(e=>e?.status===404?{data:[]}:null);
   if(!d)return null;
   return (d?.data||[]).slice(0,limit||3).map(c=>{cacheCard(c);return {name:c.name,price:Number(c.prices?.usd)||null};});
  }});
 },
 html(a,plan){const tools=ensureAskTools();return answerMarkup(a,plan.read,{esc,preview:(s,i)=>tools.preview(s,i,{compact:s.kind==='card'})});},
 async act(el,a,plan,g){
  if(T.game()!==g&&plan.game===g)return;
  const tools=ensureAskTools();
  if(el.dataset.askShow){try{return await tools.open(JSON.parse(el.dataset.askShow));}catch{return;}}
  if(el.dataset.answerWiki)return A.wikiOpen({dataset:{game:plan.game,topic:el.dataset.answerWiki}});
  if(el.dataset.answerChoice!==undefined){const c=a.ask?.choices?.[Number(el.dataset.answerChoice)];return c?tools.open({kind:'set',game:plan.game,ref:String(c.id||c.code),label:c.name}):undefined;}
  const b=a.buttons?.[Number(el.dataset.answerButton)];if(!b)return;
  if(b.item)return tools.open(b.item);
  if(b.build)return openBuilderFor(b.build);
  if(b.judge)return A.askRules({dataset:{game:plan.game}},plan.P.raw);
  if(b.discover){if(T.game()!==plan.game&&await A.setGame({dataset:{game:plan.game}})===false)return;return A.ruleCards({dataset:{game:plan.game,discoveryKind:b.discover.kind,discoveryValue:b.discover.value}});}
  if(b.search){S.ui.db.term=b.search.q;S.ui.db.filters=b.search.order==='usd'?{sort:b.search.dir==='asc'?'usdAsc':'usd'}:{};dbInvalidate();await go('#search');if(T.game()==='mtg')return A.dbSearch();return;}
  if(b.route&&/^#wiki\//.test(b.route))return A.wikiOpen({dataset:{game:plan.game,topic:decodeURIComponent(b.route.slice(6))}});
  if(b.route)return go(b.route);
 },
};
// The Search page's own box: a typed question shows the same answer card above the results; a card name or search line searches as before.
async function answerFirst(q,run,fix={}){
 const g=T.game();let plan=null;try{plan=String(q||'').trim()?homeAnswer.plan(g,q,fix):null;}catch{}
 if(!plan||!(plan.call||plan.missing?.length)){searchAnswer.html='';searchAnswer.state=null;return run();}
 const state=searchAnswer.state={plan,a:null,g,q,run,fix};
 searchAnswer.html='<section class="answer-card is-loading" aria-live="polite"><p class="answer-say">Looking…</p></section>';render();
 const a=await Promise.resolve(homeAnswer.run(plan)).catch(()=>null);
 if(searchAnswer.state!==state)return;
 state.a=a;searchAnswer.html=a?homeAnswer.html(a,plan):'';render();
 // An answer that is still working (the deck builder making a deck) is redrawn when it finishes.
 if(a?.finish){const b=await Promise.resolve().then(()=>a.finish()).catch(()=>null);if(!b||searchAnswer.state!==state)return;state.a=b;searchAnswer.html=homeAnswer.html(b,plan);render();}
}
tcgCtx.answerFirst=answerFirst;
document.addEventListener('input',e=>{if(searchAnswer.html&&e.target.matches?.('#dbTerm,[data-input="tQ"]')){searchAnswer.html='';searchAnswer.state=null;document.querySelector('[data-search-answer]')?.remove();}});
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-search-answer] button'),st=searchAnswer.state;if(!b||!st)return;
 if(b.dataset.answerFix){const kind=b.dataset.answerFix,row=document.querySelector('[data-search-answer] .answer-fixes');if(row){row.remove();return;}
  b.closest('.answer-read').insertAdjacentHTML('afterend',`<div class="answer-choices answer-fixes">${homeAnswer.choices(st.plan,kind).map(c=>`<button type="button" class="chip" data-answer-fixed="${esc(kind)}" data-value="${esc(c)}">${esc(c)}</button>`).join('')}</div>`);return;}
 if(b.dataset.answerFixed){answerFirst(st.q,st.run,{...st.fix,[b.dataset.answerFixed]:b.dataset.value});return;}
 // An "Ask more" chip: its question goes in the box and is answered about the same deck or card.
 if(b.dataset.answerAsk){const f=document.querySelector('#dbTerm,[data-input="tQ"]');if(f)f.value=b.dataset.answerAsk;if(T.game()==='mtg')S.ui.db.term=b.dataset.answerAsk;answerFirst(b.dataset.answerAsk,()=>{},{});return;}
 if(st.a)homeAnswer.act(b,st.a,st.plan,st.g);
});
const homeSearchController=attachHomeSearch({game:T.game,lookup:homeLookup,submit:submitHome,local:homeLocal,run:runHomeItem,answer:homeAnswer,open:async(g,c)=>{
 if(T.game()!==g)return;
 if(g==='mtg'){
  if(c.oracle_text!==undefined||c.card_faces?.some(f=>f.oracle_text!==undefined))return A.card({dataset:{name:c.name},printing:c});
  const ctx={type:'card',name:c.name,searchPrintingId:c.id};
  openSheet(`<div class="sheet-head"><h2>${esc(c.name)}</h2><button class="icon" data-act="closeSheet">✕</button></div><p class="muted">Loading this printing…</p>`,ctx);
  const still=()=>S.ui.sheetCtx===ctx&&$('#sheet').open&&T.game()===g;
  try{const print=await api('/cards/'+encodeURIComponent(c.id));if(!still())return;if(print.id!==c.id||key(print.name)!==key(c.name))throw Error('The source returned a different printing. Please try again.');return A.card({dataset:{name:c.name},printing:slim({...print,full:true})});}
  catch(e){if(still())$('#sheetBody').innerHTML=`<div class="sheet-head"><h2>${esc(c.name)}</h2><button class="icon" data-act="closeSheet">✕</button></div><p class="note warn">${esc(e.message)}</p>`;}return;
 }

 return A.tCard({dataset:{id:String(c.id),game:g}});
}});
// A daily feature opens its actual printing, never a name-wide/default deck card.
A.homeDailyCard = async (t) => {

  const g = t.dataset.game, h = T.heroFor(g);
  if (S.ui.view !== "home" || T.game() !== g) return;
  if (!h || h.id !== t.dataset.id || h.date !== t.dataset.date) return heroArt(g);
  // The Card of the Day opens in the exact printing Home shows (Yu-Gi-Oh! prints one card in several rarities).
  if (g !== "mtg") { const d = g === "ygo" ? await dailyDetails(g, h).catch(() => null) : null;if (S.ui.view !== "home" || T.game() !== g) return;return A.tCard({ dataset: { id: h.id, game: g, ...(d?.printing ? { printing: d.printing } : {}) } }); }
  if (h.printing) return A.card({ dataset: { name: h.name }, printing: h.printing });
  // Existing v1 caches retained only art; its proved ID can load the exact print.
  const ctx = { type: "card", name: h.name, dailyId: h.id };
  openSheet(`<div class="sheet-head"><h2>${esc(h.name)}</h2><button class="icon" data-act="closeSheet">✕</button></div><p class="muted">Loading this printing…</p>`, ctx);
  const still = () => S.ui.sheetCtx === ctx && $("#sheet").open && S.ui.view === "home" && T.game() === g;
  try {
    const print = await api("/cards/" + encodeURIComponent(h.id));
    if (!still()) return;
    if (print.id !== h.id || key(print.name) !== key(h.name) || typeof print.set !== "string") throw Error("The card source returned a different printing. Please try again.");
    return A.card({ dataset: { name: h.name }, printing: slim({ ...print, full: true }) });
  } catch (e) {
    if (still()) $("#sheetBody").innerHTML = `<div class="sheet-head"><h2>${esc(h.name)}</h2><button class="icon" data-act="closeSheet">✕</button></div><div class="note warn">${esc(e.message)}</div>`;
  }
};

// Only update the daily art/action. Never replace value, resume, carousel, focus or scroll.
function paintHomeHero(g) {
  if (S.ui.view !== "home" || T.game() !== g) return;
  const el = $("#homeHero"), h = T.heroFor(g);
  if (!el || el.dataset.game !== g || el.dataset.dailyDate === (h?.date || "") && el.dataset.dailyId === (h?.id || "")) return;
  const template = document.createElement("template");
  template.innerHTML = T.homeHero(g, "");
  const next = template.content.firstElementChild;
  const oldArt = el.querySelector(".hh-art"), newArt = next.querySelector(".hh-art");
  if (oldArt) newArt ? oldArt.replaceWith(newArt) : oldArt.remove();
  else if (newArt) el.prepend(newArt);
  el.dataset.dailyDate = h?.date || "";
  el.dataset.dailyId = h?.id || "";
  el.classList.toggle("has-art", !!h?.art);
  el.classList.toggle("no-art", !h?.art);
  updateAmbient();
}
let heroRolloverTimer = null;
function scheduleHeroRollover() {
  clearTimeout(heroRolloverTimer);
  if (document.hidden || S.ui.view !== "home") return;
  heroRolloverTimer = setTimeout(() => heroArt(T.game()), Math.max(20, T.heroResetAt() - Date.now() + 20));
  heroRolloverTimer?.unref?.();
}
function heroArt(g) {
  const screen=navigationStamp();
  if (S.ui.view !== "home" || T.game() !== g) return;
  scheduleHeroRollover();
  paintHomeHero(g); // Clear yesterday's art even if today's provider is offline.
  paintHomeToday(g);
  return T.loadHero(g)
    .then(() => { heroRetries = 0; return navigationCurrent(screen) && (paintHomeHero(g), paintHomeToday(g)); })
    .catch(() => {
      // The daily source (Scryfall for Magic) can be briefly unavailable; the server cools down for five
      // minutes, so try again a few times while Home stays open instead of leaving it blank all day.
      if (heroRetries >= HERO_RETRY_MS.length) return;
      clearTimeout(heroRetryTimer);
      heroRetryTimer = setTimeout(() => navigationCurrent(screen) && !T.heroFor(g) && heroArt(g), HERO_RETRY_MS[heroRetries++]);
      heroRetryTimer?.unref?.();
    });
}
const HERO_RETRY_MS = [15_000, 60_000, 330_000];
let heroRetries = 0, heroRetryTimer = null;
// Home "Today": the Card of the Day above the value, sharing the header art. A new day swaps the card in place (the
// focused daily button keeps its node), then its set and real booster pack paint in.
function paintHomeToday(g) {
  if (S.ui.view !== "home" || T.game() !== g) return;
  const h = T.heroFor(g);let el = $("#homeToday");
  if (!h) return el?.remove();
  if (!el) { const at = $("#content .home-value-overview");if (!at) return;at.insertAdjacentHTML("beforebegin", T.homeToday(g));el = $("#homeToday"); }
  if (el.dataset.game !== g || el.dataset.dailyId !== h.id || el.dataset.dailyDate !== h.date) {
    const tpl = document.createElement("template");tpl.innerHTML = T.homeToday(g);const next = tpl.content.firstElementChild, old = el.querySelector(".hh-credit"), fresh = next.querySelector(".hh-credit");
    for (const attr of [...old.attributes]) old.removeAttribute(attr.name);
    for (const attr of [...fresh.attributes]) old.setAttribute(attr.name, attr.value);
    old.innerHTML = fresh.innerHTML;fresh.replaceWith(old);
    const oldPlay=el.querySelector('[data-touch-play-entry]'),freshPlay=next.querySelector('[data-touch-play-entry]'),restorePlayFocus=oldPlay&&document.activeElement===oldPlay;
    if(oldPlay&&freshPlay)freshPlay.replaceWith(oldPlay);
    for (const k of ["game", "dailyDate", "dailyId"]) el.dataset[k] = next.dataset[k];
    el.replaceChildren(...next.childNodes);delete el.dataset.painted;
    if(restorePlayFocus)oldPlay.focus({preventScroll:true});
  }
  syncDesktopPlayEntries(g);
  if (el.dataset.painted) return;el.dataset.painted = "1";
  const screen = navigationStamp(), key = h.id + "|" + h.date;
  dailyDetails(g, h).then(d => {
    if (!navigationCurrent(screen) || !el.isConnected || el.dataset.dailyId + "|" + el.dataset.dailyDate !== key || !d?.set) return;
    el.querySelector(".today-set").innerHTML = todaySetMarkup(g, d.set, { rarity: d.rarity });
    el.querySelector(".today-pack-slot").innerHTML = todayPackMarkup(g, d.set, { cardImage: d.image });
  }).catch(() => { delete el.dataset.painted; });
}
// Opening today's pack goes to the Set of the Day and opens its pack with the Card of the Day as the hit.
let homePackRequest=0;
A.homeTodayPack = async t => {
 const token=++homePackRequest,g=t.dataset.game,h=T.heroFor(g),scope=mutationScope(),origin=navigationStamp();
 if(!h||T.game()!==g)return;
 const active=()=>token===homePackRequest&&mutationCurrent(scope)&&T.game()===g;
 t.disabled=true;
 try{
  const d=await dailyDetails(g,h),set=d?.set?.pack||d?.set;
  if(!active()||!navigationCurrent(origin))return;
  if(!set)throw Error('Today’s set could not load. Try opening the pack again.');
  const featured={game:g,id:h.id,name:h.name,date:h.date,rarity:d.rarity||'',card:d.set?.pack?d.card:null};
  S.ui.packFeatured=featured;toast('Loading the set for today’s pack…');
  if(g==='mtg')await A.set({dataset:{code:set.code}});else if(g==='ygo')await A.tSetByName({dataset:{name:set.name}});else await A.tSet({dataset:{id:set.id}});
  if(!active()||S.ui.view!=='set'||S.ui.packFeatured!==featured)return;
  const screen=navigationStamp();
  if(g==='mtg'){const st=S.ui.set;if(!st.loaded||st.busy)await loadSet(st.code,{join:true});}
  else await tcgCtx.openSet(S.ui.tsetId,false,g);
  if(!active()||!navigationCurrent(screen)||S.ui.packFeatured!==featured)return;
  const st=g==='mtg'?S.ui.set:T.ui(g).set;
  if(!st.loaded||st.busy||st.error||!st.cards?.length)throw Error(st.error||'The set could not finish loading. Retry the set, then tap Open Pack.');
  await A.openSetPack();
 }catch(e){if(active()){S.ui.packFeatured=null;toast(e.message||'Could not load today’s pack. Try again.');}}
 finally{if(t.isConnected)t.disabled=false;}
};
// Suspended/mobile tabs recheck the day when foregrounded, not only on navigation.
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.ui.view === "home") heroArt(T.game()); });
window.addEventListener("focus", () => { if (S.ui.view === "home") heroArt(T.game()); });

/* ---------- rules reference ---------- */
A.rulesList = async (t) => {

  const screen=navigationStamp();
  const g = T.game(),
    R = (S.ui.rules[g] ||= { list: "", busy: false, error: "", data: {} }),
    id = t.dataset.id;
  R.list = id;
  if (R.data[id] || R.busy) return render();
  R.busy = true;
  R.error = "";
  render();
  try {
    if (g === "ygo") {
      const cards = await T.SOURCES.ygo.banlist(id),
        word = { banned: "Forbidden", limited: "Limited", semi: "Semi-Limited" };
      for (const c of cards) T.cache.ygo[c.id] = c;
      R.data[id] = cards.filter((c) => c.ban?.[id]).map((c) => ({ id: c.id, name: c.name, status: word[c.ban[id]], image: c.image }));
    } else {
      const rows = [];
      let path = "/cards/search?" + new URLSearchParams({ q: `banned:${id} or restricted:${id}`, unique: "cards", order: "name" });
      for (let page = 0; path && page < 5; page++) {
        const d = await api(path).catch((e) => (/didn’t match|No cards/i.test(e.message) ? { data: [] } : Promise.reject(e)));
        for (const c of d.data || []) {
          cacheCard(c);
          rows.push({ name: c.name, status: c.legalities?.[id] === "restricted" ? "Restricted" : "Banned", image: c.image_uris?.art_crop || c.card_faces?.[0]?.image_uris?.art_crop || "" });
        }
        path = d.has_more && d.next_page ? new URL(d.next_page).pathname + new URL(d.next_page).search : null;
      }
      R.data[id] = rows;
    }
  } catch (e) {
    R.error = "Couldn’t load the list: " + e.message;
  } finally {
    R.busy = false;
    if(navigationCurrent(screen))render();
  }
};

/* ---------- card page tabs ---------- */
A.ruleHint = showRuleHint;
A.ruleCards = async button => {
 const {game,discoveryKind,discoveryValue}=button.dataset,spec=cardDiscoverySpec(game,discoveryKind,discoveryValue);
 if(!spec||T.game()!==game)return toast('Reopen this card in its game before searching.');
 const source=sheetSnapshot();dismissRuleHint();closeSheet(false);
 if(source){routeTrail.push(source);if(routeTrail.length>12)routeTrail.shift();}
 if(game==='mtg'){
  S.ui.db.term=spec.q;S.ui.db.filters={};dbInvalidate();await go('#search');
  if(T.game()===game)return A.dbSearch();
 }else{
  T.invalidateTcgSearch(game,true);const U=T.ui(game).search;
  Object.assign(U,{q:'',f:spec.filters,own:'',maxPrice:'',sort:game==='ygo'?'name':'new',discoveryNote:''});
  if(spec.loadedAbility||spec.loadedText){
   const key=(spec.loadedAbility||spec.loadedText).toLocaleLowerCase();
   const cards=Object.values(T.cache[game]).filter(c=>!c.brief&&(spec.loadedAbility?c.abilities?.some(a=>a.name?.toLocaleLowerCase()===key):ruleCardContext(game,c).text.toLocaleLowerCase().includes(key)));
   Object.assign(U,{results:cards,ran:true,total:cards.length,more:false,busy:false,error:'',discoveryNote:`${spec.label}. Loaded card data only; this is not a complete catalogue search. Shared text or an Ability name does not prove the same effect or a working combo.`});
  }
  await go('#search');if(T.game()===game&&!spec.loadedAbility&&!spec.loadedText)return A.tSearch();
 }
};

A.wikiOpen=async(t={dataset:{}})=>{const game=t.dataset?.game||T.game(),topic=t.dataset?.topic||t.dataset?.wikiTopic||'',account=accountGeneration;if(!GAMES[game])return;if($('#sheet').open)closeSheet();closeAsk();if(T.game()!==game)await switchGame(game);if(account!==accountGeneration||accountLocked||T.game()!==game)return;await go('#wiki'+(topic?'/'+encodeURIComponent(topic):''));};
A.mtgWikiOpen=A.wikiOpen;
A.wikiCard=async t=>{const done=busy(t,'Opening card…');try{return await wikiCardHandoff.open({set:t.dataset.cardSet,number:t.dataset.cardNumber,lang:t.dataset.cardLang});}finally{done();}};
A.mtgWikiPick=t=>currentWikiPage().lookup(t.dataset.wikiTopic);
A.mtgWikiHome=()=>currentWikiPage().home();
A.wikiCards=async t=>{const q=t.dataset.wikiQuery,account=accountGeneration;if(T.game()!=='mtg'||typeof q!=='string'||!q.trim()||q.length>300||/[\u0000-\u001f\u007f]/.test(q))return;S.ui.db.term=q;S.ui.db.filters={};dbInvalidate();const opened=await go('#search');if(opened&&account===accountGeneration&&!accountLocked&&T.game()==='mtg'&&S.ui.view==='search')return A.dbSearch();};
A.mtgWikiRetry=()=>currentWikiPage().retry();
A.mtgWikiDailyRetry=()=>currentWikiPage().daily(true);
A.mtgWikiCancel=()=>currentWikiPage().cancelLookup();
A.cardTab = async (t) => {
  const commit=scopedCommit();
  const ctx = S.ui.sheetCtx;
  if (!["card","tcard"].includes(ctx?.type) || !["overview","meta","guide","prices","get","rulings","legal","trade"].includes(t.dataset.tab)) return;
  ctx.tab = ["legal","rulings"].includes(t.dataset.tab) ? "guide" : t.dataset.tab; // Rules & legality live in the Play guide
  for (const b of $$("#sheetBody .cs-tabs [data-tab]")) {
    const on = b.dataset.tab === ctx.tab;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on);
    b.tabIndex = on ? 0 : -1;
  }
  // Set progress, quick price and badges belong to Overview; the other tabs open on their own content.
  for (const el of $$("#sheetBody [data-overview-only]")) el.hidden = ctx.tab !== "overview";
  for (const p of $$("#sheetBody .cs-panel")) {
    p.hidden = p.dataset.tab !== ctx.tab;
    if (!p.hidden) { p.classList.remove("tab-enter"); void p.offsetWidth; p.classList.add("tab-enter"); }
  }
  // The Trade tab is built on demand (it reads your whole collection), so draw it now.
  if(ctx.tab=== "trade" && ctx.type=== "tcard"){await T.loadTradeCards(ctx.game);if(S.ui.sheetCtx!==ctx)return;refreshSheet();}
  if (ctx.tab === "trade" && !$('#sheetBody .cs-panel[data-tab="trade"]')) refreshSheet();
  // The Play guide looks up cards that pair well the first time it's opened.
  if (ctx.tab === "guide") {
    if (ctx.type === "card") mtgGuideLoad(meta(ctx.name));
    else if (ctx.type === "tcard") tcgCtx.guideLoad?.(ctx.game, contextTcgCard(ctx.game, ctx.id, ctx));
  }
  // Keep the reader’s vertical place when switching pills; the bar stays sticky.
  if(ctx.tab === "prices" && ["card","tcard"].includes(ctx.type)){
    const g=ctx.type === "card"?"mtg":ctx.game,c=ctx.type === "card"?ctx.print||meta(ctx.name):contextTcgCard(g,ctx.id,ctx);
    await commit(s=>recordQuote(s,quoteModel(g,c,selectedFinish(g,c,ctx.priceFinish),ctx.priceEdition,ctx.priceYgoEdition)),{rerender:false,enrich:false});
    if(S.ui.sheetCtx === ctx)refreshSheet();
  }
  sheetScrolled();
  // Official rulings (inside the Play guide) load the first time it opens.
  if (ctx.tab === "guide" && ctx.type === "card" && !ctx.rulings) {
    const c = ctx.print || meta(ctx.name);
    try {
      const r = await api("/cards/" + encodeURIComponent(c.id) + "/rulings");
      ctx.rulings = r.data || [];
    } catch {
      ctx.rulings = [];
    }
    if (S.ui.sheetCtx === ctx) refreshSheet();
  }
};
const jumpToCardPrices = createDetailJump({
  getContext:()=>S.ui.sheetCtx,identityOf:detailContextIdentity,isOpen:()=>$("#sheet").open,getBody:()=>$("#sheetBody"),
  showPrices:()=>A.cardTab({dataset:{tab:"prices"}}),refreshOffsets:sheetScrolled,
  reducedMotion:()=>!!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
});
A.cardFinishPreview = t => {
  const ctx=S.ui.sheetCtx;
  if(!["card","tcard"].includes(ctx?.type))return;
  const game=ctx.type==="card"?"mtg":ctx.game;
  const card=game==="mtg"?ctx.print||meta(ctx.name):contextTcgCard(game,ctx.id,ctx);
  if(game!==t.dataset.game||String(card?.id)!==String(t.dataset.cardId))return;
  if(!selectPreviewFinish(game,card,ctx,t.dataset.finish))return;
  if(game==='mtg'&&ctx.ownedDetail&&ctx.priceFinish!==magicOwnedDetail(S.state,ctx.entryId).finish){ctx.entryId='';delete ctx.entry;delete ctx.ownedDetail;delete ctx.condition;delete ctx.language;}
  // Reuse this same context for prices, enlargement and the explicit Add form.
  holdChipInPlace(t,()=>refreshSheet(),()=>$$("#sheetBody [data-act=cardFinishPreview]").find(b=>b.dataset.finish===ctx.priceFinish));
};
// A chip tapped inside the card sheet rebuilds it; keep the tapped chip at the same spot on screen so the
// page never jumps under the finger.
function holdChipInPlace(chip,rebuild,findAgain){
  const before=chip?.getBoundingClientRect?.().top;
  rebuild();
  const again=findAgain(),body=globalThis.document?.querySelector?.("#sheetBody");
  again?.focus({preventScroll:true});
  if(body&&again&&Number.isFinite(before))body.scrollTop+=again.getBoundingClientRect().top-before;
}
// Yu-Gi-Oh! rarity chip: selects a printing of that rarity through the Printing & rarity selection.
A.ygoPickRarity = t => {
  const ctx=S.ui.sheetCtx;
  if(ctx?.type!=="tcard"||ctx.game!=="ygo"||String(ctx.id)!==String(t.dataset.cardId)||!t.dataset.edition)return;
  ctx.priceEdition=t.dataset.edition;ctx.priceYgoEdition="";ctx.ygoPrintingExplicit=true;ctx.ygoEditionExplicit=false;delete ctx.ygoPriceDefault;
  holdChipInPlace(t,()=>refreshSheet(),()=>$$("#sheetBody [data-act=ygoPickRarity]").find(b=>b.getAttribute("aria-pressed")==="true"));
};
A.cardPriceJump = t => {
  const ctx = S.ui.sheetCtx;
  if (!["card","tcard"].includes(ctx?.type)) return;
  if (t.dataset.finish) {
    const g=ctx.type==="card"?"mtg":ctx.game,c=ctx.type==="card"?ctx.print||meta(ctx.name):contextTcgCard(g,ctx.id,ctx);
    ctx.priceFinish=selectedFinish(g,c,t.dataset.finish);
    if(g==='mtg'&&ctx.ownedDetail&&ctx.priceFinish!==magicOwnedDetail(S.state,ctx.entryId).finish){ctx.entryId='';delete ctx.entry;delete ctx.ownedDetail;delete ctx.condition;delete ctx.language;}
    if(ctx.setId && g === "ptcg")ctx.setVariant=ctx.priceFinish;
  }
  return jumpToCardPrices(t.dataset.target);
};
// Automatic-activation card tabs: range/finish buttons use ordinary pressed-button semantics.
document.addEventListener("keydown", e => {
  const tab=e.target.closest?.('.cs-tabs [role="tab"]');
  if (!tab || !$("#sheetBody").contains(tab)) return;
  const tabs=$$("#sheetBody .cs-tabs [role=tab]"), index=detailTabKey(e.key,tabs.indexOf(tab),tabs.length);
  if (index===null) return;
  e.preventDefault();tabs[index].focus({preventScroll:true});tabs[index].scrollIntoView?.({block:"nearest",inline:"nearest",behavior:"auto"});
  const next=tabs[index],action=next.dataset.act;
  if(action==='amTab'){A.amTab(next);$("#sheetBody").querySelector(`[data-act="amTab"][data-tab="${next.dataset.tab}"]`)?.focus({preventScroll:true});}
  else safely(A.cardTab(next));
});
const resizeCardSheet=()=>{if(["card","tcard","buy","market"].includes(S.ui.sheetCtx?.type))sheetScrolled();};
globalThis.addEventListener?.("resize",resizeCardSheet,{passive:true});
globalThis.visualViewport?.addEventListener?.("resize",resizeCardSheet,{passive:true});
A.priceSource = (t) => {
  const ctx = S.ui.sheetCtx;
  if (!ctx) return;
  ctx.source = t.dataset.src;
  refreshSheet();
};

/* ---------- buy this card ---------- */
let buyRequestToken = 0;
A.buyCard = async (t) => {
  const commit=scopedCommit();
  const screen=navigationStamp(),request=++buyRequestToken,origin=S.ui.sheetCtx,originGame=T.game(),originRoute=location.hash;
  let back = S.ui.sheetCtx?.type === "card" && $("#sheet").open ? S.ui.sheetCtx : null;
  const backScroll = back ? $("#sheetBody").scrollTop : 0;
  let print;
  if(t.dataset.lot){
    let owned=magicOwnedDetail(S.state,t.dataset.lot,t.dataset.name),identity=owned.identity;
    if(owned.status==='loading'){
      try{owned=magicOwnedDetail(S.state,t.dataset.lot,t.dataset.name,await api('/cards/'+encodeURIComponent(owned.identity.printingId)));}
      catch(e){if(navigationCurrent(screen)&&request===buyRequestToken&&S.ui.sheetCtx===origin&&T.game()===originGame&&location.hash===originRoute)toast(e.message||'Could not load your exact saved printing. Try again.');return;}
    }
    if(!navigationCurrent(screen)||request!==buyRequestToken||S.ui.sheetCtx!==origin||T.game()!==originGame||location.hash!==originRoute)return;
    if(owned.status!=='ready'||!magicOwnedCurrent(S.state,identity)){toast(owned.reason||'This saved copy changed. Reopen it from your collection.');return;}
    print=owned.card;back=magicOwnedContext(owned);
  }
  else if (back) {
    print = t.dataset.i !== undefined && back.prints ? back.prints[Number(t.dataset.i)] : back.print || meta(back.name);
  } else {
    const c = meta(t.dataset.name) || (await resolve(t.dataset.name, true));
    back = { type: "card", name: c.name, deckId: t.dataset.deck || null };
    print = c;
  }
  const fromPrints = back.prints && back.prints.includes(print);
  const ctx = { type: "buy", entryId: back.entryId, ownedDetail:back.ownedDetail, name: back.name, deckId: back.deckId, print, finish: selectedFinish("mtg",print,t.dataset.lot?back.priceFinish:t.dataset.finish || back.priceFinish), condition:back.condition,language:back.language, asOf: fromPrints ? back.pricesAt : print?.checkedAt, back, backScroll };
  const still=()=>navigationCurrent(screen)&&request===buyRequestToken&&S.ui.sheetCtx===origin&&T.game()===originGame&&location.hash===originRoute&&(!back.ownedDetail||magicOwnedCurrent(S.state,back.ownedDetail));
  if(!still())return;
  const saved=await commit(s=>recordQuote(s,quoteModel("mtg",print,ctx.finish)),{rerender:false,enrich:false,observeValue:false,recordDeckWork:false,guard:still});
  if(saved===false||!still())return;
  openSheet(V.buySheet(ctx), ctx);
};
// Card sheet purchase actions reveal the matched sellers without opening a store.
const sheetPrint = () => { const ctx = S.ui.sheetCtx; return ctx?.type === "card" ? ctx.print || meta(ctx.name) : null; };
A.buyDirect = t => A.cardPriceJump({dataset:{target:"sellers",finish:t.dataset.finish}});
// Press and hold a price: the player's own price for this printing and finish. Saved with their
// data, shown only to them, and only counted where no store prices the card.
A.myPriceSet = async (t) => {
  const commit=scopedCommit();
  const print = sheetPrint();
  if (!print) return;
  const finish = t.dataset.finish || "nonfoil", k = myPriceKey(print, finish), cur = S.state.myPrices?.[k]?.price;
  const label = { nonfoil: "", foil: " (foil)", etched: " (etched)" }[finish] || "";
  const v = await askText(`Your price for ${print.name}${label}. Only you see it; leave empty to remove.`, cur != null ? String(cur) : "", { title: "Set your price" });
  if (v === null) return;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  if (v.trim() && !(n >= 0 && Number.isFinite(n))) return toast("Enter a price like 12.50");
  await commit((s) => {
    s.myPrices ||= {};
    if (v.trim()) s.myPrices[k] = { price: Math.round(n * 100) / 100, name: print.name, set: print.set, number: print.collector_number, finish, at: new Date().toISOString() };
    else delete s.myPrices[k];
  }, { rerender: false, enrich: false });
  useMyPrices(S.state.myPrices);
  toast(v.trim() ? `Your price saved: ${usd(Math.round(n * 100) / 100)}` : "Your price removed");
  refreshSheet();
};
// Pokémon / Yu-Gi-Oh! reuse the same selected-version seller jump as Magic.
A.tBuyDirect = t => {
  const ctx=S.ui.sheetCtx;
  if(ctx?.type!=="tcard"||ctx.game!==t.dataset.game||ctx.id!==t.dataset.id)return;
  return A.cardPriceJump({dataset:{target:"sellers",finish:t.dataset.finish}});
};
A.tMyPriceSet = async (t) => {
  const commit=scopedCommit();
  const ctx = S.ui.sheetCtx, g = t.dataset.game;
  if(ctx?.type !== "tcard" || ctx.game !== g || String(ctx.id) !== String(t.dataset.id))return;
  const c = contextTcgCard(g,t.dataset.id,ctx);
  if (!c) return;
  const identity = detailContextIdentity(ctx), k = myPriceKey(c,"nonfoil",ctx);
  if(!k)return toast("Choose a verified printing before recording its private value.");
  const cur = S.state.myPrices?.[k]?.price;
  const selected = quoteModel(g,c,selectedFinish(g,c,ctx.priceFinish),ctx.priceEdition,ctx.priceYgoEdition);
  const v = await askText(`Your price for ${c.name}${c.setContext?" · "+c.setContext.name+" · "+(selected?.label||"Selected version"):""}. Only you see it; leave empty to remove.`, cur != null ? String(cur) : "", { title: "Set your price" });
  if (v === null || S.ui.sheetCtx !== ctx || detailContextIdentity(ctx) !== identity || myPriceKey(contextTcgCard(g,t.dataset.id,ctx),"nonfoil",ctx) !== k) return;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  if (v.trim() && !(n >= 0 && Number.isFinite(n))) return toast("Enter a price like 12.50");
  await commit((s) => {
    s.myPrices ||= {};
    if (v.trim()) s.myPrices[k] = { price: Math.round(n * 100) / 100, name: c.name, game: g, ...(c.setContext?{releaseId:c.setContext.releaseId,printing:selected?.edition||"",rarity:selected?.rarity||"",finish:selected?.finish||"",edition:selected?.selectedEdition||""}:{}), at: new Date().toISOString() };
    else delete s.myPrices[k];
  }, { rerender: false, enrich: false });
  useMyPrices(S.state.myPrices);
  toast(v.trim() ? `Your price saved: ${usd(Math.round(n * 100) / 100)}` : "Your price removed");
  refreshSheet();
};
A.buyFinish = async (t) => {
  const commit=scopedCommit();
  const ctx = S.ui.sheetCtx;
  if (ctx?.type !== "buy") return;
  ctx.finish = selectedFinish("mtg",ctx.print,t.dataset.finish);
  if(ctx.entryId){const owned=magicOwnedDetail(S.state,ctx.entryId);if(owned.status!=='ready'||ctx.finish!==owned.finish){ctx.entryId='';delete ctx.ownedDetail;delete ctx.condition;delete ctx.language;}}
  await commit(s=>recordQuote(s,quoteModel("mtg",ctx.print,ctx.finish)),{rerender:false,enrich:false});
  if(S.ui.sheetCtx === ctx) refreshSheet();
};
function backToCard(scrollTo) {
  const ctx = S.ui.sheetCtx;
  if (ctx?.type !== "buy") return;
  const back = ctx.back,
    c = back.print || (back.ownedDetail ? null : meta(back.name));
  if(back.ownedDetail&&(!c||!magicOwnedCurrent(S.state,back.ownedDetail))){back.print=null;openSheet(magicOwnedNotice(back),back,ctx.backScroll);return;}
  if (!c) return closeSheet();
  openSheet(V.cardSheet(c, back), back, ctx.backScroll);
  if (!back.prints) loadCardExtras(back);
  if (scrollTo) $(scrollTo, $("#sheetBody"))?.scrollIntoView({ behavior: "smooth", block: "start" });
}
A.buyBack = () => backToCard();
A.buyCompare = () => {
  const ctx = S.ui.sheetCtx;
  if (ctx?.back) ctx.back.tab = "overview";
  backToCard(".card-printing-preview");
};

/* ---------- deck review ---------- */
A.deckReview = () => {
  const d = currentDeck();
  if (d) openSheet(V.deckReviewSheet(d), { type: "review", deckId: d.id });
};

A.compareOpen = () => openSheet(V.compareSheet(), { type: "compare" });
A.compareFrom = (t) => {
  S.ui.compare = [meta(t.dataset.name), null];
  A.compareOpen();
};
A.compareReset = () => {
  S.ui.compare = [null, null];
  A.compareOpen();
};
A.compareLookup = async (t) => {

  const i = Number(t.dataset.i),
    v = $("#cmp" + i)?.value.trim();
  if (!v) return;
  const done = busy(t);
  try {
    S.ui.compare[i] = await resolve(v, true);
    A.compareOpen();
  } finally {
    done();
  }
};
A.compareSwap = async () => {
  const commit=scopedCommit();
  const [a, b] = S.ui.compare,
    d = currentDeck();
  if (!a || !b || !d) return;
  if (key(a.name) === key(d.commander)) return toast("Change commanders by starting a new deck.");
  await commit(
    (s) => {
      const i = s.decks.findIndex((x) => x.id === d.id);
      let deck = withSnapshot(s.decks[i], "Before swapping " + a.name);
      deck = mergeDeckCard(mergeDeckCard(deck, a.name, -1), b.name, 1);
      s.decks[i] = deck;
    },
    { msg: `Swapped ${a.name} → ${b.name}. Compare in Versions.` },
  );
  closeSheet();
};

A.printings = async (t) => {

  const c = meta(t.dataset.name);
  if (!c?.oracle_id) return;
  const box = $("#printings");
  box.innerHTML = '<p class="muted small">Loading printings…</p>';
  try {
    const d = await api("/cards/search?" + new URLSearchParams({ q: "oracleid:" + c.oracle_id + " game:paper", unique: "prints", order: "usd", dir: "asc" }));
    const prints = d.data.filter((p) => p.prices && (p.prices.usd || p.prices.usd_foil || p.prices.usd_etched)).slice(0, 30);
    S.ui.prints = prints;
    const chosen = S.state.priceChoices?.[key(c.name)];
    box.innerHTML = `<p class="muted small">Cheapest first. Pick one to use its price for shopping totals.</p><div class="list compact">${prints
      .map((p, i) =>
        ["nonfoil", "foil", "etched"]
          .filter((f) => cardPrice(p, f) !== null)
          .map((f) => `<button class="mini-row ${chosen?.id === p.id && chosen?.finish === f ? "on" : ""}" data-act="choosePrint" data-i="${i}" data-finish="${f}" data-name="${esc(c.name)}"><span class="ellip">${esc(p.set_name)} <span class="muted small">${esc(p.set.toUpperCase())} #${esc(p.collector_number)} · ${f}</span></span><b>${usd(cardPrice(p, f))}</b></button>`)
          .join(""),
      )
      .join("") || '<p class="muted small">No priced printings.</p>'}</div>${chosen ? `<button class="link small" data-act="clearPrint" data-name="${esc(c.name)}">Use default price again</button>` : ""}`;
  } catch (e) {
    box.innerHTML = `<div class="note warn">${esc(e.message)}</div>`;
  }
};
A.choosePrint = async (t) => {
  const commit=scopedCommit();
  const p = (S.ui.sheetCtx?.prints || S.ui.prints)?.[Number(t.dataset.i)],
    f = t.dataset.finish,
    name = t.dataset.name;
  if (!p) return;
  await commit((s) => {
    s.priceChoices = s.priceChoices || {};
    s.priceChoices[key(name)] = { price: cardPrice(p, f), finish: f, set: p.set, setName: p.set_name, cn: p.collector_number, label: `${p.set.toUpperCase()} #${p.collector_number} · ${f}`, id: p.id, checkedAt: new Date().toISOString() };
  }, { msg: "Using that printing’s price. Ownership unchanged." });
};
A.clearPrint = async (t) => {
  const commit=scopedCommit();
  await commit((s) => {
    if (s.priceChoices) delete s.priceChoices[key(t.dataset.name)];
  });
};

A.wish = async (t) => {
  const commit=scopedCommit();
  const name = t.dataset.name,
    own = inventory(S.state.collection, name, S.state.decks).available;
  await commit((s) => {
    const w = s.wishlist.find((x) => key(x.name) === key(name));
    if (w) w.qty = Math.max(w.qty, own) + 1;
    else s.wishlist.push({ id: uid(), name, qty: own + 1, finish: "nonfoil" });
  }, { msg: "Added to wishlist." });
};

A.addToDeck = async (t) => {
  const commit=scopedCommit();
  const id = t.dataset.deck || $("#toDeck")?.value,
    d = deckById(id),
    name = t.dataset.name;
  if (!d) return;
  await commit((s) => {
    const i = s.decks.findIndex((x) => x.id === id);
    s.decks[i] = mergeDeckCard(s.decks[i], name, 1);
  }, { msg: `Added to ${d.name}.` });
};

/* =========================================================
   Add / edit a physical card
   ========================================================= */

function addSheet(entry = null, preset = {}) {
  const lookup = entry ? (entry.printingVerified && S.state.printings?.[entry.printingId]) || meta(entry.name) : preset.card || null;
  S.ui.sheetCtx = { type: "add", entry, lookup };
  openSheet(
    `<div class="sheet-head"><h2>${entry ? "Edit card" : "Add to collection"}</h2><button class="icon" data-act="closeSheet">✕</button></div>
    ${entry ? "" : segmented("addMode", "one", [["one", "One card"], ["list", "Paste or upload a list"]])}
    <div class="searchbar"><input id="addName" value="${esc(entry?.name || lookup?.name || preset.name || "")}" placeholder="Card name, e.g. Sol Ring" data-enter="addLookup" autocomplete="off" aria-label="Card name"><button class="btn ghost" data-act="addLookup">Look up</button></div>
    <div id="addPreview">${lookup ? addPreview(lookup) : '<p class="muted small">Look up the card, check the picture, then save.</p>'}</div>
    <div class="grid2">
      <label>Copies<input id="addQty" type="number" min="1" max="100000" value="${entry?.qty || preset.qty || 1}"></label>
      <label>Finish<select id="addFinish">${options([["nonfoil", "Nonfoil"], ["foil", "Foil"], ["etched", "Etched"]], entry?.finish || preset.finish || "nonfoil")}</select></label>
      <label>Condition<select id="addCondition" aria-label="Condition">${options(["Near Mint", "Lightly Played", "Moderately Played", "Heavily Played", "Damaged"].map((x) => [x, x]), entry?.condition || "Near Mint")}</select></label>
      <label>Language<select id="addLanguage">${options([["en", "English"], ["ja", "Japanese"], ["de", "German"], ["fr", "French"], ["es", "Spanish"], ["it", "Italian"], ["pt", "Portuguese"], ["ru", "Russian"], ["ko", "Korean"], ["zhs", "Chinese (S)"], ["zht", "Chinese (T)"]], entry?.language || "en")}</select></label>
      ${locationPicker(S.state,"mtg","addLocation",entry ? entry.location || "" : preset.location ?? null)}
    </div>
    <details class="more" ${entry?.set || preset.set ? "open" : ""}><summary>Exact printing (optional)</summary><div class="grid2"><label>Set code<input id="addSet" placeholder="e.g. CMM" value="${esc(entry?.set || preset.set || "")}"></label><label>Collector #<input id="addNumber" value="${esc(entry?.collectorNumber || preset.number || "")}"></label></div><p class="muted small">Leave blank if unsure — CardStashy never guesses an edition.</p></details>
    <section id="conditionPricePreview" class="condition-price-preview" role="status" aria-label="Selected condition value"></section>
    <details class="more" open><summary>Custom value (optional)</summary><label>Your value per copy (USD, optional)<input id="lotManualValue" type="number" min="0" step="0.01" value="${Number.isFinite(entry?.manualValue)?entry.manualValue:''}" placeholder="Enter custom value (optional)" aria-describedby="lotManualHelp"></label><p class="foot" id="lotManualHelp">Your custom value is used for your collection total. Clear it to use the source value. Played or damaged copies without a quote or custom value are excluded from totals.</p></details>
    <p id="addError" class="error" role="alert"></p>
    <div class="actions"><button class="btn" data-act="addSave" ${lookup ? "" : "disabled"} id="addSaveBtn">${entry ? "Save changes" : "Add to collection"}</button><button class="link small" data-act="addSaveRaw">Save without lookup</button>${entry ? `<button class="link small danger" data-act="addDelete">Delete</button>` : ""}</div>`,
    S.ui.sheetCtx,
  );
}
const addPreview = (c) =>
  `<div class="add-preview">${img(cardImage(c, "small") || cardImage(c), c.name, "card-img")}<div><b>${esc(c.name)}</b><p class="muted small">${esc(typeText(c))}</p><p class="small">Reference ${usd(cardPrice(c))} · ${esc((c.set || "").toUpperCase())}</p></div></div>`;

A.addCard = () => addSheet();
A.addMode = (t) => (t.dataset.id === "list" ? importCollectionSheet() : addSheet());
A.editLot = (t) => addSheet(S.state.collection.find((e) => e.id === t.dataset.id));
A.own = async (t) => {

  const ctx = S.ui.sheetCtx,
    name = t.dataset.name,
    d = ctx?.deckId ? deckById(ctx.deckId) : null,
    row = d ? V.rowsFor(d).find((r) => key(r.name) === key(name)) : null,
    // The printing being looked at (card details or Buy sheet), so the copy is saved as that edition.
    print = ctx?.print && key(ctx.print.name) === key(name) ? ctx.print : null;
  addSheet(null, { card: print || meta(name), name, qty: row?.missing || 1, set: print?.set?.toUpperCase(), number: print?.collector_number, finish: ctx?.type === "buy" ? ctx.finish : print && ctx?.priceFinish ? selectedFinish("mtg",print,ctx.priceFinish) : null });
};
A.addLookup = async () => {

  const ctx = S.ui.sheetCtx;
  if(ctx?.type !== "add")return;
  const name = $("#addName").value.trim();
  if (!name) return;
  $("#addError").textContent = "";
  $("#addPreview").innerHTML = '<p class="muted small">Looking up…</p>';
  if($("#lotManualValue"))$("#lotManualValue").value="";
  try {
    const c = await resolve(name, true);
    if(S.ui.sheetCtx !== ctx)return;
    if(ctx.lookup && key(ctx.lookup.name) !== key(c.name)){ $("#addSet").value=""; $("#addNumber").value=""; }
    ctx.lookup = c;
    $("#addName").value = c.name;
    $("#addPreview").innerHTML = addPreview(c);
    $("#addSaveBtn").disabled = false;
    refreshConditionPrice();
  } catch (e) {
    if(S.ui.sheetCtx !== ctx)return;
    ctx.lookup = null;
    $("#addPreview").innerHTML = "";
    $("#addError").textContent = e.message;
    $("#addSaveBtn").disabled = true;
    refreshConditionPrice();
  }
};
A.addSave = () => saveLot(false);
A.addSaveRaw = () => saveLot(true);
A.addDelete = async () => {
  const commit=scopedCommit();
  const e = S.ui.sheetCtx?.entry;
  if (!e || !await ask(`Delete ${e.qty}× ${e.name} from your collection?`)) return;
  await commit((s) => (s.collection = s.collection.filter((x) => x.id !== e.id)), { msg: "Removed from collection." });
  closeSheet();
};

async function saveLot(unverified) {
  const commit=scopedCommit(),scope=mutationScope();
  const ctx = S.ui.sheetCtx,
    editing = ctx?.entry,
    name = unverified ? $("#addName").value.trim() : ctx?.lookup?.name,
    err = $("#addError");
  if (!name) return (err.textContent = "Look up or type a card name first.");
  const qty = Number($("#addQty").value);
  if (!Number.isInteger(qty) || qty < 1 || qty > 100000) return (err.textContent = "Copies must be a whole number from 1 to 100000.");
  const rawValue=$("#lotManualValue")?.value||"",manualValue=rawValue===""?null:Number(rawValue);
  if(manualValue!==null&&(!Number.isFinite(manualValue)||manualValue<0))return(err.textContent="Enter a non-negative value or leave it blank.");
  const e = {
    ...(editing || {}),
    manualValue,manualValueCondition:conditionName($("#addCondition").value),
    id: editing?.id || uid(),
    name,
    qty,
    set: $("#addSet").value.trim(),
    collectorNumber: $("#addNumber").value.trim(),
    finish: $("#addFinish").value,
    language: $("#addLanguage").value,
    condition: $("#addCondition").value,
    location: $("#addLocation").value.trim(),
    reserved: Math.min(editing?.reserved || 0, qty),
    printingId: null,
    printingVerified: false,
    raw: editing?.raw || {},
  };
  delete e.lookupFailed;
  const createBinder=$("#addLocationPicker")?.value === "binder:new";
  const done = busy($("#addSaveBtn"), "Saving…");
  try {
    if (!unverified && e.set && e.collectorNumber) {
      const c = await verifyPhysical(e);
      if(!mutationCurrent(scope)||S.ui.sheetCtx!==ctx)return;
      if (key(c.name) !== key(name)) throw Error(`That set and number is ${c.name}, not ${name}.`);
      Object.assign(e, verifiedLot(e, c));
    } else if (!unverified) e.nameVerified = true;
    await commit(
      (s) => {
        e.location=rememberLocation(s,"mtg",e.location,{createBinder});
        s.collection = editing ? s.collection.map((x) => (x.id === e.id ? e : x)) : [...s.collection, e];
        s.example = false;
        s.printings = { ...s.printings, ...(S.pendingPrintings || {}) };
      },
      { msg: editing ? "Saved." : `${qty}× ${name} added.`,guard:()=>mutationCurrent(scope)&&S.ui.sheetCtx===ctx },
    );
    if(!mutationCurrent(scope)||S.ui.sheetCtx!==ctx)return;
    S.pendingPrintings = null;
    closeSheet();
  } catch (x) {
    err.textContent = x.message;
  } finally {
    done();
  }
}

let setsIndex = null;
function verifiedLot(e, c) {
  if (e.name && key(e.name) !== key(c.name)) throw Error("That printing is " + c.name + "; check the name.");
  if (e.set && e.set.toLowerCase() !== c.set.toLowerCase()) throw Error("Printing ID and set disagree.");
  if (e.collectorNumber && String(e.collectorNumber) !== String(c.collector_number)) throw Error("Printing ID and collector number disagree.");
  if (e.finish && Array.isArray(c.finishes) && !c.finishes.includes(e.finish)) throw Error(`This printing doesn’t come in ${e.finish}.`);
  const copy = slim({ ...c, checkedAt: c.checkedAt || new Date().toISOString() });
  S.pendingPrintings = { ...(S.pendingPrintings || {}), [c.id]: copy };
  if (!meta(c.name)) cacheCard(c);
  return {
    ...e, name: c.name, printingId: c.id, oracleId: c.oracle_id, set: c.set.toUpperCase(), setName: c.set_name,
    collectorNumber: c.collector_number, language: c.lang || e.language || "en", printingVerified: true, nameVerified: true,
  };
}
async function verifyPhysical(e) {
  if (e.printingId) return S.state.printings?.[e.printingId] || (await api("/cards/" + encodeURIComponent(e.printingId)));
  let set = e.set?.trim();
  if (!set && e.setName) {
    if (!setsIndex) setsIndex = (await api("/sets")).data;
    const m = setsIndex.find((s) => key(s.name) === key(e.setName));
    if (!m) throw Error("Set name not recognized; enter a set code.");
    set = m.code;
  }
  if (set && e.collectorNumber)
    return api(`/cards/${encodeURIComponent(set.toLowerCase())}/${encodeURIComponent(e.collectorNumber)}/${encodeURIComponent(e.language || "en")}`).catch(() =>
      api(`/cards/${encodeURIComponent(set.toLowerCase())}/${encodeURIComponent(e.collectorNumber)}`),
    );
  if (set && e.name) {
    const r = await api("/cards/search?" + new URLSearchParams({ q: `!"${e.name.replace(/"/g, "")}" set:${set} game:paper`, unique: "prints" }));
    if (r.total_cards !== 1) {
      e.candidates = r.data.slice(0, 30);
      throw Error("Several printings match. Pick one.");
    }
    return r.data[0];
  }
  throw Error("Exact printing needs a set code and collector number.");
}
async function verifyLot(e) {
  try {
    return { ...verifiedLot(e, await verifyPhysical(e)), review: "Exact printing verified", candidates: [] };
  } catch (error) {
    if (!e.printingId && !e.set && !e.setName && !e.collectorNumber && e.name) {
      try {
        const c = await resolve(e.name, true);
        return { ...e, name: c.name, nameVerified: true, printingVerified: false, review: "Name verified · printing unspecified" };
      } catch {}
    }
    return { ...e, review: error.message, printingVerified: false };
  }
}

/* collection list actions */

A.qty = async (t) => {
  const commit=scopedCommit();
  const id = t.dataset.id,
    delta = Number(t.dataset.delta),
    e = S.state.collection.find((x) => x.id === id);
  if (!e) return;
  await commit((s) => {
    const x = s.collection.find((y) => y.id === id);
    if (!x) return;
    x.qty = Math.max(0, x.qty + delta);
    x.reserved = Math.min(x.reserved || 0, x.qty);
    s.collection = s.collection.filter((y) => y.qty > 0);
  }, {
    undo: delta < 0 ? `−1 ${e.name}` : "",
    guard: async (s) => {
      const current = s.collection.find((x) => x.id === id);
      return !!current && (current.qty + delta > 0 || await ask(`Remove ${current.name} from your collection?`));
    },
  });
};
I.collSearch = (t) => {
  S.ui.q.coll = t.value;
  S.ui.collLimit = 120;
  $("#collList").innerHTML = V.collectionList();
};
C.collSort = (t) => {
  S.ui.collSort = t.value;
  S.ui.collDirection = undefined;
  S.ui.collLimit = 120;
  render();
};
C.collDirection = t => {S.ui.collDirection=t.value;S.ui.collLimit=120;$("#collList").innerHTML=V.collectionList();};
C.collFilter = (t) => {
  S.ui.collFilter = t.value;
  $("#collList").innerHTML = V.collectionList();
};
A.collMore = () => {
  S.ui.collLimit += 200;
  $("#collList").innerHTML = V.collectionList();
};
A.collMenu = () =>
  openSheet(`<div class="sheet-head"><h2>Collection</h2><button class="icon" data-act="closeSheet">✕</button></div><div class="menu-list">
    <button data-act="importCollection">↥ Import a list or CSV</button>
    <button data-act="exportCSV">↓ Export CSV (ManaBox-style)</button>
    <button data-act="retryLookups">⟳ Retry cards that weren’t found</button>
    <button data-act="refreshPrices">$ Refresh all prices</button>
    <button data-act="verifyAll">✓ Verify exact printings</button>
  </div><p class="muted small" id="collMenuMsg"></p>`);
A.exportCSV = () => download("CardStashy_Collection.csv", exportCollectionCSV(S.state.collection), "text/csv");
A.retryLookups = async () => {
  const commit=scopedCommit();
  await commit((s) => s.collection.forEach((e) => delete e.lookupFailed), { msg: "Looking cards up again…" });
};
A.loadAllData = async (t) => {
  const commit=scopedCommit();
  const done = busy(t, "Loading…"),
    msg = (x) => ($("#collMenuMsg") ? ($("#collMenuMsg").textContent = x) : toast(x));
  try {
    const r = await resolveNames(S.state.collection.map((e) => e.name), msg);
    await commit((s) => {
      for (const e of s.collection) {
        const m = r.matched.get(key(e.name));
        if (m) {
          e.name = m;
          e.nameVerified = true;
        }
      }
    });
    msg(`${((n) => `${n} card${n === 1 ? "" : "s"}`)(r.total - r.failed.length)} loaded${r.failed.length ? `, ${r.failed.length} not found: ${r.failed.slice(0, 5).join(", ")}` : ""}.`);
  } finally {
    done();
  }
};
A.refreshPrices = async (t) => {
  const scope=mutationScope(),screen=navigationStamp();
  const current=()=>mutationCurrent(scope)&&navigationCurrent(screen)&&T.game()==='mtg';
  const done = busy(t, "Refreshing…");
  try {
    const r = await refreshMagicCollectionPrices(true);
    if(!current()||r.cancelled)return;
    if(r.offline)return toast("You’re offline. Saved prices have been kept.");
    if(!r.total)return toast("No cards to refresh.");
    if(r.refreshed){
      render();
      toast(`Price data refreshed for ${r.refreshed} ${r.refreshed===1?'card':'cards'}.${r.failed?` ${r.failed} ${r.failed===1?'lookup':'lookups'} failed; saved prices were kept.`:''}${r.skipped?` ${r.skipped} ${r.skipped===1?'card was':'cards were'} not checked.`:''}`);
    }else toast("Couldn’t refresh prices. Saved prices have been kept.");
  } catch {
    if(current())toast("Couldn’t finish refreshing prices. Please try again.");
  } finally {
    if(current())done();
  }
};
A.verifyAll = async (t) => {
  const commit=scopedCommit();
  const done = busy(t, "Checking…"),
    list = S.state.collection.filter((e) => !e.printingVerified && (e.printingId || ((e.set || e.setName) && e.collectorNumber)));
  try {
    if (!list.length) return toast("No records have set + collector number to verify. Edit a card to add them.");
    const updated = new Map();
    for (let i = 0; i < list.length; i++) {
      if ($("#collMenuMsg")) $("#collMenuMsg").textContent = `Checking ${i + 1}/${list.length}…`;
      updated.set(list[i].id, await verifyLot(list[i]));
    }
    await commit((s) => {
      s.collection = s.collection.map((e) => updated.get(e.id) || e);
      s.printings = { ...s.printings, ...(S.pendingPrintings || {}) };
    }, { msg: "Verification saved." });
    S.pendingPrintings = null;
  } finally {
    done();
  }
};
A.copySpare = () => {
  const v = collectionValue(S.state.collection, S.catalog, S.state.printings, S.state.decks);
  copyText(exportDeck(v.spare.map((x) => ({ name: x.name, qty: x.qty }))), "Trade binder list copied.");
};

/* wishlist & shopping */

A.wishAdd = async () => {

  const input = $("#wishName"),
    name = input?.value.trim();
  if (!name) return;
  const c = await resolve(name, true);
  input.value = "";
  await A.wish({ dataset: { name: c.name } });
};
A.wishRemove = async (t) => commit((s) => (s.wishlist = s.wishlist.filter((w) => w.id !== t.dataset.id)));
C.setting = async (t) => {
  const f = t.dataset.field,
    v = Math.min(f === "tax" ? 100 : 100000, Math.max(0, Number(t.value) || 0));
  await commit((s) => (s.settings[f] = v));
};
function missingList(d) {
  return V.rowsFor(d).filter((r) => r.missing).map((r) => ({ name: r.name, qty: r.missing }));
}
A.copyShopping = (t) => {
  const items = t.dataset.src === "wish" ? V.wishlistItems().map((w) => ({ name: w.name, qty: w.need })) : missingList(currentDeck());
  if (!items.length) return toast("Nothing to buy.");
  buyMtg(items);
};
A.exportMissing = () => {
  const d = currentDeck();
  download(`CardStashy_${fileSafe(d.name)}_missing.txt`, exportDeck(missingList(d)) + "\n");
};

/* =========================================================
   Collection import
   ========================================================= */

let impDraft = null,
  impBusy = false;
function importCollectionSheet() {
  impDraft = null;
  openSheet(
    `<div class="sheet-head"><h2>Import cards you own</h2><button class="icon" data-act="closeSheet">✕</button></div>
    ${segmented("addMode", "list", [["one", "One card"], ["list", "Paste or upload a list"]])}
    <p class="muted small">Paste “4 Lightning Bolt” lines, or upload a ManaBox / Moxfield / Deckbox CSV. You’ll review everything before it’s saved.</p>
    <textarea id="impText" rows="6" data-input="impText" placeholder="1 Sol Ring&#10;4 Lightning Bolt (2X2) 117&#10;— or a CSV with Name, Quantity, Set code…"></textarea>
    <label class="btn ghost file">Choose .txt / .csv<input type="file" accept=".txt,.csv" data-change="impFile" hidden></label>
    <div class="grid2"><label>Source name<input id="impSource" value="My collection import" maxlength="100"></label><label>How to apply<select id="impMode">${options([["append", "Add to my collection"], ["replace-source", "Replace earlier import with this name"], ["replace-all", "Replace entire collection"]], "append")}</select></label></div>
    <p id="impError" class="error" role="alert"></p>
    <div class="actions"><button class="btn ghost" data-act="impPreview">Preview</button><button class="btn" data-act="impApply" id="impApply" disabled>Import</button></div>
    <div id="impPreview"></div>`,
    { type: "import" },
  );
}
A.importCollection = importCollectionSheet;
I.impText = () => {
  if (impBusy) return;
  impDraft = null;
  $("#impPreview").innerHTML = "";
  $("#impApply").disabled = true;
};
C.impFile = async (t) => {
  const f = t.files[0];
  if (!f) return;
  if (f.size > 30e6) return toast("Use a file under 30 MB.");
  $("#impText").value = await f.text();
  $("#impSource").value = f.name.replace(/\.[^.]+$/, "");
  I.impText();
  await A.impPreview();
};
A.impPreview = async () => {

  try {
    const raw = $("#impText").value,
      parsed = parseImport(raw),
      buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)),
      hash = [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
    impDraft = previewImport(parsed, S.state.collection, hash, S.state.importHistory || []);
    // One key per intentional attempt: repeated clicks and retries of this preview reuse it,
    // while a new preview (a deliberate second import) gets a new one.
    impDraft.attemptId = uid();
    for (const e of impDraft.lots) {
      e.include = true;
      e.review = printingState(e);
    }
    drawImport();
  } catch (e) {
    $("#impError").textContent = e.message;
  }
};
function drawImport() {
  if (!impDraft) return;
  $("#impError").textContent = "";
  const sel = impDraft.lots.filter((e) => e.include !== false);
  $("#impApply").disabled = impBusy || !sel.length || sel.some((e) => !e.name);
  $("#impApply").textContent = `Import ${((n) => `${n} card${n === 1 ? "" : "s"}`)(sumQty(sel))}`;
  $("#impPreview").innerHTML = `<p class="small">${((n) => `<b>${n}</b> ${n === 1 ? "copy" : "copies"}`)(impDraft.total)} · ${((n) => `${n} row${n === 1 ? "" : "s"}`)(impDraft.lots.length)}${impDraft.errors.length ? ` · <span class="warn-text">${((n) => `${n} line${n === 1 ? "" : "s"}`)(impDraft.errors.length)} skipped</span> <button class="link small" data-act="impErrors">download</button>` : ""} · ${esc(impDraft.source)}</p>
  ${impDraft.repeated ? `<div class="note warn">You imported this exact file before. Importing again adds these cards a second time. Use “Replace earlier import” if they’re the same physical cards.</div>` : ""}
  ${impDraft.overlappingLots ? `<div class="note warn">${((n) => n === 1 ? "1 row matches a card" : `${n} rows match cards`)(impDraft.overlappingLots)} already in your collection — ${impDraft.overlappingLots === 1 ? "it may be the same physical card" : "they may be the same physical cards"}.</div>` : ""}
  <div class="actions"><button class="btn ghost small" data-act="impVerify" ${impBusy ? "disabled" : ""}>${impBusy ? "Checking…" : "Check names & printings"}</button></div>
  <div class="list compact">${impDraft.lots
    .slice(0, 400)
    .map((e, i) => `<label class="mini-row"><span class="row"><input type="checkbox" data-change="impUse" data-i="${i}" ${e.include !== false ? "checked" : ""}><span class="ellip">${e.qty}× ${esc(e.name || "Unknown")} <span class="muted small">${esc(e.set || "")} ${esc(e.collectorNumber || "")} ${e.finish !== "nonfoil" ? esc(e.finish) : ""}</span></span></span><span class="muted small">${esc(e.review || "")}</span>${e.candidates?.length ? `<select data-change="impPrinting" data-i="${i}"><option value="">Pick printing</option>${e.candidates.map((c, j) => `<option value="${j}">${esc(c.set.toUpperCase())} #${esc(c.collector_number)}</option>`).join("")}</select>` : ""}</label>`)
    .join("")}${impDraft.lots.length > 400 ? `<p class="muted small">…and ${((n) => `${n} more row${n === 1 ? "" : "s"}`)(impDraft.lots.length - 400)}.</p>` : ""}</div>`;
}
C.impUse = (t) => {
  impDraft.lots[Number(t.dataset.i)].include = t.checked;
  drawImport();
};
C.impPrinting = (t) => {
  if (t.value === "") return;
  const i = Number(t.dataset.i),
    e = impDraft.lots[i];
  try {
    impDraft.lots[i] = { ...verifiedLot(e, e.candidates[Number(t.value)]), candidates: [], review: "Printing selected" };
  } catch (x) {
    toast(x.message);
  }
  drawImport();
};
A.impErrors = () => download("CardStashy_Import_Errors.csv", importErrorsCSV(impDraft.errors), "text/csv");
A.impVerify = async () => {

  if (!impDraft || impBusy) return;
  impBusy = true;
  drawImport();
  try {
    const names = impDraft.lots.filter((e) => e.include !== false && !e.printingId && !(e.set && e.collectorNumber)).map((e) => e.name);
    const r = await resolveNames(names, (m) => ($("#impError").textContent = m));
    for (let i = 0; i < impDraft.lots.length; i++) {
      const e = impDraft.lots[i];
      if (e.include === false) continue;
      if (e.printingId || (e.set && e.collectorNumber)) impDraft.lots[i] = await verifyLot(e);
      else if (r.matched.has(key(e.name))) impDraft.lots[i] = { ...e, name: r.matched.get(key(e.name)), nameVerified: true, review: "Name verified" };
      else if (meta(e.name)) impDraft.lots[i] = { ...e, nameVerified: true, review: "Name verified" };
      else impDraft.lots[i] = { ...e, review: "Name not found" };
    }
  } finally {
    impBusy = false;
    $("#impError").textContent = "";
    drawImport();
  }
};
A.impApply = async () => {
  const scope=mutationScope(),commit=scopedCommit();
  if (!impDraft || impBusy) return;
  const draft = impDraft,
    attemptId = draft.attemptId,
    rows = draft.lots.filter((e) => e.include !== false),
    mode = $("#impMode").value,
    sourceKey = $("#impSource").value.trim();
  const applied = (s) => !!attemptId && (s.importHistory || []).some((h) => h.attemptId === attemptId);
  impBusy = true;
  $("#impApply").disabled = true;
  try {
    if (!sourceKey) throw Error("Give this import a source name.");
    if (mode === "replace-all" && !await ask("Replace your whole collection? A recovery copy is kept, but export a backup first.")) return;
    if (applied(S.state)) return closeSheet();
    const saved = await commit(
      (s) => {
        const lots = rows.map((e) => {
          const { candidates, review, rawRows, include, ...lot } = e;
          void candidates, void review, void rawRows, void include;
          return lot;
        });
        s.collection = applyImport(s.collection, { ...draft, lots }, mode, sourceKey, uid);
        s.importHistory = [...(s.importHistory || []), { id: uid(), attemptId, hash: draft.hash, sourceKey, mode, date: new Date().toISOString(), qty: sumQty(rows) }].slice(-200);
        s.printings = { ...s.printings, ...(S.pendingPrintings || {}) };
        s.example = false;
      },
      { msg: `${((n) => `${n} card${n === 1 ? "" : "s"}`)(sumQty(rows))} imported.`, recovery: mode === "replace-all", guard: (s) => !applied(s) }, // checked inside the serialized write
    );
    if(saved===false||!mutationCurrent(scope))return;
    S.pendingPrintings = null;
    closeSheet();
    go("#collection/cards");
  } catch (e) {
    if(mutationCurrent(scope)&&$("#impError"))$("#impError").textContent = e.message;
  } finally {
    impBusy = false;
    const apply = mutationCurrent(scope) && impDraft === draft ? $("#impApply") : null;
    if (apply) apply.disabled = false;
  }
};

/* =========================================================
   Decks: create, import, menu, edit
   ========================================================= */

// Every format, grouped (Constructed · Commander · Arena · Casual).
function formatSelect(id, current) {
  const groups = [...new Set(FORMATS.map((f) => f.group))];
  return `<select id="${id}" data-format-select>${groups.map((g) => `<optgroup label="${g}">${FORMATS.filter((f) => f.group === g).map((f) => `<option value="${esc(f.name)}" ${formatOf(current).name === f.name ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</optgroup>`).join("")}</select>`;
}
const formatInfo = (name) => {
  const f = formatOf(name);
  return `${esc(sizeLabel(f))}${f.commander ? " · led by " + (f.commander === "planeswalker" ? "a planeswalker" : f.commander === "creature" ? "a creature" : "a legendary creature") : ""} · ${f.life} life${f.legality ? " · banned list checked" : ""}${f.note ? " · " + esc(f.note) : ""}`;
};
// Show or hide the commander field as the format changes.
document.addEventListener("change", (e) => {
  if (!e.target.matches?.("[data-format-select]")) return;
  const f = formatOf(e.target.value),
    row = e.target.id === "ndFormat" ? $("#ndCommanderRow") : e.target.id === "dImpFormat" ? $("#dImpCommanderRow") : null;
  if (row) {
    row.hidden = !f.commander;
    const label = row.firstChild;
    if (label && label.nodeType === 3) label.textContent = f.commander === "planeswalker" ? "Oathbreaker" : "Commander";
  }
  if (e.target.id === "ndFormat" && $("#ndFormatInfo")) $("#ndFormatInfo").innerHTML = formatInfo(f.name);
});

A.newDeck = (t) => {
  const commander = t?.dataset?.commander || "";
  openSheet(
    `<div class="sheet-head"><h2>New deck</h2><button class="icon" data-act="closeSheet">✕</button></div>
    <div class="grid2">
      <label class="span2">Format${formatSelect("ndFormat", "Commander")}</label>
      <p class="span2 muted small" id="ndFormatInfo">${formatInfo("Commander")}</p>
      <label class="span2" id="ndCommanderRow">Commander<input id="ndCommander" value="${esc(commander)}" placeholder="e.g. Giada, Font of Hope" autocomplete="off"></label>
      <label class="span2">Deck name<input id="ndName" maxlength="100" placeholder="Optional"></label>
      <label>Budget $<input id="ndBudget" type="number" min="0" value="${S.state.settings.budget || 25}"></label>
    </div>
    <p id="ndError" class="error" role="alert"></p>
    <button class="btn block" data-act="newDeckSave">Create deck</button>
    <p class="muted small">Commander formats: single commander only (partners and backgrounds aren’t supported yet).</p>`,
    { type: "newDeck" },
  );
};
A.newDeckSave = async (t) => {
  const commit=scopedCommit();
  const done = busy(t, "Checking…"),
    format = $("#ndFormat").value,
    cn = $("#ndCommander").value.trim();
  try {
    let c = null;
    const fm = formatOf(format);
    if (fm.commander) {
      if (!cn) throw Error(fm.commander === "planeswalker" ? "Enter your Oathbreaker (a planeswalker)." : "Enter a commander.");
      c = await resolve(cn, true);
      await verifyLeader(c,fm,api);
      if (!canLead(c, fm)) throw Error(`${c.name} can’t lead a ${fm.name} deck.`);
    }
    const d = {
      id: uid(),
      name: $("#ndName").value.trim() || (c ? c.name.split(",")[0] + " deck" : "New deck"),
      format,
      commander: c?.name || "",
      strategy: "Auto",
      budget: Math.max(0, Number($("#ndBudget").value) || 0),
      locked: false,
      cards: c ? [{ name: c.name, qty: 1 }] : [],
      versions: [],
    };
    await commit((s) => {
      s.decks.push(d);
      s.activeDeck = d.id;
    });
    closeSheet();
    go(`#deck/${d.id}/${c && format === "Commander" ? "upgrade" : "cards"}`);
    toast(c && format === "Commander" ? "Deck created. Fill the open slots from your collection here." : `${formatOf(format).name} deck created.`);
  } catch (e) {
    $("#ndError").textContent = e.message;
  } finally {
    done();
  }
};

let dImp = null,
  dImpBusy = false;
function deckImportSheet(preset = {}) {
  dImp = null;
  openSheet(
    `<div class="sheet-head"><h2>${preset.destination === "library" ? "Save a deck idea" : "Import a deck"}</h2><button class="icon" data-act="closeSheet">✕</button></div>
    <p class="muted small">Paste a list (Moxfield, Archidekt, ManaBox: Export → Text) or upload .txt / .csv / MTGJSON .json. Importing never changes your collection.</p>
    <textarea id="dImpText" rows="7" data-input="dImpText" placeholder="Commander&#10;1 Giada, Font of Hope&#10;&#10;Deck&#10;1 Sol Ring&#10;30 Plains">${esc(preset.text || "")}</textarea>
    <label class="btn ghost file">Upload a file<input type="file" accept=".txt,.csv,.json,.dek" data-change="dImpFile" hidden></label>
    <div class="grid2">
      <label>Deck name<input id="dImpName" maxlength="100" value="${esc(preset.name || "Imported deck")}"></label>
      <label>Format${formatSelect("dImpFormat", preset.format || "Commander")}</label>
      <label id="dImpCommanderRow">Commander<input id="dImpCommander" value="${esc(preset.commander || "")}" placeholder="Read from the list"></label>
      <label>Save as<select id="dImpDest">${options([["new", "New deck"], ...(currentDeck() ? [["replace", "Replace " + currentDeck().name.slice(0, 24)]] : []), ["library", "Idea (inspiration)"]], preset.destination || "new")}</select></label>
    </div>
    <details class="more" ${preset.url ? "open" : ""}><summary>Credit the creator (optional)</summary><div class="grid2"><label class="span2">Original link<input id="dImpURL" type="url" value="${esc(preset.url || "")}" placeholder="https://moxfield.com/decks/…"></label><label>Author<input id="dImpAuthor" maxlength="100" value="${esc(preset.author || "")}"></label><label>Kind<select id="dImpKind">${options(["User export", "Community deck", "Purchased precon", "MTGJSON precon"].map((x) => [x, x]), preset.kind || "User export")}</select></label><label class="span2">Notes<textarea id="dImpDesc" rows="2" maxlength="3000">${esc(preset.description || "")}</textarea></label></div></details>
    <p id="dImpStatus" class="muted small" role="status"></p>
    <div class="actions"><button class="btn ghost" data-act="dImpPreview" id="dImpPreviewBtn">Preview & match</button><button class="btn" data-act="dImpSave" id="dImpSave" disabled>Save deck</button></div>
    <div id="dImpResults"></div>`,
    { type: "deckImport" },
  );
}
A.importDeck = () => deckImportSheet();
A.importReference = () => deckImportSheet({ destination: "library", kind: "Community deck" });
I.dImpText = () => {
  dImp = null;
  $("#dImpSave").disabled = true;
  $("#dImpResults").innerHTML = "";
};
C.dImpFile = async (t) => {
  const f = t.files[0];
  if (!f) return;
  if (f.size > 5e6) return toast("Use a file under 5 MB.");
  $("#dImpText").value = await f.text();
  $("#dImpName").value = f.name.replace(/\.[^.]+$/, "");
  I.dImpText();
  await A.dImpPreview();
};
function dImpCandidate() {
  const format = $("#dImpFormat").value;
  return {
    id: $("#dImpDest").value === "replace" ? currentDeck()?.id : "preview",
    name: $("#dImpName").value.trim() || "Imported deck",
    format,
    commander: hasCommander(format) ? $("#dImpCommander").value.trim() : "",
    strategy: "Auto",
    budget: S.state.settings.budget || 25,
    locked: false,
    source: sourceCredit({ url: $("#dImpURL").value, author: $("#dImpAuthor").value, description: $("#dImpDesc").value, kind: $("#dImpKind").value }),
    cards: deckRowsFromImport(dImp.cards.map((c) => ({ name: meta(c.name)?.name || c.name, qty: c.qty }))),
    // Commander has no sideboard; every other format keeps the imported one.
    side: hasCommander(format) ? [] : (dImp.side || []).map((c) => ({ name: meta(c.name)?.name || c.name, qty: c.qty })),
  };
}
function drawDeckImport() {
  if (!dImp) return;
  let d;
  try {
    d = dImpCandidate();
  } catch (e) {
    $("#dImpStatus").textContent = e.message;
    return;
  }
  const rows = V.rowsFor(d),
    t = rows.reduce((a, r) => ({ copies: a.copies + r.qty, covered: a.covered + r.covered, missing: a.missing + r.missing, gap: a.gap + (r.price ?? 0) * r.missing }), { copies: 0, covered: 0, missing: 0, gap: 0 }),
    unresolved = rows.filter((r) => !meta(r.name));
  $("#dImpResults").innerHTML = `<div class="kpis small"><div class="kpi"><b>${t.copies}</b><span>${t.copies === 1 ? "card" : "cards"}</span></div><div class="kpi"><b>${t.covered}</b><span>you own</span></div><div class="kpi"><b>${usd(t.gap, 0)}</b><span>to finish</span></div></div>
  ${dImp.side?.length ? `<p class="muted small">${hasCommander(d.format) ? `${sumQty(dImp.side)} sideboard cards left out (Commander has no sideboard).` : `+ ${sumQty(dImp.side)}-card sideboard, saved with the deck.`}</p>` : ""}
  ${dImp.excluded ? `<p class="muted small">${((n) => `${n} maybeboard card${n === 1 ? "" : "s"}`)(dImp.excluded)} left out.</p>` : ""}
  ${dImp.errors.length ? `<div class="note warn">${((n) => `${n} line${n === 1 ? "" : "s"}`)(dImp.errors.length)} skipped: ${dImp.errors.slice(0, 3).map((e) => esc("line " + e.line)).join(", ")}</div>` : ""}
  ${unresolved.length ? `<div class="note warn">Not recognized: ${unresolved.slice(0, 8).map((r) => esc(r.name)).join(", ")}${unresolved.length > 8 ? "…" : ""}. You can save anyway and fix them later.</div>` : ""}
  <div class="list compact">${rows
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => `<div class="mini-row"><span class="ellip">${r.qty > 1 ? r.qty + "× " : ""}${esc(r.name)}</span><span class="small ${r.missing ? "warn-text" : "ok-text"}">${r.missing ? "need " + r.missing : "owned"}</span></div>`)
    .join("")}</div>`;
  $("#dImpSave").disabled = dImpBusy;
}
A.dImpPreview = async () => {

  if (dImpBusy) return;
  const raw = $("#dImpText").value;
  try {
    dImp = /^\s*\{/.test(raw) ? mtgjsonDeck(JSON.parse(raw)) : parseDeckImport(raw);
    if (dImp.multipleCommanders) throw Error("This deck has two commanders; pairs aren’t supported yet.");
    if (dImp.cards.length > 1000) throw Error("That’s more than 1000 different cards — use collection import instead.");
    if (dImp.name && $("#dImpName").value === "Imported deck") $("#dImpName").value = dImp.name;
    if (!$("#dImpCommander").value && dImp.commander) $("#dImpCommander").value = dImp.commander;
    // A list without a commander that's around 60 cards isn't a Commander deck; let the user pick the exact format.
    if (!dImp.commander && $("#dImpFormat").value === "Commander" && sumQty(dImp.cards) <= 80) {
      $("#dImpFormat").value = sumQty(dImp.cards) <= 45 ? "Limited (40-card)" : "60-card casual";
      $("#dImpFormat").dispatchEvent(new Event("change", { bubbles: true }));
      $("#dImpStatus").textContent = "No commander found — set to " + $("#dImpFormat").value + ". Pick Standard, Modern or another format above to check legality.";
    }
    dImpBusy = true;
    const btn = busy($("#dImpPreviewBtn"), "Loading…");
    drawDeckImport();
    const r = await resolveNames([...dImp.cards, ...(dImp.side || [])].map((c) => c.name), (m) => ($("#dImpStatus").textContent = m));
    // A list without a commander section: guess a legendary creature if there's exactly one.
    if (!$("#dImpCommander").value && hasCommander($("#dImpFormat").value)) {
      const legends = dImp.cards.filter((c) => canLead(meta(c.name), formatOf($("#dImpFormat").value)));
      if (legends.length === 1) $("#dImpCommander").value = meta(legends[0].name).name;
    }
    $("#dImpStatus").textContent = r.failed.length ? `${((n) => `${n} name${n === 1 ? " wasn’t" : "s weren’t"}`)(r.failed.length)} found.` : "Matched against your collection.";
    btn();
  } catch (e) {
    dImp = null;
    $("#dImpStatus").textContent = e.message;
    $("#dImpResults").innerHTML = "";
  } finally {
    dImpBusy = false;
    if (dImp) drawDeckImport();
  }
};
A.dImpSave = async (t) => {
  const commit=scopedCommit();
  if (!dImp || dImpBusy) return;
  const done = busy(t, "Saving…");
  try {
    const d = dImpCandidate(),
      dest = $("#dImpDest").value;
    if (d.name === "Imported deck" && d.commander) d.name = d.commander.split(",")[0] + " deck";
    if (d.commander) {
      const c = await resolve(d.commander, true);
      await verifyLeader(c,formatOf(d),api);
      if (!canLead(c, formatOf(d))) throw Error(`${c.name} can’t lead a ${formatOf(d).name} deck.`);
      d.commander = c.name;
      if (!d.cards.some((x) => key(x.name) === key(c.name))) d.cards.unshift({ name: c.name, qty: 1 });
    }
    if (dest === "library") {
      d.id = uid();
      await commit((s) => (s.references = [...(s.references || []), d]), { msg: "Saved to Inspiration. No cards added to your collection." });
      closeSheet();
      return go("#decks/inspiration");
    }
    if (dest === "replace") {
      const old = currentDeck();
      if (!await ask(`Replace the cards in ${old.name}? The old list is kept in Versions.`)) return;
      await commit((s) => {
        const i = s.decks.findIndex((x) => x.id === old.id);
        const snap = withSnapshot(s.decks[i], "Before re-import");
        // The imported list replaces every zone, including an empty sideboard. This importer
        // reads one commander, so an earlier partner pairing must not survive the replacement.
        const { commanders, ...rest } = snap;
        void commanders;
        s.decks[i] = withSnapshot({ ...rest, name: d.name, format: d.format, commander: d.commander, source: d.source, cards: d.cards, side: d.side }, "Re-imported");
      });
      closeSheet();
      return go(`#deck/${old.id}/versions`);
    }
    d.id = uid();
    const deck = withSnapshot(d, "Imported");
    await commit((s) => {
      s.decks.push(deck);
      s.activeDeck = deck.id;
    }, { msg: "Deck imported. Your collection is unchanged." });
    closeSheet();
    go(`#deck/${deck.id}/cards`);
  } catch (e) {
    $("#dImpStatus").textContent = e.message;
  } finally {
    done();
  }
};
document.addEventListener("change", (e) => {
  if (["dImpFormat", "dImpCommander", "dImpDest"].includes(e.target.id)) drawDeckImport();
});

A.deckMenu = (t) => {
  if(t?.dataset?.id){if(!deckById(t.dataset.id))return;S.ui.deckId=t.dataset.id;}
  const d = currentDeck();if(!d)return;
  const count=(d.cards||[]).reduce((n,r)=>n+(Number(r.qty)||0),0),images=(d.cards||[]).map(r=>cardImage(meta(r.name))).filter(Boolean);
  openSheet(
    `<div class="context-menu context-deck">${contextHeader({kind:'Magic deck',name:d.name,meta:[formatOf(d.format).name,`${count} card${count === 1 ? "" : "s"}`].join(' · '),art:deckBoxMarkup(d,{images})})}
    ${deckContextShortcuts(d.id)}
    <details class="context-edit"><summary>${ICON.settings}<span>Edit deck<small>Name, format, budget & appearance</small></span>${ICON.chevron}</summary><div class="context-edit-body">
    <div class="grid2"><label class="span2">Name<input id="dmName" maxlength="100" value="${esc(d.name)}"></label><label class="span2">Format${formatSelect("dmFormat", d.format)}</label><label>Budget $<input id="dmBudget" type="number" min="0" value="${d.budget ?? 25}"></label><label>Focus<select id="dmStrategy">${options(["Auto", "Tokens", "Dragons", "Graveyard", "Spells", "Artifacts", "Lifegain", "Landfall", "Creature"].map((x) => [x, x]), d.strategy || "Auto")}</select></label></div>
    ${deckBoxFields(d,(d.cards||[]).map(r=>({name:r.name,image:cardImage(meta(r.name))})))}
    <button class="btn block context-save" data-act="deckSaveInfo">Save changes</button></div></details>
    <div class="context-group" aria-label="Share and export">
      ${contextAction('deckShare','share','Share deck',{hint:'Send a link'})}
      ${contextAction('deckCopy','copy','Copy decklist')}
      ${contextAction('deckExport','export','Export decklist',{hint:'Text file (.txt)'})}
      ${contextAction('deckToPlay','play','Copy to Play',{hint:'Missing cards stay greyed there'})}
    </div>
    <div class="context-group" aria-label="Manage deck">
      ${contextAction('snapshot','history','Save a version')}
      ${contextAction('deckDup','decks','Duplicate deck')}
      ${contextAction('refreshDeck','refresh','Refresh cards & prices')}
    </div>
    <details class="context-edit context-tools"><summary>${actionIcon('more')}<span>More deck tools<small>Reserve copies, import & playtest printing</small></span>${ICON.chevron}</summary><div class="context-edit-body">
      <label class="check toggle"><input type="checkbox" data-change="deckLock" ${d.locked ? "checked" : ""}><span><b>Assembled</b><small>Reserve these copies for this deck.</small></span></label>
      ${contextAction('proxies','print','Print playtest proxies',{attrs:'data-scope="all"'})}
      ${contextAction('deckBought','cardStack','Add deck to collection',{hint:'Add the cards you bought'})}
      ${contextAction('importDeck','import','Re-import / replace list')}
    </div></details>
    <div class="context-group context-danger">${contextAction('deckDelete','close','Delete deck',{danger:true})}</div>
    ${d.source ? `<p class="context-source muted small">Source: ${esc(d.source.kind || "")} · ${esc(d.source.website || "")}${d.source.author ? " · by " + esc(d.source.author) : ""}${d.source.url ? ` · <a href="${esc(safeHref(d.source.url))}" target="_blank" rel="noopener noreferrer">original</a>` : ""}</p>` : ""}</div>`,
    { type: "deckMenu",id:d.id },
  );
};
const editDeck = (fn, opts = {}) => {
  const id = currentDeck().id;
  return commit((s) => {
    const i = s.decks.findIndex((x) => x.id === id);
    s.decks[i] = fn(s.decks[i]) || s.decks[i];
  }, opts);
};
A.deckSaveInfo = async () => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const format = formatOf($("#dmFormat")?.value).name,
    name = $("#dmName").value.trim(),
    budget = Math.max(0, Number($("#dmBudget").value) || 0),
    strategy = $("#dmStrategy").value,boxAppearance=readDeckBox();
  await editDeck((d) => ({ ...d, name: name || d.name, budget, strategy, format, boxAppearance, commander: hasCommander(format) ? d.commander : "" }), { msg: "Saved." });
  closeSheet();
};
// Play guide (Magic): rank cards that pair well — synergy searches on Scryfall plus the cards
// tournament lists run with it, scored by pairing.js (needs/provides, lift, popularity, owned).
async function mtgGuideLoad(c) {
  if (!c) return;
  const k = "mtg:" + c.name;
  S.ui.guide ||= {};
  if (S.ui.guide[k]) return;
  S.ui.guide[k] = { loading: true };
  const qs = mtgPairQueries(c),
    results = await Promise.all(qs.map((q) => api("/cards/search?" + new URLSearchParams({ q: q.q, order: "edhrec", unique: "cards" })).catch(() => null))),
    cands = [];
  for (const r of results) for (const x of (r?.data || []).slice(0, 30)) {
    cacheCard(x);
    cands.push({ card: x, pop: edhPop(x.edhrec_rank), owned: inv(x.name).owned > 0 });
  }
  const al = playedAlongside("mtg", c, allCachedMeta(), 15);
  for (const x of al.cards) {
    const card = meta(x.name);
    if (card) cands.push({ card, lift: Math.max(0, x.share - x.overall), share: x.share, pop: edhPop(card.edhrec_rank), owned: inv(card.name).owned > 0 });
  }
  // Fallback for cards with few links: the most-played cards in its colors (every card gets some).
  if (rankPairs("mtg", c, cands).filter((x) => !x.fallback).length < 4) {
    const id = (c.color_identity || []).join("") || "c",
      r = await api("/cards/search?" + new URLSearchParams({ q: `id<=${id} -t:basic -!"${c.name.split(" // ")[0]}" ${/Land/.test(c.type_line || "") ? "" : "-t:land"}`, order: "edhrec", unique: "cards" })).catch(() => null);
    for (const x of (r?.data || []).slice(0, 12)) {
      cacheCard(x);
      cands.push({ card: x, pop: edhPop(x.edhrec_rank), owned: inv(x.name).owned > 0, fallback: true, why: `staple in its colors${x.edhrec_rank ? ` (EDHREC #${Number(x.edhrec_rank).toLocaleString()})` : ""}` });
    }
  }
  const ranked = rankPairs("mtg", c, cands);
  S.ui.guide[k] = {
    cards: ranked.map((p) => ({ name: p.card.name, image: p.card.image_uris?.small || p.card.card_faces?.[0]?.image_uris?.small || "", attrs: `data-act="card" data-name="${esc(p.card.name)}"`, reasons: p.reasons, score: p.score, fallback: p.fallback })),
    note: ranked.length ? "Ranked by how well they fit (what each card needs and gives), tournament pairings, popularity and what you own." : results.some((r) => !r) ? "Couldn’t reach Scryfall right now." : "No strong pairings found in its text or tournament lists.",
  };
  refreshSheet();
}
// Settings → Appearance: glass panels and the art backdrop.
C.setGlass = (t) => {
  try {
    localStorage.setItem(GLASS_KEY, t.checked ? "on" : "off");
    toast("Saved glass preference on this device.");
  } catch {t.checked=glassOn();toast("Glass preference could not be saved. Your previous setting is kept.");}
  updateAmbient();
};
// Tap a card image: full-screen, high-resolution, zoomable.
A.zoomCard = (t) => openZoom(zoomCardOptions(t));
// Card sheet Meta tab: fetch tournament results, then redraw the open sheet.
A.deckMetaLoad = (t) => {
  const p = loadMetaData(t.dataset.key).catch(() => toast("Couldn’t load tournament results right now."));
  render();
  p.finally(() => render());
};
A.cardMetaLoad = (t) => {
  const k = t.dataset.key;
  const p = loadMetaData(k).catch(() => toast("Couldn’t load tournament results right now."));
  refreshSheet();
  p.finally(() => refreshSheet());
};
// Swap a no-emblem card for an owned staple (suggested on the deck page).
A.deckEmbSwap = (t) =>
  editDeck(
    (d) => {
      const out = d.cards.find((c) => key(c.name) === key(t.dataset.out));
      if (!out) return d;
      const cards = d.cards.map((c) => (c === out ? { ...c, qty: c.qty - 1 } : c)).filter((c) => c.qty > 0);
      return mergeDeckCard({ ...d, cards }, t.dataset.in, 1);
    },
    { undo: `Swapped ${t.dataset.out} for ${t.dataset.in}.` },
  );
C.deckLock = (t) => editDeck((d) => ({ ...d, locked: t.checked }), { msg: t.checked ? "Copies reserved for this deck." : "Reservation released." });
A.snapshot = async () => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const label = await askText("Name this version", "Version " + ((currentDeck().versions || []).length + 1));
  if (label === null) return;
  const before = (currentDeck().versions || []).length;
  await editDeck((d) => withSnapshot(d, label || "Snapshot"));
  toast((currentDeck().versions || []).length > before ? "Version saved." : "No changes since the last version.");
};
A.deckCopy = () => copyText(exportDeckText(currentDeck()), "Decklist copied.");
// Collection app → Play: the same list as a Play deck. Play keeps its own economy: cards the Play
// collection doesn't have sit greyed in the Play builder until they're crafted, opened or bought.
A.deckToPlay = async () => {const d=currentDeck();if(!d)return;if(!cloudInfo()?.user?.id)return toast('Sign in to use Play.');
 const fmt=PLAY_FORMATS.includes(d.format)?d.format:/commander|edh/i.test(d.format||'')?'Commander':'Standard';
 const cards=[...(d.commander?[{name:d.commander,qty:1}]:[]),...(d.cards||[]).filter(r=>r.name&&r.name!==d.commander).map(r=>({name:r.name,qty:Math.max(1,r.qty|0),...(r.zone==='side'||r.board==='side'?{board:'side'}:{})}))];
 try{await playEcon.saveDeck({name:(d.name||'Deck').slice(0,80),format:fmt,cards});closeSheet();toast('Copied to your Play decks.');}catch(e){toast(e.message||'Could not copy to Play.');}};
A.deckExport = () => download(`CardStashy_${fileSafe(currentDeck().name)}.txt`, exportDeckText(currentDeck()) + "\n");
A.deckDup = async () => {
  const commit=scopedCommit();
  const d = currentDeck(),
    copy = { ...structuredClone(d), id: uid(), name: d.name + " (copy)", locked: false };
  await commit((s) => {
    s.decks.push(copy);
    s.activeDeck = copy.id;
  }, { msg: "Duplicated." });
  closeSheet();
  go("#deck/" + copy.id);
};
A.deckDelete = async () => {
  const commit=scopedCommit();
  const d = currentDeck();
  if (!await ask(`Delete ${d.name}? Your collection is not affected.`)) return;
  await commit((s) => {
    s.decks = s.decks.filter((x) => x.id !== d.id);
    if (s.activeDeck === d.id) s.activeDeck = s.decks[0]?.id || null;
  }, { undo: `Deleted ${d.name}.` });
  closeSheet();
  go("#decks");
};
A.refreshDeck = async (t) => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const d = currentDeck(),
    done = busy(t, "Refreshing…");
  try {
    const r = await resolveNames(d.cards.map((c) => c.name), (m) => toast(m), true);
    await editDeck((x) => ({ ...x, cards: x.cards.map((c) => ({ ...c, name: r.matched.get(key(c.name)) || c.name })) }), { recordDeckWork: false });
    toast(r.failed.length ? `${((n) => `${n} card${n === 1 ? "" : "s"}`)(r.failed.length)} not found: ${r.failed.slice(0, 3).join(", ")}` : "Card data and prices refreshed.");
  } finally {
    done();
  }
};

A.deckAdd = async () => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const input = $("#deckAddName"),
    name = input.value.trim();
  if (!name) return;
  const c = await resolve(name, true);
  await editDeck((d) => mergeDeckCard(d, c.name, 1), { msg: `${c.name} added.` });
  const again = $("#deckAddName");
  if (again) again.focus();
};
A.deckQty = async (t) => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const name = t.dataset.name,
    delta = Number(t.dataset.delta),
    d = currentDeck() || deckById(S.ui.sheetCtx?.deckId);
  const row = d.cards.find((c) => key(c.name) === key(name));
  if (!row) return;
  if (delta < 0 && row.qty === 1 && key(name) === key(d.commander)) return toast("That’s your commander.");
  await editDeck((x) => mergeDeckCard(x, name, delta), delta < 0 ? { undo: `−1 ${name}` } : {});
};
A.deckRemove = async (t) => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  await editDeck((d) => ({ ...d, cards: d.cards.filter((c) => key(c.name) !== key(t.dataset.name)) }), { undo: `Removed ${t.dataset.name}.` });
  closeSheet();
};
I.deckSearch = (t) => {
  S.ui.q.deck = t.value;
  $("#deckList").innerHTML = V.deckList();
  syncDeckViewers();
};
A.deckChip = (t) => {
  S.ui.deckFilter = t.dataset.id || "all";
  for (const b of $$(".deck-chip")) { const on = b.dataset.id === S.ui.deckFilter; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
  $("#deckList").innerHTML = V.deckList();
  syncDeckViewers();
};
A.deckAddToggle = (t) => {
  const row = $("#deckAddRow");
  if (!row) return;
  row.hidden = !row.hidden;
  t.setAttribute("aria-expanded", String(!row.hidden));
  if (!row.hidden) $("#deckAddName")?.focus();
};
C.deckFilter = (t) => {
  S.ui.deckFilter = t.value;
  $("#deckList").innerHTML = V.deckList();
  syncDeckViewers();
};
// The Cards tab's curve: each bar toggles a mana value filter on the list, in place like the search.
A.deckMana = (t) => {
  const v = Number(t.dataset.mv);
  if (!Number.isInteger(v)) return;
  const now = S.ui.deckMana || [];
  S.ui.deckMana = now.includes(v) ? now.filter((x) => x !== v) : [...now, v];
  for (const b of $$(".deck-curve-bar")) { const on = S.ui.deckMana.includes(Number(b.dataset.mv)); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
  $("#deckList").innerHTML = V.deckList();
  syncDeckViewers();
};
C.deckSort = (t) => {
  S.ui.deckSort = t.value;
  $("#deckList").innerHTML = V.deckList();
  syncDeckViewers();
};
A.deckGrid = () => {
  S.ui.deckGrid = !S.ui.deckGrid;
  render();
};
I.shelfSearch = (t) => {
  S.ui.q.shelf = t.value;
  $("#shelfList").innerHTML = V.shelfList();
};

A.findRole = (t) => {
  const d = currentDeck(),
    comm = meta(d.commander),
    ci = (comm?.color_identity || []).join("").toLowerCase() || "c",
    theme = comm ? commanderTheme(comm) : null,
    q = {
      Ramp: '(o:"add {" or o:"search your library for a basic land" or o:"treasure token") -t:land',
      Draw: '(o:"draw a card" or o:"draw two" or o:"draws a card") -t:land',
      Removal: '(o:"destroy target" or o:"exile target" or o:"counter target")',
      Wipe: '(o:"destroy all" or o:"exile all" or o:"each creature")',
      Protection: "(o:hexproof or o:indestructible or o:\"phase out\") -t:land",
      Synergy: theme?.tribe ? "(t:" + theme.tribe + " or o:" + theme.tribe + ")" : "o:token",
    }[t.dataset.role];
  S.ui.db.term = `${q} id<=${ci}`;
  S.ui.db.filters = { color: "", type: "", format: "commander", maxPrice: "" };
  closeSheet();
  go("#search");
  dbSearch();
};

/* =========================================================
   Acquire cards (bought singles / whole product)
   ========================================================= */

let acqMode = "missing";
function acquireSheet(mode) {
  acqMode = mode;
  const d = currentDeck(),
    rows = mode === "purchase" ? physicalRequirements(d).map((r) => ({ name: r.name, qty: r.qty, max: r.qty })) : V.rowsFor(d).filter((r) => r.missing).map((r) => ({ name: r.name, qty: r.missing, max: r.missing }));
  openSheet(
    `<div class="sheet-head"><h2>${mode === "purchase" ? "Add the whole deck to my collection" : "Cards I got"}</h2><button class="icon" data-act="closeSheet">✕</button></div>
    <p class="muted small">${mode === "purchase" ? "For a precon or deck you bought: every card below is added as new copies, on top of what you already own." : "Tick the cards you now physically have. They’ll be added to your collection and the shopping gap updates."}</p>
    <div class="grid2">${locationPicker(S.state,"mtg","acqLoc",mode === "purchase" ? "Deck: " + d.name : null,"Store them in")}<label>Finish<select id="acqFinish">${options([["nonfoil", "Nonfoil"], ["foil", "Foil"], ["etched", "Etched"]], "nonfoil")}</select></label><label>Condition<select id="acqCond">${options(["Near Mint", "Lightly Played", "Moderately Played"].map((x) => [x, x]), "Near Mint")}</select></label></div>
    <div class="row between"><button class="link small" data-act="acqAll" data-on="1">Select all</button><button class="link small" data-act="acqAll" data-on="">Select none</button></div>
    <div class="list compact">${rows.map((r, i) => `<label class="mini-row"><span class="row"><input type="checkbox" class="acq-check" data-i="${i}" ${mode === "purchase" ? "checked" : ""}><span class="ellip">${esc(r.name)}</span></span><input type="number" class="acq-qty narrow" data-i="${i}" data-name="${esc(r.name)}" min="1" max="${r.max}" value="${r.qty}" aria-label="Copies of ${esc(r.name)}"></label>`).join("")}</div>
    <p id="acqError" class="error" role="alert"></p><button class="btn block" data-act="acqConfirm">Add to collection</button>`,
    { type: "acquire" },
  );
}
A.acquire = () => acquireSheet("missing");
A.deckBought = () => acquireSheet("purchase");
A.acqAll = (t) => $$(".acq-check").forEach((c) => (c.checked = !!t.dataset.on));
A.acqConfirm = async (t) => {
  const scope=mutationScope(),commit=scopedCommit();
  const d = currentDeck(),
    done = busy(t, "Saving…");
  try {
    const picked = $$(".acq-check")
      .filter((c) => c.checked)
      .map((c) => {
        const q = $(`.acq-qty[data-i="${c.dataset.i}"]`);
        return { name: q.dataset.name, qty: Number(q.value), location: $("#acqLoc").value.trim() };
      });
    if (!picked.length) throw Error("Tick the cards you have.");
    const extra = { finish: $("#acqFinish").value, condition: $("#acqCond").value, language: "en" };
    const saved = await commit(
      (s) => {
        for(const p of picked)p.location=rememberLocation(s,"mtg",p.location,{createBinder:$("#acqLocPicker")?.value === "binder:new"});
        if (acqMode === "purchase") {
          for (const p of picked) {
            if (!Number.isInteger(p.qty) || p.qty < 1) throw Error("Check the quantity for " + p.name);
            s.collection.push({ id: uid(), name: p.name, qty: p.qty, set: "", collectorNumber: "", printingId: null, printingVerified: false, nameVerified: !!meta(p.name), reserved: 0, location: p.location, raw: { acquisition: "Bought as a deck", deckId: d.id }, ...extra });
          }
        } else {
          const before = new Set(s.collection.map((e) => e.id));
          s.collection = acquireMissing(d, s.collection, s.decks, S.catalog, picked, uid).map((e) => (before.has(e.id) ? e : { ...e, ...extra }));
        }
        s.example = false;
      },
      { msg: `${((n) => `${n} card${n === 1 ? "" : "s"}`)(sumQty(picked))} added to your collection.` },
    );
    if(saved===false||!mutationCurrent(scope))return;
    closeSheet();
  } catch (e) {
    if(mutationCurrent(scope)&&$("#acqError"))$("#acqError").textContent = e.message;
  } finally {
    if(mutationCurrent(scope))done();
  }
};

/* =========================================================
   Search (Scryfall)
   ========================================================= */

function dbInvalidate(clear = true) {
  const db = S.ui.db;
  db.generation = (db.generation || 0) + 1;
  db.abort?.abort();
  db.abort = null;
  db.busy = false;
  if (clear) Object.assign(db, { results: [], total: 0, next: null, note: "", error: "", submitted: null, pages: [] });
}
I.dbTerm = (t) => {
  if (S.ui.db.term === t.value) return;
  const redraw = S.ui.db.busy || S.ui.db.results.length || S.ui.db.next || S.ui.db.error || S.ui.db.note;
  S.ui.db.term = t.value;
  dbInvalidate();
  if (redraw) render();
};
// Every provider query is an immutable snapshot; replacements can supersede in-flight work.
const dbHasQuery = () => hasMagicSearchQuery(S.ui.db.term, S.ui.db.filters);
C.dbFilter = (t) => {
  const f = S.ui.db.filters;
  f[t.dataset.field] = t.value;
  if (["format", "color"].includes(t.dataset.field)) delete f.fits;
  if (dbHasQuery()) return dbSearch();
  dbInvalidate();
  render();
};
// Color chips toggle: tapping the selected color clears it.
A.dbColorChip = (t) => {
  const f = S.ui.db.filters;
  f.cardColor = f.cardColor === t.dataset.value ? "" : t.dataset.value;
  if (dbHasQuery()) return dbSearch();
  dbInvalidate();
  render();
};
A.dbChip = (t) => {
  const f = S.ui.db.filters,
    k = t.dataset.field;
  if (k === "fits") {
    delete f.fits;
    f.format = "";
    f.color = "";
  } else f[k] = "";
  if (!dbHasQuery()) { dbInvalidate(); return render(); }
  return dbSearch();
};
A.dbClear = () => {
  S.ui.db.filters = { color: "", type: "", format: "", maxPrice: "" };
  if (S.ui.db.term.trim()) return dbSearch();
  else {
    dbInvalidate();
    render();
  }
};
// Cards that fit the active deck: its format's legality and its commander's color identity.
A.dbFitDeck = () => {
  const d = currentDeck();
  if (!d) return;
  const f = formatOf(d),
    comm = d.commander ? meta(d.commander) : null,
    F = S.ui.db.filters;
  F.format = f.legality || "";
  F.color = comm ? (comm.color_identity?.length ? comm.color_identity.join("") : "C") : "";
  F.fits = d.name.slice(0, 24);
  return dbSearch();
};
A.dbSave = () => {
  const error = magicFilterError(S.ui.db.filters);
  if (error) return toast(error);
  const db = S.ui.db,
    chips = V.mtgFilterChips(db.filters).filter(([k]) => k !== "sort"),
    label = [db.term.trim() && `“${db.term.trim().slice(0, 24)}”`, ...chips.map(([, l]) => l)].filter(Boolean).join(" · ").slice(0, 60) || "Search",
    list = T.savedSearches("mtg").filter((x) => x.label !== label);
  T.setSavedSearches("mtg", [{ label, term: db.term, filters: structuredClone(db.filters) }, ...list]);
  toast("Search saved.");
  render();
};
A.dbSaved = (t) => {
  const x = T.savedSearches("mtg")[Number(t.dataset.i)];
  if (!x) return;
  S.ui.db.term = x.term || "";
  S.ui.db.filters = { color: "", type: "", format: "", maxPrice: "", ...x.filters };
  return dbSearch();
};
A.dbSavedDel = (t) => {
  const list = T.savedSearches("mtg");
  list.splice(Number(t.dataset.i), 1);
  T.setSavedSearches("mtg", list);
  render();
};
A.dbSearch = () => answerFirst(S.ui.db.term, () => dbSearch());
A.dbMore = () => dbSearch(true);
A.undo = async () => {

  let label = "";
  const restored = await replaceWorkspace(() => {
    if (!lastUndo) return null;
    label = lastUndo.label;
    return lastUndo.state;
  }, { stamp: true, notify: true, kind: "undo" });
  if (!restored) return toast("Nothing to undo.");
  render();
  refreshSheet();
  toast(`Undone: ${label.replace(/\.$/, "")}.`);
};
A.nextFact = (t) => nextFact(t);
A.dbRandom = async () => {

  const db = S.ui.db, generation = db.generation;
  if (db.randomBusy || T.game() !== "mtg") return;
  db.randomBusy = true;
  try {
    const card = await api("/cards/random?" + new URLSearchParams({q:"game:paper"}));
    if (S.ui.db !== db || db.generation !== generation || T.game() !== "mtg") return;
    const c = cacheCard(card); saveCatalogSoon();
    await A.card({dataset:{name:c.name,random:"1"}});
  } finally { db.randomBusy = false; }
};
let randomDeckBusy=false,lastRandomCommander="";
A.randomDeck=async()=>{

  const screen=navigationStamp();
  if(randomDeckBusy)return;
  randomDeckBusy=true;
  toast("Choosing a random Commander deck idea…");
  try{
    const candidates=S.ui.ideas.cache.filter(i=>i.commander.name!==lastRandomCommander);
    let index;
    if(candidates.length){const choice=candidates[Math.floor(Math.random()*candidates.length)];index=S.ui.ideas.cache.indexOf(choice);}
    else{
      const c=cacheCard(await api("/cards/random?"+new URLSearchParams({q:"game:paper legal:commander is:commander"})));
      if(!commanderEligible(c))throw Error("This random card is not a supported single commander. Try again.");
      const own=inv(c.name),deck={id:"random:"+c.id,name:c.name+" · random idea",format:"Commander",commander:c.name,strategy:"Auto",budget:null,locked:false,cards:[{name:c.name,qty:1}]};
      S.ui.ideas.cache.push({commander:c,deck,plan:"Random",owned:own.owned,available:Math.min(1,own.available),slots:1,open:99,themeCards:0,reason:"Random legal commander; review the generated plan",difficulty:"Review sequencing"});index=S.ui.ideas.cache.length-1;
    }
    if(!navigationCurrent(screen))return;
    lastRandomCommander=S.ui.ideas.cache[index].commander.name;
    S.ui.ideas.open=null;S.ui.ideas.sel=new Set();openIdea(index);
    saveCatalogSoon();
  }finally{randomDeckBusy=false;}
};
A.dbTry = (t) => {
  S.ui.db.term = t.dataset.q;
  return dbSearch();
};
async function dbSearch(next = false) {
  const db = S.ui.db;
  if (T.game() !== "mtg") return;
  if (next && (db.busy || !db.next || !db.submitted)) return;
  let spec;
  if (next) spec = db.submitted;
  else {
    dbInvalidate();
    try { spec = magicSearchSpec(db.term, db.filters); }
    catch (e) { db.error = e.message; if (S.ui.view === "search") render(); return; }
    db.submitted = spec;
  }
  const generation = db.generation, cursor = next ? db.next : null, abort = new AbortController(), screen=navigationStamp();
  db.abort = abort;
  const current = () => S.ui.db === db && db.generation === generation && db.submitted === spec && T.game() === "mtg" && navigationCurrent(screen);
  db.busy = true;
  db.error = "";
  if (S.ui.view === "search") render();
  try {
    let d, note = next ? db.note || "" : "", requestPath;
    if (next) {
      requestPath = scryfallSearchPath(cursor);
      if (db.pages?.includes(requestPath)) throw Error("The card database repeated a page. Search again to refresh the results.");
      d = await api(requestPath, {signal:abort.signal});
    } else {
      const run = term => api("/cards/search?" + new URLSearchParams({ q: searchQuery(term, spec.filters), unique: "cards", order: spec.order, dir: spec.dir }), {signal:abort.signal});
      try { d = await run(spec.term); }
      catch (e) {
        if (!current()) return;
        // No printing with that set code and number: the words may be a name after all ("2 goblin").
        if (spec.collector && /didn.t match any cards|no cards found/i.test(e.message)) {
          d = await run(spec.typed).catch(() => { throw Error(`No card numbered ${spec.collector.number} in set ${spec.collector.set.toUpperCase()}.`); });
          if (!current()) return;
          note = `No card numbered ${spec.collector.number} in set ${spec.collector.set.toUpperCase()}, so these are cards named “${spec.typed}”.`;
        } else {
        const words = spec.term, none = err => /didn.t match any cards|no cards found/i.test(err?.message || "");
        if (spec.syntax || !none(e)) throw e;
        // No card is called that: the words may be an artist's name, then words from the cards' text.
        d = await run(`a:"${words.replace(/"/g, "")}"`).catch(err => { if (none(err)) return null; throw err; });
        if (!current()) return;
        if (d) note = `No card names match “${words}”, so these are cards illustrated by ${words}.`;
        else {
          if (!words.includes(" ")) throw e;
          d = await run(`o:"${words.replace(/"/g, "")}"`);
          note = `No card names match “${words}”, so these are cards whose text says it.`;
        }
        }
      }
    }
    if (!current()) return;
    if (!Array.isArray(d?.data)) throw Error("The card database returned an incomplete response. Try again.");
    let continuation = d.has_more ? d.next_page : null;
    if (d.has_more && !continuation) throw Error("The card database did not return its next page. Try again.");
    if (continuation) continuation = scryfallSearchPath(continuation);
    const pages = [...(db.pages || []), ...(requestPath ? [requestPath] : [])];
    const repeated = continuation && pages.includes(continuation);
    for (const c of d.data) cacheCard(c);
    const cards = mergeMagicCards(next ? db.results : [], d.data);
    db.results = !next && !spec.filters.sort && !note ? rankByName(cards, spec.term) : cards;
    db.total = Number(d.total_cards) || (next ? db.total : 0) || db.results.length;
    db.next = repeated ? null : continuation;
    db.pages = pages;
    db.note = note;
    if (repeated) db.error = "The card database repeated a page. Showing the unique cards loaded so far; search again to refresh.";
  } catch (e) {
    if (!current()) return;
    db.error = /didn.t match any cards|no cards found/i.test(e.message) ? "No cards match that search." : e.message;
    // Failed pagination preserves its cursor and loaded cards for an explicit retry.
  } finally {
    if (current()) {
      db.busy = false;
      db.abort = null;
      saveCatalogSoon();
      if (S.ui.view === "search") render();
    }
  }
}

/* =========================================================
   Ideas, references, precons
   ========================================================= */

function buildIdeas() {
  const I2 = S.ui.ideas;
  try {
    I2.cache = collectionIdeas(S.state.collection, S.state.decks, S.catalog, { includeUnowned: !I2.ownedOnly });
    if (!I2.cache.length && S.state.collection.length)
      I2.msg = S.state.collection.some((e) => !meta(e.name)) ? "Some cards have no card data yet — tap Analyze to load them." : "No legendary creatures in your collection yet. Untick “Owned commanders only” to include ones you’ve looked up.";
  } catch (e) {
    I2.msg = e.message;
  }
  if (S.ui.view === "decks") render();
}
A.analyze = async () => {
  const commit=scopedCommit();
  const I2 = S.ui.ideas;
  if (I2.busy) return;
  I2.busy = true;
  render();
  try {
    const r = await resolveNames(S.state.collection.map((e) => e.name), (m) => {
      I2.msg = m;
      const el = $("#ideasMsg") || $("#content .muted.small[role=status]");
      if (el) el.textContent = m;
    });
    await commit((s) => {
      for (const e of s.collection) if (r.matched.has(key(e.name))) Object.assign(e, { name: r.matched.get(key(e.name)), nameVerified: true });
    }, { rerender: false });
    I2.msg = `${new Set(S.state.collection.map((e) => key(e.name))).size - r.failed.length} card names have data${r.failed.length ? ` · ${r.failed.length} not found` : ""}.`;
    I2.busy = false;
    buildIdeas();
  } finally {
    I2.busy = false;
    render();
  }
};
C.ideasOwned = (t) => {
  S.ui.ideas.ownedOnly = t.checked;
  buildIdeas();
};
C.ideaFilter = (t) => {
  S.ui.ideas.filter = t.value;
  render();
};
A.ideasMore = () => {
  S.ui.ideas.limit += 12;
  render();
};

/* Deck idea → full list sheet */
function ideaDeck() {
  const I2 = S.ui.ideas;
  return I2.open?.custom || I2.cache[I2.open?.i]?.deck;
}
function openIdea(i) {
  const I2 = S.ui.ideas;
  if (I2.open?.i !== i) I2.open = { i, budget: I2.defaultBudget ?? Infinity, custom: null, diagnostics: null, busy: false, initialized: false, msg: "Loading a complete proposed deck, including lands…" };
  I2.sel = I2.sel && I2.open.i === i ? I2.sel : new Set();
  openSheet(V.ideaSheet(I2.cache[i], ideaDeck(), I2.open, I2.sel), { type: "idea", i });
  if (!I2.open.initialized) {
    I2.open.initialized = true;
    queueMicrotask(() => { if(S.ui.sheetCtx?.type === "idea" && I2.open?.i === i) safely(A.ideaBudget({dataset:{v:String(I2.open.budget)}})); });
  }
}
A.openIdea = (t) => {
  S.ui.ideas.sel = new Set();
  openIdea(Number(t.dataset.i));
};
A.sheetBack = () => {
  const b = S.ui.sheetBack;
  S.ui.sheetBack = null;
  if (b?.type === "idea") openIdea(b.i);
};
A.ideaCustomBudget = async () => {

 const raw=$("#ideaCustomBudget").value, value=String(raw).trim() ? customBudget(raw) : Infinity;
 S.ui.ideas.defaultBudget=value;
 await A.ideaBudget({dataset:{v:String(value)}});
};
C.fillCustom = (t) => {S.ui.fill.budget=customBudget(t.value);S.ui.fill.plan=null;render();};
C.upCustom = (t) => {S.ui.upgrade.budget=customBudget(t.value);S.ui.upgrade.selected=new Set();render();};
A.ideaBudget = async (t) => {

  const I2 = S.ui.ideas,
    o = I2.open,
    idea = I2.cache[o.i],
    budget = Number(t.dataset.v);
  if (o.busy) return;
  if ((budget !== Infinity && !Number.isFinite(budget)) || budget < 0 || (budget !== Infinity && budget > 100000)) return toast("Choose a purchase budget from $0 to $100,000, or No cap.");
  o.budget = budget;
  I2.defaultBudget = budget;
  o.diagnostics = null;
  o.error = "";
  I2.sel = new Set();
  if (!budget) {
    o.custom = null;
    return openIdea(o.i);
  }
  o.busy = true;
  o.custom = null;
  o.msg = "Finding cards to buy…";
  openIdea(o.i);
  try {
    const base = { ...idea.deck, budget, id: "idea-preview", cards: [{ name: idea.commander.name, qty: 1 }] };
    const loaded = await loadCandidates(base, budget, (m) => {
      o.msg = m;
      const el = $("#ideaMsg");
      if (el) el.textContent = m;
    });
    const plan = completionPlan(base, S.state.collection, S.state.decks, S.catalog, { budget, landTarget: 36, preferOwned: true, simple: false, price: c => priceOf(c.name) });
    o.diagnostics = { ...plan.diagnostics, candidateLoads: loaded, warnings: plan.warnings.filter(w => !/heuristic|measured win rates/i.test(w)) };
    if (loaded.failed) o.diagnostics.warnings.push(`${loaded.failed} card-data lookups failed. Retry data before assuming the budget is the problem.`);
    o.custom = { ...idea.deck, budget: budget === Infinity ? null : budget, budgetBasis: "purchase", cards: plan.deck.cards, buildDiagnostics: o.diagnostics };
    o.msg = `${plan.open ? "Incomplete draft" : "Complete 100-card list"}: ${plan.cost == null ? "purchase cost unverified" : `${usd(plan.cost)} for new copies currently listed`}${plan.open ? `; ${plan.open} slot${plan.open === 1 ? "" : "s"} still open` : ""}. Purchase budget: ${budget === Infinity ? "no cap" : usd(budget)}.`;
  } catch (e) {
    o.error = e.message || "The deck could not be built.";
    o.msg = `Build failed: ${o.error} No completed list is available to save.`;
  } finally {
    o.busy = false;
    saveCatalogSoon();
    if (S.ui.sheetCtx?.type === "idea" && S.ui.ideas.open === o) openIdea(o.i);
  }
};
C.ideaPick = (t) => {
  const sel = S.ui.ideas.sel;
  if (t.checked) sel.add(t.dataset.name);
  else sel.delete(t.dataset.name);
  const n = $("#ideaSelCount");
  if (n) n.textContent = sel.size ? `${sel.size} selected` : "Nothing selected";
};
A.ideaSelect = (t) => {
  const d = ideaDeck(),
    rows = V.rowsFor({ ...d, id: "idea-preview" });
  S.ui.ideas.sel = new Set(t.dataset.mode === "missing" ? rows.filter((r) => r.missing).map((r) => r.name) : t.dataset.mode === "all" ? rows.map((r) => r.name) : []);
  openIdea(S.ui.ideas.open.i);
};
const ideaPicked = () => {
  const d = ideaDeck(),
    sel = S.ui.ideas.sel;
  return aggregateCards(d.cards).filter((c) => sel.has(c.name));
};
A.ideaSaveAll = async () => {
  const commit=scopedCommit();
  if(S.ui.ideas.open?.busy)return toast("Wait for the deck preview.");
  if(S.ui.ideas.open?.error)return toast("The build failed. Retry before saving a draft.");
  const idea = S.ui.ideas.cache[S.ui.ideas.open.i],
    preview = structuredClone(ideaDeck()), count = sumQty(preview.cards), incomplete = count !== 100, needsReview = !!mtgPower(preview).readiness?.provisional,
    d = withSnapshot({ ...preview, id: uid(), name: idea.commander.name.split(",")[0] + " · " + idea.plan, versions: [] }, incomplete ? "Started incomplete draft from a deck idea" : needsReview ? "Started draft needing deck checks" : "Started from a deck idea");
  await commit((s) => {
    s.decks.push(d);
    s.activeDeck = d.id;
  }, { msg: incomplete ? `Saved incomplete draft (${count}/100 cards).` : needsReview ? "Saved draft (100/100 cards; deck checks need review)." : "Saved complete 100-card list as a new deck." });
  closeSheet();
  go(`#deck/${d.id}/cards`);
};
A.ideaToDeck = async () => {
  const commit=scopedCommit();
  const picked = ideaPicked(),
    id = $("#ideaDeckPick")?.value,
    d = deckById(id);
  if (!picked.length) return toast("Tick some cards first.");
  if (!d) return toast("Pick a deck.");
  await commit((s) => {
    const i = s.decks.findIndex((x) => x.id === id);
    let deck = withSnapshot(s.decks[i], "Before adding from an idea");
    for (const c of picked) if (!deck.cards.some((x) => key(x.name) === key(c.name))) deck = mergeDeckCard(deck, c.name, c.qty);
    s.decks[i] = deck;
  }, { msg: `${((n) => `${n} card${n === 1 ? "" : "s"}`)(picked.length)} added to ${d.name}.` });
};
A.ideaWish = async () => {
  const commit=scopedCommit();
  const picked = ideaPicked();
  if (!picked.length) return toast("Tick some cards first.");
  await commit((s) => {
    for (const c of picked) {
      const own = inventory(s.collection, c.name, s.decks).available;
      if (!s.wishlist.some((w) => key(w.name) === key(c.name))) s.wishlist.push({ id: uid(), name: c.name, qty: own + c.qty, finish: "nonfoil" });
    }
  }, { msg: `${((n) => `${n} card${n === 1 ? "" : "s"}`)(picked.length)} added to your wishlist.` });
};
A.ideaOwn = async () => {
  const commit=scopedCommit();
  const picked = ideaPicked();
  if (!picked.length) return toast("Tick the cards you own.");
  if (!await ask(`Add ${((n) => `${n} ${n === 1 ? "card to your collection as a card" : "cards to your collection as cards"}`)(sumQty(picked))} you own?`)) return;
  await commit((s) => {
    for (const c of picked) s.collection.push({ id: uid(), name: c.name, qty: c.qty, set: "", collectorNumber: "", finish: "nonfoil", language: "en", condition: "Near Mint", location: "", reserved: 0, printingId: null, printingVerified: false, nameVerified: !!meta(c.name), raw: { acquisition: "Added from deck idea" } });
  }, { msg: `${((n) => `${n} card${n === 1 ? "" : "s"}`)(sumQty(picked))} added to your collection.` });
};
A.ideaBuy = () => {
  const d = ideaDeck(),
    rows = V.rowsFor({ ...d, id: "idea-preview" }),
    sel = S.ui.ideas.sel,
    list = rows.filter((r) => r.missing && (!sel.size || sel.has(r.name))).map((r) => ({ name: r.name, qty: r.missing }));
  if (!list.length) return toast("You already own everything selected.");
  buyMtg(list);
};
A.saveIdea = (t) => {
  S.ui.ideas.sel = new Set();
  openIdea(Number(t.dataset.i));
  toast("Review the card count and warnings before saving this list. Incomplete lists are saved only as drafts.");
};

I.refSearch = (t) => {
  S.ui.q.ref = t.value;
  render();
  const el = $('[data-input="refSearch"]');
  el.focus();
  el.setSelectionRange(el.value.length, el.value.length);
};
// ----- Magic tournament results (TopDeck.gg via the Worker) -----
const mtgMetaFormat = () => (S.ui.mtgMeta ||= { format: DEFAULT_MTG_META_FORMAT }).format;
function loadMtgMeta(force = false) {
  const screen=navigationStamp(), key = "mtg:" + mtgMetaFormat(),
    M = metaState(key);
  if (M.busy || (!force && (M.data || M.error) && (M.data ? Date.now() - M.at < 12 * 3600e3 : true))) return;
  loadMetaData(key, force)
    .then(async (data) => {
      if(navigationCurrent(screen))render();
      // Card data (prices, art, types) for the lists on screen.
      const names = [...new Set(data.decks.slice(0, 30).flatMap((d) => [...d.commanders, ...d.main].map((r) => r.name)))];
      if ((await resolveNames(names)).total && navigationCurrent(screen)) render();
    })
    .catch(() => navigationCurrent(screen) && render());
  setTimeout(()=>navigationCurrent(screen)&&render(), 0);
}
A.mtgMetaFormat = (t) => {
  S.ui.mtgMeta = { format: t.dataset.id };
  render();
  loadMtgMeta();
};
A.mtgMetaReload = () => loadMtgMeta(true);
A.mtgProven = (t) => {
  const captured = t.dataset.homeMetaOpen !== undefined ? homeMetaSnapshot(t, "mtg") : null;
  if (t.dataset.homeMetaOpen !== undefined && !captured) return toast("This Home list has changed. Choose the current visible list.");
  // From a card's Meta tab, the deck may be from another format than the one on Meta decks.
  if (t.dataset.format && metaState("mtg:" + t.dataset.format).data) (S.ui.mtgMeta ||= {}).format = t.dataset.format;
  const fmt = captured ? captured.metaKey.slice(4) : t.metaSnapshot?.format || mtgMetaFormat(),
    data = captured?.data || t.metaSnapshot?.data || metaState("mtg:" + fmt).data,
    d = captured?.deck || data?.decks.find((x) => x.key === t.dataset.key);
  if (!d) return;
  const appFormat = fmt === "EDH" ? "Commander" : fmt,
    kindOf = (name) => {
      const tl = meta(name)?.type_line || meta(name)?.card_faces?.[0]?.type_line || "";
      return /Land/.test(tl) ? "land" : /Creature/.test(tl) ? "creature" : tl ? "spell" : "card";
    },
    rowsOf = (deck) => [...deck.commanders.map((r) => ({ ...r, commander: true })), ...deck.main].map((r) => ({ key: key(r.name), name: r.name, qty: r.qty, kind: r.commander ? "commander" : r.land ? "land" : kindOf(r.name), price: namePrice(meta(r.name), (finish) => priceOf(r.name, finish)), owned: inv(r.name).owned, core: r.commander })),
    all = data.decks.map(rowsOf),
    seen = new Map();
  for (const l of all) for (const k of new Set(l.map((r) => r.key))) seen.set(k, (seen.get(k) || 0) + 1);
  const label = (MTG_META_FORMATS.find((f) => f[0] === fmt) || [fmt, fmt])[1];
  tcgCtx.openProven({
    g: "mtg",
    key: d.key,
    title: d.name,
    sub: `${esc(d.place)} · ${esc(d.event)} · ${d.players} players${d.player ? " · " + esc(d.player) : ""}${d.record ? " · " + esc(d.record) : ""}${d.date ? " · " + esc(d.date) : ""}`,
    evidence: `Tournament-backed · ${esc(label)} · last ${data.days} days · compared with ${((n) => `${n} list${n === 1 ? "" : "s"}`)(data.decks.length)} from ${((n) => `${n} event${n === 1 ? "" : "s"}`)(data.coverage?.events || 0)} · ${esc(data.source)}`,
    attribution: `${{ "Magic Online (official decklists)": `Decklist from <a href="https://www.mtgo.com/decklists" target="_blank" rel="noopener">Magic Online</a> (Wizards of the Coast).`, "MTGTop8 (competitive Commander)": `Decklist from <a href="https://www.mtgtop8.com/format?f=cEDH" target="_blank" rel="noopener">MTGTop8</a>; most events are reported through TopDeck.gg.` }[data.source] || `Data provided by <a href="https://topdeck.gg" target="_blank" rel="noopener">TopDeck.gg</a>.`} Prices are Scryfall’s TCGplayer estimates.`,
    sourceUrl: d.url || d.eventUrl,
    formatLabel: `Magic · ${label}`,
    sourceLabel: data.source.startsWith("Magic Online") ? "Magic Online event" : data.source.startsWith("MTGTop8") ? "MTGTop8 event" : "TopDeck.gg event",
    rowsFn: () => rowsOf(d),
    // The 15-card sideboard travels with the list (not in Commander, which has none).
    sideRowsFn: () => (fmt === "EDH" ? [] : (d.side || []).map((r) => ({ key: key(r.name), name: r.name, qty: r.qty, kind: kindOf(r.name), price: namePrice(meta(r.name), (finish) => priceOf(r.name, finish)), owned: Math.max(0, inv(r.name).owned - sumQty([...d.commanders, ...d.main].filter((m) => key(m.name) === key(r.name)))) }))),
    listsFn: () => data.decks.map(rowsOf),
    // Format staples played across unrelated decks aren't this deck's engine.
    generic: (k) => (seen.get(k) || 0) / Math.max(1, data.decks.length) >= 0.3,
    load: async (status) => {
      const sim = T.similarLists(rowsOf(d), data.decks.map(rowsOf));
      const names = [...new Set([...rowsOf(d), ...sim.flat(), ...(d.side || [])].map((r) => r.name))];
      const refresh = names.filter((name) => { const c = meta(name); return !c || namePrice(c) === null || !c.checkedAt || Date.now() - new Date(c.checkedAt).getTime() > 86400000; });
      const result = await resolveNames(refresh, status, true);
      await ensureTcgPrices(names.map(meta).filter(Boolean), { retry: true });
      return result;
    },
    save: async (rows, labelText) => {
      // Keep every declared commander (partners, backgrounds); `commander` stays the first for older readers.
      const commanders = rows.filter((r) => r.kind === "commander").map((r) => ({ name: r.name, qty: r.qty })),
        commander = commanders[0]?.name || "";
      const site = data.source.startsWith("MTGTop8") ? "MTGTop8" : data.source.startsWith("Magic Online") ? "Magic Online" : "TopDeck.gg";
      const deck = withSnapshot({ id: uid(), name: `${d.name} · ${labelText}`.slice(0, 100), format: appFormat, commander, ...(commanders.length > 1 ? { commanders } : {}), strategy: "Auto", budget: S.state.settings.budget ?? 25, locked: false, cards: rows.map((r) => ({ name: r.name, qty: r.qty })), side: fmt === "EDH" ? [] : (d.side || []).map((r) => ({ name: r.name, qty: r.qty })), versions: [], source: sourceCredit({ kind: labelText === "original" ? "Tournament list" : "Adapted tournament list", author: d.player, website: site, url: d.eventUrl || d.url, description: `${d.place} at ${d.event} (${d.players} players).` }) }, labelText === "original" ? `From ${site}` : "Adapted from a tournament list");
      await commit((s) => {
        s.decks.push(deck);
        s.activeDeck = deck.id;
      }, { msg: `Saved “${deck.name}”.` });
      closeSheet();
      go(`#deck/${deck.id}/cards`);
    },
    cardAttrs: (r) => `data-act="card" data-name="${esc(r.name)}"`,
    printingFor: (r) => meta(r.name),
    imageFor: (r) => cardImage(meta(r.name)),
    heroFor: (rows) => {
      if (d.art) return d.art;
      const c = meta((rows.find((r) => r.kind === "commander") || rows.find((r) => r.kind === "creature") || rows.find((r) => r.kind !== "land") || rows[0])?.name);
      return c?.image_uris?.art_crop || c?.card_faces?.[0]?.image_uris?.art_crop || (d.cover ? `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(d.cover)}&format=image&version=art_crop` : "");
    },
  });
};

A.copyRef = async (t) => {
  const commit=scopedCommit();
  const r = S.state.references.find((x) => x.id === t.dataset.id),
    d = withSnapshot({ ...structuredClone(r), id: uid(), name: r.name + " · my version", locked: false, versions: [] }, "From " + (r.source?.author || r.source?.website || "inspiration"));
  await commit((s) => {
    s.decks.push(d);
    s.activeDeck = d.id;
  });
  go(`#deck/${d.id}/cards`);
};
A.exportRef = (t) => {
  const r = S.state.references.find((x) => x.id === t.dataset.id);
  download(`CardStashy_${fileSafe(r.name)}.txt`, exportDeckText(r) + "\n");
};
A.deleteRef = async (t) => {
  const commit=scopedCommit();
  if (!await ask("Remove this saved idea?")) return;
  await commit((s) => (s.references = s.references.filter((x) => x.id !== t.dataset.id)));
};
async function fetchJSON(url) {
  const ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw Error("HTTP " + r.status);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}
A.loadPrecons = async () => {

  const P = S.ui.precon;
  P.busy = true;
  P.msg = "Loading…";
  render();
  try {
    const j = await fetchJSON("https://mtgjson.com/api/v5/DeckList.json");
    P.index = (j.data || []).filter((d) => typeof d.fileName === "string" && typeof d.name === "string");
    P.msg = `${P.index.length} product${P.index.length === 1 ? "" : "s"}. Search by the name on the box.`;
  } catch (e) {
    P.msg = "Couldn’t reach MTGJSON (" + e.message + "). You can still upload a precon’s .json or text list with “Save a deck idea”.";
  } finally {
    P.busy = false;
    render();
  }
};
I.preconSearch = (t) => {
  S.ui.q.precon = t.value;
  $("#preconList").innerHTML = V.preconList();
};
A.previewPrecon = async (t) => {

  const f = t.dataset.file;
  if (!/^[A-Za-z0-9_.-]+$/.test(f)) return toast("Invalid product.");
  toast("Loading decklist…");
  const url = "https://mtgjson.com/api/v5/decks/" + f.replace(/\.json$/, "") + ".json",
    payload = await fetchJSON(url),
    p = mtgjsonDeck(payload);
  deckImportSheet({ text: JSON.stringify(payload), name: p.name, commander: p.commander, format: p.commander ? "Commander" : "60-card casual", url, author: "Wizards of the Coast", kind: "MTGJSON precon", destination: "library", description: "Preconstructed deck list from MTGJSON." });
  await A.dImpPreview();
};

/* =========================================================
   Upgrade lab: fill open slots + one-for-one swaps
   ========================================================= */

async function loadCandidates(d, cap, progress) {
  if (!d.commander) throw Error("Choose this deck’s commander first.");
  const comm = await resolve(d.commander, true);
  if (!commanderEligible(comm)) throw Error("Pick a valid single commander first (⋯ → re-import, or start a new deck).");
  const ci = (comm.color_identity || []).join("").toLowerCase() || "c",
    theme = commanderTheme(comm),
    base = `game:paper legal:commander id<=${ci}${cap === Infinity ? "" : ` usd<=${Math.max(0.25, cap)}`}`,
    queries = [
      ["ramp", '-t:land (o:"add {" or o:"search your library for a basic land" or o:"treasure token")'],
      ["card draw", '-t:land (o:"draw a card" or o:"draw two" or o:"draws a card")'],
      ["removal", '-t:land (o:"destroy target" or o:"exile target" or o:"counter target" or o:"destroy all")'],
      ["protection", "-t:land (o:indestructible or o:hexproof)"],
      [theme.tribe ? theme.tribe.toLowerCase() + "s" : "creatures", theme.tribe ? "t:" + theme.tribe : "t:creature cmc<=4"],
      ["lands", "t:land -t:basic (o:\"add {\" )"],
      ["budget creatures", "t:creature usd<=0.50"],
      ["budget support", "-t:land usd<=0.35"],
    ];
  let loaded = 0,
    failed = 0;
  for (const [label, q] of queries) {
    progress(`Finding ${label}…`);
    try {
      const r = await api("/cards/search?" + new URLSearchParams({ q: `${base} ${q} prefer:usd-low`, unique: "cards", order: label.startsWith("budget") ? "usd" : "edhrec", dir:"asc" }));
      for (const c of r.data.slice(0, label.startsWith("budget") ? 140 : 60)) {
        cacheCard(c);
        loaded++;
      }
    } catch {
      failed++;
    }
  }
  const basics = [];
  for (const name of (comm.color_identity?.length ? comm.color_identity : ["C"]).map(c => ({ W: "Plains", U: "Island", B: "Swamp", R: "Mountain", G: "Forest", C: "Wastes" })[c])) {
    let card = null, lookupFailed = false;
    progress(`Checking ${name} data and price…`);
    try { card = await resolve(name); } catch { lookupFailed = true; }
    // Even an already-priced basic can be an expensive art printing. Check a
    // bounded set of equivalent, legal paper printings before applying budgets.
    try {
      const { card: priced } = await findCheapestPrinting(name, { api, reference: card, format: "commander", basicOnly: true });
      if (priced && (!card || cardPrice(card) === null || cardPrice(priced) < cardPrice(card) || card.legalities?.commander !== "legal")) { card = cacheCard(priced); loaded++; }
      lookupFailed = false;
    } catch { lookupFailed = true; }
    if (lookupFailed) failed++;
    basics.push({ name, loaded: !!card, priced: priceOf(name) !== null, price: priceOf(name), lookupFailed });
  }
  return { loaded, failed, basics };
}

A.fillBudget = (t) => {
  S.ui.fill.budget = Number(t.dataset.v);
  S.ui.fill.plan = null;
  render();
};
C.fill = (t) => {
  const F = S.ui.fill;
  if (t.dataset.field === "lands") F.lands = Math.min(42, Math.max(30, Math.round(Number(t.value) || 36)));
  else F[t.dataset.field] = t.checked;
  F.plan = null;
};
A.fillRun = async () => {

  const F = S.ui.fill,
    d = currentDeck();
  if (F.busy) return;
  F.busy = true;
  F.deckId = d.id;
  F.plan = null;
  render();
  const msg = (m) => {
    F.msg = m;
    if ($("#fillMsg")) $("#fillMsg").textContent = m;
  };
  try {
    await resolveNames([...d.cards.map((c) => c.name), ...S.state.collection.map((c) => c.name)], msg);
    const c = await loadCandidates(d, F.budget || 0.5, msg);
    F.plan = completionPlan(d, S.state.collection, S.state.decks, S.catalog, { budget: F.budget, landTarget: F.lands, preferOwned: true, simple: F.simple, price: c => priceOf(c.name) });
    F.plan.base = JSON.stringify(d.cards);
    F.msg = `${((n) => `${n} ${n === 1 ? "candidate" : "candidates"}`)(c.loaded)} checked. ${F.plan.open ? F.plan.open + (F.plan.open === 1 ? " slot" : " slots") + " still open — try a bigger budget." : "Review, then add."}`;
  } catch (e) {
    F.msg = e.message;
  } finally {
    F.busy = false;
    saveCatalogSoon();
    render();
  }
};
// "Always include this card" (Randall 26 Nov): the card goes into the list, which Fill keeps and builds around (its roles count what the list already holds).
A.fillPin = async () => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const name = $("#fillPinName")?.value.trim(), d = currentDeck();
  if (!name || !d) return toast("Type a card name.");
  const c = await resolve(name, true), lead = meta(d.commander);
  if (!c) return toast("That card was not found.");
  if (lead && !identityFits(c, lead)) return toast(`${c.name} is outside your commander’s colors.`);
  if (c.legalities?.commander && c.legalities.commander !== "legal") return toast(`${c.name} is not legal in Commander.`);
  S.ui.fill.plan = null;
  await editDeck((x) => mergeDeckCard(x, c.name, 1), { msg: `${c.name} will always be in this deck.` });
};
A.fillApply = async () => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const F = S.ui.fill,
    d = currentDeck();
  if (!F.plan || F.deckId !== d.id) return;
  if (F.plan.base !== JSON.stringify(d.cards)) return toast("The deck changed — run the recommendation again.");
  const label = `Filled ${((n) => `${n} slot${n === 1 ? "" : "s"}`)(sumQty(F.plan.additions))} (${F.budget ? "$" + F.budget : "owned only"})`;
  await editDeck((x) => withSnapshot({ ...withSnapshot(x, "Before filling slots"), cards: F.plan.deck.cards }, label, { spent: F.plan.cost || 0 }), { msg: "Cards added. Compare in Versions." });
  F.plan = null;
  S.ui.versions = { a: null, b: "current" };
};

A.upBudget = (t) => {
  S.ui.upgrade.budget = Number(t.dataset.v);
  S.ui.upgrade.selected = new Set();
  render();
};
C.upSimple = (t) => {
  S.ui.upgrade.simple = t.checked;
  S.ui.upgrade.plans = {};
};
A.upRun = async () => {

  const U = S.ui.upgrade,
    d = currentDeck();
  if (U.busy) return;
  U.busy = true;
  U.deckId = d.id;
  U.plans = {};
  U.selected = new Set();
  render();
  const msg = (m) => {
    U.msg = m;
    if ($("#upMsg")) $("#upMsg").textContent = m;
  };
  try {
    const r = await resolveNames([...d.cards.map((c) => c.name), ...S.state.collection.map((c) => c.name)], msg);
    const unresolved = d.cards.filter((c) => !meta(c.name));
    if (unresolved.length) throw Error("Fix unrecognized cards first: " + unresolved.slice(0, 3).map((c) => c.name).join(", "));
    const c = await loadCandidates(d, Math.max(50, U.budget), msg);
    const basePower=mtgPower(d);
    for (const b of [...new Set([0, 10, 25, 50, 100, U.budget])]) {
      const plan = upgradeSuggestions(d, S.state.collection, S.state.decks, S.catalog, { budget: b, simple: U.simple, maxSwaps: 8 });
      // Evaluate the evolving list: a collection of individually good swaps can still conflict.
      let next=d;
      plan.swaps=plan.swaps.filter(s=>{
        const trial={...next,cards:applySwapsToCards(next.cards,[s])},before=mtgPower(next),after=mtgPower(trial);
        if(comparePower(after,before)<=0)return false;
        s.powerBefore=before.score;s.powerAfter=after.score;next=trial;return true;
      });plan.powerBefore=basePower.score;plan.powerAfter=mtgPower(next).score;
      plan.spent = plan.swaps.reduce((a, s) => a + (s.cost || 0), 0);
      U.plans[b] = plan;
    }
    U.base = JSON.stringify(d.cards);
    U.msg = `${c.loaded} candidate${c.loaded === 1 ? "" : "s"} compared${r.failed.length || c.failed ? " (some lookups failed)" : ""}. Read each cut before applying.`;
  } catch (e) {
    U.msg = e.message;
  } finally {
    U.busy = false;
    saveCatalogSoon();
    render();
  }
};
C.upTrade = (t) => {
  S.ui.upgrade.tradeIn = t.checked;
  render();
};
C.upPick = (t) => {
  const U = S.ui.upgrade,
    i = Number(t.dataset.i);
  if (t.checked) U.selected.add(i);
  else U.selected.delete(i);
  t.closest(".swap")?.classList.toggle("on", t.checked);
  const d = currentDeck();
  $("#upSummary").innerHTML = V.upgradeSummary(d, U.plans[U.budget]);
};
const pickedSwaps = () => {
  const U = S.ui.upgrade;
  return [...U.selected].map((i) => U.plans[U.budget]?.swaps[i]).filter(Boolean);
};
A.upExport = () => {
  const d = currentDeck(),
    buy = pickedSwaps().filter((s) => !inv(s.add, d.id).available).map((s) => ({ name: s.add, qty: 1 }));
  if (!buy.length) return toast("All selected additions are cards you already own.");
  buyMtg(buy);
};
A.upApply = async () => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const U = S.ui.upgrade,
    d = currentDeck(),
    swaps = pickedSwaps();
  if (!swaps.length) return toast("Tick at least one swap.");
  if (U.base !== JSON.stringify(d.cards)) return toast("The deck changed — find upgrades again.");
  const result = applyUpgradeSwaps(d, swaps, S.state.collection, S.state.decks, S.catalog, U.budget),
    budgetLabel = U.budget ? "$" + U.budget : "$0";
  if(comparePower(mtgPower(result.deck),mtgPower(d))<0)return toast("These selected swaps lower Power together. Review the combination before applying.");
  let beforeId;
  await editDeck((x) => {
    const before = withSnapshot(x, "Before " + budgetLabel + " upgrade");
    beforeId = before.versions.at(-1).id;
    return withSnapshot(
      { ...before, cards: result.deck.cards, upgradeHistory: [...(x.upgradeHistory || []), { date: new Date().toISOString(), budget: U.budget, swaps, estimatedSpend: result.spent }] },
      `${budgetLabel} upgrade · ${swaps.length} swap${swaps.length > 1 ? "s" : ""}`,
      { spent: result.spent },
    );
  }, { rerender: false, undo: `Applied ${swaps.length} swap${swaps.length > 1 ? "s" : ""}. Here’s your before → after.` });
  U.plans = {};
  U.selected = new Set();
  S.ui.versions = { a: beforeId, b: "current" };
  go(`#deck/${d.id}/versions`);
};

/* Versions */

C.verA = (t) => {
  S.ui.versions.a = t.value;
  render();
};
C.verB = (t) => {
  S.ui.versions.b = t.value;
  render();
};
A.restoreVer = async (t) => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  const d = currentDeck(),
    v = (d.versions || []).find((x) => x.id === t.dataset.id);
  if (!v || !await ask(`Restore “${v.label}”? Your current list is saved as a version first.`)) return;
  await editDeck((x) => ({ ...withSnapshot(x, "Before restoring " + v.label), cards: structuredClone(v.cards), side: structuredClone(v.side || []) }), { msg: "Version restored." });
};
A.deleteVer = async (t) => {
  const commit=scopedCommit(),editDeck=scopedEditDeck(commit);
  if (!await ask("Delete this saved version?")) return;
  await editDeck((x) => ({ ...x, versions: (x.versions || []).filter((v) => v.id !== t.dataset.id) }));
};

/* Playtest */

const library = (d) => d.cards.filter((c) => !hasCommander(d) || key(c.name) !== key(d.commander));
A.draw7 = () => {
  const d = currentDeck();
  S.ui.hand = { ...drawHand(library(d)), deckId: d.id, mulls: 0 };
  render();
};
A.mull = () => {
  const d = currentDeck(),
    m = (S.ui.hand?.mulls || 0) + 1;
  S.ui.hand = { ...drawHand(library(d)), deckId: d.id, mulls: m };
  render();
};
A.drawOne = () => {
  const h = S.ui.hand;
  if (h?.library.length) h.hand.push(h.library.shift());
  render();
};
A.logGame = async () => {
  const commit=scopedCommit();
  const d = currentDeck(),
    note = { id: uid(), deckId: d.id, sig: cardSig(d.cards), date: new Date().toLocaleDateString(), author: "", table: "", result: $("#logResult").value, turn: Number($("#logTurn").value) || null, note: $("#logNote").value.trim().slice(0, 1000) };
  await commit((s) => s.notes.push(note), { msg: "Game saved." });
};

/* ---------- life tracker ---------- */
A.lifeStart = (t) => {
  S.ui.life = newGame(Number(t.dataset.n) || 4, formatOf(currentDeck()).life);
  render();
};
A.lifeTurn = (t) => {
  const g = S.ui.life;
  if (g) g.turn = Math.max(1, g.turn + Number(t.dataset.delta));
  render();
};
A.lifeAdj = (t) => {
  const pl = S.ui.life?.players[Number(t.dataset.i)];
  if (!pl) return;
  const field = t.dataset.field,
    delta = Number(t.dataset.delta),
    before = pl[field];
  pl[field] = field === "life" ? before + delta : Math.max(0, before + delta);
  // Commander damage is also life loss.
  if (field === "cmd") pl.life -= pl.cmd - before;
  render();
};
C.lifeName = (t) => {
  const pl = S.ui.life?.players[Number(t.dataset.i)];
  if (pl) pl.name = t.value.trim().slice(0, 24) || pl.name;
};
A.lifeEnd = async () => {

  if (!await ask("End this game without logging it?")) return;
  S.ui.life = null;
  render();
};
A.lifeLog = async (t) => {
  const commit=scopedCommit();
  const d = currentDeck(),
    g = S.ui.life;
  if (!g) return;
  const opp = g.players.slice(1).map((p) => p.name).join(", ");
  S.ui.life = null;
  await commit((s) => {
    s.notes.push({ id: uid(), deckId: d.id, sig: cardSig(d.cards), date: new Date().toLocaleDateString(), author: "", table: opp, result: t.dataset.result, turn: g.turn, note: `${g.players.length}-player game vs ${opp}`.slice(0, 1000) });
  }, { msg: "Game saved to the log." });
};

/* ---------- proxies ---------- */
A.proxies = (t) => {
  const d = currentDeck() || deckById(S.ui.sheetCtx?.deckId);
  if (!d) return;
  const all = t.dataset.scope === "all",
    rows = all ? aggregateCards(d.cards) : V.rowsFor(d).filter((r) => r.missing).map((r) => ({ name: r.name, qty: r.missing })),
    cards = proxyList(rows, S.catalog);
  if (!cards.length) return toast(all ? "No non-basic cards to print." : "Nothing missing — no proxies needed.");
  const html = proxySheetHTML(`${d.name} — ${all ? "deck" : "missing cards"} proxies`, cards),
    w = window.open("", "_blank");
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  } else {
    download(fileSafe(d.name) + "_proxies.html", html, "text/html");
    toast("Pop-up blocked — downloaded the proxy sheet instead. Open it and print.");
  }
};
A.deleteNote = async (t) => commit((s) => (s.notes = s.notes.filter((n) => n.id !== t.dataset.id)));

/* =========================================================
   Scan
   ========================================================= */

// Matching for the scanner (Magic). The scanner itself lives in scancam.js and is shared by all games.
const mtgScanCand = (c, why, exact) => {
  cacheCard(c);
  return { id: c.id, name: c.name, image: c.image_uris?.normal || c.card_faces?.[0]?.image_uris?.normal || "", sub: `${c.set_name} · ${c.set.toUpperCase()} #${c.collector_number}`, why, exact, owned: inv(c.name).owned, card: c };
};
// Every paper printing of a scanned card, with a small picture for matching the artwork.
async function mtgScanPrintings(cand) {
  const oid = cand.card?.oracle_id;
  if (!oid) return [];
  const r = await api("/cards/search?" + new URLSearchParams({ q: `oracleid:${oid} game:paper`, unique: "prints", order: "released", dir: "desc" })).catch(() => null);
  return (r?.data || [])
    .map((c) => ({ id: c.id, thumb: c.image_uris?.small || c.card_faces?.[0]?.image_uris?.small || "", card: c }))
    .filter((p) => p.thumb);
}
// No readable name: find the card from phrases of its rules or flavour text. A phrase that
// matches only a few cards is a strong hint; names hinted by several phrases come first.
async function mtgScanByText(phrases, full = "") {
  const ps = [...new Set(phrases.map((x) => x.replace(/["’]/g, "").trim()).filter(Boolean))];
  if (!ps.length) return [];
  // One search for every phrase at once; each card is then scored by the phrases its own text
  // contains, rare phrases counting most (a misread phrase simply matches nothing).
  const r = await api("/cards/search?" + new URLSearchParams({ q: `game:paper (${ps.map((x) => `o:"${x}" or ft:"${x}"`).join(" or ")})`, unique: "cards" })).catch(() => null);
  if (!r?.data?.length || r.total_cards > 175) return [];
  const text = (c) => [c.oracle_text, c.flavor_text, ...(c.card_faces || []).flatMap((f) => [f.oracle_text, f.flavor_text])].filter(Boolean).join(" ").toLowerCase().replace(/[’']/g, ""),
    texts = r.data.map((c) => [c.name, text(c)]),
    df = Object.fromEntries(ps.map((x) => [x, texts.filter(([, t]) => t.includes(x.toLowerCase())).length])),
    // A card usually names itself in its text ("Lightning Bolt deals 3 damage"): those first.
    said = (n) => n.split(" // ").some((f) => f.length > 3 && scanKey(full).includes(scanKey(f)));
  return texts
    .map(([n, t]) => [n, ps.reduce((sc, x) => sc + (t.includes(x.toLowerCase()) ? 1 / df[x] : 0), 0)])
    .filter(([, sc]) => sc > 0)
    .sort((x, y) => said(y[0]) - said(x[0]) || y[1] - x[1])
    .map((x) => x[0])
    .slice(0, 5);
}
const scanKey = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
async function mtgScanMatch(read, lang, manual = false, prefs = {}, control = null) {
  const lookup=(key,fn)=>Promise.resolve().then(()=>control?control.run(JSON.stringify(["mtg",...key]),fn):fn()).catch(e=>{if(control&&/^SCAN_/.test(e.code||""))throw e;return null;});
  const out = [],
    seen = new Set(),
    tried = [],
    push = (c, why, exact) => {
      if (!c?.name || seen.has(c.id) || out.length >= 3) return;
      seen.add(c.id);
      out.push(mtgScanCand(c, why, exact));
    };
  let limited=false;
  try {
  // The set code + collector number at the bottom identify the exact printing.
  const at = manual ? null : mtgCollector(`${read.code}\n${read.full}`);
  if (at) {
    tried.push(`${at.set.toUpperCase()} #${at.number}`);
    for (const l of lang.includes("jpn") ? ["ja", ""] : [""]) {
      const c = await lookup(["printing",at.set,at.number,l],()=>api(`/cards/${encodeURIComponent(at.set)}/${encodeURIComponent(at.number)}${l ? "/" + l : ""}`));
      if (c?.name) {
        push(c, `Set ${at.set.toUpperCase()} #${at.number}`, true);
        break;
      }
    }
  }
  // Then plausible names from the name strip, one at a time (never the whole noisy string).
  for (const n of manual ? [read.name] : nameCandidates("mtg", read.name || read.full)) {
    if (out.length >= 3) break;
    // A piece of a name already found ("Elves" after Llanowar Elves) would only add noise.
    if (out.some((o) => key(o.name).includes(key(n)))) continue;
    tried.push(n);
    // Lock set: look the name up in that set first.
    const locked = prefs.lockSet ? await lookup(["name",n,prefs.lockSet],()=>api("/cards/named?" + new URLSearchParams({ fuzzy: n, set: prefs.lockSet }))) : null;
    let c = locked || (await lookup(["name",n],()=>api("/cards/named?" + new URLSearchParams({ fuzzy: n }))));
    // Ignore promos: prefer the regular printing of the same card.
    if (c && prefs.ignorePromos && (c.promo || c.set_type === "promo")) {
      const r = await lookup(["regular",c.name],()=>api("/cards/search?" + new URLSearchParams({ q: `!"${c.name}" -is:promo -st:promo`, order: "released", dir: "desc" })));
      if (r?.data?.[0]) c = r.data[0];
    }
    // A short fragment ("wel") is not identification: closest-spelling hits need a real word.
    if (c?.name && (key(c.name) === key(n) || manual || key(n).length >= 5)) push(c, key(c.name) === key(n) ? "Name match" : `Closest name to “${n}”`, false);
  }
  }catch(e){if(!control||e.code!=="SCAN_BUDGET"||!out.length)throw e;limited=true;}
  return { cands: limited?out.map(c=>({...c,exact:false})):out, tried,...(limited?{budgetLimited:true}:{}) };
}
async function mtgScanAdd(cand) {
  const c = cand.card;
  await commit(
    (s) => {
      s.collection.push({ id: uid(), name: c.name, qty: 1, set: c.set.toUpperCase(), setName: c.set_name, collectorNumber: c.collector_number, finish: "nonfoil", language: c.lang || "en", condition: "Near Mint", location: "", reserved: 0, printingId: cand.exact ? c.id : null, oracleId: c.oracle_id, printingVerified: !!cand.exact, nameVerified: true, raw: { acquisition: "Scanned" } });
    },
    { undo: `Added 1 × ${c.name}${cand.exact ? ` (${c.set.toUpperCase()} #${c.collector_number})` : ""}.` },
  );
}
// Save a whole scan session at once (one undo), with each row's finish, condition, language and quantity.
async function mtgScanAddMany(items) {
  if (!Array.isArray(items) || !items.length || items.some((it) => {
    const c = it.cand?.card;
    return !c?.id || !c.name || (it.cand.game && it.cand.game !== "mtg") ||
      !(it.cand.exact || it.cand.printingConfirmed) || !Number.isInteger(it.qty) || it.qty < 1 || it.qty > 100000 ||
      !["nonfoil", "foil", "etched"].includes(it.finish) || !c.finishes?.includes(it.finish) ||
      (it.captureId != null && (typeof it.captureId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,199}$/.test(it.captureId)));
  })) throw Error("Confirm each card's exact printing and finish before saving this scan batch.");
  const n = items.reduce((t, x) => t + x.qty, 0);
  await commit(
    (s) => {
      for (const it of items) {
        const c = it.cand.card, captureId = it.captureId || "";
        s.printings ||= {};
        s.printings[c.id] = slim({ ...c, conditionQuotes: c.conditionQuotes || s.printings[c.id]?.conditionQuotes });
        addScannedEntry(s, "mtg", { id: uid(), scanCaptureId: captureId, name: c.name, qty: it.qty, set: c.set.toUpperCase(), setName: c.set_name, collectorNumber: c.collector_number, finish: it.finish, language: it.lang || c.lang || "en", condition: it.condition || "Near Mint", location: it.location || "", reserved: 0, printingId: c.id, oracleId: c.oracle_id, printingVerified: !!(it.cand.exact || it.cand.printingConfirmed), nameVerified: true, raw: { acquisition: "Scanned" } });
      }
    },
    { undo: `Added ${n} · ${items[0]?.location || "Collection"}` },
  );
}
const mtgScanPrice = (cand, finish, selection = {}) => {
  const card=cand.card,p=card?.prices||{},v=finish==="foil"?p.usd_foil:finish==="etched"?p.usd_etched:p.usd;
  return conditionValue(v==null||v===""?null:Number(v),{...selection,printingId:card?.id||"",finish},card?.conditionQuotes||[]).price;
};
const scannerPrintingPicker = createScannerPrintingPicker({
  openPicker: config => printingPicker.open(config), requestMagic: api, sources: T.SOURCES,
  ensureCard: (g,id) => T.ensureCard(g,id,false,false),
  getCatalogue: g => g === "mtg" ? [] : g === "ygo" ? T.currentYgoCatalogue() : T.ui(g).sets.list,
  loadCatalogue: async g => { await tcgCtx.loadSets(g); return g === "ygo" ? T.currentYgoCatalogue() : T.ui(g).sets.list; },
  projectCard: (g,c,r,catalogue,options) => T.setContextCard(g,c,r,catalogue,options)
});
const scanCtx = {
  A,
  C,
  I,
  openSheet: (...x) => openSheet(...x),
  closeSheet: () => closeSheet(),
  addMany: (g, items) => (g === "mtg" ? mtgScanAddMany(items) : tcgCtx.scanAddMany(items, g)),
  priceOf: (g, cand, finish, selection = {}) => (g === "mtg" ? mtgScanPrice(cand, finish, selection) : tcgCtx.scanPrice?.(cand, finish, selection) ?? null),
  requestConditionPrice: (g,cand,finish,selection,done,current,options={}) => {
    const card=cand.card;
    if(!card||!finish||cand.localReference||cand.detailsOnly||!(cand.exact||cand.printingConfirmed))return {status:'deferred',reason:'unverified-selection',notice:'Confirm the exact printing before checking its condition price.'};
    const [printing,rarity]=String(cand.print||'').split('|');
    const entry=g==='mtg'?{...selection,printingId:card.id,printingVerified:true,finish}:
      {...selection,cardId:card.id,...(g==='ptcg'?{variant:finish}:{printing:printing||'',rarity:rarity||'',edition:finish,setReleaseId:cand.setReleaseId||'',setReleaseUnverified:!!cand.setReleaseUnverified})};
    return fetchConditionValue(card,entry,g,done,{source:'review',current,retry:!!options.retry});
  },
  openPrintingPicker: config => scannerPrintingPicker.open(config),
  inlinePrinting: true,
  setOf: (g, cand) => (g === "mtg" ? cand.card?.set || "" : g === "ygo" ? String(cand.print || "").split("|")[0].split("-")[0] : cand.card?.set?.id || ""),
  numberOf: (g, cand) => (g === "mtg" ? cand.card?.collector_number || "" : g === "ygo" ? String(cand.print || "").split("|")[0] : cand.card?.set?.number || ""),
  render: () => render(),
  toast: (m) => toast(m),
  game: () => T.game(),
  match: (g, read, lang, manual, status, prefs = {}, control = null) => (g === "mtg" ? mtgScanMatch(read, lang, manual, prefs, control) : tcgCtx.scanMatch(read, lang, manual, status, g, control)),
  add: (g, c) => (g === "mtg" ? mtgScanAdd(c) : tcgCtx.scanAdd(c)),
  byText: (g, full) => (g === "mtg" ? mtgScanByText(textPhrases(full, 12), full) : tcgCtx.scanByText?.(g, full) ?? []),
  printings: (g, cand) => (g === "mtg" ? mtgScanPrintings(cand) : tcgCtx.scanPrintings?.(g, cand) ?? []),
  candById: async (g, id, why, exact, options = {}) => (g === "mtg" ? api("/cards/" + encodeURIComponent(id), {signal:options.signal}).then((c) => mtgScanCand(c, why, exact)).catch(() => null) : tcgCtx.scanCandById?.(g, id, why, exact, options) ?? null),
  candOf: async (g, p, why, exact) => (g === "mtg" ? (p.card ? mtgScanCand(p.card, why, exact) : null) : tcgCtx.scanCandById?.(g, p.id, why, exact) ?? null),
  details: (g, c) => (g === "mtg" ? A.card({ dataset: { name: c.name } }) : A.tCard({ dataset: { id: c.id } })),
};
// The scanner's "Add to" chips: remember a place or make a binder for it, in the same commit path as the collection.
scanCtx.rememberLocation=(g,name,{createBinder=false}={})=>commit(s=>{rememberLocation(s,g,name,{createBinder});},{rerender:false});
scanCtx.lookupCandidates=createScannerLookup({requestMagic:api,sources:T.SOURCES,candById:scanCtx.candById,match:scanCtx.match});
registerScanner(scanCtx);

/* =========================================================
   Settings & backup
   ========================================================= */

function backupPayload() {
  const names = new Set();
  for (const e of S.state.collection) names.add(key(e.name));
  for (const d of [...S.state.decks, ...(S.state.references || [])]) for (const c of d.cards) names.add(key(c.name));
  for (const w of S.state.wishlist) names.add(key(w.name));
  const cache = {};
  for (const n of names) if (S.catalog[n]) cache[n] = S.catalog[n];
  return backupFileText(S.state, cache);
}
A.exportBackup = () => {
  const status=document.getElementById('backupExportStatus');
  try {
    download("CardStashy_Backup_" + new Date().toISOString().slice(0, 10) + ".json", backupPayload(), "application/json");
    const message='Backup prepared. Check your downloads to confirm the file was saved.';
    if(status){status.textContent='✓ '+message;status.classList.add('success');}
    toast(message);
  } catch (e) {
    const message = e?.code === 'BACKUP_TOO_LARGE' ? e.message : 'Backup could not be prepared. Your saved data is unchanged. Try again.';
    if(status){status.textContent=message;status.classList.remove('success');}
    toast(message);
  }
};

async function recoverySnapshot(id) {
  const owner=cloudInfo().user?.id||null,generation=accountGeneration;
  const raw=await readRecord(recoveryKey(owner));
  if(accountLocked||generation!==accountGeneration||(cloudInfo().user?.id||null)!==owner)return null;
  return readRecoverySnapshots(raw,owner).find(item=>item.id===id)||null;
}
// The picker checks UTF-8 bytes. A UTF-16 code unit takes at most three
// encoded bytes, so small files need no extra Blob just to measure them.
function backupFileText(state, cache = null, limit = 60e6) {
  const envelope = backupEnvelope(stripCache(state));
  const fits = text => text.length <= limit && (text.length * 3 <= limit || new Blob([text]).size <= limit);
  if (cache) {
    const full = JSON.stringify({...envelope, cache});
    if (fits(full)) return full;
  }
  // Card metadata downloads again on demand. Never trim player records.
  const required = JSON.stringify(envelope);
  if (fits(required)) return required;
  throw Object.assign(Error("Backup exceeds the 60 MB restore limit. No file was downloaded."), {code: "BACKUP_TOO_LARGE"});
}
async function renderRecoverySnapshots(){
  const owner=cloudInfo().user?.id||null,generation=accountGeneration;
  const host=document.getElementById('recoverySnapshots');if(!host)return;
  try{
    const raw=await readRecord(recoveryKey(owner));
    if(accountLocked||generation!==accountGeneration||(cloudInfo().user?.id||null)!==owner||!host.isConnected)return;
    const snapshots=readRecoverySnapshots(raw,owner);
    const status=document.getElementById("recoveryStatus");if(status)status.textContent=`${snapshots.length} saved recovery ${snapshots.length===1?"copy":"copies"} on this device for ${owner?"this account":"guest mode"} · ~${(JSON.stringify(raw||{}).length*2/1048576).toFixed(1)} MB estimated.`;
    host.innerHTML=snapshots.length?snapshots.map(item=>{
      const summary=recoverySummary(item.state);
      return `<article class="recovery-snapshot"><strong>${esc(item.label)}</strong><p class="muted small">${esc(new Date(item.createdAt).toLocaleString())}</p><p class="small">${summary.copies} ${summary.copies===1?"card":"cards"} · ${summary.decks} ${summary.decks===1?"deck":"decks"} · All games</p><div class="actions wrap"><button class="btn ghost small" data-act="downloadRecovery" data-id="${esc(item.id)}">Download</button><button class="btn small" data-act="restoreRecovery" data-id="${esc(item.id)}">Restore…</button></div></article>`;
    }).join(''):'<p class="muted">No automatic recovery copies yet. Copies saved before sync conflicts and restores will appear here.</p>';
  }catch{if(host.isConnected)host.textContent='Recovery copies could not be read. Your saved data has not been changed.';}
}
A.recoveryRefresh=()=>renderRecoverySnapshots();
A.downloadRecovery=async t=>{
  const scope = mutationScope(), owner = cloudInfo().user?.id;
  const current = () => mutationCurrent(scope) && cloudInfo().user?.id === owner;
  try {
    const item = await recoverySnapshot(t.dataset.id);
    if (!current()) return;
    if (!item) return toast('That recovery copy is not available in this account.');
    download(`CardStashy_Recovery_${fileSafe(item.label)}.json`, backupFileText(item.state), 'application/json');
    toast('Backup prepared. Check your downloads to confirm the file was saved.');
  } catch (e) {
    if (current()) toast(e?.code === 'BACKUP_TOO_LARGE' ? e.message : 'Couldn’t download this recovery copy. Please try again.');
  }
};
A.restoreRecovery=async t=>{
  const owner=cloudInfo().user?.id||null,generation=accountGeneration;
  const current=()=>!accountLocked&&generation===accountGeneration&&(cloudInfo().user?.id||null)===owner;
  const item=await recoverySnapshot(t.dataset.id);if(!item)return toast('That recovery copy is not available in this account.');
  const summary=recoverySummary(item.state);
  if(!await ask(`Restore ${summary.copies} card ${summary.copies === 1 ? "copy" : "copies"}, ${summary.decks} deck${summary.decks === 1 ? "" : "s"} and ${summary.wishlist} wishlist ${summary.wishlist === 1 ? "entry" : "entries"} across all games from ${new Date(item.createdAt).toLocaleString()}? ${owner?"This replaces this account's current workspace and will sync to your other devices.":"This replaces the guest workspace on this device only."} Your current workspace will be saved as another recovery copy first.`))return;
  try{
    if(await replaceWorkspace(item.state,{recovery:true,guard:current,notify:true,stamp:true,kind:'recovery-restore'})===false)return;
    render();toast('Recovery copy restored. Your previous workspace remains in Recovery.');
  }catch(error){toast('Recovery could not be restored. '+error.message);}
};

async function readBackup(file) {
  if (file.size > 60e6) throw Error("Backup is larger than 60 MB.");
  const raw = JSON.parse(await file.text());
  // Ordinary migration can silently discard malformed records. Check and Restore
  // must agree on what can be recovered before offering to replace a workspace.
  if (!Array.isArray(raw?.collection)) throw Error("Missing or invalid card collection.");
  if (raw.tcg !== undefined && (!raw.tcg || typeof raw.tcg !== "object" || Array.isArray(raw.tcg)))
    throw Error("Invalid game collections.");
  const next = normalize(raw);
  for (const game of ["ygo", "ptcg"]) {
    const records = raw.tcg?.[game];
    if (records === undefined) continue; // Old backups may contain Magic alone.
    const label = game === "ygo" ? "Yu-Gi-Oh!" : "Pokémon";
    if (!records || typeof records !== "object" || Array.isArray(records)) throw Error("Invalid " + label + " collection.");
    for (const list of ["collection", "decks", "wishlist"]) {
      const rows = records[list];
      if (rows === undefined) continue;
      // Matching card lots can legitimately stack. Check their input fields
      // against migrateWorkspace instead of comparing the number of rows.
      if (!Array.isArray(rows) || (list === "collection"
        ? rows.some(e => !e || typeof e.cardId !== "string" || !Number.isInteger(e.qty) || e.qty < 1)
        : rows.length !== next.tcg[game][list].length))
        throw Error("Invalid " + label + " " + list + ". Check the backup and try again.");
    }
  }
  return { next, cache: raw.cache && typeof raw.cache === "object" && !Array.isArray(raw.cache) ? raw.cache : {} };
}
C.checkBackup = async (t) => {
  const file = t.files?.[0], status = $("#backupCheck");
  if (!file || !status || accountLocked) return;
  const owner = cloudInfo().user?.id, scope = mutationScope();
  const current = () => mutationCurrent(scope) && cloudInfo().user?.id === owner &&
    t.files?.[0] === file && $("#backupCheck") === status;
  status.textContent = "";
  try {
    const { next } = await readBackup(file);
    if (!current()) return;
    status.textContent = `✓ Valid backup: ${((s) => `${s.copies} card ${s.copies === 1 ? "copy" : "copies"}, ${s.decks} deck${s.decks === 1 ? "" : "s"}`)(recoverySummary(next))} across all games, exported ${next.exportedAt ? new Date(next.exportedAt).toLocaleString() : "date unknown"}.`;
  } catch (e) {
    if (current()) status.textContent = "✕ Not a valid backup: " + e.message;
  } finally {
    if (t.files?.[0] === file) t.value = "";
  }
};
C.restoreBackup = async (t) => {
  const file = t.files?.[0];
  if (!file || accountLocked || t.isConnected === false) return;
  const owner = cloudInfo().user?.id, scope = mutationScope();
  const current = () => !accountLocked && accountGeneration === scope.account && cloudInfo().user?.id === owner;
  const pending = () => current() && mutationCurrent(scope) && t.files?.[0] === file;
  let restored = false;
  try {
    const { next, cache } = await readBackup(file);
    if (!pending() || t.isConnected === false) return;
    if (!await ask(`Replace the workspace across all games with ${((s) => `${s.copies} card ${s.copies === 1 ? "copy" : "copies"} and ${s.decks} deck${s.decks === 1 ? "" : "s"}`)(recoverySummary(next))} from this backup? ${owner?"The restored workspace will sync to your other devices.":"This changes guest data on this device only."} Your current data is saved as a recovery copy first.`)) return;
    if (!pending()) return;
    if (await replaceWorkspace(next, { recovery: true, guard: pending, notify: true, stamp: true, kind: "restore" }) === false) return;
    if (!current()) return;
    restored = true;
    // Catalog entries are optional. Keep the old catalog untouched if the
    // replacement failed and skip damaged pictures or metadata after success.
    for (const [k, c] of Object.entries(cache)) {
      if (S.catalog[k] || !c || typeof c !== "object" || Array.isArray(c)) continue;
      try { S.catalog[k] = slim(c); S.catalogDirty = true; } catch { /* downloaded again on demand */ }
    }
    if (S.catalogDirty) saveCatalogSoon();
    render();
    toast("Backup restored.");
  } catch (e) {
    if (restored && current()) toast("Backup restored. Reload this page to see it.");
    else if (pending()) toast("Restore failed — nothing changed. " + e.message);
  } finally {
    if (t.files?.[0] === file) t.value = "";
  }
};
A.undoRestore = async () => {

  const owner=cloudInfo().user?.id,generation=accountGeneration;
  const current=()=>!accountLocked&&cloudInfo().user?.id===owner&&accountGeneration===generation;
  const raw = await readRecord(RECOVERY);
  if(!current())return;
  if (!raw) return toast("No recovery copy yet.");
  const next = normalize(raw);
  if (!await ask(`Switch to the recovery copy saved ${next.lastSavedAt?new Date(next.lastSavedAt).toLocaleString():"at an unknown date"} across all games (${((s) => `${s.copies} card ${s.copies === 1 ? "copy" : "copies"}, ${s.decks} deck${s.decks === 1 ? "" : "s"}`)(recoverySummary(next))})? ${owner?"The restored workspace will sync to your other devices.":"This changes guest data on this device only."} What you have now is saved as another recovery copy first.`)) return;
  if(await replaceWorkspace(next, { recovery: true, guard:current, notify:true, stamp:true, kind:"restore" })===false)return;
  render();
  toast("Recovery copy restored.");
};
A.reset = async () => {

  if (!await ask("Clear this device and sign out? Any existing account copy stays separate. A recovery copy is kept here; export a backup first if your latest changes have not synced.")) return;
  if (cloudInfo().user) await signOut();
  detachDeviceSync();
  clearAskConversations();
  closeJudge();
  rulesGuideOrigin = null;
  await replaceWorkspace(blank(), { recovery: true });
  go("#home");
};
A.loadExample = async () => {

  const hasData = [S.state, ...Object.values(S.state.tcg || {})].some((game) => ["collection", "decks", "wishlist", "references", "notes"].some((field) => game[field]?.length));
  if (hasData && !await ask("Replace all collections, decks, wishlists and notes across every game with example data? Your current workspace becomes the recovery copy.")) return;
  const names = ["Krenko, Mob Boss", "Goblin Instigator", "Sol Ring", "Arcane Signet", "Talrand, Sky Summoner", "Counterspell", "Mountain", "Island"];
  const st = blank();
  st.example = true;
  st.collection = names.filter((n) => meta(n)).map((n) => ({ id: uid(), name: n, qty: ["Mountain", "Island"].includes(n) ? 12 : 1, set: "", collectorNumber: "", finish: "nonfoil", condition: "Near Mint", language: "en", location: "Example", reserved: 0, printingVerified: false, raw: {} }));
  await replaceWorkspace(st, { recovery: true, notify: true });
  go("#collection");
};
A.persist = async () => {

  toast((await requestPersistence()) ? "Browser cleanup protection enabled. This is not an online backup." : "The browser did not enable cleanup protection. Keep an exported backup.");
  storageDetail();
};
A.install = async () => {

  if (!(await promptInstall())) {
    const guide = installGuide();
    openSheet(`<div class="sheet-head"><h2>${esc(guide.title)}</h2><button class="icon" data-act="closeSheet" aria-label="Close installation help">✕</button></div>${installHelpMarkup(guide)}`, {type:"install-help"});
  }
  if (S.ui.view === "home") render();
};
// Price alerts (all games).
A.priceAlert = (t) => {
  const { game: g, id, name } = t.dataset;
  const card=g==='mtg'?meta(name):T.cardOf(g,String(id).split('|')[0]),finish=String(id).split('|')[1] || (g==='mtg'?'nonfoil':'reference'),value=priceSeries(g,id).at(-1)?.[1] ?? quoteModel(g,card,finish)?.value ?? null;
  openSheet(alertSheet(g, id, name || "This card", value), { type: "alert", back:S.ui.sheetCtx });
};
A.priceAlertSave = async (t) => {

  const { game: g, id, name } = t.dataset,
    num = (x) => (x === "" || x == null || !(Number(x) > 0) || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100),
    below = num($("#alertBelow")?.value),
    above = num($("#alertAbove")?.value);
  const error=$("#priceAlertError"),alertCtx=S.ui.sheetCtx;
  if(below==null&&above==null){if(error)error.textContent="Enter a price above $0 in either field.";$("#alertBelow")?.focus();return;}
  if(below!=null&&above!=null&&below>=above){if(error)error.textContent="The lower price must be less than the upper price.";return;}
  setAlert(g, id, name, { below, above });
  // Ask once, while the tap counts as permission to ask.
  if (globalThis.Notification?.permission === "default") void Notification.requestPermission().catch(() => {});
  if(S.ui.sheetCtx===alertCtx){if(alertCtx?.back&&['card','tcard','buy','market'].includes(alertCtx.back.type)){openSheet('',alertCtx.back);refreshSheet();}else closeSheet();}
  toast("Alert saved. Checked while you use the app; no background monitoring.");
  render();
};
A.priceAlertClear = (t) => {
  setAlert(t.dataset.game, t.dataset.id, "", {});
  closeSheet();
  toast("Alert removed.");
  render();
};
onAlert((f) => {
  toast(alertText(f));
  try {
    if (globalThis.Notification?.permission === "granted") new Notification("CardStashy price alert", { body: alertText(f), icon: "icon-192.png", tag: `${f.game}:${f.id}` });
  } catch {}
});
C.setFinishEffects = t => {const saved=setFinishEffects(t.checked);if(!saved)t.checked=finishEffectsOn();toast(saved?"Saved card lighting preference on this device.":"Card lighting preference could not be saved. Your previous setting is kept.");};
C.setMotionTilt = t => {if(!setMotionTilt(t.checked)){t.checked=!t.checked;toast("Could not save tilt preference.");}else toast(t.checked?"Phone tilt on.":"Phone tilt off.");};
C.setHaptics = (t) => {
  const saved=setHaptics(t.checked);
  if(!saved)t.checked=hapticsOn();
  toast(saved?"Saved vibration preference on this device.":"Vibration preference could not be saved. Your previous setting is kept.");
  if (saved&&t.checked) haptic("success");
};
C.setAppSounds = (t) => { if (!setAudioSettings({ app: t.checked })) { t.checked = !t.checked; toast("Could not save the sound setting."); } };
C.setSoundOn = (t) => { if (!setAudioSettings({ on: t.checked })) { t.checked = !t.checked; toast("Could not save the sound setting."); return; } };
C.setMasterVolume = (t) => setAudioSettings({ master: Number(t.value) / 100 });
C.setSfxVolume = (t) => setAudioSettings({ sfx: Number(t.value) / 100 });
C.setMusicVolume = (t) => setAudioSettings({ music: Number(t.value) / 100 });
A.installLater = () => {
  dismissInstall();
  render();
};
onInstallable(() => S.ui.view === "home" && render());
A.clearCachedImages = async t => {
  if(t.disabled)return;
  t.disabled=true;
  const status=document.getElementById('storageActionStatus');
  try {
    const result=await cachedImages({clear:true});
    const message=result.available?`Cleared ${result.count} cached images. Your saved data and pending scans are unchanged.`:'Image cleanup is unavailable in this browser.';
    if(status?.isConnected)status.textContent=message;
    toast(message);await storageDetail();
  } catch {if(status?.isConnected)status.textContent='Image cleanup could not finish. Your saved data and pending scans are unchanged.';}
  finally {if(t.isConnected)t.disabled=false;}
};
async function storageDetail() {
  const el = $("#storageDetail"),breakdown=$('#storageBreakdown'),owner=cloudInfo().user?.id||null,generation=accountGeneration;
  try {
    const s=await persistenceStatus(),images=await cachedImages().catch(()=>({available:false,count:0}));
    if(!el?.isConnected||generation!==accountGeneration||(cloudInfo().user?.id||null)!==owner)return;
    el.textContent=`${s.usage!==undefined?`${storageSize(s.usage)} used by this site`:'Storage estimate unavailable'}${s.quota?` · about ${storageSize(s.quota,0)} allowed`:''}. ${s.persistent?'Browser cleanup protection is enabled.':s.persistent===false?'Device data may be removed by the browser under storage pressure.':'Browser cleanup protection could not be checked.'}`;
    let text='Unavailable',batch='Unavailable';
    try{text=`~${storageSize(localStorageFootprint()*2)}`;const scan=batchStorageSummary();batch=pendingScans(scan.count,scan.chars*2);}catch{}
    if(breakdown?.isConnected)breakdown.innerHTML=`<div><span>Pending scan captures</span><b>${esc(batch)}</b></div><div><span>Local browser data</span><b>${esc(text)}</b></div><div><span>Downloaded images</span><b>${images.available?images.count+' cached':'Unavailable'}</b></div><p class="foot">Sizes are estimates. Pending scans use a separate browser limit from total site storage. Other accounts’ pending scans are preserved.</p>`;
  } catch {if(el?.isConnected)el.textContent='Storage details are unavailable. Your saved data has not been changed.';}
}

/* =========================================================
   Boot
   ========================================================= */

function trackValue(state = S.state, previous = null, valueGames = null) {
  if (!valueHistoryReady || accountLocked) return;
  // A commit observes its validated draft, not the previous render's price map.
  // This is synchronous; restore the active workspace map before yielding.
  useMyPrices(state.myPrices);
  try {
    // Only changed owned-value inputs produce an observation. Preferences,
    // profile art, quote browsing and another game's edits are not price events.
    const changed = (a,b) => JSON.stringify(a ?? null) !== JSON.stringify(b ?? null);
    for (const g of ["ptcg", "ygo"]) if (valueGames?.includes(g) || previous && changed(previous.tcg?.[g]?.collection, state.tcg?.[g]?.collection)) T.trackTcgValue(g, T.collectionValue(g, state), state);
    if (!valueGames?.includes("mtg") && (valueGames || previous && !changed(previous.collection,state.collection) && !changed(previous.myPrices,state.myPrices))) return;
    const v = collectionValue(state.collection, S.catalog, state.printings, []);
    if (!state.collection.length && !state.valueHistory?.length) return;
    state.valueHistory = recordValuePoint(state.valueHistory, v.total, v.copies, homeValueCoverage(v));
  } finally { useMyPrices(S.state.myPrices); }
}

function valueHistories(state) { return JSON.stringify([state.valueHistory,state.tcg?.ptcg?.valueHistory,state.tcg?.ygo?.valueHistory]); }
function valueObservationDraft(state) { return {...state,tcg:Object.fromEntries(Object.entries(state.tcg||{}).map(([g,side])=>[g,{...side}]))}; }
function scheduleValueObservation() {
  if(valueObservationPending || !valueHistoryReady || accountLocked)return;
  const next=valueObservationDraft(S.state);trackValue(next);
  if(valueHistories(next)===valueHistories(S.state))return;
  const write=scopedCommit();valueObservationPending=true;
  // Existing account/workspace transaction boundary owns the save. No render writes.
  safely(write(()=>{}, {enrich:false,recordDeckWork:false,valueGames:["mtg"]}).finally(()=>{valueObservationPending=false;}));
}
function importReadyValueHistory() {
  if(!valueHistoryReady || accountLocked)return;
  const legacy=Object.fromEntries(['ptcg','ygo'].map(g=>[g,T.readLegacyTcgValueHistory(g)]));
  const next=valueObservationDraft(S.state);mergeLegacyGameHistories(next,legacy);
  if(valueHistories(next)===valueHistories(S.state))return;
  const write=scopedCommit();
  safely(write(state=>mergeLegacyGameHistories(state,legacy),{enrich:false,recordDeckWork:false,observeValue:false}));
}

// Background loads in game modules ask for a redraw.
globalThis.addEventListener?.("cardstashy-rerender", () => S.ui.view === "home" ? refreshHomeValueGlance() : render());
// Shared daily prices arrive in the background: redraw whichever price chart is open.
onSharedPrices(() => {
  refreshHomeValueGlance();
  const ctx = S.ui.sheetCtx;
  if (!ctx || !$("#sheet")?.open) return;
  if (ctx.type === "market") A.marketRange?.({ dataset: { range: ctx.range || "30" } });
  else if (["card", "tcard", "buy"].includes(ctx.type)) refreshSheet();
});
// Owned Magic and Yu-Gi-Oh! cards get daily server-side price history (sent at most every 20 days).
function watchCollectionPrices() {
  try {
    watchCards("mtg", S.state.collection.map((e) => e.printingId || meta(e.name)?.id).filter(Boolean));
    watchCards("ygo", (S.state.tcg?.ygo?.collection || []).map((e) => e.cardId).filter(Boolean));
  } catch {}
}
async function boot() {
  startTabGlide();
  startSearchHints({ ownedNames: (g) => (g === "mtg" ? S.state.collection : S.state.tcg?.[g]?.collection || []).map((e) => e?.name) });
  setTimeout(watchCollectionPrices, 8000);
  // The reference catalog never holds up the first screen: on a slow connection the app opens
  // with saved cards and adds the catalog when it arrives.
  const addRef = (ref) => { for (const c of ref?.cards || []) if (!S.catalog[key(c.name)] || (S.catalog[key(c.name)].checkedAt || "") < ref.snapshot_date) S.catalog[key(c.name)] = slim({ ...c, checkedAt: ref.snapshot_date }); };
  try {
    const r = await fetch("catalog.json", { signal: AbortSignal.timeout(2500) });
    if (r.ok) addRef(await r.json());
  } catch (e) {
    if (e?.name === "TimeoutError" || e?.name === "AbortError") fetch("catalog.json").then((r) => (r.ok ? r.json() : null)).then((late) => { if (late) { addRef(late); if (S.ui.view === "home") refreshHomeValueGlance(); else render(); } }).catch(() => {});
  }
  try {
    const cat = await readRecord(CATALOG_RECORD);
    if (cat && typeof cat === "object") Object.assign(S.catalog, cat);
  } catch {}
  await T.loadCache(readRecord);
  const saved = await readRecord(STORAGE);
  if (saved) {
    if (saved.cache && typeof saved.cache === "object" && Object.keys(saved.cache).length) {
      for (const [k, c] of Object.entries(saved.cache)) if (!S.catalog[k] || (c?.checkedAt || "") > (S.catalog[k].checkedAt || "")) S.catalog[k] = slim(c);
      S.catalogDirty = true;
    }
    S.state = normalize(saved);
  } else {
    try {
      const legacy = JSON.parse(localStorage.getItem("cardforge-v1"));
      if (legacy?.sample === false && legacy.collection)
        S.state.collection = Object.values(legacy.collection).filter((c) => c.qty > 0).map((c) => ({ id: uid(), name: c.name, qty: c.qty, set: "", collectorNumber: "", finish: "nonfoil", condition: "Near Mint", language: "en", location: "Earlier CardStashy", reserved: c.reserved || 0, printingVerified: false, raw: {} }));
    } catch {}
  }
  const restored=historyEntry(history.state,location.hash);
  if(restored)S.state.settings.game=restored.game;
  activeEntry=restored || makeEntry(T.game(),normalizeRoute(location.hash),0);
  replaceEntry(activeEntry);
  // Durable writes start only after the owner/revision boundary is opened.
  // No navigation may write the blank workspace while boot is reading storage.
  // Re-read history after the await: a Back/Forward during startup owns this visit.
  const latest=historyEntry(history.state,location.hash);
  navigationReady=true;
  decorateShell();
  await navigate({game:latest?.game || T.game(),hash:normalizeRoute(location.hash),entry:latest || makeEntry(T.game(),normalizeRoute(location.hash),0),mode:"boot"});
  render();
  observeShellHeader();
  watchPlayDeviceEligibility({game:T.game,onChange:()=>{
    // A resize must not tear down a live match, pregame, account opening, or
    // another route. Setup state remains in playSetup across the device guard.
    if(!accountLocked&&!playStarting&&!playerMatRoot&&S.ui.view==='play'&&T.game()==='mtg')refreshPlayMenu();
  }});
  warmNativePlay();
  let accountOpenedOnce=false;
  initCloud({
    accountFirst:true,
    readSyncBaseline:owner=>readRecord(syncBaselineKey(owner)),
    saveSyncBaseline:(owner,revision,state)=>{const generation=accountGeneration;return queueWorkspaceWrite(async()=>{
      if(accountLocked||generation!==accountGeneration||cloudInfo().user?.id!==owner)throw Error('Account changed before saving sync baseline.');
      const baseline=createSyncBaseline(owner,revision,state),existing=await readRecord(syncBaselineKey(owner));
      if(accountLocked||generation!==accountGeneration||cloudInfo().user?.id!==owner)throw Error('Account changed before saving sync baseline.');
      if(JSON.stringify(existing)===JSON.stringify(baseline))return;
      await writeRecord(syncBaselineKey(owner),baseline,{guardRecord:{...accountWorkspaces.guard,advance:false}});
    });},
    reconciled:()=>{if(!accountLocked&&!valueHistoryReady){valueHistoryReady=true;importReadyValueHistory();}},
    recovered:()=>{if(settingsPopup.isOpen)settingsPopup.refresh();},
    accountChanged: () => {
      invalidateAiAuth();clearAiReviews();
      dismissConditionInfo();aiMatchups.reset();resetMatchups();matchupImport=null;
      accountLocked=true;valueHistoryReady=false;accountGeneration++;workspaceVisitRevision++;lastUndo=null;closePlayerMat();
      community.reset();deckBoxTransitions.reset();clearConditionAttempts();conditionScheduler=createConditionRefreshScheduler();
      clearAskConversations();closeJudge();rulesGuideOrigin=null;
      scanCtx.accountChanged?.();profilePicker.close(true);headerPicker.close(true);
      settingsPopup.close(false);clearGameContext();disclosureStates.clear();
      endHold();heldTarget=null;lastActTarget=null;
      S.ui=structuredClone(accountUiDefaults);T.resetPersonalUi();
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      render();
    },
    switchWorkspace:(owner,meta)=>queueWorkspaceWrite(async()=>{
      const result=await accountWorkspaces.switchTo(owner,meta);
      if(result.migrationBackup&&!isEmptyWorkspace(result.migrationBackup))download('CardStashy_Device_Before_Account_Isolation.json',JSON.stringify(backupEnvelope(result.migrationBackup)),'application/json');
      setAccountScope(owner,result.previous);
      S.state=result.state;conditionWorkspaceRevision++;lastUndo=null;
      return result;
    }),
    canSync:()=>accountWorkspaces.current(),
    accountOpened:()=>{
      accountLocked=false;clearGameContext();queueMicrotask(()=>community.refresh());
      // Device price histories are private records too; never touch a previous
      // owner's legacy keys while the current account is still being resolved.
      // Observations begin after cloud reconciliation, not before it.
      const game=GAMES[S.state.settings.game]?S.state.settings.game:'mtg';
      const hash=accountOpenedOnce?'#home':normalizeRoute(location.hash);accountOpenedOnce=true;
      installNavigation({game,hash,mode:'workspace',entry:makeEntry(game,hash,activeEntry?.index||0)});
      loadSetIndex(); // hydrate the new UI after its account reset, including other games
      render();
      if(shouldTour()&&!location.hash.startsWith('#shared'))setTimeout(()=>{if(!accountLocked&&shouldTour())openTour(tourArt());},600);
    },
    passwordRecovery: () => { S.ui.settingsTab = "account"; go("#settings"); },
    getState: () => stripCache(S.state),
    // Replace this device's workspace with the account copy.
    apply: async (data,{owner,current}={}) => {
      let cloudBaseline;
      owner ||= cloudInfo().user?.id;
      const applied = await replaceWorkspace(() => {
        const incoming=normalize(data);
        cloudBaseline=stripCache(structuredClone(incoming));
        incoming.settings.game=S.state.settings.game;
        for(const [target,local] of [[incoming,S.state],...['ptcg','ygo'].map(game=>[incoming.tcg[game],S.state.tcg?.[game]])]){
          target.activeDeck=local?.activeDeck&&target.decks?.some(deck=>deck.id===local.activeDeck)?local.activeDeck:null;
        }
        // Same-account observations from this device remain useful on cloud
        // adoption. Incoming workspace wins duplicate dates; holdings are not merged.
        incoming.valueHistory=mergeValueHistory(S.state.valueHistory,incoming.valueHistory);
        for(const game of ['ptcg','ygo'])incoming.tcg[game].valueHistory=mergeValueHistory(
          mergeValueHistory(T.readLegacyTcgValueHistory(game),S.state.tcg?.[game]?.valueHistory),
          incoming.tcg[game].valueHistory);
        return incoming;
      }, {
        recovery: (state) => !isEmptyWorkspace(state),
        // Account changes while this operation waits must not load the old account.
        guard: () => !accountLocked && !!owner && cloudInfo().user?.id === owner && (!current || current()),
      });
      if (!applied) return false;
      render();refreshProfileAvatar();
      setTimeout(autoEnrich, 200);
      return {cloudBaseline};
    },
    backup: async (state,label,file,metadata={}) => {
      const owner=metadata.owner||cloudInfo().user?.id||null,generation=accountGeneration;
      await queueWorkspaceWrite(async()=>{
        const current=()=>!accountLocked&&generation===accountGeneration&&(cloudInfo().user?.id||null)===owner;
        if(!current())throw Error('Account changed before saving recovery.');
        const raw=await readRecord(recoveryKey(owner));
        if(!current())throw Error('Account changed before saving recovery.');
        const journal=appendRecoverySnapshot(raw,createRecoverySnapshot(state,{...metadata,owner,label}));
        await writeRecords([[recoveryKey(owner),journal],[RECOVERY,state]],accountStorageOptions());
      });
      if(file)download(`CardStashy_Backup_${fileSafe(label)}_${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(backupEnvelope(state)),"application/json");
    },
    status: ([text, cls]) => setSaveStatus(text, cls),
    changed: () => {
      refreshProfileAvatar();
      if (accountLocked||["settings","community"].includes(S.ui.view)||settingsPopup.isOpen) render();
    },
    // A conflict stays safely paused until the user opens Account settings.
    decide: () => { if(settingsPopup.isOpen)settingsPopup.refresh();else if(S.ui.view==="settings")render(); },
  }).catch(() => {}).finally(() => $("#app").classList.add("ready"));
  window.addEventListener('storage',async event=>{
    if(event.key!=='cardstashy-workspace-changed'||accountLocked)return;
    if(!await accountWorkspaces.current()){
      accountLocked=true;accountGeneration++;closePlayerMat();invalidateAiAuth();clearAiReviews();pauseLocalConflict();
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      render();
    }
  });
  if ("serviceWorker" in navigator) {
    // The app opens from its saved copy. A release that arrives in the first moments, before anything
    // has been touched, is switched to straight away; otherwise it is used from the next open.
    // A tab left open (phones keep them for days) checks for a release each time it comes back,
    // and switches to it in the same untouched moment, or the next time it comes back.
    const updating = !!navigator.serviceWorker.controller;let opened = Date.now(), touched = false, waiting = false, checked = 0, registration = null;
    const quiet = () => !document.querySelector("dialog[open]") && !/^#\/?(play|scan)/.test(location.hash) && !document.activeElement?.matches?.("input,textarea,select,[contenteditable]") && ![...document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea")].some((f) => f.value && f.value !== f.defaultValue);
    for (const type of ["pointerdown", "keydown"]) addEventListener(type, () => { touched = true; }, { capture: true });
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (updating && !touched && Date.now() - opened < 12000 && quiet()) location.reload(); else waiting = true; });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      if (waiting && quiet()) return location.reload();
      opened = Date.now(); touched = false;
      if (registration && opened - checked > 600000) { checked = opened; registration.update().catch(() => {}); }
    });
    // A desktop tab that is never hidden kept the old page for as long as it stayed open (seen 13 Nov: a page from before the
    // no-AI search was still on screen after two releases). So a tab in view also checks every 15 minutes, and a release that
    // is waiting is switched to on the next move to another page, when nothing is open or typed.
    setInterval(() => { if (document.visibilityState === "visible" && registration && Date.now() - checked > 600000) { checked = Date.now(); registration.update().catch(() => {}); } }, 900000);
    addEventListener("hashchange", () => { if (waiting && quiet()) setTimeout(() => { if (waiting && quiet()) location.reload(); }, 0); });
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((r) => { registration = r; checked = Date.now(); }).catch(() => {});
  }
  // Scryfall role tags arrive after first paint; redraw Magic pages so Deck Power counts them.
  // TCGplayer prices for printings Scryfall leaves unpriced arrive in the background.
  window.addEventListener("cf:tcg-prices", () => { refreshHomeValueGlance(); if (S.ui.sheetCtx?.type === "card" && $("#sheet").open) refreshSheet(); else if (S.ui.view !== "home") render(); });
  window.addEventListener("cf:mtg-synergy", () => { if ((S.state.settings?.game || "mtg") === "mtg") refreshSheet?.(); });
  window.addEventListener("cf:mtg-tags", () => { if ((S.state.settings?.game || "mtg") === "mtg") render(); });
  window.addEventListener("online", () => {
    setSaveStatus("Online", "ok");
    autoEnrich();
  });
  setTimeout(autoEnrich, 400);
  window.addEventListener("offline", () => setSaveStatus("Offline", "bad"));
}

boot().catch((e) => {
  $("#content").innerHTML = `<section class="empty"><h3>CardStashy couldn’t open your saved data</h3><p>${esc(e.message)}</p><p class="muted small">Nothing was deleted. Close other CardStashy tabs and retry.</p><button class="btn" onclick="location.reload()">Retry</button></section>`;
});

C.tradeOption=t=>{const ctx=S.ui.sheetCtx;if(!['card','tcard'].includes(ctx?.type))return;const f=t.dataset.field;if(!['mode','tolerance','credit','valuation','targetEntry'].includes(f))return;ctx.tradeOptions ||= {};ctx.tradeOptions[f]=['mode','valuation','targetEntry'].includes(f)?t.value:Number(t.value);refreshSheet();};

// All new-deck entry points share the same compact setup. Existing saved-deck optimization stays separate.
A.homeRandomDeck=A.randomDeckOptions=()=>{deckExperience.open({game:T.game()});return A.flowRandom();};
// Random Commander is a Magic Commander deck around a random commander-eligible card, whatever format was last used.
A.randomDeck=()=>{deckExperience.open({game:'mtg',format:'Commander',commanderLock:true});return A.flowRandom();};

A.checkRelease=async()=>{await checkRelease();settingsPopup.refresh();};
document.addEventListener('toggle',e=>{if(e.target.matches?.('details[data-release-item]')&&e.target.open){acknowledgeRelease(e.target.dataset.releaseItem);e.target.querySelectorAll('.release-dot').forEach(n=>n.remove());}},true);
// Android app: Update downloads in the app and opens Android's installer; browsers on Android phones are offered the app.
const paintUpdate=()=>paintAppUpdate(document,{home:S.ui.view==='home'});
A.appUpdate=()=>startAppUpdate();A.appUpdateInstall=()=>installAppUpdate();A.appUpdateCancel=()=>cancelAppUpdate();A.appUpdateLater=()=>dismissAppBanner();A.appHaveIt=()=>markAppInstalled();detectInstalledApp().then(found=>{if(found)paintAppUpdate(document,{home:true});});
onAppUpdate(paintUpdate);onReleaseChange(paintUpdate);
{const updated=justUpdated();if(updated)setTimeout(()=>toast(`CardStashy updated to ${updated}. What’s new is in Settings.`),1200);}
onReleaseChange(()=>{refreshProfileAvatar();document.querySelectorAll('.release-dot,[data-release-unread]').forEach(n=>{if(!releaseState().unread)n.remove();});});
void checkRelease();
