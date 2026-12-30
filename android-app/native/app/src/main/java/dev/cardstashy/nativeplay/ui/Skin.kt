package dev.cardstashy.nativeplay.ui

import android.os.Build
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.ui.draw.alpha
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.draw.BlurredEdgeTreatment
import androidx.compose.ui.draw.blur
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.painter.BitmapPainter
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import dev.cardstashy.nativeplay.R
import dev.cardstashy.nativeplay.play.PlayMath

/**
 * The site's shared skin (style.css + play-menu.css), section 0 of the approved mockups:
 * tokens, top bar, page header, purse bar, bottom nav and section card. Every value here is
 * read off the site's CSS; the comment beside it names the rule.
 */
object Site {
    // settings-theme.css :root[data-theme="light"] and aura.css :root[data-theme="aura"] override these tokens; dark is style.css.
    private val light: Boolean get() = AppSettings.theme == "light"
    val Bg: Color get() = if (light) Color(0xFFF3F5F8) else Color(0xFF0F1115)            // --bg
    val Surface: Color get() = if (light) Color(0xFFFFFFFF) else Color(0xFF171A20)       // --surface
    val Surface2: Color get() = if (light) Color(0xFFE7ECF3) else Color(0xFF1F232B)      // --surface-2
    val Line: Color get() = if (light) Color(0xFFC2CBD8) else Color(0xFF2A2F39)          // --line
    val GlassLine: Color get() = if (light) Color(0x42556987) else Color(0x17FFFFFF)     // --glass-line rgba(255,255,255,.09) / light rgba(85,105,135,.26)
    val GlassHi: Color get() = if (light) Color(0xFFFFFFFF) else Color(0x12FFFFFF)       // --glass-hi: inset 0 1px 0 rgba(255,255,255,.07) / light #fff
    val GlassRing: Color get() = if (light) Color(0x70FFFFFF) else Color(0x06FFFFFF)     // --glass-hi second ring: rgba(255,255,255,.025) / light #ffffff70
    val Text: Color get() = if (light) Color(0xFF172337) else Color(0xFFEEF0F4)          // --text
    val Muted: Color get() = when (AppSettings.theme) { "light" -> Color(0xFF33445A); "aura" -> Color(0xFFB5BDCB); else -> Color(0xFF9AA2B1) } // --muted
    val Faint: Color get() = when (AppSettings.theme) { "light" -> Color(0xFF3E5068); "aura" -> Color(0xFFA5AFBF); else -> Color(0xFF8B93A3) } // --faint
    val Gold: Color get() = if (light) Color(0xFF674407) else Color(0xFFE8B95B)          // --gold: one primary per screen, the nav pill, earned things
    val GoldInk: Color get() = if (light) Color(0xFFFFFFFF) else Color(0xFF1B1406)       // --gold-ink
    val Unread = Color(0xFFE5484D)        // the profile orb's red dot
    val Radius = 14.dp                    // --radius
    /** 0a.5: one spring for all motion (stiffness 600, damping 0.8). */
    fun <T> spring() = androidx.compose.animation.core.spring<T>(dampingRatio = .8f, stiffness = 600f)

    val Manrope = FontFamily(
        Font(R.font.manrope_regular, FontWeight.Normal), Font(R.font.manrope_medium, FontWeight.Medium),
        Font(R.font.manrope_semibold, FontWeight.SemiBold), Font(R.font.manrope_bold, FontWeight.Bold),
        Font(R.font.manrope_extrabold, FontWeight.ExtraBold))
    private val tnum = "tnum"

    // 0a.4: Cinzel at two sizes only (28 title, 12 tracked eyebrow); Manrope at four (20 / 16 / 14 / 12). No italic, shadow or outline.
    /** .pl-home-head h1: Cinzel 700, the light-to-gold fill. */
    // play-menu.css :root:not([data-theme=light]) .pl-home-head h1: the gradient fill is dark/aura only; light keeps --text.
    val Display: TextStyle get() = if (AppSettings.theme == "light") TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 34.sp, letterSpacing = .04.em, color = Text)
        else TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 34.sp, letterSpacing = .04.em,
        brush = Brush.verticalGradient(0.3f to Color(0xFFF8F0DC), 1f to Color(0xFFD6AD64)))
    val Title: TextStyle get() = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 28.sp, lineHeight = 32.sp, letterSpacing = .02.em, color = Text)
    val Eyebrow: TextStyle get() = TextStyle(fontFamily = Type.Cinzel, fontWeight = FontWeight.Bold, fontSize = 12.sp, lineHeight = 16.sp, letterSpacing = .2.em, color = Text.copy(alpha = .82f))
    val CardTitle: TextStyle get() = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 20.sp, lineHeight = 26.sp, color = Text)
    val Body: TextStyle get() = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Medium, fontSize = 16.sp, lineHeight = 22.sp, color = Text)
    val Meta: TextStyle get() = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 20.sp, color = Muted, fontFeatureSettings = tnum)
    val Label: TextStyle get() = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, lineHeight = 16.sp, color = Muted)
    val Count: TextStyle get() = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Text, fontFeatureSettings = tnum)
    val Button: TextStyle get() = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = Text)
}

