package dev.cardstashy.nativeplay.account

import com.google.gson.JsonObject
import com.google.gson.JsonParser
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
import java.io.IOException

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class DeckRecoveryTest {
    private val app = RuntimeEnvironment.getApplication()
    private val row = """[{"revision":1,"data":{"decks":[{"id":"d1","name":"Blue","cards":[{"qty":1}]}]}}]"""
    private fun use(id: String) {
        Account.setForTest(Account.Session("token-$id", "refresh", Long.MAX_VALUE, id, ""), null)
        Decks.clear()
    }

    @Before fun start() { Account.init(app); use("first") }
    @After fun reset() { Account.setForTest(null, null); Decks.clear(); Http.fake = null }

    @Test fun aLateResponseCannotRollBackANewerWorkspace() = runBlocking {
        val entered = java.util.concurrent.CountDownLatch(1)
        val release = java.util.concurrent.CountDownLatch(1)
        val calls = java.util.concurrent.atomic.AtomicInteger()
        Http.fake = { _, _, _ ->
            if (calls.incrementAndGet() == 1) {
                entered.countDown()
                check(release.await(8, java.util.concurrent.TimeUnit.SECONDS))
                JsonParser.parseString(row)
            } else JsonParser.parseString(row.replace("Blue", "Green").replace("revision\":1", "revision\":2"))
        }
        val old = async(kotlinx.coroutines.Dispatchers.IO) { Decks.load(app, true) }
        assertTrue(entered.await(5, java.util.concurrent.TimeUnit.SECONDS))
        val fresh = async(kotlinx.coroutines.Dispatchers.IO) { Decks.load(app, true) }
        try { kotlinx.coroutines.withTimeoutOrNull(1_500) { fresh.await() } } finally { release.countDown() }
        old.await(); fresh.await()
        assertEquals("Green", Decks.decks.value!!.single().name)
        assertTrue(Decks.deviceFile(app, "first").readText().contains("Green"))
        assertTrue(java.io.File(app.filesDir, "workspace-first.json").readText().contains("Green"))
    }

    @Test fun aReadFromThePreviousUserCannotRepopulateTheScreen() = runBlocking {
        Http.fake = { _, _, _ -> use("second"); JsonParser.parseString(row) }
        Decks.load(app)
        assertNull(Decks.decks.value)
        assertNull(Decks.error.value)
    }

    @Test fun anOldFailureDoesNotReplaceTheNextAccountsStatus() = runBlocking {
        Http.fake = { _, _, _ -> use("second"); throw IOException("offline") }
        Decks.load(app)
        assertNull(Decks.error.value)
    }

    @Test fun aSwitchDuringARevisionReadCancelsTheWrite() = runBlocking {
        var writes = 0
        Http.fake = { method, _, _ ->
            if (method == "GET") use("second") else writes++
            JsonParser.parseString(row)
        }
        val error = Decks.update(app) { it }
        assertEquals(0, writes)
        assertNotNull(error)
        assertNull(Decks.decks.value)
    }

    @Test fun aDroppedConnectionIsAnActionableSaveError() = runBlocking {
        Http.fake = { _, _, _ -> throw IOException("offline") }
        val error = Decks.setPlayDeckCover(app, "d1", JsonObject())
        assertTrue(!error.isNullOrBlank())
        assertNull(Decks.decks.value)
    }

    @Test fun aMalformedReplyDoesNotReplaceAWorkingDeckList() = runBlocking {
        Http.fake = { _, _, _ -> JsonParser.parseString(row) }
        Decks.load(app)
        assertEquals("Blue", Decks.decks.value!!.single().name)
        Http.fake = { _, _, _ -> JsonParser.parseString(row.replace("\"revision\":1,", "").replace("Blue", "Red")) }
        Decks.load(app)
        assertEquals("Blue", Decks.decks.value!!.single().name)
        Http.fake = { _, _, _ -> null }
        Decks.load(app)
        assertEquals("Blue", Decks.decks.value!!.single().name)
    }
}
