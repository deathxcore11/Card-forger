package dev.cardstashy.nativeplay.shots

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.collectAsState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import com.github.takahirom.roborazzi.captureRoboImage
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.account.Account
import dev.cardstashy.nativeplay.account.Http
import dev.cardstashy.nativeplay.art.CardArt
import dev.cardstashy.nativeplay.match.DemoDecks
import dev.cardstashy.nativeplay.match.Pick
import dev.cardstashy.nativeplay.play.PlayRules
import dev.cardstashy.nativeplay.play.Progress
import dev.cardstashy.nativeplay.ui.*
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.io.IOException

/** The first visit must work with only the art, lists and rules installed with the app. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w360dp-h640dp-xhdpi")
class GuestStageShotTest {
    @get:org.junit.Rule val rule = createComposeRule()
    private val app = RuntimeEnvironment.getApplication()

    @Before fun start() {
        System.setProperty("robolectric.pixelCopyRenderMode", "hardware")
        Account.init(app)
        CardArt.init(app)
        Progress.init(app)
        Progress.clear()
        Motion.still = true
        homeArt = { it.takeIf { url -> url.startsWith("file:///android_asset/") } }
    }

    @After fun reset() {
        Motion.still = false
        homeArt = { it }
        Http.fake = null
        Account.setForTest(null, null)
        Progress.clear()
        System.clearProperty("robolectric.pixelCopyRenderMode")
    }

    private fun shot(name: String) {
        rule.waitForIdle()
        rule.onRoot().captureRoboImage(File(System.getProperty("shotsDir"), "deck-stage/$name.png").path)
    }

    private fun checkGuest(name: String) {
        val demos = DemoDecks.load(app)
        StagePick.keep(app, "account-deck")
        val played = mutableListOf<Pick.Demo>()
        var signIn = 0
        var change = 0
        var collection = 0
        val rules = PlayRules.load(app)
        rule.setContent {
            SignedOutHome(rules, top = {
                TopBarItems(Mode.PLAY, null, null, false, { collection++ }, { signIn++ })
            }, onQuickPlay = { change++ }, onSignIn = { signIn++ }, onDemo = { played.add(it) })
        }
        rule.waitForIdle()
        rule.onNodeWithText("Sign in").assertIsDisplayed()
        rule.onNodeWithContentDescription("Play, Quick Play").assertIsDisplayed().performClick()
        assertEquals(demos.decks.first(), played.single().deck)
        shot(name)
        rule.onNodeWithContentDescription("Next deck").performClick()
        rule.waitForIdle()
        rule.onNodeWithContentDescription("Play, Quick Play").performClick()
        assertEquals(demos.decks[1], played.last().deck)
        assertEquals(60, played.last().deck.count)
        assertEquals("account-deck", StagePick.last(app))
        assertEquals(played.last().id, StagePick.last(app, guest = true))
        rule.onNodeWithContentDescription("Change deck").performClick()
        assertEquals(1, change)
        rule.onNodeWithText("Sign in").performClick()
        rule.onNodeWithText("Story").performClick()
        assertEquals(2, signIn)
        rule.onNodeWithText("Collection").performClick()
        assertEquals(1, collection)
        assertTrue(HomeStart.picture.value)
    }

    @Test fun phone() = checkGuest("guest-phone")
    @Test @Config(qualifiers = "w320dp-h568dp-xhdpi") fun compact() = checkGuest("guest-compact")
    @Test @Config(qualifiers = "w844dp-h390dp-land-xhdpi") fun sideways() = checkGuest("guest-sideways")
    @Test @Config(qualifiers = "w640dp-h360dp-land-xxhdpi") fun smallSideways() = checkGuest("guest-small-sideways")
    @Test @Config(qualifiers = "w750dp-h833dp-xhdpi") fun foldOpen() = checkGuest("guest-fold")

    @Test fun failedFirstLoadCanBeRetriedWithoutReopeningTheApp() {
        Account.setForTest(Account.Session("token", "refresh", Long.MAX_VALUE, "retry", ""), null)
        Http.fake = { _, _, _ -> throw IOException("offline") }
        runBlocking { Progress.refresh() }
        rule.setContent {
            Box(Modifier.fillMaxSize().background(Palette.Night), contentAlignment = Alignment.Center) {
                if (Progress.state.collectAsState().value == null) BinderOpening("Opening your binder…")
                else Text("Binder ready")
            }
        }
        shot("retry")
        Http.fake = { _, url, _ ->
            if (url.endsWith("/state")) JsonParser.parseString("""{"wallet":{"starter_at":"2026-12-26","coins":65}}""")
            else JsonObject()
        }
        rule.onNodeWithText("Try again").assertIsDisplayed().performClick()
        rule.waitUntil(5_000) { Progress.state.value != null }
        rule.onNodeWithText("Binder ready").assertIsDisplayed()
        assertNull(Progress.error.value)
    }
}
