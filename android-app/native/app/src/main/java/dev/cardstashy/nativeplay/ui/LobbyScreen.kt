package dev.cardstashy.nativeplay.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.type
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridScope
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.engine.ForgeService
import dev.cardstashy.nativeplay.match.EngineNames
import dev.cardstashy.nativeplay.match.MetaDecks
import dev.cardstashy.nativeplay.match.Pick
import dev.cardstashy.nativeplay.match.QuickOpponent
import dev.cardstashy.nativeplay.match.QuickPower
import dev.cardstashy.nativeplay.play.MatchRecord
import kotlinx.coroutines.joinAll
import kotlinx.coroutines.async
import dev.cardstashy.nativeplay.play.CardFacts
import kotlinx.coroutines.delay
import androidx.compose.ui.platform.LocalDensity
import dev.cardstashy.nativeplay.play.FriendRooms
import dev.cardstashy.nativeplay.play.Decks as PlayRules
import dev.cardstashy.nativeplay.play.Progress
import dev.cardstashy.nativeplay.play.RandomBuild
import dev.cardstashy.nativeplay.play.TableDecks
import dev.cardstashy.nativeplay.play.PlayDeckImport
import dev.cardstashy.nativeplay.play.PlayDeckSaver
import dev.cardstashy.nativeplay.play.Trunk
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.withContext
import kotlinx.coroutines.Dispatchers
import dev.cardstashy.nativeplay.account.Decks as Workspace

/**
 * The Quick Play and Practice lobby, play-menu.js playMenuMarkup (lobby view) with app.js's handlers:
 * the head (back, format sheet, Invite a friend in Practice), the two seats with the VS medallion, the start
 * bar (status, CPU level in Practice, the gold plate), and the deck browser for the seat being filled.
 * Quick Play lists only your decks (Play + Collection) and greys out any deck missing Trunk cards
 * (Randall 3 Nov 22:31Z-23:06Z); Practice browses Mine / Precons / Community / Meta / Random for either seat.
 */

// ---------------------------------------------------------------- model (play-setup.js, the parts the lobby reads)

/** A deck in a seat: [raw] is the whole list ({name, format, commander, cards, side}); [source] "saved" or a source kind. */
data class SeatDeck(val raw: JsonObject, val source: String) {
    private fun s(k: String) = raw.get(k)?.takeIf { it.isJsonPrimitive }?.asString ?: ""
    val id get() = s("id"); val name get() = s("name").ifBlank { "Untitled deck" }; val format get() = s("format"); val commander get() = s("commander")
    val count get() = raw.getAsJsonArray("cards")?.sumOf { (it as? JsonObject)?.get("qty")?.takeIf { q -> q.isJsonPrimitive }?.asDouble?.toInt() ?: 0 } ?: 0
    val side get() = raw.getAsJsonArray("side")?.sumOf { (it as? JsonObject)?.get("qty")?.takeIf { q -> q.isJsonPrimitive }?.asDouble?.toInt() ?: 0 } ?: 0
}

class LobbyModel(style: String) {
    var style by mutableStateOf(style)                   // "quick" | "practice"
    var format by mutableStateOf("Commander")             // play-setup.js reset(): Commander
    /** play-setup.js match.difficulty: the CPU level, saved on this device (savedCpuLevel); Quick Play aims its match at it. */
    var difficulty: String get() = CpuLevel.level.value; set(v) { CpuLevel.set(v) }
    var player by mutableStateOf<SeatDeck?>(null)
    var opponent by mutableStateOf<SeatDeck?>(null)
    var inspected by mutableStateOf("player")
    var source by mutableStateOf("yours")
    /** 0.4.59 T8: Quick Play's format chip, null for All (the format Play uses is the chosen deck's own, [format]). */
    var pickFormat by mutableStateOf<String?>(null)
    var query by mutableStateOf("")
    var inspectOpen by mutableStateOf(false)
    var formatOpen by mutableStateOf(false)
    var quickBusy by mutableStateOf(false)
    var quickError by mutableStateOf<String?>(null)
    var quickMatch by mutableStateOf<QuickOpponent.Result?>(null)
    var error by mutableStateOf<String?>(null)
    // play-setup.js draft / import state (importPaste, reviewImport).
    var pasteOpen by mutableStateOf(false)
    var draftName by mutableStateOf("")
    var draftText by mutableStateOf("")
    var importStatus by mutableStateOf("idle")             // idle | parsing | resolving | review | selected | error
    var importBusy by mutableStateOf(false)
    var warnings by mutableStateOf<List<String>>(emptyList())
    var unresolved by mutableStateOf<List<String>>(emptyList())
    var candidate by mutableStateOf<JsonObject?>(null)
    var importTicket = 0
    val importReady get() = importStatus == "review" || importStatus == "ready"
    val quick get() = style == "quick"
    val social get() = style == "social"
    /** Friends: the room you opened or the invite you hold (play-forge-host-client.js createFriendRooms). */
    sealed interface Room {
        data object Idle : Room
        data object Busy : Room
        data class Waiting(val roomId: String, val invite: String, val deck: SeatDeck? = null, val format: String? = null) : Room
        data class Guest(val invite: String, val format: String, val from: String? = null, val roomId: String? = null) : Room
    }
    var room by mutableStateOf<Room>(Room.Idle)
    var roomNote by mutableStateOf<String?>(null)
    var inviteText by mutableStateOf("")
    var challenges by mutableStateOf<List<FriendRooms.Challenge>>(emptyList())
    /** app.js A.playChallenge: the friend a challenge names (community overview person); the room then opens only for them. */
    var target by mutableStateOf<JsonObject?>(null)
    /** A room left open when a new challenge replaced it (A.playFriendCancel), cancelled by the lobby. */
    var staleRoom by mutableStateOf<String?>(null)
    /** A.playChallenge: the Friends lobby, your own open room cancelled, the friend in the seat. */
    fun challenge(person: JsonObject) {
        (room as? Room.Waiting)?.let { staleRoom = it.roomId }
        style = "social"; inspectOpen = false; formatOpen = false; roomNote = null
        if (room !is Room.Guest) room = Room.Idle
        if (format !in FriendRooms.FORMATS) configureFormat(FriendRooms.FORMATS.first())
        target = person.deepCopy()
    }
    val targetName get() = target?.let { t -> listOf("label", "username", "display_name").firstNotNullOfOrNull { k -> t.get(k)?.takeIf { it.isJsonPrimitive }?.asString?.ifBlank { null } } ?: "Friend" }
    /** A deck page's Practice (app.js A.deckPlayCpu): the saved deck to seat as yours once the lobby's decks are in. */
    var pendingDeck by mutableStateOf<String?>(null)
    /** A.deckPlayCpu: Practice, the deck's format when the table plays it, then that deck in your seat (selectDeck(id,'player')). */
    fun practiceWith(deckId: String, format: String) {
        style = "practice"
        if (format in LIVE_FORMATS) configureFormat(format)
        quickBusy = false; quickError = null; quickMatch = null
        inspectOpen = false; pendingDeck = deckId
    }
    /** Play home's Play (polish brief 1): this deck into Quick Play at once; if it can't play, the lobby stays open on it. */
    var autoStart by mutableStateOf(false)
    fun quickWith(deckId: String) {
        style = "quick"; quickBusy = false; quickError = null; quickMatch = null
        player = null; opponent = null
        inspectOpen = false; pendingDeck = deckId; autoStart = true
    }
    /** updateDraft: any change retires the previous preview. */
    fun updateDraft(name: String = draftName, text: String = draftText) {
        if (name != draftName || text != draftText) { draftName = name; draftText = text; importTicket++; candidate = null; importBusy = false; importStatus = "idle"; error = null; warnings = emptyList(); unresolved = emptyList() }
    }
    /** The seat the browser fills: always yours in Quick Play. */
    val browseSeat get() = if (quick || social) "player" else inspected
    fun seat(k: String) = if (k == "player") player else opponent
    fun put(k: String, d: SeatDeck?) { if (k == "player") { player = d; if (quick) { opponent = null; quickMatch = null } } else opponent = d }
    fun configureFormat(f: String) { if (f != format) { player = null; opponent = null; inspected = "player"; quickMatch = null; importTicket++; candidate = null; importBusy = false; importStatus = "idle"; warnings = emptyList(); unresolved = emptyList() }; format = f; error = null; quickError = null }
}

/** play-setup.js CPU_LEVEL_KEY / savedCpuLevel: the CPU level last chosen, kept on this device (Medium until one is). */
object CpuLevel {
    private const val KEY = "cardstashy.practiceCpuLevel"
    private var prefs: android.content.SharedPreferences? = null
    val level = mutableStateOf("Medium")
    fun init(context: android.content.Context) {
        if (prefs != null) return
        prefs = context.applicationContext.getSharedPreferences("play-setup", android.content.Context.MODE_PRIVATE)
        level.value = prefs?.getString(KEY, null)?.takeIf { it in listOf("Easy", "Medium", "Hard") } ?: "Medium"
    }
    fun set(v: String) { if (v == level.value) return; level.value = v; runCatching { prefs?.edit()?.putString(KEY, v)?.apply() } }
}

/** The lobby's sources besides your decks (play-deck-sources.js PLAY_DECK_SOURCES). */
private val SOURCES = listOf("yours" to "Your decks", "precons" to "Precons", "community" to "Community", "meta" to "Meta", "random" to "Random")
/** 0.4.59 T8: Quick Play's source tabs (Randall 10 Nov 23:15Z: yours, precons and meta), Yours first. */
private val QUICK_SOURCES = listOf("yours" to "Yours", "precons" to "Precons", "meta" to "Meta")
internal val LIVE_FORMATS = listOf("Standard", "Commander", "Modern", "Pioneer", "Legacy", "Vintage", "Pauper", "Standard Brawl")
private val FORMAT_GROUPS = listOf(
    "60-card constructed · 20 life" to listOf("Standard" to "Recent sets", "Pioneer" to "Return to Ravnica onward", "Modern" to "8th Edition onward",
        "Legacy" to "All sets, ban list", "Vintage" to "All sets, restricted list", "Pauper" to "Commons only"),
    "Singleton with a commander" to listOf("Commander" to "100 cards · 40 life", "Standard Brawl" to "60 cards · 25 life", "Oathbreaker" to "Planeswalker + signature spell"))
private val CPU_LABELS = mapOf("Easy" to "Easy", "Medium" to "Normal", "Hard" to "Hard")
/** play-opponent-build.js RANDOM_DECK_FORMATS. */
private val RANDOM_FORMATS = RandomBuild.FORMATS

// ---------------------------------------------------------------- look (play-menu.css, computed at 390 px)

// Page-surface tokens follow the colour mode (settings-theme.css); the VS stage keeps its own dark gold (StageGold) as on the site.
private val Gold: Color get() = Site.Gold
private val Muted: Color get() = Site.Muted
private val Line: Color get() = Site.Line
private val StageGold = Color(0xFFE8B95B)
private val lightMode: Boolean get() = AppSettings.theme == "light"
/** .play-source-tabs / .pl-cpu-level: surface-2 at 65 %. */
private val TabsFill: Color get() = if (lightMode) Color(0xA6E7ECF3) else Color(0xA61F232B)
/** Copy on page surfaces (#d3d9df dark; --muted in light). */
private val SoftInk: Color get() = if (lightMode) Site.Muted else Color(0xFFD3D9DF)
private fun sans(size: Float, weight: FontWeight = FontWeight.Normal, color: Color = Site.Text, spacing: Float = 0f, line: Float = size * 1.45f) =
    TextStyle(fontFamily = Type.Sans, fontWeight = weight, fontSize = size.sp, color = color, letterSpacing = spacing.sp, lineHeight = line.sp)
private fun cinzel(size: Float, color: Color = Color(0xFFF6EEDB), spacing: Float = .01f * size, line: Float = size * 1.12f) =
    TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = size.sp, color = color, letterSpacing = spacing.sp, lineHeight = line.sp)
private val SeatFill = Brush.radialGradient(listOf(Color(0xFF1D2333), Color(0xFF0E1016)), center = Offset(.3f, .2f), radius = 1f)
private val GoldPlate = Brush.verticalGradient(0f to Color(0xFFF8E2A8), .44f to Color(0xFFE9BF6C), .56f to Color(0xFFC08A3A), 1f to Color(0xFFDDB064))
private val Picked = Brush.linearGradient(listOf(Color(0x25E3C37C), Color(0x0AC4A85C)))

private fun Modifier.pill(fill: Color, edge: Color, shape: RoundedCornerShape = RoundedCornerShape(999.dp)) = clip(shape).background(fill).border(1.dp, edge, shape)
// Only the sheets' scrims and bodies use this (tap outside closes, a tap inside is swallowed): the controller's focus skips them, B closes.
private fun Modifier.tap(onClick: () -> Unit) = focusProperties { canFocus = false }.clickable(MutableInteractionSource(), dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onClick)

/** The site's colour filter on a deck missing Trunk cards: grayscale(1) brightness(.7), opacity .6. */
private val Greyed = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0f); timesAssign(ColorMatrix(floatArrayOf(.7f, 0f, 0f, 0f, 0f, 0f, .7f, 0f, 0f, 0f, 0f, 0f, .7f, 0f, 0f, 0f, 0f, 0f, 1f, 0f))) })

/** meta(name): a card's facts by name, from what the app has fetched from Scryfall. */
private fun factByName(name: String?): CardFacts.Fact? = CardFacts.byName(name)

private val BASIC = setOf("Forest", "Plains", "Island", "Mountain", "Swamp")
private fun rowNames(raw: JsonObject) = raw.getAsJsonArray("cards")?.mapNotNull { (it as? JsonObject)?.get("name")?.takeIf { n -> n.isJsonPrimitive }?.asString } ?: emptyList()

/** views.js coverOf: the commander's art, else the best-ranked card (creature or planeswalker, then spells, then lands) in list order. */
internal fun coverOf(raw: JsonObject): String? {
    // views.js coverOf: the art the player picked as this deck's cover wins (PR #110).
    raw.getAsJsonObject("coverCard")?.get("image")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.startsWith("https://") }?.let { return it }
    val commander = raw.get("commander")?.takeIf { it.isJsonPrimitive }?.asString
    factByName(commander)?.a?.takeIf { it.isNotBlank() }?.let { return it }
    fun rank(t: String) = if (Regex("\\b(Creature|Planeswalker)\\b").containsMatchIn(t)) 0 else if (Regex("\\bLand\\b").containsMatchIn(t)) 2 else 1
    var best: CardFacts.Fact? = null
    for (n in rowNames(raw)) { val f = factByName(n) ?: continue; if (f.a.isBlank()) continue; if (best == null || rank(f.t) < rank(best.t)) best = f }
    return best?.a
}

