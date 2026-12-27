package dev.cardstashy.nativeplay.match

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.engine.MatchState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.io.File
import java.nio.file.Files
import java.util.concurrent.TimeUnit

/**
 * Whole test matches, 26 Dec (Avengers against Grave Danger): one creature was put in front of an attacker with menace, "Block with 1" was
 * pressed, and nothing happened or was said, over nine thousand presses long. Forge had refused and said why; the table never read it.
 * The same moment here in a real match from a set deal: the refusal is said, said again on the next press, and "No blocks" goes on.
 * Run with ENGINE_ROOT = the unpacked engine.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class BlockRefusalTest {
    private fun deck(vararg rows: Pair<String, Int>) = JsonObject().apply { add("cards", JsonArray().apply { rows.forEach { (n, q) -> add(JsonObject().apply { addProperty("name", n); addProperty("qty", q) }) } }) }
    private fun names(vararg n: String) = JsonArray().apply { n.forEach { add(it) } }

    @Test fun `a block Forge refuses says why, every time`() {
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        val setup = JsonObject().apply { add("stack", JsonObject().apply {
            add("hero", names("Ornithopter", "Forest", "Forest", "Forest", "Forest", "Forest", "Forest", "Forest", "Forest", "Forest", "Forest", "Forest"))
            add("villain", names("Mountain", "Mountain", "Mountain", "Boggart Brute", "Mountain", "Mountain", "Mountain", "Mountain", "Mountain", "Mountain", "Mountain", "Mountain")) })
            addProperty("noMulligan", true) }
        val input = forgeInput("Modern", deck("Forest" to 56, "Ornithopter" to 4), deck("Mountain" to 56, "Boggart Brute" to 4), "Medium", startingPlayer = "second", quick = false, setup = setup)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val c = MatchController(scope, input) { LocalSession(LocalEngine.start(input, 7L)) }
        fun step(ms: Long = 20) { shadowOf(android.os.Looper.getMainLooper()).idleFor(ms, TimeUnit.MILLISECONDS); Thread.sleep(4) }
        fun until(what: String, seconds: Int = 60, ok: () -> Boolean) { val end = System.currentTimeMillis() + seconds * 1000L; while (!ok()) { check(System.currentTimeMillis() < end) { "no $what: ${c.shown.value?.let { "turn ${it.turn} ${it.phase} input=${it.inputType} note=${c.note.value}" }}" }; step() } }
        try {
            c.start()
            // Play what the deal gives until the Brute attacks past the one Ornithopter, which can't block it alone.
            var last = -1L
            until("attack by the Brute", 120) {
                val st = c.shown.value ?: return@until false
                if (c.stage.value == Stage.TOSS) c.tossFinished()
                if (st.inputType == "InputBlock" && c.live.value && st.cpu.battlefield.any { it.attacking && it.name == "Boggart Brute" }) return@until st.me.battlefield.any { it.name == "Ornithopter" }
                if (c.live.value && !c.sending.value && st.revision != last) { last = st.revision
                    val bird = st.me.hand.firstOrNull { it.name == "Ornithopter" && it.id in st.selection.actionable }
                    if (st.prompt == null && st.inputType == "InputPassPriority" && st.activePlayer == st.viewer && st.stack.isEmpty() && bird != null) c.card(bird.id) else if (st.prompt == null) c.ok() }
                false
            }
            fun now(): MatchState = c.shown.value!!
            val brute = now().cpu.battlefield.first { it.attacking }.id; val bird = now().me.battlefield.first { it.name == "Ornithopter" }.id
            val why = "Boggart Brute has menace. Block it with two or more creatures, or not at all."
            c.block(bird, brute); until("the block") { now().card(bird)?.blocking == true && c.live.value && !c.sending.value }
            c.ok(); until("the reason") { c.note.value == why }
            assertEquals("Forge still asks for blocks", "InputBlock", now().inputType)
            until("the line to go") { c.note.value == null && c.live.value }
            c.ok(); until("the reason again") { c.note.value == why }
            // "No blocks" takes the block back and goes on, and the old line is not said again.
            until("the line to go") { c.note.value == null && c.live.value }
            c.noBlocks(); until("the match to go on") { now().inputType != "InputBlock" }
            repeat(50) { step(); assertTrue("an old refusal was said again: ${c.note.value}", c.note.value != why) }
        } finally { c.close(); scope.cancel() }
    }
}
