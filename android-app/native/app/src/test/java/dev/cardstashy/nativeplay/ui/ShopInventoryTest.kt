package dev.cardstashy.nativeplay.ui

import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.play.CardFacts
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ShopInventoryTest {
    private fun obj(json: String) = JsonParser.parseString(json).asJsonObject
    private val state = obj("""{"packs":[
        {"id":"", "set":"abc"},
        {"id":"first","set":"xyz"},
        {"id":"plain","set":"abc","source":"quest"},
        {"id":"shiny","set":"abc","source":"quest:collector"}
    ]}""")

    @Test fun nextPackPrefersTheCurrentSetAndDisappearsAtTheEnd() {
        assertEquals("plain", nextWaitingPack(state, "abc"))
        assertEquals("first", nextWaitingPack(state, "none"))
        assertNull(nextWaitingPack(obj("""{"packs":[null,{},{"id":" "}]}"""), "abc"))
        assertNull(nextWaitingPack(null, "abc"))
    }

    @Test fun collectorAndOrdinaryCasesOpenOnlyTheirOwnPacks() {
        fun waiting(collector: Boolean?) = waitingForPack(state, "abc", collector).map { it["id"].asString }
        assertEquals(listOf("shiny"), waiting(true))
        assertEquals(listOf("plain"), waiting(false))
        assertEquals(listOf("plain", "shiny"), waiting(null))
    }

    @Test fun openedPackWithNoContentsCannotEnterTheDealAnimation() {
        val invalid = obj("""{"pack":{"set":"abc","contents":[]}}""")
        val problem = runCatching { openedPlayPack(invalid) { it } }.exceptionOrNull()
        assertEquals("Your pack opened. Find the cards in Trunk.", problem?.message)
        val good = obj("""{"pack":{"set":"abc","contents":[{"id":"card","name":"Mist","rarity":"rare"}]}}""")
        val result = openedPlayPack(good) { it.uppercase() }
        assertEquals("ABC", result.name)
        assertEquals("Mist", result.pulls.single().name)
    }

    @Test fun zeroOrInvalidForgeRatesCannotBreakTheShop() {
        val config = obj("""{"forge":{"u":0,"r":-1,"m":0},"meltRareToMythic":5}""")
        assertEquals(3, forgeRatio(config, "u"))
        assertEquals(2, forgeRatio(config, "r"))
        assertEquals(5, forgeRatio(config, "m"))
        assertEquals(3, forgeRatio(obj("""{"forge":{"u":"invalid"}}"""), "u"))
        assertEquals(4, forgeRatio(obj("""{"forge":{"m":"4"},"meltRareToMythic":7}"""), "m"))
        assertEquals(3, forgeRatio(null, "u"))
    }

    @Test fun nameOnlyRowsResolveFrontFacesAndDoNotOverridePrintingSelections() {
        val before = CardFacts.cards.value
        val prints = CardFacts.prints.value
        try {
            CardFacts.seed(listOf(obj("""{"id":"front","oracle_id":"oracle","name":"Mist // Smoke"}""")))
            val name = CardPick("Mist", "", null, "nonfoil")
            assertEquals("front", cachedSheetCard(name)?.get("id")?.asString)
            val exact = name.copy(oracle = "oracle", printId = "other")
            assertNull(cachedSheetCard(exact))
            CardFacts.seed(listOf(obj("""{"id":"other","oracle_id":"oracle","name":"Mist // Smoke"}""")))
            assertEquals("other", cachedSheetCard(exact)?.get("id")?.asString)
        } finally {
            CardFacts.cards.value = before
            CardFacts.prints.value = prints
        }
    }
}
