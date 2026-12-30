package dev.cardstashy.nativeplay.ui

import android.os.Build
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.toSize
import androidx.compose.ui.util.lerp
import androidx.compose.ui.zIndex
import dev.cardstashy.nativeplay.art.CardImage
import dev.cardstashy.nativeplay.match.Plate
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/**
 * Who plays whom: on screen from the pick until the table under it is ready. One beat lives through the whole wait, so nothing on it
 * loads or starts a second time when Forge has the match open.
 */
@Stable
class VersusBeat(you: Plate) {
    var you by mutableStateOf(you); private set
    var cpu by mutableStateOf<Plate?>(null); private set
    /** The table is still getting its pictures. */
    var preparing by mutableStateOf(false)
    /** Something stands in front of it (a Story scene): it lands without a sound. */
    var covered by mutableStateOf(false)
    /** It still lies over the table. */
    var up by mutableStateOf(true); private set
    /** The table under it is there. */
    var opening by mutableStateOf(false); private set
    /** Where the coin rests that is tossed next, once the table has drawn it: both decks close into it. */
    var coin by mutableStateOf<Rect?>(null)

    /** Both decks are known. Your plate keeps the picture it already shows. */
    fun meet(you: Plate, cpu: Plate) { this.you = you.copy(face = this.you.face ?: you.face, cover = this.you.cover ?: you.cover); this.cpu = cpu }
    fun open() { opening = true }
    fun drop() { up = false }
}

/** The beat that lies over this table, when there is one. */
val LocalVersusBeat = staticCompositionLocalOf<VersusBeat?> { null }

/**
 * The clock of the versus beat. The plates come in from their own sides, the seal lands between them (the site's cs-vs-slam) and they
 * give a little; when the table is ready both decks close into the two faces of the coin.
 */
internal object VersusMoves {
    const val PLATE_MS = 460
    /** The CPU's plate starts this long after yours. */
    const val APART_MS = 110L
    const val SEAL_MS = 200
    const val HIT_MS = 460
    /** The two decks are read at least this long after the seal has landed. */
    const val READ_MS = 280L
    const val OUT_MS = 480
    /** The longest the way out waits for the way in. */
    const val MET_CAP_MS = 1_500L
    private val arrive = CubicBezierEasing(.14f, .8f, .2f, 1f)
    private val slam = CubicBezierEasing(.6f, 0f, .9f, .5f)
    private val gather = CubicBezierEasing(.55f, 0f, .15f, 1f)
    private val leave = CubicBezierEasing(.5f, 0f, .9f, .4f)

    fun part(p: Float, from: Float, to: Float) = ((p - from) / (to - from)).coerceIn(0f, 1f)
    /** How much of its way in a plate still has to go. */
    fun away(p: Float) = 1f - arrive.transform(p)
    fun sealScale(p: Float) = 1f + 1.2f * (1f - slam.transform(p))
    /** The plates give as the seal lands: outward, back, still (-1..1). */
    fun give(p: Float) = if (p <= 0f || p >= 1f) 0f else (sin(p * 2 * PI) * exp(-3.2 * p)).toFloat()
    fun gathered(p: Float) = gather.transform(p)
    fun gone(p: Float) = leave.transform(p)
}

/** A plate on its way to a coin's face: its rectangle narrows to the square in its middle and rounds until that is a circle. */
private class PlateShape(private val round: Float, private val corner: Float) : Shape {
    fun at(size: Size): RoundRect { val w = lerp(size.width, size.height, round); val l = (size.width - w) / 2
        return RoundRect(l, 0f, l + w, size.height, CornerRadius(lerp(corner, size.height / 2, round))) }
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density) = Outline.Rounded(at(size))
}

private fun LayoutCoordinates.place() = Rect(positionInRoot(), size.toSize())

