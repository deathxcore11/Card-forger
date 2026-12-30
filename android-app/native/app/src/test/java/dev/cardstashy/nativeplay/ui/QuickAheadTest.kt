package dev.cardstashy.nativeplay.ui

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.engine.ForgeService
import dev.cardstashy.nativeplay.match.Pick
import dev.cardstashy.nativeplay.match.QuickPlay
import dev.cardstashy.nativeplay.match.QuickPower
import dev.cardstashy.nativeplay.play.TableDecks
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import java.io.File
import java.nio.file.Files

/** Play home's Play opens the match on the press: the opponent is chosen while the deck stands on the stage, one per match, for that deck only. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class QuickAheadTest {
    private val app = RuntimeEnvironment.getApplication()
    private lateinit var free: List<TableDecks.Deck>
    @Suppress("UNCHECKED_CAST")
    private val status = ForgeService::class.java.getDeclaredField("_status").apply { isAccessible = true }.get(ForgeService) as MutableStateFlow<ForgeService.Status>
    private val before = status.value

    @Test fun aBusyRandomBuilderCannotHoldUpThePicker() = runBlocking {
        val cached = listOf(JsonObject())
        assertEquals(cached, QuickAhead.readyBuilds { cached })
        val skipped = withTimeout(1500) { QuickAhead.readyBuilds { kotlinx.coroutines.delay(20_000); cached } }
        assertTrue(skipped.isEmpty())
    }

    @Before fun set() {
        QuickAhead.reset(); QuickPower.reset()
        QuickPower.engine = { _, l -> JsonArray().apply { l.forEach { d -> add(JsonObject().apply { addProperty("power", 40 + Math.floorMod(d.toString().hashCode(), 20)); addProperty("bracket", 2) }) } } }
        free = TableDecks.freeFrom(JsonParser.parseString(app.assets.open("play/free-decks.json").bufferedReader().readText()).asJsonObject)
        TableDecks.free.value = free
        // The day's tournament lists, already on the device: no network in this test.
        File(app.filesDir, "meta-EDH.json").writeText("""{"decks":[]}""")
        // The real engine, once for the class: the choice asks it whether it knows every card.
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        status.value = ForgeService.Status.Ready(0, 0, null)
    }
    @After fun back() { QuickAhead.reset(); QuickPower.reset(); TableDecks.free.value = null; status.value = before }

    private fun table(p: Pick.Soon) = runBlocking { withTimeout(30_000) { p.table.await() } }

    @Test fun `the opponent chosen while you looked is the one you meet`() {
        QuickAhead.prepare(app, free[0], null, pictures = false)
        val soon = QuickAhead.take(app, free[0], null)
        val t = table(soon)
        assertEquals(free[0].name, soon.name); assertEquals("Commander", t.format); assertTrue(t.quick)
        assertEquals(free[0].id, t.id); assertNotEquals("the CPU brings another deck", free[0].id, t.cpu.get("id").asString)
        assertEquals("the versus screen shows your deck's picture at once", t.cover, soon.cover)
    }

    @Test fun `every match has its own opponent, and Play never waits for the page`() {
        val a = QuickAhead.take(app, free[1], null); val b = QuickAhead.take(app, free[1], null)
        assertNotSame(a.table, b.table); table(a); table(b)
    }

    @Test fun `turning on stops the last choice and keeps the new one`() {
        QuickAhead.prepare(app, free[2], null, pictures = false)
        QuickAhead.prepare(app, free[3], null, pictures = false)
        val soon = QuickAhead.take(app, free[3], null)
        assertEquals(free[3].id, table(soon).id)
        // The same deck asked for again (the page redraws) is one choice, not a second.
        QuickAhead.prepare(app, free[4], null, pictures = false); val once = QuickAhead.take(app, free[4], null)
        QuickAhead.prepare(app, free[4], null, pictures = false); QuickAhead.prepare(app, free[4].copy(raw = free[4].raw.deepCopy()), null, pictures = false)
        val again = QuickAhead.take(app, free[4], null); assertNotSame(once.table, again.table); assertEquals(free[4].id, table(again).id)
    }

    /** The home's own Play on a free deck, through to the cards in hand, on the real rules engine. ENGINE_ROOT = the unpacked engine. */
    @Test fun `a free deck on the home deals a real match`() {
        for (d in free) {
            QuickAhead.prepare(app, d, null, pictures = false)
            val pick = table(QuickAhead.take(app, d, null))
            val s = runBlocking { QuickPlay.setup(app, pick, dev.cardstashy.nativeplay.match.DemoDecks.load(app)) }
            assertTrue("${d.name}: $s", s is QuickPlay.Setup.Ready)
            val session = dev.cardstashy.nativeplay.match.LocalSession(ForgeService.open((s as QuickPlay.Setup.Ready).input, 11L))
            try {
                var hand = 0; var said = ""; val end = System.currentTimeMillis() + 30_000
                while (hand < 7 && System.currentTimeMillis() < end) { Thread.sleep(40)
                    said = session.call("GET", "/state", null).body(); hand = runCatching { dev.cardstashy.nativeplay.engine.MatchState.parse(said)!!.me.hand.size }.getOrDefault(0) }
                assertEquals("${d.name} against ${pick.cpu.get("name")}: cards in hand (${said.take(700)})", 7, hand)
            } finally { runCatching { session.close() } }
        }
    }
}
