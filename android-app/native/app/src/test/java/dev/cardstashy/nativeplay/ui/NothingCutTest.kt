package dev.cardstashy.nativeplay.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.width
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The 15 December bug hunt's cut labels and covered buttons (app-finds-1215.md A1, A2, A3), with the words that were cut then. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE) // real text measuring
@Config(sdk = [35])
class NothingCutTest {
    @get:Rule val rule = createComposeRule()
    @Before fun set() { dev.cardstashy.nativeplay.art.CardArt.init(RuntimeEnvironment.getApplication()); Motion.still = true }
    @After fun back() { Motion.still = false; CollectionWrites.toast.value?.let { CollectionWrites.dismiss(it) } }

    private fun whole(text: String) {
        val node = rule.onNodeWithText(text, useUnmergedTree = true)
        val out = mutableListOf<TextLayoutResult>(); node.fetchSemanticsNode().config.getOrNull(SemanticsActions.GetTextLayoutResult)?.action?.invoke(out)
        val r = out.single(); assertTrue("$text is cut", (0 until r.lineCount).none { r.isLineEllipsized(it) || r.getLineRight(it) - r.getLineLeft(it) > r.size.width + 1f } && r.getLineBottom(r.lineCount - 1) <= r.size.height + 1f)
    }

    // A2: the fifth lobby tab read "Rar"
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi") fun lobbyTabs360() = lobbyTabs()
    @Test @Config(qualifiers = "w390dp-h844dp-xhdpi") fun lobbyTabs390() = lobbyTabs()
    private fun lobbyTabs() {
        val words = listOf("Mine", "Precons", "Community", "Meta", "Random")
        // The lobby's page keeps 16 at the sides and the row 3 inside its line.
        rule.setContent { Box(Modifier.fillMaxSize().padding(horizontal = 16.dp)) { TabsRow(5, Modifier.fillMaxWidth().padding(3.dp).then(Modifier)) { tab -> words.forEach { w -> Box(tab.padding(horizontal = 4.dp), contentAlignment = Alignment.Center) { Text(w, maxLines = 1, softWrap = false, style = TextStyle(fontFamily = Site.Manrope, fontSize = 13.sp)) } } } } }
        rule.waitForIdle()
        val right = rule.onNodeWithText("Random").getUnclippedBoundsInRoot().right.value
        assertTrue("Random ends at $right", right <= RuntimeEnvironment.getApplication().resources.configuration.screenWidthDp - 16)
        words.forEach(::whole)
    }

    @Test fun `tabs are equal while every word fits, else each has its own`() {
        assertEquals(listOf(100, 100, 100), tabWidths(listOf(40, 90, 60), 300))
        assertEquals(listOf(50, 120, 130), tabWidths(listOf(40, 110, 120), 300))
        assertEquals("too wide: the row scrolls", listOf(140, 110, 120), tabWidths(listOf(140, 110, 120), 300))
        assertEquals(301, tabWidths(listOf(1, 1, 1), 301).sum())
    }

    // A1: "7 cards imported." lay on Collection's menu
    @Test @Config(qualifiers = "w390dp-h844dp-xhdpi") fun `a message stands clear above the menu`() {
        page { CollectionNav(CollectionTab.CARDS, scan = true) {} }
        CollectionWrites.show("7 cards imported."); rule.waitForIdle()
        val toast = rule.onNodeWithTag("siteToast").getUnclippedBoundsInRoot(); val bar = rule.onNodeWithTag("glassBar").getUnclippedBoundsInRoot()
        assertTrue("message ends at ${toast.bottom}, the menu starts at ${bar.top}", toast.bottom <= bar.top)
        whole("7 cards imported.")
    }

    @Test @Config(qualifiers = "w390dp-h844dp-xhdpi") fun `over an open sheet a message is at the head, off the sheet's buttons`() {
        page { CollectionNav(CollectionTab.CARDS, scan = true) {}; SiteSheet("Import collection", null, {}) { Text("Import") } }
        CollectionWrites.show("Saved CardStashy_2026_collection.csv to Downloads."); rule.waitForIdle()
        val toast = rule.onNodeWithTag("siteToast").getUnclippedBoundsInRoot()
        assertTrue("message is at ${toast.top}", toast.top.value < 60)
    }
    private fun page(foot: @Composable () -> Unit) = rule.setContent { Box(Modifier.fillMaxSize(), contentAlignment = Alignment.BottomCenter) { foot(); CollectionWritesHost(null) } }

    // A3: "Yu-Gi-Oh! · Advanced (T" beside the ... button, and a warning cut mid-word
    @Test @Config(qualifiers = "w360dp-h640dp-xhdpi") fun deckTags360() = deckTags()
    @Test @Config(qualifiers = "w390dp-h844dp-xhdpi") fun deckTags390() = deckTags()
    private fun deckTags() {
        val tags = listOf("My deck", "Yu-Gi-Oh! · Advanced (TCG)", "Attacks need Grass, Metal Energy, but this deck has only Fire Energy")
        rule.setContent { DsHero(null, emptyList(), "", tags.mapIndexed { i, t -> DeckEyebrow(if (i == 0) "badge" else "chip", t, "", i == 0, "", null, emptyList()) }, "Blue-Eyes", "", emptyList(), null, wide = false, screen = 360.dp, reduced = true,
            back = DsHeroButton(null, "Back", "‹") {}, more = DsHeroButton(null, "More") {}, onStat = {}, review = {}, compact = true) }
        rule.waitForIdle()
        val back = rule.onNodeWithContentDescription("Back").getUnclippedBoundsInRoot(); val more = rule.onNodeWithContentDescription("More").getUnclippedBoundsInRoot()
        for (t in tags) { val b = rule.onNodeWithText(t, useUnmergedTree = true).getUnclippedBoundsInRoot(); assertTrue("$t: $b", b.left >= back.right && b.right <= more.left && b.width.value > 20); whole(t) }
    }
}
