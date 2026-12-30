package dev.cardstashy.nativeplay.collection

import dev.cardstashy.nativeplay.account.replaceTextAtomically
import android.content.Context
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.google.gson.JsonPrimitive
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.account.Decks
import dev.cardstashy.nativeplay.account.Http
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.File

/**
 * cloud.js's account sync, for this device's copy of the workspace (Decks' workspace-full-<user>.json, which the Collection
 * engine runs on). A Collection write lands in the device copy first; the account follows a few seconds later (cloud.js
 * scheduleSync, PUSH_DELAY) with the same revision-checked PATCH (pushNow). When the account moved on meanwhile, the three
 * copies are combined by the site's own sync-merge.js, account first (act() with accountFirst), and the result is pushed.
 *
 * Kept per account, as cloud.js keeps them: meta (cardforge-cloud-v1: {userId, revision, sig}, plus whether this device holds
 * edits the account lacks and a write counter) and the baseline (recovery-store.js syncBaselineKey: the copy last synced). The
 * copy a merge replaced goes to workspace-recovery-<user>.json, as the site journals it to Recovery.
 *
 * Every change to the device copy happens under [lock], and the engine always holds the device copy before a write runs on it
 * (ensureCollection reloads it when Decks.fullRevision moved), so an account copy that arrives between a tap and its save can
 * never be overwritten by a stale one.
 */
object WorkspaceSync {
    /** cloud.js PUSH_DELAY. */
    const val PUSH_DELAY = 2500L

    /** cloud.js statusLabel's states. */
    enum class State(val label: String) {
        LOCAL("Saved on this device"), WAITING("Saved on this device · waiting to sync"), SYNCING("Syncing…"), SYNCED("Synced to your account"),
        ERROR("Saved on this device · sync paused"), DECIDE("Sync needs your decision"), OFFLINE("Saved on this device · offline")
    }
    /** cloud.js status: its state, the message an error carries, and when it last synced (status.at). */
    data class Status(val state: State, val msg: String = "", val at: Long? = null)
    private fun synced() = Status(State.SYNCED, at = System.currentTimeMillis())
    private val _status = MutableStateFlow(Status(State.LOCAL)); val status: StateFlow<Status> = _status
    /** A merge's word to the player (cloud.js adopt's recoveryNotice), shown once. */
    val notice = MutableStateFlow<String?>(null)

    data class Meta(val userId: String, val revision: Long, val sig: String?, val dirty: Boolean, val gen: Long, val baseRevision: Long) {
        fun json() = JsonObject().apply { addProperty("userId", userId); addProperty("revision", revision); sig?.let { addProperty("sig", it) }
            addProperty("dirty", dirty); addProperty("gen", gen); addProperty("baseRevision", baseRevision) }.toString()
        companion object {
            fun parse(t: String) = JsonParser.parseString(t).asJsonObject.let { o ->
                Meta(o["userId"].asString, o["revision"].asLong, o["sig"]?.takeIf { it.isJsonPrimitive }?.asString, o["dirty"]?.asBoolean ?: false,
                    o["gen"]?.asLong ?: 0, o["baseRevision"]?.asLong ?: -1)
            }
        }
    }
    /** The account's row: what cloud.js fetchCloud reads (updated_at and device name the copy on the choice sheet). */
    data class Row(val revision: Long, val data: String, val updatedAt: String? = null, val device: String? = null)

