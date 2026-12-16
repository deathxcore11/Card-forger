package dev.cardstashy.nativeplay.ui

import android.content.Context
import android.webkit.WebResourceResponse

/**
 * Lost Memories ships inside the app as the real game, unchanged: the web build's page, its console-art pack, card sheets, fonts and
 * sound, packed into assets/lm at build time (scripts/prepare-assets.sh, from the project's lost-memories/web folder; the art is never
 * in the repository). The in-app web view answers every request for it from the app, at its own address, so it needs no network,
 * and the game's saves (localStorage) stay in that address's storage.
 */
object LostMemoriesPack {
    const val HOST = "appassets.androidplatform.net"
    const val PAGE = "https://$HOST/lm/index.html"
    private const val ROOT = "lm/"

    fun isOurs(url: android.net.Uri) = url.scheme == "https" && url.host == HOST && url.path?.startsWith("/lm/") == true

    internal fun mime(path: String) = when (path.substringAfterLast('.').lowercase()) {
        "html" -> "text/html"; "js", "mjs" -> "text/javascript"; "css" -> "text/css"; "json" -> "application/json"
        "webp" -> "image/webp"; "png" -> "image/png"; "jpg", "jpeg" -> "image/jpeg"; "svg" -> "image/svg+xml"
        "ogg" -> "audio/ogg"; "mp3" -> "audio/mpeg"; "woff2" -> "font/woff2"; "wasm" -> "application/wasm"; "txt" -> "text/plain"
        else -> "application/octet-stream" }

    /** The app's answer for [url], or null when it is not the game's address. A path the pack does not hold gets a plain 404. */
    fun serve(context: Context, url: android.net.Uri): WebResourceResponse? {
        if (!isOurs(url)) return null
        val path = url.path!!.removePrefix("/lm/").ifEmpty { "index.html" }
        if (path.contains("..")) return notFound()
        val body = runCatching { context.assets.open(ROOT + path) }.getOrNull() ?: return notFound()
        return WebResourceResponse(mime(path), if (mime(path).startsWith("text/") || path.endsWith(".json")) "utf-8" else null, body)
            .apply { responseHeaders = mapOf("Cache-Control" to "no-cache", "Access-Control-Allow-Origin" to "https://$HOST") }
    }
    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())

    /** True when this build carries the game (a build made without the art has no assets/lm). */
    fun packed(context: Context) = runCatching { context.assets.open(ROOT + "index.html").close() }.isSuccess

    /**
     * The phone's Back inside the game. On one screen the page has no Back key of its own (Escape is a pad key only in its two-screen
     * mode), so Back presses the page's own close or back plaque when one shows: a card or rule being read, the Codex, a tab, a
     * sub-screen's Back. The answer is "closed", or "none" when nothing was open (the caller then asks for a second Back to leave).
     */
    const val BACK_JS = """(function(){var v=function(b){return b&&!b.disabled&&b.offsetParent!==null&&b.getClientRects().length>0};
var s=['[data-a="closeinspect"]','[data-a="cxclose"]','[data-a="closeov"]','[data-a="tab:"]','[data-a="home"]'];
for(var i=0;i<s.length;i++){var l=document.querySelectorAll(s[i]);for(var j=l.length-1;j>=0;j--)if(v(l[j])){l[j].click();return 'closed'}}
return 'none'})()"""
}
