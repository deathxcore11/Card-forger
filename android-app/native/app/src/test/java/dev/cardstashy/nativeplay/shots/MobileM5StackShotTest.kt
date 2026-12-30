package dev.cardstashy.nativeplay.shots

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.click
import androidx.compose.ui.test.longClick
import com.github.takahirom.roborazzi.captureRoboImage
import dev.cardstashy.nativeplay.art.CardImageTest
import dev.cardstashy.nativeplay.engine.Card
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.engine.StackItem
import dev.cardstashy.nativeplay.ui.Anchors
import dev.cardstashy.nativeplay.ui.ForgeBoard
import dev.cardstashy.nativeplay.ui.LocalAnchors
import dev.cardstashy.nativeplay.ui.Palette
import dev.cardstashy.nativeplay.ui.TableIntents
import dev.cardstashy.nativeplay.ui.ZoneLayout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Mobile table M5, the stack card at phone size (the brief's "stack card and the right strip"): it stands 58 % of the height
 * tall against the right strip, over the right end of the board, and no tile moves when it opens (walk line 27). Step aside:
 * while a question is open and a legal target lies under it, it drops to the size that fits the strip, so the target can be
 * tapped. Pictures in table-look/m5-stack-*.png.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w844dp-h390dp-land-xxhdpi")
class MobileM5StackShotTest {
    init { dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()); CardImageTest.art = { _, _ -> null } }
    @get:org.junit.Rule val rule = androidx.compose.ui.test.junit4.createAndroidComposeRule<androidx.activity.ComponentActivity>()
    private val base = MatchState.parse(javaClass.classLoader!!.getResource("table/snap-main.json")!!.readText())!!.copy(prompt = null)
    private val me = base.viewer
    private val spear = base.me.hand.first { it.name == "Monastery Swiftspear" }
    private val cast = base.copy(stack = listOf(StackItem(7, spear.text, spear.copy(zone = "Stack"), me)),
        players = base.players.map { p -> if (p.id == me) p.copy(hand = p.hand.filter { it.id != spear.id }) else p })
    private val anchors = Anchors()
    private var st by mutableStateOf(base)
    private fun shot(name: String) { rule.waitForIdle(); rule.onRoot().captureRoboImage(File(System.getProperty("shotsDir"), "table-look/m5-stack-$name.png").path) }
    private fun tiles(of: MatchState) = of.players.flatMap { it.battlefield }.associate { it.id to anchors.rects.getValue("c${it.id}") }

    @org.junit.After fun reset() {
        dev.cardstashy.nativeplay.ui.Motion.still = false
        CardImageTest.art = null
    }

    private fun board(inspect: (Card) -> Unit = {}, pick: (Int) -> Unit = {}) {
        dev.cardstashy.nativeplay.ui.Motion.still = true
        rule.setContent {
            CompositionLocalProvider(LocalAnchors provides anchors) {
                Box(Modifier.fillMaxSize().background(Palette.Night)) {
                    ForgeBoard(st, live = true, intents = TableIntents(stack = pick), selectedHand = null, onSelectHand = {}, onInspect = inspect, onMenu = {}, handOrder = emptyList(), onHandOrder = {})
                }
            }
        }
    }

    @Test fun propagandaKeepsTheAttackersNamesClear() {
        val boards = com.google.gson.JsonParser.parseString(javaClass.getResource("/forge/ask-boards.json")!!.readText()).asJsonObject
        val payment = MatchState.parse(boards.get("propaganda").toString())!!
        st = payment
        board()
        shot("propaganda")
        val ask = anchors.rects.getValue("askline")
        val attacking = payment.me.battlefield.filter { it.attacking }
        assertEquals(4, attacking.size)
        for (card in attacking) {
            val bounds = anchors.rects.getValue("c${card.id}")
            assertTrue("${card.name} at $bounds is covered by $ask", !ask.overlaps(bounds))
        }
        assertTrue("the question must fit", "askline.cut" !in anchors.rects)
        val enchantments = payment.cpu.battlefield.filter { it.name in setOf("Propaganda", "Smothering Tithe") }
        assertEquals(2, enchantments.size)
        for (card in enchantments) assertTrue("${card.name} must keep its label on the back row", "name${card.id}" in anchors.rects)
        assertEquals("one title per permanent when art is missing", 1, rule.onAllNodesWithText("Grizzly Bears", useUnmergedTree = true).fetchSemanticsNodes().size)
        val hand = cast.me.hand.mapIndexed { i, c -> c.copy(id = 6000 + i) }
        rule.runOnUiThread { st = payment.copy(players = payment.players.map { p -> if (p.id == payment.viewer) p.copy(hand = hand) else p }) }
        shot("propaganda-hand")
        val question = anchors.rects.getValue("askline")
        for (key in hand.map { "hand${it.id}" } + payment.me.battlefield.map { "c${it.id}" } + listOf("gold", "quiet")) {
            assertTrue("fee covers $key", !question.overlaps(anchors.rects.getValue(key)))
        }
    }

    @Test fun inspectingAPermanentShowsItsCurrentStats() {
        val original = base.me.battlefield.first { it.isCreature }
        val buffed = original.copy(power = 7, toughness = 8)
        var opened: Card? = null
        board(inspect = { opened = it })
        rule.waitForIdle()
        val first = anchors.rects.getValue("c${original.id}")
        rule.onRoot().performTouchInput { longClick(first.center) }
        rule.waitForIdle()
        assertEquals(original.power, opened?.power)
        rule.runOnUiThread {
            st = base.copy(players = base.players.map { p ->
                p.copy(battlefield = p.battlefield.map { if (it.id == original.id) buffed else it })
            })
        }
        rule.waitForIdle()
        val tile = anchors.rects.getValue("c${original.id}")
        rule.onRoot().performTouchInput { longClick(tile.center) }
        rule.waitForIdle()
        assertEquals(buffed.power, opened?.power)
        assertEquals(buffed.toughness, opened?.toughness)
    }

    @Test fun spellLabelClearsTheHandAtEveryStackDepth() {
        st = cast
        board()
        for (n in listOf(1, 2, 4, 6)) {
            val spells = (1..n).map { i -> cast.stack.first().copy(id = 700 + i, text = "Spell $i", controller = cast.players.first { it.id != me }.id) }
            rule.runOnUiThread { st = cast.copy(stack = spells) }
            shot("cpu-$n")
            val label = anchors.rects.getValue("stacklabel")
            for (card in cast.me.hand) {
                val handCard = anchors.rects.getValue("hand${card.id}")
                assertTrue("depth $n, $label overlaps ${card.name} at $handCard", !label.overlaps(handCard))
            }
            if (n > 4) assertTrue("older cards must still be accessible", "stackmore" in anchors.rects)
        }
    }

    @Test fun anOlderCopyOfATriggerCanStillBeTargeted() {
        val spells = (1..6).map { i -> cast.stack.first().copy(id = 800 + i, ability = true, trigger = true) }
        val pick = spells.last().id
        st = cast.copy(stack = spells, inputType = "InputSelectTargets", selection = cast.selection.copy(stackTargets = setOf(pick)))
        val picked = mutableListOf<Int>()
        board { picked += it }
        shot("same-target")
        assertTrue("the prompt must leave the target list clear",
            !anchors.rects.getValue("askline").overlaps(anchors.rects.getValue("stacklist")))
        val item = anchors.rects["stackrow$pick"] ?: anchors.rects["stack$pick"]
        assertTrue("the actual target must be shown even when the text is identical", item != null)
        rule.onRoot().performTouchInput { click(item!!.center) }
        rule.waitForIdle()
        assertEquals(listOf(pick), picked)
    }

    @Test fun theStackCardIsBigMovesNoTileAndStepsAsideForATarget() {
        board()
        shot("shut")
        val before = tiles(base)
        val z = ZoneLayout.of(844f, 390f)
        val dp = rule.onRoot().fetchSemanticsNode().size.width / 844f
        rule.runOnUiThread { st = cast }
        shot("open")
        val card = anchors.rects.getValue("stackcard")
        assertEquals("the stack card is 58 % of the height", .58f * 390f, card.height / dp, 1.5f)
        assertTrue("it stands against the right strip, over the board: $card", card.right / dp <= z.rightStrip.x && card.left / dp >= z.board.x && card.right / dp > z.rightStrip.x - 12f)
        assertTrue("clear of the top and of the buttons' row", card.top / dp >= 8f && card.bottom / dp <= 390f - 8f)
        // Walk line 27: the stack opening moves or shrinks no tile.
        assertEquals(before, tiles(cast))
        // A question whose legal targets are clear of the card: it stays full size.
        val mine = base.me.battlefield.filter { it.isCreature }
        rule.runOnUiThread { st = cast.copy(inputType = "InputSelectTargets", message = "Select target creature", selection = cast.selection.copy(targetCards = mine.map { it.id }.toSet(), cards = emptySet(), actionable = emptySet(), min = 1, max = 1)) }
        shot("question-clear")
        assertEquals("full size while no target is under it", .58f * 390f, anchors.rects.getValue("stackcard").height / dp, 1.5f)
        // Seven creatures: the row would run under the card, so the card has stepped aside into the strip already, question or not
        // (the brief's "Phone conflicts from the full picture run", 3: the card never rests on a creature tile).
        val more = (1..4).map { i -> mine.first().copy(id = 900 + i) }
        val wide = cast.copy(players = cast.players.map { p -> if (p.id == me) p.copy(battlefield = p.battlefield + more) else p })
        rule.runOnUiThread { st = wide }
        shot("wide")
        val big = anchors.rects.getValue("stackcard")
        assertTrue("the card rests on no creature: $big", big.left / dp >= z.rightStrip.x && (mine + more).none { anchors.rects.getValue("c${it.id}").overlaps(big) })
        val full = Rect(z.rightStrip.x * dp - 170 * dp, big.top, z.rightStrip.x * dp, big.bottom)
        assertTrue("the wide row runs where the full-size card would stand", (mine + more).any { anchors.rects.getValue("c${it.id}").overlaps(full) })
        rule.runOnUiThread { st = wide.copy(inputType = "InputSelectTargets", message = "Select target creature", selection = wide.selection.copy(targetCards = (mine + more).map { it.id }.toSet(), cards = emptySet(), actionable = emptySet(), min = 1, max = 1)) }
        shot("question-under")
        val small = anchors.rects.getValue("stackcard")
        assertTrue("the card stepped aside into the strip: $small", small.left / dp >= z.rightStrip.x && small.height < .58f * 390f * dp * .8f)
        for (c in mine + more) assertTrue("${c.name} ${c.id} is clear of the card", !anchors.rects.getValue("c${c.id}").overlaps(Rect(small.left, small.top, small.right, small.bottom)))
    }
}
