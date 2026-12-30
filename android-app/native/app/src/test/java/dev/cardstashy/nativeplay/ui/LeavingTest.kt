package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** A sheet that closes goes the way it came: still there in the very frame it closes, darker by less in each one after, then gone. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-port-xhdpi")
class LeavingTest {
    init { System.setProperty("robolectric.pixelCopyRenderMode", "hardware") }
    @get:Rule val rule = createComposeRule()
    private val wasStill = Motion.still
    @org.junit.Before fun runMotion() { Motion.still = false }
    @org.junit.After fun restoreMotion() { Motion.still = wasStill }
    private var kind by mutableStateOf("")
    private var under: Leaving? = null

    private fun show() {
        rule.mainClock.autoAdvance = false
        rule.setContent { LeavingHost {
            under = LocalLeaving.current
            Box(Modifier.fillMaxSize().background(Color(0xFF6080A0)))
            RuleSheetHost()
            when (kind) {
                "menu" -> RuleMenu("Card actions", listOf(RuleRow("Open card") {}, RuleRow("Take one out", danger = true) {}), {})
                "ask" -> RuleConfirm("The CPU wins this match.", "Concede", {}, {}, title = "Concede the match?", danger = true)
                "hold" -> ContextSheet("Card actions", "Searing Spear", "2 in deck", null, listOf(listOf(ContextAction(SiteIcons.Close, "Take one out") {})), {})
                "site" -> SiteSheet("Which copy should we keep?", null, {}) { Text("This device and your account both have cards.", color = Color.White) }
            }
        } }
        rule.mainClock.advanceTimeBy(64)
    }
    private fun set(k: String) { rule.runOnUiThread { kind = k; Snapshot.sendApplyNotifications() } }
    private val shots = File(System.getProperty("shotsDir") ?: "shots", "leaving").apply { mkdirs() }
    private fun frame(name: String): android.graphics.Bitmap { val f = shots.resolve("$name.png"); rule.onRoot().captureRoboImage(f.path); return android.graphics.BitmapFactory.decodeFile(f.path) }
    private fun light(b: android.graphics.Bitmap) = android.graphics.Color.luminance(b.getPixel(b.width / 2, 40))
    private fun differs(a: android.graphics.Bitmap, b: android.graphics.Bitmap): Int { var n = 0; for (y in 0 until a.height step 16) for (x in 0 until a.width step 16) { val p = a.getPixel(x, y); val q = b.getPixel(x, y)
        if (kotlin.math.abs(android.graphics.Color.red(p) - android.graphics.Color.red(q)) > 10) n++ }; return n }

    private fun closes(k: String) {
        show()
        val bare = frame("$k-bare")
        set(k)
        for (i in 0..5) { rule.mainClock.advanceTimeByFrame(); rule.mainClock.advanceTimeBy(16); frame("$k-in-$i") }
        rule.mainClock.advanceTimeBy(700); val open = frame("$k-open")
        assertTrue("$k never opened", differs(bare, open) > 60)
        // The clock of a ghost's scrim is the phone's own: it has been open long enough to have all of it.
        Thread.sleep(200)
        set("")
        rule.mainClock.advanceTimeByFrame()
        val first = frame("$k-out-0")
        assertEquals("$k blinked away in the frame it closed", 0, differs(open, first))
        var last = light(first)
        for (i in 1..4) { rule.mainClock.advanceTimeBy(48); val f = frame("$k-out-$i"); val l = light(f); assertTrue("$k got darker on its way out: $last to $l", l >= last - .002f); last = l }
        rule.mainClock.advanceTimeBy(200)
        assertEquals("$k left something behind", 0, differs(bare, frame("$k-gone")))
        assertTrue(under!!.ghosts.isEmpty())
    }
    /** A4: only the scrim may fade. Sample the solid interior during both motions, over a contrasting page. */
    @Test fun movingDialogsNeverShowThePageThroughTheirSurface() {
        rule.mainClock.autoAdvance = false
        rule.setContent {
            LeavingHost {
                Box(Modifier.fillMaxSize().background(Color.Blue)) {
                    if (kind.isNotEmpty()) {
                        val way = Leave.valueOf(kind)
                        val edge = if (way == Leave.SINK) Alignment.BottomCenter else Alignment.Center
                        Box(Modifier.align(edge).size(180.dp, 120.dp).leaves(way).comes(way).background(Color.Red))
                    }
                }
            }
        }
        rule.mainClock.advanceTimeBy(64)
        fun opaque(name: String) {
            val image = frame(name)
            val reds = (0 until image.height).map { y -> android.graphics.Color.red(image.getPixel(image.width / 2, y)) }
            assertTrue(name + " must keep an opaque surface, max red " + reds.max(), reds.count { it == 255 } > 16)
        }
        for (way in listOf(Leave.BACK, Leave.SINK)) {
            set(way.name)
            rule.mainClock.advanceTimeBy(64)
            opaque(way.name + "-enter")
            rule.mainClock.advanceTimeBy(480)
            set("")
            rule.mainClock.advanceTimeBy(96)
            opaque(way.name + "-exit")
            rule.mainClock.advanceTimeBy(300)
        }
    }

    @Test fun menu() = closes("menu")
    @Test fun ask() = closes("ask")
    @Test fun hold() = closes("hold")
    @Test fun site() = closes("site")

    /** One sheet's button opens the next: the first goes while the second comes, and neither is lost. */
    @Test fun oneAfterAnother() {
        show(); val bare = frame("two-bare")
        set("menu"); rule.mainClock.advanceTimeBy(700); set("ask")
        for (i in 0..5) { rule.mainClock.advanceTimeBy(32); frame("two-$i") }
        rule.mainClock.advanceTimeBy(600)
        assertTrue(under!!.ghosts.isEmpty()); val open = frame("two-open"); assertTrue(differs(bare, open) > 60)
        set(""); rule.mainClock.advanceTimeBy(600); assertEquals(0, differs(bare, frame("two-gone")))
    }

    /** With no host (a screen drawn on its own) a sheet just closes. */
    @Test fun noHostNoGhost() {
        rule.mainClock.autoAdvance = false
        rule.setContent { Box(Modifier.fillMaxSize().background(Color(0xFF6080A0))); if (kind == "menu") RuleMenu("Card actions", listOf(RuleRow("Open card") {}), {}) }
        rule.mainClock.advanceTimeBy(64); val bare = frame("alone-bare"); set("menu"); rule.mainClock.advanceTimeBy(700); assertTrue(differs(bare, frame("alone-open")) > 60)
        set(""); rule.mainClock.advanceTimeBy(32); assertEquals(0, differs(bare, frame("alone-gone")))
    }
}
