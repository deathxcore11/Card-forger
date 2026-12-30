package dev.cardstashy.nativeplay

import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import java.io.File
import java.time.LocalDate
import java.time.ZoneId
import java.util.zip.GZIPInputStream
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import okio.Buffer

/** Small public API snapshots. Only the input is saved. Every screen and score still comes from the app. */
internal object SavedInputs {
    fun progress(): JsonObject = JsonParser.parseString(requireNotNull(javaClass.getResource("/progress-state.json")).readText()).asJsonObject

    fun read(name: String): JsonElement {
        val stream = requireNotNull(javaClass.getResourceAsStream("/$name.json.gz")) { "Missing input $name" }
        return GZIPInputStream(stream).bufferedReader().use { JsonParser.parseReader(it) }
    }

    /** Scryfall fields for the exact printing ids in data/play-starters/precons.json. The Standard rows also
     * carry the oracle ids from the bundled format rules, used by the deck editor’s sample Trunk. */
    fun starterPrintings(decks: List<JsonObject>): List<JsonObject> {
        val cards = read("play-decks/starter-printings").asJsonArray.map { it.asJsonObject }.associateBy { it["id"].asString }
        return decks.flatMap { it["rows"].asJsonArray.map { r -> r.asJsonObject["id"].asString } }.distinct().map { cards.getValue(it) }
    }

    private fun repo(path: String) = File(System.getProperty("repoRoot"), path).readText()

    private fun Request.json(): JsonObject {
        val buffer = Buffer()
        requireNotNull(body).writeTo(buffer)
        return JsonParser.parseString(buffer.readUtf8()).asJsonObject
    }

    private fun Request.reply(text: String, code: Int = 200): Response = Response.Builder()
        .request(this).protocol(Protocol.HTTP_1_1).code(code).message("Saved response")
        .body(text.toResponseBody("application/json".toMediaType())).build()

    /** A missing snapshot acts like an unavailable service. Never fill a gap with the current day's data. */
    private fun offline(resolve: (Request) -> String?) = OkHttpClient.Builder().addInterceptor { chain ->
        val req = chain.request()
        val body = resolve(req)
        req.reply(body ?: "{}", if (body == null) 503 else 200)
    }.build()

    private fun checkCardHeaders(req: Request) {
        check(req.header("Accept")?.contains("application/json") == true)
        check(req.header("User-Agent")?.startsWith("CardStashyNative/") == true)
    }

    /** Tournament lists and card facts already used by the site's Power suite. */
    fun powerBench() = fixture("power-bench").getAsJsonObject("mtg")

    fun fixture(name: String): JsonObject {
        val input = File(System.getProperty("repoRoot"), "test-fixtures/$name.json.gz").inputStream()
        return GZIPInputStream(input).bufferedReader().use { JsonParser.parseReader(it).asJsonObject }
    }

    fun standardField(bench: JsonObject): OkHttpClient = offline { req ->
        val url = req.url
        if (url.host == "cardstashy.com" && url.encodedPath == "/api/meta/mtg" && url.queryParameter("format") == "Standard")
            bench.getAsJsonObject("meta")["Standard"].toString()
        else null
    }

    /** A local service for Commander. The index selects real names by query, borrowing their facts
     * from the site's two card pools. No builds, scores, or legality results are precomputed. */
    fun commander(): OkHttpClient {
        val picks = read("collection/commander-pool").asJsonObject
        val names = picks.getAsJsonObject("search")
        val cards = (fixture("random-build-pools-2026-11-17").getAsJsonArray("cards").toList() +
            powerBench().getAsJsonObject("cards").entrySet().map { it.value }).associateBy { it.asJsonObject["name"].asString }
        return OkHttpClient.Builder().addInterceptor { chain ->
            val req = chain.request()
            val url = req.url
            if (url.host != "api.scryfall.com") return@addInterceptor req.reply("{}", 404)
            checkCardHeaders(req)
            val q = url.queryParameter("q").orEmpty()
            val result = when (url.encodedPath) {
                "/cards/random" -> {
                    check("f:commander" in q && "is:commander" in q)
                    cards.getValue(picks["seed"].asString)
                }
                "/cards/named" -> cards[url.queryParameter("exact") ?: url.queryParameter("fuzzy")]
                "/cards/search" -> names[q]?.asJsonArray?.let { hits ->
                    JsonObject().apply {
                        addProperty("object", "list"); addProperty("has_more", false); addProperty("total_cards", hits.size())
                        add("data", com.google.gson.JsonArray().apply { hits.forEach { add(cards.getValue(it.asString)) } })
                    }
                }
                else -> null
            }
            if (result != null) req.reply(result.toString()) else req.reply("""{"details":"No match in the saved pool."}""", 404)
        }.build()
    }

