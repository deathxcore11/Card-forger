package dev.cardstashy.nativeplay.ui

/**
 * Adventures: the games that live beside matches (Lost Memories and Duel Summoner). Each ready one is its own Play mode (Randall 7 Dec;
 * Planeswalk is off). This file is the host side: a registry that games plug into. No Compose here, so plain JVM tests load it.
 *
 * To add a game: implement [AdventureGame] and call [Adventures.register] once (see [Adventures.defaults]). The hub draws it, selects
 * it, launches it and counts its achievements; no other file changes. A game with [AdventureGame.ready] false shows as "Coming soon"
 * and can't be opened, so unfinished games never launch. Nothing here invents numbers: a game that has no state or achievements
 * yet returns null and the hub draws nothing in their place.
 */

/** What the hub lets a game call on the app when it launches. Add a field here when a native game needs one (a screen route). */
class AdventureHost(val web: (String) -> Unit, val lostMemories: () -> Unit = {}, val duelSummoner: () -> Unit = {})

/** A game's own achievements: [earned] of [total], and the one it is closest to, in words. */
class AdventureProgress(val earned: Int, val total: Int, val next: String? = null) {
    init { require(earned >= 0 && total >= 0 && earned <= total) { "earned $earned of $total" } }
}

interface AdventureGame {
    val id: String
    val name: String
    /** A few words on what kind of game it is ("Map-climbing deck builder"). */
    val style: String
    /** One or two plain sentences for the detail panel. */
    val blurb: String
    /** The accent colour, 0xAARRGGBB: the selected card's rim and name. */
    val accent: Long
    /** The card's art (a URL the Play home art loader takes), or null for the accent wash alone. */
    val art: String?
    /** Vertical focus of the art on the card, -1 (top) to 1 (bottom). */
    val artFocus: Float get() = 0f
    /** False: shown as "Coming soon", never selectable, never launched. */
    val ready: Boolean
    /** The Thor's case for this game (Randall 7 Dec board): its eyebrow and title, never the game's own name. */
    val caseEyebrow: String get() = "Before you play"
    val caseTitle: String get() = style
    /** Plain facts for the case, label to words. */
    val facts: List<Pair<String, String>> get() = emptyList()
    /** One short live line ("Act 2, floor 6", "Best 6:42"), or null when the game has none to give yet. */
    fun state(): String? = null
    /** This game's achievements, or null when it has none yet. */
    fun progress(): AdventureProgress? = null
    /** Opens the game. Only called when [ready]. */
    fun launch(host: AdventureHost)
}

/** How many achievements pay a pack, and whether the count is one shared total or each game's own. Randall's answer is still open: both work. */
enum class PackCount { SHARED, PER_GAME }

object Adventures {
    private val games = ArrayList<AdventureGame>()

    /** Achievements per pack. 5 until Randall says otherwise. */
    @Volatile var packEvery = 5
    @Volatile var packCount = PackCount.SHARED

    init { defaults().forEach { register(it) } }

    /** Adds a game, or replaces the one with the same id (a game that grows from soon to ready re-registers itself). */
    @Synchronized fun register(game: AdventureGame) {
        val i = games.indexOfFirst { it.id == game.id }
        if (i >= 0) games[i] = game else games += game
    }

    @Synchronized fun unregister(id: String) { games.removeAll { it.id == id } }

    /** Every registered game, in the order they were added. */
    @Synchronized fun all(): List<AdventureGame> = games.toList()
    @Synchronized fun get(id: String): AdventureGame? = games.firstOrNull { it.id == id }
    fun readyGames(): List<AdventureGame> = all().filter { it.ready }
    /** The game the hub opens on: the first ready one, or null when none is (the hub then has nothing to start). */
    fun first(): AdventureGame? = readyGames().firstOrNull()

