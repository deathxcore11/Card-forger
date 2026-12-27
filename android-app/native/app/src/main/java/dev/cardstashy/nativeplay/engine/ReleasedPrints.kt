package dev.cardstashy.nativeplay.engine

import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser

/**
 * Forge refuses a whole deck when one row names a printing that is not out yet ("human:rules_data_print_unreleased_as_of:Swamp"), even
 * though the card has been legal for years: the free deck Sultai Arisen could not start a match, for you or the CPU, because its lands named
 * a set due in April 2027, and a deck built with a card from a spoiled set would do the same. The match is started again with that set's
 * printings left out of the input, so Forge uses one that is out; the table still draws the deck's own pictures.
 */
internal object ReleasedPrints {
    private val WHY = Regex("(?:^|:)rules_data_print_(?:unreleased_as_of|release_unverified):(.+)$")
    private val PRINT = setOf("set", "setCode", "set_code", "edition", "collectorNumber", "collector_number", "number", "printingId", "scryfallId", "id")
    /** How often a match is started again: each time may name a card of another set. */
    const val TRIES = 4

    /** The input to start again with, or null when [state] is no such refusal or nothing more can be left out. */
    fun without(input: String, state: String): String? {
        if ("rules_data_print_" !in state) return null
        val s = runCatching { JsonParser.parseString(state).asJsonObject }.getOrNull() ?: return null
        if (s.get("status")?.takeIf { it.isJsonPrimitive }?.asString != "failed") return null
        val said = (s.get("initialization") as? JsonObject)?.get("errors") as? JsonArray ?: return null
        val cards = said.mapNotNull { e -> e.takeIf { it.isJsonPrimitive }?.asString?.let { WHY.find(it) }?.groupValues?.get(1)?.trim()?.lowercase() }.toSet()
        if (cards.isEmpty()) return null
        val root = runCatching { JsonParser.parseString(input).asJsonObject }.getOrNull() ?: return null
        val match = root.get("input") as? JsonObject ?: root
        val decks = listOf("humanDeck", "opponentDeck").mapNotNull { match.get(it) as? JsonObject } + ((match.get("extraOpponents") as? JsonArray)?.mapNotNull { (it as? JsonObject)?.get("deck") as? JsonObject } ?: emptyList())
        val rows = decks.flatMap { d -> listOf("cards", "side", "commanders").flatMap { k -> (d.get(k) as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList() } }
        fun JsonObject.text(k: String) = get(k)?.takeIf { it.isJsonPrimitive }?.asString?.trim()?.lowercase().orEmpty()
        fun set(r: JsonObject) = r.text("set").ifEmpty { r.text("setCode") }.ifEmpty { r.text("set_code") }
        val sets = rows.filter { it.text("name") in cards }.map(::set).filter { it.isNotEmpty() }.toSet()
        val out = rows.filter { r -> (r.text("name") in cards || set(r) in sets) && r.keySet().any { it in PRINT } }
        if (out.isEmpty()) return null
        out.forEach { r -> PRINT.forEach { r.remove(it) } }
        return root.toString()
    }
}
