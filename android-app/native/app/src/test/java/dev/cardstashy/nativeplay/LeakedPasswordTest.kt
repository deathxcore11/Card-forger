package dev.cardstashy.nativeplay

import dev.cardstashy.nativeplay.account.Account
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Sign-up's leaked-password check (password-auth.js leakedPassword, PR 162). Plain JVM, no network. */
class LeakedPasswordTest {
    private val pw = "Correct horse battery staple 1"
    private val h = Account.Leaked.sha1(pw)
    private val sent = mutableListOf<String>()
    @After fun reset() { Account.Leaked.fetch = { null } }

    @Test fun leakedPasswordStopsSignUpBeforeSupabase() = runBlocking {
        Account.Leaked.fetch = { p -> sent += p; "0123456789ABCDEF0123456789ABCDEF012:3\r\n${h.drop(5)}:42\r\n" }
        val (err, ok) = Account.signUp("someone@example.com", pw, pw)
        assertEquals(Account.Leaked.SENTENCE, err); assertFalse(ok)
        assertEquals(listOf(h.take(5)), sent) // only 5 characters go out
    }
    @Test fun paddingRowIsNotALeak() {
        Account.Leaked.fetch = { "${h.drop(5)}:0\r\n" }
        assertFalse(Account.Leaked.check(pw))
    }
    @Test fun anErrorAllowsThePassword() {
        Account.Leaked.fetch = { null }; assertFalse(Account.Leaked.check(pw))
        Account.Leaked.fetch = { throw java.io.IOException("offline") }; assertFalse(Account.Leaked.check(pw))
    }
    @Test fun aRealLeakLineMatches() {
        Account.Leaked.fetch = { "${h.drop(5).lowercase()}:7" }; assertTrue(Account.Leaked.check(pw))
        assertEquals(5, h.take(5).length); assertEquals(40, h.length)
    }
}