// ---------------------------------------------------------------- screen

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LobbyScreen(model: LobbyModel, onBack: () -> Unit, onStart: (Pick) -> Unit, onOpenDecks: () -> Unit, onSignIn: () -> Unit, onFriends: () -> Unit, online: Boolean = true,
                onOpenSaved: (String) -> Unit = {}) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val session by Account.session.collectAsState()
    val state by Progress.state.collectAsState()
    // A match is about to start: the engine's card load stops yielding to the screen (U2).
    LaunchedEffect(Unit) { ForgeService.hurry() }
    // Art spec 12.5: a seat's deck starts loading its pictures the moment it is chosen, yours first, then the CPU's.
    val warmYou = model.player?.raw; val warmCpu = model.opponent?.raw
    LaunchedEffect(warmYou, warmCpu, online) {
        if (!online) return@LaunchedEffect
        warmYou?.let { dev.cardstashy.nativeplay.match.QuickPlay.warmDeck(context, it, 0) }
        warmCpu?.let { dev.cardstashy.nativeplay.match.QuickPlay.warmDeck(context, it, 1) }
    }
    val workspace by Workspace.decks.collectAsState()
    val facts by CardFacts.cards.collectAsState()
    val build by RandomBuild.state.collectAsState()
    val signedIn = session != null
    val toast = { m: String -> android.widget.Toast.makeText(context, m, android.widget.Toast.LENGTH_SHORT).show() }
    LaunchedEffect(session?.userId) { if (session != null && online) { Workspace.load(context); Progress.loadCached(); Progress.refresh() } }

    val typeOf = { n: String -> factByName(n)?.t ?: "" }
    val free by TableDecks.free.collectAsState()
    // loadFreePrecons once the wallet is there (playTableDecks: if(st.wallet)loadFreePrecons()).
    LaunchedEffect(state?.has("wallet") == true) { if (state?.has("wallet") == true && online) TableDecks.loadFree() }
    val decks = remember(state, workspace, facts, free) { TableDecks.list(state, workspace ?: emptyList(), typeOf, free.orEmpty()) }
    val looks = remember { DeckLooks() }
    fun lookOf(d: TableDecks.Deck) = looks.of("d:" + d.id, d.raw, facts, d.commander) { quickRaw(d) }
    fun lookOf(e: LobbySources.Entry) = looks.of("s:" + e.key, e.deck, facts, e.deck.get("commander")?.takeIf { it.isJsonPrimitive }?.asString ?: "") { e.deck }
    val locked = remember(decks) { TableDecks.locked(decks) }
    /** The CPU deck the lobby is choosing ahead for (your deck, format to level). */
    var quickPre by remember(session?.userId) { mutableStateOf<Triple<SeatDeck, Pair<String, String>, kotlinx.coroutines.Deferred<Result<QuickOpponent.Result>>>?>(null) }
    // A deck page's Practice: seat that deck as yours (selectDeck(id,'player') leaves your seat inspected).
    LaunchedEffect(model.pendingDeck, decks) {
        val id = model.pendingDeck ?: return@LaunchedEffect
        val d = decks.firstOrNull { it.id == id } ?: return@LaunchedEffect
        model.pendingDeck = null
        // Quick Play plays the deck's own format (pickFormat All), so a deck from Play home seats whatever its format.
        if (model.quick && d.format != model.format && d.format in LIVE_FORMATS) model.configureFormat(d.format)
        if (d.format != model.format) { model.autoStart = false; model.error = "Choose a ${model.format} deck. Other formats remain available in Decks."; return@LaunchedEffect }
        model.put("player", SeatDeck(d.raw.deepCopy().apply { if (!has("id")) addProperty("id", d.id); addProperty("format", d.format) }, "saved"))
        model.inspected = "player"; model.error = null
    }
    // Names the tiles, seats and covers need, fetched once by name (the site resolves them into its catalog).
    LaunchedEffect(decks) { if (online) CardFacts.wantNames(decks.flatMap { d -> listOf(d.commander) + d.cards.take(12).map { it.name } }.filter { it.isNotBlank() }) }

    val m = model
    val quickOnly = m.quick
    val source = if (quickOnly && QUICK_SOURCES.none { it.first == m.source }) "yours" else m.source
    // Quick Play (0.4.59 T8): every deck of the chip's format, or of every format under All; Practice: the lobby's format.
    val inFormat = if (quickOnly) decks.filter { m.pickFormat == null || it.format == m.pickFormat } else decks.filter { it.format == m.format }
    val visible = inFormat.filter { d -> listOf(d.name, d.commander).any { it.lowercase().contains(m.query.lowercase().trim()) } }
        // Randall, 19 Nov: in Quick Play the decks he can play come first; the grey "Missing cards" ones go to the end (order kept).
        .let { l -> if (quickOnly) quickPlayableFirst(l) { it.id in locked } else l }
    val browserSelected = m.seat(m.browseSeat)
    fun chosen(d: TableDecks.Deck) = browserSelected?.source == "saved" && browserSelected.id == d.id

    // Sources: precons, meta and community lists for the format, loaded on first open (A.playDeckSource).
    // Shared with Play home (QuickAhead), so a list read there is here at once; the decks shared with you are asked for afresh on every visit.
    val sources = remember(session?.userId) { QuickAhead.sources(session?.userId).also { it.forget("community") } }
    LaunchedEffect(source, m.format, m.pickFormat, quickOnly) {
        if (!online || source !in setOf("precons", "meta", "community")) return@LaunchedEffect
        // Quick Play under All reads every live format's lists, one after another; a chip reads its own.
        val formats = if (quickOnly) m.pickFormat?.let { listOf(it) } ?: LIVE_FORMATS else listOf(m.format)
        for (f in formats) if (sources.entries(source, f).isEmpty()) sources.load(context, source, f, signedIn)
    }
    /** Quick Play's Precons and Meta tiles: the lists of the chip's format (every live format under All). */
    val quickEntries = if (quickOnly && source != "yours") (m.pickFormat?.let { listOf(it) } ?: LIVE_FORMATS).flatMap { f -> sources.entries(source, f) }
        .filter { e -> listOf(e.deck.get("name")?.asString ?: "", e.deck.get("commander")?.takeIf { it.isJsonPrimitive }?.asString ?: "").any { it.lowercase().contains(m.query.lowercase().trim()) } }
        else emptyList()
    val owned = remember(state) { dev.cardstashy.nativeplay.play.Decks.ownedByName(state) }
    /** A Precons or Meta list Quick Play can deal: every card of it in your Trunk (the rule your own decks follow). */
    fun sourceReady(raw: JsonObject) = dev.cardstashy.nativeplay.play.Decks.shortfall(dev.cardstashy.nativeplay.play.Decks.rows(raw).filter { it.board == null || it.board == "main" }, owned).complete
    CpuLevel.init(context)
    QuickPower.init(context)
    // A.playFindOpponent: the pool, its lists and the choice are QuickAhead's, one way for the lobby and Play home.
    suspend fun quickPool(format: String): List<JsonObject> = QuickAhead.pool(context, format, session?.userId)
    suspend fun quickSources(format: String) = QuickAhead.read(context, format, session?.userId)
    suspend fun chooseQuick(you: SeatDeck, format: String, level: String): QuickOpponent.Result {
        val key = format to level
        val pre = quickPre?.takeIf { it.first === you && it.second == key && !it.third.isCancelled }
        val job = pre?.third ?: scope.async {
            runCatching { QuickAhead.choose(context, you.raw, format, level, session?.userId) }
        }.also { quickPre = Triple(you, key, it) }
        val result = job.await()
        if (result.isFailure && quickPre?.third === job) quickPre = null
        return result.getOrThrow()
    }

    // Deck selection and the Play button share one opponent request. An unrated pool may
    // continue warming for later games but never sits in front of the player's choice.
    LaunchedEffect(m.quick, m.format, m.player, signedIn, online, workspace, m.difficulty) {
        if (!m.quick || !signedIn || !online) return@LaunchedEffect
        val you = m.player
        val format = m.format
        val level = m.difficulty
        if (you == null) {
            delay(600)
            quickSources(format)
            val pool = quickPool(format).filter { it.get("format")?.takeIf { f -> f.isJsonPrimitive }?.asString == format }
            withContext(Dispatchers.Default) { QuickPower.warm(format, pool) }
            return@LaunchedEffect
        }
        if (m.quickMatch != null || !TableDecks.quickReady(you.id, you.source == "saved" || (you.source in setOf("precons", "meta") && sourceReady(you.raw)), locked)) return@LaunchedEffect
        val start = android.os.SystemClock.elapsedRealtime()
        val r = try { chooseQuick(you, format, level) }
            catch (cancelled: kotlinx.coroutines.CancellationException) { throw cancelled }
            catch (_: Exception) { return@LaunchedEffect }
        android.util.Log.i("QuickWait", "CPU selected in ${android.os.SystemClock.elapsedRealtime() - start} ms")
        if (m.player === you && m.format == format && m.difficulty == level && m.quickMatch == null) {
            m.quickMatch = r
            dev.cardstashy.nativeplay.match.QuickPlay.warmDeck(context, r.deck, 1)
        }
    }

    fun selectDeck(d: TableDecks.Deck) {
        RandomBuild.cancel()
        if (m.quick && d.id in locked) { toast(TableDecks.LOCKED_TOAST); return }
        // 0.4.59 T8: under All the deck brings its own format; Play and the CPU match use it.
        if (m.quick && d.format != m.format) { if (d.format !in LIVE_FORMATS) { toast("Quick Play can't play ${d.format} yet."); return }; m.configureFormat(d.format) }
        val seat = m.browseSeat
        m.put(seat, SeatDeck(d.raw.deepCopy().apply { if (!has("id")) addProperty("id", d.id); addProperty("format", d.format) }, "saved"))
        m.importTicket++; m.importBusy = false; m.candidate = null; m.importStatus = "idle"; m.warnings = emptyList(); m.unresolved = emptyList()
        m.error = null
        // In Practice, once your deck is in, the next pick goes to the CPU's seat.
        if (!m.quick && !m.social && seat == "player" && m.player != null && m.opponent == null) m.inspected = "opponent"
    }
    fun pickSource(e: LobbySources.Entry) {
        RandomBuild.cancel()
        if (m.quick) {
            if (!sourceReady(e.deck)) { toast(TableDecks.LOCKED_TOAST); return }
            val f = e.deck.get("format")?.takeIf { it.isJsonPrimitive }?.asString ?: m.format
            if (f != m.format) m.configureFormat(f)
        }
        m.put(m.browseSeat, SeatDeck(e.deck.deepCopy(), e.kind))
        if (!m.quick && !m.social && m.browseSeat == "player" && m.opponent == null) m.inspected = "opponent"
    }
    fun importPaste() {
        if (!signedIn) { onSignIn(); return }
        scope.launch { importPasteInto(m, online) }
    }
    /** reviewImport: the reviewed list goes to the seat being filled, temporary for this match. */
    fun useImport() {
        RandomBuild.cancel()
        if (!signedIn) { onSignIn(); return }
        val c = m.candidate
        if (m.importBusy || c == null || m.importStatus != "review") { m.error = "Finish reviewing a valid pasted list before selecting it."; return }
        val seat = if (m.quick || m.social) "player" else m.inspected
        m.inspected = seat; m.put(seat, SeatDeck(c.deepCopy(), "import"))
        m.candidate = null; m.importStatus = "selected"; m.error = null
    }
    // A finished random build lands in the seat it was built for.
    var buildSeat by remember(m, m.format, session?.userId) { mutableStateOf<String?>(null) }
    LaunchedEffect(build.deck) {
        val seat = buildSeat ?: return@LaunchedEffect
        val deck = build.deck ?: return@LaunchedEffect
        buildSeat = null
        m.put(seat, SeatDeck(deck.deepCopy().apply { addProperty("format", m.format) }, "random"))
        if (!m.quick && !m.social && seat == "player" && m.opponent == null) m.inspected = "opponent"
    }

    // ---- Friends (app.js playFriendCreate / playFriendJoin / playFriendLaunch)
    val rooms = remember { FriendRooms() }
    val profile by Account.profile.collectAsState()
    val card = remember(profile) { FriendRooms.playerCard(profile?.name ?: profile?.username, profile?.avatarUrl) }
    fun roomFailure(e: Throwable) { if (e is kotlinx.coroutines.CancellationException) throw e; m.room = LobbyModel.Room.Idle; m.roomNote = (e as? FriendRooms.Failure)?.message ?: e.message ?: "The room could not be reached. Try again." }
    fun launch(you: SeatDeck, matchId: String, friendName: String?, format: String = m.format) { m.room = LobbyModel.Room.Idle; m.roomNote = null; onStart(Pick.Friend(you.raw, you.name, format, factName(you.raw), matchId, friendName)) }
    fun cancelRoom() { (m.room as? LobbyModel.Room.Waiting)?.let { r -> scope.launch { runCatching { rooms.cancel(r.roomId) } } }; m.room = LobbyModel.Room.Idle; m.roomNote = null }
    LaunchedEffect(m.staleRoom) { m.staleRoom?.let { id -> m.staleRoom = null; runCatching { rooms.cancel(id) } } }
    // app.js playStyle: leaving the Friends lobby forgets a challenge that was never sent.
    androidx.compose.runtime.DisposableEffect(m) { onDispose { if (m.room !is LobbyModel.Room.Waiting) m.target = null } }
    val friend = remember(m) { FriendActions(
        copy = { inv -> (context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager).setPrimaryClip(android.content.ClipData.newPlainText("Invite link", FriendRooms.link(inv))); toast("Link copied") },
        share = { inv -> context.startActivity(android.content.Intent.createChooser(android.content.Intent(android.content.Intent.ACTION_SEND).setType("text/plain")
            .putExtra(android.content.Intent.EXTRA_TEXT, "Play a Magic match with me on CardStashy: " + FriendRooms.link(inv)), "Send the invite")) },
        cancel = { cancelRoom() },
        useInvite = {
            val code = FriendRooms.inviteFrom(m.inviteText) ?: FriendRooms.inviteFrom((context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager).primaryClip?.getItemAt(0)?.text?.toString())
            if (code == null) m.roomNote = "That isn’t an invite link. Paste the link your friend sent."
            else { m.roomNote = null; m.room = LobbyModel.Room.Busy
                scope.launch { try { val r = rooms.peek(code); val f = r.get("format")?.asString ?: m.format; if (f != m.format) m.configureFormat(f); m.inviteText = ""; m.room = LobbyModel.Room.Guest(code, f) } catch (e: Exception) { roomFailure(e) } } }
        },
        accept = { c -> if (c.format != m.format) m.configureFormat(c.format); m.roomNote = null; m.room = LobbyModel.Room.Guest(c.invite, c.format, c.fromName, c.roomId); m.challenges = m.challenges - c },
        decline = { c -> m.challenges = m.challenges - c; scope.launch { runCatching { rooms.decline(c.roomId) } } }) }
    // The host waits here: a started room brings the match both players open.
    val room = m.room
    LaunchedEffect(room) {
        if (room !is LobbyModel.Room.Waiting) return@LaunchedEffect
        var misses = 0
        while (m.room === room) {
            delay(2000)
            val d = try { rooms.read(room.roomId) } catch (e: Exception) {
                if (e is kotlinx.coroutines.CancellationException) throw e
                if (m.room !== room) break
                if (++misses < 4 && (e !is FriendRooms.Failure || e.status == 0 || e.status >= 500 || e.status == 429)) continue
                roomFailure(e); break
            }
            if (m.room !== room) break
            misses = 0
            val status = d.get("status")?.takeIf { it.isJsonPrimitive }?.asString
            val matchId = d.get("matchId")?.takeIf { it.isJsonPrimitive }?.asString
            if (status == "started" && matchId != null) { (room.deck ?: m.player)?.let { launch(it, matchId, (d.get("opponent") as? JsonObject)?.get("name")?.takeIf { n -> n.isJsonPrimitive }?.asString, room.format ?: m.format) }; break }
            if (status != null && status != "open") { m.room = LobbyModel.Room.Idle
                // pollFriendRoom: a challenge says who didn't come.
                m.roomNote = if (m.target != null) { val who = m.targetName
                    when (status) { "declined" -> "Not this time. $who can't play right now."; "expired" -> "$who didn't answer this time. Try again later."; else -> "This challenge ended." } }
                    else FriendRooms.MESSAGES[if (status == "expired") "invite_expired" else "room_closed"]; break }
        }
    }
    // Challenges from friends, while this page is open and nothing is under way.
    LaunchedEffect(m.social, signedIn) {
        if (!m.social || !signedIn || !online) return@LaunchedEffect
        while (true) { runCatching { m.challenges = rooms.challenges() }; delay(8000) }
    }

    fun start() {
        if (m.quickBusy) return
        if (!signedIn) { onSignIn(); return }
        val you = m.player ?: return
        if (m.social) {
            when (val r = m.room) {
                is LobbyModel.Room.Idle -> { m.roomNote = null; m.room = LobbyModel.Room.Busy
                    val format = m.format
                    scope.launch { try { val o = rooms.open(format, you.raw, card, m.target?.get("id")?.takeIf { it.isJsonPrimitive }?.asString); if (m.room == LobbyModel.Room.Busy) m.room = LobbyModel.Room.Waiting(o["roomId"].asString, o["invite"].asString, you, format) } catch (e: Exception) { roomFailure(e) } } }
                is LobbyModel.Room.Guest -> { m.roomNote = null; m.room = LobbyModel.Room.Busy
                    scope.launch { try { val o = rooms.join(r.invite, r.format, you.raw, card); launch(you, o["matchId"].asString, (o.get("opponent") as? JsonObject)?.get("name")?.takeIf { it.isJsonPrimitive }?.asString ?: r.from) } catch (e: Exception) { roomFailure(e) } } }
                else -> {}
            }
            return
        }
        if (m.quick) {
            if (!TableDecks.quickReady(you.id, you.source == "saved" || (you.source in setOf("precons", "meta") && sourceReady(you.raw)), locked)) {
                m.player = null; toast(TableDecks.QUICK_NEEDS); return }
            if (m.quickMatch == null) {
                m.quickBusy = true; m.quickError = null
                val format = m.format; val difficulty = m.difficulty
                scope.launch {
                    try {
                        // The lobby usually chose the CPU deck already (T1, below); a choice still running is awaited, not started twice.
                        val r = chooseQuick(you, format, difficulty)
                        if (!m.quick || m.player !== you || m.format != format || m.difficulty != difficulty) return@launch
                        m.quickMatch = r; m.opponent = SeatDeck(r.deck, "quick")
                        onStart(Pick.Table(you.raw, you.name, m.format, factName(you.raw), r.deck, "Medium", quick = true, matchup = r.line, cover = coverOf(you.raw)))
                    } catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (e: QuickOpponent.NoOpponent) { m.quickError = e.message } catch (e: Exception) { m.quickError = e.message ?: "Couldn’t find a CPU deck." }
                    finally { m.quickBusy = false }
                }
                return
            }
            onStart(Pick.Table(you.raw, you.name, m.format, factName(you.raw), m.quickMatch!!.deck, "Medium", quick = true, matchup = m.quickMatch!!.line, cover = coverOf(you.raw))); return
        }
        val cpu = m.opponent ?: run { toast("Choose both Practice decks first."); return }
        onStart(Pick.Table(you.raw, you.name, m.format, factName(you.raw), cpu.raw, m.difficulty, quick = false, cover = coverOf(you.raw)))
    }

    // Play home's Play: once its deck is seated, press Play for it (start() keeps today's checks and messages).
    LaunchedEffect(m.player, m.autoStart) { if (m.autoStart && m.player != null) { m.autoStart = false; start() } }
    // 0.4.59 T8b, two screens: the 5 by 5 grid is on the bottom screen, which cannot take focus, so its ring is an index walked here
    // (QuickPick.nextOnPage), the chips are walked by Left and Right once Up reaches them, and LT/RT turn the page of 25.
    val dualQuick = quickOnly && DualScreen.active
    val quickDecks: List<QuickDeck> = if (!quickOnly) emptyList() else if (source == "yours") visible.map { d ->
        val look = lookOf(d)
        QuickDeck("d:" + d.id, d.name, d.format, d.count, look.colors, look.seat, chosen(d), d.id in locked, look.cover,
            pick = { selectDeck(d) }, play = { selectDeck(d); if (m.player?.id == d.id) start() }) }
    else quickEntries.map { e -> val raw = e.deck; val look = lookOf(e)
        QuickDeck("s:" + e.key, raw.get("name")?.asString ?: "Untitled deck", raw.get("format")?.takeIf { it.isJsonPrimitive }?.asString ?: "",
            raw.getAsJsonArray("cards")?.sumOf { (it as? JsonObject)?.get("qty")?.takeIf { q -> q.isJsonPrimitive }?.asInt ?: 0 } ?: 0, look.colors, raw,
            browserSelected?.id == raw.get("id")?.asString, !sourceReady(raw), look.cover, pick = { pickSource(e) }, play = { pickSource(e); if (m.player?.id == raw.get("id")?.asString) start() }) }
    /** The source tabs' counts: your decks of the chip's format, and the Precons and Meta lists loaded for it. */
    fun quickCounts() = mapOf("yours" to decks.count { m.pickFormat == null || it.format == m.pickFormat },
        "precons" to (m.pickFormat?.let { listOf(it) } ?: LIVE_FORMATS).sumOf { sources.entries("precons", it).size },
        "meta" to (m.pickFormat?.let { listOf(it) } ?: LIVE_FORMATS).sumOf { sources.entries("meta", it).size })
    /** The top screen's Play button: the pad's first stop on two screens, where A plays the deck under the ring. */
    val dualPlay = remember { FocusRequester() }
    var dualRing by remember { androidx.compose.runtime.mutableIntStateOf(0) }
    var dualOnChips by remember { mutableStateOf(false) }
    LaunchedEffect(source, m.pickFormat, m.query) { dualRing = 0 }
    val ringAt = dualRing.coerceIn(0, maxOf(0, quickDecks.size - 1))
    var cardPick by remember { mutableStateOf<CardPick?>(null) }
    val searchFocus = remember { FocusRequester() }
    /** Polish brief 2: the deck search opens from the head's search button (or Y); a search in use stays open. */
    var searchOpen by remember { mutableStateOf(false) }
    /** Quick Play's one format picker (All or a live format), a sheet from the filter line. */
    var quickFormatOpen by remember { mutableStateOf(false) }
    /** The lobby's first item after the head: Friends keep their seats (item 1), so the deck list starts one further down. */
    val libHead = if (m.social) 2 else 1
    val grid = rememberLazyGridState()
    // Controller: LB/RB step through the deck sources (Mine, Precons, Community, Meta, Random) like their tabs; Quick Play has none.
    // Quick Play (specs/dual-screen-native.md): LB/RB step the format, X finds the match once your deck is in. Practice: LT/RT the CPU level.
    // 0.4.59 T8: in Quick Play LB/RB change the source tab (Yours, Precons, Meta); the format is the chips' (Up from the top row).
    PadScreen(PadActs(tabs = if (m.quick) ({ d: Int -> val i = (QUICK_SOURCES.indexOfFirst { it.first == source }.coerceAtLeast(0) + d).coerceIn(0, QUICK_SOURCES.size - 1)
        if (QUICK_SOURCES[i].first != m.source) { m.source = QUICK_SOURCES[i].first; m.query = "" } })
        else ({ d: Int -> val i = (SOURCES.indexOfFirst { it.first == m.source }.coerceAtLeast(0) + d).coerceIn(0, SOURCES.size - 1)
        if (SOURCES[i].first != m.source) { m.source = SOURCES[i].first; m.query = "" } }), tabsLabel = if (m.quick) "Decks" else "Tabs",
        page = if (dualQuick) ({ d: Int -> dualOnChips = false; dualRing = QuickPick.turnPage(ringAt, d, quickDecks.size) }) else if (m.quick || m.social) null else ({ d: Int -> val lv = listOf("Easy", "Medium", "Hard"); val i = (lv.indexOf(m.difficulty).coerceAtLeast(0) + d).coerceIn(0, 2); m.difficulty = lv[i]; m.quickMatch = null }),
        pageLabel = if (dualQuick) "Page" else "CPU level",
        x = if (m.quick && m.player != null && !m.quickBusy) PadAct("Find match") { start() }
            // Y8: a waiting room's link goes out with X (copy) and Y (share); B leaves the room.
            else (m.room as? LobbyModel.Room.Waiting)?.takeIf { m.social && m.target == null }?.let { r -> PadAct("Copy link") { friend.copy(r.invite) } },
        // 0.4.59 T8: Quick Play's search is on Y, never on the d-pad's path.
        y = if (dualQuick) null else if (m.quick) PadAct("Search") { scope.launch { searchOpen = true; grid.scrollToItem(libHead); androidx.compose.runtime.withFrameNanos { }; runCatching { searchFocus.requestFocus() } } } else (m.room as? LobbyModel.Room.Waiting)?.takeIf { m.social && m.target == null }?.let { r -> PadAct("Share") { friend.share(r.invite) } }))
    // Dual screen: your deck on the left, the CPU on the right; with a friend, the room and its link.
    if (dualQuick) BottomScreen { QuickPickBottom(m, source, quickDecks, ringAt, dualOnChips, quickCounts(), onRing = { i -> dualOnChips = false; dualRing = i }) }
    else if (!m.social) BottomScreen { LobbyBottom(m) } else BottomScreen { FriendBottom(m, friend) }
    BackHandler(cardPick == null && (m.inspectOpen || m.formatOpen || quickFormatOpen)) { m.inspectOpen = false; m.formatOpen = false; quickFormatOpen = false }
    BackHandler(m.social && m.room is LobbyModel.Room.Waiting) { cancelRoom() }
    // Live 0.4.57 on the Thor (fault list 2): the lobby had no first stop, so the first d-pad press went to Compose's own search
    // (the head's Back) and the decks were out of reach. Now a d-pad press or A with nothing ringed scrolls to your first deck and
    // rings it. Quick Play has no paste box, so that deck is the item after the count line.
    val firstDeck = remember { FocusRequester() }
    // 0.4.59 T8: the d-pad walks Quick Play's grid by its own rule (QuickPick.next): rows and columns, Up from the top row to the
    // format chips, Down from a chip back to the decks. Search is never on this path.
    val tileFocus = remember { HashMap<Int, FocusRequester>() }
    fun tileReq(i: Int) = if (i == 0) firstDeck else tileFocus.getOrPut(i) { FocusRequester() }
    val chipFocus = remember { List(QuickPick.chips(LIVE_FORMATS).size) { FocusRequester() } }
    fun ringTile(i: Int) { scope.launch { grid.scrollToItem(libHead + 2 + i); androidx.compose.runtime.withFrameNanos { }; runCatching { tileReq(i).requestFocus() } } }
    fun quickCount() = if (source == "yours") visible.size else quickEntries.size
    var focusedTile by remember { mutableStateOf(-1) }
    var focusedChip by remember { mutableStateOf(-1) }
    fun steer(i: Int, dir: QuickPick.Dir, cols: Int): Boolean {
        when (val to = QuickPick.next(i, dir, cols, quickCount())) {
            is QuickPick.Stop.Deck -> ringTile(to.i)
            QuickPick.Stop.Chips -> {
                scope.launch { grid.scrollToItem(libHead); androidx.compose.runtime.withFrameNanos { }; runCatching { chipFocus[0].requestFocus() } } }
            null -> {}
        }
        return true
    }
    // The pad's Up and Down go through PadPrompts.navigate before the screen sees them: the grid's walk takes them there. The walk is
    // read fresh on every press (rememberUpdatedState), so it always counts the decks on screen now, not those of the first frame.
    val colsNow = remember { androidx.compose.runtime.mutableIntStateOf(2) }
    val walk = androidx.compose.runtime.rememberUpdatedState { code: Int ->
        val dir = when (code) { android.view.KeyEvent.KEYCODE_DPAD_UP -> QuickPick.Dir.UP; android.view.KeyEvent.KEYCODE_DPAD_DOWN -> QuickPick.Dir.DOWN
            android.view.KeyEvent.KEYCODE_DPAD_LEFT -> QuickPick.Dir.LEFT; android.view.KeyEvent.KEYCODE_DPAD_RIGHT -> QuickPick.Dir.RIGHT; else -> null }
        when {
            dir == null -> false
            dualQuick && dualOnChips -> { val chips = QuickPick.chips(LIVE_FORMATS)
                when (dir) {
                    QuickPick.Dir.DOWN -> { dualOnChips = false; QuickPick.fromChips(chips.indexOf(m.pickFormat).coerceAtLeast(0), QuickPick.DUAL_COLS, quickDecks.size)?.let { dualRing = it } }
                    QuickPick.Dir.UP -> {}
                    else -> QuickPick.chipStep(chips.size, chips.indexOf(m.pickFormat).coerceAtLeast(0), dir)?.let { m.pickFormat = chips[it] }
                }
                true }
            dualQuick -> { when (val to = QuickPick.nextOnPage(ringAt, dir, quickDecks.size)) { is QuickPick.Stop.Deck -> dualRing = to.i; QuickPick.Stop.Chips -> dualOnChips = true; null -> {} }; true }
            focusedTile >= 0 -> steer(focusedTile, dir, colsNow.intValue)
            focusedChip >= 0 && dir == QuickPick.Dir.DOWN -> { QuickPick.fromChips(focusedChip, colsNow.intValue, quickCount())?.let { ringTile(it) }; true }
            else -> false
        }
    }
    androidx.compose.runtime.DisposableEffect(quickOnly) {
        if (!quickOnly) return@DisposableEffect onDispose { }
        val k: (Int) -> Boolean = { code -> walk.value(code) }
        PadPrompts.steerKey = k; onDispose { if (PadPrompts.steerKey === k) PadPrompts.steerKey = null }
    }
    val deckEntry = m.quick && signedIn && (if (source == "yours") visible else quickEntries).isNotEmpty() && cardPick == null && !m.inspectOpen && !m.formatOpen
    androidx.compose.runtime.DisposableEffect(deckEntry, dualQuick) {
        if (!deckEntry) return@DisposableEffect onDispose { }
        val e: () -> Boolean = { PadPrompts.inputModes?.requestInputMode(androidx.compose.ui.input.InputMode.Keyboard)
            // Two screens: the ring is the bottom grid's own; the top screen's Play button holds the pad so A plays the ringed deck.
            if (dualQuick) runCatching { dualPlay.requestFocus() }
            // Not composed yet at the top of the page: scroll it in first, then ring it on the next frame.
            else scope.launch { grid.scrollToItem(libHead + 2); androidx.compose.runtime.withFrameNanos { }; runCatching { firstDeck.requestFocus() } }; true }
        PadPrompts.entry = e; onDispose { if (PadPrompts.entry === e) PadPrompts.entry = null }
    }
    // The ring's deck row goes to the top, so its ring is never resting under the pinned Play bar.
    val ringed = { key: String -> grid.layoutInfo.visibleItemsInfo.firstOrNull { it.key == key }?.let { i -> scope.launch { grid.animateScrollToItem(i.index) } }; Unit }
    val density = androidx.compose.ui.platform.LocalDensity.current
    var barH by remember { mutableStateOf(0) }
    val pageLayer = androidx.compose.ui.graphics.rememberGraphicsLayer()
    val blurLayer = androidx.compose.ui.graphics.rememberGraphicsLayer()
    val gridAt = remember { mutableStateOf(Offset.Zero) }
    val barAt = remember { mutableStateOf(Offset.Zero) }
    if (dualQuick) {
        // 0.4.59 T8b: the top screen reads the deck under the bottom screen's ring; the Play bar stays under it.
        Box(Modifier.fillMaxSize().background(Site.Bg)) {
            Backdrop()
            QuickPickTop(quickDecks.getOrNull(ringAt), Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing), onCard = { cardPick = CardPick(it, "", null, "nonfoil") }) {
                Box(Modifier.focusRequester(dualPlay).onPreviewKeyEvent { e ->
                    if (e.type != androidx.compose.ui.input.key.KeyEventType.KeyDown) return@onPreviewKeyEvent false
                    when (e.key) {
                        // The pad's A reaches the screen as the d-pad centre: A plays the ringed deck (on the chips, it goes back to the decks).
                        androidx.compose.ui.input.key.Key.ButtonA, androidx.compose.ui.input.key.Key.DirectionCenter -> {
                            if (e.nativeKeyEvent.repeatCount == 0) { if (dualOnChips) dualOnChips = false else quickDecks.getOrNull(ringAt)?.play() }; true }
                        else -> false
                    } }.focusable()) { StartBar(m, signedIn, statusText(m), friend) { start() } }
            }
            if (m.formatOpen) FormatSheet(m)
            cardPick?.let { pick -> BackHandler { cardPick = null }; CardSheet(pick, state, CardSheetActions(toast = toast), onClose = { cardPick = null }) }
        }
        return
    }
    BoxWithConstraints(Modifier.fillMaxSize().background(Site.Bg)) {
        // 0.4.59 T8: Quick Play's grid has 5 columns on phones and the Fold, 6 on a tablet; Practice keeps its two.
        val cols = if (quickOnly) QuickPick.columns(maxWidth.value, DualScreen.active) else 2
        colsNow.intValue = cols
        val wideBar = maxWidth >= 600.dp
        // A short screen (a phone on its side, 390 dp) shows two rows of tiles: the art is a wider band there.
        val artRatio = if (maxHeight < 500.dp) 2.4f else 1.25f
        Backdrop() // #ambient: the shared art (glass on, or Aura)
        // .play-library is a panel (surface 84 %, 1 px line, radius 20) from its head to the last deck, its contents 19 px in;
        // the grid is laid out at the panel's inner edge and the panel is drawn behind those items.
        LazyVerticalGrid(GridCells.Fixed(cols), state = grid, modifier = Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)
            // The page is recorded so the pinned Play bar can blur what scrolls under it (.pl-startbar backdrop-filter: blur(14px)).
            .onGloballyPositioned { gridAt.value = it.positionInRoot() }
            .drawWithContent { pageLayer.record { this@drawWithContent.drawContent() }; drawLayer(pageLayer) }
            .drawBehind {
                val info = grid.layoutInfo; val head = info.visibleItemsInfo.firstOrNull { it.index == libHead }
                val first = info.visibleItemsInfo.firstOrNull() ?: return@drawBehind
                if (first.index > libHead || head != null) {
                    val top = if (head != null) head.offset.y.toFloat() - info.viewportStartOffset - 18.dp.toPx() else -40.dp.toPx()
                    // The last item is the start bar's resting slot (outside the panel); the panel ends at the item before it.
                    val last = info.visibleItemsInfo.lastOrNull { it.index < info.totalItemsCount - 1 } ?: return@drawBehind
                    val bottom = if (last.index == info.totalItemsCount - 2) last.offset.y - info.viewportStartOffset + last.size.height + 19.dp.toPx() else size.height + 40.dp.toPx()
                    val r = androidx.compose.ui.geometry.CornerRadius(20.dp.toPx()); val x = 16.dp.toPx()
                    drawRoundRect(if (lightMode) Color(0x94FFFFFF) else Color(0xD6171A20), Offset(x, top), Size(size.width - 2 * x, bottom - top), r)
                    drawRoundRect(Line, Offset(x, top), Size(size.width - 2 * x, bottom - top), r, style = Stroke(1.dp.toPx()))
                }
            },
            contentPadding = PaddingValues(start = 35.dp, end = 35.dp, top = 18.dp, bottom = 18.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            full { Box(Modifier.outset(19.dp)) { Head(m, onBack, onFriends, onSearch = { searchOpen = !searchOpen || m.query.isNotEmpty()
                if (searchOpen) scope.launch { grid.scrollToItem(libHead); androidx.compose.runtime.withFrameNanos { }; runCatching { searchFocus.requestFocus() } } }) } }
            // Polish brief 2: Quick Play and Practice open on the decks; the seats live in the bottom bar. Friends keep the seats and room.
            if (m.social) full { Box(Modifier.outset(19.dp)) { Arena(m, friend, onFocusDecks = { scope.launch { grid.animateScrollToItem(libHead) } }) } }
            full {
                LibraryHead(m, source, signedIn, onOpenDecks, if (quickOnly) quickCounts() else emptyMap(),
                    chipFocus, onChipDown = { c -> QuickPick.fromChips(c, cols, quickCount())?.let { ringTile(it) } }, searchFocus = searchFocus,
                    onChipFocus = { c, on -> if (on) focusedChip = c else if (focusedChip == c) focusedChip = -1 }, searchShown = searchOpen || m.query.isNotEmpty(),
                    onFormat = { quickFormatOpen = true }, onFriends = if (!m.quick && !m.social) onFriends else null)
            }
            when {
                source == "yours" && !signedIn -> full { Empty("Your decks, ready for the table", "Sign in above to choose your saved lists.") }
                source == "yours" -> {
                    if (!quickOnly && pasteShown(m)) full { PasteImport(m, ::importPaste, ::useImport) { cardPick = CardPick(it, "", null, "nonfoil") } }
                    val fmtWord = if (quickOnly) m.pickFormat?.let { "$it " } ?: "" else "${m.format} "
                    full { CountLine((if (quickOnly) "" else (if (m.browseSeat == "player") "Your deck · " else "CPU deck · ")) + "${visible.size} of ${inFormat.size} ${fmtWord}decks", if (quickOnly) onOpenDecks else null) }
                    if (visible.isEmpty()) full { Empty(if (m.query.isNotBlank()) "No matching decks" else if (quickOnly) QuickPick.empty(m.pickFormat) else "No ${m.format} decks yet",
                        if (quickOnly) "Build a Play deck, or open packs and the Merchant for cards." else "Paste a list or explore the other sources above.") }
                    else if (quickOnly) itemsIndexed(visible, key = { _, d -> "d:" + d.id }) { i, d -> val look = lookOf(d); QuickTile(d.id, d.name, d.format, d.count, look.colors, look.seat, chosen(d), d.id in locked,
                        tileReq(i), { ringed("d:" + d.id) }, { dir -> steer(i, dir, cols) }, onFocus = { on -> if (on) focusedTile = i else if (focusedTile == i) focusedTile = -1 }, artRatio = artRatio, cover = look.cover, onPlay = { selectDeck(d); if (m.player?.id == d.id) start() }) { selectDeck(d) } }
                    else items(visible, key = { "d:" + it.id }) { d -> DeckChoice(d, chosen(d), quickOnly && d.id in locked, if (d === visible[0]) firstDeck else null, { ringed("d:" + d.id) }) { selectDeck(d) } }
                }
                // 0.4.59 T8: Quick Play's Precons and Meta as the same tiles; a list missing cards from your Trunk is greyed.
                quickOnly -> {
                    full { CountLine("${quickEntries.size} ${m.pickFormat?.let { "$it " } ?: ""}decks", onOpenDecks) }
                    if (quickEntries.isEmpty()) full { Empty(QuickPick.empty(m.pickFormat), sources.statuses.values.firstOrNull { it.busy }?.message ?: "Try another format or source.") }
                    else itemsIndexed(quickEntries, key = { _, e -> "s:" + e.key }) { i, e -> val raw = e.deck; val f = raw.get("format")?.takeIf { it.isJsonPrimitive }?.asString ?: ""
                        val look = lookOf(e)
                        QuickTile("s:" + e.key, raw.get("name")?.asString ?: "Untitled deck", f, raw.getAsJsonArray("cards")?.sumOf { (it as? JsonObject)?.get("qty")?.takeIf { q -> q.isJsonPrimitive }?.asInt ?: 0 } ?: 0,
                            look.colors, raw, browserSelected?.id == raw.get("id")?.asString, !sourceReady(raw), tileReq(i), { ringed("s:" + e.key) }, { dir -> steer(i, dir, cols) },
                            onFocus = { on -> if (on) focusedTile = i else if (focusedTile == i) focusedTile = -1 }, artRatio = artRatio, cover = look.cover,
                            onPlay = { pickSource(e); if (m.player?.id == raw.get("id")?.asString) start() }) { pickSource(e) } }
                }
                source == "random" -> full { RandomPanel(m, build, signedIn, onBuild = { bracket, style, power -> buildSeat = m.browseSeat; RandomBuild.start(m.format, bracket, style, power, session?.userId) }, onSignIn = onSignIn) }
                else -> {
                    full { SourceIntroAndTools(m, source, sources) }
                    val entries = sources.entries(source, m.format).filter { e -> listOf(e.deck.get("name")?.asString ?: "", e.deck.get("commander")?.takeIf { it.isJsonPrimitive }?.asString ?: "", e.detail).any { it.lowercase().contains(m.query.lowercase().trim()) } }
                    if (entries.isEmpty()) full { Empty("No ${SOURCES.first { it.first == source }.second.lowercase()} loaded for ${m.format}", emptyText(source, m.format)) }
                    else items(entries, key = { "s:" + it.key }, span = { GridItemSpan(maxLineSpan) }) { e -> SourceCard(e, browserSelected?.id == e.deck.get("id")?.asString, signedIn) { pickSource(e) } }
                }
            }
            // Phones (polish.css): the Play bar is laid out after the deck list and sticky, so it stays pinned to the
            // bottom while the list scrolls and rests here at the end.
            item(key = "startbar", span = { GridItemSpan(maxLineSpan) }) { Spacer(Modifier.height(with(density) { barH.toDp() } + 8.dp)) }
        }
        // position:sticky; bottom:0 — the bar sits at its slot, or at the bottom edge when the slot is further down.
        Box(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
            // Read in the layout phase only: reading the grid's layout in composition would recompose it every frame.
            val gap = with(density) { 8.dp.roundToPx() }
            Box(Modifier.offset {
                val info = grid.layoutInfo
                val slot = info.visibleItemsInfo.firstOrNull { it.key == "startbar" }
                val restY = slot?.let { it.offset.y - info.viewportStartOffset + gap } ?: Int.MAX_VALUE
                androidx.compose.ui.unit.IntOffset(0, (if (m.social) minOf(restY, info.viewportSize.height - barH) else info.viewportSize.height - barH).coerceAtLeast(0)) }.padding(horizontal = 16.dp).fillMaxWidth()
                .then(Modifier.onSizeChanged { sz -> barH = sz.height })) {
                // ::before: a short fade above the pinned bar so the panel reads as sliding under a dock.
                Box(Modifier.matchParentSize().drawBehind {
                    val h = 28.dp.toPx(); val ext = 20.dp.toPx()
                    drawRect(Brush.verticalGradient(listOf(Color.Transparent, Site.Bg.copy(alpha = .92f)), startY = -h + 1f, endY = 1f), Offset(-ext, -h + 1f), Size(size.width + 2 * ext, h))
                    // Solid ground from the bar down (fix list C4): no deck rows show through or under the pinned bar.
                    drawRect(Site.Bg, Offset(-ext, 0f), Size(size.width + 2 * ext, size.height + 120.dp.toPx()))
                })
                Box(Modifier.onGloballyPositioned { barAt.value = it.positionInRoot() }.clip(RoundedCornerShape(18.dp)).drawBehind {
                    if (pageLayer.size.width > 0) {
                        blurLayer.renderEffect = androidx.compose.ui.graphics.BlurEffect(14.dp.toPx(), 14.dp.toPx(), androidx.compose.ui.graphics.TileMode.Clamp)
                        blurLayer.record(pageLayer.size) { drawLayer(pageLayer) }
                        val d = gridAt.value - barAt.value
                        translate(d.x, d.y) { drawLayer(blurLayer) }
                    }
                }) { if (m.social) StartBar(m, signedIn, statusText(m), friend) { start() } else DeckBar(m, signedIn, statusText(m), wide = wideBar) { start() } }
            }
        }
        if (m.formatOpen) FormatSheet(m)
        if (quickFormatOpen) QuickFormatSheet(m) { quickFormatOpen = false }
        if (m.inspectOpen) Inspector(m, onRemove = { m.put(m.inspected, null); m.inspectOpen = false },
            onSave = { d -> scope.launch { try { PlayDeckSaver.save(context, d); toast("Deck saved to Your decks.") } catch (e: Exception) { toast(e.message ?: "Couldn’t save the deck.") } } },
            onOpenSaved = { id -> onOpenSaved(id) }, onCard = { cardPick = CardPick(it, "", null, "nonfoil") })
        cardPick?.let { pick -> BackHandler { cardPick = null }; CardSheet(pick, state, CardSheetActions(toast = toast), onClose = { cardPick = null }) }
    }
}

