package dev.cardstashy.nativeplay.shots

import android.graphics.BitmapFactory
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import com.github.takahirom.roborazzi.captureRoboImage
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.art.CardImageTest
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.ui.Anchors
import dev.cardstashy.nativeplay.ui.CardInspect
import dev.cardstashy.nativeplay.ui.DecisionDock
import dev.cardstashy.nativeplay.ui.DockReplies
import dev.cardstashy.nativeplay.ui.ForgeBoard
import dev.cardstashy.nativeplay.ui.LocalAnchors
import dev.cardstashy.nativeplay.ui.Palette
import dev.cardstashy.nativeplay.ui.PlaymatScene
import dev.cardstashy.nativeplay.ui.TableIntents
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Randall's 28 Nov screenshots redrawn on Forge's own snapshots of the same moments (WarpLookProbe, real engine): the look at four
 * cards, the warp effect on your side, and on the CPU's side as he saw it (the same Forge card moved to the CPU's command zone), and
 * the effect opened. Phone 844 × 390, Thor's top screen 960 × 540, the unfolded Fold 884 × 796. Desktop renders with Scryfall's real
 * card pictures (app/build/shot-art/scry, fetched by the thread); never device proof.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class WarpLookShotTest {
    init { dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()) }
    private val art = File(System.getProperty("shotsDir")!!).parentFile.resolve("app/build/shot-art/scry")
    private fun raw(s: String) = javaClass.classLoader!!.getResource("table/snap-$s.json")!!.readText()

    /** The warp's effect moved to the CPU's command zone, as Randall's match had it. */
    private fun cpuSide(json: String): String {
        val o = JsonParser.parseString(json).asJsonObject
        val ps = o.getAsJsonArray("players")
        val mine = ps[0].asJsonObject.getAsJsonObject("zones").getAsJsonObject("Command")
        val theirs = ps[1].asJsonObject.getAsJsonObject("zones").getAsJsonObject("Command")
        val cards = mine.getAsJsonArray("cards")
        cards.forEach { c -> c.asJsonObject.addProperty("owner", 1); c.asJsonObject.addProperty("controller", 1) }
        theirs.add("cards", cards); theirs.addProperty("count", cards.size())
        mine.add("cards", com.google.gson.JsonArray()); mine.addProperty("count", 0)
        return o.toString()
    }

    private val sizes = listOf(844 to 390, 960 to 540, 884 to 796)

    @Test fun shots() {
        dev.cardstashy.nativeplay.ui.Motion.still = true
        CardImageTest.art = { name, crop ->
            val f = art.resolve(name.lowercase().replace(' ', '-') + (if (crop) "-art_crop" else "-normal") + ".jpg")
            if (f.exists()) BitmapFactory.decodeFile(f.path)?.asImageBitmap() else null
        }
        val boards = listOf("look" to MatchState.parse(raw("warp-look"))!!, "effect-yours" to MatchState.parse(raw("warp-effect"))!!,
            "effect-cpu" to MatchState.parse(cpuSide(raw("warp-effect")))!!)
        for ((w, h) in sizes) {
            RuntimeEnvironment.setQualifiers("w${w}dp-h${h}dp-land-xxhdpi")
            for ((name, st) in boards) shot("warp-$name-${w}x$h") { u ->
                ForgeBoard(st, live = true, intents = TableIntents(), selectedHand = null, onSelectHand = {}, onInspect = {}, onMenu = {}, handOrder = emptyList(), onHandOrder = {})
                DecisionDock(st, live = true, intents = TableIntents(), onInspect = {}, u = u, replies = DockReplies(skipAmounts = {}))
            }
            // The stack card itself (Kithkin's long trigger) with the question not yet drawn over it.
            shot("warp-stack-${w}x$h") { _ ->
                ForgeBoard(boards[0].second, live = true, intents = TableIntents(), selectedHand = null, onSelectHand = {}, onInspect = {}, onMenu = {}, handOrder = emptyList(), onHandOrder = {})
            }
            val cpu = boards[2].second
            shot("warp-effect-open-${w}x$h") { _ ->
                ForgeBoard(cpu, live = true, intents = TableIntents(), selectedHand = null, onSelectHand = {}, onInspect = {}, onMenu = {}, handOrder = emptyList(), onHandOrder = {})
                CardInspect(cpu.cpu.command.single(), cpu.viewer) {}
            }
        }
        CardImageTest.art = null
    }

    private fun shot(name: String, content: @androidx.compose.runtime.Composable (Float) -> Unit) {
        captureRoboImage(File(System.getProperty("shotsDir"), "table/$name.png").path) {
            val anchors = remember { Anchors() }
            CompositionLocalProvider(LocalAnchors provides anchors) {
                BoxWithConstraints(Modifier.fillMaxSize().background(Palette.Night)) {
                    val u = minOf(maxWidth.value / 844f, maxHeight.value / 390f)
                    PlaymatScene(Modifier.fillMaxSize())
                    content(u)
                }
            }
        }
    }
}
