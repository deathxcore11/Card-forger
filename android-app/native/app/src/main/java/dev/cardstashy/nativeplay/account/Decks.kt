package dev.cardstashy.nativeplay.account

import android.content.Context
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.collection.WorkspaceSync
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.withLock
import java.io.File

/** One of your saved Magic decks, as the web saves it (workspace data.decks); the row objects are kept whole for Forge. */
data class UserDeck(val id: String, val name: String, val format: String, val raw: JsonObject) {
    val cards: JsonArray get() = raw.getAsJsonArray("cards") ?: JsonArray()
    val side: JsonArray get() = raw.getAsJsonArray("side") ?: JsonArray()
    val commander: String? get() = raw.get("commander")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotBlank() }
        ?: raw.getAsJsonArray("commanders")?.firstOrNull()?.let { if (it.isJsonPrimitive) it.asString else (it as? JsonObject)?.get("name")?.asString }?.takeIf { it.isNotBlank() }
    val count: Int get() = cards.sumOf { (it as? JsonObject)?.get("qty")?.takeIf { q -> q.isJsonPrimitive }?.asInt ?: 0 }
    /** The card the deck tile shows: its commander, or its first non-land card. */
    val face: String? get() = commander ?: cards.mapNotNull { it as? JsonObject }.firstOrNull { r ->
        val n = r.get("name")?.asString ?: ""; n.isNotBlank() && !BASICS.contains(n) && r.get("type")?.asString?.contains("Land") != true
    }?.get("name")?.asString

    companion object { val BASICS = setOf("Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes") }
}

/**
 * Your decks, read from the same private workspace row the web saves (Supabase table
 * workspaces, row-level secured to you). Read-only here: nothing is written back until the
 * web's revision-checked save is ported, so this app can never overwrite the account copy.
 * The last copy is kept on disk so the list shows at once on the next open, then refreshes.
 */
object Decks {
    /** Formats the bundled Forge plays (play-econ-rules.js PLAY_FORMATS). */
    val PLAYABLE = listOf("Standard", "Pioneer", "Modern", "Legacy", "Vintage", "Pauper", "Commander")

    private val _decks = MutableStateFlow<List<UserDeck>?>(null); val decks: StateFlow<List<UserDeck>?> = _decks
    private val _error = MutableStateFlow<String?>(null); val error: StateFlow<String?> = _error
    /** The account's saved online lists (workspace data.references): the Play lobby offers them under Community. */
    private val _references = MutableStateFlow<List<JsonObject>>(emptyList()); val references: StateFlow<List<JsonObject>> = _references
    /** settings.playDeckCovers: deck id -> {name, image} the player picked as a Play deck's cover (PR #110). */
    private val _covers = MutableStateFlow<Map<String, JsonObject>>(emptyMap()); val playDeckCovers: StateFlow<Map<String, JsonObject>> = _covers
    private fun covers(data: JsonObject?) = data?.getAsJsonObject("settings")?.getAsJsonObject("playDeckCovers")?.entrySet()?.mapNotNull { (k, v) -> (v as? JsonObject)?.let { k to it } }?.toMap() ?: emptyMap()
    private fun refs(data: JsonObject?) = data?.getAsJsonArray("references")?.mapNotNull { it as? JsonObject } ?: emptyList()
    val timings = MutableStateFlow<Map<String, Long>>(emptyMap())

    private fun cacheFile(context: Context, user: String) = File(context.filesDir, "workspace-$user.json")
    /** The whole account workspace as last read or saved here: Collection Home runs the site's Home code over it. */
    private fun fullFile(context: Context, user: String) = File(context.filesDir, "workspace-full-$user.json")
    /** This device's copy of the account's workspace: what Collection runs on and saves into (WorkspaceSync keeps it in step). */
    internal fun deviceFile(context: Context, user: String) = fullFile(context, user)
    private val _full = MutableStateFlow(0L)
    /** Bumped each time this device's full copy of the workspace changes from outside the Collection engine. */
    val fullRevision: StateFlow<Long> = _full
    /** The device copy changed from outside the engine (an account copy arrived or was merged in): pages reload it. */
    internal fun deviceChanged(): Long = ++_full.value
    /** The full copy for the signed-in account, or null (signed out, or never read on this device yet). */
    fun fullCopy(context: Context): String? = Account.session.value?.let { s -> fullFile(context, s.userId).takeIf { it.isFile }?.readText() }
    /** The account's row arrived: cloud.js's sync decides what the device copy becomes (unchanged on a re-read: no write, no reload). */
    private suspend fun keepFull(context: Context, user: String, revision: Long?, data: JsonObject?) {
        if (data == null || revision == null) return
        try { WorkspaceSync.fromAccount(context, user, revision, data.toString()) }
        catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (_: java.io.IOException) { if (active(user)) WorkspaceSync.storageError() }
        catch (e: Exception) { if (active(user)) WorkspaceSync.fail(e) }
    }

