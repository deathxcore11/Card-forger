package dev.cardstashy.nativeplay.art

import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.InterruptedIOException

/** API calls from the builder and scanner use Chromium. Leave their requests and POST bodies with
 * Chromium, sharing the native pacing on shouldInterceptRequest's background thread only. */
internal open class CardWebClient(private val traffic: ScryfallTraffic = ScryfallTraffic.shared) : WebViewClient() {
    final override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest) = intercept(req.url)

    open fun bundled(path: String): WebResourceResponse? = null

    internal fun intercept(url: Uri): WebResourceResponse? {
        if (url.host == "cardstashy.com") return bundled(url.path.orEmpty())
        if (url.host != ScryfallTraffic.API_HOST) return null
        val retry = try {
            traffic.reserve(url.path.orEmpty()) ?: return null
        } catch (_: InterruptedIOException) {
            return WebResourceResponse("application/json", "utf-8", 503, "Interrupted", emptyMap(), "{}".byteInputStream())
        }
        val headers = mapOf(
            "Access-Control-Allow-Origin" to "https://cardstashy.com",
            "Access-Control-Expose-Headers" to "Retry-After",
            "Cache-Control" to "no-store",
            "Retry-After" to retry,
            "X-CardStashy-Local" to "1",
        )
        return WebResourceResponse("application/json", "utf-8", 429, "Too Many Requests", headers, ScryfallTraffic.BUSY.byteInputStream())
    }

    final override fun onReceivedHttpError(view: WebView, req: WebResourceRequest, res: WebResourceResponse) {
        record(req.url, res)
    }

    internal fun record(url: Uri, res: WebResourceResponse) {
        if (url.host != ScryfallTraffic.API_HOST || res.statusCode != 429) return
        fun header(name: String) = res.responseHeaders?.entries?.firstOrNull { it.key.equals(name, ignoreCase = true) }?.value
        if (header("X-CardStashy-Local") == null) traffic.pause(header("Retry-After"))
    }
}
