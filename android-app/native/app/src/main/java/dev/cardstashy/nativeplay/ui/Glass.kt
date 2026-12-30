package dev.cardstashy.nativeplay.ui

import android.graphics.BitmapShader
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.layout.findRootCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * The app's glass (Randall, 26 Dec: "modern looks and glass look"): thick, dark, gold-edged glass that bends the art behind the page
 * at its rim and carries one light for the whole screen. The light leans with the phone, so the rims glint as it moves, and a slow
 * glint crosses every pane together when the stage turns to another deck.
 *
 * It is cheap on purpose. The art behind a page is already one small blurred picture ([GlassGround]); a pane only looks that picture
 * up again, bent, inside its own few dp. Nothing blurs per frame and nothing covers the page. Android 13 and up draw it with a
 * shader; older phones, and "Glass" turned off in Settings, draw the same pane from gradients.
 */
object GlassGround {
    /** The blurred art behind the page now, the one it is turning from, and how far the turn has come (0..1). Read these while drawing. */
    var now by mutableStateOf<ImageBitmap?>(null); private set
    var was by mutableStateOf<ImageBitmap?>(null); private set
    private val mix = Animatable(1f)
    val turn: Float get() = mix.value

    /** The page's backdrop is [art] from here on; the panes turn with it. */
    suspend fun show(art: ImageBitmap?, ms: Int = 520) {
        if (art === now) { if (mix.value < 1f) mix.animateTo(1f, tween(ms)); return }
        was = now; now = art
        if (ms <= 0 || was == null) mix.snapTo(1f) else { mix.snapTo(0f); mix.animateTo(1f, tween(ms, easing = FastOutSlowInEasing)) }
    }
    /** For a page drawn at rest (screenshots, reduced motion): no turn. */
    fun set(art: ImageBitmap?) { was = null; now = art }

    /** Where the glint is across the screen's width, 0..1; outside that it is off the glass. */
    private val glint = Animatable(-1f)
    val glintAt: Float get() = glint.value
    suspend fun glint(ms: Int = 1100) { glint.snapTo(-.25f); glint.animateTo(1.25f, tween(ms, easing = FastOutSlowInEasing)); glint.snapTo(-1f) }
    suspend fun glintTo(v: Float) = glint.snapTo(v)
}

/** The phone's lean in steps a pane can see, so a phone lying still draws nothing. 0,0 without a sensor, with tilt off, or at rest. */
@Composable
internal fun rememberLean(): State<Offset> {
    if (Motion.still || !AppSettings.tilt) return GlassLight.held
    val t = rememberTilt()
    return remember(t) { derivedStateOf { Offset((t.value.x * 48f).roundToInt() / 48f, (t.value.y * 48f).roundToInt() / 48f) } }
}

internal object GlassLight {
    /** The lean with tilt off or motion reduced: flat. Pictures and films of the page set it by hand. */
    val held = mutableStateOf(Offset.Zero)
    /** Where the light comes from for a lean: over the left shoulder at rest, sliding round the rim as the phone turns. */
    fun from(lean: Offset): Offset { val a = -.62f + lean.x * 1.5f; return Offset(sin(a), -cos(a)) }

