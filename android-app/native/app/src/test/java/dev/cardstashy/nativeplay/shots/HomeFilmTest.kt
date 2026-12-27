package dev.cardstashy.nativeplay.shots

import android.graphics.BitmapFactory
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import com.github.takahirom.roborazzi.captureRoboImage
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.play.PlayMath
import dev.cardstashy.nativeplay.play.PlayRules
import dev.cardstashy.nativeplay.play.TableDecks
import dev.cardstashy.nativeplay.ui.GlassLight
import dev.cardstashy.nativeplay.ui.Mode
import dev.cardstashy.nativeplay.ui.PlayHome
import dev.cardstashy.nativeplay.ui.PlayHomeActions
import dev.cardstashy.nativeplay.ui.PlayHomeData
import dev.cardstashy.nativeplay.ui.PlayNav
import dev.cardstashy.nativeplay.ui.PlayTab
import dev.cardstashy.nativeplay.ui.StageDecks
import dev.cardstashy.nativeplay.ui.TopBarItems
import org.junit.After
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Films Play home as it moves, a picture every 32 ms of its own clock (join them at 31.25 a second): the cards dealt, the phone tilted, coins arriving, the stage turning
 * to the next deck and the menu's pieces playing. Only when HOME_FILM names a folder for the pictures (HOME_SHOT_ART: the card pictures).
 * The pictures are the app's real drawing; how fast a phone draws them is not something this can show.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xhdpi")
class HomeFilmTest {
    private val out = System.getenv("HOME_FILM")?.takeIf { it.isNotBlank() }?.let(::File)
    init { System.setProperty("robolectric.pixelCopyRenderMode", "hardware"); dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()) }
    @get:Rule val rule = createComposeRule()
    @After fun back() { System.clearProperty("robolectric.pixelCopyRenderMode"); dev.cardstashy.nativeplay.ui.homeArt = { it }; GlassLight.held.value = Offset.Zero }

    private val real = System.getenv("HOME_SHOT_ART")?.takeIf { it.isNotBlank() }?.let(::File)
    private val seen = HashMap<String, Any?>()
    private fun art(url: String): Any? = seen.getOrPut(url) {
        val path = url.substringBefore('?').split('/'); val kind = path.firstOrNull { it == "art_crop" || it == "normal" } ?: "art_crop"
        real?.resolve("$kind-${path.last()}")?.takeIf { it.exists() }?.let { f -> BitmapFactory.decodeFile(f.path)?.asImageBitmap() } }

    @Test fun film() {
        assumeTrue("HOME_FILM names no folder", out != null)
        val app = RuntimeEnvironment.getApplication()
        dev.cardstashy.nativeplay.ui.Motion.still = false; dev.cardstashy.nativeplay.ui.homeArt = ::art
        fun state(coins: Int) = JsonParser.parseString(dev.cardstashy.nativeplay.progressStateText()).asJsonObject.apply {
            add("wallet", JsonObject().apply { addProperty("coins", coins); addProperty("seal_c", 31); addProperty("seal_u", 115); addProperty("seal_r", 37); addProperty("seal_m", 15); addProperty("xp", 4600); addProperty("packs_opened", 40) })
            add("packs", JsonArray().apply { repeat(1580) { i -> add(JsonObject().apply { addProperty("id", "p$i"); addProperty("set", "fin") }) } }) }
        val rules = PlayRules(JsonParser.parseString(javaClass.classLoader!!.getResource("play-rules.json")!!.readText()).asJsonObject)
        val decks = StageDecks.build(app, null, null, TableDecks.freeFrom(JsonParser.parseString(app.assets.open("play/free-decks.json").bufferedReader().readText()).asJsonObject)).decks
        fun data(coins: Int) = PlayHomeData(state(coins), rules, PlayMath.StoryHome(1, 5, false), "2026-12-26", ambient = null, deck = decks[0], decks = decks)
        var now by mutableStateOf(data(1700)); var tab by mutableStateOf(PlayTab.HOME)
        rule.mainClock.autoAdvance = false
        rule.setContent { Box(Modifier) { PlayHome(now, top = { TopBarItems(Mode.PLAY, null, "Randall", unread = false, onSwitch = {}, onProfile = {}) }, act = PlayHomeActions(), nav = { PlayNav(tab, { tab = it }) }) } }
        val acts = mapOf(110 to { now = data(1950) }, 290 to { rule.onNodeWithContentDescription("Next deck").performClick(); Unit },
            350 to { tab = PlayTab.TRUNK }, 380 to { tab = PlayTab.DECKS }, 410 to { tab = PlayTab.SHOP }, 440 to { tab = PlayTab.TROPHIES }, 470 to { tab = PlayTab.HOME })
        val from = System.getenv("HOME_FILM_FROM")?.toIntOrNull() ?: 0; val to = System.getenv("HOME_FILM_TO")?.toIntOrNull() ?: 510; val step = System.getenv("HOME_FILM_STEP")?.toIntOrNull() ?: 1
        for (f in 0 until to) {
            acts[f]?.invoke()
            if (f in 38..100) GlassLight.held.value = Offset(kotlin.math.sin((f - 38) / 62f * 2f * Math.PI.toFloat()) * .75f, kotlin.math.sin((f - 38) / 62f * 4f * Math.PI.toFloat()) * .25f) else GlassLight.held.value = Offset.Zero
            rule.mainClock.advanceTimeBy(32) // two whole frames of its clock: it rounds anything else up, and the film would run fast
            if (f >= from && (f - from) % step == 0) rule.onRoot().captureRoboImage(File(out, "f%04d.png".format(f)).path)
        }
    }
}
