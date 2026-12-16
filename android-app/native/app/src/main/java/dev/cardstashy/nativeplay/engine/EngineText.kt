package dev.cardstashy.nativeplay.engine

/**
 * Randall's 28 Nov screenshots: Forge's own bookkeeping reached the table as card words ("Remembered: Quantum Riddler (102)") and
 * as names ("Warped Quantum Riddler (102)"). Forge's CardView.getText adds these lines to a card's rules for its own debugging;
 * the player only ever reads the card. Everything here is a pure function of what Forge sent, so it is tested on Forge's real text
 * (WarpLookTest).
 */
object EngineText {
    /** Forge's object ids after a name: " (102)". No printed card name or rules line holds a number alone in brackets. */
    private val ID = Regex("\\s*\\(\\d+\\)(?=[\\s,.:;!?)\\]'’]|$)")
    fun dropIds(s: String): String = s.replace(ID, "")

    /** "Remembered:" and the names under it, up to an empty line or the end (CardView: "\r\nRemembered: \r\n" then the objects). */
    private val REMEMBERED = Regex("(?:^|\\n)[ \\t]*Remembered:[ \\t]*\\n?((?:[ \\t]*\\S[^\\n]*(?:\\n|$))*)")

    /** The names Forge listed as remembered, ids off ("Quantum Riddler"). */
    fun remembered(text: String): List<String> {
        val block = REMEMBERED.find(text.replace("\r", ""))?.groupValues?.get(1) ?: return emptyList()
        return block.split('\n', ',').map { dropIds(it).trim().trimEnd('.') }.filter { it.isNotEmpty() }
    }

    /** A card's rules as a player reads them: Forge's debug lines worded plainly or gone, ids off, no empty runs. */
    fun rules(text: String): String {
        var t = text.replace("\r", "")
        val linked = remembered(t)
        t = t.replace(REMEMBERED, "\n")
        t = t.replace(Regex("(?m)^[ \\t]*Non ability features:[ \\t]*$\\n?"), "")
            .replace(Regex("\\[Chosen direction:\\s*([^\\]]*)\\]"), "Chosen direction: $1")
            .replace(Regex("\\[Chosen value:\\s*([^\\]]*)\\]"), "Chosen: $1")
            .replace(Regex("(?m)^Paired With:\\s*"), "Paired with ")
            .replace(Regex("(?m)^Cloned by:\\s*"), "Copied by ")
            .replace(Regex("(?m)^Merged Cards:\\s*"), "Merged with ")
        t = dropIds(t)
        if (linked.isNotEmpty()) t = t.trimEnd() + "\n\nLinked: " + linked.joinToString(", ")
        return t.replace(Regex("[ \\t]+\\n"), "\n").replace(Regex("\\n{3,}"), "\n\n").trim()
    }

    /** An object Forge keeps in the command zone for a rule, not a card: its type says Effect, or its name carries an id, or it remembers a card. */
    fun isEffect(rawName: String, rawType: String, rawText: String): Boolean =
        Regex("\\bEffect\\b").containsMatchIn(rawType) || Regex("\\(\\d+\\)").containsMatchIn(rawName) || rawText.contains("Remembered:")

    private val OWN_EFFECT = Regex("^(.+?)\\s*\\(\\d+\\)'s Effect$")

    /** The card an effect came from, whose picture and name the table shows: the card it remembers, else the name inside its own. */
    fun effectSource(rawName: String, rawText: String): String {
        remembered(rawText).singleOrNull()?.let { return it }
        OWN_EFFECT.find(rawName.trim())?.let { return it.groupValues[1].trim() }
        val plain = dropIds(rawName).trim()
        return if (rawName.trim().startsWith("Warped ")) plain.removePrefix("Warped ").trim() else plain
    }

    /** What the effect is, for the type line: a warp ("Warped X", Forge's warp keyword) or a plain effect. */
    fun effectType(rawName: String): String = if (rawName.trim().startsWith("Warped ")) "Warp effect" else "Effect"

    /** An effect's rule alone: "You may cast the card." with the card it remembers named ("You may cast Quantum Riddler."). */
    fun effectRules(rawText: String): String {
        val names = remembered(rawText)
        var t = rawText.replace("\r", "").replace(REMEMBERED, "\n")
        if (names.size == 1) t = t.replace(Regex("\\bthe card\\b"), names[0]).replace(Regex("\\bThe card\\b"), names[0])
        return rules(t)
    }
}
