package dev.cardstashy.nativeplay.ui

import dev.cardstashy.nativeplay.engine.EngineText
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.match.TurnClock

/**
 * What the table asks, in a person's words and always with the card that asks it (studio/standards.md U3). Forge's own lines, printed from
 * real matches on 26 Dec (QuestionProbe): "Discard 1 card(s)" under "Burglar Rat (67)", which the table read as "Discard down to 7"; a bare
 * "Do you want to pay 2 life?" for a Hallowed Fountain, which it did not say at all; "Select land to sacrifice (1 left)".
 *
 * Nothing is guessed: who asks is the card Forge names, the item it is resolving, or the one card in your hand whose own text says so; what
 * it wants is Forge's line, or the one clause of the card's own text that the line is about.
 */
internal object AskWords {
    private fun lines(st: MatchState) = st.message.lines().map { it.trim() }.filter { it.isNotEmpty() && !Regex("^(Priority|Turn|Phase|Stack):").containsMatchIn(it) }

    /** "Burglar Rat (67)", "Triggered by: Pilgrim's Eye (40)", "Mana Leak (99) - Counter …": the card, by Forge's own id behind its name. */
    private val HEAD = Regex("^(?:Triggered by: |Cumulative upkeep for )?([^\\[(]{2,80}?) \\((\\d+)\\)(?:$| -(?: .*)?$)")

    /** The name of the card that asks, or null when nothing on the board says it. */
    fun who(st: MatchState): String? {
        lines(st).firstNotNullOfOrNull { HEAD.find(it) }?.let { return it.groupValues[1].trim() }
        lifeLand(st)?.let { return it.first }
        return st.stack.firstOrNull()?.source?.name?.takeIf { it.isNotBlank() }
    }

    /** [who], then the question, "Burglar Rat: discard a card". The name stands once: a question that already says it goes alone. */
    fun named(who: String?, ask: String): String = if (who == null || ask.contains(who, ignoreCase = true)) ask else "$who: ${small(ask)}"

    /** Its first letter small, unless the word is a sign or an abbreviation ("+1: …", "X damage"). */
    private fun small(s: String) = if (s.length > 1 && s[0].isUpperCase() && !s[1].isUpperCase() && s[1] != ' ') s[0].lowercase() + s.drop(1) else s
    private fun big(s: String) = s.replaceFirstChar { it.uppercase() }
    private fun one(what: String) = (if (Regex("^(?:[aeio]|u(?!ni|s))", RegexOption.IGNORE_CASE).containsMatchIn(what)) "an " else "a ") + what
    private fun some(n: Int, what: String) = if (n == 1) one(what) else EngineText.plurals("$n $what(s)")

    // ---- A yes or no (InputConfirm) ----

    /** A yes/no: [line] with its asker, and what its two buttons say when "Yes" and "No" can say more. */
    data class Confirm(val who: String?, val ask: String, val then: String?, val yes: String?, val no: String?) {
        val line get() = listOfNotNull(named(who, ask), then).joinToString(" ")
    }