    /** The account side: the workspaces row, read and revision-checked written (tests swap it). */
    interface Rows {
        suspend fun read(userId: String): Row?
        /** cloud.js pushNow's update: the new revision, or null when someone else saved first (zero rows matched). */
        suspend fun write(userId: String, revision: Long, data: String): Long?
    }
    object AccountRows : Rows {
        private suspend fun auth(userId: String): Map<String, String> {
            val token = Account.tokenFor(userId) ?: throw IllegalStateException("Couldn’t confirm your account. Check your connection and try again.")
            return mapOf("apikey" to Account.KEY, "Authorization" to "Bearer $token")
        }
        override suspend fun read(userId: String): Row? = withContext(Dispatchers.IO) {
            val row = Http.call("GET", "${Account.URL}/rest/v1/workspaces?select=data,revision,updated_at,device&user_id=eq.$userId", auth(userId), timeoutMs = 20_000)
                ?.asJsonArray?.firstOrNull()?.asJsonObject ?: return@withContext null
            val revision = row["revision"]?.takeIf { it.isJsonPrimitive }?.asString?.toLongOrNull()?.takeIf { it in 1 until Long.MAX_VALUE }
            val data = row["data"] as? JsonObject
            if (revision == null || data == null) error("Couldn’t read your account copy. Sync paused.")
            Row(revision, data.toString(), row["updated_at"]?.takeIf { it.isJsonPrimitive }?.asString,
                row["device"]?.takeIf { it.isJsonPrimitive }?.asString)
        }
        override suspend fun write(userId: String, revision: Long, data: String): Long? = withContext(Dispatchers.IO) {
            // {data, revision: rev + 1, device}, sent as the device copy's own text.
            val body = "{\"data\":$data,\"revision\":${revision + 1},\"device\":${JsonPrimitive(device())}}"
            val out = Http.call("PATCH", "${Account.URL}/rest/v1/workspaces?user_id=eq.$userId&revision=eq.$revision&select=revision",
                auth(userId) + ("Prefer" to "return=representation"), body, timeoutMs = 30_000)?.asJsonArray
            out?.firstOrNull()?.asJsonObject?.get("revision")?.takeIf { it.isJsonPrimitive }?.asString?.toLongOrNull()
        }
    }
    @Volatile var rows: Rows = AccountRows
    /** The signed-in account (tests set it). */
    @Volatile internal var user: () -> String? = { Account.session.value?.userId }

    /** cloud.js device(): "<kind> · <local date>", at most 120 characters. */
    fun device() = ("Android · " + java.text.DateFormat.getDateInstance(java.text.DateFormat.SHORT).format(java.util.Date())).take(120)

    /** Held while the device copy, meta or baseline change, and while the engine writes. */
    val lock = Mutex()
    /** Serialize remote reads, optimistic saves and pushes, not just their response handlers. Local edits use lock. */
    internal val exchange = Mutex()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var timer: Job? = null

    private fun metaFile(c: Context, u: String) = File(c.filesDir, "sync-meta-$u.json")
    private fun baselineFile(c: Context, u: String) = File(c.filesDir, "sync-baseline-$u.json")
    internal fun recoveryFile(c: Context, u: String) = File(c.filesDir, "workspace-recovery-$u.json")
    internal fun readMeta(c: Context, u: String): Meta? = runCatching { Meta.parse(metaFile(c, u).readText()) }.getOrNull()?.takeIf { it.userId == u }
    private fun damagedMeta(c: Context, u: String, m: Meta?) = m == null && metaFile(c, u).exists() && Decks.deviceFile(c, u).isFile
    private fun writeMeta(c: Context, m: Meta) = atomic(metaFile(c, m.userId), m.json())
    private fun atomic(f: File, text: String) = f.replaceTextAtomically(text)

    /**
     * Engine side: puts this device's copy into the engine when it isn't there already. Set by the app (ui ensureCollection);
     * returns false when there is no device copy yet.
     */
    @Volatile internal var ensureEngine: suspend (Context, String) -> Boolean = { _, _ -> false }
    /** Tells the pages the engine already holds the device copy at [rev] (a merge ran in it), so they redraw without reloading. */
    @Volatile internal var engineHolds: (String, Long) -> Unit = { _, _ -> }

