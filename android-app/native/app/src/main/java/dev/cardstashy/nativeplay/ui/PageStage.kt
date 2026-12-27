package dev.cardstashy.nativeplay.ui

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.GraphicsContext
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalGraphicsContext
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.toIntSize

/** How one page gives way to the next. */
enum class PageMove(val ms: Int) {
    /** At once (a page with a camera or a web page, which can't be drawn a second time). */
    CUT(0),
    /** Into something on this page, and back out of it the way it came. */
    DEEPER(300), BACK(280),
    /** Another place on the same menu, to the right or left of this one: the menu stays where it is. */
    RIGHT(240), LEFT(240),
    /** Between Play and Collection, and anything with no side to it. */
    MELT(260),
    /** Into a match, and out of it. */
    DIVE(420), SURFACE(340),
}

/**
 * Where a page's drawing stands at [p] (0..1) of a move: how far it is shifted (dp, on a page [w] dp wide), its size and how much of it
 * shows. [ghost] is the page being left, which no longer runs; it lies over the new one when [ghostOver] says so.
 */
internal object PageMoves {
    class At(val x: Float = 0f, val scale: Float = 1f, val alpha: Float = 1f, val dark: Float = 0f)
    private val ease = CubicBezierEasing(.2f, 0f, 0f, 1f)
    private fun part(p: Float, from: Float, to: Float) = ((p - from) / (to - from)).coerceIn(0f, 1f)
    private fun far(w: Float) = minOf(72f, w * .14f)
    fun ghostOver(m: PageMove) = m == PageMove.BACK || m == PageMove.DIVE || m == PageMove.SURFACE

    fun page(m: PageMove, p: Float, w: Float): At { val e = ease.transform(p); return when (m) {
        PageMove.DEEPER -> At(x = (1f - e) * far(w), alpha = part(p, 0f, .5f))
        PageMove.BACK -> At(x = (e - 1f) * 24f)
        PageMove.RIGHT -> At(x = (1f - e) * 30f, alpha = part(p, 0f, .6f))
        PageMove.LEFT -> At(x = (e - 1f) * 30f, alpha = part(p, 0f, .6f))
        PageMove.MELT -> At(scale = 1.015f - .015f * e, alpha = part(p, 0f, .8f))
        PageMove.SURFACE -> At(scale = 1.04f - .04f * e)
        PageMove.CUT, PageMove.DIVE -> At()
    } }
    fun ghost(m: PageMove, p: Float, w: Float): At { val e = ease.transform(p); return when (m) {
        PageMove.DEEPER -> At(x = -24f * e, dark = .34f * e)
        PageMove.BACK -> At(x = far(w) * e, alpha = 1f - part(p, .05f, .6f))
        PageMove.DIVE -> At(scale = 1f + .16f * p * p * (3f - 2f * p), alpha = 1f - part(p, .15f, .85f))
        PageMove.SURFACE -> At(scale = 1f - .05f * e, alpha = 1f - part(p, 0f, .7f))
        PageMove.CUT, PageMove.RIGHT, PageMove.LEFT, PageMove.MELT -> At()
    } }

    /** The most a slow frame moves the page on: a hitch as the new page is built makes the move longer, never a jump. */
    const val STEP_MS = 34f
}

/** Takes [on] from 0 to 1 over [ms] of drawn frames: a slow frame makes the move longer, never a jump. */
internal suspend fun steady(ms: Int, on: (Float) -> Unit) {
    var last = withFrameNanos { it }; var t = 0f
    while (t < ms) { val now = withFrameNanos { it }; t += ((now - last) / 1_000_000f).coerceIn(0f, PageMoves.STEP_MS); last = now; on((t / ms).coerceIn(0f, 1f)) }
}

/** How far the arriving page is shifted sideways right now, in px: what both pages share (the menu, the wallet) takes it back out. */
internal object PageShift { val x = mutableFloatStateOf(0f) }

