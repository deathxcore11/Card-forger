package dev.cardstashy.nativeplay.play

import android.content.Context
import com.google.gson.JsonArray
import com.google.gson.JsonElement
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.account.Http
import dev.cardstashy.nativeplay.account.replaceTextAtomically
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File
import java.time.LocalDate
import java.time.temporal.IsoFields
import java.time.Instant
import java.time.ZoneOffset

/**
 * Play progression, the web's play-econ-client.js: the wallet, packs, Play collection, Play decks,
 * quest counters and claims come from /api/progress on the site, and every change (open, buy, forge,
 * claim, log-in stamp) is the server's call. The last state is kept on this device per account only
 * so the screen paints at once; the server copy always wins. Never a reward decided here.
 */
@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
object Progress {
    private const val SITE = "https://cardstashy.com"

    class Failure(val code: String, message: String, val retryable: Boolean = false) : Exception(message)

    private val _state = MutableStateFlow<JsonObject?>(null); val state: StateFlow<JsonObject?> = _state
    private val _error = MutableStateFlow<Failure?>(null); val error: StateFlow<Failure?> = _error
    private val _busy = MutableStateFlow(""); val busy: StateFlow<String> = _busy
    private val _deeds = MutableStateFlow<JsonObject?>(null)
    /** GET /api/progress/achievements: every achievement worked out by the server (web 4.3.79). Null until it answers; the home falls back to PlayMath. */
    val deeds: StateFlow<JsonObject?> = _deeds
    suspend fun refreshDeeds() { try { _deeds.value = call("achievements?tz=$tz").also { dev.cardstashy.nativeplay.ui.AchievementToasts.seen(it) } } catch (_: Failure) {} }
    private val _story = MutableStateFlow<List<String>?>(null); val storyRefs: StateFlow<List<String>?> = _story
    private val lock = Mutex()
    // Distinct actions may queue. Repeating a pending tap must never spend twice.
    private class Action(val label: String, val user: String, val body: JsonObject)
    private val actions = mutableListOf<Action>()
    private var cacheDir: File? = null

    fun init(context: Context) { cacheDir = context.applicationContext.filesDir }

    private fun file(user: String) = cacheDir?.let { File(it, "progress-$user.json") }

    /** The device copy for this account, shown before the server answers. */
    suspend fun loadCached() {
        val u = Account.session.value?.userId ?: return
        if (_state.value != null) return
        // Read and parse off the main thread: the state carries the whole Trunk.
        val cached = withContext(Dispatchers.IO) {
            runCatching { file(u)?.takeIf { it.isFile }?.let { JsonParser.parseString(it.readText()) as? JsonObject } }.getOrNull()
        }
        synchronized(this) {
            if (cached?.get("wallet") is JsonObject && Account.session.value?.userId == u) _state.compareAndSet(null, cached)
        }
    }

