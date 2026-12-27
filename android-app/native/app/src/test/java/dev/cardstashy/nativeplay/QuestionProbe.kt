package dev.cardstashy.nativeplay

import cardstashy.forge.LocalEngine
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.engine.EngineText
import dev.cardstashy.nativeplay.engine.MatchState
import dev.cardstashy.nativeplay.match.forgeInput
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.nio.file.Files
import java.util.Random

/**
 * Every question the real engine asks while a scripted person plays hands full of cards that ask: Forge's words, then the app's.
 * A tool, not a check (the 26 Dec film showed "Choose 1 Plains or Island card(s) to reveal (or: enters tapped. )"): it prints, and
 * what it printed is what EngineTextAskTest holds. ENGINE_ROOT = the unpacked engine; QUESTIONS = "1,3" picks the tables, QUESTIONS_OUT
 * a file for the lines, QUESTIONS_STATES a folder for the whole board behind each line.
 */
class QuestionProbe {
    /** Four of [lands] and three of [spells] to start, then one of each in turn. */
    private class Table(val name: String, val lands: String, val spells: String, val cpu: String? = null)
    private val tables = listOf(
        Table("white-blue", "Port Town|Island|Hallowed Fountain|Plains|Island|Plains|Island|Plains|Port Town|Island",
            "Opt|Brainstorm|Ponder|Charming Prince|Fact or Fiction|Cryptic Command|Thirst for Knowledge|Banishing Light|Preordain|Pilgrim's Eye|Azorius Charm|Impulse|Glimmer of Genius|Frantic Search|Compulsive Research"),
        Table("black-green", "Forest|Swamp|Overgrown Tomb|Evolving Wilds|Forest|Swamp|Fabled Passage|Forest|Swamp|Forest",
            "Satyr Wayfinder|Cultivate|Diabolic Tutor|Eternal Witness|Golgari Charm|Kodama's Reach|Harrow|Village Rites|Birthing Pod|Grisly Salvage|Regrowth|Putrefy|Vraska's Contempt|Jarad's Orders|Victimize"),
        Table("red", "Mountain|Mountain|Mountain|Mountain|Mountain|Mountain|Mountain|Mountain|Mountain|Mountain",
            "Faithless Looting|Burst Lightning|Collateral Damage|Goblin Bushwhacker|Cathartic Reunion|Fireball|Light Up the Stage|Tormenting Voice|Arc Lightning|Fiery Confluence|Walking Ballista|Abrade|Thrill of Possibility|Fling|Kolaghan's Command"),
        Table("new sets", "Forest|Island|Breeding Pool|Forest|Island|Forest|Island|Forest|Island|Forest",
            "Merfolk Branchwalker|Jadelight Ranger|Consider|Tishana's Wayfinder|Hydroid Krasis|Growth Spiral|Memory Deluge|Geological Appraiser|Uro, Titan of Nature's Wrath|Coiling Oracle|Chart a Course|Notion Rain|Hard Evidence|Lórien Revealed|Simic Charm"),
        Table("orzhov", "Plains|Swamp|Godless Shrine|Plains|Swamp|Plains|Swamp|Plains|Swamp|Plains",
            "Thoughtseize|Collective Brutality|Recruiter of the Guard|Fleshbag Marauder|Read the Bones|Ephemerate|Kaya's Guile|Sign in Blood|Sorin, Solemn Visitor|Dusk // Dawn|Unburial Rites|Gonti, Lord of Luxury|Mortify|Blade Splicer|Doomed Traveler"),
        Table("walkers and sagas", "Forest|Plains|Temple Garden|Forest|Plains|Forest|Plains|Forest|Plains|Forest",
            "Oath of Nissa|Selesnya Charm|Ajani, Caller of the Pride|History of Benalia|Nissa, Voice of Zendikar|Chord of Calling|The Eldest Reborn|Collected Company|Commune with Nature|Knight of the Reliquary|Garruk Wildspeaker|Harmonize|Mirari's Wake|Sylvan Library|Boros Charm"),
        // The CPU's cards that ask you to pay, over and over in Commander.
        Table("taxed", "Forest|Forest|Forest|Forest|Forest|Forest|Forest|Forest|Forest|Forest",
            "Llanowar Elves|Elvish Mystic|Grizzly Bears|Runeclaw Bear|Nessian Courser|Bear Cub|Fyndhorn Elves|Forest Bear|Elvish Visionary|Garruk's Companion|Kalonian Tusker|Elvish Archdruid|Leatherback Baloth|Joraga Treespeaker|Wall of Roots",
            "Island|Plains|Island|Esper Sentinel|Rhystic Study|Propaganda|Plains|Ghostly Prison|Smothering Tithe|Mystic Remora"),
        // Ward, and your own cards that ask again at your upkeep.
        Table("ward and upkeep", "Forest|Mountain|Forest|Island|Mountain|Forest|Island|Mountain|Forest|Mountain",
            "Mogg War Marshal|Lightning Bolt|Mystic Remora|Searing Spear|Lightning Strike|Summoner's Pact|Shock|Volcanic Hammer|Deranged Hermit|Mogg War Marshal|Lava Coil|Kodama's Reach|Runeclaw Bear|Harmonize",
            "Island|Plains|Swamp|Sedgemoor Witch|Waterfall Aerialist|Tolarian Terror|Swamp|Island|Owlin Shieldmage|Plains"),
    )
    /** The CPU's own deck in a table that has one: its first ten cards in order, then four of each of its spells over [its] basics. */
    private val cpuSpells = listOf("Mana Leak", "Duress", "Mind Rot", "Diabolic Edict", "Fleshbag Marauder", "Burglar Rat", "Essence Scatter", "Bump in the Night")