/** Your deck against the CPU's while the engine opens the match and both decks' pictures load. */
@Composable
fun VersusScreen(beat: VersusBeat) {
    if (!beat.up) return
    val context = LocalContext.current; val view = LocalView.current
    val still = remember { Motion.still || Playmats.reduced(context) }
    val at0 = if (still) 1f else 0f
    var box by remember { mutableStateOf(IntSize.Zero) }; var root by remember { mutableStateOf(Offset.Zero) }
    var go by remember { mutableStateOf(still) }
    var youIn by remember { mutableStateOf(false) }; var cpuIn by remember { mutableStateOf(false) }
    val mine = remember { mutableFloatStateOf(at0) }; val theirs = remember { mutableFloatStateOf(at0) }
    val seal = remember { mutableFloatStateOf(at0) }; val hit = remember { mutableFloatStateOf(0f) }
    val out = remember { mutableFloatStateOf(0f) }
    var met by remember { mutableStateOf(still) }
    var toCoin by remember { mutableStateOf(false) }
    // The pictures push in slowly for as long as the wait lasts, then rest.
    val drift = remember { Animatable(0f) }
    if (!still) LaunchedEffect(Unit) { drift.animateTo(1f, tween(9000, easing = LinearOutSlowInEasing)) }

    val stays = Build.VERSION.SDK_INT >= 36 && LocalConfiguration.current.smallestScreenWidthDp >= 600
    if (!still) LaunchedEffect(stays) {
        // A phone held upright turns for the match: nothing comes in until it has. A large screen that keeps its shape is not waited for.
        if (!stays) withTimeoutOrNull(900) { snapshotFlow { box }.first { it.width > it.height } }
        delay(120); go = true
    }
    if (!still) LaunchedEffect(go && youIn) { if (go && youIn) steady(VersusMoves.PLATE_MS) { mine.floatValue = it } }
    if (!still) LaunchedEffect(go && cpuIn) {
        if (!go || !cpuIn) return@LaunchedEffect
        delay(VersusMoves.APART_MS)
        launch { steady(VersusMoves.PLATE_MS) { theirs.floatValue = it } }
        snapshotFlow { mine.floatValue >= .7f && theirs.floatValue >= .7f }.first { it }
        steady(VersusMoves.SEAL_MS) { seal.floatValue = it }
        if (!beat.covered) { if (TableFeel.vibrates()) Feel.perform(view, "versus", own = true); PackSfx.match("QP-007", .7f) }
        launch { steady(VersusMoves.HIT_MS) { hit.floatValue = it } }
        delay(VersusMoves.READ_MS); met = true
    }
    LaunchedEffect(beat.opening) {
        if (!beat.opening) return@LaunchedEffect
        if (still) { beat.drop(); return@LaunchedEffect }
        withTimeoutOrNull(VersusMoves.MET_CAP_MS) { snapshotFlow { met }.first { it } }
        repeat(3) { withFrameNanos { } } // the table under this has been built and drawn before anything moves
        toCoin = beat.coin != null
        steady(VersusMoves.OUT_MS) { out.floatValue = it }
        beat.drop()
    }

    val coinAt = { if (toCoin) beat.coin else null }
    Box(Modifier.fillMaxSize().onSizeChanged { box = it }.onGloballyPositioned { root = it.positionInRoot() }) {
        Box(Modifier.fillMaxSize().graphicsLayer { alpha = 1f - VersusMoves.part(out.floatValue, .25f, .95f); compositingStrategy = CompositingStrategy.ModulateAlpha }) {
            Backdrop("play/playmat-charcoal-table.webp", dim = .55f) {} }
        Row(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing).padding(24.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            PlateView(beat.you, Modifier.weight(1f).zIndex(2f), -1, mine::floatValue, hit::floatValue, out::floatValue, drift::value, coinAt) { youIn = true }
            Seal(Modifier.zIndex(if (beat.opening) 1f else 3f), seal::floatValue, hit::floatValue, out::floatValue, toCoin, coinAt)
            val cpu = beat.cpu
            if (cpu != null) PlateView(cpu, Modifier.weight(1f), 1, theirs::floatValue, hit::floatValue, out::floatValue, drift::value, coinAt) { cpuIn = true }
            else Finding(Modifier.weight(1f))
        }
        if (toCoin) beat.coin?.let { c -> Box(Modifier.size(COIN).graphicsLayer { translationX = c.left - root.x; translationY = c.top - root.y; alpha = VersusMoves.part(out.floatValue, .75f, 1f) }) { CoinTag("YOU", Modifier.align(Alignment.BottomCenter)) } }
        // The art gate (spec 12): a thin gold bar while both decks' pictures load; the table opens when they're in.
        val gate by animateFloatAsState(if (beat.preparing && (met || seal.floatValue >= 1f)) 1f else 0f, tween(260), label = "gate shows")
        if (gate > 0f) {
            val p by dev.cardstashy.nativeplay.art.CardArt.warmProgress.collectAsState()
            val shown by animateFloatAsState(p, tween(240), label = "gate")
            Column(Modifier.align(Alignment.BottomCenter).windowInsetsPadding(WindowInsets.safeDrawing).padding(bottom = 22.dp).graphicsLayer { alpha = gate }, horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Preparing the table", style = Type.Label.copy(color = Palette.InkSoft))
                Box(Modifier.width(220.dp).height(3.dp).clip(RoundedCornerShape(Rule.Radius.Tag)).background(Color.White.copy(alpha = .2f))) {
                    Box(Modifier.fillMaxWidth(shown).fillMaxHeight().background(Brush.horizontalGradient(listOf(Palette.GoldDeep, Palette.GoldBright))))
                }
            }
        }
    }
}

