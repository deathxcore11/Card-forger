package dev.cardstashy.nativeplay.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.BiasAlignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import dev.cardstashy.nativeplay.play.PlayMath
import dev.cardstashy.nativeplay.play.PlayRules
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * Play home on one screen, "your deck is the stage" (Randall, 26 Dec: the two games off the bottom, and "make the look and feel way
 * better" within the app's art). Quick Play is the page: the deck's own art in a gold frame, its real cards fanned in front, its name
 * and one big Play. A swipe turns through the decks that can play now, your own first and then the free Commander decks, so there is
 * always one ready. Practice, Friends and Story are three art tiles under it, one tap each, and today's quest closes the page.
 *
 * Every move here is drawn in graphics layers that read their state while drawing: a swipe never lays the page out again.
 */
private object StageLook {
    val Ink = PlayColors.Ink
    val Soft = PlayColors.Soft
    val Gold = PlayColors.Gold
    val Deep = PlayColors.Deep
    val shape: Shape = RoundedCornerShape(24.dp)
    val edge = Brush.verticalGradient(0f to PlayColors.Gold.copy(alpha = .85f), .45f to Palette.GoldBright.copy(alpha = .35f), 1f to Palette.GoldBright.copy(alpha = .65f))
    val edgeQuiet = Brush.verticalGradient(0f to PlayColors.Gold.copy(alpha = .502f), .5f to Palette.GoldBright.copy(alpha = .18f), 1f to Palette.GoldBright.copy(alpha = .35f))
    val shadow = Shadow(Rule.Cause.Shade, Offset(0f, 3f), 14f)
    val name get() = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, color = Ink, shadow = shadow)
    fun sans(size: Int, weight: FontWeight, color: Color) = TextStyle(fontFamily = Type.Sans, fontWeight = weight, fontSize = size.sp, color = color, shadow = shadow)
    /** The art behind the cards: a little richer, never washed out. */
    val art = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(1.14f) })
    /** The page's own backdrop: the same art, blurred once, half as bright and a third richer. */
    val bleed = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(1.35f)
        timesAssign(ColorMatrix(floatArrayOf(.46f, 0f, 0f, 0f, 0f, 0f, .46f, 0f, 0f, 0f, 0f, 0f, .46f, 0f, 0f, 0f, 0f, 0f, 1f, 0f))) })
}

/** The deck the player last turned the stage to or played, kept on the device, and whether the page has already dealt itself in this launch. */
internal object StagePick {
    private const val KEY = "home-stage-deck"
    @Volatile var dealt = false
    private fun prefs(c: android.content.Context) = c.applicationContext.getSharedPreferences("play", android.content.Context.MODE_PRIVATE)
    private fun key(guest: Boolean) = if (guest) "$KEY-starter" else KEY
    fun last(c: android.content.Context, guest: Boolean = false): String? = runCatching { prefs(c).getString(key(guest), null) }.getOrNull()
    fun keep(c: android.content.Context, id: String, guest: Boolean = false) { runCatching { prefs(c).edit().putString(key(guest), id).apply() } }
    /** Where the stage opens: the deck it was left on, else the first one Quick Play can start. */
    fun start(decks: List<HomeDeck>, last: String?): Int = decks.indexOfFirst { it.id == last }.takeIf { it >= 0 } ?: decks.indexOfFirst { it.missing == 0 }.coerceAtLeast(0)
}

/**
 * The stage turns through the decks by itself (Randall, 26 Dec: "it rotates the decks you have available"): a deck every
 * [DWELL_MS], round and round, until the player turns it to one of their own choosing. It waits while a finger is down and rests when
 * nobody has touched the app for a while. Pure sums, so plain tests can walk them.
 */
internal object StageTurn {
    const val DWELL_MS = 7_000L
    const val REST_MS = 180_000L
    const val AUTO_MS = 980
    /** How long the stage rests on a deck before its match is made ready: longer than a flick through several. */
    const val READY_MS = 900L
    const val TAP_MS = 640
    /** The row of pages is so long that both ends are out of reach: the decks go round either way. */
    const val PAGES = 100_000
    val ease = androidx.compose.animation.core.CubicBezierEasing(.45f, 0f, .12f, 1f)
    fun pages(n: Int) = if (n > 1) PAGES else 1
    /** The page to open on for deck [at] of [n]. */
    fun page(n: Int, at: Int) = if (n <= 1) 0 else PAGES / 2 - PAGES / 2 % n + at
    /** The deck on [page]. */
    fun deck(page: Int, n: Int) = if (n <= 0) -1 else Math.floorMod(page, n)
    private const val LATE_MS = 520L
    /** The page a press of Play means: just after the stage turned by itself, the one it turned from, for the finger was already on its way. */
    fun meant(now: Long, turnedAt: Long, from: Int, page: Int) = if (turnedAt > 0 && now - turnedAt in 0..LATE_MS) from else page
}

