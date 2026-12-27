package dev.cardstashy.nativeplay.ui

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import dev.cardstashy.nativeplay.match.MatchController
import dev.cardstashy.nativeplay.match.Plate
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import kotlin.math.abs

/** The start of a match: the two decks come in, the seal lands, and once the table is there both close into the coin that is tossed. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w844dp-h390dp-land-xhdpi")
class VersusBeatTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()
    @After fun back() { Motion.still = false }
    private val you = Plate("Mine", "You", null); private val cpu = Plate("Theirs", "CPU · Commander", null)
    private fun change(what: () -> Unit) = rule.runOnUiThread { what(); Snapshot.sendApplyNotifications() }

    @Test fun everyMoveStartsTravelsAndLands() {
        assertEquals(1f, VersusMoves.away(0f), .001f); assertEquals(0f, VersusMoves.away(1f), .001f)
        assertEquals(1f, VersusMoves.sealScale(1f), .001f); assertTrue(VersusMoves.sealScale(0f) > 2f)
        assertEquals(0f, VersusMoves.give(0f), 0f); assertEquals(0f, VersusMoves.give(1f), 0f)
        assertEquals(0f, VersusMoves.gathered(0f), .001f); assertEquals(1f, VersusMoves.gathered(1f), .001f)
        // No step of a drawn frame (16 ms) jumps: at most a fifth of the way.
        fun steps(ms: Int, f: (Float) -> Float) = (0 until ms step 16).maxOf { abs(f(minOf(1f, (it + 16f) / ms)) - f(it.toFloat() / ms)) }
        assertTrue(steps(VersusMoves.PLATE_MS, VersusMoves::away) < .2f); assertTrue(steps(VersusMoves.OUT_MS, VersusMoves::gathered) < .2f)
    }

    @Test fun yourPictureIsNeverSwappedWhenTheOpponentJoins() {
        val beat = VersusBeat(Plate("Mine", "You", "Sol Ring", cover = "a.jpg"))
        beat.meet(Plate("Mine", "You", "Arcane Signet", cover = "b.jpg"), cpu)
        assertEquals("a.jpg", beat.you.cover); assertEquals("Sol Ring", beat.you.face); assertEquals(cpu, beat.cpu)
    }

    /** The table waits for nobody: the beat goes as soon as it has been seen, and the coin is thrown only once it has. */
    @Test fun itOpensOntoTheCoin() {
        val beat = VersusBeat(you); var table by mutableStateOf(false); var done = false
        rule.mainClock.autoAdvance = false
        rule.setContent { Box(Modifier.fillMaxSize()) {
            if (table) CompositionLocalProvider(LocalVersusBeat provides beat) { TossScreen(MatchController.Toss(youFirst = true, flip = true), cpu, onDone = { done = true }, you = you) }
            VersusScreen(beat)
        } }
        rule.mainClock.advanceTimeBy(100); change { beat.meet(you, cpu); beat.preparing = true }
        rule.mainClock.advanceTimeBy(1400)
        assertTrue("it stands until the table is there", beat.up); assertEquals(1, rule.onAllNodesWithText("Preparing the table").fetchSemanticsNodes().size)
        change { beat.preparing = false; table = true; beat.open() }
        rule.mainClock.advanceTimeBy(160)
        assertTrue("the coin is where both decks go", beat.coin != null); assertTrue(beat.up)
        rule.mainClock.advanceTimeBy(480)
        assertFalse("gone within ${VersusMoves.OUT_MS} ms of the table", beat.up)
        rule.mainClock.advanceTimeBy(1400); assertFalse("the whole toss is seen", done)
        rule.mainClock.advanceTimeBy(1700); assertTrue(done)
    }

    /** A match with no toss (a friend's, a lesson, one Forge refused): the plates go back off their sides. */
    @Test fun itOpensWithoutACoin() {
        val beat = VersusBeat(you)
        rule.mainClock.autoAdvance = false
        rule.setContent { CompositionLocalProvider(LocalVersusBeat provides beat) { VersusScreen(beat) } }
        change { beat.meet(you, cpu); beat.open() }
        rule.mainClock.advanceTimeBy(1600)
        assertTrue("both decks are read before it goes", rule.onAllNodesWithText("Theirs").fetchSemanticsNodes().isNotEmpty() || !beat.up)
        rule.mainClock.advanceTimeBy(800); assertFalse(beat.up)
        assertEquals(0, rule.onAllNodesWithText("Theirs").fetchSemanticsNodes().size)
    }

    /** With motion off everything is there at once and goes at once. */
    @Test fun stillMeansStill() {
        Motion.still = true
        val beat = VersusBeat(you); beat.meet(you, cpu)
        rule.mainClock.autoAdvance = false
        rule.setContent { VersusScreen(beat) }
        rule.mainClock.advanceTimeByFrame(); assertEquals(1, rule.onAllNodesWithText("Theirs").fetchSemanticsNodes().size)
        change { beat.open() }; rule.mainClock.advanceTimeBy(48); assertFalse(beat.up)
    }
}
