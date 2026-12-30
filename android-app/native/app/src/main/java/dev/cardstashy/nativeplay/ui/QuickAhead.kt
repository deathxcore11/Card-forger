package dev.cardstashy.nativeplay.ui

import android.content.Context
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.account.Decks as Workspace
import dev.cardstashy.nativeplay.engine.ForgeService
import dev.cardstashy.nativeplay.match.EngineNames
import dev.cardstashy.nativeplay.match.MetaDecks
import dev.cardstashy.nativeplay.match.Pick
import dev.cardstashy.nativeplay.match.QuickOpponent
import dev.cardstashy.nativeplay.match.QuickPlay
import dev.cardstashy.nativeplay.match.QuickPower
import dev.cardstashy.nativeplay.match.quickInput
import dev.cardstashy.nativeplay.play.MatchRecord
import dev.cardstashy.nativeplay.play.RandomBuild
import dev.cardstashy.nativeplay.play.TableDecks
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.joinAll
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Quick Play's opponent, chosen one way for the lobby and for Play home (A.playFindOpponent), and chosen ahead.
 *
 * The home's Play used to open the lobby and only then read the deck lists (up to 4 s), rate them (up to 10 s) and pick the CPU's deck.
 * Now the deck the stage rests on gets its opponent while the player looks at it, and Play opens the versus screen on the press;
 * a choice still running is waited for there.
 */
internal object QuickAhead {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    private var lists: Pair<String?, LobbySources>? = null
    /** The deck lists read so far, shared by the lobby and the home; another account starts its own (community lists are personal). */
    @Synchronized fun sources(userId: String?): LobbySources = lists?.takeIf { it.first == userId }?.second ?: LobbySources().also { lists = userId to it }

    /** Every deck the CPU could bring in [format]: your decks, each source read so far, the tournament lists and finished random builds. Each is a copy. */
    suspend fun pool(context: Context, format: String, userId: String?): List<JsonObject> = withContext(Dispatchers.Default) {
        val sources = sources(userId)
        // The home has not opened your deck list yet: its copy on the device is the same one.
        (Workspace.decks.value ?: runCatching { Workspace.fullCopy(context)?.let { Workspace.parse(com.google.gson.JsonParser.parseString(it).asJsonObject) } }.getOrNull()).orEmpty().map { it.raw.deepCopy().apply { addProperty("format", it.format) } } +
            // The free Commander precons are always there (no network wait), so a Commander CPU is never only tournament lists.
            (if (format == "Commander") TableDecks.free.value.orEmpty().map { it.raw.deepCopy() } else emptyList()) +
            listOf("precons", "community", "meta").flatMap { sources.entries(it, format).map { e -> e.deck } } +
            MetaDecks.cached(context, format) + readyBuilds { RandomBuild.ready(format) }
    }

    // Finished random builds are optional. The background engine may be booting or scoring another deck.
    internal suspend fun readyBuilds(fetch: suspend () -> List<JsonObject>): List<JsonObject> =
        withTimeoutOrNull(200L) { fetch() }.orEmpty()

    /** Random means every source: the format's tournament lists and precons too if there are none yet (the site waits 4 s for them). */
    suspend fun read(context: Context, format: String, userId: String?) {
        val sources = sources(userId)
        val jobs = listOf(scope.launch { MetaDecks.lists(context, format) }) +
            (if (sources.entries("precons", format).isEmpty()) listOf(scope.launch { sources.load(context, "precons", format, userId != null) }) else emptyList())
        withTimeoutOrNull(4000) { jobs.joinAll() }
    }

    /** The CPU deck for [you] in [format] at [level] (Power-matched, streak-aware). Throws NoOpponent. */
    suspend fun choose(context: Context, you: JsonObject, format: String, level: String, userId: String?): QuickOpponent.Result {
        read(context, format, userId)
        val candidates = pool(context, format, userId)
        val streak = MatchRecord.quickStreak(context, userId, format)
        // The decks are copied and the engine is asked once for every name in every deck, never on the main thread:
        // right after an update Forge can still be loading, and Commander has hundreds of lists to check (the 0.4.12 freeze).
        return withContext(Dispatchers.Default) {
            val names = java.util.IdentityHashMap<JsonObject, List<String>>()
            (listOf(you) + candidates).forEach { d -> names[d] = EngineNames.names(EngineNames.deck(d)).toList() }
            val unknown = ForgeService.unknownNames(names.values.flatten().toSet()).toSet()
            val mine = names.getValue(you).filter { it in unknown }
            if (mine.isNotEmpty()) throw QuickOpponent.NoOpponent(engineMissingText("Your deck", mine.distinct().sorted()))
            // Use available Power reads, then the same random fallback as the site. Apply one budget across all candidates.
            val deadline = System.currentTimeMillis() + 1_500
            accepted(you, format, candidates, ForgeService::refusals) { from ->
                QuickOpponent.choose(you, from, eligible = { d -> forgeCpuDeckComplete(d) && names[d].orEmpty().none { it in unknown } },
                    difficulty = level, streak = streak, rate = { d -> QuickPower.rate(format, d, deadline) }) }
        }
    }

