package dev.cardstashy.nativeplay.ui

import android.content.Context
import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.Image
import dev.cardstashy.nativeplay.R
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

// The web table's glass and gold (play-forge-table.css): panel #1b1b1f→#0e0e11, hairline #d6ad6452, gold #d6ad64 / #e8b95b.
object Palette {
    val Gold = Color(0xFFD6AD64)
    val GoldBright = Color(0xFFE8B95B)
    val GoldDeep = Color(0xFF9A7A35)
    val Hairline = Color(0x52D6AD64)
    val PanelTop = Color(0xF51B1B1F)
    val PanelBottom = Color(0xF70E0E11)
    val Ink = Color(0xFFF3EBDD)
    val InkSoft = Color(0xFFB9AE9C)
    val Red = Color(0xFFE0533F)
    val Night = Color(0xFF0C0C0E)
}

/** The opening screen (loading brief L1): the app's own dark felt with a soft gold light, never playmat art (Randall 12 Nov). */
object Felt {
    val Top = Color(0xFF141924)
    val Bottom = Color(0xFF0A0C11)
    val GoldGlow = Color(0x29E3C070)
    val BlueGlow = Color(0x128FD8FF)
    val Track = Color(0x1FFFFFFF)
    val GoldLow = Color(0xFFB98D3A)
    val GoldHigh = Color(0xFFFFF3CF)
    val Dim = Color(0xFF9AA2B1)
    val BackTop = Color(0xFF232838)
    val BackBottom = Color(0xFF12151E)
    val Shadow = Color(0xA6000000)
}

/** Deck stage, wallet, navigation and deck selection. */
internal object PlayColors {
    val Ink = Color(0xFFFBF3DF)
    val Soft = Color(0xFFD9CFBB)
    val Gold = Color(0xFFF2CF7E)
    val Deep = Color(0xFF12141B)
    val Bleed = Color(0xFF0B0D12)
    val Backdrop = Color(0xFF0D1016)
    val TileTop = Color(0xFF161921)
    val TileBottom = Color(0xFF101218)
    val Foot = Color(0xFF080A0E)
    val DeckEdge = Color(0xFFE5C47E)
    val DeckShade = Color(0xFF08090C)
    val CardFace = Color(0xFFECEAE4)
    val ButtonInk = Color(0xFF1A1408)
    val ButtonMuted = Color(0xFF2A2318)
    val ButtonLight = Color(0xFFFFF6E0)
    val Quest = Color(0xFFF6EEDB)
    val StoryText = Color(0xFFF4EFE6)
    val StoryDetail = Color(0xFFAEB3BE)
    val StoryIce = Color(0xFF9FD0F0)
    val NavMuted = Color(0xFFA9A599)
    val NavWarm = Color(0xFFF2E2BE)
    val Cream = Color(0xFFF7F0E0)
    val Coin = Color(0xFFEFC775)
    val Common = Color(0xFF8F959E)
    val Uncommon = Color(0xFFD3DDE5)
    val Rare = Color(0xFFE5BE66)
    val Mythic = Color(0xFFE8793F)
    val SealRim = Color(0xFF3A2A10)
    val SealInk = Color(0xFF1B140A)
    val PlateShade = Color(0xFF0A0A0C)
    val PlatePower = Color(0xFFF0C27A)
}

/** Battlefield, stack and mana. These colours stay fixed over card art in every theme. */
internal object TableColors {
    val Gold = Color(0xFFF3D27E)
    val Ice = Color(0xFF5CC8FF)
    val Flame = Color(0xFFFF5A4A)
    val Ember = Color(0xFFFF9A7A)
    val Tag = Color(0xFFE8C36F)
    val TagLight = Color(0xFFF0CF85)
    val TagBase = Color(0xFF0C0E16)
    val Pay = Color(0xFFFFD98A)
    val Target = Color(0xFFFF9D5C)
    val Danger = Color(0xFFFF7A6B)
    val Violet = Color(0xFFB79CFF)
    val Warning = Color(0xFFFFB4A8)
    val GoldInk = Color(0xFF1B1406)
    val GoldSoft = Color(0xFFE3C070)
    val ActivateTop = Color(0xFFF0D48A)
    val ActivateBottom = Color(0xFFC79A3E)
    val Parchment = Color(0xFFEEE6D4)
    val Light = Color(0xFFF3E9D2)
    val Subtle = Color(0xFFCFC6B2)
    val CastGold = Color(0xFFE9C98A)
    val Flight = Color(0xFFF08A5D)
    val FlightEdge = Color(0xFF2A2F3A)
    val MulliganTop = Color(0xFF15171D)
    val MulliganBase = Color(0xFF0B0C10)
    val MulliganText = Color(0xFFE6DCC6)
    val MulliganGold = Color(0xFFC4903A)
    val Shade = Color(0xFF0C0D12)
    val Peek = Color(0xFF06070D)
    val PeekTop = Color(0xFF1A1E2B)
    val PeekBottom = Color(0xFF0E1017)
    val PeekEdge = Color(0xFF3A4260)
    val PeekRaised = Color(0xFF151926)
    val PeekInset = Color(0xFF0A0B12)
    val Reader = Color(0xFF141210)
    val ReaderSoft = Color(0xFFD8C9A6)
    val ReaderTitle = Color(0xFFF3E7C6)
    val Zone = Color(0xFF090C14)
    val ZoneTitle = Color(0xFFE8D3A0)
    val ZoneRim = Color(0xFFE8C77A)
    val ZoneDetail = Color(0xFF9A96A8)
    val ZoneIce = Color(0xFF7FD3FF)
    val SagaInk = Color(0xFF1C1405)
    val SagaMuted = Color(0xFF8E8A80)
    val SagaBase = Color(0xFF10131D)
    val SagaGlow = Color(0xFFFFF2C6)
    val SagaGold = Color(0xFFA9822F)
    val TimerGold = Color(0xFFF2C46F)
    val TimerBlue = Color(0xFF9DB4D8)
    val TimerDark = Color(0xFF120E08)
    val TimerWarning = Color(0xFFFFD9CF)
    val HoldShade = Color(0xFF140D0B)
    val HoldText = Color(0xFFFFD4C6)
    val ManaWhite = Color(0xFFF3ECD0)
    val ManaBlue = Color(0xFF9FD3F2)
    val ManaBlack = Color(0xFFB7ADB4)
    val ManaRed = Color(0xFFF2A58C)
}

