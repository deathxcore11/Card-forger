package dev.cardstashy.nativeplay.match

import dev.cardstashy.nativeplay.play.MatchFacts
import android.os.SystemClock
import android.util.Log
import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.engine.ForgeService
import dev.cardstashy.nativeplay.engine.Card
import dev.cardstashy.nativeplay.engine.GameEvent
import dev.cardstashy.nativeplay.engine.MatchState
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/** One CPU action shown in the sidebar feed. */
data class Beat(
    val kind: Kind, val title: String, val cardId: Int?, val cardName: String?, val detail: String?,
    val lifeFrom: Int? = null, val lifeTo: Int? = null, val durationMs: Long = 0,
    /** Better table scene 6: the card names inside [detail] that the caption draws in gold (the spell's targets). */
    val marks: List<String> = emptyList(),
) {
    enum class Kind { LAND, ACTION, AFFECTS_YOU }
}

data class Banner(val text: String, val yours: Boolean)

enum class Stage { STARTING, TOSS, MULLIGAN, INTRO, PLAYING, FINISHED, FAILED }

/**
 * The table's pace, owned by the client (standing rule): Forge's snapshots are queued and shown
 * at human speed. Nothing from turn 1 is drawn before the keep; then a beat and the turn banner;
 * then each CPU action alone in the feed for its tier (land 0.9 s, other 2.4 s, affects you 3.6 s),
 * 0.25 s apart. A decision for you waits with no timer. Skipping or delaying never changes the game:
 * the queue only decides when a snapshot is shown, and every action goes against Forge's latest revision.
 */
const val NO_RESULT = "This match hit a choice the app cannot play yet. It will not count."

class MatchController(scope: CoroutineScope, val input: String, private val remote: (() -> EngineSession)? = null) {
    // A rematch reuses the screen's scope. Its predecessor must take every pending action with it.
    private val scope = CoroutineScope(scope.coroutineContext + SupervisorJob(scope.coroutineContext[Job]))
    private val sessionLock = Any()
    @Volatile private var closed = false
    @Volatile private var hostWaitingSince = -1L

    companion object {
        /** The hold a stack item open for reading puts on the clock and the auto-pass (ui/StackReader.kt). */
        const val STACK_READ = "stackread"
        const val LAND_MS = 900L; const val ACTION_MS = 2400L; const val AFFECTS_MS = 3600L
        const val ACTION_FLOOR_MS = 1500L; const val AFFECTS_FLOOR_MS = 2400L
        const val GAP_MS = 250L; const val BACKLOG = 3; const val STEP_GAP_MS = 120L
        /** Rows kept for "Last moves" (the table shows the newest three; the rest feed nothing else). */
        const val LAST_MOVES = 12
        const val INTO_HAND_MS = 600L; const val QUIET_MS = 1000L; const val FIRST_BANNER_MS = 1600L; const val BANNER_MS = 1400L
        private const val TAG = "MatchController"
        internal const val HOST_WAIT_MS = 30_000L

        /** A revision can advance while the host updates its clock. Never repeat a tap on a new decision. */
        internal fun sameDecision(before: MatchState, now: MatchState): Boolean =
            now.waitingOnMe && now.revision >= before.revision &&
                now.copy(revision = before.revision, afk = before.afk) == before
        /** How long a hand card let go over the closed table is still wanted. */
        private const val WANTED_MS = 1_500L
        /** How long your spell still needs in its close look once touched, [at] ms into it: up first, then its shrink. */
        internal fun popLeft(at: Long): Long = (Director.POP_GROW_MS - at).coerceAtLeast(0L) + minOf(Director.POP_SHRINK_MS, (Director.POP_MS - at).coerceAtLeast(0L))
        /** T5: the legs that end on the board (the card shows there once its leg starts). */
        private val LANDING = setOf(Director.Leg.TO_SLOT, Director.Leg.TO_HOST, Director.Leg.TO_GROUP)
    }

    private val _shown = MutableStateFlow<MatchState?>(null); val shown: StateFlow<MatchState?> = _shown
    private val _beat = MutableStateFlow<Beat?>(null); val beat: StateFlow<Beat?> = _beat
    /** A TRIGGER SHOWS ITSELF: the trigger beat the table draws now (source lift, its stack item held, the result landing). */
    private val _trigger = MutableStateFlow<TriggerMoment?>(null); val trigger: StateFlow<TriggerMoment?> = _trigger
    /** 0.4.59 T5, the cast travels: the leg the table draws now (taps, to the stack, the rest, to its slot, host or group). */
    private val _travel = MutableStateFlow<TravelMoment?>(null); val travel: StateFlow<TravelMoment?> = _travel
    /** Your own card on its last leg to the table while Forge already waits for your next move: it finishes its flight and the table takes the next tap. */
    private val _landing = MutableStateFlow<TravelMoment?>(null); val landing: StateFlow<TravelMoment?> = _landing
    private var landingJob: Job? = null
    private var momentKey = 0L
    /** Stack ids Forge reported as triggers ("trigger" events), so the table can call them "Trigger" and hold them to read. */
    private val triggerIds = HashSet<Int>()
    /** When each stack item was first on screen: a trigger's item stays readable [Director.STACK_HOLD_MS] before it is passed for you. */
    private val stackSeenAt = HashMap<Int, Long>()
    private val _banner = MutableStateFlow<Banner?>(null); val banner: StateFlow<Banner?> = _banner
    private val _stage = MutableStateFlow(Stage.STARTING); val stage: StateFlow<Stage> = _stage
    /** The coin (play-forge-pregame.js reveal): who Forge already committed to start and whether it was a flip. Shown in full before the opening hand. */
    class Toss(val youFirst: Boolean, val flip: Boolean)
    private val _toss = MutableStateFlow<Toss?>(null); val toss: StateFlow<Toss?> = _toss
    private var tossDone: CompletableDeferred<Unit>? = null
    /** The table calls this when the coin has landed and been read; the opening hand follows. */
    fun tossFinished() { tossDone?.complete(Unit) }
    private val _sending = MutableStateFlow(false); val sending: StateFlow<Boolean> = _sending
    private val _live = MutableStateFlow(false); val live: StateFlow<Boolean> = _live // shown == latest and Forge waits on you
    private val _failure = MutableStateFlow<String?>(null); val failure: StateFlow<String?> = _failure
    private val _log = MutableStateFlow<List<String>>(emptyList()); val log: StateFlow<List<String>> = _log
    /** LAST MOVES (Every Result Names Its Cause): each result as it lands, newest last, with the card that did it. The table shows the last three. */
    private val _moves = MutableStateFlow<List<Director.Line>>(emptyList()); val moves: StateFlow<List<Director.Line>> = _moves
    /**
     * Cards held in exile by a permanent: exiled card id to the id of the card whose own words exiled it "until it leaves the
     * battlefield" (Forge moved the card to exile while that item resolved; the bridge does not send the link itself). Dropped as
     * soon as either is no longer where it was. Read by the director (the card comes back) and the table (it sits under its holder).
     */
    private val _held = MutableStateFlow<Map<Int, Int>>(emptyMap()); val held: StateFlow<Map<Int, Int>> = _held
    /** The phase lights you stopped at (the table's track): priority there is never passed for you. */
    /**
     * A phase light (approved calm v2: tap a light, an orange ring) is Forge's own phase stop (forge-session.mjs setPhaseStop):
     * for the seat whose turn the track shows, off → pinned for the match → off. A bridge without phaseStops offers none.
     */
    fun toggleStop(label: String) {
        val st = latest ?: return
        val stops = st.phaseStops ?: return
        val phase = dev.cardstashy.nativeplay.ui.STOP_PHASE[label] ?: return
        val seat = if (st.activePlayer == st.viewer) "you" else "opponent"
        setting("phaseStop") { addProperty("seat", seat); addProperty("phase", phase); addProperty("mode", if (stops.containsKey("$seat:$phase")) "off" else "pinned") }
    }

    /** forge-table.mjs switchMode: Smart or Full Control; auto-pay keeps your own setting (the engine resets it on a switch, so it is put back). */
    fun setMode(mode: String) {
        val keep = if (autoPayHeld != AutoPayHeld.NO) true else latest?.autoPay
        if (!setting("controlMode") { addProperty("value", mode) }) return
        if (keep == null) return
        scope.launch {
            val until = SystemClock.elapsedRealtime() + 3000
            while (SystemClock.elapsedRealtime() < until && latest?.controlMode != mode) delay(100)
            val now = latest
            if (now?.controlMode == mode && now.autoPay != null && now.autoPay != keep) setting("autoPay") { addProperty("value", keep) }
        }
    }
    /** native-panel.mjs "Attack all": each offered creature joins in turn, while Forge still asks for attackers. */
    fun attackAll(ids: List<Int>) { scope.launch { for (id in ids) { val now = latest ?: break; if (now.inputType != "InputAttack" || now.prompt != null || now.lastActionError != null) break
        if (now.card(id)?.attacking == true) continue; if (!awaitLive()) break; card(id); awaitSettled(now.revision) } } }
    /** forge-table.mjs unblock: Forge drops a blocker clicked again while its attacker is in focus. */
    fun unblock(blocker: Int, attacker: Int) { scope.launch { val s = latest ?: return@launch; if (s.inputType != "InputBlock" || s.prompt != null) return@launch
        card(attacker); if (!awaitSettled(s.revision)) return@launch; val now = latest ?: return@launch
        if (now.inputType != "InputBlock" || now.prompt != null || now.lastActionError != null) return@launch; if (awaitLive()) { card(blocker); if (awaitSent() && latest?.card(blocker)?.blocking != true) pairs.remove(blocker) } } }
    /**
     * Better table scene 4, "No blocks" after blocks were made: each of your blocks is taken back the way Forge drops one (its
     * attacker, then the blocker), then the empty declaration is sent. Stops, sending nothing more, if a block does not come off.
     */
    fun noBlocks() { scope.launch {
        repeat(16) {
            val s = latest ?: return@launch; if (s.inputType != "InputBlock" || s.prompt != null) return@launch
            val b = paired(s).me.battlefield.firstOrNull { it.blocking } ?: run { if (awaitLive()) ok(); return@launch }
            val a = b.blockingIds.firstOrNull() ?: run { say("Block not taken back. Try again."); return@launch }
            if (!clickPair(a, b.id) || latest?.card(b.id)?.blocking == true) { say("Block not taken back. Try again."); return@launch }
            pairs.remove(b.id)
        }
    } }
    /**
     * forge-table.mjs dropCombat (block): Forge pairs a block as two clicks, the attacker and then the blocker. A creature
     * already blocking another attacker leaves that block first (it blocks one), and a block that does not take says so.
     */
    fun block(blocker: Int, attacker: Int) { scope.launch {
        val s = latest ?: return@launch; if (s.inputType != "InputBlock" || s.prompt != null) return@launch
        val me = s.card(blocker) ?: return@launch
        val was = me.blockingIds.firstOrNull()
        if (me.blocking && was == attacker) return@launch
        if (me.blocking && was != null) { if (!clickPair(was, blocker) || latest?.card(blocker)?.blocking == true) { say("Block not assigned. Try again."); return@launch }; pairs.remove(blocker) }
        // A block Forge refuses says why when the cards show it (flying, tapped, can't block), else the site's line.
        fun refused() = say(s.card(attacker)?.let { dev.cardstashy.nativeplay.ui.blockRefusal(it, me) ?: "${me.name} can’t block ${it.name}." } ?: "Block not assigned. Try again.")
        if (!clickPair(attacker, blocker)) { refused(); return@launch }
        val now = latest ?: return@launch
        if (now.card(blocker)?.blocking == true) { pairs[blocker] = attacker; latest = paired(now); _shown.value?.let { if (it.revision == now.revision) show(latest!!) } }
        else if (now.inputType == "InputBlock" && now.prompt == null) refused()
    } }

