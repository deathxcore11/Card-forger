package dev.cardstashy.nativeplay.shots

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onRoot
import com.github.takahirom.roborazzi.captureRoboImage
import dev.cardstashy.nativeplay.match.MatchController
import dev.cardstashy.nativeplay.match.Plate
import dev.cardstashy.nativeplay.ui.LocalVersusBeat
import dev.cardstashy.nativeplay.ui.Motion
import dev.cardstashy.nativeplay.ui.TossScreen
import dev.cardstashy.nativeplay.ui.VersusBeat
import dev.cardstashy.nativeplay.ui.VersusScreen
import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Quick Play's reveal (play-forge-pregame.js forge-intro-power), and how it opens onto the coin toss. SOAK_ART: a folder of card pictures by name. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w844dp-h390dp-xxhdpi")
class VersusShotTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()
    init { dev.cardstashy.nativeplay.art.CardArt.init(org.robolectric.RuntimeEnvironment.getApplication()) }
    private val real = System.getenv("SOAK_ART")?.takeIf { it.isNotBlank() }?.let(::File)
    private val pictures = HashMap<String, androidx.compose.ui.graphics.ImageBitmap?>()
    init { if (real != null) dev.cardstashy.nativeplay.art.CardImageTest.art = { n, _ -> pictures.getOrPut(n) { real.resolve("crop-" + n.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-') + ".jpg").takeIf { it.exists() }?.let { android.graphics.BitmapFactory.decodeFile(it.path)?.asImageBitmap() } } } }
    @After fun back() { Motion.still = false; dev.cardstashy.nativeplay.art.CardImageTest.art = null }

    private fun face(name: String) = name.takeIf { real != null }
    private val line = "Wild Card · Bracket 4 Optimized · 83 · You’re the underdog"
    private fun you() = Plate("Elder Owyn Lyons", "You", face("Cloud, Ex-SOLDIER"))
    private fun cpu() = Plate("Sisay, Weatherlight Captain", "CPU · Commander", face("Y'shtola, Night's Blessed"), line)
    private fun shot(name: String) = rule.onRoot().captureRoboImage(File(System.getProperty("shotsDir"), name).path)

    @Test fun quickMatchup() {
        val beat = VersusBeat(you()).apply { meet(you(), cpu()) }
        rule.setContent { VersusScreen(beat) }
        repeat(20) { Thread.sleep(30); rule.mainClock.advanceTimeBy(100); rule.waitForIdle() }
        assertTrue(rule.onAllNodesWithText(line).fetchSemanticsNodes().isNotEmpty())
        shot("versus-quick-matchup.png")
    }

    @Test fun missingArtDoesNotPrintTheCardNameBehindTheDeckName() {
        Motion.still = true
        dev.cardstashy.nativeplay.art.CardImageTest.art = { _, _ -> null }
        val mine = Plate("Elder Owyn Lyons", "You", "Cloud, Ex-SOLDIER")
        val beat = VersusBeat(mine).apply { meet(mine, cpu()) }
        rule.setContent { VersusScreen(beat) }
        rule.waitForIdle()
        shot("versus-missing-cover.png")
        assertTrue(rule.onAllNodesWithText(mine.name).fetchSemanticsNodes().isNotEmpty())
        assertTrue(rule.onAllNodesWithText("Cloud, Ex-SOLDIER").fetchSemanticsNodes().isEmpty())
    }

    /** The whole way: both decks in, the seal, the pictures loading, then into the coin and the coin up. */
    @Test @Config(qualifiers = "w844dp-h390dp-xhdpi") fun strip() {
        val beat = VersusBeat(you()); var table by mutableStateOf(false)
        val every = System.getenv("VERSUS_FILM_MS")?.toLongOrNull()
        rule.mainClock.autoAdvance = false
        rule.setContent { Box(Modifier.fillMaxSize()) {
            if (table) CompositionLocalProvider(LocalVersusBeat provides beat) { TossScreen(MatchController.Toss(youFirst = true, flip = true), cpu(), onDone = {}, you = you()) }
            VersusScreen(beat)
        } }
        fun change(what: () -> Unit) { rule.runOnUiThread { what(); Snapshot.sendApplyNotifications() } }
        var t = 0L; var n = 0
        fun pictures() = repeat(12) { Thread.sleep(40); rule.mainClock.advanceTimeByFrame() }
        pictures(); change { beat.meet(you(), cpu()); beat.preparing = true }; pictures()
        fun until(end: Long, step: Long) { while (t < end) { rule.mainClock.advanceTimeBy(step); t += step; shot("versus/${if (every != null) "f%04d" else "%02d"}.png".format(n++)) } }
        if (every != null) { until(1700, every); change { beat.preparing = false; table = true; beat.open() }; until(5600, every); return }
        until(960, 96); change { beat.preparing = false; table = true; beat.open() }; until(1800, 64)
        assertFalse("the beat is gone once the coin is thrown", beat.up)
    }
}
