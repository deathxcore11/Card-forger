package dev.cardstashy.nativeplay.ui

import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.account.Decks
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CollectionOwnerTest {
    private val app get() = RuntimeEnvironment.getApplication()
    private val next = Account.Session("test", "test", Long.MAX_VALUE, "two", "two@example.com")

    @After fun clean() {
        Account.setForTest(null, null)
        Decks.clear()
    }

    @Test fun clearingTheDecksClosesPrivateSheetsAndDiscardsUndo() {
        CollectionWrites.openAdd(JsonObject())
        CollectionWrites.binder.value = CollectionWrites.BinderOpen("mtg", "one-private")
        CollectionWrites.importing.value = CollectionWrites.ImportOpen()
        CollectionWrites.show("Saved a private card", undo = true)
        CollectionWrites.confirm("Apply to this account?") { fail("Should not run") }
        CollectionWrites.deciding.value = true
        Community.data.value = JsonObject()
        Decks.clear()
        assertNull(CollectionWrites.adding.value)
        assertNull(CollectionWrites.binder.value)
        assertNull(CollectionWrites.importing.value)
        assertNull(CollectionWrites.toast.value)
        assertNull(CollectionWrites.ask.value)
        assertFalse(CollectionWrites.deciding.value)
        assertNull(Community.data.value)
    }

    @Test fun clearingAnUnansweredPromptResumesItsCallerWithNoAnswer() = runBlocking {
        val wait = async(start = CoroutineStart.UNDISPATCHED) { CollectionWrites.askText("Rename binder", "Private") }
        try {
            Decks.clear()
            assertNull(CollectionWrites.askingText.value)
            assertNull(withTimeout(1_000) { wait.await() })
        } finally { wait.cancel() }
    }

    @Test fun switchingAccountsKeepsDeviceFilesAndIsolatesPageState() {
        Account.setForTest(next, null)
        val file = Decks.deviceFile(app, next.userId)
        file.parentFile?.mkdirs()
        file.writeText("saved on this device")
        val previous = CollectionCaches.pages(next.userId)
        previous.cards.q[CardGame.MTG] = "private"
        previous.sets.setQ = "saved filter"
        previous.deck.q = "sideboard"
        previous.search.review = "my deck"
        assertSame(previous, CollectionCaches.pages(next.userId))
        Account.setForTest(next.copy(userId = "three"), null)
        Decks.clear()
        val current = CollectionCaches.pages("three")
        previous.cards.q[CardGame.MTG] = "late result"
        assertTrue(current.cards.q.isEmpty())
        assertEquals("", current.sets.setQ)
        assertEquals("", current.deck.q)
        assertNull(current.search.review)
        assertEquals("saved on this device", file.readText())
    }

    @Test fun engineKeepsSearchForARevisionButDropsItAtAnAccountBoundary() = runBlocking {
        val engine = dev.cardstashy.nativeplay.collection.CollectionEngine
        val games = listOf("mtg", "ptcg", "ygo")
        fun signIn(session: Account.Session) {
            Account.setForTest(session, null)
            Decks.deviceFile(app, session.userId).apply { parentFile?.mkdirs(); writeText("{}") }
        }
        suspend fun setPrivateSearches() {
            for (game in games) {
                engine.search(game)
                engine.searchDo(if (game == "mtg") "dbTerm" else "tQ", JsonObject().apply {
                    addProperty("value", "private query $game"); add("dataset", JsonObject())
                })
            }
        }
        suspend fun checkQueries(expected: Boolean) {
            for (game in games) assertEquals("Last search in $game", expected, engine.search(game).toString().contains("private query $game"))
        }

        signIn(next)
        assertTrue(ensureCollection(app, next.userId, true, 1))
        setPrivateSearches()
        assertTrue(ensureCollection(app, next.userId, true, 2))
        checkQueries(true)
        // The next account may arrive even before the old account's screens leave.
        signIn(next.copy(userId = "three"))
        assertTrue(ensureCollection(app, "three", true, 2))
        checkQueries(false)
        setPrivateSearches()
        Account.setForTest(null, null)
        Decks.clear()
        assertTrue(ensureCollection(app, null, false, 2))
        checkQueries(false)
        setPrivateSearches()
        signIn(next)
        assertTrue(ensureCollection(app, next.userId, true, 2))
        checkQueries(false)
    }

    @Test fun aLoadedRevisionIsNotValidForThePreviousAccount() = runBlocking {
        Account.setForTest(next, null)
        HomeCache.loaded = "one|42"
        assertFalse(ensureCollection(app, "one", true, 42))
        HomeCache.loaded = "null|42"
        assertFalse(ensureCollection(app, null, false, 42))
    }

    @Test fun aCollectionHandoffCannotNavigateAnotherPlayer() = runBlocking {
        val scope = this
        var saved = false
        Account.setForTest(next, null)
        CollectionWrites.confirm("Save?") { saved = true }
        Account.setForTest(next.copy(userId = "three"), null)
        CollectionWrites.answer(true, app, scope)
        kotlinx.coroutines.yield()
        assertFalse(saved)
    }
}
