package dev.cardstashy.nativeplay.ui

import androidx.compose.ui.test.hasScrollToIndexAction
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToIndex
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Http
import dev.cardstashy.nativeplay.art.CardArt
import dev.cardstashy.nativeplay.art.ScryfallGate
import dev.cardstashy.nativeplay.play.CardFacts
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.semantics.SemanticsActions

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w390dp-h844dp-xxhdpi")
class InventoryFlowTest {
    @get:Rule val rule = createComposeRule()
    private val before = CardFacts.cards.value
    private val prints = CardFacts.prints.value
    private val previousMotion = Motion.still
    private val previousHttp = Http.fake

    @Before fun start() {
        Motion.still = true
        CardArt.init(RuntimeEnvironment.getApplication())
        Http.fake = { _, _, _ -> null }
        ScryfallGate.reset()
        val time = java.util.concurrent.atomic.AtomicLong(1_000_000L)
        ScryfallGate.now = { time.get() }
        ScryfallGate.pause = { time.addAndGet(it) }
        ScryfallGate.send = { _, _ -> ScryfallGate.Reply(404, null) }
    }

    @After fun restore() {
        Motion.still = previousMotion
        Http.fake = previousHttp
        ScryfallGate.reset()
        CardFacts.cards.value = before
        CardFacts.prints.value = prints
    }

    @Test fun lastCardInALargeTrunkCanBeOpenedWithoutSearching() {
        val rows = (1..324).map { i -> JsonObject().apply {
            addProperty("name", "Card " + i.toString().padStart(3, '0'))
            addProperty("oracle_id", "o$i")
            addProperty("id", "p$i")
            addProperty("rarity", "common")
        } }
        CardFacts.seed(rows)
        val state = JsonObject().apply { add("cards", JsonArray().apply { rows.forEach { row ->
            add(JsonObject().apply {
                add("o", row["oracle_id"])
                add("n", row["name"])
                addProperty("r", "common")
                addProperty("c", 1)
            })
        } }) }
        var opened: CardPick? = null
        rule.setContent { TrunkScreen(state, {}, { opened = it }, {}) {} }
        rule.onNode(hasScrollToIndexAction()).performScrollToIndex(324)
        rule.waitForIdle()
        rule.onNodeWithText("Card 324").performClick()
        rule.runOnIdle { assertEquals("o324", opened?.oracle) }
    }

    @Test fun aNameOnlyCardCanRecoverFromAnOfflineLookupWithoutClosing() {
        val pick = CardPick("Retry this card", "", null, "nonfoil")
        rule.setContent { CardSheet(pick, null, CardSheetActions(), {}) }
        rule.waitUntil(10_000) { rule.onAllNodesWithText("Try again").fetchSemanticsNodes().isNotEmpty() }
        val sends = java.util.concurrent.atomic.AtomicInteger()
        ScryfallGate.send = { _, _ -> sends.incrementAndGet(); ScryfallGate.Reply(200, JsonParser.parseString(
            """{"data":[{"id":"qa-print","oracle_id":"qa-oracle","name":"Retry this card","type_line":"Instant","rarity":"common","finishes":["nonfoil"]}]}"""
        ).asJsonObject) }
        rule.onNodeWithText("Try again").performSemanticsAction(SemanticsActions.OnClick)
        rule.waitForIdle()
        rule.waitUntil(10_000) { sends.get() > 0 }
        rule.waitUntil(10_000) { cachedSheetCard(pick)?.get("id")?.asString == "qa-print" }
        rule.waitUntil(10_000) { rule.onAllNodesWithText("Overview").fetchSemanticsNodes().isNotEmpty() }
        assertEquals("qa-print", cachedSheetCard(pick)?.get("id")?.asString)
    }
}
