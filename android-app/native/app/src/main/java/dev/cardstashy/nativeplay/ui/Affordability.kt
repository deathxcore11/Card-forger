package dev.cardstashy.nativeplay.ui

import dev.cardstashy.nativeplay.engine.Card
import dev.cardstashy.nativeplay.engine.MatchState

/**
 * Port of the site's "Not enough mana" and "must attack" reads: forge-table.mjs (COST_BENDERS, MANA_SYMBOL, manaSources,
 * landCeiling, TABLE_BENDERS, provenUnaffordable, shortCasts) and native-panel.mjs (costText, nativePayment, owesAttack).
 */
object Affordability {
    private val COST_BENDERS = Regex("\\bcosts?\\b[^.]*\\bless\\b|\\breduc|without paying|rather than pay|alternative|convoke|delve|improvise|affinity|evoke|emerge|offering|assist|spectacle|surge|prowl|\\bdash\\b|blitz|madness|foretell|\\bplot\\b|bestow|mutate|overload|prototype|flashback|escape|unearth|cycling|channel|ninjutsu|morph|disguise|\\bwarp\\b|sneak|freerunning|impending|mayhem|from your hand|discard this card|exile this card|reveal this card", RegexOption.IGNORE_CASE)
    private val MANA_SYMBOL = Regex("^(?:\\d+|[WUBRGC])$")
    private val TABLE_BENDERS = Regex("\\bcosts?\\b[^.]*\\bless\\b|\\breduc|without paying|rather than pay|alternative cost|as though it were mana|spend mana as though|convoke|improvise|affinity|\\bdelve\\b", RegexOption.IGNORE_CASE)
    private val MANA_BENDERS = Regex("as though it were mana|spend mana as though|convoke|improvise|\\bdelve\\b", RegexOption.IGNORE_CASE)
    private val WUBRGC = "WUBRGC".map { it.toString() }
    private fun Card.has(t: String) = Regex("\\b$t\\b").containsMatchIn(type)

    /**
     * Lines that bend OTHER spells' costs ("Equipment and Vehicle spells you cast cost {1} less") work only from the battlefield,
     * so they never make the card itself cheaper in hand. Without this, Cid, Freeflier Pilot glowed on turn 1 with one land.
     */
    private val OTHERS_COST = Regex("[^.\\n]*\\bspells\\b[^.\\n]*\\bcosts?\\b[^.\\n]*\\b(?:less|more)\\b[^.\\n]*\\.?", RegexOption.IGNORE_CASE)

    /** COST_BENDERS: a card whose own cost can bend stays lit (forge-sure false). */
    fun costBends(c: Card) = COST_BENDERS.containsMatchIn(c.text.replace(OTHERS_COST, ""))

    /** manaSources(): each option is a list of tokens, each token the colours it may be; null when this reader can't follow the card. */
    private fun manaSources(card: Card, tapped: Boolean): List<List<List<String>>>? {
        val lines = card.text.split(Regex("\\n|(?<=\\.)\\s+(?=[A-Z{])")).map { it.trim().replace(Regex("^\\((.*)\\)$"), "$1") }.filter { Regex("\\badd\\b", RegexOption.IGNORE_CASE).containsMatchIn(it) }
        if (lines.isEmpty()) {
            if (!card.has("Land") || tapped) return emptyList()
            val colors = listOf("Plains" to "W", "Island" to "U", "Swamp" to "B", "Mountain" to "R", "Forest" to "G").filter { (t, _) -> Regex("\\b$t\\b").containsMatchIn(card.type) }.map { it.second }
            return if (colors.isNotEmpty()) listOf(listOf(colors)) else null
        }
        val options = ArrayList<List<List<String>>>()
        for (line in lines) {
            val split = line.split(Regex(":\\s*"), 2); if (split.size < 2) return null
            val (cost, effect) = split
            val parts = cost.split(Regex(",\\s*")).map { it.trim() }
            if (!parts.all { it == "{T}" || Regex("^sacrifice (?:this|~|it|cardname)", RegexOption.IGNORE_CASE).containsMatchIn(it) || Regex("^sacrifice ", RegexOption.IGNORE_CASE).containsMatchIn(it) && it.lowercase().contains(card.name.lowercase()) }) return null
            // A tapped source still counts when an ability of its needs no tap ("Sacrifice this: Add {W}.").
            if ("{T}" in parts && (tapped || card.summoningSick && card.has("Creature"))) continue
            val add = Regex("^add (.+)$", RegexOption.IGNORE_CASE).find(effect.replace(Regex("\\.?\\s*(?:\\(.*\\))?$"), "")) ?: return null
            val what = add.groupValues[1].trim()
            val any = Regex("^(one|two|three) mana of any (?:one )?(?:color|type)\\b(?:[^.]*\\bcommander'?s? color identity)?$", RegexOption.IGNORE_CASE).find(what)
            if (any != null) options += List(mapOf("one" to 1, "two" to 2, "three" to 3).getValue(any.groupValues[1].lowercase())) { WUBRGC }
            else {
                val alts = what.split(Regex(",\\s*(?:or\\s+)?|\\s+or\\s+"))
                val parsed = alts.map { a -> if (Regex("^(?:\\{[WUBRGC]\\})+$").matches(a)) Regex("[WUBRGC]").findAll(a).map { it.value }.toList() else null }
                if (parsed.any { it == null }) return null
                for (tokens in parsed) options += tokens!!.map { listOf(it) }
            }
        }
        return options
    }

