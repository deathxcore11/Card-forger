package dev.cardstashy.nativeplay.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import java.io.File

/** launch-screens-app-1207.md: the report payload, the licence texts, and a game's renderer dying without closing the app. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class LaunchScreensTest {
    @Test fun reportPayloadIsExactlyTheFiveFields() {
        val p = PlayerReport.payload("u-1", "bio", "  rude bio  ", "profile", true)
        assertEquals(setOf("target", "reason", "note", "source", "block"), p.keySet())
        assertEquals("u-1", p.get("target").asString); assertEquals("bio", p.get("reason").asString); assertEquals("rude bio", p.get("note").asString)
        assertEquals("profile", p.get("source").asString); assertEquals(true, p.get("block").asBoolean)
    }
    @Test fun badBehaviourInAMatchSendsMatch() {
        val key = PlayerReport.REASONS.first { it.second == "Bad behaviour in a match" }.first
        assertEquals("match", key)
        assertEquals("match", PlayerReport.payload("u", key, "", "request", false).get("reason").asString)
    }
    @Test fun reasonsAreTheFiveServerKeys() = assertEquals(listOf("name", "bio", "requests", "match", "other"), PlayerReport.REASONS.map { it.first })
    @Test fun noteStopsAt300() = assertEquals(300, PlayerReport.payload("u", "other", "x".repeat(400), "profile", false).get("note").asString.length)
    @Test fun oldServerSaysReportingIsNotOpen() {
        assertEquals("Reporting isn’t open yet. Try again after the next update.", PlayerReport.problem(Exception("Unknown community action")))
        assertEquals("You can report 10 players a day.", PlayerReport.problem(Exception("You can report 10 players a day.")))
    }
    @Test fun everyLicenceTextShips() {
        val dir = File("../licences")
        for (e in Licences.ALL) for (f in e.files) assertTrue("${e.name}: $f", dir.resolve(f).let { it.isFile && it.length() > 100 })
        assertTrue(Licences.ALL.any { it.name == "Forge" && it.licence == "GPL 3.0" })
    }
    @Test fun rendererGoneKeepsTheAppAndStopsTheGame() {
        val web = android.webkit.WebView(RuntimeEnvironment.getApplication())
        var stopped = 0
        assertTrue(GameRenderer.gone("duel-summoner", web, null) { stopped++ })
        assertEquals(1, stopped)
        GameRenderer.release(web) // AndroidView's onRelease after the crash: no second destroy
        assertEquals("game duel-summoner didCrash true rendererPriorityAtExit -1", dev.cardstashy.nativeplay.FreezeReport.gameCrashLine("duel-summoner", true, -1))
    }
}
