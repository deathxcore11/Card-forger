package dev.cardstashy.nativeplay.ui

import androidx.compose.ui.layout.onPlaced

import androidx.compose.foundation.Image
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.Alignment
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.ui.BiasAlignment
import androidx.compose.runtime.collectAsState
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.blur
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.zIndex
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.asImageBitmap
import coil3.toBitmap
import coil3.request.allowHardware
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.runtime.produceState
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.tween
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.animation.togetherWith
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.fadeOut
import androidx.compose.animation.fadeIn
import androidx.compose.animation.AnimatedContent
import androidx.compose.ui.graphics.toArgb
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.play.PlayMath
import dev.cardstashy.nativeplay.play.PlayRules
import dev.cardstashy.nativeplay.play.SetFacts

/**
 * The Play homepage, block for block as the live site's (play-home.js playHomeMarkup + play-menu.js
 * mode cards + play-deeds-ui.js): the PLAY title with the mastery ring, the purse, the four mode
 * cards, the Story card, Today and Achievements, Your packs and the Forge, Your decks and Your
 * collection, then the Merchant. Copy, order and numbers are the web's; look is play-menu.css.
 */
data class PlayHomeData(
    val state: JsonObject,
    val rules: PlayRules,
    val story: PlayMath.StoryHome,
    val day: String,
    val user: String = "",
    /** The site's glass ambient: the Collection home's hero art (today's card), blurred behind every page. */
    val ambient: String? = null,
    /** GET /api/progress/achievements when it has answered; the golden-tested PlayMath until then. */
    val deeds: JsonObject? = null,
    /** The deck last worked on (the opening screen's fan deck), shown on the upright home's stage; null with no decks. */
    val deck: HomeDeck? = null,
    /** The deck last worked on, shown in the header for Practice and Friends, which take any deck; Quick Play shows [deck], one it accepts. */
    val lastDeck: HomeDeck? = deck,
    /** The decks the stage turns through (StageDecks): your own, the ones Quick Play can start first, then the free Commander decks. */
    val decks: List<HomeDeck> = listOfNotNull(deck),
    /** Something is open over the page (a pack, the day's reward): the stage stands still under it. */
    val quiet: Boolean = false,
)

/** The upright home's deck (polish brief 1, Randall 17 Nov): its id, name, format, card count and cover art. */
data class HomeDeck(val id: String, val name: String, val format: String, val count: Int, val cover: String?,
    /** The whole cards its fan shows on the stage (card pictures): the commander or cover first, then the ones beside it. */
    val fan: List<String> = emptyList(),
    /** One of the free Commander decks, always playable. */
    val free: Boolean = false,
    /** Cards of it not in your Trunk yet: Quick Play needs none missing, Practice takes it as it is. */
    val missing: Int = 0)

class PlayHomeActions(
    val mode: (String) -> Unit = {},          // social / quick / practice / lost-memories / duel-summoner
    val story: () -> Unit = {},
    val view: (String) -> Unit = {},          // deeds / packs / decks / collection / shop / finder
    val claim: (kind: String, id: String) -> Unit = { _, _ -> },
    val claimDeed: (id: String, step: Int) -> Unit = { _, _ -> },
    val forge: (to: String, times: Int) -> Unit = { _, _ -> },
    val openPack: (id: String) -> Unit = {},
    val buy: (code: String) -> Unit = {},
    val deck: (id: String) -> Unit = {},
    val set: (code: String) -> Unit = {},
    /** The upright home's Play in Quick Play: that deck straight into Quick Play (the lobby opens instead if it can't play). */
    val play: (deckId: String) -> Unit = {},
    /** The stage rests on a deck Quick Play can take: its match is made ready. [chosen]: the player opened on it or turned to it, so its pictures load too. */
    val ready: (deckId: String, chosen: Boolean) -> Unit = { _, _ -> },
    /** A deck of yours Quick Play can't take yet (cards missing from the Trunk): that deck into Practice, which can. */
    val practice: (HomeDeck) -> Unit = { mode("practice") },
    /** The Thor's Quick Play case: the Quick Play lobby set to this format. */
    val quickFormat: (format: String) -> Unit = { mode("quick") },
)

// play-menu.css tokens for the Play side.
private object P {
    val Ink = Color(0xFFF6EEDB)
    val Copy = Color(0xFFD6DBE2)
    val Gold = Palette.GoldBright
    val GoldSoft = Color(0xFFE9CF93)
    val CtaEdge = Color(0xFFF6DFA8); val CtaTop = Color(0xFFF2D18E); val CtaBottom = Color(0xFFC99A4B); val CtaInk = Color(0xFF1B1408)
    // settings-theme.css light: page-surface rows, ink and links follow the tokens; text over art keeps Ink.
    private val light: Boolean get() = AppSettings.theme == "light"
    val PageInk: Color get() = if (light) Site.Text else Ink
    val PageSoft: Color get() = if (light) Site.Muted else Color(0xFFC9CED6)
    val PageFaint: Color get() = if (light) Site.Muted else Color(0xFFB9BFC9)
    val Track: Color get() = if (light) Site.Surface2 else Color(0xFF1F2430)
    val RowBg: Color get() = if (light) Color.White.copy(alpha = .58f) else Color.White.copy(alpha = .05f); val RowLine: Color get() = if (light) Site.GlassLine else Color.White.copy(alpha = .1f)
    val CardLine = Color(0xFF5B4D33)          // color-mix(gold 22-26%, line)
    val Muted: Color get() = Site.Muted
    val Sans = Type.Sans
    val h2: TextStyle get() = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 22.sp, letterSpacing = .02.em, color = if (light) Site.Text else Color(0xFFF1EDE4))
    val link: TextStyle get() = TextStyle(fontFamily = Type.Sans, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, color = if (light) Site.Gold else Gold)
    val shadow = Shadow(Color(0xCC000000), Offset(0f, 4f), 28f)
}

/** Each mode's tint, under its art: what a card shows offline or while the art loads. */
private val MODE_TINT = mapOf("quick" to Color(0xFF5A4320), "practice" to Color(0xFF24493A), "social" to Color(0xFF23395E), "story" to Color(0xFF5A2626))
/** A mode's tint: a game's own accent, darkened. */
internal fun modeTint(key: String): Color = MODE_TINT[key] ?: Adventures.get(key)?.let { Color(it.accent).copy(alpha = 1f).let { c -> Color(c.red * .45f, c.green * .45f, c.blue * .45f) } } ?: Color(0xFF2A2F3A)

private val MODE_ART = mapOf(
    "social" to "https://cards.scryfall.io/art_crop/front/5/a/5a7241f5-4d69-47fe-b037-95037008184c.jpg?1783934878",
    "quick" to "https://cards.scryfall.io/art_crop/front/4/1/4101e3fe-b0e7-4f0f-b9ac-9b61a4d628b3.jpg?1783912843",
    "practice" to "https://cards.scryfall.io/art_crop/front/c/a/ca10e2b8-a317-4c98-a866-43bf274e82cb.jpg?1783931052")
/** A mode's art: a game's own picture from the registry (Adventures.kt), else the Magic mode's. */
internal fun modeArt(key: String): String? = Adventures.get(key)?.art ?: MODE_ART[key]
private val MODE_FOCUS = mapOf("social" to BiasAlignment(0f, -.3f), "quick" to BiasAlignment(.16f, -.2f), "practice" to BiasAlignment(.04f, -.1f))
internal fun modeFocus(key: String): Alignment = if (key == "story") BiasAlignment(0f, -.4f) else MODE_FOCUS[key] ?: Adventures.get(key)?.let { BiasAlignment(0f, it.artFocus) } ?: Alignment.Center
private const val BUILD_ART = "https://cards.scryfall.io/art_crop/front/f/d/fd99bce1-ce39-464b-8e61-2631eb3ed6f6.jpg"
const val FORGE_ART_NAME = "Great Furnace"

/** Art for the home: an in-memory bitmap (screenshots) or a URL through the Coil cache. [art] maps a URL to what to load. */
var homeArt: (String) -> Any? = { it }

@Composable
internal fun Art(url: String?, modifier: Modifier, align: Alignment = Alignment.Center, scale: ContentScale = ContentScale.Crop, filter: ColorFilter = artFilter, placeholder: Boolean = true) {
    if (HomeTest.noPictures) { if (placeholder) Box(modifier.background(Color(0xFF121318))); return }
    val p: Painter? = heroPainter(url?.let(homeArt))
    if (p != null) androidx.compose.foundation.Image(p, null, modifier, alignment = align, contentScale = scale, colorFilter = filter)
    else if (placeholder) Box(modifier.background(Color(0xFF121318)))
}

private val artFilter = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(1.12f) })

@Composable
fun PlayHome(d: PlayHomeData, top: @Composable () -> Unit, act: PlayHomeActions = PlayHomeActions(), nav: @Composable () -> Unit) {
    if (d.rules.acts.isEmpty()) { RulesMissing(null); return }
    val s = d.state
    val purse = PlayMath.purse(s) ?: return
    val level = PlayMath.mastery(s, purse.xp)
    val lens = rememberLens()
    // Hand brief 6: on two screens the tab bar sits under the den, and the top keeps the header and the hand.
    val handTwo = DualScreen.active && !HomeTest.classic && HomeTest.forceShort != true
    // The chosen mode (polish brief 1; Randall 7 Dec: six modes, the two games among them): what Play starts and, on two screens,
    // what the bottom case shows. A saved choice no longer on Play becomes Quick Play.
    var mode by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(HomeTest.startMode ?: "quick") }
    val cur = StageModes.known(mode)
    // The deck on the stage now (PlayStage.kt), which X plays.
    var shown by remember { mutableStateOf(d.deck) }
    // Quick Play's format on the Thor's case (LB/RB), kept for this visit.
    var quickFormat by androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(d.deck?.format?.takeIf { it in QUICK_FORMATS } ?: QUICK_FORMATS.first()) }
    // Two screens (Randall 7 Dec, "thor is redundant and lazy"): the top is the hand alone; the bottom is the purse, the chosen mode's case
    // and the tabs, and nothing on it repeats the top.
    BottomScreen { if (handTwo) ThorBottom(d, act, cur, purse, level, quickFormat, { quickFormat = it }, nav) else PlayHomeBottom(d, act, lens, purse, level) }
    val stage = !HomeTest.classic && !DualScreen.active && !HomeTest.grid
    // Held sideways (a phone, a handheld): the stage on one low, wide screen. Asked of the window, never of the room the menu leaves, or the two chase each other.
    val low = stage && sidewaysScreen()
    val barred = stage && androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp >= 640
    val remote = remember { StageRemote() }
    Box(Modifier.fillMaxSize().background(Site.Bg)) {
        // The stage's own deck lights the whole page, the menu's glass included (PlayStage.kt); two screens and the old list keep the day's art.
        if (stage) {
            StageBleed(shown?.cover ?: modeArt("quick"))
            // This page uses the selected deck and its local backdrop, not the daily picture used by Ambient.
            androidx.compose.runtime.SideEffect { HomeStart.picture.value = true }
        } else if (!HomeTest.noPictures && (AppSettings.glass || AppSettings.theme == "aura")) Ambient(d.ambient)
        if (!HomeTest.noPictures) LaunchedEffect(d.ambient) { Aura.remember(d.ambient) }
        Column(Modifier.fillMaxSize()) {
            var dash by remember { mutableStateOf(false) }
            BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
                val wide = maxWidth >= 600.dp; val duo = maxWidth >= 840.dp // pe-home-duo pairs at 960 css px; the Fold's inner screen (884 dp) pairs too, as on the site
                val short = !stage && (HomeTest.forceShort ?: (wide && maxHeight < 500.dp && !handTwo))
                androidx.compose.runtime.SideEffect { dash = short }
                if (stage) DeckStage(d, act, purse, level, "quick", { shown = it }, (if (low) 56.dp else 64.dp) + statusTop(), low, barred, remote)
                else if (short) Dashboard(d, act, purse, level, 64.dp + statusTop(), maxHeight, lens)
                else if (!HomeTest.classic) Stage(d, act, purse, level, cur, { mode = it }, 64.dp + statusTop()) else
                LazyColumn(Modifier.fillMaxSize().testTag("playHome"), contentPadding = PaddingValues(top = (if (short) 64.dp else 72.dp) + statusTop(), bottom = 28.dp, start = 16.dp, end = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(if (short) 18.dp else 26.dp)) {
                    if (short) item("head") {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                            Text("Play", style = Site.Display.copy(fontSize = 28.sp, letterSpacing = .04.em))
                            Box(Modifier.weight(1f)) { PurseRow(purse, onCoins = { act.view("shop") }, onSeals = { act.view("forge") }, onPacks = { act.view("packs") }) }
                            LevelRing(level, framed = true)
                        }
                    } else item("head") {
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Play", style = Site.Display.copy(fontSize = 34.sp, letterSpacing = .04.em), modifier = Modifier.weight(1f))
                                LevelRing(level, framed = true)
                            }
                            PurseRow(purse, onCoins = { act.view("shop") }, onSeals = { act.view("forge") }, onPacks = { act.view("packs") })
                        }
                    }
                    item("modes") { Probe("modes") { Modes(wide, act, if (short) (maxHeight - 120.dp).coerceIn(170.dp, 240.dp) else null) } }
                    item("story") { Probe("story") { StoryCard(d, wide, act, short) } }
                    val g = HomeTest.groups
                    when (HomeTest.piece) {
                        "D1" -> item("t-cal") { Probe("today") { Shelf("Today", "Quests", { act.view("deeds") }) { Calendar(d) } } }
                        "D2" -> item("t-cal2") { Probe("today") { Shelf("Today", "Quests", { act.view("deeds") }) { PlainCalendar(d) } } }
                        "D3" -> item("t-quests") { Probe("today") { Shelf("Today", "Quests", { act.view("deeds") }) { Quests(d, act) } } }
                        "D4" -> item("t-deeds") { Probe("deeds") { Deeds(d, act) } }
                    }
                    if (g >= 1) item("today") { Duo(duo, { Probe("today") { Today(d, act) } }, { Probe("deeds") { Deeds(d, act) } }) }
                    if (g >= 2) item("packs") { Duo(duo, { Probe("packs") { Packs(s, act) } }, { Probe("forge") { Forge(s, act) } }) }
                    if (g >= 3) item("decks") { Duo(duo, { Probe("decks") { Decks(s, wide, act) } }, { Probe("collection") { Collection(s, act) } }) }
                    if (g >= 4 && ((s.get("shop") as? JsonArray)?.size() ?: 0) > 0) item("shop") { Probe("shop") { Merchant(s, act) } }
                }
                // The site's sticky glass top bar.
                // Hand brief 1: upright, the art runs behind the bar; a short scrim keeps it readable (as Collection home's).
                val bleed = !dash && !HomeTest.classic && AppSettings.theme != "light"
                Box(Modifier.fillMaxWidth().then(if (bleed) Modifier.background(Brush.verticalGradient(listOf(Color.Black.copy(alpha = .45f), Color.Transparent)))
                    else Modifier.background(Rule.Color.Bar).drawBehind { // light: settings-theme.css .topbar
                    drawLine(Brush.horizontalGradient(listOf(Color.Transparent, Palette.Gold.copy(alpha = .502f), Color.Transparent)), Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx())
                }).statusBarsPadding()) {
                    top()
                    // With the room for it, the purse rides in the bar between the brand and the avatar.
                    if ((dash || barred) && !DualScreen.active) Box(Modifier.align(Alignment.Center).padding(start = 226.dp, end = 66.dp).widthIn(max = 600.dp).fillMaxWidth()) {
                        PurseRow(purse, onCoins = { act.view("shop") }, onSeals = { act.view("forge") }, onPacks = { act.view("packs") }, level = if (barred) level else null, slim = true) }
                }
            }
            if (!dash && !handTwo) nav()
            // Controller: X = Quick Play's Play. Sideways the nav bar is hidden, so RB goes on to Trunk as its next tab would (Home is the first).
            // Upright, LB/RB step the mode row (polish brief 1).
            val step = { k: Int -> mode = StageModes.step(cur, k) }
            val hand = !dash && !HomeTest.classic
            if (hand && handTwo) PadScreen(thorPads(cur, d, act, quickFormat, { quickFormat = it }, step))
            // The stage: X plays its deck, Y picks another, LB/RB turn it.
            else if (stage) PadScreen(PadActs(x = PadAct(if ((shown ?: d.deck)?.let { it.missing > 0 } == true) "Practice" else "Play") { remote.play() }, y = PadAct("Change deck") { act.mode("quick") },
                tabs = { k: Int -> remote.turn(k) }, tabsLabel = "Deck", root = true))
            else PadScreen(PadActs(x = PadAct("Quick Play") { act.mode("quick") }, tabs = if (dash) ({ k: Int -> if (k > 0) act.view("collection") }) else null, tabsLabel = "Tabs", root = true))
        }
    }
}

/** Test variant B draws no shadows either. */
internal fun Modifier.testShadow(elevation: Dp, shape: androidx.compose.ui.graphics.Shape, clip: Boolean = elevation > 0.dp, ambientColor: Color = androidx.compose.ui.graphics.DefaultShadowColor, spotColor: Color = androidx.compose.ui.graphics.DefaultShadowColor): Modifier =
    if (HomeTest.noPictures) this else shadow(elevation, shape, clip, ambientColor, spotColor)

/** Counts each section's compositions, layouts and draws for the freeze report, so a stuck or looping section names itself. */
@Composable
private fun Probe(name: String, content: @Composable () -> Unit) {
    dev.cardstashy.nativeplay.FreezeReport.section(name, 0)
    androidx.compose.runtime.SideEffect { dev.cardstashy.nativeplay.FreezeReport.section(name, 1) }
    Box(Modifier.onPlaced { dev.cardstashy.nativeplay.FreezeReport.section(name, 2) }.drawBehind { dev.cardstashy.nativeplay.FreezeReport.section(name, 3) }) { content() }
}

@Composable private fun statusTop(): Dp = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()

/**
 * body.glass #ambient (style.css): the hero art blurred 42 px, saturate 1.35, brightness .5, at 85 %,
 * under the game-colour glows and the dark wash. One layer for the whole page.
 */
@Composable
fun Ambient(art: String?) {
    val theme = AppSettings.theme
    // aura.css: #ambient on #272a33, the art at full strength (blur 38, saturate .62); light (settings-theme.css): saturate 1.15, brightness 1.08, at 80 %.
    Box(Modifier.fillMaxSize().then(if (theme == "aura") Modifier.background(Color(0xFF272A33)) else Modifier)) {
        val ctx = LocalContext.current
        // Blurred once, small, off the main thread, and kept per art; a full-screen live blur cost every scroll frame at Fold size.
        val soft = produceState(Aura.cachedSoft(art), art) { value = art?.let { a -> Aura.cachedSoft(a) ?: softArt(ctx, a)?.also { Aura.keepSoft(a, it) } } }.value
        // Loading brief L1: the opening screen waits for this one picture.
        if (soft != null) androidx.compose.runtime.SideEffect { HomeStart.picture.value = true }
        // aura.css .aura-art: a new art fades in over 1 s; the layer drifts slowly (22 s, alternate) unless motion is reduced.
        val still = Motion.still || remember { Playmats.reduced(ctx) }
        val drift = if (theme == "aura" && !still) menuLoop(22000, androidx.compose.animation.core.FastOutSlowInEasing, reverse = true) else null
        androidx.compose.animation.Crossfade(soft, androidx.compose.ui.Modifier.fillMaxSize(), animationSpec = androidx.compose.animation.core.tween(if (theme == "aura" && !still) 1000 else 0), label = "ambient") { bmp ->
            if (bmp != null) androidx.compose.foundation.Image(bmp, null, Modifier.fillMaxSize().graphicsLayer {
                alpha = when (theme) { "light" -> .8f; "aura" -> 1f; else -> .85f }
                if (theme == "aura") { val p = drift?.value ?: .5f; translationX = size.width * (-.004f + .008f * p); translationY = size.height * (.003f - .006f * p); val k = 1.015f + .01f * p; scaleX = k * 1.24f; scaleY = k * 1.24f }
            }, alignment = BiasAlignment(0f, -.4f),
            contentScale = ContentScale.Crop, colorFilter = when (theme) { "light" -> ambientLight; "aura" -> ambientAura; else -> ambientFilter }, filterQuality = androidx.compose.ui.graphics.FilterQuality.High)
        }
        Box(Modifier.fillMaxSize().drawBehind {
            when (theme) {
                // :root[data-theme="light"] body.glass #ambient::after
                "light" -> drawRect(Brush.verticalGradient(0f to Color(0xBDF3F5F8), .65f to Color(0xC7F3F5F8), 1f to Color(0xD1F3F5F8)))
                // :root[data-theme="aura"] body #ambient::after
                "aura" -> drawRect(Brush.verticalGradient(0f to Color(0xB30F1115), .65f to Color(0xC40F1115), 1f to Color(0xD60F1115)))
                else -> {
                    val game = Color(0xFFF08A5D)
                    drawRect(Brush.radialGradient(listOf(game.copy(alpha = .26f), Color.Transparent), center = Offset(size.width * .85f, 0f), radius = size.width * .8f))
                    drawRect(Brush.radialGradient(listOf(game.copy(alpha = .16f), Color.Transparent), center = Offset(0f, size.height), radius = size.width * .7f))
                    drawRect(Brush.verticalGradient(0f to Color(0x590A0C10), .6f to Color(0xC70A0C10), 1f to Color(0xEB0A0C10)))
                }
            }
        })
    }
}