    /**
     * Who blocks whom. The app's engine marks a blocker but does not name its attacker (the host's names it as blockingIds), so
     * the table fills it in: your own pairings as you make them, the attacker Forge has in focus when you tap a creature
     * ("Select creatures to block Savannah Lions (117) …"), and Forge's block events once blocks are declared.
     */
    private val pairs = java.util.concurrent.ConcurrentHashMap<Int, Int>()
    internal fun paired(st: MatchState): MatchState {
        val field = st.players.flatMap { it.battlefield }
        if (field.none { it.blocking }) { if (st.inputType != "InputBlock") pairs.clear(); return st }
        val attackers = field.filter { it.attacking }.map { it.id }.toSet()
        for (e in st.events) if (e.type == "block" && e.turn == st.turn) for ((b, a) in e.blockers) if (a != null && a in attackers) pairs[b.id] = a
        if (field.none { it.blocking && it.blockingIds.isEmpty() }) return st
        val focus = if (st.inputType == "InputBlock") Regex("\\((\\d+)\\)").find(st.message)?.groupValues?.get(1)?.toIntOrNull()?.takeIf { it in attackers } else null
        fun pairOf(c: Card): Int? = pairs[c.id]?.takeIf { it in attackers }
            ?: (if (c.controller == st.viewer && focus != null) focus.also { pairs[c.id] = it } else null)
            ?: attackers.singleOrNull()
        return st.copy(players = st.players.map { p -> p.copy(battlefield = p.battlefield.map { c ->
            if (c.blocking && c.blockingIds.isEmpty()) pairOf(c)?.let { c.copy(blockingIds = listOf(it)) } ?: c else c }) })
    }
    /** Two clicks Forge reads as one pairing; the second only when Forge took the first and still asks the same question. */
    private suspend fun clickPair(first: Int, second: Int): Boolean {
        if (!awaitLive()) return false
        val input = latest?.inputType
        card(first); if (!awaitSent()) return false
        val now = latest ?: return false
        if (now.inputType != input || now.prompt != null || now.lastActionError != null) return false
        if (!awaitLive()) return false
        card(second); return awaitSent()
    }
    /** The last action has gone through (send() clears its flag once Forge has moved on, never later than 4 s). */
    private suspend fun awaitSent(): Boolean = withTimeoutOrNull(6000) { _sending.first { !it } } != null
    /** A short line over the table ("Block not assigned. Try again."), gone after a few seconds. */
    private val _note = MutableStateFlow<String?>(null); val note: StateFlow<String?> = _note
    private val _told = MutableStateFlow<String?>(null); val told: StateFlow<String?> = _told
    /** Better table scene 1: a choice's result on the table ("Scry: 0 top, 1 bottom") for TABLE_BUBBLE_MS. */
    fun tell(text: String) { scope.launch(Dispatchers.Main) { _told.value = text; delay(dev.cardstashy.nativeplay.ui.TABLE_BUBBLE_MS); if (_told.value == text) _told.value = null } }
    private fun say(text: String) { scope.launch(Dispatchers.Main) { _note.value = text; delay(3500); if (_note.value == text) _note.value = null } }
    /** The last line of Forge's the table has said: Forge keeps it in every later state, and it is said once. */
    private var noticeSaid: dev.cardstashy.nativeplay.engine.Notice? = null
    /** The board you sent your blocks or attacks from. Forge still asking for them on its next board means it refused: it says why every time. */
    @Volatile private var declaredFrom: MatchState? = null
    private suspend fun awaitLive(): Boolean = withTimeoutOrNull(4000) { _live.first { it } } != null
    private suspend fun awaitSettled(from: Long): Boolean = withTimeoutOrNull(4000) { while (true) { val l = latest; if (l != null && l.revision > from && !l.busy && !_sending.value) break; delay(50) }; true } == true
    fun setAutoPay(on: Boolean) { autoPayHeld = AutoPayHeld.NO; setting("autoPay") { addProperty("value", on) } }
    /** Forge's own yield on a triggered ability: passes while it is on top, until your next turn. */
    fun yieldSource(id: Int, on: Boolean) { setting("yieldSource") { addProperty("id", id); addProperty("value", on) } }

    /** A settings command (forge-session.mjs SETTINGS_OPS): accepted at once, never waits for a new revision, never while Forge works or asks. */
    private fun setting(op: String, fill: JsonObject.() -> Unit): Boolean {
        val st = latest ?: return false
        if (st.prompt != null || st.inputType == "InputLockUI" || st.busy || _sending.value) return false
        val body = JsonObject().apply { addProperty("revision", st.revision); addProperty("op", op); fill() }
        scope.launch(Dispatchers.IO) {
            try { val r = session?.call("POST", "/action", body.toString()); if (r != null && r.status() != 202) Log.i(TAG, "setting $op -> ${r.status()} ${r.body()}") }
            catch (t: Throwable) { Log.w(TAG, "setting", t) }
        }
        return true
    }
    val intents by lazy { dev.cardstashy.nativeplay.ui.TableIntents(card = { card(it) }, stack = { stackItem(it) }, player = { player(it) }, ok = { ok() }, cancel = { cancel() }, reply = { id, v, i, a -> reply(id, v, i, a) },
        stop = { toggleStop(it) }, attackAll = { attackAll(it) }, unblock = { b, a -> unblock(b, a) }, noBlocks = { noBlocks() }, block = { b, a -> block(b, a) }, mode = { setMode(it) }, autoPay = { setAutoPay(it) }, yieldSource = { id, on -> yieldSource(id, on) }, note = { say(it) }, told = { tell(it) }, cardSoon = { cardSoon(it) }, payLife = { payLife() }) }
    val timings = MutableStateFlow<Map<String, Long>>(emptyMap())

    /** match-facts.js for this match, and the finished-match hook (play:match-recorded). */
    val facts = MatchFacts()
    @Volatile private var playedFrom: Long? = null
    @Volatile private var recorded = false
    var onFinished: ((MatchState, MatchFacts, Long?) -> Unit)? = null
    /** One line the table says as play begins (a companion that has to stay in the sideboard). */
    var opening: String? = null

    @Volatile private var session: EngineSession? = null
    @Volatile private var latest: MatchState? = null
    /** A Story lesson's engine keeps your opening seven (setup.noMulligan): Forge never asks, so there is no keep to wait for. */
    private val keepsOpeningHand = runCatching { com.google.gson.JsonParser.parseString(input).asJsonObject.getAsJsonObject("input")
        ?.getAsJsonObject("setup")?.get("noMulligan")?.asBoolean == true }.getOrDefault(false)
    /** You have answered the opening hand (keep, or the cards to bottom). Until then no later snapshot is shown, in every mode. */
    @Volatile private var answeredMulligan = keepsOpeningHand
    /**
     * Randall's 19 Nov recording (0.4.98, Quick Play, CPU first): the table opened with the CPU's Mountain already down and no play
     * shown. A Keep's send used to draw the newest board itself when it came back, past the opening and the director. While this
     * is set, only the pacing loop draws.
     */
    @Volatile private var keepInFlight = false
    private val snapshots = Channel<MatchState>(Channel.UNLIMITED)
    /** Your opening hand's names as soon as Forge deals it (read off the polled board, before the table shows it): the art gate waits for these. */
    private val _firstHand = MutableStateFlow<List<String>?>(null); val firstHand: StateFlow<List<String>?> = _firstHand
    private var skip: CompletableDeferred<Unit>? = null
    private var lastSeq = 0L
    private var poller: Job? = null
    private var player: Job? = null
    private var autoJob: Job? = null
    private var bannerJob: Job? = null
    /** Snapshots waiting to be shown. Counted on the polling thread and the main thread both, so atomic: a plain count
     *  drifted, and a drifted count kept a decision from ever going live after your tap (a stuck table). */
    private val queue = java.util.concurrent.atomic.AtomicInteger(0)
    private val queued get() = queue.get()

    fun start() {
        if (closed || poller != null) return
        dev.cardstashy.nativeplay.ui.resetMatchDecisions()
        // Better table review: no tile tag from an earlier match (Forge's card ids repeat) hangs on in this one.
        dev.cardstashy.nativeplay.ui.TileTags.clearAll(); dev.cardstashy.nativeplay.ui.AskWords.played = null
        poller = scope.launch(Dispatchers.IO) {
            val t0 = SystemClock.elapsedRealtime()
            val s: EngineSession = try { remote?.invoke() ?: LocalSession(ForgeService.start(input)) } catch (t: Throwable) {
                if (!isActive || closed) return@launch
                Log.e(TAG, "start failed", t)
                _failure.value = if (remote != null) HOST_UNAVAILABLE else t.message ?: "The match couldn’t start."
                _stage.value = Stage.FAILED
                return@launch
            }
            // start() can finish after the owner left. Either close() takes this session or we do.
            val attached = synchronized(sessionLock) {
                if (closed || !isActive) false else { session = s; true }
            }
            if (!attached) { s.close(); return@launch }
            val started = SystemClock.elapsedRealtime() - t0
            poll(s, t0, started)
        }
        player = scope.launch(Dispatchers.Main) { play() }
        startWatch()
    }

    /** How long a payment with nothing listed to pay it with is read again before it is believed (it takes Forge 2 to 40 ms). */
    private val OPENING_MS = 160L
    /** A tap has gone to Forge: read the board now, and quickly until [eagerUntil] or its answer (a revision past [eagerFrom]). */
    private val nudge = Channel<Unit>(Channel.CONFLATED)
    @Volatile private var eagerUntil = 0L
    @Volatile private var eagerFrom = 0L

