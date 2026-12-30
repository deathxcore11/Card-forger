package dev.cardstashy.nativeplay.ui

import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.geometry.Rect
import android.content.Context
import android.graphics.BlurMaskFilter
import android.media.AudioAttributes
import android.media.SoundPool
import androidx.activity.compose.BackHandler
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.animation.core.Animatable
import kotlinx.coroutines.flow.collectLatest
import androidx.compose.runtime.snapshotFlow
import androidx.compose.animation.core.VectorConverter
import androidx.compose.animation.core.AnimationVector2D
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.focusable
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.indication
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.ui.draw.alpha
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.layout
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.play.Progress
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.coroutines.cancellation.CancellationException
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sign
import kotlin.math.sin

/*
 * Opening a Play pack, as pack-preview.js does it with variant 'play' (Randall's 3 Nov recording is the bar, never
 * regress it): the server has already rolled the pack (POST /api/progress/open). The sealed wrapper floats with its
 * sheen; a tap cuts the top (slice), light bursts out of it (flash) and the strip flies off; the cards rise out of the
 * opened top one after another, fan above it and arc down into the hand, each landing with a tap (the three best
 * with a low rumble and a glow) while the torn pack sinks away with light at its mouth; then the big card rises,
 * face down. Turning it: rares and up glow gold before they turn, mythics gather themselves first (tremble + rising
 * light), and each pull lands with a lift, a pop, the light catch, its ring and embers, rays and a sway of its foil
 * for the big ones, and a backlight in its tier colour behind it like a TV's light strip. Tilt moves the card and its
 * light (switchable), sounds are the site's PACK cues (switchable), haptics are the app's own vocabulary (Feel).
 * Swipe the big card, slide along the hand, tap to turn, tap a turned card (or hold any) to inspect it; Back closes
 * the topmost layer first, and the predictive Back gesture shrinks the pack as the finger pulls.
 */

/** One pulled card, from the open route's pack.contents (Play), or from the set page's Open Pack simulator ([sim]). */
class Pull(val id: String, val name: String, val rarity: String, val image: String, val art: String, val foil: Boolean, val sim: PullSim? = null) {
    /** rarityTier('mtg'): common 0, uncommon 1, rare 2, mythic/special/bonus 3. */
    val rank: Int get() = sim?.rank ?: when (rarity.lowercase()) { "uncommon" -> 1; "rare" -> 2; "mythic", "special", "bonus" -> 3; else -> 0 }
    /** RARITY_FEEL → FEELS index: the size of the reveal. */
    val level: Int get() = sim?.level ?: intArrayOf(0, 0, 2, 3, 4)[min(4, rank)]
    /** PLAY_TIER: the frame and glow colour once face up. */
    val tier: Color get() = sim?.tierColor ?: TIER_COLORS[intArrayOf(0, 1, 3, 4, 5)[min(4, rank)]]
}

/**
 * A simulator pull as pack-preview.js reads it (variant ''): its price tier (tierOf, the collection's border colours, unpriced
 * 'tn'), the size of its flip (feelOf: its trusted price or its rarity, whichever is bigger), the finish it came out in and its
 * label beside the rarity (packFinishLabel), what it is worth for the deal's rumble, and the printing itself for its foil.
 */
class PullSim(val rank: Int, val level: Int, val tier: String, val tierColor: Color, val finish: String, val finishLabel: String, val worth: Double,
              /** Its place in the set page's cards (data-set-i), or -1 for a card from another sheet. */
              val setI: Int, val card: JsonObject?,
              /** A Yu-Gi-Oh! or Pokémon pull: its foil (finishAttrs(game, c, ctx, 'pack')) and A.tCard's dataset for its card page. */
              val tcgFinish: TcgFinish? = null, val open: JsonObject? = null, val rx: PackRx? = null)

/** rarity-emblem.js rarityEmblem for Yu-Gi-Oh! and Pokémon: the pill's colour family and Pokémon's printed mark (a picture, or text). */
class PackRx(val kind: String, val markSrc: List<String>, val markInk: Boolean, val markText: String, val markGold: Boolean)

/** A Yu-Gi-Oh! or Pokémon pack's looks (openPackPreview): its emblem, its template art, the pictures behind that, its card back. */
class PackLook(val emblems: List<String>, val template: PackTplArt?, val sources: List<String>, val back: String)
/** pack-wrappers.js packTemplateArt for Yu-Gi-Oh! and Pokémon: the art and its focus, Pokémon's set logo, Yu-Gi-Oh!'s set code. */
class PackTplArt(val art: String, val x: Float, val y: Float, val logo: String, val sub: String)

/** The pack's accent (the site's var(--gold): Yu-Gi-Oh!'s violet, Pokémon's coral in their simulators). */
internal val LocalPackGold = androidx.compose.runtime.staticCompositionLocalOf<Color?> { null }
/** The open pack, for the parts drawn far below PackOpening (its card back, its band). */
internal val LocalPackResult = androidx.compose.runtime.staticCompositionLocalOf<PackResult?> { null }
@Composable internal fun packGold(): Color = LocalPackGold.current ?: Site.Gold

/** buy.js buyOnTcgplayer for the simulator's pack: the list it copies and the ask that follows. */
class PackShop(val lines: List<String>, val title: String, val text: String, val failTitle: String, val failText: String, val ok: String, val cancel: String, val url: String)

/** tier.js TIERS: grey, green, blue, purple, gold, orange. */
val TIER_COLORS = listOf(0xFF9AA3AD, 0xFF4FD18B, 0xFF4AA3FF, 0xFFB46CFF, 0xFFFFC93C, 0xFFFF7A1A).map { Color(it) }

class PackResult(val set: String, val name: String, val pulls: List<Pull>, val note: String, val done: String,
                 /** The set page's Open Pack simulator (not Play): its Shop list. */
                 val shop: PackShop? = null,
                 /** The simulator's game, and a Yu-Gi-Oh! or Pokémon pack's looks. */
                 val game: CardGame = CardGame.MTG, val look: PackLook? = null,
                 /** What the pack gave besides its cards ("+1 rare seal · +40 coins from extra copies"), for the finish bar. */
                 val bits: String = "")

/** Collection.packModel(): the simulator's pack, drawn by the site's own code (pack-preview.js / mtg-boosters.js). */
fun simPack(j: JsonObject): PackResult {
    fun JsonObject.s(k: String) = get(k)?.takeIf { it.isJsonPrimitive }?.asString ?: ""
    fun JsonObject.i(k: String) = get(k)?.takeIf { it.isJsonPrimitive }?.asInt ?: 0
    fun JsonObject.d(k: String) = get(k)?.takeIf { it.isJsonPrimitive }?.asDouble ?: 0.0
    fun JsonObject.f(k: String) = get(k)?.takeIf { it.isJsonPrimitive }?.asFloat ?: 0f
    fun JsonObject.list(k: String) = getAsJsonArray(k)?.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString }.orEmpty()
    val game = CardGame.of(j.s("game"))
    val pulls = j.getAsJsonArray("picks")?.mapNotNull { it as? JsonObject }.orEmpty().map { c ->
        val color = runCatching { Color(android.graphics.Color.parseColor(c.s("tierColor"))) }.getOrDefault(Color(0xFF8B939C))
        val tf = (c.get("tcgFinish") as? JsonObject)?.let { TcgFinish(it.s("effect"), it.s("treatment"), it.s("mask"), it.s("clip"), it.f("stars"), it.s("frame")) }
        // A Yu-Gi-Oh! or Pokémon pull is shiny when its finish is (the site's pack-foil: an effect that isn't plain).
        val foil = if (game == CardGame.MTG) c.s("finish").isNotBlank() else tf != null && tf.effect !in setOf("", "plain", "unknown")
        Pull(c.s("id"), c.s("name"), c.s("rarity"), c.s("image"), "", foil,
            PullSim(c.i("rank"), c.i("level").coerceIn(0, 5), c.s("tier"), color, c.s("finish"), c.s("finishLabel"), c.d("worth"), c.get("setI")?.takeIf { it.isJsonPrimitive }?.asInt ?: -1, c.get("card") as? JsonObject,
                tf, c.get("open") as? JsonObject, (c.get("rx") as? JsonObject)?.let { r -> val m = r.get("mark") as? JsonObject
                    PackRx(r.s("kind"), m?.list("src").orEmpty(), m?.get("ink")?.asBoolean == true, m?.s("text").orEmpty(), m?.get("gold")?.asBoolean == true) }))
    }
    val look = if (game == CardGame.MTG) null else PackLook(j.list("emblems"),
        (j.get("template") as? JsonObject)?.let { PackTplArt(it.s("art"), it.f("x"), it.f("y"), it.s("logo"), it.s("sub")) }, j.list("sources"), j.s("back"))
    val shop = j.getAsJsonObject("shop")?.let { o -> PackShop(o.getAsJsonArray("lines")?.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString }.orEmpty(),
        o.s("title"), o.s("text"), o.s("failTitle"), o.s("failText"), o.s("ok"), o.s("cancel"), o.s("url")) }
    return PackResult(j.s("code"), j.s("name"), pulls, j.s("note"), j.s("done"), shop ?: PackShop(emptyList(), "", "", "", "", "", "", ""), game, look)
}
/** The pack shown while the server rolls it (no cards yet). */
const val LOADING = "\u0000loading"
fun loadingPack(set: String, name: String, game: CardGame = CardGame.MTG) =
    PackResult(set, name, emptyList(), LOADING, "", game = game, look = if (game == CardGame.MTG) null else PackLook(emptyList(), null, emptyList(), ""))

/** Only offer a follow-up when another unopened pack has a usable id. */
internal fun nextWaitingPack(state: JsonObject?, preferredSet: String): String? {
    val waiting = state?.get("packs") as? JsonArray ?: return null
    var first: String? = null
    for (entry in waiting) {
        val pack = entry as? JsonObject ?: continue
        val id = pack.get("id")?.takeIf { it.isJsonPrimitive }?.asString?.takeIf { it.isNotBlank() } ?: continue
        if (first == null) first = id
        if (pack.get("set")?.takeIf { it.isJsonPrimitive }?.asString == preferredSet) return id
    }
    return first
}

/** Keep a rejected purchase separate from an opened pack whose contents cannot be displayed. */
internal fun openedPlayPack(out: JsonObject, setName: (String) -> String): PackResult {
    return try {
        val code = out.getAsJsonObject("pack")?.get("set")?.takeIf { it.isJsonPrimitive }?.asString.orEmpty()
        packResult(out, setName(code)).also { check(it.pulls.isNotEmpty()) }
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        throw IllegalStateException("Your pack opened. Find the cards in Trunk.", e)
    }
}

internal suspend fun openPlayPack(id: String, setName: (String) -> String): PackResult =
    openedPlayPack(Progress.open(id), setName)

/** The open route's answer, read the way app.js econPicks / econCollector / econOpened read it. */
fun packResult(out: JsonObject, name: String): PackResult {
    val p = out.getAsJsonObject("pack")
    fun JsonObject.s(k: String) = get(k)?.takeIf { !it.isJsonNull }?.asString ?: ""
    val pulls = p.getAsJsonArray("contents").mapNotNull { (it as? JsonObject)?.let { c ->
        Pull(c.s("id"), c.s("name"), c.s("rarity"), c.s("image"), c.s("art"), c.get("foil")?.asBoolean == true) } }
    val god = p.get("god")?.asBoolean == true; val surprise = p.get("surprise")?.asBoolean == true; val collector = p.get("collector")?.asBoolean == true
    val lead = when { god -> "God pack! Every card is a holo rare or mythic."; surprise -> "Collector pack surprise! Every card is holo."; collector -> "Collector pack: every card is holo."; else -> "" }
    val bits = buildList {
        val sb = out.getAsJsonObject("sealBonus")
        for ((k, label) in listOf("u" to "uncommon", "r" to "rare", "m" to "mythic")) if ((sb?.get(k)?.asInt ?: 0) > 0) add("+1 $label seal")
        val dup = out.get("duplicateCoins")?.asInt ?: 0
        if (dup > 0) add("+$dup coins from extra copies")
    }.joinToString(" · ")
    val note = listOf(lead, "Added to your Play collection.", bits).filter { it.isNotBlank() }.joinToString(" ")
    val done = when { god -> "God pack! Every card is a holo rare or mythic."; collector -> if (surprise) "Collector pack surprise! Every card is holo." else "Collector pack: every card is holo."; else -> "" }
    return PackResult(p.s("set"), name, pulls, note, done, bits = bits)
}

/** The pack sounds (PACK-0xx, the site's files) and the two switches the pack header carries, kept on the phone. */
object PackSfx {
    private var pool: SoundPool? = null
    private val ids = HashMap<String, Int>()
    var on = true
    var tilt = true
    /** Prefs and the sound pool, read on a background thread at app start (assets list + SoundPool loads are disk work). */
    fun warm(context: Context) { val app = context.applicationContext; Thread({ runCatching { init(app) } }, "pack-sfx").apply { isDaemon = true }.start() }
    @Synchronized fun init(context: Context) {
        val prefs = context.getSharedPreferences("play", Context.MODE_PRIVATE)
        on = prefs.getBoolean("packSound", true); tilt = prefs.getBoolean("motionTilt", true)
        if (pool != null) return
        val p = SoundPool.Builder().setMaxStreams(8).setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build()
        pool = p
        runCatching { for (n in context.assets.list("sfx").orEmpty()) if ((n.startsWith("PACK-") || n.startsWith("COL-") || n == "QP-007.ogg") && n.endsWith(".ogg")) context.assets.openFd("sfx/$n").use { ids[n.removeSuffix(".ogg")] = p.load(it, 1) } }
    }
    fun toggle(context: Context) { on = !on; context.getSharedPreferences("play", Context.MODE_PRIVATE).edit().putBoolean("packSound", on).apply() }
    fun toggleTilt(context: Context) { tilt = !tilt; context.getSharedPreferences("play", Context.MODE_PRIVATE).edit().putBoolean("motionTilt", tilt).apply() }
    /** audio.js appSound: an app sound (Collection's chime), on the app-sounds setting alone. */
    fun app(id: String, volume: Float = .6f) { if (!AppSettings.appSounds) return; val p = pool ?: return; val v = volume * AppSettings.effectsGain; ids[id]?.let { p.play(it, v, v, 1, 0, 1f) } }
    /** A match sound before the table is there to play its own (the versus seal), on the match's sound setting. */
    fun match(id: String, volume: Float = 1f) { if (!AppSettings.sound) return; val p = pool ?: return; val v = volume * AppSettings.effectsGain; ids[id]?.let { p.play(it, v, v, 1, 0, 1f) } }
    fun play(id: String, volume: Float = 1f, rate: Float = 1f) { if (!on || !AppSettings.appSounds) return; val p = pool ?: return; val v = volume.coerceIn(0f, 1f) * AppSettings.effectsGain; ids[id]?.let { p.play(it, v, v, 1, 0, rate) } }
}

/** FEELS and PACK_SOUND, by reveal level. */
private val FEELS = listOf("pack-reveal", "pack-tier-1", "pack-tier-2", "pack-tier-3", "pack-tier-4", "pack-tier-5")
private val REVEAL_SOUND = listOf("PACK-006", "PACK-014", "PACK-015", "PACK-016", "PACK-017", "PACK-018")
private val CHARGE_MS = intArrayOf(0, 0, 0, 420, 620, 860)

enum class PackStage { SEALED, TEARING, DEALING, DEALT }

private val ease = CubicBezierEasing(.2f, .9f, .25f, 1f)
private val flyEase = CubicBezierEasing(.3f, .7f, .25f, 1f)

/** A soft light in [color] around the box, drawn with a real blur (the site's filter: blur() glows; CSS blur(r) is a gaussian of sigma r, Android's radius ~1.73 sigma). */
fun Modifier.glow(color: Color, alpha: Float, spreadX: Float, spreadY: Float, corner: Float, blur: Dp, scale: Float = 1f): Modifier = drawBehind { drawGlow(color, alpha, spreadX, spreadY, corner, blur, scale) }