/**
 * The art behind every screen, as the site's #ambient: the game's daily hero art, remembered on this device so every screen
 * shares it (app.js updateAmbient, AMBIENT_KEY). On Aura (aura.js) the card you open in the pop-up, or the deck you open,
 * takes over until you change screens. Glass off hides it, except on Aura, which always shows its atmosphere.
 */
object Aura {
    private const val KEY = "cardstashy-ambient-v1"
    var home by androidx.compose.runtime.mutableStateOf<String?>(null); private set
    var focus by androidx.compose.runtime.mutableStateOf<String?>(null)
    val art: String? get() = (if (AppSettings.theme == "aura") focus else null) ?: home
    private var prefs: android.content.SharedPreferences? = null
    private val soft = object : LinkedHashMap<String, ImageBitmap>(8, .75f, true) { override fun removeEldestEntry(e: MutableMap.MutableEntry<String, ImageBitmap>) = size > 6 }
    fun init(context: android.content.Context) { val p = context.applicationContext.getSharedPreferences("play", android.content.Context.MODE_PRIVATE); prefs = p; home = p.getString(KEY, null) }
    fun remember(art: String?) { if (art.isNullOrBlank() || art == home) return; home = art; prefs?.edit()?.putString(KEY, art)?.apply() }
    @Synchronized fun cachedSoft(art: String?): ImageBitmap? = art?.let { soft[it] }
    @Synchronized fun keepSoft(art: String, bmp: ImageBitmap) { soft[art] = bmp }
}

/** #ambient behind a screen: --bg, then the shared art when glass is on (or always on Aura). A new screen drops Aura's pop-up pick. */
@Composable
fun Backdrop() {
    LaunchedEffect(Unit) { Aura.focus = null }
    if (!HomeTest.noPictures && (AppSettings.glass || AppSettings.theme == "aura")) Ambient(Aura.art)
}

private val ambientLight = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(1.15f); timesAssign(ColorMatrix(floatArrayOf(1.08f,0f,0f,0f,0f, 0f,1.08f,0f,0f,0f, 0f,0f,1.08f,0f,0f, 0f,0f,0f,1f,0f))) })
private val ambientAura = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(.62f) })
private val ambientFilter = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(1.35f); timesAssign(ColorMatrix(floatArrayOf(.5f,0f,0f,0f,0f, 0f,.5f,0f,0f,0f, 0f,0f,.5f,0f,0f, 0f,0f,0f,1f,0f))) })
/**
 * The ambient art at 96 px wide, box-blurred three times (close to a Gaussian): the site's 42 px blur on a
 * ~400 px viewport is about a tenth of the width, so radius 5 at 96 px matches it. Scaled up it reads the same.
 */
internal suspend fun softArt(ctx: android.content.Context, art: String): ImageBitmap? = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) {
    val src: android.graphics.Bitmap = when (val a = homeArt(art)) {
        is ImageBitmap -> a.asAndroidBitmap()
        null -> return@withContext null
        else -> {
            val req = coil3.request.ImageRequest.Builder(ctx).data(a).size(96, 96).precision(coil3.size.Precision.INEXACT)
                .allowHardware(false).build()
            (dev.cardstashy.nativeplay.art.CardArt.loader.execute(req) as? coil3.request.SuccessResult)?.image?.toBitmap() ?: return@withContext null
        }
    }
    softOf(src)
}

/** The small blurred copy itself (96 px wide, three box passes): cheap enough to make on the spot for art already in memory. */
internal fun softOf(src: android.graphics.Bitmap): ImageBitmap {
    val w = 96; val h = maxOf(1, (src.height * w / maxOf(1, src.width)))
    val small = android.graphics.Bitmap.createScaledBitmap(src.copy(android.graphics.Bitmap.Config.ARGB_8888, false), w, h, true)
    val px = IntArray(w * h); small.getPixels(px, 0, w, 0, 0, w, h)
    // Two lighter passes: the art still reads as art behind the header (review: a glow of colour, not the picture).
    repeat(2) { boxBlur(px, w, h, 3) }
    return android.graphics.Bitmap.createBitmap(px, w, h, android.graphics.Bitmap.Config.ARGB_8888).asImageBitmap()
}

private fun boxBlur(px: IntArray, w: Int, h: Int, r: Int) {
    val tmp = IntArray(px.size)
    fun pass(from: IntArray, to: IntArray, len: Int, lines: Int, at: (Int, Int) -> Int) {
        for (l in 0 until lines) for (i in 0 until len) {
            var a = 0; var rr = 0; var g = 0; var b = 0; var n = 0
            for (k in maxOf(0, i - r)..minOf(len - 1, i + r)) { val c = from[at(l, k)]; a += c ushr 24; rr += (c shr 16) and 255; g += (c shr 8) and 255; b += c and 255; n++ }
            to[at(l, i)] = ((a / n) shl 24) or ((rr / n) shl 16) or ((g / n) shl 8) or (b / n)
        }
    }
    pass(px, tmp, w, h) { y, x -> y * w + x }
    pass(tmp, px, h, w) { x, y -> y * w + x }
}

/** The Play page's backdrop without art (signed out, loading): --bg. */
fun Modifier.playBackdrop() = this.background(Site.Bg)

@Composable
private fun Duo(two: Boolean, a: @Composable () -> Unit, b: @Composable () -> Unit) {
    if (two) Row(horizontalArrangement = Arrangement.spacedBy(24.dp), verticalAlignment = Alignment.Top) { Box(Modifier.weight(1f)) { a() }; Box(Modifier.weight(1f)) { b() } }
    else Column(verticalArrangement = Arrangement.spacedBy(26.dp)) { a(); b() }
}

// ---------------------------------------------------------------- purse (pe-purse, full width on phones)

/** Where the wallet's badges lead from any screen (Randall 4 Nov): coins to the Shop, seals to the Forge, packs to Your packs. */
val LocalShopNav = androidx.compose.runtime.staticCompositionLocalOf<(String) -> Unit> { {} }
/** A set's page in the Shop (where Play's set pages live), for a card view whose host has no set link of its own. */
val LocalShopSetNav = androidx.compose.runtime.staticCompositionLocalOf<((String) -> Unit)?> { null }

@Composable private fun Num(n: Int, size: Int, color: Color = P.Ink) = Num(n, size.toFloat(), color)
@Composable private fun Num(n: Int, size: Float = 14f, color: Color = P.Ink) = Text("%,d".format(n), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.ExtraBold, fontSize = size.sp, color = color, fontFeatureSettings = "tnum"), maxLines = 1, softWrap = false)

// ---------------------------------------------------------------- gold CTA (pl-mode-cta / pe-buy / pd-claim)

/** .btn.cs-plate: the bevelled gold plate with an inner line and diamonds either side of a Cinzel label (Story's Begin). */
@Composable
fun GoldPlate(label: String, modifier: Modifier = Modifier, onClick: () -> Unit) = GoldCta(label, modifier, onClick = onClick)


// ---------------------------------------------------------------- mode cards (pl-modes)

@Composable
private fun Modes(wide: Boolean, act: PlayHomeActions, row: Dp? = null, lens: LensHost? = null) {
    val modes = listOf(
        Triple("social", "Multiplayer", "Your deck against a friend's.") to "Invite",
        Triple("quick", "Quick Play", "Your deck against a matched CPU.") to "Play",
        Triple("practice", "Practice", "Any two decks, head to head.") to "Set up") +
        // Each ready game is its own mode (Randall 7 Dec, Planeswalk off): its name and tagline.
        Adventures.readyGames().map { Triple(it.id, it.name, it.style) to "Play" }
    // Held sideways: the Magic modes in one row, the games in a second (five in one row cut their names).
    val rows = if (row != null) listOf(modes.take(3), modes.drop(3)).filter { it.isNotEmpty() } else if (wide) modes.chunked(2) else modes.map { listOf(it) }
    Column(verticalArrangement = Arrangement.spacedBy(if (wide) 18.dp else 12.dp)) {
        rows.forEach { r -> Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
            r.forEach { (m, cta) -> ModeCard(m.first, m.second, m.third, cta, wide, Modifier.weight(1f).let { if (lens != null) it.dualLens(lens, if (m.first == "quick") "quick" else null) else it }, row) { act.mode(m.first) } }
            if (row != null) repeat(3 - r.size) { Spacer(Modifier.weight(1f)) }
        } }
    }
}

@Composable
private fun ModeCard(key: String, name: String, copy: String, cta: String, wide: Boolean, modifier: Modifier, short: Dp? = null, onClick: () -> Unit) {
    val shape = RoundedCornerShape(if (wide) 22.dp else 18.dp)
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val k by animateFloatAsState(if (pressed) .98f else 1f, Site.spring(), label = "mode")
    Box(modifier.scale(k).then(if (short != null) Modifier.height(short) else Modifier.heightIn(min = if (wide) 300.dp else 200.dp)).testShadow(22.dp, shape).clip(shape).background(Color(0xFF121318))
        .clickable(press, dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onClick).semantics { contentDescription = name }) {
        Art(modeArt(key), Modifier.matchParentSize(), modeFocus(key))
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(0f to Color(0x000C0C0E), .34f to Color(0x000C0C0E), .66f to Color(0xB80C0C0E), 1f to Color(0xF20C0C0E))))
        Box(Modifier.matchParentSize().background(Brush.radialGradient(.55f to Color.Transparent, 1f to Color(0x8C0C0C0E))))
        Box(Modifier.matchParentSize().border(if (key == "quick") 1.5.dp else 1.dp, if (key == "quick") Brush.linearGradient(listOf(Palette.GoldBright.copy(alpha = .25f), P.Gold, Color(0xFFFFF3D0), P.Gold, Palette.GoldBright.copy(alpha = .25f))) else Brush.linearGradient(listOf(P.CardLine, P.CardLine)), shape))
        if (short != null) Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(name, style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 14.sp, letterSpacing = 0.em, color = P.Ink, shadow = P.shadow), maxLines = 1, softWrap = false)
            GoldCta(cta, Modifier.fillMaxWidth(), radius = 11.dp, onClick = onClick)
        } else Column(Modifier.align(Alignment.BottomStart).fillMaxWidth().padding(start = if (wide) 22.dp else 16.dp, end = if (wide) 22.dp else 16.dp, bottom = if (wide) 22.dp else 16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(name, style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = if (wide) 28.sp else 24.sp, letterSpacing = .03.em, color = P.Ink, shadow = P.shadow))
            Row(verticalAlignment = Alignment.Bottom) {
                Text(copy, style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, lineHeight = 21.sp, color = P.Copy), modifier = Modifier.weight(1f).padding(end = 12.dp, bottom = if (wide) 0.dp else 2.dp))
                GoldCta(cta, onClick = onClick)
            }
        }
    }
}

// ---------------------------------------------------------------- Story (pe-story)

@Composable
private fun StoryCard(d: PlayHomeData, wide: Boolean, act: PlayHomeActions, short: Boolean = false) {
    val a = d.rules.acts.firstOrNull { it.act == d.story.act } ?: d.rules.acts.first()
    val shape = RoundedCornerShape(22.dp)
    Box(Modifier.fillMaxWidth().heightIn(min = if (short) 250.dp else if (wide) 360.dp else 320.dp).testShadow(24.dp, shape).clip(shape).background(Color(0xFF101218)).border(1.dp, P.CardLine, shape)) {
        Art(a.art, Modifier.matchParentSize(), BiasAlignment(0f, -.4f))
        Box(Modifier.matchParentSize().background(Brush.horizontalGradient(0f to Color(0xF2090B10), .38f to Color(0xC0090B10), .7f to Color(0x30090B10))))
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(.45f to Color.Transparent, 1f to Color(0xD0090B10))))
        val copy = @Composable { m: Modifier ->
            Column(m, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("STORY · ACT ${a.act}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 12.sp, letterSpacing = .16.em, color = P.GoldSoft))
                Text(a.name, style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = if (short) 26.sp else if (wide) 36.sp else 30.sp, lineHeight = if (short) 30.sp else if (wide) 40.sp else 33.sp, color = Color(0xFFFBF3DF), shadow = P.shadow))
                Text("${a.years}. ${a.line}", style = TextStyle(fontFamily = P.Sans, fontSize = 15.sp, lineHeight = 22.sp, color = Color(0xFFDFE3EA)))
                Row(Modifier.padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    for (i in 0 until a.battles) { val boss = i == a.battles - 1; val on = i < d.story.won
                        Box(Modifier.size(if (boss) 30.dp else 22.dp, 8.dp).clip(CircleShape).background(if (on) P.Gold else Color.White.copy(alpha = .15f))
                            .border(1.dp, if (on) P.Gold else if (boss) Palette.Gold.copy(alpha = .533f) else Color.White.copy(alpha = .133f), CircleShape)) }
                }
                // The dots alone read as decoration (Randall 4 Nov): say it in words too.
                Text(if (d.story.done) "All ${a.battles} battles won" else "${d.story.won} of ${a.battles} battles won",
                    style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, color = Color(0xFFB9AE9C)))
                GoldPlate(if (d.story.done) "Replay" else if (d.story.won > 0) "Continue" else "Begin", onClick = act.story)
            }
        }
        // A balanced fan: the middle pack a little bigger and in front, the outer two tilted out by the same amount.
        // Upright on a phone the three always fit the card (Randall 4 Nov: the third pack was squeezed against the edge).
        val packs = @Composable { m: Modifier, cap: Dp ->
            BoxWithConstraints(m.fillMaxWidth(), contentAlignment = Alignment.Center) {
                val gap = if (wide) 24.dp else 12.dp
                val w = ((maxWidth - gap * 2) / 3.18f).coerceAtMost(cap)
                val list = a.packs.take(3)
                Row(horizontalArrangement = Arrangement.spacedBy(gap), verticalAlignment = Alignment.Bottom) {
                    list.forEachIndexed { i, (code, name) ->
                        val middle = list.size == 3 && i == 1
                        val tilt = if (list.size == 3) listOf(-5f, 0f, 5f)[i] else 0f
                        Booster(code, name, Modifier.width(if (middle) w * 1.18f else w).zIndex(if (middle) 1f else 0f)
                            .graphicsLayer { rotationZ = tilt; transformOrigin = androidx.compose.ui.graphics.TransformOrigin(.5f, 1f) }, mini = true)
                    }
                }
            }
        }
        // The copy keeps its width (at least 300 dp beside the packs); the packs shrink to the space left, and below 680 dp they go on top.
        // The card grows with its copy (the Fold put the button below a fixed 360 dp card and cut it off).
        if (wide) BoxWithConstraints(Modifier.fillMaxWidth().heightIn(min = if (short) 250.dp else 360.dp).padding(if (short) 24.dp else 32.dp)) {
            val room = maxWidth - 24.dp - 300.dp
            val w = ((room - 48.dp) / 3.18f).coerceIn(56.dp, if (short) 76.dp else 100.dp)
            if (maxWidth < 680.dp) Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(18.dp, Alignment.Bottom)) { packs(Modifier, 84.dp); copy(Modifier) }
            else Row(Modifier.fillMaxWidth().heightIn(min = if (short) 202.dp else 296.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(24.dp)) {
                copy(Modifier.weight(1f).widthIn(min = 300.dp, max = 560.dp)); packs(Modifier.width(w * 3.18f + 48.dp), w)
            }
        } else Column(Modifier.fillMaxWidth().padding(20.dp), verticalArrangement = Arrangement.spacedBy(22.dp)) {
            packs(Modifier, 96.dp); copy(Modifier)
        }
    }
}

// ---------------------------------------------------------------- booster wrapper (pe-booster)

@Composable
fun Booster(code: String, name: String?, modifier: Modifier = Modifier, mini: Boolean = false, collector: Boolean = false, fill: Boolean = false,
            /** The set page's Open Pack simulator: the site's own pack band (brand mark and name), and its product photo for a set Play has no wrapper for. */
            brand: Boolean = false,
            /** False for the opener's own stand-in while its template pack loads (it draws the template itself). */
            template: Boolean = true) {
    val facts: Map<String, SetFacts.Set> = SetFacts.sets.collectAsState().value
    val f = facts[code]
    val label = name?.ifBlank { null } ?: f?.name ?: code.uppercase()
    // The pack the opener tears is the set's real wrapper photo wherever the app carries one (Randall 16 Nov: "the pack grid
    // doesn't follow the new packs"), so every pack on a page looks like the pack that opens.
    if (template && !HomeTest.noPictures && !brand && RealBooster(code, label, modifier, collector, fill)) return
    // Then the real booster's web photo (pack-preview.js packArtUrl), as the site does; the drawn template only when it has none.
    if (template && !HomeTest.noPictures && !brand && !collector && BoosterPhotos.Draw(listOf(BoosterPhotos.url("mtg", code, label)), modifier)) return
    // Without a photo: the template with the set's art under its window (Randall 5 Nov: the Shop showed the old painted art),
    // wherever the set has template art; its painted wrapper only until that art is in.
    if (template && !HomeTest.noPictures && !brand && PackTemplate.art(LocalContext.current, code) != null) {
        TemplatePack(code, label, { Offset.Zero }, modifier, fill = fill, mini = mini, collector = collector) {
            if (!PaintedBooster(code, label, modifier, mini, collector, fill)) FoilBooster(code, label, f, modifier, mini, collector, brand = false)
        }
        return
    }
    if (PaintedBooster(code, label, modifier, mini, collector, fill, brand)) return
    FoilBooster(code, label, f, modifier, mini, collector, brand)
}

/** The set's real wrapper photo (the one the 3D opener wears), sized like the other wrappers; false when the app has none. While the
 *  photo loads its place stays empty, so a page never shows the old wrapper first and swaps. */
@Composable
private fun RealBooster(code: String, label: String, modifier: Modifier, collector: Boolean, fill: Boolean): Boolean {
    val ctx = LocalContext.current
    if (!remember(code) { Pack3D.hasArt(ctx, code) }) return false
    val path = Pack3D.artPath(code)
    val img = produceState(AssetImages.cached("$path@360"), path) { value = AssetImages.load(ctx, path, maxWidth = 360) }.value
    Box(if (fill) modifier else modifier.aspectRatio(5f / 8.2f), contentAlignment = Alignment.BottomCenter) {
        if (img != null) Image(img, label, Modifier.fillMaxSize().then(if (collector) Modifier.collectorGlow() else Modifier),
            contentScale = ContentScale.Fit, alignment = Alignment.BottomCenter)
    }
    return true
}