    /** Forge's board, read every 50-120 ms; restarted by the stuck watch if a read never comes back. */
    private suspend fun poll(s: EngineSession, t0: Long, started: Long) {
            val job = kotlinx.coroutines.currentCoroutineContext()
            var lastRev = latest?.revision ?: -1L; var firstState = if (latest != null) 0L else -1L; var openedAt = 0L
            while (job.isActive) {
                var body: String? = null
                readAsked = SystemClock.elapsedRealtime()
                if (remote != null && hostWaitingSince < 0L) hostWaitingSince = readAsked
                val reply = try { s.call("GET", "/state", null) } catch (t: Exception) {
                    job.ensureActive()
                    Log.w(TAG, "state", t)
                    null
                }
                // A blocked read can finish after exit, or after the watch replaced this poller.
                job.ensureActive()
                if (closed || session !== s) return
                readAt = SystemClock.elapsedRealtime()
                val st = try {
                    reply?.body()?.also { body = it }?.let { MatchState.parse(it) }?.takeIf {
                        remote == null || it.status == "failed" || ((it.status == "running" || it.finished) &&
                            it.players.any { p -> p.id == it.viewer } && it.players.any { p -> p.id != it.viewer })
                    }?.let { paired(it) }
                } catch (t: Exception) { Log.w(TAG, "invalid board", t); null }
                job.ensureActive()
                if (remote != null) {
                    if (st == null) {
                        // Back off across transient failures and initialization. The watch bounds even a blocked first read.
                        delay(if (reply?.status() == 202) 250L else 1000L)
                        continue
                    }
                    hostWaitingSince = -1L
                    if (st.revision < lastRev && st.status == "running") { delay(120L); continue }
                }
                // A payment opens a few ms before Forge has worked out what can pay it: read again first. That board said "Not enough mana" for a blink.
                if (st != null && dev.cardstashy.nativeplay.ui.Affordability.opening(st)) {
                    if (openedAt == 0L) openedAt = readAt
                    if (readAt - openedAt < OPENING_MS) { delay(if (remote == null) 12L else 50L); continue } // a friend's table is read over the net
                } else openedAt = 0L
                if (st != null) {
                    // What the table showed (match-facts.js), fed every new snapshot; the match is recorded once when Forge ends it.
                    if (st.revision != lastRev || st.finished) runCatching { facts.update(MatchFacts.surface(com.google.gson.JsonParser.parseString(body).asJsonObject)) }
                    if (st.revision != lastRev) runCatching { dev.cardstashy.nativeplay.art.TableFacts.note(st) }.onFailure { Log.w(TAG, "table facts", it) }
                    if (playedFrom == null && st.turn > 0) playedFrom = SystemClock.elapsedRealtime()
                    dev.cardstashy.nativeplay.play.Presence.matchTurn = st.turn
                    if (st.finished && !recorded && job.isActive && !closed) { recorded = true; runCatching { onFinished?.invoke(st, facts, playedFrom?.let { SystemClock.elapsedRealtime() - it }) } }
                    if (firstState < 0) { firstState = SystemClock.elapsedRealtime() - t0; timings.value = mapOf("startMs" to started, "firstStateMs" to firstState)
                        Log.i("Speed", "engine started in $started ms, first state read at $firstState ms (from controller.start)") }
                    if (remote != null && st.revision >= hostRev) { hostRev = st.revision
                        hostClock = st.hasAfk to st.afk?.let { it to SystemClock.elapsedRealtime() } }
                    // A repeat revision still counts when Forge finished working without a new one.
                    val prev = latest
                    // The bridge plans each card's taps a beat later and writes them into the same revision (planTapsLater):
                    // carry the plan into what is shown without replaying the snapshot.
                    if (st.revision == lastRev && prev != null && prev.status == st.status && prev.revision == st.revision && prev.selection.tapPlans != st.selection.tapPlans &&
                        prev.busy == st.busy && prev.inputType == st.inputType && prev.prompt?.id == st.prompt?.id) {
                        val plans = st.selection.tapPlans
                        latest = prev.copy(selection = prev.selection.copy(tapPlans = plans))
                        _shown.update { s -> if (s != null && s.revision == st.revision) s.copy(selection = s.selection.copy(tapPlans = plans)) else s }
                    }
                    else if (st.revision != lastRev || prev == null || prev.status != st.status || prev.busy != st.busy || prev.inputType != st.inputType || prev.prompt?.id != st.prompt?.id) {
                        if (st.revision != lastRev) revisionAt = SystemClock.elapsedRealtime()
                        TableLog.board("read", st, latest?.revision)
                        TableLog.raw(st, body)
                        if (_firstHand.value == null) runCatching { st.me.hand.map { it.name }.filter { it.isNotBlank() } }.getOrNull()?.takeIf { it.isNotEmpty() }?.let { _firstHand.value = it }
                        lastRev = st.revision; latest = st; queue.incrementAndGet(); snapshots.trySend(st)
                    }
                    // A refused or ended match says nothing new: reading it every 50 ms only kept the engine busy (Randall 7 Dec).
                    if (st.status == "failed" || st.finished) break
                }
                // Right after a tap the board is read again at once and then every 16 ms until Forge has answered it, so the table
                // moves with the finger; otherwise it is only watched. A friend's host is asked once, then at its usual pace.
                val eager = remote == null && SystemClock.elapsedRealtime() < eagerUntil
                if (eager && st != null && !st.busy && st.revision > eagerFrom) eagerUntil = 0
                withTimeoutOrNull(if (eager) 16L else if (st?.busy != false) 50L else 120L) { nudge.receive() }
            }
    }

    fun close() {
        val owned = synchronized(sessionLock) {
            if (closed) return
            closed = true
            session.also { session = null }
        }
        scope.cancel()
        _live.value = false
        timer.stop()
        CombatPace.release()
        owned?.close()
    }

    /** Tap on the feed: the current action ends now (only that one, never the whole turn). */
    fun next() { skip?.complete(Unit) }

    /** While the app is in the background the CPU's beats wait, so nothing plays out unseen. */
    private val paused = MutableStateFlow(false)
    fun setPaused(on: Boolean) { paused.value = on }
    /** A Story scene over the table: the clock holds and the first turn waits until it ends, so nothing is missed behind it. */
    private val scene = MutableStateFlow(false)
    fun setScene(on: Boolean) { scene.value = on }

    private suspend fun hold(ms: Long) {
        paused.first { !it }
        val d = CompletableDeferred<Unit>(); skip = d
        withTimeoutOrNull(ms) { d.await() }
        skip = null
    }

    /** [st] without the [hidden] cards (board and stack), the [field] cards (board only: their travel has not landed) and the [hiddenStack] items; [untapped] lands are drawn ready until their taps. */
    private fun masked(st: MatchState, hidden: Set<Int>, hiddenStack: Set<Int> = emptySet(), field: Set<Int> = emptySet(), untapped: Set<Int> = emptySet()): MatchState =
        if (hidden.isEmpty() && hiddenStack.isEmpty() && field.isEmpty() && untapped.isEmpty()) st else st.copy(
        players = st.players.map { p -> p.copy(battlefield = p.battlefield.filter { it.id !in hidden && it.id !in field }.map { if (it.id in untapped) it.copy(tapped = false) else it }) },
        stack = st.stack.filter { it.source?.id !in hidden && it.id !in hiddenStack })

    /** [st] with [held] stack items on top: a trigger Forge resolved in the poll stays up until its result lands (or, never seen, for its read). */
    private fun withStack(st: MatchState, held: Collection<dev.cardstashy.nativeplay.engine.StackItem>): MatchState =
        if (held.isEmpty()) st else st.copy(stack = held.filter { h -> st.stack.none { it.id == h.id } } + st.stack)

    private fun show(shown: MatchState) {
        // The bridge's tap plans arrive a beat after their revision (the poller writes them into latest): a queued or masked copy of
        // that revision takes them from latest, so the payment light is never put back dark by a replay.
        val l = latest
        val planned = if (l != null && l.revision == shown.revision && l.selection.tapPlans != shown.selection.tapPlans)
            shown.copy(selection = shown.selection.copy(tapPlans = l.selection.tapPlans)) else shown
        // Items Forge named as triggers read "Trigger" on the table; each item's first moment on screen starts its read time.
        val named = if (planned.stack.any { it.id in triggerIds && !it.trigger }) planned.copy(stack = planned.stack.map { if (it.id in triggerIds) it.copy(trigger = true) else it }) else planned
        // Auto-pay only stood back for one cast: the table shows the setting you chose.
        if (autoPayHeld == AutoPayHeld.GIVEN_BACK && named.autoPay == true) autoPayHeld = AutoPayHeld.NO
        val st = if (autoPayHeld != AutoPayHeld.NO && named.autoPay == false) named.copy(autoPay = true) else named
        val seen = SystemClock.elapsedRealtime()
        for (s in st.stack) stackSeenAt.putIfAbsent(s.id, seen)
        if (_shown.value?.revision != st.revision) { TableLog.board("show", st, latest?.revision); TableLog.decision(st) }
        _shown.value = st
        val from = declaredFrom?.takeIf { st.revision > it.revision && !st.busy }; if (from != null) declaredFrom = null
        val refused = from != null && st.inputType == from.inputType && st.turn == from.turn && st.prompt == null
        if (st.notice != noticeSaid || refused) { noticeSaid = st.notice; st.notice?.let { say(Notices.line(it, st)) } }
        if (_afkNote.value == NAG && dev.cardstashy.nativeplay.match.TurnClock.discardCount(st) == null) _afkNote.value = null
        _live.value = l != null && st.revision == l.revision && st.waitingOnMe && !_sending.value
        if (_live.value && !playWanted(st)) scheduleAutoPass(st)
        startTicker()
    }

    // ---- The turn clock (TurnClock.Timer, the site's turn-timer.mjs): ticks every 250 ms while the match is on ----
    /** What the table draws: when the window ends (or how much is left while it holds), its full length, and whose it is. */
    class Clock(val endsAt: Long, val totalMs: Long, val frozenLeft: Long? = null, val own: Boolean = true)
    private val _clock = MutableStateFlow<Clock?>(null); val clock: StateFlow<Clock?> = _clock
    /** "One more missed turn and you concede." for 7 s, friend matches only. */
    private val _afkNote = MutableStateFlow<String?>(null); val afkNote: StateFlow<String?> = _afkNote
    private var autoAnswering = false
    private var noteJob: Job? = null
    /** A line under the clock for 7 s (the same place as the missed-turn warning). */
    /** The time's-up line for a discard against the CPU: it stays beside the hand until the discard is done (live 0.4.56 lost it after 7 s). */
    private val NAG get() = "Time's up. Choose a card to discard."
    private fun note(text: String) { noteJob?.cancel(); noteJob = scope.launch { _afkNote.value = text; delay(7000); _afkNote.value = null } }
    /** A card pop-up, the menu or a held card: the clock holds while any is open. */
    private val holds = HashSet<String>()
    fun hold(reason: String, on: Boolean) { if (on) holds.add(reason) else holds.remove(reason) }
    private val timer = TurnClock.Timer(
        snapshot = { latest?.takeIf { (_stage.value == Stage.PLAYING || _stage.value == Stage.MULLIGAN) && _noResult.value == null } },
        paused = { paused.value || scene.value || holds.isNotEmpty() || _beat.value != null || _trigger.value != null || _travel.value != null || _think.value != null || _sending.value || _shown.value?.revision != latest?.revision },
        act = { w, st, done ->
            autoAnswering = true
            try {
                when (val a = TurnClock.answer(w, st)) {
                    TurnClock.Answer.Leave -> if (remote == null) leaveNoResult()
                    TurnClock.Answer.Manual -> Unit
                    is TurnClock.Answer.Decline -> reply(a.id, value = false)
                    is TurnClock.Answer.Amounts -> reply(a.id, amounts = a.amounts)
                    is TurnClock.Answer.SkipAmounts -> replySkip(a.id)
                    is TurnClock.Answer.Prompt -> reply(a.id, indexes = a.indexes)
                    TurnClock.Answer.Cancel -> cancel()
                    TurnClock.Answer.Ok -> ok()
                    // A friend match only (against the CPU the discard waits for you): say plainly which card went.
                    is TurnClock.Answer.Discard -> { card(a.id); note("Time ran out. Discarded ${a.name}.") }
                }
            } finally { autoAnswering = false }
            done(true)
        },
        concede = { concede() },
        onChange = { c -> val now = SystemClock.elapsedRealtime()
            _clock.value = c?.let { Clock(now + it.remaining, it.total, if (it.paused) it.remaining else null, it.own) } },
        onStrike = { n, limit -> if (limit != null && n == limit - 1) scope.launch { _afkNote.value = "One more missed turn and you concede."; delay(7000); _afkNote.value = null } },
        friend = remote != null,
        onNag = { noteJob?.cancel(); _afkNote.value = NAG },
        onManual = { note("Time’s up. Enter your answer to continue.") },
        now = { SystemClock.elapsedRealtime() },
        host = { hostClock },
    )
    /** The host's clock as last received (it changes without a new revision), with its arrival time. Never rewound by an older board. */
    @Volatile private var hostClock: Pair<Boolean, Pair<dev.cardstashy.nativeplay.engine.Afk, Long>?> = false to null
    private var hostRev = -1L
    private var ticker: Job? = null
    private fun startTicker() { if (ticker == null) ticker = scope.launch(Dispatchers.Main) { while (true) { timer.tick(); delay(250) } } }
    /** Any touch of the table says you are here, and takes your own spell down from its close look. */
    fun poke() { timer.poke(); hurry() }