    /** The device copy is written on one background thread, newest state only. */
    private val writer = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob() + Dispatchers.IO.limitedParallelism(1))
    private var pending: kotlinx.coroutines.Job? = null

    private val deedsScope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.SupervisorJob() + Dispatchers.IO)

    /** Each file has one writer. A failed replacement must stop the sender, never resend the same head in a loop. */
    private fun save(file: File, data: JsonElement): Boolean = try {
        file.replaceTextAtomically(data.toString())
        true
    } catch (_: java.io.IOException) { false }

    @Synchronized private fun set(next: JsonObject, user: String?) {
        if (user == null || Account.session.value?.userId != user) return
        // A login stamp or counters alone cannot render a Play home.
        if (next.get("wallet") !is JsonObject) return
        // E6a: an answer equal to what is already shown changes nothing, so the pages do not recompose and the file is not rewritten.
        if (_state.value == next) return
        val before = _state.value?.get("counters")
        _state.value = next
        // Live toasts (app.js: every new server state is diffed): a Play answer that moved the counters refetches the deeds.
        if (Account.session.value != null && (!dev.cardstashy.nativeplay.ui.AchievementToasts.hasBaseline || before != next.get("counters"))) deedsScope.launch { refreshDeeds() }
        pending?.cancel()
        pending = writer.launch { file(user)?.let { save(it, next) } }
    }

    private suspend fun call(path: String, body: JsonObject? = null, timeoutMs: Int = 15000,
                             user: String? = Account.session.value?.userId): JsonObject = withContext(Dispatchers.IO) {
        val token = user?.let { Account.tokenFor(it) }
        if (user == null || Account.session.value?.userId != user) throw Failure("sign_in", MESSAGES.getValue("sign_in"), true)
        if (token == null) throw offline()
        try {
            val result = Http.call(if (body == null) "GET" else "POST", "$SITE/api/progress/$path", mapOf("Authorization" to "Bearer $token"), body?.toString(), timeoutMs = timeoutMs)
            if (Account.session.value?.userId != user) throw Failure("sign_in", MESSAGES.getValue("sign_in"), true)
            result?.asJsonObject ?: JsonObject()
        } catch (e: Http.Failure) {
            val code = Regex("\"error\"\\s*:\\s*\"([^\"]+)\"").find(e.body)?.groupValues?.get(1) ?: "http_${e.status}"
            // An answer with no words of its own still names itself (E5a), so a report or a screenshot says what the server said.
            throw Failure(code, MESSAGES[code] ?: "Play rewards are unavailable right now. Try again in a moment. ($code)",
                e.status in setOf(401, 403, 408, 425, 429) || e.status >= 500)
        } catch (e: Failure) { throw e }
        catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (_: Exception) { throw offline() }
    }.also {
        // The account can change while the caller waits to resume on the main thread.
        if (Account.session.value?.userId != user) throw Failure("sign_in", MESSAGES.getValue("sign_in"), true)
    }

    private fun offline() = Failure("offline", "Couldn’t reach CardStashy. Check your connection.", true)

    private val tz get() = java.util.TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 60000

    /** Server answers carry the wallet; the shop, reward set, counters and claims ride along (keep()). */
    private fun keep(next: JsonObject, extra: JsonObject? = null): JsonObject = next.deepCopy().apply {
        val s = _state.value
        for (k in listOf("rewardSet", "shop", "story", "styles", "secretLair", "secretLairStore", "preconStore")) if (!has(k)) s?.get(k)?.let { add(k, it) }
        if (get("counters") !is JsonObject) add("counters", s?.get("counters") ?: JsonObject())
        if (get("claimed") !is JsonArray) add("claimed", s?.get("claimed") ?: JsonArray())
        add("login", s?.get("login") ?: com.google.gson.JsonNull.INSTANCE)
        extra?.entrySet()?.forEach { (k, v) -> add(k, v) }
    }

    /** The state, and the starter gift on a first visit (the web asks for it the same way). */
    suspend fun refresh() {
        val user = Account.session.value?.userId ?: return
        lock.withLock { if (Account.session.value?.userId == user) refreshFor(user) }
    }

    private suspend fun refreshFor(user: String, reconcileOnly: Boolean = false) {
        _error.value = null
        try {
            var s = call("state", user = user)
            // A new account can have its shop before its first wallet. Never request a grant for a malformed reply.
            val wallet = s.get("wallet")?.takeUnless { it.isJsonNull }
            if (wallet != null && wallet !is JsonObject || wallet == null && s.get("shop") !is JsonArray) throw invalidBinder()
            if (!reconcileOnly && (wallet as? JsonObject)?.get("starter_at")?.takeIf { !it.isJsonNull } == null) {
                val shop = s.get("shop")
                s = call("starter", JsonObject(), user = user).apply { shop?.let { add("shop", it) } }
            }
            if (s.get("wallet") !is JsonObject) throw invalidBinder()
            if (Account.session.value?.userId != user) return
            s.add("login", _state.value?.get("login") ?: com.google.gson.JsonNull.INSTANCE)
            set(s, user)
            if (!reconcileOnly) deedsScope.launch { flushQueue() }
        } catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (e: Exception) {
            if (Account.session.value?.userId == user) _error.value = e as? Failure ?: invalidBinder()
        }
    }

    private fun invalidBinder() = Failure("invalid_state", "Couldn’t read your Play collection. Please try again.")

    suspend fun refreshStory() {
        try { _story.value = (call("story").get("refs") as? JsonArray)?.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString } } catch (_: Exception) {}
    }

    /** A won Story battle (story-client.js claim): the server pays each side once and returns the ledger refs and what it paid. */
    suspend fun claimStory(battle: String, seat: String, deck: String): JsonObject? = try {
        val out = call("story", JsonObject().apply { addProperty("battle", battle); addProperty("seat", seat); addProperty("deck", deck) })
        (out.get("refs") as? JsonArray)?.let { a -> _story.value = a.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString } }
        (out.get("state") as? JsonObject)?.let { st -> runCatching { refresh() } }
        out
    } catch (e: Exception) { JsonObject().apply { addProperty("error", e.message) } }

    /** play-econ-client reportDeeds: the Story deeds a won battle earned; the server re-checks and pays each once. Returns the ids it counted. */
    suspend fun reportDeeds(battle: String, deeds: List<String>): List<String> {
        if (deeds.isEmpty()) return emptyList()
        return try {
            val out = call("deeds", JsonObject().apply { addProperty("battle", battle); add("deeds", com.google.gson.JsonArray().apply { deeds.forEach { add(it) } }) })
            runCatching { refreshDeeds() }   // the in-app pop-up fires from the achievements it returns
            (out.get("counted") as? JsonArray)?.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString } ?: emptyList()
        } catch (_: Failure) { emptyList() }
    }

    /** The day's log-in stamp; {day, stamp, reward, monthReward, fresh} or null. Quiet on failure, like the web. */
    suspend fun login(): JsonObject? {
        val user = Account.session.value?.userId ?: return null
        return lock.withLock {
            try {
                val out = call("login", JsonObject().apply { addProperty("tz", tz) }, user = user)
                val login = out.get("login") as? JsonObject
                if (login != null) {
                    val base = (out.get("state") as? JsonObject)?.let { keep(it) } ?: _state.value?.deepCopy() ?: JsonObject()
                    out.get("counters")?.let { base.add("counters", it) }
                    base.add("login", login); set(base, user)
                }
                login
            } catch (e: kotlinx.coroutines.CancellationException) { throw e }
            catch (_: Failure) { null }
        }
    }

    /**
     * The app.js 'play:match-recorded' listener and play-econ-client reportMatch: one finished match to /api/progress/match
     * (quests and achievements; the server decides what counts). Quiet on failure, like the web. Facts are the whitelisted
     * numbers plus maxTribe, as the web sends them.
     */
    suspend fun reportMatch(mode: String, outcome: String, format: String, turns: Int?, life: Int?, opponentLife: Int?, onPlay: Boolean?, durationMs: Long?,
                            colors: String, seats: Int?, difficulty: String?, facts: JsonObject?,
                            user: String? = Account.session.value?.userId): JsonObject? = try {
        if (user == null) null else {
            val id = java.util.UUID.randomUUID().toString().replace(Regex("[^A-Za-z0-9_-]"), "")
            val f = JsonObject()
            if (facts != null) {
                for (k in REPORTED_FACTS) facts.get(k)?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }?.let { f.add(k, it) }
                facts.getAsJsonObject("tribes")?.let { t -> f.addProperty("maxTribe", maxOf(0, t.entrySet().maxOfOrNull { it.value.asInt } ?: 0)) }
            }
            val body = JsonObject().apply {
                addProperty("id", id); addProperty("mode", mode); addProperty("outcome", outcome); addProperty("format", format)
                turns?.let { addProperty("turns", it) }; facts?.get("myTurns")?.takeIf { it.isJsonPrimitive }?.let { add("myTurns", it) }
                life?.let { addProperty("life", it) }; opponentLife?.let { addProperty("opponentLife", it) }; onPlay?.let { addProperty("onPlay", it) }
                durationMs?.let { addProperty("durationMs", it) }; addProperty("colors", colors); seats?.let { addProperty("seats", it) }; difficulty?.let { addProperty("difficulty", it) }
                if (facts != null) add("facts", f); addProperty("tz", tz)
            }
            // Only Practice waits for a signal (approved plan); Quick Play, Story and friends stay online-only.
            try { send(body, user) } catch (e: Failure) {
                if (e.retryable && mode == "practice") withContext(Dispatchers.IO) { enqueue(user, body) }
                null
            }
        }
    } catch (_: Failure) { null }

    private suspend fun send(body: JsonObject, user: String): JsonObject = lock.withLock {
        val out = call("match", body, user = user)
        val counters = out["counters"] as? JsonObject
        // A duplicate is a receipt too. An empty HTTP 200 cannot retire an offline match.
        if (counters == null || (out["counted"] as? com.google.gson.JsonPrimitive)?.isBoolean != true)
            throw Failure("unconfirmed", "Couldn’t confirm the match result.", true)
        updateCounters(counters, user)
        out
    }

    private fun updateCounters(counters: JsonObject, user: String?) {
        _state.value?.deepCopy()?.let { st -> st.add("counters", counters); set(st, user) }
    }

    // ---- Offline play (offline art plan, approved 4 Nov): a match finished with no signal waits on the phone and is sent,
    // with its original id, as soon as the app is back online. The server still decides every reward and quest. ----
    // The legacy match-queue.json has no owner. Leave it intact rather than crediting an unknown player's wins.
    private val queueLock = Any()
    private val flushLock = Mutex()
    private fun queueFile(user: String) = cacheDir?.let { File(it, "match-queue-$user.json") }
    private fun queued(file: File): JsonArray? = try {
        if (file.exists()) JsonParser.parseString(file.readText()) as? JsonArray else JsonArray()
    } catch (_: Exception) { null } // Never overwrite an unreadable queue with an empty one.

    private fun enqueue(user: String, body: JsonObject) = synchronized(queueLock) {
        val file = queueFile(user) ?: return@synchronized
        val q = queued(file) ?: return@synchronized
        if (q.size() < 200) {
            q.add(body.deepCopy().apply { addProperty("queuedAt", System.currentTimeMillis()) })
            save(file, q)
        }
    }

    fun waiting(): Int = synchronized(queueLock) {
        Account.session.value?.userId?.let(::queueFile)?.let(::queued)?.size() ?: 0
    }

    /** A reconnect and refresh may both wake us. Only one sender can advance the queue, but new matches can still join it. */
    suspend fun flushQueue() = withContext(Dispatchers.IO) {
        val user = Account.session.value?.userId ?: return@withContext
        val file = queueFile(user) ?: return@withContext
        flushLock.withLock {
            while (Account.session.value?.userId == user) {
                val next = synchronized(queueLock) { queued(file)?.firstOrNull() as? JsonObject } ?: break
                val body = next.deepCopy().apply { remove("queuedAt") }
                try { send(body, user) } catch (e: Failure) { if (e.retryable) break }
                val removed = synchronized(queueLock) {
                    val q = queued(file) ?: return@synchronized false
                    if (q.firstOrNull() != next) return@synchronized false
                    q.remove(0)
                    save(file, q)
                }
                if (!removed) break
            }
        }
    }
    private val REPORTED_FACTS = listOf("myTurns", "minLife", "startLife", "maxLife", "lifeGained", "oppBigTurn", "oppPoison", "oppLibraryMin", "oppHandMin", "maxHand", "maxCreatures",
        "maxTokens", "maxLands", "maxPower", "maxAttackers", "maxFlyers", "maxCounters", "maxAttach", "oppMaxCreatures", "oppWipes", "kills", "losses", "turnedUp")

    private suspend fun run(label: String, path: String, body: JsonObject, timeoutMs: Int = 15000,
                            user: String? = Account.session.value?.userId, extra: (JsonObject) -> JsonObject? = { null }): JsonObject {
        val action = synchronized(this) {
            if (user == null || Account.session.value?.userId != user) throw Failure("sign_in", MESSAGES.getValue("sign_in"))
            if (actions.any { it.user == user && it.label == label && it.body == body })
                throw Failure("busy", "That request is already in progress.")
            Action(label, user, body.deepCopy()).also { actions.add(it); _busy.value = actions.first().label }
        }
        try {
            // A previous state read must finish before a newer purchase can update the same wallet.
            return lock.withLock {
                synchronized(this) {
                    if (action !in actions || Account.session.value?.userId != user) throw Failure("sign_in", MESSAGES.getValue("sign_in"))
                    _error.value = null
                }
                val out = try { call(path, action.body, timeoutMs, user) } catch (e: Failure) {
                    if (path != "open" || e.code !in RETRY_OPEN) throw e
                    kotlinx.coroutines.delay(1500)
                    call(path, action.body, timeoutMs, user)
                }
                val state = out.get("state") as? JsonObject
                if (path == "deck" && !deckConfirmed(action.body, out["deck"] as? JsonObject))
                    throw Failure("unconfirmed", "Couldn’t confirm the save. Check your Play decks before trying again.")
                // A deck edit is followed by refresh(). A quest swap returns only counters.
                if (path != "deck" && path != "reroll" && state?.get("wallet") !is JsonObject ||
                    path == "reroll" && out.get("counters") !is JsonObject || path == "open" && out.get("pack") !is JsonObject)
                    throw Failure("unconfirmed", "Couldn’t confirm the result. Refresh your collection before trying again.")
                if (path == "reroll") updateCounters(out["counters"].asJsonObject, user)
                state?.let {
                    val next = keep(it, extra(out))
                    (out.get("counters") as? JsonObject)?.let { counters -> next.add("counters", counters) }
                    set(next, user)
                }
                out
            }
        } catch (e: Failure) {
            if (e.code in setOf("unconfirmed", "pack_not_found") || e.retryable && e.code != "sign_in") {
                // A lost response can still mean a debit. Reconcile with GET only, keeping the action busy.
                lock.withLock { if (Account.session.value?.userId == action.user) refreshFor(action.user, reconcileOnly = true) }
            }
            synchronized(this) { if (action in actions && Account.session.value?.userId == user) _error.value = e }
            throw e
        } finally {
            synchronized(this) { if (actions.remove(action)) _busy.value = actions.firstOrNull()?.label.orEmpty() }
        }
    }

    /** The day's one free quest swap (route reroll): an unfinished easy or hard daily is replaced. Answers {counters}. [scope]/[id] are for the weekly swap once the server has it. */
    suspend fun reroll(level: String, scope: String? = null, id: String? = null) {
        run("reroll", "reroll", JsonObject().apply { if (scope == null) addProperty("level", level); scope?.let { addProperty("scope", it) }; id?.let { addProperty("id", it) }; addProperty("tz", tz) })
    }

    /**
     * Opening rolls the pack on the server, which first loads the set's cards from Scryfall: an old set's first open can
     * take well over 15 s (Randall 4 Nov, Tenth Edition: "That pack didn't open"). So it waits up to a minute, and a
     * pack that came back unopened for a passing reason is tried once more by itself; the server never spends a pack on
     * a failed roll.
     */
    private val RETRY_OPEN = setOf("offline", "cards_unavailable", "http_502", "http_503", "http_504", "http_500")
    suspend fun open(id: String): JsonObject {
        val user = Account.session.value?.userId
        val body = JsonObject().apply { addProperty("id", id); addProperty("tz", tz) }
        return try { run("open:$id", "open", body, timeoutMs = 60000, user = user, extra = ::landsFrom) } catch (e: Failure) {
            if (e.code != "busy" && Account.session.value?.userId == user) reportOpen(id, e)
            throw e
        }
    }
    /** Land styles a pack unlocked (out.landStyles) join the styles, newest first, as play_styles lists them (play-econ-client.js open). */
    private fun landsFrom(out: JsonObject): JsonObject? {
        val ids = (out.get("landStyles") as? JsonArray)?.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString } ?: return null
        val had = (_state.value?.get("styles") as? JsonArray) ?: JsonArray()
        val have = had.mapNotNull { (it as? JsonObject)?.get("id")?.takeIf { e -> e.isJsonPrimitive }?.asString }.toSet()
        val pack = out.get("pack") as? JsonObject
        val byId = (pack?.get("contents") as? JsonArray)?.mapNotNull { it as? JsonObject }?.associateBy { it.get("id")?.takeIf { e -> e.isJsonPrimitive }?.asString ?: "" } ?: emptyMap()
        val fresh = ids.filter { it !in have }
        if (fresh.isEmpty()) return null
        val packId = pack?.get("id")?.takeIf { it.isJsonPrimitive }?.asString ?: ""
        return JsonObject().apply { add("styles", JsonArray().apply {
            fresh.forEach { id -> val c = byId[id]; add(JsonObject().apply { addProperty("id", id); addProperty("o", c?.get("oracle_id")?.takeIf { it.isJsonPrimitive }?.asString ?: "")
                addProperty("n", c?.get("name")?.takeIf { it.isJsonPrimitive }?.asString ?: ""); addProperty("i", ""); addProperty("on", false); addProperty("src", "landopen:$packId") }) }
            had.forEach { add(it) }
        }) }
    }
    /** E5a: a pack that would not open goes into the auto report with the server's own answer. */
    private fun reportOpen(id: String, e: Failure) {
        val set = (_state.value?.get("packs") as? JsonArray)?.firstNotNullOfOrNull { (it as? JsonObject)?.takeIf { o -> o.get("id")?.takeIf { v -> v.isJsonPrimitive }?.asString == id }?.get("set")?.takeIf { v -> v.isJsonPrimitive }?.asString }
        runCatching { dev.cardstashy.nativeplay.FreezeReport.matchStuck("pack open failed", "set $set code ${e.code} message ${e.message}") }
    }
    suspend fun buy(set: String) = run("buy", "buy", JsonObject().apply { addProperty("set", set); addProperty("tz", tz) })
    suspend fun forge(to: String, times: Int = 1) = run("forge", "forge", JsonObject().apply { addProperty("to", to); addProperty("times", times); addProperty("tz", tz) })
    /** This week's Secret Lair bundle for coins (play-econ-client secretLair): the cards land in the Trunk in their Secret Lair art. */
    suspend fun secretLair(week: String) = run("secretlair", "secretlair", JsonObject().apply { addProperty("week", week); addProperty("tz", tz) }) { out ->
        JsonObject().apply { out.get("styles")?.let { add("styles", it) }; out.get("secretLair")?.let { add("secretLair", it) } } }
    /** One card of this week's Secret Lair store for coins (play-econ-client secretLairCard): into the Trunk, its Secret Lair art unlocked. */
    suspend fun secretLairCard(id: String, week: String?) = run("sloffer:$id", "sloffer", JsonObject().apply { addProperty("id", id); addProperty("pay", "coins"); week?.let { addProperty("week", it) }; addProperty("tz", tz) }) { out ->
        JsonObject().apply { out.get("styles")?.let { add("styles", it) }; out.get("secretLairStore")?.let { add("secretLairStore", it) } } }
    suspend fun precon(file: String, format: String) = run("precon", "precon", JsonObject().apply { addProperty("file", file); addProperty("format", format) })
    /** Land styles (LandStyles.kt): craft one for its seal; pick one as the account's default for its land ([all]: every saved deck too). */
    suspend fun landCraft(id: String) = run("landcraft:$id", "landcraft", JsonObject().apply { addProperty("id", id); addProperty("tz", tz) }) { out ->
        JsonObject().apply { out.get("styles")?.let { add("styles", it) } } }
    suspend fun landStyle(id: String, all: Boolean) = run("landstyle:$id", "landstyle", JsonObject().apply { addProperty("id", id); addProperty("all", all) }) { out ->
        JsonObject().apply { out.get("styles")?.let { add("styles", it) } } }
    suspend fun holo(oracle: String) = run("holo", "holo", JsonObject().apply { addProperty("oracle", oracle) })
    suspend fun craft(id: String, holo: Boolean = false) = run("craft", "craft", JsonObject().apply { addProperty("id", id); addProperty("holo", holo) })
    suspend fun claim(kind: String, id: String, step: Int?) = run("claim:$kind:$id:${step ?: ""}", "claim",
        JsonObject().apply { addProperty("kind", kind); addProperty("id", id); step?.let { addProperty("step", it) }; addProperty("tz", tz) },
        extra = { out -> JsonObject().apply { out.get("claimed")?.let { add("claimed", it) } } })
    /** Saves a Play deck on the server, then reloads the state (the web's saveDeck). */
    suspend fun saveDeck(deck: JsonObject): JsonObject {
        val rows = deck["cards"] as? JsonArray
        if (rows != null && (rows.size() > 250 || rows.any { r ->
                val row = r as? JsonObject
                row == null || (row["qty"] as? com.google.gson.JsonPrimitive)?.asString?.toIntOrNull() !in 1..250 ||
                    (row["name"] as? com.google.gson.JsonPrimitive)?.asString?.length !in 1..160
            })) throw Failure("deck_size", "Check the deck before saving. Play supports up to 250 rows and 250 copies per row.")
        val user = Account.session.value?.userId
        val out = run("deck", "deck", deck, user = user)
        lock.withLock { if (user != null && Account.session.value?.userId == user) refreshFor(user, reconcileOnly = true) }
        if (user != Account.session.value?.userId) throw Failure("sign_in", MESSAGES.getValue("sign_in"))
        return out["deck"].asJsonObject
    }

    /** play_save_deck returns the saved row, or {deleted: id} on deletion. */
    private fun deckConfirmed(sent: JsonObject, reply: JsonObject?): Boolean {
        reply ?: return false
        val id = sent["id"]?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotBlank() }
        if (sent["delete"]?.asBoolean == true) return id != null && reply["deleted"] == sent["id"]
        val saved = (reply["id"] as? com.google.gson.JsonPrimitive)?.asString?.takeIf { it.isNotBlank() } ?: return false
        if (id != null && saved != id) return false
        val original = sent["cards"] as? JsonArray ?: return false
        val accepted = reply["cards"] as? JsonArray ?: return false
        return original.size() == accepted.size() && (0 until original.size()).all { i ->
            val a = original[i].asJsonObject
            val b = accepted[i] as? JsonObject ?: return@all false
            a["name"] == b["name"] && a["qty"] == b["qty"] && (a["board"]?.asString == "side") == (b["board"]?.asString == "side") &&
                (a["id"]?.takeIf { it.isJsonPrimitive }?.asString?.length != 36 || a["id"] == b["id"])
        }
    }

    internal fun setForTest(state: JsonObject?, deeds: JsonObject?) { _state.value = state; _deeds.value = deeds }
    @Synchronized fun clear() {
        dev.cardstashy.nativeplay.ui.AchievementToasts.reset()
        actions.clear()
        _deeds.value = null; _state.value = null; _story.value = null; _error.value = null; _busy.value = ""
    }

    val MESSAGES = mapOf(
        "sign_in" to "Sign in to use your Play collection.",
        "not_configured" to "Play rewards are not switched on yet.",
        "short_coins" to "Not enough coins for that pack yet.",
        "short_balance" to "Not enough coins or seals for that.",
        "no_seal" to "You need a seal of that rarity first.",
        "have_max" to "You already have 4 copies of that card.",
        "pack_not_found" to "That pack was already opened.",
        "cards_unavailable" to "The cards for this pack could not be loaded. Your pack is safe; try again in a moment.",
        "no_booster" to "Packs for that set are not available.",
        "bad_card" to "That card cannot be stamped with a seal.",
        "bad_forge" to "That seal cannot be forged.",
        "bad_precon" to "That precon could not be opened.",
        "not_earned" to "That reward is not ready yet.",
        "all_holo" to "Every copy you own is already holo.",
        "no_foil" to "This printing has no foil version.",
        "claimed" to "You already claimed that reward.",
        "not_ready" to "Quests open once the next update finishes.",
        "no_reward_set" to "The reward packs are not ready yet. Try again in a moment.",
        "bought" to "That Secret Lair is already yours.",
        "no_offer" to "That card has left the Secret Lair store.",
        "bundle_gone" to "That Secret Lair has left the Merchant. A new one is in.",
        "no_bundle" to "No Secret Lair at the Merchant right now.",
    )
}