    const val AGSL = """
uniform float2 size; uniform float radius; uniform float bevel; uniform float2 light; uniform float4 map; uniform float turn;
uniform float ink; uniform float glint; uniform float px; uniform float2 span; uniform float lift;
uniform shader artA; uniform shader artB;
float sd(float2 p, float2 b, float r) { float2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r; }
float3 art(float2 p) { float2 q = p * map.xy + map.zw; return mix(artA.eval(q).rgb, artB.eval(q).rgb, turn); }
half4 main(float2 p) {
  float2 b = size * .5; float2 c = p - b; float d = sd(c, b, radius);
  if (d > 1.0) return half4(0.0);
  float2 e = float2(1.0, 0.0);
  float2 n = float2(sd(c + e.xy, b, radius) - sd(c - e.xy, b, radius), sd(c + e.yx, b, radius) - sd(c - e.yx, b, radius)); n /= max(length(n), .001);
  float t = clamp(1.0 + d / bevel, 0.0, 1.0); float h = 1.0 - sqrt(max(1.0 - t * t, 0.0));
  float2 o = -n * h * bevel * 1.8;
  float3 a = art(p + o);
  float g = dot(a, float3(.299, .587, .114)); a = max(mix(float3(g), a, .62), 0.0) * lift;
  float3 col = mix(a, float3(.043, .049, .068), ink * (1.0 - .16 * h));
  col += (1.0 - smoothstep(0.0, .52, p.y / size.y)) * .022;
  float f = dot(n, light); float up = max(f, 0.0); float dn = max(-f, 0.0); float rim = t * t * t;
  col += float3(1.0, .95, .86) * (rim * up * up * .05);
  float edge = smoothstep(-1.9 * px, -.5 * px, d);
  col = mix(col, float3(.95, .88, .74), edge * (.13 + .20 * up * up));
  float s = (span.x + p.x + (size.y - p.y) * .45) / span.y - glint; float w = exp(-s * s * 260.0);
  col += float3(1.0, .93, .78) * w * (.018 + .05 * rim + .34 * edge);
  float k = clamp(.5 - d, 0.0, 1.0);
  return half4(half3(clamp(col, 0.0, 1.0)) * k, k);
}"""

    /** The page's art a little richer and brighter than behind the page, for the panes without a shader. */
    val lifted = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(.62f)
        timesAssign(ColorMatrix(floatArrayOf(.8f, 0f, 0f, 0f, 0f, 0f, .8f, 0f, 0f, 0f, 0f, 0f, .8f, 0f, 0f, 0f, 0f, 0f, 1f, 0f))) })
    /** With no art behind the page: the app's own warm dark. */
    val plain: ImageBitmap by lazy { android.graphics.Bitmap.createBitmap(2, 2, android.graphics.Bitmap.Config.ARGB_8888).apply {
        setPixel(0, 0, 0xFF4A3B24.toInt()); setPixel(1, 0, 0xFF2A2D38.toInt()); setPixel(0, 1, 0xFF20222B.toInt()); setPixel(1, 1, 0xFF14161C.toInt()) }.asImageBitmap() }
}

/** One pane's place on the page and its shader, kept between frames. */
internal class GlassPane {
    var at by mutableStateOf(Offset.Zero); var page by mutableStateOf(IntSize.Zero)
    private var shader: Any? = null; private var tried = false
    private var a: ImageBitmap? = null; private var b: ImageBitmap? = null

    @RequiresApi(33)
    private fun shader(): RuntimeShader? { if (!tried) { tried = true; shader = runCatching { RuntimeShader(GlassLight.AGSL) }.getOrNull() }; return shader as? RuntimeShader }

    /**
     * Draws the glass in this box. [radius]: its corners. [ink]: how dark its body is (0 clear, 1 solid). [bevel]: how deep the rim rolls.
     */
    fun draw(s: DrawScope, radius: Float, bevel: Float, ink: Float, lift: Float, lean: Offset, area: Size = s.size, topLeft: Offset = Offset.Zero) {
        val now = GlassGround.now ?: GlassLight.plain; val was = GlassGround.was ?: now
        val light = GlassLight.from(lean)
        val pageW = if (page.width > 0) page.width.toFloat() else area.width; val pageH = if (page.height > 0) page.height.toFloat() else area.height
        val on = at + topLeft
        // A picture drawn without the graphics chip (some tests, a software layer) cannot run a shader: it gets the gradient glass.
        if (Build.VERSION.SDK_INT >= 33 && AppSettings.glass && s.drawContext.canvas.nativeCanvas.isHardwareAccelerated) {
            val sh = shader()
            if (sh != null) {
                // The page draws its art cropped to fill it and 1.12 larger; the same sum in reverse finds the art behind this pixel.
                val k = maxOf(pageW / now.width, pageH / now.height) * 1.12f
                sh.setFloatUniform("size", area.width, area.height); sh.setFloatUniform("radius", minOf(radius, area.minDimension / 2)); sh.setFloatUniform("bevel", bevel)
                sh.setFloatUniform("light", light.x, light.y); sh.setFloatUniform("map", 1 / k, 1 / k, (on.x - pageW / 2) / k + now.width / 2f, (on.y - pageH / 2) / k + now.height / 2f)
                sh.setFloatUniform("turn", GlassGround.turn); sh.setFloatUniform("ink", ink); sh.setFloatUniform("glint", GlassGround.glintAt); sh.setFloatUniform("px", s.density)
                sh.setFloatUniform("span", on.x, pageW); sh.setFloatUniform("lift", lift)
                if (a !== was) { sh.setInputShader("artA", tile(was)); a = was }
                if (b !== now) { sh.setInputShader("artB", tile(now)); b = now }
                with(s) { drawContext.canvas.save(); drawContext.canvas.translate(topLeft.x, topLeft.y); drawRect(ShaderBrush(sh), size = area); drawContext.canvas.restore() }
                return
            }
        }
        shade(s, now, was, radius, ink, light, area, topLeft, on, pageW, pageH)
    }