    /**
     * After a write in the engine (the caller holds [lock]): [text] is the device copy now. Marks it as holding edits the account
     * lacks and schedules the push (app.js afterLocalSave: "Saved on this device · waiting to sync", then scheduleSync).
     */
    internal fun wroteLocally(c: Context, u: String, text: String) {
        val m = readMeta(c, u)
        if (damagedMeta(c, u, m)) throw java.io.IOException("Unreadable sync record")
        // The first write on a copy this app only ever read (an earlier version kept it as a cache): that copy is the baseline
        // a later merge compares against.
        if (m == null) Decks.deviceFile(c, u).takeIf { it.isFile }?.let { atomic(baselineFile(c, u), it.readText()) }
        // Stage the complete file first. Mark it dirty before publishing it so a crash or full disk can never
        // leave new cards reported as clean. A failed last move leaves the old file eligible for reconciliation.
        Decks.deviceFile(c, u).replaceTextAtomically(text) {
            writeMeta(c, (m ?: Meta(u, -1, null, false, 0, -1)).let { it.copy(dirty = true, gen = it.gen + 1) })
        }
        _status.value = Status(State.WAITING)
        schedulePush(c)
    }

    /** cloud.js scheduleSync: one push PUSH_DELAY after the last write. */
    fun schedulePush(c: Context, after: Long = PUSH_DELAY) {
        if (!autoPush) return
        val app = c.applicationContext ?: c
        val owner = user() ?: return
        synchronized(this) {
            timer?.cancel()
            timer = scope.launch {
                delay(after)
                // A later edit replaces a waiting timer, never an in-flight PATCH awaiting its receipt.
                val me = coroutineContext[Job]
                synchronized(this@WorkspaceSync) { if (timer !== me) return@launch; timer = null }
                if (user() == owner) pushNow(app)
            }
        }
    }

    /** Tests push by hand. */
    @Volatile internal var autoPush = true

    /** Pushes now if this device holds edits the account lacks (the app came back to the front, or the network did). */
    fun kick(c: Context) { val u = user() ?: return; if (readMeta(c, u)?.dirty == true) schedulePush(c, 0) }

    /**
     * cloud.js pushNow: this device's copy goes up only if the account still has the revision it was based on; when someone
     * saved first (zero rows), the account's copy is read and combined ([fromAccount]), and the combined copy is pushed.
     */
    suspend fun pushNow(c: Context) {
        val u = user() ?: return
        try { exchange.withLock { push(c, u) } }
        catch (e: kotlinx.coroutines.CancellationException) { throw e }
        catch (_: java.io.IOException) { if (user() == u) storageError() }
    }

    internal fun storageError() { _status.value = Status(State.ERROR, "Couldn’t save on this device. Check available storage and try again.") }

    private suspend fun push(c: Context, u: String) {
        repeat(3) {
            if (user() != u || pending.value?.userId == u) return
            data class Snap(val meta: Meta, val text: String, val sig: String)
            val snap = lock.withLock {
                if (user() != u || pending.value?.userId == u) return
                val m = readMeta(c, u) ?: return
                if (!m.dirty) { _status.value = synced(); return }
                // A missing link must be reconciled before any upload (pushNow: never an automatic insert or a blind write).
                if (m.revision < 1) return@withLock null
                if (!ensureEngine(c, u) || user() != u) return
                val info = CollectionEngine.syncInfo()
                val text = CollectionEngine.saved()
                if (user() != u) return
                Snap(m, text, info["sig"].asString)
            }
            if (snap == null) { val row = read(u) ?: return; fromAccount(c, u, row.revision, row.data); return@repeat }
            if (snap.meta.sig == snap.sig) {
                lock.withLock {
                    if (user() != u || pending.value?.userId == u) return
                    val now = readMeta(c, u) ?: return
                    if (now.gen == snap.meta.gen && now.revision == snap.meta.revision) {
                        writeMeta(c, now.copy(dirty = false))
                        _status.value = synced()
                    }
                }
                return
            }
            _status.value = Status(State.SYNCING)
            val rev = try { rows.write(u, snap.meta.revision, snap.text) }
            catch (e: CancellationException) { throw e }
            catch (e: Exception) { if (user() == u) fail(e); return }
            if (user() != u) return
            if (rev == null) {
                // Someone saved first: read what they saved and combine (cloud.js conflictFromServer).
                val row = read(u) ?: return
                fromAccount(c, u, row.revision, row.data)
                return@repeat
            }
            val still = lock.withLock {
                if (user() != u || pending.value?.userId == u) return
                val now = readMeta(c, u) ?: return
                if (now.revision != snap.meta.revision) return
                if (rev != snap.meta.revision + 1) {
                    _status.value = Status(State.ERROR, "Couldn’t confirm the account save. Check sync and try again.")
                    return
                }
                atomic(baselineFile(c, u), snap.text)
                val dirty = now.gen != snap.meta.gen
                writeMeta(c, now.copy(revision = rev, sig = snap.sig, baseRevision = rev, dirty = dirty))
                dirty
            }
            if (still) { _status.value = Status(State.WAITING); schedulePush(c) } else _status.value = synced()
            return
        }
    }