/** The glow itself, for one that breathes: its moving numbers are read while drawing, so the light never builds its screen again. */
internal fun DrawScope.drawGlow(color: Color, alpha: Float, spreadX: Float, spreadY: Float, corner: Float, blur: Dp, scale: Float = 1f) {
    if (alpha <= .01f) return
    val w = size.width * (1 + 2 * spreadX) * scale; val h = size.height * (1 + 2 * spreadY) * scale
    val l = (size.width - w) / 2; val t = (size.height - h) / 2; val r = min(w, h) * corner
    drawIntoCanvas { c ->
        val p = Paint().asFrameworkPaint().apply { isAntiAlias = true; this.color = color.copy(alpha = alpha.coerceIn(0f, 1f)).toArgb(); maskFilter = BlurMaskFilter((blur.toPx() * 1.73f).coerceAtLeast(1f), BlurMaskFilter.Blur.NORMAL) }
        c.nativeCanvas.drawRoundRect(l, t, l + w, t + h, r, r, p)
    }
}

/** Saturate a tier colour a little, as the backlight's saturate(1.45) does. */
private fun Color.rich(): Color { val hsv = FloatArray(3); android.graphics.Color.colorToHSV(toArgb(), hsv); hsv[1] = min(1f, hsv[1] * 1.45f); return Color(android.graphics.Color.HSVToColor(hsv)) }

/**
 * The pack opener, full screen over Play. [initial], [revealedAtStart] and [focusAtStart] exist for the screenshot tests.
 */
@Composable
fun PackOpening(first: PackResult, onNext: (suspend () -> PackResult?)?, onClose: () -> Unit,
                initial: PackStage = PackStage.SEALED, revealedAtStart: Set<Int> = emptySet(), focusAtStart: Int = 0, inspectAtStart: Int? = null,
                /** The simulator's onDetails: a revealed card opens its card page over the pack, which waits underneath. */
                onInspect: ((Int, Pull) -> Unit)? = null,
                /** The simulator's onWishlist (Wishlist all): the pack's cards onto the wishlist; true when saved. */
                onWishlist: (suspend () -> Boolean)? = null,
                /** A set link on a revealed card's page: the pack closes, then the set opens (the host's own set page, else the Shop's). */
                onSet: ((String) -> Unit)? = null) {
    val context = LocalContext.current
    val shopSet = LocalShopSetNav.current
    val view = LocalView.current
    remember { PackSfx.warm(context); 0 }
    val scope = rememberCoroutineScope()
    var pack by remember { mutableStateOf(first) }
    var stage by remember { mutableStateOf(initial) }
    val revealed = remember { mutableStateListOf<Int>().apply { addAll(revealedAtStart) } }
    var focus by remember { mutableIntStateOf(focusAtStart) }
    var charging by remember { mutableStateOf<Int?>(null) }
    var moment by remember { mutableIntStateOf(0) }        // bumps on each reveal moment (pop, catch, ring, embers, rays, sway)
    var momentLevel by remember { mutableIntStateOf(0) }
    var flipping by remember { mutableIntStateOf(0) }
    var slide by remember { mutableIntStateOf(0) }         // +1 / -1 per swipe, for the slide-in
    var flung by remember { mutableStateOf<Pair<Pull, Int>?>(null) }
    var status by remember { mutableStateOf(if (revealedAtStart.size == first.pulls.size && first.pulls.isNotEmpty()) first.done.ifBlank { "${first.pulls.size} of ${first.pulls.size} revealed" } else if (revealedAtStart.isNotEmpty()) "${revealedAtStart.size} of ${first.pulls.size} revealed" else "") }
    var busy by remember { mutableStateOf(false) }
    var sound by remember { mutableStateOf(PackSfx.on) }
    var tiltOn by remember { mutableStateOf(PackSfx.tilt) }
    // The template pack's art drift, -1..1 each way: the sealed pack drives it and the torn pack keeps it, so the art stays put.
    val drift = remember { Animatable(Offset.Zero, Offset.VectorConverter) }
    var tiltHint by remember { mutableStateOf(false) }
    var inspecting by remember { mutableStateOf<Pull?>(inspectAtStart?.let { first.pulls.getOrNull(it) }) }
    var backPull by remember { mutableFloatStateOf(0f) }
    var shopAsk by remember { mutableStateOf(false) }
    // pack-preview.js's wish tool: busy while it saves, "On wishlist" once it has (a new pack resets it).
    var wished by remember(pack) { mutableStateOf(false) }
    var wishing by remember(pack) { mutableStateOf(false) }
    // Randall 4 Nov 17:52Z: the pack is on screen the moment it is tapped and gathers power while the server rolls it;
    // a tap while it is still sealed by the wait tears it the instant the cards arrive.
    var tearQueued by remember { mutableStateOf(false) }
    LaunchedEffect(first) { if (pack.note == LOADING && first.note != LOADING) pack = first }
    // Pack finish brief B: where each card of the row sits (window px), the pack whose finish bar is up, and its badge's start.
    val slots = remember { PackSlots() }
    var barPack by remember { mutableStateOf<PackResult?>(null) }
    var badgeFrom by remember { mutableIntStateOf(0) }
    val n = pack.pulls.size
    val allOpen = n > 0 && revealed.size == n
    fun feel(kind: String) = Feel.perform(view, kind)
    DisposableEffect(Unit) { onDispose { Feel.cancel(context) } }

    fun show(i: Int, touch: Boolean = false) {
        val j = i.coerceIn(0, max(0, n - 1)); if (j == focus) return
        focus = j
        // A face-down hit glows before it is flipped, so the next tap feels worth it.
        val p = pack.pulls[j]
        if (j !in revealed && p.rank >= 2 && stage == PackStage.DEALT) { feel("pack-land"); PackSfx.play("PACK-003", .5f) }
        else if (touch) feel("pack-land")
    }

    fun reveal(i: Int, silent: Boolean = false, charged: Boolean = false) {
        if (i !in pack.pulls.indices || charging != null) return
        if (i in revealed) { show(i); return }
        val p = pack.pulls[i]
        if (!silent && !charged && !Motion.still && focus == i && p.level >= 3) {
            // A big pull gathers itself before it turns: it trembles in its own colour while the light builds.
            charging = i
            feel("pack-charge"); PackSfx.play("PACK-020", .45f + p.level * .08f, if (p.level >= 5) .94f else 1f)
            scope.launch { delay(CHARGE_MS[p.level].toLong()); if (charging == i) { charging = null; reveal(i, charged = true) } }
            return
        }
        revealed += i
        if (!silent) {
            focus = i
            feel(FEELS[p.level]); PackSfx.play(REVEAL_SOUND[p.level])
            momentLevel = p.level; moment++; flipping++
            if (p.level >= 3 && !tiltOn) tiltHint = true
        }
        status = if (revealed.size == n) pack.done.ifBlank { "$n of $n revealed" } else "${revealed.size} of $n revealed"
    }

    fun tear() {
        if (stage != PackStage.SEALED) return
        if (pack.note == LOADING) { if (!tearQueued) { tearQueued = true; feel("pack-charge"); PackSfx.play("PACK-020", .5f) }; return }
        feel("pack-tear"); PackSfx.play("PACK-004")
        stage = PackStage.TEARING
        scope.launch { delay(if (Motion.still) 0 else 440); if (stage == PackStage.TEARING) stage = PackStage.DEALING }
    }

    // The cards landed: a pack tapped during the wait tears now, with no second tap.
    LaunchedEffect(pack.note, tearQueued) { if (pack.note != LOADING && tearQueued) { tearQueued = false; tear() } }

    fun swipe(step: Int) {
        val nx = focus + step
        if (nx !in 0 until n) return
        if (focus in revealed && !Motion.still) flung = pack.pulls[focus] to step
        show(nx); slide = if (step > 0) slide.coerceAtLeast(0) + 1 else slide.coerceAtMost(0) - 1
    }

    fun revealAll() {
        if (charging != null) return
        var best = -1; var at = -1
        pack.pulls.forEachIndexed { j, p -> if (j !in revealed) { if (p.level > best) { best = p.level; at = j }; reveal(j, silent = true) } }
        if (at >= 0) { focus = at; feel(FEELS[best]); PackSfx.play(REVEAL_SOUND[best]); momentLevel = best; moment++; flipping++ } else focus = n / 2
    }

    val currentNext by androidx.compose.runtime.rememberUpdatedState(onNext)
    fun next() {
        val ask = currentNext ?: return
        if (busy) return
        busy = true
        scope.launch {
            val nx = try {
                ask()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                status = e.message?.takeIf { it.isNotBlank() } ?: "Could not open the next pack."
                if (DualScreen.active) android.widget.Toast.makeText(context, status, android.widget.Toast.LENGTH_LONG).show()
                return@launch
            } finally { busy = false }
            if (nx == null || nx.pulls.isEmpty()) {
                status = "No more packs to open."
                if (DualScreen.active) android.widget.Toast.makeText(context, status, android.widget.Toast.LENGTH_LONG).show()
                return@launch
            }
            // Keep the current hand intact if opening the next pack fails.
            if (allOpen && pack.shop == null && !Motion.still) {
                barPack = pack; badgeFrom = Fly.landed(PACK_MARK)
                pack.pulls.zip(slots.rects).take(Fly.MAX).forEachIndexed { i, (p, r) -> Fly.send(r, PACK_MARK, i * Fly.GAP_MS) { m -> PullFace(p, m) } }
            }
            Feel.cancel(context)
            pack = nx; revealed.clear(); focus = 0; charging = null; status = ""; stage = PackStage.SEALED; tiltHint = false
        }
    }

    // Close (X, B, back): a real pack's cards fly into the Trunk tab once the pack screen has gone (app.js econLand); no tab, no flight.
    fun close() {
        Feel.cancel(context)
        if (stage == PackStage.DEALT && pack.shop == null && !Motion.still) pack.pulls.zip(slots.rects).take(Fly.MAX).forEachIndexed { i, (p, r) -> Fly.send(r, "trunk", 160 + i * Fly.GAP_MS) { m -> PullFace(p, m) } }
        onClose()
    }

    // Controller: the pack owns the pad (opaque). X = the button under the cards (Reveal all, then Open the next pack); B closes.
    val dealt = stage == PackStage.DEALING || stage == PackStage.DEALT
    // Sifting (Randall 9 Nov: "use my D-pad or whatever to go left and right of the cards… or use my finger"): d-pad left/right
    // on the card or the hand, LB/RB from anywhere, the right stick sideways (held, it keeps flicking), LT/RT to the next face-down card.
    fun nextHidden(d: Int) {
        var j = focus + d
        while (j in 0 until n && j in revealed) j += d
        if (j in 0 until n) { show(j); slide = if (d > 0) slide.coerceAtLeast(0) + 1 else slide.coerceAtMost(0) - 1 } else swipe(if (d < 0) -focus else n - 1 - focus)
    }
    PadScreen(remember(dealt, allOpen, busy, pack, onNext != null) { PadActs(b = "Close", opaque = true, x = when {
        !dealt -> null
        !allOpen -> PadAct("Reveal all") { revealAll() }
        onNext != null -> PadAct(if (busy) "Opening…" else if (pack.shop != null) "Open a new pack" else "Open the next pack") { next() }
        else -> null },
        tabs = if (dealt) { d -> swipe(d) } else null, tabsLabel = "Cards",
        page = if (dealt && !allOpen) { d -> nextHidden(d) } else if (dealt) { d -> swipe(if (d < 0) -focus else n - 1 - focus) } else null,
        pageLabel = if (allOpen) "Ends" else "Face down") })
    // The bottom screen of a handheld: the pack as a binder page, every card in its pocket (face down until turned), the one in
    // focus ringed in gold; a tap on a pocket brings that card up top. Reveal all / the next pack sit under it.
    BottomScreen {
        androidx.compose.runtime.CompositionLocalProvider(LocalPackResult provides pack, LocalPackGold provides pack.look?.let { pack.game.gold }) {
            PackBinderCase(pack, revealed, focus, dealt, allOpen, busy, onShow = { i -> if (dealt) { val d = i - focus; if (d != 0) { show(i); slide = if (d > 0) slide.coerceAtLeast(0) + 1 else slide.coerceAtMost(0) - 1 } } },
                onRevealAll = ::revealAll, onNext = if (onNext != null) ::next else null,
                bar = if (allOpen && pack.shop == null) ({ PackFinishBar(pack.pulls.size, pack.bits, 0) }) else null)
        }
    }
    val cardFocus = remember { androidx.compose.ui.focus.FocusRequester() }
    val padOn by Pad.connected.collectAsState()
    LaunchedEffect(stage == PackStage.DEALT, stage == PackStage.SEALED, pack, padOn) {
        if ((stage == PackStage.DEALT || stage == PackStage.SEALED) && padOn) { androidx.compose.runtime.withFrameNanos { }; androidx.compose.runtime.withFrameNanos { }; runCatching { cardFocus.requestFocus() } }
    }
    DisposableEffect(dealt, inspecting == null) {
        PadCursor.sideStep = if (dealt && inspecting == null) ({ d -> swipe(d) }) else null
        onDispose { PadCursor.sideStep = null }
    }

    // Back closes the topmost layer: the card being inspected first, then the pack. The predictive gesture
    // shrinks the pack under the finger, so the Play home shows through before it lets go.
    BackHandler(enabled = inspecting != null) { inspecting = null }
    PredictiveBackHandler(enabled = inspecting == null) { progress ->
        try { progress.collect { backPull = it.progress }; close() } catch (e: CancellationException) { backPull = 0f; throw e }
    }

    androidx.compose.runtime.CompositionLocalProvider(LocalPackResult provides pack, LocalPackGold provides pack.look?.let { pack.game.gold }, LocalPackCardFocus provides cardFocus) {
    val gold = packGold()
    Box(Modifier.fillMaxSize().graphicsLayer { val k = 1f - .1f * backPull; scaleX = k; scaleY = k; alpha = 1f - .35f * backPull; shape = RoundedCornerShape((26 * backPull).dp); clip = backPull > 0f }
        // The backdrop only swallows taps; the controller's focus skips it.
        .background(Color(0xE605060B)).focusProperties { canFocus = false }.clickable(remember { MutableInteractionSource() }, null) {}
        // The ring never leaves the pack for the screen behind it.
        .trapFocus().focusGroup()) {
        // .pack-dialog on a phone: width 100 % - 20 px, max-height 100dvh - 16 px, radius 20, border var(--line),
        // radial-gradient(120% 70% at 50% 0%, gold 9 % into the background, background 60 %), padding 14 12 16.
        val panel = RoundedCornerShape(20.dp)
        Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(horizontal = 10.dp, vertical = 8.dp)
            .clip(panel).background(Site.Bg).drawBehind {
                val mix = lerp(Site.Bg, gold, .09f)
                scale(1f, (size.height * .7f) / (size.width * 1.2f), pivot = Offset(size.width / 2, 0f)) {
                    drawRect(Brush.radialGradient(0f to mix, .6f to Site.Bg, center = Offset(size.width / 2, 0f), radius = size.width * 1.2f),
                        topLeft = Offset(0f, 0f), size = Size(size.width, size.height * (size.width * 1.2f) / (size.height * .7f)))
                }
            }.border(1.dp, Site.Line, panel).padding(start = 12.dp, end = 12.dp, top = 14.dp, bottom = 16.dp)) {
            // .pack-header: the set's emblem (30 px, inverted to white for Magic) and its name as a plain bold h2 on one line,
            // then sound, tilt and close. The explanation line (.pack-explanation) is visually hidden on the site.
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.zIndex(3f).layout { m, c ->
                // margin: -6px -10px 0 0 — it reaches 10 px further right and sits 6 px higher.
                val r = 10.dp.roundToPx(); val up = 6.dp.roundToPx()
                val pl = m.measure(c.copy(minWidth = c.minWidth + r, maxWidth = c.maxWidth + r))
                layout(c.maxWidth, (pl.height - up).coerceAtLeast(0)) { pl.place(0, -up) } }) {
                Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    // setEmblems: Magic's set symbol in white; Pokémon's set symbol (invert + hue-rotate 180°); none for Yu-Gi-Oh!.
                    val look = pack.look
                    if (look == null) SetIcon(pack.set, Modifier.size(30.dp), tint = Color.White)
                    else if (look.emblems.isNotEmpty()) PkSymbol(look.emblems, 30.dp)
                    Text(pack.name, Modifier.weight(1f).semantics { contentDescription = if (pack.note == LOADING) "${pack.name}. Opening…" else "${pack.name}. ${pack.note}" }, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, lineHeight = 20.sp, letterSpacing = .01.em, color = Site.Text))
                }
                RoundTool(if (sound) "Mute pack sounds" else "Turn pack sounds on", pressed = !sound, onClick = { PackSfx.toggle(context); sound = PackSfx.on; if (sound) PackSfx.play("PACK-014", .5f) }) { SoundGlyph(sound) }
                RoundTool(if (tiltOn) "Tilt on" else "Tilt off", pressed = tiltOn, hint = tiltHint && !tiltOn, onClick = { PackSfx.toggleTilt(context); tiltOn = PackSfx.tilt; tiltHint = false }) { TiltGlyph(tiltOn) }
                RoundTool("Close pack", onClick = { close() }) { CloseGlyph() }
            }
            // The finish bar: this pack's once every card is up; after "Open the next pack", the last pack's until its row has landed.
            val inFlight = (Fly.pending[PACK_MARK] ?: 0) > 0
            val barOf = if (allOpen && pack.shop == null) pack else barPack?.takeIf { inFlight }
            val bar: (@Composable () -> Unit)? = barOf?.let { b -> { PackFinishBar(b.pulls.size, b.bits, if (b === barPack) Fly.landed(PACK_MARK) - badgeFrom else 0) } }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                if ((stage == PackStage.SEALED || stage == PackStage.TEARING) && bar != null) Box(Modifier.align(Alignment.BottomCenter).padding(bottom = 4.dp).zIndex(5f)) { bar() }
                if (stage == PackStage.SEALED || stage == PackStage.TEARING) Sealed(pack, stage == PackStage.TEARING, ::tear, loading = pack.note == LOADING, eager = tearQueued, drift = drift, tiltOn = tiltOn)
                else Dealt(pack, stage, revealed, focus, charging, moment, momentLevel, flipping, slide, flung, allOpen, tiltOn && inspecting == null,
                    onLanded = { if (stage == PackStage.DEALING) stage = PackStage.DEALT },
                    onDealt = { i, best -> if (best) { feel("pack-rumble"); PackSfx.play("PACK-019", .7f); PackSfx.play("PACK-005", .55f, .94f) } else { PackSfx.play("PACK-005", .55f, 1f + i * .02f); feel("pack-deal") } },
                    onShow = { i, touch -> show(i, touch) },
                    onReveal = { reveal(it) },
                    onFocusTap = { if (focus in revealed) { if (onInspect != null) onInspect(focus, pack.pulls[focus]) else inspecting = pack.pulls[focus] } else reveal(focus) },
                    onHold = { i -> if (i in revealed) { feel("pack-land"); if (onInspect != null) onInspect(i, pack.pulls[i]) else inspecting = pack.pulls[i] } },
                    onShop = { shopAsk = true },
                    onWish = if (onWishlist == null) null else ({ if (!wishing && !wished) { wishing = true; scope.launch {
                        val ok = runCatching { onWishlist() }.getOrDefault(false)
                        wishing = false; if (ok) { wished = true; status = "Saved to your wishlist." } else status = "Could not complete this action. Please try again." } } }),
                    wished = wished, wishing = wishing,
                    onSwipe = ::swipe,
                    onFlungDone = { flung = null },
                    onRevealAll = ::revealAll,
                    onNext = if (onNext != null) ::next else null, busy = busy, drift = { drift.value }, slots = slots, bar = bar)
            }
            // Once the finish bar is up, the plain "n of n revealed" would repeat it; God pack, Collector, errors and the end stay.
            val shownStatus = if (allOpen && pack.shop == null && status.endsWith("revealed")) "" else status
            if (!DualScreen.active) Text(shownStatus, Modifier.fillMaxWidth().heightIn(min = 16.dp).padding(top = 2.dp), style = TextStyle(fontFamily = Site.Body.fontFamily, fontSize = 11.5.sp, lineHeight = 17.sp, color = gold, textAlign = TextAlign.Center))
        }
        // buy.js buyOnTcgplayer: the pack's list goes to the clipboard, then the ask: Open TCGplayer (Mass Entry) or Done.
        if (shopAsk) pack.shop?.let { sh ->
            val copied = remember { runCatching { (context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager)
                .setPrimaryClip(android.content.ClipData.newPlainText("Shopping list", sh.lines.joinToString("\n"))); true }.getOrDefault(false) }
            RuleConfirm(if (copied) sh.text else sh.failText, sh.ok, title = if (copied) sh.title else sh.failTitle, cancel = sh.cancel, onCancel = { shopAsk = false },
                onAction = { shopAsk = false; runCatching { context.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(sh.url))) } })
        }
        // pack-preview.js inspect(): a revealed card opens the Play card view over the pack (onDetails); closing it brings the pack back.
        inspecting?.let { p ->
            val playState by dev.cardstashy.nativeplay.play.Progress.state.collectAsState()
            // Two screens: the card's page opens on the bottom screen and the big card stays on top (Randall 9 Nov: the page
            // covered the stage). B still closes it.
            val sheet = @Composable { CardSheet(CardPick(p.name, "", p.id.ifBlank { null }, if (p.foil) "foil" else "nonfoil"), playState,
                CardSheetActions(toast = { m -> android.widget.Toast.makeText(context, m, android.widget.Toast.LENGTH_SHORT).show() },
                    // Randall 7 Nov: the set row and "Its pack at the Merchant" did nothing from a pack (the Shop's set page was under the pack).
                    set = { c -> inspecting = null; onClose(); (onSet ?: shopSet)?.invoke(c) }, merchant = { c, _ -> inspecting = null; onClose(); (onSet ?: shopSet)?.invoke(c) }),
                onClose = { inspecting = null }) }
            sheet()
        }
    }
    }
}

