package dev.cardstashy.nativeplay.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.cardstashy.nativeplay.play.PlayMath
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.sin
import kotlin.math.tan

/**
 * The wallet, in every part of Play: one quiet bar of dark glass with flat symbols in their own colours and a fine gold ring for your
 * level. Counts roll to their new value, the coin turns over and the gain floats off it. Coins open the Shop, seals the Forge, packs your packs.
 */
@Composable
internal fun PurseRow(p: PlayMath.Purse, level: PlayMath.Level? = null) {
    val nav = LocalShopNav.current
    PurseRow(p, { nav("sets") }, { nav("forge") }, { nav("packs") }, level)
}

private val SEAL_KEYS = listOf("c", "u", "r", "m")
private val Cream = PlayColors.Cream

/** The coin, the four seals in Magic's rarity colours, and the pack. */
internal val COIN_INK = PlayColors.Coin
internal val SEAL_INK = mapOf("c" to PlayColors.Common, "u" to PlayColors.Uncommon, "r" to PlayColors.Rare, "m" to PlayColors.Mythic)
internal val PACK_INK = PlayColors.Cream

@Composable
internal fun PurseRow(p: PlayMath.Purse, onCoins: () -> Unit, onSeals: () -> Unit, onPacks: () -> Unit, level: PlayMath.Level? = null, slim: Boolean = false) {
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        // One line always: what the numbers need at full size decides how far everything tightens, evenly. With room the seals' counts
        // stand beside them; on a phone they sit under them, so the coin and the packs can be read at a glance.
        val fs = LocalDensity.current.fontScale
        fun wide(n: Int, sp: Float) = "%,d".format(n).let { s -> (s.count { it != ',' } * .63f + s.count { it == ',' } * .30f) * sp * fs }
        val seals = SEAL_KEYS.map { p.seals[it] ?: 0 }
        val orb = if (level != null) 52f else 6f
        val inline = seals.sumOf { (27 + 4 + 14 + wide(it, 14f)).toDouble() }.toFloat() + 27 + 27 + wide(p.coins, 16f) + wide(p.packs, 16f) + orb + 110f <= maxWidth.value
        val need = 16 + (29 + 6 + wide(p.coins, 16f)) + (if (inline) 0f else seals.sumOf { (maxOf(24f, wide(it, 12f)) + 9).toDouble() }.toFloat()) + (27 + 5 + wide(p.packs, 16f)) + orb + 58f
        // [slim]: 44 dp high, inside the top bar of a screen held sideways.
        val k = if (inline) 1f else (maxWidth.value / need).coerceIn(.66f, if (slim) .86f else 1f); val num = 16f * k.coerceAtLeast(.80f)
        val metal = 21.dp * k; val seal = (if (inline) 17.dp else 16.dp) * k; val gap = 10.dp * k
        Row(Modifier.fillMaxWidth().height(if (slim) 44.dp else 56.dp).testShadow(14.dp, CircleShape, clip = false).liquidGlass(28.dp).testTag("wallet").padding(start = 8.dp * k, end = if (level != null) 5.dp else 8.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            val spin = remember { Spin() }; val scope = rememberCoroutineScope()
            Cell(onCoins, "${p.coins} coins", gap, onDown = { scope.launch { spin.go() } }) {
                Mark(Glyphs.Coin, COIN_INK, metal, spin); Roll(p.coins, num, spin, rise = true)
            }
            Hair()
            Cell(onSeals, "Seals", gap) {
                Row(horizontalArrangement = Arrangement.spacedBy(if (inline) 14.dp else 9.dp * k), verticalAlignment = Alignment.CenterVertically) {
                    SEAL_KEYS.forEachIndexed { i, key -> val n = seals[i]
                        if (inline) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) { Mark(Glyphs.Seal, SEAL_INK.getValue(key), seal); Roll(n, 14f) }
                        else Column(horizontalAlignment = Alignment.CenterHorizontally) { Mark(Glyphs.Seal, SEAL_INK.getValue(key), seal); Roll(n, (12f * k).coerceAtLeast(10.5f)) }
                    }
                }
            }
            Hair()
            Cell(onPacks, "${p.packs} packs", gap) { Mark(Glyphs.Pack, PACK_INK, metal); Roll(p.packs, num) }
            if (level != null) LevelDial(level, if (slim) 34.dp else 40.dp)
        }
    }
}

@Composable
private fun RowScope.Cell(onClick: () -> Unit, label: String, pad: Dp, onDown: () -> Unit = {}, content: @Composable RowScope.() -> Unit) {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val dip = animateFloatAsState(if (pressed) .94f else 1f, Site.spring(), label = "cell")
    LaunchedEffect(pressed) { if (pressed) onDown() }
    Row(Modifier.fillMaxHeight().graphicsLayer { scaleX = dip.value; scaleY = dip.value }.clip(CircleShape).clickable(press, PadFocus.Ring, onClick = onClick).semantics { contentDescription = label }.padding(horizontal = pad),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp), content = content)
}

