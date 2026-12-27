package dev.cardstashy.nativeplay.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.collectAsState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.toSize
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.match.MatchController
import dev.cardstashy.nativeplay.match.Plate
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import dev.cardstashy.nativeplay.art.CardImage
import kotlin.math.abs

/**
 * play-forge-pregame.js reveal: one calm full-screen moment before the opening hand. A two-faced coin (your deck's
 * picture, the opponent deck's art) is tossed for 1.5 s and rests on the side Forge already committed. It never
 * decides anything. The whole toss is always seen (Randall, 1 Nov): it starts once this screen is painted and ends
 * only after the result has been on screen 1.3 s. The two decks of the versus beat close into this coin (VersusScreen.kt), so it
 * is thrown the moment they have; [leaving] lifts it off the opening hand under it, then calls [onGone].
 */
@Composable
fun TossScreen(toss: MatchController.Toss, cpu: Plate?, onDone: () -> Unit, you: Plate? = null, leaving: Boolean = false, onGone: () -> Unit = {}) {
    val context = LocalContext.current; val view = LocalView.current
    val reduced = remember { Playmats.reduced(context) }
    val beat = LocalVersusBeat.current
    val hit = remember { mutableFloatStateOf(0f) }; val off = remember { mutableFloatStateOf(0f) }; val top = remember { mutableFloatStateOf(Float.MAX_VALUE) }
    val profile by Account.profile.collectAsState()
    val spin = remember { Animatable(0f) }
    val arc = remember { Animatable(0f) }
    var landed by remember { mutableStateOf(false) }
    val opponent = cpu?.takeIf { it.who.startsWith("Friend") }?.name ?: "CPU"
    val target = if (toss.youFirst) 1800f else 1980f
    LaunchedEffect(toss) {
        // The screen is painted, and the beat over it gone, before the coin moves (never waited for longer than it can take).
        if (beat != null && beat.up) withTimeoutOrNull(3_000) { snapshotFlow { beat.up }.first { !it } } else delay(120)
        if (toss.flip && !reduced) {
            kotlinx.coroutines.coroutineScope {
                launch { spin.animateTo(target, tween(1500, easing = CubicBezierEasing(.25f, .6f, .3f, 1f))) }
                launch { arc.animateTo(1f, tween(1500, easing = CubicBezierEasing(.3f, .7f, .4f, 1f))) }
            }
        } else { delay(if (reduced) 200 else 250); spin.snapTo(target) }
        landed = true
        if (toss.flip && !reduced) { if (TableFeel.vibrates()) Feel.perform(view, TableFeel.vibration("light"), own = true); launch { steady(VersusMoves.HIT_MS) { hit.floatValue = it } } }
        delay(if (reduced) 350 else 1300)
        onDone()
    }
    LaunchedEffect(leaving) { if (leaving) { if (!reduced) steady(TOSS_OFF_MS) { off.floatValue = it }; onGone() } }
    val coin = COIN
    val lift = kotlin.math.sin(Math.PI * arc.value.toDouble()).toFloat() // 0 → 1 → 0: the toss's height
    Box(Modifier.fillMaxSize().graphicsLayer { alpha = 1f - off.floatValue }) { Backdrop("play/playmat-charcoal-table.webp", dim = .6f) {
        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(16.dp), verticalArrangement = Arrangement.Center, horizontalAlignment = Alignment.CenterHorizontally) {
            Text(if (!landed) (if (toss.flip) "FLIPPING THE COIN…" else "STARTING PLAYER") else (if (toss.flip) "COIN TOSS COMPLETE" else "STARTING PLAYER"),
                style = Type.Label.copy(color = Palette.InkSoft, letterSpacing = 2.sp))
            Box(Modifier.padding(vertical = 34.dp).size(coin).onGloballyPositioned { val at = Rect(it.positionInRoot(), it.size.toSize()); top.floatValue = at.top; beat?.coin = at }) {
              // It lands: one ring of light, and the coin gives a little.
              androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) { val h = hit.floatValue; if (h <= 0f || h >= 1f) return@Canvas
                  val e = 1f - (1f - h) * (1f - h) * (1f - h)
                  drawCircle(Palette.GoldBright.copy(alpha = .5f * (1f - h)), size.minDimension / 2 * (1f + .7f * e), style = androidx.compose.ui.graphics.drawscope.Stroke((2.5f - 1.9f * h).dp.toPx())) }
              Box(Modifier.fillMaxSize().graphicsLayer {
                  // The beat still lies over this: the coin is what its two decks are closing into, and shows when they have.
                  alpha = if (beat?.up == true) 0f else 1f
                  val o = VersusMoves.gathered(off.floatValue)
                  // As high as the screen has room for: on a phone held sideways the coin went off the top.
                  translationY = -lift * minOf(120.dp.toPx(), top.floatValue.coerceAtLeast(48.dp.toPx())) + VersusMoves.give(hit.floatValue) * 7.dp.toPx() - o * 46.dp.toPx(); val s = (1f + .06f * lift) * (1f - .3f * o); scaleX = s; scaleY = s }) {
                val flipped = abs(((spin.value % 360f) + 360f) % 360f - 180f) < 90f // the far face shows between 90° and 270°
                Box(Modifier.fillMaxSize().graphicsLayer { rotationX = spin.value; cameraDistance = 14f * density }) {
                    Box(Modifier.fillMaxSize().graphicsLayer { if (flipped) rotationX = 180f }) {
                        // Randall, 19 Nov: one deck, one picture. The YOU side shows your deck's picture from the deck list (the profile picture only
                        // when the deck has none).
                        if (!flipped) CoinFace(YOU_GOLD, "YOU") {
                            val cover = you?.cover
                            if (cover != null) coil3.compose.AsyncImage(model = cover, contentDescription = null, imageLoader = dev.cardstashy.nativeplay.art.CardArt.loader,
                                modifier = Modifier.size(COIN_PICTURE).clip(CircleShape), contentScale = androidx.compose.ui.layout.ContentScale.Crop)
                            else if (you?.face != null) CardImage(you.face, Modifier.size(COIN_PICTURE).clip(CircleShape), crop = true)
                            else ProfileAvatar(profile, COIN_PICTURE, ring = false) }
                        else CoinFace(Color(0xFFD89A57), opponent.uppercase().take(10)) { CardImage(cpu?.face, Modifier.size(COIN_PICTURE).clip(CircleShape), crop = true) }
                    }
                }
              }
            }
            val text = if (toss.youFirst) "You play first" else "$opponent plays first"
            // site: landed() brings the words in as the coin comes to rest.
            Text(text, style = Type.Title.copy(color = if (landed) Palette.GoldBright else Color.Transparent, fontSize = 26.sp, fontWeight = FontWeight.SemiBold),
                modifier = Modifier.graphicsLayer { val h = VersusMoves.part(hit.floatValue, 0f, .6f); if (landed && toss.flip && !reduced) { alpha = h; val z = 1f + .14f * (1f - h) * (1f - h); scaleX = z; scaleY = z } })
            Text("Your opening hand is next.", style = Type.Label.copy(color = Palette.InkSoft), modifier = Modifier.padding(top = 6.dp))
        }
    } }
}