/**
 * Controller for a gesture-only control (drag, tap, long press in pointerInput): a focus stop with the gold ring, A (d-pad centre
 * or Enter) runs [onA], and d-pad left/right runs [step] when given. Touch is untouched: this adds no pointer handling.
 */
/** The big card's focus stop, so a controller's ring lands on it the moment the cards are dealt (d-pad sifts from there). */
private val LocalPackCardFocus = androidx.compose.runtime.staticCompositionLocalOf<androidx.compose.ui.focus.FocusRequester?> { null }

@Composable
private fun Modifier.packPad(acts: PadActs, onA: () -> Unit, step: ((Int) -> Unit)? = null): Modifier {
    val source = remember { MutableInteractionSource() }
    val a = androidx.compose.runtime.rememberUpdatedState(onA); val st = androidx.compose.runtime.rememberUpdatedState(step)
    return onKeyEvent { e ->
        val k = e.nativeKeyEvent.keyCode
        val s = st.value
        when {
            k == android.view.KeyEvent.KEYCODE_DPAD_CENTER || k == android.view.KeyEvent.KEYCODE_ENTER || k == android.view.KeyEvent.KEYCODE_NUMPAD_ENTER -> { if (e.type == KeyEventType.KeyUp) a.value(); true }
            s != null && (k == android.view.KeyEvent.KEYCODE_DPAD_LEFT || k == android.view.KeyEvent.KEYCODE_DPAD_RIGHT) -> {
                if (e.type == KeyEventType.KeyDown) s(if (k == android.view.KeyEvent.KEYCODE_DPAD_LEFT) -1 else 1); true }
            else -> false
        }
    }.indication(source, dev.cardstashy.nativeplay.ui.PadFocus.Ring).padActs(acts).focusable(interactionSource = source)
}

@Composable
private fun RoundTool(label: String, pressed: Boolean = false, hint: Boolean = false, onClick: () -> Unit, glyph: @Composable () -> Unit) {
    val pulse = if (hint && !Motion.still) rememberInfiniteTransition(label = "hint").animateFloat(.35f, 1f, infiniteRepeatable(tween(1200), RepeatMode.Reverse), label = "h") else null
    val gold = packGold()
    Box(Modifier.size(44.dp).drawBehind { drawGlow(gold, (pulse?.value ?: 0f) * .6f, .1f, .1f, .5f, 10.dp) }.clip(CircleShape).background(Color.White.copy(alpha = .04f))
        .border(1.dp, if (hint) Color(0x99E8B95B) else Color.White.copy(alpha = .14f), CircleShape)
        .clickable(onClick = onClick).semantics { contentDescription = label }, contentAlignment = Alignment.Center) { glyph() }
}

private val GlyphInk = Color(0xFFD9DDE6)

@Composable private fun CloseGlyph() = Canvas(Modifier.size(15.dp)) {
    val w = 1.8.dp.toPx()
    drawLine(GlyphInk, Offset(0f, 0f), Offset(size.width, size.height), w, StrokeCap.Round); drawLine(GlyphInk, Offset(size.width, 0f), Offset(0f, size.height), w, StrokeCap.Round)
}

@Composable private fun SoundGlyph(on: Boolean) = Canvas(Modifier.size(19.dp)) {
    val u = size.width / 24f
    val body = Path().apply { moveTo(4 * u, 9 * u); lineTo(8 * u, 9 * u); lineTo(13 * u, 5 * u); lineTo(13 * u, 19 * u); lineTo(8 * u, 15 * u); lineTo(4 * u, 15 * u); close() }
    drawPath(body, GlyphInk, style = Stroke(1.7f * u, join = androidx.compose.ui.graphics.StrokeJoin.Round))
    val st = Stroke(1.7f * u, cap = StrokeCap.Round)
    if (on) { drawArc(GlyphInk, -45f, 90f, false, Offset(10 * u, 8 * u), Size(8 * u, 8 * u), style = st); drawArc(GlyphInk, -50f, 100f, false, Offset(8.5f * u, 4.5f * u), Size(13 * u, 15 * u), style = st) }
    else { drawLine(GlyphInk, Offset(16 * u, 9 * u), Offset(22 * u, 15 * u), st.width, StrokeCap.Round); drawLine(GlyphInk, Offset(22 * u, 9 * u), Offset(16 * u, 15 * u), st.width, StrokeCap.Round) }
}

/** The site's tilt glyph: a phone leaning, with two motion arcs; struck through when tilt is off. */
@Composable private fun TiltGlyph(on: Boolean) { val gold = packGold(); Canvas(Modifier.size(20.dp)) {
    val u = size.width / 24f
    val ink = if (on) gold else GlyphInk
    val st = Stroke(1.8f * u, cap = StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round)
    rotate(-18f, Offset(12 * u, 10 * u)) { drawRoundRect(ink, Offset(8 * u, 3 * u), Size(8 * u, 14 * u), CornerRadius(2 * u), style = st) }
    drawArc(ink, 90f, 70f, false, Offset(3 * u - 9 * u, 15 * u - 9 * u + 0f), Size(18 * u, 18 * u), style = st)
    drawArc(ink, -90f, 70f, false, Offset(21 * u - 9 * u, 9 * u - 9 * u), Size(18 * u, 18 * u), style = st)
    if (!on) drawLine(ink, Offset(4 * u, 4 * u), Offset(20 * u, 20 * u), st.width, StrokeCap.Round)
} }

// ---------------------------------------------------------------- sealed

/** The wrapper's size in the pack's body (.pack-wrapper: min(56vw, 250 px) wide at 400:734, never taller than the room). */
private fun packHeight(w: Dp, h: Dp) = minOf(w * .56f * (734f / 400f), 250.dp * (734f / 400f), h - 40.dp)

/** The pack as drawn: the site's wrapper width, at the painted wrapper's own shape, so the seam, the strip and the torn ghost all sit on the picture.
 *  A set with template art is the template's 2:3 (sets-ui.css .pack-wrapper.pack-tpl). */
private fun packSize(set: String, w: Dp, h: Dp, template: Boolean = false, sim: Boolean = false, vw: Dp = w, vh: Dp = h): Pair<Dp, Dp> {
    if (sim) {
        // The simulator as sets-ui.css sizes it today: .pack-wrapper's height is min(56vw · 734/400, 250px · 734/400, 100dvh − 180px)
        // and its width follows its shape (the template's 2:3, a painted wrapper's own, the product photo's 400:734).
        val ph = minOf(vw * .56f * (734f / 400f), 250.dp * (734f / 400f), vh - 180.dp, h - 24.dp)
        val aspect = if (template) 2f / 3f else wrapperFor(set)?.second?.aspect ?: (400f / 734f)
        return ph * aspect to ph
    }
    val pw = packHeight(w, h) * (400f / 734f); val aspect = if (template) 2f / 3f else wrapperFor(set)?.second?.aspect ?: (5f / 8.2f)
    return pw to pw / aspect
}

/** The 3D pack's box: as tall as the pack the site draws for a product photo (its height rule), as wide as the set's real wrapper. */
private fun pack3dSize(skin: PackSkin, w: Dp, h: Dp, sim: Boolean, vw: Dp, vh: Dp): Pair<Dp, Dp> {
    val ph = if (sim) minOf(vw * .56f * (734f / 400f), 250.dp * (734f / 400f), vh - 180.dp, h - 24.dp) else packHeight(w, h)
    // A wrapper photo wider than it is tall never runs past the screen's sides: the width caps and the height follows.
    val pw = minOf(ph * skin.aspect, w - 24.dp)
    return pw to pw / skin.aspect
}