/** The rules the web computes from a state (play-econ-client purse, play-econ-rules masteryLevel, play-achievements). */
object PlayMath {
    data class Purse(val coins: Int, val seals: Map<String, Int>, val packs: Int, val xp: Int)
    data class Level(val level: Int, val into: Int, val need: Int)
    data class QuestRow(val quest: PlayRules.Quest, val have: Int, val done: Boolean, val claimed: Boolean, val ref: String)
    data class Quests(val day: String, val week: String, val daily: List<QuestRow>, val weekly: List<QuestRow>, val weeklyAllDone: Boolean, val weeklyAllClaimed: Boolean)
    data class Step(val need: Int, val tier: String, val done: Boolean, val claimed: Boolean)
    data class AchRow(val a: PlayRules.Achievement, val value: Int, val steps: List<Step>, val earned: Int, val next: Step?, val ready: Boolean, val complete: Boolean)
    data class Totals(val total: Int, val earned: Int, val ready: Int)
    data class StoryHome(val act: Int, val won: Int, val done: Boolean)

    private fun JsonObject.int(k: String) = get(k)?.takeIf { it.isJsonPrimitive }?.asString?.toDoubleOrNull()?.takeIf { it.isFinite() }?.toInt() ?: 0

    fun purse(state: JsonObject?): Purse? {
        val w = state?.get("wallet") as? JsonObject ?: return null
        return Purse(w.int("coins"), mapOf("c" to w.int("seal_c"), "u" to w.int("seal_u"), "r" to w.int("seal_r"), "m" to w.int("seal_m")),
            (state.get("packs") as? JsonArray)?.size() ?: 0, w.int("xp"))
    }

