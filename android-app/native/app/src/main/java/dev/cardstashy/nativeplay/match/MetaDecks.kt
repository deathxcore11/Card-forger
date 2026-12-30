package dev.cardstashy.nativeplay.match

import android.content.Context
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Http
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

/**
 * The CPU's list for Quick Play: a random tournament list in your deck's format, from the same
 * site route the web's Meta source reads (/api/meta/mtg). Kept on disk for a day so a second
 * match never waits on it. Quick Play is random on purpose and never a copy of your own list.
 */
object MetaDecks {
    private const val SITE = "https://cardstashy.com"
    private const val DAY = 24 * 3600 * 1000L

    private fun routeFormat(format: String) = if (format == "Commander") "EDH" else format
    private fun file(context: Context, format: String) = File(context.filesDir, "meta-${routeFormat(format)}.json")

    /** Tournament lists for a format as Forge-ready decks (commanders first, as play-deck-sources.js). */
    fun parse(body: JsonObject, format: String): List<JsonObject> = (body.getAsJsonArray("decks") ?: JsonArray()).mapNotNull { e ->
        val d = e as? JsonObject ?: return@mapNotNull null
        val key = d.get("key")?.asString ?: return@mapNotNull null
        val main = d.getAsJsonArray("main") ?: return@mapNotNull null
        val commanders = d.getAsJsonArray("commanders") ?: JsonArray()
        if (main.size() == 0) return@mapNotNull null
        JsonObject().apply {
            addProperty("schema", 1); addProperty("id", "play-meta:$key"); addProperty("name", d.get("name")?.asString ?: "Tournament list")
            addProperty("format", format); addProperty("key", key)
            // The lobby's detail line (play-deck-sources.js): place · event · date.
            for (k in listOf("place", "event", "date", "player")) d.get(k)?.takeIf { it.isJsonPrimitive }?.let { add(k, it) }
            commanders.firstOrNull()?.let { c -> (c as? JsonObject)?.get("name")?.asString?.let { addProperty("commander", it) } }
            // Two commanders (partners): the site hands Forge both. With only the first, every card in the other's colors is illegal and the match is refused.
            if (commanders.size() > 1) add("commanders", commanders)
            add("cards", JsonArray().apply { commanders.forEach { add(it) }; main.forEach { add(it) } })
            add("side", d.getAsJsonArray("side") ?: JsonArray())
        }
    }

    /** Quick Play has just requested these lists. Never repeat an unavailable network call on its critical path. */
    internal fun cached(context: Context, format: String): List<JsonObject> = try {
        parse(JsonParser.parseString(file(context, format).readText()).asJsonObject, format)
    } catch (_: Exception) { emptyList() }

    suspend fun lists(context: Context, format: String): List<JsonObject> = withContext(Dispatchers.IO) {
        val f = file(context, format)
        fun fromDisk() = try { parse(JsonParser.parseString(f.readText()).asJsonObject, format) } catch (_: Exception) { emptyList() }
        if (f.isFile && System.currentTimeMillis() - f.lastModified() < DAY) fromDisk().takeIf { it.isNotEmpty() }?.let { return@withContext it }
        try {
            val body = Http.call("GET", "$SITE/api/meta/mtg?format=${java.net.URLEncoder.encode(routeFormat(format), "UTF-8")}&days=30", timeoutMs = 5000)?.asJsonObject
            if (body != null && body.has("decks")) { f.writeText(body.toString()); parse(body, format) } else fromDisk()
        } catch (_: Exception) { fromDisk() }
    }

    /** The Meta source's status line, as A.playLoadSource: the list's source and when it was fetched. */
    fun sourceLine(context: Context, format: String): String = try {
        val b = JsonParser.parseString(file(context, format).readText()).asJsonObject
        listOf(b.get("source"), b.get("fetchedAt")).mapNotNull { it?.takeIf { e -> e.isJsonPrimitive }?.asString }.filter { it.isNotBlank() }.joinToString(" · ")
    } catch (_: Exception) { "" }

    /** A random list that is not your own card list; null when the format has none. */
    fun pick(lists: List<JsonObject>, yours: JsonObject): JsonObject? {
        fun key(d: JsonObject) = (d.getAsJsonArray("cards") ?: JsonArray()).mapNotNull { r -> (r as? JsonObject)?.let { it.get("name")?.asString?.lowercase() + "x" + (it.get("qty")?.asInt ?: 0) } }.sorted()
        val own = key(yours)
        return lists.filter { key(it) != own }.randomOrNull()
    }
}
