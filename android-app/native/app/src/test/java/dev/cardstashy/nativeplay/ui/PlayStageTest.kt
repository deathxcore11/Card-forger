package dev.cardstashy.nativeplay.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.text.TextLayoutResult
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.play.PlayMath
import dev.cardstashy.nativeplay.play.PlayRules
import dev.cardstashy.nativeplay.play.TableDecks
import dev.cardstashy.nativeplay.progressStateText
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val rules = PlayRules(JsonParser.parseString(PlayStageTest::class.java.classLoader!!.getResource("play-rules.json")!!.readText()).asJsonObject)
private fun home(decks: List<HomeDeck>) = PlayHomeData(JsonParser.parseString(progressStateText()).asJsonObject, rules, PlayMath.StoryHome(1, 0, false), "2026-11-03", deck = decks.firstOrNull(), decks = decks)
private val auras = HomeDeck("d1", "Mono-White Auras", "Standard", 60, null)
private val burn = HomeDeck("d2", "Boros Burn", "Modern", 60, null)
private val short = HomeDeck("d3", "Elf Tribe", "Commander", 100, null, missing = 4)

/** Play home, "your deck up front" (Randall's pick, 26 Dec): one Play for the deck on the stage, a turn for the next, one tap for every other way to play. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w390dp-h844dp-xxhdpi")
class PlayStageTest {
    @get:Rule val rule = createComposeRule()
    private val log = mutableListOf<String>()
    private val act = PlayHomeActions(mode = { log += "mode:$it" }, story = { log += "story" }, play = { log += "play:$it" }, practice = { log += "practice:${it.id}" }, ready = { id, chosen -> log += "ready:$id:$chosen" })

    @Before fun set() { dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()); Motion.still = true; forget() }
    @After fun back() { Motion.still = false; forget() }
    private fun forget() { RuntimeEnvironment.getApplication().getSharedPreferences("play", 0).edit().clear().commit(); StagePick.dealt = false }
    private fun show(vararg decks: HomeDeck) { rule.setContent { PlayHome(home(decks.toList()), top = {}, act = act, nav = {}) }; rule.waitForIdle() }
    private fun tap(what: String) { rule.onNodeWithContentDescription(what).performClick(); rule.waitForIdle() }
    private fun taken() = log.filterNot { it.startsWith("ready:") }

    @Test fun lateDecksAndReplacementsKeepTheSelectedDeckPlayable() {
        Motion.still = false
        StagePick.keep(RuntimeEnvironment.getApplication(), "d2")
        var available by mutableStateOf(emptyList<HomeDeck>())
        rule.mainClock.autoAdvance = false
        rule.setContent { PlayHome(home(available), top = {}, act = act, nav = {}) }
        rule.mainClock.advanceTimeBy(48)
        for (next in listOf(listOf(auras, burn), listOf(auras), listOf(auras, burn, short))) {
            rule.runOnUiThread { available = next }
            rule.mainClock.advanceTimeBy(48)
        }
        rule.mainClock.advanceTimeBy(800)
        rule.onNodeWithText("Boros Burn").assertIsDisplayed()
        tap("Play, Quick Play")
        assertEquals(listOf("play:d2"), taken())
        rule.mainClock.autoAdvance = true
    }

    @Test fun `Play starts the deck on the stage`() {
        show(auras, burn)
        rule.onNodeWithText("Mono-White Auras").assertIsDisplayed()
        rule.onNodeWithText("Standard  ·  60 cards").assertIsDisplayed()
        tap("Play, Quick Play"); assertEquals(listOf("play:d1"), taken())
    }

    @Test fun `the arrows and a swipe turn to the next deck, round and round`() {
        show(auras, burn)
        tap("Next deck"); tap("Play, Quick Play")
        tap("Next deck"); tap("Play, Quick Play")
        tap("Previous deck"); tap("Play, Quick Play")
        rule.onNodeWithTag("deckHero").performTouchInput { swipeLeft(startX = centerX + width * .3f, endX = centerX - width * .3f, durationMillis = 250) }; rule.waitForIdle()
        tap("Play, Quick Play")
        assertEquals(listOf("play:d2", "play:d1", "play:d2", "play:d1"), taken())
    }

    @Test fun `a deck missing cards says so and goes to Practice`() {
        show(auras, short)
        tap("Next deck"); rule.onNodeWithText("4 cards missing").assertIsDisplayed()
        tap("Practice", 0); assertEquals(listOf("practice:d3"), taken())
    }
    private fun tap(what: String, nth: Int) { rule.onAllNodes(androidx.compose.ui.test.hasContentDescription(what))[nth].performClick(); rule.waitForIdle() }

    @Test fun `Change deck opens the lobby, and every other way to play is one tap`() {
        show(auras)
        tap("Change deck"); tap("Practice"); tap("Friends"); tap("Story")
        assertEquals(listOf("mode:quick", "mode:practice", "mode:social", "story"), taken())
    }

    @Test fun `with no deck at all it asks for one`() {
        show()
        assertTrue(rule.onAllNodesWithText("Pick a deck").fetchSemanticsNodes().isNotEmpty())
        tap("Play, Quick Play"); assertEquals(listOf("mode:quick"), taken())
    }

    @Test fun `the deck you turned to is there the next time`() {
        var open by mutableStateOf(true)
        rule.setContent { if (open) PlayHome(home(listOf(auras, burn)), top = {}, act = act, nav = {}) }; rule.waitForIdle()
        tap("Next deck"); rule.runOnIdle { open = false }; rule.waitForIdle(); rule.runOnIdle { open = true }; rule.waitForIdle()
        tap("Play, Quick Play"); assertEquals(listOf("play:d2"), taken())
    }

    @Test fun `a deck you rest on is made ready, one missing cards is not`() {
        show(auras, short, burn)
        rule.mainClock.advanceTimeBy(1_200); rule.waitForIdle()
        assertEquals(listOf("ready:d1:true"), log.toList())
        tap("Next deck"); rule.mainClock.advanceTimeBy(1_200); rule.waitForIdle()
        tap("Next deck"); rule.mainClock.advanceTimeBy(1_200); rule.waitForIdle()
        assertEquals(listOf("ready:d1:true", "ready:d2:true"), log.toList())
    }

    @Test fun `the stage turns by itself until you turn it`() {
        Motion.still = false; rule.mainClock.autoAdvance = false
        rule.setContent { PlayHome(home(listOf(auras, burn)), top = {}, act = act, nav = {}) }
        // The page's clock and the phone's go together: a press right after a turn means the deck it turned from.
        fun wait(ms: Long) { repeat((ms / 48).toInt()) { org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofMillis(48)); rule.mainClock.advanceTimeBy(48) } } // whole frames: the test clock rounds up to them
        fun shown(): String { val before = log.size; rule.onNodeWithContentDescription("Play, Quick Play").performClick(); wait(600); return log.drop(before).first { it.startsWith("play:") } }
        wait(3_000); assertEquals("play:d1", shown())
        wait(7_400); assertEquals("turned once, at 7 s", "play:d2", shown())
        wait(7_400); assertEquals("and once more, 8 s later", "play:d1", shown())
        rule.onNodeWithContentDescription("Next deck").performClick(); wait(1_500); assertEquals("play:d2", shown())
        wait(4 * StageTurn.DWELL_MS); assertEquals("your own choice stays", "play:d2", shown())
    }

    /** Hand brief 5: the Weekly tab shows a weekly quest; the card's daily is the first unclaimed one. */
    @Test fun questCardTabs() {
        show(auras)
        val items = QuestTurn.items(PlayMath.quests(rules, JsonParser.parseString(progressStateText()).asJsonObject, "2026-11-03", ""))
        items.firstOrNull { !it.weekly }?.let { rule.onNodeWithText(it.row.quest.label).assertExists() }
        val wk = items.firstOrNull { it.weekly } ?: return
        rule.onNodeWithText("Weekly", substring = true).performClick(); rule.waitForIdle()
        rule.onNodeWithText(wk.row.quest.label).assertExists()
    }

    // ---- the plain sums

    @Test fun `a press just as it turns means the deck it was aimed at`() {
        assertEquals("the one it turned from", 50, StageTurn.meant(now = 1_300, turnedAt = 1_000, from = 50, page = 51))
        assertEquals("later, the one on the stage", 51, StageTurn.meant(now = 1_600, turnedAt = 1_000, from = 50, page = 51))
        assertEquals("never turned by itself", 7, StageTurn.meant(now = 100, turnedAt = 0, from = 0, page = 7))
    }

    @Test fun `the pages go round for any number of decks`() {
        for (n in listOf(1, 2, 3, 10, 37)) for (at in 0 until n) assertEquals(at, StageTurn.deck(StageTurn.page(n, at), n))
        assertEquals(9, StageTurn.deck(-1, 10)); assertEquals(-1, StageTurn.deck(3, 0)); assertEquals(1, StageTurn.pages(1))
    }

    @Test fun `it opens on the deck it was left on, else the first that can play`() {
        assertEquals(1, StagePick.start(listOf(auras, burn), "d2")); assertEquals(1, StagePick.start(listOf(short, burn), "gone")); assertEquals(0, StagePick.start(listOf(short), null)); assertEquals(0, StagePick.start(emptyList(), null))
    }

    @Test fun `your decks come first, the ready ones before the ones missing cards, then the free decks`() {
        fun d(id: String, unlocked: Boolean, cards: Int = 60) = TableDecks.Deck(id, id, "Modern", "", JsonObject().apply { add("cards", JsonArray().apply { if (cards > 0) add(JsonObject().apply { addProperty("name", "Mountain"); addProperty("qty", cards) }) }) }, false, unlocked)
        val all = listOf(d("free:a", true), d("one", true), d("two", false), d("three", true), d("empty", true, 0))
        assertEquals(listOf("three", "one", "two", "free:a"), StageDecks.order(all, listOf("two", "three")).map { it.id })
    }
}

