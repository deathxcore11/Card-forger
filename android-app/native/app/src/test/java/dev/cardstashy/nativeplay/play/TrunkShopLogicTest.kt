package dev.cardstashy.nativeplay.play

import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Account
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test

class TrunkShopLogicTest {
    private fun obj(json: String) = JsonParser.parseString(json).asJsonObject

    @Test fun addToDeckIncrementsOnePrintingAndKeepsEveryRowsMetadata() {
        val deck = obj("""{"id":"d","name":"Blue","format":"Standard","cards":[
            {"name":"Mist","qty":1,"set":"a","number":"42","finish":"foil"},
            {"name":"Mist","qty":1,"set":"b","number":"19"},
            {"name":"Mist","qty":1,"board":"side","set":"c"}]}""")
        val next = Trunk.addOne(deck, "Mist")!!
        val expected = deck.deepCopy()
        expected.getAsJsonArray("cards")[0].asJsonObject.addProperty("qty", 2)
        assertEquals(expected, next)
        assertEquals(1, deck.getAsJsonArray("cards")[0].asJsonObject["qty"].asInt)
        assertNull(Trunk.addOne(Trunk.addOne(next, "Mist")!!, "Mist"))
    }

    @Test fun singletonRulesApplyToBrawlAndAllowBasicLands() {
        val deck = obj("""{"format":"Standard Brawl","cards":[{"name":"Mist","qty":1},{"name":"Island","qty":15}]}""")
        assertNull(Trunk.addOne(deck, "Mist"))
        assertEquals(16, Trunk.addOne(deck, "Island")!!.getAsJsonArray("cards")[1].asJsonObject["qty"].asInt)
    }

    @Test fun sealCostsAgreeAndSecretLairPrintingsCannotBeCrafted() {
        val state = obj("""{"wallet":{"seal_m":2,"seal_r":5}}""")
        val card = obj("""{"id":"p","oracle_id":"o","set":"abc","rarity":"bonus"}""")
        assertEquals("m", Trunk.craft(state, "Mist", card)?.seal)
        assertEquals(2, Trunk.stamp(state, card)?.seals)
        card.addProperty("rarity", "special")
        assertEquals("r", Trunk.stamp(state, card)?.key)
        card.addProperty("set", "sld")
        assertNull(Trunk.craft(state, "Mist", card))
        assertNull(Trunk.stamp(state, card))
    }

    @Test fun uncertainReplyEndsTheBatchAndCountsOnlyConfirmedCards() = runBlocking {
        val sent = mutableListOf<String>()
        val receipt = Trunk.craftBatch(listOf("a" to 1, "b" to 3, "c" to 2)) { id ->
            sent += id
            if (id == "b") error("Check the Trunk.")
        }
        assertEquals(listOf("a", "b"), sent)
        assertEquals(1, receipt.made)
        assertEquals("1 card crafted. Check the Trunk.", receipt.problem)
    }

    @Test fun aMissingPrintingBlocksTheEntirePlanBeforeSpending() = runBlocking {
        var stamps = 0
        val receipt = Trunk.craftBatch(listOf("a" to 2, "" to 1)) { stamps++ }
        assertEquals(0, stamps)
        assertNotNull(receipt.problem)
    }

    @Test fun completePlanKeepsTheRequestedOrderAndQuantity() = runBlocking {
        val sent = mutableListOf<String>()
        val receipt = Trunk.craftBatch(listOf("b" to 2, "a" to 1)) { sent += it }
        assertEquals(listOf("b", "b", "a"), sent)
        assertEquals(3, receipt.made)
        assertNull(receipt.problem)
    }

    @Test fun switchingAccountsStopsFurtherStamps() = runBlocking {
        val session = Account.session.value
        val profile = Account.profile.value
        try {
            Account.setForTest(Account.Session("access", "refresh", Long.MAX_VALUE, "first", ""), null)
            val receipt = Trunk.craftBatch(listOf("a" to 2)) { Account.setForTest(null, null) }
            assertEquals(1, receipt.made)
            assertTrue(receipt.problem.orEmpty().contains("Account changed"))
        } finally { Account.setForTest(session, profile) }
    }

    @Test fun cancellationEscapesWithoutAnotherPurchase() = runBlocking {
        var calls = 0
        try {
            Trunk.craftBatch(listOf("a" to 2)) { calls++; throw CancellationException() }
            fail("Cancellation was swallowed")
        } catch (_: CancellationException) {
            assertEquals(1, calls)
        }
    }
}
