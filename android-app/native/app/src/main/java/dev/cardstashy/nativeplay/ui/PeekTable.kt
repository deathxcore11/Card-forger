package dev.cardstashy.nativeplay.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.findRootCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp

/**
 * Better table (critic section 1, scenes 1, 11, 12): the pieces every view that sits over the table shares, so the scry view, the
 * mulligan and the result read as one family. One dimmer colour, one held "View table" pill that hides the view while it is held,
 * and the short result bubble a choice leaves on the table ("Scry: 0 top, 1 bottom").
 */

/** The one dimmer over the table (the preview's `.dimmer`, rgba(6, 7, 13, .8)): the board shows faintly through. */
internal val TableDimmer = TableColors.Peek.copy(alpha = .8f)

/** How long a result bubble stays on the table (ms): the preview's "for three seconds". */
internal const val TABLE_BUBBLE_MS = 3000L

/** Whether "View table" is held now (a finger on the pill, or a controller's Y held). */
@Stable
internal class TablePeek { var held by mutableStateOf(false) }

@Composable
internal fun rememberTablePeek(): TablePeek = remember { TablePeek() }

/** Whether a view over the table has "View table" held now, so the table's own controls it hides come back with the table. */
internal object TableCover { var peek by mutableStateOf(false) }

/**
 * What hides while the table is peeked at: it fades out (160 ms) and back. It keeps its place and still takes its touches, so a
 * finger that lands on it while hidden reaches nothing under it. Motion.still and reduced motion snap.
 */
@Composable
internal fun Modifier.peekHides(peek: TablePeek): Modifier {
    val ctx = LocalContext.current.applicationContext
    val reduced = Motion.still || remember { Playmats.reduced(ctx) }
    val a by animateFloatAsState(if (peek.held) 0f else 1f, if (reduced) snap() else tween(160), label = "peek")
    return graphicsLayer { alpha = a }
}

/**
 * The held "View table" pill (top right of a view over the table). Hold it and the view hides; let go and it comes back. A dark glass
 * pill with an eye, its rim turning gold while held. Anchor "peektable".
 */
@Composable
internal fun PeekTablePill(peek: TablePeek, d: Du, modifier: Modifier = Modifier) = with(d) {
    val ink = TableColors.Parchment
    val gold = Palette.GoldBright
    Row(modifier.anchorRect("peektable").height(36.du)
        .drawBehind { if (peek.held) drawRoundRect(gold.copy(alpha = .22f), topLeft = Offset(-4.du.toPx(), -4.du.toPx()),
            size = androidx.compose.ui.geometry.Size(size.width + 8.du.toPx(), size.height + 8.du.toPx()), cornerRadius = CornerRadius(size.height)) }
        .clip(RoundedCornerShape(999.dp))
        .background(Brush.verticalGradient(listOf(TableColors.PeekTop.copy(alpha = .902f), TableColors.PeekBottom.copy(alpha = .902f))))
        .border(1.dp, if (peek.held) gold else TableColors.PeekEdge, RoundedCornerShape(999.dp))
        .semantics { contentDescription = "View table"; role = Role.Button }
        .pointerInput(peek) { awaitEachGesture { awaitFirstDown(); peek.held = true; try { waitForUpOrCancellation() } finally { peek.held = false } } }
        .padding(horizontal = 14.du), horizontalArrangement = Arrangement.spacedBy(7.du), verticalAlignment = Alignment.CenterVertically) {
        StrokeIcon(EYE_ICON, if (peek.held) gold else ink.copy(alpha = .85f), 16.du, stroke = 2f)
        Text("View table", style = sans(sp(12.5f), FontWeight.SemiBold, if (peek.held) gold else ink), maxLines = 1)
    }
}

private const val EYE_ICON = "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6"

/**
 * The result a choice leaves on the table for [TABLE_BUBBLE_MS] ("Scry: 0 top, 1 bottom"): a dark glass chip with a gold hairline,
 * the words before the colon in gold. It rises and settles in (spring); Motion.still shows it at rest. Anchor "tablebubble".
 */
@Composable
internal fun TableBubble(text: String, d: Du, modifier: Modifier = Modifier) = with(d) {
    val rise = remember(text) { Animatable(if (Motion.still) 1f else 0f) }
    LaunchedEffect(text) { if (!Motion.still) rise.animateTo(1f, spring(dampingRatio = .72f, stiffness = 420f)) }
    val head = text.substringBefore(":", "").takeIf { it.isNotEmpty() && it.length < text.length }
    val gold = Palette.GoldBright
    // Review (scene 1): the bubble sits in free felt. From its top-centre place it moves to the nearest band where it covers no
    // tile name, square or control (TableScreen's freeBandDy), the least-covering one on a crowded phone.
    val anchors = LocalAnchors.current
    var at by remember { mutableStateOf(androidx.compose.ui.geometry.Rect.Zero) }
    var rootH by remember { mutableStateOf(0f) }
    Text(buildAnnotatedString {
            if (head != null) { withStyle(SpanStyle(color = gold, fontWeight = FontWeight.ExtraBold)) { append("$head:") }; append(text.substringAfter(":")) } else append(text)
        }, style = sans(sp(14f), FontWeight.SemiBold, TableColors.Parchment), maxLines = 1,
        modifier = modifier.onGloballyPositioned { at = it.boundsInRoot(); rootH = it.findRootCoordinates().size.height.toFloat() }
            .graphicsLayer {
                anchors?.version?.intValue
                if (anchors != null && !at.isEmpty && rootH > 0f)
                    translationY = freeBandDy(at.deflate(2.dp.toPx()), tableObstacles(anchors), top = 8.dp.toPx(), bottom = rootH * .62f, step = 2.dp.toPx())
            }
            .anchorRect("tablebubble")
            .graphicsLayer { val q = rise.value; alpha = q.coerceIn(0f, 1f); translationY = (1f - q) * 14.du.toPx(); val s = .94f + .06f * q; scaleX = s; scaleY = s }
            .drawBehind { drawRoundRect(Color.Black.copy(alpha = .4f), topLeft = Offset(0f, 6.du.toPx()), size = size, cornerRadius = CornerRadius(12.du.toPx())) }
            .clip(RoundedCornerShape(12.du)).background(Brush.verticalGradient(listOf(TableColors.PeekRaised.copy(alpha = .96f), TableColors.PeekInset.copy(alpha = .96f))))
            .border(1.dp, Brush.verticalGradient(listOf(gold.copy(alpha = .7f), TableColors.PeekEdge)), RoundedCornerShape(12.du))
            .padding(horizontal = 16.du, vertical = 8.du))
}
