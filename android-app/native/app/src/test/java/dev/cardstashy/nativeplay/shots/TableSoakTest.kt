package dev.cardstashy.nativeplay.shots

import android.graphics.BitmapFactory
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.test.onRoot
import cardstashy.forge.LocalEngine
import com.github.takahirom.roborazzi.captureRoboImage
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.art.CardImageTest
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.match.EngineSession
import dev.cardstashy.nativeplay.match.LocalSession
import dev.cardstashy.nativeplay.match.MatchController
import dev.cardstashy.nativeplay.match.Reply
import dev.cardstashy.nativeplay.match.Stage
import dev.cardstashy.nativeplay.match.forgeInput
import dev.cardstashy.nativeplay.play.TableDecks
import dev.cardstashy.nativeplay.ui.Glow
import dev.cardstashy.nativeplay.ui.TableScreen
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.annotation.LooperMode
import java.io.File
import java.nio.file.Files
import java.util.Random
import java.util.concurrent.TimeUnit

/**
 * Whole matches on the whole table: the app's own screen, its own controller and the real engine with real precon lists, played by a
 * scripted person who taps only what the table lets them tap (what glows, the prompt, the gold button). It fails on anything that
 * throws while composing or drawing, on a match that cannot start, and on a table that stands still. What it counts is printed:
 * how often the stuck watch had to step in, every place the table waited with nothing to do, and every question it was asked.
 *
 * ENGINE_ROOT = the unpacked engine; SOAK_SEED = the first seed, SOAK_N = matches (default 1), SOAK_DECKS = "you|cpu" by precon key,
 * SOAK_TURNS = the last turn (default 14), SOAK_ART = a folder of card pictures by name (soak-art.py), SOAK_SHOTS = 1 keeps pictures.
 * SOAK_FILM = "4-6:200" films turns 4 to 6, one picture each 200 ms of the table's clock, into shots/film-<shape>-<seed>.
 * SOAK_REBUILDS = 1 prints what the table builds again each frame while nothing on it changes (Rebuilds): it should be nothing.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@LooperMode(LooperMode.Mode.PAUSED)
class TableSoakTest {
    private val art = System.getenv("SOAK_ART")?.let(::File)?.takeIf { it.isDirectory }
    private val pics = java.util.concurrent.ConcurrentHashMap<String, androidx.compose.ui.graphics.ImageBitmap>()
    private fun file(name: String, crop: Boolean) = (if (crop) "crop-" else "full-") + name.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-') + ".jpg"
    init {
        dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication())
        CardImageTest.art = { n, crop -> art?.let { d -> val f = file(n, crop); pics[f] ?: d.resolve(f).takeIf { it.exists() }?.let { BitmapFactory.decodeFile(it.path)?.asImageBitmap()?.also { b -> pics[f] = b } } } }
    }
    @get:org.junit.Rule val rule = androidx.compose.ui.test.junit4.createAndroidComposeRule<androidx.activity.ComponentActivity>()

    private val repo = File(System.getProperty("repoRoot"))
    /** The free precons as the app deals them, by key ("fic-cloud"); a Standard starter reads the same way. */
    private fun deck(key: String): JsonObject {
        val d = JsonParser.parseString(File(repo, "data/play-starters/precons.json").readText()).asJsonObject.getAsJsonArray("decks").map { it.asJsonObject }.first { it["key"].asString == key }
        val rows = d.getAsJsonArray("rows").map { it.asJsonObject }
        return JsonObject().apply {
            addProperty("name", d["name"].asString); addProperty("format", d["format"].asString)
            rows.firstOrNull { it.get("commander")?.asBoolean == true }?.let { addProperty("commander", it["name"].asString) }
            add("cards", com.google.gson.JsonArray().apply { rows.forEach { r -> add(JsonObject().apply { addProperty("name", r.get("was")?.asString ?: r["name"].asString); addProperty("qty", r.get("qty")?.asInt ?: 1) }) } })
        }
    }

    private class Tally { var did = ""; var taps = 0; var idle = 0; var freed = 0; val asked = sortedMapOf<String, Int>(); val stalls = ArrayList<String>(); val notes = sortedSetOf<String>(); var slowest = 0L
        /** By kind of tap, in the table's own ms: until something on the table moves, and until it takes the next tap. */
        val moved = sortedMapOf<String, ArrayList<Int>>(); val open = sortedMapOf<String, ArrayList<Int>>() }

    private fun play(seed: Long, you: String, cpu: String, turns: Int, shots: File?): String {
        val a = deck(you); val b = deck(cpu); val format = a["format"].asString
        val input = forgeInput(format, a, b, "Medium", startingPlayer = if (seed % 2 == 0L) "first" else "second", quick = false, setup = null)
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
        val t = Tally(); val rnd = Random(seed)
        val c = MatchController(scope, input) {
            val s = LocalSession(LocalEngine.start(input, 20261226L + seed))
            object : EngineSession { override fun call(method: String, path: String, body: String?): Reply { val t0 = System.nanoTime(); return s.call(method, path, body).also { t.slowest = maxOf(t.slowest, (System.nanoTime() - t0) / 1_000_000) } }; override fun close() = s.close() }
        }
        dev.cardstashy.nativeplay.match.TableLog.on = System.getenv("SOAK_LOG") == "1"
        val rebuilds = System.getenv("SOAK_REBUILDS") == "1"; val built = sortedMapOf<String, HashMap<String, Int>>(); val frames = HashMap<String, Int>(); if (rebuilds) Rebuilds.start()
        rule.mainClock.autoAdvance = false
        rule.runOnUiThread { table.value = c }
        c.start()
        val tried = HashSet<String>(); var lastSeen = ""; var still = 0; var waited = 0; var shotTurn = -1; var n = 0; var end = ""
        val film = System.getenv("SOAK_FILM")?.let { Regex("(\\d+)-(\\d+):(\\d+)").matchEntire(it)?.destructured?.let { (f, l, e) -> Triple(f.toInt(), l.toInt(), e.toLong()) } }
        val t0 = System.currentTimeMillis()
        // SOAK_REAL=1: the table's clock keeps to real time in 20 ms steps, so Forge's own time counts as it does on a device.
        val real = System.getenv("SOAK_REAL") == "1"; val step = if (real) 20L else 100L
        var tapAt = -1; var tapKind = ""; var tapSig = ""; var stirred = false
        while (System.currentTimeMillis() - t0 < 600_000) {
            rule.mainClock.advanceTimeBy(step); shadowOf(android.os.Looper.getMainLooper()).idleFor(step, TimeUnit.MILLISECONDS); n++
            // Forge thinks in real time and the table in this clock: give it a moment each step so the two stay near each other.
            if (real) { val ahead = n * step - (System.currentTimeMillis() - t0); if (ahead > 0) Thread.sleep(ahead) } else Thread.sleep(if (c.shown.value?.busy == false) 2 else 12)
            val st = c.shown.value
            if (c.stage.value == Stage.FAILED) { end = "FAILED ${c.failure.value}"; break }
            if (c.noResult.value != null) { end = "DEAD END ${st?.prompt?.method} \"${st?.prompt?.rawMessage?.take(160)}\""; break }
            if (st == null) continue
            c.note.value?.let { t.notes += it }; if (c.freed > t.freed) { t.freed = c.freed; t.stalls += "FREED turn ${st.turn} ${st.phase} input=${st.inputType} prompt=${st.prompt?.method} beat=${c.beat.value?.title} banner=${c.banner.value?.text} stack=${st.stack.map { it.source?.name }}" }
            if (st.finished) { end = "FINISHED ${if (st.draw) "draw" else if (st.winnerPlayerId == st.viewer) "you" else "cpu"} turn ${st.turn} life ${st.me.life}-${st.cpu.life}"; break }
            if (st.turn > turns) { end = "TURN LIMIT ${st.turn} life ${st.me.life}-${st.cpu.life}"; break }
            if (shots != null && c.stage.value == Stage.PLAYING && st.turn != shotTurn && st.turn > 1 && st.stack.isEmpty() && c.live.value) { shotTurn = st.turn
                rule.onRoot().captureRoboImage(File(shots, "seed$seed-turn${st.turn}.png").path) }
            film?.let { (f, l, every) -> if (st.turn in f..l && c.stage.value == Stage.PLAYING && (n * step) % every == 0L) {
                val dir = File(System.getProperty("shotsDir"), "film-${if (shape0.isEmpty()) "table" else shape0}-$seed").apply { mkdirs() }
                rule.onRoot().captureRoboImage(File(dir, "%06d-t%02d-%s-%s.png".format(n * step, st.turn, (st.phase ?: "").take(10).replace(' ', '_'), c.beat.value?.title?.take(18)?.replace(Regex("[^A-Za-z]"), "_") ?: "")).path) } }
            val sig = "${st.revision} ${c.stage.value} ${c.live.value} ${c.sending.value} ${c.beat.value?.title} ${c.banner.value?.text} ${c.travel.value?.key} ${c.trigger.value?.key}"
            if (sig == lastSeen) still++ else { still = 0; lastSeen = sig }
            if (rebuilds) { val got = Rebuilds.take(); if (c.stage.value == Stage.PLAYING) { val at = when { still < 4 -> "something moves"; c.live.value -> "your move"; else -> "waiting" }
                frames.merge(at, (step / 16).toInt(), Int::plus); built.getOrPut(at) { HashMap() }.let { m -> got.forEach { (k, v) -> m.merge(k, v, Int::plus) } } } }
            if (tapAt >= 0) {
                if (!stirred && "${st.revision} ${c.travel.value?.key} ${c.trigger.value?.key} ${c.beat.value?.title}" != tapSig) { stirred = true; t.moved.getOrPut(tapKind) { ArrayList() } += (n - tapAt) * step.toInt() }
                if (c.live.value && !c.sending.value && c.travel.value == null && c.trigger.value == null && c.beat.value == null) { t.open.getOrPut(tapKind) { ArrayList() } += (n - tapAt) * step.toInt(); tapAt = -1 }
            }
            // Nothing on the table has changed for 25 s of its own clock.
            if (still * step == 25_000L) t.stalls += "turn ${st.turn} ${st.phase} input=${st.inputType} prompt=${st.prompt?.method} live=${c.live.value} sending=${c.sending.value} busy=${st.busy} stack=${st.stack.size}"
            if (still * step >= 90_000) { end = "STUCK turn ${st.turn} ${st.phase} input=${st.inputType} prompt=${st.prompt?.method} msg=\"${st.message.take(140)}\" buttons=${st.buttons} live=${c.live.value} err=${st.lastActionError}"; break }
            if (!c.live.value || c.sending.value) { waited = 0; continue }
            // A person looks first: five steps, and longer when the table should be moving on by itself.
            if (++waited * step < 500) continue
            val before = st.revision
            act(c, st, tried, rnd, t, (waited * step / 100).toInt())
            if (c.sending.value) { t.taps++; waited = 0
                tapAt = n; stirred = false; tapSig = "${st.revision} ${c.travel.value?.key} ${c.trigger.value?.key} ${c.beat.value?.title}"
                val yours = if (st.activePlayer == st.viewer) "yours" else "theirs"
                tapKind = "${if (st.prompt != null) "answer" else st.inputType?.removePrefix("Input")} ${t.did} $yours" } else if (waited * step == 6_000L && st.revision == before) { t.idle++; t.notes += "waited: turn ${st.turn} ${st.phase} ${st.inputType} actionable=${st.selection.actionable.size}" }
        }
        t.freed = c.freed
        if (rebuilds) { Rebuilds.stop(); built.forEach { (at, m) -> val f = frames[at]!!; println("SOAK   built again, $at ($f frames): ${"%.1f".format(m.values.sum() / f.toFloat())} a frame"); m.entries.sortedByDescending { it.value }.take(24).forEach { println("SOAK      %.2f  %s".format(it.value / f.toFloat(), it.key)) } } }
        if (shots != null) runCatching { rule.onRoot().captureRoboImage(File(shots, "seed$seed-end.png").path) }
        rule.runOnUiThread { table.value = null }
        rule.mainClock.advanceTimeBy(200); shadowOf(android.os.Looper.getMainLooper()).idleFor(200, TimeUnit.MILLISECONDS)
        c.close(); scope.coroutineContext[kotlinx.coroutines.Job]?.cancel()
        val line = "SOAK seed=$seed $you vs $cpu | ${end.ifEmpty { "OUT OF TIME" }} | table ${n * step / 1000}s real ${(System.currentTimeMillis() - t0) / 1000}s taps=${t.taps} freed=${t.freed} slowestCall=${t.slowest}ms"
        println(line); println("SOAK   asked ${t.asked}"); t.open.forEach { (k, v) -> val s = v.sorted(); val m = t.moved[k].orEmpty().sorted(); println("SOAK   tap $k n=${v.size}: moves after ${m.getOrNull(m.size / 2)} ms, open again after ${s[s.size / 2]} ms (longest ${s.last()})") }; t.stalls.forEach { println("SOAK   still: $it") }; t.notes.forEach { println("SOAK   note: $it") }
        return line
    }

    /** One tap of a person who plays what glows. Never answers what the table is about to answer by itself. */
    private fun act(c: MatchController, st: MatchState, tried: HashSet<String>, rnd: Random, t: Tally, waited: Int) {
        t.did = ""
        st.prompt?.let { p ->
            val kind = "${p.method}${if (p.nameCount != null) " name" else if (p.assignAmount != null) " amounts" else if (p.ordered) " order" else if (p.deadEnd) " DEAD" else ""}"
            t.asked.merge(kind, 1, Int::plus)
            when {
                p.deadEnd -> c.leaveNoResult()
                p.method == "confirm" || p.method == "showConfirmDialog" -> c.reply(p.id, value = rnd.nextInt(4) != 0)
                p.nameCount != null -> c.replyText(p.id, "Lightning Bolt")
                p.method == "showInputDialog" -> c.replyText(p.id, p.options.getOrNull(0)?.valueText ?: "${p.max.coerceIn(1, 3)}")
                p.assignAmount != null -> c.reply(p.id, amounts = p.autoAssign())
                p.ordered -> c.replyOrder(p.id, p.destinationIndexes.ifEmpty { p.options.indices.toList() }, false)
                else -> { val n = maxOf(p.min, if (p.max > 0 && rnd.nextInt(5) != 0) 1 else 0).coerceAtMost(p.options.size); c.reply(p.id, indexes = p.options.map { it.index }.shuffled(rnd).take(n)) }
            }
            return
        }
        val input = st.inputType ?: return; val sel = st.selection
        t.asked.merge(input, 1, Int::plus)
        when {
            st.isMulligan -> if (st.buttons.okEnabled) c.ok() else sel.cards.firstOrNull()?.let { c.card(it) }
            input == "InputPassPriority" -> {
                val glow = Glow.stopsFor(st)
                val mine = (st.me.hand + st.me.battlefield + st.me.graveyard + st.me.exile + st.me.command).associateBy { it.id }
                fun fresh(id: Int) = "${st.turn}:${st.phase}:$id" !in tried
                val land = glow.firstOrNull { mine[it]?.isLand == true && mine[it]?.zone == "Hand" && fresh(it) }
                val spell = glow.filter { mine[it]?.isLand != true && fresh(it) }.let { if (it.isEmpty()) null else it[rnd.nextInt(it.size)] }
                val pick = land ?: spell
                if (pick != null) { t.did = if (pick == land) "land" else if (mine[pick]?.zone == "Hand") "cast" else "ability"; tried += "${st.turn}:${st.phase}:$pick"; c.card(pick) }
                // Nothing left to do: the gold button, once the table has had time to move on by itself.
                else if (glow.isNotEmpty() || waited > 60) c.ok()
            }
            input == "InputAttack" -> { val next = sel.actionable.firstOrNull { st.card(it)?.attacking != true && tried.add("a${st.turn}:$it") }; if (next != null && rnd.nextInt(5) != 0) c.card(next) else c.ok() }
            input == "InputBlock" -> {
                val foe = st.cpu.battlefield.filter { it.attacking }; val can = st.me.battlefield.filter { it.isCreature && !it.tapped && !it.blocking && tried.add("b${st.turn}:${it.id}") }
                if (foe.isNotEmpty() && can.isNotEmpty() && rnd.nextInt(3) != 0) c.block(can.first().id, foe[rnd.nextInt(foe.size)].id) else if (!tried.add("done${st.turn}:${st.revision / 1000}:${st.phase}")) c.noBlocks() // refused once: take the blocks back, as the table offers
                else if (st.buttons.okEnabled) c.ok()
            }
            input.startsWith("InputPayMana") -> if (st.buttons.okEnabled) c.ok() else if (st.buttons.cancelEnabled) c.cancel()
            input == "InputSelectTargets" || sel.cards.isNotEmpty() || sel.players.isNotEmpty() -> {
                val foe = sel.cards.filter { st.card(it)?.controller != st.viewer && it !in sel.chosenCards }; val own = sel.cards.filter { it !in sel.chosenCards }
                when {
                    st.buttons.okEnabled && (sel.chosenCards.isNotEmpty() || sel.chosenPlayers.isNotEmpty() || rnd.nextInt(3) == 0) -> c.ok()
                    st.cpu.id in sel.players && st.cpu.id !in sel.chosenPlayers -> c.player(st.cpu.id)
                    foe.isNotEmpty() -> c.card(foe[rnd.nextInt(foe.size)])
                    own.isNotEmpty() -> c.card(own[rnd.nextInt(own.size)])
                    sel.stackTargets.isNotEmpty() -> c.stackItem(sel.stackTargets.first())
                    sel.players.isNotEmpty() -> c.player(sel.players.first())
                    st.buttons.okEnabled -> c.ok()
                    st.buttons.cancelEnabled -> c.cancel()
                }
            }
            st.buttons.okEnabled -> c.ok()
            st.buttons.cancelEnabled -> c.cancel()
        }
    }

    private val table = androidx.compose.runtime.mutableStateOf<MatchController?>(null)
    private var shape0 = ""

    private fun run(shape: String) {
        shape0 = shape
        val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue("ENGINE_ROOT not set", root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        val from = System.getenv("SOAK_SEED")?.toLongOrNull() ?: 1L; val n = System.getenv("SOAK_N")?.toIntOrNull() ?: 1; val turns = System.getenv("SOAK_TURNS")?.toIntOrNull() ?: 14
        val keys = System.getenv("SOAK_DECKS")?.split('|')
        val shots = if (System.getenv("SOAK_SHOTS") == "1") File(System.getProperty("shotsDir"), "soak-$shape").apply { mkdirs() } else null
        rule.setContent { table.value?.let { k -> androidx.compose.runtime.key(k) { TableScreen(k, onHome = {}, onRematch = {}) } } }
        val lines = (from until from + n).map { seed -> val pair = keys ?: COMMANDER.let { listOf(it[(seed % it.size).toInt()], it[((seed * 3 + 1) % it.size).toInt()]) }; play(seed, pair[0], pair[1], turns, shots) }
        val bad = lines.filter { "FINISHED" !in it && "TURN LIMIT" !in it }
        assertTrue(bad.joinToString("\n"), bad.isEmpty())
    }

    @Config(sdk = [35], qualifiers = "w411dp-h960dp-420dpi") @Test fun phone() = run("phone")
    @Config(sdk = [35], qualifiers = "w960dp-h411dp-land-420dpi") @Test fun sideways() = run("sideways")
    @Config(sdk = [35], qualifiers = "w750dp-h833dp-xhdpi") @Test fun fold() = run("fold")

    private companion object { val COMMANDER = listOf("fic-cloud", "fic-yshtola", "tdc-sultai", "msc-wakanda", "msc-avengers", "scd-first-flight", "scd-grave-danger") }
}