@Composable
private fun Sealed(pack: PackResult, tearing: Boolean, onTear: () -> Unit, loading: Boolean = false, eager: Boolean = false,
                   drift: Animatable<Offset, AnimationVector2D>? = null, tiltOn: Boolean = false) {
    val ctx = LocalContext.current
    // Every Magic set the app carries a real wrapper photo for opens as the 3D pack (Randall 15 Nov); the rest keep the 2D pack.
    val load = if (pack.look == null) rememberPackSkinLoad(pack.set) else PackSkinLoad.None
    val skin = load.skin
    val template = (skin != null || load.waiting || remember(pack.set) { pack.look?.template != null || PackTemplate.art(ctx, pack.set) != null }) && drift != null
    // The template pack's parallax (pack-preview.js): a finger over the screen, placed against the pack, or the phone's tilt when
    // pack tilt is on, eased over 120 ms (.pack-tpl-art transition .12s linear). Reduce motion: still. A lifted finger leaves the
    // art where it was unless the tilt takes over again, as on the site.
    var touch by remember { mutableStateOf<Offset?>(null) }
    val vw = androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp.dp; val vh = androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp.dp
    val phone = if (template && tiltOn && !Motion.still) rememberTilt() else null
    if (template && drift != null) LaunchedEffect(phone) {
        snapshotFlow {
            val t = touch; val p = phone?.value
            when { Motion.still -> Offset.Zero; t != null -> t; p != null && p.live -> Offset(p.x, p.y); else -> drift.targetValue }
        }.collectLatest { drift.animateTo(it, tween(120, easing = LinearEasing)) }
    }
    BoxWithConstraints(Modifier.fillMaxSize().pointerInput(template, phone) {
        if (!template) return@pointerInput
        awaitEachGesture {
            while (true) {
                val c = awaitPointerEvent(PointerEventPass.Initial).changes.firstOrNull() ?: break
                if (!c.pressed) { if (phone?.value?.live == true) touch = null; break }
                val (pw, ph) = if (skin != null) pack3dSize(skin, size.width.toDp(), size.height.toDp(), pack.shop != null, vw, vh) else packSize(pack.set, size.width.toDp(), size.height.toDp(), true, pack.shop != null, vw, vh)
                val wpx = pw.toPx(); val hpx = ph.toPx()
                touch = Offset(((c.position.x - (size.width - wpx) / 2f) / wpx * 2f - 1f).coerceIn(-1f, 1f), ((c.position.y - (size.height - hpx) / 2f) / hpx * 2f - 1f).coerceIn(-1f, 1f))
            }
        }
    }, contentAlignment = Alignment.Center) {
    val (w, h) = if (skin != null) pack3dSize(skin, maxWidth, maxHeight, pack.shop != null, vw, vh) else packSize(pack.set, maxWidth, maxHeight, template, pack.shop != null, vw, vh)
    // While the server rolls the pack: a gold aura breathes around it, embers rise and it trembles, harder once tapped.
    // All four are read only while drawing, so the pack is not built again on each frame of the wait.
    val powerLoop = if (!loading || Motion.still) null else rememberInfiniteTransition(label = "power").animateFloat(0f, 1f, infiniteRepeatable(tween(if (eager) 420 else 900, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "p")
    val emberLoop = if (!loading || Motion.still) null else rememberInfiniteTransition(label = "ember").animateFloat(0f, 1f, infiniteRepeatable(tween(1600, easing = LinearEasing)), label = "e")
    val spinLoop = if (!loading || Motion.still) null else rememberInfiniteTransition(label = "spin").animateFloat(0f, 1f, infiniteRepeatable(tween(9000, easing = LinearEasing)), label = "r")
    val ringLoop = if (!loading || Motion.still) null else rememberInfiniteTransition(label = "ring").animateFloat(0f, 1f, infiniteRepeatable(tween(if (eager) 520 else 1100, easing = LinearEasing)), label = "w")
    fun power() = powerLoop?.value ?: if (loading) .6f else 0f
    // Lightning re-strikes every 70 ms, so the arcs crackle instead of sliding.
    var strike by remember { mutableIntStateOf(7) }
    if (loading && !Motion.still) LaunchedEffect(Unit) { while (true) { delay(70); strike++ } }
    if (loading) Canvas(Modifier.fillMaxSize()) {
        val c = center; val pw = w.toPx(); val ph = h.toPx(); val reach = max(size.width, size.height) * .75f
        val gold = Color(0xFFFFD27A); val hot = Color(0xFFFFF4D6)
        val ember = emberLoop?.value ?: .35f; val spin = spinLoop?.value ?: .1f; val ring = ringLoop?.value ?: .45f
        val surge = power() * (if (eager) 1.4f else 1f)
        // God rays: sixteen gold wedges turning slowly behind the pack.
        rotate(spin * 360f, c) {
            for (i in 0 until 16) {
                val a = (i / 16f) * 2f * PI.toFloat(); val wdg = .07f + .03f * (i % 3)
                val path = Path().apply {
                    moveTo(c.x, c.y)
                    lineTo(c.x + reach * cos(a - wdg), c.y + reach * sin(a - wdg))
                    lineTo(c.x + reach * cos(a + wdg), c.y + reach * sin(a + wdg)); close()
                }
                drawPath(path, Brush.radialGradient(listOf(gold.copy(alpha = .08f + .13f * surge), Color.Transparent), c, reach))
            }
        }
        // Shockwave: a gold ring bursting out of the pack, again and again.
        val rr = ph * .55f + reach * .6f * ring
        drawCircle(gold.copy(alpha = (1f - ring) * (.35f + .3f * surge)), rr, c, style = Stroke((6f - 4f * ring) * density))
        // Embers spiral in from the edges: the pack is drawing the light into itself.
        for (i in 0 until 28) {
            val p = 1f - ((ember + i / 28f) % 1f)
            val a = i * 2.39996f + p * 2.2f; val d = (pw * .62f) + reach * .5f * p
            val r = (1.6f + (i % 3)) * density * (.5f + p)
            drawCircle(gold.copy(alpha = (1f - p) * .9f + .1f), r, Offset(c.x + d * cos(a), c.y + d * sin(a)))
        }
        // Lightning: jagged gold-white arcs leaping off the pack's edges.
        val rnd = java.util.Random(strike * 7919L)
        repeat(if (eager) 5 else 3) {
            val side = rnd.nextInt(4); val f = rnd.nextFloat()
            val start = when (side) { 0 -> Offset(c.x - pw / 2 + pw * f, c.y - ph / 2); 1 -> Offset(c.x + pw / 2, c.y - ph / 2 + ph * f)
                2 -> Offset(c.x - pw / 2 + pw * f, c.y + ph / 2); else -> Offset(c.x - pw / 2, c.y - ph / 2 + ph * f) }
            val out = when (side) { 0 -> Offset(0f, -1f); 1 -> Offset(1f, 0f); 2 -> Offset(0f, 1f); else -> Offset(-1f, 0f) }
            val len = (40f + rnd.nextFloat() * 70f) * density * (.8f + .5f * surge)
            val bolt = Path().apply { moveTo(start.x, start.y)
                for (k in 1..7) { val s2 = len * k / 7f; val j2 = (rnd.nextFloat() - .5f) * 26f * density
                    lineTo(start.x + out.x * s2 + out.y * j2, start.y + out.y * s2 + out.x * j2) } }
            drawPath(bolt, gold.copy(alpha = .45f), style = Stroke(6f * density, cap = StrokeCap.Round))
            drawPath(bolt, hot, style = Stroke(1.6f * density, cap = StrokeCap.Round))
        }
    }
    // Read only while drawing (not here), so the breathing pack does not rebuild the screen every frame.
    val floatAnim = if (Motion.still) remember { mutableStateOf(0f) } else rememberInfiniteTransition(label = "float").animateFloat(0f, 1f, infiniteRepeatable(tween(2250, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "f")
    // .tearing .pack-body swaps pack-float for pack-rip-jolt: the float eases out over 150 ms, so the tap does not snap the pack.
    val floatMix = animateFloatAsState(if (tearing) 0f else 1f, if (Motion.still) tween(0) else tween(150), label = "floatMix")
    fun float() = floatAnim.value * floatMix.value
    val jolt = remember { Animatable(0f) }; val slice = remember { Animatable(0f) }; val flash = remember { Animatable(0f) }; val strip = remember { Animatable(0f) }
    LaunchedEffect(tearing) {
        if (!tearing || Motion.still) return@LaunchedEffect
        // foil-fx.css (it overrides sets-ui.css): pack-slice .34 s; pack-flash .5 s from .3 s; the top crimp's
        // pack-strip .42 s from .3 s; pack-rip-jolt .44 s. The pack stays put; the cards fly out of its top after.
        launch { slice.animateTo(1f, tween(340, easing = CubicBezierEasing(.6f, 0f, .4f, 1f))) }
        // The 3D strip rips after a 100 ms beat, and is off before the deal (the stage moves on at 440 ms).
        launch { delay(if (skin != null) 100 else 300); strip.animateTo(1f, tween(if (skin != null) 330 else 420, easing = CubicBezierEasing(.3f, .6f, .4f, 1f))) }
        launch { delay(300); flash.animateTo(1f, tween(500, easing = CubicBezierEasing(0f, 0f, .58f, 1f))) }
        jolt.animateTo(1f, tween(440, easing = CubicBezierEasing(.4f, 0f, .2f, 1f)))
    }
    // pack-rip-jolt: still to 62 %, up 7 px and 1.035 at 78 %, back by 100 %.
    val j = jolt.value.let { if (it <= .62f) 0f else if (it <= .78f) (it - .62f) / .16f else 1f - (it - .78f) / .22f }
    Box(Modifier.width(w).height(h).graphicsLayer {
        // pack-float: up 8 px with a little turn.
        cameraDistance = 12f * density
        val fl = float()
        translationY = -8.dp.toPx() * fl - 7.dp.toPx() * j
        // The 3D pack turns itself (below); the flat pack turns as a picture.
        if (skin == null) { rotationY = -6f * fl; rotationX = 3f * fl }
        val power = power(); val k = 1f + .035f * j + .02f * power * (if (eager) 1.5f else 1f); scaleX = k; scaleY = k
        if (loading && !Motion.still) rotationZ = (if (eager) 1.6f else .7f) * kotlin.math.sin(power * 6.283f * 3f)
    }.drawBehind { if (loading) { val power = power(); drawGlow(Color(0xFFE8B95B), .25f + .4f * power * (if (eager) 1.4f else 1f), .08f + .05f * power, .06f + .04f * power, .08f, 36.dp) } }
        .glow(Color.Black, .6f, .02f, .03f, .04f, 30.dp)
        // A controller's ring starts on the pack, so A tears it (not whatever sits behind the pack).
        .then(LocalPackCardFocus.current?.let { Modifier.focusRequester(it) } ?: Modifier)
        .clickable(remember { MutableInteractionSource() }, dev.cardstashy.nativeplay.ui.PadFocus.Ring, onClick = onTear).semantics { contentDescription = "Open the ${pack.name} pack" }) {
        // The 3D pack in the set's real wrapper: the finger or the phone's tilt turns it, it breathes a little on its own, and the
        // strip above the seam rips off as the tear plays. Without a real wrapper: the set's art under Randall's template, else the wrapper.
        // While a real wrapper is still loading (a first open), the box stays empty for those few frames: never the 2D pack, then a swap.
        val tpl = if (load.waiting) true else if (pack.look == null && FlatPackPhoto(pack.set, Modifier.fillMaxSize())) true else if (skin != null) { Pack3DView(skin, Modifier.fillMaxSize()) { val d = drift?.value ?: Offset.Zero; val fl = float()
            PackPose(yaw = -.10f * fl + d.x * .5f, pitch = .05f * fl - d.y * .22f, tear = strip.value, side = 1f) }; true } else if (BoosterPhotos.Draw(BoosterPhotos.of(pack), Modifier.fillMaxSize())) true else TemplatePack(pack.set, pack.name, { drift?.value ?: Offset.Zero }, Modifier.fillMaxSize(), brand = pack.shop != null, override = pack.look?.template?.let { PackTemplate.Art("", it.art, it.x, it.y) }) { Booster(pack.set, pack.name, Modifier.fillMaxSize(), fill = true, brand = pack.shop != null, template = false) }
        // .pack-tpl .pack-crimp, .pack-tpl .pack-sheen { display: none }: the template pack has neither.
        if (!tpl && !Motion.still && !tearing) {
            // pack-sheen-move: a soft rainbow band sweeping across every 3.2 s.
            val sweep = rememberInfiniteTransition(label = "sheen").animateFloat(1.2f, -.2f, infiniteRepeatable(tween(3200, easing = FastOutSlowInEasing)), label = "s")
            Box(Modifier.fillMaxSize().drawWithContent {
                val cx = size.width * sweep.value; val half = size.width * .5f
                drawRect(Brush.linearGradient(listOf(Color.Transparent, Color.White.copy(alpha = .25f), Color(0x339FE3FF), Color(0x33FFD0F2), Color.Transparent), Offset(cx - half, 0f), Offset(cx + half, size.height * .2f)), blendMode = BlendMode.Screen)
            })
        }
        // .pack-crimp.top: the 9 % crimp band (fine white ribs), which tears off: translate(30 %, -180 %) rotate(-14°) and fades.
        if (tearing && !tpl) Canvas(Modifier.fillMaxWidth().height(h * .09f).graphicsLayer {
            val s = strip.value; translationX = size.width * .3f * s; translationY = -size.height * 1.8f * s; rotationZ = -14f * s; alpha = 1f - s
        }) {
            val step = 5.dp.toPx(); val rib = 2.dp.toPx(); var x = 0f
            while (x < size.width) { drawRect(Felt.Track, Offset(x, 0f), Size(rib, size.height), blendMode = BlendMode.Overlay); x += step }
        }
        // .pack-slice: a glowing pink-white-cyan seam at 8.5 %, growing from the left, held once across.
        if (tearing && slice.value > 0f) Canvas(Modifier.fillMaxSize()) {
            val y = size.height * .085f; val t = 3.dp.toPx(); val wv = size.width * slice.value
            val seam = Brush.horizontalGradient(0f to Color(0xFFFF5FD2), .55f to Color.White, 1f to Color(0xFF9FF0FF), startX = 0f, endX = size.width)
            // box-shadow 0 0 10px 2px #ff7ad9, 0 0 22px 6px #ffffff88 (blur radius r ≈ sigma 2·r/2, as glow() does).
            drawIntoCanvas { c -> for ((col, blur, spread) in listOf(Triple(Color.White.copy(alpha = .533f), 22.dp.toPx(), 6.dp.toPx()), Triple(Color(0xFFFF7AD9), 10.dp.toPx(), 2.dp.toPx()))) {
                val pt = Paint().asFrameworkPaint().apply { isAntiAlias = true; color = col.toArgb(); maskFilter = BlurMaskFilter(blur / 2f, BlurMaskFilter.Blur.NORMAL) }
                c.nativeCanvas.drawRoundRect(-spread, y - spread, wv + spread, y + t + spread, t + spread, t + spread, pt) } }
            drawRoundRect(seam, Offset(0f, y), Size(wv, t), CornerRadius(t))
        }
        // pack-flash: light bursts out of the opened top (radial at 50 % 20 %, 30 % past every edge).
        val f = flash.value
        val fa = if (f < .3f) f / .3f else 1f - (f - .3f) / .7f
        if (fa > 0f) Canvas(Modifier.fillMaxSize().graphicsLayer { scaleX = 1.6f; scaleY = 1.6f; alpha = fa }) {
            // Sized by the pack's width, so the light is gone before the box's sides (a tall pack showed it as a hard-edged grey slab).
            drawRect(Brush.radialGradient(0f to Color.White, .22f to Color.White.copy(alpha = .533f), .6f to Color.Transparent, center = Offset(size.width / 2, size.height * .2f), radius = size.width * .8f))
        }
    }
}
}

// ---------------------------------------------------------------- dealt

@Composable
private fun Dealt(pack: PackResult, stage: PackStage, revealed: List<Int>, focus: Int, charging: Int?, moment: Int, momentLevel: Int, flipping: Int, slide: Int,
                  flung: Pair<Pull, Int>?, allOpen: Boolean, tilt: Boolean,
                  onLanded: () -> Unit, onDealt: (Int, Boolean) -> Unit, onShow: (Int, Boolean) -> Unit, onReveal: (Int) -> Unit, onFocusTap: () -> Unit,
                  onHold: (Int) -> Unit, onSwipe: (Int) -> Unit, onFlungDone: () -> Unit, onRevealAll: () -> Unit, onNext: (() -> Unit)?, busy: Boolean, drift: () -> Offset = { Offset.Zero }, onShop: () -> Unit = {},
                  onWish: (() -> Unit)? = null, wished: Boolean = false, wishing: Boolean = false,
                  slots: PackSlots = PackSlots(), bar: (@Composable () -> Unit)? = null) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val n = pack.pulls.size
    val bodyW = maxWidth; val bodyH = maxHeight
    val density = LocalDensity.current
    // A wide, short screen (a handheld like the AYN Portal, a phone on its side): the big card takes the full height on the left,
    // the hand and the buttons sit beside it, instead of stacking all three and leaving the card a thumbnail (Randall 7 Nov).
    val side = maxWidth > maxHeight * 1.45f && maxHeight < 560.dp
    val handW = if (side) minOf(maxWidth * .52f * .19f, 112.dp, maxHeight * .24f) else minOf(maxWidth * .19f, 112.dp, maxHeight * .14f)
    val handH = handW * (88f / 63f) * 1.22f + 16.dp
    // The deal: each card leaves the pack in turn (gap ms apart, a 640 ms flight); a tap anywhere lands them all.
    val gap = min(85, 1100 / max(1, n)); val fly = 640
    val total = (n - 1) * gap + fly
    val deal = remember(pack) { Animatable(if (stage == PackStage.DEALT || Motion.still) 1f else 0f) }
    val rise = remember(pack) { Animatable(if (stage == PackStage.DEALT || Motion.still) 1f else 0f) }
    // The pack's three best cards (by the feel their flip will have) land with a low rumble and a glow.
    // (by the same feel the flip will have, then price: the simulator's worth; Play reads no price)
    val best = remember(pack) { pack.pulls.indices.sortedWith(compareByDescending<Int> { pack.pulls[it].level }.thenByDescending { pack.pulls[it].sim?.worth ?: 0.0 }).take(min(3, n)).toSet() }
    val landedAt = remember(pack) { mutableStateListOf<Int>() }
    val scope = rememberCoroutineScope()
    LaunchedEffect(pack, stage) {
        if (stage != PackStage.DEALING) return@LaunchedEffect
        if (Motion.still) { deal.snapTo(1f); rise.snapTo(1f); onLanded(); return@LaunchedEffect }
        launch { for (i in 0 until n) { delay((if (i == 0) fly - 40 else gap).toLong()); if (deal.value < 1f) { onDealt(i, i in best); landedAt += i } } }
        deal.animateTo(1f, tween(total, easing = LinearEasing))
        // The rise runs in the screen's scope: onLanded() moves the stage to DEALT, which ends this effect,
        // and a rise started here was cancelled with it, leaving the big card invisible (Randall 3 Nov 23:16Z).
        scope.launch { rise.animateTo(1f, tween(460, easing = LinearEasing)) }
        onLanded()
    }
    // Never leave the big card down once the hand has landed (a rise cut short by anything else).
    LaunchedEffect(pack, stage) { if (stage == PackStage.DEALT && rise.value < 1f && !rise.isRunning) rise.animateTo(1f, tween(460, easing = LinearEasing)) }
    val t = deal.value * total
    fun cardT(i: Int) = if (stage == PackStage.DEALT) 1f else ((t - i * gap) / fly).coerceIn(0f, 1f)
    var handOrigin by remember { mutableStateOf(Offset.Zero) }
    var handSpanW by remember { mutableStateOf(0.dp) }
    var bodyRoot by remember { mutableStateOf(Offset.Zero) }
    var actionsH by remember { mutableIntStateOf(0) }
    val skip = Modifier.pointerInput(stage) {
        // A tap during the deal skips it, as in Arena: every card lands at once and the big card comes up.
        if (stage == PackStage.DEALING) awaitEachGesture { awaitFirstDown(pass = PointerEventPass.Initial); scope.launch { deal.snapTo(1f); onLanded(); rise.snapTo(1f) } }
    }
    @Composable fun big(m: Modifier) = Box(m, contentAlignment = Alignment.Center) {
        Focus(pack, focus, focus in revealed, charging == focus, moment, momentLevel, flipping, slide, flung, tilt, rise.value, stage == PackStage.DEALING && deal.value < 1f,
            onTap = onFocusTap, onHold = { onHold(focus) }, onSwipe = onSwipe, onFlungDone = onFlungDone)
    }
    @Composable fun hand() = Box(Modifier.onGloballyPositioned { handOrigin = it.positionInRoot() - bodyRoot; handSpanW = with(density) { it.size.width.toDp() }
        slots.place(it.boundsInWindow(), n, with(density) { handW.toPx() }, with(density) { (handW * (88f / 63f)).toPx() }, with(density) { 6.dp.toPx() }, with(density) { (handH - 4.dp).toPx() }) }) {
        // The hand: cards overlap left to right so each name corner shows; the one in focus rises.
        Hand(pack, revealed, focus, handW, handH, landed = { i -> cardT(i) >= 1f }, bestGlow = { i -> i in best && i in landedAt && stage == PackStage.DEALING },
            onShow = { onShow(it, true) }, onTap = { onShow(it, false); onReveal(it) }, onHold = onHold)
    }
    @Composable fun actions() =
        // Actions: Reveal all until every card is up, then Open the next pack. The simulator (.pack-done .pack-tools) adds its
        // tools first (Wishlist all, Shop list) and its button opens a new sealed pack.
        Column(Modifier.fillMaxWidth().padding(top = 2.dp).onGloballyPositioned { actionsH = it.size.height }, horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            if (!allOpen) PillButton("Reveal all", ghost = true, onClick = onRevealAll)
            else {
                bar?.invoke()
                if (pack.shop != null) PackTools(onShop, onWish, wished, wishing)
                if (onNext != null) PillButton(if (busy) "Opening…" else if (pack.shop != null) "Open a new pack" else "Open the next pack", ghost = false, wide = true, onClick = onNext)
            }
        }
    // Two screens (Randall 9 Nov: "why both? Have the bottom be the horizontal spread and top card heavy"): once the cards have landed,
    // the hand and its buttons live on the bottom screen as the spread, and the big card takes the whole top. The deal still flies into
    // the hand here first, so the cards visibly leave for the bottom.
    if (DualScreen.active && stage == PackStage.DEALT) Box(Modifier.fillMaxSize().onGloballyPositioned { bodyRoot = it.positionInRoot() }) {
        big(Modifier.fillMaxSize())
        // The simulator's tools sit in a corner so the card keeps the whole height.
        if (allOpen && pack.shop != null) Box(Modifier.align(Alignment.BottomStart).padding(start = 4.dp, bottom = 4.dp).width(200.dp)) { PackTools(onShop, onWish, wished, wishing) }
    } else
    if (side) Row(Modifier.fillMaxSize().onGloballyPositioned { bodyRoot = it.positionInRoot() }.then(skip), verticalAlignment = Alignment.CenterVertically) {
        big(Modifier.weight(.48f).fillMaxHeight())
        Column(Modifier.weight(.52f).padding(end = 12.dp), verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically)) { hand(); actions() }
    } else Column(Modifier.fillMaxSize().onGloballyPositioned { bodyRoot = it.positionInRoot() }.then(skip)) {
        big(Modifier.weight(1f).fillMaxWidth())
        hand()
        actions()
    }
    // The flight, above everything: the torn pack (cards under it until they clear its top), then the cards.
    if (stage == PackStage.DEALING && deal.value < 1f) with(density) {
        // The ghost takes the sealed pack's exact place (from = w.getBoundingClientRect()): centred in the whole body.
        val ctx = LocalContext.current
        val template = remember(pack.set) { PackTemplate.art(ctx, pack.set) != null }
        val load = if (pack.look == null) rememberPackSkinLoad(pack.set) else PackSkinLoad.None
        val skin = load.skin
        val vw = androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp.dp; val vh = androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp.dp
        val (pw, ph) = if (skin != null) pack3dSize(skin, bodyW, bodyH, pack.shop != null, vw, vh) else packSize(pack.set, bodyW, bodyH, template, pack.shop != null, vw, vh)
        val packTop = (bodyH - ph) / 2; val packLeft = (bodyW - pw) / 2
        // Ghost: holds while the cards leave, then sinks 36 % and fades; light glows in its open mouth.
        val ghostHold = min(.8f, (n * gap).toFloat() / (total + 260))
        val g = (t / (total + 260)).coerceIn(0f, 1f)
        val sink = if (g < ghostHold) 0f else ((g - ghostHold) / (1f - ghostHold))
        Box(Modifier.offset(packLeft, packTop).width(pw).height(ph).zIndex(70f).graphicsLayer {
            val e = CubicBezierEasing(.45f, 0f, .55f, 1f).transform(sink)
            translationY = size.height * .36f * e; scaleX = 1f - .1f * e; scaleY = scaleX; alpha = 1f - e
        }) {
            // The 3D pack stays where the finger left it, its strip gone; the cards rise out of its open top.
            if (skin != null) Pack3DView(skin, Modifier.fillMaxSize()) { val d = drift(); PackPose(yaw = d.x * .5f, pitch = -d.y * .22f, stripGone = true) }
            else if (pack.look == null && FlatPackPhoto(pack.set, Modifier.fillMaxSize().drawWithContent { clipRect(top = size.height * .085f) { this@drawWithContent.drawContent() } })) Unit
            else if (!load.waiting && BoosterPhotos.Draw(BoosterPhotos.of(pack), Modifier.fillMaxSize().drawWithContent { clipRect(top = size.height * .085f) { this@drawWithContent.drawContent() } })) Unit
            else if (!load.waiting) Box(Modifier.fillMaxSize().drawWithContent { clipRect(top = size.height * .085f) { this@drawWithContent.drawContent() } }) {
                TemplatePack(pack.set, pack.name, drift, Modifier.fillMaxSize(), brand = pack.shop != null, override = pack.look?.template?.let { PackTemplate.Art("", it.art, it.x, it.y) }) { Booster(pack.set, pack.name, Modifier.fillMaxSize(), fill = true, brand = pack.shop != null, template = false) }
            }
            val m = (t / 900f).coerceIn(0f, 1f)
            val ma = if (m < .35f) m / .35f else 1f - (m - .35f) / .65f
            Canvas(Modifier.fillMaxWidth().height(ph * .2f).offset(y = ph * .0f).graphicsLayer { scaleX = if (m < .35f) .4f + .6f * (m / .35f) else 1f; alpha = ma }) {
                drawOval(Brush.radialGradient(0f to Color(0xCCFFFBE8), .38f to Color(0x55FFE3A0), .72f to Color.Transparent, center = Offset(size.width / 2, size.height * .45f), radius = size.width * .5f),
                    topLeft = Offset(size.width * .06f, size.height * .1f), size = Size(size.width * .88f, size.height * .7f))
            }
        }
        val cardH = handW * (88f / 63f)
        val rowW = if (handSpanW > 0.dp) handSpanW else bodyW
        val span = rowW - 12.dp - handW
        val mid = (n - 1) / 2f
        val k = min(1.6f, pw.value * .78f / handW.value)
        for (i in 0 until n) {
            val ft = cardT(i)
            if (ft <= 0f || ft >= 1f) continue
            val e = flyEase.transform(ft)
            val slotX = handOrigin.x.toDp() + 6.dp + (if (n <= 1) (rowW - 12.dp - handW) / 2 else span * (i.toFloat() / (n - 1)))
            val slotY = handOrigin.y.toDp() + handH - 4.dp - cardH
            val cx = slotX + handW / 2; val cy = slotY + cardH / 2
            val ox = (packLeft + pw / 2 - cx).toPx()
            val inside = (packTop + ph * .42f - cy).toPx(); val above = (packTop - cardH * k * .32f - cy).toPx()
            val spread = (i - mid) * min(14.dp.toPx(), pw.toPx() * .05f)
            fun lerp(a: Float, b: Float, f: Float) = a + (b - a) * f
            // The 3D pack (Randall 15 Nov, "the way the cards fly out of it"): once clear of the pack each card arcs over to its place,
            // twirling flat once (a best card twice, higher) and tipping back as it flies, always face down.
            val best3d = skin != null && i in best
            // ...never higher than the room above the pack, so a short wide screen keeps the cards in view.
            val arc = if (skin == null) 0f else min(ph.toPx() * (if (best3d) .34f else .2f), max(0f, (packTop - cardH * k * .82f).toPx()))
            val turns = if (skin == null) 0f else if (best3d) 2f else 1f
            val sideDir = if (i < mid) -1f else 1f
            // The twirl runs on the clock, not the flight's ease (which front-loads it): eased in and out over the arc, a best card's
            // two turns peak near 33° a frame at 60 fps, under the 45° where a spin strobes.
            val su = ((ft - .158f) / .842f).coerceIn(0f, 1f); val spin = su * su * (3f - 2f * su)
            val (x, y, rot, sc) = when {
                e < .34f -> { val f = e / .34f; listOf(lerp(ox, ox + spread * .4f, f), lerp(inside, above, f), lerp(0f, (i - mid) * 1.5f, f), lerp(k, k * .92f, f)) }
                e < .4f -> { val f = (e - .34f) / .06f; listOf(lerp(ox + spread * .4f, ox + spread, f), above, lerp((i - mid) * 1.5f, (i - mid) * 3f, f), lerp(k * .92f, k * .9f, f)) }
                else -> { val f = (e - .4f) / .6f; listOf(lerp(ox + spread, 0f, f), lerp(above, 0f, f) - arc * sin(f * PI.toFloat()), lerp((i - mid) * 3f, 0f, f) + sideDir * 360f * turns * spin, lerp(k * .9f, 1f, f)) }
            }
            val tip = if (skin == null || e < .4f) 0f else 24f * sin(((e - .4f) / .6f) * PI.toFloat())
            Box(Modifier.offset(slotX, slotY).width(handW).height(cardH).zIndex(if (e < .4f) 10f + i else 200f + i).graphicsLayer {
                translationX = x; translationY = y; rotationZ = rot; scaleX = sc; scaleY = sc
                if (tip != 0f) { cameraDistance = 10f * this.density; rotationX = tip }
            }.glow(Color(0xFFD9CCFF), .35f, .03f, .03f, .1f, 9.dp).clip(RoundedCornerShape(6.dp))) { MagicBack(Modifier.fillMaxSize()) }
        }
    }
}

internal const val PACK_MARK = "packmark"

/** Where each card of the pack's row sits on screen (window px), as the deal lays them out: the flights leave from here. */
class PackSlots {
    var rects: List<Rect> = emptyList(); private set
    fun place(row: Rect, n: Int, w: Float, h: Float, inset: Float, bottom: Float) {
        if (n <= 0 || row.width <= 0f) { rects = emptyList(); return }
        val span = row.width - 2 * inset - w
        rects = List(n) { i -> val x = row.left + inset + if (n <= 1) span / 2 else span * (i.toFloat() / (n - 1)); val y = row.top + bottom - h
            Rect(x, y, x + w, y + h) }
    }
}

/**
 * The pack's finish line (pack finish brief B1): the Trunk mark, "<n> cards added to your Trunk" and what else the pack gave (the
 * seal and coin bits the app built for screen readers only). It slides in over 350 ms; the mark is where the row lands, its badge
 * counting the cards in.
 */
@Composable
internal fun PackFinishBar(count: Int, bits: String, badge: Int) {
    val shape = RoundedCornerShape(16.dp)
    val a = remember { Animatable(if (Motion.still) 1f else 0f) }
    LaunchedEffect(Unit) { a.animateTo(1f, tween(350, easing = Fly.OUT)) }
    val gold = packGold()
    Row(Modifier.widthIn(max = 420.dp).fillMaxWidth().graphicsLayer { alpha = a.value; translationY = (1f - a.value) * 16.dp.toPx() }
        .clip(shape).background(Color.White.copy(alpha = .07f)).border(1.dp, gold.copy(alpha = .22f), shape).padding(horizontal = 12.dp, vertical = 8.dp)
        .semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        // The landing spot: a 40 dp rounded box edged in gold (the preview), so the pop, glow and ring have somewhere to land.
        Box(Modifier.size(40.dp)) {
            Box(Modifier.fillMaxSize().flyTarget(PACK_MARK, gold).clip(RoundedCornerShape(Rule.Radius.Button)).background(gold.copy(alpha = .12f))
                .border(1.dp, gold.copy(alpha = .6f), RoundedCornerShape(Rule.Radius.Button)), contentAlignment = Alignment.Center) { Icon(SiteIcons.Trunk, 24.dp, gold) }
            if (badge > 0) Text("$badge", Modifier.align(Alignment.TopEnd).offset(x = 8.dp, y = (-8).dp).clip(RoundedCornerShape(Rule.Radius.Card)).background(gold).padding(horizontal = 5.dp),
                style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp, lineHeight = 16.sp, color = Color(0xFF14110A)))
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(if (count == 1) "1 card added to your Trunk" else "$count cards added to your Trunk",
                style = TextStyle(fontFamily = Site.Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 14.sp, lineHeight = 18.sp, color = Site.Text))
            if (bits.isNotBlank()) Text(bits, style = TextStyle(fontFamily = Site.Body.fontFamily, fontSize = 12.sp, lineHeight = 16.sp, color = gold))
        }
    }
}

/** .pack-done .pack-tools: a glass strip (radius 16, padding 4, #ffffff17 line) holding the pack's tools, each a 19 px glyph over an 11.5 px label. */
@Composable
private fun PackTools(onShop: () -> Unit, onWish: (() -> Unit)? = null, wished: Boolean = false, wishing: Boolean = false) {
    val shape = RoundedCornerShape(16.dp)
    Row(Modifier.widthIn(max = 420.dp).fillMaxWidth().glow(Color.Black, .27f, 0f, .1f, .1f, 12.dp).clip(shape)
        .background(Brush.verticalGradient(listOf(Color.White.copy(alpha = .05f), Color.White.copy(alpha = .02f)))).border(1.dp, Color.White.copy(alpha = .09f), shape).padding(4.dp)) {
        if (onWish != null) Column(Modifier.weight(1f).heightIn(min = 50.dp).clip(RoundedCornerShape(Rule.Radius.Button)).clickable(enabled = !wishing && !wished, onClick = onWish)
            .semantics { contentDescription = if (wished) "On wishlist" else "Wishlist all" }.padding(horizontal = 4.dp, vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically)) {
            Canvas(Modifier.size(19.dp)) {
                // <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>, stroke 1.7, opacity .85 (filled once saved).
                val u = size.width / 24f; val ink = Site.Text.copy(alpha = .85f)
                val heart = Path().apply { moveTo(12 * u, 20 * u); cubicTo(12 * u, 20 * u, 5 * u, 15.6f * u, 5 * u, 10 * u); cubicTo(5 * u, 7.8f * u, 6.8f * u, 6 * u, 9 * u, 6 * u)
                    cubicTo(10.2f * u, 6 * u, 11.3f * u, 6.6f * u, 12 * u, 7.4f * u); cubicTo(12.7f * u, 6.6f * u, 13.8f * u, 6 * u, 15 * u, 6 * u); cubicTo(17.2f * u, 6 * u, 19 * u, 7.8f * u, 19 * u, 10 * u)
                    cubicTo(19 * u, 15.6f * u, 12 * u, 20 * u, 12 * u, 20 * u); close() }
                if (wished) drawPath(heart, ink)
                drawPath(heart, ink, style = Stroke(1.7f * u, cap = StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round))
            }
            Text(if (wishing) "Saving…" else if (wished) "On wishlist" else "Wishlist all", maxLines = 1, overflow = TextOverflow.Ellipsis,
                style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.SemiBold, fontSize = 11.5.sp, color = Site.Text))
        }
        Column(Modifier.weight(1f).heightIn(min = 50.dp).clip(RoundedCornerShape(Rule.Radius.Button)).clickable(onClick = onShop).padding(horizontal = 4.dp, vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically)) {
            Canvas(Modifier.size(19.dp)) {
                // <path d="M5 7h14l-1.4 9.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8z"/><path d="M9 7a3 3 0 0 1 6 0"/>, stroke 1.7, opacity .85.
                val u = size.width / 24f; val ink = Site.Text.copy(alpha = .85f); val st = Stroke(1.7f * u, cap = StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round)
                drawPath(Path().apply { moveTo(5 * u, 7 * u); lineTo(19 * u, 7 * u); lineTo(17.6f * u, 16.2f * u); quadraticTo(17.3f * u, 18 * u, 15.6f * u, 18 * u); lineTo(8.4f * u, 18 * u); quadraticTo(6.7f * u, 18 * u, 6.4f * u, 16.2f * u); close() }, ink, style = st)
                drawArc(ink, 180f, 180f, false, Offset(9 * u, 4 * u), Size(6 * u, 6 * u), style = st)
            }
            Text("Shop list", maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.SemiBold, fontSize = 11.5.sp, color = Site.Text))
        }
    }
}

