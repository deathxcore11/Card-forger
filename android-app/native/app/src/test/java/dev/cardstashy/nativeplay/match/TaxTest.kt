package dev.cardstashy.nativeplay.match

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.ui.askLine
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
 * The CPU's Ghostly Prison in a real match (the real rules engine, a set deal). Found 26 Dec: every attacker you could not pay for asked "Not enough mana
 * for Grizzly Bears" with only Cancel, one after another. Now the one you can pay for asks "pay 2 to attack", and one you can't stays back by
 * itself. Run with ENGINE_ROOT = the unpacked engine.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class TaxTest {
    private fun deck(vararg rows: Pair<String, Int>) = JsonObject().apply { add("cards", JsonArray().apply { rows.forEach { (n, q) -> add(JsonObject().apply { addProperty("name", n); addProperty("qty", q) }) } }) }
    private fun names(vararg n: String) = JsonArray().apply { n.forEach { add(it) } }

    @Test fun `an attack you can pay for asks, one you can not stays back by itself`() {
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        val setup = JsonObject().apply { add("stack", JsonObject().apply { add("hero", names("Forest", "Forest", "Grizzly Bears", "Forest", "Grizzly Bears", "Forest", "Forest", "Forest", "Forest", "Forest"))
            add("villain", names("Plains", "Plains", "Plains", "Ghostly Prison", "Plains", "Plains", "Plains", "Plains", "Plains", "Plains")) }); addProperty("noMulligan", true) }
        val input = forgeInput("Vintage", deck("Forest" to 56, "Grizzly Bears" to 4), deck("Plains" to 56, "Ghostly Prison" to 4), "Easy", startingPlayer = "second", quick = false, setup = setup)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val c = MatchController(scope, input) { LocalSession(LocalEngine.start(input, 5L)) }
        fun now(): MatchState = c.shown.value!!
        fun step(ms: Long = 20) { shadowOf(android.os.Looper.getMainLooper()).idleFor(ms, TimeUnit.MILLISECONDS); Thread.sleep(3) }
        val notes = LinkedHashSet<String>()
        fun until(what: String, seconds: Int = 60, ok: () -> Boolean) { val end = System.currentTimeMillis() + seconds * 1000L
            while (!ok()) { check(System.currentTimeMillis() < end) { "no $what: ${c.shown.value?.let { "turn ${it.turn} ${it.phase} input=${it.inputType} msg=${it.message} buttons=${it.buttons} notes=$notes" }}" }; step(); c.note.value?.let { notes += it } } }
        fun free() = c.live.value && !c.sending.value
        fun lands() = now().me.battlefield.count { it.isLand && !it.tapped }
        try {
            c.start()
            // Three lands and every bear, no attack, until Ghostly Prison is out: two bears can then attack, and three lands pay for one of them.
            var last = -1L
            fun ready(st: MatchState) = (st.selection.cards + st.selection.actionable).filter { st.card(it)?.isCreature == true }
            until("a Ghostly Prison and two bears that can attack", 100) { val st = c.shown.value ?: return@until false
                if (c.stage.value == Stage.TOSS) c.tossFinished()
                if (st.cpu.battlefield.any { it.name == "Ghostly Prison" } && st.inputType == "InputAttack" && st.activePlayer == st.viewer && ready(st).size >= 2 && lands() in 2..3 && free()) return@until true
                if (free() && st.revision != last) { last = st.revision
                    val can = st.selection.actionable; val mine = st.me.battlefield
                    val main = st.inputType == "InputPassPriority" && st.activePlayer == st.viewer && st.phase == "MAIN1" && st.stack.isEmpty()
                    val play = if (!main) null else st.me.hand.firstOrNull { it.isLand && it.id in can && mine.count { b -> b.isLand } < 3 }
                        ?: st.me.hand.firstOrNull { it.name == "Grizzly Bears" && it.id in can && mine.count { b -> b.name == "Grizzly Bears" } < 2 && lands() >= 2 }
                    val over = TurnClock.discardCount(st)?.let { st.me.hand.firstOrNull { h -> h.isLand } }
                    if (st.prompt != null) c.reply(st.prompt!!.id, value = true) else if (play != null) c.card(play.id) else if (over != null && !st.buttons.okEnabled) c.card(over.id) else c.ok() }
                false }
            val life = now().cpu.life; val bears = ready(now()).take(2)
            for (b in bears) { c.card(b); until("the bear declared") { now().card(b)?.attacking == true && free() } }
            notes.clear()
            c.ok(); until("the price") { now().inputType?.startsWith("InputPayMana") == true && free() }
            assertEquals("Grizzly Bears: pay 2 to attack", askLine(now()))
            // Paid for the first. The second can't be: nothing is asked, the table says so and goes on to the damage.
            c.ok(); until("two damage, with no press for the second bear", 30) { now().cpu.life == life - 2 }
            assertTrue("said: $notes", "Grizzly Bears stays back, not enough mana to attack" in notes)
            until("the table yours again") { free() && now().inputType == "InputPassPriority" }
            assertEquals("only the paid one is tapped", 1, bears.count { now().card(it)?.tapped == true })
        } finally { c.close(); scope.cancel() }
    }
}
