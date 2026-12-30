package dev.cardstashy.nativeplay.collection

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.MutableContextWrapper
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.FrameLayout
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.art.CardWebClient
import com.google.gson.JsonParser
import com.google.gson.JsonPrimitive
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.ui.CollectionWrites
import dev.cardstashy.nativeplay.ui.SitePanelModel
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.InputStream
import java.io.IOException
import java.lang.ref.WeakReference
import java.util.concurrent.atomic.AtomicBoolean

// Some Android packaging tools unpack .gz assets. The OCR worker detects gzip by its header
// and accepts either representation. Keep the web URL and binary response type in both cases.
internal fun scannerAsset(file: String, open: (String) -> InputStream): InputStream? {
    fun read(name: String) = try { open(name) } catch (_: IOException) { null }
    return read(file) ?: if (file == "vendor/tess/eng.traineddata.gz") read(file.removeSuffix(".gz")) else null
}

/** Requests, camera frames and callbacks belong to one WebView, including on an A → B → A switch. */
internal class ScannerPage(val owner: String?) {
    val ready = CompletableDeferred<Boolean>()
    val framing = AtomicBoolean(false)
    var view: WebView? = null
    var context: MutableContextWrapper? = null
    @Volatile var game = ""
    @Volatile var lastPush: String? = null

    fun current(active: ScannerPage?, signedIn: String?) = this === active && owner == signedIn
    fun parse(json: String): SitePanelModel? = runCatching {
        SitePanelModel.parse(JsonParser.parseString(json).asJsonObject)
            .takeIf { it.key == "scan|$game" && it.body != null }
    }.getOrNull()
}

/**
 * The Scanner's engine: the site's own scanner (scancam.js with app.js's scanCtx, bundled by scripts/export-collection-engine.mjs
 * from scripts/scan-web-entry.mjs as assets/scan-web.js) in a hidden WebView at https://cardstashy.com/, whose canvas, images and
 * text reader (vendor tesseract.js) are the browser's own, as on the website. Nothing about a scan is decided here: the page's markup
 * comes back as the tree SitePanel draws ([model]), taps and typing go in ([tap], [type]), and the phone's camera frames are painted
 * into the canvas scancam reads as its video ([frame]). What the scanner saves (a batch, an "Add to" binder) and a review's condition
 * price run in the Collection engine through CollectionWrites, as app.js runs them; a card's page goes to the screen ([acted]).
 */
object ScanWeb {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val _model = MutableStateFlow<SitePanelModel?>(null); val model: StateFlow<SitePanelModel?> = _model
    /** The found card's edge for the camera preview (scancam.js showOutline); null when there is none to draw. */
    private val _outline = MutableStateFlow<ScanOutline?>(null); val outline: StateFlow<ScanOutline?> = _outline
    private val _acted = MutableSharedFlow<JsonObject>(extraBufferCapacity = 8); val acted: SharedFlow<JsonObject> = _acted
    /** The flashlight, as scancam's track.applyConstraints asks for it (the screen's camera sets it). */
    @Volatile var torch: (Boolean) -> Unit = {}

    private var app: Context? = null
    fun init(context: Context) { app = context.applicationContext }

    @Volatile private var active: ScannerPage? = null
    private var host: WeakReference<ViewGroup>? = null
    private val _failed = MutableStateFlow(false)
    val failed: StateFlow<Boolean> = _failed

    private fun current(page: ScannerPage) = page.current(active, Account.session.value?.userId)
    internal fun currentPage() = active?.takeIf(::current)

    private const val PAGE = "<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\">" +
        "<body></body><script src=\"/__native/scan-web.js\"></script>"

    // The page pushes its whole markup up to every 30 ms while scanning: only the newest is parsed, off the main thread, at most
    // every 120 ms, and a push the same as the last is dropped.
    private val pushes = Channel<Pair<ScannerPage, String>>(Channel.CONFLATED)
    init {
        CoroutineScope(SupervisorJob() + Dispatchers.Default).launch {
            for ((page, json) in pushes) {
                if (!current(page) || page.lastPush == json) continue
                val model = page.parse(json) ?: continue
                withContext(Dispatchers.Main) { publish(page, json, model) }
                delay(120)
            }
        }
    }

