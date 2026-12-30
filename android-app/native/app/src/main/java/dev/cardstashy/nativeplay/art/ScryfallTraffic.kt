package dev.cardstashy.nativeplay.art

import java.io.InterruptedIOException
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.concurrent.TimeUnit
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Protocol
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody

/**
 * The match, search, scanner, image resolver and deck builder each have a client. Pace the actual API
 * requests together so two active screens cannot consume the same allowance. CDN art is separate.
 * https://scryfall.com/docs/api/rate-limits
 */
internal class ScryfallTraffic(
    private val now: () -> Long = { System.nanoTime() / 1_000_000L },
    private val sleep: (Long) -> Unit = { Thread.sleep(it) },
    private val wallTime: () -> Long = System::currentTimeMillis,
) : Interceptor {
    companion object {
        val shared = ScryfallTraffic()
        const val API_HOST = "api.scryfall.com"
        const val BUSY = """{"object":"error","code":"rate_limited","status":429,"details":"The card database is busy. Try again shortly."}"""
        private const val GAP_MS = 125L
        private const val DEFAULT_PAUSE_MS = 60_000L
    }

    private var nextRequest = Long.MIN_VALUE
    private var nextCollection = Long.MIN_VALUE
    private var pausedUntil = Long.MIN_VALUE

    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        if (request.url.host != API_HOST) return chain.proceed(request)
        val retry = reserve(request.url.encodedPath) { chain.call().isCanceled() }
        if (retry != null) return Response.Builder().request(request).protocol(Protocol.HTTP_1_1)
            .code(429).message("Too Many Requests").header("Retry-After", retry)
            .body(BUSY.toResponseBody("application/json".toMediaType())).build()
        val response = chain.proceed(request)
        if (response.code != 429) return response
        return response.newBuilder().header("Retry-After", pause(response.header("Retry-After"))).build()
    }

    /** On an I/O thread. Null reserves a turn, otherwise return Retry-After immediately. */
    fun reserve(path: String, cancelled: () -> Boolean = { false }): String? {
        val collection = path.trimEnd('/') == "/cards/collection"
        while (true) {
            if (cancelled()) throw InterruptedIOException("Card lookup cancelled")
            val wait = synchronized(this) {
                val t = now()
                if (pausedUntil > t) return seconds(pausedUntil - t)
                val slot = if (collection) maxOf(nextRequest, nextCollection) else nextRequest
                if (slot > t) slot - t else {
                    nextRequest = t + GAP_MS
                    if (collection) nextCollection = t + ScryfallGate.GAP_MS
                    0L
                }
            }
            if (wait <= 0) return null
            try {
                // Never hold the lock across a wait or a request. In-flight calls may extend the pause.
                sleep(minOf(wait, GAP_MS))
            } catch (e: InterruptedException) {
                Thread.currentThread().interrupt()
                throw InterruptedIOException("Card lookup interrupted").apply { initCause(e) }
            }
        }

    }

    /** A real 429 from any one of the clients applies to the other ones too. */
    fun pause(retryAfter: String?): String {
        val pause = retryDelay(retryAfter?.trim())
        val remaining = synchronized(this) {
            val t = now()
            pausedUntil = maxOf(pausedUntil, t + pause)
            pausedUntil - t
        }
        // Both the native and the script clients consume seconds. Supply the fallback on missing headers too.
        return seconds(remaining)
    }

    private fun seconds(ms: Long) = ((ms + 999) / 1000).toString()

    private fun retryDelay(value: String?): Long {
        if (value.isNullOrBlank()) return DEFAULT_PAUSE_MS
        val seconds = value.toDoubleOrNull()?.takeIf { it.isFinite() && it >= 0 }
        val millis = if (seconds != null) kotlin.math.ceil(seconds * 1000).toLong() else {
            runCatching { ZonedDateTime.parse(value, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant().toEpochMilli() - wallTime() }
                .getOrNull() ?: return DEFAULT_PAUSE_MS
        }
        return millis.coerceIn(1000L, TimeUnit.DAYS.toMillis(365))
    }
}