    fun mastery(state: JsonObject?, xp: Int): Level {
        val per = ((state?.get("config") as? JsonObject)?.get("mastery") as? JsonObject)?.int("xpPerLevel")?.takeIf { it > 0 } ?: 1000
        val x = maxOf(0, xp)
        return Level(1 + x / per, x % per, per)
    }

    /** The player's day: the device's offset, limited to UTC-12..UTC+14 (playDay). */
    fun playDay(tzMinutes: Int, now: Long = System.currentTimeMillis()): String {
        val tz = tzMinutes.coerceIn(-720, 840)
        return Instant.ofEpochMilli(now + tz * 60000L).atZone(ZoneOffset.UTC).toLocalDate().toString()
    }

    /** ISO week of a YYYY-MM-DD day, e.g. 2026-W44 (playWeek). */
    fun playWeek(day: String): String {
        val d = LocalDate.parse(day)
        return "%d-W%02d".format(d.get(IsoFields.WEEK_BASED_YEAR), d.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR))
    }

    /** FNV-1a over UTF-16 units with 32-bit wrap, as the web's hash(). */
    fun hash(s: String): Long {
        var h = 2166136261L.toInt()
        for (ch in s) { h = h xor ch.code; h *= 16777619 }
        return h.toLong() and 0xffffffffL
    }

    fun dailyQuests(rules: PlayRules, day: String, user: String = ""): List<PlayRules.Quest> {
        val h = hash("$day:$user")
        return listOf(rules.dailyEasy[(h % rules.dailyEasy.size).toInt()], rules.dailyHard[((h ushr 8) % rules.dailyHard.size).toInt()], rules.firstMatch)
    }

    private fun counters(state: JsonObject?) = state?.get("counters") as? JsonObject ?: JsonObject()
    private fun claimed(state: JsonObject?) = (state?.get("claimed") as? JsonArray)?.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString }?.toSet() ?: emptySet()

    fun quests(rules: PlayRules, state: JsonObject?, day: String, user: String = ""): Quests {
        val c = counters(state); val got = claimed(state); val week = playWeek(day)
        fun row(q: PlayRules.Quest, scope: String, ref: String): QuestRow {
            val have = c.get("$scope:${q.key}")?.takeIf { it.isJsonPrimitive }?.asDouble?.toInt() ?: 0
            return QuestRow(q, minOf(have, q.need), have >= q.need, ref in got, ref)
        }
        val daily = dailyQuests(rules, day, user).map { row(it, "d:$day", "daily:$day:${it.id}") }
        val weekly = rules.weekly.map { row(it, "w:$week", "weekly:$week:${it.id}") }
        return Quests(day, week, daily, weekly, weekly.all { it.done }, "weekly:$week:all" in got)
    }

    private val TIERS = mapOf(1 to listOf("gold"), 2 to listOf("bronze", "gold"), 3 to listOf("bronze", "silver", "gold"),
        4 to listOf("bronze", "silver", "gold", "mythic"), 5 to listOf("bronze", "bronze", "silver", "gold", "mythic"))
    fun tierNames(n: Int) = TIERS[n] ?: TIERS.getValue(5)

    fun sourceValue(source: String, state: JsonObject?): Int {
        val cards = (state?.get("cards") as? JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()
        val c = counters(state)
        return when {
            source == "cards" -> cards.sumOf { it.int("c") }
            source == "playsets" -> cards.count { it.int("c") >= 4 }
            source == "mythics" -> cards.count { it.get("r")?.takeIf { e -> e.isJsonPrimitive }?.asString == "mythic" && it.int("c") > 0 }
            source == "packs" -> (state?.get("wallet") as? JsonObject)?.int("packs_opened") ?: 0
            source == "fmt" -> c.entrySet().count { it.key.startsWith("fmt:") && (it.value.takeIf { v -> v.isJsonPrimitive }?.asDouble ?: 0.0) > 0 }
            else -> c.get(source)?.takeIf { it.isJsonPrimitive }?.asDouble?.toInt() ?: 0
        }
    }

    fun achievements(rules: PlayRules, state: JsonObject?): List<AchRow> {
        val got = claimed(state)
        return rules.achievements.map { a ->
            val value = sourceValue(a.source, state); val names = tierNames(a.steps.size)
            val steps = a.steps.mapIndexed { i, need -> Step(need, if (a.feat) "feat" else names[i], value >= need, "ach:${a.id}:$i" in got) }
            val next = steps.firstOrNull { !it.done }
            AchRow(a, value, steps, steps.count { it.done }, next, steps.any { it.done && !it.claimed }, next == null)
        }
    }

    /** questReward: the reward a quest pays, from the server's config with the web's defaults. */
    fun questReward(q: PlayRules.Quest, config: JsonObject?): PlayRules.Reward {
        val d = config?.get("daily") as? JsonObject; val w = config?.get("weekly") as? JsonObject
        fun JsonObject?.n(a: String, k: String, def: Int) = (this?.get(a) as? JsonObject)?.get(k)?.takeIf { it.isJsonPrimitive }?.asInt ?: def
        fun JsonObject?.m(k: String, def: Int) = this?.get(k)?.takeIf { it.isJsonPrimitive }?.asInt ?: def
        return when (q.level) {
            "first" -> PlayRules.Reward(coins = d.n("firstMatch", "coins", 100))
            "easy" -> PlayRules.Reward(coins = d.n("easy", "coins", 250), xp = d.n("easy", "xp", 50))
            "hard" -> PlayRules.Reward(coins = d.n("hard", "coins", 500), xp = d.n("hard", "xp", 100))
            else -> PlayRules.Reward(packs = w.m("pack", 1), xp = w.m("xp", 250))
        }
    }

    fun totals(rows: List<AchRow>) = Totals(rows.sumOf { it.steps.size }, rows.sumOf { it.earned }, rows.count { it.ready })

    /** The unfinished achievements closest to their next step ("Almost there"). */
    fun almostThere(rows: List<AchRow>, n: Int = 3) = rows.filter { it.next != null && !it.a.hidden }
        .sortedByDescending { it.value.toDouble() / it.next!!.need }.take(n)

    /** Story progress from the player's story:* ledger refs (story-client.js progressFromRefs and the home's summary). */
    fun storyHome(refs: List<String>, acts: Int): StoryHome {
        val battles = HashMap<String, MutableSet<String>>(); val actsDone = HashSet<Int>()
        for (r in refs) {
            Regex("^story:(a\\d+b\\d+):(loaner|own|villain|vown|clear)$").find(r)?.let { battles.getOrPut(it.groupValues[1]) { HashSet() } += it.groupValues[2]; return@let }
            Regex("^story:act(\\d+):era$").find(r)?.let { actsDone += it.groupValues[1].toInt() }
        }
        fun cleared(id: String) = battles[id]?.let { "clear" in it || it.any { k -> k in setOf("loaner", "own", "villain") } } == true
        fun actCleared(n: Int) = n in actsDone || cleared("a${n}b8")
        val current = (1..acts).firstOrNull { !actCleared(it) } ?: (acts + 1)
        val act = current.coerceAtMost(acts)
        return StoryHome(act, (1..8).count { cleared("a${act}b$it") }, current > acts)
    }
}