    @Synchronized private fun publish(page: ScannerPage, json: String, model: SitePanelModel): Boolean {
        if (!current(page) || model.key != "scan|${page.game}") return false
        page.lastPush = json
        _model.value = model
        return true
    }

    private class Bridge(private val page: ScannerPage) {
        private fun dispatch(block: suspend () -> Unit) {
            scope.launch { if (current(page)) block() }
        }
        @JavascriptInterface fun ready() { if (current(page)) page.ready.complete(true) }
        @JavascriptInterface fun model(json: String?) { if (json != null && current(page)) pushes.trySend(page to json) }
        @JavascriptInterface fun outline(json: String?) { dispatch { _outline.value = ScanOutline.parse(json) } }
        @JavascriptInterface fun toast(text: String?) { if (!text.isNullOrBlank()) dispatch { CollectionWrites.show(text) } }
        @JavascriptInterface fun acted(json: String?) { val j = json ?: return; dispatch { runCatching { _acted.tryEmit(JsonParser.parseString(j).asJsonObject) } } }
        @JavascriptInterface fun torch(on: Boolean) { dispatch { runCatching { ScanWeb.torch.invoke(on) } } }
        @JavascriptInterface fun call(id: Int, name: String?, json: String?) { dispatch { answer(page, id, name.orEmpty(), json) } }
    }