    fun parse(workspace: JsonObject?): List<UserDeck> {
        val list = workspace?.getAsJsonArray("decks") ?: return emptyList()
        return list.mapNotNull { e ->
            val o = e as? JsonObject ?: return@mapNotNull null
            val cards = o.getAsJsonArray("cards") ?: return@mapNotNull null
            if (cards.size() == 0) return@mapNotNull null
            UserDeck(o.get("id")?.asString ?: return@mapNotNull null, o.get("name")?.asString?.takeIf { it.isNotBlank() } ?: "Untitled deck",
                o.get("format")?.takeIf { it.isJsonPrimitive }?.asString ?: "", o)
        }
    }

    private fun revisionOf(row: JsonObject): Long = row["revision"]?.takeIf { it.isJsonPrimitive }?.asString?.toLongOrNull()?.takeIf { it in 1 until Long.MAX_VALUE }
        ?: throw IllegalStateException(LOAD_ERROR)

    private fun active(user: String) = Account.session.value?.userId == user
    private const val ACCOUNT_CHANGED = "Your account changed. Reopen your decks and try again."
    private const val LOAD_ERROR = "Couldn’t load your decks. Check your connection and try again."

    private fun slim(data: JsonObject?) = JsonObject().apply {
        add("decks", data?.getAsJsonArray("decks") ?: JsonArray())
        add("references", data?.getAsJsonArray("references") ?: JsonArray())
        data?.getAsJsonObject("settings")?.getAsJsonObject("playDeckCovers")?.let { covers ->
            add("settings", JsonObject().apply { add("playDeckCovers", covers) })
        }
    }

    private fun show(user: String, data: JsonObject, fromDisk: Boolean = false) {
        val decks = parse(data)
        val references = refs(data)
        val covers = covers(data)
        synchronized(this) {
            if (!active(user) || (fromDisk && _decks.value != null)) return
            _decks.value = decks
            _references.value = references
            _covers.value = covers
            _error.value = null
        }
    }

    private suspend fun receive(context: Context, user: String, revision: Long?, data: JsonObject?) {
        if (!active(user)) return
        val lists = slim(data)
        keepFull(context, user, revision, data)
        show(user, lists)
        try {
            cacheFile(context, user).replaceTextAtomically(lists.toString())
        } catch (_: java.io.IOException) {
            // An unavailable disk cache must not turn a successful account write into a second write.
        }
    }

    /** Shows the disk copy first, then the account copy. [rethrow] lets Sync now report a read failure. */
    suspend fun load(context: Context, rethrow: Boolean = false) {
        val user = Account.session.value?.userId ?: return
        withContext(Dispatchers.IO) {
            val t0 = System.currentTimeMillis()
            val file = cacheFile(context, user)
            if (_decks.value == null && file.isFile) try {
                show(user, JsonParser.parseString(file.readText()).asJsonObject, fromDisk = true)
                timings.value = timings.value + ("decksFromDisk" to System.currentTimeMillis() - t0)
            } catch (_: Exception) { /* Refresh the damaged cache from the account. */ }
            try {
                WorkspaceSync.exchange.withLock {
                    if (!active(user)) return@withLock
                    val token = Account.tokenFor(user) ?: throw IllegalStateException(LOAD_ERROR)
                    val rows = Http.call("GET", "${Account.URL}/rest/v1/workspaces?select=data,revision&user_id=eq.$user",
                        mapOf("apikey" to Account.KEY, "Authorization" to "Bearer $token"), timeoutMs = 15000) as? JsonArray
                        ?: throw IllegalStateException(LOAD_ERROR)
                    // An empty array is a new workspace. An empty response or an incomplete row is not.
                    val row = rows.firstOrNull()?.asJsonObject
                    val data = row?.let { it["data"] as? JsonObject ?: throw IllegalStateException(LOAD_ERROR) }
                    val revision = row?.let(::revisionOf)
                    receive(context, user, revision, data)
                    timings.value = timings.value + ("decksFromAccount" to System.currentTimeMillis() - t0)
                }
            } catch (e: kotlinx.coroutines.CancellationException) { throw e }
            catch (e: Exception) {
                if (active(user) && _decks.value == null) _error.value = LOAD_ERROR
                if (rethrow) throw e
            }
        }
    }