@Composable
private fun PillButton(label: String, ghost: Boolean, wide: Boolean = false, onClick: () -> Unit) {
    val shape = RoundedCornerShape(999.dp)
    Box((if (wide) Modifier.widthIn(max = 420.dp).fillMaxWidth() else Modifier).heightIn(min = 44.dp)
        .then(if (!ghost) Modifier.glow(packGold(), .3f, .02f, .1f, .5f, 18.dp) else Modifier).clip(shape)
        // style.css .btn: Yu-Gi-Oh!'s and Pokémon's simulators wear their game's --gold, flat, with its --gold-ink.
        .then(if (ghost) Modifier.background(Rule.Color.Glass).border(1.dp, Color.White.copy(alpha = .18f), shape) else LocalPackGold.current?.let { Modifier.background(it) } ?: Modifier.background(Brush.verticalGradient(listOf(Color(0xFFF2D488), Color(0xFFD6AD64)))))
        .clickable(onClick = onClick).padding(horizontal = 26.dp), contentAlignment = Alignment.Center) {
        Text(label, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.Bold, fontSize = 14.sp, letterSpacing = .01.em, color = if (ghost) Site.Text else when (LocalPackResult.current?.takeIf { it.look != null }?.game) { CardGame.YGO -> Color(0xFF150A2C); CardGame.PTCG -> Color(0xFF2A0D09); else -> Color(0xFF1B1507) }))
    }
}