/** How the page shares its height (dp). Pure, so a plain test can walk every phone. */
internal data class StageRoom(val tiles: Int, val quest: Boolean, val scroll: Boolean) {
    companion object {
        const val HERO_MIN = 236
        /** [room]: what is left under the wallet. The quest card shows when the deck still has the larger share. */
        fun of(room: Int, wide: Boolean): StageRoom {
            val quest = room >= if (wide) 520 else 540
            val tiles = when { wide -> (room / 4).coerceIn(120, 190); room >= 620 -> 150; room >= 540 -> 128; room >= 440 -> 124; else -> 100 }
            val hero = room - tiles - 10 - if (quest) 122 else 0
            return StageRoom(tiles, quest && hero >= HERO_MIN, hero < HERO_MIN && !(quest && hero + 122 >= HERO_MIN))
        }
    }
}

/**
 * The page under the top bar. [low]: a handheld or a phone held sideways, where everything stays on one screen: the deck on the left, the
 * other ways to play and today's quest beside it. [barred]: the top bar has the room and carries the wallet, so the stage has its height.
 */
@Composable
internal fun DeckStage(d: PlayHomeData, act: PlayHomeActions, purse: PlayMath.Purse?, level: PlayMath.Level?, mode: String,
                       onShown: (HomeDeck?) -> Unit, top: Dp, low: Boolean = false, barred: Boolean = low,
                       remote: StageRemote = StageRemote(), onSignIn: (() -> Unit)? = null) {
    val ctx = LocalContext.current
    val guest = onSignIn != null
    val story = d.rules.acts.firstOrNull { it.act == d.story.act } ?: d.rules.acts.firstOrNull()
    val decks = remember(d.decks, d.deck) { d.decks.ifEmpty { listOfNotNull(d.deck) } }
    val n = decks.size
    // A placeholder cannot become a distant lazy page while Compose is retiring it.
    // Start the real carousel on its chosen deck as soon as multiple decks arrive.
    androidx.compose.runtime.key(guest, n > 1) {
        val list = rememberUpdatedState(decks); val shownNow = rememberUpdatedState(onShown)
        val pager = rememberPagerState(initialPage = remember { StageTurn.page(n, StagePick.start(decks, StagePick.last(ctx, guest))) }) { StageTurn.pages(list.value.size) }
        val still = Motion.still || remember { Playmats.reduced(ctx) }
        val hold = remember { StageHold() }
        // Decks arrive after the page does (your saved decks are read off the device, the free ones from the app): until the stage has turned,
        // it goes to the deck it was left on; after that it keeps the deck it is on.
        LaunchedEffect(decks) {
            val keep = hold.shown?.takeIf { id -> hold.moved && decks.any { it.id == id } } ?: StagePick.last(ctx, guest)
            val page = StageTurn.page(n, StagePick.start(decks, keep))
            if (n > 0 && (pager.currentPage >= StageTurn.pages(n) || (n > 1 && pager.currentPage < n) || StageTurn.deck(pager.currentPage, n) != StageTurn.deck(page, n))) pager.requestScrollToPage(page)
        }
        LaunchedEffect(pager) { snapshotFlow { list.value.let { l -> l.getOrNull(StageTurn.deck(pager.currentPage, l.size)) } }.collect { hold.shown = it?.id; shownNow.value(it) } }
        // Turned by hand: that deck stays, now and the next time the app opens.
        LaunchedEffect(pager) { pager.interactionSource.interactions.collect { if (it is androidx.compose.foundation.interaction.DragInteraction.Start) { hold.moved = true; hold.chosen = true } } }
        LaunchedEffect(pager) { snapshotFlow { pager.settledPage }.collect { p -> if (hold.chosen) list.value.let { l -> l.getOrNull(StageTurn.deck(p, l.size)) }?.let { StagePick.keep(ctx, it.id, guest) } } }
        // The deck the stage rests on gets its opponent while the player looks at it, so Play opens the match on the press.
        val hands = rememberUpdatedState(act)
        LaunchedEffect(pager, decks, d.quiet) { if (!d.quiet) snapshotFlow { pager.settledPage }.collectLatest { p ->
            val deck = decks.getOrNull(StageTurn.deck(p, n)) ?: return@collectLatest
            kotlinx.coroutines.delay(StageTurn.READY_MS); if (deck.missing == 0) hands.value.ready(deck.id, hold.chosen || !hold.moved) } }
        // Turning by itself.
        if (n > 1 && !still && !d.quiet) LaunchedEffect(decks) {
            var waited = 0L
            while (!hold.chosen) {
                kotlinx.coroutines.delay(250)
                if (hold.down || pager.isScrollInProgress) { waited = 0; continue }
                waited += 250; if (waited < StageTurn.DWELL_MS || android.os.SystemClock.uptimeMillis() - hold.touched > StageTurn.REST_MS) continue
                waited = 0; hold.moved = true; hold.from = pager.currentPage; hold.turnedAt = android.os.SystemClock.uptimeMillis()
                launch { GlassGround.glint() }
                pager.animateScrollToPage(pager.currentPage + 1, animationSpec = tween(StageTurn.AUTO_MS, easing = StageTurn.ease))
            }
        }
        val scope = rememberCoroutineScope()
        val turn = { by: Int -> hold.moved = true; hold.chosen = true
            // Pressed just as the stage turned by itself: one deck from the one the finger was aimed at, never two.
            val to = StageTurn.meant(android.os.SystemClock.uptimeMillis(), hold.turnedAt, hold.from, pager.targetPage) + by; hold.turnedAt = 0L
            scope.launch { if (still) pager.scrollToPage(to) else { launch { GlassGround.glint() }; pager.animateScrollToPage(to, animationSpec = tween(StageTurn.TAP_MS, easing = StageTurn.ease)) } }; Unit }
        val play = {
            val deck = decks.getOrNull(StageTurn.deck(StageTurn.meant(android.os.SystemClock.uptimeMillis(), hold.turnedAt, hold.from, pager.currentPage), n))
            if (deck != null) StagePick.keep(ctx, deck.id, guest)
            StageModes.play("quick", deck, act) }
        androidx.compose.runtime.SideEffect { remote.play = play; remote.turn = if (n > 1) turn else { _ -> } }
        // The page deals itself in once per launch: the fan opens and the tiles rise into place. Reduced motion shows it at rest.
        val deal = remember { Animatable(if (still || StagePick.dealt) 1f else 0f) }
        LaunchedEffect(Unit) { if (deal.value < 1f) deal.animateTo(1f, spring(dampingRatio = .82f, stiffness = 130f)); StagePick.dealt = true }
        val lean = rememberLean()

        BoxWithConstraints(Modifier.fillMaxSize().stageHold(hold).testTag("playStage")) {
            val wide = maxWidth >= 600.dp
            val side = low || wide && maxHeight < maxWidth * .75f
            val room = (maxHeight - top - 6.dp - 12.dp - (if (barred) 0.dp else 56.dp + 12.dp)).value.toInt()
            val plan = StageRoom.of(if (guest) room - 60 else room, wide)
            val hero = @Composable { m: Modifier -> DeckHero(decks, pager, mode == "quick", { deal.value }, lean, act, play, turn, low, m) }
            val battles = story?.battles ?: 0
            val tile = @Composable { key: String, i: Int, m: Modifier ->
                val line = if (guest && key == "story") "Solo campaign" else StageModes.line(key, d.story.won, battles, d.story.done)
                StageTile(key, StageModes.name(key), if (key == "story") story?.art else modeArt(key), line,
                    on = mode == key, across = side, small = low, pips = if (!guest && key == "story" && battles in 2..12) minOf(d.story.won, battles).let { if (d.story.done) battles else it } to battles else null,
                    modifier = m.graphicsLayer { val p = ((deal.value - .12f * i) / (1f - .12f * i)).coerceIn(0f, 1.1f); alpha = p.coerceIn(0f, 1f); translationY = (1f - p) * 22.dp.toPx() }) { StageModes.play(key, d.deck, act) }
            }
            if (low) Row(Modifier.fillMaxSize().padding(start = 16.dp, end = 16.dp, top = top + 2.dp, bottom = 8.dp).widthIn(max = 1180.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                hero(Modifier.weight(1.62f).fillMaxHeight())
                Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SIDE_MODES.forEachIndexed { i, key -> tile(key, i, Modifier.fillMaxWidth().weight(1f)) }
                    if (onSignIn != null) StageSignIn(onSignIn) else QuestCard(d, act, Modifier.fillMaxWidth(), line = true)
                }
            } else Column(Modifier.fillMaxSize().padding(top = if (barred) (top - 6.dp).coerceAtLeast(0.dp) else top + 6.dp, bottom = 12.dp).let { if (plan.scroll) it.verticalScroll(rememberScrollState()) else it },
                horizontalAlignment = Alignment.CenterHorizontally) {
                if (!barred && purse != null) Box(Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(horizontal = 16.dp)) {
                    PurseRow(purse, onCoins = { act.view("shop") }, onSeals = { act.view("forge") }, onPacks = { act.view("packs") }, level = level)
                }
                val page = Modifier.padding(start = 16.dp, end = 16.dp, top = if (barred) 0.dp else 12.dp)
                if (side) Row(Modifier.weight(1f).widthIn(max = 1180.dp).fillMaxWidth().then(page), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    hero(Modifier.weight(1.5f).fillMaxHeight())
                    Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        SIDE_MODES.forEachIndexed { i, key -> tile(key, i, Modifier.fillMaxWidth().weight(1f)) }
                        if (onSignIn != null) StageSignIn(onSignIn) else if (room >= 440) QuestCard(d, act, Modifier.fillMaxWidth())
                    }
                } else Column((if (plan.scroll) Modifier else Modifier.weight(1f)).widthIn(max = 720.dp).fillMaxWidth().then(page), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    hero((if (plan.scroll) Modifier.height(StageRoom.HERO_MIN.dp) else Modifier.weight(1f)).fillMaxWidth())
                    Row(Modifier.fillMaxWidth().height(plan.tiles.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        SIDE_MODES.forEachIndexed { i, key -> tile(key, i, Modifier.weight(1f).fillMaxHeight()) }
                    }
                    if (onSignIn != null) StageSignIn(onSignIn) else if (plan.quest) QuestCard(d, act, Modifier.fillMaxWidth())
                }
            }
        }
    }
}

