package dev.cardstashy.nativeplay.ui

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.account.Decks
import dev.cardstashy.nativeplay.collection.CollectionEngine
import dev.cardstashy.nativeplay.collection.WorkspaceSync
import java.io.File
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.async
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CollectionStorageTest {
    private val app get() = RuntimeEnvironment.getApplication()
    private val user = "storage-test"
    private val before = JsonParser.parseString(javaClass.getResource("/account-writes/qty-plus.json")!!.readText()).asJsonObject["before"].toString()
    private val plus = JsonObject().apply { addProperty("game", "mtg"); addProperty("lot", "l1"); addProperty("delta", "1") }
    private val file get() = Decks.deviceFile(app, user)
    private fun qty(text: String) = JsonParser.parseString(text).asJsonObject["collection"].asJsonArray
        .map { it.asJsonObject }.single { it["id"].asString == "l1" }["qty"].asInt

    @Before fun prepare() = runBlocking {
        Account.setForTest(Account.Session("test", "refresh", Long.MAX_VALUE, user, ""), null)
        Decks.clear()
        WorkspaceSync.user = { Account.session.value?.userId }
        WorkspaceSync.autoPush = false
        CollectionWrites.init()
        WorkspaceSync.fromAccount(app, user, 7, before)
        assertTrue(ensureCollection(app, user, true, Decks.fullRevision.value))
    }

    @After fun restore() {
        WorkspaceSync.autoPush = true
        Account.setForTest(null, null)
        Decks.clear()
    }

    private fun blockedWrite(block: String) = runBlocking {
        val blocked = File(app.filesDir, block)
        assertTrue(blocked.mkdir())
        var after = 0
        val earlier = CollectionWrites.written.value
        try {
            assertFalse(CollectionWrites.act(app, "cardOwnedQty", plus) { after++ })
            assertTrue(CollectionWrites.toast.value?.text?.contains("save", ignoreCase = true) == true)
            assertEquals(0, after)
            assertEquals(earlier, CollectionWrites.written.value)
            assertEquals(before, file.readText())
            assertFalse(WorkspaceSync.readMeta(app, user)!!.dirty)
            assertEquals(2, qty(CollectionEngine.saved()))
        } finally { blocked.delete() }
        assertTrue(CollectionWrites.act(app, "cardOwnedQty", plus) { after++ })
        assertEquals(1, after)
        assertEquals(3, qty(file.readText()))
        assertTrue(WorkspaceSync.readMeta(app, user)!!.dirty)
    }

    @Test fun restoreRefusesToReplaceTheWorkspaceWithoutARecoveryCopy() = runBlocking {
        val blocked = listOf("recovery-$user.json.tmp", "recovery-journal-$user.json.tmp").map { File(app.filesDir, it) }
        val changed = JsonParser.parseString(before).asJsonObject.apply {
            getAsJsonArray("collection").first().asJsonObject.addProperty("qty", 18)
        }
        val restore = JsonObject().apply { addProperty("text", WorkspaceSync.backupEnvelope(changed.toString())); addProperty("confirmed", true) }
        blocked.forEach { assertTrue(it.mkdir()) }
        try {
            assertFalse(CollectionWrites.act(app, "restoreBackup", restore))
            assertTrue(CollectionWrites.toast.value?.text?.contains("recovery", ignoreCase = true) == true)
            assertEquals(before, file.readText())
            assertEquals(2, qty(CollectionEngine.saved()))
            assertFalse(WorkspaceSync.readMeta(app, user)!!.dirty)
        } finally { blocked.forEach { it.delete() } }
        assertTrue(CollectionWrites.act(app, "restoreBackup", restore))
        assertEquals(18, qty(file.readText()))
        assertEquals(2, qty(dev.cardstashy.nativeplay.collection.RecoveryJournal.list(app, user).single().state))
    }

    @Test fun anotherPageCannotReplaceTheEngineBetweenATapAndItsSave() = runBlocking {
        val entered = kotlinx.coroutines.CompletableDeferred<Unit>()
        val page = WorkspaceSync.lock.let { lock ->
            lock.lock()
            try {
                val pending = async(kotlinx.coroutines.Dispatchers.Default) {
                    entered.complete(Unit)
                    ensureCollection(app, user, true, Decks.fullRevision.value)
                }
                entered.await()
                assertNull(kotlinx.coroutines.withTimeoutOrNull(300) { pending.await() })
                pending
            } finally { lock.unlock() }
        }
        assertTrue(page.await())
    }

    @Test fun blockedSyncMetadataIsNotASuccessfulEdit() = blockedWrite("sync-meta-$user.json.tmp")
    @Test fun failedLocalWriteCanBeRetriedOnce() = blockedWrite("workspace-full-$user.json.tmp")
}