/** The big card: face down until tapped, then the pull with no frame, its tier shown only by the backlight behind it like a TV's light strip. */
@Composable
private fun Focus(pack: PackResult, focus: Int, open: Boolean, charging: Boolean, moment: Int, momentLevel: Int, flipping: Int, slide: Int, flung: Pair<Pull, Int>?,
                  tiltOn: Boolean, rise: Float, awaiting: Boolean, onTap: () -> Unit, onHold: () -> Unit, onSwipe: (Int) -> Unit, onFlungDone: () -> Unit) = BoxWithConstraints(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
    val p = pack.pulls.getOrNull(focus) ?: return@BoxWithConstraints
    // Two screens: the top is all card (Randall 9 Nov, "card is too small"), so the name and rarity sit beside it, not under it.
    val dual = DualScreen.active
    val meta = if (dual) 0.dp else 52.dp
    val cardW = if (dual) minOf(maxWidth * .6f, (maxHeight - 8.dp) * (63f / 88f)) else minOf(400.dp, maxWidth - 32.dp, (maxHeight - meta - 18.dp) * (63f / 88f))
    val cardH = cardW * (88f / 63f)
    // The flip: 0 = back up, 180 = face up; the card lifts and leans as it turns (flipLift), and settles.
    val flip by animateFloatAsState(if (open) 180f else 0f, if (Motion.still) tween(0) else tween(700, easing = ease), label = "flip")
    val lift = remember { Animatable(1f) }
    val pop = remember { Animatable(1f) }
    val ring = remember { Animatable(1f) }; val ring2 = remember { Animatable(1f) }
    val embers = remember { Animatable(1f) }
    val rays = remember { Animatable(1f) }
    val sway = remember { Animatable(1f) }
    val catch = remember { Animatable(1f) }
    val slideIn = remember { Animatable(1f) }
    val charge = remember { Animatable(0f) }
    LaunchedEffect(flipping) { if (flipping > 0 && !Motion.still) { lift.snapTo(0f); lift.animateTo(1f, tween(560 + momentLevel * 70, easing = LinearEasing)) } }
    LaunchedEffect(slide) { if (slide != 0 && !Motion.still) { slideIn.snapTo(0f); slideIn.animateTo(1f, tween(320, easing = ease)) } }
    LaunchedEffect(charging) { if (charging) { charge.snapTo(0f); charge.animateTo(1f, tween(CHARGE_MS[min(5, p.level)].coerceAtLeast(1), easing = CubicBezierEasing(.5f, 0f, .9f, .6f))) } else charge.snapTo(0f) }
    LaunchedEffect(moment) {
        if (moment == 0 || Motion.still) return@LaunchedEffect
        delay(330)
        val L = momentLevel
        launch { catch.snapTo(0f); catch.animateTo(1f, tween(660, easing = CubicBezierEasing(.3f, .7f, .2f, 1f))) }
        launch { pop.snapTo(1f); val peak = when (L) { 2 -> 1.09f; 3 -> 1.12f; 4, 5 -> 1.17f; else -> 1.07f }
            pop.animateTo(peak, tween(if (L >= 4) 160 else 140)); pop.animateTo(1f, spring(dampingRatio = .55f, stiffness = 500f)) }
        if (L >= 1) launch { ring.snapTo(0f); ring.animateTo(1f, tween(620 + L * 110, easing = CubicBezierEasing(.2f, .7f, .3f, 1f))) }
        if (L >= 5) launch { delay(220); ring2.snapTo(0f); ring2.animateTo(1f, tween(1300, easing = CubicBezierEasing(.2f, .7f, .3f, 1f))) }
        if (L >= 2) launch { embers.snapTo(0f); embers.animateTo(1f, tween(1100 + L * 90, easing = LinearEasing)) }
        if (L >= 3) {
            launch { rays.snapTo(0f); rays.animateTo(1f, tween(if (L >= 5) 2500 else if (L == 4) 2000 else 1600, easing = CubicBezierEasing(0f, 0f, .58f, 1f))) }
            launch { sway.snapTo(0f); sway.animateTo(1f, tween(1100, easing = LinearEasing)) }
        }
    }
    val tease = !open && p.rank >= 2
    // The light, the shiver and the phone's tilt are read only while drawing: read here they built the big card, its foil and its name
    // again on every frame the opener stood open.
    val teaseGlow = if (Motion.still) null else rememberInfiniteTransition(label = "tease").animateFloat(.35f, .85f, infiniteRepeatable(tween(1100, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "t")
    val tremble = if (charging && !Motion.still) rememberInfiniteTransition(label = "charge").animateFloat(-1f, 1f, infiniteRepeatable(tween(36, easing = LinearEasing), RepeatMode.Reverse), label = "c") else null
    var drag by remember { mutableFloatStateOf(0f) }
    val dragAnim by animateFloatAsState(drag, if (drag == 0f) spring(stiffness = 600f, dampingRatio = .8f) else tween(0), label = "drag")
    val tilt = rememberTilt()
    val live by remember(tiltOn, open) { androidx.compose.runtime.derivedStateOf { tiltOn && tilt.value.live && open } }
    // At rest the light drifts slowly over the card (the site's light(): 50 + 44 sin(t/1500), 42 + 30 sin(t/2100)).
    val clock = if (Motion.still) null else rememberInfiniteTransition(label = "light").animateFloat(0f, 1f, infiniteRepeatable(tween(60000, easing = LinearEasing)), label = "l")
    fun sw() = sway.value.let { if (it < 1f) sin(it * PI.toFloat() * 2.5f) * (1f - it) else 0f }
    val light = remember(clock, tilt) { androidx.compose.runtime.derivedStateOf {
        val sw = sw(); val t = (clock?.value ?: 0f) * 60000f; val lean = tilt.value
        val lx = when { live -> .5f + lean.x * .4f; sw != 0f -> .5f + sw * .46f; else -> .5f + .44f * sin(t / 1500f) }
        val ly = when { live -> .5f + lean.y * .4f; sw != 0f -> .4f - sw * .12f; else -> .42f + .3f * sin(t / 2100f) }
        Offset((lx - .5f) * 2f, (ly - .5f) * 2f) } }
    val L = momentLevel
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.graphicsLayer {
            // pack-await, then pack-rise: up from 42 % below at 82 %, past its place at 70 %, settled.
            if (awaiting) { alpha = 0f; return@graphicsLayer }
            val r = rise
            val ty = if (r < .7f) lerpF(.42f, -.02f, ease.transform(r / .7f)) else lerpF(-.02f, 0f, (r - .7f) / .3f)
            val s = if (r < .7f) lerpF(.82f, 1.03f, ease.transform(r / .7f)) else lerpF(1.03f, 1f, (r - .7f) / .3f)
            translationY = cardH.toPx() * ty; scaleX = s; scaleY = s; alpha = (r / .7f).coerceIn(0f, 1f)
        }) {
        Box(Modifier.width(cardW).height(cardH), contentAlignment = Alignment.Center) {
            val tier = p.tier.rich()
            // Rays for big pulls: a slow fan of light turning behind the card.
            if (rays.value < 1f && L >= 3) Canvas(Modifier.width(cardW * 2.2f).height(cardW * 2.2f).graphicsLayer {
                val r = rays.value; val k = if (r < .25f) .4f + .6f * (r / .25f) else 1f + .15f * ((r - .25f) / .75f)
                scaleX = k; scaleY = k; rotationZ = if (r < .25f) 20f * (r / .25f) else 20f + 50f * ((r - .25f) / .75f)
                alpha = if (r < .25f) .9f * (r / .25f) else .9f * (1f - (r - .25f) / .75f)
            }) { drawRays(TIER_COLORS[min(5, L)]) }
            // The backlight: the tier's light spilling far past the card, like a TV's light strip on the wall.
            val backColor = when { charging -> TIER_COLORS[min(5, p.level)]; tease -> Color(0xFFF0C75E); open -> tier; else -> null }
            fun backAlpha() = when { charging -> .35f + .65f * charge.value; tease -> (teaseGlow?.value ?: .7f) * .8f; open -> .48f; else -> 0f }
            if (backColor != null) Box(Modifier.width(cardW).height(cardH).graphicsLayer { val s = if (charging) .9f + .22f * charge.value else 1f; scaleX = s; scaleY = s }
                .drawBehind { drawGlow(backColor, backAlpha(), .16f, .14f, .22f, 42.dp) })
            // Ring: a halo of the tier colour (glow only, no frame) that grows and fades from the card (a second, slower one for a grail).
            for ((a, big) in listOf(ring to false, ring2 to true)) if (a.value < 1f && L >= 1) Box(Modifier.width(cardW).height(cardH).graphicsLayer {
                val k = if (big) .95f + 1.25f * a.value else .92f + (.43f + L * .12f) * a.value
                scaleX = k; scaleY = k; alpha = (if (big) .8f else .95f) * (1f - a.value)
            }.glow(TIER_COLORS[L], .6f, .02f, .02f, .06f, 14.dp))
            // The card leaving on a swipe flicks off the stack with a tilt.
            flung?.let { (fp, step) -> FlungCard(fp, step, cardW, cardH, onFlungDone) }
            Box(Modifier.width(cardW).height(cardH)
                .pointerInput(focus) {
                    detectHorizontalDragGestures(onDragEnd = { val d = drag; drag = 0f; if (abs(d) > 40.dp.toPx()) onSwipe(if (d < 0) 1 else -1) }, onDragCancel = { drag = 0f }) { _, dx -> drag += dx }
                }
                .pointerInput(focus, open) { detectTapGestures(onTap = { onTap() }, onLongPress = { onHold() }) }
                // Controller: A taps the card (reveal, then its page), Y inspects a revealed card, d-pad left/right swipes.
                .let { m -> LocalPackCardFocus.current?.let { m.focusRequester(it) } ?: m }
                .packPad(PadActs(a = if (open) "Open card" else "Reveal", y = if (open) PadAct("Inspect", onHold) else null), onTap, onSwipe)
                .semantics { contentDescription = if (open) "${p.name}. Open card" else "Card ${focus + 1}, face down. Reveal" }
                .graphicsLayer {
                    cameraDistance = 14f * density
                    val l = lift.value; val arc = if (l >= 1f) 0f else if (l < .42f) l / .42f else 1f - (l - .42f) / .58f
                    val big = if (open) intArrayOf(3, 5, 7, 10, 13, 17)[min(5, L)] else 2
                    val si = slideIn.value; val sIn = if (si < 1f) (1f - si) else 0f
                    val sw = sw(); val lean = tilt.value
                    translationX = dragAnim * .6f + (tremble?.value ?: 0f) * (1.2f + p.level * .9f).dp.toPx() * (.4f + charge.value) + sign(slide.toFloat()) * size.width * .38f * sIn
                    translationY = -size.height * big / 100f * arc
                    rotationZ = (-1.5f - big * .12f) * arc
                    rotationX = if (live) -lean.y * 8f else sw * -4f
                    rotationY = if (live) lean.x * 8f else sw * 14f
                    val s = pop.value * (if (sIn > 0f) 1f - .08f * sIn else 1f)
                    scaleX = s; scaleY = s; alpha = if (sIn > 0f) 1f - .8f * sIn else 1f
                }) {
                // Back and face turn about the card's middle; each hides once past edge-on.
                Box(Modifier.fillMaxSize().graphicsLayer { cameraDistance = 14f * density; rotationY = flip; alpha = if (flip < 90f) 1f else 0f }) {
                    Box(Modifier.fillMaxSize().clip(CardCorner)) { MagicBack(Modifier.fillMaxSize()) }
                    val edge = if (charging) TIER_COLORS[min(5, p.level)] else Color(0xFFF0C75E)
                    if (tease || charging) Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Color.Transparent, edge.copy(alpha = .22f)), radius = with(LocalDensity.current) { cardW.toPx() } * .8f), CardCorner))
                }
                Box(Modifier.fillMaxSize().graphicsLayer { cameraDistance = 14f * density; rotationY = flip - 180f; alpha = if (flip >= 90f) 1f else 0f }) {
                    // No frame (Randall, 3 Nov 15:46Z: Play has nothing to do with real-world value): the tier shows as the glow underneath only.
                    // The simulator is about real-world value: its pull wears the collection's price frame (.pack-frame, 5 px out, radius 5.4 % / 3.9 %).
                    if (p.sim != null) PackBand(p.sim.tier, 5.dp, { s -> CornerRadius(s.width * .054f, s.height * .039f) }, Modifier.fillMaxSize())
                    Box(Modifier.fillMaxSize().clip(CardCorner).background(Color(0xFF0B0C10))) {
                        PullFace(p, Modifier.fillMaxSize(), light)
                        if (catch.value < 1f) Box(Modifier.fillMaxSize().drawWithContent {
                            // fx-catch: a band of white light crossing the card once, skewed.
                            val x = size.width * (-1.7f + 3.4f * catch.value)
                            drawRect(Brush.linearGradient(listOf(Color.Transparent, Color.White.copy(alpha = .6f), Color.Transparent), Offset(x, 0f), Offset(x + size.width * .5f, size.height * .1f)), blendMode = BlendMode.Screen)
                        })
                    }
                }
            }
            if (embers.value < 1f && L >= 2) Embers(cardW, cardH, L, embers.value, moment)
        }
        // Name and rarity pill once face up.
        if (!dual) Column(Modifier.heightIn(min = meta - 6.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp)) {
            if (open) {
                Text(p.name, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = Site.Text), textAlign = TextAlign.Center)
                RarityPill(p.rarity, p.sim?.finishLabel ?: if (p.foil) "Foil" else "", p.sim?.rx?.takeIf { pack.look != null }, pack.game)
            }
        }
    }
    if (dual && open) Column(Modifier.align(Alignment.BottomEnd).padding(end = 12.dp, bottom = 8.dp).widthIn(max = (maxWidth - cardW) / 2 - 16.dp),
        horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(p.name, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = Site.Text), textAlign = TextAlign.End)
        RarityPill(p.rarity, p.sim?.finishLabel ?: if (p.foil) "Foil" else "", p.sim?.rx?.takeIf { pack.look != null }, pack.game)
    }
}

