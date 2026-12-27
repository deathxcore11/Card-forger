package dev.cardstashy.nativeplay.engine

import org.junit.Assert.assertEquals
import org.junit.Test

/** Forge's own sentences, printed by the real engine on 26 Dec (QuestionProbe), as a person would say them. */
class EngineTextAskTest {
    @Test fun `a counted noun is one or several`() {
        assertEquals("Discard a card", EngineText.plurals("Discard 1 card(s)"))
        assertEquals("Select 2 cards to discard, unless you discard a artifact.", EngineText.plurals("Select 2 card(s) to discard, unless you discard a artifact."))
        assertEquals("Select a creature or planeswalker to sacrifice.", EngineText.plurals("Select 1 creature or planeswalker(s) to sacrifice."))
        assertEquals("Select 2 creatures or planeswalkers to sacrifice.", EngineText.plurals("Select 2 creature or planeswalker(s) to sacrifice."))
        assertEquals("no brackets, no change", EngineText.plurals("no brackets, no change"))
    }

    @Test fun `what happens otherwise is its own sentence`() {
        assertEquals("Select a Plains or Island card to reveal. If you don't, it enters tapped.", EngineText.ask("Select 1 Plains or Island card(s) to reveal (or: enters tapped. )"))
        assertEquals("Do you want to pay 2 life?", EngineText.ask("Do you want to pay 2 life?"))
    }

    @Test fun `You has your own grammar`() {
        assertEquals("You scry 2. You draw two cards. You get two energy counters.", EngineText.said("You scries 2. You draws two cards. You gets two energy counters."))
        assertEquals("You reveal the top five cards of your library. An opponent separates those cards into two piles. You put one pile into your hand and the other into your graveyard.",
            EngineText.said("You reveals the top five cards of their library. An opponent separates those cards into two piles. You puts one pile into their hand and the other into their graveyard."))
        assertEquals("You draw three cards, then put two cards from your hand on top of your library in any order.", EngineText.said("You draws three cards, then puts two cards from their hand on top of their library in any order."))
        assertEquals("CPU reveals their hand. You choose a nonland card from it. CPU discards that card. You lose 2 life.", EngineText.said("CPU reveals their hand. You chooses a nonland card from it. CPU discards that card. You loses 2 life."))
        assertEquals("You reveal the top five cards of your library. You may put a creature or land card from among them into your hand and put the rest into your graveyard",
            EngineText.said("You reveals the top five cards of their library. They may put a creature,land card from among them into their hand and put the rest graveyard"))
        assertEquals("You search your library for up to two basic land cards, put them onto the battlefield, then shuffle.", EngineText.said("You searches their library for  up to two basic land cards, puts them onto the battlefield, then shuffles."))
        // Words that were right stay as they are.
        assertEquals("Whenever you gain life, put a counter on this creature.", EngineText.said("Whenever you gain life, put a counter on this creature."))
        assertEquals("You win the game.", EngineText.said("You win the game."))
    }

    @Test fun `a before a vowel is an, and only there`() {
        assertEquals("an instant or sorcery card", EngineText.said("a instant or sorcery card"))
        assertEquals("a unicorn, a one-drop, an aura, an outlaw", EngineText.said("a unicorn, a one-drop, a aura, a outlaw"))
    }

    @Test fun `Forge's filters are words`() {
        assertEquals("Select target creature you control", EngineText.plainKind("Select target Creature.YouCtrl"))
        assertEquals("Select target card in your graveyard", EngineText.plainKind("Select target Card.YouCtrl", inGraveyard = true))
        assertEquals("You reveal your hand. CPU chooses a noncreature, nonland card from it. You discard that card.",
            EngineText.said("You reveals their hand. CPU chooses a Card.nonCreature+nonLand card from it. You discards that card."))
        assertEquals("a card name with a dot stays: S.N.O.T., Mr. Orfeo", EngineText.plainKind("a card name with a dot stays: S.N.O.T., Mr. Orfeo"))
    }
}
