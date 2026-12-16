package dev.cardstashy.nativeplay.ui

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.Instant
import java.time.ZoneId

/** owner-reports-app-1207.md: the OWNER section's gate and count, the exact calls, and Copy for Claude. Plain JVM. */
class OwnerReportsTest {
    private val sent = mutableListOf<String>()
    @After fun reset() { OwnerReports.call = { a, p -> dev.cardstashy.nativeplay.account.Account.ownerReports(a, p) } }
    private fun answer(json: String) { OwnerReports.call = { a, p -> sent += JsonObject().apply { addProperty("action", a); add("payload", p) }.toString(); JsonParser.parseString(json).asJsonObject } }

    @Test fun hiddenOnErrorOrFailure() = runBlocking {
        OwnerReports.call = { _, _ -> throw IllegalStateException("This page is only for the owner.") }
        assertNull(OwnerReports.summary())
        OwnerReports.call = { _, _ -> throw java.io.IOException("offline") }
        assertNull(OwnerReports.summary())
    }
    @Test fun shownWithUnseenPlusOpen() = runBlocking {
        answer("""{"hours":24,"groups":4,"newGroups":2,"unseenGroups":1,"openReports":1}""")
        val s = OwnerReports.summary()!!
        assertEquals(4, s.groups); assertEquals(1, s.reports); assertEquals(2, s.fresh)
        assertEquals(listOf("Owner", "Reports"), ownerItems(s) {}.mapNotNull { (it as? ConsoleItem.Head)?.let { h -> h.title } ?: (it as? ConsoleItem.Line)?.row?.title })
    }
    @Test fun seenAndCloseSendExactly() = runBlocking {
        answer("""{"saved":true}""")
        OwnerReports.seen("k-1"); OwnerReports.close("r-9")
        assertEquals(listOf("""{"action":"seen","payload":{"key":"k-1"}}""", """{"action":"close","payload":{"id":"r-9"}}"""), sent)
    }
    private val now = Instant.parse("2026-12-07T22:00:00Z"); private val zone = ZoneId.of("America/New_York")
    @Test fun copyGroupText() {
        val g = JsonParser.parseString("""{"key":"k","app":"native","message":"TypeError: x is null","count":17,"firstSeen":"2026-12-07T14:40:00Z","lastSeen":"2026-12-07T21:48:00Z","isNew":true,"seen":false,
            "split":[{"app":"native","platform":"android","version":"0.4.120","count":14},{"app":"app","platform":"web","version":"4.3.238","count":3}],
            "newest":{"at":"2026-12-07T21:48:00Z","app":"native","platform":"android","version":"0.4.120","screen":"Collection › Lightning Bolt","device":"Samsung SM-F946U · Android 14","trail":["Collection","Lightning Bolt","Add copy"],"stack":"TypeError: x is null\n at a (b.js:1)"}}""").asJsonObject
        assertEquals("Error: TypeError: x is null\nTimes: 17 (App 0.4.120 ×14 · Website 4.3.238 ×3)\nFirst seen: Today 9:40 AM · Last seen: 12 min ago\n" +
            "Newest: App 0.4.120 · android · Samsung SM-F946U · Android 14\nScreen: Collection › Lightning Bolt\nLast taps: Collection › Lightning Bolt › Add copy\nStack:\nTypeError: x is null\n at a (b.js:1)",
            OwnerReports.copyGroup(g, now, zone))
        assertEquals("App 0.4.120 · Collection", OwnerReports.where(g))
    }
    @Test fun copyReportText() {
        val r = JsonParser.parseString("""{"id":"r-1","at":"2026-12-07T19:00:00Z","reason":"requests","note":"Six requests today.","source":"request","targetId":"u-2","targetUsername":"cardflip_4u",
            "reporterUsername":"mossy_deck","reporterBlocked":true,"otherReports":1,"snapshot":{"username":"cardflip_4u","display_name":"Card Flip","bio":"trading cheap","items":[{"kind":"binder","title":"For trade"},{"kind":"deck","title":"Mono Red"}]}}""").asJsonObject
        assertEquals("Player report: cardflip_4u (u-2)\nReason: Unwanted or repeated friend requests\nReported by mossy_deck from a friend request, 3 h ago. They also blocked them.\n" +
            "Note: Six requests today.\nProfile when reported: Card Flip / cardflip_4u\nBio: trading cheap\nShares: Binder “For trade” · Deck “Mono Red”\nOther reports this year: 1\nReport id: r-1",
            OwnerReports.copyReport(r, now, zone))
    }
}
