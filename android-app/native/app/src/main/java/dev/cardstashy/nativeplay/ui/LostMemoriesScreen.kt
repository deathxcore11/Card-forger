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
 * ([LostMemoriesPack]), offline, in a web view that fills the screen. The system Back sends the page its own Back (Escape); two Backs
 * within 1.5 seconds leave to Adventures.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun LostMemoriesScreen(onLeave: () -> Unit) {
    val web = remember { mutableStateOf<WebView?>(null) }
    val lastBack = remember { longArrayOf(0L) }
    BackHandler {
        val now = android.os.SystemClock.uptimeMillis()
        if (now - lastBack[0] < 1500L) onLeave() else { lastBack[0] = now; web.value?.let(LostMemoriesPack::escape) ?: onLeave() }
    }
    Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color.Black)) {
        AndroidView(factory = { ctx ->
            WebView(ctx).apply {
                setBackgroundColor(android.graphics.Color.BLACK)
                settings.javaScriptEnabled = true; settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.allowFileAccess = false; settings.allowContentAccess = false
                isHorizontalScrollBarEnabled = false; isVerticalScrollBarEnabled = false; overScrollMode = android.view.View.OVER_SCROLL_NEVER
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) = LostMemoriesPack.serve(ctx, request.url)
                    // Nothing in the game leaves it: any other address is refused.
                    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = !LostMemoriesPack.isOurs(request.url)
                }
                loadUrl(LostMemoriesPack.PAGE)
                web.value = this
                requestFocus()
            }
        }, modifier = Modifier.fillMaxSize(), onRelease = { it.destroy() })
    }
}
