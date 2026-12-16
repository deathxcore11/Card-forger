package dev.cardstashy.nativeplay.ui

import android.content.Context
import android.webkit.WebResourceResponse

/**
 * Duel Summoner ships inside the app as the real web game, unchanged: the builder's finished folder (the project's
 * duel-summoner/app-web: page, code, models, boards and the sounds it plays), packed into assets/ds at build time
 * (scripts/prepare-assets.sh; none of it is in the repository). Like Lost Memories ([LostMemoriesPack]) the web view is
 * answered from the app at its own address, so the game needs no network and its saves stay in that address's storage.
 */
object DuelSummonerPack {
    const val PAGE = "https://${LostMemoriesPack.HOST}/ds/index.html"
    private const val ROOT = "ds/"

    fun isOurs(url: android.net.Uri) = url.scheme == "https" && url.host == LostMemoriesPack.HOST && url.path?.startsWith("/ds/") == true

    private fun mime(path: String) = when (path.substringAfterLast('.').lowercase()) {
        "glb" -> "model/gltf-binary"; "gltf" -> "model/gltf+json"; "bin" -> "application/octet-stream"; "wav" -> "audio/wav"
        "m4a" -> "audio/mp4"; "opus" -> "audio/ogg"; "ttf" -> "font/ttf"; "otf" -> "font/otf"; "woff" -> "font/woff"
        else -> LostMemoriesPack.mime(path) }

    /** The app's answer for [url], or null when it is not the game's address. A path the pack does not hold gets a plain 404. */
    fun serve(context: Context, url: android.net.Uri): WebResourceResponse? {
        if (!isOurs(url)) return null
        val path = url.path!!.removePrefix("/ds/").ifEmpty { "index.html" }
        if (path.contains("..")) return notFound()
        val body = runCatching { context.assets.open(ROOT + path) }.getOrNull() ?: return notFound()
        val m = mime(path)
        return WebResourceResponse(m, if (m.startsWith("text/") || m.endsWith("json")) "utf-8" else null, body)
            .apply { responseHeaders = mapOf("Cache-Control" to "no-cache", "Access-Control-Allow-Origin" to "https://${LostMemoriesPack.HOST}") }
    }
    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())

    /** True when this build carries the game. */
    fun packed(context: Context) = runCatching { context.assets.open(ROOT + "index.html").close() }.isSuccess
    /** The hub card's picture, when the game brought one. */
    fun hasHub(context: Context) = runCatching { context.assets.open(ROOT + "hub.webp").close() }.isSuccess
}