// ---------------------------------------------------------------- icons, the site's own SVG paths

/** Builds an ImageVector from the site's SVG path strings (24 or 32 unit grid). */
private fun svg(size: Float, vararg parts: VPath): ImageVector =
    ImageVector.Builder(defaultWidth = size.dp, defaultHeight = size.dp, viewportWidth = size, viewportHeight = size).apply {
        for (p in parts) addPath(pathData = addPathNodes(p.d), fill = p.fill, stroke = p.stroke, strokeLineWidth = p.width,
            strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round, strokeAlpha = p.alpha)
    }.build()

private class VPath(val d: String, val fill: Brush? = null, val stroke: Brush? = null, val width: Float = 0f, val alpha: Float = 1f)

private fun circle(cx: Float, cy: Float, r: Float) = "M${cx - r},${cy}a$r,$r 0 1,0 ${2 * r},0a$r,$r 0 1,0 ${-2 * r},0z"
private fun rrect(x: Float, y: Float, w: Float, h: Float, r: Float) =
    "M${x + r},${y}h${w - 2 * r}a$r,$r 0 0 1 $r,$r v${h - 2 * r}a$r,$r 0 0 1 ${-r},$r h${-(w - 2 * r)}a$r,$r 0 0 1 ${-r},${-r}v${-(h - 2 * r)}a$r,$r 0 0 1 $r,${-r}z"

object SiteIcons {
    private fun line(vararg d: String): ImageVector = svg(24f, *d.map { VPath(it, stroke = SolidColor(Color.White), width = 1.75f) }.toTypedArray())

    // index.html's nav icons, stroke 1.75 on a 24 grid; tinted by the caller.
    /** The app's Home tab (Randall 4 Nov: the first tab went to Collection, which the app doesn't have yet). */
    val House = line("M3.5 10.5 12 3.5l8.5 7M5.5 9v11h5v-6h3v6h5V9")
    val Search = line("M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM15.5 15.5 20 20")
    val Scan = line("M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 12h8")
    val Sync = line("M19.5 9A8 8 0 0 0 6 5.5L3.5 8M3.5 4v4h4M4.5 15A8 8 0 0 0 18 18.5l2.5-2.5M20.5 20v-4h-4")
    val Trunk = line(rrect(4f, 3.5f, 16f, 17f, 2f), "M8 3.5v17M11.5 8h5M11.5 12h5")
    val Decks = line("m6 18-2.5-1a1.5 1.5 0 0 1-.8-2L7 4.5a1.5 1.5 0 0 1 2-.8l5 2", rrect(8f, 5.5f, 11.5f, 15f, 1.8f), "M11.5 10h4.5M11.5 13.5h4.5")
    val Bag = line("M5.5 8h13l-1 12h-11z", "M9 10V7a3 3 0 0 1 6 0v3")
    val Trophy = line("M8 4h8v5.5a4 4 0 0 1-8 0z", "M8 6H5.2a.7.7 0 0 0-.7.8A4 4 0 0 0 8 10.3M16 6h2.8a.7.7 0 0 1 .7.8 4 4 0 0 1-3.5 3.5", "M12 13.5V17M8.5 20h7l-.8-3H9.3z")
    val Back = line("m15 5-7 7 7 7")
    // icons.js actionIcon, path for path (Settings tabs and account rows).
    val Profile = line(circle(12f, 8f, 3.5f), "M5.5 20v-1.5a6.5 6.5 0 0 1 13 0V20")
    val Appearance = line("M12 3.5a8.5 8.5 0 1 0 0 17h1a2 2 0 0 0 1.4-3.4 1.5 1.5 0 0 1 1.1-2.6H17a3.5 3.5 0 0 0 3.5-3.5 8 8 0 0 0-8.5-7.5Z", circle(7.5f, 10f, .7f), circle(11f, 7f, .7f), circle(15.5f, 8f, .7f))
    /** icons.js "backup": Settings' Backup tab. */
    val Backup = line("M5 15H3.5v-11H16v2", rrect(7f, 8f, 13.5f, 12.5f, 1.5f), "M13.75 11v6M11 14.5l2.75 2.75 2.75-2.75")
    val Help = line(circle(12f, 12f, 8.5f), "M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.2-1.5 2.5", "M12 17h.01")
    val Paint = line("m13 11 6.5-6.5a1.4 1.4 0 0 1 2 2L15 13", "M12 12c-2.6 0-4.5 1.8-4.5 4.2 0 1.4-1 2.8-2.5 3.3 4.5 1 9.5-.5 9.5-4 0-1.4-1-3.5-2.5-3.5Z")
    val Friends = line(circle(9f, 8f, 3f), "M3.5 20v-2a5.5 5.5 0 0 1 10-3M19 12v8M15 16h8")
    val Chevron = line("m7.5 10 4.5 4.5 4.5-4.5")
    /** Console Settings: a row that opens something, the Sound section, and a phone that buzzes. */
    val ChevronRight = line("m9.5 6.5 5.5 5.5-5.5 5.5")
    val Sound = line("M4 9.5v5h3.5l4.5 4v-13l-4.5 4z", "M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11")
    val Vibrate = line(rrect(8f, 4f, 8f, 16f, 2f), "M4.5 9.5v5M19.5 9.5v5")
    val Close = line("m6.5 6.5 11 11M17.5 6.5l-11 11")
    val CardStack = line("M5 16H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1", rrect(7f, 7f, 14f, 14f, 2f), "M11 12h6M11 16h4")
    val Copy = line(rrect(8f, 8f, 11.5f, 12f, 1.8f), "M15.5 8V5.8A1.8 1.8 0 0 0 13.7 4H6.3a1.8 1.8 0 0 0-1.8 1.8v8.4A1.8 1.8 0 0 0 6.3 16H8")
    val PackIcon = line("M6 3.5h12v17H6zM6 7h12M6 17h12", "M10 3.5v1M14 3.5v1M10 19.5v1M14 19.5v1")
    val Sword = line("m4 4 9.5 9.5M20 4l-9.5 9.5", "m6.5 14.5 3 3M17.5 14.5l-3 3M4.5 19.5l3-3M19.5 19.5l-3-3")