/** The set's painted wrapper (Randall's art piece 16, or its theme wrapper) once its picture is in; false when it has none. */
@Composable
private fun PaintedBooster(code: String, label: String, modifier: Modifier, mini: Boolean, collector: Boolean, fill: Boolean, brand: Boolean = false): Boolean {
    if (!HomeTest.noPictures) wrapperFor(code)?.let { (asset, wrap) ->
        val ctx = LocalContext.current
        val img = produceState(AssetImages.cached("$asset@600"), asset) { value = AssetImages.load(ctx, asset, maxWidth = 600) }.value
        if (img != null) { WrappedBooster(code, label, wrap, img, modifier, mini, collector, fill, brand = brand); return true }
    }
    return false
}

/** The foil pack with the set's art (pe-booster), for a set with no wrapper; the Open Pack simulator's product photo or bare pack. */
@Composable
private fun FoilBooster(code: String, label: String, f: SetFacts.Set?, modifier: Modifier, mini: Boolean, collector: Boolean, brand: Boolean) {
    // Only a set with no template art: while a template set's art loads, this stands in without fetching the product photo.
    // A Yu-Gi-Oh! or Pokémon simulator walks its own pictures (packArtSources, then setArtworkSources).
    val look = LocalPackResult.current?.look
    if (brand && !HomeTest.noPictures && look != null) { if (look.template == null && RemotePackFrom(look.sources, label, modifier)) return }
    else if (brand && !HomeTest.noPictures && PackTemplate.art(LocalContext.current, code) == null && RemotePack(code, label, modifier)) return
    // The simulator with no picture (yet): the site's bare pack, its band showing (.pack-wrap-art>img[hidden] + .pack-wrap-brand).
    if (brand) { BarePack(label, modifier); return }
    val shape = RoundedCornerShape(6.dp)
    Box(modifier.aspectRatio(5f / 8.2f).testShadow(18.dp, shape).clip(shape)
        .background(Brush.linearGradient(listOf(Color(0xFF2A2F3A), Color(0xFF14171D), Color(0xFF262B35))))) {
        // Art window: from the crimp to 30 % above the bottom.
        BoxWithConstraints(Modifier.fillMaxSize()) {
            val h = maxHeight; val w = maxWidth
            val dens = LocalDensity.current; val px = with(dens) { w.toPx() }
            val sp = { f: Float -> with(dens) { (px * f).toSp() } }
            Box(Modifier.padding(top = h * .055f, bottom = h * .30f).fillMaxSize()) {
                if (f?.art?.isNotBlank() == true) Art(f.art, Modifier.matchParentSize(), BiasAlignment(0f, -.4f))
                else ArtShimmer(Modifier.matchParentSize()) // never blank: a soft sweep in the art's own shape until the picture arrives
                Box(Modifier.matchParentSize().background(Brush.verticalGradient(.55f to Color.Transparent, 1f to Color(0xFF0C0E13))))
            }
            // The band: set icon in gold, Cinzel name, PLAY BOOSTER.
            Column(Modifier.align(Alignment.BottomCenter).padding(bottom = h * .055f).fillMaxWidth().heightIn(min = h * (if (mini) .2f else .25f))
                .background(Brush.verticalGradient(listOf(Color(0xFF0C0E13), Color(0xFF1B1F28)))).drawBehind { drawLine(Palette.Gold.copy(alpha = .4f), Offset(0f, 0f), Offset(size.width, 0f), 1.dp.toPx()) }
                .padding(horizontal = 8.dp, vertical = 6.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically)) {
                SetIcon(code, Modifier.size(minOf(w * .22f, 30.dp)))
                if (!mini) {
                    BandName(label, w, .07f, .082f, w - 16.dp)
                    Text(if (collector) "COLLECTOR BOOSTER" else "PLAY BOOSTER", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = sp(.05f), letterSpacing = .14.em, color = if (collector) Color(0xFFF3D58C) else Palette.Gold), maxLines = 1)
                }
            }
            // Crimped foil edges top and bottom.
            Crimp(Modifier.align(Alignment.TopCenter).fillMaxWidth().height(h * .055f))
            Crimp(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(h * .055f))
        }
        // Sheen.
        if (collector) CollectorSheen(Modifier.matchParentSize())
        else Box(Modifier.matchParentSize().background(Brush.linearGradient(.3f to Color.Transparent, .45f to Color.White.copy(alpha = .15f), .6f to Color.Transparent)))
        Box(Modifier.matchParentSize().border(1.dp, if (collector) Color(0xCCE9C77A) else Felt.Track, shape))
    }
}

/** The art window while its picture is on the way: the dark gradient with one light sweep moving across it. */
@Composable
private fun ArtShimmer(modifier: Modifier) {
    val t = if (Motion.still) 0.3f else menuLoop(1400).value
    Box(modifier.background(Brush.radialGradient(listOf(Color(0xFF3B4152), Color(0xFF15181F)))).drawBehind {
        val x = (t * 1.6f - .3f) * size.width
        drawRect(Brush.linearGradient(listOf(Color.Transparent, Color.White.copy(alpha = .133f), Color.Transparent), start = Offset(x - size.width * .3f, 0f), end = Offset(x + size.width * .3f, size.height)))
    })
}

/** Randall's pack wrappers (art piece 16): where each wrapper's black band sits, as fractions of its height. */
class Wrap(val aspect: Float, val notch: Float, val top: Float, val bottom: Float, val iconInNotch: Boolean = false)
/** Randall 3 Nov 21:37Z: one painted template for every set (1024×1536, silver crimps, gold art window, black band).
 *  Measured on the files: notch peak 59.6 %, band 63.2 % to 85.9 %. The empty-window template (PackTemplate) is the same frame. */
val PACK_TEMPLATE_WRAP = Wrap(1024f / 1536f, notch = .596f, top = .632f, bottom = .859f)
val WRAPPERS: Map<String, Wrap> = run {
    // hob, msh and mh2 are redrawn on the template; fra keeps its own.
    val template = PACK_TEMPLATE_WRAP
    listOf("acr", "aer", "afr", "akh", "blb", "bng", "bro", "dft", "dmu", "dom", "dsk", "ecl", "eld", "emn", "eoe", "fdn", "fin", "frf", "grn", "hob", "hou", "iko", "jou", "khm", "kld", "ktk", "lci", "m15", "m19", "m20", "m21", "mat", "mh1", "mh2", "mh3", "mid", "mkm", "mom", "msh", "neo", "ogw", "one", "otj", "rix", "rna", "snc", "soi", "sos", "spm", "stx", "tdm", "thb", "tla", "tmt", "vow", "war", "woe", "xln", "znr", "m14", "rtr", "gtc", "dgm", "ths", "m12", "m13", "isd", "dka", "avr", "nph", "mbs", "som", "m11", "roe", "wwk", "zen", "m10", "arb", "con", "ala", "eve", "shm", "mor", "lrw", "10e", "fut", "plc", "tsp", "csp", "2x2", "5dn", "8ed", "9ed", "bok", "chk", "clb", "clu", "cmm", "cmr", "dbl", "dis", "dmr", "dst", "gpt", "inr", "ltr", "mb2", "mbc", "mrd", "rav", "rvr", "sok", "tsr", "unf", "2xm", "a25", "apc", "bbd", "cn2", "cns", "ema", "ima", "jud", "lgn", "mm2", "mm3", "mma", "ody", "ons", "scg", "tor", "uma", "unh", "ust", "2ed", "3ed", "4ed", "5ed", "6ed", "7ed", "all", "arn", "atq", "chr", "drk", "exo", "fem", "hml", "ice", "inv", "lea", "leb", "leg", "mir", "mmq", "nem", "pcy", "pls", "ren", "rin", "sth", "sum", "tmp", "uds", "ugl", "ulg", "usg", "vis", "wth").associateWith { template } +
        ("fra" to Wrap(600f / 918f, notch = .641f, top = .676f, bottom = .892f))
}

/**
 * Randall's seven theme wrappers (3 Nov, "by set theme"): one painted template, notch emblem at 70 %,
 * name band 76 to 87 %. A set whose world fits a theme wears it; every other set takes one in turn
 * (stable per set code), so no pack is ever bare.
 */
private val THEME_WRAP = Wrap(320f / 497f, notch = .70f, top = .752f, bottom = .871f, iconInNotch = true)
val THEMES = listOf("desert-ruins", "dragon-hoard", "vampire-castle", "elf-forest", "shire-hill", "ghost-ship-swamp", "dwarf-forge")
/** Randall 3 Nov: each theme wrapper belongs to one set only. Every other set keeps its foil pack with its own art. */
val SET_THEME: Map<String, String> = mapOf("hob" to "shire-hill", "mh2" to "dwarf-forge")
fun themeFor(code: String): String? = SET_THEME[code.lowercase()]
/** The wrapper a set wears: its own painted pack, else its theme wrapper, else none (the foil pack with the set's art). */
fun wrapperFor(code: String): Pair<String, Wrap>? = WRAPPERS[code.lowercase()]?.let { "play/pack-${code.lowercase()}.webp" to it }
    ?: themeFor(code)?.let { "play/wrap-$it.webp" to THEME_WRAP }

/**
 * A wrapper pack: the painted foil wrapper, and on its black band the gold star emblem in the notch,
 * the set symbol in gold, the set name in Cinzel and PLAY BOOSTER, all moving as one with the sheen.
 */
@Composable
internal fun WrappedBooster(code: String, label: String, wrap: Wrap, img: ImageBitmap, modifier: Modifier, mini: Boolean, collector: Boolean = false, fill: Boolean = false,
                            under: (@Composable BoxScope.() -> Unit)? = null, brand: Boolean = false) {
    // fill: the caller already sized the box to the wrapper (the pack opener), so the picture takes all of it.
    Box(if (fill) modifier else modifier.aspectRatio(5f / 8.2f), contentAlignment = Alignment.BottomCenter) {
        BoxWithConstraints((if (fill) Modifier.fillMaxSize() else Modifier.fillMaxWidth().aspectRatio(wrap.aspect, matchHeightConstraintsFirst = true))
            .then(if (collector) Modifier.collectorGlow() else Modifier)
            .graphicsLayer { shadowElevation = 14.dp.toPx(); shape = RoundedCornerShape(4.dp); clip = false }) {
            val w = maxWidth; val h = maxHeight
            // The pack template's set art, under the frame's empty window (PackTemplate).
            under?.invoke(this)
            Image(img, null, Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
            // Printed on the wrapper, so it sizes with the pack, not with the font setting.
            val dens = LocalDensity.current
            val px = with(dens) { w.toPx() }
            val sp = { f: Float -> with(dens) { (px * f).toSp() } }
            if (brand) {
                // sets-ui.css .pack-tpl / .pack-custom .pack-wrap-brand: inset auto 14 % 12.5 % 14 %, 21 % tall, centred; the static
                // mark at 26 % of the band over the set's name, bold, #f5ead0, clamp(11px, 3.6vw, 15px) at line-height 1.15, 4 px apart.
                val vw = with(dens) { LocalContext.current.resources.displayMetrics.widthPixels.toDp() }
                val fs = (vw.value * .036f).coerceIn(11f, 15f)
                // (The grid's content overflows its 21 % box when the name wraps, centred on it, as on the site.)
                // A Yu-Gi-Oh! or Pokémon template (packTemplateArt): Pokémon's set logo in place of the mark and name (.pack-has-logo,
                // 76 % of the band, until it fails to load); Yu-Gi-Oh!'s set code under the name instead of the mark (.pack-has-sub).
                val tpl = LocalPackResult.current?.look?.template
                val logo = tpl?.logo.orEmpty(); val sub = tpl?.sub.orEmpty()
                var logoOk by remember(logo) { mutableStateOf(logo.isNotBlank()) }
                Box(Modifier.align(Alignment.BottomCenter).padding(bottom = h * .125f).width(w * .72f).height(h * .21f), contentAlignment = Alignment.Center) {
                    val lp = if (logoOk) heroPainter(homeArt(logo)) else null
                    val ls = (lp as? coil3.compose.AsyncImagePainter)?.state?.collectAsState()?.value
                    if (ls is coil3.compose.AsyncImagePainter.State.Error) LaunchedEffect(logo) { logoOk = false }
                    if (lp != null) Image(lp, label, Modifier.fillMaxWidth().fillMaxHeight(.76f), contentScale = ContentScale.Fit)
                    else Column(Modifier.wrapContentHeight(unbounded = true), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(if (sub.isNotBlank()) 6.dp else 4.dp)) {
                        if (sub.isBlank()) BrandMark(w * .72f * .26f, static = true)
                        val nf = if (sub.isBlank()) fs else (vw.value * .034f).coerceIn(11f, 15f)
                        Text(label, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.Bold, fontSize = nf.sp, lineHeight = (nf * 1.15f).sp,
                            letterSpacing = if (sub.isBlank()) TextUnit.Unspecified else .02.em, color = Color(0xFFF5EAD0), textAlign = TextAlign.Center))
                        if (sub.isNotBlank()) Text(sub, style = TextStyle(fontFamily = Site.Body.fontFamily, fontSize = (fs * .8f).sp, lineHeight = (fs * .8f * 1.15f).sp, letterSpacing = .14.em, color = Palette.Gold, textAlign = TextAlign.Center))
                    }
                }
                return@BoxWithConstraints
            }
            // The star emblem, centred in the band's notch.
            if (wrap.iconInNotch) SetIcon(code, Modifier.align(Alignment.TopCenter).offset(y = h * wrap.notch - w * .05f).size(w * .1f))
            else StarEmblem(Modifier.align(Alignment.TopCenter).offset(y = h * wrap.notch - w * .045f).size(w * .09f))
            Column(Modifier.align(Alignment.TopCenter).offset(y = h * wrap.top).fillMaxWidth().height(h * (wrap.bottom - wrap.top)).padding(horizontal = w * .135f),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(w * .018f, Alignment.CenterVertically)) {
                if (!wrap.iconInNotch) SetIcon(code, Modifier.size(w * (if (mini) .2f else .1f)))
                if (!mini) {
                    BandName(label, w, .062f, .072f, w * .73f)
                    Text(if (collector) "COLLECTOR BOOSTER" else "PLAY BOOSTER", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = sp(.046f), letterSpacing = .14.em, color = if (collector) Color(0xFFF3D58C) else Palette.Gold), maxLines = 1)
                }
            }
            // Sheen across wrapper and lettering alike.
            if (collector) { CollectorSheen(Modifier.matchParentSize()); Box(Modifier.matchParentSize().border(1.dp, Color(0xCCE9C77A), RoundedCornerShape(4.dp))) }
            else Box(Modifier.matchParentSize().background(Brush.linearGradient(.32f to Color.Transparent, .45f to Color.White.copy(alpha = .1f), .58f to Color.Transparent)))
        }
    }
}

/**
 * The band's set name, printed on the pack (Cinzel, sized from the pack's width, not the font setting): one line, shrunk down to
 * 72 % to stay on one (Randall 5 Nov: "Double Masters 2022" wrapped and pushed PLAY BOOSTER off the band); a name still too long
 * takes two lines at 74 %.
 */
@Composable
private fun BandName(label: String, w: Dp, size: Float, line: Float, avail: Dp) {
    val dens = LocalDensity.current
    val tm = androidx.compose.ui.text.rememberTextMeasurer()
    val px = with(dens) { w.toPx() }; val room = with(dens) { avail.toPx() }
    fun style(k: Float) = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = with(dens) { (px * size * k).toSp() }, lineHeight = with(dens) { (px * line * k).toSp() },
        letterSpacing = .02.em, color = P.Ink, textAlign = TextAlign.Center)
    val text = label.uppercase()
    val k = remember(text, px, room) { listOf(1f, .94f, .88f, .82f, .76f, .72f).firstOrNull { tm.measure(text, style(it), maxLines = 1, softWrap = false).size.width <= room } }
    Text(text, style = style(k ?: .74f), maxLines = if (k != null) 1 else 2, softWrap = k == null, overflow = TextOverflow.Ellipsis)
}

/** .pe-booster--collector's glow: 0 0 22px #c9a4ff40 around the pack. */
private fun Modifier.collectorGlow() = drawBehind {
    drawIntoCanvas { c ->
        val p = androidx.compose.ui.graphics.Paint().asFrameworkPaint().apply { isAntiAlias = true; color = Color(0x40C9A4FF).toArgb(); maskFilter = android.graphics.BlurMaskFilter(11.dp.toPx(), android.graphics.BlurMaskFilter.Blur.NORMAL) }
        c.nativeCanvas.drawRoundRect(0f, 0f, size.width, size.height, 4.dp.toPx(), 4.dp.toPx(), p)
    }
}

/**
 * .pe-booster--collector .pe-booster-sheen: linear-gradient(115deg, pink 32 %, cyan 44 %, lime 56 %, yellow 68 % at 25 % alpha, clear at 20 / 80 %),
 * background-size 250 %, sliding from 100 % to -150 % over 4.5 s, linear, in color-dodge.
 */
@Composable
private fun CollectorSheen(modifier: Modifier) {
    val t = if (Motion.still) .5f else menuLoop(4500).value
    Box(modifier.drawWithContent {
        // background-position p% of a 250 % image: its left edge sits at p · (W − 2.5 W) = −1.5 W · p.
        val bw = size.width * 2.5f; val pos = 1f + (-1.5f - 1f) * t
        val left = -1.5f * size.width * pos
        val a = Math.toRadians(115.0 - 90.0); val dx = kotlin.math.cos(a).toFloat(); val dy = kotlin.math.sin(a).toFloat()
        val half = (bw * kotlin.math.abs(dx) + size.height * kotlin.math.abs(dy)) / 2f
        val c = Offset(left + bw / 2f, size.height / 2f)
        val brush = Brush.linearGradient(.2f to Color(0x00FF6AD5), .32f to Color(0x40FF6AD5), .44f to Color(0x406AD8FF), .56f to Color(0x40B6FF6A), .68f to Color(0x40FFE56A), .8f to Color(0x00FF6AD5),
            start = Offset(c.x - dx * half, c.y - dy * half), end = Offset(c.x + dx * half, c.y + dy * half), tileMode = androidx.compose.ui.graphics.TileMode.Repeated)
        drawRect(brush, blendMode = BlendMode.ColorDodge)
    })
}