/** Lay a child out wider than its slot by [by] on each side (the head and seats span the page, past the panel's inset). */
private fun Modifier.outset(by: Dp) = layout { m, c -> val px = by.roundToPx()
    val p = m.measure(c.copy(minWidth = c.minWidth + 2 * px, maxWidth = c.maxWidth + 2 * px)); layout(c.maxWidth, p.height) { p.place(-px, 0) } }
private fun LazyGridScope.full(content: @Composable () -> Unit) = item(span = { GridItemSpan(maxLineSpan) }) { content() }

/** The card name the versus plate and table art use for the deck's face (its cover card, in Forge's spelling). */
internal fun factName(raw: JsonObject): String? {
    val commander = raw.get("commander")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotBlank() }
    return (commander ?: rowNames(raw).firstOrNull { it !in BASIC })?.let(EngineNames::name)
}

/** app.js engineMissingText. */
internal fun engineMissingText(label: String, names: List<String>) = label + " has " + (if (names.size == 1) "a card the rules engine can’t load yet: " else "${names.size} cards the rules engine can’t load yet, including ") + names[0] + "."

/** play-forge-setup-review.js forgeCpuDeckComplete. */
fun forgeCpuDeckComplete(deck: JsonObject): Boolean {
    val format = deck.get("format")?.takeIf { it.isJsonPrimitive }?.asString ?: return false
    if (format !in LIVE_FORMATS) return false
    fun rows(k: String) = deck.getAsJsonArray(k)?.mapNotNull { it as? JsonObject } ?: emptyList()
    fun qty(o: JsonObject) = o.get("qty")?.takeIf { it.isJsonPrimitive }?.asDouble ?: 0.0
    val cards = rows("cards"); val side = rows("side")
    if (cards.isEmpty() || (cards + side).any { (it.get("name")?.asString ?: "").isBlank() || qty(it) < 1 || qty(it) > 1000 || qty(it) != Math.floor(qty(it)) }) return false
    fun key(n: String?) = java.text.Normalizer.normalize(n ?: "", java.text.Normalizer.Form.NFKC).trim().lowercase()
    val declared = ((deck.getAsJsonArray("commanders")?.map { if (it.isJsonPrimitive) it.asString else (it as? JsonObject)?.get("name")?.asString } ?: emptyList()) +
        listOf(deck.get("commander")?.takeIf { it.isJsonPrimitive }?.asString)).map(::key).filter { it.isNotEmpty() }.distinct()
    val total = cards.sumOf(::qty)
    val size = mapOf("Commander" to 100.0, "Standard Brawl" to 60.0)[format]
    if (size != null) return declared.size in 1..2 && declared.all { n -> cards.any { key(it.get("name")?.asString) == n } } && total == size
    return declared.isEmpty() && total >= 60 && side.sumOf(::qty) <= 15
}

