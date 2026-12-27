package dev.cardstashy.nativeplay.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import kotlin.math.abs

/** One place on a bar: its word and its symbol. */
internal class BarItem(val label: String, val glyph: Glyph, val fly: String? = null)

/**
 * The bar at the foot of the app: solid one-colour symbols on the page's own dark, under one fine line. Where you are is gold, and a short
 * bright piece of the line stands over it; it slides to the place you choose while the gold rises through that symbol.
 *
 * [key]: one bar shown on several pages (each page draws its own), so the line slides on from the place the last page left it.
 * [slim]: a wide, low screen (a handheld): one line, the word beside the symbol, 28 dp shorter. [upright]: a rail down the left edge.
 * [fade]: the page above it scrolls, so its end goes dark under the bar instead of being cut by it.
 */
@Composable
internal fun GlassBar(key: String, items: List<BarItem>, active: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier, slim: Boolean = false, upright: Boolean = false, fade: Boolean = true, dark: Boolean = true, gold: Color = if (dark) BarGold else Site.Gold, ground: Color = Color(0xFF0B0D12)) {
    val ctx = LocalContext.current
    val still = Motion.still || remember { Playmats.reduced(ctx) }
    val from = remember { (BarMemory.at[key] ?: active).takeIf { it in items.indices } ?: active }
    val at = remember { Animatable(from.toFloat()) }
    val lit = remember(items.size) { items.indices.map { Animatable(if (it == from) 1f else 0f) } }
    LaunchedEffect(active) {
        val moved = BarMemory.at[key] != null && BarMemory.at[key] != active; if (active >= 0) BarMemory.at[key] = active
        if (still || !moved) { if (active >= 0) at.snapTo(active.toFloat()); lit.forEachIndexed { i, a -> a.snapTo(if (i == active) 1f else 0f) }; return@LaunchedEffect }
        launch { at.animateTo(active.toFloat(), spring(.82f, 420f)) }
        lit.forEachIndexed { i, a -> launch { a.animateTo(if (i == active) 1f else 0f, tween(if (i == active) 320 else 200, easing = FastOutSlowInEasing)) } }
    }
    val line = Modifier.drawBehind {
        val long = if (upright) size.height else size.width; val w = 1.dp.toPx(); val faint = gold.copy(alpha = if (dark) .30f else .36f)
        // The line: fine, and gone before the edges.
        val b = listOf(Color.Transparent, faint, faint, Color.Transparent)
        if (upright) drawRect(Brush.verticalGradient(b), Offset(size.width - w, 0f), Size(w, long)) else drawRect(Brush.horizontalGradient(b), size = Size(long, w))
        if (active < 0) return@drawBehind
        val cell = long / items.size; val rush = (abs(at.velocity) / 11f).coerceAtMost(1f); val span = 26.dp.toPx() + rush * 26.dp.toPx(); val thick = 2.dp.toPx()
        val s = (at.value + .5f) * cell - span / 2; val r = androidx.compose.ui.geometry.CornerRadius(thick / 2)
        if (upright) drawRoundRect(gold, Offset(size.width - thick, s), Size(thick, span), r) else drawRoundRect(gold, Offset(s, 0f), Size(span, thick), r)
    }
    val cell = @Composable { i: Int, m: Modifier -> BarCell(items[i], i == active, slim, dark, gold, { lit[i].value }, m) { onSelect(i) } }
    if (upright) Column(modifier.pageStill().fillMaxHeight().width(76.dp).background(ground).windowInsetsPadding(WindowInsets.statusBars).padding(vertical = 6.dp).then(line).testTag("glassBar")) { items.indices.forEach { i -> cell(i, Modifier.weight(1f).fillMaxWidth()) } }
    else Box(modifier.fillMaxWidth().pageStill().toastMenu().drawBehind {
        val up = if (fade) 26.dp.toPx() else 0f;
        drawRect(Brush.verticalGradient(0f to ground.copy(alpha = 0f), .34f to ground.copy(alpha = if (fade) .72f else .30f), 1f to ground.copy(alpha = if (fade) .94f else .62f), startY = -up, endY = size.height), Offset(0f, -up), Size(size.width, size.height + up))
    }.navigationBarsPadding(), contentAlignment = Alignment.TopCenter) {
        Row(Modifier.widthIn(max = if (slim) 700.dp else 600.dp).fillMaxWidth().height(if (slim) 50.dp else 70.dp).then(line).testTag("glassBar")) {
            items.indices.forEach { i -> cell(i, Modifier.weight(1f).fillMaxHeight()) }
        }
    }
}

