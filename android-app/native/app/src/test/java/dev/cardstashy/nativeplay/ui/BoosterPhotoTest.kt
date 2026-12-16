package dev.cardstashy.nativeplay.ui

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.junit.Assume.assumeTrue

/**
 * Randall 15-16 Dec: Home showed the web photo of the Maximum Crisis booster ("thats the good one") and the opener tore the
 * drawn wrapper ("a place holder", "two diff packs"). The app's opener and Play tiles now ask for the same photo the site does.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class BoosterPhotoTest {
    /** The same address as pack-preview.js packArtUrl (URLSearchParams, '+' as %20, '*' as %2A). */
    @Test fun theAddressIsTheSites() {
        assertEquals("https://cardstashy.com/img/pack/ygo.jpg?code=macr&name=Maximum%20Crisis", BoosterPhotos.url("ygo", "MACR", "Maximum Crisis"))
        assertEquals("https://cardstashy.com/img/pack/mtg.jpg?code=bfz&name=Battle%20for%20Zendikar", BoosterPhotos.url("mtg", "bfz", "Battle for Zendikar"))
        assertEquals("https://cardstashy.com/img/pack/ptcg.jpg?code=sv8&name=Surging%20Sparks%20%2A%20%26%20%C3%A9", BoosterPhotos.url("ptcg", "sv8", "Surging Sparks * & é"))
        // A code the worker won't take is left out, as on the site.
        assertEquals("https://cardstashy.com/img/pack/mtg.jpg?name=X", BoosterPhotos.url("mtg", "pre-2024", "X"))
    }

    /** trimPackArt: the studio background goes; a picture with no plain background stays as it is. */
    @Test fun theStudioBackgroundIsTrimmed() {
        val b = Bitmap.createBitmap(400, 600, Bitmap.Config.ARGB_8888)
        Canvas(b).apply { drawColor(Color.WHITE); drawRect(100f, 100f, 300f, 500f, Paint().apply { color = Color.rgb(20, 40, 160) }) }
        val t = BoosterPhotos.trim(b)
        assertEquals(200f, t.width.toFloat(), 6f); assertEquals(400f, t.height.toFloat(), 6f)
        val busy = Bitmap.createBitmap(400, 600, Bitmap.Config.ARGB_8888)
        Canvas(busy).apply { drawColor(Color.WHITE); drawRect(0f, 0f, 20f, 20f, Paint().apply { color = Color.BLACK }) }
        assertSame(busy, BoosterPhotos.trim(busy))
    }

    /** The live Maximum Crisis photo, trimmed, saved for a look (skipped without the network). */
    @Test fun theLivePhotoTrims() {
        val bytes = runCatching { java.net.URL(BoosterPhotos.url("ygo", "macr", "Maximum Crisis")).readBytes() }.getOrNull()
        assumeTrue(bytes != null && bytes.size > 1000)
        val src = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes!!.size)
        val t = BoosterPhotos.trim(src)
        println("PHOTO ${src.width}x${src.height} -> ${t.width}x${t.height}")
        java.io.File("build/booster-photo").mkdirs()
        java.io.File("build/booster-photo/macr-src.png").outputStream().use { src.compress(Bitmap.CompressFormat.PNG, 100, it) }
        java.io.File("build/booster-photo/macr-trim.png").outputStream().use { t.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }
}