    /** Forge's plain yes/no, asked with no prompt. The opening hand and a one-card scry or surveil have their own views. */
    fun confirm(st: MatchState): Confirm? {
        val input = st.inputType ?: return null
        if (st.prompt != null || !input.startsWith("InputConfirm") || input == "InputConfirmMulligan" || ScryOne.kind(st) != null) return null
        val all = lines(st)
        val raw = all.lastOrNull { '?' in it } ?: all.lastOrNull { !HEAD.matches(it) } ?: return null
        val who = who(st)
        val (main, tail) = EngineText.otherwise(raw)
        var ask = EngineText.dropIds(EngineText.plurals(main)).trim().replace(Regex("^\\[[^\\]]{1,30}]\\s*"), "")
        var then = tail; var yes: String? = null; var no: String? = null
        if (Regex("^Use triggered ability of ", RegexOption.IGNORE_CASE).containsMatchIn(ask)) ask = may(st, who)?.let { big(it) + "?" } ?: "Use its ability?"
        else {
            ask = big(ask.replace(Regex("^(?:Do|Would) you (?:want|like) to ", RegexOption.IGNORE_CASE), ""))
            if (ask.equals("Shuffle the library?", ignoreCase = true)) ask = "Shuffle your library?"
        }
        Regex("^Pay (\\d+) life\\?$").find(ask)?.let { m ->
            yes = "Pay ${m.groupValues[1]} life"
            if (then == null) then = lifeLand(st)?.second
            no = if (then?.contains("enters tapped") == true) "Enter tapped" else "Don't pay"
        }
        // A ward's 3 life, a ward's discard: what happens if you say no is on the card that asks.
        if (then == null) Regex("^(Pay|Discard|Sacrifice|Exile|Return|Tap|Mill|Reveal)\\b.*\\?$").find(ask)?.let { m -> tax(st)?.orElse?.takeIf { it.isNotEmpty() }?.let { ask = ask.dropLast(1) + " or $it"; if (no == null) no = "Don't ${m.groupValues[1].lowercase()}" } }
        return Confirm(who, ask, then, yes, no)
    }

    /** What a "you may" on top of the stack offers, from the ability's own words: "search your library for a basic land card". */
    private fun may(st: MatchState, who: String?): String? {
        val top = st.stack.firstOrNull()?.takeIf { who == null || it.source?.name == who } ?: return null
        val does = Regex("\\byou may ([^.]+)", RegexOption.IGNORE_CASE).find(top.text)?.groupValues?.get(1)?.trim() ?: return null
        return EngineText.dropIds(if (does.length > MAY_MAX && ", " in does) does.substringBefore(", ") else does).trim().takeIf { it.length in 4..ASK_TEXT_MAX }
    }
    private const val MAY_MAX = 56

    /**
     * "Do you want to pay 2 life?" as a land comes in (Hallowed Fountain): Forge names no card and puts nothing on the stack. It is the land you
     * just played, or the only card in your hand whose text offers that life: its name, and its own "If you don't, it enters tapped."
     */
    private fun lifeLand(st: MatchState): Pair<String, String?>? {
        if (st.inputType?.startsWith("InputConfirm") != true || st.stack.isNotEmpty()) return null
        val life = Regex("^Do you want to pay (\\d+) life\\?", RegexOption.IGNORE_CASE).find(lines(st).singleOrNull() ?: return null)?.groupValues?.get(1) ?: return null
        val offers = Regex("you may pay $life life\\.\\s*(If you don['’]t,[^.]+\\.)?", RegexOption.IGNORE_CASE)
        val could = (st.me.hand + st.me.battlefield.takeLast(1)).filter { it.isLand && offers.containsMatchIn(it.text) }.distinctBy { it.name }
        val land = could.firstOrNull { it.id == played } ?: could.singleOrNull() ?: st.me.hand.firstOrNull { it.id == played && it.isLand && offers.containsMatchIn(it.text) } ?: return null
        return land.name to offers.find(land.text)?.groupValues?.get(1)?.takeIf { it.isNotBlank() }
    }
    /** The card you last played from your hand, by Forge's id (MatchController.card): which of two shock lands is asking. */
    @Volatile var played: Int? = null

    // ---- A discard ----

    /**
     * A discard that is not your hand size at cleanup: the card that asks and how many. Null for the cleanup discard ("… to bring your hand
     * down to the maximum of 7 cards"), which keeps "Discard down to 7". On the 26 Dec film a Burglar Rat's one card read "Discard down to 7".
     */
    fun discard(st: MatchState): String? {
        val n = TurnClock.discardCount(st) ?: return null
        if (cleanup(st)) return null
        val said = TurnClock.question(st)
        val (main, tail) = EngineText.otherwise(said)
        val less = Regex("unless you discard (?:an? )?(.+?)\\.?$", RegexOption.IGNORE_CASE).find(main)?.groupValues?.get(1)?.let { " or just one ${it.removeSuffix(" card")}" }.orEmpty()
        val left = if (st.selection.chosenCards.isNotEmpty()) "$n more ${if (n == 1) "card" else "cards"}" else some(n, "card")
        return listOfNotNull(named(who(st), "Discard $left$less") + if (tail != null) "." else "", tail).joinToString(" ")
    }
    fun cleanup(st: MatchState): Boolean = Regex("maximum of \\d+", RegexOption.IGNORE_CASE).containsMatchIn(st.message)

