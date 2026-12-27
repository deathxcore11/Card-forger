package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Every page change in the app was a hard cut (Randall 26 Dec: "make sure animations all over are smooth and amazing in context"). */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h960dp-xhdpi")
class PageStageTest {
    @get:Rule val rule = createComposeRule()
    @Before fun moving() { Motion.still = false }
    @After fun back() { Motion.still = false; PageShift.x.floatValue = 0f }

    private var page by mutableStateOf("a")
    private var move = PageMove.RIGHT
    private val left = mutableListOf<String>(); private var taps = 0

    private fun stage() {
        rule.setContent { PageStage(page, { _, _ -> move }) {
            val p = page
            androidx.compose.runtime.key(p) {
                DisposableEffect(Unit) { onDispose { left += p } }
                Box(Modifier.fillMaxSize().background(if (p == "a") Color.Red else Color.Blue).testTag(p).clickable { taps++ })
            }
        } }
        rule.waitForIdle(); rule.mainClock.autoAdvance = false
    }
    private fun go(to: String) { rule.runOnUiThread { page = to; androidx.compose.runtime.snapshots.Snapshot.sendApplyNotifications() }; rule.mainClock.advanceTimeByFrame(); rule.mainClock.advanceTimeByFrame() }

    @Test fun thePageYouLeaveStopsAtOnceAndTheNewOneTakesTouchesWhileItArrives() {
        stage(); go("b")
        assertEquals("the old page no longer runs", listOf("a"), left)
        rule.onAllNodesWithTag("a").assertCountEquals(0)
        assertTrue("the new page is on its way in from the right: ${PageShift.x.floatValue}", PageShift.x.floatValue > 0f)
        rule.onNodeWithTag("b").performClick(); rule.mainClock.advanceTimeByFrame()
        assertEquals("and answers", 1, taps)
        rule.mainClock.advanceTimeBy(400)
        assertEquals("then it stands", 0f, PageShift.x.floatValue, 0f)
    }

    @Test fun pagesChangedFasterThanTheyMoveEndCleanly() {
        stage()
        for (to in listOf("b", "a", "b", "a", "b")) { go(to); rule.mainClock.advanceTimeBy(48) }
        assertTrue("the last page is still arriving", PageShift.x.floatValue > 0f)
        rule.mainClock.advanceTimeBy(500)
        assertEquals(0f, PageShift.x.floatValue, 0f)
        rule.onNodeWithTag("b").performClick(); rule.mainClock.advanceTimeByFrame(); assertEquals(1, taps)
    }

    @Test fun withMotionOffPagesChangeAtOnce() {
        Motion.still = true; stage(); go("b")
        assertEquals(0f, PageShift.x.floatValue, 0f); rule.onAllNodesWithTag("b").assertCountEquals(1)
    }

    @Test fun everyMoveBeginsWithTheOldPageAndEndsWithTheNewOne() {
        for (m in PageMove.entries.filter { it != PageMove.CUT }) for (w in listOf(360f, 411f, 884f, 1280f)) {
            val page0 = PageMoves.page(m, 0f, w); val ghost0 = PageMoves.ghost(m, 0f, w); val page1 = PageMoves.page(m, 1f, w); val ghost1 = PageMoves.ghost(m, 1f, w)
            // At the start only the old page is seen, where it stood.
            assertEquals("$m ghost x", 0f, ghost0.x, .01f); assertEquals("$m ghost scale", 1f, ghost0.scale, .001f); assertEquals("$m ghost alpha", 1f, ghost0.alpha, .001f)
            assertTrue("$m: the old page covers the new one", PageMoves.ghostOver(m) || page0.alpha == 0f)
            // At the end only the new one, in its place.
            assertEquals("$m x", 0f, page1.x, .01f); assertEquals("$m scale", 1f, page1.scale, .001f); assertEquals("$m alpha", 1f, page1.alpha, .001f)
            assertTrue("$m: the new page covers the old one", !PageMoves.ghostOver(m) || ghost1.alpha == 0f)
            assertTrue("$m is quick", m.ms <= 420)
        }
    }
}
