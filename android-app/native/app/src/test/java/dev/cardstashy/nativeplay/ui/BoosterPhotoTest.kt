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

    /** 0.4.124 on Randall's phone (16 Dec): the set page's Open Pack simulator (Ascended Heroes) still tore the drawn pack. */
    @Test fun theSimulatorAsksForThePhoto() {
        val j = com.google.gson.JsonParser.parseString("""{"game":"ptcg","code":"me02.5","name":"Ascended Heroes","picks":[],
            "sources":["https://cardstashy.com/img/pack/ptcg.jpg?name=Ascended%20Heroes","https://assets.tcgdex.net/en/me/me02.5/logo.webp"],
            "template":{"art":"https://cardstashy.com/assets/packs/art/ptcg-me02.5.webp","x":50,"y":40,"logo":"","sub":""},
            "shop":{"lines":[],"title":"","text":"","failTitle":"","failText":"","ok":"","cancel":"","url":""}}""").asJsonObject
        val pack = simPack(j)
        assertEquals(listOf("https://cardstashy.com/img/pack/ptcg.jpg?name=Ascended%20Heroes"), BoosterPhotos.of(pack))
    }

    /** 16 Dec: TCGdex answered 503 for Ascended Heroes' cards (pack cards and card page blank); the site's own copy stands in. */
    @Test fun aTcgdexPictureHasTheSitesCopyBehindIt() {
        fun alt(u: String) = dev.cardstashy.nativeplay.art.CardArt.TcgdexFallback.fallback(okhttp3.HttpUrl.Companion.run { u.toHttpUrl() })?.toString()
        assertEquals("https://cardstashy.com/img/ptcg/l/me02.5-065.jpg?v=2", alt("https://assets.tcgdex.net/en/me/me02.5/065/high.webp"))
        assertEquals("https://cardstashy.com/img/ptcg/s/sv08-123.jpg?v=2", alt("https://assets.tcgdex.net/en/sv/sv08/123/low.webp"))
        assertEquals(null, alt("https://assets.tcgdex.net/en/me/me02.5/logo.webp"))
        assertEquals(null, alt("https://cards.scryfall.io/normal/front/a/b/ab.jpg"))
    }

    /** The real client, live: a card picture from TCGdex arrives whether TCGdex answers or not (skipped without the network). */
    @Test fun theLiveCardPictureArrives() {
        val r = runCatching { dev.cardstashy.nativeplay.art.CardArt.client.newCall(okhttp3.Request.Builder().url("https://assets.tcgdex.net/en/me/me02.5/065/high.webp").build()).execute() }.getOrNull()
        assumeTrue(r != null)
        r!!.use { println("LIVECARD ${it.code} ${it.request.url} ${it.header("Content-Type")} ${it.body?.bytes()?.size}"); assertEquals(200, it.code) }
    }
}