    private fun rows(names: List<String>) = JsonObject().apply { add("cards", JsonArray().apply { names.groupingBy { it }.eachCount().forEach { (n, q) -> add(JsonObject().apply { addProperty("name", n); addProperty("qty", q) }) } }) }
    private fun arr(names: List<String>) = JsonArray().apply { names.forEach { add(it) } }

    @Test fun ask() {
        val repo = File(System.getProperty("repoRoot")); val root = System.getProperty("engineRoot").orEmpty()
        assumeTrue(root.isNotEmpty() && File(root).isDirectory)
        System.setProperty("user.home", Files.createTempDirectory("forge-home").toString()); System.setProperty("proof.rulesData", File(repo, "forge-rules/app").absolutePath)
        LocalEngine.init(root)
        val picked = System.getenv("QUESTIONS")?.split(',')?.map { it.trim().toInt() } ?: tables.indices.map { it + 1 }
        val seen = LinkedHashSet<String>()
        val out = System.getenv("QUESTIONS_OUT")?.let(::File); val states = System.getenv("QUESTIONS_STATES")?.let(::File)?.apply { mkdirs() }
        val seeds = System.getenv("QUESTIONS_SEEDS")?.toLong() ?: 2L
        // The first board that asked each line, whole, for a test to read.
        fun say(line: String, board: String) { if (seen.add(line)) { println("Q $line"); out?.appendText(line + "\n")
            states?.let { d -> File(d, line.replace(Regex("[^A-Za-z0-9]+"), "-").take(110).trim('-') + ".json").takeIf { !it.exists() }?.writeText(board) } } }
        for (i in picked) for (seed in 1L..seeds) runCatching { play(tables[i - 1], seed, ::say) }.onFailure { println("Q! ${tables[i - 1].name}: $it") }
    }