/** The footer only speaks up for a real problem (quick error, then Quick Play's pick reason). */
private fun statusText(m: LobbyModel): String = m.roomNote ?: m.quickError ?: m.error ?: (if (m.quick) m.quickMatch?.reason ?: "" else "")

private fun emptyText(source: String, format: String) = when (source) {
    "precons" -> "Load more precons to see published lists that are legal in $format."
    "community" -> "Load shared decks from friends, or save online lists in Decks."
    else -> "Refresh Meta decks to load published $format lists."
}

// ---------------------------------------------------------------- head

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Head(m: LobbyModel, onBack: () -> Unit, onFriends: () -> Unit, onSearch: () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.size(44.dp).clip(CircleShape).background(Site.Surface.copy(alpha = .7f)).border(1.dp, Line, CircleShape).clickable(onClick = onBack), contentAlignment = Alignment.Center) {
                androidx.compose.foundation.Image(SiteIcons.Back, "Back to Play", Modifier.size(22.dp), colorFilter = ColorFilter.tint(Site.Text)) }
            Column(Modifier.weight(1f)) {
                Text("PLAY", style = sans(11f, FontWeight.Bold, Gold, 3.3f, 16f))
                Text(if (m.quick) "Quick Play" else if (m.social) "Friends" else "Practice", style = if (lightMode) cinzel(24f, Site.Text, .48f, 25.2f) else cinzel(24f, spacing = .48f, line = 25.2f).copy(brush = Brush.verticalGradient(0.3f to Color(0xFFF8F0DC), 1f to Palette.Gold)))
            }
            Box(Modifier.size(44.dp).clip(CircleShape).background(Site.Surface.copy(alpha = .7f)).border(1.dp, Line, CircleShape).clickable(onClick = onSearch), contentAlignment = Alignment.Center) {
                androidx.compose.foundation.Image(SiteIcons.Search, "Search decks", Modifier.size(20.dp), colorFilter = ColorFilter.tint(Site.Text)) }
        }
        // Quick Play's one format picker is on the filter line (polish brief 2); Practice and Friends keep theirs here.
        if (!m.quick) FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(Modifier.height(44.dp).pill(Site.Surface.copy(alpha = .8f), Color(0xFF6C5F45)).clickable { m.formatOpen = true }.padding(start = 16.dp, end = 14.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(m.format, style = sans(14f, FontWeight.Bold, Site.Text))
                androidx.compose.foundation.Image(SiteIcons.Chevron, null, Modifier.size(18.dp), colorFilter = ColorFilter.tint(Site.Text))
            }
            PlaymatPicker(Modifier.weight(1f)) // playmatPickerMarkup, Practice only (.pl-head-tools .pl-mat{flex:1})
        }
    }
}

@Composable
private fun FormatSheet(m: LobbyModel) {
    PadScreen(PadActs(b = "Close", opaque = true))
    Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = .6f)).tap { m.formatOpen = false }, contentAlignment = Alignment.BottomCenter) {
        Column(Modifier.fillMaxWidth().widthIn(max = 560.dp).clip(RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp)).background(Site.Surface).border(1.dp, Line, RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp))
            .tap { }.windowInsetsPadding(WindowInsets.safeDrawing).padding(16.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            FORMAT_GROUPS.map { (l, r) -> l to (if (m.social) r.filter { it.first in FriendRooms.FORMATS } else r) }.filter { it.second.isNotEmpty() }.forEach { (label, rows) ->
                Text(label, style = sans(12f, FontWeight.Bold, Muted, 1f))
                rows.chunked(2).forEach { pair -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    pair.forEach { (f, note) ->
                        val live = f in LIVE_FORMATS; val on = m.format == f
                        Column(Modifier.weight(1f).heightIn(min = 64.dp).clip(RoundedCornerShape(Rule.Radius.Button))
                            .background(if (on) Picked else SolidColor(Site.Surface2)).border(1.dp, if (on) Color(0x66D8B76C) else Line, RoundedCornerShape(Rule.Radius.Button))
                            .alpha(if (live) 1f else .55f).clickable(enabled = live) { m.configureFormat(f); m.formatOpen = false }.padding(12.dp)) {
                            Text(f, style = sans(14f, FontWeight.Bold, if (on) Gold else Site.Text))
                            Text(note, style = sans(12f, color = Muted))
                            if (!live) Text("Next engine update", style = sans(11.5f, FontWeight.SemiBold, Palette.Gold))
                        }
                    }
                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                } }
            }
        }
    }
}

// ---------------------------------------------------------------- arena

@Composable
private fun Arena(m: LobbyModel, friend: FriendActions, onFocusDecks: () -> Unit) {
    val practice = !m.quick
    var seam by remember { mutableStateOf(-1) }
    Box {
        Column {
            Box(Modifier.onSizeChanged { seam = it.height }) { Seat(m, "player", practice, onFocusDecks) }
            if (m.social) FriendSeat(m, friend) else Seat(m, "opponent", practice, onFocusDecks)
        }
        // The VS medallion: a 44 px diamond with a gold edge and a dark ring, centred on the seam.
        Box(Modifier.align(if (m.social && seam > 0) Alignment.TopCenter else Alignment.Center).offset(y = if (m.social && seam > 0) with(LocalDensity.current) { seam.toDp() - 31.dp } else 0.dp).size(62.dp), contentAlignment = Alignment.Center) {
            Box(Modifier.size(44.dp).rotate(45f).drawBehind {
                drawRoundRect(Color(0x26E8B95B), Offset(-7.dp.toPx(), -7.dp.toPx()), Size(size.width + 14.dp.toPx(), size.height + 14.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(16.dp.toPx()))
                drawRoundRect(Color(0xFF0C0D10), Offset(-6.dp.toPx(), -6.dp.toPx()), Size(size.width + 12.dp.toPx(), size.height + 12.dp.toPx()), androidx.compose.ui.geometry.CornerRadius(15.dp.toPx()))
            }.clip(RoundedCornerShape(10.dp)).background(Brush.linearGradient(listOf(Color(0xFF2A2416), Color(0xFF121008)))).border(2.dp, StageGold, RoundedCornerShape(10.dp)))
            Text("VS", style = cinzel(14f, StageGold, 0f, 14f))
        }
    }
}

@Composable
private fun Seat(m: LobbyModel, key: String, practice: Boolean, onFocusDecks: () -> Unit) {
    val cpu = key == "opponent"; val deck = m.seat(key); val randomCpu = cpu && m.quick; val active = practice && m.inspected == key
    val profile by Account.profile.collectAsState()
    val who = if (cpu) (if (randomCpu) "CPU · RANDOM" else "CPU DECK") else ((profile?.username?.takeIf { it.isNotBlank() }?.let { "@$it" } ?: profile?.name ?: "You") + " · Your deck").uppercase()
    val title = deck?.name ?: if (randomCpu) "Random opponent" else if (cpu) "Choose CPU deck" else "Choose your deck"
    val detail = deck?.let { listOf(it.commander, "${it.count} cards").filter { s -> s.isNotBlank() }.joinToString(" · ") }
        ?: if (randomCpu) (m.quickMatch?.let { "${it.candidateCount} compatible list${if (it.candidateCount == 1) "" else "s"} considered" } ?: "Any ${m.format} deck, drawn when you press Play") else ""
    val shape = if (cpu) RoundedCornerShape(bottomStart = 18.dp, bottomEnd = 18.dp) else RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp)
    val seam = active || (!practice && !cpu)
    val art = deck?.raw?.let(::coverOf)
    Box(Modifier.fillMaxWidth().heightIn(min = 175.dp).shadow(22.dp, shape, ambientColor = Color.Black.copy(alpha = .467f), spotColor = Color.Black.copy(alpha = .467f)).clip(shape)
        .background(if (cpu) Brush.radialGradient(listOf(Color(0xFF1B2130), Color(0xFF0E1016)), center = Offset(.3f, .5f)) else SeatFill)
        .border(1.dp, if (seam) StageGold.copy(alpha = .75f) else Palette.Gold.copy(alpha = .25f), shape)
        .then(if (practice) Modifier.clickable { m.inspected = key } else if (deck == null && !cpu) Modifier.clickable(onClick = onFocusDecks) else Modifier)) {
        if (art != null) {
            Pic(art, Modifier.matchParentSize(), contentScale = ContentScale.Crop, alpha = .55f)
            Box(Modifier.matchParentSize().background(Brush.horizontalGradient(if (cpu) listOf(Color(0x330E1016), Color(0xE60E1016)) else listOf(Color(0xE60E1016), Color(0x330E1016)))))
        }
        // Empty seats show a card slot on the side facing the other seat; Quick Play's CPU shows three stacked backs.
        when {
            randomCpu -> Backs(Modifier.align(Alignment.CenterStart).padding(start = 10.dp))
            deck == null -> Slot(Modifier.align(if (cpu) Alignment.CenterStart else Alignment.CenterEnd).padding(horizontal = 40.dp))
        }
        // An empty seat's copy fills the seat up to its slot (slot 40 px in, 66 wide, then a 6 px gap), as on the site.
        val slotSide = if (deck == null && !randomCpu) 112.dp else 18.dp
        Column(Modifier.align(if (cpu) Alignment.CenterEnd else Alignment.CenterStart).padding(top = 18.dp, bottom = 18.dp, start = if (cpu) slotSide else 18.dp, end = if (cpu) 18.dp else slotSide)
            .fillMaxWidth(if (randomCpu) .62f else 1f),
            horizontalAlignment = if (cpu) Alignment.End else Alignment.Start, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(who, style = sans(11f, FontWeight.Bold, if (cpu) Color(0xFF8EC5FF) else Color(0xFFF0C27A), 1.76f, 16f), textAlign = if (cpu) TextAlign.End else TextAlign.Start)
            Text(title, style = cinzel(21f, line = 23.5f), textAlign = if (cpu) TextAlign.End else TextAlign.Start)
            if (detail.isNotEmpty()) Text(detail, style = sans(13f, color = Color(0xFFD3D9DF)), textAlign = if (cpu) TextAlign.End else TextAlign.Start)
            if (deck != null) Box(Modifier.padding(top = 4.dp).height(44.dp).pill(Color(0xB30C0E13), Color(0x33FFFFFF)).clickable { m.inspected = key; m.inspectOpen = true }.padding(horizontal = 12.dp),
                contentAlignment = Alignment.Center) { Text("Inspect", style = sans(14f, FontWeight.Bold, Color(0xFFF1E9D8))) }
        }
    }
}

@Composable
private fun Slot(modifier: Modifier) {
    Box(modifier.size(66.dp, 92.dp).clip(RoundedCornerShape(10.dp)).background(Color(0xB30C0E14))
        .background(Brush.radialGradient(listOf(Color(0x22E8B95B), Color.Transparent)))
        .drawBehind { drawRoundRect(Palette.Gold.copy(alpha = .533f), style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(4.dp.toPx(), 3.dp.toPx()))), cornerRadius = androidx.compose.ui.geometry.CornerRadius(10.dp.toPx())) },
        contentAlignment = Alignment.Center) {
        Text("+", style = sans(30f, FontWeight.Normal, StageGold, 0f, 30f))
    }
}

/** .pl-backs: three card backs fanned (navy stripes, gold rings), at .5 opacity on phones. */
@Composable
private fun Backs(modifier: Modifier) {
    Box(modifier.size(140.dp, 120.dp).alpha(.5f)) {
        listOf(-12f to 0.dp, -4f to 22.dp, 6f to 44.dp).forEach { (deg, x) ->
            Canvas(Modifier.offset(x = x, y = 8.dp).size(84.dp, 104.dp).rotate(deg).clip(RoundedCornerShape(8.dp)).border(2.dp, Color(0xFFB08A4A), RoundedCornerShape(8.dp))) {
                val stripe = 6.dp.toPx(); var i = -size.height
                drawRect(Color(0xFF1A2A44))
                while (i < size.width + size.height) { drawLine(Color(0xFF22365A), Offset(i, 0f), Offset(i + size.height, size.height), stripe); i += stripe * 2 }
                drawCircle(Palette.Gold.copy(alpha = .4f), 25.dp.toPx(), center, style = Stroke(1.dp.toPx())); drawCircle(Color(0x55E8B95B), 16.dp.toPx(), center)
            }
        }
    }
}

// ---------------------------------------------------------------- start bar

@Composable
private fun StartBar(m: LobbyModel, signedIn: Boolean, status: String, friend: FriendActions, onStart: () -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Rule.Color.Bar).padding(horizontal = 10.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (status.isNotEmpty()) Text(status, style = sans(13f, color = SoftInk), modifier = Modifier.padding(horizontal = 4.dp))
        if (m.social) FriendInvite(m, friend)
        if (!m.quick && !m.social) Row(Modifier.fillMaxWidth().height(54.dp).pill(TabsFill, Line).padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("CPU", style = sans(11f, FontWeight.Normal, Muted), modifier = Modifier.padding(horizontal = 10.dp))
            listOf("Easy", "Medium", "Hard").forEach { lv -> val on = m.difficulty == lv
                Box(Modifier.weight(1f).height(44.dp).clip(RoundedCornerShape(999.dp)).then(if (on) Modifier.background(Picked).border(1.dp, Color(0x66D8B76C), RoundedCornerShape(999.dp)) else Modifier)
                    .clickable { m.difficulty = lv; m.quickMatch = null }, contentAlignment = Alignment.Center) { Text(CPU_LABELS.getValue(lv), style = sans(15f, color = if (on) Gold else Muted)) }
            }
        }
        val room = m.room
        val label = if (m.social) (if (!signedIn) "Sign in to play" else if (room is LobbyModel.Room.Busy) (if (m.target != null) "Sending…" else "Opening the room…") else if (m.player == null) "Pick your deck"
            else if (room is LobbyModel.Room.Waiting) (if (m.target != null) "Waiting for ${m.targetName}…" else "Waiting for your friend…")
            else if (room is LobbyModel.Room.Guest) "Join room" else if (m.target != null) "Send challenge" else "Create room")
            else if (!signedIn) "Sign in to play" else if (m.quickBusy) "Finding CPU…" else if (m.player == null) "Pick your deck" else if (!m.quick && m.opponent == null) "Pick the CPU deck" else "Play vs CPU"
        val ready = if (m.social) (!signedIn || (m.player != null && room is LobbyModel.Room.Idle || m.player != null && room is LobbyModel.Room.Guest)) else (!signedIn || (!m.quickBusy && m.player != null && (m.quick || m.opponent != null)))
        val shape = RoundedCornerShape(10.dp)
        // Controller: X = this Play button, in its own words, while it can be pressed.
        PadScreen(PadActs(x = if (ready) PadAct(label, onStart) else null))
        // .cs-plate:disabled — the dark plate at opacity .6 under saturate(.4) (#d6ad64 reads #bfaf92).
        Box(Modifier.fillMaxWidth().height(50.dp).then(if (ready) Modifier else Modifier.alpha(.6f)).clip(shape)
            .background(if (ready) GoldPlate else Brush.verticalGradient(listOf(Color(0xFF1B1A16), Color(0xFF121113))))
            .border(1.dp, Color(0xFF5A3B12), shape).clickable(enabled = ready, onClick = onStart), contentAlignment = Alignment.Center) {
            Text("◆  $label  ◆".let { if (signedIn) it else label }, style = cinzel(15f, if (ready) Color(0xFF2A1906) else Color(0xFFBFAF92), 1.5f, 15f))
        }
    }
}

// ---------------------------------------------------------------- deck browser