    // icons.js deck view switch: Stacks, Art grid, Names only, Detailed list.
    val ViewStacks = line("M4 7V4.5A1.5 1.5 0 0 1 5.5 3h10M6.5 10V7.5A1.5 1.5 0 0 1 8 6h10", rrect(9f, 9f, 11f, 12f, 1.5f), "M12 12h5")
    val ViewGallery = line(rrect(4f, 3.5f, 6f, 8f, 1f), rrect(14f, 3.5f, 6f, 8f, 1f), rrect(4f, 14.5f, 6f, 6f, 1f), rrect(14f, 14.5f, 6f, 6f, 1f))
    val ViewSymbols = line(circle(5f, 6f, 1.4f), circle(5f, 12f, 1.4f), circle(5f, 18f, 1.4f), "M9 6h11.5M9 12h11.5M9 18h11.5")
    val ViewCompact = line(rrect(3.5f, 4f, 5f, 6f, 1f), rrect(3.5f, 14f, 5f, 6f, 1f), "M12 5.5h8M12 8.5h5M12 15.5h8M12 18.5h5")

    // The coin, the seals and the pack: flat symbols in their own colours, the same shapes as the wallet's.
    val Coin = Glyphs.Coin.vector(COIN_INK)
    val Seals: Map<String, ImageVector> = SEAL_INK.mapValues { (_, ink) -> Glyphs.Seal.vector(ink) }
    val Pack = Glyphs.Pack.vector(PACK_INK)
}

/** An icon. With a [tint] it is drawn in that one colour. */
@Composable
fun Icon(v: ImageVector, size: Dp, tint: Color? = null, modifier: Modifier = Modifier) =
    Image(rememberVectorPainter(v), null, modifier.size(size), colorFilter = tint?.let { androidx.compose.ui.graphics.ColorFilter.tint(it) })

// ---------------------------------------------------------------- glass (0a.1: the art is the light source)

/**
 * Real glass: the art behind a panel, blurred 24 dp (RenderEffect, Android 12+) under a 46 % surface
 * tint. Older phones get a heavier tint and no blur. [art] is drawn at the hero's size and shifted
 * by the panel's position in it, so the panel shows exactly the art it sits on: one blur layer.
 */
@Composable
fun GlassOverArt(art: Painter?, heroSize: IntSize, panelOffset: IntOffset, shape: Shape, modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    val blurs = Build.VERSION.SDK_INT >= 31
    val d = LocalDensity.current
    Box(modifier.clip(shape).background(Site.Bg)) {
        if (art != null && heroSize.width > 0) Image(art, null, Modifier.matchParentSize().wrapContentSize(Alignment.TopStart, unbounded = true)
            .offset { IntOffset(-panelOffset.x, -panelOffset.y) }
            .size(with(d) { heroSize.width.toDp() }, with(d) { heroSize.height.toDp() })
            .let { if (blurs) it.blur(24.dp, BlurredEdgeTreatment.Unbounded) else it }, contentScale = ContentScale.Crop,
            // Only the light comes through, never the art's hue: a glass control is neutral.
            colorFilter = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(.12f) }))
        Box(Modifier.matchParentSize().background(Site.Surface.copy(alpha = if (blurs) .46f else .82f)))
        Box(Modifier.matchParentSize().border(1.dp, Site.GlassLine, shape).padding(1.dp).border(1.dp, Site.GlassRing, shape).drawBehind {
            drawLine(Site.GlassHi, Offset(size.height / 2, 1f), Offset(size.width - size.height / 2, 1f), 1.dp.toPx())
        })
        content()
    }
}