/** How long the toss takes to lift off the opening hand. */
private const val TOSS_OFF_MS = 280
internal val COIN = 190.dp
/** The rim around the coin's picture, both sides together. */
internal val COIN_RIM = 52.dp
internal val COIN_PICTURE = COIN - COIN_RIM
internal val YOU_GOLD = Color(0xFFE3BB6A)

/** forge-coin-face: a gold coin with its rim rings and the side's tag, the picture inset in a circle. */
@Composable
internal fun CoinFace(base: Color, tag: String? = null, picture: @Composable () -> Unit) {
    Box(Modifier.fillMaxSize().clip(CircleShape)
        .background(Brush.radialGradient(listOf(Color(0xFFFFF3C8), base, Color(0xFFA07A34), Color(0xFF6E5222))))
        .border(3.dp, Color(0xFFF6DDA0), CircleShape).padding(6.dp).border(3.dp, Color(0xFF8A682C), CircleShape), contentAlignment = Alignment.Center) {
        Box(Modifier.padding(14.dp).clip(CircleShape).background(Color(0xFF18181C)).border(2.dp, Color(0x66000000), CircleShape)) { picture() }
        if (tag != null) CoinTag(tag, Modifier.align(Alignment.BottomCenter))
    }
}

@Composable
internal fun CoinTag(tag: String, modifier: Modifier) {
    Text(tag, style = Type.Label.copy(color = Color(0xFFF6EEDB), fontSize = 11.sp, letterSpacing = 2.sp), modifier = modifier.padding(bottom = 22.dp)
        .clip(RoundedCornerShape(999.dp)).background(Color(0xD90C0C0E)).border(1.dp, Color(0x99F2D496), RoundedCornerShape(999.dp)).padding(horizontal = 10.dp, vertical = 2.dp))
}
