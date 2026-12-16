package dev.cardstashy.nativeplay.ui

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.produceState
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import coil3.toBitmap
import dev.cardstashy.nativeplay.art.CardArt
import kotlinx.coroutines.async
import kotlinx.coroutines.delay

/**
 * The real booster's web photo (pack-preview.js packArtUrl, served by the worker from TCGplayer), the pack's picture wherever no
 * photo ships with the app (Randall 15-16 Dec: the photo is "the good one", the drawn wrapper "a place holder"). One pack, one
 * picture: bundled photo, then this photo, then the drawn wrapper, then a stand-in; Home, the opener, the torn pack and the Play
 * tiles pick in that order.
 */
object BoosterPhotos {
    private sealed interface Got
    private object None : Got
    private class Pic(val image: ImageBitmap) : Got
    private val got = android.util.LruCache<String, Got>(64)

    /** pack-preview.js packArtUrl: the worker's photo of [game]'s booster for the set. */
    fun url(game: String, code: String, name: String): String {
        val c = code.lowercase()
        val q = listOfNotNull(c.takeIf { Regex("^[a-z0-9]{1,8}$").matches(it) }?.let { "code=$it" }, name.takeIf { it.isNotBlank() }?.let { "name=" + java.net.URLEncoder.encode(it.take(120), "UTF-8").replace("+", "%20").replace("*", "%2A") })
        return "https://cardstashy.com/img/pack/$game.jpg" + (if (q.isEmpty()) "" else "?" + q.joinToString("&"))
    }

    /**
     * The pack's photo addresses: the engine's own (pack-preview.js packArtSources, the pictures of the pack itself) for a
     * Yu-Gi-Oh! or Pokémon pack, else the address built here. Every opener asks, the set page's Open Pack simulator too
     * (Randall 16 Dec, 0.4.124: the simulator still tore the drawn pack, because the photo was asked for only outside it).
     */
    fun of(p: PackResult): List<String> = p.look?.sources?.filter { "/img/pack/" in it }?.takeIf { it.isNotEmpty() } ?: listOf(url(p.game.id, p.set, p.name))

    /**
     * pack-preview.js trimPackArt: when all four corners share one studio colour, crop to the rows and columns where more than 2 %
     * of the pixels differ from it (the same thresholds); a crop under 30 % or over 94 % of the picture leaves it as it is.
     */
    internal fun trim(src: Bitmap): Bitmap {
        val k = minOf(1f, 320f / maxOf(src.width, src.height)); val w = maxOf(1, Math.round(src.width * k)); val h = maxOf(1, Math.round(src.height * k))
        val s = Bitmap.createScaledBitmap(src.copy(Bitmap.Config.ARGB_8888, false), w, h, true)
        val px = IntArray(w * h).also { s.getPixels(it, 0, w, 0, 0, w, h) }
        fun rgb(p: Int) = intArrayOf((p shr 16) and 255, (p shr 8) and 255, p and 255)
        val bg = listOf(px[0], px[w - 1], px[(h - 1) * w], px[h * w - 1]).map(::rgb)
        val ref = (0..2).map { n -> bg.sumOf { it[n] } / 4.0 }
        if (bg.any { b -> (0..2).sumOf { Math.abs(b[it] - ref[it]) } > 36 }) return src
        fun fg(i: Int, j: Int): Boolean { val p = px[j * w + i]; val c = rgb(p); return (p ushr 24) > 24 && (0..2).sumOf { Math.abs(c[it] - ref[it]) } > 48 }
        fun busy(n: Int, col: Boolean): Boolean { val len = if (col) h else w; var hits = 0; for (m in 0 until len) if (if (col) fg(n, m) else fg(m, n)) hits++; return hits > len * .02 }
        var l = 0; var r = w - 1; var t = 0; var b = h - 1
        while (l < r && !busy(l, true)) l++; while (r > l && !busy(r, true)) r--; while (t < b && !busy(t, false)) t++; while (b > t && !busy(b, false)) b--
        val cw = r - l + 1; val ch = b - t + 1
        if (cw < w * .3 || ch < h * .3 || cw.toLong() * ch > w * h * .94) return src
        val sx = src.width.toFloat() / w; val sy = src.height.toFloat() / h
        return Bitmap.createBitmap(src, Math.round(l * sx), Math.round(t * sy), minOf(src.width - Math.round(l * sx), Math.round(cw * sx)), minOf(src.height - Math.round(t * sy), Math.round(ch * sy)))
    }

    /**
     * Draws the first of [urls] that loads, trimmed, and returns true; returns false once none loads (the caller then draws
     * the drawn wrapper). While the photo loads the pack's place stays empty for up to 2.5 s, as on the site, never a blank
     * pack that turns into the photo.
     */
    @Composable
    fun Draw(urls: List<String>, modifier: Modifier): Boolean {
        if (urls.isEmpty() || HomeTest.noPictures) return false
        val ctx = LocalContext.current
        val key = urls.joinToString("|")
        val state = produceState<Any?>(got.get(key) ?: Loading, key) {
            if (value !== Loading) return@produceState
            val job = async {
                var found: Got = None
                for (u in urls) {
                    val pic = (homeArt(u) as? ImageBitmap) ?: runCatching {
                        val r = coil3.request.ImageRequest.Builder(ctx).data(u).size(coil3.size.Size.ORIGINAL).build()
                        (CardArt.loader.execute(r) as? coil3.request.SuccessResult)?.image?.toBitmap()?.let { trim(it).asImageBitmap() }
                    }.getOrNull()
                    if (pic != null) { found = Pic(pic); break }
                }
                found.also { got.put(key, it) }
            }
            // After 2.5 s the drawn wrapper shows while the photo keeps loading.
            val waited = async { delay(2500); if (value === Loading) value = Slow }
            value = job.await(); waited.cancel()
        }.value
        return when (state) {
            Loading -> { Box(modifier); true }
            is Pic -> { Box(modifier) { Image(state.image, null, Modifier.matchParentSize(), contentScale = ContentScale.Fit) }; true }
            else -> false
        }
    }
    private object Loading
    private object Slow
}
