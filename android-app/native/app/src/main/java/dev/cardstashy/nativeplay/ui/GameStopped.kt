package dev.cardstashy.nativeplay.ui

import android.view.ViewGroup
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import dev.cardstashy.nativeplay.FreezeReport

/**
 * A game's web view renderer died (audit #8, launch-screens-app-1207.md). Without onRenderProcessGone Android closes the whole app;
 * with it the game's view is dropped and destroyed, the player sees "The game stopped. Tap to start it again." with Back to Play,
 * and a FreezeReport section (game, didCrash, rendererPriorityAtExit) reaches app_errors. The pattern of ScanWeb and RandomBuild.
 */
internal object GameRenderer {
    private val released = java.util.Collections.newSetFromMap(java.util.WeakHashMap<WebView, Boolean>())
    /** onRenderProcessGone for [game]: report, detach and destroy [view], then [stopped]. Always true: the app keeps running. */
    fun gone(game: String, view: WebView, detail: RenderProcessGoneDetail?, stopped: () -> Unit): Boolean {
        FreezeReport.gameCrashed(game, detail?.didCrash() ?: true, detail?.rendererPriorityAtExit() ?: -1)
        release(view)
        stopped()
        return true
    }
    /** Detach and destroy once (AndroidView's onRelease calls this again later). */
    fun release(view: WebView) {
        if (!released.add(view)) return
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()
    }
}

/** "The game stopped. Tap to start it again." over black; the whole screen restarts it, Back to Play leaves. */
@Composable
internal fun GameStopped(onRestart: () -> Unit, onLeave: () -> Unit) {
    Box(Modifier.fillMaxSize().background(Color.Black).clickable(onClick = onRestart).semantics { contentDescription = "The game stopped. Tap to start it again." },
        contentAlignment = Alignment.Center) {
        Column(Modifier.padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp)) {
            Text("The game stopped. Tap to start it again.", style = Site.CardTitle, textAlign = TextAlign.Center)
            SiteButton("Back to Play", Modifier.heightIn(min = 44.dp), ghost = true, onClick = onLeave)
        }
    }
}
