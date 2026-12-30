package dev.cardstashy.nativeplay

import android.net.Uri
import android.webkit.WebResourceResponse
import dev.cardstashy.nativeplay.art.CardWebClient
import dev.cardstashy.nativeplay.art.ScryfallGate
import dev.cardstashy.nativeplay.art.ScryfallTraffic
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class CardWebClientTest {
    private var clock = 0L
    private val pace = ScryfallTraffic({ clock }, { clock += it })
    private val browser = CardWebClient(pace)
    private val collection = Uri.parse("https://api.scryfall.com/cards/collection")
    private val art = Uri.parse("https://cards.scryfall.io/normal/front/example.jpg")
    private var hits = 0

    private fun native(status: Int = 200): Int {
        val client = OkHttpClient.Builder().addInterceptor(pace).addInterceptor { call ->
            hits++
            Response.Builder().request(call.request()).protocol(Protocol.HTTP_1_1)
                .code(status).message("Fixture").body("{}".toResponseBody()).build()
        }.build()
        return client.newCall(Request.Builder().url(collection.toString()).build()).execute().use { it.code }
    }

    @Test fun normalWebCallsKeepTheirOwnTransportButShareTheNativeClock() {
        assertNull(browser.intercept(collection))
        assertEquals(200, native())
        assertEquals(ScryfallGate.GAP_MS, clock)
        assertNull(browser.intercept(art))
        assertEquals(ScryfallGate.GAP_MS, clock)
        assertNull(browser.intercept(collection))
        assertEquals(ScryfallGate.GAP_MS * 2, clock)
    }

    @Test fun nativePauseIsReadableByTheBuilderAndDoesNotGrowFromRepeatedAttempts() {
        assertEquals(429, native(429))
        clock += 59_995
        val res = requireNotNull(browser.intercept(collection))
        assertEquals(429, res.statusCode)
        assertEquals("1", res.responseHeaders["Retry-After"])
        assertEquals("https://cardstashy.com", res.responseHeaders["Access-Control-Allow-Origin"])
        assertEquals("Retry-After", res.responseHeaders["Access-Control-Expose-Headers"])
        browser.record(collection, res)
        clock += 5
        assertNull(browser.intercept(collection))
        assertEquals(60_000L, clock)
        assertEquals(1, hits)
    }

    @Test fun aWebLimitStopsNativeRequestsAndDoesNotBlockLocalAssets() {
        val res = WebResourceResponse("application/json", "utf-8", 429, "Busy", mapOf("retry-after" to "3"), "{}".byteInputStream())
        browser.record(art, res)
        assertEquals(200, native())
        browser.record(collection, res)
        clock = 2999
        assertEquals(429, native())
        assertEquals(1, hits)
        val scripts = object : CardWebClient(pace) {
            override fun bundled(path: String) = WebResourceResponse("application/javascript", "utf-8", path.byteInputStream())
        }
        val script = scripts.intercept(Uri.parse("https://cardstashy.com/__native/scan-web.js"))
        assertEquals("/__native/scan-web.js", script?.data?.bufferedReader()?.readText())
        clock++
        assertEquals(200, native())
        assertEquals(2, hits)
    }
}