    /**
     * scanCtx's calls that write or price, in the Collection engine (its writeActs scanAddMany, scanRemember, scanCondition); the
     * answer resolves the page's promise (ok with the result, else the message the scanner shows).
     */
    private suspend fun answer(page: ScannerPage, id: Int, name: String, json: String?) {
        val c = app ?: return
        val d = runCatching { JsonParser.parseString(json ?: "null") }.getOrNull()?.takeIf { it.isJsonObject }?.asJsonObject ?: JsonObject()
        val kind = when (name) { "addMany" -> "scanAddMany"; "rememberLocation" -> "scanRemember"; "conditionPrice" -> "scanCondition"; else -> null }
        if (!current(page)) return
        if (kind == null) { reply(page, id, false, "{\"message\":\"Not available here.\"}"); return }
        // A signed-out review has no condition feed: the scanner keeps its list price (scanCtx's own failure answer).
        if (kind == "scanCondition" && Account.session.value == null) { reply(page, id, false, "{\"message\":\"Sign in for condition prices.\"}"); return }
        if (kind == "scanCondition") {
            val r = runCatching { CollectionWrites.actRaw(c, kind, d) }.getOrNull()
            val made = r?.get("made")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotEmpty() }
            if (made == null) reply(page, id, false, "{\"message\":\"Condition price unavailable.\"}") else reply(page, id, true, made)
            return
        }
        if (kind == "scanRemember") {
            val r = runCatching { CollectionWrites.actRaw(c, kind, d) }.getOrNull()
            val err = r?.get("error")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotBlank() }
            if (r == null || err != null) reply(page, id, false, JsonObject().apply { addProperty("message", err ?: "Could not save to your collection. Try again.") }.toString())
            else {
                if ((r.get("writes")?.asInt ?: 0) > 0 && current(page)) {
                    CollectionWrites.settleLater(c)
                    refresh(page)
                }
                reply(page, id, true, "true")
            }
            return
        }
        // A save that fails says why to the scanner's own bar over the Add button: no toast on top of it.
        var made: String? = null
        val (saved, why) = runCatching { CollectionWrites.actTelling(c, kind, d) { r -> made = r.get("made")?.takeIf { it.isJsonPrimitive }?.asString } }.getOrDefault(false to null)
        if (!saved) { reply(page, id, false, JsonObject().apply { addProperty("message", why ?: "Not added") }.toString()); return }
        refresh(page)
        reply(page, id, true, made?.takeIf { it.isNotEmpty() } ?: "true")
    }
    /** The page's copy of the workspace after a save (what's owned, binders), as the site's page reads S.state. */
    private suspend fun refresh(page: ScannerPage) {
        if (!current(page)) return
        val expr = runCatching { CollectionEngine.scanWorkspace() }.getOrNull()?.let { withContext(Dispatchers.Default) { "ScanWeb.workspace(${JsonPrimitive(it)})" } } ?: return
        withContext(Dispatchers.Main) { if (current(page)) run(expr, page) }
    }
    private fun reply(page: ScannerPage, id: Int, ok: Boolean, json: String) =
        run("ScanWeb.answer($id, $ok, ${JsonPrimitive(json)})", page)

    /** The page with the bundle, made once; false when this phone's WebView can't run it. */
    private suspend fun page(owner: String?): ScannerPage? {
        val a = app ?: return null
        if (Account.session.value?.userId != owner) return null
        active?.takeUnless(::current)?.let { drop(it, failed = false) }
        val page = active ?: ScannerPage(owner).also {
            synchronized(this) {
                if (Account.session.value?.userId != owner) return null
                active = it
                _failed.value = false
            }
            create(a, it)
        }
        if (withTimeoutOrNull(20_000) { page.ready.await() } != true) { drop(page); return null }
        return page.takeIf(::current)
    }

    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    private fun create(a: Context, page: ScannerPage) {
        try {
            val ctx = MutableContextWrapper(a)
            val w = WebView(ctx)
            page.context = ctx; page.view = w
            w.settings.javaScriptEnabled = true
            w.settings.domStorageEnabled = true // scancam keeps the batch ("Your scans") and its settings in localStorage, as on the site
            w.settings.mediaPlaybackRequiresUserGesture = false
            w.isFocusable = false; w.isFocusableInTouchMode = false; w.alpha = 0f
            w.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
            w.addJavascriptInterface(Bridge(page), "NativeScan")
            w.webViewClient = object : CardWebClient() {
                override fun bundled(path: String): WebResourceResponse? {
                    val file = when (path) {
                        "/__native/scan-web.js" -> "scan-web.js"
                        "/vendor/tesseract.min.js" -> "vendor/tesseract.min.js"
                        "/vendor/worker.min.js" -> "vendor/worker.min.js"
                        // The text reader's engine and English data ship in the app, so the first scan needs no download.
                        "/vendor/tess/tesseract-core-simd-lstm.wasm.js" -> "vendor/tess/tesseract-core-simd-lstm.wasm.js"
                        "/vendor/tess/eng.traineddata.gz" -> "vendor/tess/eng.traineddata.gz"
                        else -> return null
                    }
                    val stream = scannerAsset(file) { a.assets.open(it) } ?: return null
                    return if (file.endsWith(".gz")) WebResourceResponse("application/octet-stream", null, stream)
                    else WebResourceResponse("application/javascript", "utf-8", stream)
                }
                override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest) = true
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                    if (page.view === view) drop(page)
                    return true
                }
            }
            place()
            w.loadDataWithBaseURL("https://cardstashy.com/", PAGE, "text/html", "utf-8", null)
        } catch (e: Throwable) {
            android.util.Log.w("ScanWeb", "WebView unavailable", e)
            page.ready.complete(false)
        }
    }

    /** Reset may run on the auth worker. Retire the page synchronously, then destroy only that WebView on Main. */
    @Synchronized fun reset() {
        active?.let { drop(it, failed = false) }
        _failed.value = false
    }

    private fun drop(page: ScannerPage, failed: Boolean = true) {
        synchronized(this) {
            if (active !== page) return
            active = null
            _model.value = null
            _outline.value = null
            _failed.value = failed
            torch = {}
            page.ready.complete(false)
        }
        scope.launch {
            page.view?.let { (it.parent as? ViewGroup)?.removeView(it); it.destroy() }
            page.view = null
            page.context = null
        }
    }

    private fun run(expr: String, page: ScannerPage? = active) {
        if (page != null && current(page)) page.view?.evaluateJavascript(expr, null)
    }

    private suspend fun eval(w: WebView, expr: String): String? = withTimeoutOrNull(15_000) {
        suspendCancellableCoroutine { c -> w.evaluateJavascript(expr) { r -> if (c.isActive) c.resumeWith(Result.success(r)) } }
    }

    /**
     * Opens the Scanner for [game] on the collection as this device keeps it ([workspace]: CollectionEngine.scanWorkspace), signed in as
     * [user] (the AI read's token [token]); [camera] / [flash]: what the phone has; [w]×[h]: the preview in dp. False when the page
     * can't run here.
     */
    suspend fun open(game: String, workspace: String?, user: String?, token: String?, camera: Boolean, flash: Boolean, w: Int, h: Int): Boolean = withContext(Dispatchers.Main) {
        val page = page(user) ?: return@withContext false
        val v = page.view ?: return@withContext false
        val previousGame = page.game
        page.game = game
        // The workspace is the whole collection: it is parsed and escaped off the main thread, and so is the page's answer.
        val expr = withContext(Dispatchers.Default) {
            val o = JsonObject().apply {
                addProperty("game", game); workspace?.let { runCatching { add("state", JsonParser.parseString(it)) } }
                addProperty("user", user.orEmpty()); addProperty("token", token.orEmpty()); addProperty("camera", camera); addProperty("torch", flash)
                add("preview", JsonObject().apply { addProperty("w", w); addProperty("h", h) })
            }
            "ScanWeb.open(${JsonPrimitive(o.toString())})"
        }
        if (!current(page)) return@withContext false
        val response = eval(v, expr)
        if (response == "\"busy\"") {
            if (current(page) && page.game == game) page.game = previousGame
            return@withContext false
        }
        val parsed = withContext(Dispatchers.Default) {
            response?.let { runCatching { JsonParser.parseString(it).asString }.getOrNull() }
                ?.let { json -> page.parse(json)?.let { json to it } }
        }
        if (!current(page) || game != page.game) return@withContext false
        if (parsed == null) { drop(page); return@withContext false }
        publish(page, parsed.first, parsed.second)
    }
    fun tap(id: Int) = run("ScanWeb.tap($id)")
    fun type(id: Int, value: String) = run("ScanWeb.type($id, ${JsonPrimitive(value)})")
    /** Photos for a file input: [files] (name, MIME type, bytes). Encoded on the caller's thread (full-size photos), handed over on main. */
    internal fun files(page: ScannerPage, id: Int, files: List<Triple<String, String, ByteArray>>) {
        if (!current(page)) return
        val a = com.google.gson.JsonArray()
        files.forEach { (n, t, b) -> a.add(JsonObject().apply { addProperty("name", n); addProperty("type", t); addProperty("b64", android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP)) }) }
        val expr = "ScanWeb.files($id, $a)"
        scope.launch { run(expr, page) }
    }
    /**
     * One camera frame ([jpeg], made and encoded on the caller's thread): the page paints the newest when it is free. False, and
     * [jpeg] not made, while the last frame is still on its way in.
     */
    internal fun frame(page: ScannerPage, jpeg: () -> ByteArray): Boolean {
        if (!current(page) || !page.framing.compareAndSet(false, true)) return false
        val expr = try { "ScanWeb.frame(\"${android.util.Base64.encodeToString(jpeg(), android.util.Base64.NO_WRAP)}\")" } catch (e: Throwable) { page.framing.set(false); throw e }
        scope.launch {
            val w = page.view
            if (w == null || !current(page)) page.framing.set(false)
            else w.evaluateJavascript(expr) { page.framing.set(false) }
        }
        return true
    }
    /** The sheet's ✕ or a tap outside it: scanCtx.closeSheet. */
    fun closeSheet() = run("ScanWeb.closeSheet()")
    fun preview(w: Int, h: Int) = run("ScanWeb.preview($w, $h)")
    /** Leaving the Scanner: scancam stops its camera; the page and its batch stay for next time. */
    fun close() { torch = {}; run("ScanWeb.close()") }

    /** MainActivity onCreate: the page joins the window (1 px, transparent, behind the app), so Chrome runs its timers at full speed. */
    fun attach(activity: Activity) { host = WeakReference(activity.findViewById(android.R.id.content)); place() }
    fun detach(activity: Activity) {
        val g = activity.findViewById<ViewGroup>(android.R.id.content)
        active?.view?.let { if (it.parent === g) g.removeView(it) }
        app?.let { active?.context?.setBaseContext(it) }
        if (host?.get() === g) host = null
    }
    private fun place() {
        val page = currentPage() ?: return
        val w = page.view ?: return; val g = host?.get() ?: return
        if (w.parent === g) return
        (w.parent as? ViewGroup)?.removeView(w)
        page.context?.setBaseContext(g.context)
        // Never a key target: an unseen 1-px WebView holding the window's focus ate a handheld's d-pad (AYN Portal, 7 Nov).
        w.isFocusable = false; w.isFocusableInTouchMode = false
        g.addView(w, 0, FrameLayout.LayoutParams(1, 1))
    }
}
