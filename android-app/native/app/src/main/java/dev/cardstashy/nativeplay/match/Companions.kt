package dev.cardstashy.nativeplay.match

import com.google.gson.JsonArray
import com.google.gson.JsonObject

/**
 * The engine's match setup cannot use a companion yet and refuses the whole deck for one in its sideboard
 * ("opponent:companion_sideboard_setup_not_supported"). On 26 Dec 47 of the 114 Vintage tournament lists had one, so Quick Play stopped
 * before it began, for the CPU's deck as well as for yours. The match is played without it: the card is left out of the sideboard Forge
 * is handed, as if its player had not revealed it, and the table says so when the deck is yours. The saved deck is never touched.
 */
internal object Companions {
    /** Every card with the companion ability (CompanionsTest reads the engine's own cards). */
    val NAMES = setOf("Gyruda, Doom of Depths", "Jegantha, the Wellspring", "Kaheera, the Orphanguard", "Keruga, the Macrosage", "Lurrus of the Dream-Den",
        "Lutri, the Spellchaser", "Obosh, the Preypiercer", "Umori, the Collector", "Yorion, Sky Nomad", "Zirda, the Dawnwaker")
    private val known = NAMES.associateBy { it.lowercase() }

    private fun of(row: com.google.gson.JsonElement): String? =
        (if (row.isJsonPrimitive) row.asString else (row as? JsonObject)?.get("name")?.takeIf { it.isJsonPrimitive }?.asString)?.let { known[EngineNames.name(it).lowercase()] }

    /** The companion in a deck's sideboard, or the one it names; null when it has none. */
    fun of(deck: JsonObject): String? = (deck.get("side") as? JsonArray)?.firstNotNullOfOrNull(::of)
        ?: deck.get("companion")?.takeIf { it.isJsonPrimitive && it.asString.isNotBlank() }?.let { EngineNames.name(it.asString) }

    /** The deck without it: a copy, or the same deck when it has none. */
    fun without(deck: JsonObject): JsonObject = if (of(deck) == null) deck else deck.deepCopy().apply {
        remove("companion")
        (get("side") as? JsonArray)?.let { side -> add("side", JsonArray().apply { side.filter { of(it) == null }.forEach { add(it) } }) }
    }

    /** What the table says as a match with your companion opens; null when your deck has none. */
    fun line(deck: JsonObject): String? = of(deck)?.let { "$it stays in your sideboard. Companions can’t be used yet." }
}