    // ---- Cards to pick (InputSelectCardsFromList, InputSelectEntitiesFromList) ----

    /** What Forge wants picked, with its asker: "Harrow: choose a land to sacrifice". [raw] is Forge's own line. */
    fun pick(st: MatchState, raw: String): String {
        val sel = st.selection; val who = who(st)
        val (line, tail) = EngineText.otherwise(raw.trim())
        val tap = !Pad.connected.value && onePick(st) && sel.cards.all { st.card(it)?.zone == "Battlefield" }
        val verb = if (tap) "Tap" else "Choose"
        val count = when { sel.min == sel.max -> sel.max; else -> null }
        // The legend rule: "You have multiple legendary permanents named "X" in play." / "Choose the one to stay on battlefield (the rest …)".
        Regex("legendary permanents named [\"“]([^\"”]+)[\"”]", RegexOption.IGNORE_CASE).find(st.message)?.let { return "Only one ${it.groupValues[1]} can stay. $verb the one to keep" }
        if (Regex("legend(ary)? rule|same name|choose .* to keep|keep one", RegexOption.IGNORE_CASE).containsMatchIn(line)) return "Two legendary permanents share a name. $verb the one to keep."
        var ask = EngineText.dropIds(line).trimEnd('.', ' ')
        val left = Regex("^(?:Select|Choose) (?:(\\d+) )?(.+?) to ([a-z][a-z ]*?) \\((\\d+) left\\)$", RegexOption.IGNORE_CASE).find(ask)
        val counted = Regex("^(?:Select|Choose) (\\d+) (.+?)(?:\\((?:s|es)\\))? to ([a-z][a-z ]*?)$", RegexOption.IGNORE_CASE).find(ask)
        val bare = Regex("^(?:Select|Choose) (?:a card|(?:up to )?\\d+ cards?|(?:some )?cards)( from your hand)?$", RegexOption.IGNORE_CASE).find(ask)
        val ends = Regex("^(?:Select|Choose) cards to ([a-z][a-z ]*?)$", RegexOption.IGNORE_CASE).find(ask)
        val action = (left ?: counted)?.groupValues?.get(3)?.trim()
        ask = when {
            left != null || counted != null -> {
                val m = (left ?: counted)!!; val n = (if (left != null) m.groupValues[4] else m.groupValues[1]).toInt()
                // The table already lights the cards that qualify: "creature or planeswalker they control with the highest mana value" is the kind.
                val what = m.groupValues[2].replace(Regex("\\s+(?:(?:they|you) control|with|among|that|from)\\b.*$", RegexOption.IGNORE_CASE), "").trim().ifEmpty { "card" }
                // An offer you may turn down is what it does ("Reveal a Plains or Island card"), an order is a pick ("Tap a creature to sacrifice").
                if (tail != null && st.buttons.cancelEnabled) "${big(action!!)} ${some(n, what)}" else "$verb ${some(n, what)} to $action"
            }
            bare != null -> clause(st) ?: "$verb ${count?.let { some(it, "card") } ?: range(sel.min, sel.max, "card")}${bare.groupValues[1].lowercase()}"
            ends != null -> "$verb ${range(sel.min, sel.max, "card")} to ${ends.groupValues[1]}"
            else -> EngineText.plurals(ask).replace(Regex("^Select\\b", RegexOption.IGNORE_CASE), verb)
        }
        if (ask.isBlank() || ask == "-") ask = "$verb a card on the table"
        val done = sel.chosenCards.size + sel.chosenPlayers.size
        val count2 = if (sel.max > 1 && done > 0) " · $done of ${sel.max}" else ""
        return listOfNotNull(named(who, ask) + count2 + if (tail != null) "." else "", tail).joinToString(" ")
    }