    @RequiresApi(33) private fun tile(b: ImageBitmap) = BitmapShader(b.asAndroidBitmap(), Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply { filterMode = BitmapShader.FILTER_MODE_LINEAR }

    private fun shade(s: DrawScope, now: ImageBitmap, was: ImageBitmap, radius: Float, ink: Float, light: Offset, area: Size, topLeft: Offset, on: Offset, pageW: Float, pageH: Float) = with(s) {
        val r = CornerRadius(minOf(radius, area.minDimension / 2)); val body = Path().apply { addRoundRect(RoundRect(topLeft.x, topLeft.y, topLeft.x + area.width, topLeft.y + area.height, r)) }
        clipPath(body) {
            drawRect(PlayColors.Bleed, topLeft, area)
            if (AppSettings.glass) for ((img, a) in listOf(was to 1f, now to GlassGround.turn)) {
                val k = maxOf(pageW / img.width, pageH / img.height) * 1.12f; val w = img.width * k; val h = img.height * k
                drawImage(img, dstOffset = IntOffset((topLeft.x - on.x + (pageW - w) / 2).roundToInt(), (topLeft.y - on.y + (pageH - h) / 2).roundToInt()), dstSize = IntSize(w.roundToInt(), h.roundToInt()), alpha = a, colorFilter = GlassLight.lifted)
            }
            drawRect(PlayColors.Bleed.copy(alpha = if (AppSettings.glass) (ink + .08f).coerceAtMost(1f) else .9f), topLeft, area)
            drawRect(Brush.verticalGradient(0f to Color.White.copy(alpha = .09f), .5f to Color.White.copy(alpha = 0f), startY = topLeft.y, endY = topLeft.y + area.height), topLeft, area)
        }
        val c = topLeft + Offset(area.width / 2, area.height / 2); val reach = Offset(light.x * area.width / 2, light.y * area.height / 2)
        drawRoundRect(Brush.linearGradient(0f to PlayColors.NavWarm.copy(alpha = .33f), .4f to PlayColors.NavWarm.copy(alpha = .14f), 1f to PlayColors.NavWarm.copy(alpha = .14f), start = c + reach, end = c - reach), topLeft + Offset(density / 2, density / 2),
            Size(area.width - density, area.height - density), r, style = Stroke(density))
    }
}

/** This box is a pane of glass over the page's art. Its corners are [radius]; the content draws on top. */
internal fun Modifier.liquidGlass(radius: Dp, bevel: Dp = 10.dp, ink: Float = .80f, lift: Float = .92f): Modifier = composed {
    val pane = remember { GlassPane() }; val lean = rememberLean()
    this.glassPlace(pane).drawBehind { pane.draw(this, radius.toPx(), bevel.toPx(), ink, lift, lean.value) }
}

/** Tells [pane] where it is on the page, for the art behind it. */
internal fun Modifier.glassPlace(pane: GlassPane): Modifier = onGloballyPositioned { c ->
    val p = c.positionInRoot(); if (p != pane.at) pane.at = p
    val r = c.findRootCoordinates().size; if (r != pane.page) pane.page = r
}

/** Keeps [GlassGround] on this page's art: a page's backdrop calls it with the blurred picture it draws. */
@Composable
internal fun GlassOver(art: ImageBitmap?) {
    if (Motion.still) { androidx.compose.runtime.SideEffect { if (GlassGround.now !== art) GlassGround.set(art) }; return }
    LaunchedEffect(art) { if (art != null || GlassGround.now == null) GlassGround.show(art) }
}
