package dev.cardstashy.nativeplay.match

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.engine.ForgeService
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.ui.QuickAhead
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File
import java.nio.file.Files

/**
 * 26 Dec: every tournament list the CPU could bring that night was shown to the real engine. 14 of the 32 Commander lists were refused because only
 * the first of their two commanders was handed over, and a Pioneer list because a card in it had left the format; each ended in "The match stopped".
 * The lists here are two of those, as the site sent them.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CpuDecksTest {
    private fun rows(list: String) = JsonArray().apply { list.split("|").forEach { r -> add(JsonObject().apply { addProperty("qty", r.substringBefore(" ").toInt()); addProperty("name", r.substringAfter(" ")) }) } }
    private fun site(key: String, name: String, main: String, side: String = "", vararg commanders: String) = JsonObject().apply {
        add("decks", JsonArray().apply { add(JsonObject().apply { addProperty("key", key); addProperty("name", name); add("main", rows(main)); add("side", if (side.isEmpty()) JsonArray() else rows(side))
            add("commanders", if (commanders.isEmpty()) JsonArray() else rows(commanders.joinToString("|") { "1 $it" })) }) }) }
    private val partners get() = MetaDecks.parse(site("tge", "Rograkh, Son of Rohgahh + Thrasios, Triton Hero",
        "1 Badgermole Cub|1 Biomancer's Familiar|1 Birds of Paradise|1 Cloud of Faeries|1 Delighted Halfling|1 Elvish Reclaimer|1 Elvish Spirit Guide|1 Endurance|1 Enduring Vitality|1 Eternal Witness|1 Flesh Duplicate|" +
        "1 Formidable Speaker|1 Gene Pollinator|1 Kinnan, Bonder Prodigy|1 Magus of the Candelabra|1 Marwyn, the Preserver|1 Mockingbird|1 Oboro Breezecaller|1 Phantasmal Image|1 Pia, Aether Ascetic|1 Ragavan, Nimble Pilferer|" +
        "1 Samut, Tyrant of Naktamun|1 Shang-Chi, Master of Kung Fu|1 Sowing Mycospawn|1 Spellseeker|1 Springheart Nantuko|1 The Unbeatable Squirrel Girl|1 Valley Floodcaller|1 Vibrance|1 Candelabra of Tawnos|1 Chrome Mox|" +
        "1 Expedition Map|1 Lotus Petal|1 Mana Vault|1 Mox Amber|1 Mox Diamond|1 Sol Ring|1 Springleaf Drum|1 Borne Upon a Wind|1 Chord of Calling|1 Commandeer|1 Crop Rotation|1 Cyclonic Rift|1 Deflecting Swat|1 Fierce Guardianship|" +
        "1 Flare of Duplication|1 Flusterstorm|1 Force of Negation|1 Force of Will|1 Mental Misstep|1 Mindbreak Trap|1 Noxious Revival|1 Pact of Negation|1 Snap|1 Summoner's Pact|1 Swan Song|1 This Town Ain't Big Enough|" +
        "1 Veil of Summer|1 Chatterstorm|1 Eldritch Evolution|1 Finale of Devastation|1 Green Sun's Zenith|1 Nature's Rhythm|1 Sylvan Scrying|1 Cryptolith Rite|1 Earthcraft|1 Mystic Remora|1 Rhystic Study|1 Training Grounds|" +
        "1 Wild Growth|1 Invasion of Ikoria|1 Ancient Tomb|1 Boseiju, Who Endures|1 Breeding Pool|1 Command Tower|1 Deserted Temple|1 Dryad Arbor|1 Emergence Zone|1 Flooded Strand|1 Forest|1 Gaea's Cradle|1 Gemstone Caverns|" +
        "1 Island|1 Minamo, School at Water's Edge|1 Misty Rainforest|1 Otawara, Soaring City|1 Polluted Delta|1 Scalding Tarn|1 Shifting Woodland|1 Snow-Covered Forest|1 Sokenzan, Crucible of Defiance|1 Taiga|" +
        "1 Talon Gates of Madara|1 Tropical Island|1 Verdant Catacombs|1 Volcanic Island|1 Windswept Heath|1 Wooded Foothills", "", "Rograkh, Son of Rohgahh", "Thrasios, Triton Hero"), "Commander").single()
    private val amalia get() = MetaDecks.parse(site("amalia", "Case of the Uneaten Feast · Enlightened Confidant",
        "3 Thoughtseize|4 Brightclimb Pathway|4 Case of the Uneaten Feast|1 Swamp|1 Plains|1 Eiganjo, Seat of the Empire|4 Enlightened Confidant|3 Moseo, Vein's New Dean|3 Federation Outpost|4 Haliya, Guided by Light|" +
        "4 Godless Shrine|2 Liliana the Faultless|4 Lunarch Veteran|3 Fatal Push|4 Concealed Courtyard|4 Salt Vampire|2 Starscape Cleric|4 Caves of Koilos|1 Takenuma, Abandoned Mire|4 Amalia Benavides Aguirre",
        "2 Ashiok, Dream Render|2 Clarion Conqueror|2 Deafening Silence|1 Thoughtseize|2 Pyrrhic Strike|2 Seam Rip|2 Duress|2 Unlicensed Hearse"), "Pioneer").single()
    private fun mono(format: String, main: String, commander: String? = null, id: String = "m") = JsonObject().apply { addProperty("id", id); addProperty("format", format); commander?.let { addProperty("commander", it) }; add("cards", rows(main)); add("side", JsonArray()) }
    private fun engine(): Boolean {
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty(); assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root); return true
    }

    @Test fun `a deck with two commanders is handed over with both, and starts a real match`() {
        assertEquals(listOf("Rograkh, Son of Rohgahh", "Thrasios, Triton Hero"), partners.getAsJsonArray("commanders").map { it.asJsonObject["name"].asString })
        assertEquals("Rograkh, Son of Rohgahh", partners["commander"].asString); assertFalse("one commander needs no list", amalia.has("commanders"))
        engine()
        val you = mono("Commander", "1 Krenko, Mob Boss|99 Mountain", "Krenko, Mob Boss")
        val old = ForgeService.said(quickInput("Commander", you, partners.apply { remove("commanders") }))
        assertTrue("with only the first it was refused: $old", old.single().startsWith("opponent:contains one or more cards that do not match the commanders color identity"))
        assertEquals("Forge has nothing against it now", emptyList<String>(), ForgeService.said(quickInput("Commander", you, partners)))
        val s = LocalSession(ForgeService.open(quickInput("Commander", you, partners), 5L))
        try {
            var st: MatchState? = null; val end = System.currentTimeMillis() + 30_000
            while ((st?.me?.hand?.size ?: 0) < 7 && System.currentTimeMillis() < end) { Thread.sleep(30); st = runCatching { MatchState.parse(s.call("GET", "/state", null).body()) }.getOrNull() ?: st }
            assertEquals(7, st!!.me.hand.size); assertEquals("both stand in the CPU's command zone", setOf("Rograkh, Son of Rohgahh", "Thrasios, Triton Hero"), st.cpu.command.map { it.name }.toSet())
        } finally { runCatching { s.close() } }
    }

    @Test fun `a CPU deck Forge refuses is never the one you meet`() = runBlocking {
        engine()
        val you = mono("Pioneer", "56 Mountain|4 Lightning Strike", id = "you"); val fine = mono("Pioneer", "56 Forest|4 Llanowar Elves", id = "fine")
        assertEquals(listOf("opponent:Cards not admitted by pinned native Pioneer card pool: Amalia Benavides Aguirre"), ForgeService.said(quickInput("Pioneer", you, amalia)))
        // The first list is the one that comes up; the next is only asked for when it is turned down.
        var asked = 0
        val met = QuickAhead.accepted(you, "Pioneer", listOf(amalia, fine), ForgeService::said) { from -> asked++; QuickOpponent.choose(you, from, { true }, random = { 0.0 }) }
        assertEquals("fine", met.deck["id"].asString); assertEquals(2, asked)
    }

    @Test fun `your own deck's fault and a lone CPU deck are left for the table to explain`() = runBlocking {
        val you = mono("Pioneer", "60 Mountain", id = "you"); val a = mono("Pioneer", "60 Forest", id = "a"); val b = mono("Pioneer", "60 Swamp", id = "b")
        suspend fun meet(refused: (String) -> List<String>, vararg from: JsonObject): Pair<String, Int> { var asked = 0
            val r = QuickAhead.accepted(you, "Pioneer", from.toList(), { asked++; refused(it) }) { l -> QuickOpponent.choose(you, l, { true }, random = { 0.0 }) }; return r.deck["id"].asString to asked }
        assertEquals("a" to 1, meet({ listOf("human:has an illegal commander") }, a, b))
        assertEquals("nobody else to play: it stays", "a" to 1, meet({ listOf("opponent:no") }, a))
        assertEquals("every deck refused: it ends", "b", meet({ listOf("opponent:no") }, a, b).first)
        val same = QuickOpponent.choose(you, listOf(a), { true }, random = { 0.0 }); assertSame(same, QuickAhead.accepted(you, "Pioneer", listOf(a), { emptyList() }) { same })
    }

    @Test fun `what Forge has against a deck is said in plain words`() {
        fun said(e: String) = failureText("exact_deck_initialization_not_admitted", listOf(e))
        assertEquals("The CPU’s deck can’t play Pioneer. Not legal in it: Amalia Benavides Aguirre.", said("opponent:Cards not admitted by pinned native Pioneer card pool: Amalia Benavides Aguirre"))
        assertEquals("Your deck has cards outside its commander’s colors: Deadpool, Trading Card; Sacrifice; Crop Rotation; Diabolic Intent and 1 more.",
            said("human:contains one or more cards that do not match the commanders color identity:\nDeadpool, Trading Card\nSacrifice\nCrop Rotation\nDiabolic Intent\nBlood Crypt"))
        assertEquals("Your deck should have at least 60 cards.", said("human:should have at least 60 cards"))
        assertEquals("anything else stays as Forge said it", "exact_deck_initialization_not_admitted\nhuman:format_mismatch", said("human:format_mismatch"))
    }
}