    private fun play(t: Table, seed: Long, note: (String, String) -> Unit) {
        val lands = t.lands.split('|'); val spells = t.spells.split('|').let { if (seed == 1L) it else it.reversed() }
        // The first twelve cards are dealt in this order (the most a set-up match takes), the rest of the deck is shuffled under them.
        val deal = lands.take(4) + spells.take(3) + (3..5).flatMap { k -> listOf(spells[k], lands[k + 1]) }.take(5)
        val basic = lands.filter { it in setOf("Plains", "Island", "Swamp", "Mountain", "Forest") }.distinct()
        val one = setOf("Brainstorm", "Ponder", "Preordain") // Vintage takes one of these
        val rest = spells.flatMap { n -> List((if (n in one) 1 else 2) - deal.count { it == n }) { n } }
        val hero = rows(deal + rest + List((62 - deal.size - rest.size).coerceAtLeast(12)) { basic[it % basic.size] })
        val own = t.cpu?.split('|')
        val cpu = rows(if (own != null) own.filter { it !in setOf("Island", "Plains", "Swamp") }.flatMap { n -> List(4) { n } } + List(20) { "Island" } + List(if ("Swamp" in own) 14 else 20) { "Plains" } + List(if ("Swamp" in own) 14 else 0) { "Swamp" }
            else cpuSpells.flatMap { n -> List(4) { n } } + List(16) { "Swamp" } + List(12) { "Island" })
        val setup = JsonObject().apply { add("stack", JsonObject().apply { add("hero", arr(deal)); add("villain", arr(own ?: listOf("Swamp", "Island", "Swamp", "Mana Leak", "Duress", "Mind Rot", "Fleshbag Marauder", "Island", "Diabolic Edict", "Swamp"))) }); addProperty("noMulligan", true) }
        val s = LocalEngine.start(forgeInput("Vintage", hero, cpu, "Easy", startingPlayer = "first", quick = false, setup = setup), seed)
        val rnd = Random(seed); val tried = HashSet<String>(); val until = System.currentTimeMillis() + 75_000; var rev = -1L
        while (System.currentTimeMillis() < until) {
            val raw = s.call("GET", "/state", null).body()
            val st = MatchState.parse(raw); if (st == null) { Thread.sleep(15); continue }
            if (st.status == "failed" || st.finished) { println("Q. ${t.name} seed $seed ended turn ${st.turn} ${st.status}" + if (st.turn == 0) " " + raw.take(600) else ""); break }
            if (!st.waitingOnMe || st.busy || st.revision == rev) { Thread.sleep(10); continue }
            rev = st.revision
            fun say(line: String) = note(line, raw)
            fun send(op: String, fill: JsonObject.() -> Unit = {}) { s.call("POST", "/action", JsonObject().apply { addProperty("revision", st.revision); addProperty("op", op); fill() }.toString()) }
            val p = st.prompt; val input = st.inputType.orEmpty()
            if (p != null) {
                val asked = p.rawMessage.ifEmpty { p.message }.lines().map { it.trim() }.filter { it.isNotEmpty() }
                asked.forEach { say("${p.method} [${p.min}-${p.max} of ${p.options.size}${if (p.cancelable) " cancelable" else ""}] | $it | ${EngineText.ask(dev.cardstashy.nativeplay.ui.plainText(it))}") }
                p.options.filter { '(' in it.label }.take(4).forEach { o -> say("  option ${p.method} | ${o.label} | ${EngineText.ask(dev.cardstashy.nativeplay.ui.plainText(o.label))}") }
                send("reply") { addProperty("promptId", p.id)
                    when {
                        p.method == "confirm" || p.method == "showConfirmDialog" -> addProperty("value", rnd.nextInt(3) != 0)
                        p.nameCount != null -> addProperty("value", "Lightning Bolt")
                        p.method == "showInputDialog" -> addProperty("value", p.options.getOrNull(0)?.valueText ?: "${p.max.coerceIn(1, 3)}")
                        p.assignAmount != null -> add("amounts", JsonArray().apply { p.autoAssign().forEach { add(it) } })
                        p.ordered -> { add("indexes", JsonArray().apply { p.destinationIndexes.ifEmpty { p.options.indices.toList() }.forEach { add(it) } }); addProperty("remember", false) }
                        else -> { val n = maxOf(p.min, if (p.max > 0) 1 else 0).coerceAtMost(p.options.size); add("indexes", JsonArray().apply { p.options.map { it.index }.shuffled(rnd).take(n).forEach { add(it) } }) }
                    } }
                continue
            }
            val sel = st.selection
            if (input !in setOf("InputPassPriority", "InputAttack", "InputBlock", "InputConfirmMulligan", "InputLockUI")) st.message.lines().map { it.trim() }.filter { it.isNotEmpty() && !Regex("^(Priority|Turn|Phase|Stack):").containsMatchIn(it) }
                .forEach { say("${input.ifEmpty { "(none)" }} [${sel.min}-${sel.max}] ok=${st.buttons.ok}/${st.buttons.okEnabled} no=${st.buttons.cancel}/${st.buttons.cancelEnabled} | $it | ${EngineText.ask(dev.cardstashy.nativeplay.ui.plainText(it))} | line: ${dev.cardstashy.nativeplay.ui.askLine(st)}") }
            when {
                input == "InputPassPriority" -> {
                    val mine = (st.me.hand + st.me.battlefield + st.me.graveyard).associateBy { it.id }
                    val can = sel.actionable.filter { mine[it] != null && "${st.turn}:${st.phase}:$it" !in tried }
                    val pick = if (st.activePlayer == st.viewer && st.phase in setOf("MAIN1", "MAIN2") && st.stack.isEmpty()) can.firstOrNull { mine[it]!!.isLand && mine[it]!!.zone == "Hand" } ?: can.filter { !mine[it]!!.isLand }.randomOrNullBy(rnd) else null
                    if (pick != null) { tried += "${st.turn}:${st.phase}:$pick"; send("card") { addProperty("id", pick) } } else send("ok")
                }
                // Against a deck that taxes you, everything attacks.
                input == "InputAttack" && t.cpu != null && (sel.cards + sel.actionable).any { id -> st.card(id)?.let { it.isCreature && !it.attacking && it.controller == st.viewer } == true } && "${st.turn}:attack:${st.revision / 40}" !in tried -> {
                    val id = (sel.cards + sel.actionable).first { id -> st.card(id)?.let { it.isCreature && !it.attacking && it.controller == st.viewer } == true }
                    if (!tried.add("${st.turn}:attack:$id")) { tried += "${st.turn}:attack:${st.revision / 40}"; send("ok") } else send("card") { addProperty("id", id) } }
                input.startsWith("InputPayMana") -> if (st.buttons.okEnabled) send("ok") else send("cancel")
                sel.cards.isNotEmpty() || sel.players.isNotEmpty() || sel.stackTargets.isNotEmpty() -> {
                    val open = sel.cards.filter { it !in sel.chosenCards }
                    when {
                        st.buttons.okEnabled && (sel.chosenCards.size >= maxOf(1, sel.min) || open.isEmpty()) -> send("ok")
                        open.isNotEmpty() -> { val id = open[rnd.nextInt(open.size)]; send("card") { addProperty("id", id) } }
                        sel.stackTargets.isNotEmpty() -> send("stack") { addProperty("id", sel.stackTargets.first()) }
                        sel.players.isNotEmpty() -> send("player") { addProperty("id", (sel.players - st.viewer).firstOrNull() ?: sel.players.first()) }
                        st.buttons.okEnabled -> send("ok")
                        else -> send("cancel")
                    }
                }
                st.buttons.okEnabled -> send("ok")
                else -> send("cancel")
            }
        }
        s.close()
    }
    private fun List<Int>.randomOrNullBy(r: Random) = if (isEmpty()) null else this[r.nextInt(size)]
}