/** The six-pointed star in a ring that every wrapper carries at the top of its band. */
@Composable
private fun StarEmblem(modifier: Modifier) = androidx.compose.foundation.Canvas(modifier) {
    val gold = Brush.linearGradient(listOf(Color(0xFFFFF0B8), Color(0xFFE0AC48), Color(0xFFFFF4CF), Color(0xFFC58A2C)), Offset.Zero, Offset(size.width, size.height))
    val c = center; val r = size.minDimension / 2f
    drawCircle(Color(0xFF0C0E13), r)
    drawCircle(gold, r * .9f, style = androidx.compose.ui.graphics.drawscope.Stroke(r * .1f))
    for (k in 0..1) {
        val path = androidx.compose.ui.graphics.Path()
        for (i in 0..2) {
            val a = Math.toRadians(-90.0 + k * 60 + i * 120)
            val x = c.x + r * .62f * kotlin.math.cos(a).toFloat(); val y = c.y + r * .62f * kotlin.math.sin(a).toFloat()
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        path.close(); drawPath(path, gold)
    }
}

@Composable private fun Crimp(m: Modifier) = Box(m.drawBehind {
    val w = 3.dp.toPx(); var x = 0f; var i = 0
    while (x < size.width) { drawRect(if (i % 2 == 0) Color(0xE6D9DDE3) else Color(0xE68C939E), Offset(x, 0f), Size(w, size.height)); x += w; i++ }
})

/** The set's icon in the wrapper gold (masked like the web's pe-booster-icon). */
@Composable
fun SetIcon(code: String, modifier: Modifier, tint: Color = Color(0xFFE9C878)) {
    if (HomeTest.noPictures) return
    val p = heroPainter(SetFacts.icon(code).let(homeArt))
    if (p != null) Image(p, null, modifier, colorFilter = ColorFilter.tint(tint, BlendMode.SrcIn))
}


// ---------------------------------------------------------------- shelves

@Composable
private fun Shelf(title: String, link: String?, onLink: () -> Unit, content: @Composable ColumnScope.() -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
    // A heading never breaks inside a word (fix list C1): at large text the link drops under it instead.
    @OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
    androidx.compose.foundation.layout.FlowRow(Modifier.fillMaxWidth().heightIn(min = 44.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalArrangement = Arrangement.Center) {
        Text(title, style = P.h2, maxLines = 1, softWrap = false, modifier = Modifier.align(Alignment.CenterVertically))
        if (link != null) Box(Modifier.heightIn(min = 44.dp).clickable(onClick = onLink).padding(horizontal = 6.dp), contentAlignment = Alignment.Center) { Text(link, style = P.link, maxLines = 1) }
    }
    content()
}

@Composable
private fun Bar(frac: Float, thin: Boolean = false, modifier: Modifier = Modifier) = Box(modifier.fillMaxWidth().height(if (thin) 5.dp else 8.dp).clip(CircleShape).background(P.Track)) {
    Box(Modifier.fillMaxWidth(frac.coerceIn(0f, 1f)).fillMaxHeight().clip(CircleShape).background(Color(0xFFE2B866)))
}

private val rowShape = RoundedCornerShape(14.dp)
private fun Modifier.rowGlass() = this.clip(rowShape).background(P.RowBg).border(1.dp, P.RowLine, rowShape)

@OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
@Composable
private fun Rewards(r: PlayRules.Reward, column: Boolean = false, ink: Color = P.PageInk) {
    val items = buildList<@Composable () -> Unit> {
        if (r.coins > 0) add { Icon(SiteIcons.Coin, 16.dp); Num(r.coins, 13, ink) }
        r.seals.filter { it.value > 0 }.forEach { (k, v) -> add { Icon(SiteIcons.Seals.getValue(k), 16.dp); Num(v, 13, ink) } }
        if (r.packs > 0) add { Icon(SiteIcons.Pack, 16.dp); Num(r.packs, 13, ink) }
    }
    if (column) FlowRow(horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        items.forEach { Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) { it() } }
    } else Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        items.forEach { Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) { it() } }
        if (r.xp > 0) Text("${r.xp} XP", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = P.PageSoft))
    }
}

// ---------------------------------------------------------------- Today (pd-today)

@Composable
private fun Today(d: PlayHomeData, act: PlayHomeActions) {
    // The log-in calendar left the home page (Randall 3 Nov 20:21Z): the day's reward is a one-time pop-up now.
    Shelf("Today", "Quests", { act.view("quests") }) {
        Quests(d, act)
    }
}

@Composable
private fun Quests(d: PlayHomeData, act: PlayHomeActions) {
    val s = d.state
    val q = remember(d.rules, s, d.day, d.user) { PlayMath.quests(d.rules, s, d.day, d.user) }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        q.daily.forEach { r -> QuestRow(r, PlayMath.questReward(r.quest, s.get("config") as? JsonObject)) { act.claim("daily", r.quest.id) } }
    }
    Text("This week: ${q.weekly.count { it.done }} of ${q.weekly.size} weekly quests done", style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, color = P.Muted), modifier = Modifier.padding(top = 10.dp))
}

/** Test D2: the same 7-day calendar without IntrinsicSize or FlowRow: every cell one fixed height, rewards in rows of [perRow]. */
@Composable
private fun PlainCalendar(d: PlayHomeData) {
    val stamp = (d.state.get("login") as? JsonObject)?.get("stamp").int() ?: 0
    fun items(r: PlayRules.Reward) = buildList<@Composable () -> Unit> {
        if (r.coins > 0) add { Icon(SiteIcons.Coin, 16.dp); Num(r.coins, 13) }
        r.seals.filter { it.value > 0 }.forEach { (k, v) -> add { Icon(SiteIcons.Seals.getValue(k), 16.dp); Num(v, 13) } }
        if (r.packs > 0) add { Icon(SiteIcons.Pack, 16.dp); Num(r.packs, 13) }
    }
    BoxWithConstraints(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
        val cellW = (maxWidth - 36.dp) / 7
        val perRow = maxOf(1, ((cellW - 4.dp) / 30.dp).toInt())
        val lines = d.rules.loginWeek.maxOf { r -> (items(r).size + perRow - 1) / perRow }.coerceAtLeast(1)
        val h = 8.dp + 15.dp + 6.dp + 36.dp * lines + 4.dp * (lines - 1) + 8.dp
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            d.rules.loginWeek.forEachIndexed { i, r ->
                val on = i < stamp; val sh = RoundedCornerShape(Rule.Radius.Button)
                Column(Modifier.weight(1f).height(maxOf(h, 72.dp)).clip(sh)
                    .background(if (on) Brush.verticalGradient(listOf(Color(0xFF2A2116), Color(0xFF17120D))) else Brush.verticalGradient(listOf(Color.White.copy(alpha = .02f), Color.White.copy(alpha = .02f))))
                    .border(1.dp, if (on) Palette.Gold.copy(alpha = .4f) else Color.White.copy(alpha = .07f), sh).padding(vertical = 8.dp, horizontal = 2.dp),
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${i + 1}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp, letterSpacing = .04.em, color = if (on) Color(0xFFF3DFB4) else P.Muted))
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        items(r).chunked(perRow).forEach { row -> Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                            row.forEach { Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) { it() } } } }
                    }
                }
            }
        }
    }
}

/** The 7-day log-in calendar as shipped (equal-height cells via IntrinsicSize.Max, rewards in a FlowRow). */
@Composable
private fun Calendar(d: PlayHomeData) {
    val stamp = (d.state.get("login") as? JsonObject)?.get("stamp").int() ?: 0
    run {
        Row(Modifier.fillMaxWidth().padding(vertical = 8.dp).height(androidx.compose.foundation.layout.IntrinsicSize.Max), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            d.rules.loginWeek.forEachIndexed { i, r ->
                val on = i < stamp; val sh = RoundedCornerShape(Rule.Radius.Button)
                Column(Modifier.weight(1f).fillMaxHeight().heightIn(min = 72.dp).clip(sh)
                    .background(if (on) Brush.verticalGradient(listOf(Color(0xFF2A2116), Color(0xFF17120D))) else Brush.verticalGradient(listOf(Color.White.copy(alpha = .02f), Color.White.copy(alpha = .02f))))
                    .border(1.dp, if (on) Palette.Gold.copy(alpha = .4f) else Color.White.copy(alpha = .07f), sh).padding(vertical = 8.dp, horizontal = 2.dp),
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${i + 1}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp, letterSpacing = .04.em, color = if (on) Color(0xFFF3DFB4) else P.Muted))
                    Rewards(r.copy(xp = 0), column = true, ink = if (on) P.Ink else P.PageInk)
                }
            }
        }
    }
}

@Composable
private fun QuestRow(r: PlayMath.QuestRow, reward: PlayRules.Reward, claim: () -> Unit) {
    Column(Modifier.fillMaxWidth().rowGlass().border(1.dp, if (r.done) Palette.Gold.copy(alpha = .333f) else Color.Transparent, rowShape).let { if (r.claimed) it.then(Modifier) else it }
        .padding(horizontal = 16.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(r.quest.label, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 21.sp, color = P.PageInk.copy(alpha = if (r.claimed) .6f else 1f)), modifier = Modifier.weight(1f).padding(end = 12.dp))
            when { r.claimed -> Text("Claimed", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = P.Muted))
                r.done -> GoldCta("Claim", onClick = claim)
                else -> Rewards(reward) }
        }
        if (!r.done) Row(verticalAlignment = Alignment.CenterVertically) {
            Bar(r.have.toFloat() / r.quest.need, thin = true, modifier = Modifier.weight(1f))
            Text("${r.have} / ${r.quest.need}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = P.PageSoft, fontFeatureSettings = "tnum"), modifier = Modifier.widthIn(min = 72.dp), textAlign = TextAlign.End)
        }
    }
}

// ---------------------------------------------------------------- Achievements (pd-deeds-home)

/** One "almost there" row, from the server's payload or PlayMath. */
internal data class Near(val title: String, val art: String?, val trim: Boolean, val value: Int, val need: Int, val hours: Boolean)

// The server sends JSON null for empty fields (unit, art, title on secrets): Gson's JsonNull is not Kotlin null and
// throws on asString/asInt. 0.3.x read "unit" with ?.asString, so 106 of 107 achievements threw, the Play home
// effect died and the screen stopped drawing (Randall's Fold freeze, isolated 3 Nov by the D4 test). Every read goes
// through these.
private fun com.google.gson.JsonElement?.str(): String? = this?.takeIf { it.isJsonPrimitive }?.asString
private fun com.google.gson.JsonElement?.int(): Int? = this?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }?.asDouble?.toInt()
private fun com.google.gson.JsonElement?.bool(): Boolean = this?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isBoolean }?.asBoolean == true
private fun com.google.gson.JsonElement?.obj(): JsonObject? = this as? JsonObject

internal fun nearFromServerForTest(p: JsonObject) = nearFromServer(p)

internal fun nearFromServer(p: JsonObject): Triple<PlayMath.Totals, List<Near>, Unit> {
    val t = p.get("totals").obj()
    val totals = PlayMath.Totals(t?.get("total").int() ?: 0, t?.get("earned").int() ?: 0, t?.get("ready").int() ?: 0)
    val near = (p.get("achievements") as? com.google.gson.JsonArray)?.mapNotNull { it.obj() }
        ?.filter { !it.get("complete").bool() && !it.get("secret").bool() && !it.get("hidden").bool() && it.get("kind").str() != "honour" }
        ?.mapNotNull { a -> val next = (a.get("steps") as? com.google.gson.JsonArray)?.mapNotNull { it.obj() }?.firstOrNull { !it.get("done").bool() } ?: return@mapNotNull null
            val art = a.get("art").obj()
            Near(a.get("title").str() ?: return@mapNotNull null, art?.get("url").str(), art?.get("trim").bool(), a.get("value").int() ?: 0,
                (next.get("need").int() ?: 1).coerceAtLeast(1), a.get("unit").str() == "h") }
        ?.sortedByDescending { it.value.toDouble() / it.need }?.take(2) ?: emptyList()
    return Triple(totals, near, Unit)
}

@Composable
private fun Deeds(d: PlayHomeData, act: PlayHomeActions) {
    // Off the main thread: the fallback walks every card once per achievement.
    val (t, near) = produceState(PlayMath.Totals(0, 0, 0) to emptyList<Near>(), d.deeds, d.state, d.rules) { value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) {
        // A payload this code can't read falls back to the golden-tested PlayMath, never takes the page down.
        d.deeds?.let { runCatching { nearFromServer(it) }.getOrNull() }?.let { it.first to it.second } ?: run {
        val rows = PlayMath.achievements(d.rules, d.state)
        PlayMath.totals(rows) to PlayMath.almostThere(rows, 2).mapNotNull { r -> r.next?.let { Near(r.a.title,
            "https://api.scryfall.com/cards/named?format=image&version=art_crop&exact=" + java.net.URLEncoder.encode(r.a.art, "UTF-8"), false, r.value, it.need, r.a.unit == "h") } }
    } } }.value
    Shelf("Achievements", if (t.ready > 0) "${t.ready} to claim" else "All achievements", { act.view("deeds") }) {
        Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
            Text("${t.earned}", style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 30.sp, color = if (AppSettings.theme == "light") Site.Text else Color(0xFFF3E3BD)))
            Text("of ${t.total} earned", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, color = P.PageFaint), modifier = Modifier.padding(bottom = 3.dp))
        }
        Bar(if (t.total > 0) t.earned.toFloat() / t.total else 0f, modifier = Modifier.padding(vertical = 6.dp))
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            near.forEach { r ->
                Row(Modifier.fillMaxWidth().rowGlass().clickable { act.view("deeds") }.padding(start = 6.dp, end = 12.dp, top = 6.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    // trim: zoom about 116 % around (50 %, 45 %) so no frame line or corner shows; never letterbox.
                    Box(Modifier.size(72.dp, 50.dp).clip(RoundedCornerShape(10.dp))) {
                        Art(r.art, Modifier.matchParentSize().let { if (r.trim) it.scale(1.16f) else it }, BiasAlignment(0f, -.1f))
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(r.title, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = P.PageInk))
                        Bar(r.value.toFloat() / r.need, thin = true)
                        Text(if (r.hours) "${r.value / 60} / ${r.need / 60} h" else "${"%,d".format(r.value)} / ${"%,d".format(r.need)}",
                            style = TextStyle(fontFamily = P.Sans, fontSize = 13.sp, color = P.Muted, fontFeatureSettings = "tnum"))
                    }
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Your packs + the Forge

@Composable
private fun Packs(s: JsonObject, act: PlayHomeActions) {
    val groups = remember(s) { (s.get("packs") as? JsonArray)?.mapNotNull { it as? JsonObject }?.groupBy { it.get("set").str() ?: "" } ?: emptyMap() }
    val names = remember(s) { buildMap { (s.get("shop") as? JsonArray)?.forEach { o -> (o as? JsonObject)?.let { put(it["code"].str() ?: "", it["name"].str() ?: "") } }
        (s.get("rewardSet") as? JsonObject)?.let { put(it["code"].str() ?: "", it["name"].str() ?: "") } } }
    Shelf("Your packs", "All packs", { act.view("packs") }) {
        if (groups.isEmpty()) Text("Every pack is open. Story battles and the Merchant give more.", style = TextStyle(fontFamily = P.Sans, fontSize = 15.sp, lineHeight = 22.sp, color = P.PageFaint), modifier = Modifier.padding(top = 8.dp))
        else PackGrid(groups.entries.take(6).toList()) { (code, list) ->
            Box(Modifier.padActs(PadActs(a = "Open")).clickable { act.openPack(list.first()["id"].str() ?: "") }) {
                Booster(code, names[code])
                Box(Modifier.align(Alignment.TopEnd).offset(6.dp, (-6).dp).size(28.dp).clip(CircleShape).background(P.Gold), contentAlignment = Alignment.Center) { Num(list.size, 13).let { } ; Text("${list.size}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = P.CtaInk)) }
            }
        }
    }
}

@Composable
private fun <T> PackGrid(items: List<T>, cell: @Composable (T) -> Unit) = BoxWithConstraints(Modifier.fillMaxWidth().padding(top = 8.dp)) {
    val cols = maxOf(2, ((maxWidth + 12.dp) / (150.dp + 12.dp)).toInt())
    val shown = if (maxWidth < 560.dp) items.take(4) else items
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        shown.chunked(cols).forEach { row -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            row.forEach { Box(Modifier.weight(1f)) { cell(it) } }; repeat(cols - row.size) { Spacer(Modifier.weight(1f)) }
        } }
    }
}

private val SEAL_NAME = mapOf("c" to "Common", "u" to "Uncommon", "r" to "Rare", "m" to "Mythic")
private val FORGE_FROM = mapOf("u" to "c", "r" to "u", "m" to "r")

/** Matches play-econ-rules: zero falls back to the legacy mythic rate or three, with a two-seal minimum. */
internal fun forgeRatio(config: JsonObject?, to: String): Int {
    fun rate(value: com.google.gson.JsonElement?) = value?.takeIf { it.isJsonPrimitive }?.asString?.toIntOrNull()?.takeIf { it != 0 }
    val configured = rate((config?.get("forge") as? JsonObject)?.get(to))
    val legacy = if (to == "m") rate(config?.get("meltRareToMythic")) else null
    return maxOf(2, configured ?: legacy ?: 3)
}

@Composable
internal fun Forge(s: JsonObject, act: PlayHomeActions) {
    val w = s.get("wallet") as? JsonObject ?: JsonObject()
    fun have(k: String) = w.get("seal_$k").int() ?: 0
    val busy by dev.cardstashy.nativeplay.play.Progress.busy.collectAsState()
    fun ratio(to: String) = forgeRatio(s.get("config") as? JsonObject, to)
    val shape = RoundedCornerShape(22.dp)
    Box(Modifier.fillMaxWidth().testShadow(24.dp, shape).clip(shape).background(Brush.verticalGradient(listOf(Color(0xFF1B1611), Color(0xFF120E0B), Color(0xFF2A1A10)))).border(1.dp, Palette.Gold.copy(alpha = .333f), shape)) {
        Art("https://api.scryfall.com/cards/named?format=image&version=art_crop&exact=Great+Furnace", Modifier.matchParentSize().let { it }, Alignment.Center)
        Box(Modifier.matchParentSize().background(Color(0xE6140F0B)))
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(.6f to Color.Transparent, 1f to Color(0x55B4501E))))
        BoxWithConstraints {
        val scale = LocalDensity.current.fontScale.coerceAtLeast(1f)
        val narrow = maxWidth < 520.dp * scale
        val stackActions = maxWidth < 360.dp * scale
        Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            val purse = @Composable {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    for (k in listOf("c", "u", "r", "m")) Column(Modifier.widthIn(min = 44.dp).clip(RoundedCornerShape(Rule.Radius.Button)).background(Color(0x66000000)).border(1.dp, Color.White.copy(alpha = .08f), RoundedCornerShape(Rule.Radius.Button)).padding(horizontal = 8.dp, vertical = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) { Icon(SiteIcons.Seals.getValue(k), 22.dp); Num(have(k)) }
                }
            }
            val headText = @Composable { m: Modifier -> Column(m, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("The Forge", style = P.h2.copy(fontSize = 24.sp, color = Color(0xFFF3DFB4)))
                Text(if (FORGE_FROM.keys.all { ratio(it) == 3 }) "Three seals strike one of the next rarity." else "Trade seals for one of the next rarity.", style = TextStyle(fontFamily = P.Sans, fontSize = 15.sp, lineHeight = 21.sp, color = Color(0xFFDFD6C6)))
            } }
            if (narrow) { headText(Modifier); purse() } else Row(verticalAlignment = Alignment.Top) { headText(Modifier.weight(1f).padding(end = 12.dp)); purse() }
            for (to in listOf("u", "r", "m")) {
                val from = FORGE_FROM.getValue(to); val r = ratio(to); val h = have(from); val can = minOf(10, h / r); val lit = if (can > 0) r else h % r
                val sh = RoundedCornerShape(16.dp)
                val seals = @Composable {
                    if (r <= 4) Row(horizontalArrangement = Arrangement.spacedBy((-4).dp)) { repeat(r) { i -> Icon(SiteIcons.Seals.getValue(from), 18.dp, if (i < lit) null else Color(0xFF3A3632)) } }
                    else Row(verticalAlignment = Alignment.CenterVertically) { Num(r); Icon(SiteIcons.Seals.getValue(from), 18.dp) }
                    Text("→", style = TextStyle(fontSize = 18.sp, color = if (can > 0) P.Gold else Color(0xFF55504A)))
                    Icon(SiteIcons.Seals.getValue(to), 30.dp, if (can > 0) null else Color(0xFF8A8A8A))
                }
                val text = @Composable { m: Modifier -> Column(m) {
                    Text("${SEAL_NAME[to]} Seal", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = P.Ink))
                    Text(if (can > 0) "$can ready to forge" else "${r - h} more ${SEAL_NAME[from]!!.lowercase()} needed", style = TextStyle(fontFamily = P.Sans, fontSize = 13.sp, color = Color(0xFFC9C2B6)))
                } }
                val acts = @Composable {
                    GoldCta("Forge", enabled = can > 0 && busy.isEmpty(), radius = 22.dp) { act.forge(to, 1) }
                    if (can > 1) Box(Modifier.heightIn(min = 44.dp).clickable(enabled = busy.isEmpty()) { act.forge(to, can) }.padding(start = 12.dp), contentAlignment = Alignment.Center) { Text("All $can", style = P.link.copy(color = P.Gold)) }
                }
                val box = Modifier.fillMaxWidth().clip(sh).background(if (can > 0) Brush.horizontalGradient(listOf(Color(0xFF2A1D10), Color(0xFF1A120B))) else Brush.horizontalGradient(listOf(Color(0xCC0E0B09), Color(0xCC0E0B09))))
                    .border(1.dp, if (can > 0) Palette.Gold.copy(alpha = .533f) else Color.White.copy(alpha = .08f), sh).padding(horizontal = 14.dp, vertical = 12.dp)
                if (stackActions) Column(box, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) { seals() }
                    text(Modifier)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) { acts() }
                } else if (narrow) Column(box, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) { seals(); Spacer(Modifier.weight(1f)); acts() }
                    text(Modifier)
                } else Row(box, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) { seals(); text(Modifier.weight(1f)); acts() }
            }
        } }
    }
}