private val BarGold = Color(0xFFEFC775)
private val BarRest = Color(0xFFA9A599)

/** Where each bar's line was last seen, for the next page's copy of the same bar. */
internal object BarMemory { val at = java.util.concurrent.ConcurrentHashMap<String, Int>() }

@Composable
private fun BarCell(item: BarItem, on: Boolean, slim: Boolean, dark: Boolean, gold: Color, lit: () -> Float, modifier: Modifier, onClick: () -> Unit) {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val hf = LocalHapticFeedback.current
    LaunchedEffect(pressed) { if (pressed && AppSettings.haptics) hf.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.TextHandleMove) }
    val dip = androidx.compose.animation.core.animateFloatAsState(if (pressed) .9f else 1f, Site.spring(), label = "press")
    val rest = if (dark) BarRest else Site.Muted
    val symbol = @Composable { box: Dp ->
        Canvas(Modifier.size(box).then(if (item.fly != null) Modifier.flyTarget(item.fly) else Modifier).graphicsLayer { val k = lit().coerceIn(0f, 1f); val s = dip.value * (1f + .10f * kotlin.math.sin(k * Math.PI.toFloat())); scaleX = s; scaleY = s }) {
            val k = lit().coerceIn(0f, 1f); val path = item.glyph.path
            scale(size.width / 256f, Offset.Zero) {
                if (k < 1f) drawPath(path, rest)
                // The gold rises through it.
                if (k > 0f) clipRect(0f, 256f * (1f - k), 256f, 256f) { drawPath(path, gold) }
            }
        }
    }
    val word = @Composable {
        Text(item.label, Modifier.wrapContentWidth(unbounded = true), maxLines = 1, softWrap = false, style = TextStyle(fontFamily = Site.Manrope, fontWeight = if (on) FontWeight.Bold else FontWeight.Medium, fontSize = if (slim) 13.sp else 11.sp, letterSpacing = .2.sp, color = if (on) (if (dark) Color(0xFFF7F0E0) else Site.Text) else rest))
    }
    val tap = modifier.clickable(press, PadFocus.Ring, onClick = onClick).semantics { contentDescription = item.label; selected = on; role = Role.Tab }
    if (slim) Row(tap, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)) { symbol(20.dp); word() }
    else Column(tap, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterVertically)) { symbol(25.dp); word() }
}

// ---------------------------------------------------------------- Play's own bar

private val PLAY_PLACES = listOf(BarItem("Home", Glyphs.Home), BarItem("Trunk", Glyphs.Chest, "trunk"), BarItem("Decks", Glyphs.Cards), BarItem("Shop", Glyphs.Shop), BarItem("Trophies", Glyphs.Cup))

/** Play's bar. A tap or LB/RB on the controller goes to a place; the page around it does not change size with it. */
@Composable
fun PlayNav(active: PlayTab?, onSelect: (PlayTab) -> Unit, modifier: Modifier = Modifier) {
    // Controller: LB/RB step through these tabs, the same as tapping them. A screen's own tabs (Decks' My decks/Precons/Meta)
    // call PadScreen after composing the nav, so theirs win while that screen is shown.
    val select = androidx.compose.runtime.rememberUpdatedState(onSelect)
    if (active != null) PadScreen(remember(active) { PadActs(tabs = { d ->
        val to = (active.ordinal + d).coerceIn(0, PlayTab.entries.size - 1); if (to != active.ordinal) select.value(PlayTab.entries[to]) }, nav = true) })
    GlassBar("play", PLAY_PLACES, active?.ordinal ?: -1, { select.value(PlayTab.entries[it]) }, modifier, slim = sidewaysScreen(), fade = active != PlayTab.HOME)
}
