package dev.cardstashy.nativeplay.engine

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.match.LocalSession
import dev.cardstashy.nativeplay.match.failureText
import dev.cardstashy.nativeplay.match.forgeInput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import java.nio.file.Files

/**
 * 26 Dec: the free deck Sultai Arisen could not start a match, for the player or the CPU. Its lands named printings of a set due on
 * 9 April 2027, and Forge refuses a deck with a printing that is not out. The exact rows that were on the site since 10 November are here.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ReleasedPrintsTest {
    private fun row(name: String, qty: Int, set: String? = null, number: String? = null, id: String? = null) = JsonObject().apply { addProperty("name", name); addProperty("qty", qty)
        set?.let { addProperty("set", it) }; number?.let { addProperty("collectorNumber", it) }; id?.let { addProperty("printingId", it) } }
    private fun deck(vararg rows: JsonObject) = JsonObject().apply { add("cards", JsonArray().apply { rows.forEach { add(it) } }) }
    private val sultai get() = deck(row("Island", 4, "mdd", "294", "1335d293-3dd2-4f13-bd2c-22181f4528ee"), row("Swamp", 5, "mdd", "296", "b233b117-9369-45c1-80c5-cc857386b6be"),
        row("Forest", 47, "mdd", "301", "2e781bfd-f8cb-4d20-b977-4359f3a21311"), row("Rampant Growth", 4))
    private val refused = """{"schema":"cardstashy.forge-proof.v1","status":"failed","failure":"exact_deck_initialization_not_admitted","initialization":{"errors":["human:rules_data_print_unreleased_as_of:Swamp"]}}"""

    @Test fun `the whole unreleased set is left out, and nothing else`() {
        val out = JsonParser.parseString(ReleasedPrints.without(forgeInput("Modern", sultai, deck(row("Mountain", 60, "fin", "303")), quick = false), refused)).asJsonObject.getAsJsonObject("input")
        val you = out.getAsJsonObject("humanDeck").getAsJsonArray("cards").map { it.asJsonObject }
        assertEquals(listOf("Island", "Swamp", "Forest", "Rampant Growth"), you.map { it["name"].asString }); assertEquals(listOf(4, 5, 47, 4), you.map { it["qty"].asInt })
        assertTrue(you.none { it.has("set") || it.has("collectorNumber") || it.has("printingId") })
        assertEquals("fin", out.getAsJsonObject("opponentDeck").getAsJsonArray("cards")[0].asJsonObject["set"].asString)
    }

    @Test fun `any other refusal is left as it is`() {
        val input = forgeInput("Modern", sultai, sultai, quick = false)
        assertNull(ReleasedPrints.without(input, refused.replace("print_unreleased_as_of:Swamp", "card_not_legal:Swamp")))
        assertNull(ReleasedPrints.without(input, """{"status":"running"}"""))
        // Nothing left to take out: the refusal stands, never a loop.
        assertNull(ReleasedPrints.without(ReleasedPrints.without(input, refused)!!, refused))
    }

    @Test fun `a card that stops a match is named in plain words`() {
        assertEquals("Your deck has a card that isn’t out yet: Swamp.", failureText("exact_deck_initialization_not_admitted", listOf("human:rules_data_print_unreleased_as_of:Swamp")))
        assertEquals("The CPU’s deck can’t play this format: Black Lotus isn’t legal in it.", failureText("exact_deck_initialization_not_admitted", listOf("opponent:rules_data_card_not_legal:Black Lotus")))
    }

    /** On the real engine (ENGINE_ROOT): refused before, dealt now, for either seat. */
    @Test fun `a deck with those lands starts a real match`() {
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        val plain = deck(row("Mountain", 56), row("Lightning Bolt", 4))
        for ((you, cpu) in listOf(sultai to plain, plain to sultai)) {
            val input = forgeInput("Modern", you, cpu, quick = false)
            val old = LocalSession(LocalEngine.start(input, 5L)).let { s -> s.call("GET", "/state", null).body().also { runCatching { s.close() } } }
            assertTrue("the old start is refused: ${old.take(300)}", "rules_data_print_unreleased_as_of" in old)
            val s = LocalSession(ForgeService.open(input, 5L))
            try {
                var hand = 0; var said = ""; val end = System.currentTimeMillis() + 30_000
                while (hand < 7 && System.currentTimeMillis() < end) { Thread.sleep(30); said = s.call("GET", "/state", null).body(); hand = runCatching { MatchState.parse(said)!!.me.hand.size }.getOrDefault(0) }
                assertEquals("cards in hand (${said.take(300)})", 7, hand)
            } finally { runCatching { s.close() } }
        }
    }
}
