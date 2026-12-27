package dev.cardstashy.nativeplay.match

import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.engine.Notice

/**
 * Forge's own lines in the table's words (native-panel.mjs noticeNode): why it refused your blocks, what the CPU chose. Found by whole
 * test matches on 26 Dec: "Block with 1" against a creature with menace did nothing and said nothing, because the app never read them.
 */
internal object Notices {
    private val FEW = Regex("^(.+?) cannot be blocked with \\d+ creatures? you['\u2019]ve assigned\\.?$", RegexOption.IGNORE_CASE)
    private val MUST = Regex("^(.+?) must still block (.+?)\\.?$", RegexOption.IGNORE_CASE)
    private val MUST_ANY = Regex("^(.+?) must block (?:each combat|an attacker)\\b.*$", RegexOption.IGNORE_CASE)
    private val CHOSE = Regex("\\b(?:picked|chose|chooses|named|names)\\s+(.+?)\\.?$", RegexOption.IGNORE_CASE)

    fun line(n: Notice, st: MatchState): String {
        FEW.find(n.text)?.let { m ->
            val name = m.groupValues[1].trim(); val c = st.players.flatMap { it.battlefield }.firstOrNull { it.attacking && it.name == name }
            val menace = c != null && (c.keywords.any { it.startsWith("Menace", true) } || Regex("\\bmenace\\b", RegexOption.IGNORE_CASE).containsMatchIn(c.text))
            return if (menace) "$name has menace. Block it with two or more creatures, or not at all." else "$name needs more blockers, or none."
        }
        MUST.find(n.text)?.let { return "${it.groupValues[1].trim()} has to block ${it.groupValues[2].trim()}." }
        MUST_ANY.find(n.text)?.let { return "${it.groupValues[1].trim()} has to block this turn." }
        val said = if (Regex("\\bCPU\\b").containsMatchIn(n.text)) CHOSE.find(n.text)?.let { "CPU chose ${it.groupValues[1].trim()}" } ?: n.text else n.text
        return if (n.title.isBlank() || n.title.equals("Forge", true) || said.contains(n.title, true)) said else "${n.title}: $said"
    }
}