/** This part stands still while the pages around it change places. */
internal fun Modifier.pageStill() = graphicsLayer { translationX = -PageShift.x.floatValue }

/**
 * The stage every page of the app stands on. A page you leave stops running at once and stays only as its last drawing, so the page that
 * arrives has the phone to itself; it takes touches from its first frame. [move] says how the two change places.
 */
@Composable
fun PageStage(page: Any, move: (from: Any, to: Any) -> PageMove, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    val gc = LocalGraphicsContext.current
    val ctx = LocalContext.current
    val s = remember(gc) { PageStageState(gc) }
    DisposableEffect(s) { onDispose { s.close() } }
    val density = LocalDensity.current.density
    SideEffect { s.density = density; s.arrive(page) { from -> if (Motion.still || Playmats.reduced(ctx)) PageMove.CUT else move(from, page) } }
    LaunchedEffect(s.turn) { s.run() }
    Box(modifier.fillMaxSize().drawWithContent {
        val ghost = s.ghost?.takeIf { it.size == size.toIntSize() }; val m = s.move
        if (ghost == null) { drawContent(); return@drawWithContent }
        val over = PageMoves.ghostOver(m); val at = PageMoves.ghost(m, s.p.floatValue, size.width / density)
        if (over) drawContent()
        ghost.topLeft = IntOffset.Zero; ghost.pivotOffset = Offset(size.width / 2, size.height / 2)
        ghost.translationX = at.x * density; ghost.scaleX = at.scale; ghost.scaleY = at.scale; ghost.alpha = at.alpha
        drawLayer(ghost)
        if (at.dark > 0f) drawRect(Color.Black, alpha = at.dark)
        if (!over) drawContent()
    }) {
        Box(Modifier.fillMaxSize().graphicsLayer {
            val m = s.move; if (m == PageMove.CUT) return@graphicsLayer
            val at = PageMoves.page(m, s.p.floatValue, size.width / density)
            translationX = at.x * density; scaleX = at.scale; scaleY = at.scale; alpha = at.alpha
        }.drawWithContent { val l = s.front; l.record { this@drawWithContent.drawContent() }; drawLayer(l) }) { content() }
    }
}

internal class PageStageState(private val gc: GraphicsContext) {
    /** The page on show, as it was last drawn. */
    var front by mutableStateOf(gc.createGraphicsLayer()); private set
    var ghost by mutableStateOf<GraphicsLayer?>(null); private set
    var move by mutableStateOf(PageMove.CUT); private set
    val p = mutableFloatStateOf(1f)
    /** One more for each page that arrived. */
    var turn by mutableIntStateOf(0); private set
    var density = 1f
    private var page: Any? = null

    /** Called as a composition is applied, before the new page's first drawing: what [front] holds is still the old page. */
    fun arrive(to: Any, how: (from: Any) -> PageMove) {
        val from = page; if (from == to) return
        page = to; if (from == null) return
        drop()
        val m = how(from)
        val old = front
        front = gc.createGraphicsLayer()
        if (m == PageMove.CUT) gc.releaseGraphicsLayer(old) else ghost = old
        p.floatValue = if (m == PageMove.CUT) 1f else 0f; move = m; shift(); turn++
    }

    suspend fun run() {
        val m = move; val mine = turn; if (m == PageMove.CUT) return
        try {
            steady(m.ms) { p.floatValue = it; shift() }
        } finally { if (turn == mine) { p.floatValue = 1f; drop() } } // a newer page has its own drawing to let go
    }

    private fun shift() { PageShift.x.floatValue = if (move == PageMove.LEFT || move == PageMove.RIGHT) PageMoves.page(move, p.floatValue, 0f).x * density else 0f }
    private fun drop() { ghost?.let { ghost = null; gc.releaseGraphicsLayer(it) }; move = PageMove.CUT; PageShift.x.floatValue = 0f }
    fun close() { drop(); gc.releaseGraphicsLayer(front) }
}
