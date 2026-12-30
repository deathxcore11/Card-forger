package dev.cardstashy.nativeplay

import dev.cardstashy.nativeplay.art.ScryfallGate
import dev.cardstashy.nativeplay.art.ScryfallTraffic
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** No sockets. Two independent OkHttp clients share the same allowance, just as in the app. */
class ScryfallTrafficTest {
    private var clock = 0L
    private var nextStatus = 200
    private var retry: String? = null
    private val starts = mutableListOf<Long>()
    private val pace = ScryfallTraffic({ clock }, { clock += it }, { 0L })

    private fun client() = OkHttpClient.Builder().addInterceptor(pace).addInterceptor { chain ->
        starts += clock
        Response.Builder().request(chain.request()).protocol(Protocol.HTTP_1_1)
            .code(nextStatus).message("Fixture").body("{}".toResponseBody())
            .apply { retry?.let { header("Retry-After", it) } }.build()
    }.build()
    private val search = client()
    private val images = client()

    private fun ask(c: OkHttpClient, path: String, code: Int = 200): String? {
        val url = if (path.startsWith("https:")) path else "https://api.scryfall.com" + path
        return c.newCall(Request.Builder().url(url).build()).execute().use {
            assertEquals(code, it.code)
            it.header("Retry-After")
        }
    }

    @Test fun independentClientsShareTheApiLimitButCdnImagesStayFast() {
        repeat(12) { ask(if (it % 2 == 0) search else images, "/cards/named?exact=Forest") }
        assertTrue(starts.zipWithNext().all { (a, b) -> b - a >= 100 })
        assertTrue(clock > 1000)
        ask(images, "https://cards.scryfall.io/normal/front/example.jpg")
        assertEquals(starts[11], starts[12])
        ask(images, "/cards/collection")
        ask(search, "/cards/search")
        ask(search, "/cards/collection")
        assertTrue(starts.last() - starts[13] >= ScryfallGate.GAP_MS)
    }

    @Test fun aMinuteOfBackoffReturnsImmediatelyAcrossScreensAndDoesNotExtendItself() {
        nextStatus = 429
        assertEquals("60", ask(search, "/cards/search", 429))
        nextStatus = 200
        assertEquals("60", ask(images, "/cards/collection", 429))
        assertEquals(0L, clock)
        ask(images, "https://cards.scryfall.io/normal/front/example.jpg")
        clock = 59_999L
        assertEquals("1", ask(search, "/cards/named", 429))
        assertEquals(2, starts.size)
        clock++
        ask(images, "/cards/collection")
        assertEquals(listOf(0L, 0L, 60_000L), starts)
    }

    @Test fun aRetryAfterHttpDateAndAFractionalDelayAreRoundedUpForBothCallers() {
        nextStatus = 429
        retry = "Thu, 1 Jan 1970 00:02:00 GMT"
        assertEquals("120", ask(images, "/cards/collection", 429))
        clock = 119_100L
        assertEquals("1", ask(search, "/sets", 429))
        assertEquals(1, starts.size)
        clock = 120_000L
        retry = "1.5"
        assertEquals("2", ask(search, "/sets", 429))
        assertEquals(2, starts.size)
        nextStatus = 200
        clock += 1499L
        ask(images, "/cards/named", 429)
        clock++
        ask(images, "/cards/named")
        assertEquals(3, starts.size)
    }
}