/** The controller's hands on the stage: X plays, LB and RB turn it. */
internal class StageRemote { var play: () -> Unit = {}; var turn: (Int) -> Unit = {} }

@Composable
private fun StageSignIn(onSignIn: () -> Unit) {
    val shape = RoundedCornerShape(16.dp)
    Row(Modifier.fillMaxWidth().height(50.dp).dips("Sign in", shape, onClick = onSignIn)
        .background(StageLook.Deep.copy(alpha = .86f)).border(1.dp, StageLook.edgeQuiet, shape)
        .padding(horizontal = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Sign in", style = StageLook.sans(15, FontWeight.Bold, StageLook.Gold), maxLines = 1)
        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            TileLine("Use your decks and earn rewards", StageLook.sans(13, FontWeight.Medium, StageLook.Soft), "Play your decks")
        }
        Icon(SiteIcons.ChevronRight, 18.dp, StageLook.Gold)
    }
}

/** What the stage remembers while the page is open. [chosen]: the player turned it themselves, so it stays. */
internal class StageHold {
    @Volatile var down = false; @Volatile var touched = android.os.SystemClock.uptimeMillis()
    var moved = false; var chosen = false; var shown: String? = null
    var from = 0; var turnedAt = 0L
}

/** Knows whether a finger is on the page, without taking the touch from anything. */
private fun Modifier.stageHold(h: StageHold) = pointerInput(h) { awaitEachGesture {
    awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial); h.down = true
    try { do { val e = awaitPointerEvent(PointerEventPass.Initial) } while (e.changes.any { it.pressed }) } finally { h.down = false; h.touched = android.os.SystemClock.uptimeMillis() }
} }