    fun vintage(): OkHttpClient {
        val data = read("quick-play/vintage").asJsonObject
        val cards = data.getAsJsonArray("cards").associateBy { it.asJsonObject["name"].asString.substringBefore(" // ") }
        val tags = repo("mtg-tags.json")
        return offline { req ->
            val url = req.url
            when {
                url.host == "cardstashy.com" && url.encodedPath == "/mtg-tags.json" -> tags
                url.host == "cardstashy.com" && url.queryParameter("format") == "Vintage" -> when (url.encodedPath) {
                    "/api/meta/mtg" -> data["meta"].toString()
                    "/api/meta/curation" -> data["curation"].toString()
                    else -> null
                }
                url.host == "api.scryfall.com" && url.encodedPath == "/cards/collection" -> {
                    checkCardHeaders(req)
                    val ids = req.json().getAsJsonArray("identifiers")
                    check(ids.size() in 1..75)
                    val rows = ids.map { cards.getValue(it.asJsonObject["name"].asString) }
                    """{"object":"list","data":$rows,"not_found":[]}"""
                }
                else -> null
            }
        }
    }

    /** Recorded Magic results, including page two, the random card, rules and both empty search fallbacks. */
    fun magicLookups(): OkHttpClient {
        val routes = read("collection/magic-lookups").asJsonObject
        return OkHttpClient.Builder().addInterceptor { chain ->
            val req = chain.request()
            val entry = routes.getAsJsonObject(req.url.toString()) ?: return@addInterceptor req.reply("{}", 503)
            checkCardHeaders(req)
            if (entry.has("body")) check(req.json() == entry["body"])
            req.reply(entry["value"].toString(), entry["code"].asInt)
        }.build()
    }

    fun packSets(fullIndex: Boolean = false): OkHttpClient {
        val routes = read("collection/pack-sets").asJsonObject
        if (fullIndex) for ((url, index) in read("collection/set-catalogue").asJsonObject.entrySet()) routes.add(url, index)
        return offline { routes[it.url.toString()]?.toString() }
    }

    fun dailyPack(onCollection: () -> Unit): OkHttpClient {
        val routes = read("collection/daily-pack").asJsonObject
        val booster = repo("data/mtg-boosters/blb.json")
        // Keep the card choices fixed but let the real New York rollover check run.
        val zone = ZoneId.of("America/New_York")
        val today = LocalDate.now(zone)
        for (game in listOf("mtg", "ptcg", "ygo")) {
            val daily = routes.getAsJsonObject("https://cardstashy.com/api/daily-card?game=$game")
            daily.addProperty("date", today.toString())
            daily.addProperty("nextResetAt", today.plusDays(1).atStartOfDay(zone).toInstant().toString())
        }
        return offline { req ->
            val url = req.url.toString()
            if (url == "https://api.scryfall.com/cards/collection") {
                checkCardHeaders(req)
                val ids = req.json().getAsJsonArray("identifiers").map { it.asJsonObject["id"].asString }.toSet()
                check(ids == routes.getAsJsonObject(url).getAsJsonArray("data").map { it.asJsonObject["id"].asString }.toSet())
                onCollection()
            }
            if (url == "https://cardstashy.com/data/mtg-boosters/blb.json") booster else routes.get(url)?.toString()
        }
    }

    /** Intercept only the requested MTG article. Leave other search and navigation paths alone. */
    fun wiki(title: String, answer: () -> String) = OkHttpClient.Builder().callTimeout(20, java.util.concurrent.TimeUnit.SECONDS).addInterceptor { chain ->
        val req = chain.request()
        if (req.url.host == "cardstashy.com" && req.url.encodedPath == "/api/reference/wiki" && req.method == "POST") {
            val query = req.json()
            if (query["mode"]?.asString == "article" && query["game"]?.asString == "mtg" && query["title"]?.asString == title)
                return@addInterceptor req.reply(answer())
        }
        chain.proceed(req)
    }.build()

    const val UNAVAILABLE = """{"game":"mtg","mode":"article","status":"unavailable"}"""
    const val BRUVAC = """{"game":"mtg","mode":"article","status":"available","article":{
        "title":"Bruvac","source":{"game":"mtg","title":"Bruvac","url":"https://mtg.wiki/page/Bruvac","providerName":"MTG Wiki"},"lead":[{"type":"paragraph","content":[{"type":"text","text":"Bruvac the Grandiloquent"}]}],
        "sections":[],"images":[]}}"""

    // The Winner row from test-answer-run.mjs. The app extracts the fact from the table.
    const val WORLDS = """{"game":"mtg","mode":"article","status":"available","article":{
        "title":"1999 World Championships","source":{"game":"mtg","title":"1999 World Championships","url":"https://mtg.wiki/page/1999_World_Championships","providerName":"MTG Wiki"},"lead":[{"type":"paragraph","content":[{"type":"text","text":"1999 World Championships"}]},
        {"type":"table","infobox":true,"rows":[{"cells":[
          {"header":true,"content":[{"type":"text","text":"Winner"}],"colspan":1,"rowspan":1},
          {"header":false,"content":[{"type":"text","text":"DEU flag Kai Budde USA flag United States (team)"}],"colspan":1,"rowspan":1}
        ]}]}],"sections":[],"images":[]}}"""
}
