package dev.cardstashy.nativeplay.match

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.ui.Affordability
import dev.cardstashy.nativeplay.ui.TableActions
import dev.cardstashy.nativeplay.ui.askLine
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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
 * Phyrexian mana in real matches (the real rules engine, a set deal). Found 26 Dec: with one Swamp open Gitaxian Probe glowed, then the
 * table said "Not enough mana for Gitaxian Probe" and offered only Cancel, though Forge takes 2 life from a tap on your own life total; and
 * with an Island open the land was tapped for it without a word. Run with ENGINE_ROOT = the unpacked engine.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class LifePayTest {
    private fun deck(vararg rows: Pair<String, Int>) = JsonObject().apply { add("cards", JsonArray().apply { rows.forEach { (n, q) -> add(JsonObject().apply { addProperty("name", n); addProperty("qty", q) }) } }) }
    private fun names(n: List<String>) = JsonArray().apply { n.forEach { add(it) } }

    /** A match from [hero]'s first cards against a deck of bears; [play] is on the table once you have priority in your first main phase with [lands] lands out. */
    private fun match(hero: List<String>, lands: Int, seed: Long = 5L, play: Table.() -> Unit) {
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        val setup = JsonObject().apply { add("stack", JsonObject().apply { add("hero", names(hero)); add("villain", names(listOf("Forest", "Grizzly Bears", "Forest", "Forest", "Grizzly Bears", "Forest", "Forest", "Forest", "Forest", "Forest"))) })
            addProperty("noMulligan", true) }
        val basic = hero.first { it in setOf("Swamp", "Island") }
        val input = forgeInput("Vintage", deck(*(hero.groupingBy { it }.eachCount().filterKeys { it != basic }.toList() + (basic to 60)).toTypedArray()), deck("Forest" to 56, "Grizzly Bears" to 4), "Easy", startingPlayer = "second", quick = false, setup = setup)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val c = MatchController(scope, input) { LocalSession(LocalEngine.start(input, seed)) }
        try { c.start(); Table(c).apply { reach(lands); play() } } finally { c.close(); scope.cancel() }
    }

    private class Table(val c: MatchController) {
        fun now(): MatchState = c.shown.value!!
        fun step(ms: Long = 20) { shadowOf(android.os.Looper.getMainLooper()).idleFor(ms, TimeUnit.MILLISECONDS); Thread.sleep(4) }
        fun until(what: String, seconds: Int = 60, ok: () -> Boolean) { val end = System.currentTimeMillis() + seconds * 1000L
            while (!ok()) { check(System.currentTimeMillis() < end) { "no $what: ${c.shown.value?.let { "turn ${it.turn} ${it.phase} input=${it.inputType} prompt=${it.prompt?.message} life=${it.me.life} msg=${it.message} buttons=${it.buttons}" }}" }; step() } }
        fun free() = c.live.value && !c.sending.value
        fun corner() = TableActions.of(now(), true, null, false, false)
        /** Plays a land a turn, passes everything else, until your main phase with [lands] of them out. */
        fun reach(lands: Int) { var last = -1L
            until("$lands lands", 150) { val st = c.shown.value ?: return@until false
                if (c.stage.value == Stage.TOSS) c.tossFinished()
                val out = st.me.battlefield.count { it.isLand }
                if (free() && st.prompt == null && st.inputType == "InputPassPriority" && st.activePlayer == st.viewer && st.phase == "MAIN1" && st.stack.isEmpty() && out >= lands) return@until true
                if (free() && st.revision != last) { last = st.revision
                    val land = st.me.hand.firstOrNull { it.isLand && it.id in st.selection.actionable }
                    if (st.prompt != null) c.reply(st.prompt!!.id, value = true) else if (st.inputType == "InputPassPriority" && st.activePlayer == st.viewer && st.stack.isEmpty() && land != null && out < lands) c.card(land.id) else c.ok() }
                false } }
        fun cast(name: String) { c.card(now().me.hand.first { it.name == name }.id) }
        fun aim() { until("the target question") { now().let { it.inputType == "InputSelectTargets" && (it.selection.targetCards + it.selection.cards + it.selection.targetPlayers).isNotEmpty() } && free() }
            val s = now().selection; (s.targetCards + s.cards).firstOrNull()?.let { c.card(it) } ?: c.player(s.targetPlayers.first { it != now().viewer }) }
        fun owed() = until("the payment") { now().inputType?.startsWith("InputPayMana") == true && free() }
    }

    @Test fun `a Swamp can not make blue, so 2 life does`() = match(listOf("Swamp", "Gitaxian Probe", "Swamp", "Swamp", "Swamp", "Swamp", "Swamp", "Swamp"), 1) {
        val life = now().me.life
        cast("Gitaxian Probe"); aim(); owed()
        assertEquals("Gitaxian Probe: pay 2 life in place of blue mana?", askLine(now()))
        assertEquals("Pay 2 life", corner().gold?.label); assertEquals("Cancel", corner().quiet?.label)
        c.payLife(); until("the spell paid for") { now().inputType?.startsWith("InputPayMana") != true && now().me.life == life - 2 }
        assertTrue("no land was tapped", now().me.battlefield.none { it.isLand && it.tapped })
        until("the card it draws") { now().me.graveyard.any { it.name == "Gitaxian Probe" } }
    }

    @Test fun `with an Island it is your land or your life, and auto-pay stays as you set it`() = match(listOf("Island", "Gitaxian Probe", "Island", "Island", "Island", "Island", "Island", "Island"), 1) {
        val life = now().me.life; assertEquals(true, now().autoPay)
        cast("Gitaxian Probe"); aim(); owed()
        assertEquals(listOf("Pay 1", "Pay 2 life", "Cancel"), corner().let { listOf(it.gold?.label, it.quiet?.label, it.undo?.label) })
        assertEquals("the switch on the table does not move", true, now().autoPay)
        c.payLife(); until("the spell paid for") { now().inputType?.startsWith("InputPayMana") != true && now().me.life == life - 2 }
        assertTrue("the Island is still open", now().me.battlefield.none { it.isLand && it.tapped })
        until("your move again") { now().inputType == "InputPassPriority" && now().stack.isEmpty() && free() && now().me.hand.none { it.name == "Gitaxian Probe" } || now().me.graveyard.any { it.name == "Gitaxian Probe" } && free() }
        // Auto-pay itself is back on in the engine: the next plain spell pays itself.
        until("auto-pay given back") { c.enginePays == true }
        assertEquals(true, now().autoPay)
    }

    @Test fun `one Swamp pays the plain part of a Dismember and one press the rest`() = match(listOf("Swamp", "Dismember", "Swamp", "Swamp", "Swamp", "Swamp", "Swamp", "Swamp"), 1) {
        // Wait for a bear to aim at.
        var last = -1L
        until("a Grizzly Bears", 120) { val st = now(); val bear = st.cpu.battlefield.any { it.name == "Grizzly Bears" }
            if (bear && st.activePlayer == st.viewer && st.phase == "MAIN1" && st.inputType == "InputPassPriority" && st.stack.isEmpty() && free()) return@until true
            if (free() && st.revision != last) { last = st.revision; if (st.prompt != null) c.reply(st.prompt!!.id, value = true) else c.ok() }; false }
        val life = now().me.life; assertEquals(1, now().me.battlefield.count { it.isLand })
        cast("Dismember"); aim(); owed()
        assertEquals("Pay 4 life", corner().gold?.label)
        c.payLife(); until("the whole cost paid") { now().inputType?.startsWith("InputPayMana") != true && now().me.life == life - 4 }
        assertEquals("the Swamp paid the rest", 1, now().me.battlefield.count { it.isLand && it.tapped })
        until("the bear gone") { now().cpu.battlefield.none { it.name == "Grizzly Bears" } }
    }

    @Test fun `Cancel takes nothing`() = match(listOf("Swamp", "Gitaxian Probe", "Swamp", "Swamp", "Swamp", "Swamp", "Swamp", "Swamp"), 1) {
        val life = now().me.life
        cast("Gitaxian Probe"); aim(); owed(); c.cancel()
        until("the card back in hand") { now().inputType == "InputPassPriority" && free() }
        assertEquals(life, now().me.life); assertTrue(now().me.hand.any { it.name == "Gitaxian Probe" })
        assertFalse(Affordability.lifePay(now()) != null)
        until("auto-pay given back") { c.enginePays == true }
    }
}