/** The art painter for a hero: an in-memory bitmap (tests, bundled art) or a URL through the 2 GB Coil cache, faded in 150 ms. */
@Composable
fun heroPainter(art: Any?): Painter? = when (art) {
    null -> null
    is ImageBitmap -> remember(art) { BitmapPainter(art) }
    else -> coil3.compose.rememberAsyncImagePainter(art, imageLoader = dev.cardstashy.nativeplay.art.CardArt.loader)
}

/** A picture asked for at the size of its box: the [painter], and the [fit] modifier its Image must carry so the box's size is known. */
class BoxArt(val painter: Painter?, val fit: Modifier)

/** Collection home, lighter C4: the request for [art] decoded to fill a box whose size [size] reports, never at its original size. */
internal fun boxRequest(context: android.content.Context, art: Any, size: coil3.size.SizeResolver): coil3.request.ImageRequest =
    coil3.request.ImageRequest.Builder(context).data(art).size(size).scale(coil3.size.Scale.FILL).build()

/**
 * C4 (Randall 12 Nov: the home "feels clunky and unoptimized"): [heroPainter] gives the image library no size, and it then decodes
 * every picture at its original size. This one asks for the picture at the size of the box it is laid out in (cropped to fill it).
 * An in-memory bitmap (tests, bundled art) is used as it is. Put [BoxArt.fit] on the Image that draws it.
 */
@Composable
fun boxArt(art: Any?): BoxArt = when (art) {
    null -> BoxArt(null, Modifier)
    is ImageBitmap -> BoxArt(remember(art) { BitmapPainter(art) }, Modifier)
    else -> {
        val size = coil3.compose.rememberConstraintsSizeResolver()
        val context = androidx.compose.ui.platform.LocalContext.current
        val request = remember(art, size) { boxRequest(context, art, size) }
        BoxArt(coil3.compose.rememberAsyncImagePainter(request, imageLoader = dev.cardstashy.nativeplay.art.CardArt.loader, contentScale = androidx.compose.ui.layout.ContentScale.Crop), size)
    }
}

// ---------------------------------------------------------------- 0.1 top bar

