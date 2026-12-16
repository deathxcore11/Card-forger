package dev.cardstashy.nativeplay.shots

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.art.CardImageTest
import dev.cardstashy.nativeplay.match.EngineSession
import dev.cardstashy.nativeplay.match.LocalSession
import dev.cardstashy.nativeplay.match.MatchController
import dev.cardstashy.nativeplay.match.RULES_OUT_OF_DATE
import dev.cardstashy.nativeplay.match.Stage
import dev.cardstashy.nativeplay.match.quickInput
import dev.cardstashy.nativeplay.ui.TableScreen
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.annotation.LooperMode
import java.io.File
import java.nio.file.Files
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/**
 * Randall 7 Dec on 0.4.121: every Magic match sat on "Preparing the table" and Android said the app wasn't responding.
 * The exact input: the rules bundle that shipped in the app (rules-20261123, valid until 30 Nov) on the real engine, a Quick Play
 * match. Forge refuses it (rules_data_stale) and its answer has no seats. Before the fix the table drew that answer as a board and
 * threw on the main thread, and the reader kept asking Forge every 50 ms. Now: the plain reason, no throw, and the reading stops.
 *
 * Needs ENGINE_ROOT (the unpacked engine pack) and STALE_RULES (a folder holding that expired bundle).
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@LooperMode(LooperMode.Mode.PAUSED)
class RulesStaleMatchTest {
    init { dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()); CardImageTest.art = { _, _ -> null } }
    @get:org.junit.Rule val rule = androidx.compose.ui.test.junit4.createAndroidComposeRule<androidx.activity.ComponentActivity>()
    private fun deck(vararg rows: Pair<String, Int>) = JsonObject().apply { add("cards", JsonArray().apply { rows.forEach { (n, q) -> add(JsonObject().apply { addProperty("name", n); addProperty("qty", q) }) } }) }

    @Config(sdk = [35], qualifiers = "w411dp-h891dp-land-xxhdpi")
    @Test fun staleRulesSayWhyAndStopReading() {
        val root = System.getProperty("engineRoot").orEmpty(); val stale = System.getenv("STALE_RULES").orEmpty()
        assumeTrue(root.isNotEmpty() && File(root).isDirectory && File(stale, "manifest.json").isFile)
        assertTrue("STALE_RULES must be the expired bundle", File(stale, "manifest.json").readText().contains("\"validUntilExclusive\": \"2026-11-30\""))
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", stale)
        LocalEngine.init(root)
        val input = quickInput("Modern", deck("Mountain" to 24, "Goblin Guide" to 4, "Lightning Bolt" to 4, "Monastery Swiftspear" to 4, "Hill Giant" to 24),
            deck("Island" to 24, "Memnite" to 4, "Opt" to 4, "Grizzly Bears" to 28))
        val reads = AtomicInteger()
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val c = MatchController(scope, input) {
            val s = LocalSession(LocalEngine.start(input, 7L))
            object : EngineSession { override fun call(method: String, path: String, body: String?) = s.call(method, path, body).also { if (path == "/state") reads.incrementAndGet() }; override fun close() = s.close() }
        }
        rule.mainClock.autoAdvance = false
        rule.setContent { TableScreen(c, onHome = {}, onRematch = {}) }
        c.start()
        val until = System.currentTimeMillis() + 60_000
        while (System.currentTimeMillis() < until && c.stage.value != Stage.FAILED) { rule.mainClock.advanceTimeBy(100); shadowOf(android.os.Looper.getMainLooper()).idleFor(100, TimeUnit.MILLISECONDS); Thread.sleep(20) }
        assertEquals(Stage.FAILED, c.stage.value)
        assertEquals(RULES_OUT_OF_DATE, c.failure.value)
        // Five more seconds of the table on screen: nothing may throw while it shows the reason, and Forge is not asked again.
        val readsAtFailure = reads.get()
        repeat(50) { rule.mainClock.advanceTimeBy(100); shadowOf(android.os.Looper.getMainLooper()).idleFor(100, TimeUnit.MILLISECONDS); Thread.sleep(20) }
        assertTrue("reads went on after the refusal: $readsAtFailure then ${reads.get()}", reads.get() <= readsAtFailure + 1)
        println("STALE reads=${reads.get()} failure=${c.failure.value}")
        scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
    }
}