/** Prompts, dialogs and collection tools. */
internal object SheetColors {
    val Base = Color(0xFF0D0F14)
    val Raised = Color(0xFF151821)
    val Hairline = Color(0xFF2B3040)
    val Panel = Color(0xFF1D1F29)
    val Ghost = Color(0xFF1F232B)
    val GhostEdge = Color(0xFF2A2F39)
    val Muted = Color(0xFF9B9CA8)
    val GoldTop = Color(0xFFF2D496)
    val GoldBottom = Color(0xFFA67C34)
    val Warning = Color(0xFFFFB86B)
    val Caution = Color(0xFFF0A261)
    val Success = Color(0xFF7FD1A0)
    val Reward = Color(0xFFE6C873)
    val Error = Color(0xFFF07C7C)
    val ErrorText = Color(0xFFF6B3B3)
    val Good = Color(0xFF6FD29A)
    val PriceDown = Color(0xFF6FD3A0)
    val Report = Color(0xFF3A3150)
    val ShelfTop = Color(0xFF1B1F2A)
    val ShelfBottom = Color(0xFF12151C)
    val ShelfInset = Color(0xFF141820)
}

/** Card inspection and playability labels. */
internal object DeskColors {
    val Base = Color(0xFF0B0E15)
    val Card = Color(0xFF1B2230)
    val AlertInk = Color(0xFF14090A)
    val Note = Color(0xFF121620)
    val Text = Color(0xFFE4E7EA)
    val Ok = Color(0xFFC79A2E)
    val OkText = Color(0xFFFFE9B0)
    val No = Color(0xFFC9D2D6)
    val NoText = Color(0xFFD5DCDF)
    val Ask = Color(0xFFFF9D4D)
    val AskText = Color(0xFFFFD9B8)
    val Stack = Color(0xFF7FD4FF)
    val StackText = Color(0xFFCFEEFF)
    val Quiet = Color(0xFFB9C4C6)
}

/** Playmat lighting, match effects and victory highlights. */
internal object MatColors {
    val Sweep = Color(0xFFFFF0C8)
    val Forge = Color(0xFFFFB46A)
    val ForgeEnemy = Color(0xFFFF5A2A)
    val ForgeWin = Color(0xFFFF8A3A)
    val ForgeFlash = Color(0xFFFFE2B0)
    val Archive = Color(0xFFCFDCFF)
    val ArchiveEnemy = Color(0xFF6F9CFF)
    val ArchiveWin = Color(0xFF8FD0FF)
    val ArchiveFlash = Color(0xFFEEF8FF)
    val Temple = Color(0xFFD8F08A)
    val TempleEnemy = Color(0xFF6FD0A0)
    val TempleWin = Color(0xFFB9F07A)
    val TempleFlash = Color(0xFFFFF6C8)
    val Stars = Color(0xFFF3E2B8)
    val StarsEnemy = Color(0xFF9C8CFF)
    val StarsWin = Color(0xFFB9A8FF)
    val Moon = Color(0xFFDCE4F2)
    val Cold = Color(0xFF7FA8E0)
    val Sun = Color(0xFFFFE08A)
    val Sky = Color(0xFFBFD8FF)
    val Amber = Color(0xFFFFC27A)
    val Crimson = Color(0xFFD8324A)
    val KeldonSun = Color(0xFFFFC870)
    val KeldonRed = Color(0xFFFF5038)
    val SkyWhite = Color(0xFFEEF6FF)
    val WildGreen = Color(0xFF6FD08A)
    val Brass = Color(0xFFC9A24A)
    val Candle = Color(0xFFFFC98A)
    val MoonBlue = Color(0xFF9FB8E8)
    val Lantern = Color(0xFFFFB860)
    val CityBlue = Color(0xFF5F8FE0)
    val Water = Color(0xFF6FC0F0)
    val Charcoal = Color(0xFFD8D8D8)
    val Plain = Color(0xFFFFE4B8)
    val Hit = Color(0xFFF0564E)
    val Coral = Color(0xFFFF6A4A)
    val Clock = Color(0xFF0A1430)
    val Ember = Color(0xFFFFA040)
    val Firefly = Color(0xFFE6FF7A)
    val Star = Color(0xFFD8CCFF)
    val Mist = Color(0xFFCFE4FF)
    val Dust = Color(0xFFFFF3D0)
    val Pool = Color(0xFF0A1830)
    val Ripple = Color(0xFFCFE8FF)
    val Crack = Color(0xFFFF5A1A)
    val Lava = Color(0xFFFFB060)
    val Smoke = Color(0xFF8A8478)
    val Spark = Color(0xFFFF9A3A)
    val Spray = Color(0xFFDFF1FF)
    val Leaf = Color(0xFF8FD45A)
    val Neutral = Color(0xFF808080)
    val Dim = Color(0xFF30333A)
}