/** The OTHER mode's emblem (tap switches mode, press = scale) and the profile orb with the unread dot. No bar of its own: it floats on the hero. */
@Composable
fun TopBarItems(mode: Mode, avatarUrl: String?, name: String?, unread: Boolean, onSwitch: () -> Unit, onProfile: () -> Unit, modifier: Modifier = Modifier,
                middle: (@Composable () -> Unit)? = null) {
    Row(modifier.fillMaxWidth().height(56.dp).padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        ModePill(mode, onSwitch)
        // Collection's game tabs ride between the two when the bar has the room (unfolded, sideways), as on the site.
        if (middle != null) Box(Modifier.weight(1f).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { middle() }
        else Spacer(Modifier.weight(1f))
        Box(Modifier.size(44.dp).clickable(onClick = onProfile).semantics { contentDescription = "Account" }) {
            val p by dev.cardstashy.nativeplay.account.Account.profile.collectAsState()
            ProfileAvatar(p ?: dev.cardstashy.nativeplay.account.Account.Profile(name, avatarUrl), 44.dp)
            if (unread) Box(Modifier.align(Alignment.TopEnd).size(11.dp).clip(CircleShape).background(Site.Unread).border(1.5.dp, Site.Bg, CircleShape))
        }
    }
}

/**
 * Play or Collection, one tap from every screen and every layout (Randall 4 Nov 20:28Z: "a good way to go to Play and
 * Collection mode, easy, in game mode and portrait or tablet"). The brand mark, then the two halves as a glass capsule;
 * the half you're in is gold, tapping the other one switches. Words, not a puzzle icon.
 */
@Composable
fun ModePill(mode: Mode, onSwitch: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val still = Motion.still || remember { Playmats.reduced(ctx) }
    // Each half's left edge and width; the gold lies between them and slides over when the other half is chosen (the page changes under it).
    val halves = remember { Array(Mode.entries.size) { mutableStateOf(Offset.Zero) } }
    val from = remember { (BarMemory.at["mode"] ?: mode.ordinal).coerceIn(0, Mode.entries.lastIndex) }
    val at = remember { androidx.compose.animation.core.Animatable(from.toFloat()) }
    androidx.compose.runtime.LaunchedEffect(mode, still) { BarMemory.at["mode"] = mode.ordinal
        if (still) at.snapTo(mode.ordinal.toFloat()) else at.animateTo(mode.ordinal.toFloat(), androidx.compose.animation.core.spring(.78f, 460f)) }
    // Draw the background and the text mask from the same two measured edges. No recomposition on animation frames.
    fun highlight(): Offset {
        val a = halves.first().value
        val b = halves.last().value
        if (a.y <= 0f || b.y <= 0f) return Offset.Zero
        return a + (b - a) * at.value.coerceIn(0f, 1f)
    }
    Row(Modifier.height(44.dp).liquidGlass(22.dp, bevel = 9.dp, ink = .70f).drawBehind {
        val gold = highlight()
        if (gold.y <= 0f) return@drawBehind
        val x = 4.dp.toPx() + gold.x; val w = gold.y; val top = 4.dp.toPx(); val h = size.height - 2 * top
        drawRoundRect(Brush.verticalGradient(listOf(Color(0xFFF7DC98), Color(0xFFD9A84C), Color(0xFFBF8B34)), top, top + h), Offset(x, top), androidx.compose.ui.geometry.Size(w, h), androidx.compose.ui.geometry.CornerRadius(h / 2))
        drawRoundRect(Brush.verticalGradient(listOf(Color(0xCCFFF6DA), Color(0x00FFF6DA)), top, top + h * .6f), Offset(x + .5.dp.toPx(), top + .5.dp.toPx()), androidx.compose.ui.geometry.Size(w - 1.dp.toPx(), h - 1.dp.toPx()),
            androidx.compose.ui.geometry.CornerRadius(h / 2), style = androidx.compose.ui.graphics.drawscope.Stroke(1.dp.toPx()))
    }.padding(4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        BrandMark(30.dp, modifier = Modifier.padding(horizontal = 3.dp))
        for (m in Mode.entries) {
            val on = m == mode
            val label = if (m == Mode.PLAY) "Play" else "Collection"
            Box(Modifier.fillMaxHeight().onGloballyPositioned { halves[m.ordinal].value = Offset(it.positionInParent().x, it.size.width.toFloat()) }.clip(RoundedCornerShape(20.dp))
                .clickable(enabled = !on, role = Role.Tab, onClick = onSwitch).semantics { contentDescription = label; selected = on }
                .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                .drawWithContent {
                    drawContent()
                    val gold = highlight()
                    if (gold.y > 0f) drawRoundRect(
                        color = Color(0xFF1B1406),
                        topLeft = Offset(gold.x - halves[m.ordinal].value.x, 0f),
                        size = androidx.compose.ui.geometry.Size(gold.y, size.height),
                        cornerRadius = androidx.compose.ui.geometry.CornerRadius(size.height / 2),
                        blendMode = BlendMode.SrcAtop
                    )
                }.padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
                Text(label, maxLines = 1, softWrap = false, style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, color = Color(0xE6F1F3F6)))
            }
        }
    }
}

// ---------------------------------------------------------------- 0a.1 hero header

/** What the hero shows: Play = the Story act you are in (or your last deck), Collection = Card of the Day. */
data class HeroSlide(val art: Any?, val eyebrow: String, val title: String, val meta: String?, val action: String?, val onAction: () -> Unit = {},
                     /** Story: the act's battles as pips (storyHeader), [won] filled, the last one the boss. */
                     val battles: Int = 0, val won: Int = 0)

/**
 * The hero: art bleeds edge to edge under the status bar (220 dp plus the inset) with a bottom-up
 * scrim, black 0 to 72 % over 160 dp; eyebrow, Cinzel title, one meta line, one glass button, pager
 * dots when there are several slides. [under] is the pill that overlaps its bottom edge by 24 dp,
 * drawn as glass over the same art.
 */
@Composable
fun Hero(slides: List<HeroSlide>, page: Int, onPage: (Int) -> Unit, top: @Composable () -> Unit, under: (@Composable (art: Painter?, heroSize: IntSize, pillTop: Int) -> Unit)? = null) {
    val slide = slides.getOrNull(page) ?: return
    val art = heroPainter(slide.art)
    var heroSize by remember { mutableStateOf(IntSize.Zero) }
    val inset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val d = LocalDensity.current
    Column(Modifier.fillMaxWidth()) {
        // 220 dp plus the inset, growing with big text so the words never run under the emblem or get cut.
        Box(Modifier.fillMaxWidth().heightIn(min = 220.dp + inset).onSizeChanged { heroSize = it }) {
            if (art != null) Image(art, null, Modifier.matchParentSize(), contentScale = ContentScale.Crop) else Box(Modifier.matchParentSize().background(Site.Surface))
            Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().fillMaxHeight(.8f).heightIn(min = 160.dp).background(Brush.verticalGradient(0f to Color.Transparent, .45f to Color.Black.copy(alpha = .5f), 1f to Color.Black.copy(alpha = .72f))))
            // Text protection under the title column, always on: 55 % black at the left edge fading out.
            Box(Modifier.align(Alignment.BottomStart).fillMaxWidth(.75f).fillMaxHeight(.8f).heightIn(min = 160.dp).background(Brush.horizontalGradient(listOf(Color.Black.copy(alpha = .55f), Color.Transparent))))
            // Status bar legibility: a short top scrim, not a bar.
            Box(Modifier.fillMaxWidth().height(inset + 56.dp).background(Brush.verticalGradient(listOf(Color.Black.copy(alpha = .45f), Color.Transparent))))
            Box(Modifier.padding(top = inset)) { top() }
            Column(Modifier.align(Alignment.BottomCenter).padding(top = inset + 56.dp + 8.dp).pageColumn().padding(bottom = if (under != null) 32.dp else 16.dp)) {
                Text(slide.eyebrow.uppercase(), style = Site.Eyebrow)
                Spacer(Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.Bottom) {
                    Column(Modifier.weight(1f)) {
                        Text(slide.title, style = Site.Title)
                        if (slide.meta != null) Text(slide.meta, style = Site.Meta.copy(color = Site.Text.copy(alpha = .78f)))
                        if (slide.battles > 0) Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                            for (b in 0 until slide.battles) {
                                val boss = b == slide.battles - 1; val done = b < slide.won
                                Box(Modifier.size(if (boss) 22.dp else 16.dp, 6.dp).clip(CircleShape)
                                    .background(if (done) Site.Gold else Site.Text.copy(alpha = .22f))
                                    .then(if (boss) Modifier.border(1.dp, Site.Text.copy(alpha = .5f), CircleShape) else Modifier))
                            }
                        }
                    }
                    if (slide.action != null) {
                        Spacer(Modifier.width(12.dp))
                        GoldButton(slide.action, slide.onAction)
                    }
                }
                if (slides.size > 1) Row(Modifier.padding(top = 8.dp).height(16.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    slides.indices.forEach { i ->
                        val w by animateDpAsState(if (i == page) 16.dp else 6.dp, Site.spring(), label = "dot")
                        Box(Modifier.size(w, 6.dp).clip(CircleShape).background(Site.Text.copy(alpha = if (i == page) .95f else .4f)).clickable { onPage(i) })
                    }
                }
            }
        }
        if (under != null) BoxWithConstraints(Modifier.offset(y = (-24).dp).pageColumn()) {
            // Where the pill sits in the hero's frame, so its glass shows the art right behind it.
            val left = with(d) { ((heroWidthDp(heroSize, d) - maxWidth) / 2).roundToPx() }
            CompositionLocalProvider(LocalPillLeft provides left) { under(art, heroSize, heroSize.height - with(d) { 24.dp.roundToPx() }) }
        }
    }
}