    /**
     * Your own spell stands large on the table for a moment as you cast it. A touch then means you have seen it: once it is up it goes
     * down to the stack at once (its shrink still plays). The CPU's spells keep their time to be read.
     */
    private fun hurry() {
        val m = _travel.value ?: return
        if (!m.travel.mine || m.travel.leg != Director.Leg.POP || m.hurried) return
        val left = popLeft(SystemClock.elapsedRealtime() - m.startedAt)
        val at = skip ?: return
        _travel.value = m.copy(hurried = true)
        scope.launch(Dispatchers.Main) { delay(left); at.complete(Unit) }
    }

    // The pacing loop's place, kept outside it so the stuck watch can restart a loop that stopped without replaying the intro.
    private var gatePassed = false
    private var mulliganSeen = keepsOpeningHand
    private var cpuHandAtKeep = 0
    private suspend fun play() {
        for (st in snapshots) {
            queue.decrementAndGet(); progressAt = SystemClock.elapsedRealtime()
            // Staged combat still playing on the board: the next board waits for it (a touch skips it).
            CombatPace.await()
            if (st.status == "failed") {
                _failure.value = failureText(st.failure, st.errors); _stage.value = Stage.FAILED
                if (failureText(st.failure, st.errors) == RULES_OUT_OF_DATE) ForgeService.refreshRules()
                // Randall 7 Dec (every match stuck on Preparing the table): a match Forge refused has no seats; drawing it as a board threw on the main thread.
                if (st.players.any { it.id == st.viewer } && st.players.any { it.id != st.viewer }) show(st)
                continue
            }
            // A returning seat may join after both players kept. No earlier snapshots will arrive.
            if (!gatePassed && remote != null && (st.finished || (!mulliganSeen && st.turn > 0))) {
                gatePassed = true
                answeredMulligan = true
                keepInFlight = false
                lastSeq = st.events.maxOfOrNull { it.seq } ?: lastSeq
                _stage.value = if (st.finished) Stage.FINISHED else Stage.PLAYING
                show(st)
                continue
            }
            // 1. Before the keep: only the mulligan screen. The CPU's own mulligan is silent.
            // The board stays closed until Forge has actually asked for the keep at least once.
            if (!gatePassed && st.isMulligan && !st.busy && (st.prompt != null || st.inputType != null)) mulliganSeen = true
            if (!gatePassed && !mulliganSeen) continue
            // A lesson's opening seven is kept by the engine: the deal is never drawn as a choice, the table opens on turn 1.
            if (!gatePassed && keepsOpeningHand && st.isMulligan) continue
            // A snapshot past the opening hand before you answered it is never drawn (unless the game now waits on you, so it can never stall).
            if (!gatePassed && !st.isMulligan && !answeredMulligan && !st.waitingOnMe) continue
            if (!gatePassed && st.isMulligan) {
                // The whole toss is always seen: the table shows it (once it is on screen) and answers when it is done.
                if (_toss.value == null && !answeredMulligan) {
                    val first = st.firstPlayerId ?: st.activePlayer
                    if (first != null) {
                        _toss.value = Toss(first == st.viewer, st.startSelection != "first" && st.startSelection != "second")
                        val d = CompletableDeferred<Unit>(); tossDone = d
                        _stage.value = Stage.TOSS
                        if (withTimeoutOrNull(20_000) { d.await() } == null) Log.w(TAG, "toss: not finished on screen in 20 s, the keep goes on without it")
                        tossDone = null
                    }
                }
                _stage.value = Stage.MULLIGAN; lastSeq = st.events.maxOfOrNull { it.seq } ?: lastSeq
                cpuHandAtKeep = st.cpu.handCount
                keepInFlight = false
                show(st); continue
            }
            if (!gatePassed) {
                scene.first { !it }
                gatePassed = true
                // 2. Into hand, a quiet beat, then the first banner.
                _stage.value = Stage.INTRO
                hold(INTO_HAND_MS); hold(QUIET_MS)
                val first = st.events.firstOrNull { it.type == "turn" && it.seq > lastSeq }
                val cpuFirst = (first?.player ?: st.activePlayer) != st.viewer
                cpuHandAtKeep = st.cpu.handCount.coerceAtLeast(cpuHandAtKeep)
                _banner.value = Banner("Turn 1 · " + if (cpuFirst) "CPU goes first" else "You go first", !cpuFirst)
                hold(FIRST_BANNER_MS); _banner.value = null
                if (first != null) lastSeq = first.seq
                _stage.value = Stage.PLAYING
                opening?.let { tell(it); opening = null }
                beat(Beat(Beat.Kind.LAND, "CPU kept $cpuHandAtKeep", null, null, null), LAND_MS)
            }
            // 3. Each new event in order: turn banners and CPU actions, one at a time.
            val fresh = st.events.filter { it.seq > lastSeq }
            if (fresh.isNotEmpty()) lastSeq = fresh.maxOf { it.seq }
            // The director (specs/match-director-native.md): every new event becomes a step; the controller is the only clock and
            // waits on the held ones (a CPU think, the turn banner, a CPU action's caption), one at a time.
            fresh.forEach { if (it.type == "trigger") it.stackId?.let(triggerIds::add) }
            val before = _shown.value
            keepInFlight = false
            val steps = Director.plan(st, fresh, if (remote == null) thinkClock else null, before = before, triggerIds = triggerIds, held = _held.value).filter { it.held }
            TableLog.line("plan rev=${st.revision} fresh=${fresh.size} [${fresh.joinToString(",") { it.type }}] steps=${steps.size} shown=${_shown.value?.revision} queue=${queue.get()}")
            if (steps.isEmpty()) { show(st) } else {
                // The board advances one CPU action at a time: a CPU card that a step is about to
                // announce stays off the table (and off the stack) until that step starts.
                val bfBefore = before?.players?.flatMap { p -> p.battlefield.map { it.id } }?.toSet() ?: emptySet()
                val announced = steps.mapNotNull { it.beat?.cardId }.toSet()
                val hidden = st.cpu.battlefield.map { it.id }.filter { it !in bfBefore && it in announced }.toMutableSet()
                hidden += st.stack.mapNotNull { it.source?.id }.filter { it in announced && st.card(it)?.controller != st.viewer }
                // A TRIGGER SHOWS ITSELF: a trigger's item goes up only after its source has lifted; each result's cards keep their old
                // numbers (and its tokens wait) until that result's beat; an item Forge resolved in this poll stays on top until then.
                val hiddenStack = steps.mapNotNull { s -> s.trig?.takeIf { !it.resolvedHere }?.stackId }.toMutableSet()
                val pending = steps.mapNotNull { it.result }.toMutableList()
                // Top first: the items that resolve first in this poll.
                // An item a result countered stays up with it, and leaves under its plate.
                val held = pending.flatMap { r -> (r.stackIds + r.countered.mapNotNull { it.stackId }).mapNotNull { id -> before?.stack?.firstOrNull { it.id == id } } }.toMutableList()
                // T5, the cast travels: a card on its way stays off the board until its leg to its slot, host or group starts; a cast's
                // item stays off the stack until it goes up; the lands that paid for it look ready until they tap.
                val legs = steps.mapNotNull { it.travel }
                val field = legs.filter { it.leg in LANDING }.mapNotNull { it.cardId }.filter { it !in bfBefore && st.card(it)?.zone == "Battlefield" }.toMutableSet()
                hiddenStack += legs.filter { it.leg == Director.Leg.TO_STACK }.mapNotNull { it.stackId }
                val untapped = legs.flatMap { it.taps }.toMutableSet()
                /** Items put up for a cast Forge already resolved in this poll (none of its snapshots showed it): card id to item. */
                val putUp = HashMap<Int, dev.cardstashy.nativeplay.engine.StackItem>()
                fun board() = withStack(masked(Director.beforeResults(st, before, pending), hidden, hiddenStack, field, untapped), held)
                fun startLeg(t: Director.Travel, at: Int) {
                    when (t.leg) {
                        Director.Leg.TAPS, Director.Leg.TO_POOL -> untapped -= t.taps.toSet()
                        // T6: a spell that went up while it asked has no leg to the stack here; its rest puts it up instead.
                        Director.Leg.TO_STACK, Director.Leg.REST -> {
                            t.stackId?.let { hiddenStack.remove(it) }
                            t.cardId?.let { hidden.remove(it) }
                            val id = t.cardId
                            // A card that is waiting in the stack lane while it asks (pendingCast) is drawn there already.
                            if (id != null && st.stack.none { it.source?.id == id } && held.none { it.source?.id == id } && dev.cardstashy.nativeplay.ui.pendingCast(st)?.id != id) {
                                val src = st.card(id) ?: before?.card(id)
                                val item = dev.cardstashy.nativeplay.engine.StackItem(t.stackId ?: -(++momentKey).toInt(), src?.text.orEmpty(), src?.copy(zone = "Stack"),
                                    if (t.mine) st.viewer else src?.controller?.takeIf { it >= 0 } ?: st.cpu.id, targets = t.targets)
                                held.add(0, item); putUp[id] = item
                            }
                        }
                        Director.Leg.BACK, Director.Leg.UNTAP, Director.Leg.POP -> {}
                        Director.Leg.TO_SLOT, Director.Leg.TO_HOST, Director.Leg.TO_GROUP -> t.cardId?.let { id ->
                            field.remove(id); hidden.remove(id)
                            putUp.remove(id)?.let { item -> held.removeAll { it === item } }
                        }
                    }
                    _travel.value = TravelMoment(t, SystemClock.elapsedRealtime(), ++momentKey)
                    show(board())
                }
                fun endLeg(t: Director.Travel, at: Int) {
                    _travel.value = null
                    // A spell that does not land on the board (an instant, a sorcery) leaves the stack after its rest.
                    if (t.leg == Director.Leg.REST) t.cardId?.let { id ->
                        if (steps.drop(at + 1).none { s -> s.travel?.cardId == id && s.travel.leg in LANDING }) putUp.remove(id)?.let { item -> held.removeAll { it === item }; show(board()) }
                    }
                }
                show(board())
                // Butter pass B4: how long the CPU's moves in this batch are told for (adb logcat -s TableStep).
                if (steps.any { it.cpu }) TableLog.line("cpu told ${steps.filter { it.cpu }.sumOf { Director.lengthOf(it, Director.waitingFor(latest), 0) }}ms in ${steps.count { it.cpu }} steps")
                var landed = false
                steps.forEachIndexed { i, step ->
                    val waiting = Director.waitingFor(latest)
                    val ms = Director.lengthOf(step, waiting, steps.drop(i).sumOf { it.ms })
                    TableLog.line("step ${i + 1}/${steps.size} ${step.kind}${step.travel?.let { " ${it.leg}" } ?: ""} ${step.cardName ?: step.beat?.title ?: step.banner?.text ?: ""} ${ms}ms cpu=${step.cpu} hidden=${hidden.size}")
                    step.travel?.let { startLeg(it, i) }
                    // Better table scene 9: an item Forge says fizzled leaves "No legal target" on its source's tile for a few seconds.
                    Director.noTargetOn(step, st)?.let { id -> scope.launch(Dispatchers.Main) { dev.cardstashy.nativeplay.ui.TileTags.post(id, dev.cardstashy.nativeplay.ui.NO_LEGAL_TARGET) } }
                    when {
                        step.kind == Director.Kind.THINK -> think(ms, st.cpu.handCount)
                        // Match punch P4: the banner plays out its 1190 ms on its own while the steps after it start 380 ms in, under it.
                        step.banner != null -> { val b = step.banner; _banner.value = b
                            bannerJob?.cancel(); bannerJob = scope.launch { delay(ms); if (_banner.value === b) _banner.value = null }
                            hold(minOf(ms, Director.BANNER_LEAD_MS)) }
                        step.beat != null -> {
                            if (step.beat.cardId != null && hidden.remove(step.beat.cardId)) show(board())
                            beat(step.beat, ms)
                        }
                        step.trig != null -> {
                            val t = step.trig
                            // Beat 1: the source lifts 1.12x and rings once in the caster's colour.
                            _trigger.value = TriggerMoment(TriggerMoment.Phase.SOURCE, t.sourceId, t.sourceName, t.yours, t.stackId, step.count, key = ++momentKey)
                            hold(Director.SOURCE_MS)
                            // Beat 2: its item on the stack as the source's art card with "Trigger" and its text, thread to its target.
                            t.stackId?.let { hiddenStack.remove(it) }
                            var shownId: Int? = null
                            if (t.resolvedHere) {
                                val r = Director.resultFor(t, pending)
                                val src = t.sourceId?.let { st.card(it) ?: before?.card(it) }
                                val id = t.stackId ?: -(++momentKey).toInt()
                                // Whose it is: Forge's word, else the source's controller, else the side the director read (never -1, which reads as the CPU's).
                                val ctl = t.controller?.takeIf { it >= 0 } ?: src?.controller?.takeIf { it >= 0 } ?: if (t.yours) st.viewer else st.cpu.id
                                held.add(0, dev.cardstashy.nativeplay.engine.StackItem(id, r?.text?.takeIf { it.isNotBlank() } ?: Director.triggerItemText(src), src, ctl,
                                    ability = true, targets = t.targets, trigger = true))
                                shownId = id
                            }
                            show(board())
                            if (t.resolvedHere) {
                                _trigger.value = _trigger.value?.copy(phase = TriggerMoment.Phase.STACK, key = ++momentKey)
                                hold(Director.STACK_HOLD_MS)
                                // Forge already resolved it: with no result still to land it leaves the stack now, not at the end of the poll.
                                if (!Director.keepsStack(t, pending)) { held.removeAll { it.id == shownId }; show(board()) }
                            }
                            _trigger.value = null
                        }
                        step.result != null -> {
                            val r = step.result
                            // Beat 3: the item leaves the stack and its result lands on the card it changed.
                            pending.remove(r)
                            // A follow-up is no stack item: its cause's own items (a trigger of the card that left) stay up.
                            if (!r.follow) held.removeAll { it.id in r.stackIds || (it.source?.id != null && it.source.id == r.sourceId) || r.countered.any { c -> c.stackId == it.id } }
                            val line = r.line(st.viewer)
                            val rows = r.lines(st.viewer)
                            // The log: its line, then the rows that are not its own doing (the Auras that fell off with the card it moved).
                            val also = if (r.follow) emptyList() else rows.filter { it.at != r.seq * 8 }.map { "${it.sourceName}: ${it.text}" }
                            if (line != null || also.isNotEmpty()) _log.value = (_log.value + listOfNotNull(line) + also).takeLast(60)
                            _moves.value = (_moves.value + rows).takeLast(LAST_MOVES)
                            // What it exiled "until it leaves the battlefield" is held by it from now on.
                            if (r.holds && r.sourceId != null) _held.value = _held.value + r.moves.filter { it.went == Director.Went.EXILED && it.cardId != null }.associate { it.cardId!! to r.sourceId }
                            _trigger.value = TriggerMoment(TriggerMoment.Phase.RESULT, r.sourceId, r.sourceName, r.controller == st.viewer, r.stackId, r.count, r, line, ++momentKey)
                            show(board())
                            hold(ms)
                            // The next beat is a result too (a chain): the table stays in the moment through the gap, so it does
                            // not go live for 120 ms on a board that still holds cards back.
                            if (steps.getOrNull(i + 1)?.result == null) _trigger.value = null
                            delay(STEP_GAP_MS)
                        }
                        // Your own card is on its last leg and Forge already waits for your next move: the table takes it now.
                        step.travel != null -> if (i == steps.lastIndex && opensEarly(step.travel, st)) { land(ms); landed = true } else hold(ms)
                    }
                    if (!landed) step.travel?.let { endLeg(it, i) }
                }
                _travel.value = null
                _trigger.value = null
                show(st)
            }
            // A held card that is no longer in exile, or whose holder is no longer on the battlefield, is held no more.
            if (_held.value.isNotEmpty()) _held.value = Director.stillHeld(_held.value, st)
            if (st.finished) { _stage.value = Stage.FINISHED; dev.cardstashy.nativeplay.ui.TileTags.clearAll(); show(st) }
        }
    }

