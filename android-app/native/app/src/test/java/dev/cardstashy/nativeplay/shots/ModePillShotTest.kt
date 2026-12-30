package dev.cardstashy.nativeplay.shots

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import com.github.takahirom.roborazzi.captureRoboImage
import dev.cardstashy.nativeplay.ui.BarMemory
import dev.cardstashy.nativeplay.ui.Mode
import dev.cardstashy.nativeplay.ui.ModePill
import dev.cardstashy.nativeplay.ui.Motion
import org.junit.After
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w360dp-h640dp-xhdpi")
class ModePillShotTest {
    @get:Rule val rule = createComposeRule()
    @After fun clear() { BarMemory.at.remove("mode"); Motion.still = false }

    @Test fun inkTracksTheSlidingGold() {
        Motion.still = false
        BarMemory.at["mode"] = Mode.COLLECTION.ordinal
        var mode by mutableStateOf(Mode.COLLECTION)
        rule.mainClock.autoAdvance = false
        rule.setContent { ModePill(mode) {} }
        rule.waitForIdle()
        fun lightText(label: String): Int {
            val file = File(System.getProperty("shotsDir"), "mode-$label.png")
            rule.onNodeWithText(label, useUnmergedTree = true).captureRoboImage(file.path)
            val p = requireNotNull(android.graphics.BitmapFactory.decodeFile(file.path))
            return (0 until p.width).sumOf { x -> (0 until p.height).count { y -> (p.getPixel(x, y) and 255) > 191 } }
        }
        fun shot(frame: String) = rule.onRoot().captureRoboImage(File(System.getProperty("shotsDir"), "mode-$frame.png").path)
        val playLight = lightText("Play")
        assertTrue("initial Play is readable", playLight > 30)
        rule.runOnUiThread { mode = Mode.PLAY }
        rule.mainClock.advanceTimeBy(32)
        shot("start")
        assertTrue("Play needs light ink until the gold arrives", lightText("Play") >= playLight * .9)
        rule.mainClock.advanceTimeBy(48)
        shot("crossing")
        rule.mainClock.advanceTimeBy(800)
        shot("end")
        assertTrue("Play needs dark ink on gold", lightText("Play") < playLight * .1)
        rule.onNodeWithContentDescription("Play").assertIsSelected()
        val collectionLight = lightText("Collection")
        rule.runOnUiThread { mode = Mode.COLLECTION }
        rule.mainClock.advanceTimeBy(32)
        assertTrue("same in reverse", lightText("Collection") >= collectionLight * .9)
        rule.mainClock.advanceTimeBy(800)
        rule.onNodeWithContentDescription("Collection").assertIsSelected()
    }
}
