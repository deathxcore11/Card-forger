package dev.cardstashy.nativeplay.shots

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.dp
import com.github.takahirom.roborazzi.captureRoboImage
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.SavedInputs
import dev.cardstashy.nativeplay.collection.CollectionEngine
import kotlinx.coroutines.runBlocking
import dev.cardstashy.nativeplay.ui.Site
import dev.cardstashy.nativeplay.ui.SitePanel
import dev.cardstashy.nativeplay.ui.SitePanelModel
import dev.cardstashy.nativeplay.ui.SiteUi
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** A Play deck's Power tab (CollectionEngineTest.playPower): the Collection's Power view, Play-safe, without Upgrades or prices. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w390dp-h2600dp-xxhdpi")
class PlayPowerShotTest {
    @get:Rule val rule = createComposeRule()

    @Test fun playDeck() = screen("Modern", "Against the field")
    @Test fun unavailableForTheWrongFormat() = screen("Pioneer", "not legal in Pioneer")

    private fun screen(format: String, expected: String) {
        dev.cardstashy.nativeplay.ui.Motion.still = true
        dev.cardstashy.nativeplay.art.CardArt.init(org.robolectric.RuntimeEnvironment.getApplication())
        val m = runBlocking {
            // One 60-card tournament list, with the same printing data for both format checks. No prior test has to run.
            val input = SavedInputs.read("play-decks/finder-modern").asJsonObject
            val list = input["decks"].asJsonArray.map { it.asJsonObject }.first { it["key"].asString == "mtgo:12856678:2690217" }
            val catalog = JsonObject().apply {
                for (e in input["cards"].asJsonArray) {
                    val name = e.asJsonObject["name"].asString.lowercase()
                    add(name, e); add(name.substringBefore(" // "), e)
                }
            }
            val deck = JsonObject().apply { add("name", list["name"]); addProperty("format", format); add("cards", list["main"]) }
            CollectionEngine.restart()
            CollectionEngine.initFrom(File(System.getProperty("repoRoot"), "android-app/native/app/src/main/assets/collection-engine.js"))
            try {
                CollectionEngine.load(JsonObject(), catalog.toString())
                val model = CollectionEngine.playPower(deck)
                check(!model.toString().contains("Upgrades") && !model.toString().contains("$"))
                check(!model.toString().contains("Power unavailable until the checks pass"))
                if (format == "Modern") check(model.toString().contains("This strategy has no Power rating yet"))
                else check(model.toString().contains("Resolve legality, format and card-data checks first"))
                SitePanelModel.parse(model)
            } finally { CollectionEngine.restart() }
        }
        rule.setContent {
            Box(Modifier.fillMaxSize().background(Site.Bg).verticalScroll(rememberScrollState())) {
                Box(Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 4.dp)) { SitePanel(m, SiteUi({}, { _, _ -> }, {}, 390.dp)) }
            }
        }
        rule.waitForIdle()
        for (t in listOf("Deck Power", expected)) assertTrue(t, rule.onAllNodesWithText(t, substring = true, ignoreCase = true).fetchSemanticsNodes().isNotEmpty())
        assertTrue(rule.onAllNodesWithText("Upgrades").fetchSemanticsNodes().isEmpty())
        val shot = if (format == "Modern") "play-power-tab.png" else "play-power-format-check.png"
        rule.onRoot().captureRoboImage(File(System.getProperty("shotsDir"), shot).path)
    }
}
