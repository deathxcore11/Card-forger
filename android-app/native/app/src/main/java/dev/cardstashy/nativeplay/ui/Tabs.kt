package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * The one rule for a row of tabs (fix list C7, H1): one line, never a wrapped label. While every label fits an equal share the tabs are
 * equal. When one needs more ("Community" beside "Mine" on a narrow phone) each tab has its own words' width and an equal part of what is
 * left over, so all of them stay in view; only when even that is too wide (large text) does the row scroll sideways. Give each tab the
 * [content]'s modifier with a small side padding, and draw its label with `maxLines = 1, softWrap = false`.
 */
@Composable
fun TabsRow(count: Int, modifier: Modifier = Modifier, gap: Dp = 0.dp, content: @Composable (tab: Modifier) -> Unit) =
    BoxWithConstraints(modifier) {
        val room = constraints.maxWidth
        Layout(content = { content(Modifier) }, modifier = Modifier.horizontalScroll(rememberScrollState())) { tabs, c ->
            val space = gap.roundToPx(); val widths = tabWidths(tabs.map { it.maxIntrinsicWidth(Constraints.Infinity) }, room, space)
            val placed = tabs.mapIndexed { i, t -> t.measure(Constraints(minWidth = widths[i], maxWidth = widths[i], maxHeight = c.maxHeight)) }
            layout(widths.sum() + space * (count - 1).coerceAtLeast(0), placed.maxOfOrNull { it.height } ?: 0) {
                var x = 0; for (p in placed) { p.placeRelative(x, 0); x += p.width + space }
            }
        }
    }

/** [words]: what each tab needs, in pixels. Equal shares while they fit, else the words' own widths and the rest shared out. Pure. */
internal fun tabWidths(words: List<Int>, room: Int, gap: Int = 0): List<Int> {
    if (words.isEmpty()) return words
    val free = room - gap * (words.size - 1); val each = free / words.size
    if (words.all { it <= each }) return List(words.size) { i -> each + if (i < free % words.size) 1 else 0 }
    val left = (free - words.sum()).coerceAtLeast(0)
    return words.mapIndexed { i, w -> w + left / words.size + if (i < left % words.size) 1 else 0 }
}
