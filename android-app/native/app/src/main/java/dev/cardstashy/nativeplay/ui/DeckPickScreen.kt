package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.cardstashy.nativeplay.Speed
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.account.Decks
import dev.cardstashy.nativeplay.art.CardImage
import dev.cardstashy.nativeplay.match.DemoDecks
import dev.cardstashy.nativeplay.match.EngineNames
import dev.cardstashy.nativeplay.match.Pick
import dev.cardstashy.nativeplay.match.Plate
import dev.cardstashy.nativeplay.match.QuickPlay
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.runtime.collectAsState

/**
 * Quick Play: your decks from your account, grouped by the format they play in, then the demo
 * decks. The CPU plays a random tournament list of the same format.
 */
@Composable
fun DeckPickScreen(onPick: (Pick) -> Unit, onBack: () -> Unit, onSignIn: () -> Unit) {
    val context = LocalContext.current
    val demos = DemoDecks.load(context)
    val session by Account.session.collectAsState()
    val mine by Decks.decks.collectAsState()
    val error by Decks.error.collectAsState()
    val speed by Speed.last.collectAsState()
    LaunchedEffect(session?.userId) { if (session != null) Decks.load(context) }
    LaunchedEffect(mine) { mine?.takeIf { it.isNotEmpty() }?.let { QuickPlay.warmInBackground(context, it) } }
    Backdrop("play/playmat-charcoal-table.webp", dim = .5f) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(horizontal = 16.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(44.dp).clip(CircleShape).clickable(onClick = onBack), contentAlignment = Alignment.Center) { Text("‹", style = Type.Title.copy(fontSize = 28.sp)) }
                Text("Quick Play", style = Type.Title.copy(fontSize = 22.sp), modifier = Modifier.weight(1f))
                if (session == null) Text("Sign in", style = Type.Label.copy(color = Palette.Gold), modifier = Modifier.clip(RoundedCornerShape(16.dp)).clickable(onClick = onSignIn).padding(horizontal = 12.dp, vertical = 8.dp))
            }
            LazyVerticalGrid(GridCells.Adaptive(190.dp), Modifier.weight(1f).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                fun header(text: String) = item(span = { GridItemSpan(maxLineSpan) }) { Text(text, style = Type.Title.copy(fontSize = 15.sp, color = Palette.Gold), modifier = Modifier.padding(top = 6.dp)) }
                when {
                    session == null -> item(span = { GridItemSpan(maxLineSpan) }) {
                        Row(Modifier.fillMaxWidth().glass().clickable(onClick = onSignIn).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) { Text("Play your own decks", style = Type.Title.copy(fontSize = 17.sp)); Text("Sign in with your CardStashy account and every deck you saved shows up here.", style = Type.Body) }
                            Text("Sign in", style = Type.Label.copy(color = Palette.Gold))
                        }
                    }
                    mine == null -> item(span = { GridItemSpan(maxLineSpan) }) { Text(error ?: "Loading your decks…", style = Type.Body) }
                    mine!!.isEmpty() -> item(span = { GridItemSpan(maxLineSpan) }) { Text("No saved Magic decks yet. Build one on cardstashy.com and it shows up here.", style = Type.Body) }
                    else -> mine!!.groupBy { QuickPlay.formatOf(it) }.toSortedMap(compareBy { QuickPlay.ForgeFormats.indexOf(it) }).forEach { (format, list) ->
                        header(format)
                        items(list, key = { it.id }) { d ->
                            val note = if (!d.format.equals(format, true) && !(format == "Commander" && d.format.equals("edh", true))) " · plays as $format" else ""
                            DeckTile(d.name, "${d.count} cards$note", d.face?.let(EngineNames::name)) { onPick(Pick.Mine(d)) }
                        }
                    }
                }
                header("Demo decks · ${demos.format}")
                items(demos.decks, key = { "demo:" + it.id }) { d -> DeckTile(d.name, "${d.count} cards", d.face) { onPick(Pick.Demo(d, demos)) } }
                if (speed.isNotEmpty()) item(span = { GridItemSpan(maxLineSpan) }) { Text(Speed.line(), style = Type.Body.copy(fontSize = 11.sp), modifier = Modifier.padding(top = 8.dp)) }
            }
        }
    }
}

@Composable
private fun DeckTile(name: String, line: String, face: String?, onClick: () -> Unit) {
    val shape = RoundedCornerShape(14.dp)
    Box(Modifier.aspectRatio(1.4f).clip(shape).border(1.dp, Palette.Gold.copy(alpha = .8f), shape).background(Palette.PanelBottom).clickable(onClick = onClick)) {
        CardImage(face, Modifier.fillMaxSize(), crop = true)
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to Color.Transparent, .45f to Color(0x22000000), 1f to Color(0xF00A0A0C))))
        Column(Modifier.align(Alignment.BottomStart).padding(12.dp)) {
            Text(name, style = Type.Title.copy(fontSize = 16.sp), maxLines = 2)
            Text(line, style = Type.Label.copy(color = Palette.Gold, fontSize = 12.sp))
        }
    }
}