@Composable
private fun LibraryHead(m: LobbyModel, source: String, signedIn: Boolean, onOpenDecks: () -> Unit, quickCounts: Map<String, Int> = emptyMap(),
                        chipFocus: List<FocusRequester> = emptyList(), onChipDown: (Int) -> Unit = {}, searchFocus: FocusRequester? = null,
                        onChipFocus: (Int, Boolean) -> Unit = { _, _ -> }, searchShown: Boolean = true, onFormat: () -> Unit = {}, onFriends: (() -> Unit)? = null) {
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // Quick Play: the bottom bar names your deck, so the list needs no seat line or tools row (Open Decks sits by the count).
        // Practice (0.4.95 audit): no seat heading either; the count line names the seat and the bar underlines it.
        if (!m.quick) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (source == "yours" && signedIn) {
                val open = pasteShown(m)
                Row(Modifier.height(44.dp).pill(if (open) Gold.copy(alpha = .16f) else Site.Surface2, if (open) Gold else PasteEdge)
                    .clickable { m.pasteOpen = !open }.padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                    Canvas(Modifier.size(15.dp)) { // play-menu.js clipboard icon, viewBox 24
                        val k = size.width / 24f
                        val path = androidx.compose.ui.graphics.Path().apply {
                            moveTo(9 * k, 4 * k); lineTo(15 * k, 4 * k); lineTo(15 * k, 7 * k); lineTo(9 * k, 7 * k); close()
                            moveTo(7 * k, 5.5f * k); lineTo(5.5f * k, 5.5f * k); lineTo(5.5f * k, 20.5f * k); lineTo(18.5f * k, 20.5f * k); lineTo(18.5f * k, 5.5f * k); lineTo(17 * k, 5.5f * k)
                            moveTo(9 * k, 12 * k); lineTo(15 * k, 12 * k); moveTo(9 * k, 16 * k); lineTo(13 * k, 16 * k) }
                        drawPath(path, Gold, style = Stroke(1.8f * k, cap = androidx.compose.ui.graphics.StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round))
                    }
                    Text("Paste list", style = sans(14f, FontWeight.Bold, Site.Text), maxLines = 1)
                }
            }
            Box(Modifier.height(44.dp).pill(Site.Surface2, Line).clickable(onClick = onOpenDecks).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                Text("Open Decks", style = sans(14f, FontWeight.Bold, Site.Text), maxLines = 1) }
            // Practice: Invite a friend joins Paste and Open Decks on one row (0.4.95), so the decks start higher.
            if (onFriends != null) Row(Modifier.height(44.dp).pill(Color(0xB30D0F14), Color(0xFF766647)).clickable(onClick = onFriends)
                .semantics { contentDescription = "Invite a friend" }.padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                androidx.compose.foundation.Image(SiteIcons.Friends, null, Modifier.size(16.dp), colorFilter = ColorFilter.tint(Color(0xFFF6E4BB)))
                Text("Invite", style = sans(14f, FontWeight.Bold, Color(0xFFF6E4BB)), maxLines = 1)
            }
        }
        if (m.quick) {
            // Polish brief 2: one filter line, the source tabs (with their counts) and ONE format picker.
            BoxWithConstraints(Modifier.fillMaxWidth()) {
                val formatWidth = (maxWidth * .32f).coerceIn(78.dp, 120.dp)
                val compact = maxWidth < 436.dp || androidx.compose.ui.platform.LocalDensity.current.fontScale > 1.1f
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(if (compact) 5.dp else 8.dp)) {
                    Row(Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(TabsFill).border(1.dp, Line, RoundedCornerShape(14.dp)).padding(3.dp)) {
                        QUICK_SOURCES.forEach { (k, label) ->
                            val on = source == k
                            val count = quickCounts[k]
                            val ink = if (on) Site.Text else Muted
                            Column(Modifier.weight(if (k == "precons") 1.35f else 1f).height(46.dp).clip(RoundedCornerShape(10.dp))
                                .then(if (on) Modifier.background(Picked).border(1.dp, Color(0x66D8B76C), RoundedCornerShape(10.dp)) else Modifier)
                                .clickable { m.source = k; m.query = "" }.testTag("qsrc:$k").padding(horizontal = 2.dp),
                                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                                androidx.compose.foundation.text.BasicText(if (compact || count == null) label else "$label $count", style = sans(13f, FontWeight.SemiBold, ink, line = 16f),
                                    maxLines = 1, autoSize = androidx.compose.foundation.text.TextAutoSize.StepBased(9.sp, 13.sp, 0.5.sp))
                                if (compact && count != null) Text("$count", style = sans(11f, color = ink, line = 13f), maxLines = 1)
                            }
                        }
                    }
                    // The pad reaches it with Up from the top row of decks; Left and Right step the format, Down goes back to the decks, A opens the list.
                    val chips = QuickPick.chips(LIVE_FORMATS); val at = chips.indexOf(m.pickFormat).coerceAtLeast(0)
                    Row(Modifier.then(if (compact) Modifier.width(formatWidth) else Modifier).height(52.dp).clip(RoundedCornerShape(14.dp)).background(Site.Surface2).border(1.dp, if (m.pickFormat != null) Gold else Line, RoundedCornerShape(14.dp))
                        .then(chipFocus.firstOrNull()?.let { Modifier.focusRequester(it) } ?: Modifier).onFocusChanged { onChipFocus(at, it.isFocused) }
                        .onPreviewKeyEvent { e ->
                            if (e.type != androidx.compose.ui.input.key.KeyEventType.KeyDown) return@onPreviewKeyEvent false
                            when (e.key) {
                                androidx.compose.ui.input.key.Key.DirectionDown -> { onChipDown(at); true }
                                androidx.compose.ui.input.key.Key.DirectionLeft -> { QuickPick.chipStep(chips.size, at, QuickPick.Dir.LEFT)?.let { m.pickFormat = chips[it] }; true }
                                androidx.compose.ui.input.key.Key.DirectionRight -> { QuickPick.chipStep(chips.size, at, QuickPick.Dir.RIGHT)?.let { m.pickFormat = chips[it] }; true }
                                else -> false
                            } }
                        .clickable(onClick = onFormat).semantics { contentDescription = "Format, ${QuickPick.chipLabel(m.pickFormat)}" }.testTag("qfmt:${QuickPick.chipLabel(m.pickFormat)}")
                        .padding(start = 12.dp, end = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        androidx.compose.foundation.text.BasicText(m.pickFormat ?: if (compact) "All" else "All formats", Modifier.weight(1f, fill = false), style = sans(14f, FontWeight.Bold, Site.Text), maxLines = 2, autoSize = androidx.compose.foundation.text.TextAutoSize.StepBased(9.sp, 14.sp, .5.sp))
                        androidx.compose.foundation.Image(SiteIcons.Chevron, null, Modifier.size(16.dp), colorFilter = ColorFilter.tint(Gold))
                    }
                }
            }
        }
        else TabsRow(SOURCES.size, Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(TabsFill).border(1.dp, Line, RoundedCornerShape(14.dp)).padding(3.dp)) { tab ->
            SOURCES.forEach { (k, label) -> val on = source == k
                Box(tab.height(44.dp).clip(RoundedCornerShape(10.dp)).then(if (on) Modifier.background(Picked).border(1.dp, Color(0x66D8B76C), RoundedCornerShape(10.dp)) else Modifier)
                    .clickable { m.source = k; m.query = "" }.padding(horizontal = 4.dp), contentAlignment = Alignment.Center) {
                    Text(if (k == "yours") "Mine" else label, style = sans(13f, color = if (on) Site.Text else Muted), maxLines = 1, softWrap = false) }
            }
        }
        if (source != "random" && searchShown) Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Box(Modifier.fillMaxWidth().height(44.dp).clip(RoundedCornerShape(Rule.Radius.Card)).background(Site.Surface).border(1.dp, Line, RoundedCornerShape(Rule.Radius.Card)).padding(horizontal = 12.dp), contentAlignment = Alignment.CenterStart) {
                if (m.query.isEmpty()) Text("Deck name or commander", style = sans(15f, color = Muted.copy(alpha = .7f)))
                BasicTextField(m.query, { if (it.length <= 160) m.query = it }, singleLine = true, textStyle = sans(15f), cursorBrush = SolidColor(Gold),
                    modifier = Modifier.fillMaxWidth().semantics { contentDescription = "Search ${SOURCES.first { it.first == source }.second.lowercase()}" }
                        .then(searchFocus?.let { Modifier.focusRequester(it) } ?: Modifier))
            }
        }
    }
}

/** The deck count, and Open Decks beside it in Quick Play (polish brief 2: one line, not a tools row). */
@Composable
private fun CountLine(text: String, onOpenDecks: (() -> Unit)?) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 3.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, style = sans(13f, color = Muted), modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (onOpenDecks != null) Box(Modifier.heightIn(min = 44.dp).clip(RoundedCornerShape(999.dp)).clickable(onClick = onOpenDecks).padding(horizontal = 10.dp), contentAlignment = Alignment.Center) {
            Text("Open Decks", style = sans(14f, FontWeight.Bold, Gold)) }
    }
}

/** Quick Play's format list: All, then the formats the lobby plays (the chips it replaces, same order). */
@Composable
private fun QuickFormatSheet(m: LobbyModel, onClose: () -> Unit) {
    PadScreen(PadActs(b = "Close", opaque = true))
    Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = .6f)).tap(onClose), contentAlignment = Alignment.BottomCenter) {
        Column(Modifier.fillMaxWidth().widthIn(max = 560.dp).clip(RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp)).background(Site.Surface).border(1.dp, Line, RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp))
            .tap { }.windowInsetsPadding(WindowInsets.safeDrawing).padding(16.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Format", style = sans(12f, FontWeight.Bold, Muted, 1f))
            QuickPick.chips(LIVE_FORMATS).chunked(2).forEach { pair -> Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                pair.forEach { f -> val on = m.pickFormat == f
                    Box(Modifier.weight(1f).height(52.dp).clip(RoundedCornerShape(Rule.Radius.Button)).background(if (on) Picked else SolidColor(Site.Surface2))
                        .border(1.dp, if (on) Color(0x66D8B76C) else Line, RoundedCornerShape(Rule.Radius.Button)).clickable { m.pickFormat = f; onClose() }.padding(horizontal = 12.dp),
                        contentAlignment = Alignment.CenterStart) { Text(f ?: "All formats", style = sans(14f, FontWeight.Bold, if (on) Gold else Site.Text)) }
                }
                if (pair.size == 1) Spacer(Modifier.weight(1f))
            } }
        }
    }
}

/**
 * Polish brief 2: Quick Play and Practice's fixed bottom bar. Your deck (thumb and name) and who it plays (Quick Play: a random
 * deck of the format; Practice: the CPU deck, tap to choose it), the CPU level, Inspect and the gold Play in its usual words.
 * On a wide screen it is one row.
 */
@Composable
private fun DeckBar(m: LobbyModel, signedIn: Boolean, status: String, wide: Boolean, onStart: () -> Unit) {
    val you = m.player; val cpu = m.opponent; val practice = !m.quick
    val label = if (!signedIn) "Sign in to play" else if (m.quickBusy) "Finding CPU…" else if (you == null) "Pick your deck" else if (practice && cpu == null) "Pick the CPU deck" else "Play vs CPU"
    val ready = !signedIn || (!m.quickBusy && you != null && (m.quick || cpu != null))
    PadScreen(PadActs(x = if (ready) PadAct(label, onStart) else null))
    val inspectSeat = if (practice) m.inspected else "player"
    val canInspect = m.seat(inspectSeat) != null
    // Quick Play always meets the Normal CPU (the match start sends "Medium"), so only Practice shows the level.
    val level = @Composable { tight: Boolean ->
        Row(Modifier.clip(RoundedCornerShape(999.dp)).background(TabsFill).border(1.dp, Line, RoundedCornerShape(999.dp)).padding(if (tight) 2.dp else 3.dp)) {
            listOf("Easy", "Medium", "Hard").forEach { lv -> val on = m.difficulty == lv
                Box(Modifier.height(if (tight) 40.dp else 44.dp).clip(RoundedCornerShape(999.dp)).then(if (on) Modifier.background(Picked).border(1.dp, Color(0x66D8B76C), RoundedCornerShape(999.dp)) else Modifier)
                    .clickable { m.difficulty = lv; m.quickMatch = null }.semantics { contentDescription = "CPU ${CPU_LABELS.getValue(lv)}" }.padding(horizontal = if (tight) 8.dp else 10.dp), contentAlignment = Alignment.Center) {
                    Text(CPU_LABELS.getValue(lv), style = sans(if (tight) 12.5f else 13f, if (on) FontWeight.Bold else FontWeight.SemiBold, if (on) Gold else Muted), maxLines = 1, softWrap = false) }
            }
        }
    }
    val seats = @Composable { mod: Modifier ->
        Row(mod, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            val art = you?.raw?.let(::coverOf); val thumb = RoundedCornerShape(10.dp)
            Box(Modifier.size(52.dp).clip(thumb).background(Site.Surface2).border(1.dp, if (you != null) Gold else Line, thumb)) {
                if (art != null) Pic(art, Modifier.matchParentSize(), contentScale = ContentScale.Crop) }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                val youOn = practice && m.inspected == "player"; val cpuOn = practice && m.inspected == "opponent"
                Text(you?.name ?: "Your deck", style = sans(15f, FontWeight.Bold, if (you != null) Site.Text else Muted), maxLines = 1, overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.then(if (practice) Modifier.heightIn(min = 44.dp).clickable { m.inspected = "player" }.wrapContentHeight(Alignment.CenterVertically) else Modifier).then(if (youOn) Modifier.drawBehind {
                        drawLine(Gold, Offset(0f, size.height), Offset(size.width, size.height), 1.5.dp.toPx()) } else Modifier))
                if (m.quick) Text("against a random ${m.format} deck", style = sans(12f, color = SoftInk), maxLines = 1, overflow = TextOverflow.Ellipsis)
                else Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("vs " + (cpu?.name ?: "CPU deck"), style = sans(12.5f, FontWeight.SemiBold, if (cpuOn) Gold else SoftInk), maxLines = 1, overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f).heightIn(min = 44.dp).clickable { m.inspected = "opponent" }.semantics { contentDescription = "CPU deck, ${cpu?.name ?: "not chosen"}" }.wrapContentHeight(Alignment.CenterVertically))
                    // Phones (0.4.95 audit): the level shares this line, so Practice's bar is as short as Quick Play's.
                    if (!wide) level(true)
                }
            }
        }
    }
    val inspect = @Composable { mod: Modifier ->
        Box(mod.height(56.dp).then(if (canInspect) Modifier else Modifier.alpha(.5f)).clip(RoundedCornerShape(14.dp)).border(1.dp, Palette.Gold.copy(alpha = .502f), RoundedCornerShape(14.dp))
            .clickable(enabled = canInspect) { m.inspected = inspectSeat; m.inspectOpen = true }, contentAlignment = Alignment.Center) {
            Text("Inspect", style = sans(15f, FontWeight.Bold, Site.Text)) }
    }
    val play = @Composable { mod: Modifier ->
        val shape = RoundedCornerShape(14.dp)
        Box(mod.height(56.dp).then(if (ready) Modifier else Modifier.alpha(.6f)).clip(shape)
            .background(if (ready) GoldPlate else Brush.verticalGradient(listOf(Color(0xFF1B1A16), Color(0xFF121113))))
            .border(1.dp, Color(0xFF5A3B12), shape).clickable(enabled = ready, onClick = onStart), contentAlignment = Alignment.Center) {
            androidx.compose.foundation.text.BasicText(label, style = cinzel(17f, if (ready) Color(0xFF2A1906) else Color(0xFFBFAF92), 1.2f, 18f), maxLines = 1, overflow = TextOverflow.Ellipsis,
                autoSize = androidx.compose.foundation.text.TextAutoSize.StepBased(minFontSize = 12.sp, maxFontSize = 17.sp, stepSize = 0.5.sp))
        }
    }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Rule.Color.Bar).border(1.dp, Palette.Gold.copy(alpha = .35f), RoundedCornerShape(18.dp))
        .padding(horizontal = 12.dp, vertical = 10.dp).testTag("deckBar"), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (status.isNotEmpty()) Text(status, style = sans(13f, color = SoftInk), modifier = Modifier.padding(horizontal = 4.dp))
        if (wide) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            seats(Modifier.weight(1f)); if (!m.quick) level(false); inspect(Modifier.width(110.dp)); play(Modifier.width(240.dp))
        } else {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { seats(Modifier.weight(1f)) }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { inspect(Modifier.width(104.dp)); play(Modifier.weight(1f)) }
        }
    }
}

/** Quick Play's copy of a deck for its seat and its Power read: the same object selectDeck seats, so the read is the seat's. */
private fun quickRaw(d: TableDecks.Deck): JsonObject = d.raw.deepCopy().apply { if (!has("id")) addProperty("id", d.id); addProperty("format", d.format) }

/**
 * Each Quick Play deck's seat copy, colour pips and cover, worked out once per deck and per card-facts update, not on every redraw.
 * Thor, 22 Nov (adb, 0.4.104): opening Quick Play froze the screen six times in four seconds, 0.5 to 0.8 s each, while every tile
 * deep-copied its deck and looked up each of its cards again on each redraw. The seat copy is kept while the deck is unchanged, so the
 * tile's Power read (keyed on it) is not hashed again either.
 */
internal class DeckLooks {
    class Look(val src: JsonObject, val facts: Any?, val seat: JsonObject, val colors: List<String>, val cover: String?)
    private val kept = HashMap<String, Look>()
    /** Builds made, for tests. */
    var built = 0; private set
    fun of(key: String, src: JsonObject, facts: Any?, commander: String, seat: () -> JsonObject): Look {
        val old = kept[key]
        if (old != null && old.facts === facts && (old.src === src || old.src == src)) return old
        val same = old != null && (old.src === src || old.src == src)
        built++
        return Look(src, facts, if (same) old!!.seat else seat(), deckColors(commander, src), coverOf(src)).also { kept[key] = it }
    }
}

/** The deck's colour pips: its commander's identity, else the colours of its cards (QuickPick.colors). */
private fun deckColors(commander: String, raw: JsonObject): List<String> =
    QuickPick.colors(factByName(commander)?.k, rowNames(raw).filter { it !in BASIC }.mapNotNull { factByName(it)?.k })

/**
 * 0.4.59 T8, one Quick Play deck tile: the deck's own art on top, its name under it in Cinzel on up to two lines (never cut: the
 * size steps down to fit), then format and card count, the colour pips and the Power chip the deck page draws (QuickPower's read,
 * the deck page's number). Missing cards greys it; ✓ marks your pick. A plays it (pad); a tap picks it.
 */
