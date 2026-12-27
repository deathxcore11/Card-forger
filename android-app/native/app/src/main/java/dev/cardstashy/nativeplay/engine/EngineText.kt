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

    /**
     * Forge's question as a person would ask it. Forge writes "(s)" after every noun it counts and hangs what happens otherwise on the
     * end: "Choose 1 Plains or Island card(s) to reveal (or: enters tapped. )" (filmed in a real match, 26 Dec) reads "Choose a Plains
     * or Island card to reveal. If you don't, it enters tapped." Only for a question that is drawn: what the app counts from a message
     * (TurnClock.discardCount, the mulligan) keeps Forge's own words.
     */
    fun ask(text: String): String {
        val (main, tail) = otherwise(text)
        return listOfNotNull(plurals(main).let { if (tail == null) it else it.trimEnd().trimEnd('.') + if (it.trimEnd().lastOrNull() in listOf('?', '!', ':')) "" else "." }, tail).joinToString(" ")
    }

    /** PlaySpellAbility hangs "(or: …)" or "(If you do: …)" on a cost it asks for: what happens if you don't pay, or if you do. */
    private val OTHERWISE = Regex("\\s*\\((or|if you do):\\s*(.*?)\\s*\\)\\s*$", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))

    /** The question and, apart from it, its "If you don't, …" sentence (null when Forge hung nothing on it). */
    fun otherwise(text: String): Pair<String, String?> {
        val m = OTHERWISE.find(text) ?: return text to null
        val does = plurals(dropIds(m.groupValues[2])).trim().trimEnd('.').trim()
        val main = text.substring(0, m.range.first).trimEnd()
        if (does.isEmpty()) return main to null
        val lead = if (m.groupValues[1].equals("or", ignoreCase = true)) "If you don't" else "If you do"
        // Forge drops the card's own name from its own line ("enters tapped"): the card is the "it".
        return main to if (does[0].isLowerCase()) "$lead, it $does." else "$lead: $does."
    }

    /**
     * Forge's own filter left in its words: "Select target Creature.YouCtrl" (Victimize) is "creature you control", or "creature card in your
     * graveyard" when every card it offers lies there ([inGraveyard]); "chooses a Card.nonCreature+nonLand card" (Duress) is "a noncreature, nonland card".
     */
    fun plainKind(text: String, inGraveyard: Boolean = false): String = FILTER.replace(text) { m ->
        val kind = m.groupValues[1].lowercase(); val more = m.groupValues[2].split('.', '+').filter { it.isNotEmpty() }
        val not = more.filter { it.startsWith("non") }.joinToString(", ") { it.lowercase() }.let { if (it.isEmpty()) "" else "$it " }
        val other = if (more.any { it.startsWith("Other") }) "other " else ""
        // Forge often writes the noun again itself: "Card.nonLand card".
        val card = m.groupValues[3]
        not + other + when {
            inGraveyard -> (if (kind == "card") "card" else "$kind card") + " in your graveyard"
            kind == "card" && card.isNotEmpty() -> "card"
            else -> kind + card
        } + if (!inGraveyard && more.any { it == "YouCtrl" || it == "YouOwn" }) " you control" else ""
    }
    private val FILTER = Regex("\\b(Card|Creature|Permanent|Land|Artifact|Enchantment|Planeswalker|Instant|Sorcery|Battle|Spell|[A-Z][a-z]+(?=\\.(?:You|Opp|Other|non)[A-Z]))((?:\\.[A-Za-z][A-Za-z0-9+]*)+)( cards?\\b)?")

    /** A noun Forge left as "card(s)": one, some or several of it, by the number in front of it. */
    private val COUNTED = Regex("(?:(?<![\\w/+-])(\\d+) ((?:[^\\s().?!:;]+ ){0,16}?))?([A-Za-z][A-Za-z'’-]*)\\((?:s|es)\\)")
    /** What a kind of card is told apart by ("creature you control(s)"): the noun in front of it is the one that is counted. */
    private val WHICH = Regex("^(\\S.*?\\S)( (?:they|you|an opponent|your|that|with|without|among|from|of|other than|named)\\b.*)$")

    fun plurals(text: String): String {
        if ('(' !in text) return text
        return COUNTED.replace(text) { m ->
            val number = m.groupValues[1]; val n = number.toIntOrNull(); val words = m.groupValues[2] + m.groupValues[3]
            val which = WHICH.find(words); val what = which?.groupValues?.get(1) ?: words; val rest = which?.groupValues?.get(2).orEmpty()
            if (n != 1) return@replace (if (number.isEmpty()) "" else "$number ") + kinds(what) + rest // several, or a number Forge did not give
            // "a card", but "up to 1 card", "1 more card" and a bare count that opens the line ("1 land") keep their number.
            val before = text.substring(0, m.range.first).trimEnd()
            if (before.isEmpty() || before.endsWith("up to", ignoreCase = true) || what.startsWith("more ") || what == "time") "1 $what$rest"
            else (if (AN.containsMatchIn(what)) "an " else "a ") + what + rest
        }
    }
    private val AN = Regex("^(?:[aeio]|u(?!ni|s))", RegexOption.IGNORE_CASE)

    /** The kinds a number counts, each in the plural: "creature or planeswalker" is "creatures or planeswalkers", "Plains or Island card" is "Plains or Island cards". */
    private fun kinds(what: String): String {
        val last = what.substringAfterLast(' ')
        val front = what.dropLast(last.length)
        return (if (last.lowercase() in CARD_WORDS) front else Regex("([A-Za-z'’-]+)(?=,| (?:or|and) )").replace(front) { plural(it.value) }) + plural(last)
    }

    private val CARD_WORDS = setOf("card", "permanent", "spell", "counter", "token", "coin", "land")
    private val SAME = setOf("merfolk", "kithkin", "treefolk", "moonfolk", "vedalken", "samurai", "sheep", "fish", "equipment", "plains", "homarid")
    private val ODD = mapOf("elf" to "elves", "dwarf" to "dwarves", "wolf" to "wolves", "werewolf" to "werewolves", "mouse" to "mice", "ox" to "oxen", "thief" to "thieves")
    /** One word in the plural, in the case Forge wrote it. */
    fun plural(word: String): String {
        val low = word.lowercase()
        val p = when {
            low in SAME -> low
            low in ODD -> ODD.getValue(low)
            low.endsWith("y") && low.length > 1 && low[low.length - 2] !in "aeiou" -> low.dropLast(1) + "ies"
            Regex("(?:ss|us|x|ch|sh|z)$").containsMatchIn(low) -> low + "es"
            low.endsWith("s") -> low
            else -> low + "s"
        }
        val shared = p.commonPrefixWith(low).length
        return word.substring(0, shared) + p.substring(shared)
    }

    /**
     * Forge writes what happens to a player by name ("CardStashy scries 2. CardStashy puts one pile into their hand"); with You in that
     * name's place the sentence needs You's grammar: "You scry 2. You put one pile into your hand". And its "a" before a vowel ("a instant or
     * sorcery card") is "an". For Forge's own sentences only (a stack item, a question), never a card's printed rules.
     */
    fun said(text: String): String = AN_A.replace(plainKind(you(text)).replace(LIST) { "${it.groupValues[1]} or ${it.groupValues[2]} card" }
        .replace(REST, "$1 into your $2").replace(COPY, "").replace(Regex("(?<=\\S) {2,}(?=[A-Za-z])"), " ")) { it.groupValues[1] + "n " }
    /** "a creature,land card" (Grisly Salvage), "put the rest graveyard", "Cast Ephemerate (Original) without paying …": Forge's own shorthand. */
    private val LIST = Regex("\\b([a-z]+),([a-z]+) card\\b")
    private val REST = Regex("\\b(puts? the rest) (graveyard|hand|library)\\b")
    private val COPY = Regex(" \\(Original\\)")
    private fun you(text: String): String = YOU_SAID.replace(text) { m ->
        val verb = plainVerb(m.groupValues[1])
        var rest = m.groupValues[2]
        if (verb != m.groupValues[1]) {
            rest = AND_VERB.replace(rest) { v -> v.groupValues[1] + plainVerb(v.groupValues[2]) }.replace(Regex("(?<=[a-z,] )Your\\b"), "your")
            // "their" is yours only while nobody else is in the sentence.
            if (!OTHERS.containsMatchIn(m.value)) rest = rest.replace(Regex("\\btheir\\b"), "your").replace(Regex("\\bthey\\b"), "you")
        }
        "You $verb" + you(rest)
    }.replace(THEY) { m -> if (OTHERS.containsMatchIn(m.value)) m.value else m.groupValues[1] + "You" + m.groupValues[2].replace(Regex("\\btheir\\b"), "your") }
    /** The sentence after one about You goes on about you: "You reveal the top five cards of your library. They may put … into their hand". */
    private val THEY = Regex("(\\bYou [^.\\n]*\\. )They( (?:may |can )?[^.\\n]*)")
    /** "You" and the word after it, with the rest of that sentence. */
    private val YOU_SAID = Regex("\\bYou ([a-z]+)\\b((?:[^.\\n]|\\.(?=\\S))*)")
    private val OTHERS = Regex("\\b(?:players?|opponents?|controllers?|owners?|CPU)\\b")
    /** A second verb of the same You ("and loses 2 life", ", then discards a card"). Only words that are never the noun there. */
    private val AND_VERB = Regex("((?:, | and | then )(?:then )?)(gains|loses|draws|discards|puts|gets|creates|exiles|sacrifices|shuffles|reveals|mills|scries|surveils|returns|adds|becomes|untaps|chooses|searches|takes|pays|casts|plays|investigates|proliferates|looks|has|is)\\b")
    private val AN_A = Regex("\\b([Aa]) (?!(?:one|once|eu|uni|us|utr)[a-z]*\\b)(?=[aeiou])", RegexOption.IGNORE_CASE)
    private fun plainVerb(v: String): String = when {
        v == "is" -> "are"; v == "was" -> "were"; v == "has" -> "have"; v == "does" -> "do"; v == "goes" -> "go"
        v == "always" || !v.endsWith("s") || v.endsWith("ss") || v.endsWith("us") -> v
        v.endsWith("ies") && v.length > 4 -> v.dropLast(3) + "y"
        Regex("(?:ss|sh|ch|x|zz)es$").containsMatchIn(v) -> v.dropLast(2)
        else -> v.dropLast(1)
    }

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