// ---------------------------------------------------------------- Your decks + Your collection

private val BASICS = setOf("Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes")
private fun deckSize(format: String) = when (format.lowercase()) { "commander", "edh" -> 100; "brawl" -> 60; "standard brawl" -> 60; else -> 60 }

@Composable
private fun Decks(s: JsonObject, wide: Boolean, act: PlayHomeActions, lens: LensHost? = null) {
    val decks = (s.get("decks") as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()
    Shelf("Your decks", "All decks", { act.view("decks") }) {
        val tiles = buildList<@Composable (Modifier) -> Unit> {
            add { m -> DeckTile(BUILD_ART, "Build a deck", "From the cards you own", lens?.let { m.dualLens(it, null) } ?: m, cinzel = true) { act.view("finder") } }
            decks.take(3).forEach { d ->
                val cards = (d.get("cards") as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()
                val count = cards.sumOf { it.get("qty").int() ?: 0 }
                val lead = cards.firstOrNull { (it.get("name").str() ?: "") !in BASICS }?.get("name").str()
                val fmt = d.get("format").str()?.ifBlank { null } ?: "Standard"
                add { m -> DeckTile(lead?.let { "https://api.scryfall.com/cards/named?format=image&version=art_crop&exact=" + java.net.URLEncoder.encode(it, "UTF-8") },
                    d.get("name").str()?.ifBlank { null } ?: "Untitled deck", "$fmt · $count/${deckSize(fmt)} cards", lens?.let { m.dualLens(it, "deck:" + (d["id"].str() ?: "")) } ?: m) { act.deck(d["id"].str() ?: "") } }
            }
        }
        Column(Modifier.padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            tiles.chunked(if (wide) 2 else 1).forEach { row -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                row.forEach { it(Modifier.weight(1f)) }; if (wide && row.size == 1) Spacer(Modifier.weight(1f)) } }
        }
    }
}

@Composable
private fun DeckTile(art: String?, name: String, meta: String, modifier: Modifier, cinzel: Boolean = false, onClick: () -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    Box(modifier.height(136.dp).testShadow(14.dp, shape).clip(shape).background(Color(0xFF15171C)).border(1.dp, Felt.Track, shape).clickable(onClick = onClick)) {
        Art(art, Modifier.matchParentSize(), BiasAlignment(0f, -.4f))
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(.35f to Color.Transparent, 1f to Color(0xE60B0C10))))
        Column(Modifier.align(Alignment.BottomStart).padding(16.dp)) {
            Text(name, style = if (cinzel) TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 20.sp, color = P.Ink, shadow = P.shadow) else TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = P.Ink, shadow = P.shadow))
            Text(meta, style = TextStyle(fontFamily = P.Sans, fontSize = 13.sp, color = Color(0xFFC9CED6)))
        }
    }
}

/**
 * The Trunk shelf: your game cards from packs and rewards. It said "Your collection", which is the paper-card tracker's name, so
 * 1,485 here and 28 there read as one count gone wrong (Randall 11 Nov). The two are separate on purpose (app.js 291-292).
 */
@Composable
internal fun Collection(s: JsonObject, act: PlayHomeActions) {
    val facts: Map<String, SetFacts.Set> = SetFacts.sets.collectAsState().value
    val owned = produceState(emptyMap<String, Int>(), s) { value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Default) { LinkedHashMap<String, Int>().also { owned ->
        (s.get("cards") as? JsonArray)?.forEach { c -> ((c as? JsonObject)?.get("s") as? JsonArray)?.forEach { it.str()?.let { k -> owned[k] = (owned[k] ?: 0) + 1 } } }
        (s.get("rewardSet") as? JsonObject)?.get("code").str()?.let { owned.putIfAbsent(it, 0) } } } }.value
    val rows = owned.map { (code, have) -> val f = facts[code]; Triple(code, f, have) }
        .sortedWith(compareByDescending<Triple<String, SetFacts.Set?, Int>> { it.second?.released ?: "" }.thenBy { it.second?.name ?: it.first }).take(4)
    val total = (s.get("cards") as? JsonArray)?.size() ?: 0
    Shelf("Trunk", "${"%,d".format(total)} cards", { act.view("collection") }) {
        if (rows.isEmpty()) Text("Open a pack and your first set starts filling in.", style = TextStyle(fontFamily = P.Sans, fontSize = 15.sp, color = P.PageFaint))
        Column(Modifier.padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            rows.forEach { (code, f, have) ->
                val pct = f?.total?.takeIf { it > 0 }?.let { have.toFloat() / it } ?: 0f
                Column(Modifier.fillMaxWidth().rowGlass().clickable { act.set(code) }.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                        Box(Modifier.size(56.dp).clip(RoundedCornerShape(Rule.Radius.Button)).background(Rule.Color.Glass), contentAlignment = Alignment.Center) { SetIcon(code, Modifier.size(34.dp), Color(0xFFE6E8EC)) }
                        Column(Modifier.weight(1f)) {
                            Text(f?.name ?: code.uppercase(), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = P.PageInk))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(code.uppercase(), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = P.Gold),
                                    modifier = Modifier.border(1.dp, Palette.Gold.copy(alpha = .267f), RoundedCornerShape(6.dp)).padding(horizontal = 6.dp, vertical = 2.dp))
                                Text(f?.released?.take(4) ?: "", style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = P.Muted))
                            }
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(f?.total?.let { "%,d".format(it) } ?: "", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = P.PageInk))
                            Text("cards", style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = P.Muted))
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("$have / ${f?.total ?: "?"} unique cards owned", style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = P.Muted), modifier = Modifier.weight(1f))
                        Text("${(pct * 100).toInt()}%", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = P.PageSoft))
                    }
                    Bar(pct, thin = true)
                }
            }
        }
    }
}

// ---------------------------------------------------------------- Merchant (pe-home-shop)

@Composable
private fun Merchant(s: JsonObject, act: PlayHomeActions) {
    val price = (s.get("config") as? JsonObject)?.get("packPrice").int() ?: 500
    val coins = (s.get("wallet") as? JsonObject)?.get("coins").int() ?: 0
    val shop = (s.get("shop") as? JsonArray)!!.mapNotNull { it as? JsonObject }.take(12)
    Shelf("Merchant", "Every set", { act.view("shop") }) {
        PackGrid(shop) { o ->
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Booster(o["code"].str() ?: "", o["name"].str() ?: "")
                GoldCta("%,d".format(price), Modifier.fillMaxWidth(), enabled = coins >= price, muted = true, radius = 12.dp, leading = { Icon(SiteIcons.Coin, 16.dp) }) { act.buy(o["code"].str() ?: "") }
            }
        }
    }
}

// ---------------------------------------------------------------- Sideways dashboard (phones and gaming handhelds)

/**
 * Held sideways on a phone or a handheld like the AYN Thor (Randall 4 Nov 17:48Z: "feels like a real game", borrowing from his
 * dashboard mockup): the Story banner, the four modes in one row and quick tiles in place of the bottom bar on the left; a
 * glass side column with the mastery level, the Trunk and a featured pack on the right. Same data and actions as the tall page.
 */
@Composable
private fun Dashboard(d: PlayHomeData, act: PlayHomeActions, purse: PlayMath.Purse, level: PlayMath.Level, top: Dp, height: Dp, lens: LensHost) {
    val s = d.state
    Row(Modifier.fillMaxSize().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        LazyColumn(Modifier.weight(1f).fillMaxHeight().testTag("playHome"), contentPadding = PaddingValues(top = top, bottom = 24.dp + padBarSpace()), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item("story") { Probe("story") { Box(Modifier.dualLens(lens, "story")) { StoryBanner(d, act) } } }
            item("modes") { Probe("modes") { Modes(true, act, (height - top - 160.dp).coerceIn(150.dp, 220.dp), lens) } }
            item("tiles") { Box(Modifier.dualLens(lens, null)) { QuickTiles(act) } }
            // With a bottom screen up, today's quests, deeds and packs live there (PlayHomeBottom), not twice.
            if (!DualScreen.active) {
                item("today") { Probe("today") { Today(d, act) } }
                item("deeds") { Probe("deeds") { Deeds(d, act) } }
                item("packs") { Duo(false, { Probe("packs") { Packs(s, act) } }, { Probe("forge") { Forge(s, act) } }) }
            }
            item("decks") { Probe("decks") { Decks(s, true, act, lens) } }
        }
        LazyColumn(Modifier.width(248.dp).fillMaxHeight(), contentPadding = PaddingValues(top = top, bottom = 24.dp + padBarSpace()), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            // The mastery level lives in the bottom screen's den while it is up.
            if (!DualScreen.active) item("me") { LevelCard(level) }
            item("featured") { (s.get("shop") as? JsonArray)?.firstOrNull()?.obj()?.let { o -> Box(Modifier.dualLens(lens, "shop:" + (o["code"].str() ?: ""))) { FeaturedPack(s, o, act) } } }
            item("collection") { Probe("collection") { Box(Modifier.dualLens(lens, null)) { Collection(s, act) } } }
        }
    }
}

/**
 * Play Home's bottom screen: one showcase case that follows the ring (plan "The Showcase", Randall 9 Nov). By default the den
 * (your mastery, today's quests, deeds, packs and seals, which leave the top screen); on the Story banner the next battle;
 * on Quick Play your last results; on a deck its box; on the Merchant's pack what buying it leaves you. The purse rides in the plaque.
 */
@Composable
private fun PlayHomeBottom(d: PlayHomeData, act: PlayHomeActions, lens: LensHost, purse: PlayMath.Purse, level: PlayMath.Level) {
    val s = d.state
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val wallet = @Composable { PurseRow(purse, onCoins = { act.view("shop") }, onSeals = { act.view("forge") }, onPacks = { act.view("packs") }) }
    val actData by produceState(StoryActs.cached(d.story.act), d.story.act) { value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { StoryActs.load(ctx, d.story.act) } }
    val history = remember(d.user) { runCatching { dev.cardstashy.nativeplay.play.MatchRecord.history(ctx, d.user.ifBlank { null }) }.getOrDefault(emptyList()) }
    ShowcaseLens(lens.key) { k ->
        val deck = k?.removePrefix("deck:")?.takeIf { k.startsWith("deck:") }?.let { id -> (s.get("decks") as? JsonArray)?.mapNotNull { it as? JsonObject }?.firstOrNull { it["id"].str() == id } }
        val offer = k?.removePrefix("shop:")?.takeIf { k.startsWith("shop:") }?.let { c -> (s.get("shop") as? JsonArray)?.mapNotNull { it as? JsonObject }?.firstOrNull { it["code"].str() == c } }
        val quick = history.filter { it["playStyle"].str() == "quick" }
        when {
            k == "story" -> ActCase(d, act, actData, wallet)
            k == "quick" && quick.isNotEmpty() -> QuickCase(quick, act, wallet)
            deck != null -> DeckCase(deck, history, act, wallet)
            offer != null -> OfferCase(s, offer, act, wallet)
            else -> DenCase(d, act, level, wallet)
        }
    }
}

/** The story acts' battle files from the app's own copy (the same files the Story page reads), parsed once each. */
internal object StoryActs {
    private val acts = java.util.concurrent.ConcurrentHashMap<Int, JsonObject>()
    fun cached(n: Int): JsonObject? = acts[n]
    fun load(ctx: android.content.Context, n: Int): JsonObject? = acts[n] ?: runCatching {
        com.google.gson.JsonParser.parseString(ctx.assets.open("story/act-$n.json").use { String(it.readBytes()) }) as? JsonObject }.getOrNull()?.also { acts[n] = it }
}

private fun cropUrl(name: String) = "https://api.scryfall.com/cards/named?format=image&version=art_crop&exact=" + java.net.URLEncoder.encode(name, "UTF-8")

/** The den: the act's art with its epigraph; your mastery, today's quests, deeds, packs waiting and your seals. */
@Composable
private fun DenCase(d: PlayHomeData, act: PlayHomeActions, level: PlayMath.Level, wallet: @Composable () -> Unit) {
    val s = d.state
    val a = d.rules.acts.firstOrNull { it.act == d.story.act } ?: d.rules.acts.first()
    val groups = remember(s) { (s.get("packs") as? JsonArray)?.mapNotNull { it as? JsonObject }?.groupBy { it.get("set").str() ?: "" }?.filterKeys { it.isNotEmpty() } ?: emptyMap() }
    val w = s.get("wallet") as? JsonObject ?: JsonObject()
    // The act's art and line live on the top screen's Story banner, so the den shows only you: no picture repeated across the gap
    // (Randall 9 Nov: "very redundant, we have a dual screen, it must know and adjust"). Quests sit under Achievements, so one button
    // opens both; the first button is a smart Continue that picks up what you were doing.
    val waiting = groups.values.sumOf { it.size }
    val cont = when {
        // V8: three equal pills, words whole ("Packs", "Achievements", "The Forge") down to the Thor's and the Duo's bottom widths.
        waiting > 0 -> CaseButton(null, "Packs · $waiting", gold = true) { act.view("packs") }
        !d.story.done -> CaseButton(null, (if (d.story.won > 0) "Continue Act " else "Begin Act ") + a.act, gold = true) { act.story() }
        else -> CaseButton("X", "Quick Play", gold = true) { act.mode("quick") }
    }
    ShowcaseCase("Your den · Mastery", "Level ${level.level}", trailing = wallet,
        buttons = listOf(cont, CaseButton(null, "Achievements") { act.view("deeds") }, CaseButton(null, "The Forge") { act.view("forge") })) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Bar(level.into.toFloat() / level.need.coerceAtLeast(1))
            Text("%,d / %,d XP to level %d".format(level.into, level.need, level.level + 1), style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, color = P.Muted))
        }
        // Hand brief 6: the daily and the weekly side by side, and the deck with Change deck (the classic home keeps today's list).
        if (HomeTest.classic) { CaseLabel("Today"); Quests(d, act) } else DenQuests(d, act)
        // Packs waiting and Seals share one short row (labels inline, small pack covers), so on the Thor's bottom screen the den ends
        // on a whole row above the buttons instead of cutting a row of tall covers in half (review of 2bf25b7a).
        Row(Modifier.fillMaxWidth().heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            if (groups.isNotEmpty()) {
                CaseLabel("Packs waiting")
                Row(Modifier.weight(1f).horizontalScroll(androidx.compose.foundation.rememberScrollState()).padding(top = 5.dp, end = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    groups.entries.take(8).forEach { (code, list) ->
                        Box(Modifier.width(22.dp).clickable { act.openPack(list.first()["id"].str() ?: "") }) {
                            Booster(code, null, Modifier.fillMaxWidth(), mini = true)
                            Box(Modifier.align(Alignment.TopEnd).offset(6.dp, (-6).dp).size(18.dp).clip(CircleShape).background(P.Gold), contentAlignment = Alignment.Center) {
                                Text("${list.size}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp, color = P.CtaInk)) }
                        }
                    }
                }
            } else Spacer(Modifier.weight(1f))
            CaseLabel("Seals")
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                for (k2 in listOf("c", "u", "r", "m")) Row(Modifier.clip(RoundedCornerShape(Rule.Radius.Button)).background(Color(0x66000000)).border(1.dp, Color.White.copy(alpha = .08f), RoundedCornerShape(Rule.Radius.Button))
                    .padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    Icon(SiteIcons.Seals.getValue(k2), 18.dp); Num(w.get("seal_$k2").int() ?: 0, 14)
                }
            }
        }
    }
}

/** The Story banner's case: the next battle (villain, what they play, what it teaches, the prize booster). Act cleared: the act's line. */
@Composable
private fun ActCase(d: PlayHomeData, act: PlayHomeActions, data: JsonObject?, wallet: (@Composable () -> Unit)?) {
    val a = d.rules.acts.firstOrNull { it.act == d.story.act } ?: d.rules.acts.first()
    val battles = data?.getAsJsonArray("battles")?.mapNotNull { it as? JsonObject }?.filter { it["secret"]?.takeIf { e -> e.isJsonPrimitive }?.asBoolean != true }?.sortedBy { it["slot"].int() ?: 99 }.orEmpty()
    val next = if (d.story.done) null else battles.getOrNull(d.story.won)
    val cta = if (d.story.done) "Replay" else if (d.story.won > 0) "Continue" else "Begin"
    val buttons = listOf(CaseButton("A", cta, gold = true) { act.story() })
    if (next == null) {
        ShowcaseCase("Story · Act ${a.act}", if (d.story.done) "Act cleared" else a.name, trailing = wallet, buttons = buttons,
            hero = { Art(a.art, Modifier.matchParentSize(), BiasAlignment(0f, -.3f)) }) {
            if (a.line.isNotBlank()) Text(a.line, style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.SemiBold, fontSize = 17.sp, lineHeight = 24.sp, color = Color(0xFFFBF3DF)))
            CaseFact("Era", a.years)
        }
        return
    }
    BattleCase(a, next, data, "Act ${a.act} · Battle ${d.story.won + 1} of ${a.battles}", buttons, wallet)
}

/** One battle in a case: the villain's portrait with the prize booster in its corner, the blurb, what they play, what it teaches. */
@Composable
private fun BattleCase(a: PlayRules.Act, next: JsonObject, data: JsonObject?, eyebrow: String, buttons: List<CaseButton>, wallet: (@Composable () -> Unit)?) {
    val villain = next.getAsJsonObject("villain")
    val who = villain?.get("who").str()
    val face = who?.let { data?.getAsJsonObject("cast")?.getAsJsonObject(it) }
    val reward = next["rewardSet"].str()
    ShowcaseCase(eyebrow, next["title"].str() ?: "", trailing = wallet, buttons = buttons, heroWeight = .36f,
        hero = {
            Art(face?.getAsJsonObject("portrait")?.get("crop").str(), Modifier.matchParentSize(), BiasAlignment(0f, -.3f))
            Box(Modifier.matchParentSize().background(Brush.verticalGradient(.45f to Color.Transparent, 1f to Color(0xF2090B10))))
            Column(Modifier.align(Alignment.BottomStart).padding(14.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(face?.get("name").str() ?: "", style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = Color(0xFFFBF3DF), shadow = P.shadow))
                face?.get("title").str()?.let { Text(it, style = TextStyle(fontFamily = P.Sans, fontSize = 13.sp, color = P.GoldSoft)) }
            }
            // The prize they guard: the booster this battle gives, leaning in the portrait's corner.
            if (reward != null) Column(Modifier.align(Alignment.TopEnd).padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Booster(reward, null, Modifier.width(46.dp).rotate(6f), mini = true)
            }
        }) {
        next["blurb"].str()?.let { Text(it, style = TextStyle(fontFamily = P.Sans, fontSize = 15.sp, lineHeight = 21.sp, color = Color(0xFFEDE7DA))) }
        Row(horizontalArrangement = Arrangement.spacedBy(22.dp)) {
            villain?.getAsJsonObject("deck")?.get("name").str()?.let { CaseFact("They play", it) }
            next["difficulty"].str()?.let { CaseFact("Difficulty", it) }
        }
        val teaches = next.getAsJsonArray("teaches")?.mapNotNull { it.str() }.orEmpty()
        if (teaches.isNotEmpty()) CaseFact("You'll learn", teaches.joinToString(" · "))
        if (reward != null) CaseFact("Prize", "A ${a.packs.firstOrNull { it.first == reward }?.second ?: reward.uppercase()} booster")
    }
}