private val LocalPillLeft = androidx.compose.runtime.staticCompositionLocalOf { 0 }
private fun heroWidthDp(size: IntSize, d: androidx.compose.ui.unit.Density) = with(d) { size.width.toDp() }

/** The screen's one gold primary (0a rule 3): gold like metal, ink text, press = scale. */
@Composable
fun GoldButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier) = GoldCta(label, modifier, onClick = onClick)

// ---------------------------------------------------------------- page header (sub-pages)

/** .pl-head on sub-pages: round back button, eyebrow, Cinzel 28 title; [trailing] at the end. */
@Composable
fun PageHeader(title: String, eyebrow: String? = null, onBack: (() -> Unit)? = null, modifier: Modifier = Modifier, trailing: @Composable () -> Unit = {}) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        if (onBack != null) Box(Modifier.size(44.dp).clip(CircleShape).background(Site.Surface).border(1.dp, Site.Line, CircleShape)
            .clickable(onClick = onBack).semantics { contentDescription = "Back" }, contentAlignment = Alignment.Center) {
            Icon(SiteIcons.Back, 20.dp, Site.Text)
        }
        Column(Modifier.weight(1f)) {
            if (eyebrow != null) Text(eyebrow.uppercase(), style = Site.Eyebrow, maxLines = 1)
            Text(title, style = Site.Title)
        }
        trailing()
    }
}

/** Your mastery level as the wallet's glass orb. [framed] is kept for the pages that show it on its own, a little larger. */
@Composable
fun LevelRing(level: PlayMath.Level, modifier: Modifier = Modifier, framed: Boolean = false) = LevelDial(level, if (framed) 48.dp else 44.dp, modifier = modifier)

// ---------------------------------------------------------------- 0.3 purse pill

/**
 * .pe-purse in the site's order: coins, the four seals, packs, then the level ring. Glass over the
 * hero art it overlaps. Counts roll up on the spring when they change; tap opens where they go.
 */