    /** The achievements of every ready game together, or null when none of them has any. */
    fun shared(): AdventureProgress? {
        val p = readyGames().mapNotNull { runCatching { it.progress() }.getOrNull() }
        return if (p.isEmpty() || p.sumOf { it.total } == 0) null else AdventureProgress(p.sumOf { it.earned }, p.sumOf { it.total })
    }

    /** Packs earned from these per-game counts under [count] and [every]. */
    fun packsEarned(perGame: List<Int>, every: Int = packEvery, count: PackCount = packCount): Int =
        if (every <= 0) 0 else when (count) { PackCount.SHARED -> perGame.sum() / every; PackCount.PER_GAME -> perGame.sumOf { it / every } }

    /** Achievements still to earn before the next pack (shared count), 1..every. */
    fun toNextPack(earned: Int, every: Int = packEvery): Int = if (every <= 0) 0 else every - earned % every

    /** The words under the Adventures card on Play home: the one ready game's name, or how many are ready. */
    fun copy(): String = readyGames().let { when (it.size) { 0 -> "Games are on their way."; 1 -> "${it[0].name}, with more games on the way."; else -> it.joinToString(", ") { g -> g.name } + "." } }
    /** The one short live line on the Adventures hand card: a single ready game's own line (or its name), else the count. */
    fun line(): String = readyGames().let { when (it.size) { 0 -> "Coming soon"; 1 -> it[0].state() ?: it[0].name; else -> "${it.size} games" } }

    /** The card's art strip on Play home: the pictures of the ready games, at most three. */
    fun strip(): List<AdventureGame> = readyGames().filter { it.art != null }.take(3)

    /** The games that ship now. Their text is the approved mock's. */
    internal fun defaults(): List<AdventureGame> = listOf(LostMemories, DuelSummoner)
}

/** Not ready: registered so the hub keeps its place, flips to ready when the game ships. */
private class Soon(override val id: String, override val name: String, override val style: String, override val blurb: String, override val accent: Long) : AdventureGame {
    override val art: String? = null
    override val ready = false
    override fun launch(host: AdventureHost) {}
}

/** Lost Memories: the real game, run from the app's own pack. Ready only in a build that carries the pack ([ready] is set at launch by the app). */
object LostMemories : AdventureGame {
    override val id = "lost-memories"
    override val name = "Lost Memories"
    override val style = "Card duelling roguelite"
    override val blurb = "Meld cards and descend the pyramid, one duel at a time."
    override val accent = 0xFFD9A441L
    // The game's own title painting, from the pack the app carries (none without it, and then the game is not ready either).
    override val art = "file:///android_asset/lm/art/key-title.webp"
    override val artFocus = .2f
    override val caseEyebrow = "Before you descend"
    override val caseTitle = "One duel at a time"
    override val facts = listOf("Style" to "Card duelling roguelite", "Cards" to "Asterhold, its own set", "Plays" to "Landscape, pad or touch")
    @Volatile override var ready = false
    override fun launch(host: AdventureHost) = host.lostMemories()
}
/** Duel Summoner: the real web game, run from the app's own pack. Ready only in a build that carries it ([ready] and [hub] are set at launch). */
object DuelSummoner : AdventureGame {
    override val id = "duel-summoner"
    override val name = "Duel Summoner"
    override val style = "Summoner survival run"
    override val blurb = "Ride a flying card through a ruined desert. Your summons do the fighting while you trick, score and dodge."
    override val caseEyebrow = "Before you ride"
    override val caseTitle = "Outlast the swarm"
    override val facts = listOf("Riders" to "Wend and Senna to start", "Difficulty" to "Easy, Medium or Hard", "Bosses" to "About 5, 8 and 12 minutes in")
    override val accent = 0xFF3FA89AL
    @Volatile var hub = false
    override val art get() = if (hub) "file:///android_asset/ds/hub.webp" else null
    override val artFocus = 0f
    @Volatile override var ready = false
    override fun launch(host: AdventureHost) = host.duelSummoner()
}