/** The CPU's place while its deck is still being picked; most matches have it before this would show. */
@Composable
private fun Finding(modifier: Modifier) {
    var late by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { delay(600); late = true }
    val a by animateFloatAsState(if (late) 1f else 0f, tween(260), label = "finding")
    Box(modifier.aspectRatio(1.35f).graphicsLayer { alpha = a }.clip(RoundedCornerShape(16.dp)).border(1.5.dp, Palette.Hairline, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
        Text("Finding an opponent…", style = Type.Label.copy(color = Palette.InkSoft))
    }
}

/** The seal between the decks. On the way out it grows into the coin the two decks become the faces of. */
@Composable
private fun Seal(modifier: Modifier, come: () -> Float, hit: () -> Float, out: () -> Float, toCoin: Boolean, coin: () -> Rect?) {
    var rest by remember { mutableStateOf(Rect.Zero) }
    Box(modifier.size(72.dp).onGloballyPositioned { rest = it.place() }, contentAlignment = Alignment.Center) {
        Canvas(Modifier.requiredSize(300.dp)) {
            val h = hit(); if (h <= 0f || h >= 1f) return@Canvas
            val e = 1f - (1f - h) * (1f - h) * (1f - h)
            drawCircle(Palette.GoldBright.copy(alpha = .6f * (1f - h)), lerp(36.dp.toPx(), 148.dp.toPx(), e), style = Stroke(lerp(2.5f, .6f, h).dp.toPx()))
        }
        if (toCoin) Box(Modifier.requiredSize(COIN).graphicsLayer {
            val c = coin() ?: return@graphicsLayer; val g = VersusMoves.gathered(out())
            val s = lerp(rest.width / c.width, 1f, g); scaleX = s; scaleY = s
            translationX = (c.center.x - rest.center.x) * g; translationY = (c.center.y - rest.center.y) * g; alpha = VersusMoves.part(out(), .04f, .3f)
        }) { CoinFace(YOU_GOLD) { Box(Modifier.size(COIN_PICTURE)) } }
        Box(Modifier.requiredSize(72.dp).graphicsLayer {
            val p = come(); val o = out(); val c = coin(); val g = VersusMoves.gathered(o)
            val s = VersusMoves.sealScale(p) * (if (c != null) lerp(1f, c.width / rest.width, g) else 1f - .3f * o)
            scaleX = s; scaleY = s; alpha = VersusMoves.part(p, 0f, .5f) * (1f - VersusMoves.part(o, .1f, .45f))
            if (c != null) { translationX = (c.center.x - rest.center.x) * g; translationY = (c.center.y - rest.center.y) * g }
        }.clip(CircleShape).background(Brush.radialGradient(listOf(Palette.GoldBright, Palette.GoldDeep))).border(2.dp, PlayColors.SealRim, CircleShape), contentAlignment = Alignment.Center) {
            Text("VS", style = Type.Title.copy(color = PlayColors.SealInk, fontSize = 24.sp))
        }
    }
}

/** One deck. [side] is where it comes from (-1 left, 1 right); [out] takes it into the coin's face at [coin], or back off its side when there is none. */
@Composable
private fun PlateView(p: Plate, modifier: Modifier, side: Int, come: () -> Float, hit: () -> Float, out: () -> Float, drift: () -> Float, coin: () -> Rect?, onReady: () -> Unit) {
    // Spec 12a: no plate until its cover is decoded (looked up first if it has to be), 4 s at most; then it comes in, never empty.
    // Randall's 19 Nov recording (item 5): the CPU's plate faded in as an empty dark box and its art came 0.2 s later, because the
    // plate waited for the download, not for its own picture. It now waits until its picture is on screen.
    val context = LocalContext.current
    var fetched by remember(p.face, p.cover) { mutableStateOf(p.face == null || p.cover != null || dev.cardstashy.nativeplay.art.CardImageTest.art != null) }
    var painted by remember(p.face, p.cover) { mutableStateOf(p.face == null && p.cover == null) }
    var timedOut by remember(p.face, p.cover) { mutableStateOf(false) }
    // The four seconds include both lookup and decode. A slow lookup must not hold up the entrance.
    LaunchedEffect(p.face, p.cover, painted) {
        if (!painted) { delay(4000); timedOut = true }
    }
    LaunchedEffect(p.face, p.cover) {
        if (fetched) return@LaunchedEffect
        val face = p.face ?: return@LaunchedEffect
        withTimeoutOrNull(4000) {
            var url = dev.cardstashy.nativeplay.art.CardArt.url(face, crop = true)
            if (url == null) { dev.cardstashy.nativeplay.art.CardArt.resolve(listOf(face to com.google.gson.JsonObject().apply { addProperty("name", face) })); url = dev.cardstashy.nativeplay.art.CardArt.url(face, crop = true) }
            if (url != null) dev.cardstashy.nativeplay.art.CardArt.loader.execute(dev.cardstashy.nativeplay.art.CardArt.request(context, url, true))
        }
        fetched = true
    }
    val ready = (p.face == null && p.cover == null) || (fetched && painted) || timedOut
    val whenReady by rememberUpdatedState(onReady)
    LaunchedEffect(ready) { if (ready) whenReady() }
    var rest by remember { mutableStateOf(Rect.Zero) }
    fun shapeAt(density: Density) = PlateShape(if (coin() != null) VersusMoves.gathered(out()) else 0f, with(density) { 16.dp.toPx() })
    Box(modifier.aspectRatio(1.35f).onGloballyPositioned { rest = it.place() }.graphicsLayer {
        val i = come(); val o = out(); val c = coin()
        var x = side * (VersusMoves.away(i) * size.width * .42f + VersusMoves.give(hit()) * 9.dp.toPx()); var y = 0f; var s = 1f; var a = VersusMoves.part(i, 0f, .4f)
        if (c != null) {
            val g = VersusMoves.gathered(o)
            x = lerp(x, c.center.x - rest.center.x, g); y = (c.center.y - rest.center.y) * g
            s = lerp(1f, (c.width - COIN_RIM.toPx()) / size.height, g)
            if (side > 0) a *= 1f - VersusMoves.part(o, .55f, .85f) // the far face of the coin
        } else if (o > 0f) { x += side * VersusMoves.gone(o) * (size.width + 60.dp.toPx()); a *= 1f - VersusMoves.part(o, .6f, 1f) }
        translationX = x; translationY = y; scaleX = s; scaleY = s; alpha = if (ready) a else 0f
        shape = shapeAt(this); clip = true
    }.background(Palette.PanelBottom).drawWithContent {
        drawContent()
        val o = if (coin() != null) out() else 0f; val e = 1.5.dp.toPx(); val r = shapeAt(this).at(size)
        if (o < 1f) drawRoundRect(Palette.Gold.copy(alpha = 1f - o), Offset(r.left + e / 2, e / 2), Size(r.width - e, r.height - e), CornerRadius((r.topLeftCornerRadius.x - e / 2).coerceAtLeast(0f)), Stroke(e))
    }) {
        // The picture lags a little behind its frame as it comes in, then pushes in slowly; in the coin it stands as the coin's face has it.
        Box(Modifier.fillMaxSize().graphicsLayer {
            val w = VersusMoves.away(come()); val g = if (coin() != null) VersusMoves.gathered(out()) else 0f
            val z = lerp(1.02f + .05f * drift() + .1f * w, 1f, g); scaleX = z; scaleY = z; translationX = -side * w * size.width * .05f
        }) {
            // The caption below already names the deck. A missing face or a failed custom cover needs a wordless back.
            AssetImage("play/card-back.webp", Modifier.fillMaxSize().graphicsLayer { alpha = .62f }, maxWidth = 372)
            if (p.cover != null) coil3.compose.AsyncImage(model = p.cover, contentDescription = null, imageLoader = dev.cardstashy.nativeplay.art.CardArt.loader,
                modifier = Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop,
                onState = { if (it is coil3.compose.AsyncImagePainter.State.Success || it is coil3.compose.AsyncImagePainter.State.Error) painted = true })
            else if (fetched && p.face != null) CardImage(p.face, Modifier.fillMaxSize(), crop = true, onShown = { painted = true }, fallback = {})
        }
        Box(Modifier.fillMaxSize().graphicsLayer { alpha = if (coin() != null) 1f - VersusMoves.part(out(), 0f, .35f) else 1f }) {
            Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to Color.Transparent, 1f to PlayColors.PlateShade.copy(alpha = .933f))))
            Column(Modifier.align(Alignment.BottomStart).padding(14.dp)) {
                Text(p.who, style = Type.Label.copy(color = Palette.Gold)); FitName(p.name, Type.Title)
                // .forge-intro-power: 12 px, bold, .04em, #f0c27a.
                if (p.line.isNotEmpty()) Text(p.line, style = Type.Label.copy(color = PlayColors.PlatePower, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = .48.sp), modifier = Modifier.padding(top = 2.dp))
            }
        }
    }
}