    private suspend fun read(u: String): Row? = try { rows.read(u) }
        catch (e: CancellationException) { throw e }
        catch (e: Exception) { if (user() == u) fail(e); null }
    /** cloud.js friendly(). */
    internal fun fail(e: Exception) {
        val m = (e as? Http.Failure)?.body ?: e.message.orEmpty()
        _status.value = when {
            e is java.net.UnknownHostException || e is java.net.ConnectException -> Status(State.OFFLINE)
            Regex("schema cache|relation .* does not exist", RegexOption.IGNORE_CASE).containsMatchIn(m) || m.contains("PGRST205") -> Status(State.ERROR, "Your account storage isn’t set up yet (the database tables are missing).")
            Regex("JWT|token|session|sign-in", RegexOption.IGNORE_CASE).containsMatchIn(m) -> Status(State.ERROR, "Your sign-in expired. Sign in again to resume syncing.")
            e is java.io.IOException -> Status(State.ERROR, "Couldn’t reach the account service. Check your connection.")
            else -> Status(State.ERROR, m.ifBlank { "Something went wrong while syncing." })
        }
    }

    /**
     * The account's row was read (Decks.load on every visit, Decks.update after its own save, or a push that lost the race):
     * cloud.js decideSync and act, for an account this device is linked to.
     *  - no edits here: the account's copy becomes the device copy (adopt; link when they are the same);
     *  - edits here and the account unchanged since the last sync: push;
     *  - edits here and the account moved on: sync-merge.js combines baseline, device and account copies (account first), and
     *    the result is pushed;
     *  - the account went back to an older revision than this device last synced: the player chooses ([pending]).
     * This device's copy was only ever a cache of the account's before writes came to the app, so with no meta yet it is linked
     * to the account's copy rather than offered as a choice.
     */
    suspend fun fromAccount(c: Context, u: String, revision: Long, data: String) {
        var push = false
        lock.withLock {
            if (user() != u) return
            if (revision < 1) {
                _status.value = Status(State.ERROR, "Couldn’t read your account copy. Sync paused.")
                return
            }
            val m = readMeta(c, u)
            pending.value?.takeIf { it.userId == u }?.let { pendingCopy ->
                if (pendingCopy.cloud.revision != revision || pendingCopy.cloud.data != data) {
                    pending.value = Pending(u, Row(revision, data))
                }
                return
            }
            when {
                damagedMeta(c, u, m) || (m != null && revision < m.revision && Decks.deviceFile(c, u).isFile) -> {
                    pending.value = Pending(u, Row(revision, data))
                    _status.value = Status(State.DECIDE)
                }
                m == null || m.revision < 1 && !m.dirty -> adopt(c, u, revision, data, m)
                !m.dirty -> if (revision != m.revision || !Decks.deviceFile(c, u).isFile) adopt(c, u, revision, data, m) else _status.value = synced()
                m.revision < 1 || revision > m.revision -> push = merge(c, u, m, revision, data)
                revision == m.revision -> push = true
                else -> { pending.value = Pending(u, Row(revision, data)); _status.value = Status(State.DECIDE) }
            }
        }
        if (push && user() == u) schedulePush(c, 0)
    }