    /**
     * The web's revision-checked save (cloud.js): read the whole account copy fresh, change only its
     * Magic decks, and write it back only if nobody saved in between (revision = what we read). On a
     * clash the fresh copy is read again and the change re-applied once; a second clash gives up with
     * no write. Never inserts a first copy (the web owns that) and never touches anything but data.decks.
     */
    suspend fun update(context: Context, change: (JsonArray) -> JsonArray): String? =
        updateData(context) { data -> data.add("decks", change(data.getAsJsonArray("decks")?.deepCopy() ?: JsonArray())) }

    /** app.js saveDeckCover for a Play deck: settings.playDeckCovers[id] = {name, image}, or removed with null. */
    suspend fun setPlayDeckCover(context: Context, id: String, pick: JsonObject?): String? = updateData(context) { data ->
        val settings = data.getAsJsonObject("settings") ?: JsonObject().also { data.add("settings", it) }
        val next = settings.getAsJsonObject("playDeckCovers")?.deepCopy() ?: JsonObject()
        if (pick != null) next.add(id, pick) else next.remove(id)
        settings.add("playDeckCovers", next)
    }

    private suspend fun updateData(context: Context, change: (JsonObject) -> Unit): String? {
        val user = Account.session.value?.userId ?: return "Sign in to save decks."
        return WorkspaceSync.exchange.withLock {
            if (!active(user)) return@withLock ACCOUNT_CHANGED
            saveChanges(context, user, change)
        }
    }

    private suspend fun saveChanges(context: Context, user: String, change: (JsonObject) -> Unit): String? {
        return try {
            withContext(Dispatchers.IO) {
                repeat(2) {
                    val token = Account.tokenFor(user) ?: return@withContext if (active(user))
                        "Couldn’t confirm your account. Check your connection and try again." else ACCOUNT_CHANGED
                    val auth = mapOf("apikey" to Account.KEY, "Authorization" to "Bearer $token")
                    val url = "${Account.URL}/rest/v1/workspaces"
                    val row = Http.call("GET", "$url?select=data,revision&user_id=eq.$user", auth)?.asJsonArray?.firstOrNull()?.asJsonObject
                        ?: return@withContext "Your account copy isn’t set up yet. Open CardStashy on the web once, then try again."
                    if (!active(user)) return@withContext ACCOUNT_CHANGED
                    val revision = revisionOf(row)
                    val data = row["data"] as? JsonObject ?: return@withContext "Couldn’t read your decks. Reload and try again."
                    change(data)
                    val body = JsonObject().apply {
                        add("data", data)
                        addProperty("revision", revision + 1)
                        addProperty("device", dev.cardstashy.nativeplay.collection.WorkspaceSync.device())
                    }
                    if (!active(user)) return@withContext ACCOUNT_CHANGED
                    val out = Http.call("PATCH", "$url?user_id=eq.$user&revision=eq.$revision&select=revision",
                        auth + ("Prefer" to "return=representation"), body.toString()) as? JsonArray
                        ?: return@withContext "Couldn’t confirm the save. Reload your decks to check."
                    if (!active(user)) return@withContext ACCOUNT_CHANGED
                    if (out.size() > 0) {
                        val confirmed = (out.first() as? JsonObject)?.let(::revisionOf)
                        if (confirmed != revision + 1) return@withContext "Couldn’t confirm the save. Reload your decks to check."
                        receive(context, user, confirmed, data)
                        return@withContext null
                    }
                }
                "Your decks changed on another device. Reload and try again."
            }
        } catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (_: Exception) { "Couldn’t confirm the save. Check your connection and reload your decks." }
    }

    @Synchronized fun clear() { _decks.value = null; _error.value = null; _references.value = emptyList(); _covers.value = emptyMap()
        // The Collection pages drawn for this account (this run and kept on the device) go with it.
        dev.cardstashy.nativeplay.ui.CollectionCaches.clear() }
    internal fun setForTest(list: List<UserDeck>?) { _decks.value = list }
    internal fun setCoversForTest(map: Map<String, JsonObject>) { _covers.value = map }
    /** play-econ-ui.js pickedCover: the picked art crop for a Play deck, if it is an https image. */
    fun pickedCover(id: String?): String? = id?.let { _covers.value[it] }?.get("image")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.startsWith("https://") }
}
