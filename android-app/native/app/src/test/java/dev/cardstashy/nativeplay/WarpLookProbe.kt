package dev.cardstashy.nativeplay

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.match.forgeInput
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files

/**
 * Randall's 28 Nov screenshots (Eclipsed Kithkin, Warped Quantum Riddler): plays a real match to Eclipsed Kithkin's "look at the top
 * four" and to a warped Quantum Riddler leaving its effect in the command zone, and prints Forge's own JSON for both, so the table's
 * fixes are written against what Forge really sends. Run with ENGINE_ROOT=<unpacked pack.zip>; writes the frames it saw to
 * build/warp-look-probe.txt (used by WarpLookTest as its fixture when present).
 */
class WarpLookProbe {
    private fun deck(vararg rows: Pair<String, Int>) = JsonObject().apply { add("cards", JsonArray().apply { rows.forEach { (n, q) -> add(JsonObject().apply { addProperty("name", n); addProperty("qty", q) }) } }) }
    @Test fun whatForgeSendsForTheLookAndTheWarp() {
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue(root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", System.getenv("RULES_DATA") ?: File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        val hero = deck("Forest" to 18, "Plains" to 18, "Island" to 16, "Eclipsed Kithkin" to 4, "Quantum Riddler" to 4)
        val cpu = deck("Mountain" to 56, "Goblin Guide" to 4)
        val setup = JsonObject().apply { add("stack", JsonObject().apply {
            // Opening seven, then the draws for turns 3, 5, 7 (you go first, so no draw on turn 1), then the four Kithkin looks at.
            add("hero", JsonArray().apply { listOf("Forest", "Plains", "Island", "Eclipsed Kithkin", "Quantum Riddler", "Island", "Island",
                // Turn 3's draw, then the four Kithkin looks at: none a Kithkin, Forest or Plains (Randall's case: a look, nothing to take).
                "Island", "Island", "Quantum Riddler", "Island", "Island", "Island", "Island").forEach { add(it) } })
            add("villain", JsonArray().apply { repeat(11) { add("Mountain") } }) })
            addProperty("noMulligan", true) }
        val s = LocalEngine.start(forgeInput("Modern", hero, cpu, "Easy", startingPlayer = "first", quick = false, setup = setup), 11L)
        val out = StringBuilder()
        fun log(line: String) { println(line); out.append(line).append('\n') }
        val until = System.currentTimeMillis() + 240_000; var lastRev = -1L; val seen = mutableSetOf<String>()
        var warped = false
        while (System.currentTimeMillis() < until) {
            val body0 = s.call("GET", "/state", null).body()
            val st = MatchState.parse(body0) ?: run { Thread.sleep(50); null } ?: continue
            val raw = JsonParser.parseString(body0).asJsonObject
            // Whole snapshots for the shot test (WarpLookShotTest): the look, and the first board with the warp's effect.
            if (st.prompt?.message?.startsWith("Looking at cards") == true) File("build/snap-warp-look.json").takeIf { !it.exists() }?.writeText(body0)
            if (st.players.any { p -> p.command.isNotEmpty() } && st.waitingOnMe && st.prompt == null) File("build/snap-warp-effect.json").takeIf { !it.exists() }?.writeText(body0)
            raw.getAsJsonArray("players")?.forEach { p -> p.asJsonObject.getAsJsonObject("zones")?.getAsJsonObject("Command")?.getAsJsonArray("cards")?.forEach { c ->
                val line = "RAWCOMMAND " + c.toString()
                if (seen.add(line)) log(line) } }
            for (item in st.stack) { val line = "STACK id=${item.id} trigger=${item.trigger} src=${item.source?.name} text=<<${item.text}>>"; if (seen.add(line)) log(line) }
            if (st.status == "failed") log("RAWFAIL " + body0.take(3000))
            if (st.status == "failed" || st.finished || st.turn > 8) { log("END ${st.status} turn=${st.turn} failure=${st.failure}"); break }
            if (!st.waitingOnMe || st.busy || st.revision == lastRev) { Thread.sleep(40); continue }
            lastRev = st.revision
            val hand = st.selection.actionable.mapNotNull { st.card(it) }.filter { it.zone == "Hand" }
            val body = JsonObject().apply { addProperty("revision", st.revision)
                val p = st.prompt
                when {
                    p != null -> {
                        log("RAWPROMPT " + raw.get("prompt").toString())
                        log("PROMPT method=${p.method} ack=${p.acknowledgeOnly} min=${p.min} max=${p.max} <<${p.message}>> ${p.options.map { it.label }}")
                        addProperty("op", "reply"); addProperty("promptId", p.id)
                        val warp = p.options.firstOrNull { it.label.contains("Warp", true) }
                        when {
                            p.method == "confirm" || p.method == "showConfirmDialog" -> addProperty("value", true)
                            warp != null -> add("indexes", JsonArray().apply { add(warp.index) })
                            p.min == 0 -> add("indexes", JsonArray())
                            else -> add("indexes", JsonArray().apply { add(p.options.first().index) })
                        }
                    }
                    st.inputType == "InputPassPriority" && st.activePlayer == st.viewer && st.phase == "MAIN1" && st.stack.isEmpty() -> {
                        log("MAIN turn=${st.turn} hand=${st.me.hand.map { it.name }} actionable=${hand.map { it.name }} lands=${st.me.battlefield.count { it.isLand }}")
                        val landPlayed = st.events.any { it.type == "land" && it.turn == st.turn }
                        val untapped = st.me.battlefield.count { it.isLand && !it.tapped }
                        val next = (if (!landPlayed) hand.firstOrNull { it.isLand && (st.turn != 3 || it.name == "Plains") } ?: hand.firstOrNull { it.isLand } else null)
                            ?: hand.firstOrNull { it.name == "Eclipsed Kithkin" && untapped >= 2 && st.me.battlefield.none { b -> b.name == "Eclipsed Kithkin" } }
                            ?: hand.firstOrNull { it.name == "Quantum Riddler" && !warped && untapped >= 2 && st.me.battlefield.any { b -> b.name == "Eclipsed Kithkin" } }?.also { warped = true }
                        if (next != null) { addProperty("op", "card"); addProperty("id", next.id) } else addProperty("op", "ok")
                    }
                    else -> addProperty("op", "ok")
                } }
            s.call("POST", "/action", body.toString())
        }
        s.close()
        File("build/warp-look-probe.txt").apply { parentFile.mkdirs() }.writeText(out.toString())
    }
}
