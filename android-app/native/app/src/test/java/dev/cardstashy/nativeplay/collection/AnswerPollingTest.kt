package dev.cardstashy.nativeplay.collection

import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test

class AnswerPollingTest {
    private val start = """{"q":"red deck","state":"loading"}"""
    private val building = """{"q":"red deck","state":"loading","answer":{"progress":1}}"""
    private val done = """{"q":"red deck","state":"done","answer":{"progress":2}}"""

    @Test fun reportsOnlyNewProgressAndReturnsTheCompleteDeck() = runBlocking {
        val states = ArrayDeque(listOf(start, building, building, building, done))
        val seen = mutableListOf<String>()
        val result = CollectionEngine.awaitAnswer("red deck", start, 3000, 3000, { seen.add(it.toString()) }) {
            states.removeFirst()
        }
        assertEquals(listOf(start, building), seen)
        assertEquals(done, result.toString())
    }

    @Test fun aQuietEngineIsPacedAndKeepsTheLastUsableAnswer() = runBlocking {
        var polled = 0
        var updates = 0
        val result = CollectionEngine.awaitAnswer("red deck", building, 200, 200, { updates++ }) {
            polled++
            building
        }
        assertEquals(building, result.toString())
        assertEquals(1, updates)
        assertTrue("polled $polled times in 200 ms", polled in 1..4)
    }

    @Test fun aNewSearchSupersedesTheOldOneWithoutShowingItsProgress() = runBlocking {
        val seen = mutableListOf<String>()
        val result = CollectionEngine.awaitAnswer("red deck", start, 2000, 2000, { seen.add(it.toString()) }) {
            building.replace("red deck", "blue deck")
        }
        assertNull(result)
        assertEquals(listOf(start), seen)
    }
}
