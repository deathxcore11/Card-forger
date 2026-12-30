package dev.cardstashy.nativeplay.ui

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.GraphicsContext
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.invalidateDraw
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalGraphicsContext
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

/** How something that lay over a page goes away: back the way it came. */
enum class Leave(val ms: Int) {
    /** A page of its own over everything (a card held up to read): it fades. */
    FADE(140),
    /** A centred card recedes, keeping its surface solid. */
    BACK(160),
    /** A sheet on the bottom edge slides down, past the navigation inset. */
    SINK(200),
    /** A tray as wide as the screen: down over the edge it came from. */
    DROP(200),
}

/** Where a leaving thing stands at [p] (0..1) of its way out, [h] px tall. */
internal object LeaveMoves {
    class At(val y: Float, val scale: Float, val alpha: Float)
    private val out = CubicBezierEasing(.4f, 0f, 1f, 1f)
    fun at(how: Leave, p: Float, h: Float): At { val e = out.transform(p); return when (how) {
        Leave.FADE -> At(0f, 1f, 1f - p)
        Leave.BACK -> At(0f, 1f - e, 1f)
        Leave.SINK, Leave.DROP -> At(e * h, 1f, 1f)
    } }
}

/** What has closed and is still on its way out, as it was last drawn. The thing itself no longer runs and takes no touch. */
@Stable
internal class Leaving(private val gc: GraphicsContext) {
    /** [shade]: how dark the scrim had become when it closed (a sheet closed as it opens never had all of it). */
    class Ghost(val layer: GraphicsLayer, val at: Offset, val how: Leave, val scrim: Color, val shade: Float) { val p = mutableFloatStateOf(0f) }
    val ghosts = mutableStateListOf<Ghost>()
    /** Draws them again in this very frame, the one the thing itself is already missing from. */
    var redraw: () -> Unit = {}
    private var closed = false
    fun layer() = gc.createGraphicsLayer()
    fun release(l: GraphicsLayer) = gc.releaseGraphicsLayer(l)
    fun add(g: Ghost) { if (closed) release(g.layer) else { ghosts.add(g); redraw() } }
    fun drop(g: Ghost) { if (ghosts.remove(g)) release(g.layer) }
    fun close() { closed = true; ghosts.toList().forEach(::drop) }
    fun draw(scope: DrawScope) = with(scope) { ghosts.forEach { g ->
        val p = g.p.floatValue; val l = g.layer
        val travel = if (g.how == Leave.SINK) size.height - g.at.y else l.size.height.toFloat()
        val at = LeaveMoves.at(g.how, p, travel.coerceAtLeast(0f))
        if (g.scrim.alpha > 0f) drawRect(g.scrim, alpha = (1f - p) * g.shade)
        l.topLeft = IntOffset(g.at.x.roundToInt(), g.at.y.roundToInt()); l.pivotOffset = Offset(l.size.width / 2f, l.size.height / 2f)
        l.translationY = at.y; l.scaleX = at.scale; l.scaleY = at.scale; l.alpha = at.alpha
        drawLayer(l)
    } }
}

/** This window's own (null where nothing draws what leaves, as in a screen drawn on its own). */
internal val LocalLeaving = staticCompositionLocalOf<Leaving?> { null }

/** Around a window's whole content: what closes anywhere in [content] is drawn over it until it is gone. */
@Composable
internal fun LeavingHost(content: @Composable () -> Unit) {
    val gc = LocalGraphicsContext.current
    val leaving = remember(gc) { Leaving(gc) }
    DisposableEffect(leaving) { onDispose { leaving.close() } }
    CompositionLocalProvider(LocalLeaving provides leaving) {
        Box(Modifier.fillMaxSize()) {
            Box(Modifier.fillMaxSize()) { content() }
            // A layer of its own: only this is drawn again while something leaves, never the page under it.
            Box(Modifier.fillMaxSize().graphicsLayer().then(GhostElement(leaving)))
        }
    }
    Ways(leaving)
}

@Composable
private fun Ways(leaving: Leaving) { leaving.ghosts.forEach { g -> key(g) { LaunchedEffect(g) { steady(g.how.ms) { g.p.floatValue = it }; leaving.drop(g) } } } }

private data class GhostElement(val leaving: Leaving) : ModifierNodeElement<GhostNode>() {
    override fun create() = GhostNode(leaving)
    override fun update(node: GhostNode) { node.take(leaving) }
}
private class GhostNode(var leaving: Leaving) : Modifier.Node(), DrawModifierNode {
    fun take(l: Leaving) { leaving.redraw = {}; leaving = l; onAttach(); invalidateDraw() }
    override fun onAttach() { leaving.redraw = { if (isAttached) invalidateDraw() } }
    override fun onDetach() { leaving.redraw = {} }
    override fun ContentDrawScope.draw() { drawContent(); leaving.draw(this) }
}

private const val SCRIM_MS = 180

/** When this closes it goes [how], and the [scrim] that lay under it with it. Put it before [comes], the clip and the background. */
internal fun Modifier.leaves(how: Leave, scrim: Color = Color.Transparent): Modifier = composed {
    val leaving = LocalLeaving.current
    val ctx = LocalContext.current
    if (leaving == null || Motion.still || remember { Playmats.reduced(ctx) }) return@composed this
    val layer = remember(leaving) { leaving.layer() }
    val at = remember { arrayOf(Offset.Zero) }
    val born = remember { System.nanoTime() }
    DisposableEffect(layer) { onDispose {
        if (layer.size.width <= 0 || layer.size.height <= 0) leaving.release(layer)
        else leaving.add(Leaving.Ghost(layer, at[0], how, scrim, ((System.nanoTime() - born) / (SCRIM_MS * 1_000_000f)).coerceIn(0f, 1f)))
    } }
    onGloballyPositioned { at[0] = it.positionInRoot() }.drawWithContent { layer.record { this@drawWithContent.drawContent() }; drawLayer(layer) }
}

/** The way in, for something that has none of its own: [how] backwards. */
internal fun Modifier.comes(how: Leave): Modifier = composed {
    val ctx = LocalContext.current
    if (Motion.still || remember { Playmats.reduced(ctx) }) return@composed this
    val p = remember { mutableFloatStateOf(0f) }
    val bottom = if (how == Leave.SINK) androidx.compose.foundation.layout.WindowInsets.safeDrawing else null
    LaunchedEffect(Unit) { steady(if (how == Leave.DROP || how == Leave.SINK) 240 else 180) { p.floatValue = it } }
    graphicsLayer {
        val left = 1f - ARRIVE.transform(p.floatValue)
        when (how) {
            Leave.DROP -> translationY = left * size.height
            Leave.SINK -> translationY = left * (size.height + 8.dp.toPx() + (bottom?.getBottom(this) ?: 0))
            Leave.BACK -> { scaleX = 1f - left; scaleY = scaleX }
            Leave.FADE -> alpha = minOf(1f, p.floatValue * 2.2f)
        }
    }
}
private val ARRIVE = CubicBezierEasing(.16f, .9f, .24f, 1f)

/** The dark under a sheet, fading in as it opens. */
internal fun Modifier.scrimIn(color: Color): Modifier = composed {
    val ctx = LocalContext.current
    val p = remember { mutableFloatStateOf(if (Motion.still || Playmats.reduced(ctx)) 1f else 0f) }
    LaunchedEffect(Unit) { if (p.floatValue < 1f) steady(SCRIM_MS) { p.floatValue = it } }
    drawBehind { drawRect(color, alpha = p.floatValue) }
}