    /** landCeiling(): any colour, as many mana as its longest Add clause names; anything that scales stays unknown. */
    private fun landCeiling(card: Card): List<List<List<String>>>? {
        if (!card.has("Land") || card.tapped) return null
        if (Regex("for each|\\bX\\b|amount|double|twice|additional|instead", RegexOption.IGNORE_CASE).containsMatchIn(card.text)) return null
        val adds = Regex("\\badd ([^.]+)", RegexOption.IGNORE_CASE).findAll(card.text).map { m -> val t = m.groupValues[1]
            maxOf(Regex("\\{[^}]+\\}").findAll(t).count(), if (Regex("\\btwo\\b", RegexOption.IGNORE_CASE).containsMatchIn(t)) 2 else if (Regex("\\bthree\\b", RegexOption.IGNORE_CASE).containsMatchIn(t)) 3 else 1) }.toList()
        return listOf(List(maxOf(1, adds.maxOrNull() ?: 1)) { WUBRGC })
    }

    private fun surface(st: MatchState): List<Card> = st.players.flatMap { it.battlefield + it.hand + it.graveyard + it.exile + it.command }

    /** Every way your permanents (of those, [only]) can make mana now, one entry per source; null when one of them, or a rule on the [table], is past this reader. */
    private fun sourcesOf(table: List<Card>, st: MatchState, only: Set<Int>? = null): List<List<List<List<String>>>>? {
        // An open payment ([only]) has its price already: what makes a spell cheaper no longer matters, only what lets other mana pay it.
        if (if (only != null) table.any { MANA_BENDERS.containsMatchIn(it.text) } else table.any { it.hidden || TABLE_BENDERS.containsMatchIn(it.text) }) return null
        val sources = ArrayList<List<List<List<String>>>>()
        for (c in table) { if (c.controller != st.viewer || c.zone != "Battlefield" || only != null && c.id !in only) continue; val o = manaSources(c, c.tapped) ?: landCeiling(c) ?: return null; if (o.isNotEmpty()) sources += o }
        return sources.takeUnless { it.size > 14 || it.fold(1L) { a, o -> a * o.size } > 4096 }
    }
    private fun floating(pool: Map<String, Int>) = pool.flatMap { (c, n) -> List(maxOf(0, n)) { listOf(c.uppercase()) } }

    /** Whether some way of tapping [sources], plus the [floating] mana, makes [generic] mana and one mana for each of [pips] (the colours each may be paid with). */
    private fun canPay(generic: Int, pips: List<Set<String>>, floating: List<List<String>>, sources: List<List<List<List<String>>>>): Boolean {
        fun pays(tokens: List<List<String>>): Boolean {
            if (tokens.size < generic + pips.size) return false
            val used = BooleanArray(tokens.size)
            fun fit(i: Int): Boolean { if (i == pips.size) return true; for (k in tokens.indices) if (!used[k] && tokens[k].any { it in pips[i] }) { used[k] = true; if (fit(i + 1)) return true; used[k] = false }; return false }
            return fit(0)
        }
        fun walk(i: Int, tokens: List<List<String>>): Boolean = if (i == sources.size) pays(tokens) else sources[i].any { opt -> walk(i + 1, tokens + opt) }
        return walk(0, floating)
    }