private fun lerpF(a: Float, b: Float, f: Float) = a + (b - a) * f

private fun DrawScope.drawRays(color: Color) {
    val c = center; val r = size.minDimension / 2
    for (k in 0 until 14) {
        val a0 = k * (360f / 14f); val sweep = 9f
        drawArc(Brush.radialGradient(listOf(color.copy(alpha = .55f), color.copy(alpha = .18f), Color.Transparent), c, r), a0, sweep, true, Offset(c.x - r, c.y - r), Size(r * 2, r * 2))
    }
}

@Composable
private fun FlungCard(p: Pull, step: Int, w: Dp, h: Dp, onDone: () -> Unit) {
    val a = remember(p, step) { Animatable(0f) }
    LaunchedEffect(p, step) { a.animateTo(1f, tween(360, easing = CubicBezierEasing(.3f, .6f, .4f, 1f))); onDone() }
    Box(Modifier.width(w).height(h).zIndex(5f).graphicsLayer {
        translationX = -step * size.width * 1.15f * a.value; translationY = -size.height * .06f * a.value; rotationZ = -step * 16f * a.value; alpha = 1f - a.value
    }.clip(RoundedCornerShape(w * .046f))) { PullFace(p, Modifier.fillMaxSize()) }
}

/** Where the light rests on a card that does not move: straight on, a little above the middle. */
private val PullLight: androidx.compose.runtime.State<Offset> = mutableStateOf(Offset(0f, -.2f))

/** A pulled card's face; a holo pull wears the app's foil (a rainbow sweep and a soft light that follow the tilt), lit from [light] (-1..1 each way). */
@Composable
fun PullFace(p: Pull, modifier: Modifier, light: androidx.compose.runtime.State<Offset> = PullLight) = Box(modifier) {
    val painter = heroPainter(p.image.ifBlank { null }?.let(homeArt))
    val sim = LocalPackResult.current?.takeIf { it.look != null }
    if (sim != null) {
        // A Yu-Gi-Oh! or Pokémon pull: .pack-face's picture fits inside the card (object-fit: contain on #0b0c10), wearing its
        // game's foil (finishAttrs(game, c, ctx, 'pack') → the same foil layer as the set page's tiles).
        val context = androidx.compose.ui.platform.LocalContext.current
        val tf = p.sim?.tcgFinish
        val finish = remember(tf, p.image) { if (p.foil && tf != null) tcgFinishOf(context, sim.game, tf, p.image) else null }
        Box(Modifier.fillMaxSize().background(Color(0xFF0B0C10))) {
            if (painter != null) CardFace(painter, null, if (finish != null) light else null, Modifier.fillMaxSize(), RectangleShape, p.name, finish = finish)
        }
        return@Box
    }
    // A foil pull wears the card's real finish (finish-preview.js surface 'pack' → mountMtgFoil, the same AGSL foil as
    // the card view), lit from where the light is. The old wash drawn on an empty layer greyed the card (Randall 3 Nov 23:17Z).
    val look = if (p.foil && p.sim?.card != null) {
        // The simulator's pull carries its own printing, in the finish it came out in (foil or etched).
        val context = androidx.compose.ui.platform.LocalContext.current
        val data = dev.cardstashy.nativeplay.play.CardData.ready.collectAsState().value.also { if (it == null) dev.cardstashy.nativeplay.play.CardData.warm(context) }
        data?.let { Foil.look(it, p.sim.card, p.sim.finish) }
    } else if (p.foil) {
        val context = androidx.compose.ui.platform.LocalContext.current
        val data = dev.cardstashy.nativeplay.play.CardData.ready.collectAsState().value.also { if (it == null) dev.cardstashy.nativeplay.play.CardData.warm(context) }
        val prints by dev.cardstashy.nativeplay.play.CardFacts.prints.collectAsState()
        LaunchedEffect(p.id) { if (p.id.isNotBlank()) dev.cardstashy.nativeplay.play.CardFacts.wantPrint(p.id) }
        data?.let { Foil.look(it, prints[p.id], "foil") }
    } else null
    if (painter != null) CardFace(painter, look, light, Modifier.fillMaxSize(), RectangleShape, p.name)
}

/**
 * sets-ui.css's pack price frame for the simulator, [outset] past the card on every side: grey (t0 and unpriced), green and
 * blue at 160°, purple's conic swirl (6 s), gold's and orange's sweeping shine (background 300 %, tier-shine 3.4 s / 2.6 s).
 */
@Composable
private fun PackBand(tier: String, outset: Dp, corner: DrawScope.(Size) -> CornerRadius, modifier: Modifier) {
    val period = when (tier) { "t3" -> 6000; "t4" -> 3400; "t5" -> 2600; else -> 0 }
    val loop = if (period > 0 && !Motion.still) rememberInfiniteTransition(label = "band").animateFloat(0f, 1f, infiniteRepeatable(tween(period, easing = LinearEasing)), label = "b") else null
    Box(modifier.drawBehind {
        val ph = loop?.value ?: 0f
        val o = outset.toPx(); val w = size.width + 2 * o; val h = size.height + 2 * o
        fun linear(deg: Float, stops: List<Pair<Float, Color>>, x0: Float = 0f, bw: Float = w) {
            // CSS linear-gradient(<deg>): 0° points up, clockwise; the line runs through the box's middle, as long as the box needs.
            val r = Math.toRadians(deg.toDouble()); val dx = sin(r).toFloat(); val dy = -cos(r).toFloat()
            val half = (abs(bw * dx) + abs(h * dy)) / 2f; val c = Offset(x0 + bw / 2f, h / 2f)
            drawRect(Brush.linearGradient(*stops.toTypedArray(), start = c - Offset(dx * half, dy * half), end = c + Offset(dx * half, dy * half)), Offset(x0, 0f), Size(bw, h))
        }
        translate(-o, -o) {
            val outline = Path().apply { addRoundRect(androidx.compose.ui.geometry.RoundRect(androidx.compose.ui.geometry.Rect(0f, 0f, w, h), corner(Size(w, h)))) }
            clipPath(outline) {
                when (tier) {
                    "t1" -> linear(160f, listOf(0f to Color(0xFF7BE3A8), 1f to Color(0xFF2FAE68)))
                    "t2" -> linear(160f, listOf(0f to Color(0xFF8CC6FF), 1f to Color(0xFF2F7FE0)))
                    "t3" -> {
                        // conic-gradient(from var(--swirl), …): 0° is up; a sweep starts at 3 o'clock.
                        val c = Offset(w / 2f, h / 2f); val big = max(w, h)
                        rotate(ph * 360f - 90f, c) { drawRect(Brush.sweepGradient(0f to Color(0xFFB46CFF), 1f / 3f to Color(0xFF6FD0FF), 2f / 3f to Color(0xFFFF7AD9), 1f to Color(0xFFB46CFF), center = c), c - Offset(big, big), Size(big * 2, big * 2)) }
                    }
                    "t4", "t5" -> {
                        val stops = if (tier == "t4") listOf(0f to Color(0xFFB8860B), .3f to Color(0xFFFFD34D), .45f to Color(0xFFFFF6C9), .6f to Color(0xFFFFD34D), 1f to Color(0xFFB8860B))
                            else listOf(0f to Color(0xFFC2410C), .3f to Color(0xFFFF7A1A), .45f to Color(0xFFFFD08A), .6f to Color(0xFFFF7A1A), 1f to Color(0xFFC2410C))
                        // tier-shine: background-position 130 % → -130 % over the first 55 %, then held; the 300 %-wide picture repeats.
                        val e = if (tier == "t4") CubicBezierEasing(.45f, .05f, .3f, 1f) else FastOutSlowInEasing
                        val seg = (ph / .55f).coerceAtMost(1f); val pos = 1.3f - 2.6f * e.transform(seg)
                        val tile = w * 3f; var x = (w - tile) * pos
                        x -= kotlin.math.ceil((x + tile) / tile) * tile
                        while (x < w) { linear(115f, stops, x, tile); x += tile }
                    }
                    else -> linear(160f, listOf(0f to Color(0xFFA7AFB8), 1f to Color(0xFF6F7780)))
                }
            }
        }
    })
}

/** rarityEmblem('mtg'): the faceted gem in the set-symbol colour, with the finish before the rarity. */
@Composable
fun RarityPill(rarity: String, finish: String, rx: PackRx? = null, game: CardGame = CardGame.MTG) {
    if (rx != null) { TcgRarityPill(rarity, finish, rx, game); return }
    val r = rarity.lowercase()
    val (gem, ink) = when {
        "mythic" in r -> Color(0xFFF0662A) to Color(0xFFFFB27A)
        "special" in r || "bonus" in r -> Color(0xFFA46AE0) to Color(0xFFE2CCFF)
        "uncommon" in r -> Color(0xFFA9B8C6) to Color(0xFFC9D5E0)
        "rare" in r -> Color(0xFFD8B45A) to Color(0xFFECCA73)
        else -> Color(0xFF1D1D1F) to Site.Text
    }
    Row(Modifier.clip(RoundedCornerShape(99.dp)).background(Color.White.copy(alpha = .047f)).border(1.dp, Color.White.copy(alpha = .11f), RoundedCornerShape(99.dp)).padding(start = 9.dp, end = 12.dp, top = 3.dp, bottom = 3.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Canvas(Modifier.size(15.dp)) {
            val u = size.width / 20f
            val body = Path().apply { moveTo(10 * u, 1.5f * u); lineTo(18 * u, 7.2f * u); lineTo(15 * u, 18 * u); lineTo(5 * u, 18 * u); lineTo(2 * u, 7.2f * u); close() }
            drawPath(body, gem)
            val facet = Path().apply { moveTo(10 * u, 1.5f * u); lineTo(13 * u, 7.2f * u); lineTo(10 * u, 18 * u); lineTo(7 * u, 7.2f * u); close(); moveTo(2 * u, 7.2f * u); lineTo(18 * u, 7.2f * u) }
            drawPath(facet, Color.White.copy(alpha = .44f), style = Stroke(.7f * u))
        }
        val label = rarity.replaceFirstChar { it.uppercase() }
        Text(if (finish.isNotBlank()) "$finish · $label" else label, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.Bold, fontSize = 12.sp, letterSpacing = .03.em, color = ink))
    }
}

/** Embers: sparks of the tier colour thrown out from the card's middle (10 for blue, 16 for purple, 26 for gold). */
@Composable
private fun Embers(cardW: Dp, cardH: Dp, level: Int, t: Float, seed: Int) {
    val count = intArrayOf(0, 0, 10, 16, 26, 44)[min(5, level)]
    val color = TIER_COLORS[min(5, level)]
    val rnd = remember(seed) { java.util.Random(seed * 31L + level).let { r -> List(count) { floatArrayOf(r.nextFloat(), r.nextFloat(), r.nextFloat(), r.nextFloat(), r.nextFloat()) } } }
    Canvas(Modifier.width(cardW).height(cardH)) {
        val cx = size.width / 2; val cy = size.height / 2
        for (e in rnd) {
            val a = e[0] * 2 * PI.toFloat(); val d = size.width * (.55f + e[1] * .6f + level * .08f)
            // Each spark has its own length (700–1200 ms + 90 per level) and a short random delay.
            val life = (700f + e[4] * 500f + level * 90f) / (1100f + level * 90f)
            val k = ((t - e[3] * .1f) / life).coerceIn(0f, 1f)
            if (k <= 0f || k >= 1f) continue
            val m = CubicBezierEasing(.15f, .75f, .3f, 1f).transform(k)
            val x = cx + cos(a) * d * m; val y = cy + (sin(a) * d + size.height * .12f) * m
            val alpha = if (k < .12f) k / .12f else 1f - (k - .12f) / .88f
            val r = (3f + e[2] * (2 + level)).dp.toPx() / 2f * (.4f + .6f * m)
            drawCircle(color.copy(alpha = alpha * .35f), r * 3f, Offset(x, y))
            drawCircle(color.copy(alpha = alpha), r, Offset(x, y))
        }
    }
}

