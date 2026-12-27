package dev.cardstashy.nativeplay.shots

import android.os.Looper
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.performTouchInput
import com.github.takahirom.roborazzi.captureRoboImage
import dev.cardstashy.nativeplay.MainActivity
import dev.cardstashy.nativeplay.art.CardImageTest
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.annotation.LooperMode
import java.io.File
import java.nio.file.Files
import java.util.concurrent.TimeUnit

/**
 * The whole app in one piece, as a phone starts it: MainActivity itself, from the opening screen to Play home, through the menu's
 * pages and back, then Play into a real match on the real engine. Any throw on the way fails it. Signed out and with no network.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@LooperMode(LooperMode.Mode.PAUSED)
class AppStartTest {
    init {
        System.setProperty("robolectric.pixelCopyRenderMode", "hardware")
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString())
        val art = System.getenv("SOAK_ART")?.let(::File)
        CardImageTest.art = { name, _ -> art?.resolve("$name.jpg")?.takeIf { it.isFile }?.let { android.graphics.BitmapFactory.decodeFile(it.path)?.asImageBitmap() } }
    }
    @get:Rule val rule = createAndroidComposeRule<MainActivity>()
    private val shots = File(System.getProperty("shotsDir") ?: "shots", "app-start").apply { mkdirs() }

    private fun step(ms: Long, each: Long = 50) { var t = 0L; while (t < ms) { rule.mainClock.advanceTimeBy(each); shadowOf(Looper.getMainLooper()).idleFor(each, TimeUnit.MILLISECONDS); Thread.sleep(4); t += each } }
    private fun until(what: String, max: Long = 60_000, ok: () -> Boolean) {
        val end = System.currentTimeMillis() + max
        while (System.currentTimeMillis() < end) { if (ok()) { println("APP $what"); return }; step(100) }
        shot("stuck"); throw AssertionError("never came: $what; on show: ${words()}")
    }
    private fun shot(name: String) = runCatching { rule.onAllNodes(isRoot())[0].captureRoboImage(shots.resolve("$name.png").path) }.onFailure { println("APP no picture $name: $it") }
    /** Every text and description on show. */
    private fun words(): List<String> = rule.onAllNodes(isRoot()).fetchSemanticsNodes(false).flatMap { r ->
        fun all(n: androidx.compose.ui.semantics.SemanticsNode): List<String> = (n.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } + n.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty()) + n.children.flatMap(::all)
        all(r)
    }.filter { it.isNotBlank() }
    private fun has(t: String) = words().any { it.contains(t, true) }
    private fun node(t: String): SemanticsNodeInteraction? {
        val m = (hasText(t) or hasContentDescription(t)) and hasClickAction()
        val n = rule.onAllNodes(m).fetchSemanticsNodes(false); return if (n.isEmpty()) null else rule.onAllNodes(m)[0]
    }
    private fun tap(t: String) { val n = node(t) ?: throw AssertionError("no button \"$t\"; on show: ${words()}"); n.performTouchInput { click() }; println("APP tap $t") }

    private fun back() { rule.runOnUiThread { rule.activity.onBackPressedDispatcher.onBackPressed() }; println("APP back") }

    private fun walk(name: String, match: Boolean) {
        val root = System.getProperty("engineRoot").orEmpty(); assumeTrue(root.isNotEmpty() && File(root).isDirectory)
        rule.mainClock.autoAdvance = false
        step(400); shot("$name-0-opening")
        until("home", 90_000) { node("Play") != null && has("Practice") }
        step(2500)
        // An update waiting on the server shows its card over the first page: put it off, as a player would.
        if (node("Later") != null) { shot("$name-1-update"); tap("Later"); step(60); shot("$name-1-update-leaving"); step(600) }
        shot("$name-1-home"); println("APP words ${words()}")
        for (tab in listOf("Collection", "Account")) if (node(tab) != null) {
            tap(tab); step(130); shot("$name-2-$tab-moving"); step(2500); shot("$name-2-$tab"); println("APP $tab ${words().take(40)}")
            back(); step(130); shot("$name-2-$tab-back"); step(1200)
        }
        shot("$name-3-home-again"); println("APP words ${words()}")
        if (!match) return
        tap("Play"); step(900)
        // Signed out, Quick Play asks which of the starter decks to play.
        if (has("Demo decks")) { shot("$name-4-pick"); tap("Ember Rush") }
        for (i in 0..15) { step(150); shot("$name-5-start-${"%02d".format(i)}") }
        println("APP words ${words()}")
        until("the opening hand", 120_000) { words().any { it.startsWith("Keep") } }
        step(1500); shot("$name-6-hand"); println("APP words ${words()}")
        tap(words().first { it.startsWith("Keep") })
        for (i in 0..5) { step(1500); shot("$name-7-table-$i") }
        println("APP words ${words()}")
        // The match's own menu, in and out.
        node("Match menu")?.let { tap("Match menu"); step(400); shot("$name-8-menu"); tap("Resume"); step(60); shot("$name-8-menu-leaving"); step(400); shot("$name-8-menu-gone") }
        back(); step(600); shot("$name-9-leave"); println("APP words ${words()}")
        if (node("Leave") != null) { tap("Leave"); step(150); shot("$name-9-leaving"); step(2500); shot("$name-9-home"); println("APP words ${words()}") }
    }

    @Config(sdk = [35], qualifiers = "w411dp-h891dp-port-xxhdpi") @Test fun phone() = walk("phone", true)
}
