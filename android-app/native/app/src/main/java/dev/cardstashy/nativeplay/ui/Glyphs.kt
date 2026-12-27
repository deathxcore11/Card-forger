package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.layout.size
import androidx.compose.ui.graphics.Matrix
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.unit.dp

/**
 * One symbol: a flat, solid shape in one colour, the way Magic cuts its own set symbols (Randall, 26 Dec: "more simple and elegant").
 * Drawn on a 256 grid. [turn]: turned by this many degrees about its middle. [even]: overlapping shapes cut holes.
 */
internal class Glyph(private val d: String, private val turn: Float = 0f, private val even: Boolean = false) {
    private fun parse(s: String) = PathParser().parsePathString(s).toPath().apply {
        if (even) fillType = PathFillType.EvenOdd
        if (turn != 0f) transform(Matrix().apply { translate(128f, 128f); rotateZ(turn); translate(-128f, -128f) }) }
    /** The shape on its 256 grid. */
    val path: Path by lazy { parse(d) }

    /** The shape as an icon in [ink]. */
    fun vector(ink: androidx.compose.ui.graphics.Color): ImageVector = ImageVector.Builder(defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 256f, viewportHeight = 256f)
        .addGroup(rotate = turn, pivotX = 128f, pivotY = 128f).addPath(addPathNodes(d), pathFillType = if (even) PathFillType.EvenOdd else PathFillType.NonZero, fill = SolidColor(ink)).clearGroup().build()
}