    private fun range(min: Int, max: Int, what: String) = when { max <= 0 -> "cards"; min == max -> some(max, what); min == 0 -> "up to ${if (max == 1) "1 $what" else some(max, what)}"; else -> "$min to ${some(max, what)}" }

    /**
     * "Select a card from your hand" says nothing of why. The asking card does: the one clause of its text about your hand ("put two cards from
     * your hand on top of your library in any order", Brainstorm; "put a land card from your hand onto the battlefield", Growth Spiral).
     */
    private fun clause(st: MatchState): String? {
        val said = lines(st).firstOrNull { it.startsWith("- ") && it.length > 4 }?.drop(2)
        val text = said ?: st.stack.firstOrNull()?.source?.takeIf { s -> who(st).let { it == null || it == s.name } }?.text ?: return null
        val about = text.split(Regex("(?<=[.])\\s+|\\n|, then |; ")).map { it.trim().trimEnd('.') }.filter { Regex("\\bfrom your hand\\b", RegexOption.IGNORE_CASE).containsMatchIn(it) && !it.contains(':') }
        return about.singleOrNull()?.replace(Regex("^(?:(?:When|Whenever|At the beginning)\\b[^,]*, )?you may ", RegexOption.IGNORE_CASE), "")?.takeIf { it.length <= ASK_TEXT_MAX }?.let(::big)
    }

    /** A question for the middle of the table, never a plate over the hand cards that answer it (mobile table M1): a yes or no, a cost, life for Phyrexian mana, or cards of your hand to pick. */
    fun onTheLine(st: MatchState): Boolean = confirm(st) != null || taxLine(st) != null || Affordability.lifePay(st) != null || st.prompt == null && st.inputType?.startsWith("InputPayMana") != true && st.inputType != "InputPassPriority" &&
        st.selection.cards.isNotEmpty() && st.me.hand.any { it.id in st.selection.cards }

    /** The second button on an offer you may turn down: "Don't reveal" for "… to reveal (or: enters tapped. )", not a bare Cancel. */
    fun turnDown(st: MatchState): String? {
        if (st.prompt != null || !st.buttons.cancelEnabled || st.inputType !in setOf("InputSelectCardsFromList", "InputSelectEntitiesFromList")) return null
        val raw = lines(st).lastOrNull { Regex("^(?:Select|Choose)\\b", RegexOption.IGNORE_CASE).containsMatchIn(it) } ?: return null
        if (EngineText.otherwise(raw).second == null) return null
        return Regex(" to ([a-z]+)(?: |$)").find(EngineText.otherwise(raw).first.trimEnd('.'))?.groupValues?.get(1)?.let { "Don't $it" }
    }

    // ---- Paying for what a card asks ----

    /**
     * The card on top of the stack asks you to pay, or else: the other side's Mana Leak, Rhystic Study or ward, or your own echo, cumulative
     * upkeep or pact ([mine]). [orElse] is what happens if you don't, from its own words, empty when they don't say. Your own "you may pay {1}.
     * If you do, …" is no such cost: it is null.
     */
    data class Tax(val name: String, val orElse: String, val mine: Boolean = false)
    fun tax(st: MatchState): Tax? {
        if (st.prompt != null) return null
        val paying = st.inputType?.startsWith("InputPayMana") == true
        if (!paying && st.inputType?.startsWith("InputConfirm") != true) return null
        val top = st.stack.firstOrNull() ?: return null; val src = top.source ?: return null
        if (paying && src.id != st.payment?.forCard) return null
        val mine = top.controller == st.viewer
        val them = st.players.firstOrNull { it.id == top.controller }?.name?.takeIf { it.isNotBlank() } ?: "CPU"
        // A ward or a counterspell is about your spell or ability under it.
        val under = st.stack.drop(1).firstOrNull { it.controller == st.viewer }?.source?.name
        val does = orElse(src.name, EngineText.dropIds(top.text).removePrefix(src.name).trim().removePrefix("-").trim(), mine, them, under)
        return if (mine && does.isEmpty()) null else Tax(src.name, does, mine)
    }

