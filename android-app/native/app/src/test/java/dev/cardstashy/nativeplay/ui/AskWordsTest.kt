package dev.cardstashy.nativeplay.ui

import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.engine.MatchState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * What the table says when Forge asks. Every board is a real one, printed by the real engine on 26 Dec (QuestionProbe) and cut down to
 * what the table reads. Before this, the discards all said "Discard down to 7", a shock land's yes/no had no words at all, the CPU's
 * Mana Leak read "Not enough mana for Mana Leak", and a Birthing Pod that 2 life could pay for only offered Cancel.
 */
class AskWordsTest {
    companion object { private val boards by lazy { JsonParser.parseString(AskWordsTest::class.java.getResource("/forge/ask-boards.json")!!.readText()).asJsonObject } }
    private fun board(name: String) = MatchState.parse(boards.get(name).toString())!!
    private fun corner(st: MatchState) = TableActions.of(st, true, null, handTucked(st, true), dev.cardstashy.nativeplay.match.TurnClock.discardCount(st) != null)

    @Test fun `a discard names its card and how many`() {
        assertEquals("Burglar Rat: discard a card", askLine(board("burglar-rat")))
        assertEquals("Mind Rot: discard 2 cards", askLine(board("mind-rot-two")))
        assertEquals("Mind Rot: discard 1 more card", askLine(board("mind-rot-one-more")))
        assertEquals("Thirst for Knowledge: discard 2 cards or just one artifact", askLine(board("thirst")))
        assertEquals("Thrill of Possibility: discard a card", askLine(board("thrill")))
    }

    @Test fun `only the end of the turn says down to seven`() {
        val st = board("burglar-rat").copy(message = "Cleanup Phase\nSelect 1 card(s) to discard to bring your hand down to the maximum of 7 cards.", stack = emptyList())
        assertEquals("Discard down to 7: tap 1 card", askLine(st))
    }

    @Test fun `a shock land asks for its life by name and its buttons say what they do`() {
        val st = board("shock-land")
        assertEquals("Hallowed Fountain: pay 2 life? If you don't, it enters tapped.", askLine(st))
        assertEquals("Pay 2 life", corner(st).gold?.label); assertEquals("Enter tapped", corner(st).quiet?.label)
        assertTrue(AskWords.onTheLine(st))
        // With two of them in hand the one just played is the one asking; with nothing to tell them apart no name is guessed.
        val other = st.me.hand.first { it.name == "Hallowed Fountain" }.copy(id = 990, name = "Watery Grave")
        val two = st.copy(players = st.players.map { if (it.id == st.viewer) it.copy(hand = it.hand + other) else it })
        try { AskWords.played = null; assertEquals("Pay 2 life?", askLine(two)); AskWords.played = 990; assertEquals("Watery Grave: pay 2 life? If you don't, it enters tapped.", askLine(two)) } finally { AskWords.played = null }
    }

    @Test fun `an optional ability says what it does`() {
        assertEquals("Pilgrim's Eye: search your library for a basic land card?", askLine(board("pilgrims-eye")))
        assertEquals("Cast Ephemerate without paying its mana cost?", askLine(board("rebound")))
    }

    @Test fun `a pick names its card, what it takes and what happens if you do not`() {
        val town = board("port-town")
        assertEquals("Port Town: reveal a Plains or Island card. If you don't, it enters tapped.", askLine(town))
        assertEquals("Don't reveal", cancelLabel(town)); assertTrue(AskWords.onTheLine(town))
        assertEquals("Harrow: tap a land to sacrifice", askLine(board("harrow")))
        assertEquals("Brainstorm: put two cards from your hand on top of your library in any order", askLine(board("brainstorm")))
        assertEquals("Frantic Search: choose up to 3 cards to untap", askLine(board("frantic-untap")))
        assertEquals("Victimize: choose target creature you control. · 1 of 2", askLine(board("victimize"))!!.replace("creature card in your graveyard", "creature you control"))
    }

    @Test fun `the name stands once on the line`() {
        assertEquals(AskParts("Harrow", "Tap a land to sacrifice"), askParts(board("harrow")))
        assertEquals(AskParts("Port Town", "Reveal a Plains or Island card. If you don't, it enters tapped."), askParts(board("port-town")))
    }

    @Test fun `a tax you can not pay is turned down for you, one you can is a choice`() {
        for (name in listOf("mana-leak", "mana-leak-one-land")) { val st = board(name)
            assertEquals("Mana Leak: not paid, not enough mana", Affordability.unpayableTax(st))
            assertEquals("Mana Leak: not paid, not enough mana", askLine(st))
            assertFalse(corner(st).gold!!.enabled) }
        // Three open lands: the same question with something to answer it.
        val st = board("mana-leak-one-land"); val land = st.me.battlefield.first { it.isLand && !it.tapped }
        val rich = st.copy(buttons = st.buttons.copy(okEnabled = true), selection = st.selection.copy(actionable = setOf(land.id, 901, 902)),
            players = st.players.map { p -> if (p.id == st.viewer) p.copy(battlefield = p.battlefield + land.copy(id = 901) + land.copy(id = 902)) else p })
        assertNull(Affordability.unpayableTax(rich))
        assertEquals("Mana Leak: pay 3 or Birthing Pod is countered", askLine(rich))
        assertEquals("Pay 3", corner(rich).gold?.label); assertEquals("Don't pay", corner(rich).quiet?.label)
    }