/** The app's symbols. The places are Phosphor Icons' solid set (MIT, see Licences); the coin, the seal and the pack are ours and share one star. */
internal object Glyphs {
    val Home = Glyph("M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z")
    val Chest = Glyph("M240,124v68a16,16,0,0,1-16,16H32a16,16,0,0,1-16-16V124a4,4,0,0,1,4-4H56v64a8,8,0,0,0,8.53,8A8.17,8.17,0,0,0,72,183.73V120h40v20a4,4,0,0,0,4,4h24a4,4,0,0,0,4-4V120h40v64a8,8,0,0,0,8.53,8,8.17,8.17,0,0,0,7.47-8.25V120h36A4,4,0,0,1,240,124ZM184,40H72A56,56,0,0,0,16,96v4a4,4,0,0,0,4,4H56V64.27A8.17,8.17,0,0,1,63.47,56,8,8,0,0,1,72,64v40h40V92a4,4,0,0,1,4-4h24a4,4,0,0,1,4,4v12h40V64.27A8.17,8.17,0,0,1,191.47,56,8,8,0,0,1,200,64v40h36a4,4,0,0,0,4-4V96A56,56,0,0,0,184,40Z")
    val Cards = Glyph("M200,88V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V88A16,16,0,0,1,40,72H184A16,16,0,0,1,200,88Zm16-48H64a8,8,0,0,0,0,16H216V176a8,8,0,0,0,16,0V56A16,16,0,0,0,216,40Z", 90f)
    val Shop = Glyph("M239.89,198.12l-14.26-120a16,16,0,0,0-16-14.12H176a48,48,0,0,0-96,0H46.33a16,16,0,0,0-16,14.12l-14.26,120A16,16,0,0,0,20,210.6a16.13,16.13,0,0,0,12,5.4H223.92A16.13,16.13,0,0,0,236,210.6,16,16,0,0,0,239.89,198.12ZM128,32a32,32,0,0,1,32,32H96A32,32,0,0,1,128,32Z")
    val Cup = Glyph("M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z")
    val Search = Glyph("M168,112a56,56,0,1,1-56-56A56,56,0,0,1,168,112Zm61.66,117.66a8,8,0,0,1-11.32,0l-50.06-50.07a88,88,0,1,1,11.32-11.31l50.06,50.06A8,8,0,0,1,229.66,229.66ZM112,184a72,72,0,1,0-72-72A72.08,72.08,0,0,0,112,184Z")
    val Scan = Glyph("M224,40V80a8,8,0,0,1-16,0V48H176a8,8,0,0,1,0-16h40A8,8,0,0,1,224,40ZM80,208H48V176a8,8,0,0,0-16,0v40a8,8,0,0,0,8,8H80a8,8,0,0,0,0-16Zm136-40a8,8,0,0,0-8,8v32H176a8,8,0,0,0,0,16h40a8,8,0,0,0,8-8V176A8,8,0,0,0,216,168ZM40,88a8,8,0,0,0,8-8V48H80a8,8,0,0,0,0-16H40a8,8,0,0,0-8,8V80A8,8,0,0,0,40,88Zm32-8v96a8,8,0,0,0,8,8h96a8,8,0,0,0,8-8V80a8,8,0,0,0-8-8H80A8,8,0,0,0,72,80Z")
    val Library = Glyph("M224,104v96a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V104A16,16,0,0,1,48,88H208A16,16,0,0,1,224,104ZM56,72H200a8,8,0,0,0,0-16H56a8,8,0,0,0,0,16ZM72,40H184a8,8,0,0,0,0-16H72a8,8,0,0,0,0,16Z")
    val Coin = Glyph("M16 128a112 112 0 1 0 224 0a112 112 0 1 0 -224 0ZM38 128a90 90 0 1 0 180 0a90 90 0 1 0 -180 0ZM51 128a77 77 0 1 0 154 0a77 77 0 1 0 -154 0ZM128.0 80.0 L141.2 111.8 L175.6 114.5 L149.4 137.0 L157.4 170.5 L128.0 152.5 L98.6 170.5 L106.6 137.0 L80.4 114.5 L114.8 111.8Z", even = true)
    val Seal = Glyph("M240,128c0,10.44-7.51,18.27-14.14,25.18-3.77,3.94-7.67,8-9.14,11.57-1.36,3.27-1.44,8.69-1.52,13.94-.15,9.76-.31,20.82-8,28.51s-18.75,7.85-28.51,8c-5.25.08-10.67.16-13.94,1.52-3.57,1.47-7.63,5.37-11.57,9.14C146.27,232.49,138.44,240,128,240s-18.27-7.51-25.18-14.14c-3.94-3.77-8-7.67-11.57-9.14-3.27-1.36-8.69-1.44-13.94-1.52-9.76-.15-20.82-.31-28.51-8s-7.85-18.75-8-28.51c-.08-5.25-.16-10.67-1.52-13.94-1.47-3.57-5.37-7.63-9.14-11.57C23.51,146.27,16,138.44,16,128s7.51-18.27,14.14-25.18c3.77-3.94,7.67-8,9.14-11.57,1.36-3.27,1.44-8.69,1.52-13.94.15-9.76.31-20.82,8-28.51s18.75-7.85,28.51-8c5.25-.08,10.67-.16,13.94-1.52,3.57-1.47,7.63-5.37,11.57-9.14C109.73,23.51,117.56,16,128,16s18.27,7.51,25.18,14.14c3.94,3.77,8,7.67,11.57,9.14,3.27,1.36,8.69,1.44,13.94,1.52,9.76.15,20.82.31,28.51,8s7.85,18.75,8,28.51c.08,5.25.16,10.67,1.52,13.94,1.47,3.57,5.37,7.63,9.14,11.57C232.49,109.73,240,117.56,240,128ZM128.0 81.0 L141.2 112.8 L175.6 115.5 L149.4 138.0 L157.4 171.5 L128.0 153.5 L98.6 171.5 L106.6 138.0 L80.4 115.5 L114.8 112.8Z", even = true)
    val Pack = Glyph("M64 20H192A10 10 0 0 1 202 30V226A10 10 0 0 1 192 236H64A10 10 0 0 1 54 226V30A10 10 0 0 1 64 20Z M54 54H202V66H54Z M54 190H202V202H54ZM128.0 89.0 L139.1 115.7 L167.9 118.0 L146.0 136.8 L152.7 165.0 L128.0 149.9 L103.3 165.0 L110.0 136.8 L88.1 118.0 L116.9 115.7Z", even = true)
}

/** One symbol in [ink], [size] square. */
@androidx.compose.runtime.Composable
internal fun GlyphMark(glyph: Glyph, ink: androidx.compose.ui.graphics.Color, size: androidx.compose.ui.unit.Dp, modifier: androidx.compose.ui.Modifier = androidx.compose.ui.Modifier) =
    androidx.compose.foundation.Canvas(modifier.size(size)) { val k = this.size.width / 256f; withTransform({ scale(k, k, androidx.compose.ui.geometry.Offset.Zero) }) { drawPath(glyph.path, ink) } }
