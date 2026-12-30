package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertHasClickAction
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import dev.cardstashy.nativeplay.engine.MatchState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * The next card taken up while the last one is still being told: measured on real matches, the table took no card for about a second
 * after each land, and a drag begun in that second was held back to its end even once the table had opened (the card was "refused").
 * Now the card comes free in the hand as the table opens, and one let go over the table too early is handed on, not refused.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w844dp-h390dp-land-xxhdpi")
class EarlyDragTest {
    @get:Rule val rule = createComposeRule()
    init { dev.cardstashy.nativeplay.art.CardArt.init(org.robolectric.RuntimeEnvironment.getApplication()) }
    private val hand = MatchState.parse(javaClass.classLoader!!.getResource("table/snap-main.json")!!.readText())!!.me.hand.take(3)
    private val anchors = Anchors()
    private val played = mutableListOf<Int>(); private val soon = mutableListOf<Int>(); private val cues = mutableListOf<String>()
    private var open by mutableStateOf(false)
    private var at = Offset.Zero

    @Test fun handCardsSupportInspectAndPlayWithoutAGesture() {
        val card = hand.first()
        val inspected = mutableListOf<Int>()
        rule.setContent {
            HandFan(listOf(card), 80.dp, canPlay = { true }, onPlay = { played += it.id }, onHold = { inspected += it.id })
        }
        val node = rule.onNodeWithContentDescription(card.name).assertHasClickAction()
        node.performSemanticsAction(SemanticsActions.OnLongClick)
        assertEquals(listOf(card.id), inspected)
        assertTrue(played.isEmpty())
        node.performSemanticsAction(SemanticsActions.OnClick)
        assertEquals(listOf(card.id), played)
    }

    private fun lift() {
        rule.setContent {
            CompositionLocalProvider(LocalAnchors provides anchors, LocalTableCue provides { id, _, _ -> cues += id }) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.BottomCenter) {
                    HandFan(hand, 80.dp, Modifier, canPlay = { open }, onPlay = { played += it.id }, onPlaySoon = { soon += it.id; !open })
                }
            }
        }
        rule.waitForIdle()
        rule.onRoot().performTouchInput {
            at = Offset(width / 2f, height - with(rule.density) { 50.dp.toPx() }); down(at)
            repeat(6) { i -> moveTo(Offset(at.x, at.y - with(rule.density) { 20.dp.toPx() } * (i + 1))) }
        }
        rule.waitForIdle()
    }

    @Test fun aCardTakenUpTooEarlyComesFreeWhenTheTableOpens() {
        lift()
        open = true; rule.waitForIdle()
        rule.onRoot().performTouchInput { repeat(12) { i -> moveTo(Offset(at.x, at.y - with(rule.density) { (120 + 5 * (i + 1)).dp.toPx() })); advanceEventTime(16) }; up() }
        rule.waitForIdle()
        assertEquals("let go over the table, it is played", listOf(hand[1].id), played)
        assertTrue("and never refused: $cues", "card_refuse" !in cues)
    }

    @Test fun aCardLetGoTooEarlyIsHandedOnNotRefused() {
        lift()
        rule.onRoot().performTouchInput { up() }
        rule.waitForIdle()
        assertEquals(listOf(hand[1].id), soon)
        assertTrue("nothing was played yet", played.isEmpty())
        assertTrue("and it is not refused: $cues", "card_refuse" !in cues)
    }

    /** Let go while it is still low, it was only looked at: nothing is played later. */
    @Test fun aCardPutBackLowIsNotPlayedLater() {
        lift()
        rule.onRoot().performTouchInput { moveTo(Offset(at.x, at.y - with(rule.density) { 40.dp.toPx() })); up() }
        rule.waitForIdle()
        assertTrue("$soon $played", soon.isEmpty() && played.isEmpty())
    }
}