    /** provenUnaffordable(): true only when no way of tapping your sources (plus floating mana) can pay the card's printed cost. */
    fun provenUnaffordable(card: Card, st: MatchState, pool: Map<String, Int>): Boolean {
        if (card.hidden || card.zone != "Hand" || card.has("Land") || costBends(card)) return false
        val symbols = Regex("\\{[^}]+\\}").findAll(card.manaCost).map { it.value.drop(1).dropLast(1) }.toList()
        if (symbols.isEmpty() || !symbols.all { MANA_SYMBOL.matches(it) }) return false
        val generic = symbols.filter { Regex("\\d").containsMatchIn(it) }.sumOf { it.toInt() }; val colored = symbols.filter { !Regex("\\d").containsMatchIn(it) }
        val all = surface(st)
        val sources = sourcesOf(all.filter { it.zone == "Battlefield" || it.zone == "Command" }, st) ?: return false
        if (all.any { it.zone == "Hand" && it.controller == st.viewer && it.id != card.id && Regex("from your hand[^.]*:\\s*add|:\\s*add[^.]*\\bfrom your hand", RegexOption.IGNORE_CASE).containsMatchIn(it.text) }) return false
        return !canPay(generic, colored.map { setOf(it) }, floating(pool), sources)
    }

    /** Explains itself E1: one mana of a cost as a pip: its colour ("W", "U", "B", "R", "G", "C") or "1" for one generic mana, and whether your open mana covers it. */
    data class Pip(val symbol: String, val paid: Boolean)
    /** Explains itself E1: a hand card's printed cost as pips, the part your open mana covers lit; [missing] is how many are not. */
    data class ManaShort(val pips: List<Pip>) { val missing: Int get() = pips.count { !it.paid } }

    /**
     * Explains itself E1 ("2 mana short"): how much of [card]'s printed cost your untapped sources and floating mana can cover at
     * best. The same reader as [provenUnaffordable] and the same doubts: null whenever that reader cannot follow the card or the
     * table (a cost that bends, a hidden card, a source it cannot read), when the cost can be paid, or when it is over 10 mana
     * (the row would not fit the card). Coloured mana is covered first where it can be, then generic.
     */
    /** Your untapped permanents that make mana: what wears the payment light while a card that is [manaShort] is lifted. */
    fun openSources(st: MatchState): Set<Int> = st.me.battlefield.filter { !it.tapped && !it.hidden && manaSources(it, false)?.isNotEmpty() == true }.map { it.id }.toSet()

