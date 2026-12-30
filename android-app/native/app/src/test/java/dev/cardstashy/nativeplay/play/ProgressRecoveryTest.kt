package dev.cardstashy.nativeplay.play

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.account.Http
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import java.io.File
import java.io.IOException
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** A reconnect, a screen refresh and an account change can all happen during the same request. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ProgressRecoveryTest {
    private val app = RuntimeEnvironment.getApplication()
    private fun useAccount(id: String) {
        Progress.clear()
        Account.setForTest(Account.Session("access-$id", "refresh", Long.MAX_VALUE, id, ""), null)
    }

    @Before fun start() {
        Account.init(app)
        Progress.init(app)
        useAccount("first")
        Http.fake = { _, _, _ -> throw IOException("no signal") }
    }

    @After fun reset() {
        Account.setForTest(null, null)
        Progress.clear()
        Http.fake = null
    }

    private fun receipt(counted: Boolean = true) = JsonObject().apply {
        addProperty("counted", counted)
        add("counters", JsonObject().apply { addProperty("wins", 1) })
    }

    @Test fun incompleteMatchRepliesWaitForAnAcknowledgementWithTheSameId() = runBlocking {
        val ids = mutableListOf<String>()
        var answer = JsonObject()
        Http.fake = { _, url, body ->
            check(url.endsWith("/match"))
            ids += JsonParser.parseString(body).asJsonObject["id"].asString
            answer
        }
        practice(6)
        assertEquals(1, Progress.waiting())
        for (k in listOf("counted", "counters")) {
            answer = receipt().apply { remove(k) }
            Progress.flushQueue()
            assertEquals(1, Progress.waiting())
        }
        answer = receipt(false) // duplicate or daily limit, still acknowledged
        Progress.flushQueue()
        assertEquals(0, Progress.waiting())
        assertEquals(4, ids.size)
        assertEquals(1, ids.distinct().size)
    }

    @Test fun lostPurchaseReceiptReloadsTheWalletWithoutPurchasingAgain() = runBlocking {
        Progress.setForTest(purse(500), null)
        val sends = CopyOnWriteArrayList<String>()
        Http.fake = { method, url, _ ->
            when {
                method == "POST" -> {
                    sends.add(url.substringAfterLast('/'))
                    throw IOException("receipt lost after debit")
                }
                url.endsWith("/state") -> purse(0).apply { add("packs", JsonParser.parseString("""[{"id":"pack-1","set":"lea"}]""")) }
                else -> JsonObject()
            }
        }
        val error = runCatching { Progress.buy("lea") }.exceptionOrNull() as Progress.Failure
        assertEquals("offline", error.code)
        assertEquals(listOf("buy"), sends)
        val kept = Progress.state.value!!
        assertEquals(0, kept["wallet"].asJsonObject["coins"].asInt)
        assertEquals("pack-1", kept["packs"].asJsonArray.single().asJsonObject["id"].asString)
        assertTrue(Progress.busy.value.isEmpty())
    }

    @Test fun lateMatchCannotReplacePurchaseCountersOrInventory() = runBlocking {
        Progress.setForTest(purse(500), null)
        val entered = CountDownLatch(1); val release = CountDownLatch(1)
        Http.fake = { _, url, _ ->
            when {
                url.endsWith("/match") -> { entered.countDown(); assertTrue(release.await(5, TimeUnit.SECONDS)); receipt() }
                url.endsWith("/buy") -> JsonParser.parseString("""{"state":{"wallet":{"coins":0},"packs":[{"id":"pack-1"}]},"counters":{"wins":1,"packs":2}}""")
                else -> JsonObject()
            }
        }
        val report = async(Dispatchers.IO) { practice(6) }
        assertTrue(entered.await(5, TimeUnit.SECONDS))
        val buy = async(Dispatchers.IO) { Progress.buy("lea") }
        try { kotlinx.coroutines.withTimeoutOrNull(500) { buy.await() } } finally { release.countDown() }
        report.await(); buy.await()
        val kept = Progress.state.value!!
        assertEquals(0, kept["wallet"].asJsonObject["coins"].asInt)
        assertEquals(1, kept["packs"].asJsonArray.size())
        assertEquals(2, kept["counters"].asJsonObject["packs"]?.asInt)
    }

    @Test fun deckSavesAndDeletesRequireTheCorrespondingReceipt() = runBlocking {
        val deck = JsonParser.parseString("""{"id":"00000000-0000-0000-0000-000000000001","name":"Blue","cards":[{"name":"Island","qty":24}]}""").asJsonObject
        val delete = JsonObject().apply { add("id", deck["id"]); addProperty("delete", true) }
        var reply = JsonObject()
        Http.fake = { _, url, _ -> if (url.endsWith("/deck")) reply else if (url.endsWith("/state")) purse(500) else JsonObject() }
        suspend fun shouldFail(d: JsonObject) {
            val e = runCatching { Progress.saveDeck(d) }.exceptionOrNull() as? Progress.Failure
            assertEquals("unconfirmed", e?.code)
        }
        shouldFail(deck)
        reply = JsonObject().apply { add("deck", deck.deepCopy().apply { addProperty("id", "different") }) }
        shouldFail(deck)
        reply = JsonObject().apply { add("deck", deck.deepCopy().apply { add("cards", com.google.gson.JsonArray()) }) }
        shouldFail(deck)
        reply = JsonObject().apply { add("deck", deck) }
        assertEquals(deck, Progress.saveDeck(deck))
        shouldFail(delete)
        reply = JsonObject().apply { add("deck", JsonObject().apply { add("deleted", deck["id"]) }) }
        assertEquals(reply["deck"], Progress.saveDeck(delete))
    }

    @Test fun oversizedDeckNeverSendsRowsTheServiceWouldTruncate() = runBlocking {
        var requests = 0
        Http.fake = { _, url, _ -> if (url.endsWith("/deck")) requests++; JsonObject() }
        val deck = JsonObject().apply {
            addProperty("name", "Blue")
            add("cards", com.google.gson.JsonArray().apply {
                repeat(251) { add(JsonObject().apply { addProperty("name", "Island"); addProperty("qty", 1) }) }
            })
        }
        val failure = runCatching { Progress.saveDeck(deck) }.exceptionOrNull() as? Progress.Failure
        assertEquals("deck_size", failure?.code)
        assertEquals(0, requests)
    }

    private suspend fun practice(turns: Int) {
        Progress.reportMatch("practice", "win", "Standard", turns, 8, 0, true, 120000, "R", 2, null, null)
    }

    @Test fun practiceWaitsForItsOwnAccount() = runBlocking {
        practice(7)
        assertEquals(1, Progress.waiting())
        useAccount("second")
        val calls = CopyOnWriteArrayList<String>()
        Http.fake = { _, _, body -> calls.add(body.orEmpty()); receipt() }
        Progress.flushQueue()
        assertTrue("a second account must never receive the first one's results", calls.isEmpty())
        assertEquals(0, Progress.waiting())
        useAccount("first")
        Progress.flushQueue()
        assertEquals(7, JsonParser.parseString(calls.single()).asJsonObject["turns"].asInt)
        assertFalse(calls.single().contains("queuedAt"))
        assertEquals(0, Progress.waiting())
    }

    @Test fun overlappingReconnectsNeverRemoveAnUnsentMatch() = runBlocking {
        practice(4)
        practice(9)
        val started = CountDownLatch(1)
        val release = CountDownLatch(1)
        val sends = CopyOnWriteArrayList<Int>()
        Http.fake = { _, _, body ->
            check(sends.size < 4) { "sender failed to advance" }
            val turns = JsonParser.parseString(body).asJsonObject["turns"].asInt
            sends.add(turns)
            if (sends.size == 1) { started.countDown(); assertTrue(release.await(5, TimeUnit.SECONDS)) }
            if (turns == 9) throw IOException("lost signal")
            receipt()
        }
        val a = async(Dispatchers.IO) { Progress.flushQueue() }
        assertTrue(started.await(5, TimeUnit.SECONDS))
        val b = async(Dispatchers.IO) { Progress.flushQueue() }
        try { kotlinx.coroutines.withTimeoutOrNull(500) { b.await() } } finally { release.countDown() }
        a.await(); b.await()
        assertEquals(1, sends.count { it == 4 })
        assertEquals(1, Progress.waiting())
    }

    @Test fun transientResponsesKeepTheOriginalId() = runBlocking {
        practice(6)
        val ids = mutableListOf<String>()
        for (code in listOf(503, 429, 401, 408, 400)) {
            Http.fake = { _, _, body ->
                ids += JsonParser.parseString(body).asJsonObject["id"].asString
                throw Http.Failure(code, """{"error":"rejected"}""")
            }
            Progress.flushQueue()
            assertEquals("HTTP $code", if (code == 400) 0 else 1, Progress.waiting())
        }
        assertEquals(5, ids.size)
        assertEquals(1, ids.distinct().size)
    }

    @Test fun aFailedDiskWriteStopsTheSenderInsteadOfSpinning() = runBlocking {
        practice(7)
        // Prevent the sender from committing its acknowledgement.
        val temp = File(app.filesDir, "match-queue-first.json.tmp")
        temp.mkdir()
        File(temp, "occupied").createNewFile()
        var attempts = 0
        Http.fake = { _, _, _ -> check(++attempts == 1); receipt() }
        Progress.flushQueue()
        assertEquals(1, attempts)
        assertEquals(1, Progress.waiting())
    }

    @Test fun tokenRefreshFailureIsNotASignOutOrALostPractice() = runBlocking {
        Account.setForTest(Account.session.value!!.copy(expiresAt = 0), null)
        Http.fake = { _, _, _ -> throw Http.Failure(429, "") }
        practice(12)
        assertEquals("first", Account.session.value?.userId)
        assertEquals(1, Progress.waiting())
    }

    @Test fun accountSwitchDuringDeliveryKeepsTheOriginalResultForItsOwner() = runBlocking {
        practice(13)
        val ids = CopyOnWriteArrayList<String>()
        Http.fake = { _, _, body ->
            ids.add(JsonParser.parseString(body).asJsonObject["id"].asString)
            useAccount("second")
            JsonParser.parseString("""{"counters":{"wins":15}}""")
        }
        Progress.flushQueue()
        assertEquals(0, Progress.waiting())
        assertNull(Progress.state.value)
        useAccount("first")
        assertEquals(1, Progress.waiting())
        Http.fake = { _, _, body -> ids.add(JsonParser.parseString(body).asJsonObject["id"].asString); receipt() }
        Progress.flushQueue()
        assertEquals(2, ids.size)
        assertEquals(ids.first(), ids.last())
        assertEquals(0, Progress.waiting())
    }

    private fun purse(coins: Int) = JsonParser.parseString("""{"wallet":{"coins":$coins,"starter_at":"2026-12-29"},"counters":{"packs":1},"shop":[{"code":"lea"}]}""").asJsonObject

    @Test fun twoTapsOnTheSamePackOnlySendOnePurchase() = runBlocking {
        val sent = CountDownLatch(1)
        val release = CountDownLatch(1)
        val calls = CopyOnWriteArrayList<String>()
        Progress.setForTest(purse(500), null)
        Http.fake = { _, url, _ ->
            if (url.endsWith("/buy")) {
                calls += url
                if (calls.size == 1) {
                    sent.countDown()
                    check(release.await(5, TimeUnit.SECONDS))
                }
                JsonObject().apply { add("state", purse(400)) }
            } else JsonObject()
        }
        val first = async(Dispatchers.IO) { Progress.buy("lea") }
        try {
            assertTrue(sent.await(5, TimeUnit.SECONDS))
            val duplicate = runCatching { Progress.buy("lea") }.exceptionOrNull()
            assertEquals(1, calls.size)
            assertEquals("busy", (duplicate as? Progress.Failure)?.code)
            assertEquals("buy", Progress.busy.value)
        } finally { release.countDown() }
        first.await()
        assertTrue(Progress.busy.value.isEmpty())
        assertNull(Progress.error.value)
        Progress.buy("lea")
        assertEquals("the player can buy again after the first purchase finishes", 2, calls.size)
    }

    @Test fun aReceiptRefreshesCountersWithoutDroppingTheShopOrLogin() = runBlocking {
        Progress.setForTest(purse(500).apply { add("login", JsonObject().apply { addProperty("day", 29) }) }, null)
        Http.fake = { _, url, _ ->
            if (url.endsWith("/buy")) JsonParser.parseString("""{"state":{"wallet":{"coins":400}},"counters":{"packs":2}}""") else JsonObject()
        }
        Progress.buy("lea")
        val state = requireNotNull(Progress.state.value)
        assertEquals(2, state["counters"].asJsonObject["packs"].asInt)
        assertEquals(400, state["wallet"].asJsonObject["coins"].asInt)
        assertEquals(29, state["login"].asJsonObject["day"].asInt)
        assertEquals("lea", state["shop"].asJsonArray.single().asJsonObject["code"].asString)
    }

    @Test fun anEmptyReplyDoesNotAnnounceAPurchaseOrRetryIt() = runBlocking {
        Progress.setForTest(purse(500), null)
        var requests = 0
        Http.fake = { _, url, _ -> if (url.endsWith("/buy")) requests++; JsonObject() }
        val error = runCatching { Progress.buy("lea") }.exceptionOrNull()
        assertEquals("unconfirmed", (error as? Progress.Failure)?.code)
        assertEquals(1, requests)
        assertEquals(500, Progress.state.value!!["wallet"].asJsonObject["coins"].asInt)
        assertTrue(Progress.busy.value.isBlank())
    }

    @Test fun aRefreshThatStartedBeforeThePurchaseCannotUndoIt() = runBlocking {
        val sent = CountDownLatch(1)
        val release = CountDownLatch(1)
        Progress.setForTest(purse(500), null)
        Http.fake = { _, url, _ ->
            when {
                url.endsWith("/state") -> {
                    sent.countDown()
                    check(release.await(5, TimeUnit.SECONDS))
                    purse(500)
                }
                url.endsWith("/buy") -> JsonObject().apply { add("state", purse(400)) }
                else -> JsonObject()
            }
        }
        val refresh = async(Dispatchers.IO) { Progress.refresh() }
        assertTrue(sent.await(5, TimeUnit.SECONDS))
        val purchase = async(Dispatchers.IO) { Progress.buy("lea") }
        try { kotlinx.coroutines.withTimeoutOrNull(500) { purchase.await() } }
        finally { release.countDown() }
        refresh.await(); purchase.await()
        assertEquals(400, Progress.state.value!!["wallet"].asJsonObject["coins"].asInt)
    }

    @Test fun newAccountsCanReceiveTheirFirstWallet() = runBlocking {
        var starters = 0
        Http.fake = { _, url, _ ->
            when {
                url.endsWith("/state") -> JsonParser.parseString("""{"shop":[{"code":"lea"}],"counters":{}}""")
                url.endsWith("/starter") -> {
                    starters++
                    JsonParser.parseString("""{"wallet":{"starter_at":"2026-12-26"}}""")
                }
                else -> JsonObject()
            }
        }
        Progress.refresh()
        assertEquals(1, starters)
        assertNull(Progress.error.value)
        assertEquals("lea", Progress.state.value!!["shop"].asJsonArray.single().asJsonObject["code"].asString)
    }

    @Test fun aMalformedWalletNeverTriggersAStarterGrant() = runBlocking {
        var starters = 0
        Http.fake = { _, url, _ ->
            if (url.endsWith("/starter")) starters++
            JsonParser.parseString("""{"wallet":[],"shop":[]}""")
        }
        Progress.refresh()
        assertEquals(0, starters)
        assertNull(Progress.state.value)
        assertNotNull(Progress.error.value)
    }

    @Test fun aFailedRefreshKeepsTheLastGoodBinder() = runBlocking {
        val kept = JsonParser.parseString("""{"wallet":{"coins":73,"starter_at":"2026-12-26"}}""").asJsonObject
        Progress.setForTest(kept, null)
        Progress.refresh()
        assertSame(kept, Progress.state.value)
        assertEquals("offline", Progress.error.value?.code)
    }

    @Test fun corruptCacheAndIncompleteAnswerCannotProduceABlankHome() = runBlocking {
        File(app.filesDir, "progress-first.json").writeText("""{"wallet":null}""")
        Progress.loadCached()
        assertNull(Progress.state.value)
        Http.fake = { _, _, _ -> JsonObject() }
        Progress.refresh()
        assertNull(Progress.state.value)
        assertNotNull("the page needs an error it can recover from", Progress.error.value)
    }

    @Test fun lateStateNeverBecomesTheNextAccountsBinder() = runBlocking {
        Http.fake = { _, url, _ ->
            if (url.endsWith("/state")) useAccount("second")
            JsonParser.parseString("""{"wallet":{"coins":73,"starter_at":"2026-12-26"}}""")
        }
        Progress.refresh()
        assertNull(Progress.state.value)
        assertNull(Progress.error.value)
    }

    @Test fun aFreshLoginAloneCannotReplaceAMissingWallet() = runBlocking {
        Http.fake = { _, _, _ -> JsonParser.parseString("""{"login":{"fresh":true}}""") }
        Progress.login()
        assertNull(Progress.state.value)
    }
}