/** The hand row: every card overlapping the one before it; slide a finger along to scrub, tap to turn, hold to inspect. */
@Composable
private fun Hand(pack: PackResult, revealed: List<Int>, focus: Int, handW: Dp, handH: Dp, landed: (Int) -> Boolean, bestGlow: (Int) -> Boolean,
                 onShow: (Int) -> Unit, onTap: (Int) -> Unit, onHold: (Int) -> Unit) =
    BoxWithConstraints(Modifier.fillMaxWidth().height(handH).padding(horizontal = 6.dp, vertical = 4.dp)) {
        val n = pack.pulls.size
        val fullW = maxWidth; val fullH = maxHeight
        val span = fullW - handW
        val cardH = handW * (88f / 63f)
        val density = LocalDensity.current
        fun under(x: Float): Int = with(density) { ((x - handW.toPx() / 2) / max(1f, span.toPx()) * (n - 1)).roundToInt().coerceIn(0, max(0, n - 1)) }
        Box(Modifier.fillMaxSize()
            .pointerInput(n) { detectHorizontalDragGestures { ch, _ -> onShow(under(ch.position.x)) } }
            .pointerInput(n) { detectTapGestures(onTap = { onTap(under(it.x)) }, onLongPress = { onHold(under(it.x)) }) }
            // Controller: the hand is one stop; d-pad left/right moves along it, A turns the card in focus, Y inspects it once up.
            .packPad(PadActs(a = if (focus in revealed) null else "Reveal", y = if (focus in revealed) PadAct("Inspect") { onHold(focus) } else null), { onTap(focus) },
                { d -> if (focus + d in 0 until n) onShow(focus + d) })) {
            pack.pulls.forEachIndexed { i, p ->
                val d = i - focus
                val edge = (d < 0 && i == 0) || (d > 0 && i == n - 1)
                val push = if (d != 0 && !edge) sign(d.toFloat()) * max(0f, 1f - (abs(d) - 1) * .45f) else 0f
                val focused = i == focus
                val raise by animateFloatAsState(if (focused) 1f else 0f, if (Motion.still) tween(0) else tween(260, easing = ease), label = "raise")
                val shove by animateFloatAsState(push, if (Motion.still) tween(0) else tween(260, easing = ease), label = "push")
                val open = i in revealed
                val turn by animateFloatAsState(if (open) 180f else 0f, if (Motion.still) tween(0) else tween(550, easing = ease), label = "turn")
                val glowIn by animateFloatAsState(if (open) 1f else 0f, if (Motion.still) tween(0) else tween(450), label = "glow")
                val bestLand by animateFloatAsState(if (bestGlow(i)) 1f else 0f, tween(if (bestGlow(i)) 120 else 500), label = "best")
                val x = if (n <= 1) (fullW - handW) / 2 else span * (i.toFloat() / (n - 1))
                Box(Modifier.zIndex(if (focused) 60f else 10f + i).offset(x = x, y = fullH - cardH).width(handW).height(cardH)
                    .graphicsLayer {
                        transformOrigin = TransformOrigin(.5f, 1f)
                        translationX = handW.toPx() * .18f * shove
                        translationY = -cardH.toPx() * .14f * raise
                        val s = 1f + .08f * raise
                        scaleX = s; scaleY = s; alpha = if (landed(i)) 1f else 0f
                    }
                    // The tier's ring and its blurred light under each turned card; the best three glow as they land.
                    .glow(p.tier.rich(), .7f * glowIn, .06f, .05f, .12f, 12.dp)
                    .glow(Color(0xFFFFE39A), .55f * bestLand, .05f, .04f, .12f, 16.dp)
                    .semantics { contentDescription = if (open) "${p.name} · revealed" else "Card ${i + 1}, face down" }) {
                    Box(Modifier.fillMaxSize().graphicsLayer { cameraDistance = 10f * density.density; rotationY = turn; alpha = if (turn < 90f) 1f else 0f }.clip(RoundedCornerShape(6.dp))) { MagicBack(Modifier.fillMaxSize()) }
                    // The simulator's turned card: the price frame's strip 3 px out (.pack-card[data-tier]::before, radius 8 px).
                    if (open && p.sim != null) PackBand(p.sim.tier, 3.dp, { CornerRadius(8.dp.toPx()) },
                        Modifier.fillMaxSize().graphicsLayer { cameraDistance = 10f * density.density; rotationY = turn - 180f; alpha = if (turn >= 90f) 1f else 0f })
                    Box(Modifier.fillMaxSize().graphicsLayer { cameraDistance = 10f * density.density; rotationY = turn - 180f; alpha = if (turn >= 90f) 1f else 0f }
                        .clip(RoundedCornerShape(6.dp)).background(Color(0xFF0B0C10))) {
                        PullFace(p, Modifier.fillMaxSize())
                    }
                }
            }
        }
    }

/** Inspecting a pulled card: it comes up big above the pack (which waits, untouched, underneath); Back or a tap puts it down. */
/** Face-down pack cards wear Magic's own card back, as the site's /img/back/mtg.jpg does (Randall's copy, bundled so a flip never waits). */
@Composable
fun MagicBack(modifier: Modifier) = Box(modifier.drawBehind {
    // .pack-card-back: radial-gradient(ellipse at 50% 30%, #4a4256, #16161e 72%); inset 0 0 0 3px #b39ae655, inset 0 0 0 7px #0006.
    // The back picture covers it (object-fit: cover, clipped to the card's own corners by the caller).
    val c = Offset(size.width / 2, size.height * .3f)
    drawRect(Brush.radialGradient(0f to Color(0xFF4A4256), .72f to Color(0xFF16161E), center = c, radius = Offset(size.width, size.height).getDistance() * .75f))
    drawRect(Color(0x66000000), style = Stroke(7.dp.toPx() * 2)); drawRect(Color(0x55B39AE6), style = Stroke(3.dp.toPx() * 2))
}) {
    // A Yu-Gi-Oh! or Pokémon simulator: the game's own back (/img/back/<game>.jpg, from the worker), the static mark beneath it
    // in case it can't load (pack-preview.js .pack-card-back: brandStaticMark() under img.pack-back-img).
    val back = LocalPackResult.current?.look?.back
    if (back != null) BoxWithConstraints(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        BrandMark(maxWidth * .6f, static = true)
        heroPainter(homeArt(back))?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
    } else AssetImage("play/mtg-back.webp", Modifier.fillMaxSize(), maxWidth = 400)
}

/** .pack-focus-card border-radius 4.6% / 3.3%: elliptical corners, 4.6 % of the width across and 3.3 % of the height down. */
val CardCorner = androidx.compose.foundation.shape.GenericShape { sz, _ ->
    addRoundRect(androidx.compose.ui.geometry.RoundRect(0f, 0f, sz.width, sz.height, CornerRadius(sz.width * .046f, sz.height * .033f)))
}

/** .rx-finish: the finish lettered in a still rainbow foil. */
private val RxFinish = Brush.linearGradient(.15f to Color(0xFFE9EDF3), .3f to Color(0xFF9FE6FF), .45f to Color(0xFFFFC6F0), .6f to Color(0xFFFFF3A8), .75f to Color(0xFFE9EDF3))

/** rarity-emblem.js rarityEmblem for Yu-Gi-Oh! and Pokémon (.rx-ygo / .rx-ptcg): no gem; Pokémon's mark first; the rarity lettered in its kind's
 *  colour, and the shimmering kinds (.rx-shine) in their foil, held still as the site holds it (.rx-shine .rx-text { animation: none }). */
@Composable
private fun TcgRarityPill(rarity: String, finish: String, rx: PackRx, game: CardGame) {
    val k = rx.kind
    fun foil(vararg stops: Pair<Float, Long>) = Brush.linearGradient(*stops.map { (at, c) -> at to Color(c) }.toTypedArray())
    val shine: Brush? = when (game) {
        CardGame.PTCG -> when (k) {
            "holo" -> foil(.15f to 0xFFE9EDF3, .3f to 0xFF9FE6FF, .45f to 0xFFFFC6F0, .6f to 0xFFFFF3A8, .75f to 0xFFE9EDF3)
            "silver" -> foil(.2f to 0xFFC7CED8, .4f to 0xFFFFFFFF, .6f to 0xFFC7CED8)
            "shine" -> foil(.15f to 0xFFFF9DE1, .35f to 0xFF9FE6FF, .55f to 0xFFFFF3A8, .75f to 0xFFFF9DE1)
            "gold" -> foil(.15f to 0xFFC99A2E, .35f to 0xFFFFE58A, .45f to 0xFFFFF8D6, .55f to 0xFFFFE58A, .75f to 0xFFC99A2E)
            else -> null }
        else -> when (k) {
            "gold" -> foil(.15f to 0xFFC99A2E, .35f to 0xFFFFE58A, .45f to 0xFFFFF8D6, .55f to 0xFFFFE58A, .75f to 0xFFC99A2E)
            "ultimate" -> foil(.15f to 0xFF9C7425, .35f to 0xFFE9C96A, .45f to 0xFFFFF1C2, .55f to 0xFFE9C96A, .75f to 0xFF9C7425)
            "prismatic" -> foil(.1f to 0xFFDFE6EE, .25f to 0xFFFFB3E6, .4f to 0xFFA8F0FF, .55f to 0xFFFFF1A6, .7f to 0xFFDFE6EE)
            "ghost" -> foil(.2f to 0xFFC5CCD6, .35f to 0xFFFFFFFF, .45f to 0xFFE6F4FF, .6f to 0xFFC5CCD6)
            "platinum" -> foil(.2f to 0xFFB7C0CC, .4f to 0xFFF6F8FB, .6f to 0xFFB7C0CC)
            "rare" -> Brush.verticalGradient(listOf(Color.White, Color(0xFFA9B3C2)))
            else -> null }
    }
    // A shimmering kind without a foil of its own (secret, ultra, starlight…) letters in --rx-foil's unset value: the plain text colour.
    val ink = when {
        game == CardGame.PTCG && k == "uncommon" -> Color(0xFFCBD8EC)
        game == CardGame.PTCG && k == "rare" -> Color(0xFFF0F2F6)
        game == CardGame.PTCG && k == "promo" -> Color(0xFFFFD36B)
        game == CardGame.YGO && k == "super" -> Color(0xFFF4F8FF)
        else -> Color(0xFFE4E7EC)
    }
    val shape = RoundedCornerShape(99.dp)
    Row(Modifier.clip(shape).background(Color.White.copy(alpha = .047f))
        .then(if (game == CardGame.YGO && k == "super") Modifier.background(Brush.linearGradient(listOf(Color(0x227FF6FF), Color(0x22FFC6F0), Color(0x22FFF3A8)))) else Modifier)
        .border(1.dp, if (game == CardGame.PTCG && k == "gold") Color(0x55FFD54A) else Color.White.copy(alpha = .11f), shape).padding(start = 9.dp, end = 12.dp, top = 3.dp, bottom = 3.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        when {
            rx.markSrc.isNotEmpty() -> PkSymbol(rx.markSrc, 34.dp, ink = rx.markInk, glow = k == "gold", height = 13.dp)
            rx.markText.isNotBlank() -> Text(rx.markText, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.Bold, fontSize = 13.sp, color = if (rx.markGold) Color(0xFFFFD54A) else Color(0xFFE4E7EC)))
        }
        val label = rarity.replaceFirstChar { it.uppercase() }
        val text = androidx.compose.ui.text.buildAnnotatedString {
            if (finish.isNotBlank()) { withStyle(androidx.compose.ui.text.SpanStyle(brush = RxFinish)) { append(finish) }; append(" · ") }
            if (shine != null) withStyle(androidx.compose.ui.text.SpanStyle(brush = shine)) { append(label) } else append(label)
        }
        Text(text, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(fontFamily = Site.Body.fontFamily, fontWeight = FontWeight.Bold, fontSize = 12.sp, letterSpacing = .03.em, color = ink))
    }
}


/** The pack on a handheld's bottom screen: its cards in one horizontal spread, face down until turned, the card on top lifted and ringed. */
@Composable
internal fun PackBinderCase(pack: PackResult, revealed: List<Int>, focus: Int, dealt: Boolean, allOpen: Boolean, busy: Boolean,
                           onShow: (Int) -> Unit, onRevealAll: () -> Unit, onNext: (() -> Unit)?, bar: (@Composable () -> Unit)? = null) {
    val n = pack.pulls.size
    val buttons = when {
        !dealt -> emptyList()
        !allOpen -> listOf(CaseButton("X", "Reveal all", gold = true, run = onRevealAll))
        onNext != null -> listOf(CaseButton("X", if (busy) "Opening\u2026" else "Open the next pack", gold = true, enabled = !busy, run = onNext))
        else -> emptyList()
    }
    ShowcaseCase(if (!dealt) "Pack · Sealed" else "Pack · ${revealed.size} of $n turned", pack.name, buttons = buttons, scroll = false) {
        if (!dealt) { Text("Tear it open on the top screen. Its cards land here in a spread.", style = TextStyle(fontFamily = Type.Sans, fontSize = 15.sp, lineHeight = 21.sp, color = Color(0xFFE4DFD3))); return@ShowcaseCase }
        // Two screens: the finish bar sits with the spread and its button (pack finish brief B5).
        if (bar != null) Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { bar(); Box(Modifier.weight(1f)) { PackSpread(pack, revealed, focus, onShow) } }
        else PackSpread(pack, revealed, focus, onShow)
    }
}

/**
 * The spread: every card of the pack in one row across the bottom screen, as big as the height allows, overlapping only when they
 * must. The card on top lifts out of the row with a gold ring. Tap a card to bring it up; drag sideways to sift through them.
 */
@Composable
private fun PackSpread(pack: PackResult, revealed: List<Int>, focus: Int, onShow: (Int) -> Unit) = BoxWithConstraints(Modifier.fillMaxSize()) {
    val n = pack.pulls.size
    if (n == 0) return@BoxWithConstraints
    val density = LocalDensity.current
    val lift = 18.dp
    val h = (maxHeight - lift - 6.dp).coerceAtLeast(40.dp)
    val w0 = h * (63f / 88f)
    val gap = 8.dp
    // Side by side when they fit; otherwise as wide as possible, each step showing a slice of the card under it.
    val w = if (w0 * n + gap * (n - 1) <= maxWidth) w0 else minOf(w0, maxWidth * .42f)
    val step = if (w * n + gap * (n - 1) <= maxWidth) w + gap else if (n > 1) (maxWidth - w) / (n - 1) else 0.dp
    val span = step * (n - 1) + w
    val x0 = (maxWidth - span) / 2
    val y0 = (maxHeight - lift - w * (88f / 63f)) / 2
    val stepPx = with(density) { step.toPx() }.coerceAtLeast(1f)
    var drag by remember { mutableFloatStateOf(0f) }
    val at by androidx.compose.runtime.rememberUpdatedState(focus)
    // The cards drop in from the top screen one after another, as if they fell through the hinge into the spread.
    val gapMs = 70; val fallMs = 460
    val drop = remember(pack) { androidx.compose.animation.core.Animatable(if (Motion.still) 1f else 0f) }
    LaunchedEffect(pack) { if (drop.value < 1f) drop.animateTo(1f, tween((n - 1) * gapMs + fallMs, easing = LinearEasing)) }
    val dropT = drop.value * ((n - 1) * gapMs + fallMs)
    val fallPx = with(density) { (maxHeight + 40.dp).toPx() }
    Box(Modifier.fillMaxSize().pointerInput(n, stepPx) {
        detectHorizontalDragGestures(onDragEnd = { drag = 0f }, onDragCancel = { drag = 0f }) { ch, dx ->
            ch.consume(); drag += dx
            val moves = (drag / maxOf(stepPx, 24f)).toInt()
            if (moves != 0) { drag -= moves * maxOf(stepPx, 24f); onShow((at + moves).coerceIn(0, n - 1)) }
        }
    }) {
        pack.pulls.forEachIndexed { i, p ->
            val on = i == focus
            val up by androidx.compose.animation.core.animateFloatAsState(if (on) 1f else 0f, label = "lift")
            val f = ((dropT - i * gapMs) / fallMs).coerceIn(0f, 1f)
            val fall = 1f - androidx.compose.animation.core.FastOutSlowInEasing.transform(f)
            val shape = RoundedCornerShape(Rule.Radius.Tag)
            Box(Modifier.offset(x = x0 + step * i, y = y0 + lift * (1f - up)).width(w).aspectRatio(63f / 88f)
                .zIndex(if (on) n + 1f else if (i < focus) i.toFloat() else (n - i).toFloat())
                .graphicsLayer { scaleX = 1f + .06f * up; scaleY = 1f + .06f * up; shadowElevation = 10.dp.toPx() * up; this.shape = shape; clip = true
                    translationY = -fall * fallPx; rotationZ = fall * (if (i % 2 == 0) -8f else 8f); alpha = if (f <= 0f) 0f else 1f }
                .border(if (on) 2.dp else 1.dp, if (on) Color(0xFFF3D494) else Color(0x40D6AD64), shape)
                .clickable { onShow(i) }
                .semantics { contentDescription = if (i in revealed) "${p.name}, turned" else "Card ${i + 1}, face down" }) {
                if (i in revealed) PullFace(p, Modifier.fillMaxSize()) else MagicBack(Modifier.fillMaxSize())
            }
        }
    }
}

/** The ring never leaves this layer for the screen behind it. */
@OptIn(androidx.compose.ui.ExperimentalComposeUiApi::class)
private fun Modifier.trapFocus(): Modifier = focusProperties { exit = { androidx.compose.ui.focus.FocusRequester.Cancel } }
