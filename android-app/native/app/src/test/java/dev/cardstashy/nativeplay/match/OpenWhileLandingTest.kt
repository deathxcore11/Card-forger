package dev.cardstashy.nativeplay.match

import dev.cardstashy.nativeplay.engine.Card
import dev.cardstashy.nativeplay.engine.GameEvent
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.engine.Ref
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowLooper
import kotlin.coroutines.intrinsics.suspendCoroutineUninterceptedOrReturn

/**
 * The table answers faster (measured on nine real matches: it took no tap for 800 to 1,100 ms after each land of yours). Your land
 * flies to its place while the table already takes your next card; a land of the CPU's keeps the table until it is down. A card you
 * let go a moment too early is played as the table opens, once, and only in time.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class OpenWhileLandingTest {
    private fun card(id: Int, name: String, type: String, controller: Int, zone: String = "Battlefield", cost: String = "") =
        Card(id = id, zone = zone, owner = controller, controller = controller, hidden = false, name = name, type = type, manaCost = cost, text = "",
            power = if (type.contains("Creature")) 2 else null, toughness = if (type.contains("Creature")) 2 else null, tapped = false, attacking = false, blocking = false,
            damage = 0, summoningSick = false, token = false, counters = emptyMap(), keywords = emptyList(), attachedTo = null, blockingIds = emptyList())
    private fun ev(seq: Long, type: String, player: Int?, card: Ref, from: String? = null, to: String? = null) =
        GameEvent(seq, type, 6, "MAIN1", player, card, null, null, emptyList(), emptyList(), emptyList(), from, to, null, null, null, null)

    @Suppress("UNCHECKED_CAST")
    private fun <T> field(c: MatchController, name: String) = MatchController::class.java.getDeclaredField(name).apply { isAccessible = true }.get(c) as T
    private fun set(c: MatchController, name: String, v: Any?) = MatchController::class.java.getDeclaredField(name).apply { isAccessible = true }.set(c, v)

    private val base = MatchState.parse(javaClass.classLoader!!.getResource("table/snap-main.json")!!.readText())!!
    private val me = base.viewer; private val cpu = base.cpu.id
    private val bears = card(950, "Memnite", "Artifact Creature — Construct", me, "Hand", "{0}")
    private fun land(who: Int) = card(960, "Forest", "Basic Land — Forest", who)

    /** [who]'s Forest goes from the hand to the table in one poll, and Forge waits for you after it with the Memnite playable. */
    private fun boards(who: Int): Pair<MatchState, MatchState> {
        fun board(down: Boolean, rev: Long, events: List<GameEvent>) = base.copy(status = "running", busy = false, prompt = null, stack = emptyList(), events = events, revision = rev,
            activePlayer = me, priorityPlayer = me, inputType = "InputPassPriority", selection = base.selection.copy(cards = emptySet(), targetCards = emptySet(), actionable = setOf(950), affordability = mapOf(950 to "available")),
            players = base.players.map { p -> p.copy(battlefield = if (down && p.id == who) listOf(land(who)) else emptyList(), hand = if (p.id == me) listOf(bears) else p.hand) })
        val f = Ref("card", 960, "Forest")
        return board(false, 10, emptyList()) to board(true, 11, listOf(ev(101, "zone", who, f, "Hand", "Battlefield"), ev(102, "land", who, f)))
    }

    private fun run(who: Int, body: (MatchController, step: (Long) -> Unit) -> Unit) {
        val (before, after) = boards(who)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val c = MatchController(scope, "{}")
        try {
            set(c, "gatePassed", true); set(c, "mulliganSeen", true); set(c, "answeredMulligan", true); set(c, "lastSeq", 100L); set(c, "latest", after)
            field<MutableStateFlow<MatchState?>>(c, "_shown").value = before
            field<MutableStateFlow<Stage>>(c, "_stage").value = Stage.PLAYING
            field<Channel<MatchState>>(c, "snapshots").trySend(after)
            field<java.util.concurrent.atomic.AtomicInteger>(c, "queue").incrementAndGet()
            val play = MatchController::class.java.getDeclaredMethod("play", kotlin.coroutines.Continuation::class.java).apply { isAccessible = true }
            scope.launch { suspendCoroutineUninterceptedOrReturn<Any?> { cont -> play.invoke(c, cont) } }
            body(c) { ShadowLooper.idleMainLooper(it, java.util.concurrent.TimeUnit.MILLISECONDS) }
        } finally { scope.cancel() }
    }
    private fun open(c: MatchController) = c.live.value && c.travel.value == null && c.beat.value == null && c.trigger.value == null

    @Test fun yourLandStillFliesWhileTheTableIsOpen() = run(me) { c, step ->
        step(20)
        assertTrue("the table takes your next card at once", open(c))
        assertEquals("and the land is in the air", 960, c.landing.value?.travel?.cardId)
        assertTrue("on its way to its place on the board", c.shown.value!!.me.battlefield.any { it.id == 960 })
        step(Director.TO_GROUP_MS - 60); assertNotNull("it finishes its flight", c.landing.value)
        step(80); assertNull("then it is down", c.landing.value)
    }

    @Test fun theCpusLandKeepsTheTableUntilItIsDown() = run(cpu) { c, step ->
        var flew = false
        for (t in 0..400) { step(10); assertNull(c.landing.value); if (c.travel.value != null) { flew = true; assertTrue(!open(c)) } }
        assertTrue("the CPU's land was told", flew); assertTrue(open(c))
    }

    @Test fun aCardLetGoTooEarlyIsPlayedOnceAsTheTableOpens() = run(cpu) { c, step ->
        while (c.travel.value == null) step(10)
        step(300)
        assertTrue(c.cardSoon(950)); assertTrue("not while the CPU's land is told", !c.sending.value)
        var waited = 0
        while (!c.sending.value && waited < 3000) { step(10); waited += 10; if (!c.sending.value) assertTrue("the table was still telling the land", !open(c)) }
        assertTrue("sent when it was down", c.sending.value)
        assertNull("and forgotten", field<Any?>(c, "wanted"))
    }

    @Test fun aCardThatIsNotYoursOrComesTooLateIsLeftAlone() = run(cpu) { c, step ->
        while (c.travel.value == null) step(10)
        assertTrue("no card of yours", !c.cardSoon(12345))
        // The CPU's move is told for longer than the wish lasts.
        assertTrue(c.cardSoon(950))
        field<Any>(c, "wanted").let { w -> w.javaClass.getDeclaredField("at").apply { isAccessible = true }.set(w, android.os.SystemClock.elapsedRealtime() - 5_000L) }
        repeat(300) { step(10); assertTrue("too late, nothing is cast for you", !c.sending.value) }
        assertTrue(open(c))
    }

    @Test fun aTouchTakesYourSpellDownOnlyOnceItIsUp() {
        assertEquals("just gone up: the rest of its rise and its shrink", Director.POP_GROW_MS - 100 + Director.POP_SHRINK_MS, MatchController.popLeft(100))
        assertEquals("held large: only its shrink", Director.POP_SHRINK_MS, MatchController.popLeft(Director.POP_GROW_MS + 200))
        assertEquals("already going down: what is left", 50L, MatchController.popLeft(Director.POP_MS - 50))
    }
}
