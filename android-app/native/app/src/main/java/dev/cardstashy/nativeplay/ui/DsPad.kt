package dev.cardstashy.nativeplay.ui

import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.webkit.WebView

/**
 * The pad inside Duel Summoner. Riding needs the analog sticks, so unlike Lost Memories' cursor ([LmPad]) every button goes to
 * the page as it goes down and comes up (window.DS_PAD.press(name, 'down'|'up')), and the sticks and triggers as numbers on every
 * change (window.DS_PAD.axes(lx, ly, rx, ry, lt, rt); sticks -1..1, triggers 0..1). window.DS_PAD.kind names the pad's maker
 * ('xbox', 'ps', 'nin'), so the game shows the same button marks as Lost Memories. The page ignores its own gamepad reading in the app.
 */
object DsPad {
    @Volatile var web: WebView? = null
    private var kind: String? = null
    private val last = FloatArray(6) { Float.NaN }
    private val down = HashSet<String>()

    private fun nameOf(code: Int): String? = when (code) {
        KeyEvent.KEYCODE_DPAD_UP -> "up"; KeyEvent.KEYCODE_DPAD_DOWN -> "down"; KeyEvent.KEYCODE_DPAD_LEFT -> "left"; KeyEvent.KEYCODE_DPAD_RIGHT -> "right"
        KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_DPAD_CENTER -> "a"; KeyEvent.KEYCODE_BUTTON_B -> "b"
        KeyEvent.KEYCODE_BUTTON_X -> "x"; KeyEvent.KEYCODE_BUTTON_Y -> "y"
        KeyEvent.KEYCODE_BUTTON_L1 -> "lb"; KeyEvent.KEYCODE_BUTTON_R1 -> "rb"; KeyEvent.KEYCODE_BUTTON_L2 -> "lt"; KeyEvent.KEYCODE_BUTTON_R2 -> "rt"
        KeyEvent.KEYCODE_BUTTON_START, KeyEvent.KEYCODE_MENU -> "start"; KeyEvent.KEYCODE_BUTTON_SELECT -> "select"
        KeyEvent.KEYCODE_BUTTON_THUMBL -> "ls"; KeyEvent.KEYCODE_BUTTON_THUMBR -> "rs"
        else -> null
    }

    private fun js(s: String) { web?.evaluateJavascript("window.DS_PAD&&($s)", null) }
    private fun maker(dev: InputDevice?) { val k = LmPad.kindOf(dev); if (k != kind) { kind = k; js("window.DS_PAD.kind='$k'") } }

    fun key(e: KeyEvent): Boolean {
        if (web == null) return false
        val pad = e.isFromSource(InputDevice.SOURCE_GAMEPAD) || e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.isFromSource(InputDevice.SOURCE_DPAD)
        if (!pad) return false
        val name = nameOf(e.keyCode) ?: return false
        maker(e.device)
        when (e.action) {
            KeyEvent.ACTION_DOWN -> if (down.add(name)) js("window.DS_PAD.press('$name','down')")
            KeyEvent.ACTION_UP -> if (down.remove(name)) js("window.DS_PAD.press('$name','up')")
        }
        return true
    }

    private fun dead(v: Float) = if (kotlin.math.abs(v) < .08f) 0f else v
    private fun r(v: Float) = Math.round(v * 100f) / 100f

    fun motion(ev: MotionEvent): Boolean {
        if (web == null || !ev.isFromSource(InputDevice.SOURCE_JOYSTICK) || ev.action != MotionEvent.ACTION_MOVE) return false
        maker(ev.device)
        val a = floatArrayOf(
            r(dead(ev.getAxisValue(MotionEvent.AXIS_X))), r(dead(ev.getAxisValue(MotionEvent.AXIS_Y))),
            r(dead(ev.getAxisValue(MotionEvent.AXIS_Z))), r(dead(ev.getAxisValue(MotionEvent.AXIS_RZ))),
            r(maxOf(ev.getAxisValue(MotionEvent.AXIS_LTRIGGER), ev.getAxisValue(MotionEvent.AXIS_BRAKE))),
            r(maxOf(ev.getAxisValue(MotionEvent.AXIS_RTRIGGER), ev.getAxisValue(MotionEvent.AXIS_GAS))))
        if (!a.indices.all { a[it] == last[it] }) { a.copyInto(last); js("window.DS_PAD.axes(${a.joinToString(",")})") }
        // a hat d-pad arrives as an axis: pressed and let go like the d-pad keys
        val hx = ev.getAxisValue(MotionEvent.AXIS_HAT_X); val hy = ev.getAxisValue(MotionEvent.AXIS_HAT_Y)
        hat("left", hx < -.5f); hat("right", hx > .5f); hat("up", hy < -.5f); hat("down", hy > .5f)
        return true
    }
    private fun hat(name: String, on: Boolean) {
        if (on && down.add(name)) js("window.DS_PAD.press('$name','down')") else if (!on && down.remove(name)) js("window.DS_PAD.press('$name','up')")
    }

    fun close() { web = null; kind = null; down.clear(); last.fill(Float.NaN) }
}
