package dev.cardstashy.nativeplay.shots

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.art.CardImageTest
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.ui.Anchors
import dev.cardstashy.nativeplay.ui.BrandMark
import dev.cardstashy.nativeplay.ui.ForgeBoard
import dev.cardstashy.nativeplay.ui.LocalAnchors
import dev.cardstashy.nativeplay.ui.Motion
import dev.cardstashy.nativeplay.ui.Palette
import dev.cardstashy.nativeplay.ui.TableIntents
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import androidx.compose.ui.unit.dp

/**
 * A table that rests may redraw a light or a pulse, but it must not build itself again each frame. On 26 Dec a real match showed 15 to 20
 * composables built again on every frame while nothing moved: the active player's whole square (its light's place was read while
 * composing), both seats' little marks, and every card you could choose. These are the same boards the real engine printed.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w844dp-h390dp-land-xhdpi")
class RebuildsTest {
    init { dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()); CardImageTest.art = { _, _ -> null } }
    @get:org.junit.Rule val rule = androidx.compose.ui.test.junit4.createComposeRule()
    @After fun back() { Rebuilds.stop(); Motion.still = false; CardImageTest.art = null }
    private val boards by lazy { JsonParser.parseString(javaClass.getResource("/forge/ask-boards.json")!!.readText()).asJsonObject }
    private fun board(n: String) = MatchState.parse(boards.get(n).toString())!!

    /** What sixty frames build again once everything has settled. */
    private fun builtIn60(content: @androidx.compose.runtime.Composable () -> Unit): Map<String, Int> {
        Motion.still = false; rule.mainClock.autoAdvance = false
        rule.setContent { CompositionLocalProvider(LocalAnchors provides Anchors()) { Box(Modifier.fillMaxSize().background(Palette.Night)) { content() } } }
        rule.mainClock.advanceTimeBy(4000)
        Rebuilds.start(); rule.mainClock.advanceTimeBy(960)
        return Rebuilds.take().also { Rebuilds.stop() }
    }
    private fun table(st: MatchState) = builtIn60 { ForgeBoard(st, live = true, intents = TableIntents(), selectedHand = null, onSelectHand = {}, onInspect = {}, onMenu = {}, handOrder = emptyList(), onHandOrder = {}) }
    private fun rests(what: String, built: Map<String, Int>) = assertTrue("$what, built again in 60 frames: ${built.entries.sortedByDescending { it.value }.take(8)}", built.values.sum() < 30)

    @Test fun `a table on your turn, at low life`() { val st = board("rebound"); rests("your turn at 4 life", table(st.copy(players = st.players.map { if (it.id == st.viewer) it.copy(life = 4) else it }))) }
    @Test fun `a hand full of cards to choose from`() = rests("cards to choose", table(board("port-town")))
    @Test fun `the little mark that breathes`() = rests("the mark", builtIn60 { BrandMark(44.dp) })
}