/** The modes beside Quick Play, in the order they are offered. */
internal val SIDE_MODES = listOf("practice", "social", "story")

/** Quick Play as one gold-edged stage: the deck's art, its cards, its name, and Play. The buttons stand still while the decks turn. */
@Composable
private fun DeckHero(decks: List<HomeDeck>, pager: PagerState, on: Boolean, deal: () -> Float, lean: State<Offset>, act: PlayHomeActions, onPlay: () -> Unit, onTurn: (Int) -> Unit, low: Boolean, modifier: Modifier) {
    val n = decks.size
    val deck = decks.getOrNull(StageTurn.deck(pager.currentPage, n))
    val short = deck != null && deck.missing > 0
    BoxWithConstraints(modifier.testShadow(20.dp, StageLook.shape, spotColor = Palette.GoldBright.copy(alpha = .45f)).clip(StageLook.shape).background(StageLook.Deep).border(1.5.dp, if (on) StageLook.edge else StageLook.edgeQuiet, StageLook.shape).testTag("deckHero")) {
        val tight = maxHeight < 300.dp
        val five = maxWidth >= 540.dp && !low
        // A low, wide stage (the Fold open, a handheld) has its cards beside the words, so they can be twice the size.
        val beside = low || five && maxWidth > maxHeight * 1.65f
        // The words keep the room they need and the cards have the rest.
        val words = if (low) (maxOf(maxWidth * .36f, 166.dp) / maxWidth) else .45f
        val foot = if (tight) 46.dp else 54.dp
        val pad = if (tight) 12.dp else if (beside) 24.dp else 16.dp
        if (n > 0) for (i in (if (n > 1) pager.currentPage - 1..pager.currentPage + 1 else 0..0)) androidx.compose.runtime.key(i) {
            StageArt(decks.getOrNull(StageTurn.deck(i, n))?.cover, { (pager.currentPage - i) + pager.currentPageOffsetFraction }, lean)
        } else StageArt(null, { 0f }, lean)
        // Dark at the head for the labels, open behind the cards, and solid under the name and the buttons.
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(0f to Felt.Bottom.copy(alpha = .72f), .2f to Felt.Bottom.copy(alpha = .3f), .5f to Felt.Bottom.copy(alpha = .35f), .72f to PlayColors.Bleed.copy(alpha = .85f), 1f to PlayColors.Bleed.copy(alpha = .98f))))
        if (beside) Box(Modifier.matchParentSize().background(Brush.horizontalGradient(0f to Felt.Bottom.copy(alpha = .6f), .5f to Felt.Bottom.copy(alpha = 0f))))
        if (n < 2) Box(Modifier.matchParentSize()) {
            DeckPage(deck, { 0f }, deal, lean, tight, five, beside, words,
                head = if (tight) 30.dp else 40.dp, foot = pad + foot + if (tight) 8.dp else 14.dp, start = pad) { act.mode("quick") }
        } else HorizontalPager(pager, Modifier.matchParentSize(), beyondViewportPageCount = 1) { i ->
            DeckPage(decks.getOrNull(StageTurn.deck(i, n)), { (pager.currentPage - i) + pager.currentPageOffsetFraction }, deal, lean, tight, five, beside, words,
                head = if (tight) 30.dp else 40.dp, foot = pad + foot + if (tight) 8.dp else 14.dp, start = pad) { act.mode("quick") }
        }
        Row(Modifier.fillMaxWidth(if (beside) words else 1f).padding(start = maxOf(if (low) 14.dp else 18.dp, pad), end = if (low) 4.dp else 18.dp, top = if (tight) 12.dp else if (beside) 22.dp else 16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(if (short) "PRACTICE" else "QUICK PLAY", style = StageLook.sans(12, FontWeight.Bold, StageLook.Gold).copy(letterSpacing = .16.em), maxLines = 1, softWrap = false, modifier = if (beside && !low) Modifier else Modifier.weight(1f))
            if (!low || short) Text(if (short) "${deck!!.missing} card${if (deck.missing == 1) "" else "s"} missing" else StageModes.line("quick", 0, 0, false), style = StageLook.sans(12, FontWeight.SemiBold, StageLook.Soft), maxLines = 1, softWrap = false)
        }
        Column(Modifier.align(Alignment.BottomStart).fillMaxWidth(if (beside) words else 1f).padding(start = pad, end = if (beside) 8.dp else pad, bottom = pad)) {
            if (beside && n > 1) Row(Modifier.padding(bottom = if (tight) 2.dp else 8.dp).offset(x = (-12).dp), verticalAlignment = Alignment.CenterVertically) {
                Turn(false, Modifier) { onTurn(-1) }
                Text("${StageTurn.deck(pager.currentPage, n) + 1} of $n", style = StageLook.sans(13, FontWeight.SemiBold, StageLook.Soft).copy(fontFeatureSettings = "tnum"), maxLines = 1)
                Turn(true, Modifier) { onTurn(1) }
            }
            Row(Modifier.fillMaxWidth().height(foot), horizontalArrangement = Arrangement.spacedBy(if (low) 8.dp else 10.dp)) {
                val word = if (short) "Practice" else "Play"
                GoldCta(word, Modifier.weight(1.35f).fillMaxHeight().semantics { contentDescription = if (short) "Practice" else "Play, Quick Play" }, radius = 16.dp, pad = if (low) 10.dp else 22.dp, leading = if (low && short) null else ({ PlayGlyph(14.dp) }), onClick = onPlay)
                val change = if (deck != null) "Change deck" else "Pick a deck"
                if (low) Box(Modifier.size(foot).dips(change, RoundedCornerShape(16.dp)) { act.mode("quick") }.background(PlayColors.Backdrop.copy(alpha = .62f)).border(1.dp, Color.White.copy(alpha = .25f), RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) { GlyphMark(Glyphs.Cards, PlayColors.Cream, 22.dp) }
                else Box(Modifier.weight(1f).fillMaxHeight().dips(change, RoundedCornerShape(16.dp)) { act.mode("quick") }.background(PlayColors.Backdrop.copy(alpha = .62f)).border(1.dp, Color.White.copy(alpha = .25f), RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
                    Text(change, style = StageLook.sans(14, FontWeight.Bold, StageLook.Ink), maxLines = 1, softWrap = false)
                }
            }
        }
        if (!beside && n > 1) {
            val up = pad + foot + if (tight) 8.dp else 18.dp
            Turn(false, Modifier.align(Alignment.BottomStart).padding(bottom = up, start = 6.dp)) { onTurn(-1) }
            Turn(true, Modifier.align(Alignment.BottomEnd).padding(bottom = up, end = 6.dp)) { onTurn(1) }
        }
    }
}

/** The previous or next deck, on either side of the deck's name. */
@Composable
private fun Turn(next: Boolean, modifier: Modifier, onClick: () -> Unit) {
    Box(modifier.size(44.dp).dips(if (next) "Next deck" else "Previous deck", CircleShape, true, onClick), contentAlignment = Alignment.Center) {
        Icon(if (next) SiteIcons.ChevronRight else SiteIcons.Back, 24.dp, StageLook.Gold)
    }
}

/**
 * A deck's art behind the stage. It never slides past with its edge showing: the art that is there stays, drifting a little, and the next
 * one comes up through it as the cards travel. [away]: pages from the middle (minus: still to come), read while drawing.
 */
@Composable
private fun androidx.compose.foundation.layout.BoxScope.StageArt(cover: String?, away: () -> Float, lean: State<Offset>) {
    val art = boxArt((cover ?: modeArt("quick"))?.let(homeArt))
    art.painter?.let { Image(it, null, Modifier.matchParentSize().then(art.fit).graphicsLayer {
        val a = away(); val l = lean.value
        // Of two neighbours the first is whole and the second comes over it, whichever way the stage turns.
        alpha = if (a >= 1f || a <= -1f) 0f else if (a >= 0f) 1f else (1f + a).let { it * it * (3f - 2f * it) }
        val k = 1.10f + .10f * abs(a).coerceAtMost(1f); scaleX = k; scaleY = k
        translationX = -a.coerceIn(-1f, 1f) * size.width * .06f - l.x * 10.dp.toPx(); translationY = -l.y * 7.dp.toPx() },
        alignment = BiasAlignment(0f, -.35f), contentScale = ContentScale.Crop, colorFilter = StageLook.art) }
}

/**
 * One deck on the stage: its cards and its name. [away]: pages from the middle (minus: still to come), read while drawing. The cards swing
 * round like a carousel and fold as they leave, the name fades almost in place. [lean] gives the whole stage its depth: the art drifts one way
 * and the cards turn the other as the phone tilts.
 */
@Composable
private fun DeckPage(deck: HomeDeck?, away: () -> Float, deal: () -> Float, lean: State<Offset>, tight: Boolean, five: Boolean, beside: Boolean, words: Float, head: Dp, foot: Dp, start: Dp, onDeck: () -> Unit) {
    Box(Modifier.fillMaxSize().clip(StageLook.shape)) {
        val name = deck?.name ?: "Pick a deck"
        val base = if (beside && tight) 22 else if (five) 30 else if (tight) 20 else 25
        val size = when { name.length <= 16 -> base; name.length <= 24 -> base - 3; else -> base - 6 }
        val title = StageLook.name.copy(fontSize = size.sp, lineHeight = (size + 4).sp)
        val facts = if (deck == null) listOf("Any deck you own, or a free one") else listOf(deck.format, if (deck.count > 0) "${deck.count} cards" else "", if (deck.free) "Free deck" else "").filter { it.isNotBlank() }
        val meta = StageLook.sans(13, FontWeight.SemiBold, StageLook.Soft)
        val open = Modifier.clickable(remember { MutableInteractionSource() }, null, onClick = onDeck)
        // The words travel less than half as far as the cards and are gone before they reach the arrows.
        val text = Modifier.graphicsLayer { val a = away(); translationX = a * 210.dp.toPx(); alpha = (1f - 2.3f * abs(a)).coerceIn(0f, 1f) * deal().coerceIn(0f, 1f) }
        val swing = Modifier.graphicsLayer { val a = away().coerceIn(-1.3f, 1.3f); val l = lean.value; cameraDistance = 14f * density
            rotationY = a * -38f + l.x * 8f; rotationX = -l.y * 6f; val k = 1f - .14f * abs(a); scaleX = k; scaleY = k; translationX = l.x * 5.dp.toPx() - a * this.size.width * .06f }
        if (beside) Row(Modifier.fillMaxSize().then(open)) {
            Column(Modifier.fillMaxWidth(words).padding(start = start, end = if (tight) 4.dp else 12.dp, top = head + if (tight) 4.dp else 16.dp).then(text), verticalArrangement = Arrangement.spacedBy(if (tight) 2.dp else 4.dp)) {
                FitName(name, title)
                Facts(facts, meta)
            }
            // Three large cards read better here than five small ones.
            DeckFan(deck?.fan.orEmpty(), false, away, deal, lean, Modifier.weight(1f).fillMaxHeight().padding(top = 8.dp, bottom = 8.dp, end = 6.dp).then(swing))
        } else Column(Modifier.fillMaxSize().padding(top = head, bottom = foot).then(open), horizontalAlignment = Alignment.CenterHorizontally) {
            DeckFan(deck?.fan.orEmpty(), five, away, deal, lean, Modifier.weight(1f).fillMaxWidth().then(swing))
            androidx.compose.foundation.text.BasicText(name, style = title.copy(textAlign = TextAlign.Center),
                maxLines = 1, overflow = TextOverflow.Ellipsis,
                autoSize = androidx.compose.foundation.text.TextAutoSize.StepBased(minFontSize = 14.sp, maxFontSize = size.coerceAtLeast(15).sp, stepSize = 1.sp),
                modifier = Modifier.padding(horizontal = 48.dp).padding(top = if (tight) 4.dp else 8.dp, bottom = if (tight) 2.dp else 4.dp).then(text))
            Box(Modifier.padding(horizontal = 16.dp).then(text)) { Facts(facts, meta) }
        }
    }
}

/** What a deck is, on one line: as many of [facts] as fit whole, the first always. */
@Composable
private fun Facts(facts: List<String>, style: TextStyle) = BoxWithConstraints {
    val tm = androidx.compose.ui.text.rememberTextMeasurer(); val room = constraints.maxWidth
    val line = remember(facts, style, room) { (facts.size downTo 1).map { facts.take(it).joinToString("  ·  ") }.let { l -> l.firstOrNull { tm.measure(it, style, softWrap = false, maxLines = 1).size.width <= room } ?: l.last() } }
    Text(line, style = style, maxLines = 1, overflow = TextOverflow.Ellipsis)
}

/**
 * The deck's real cards, whole: its commander or cover in the middle, two (four when there is room) behind it. They open like a hand as the
 * deck arrives, and a sheen crosses them as the stage turns or the phone tilts.
 */
@Composable
private fun DeckFan(cards: List<String>, five: Boolean, away: () -> Float, deal: () -> Float, lean: State<Offset>, modifier: Modifier) = BoxWithConstraints(modifier, contentAlignment = Alignment.Center) {
    val n = if (five && cards.size >= 5) 5 else minOf(3, maxOf(cards.size, 1))
    // Whole cards, always: as large as the room allows with the outermost ones still inside it. A narrow stage closes the fan before it shrinks the cards.
    val half = maxWidth / 2 - 8.dp
    val w = minOf(maxHeight * .93f * (488f / 680f), half / (if (n == 5) 1.45f else if (n == 1) .5f else 1.05f)); val h = w * (680f / 488f)
    val spread = if (n == 5) (((half / w) - .845f) / 2f).coerceIn(.30f, .5f) else if (n == 1) 0f else ((half / w) - .68f).coerceIn(.26f, .52f)
    val round = RoundedCornerShape(w * .047f)
    // Back to front: the outer cards, then the pair beside the middle, then the middle one.
    val slots = when (n) { 5 -> listOf(3 to -2, 4 to 2, 1 to -1, 2 to 1, 0 to 0); 3 -> listOf(1 to -1, 2 to 1, 0 to 0); 2 -> listOf(1 to -1, 0 to 0); else -> listOf(0 to 0) }
    for ((i, k) in slots) Box(Modifier.size(w, h).graphicsLayer {
        val a = away().coerceIn(-1.2f, 1.2f); val open = (deal() * (1f - abs(a) * .9f)).coerceIn(0f, 1.15f)
        transformOrigin = TransformOrigin(.5f, 1.05f)
        rotationZ = k * 9.5f * open
        translationX = k * w.toPx() * spread * open
        translationY = -h.toPx() * .012f + abs(k) * h.toPx() * .03f * open + (1f - deal().coerceIn(0f, 1f)) * h.toPx() * .16f
        val s = 1f - abs(k) * .055f; scaleX = s; scaleY = s
        shadowElevation = (if (k == 0) 16.dp else 9.dp).toPx(); shape = round; clip = true
        ambientShadowColor = Color.Black; spotShadowColor = Color.Black
    }.drawWithContent {
        drawContent()
        // The sheen: a band of light lying across the card, off its edge at rest.
        val p = -.35f + (abs(away()) * 1.9f).coerceAtMost(1.7f) + abs(lean.value.x) * 1.5f + k * .05f; if (p <= -.3f || p >= 1.3f) return@drawWithContent
        val x = p * (size.width + size.height * .45f); val band = size.width * .34f
        drawRect(Brush.linearGradient(0f to Color.White.copy(alpha = 0f), .5f to PlayColors.ButtonLight.copy(alpha = .24f), 1f to Color.White.copy(alpha = 0f), start = Offset(x - band, 0f), end = Offset(x, band * .45f)))
    }) {
        CardBack(Modifier.fillMaxSize())
        val p = boxArt(cards.getOrNull(i)?.let(homeArt))
        p.painter?.let { Image(it, null, Modifier.fillMaxSize().then(p.fit), contentScale = ContentScale.Crop) }
    }
}

// Crops shipped with the starter decks. Remote art, when available, paints over these.
private val modeFallback = mapOf("practice" to "Ajani's Pridemate", "social" to "Urza, Lord High Artificer", "story" to "Chandra, Torch of Defiance")

/** A way to play beside Quick Play: its art, its name and one live line. Story shows its battles as pips. */
@Composable
private fun StageTile(key: String, name: String, art: String?, line: String, on: Boolean, across: Boolean, small: Boolean, pips: Pair<Int, Int>?, modifier: Modifier, onClick: () -> Unit) {
    val sh = RoundedCornerShape(Rule.Radius.Panel)
    Box(modifier.dips(name, sh, onClick = onClick).background(Brush.verticalGradient(0f to modeTint(key), .7f to PlayColors.TileTop, 1f to PlayColors.TileBottom))
        .border(if (on) 1.5.dp else 1.dp, if (on) StageLook.edge else StageLook.edgeQuiet, sh)) {
        val context = LocalContext.current
        if (!HomeTest.noPictures) {
            val fallback = remember(context, key) {
                modeFallback[key]?.let { dev.cardstashy.nativeplay.match.DemoDecks.load(context).image(it, crop = true) }
            }
            AssetImage(fallback, Modifier.fillMaxSize(), maxWidth = 560)
        }
        val p = boxArt(art?.let(homeArt))
        p.painter?.let { Image(it, null, Modifier.fillMaxSize().then(p.fit), alignment = modeFocus(key), contentScale = ContentScale.Crop, colorFilter = StageLook.art) }
        Box(Modifier.matchParentSize().background(if (across) Brush.horizontalGradient(0f to PlayColors.Bleed.copy(alpha = .902f), .55f to PlayColors.Bleed.copy(alpha = .55f), 1f to PlayColors.Bleed.copy(alpha = .1f)) else Brush.verticalGradient(.3f to PlayColors.Bleed.copy(alpha = 0f), .62f to PlayColors.Bleed.copy(alpha = .65f), 1f to PlayColors.Bleed.copy(alpha = .96f))))
        Column((if (across) Modifier.align(Alignment.CenterStart).padding(start = if (small) 14.dp else 18.dp, end = 18.dp) else Modifier.align(Alignment.BottomStart).padding(start = 12.dp, end = 10.dp, bottom = 11.dp)), verticalArrangement = Arrangement.spacedBy(if (small) 1.dp else 3.dp)) {
            TileLine(name, StageLook.name.copy(fontSize = if (small) 17.sp else if (across) 21.sp else 16.sp, lineHeight = if (small) 20.sp else if (across) 25.sp else 19.sp), name)
            val short = when (key) {
                "social" -> "Play a friend"
                "practice" -> "Two decks"
                "story" -> if (pips == null) "Campaign" else if (pips.first == pips.second) "Complete" else "Battle ${pips.first + 1}"
                else -> line
            }
            TileLine(line, StageLook.sans(if (across && !small) 14 else 12, FontWeight.Medium, StageLook.Soft)
                .copy(lineHeight = if (across && !small) 18.sp else 15.sp), short)
            if (pips != null) Row(Modifier.padding(top = if (small) 2.dp else 3.dp).widthIn(max = 180.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                repeat(pips.second) { i -> Box(Modifier.weight(1f).height(4.dp).clip(CircleShape).background(if (i < pips.first) StageLook.Gold else Color.White.copy(alpha = .24f))) }
            }
        }
    }
}

/** A tile's one line, a little smaller when the tile is too narrow for it, so the three names beside each other stay level. */
@Composable
private fun TileLine(line: String, style: TextStyle, compact: String) = BoxWithConstraints {
    val tm = androidx.compose.ui.text.rememberTextMeasurer()
    val room = constraints.maxWidth
    val fits = remember(tm, line, style, room) {
        tm.measure(line, style.copy(fontSize = 11.sp), softWrap = false, maxLines = 1).size.width <= room
    }
    androidx.compose.foundation.text.BasicText(if (fits) line else compact, style = style, maxLines = 1, overflow = TextOverflow.Ellipsis,
        autoSize = androidx.compose.foundation.text.TextAutoSize.StepBased(minFontSize = 11.sp, maxFontSize = style.fontSize, stepSize = .5.sp))
}

/** The play mark, in the gold button's ink. */
@Composable
private fun PlayGlyph(size: Dp) = androidx.compose.foundation.Canvas(Modifier.padding(end = 4.dp).size(size)) {
    drawPath(Path().apply { moveTo(this@Canvas.size.width * .1f, 0f); lineTo(this@Canvas.size.width, this@Canvas.size.height / 2); lineTo(this@Canvas.size.width * .1f, this@Canvas.size.height); close() }, PlayColors.ButtonInk)
}

/**
 * Answers the finger at once: the thing dips on the press with the app's one spring and ticks (Settings, Tap vibration), and the
 * controller's ring still draws on it. Only a layer moves.
 */
@Composable
internal fun Modifier.dips(label: String, shape: Shape, enabled: Boolean = true, onClick: () -> Unit): Modifier {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val hf = LocalHapticFeedback.current
    LaunchedEffect(pressed) { if (pressed && AppSettings.haptics) hf.performHapticFeedback(HapticFeedbackType.TextHandleMove) }
    val k = animateFloatAsState(if (pressed) .965f else 1f, Site.spring(), label = "dip")
    return this.graphicsLayer { scaleX = k.value; scaleY = k.value }.clip(shape)
        .clickable(press, PadFocus.Ring, enabled = enabled, onClick = onClick).semantics { contentDescription = label }
}

/** The page behind the stage: the shown deck's art, blurred once and kept, deep enough that the wallet and the menu always read. */
@Composable
internal fun StageBleed(url: String?) {
    val ctx = LocalContext.current
    val ready = remember(url) { if (url == null || HomeTest.noPictures) null else Aura.cachedSoft(url) ?: (homeArt(url) as? ImageBitmap)?.let { softOf(it.asAndroidBitmap()).also { b -> Aura.keepSoft(url, b) } } }
    val soft = if (url == null || HomeTest.noPictures) null
        else produceState(ready, url) { value = ready ?: Aura.cachedSoft(url) ?: softArt(ctx, url)?.also { Aura.keepSoft(url, it) } }.value
    Box(Modifier.fillMaxSize()) {
        Box(Modifier.matchParentSize().background(Brush.radialGradient(listOf(PlayColors.ButtonMuted, Site.Bg), radius = 1400f)))
        GlassOver(soft)
        androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) { ground(GlassGround.was, 1f); ground(GlassGround.now, GlassGround.turn) }
        Box(Modifier.matchParentSize().background(Brush.verticalGradient(0f to PlayColors.Foot.copy(alpha = .55f), .3f to PlayColors.Backdrop.copy(alpha = .15f), .75f to PlayColors.Backdrop.copy(alpha = .6f), 1f to Site.Bg)))
    }
}

/** One blurred picture across the whole page, cropped to fill it, 1.12 larger: the sum the glass undoes to find what is behind it. */
private fun androidx.compose.ui.graphics.drawscope.DrawScope.ground(b: ImageBitmap?, alpha: Float) {
    if (b == null || alpha <= 0f) return
    val k = maxOf(size.width / b.width, size.height / b.height) * 1.12f; val w = b.width * k; val h = b.height * k
    drawImage(b, dstOffset = androidx.compose.ui.unit.IntOffset(((size.width - w) / 2).toInt(), ((size.height - h) / 2).toInt()), dstSize = androidx.compose.ui.unit.IntSize(w.toInt() + 1, h.toInt() + 1), alpha = alpha, colorFilter = StageLook.bleed, filterQuality = FilterQuality.High)
}
