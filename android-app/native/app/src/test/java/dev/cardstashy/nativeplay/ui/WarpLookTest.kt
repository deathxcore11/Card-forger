package dev.cardstashy.nativeplay.ui

import dev.cardstashy.nativeplay.engine.EngineText
import dev.cardstashy.nativeplay.engine.MatchState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Randall's 28 Nov screenshots, on Forge's own snapshots of the same two moments (WarpLookProbe played them on the real engine:
 * Eclipsed Kithkin's look at four cards with nothing to take, and a warped Quantum Riddler's effect left in the command zone).
 */
class WarpLookTest {
    private fun snap(s: String) = MatchState.parse(javaClass.classLoader!!.getResource("table/snap-$s.json")!!.readText())!!

    @Test fun aWarpEffectReadsAsTheCardItCameFrom() {
        val st = snap("warp-effect")
        val e = st.me.command.single()
        // Forge sent: name "Warped Quantum Riddler (57)", type "", text "You may cast the card.\r\nRemembered: \r\nQuantum Riddler (57)".
        assertTrue(e.effect)
        assertEquals("Quantum Riddler", e.name)
        assertEquals("Warp effect", e.type)
        assertEquals("You may cast Quantum Riddler.", e.text)
        assertFalse(e.text.contains("Remembered") || e.text.contains("(57)"))
    }

    @Test fun aWarpEffectIsNeverTheCommander() {
        val st = snap("warp-effect")
        val sh = CommanderMarks.shield(st.me, st.players)
        assertNotNull(sh)
        assertTrue("an effect, drawn as a chip, not a shield", sh!!.effect)
        assertNull(sh.tax)
        assertNull("the seat's portrait does not open it as a commander", commanderOf(st.me))
        assertEquals("WARP", CommanderMarks.effectLabel(sh.card))
        // A real commander still wins the shield (Commander snapshot).
        val cmd = snap("commander")
        cmd.players.forEach { p -> CommanderMarks.shield(p, cmd.players)?.let { assertFalse(it.effect) } }
    }

    @Test fun theLookIsAPanelOfWholeNamedCards() {
        val st = snap("warp-look")
        val p = st.prompt!!
        assertTrue(p.acknowledgeOnly && p.method == "getChoices")
        val w = lookWords(p, st)
        assertEquals("Eclipsed Kithkin", w.title)
        assertEquals("Looking at cards in your library", w.line)
        assertEquals(listOf("Island", "Quantum Riddler", "Island", "Island"), p.options.map(::lookName))
        assertTrue("time to read four cards", lookMs(4) >= 6000)
    }

    @Test fun aLongAbilityGetsTheStackCardsRoom() {
        val st = snap("warp-look")
        val words = st.stack.first().text
        assertTrue(words.startsWith("When Eclipsed Kithkin enters"))
        assertEquals(0f, stackArtHeight(words.length))
        assertEquals(52f, stackArtHeight("When this creature enters, draw a card.".length))
    }

    @Test fun forgesBookkeepingNeverReachesTheWords() {
        assertEquals("Linked: Quantum Riddler", EngineText.rules("Remembered: \nQuantum Riddler (57)"))
        assertEquals("Flying\n\nPaired with Llanowar Elves", EngineText.rules("Flying\r\n\r\nPaired With: Llanowar Elves (12)"))
        assertEquals("Chosen: 3", EngineText.rules("[Chosen value: 3]"))
        assertEquals("Warped Quantum Riddler", MatchState.plainName("Warped Quantum Riddler (57)"))
        assertEquals("The Naked Time", MatchState.plainName("The Naked Time (116)'s Effect"))
        // Rules text in brackets stays.
        assertEquals("Hexproof (This creature can't be the target of spells.)", EngineText.rules("Hexproof (This creature can't be the target of spells.)"))
        assertEquals("Keeper of the Quiet Hour", plainText("Keeper of the Quiet Hour (231)"))
    }
}