    private fun adopt(c: Context, u: String, revision: Long, data: String, m: Meta?) {
        val f = Decks.deviceFile(c, u)
        if (!(f.isFile && f.readText() == data)) { atomic(f, data); Decks.deviceChanged() }
        atomic(baselineFile(c, u), data)
        writeMeta(c, Meta(u, revision, null, false, m?.gen ?: 0, revision))
        _status.value = synced()
    }

    /** A replacement must leave at least one recoverable copy even if Downloads is unavailable. */
    private fun archive(c: Context, u: String, text: String, label: String, reason: String) {
        val single = runCatching { atomic(recoveryFile(c, u), text) }
        val journal = runCatching { RecoveryJournal.append(c, u, text, label, reason) }
        if (single.isFailure && journal.isFailure) throw java.io.IOException("Couldn’t save the recovery copy.", single.exceptionOrNull())
    }

    /** True only when the same account still holds a complete merged copy ready to send. */
    private suspend fun merge(c: Context, u: String, m: Meta, revision: Long, data: String): Boolean {
        val ready = ensureEngine(c, u)
        if (user() != u) return false
        if (!ready) {
            if (Decks.deviceFile(c, u).isFile) {
                _status.value = Status(State.ERROR, "Couldn’t read your saved edits. Sync paused to keep them safe.")
            } else adopt(c, u, revision, data, m)
            return false
        }
        val before = CollectionEngine.saved()
        if (user() != u) return false
        archive(c, u, before, "Before loading your account copy", "account-merge")
        val base = if (m.baseRevision == m.revision) baselineFile(c, u).takeIf { it.isFile }?.readText() else null
        if (user() != u) return false
        // Any cancellation or failure from here on must make the next tap reload the file.
        engineHolds(u, -1)
        val r = CollectionEngine.mergeIn(base, data)
        val text = CollectionEngine.saved()
        val sig = CollectionEngine.sigOf(data)
        if (user() != u) return false
        atomic(Decks.deviceFile(c, u), text)
        engineHolds(u, Decks.deviceChanged())
        atomic(baselineFile(c, u), data)
        writeMeta(c, m.copy(revision = revision, baseRevision = revision, sig = sig, dirty = true, gen = m.gen + 1))
        if (user() != u) return false
        r["notice"]?.asString?.takeIf { it.isNotBlank() }?.let { notice.value = it }
        _status.value = Status(State.SYNCING)
        return true
    }

    /** cloud.js pending ("choose"): the account went backwards or the last sync record could not be verified. */
    data class Pending(val userId: String, val cloud: Row)
    val pending = MutableStateFlow<Pending?>(null)

    /**
     * The choice sheet's account side: the pending copy with its updated_at and device (Decks.load reads only data and revision),
     * or the pending copy as it is when the account can't be reached or has moved on since.
     */
    suspend fun pendingDetails(): Pending? {
        val p = pending.value ?: return null
        val row = try { rows.read(p.userId) } catch (_: Exception) { null }
        return if (row != null && row.revision == p.cloud.revision && pending.value === p) p.copy(cloud = p.cloud.copy(updatedAt = row.updatedAt, device = row.device)) else p
    }

