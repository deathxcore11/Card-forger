package dev.cardstashy.nativeplay.ui

import android.content.Context
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.play.CardFacts
import dev.cardstashy.nativeplay.play.Decks
import dev.cardstashy.nativeplay.play.TableDecks

/**
 * The decks Play home's stage turns through (Randall, 26 Dec: "it rotates the decks you have available"). Yours first, the one worked on
 * last at the front and the ones Quick Play can start before the ones still missing cards; then the free Commander decks, which always
 * play. The same lists, locks and covers as the lobby (TableDecks, coverOf), so the home and the lobby never disagree.
 * Reading a big Trunk and every deck takes a while, so it is built off the main thread.
 */
internal object StageDecks {
    fun isFree(d: TableDecks.Deck) = d.id.startsWith("free:")

    /** [worked]: the ids of the decks last worked on, newest first. */
    fun order(all: List<TableDecks.Deck>, worked: List<String>): List<TableDecks.Deck> {
        val own = all.filter { !isFree(it) && it.count > 0 && it.format in LIVE_FORMATS }
        val recent = (worked.mapNotNull { id -> own.firstOrNull { it.id == id } } + own).distinctBy { it.id }
        return recent.filter { it.unlocked } + recent.filterNot { it.unlocked } + all.filter(::isFree)
    }

    private fun JsonObject.s(k: String) = get(k)?.takeIf { it.isJsonPrimitive }?.asString.orEmpty()
    /** Each card's name and the printing this deck shows of it, in list order. */
    private fun rows(raw: JsonObject) = (raw.get("cards") as? JsonArray)?.mapNotNull { it as? JsonObject }?.map { r -> r.s("name") to Decks.scryfallImage(r.s("printingId").ifBlank { r.s("id") }) }.orEmpty().filter { it.first.isNotBlank() }

    /**
     * The whole cards a deck's fan shows (their pictures): its commander, or the cover the player picked, then up to four of its strongest,
     * legends first, by mana value. [picked]: printings chosen for this deck already (the free decks' own list).
     */
    fun fan(raw: JsonObject, picked: List<String>, fact: (String) -> CardFacts.Fact?): List<String> {
        val rows = rows(raw); val art = rows.toMap()
        fun picture(name: String): String? = art[name]?.ifBlank { null } ?: fact(name)?.i?.ifBlank { null }
        val cover = (raw.get("coverCard") as? JsonObject)?.s("image")?.takeIf { "/art_crop/" in it }?.replace("/art_crop/", "/normal/")
        val lead = raw.s("commander").ifBlank { null }?.let(::picture) ?: cover
        fun weight(name: String): Double { val f = fact(name) ?: return .5
            val kind = when { "Land" in f.t -> return -1.0; "Legendary" in f.t && ("Creature" in f.t || "Planeswalker" in f.t) -> 3; "Creature" in f.t || "Planeswalker" in f.t -> 2; else -> 1 }
            return kind * 100 + f.m }
        val rest = picked.map { Decks.scryfallImage(it) }.ifEmpty { rows.map { it.first }.distinct().filterNot { Decks.isBasicLand(it) || it == raw.s("commander") }
            .map { it to weight(it) }.filter { it.second >= 0 }.sortedByDescending { it.second }.mapNotNull { picture(it.first) } }
        return (listOfNotNull(lead) + rest).filter { it.isNotBlank() }.distinct().take(5)
    }

    /** One deck as the stage shows it. */
    fun home(d: TableDecks.Deck, owned: Map<String, Int>, picked: List<String>, fact: (String) -> CardFacts.Fact?): HomeDeck {
        val h = homeDeckOf(d.raw.let { if (it.s("format") == d.format && it.s("id") == d.id) it else it.deepCopy().apply { addProperty("id", d.id); addProperty("format", d.format) } })
        val fan = fan(d.raw, picked, fact)
        // A free deck names its exact printings, so its art is there before any card has been looked up.
        val cover = (if (isFree(d)) null else h.cover) ?: fan.firstOrNull()?.takeIf { "/normal/" in it }?.replace("/normal/", "/art_crop/") ?: h.cover
        return h.copy(cover = cover, fan = fan, free = isFree(d), missing = if (d.unlocked) 0 else Decks.shortfall(d.cards.filter { it.board == null || it.board == "main" }, owned).total.coerceAtLeast(1))
    }

    @Volatile private var fans: Map<String, List<String>>? = null
    /** The free decks' fans (data/free-deck-fans.json): four printings each, beside the commander. */
    private fun fans(c: Context): Map<String, List<String>> = fans ?: runCatching { c.assets.open("play/free-deck-fans.json").bufferedReader().use { JsonParser.parseReader(it).asJsonObject } }.getOrNull()
        ?.entrySet()?.associate { (k, v) -> "free:$k" to v.asJsonArray.map { it.asString } }.orEmpty().also { fans = it }

    /** The names whose facts the first decks' covers and fans need. */
    fun names(decks: List<TableDecks.Deck>): List<String> = decks.filterNot(::isFree).take(10).flatMap { d -> listOf(d.commander) + d.cards.take(16).map { it.name } }.filter { it.isNotBlank() }.distinct()

    class Built(val raw: List<TableDecks.Deck>, val decks: List<HomeDeck>)
    fun build(c: Context, state: JsonObject?, workspace: JsonObject?, free: List<TableDecks.Deck>): Built {
        val all = TableDecks.list(state, dev.cardstashy.nativeplay.account.Decks.parse(workspace), { CardFacts.byName(it)?.t.orEmpty() }, free)
        val owned = Decks.ownedByName(state); val picks = fans(c)
        val raw = order(all, Opening.worked(workspace))
        return Built(raw, raw.map { home(it, owned, picks[it.id].orEmpty(), CardFacts::byName) })
    }
}