    private const val PAYER = "that (?:player|opponent)|the (?:player|opponent)|target (?:player|opponent)|any (?:player|opponent)|an opponent|(?:each|defending) (?:player|opponent)|(?:its|their) (?:controller|owner)|(?:that|the) [a-z ]{2,24}['’]s controller|they|he or she|you"
    private val UNLESS = Regex("([^.]{3,}?) unless (?:$PAYER) (?:pays?|discards?|sacrifices?|exiles?|gets?|reveals?|returns?|taps?|mills?|puts?) ", RegexOption.IGNORE_CASE)
    private val IF_NOT = Regex("\\bpays?\\b[^.]*\\. If (?:$PAYER) (?:don['’]t|doesn['’]t|do not|does not|can['’]t)(?: pay| do)?(?: so)?, ([^.]{3,})", RegexOption.IGNORE_CASE)
    private val WHEN = Regex("^(?:When|Whenever|At the (?:beginning|end))\\b", RegexOption.IGNORE_CASE)
    private val VERBS = "counter|draw|create|sacrifice|destroy|exile|return|put|tap|untap|gain|lose|discard|mill|deal|search|reveal|scry|surveil|shuffle|look|copy|prevent|remove|add|attach|choose|double|cast|play|proliferate|investigate|transform|flip|regenerate|goad|fight|manifest|have|get|take|win|skip|turn"
    private val STARTS = Regex("^(?:$VERBS)s?\\b|^(?:you|they|it|that|this|those|these|target|each|all|the|its|their)\\b", RegexOption.IGNORE_CASE)

    /**
     * What a card does if nobody pays, said to the one who is asked: "CPU may draw a card" (Rhystic Study), "Lava Coil is countered" (ward), "you
     * lose the game" (Summoner's Pact), "sacrifice it" (echo). [name] is the card itself, "it" from then on; [mine]: it is your card; [them] the other
     * player's name; [under] your spell under it. Read on every printed card with such a line (about 620, 26 Dec; TaxWordsTest holds one of each
     * kind); one it can't put into a few words says nothing.
     */
    fun orElse(name: String, text: String, mine: Boolean, them: String, under: String?): String {
        val flat = listOf(name, name.substringBefore(",")).distinct().filter { it.length > 2 }.fold(text.replace(Regex("\\s+"), " ")) { t, n -> t.replace(Regex("(?<![A-Za-z])${Regex.escape(n)}(?![A-Za-z])"), "it") }
            .replace(Regex("\\bthis (?:creature|permanent|enchantment|artifact|land|token|spell)\\b", RegexOption.IGNORE_CASE), "it").trim()
        return UNLESS.find(flat)?.let { worded(it.groupValues[1], mine, them, under) }?.takeIf { it.isNotEmpty() } ?: IF_NOT.find(flat)?.let { worded(it.groupValues[1], mine, them, under) }.orEmpty()
    }
    private fun worded(clause: String, mine: Boolean, them: String, under: String?): String {
        // Not the cost in front of it ("{T}: Counter …"), not the reminder's bracket, not when it happens ("Whenever an opponent casts a spell, …").
        var c = clause.trim().substringAfterLast(": ").substringAfterLast(" (").substringAfterLast('"').removePrefix("(").replace(Regex("^(?:[•+] ?)?(?:\\{[^}]*}\\s*)*(?:— )?(?:[A-Z][A-Za-z' ]{1,24} — )?"), "").trim()
        if (WHEN.containsMatchIn(c) || c.startsWith("if ", true) || c.startsWith("for each", true)) {
            val parts = c.split(", "); val at = (1 until parts.size).firstOrNull { STARTS.containsMatchIn(parts[it].removePrefix("then ")) } ?: return ""
            c = parts.drop(at).joinToString(", ") }
        c = c.substringAfterLast(", then ").replace(Regex("^[Tt]hen "), "").trim()
        val low = small(c)
        Regex("^counter (.+)$").find(low)?.let { m -> val what = m.groupValues[1]
            return short(if (Regex("^(?:target|that|it|the|this|up to|one or more)\\b", RegexOption.IGNORE_CASE).containsMatchIn(what)) "${under ?: "it"} is countered" else "$what is countered") }
        val you = Regex("^(?:$PAYER) (.+)$", RegexOption.IGNORE_CASE).find(low) ?: Regex("^((?:$VERBS)(?:s|es)\\b.*)$").find(low)
        val said = when {
            low.startsWith("you ") -> if (mine) low else "$them " + third(low.drop(4)).let(::theirs)
            you != null -> "you " + EngineText.said("You ${you.groupValues[1]}").removePrefix("You ").replace(Regex("\\battack you\\b"), "attack").let(::yours)
            Regex("^(?:$VERBS)\\b").containsMatchIn(low) -> if (mine) low else "$them " + theirs(third(low))
            else -> if (mine) low else theirs(low)
        }
        return short(said)
    }
    private fun short(s: String) = s.trim().takeIf { it.length <= ELSE_MAX } ?: ""
    private const val ELSE_MAX = 64
    /** "draw a card" of someone else: "draws a card"; "may draw a card" stays, and a second verb follows the first. */
    private fun third(s: String): String {
        if (Regex("^(?:may|can|must)\\b").containsMatchIn(s)) return s
        fun of(v: String) = when { v == "have" -> "has"; v == "do" -> "does"; v == "are" -> "is"; Regex("(?:s|x|ch|sh|z|o)$").containsMatchIn(v) -> v + "es"; Regex("[^aeiou]y$").containsMatchIn(v) -> v.dropLast(1) + "ies"; else -> v + "s" }
        val first = s.substringBefore(' ')
        return of(first) + s.drop(first.length).replace(Regex("( and | then )(?=(?:$VERBS)\\b)([a-z]+)")) { it.groupValues[1] + of(it.groupValues[2]) }
    }
    /** The other side's own words, told to you: its "you" and "your" are theirs, "that player" is you. */
    private fun theirs(s: String) = s.replace(Regex("\\byour\\b"), "their").replace(Regex("\\bthat (?:player|opponent)['’]s\\b"), "your").replace(Regex("\\b(?:that|the) (?:player|opponent)\\b(?! or)"), "you")
    private fun yours(s: String) = s.replace(Regex("\\btheir\\b"), "your").replace(Regex("\\bthey control\\b"), "you control")