    fun manaShort(card: Card, st: MatchState, pool: Map<String, Int>): ManaShort? {
        if (card.hidden || card.zone != "Hand" || card.has("Land") || costBends(card)) return null
        val symbols = Regex("\\{[^}]+\\}").findAll(card.manaCost).map { it.value.drop(1).dropLast(1) }.toList()
        if (symbols.isEmpty() || !symbols.all { MANA_SYMBOL.matches(it) }) return null
        val generic = symbols.filter { Regex("\\d").containsMatchIn(it) }.sumOf { it.toInt() }; val colored = symbols.filter { !Regex("\\d").containsMatchIn(it) }
        if (generic + colored.size > 10) return null
        val all = surface(st)
        val sources = sourcesOf(all.filter { it.zone == "Battlefield" || it.zone == "Command" }, st) ?: return null
        if (all.any { it.zone == "Hand" && it.controller == st.viewer && it.id != card.id && Regex("from your hand[^.]*:\\s*add|:\\s*add[^.]*\\bfrom your hand", RegexOption.IGNORE_CASE).containsMatchIn(it.text) }) return null
        // The best cover over every way of tapping: most mana covered, and among those the most coloured pips.
        var best: Pair<BooleanArray, Int>? = null
        fun score(c: BooleanArray, g: Int) = (c.count { it } + g) * 100 + c.count { it }
        fun cover(tokens: List<List<String>>) {
            val used = BooleanArray(tokens.size); val got = BooleanArray(colored.size)
            fun fit(i: Int) {
                if (i == colored.size) { val g = minOf(generic, tokens.size - used.count { it }); val b = best
                    if (b == null || score(got, g) > score(b.first, b.second)) best = got.copyOf() to g
                    return }
                for (k in tokens.indices) if (!used[k] && colored[i] in tokens[k]) { used[k] = true; got[i] = true; fit(i + 1); used[k] = false; got[i] = false }
                fit(i + 1)
            }
            fit(0)
        }
        fun walk(i: Int, tokens: List<List<String>>) { if (i == sources.size) cover(tokens) else sources[i].forEach { opt -> walk(i + 1, tokens + opt) } }
        walk(0, floating(pool))
        val (got, g) = best ?: return null
        // In the order the cost is printed: the plain part first, then the coloured pips.
        val pips = List(generic) { Pip("1", it < g) } + colored.mapIndexed { i, c -> Pip(c, got[i]) }
        return ManaShort(pips).takeIf { it.missing > 0 }
    }

    private fun costText(v: String?) = v?.trim()?.takeIf { Regex("^(\\{[^{}\\s]{1,8}\\})+$").matches(it) }

    /** nativePayment(): while Forge asks for mana, is the rest short (Auto refused, or nothing to tap and nothing floating)? */
    data class Paying(val short: Boolean, val name: String?, val forCard: Int?)
    fun paying(st: MatchState): Paying? {
        if (st.inputType?.startsWith("InputPayMana") != true) return null
        val remaining = owed(st)
        val ref = st.payment?.forCard; val card = ref?.let { id -> surface(st).firstOrNull { it.id == id && !it.hidden } }
        val name = card?.name ?: st.payment?.forName?.trim()?.takeIf { it.isNotEmpty() }
        return Paying(remaining != null && manaStuck(st) && lifePay(st) == null, name, ref)
    }
    /** What is still owed on the open payment, "{3}{G/P}"; null when Forge's line has none. */
    private fun owed(st: MatchState): String? = costText(st.payment?.remaining) ?: costText(st.message.split("\n").map { it.trim() }
        .firstOrNull { Regex("^pay mana cost:", RegexOption.IGNORE_CASE).containsMatchIn(it) }?.replace(Regex("^pay mana cost:", RegexOption.IGNORE_CASE), ""))
    /**
     * Mana alone can't finish the open payment: there is nothing to tap and nothing floating, or Forge's Auto is off. Forge decides Auto once,
     * as the payment opens; what is still owed after life or a land has paid a part of it can be yours to finish, so the sources Forge lists
     * for it are counted again.
     */
    private fun manaStuck(st: MatchState): Boolean = if ((st.buttons.ok ?: "").equals("auto", true)) !st.buttons.okEnabled && owed(st)?.let { covers(st, symbolsOf(it)) } != true
        else st.me.mana.values.none { it > 0 } && st.selection.actionable.isEmpty()
    /** A payment Forge has just opened and not yet worked out: Auto off or on, but nothing listed to pay it with. True for a few ms of every one (MatchController.poll). */
    fun opening(st: MatchState): Boolean = st.prompt == null && !st.busy && st.inputType?.startsWith("InputPayMana") == true && st.selection.actionable.isEmpty() && st.selection.cards.isEmpty() && st.me.mana.values.none { it > 0 }
    /** The symbols of a cost, "3", "G/P". */
    private fun symbolsOf(cost: String) = Regex("\\{([^}]+)\\}").findAll(cost).map { it.groupValues[1].uppercase() }.toList()