@Composable
fun PursePill(purse: PlayMath.Purse, level: PlayMath.Level?, art: Painter?, heroSize: IntSize, pillTop: Int,
              onCoins: () -> Unit = {}, onSeals: () -> Unit = {}, onPacks: () -> Unit = {}) {
    GlassOverArt(art, heroSize, IntOffset(LocalPillLeft.current, pillTop), CircleShape, Modifier.fillMaxWidth().height(52.dp)) {
        BoxWithConstraints(Modifier.fillMaxSize()) {
            // Narrow phones and big text: tighter padding and smaller glyphs, never a wrap or overlap (site: max-width 420 rules).
            val compact = maxWidth.value / LocalDensity.current.fontScale < 340f
            val icon = if (compact) 16.dp else 18.dp
            CompositionLocalProvider(LocalCompact provides compact) {
                Row(Modifier.fillMaxSize().padding(horizontal = if (compact) 2.dp else 4.dp), verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = if (compact) Arrangement.SpaceBetween else Arrangement.SpaceEvenly) {
                    PurseItem(onCoins, "${purse.coins} coins") { Icon(SiteIcons.Coin, icon); Count(purse.coins) }
                    PurseItem(onSeals, "Seals: ${purse.seals["c"]} common, ${purse.seals["u"]} uncommon, ${purse.seals["r"]} rare, ${purse.seals["m"]} mythic") {
                        for (k in listOf("c", "u", "r", "m")) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(if (compact) 2.dp else 4.dp)) {
                            Icon(SiteIcons.Seals.getValue(k), icon); Count(purse.seals[k] ?: 0)
                        }
                    }
                    PurseItem(onPacks, "${purse.packs} unopened packs") { Icon(SiteIcons.Pack, icon); Count(purse.packs) }
                    if (level != null) LevelRing(level)
                }
            }
        }
    }
}

private val LocalCompact = androidx.compose.runtime.staticCompositionLocalOf { false }

@Composable
private fun PurseItem(onClick: () -> Unit, label: String, content: @Composable () -> Unit) {
    val press = remember { MutableInteractionSource() }
    val pressed by press.collectIsPressedAsState()
    val k by animateFloatAsState(if (pressed) .94f else 1f, Site.spring(), label = "press")
    val compact = LocalCompact.current
    Row(Modifier.height(44.dp).scale(k).clip(CircleShape).clickable(press, dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onClick).semantics { contentDescription = label }.padding(horizontal = if (compact) 3.dp else 6.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 6.dp)) { content() }
}

@Composable
private fun Count(n: Int) {
    val shown by animateIntAsState(n, Site.spring(), label = "count")
    Text("%,d".format(shown), style = Site.Count, maxLines = 1, softWrap = false)
}

// ---------------------------------------------------------------- 0.4 bottom nav

enum class PlayTab(val label: String) { HOME("Home"), TRUNK("Trunk"), DECKS("Decks"), SHOP("Shop"), TROPHIES("Trophies") }

// ---------------------------------------------------------------- 0.5 section card

/** A content block with no art behind it: plain surface (not glass), thin white line, 20 dp inside, eyebrow heading. No gold hairline. */
@Composable
fun SectionCard(title: String? = null, action: String? = null, onAction: () -> Unit = {}, modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(Site.Radius)).background(Site.Surface).border(1.dp, Site.GlassLine, RoundedCornerShape(Site.Radius))
        .padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (title != null) SectionTitle(title, action, onAction)
        content()
    }
}

/** A section heading (TODAY, ACHIEVEMENTS): the Cinzel eyebrow, the link at the right on the same line when both fit, otherwise under it. Nothing truncates. */
@Composable
fun SectionTitle(title: String, action: String? = null, onAction: () -> Unit = {}) {
    val eyebrow = @Composable { Box(Modifier.heightIn(min = 44.dp), contentAlignment = Alignment.CenterStart) { Text(title.uppercase(), style = Site.Eyebrow) } }
    if (action == null) { eyebrow(); return }
    val link = @Composable { Box(Modifier.height(44.dp).widthIn(min = 44.dp).clickable(onClick = onAction), contentAlignment = Alignment.CenterEnd) {
        Text(action, style = Site.Meta.copy(color = Site.Text, fontWeight = FontWeight.SemiBold)) } }
    Layout(contents = listOf(eyebrow, link), modifier = Modifier.fillMaxWidth()) { (e, l), c ->
        val gap = 16.dp.roundToPx()
        val lp = l.first().measure(c.copy(minWidth = 0))
        val oneLine = e.first().maxIntrinsicWidth(c.maxHeight) + gap + lp.width <= c.maxWidth
        val ep = e.first().measure(c.copy(minWidth = 0, maxWidth = if (oneLine) c.maxWidth - lp.width - gap else c.maxWidth))
        val h = if (oneLine) maxOf(ep.height, lp.height) else ep.height + lp.height
        layout(c.maxWidth, h) {
            ep.place(0, if (oneLine) (h - ep.height) / 2 else 0)
            if (oneLine) lp.place(c.maxWidth - lp.width, (h - lp.height) / 2) else lp.place(0, ep.height)
        }
    }
}