object Type {
    val Cinzel = FontFamily(Font(R.font.cinzel_semibold, FontWeight.SemiBold), Font(R.font.cinzel_bold, FontWeight.Bold))
    val Sans = FontFamily(Font(R.font.dmsans_regular, FontWeight.Normal), Font(R.font.dmsans_semibold, FontWeight.SemiBold), Font(R.font.dmsans_bold, FontWeight.Bold))
    val Title = TextStyle(fontFamily = Cinzel, fontWeight = FontWeight.Bold, fontSize = 20.sp, color = Palette.Ink)
    val Label = TextStyle(fontFamily = Sans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = Palette.Ink)
    val Body = TextStyle(fontFamily = Sans, fontWeight = FontWeight.Normal, fontSize = 12.sp, color = Palette.InkSoft, lineHeight = 16.sp)
}

/** A glass panel: dark gradient, gold hairline, soft shadow. No live blur behind moving cards. */
fun Modifier.glass(radius: Dp = 14.dp, edge: Color = Palette.Hairline): Modifier {
    val shape = RoundedCornerShape(radius)
    // "Frosted glass" off: plain solid panels (the web's cardstashy-glass "off").
    if (!AppSettings.glass) return this.clip(shape).background(Palette.PanelBottom).border(1.dp, edge, shape)
    return this.shadow(18.dp, shape, ambientColor = Color.Black, spotColor = Color.Black)
        .clip(shape)
        .background(Brush.verticalGradient(listOf(Palette.PanelTop, Palette.PanelBottom)))
        .border(1.dp, edge, shape)
}

fun goldButtonBrush(enabled: Boolean) = if (enabled) Brush.verticalGradient(listOf(Color(0xFFF2CF7E), Color(0xFFD6AD64), Color(0xFFA9802F)))
    else Brush.verticalGradient(listOf(Color(0xFF4A4339), Color(0xFF2E2A24)))

/** Bitmaps from the app's assets (card art, mats, banners), decoded off the main thread and kept in memory. */
object AssetImages {
    private val cache = object : LruCache<String, ImageBitmap>(48 * 1024 * 1024) {
        override fun sizeOf(key: String, value: ImageBitmap) = value.width * value.height * 4
    }
    fun cached(path: String): ImageBitmap? = cache.get(path)
    suspend fun load(context: Context, path: String, maxWidth: Int = 0): ImageBitmap? {
        val key = "$path@$maxWidth"
        cache.get(key)?.let { return it }
        return withContext(Dispatchers.IO) {
            try {
                val opts = BitmapFactory.Options()
                if (maxWidth > 0) {
                    opts.inJustDecodeBounds = true
                    context.assets.open(path).use { BitmapFactory.decodeStream(it, null, opts) }
                    var s = 1; while (opts.outWidth / (s * 2) >= maxWidth) s *= 2
                    opts.inJustDecodeBounds = false; opts.inSampleSize = s
                }
                context.assets.open(path).use { BitmapFactory.decodeStream(it, null, opts) }?.asImageBitmap()?.also { cache.put(key, it) }
            } catch (_: Exception) { null }
        }
    }
}

@Composable
fun AssetImage(path: String?, modifier: Modifier = Modifier, maxWidth: Int = 0, contentScale: ContentScale = ContentScale.Crop, shape: Shape? = null) {
    val context = LocalContext.current
    val image by produceState(initialValue = path?.let { AssetImages.cached("$it@$maxWidth") }, path, maxWidth) {
        value = path?.let { AssetImages.load(context, it, maxWidth) }
    }
    val m = if (shape != null) modifier.clip(shape) else modifier
    image?.let { Image(it, null, m, contentScale = contentScale) } ?: Box(m)
}

@Composable
fun Backdrop(path: String, dim: Float = .45f, content: @Composable BoxScope.() -> Unit) {
    Box(Modifier.fillMaxSize().background(Palette.Night)) {
        AssetImage(path, Modifier.fillMaxSize(), maxWidth = 1600)
        Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Color.Black.copy(alpha = dim * .4f), Color.Black.copy(alpha = dim + .3f)))))
        content()
    }
}
