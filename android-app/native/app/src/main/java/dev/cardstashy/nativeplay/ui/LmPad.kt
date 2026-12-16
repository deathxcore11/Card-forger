package dev.cardstashy.nativeplay.ui

import android.os.Handler
import android.os.Looper
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.webkit.WebView

/**
 * The pad inside Lost Memories (Randall 29 Nov: "must be played on controller to get best out of it"). While the game is open, every
 * button, the d-pad (keys or a hat) and both sticks go to the game itself (window.LM_PAD.press in the page), not to the app's own
 * ring and prompts: the game walks its own cursor and shows its own button marks. Which marks (Xbox letters, PlayStation shapes,
 * Nintendo letters) follows the pad's maker. B with nothing to go back to in the game does what Back does there (twice to leave).
 */
object LmPad {
    @Volatile var web: WebView? = null
    /** Back with nothing open in the game: the screen's own rule (a second Back within 1.5 s leaves). */
    @Volatile var onEmptyBack: (() -> Unit)? = null
    private val main = Handler(Looper.getMainLooper())
    private const val DELAY = 400L
    private const val EVERY = 120L

    fun kindOf(dev: InputDevice?): String = when (dev?.vendorId) { 0x054c -> "ps"; 0x057e -> "nin"; else -> "xbox" }

    private fun nameOf(code: Int): String? = when (code) {
        KeyEvent.KEYCODE_DPAD_UP -> "up"; KeyEvent.KEYCODE_DPAD_DOWN -> "down"; KeyEvent.KEYCODE_DPAD_LEFT -> "left"; KeyEvent.KEYCODE_DPAD_RIGHT -> "right"
        KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_DPAD_CENTER -> "A"; KeyEvent.KEYCODE_BUTTON_B -> "B"
        KeyEvent.KEYCODE_BUTTON_X -> "X"; KeyEvent.KEYCODE_BUTTON_Y -> "Y"
        KeyEvent.KEYCODE_BUTTON_L1 -> "L1"; KeyEvent.KEYCODE_BUTTON_R1 -> "R1"; KeyEvent.KEYCODE_BUTTON_L2 -> "L2"; KeyEvent.KEYCODE_BUTTON_R2 -> "R2"
        KeyEvent.KEYCODE_BUTTON_START, KeyEvent.KEYCODE_MENU -> "START"
        else -> null
    }
    private fun repeats(name: String) = name == "up" || name == "down" || name == "left" || name == "right" || name == "L2" || name == "R2"

    private fun send(name: String, kind: String) {
        val w = web ?: return
        w.evaluateJavascript("window.LM_PAD&&window.LM_PAD.press('$name','$kind')") { r -> if (name == "B" && r == "false") onEmptyBack?.invoke() }
    }

    /** A key from a pad (or the d-pad keys a hat or stick was turned into): taken while the game is open. */
    fun key(e: KeyEvent): Boolean {
        if (web == null) return false
        val pad = e.isFromSource(InputDevice.SOURCE_GAMEPAD) || e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.isFromSource(InputDevice.SOURCE_DPAD)
        if (!pad) return false
        val name = nameOf(e.keyCode) ?: return false
        if (e.action == KeyEvent.ACTION_DOWN && (e.repeatCount == 0 || repeats(name))) send(name, kindOf(e.device))
        return true
    }

    // Sticks and hats: a direction as it is first pushed, then again every 120 ms after 400 ms while it is held.
    private val held = HashMap<String, Runnable>()
    private fun hold(id: String, on: Boolean, kind: String, name: String = id) {
        if (on == held.containsKey(id)) return
        if (on) { send(name, kind); val r = object : Runnable { override fun run() { send(name, kind); main.postDelayed(this, EVERY) } }
            held[id] = r; main.postDelayed(r, DELAY) }
        else held.remove(id)?.let { main.removeCallbacks(it) }
    }
    fun motion(ev: MotionEvent): Boolean {
        if (web == null || !ev.isFromSource(InputDevice.SOURCE_JOYSTICK) || ev.action != MotionEvent.ACTION_MOVE) return false
        val kind = kindOf(ev.device)
        val x = ev.getAxisValue(MotionEvent.AXIS_X) + ev.getAxisValue(MotionEvent.AXIS_HAT_X)
        val y = ev.getAxisValue(MotionEvent.AXIS_Y) + ev.getAxisValue(MotionEvent.AXIS_HAT_Y)
        hold("left", x < -.6f, kind); hold("right", x > .6f, kind); hold("up", y < -.6f, kind); hold("down", y > .6f, kind)
        val rz = ev.getAxisValue(MotionEvent.AXIS_RZ)
        hold("L2", rz < -.6f, kind); hold("R2", rz > .6f, kind)
        // triggers that arrive as axes rather than keys
        val lt = maxOf(ev.getAxisValue(MotionEvent.AXIS_LTRIGGER), ev.getAxisValue(MotionEvent.AXIS_BRAKE)); val rt = maxOf(ev.getAxisValue(MotionEvent.AXIS_RTRIGGER), ev.getAxisValue(MotionEvent.AXIS_GAS))
        hold("lt", lt > .5f, kind, "L2"); hold("rt", rt > .5f, kind, "R2")
        return true
    }
    fun close() { web = null; onEmptyBack = null; for (r in held.values) main.removeCallbacks(r); held.clear() }
}