    @Test fun `what you do not pay for is said`() {
        val rhystic = board("rhystic")
        assertEquals("Rhystic Study: pay 1 or CPU may draw a card", askLine(rhystic))
        assertEquals(listOf("Pay 1", "Don't pay"), corner(rhystic).let { listOf(it.gold?.label, it.quiet?.label) })
        assertTrue("on the middle line, not over your hand", AskWords.onTheLine(rhystic)); assertEquals(AskParts("Rhystic Study", "Pay 1 or CPU may draw a card"), askParts(rhystic))
        assertEquals("Smothering Tithe: pay 2 or CPU creates a Treasure token", askLine(board("tithe")))
        assertTrue(Regex("Waterfall Aerialist: pay 2 or .+ is countered").matches(askLine(board("ward"))!!))
        val life = board("ward-life")
        assertEquals("Sedgemoor Witch: pay 3 life or Lightning Bolt is countered", askLine(life))
        assertEquals(listOf("Pay 3 life", "Don't pay"), corner(life).let { listOf(it.gold?.label, it.quiet?.label) })
        // Your own upkeep costs: never a "Not now" that loses the card, or the game.
        val remora = board("remora")
        assertTrue(Regex("Mystic Remora: pay \\d or sacrifice it").matches(askLine(remora)!!)); assertEquals("Don't pay", corner(remora).quiet?.label)
        assertEquals("Mystic Remora", AskWords.who(remora))
    }

    @Test fun `your own upkeep cost you can not pay goes by itself, and says so`() {
        assertEquals("Mogg War Marshal: not paid, not enough mana", askLine(board("echo-broke")))
        assertEquals("Summoner's Pact: not paid, not enough mana", askLine(board("pact-broke")))
        // With the mana for it, it says what is at stake.
        val pact = board("pact-broke").let { it.copy(buttons = it.buttons.copy(okEnabled = true)) }
        assertEquals("Summoner's Pact: pay 4 or you lose the game", askLine(pact)); assertEquals("Don't pay", corner(pact).quiet?.label)
    }

    @Test fun `an attack that costs mana asks for it, or that attacker stays back`() {
        val st = board("propaganda")
        assertTrue(Regex("Grizzly Bears: pay \\d to attack").matches(askLine(st)!!)); assertEquals("Don't attack", corner(st).quiet?.label)
        assertEquals("Grizzly Bears", askParts(st)?.name)
        val broke = board("propaganda-broke")
        assertEquals("Bear Cub stays back, not enough mana to attack", askLine(broke)); assertFalse(corner(broke).gold!!.enabled)
        val block = broke.copy(message = "Pay cost to declare Bear Cub (2) a blocker.\nBear Cub (2) - \n\nPay Mana Cost: {4}")
        assertEquals("Bear Cub can't block, not enough mana", askLine(block)); assertEquals("Don't block", cancelLabel(block))
    }

    @Test fun `the two presses while you attack are in plain words`() {
        val st = board("propaganda").copy(inputType = "InputAttack", message = "", payment = null)
        val say = { cancel: String -> cancelLabel(st.copy(buttons = st.buttons.copy(ok = "OK", okEnabled = true, cancel = cancel, cancelEnabled = true))) }
        assertEquals("All attack", say("Alpha Strike")); assertEquals("Cancel attacks", say("Call Back"))
    }

    @Test fun `a payment that only just opened is not called short`() {
        // The first board of a payment, a few ms long: nothing listed yet that could pay it (r1056 of the 26 Dec film).
        val st = board("rhystic").let { it.copy(selection = it.selection.copy(actionable = emptySet())) }
        assertTrue(Affordability.opening(st)); assertFalse(Affordability.paying(st)!!.short); assertFalse(Affordability.opening(board("rhystic")))
        assertFalse("mana already floating", Affordability.opening(st.copy(players = st.players.map { if (it.id == st.viewer) it.copy(mana = mapOf("G" to 1)) else it })))
    }

    @Test fun `life pays for Phyrexian mana your lands can not make`() {
        val st = board("birthing-pod")
        val l = Affordability.lifePay(st)!!
        assertEquals(2, l.life); assertTrue(l.need); assertEquals("green", l.colour)
        assertEquals("Birthing Pod: pay 2 life in place of green mana?", askLine(st))
        assertTrue("on the middle line, not over your hand", AskWords.onTheLine(st)); assertEquals(AskParts("Birthing Pod", "Pay 2 life in place of green mana?"), askParts(st))
        assertEquals(TableActions.Action("Pay 2 life", TableActions.Press.LIFE, true), corner(st).gold)
        assertEquals("Cancel", corner(st).quiet?.label)
        // The card is not put out as "Not enough mana", now or after it is taken back.
        assertTrue(ShortCasts().blocked(st).isEmpty())
    }

