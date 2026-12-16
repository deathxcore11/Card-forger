package dev.cardstashy.nativeplay.ui

import android.annotation.SuppressLint
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView

/**
 * Lost Memories, the real game in the app (Randall 29 Nov: put the game in as it is, no rewrite). It runs from the app's own pack
 * ([LostMemoriesPack]), offline, in a web view that fills the screen. Back closes what the page has open; with nothing open, a
 * second Back within 1.5 seconds leaves to Adventures (the game saves as it goes).
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun LostMemoriesScreen(onLeave: () -> Unit) {
    val web = remember { mutableStateOf<WebView?>(null) }
    val lastBack = remember { longArrayOf(0L) }
    val ctx = androidx.compose.ui.platform.LocalContext.current
    BackHandler {
        val w = web.value ?: return@BackHandler onLeave()
        val now = android.os.SystemClock.uptimeMillis()
        if (now - lastBack[0] < 1500L) return@BackHandler onLeave()
        w.evaluateJavascript(LostMemoriesPack.BACK_JS) { r ->
            if (r?.contains("none") == true) { lastBack[0] = android.os.SystemClock.uptimeMillis()
                android.widget.Toast.makeText(ctx, "Back again to leave Lost Memories", android.widget.Toast.LENGTH_SHORT).show() }
        }
    }
    androidx.compose.runtime.DisposableEffect(Unit) {
        LmPad.onEmptyBack = {
            val now = android.os.SystemClock.uptimeMillis()
            if (now - lastBack[0] < 1500L) onLeave()
            else { lastBack[0] = now; android.widget.Toast.makeText(ctx, "B again to leave Lost Memories", android.widget.Toast.LENGTH_SHORT).show() }
        }
        onDispose { LmPad.close() }
    }
    // The renderer died: the game is dropped and a tap starts a fresh one (GameRenderer); the game saves as it goes.
    val stopped = remember { mutableStateOf(false) }
    val round = remember { mutableStateOf(0) }
    Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color.Black)) {
        if (stopped.value) { GameStopped(onRestart = { stopped.value = false; round.value++ }, onLeave = onLeave); return@Box }
        androidx.compose.runtime.key(round.value) { AndroidView(factory = { ctx ->
            WebView(ctx).apply {
                setBackgroundColor(android.graphics.Color.BLACK)
                settings.javaScriptEnabled = true; settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.allowFileAccess = false; settings.allowContentAccess = false
                settings.userAgentString = settings.userAgentString + " CardStashyLM" // the page then leaves the pad to the app (LmPad)
                isHorizontalScrollBarEnabled = false; isVerticalScrollBarEnabled = false; overScrollMode = android.view.View.OVER_SCROLL_NEVER
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) = LostMemoriesPack.serve(ctx, request.url)
                    // Nothing in the game leaves it: any other address is refused.
                    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = !LostMemoriesPack.isOurs(request.url)
                    override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail?) =
                        GameRenderer.gone("lost-memories", view, detail) { if (web.value === view) { web.value = null; LmPad.close() }; stopped.value = true }
                }
                loadUrl(LostMemoriesPack.PAGE)
                web.value = this
                LmPad.web = this
                requestFocus()
            }
        }, modifier = Modifier.fillMaxSize(), onRelease = { LmPad.close(); GameRenderer.release(it) }) }
    }
}