    /** "Pay additional cost to declare Grizzly Bears (48) an attacker" (Propaganda), "Pay cost to declare X (12) a blocker.": your creature's name, and whether it attacks. */
    data class Fee(val name: String, val attacks: Boolean)
    fun fee(st: MatchState): Fee? {
        if (st.prompt != null || st.inputType?.startsWith("InputPayMana") != true) return null
        return lines(st).firstNotNullOfOrNull { FEE.find(it) }?.let { Fee(it.groupValues[1].trim(), it.groupValues[2] == "n attacker") }
    }
    private val FEE = Regex("^Pay (?:additional )?cost to declare (.{2,80}?)(?: \\(\\d+\\))? a(n attacker| blocker)\\.?$", RegexOption.IGNORE_CASE)

    /** "Mana Leak: pay 3 or Glimmer of Genius is countered", "Grizzly Bears: pay 4 to attack". */
    fun taxLine(st: MatchState): String? {
        val pay = payLabel(st).lowercase().let { if (it == "pay") "pay its cost" else it }
        fee(st)?.let { return "${it.name}: $pay to ${if (it.attacks) "attack" else "block"}" }
        val t = tax(st)?.takeIf { st.inputType?.startsWith("InputPayMana") == true } ?: return null
        return "${t.name}: $pay" + if (t.orElse.isEmpty()) "?" else " or ${t.orElse}"
    }
    /** The same cost with nothing of yours that can pay it (Affordability.unpayableTax): it is turned down for you, and this says so. */
    fun notPaid(st: MatchState): String? = fee(st)?.let { "${it.name} ${if (it.attacks) "stays back, not enough mana to attack" else "can't block, not enough mana"}" }
        ?: tax(st)?.let { "${it.name}: not paid, not enough mana" }
}