    /**
     * cloud.js resolvePending: "account" puts the account's copy on this device, "device" replaces the account's copy with this
     * device's (still revision-checked against what was just read), "later" keeps sync paused. The copy that is not kept is
     * saved first, as the site's hooks.backup does: in Recovery, and as a backup file in Downloads (app.js download).
     */
    suspend fun resolve(c: Context, choice: String, expected: Pending? = pending.value) {
        val p = expected ?: return
        val u = p.userId
        if (pending.value !== p || user() != u) return
        if (choice != "account" && choice != "device") {
            _status.value = Status(State.ERROR, "Sync paused until you choose which copy to keep.")
            return
        }
        try {
            val applied = withContext(Dispatchers.IO) {
                exchange.withLock {
                    lock.withLock apply@{
                        if (pending.value !== p || user() != u) return@apply false
                        val local = Decks.deviceFile(c, u).takeIf { it.isFile }?.readText()
                        val keepAccount = choice == "account"
                        if (!keepAccount && local == null) throw java.io.IOException("Missing device copy")
                        val label = if (keepAccount) "Before loading your account copy" else "Account copy before replacing it"
                        val replaced = if (keepAccount) local else p.cloud.data
                        val downloaded = if (replaced == null) true else {
                            archive(c, u, replaced, label, if (keepAccount) "account-adopt" else "account-replace")
                            runCatching { download(c, label, replaced) }.isSuccess
                        }
                        if (pending.value !== p || user() != u) return@apply false
                        val m = readMeta(c, u)
                        if (keepAccount) {
                            adopt(c, u, p.cloud.revision, p.cloud.data, m)
                        } else {
                            // This explicit choice also repairs a corrupt sync record. A later conflict
                            // must be compared with the account copy the player actually replaced.
                            atomic(baselineFile(c, u), p.cloud.data)
                            writeMeta(c, Meta(u, p.cloud.revision, null, true, (m?.gen ?: 0) + 1, p.cloud.revision))
                            _status.value = Status(State.WAITING)
                        }
                        if (user() != u) return@apply false
                        pending.value = null
                        if (!downloaded) notice.value = "Couldn’t download the backup. The previous copy is in Earlier saves."
                        else if (keepAccount) notice.value = "Loaded your account copy." +
                            if (local != null) " Your previous data was saved as a backup." else ""
                        true
                    }
                }
            }
            if (applied && choice == "device" && user() == u) pushNow(c)
        } catch (e: CancellationException) { throw e }
        catch (_: java.io.IOException) {
            if (user() == u) {
                storageError()
                notice.value = "Couldn’t finish the change. Check available storage, then choose a copy again."
            }
        }
    }

    /** app.js hooks.backup's file: CardStashy_Backup_<label>_<date>.json, the copy in backupEnvelope (tests swap it). */
    @Volatile internal var download: (Context, String, String) -> Unit = { c, label, data -> saveBackupFile(c, label, data) }

    /** confidence.js backupEnvelope, written where app.js download() puts it: Downloads (this app's own folder before Android 10). */
    fun saveBackupFile(c: Context, label: String, data: String) {
        val text = backupEnvelope(data)
        if (text.toByteArray().size > 60_000_000) throw java.io.IOException("Backup is larger than 60 MB.")
        saveDownload(c, backupName(label), text)
    }