/**
 * The Story pages' bottom screen (wave 2). On the road: the act under the ring (its line, era, battles won, stars, the era's boosters).
 * On an act: that act by default, and the battle under the ring. A = the battle you are on (or the act you are in). The purse rides in the plaque.
 */
@Composable
internal fun StoryBottom(a: PlayRules.Act, data: JsonObject?, p: dev.cardstashy.nativeplay.play.StoryLogic.Progress, lensKey: String?, here: Boolean,
                         cta: CaseButton?, onBattle: ((String) -> Unit)?, wallet: @Composable () -> Unit) {
    val L = dev.cardstashy.nativeplay.play.StoryLogic
    val battle = lensKey?.removePrefix("battle:")?.takeIf { lensKey.startsWith("battle:") }?.let { id -> data?.getAsJsonArray("battles")?.mapNotNull { it as? JsonObject }?.firstOrNull { it["id"].str() == id } }
    if (battle != null && onBattle != null) {
        val id = battle["id"].str() ?: ""
        val slot = battle["slot"].int() ?: 0
        val secret = battle["secret"]?.takeIf { it.isJsonPrimitive }?.asBoolean == true
        val done = L.battleCleared(p, id)
        val ahead = !secret && slot > L.currentBattle(p, a.act)
        val eyebrow = "Act ${a.act} · " + when { secret -> "Secret battle"; slot >= 8 -> "The boss"; else -> "Battle $slot of ${a.battles}" }
        val buttons = if (ahead) emptyList() else listOf(CaseButton("A", if (done) "Replay" else "Duel", gold = true) { onBattle(id) })
        BattleCase(a, battle, data, eyebrow, buttons, wallet)
        return
    }
    val won = L.actWon(p, a.act); val stars = L.actStars(p, a.act)
    ShowcaseCase("Story · Act ${a.act}", a.name, trailing = wallet, buttons = listOfNotNull(cta), heroWeight = .4f, scroll = false,
        hero = {
            Art(a.art, Modifier.matchParentSize(), BiasAlignment(0f, -.3f))
            Box(Modifier.matchParentSize().background(Brush.verticalGradient(.4f to Color.Transparent, 1f to Color(0xF2090B10))))
            if (a.line.isNotBlank()) Text(a.line, Modifier.align(Alignment.BottomStart).padding(14.dp),
                style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, lineHeight = 20.sp, color = Color(0xFFFBF3DF), shadow = P.shadow), maxLines = 6, overflow = TextOverflow.Ellipsis)
        }) {
        Row(horizontalArrangement = Arrangement.spacedBy(22.dp)) {
            CaseFact("Era", a.years)
            CaseFact("Battles won", "$won of ${a.battles}")
            CaseFact("Stars", "$stars of ${a.battles * 5}")
        }
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) { Bar(won.toFloat() / a.battles.coerceAtLeast(1)) }
        if (a.packs.isNotEmpty()) {
            CaseLabel(if (here) "Boosters this act gives" else "The era's boosters")
            // U14c: the packs take the room left above the case's buttons and shrink to fit it, so their names are never cut under Begin.
            BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
            val packW = minOf(70.dp, (maxHeight - 38.dp) * (5f / 8.2f)).coerceAtLeast(32.dp)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.horizontalScroll(androidx.compose.foundation.rememberScrollState())) {
                a.packs.take(6).forEach { (code, name) ->
                    Column(Modifier.width(packW), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Booster(code, null, Modifier.fillMaxWidth(), mini = true)
                        Text(name, style = TextStyle(fontFamily = P.Sans, fontSize = 11.sp, color = P.Muted), maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            }
        }
    }
}

/** Quick Play's case: your last five results there, newest first. Only shown once there is a history. */
@Composable
private fun QuickCase(rows: List<JsonObject>, act: PlayHomeActions, wallet: @Composable () -> Unit) {
    val last = rows.takeLast(5).reversed()
    val wins = rows.count { it["outcome"].str() == "win" }; val losses = rows.count { it["outcome"].str() == "loss" }
    ShowcaseCase("Quick Play · $wins–$losses", "Your last ${last.size} matches", trailing = wallet, buttons = listOf(CaseButton("A", "Play", gold = true) { act.mode("quick") })) {
        last.forEach { r ->
            val o = r["outcome"].str() ?: ""
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color.White.copy(alpha = .07f)).padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(30.dp).clip(CircleShape).background(when (o) { "win" -> P.Gold; "loss" -> Color(0xFF6B3A36); else -> Color(0xFF3A3D46) }), contentAlignment = Alignment.Center) {
                    Text(o.take(1).uppercase(), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = if (o == "win") P.CtaInk else P.Ink)) }
                Column(Modifier.weight(1f)) {
                    Text((r.getAsJsonObject("deck")?.get("name").str() ?: "").ifBlank { "Your deck" }, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = P.Ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
                    val opp = r.getAsJsonObject("opponent")?.get("name").str()?.ifBlank { null }
                    val turns = r["turns"].int()?.takeIf { it > 0 }
                    Text(listOfNotNull(opp?.let { "vs $it" }, turns?.let { "$it turns" }).joinToString(" · "), style = TextStyle(fontFamily = P.Sans, fontSize = 13.sp, color = P.Muted), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

/** A deck tile's case: its lead card large, the cards it leans on and how it has done. */
@Composable
private fun DeckCase(deck: JsonObject, history: List<JsonObject>, act: PlayHomeActions, wallet: @Composable () -> Unit) =
    DeckBoxCase(deck, null, history, listOf(CaseButton("A", "Open deck", gold = true) { act.deck(deck["id"].str() ?: "") }), wallet)

/**
 * A deck's box in the case: its lead card, how full it is, how much of it is in your Trunk and how many cards still need stamping
 * (when [owned] is known), your record with it, the cards it leans on and who you last played. Shared by Play Home and Decks.
 */
@Composable
internal fun DeckBoxCase(deck: JsonObject, owned: Map<String, Int>?, history: List<JsonObject>, buttons: List<CaseButton>, wallet: @Composable () -> Unit = {}) {
    val cards = (deck.get("cards") as? JsonArray)?.mapNotNull { it as? JsonObject }?.filter { it.get("board").str() != "side" } ?: emptyList()
    val count = cards.sumOf { it.get("qty").int() ?: 0 }
    val fmt = deck.get("format").str()?.ifBlank { null } ?: "Standard"
    val lead = cards.firstOrNull { (it.get("name").str() ?: "") !in BASICS }?.get("name").str()
    val cover = dev.cardstashy.nativeplay.account.Decks.pickedCover(deck.get("id").str()) ?: dev.cardstashy.nativeplay.play.Decks.cover(deck).ifBlank { null } ?: lead?.let(::cropUrl)
    val key = dev.cardstashy.nativeplay.play.MatchRecord.deckRecordKey(deck)
    val mine = history.filter { it.getAsJsonObject("deck")?.get("key").str() == key }
    val w = mine.count { it["outcome"].str() == "win" }; val l = mine.count { it["outcome"].str() == "loss" }
    val top = cards.filter { (it.get("name").str() ?: "") !in BASICS }.sortedByDescending { it.get("qty").int() ?: 0 }.take(6)
    val tile = owned?.let { dev.cardstashy.nativeplay.play.Decks.tile(deck, it) }
    ShowcaseCase("Deck · $fmt", deck.get("name").str()?.ifBlank { null } ?: "Untitled deck", trailing = wallet, heroWeight = .34f, buttons = buttons,
        // No empty frames: a deck with no cover and no lead card gives its width to the facts.
        hero = if (cover == null) null else ({ Art(cover, Modifier.matchParentSize(), BiasAlignment(0f, -.3f)) })) {
        Row(horizontalArrangement = Arrangement.spacedBy(26.dp)) {
            CaseFact("Cards", "$count / ${tile?.size ?: deckSize(fmt)}")
            if (tile != null) CaseFact("In your Trunk", "${Math.round(tile.share * 100)}%")
            if (mine.isNotEmpty()) CaseFact("Record", "$w–$l")
        }
        if (tile != null) {
            Bar(tile.share.toFloat())
            Text(if (tile.missing > 0) "${tile.missing} card${if (tile.missing == 1) "" else "s"} to stamp with seals" else "Every card is in your Trunk. Ready to play.",
                style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, color = P.Muted))
        }
        if (top.isNotEmpty()) {
            CaseLabel("It leans on")
            top.forEach { c -> Text("${c.get("qty").int() ?: 1}×  ${c.get("name").str()}", style = TextStyle(fontFamily = P.Sans, fontSize = 15.sp, color = Color(0xFFE4DFD3)), maxLines = 1, overflow = TextOverflow.Ellipsis) }
        }
        mine.lastOrNull()?.getAsJsonObject("opponent")?.get("name").str()?.ifBlank { null }?.let { CaseFact("Last played against", it) }
    }
}

/** The Merchant's pack: what it costs, what you'd have left and how many of it already wait to be opened. */
@Composable
private fun OfferCase(s: JsonObject, o: JsonObject, act: PlayHomeActions, wallet: @Composable () -> Unit) {
    val price = (s.get("config") as? JsonObject)?.get("packPrice").int() ?: 500
    val coins = (s.get("wallet") as? JsonObject)?.get("coins").int() ?: 0
    val code = o["code"].str() ?: return
    val waiting = (s.get("packs") as? JsonArray)?.count { (it as? JsonObject)?.get("set").str() == code } ?: 0
    ShowcaseCase("Pack · The Merchant", o["name"].str() ?: code.uppercase(), trailing = wallet, heroWeight = .3f,
        buttons = listOf(CaseButton("X", "Buy · %,d".format(price), gold = true, enabled = coins >= price) { act.buy(code) }, CaseButton(null, "The Shop") { act.view("shop") }),
        hero = { Booster(code, o["name"].str() ?: "", Modifier.align(Alignment.Center).padding(14.dp).fillMaxWidth()) }) {
        CaseFact("Price", "%,d coins".format(price), big = true)
        CaseFact(if (coins >= price) "After buying" else "You need", if (coins >= price) "%,d coins left".format(coins - price) else "%,d more coins".format(price - coins))
        if (waiting > 0) CaseFact("Already waiting", if (waiting == 1) "1 of these is unopened" else "$waiting of these are unopened")
    }
}

private val glassShape = RoundedCornerShape(20.dp)
/** The dashboard's glass: a dark pane with a soft gold edge over the ambient art. */
private fun Modifier.dashGlass() = this.clip(glassShape).background(Brush.verticalGradient(listOf(Color(0xCC171A22), Color(0xE00D0F14))))
    .border(1.dp, Brush.linearGradient(listOf(Palette.Gold.copy(alpha = .4f), Palette.Gold.copy(alpha = .133f), Palette.Gold.copy(alpha = .333f))), glassShape)

/** pe-story in one band: the act's art, title, progress and button, its three era packs at the right. */
@Composable
private fun StoryBanner(d: PlayHomeData, act: PlayHomeActions) {
    val a = d.rules.acts.firstOrNull { it.act == d.story.act } ?: d.rules.acts.first()
    val shape = RoundedCornerShape(22.dp)
    Box(Modifier.fillMaxWidth().height(140.dp).testShadow(18.dp, shape).clip(shape).background(Color(0xFF101218)).border(1.dp, P.CardLine, shape).clickable(onClick = act.story)) {
        Art(a.art, Modifier.matchParentSize(), BiasAlignment(0f, -.4f))
        Box(Modifier.matchParentSize().background(Brush.horizontalGradient(0f to Color(0xF2090B10), .45f to Color(0xB0090B10), .8f to Color(0x30090B10))))
        Row(Modifier.matchParentSize().padding(horizontal = 22.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("STORY · ACT ${a.act}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = .16.em, color = P.GoldSoft))
                Text(a.name, style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 22.sp, lineHeight = 25.sp, color = Color(0xFFFBF3DF), shadow = P.shadow), maxLines = 1)
                Text(a.years, style = TextStyle(fontFamily = P.Sans, fontSize = 13.sp, lineHeight = 18.sp, color = Color(0xFFDFE3EA)), maxLines = 1)
                Row(Modifier.padding(top = 2.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    GoldCta(if (d.story.done) "Replay" else if (d.story.won > 0) "Continue" else "Begin", onClick = act.story)
                    Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                        for (i in 0 until a.battles) { val boss = i == a.battles - 1; val on = i < d.story.won
                            Box(Modifier.size(if (boss) 22.dp else 14.dp, 6.dp).clip(CircleShape).background(if (on) P.Gold else Color.White.copy(alpha = .15f))) }
                    }
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.Bottom) {
                a.packs.take(3).forEachIndexed { i, (code, name) -> Booster(code, name, Modifier.width(if (i == 1) 56.dp else 48.dp).rotate(listOf(-4f, 0f, 4f).getOrElse(i) { 0f }), mini = true) }
            }
        }
    }
}

/**
 * The bottom bar's four other places as glass tiles (the bar itself is hidden on the dashboard, so nothing shows twice). Collection
 * is the top bar's Play | Collection toggle, so it has no tile (V9). The gap matches the mode cards' so each tile sits under one.
 */
@Composable
private fun QuickTiles(act: PlayHomeActions) {
    val tiles = remember { listOf(Glyphs.Chest to ("Trunk" to "collection"), Glyphs.Cards to ("Decks" to "decks"), Glyphs.Shop to ("Shop" to "shop"), Glyphs.Cup to ("Trophies" to "deeds")).map { (g, l) -> Triple(g.vector(Color.White), l.first, l.second) } }
    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
        tiles.forEach { (icon, label, to) ->
            Column(Modifier.weight(1f).height(64.dp).dashGlass().clickable { act.view(to) }, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterVertically)) {
                Icon(icon, 22.dp, P.Gold)
                Text(label, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = P.Ink), maxLines = 1)
            }
        }
    }
}

/** Mastery level, its ring and the XP still to go (the purse's level ring, made big). */
@Composable
private fun LevelCard(level: PlayMath.Level) {
    Column(Modifier.fillMaxWidth().dashGlass().padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            LevelRing(level, framed = true)
            Column {
                Text("MASTERY", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = .16.em, color = P.GoldSoft))
                Text("Level ${level.level}", style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 22.sp, color = P.Ink))
            }
        }
        Bar(level.into.toFloat() / level.need.coerceAtLeast(1))
        Text("%,d / %,d XP".format(level.into, level.need), style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = P.Muted))
    }
}

/** The Merchant's newest set, as one pack you can buy from the side column. */
@Composable
private fun FeaturedPack(s: JsonObject, o: JsonObject, act: PlayHomeActions) {
    val price = (s.get("config") as? JsonObject)?.get("packPrice").int() ?: 500
    val coins = (s.get("wallet") as? JsonObject)?.get("coins").int() ?: 0
    val code = o["code"].str() ?: return
    Column(Modifier.fillMaxWidth().dashGlass().padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("FEATURED PACK", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = .16.em, color = P.GoldSoft))
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Booster(code, o["name"].str() ?: "", Modifier.width(78.dp), mini = true)
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(o["name"].str() ?: code.uppercase(), style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 20.sp, color = P.Ink), maxLines = 3)
                GoldCta("%,d".format(price), enabled = coins >= price, radius = 12.dp, leading = { Icon(SiteIcons.Coin, 16.dp) }) { act.buy(code) }
            }
        }
    }
}

/** The Error state for a rules file with no Story acts: say so plainly instead of crashing on a first act that is not there. */
@Composable
fun RulesMissing(onBack: (() -> Unit)?) {
    Column(Modifier.fillMaxSize().background(Site.Bg).padding(24.dp), verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically), horizontalAlignment = Alignment.CenterHorizontally) {
        Text("Story couldn’t load", style = Rule.Type.SheetTitle)
        Text("The app’s Story list is empty. Update the app, then open Play again.", style = Rule.Type.S14.copy(color = Site.Muted), textAlign = TextAlign.Center)
        if (onBack != null) GhostButton("Back", onClick = onBack)
    }
}

/** The same stage before sign-in, with the starter decks and their bundled art. No account figures are shown. */
@Composable
fun SignedOutHome(rules: PlayRules, top: @Composable () -> Unit, onQuickPlay: () -> Unit, onSignIn: () -> Unit,
                  onDemo: (dev.cardstashy.nativeplay.match.Pick.Demo) -> Unit = { onQuickPlay() }) {
    if (rules.acts.isEmpty()) { RulesMissing(null); return }
    val context = androidx.compose.ui.platform.LocalContext.current
    val demos = remember(context) { dev.cardstashy.nativeplay.match.DemoDecks.load(context) }
    val data = remember(demos, rules) {
        val decks = demos.decks.map { deck ->
            fun art(name: String, crop: Boolean = false) = demos.image(name, crop)?.let { "file:///android_asset/$it" }
            val names = (listOf(deck.face) + deck.cards.map { it.first }).distinct()
            val fan = names.filterNot { it in dev.cardstashy.nativeplay.account.UserDeck.BASICS }.mapNotNull { art(it) }.take(5)
            HomeDeck(deck.id, deck.name, demos.format, deck.count, art(deck.face, crop = true), fan = fan)
        }
        PlayHomeData(JsonObject(), rules, PlayMath.storyHome(emptyList(), rules.acts.size), day = "", deck = decks.firstOrNull(), decks = decks)
    }
    val act = PlayHomeActions(
        mode = { if (it == "quick") onQuickPlay() else onSignIn() }, story = onSignIn, view = { onSignIn() },
        play = { id ->
            val deck = demos.decks.firstOrNull { it.id == id }
            if (deck != null) onDemo(dev.cardstashy.nativeplay.match.Pick.Demo(deck, demos)) else onQuickPlay()
        }
    )
    val low = sidewaysScreen()
    val remote = remember { StageRemote() }
    var shown by remember { mutableStateOf(data.deck) }
    Box(Modifier.fillMaxSize().background(Site.Bg).testTag("playHome")) {
        StageBleed(shown?.cover)
        androidx.compose.runtime.SideEffect { HomeStart.picture.value = true }
        DeckStage(data, act, null, null, "quick", { shown = it }, (if (low) 56.dp else 64.dp) + statusTop(),
            low = low, barred = true, remote = remote, onSignIn = onSignIn)
        Box(Modifier.fillMaxWidth().background(Brush.verticalGradient(listOf(Color.Black.copy(alpha = .45f), Color.Transparent)))
            .statusBarsPadding()) { top() }
        PadScreen(PadActs(x = PadAct("Play") { remote.play() }, y = PadAct("Change deck", onQuickPlay),
            tabs = { remote.turn(it) }, tabsLabel = "Deck", root = true))
    }
}

// ---------------------------------------------------------------- the upright home (polish brief 1, Randall 17 Nov)

/** The upright home's modes and what its gold Play does. Its own object so plain JVM tests can load it without Compose. */
internal object StageModes {
    /** The Magic modes. The keys are [PlayHomeActions.mode]'s; "story" opens Story. */
    val MAGIC = listOf("quick" to "Quick Play", "practice" to "Practice", "social" to "Friends", "story" to "Story")
    /** Every mode on Play (Randall 7 Dec, "Build as drawn"): the Magic modes, then each game that is in this build as its own mode. */
    val ALL: List<Pair<String, String>> get() = MAGIC + GAMES
    /** The games ready in this build (a game not in the build shows no tile). */
    val GAMES: List<Pair<String, String>> get() = Adventures.readyGames().map { it.id to it.name }

    fun name(mode: String) = ALL.firstOrNull { it.first == mode }?.second ?: "Quick Play"
    /** The game behind [mode], or null for a Magic mode. */
    fun game(mode: String): AdventureGame? = Adventures.get(mode)?.takeIf { it.ready }