@Composable
private fun QuickTile(id: String, name: String, format: String, count: Int, colors: List<String>, raw: JsonObject, selected: Boolean, locked: Boolean,
                      focus: FocusRequester, onRing: () -> Unit, onSteer: (QuickPick.Dir) -> Boolean, onFocus: (Boolean) -> Unit = {}, artRatio: Float = 1.25f,
                      cover: String? = null, onPlay: () -> Unit, onClick: () -> Unit) {
    val shape = RoundedCornerShape(14.dp)
    val filter = if (locked) Greyed else null
    val v by QuickPower.version.collectAsState()
    // The deck's Power key (a hash of the whole list) once per deck; each new batch of reads only looks it up.
    val powerKey = remember(raw, format) { if (format.isBlank()) null else QuickPower.keyOf(format, raw) }
    val read = remember(powerKey, v) { powerKey?.let { QuickPower.peekKey(it) } }
    val power = read?.power?.let { "${kotlin.math.round(it).toInt()}" }
    val tier = if (format == "Commander" && read?.bracket != null) dev.cardstashy.nativeplay.match.PowerTier.bracketLabel(read.bracket) else dev.cardstashy.nativeplay.match.PowerTier.powerTier(read?.power)
    Column(Modifier.fillMaxWidth().then(if (selected) Modifier.border(2.dp, Gold, RoundedCornerShape(16.dp)).padding(3.dp) else Modifier)
        .alpha(if (locked) .6f else 1f).clip(shape).background(Site.Surface2).border(1.dp, Line, shape)
        .focusRequester(focus).onFocusChanged { onFocus(it.isFocused); if (it.isFocused) onRing() }
        .onPreviewKeyEvent { e ->
            if (e.type != androidx.compose.ui.input.key.KeyEventType.KeyDown) return@onPreviewKeyEvent false
            when (e.key) {
                androidx.compose.ui.input.key.Key.DirectionUp -> onSteer(QuickPick.Dir.UP)
                androidx.compose.ui.input.key.Key.DirectionDown -> onSteer(QuickPick.Dir.DOWN)
                androidx.compose.ui.input.key.Key.DirectionLeft -> onSteer(QuickPick.Dir.LEFT)
                androidx.compose.ui.input.key.Key.DirectionRight -> onSteer(QuickPick.Dir.RIGHT)
                // The pad's A reaches the screen as the d-pad centre (MainActivity): A plays the deck under the ring.
                androidx.compose.ui.input.key.Key.ButtonA, androidx.compose.ui.input.key.Key.DirectionCenter -> { if (e.nativeKeyEvent.repeatCount == 0) onPlay(); true }
                else -> false
            } }
        .testTag("deck:" + id).clickable(onClick = onClick)) {
        Box(Modifier.fillMaxWidth().aspectRatio(artRatio)) {
            if (cover != null) Pic(cover, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, colorFilter = filter)
            Row(Modifier.align(Alignment.TopEnd).padding(6.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) { colors.forEach { Symbol(it, 15.dp) } }
            if (selected) Text("✓ Selected", style = sans(11f, FontWeight.Bold, Color(0xFF1B1406)), modifier = Modifier.align(Alignment.BottomStart).padding(6.dp)
                .clip(RoundedCornerShape(999.dp)).background(Gold).padding(horizontal = 8.dp, vertical = 2.dp))
            else if (locked) Text("Missing cards", style = sans(11f, FontWeight.SemiBold, Color(0xFFF3E6C4)), modifier = Modifier.align(Alignment.BottomStart).padding(6.dp)
                .clip(RoundedCornerShape(999.dp)).background(Color.Black.copy(alpha = .66f)).padding(horizontal = 8.dp, vertical = 2.dp))
        }
        Column(Modifier.padding(horizontal = 8.dp, vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            // Two lines, never cut: the largest size from 13.5 sp down whose two lines hold the whole name.
            // The name's room is two lines at full size on every tile, so a row's tiles stay level whatever size a name takes.
            BoxWithConstraints(Modifier.fillMaxWidth().height(with(androidx.compose.ui.platform.LocalDensity.current) { (13.5f * 1.15f * 2f).sp.toDp() }), contentAlignment = Alignment.CenterStart) {
                val measurer = androidx.compose.ui.text.rememberTextMeasurer()
                val wPx = constraints.maxWidth
                val size = remember(name, wPx) {
                    generateSequence(13.5f) { it - .5f }.takeWhile { it >= 7f }.firstOrNull { sz ->
                        !measurer.measure(name, cinzel(sz, Color.White, .01f * sz, sz * 1.15f), maxLines = 2, constraints = androidx.compose.ui.unit.Constraints(maxWidth = wPx)).hasVisualOverflow } ?: 7f }
                Text(name, style = cinzel(size, Color.White, .01f * size, size * 1.15f), maxLines = 2, minLines = 2, softWrap = true, modifier = Modifier.testTag("deckname:" + id))
            }
            Text("${format.ifBlank { "Casual" }} · $count cards", style = sans(11.5f, FontWeight.SemiBold, Muted), maxLines = 1, overflow = TextOverflow.Ellipsis)
            PowerChip(power, "power", tier)
        }
    }
}

/** views.js deckTile in the lobby grid (square on phones; stats hidden): art, shade, deck box, colour identity, Cinzel name. */
@Composable
private fun DeckChoice(d: TableDecks.Deck, selected: Boolean, locked: Boolean, focus: FocusRequester? = null, onRing: () -> Unit = {}, onClick: () -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    val cover = coverOf(d.raw)
    val filter = if (locked) Greyed else null
    Box(Modifier.aspectRatio(1f).then(if (selected) Modifier.border(2.dp, Gold, RoundedCornerShape(18.dp)).padding(3.dp) else Modifier)) {
        Box(Modifier.fillMaxSize().alpha(if (locked) .6f else 1f).clip(shape).background(Site.Surface2).border(1.dp, Line, shape)
            .then(if (focus != null) Modifier.focusRequester(focus) else Modifier).onFocusChanged { if (it.isFocused) onRing() }.testTag("deck:" + d.id)
            .clickable(onClick = onClick)) {
            if (cover != null) Pic(cover, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, colorFilter = filter)
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to Color.Transparent, .28f to Color.Transparent, .78f to Color(0xD907080B), 1f to Color(0xF507080B))))
            DeckBox(rowNames(d.raw).take(3), Modifier.padding(10.dp), filter)
            ColorDots(d.commander, Modifier.align(Alignment.TopEnd).padding(10.dp))
            Text(d.name, style = cinzel(14f, Color.White, .14f, 16.1f), maxLines = 3, overflow = TextOverflow.Ellipsis,
                modifier = Modifier.align(Alignment.BottomStart).padding(start = 12.dp, end = 12.dp, bottom = if (selected) 50.dp else if (locked) 30.dp else 16.dp))
        }
        if (selected) Text("✓ Selected", style = sans(12f, FontWeight.Bold, Color(0xFF1B1406)), modifier = Modifier.align(Alignment.BottomStart).padding(12.dp)
            .shadow(14.dp, RoundedCornerShape(999.dp)).clip(RoundedCornerShape(999.dp)).background(Gold).padding(horizontal = 10.dp, vertical = 4.dp))
        else if (locked) Text("Missing cards", style = sans(12f, FontWeight.SemiBold, Color(0xFFF3E6C4)), modifier = Modifier.align(Alignment.BottomStart).padding(8.dp)
            .clip(RoundedCornerShape(999.dp)).background(Color.Black.copy(alpha = .66f)).padding(horizontal = 8.dp, vertical = 2.dp))
    }
}

/** deck-box.js at phone size (42×46): the box's case wears the first card, the next two rest behind it at ∓5°. */
@Composable
private fun DeckBox(names: List<String>, modifier: Modifier, filter: ColorFilter?) {
    val imgs = names.map { factByName(it)?.i }
    Box(modifier.size(42.dp, 46.dp), contentAlignment = Alignment.Center) {
        imgs.drop(1).forEachIndexed { i, u -> if (u != null) Pic(u, Modifier.size(33.dp, 46.dp).graphicsLayer { translationX = (if (i == 0) -3 else 3).dp.toPx(); rotationZ = if (i == 0) -5f else 5f }
            .clip(RoundedCornerShape(Rule.Radius.Tag)).border(1.dp, Color(0x26FFFFFF), RoundedCornerShape(Rule.Radius.Tag)), contentScale = ContentScale.Crop, colorFilter = filter) }
        Box(Modifier.size(33.dp, 46.dp).shadow(8.dp, RoundedCornerShape(Rule.Radius.Tag)).clip(RoundedCornerShape(Rule.Radius.Tag))
            .background(Brush.linearGradient(listOf(Color(0xFF9A8BBB), Color(0xFF7664A0), Color(0xFF5C4E7D)))).border(1.dp, Color(0x30FFFFFF), RoundedCornerShape(Rule.Radius.Tag))) {
            imgs.firstOrNull()?.let { Pic(it, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, alignment = androidx.compose.ui.BiasAlignment(0f, -.56f), colorFilter = filter) }
                ?: Text("▱", style = sans(18f, color = Color.White), modifier = Modifier.align(Alignment.Center))
            Box(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(Color(0x30FFFFFF), Color.Transparent), end = Offset(40f, 60f))))
        }
    }
}

/** ui.js colorDots(meta(commander)): the colour identity's symbols, the colourless one when there is none. */
@Composable
private fun ColorDots(commander: String, modifier: Modifier) {
    val id = factByName(commander)?.k?.map { it.toString() }?.takeIf { it.isNotEmpty() } ?: listOf("C")
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(2.dp)) { id.forEach { Symbol(it, 20.dp) } }
}

@Composable
private fun Empty(title: String, text: String) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Site.Surface2.copy(alpha = .6f)).border(1.dp, Line, RoundedCornerShape(16.dp)).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(title, style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = Site.Text))
        Text(text, style = sans(14f, color = Muted))
    }
}

// ---------------------------------------------------------------- sources

/** The lobby's loaded lists per source and format (app.js playSources + playSourceEntries). */
class LobbySources {
    data class Entry(val key: String, val kind: String, val detail: String, val deck: JsonObject)
    data class Status(val busy: Boolean = false, val message: String = "", val error: String = "")
    private val lists = androidx.compose.runtime.mutableStateMapOf<String, List<Entry>>()
    val statuses = androidx.compose.runtime.mutableStateMapOf<String, Status>()
    private var community: List<dev.cardstashy.nativeplay.play.CommunityDecks.Shared> = emptyList()
    /** playSourceEntries' community rows: friends' shared decks in the format, then your saved online lists in it. */
    private fun communityEntries(format: String) = community.filter { it.deck.get("format")?.asString == format }.map { Entry("community:" + it.key, "community", it.detail, it.deck.deepCopy()) } +
        Workspace.references.value.filter { it.get("format")?.takeIf { f -> f.isJsonPrimitive }?.asString == format && it.get("cards")?.isJsonArray == true }.map { d ->
            val src = d.getAsJsonObject("source")
            Entry("reference:" + (d.get("id")?.asString ?: ""), "community", src?.get("author")?.asString?.ifBlank { null } ?: src?.get("website")?.asString?.ifBlank { null } ?: "Saved online list", d.deepCopy()) }
    fun entries(source: String, format: String) = lists["$source:$format"] ?: emptyList()
    fun forget(source: String) { lists.keys.filter { it.startsWith("$source:") }.forEach { lists.remove(it); statuses.remove(it) } }

    suspend fun load(context: android.content.Context, source: String, format: String, signedIn: Boolean) {
        val key = "$source:$format"; if (statuses[key]?.busy == true) return
        statuses[key] = Status(true, "Loading deck lists…")
        try {
            when (source) {
                "meta" -> {
                    val decks = MetaDecks.lists(context, format)
                    // The copies and the status line (it reads the meta file again) are made off the main thread.
                    val (rows, line) = withContext(Dispatchers.Default) { decks.mapNotNull { d -> val k = d.get("key")?.asString ?: d.get("id")?.asString ?: d.get("name")?.asString ?: return@mapNotNull null
                        Entry("meta:$k", "meta", listOf(d.get("place"), d.get("event"), d.get("date")).mapNotNull { it?.takeIf { e -> e.isJsonPrimitive }?.asString }.filter { it.isNotBlank() }
                            .plus(if (format == "Commander") listOf("Competitive Commander") else emptyList()).joinToString(" · "),
                            d.deepCopy().apply { addProperty("id", "play-meta:$k"); addProperty("format", format) }) } to MetaDecks.sourceLine(context, format) }
                    lists[key] = rows
                    statuses[key] = Status(message = line)
                }
                "precons" -> {
                dev.cardstashy.nativeplay.play.LobbyPrecons.loadMore(format)
                    lists[key] = dev.cardstashy.nativeplay.play.LobbyPrecons.entries(format).map { (detail, d) -> Entry("precon:" + (d.get("file")?.asString ?: ""), "precons", detail, d) }
                    statuses[key] = Status(message = dev.cardstashy.nativeplay.play.LobbyPrecons.msg.ifBlank { "Precon catalog loaded." })
                }
                else -> {
                    if (!signedIn) throw IllegalStateException("Sign in to load decks shared with you.")
                    val got = dev.cardstashy.nativeplay.play.CommunityDecks.load()
                    community = got.decks
                    lists[key] = communityEntries(format); statuses[key] = Status(message = got.message)
                }
            }
            CardFacts.wantNames(entries(source, format).take(24).mapNotNull { e -> e.deck.get("commander")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotBlank() } ?: rowNames(e.deck).firstOrNull { it !in BASIC } })
        } catch (e: Exception) { statuses[key] = Status(error = "Deck source could not load. Try again.") }
    }
}

@Composable
private fun SourceIntroAndTools(m: LobbyModel, source: String, sources: LobbySources) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val st = sources.statuses["$source:${m.format}"] ?: LobbySources.Status()
    val session by Account.session.collectAsState()
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(when (source) {
            "precons" -> "Published preconstructed lists, with the original cards kept intact."
            "community" -> "Online lists you saved and decks shared with you by accepted friends."
            else -> if (m.format == "Commander") "Published competitive Commander lists. These are cEDH results." else "Published tournament lists for ${m.format}."
        }, style = sans(13f, color = Muted, line = 19.5f))
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.height(40.dp).pill(Site.Surface2, Line).clickable(enabled = !st.busy) { scope.launch { sources.load(context, source, m.format, session != null) } }.padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                Text(if (st.busy) "Loading…" else when (source) { "precons" -> "Load more precons"; "community" -> "Load shared decks"; else -> "Refresh Meta decks" }, style = sans(14f, FontWeight.Bold, Site.Text)) }
            Text(st.message, style = sans(12.5f, color = Muted), maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
        }
        if (st.error.isNotEmpty()) Text(st.error, style = sans(13f, color = Color(0xFFFFB86B)))
    }
}

/** .play-source-card: art, detail line, name, "N cards · format", support chip, Selected / Inspect & select. */
@Composable
private fun SourceCard(e: LobbySources.Entry, on: Boolean, signedIn: Boolean, onPick: () -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    val cover = coverOf(e.deck)
    val count = e.deck.getAsJsonArray("cards")?.sumOf { (it as? JsonObject)?.get("qty")?.takeIf { q -> q.isJsonPrimitive }?.asDouble?.toInt() ?: 0 } ?: 0
    Row(Modifier.fillMaxWidth().clip(shape).background(Site.Surface2).border(1.dp, if (on) Gold else Line, shape).clickable(enabled = signedIn, onClick = onPick).padding(10.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(92.dp, 68.dp).clip(RoundedCornerShape(10.dp)).background(Site.Surface), contentAlignment = Alignment.Center) {
            if (cover != null) Pic(cover, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) else Text("✦", style = sans(20f, color = Gold)) }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            if (e.detail.isNotBlank()) Text(e.detail, style = sans(11.5f, color = Muted), maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(e.deck.get("name")?.asString ?: "Deck", style = sans(14.5f, FontWeight.Bold), maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text("$count cards · ${e.deck.get("format")?.asString ?: ""}", style = sans(12.5f, color = SoftInk))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(if (forgeCpuDeckComplete(e.deck) || e.deck.getAsJsonArray("cards")?.size() ?: 0 > 0) "Checked when you play" else "List needs review", style = sans(11.5f, FontWeight.SemiBold, Color(0xFFBFD7FF)))
                Text(if (on) "Selected" else "Inspect & select", style = sans(12f, FontWeight.Bold, Gold))
            }
        }
    }
}

@Composable
private fun RandomPanel(m: LobbyModel, build: RandomBuild.State, signedIn: Boolean, onBuild: (Int?, String, String?) -> Unit, onSignIn: () -> Unit) {
    val seatLabel = if (m.browseSeat == "player") "you" else "the CPU"
    // No Deck style row: combo requests go to the AI (play-menu.js 0af3630), so random decks are always the classic style.
    var bracket by remember { mutableStateOf<Int?>(null) }; val style = "classic"; var power by remember { mutableStateOf("casual") }
    // Deck Forge's power (play-opponent-build.js): a Commander bracket of 3 or more always builds strong.
    val strongBracket = m.format == "Commander" && (bracket ?: 0) >= 3
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Site.Surface2.copy(alpha = .6f)).border(1.dp, Line, RoundedCornerShape(16.dp)).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        if (m.format !in RANDOM_FORMATS) {
            Text("${m.format} random decks are not available yet", style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp, color = Site.Text))
            Text("Choose a saved ${m.format} deck, paste a list, or browse ${m.format} Meta and Community lists. Your selected format and exact decks stay unchanged.", style = sans(14f, color = Muted))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.height(44.dp).pill(Site.Surface2, Line).clickable { m.source = "yours" }.padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { Text("Your ${m.format} decks", style = sans(14f, FontWeight.Bold)) }
                Box(Modifier.height(44.dp).pill(Site.Surface2, Line).clickable { m.source = "meta" }.padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { Text("Browse ${m.format} Meta", style = sans(14f, FontWeight.Bold)) }
            }
            return@Column
        }
        Text("✦", style = sans(28f, color = Gold))
        Text("A new game plan", style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, color = Site.Text))
        Text("Build a ${m.format} deck for $seatLabel. Inspect the complete list before playing. It stays temporary until you choose Save deck.", style = sans(14f, color = Muted), textAlign = TextAlign.Center)
        Text("Build preferences", style = sans(13f, FontWeight.Bold, Site.Text))
        if (m.format == "Commander") Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Aim for bracket", style = sans(12.5f, color = Muted))
            (listOf<Int?>(null) + (1..5)).forEach { b -> val on = bracket == b
                Box(Modifier.height(36.dp).pill(if (on) Color(0x33E8B95B) else Site.Surface, if (on) Gold else Line).clickable { bracket = b }.padding(horizontal = 10.dp), contentAlignment = Alignment.Center) {
                    Text(b?.toString() ?: "Any", style = sans(12.5f, FontWeight.Bold, if (on) Gold else Site.Text)) } }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Power", style = sans(12.5f, color = Muted))
            listOf("casual" to "Casual", "strong" to "Strong").forEach { (k, l) -> val on = if (strongBracket) k == "strong" else power == k
                Box(Modifier.height(36.dp).pill(if (on) Color(0x33E8B95B) else Site.Surface, if (on) Gold else Line).clickable(enabled = !strongBracket) { power = k }.padding(horizontal = 10.dp), contentAlignment = Alignment.Center) {
                    Text(l, style = sans(12.5f, FontWeight.Bold, if (on) Gold else if (strongBracket) Muted else Site.Text)) } }
        }
        Box(Modifier.height(46.dp).clip(RoundedCornerShape(10.dp)).background(if (signedIn && !build.busy) GoldPlate else SolidColor(Site.Surface)).clickable(enabled = signedIn && !build.busy) { onBuild(bracket, style, if (strongBracket) "strong" else power) }.padding(horizontal = 20.dp),
            contentAlignment = Alignment.Center) { Text(if (build.busy) "Building deck…" else "Build random deck", style = sans(14f, FontWeight.Bold, if (signedIn && !build.busy) Color(0xFF2A1906) else Muted)) }
        if (build.busy) {
            BrandMark(44.dp)
            Text("Building your deck", style = sans(14f, FontWeight.Bold))
            Text(build.status.ifBlank { "Preparing your cards…" }, style = sans(13f, color = Muted), textAlign = TextAlign.Center)
            Box(Modifier.height(40.dp).pill(Site.Surface2, Line).clickable { RandomBuild.cancel() }.padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { Text("Cancel build", style = sans(14f, FontWeight.Bold)) }
        }
        Text(build.error ?: build.status.ifBlank { "Construction checks and play support are checked separately." }, style = sans(12.5f, color = Muted), textAlign = TextAlign.Center)
        if (!signedIn) Box(Modifier.height(44.dp).pill(Site.Surface2, Line).clickable(onClick = onSignIn).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { Text("Sign in to build", style = sans(14f, FontWeight.Bold)) }
    }
}

// ---------------------------------------------------------------- paste a deck list (play-menu.js #playImportDisclosure)