    internal fun saveDownload(c: Context, requested: String, text: String) {
        val name = requested.substringAfterLast('/').substringAfterLast('\\').takeUnless { it.isBlank() || it == "." || it == ".." }
            ?: throw java.io.IOException("Missing file name")
        val bytes = text.toByteArray()
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            val r = c.contentResolver
            val v = android.content.ContentValues().apply {
                put(android.provider.MediaStore.Downloads.DISPLAY_NAME, name)
                put(android.provider.MediaStore.Downloads.MIME_TYPE, when (name.substringAfterLast('.').lowercase()) {
                    "csv" -> "text/csv"
                    "json" -> "application/json"
                    else -> "text/plain"
                })
                put(android.provider.MediaStore.Downloads.IS_PENDING, 1)
            }
            val uri = r.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: throw java.io.IOException("Couldn’t create the file.")
            try {
                (r.openOutputStream(uri) ?: throw java.io.IOException("Couldn’t open the file.")).use { it.write(bytes) }
                val update = android.content.ContentValues().apply { put(android.provider.MediaStore.Downloads.IS_PENDING, 0) }
                if (r.update(uri, update, null, null) != 1) throw java.io.IOException("Couldn’t publish the file.")
            } catch (e: Exception) {
                runCatching { r.delete(uri, null, null) }
                throw e
            }
        } else {
            val dir = c.getExternalFilesDir(android.os.Environment.DIRECTORY_DOWNLOADS) ?: c.filesDir
            val base = name.substringBeforeLast('.')
            val ext = name.removePrefix(base)
            var file = File(dir, name)
            var n = 1
            while (!file.createNewFile()) file = File(dir, "$base (${n++})$ext")
            try { file.writeBytes(bytes) } catch (e: Exception) { file.delete(); throw e }
        }
    }



    /** confidence.js backupEnvelope: {...state, version: 3, exportedAt, backupKind: "cardforge-workspace", schemaVersion: 3}. */
    internal fun backupEnvelope(data: String, now: java.time.Instant = java.time.Instant.now()): String =
        JsonParser.parseString(data).asJsonObject.apply {
            addProperty("version", 3); addProperty("exportedAt", java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(java.time.ZoneOffset.UTC).format(now))
            addProperty("backupKind", "cardforge-workspace"); addProperty("schemaVersion", 3)
        }.toString()
    /** app.js: `CardStashy_Backup_${fileSafe(label)}_${new Date().toISOString().slice(0, 10)}.json`. */
    internal fun backupName(label: String, day: java.time.LocalDate = java.time.LocalDate.now(java.time.ZoneOffset.UTC)): String =
        "CardStashy_Backup_${label.replace(Regex("[^a-z0-9]+", RegexOption.IGNORE_CASE), "_").trim('_').ifEmpty { "deck" }}_$day.json"

    /**
     * The account panel's Sync now (cloud.js syncNow → startSync): read the account, then decide as on every visit (Decks.load
     * passes the row to [fromAccount]); a device that matches the account is synced.
     */
    suspend fun syncNow(c: Context) {
        val u = user() ?: return
        if (pending.value != null) return
        _status.value = Status(State.SYNCING)
        try { Decks.load(c, rethrow = true) }
        catch (e: CancellationException) { throw e }
        catch (e: Exception) { if (user() == u) fail(e); return }
        if (user() != u || _status.value.state != State.SYNCING || pending.value != null) return
        val m = readMeta(c, u)
        when {
            m == null -> _status.value = Status(State.LOCAL)
            !m.dirty -> _status.value = synced()
        }
    }

    /** cloud.js summarize: what the choice sheet says about a copy (every game's cards, decks and wishlist). */
    data class Summary(val copies: Double, val names: Int, val decks: Int, val wishlist: Int, val saved: String?)
    fun summarize(data: String?): Summary {
        val s = runCatching { JsonParser.parseString(data ?: "{}").asJsonObject }.getOrNull() ?: JsonObject()
        val games = listOf(s) + (s.getAsJsonObject("tcg")?.entrySet()?.mapNotNull { it.value as? JsonObject } ?: emptyList())
        fun arr(g: JsonObject, k: String) = (g[k] as? com.google.gson.JsonArray)
        return Summary(
            games.sumOf { g -> arr(g, "collection")?.sumOf { e -> (e as? JsonObject)?.get("qty")?.let { q -> runCatching { q.asDouble }.getOrNull()?.takeIf { it.isFinite() } } ?: 0.0 } ?: 0.0 },
            games.sumOf { arr(it, "collection")?.size() ?: 0 }, games.sumOf { arr(it, "decks")?.size() ?: 0 }, games.sumOf { arr(it, "wishlist")?.size() ?: 0 },
            s["lastSavedAt"]?.takeIf { it.isJsonPrimitive }?.asString)
    }

    internal fun setForTest(status: Status, pending: Pending?) { _status.value = status; this.pending.value = pending }

    /** Signed out or another account: nothing of the last one stays in flight. */
    fun reset() { synchronized(this) { timer?.cancel(); timer = null }; pending.value = null; notice.value = null; _status.value = Status(State.LOCAL) }
}