    /** The header's title with no deck to show. With decks saved, none is ready for Quick Play (it needs every card in the Trunk): "No deck yet" was untrue (Randall 12 Dec). */
    fun noDeckTitle(hasDecks: Boolean) = if (hasDecks) "No deck ready" else "No deck yet"

    /** Quick Play plays the shown deck (or opens the lobby with none); the others open their screens (a game launches). */
    fun play(mode: String, deck: HomeDeck?, act: PlayHomeActions) = when (mode) {
        "quick" -> if (deck == null) act.mode("quick") else if (deck.missing > 0) act.practice(deck) else act.play(deck.id)
        "story" -> act.story()
        else -> act.mode(mode)
    }

    /** LB/RB: the next or previous mode, stopping at the ends. */
    fun step(mode: String, k: Int): String { val all = ALL; val i = all.indexOfFirst { it.first == mode }.coerceAtLeast(0); return all[(i + k).coerceIn(0, all.lastIndex)].first }

    /** The one short live line under the mode's name on its card (Hand brief 4); a game's is its tagline. */
    fun line(mode: String, won: Int, battles: Int, done: Boolean): String = when (mode) {
        "quick" -> "Matched CPU"
        "practice" -> "Any two decks"
        "social" -> "Against a friend"
        "story" -> if (done) "All $battles battles won" else "Battle ${minOf(won + 1, battles)} of $battles"
        else -> game(mode)?.style ?: ""
    }

    fun index(mode: String) = ALL.indexOfFirst { it.first == mode }.coerceAtLeast(0)
    /** A mode that is no longer on Play (an older saved choice, or a game not in this build) becomes Quick Play. */
    fun known(mode: String) = if (ALL.any { it.first == mode }) mode else "quick"
}

/** The quest card's turn (Hand brief 5): the daily quests not yet claimed, then the weekly ones. PlayMath.quests, no new data. */
internal object QuestTurn {
    data class Item(val weekly: Boolean, val row: PlayMath.QuestRow)
    fun items(q: PlayMath.Quests, only: Boolean? = null): List<Item> =
        (q.daily.filter { !it.claimed }.map { Item(false, it) } + q.weekly.filter { !it.claimed }.map { Item(true, it) }).filter { only == null || it.weekly == only }
    fun first(items: List<Item>, weekly: Boolean) = items.indexOfFirst { it.weekly == weekly }
}

/**
 * Play home upright, "Hand" (0.4.96; specs/play-home-hand-brief.md, Randall 17 Nov 22:15Z): the chosen mode's art bleeds behind the
 * whole page; the purse; a header that is the mode (your deck, the Story act, the plane); the modes as a hand of tall art cards with
 * Play on the chosen one; the quest card turning through the daily and weekly quests. On two screens the top keeps the header and the
 * hand, and the den below shows the purse, both quests and the deck.
 */
@Composable
private fun Stage(d: PlayHomeData, act: PlayHomeActions, purse: PlayMath.Purse, level: PlayMath.Level, mode: String, onMode: (String) -> Unit, top: Dp) {
    val story = d.rules.acts.firstOrNull { it.act == d.story.act } ?: d.rules.acts.firstOrNull()
    val art = { key: String -> if (key == "story") story?.art else modeArt(key) }
    val play = { key: String -> StageModes.play(key, d.deck, act) }
    BoxWithConstraints(Modifier.fillMaxSize().testTag("playStage")) {
        val wide = maxWidth >= 600.dp
        val dual = DualScreen.active
        PageBleed(art(mode))
        Column(Modifier.fillMaxSize().padding(top = top + 6.dp, bottom = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            // The purse on every screen (Randall 7 Dec); on two screens it is on the bottom one, once.
            if (!dual) Box(Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(horizontal = 16.dp)) {
                PurseRow(purse, onCoins = { act.view("shop") }, onSeals = { act.view("forge") }, onPacks = { act.view("packs") }, level = level)
            }
            HandHeader(d, story, mode, wide, dual, act, Modifier.widthIn(max = if (wide) 1000.dp else 560.dp).fillMaxWidth()
                .padding(start = if (wide) 40.dp else 16.dp, end = if (wide) 40.dp else 16.dp, top = if (dual) 6.dp else if (wide) 16.dp else 12.dp))
            BoxWithConstraints(Modifier.weight(1f).fillMaxWidth().padding(vertical = if (wide) 10.dp else 8.dp)) {
                // A tall screen (phone, Fold open) takes the grid; a wide one (tablet, Thor top) the row.
                if (wide && (dual || maxHeight < maxWidth * .75f)) HandRow(d, story, mode, onMode, art, play, maxWidth, maxHeight, dual)
                else ModeGrid(d, story, mode, onMode, art, play, maxHeight, if (wide) 720.dp else 560.dp, if (StageModes.GAMES.isEmpty()) 300.dp else if (wide) 220.dp else 170.dp)
            }
            if (!dual && wide) QuestCard(d, act, Modifier.widthIn(max = 560.dp).fillMaxWidth().padding(horizontal = 16.dp))
        }
    }
}

/** The Magic modes that start from one of your decks: their header offers Pick a deck. */
internal val DECK_MODES = setOf("quick", "practice")

private val bleedDim = ColorFilter.colorMatrix(ColorMatrix(floatArrayOf(.8f, 0f, 0f, 0f, 0f, 0f, .8f, 0f, 0f, 0f, 0f, 0f, .8f, 0f, 0f, 0f, 0f, 0f, 1f, 0f)))

/** The chosen mode's art across the whole page, blurred and dimmed, under the bar and the purse, fading into the page (Hand brief 1). */
@Composable
private fun PageBleed(url: String?) {
    val ctx = LocalContext.current
    // Art already in memory (a decoded picture) is blurred on the spot, so the bleed is there on the first frame.
    val ready = remember(url) { if (url == null || HomeTest.noPictures) null else Aura.cachedSoft(url) ?: (homeArt(url) as? ImageBitmap)?.let { softOf(it.asAndroidBitmap()).also { b -> Aura.keepSoft(url, b) } } }
    val soft = if (url == null || HomeTest.noPictures) null
        else produceState(ready, url) { value = ready ?: Aura.cachedSoft(url) ?: softArt(ctx, url)?.also { Aura.keepSoft(url, it) } }.value
    Box(Modifier.fillMaxSize()) {
        // The warm glow shows while the art loads, or if it never does.
        Box(Modifier.matchParentSize().background(Brush.radialGradient(listOf(Color(0xFF2A2318), Site.Bg), radius = 1400f)))
        androidx.compose.animation.Crossfade(soft, Modifier.fillMaxSize(), animationSpec = androidx.compose.animation.core.tween(if (Motion.still) 0 else 420), label = "bleed") { b ->
            if (b != null) androidx.compose.foundation.Image(b, null, Modifier.fillMaxSize().graphicsLayer { scaleX = 1.12f; scaleY = 1.12f },
                contentScale = ContentScale.Crop, colorFilter = bleedDim, filterQuality = androidx.compose.ui.graphics.FilterQuality.High)
        }
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(0f to Color(0x73080A0E), .32f to PlayColors.Backdrop.copy(alpha = .05f), .7f to PlayColors.Backdrop.copy(alpha = .55f), .92f to Site.Bg, 1f to Site.Bg)))
    }
}

/**
 * The header is the mode (Hand brief 2): your deck, the Story act, or the plane. The deck block is the tap target that the Change
 * button was (Randall 18 Nov, "Tap the deck name to change"): it opens the mode in focus without starting, with a chevron after
 * the name. Play is unchanged; controller Y and the Thor den's Change deck stay.
 */
@Composable
private fun HandHeader(d: PlayHomeData, story: PlayRules.Act?, mode: String, wide: Boolean, dual: Boolean, act: PlayHomeActions, modifier: Modifier) {
    val deck = if (mode == "quick") d.deck else d.lastDeck
    val phone = !wide && !dual
    val game = StageModes.game(mode)
    // The header is context, never the card's name (Randall 7 Dec boards): the deck, the Story act, or the game's tagline.
    val (eyebrow, title) = when {
        game != null -> "ADVENTURE · ${game.style.uppercase()}" to game.name
        mode == "story" && phone -> (story?.let { "STORY · ACT ${it.act}" } ?: "STORY") to StageModes.line("story", d.story.won, story?.battles ?: 0, d.story.done)
        mode == "story" -> (story?.let { a -> listOf("STORY", "ACT ${a.act}", a.years.uppercase()).filter { it.isNotBlank() }.joinToString(" · ") } ?: "STORY") to (story?.name ?: "Story")
        mode == "social" -> "FRIENDS" to if (phone) "Against a friend" else "Your deck against theirs"
        mode == "practice" && !phone -> "PRACTICE" to "You pick both decks"
        else -> (deck?.let { listOf("YOUR DECK", it.format.uppercase(), if (it.count > 0) "${it.count}" else "").filter { s -> s.isNotBlank() }.joinToString(" · ") } ?: "YOUR DECK") to (deck?.name ?: StageModes.noDeckTitle(d.lastDeck != null))
    }
    // Pick a deck: the Magic deck modes, on one screen (on two, Y on the bottom case does it; the top has no prompts).
    val pick = mode in DECK_MODES && !dual
    Row(modifier.heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Text(eyebrow, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = if (wide) 12.sp else 11.sp, letterSpacing = if (wide) .18.em else .12.em, color = Color(0xFFF2CF7E)), maxLines = 1, overflow = TextOverflow.Ellipsis)
            // Phones: a long title steps down a size before it is cut ("Mono-White Auras" whole at 374 dp).
            val big = LocalDensity.current.fontScale > 1.1f
            val ts = (if (dual) 32 else if (wide) 30 else when { title.length <= 13 -> 24; title.length <= 17 -> 21; else -> 19 }) - (if (big) 3 else 0)
            Text(title, style = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = ts.sp, lineHeight = (ts + 5).sp, color = P.Ink, shadow = P.shadow),
                maxLines = if (big && !wide) 2 else 1, overflow = TextOverflow.Ellipsis)
        }
        if (pick) {
            val sh = RoundedCornerShape(20.dp)
            Text("Pick a deck", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = P.Ink), maxLines = 1,
                modifier = Modifier.heightIn(min = 40.dp).clip(sh).background(Color.White.copy(alpha = .08f)).border(1.dp, Rule.Color.Edge, sh)
                    .clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring) { act.mode(mode) }.padding(horizontal = 14.dp, vertical = 11.dp))
        }
    }
}

/**
 * Phone held upright (Randall 7 Dec, "Build as drawn"): the modes as a two-column grid of art tiles under "Magic" and "Adventures".
 * A tap chooses a tile; the gold ring and the round Play move to it, and the page's art changes. The Play disc starts it.
 */
@Composable
private fun ModeGrid(d: PlayHomeData, story: PlayRules.Act?, mode: String, onMode: (String) -> Unit, art: (String) -> String?, play: (String) -> Unit, h: Dp, maxW: Dp = 560.dp, tileMax: Dp = 170.dp) {
    val groups = listOf("Magic" to StageModes.MAGIC, "Adventures" to StageModes.GAMES).filter { it.second.isNotEmpty() }
    val rows = groups.sumOf { (it.second.size + 1) / 2 }
    val labels = 24.dp * groups.size
    val tileH = ((h - labels - 10.dp * (rows - 1) - 6.dp) / rows.coerceAtLeast(1)).coerceIn(92.dp, tileMax)
    Column(Modifier.fillMaxSize().wrapContentWidth(Alignment.CenterHorizontally).widthIn(max = maxW).fillMaxWidth().padding(horizontal = 16.dp).testTag("hand").let { if (tileH <= 92.dp) it.verticalScroll(androidx.compose.foundation.rememberScrollState()) else it },
        verticalArrangement = Arrangement.spacedBy(8.dp)) {
        groups.forEachIndexed { gi, (label, list) ->
            Text(label.uppercase(), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = .14.em, color = Color(0xFFB8AD97)),
                modifier = Modifier.padding(top = if (gi > 0) 6.dp else 0.dp))
            list.chunked(2).forEach { pair ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    pair.forEach { (key, name) ->
                        ModeTile(key, name, art(key), StageModes.line(key, d.story.won, story?.battles ?: 0, d.story.done), key == mode,
                            Modifier.weight(1f).height(tileH), onChoose = { onMode(key) }) { play(key) }
                    }
                    if (pair.size == 1) Spacer(Modifier.weight(1f))
                }
            }
        }
    }
}

/** One mode as a grid tile: its art, name and line; chosen, a gold ring and the round Play. */
@Composable
private fun ModeTile(key: String, name: String, art: String?, line: String, on: Boolean, modifier: Modifier, onChoose: () -> Unit, onPlay: () -> Unit) {
    val sh = RoundedCornerShape(14.dp)
    Box(modifier.then(if (on) Modifier.testShadow(14.dp, sh, spotColor = Palette.GoldBright.copy(alpha = .32f)) else Modifier).clip(sh)
        .background(Brush.linearGradient(0f to modeTint(key), .7f to Color(0xFF161921), 1f to Color(0xFF101218), start = androidx.compose.ui.geometry.Offset.Zero, end = androidx.compose.ui.geometry.Offset(0f, Float.POSITIVE_INFINITY)))
        .border(if (on) 2.dp else 1.dp, if (on) P.Gold else Palette.GoldBright.copy(alpha = .22f), sh)
        .selectableTile(on, onChoose).semantics { contentDescription = name }) {
        Art(art, Modifier.matchParentSize(), modeFocus(key), placeholder = false)
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(.35f to Color(0x00000000), 1f to Color(0xEB08080C))))
        Column(Modifier.align(Alignment.BottomStart).padding(start = 12.dp, bottom = 12.dp, end = if (on) 56.dp else 12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            FitName(name, TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 18.sp, color = Color(0xFFFBF3DF), shadow = P.shadow))
            if (line.isNotBlank()) Text(line, style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = Color(0xFFD9CFBB)), maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (on) PlayDisc(name, 40.dp, Modifier.align(Alignment.BottomEnd).padding(10.dp), onPlay)
    }
}

/**
 * Fold open, tablet, Thor top: every mode in one row, the Magic modes then the games with a thin gold divider between, each group
 * under its label; the chosen card larger and ringed gold. On two screens the top has no prompts and no Play (Randall 7 Dec).
 */
@Composable
private fun HandRow(d: PlayHomeData, story: PlayRules.Act?, mode: String, onMode: (String) -> Unit, art: (String) -> String?, play: (String) -> Unit, w: Dp, h: Dp, dual: Boolean) {
    val groups = listOf("Magic" to StageModes.MAGIC, "Adventures" to StageModes.GAMES).filter { it.second.isNotEmpty() }
    val n = groups.sumOf { it.second.size }
    val gap = 10.dp; val lift = 1.08f; val divider = if (groups.size > 1) 22.dp * 2 + 1.dp else 0.dp
    val room = w - 48.dp - divider - gap * (n - groups.size)
    val hh = h - 24.dp - 12.dp
    // Every card the same size; the chosen one a little larger and raised (the board), so the row stays even.
    val cw = minOf(room / (n - 1 + lift), hh / lift * .62f, 220.dp)
    val ch = minOf(hh / lift, cw / .42f, 460.dp)
    val wOn = cw * lift; val wOff = cw
    Row(Modifier.fillMaxSize().padding(horizontal = 24.dp), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.Bottom) {
        groups.forEachIndexed { gi, (label, list) ->
            if (gi > 0) Box(Modifier.padding(horizontal = 22.dp).width(1.dp).height(ch * .8f).align(Alignment.CenterVertically)
                .background(Brush.verticalGradient(listOf(Palette.GoldBright.copy(alpha = 0f), Palette.GoldBright.copy(alpha = .45f), Palette.GoldBright.copy(alpha = 0f)))))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(label.uppercase(), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = .14.em, color = Color(0xFFB8AD97)))
                Row(horizontalArrangement = Arrangement.spacedBy(gap), verticalAlignment = Alignment.Bottom) {
                    list.forEach { (key, name) -> val on = key == mode
                        HandCard(key, name, art(key), StageModes.line(key, d.story.won, story?.battles ?: 0, d.story.done), on, big = on,
                            Modifier.width(if (on) wOn else wOff).height(if (on) ch * lift else ch).let { if (on) it.offset(y = (-10).dp) else it },
                            row = true, disc = !dual, onChoose = { onMode(key) }) { play(key) }
                    }
                }
            }
        }
    }
}

@Composable
private fun PadKey(k: String, modifier: Modifier) = Text(k, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 12.sp, color = P.Ink),
    modifier = modifier.clip(RoundedCornerShape(6.dp)).background(PlayColors.Backdrop.copy(alpha = .6f)).border(1.dp, Color.White.copy(alpha = .4f), RoundedCornerShape(6.dp)).padding(horizontal = 8.dp, vertical = 3.dp))

/** One mode as a tall art card. The chosen one is ringed gold and carries the live line and the round gold Play (Hand brief 4). */
@Composable
private fun HandCard(key: String, name: String, art: String?, line: String, on: Boolean, big: Boolean, modifier: Modifier, row: Boolean = false, disc: Boolean = true, onChoose: () -> Unit, onPlay: () -> Unit) {
    val sh = RoundedCornerShape(if (big) 24.dp else 18.dp)
    // No art yet (offline or loading): the mode's own tint, not a flat black card.
    val tint = modeTint(key)
    Box(modifier.then(if (on) Modifier.testShadow(24.dp, sh, spotColor = Palette.GoldBright.copy(alpha = .32f)) else Modifier).clip(sh)
        .background(Brush.linearGradient(0f to tint, .65f to Color(0xFF161921), 1f to Color(0xFF101218), start = androidx.compose.ui.geometry.Offset.Zero, end = androidx.compose.ui.geometry.Offset(0f, Float.POSITIVE_INFINITY)))
        .border(if (on) 1.5.dp else 1.dp, if (on) Color(0xFFF2CF7E) else Color.White.copy(alpha = .2f), sh)
        .selectableTile(on, onChoose).semantics { contentDescription = name }) {
        Art(art, Modifier.matchParentSize(), modeFocus(key), placeholder = false)
        // The scrim reaches higher on cards in the row, where the name and line sit above Play (review: "Matched CPU" over busy art).
        Box(Modifier.matchParentSize().background(if (row) Brush.verticalGradient(.22f to PlayColors.Backdrop.copy(alpha = 0f), .55f to PlayColors.Backdrop.copy(alpha = .753f), 1f to PlayColors.Backdrop.copy(alpha = .96f))
            else Brush.verticalGradient(.40f to PlayColors.Backdrop.copy(alpha = 0f), .70f to PlayColors.Backdrop.copy(alpha = .69f), 1f to PlayColors.Backdrop.copy(alpha = .95f))))
        // The big card keeps its name beside the disc; a card in the row puts it above the disc, so "Quick Play" stays whole.
        Column(Modifier.align(Alignment.BottomStart).padding(start = if (big) 16.dp else 12.dp, bottom = if (on && row && disc) 78.dp else 18.dp, end = if (on && !row) 84.dp else 10.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            // The name is never cut (Fold open, 18 Nov): smaller on the chosen card in the row, and a second line before an ellipsis.
            FitName(name, TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = if (big && row) 19.sp else if (big) 22.sp else 15.sp, lineHeight = if (big && row) 23.sp else if (big) 26.sp else 18.sp, color = P.Ink, shadow = P.shadow))
            if (on) Text(line, style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, color = Color(0xFFDDD8CC)), maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (on && disc) PlayDisc(name, if (big) 60.dp else 52.dp, Modifier.align(Alignment.BottomEnd).padding(14.dp), onPlay)
    }
}

/**
 * A mode name that is never cut (Fold open, 18 Nov): it may wrap between words, and when its longest word is wider than the
 * card it steps down in size until that word fits ("PLANESWAL / K" on a narrow card in the row).
 */
@Composable
internal fun FitName(name: String, style: TextStyle) = BoxWithConstraints {
    val tm = androidx.compose.ui.text.rememberTextMeasurer()
    val room = constraints.maxWidth
    val word = remember(name, style, room) { name.split(' ').maxOf { tm.measure(it, style, softWrap = false, maxLines = 1).size.width } }
    val fit = if (word <= room || word == 0) style else { val k = room / word.toFloat() * .96f
        style.copy(fontSize = style.fontSize * k, lineHeight = if (style.lineHeight.isSp) style.lineHeight * k else style.lineHeight) }
    Text(name, style = fit, maxLines = 2, overflow = TextOverflow.Ellipsis)
}

/** The round gold Play on the chosen card: a play glyph, no words (Hand brief 4). X presses it. */
@Composable
private fun PlayDisc(name: String, disc: Dp, modifier: Modifier, onClick: () -> Unit) {
    Box(modifier.size(disc).testShadow(10.dp, CircleShape).clip(CircleShape)
        .background(Brush.verticalGradient(0f to Color(0xFFF6D88C), .6f to Color(0xFFD9A94E), 1f to Color(0xFFB8893A)))
        .clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onClick).semantics { contentDescription = "Play, $name" },
        contentAlignment = Alignment.Center) {
        androidx.compose.foundation.Canvas(Modifier.size(disc * .36f).offset(x = disc * .03f)) {
            drawPath(androidx.compose.ui.graphics.Path().apply { moveTo(size.width * .08f, 0f); lineTo(size.width, size.height / 2); lineTo(size.width * .08f, size.height); close() }, Color(0xFF1A1408))
        }
    }
}