/** 0a.6: 8 dp grid, 16 dp page gutter, 12 dp between cards; content stays in a 640 dp column on wide screens (the site's nav width). */
object Gutter { val Side = 16.dp; val Gap = 12.dp; val Column = 640.dp }

/** The page's content column: full width on phones, 640 dp centred on tablets and unfolded Folds. */
fun Modifier.pageColumn(): Modifier = this.fillMaxWidth().wrapContentWidth(Alignment.CenterHorizontally).widthIn(max = Gutter.Column).padding(horizontal = Gutter.Side)

// ---------------------------------------------------------------- the page frame

/**
 * A mode's root page: hero first, content below, and once the hero scrolls away a 56 dp bar with
 * only the emblem and orb takes its place (collapsing toolbar). [nav] is the Play bottom nav.
 */
@Composable
fun HeroPage(top: @Composable () -> Unit, hero: @Composable () -> Unit, nav: (@Composable () -> Unit)? = null, content: LazyListScope.() -> Unit) {
    val list = rememberLazyListState()
    val d = LocalDensity.current
    val inset = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val collapsed by remember { derivedStateOf { list.firstVisibleItemIndex > 0 || list.firstVisibleItemScrollOffset > with(d) { (220.dp - 56.dp).roundToPx() } } }
    val barAlpha by animateFloatAsState(if (collapsed) 1f else 0f, Site.spring(), label = "bar")
    Box(Modifier.fillMaxSize().background(Site.Bg)) {
        Backdrop() // #ambient: the shared art (glass on, or Aura)
        Column(Modifier.fillMaxSize()) {
            LazyColumn(Modifier.weight(1f).fillMaxWidth(), state = list, contentPadding = PaddingValues(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(Gutter.Gap)) {
                item(key = "hero") { hero() }
                content()
            }
            nav?.invoke()
        }
        if (barAlpha > 0f) Box(Modifier.fillMaxWidth().alpha(barAlpha).background(Site.Bg.copy(alpha = .94f)).padding(top = inset)) { top() }
    }
}

/** Collection's pill under the Card of the Day hero: value, cards, decks, change since a date. Tabular figures, glass over the art. */
@Composable
fun ValuePill(value: String, cards: Int, decks: Int, change: String?, art: Painter?, heroSize: IntSize, pillTop: Int) {
    GlassOverArt(art, heroSize, IntOffset(LocalPillLeft.current, pillTop), RoundedCornerShape(Site.Radius), Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(value, style = Site.CardTitle.copy(fontFeatureSettings = "tnum"), maxLines = 1)
                if (change != null) Text(change, style = Site.Label, maxLines = 1)
            }
            Stat("%,d".format(cards), "cards"); Spacer(Modifier.width(16.dp)); Stat("%,d".format(decks), "decks")
        }
    }
}

@Composable
private fun Stat(n: String, label: String) = Column(horizontalAlignment = Alignment.End) {
    Text(n, style = Site.Count, maxLines = 1); Text(label, style = Site.Label, maxLines = 1)
}

/** A regular phone or a gaming handheld held sideways (Randall 4 Nov 17:40Z): wide but short, so headers go on one line. */
fun androidx.compose.foundation.layout.BoxWithConstraintsScope.sideways(): Boolean = HomeTest.forceShort ?: (maxWidth >= 600.dp && maxHeight < 500.dp)

/** The same test from anywhere (lazy list items have no height of their own): the screen is wide but short. */
@androidx.compose.runtime.Composable
fun sidewaysScreen(): Boolean = HomeTest.forceShort ?: androidx.compose.ui.platform.LocalConfiguration.current.let { it.screenWidthDp >= 600 && it.screenHeightDp < 560 }

/** A Play page head: the title, then the purse under it; held sideways, both on one line so the page keeps its height. */
@androidx.compose.runtime.Composable
fun PlayHead(title: String, eyebrow: String?, onBack: (() -> Unit)?, purse: @androidx.compose.runtime.Composable () -> Unit) {
    if (sidewaysScreen()) androidx.compose.foundation.layout.Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically, horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(16.dp)) {
        androidx.compose.foundation.layout.Box(Modifier.weight(1f)) { PageHeader(title, eyebrow, onBack = onBack) }
        androidx.compose.foundation.layout.Box(Modifier.weight(1.3f)) { purse() }
    } else androidx.compose.foundation.layout.Column(verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(12.dp)) {
        PageHeader(title, eyebrow, onBack = onBack); purse()
    }
}
