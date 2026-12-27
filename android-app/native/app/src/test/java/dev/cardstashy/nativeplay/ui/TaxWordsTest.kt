package dev.cardstashy.nativeplay.ui

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * "Pay, or else": what a card does if you don't pay, in a few words. One of each kind of printed line; the reader was run over every printed card
 * with one (about 620) on 26 Dec, and stays silent where it can't say it shortly.
 */
class TaxWordsTest {
    private fun theirs(name: String, text: String) = AskWords.orElse(name, text, false, "CPU", "Lava Coil")
    private fun yours(name: String, text: String) = AskWords.orElse(name, text, true, "CPU", null)

    @Test fun `the other side's cards`() {
        assertEquals("CPU may draw a card", theirs("Rhystic Study", "Whenever an opponent casts a spell, you may draw a card unless that player pays {1}."))
        assertEquals("CPU draws a card", theirs("Esper Sentinel", "Whenever an opponent casts their first noncreature spell each turn, draw a card unless that player pays {X}, where X is this creature's power."))
        assertEquals("CPU creates a Treasure token", theirs("Smothering Tithe", "Whenever an opponent draws a card, that player may pay {2}. If the player doesn't, you create a Treasure token. (It's an artifact with \"{T}, Sacrifice this token: Add one mana of any color.\")"))
        assertEquals("Lava Coil is countered", theirs("Waterfall Aerialist", "Ward {2} (Whenever this permanent becomes the target of a spell or ability an opponent controls, counter it unless that player pays {2}.)"))
        assertEquals("Lava Coil is countered", theirs("Tolarian Terror", "Ward—Discard a card. (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player discards a card.)"))
        assertEquals("Glimmer of Genius is countered", theirs("Mana Leak", "Counter Glimmer of Genius unless its controller pays {3}."))
        assertEquals("Lava Coil is countered", theirs("Power Sink", "Counter target spell unless its controller pays {X}. If that player doesn't, they tap all lands with mana abilities they control and lose all unspent mana."))
        assertEquals("it deals 2 damage to you", theirs("Soul Barrier", "Whenever an opponent casts a creature spell, Soul Barrier deals 2 damage to that player unless they pay {2}."))
        assertEquals("you discard another card at random", theirs("Flay", "Target player discards a card at random. Then that player discards another card at random unless they pay {1}."))
        assertEquals("you sacrifice it", theirs("Mana Chains", "Enchanted creature has \"Cumulative upkeep {1}.\" (At the beginning of its controller's upkeep, that player puts an age counter on it, then sacrifices it unless they pay its upkeep cost for each age counter on it.)"))
        assertEquals("CPU returns another target creature to its owner's hand", theirs("Withdraw", "Return target creature to its owner's hand. Then return another target creature to its owner's hand unless its controller pays {1}."))
    }

    @Test fun `your own cards`() {
        assertEquals("you lose the game", yours("Summoner's Pact", "At the beginning of your next upkeep, pay {2}{G}{G}. If you don't, you lose the game."))
        assertEquals("sacrifice it", yours("Mystic Remora", "Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)"))
        assertEquals("sacrifice it", yours("Mogg War Marshal", "At the beginning of your upkeep, if this permanent came under your control since the beginning of your last upkeep, sacrifice it unless you pay its echo cost."))
        assertEquals("sacrifice it", yours("Stasis", "At the beginning of your upkeep, sacrifice Stasis unless you pay {U}."))
        assertEquals("it deals 8 damage to you", yours("Force of Nature", "At the beginning of your upkeep, Force of Nature deals 8 damage to you unless you pay {G}{G}{G}{G}."))
    }

    @Test fun `a plain you may is no threat, and a long one stays silent`() {
        assertEquals("", yours("Spellbook Vendor", "At the beginning of combat on your turn, you may pay {1}. When you do, create a Sorcerer Role token attached to target creature you control."))
        assertEquals("", theirs("Tidal Flats", "{U}{U}: For each attacking creature without flying, its controller may pay {1}. If that player doesn't, creatures you control blocking that creature gain first strike until end of turn."))
        assertEquals("", theirs("Lightning Bolt", "Lightning Bolt deals 3 damage to any target."))
    }
}
