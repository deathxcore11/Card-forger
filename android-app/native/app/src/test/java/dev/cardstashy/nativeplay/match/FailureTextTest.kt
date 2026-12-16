package dev.cardstashy.nativeplay.match

import org.junit.Assert.assertEquals
import org.junit.Test

/** Randall 7 Dec: Forge's own answer for the expired rules bundle (exact strings from the real engine) becomes plain words. */
class FailureTextTest {
    @Test fun staleRulesInPlainWords() =
        assertEquals(RULES_OUT_OF_DATE, failureText("exact_deck_initialization_not_admitted", listOf("rules_data_unavailable:rules_data_stale")))

    @Test fun otherFailuresAsForgeSaidThem() =
        assertEquals("exact_deck_initialization_not_admitted\ndeck_illegal", failureText("exact_deck_initialization_not_admitted", listOf("deck_illegal")))
}