/** play-setup.js importPaste: parse, check, then match names (resolveNames: the names with no card data stay unmatched). */
internal suspend fun importPasteInto(m: LobbyModel, online: Boolean) {
    if (m.draftText.isBlank()) { m.error = "Paste a deck list to review."; return }
    val ticket = ++m.importTicket; val name = m.draftName; val text = m.draftText; val format = m.format
    m.candidate = null; m.importBusy = true; m.error = null; m.warnings = emptyList(); m.unresolved = emptyList(); m.importStatus = "parsing"
    fun current() = m.importTicket == ticket
    try {
        val parsed = PlayDeckImport.parse(text)
        fun note(p: PlayDeckImport.Problem) = "Line ${p.line}: ${p.reason}"
        val importErrors = parsed.errors.map(::note)
        val fatal = parsed.errors.filter { it.fatal }
        if (fatal.isNotEmpty()) throw IllegalStateException(PASTE_ERRORS + fatal.joinToString(" ") { note(it) })
        m.warnings = parsed.warnings.map(::note) + importErrors
        m.unresolved = parsed.unresolved.map { it.name }
        fun rows(l: List<PlayDeckImport.Card>) = JsonArray().apply { l.forEach { c -> add(JsonObject().apply { addProperty("name", c.name); addProperty("qty", c.qty) }) } }
        val deck = JsonObject().apply {
            addProperty("id", "play-import-$ticket"); addProperty("name", name.ifBlank { "Imported deck" }); addProperty("format", format)
            addProperty("commander", parsed.commander); if (parsed.commanders.isNotEmpty()) add("commanders", rows(parsed.commanders))
            add("cards", rows(parsed.cards)); add("side", rows(parsed.side)) }
        if (parsed.cards.size > 2500 || parsed.side.size > 2500) throw IllegalStateException("Main deck exceeds the 2500-row review limit.")
        m.importStatus = "resolving"
        val names = (parsed.cards + parsed.side).map { it.name }.distinct()
        if (online) runCatching { CardFacts.wantNames(names) }
        if (!current()) return
        val failed = names.filter { factByName(it) == null }
        val attempted = names.map { PlayDeckImport.key(it) }.toSet()
        m.unresolved = (m.unresolved.filter { PlayDeckImport.key(it) !in attempted } + failed).distinct()
        m.candidate = deck; m.importBusy = false; m.importStatus = "review"; m.error = null
    } catch (e: Exception) {
        if (!current()) return
        m.importBusy = false; m.candidate = null; m.importStatus = "error"
        m.error = e.message?.takeIf { it.startsWith(PASTE_ERRORS) } ?: "The pasted deck could not be reviewed. Check its rows, quantities and format."
    }
}

private const val PASTE_ERRORS = "The pasted list contains errors: "
private val PasteEdge = Color(0xFF806D48)                  // gold 45 % into the line colour
private val WarnFill = Color(0x1AF2C66D); private val WarnText = Color(0xFFF6DBA2)
/** The disclosure is open while there is a draft, a review, work or an error, or when the pill opened it. */
private fun pasteShown(m: LobbyModel) = m.pasteOpen || m.draftText.isNotEmpty() || m.importReady || m.importBusy || m.error != null

@Composable
private fun PasteImport(m: LobbyModel, onPreview: () -> Unit, onUse: () -> Unit, onCard: (String) -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    Column(Modifier.fillMaxWidth().padding(bottom = 14.dp).clip(shape).background(Site.Surface2.copy(alpha = .58f)).border(1.dp, Color(0xFF635843), shape)
        .padding(start = 14.dp, end = 14.dp, top = 4.dp, bottom = 14.dp)) {
        Text("Import a deck list", style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.Bold, fontSize = 15.sp, letterSpacing = (-.3).sp, color = Site.Text, lineHeight = 17.25.sp), modifier = Modifier.padding(bottom = 8.dp))
        Text("Paste a list, review the cards, then choose Use this list. The original rows and printing details are kept for review.", style = sans(13f, color = Muted, line = 18.85f))
        Field("Deck name", m.draftName, "Imported deck", 160, singleLine = true, size = 12.5f) { m.updateDraft(name = it) }
        Field("Deck list", m.draftText, (if (m.format == "Commander") "Commander\n1 Your commander\n\n" else "") + "Deck\n1 Card name", 100000, singleLine = false, size = 13.5f) { m.updateDraft(text = it) }
        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(Modifier.height(44.dp).clip(RoundedCornerShape(Rule.Radius.Card)).background(Gold.copy(alpha = if (m.importBusy) .55f else 1f)).clickable(enabled = !m.importBusy, onClick = onPreview).padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
                Text(if (m.importBusy) "Matching cards…" else "Preview & match", style = sans(15f, FontWeight.Bold, Site.GoldInk)) }
            if (m.importReady) Box(Modifier.height(44.dp).clip(RoundedCornerShape(Rule.Radius.Card)).background(Site.Surface2).border(1.dp, Line, RoundedCornerShape(Rule.Radius.Card)).clickable(onClick = onUse).padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
                Text("Use this list", style = sans(15f, FontWeight.Bold)) }
        }
        val status = when { m.importBusy -> "Matching card names…"; m.importStatus == "selected" -> "List selected. Review it in Your deck."; else -> null }
        m.error?.let { Text(it, style = sans(14f, color = WarnText, line = 19.575f), modifier = Modifier.padding(top = 6.dp).fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).background(WarnFill).padding(horizontal = 12.dp, vertical = 10.dp)) }
        status?.let { Text(it, style = sans(15f, color = Muted, line = 21.75f), modifier = Modifier.padding(top = 6.dp)) }
        Notices(m.warnings, "Import notes"); Notices(m.unresolved, "Unmatched cards")
        val c = m.candidate
        if (m.importReady && c != null) {
            fun count(k: String) = c.getAsJsonArray(k)?.sumOf { (it as JsonObject).get("qty").asInt } ?: 0
            Text("Review imported list", style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.Bold, fontSize = 15.sp, letterSpacing = (-.3).sp, color = Site.Text, lineHeight = 17.25.sp), modifier = Modifier.padding(top = 10.dp, bottom = 8.dp))
            Text("${count("cards")} cards" + if (count("side") > 0) " · ${count("side")} sideboard" else "", style = sans(13f, color = Muted, line = 18.85f))
            val rows = c.getAsJsonArray("cards").map { r -> (r as JsonObject).let { it["name"].asString to it["qty"].asInt } }
            androidx.compose.foundation.layout.BoxWithConstraints(Modifier.padding(top = 10.dp)) { DeckViewerBody(rows, c.get("commander")?.asString ?: "", { n -> factByName(n)?.card }, maxWidth, onCard) }
        }
    }
}

@Composable
private fun Field(label: String, value: String, placeholder: String, max: Int, singleLine: Boolean, size: Float, onChange: (String) -> Unit) {
    Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(0.dp)) {
        Text(label, style = sans(12.5f, FontWeight.SemiBold, Muted, line = 18.125f))
        val shape = RoundedCornerShape(Rule.Radius.Card)
        Box(Modifier.fillMaxWidth().then(if (singleLine) Modifier.height(44.dp) else Modifier.height(137.dp)).clip(shape).background(Site.Surface).border(1.dp, Line, shape).padding(horizontal = 12.dp, vertical = 9.dp),
            contentAlignment = if (singleLine) Alignment.CenterStart else Alignment.TopStart) {
            val style = sans(size, FontWeight.SemiBold, Site.Text, line = size * 1.45f)
            if (value.isEmpty()) Text(placeholder, style = style.copy(color = Muted.copy(alpha = .7f)))
            BasicTextField(value, { if (it.length <= max) onChange(it) }, singleLine = singleLine, textStyle = style, cursorBrush = SolidColor(Gold),
                modifier = Modifier.fillMaxWidth().then(if (singleLine) Modifier else Modifier.fillMaxHeight().verticalScroll(rememberScrollState())))
        }
    }
}

/** play-menu.js notices: a collapsed warn note "Title (n)" listing each entry. */
@Composable
private fun Notices(items: List<String>, title: String) {
    if (items.isEmpty()) return
    var open by remember { mutableStateOf(false) }
    Column(Modifier.padding(top = 10.dp).fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).background(WarnFill).clickable { open = !open }.padding(horizontal = 12.dp, vertical = 10.dp)) {
        Box(Modifier.heightIn(min = 44.dp), contentAlignment = Alignment.CenterStart) { Text("$title (${items.size})", style = sans(14f, color = WarnText, line = 19.575f)) }
        if (open) items.forEach { Text("•  $it", style = sans(14f, color = WarnText, line = 19.575f)) }
    }
}

// ---------------------------------------------------------------- inspector sheet

@Composable
private fun Inspector(m: LobbyModel, onRemove: () -> Unit, onSave: (JsonObject) -> Unit, onOpenSaved: (String) -> Unit, onCard: (String) -> Unit) {
    val deck = m.seat(m.inspected)
    val seatName = if (m.inspected == "player") "Your deck" else "CPU deck"
    PadScreen(PadActs(b = "Close", opaque = true))
    Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = .6f)).tap { m.inspectOpen = false }, contentAlignment = Alignment.BottomCenter) {
        Column(Modifier.fillMaxWidth().widthIn(max = 640.dp).fillMaxHeight().clip(RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp)).background(Site.Surface)
            .border(1.dp, Line, RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp)).tap { }.windowInsetsPadding(WindowInsets.safeDrawing)) {
            Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(seatName, style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp, color = Site.Text), modifier = Modifier.weight(1f))
                if (deck != null) Box(Modifier.height(44.dp).pill(Site.Surface2, Line).clickable(onClick = onRemove).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                    Text("Remove from seat", style = sans(14f, FontWeight.Bold)) }
                Box(Modifier.size(44.dp).clip(CircleShape).background(Site.Surface2).border(1.dp, Line, CircleShape).clickable { m.inspectOpen = false }, contentAlignment = Alignment.Center) {
                    androidx.compose.foundation.Image(SiteIcons.Close, "Close deck details", Modifier.size(20.dp), colorFilter = ColorFilter.tint(Site.Text)) }
            }
            if (deck == null) {
                Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("◇", style = sans(22f, color = Gold)); Text("Choose your next game plan.", style = sans(14f)); Text("Choose a deck, then Inspect it from its seat.", style = sans(12.5f, color = Muted)) }
                return@Column
            }
            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp).padding(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Box(Modifier.fillMaxWidth().height(190.dp).clip(RoundedCornerShape(14.dp)).background(Site.Surface2)) {
                    coverOf(deck.raw)?.let { Pic(it, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
                    Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to Color.Transparent, .45f to Color.Transparent, 1f to Color(0xE607080B))))
                    Column(Modifier.align(Alignment.BottomStart).padding(16.dp)) {
                        Text(deck.name, style = cinzel(19f, Color.White))
                        Text("${deck.format} · ${deck.count} cards" + if (deck.side > 0) " · ${deck.side} sideboard" else "", style = sans(14f, color = Color(0xFFE6E8EC)))
                    }
                }
                val ok = forgeCpuDeckComplete(deck.raw) || (deck.raw.getAsJsonArray("cards")?.size() ?: 0) > 0
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Site.Surface2.copy(alpha = .5f)).border(1.dp, Line, RoundedCornerShape(14.dp)).padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(if (ok) "Checked when you play" else "List needs review", style = sans(14f, FontWeight.Bold))
                    Text(if (ok) "Your exact cards will be checked for format legality and game support before the match begins." else "Choose a complete deck with valid card names, quantities and format.", style = sans(13f, color = Muted))
                }
                if (deck.source != "saved") {
                    PlayDeckSaver.version.collectAsState().value; Workspace.decks.collectAsState().value
                    val savedCopy = PlayDeckSaver.savedId(deck.raw); val pending = PlayDeckSaver.isSaving(deck.raw)
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (savedCopy != null) {
                            Text("Saved to Your decks", style = sans(12.5f, color = Muted))
                            Box(Modifier.height(44.dp).clip(RoundedCornerShape(Rule.Radius.Card)).background(Site.Surface2).border(1.dp, Line, RoundedCornerShape(Rule.Radius.Card)).clickable { onOpenSaved(savedCopy) }.padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                                Text("Open saved deck", style = sans(14f, FontWeight.Bold)) }
                        } else {
                            Box(Modifier.height(44.dp).alpha(if (pending) .55f else 1f).clip(RoundedCornerShape(Rule.Radius.Card)).background(Site.Surface2).border(1.dp, Line, RoundedCornerShape(Rule.Radius.Card)).clickable(enabled = !pending) { onSave(deck.raw) }.padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
                                Text(if (pending) "Saving deck…" else "Save deck", style = sans(15f, FontWeight.Bold)) }
                            Text("Temporary for this match", style = sans(12.5f, color = Muted))
                        }
                    }
                }
                val rows = deck.raw.getAsJsonArray("cards")?.mapNotNull { r -> (r as? JsonObject)?.let { (it.get("name")?.asString ?: "") to (it.get("qty")?.asDouble?.toInt() ?: 0) } } ?: emptyList()
                androidx.compose.foundation.layout.BoxWithConstraints { DeckViewerBody(rows, deck.commander, { n -> factByName(n)?.card }, maxWidth, onCard) }
            }
        }
    }
}

/** A picture by URL through the app's art loader (homeArt: the Coil cache on the phone, files in the screenshot tests). */
@Composable
private fun Pic(url: String?, modifier: Modifier, contentScale: ContentScale = ContentScale.Crop, alpha: Float = 1f, colorFilter: ColorFilter? = null,
                alignment: Alignment = Alignment.Center) {
    val p = heroPainter(url?.let(homeArt)) ?: return
    androidx.compose.foundation.Image(p, null, modifier, alignment = alignment, contentScale = contentScale, alpha = alpha, colorFilter = colorFilter)
}

// ---------------------------------------------------------------- friends

class FriendActions(val copy: (String) -> Unit, val share: (String) -> Unit, val cancel: () -> Unit, val useInvite: () -> Unit,
                    val accept: (FriendRooms.Challenge) -> Unit, val decline: (FriendRooms.Challenge) -> Unit)

private val FriendBlue = Color(0xFF8EC5FF)

/** The friend's seat: an open slot, the room waiting with its link, or the room you were invited to. */
@Composable
private fun FriendSeat(m: LobbyModel, f: FriendActions) {
    val shape = RoundedCornerShape(bottomStart = 18.dp, bottomEnd = 18.dp)
    val room = m.room
    val target = m.target.takeIf { room !is LobbyModel.Room.Guest }
    val (who, title, detail) = if (target != null) when (room) {
        // play-menu.js friendSeat: a challenge names one friend; their picture and name stand in the seat, and no link is needed.
        is LobbyModel.Room.Waiting -> Triple("FRIEND", "Waiting for ${m.targetName}", "Your challenge is on its way. It waits five minutes.")
        else -> Triple("FRIEND", "Challenge ${m.targetName}", "")
    } else when (room) {
        is LobbyModel.Room.Waiting -> Triple("FRIEND", "Waiting for your friend", "Send them the link. The room opens the match when they join.")
        is LobbyModel.Room.Guest -> Triple("FRIEND’S ROOM", "${room.format} match", room.from?.let { "Challenge from $it" } ?: "Pick your deck, then join.")
        LobbyModel.Room.Busy -> Triple("FRIEND", "Opening the room…", "")
        else -> Triple("FRIEND", "Invite a friend", "Create a room and send the link, or paste one you were sent.")
    }
    Box(Modifier.fillMaxWidth().heightIn(min = 175.dp).shadow(22.dp, shape, ambientColor = Color.Black.copy(alpha = .467f), spotColor = Color.Black.copy(alpha = .467f)).clip(shape)
        .background(Brush.radialGradient(listOf(Color(0xFF1B2130), Color(0xFF0E1016)), center = Offset(.3f, .5f))).border(1.dp, Palette.Gold.copy(alpha = .25f), shape)) {
        if (room is LobbyModel.Room.Guest) Backs(Modifier.align(Alignment.CenterStart).padding(start = 10.dp)) else Slot(Modifier.align(Alignment.CenterStart).padding(horizontal = 40.dp))
        Column(Modifier.align(Alignment.CenterEnd).padding(top = 18.dp, bottom = 18.dp, start = 112.dp, end = 18.dp).fillMaxWidth(), horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (target != null) ProfileAvatar(Community.profile(target), 34.dp)
                Text(who, style = sans(11f, FontWeight.Bold, FriendBlue, 1.76f, 16f), textAlign = TextAlign.End)
            }
            Text(title, style = cinzel(21f, line = 23.5f), textAlign = TextAlign.End)
            if (detail.isNotEmpty()) Text(detail, style = sans(13f, color = Color(0xFFD3D9DF)), textAlign = TextAlign.End)
            // Y8: the link itself, readable and selectable, not only behind Copy and Share.
            if (room is LobbyModel.Room.Waiting && target == null) androidx.compose.foundation.text.selection.SelectionContainer {
                Text(FriendRooms.link(room.invite), style = sans(12f, FontWeight.SemiBold, FriendBlue), textAlign = TextAlign.End, maxLines = 2) }
            if (room is LobbyModel.Room.Waiting && target != null) Box(Modifier.padding(top = 4.dp).height(44.dp).pill(Color(0xB30C0E13), Palette.Gold.copy(alpha = .4f)).clickable { f.cancel() }.padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
                Text("Cancel challenge", style = sans(14f, FontWeight.Bold, Color(0xFFF1E9D8))) }
            else if (room is LobbyModel.Room.Waiting) FlowRow(Modifier.padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf<Pair<String, () -> Unit>>("Copy link" to { f.copy(room.invite) }, "Share" to { f.share(room.invite) }, "Cancel" to { f.cancel() }).forEach { (l, a) ->
                    Box(Modifier.height(44.dp).pill(Color(0xB30C0E13), Palette.Gold.copy(alpha = .4f)).clickable(onClick = a).padding(horizontal = 14.dp), contentAlignment = Alignment.Center) { Text(l, style = sans(14f, FontWeight.Bold, Color(0xFFF1E9D8))) }
                }
            }
            if (room is LobbyModel.Room.Guest) Box(Modifier.height(44.dp).pill(Color(0xB30C0E13), Color(0x33FFFFFF)).clickable { f.cancel(); m.room = LobbyModel.Room.Idle }.padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { Text("Leave room", style = sans(14f, FontWeight.Bold, Color(0xFFF1E9D8))) }
        }
    }
}

/**
 * Y8, the Thor's bottom screen in Friends: the room as it stands. Waiting: the invite link in full with Copy link (X), Share (Y)
 * and Leave room (B too). A friend's room: its format and Leave room. No room yet: your deck and how a room starts.
 */
@Composable
private fun FriendBottom(m: LobbyModel, f: FriendActions) {
    val room = m.room
    when {
        room is LobbyModel.Room.Waiting && m.target == null -> ShowcaseCase("FRIEND ROOM · ${m.format.uppercase()}", "Waiting for your friend",
            buttons = listOf(CaseButton("X", "Copy link", gold = true) { f.copy(room.invite) }, CaseButton("Y", "Share") { f.share(room.invite) }, CaseButton("B", "Leave room") { f.cancel() })) {
            Text("Send them this link. The match opens when they join.", style = sans(14f, color = Site.Text))
            androidx.compose.foundation.text.selection.SelectionContainer {
                Text(FriendRooms.link(room.invite), style = sans(15f, FontWeight.Bold, FriendBlue)) }
            m.player?.let { Text("Your deck: ${it.name}", style = sans(13f, color = Muted)) }
        }
        room is LobbyModel.Room.Waiting -> ShowcaseCase("CHALLENGE · ${m.format.uppercase()}", "Waiting for ${m.targetName}",
            buttons = listOf(CaseButton("B", "Cancel challenge") { f.cancel() })) {
            Text("Your challenge is on its way. It waits five minutes.", style = sans(14f, color = Site.Text))
        }
        room is LobbyModel.Room.Guest -> ShowcaseCase("FRIEND’S ROOM", "${room.format} match",
            buttons = listOf(CaseButton(null, "Leave room") { f.cancel(); m.room = LobbyModel.Room.Idle })) {
            Text(room.from?.let { "Challenge from $it" } ?: "Pick your deck, then join.", style = sans(14f, color = Site.Text))
        }
        else -> ShowcaseCase("FRIENDS · ${m.format.uppercase()}", m.player?.name ?: "Pick your deck") {
            Text("Create a room and send the link, or paste one you were sent.", style = sans(14f, color = Site.Text))
            m.player?.let { Text("${it.count} cards" + if (it.commander.isNotBlank()) " · ${it.commander}" else "", style = sans(13f, color = Muted)) }
        }
    }
}

