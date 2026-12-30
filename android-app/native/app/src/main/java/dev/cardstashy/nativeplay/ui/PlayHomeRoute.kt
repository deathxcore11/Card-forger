package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.unit.dp
import androidx.compose.ui.platform.LocalContext
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.play.PlayMath
import dev.cardstashy.nativeplay.play.PlayRules
import dev.cardstashy.nativeplay.play.Progress
import dev.cardstashy.nativeplay.play.SetFacts
import kotlinx.coroutines.launch

internal const val SITE_PLAY = "https://cardstashy.com/#play"

/**
 * Play mode's root: the native Play home on the account's /api/progress state (the device copy
 * first, then the server's), with the day's log-in stamp and Story progress like the web asks for
 * them. Signed out, the same deck stage uses the bundled starter decks. Pages not ported yet open the site's own.
 */
@Composable
fun PlayHomeRoute(onQuickPlay: () -> Unit, onLobby: (String) -> Unit = { onQuickPlay() }, onCollection: () -> Unit, onSignIn: () -> Unit, onWeb: (String) -> Unit, onTrunk: () -> Unit = {}, onDecks: () -> Unit = {}, onStory: () -> Unit = {}, onAdventures: () -> Unit = {}, onAchievements: (String?) -> Unit = {}, onShop: (tab: String, set: String?) -> Unit = { _, _ -> }, onQuickWith: (String) -> Unit = { onLobby("quick") }, onQuickNow: (() -> dev.cardstashy.nativeplay.match.Pick.Soon) -> Boolean = { false }, onQuickFormat: (String) -> Unit = { onLobby("quick") }, onPracticeWith: (id: String, format: String) -> Unit = { _, _ -> onLobby("practice") }, host: AdventureHost? = null,
                  onDemo: (dev.cardstashy.nativeplay.match.Pick.Demo) -> Unit = { onQuickPlay() }) {
    val session by Account.session.collectAsState()
    val profile by Account.profile.collectAsState()
    val state by Progress.state.collectAsState()
    val refs by Progress.storyRefs.collectAsState()
    val deeds by Progress.deeds.collectAsState()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    if (session == null) {
        SignedOutHome(PlayRules.load(context), top = { TopBarItems(Mode.PLAY, null, null, unread = false, onSwitch = onCollection, onProfile = onSignIn) },
            onQuickPlay = onQuickPlay, onSignIn = onSignIn, onDemo = onDemo)
        return
    }
    // The day's log-in reward shows once, as a pop-up, on the first visit of the day (fresh from the server).
    var daily by androidx.compose.runtime.remember(session?.userId) { androidx.compose.runtime.mutableStateOf<JsonObject?>(null) }
    var attempt by androidx.compose.runtime.remember(session?.userId) { androidx.compose.runtime.mutableIntStateOf(0) }
    LaunchedEffect(session?.userId, attempt) {
        Progress.loadCached()
        Progress.refresh()
        if (Progress.state.value == null) return@LaunchedEffect
        Progress.login()?.takeIf { it.get("fresh")?.let { f -> f.isJsonPrimitive && f.asBoolean } == true }?.let { daily = it }
        Progress.refreshStory(); Progress.refreshDeeds()
    }
    val rules = PlayRules.load(context)
    // Wrapper art and set names for the sets this page shows (the web's facts.ensure); the Trunk asks for its own.
    LaunchedEffect(state, refs) {
        val s = state ?: return@LaunchedEffect
        val codes = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) { buildList {
            // The Story card's packs first: they are the first thing on the page.
            val now = PlayMath.storyHome(refs ?: emptyList(), rules.acts.size).act
            rules.acts.firstOrNull { it.act == now }?.packs?.forEach { add(it.first) }
            (s.get("packs") as? JsonArray)?.forEach { (it as? JsonObject)?.get("set")?.takeIf { e -> e.isJsonPrimitive }?.asString?.let(::add) }
            (s.get("shop") as? JsonArray)?.take(12)?.forEach { (it as? JsonObject)?.get("code")?.takeIf { e -> e.isJsonPrimitive }?.asString?.let(::add) }
            rules.acts.forEach { a -> a.sets.forEach { add(it.first) } }
        }.distinct() }
        SetFacts.ensure(codes)
    }
    // The site's glass ambient: today's card (the Collection home's hero), blurred behind Play.
    val ambient by androidx.compose.runtime.produceState<String?>(null) {
        value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            runCatching { (dev.cardstashy.nativeplay.account.Http.call("GET", "https://cardstashy.com/api/daily-card?game=mtg") as? JsonObject)
                ?.getAsJsonObject("card")?.get("art")?.asString }.getOrNull()
        }
        // L1: with no picture, or a theme that does not draw it, the opening screen has nothing more to wait for here.
        if (value == null || !(AppSettings.glass || AppSettings.theme == "aura")) HomeStart.picture.value = true
    }
    // The upright home's stage (polish brief 1): the deck last worked on, as the opening screen's fan picks it.
    val facts by dev.cardstashy.nativeplay.play.CardFacts.cards.collectAsState()
    val revision by dev.cardstashy.nativeplay.account.Decks.fullRevision.collectAsState()
    val workspace by androidx.compose.runtime.produceState<JsonObject?>(null, session?.userId, revision) {
        value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            runCatching { dev.cardstashy.nativeplay.account.Decks.fullCopy(context)?.let { com.google.gson.JsonParser.parseString(it).asJsonObject } }.getOrNull() }
    }
    val lastDeck = androidx.compose.runtime.remember(workspace) { Opening.lastDeck(workspace) }
    val homeDeck = androidx.compose.runtime.remember(lastDeck, facts) { lastDeck?.let { homeDeckOf(it) } }
    // The stage's decks: yours, then the free Commander decks (the app's own copy at once, the site's when it answers). Built off the main
    // thread, and a moment after the last change, so a burst of card facts is one rebuild.
    val free by dev.cardstashy.nativeplay.play.TableDecks.free.collectAsState()
    LaunchedEffect(Unit) { dev.cardstashy.nativeplay.play.TableDecks.bundledFree(context); dev.cardstashy.nativeplay.play.TableDecks.loadFree() }
    var stage by androidx.compose.runtime.remember(session?.userId) { androidx.compose.runtime.mutableStateOf<StageDecks.Built?>(null) }
    LaunchedEffect(workspace, state, facts, free) {
        if (state == null) return@LaunchedEffect
        if (stage != null) kotlinx.coroutines.delay(250)
        val b = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) { runCatching { StageDecks.build(context, state, workspace, free.orEmpty()) }.getOrNull() } ?: return@LaunchedEffect
        // Swapping a card can leave the name, count and cover unchanged. Play still needs the current list.
        stage = b
        dev.cardstashy.nativeplay.play.CardFacts.wantNames(StageDecks.names(b.raw))
    }
    // Quick Play's deck on the home: one the lobby accepts, so one press of Play starts the match (Randall's recording 18 Nov). There is always one: a free deck when none of yours is complete.
    val quickDeck = stage?.decks?.firstOrNull { it.missing == 0 }
    var opener by androidx.compose.runtime.remember(session?.userId) { androidx.compose.runtime.mutableStateOf<PackResult?>(null) }
    val s = state
    // E6a: how long Play Home took from opening to its first drawn frame with the binder in hand (one log line per open).
    val openedAt = androidx.compose.runtime.remember { android.os.SystemClock.elapsedRealtime() }
    if (s != null) LaunchedEffect(Unit) { androidx.compose.runtime.withFrameNanos { }; val ms = android.os.SystemClock.elapsedRealtime() - openedAt; if (HomeStart.ms == null) HomeStart.ms = ms; android.util.Log.i("CardStashy", "home first frame $ms ms") }
    if (s == null) {
        Box(Modifier.fillMaxSize().playBackdrop(), contentAlignment = Alignment.Center) {
            BinderOpening("Opening your binder…") { attempt++ }
            Box(Modifier.align(Alignment.TopCenter).statusBarsPadding()) {
                TopBarItems(Mode.PLAY, profile?.avatarUrl, profile?.name, unread = false, onSwitch = onCollection, onProfile = onSignIn)
            }
        }
        return
    }
    val tz = java.util.TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 60000
    val story = PlayMath.storyHome(refs ?: emptyList(), rules.acts.size)
    fun setName(code: String) = (s.get("shop") as? JsonArray)?.firstNotNullOfOrNull { (it as? JsonObject)?.takeIf { o -> o["code"]?.asString == code }?.get("name")?.asString }
        ?: SetFacts.set(code)?.name ?: code.uppercase()
    // Opening: the server rolls the pack, then the opener plays it (app.js playEconOpen).
    // Progress rethrows a refused claim or buy; say why, as the Shop does, instead of letting it end the app.
    fun run(block: suspend () -> Unit) { scope.launch {
        try { block() } catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (e: Exception) { android.widget.Toast.makeText(context, e.message ?: "Try again in a moment.", android.widget.Toast.LENGTH_LONG).show() }
        runCatching { Progress.refresh(); Progress.refreshDeeds() }
    } }
    val act = PlayHomeActions(
        // A game is its own mode (Randall 7 Dec): it launches straight from Play.
        mode = { m -> when (m) { "quick", "practice", "social" -> onLobby(m); else -> StageModes.game(m)?.let { g -> host?.let { g.launch(it) } } ?: onWeb(SITE_PLAY) } },
        story = { onStory() },
        view = { when (it) { "switch" -> onCollection(); "collection" -> onTrunk(); "decks" -> onDecks(); "deeds" -> onAchievements(null); "quests" -> onAchievements("quests"); "shop" -> onShop("sets", null); "packs" -> onShop("packs", null); "forge" -> onShop("forge", null)
            // Build a deck: the app's own finder on Play Decks (not the website).
            "finder" -> { DecksOpen.ask.value = DecksAsk.Finder; onDecks() }; else -> onWeb(SITE_PLAY) } },
        claim = { kind, id -> run { Progress.claim(kind, id, null) } },
        claimDeed = { id, step -> run { Progress.claim("ach", id, step) } },
        forge = { to, times -> run { Progress.forge(to, times) } },
        openPack = { id ->
            // The pack is on screen the instant it is tapped and gathers power while the server rolls it.
            if (opener == null) {
                val code = (s.get("packs") as? JsonArray)?.firstNotNullOfOrNull { (it as? JsonObject)?.takeIf { o -> o["id"]?.asString == id }?.get("set")?.asString } ?: ""
                val waiting = loadingPack(code, setName(code))
                opener = waiting
                scope.launch {
                    val opened = try {
                        openPlayPack(id, ::setName)
                    } catch (e: kotlinx.coroutines.CancellationException) {
                        throw e
                    } catch (e: Exception) {
                        if (opener === waiting) android.widget.Toast.makeText(context, e.message ?: "That pack didn't open. Try again in a moment.", android.widget.Toast.LENGTH_LONG).show()
                        null
                    }
                    if (opener === waiting) opener = opened
                }
            } },
        buy = { code -> run { Progress.buy(code) } },
        // A deck tile (and the Thor's Open deck) opens that deck on Play Decks.
        deck = { id -> DecksOpen.ask.value = DecksAsk.Deck(id); onDecks() },
        set = { onShop("sets", it) },
        // The match opens on the press, with the opponent chosen while the deck was on the stage; the lobby takes over when it can't (no signal).
        play = { id -> val d = stage?.raw?.firstOrNull { it.id == id && it.unlocked }
            if (d == null || !onQuickNow { QuickAhead.take(context, d, session?.userId) }) onQuickWith(id) },
        ready = { id, chosen -> stage?.raw?.firstOrNull { it.id == id && it.unlocked }?.let { QuickAhead.prepare(context, it, session?.userId, chosen) } },
        quickFormat = { onQuickFormat(it) },
        practice = { onPracticeWith(it.id, it.format) },
    )
    androidx.compose.foundation.layout.Box(Modifier.fillMaxSize()) {
    // .pack-dialog::backdrop: #05060be6 over a 16 px blur of the page.
    androidx.compose.foundation.layout.Box(Modifier.fillMaxSize().then(if (opener != null) Modifier.blur(16.dp) else Modifier)) {
    PlayHome(PlayHomeData(s, rules, story, PlayMath.playDay(tz), session?.userId ?: "", ambient, deeds, quickDeck, lastDeck = homeDeck, decks = stage?.decks.orEmpty(), quiet = opener != null || daily != null),
        top = { TopBarItems(Mode.PLAY, profile?.avatarUrl, profile?.name, unread = false, onSwitch = onCollection, onProfile = onSignIn) },
        act = act,
        nav = { PlayNav(PlayTab.HOME, { t -> when (t) { PlayTab.HOME -> {}; PlayTab.TRUNK -> onTrunk(); PlayTab.DECKS -> onDecks(); PlayTab.TROPHIES -> onAchievements(null); PlayTab.SHOP -> onShop("sets", null) } }) })
    }
    daily?.let { LoginRewardPopup(it, rules.loginWeek) { daily = null } }
    opener?.let { first ->
        val close = { opener = null; scope.launch { Progress.refresh(); Progress.refreshDeeds() }; Unit }
        androidx.activity.compose.BackHandler(onBack = close)
        val next = nextWaitingPack(s, first.set)
        PackOpening(first, onNext = next?.let { id -> suspend { openPlayPack(id, ::setName) }}, onClose = close)
    }
    }
}

/** E6a: how long Play Home took to its first drawn frame the first time it opened in this run (Settings, Help shows it). */
object HomeStart {
    @Volatile var ms: Long? = null
    /** Loading brief L1: Play home's one remote picture (the blurred daily card) is decoded, or there is none to wait for. */
    val picture = kotlinx.coroutines.flow.MutableStateFlow(false)
}