    /**
     * The CPU's reveal, shown as its own beat and then answered for you. The beat always comes down, answered or cut short (Randall's
     * 19 Nov recording, 4:31 PM: it was never cleared, so "CPU reveals" stayed over the table, the buttons stayed dim and the match
     * stood still on his turn).
     */
    internal suspend fun revealBeat(b: Beat, ms: Long, answer: () -> Unit) {
        _beat.value = b
        try { hold(ms); answer() } finally { if (_beat.value === b) _beat.value = null }
    }

    /** Whether the table is open for your next move while [t] still flies: your own card on its way to its place, nothing newer to show, and a plain choice of what to do. */
    private fun opensEarly(t: Director.Travel, st: MatchState): Boolean =
        t.mine && t.leg in LANDING && st.inputType == "InputPassPriority" && st.prompt == null && st.stack.isEmpty() &&
            st.waitingOnMe && !st.busy && st.revision == latest?.revision && queue.get() <= 0

    /** The card in flight finishes on its own: the table goes on without waiting for it. */
    private fun land(ms: Long) {
        val m = _travel.value ?: return
        _landing.value = m; _travel.value = null
        landingJob?.cancel(); landingJob = scope.launch(Dispatchers.Main) { delay(ms); if (_landing.value?.key == m.key) _landing.value = null }
    }
    private fun landingLeft(): Long = _landing.value?.let { (it.startedAt + it.travel.ms - SystemClock.elapsedRealtime()).coerceIn(0L, 1000L) } ?: 0L

    private suspend fun beat(b: Beat, ms: Long) {
        _beat.value = b.copy(durationMs = ms)
        _log.value = (_log.value + b.title).takeLast(60)
        hold(ms)
        _beat.value = null
        delay(STEP_GAP_MS)
    }

    /** The CPU's think times (section 5): ranged, never twice the same, capped per turn. */
    private val thinkClock = Director.ThinkClock()
    /** While the CPU thinks: the dots by its portrait and which of its hand's card backs is lifted (the tell). */
    private val _think = CpuThink.now

    /** A think step: one card back lifts, holds and settles; 60 % of the time a second one does the same (reference think()). */
    private suspend fun think(ms: Long, hand: Int) {
        try { thinkInner(ms, hand) } finally { _think.value = null }
    }
    private suspend fun thinkInner(ms: Long, hand: Int) {
        if (ms <= 0) return
        val r = java.util.Random()
        val first = if (hand > 0) r.nextInt(hand) else null
        _think.value = CpuThink.Tell(first)
        if (first != null && hand > 1 && r.nextDouble() < .6) {
            hold(ms * 55 / 100)
            _think.value = CpuThink.Tell(null); hold(200)
            _think.value = CpuThink.Tell((first + 1 + r.nextInt(hand - 1)) % hand)
            hold((ms * 45 / 100 - 200).coerceAtLeast(0))
        } else hold(ms)
        _think.value = null
    }

    // ---- Your actions ----

    fun ok() = send("ok")
    fun cancel() = send("cancel")
    fun card(id: Int) {
        wanted = null
        val st = latest?.takeIf { it.inputType == "InputPassPriority" && it.prompt == null }
        if (st != null) dev.cardstashy.nativeplay.ui.AskWords.played = id
        // Phyrexian mana is yours to pay with a land or with 2 life. The bridge's auto-pay would tap the land without a word, so it stands
        // back for this one cast and pays what is left once you have said.
        val asks = st != null && st.autoPay == true && st.me.life >= 2 && st.me.let { it.hand + it.command + it.graveyard + it.exile }.any { it.id == id && "/P}" in it.manaCost }
        send("card", standBack = asks) { addProperty("id", id) }
    }
    /** Auto-pay stands back for one cast ([card]) and is put back when that cast is done; the table keeps showing the setting you chose. */
    private enum class AutoPayHeld { NO, HELD, GIVEN_BACK }
    @Volatile private var autoPayHeld = AutoPayHeld.NO
    /** Whether the engine itself pays by itself right now (tests: [autoPayHeld] is given back). */
    internal val enginePays: Boolean? get() = latest?.autoPay

