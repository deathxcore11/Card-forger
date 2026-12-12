package dev.cardstashy.nativeplay.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Randall's phone, 12 Dec (0.4.122): "War Chest" cut to "War Ches", "$59+ TO FINISH · SOME UNPRICED" on three lines, "No deck yet" with decks saved. */
class HeroRowTest {
    /** DM Sans bold 15 is about 8.4 dp a letter; a button pads 12 each side; the row is 411 - 2*12 (page) - 2*12 (hero) wide with 8 between. */
    private fun fits(label: String, labels: List<Pair<String, Boolean>>): Boolean {
        val row = 411f - 48f - 8f * (labels.size - 1)
        val total = labels.sumOf { heroShare(it.first, it.second).toDouble() }.toFloat()
        return row * heroShare(label, labels.first { it.first == label }.second) / total - 24f >= label.length * 8.4f
    }

    @Test fun `War Chest keeps its last letter beside Practice and Share`() {
        val row = listOf("Practice" to true, "War Chest" to false, "Share" to false)
        row.forEach { assertTrue(it.first, fits(it.first, row)) }
        // The old shares (1.25, 1, 1) left War Chest 81 dp for a 76 dp word at normal text and cut it just above.
        assertTrue(heroShare("Practice", true) > heroShare("War Chest"))
    }

    @Test fun `a stat label breaks only between its parts`() {
        assertEquals(listOf("TO FINISH", "SOME UNPRICED"), statLabelLines("to finish · some unpriced"))
        assertEquals(listOf("POWER", "BRACKET 2"), statLabelLines("Power · Bracket 2"))
        assertEquals(listOf("CARDS"), statLabelLines("cards"))
        assertTrue(statShare("to finish · some unpriced") > statShare("owned"))
    }

    @Test fun `the header never says no deck yet when decks are saved`() {
        assertEquals("No deck ready", StageModes.noDeckTitle(true))
        assertEquals("No deck yet", StageModes.noDeckTitle(false))
    }
}