/** Above the Create room button: a link you were sent, and the challenges friends have for you. */
@Composable
private fun FriendInvite(m: LobbyModel, f: FriendActions) {
    if (m.room !is LobbyModel.Room.Idle) return
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        m.challenges.forEach { c ->
            Row(Modifier.fillMaxWidth().pill(TabsFill, Palette.Gold.copy(alpha = .4f)).padding(start = 14.dp, end = 6.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("${c.fromName ?: "A friend"} challenges you · ${c.format}", style = sans(14f, FontWeight.SemiBold, Site.Text), modifier = Modifier.weight(1f))
                Box(Modifier.height(40.dp).pill(Color(0x33E8B95B), Palette.Gold.copy(alpha = .6f)).clickable { f.accept(c) }.padding(horizontal = 14.dp), contentAlignment = Alignment.Center) { Text("Accept", style = sans(14f, FontWeight.Bold, Gold)) }
                Box(Modifier.height(40.dp).clickable { f.decline(c) }.padding(horizontal = 10.dp), contentAlignment = Alignment.Center) { Text("Not now", style = sans(14f, color = Muted)) }
            }
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(Modifier.weight(1f).height(44.dp).pill(TabsFill, Line).padding(horizontal = 14.dp), contentAlignment = Alignment.CenterStart) {
                androidx.compose.foundation.text.BasicTextField(m.inviteText, { m.inviteText = it.take(400) }, singleLine = true, textStyle = sans(14f, color = Site.Text), cursorBrush = SolidColor(Gold), modifier = Modifier.fillMaxWidth(),
                    decorationBox = { inner -> if (m.inviteText.isEmpty()) Text("Paste a friend’s invite link", style = sans(14f, color = Muted)); inner() })
            }
            Box(Modifier.height(44.dp).pill(Color(0x33E8B95B), Palette.Gold.copy(alpha = .6f)).clickable(onClick = f.useInvite).padding(horizontal = 16.dp), contentAlignment = Alignment.Center) { Text("Join", style = sans(14f, FontWeight.Bold, Gold)) }
        }
    }
}


/** Quick Play and Practice on a dual-screen handheld's bottom screen: your deck (its name, count, key cards) and the CPU's side. */
@Composable
private fun LobbyBottom(m: LobbyModel) {
    fun keyCards(d: SeatDeck?) = d?.raw?.getAsJsonArray("cards")?.mapNotNull { it as? JsonObject }?.mapNotNull { c -> c.get("name")?.takeIf { it.isJsonPrimitive }?.asString?.let { n -> n to (c.get("qty")?.takeIf { q -> q.isJsonPrimitive }?.asDouble?.toInt() ?: 1) } }
        ?.filter { (n, _) -> n !in setOf("Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes") }?.sortedByDescending { it.second }?.take(5).orEmpty()
    Row(Modifier.fillMaxSize().padding(14.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        Column(Modifier.weight(1.2f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("YOUR DECK · ${m.format.uppercase()}", style = sans(11f, FontWeight.ExtraBold, Gold))
            val p = m.player
            if (p == null) Text("Pick your deck on the top screen.", style = sans(14f, color = Muted))
            else {
                Text(p.name, style = sans(17f, FontWeight.ExtraBold, Color(0xFFF3E7C9)), maxLines = 2)
                Text("${p.count} cards" + if (p.commander.isNotBlank()) " · ${p.commander}" else "", style = sans(13f, color = Muted))
                keyCards(p).forEach { (n, q) -> Text("${q}×  $n", style = sans(14f, color = Site.Text), maxLines = 1) }
            }
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(if (m.quick) "CPU · MATCHED" else "CPU DECK · ${m.difficulty.uppercase()}", style = sans(11f, FontWeight.ExtraBold, Gold))
            val o = m.opponent
            if (o != null) { Text(o.name, style = sans(16f, FontWeight.ExtraBold, Color(0xFFF3E7C9)), maxLines = 2); Text("${o.count} cards", style = sans(13f, color = Muted)) }
            else Text(if (m.quick) "Any ${m.format} deck, drawn when you press Play." else "Pick the CPU deck on the top screen.", style = sans(14f, color = Muted))
            m.quickMatch?.line?.let { Text(it, style = sans(13f, color = Site.Text)) }
        }
    }
}

// ---------------------------------------------------------------- 0.4.59 T8b: Quick Play on two screens

/** One deck Quick Play can deal (your deck, or a Precons or Meta list), for the two-screen grid and the top screen's read of it. */
private class QuickDeck(val key: String, val name: String, val format: String, val count: Int, val colors: List<String>, val raw: JsonObject,
                        val selected: Boolean, val locked: Boolean, val cover: String?, val pick: () -> Unit, val play: () -> Unit)

private fun namedArt(name: String, version: String) = "https://api.scryfall.com/cards/named?format=image&version=$version&exact=" + java.net.URLEncoder.encode(name, "UTF-8").replace("+", "%20")
/** A card's colours (the front face's for double-faced cards), for the list row's wash: the deck editor's own rule. */
private fun cardColors(card: JsonObject?): List<String> = (card?.get("colors") as? JsonArray ?: ((card?.get("card_faces") as? JsonArray)?.firstOrNull() as? JsonObject)?.get("colors") as? JsonArray)
    ?.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString } ?: emptyList()

/** The deck's main cards as the deck editor lists them (its commander first when the list leaves it out), sideboard left off. */
private fun quickLines(raw: JsonObject): List<dev.cardstashy.nativeplay.play.DeckEdit.Line> {
    val rows = raw.getAsJsonArray("cards")?.mapNotNull { e -> val o = e as? JsonObject ?: return@mapNotNull null
        val side = listOf("board", "zone").any { o.get(it)?.takeIf { v -> v.isJsonPrimitive }?.asString == "side" }
        val n = o.get("name")?.takeIf { it.isJsonPrimitive }?.asString.orEmpty(); val q = o.get("qty")?.takeIf { it.isJsonPrimitive }?.asDouble?.toInt() ?: 1
        if (side || n.isBlank() || q <= 0) null else dev.cardstashy.nativeplay.play.DeckEdit.Line(n, q) } ?: emptyList()
    val commander = raw.get("commander")?.takeIf { it.isJsonPrimitive }?.asString.orEmpty()
    return if (commander.isNotBlank() && rows.none { it.name == commander }) listOf(dev.cardstashy.nativeplay.play.DeckEdit.Line(commander, 1)) + rows else rows
}

/** A name in Cinzel on up to [lines] lines, never cut: the largest size from [max] down to [min] that holds it whole. */
@Composable
private fun FitCinzel(name: String, max: Float, min: Float, lines: Int, modifier: Modifier, color: Color = Color.White, tag: String? = null) {
    BoxWithConstraints(modifier.fillMaxWidth().height(with(androidx.compose.ui.platform.LocalDensity.current) { (max * 1.15f * lines).sp.toDp() }), contentAlignment = Alignment.CenterStart) {
        val measurer = androidx.compose.ui.text.rememberTextMeasurer()
        val wPx = constraints.maxWidth
        val size = remember(name, wPx, max, min, lines) {
            generateSequence(max) { it - .5f }.takeWhile { it >= min }.firstOrNull { sz ->
                !measurer.measure(name, cinzel(sz, color, .01f * sz, sz * 1.15f), maxLines = lines, constraints = androidx.compose.ui.unit.Constraints(maxWidth = wPx)).hasVisualOverflow } ?: min }
        Text(name, style = cinzel(size, color, .01f * size, size * 1.15f), maxLines = lines, softWrap = true, modifier = tag?.let { Modifier.testTag(it) } ?: Modifier)
    }
}

/**
 * The bottom screen in Quick Play (0.4.59 T8b): the source tabs and format chips, then a 5 by 5 grid of the page's decks, no
 * scrolling. The ring is the pad's (an index the lobby walks, the bottom screen cannot take focus); a tap rings and picks a deck.
 */
@Composable
private fun QuickPickBottom(m: LobbyModel, source: String, decks: List<QuickDeck>, ring: Int, onChips: Boolean, counts: Map<String, Int>, onRing: (Int) -> Unit) {
    val page = QuickPick.pageOf(ring); val pages = QuickPick.pages(decks.size)
    Column(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF15171D), Color(0xFF0B0C10)))).padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)) {
        TabsRow(QUICK_SOURCES.size, Modifier.fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).background(TabsFill).border(1.dp, Line, RoundedCornerShape(Rule.Radius.Button)).padding(3.dp)) { tab ->
            QUICK_SOURCES.forEach { (k, label) -> val on = source == k
                Box(tab.height(32.dp).clip(RoundedCornerShape(Rule.Radius.Card)).then(if (on) Modifier.background(Picked).border(1.dp, Color(0x66D8B76C), RoundedCornerShape(Rule.Radius.Card)) else Modifier)
                    .clickable { m.source = k; m.query = "" }.testTag("bsrc:$k").padding(horizontal = 8.dp), contentAlignment = Alignment.Center) {
                    Text(label + (counts[k]?.let { " $it" } ?: ""), style = sans(12.5f, color = if (on) Site.Text else Muted), maxLines = 1, softWrap = false) }
            }
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            val chips = QuickPick.chips(LIVE_FORMATS)
            val row = androidx.compose.foundation.lazy.rememberLazyListState()
            val at = chips.indexOf(m.pickFormat).coerceAtLeast(0)
            LaunchedEffect(at) { row.animateScrollToItem(maxOf(0, at - 1)) }
            androidx.compose.foundation.lazy.LazyRow(Modifier.weight(1f), state = row, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(chips.size) { i -> val f = chips[i]; val on = m.pickFormat == f; val ringed = onChips && on
                    Box(Modifier.height(30.dp).then(if (ringed) Modifier.border(2.dp, Gold, RoundedCornerShape(999.dp)).padding(2.dp) else Modifier)
                        .pill(if (on) Gold.copy(alpha = .16f) else Site.Surface2, if (on) Gold else Line)
                        .clickable { m.pickFormat = f }.testTag("bfmt:${QuickPick.chipLabel(f)}").padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                        Text(QuickPick.chipLabel(f), style = sans(12.5f, FontWeight.Bold, if (on) Site.Text else Muted), maxLines = 1, softWrap = false) }
                }
            }
            if (pages > 1) Text("Page ${page + 1} of $pages", style = sans(11.5f, FontWeight.SemiBold, Muted), maxLines = 1, softWrap = false, modifier = Modifier.testTag("bpage"))
        }
        if (decks.isEmpty()) Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
            Text(QuickPick.empty(m.pickFormat), style = sans(14f, FontWeight.SemiBold, Muted)) }
        else Column(Modifier.fillMaxWidth().weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
            val range = QuickPick.pageRange(page, decks.size)
            for (r in 0 until 5) Row(Modifier.fillMaxWidth().weight(1f), horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                for (c in 0 until QuickPick.DUAL_COLS) { val i = range.first + r * QuickPick.DUAL_COLS + c
                    Box(Modifier.weight(1f).fillMaxHeight()) { if (i in range) DualTile(decks[i], !onChips && i == ring) { onRing(i); decks[i].pick() } } }
            }
        }
    }
}

/** A deck on the bottom screen's grid: its art, the name whole in Cinzel, its colours; gold ring when the pad is on it. */
@Composable
private fun DualTile(d: QuickDeck, ringed: Boolean, onClick: () -> Unit) {
    val shape = RoundedCornerShape(10.dp)
    Column(Modifier.fillMaxSize().then(if (ringed) Modifier.border(2.dp, Gold, RoundedCornerShape(Rule.Radius.Button)).padding(2.dp) else Modifier)
        .alpha(if (d.locked) .6f else 1f).clip(shape).background(Site.Surface2).border(1.dp, if (d.selected) Gold else Line, shape).testTag("bdeck:" + d.key).clickable(onClick = onClick)) {
        Box(Modifier.fillMaxWidth().weight(1f)) {
            if (d.cover != null) Pic(d.cover, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, colorFilter = if (d.locked) Greyed else null)
            Row(Modifier.align(Alignment.TopEnd).padding(3.dp), horizontalArrangement = Arrangement.spacedBy(1.dp)) { d.colors.forEach { Symbol(it, 11.dp) } }
            if (d.selected) Text("✓", style = sans(10f, FontWeight.ExtraBold, Color(0xFF1B1406)), modifier = Modifier.align(Alignment.BottomStart).padding(3.dp)
                .clip(RoundedCornerShape(999.dp)).background(Gold).padding(horizontal = 5.dp))
        }
        FitCinzel(d.name, 10.5f, 6.5f, 3, Modifier.padding(horizontal = 5.dp, vertical = 2.dp), tag = "bdeckname:" + d.key)
    }
}

/**
 * The top screen in Quick Play on two screens (0.4.59 T8b): the deck under the ring. Left, its art, Cinzel name, format, count,
 * colours and Power; right, its card types and mana curve from the real decklist, then its cards as the deck editor's own list rows
 * in two columns (the right stick scrolls a long list; a tap opens the card). [bar] is the Play bar.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun QuickPickTop(d: QuickDeck?, modifier: Modifier, onCard: (String) -> Unit, bar: @Composable () -> Unit) {
    val facts by CardFacts.cards.collectAsState()
    val byName = remember(facts) { facts.values.flatMap { f -> val n = f.card.get("name")?.asString ?: ""; listOf(n to f, n.substringBefore(" // ") to f) }.toMap() }
    val lines = remember(d?.key, d?.raw) { d?.raw?.let(::quickLines).orEmpty() }
    val stats = remember(lines, byName) { QuickPick.stats(lines) { byName[it] } }
    val rows = remember(lines, byName) { dev.cardstashy.nativeplay.play.DeckEdit.groups(lines) { byName[it] }.flatMap { it.second }.map { l -> val fx = byName[l.name]; val card = fx?.card
        BenchRow(l.name, l.qty, 0, "", fx?.a?.ifBlank { null } ?: namedArt(l.name, "art_crop"), fx?.i?.ifBlank { null } ?: namedArt(l.name, "normal"), fx?.mc ?: "", cardColors(card),
            card?.get("set")?.asString ?: "", card?.get("collector_number")?.asString ?: "", card?.get("rarity")?.asString ?: "") } }
    Column(modifier.padding(horizontal = 16.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (d == null) Box(Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) { Text("Pick a deck on the bottom screen.", style = sans(15f, color = Muted)) }
        else Row(Modifier.fillMaxWidth().weight(1f), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(Modifier.weight(.32f).fillMaxHeight().testTag("qtop.deck"), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(Modifier.fillMaxWidth().aspectRatio(1.35f).clip(RoundedCornerShape(14.dp)).background(Site.Surface2).border(1.dp, Line, RoundedCornerShape(14.dp))) {
                    if (d.cover != null) Pic(d.cover, Modifier.fillMaxSize(), contentScale = ContentScale.Crop, colorFilter = if (d.locked) Greyed else null)
                    if (d.locked) Text("Missing cards", style = sans(11f, FontWeight.SemiBold, Color(0xFFF3E6C4)), modifier = Modifier.align(Alignment.BottomStart).padding(6.dp)
                        .clip(RoundedCornerShape(999.dp)).background(Color.Black.copy(alpha = .66f)).padding(horizontal = 8.dp, vertical = 2.dp))
                }
                FitCinzel(d.name, 19f, 10f, 2, Modifier, Color(0xFFF6EEDB), tag = "qtop.name")
                Text("${d.format.ifBlank { "Casual" }} · ${d.count} cards", style = sans(13f, FontWeight.SemiBold, Muted), maxLines = 1, overflow = TextOverflow.Ellipsis)
                Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) { d.colors.forEach { Symbol(it, 18.dp) } }
                val v by QuickPower.version.collectAsState()
                val read = remember(d.raw, d.format, v) { if (d.format.isBlank()) null else QuickPower.peek(d.format, d.raw) }
                PowerChip(read?.power?.let { "${kotlin.math.round(it).toInt()}" }, "power",
                    if (d.format == "Commander" && read?.bracket != null) dev.cardstashy.nativeplay.match.PowerTier.bracketLabel(read.bracket) else dev.cardstashy.nativeplay.match.PowerTier.powerTier(read?.power))
            }
            Column(Modifier.weight(.68f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TopTile("Card types", Modifier.weight(1f).fillMaxHeight().testTag("qtop.types")) {
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            stats.types.forEach { (g, n) -> Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.Bottom) {
                                Text("$n", style = sans(14f, FontWeight.ExtraBold, Site.Text)); Text(g, style = sans(12f, FontWeight.SemiBold, Muted)) } }
                        }
                    }
                    TopTile("Mana curve", Modifier.weight(1f).fillMaxHeight().testTag("qtop.curve")) {
                        val top = stats.curve.max().coerceAtLeast(1)
                        Row(Modifier.fillMaxWidth().height(58.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.Bottom) {
                            stats.curve.forEachIndexed { i, n ->
                                Column(Modifier.weight(1f).fillMaxHeight(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.Bottom)) {
                                    Text("$n", style = sans(10.5f, FontWeight.Bold, if (n > 0) Site.Text else Muted), maxLines = 1, softWrap = false)
                                    Box(Modifier.fillMaxWidth().height(28.dp * (n.toFloat() / top) + 2.dp).clip(RoundedCornerShape(3.dp)).background(if (n > 0) Gold else Line))
                                    Text(if (i == 7) "7+" else "$i", style = sans(10f, FontWeight.SemiBold, Muted), maxLines = 1, softWrap = false)
                                }
                            }
                        }
                    }
                }
                LazyVerticalGrid(GridCells.Fixed(2), Modifier.fillMaxWidth().weight(1f).testTag("qtop.list"), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(rows.size) { i -> val r = rows[i]; DeckStripRow(r, inner = Modifier.clickable { onCard(r.name) }.testTag("qrow:" + r.name)) }
                }
            }
        }
        bar()
    }
}

@Composable
private fun TopTile(label: String, modifier: Modifier, content: @Composable () -> Unit) {
    val shape = RoundedCornerShape(Rule.Radius.Button)
    Column(modifier.clip(shape).background(Color(0xC7121620)).border(1.dp, Color(0x61E3C070), shape).padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label.uppercase(), style = sans(10f, FontWeight.ExtraBold, Gold, spacing = 1.4f)); content()
    }
}

/** Play home's stage deck (polish brief 1): the lobby's own cover rule, so the home and Quick Play show the same art. */
internal fun homeDeckOf(raw: JsonObject): HomeDeck {
    val d = SeatDeck(raw, "saved")
    return HomeDeck(d.id, d.name, d.format, d.count + (if (d.commander.isNotBlank()) 1 else 0).let { if (d.commander.isNotBlank() && rowNames(raw).contains(d.commander)) 0 else it }, coverOf(raw))
}

/** Quick Play's own decks with the playable ones first and the "Missing cards" ones after, each group in its own order. */
internal fun <T> quickPlayableFirst(decks: List<T>, locked: (T) -> Boolean): List<T> = decks.filterNot(locked) + decks.filter(locked)