/** Every name on the stage is whole on every screen it is drawn for: Randall's Fold open once read "Quick Pl…" (18 Nov). */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE) // real text measuring; legacy mode gives a name 10 px
@Config(sdk = [35])
class PlayStageNamesTest {
    @get:Rule val rule = createComposeRule()

    private fun whole() {
        dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()); Motion.still = true
        rule.setContent { PlayHome(home(listOf(HomeDeck("d1", "Imported deck", "Standard", 60, null), burn)), top = {}, act = PlayHomeActions(), nav = { PlayNav(PlayTab.HOME, {}) }) }
        rule.waitForIdle()
        for (name in listOf("Practice", "Friends", "Story", "Imported deck", "Play", "QUICK PLAY", "Trophies")) {
            val nodes = rule.onAllNodesWithText(name, useUnmergedTree = true).fetchSemanticsNodes()
            assertTrue("$name is not on the page", nodes.isNotEmpty())
            for (node in nodes) {
                val out = mutableListOf<TextLayoutResult>(); node.config.getOrNull(SemanticsActions.GetTextLayoutResult)?.action?.invoke(out)
                val r = out.singleOrNull() ?: continue
                // No ellipsis, every line inside the box, and a line may only break between words ("PLANESWAL / K" is a cut too).
                val ellipsis = (0 until r.lineCount).any { r.isLineEllipsized(it) }
                val wide = (0 until r.lineCount).any { r.getLineRight(it) - r.getLineLeft(it) > r.size.width + 1f } // the box is whole pixels
                val midWord = (0 until r.lineCount - 1).any { val e = r.getLineEnd(it); e in 1 until name.length && name[e - 1] != ' ' && name[e] != ' ' }
                assertEquals("$name is cut (ellipsis $ellipsis, wide $wide: ${(0 until r.lineCount).map { r.getLineLeft(it) to r.getLineRight(it) }} in ${r.size}, mid-word $midWord)", false, ellipsis || wide || midWord)
            }
        }
        Motion.still = false
    }

    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi") fun smallPhone() = whole()
    @Test @Config(qualifiers = "w344dp-h882dp-xhdpi") fun foldClosed() = whole()
    @Test @Config(qualifiers = "w411dp-h891dp-420dpi") fun phone() = whole()
    @Test @Config(qualifiers = "w750dp-h833dp-420dpi") fun foldOpen() = whole()
    @Test @Config(qualifiers = "w800dp-h1280dp-xhdpi") fun tabletUpright() = whole()
    @Test @Config(qualifiers = "w1280dp-h800dp-land-xhdpi") fun tablet() = whole()
    @Test @Config(qualifiers = "w891dp-h411dp-land-420dpi") fun phoneSideways() = whole()
    @Test @Config(qualifiers = "w640dp-h360dp-land-xhdpi") fun handheldSmall() = whole()
}