    /** How many CPU decks Forge may turn down before the last one is played as it is. */
    private const val TURNED_DOWN = 5
    /**
     * A chosen CPU deck is shown to Forge before it is anyone's opponent: one it would refuse (a card that has since left the format) used to
     * end in "The match stopped" after Play. It is left out and another is chosen. What Forge has against your own deck is for the table to say.
     */
    internal suspend fun accepted(you: JsonObject, format: String, candidates: List<JsonObject>, refusals: (String) -> List<String>, choose: suspend (List<JsonObject>) -> QuickOpponent.Result): QuickOpponent.Result {
        var from = candidates; var r = choose(from)
        repeat(TURNED_DOWN) {
            val said = refusals(quickInput(format, you, r.deck))
            if (said.isEmpty() || said.any { !it.startsWith("opponent:") }) return r
            android.util.Log.i("QuickWait", "opponent turned down by Forge: ${said.first().take(160)}")
            from = from.filter { it != r.deck }
            r = try { choose(from) } catch (_: QuickOpponent.NoOpponent) { return r }
        }
        return r
    }

    /** The match a chosen opponent makes, as the lobby starts it. */
    fun table(you: JsonObject, name: String, format: String, r: QuickOpponent.Result) =
        Pick.Table(you, name, format, factName(you), r.deck, "Medium", quick = true, matchup = r.line, cover = coverOf(you))

    /** A deck as the table seats it (the lobby's own seat: its id and format on the record). */
    fun seat(d: TableDecks.Deck): JsonObject = d.raw.deepCopy().apply { if (!has("id")) addProperty("id", d.id); addProperty("format", d.format) }

    /** One deck's opponent, chosen or on its way. [live]: still the one the page or a match wants. */
    private class Ahead(val deck: TableDecks.Deck, val you: JsonObject, val level: String, val userId: String?, val at: Long, val pick: Deferred<Pick.Table>) { var warm = false; @Volatile var live = true }
    private var now: Ahead? = null
    private fun drop() { now?.let { it.live = false; it.pick.cancel() }; now = null }
    /** An opponent chosen this long ago is chosen again: the lists, your streak and your decks move on. */
    private const val STALE_MS = 20 * 60_000L

    private fun ask(context: Context, d: TableDecks.Deck, userId: String?): Ahead {
        val app = context.applicationContext; val you = seat(d); val level = CpuLevel.level.value
        return Ahead(d, you, level, userId, android.os.SystemClock.elapsedRealtime(), scope.async {
            val t0 = android.os.SystemClock.elapsedRealtime()
            // The first start after an update can still be reading the cards.
            ForgeService.status.first { it is ForgeService.Status.Ready || it is ForgeService.Status.Failed }
            table(you, d.name.ifBlank { "Untitled deck" }, d.format, choose(app, you, d.format, level, userId)).also {
                android.util.Log.i("QuickWait", "opponent chosen ahead in ${android.os.SystemClock.elapsedRealtime() - t0} ms") }
        })
    }

    /**
     * The home's stage rests on [d], a deck Quick Play can take: its opponent is chosen now. [pictures]: both decks' pictures start loading
     * too. Only for a deck the player opened on or turned to; the ones that pass by on their own would fetch hundreds of cards for nothing.
     */
    @Synchronized fun prepare(context: Context, d: TableDecks.Deck, userId: String?, pictures: Boolean) {
        CpuLevel.init(context); QuickPower.init(context)
        val a = current(d, userId) ?: run { drop(); ask(context, d, userId).also { now = it } }
        if (!pictures || a.warm) return
        a.warm = true; val app = context.applicationContext
        QuickPlay.warmDeck(app, a.you, 0)
        scope.launch { runCatching { a.pick.await() }.getOrNull()?.let { if (a.live) QuickPlay.warmDeck(app, it.cpu, 1) } }
    }

    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    private fun current(d: TableDecks.Deck, userId: String?): Ahead? = now?.takeIf { a -> a.deck.id == d.id && a.deck.format == d.format && a.userId == userId && a.level == CpuLevel.level.value &&
        android.os.SystemClock.elapsedRealtime() - a.at < STALE_MS && !(a.pick.isCompleted && a.pick.getCompletionExceptionOrNull() != null) && a.deck.raw == d.raw }

    /** Play was pressed on [d]: its match, ready or on its way. The next match gets a new opponent. */
    @Synchronized fun take(context: Context, d: TableDecks.Deck, userId: String?): Pick.Soon {
        CpuLevel.init(context); QuickPower.init(context)
        val a = current(d, userId) ?: run { drop(); ask(context, d, userId) }
        now = null
        return Pick.Soon(a.you, d.name.ifBlank { "Untitled deck" }, d.format, factName(a.you), coverOf(a.you), a.pick)
    }

    /** For tests: forgets what was chosen ahead. */
    @Synchronized internal fun reset() { drop(); lists = null }
}
