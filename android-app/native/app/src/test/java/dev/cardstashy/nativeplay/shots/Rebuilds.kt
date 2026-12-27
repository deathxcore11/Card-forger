@file:OptIn(androidx.compose.runtime.InternalComposeTracingApi::class)
package dev.cardstashy.nativeplay.shots

import androidx.compose.runtime.Composer
import androidx.compose.runtime.CompositionTracer

/**
 * Counts what Compose builds again, by composable. A loop on a resting screen (a light, a breath, a pulse) may redraw its own layer
 * each frame, but it must never build the screen again: that is the work that makes a phone warm and a drag stutter. A value read while
 * composing (`animateFloat(…).value`) does exactly that, and no picture shows it.
 */
internal object Rebuilds {
    private val now = HashMap<String, Int>()
    fun start() { now.clear(); Composer.setTracer(object : CompositionTracer {
        override fun traceEventStart(key: Int, dirty1: Int, dirty2: Int, info: String) { now.merge(info, 1, Int::plus) }
        override fun traceEventEnd() {}
        override fun isTraceInProgress() = true
    }) }
    fun stop() = Composer.setTracer(null)
    /** What was built since the last call, by composable ("PlayerSquare (ForgeTable.kt:2438)"); only our own when [ours]. */
    fun take(ours: Boolean = true): Map<String, Int> = now.filterKeys { !ours || "cardstashy" in it }.mapKeys { it.key.removePrefix("dev.cardstashy.nativeplay.ui.").removePrefix("dev.cardstashy.nativeplay.") }.also { now.clear() }
}