    /**
     * Phyrexian mana paid with your life ("Pay 4 life"): Forge takes 2 at a time, from taps on your own life total, while the cost is open.
     * The taps after the first, and Forge's Auto for what your lands still owe, follow by themselves (scheduleAutoPass), so it is one press.
     */
    fun payLife() {
        val st = latest ?: return
        val l = dev.cardstashy.nativeplay.ui.Affordability.lifePay(st) ?: return
        byLife = ByLife(st.payment?.forCard, l.taps - 1, l.need)
        player(st.viewer)
    }
    /** [taps] still to make on your life total; [rest]: your lands then finish the cost (they could not have paid it alone). */
    private class ByLife(val card: Int?, var taps: Int, val rest: Boolean)
    private var byLife: ByLife? = null
    /** The rest of a payment you have said how to make; true while it is still being made. */
    private fun payOn(st: MatchState): Boolean {
        if (st.prompt != null || st.inputType?.startsWith("InputPayMana") != true) {
            byLife = null
            if (autoPayHeld == AutoPayHeld.HELD && st.inputType == "InputPassPriority" && setting("autoPay") { addProperty("value", true) }) autoPayHeld = AutoPayHeld.GIVEN_BACK
            return false
        }
        val w = byLife?.takeIf { it.card == st.payment?.forCard }
        val more = (w?.taps ?: 0) > 0
        val auto = st.buttons.okEnabled && st.autoPay != false && (w?.rest == true || (w != null || autoPayHeld == AutoPayHeld.HELD) && dev.cardstashy.nativeplay.ui.Affordability.lifePay(st) == null)
        // Forge's Auto stays off when it was off as the payment opened, though a land can pay what is left ({1} of a Dismember): it is tapped for you.
        val land = if (!more && !auto && w?.rest == true && st.autoPay != false) dev.cardstashy.nativeplay.ui.Affordability.tapNext(st) else null
        if (!more && !auto && land == null) return false
        autoJob = scope.launch(Dispatchers.Main) {
            delay(60)
            if (!_live.value || latest?.revision != st.revision) return@launch
            autoAnswering = true
            try { if (more && w != null) { w.taps--; player(st.viewer) } else if (land != null) send("card") { addProperty("id", land) } else { byLife = null; ok() } } finally { autoAnswering = false }
        }
        return true
    }

    /**
     * Your hand card let go over the table a moment before it takes taps again (your last card is still being told). It is played as
     * soon as it may be, if that comes within [WANTED_MS] in the same turn. One that costs life or a sacrifice still asks first.
     */
    fun cardSoon(id: Int): Boolean {
        val l = latest ?: return false
        if (l.finished || l.me.hand.none { it.id == id }) return false
        wanted = Wanted(id, l.turn, SystemClock.elapsedRealtime())
        if (_live.value) _shown.value?.let(::playWanted)
        return true
    }
    private class Wanted(val id: Int, val turn: Int, val at: Long)
    private var wanted: Wanted? = null
    private fun playWanted(st: MatchState): Boolean {
        val w = wanted ?: return false
        if (st.turn != w.turn || SystemClock.elapsedRealtime() - w.at > WANTED_MS) { wanted = null; return false }
        // Something is still being told on the table: it waits for that to end, as a tap does.
        if (_travel.value != null || _beat.value != null || _trigger.value != null) return false
        if (st.inputType != "InputPassPriority" || st.prompt != null || st.selection.tapPlans[w.id]?.warning != null) return false
        if (w.id !in dev.cardstashy.nativeplay.ui.Glow.stopsFor(st, shortCasts)) return false
        card(w.id); return true
    }
    fun stackItem(id: Int) = send("stack") { addProperty("id", id) }
    fun player(id: Int) = send("player") { addProperty("id", id) }
    /** The player conceded this match (play-forge-player-mat.js conceding): a loss that way stays off the Quick Play streak. */
    @Volatile var conceded = false; private set
    fun concede() { conceded = true; send("concede", force = true) }

    /**
     * E3c: the match met a choice the app cannot play (Prompt.deadEnd). Against the CPU it ends here as no result: nothing is
     * recorded (no win, no loss, no reward, no streak change), the report goes out by itself, and the table shows [noResult]
     * with the way back. A friend match is left as it is: only the host can end it.
     */
    private val _noResult = MutableStateFlow<String?>(null)
    val noResult: StateFlow<String?> = _noResult
    val canLeaveNoResult: Boolean get() = remote == null
    fun leaveNoResult() {
        if (remote != null || _noResult.value != null) return
        recorded = true
        val p = latest?.prompt
        runCatching { dev.cardstashy.nativeplay.FreezeReport.matchStuck("dead-end prompt", "method ${p?.method} supported ${p?.supportedExact} ordered ${p?.ordered} options ${p?.options?.map { it.kind ?: "plain" }?.distinct()} message ${p?.rawMessage?.take(200)}") }
        _noResult.value = NO_RESULT
    }
    fun reply(promptId: Int, value: Boolean? = null, indexes: List<Int>? = null, amounts: List<Int>? = null) = send("reply") {
        addProperty("promptId", promptId)
        if (value != null) addProperty("value", value)
        if (indexes != null) add("indexes", JsonArray().apply { indexes.forEach { add(it) } })
        if (amounts != null) add("amounts", JsonArray().apply { amounts.forEach { add(it) } })
    }

    /** forge-session.mjs replyValue (showInputDialog), confirmPrompt with remember (order), replyAmounts(null) (skip). */
    fun replyText(promptId: Int, value: String) = send("reply") { addProperty("promptId", promptId); addProperty("value", value) }
    fun replyOrder(promptId: Int, indexes: List<Int>, remember: Boolean) = send("reply") {
        addProperty("promptId", promptId); add("indexes", JsonArray().apply { indexes.forEach { add(it) } }); addProperty("remember", remember)
    }
    fun replySkip(promptId: Int) = send("reply") { addProperty("promptId", promptId); addProperty("skip", true) }
    val dockReplies by lazy { dev.cardstashy.nativeplay.ui.DockReplies(leave = if (remote == null) ({ leaveNoResult() }) else null, text = { id, v -> replyText(id, v) }, order = { id, i, r -> replyOrder(id, i, r) }, skipAmounts = { replySkip(it) }) }

    private fun send(op: String, force: Boolean = false, standBack: Boolean = false, fill: JsonObject.() -> Unit = {}) {
        val st = latest ?: return
        if (closed || !scope.isActive || _noResult.value != null) return
        val visible = _shown.value
        if (!force && (!_live.value || _sending.value || !st.waitingOnMe ||
                visible == null || visible.revision != st.revision || visible.inputType != st.inputType || visible.prompt?.id != st.prompt?.id)) return
        autoJob?.cancel()
        if (!autoAnswering && op != "concede") timer.poke()
        // W1: your own "To <step>" press on an empty stack carries the whole way: if Forge hands priority back in the same step of the
        // same turn with nothing new (no stack, no question), it is passed again for you. Anything else you press clears it.
        if (!autoAnswering) { carries = 0; passSeq = st.events.maxOfOrNull { it.seq } ?: 0L }
        if (!autoAnswering) passFrom = if (op == "ok" && st.inputType == "InputPassPriority" && st.prompt == null && st.stack.isEmpty() && st.activePlayer == st.viewer) st.turn to st.phase else null
        declaredFrom = st.takeIf { op == "ok" && it.prompt == null && (it.inputType == "InputBlock" || it.inputType == "InputAttack") }
        if (st.isMulligan) { answeredMulligan = true; keepInFlight = true; TableLog.line("keep answered op=$op input=${st.inputType} rev=${st.revision}") }
        _sending.value = true; _live.value = false; sendingAt = SystemClock.elapsedRealtime()
        scope.launch(Dispatchers.IO) {
            val body = JsonObject().apply { addProperty("revision", st.revision); addProperty("op", op); fill() }
            try {
                fun read(): MatchState? {
                    ensureActive()
                    return session?.call("GET", "/state", null)?.takeIf { it.status() == 200 }?.let { MatchState.parse(it.body()) }
                }
                fun submit(): Reply? {
                    ensureActive()
                    return session?.call("POST", "/action", body.toString())
                }
                var decision: MatchState? = st
                if (standBack) {
                    val off = session?.call("POST", "/action", JsonObject().apply { addProperty("revision", st.revision); addProperty("op", "autoPay"); addProperty("value", false) }.toString())
                    if (off?.status() == 202) {
                        autoPayHeld = AutoPayHeld.HELD
                        decision = read()?.takeIf { now ->
                            sameDecision(st, now.copy(autoPay = st.autoPay,
                                selection = now.selection.copy(tapPlans = st.selection.tapPlans)))
                        }
                    }
                }
                var r = decision?.let { body.addProperty("revision", it.revision); submit() }
                // The host can move to another turn with exactly the same input name and no prompt.
                if (decision != null && r != null && r.status() == 409 && r.body().contains("stale_revision")) {
                    val now = read()
                    if (now != null && now.revision > decision.revision && sameDecision(decision, now)) {
                        body.addProperty("revision", now.revision)
                        r = submit()
                    }
                }
                TableLog.line("send ${body} prompt=${st.prompt?.id} input=${st.inputType} auto=$autoAnswering -> ${r?.status()}")
                if (r != null && r.status() != 202) Log.i(TAG, "action $op -> ${r.status()} ${r.body()}")
            } catch (t: Exception) { ensureActive(); Log.w(TAG, "action", t) }
            ensureActive()
            eagerFrom = st.revision; eagerUntil = SystemClock.elapsedRealtime() + 400; nudge.trySend(Unit)
            // Wait for Forge to move on (a newer revision or a finished command), never forever.
            val until = SystemClock.elapsedRealtime() + 4000
            while (SystemClock.elapsedRealtime() < until) {
                val l = latest
                if (l != null && (l.revision > st.revision || (!l.busy && l.revision == st.revision && SystemClock.elapsedRealtime() > until - 3500))) break
                delay(8)
            }
            withContext(Dispatchers.Main) { _sending.value = false; _shown.value?.let { if (queued <= 0 && !keepInFlight) show(latest ?: it) } }
        }
    }

    // ---- The stuck watch (Randall, 5 Nov: "a lot of getting stuck ... detect that and fix it") ----
    // Every second: can the match move? Forge waiting on you must be a table that takes your taps, and a board Forge has
    // moved on must reach the screen. When either has held too long the watch frees it, and each time it sends a short
    // report of what was held (FreezeReport, quietly), so the cause can be fixed too.
    @Volatile private var progressAt = SystemClock.elapsedRealtime()
    @Volatile private var sendingAt = 0L
    @Volatile private var readAsked = 0L
    @Volatile private var readAt = SystemClock.elapsedRealtime()
    @Volatile private var revisionAt = SystemClock.elapsedRealtime()
    private var watch: Job? = null
    private val stuckSince = HashMap<String, Long>()
    private val engineReported = HashSet<Long>()
    /** How many times the watch freed the table this match (the tests read it). */
    @Volatile var freed = 0; private set
    private fun startWatch() { if (watch == null) watch = scope.launch(Dispatchers.Main) { while (isActive) { delay(1000); runCatching { watchOnce() }.onFailure { Log.w(TAG, "watch", it) } } } }

