package dev.cardstashy.nativeplay.ui

import android.annotation.SuppressLint
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView

/**
 * Duel Summoner, the real web game in the app, run from the app's own pack ([DuelSummonerPack]), offline, full screen. The page
 * owns Back: DS_BACK() answers 'stay' (it paused, stepped back a menu or asked to press again) or 'leave'. Its own Leave button
 * calls CardStashyDS.exit(). The pad goes to the game through [DsPad].
 */
@SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
@Composable
fun DuelSummonerScreen(onLeave: () -> Unit) {
    val web = remember { mutableStateOf<WebView?>(null) }
    val leave = remember { mutableStateOf(onLeave) }.also { it.value = onLeave }
    BackHandler {
        val w = web.value ?: return@BackHandler onLeave()
        w.evaluateJavascript("(function(){try{return window.DS_BACK?String(window.DS_BACK()):'leave'}catch(e){return 'leave'}})()") { r ->
            if (r?.contains("stay") != true) leave.value() }
    }
    DisposableEffect(Unit) { onDispose { DsPad.close() } }
    // The renderer died: the game is dropped and a tap starts a fresh one (GameRenderer).
    val stopped = remember { mutableStateOf(false) }
    val round = remember { mutableStateOf(0) }
    Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color.Black)) {
        if (stopped.value) { GameStopped(onRestart = { stopped.value = false; round.value++ }, onLeave = onLeave); return@Box }
        androidx.compose.runtime.key(round.value) { AndroidView(factory = { ctx ->
            WebView(ctx).apply {
                setBackgroundColor(android.graphics.Color.BLACK)
                setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
                settings.javaScriptEnabled = true; settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.allowFileAccess = false; settings.allowContentAccess = false
                settings.userAgentString = settings.userAgentString + " CardStashyDS" // the page then takes the pad from the app (DsPad)
                isHorizontalScrollBarEnabled = false; isVerticalScrollBarEnabled = false; overScrollMode = android.view.View.OVER_SCROLL_NEVER
                val main = android.os.Handler(android.os.Looper.getMainLooper())
                addJavascriptInterface(object { @JavascriptInterface fun exit() { main.post { leave.value() } } }, "CardStashyDS")
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) = DuelSummonerPack.serve(ctx, request.url)
                    // Nothing in the game leaves it: any other address is refused.
                    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = !DuelSummonerPack.isOurs(request.url)
                    override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail?) =
                        GameRenderer.gone("duel-summoner", view, detail) { if (web.value === view) { web.value = null; DsPad.close() }; stopped.value = true }
                }
                loadUrl(DuelSummonerPack.PAGE)
                web.value = this
                DsPad.web = this
                requestFocus()
            }
        }, modifier = Modifier.fillMaxSize(), onRelease = { DsPad.close(); GameRenderer.release(it) }) }
    }
}