/**
 * The quest card (Hand brief 5): "Daily x/3" and "Weekly x/n" tabs, the quest, a bar cut into its steps and the count; the daily reward
 * or its Claim as today. It turns on its own through the unfinished daily quests, then the weekly ones: the old goal lifts away and the next
 * rises into its place. A tab jumps to it; the card opens Quests. A long goal takes two lines, and then every goal does, so the card
 * never changes height. [only]: one kind, held still (the two-screen den shows the daily and the weekly side by side). [line]: one row, for a
 * screen held sideways.
 */
@Composable
internal fun QuestCard(d: PlayHomeData, act: PlayHomeActions, modifier: Modifier, only: Boolean? = null, line: Boolean = false) {
    val s = d.state
    val q = remember(d.rules, s, d.day, d.user) { PlayMath.quests(d.rules, s, d.day, d.user) }
    val items = remember(q, only) { QuestTurn.items(q, only) }
    var at by remember(items) { androidx.compose.runtime.mutableIntStateOf(if (HomeTest.weeklyFirst) QuestTurn.first(items, true).coerceAtLeast(0) else 0) }
    val ctx = LocalContext.current
    val still = Motion.still || remember { Playmats.reduced(ctx) }
    if (!still && only == null && items.size > 1 && !d.quiet) LaunchedEffect(items) { while (true) { kotlinx.coroutines.delay(5000); at = (at + 1) % items.size } }
    val item = items.getOrNull(at.coerceIn(0, maxOf(0, items.lastIndex)))
    val weekly = item?.weekly ?: (only == true)
    val gold = Color(0xFFF2CF7E); val blue = Color(0xFF9FD0F0)
    val sh = RoundedCornerShape(22.dp)
    val none = if (only == true) "Every weekly quest claimed" else "All done for today"
    val reward = @Composable { i: QuestTurn.Item -> if (i.row.done) GoldCta("Claim") { act.claim(if (i.weekly) "weekly" else "daily", i.row.quest.id) } else Rewards(PlayMath.questReward(i.row.quest, s.get("config") as? JsonObject), ink = P.Ink) }
    val rise = { if (still) (androidx.compose.animation.EnterTransition.None togetherWith androidx.compose.animation.ExitTransition.None) else
        ((fadeIn(tween(280, 110)) + slideInVertically(tween(420, easing = androidx.compose.animation.core.LinearOutSlowInEasing)) { it / 2 }) togetherWith (fadeOut(tween(150)) + slideOutVertically(tween(260)) { -it / 2 })) }
    if (line) {
        AnimatedContent(item, modifier.height(54.dp).liquidGlass(20.dp, ink = .70f).clip(RoundedCornerShape(20.dp)).clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring) { act.view("quests") }.testTag("questCard"),
            transitionSpec = { rise() }, contentKey = { it?.row?.quest?.id }, label = "quest") { i ->
            Row(Modifier.fillMaxSize().padding(start = 14.dp, end = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (i == null) Text(none, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = P.Ink), maxLines = 1)
                else {
                    Column(Modifier.weight(1f)) {
                        Text((if (i.weekly) "Weekly" else "Daily") + "  ${i.row.have} / ${i.row.quest.need}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = .04.em, color = if (i.weekly) blue else gold), maxLines = 1)
                        Text(i.row.quest.label, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, lineHeight = 15.sp, color = P.Ink), maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                    reward(i)
                }
            }
        }
        return
    }
    Column(modifier.liquidGlass(22.dp, ink = .70f).clip(sh)
        .clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring) { act.view("quests") }.testTag("questCard")
        .padding(start = 16.dp, end = 16.dp, top = 2.dp, bottom = 14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                val dTab = "Daily ${q.daily.count { it.done }}/${q.daily.size}"; val wTab = "Weekly ${q.weekly.count { it.done }}/${q.weekly.size}"
                if (only != true) QuestTab(dTab, !weekly, gold, only == null) { QuestTurn.first(items, false).takeIf { it >= 0 }?.let { at = it } }
                if (only != false && q.weekly.isNotEmpty()) QuestTab(wTab, weekly, blue, only == null) { QuestTurn.first(items, true).takeIf { it >= 0 }?.let { at = it } }
            }
            // The reward the rules give for this quest (dailies and weeklies alike), or its Claim once done.
            if (item != null) reward(item)
        }
        BoxWithConstraints {
            val goal = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 19.sp, color = P.Ink)
            val tm = androidx.compose.ui.text.rememberTextMeasurer(); val room = constraints.maxWidth - with(LocalDensity.current) { 64.dp.roundToPx() }
            val lines = remember(items, room) { if (items.any { tm.measure(it.row.quest.label, goal, softWrap = false, maxLines = 1).size.width > room }) 2 else 1 }
            AnimatedContent(item, Modifier.fillMaxWidth(), transitionSpec = { rise() }, contentKey = { it?.row?.quest?.id }, label = "quest") { i ->
                if (i != null) Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(i.row.quest.label, style = goal, modifier = Modifier.weight(1f).padding(end = 8.dp), minLines = lines, maxLines = lines, overflow = TextOverflow.Ellipsis)
                        Text("${i.row.have} / ${i.row.quest.need}", style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, color = Color(0xFFC8CCD6)))
                    }
                    Steps(i.row.have, i.row.quest.need, if (i.weekly) blue else gold, gold = !i.weekly)
                } else Text(none, style = goal, modifier = Modifier.padding(vertical = 6.dp))
            }
        }
    }
}

@Composable
private fun QuestTab(label: String, on: Boolean, accent: Color, tappable: Boolean, onClick: () -> Unit) {
    Text(label, style = TextStyle(fontFamily = P.Sans, fontWeight = if (on) FontWeight.Bold else FontWeight.SemiBold, fontSize = 13.sp, letterSpacing = .06.em, color = if (on) accent else Color(0xFFC8CCD6)),
        modifier = Modifier.heightIn(min = 44.dp).then(if (tappable) Modifier.clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onClick) else Modifier)
            .semantics { selected = on }
            .drawBehind { if (on && tappable) drawLine(accent, Offset(0f, size.height - 1.dp.toPx()), Offset(size.width, size.height - 1.dp.toPx()), 2.dp.toPx()) }
            .wrapContentHeight(Alignment.CenterVertically))
}

/** A bar cut into the quest's steps (one per step up to 12; past that, one bar). */
@Composable
private fun Steps(have: Int, need: Int, accent: Color, gold: Boolean) {
    val fill = if (gold) Brush.horizontalGradient(listOf(Color(0xFFC99A45), Color(0xFFF2CF7E))) else androidx.compose.ui.graphics.SolidColor(accent)
    if (need in 1..12) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(if (need > 5) 5.dp else 6.dp)) {
        repeat(need) { i -> Box(Modifier.weight(1f).height(6.dp).clip(CircleShape).then(if (i < have) Modifier.background(fill) else Modifier.background(Color.White.copy(alpha = .14f)))) }
    } else Box(Modifier.fillMaxWidth().height(6.dp).clip(CircleShape).background(Color.White.copy(alpha = .14f))) {
        Box(Modifier.fillMaxWidth((have.toFloat() / need.coerceAtLeast(1)).coerceIn(0f, 1f)).fillMaxHeight().background(fill))
    }
}

/** Two screens, the den: today's daily and this week's weekly quest side by side, and the deck with Change deck (Hand brief 6). */
@Composable
private fun DenQuests(d: PlayHomeData, act: PlayHomeActions) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        QuestCard(d, act, Modifier.weight(1f), only = false)
        QuestCard(d, act, Modifier.weight(1f), only = true)
    }
    val deck = d.deck; val sh = RoundedCornerShape(18.dp)
    Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).clip(sh).background(Color(0xFF161921)).border(1.dp, Color.White.copy(alpha = .14f), sh)
        .clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring) { act.mode("quick") }.padding(start = 8.dp, end = 16.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Box(Modifier.size(width = 56.dp, height = 40.dp).clip(RoundedCornerShape(10.dp)).background(Color(0xFF121318))) {
            if (deck?.cover != null) Art(deck.cover, Modifier.matchParentSize(), BiasAlignment(0f, -.4f)) }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(deck?.name ?: StageModes.noDeckTitle(d.lastDeck != null), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = P.Ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (deck != null) Text(listOf(deck.format, "${deck.count} cards").filter { it.isNotBlank() }.joinToString(" · "), style = TextStyle(fontFamily = P.Sans, fontSize = 13.sp, color = Color(0xFFC8CCD6)), maxLines = 1)
        }
        Text(if (deck != null) "Change deck" else "Pick a deck", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Color(0xFFF2CF7E)))
    }
}

@Composable
private fun Modifier.selectableTile(on: Boolean, onClick: () -> Unit) =
    this.semantics { selected = on }.clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onClick)

// ---------------------------------------------------------------- the Thor's bottom screen (Randall 7 Dec, ThorDual board)

/** Quick Play's formats on the Thor's case (the board's three; all play in Quick Play, LIVE_FORMATS). */
internal val QUICK_FORMATS = listOf("Standard", "Modern", "Commander")
/** The CPU levels Practice offers (CpuLevel, play-setup.js match.difficulty). */
internal val CPU_LEVELS = listOf("Easy", "Medium", "Hard")

/** Find match on the Thor: the shown deck when it is in the chosen format, else the Quick Play lobby set to that format. */
/** The deck the two-screen setup starts with: the last one when it is in [fmt], else the first of your decks, then the free ones, that can play it now. */
internal fun quickDeckIn(d: PlayHomeData, fmt: String) = d.deck?.takeIf { it.format.equals(fmt, true) } ?: d.decks.firstOrNull { it.missing == 0 && it.format.equals(fmt, true) }

internal fun findMatch(fmt: String, deck: HomeDeck?, act: PlayHomeActions) = if (deck != null && deck.format.equals(fmt, true)) act.play(deck.id) else act.quickFormat(fmt)

/**
 * The pad on two screens: no prompts on the top; the keys printed on the bottom case. LB/RB step the modes, except in Quick Play where
 * they step the format (LT/RT then step the modes); in Practice LT/RT step the CPU level.
 */
internal fun thorPads(mode: String, d: PlayHomeData, act: PlayHomeActions, fmt: String, onFmt: (String) -> Unit, step: (Int) -> Unit): PadActs {
    fun cycle(list: List<String>, cur: String, k: Int) = list[(list.indexOf(cur).coerceAtLeast(0) + k).coerceIn(0, list.lastIndex)]
    return when (mode) {
        "quick" -> PadActs(x = PadAct("Find match") { findMatch(fmt, quickDeckIn(d, fmt), act) }, y = PadAct("Pick a deck") { act.quickFormat(fmt) },
            tabs = { k -> onFmt(cycle(QUICK_FORMATS, fmt, k)) }, tabsLabel = "Format", page = step, pageLabel = "Mode", root = true)
        "practice" -> PadActs(x = PadAct("Start") { act.mode("practice") }, y = PadAct("Pick decks") { act.mode("practice") },
            tabs = step, tabsLabel = "Mode", page = { k -> CpuLevel.set(cycle(CPU_LEVELS, CpuLevel.level.value, k)) }, pageLabel = "CPU level", root = true)
        "social" -> PadActs(x = PadAct("Join with a code") { act.mode("social") }, tabs = step, tabsLabel = "Mode", root = true)
        else -> PadActs(x = PadAct(if (mode == "story") "Begin" else "Play") { StageModes.play(mode, d.deck, act) }, tabs = step, tabsLabel = "Mode", root = true)
    }
}

/** The bottom screen: the purse first, then the chosen mode's case, its strip (quests, or the games' achievements), then the tabs. */
@Composable
private fun ThorBottom(d: PlayHomeData, act: PlayHomeActions, mode: String, purse: PlayMath.Purse, level: PlayMath.Level, fmt: String, onFmt: (String) -> Unit, nav: @Composable () -> Unit) {
    val ctx = LocalContext.current
    val actData by produceState(StoryActs.cached(d.story.act), d.story.act) { value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { StoryActs.load(ctx, d.story.act) } }
    val game = StageModes.game(mode)
    Column(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF15161C), Color(0xFF0B0C10)))).testTag("thorBottom")) {
        Box(Modifier.fillMaxWidth().padding(start = 14.dp, end = 14.dp, top = 10.dp)) {
            PurseRow(purse, onCoins = { act.view("shop") }, onSeals = { act.view("forge") }, onPacks = { act.view("packs") }, level = level)
        }
        Box(Modifier.weight(1f).fillMaxWidth()) {
            when {
                game != null -> GameCase(game, act)
                mode == "story" -> ActCase(d, act, actData, null)
                mode == "practice" -> PracticeCase(d, act)
                mode == "social" -> FriendsCase(act)
                else -> QuickSetupCase(d, act, fmt, onFmt)
            }
        }
        if (game == null) Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp).padding(bottom = 8.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            QuestCard(d, act, Modifier.weight(1f), only = false)
            QuestCard(d, act, Modifier.weight(1f), only = true)
        } else GameStrip()
        nav()
    }
}

@Composable
private fun Chips(left: String, right: String, items: List<String>, on: String, pick: (String) -> Unit) =
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        PadKey(left, Modifier)
        items.forEach { f -> val sel = f == on; val sh = RoundedCornerShape(16.dp)
            Text(f, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = if (sel) Color(0xFF1A1206) else P.Ink), maxLines = 1,
                modifier = Modifier.clip(sh).background(if (sel) Brush.verticalGradient(listOf(Color(0xFFF0CF8A), Color(0xFFC9963F))) else Brush.verticalGradient(listOf(Color.White.copy(alpha = .08f), Color.White.copy(alpha = .08f))))
                    .border(1.dp, if (sel) Color(0xCCF3D494) else Rule.Color.Edge, sh).selectableTile(sel) { pick(f) }.padding(horizontal = 12.dp, vertical = 7.dp))
        }
        PadKey(right, Modifier)
    }

/** A deck or role slot in a case: a dashed gold box with a small label, a title and a line. */
@Composable
private fun Slot(label: String, title: String, line: String, modifier: Modifier, onClick: () -> Unit) {
    val sh = RoundedCornerShape(Rule.Radius.Button)
    Column(modifier.clip(sh).drawBehind {
        drawRoundRect(Palette.GoldBright.copy(alpha = .45f), cornerRadius = androidx.compose.ui.geometry.CornerRadius(12.dp.toPx()),
            style = androidx.compose.ui.graphics.drawscope.Stroke(1.dp.toPx(), pathEffect = androidx.compose.ui.graphics.PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 4.dp.toPx()))))
    }.clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onClick).padding(horizontal = 14.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(1.dp)) {
        CaseLabel(label)
        Text(title, style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = P.Ink), maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(line, style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = CaseMuted), maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun QuickSetupCase(d: PlayHomeData, act: PlayHomeActions, fmt: String, onFmt: (String) -> Unit) {
    val deck = quickDeckIn(d, fmt)
    ShowcaseCase("Quick Play · matched CPU", "Find a match", buttons = listOf(
        CaseButton("X", "Find match", gold = true) { findMatch(fmt, deck, act) }, CaseButton("Y", "Pick a deck") { act.quickFormat(fmt) })) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) { CaseLabel("Format"); Chips("LB", "RB", QUICK_FORMATS, fmt, onFmt) }
        Slot("Your deck", deck?.name ?: StageModes.noDeckTitle(d.lastDeck != null), if (deck != null) "${deck.format} · ${deck.count} cards" else "Pick one, or play a free precon", Modifier.fillMaxWidth()) { act.quickFormat(fmt) }
    }
}

@Composable
private fun PracticeCase(d: PlayHomeData, act: PlayHomeActions) {
    val level by CpuLevel.level
    ShowcaseCase("Practice", "Set up the duel", buttons = listOf(CaseButton("A", "Start", gold = true) { act.mode("practice") }, CaseButton("Y", "Pick decks") { act.mode("practice") })) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) { CaseLabel("CPU level"); Chips("LT", "RT", CPU_LEVELS, level) { CpuLevel.set(it) } }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Slot("You", d.lastDeck?.name ?: "Pick a deck", "Yours or a precon", Modifier.weight(1f)) { act.mode("practice") }
            Slot("CPU", "Pick a deck", "Any deck you can see", Modifier.weight(1f)) { act.mode("practice") }
        }
    }
}

@Composable
private fun FriendsCase(act: PlayHomeActions) =
    ShowcaseCase("Friends", "Make or join a room", buttons = listOf(CaseButton("A", "Make a room", gold = true) { act.mode("social") }, CaseButton("X", "Join with a code") { act.mode("social") })) {
        Text("Make a room and send your friend the code, or type the code they sent you.", style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, lineHeight = 21.sp, color = Color(0xFFE6DCC8)))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Slot("Host", "Make a room", "You get a code to share", Modifier.weight(1f)) { act.mode("social") }
            Slot("Guest", "Join a room", "Type your friend's code", Modifier.weight(1f)) { act.mode("social") }
        }
    }

@Composable
private fun GameCase(g: AdventureGame, act: PlayHomeActions) =
    ShowcaseCase(g.caseEyebrow, g.caseTitle, buttons = listOf(CaseButton("A", "Play", gold = true) { act.mode(g.id) })) {
        Text(g.blurb, style = TextStyle(fontFamily = P.Sans, fontSize = 14.sp, lineHeight = 21.sp, color = Color(0xFFEDE7DA)))
        g.facts.forEach { (k, v) -> CaseFact(k, v) }
    }

/** Under a game's case: each game's achievements, only those that report them, and what they count toward. Nothing invented. */
@Composable
private fun GameStrip() {
    val shown = Adventures.readyGames().mapNotNull { g -> runCatching { g.progress() }.getOrNull()?.let { g to it } }
    if (shown.isEmpty()) return
    Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp).padding(bottom = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            shown.forEach { (g, p) -> val sh = RoundedCornerShape(Rule.Radius.Button)
                Column(Modifier.weight(1f).clip(sh).background(Color(0x47000000)).border(1.dp, Color.White.copy(alpha = .08f), sh).padding(horizontal = 12.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(g.name.uppercase(), style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = .1.em, color = P.Gold), maxLines = 1)
                        Text("${p.earned}", style = TextStyle(fontFamily = P.Sans, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = P.Ink))
                    }
                    Text("Achievements earned", style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = CaseMuted))
                }
            }
        }
        Text("Every Adventure achievement counts toward free packs.", style = TextStyle(fontFamily = P.Sans, fontSize = 12.sp, color = CaseMuted))
    }
}