    /** A cost's symbols as this reader pays them: how many of any mana, and the colours each other one takes; null for one it can't read ({X}, {S}, {2/W}). */
    private fun parts(symbols: List<String>): Pair<Int, List<Set<String>>>? {
        var generic = 0; val pips = ArrayList<Set<String>>()
        for (s in symbols) { val n = s.toIntOrNull(); if (n != null) { generic += n; continue }
            val of = s.split("/"); if (of.any { it != "P" && it !in WUBRGC }) return null
            pips += of.filter { it != "P" }.toSet().ifEmpty { return null } }
        return generic to pips
    }
    /** Whether your floating mana and the sources Forge lists for the open payment (without [but]) can pay [symbols]; null when a symbol, a source or the table is past this reader. */
    private fun covers(st: MatchState, symbols: List<String>, but: Int? = null): Boolean? {
        val (generic, pips) = parts(symbols) ?: return null
        val sources = sourcesOf(surface(st).filter { (it.zone == "Battlefield" || it.zone == "Command") && it.id != but }, st, st.selection.actionable) ?: return null
        return canPay(generic, pips, floating(st.me.mana), sources)
    }

    /**
     * The land (or rock, or creature) to tap next for what the open payment still owes, when Forge's Auto won't finish it: the one that can do
     * least, as long as the others still pay the rest. Null when that is not certain.
     */
    fun tapNext(st: MatchState): Int? {
        val symbols = symbolsOf(owed(st) ?: return null)
        if (st.prompt != null || covers(st, symbols) != true) return null
        val open = st.me.battlefield.filter { it.id in st.selection.actionable }.mapNotNull { c -> manaSources(c, c.tapped)?.takeIf { it.isNotEmpty() }?.let { c to it } }
        return open.sortedWith(compareBy({ (_, o) -> o.flatten().flatten().distinct().size }, { (c, _) -> !c.has("Land") })).firstOrNull { (c, o) ->
            o.any { made -> val rest = symbols.toMutableList()
                made.all { m -> val i = rest.indexOfFirst { s -> s.toIntOrNull() == null && s.split("/").any { it in m } }.takeIf { it >= 0 } ?: rest.indexOfFirst { (it.toIntOrNull() ?: 0) > 0 }
                    if (i < 0) false else { val n = rest[i].toIntOrNull(); if (n != null && n > 1) rest[i] = "${n - 1}" else rest.removeAt(i); true } } && covers(st, rest, but = c.id) == true }
        }?.first?.id
    }

    /**
     * Phyrexian mana: while a cost with a {U/P} in it is open, Forge takes 2 life in its place, from a tap on your own life total (with
     * K'rrik, for a black mana too). [taps] is how many symbols life pays: the fewest that leave your open mana able to finish the cost, or
     * one at a time while mana alone could ([need] false). Seen on the real engine 26 Dec: with one Swamp open, Gitaxian Probe glowed, then
     * the table said "Not enough mana for Gitaxian Probe" and offered only Cancel. Null when even life can't finish it.
     */
    data class LifePay(val name: String?, val taps: Int, val colour: String, val need: Boolean, val last: Boolean) { val life get() = taps * 2 }
    private val LIFE_ASK = Regex("your life total to pay life for ([a-z ]+? mana)", RegexOption.IGNORE_CASE)
    private val COLOURS = mapOf("W" to "white", "U" to "blue", "B" to "black", "R" to "red", "G" to "green")
    fun lifePay(st: MatchState): LifePay? {
        if (st.prompt != null || st.inputType?.startsWith("InputPayMana") != true) return null
        val asked = LIFE_ASK.find(st.message)?.groupValues?.get(1) ?: return null
        val symbols = symbolsOf(owed(st) ?: return null)
        val black = asked.contains("black", true)
        val byLife = symbols.filter { "P" in it.split("/") }.ifEmpty { if (black) symbols.filter { it == "B" } else emptyList() } + if (black) symbols.filter { it == "B" && symbols.any { s -> "P" in s.split("/") } } else emptyList()
        // Forge takes the life once the whole cost is paid, so what you have said yes to is not off your total yet: "(2 life paid for phyrexian mana)".
        val left = st.me.life - (Regex("\\((\\d+) life paid").find(st.message)?.groupValues?.get(1)?.toIntOrNull() ?: 0)
        val most = minOf(byLife.size, left / 2); if (most < 1) return null
        val need = manaStuck(st)
        val rest = symbols.toMutableList()
        val taps = if (!need) 1 else (1..most).firstOrNull { k -> rest.remove(byLife[k - 1]); covers(st, rest) != false } ?: return null
        val name = st.payment?.forCard?.let { id -> surface(st).firstOrNull { it.id == id && !it.hidden } }?.name ?: st.payment?.forName?.trim()?.takeIf { it.isNotEmpty() }
        val colour = byLife.take(taps).flatMap { s -> s.split("/").mapNotNull { COLOURS[it] } }.distinct().joinToString(" or ").ifEmpty { "Phyrexian" }
        return LifePay(name, taps, colour, need, last = left == taps * 2)
    }