/** A hair of light between two parts of the wallet. */
@Composable
private fun Hair() = Box(Modifier.size(1.dp, 26.dp).drawBehind { drawRect(Brush.verticalGradient(listOf(PlayColors.NavWarm.copy(alpha = 0f), PlayColors.NavWarm.copy(alpha = .2f), PlayColors.NavWarm.copy(alpha = 0f)))) })

/** Turns the coin over: [value] is how many turns it has made, 0 at rest. Read it while drawing. */
private class Spin { private val a = Animatable(0f); val value: Float get() = a.value
    suspend fun go(rounds: Int = 1, ms: Int = 620) { a.snapTo(0f); a.animateTo(rounds.toFloat(), tween(ms, easing = FastOutSlowInEasing)); a.snapTo(0f) } }

/** One symbol in its own colour. The coin turns over on its edge while [spin] runs. */
@Composable
private fun Mark(glyph: Glyph, ink: Color, size: Dp, spin: Spin? = null) {
    Canvas(Modifier.size(size).graphicsLayer { if (spin != null) scaleX = abs(kotlin.math.cos(spin.value * 2f * Math.PI.toFloat())).coerceAtLeast(.08f) }) {
        val k = this.size.width / 256f; withTransform({ scale(k, k, Offset.Zero) }) { drawPath(glyph.path, ink) }
    }
}

/** A count that rolls to its new value. [rise]: what was gained floats off it, and [spin] turns the coin. */
@Composable
private fun Roll(n: Int, size: Float, spin: Spin? = null, rise: Boolean = false) {
    val still = Motion.still || LocalContext.current.let { c -> remember { Playmats.reduced(c) } }
    val shown by animateIntAsState(n, if (still) tween(0) else tween(760, easing = FastOutSlowInEasing), label = "count")
    var seen by remember { mutableIntStateOf(n) }; var gain by remember { mutableIntStateOf(0) }; val up = remember { Animatable(1f) }
    LaunchedEffect(n) { val by = n - seen; seen = n; if (by == 0 || still) return@LaunchedEffect
        launch { spin?.go(rounds = if (by > 0) 2 else 1, ms = 900) }
        if (by > 0 && rise) { gain = by; up.snapTo(0f); up.animateTo(1f, tween(1300, easing = FastOutSlowInEasing)) } }
    Box(contentAlignment = Alignment.CenterStart) {
        Text("%,d".format(shown), style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.Bold, fontSize = size.sp, lineHeight = (size * 1.14f).sp, color = Cream, fontFeatureSettings = "tnum"), maxLines = 1, softWrap = false)
        if (rise && gain > 0 && up.value < 1f) Text("+%,d".format(gain), maxLines = 1, softWrap = false, style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp, color = TableColors.Pay, shadow = Shadow(Color.Black.copy(alpha = .8f), Offset(0f, 1f), 4f)),
            modifier = Modifier.graphicsLayer { val t = up.value; translationY = -(10f + 24f * t) * density; alpha = if (t < .15f) t / .15f else (1f - (t - .15f) / .85f) })
    }
}

/** Your level: its number in a fine ring that fills with gold on the way to the next one. */
@Composable
internal fun LevelDial(level: PlayMath.Level, size: Dp, modifier: Modifier = Modifier) {
    val ctx = LocalContext.current; val still = Motion.still || remember { Playmats.reduced(ctx) }
    val fill = animateFloatAsState((level.into.toFloat() / level.need.coerceAtLeast(1)).coerceIn(0f, 1f), if (still) tween(0) else tween(900, easing = FastOutSlowInEasing), label = "xp")
    Box(modifier.size(size).semantics { contentDescription = "Mastery level ${level.level}, ${level.into} of ${level.need} XP" }, contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(size)) {
            val w = 2.dp.toPx(); val inset = w / 2 + 2.dp.toPx(); val box = Size(this.size.width - 2 * inset, this.size.height - 2 * inset)
            drawArc(PlayColors.Ink.copy(alpha = .14f), 0f, 360f, false, Offset(inset, inset), box, style = Stroke(w))
            if (fill.value > 0f) drawArc(PlayColors.Coin, -90f, 360f * fill.value, false, Offset(inset, inset), box, style = Stroke(w, cap = StrokeCap.Round))
        }
        Text("${level.level}", style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.Bold, fontSize = (size.value * (if (level.level > 99) .29f else .36f)).sp, color = Cream, fontFeatureSettings = "tnum"), maxLines = 1, softWrap = false)
    }
}
