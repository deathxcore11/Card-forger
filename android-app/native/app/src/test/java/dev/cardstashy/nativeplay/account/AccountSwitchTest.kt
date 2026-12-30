package dev.cardstashy.nativeplay.account

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import java.io.IOException
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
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

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class AccountSwitchTest {
    private val first = Account.Session("first-token", "refresh", Long.MAX_VALUE, "one", "one@example.com")
    private val second = Account.Session("second-token", "refresh", Long.MAX_VALUE, "two", "two@example.com")
    private val player = Account.Profile("First", "first.png", "first", "My bio")
    private val response = """{"access_token":"second-token","refresh_token":"fresh","expires_in":3600,"user":{"id":"two","email":"two@example.com"}}"""
    private val oldClear = Account.onCleared
    private var cleared = 0

    @Before fun start() {
        Account.init(RuntimeEnvironment.getApplication())
        Account.prefsForTest.edit().clear().putString("profileName", "First").apply()
        Account.setForTest(first, player)
        Account.onCleared = { cleared++ }
        Http.fake = { _, _, _ -> throw IOException("offline") }
    }

    @After fun reset() {
        Http.fake = null
        Account.onCleared = oldClear
        Account.prefsForTest.edit().clear().apply()
        Account.setForTest(null, null)
    }

    @Test fun changingPlayersDropsOldProfileEvenIfTheNextProfileIsOffline() = runBlocking {
        Http.fake = { _, url, _ ->
            if ("grant_type=password" in url) JsonParser.parseString(response) else throw IOException("offline")
        }
        assertNull(Account.signIn(second.email, "sample"))
        assertEquals("two", Account.session.value?.userId)
        assertNull(Account.profile.value)
        assertFalse(Account.prefsForTest.contains("profileName"))
        assertEquals(1, cleared)
    }

    @Test fun aMismatchedRefreshCannotChangeTheSignedInPlayer() = runBlocking {
        Account.setForTest(first.copy(expiresAt = 0L), player)
        Http.fake = { _, _, _ -> JsonParser.parseString(response) }
        assertNull(Account.token())
        assertEquals(first.userId, Account.session.value?.userId)
        assertEquals(player, Account.profile.value)
        assertEquals(0, cleared)
    }

    @Test fun aLateConfirmationDoesNotClearTheNextSession() = runBlocking {
        // All requests hit this in-memory fake. No account API is called.
        Http.fake = { _, url, _ ->
            check(url.endsWith("/rpc/delete_my_account"))
            Account.setForTest(second, null)
            JsonObject()
        }
        assertNull(Account.deleteAccount())
        assertEquals(second, Account.session.value)
        assertEquals(0, cleared)
    }

    @Test fun signingInAgainWhileLogoutIsWaitingKeepsTheNewSession() = runBlocking {
        val again = first.copy(access = "new-access")
        Http.fake = { _, url, _ ->
            check(url.endsWith("/logout"))
            Account.setForTest(again, player)
            JsonObject()
        }
        Account.signOut()
        assertEquals(again, Account.session.value)
    }

    @Test fun aDelayedRefreshDoesNotUndoAProfileEdit() = runBlocking {
        val arrived = CountDownLatch(1)
        val release = CountDownLatch(1)
        Http.fake = { method, url, _ ->
            when {
                "/profiles?" in url && method == "GET" -> {
                    arrived.countDown()
                    check(release.await(5, TimeUnit.SECONDS))
                    JsonParser.parseString("""[{"username":"first","bio":"My bio"}]""")
                }
                "/profiles?" in url && method == "POST" -> JsonParser.parseString("""[{"username":"edited","bio":"Saved"}]""")
                else -> JsonObject()
            }
        }
        val pending = async(Dispatchers.IO) { Account.refreshProfile() }
        try {
            assertTrue(arrived.await(5, TimeUnit.SECONDS))
            assertNull(Account.saveProfile("edited", "Saved"))
        } finally { release.countDown() }
        pending.await()
        assertEquals("edited", Account.profile.value?.username)
        assertEquals("Saved", Account.prefsForTest.getString("profileBio", null))
    }
}
