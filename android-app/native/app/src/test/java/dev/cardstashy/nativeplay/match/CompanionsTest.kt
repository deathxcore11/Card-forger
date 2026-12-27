package dev.cardstashy.nativeplay.match

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.engine.ForgeService
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.play.FriendRooms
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
 * 26 Dec, the walk through the whole app: Quick Play picked a tournament list with a companion in its sideboard for the CPU, and "The match stopped".
 * The lists here are the ones on the site that night: the Vintage Challenge winner with Lurrus and a Pioneer list with Kaheera.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CompanionsTest {
    private fun rows(list: String) = JsonArray().apply { list.split("|").forEach { r -> add(JsonObject().apply { addProperty("qty", r.substringBefore(" ").toInt()); addProperty("name", r.substringAfter(" ")) }) } }
    private fun deck(main: String, side: String = "") = JsonObject().apply { add("cards", rows(main)); add("side", if (side.isEmpty()) JsonArray() else rows(side)) }
    private val frog get() = deck("4 Psychic Frog|3 Bilbo, Thief in the Night|3 Orcish Bowmasters|1 Black Lotus|1 Mox Jet|1 Mox Pearl|1 Mox Sapphire|1 Polluted Delta|1 Null Rod|1 Vexing Bauble|1 Misty Rainforest|2 Force of Negation|1 Karakas|" +
        "1 Spell Pierce|1 Ancestral Recall|1 Flooded Strand|4 Wasteland|2 Flow State|1 Gitaxian Probe|1 Demonic Tutor|1 Prismatic Ending|1 Time Walk|1 Treasure Cruise|1 Urza's Saga|3 Lórien Revealed|3 Tundra|3 Underground Sea|" +
        "1 Mental Misstep|1 Brainstorm|3 Swords to Plowshares|4 Force of Will|1 Nihil Spellbomb|1 Strip Mine|1 Undercity Sewers|1 Scalding Tarn|1 Island|1 Thoughtseize",
        "1 Null Rod|1 Stony Silence|1 Lurrus of the Dream-Den|1 Surgical Extraction|2 Consign to Memory|2 Fatal Push|2 Mystical Dispute|2 Containment Priest|1 Swords to Plowshares|1 The Tabernacle at Pendrell Vale|1 Flusterstorm")
    private val control get() = deck("4 No More Lies|1 Eiganjo, Seat of the Empire|3 The Wandering Emperor|1 Hall of Storm Giants|3 Supreme Verdict|4 March of Otherworldly Light|1 Fountainport|1 Otawara, Soaring City|2 Petrified Hamlet|" +
        "2 Restless Anchorage|2 Teferi, Hero of Dominaria|1 Three Steps Ahead|4 Floodfarm Verge|4 Deserted Beach|4 Hallowed Fountain|3 Plains|2 Kutzil's Flanker|4 Get Lost|4 Consult the Star Charts|2 Dovin's Veto|2 Temporary Lockdown|" +
        "3 Island|1 The Theorist, Jace Beleren|2 Narset, Parter of Veils",
        "1 Kaheera, the Orphanguard|2 Rest in Peace|1 Test of Talents|1 Farewell|2 High Noon|2 Mystical Dispute|1 Kutzil's Flanker|1 Dovin's Veto|2 Change the Equation|2 Beza, the Bounding Spring")
    private fun side(d: JsonObject) = d.getAsJsonArray("side").map { it.asJsonObject["name"].asString }

    @Test fun `the companion stays out of what Forge is handed, on every seat, and the deck keeps it`() {
        val you = frog; val cpu = control
        val input = JsonParser.parseString(forgeInput("Vintage", you, cpu, quick = false)).asJsonObject.getAsJsonObject("input")
        assertEquals(side(frog) - "Lurrus of the Dream-Den", side(input.getAsJsonObject("humanDeck"))); assertEquals(side(control) - "Kaheera, the Orphanguard", side(input.getAsJsonObject("opponentDeck")))
        assertEquals("your own list is not changed", frog, you); assertEquals(control, cpu)
        assertEquals("the main deck goes as it is", 37, input.getAsJsonObject("humanDeck").getAsJsonArray("cards").size())
        assertEquals(side(frog) - "Lurrus of the Dream-Den", side(FriendRooms.roomDeck("Vintage", you)))
        // Saved as the deck's companion, or typed another way.
        val named = deck("60 Plains", "1 yorion,  sky nomad").apply { addProperty("companion", "Yorion, Sky Nomad") }
        val sent = JsonParser.parseString(forgeInput("Vintage", named, deck("60 Plains"), quick = false)).asJsonObject.getAsJsonObject("input").getAsJsonObject("humanDeck")
        assertTrue(!sent.has("companion")); assertEquals(0, sent.getAsJsonArray("side").size())
    }

    @Test fun `the table says why your companion is not there, and only yours`() {
        assertEquals("Lurrus of the Dream-Den stays in your sideboard. Companions can’t be used yet.", Companions.line(frog))
        assertNull(Companions.line(deck("60 Plains", "1 Rest in Peace")))
        // In the main deck it is a card like any other.
        assertNull(Companions.line(deck("59 Plains|1 Lurrus of the Dream-Den")))
        assertEquals("The CPU’s deck has a companion, and companions can’t be used yet.", failureText("exact_deck_initialization_not_admitted", listOf("opponent:companion_sideboard_setup_not_supported")))
    }

    private fun engine(): File {
        val root = System.getProperty("engineRoot").orEmpty(); assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory); return File(root)
    }

    @Test fun `every companion the engine knows is on the list`() {
        val zip = java.util.zip.ZipFile(File(engine(), "forge/forge-gui/res/cardsfolder/cardsfolder.zip"))
        val found = zip.use { z -> z.entries().asSequence().filter { it.name.endsWith(".txt") }.map { z.getInputStream(it).bufferedReader().readText() }.filter { "\nK:Companion:" in it }
            .map { it.substringAfter("Name:").substringBefore("\n").trim() }.toSet() }
        assertEquals(Companions.NAMES, found)
    }

    /** On the real engine (ENGINE_ROOT): refused before, dealt now, for either seat. */
    @Test fun `a deck with a companion starts a real match`() {
        val repo = File(System.getProperty("repoRoot")); val root = engine()
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root.path)
        val plain = deck("56 Mountain|4 Lightning Bolt")
        for ((format, you, cpu) in listOf(Triple("Vintage", frog, plain), Triple("Vintage", plain, frog), Triple("Pioneer", deck("56 Mountain|4 Lightning Strike"), control))) {
            val input = forgeInput(format, you, cpu, quick = false)
            // The same match as the app handed it over before.
            val whole = JsonParser.parseString(input).asJsonObject.apply { getAsJsonObject("input").let { i -> i.getAsJsonObject("humanDeck").add("side", you.get("side")); i.getAsJsonObject("opponentDeck").add("side", cpu.get("side")) } }.toString()
            val old = LocalSession(LocalEngine.start(whole, 5L)).let { s -> s.call("GET", "/state", null).body().also { runCatching { s.close() } } }
            assertTrue("the old start is refused: ${old.take(300)}", "companion_sideboard_setup_not_supported" in old)
            val s = LocalSession(ForgeService.open(input, 5L))
            try {
                var hand = 0; var said = ""; val end = System.currentTimeMillis() + 30_000
                while (hand < 7 && System.currentTimeMillis() < end) { Thread.sleep(30); said = s.call("GET", "/state", null).body(); hand = runCatching { MatchState.parse(said)!!.me.hand.size }.getOrDefault(0) }
                assertEquals("cards in hand (${said.take(300)})", 7, hand)
            } finally { runCatching { s.close() } }
        }
    }
}
