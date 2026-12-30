package dev.cardstashy.nativeplay.shots

import android.graphics.BitmapFactory
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.unit.dp
import com.github.takahirom.roborazzi.captureRoboImage
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.play.PlayMath
import dev.cardstashy.nativeplay.play.PlayRules
import dev.cardstashy.nativeplay.play.TableDecks
import dev.cardstashy.nativeplay.ui.Mode
import dev.cardstashy.nativeplay.ui.PlayHome
import dev.cardstashy.nativeplay.ui.PlayHomeActions
import dev.cardstashy.nativeplay.ui.PlayHomeData
import dev.cardstashy.nativeplay.ui.PlayNav
import dev.cardstashy.nativeplay.ui.PlayTab
import dev.cardstashy.nativeplay.ui.TopBarItems
import org.junit.After
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Play home as Randall's phone showed it on 26 Dec (411 x 960 dp, wallet 1,700 / 31 / 115 / 37 / 15 / 1,580, Story battle 6 of 8, no
 * deck of their own ready), as the deck stage, on a small phone, their phone, the Fold open, tablets and handhelds held sideways.
 * Real card pictures come from HOME_SHOT_ART (never kept in the repository); without it the pictures are plain colour fields.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class DeckStageShotTest {
    @get:Rule val rule = createComposeRule()
    // The glass is a shader, which only the hardware renderer draws.
    init { System.setProperty("robolectric.pixelCopyRenderMode", "hardware"); dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()) }
    @After fun back() { System.clearProperty("robolectric.pixelCopyRenderMode"); dev.cardstashy.nativeplay.ui.homeArt = { it } }

    private val real = System.getenv("HOME_SHOT_ART")?.takeIf { it.isNotBlank() }?.let(::File)
    /** "…/art_crop/front/a/b/<id>.jpg" is art_crop-<id>.jpg in the folder. */
    private fun art(url: String): Any? {
        val path = url.substringBefore('?').split('/'); val kind = path.firstOrNull { it == "art_crop" || it == "normal" } ?: "art_crop"
        real?.resolve("$kind-${path.last()}")?.takeIf { it.exists() }?.let { f -> BitmapFactory.decodeFile(f.path)?.let { return it.asImageBitmap() } }
        val w = 200; val h = if (kind == "normal") 279 else 146; val hue = (path.last().hashCode() and 0x7fffffff) % 360
        return android.graphics.Bitmap.createBitmap(IntArray(w * h) { i -> android.graphics.Color.HSVToColor(floatArrayOf(hue.toFloat(), .5f, .8f - .4f * (i / w) / h)) }, w, h, android.graphics.Bitmap.Config.ARGB_8888).asImageBitmap()
    }

    /** The stage's decks exactly as the app builds them from its own copy of the free Commander decks (StageDecks, TableDecks.bundledFree). */
    private val decks by lazy {
        val app = RuntimeEnvironment.getApplication()
        val free = TableDecks.freeFrom(JsonParser.parseString(app.assets.open("play/free-decks.json").bufferedReader().readText()).asJsonObject)
        dev.cardstashy.nativeplay.ui.StageDecks.build(app, JsonParser.parseString(dev.cardstashy.nativeplay.progressStateText()).asJsonObject, null, free).decks
    }

    private fun homeData(): PlayHomeData {
        val state = JsonParser.parseString(dev.cardstashy.nativeplay.progressStateText()).asJsonObject.apply {
            add("wallet", JsonObject().apply { addProperty("coins", 1700); addProperty("seal_c", 31); addProperty("seal_u", 115); addProperty("seal_r", 37); addProperty("seal_m", 15); addProperty("xp", 4600); addProperty("packs_opened", 40) })
            add("packs", JsonArray().apply { repeat(1580) { i -> add(JsonObject().apply { addProperty("id", "p$i"); addProperty("set", "fin") }) } })
        }
        val rules = PlayRules(JsonParser.parseString(javaClass.classLoader!!.getResource("play-rules.json")!!.readText()).asJsonObject)
        return PlayHomeData(state, rules, PlayMath.StoryHome(1, 5, false), "2026-12-26", ambient = null, deck = decks.firstOrNull { it.missing == 0 }, decks = decks)
    }

    private fun show(still: Boolean = true) {
        dev.cardstashy.nativeplay.ui.Motion.still = still
        dev.cardstashy.nativeplay.ui.homeArt = ::art
        val data = homeData()
        rule.setContent {
            Box(Modifier) {
                PlayHome(data, top = { TopBarItems(Mode.PLAY, null, "Randall", unread = false, onSwitch = {}, onProfile = {}) }, act = PlayHomeActions(), nav = { PlayNav(PlayTab.HOME, {}) })
            }
        }
        rule.waitForIdle()
    }
    private fun shot(name: String) = rule.onRoot().captureRoboImage(File(System.getProperty("shotsDir"), "deck-stage/$name.png").path)

    @Config(qualifiers = "w411dp-h960dp-420dpi") @Test fun phone() { show(); shot("phone") }
    @Config(qualifiers = "w360dp-h640dp-xhdpi") @Test fun small() {
        show()
        shot("small")
        val layouts = mutableListOf<androidx.compose.ui.text.TextLayoutResult>()
        rule.onNodeWithText(decks.first { it.missing == 0 }.name, useUnmergedTree = true)
            .performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.GetTextLayoutResult) { it(layouts) }
        org.junit.Assert.assertTrue("a small phone shows the whole title",
            layouts.isNotEmpty() && layouts.none { it.hasVisualOverflow || it.isLineEllipsized(0) })
    }
    @Config(qualifiers = "w750dp-h833dp-xhdpi") @Test fun foldOpen() { show(); shot("fold-open") }
    @Config(qualifiers = "w1280dp-h800dp-hdpi") @Test fun tablet() { show(); shot("tablet") }
    @Config(qualifiers = "w800dp-h1280dp-hdpi") @Test fun tabletUpright() { show(); shot("tablet-upright") }
    @Config(qualifiers = "w844dp-h390dp-xhdpi") @Test fun phoneSideways() { show(); shot("phone-sideways") }
    @Config(qualifiers = "w960dp-h540dp-xhdpi") @Test fun handheld() { show(); shot("handheld") }
    @Config(qualifiers = "w640dp-h360dp-xxhdpi") @Test fun handheldSmall() { show(); shot("handheld-small") }

    /** Collection's menu, dark and Light, and as the rail down the side. */
    @Config(qualifiers = "w500dp-h460dp-xhdpi") @Test fun collectionMenu() {
        dev.cardstashy.nativeplay.ui.Motion.still = true
        val was = dev.cardstashy.nativeplay.ui.AppSettings.theme
        rule.setContent {
            androidx.compose.foundation.layout.Row(Modifier.background(dev.cardstashy.nativeplay.ui.Site.Bg)) {
                dev.cardstashy.nativeplay.ui.CollectionNav(dev.cardstashy.nativeplay.ui.CollectionTab.DECKS, vertical = true, scan = false) {}
                androidx.compose.foundation.layout.Column(Modifier.weight(1f).fillMaxHeight(), verticalArrangement = androidx.compose.foundation.layout.Arrangement.SpaceEvenly) {
                    for (tab in listOf(dev.cardstashy.nativeplay.ui.CollectionTab.HOME, dev.cardstashy.nativeplay.ui.CollectionTab.SEARCH, null)) Box(Modifier.width(390.dp)) { dev.cardstashy.nativeplay.ui.CollectionNav(tab, vertical = false, scan = true) {} }
                }
            }
        }
        try { for (theme in listOf("dark", "light")) { rule.runOnIdle { dev.cardstashy.nativeplay.ui.AppSettings.applyTheme(theme) }; rule.waitForIdle(); shot("collection-menu-$theme") } }
        finally { dev.cardstashy.nativeplay.ui.AppSettings.applyTheme(was) }
    }

    /** One page giving way to the next, as frames side by side: Play home to Decks on the menu, then into a deck and back. */
    @Config(qualifiers = "w411dp-h820dp-xhdpi") @Test fun pageTurns() {
        dev.cardstashy.nativeplay.ui.Motion.still = false; dev.cardstashy.nativeplay.ui.homeArt = ::art
        var page by mutableStateOf("home"); var move = dev.cardstashy.nativeplay.ui.PageMove.RIGHT
        val data = homeData()
        rule.setContent { dev.cardstashy.nativeplay.ui.PageStage(page, { _, _ -> move }, Modifier.background(androidx.compose.ui.graphics.Color.Black)) {
            if (page == "home") PlayHome(data, top = { TopBarItems(Mode.PLAY, null, "Randall", unread = false, onSwitch = {}, onProfile = {}) }, act = PlayHomeActions(), nav = { PlayNav(PlayTab.HOME, {}) })
            else Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color(0xFF14161C))) {
                androidx.compose.foundation.layout.Column(Modifier.padding(24.dp)) { repeat(5) { i -> androidx.compose.material3.Text("${page} ${i + 1}", Modifier.padding(vertical = 22.dp), style = dev.cardstashy.nativeplay.ui.Type.Title) } }
                if (page == "decks") Box(Modifier.align(androidx.compose.ui.Alignment.BottomCenter)) { PlayNav(PlayTab.DECKS, {}) }
            }
        } }
        rule.waitForIdle(); rule.mainClock.autoAdvance = false; rule.mainClock.advanceTimeBy(1500)
        for ((to, m) in listOf("decks" to dev.cardstashy.nativeplay.ui.PageMove.RIGHT, "a deck" to dev.cardstashy.nativeplay.ui.PageMove.DEEPER, "decks" to dev.cardstashy.nativeplay.ui.PageMove.BACK, "home" to dev.cardstashy.nativeplay.ui.PageMove.LEFT, "match" to dev.cardstashy.nativeplay.ui.PageMove.DIVE)) {
            move = m; page = to; rule.mainClock.advanceTimeByFrame(); rule.mainClock.advanceTimeByFrame()
            for (k in 0..3) { rule.mainClock.advanceTimeBy(48); shot("turn-${m.name.lowercase()}-$k") }
            rule.mainClock.advanceTimeBy(600)
        }
    }
}
