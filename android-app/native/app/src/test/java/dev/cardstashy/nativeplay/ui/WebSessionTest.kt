package dev.cardstashy.nativeplay.ui

import app.cash.zipline.QuickJs
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Account
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/**
 * Gap audit G5: the in-app website is signed in as the app. The page that hands over the session writes the site's own Supabase entry
 * (supabase-js's storage key and shape) with the access token only, never the app's refresh token, and only for cardstashy.com.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class WebSessionTest {
    private val s = Account.Session("acc.ess.tok", "REAL-REFRESH", System.currentTimeMillis() / 1000 + 3000, "user-1", "me@example.test")

    @Test fun siteKeyAndShape() {
        assertEquals("sb-noxfmbwuytnbvfgukpiv-auth-token", WebSession.KEY)
        val e = JsonParser.parseString(WebSession.entry(s)).asJsonObject
        // supabase-js _isValidSession: access_token, refresh_token and expires_at present.
        assertEquals("acc.ess.tok", e["access_token"].asString)
        assertEquals(s.expiresAt, e["expires_at"].asLong)
        assertTrue(e.has("refresh_token"))
        assertFalse("the app's refresh token never reaches the page", WebSession.entry(s).contains("REAL-REFRESH"))
        assertEquals("user-1", e["user"].asJsonObject["id"].asString)
    }

    /** Run the actual bootstrap script and complete IndexedDB callbacks in a controlled order. */
    private fun bootstrap(entry: String?, check: (QuickJs) -> Unit) {
        val html = WebSession.page(entry)
        assertEquals(1, Regex("</script>").findAll(html).count())
        val js = QuickJs.create()
        try {
            js.evaluate("""
                const key = "${WebSession.KEY}", batch = "cardstashy-scan-batch-v1::account:";
                const safe = {
                    [batch + 'guest']: 'guest scans', [batch + 'a']: 'a scans', [batch + 'b']: 'b scans',
                    'cardstashy-personal-record-owner-v1': 'a',
                    'cardstashy-scan-prefs-v1::account:a': 'prefs',
                    'cardstashy-scan-session-v1-mtg::account:a': 'session'
                };
                const records = {...safe, [key]: 'previous', [key + '-code-verifier']: 'old', [key + '-user']: 'old'};
                const localStorage = {removeItem: k => delete records[k], setItem: (k,v) => { records[k] = v; }};
                const document = {title: ''}, request = {};
                let removed = '';
                globalThis.indexedDB = {deleteDatabase: name => { removed = name; return request; }};
            """.trimIndent())
            js.evaluate(html.substringAfter("<script>").substringBefore("</script>"))
            assertEquals("cardstashy-auth", js.evaluate("removed"))
            assertEquals("", js.evaluate("document.title"))
            assertTrue(js.evaluate("JSON.stringify(records) === JSON.stringify(safe)") as Boolean)
            check(js)
            assertTrue(js.evaluate("Object.keys(safe).every(k => safe[k] === records[k])") as Boolean)
        } finally { js.close() }
    }

    @Test fun signInWaitsForBothStoresAndPreservesScans() {
        val session = WebSession.entry(s.copy(email = "a</script><script>b"))
        bootstrap(session) { js ->
            js.evaluate("request.onsuccess()")
            assertEquals("session-ready", js.evaluate("document.title"))
            assertEquals(session, js.evaluate("records[key]"))
        }
    }

    @Test fun signedOutPageRemovesPreviousCredentialsOnly() {
        bootstrap(null) { js ->
            js.evaluate("request.onsuccess()")
            assertEquals("session-ready", js.evaluate("document.title"))
            assertTrue(js.evaluate("JSON.stringify(records) === JSON.stringify(safe)") as Boolean)
        }
    }

    @Test fun blockedCleanupNeverInstallsCredentialsFromALateCallback() {
        bootstrap(WebSession.entry(s)) { js ->
            js.evaluate("request.onblocked(); request.onsuccess()")
            assertEquals("session-failed", js.evaluate("document.title"))
            assertFalse(js.evaluate("key in records") as Boolean)
        }
    }

    @Test fun aFullStoreDoesNotOpenTheWrongAccount() {
        bootstrap(WebSession.entry(s)) { js ->
            js.evaluate("localStorage.setItem = () => { throw Error('full') }; request.onsuccess()")
            assertEquals("session-failed", js.evaluate("document.title"))
            assertFalse(js.evaluate("key in records") as Boolean)
        }
    }

    @Test fun onlyOurSite() {
        assertTrue(WebSession.ours("https://cardstashy.com/#play"))
        assertTrue(WebSession.ours("https://www.cardstashy.com/"))
        assertFalse(WebSession.ours("https://cardstashy.com.evil.test/"))
        assertFalse(WebSession.ours("http://cardstashy.com/"))
        assertFalse(WebSession.ours("https://example.com/"))
    }
}
