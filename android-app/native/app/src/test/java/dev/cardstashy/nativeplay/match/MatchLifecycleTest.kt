package dev.cardstashy.nativeplay.match

import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.engine.MatchState
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class MatchLifecycleTest {
    private val owner = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val raw = javaClass.classLoader!!.getResource("table/snap-main.json")!!.readText()
    private val entered = CountDownLatch(1)
    private val release = CountDownLatch(1)
    private val closes = AtomicInteger()
    private val reads = AtomicInteger()
    private lateinit var controller: MatchController

    private fun block() {
        entered.countDown()
        check(release.await(5, TimeUnit.SECONDS))
    }

    private fun start(blockStartup: Boolean = false) {
        val end = JsonParser.parseString(raw).asJsonObject.apply { addProperty("status", "finished") }.toString()
        controller = MatchController(owner, "{}") {
            if (blockStartup) block()
            object : EngineSession {
                override fun call(method: String, path: String, body: String?): Reply {
                    reads.incrementAndGet()
                    block()
                    return Reply(200, end)
                }
                override fun close() { closes.incrementAndGet() }
            }
        }
        controller.start()
        assertTrue(entered.await(5, TimeUnit.SECONDS))
    }

    private fun unblockAndJoin() {
        val poller = MatchController::class.java.getDeclaredField("poller").apply { isAccessible = true }.get(controller) as Job
        release.countDown()
        runBlocking { withTimeout(5000) { poller.join() } }
    }

    @After fun cleanup() {
        release.countDown()
        if (::controller.isInitialized) controller.close()
        owner.cancel()
    }

    @Test fun aSessionThatFinishesOpeningAfterExitIsClosedExactlyOnce() {
        start(blockStartup = true)
        controller.close()
        unblockAndJoin()
        controller.close()
        assertEquals(1, closes.get())
        assertEquals(0, reads.get())
        assertTrue(owner.isActive)
    }

    @Test fun aReadThatFinishesAfterExitCannotRecordOrPublishTheMatch() {
        start()
        val finished = AtomicInteger()
        controller.onFinished = { _, _, _ -> finished.incrementAndGet() }
        controller.close()
        unblockAndJoin()
        assertEquals(0, finished.get())
        assertNull(controller.firstHand.value)
        assertEquals(1, closes.get())
    }

    @Test fun aBlockedFirstReadTimesOutWithoutWaitingForTheFirstBoard() {
        start()
        val since = MatchController::class.java.getDeclaredField("hostWaitingSince").apply { isAccessible = true }.getLong(controller)
        controller.watchOnce(since + MatchController.HOST_WAIT_MS - 1)
        assertEquals(Stage.STARTING, controller.stage.value)
        controller.watchOnce(since + MatchController.HOST_WAIT_MS)
        unblockAndJoin()
        assertEquals(Stage.FAILED, controller.stage.value)
        assertEquals(HOST_UNAVAILABLE, controller.failure.value)
        assertNull(controller.firstHand.value)
        assertFalse(controller.live.value)
    }

    @Test fun aStaleTapCannotBeReplayedOnAnotherPriorityDecision() {
        val s = MatchState.parse(raw)!!.copy(inputType = "InputPassPriority", prompt = null, busy = false)
        val next = s.copy(revision = s.revision + 1)
        assertTrue(MatchController.sameDecision(s, next))
        assertFalse(MatchController.sameDecision(s, next.copy(turn = s.turn + 1)))
        assertFalse(MatchController.sameDecision(s, next.copy(phase = "another step")))
        assertFalse(MatchController.sameDecision(s, next.copy(activePlayer = -1)))
        assertFalse(MatchController.sameDecision(s, next.copy(busy = true)))
        assertFalse(MatchController.sameDecision(s, next.copy(status = "finished")))
    }
}
