package dev.cardstashy.nativeplay.shots

import androidx.activity.ComponentActivity
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToIndexAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.size
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.click
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.github.takahirom.roborazzi.captureRoboImage
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.SavedInputs
import dev.cardstashy.nativeplay.account.Http
import dev.cardstashy.nativeplay.play.CardFacts
import dev.cardstashy.nativeplay.play.DeckEdit
import dev.cardstashy.nativeplay.play.RandomBuild
import dev.cardstashy.nativeplay.ui.DeckEditor
import dev.cardstashy.nativeplay.ui.EditorUi
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Deck Bench (specs/deck-editor-native.md): the Final Fantasy Starter Kit's Blue-Black deck as a Play deck, two of its cards still to
 * craft, at the spec's sizes with the APK's bars and at 100% and 130% text. On the phone it also lifts a deck card over the browser
 * (the dock shrinks), lifts a Trunk card over the deck (the dock grows), drops both, and opens the big view. Each size writes what
 * it found (cut names, small text, small targets) next to its shots. Cards and art are Scryfall's, cached under build/shot-art/bench.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w390dp-h844dp-xxhdpi")
class DeckBenchShotTest {
    @get:Rule val rule = createAndroidComposeRule<ComponentActivity>()
    init { dev.cardstashy.nativeplay.art.CardArt.init(org.robolectric.RuntimeEnvironment.getApplication()) }
    private val shots = File(System.getProperty("shotsDir")!!)
    private val cache = shots.parentFile.resolve("app/build/shot-art/bench").apply { mkdirs() }
    private fun settle(n: Int = 20) = repeat(n) { Thread.sleep(100); rule.mainClock.advanceTimeBy(100); rule.waitForIdle() }
    private fun shot(name: String) = rule.onRoot().captureRoboImage(File(shots, "bench-$name.png").path)
    private fun key(s: String) = java.security.MessageDigest.getInstance("SHA-1").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }
    private fun get(url: String): ByteArray? = cache.resolve(key(url)).let { f ->
        if (f.exists()) f.readBytes() else runCatching { Thread.sleep(80)
            java.net.URI(url).toURL().openConnection().apply { setRequestProperty("User-Agent", "CardStashyTests/1.0"); setRequestProperty("Accept", "*/*") }.getInputStream().use { it.readBytes() } }
            .getOrNull()?.also { f.writeBytes(it) } }

    private val deck: JsonObject by lazy {
        val all = JsonParser.parseString(File(System.getProperty("repoRoot"), "data/play-starters/precons.json").readText()).asJsonObject
        val p = all["decks"].asJsonArray.map { it.asJsonObject }.first { it["key"].asString == "fin-ub" }
        JsonObject().apply { addProperty("id", "play-precon-fin-ub"); addProperty("name", p["name"].asString); addProperty("format", p["format"].asString); add("cards", p["rows"]) }
    }

    private val sample by lazy { SavedInputs.read("collection/editor-sample").asJsonObject }

    /** Replay the set index and search from saved public facts. The app still loads and filters the shelves. */
    private fun savedShelves() {
        val pool = SavedInputs.fixture("random-build-pools-2026-11-17").getAsJsonArray("cards")
            .map { it.asJsonObject }.filter { it["legalities"].asJsonObject["standard"].asString == "legal" }
        Http.fake = { method, url, _ ->
            when {
                method != "GET" -> null
                url == "https://api.scryfall.com/sets" -> sample["sets"]
                url.startsWith("https://api.scryfall.com/cards/search?") -> {
                    val query = java.net.URLDecoder.decode(url.substringAfter("?q=").substringBefore('&'), "UTF-8")
                    val code = query.substringAfter(" e:", "").substringBefore(' ')
                    val rows = pool.filter { card ->
                        if (code.isNotEmpty()) card["set"].asString == code
                        else !card["type_line"].asString.contains("Land") && card["color_identity"].asJsonArray.all { it.asString in listOf("U", "B") }
                    }.sortedBy { it["edhrec_rank"]?.takeIf { v -> v.isJsonPrimitive }?.asInt ?: Int.MAX_VALUE }
                    JsonObject().apply { add("data", JsonArray().apply { rows.take(32).forEach { add(it) } }); addProperty("has_more", false) }
                }
                else -> null
            }
        }
    }

    private val liveBench = RandomBuild.benchEngine
    @org.junit.After fun resetCalls() { Http.fake = null; RandomBuild.benchEngine = liveBench }

    private class Found(val ellipsized: MutableSet<String> = sortedSetOf(), val small: MutableSet<String> = sortedSetOf(), val tight: MutableSet<String> = sortedSetOf())

    /** What the screen shows right now: text cut with "…", text under 11 sp, and tap targets under 44 dp. */
    private fun audit(into: Found) {
        val d = rule.activity.resources.displayMetrics.density
        val root = rule.onRoot(useUnmergedTree = true).fetchSemanticsNode()
        fun walk(n: androidx.compose.ui.semantics.SemanticsNode) {
            val cfg = n.config
            cfg.getOrNull(SemanticsActions.GetTextLayoutResult)?.action?.let { act ->
                val out = ArrayList<TextLayoutResult>()
                if (act(out)) out.forEach { r ->
                    val text = r.layoutInput.text.text
                    if (r.lineCount > 0 && r.isLineEllipsized(r.lineCount - 1)) into.ellipsized += text
                    val sp = r.layoutInput.style.fontSize
                    if (sp.isSp && sp.value < 11f) into.small += "$text (${sp.value} sp)"
                }
            }
            if (cfg.contains(SemanticsActions.OnClick) && n.boundsInRoot.width > 0) {
                val w = n.boundsInRoot.width / d; val h = n.boundsInRoot.height / d
                val label = cfg.getOrNull(SemanticsProperties.ContentDescription)?.joinToString() ?: cfg.getOrNull(SemanticsProperties.Text)?.joinToString { it.text } ?: "?"
                if (w < 43.5f || h < 43.5f) into.tight += "$label (${w.toInt()}×${h.toInt()} dp)"
            }
            n.children.forEach(::walk)
        }
        walk(root)
    }

    /** The Trunk state and the editor on the precon, with the engine's read answered here (shared by every run below). */
    private fun setUp(): Pair<JsonObject, EditorUi> {
        dev.cardstashy.nativeplay.ui.Motion.still = true
        dev.cardstashy.nativeplay.ui.Foil.testFallback = true
        dev.cardstashy.nativeplay.ui.homeArt = { url -> get(url)?.let { android.graphics.BitmapFactory.decodeByteArray(it, 0, it.size)?.asImageBitmap() } ?: url }
        val rows = deck["cards"].asJsonArray.map { it.asJsonObject }
        val cards = sample["cards"].asJsonArray.map { it.asJsonObject }
        check(rows.all { r -> cards.any { c -> c["name"].asString.substringBefore(" // ") == r["name"].asString.substringBefore(" // ") } })
        CardFacts.seed(cards)
        // The deck's cards in the Trunk, but Sephiroth not yet and only one Il Mheg Pixie of three; a few more cards besides.
        val trunk = JsonArray().apply { cards.distinctBy { it["name"].asString }.forEach { c -> val n = c["name"].asString
            val inDeck = rows.filter { it["name"].asString == n }.sumOf { it["qty"].asInt }
            val have = when (n) { "Sephiroth, Planet's Heir" -> 0; "Il Mheg Pixie" -> 1; else -> if (inDeck == 0) 2 else inDeck + (if (n == "Undercity Dire Rat") 1 else 0) }
            if (have == 0) return@forEach
            val img = c.getAsJsonObject("image_uris")?.get("normal")?.asString ?: c.getAsJsonArray("card_faces")[0].asJsonObject.getAsJsonObject("image_uris")["normal"].asString
            add(JsonObject().apply { addProperty("o", c["oracle_id"].asString); addProperty("n", n); addProperty("r", c["rarity"].asString)
                addProperty("c", have); addProperty("h", 0); add("s", JsonArray().apply { add(c["set"].asString) })
                add("p", JsonObject().apply { addProperty("id", c["id"].asString); addProperty("set", c["set"].asString); addProperty("image", img); addProperty("number", c["collector_number"].asString) })
                addProperty("a", "2026-11-05T12:00:00Z") }) } }
        val state = JsonParser.parseString("""{"wallet":{"coins":1250,"xp":2750,"seal_c":6,"seal_u":3,"seal_r":2,"seal_m":0},"packs":[],"config":{"holoSeals":2},"decks":[]}""").asJsonObject.apply { add("cards", trunk) }
        // The engine's read (random-build-entry.mjs benchContext), answered here: example numbers in its shape.
        RandomBuild.benchEngine = { _, d ->
            val names = d["cards"].asJsonArray.map { it.asJsonObject["name"].asString }
            JsonObject().apply { addProperty("power", 58.4); addProperty("bracket", 2)
                add("roles", JsonParser.parseString("""[["Removal",9],["Draw",6],["Ramp",2]]"""))
                add("cards", JsonObject().apply { names.forEach { n -> add(n, JsonArray().apply { when {
                    n.contains("Intervention") || n.contains("Rat") -> add("Removal"); n.contains("Dreams") || n.contains("Esper") -> add("Draw") } }) } }) }
        }
        val ui = EditorUi().apply { adding = false; edit = DeckEdit.open(deck) }
        assertEquals("Island and Swamp come three rows each, as the precon lists them", 6, ui.edit.cards.count { it.name == "Island" || it.name == "Swamp" })
        return state to ui
    }

    private fun run(tag: String, status: Int, nav: Int, scale: Float, gestures: Boolean, shelves: Boolean = false) {
        val (state, ui) = setUp()

        WindowCompat.setDecorFitsSystemWindows(rule.activity.window, false)
        rule.setContent {
            val base = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(base.density, scale)) { DeckEditor(state, ui, {}, {}, {}, {}) }
        }
        if (status > 0 || nav > 0) rule.runOnUiThread {
            val px = rule.activity.resources.displayMetrics.density
            ViewCompat.dispatchApplyWindowInsets(rule.activity.window.decorView, WindowInsetsCompat.Builder()
                .setInsets(WindowInsetsCompat.Type.statusBars(), Insets.of(0, (status * px).toInt(), 0, 0))
                .setInsets(WindowInsetsCompat.Type.navigationBars(), Insets.of(0, 0, 0, (nav * px).toInt())).build())
        }
        settle(40)
        val found = Found()
        audit(found)
        shot(tag)
        assertTrue("the engine's read reached the hero", rule.onAllNodesWithText("58").fetchSemanticsNodes().isNotEmpty())

        if (shelves) {
            savedShelves()
            // All cards, shelf by shelf (AllShelves.kt): "For this deck" and the saved set list, each shelf loaded as it shows.
            rule.runOnUiThread { ui.mode = "all" }; settle(90)
            shot("$tag-all"); audit(found)
            assertTrue("For this deck shelf", rule.onAllNodesWithText("For this deck").fetchSemanticsNodes().isNotEmpty())
            rule.onNode(hasContentDescription("Cards to add, a shelf at a time")).performScrollToIndex(3); settle(60)
            shot("$tag-all-sets"); audit(found)
            // The Set button's glass dropdown (Randall 8 Nov), then one set opened full, then back to every shelf.
            rule.onNode(hasContentDescription("Pick a set")).performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.OnClick); settle(10)
            shot("$tag-set-pick"); audit(found)
            rule.onAllNodes(hasClickAction() and hasText("Every set")).fetchSemanticsNodes().let { assertTrue("Every set option", it.isNotEmpty()) }
            val search = rule.onNode(hasContentDescription("Find a set"))
            assertEquals("the 44 dp set search leaves room for results", 44f, search.fetchSemanticsNode().boundsInRoot.height / rule.activity.resources.displayMetrics.density, .5f)
            search.performTextInput("Edge")
            settle(4)
            rule.onAllNodes(hasClickAction() and hasText("Edge of Eternities")).onLast().performSemanticsAction(androidx.compose.ui.semantics.SemanticsActions.OnClick); settle(80)
            shot("$tag-set-full"); audit(found)
            assertTrue("the set opened full", rule.onAllNodes(hasContentDescription("Edge of Eternities, every card")).fetchSemanticsNodes().isNotEmpty())
            rule.activity.onBackPressedDispatcher.let { b -> rule.runOnUiThread { b.onBackPressed() } }; settle(20)
            assertTrue("back to the shelves", rule.onAllNodes(hasContentDescription("Cards to add, a shelf at a time")).fetchSemanticsNodes().isNotEmpty())
            File(shots, "bench-$tag-all.txt").writeText(buildString {
                appendLine("Cut with …: " + found.ellipsized.joinToString(" | ").ifEmpty { "none" })
                appendLine("Under 11 sp: " + found.small.joinToString(" | ").ifEmpty { "none" })
                appendLine("Targets under 44 dp: " + found.tight.joinToString(" | ").ifEmpty { "none" })
            })
            return
        }
        // The list's Lands, where the three Island rows sit (this stopped the old editor), then back to the top.
        val list = rule.onNode(hasScrollToIndexAction() and hasContentDescription("Deck list"))
        list.performScrollToNode(hasText("LANDS", substring = true))
        settle(); shot("$tag-lands"); audit(found)
        list.performScrollToIndex(0); settle()

        if (gestures) {
            val d = rule.activity.resources.displayMetrics.density
            val root = rule.onRoot().fetchSemanticsNode().boundsInRoot
            // Hold a deck card 400 ms, carry it down over the browser: the dock eases down to its small share. (The deck's curve is
            // the list's first row on a phone since the deck view redesign, so the list scrolls to the card first.)
            list.performScrollToNode(hasContentDescription("4 Undercity Dire Rat")); settle()
            clearOfBar("4 Undercity Dire Rat", ui)
            val rat = rule.onNode(hasContentDescription("4 Undercity Dire Rat")).fetchSemanticsNode().boundsInRoot
            val grid = rule.onNode(hasContentDescription("Cards to add")).fetchSemanticsNode().boundsInRoot
            val before = ui.edit.cards.filter { it.name == "Undercity Dire Rat" }.sumOf { it.qty }
            rule.onRoot().performTouchInput { down(rat.center) }
            rule.mainClock.advanceTimeBy(400); rule.waitForIdle()
            rule.onRoot().performTouchInput { moveTo(Offset(rat.center.x, rat.center.y + 40 * d)) }; settle(3)
            rule.onRoot().performTouchInput { moveTo(Offset(root.width * .45f, grid.top + grid.height * .55f)) }; settle(6)
            shot("$tag-drag-out")
            rule.onRoot().performTouchInput { up() }; settle(6)
            assertEquals("dropped on the browser, one copy comes out", before - 1, ui.edit.cards.filter { it.name == "Undercity Dire Rat" }.sumOf { it.qty })

            // Hold a Trunk card and carry it up over the deck: the dock grows.
            rule.onNode(hasContentDescription("Cards to add")).performScrollToNode(hasContentDescription("Counterspell")); settle()
            val tile = rule.onNode(hasContentDescription("Counterspell")).fetchSemanticsNode().boundsInRoot
            rule.onRoot().performTouchInput { down(tile.center) }
            rule.mainClock.advanceTimeBy(400); rule.waitForIdle()
            rule.onRoot().performTouchInput { moveTo(Offset(tile.center.x, tile.center.y - 40 * d)) }; settle(3)
            val dock = rule.onNode(hasContentDescription("Deck list")).fetchSemanticsNode().boundsInRoot
            rule.onRoot().performTouchInput { moveTo(Offset(root.width * .5f, dock.top + 60 * d)) }; settle(6)
            shot("$tag-drag-in")
            rule.onRoot().performTouchInput { up() }; settle(6)
            assertEquals("dropped on the deck, Counterspell goes in", 1, ui.edit.cards.filter { it.name == "Counterspell" }.sumOf { it.qty })

            // A tap on a deck card: the big view with its stepper and craft button (Sephiroth isn't owned yet).
            // On an upright phone the dock folds while the pool is scrolled (0.4.95); a tap on it brings the deck back.
            if (rule.onAllNodes(androidx.compose.ui.test.hasTestTag("dockFolded")).fetchSemanticsNodes().isNotEmpty()) {
                rule.onNode(androidx.compose.ui.test.hasTestTag("dockFolded")).performClick(); settle() }
            list.performScrollToNode(hasContentDescription("1 Sephiroth, Planet's Heir")); settle()
            // The list's control row stays at its top (deck screen redraw): bring the row out from under it before the tap.
            clearOfBar("1 Sephiroth, Planet's Heir", ui)
            rule.onNode(hasContentDescription("1 Sephiroth, Planet's Heir")).performTouchInput { click() }; settle()
            shot("$tag-peek"); audit(found)
            rule.onNode(hasContentDescription("Sephiroth, Planet's Heir, open the card")).fetchSemanticsNode()
            rule.activity.onBackPressedDispatcher.let { b -> rule.runOnUiThread { b.onBackPressed() } }; settle()

            // The other views of the deck.
            for ((k, v) in listOf("stacks" to "Stacks", "gallery" to "Gallery", "detail" to "Detailed")) {
                rule.onAllNodes(hasContentDescription(v)).onFirst().performClick(); settle(); shot("$tag-$k")
            }
            rule.onAllNodes(hasContentDescription("List")).onFirst().performClick(); settle()
        }
        File(shots, "bench-$tag.txt").writeText(buildString {
            appendLine("Cut with …: " + found.ellipsized.joinToString(" | ").ifEmpty { "none" })
            appendLine("Under 11 sp: " + found.small.joinToString(" | ").ifEmpty { "none" })
            appendLine("Targets under 44 dp: " + found.tight.joinToString(" | ").ifEmpty { "none" })
        })
    }

    /** The deck list's control row stays at its top (deck screen redraw): a row scrolled to under it comes down clear of it. */
    private fun clearOfBar(desc: String, ui: EditorUi) {
        val d = rule.activity.resources.displayMetrics.density
        val list = rule.onNode(hasScrollToIndexAction() and hasContentDescription("Deck list")).fetchSemanticsNode().boundsInRoot
        val row = rule.onNode(hasContentDescription(desc)).fetchSemanticsNode().boundsInRoot
        val under = (list.top + 60 * d) - row.top
        if (under > 0) { rule.runOnUiThread { kotlinx.coroutines.runBlocking { ui.bench.deckGrid.scroll { scrollBy(-under) } } }; settle(4) }
    }

    @Test fun phone() = run("390x844", 24, 24, 1f, gestures = true)

    /** Polish ride (deck view mock-up): browsing the pool folds the dock to name, count and curve; three rows of cards show; a tap opens it. */
    @Test fun phoneDockFoldsWhileBrowsing() {
        val (state, ui) = setUp()
        rule.setContent { DeckEditor(state, ui, {}, {}, {}, {}) }
        settle(40)
        rule.onNode(hasContentDescription("Cards to add")).performScrollToIndex(9); settle(10)
        shot("390x844-dock-folded")
        assertTrue("the dock folded", rule.onAllNodes(androidx.compose.ui.test.hasTestTag("dockFolded")).fetchSemanticsNodes().isNotEmpty())
        val grid = rule.onNode(hasContentDescription("Cards to add")).fetchSemanticsNode().boundsInRoot
        val rows = rule.onNode(hasContentDescription("Cards to add")).fetchSemanticsNode().children.map { it.boundsInRoot }
            .filter { it.top >= grid.top - 1f && it.bottom <= grid.bottom + 1f }.map { it.top.toInt() }.distinct()
        assertTrue("${rows.size} whole rows of pool cards, want 3", rows.size >= 3)
        rule.onNode(androidx.compose.ui.test.hasTestTag("dockFolded")).performClick(); settle(10)
        assertTrue("a tap opens the dock", rule.onAllNodes(hasContentDescription("Deck list")).fetchSemanticsNodes().isNotEmpty())
    }
    @Test fun phoneShelves() = run("390x844", 24, 24, 1f, gestures = false, shelves = true)
    @Test fun phoneShelvesBigText() = run("390x844-130", 24, 24, 1.3f, gestures = false, shelves = true)
    @Config(qualifiers = "w954dp-h860dp-xxhdpi")
    @Test fun unfoldedShelves() = run("954x860", 24, 24, 1f, gestures = false, shelves = true)
    @Config(qualifiers = "w844dp-h390dp-xxhdpi")
    @Test fun landscapeShelves() = run("844x390", 0, 0, 1f, gestures = false, shelves = true)
    @Test fun phoneBigText() = run("390x844-130", 24, 24, 1.3f, gestures = false)
    @Config(qualifiers = "w360dp-h780dp-xxhdpi")
    @Test fun small() = run("360x780", 24, 48, 1f, gestures = false)
    @Config(qualifiers = "w360dp-h780dp-xxhdpi")
    @Test fun smallBigText() = run("360x780-130", 24, 48, 1.3f, gestures = false)
    @Config(qualifiers = "w954dp-h860dp-xxhdpi")
    @Test fun unfolded() = run("954x860", 24, 24, 1f, gestures = false)
    @Config(qualifiers = "w954dp-h860dp-xxhdpi")
    @Test fun unfoldedBigText() = run("954x860-130", 24, 24, 1.3f, gestures = false)
    @Config(qualifiers = "w844dp-h390dp-xxhdpi")
    @Test fun landscape() = run("844x390", 0, 0, 1f, gestures = false)
    @Config(qualifiers = "w844dp-h390dp-xxhdpi")
    @Test fun landscapeBigText() = run("844x390-130", 0, 0, 1.3f, gestures = false)
    @Config(qualifiers = "w1024dp-h768dp-xhdpi")
    @Test fun tablet() = run("1024x768", 24, 24, 1f, gestures = false)
    @Config(qualifiers = "w1024dp-h768dp-xhdpi")
    @Test fun tabletBigText() = run("1024x768-130", 24, 24, 1.3f, gestures = false)

    // ---------------------------------------------------------------- the deck view redesign (Randall 14 Nov 15:03Z)

    private fun click(m: androidx.compose.ui.test.SemanticsMatcher) { rule.onAllNodes(m).onFirst().performSemanticsAction(SemanticsActions.OnClick); settle(8) }
    private fun shotOf(tag: String, name: String) = rule.onNodeWithTag(tag).captureRoboImage(File(shots, "deck-view/$name.png").path)
    private fun showing(): Int? = rule.onAllNodes(hasText("Show ", substring = true) and hasText("card", substring = true)).fetchSemanticsNodes().firstNotNullOfOrNull { n ->
        n.config.getOrNull(SemanticsProperties.Text)?.joinToString { it.text }?.let { Regex("Show (\\d+) cards?").find(it)?.groupValues?.get(1)?.toIntOrNull() } }

    /**
     * The new deck view at one size: the filter bar and the deck header's curve, a curve bar tapped, the Filters panel with a type
     * picked (its live "Show N cards"), the chips once it closes, the deck by mana value, and Does. [thor]: the top screen keeps the
     * cards and the panel opens on the bottom screen.
     */
    private fun view(name: String, w: Int, h: Int, thor: Boolean = false) {
        val (state, ui) = setUp()
        // The builder's role tags (random-build-entry.mjs roleTags), answered here from the card's words.
        RandomBuild.roleTags = { arr -> JsonObject().apply { arr.forEach { c -> val o = c.asJsonObject; val t = o["oracle_text"]?.asString.orEmpty().lowercase()
            add(o["name"].asString, JsonArray().apply { if ("draw" in t) add("draw"); if (Regex("counter target|destroy target|exile target|deals \\d+ damage").containsMatchIn(t)) add("removal") }) } } }
        if (thor) dev.cardstashy.nativeplay.ui.DualScreen.pretend(dev.cardstashy.nativeplay.ui.DualScreen.Panel(2, "Built-in Screen", 1240, 1080, 60f))
        try {
            rule.setContent { androidx.compose.foundation.layout.Column {
                androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.size(w.dp, h.dp).testTag("top")) { DeckEditor(state, ui, {}, {}, {}, {}) }
                if (thor) androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.size(620.dp, 540.dp).testTag("bottom")) { dev.cardstashy.nativeplay.ui.BottomRoot() }
            } }
            settle(40)
            val b = ui.bench
            fun both(n: String) { shotOf("top", "$name-$n"); if (thor) shotOf("bottom", "$name-$n-bottom") }
            both("1-view")
            assertTrue("the Filters button is on the bar", rule.onAllNodes(hasContentDescription("Filters")).fetchSemanticsNodes().isNotEmpty())
            assertTrue("the colour buttons are on the bar on Your cards", rule.onAllNodes(hasContentDescription("Show white")).fetchSemanticsNodes().isNotEmpty())
            // A curve bar: the browser shows that mana value only.
            click(hasContentDescription("Mana value 2,", substring = true))
            assertEquals(setOf(2), b.filter.mana)
            both("2-curve-2")
            // Filters: the panel (beside the deck, a sheet on the phone, the bottom screen on the Thor) with Instant picked.
            click(hasContentDescription("Filters", substring = true))
            assertTrue("the panel is open", b.filters)
            val before = showing()
            click(hasText("Instant") and hasClickAction())
            assertEquals(setOf("Instant"), b.filter.types)
            val after = showing()
            assertTrue("the count is live: $before then $after", before != null && after != null && after <= before)
            both("3-filters")
            click(hasText("Show ", substring = true) and hasText("card", substring = true) and hasClickAction())
            assertTrue("Show closes the panel", !b.filters)
            both("4-chips")
            assertTrue("a chip for each pick", rule.onAllNodes(hasContentDescription("Take off Instant")).fetchSemanticsNodes().isNotEmpty())
            // The deck by mana value.
            click(hasContentDescription("Sort the deck by mana"))
            assertEquals("mana", b.deckSort)
            both("5-deck-by-mana")
            // Does: Removal only, the rest off.
            rule.runOnUiThread { b.filter = dev.cardstashy.nativeplay.ui.BenchFilter(does = setOf("removal")) }; settle(20)
            both("6-does-removal")
        } finally { if (thor) dev.cardstashy.nativeplay.ui.DualScreen.pretend(null) }
    }

    @Test fun viewPhone() = view("phone-390x844", 390, 844)
    @Config(qualifiers = "w954dp-h860dp-xxhdpi")
    @Test fun viewFoldable() = view("fold-954x860", 954, 860)
    @Config(qualifiers = "w1280dp-h800dp-xhdpi")
    @Test fun viewTablet() = view("tablet-1280x800", 1280, 800)
    @Config(qualifiers = "w960dp-h540dp-xhdpi")
    @Test fun viewPortal() = view("portal-960x540", 960, 540)
    @Config(qualifiers = "w960dp-h1080dp-xhdpi")
    @Test fun viewThor() = view("thor-960x540", 960, 540, thor = true)
}