    /**
     * The other side's "unless its controller pays {3}", or their Propaganda's {2} for each creature you attack with, and nothing of yours can
     * pay it: what the table says as it is turned down for you ("Mana Leak: not paid, not enough mana").
     */
    fun unpayableTax(st: MatchState): String? {
        if (st.prompt != null || !st.buttons.cancelEnabled || paying(st)?.short != true || AskWords.fee(st) == null && AskWords.tax(st)?.mine != false) return null
        return if (broke(st)) AskWords.notPaid(st) else null
    }
    /** Nothing Forge lists for the open payment, or not enough of it by this reader's own count. */
    private fun broke(st: MatchState) = st.selection.actionable.isEmpty() && st.selection.cards.isEmpty() && st.me.mana.values.none { it > 0 } || owed(st)?.let { covers(st, symbolsOf(it)) } == false

    /**
     * specs/match-table-master.md OPTIONAL PAY TRIGGERS (Randall 10 Nov, Spellbook Vendor "you may pay {1}" with no mana): your own
     * trigger, resolving on top of the stack, asks for a payment the reader proves you can't make, and Cancel is open. The name of
     * its source, to decline it for you; null when it might be payable, is a spell, or an ability you started yourself.
     */
    fun unpayableTrigger(st: MatchState): String? {
        if (st.prompt != null || !st.buttons.cancelEnabled || paying(st)?.short != true) return null
        val top = st.stack.firstOrNull() ?: return null
        val src = top.source ?: return null
        return src.name.takeIf { top.ability && top.controller == st.viewer && src.id == st.payment?.forCard && (AskWords.tax(st) == null || broke(st)) }
    }

    /** owesAttack(): only a must-attack creature that could attack now still owes one. */
    fun owesAttack(c: Card) = c.mustAttack && !c.attacking && !c.tapped && !(c.summoningSick && c.keywords.none { Regex("haste", RegexOption.IGNORE_CASE).containsMatchIn(it) })
}

/** forge-table.mjs shortCasts: a spell whose payment Forge couldn't finish stays dark until your mana changes (a land, a new turn, floating mana). */
class ShortCasts {
    companion object { const val NOT_ENOUGH = "Not enough mana" }
    private val short = HashMap<Int, String>(); private var sig = ""

    /** Returns the "Not enough mana" ids: actionable hand cards Forge or the reader says you can't pay for. */
    fun blocked(st: MatchState): Map<Int, String> {
        val all = st.players.flatMap { it.battlefield + it.hand + it.graveyard + it.exile + it.command }
        val now = listOf(st.turn, all.filter { it.controller == st.viewer && it.zone == "Battlefield" && !it.tapped }.map { it.id }, st.me.mana).toString()
        val paying = Affordability.paying(st)
        if (paying?.short == true && paying.forCard != null && all.firstOrNull { it.id == paying.forCard }?.zone != "Battlefield") short[paying.forCard] = sig
        if (paying == null) { sig = now; short.entries.removeAll { it.value != now } }
        if (st.prompt != null) return emptyMap()
        val out = HashMap<Int, String>()
        for (id in st.selection.actionable) {
            val card = all.firstOrNull { it.id == id } ?: continue
            if (card.controller != st.viewer) continue
            val a = st.selection.affordability[id]
            if (a == "unavailable" || id in short || a != "available" && Affordability.provenUnaffordable(card, st, st.me.mana)) out[id] = NOT_ENOUGH
        }
        return out
    }