    @Test fun `life is offered only as far as it goes`() {
        val st = board("birthing-pod")
        fun owes(cost: String, life: Int = st.me.life, swamps: Int = 0, auto: Boolean = false, said: String = ""): MatchState { val land = st.me.battlefield.first { it.isLand }.copy(name = "Swamp", type = "Basic Land - Swamp", text = "", tapped = false)
            return st.copy(message = "Dismember\n\nPay Mana Cost: $cost\n$said(Click on your life total to pay life for phyrexian mana.)", payment = st.payment!!.copy(remaining = cost, forName = "Dismember", forCard = 7777), buttons = st.buttons.copy(okEnabled = auto),
                selection = st.selection.copy(actionable = (0 until swamps).map { 800 + it }.toSet()),
                players = st.players.map { p -> if (p.id == st.viewer) p.copy(life = life, battlefield = (0 until swamps).map { land.copy(id = 800 + it) }) else p }) }
        // {1}{B/P}{B/P}: two Swamps need one symbol paid by life, one Swamp both, no Swamp can't be helped.
        assertEquals(2, Affordability.lifePay(owes("{1}{B/P}{B/P}", swamps = 2))?.life)
        assertEquals(4, Affordability.lifePay(owes("{1}{B/P}{B/P}", swamps = 1))?.life)
        assertNull(Affordability.lifePay(owes("{1}{B/P}{B/P}")))
        assertEquals("Not enough mana for Dismember", askLine(owes("{1}{B/P}{B/P}")))
        // With three Swamps it is a choice, one symbol at a time, beside Forge's own "Pay 3".
        val both = owes("{1}{B/P}{B/P}", swamps = 3, auto = true)
        assertEquals(2, Affordability.lifePay(both)?.life); assertFalse(Affordability.lifePay(both)!!.need)
        assertEquals(listOf("Pay 3", "Pay 2 life", "Cancel"), corner(both).let { listOf(it.gold?.label, it.quiet?.label, it.undo?.label) })
        // Your last life is said to be your last, and life you don't have is never offered, counting what you have already said yes to.
        assertEquals("Dismember: pay your last 2 life in place of black mana?", askLine(owes("{B/P}", life = 2)))
        assertNull(Affordability.lifePay(owes("{B/P}", life = 1)))
        assertNull(Affordability.lifePay(owes("{B/P}", life = 3, said = "(2 life paid for phyrexian mana)\n")))
    }

    @Test fun `a pop-up asks in plain words`() {
        assertEquals("Choose a mode", promptAsk(board("mode").prompt!!))
        assertEquals("Choose up to 1 card to put into your hand", promptAsk(board("from-among").prompt!!))
        assertEquals("Choose a card to discard", promptWords("Choose 1 card(s) to discard", 1, 1))
        assertEquals("Choose 2 cards to put into your hand", promptWords("Choose card(s) to put into hand", 2, 2))
        assertEquals("Choose a card to exile", promptWords("Choose card(s) to put into exile", 1, 1))
        assertEquals("Do you want to let that player draw 2 cards? If you don't: Sylvan Library - You choose two cards in your hand.",
            promptWords("Do you want to let that player draw 2 card(s)? (or: Sylvan Library (59) - You chooses two cards in their hand. )", 0, 0))
    }

    @Test fun `a search shows each card once and says what it is for`() {
        val st = board("search-one"); val z = zoneSearch(st)!!
        val piles = searchPiles(z)
        assertEquals(26, z.choices.size); assertEquals(piles.size, piles.map { it.first.name }.distinct().size); assertTrue("${piles.size} piles", piles.size <= 4)
        assertEquals(26, piles.sumOf { it.copies.size })
        assertEquals("Search your library for a basic land card, reveal it, put it into your hand, then shuffle.", searchWords(st))
        assertEquals("Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.", searchWords(board("search-two")))
        assertEquals("Choose up to 1 card from your library", searchAsk(z))
    }

    @Test fun `a tap on a pile takes one more copy, then lets it go`() {
        fun c(i: Int) = SearchChoice(i, i, "Library", "Forest", true, "Forest")
        val pile = SearchPile(listOf(c(1), c(2), c(3)))
        assertEquals(listOf(1), pickPile(pile, emptyList(), 1)); assertEquals(emptyList<Int>(), pickPile(pile, listOf(1), 1)); assertEquals("one pick swaps", listOf(1), pickPile(pile, listOf(9), 1))
        assertEquals(listOf(9, 1), pickPile(pile, listOf(9), 2)); assertEquals(listOf(1, 2), pickPile(pile, listOf(1), 2)); assertEquals(emptyList<Int>(), pickPile(pile, listOf(1, 2), 2))
        assertEquals("a full hand of other picks stays", listOf(8, 9), pickPile(pile, listOf(8, 9), 2))
    }
}
