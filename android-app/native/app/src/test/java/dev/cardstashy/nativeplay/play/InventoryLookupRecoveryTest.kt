package dev.cardstashy.nativeplay.play

import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Http
import dev.cardstashy.nativeplay.art.ScryfallGate
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class InventoryLookupRecoveryTest {
    private val beforeCards = CardFacts.cards.value
    private val beforePrints = CardFacts.prints.value
    private val beforeSets = SetFacts.sets.value
    private val beforeHttp = Http.fake
    private var now = 0L
    private fun obj(json: String) = JsonParser.parseString(json).asJsonObject

    @Before fun offline() {
        ScryfallGate.reset()
        ScryfallGate.now = { now }
        ScryfallGate.pause = { now += it }
        ScryfallGate.send = { _, _ -> throw IOException("No connection") }
        Http.fake = { _, _, _ -> throw IOException("No connection") }
    }

    @After fun restore() {
        ScryfallGate.reset()
        Http.fake = beforeHttp
        CardFacts.cards.value = beforeCards
        CardFacts.prints.value = beforePrints
        SetFacts.sets.value = beforeSets
    }

    @Test fun droppedConnectionDoesNotPoisonNameOrOracleLookups() = runBlocking {
        val name = "Recovery lookup"
        val oracle = "recovery-oracle"
        CardFacts.wantNames(listOf(name))
        CardFacts.want(listOf(oracle to null))
        assertNull(CardFacts.byName(name))
        assertNull(CardFacts.card(oracle))
        now += ScryfallGate.QUIET_MS + 5000
        ScryfallGate.send = { body, _ ->
            val card = if (body.contains(name)) """{"name":"$name","id":"named-print","oracle_id":"named-oracle"}"""
                       else """{"name":"Known oracle","id":"oracle-print","oracle_id":"$oracle"}"""
            ScryfallGate.Reply(200, obj("""{"data":[$card]}"""))
        }
        CardFacts.wantNames(listOf(name))
        CardFacts.want(listOf(oracle to null))
        assertEquals("named-oracle", CardFacts.byName(name)?.o)
        assertEquals(oracle, CardFacts.card(oracle)?.o)
    }

    @Test fun manualRetryBypassesAnEarlierNotFoundResponse() = runBlocking {
        val name = "Retry by name"
        ScryfallGate.send = { _, _ -> ScryfallGate.Reply(200, obj("""{"data":[]}""")) }
        CardFacts.wantNames(listOf(name))
        ScryfallGate.send = { _, _ ->
            ScryfallGate.Reply(200, obj("""{"data":[{"id":"retry","oracle_id":"retry-o","name":"$name"}]}"""))
        }
        CardFacts.wantNames(listOf(name), retry = true)
        assertEquals("retry-o", CardFacts.byName(name)?.o)
    }

    @Test fun leavingTheShopReleasesReservedSetsThatNeverStarted() = runBlocking {
        val started = CompletableDeferred<Unit>()
        val release = CountDownLatch(1)
        Http.fake = { _, url, _ ->
            if (url.endsWith("/sets/qaone")) {
                started.complete(Unit)
                release.await(5, TimeUnit.SECONDS)
            }
            if (url.contains("/sets/")) obj("""{"name":"Test set"}""")
            else obj("""{"data":[{"name":"Artwork","image_uris":{"art_crop":"art"}}]}""")
        }
        val first = launch { SetFacts.ensure(listOf("qaone", "qatwo", "qathree")) }
        try { withTimeout(5000) { started.await() } }
        finally {
            first.cancel()
            release.countDown()
            first.join()
        }
        assertNull(SetFacts.set("qathree"))
        SetFacts.ensure(listOf("qathree"))
        assertEquals("art", SetFacts.set("qathree")?.art)
    }
}