    /**
     * The glow means "you can do this now" (Randall 4 Nov: Cid glowed on turn 1 with one land). Forge lists every card with a
     * usable ability as actionable, mana or not; its own pay check (HumanActionAffordability, per card as "affordability")
     * says "available" only when the cost can really be paid now. A card Forge checked and could not prove stays dark here,
     * but it can still be tapped and tried (X spells, odd alternative costs). Lands that only tap for mana stay dark too.
     * When the check ran out of time (no answer for a card), the "Not enough mana" reader above decides as before. A card the
     * check could not prove but whose payment Forge's auto-pay planned (a non-empty tapPreview) is not quieted.
     */
    fun quiet(st: MatchState, blocked: Map<Int, String>): Set<Int> {
        if (st.prompt != null) return emptySet()
        return st.selection.actionable.filterTo(HashSet()) { id ->
            id !in blocked && st.selection.affordability[id].let { it != null && it != "available" } &&
                // Thor 0.4.56 (Shardmage's Rescue, flash {W}, during the CPU's turn): Forge's check ran out of time ("unknown") but
                // Forge's own auto-pay planned the sources for it (tapPreview): that is Forge saying it can be paid, so it stays lit.
                // Forge's own "unavailable" always stays dark: a plan beside it may be partial, and stopsFor never stops for it.
                (st.selection.affordability[id] == "unavailable" || st.selection.tapPlans[id]?.sources.isNullOrEmpty()) && (st.card(id) ?: st.players.flatMap { it.command }.firstOrNull { it.id == id })?.controller == st.viewer
        }
    }
}

/**
 * Explains itself E1 (specs/explains-itself-briefs.md, approved 19 Nov): why a hand card that does not glow cannot be used now, said
 * on the card when it is lifted. Only what the card's own type and the turn make certain; anything else says nothing.
 */
object WhyNot {
    const val YOUR_TURN = "Only on your turn"
    const val MAIN_PHASE = "Only in your main phase"
    /** A tap on your own creature while Forge asks for attackers, and it cannot attack. */
    const val ARRIVED = "Attacks next turn"
    const val TAPPED = "Tapped"
    fun short(n: Int) = "$n mana short"
    private val FAST_TYPE = Regex("\\b(Land|Instant)\\b"); private val FLASH = Regex("\\bflash\\b", RegexOption.IGNORE_CASE)
    /** How long a lift that only says a timing reason stays up (brief E1.4). */
    const val SHOWN_MS = 2500L

    /**
     * The timing reason for a hand card Forge does not offer: it is not an instant and has no flash, and it is the CPU's turn
     * ([YOUR_TURN]) or your turn outside a main phase ([MAIN_PHASE]). Null for a card Forge lists (it has its own light or its own
     * reason), a land (the state holds no land-play count), a card with flash anywhere in its words, and every case not named here.
     */
    fun timing(card: Card, st: MatchState): String? {
        if (card.hidden || card.zone != "Hand" || card.controller != st.viewer || card.id in st.selection.actionable) return null
        // Only while the table is in plain play: a question (a discard, a target, a mulligan) has its own words.
        if (st.prompt != null || card.id in st.selection.cards || st.inputType !in setOf(null, "InputLockUI", "InputPassPriority", "InputAttack", "InputBlock")) return null
        if (FAST_TYPE.containsMatchIn(card.type)) return null
        if (FLASH.containsMatchIn(card.text) || card.keywords.any { it.contains("flash", ignoreCase = true) }) return null
        val active = st.activePlayer ?: return null
        if (active != st.viewer) return YOUR_TURN
        val phase = st.phase ?: return null
        return if (phase != "MAIN1" && phase != "MAIN2") MAIN_PHASE else null
    }

    /** Your creature tapped on while attackers are asked for and Forge does not offer it: the fact on the card that says why, or null. */
    fun attack(card: Card, st: MatchState): String? {
        if (st.inputType != "InputAttack" || card.zone != "Battlefield" || card.controller != st.viewer || !card.isCreature) return null
        if (card.attacking || card.id in st.selection.cards) return null
        return when {
            card.tapped -> TAPPED
            card.summoningSick && card.keywords.none { it.contains("haste", ignoreCase = true) } -> ARRIVED
            else -> null
        }
    }
}