    internal fun watchOnce(now: Long = SystemClock.elapsedRealtime()) {
        val stage = _stage.value
        val since = hostWaitingSince
        if (remote != null && !closed && !paused.value && stage != Stage.FINISHED && stage != Stage.FAILED &&
            since >= 0L && now - since >= HOST_WAIT_MS) {
            // Stop the director as well. An old toss or intro must not replace the failure screen.
            scope.cancel()
            timer.stop()
            _live.value = false
            _failure.value = HOST_UNAVAILABLE
            _stage.value = Stage.FAILED
            return
        }
        if ((stage != Stage.PLAYING && stage != Stage.MULLIGAN) || paused.value || session == null) { stuckSince.clear(); return }
        val l = latest ?: return
        val on = _shown.value ?: return
        val calm = _beat.value == null && _banner.value == null && _trigger.value == null && autoJob?.isActive != true
        fun held(kind: String, cond: Boolean, ms: Long): Boolean {
            if (!cond) { stuckSince.remove(kind); return false }
            val t = stuckSince.getOrPut(kind) { now }; if (now - t < ms) return false
            stuckSince.remove(kind); return true
        }
        // 1. A tap went out and never came back: the sending flag would hold every later tap.
        if (held("send", _sending.value && now - sendingAt > 9000, 0)) free("send", l) { _sending.value = false; show(latest ?: on) }
        // 2. Forge waits on you and the table shows that very moment, yet it takes no taps.
        if (held("live", l.waitingOnMe && on.revision == l.revision && !_live.value && !_sending.value && calm, 2500)) free("live", l) { show(l) }
        // 3. Forge has moved on, nothing is playing out, and the pacing loop takes no new board: restart the loop where it was.
        if (stage == Stage.PLAYING && held("behind", on.revision != l.revision && calm && !scene.value && now - progressAt > 6000, 6000)) free("behind", l) {
            player?.cancel(); player = scope.launch(Dispatchers.Main) { play() }
            if (queued <= 0) show(l)
        }
        // 4. A board read that never came back: start reading again.
        if (remote == null && held("read", readAsked > readAt && now - readAsked > 15000, 0)) free("read", l) {
            val s = session ?: return@free
            poller?.cancel(); poller = scope.launch(Dispatchers.IO) { poll(s, 0, 0) }; readAt = now
        }
        // 5. Forge itself has not moved for a minute while it is not waiting on you (working, or on the CPU): the cause is in
        // the engine, so this is only reported, once per board.
        if (!l.waitingOnMe && !l.finished && l.status == "running" && now - revisionAt > 60_000 && engineReported.add(l.revision))
            dev.cardstashy.nativeplay.FreezeReport.matchStuck("engine", describe(l, on))
    }

    private inline fun free(kind: String, l: MatchState, fix: () -> Unit) {
        val what = describe(l, _shown.value)
        Log.w(TAG, "stuck ($kind), freeing: $what")
        TableLog.line("stuck ($kind) freed: " + what.replace('\n', ' '))
        freed++
        fix()
        dev.cardstashy.nativeplay.FreezeReport.matchStuck(kind, what)
    }

    private fun describe(l: MatchState, on: MatchState?): String = buildString {
        val now = SystemClock.elapsedRealtime()
        append("input=${l.inputType} prompt=${l.prompt?.let { "${it.method} \"${it.message.take(120)}\" options=${it.options.size}" }} busy=${l.busy} status=${l.status}\n")
        append("turn=${l.turn} phase=${l.phase} active=${l.activePlayer} priority=${l.priorityPlayer} viewer=${l.viewer} message=\"${l.message.take(160)}\"\n")
        append("revision latest=${l.revision} shown=${on?.revision} live=${_live.value} sending=${_sending.value} (${if (sendingAt > 0) now - sendingAt else -1} ms) queued=$queued\n")
        append("beat=${_beat.value?.title} banner=${_banner.value?.text} stage=${_stage.value} paused=${paused.value} scene=${scene.value} holds=$holds\n")
        append("loop idle ${now - progressAt} ms, board unchanged ${now - revisionAt} ms, last read ${now - readAt} ms ago, mode=${l.controlMode} remote=${remote != null}\n")
        append("last events: " + l.events.takeLast(6).joinToString(" | ") { "${it.type} ${it.card?.name ?: ""}".trim() })
    }

    // Smart, the way the web table plays (forge-table.mjs): your own spell on top of the stack
    // passes for you, and priority with nothing you could play passes after a short beat.
    /** A look at cards that asks nothing of you ("Looking at cards in …", a reveal). */
    private fun isReveal(st: MatchState): Boolean {
        val p = st.prompt ?: return false
        // A search ("Select a card from your library", chooseSingleEntityForEffect, min 0 because you may find nothing) is a
        // choice even when the card's text says "reveal it": it is never answered for you.
        if (p.method.endsWith("ForEffect") || p.message.startsWith("Select", true)) return false
        return p.min == 0 && (p.method.contains("reveal", true) || p.message.startsWith("Looking at cards", true) || p.message.contains(" reveals", true))
    }
    private fun known(st: MatchState, id: Int) = st.players.any { pl -> (pl.hand + pl.battlefield + pl.graveyard + pl.exile).any { it.id == id } } || st.stack.any { it.source?.id == id }
    private fun mine(st: MatchState, id: Int?) = id != null && st.me.let { (it.hand + it.battlefield + it.graveyard + it.exile).any { c -> c.id == id } }

    /** W1: the (turn, step) where you pressed the gold "To <step>" button; Forge stopping there again is passed for you. */
    private var passFrom: Pair<Int, String?>? = null
    /** The newest engine event when you pressed: anything after it (a CPU spell, a trigger) is "something new" and stops the carry. */
    private var passSeq = 0L
    private var carries = 0
    /** The revision whose unpayable trigger was already announced (one "not paid" chip per ask). */
    private var declinedAt = -1L
    private val shortCasts = dev.cardstashy.nativeplay.ui.ShortCasts()
    private fun scheduleAutoPass(st: MatchState) {
        autoJob?.cancel()
        if (payOn(st)) return
        // The CPU showing you its cards (an opening-hand reveal, a tutor): shown as its own beat, then
        // acknowledged for you. Its choice stays its own; nothing about it waits on a button.
        val p = st.prompt
        if (p != null && isReveal(st) && p.options.none { mine(st, it.cardId) } && p.options.all { o -> o.cardId == null || known(st, o.cardId) } && !p.message.contains("in your", true)) {
            Log.i(TAG, "reveal acknowledged for you: ${p.method} \"${p.message.take(160)}\" options=${p.options.map { it.label }}")
            autoJob = scope.launch(Dispatchers.Main) {
                val first = p.options.firstOrNull()
                revealBeat(Beat(Beat.Kind.ACTION, "CPU reveals", first?.cardId, first?.label?.let(dev.cardstashy.nativeplay.engine.EngineText::dropIds), p.options.drop(1).joinToString(", ") { dev.cardstashy.nativeplay.engine.EngineText.dropIds(it.label) }.ifBlank { null }, durationMs = ACTION_MS), ACTION_MS) {
                    if (latest?.prompt?.id == p.id) { autoAnswering = true; try { reply(p.id, indexes = emptyList()) } finally { autoAnswering = false } }
                }
            }
            return
        }
        // Mobile table M4: triggers that happen together are ordered for you (the box's own Auto order answer), unless you asked to be asked.
        if (p != null) AutoPass.triggerOrder(st, dev.cardstashy.nativeplay.ui.AppSettings.askTriggerOrder)?.let { order ->
            Log.i(TableLog.TAG, "decide order: triggers ordered for you $order (${p.options.map { it.label }})")
            autoJob = scope.launch(Dispatchers.Main) {
                delay(150)
                if (_live.value && latest?.prompt?.id == p.id) { autoAnswering = true; try { replyOrder(p.id, order, false) } finally { autoAnswering = false } }
            }
            return
        }
        // Mobile table M11: Forge offers exactly one target for a must-target: it is taken for you after a beat; the aim line and
        // the asking card show what happened.
        AutoPass.onlyTarget(st)?.let { t ->
            Log.i(TableLog.TAG, "decide target: the one legal target taken for you ${t.kind} ${t.id}")
            autoJob = scope.launch(Dispatchers.Main) {
                delay(ONLY_TARGET_MS)
                if (_live.value && latest?.revision == st.revision && latest?.inputType == "InputSelectTargets") { autoAnswering = true
                    try { if (t.kind == "player") player(t.id) else card(t.id) } finally { autoAnswering = false } }
            }
            return
        }
        // Gaps list 2 (15 Nov, 0:25 to 0:27: "Spellbook Vendor: not paid" said, yet Cancel still waited on him): your own trigger's
        // optional payment with no mana open is declined at once, on Forge's own state, without waiting for a replay or the stack
        // card's show (either could leave it asking). It stays declined while Forge still asks it, whatever the revision.
        dev.cardstashy.nativeplay.ui.Affordability.unpayableTrigger(st)?.let { name ->
            Log.i(TableLog.TAG, "decide ${st.phase} turn ${st.turn} input=${st.inputType} -> cancel (optional payment you can't make: $name)")
            if (declinedAt != st.revision) { declinedAt = st.revision; say("$name: not paid")
                // Better table scene 2: the note also hangs on the trigger's source card itself for a few seconds.
                st.stack.firstOrNull()?.source?.id?.takeIf { id -> st.players.any { p -> p.battlefield.any { it.id == id } } }?.let { id -> scope.launch(Dispatchers.Main) { dev.cardstashy.nativeplay.ui.TileTags.post(id, dev.cardstashy.nativeplay.ui.NO_MANA_SKIPPED) } } }
            autoJob = scope.launch(Dispatchers.Main) {
                delay(150)
                val now = latest
                if (_live.value && now != null && !now.busy && dev.cardstashy.nativeplay.ui.Affordability.unpayableTrigger(now) == name) {
                    autoAnswering = true; try { cancel() } finally { autoAnswering = false } }
            }
            return
        }
        // The other side's "unless its controller pays {3}" with nothing of yours that can pay it: turned down for you, and the table says so.
        dev.cardstashy.nativeplay.ui.Affordability.unpayableTax(st)?.let { said ->
            Log.i(TableLog.TAG, "decide ${st.phase} turn ${st.turn} input=${st.inputType} -> cancel (a cost you can't pay: $said)")
            if (declinedAt != st.revision) { declinedAt = st.revision; say(said) }
            // Its card and its words are there to be read before they do what they say; the attackers after the first one go quickly.
            val step = "${st.turn}:${st.phase}"; val again = dev.cardstashy.nativeplay.ui.AskWords.fee(st) != null && feeStep == step; feeStep = step
            autoJob = scope.launch(Dispatchers.Main) {
                delay(if (again) TAX_AGAIN_MS else TAX_READ_MS)
                val now = latest
                if (_live.value && now != null && !now.busy && dev.cardstashy.nativeplay.ui.Affordability.unpayableTax(now) == said) {
                    autoAnswering = true; try { cancel() } finally { autoAnswering = false } }
            }
            return
        }
        // Finding B: decide on Forge's state, not on a replayed board (a resolved trigger held on the stack read as "your own on top").
        val forge = AutoPass.basis(st, latest) ?: run { Log.i(TableLog.TAG, "decide: board mid-replay (stack ${st.stack.map { it.id }}), waits for Forge's own state"); return }
        val d = decide(forge)
        // Always in the log (public builds too): why the table waited or passed, so a device run can quote it.
        Log.i(TableLog.TAG, "decide ${st.phase} turn ${st.turn} input=${st.inputType} stack=${st.stack.size} -> ${d.op ?: "wait"} (${d.why})")
        val op = d.op ?: return
        // A TRIGGER SHOWS ITSELF: a trigger on top of the stack stays readable at least 900 ms even when nobody can respond. Not
        // yet on screen (its source is still lifting): nothing is passed now; the show that puts it up schedules again.
        var wait = d.delayMs
        val top = (latest?.takeIf { it.revision == st.revision } ?: st).stack.firstOrNull()
        // 0.4.59 T5: every item, spells too: a cast rests on the stack at least 900 ms even when nobody can respond.
        val w = Director.passWaitFor(top?.id, stackSeenAt, st.stack.map { it.id }, SystemClock.elapsedRealtime(), wait)
        if (w == null) { Log.i(TableLog.TAG, "decide: stack item ${top?.id} not on screen yet, pass waits"); return }
        // A card of yours still landing is on the table before the next step starts.
        wait = maxOf(w, landingLeft() + if (_landing.value != null) 200L else 0L)
        autoJob = scope.launch(Dispatchers.Main) {
            delay(wait)
            // Explains itself E3: a stack item open for reading is not passed away under the reader (the clock holds too).
            while (STACK_READ in holds) delay(100)
            if (_live.value && latest?.revision == st.revision) { autoAnswering = true; try { if (op == "cancel") cancel() else ok() } finally { autoAnswering = false } }
        }
    }

    private class Decision(val op: String?, val why: String, val delayMs: Long = 0)
    /** M11: the one legal target is taken after this long, so the question and its asking card are read first. */
    private val ONLY_TARGET_MS = 650L
    /** A tax you can't pay is on screen this long before it is turned down for you. */
    private val TAX_READ_MS = 900L
    private val TAX_AGAIN_MS = 350L
    private var feeStep = ""

    /** A permanent whose only abilities make mana (a land, a mana rock): tapping it is never a reason to stop for you (W7, W8). */
    private fun manaOnly(c: dev.cardstashy.nativeplay.engine.Card): Boolean = dev.cardstashy.nativeplay.ui.Glow.manaOnly(c)

    /**
     * W1, W7, W8: the one place that decides whether the table waits on you. It waits only while Forge offers you a real choice you
     * can make now: a card or ability it lists as actionable that is not plainly unpayable (ShortCasts) and is not only a mana ability;
     * a block with a creature that could block. Otherwise the step is passed for you, after its normal beat. Your phase stops and full
     * control still stop. Every decision is logged under TableStep as one "decide" line.
     */
    private fun decide(st: MatchState): Decision {
        // Randall 10 Nov on 0.4.56 (Spellbook Vendor, "you may pay {1}" with no mana): Arena never asks you to pay what you can't.
        // Your own trigger, resolving on top of the stack, asks for an optional payment you have no mana for: it is declined for
        // you at once in scheduleAutoPass (before this), and the table says so. A spell or an ability you start yourself never is.
        if (st.prompt != null || !st.buttons.okEnabled) return Decision(null, "a question or no button")
        val stopHere = st.phaseStops?.containsKey("${if (st.activePlayer == st.viewer) "you" else "opponent"}:${st.phase}") == true
        if (st.inputType == "InputBlock") {
            if (st.controlMode == "full" || stopHere) return Decision(null, "blocks: your stop")
            val can = st.me.battlefield.filter { it.isCreature && !it.tapped }
            return if (can.isEmpty()) Decision("ok", "blocks: no untapped creature can block", 900)
            else Decision(null, "blocks: ${can.size} could block (${can.take(4).joinToString(",") { it.name }})")
        }
        if (st.inputType != "InputPassPriority" || st.priorityPlayer != st.viewer) return Decision(null, "not a priority pass")
        // W1: the step you already pressed through, offered again with nothing new: carry on to the step the button named.
        val again = passFrom
        if (again != null) {
            if (again.first == st.turn && again.second == st.phase && st.stack.isEmpty() && st.activePlayer == st.viewer && carries < 3 &&
                st.events.none { it.seq > passSeq && it.type !in setOf("turn", "phase", "priority") }) {
                carries++
                return Decision("ok", "carry: ${st.phase} offered again after your press", 150)
            }
            if (again.first != st.turn || again.second != st.phase || st.stack.isNotEmpty()) passFrom = null
        }
        if (st.controlMode == "full") return Decision(null, "full control")
        if (stopHere) return Decision(null, "your phase stop")
        val ownTop = st.stack.firstOrNull()?.controller == st.viewer
        // Mobile table M3: your own spell or trigger resolves by itself. With "Stop to respond" on, the table waits when
        // something of yours could be played in response (what glows, the same rule as every other stop).
        if (ownTop) {
            if (dev.cardstashy.nativeplay.ui.AppSettings.stopToRespond && dev.cardstashy.nativeplay.ui.Glow.stopsFor(st, shortCasts).isNotEmpty())
                return Decision(null, "your own on top: Stop to respond is on and you could respond")
            return Decision("ok", "your own spell or ability on top", 200)
        }
        // Smart auto-pass (director spec 6a): Forge sometimes lists a card you plainly can't pay for as actionable ("unknown"
        // affordability, a {1}{R} creature with one land out). Those don't count, nor do mana abilities.
        // W7/W8 (seen again on live 0.4.56: "Respond to …?" with two lands and no instant): the table stops only for what glows
        // (glow-rules.md), so the stop and the light can never disagree. An id Forge lists that is not one of your cards (none
        // found in hand, field, graveyard, exile or the command zone) is no reason to stop; it used to count.
        val blocked = runCatching { shortCasts.blocked(st) }.getOrDefault(emptyMap())
        val mine = st.me.hand + st.me.battlefield + st.me.graveyard + st.me.exile + st.me.command
        val real = dev.cardstashy.nativeplay.ui.Glow.stopsFor(st, shortCasts)
        val cards = real.take(6).joinToString(",") { id -> mine.firstOrNull { it.id == id }?.let { "${it.name}:${st.selection.affordability[id] ?: "?"}" } ?: "$id" }
        val dropped = (st.selection.actionable - real.toSet()).take(6).joinToString(",") { id -> mine.firstOrNull { it.id == id }?.let { "${it.name}:${blocked[id] ?: st.selection.affordability[id] ?: "quiet"}" } ?: "$id:not yours" }
        if (dropped.isNotEmpty()) Log.i(TableLog.TAG, "decide dropped $dropped")
        if (real.isNotEmpty()) return Decision(null, "${if (st.stack.isNotEmpty()) "respond" else "play"} stop yes, cards=$cards")
        // Your turn, nothing to play and nothing that can attack: straight to the end of the turn in one beat ("End turn").
        val yourTurn = st.activePlayer == st.viewer
        val canAttack = st.me.battlefield.any { it.isCreature && !it.tapped && !it.summoningSick }
        val toEnd = yourTurn && !canAttack && st.stack.isEmpty() && st.buttons.cancelEnabled && st.buttons.cancel?.contains("end", true) == true
        return Decision(if (toEnd) "cancel" else "ok", "${if (st.stack.isNotEmpty()) "respond" else "play"} stop no (nothing you can do now)${if (toEnd) ", to end of turn" else ""}", 700)
    }
}

/** What the table says when Forge refused the match: an out-of-date rules bundle in plain words, anything else as Forge said it. */
internal const val RULES_OUT_OF_DATE = "The card rules on this device are out of date, so the match can't start.\nConnect to the internet, then close CardStashy fully and open it again."
internal const val HOST_UNAVAILABLE = "The match server isn’t responding. Check your connection and try again."
internal fun failureText(failure: String?, errors: List<String>): String =
    if (failure == "host_sign_in") "Sign in again to play with a friend."
    else if (failure == "host_access_denied") "This account doesn’t have a seat in that match."
    else if (failure?.startsWith("host_") == true) "This match has ended. Start a new match with your friend."
    else if ((listOfNotNull(failure) + errors).any { it.contains("rules_data_stale") || it.contains("rules_data_unavailable") }) RULES_OUT_OF_DATE
    else errors.mapNotNull(::refusedCard).distinct().takeIf { it.isNotEmpty() && it.size == errors.distinct().size }?.joinToString("\n") ?: (listOf(failure ?: "native_failed") + errors).joinToString("\n")

/** Forge's own reason one card stops a match ("human:rules_data_card_not_legal:Black Lotus"), in plain words; null for anything else. */
private val CARD_REFUSED = Regex("^(human|opponent|[^:]*):rules_data_(card_not_legal|card_restricted|card_unmapped|print_unreleased_as_of|print_release_unverified):(.+)$")
private val COMPANION_REFUSED = Regex("^(human|opponent|[^:]*):companion_(?:sideboard_setup|designation)_not_supported$")
/** Forge's deck check: a card the format's list doesn't hold, cards in other colors than the commander's, and its own rules about a deck ("should have at least 60 cards"). */
private val NOT_IN_FORMAT = Regex("^(human|opponent|[^:]*):Cards not admitted by pinned native (.+?) card pool: (.+)$", RegexOption.DOT_MATCHES_ALL)
private val OFF_COLOR = Regex("^(human|opponent|[^:]*):contains one or more cards that do not match the commanders color identity:\\s*(.+)$", RegexOption.DOT_MATCHES_ALL)
private val DECK_RULE = Regex("^(human|opponent|[^:]*):((?:contains|has|must|should)\\b.+)$", RegexOption.DOT_MATCHES_ALL)
private fun whose(seat: String) = if (seat == "human") "Your deck" else "The CPU’s deck"
private fun refusedCard(error: String): String? {
    COMPANION_REFUSED.find(error)?.let { return "${whose(it.groupValues[1])} has a companion, and companions can’t be used yet." }
    NOT_IN_FORMAT.find(error)?.destructured?.let { (seat, format, cards) -> return "${whose(seat)} can’t play $format. Not legal in it: $cards." }
    OFF_COLOR.find(error)?.destructured?.let { (seat, list) -> val cards = list.split("\n").map { it.trim() }.filter { it.isNotEmpty() }
        return "${whose(seat)} has cards outside its commander’s colors: ${cards.take(4).joinToString("; ")}" + (if (cards.size > 4) " and ${cards.size - 4} more." else ".") }
    DECK_RULE.find(error)?.destructured?.let { (seat, rule) -> return "${whose(seat)} ${rule.trim().replace(Regex("\\s+"), " ").trimEnd('.')}." }
    val (seat, why, card) = CARD_REFUSED.find(error)?.destructured ?: return null
    return when (why) {
        "card_not_legal" -> "${whose(seat)} can’t play this format: $card isn’t legal in it."
        "card_restricted" -> "${whose(seat)} has more than one $card, and this format allows only one."
        "card_unmapped" -> "${whose(seat)} has a card the rules engine can’t play yet: $card."
        else -> "${whose(seat)} has a card that isn’t out yet: $card."
    }
}
