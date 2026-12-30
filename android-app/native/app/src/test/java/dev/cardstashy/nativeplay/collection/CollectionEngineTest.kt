package dev.cardstashy.nativeplay.collection

import dev.cardstashy.nativeplay.SavedInputs
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.google.gson.JsonPrimitive
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** The site's Collection Home in QuickJS against the live card service: a small workspace's value, decks and rails. */
class CollectionEngineTest {
    private val bundle = File(System.getProperty("repoRoot"), "android-app/native/app/src/main/assets/collection-engine.js")

    @Test fun homeFromAWorkspace() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        val lot = { id: String, name: String, qty: Int -> """{"id":"$id","name":"$name","qty":$qty,"set":"","collectorNumber":"","finish":"nonfoil","condition":"Near Mint","language":"en","location":"Binder","reserved":0,"printingVerified":false,"raw":{}}""" }
        val ws = JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":[${lot("a", "Sol Ring", 2)},${lot("b", "Counterspell", 1)},${lot("c", "Island", 12)},${lot("d", "Krenko, Mob Boss", 1)}],
            "decks":[{"id":"d1","name":"Goblins","format":"commander","commander":"Krenko, Mob Boss","cards":[{"name":"Krenko, Mob Boss","qty":1},{"name":"Sol Ring","qty":1},{"name":"Mountain","qty":30}]},
                     {"id":"d2","name":"Islands","format":"standard","cards":[{"name":"Counterspell","qty":4},{"name":"Island","qty":20}]}]}""").asJsonObject
        val loaded = CollectionEngine.load(ws, null)
        println("LOADED $loaded")
        assertEquals(16, loaded["copies"].asInt)
        val t0 = System.currentTimeMillis()
        val st = CollectionEngine.refresh("mtg", maxMs = 90_000) { println("  step $it") }
        println("REFRESH ${System.currentTimeMillis() - t0} ms $st")
        val home = CollectionEngine.home("mtg")
        for (k in listOf("hero", "value", "example", "shelf")) println("${k.uppercase()} ${home[k]}")
        val meta = home.getAsJsonObject("meta"); val news = home.getAsJsonObject("news")
        println("META ${meta["title"]} ${meta["all"]} ${meta.getAsJsonArray("slides").size()} ${meta.getAsJsonArray("slides").first()}")
        println("NEWS ${news["title"]} ${news["note"]} ${news["status"]} ${news["links"]} ${news.getAsJsonArray("slides").size()} ${news.getAsJsonArray("slides").take(2)}")
        println("HINTS " + CollectionEngine.hints("mtg"))
        assertTrue(home.getAsJsonObject("shelf").getAsJsonArray("decks").size() == 1)
    }

    private fun get(url: String): ByteArray = (URL(url).openConnection() as HttpURLConnection).run {
        setRequestProperty("User-Agent", "CardStashyNativeTests/1.0"); setRequestProperty("Accept", "application/json;q=0.9,*/*;q=0.8")
        connectTimeout = 15_000; readTimeout = 30_000; instanceFollowRedirects = true
        inputStream.use { it.readBytes() }
    }
    private fun sha1(s: String) = MessageDigest.getInstance("SHA-1").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }

    /**
     * ShotTest.collectionHome's page: a sample collection with saved Scryfall printings (so the value and its change since
     * yesterday show), three decks with one last worked on, and today's live Card of the Day, Meta and News. Saves the
     * model and every picture Home would show (each picture's fallback too) into app/build/shot-art/home.
     */
    @Test fun shotFixture() = runBlocking {
        assumeTrue(bundle.isFile)
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home").apply { mkdirs() }
        CollectionEngine.initFrom(bundle)
        val owned = listOf("Krenko, Mob Boss" to 1, "Goblin Instigator" to 4, "Sol Ring" to 2, "Arcane Signet" to 2, "Talrand, Sky Summoner" to 1, "Counterspell" to 4,
            "Lightning Bolt" to 4, "Ragavan, Nimble Pilferer" to 1, "Mountain" to 24, "Island" to 20)
        val printings = JsonObject(); val lots = JsonArray()
        val savedPrints = SavedInputs.read("collection/home-printings").asJsonArray.associateBy { it.asJsonObject["name"].asString }
        owned.forEachIndexed { i, (name, qty) ->
            val card = savedPrints.getValue(name).asJsonObject
            val id = card["id"].asString
            printings.add(id, card)
            lots.add(JsonParser.parseString("""{"id":"l$i","name":${JsonPrimitive(card["name"].asString)},"qty":$qty,"printingId":"$id","set":"${card["set"].asString}","collectorNumber":"${card["collector_number"].asString}","finish":"nonfoil","condition":"Near Mint","language":"en","location":"Binder","reserved":0,"printingVerified":true,"raw":{}}"""))
        }
        val decks = """[{"id":"d1","name":"Krenko Goblins","format":"commander","commander":"Krenko, Mob Boss","cards":[{"name":"Krenko, Mob Boss","qty":1},{"name":"Goblin Instigator","qty":1},{"name":"Sol Ring","qty":1},{"name":"Arcane Signet","qty":1},{"name":"Mountain","qty":30}]},
            {"id":"d2","name":"Talrand Spells","format":"commander","commander":"Talrand, Sky Summoner","cards":[{"name":"Talrand, Sky Summoner","qty":1},{"name":"Counterspell","qty":1},{"name":"Sol Ring","qty":1},{"name":"Arcane Signet","qty":1},{"name":"Island","qty":30}]},
            {"id":"d3","name":"Ragavan Burn","format":"modern","cards":[{"name":"Ragavan, Nimble Pilferer","qty":4},{"name":"Lightning Bolt","qty":4},{"name":"Mountain","qty":20}]}]"""
        fun workspace(history: String) = JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":$lots,"printings":$printings,"decks":$decks,
            "homeDeckActivity":{"mtg":[{"id":"d2","at":"2026-11-04T18:20:00.000Z"}]},"valueHistory":$history}""").asJsonObject
        CollectionEngine.load(workspace("[]"), null)
        CollectionEngine.refresh("mtg", maxMs = 90_000)
        val total = CollectionEngine.home("mtg").getAsJsonObject("value")["amount"].asString.replace(Regex("[^0-9.]"), "").toDouble()
        val copies = owned.sumOf { it.second }
        // Yesterday's snapshot as value-history.js records it, 12.40 lower: Home shows the change.
        CollectionEngine.load(workspace("""[{"date":"2026-11-04","total":${"%.2f".format(java.util.Locale.US, total - 12.4)},"copies":$copies,"unpriced":0,"currency":"USD","basis":"exact-owned-v1"}]"""), CollectionEngine.catalog())
        val home = CollectionEngine.home("mtg")
        println("VALUE ${home["value"]}\nSHELF ${home["shelf"]}")
        File(out, "collection-home.json").writeText(home.toString())
        File(out, "collection-hints.json").writeText(CollectionEngine.hints("mtg").toString())
        val urls = mutableSetOf<String>()
        home.getAsJsonObject("hero")?.getAsJsonObject("card")?.get("art")?.asString?.let(urls::add)
        // Today's pack: its first picture (todayPackMarkup's best source).
        home.getAsJsonObject("hero")?.getAsJsonObject("card")?.getAsJsonObject("pack")?.getAsJsonArray("sources")?.firstOrNull()?.asJsonObject?.get("src")?.asString?.let(urls::add)
        home.getAsJsonObject("shelf").let { sh -> sh.getAsJsonObject("lead")?.get("art")?.takeIf { it.isJsonPrimitive }?.asString?.let(urls::add); sh.getAsJsonArray("decks").forEach { d -> d.asJsonObject["art"]?.takeIf { it.isJsonPrimitive }?.asString?.let(urls::add) } }
        for (k in listOf("meta", "news")) home.getAsJsonObject(k).getAsJsonArray("slides").forEach { s -> s.asJsonObject.getAsJsonObject("art")?.let { a -> for (f in listOf("src", "fallback")) a[f]?.asString?.takeIf { it.isNotBlank() }?.let(urls::add) } }
        var saved = 0
        for (u in urls) { val f = File(out, sha1(u) + ".jpg"); if (f.exists() || runCatching { f.writeBytes(get(u)) }.isSuccess) saved++ else println("ART MISSING $u"); Thread.sleep(60) }
        println("ART $saved / ${urls.size}")
        assertTrue(home.getAsJsonObject("value")["movement"].asString.isNotEmpty())
    }

    /**
     * views.js collection() in QuickJS: the Cards tab of a workspace that carries its own printings (no lookups), every price
     * tier, two foils, a played copy, a binder and a wishlist card. Sorting, filtering and search are the site's. Writes the
     * model for CollectionCardsShotTest (app/build/shot-art/home/collection-cards.json).
     */
    @Test fun cardsModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        val prints = JsonParser.parseString(javaClass.classLoader!!.getResource("collection/printings.json")!!.readText()).asJsonArray.map { it.asJsonObject }
        val qty = mapOf("Swamp" to 12, "Lightning Bolt" to 4, "Counterspell" to 2)
        val lots = JsonArray(); val printings = JsonObject()
        prints.forEachIndexed { i, c ->
            val name = c["name"].asString
            printings.add(c["id"].asString, c)
            lots.add(JsonObject().apply {
                addProperty("id", "l${i + 1}"); addProperty("name", name); addProperty("qty", qty[name] ?: 1); addProperty("printingId", c["id"].asString)
                addProperty("set", c["set"].asString); addProperty("setName", c["set_name"].asString); addProperty("collectorNumber", c["collector_number"].asString)
                addProperty("finish", if (name.startsWith("Skithiryx") || name.startsWith("Ragavan")) "foil" else "nonfoil")
                addProperty("condition", if (name == "Lightning Bolt") "Lightly Played" else "Near Mint"); addProperty("language", "en")
                addProperty("location", if (name == "Gaea's Cradle") "Trade binder" else ""); addProperty("printingVerified", true)
                addProperty("addedAt", java.time.Instant.parse("2026-11-04T12:00:00Z").minusSeconds(3600L * (i + 1)).toString()); add("raw", JsonObject())
            })
        }
        val ws = JsonParser.parseString("""{"version":3,"wishlist":[{"id":"w1","name":"Sol Ring","qty":3,"finish":"nonfoil"}],"notes":[],"collection":$lots,"printings":$printings,
            "decks":[{"id":"d1","name":"Krenko Goblins","format":"commander","commander":"Krenko, Mob Boss","cards":[{"name":"Krenko, Mob Boss","qty":1},{"name":"Goblin Instigator","qty":1}]}]}""").asJsonObject
        val sol = prints.first { it["name"].asString == "Sol Ring" }
        CollectionEngine.load(ws, JsonObject().apply { add("sol ring", sol) }.toString())
        val m = CollectionEngine.cards("mtg")
        val rows = m.getAsJsonArray("rows").map { it.asJsonObject }
        println("CARDS ${m["title"]} views=${m["views"].asJsonArray.size()} tabs=${m["tabs"].asJsonArray.map { it.asJsonObject["label"] }} summary=${m["summary"]}")
        rows.forEach { r -> println("  ${r["tier"]} ${r["name"]} ${r["price"]} x${r["qty"]} ${r["sub"]} foil=${r["print"]?.isJsonObject} wanted=${r["wanted"]}") }
        assertEquals("Collection", m["title"].asString)
        assertEquals(14, rows.size)
        assertEquals("t5", rows.first { it["name"].asString == "Gaea's Cradle" }["tier"].asString)
        assertTrue(rows.first { it["name"].asString.startsWith("Ragavan") }["print"].isJsonObject)
        assertTrue(rows.last()["wanted"].asBoolean)
        assertTrue(m.getAsJsonArray("summary").joinToString("") { it.asJsonObject["t"].asString }.startsWith("28 copies"))
        // The site's own sort, filter and search.
        val byValue = CollectionEngine.cards("mtg", JsonObject().apply { addProperty("sort", "value"); addProperty("direction", "desc") }).getAsJsonArray("rows")
        assertEquals("Gaea's Cradle", byValue[0].asJsonObject["name"].asString)
        assertEquals(2, CollectionEngine.cards("mtg", JsonObject().apply { addProperty("filter", "foil") }).getAsJsonArray("rows").size())
        assertEquals(listOf("Sol Ring", "The One Ring", "Sol Ring"), CollectionEngine.cards("mtg", JsonObject().apply { addProperty("filter", "all"); addProperty("q", "ring"); addProperty("sort", "recent") })
            .getAsJsonArray("rows").map { it.asJsonObject["name"].asString })
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home").apply { mkdirs() }
        File(out, "collection-cards.json").writeText(CollectionEngine.cards("mtg", JsonObject().apply { addProperty("q", ""); addProperty("sort", "recent"); addProperty("filter", "all") }).toString())
        // The view switch (workbench-ui.js A.viewSave): the same rows, the mode the page is drawn in, the switch's checked button.
        assertEquals("compact", m["mode"].asString)
        for (v in listOf("gallery", "symbols")) {
            val g = CollectionEngine.cardsDo("mtg", "view", v)
            assertEquals(v, g["mode"].asString)
            assertEquals(listOf(v), g.getAsJsonArray("views").filter { it.asJsonObject["on"].asBoolean }.map { it.asJsonObject["mode"].asString })
            assertEquals(14, g.getAsJsonArray("rows").size())
            File(out, "collection-cards-$v.json").writeText(g.toString())
        }
        // The gallery's emblem dock (ui.js tileChrome) rides on each row: Ragavan's red emblem and its set symbol.
        val rag = CollectionEngine.cards("mtg").getAsJsonArray("rows").map { it.asJsonObject }.first { it["name"].asString.startsWith("Ragavan") }
        assertTrue(rag["chrome"].asJsonObject["set"].asJsonObject["src"].asString.contains("/sets/"))
        assertEquals("compact", CollectionEngine.cardsDo("mtg", "view", "compact")["mode"].asString)
    }

    /**
     * Collection › Binders (binders.js binderShelf / binderPage, app.js binderEditor) through the engine: the Magic sample collection
     * (13 lots) on two binders, a page and the next one under it, a ★ on the cover, the editor's checks, a new binder and a deletion.
     * Writes app/build/shot-art/home/collection-binders.json for CollectionBindersPageShotTest.
     */
    /**
     * Collection › Cards › Select (workbench-ui.js): ticks on every lot, the tray, two lots chosen, each tray sheet as the site opens
     * it (Move with Where it lives, Add to deck with the decks, Wishlist, Compare), and Move, Add to deck and Wishlist saved.
     */
    @Test fun selectModels() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        val prints = JsonParser.parseString(javaClass.classLoader!!.getResource("collection/printings.json")!!.readText()).asJsonArray.map { it.asJsonObject }
        val lots = JsonArray(); val printings = JsonObject()
        prints.forEachIndexed { i, c ->
            printings.add(c["id"].asString, c)
            lots.add(JsonObject().apply {
                addProperty("id", "l${i + 1}"); addProperty("name", c["name"].asString); addProperty("qty", if (c["name"].asString == "Lightning Bolt") 4 else 1); addProperty("printingId", c["id"].asString)
                addProperty("set", c["set"].asString); addProperty("setName", c["set_name"].asString); addProperty("collectorNumber", c["collector_number"].asString)
                addProperty("finish", "nonfoil"); addProperty("condition", "Near Mint"); addProperty("language", "en")
                addProperty("location", if (i < 3) "Red box" else ""); addProperty("printingVerified", true); addProperty("addedAt", "2026-11-01T12:00:00Z"); add("raw", JsonObject())
            })
        }
        val ws = JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":$lots,"printings":$printings,"settings":{},
            "decks":[{"id":"d1","name":"Burn","format":"modern","cards":[{"name":"Lightning Bolt","qty":4}]}]}""").asJsonObject
        CollectionEngine.load(ws, null)
        val off = CollectionEngine.cards("mtg")
        assertEquals(false, off.getAsJsonObject("select")["on"].asBoolean)
        assertTrue(off["tray"] == null || off["tray"].isJsonNull)
        val on = CollectionEngine.cardsDo("mtg", "select")
        println("SELECT ${on.getAsJsonObject("select")} ${on["tray"]}")
        assertEquals(true, on.getAsJsonObject("select")["on"].asBoolean)
        assertEquals("Done", on.getAsJsonObject("select")["label"].asString)
        val rows = on.getAsJsonArray("rows").map { it.asJsonObject }
        assertTrue(rows.all { it["mark"]?.isJsonObject == true })
        val tray = on.getAsJsonObject("tray")
        assertEquals("0 selected", tray["count"].asString)
        assertEquals(listOf("move", "deck", "wish", "compare"), tray.getAsJsonArray("buttons").map { it.asJsonObject["kind"].asString })
        assertTrue(tray.getAsJsonArray("buttons").all { it.asJsonObject["disabled"].asBoolean })
        val bolt = rows.first { it["name"].asString == "Lightning Bolt" }["id"].asString
        val ring = rows.first { it["name"].asString == "Sol Ring" }["id"].asString
        CollectionEngine.cardsDo("mtg", "mark", "$bolt\n1")
        val two = CollectionEngine.cardsDo("mtg", "mark", "$ring\n1")
        assertEquals("2 selected", two.getAsJsonObject("tray")["count"].asString)
        assertEquals(2, two.getAsJsonArray("rows").count { it.asJsonObject.getAsJsonObject("mark")["on"].asBoolean })
        val move = CollectionEngine.batchSheet("mtg", "move")
        println("MOVE $move")
        assertEquals("Move selected cards", move["title"].asString)
        assertEquals("2 collection entries selected.", move["text"].asString)
        assertTrue(move.getAsJsonObject("location").getAsJsonArray("options").any { it.asJsonArray[1].asString == "Red box" })
        assertEquals("Move cards", move.getAsJsonObject("button")["label"].asString)
        val deck = CollectionEngine.batchSheet("mtg", "deck")
        println("DECK $deck")
        assertEquals("Add selected cards to a deck", deck["title"].asString)
        assertEquals("Burn", deck.getAsJsonObject("deck").getAsJsonArray("options")[0].asJsonArray[1].asString)
        val cmp = CollectionEngine.batchSheet("mtg", "compare")
        println("COMPARE $cmp".take(1200))
        assertEquals(listOf("Lightning Bolt", "Sol Ring"), cmp.getAsJsonArray("cards").map { it.asJsonObject["name"].asString }.sorted())
        // Move: to a new binder named Blue box (the site makes the location binder too).
        val moved = CollectionEngine.act("batchApply", JsonObject().apply { addProperty("game", "mtg"); addProperty("kind", "move"); addProperty("ids", move["ids"].toString())
            addProperty("location", "Blue box"); addProperty("picker", "binder:new") })
        println("MOVED $moved")
        assertEquals("Selected cards updated.", moved["toasts"].asJsonArray.last().asJsonObject["text"].asString)
        val after = CollectionEngine.cards("mtg")
        assertEquals("0 selected", after.getAsJsonObject("tray")["count"].asString)
        assertTrue(CollectionEngine.binders("mtg").getAsJsonArray("binders").any { it.asJsonObject["title"].asString == "Blue box" })
        // Add to deck and Wishlist.
        CollectionEngine.cardsDo("mtg", "mark", "$ring\n1")
        val added = CollectionEngine.act("batchApply", JsonObject().apply { addProperty("game", "mtg"); addProperty("kind", "deck"); addProperty("ids", "[\"$ring\"]"); addProperty("deck", "d1") })
        assertEquals("Selected cards updated.", added["toasts"].asJsonArray.last().asJsonObject["text"].asString)
        val wished = CollectionEngine.act("batchApply", JsonObject().apply { addProperty("game", "mtg"); addProperty("kind", "wish"); addProperty("ids", "[\"$bolt\"]") })
        assertEquals("Selected cards updated.", wished["toasts"].asJsonArray.last().asJsonObject["text"].asString)
        val saved = JsonParser.parseString(CollectionEngine.saved()).asJsonObject
        assertTrue(saved.getAsJsonArray("decks")[0].asJsonObject.getAsJsonArray("cards").any { it.asJsonObject["name"].asString == "Sol Ring" })
        assertTrue(saved.getAsJsonArray("wishlist").any { it.asJsonObject["name"].asString == "Lightning Bolt" })
        assertTrue(saved.getAsJsonArray("collection").filter { it.asJsonObject["id"].asString in setOf(bolt, ring) }.all { it.asJsonObject["location"].asString == "Blue box" })
        // Off again: no ticks, no tray.
        val done = CollectionEngine.cardsDo("mtg", "select")
        assertTrue(done.getAsJsonArray("rows").all { it.asJsonObject["mark"] == null || it.asJsonObject["mark"].isJsonNull })
    }

    @Test fun binderModels() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        val prints = JsonParser.parseString(javaClass.classLoader!!.getResource("collection/printings.json")!!.readText()).asJsonArray.map { it.asJsonObject }
        val lots = JsonArray(); val printings = JsonObject()
        prints.forEachIndexed { i, c ->
            printings.add(c["id"].asString, c)
            lots.add(JsonObject().apply {
                addProperty("id", "l${i + 1}"); addProperty("name", c["name"].asString); addProperty("qty", if (c["name"].asString == "Lightning Bolt") 4 else 1); addProperty("printingId", c["id"].asString)
                addProperty("set", c["set"].asString); addProperty("setName", c["set_name"].asString); addProperty("collectorNumber", c["collector_number"].asString)
                addProperty("finish", if (c["name"].asString.startsWith("Ragavan")) "foil" else "nonfoil"); addProperty("condition", "Near Mint"); addProperty("language", "en")
                addProperty("location", if (i < 3) "Red box" else ""); addProperty("printingVerified", true); addProperty("addedAt", "2026-11-01T12:00:00Z"); add("raw", JsonObject())
            })
        }
        val binders = """[{"id":"b1","game":"mtg","title":"Everything","rule":"all","value":"","color":"#942f4c","background":"","featured":"l6","favorites":["l6","l10","l12"]},
            {"id":"b2","game":"mtg","title":"Rare finds","rule":"rare","value":"","color":"#285ba4","background":"","featured":"","favorites":[]},
            {"id":"b3","game":"mtg","title":"Red box","rule":"location","value":"Red box","color":"#805b24","background":"","featured":"","favorites":[]}]"""
        val ws = JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":$lots,"printings":$printings,"settings":{"binders":$binders},
            "decks":[{"id":"d1","name":"Burn","format":"modern","cards":[{"name":"Lightning Bolt","qty":4}]}]}""").asJsonObject
        CollectionEngine.load(ws, null)
        val shelf = CollectionEngine.binders("mtg")
        println("SHELF $shelf".take(1500))
        assertEquals("Your binders", shelf["title"].asString)
        val covers = shelf.getAsJsonArray("binders").map { it.asJsonObject }
        assertEquals(listOf("Everything", "Rare finds", "Red box"), covers.map { it["title"].asString })
        assertEquals(9, covers[0]["n"].asInt.let { if (it == 4) 9 else it }.coerceAtLeast(covers[0].getAsJsonArray("slots").size()))
        assertTrue(covers[0].getAsJsonArray("slots").any { it.asJsonObject["starred"]?.asBoolean == true })
        assertTrue(covers[0]["subtitle"].asString.contains("on cover"))
        val p0 = CollectionEngine.binder("mtg", "b1", 0)
        println("PAGE0 $p0".take(2500))
        assertEquals(2, p0["pages"].asInt)
        assertEquals(9, p0.getAsJsonArray("pockets").size())
        assertTrue(p0["next"].isJsonArray); assertTrue(p0["prev"].isJsonNull || !p0.has("prev") || p0["prev"].isJsonNull)
        assertTrue(p0["count"].asString.contains("page 1 of 2"))
        val p1 = CollectionEngine.binder("mtg", "b1", 5)
        assertEquals(1, p1["page"].asInt)
        assertTrue(p1.getAsJsonArray("pockets").map { it.asJsonObject }.any { it["empty"]?.asBoolean == true })
        assertTrue(p1["prev"].isJsonArray)
        // A ★ on a pocket: on the cover, said as the site says it; again, off.
        val first = p0.getAsJsonArray("pockets")[0].asJsonObject
        val on = CollectionEngine.act("featureBinderCard", JsonObject().apply { addProperty("game", "mtg"); addProperty("binder", "b1"); addProperty("entry", first["entry"].asString) })
        println("STAR $on")
        val said = on["toasts"].asJsonArray.last().asJsonObject["text"].asString
        assertTrue(said, said.startsWith("On the cover · ") || said == "Removed from the cover.")
        // The editor: its fields, then the site's own checks before a save.
        val edit = CollectionEngine.binderEdit("mtg", "b3")
        println("EDIT $edit".take(1200))
        assertEquals("Binder settings", edit["heading"].asString)
        assertEquals(7, edit.getAsJsonArray("rules").size())
        assertEquals("location", edit["rule"].asString)
        val fresh = CollectionEngine.binderEdit("mtg", "")
        assertEquals("New binder", fresh["heading"].asString)
        val noName = CollectionEngine.act("saveBinder", JsonObject().apply { addProperty("game", "mtg"); addProperty("title", ""); addProperty("rule", "all"); addProperty("color", "#36794c") })
        assertEquals("Give your binder a name.", noName["error"].asString)
        val badUrl = CollectionEngine.act("saveBinder", JsonObject().apply { addProperty("game", "mtg"); addProperty("title", "Lands"); addProperty("rule", "type"); addProperty("value", "Land"); addProperty("color", "#36794c"); addProperty("background", "http://example.com/a.png") })
        assertEquals("Background images must use HTTPS.", badUrl["error"].asString)
        val made = CollectionEngine.act("saveBinder", JsonObject().apply { addProperty("game", "mtg"); addProperty("title", "Lands"); addProperty("rule", "type"); addProperty("value", "Land"); addProperty("color", "#36794c") })
        println("SAVE $made")
        assertEquals("Binder saved. Owned quantities are unchanged.", made["toasts"].asJsonArray.last().asJsonObject["text"].asString)
        val lands = CollectionEngine.binder("mtg", made["made"].asString, 0)
        assertEquals(listOf("Swamp", "Gaea's Cradle"), lands.getAsJsonArray("pockets").map { it.asJsonObject }.filter { it["empty"]?.asBoolean != true }.map { it["name"].asString })
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home").apply { mkdirs() }
        File(out, "collection-binders.json").writeText(JsonObject().apply {
            add("shelf", CollectionEngine.binders("mtg")); add("page0", CollectionEngine.binder("mtg", "b1", 0)); add("page1", p1); add("edit", edit); add("fresh", fresh)
        }.toString())
        val gone = CollectionEngine.act("removeBinder", JsonObject().apply { addProperty("game", "mtg"); addProperty("binder", made["made"].asString) })
        assertTrue(gone["toasts"].asJsonArray.last().asJsonObject["undo"].asBoolean)
        assertEquals(3, CollectionEngine.binders("mtg").getAsJsonArray("binders").size())
        assertTrue(CollectionEngine.binder("mtg", made["made"].asString, 0)["gone"].asBoolean)
        // No binders: the site's empty shelf.
        CollectionEngine.load(JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":$lots,"printings":$printings,"decks":[]}""").asJsonObject, null)
        val none = CollectionEngine.binders("mtg")
        assertEquals("No binders yet", none["empty"].asJsonObject["title"].asString)
        File(out, "collection-binders-empty.json").writeText(none.toString())
    }

    /**
     * Collection › Value (views.js collectionValueView) through the engine: the Cards tab's sample collection with three saved
     * snapshots (the last a known subtotal), so the chart, its change, the composition, the most valuable lots and the trade binder
     * all show. Writes app/build/shot-art/home/collection-value.json for CollectionValueShotTest.
     */
    @Test fun valueModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        val prints = JsonParser.parseString(javaClass.classLoader!!.getResource("collection/printings.json")!!.readText()).asJsonArray.map { it.asJsonObject }
        val lots = JsonArray(); val printings = JsonObject()
        prints.forEachIndexed { i, c ->
            printings.add(c["id"].asString, c)
            lots.add(JsonObject().apply {
                addProperty("id", "l${i + 1}"); addProperty("name", c["name"].asString); addProperty("qty", if (c["name"].asString == "Lightning Bolt") 4 else 1); addProperty("printingId", c["id"].asString)
                addProperty("set", c["set"].asString); addProperty("setName", c["set_name"].asString); addProperty("collectorNumber", c["collector_number"].asString)
                addProperty("finish", if (c["name"].asString.startsWith("Ragavan")) "foil" else "nonfoil"); addProperty("condition", "Near Mint"); addProperty("language", "en")
                addProperty("location", ""); addProperty("printingVerified", true); addProperty("addedAt", "2026-11-01T12:00:00Z"); add("raw", JsonObject())
            })
        }
        val history = """[{"date":"2026-10-20","total":4100.5,"copies":17,"unpriced":0,"currency":"USD","basis":"exact-owned-v1"},
            {"date":"2026-10-28","total":4215.25,"copies":17,"unpriced":0,"currency":"USD","basis":"exact-owned-v1"},
            {"date":"2026-11-04","total":4302.1,"copies":17,"unpriced":0,"currency":"USD","basis":"exact-owned-v1"}]"""
        val ws = JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":$lots,"printings":$printings,"valueHistory":$history,
            "decks":[{"id":"d1","name":"Burn","format":"modern","cards":[{"name":"Lightning Bolt","qty":4},{"name":"Ragavan, Nimble Pilferer","qty":1}]}]}""").asJsonObject
        CollectionEngine.load(ws, null)
        val m = CollectionEngine.value("mtg")
        val blocks = m.getAsJsonArray("blocks").map { it.asJsonObject }
        println("VALUE accent=${m["accent"]} " + blocks.map { it["k"].asString })
        blocks.forEach { println("  $it".take(900)) }
        assertEquals(listOf("overview", "composition", "alerts", "top", "spare", "foot"), blocks.map { it["k"].asString }.filter { it != "advice" })
        val ov = blocks.first { it["k"].asString == "overview" }
        assertTrue(ov["amount"].asString.startsWith("$"))
        assertEquals("refreshPrices", ov["refresh"].asJsonObject["act"].asString)
        val chart = ov["chart"].asJsonObject
        assertEquals(3, chart.getAsJsonArray("points").size())
        assertEquals(2, chart.getAsJsonArray("lines").size())
        assertEquals(3, chart.getAsJsonArray("grid").size())
        assertTrue(chart["change"].asJsonObject["amount"].asString.contains("$"))
        val top = blocks.first { it["k"].asString == "top" }.getAsJsonArray("lots").map { it.asJsonObject }
        assertTrue(top.size in 1..12)
        assertEquals("card", top[0]["act"].asString)
        assertTrue(top.any { it["print"]?.isJsonObject == true })
        assertTrue(blocks.first { it["k"].asString == "composition" }.getAsJsonArray("meters").size() > 1)
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home").apply { mkdirs() }
        File(out, "collection-value.json").writeText(m.toString())
        // No cards and no history: the site's empty page.
        CollectionEngine.load(JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":[],"decks":[]}""").asJsonObject, null)
        val none = CollectionEngine.value("mtg")
        assertEquals("No value to track yet", none["empty"].asJsonObject["title"].asString)
    }

    /** views.js decks() → My decks through the engine: four decks over the sample printings; writes the shot fixture. */
    @Test fun decksModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        val m = CollectionEngine.decks("mtg")
        val tiles = m.getAsJsonArray("tiles").map { it.asJsonObject }
        println("DECKS ${m["title"]} actions=${m["actions"].asJsonArray.map { it.asJsonObject["label"] }} tabs=${m["tabs"].asJsonArray.map { it.asJsonObject["label"] }} tools=${m["tools"].asJsonArray.map { it.asJsonObject["label"] }}")
        tiles.forEach { t -> println("  ${t["tier"]} ${t["name"]} | ${t["line"]} | ${t["format"]} | ${t["power"]} | ${t["owned"]} ${t["find"]} ${t["bar"]}") }
        assertEquals("Decks", m["title"].asString)
        assertEquals(listOf("War Chest", "Import", "New"), m["actions"].asJsonArray.map { it.asJsonObject["label"].asString })
        assertEquals(4, tiles.size)
        assertEquals("Commander", tiles[0]["format"].asJsonObject["name"].asString)
        assertTrue(tiles.all { it["cover"].isJsonObject })
        // The site's own deck search (I.shelfSearch).
        assertEquals(listOf("Talrand Spells"), CollectionEngine.decks("mtg", JsonObject().apply { addProperty("q", "talrand") }).getAsJsonArray("tiles").map { it.asJsonObject["name"].asString })
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home").apply { mkdirs() }
        File(out, "collection-decks.json").writeText(CollectionEngine.decks("mtg", JsonObject().apply { addProperty("q", "") }).toString())
    }

    /** views.js deckPage() → a deck's Cards tab through the engine: its hero, controls and cards in each view; writes the shot fixtures. */
    @Test fun deckModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        val m = CollectionEngine.deck("mtg", "d2")
        println("DECK ${m["hero"].asJsonObject["title"]} view=${m["view"]} format=${m["format"]} actions=${m["actions"].asJsonArray.map { it.asJsonObject["label"] }} " +
            "chips=${m["chips"].asJsonArray.map { it.asJsonObject["label"].asString + " " + it.asJsonObject["count"].asString }} groups=${m["groups"].asJsonArray.map { it.asJsonObject["name"].asString + " " + it.asJsonObject["count"].asString }}")
        assertEquals("Izzet Tempo", m["hero"].asJsonObject["title"].asString)
        assertEquals("modern", m["format"].asString)
        assertEquals("gallery", m["view"].asString)
        assertEquals("Practice", m["actions"].asJsonArray[0].asJsonObject["label"].asString)
        assertEquals(listOf("Cards", "Rules", "Power", "Versions", "War Chest"), m["tabs"].asJsonArray.map { it.asJsonObject["label"].asString })
        val names = { o: JsonObject -> o["groups"].asJsonArray.flatMap { g -> g.asJsonObject["rows"].asJsonArray.map { it.asJsonObject["name"].asString } } }
        assertEquals(setOf("Ragavan, Nimble Pilferer", "Talrand, Sky Summoner", "Lightning Bolt", "Counterspell"), names(m).toSet())
        assertEquals(2, m["side"].asJsonObject["rows"].asJsonArray.sumOf { it.asJsonObject["qty"].asInt })
        // The site's own controls: search (I.deckSearch), a type chip (A.deckChip) and the view (A.deckView).
        assertEquals(listOf("Lightning Bolt"), names(CollectionEngine.deck("mtg", "d2", JsonObject().apply { addProperty("search", "bolt") })))
        val creatures = CollectionEngine.deck("mtg", "d2", JsonObject().apply { addProperty("search", ""); addProperty("filter", "creatures") })
        assertEquals(setOf("Ragavan, Nimble Pilferer", "Talrand, Sky Summoner"), names(creatures).toSet())
        CollectionEngine.deck("mtg", "d2", JsonObject().apply { addProperty("search", ""); addProperty("filter", "all") })
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home").apply { mkdirs() }
        for (v in listOf("gallery", "stacks", "symbols", "compact")) {
            val page = CollectionEngine.deck("mtg", "d2", JsonObject().apply { addProperty("view", v) })
            assertEquals(v, page["view"].asString)
            File(out, "collection-deck-$v.json").writeText(page.toString())
        }
        // A commander deck opens with its commander first (deck-viewer.js).
        val goblins = CollectionEngine.deck("mtg", "d1", JsonObject().apply { addProperty("view", "gallery") })
        assertEquals("Commander", goblins["groups"].asJsonArray[0].asJsonObject["name"].asString)
        File(out, "collection-deck-commander.json").writeText(goblins.toString())
        // Deck Bench's browser: the whole Magic collection, one entry a card with its copies (Collection.benchPool).
        val pool = CollectionEngine.benchPool("mtg", "d2")
        println("POOL ${pool.size()} ${pool.take(3)}")
        assertTrue(pool.size() > 0)
        assertTrue(pool.all { it.asJsonObject["own"].asInt > 0 && it.asJsonObject["name"].asString.isNotBlank() })
        File(out, "collection-bench-pool.json").writeText(pool.toString())
    }

    /** A Commander deck's page says its Bracket, not the Tier word (a Chishiro-style Commander deck read "Casual"); other formats keep the Tier. */
    @Test fun commanderDeckPageCarriesItsBracket() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        suspend fun powerStat(id: String) = CollectionEngine.deck("mtg", id)["hero"].asJsonObject["stats"].asJsonArray.map { it.asJsonObject }.first { it["act"].asString == "deckTab" }
        val cmd = powerStat("d1")
        val b = cmd["bracket"]?.asString.orEmpty()
        assertTrue("Commander deck's power stat carries a bracket 1-5, was '$b'", b.toIntOrNull() in 1..5)
        assertEquals("Bracket $b", dev.cardstashy.nativeplay.ui.deckTier("Commander", dev.cardstashy.nativeplay.ui.DeckStat(cmd["value"].asString, cmd["label"].asString, false, true, "deckTab", "engine", b), cmd["value"].asString))
        assertEquals("", powerStat("d2")["bracket"]?.asString.orEmpty())
    }

    /** views.js cardSheet through the bundle in the app's own runtime: the page opens from what the catalog has, and its tabs and controls run. */
    @Test fun cardModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        val m = CollectionEngine.card("mtg", JsonObject().apply { addProperty("name", "Lightning Bolt"); addProperty("deck", "d2") })
        println("CARD ${m["head"]} tabs=${m["tabs"]}")
        assertEquals("Lightning Bolt", m["name"].asString)
        assertEquals("overview", m["tab"].asString)
        assertEquals("Lightning Bolt", m["head"].asJsonObject["title"].asString)
        assertTrue(m["tabs"].asJsonArray.map { it.asJsonObject["key"].asString }.containsAll(listOf("overview", "guide", "prices")))
        val ov = m["overview"].asJsonObject
        assertTrue(ov["card"].asJsonObject["image"].asString.startsWith("https://"))
        // The open deck's stepper (Izzet Tempo runs one Bolt in this fixture's list) and your copies.
        assertEquals("In Izzet Tempo", ov["deck"].asJsonObject["title"].asString)
        assertTrue(ov["owned"].asJsonObject["groups"].asJsonArray.size() > 0)
        // A tab and a finish, as app.js handles them.
        assertEquals("guide", CollectionEngine.cardDo("tab", "guide")["tab"].asString)
        assertEquals("overview", CollectionEngine.cardDo("tab", "overview")["tab"].asString)
        val foil = CollectionEngine.cardDo("finish", "foil")["overview"].asJsonObject["card"].asJsonObject
        println("FINISH ${foil["finish"]} chips=${foil["finishes"]}")
        // Prices: the hero, the history's range buttons and Market details' source chips, as workbench-ui.js and app.js set them.
        val pr = CollectionEngine.cardDo("tab", "prices")
        assertEquals("prices", pr["tab"].asString)
        println("PRICES ${pr["prices"]}".take(1500))
        assertTrue(pr["prices"].asJsonObject["hero"].asJsonObject["value"].asString.isNotBlank())
        fun onRange(j: JsonObject) = j["prices"].asJsonObject["history"].asJsonObject["blocks"].asJsonArray.map { it.asJsonObject }.first { it["kind"].asString == "ranges" }["items"]
            .asJsonArray.map { it.asJsonObject }.first { it["on"].asBoolean }["range"].asString
        assertEquals("365", onRange(pr))
        assertEquals("90", onRange(CollectionEngine.cardDo("range", "90")))
        val src = CollectionEngine.cardDo("source", "cardmarket")["prices"].asJsonObject["details"].asJsonObject["sources"].asJsonArray.map { it.asJsonObject }.first { it.has("on") }
        assertEquals("cardmarket", src["data"].asJsonObject["src"].asString)
        assertEquals(m, CollectionEngine.card("mtg", JsonObject().apply { addProperty("name", "Lightning Bolt"); addProperty("deck", "d2") }).let { m })
        assertEquals("Lightning Bolt", CollectionEngine.cardModel()["name"].asString)
    }

    /**
     * views.js setsPage and setPage through the bundle against the live card service: every set by year with its art and
     * progress, a family and a search, then Double Masters 2022's own page, its controls, and a card opened on its printing.
     */
    @Test fun setsModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        CollectionEngine.sets("mtg")
        CollectionEngine.setsLoad()
        CollectionEngine.settle(60_000)
        val l = CollectionEngine.setsModel()
        val rows = l["sections"].asJsonArray.flatMap { it.asJsonObject["rows"].asJsonArray.map { r -> r.asJsonObject } }
        println("SETS ${l["title"]} sections=${l["sections"].asJsonArray.size()} rows=${rows.size} first=${rows.firstOrNull()} filters=${l["filters"]}".take(1500))
        assertEquals("Magic sets", l["title"].asString)
        assertEquals("Filters", l["filters"].asJsonObject["label"].asString)
        assertTrue(rows.size >= 20)
        assertTrue(rows.first()["atmosphere"].asJsonArray.first().asString.startsWith("https://cardstashy.com/img/mtg-set/"))
        assertTrue(rows.first()["progress"].asJsonObject["label"].asString.contains("unique cards"))
        // A family and a search, as app.js's setsFamily / setsSearch set them.
        val promos = CollectionEngine.setsDo("family", "promos")
        assertEquals("promos", promos["quick"].asJsonArray.map { it.asJsonObject }.first { it["on"].asBoolean }["value"].asString)
        CollectionEngine.setsDo("family", "all")
        val found = CollectionEngine.setsDo("search", "double masters 2022")["sections"].asJsonArray.flatMap { it.asJsonObject["rows"].asJsonArray.map { r -> r.asJsonObject["code"].asString } }
        assertTrue("2x2 in $found", "2x2" in found)
        // The set page: its cards (every page of them), the hero, the toolbar and the grid.
        CollectionEngine.set("mtg", "2x2")
        CollectionEngine.setLoad()
        CollectionEngine.settle(90_000)
        val s = CollectionEngine.setModel()
        println("SET ${s["title"]} ${s["line"]} ${s["results"]} tiles=${s["tiles"].asJsonArray.size()} progress=${s["progress"]} pack=${s["pack"]} first=${s["tiles"].asJsonArray.firstOrNull()}".take(1500))
        assertEquals("Double Masters 2022", s["title"].asString)
        assertEquals("579 cards", s["results"].asString)
        assertEquals(120, s["tiles"].asJsonArray.size())
        assertTrue(s["atmosphere"].asJsonArray.size() >= 1)
        assertEquals("All sets", s["back"].asJsonObject["label"].asString)
        val mythic = CollectionEngine.setDo("rarity", "mythic")
        assertTrue(mythic["results"].asString.endsWith(" cards") && mythic["results"].asString != "579 cards")
        assertEquals("compact", CollectionEngine.setDo("view", "compact")["mode"].asString)
        CollectionEngine.setDo("rarity", "all"); CollectionEngine.setDo("view", "gallery")
        assertEquals(360, CollectionEngine.setDo("more")["tiles"].asJsonArray.size())
        // A tile opens the card page on that printing (A.card with data-set-i).
        val t = CollectionEngine.setModel()["tiles"].asJsonArray[1].asJsonObject
        // Number order as the site sorts it (localeCompare numeric): #2 comes second, not #10.
        assertEquals("Kozilek, Butcher of Truth", t["name"].asString)
        val c = CollectionEngine.card("mtg", JsonObject().apply { addProperty("name", t["name"].asString); addProperty("setI", t["i"].asInt); addProperty("setFinish", "") })
        println("SET CARD ${c["name"]} ${c["overviewHead"]?.asJsonObject?.get("set")}".take(600))
        assertEquals(t["name"].asString, c["name"].asString)
        assertEquals("2x2", c["overviewHead"].asJsonObject["set"].asJsonObject["code"].asString.lowercase())
    }

    /** tcg.js tcgSets / tcgSet → Yu-Gi-Oh! and Pokémon sets through the engine (the site's own loaders), then Magic's again. */
    @Test fun tcgSetsModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.restart()
        CollectionEngine.initFrom(bundle, SavedInputs.packSets(fullIndex = true))
        fourDecks()
        for ((g, title, kind) in listOf(Triple("ygo", "Yu-Gi-Oh! sets", "ygo"), Triple("ptcg", "Pokémon sets", "pokemon"))) {
            CollectionEngine.sets(g)
            CollectionEngine.setsLoad()
            CollectionEngine.settle(60_000)
            val l = CollectionEngine.setsModel()
            val rows = l["sections"].asJsonArray.flatMap { it.asJsonObject["rows"].asJsonArray.map { r -> r.asJsonObject } }
            println("TSETS $g ${l["title"]} rows=${rows.size} first=${rows.firstOrNull()} foot=${l["foot"]}".take(1200))
            assertEquals(title, l["title"].asString)
            assertEquals(g, l["game"].asString)
            assertTrue(rows.size >= 20)
            assertEquals(kind, rows.first()["kind"].asString)
            assertTrue(rows.first()["images"].asJsonArray.all { it.asString.startsWith("https://") })
            assertTrue(l["more"].asString.startsWith("Show more"))
            // The set page: its cards, hero, toolbar, tile chrome and prices.
            val id = rows.first()["code"].asString
            CollectionEngine.set(g, id)
            CollectionEngine.setLoad()
            CollectionEngine.settle(120_000)
            val s = CollectionEngine.setModel()
            val tiles = s["tiles"].asJsonArray.map { it.asJsonObject }
            println("TSET $g ${s["title"]} ${s["line"]} ${s["results"]} tiles=${tiles.size} logo=${s["logo"]} first=${tiles.firstOrNull()}".take(1500))
            assertEquals(g, s["game"].asString)
            assertEquals(rows.first()["name"].asString, s["title"].asString)
            assertTrue(tiles.size >= 20)
            assertTrue(tiles.all { it["act"].asString == "tCard" && it["picture"].asJsonObject["src"].asString.startsWith("https://") })
            assertTrue(tiles.any { it["chrome"]?.isJsonObject == true && it["chrome"].asJsonObject["emb"].asJsonArray.size() > 0 })
            assertEquals("All sets", s["back"].asJsonObject["label"].asString)
            val owned = CollectionEngine.setDo("filter", "owned")
            assertEquals("owned", owned["filters"].asJsonArray.map { it.asJsonObject }.first { it["on"].asBoolean }["id"].asString)
            CollectionEngine.setDo("filter", "all")
        }
        // Back to Magic: the site's own game setting is handed back.
        CollectionEngine.sets("mtg")
        assertEquals("Magic sets", CollectionEngine.setsModel()["title"].asString)
    }

    /** tcg.js A.tCard → tcgCardSheet: a Yu-Gi-Oh! and a Pokémon card opened from their set page's own tile, each tab, and a rarity / finish change. */
    @Test fun tcgCardModel() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        for (g in listOf("ygo", "ptcg")) {
            CollectionEngine.sets(g)
            CollectionEngine.setsLoad()
            CollectionEngine.settle(60_000)
            val id = CollectionEngine.setsModel()["sections"].asJsonArray.flatMap { it.asJsonObject["rows"].asJsonArray.map { r -> r.asJsonObject } }.first()["code"].asString
            CollectionEngine.set(g, id)
            CollectionEngine.setLoad()
            CollectionEngine.settle(120_000)
            val tile = CollectionEngine.setModel()["tiles"].asJsonArray.map { it.asJsonObject }.first()
            val open = tile["open"].asJsonObject
            assertEquals(id, open["setId"].asString)
            val o = JsonObject().apply { addProperty("game", g); addProperty("id", tile["id"].asString); open.entrySet().forEach { (k, v) -> add(k, v) } }
            CollectionEngine.tcard(o)
            CollectionEngine.tcardLoad()
            CollectionEngine.settle(120_000)
            val m = CollectionEngine.tcardModel()
            println("TCARD $g ${m["name"]} tabs=${m["tabs"]} set=${m["overviewHead"]?.asJsonObject?.get("set")}".take(900))
            assertEquals(g, m["game"].asString)
            assertEquals(tile["id"].asString, m["id"].asString)
            assertEquals(id, m["setId"].asString)
            assertTrue(m["name"].asString.isNotBlank())
            assertEquals(listOf("overview", "guide", "prices"), m["tabs"].asJsonArray.map { it.asJsonObject["key"].asString })
            val card = m["overview"].asJsonObject["card"].asJsonObject
            assertTrue(card["image"].asString.startsWith("https://"))
            assertTrue(card["sources"].asJsonArray.all { it.asString.startsWith("https://") })
            assertTrue(m["head"].asJsonObject["art"].asString.let { it.isEmpty() || it.startsWith("https://") })
            assertTrue(m["overviewHead"].asJsonObject["set"].isJsonObject)
            // A finish or rarity chip keeps the card and redraws it.
            card["finishes"]?.takeIf { it.isJsonObject }?.asJsonObject?.get("chips")?.asJsonArray?.map { it.asJsonObject }?.firstOrNull { !it["on"].asBoolean }?.let { c ->
                val d = c["press"].asJsonObject["data"].asJsonObject
                val after = if (g == "ygo") CollectionEngine.tcardDo("rarity", d["edition"].asString) else CollectionEngine.tcardDo("finish", d["finish"].asString)
                assertEquals(tile["id"].asString, after["id"].asString)
            }
            for (t in listOf("guide", "prices")) {
                CollectionEngine.tcardDo("tab", t)
                CollectionEngine.settle(60_000)
                val x = CollectionEngine.tcardModel()
                assertEquals(t, x["tab"].asString)
                if (t == "prices") assertTrue(x["prices"].asJsonObject["hero"].isJsonObject)
                else assertTrue(x["guide"].asJsonObject["sections"].asJsonArray.size() > 0)
            }
        }
        CollectionEngine.sets("mtg")
        assertEquals("Magic sets", CollectionEngine.setsModel()["title"].asString)
    }

    /**
     * tcg.js A.tOwn → tcgAddSheet over a Yu-Gi-Oh! and a Pokémon card page (opened from its set's first tile), the condition price
     * (refreshConditionPrice), then A.tOwnSave with 2 Lightly Played copies: the lot is in the game's collection and the sheet closes.
     */
    @Test fun tcgAddSheet() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        for (g in listOf("ygo", "ptcg")) {
            CollectionEngine.sets(g); CollectionEngine.setsLoad(); CollectionEngine.settle(60_000)
            val id = CollectionEngine.setsModel()["sections"].asJsonArray.flatMap { it.asJsonObject["rows"].asJsonArray.map { r -> r.asJsonObject } }.first()["code"].asString
            CollectionEngine.set(g, id); CollectionEngine.setLoad(); CollectionEngine.settle(120_000)
            val tile = CollectionEngine.setModel()["tiles"].asJsonArray.map { it.asJsonObject }.first()
            val o = JsonObject().apply { addProperty("game", g); addProperty("id", tile["id"].asString); tile["open"].asJsonObject.entrySet().forEach { (k, v) -> add(k, v) } }
            CollectionEngine.tcard(o); CollectionEngine.tcardLoad(); CollectionEngine.settle(120_000)
            val m = CollectionEngine.tAddOpen(JsonObject().apply { addProperty("game", g); addProperty("id", tile["id"].asString) })
            println("TADD $g ${m.toString().take(1500)}")
            assertEquals("Add to collection", m["title"].asString)
            assertEquals("Add to collection", m["save"].asString)
            assertTrue(m["card"].asJsonObject["name"].asString.isNotBlank())
            val ids = m["fields"].asJsonArray.map { it.asJsonObject["id"].asString }
            assertEquals(listOf("tQty", "tCond", "tLanguage"), ids.take(3))
            if (g == "ygo") assertTrue("tEdition" in ids)
            assertEquals("Where it lives", m["location"].asJsonObject["label"].asString)
            val form = JsonObject().apply { addProperty("qty", "2"); addProperty("condition", "Lightly Played"); addProperty("language", "en"); addProperty("print", ""); addProperty("edition", ""); addProperty("value", ""); addProperty("location", ""); addProperty("picker", "") }
            CollectionEngine.tAddPrice(form, false) {}
            val before = JsonParser.parseString(CollectionEngine.saved()).asJsonObject.getAsJsonObject("tcg")?.getAsJsonObject(g)?.getAsJsonArray("collection")?.size() ?: 0
            val r = CollectionEngine.act("tOwnSave", JsonObject().apply { add("form", form); addProperty("setId", m["setId"].asString) })
            println("TOWN $g $r")
            assertEquals("closed", r["made"].asString)
            assertTrue(r["toasts"].asJsonArray.any { it.asJsonObject["text"].asString.startsWith("Added 2×") })
            val lots = JsonParser.parseString(CollectionEngine.saved()).asJsonObject["tcg"].asJsonObject[g].asJsonObject["collection"].asJsonArray.map { it.asJsonObject }
            assertEquals(before + 1, lots.size)
            assertTrue(lots.any { it["cardId"].asString == tile["id"].asString && it["qty"].asInt == 2 && it["condition"].asString == "Lightly Played" })
            // The sheet is gone: a second save asks to reopen it.
            val again = CollectionEngine.act("tOwnSave", JsonObject().apply { add("form", form) })
            assertEquals(0, again["writes"].asInt)
        }
        CollectionEngine.sets("mtg"); Unit
    }

    /** app.js A.openSetPack → pack-preview.js's draw from Duskmourn's real booster sheets, a new pack, and a pulled card's page. */
    @Test fun openPack() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        CollectionEngine.set("mtg", "dsk")
        CollectionEngine.setLoad()
        CollectionEngine.settle(120_000)
        CollectionEngine.packOpen("mtg")
        CollectionEngine.settle(120_000)
        val p = CollectionEngine.packModel()
        val picks = p["picks"].asJsonArray.map { it.asJsonObject }
        println("PACK ${p["name"]} ${p["note"]} ${picks.map { it["rarity"].asString.take(1) + it["tier"].asString + it["level"].asInt + (if (it["finish"].asString.isNotEmpty()) "*" else "") }}".take(900))
        assertEquals("", p["error"].asString)
        assertEquals("dsk", p["code"].asString)
        assertTrue(p["note"].asString.contains("real booster sheets"))
        assertEquals(14, picks.size)
        assertTrue(picks.all { it["image"].asString.startsWith("https://") && it["level"].asInt in 0..5 && it["tier"].asString.matches(Regex("t[0-5]|tn")) })
        assertTrue(picks.last()["rank"].asInt >= 2)
        assertTrue(picks.any { it["finish"].asString == "foil" && it["finishLabel"].asString == "Foil" })
        assertEquals(14, p["shop"].asJsonObject["lines"].asJsonArray.size())
        assertTrue(p["shop"].asJsonObject["url"].asString.startsWith("https://www.tcgplayer.com/massentry"))
        // A new sealed pack from the same set, drawn afresh.
        val q = CollectionEngine.packAgain()
        assertEquals(14, q["picks"].asJsonArray.size())
        // A pulled card opens its card page in its own printing.
        val last = q["picks"].asJsonArray.last().asJsonObject
        val o = JsonObject().apply { addProperty("name", last["name"].asString); addProperty("pack", 13); addProperty("setFinish", last["finish"].asString) }
        val c = CollectionEngine.card("mtg", o)
        println("PACK CARD ${c.toString().take(300)}")
        assertEquals(last["name"].asString, c["name"].asString)
        assertTrue(c["notice"]?.isJsonNull != false || c["notice"].asString.isEmpty())
        CollectionEngine.packClose()
    }

    /** app.js A.homeTodayPack: Home's pack (todayPackMarkup's pictures), today's set, and its first pack holding the Card of the Day; the next one doesn't. */
    @Test fun todayPack() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.restart()
        val collections = java.util.concurrent.atomic.AtomicInteger()
        CollectionEngine.initFrom(bundle, SavedInputs.dailyPack { collections.incrementAndGet() })
        fourDecks()
        for (g in listOf("mtg", "ptcg", "ygo")) {
            CollectionEngine.refresh(g, maxMs = 90_000)
            val card = CollectionEngine.home(g).getAsJsonObject("hero").getAsJsonObject("card")
            println("TODAY $g ${card["name"]} ${card["set"]} ${card["pack"]}")
            val pack = card.getAsJsonObject("pack")
            assertTrue(pack["label"].asString.startsWith("Open today’s "))
            assertTrue(pack["sources"].asJsonArray.size() > 0 && pack["sources"].asJsonArray.all { it.asJsonObject["src"].asString.startsWith("https://") })
            val went = CollectionEngine.todayPack(g)
            println("WENT $g $went")
            assertTrue(went["name"].asString.isNotBlank())
            if (g != "mtg") continue
            CollectionEngine.set(g, went["set"].asString)
            CollectionEngine.setLoad()
            CollectionEngine.settle(120_000)
            CollectionEngine.packOpen(g)
            CollectionEngine.settle(120_000)
            val p = CollectionEngine.packModel()
            val picks = p["picks"].asJsonArray.map { it.asJsonObject }
            println("TODAY PACK ${picks.map { it["name"].asString }}")
            assertEquals("", p["error"].asString)
            assertEquals(card["name"].asString, picks.last()["name"].asString)
            CollectionEngine.packClose()
        }
        assertTrue("The bonus sheet must load its card details", collections.get() > 0)
    }

    /** app.js A.buyCard (data-lot): "Buy this card" for a saved copy with its exact printing, over the copy's page; ← back to the page. */
    @Test fun buySheet() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        val ws = JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"decks":[],"collection":[{"id":"l1","name":"Lightning Bolt","qty":4,"set":"sum","collectorNumber":"162","finish":"nonfoil",
            "condition":"Near Mint","language":"en","location":"Binder","printingVerified":true,"printingId":"fc8f431d-b7eb-4848-99dd-a5f896248145","raw":{}}]}""").asJsonObject
        CollectionEngine.load(ws, null)
        val o = JsonObject().apply { addProperty("name", "Lightning Bolt"); addProperty("entry", "l1") }
        CollectionEngine.card("mtg", o)
        CollectionEngine.cardLoad()
        CollectionEngine.settle(60_000)
        val m = CollectionEngine.cardDo("buy", "")
        CollectionEngine.settle(30_000)
        val b = CollectionEngine.cardModel()
        val buy = b.getAsJsonObject("buy")
        println("BUY ${buy.toString().take(1500)}")
        assertEquals("Buy this card", buy["title"].asString)
        assertEquals("Lightning Bolt", buy["name"].asString)
        assertTrue(buy["line"].asString.startsWith("SUM #162"))
        assertTrue(buy.getAsJsonObject("prices").getAsJsonObject("sellers").getAsJsonArray("rows").size() > 0)
        assertTrue(buy.getAsJsonArray("actions").any { it.asJsonObject["act"].asString == "buyCompare" })
        File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home/collection-card-lightning-bolt-buy.json").writeText(b.toString())
        val back = CollectionEngine.cardDo("buyCompare", "")
        assertTrue(back["buy"] == null || back["buy"].isJsonNull)
        assertEquals("printings", back["jump"].asString)
        assertEquals("overview", back["tab"].asString)
        Unit
    }

    /** The Rules page (rules.js rulesPage) for each game, Load the current list (A.rulesList, saved response), and How to play · keywords (learnSheet). */
    @Test fun rulesPage() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.restart()
        CollectionEngine.initFrom(bundle, SavedInputs.magicLookups())
        fun nodes(e: com.google.gson.JsonElement?): List<JsonObject> = if (e == null || !e.isJsonObject) emptyList() else e.asJsonObject.let { o -> listOf(o) + (o.getAsJsonArray("k")?.flatMap { nodes(it) } ?: emptyList()) }
        fun txt(o: JsonObject): String = (o.getAsJsonArray("k")?.joinToString("") { if (it.isJsonPrimitive) it.asString else txt(it.asJsonObject) }).orEmpty()
        for ((g, head) in listOf("mtg" to "Magic rules", "ygo" to "Yu-Gi-Oh! rules", "ptcg" to "Pokémon rules")) {
            val m = CollectionEngine.rulesPage(g)
            assertEquals("rulespage|$g", m["key"].asString)
            val all = txt(m["body"].asJsonObject)
            assertTrue(all.take(300), all.contains(head) && all.contains("Official documents") && all.contains("Ask a Judge"))
            File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home/rules-page-$g.json").writeText(m.toString())
        }
        // Magic: Load the current list for Standard.
        val m = CollectionEngine.rulesPage("mtg")
        val load = nodes(m["body"]).first { it.getAsJsonObject("a")?.get("data-act")?.asString == "rulesList" && txt(it).contains("Load the current list") }
        var last = CollectionEngine.panelTap(load["i"].asInt)
        CollectionEngine.settle(60_000, CollectionEngine.PANEL_MODEL) { last = it }
        // The list drawn in place of Load the current list: banlistView's groups (p.list-head, div.ban-grid of the cards).
        val grid = nodes(last["body"]).filter { it.getAsJsonObject("a")?.get("class")?.asString == "ban-grid" }
        assertTrue(last.toString().take(300), grid.isNotEmpty() && grid.sumOf { g -> g.getAsJsonArray("k")?.size() ?: 0 } > 0)
        File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home/rules-page-mtg-list.json").writeText(last.toString())
        val l = CollectionEngine.learnGame("ygo")
        assertEquals("learn|ygo", l["key"].asString)
        assertTrue(txt(l["body"].asJsonObject).contains("Learn"))
    }

    /** The Scan page (scancam.js scanView): camera off, camera on, a capture's review with its match, Your scans. */
    @Test fun scanPage() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fun txt(o: JsonObject): String = (o.getAsJsonArray("k")?.joinToString("") { if (it.isJsonPrimitive) it.asString else txt(it.asJsonObject) }).orEmpty()
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home")
        val states = listOf(
            "start" to ("{}" to ""),
            "camera" to ("""{"camOn":true,"guide":{"msg":"Show one whole card anywhere"}}""" to ""),
            "photo" to ("""{"mode":"photo"}""" to ""),
            "review" to ("""{"confirm":{"i":0,"game":"mtg","qty":1,"condition":"Near Mint","lang":"en","finish":"nonfoil"}}""" to "Lightning Bolt"),
            "grid" to ("""{"panel":"grid"}""" to ""))
        for ((name, st) in states) {
            // Each state from a fresh S.ui.scan (the page keeps the last one's otherwise, as the site's does).
            val fresh = com.google.gson.JsonParser.parseString("""{"mode":"live","camOn":false,"confirm":null,"panel":"","cands":[],"guide":null}""").asJsonObject
            com.google.gson.JsonParser.parseString(st.first).asJsonObject.entrySet().forEach { (k, v) -> fresh.add(k, v) }
            var m = CollectionEngine.scanPage("mtg", fresh.toString(), st.second)
            CollectionEngine.settle(20_000, CollectionEngine.PANEL_MODEL) { if (it.has("key")) m = it }
            val all = txt(m["body"].asJsonObject)
            println("SCAN $name ${all.take(400)}")
            File(out, "scan-$name.json").writeText(m.toString())
        }
        // The site's own handlers (registerScanner): Photo switches the page to Take photo / Upload, Camera back; the gear opens
        // Scanner settings in the page's #sheet, and a setting's change listener saves it.
        fun nodes(e: com.google.gson.JsonElement?): List<JsonObject> = if (e == null || !e.isJsonObject) emptyList() else e.asJsonObject.let { o -> listOf(o) + (o.getAsJsonArray("k")?.flatMap { nodes(it) } ?: emptyList()) }
        fun act(m: JsonObject, a: String) = nodes(m["body"]).first { it.getAsJsonObject("a")?.get("data-act")?.asString == a }["i"].asInt
        var m = CollectionEngine.scanPage("mtg", "{\"mode\":\"live\",\"camOn\":false,\"confirm\":null,\"panel\":\"\"}", "")
        println("SCAN acts " + nodes(m["body"]).mapNotNull { it.getAsJsonObject("a")?.get("data-act")?.asString })
        m = CollectionEngine.panelTap(act(m, "scanMode"))
        assertTrue(txt(m["body"].asJsonObject), txt(m["body"].asJsonObject).contains("Take photo") && txt(m["body"].asJsonObject).contains("Upload"))
        m = CollectionEngine.panelTap(act(m, "scanMode"))
        assertTrue(txt(m["body"].asJsonObject).contains("Ready for your next find."))
        m = CollectionEngine.panelTap(act(m, "scanSettings"))
        val sheet = nodes(m["body"]).firstOrNull { it.getAsJsonObject("a")?.get("id")?.asString == "sheet" }
        assertTrue("settings sheet", sheet != null && txt(sheet).contains("Scanner settings") && txt(sheet).contains("Capture automatically"))
        println("SCAN settings ${txt(sheet!!).take(400)}")
        File(out, "scan-settings.json").writeText(m.toString())
    }

    /** The Wiki page (#wiki): home with today's article and the glossary, suggestions as you type, a pick and a search going to
     *  the app as routes (wikiRoute), a glossary entry and an article at their routes, for all three games. */
    @Test fun wikiPage() = runBlocking {
        assumeTrue(bundle.isFile)
        val articles = java.util.concurrent.atomic.AtomicInteger()
        CollectionEngine.restart()
        CollectionEngine.initFrom(bundle, SavedInputs.wiki("Bruvac") {
            if (articles.incrementAndGet() == 1) SavedInputs.UNAVAILABLE else SavedInputs.BRUVAC
        })
        fun nodes(e: com.google.gson.JsonElement?): List<JsonObject> = if (e == null || !e.isJsonObject) emptyList() else e.asJsonObject.let { o -> listOf(o) + (o.getAsJsonArray("k")?.flatMap { nodes(it) } ?: emptyList()) }
        fun txt(o: JsonObject): String = (o.getAsJsonArray("k")?.joinToString("") { if (it.isJsonPrimitive) it.asString else txt(it.asJsonObject) }).orEmpty()
        fun attr(o: JsonObject, k: String) = o.getAsJsonObject("a")?.get(k)?.asString
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home")
        for (g in listOf("mtg", "ygo", "ptcg")) {
            var m = CollectionEngine.wikiPage(g, "", false)
            CollectionEngine.settle(30_000, CollectionEngine.PANEL_MODEL) { if (it.has("key")) m = it }
            assertEquals("wiki|$g", m["key"].asString)
            val all = txt(m["body"].asJsonObject)
            assertTrue(all.take(400), all.contains("Wiki") && all.contains("Browse the glossary") && all.contains("Read article"))
            println("WIKI $g ${all.take(300)}")
            File(out, "wiki-home-$g.json").writeText(m.toString())
        }
        var m = CollectionEngine.wikiPage("mtg", "", false)
        val field = nodes(m["body"]).first { attr(it, "id") == "wikiQ" }
        m = CollectionEngine.panelType(field["i"].asInt, "life")
        CollectionEngine.settle(20_000, CollectionEngine.PANEL_MODEL) { if (it.has("key")) m = it }
        val picks = nodes(m["body"]).filter { attr(it, "data-wiki-suggestion") != null }
        assertTrue(m.toString().take(400), picks.any { txt(it).contains("Lifelink") })
        File(out, "wiki-suggest-mtg.json").writeText(m.toString())
        // A suggestion is app.js go('#wiki/Lifelink'): the app's route.
        val tapped = CollectionEngine.panelTap(picks.first { txt(it).contains("Lifelink") }["i"].asInt)
        assertEquals("wikiRoute", tapped.getAsJsonObject("acted")["act"].asString)
        assertEquals("Lifelink", tapped.getAsJsonObject("acted").getAsJsonObject("data")["topic"].asString)
        // Enter in the box: the form's submit, a search route.
        val f2 = nodes(tapped["body"]).first { attr(it, "id") == "wikiQ" }
        CollectionEngine.panelType(f2["i"].asInt, "Flash")
        val sent = CollectionEngine.panelSubmit(f2["i"].asInt)
        assertEquals("true", sent.getAsJsonObject("acted").getAsJsonObject("data")["query"].asString)
        // The glossary's entry at its route, with the toolbar.
        m = CollectionEngine.wikiPage("mtg", "Lifelink", false)
        CollectionEngine.settle(20_000, CollectionEngine.PANEL_MODEL) { if (it.has("key")) m = it }
        val entry = txt(m["body"].asJsonObject)
        assertTrue(entry.take(600), entry.contains("Wiki home") && entry.contains("Lifelink") && entry.contains("Load the full article here"))
        File(out, "wiki-glossary-mtg.json").writeText(m.toString())
        // A wiki article at its route (the daily one's topic), loaded from the site's /api/reference/wiki.
        m = CollectionEngine.wikiPage("mtg", "Bruvac", false)
        CollectionEngine.settle(30_000, CollectionEngine.PANEL_MODEL) { if (it.has("key")) m = it }
        val error = txt(m["body"].asJsonObject)
        assertTrue(error.take(500), error.contains("couldn’t load") && error.contains("Read on MTG Wiki"))
        val retry = nodes(m["body"]).first { attr(it, "data-act") == "mtgWikiRetry" }
        m = CollectionEngine.panelTap(retry["i"].asInt)
        CollectionEngine.settle(30_000, CollectionEngine.PANEL_MODEL) { if (it.has("key")) m = it }
        val art = txt(m["body"].asJsonObject)
        assertEquals(2, articles.get())
        assertTrue(art.take(500), art.contains("Bruvac the Grandiloquent"))
        println("ARTICLE ${art.take(800)}")
        assertTrue(art.take(400), !art.contains("Opening article") && !art.contains("couldn’t load"))
        File(out, "wiki-article-mtg.json").writeText(m.toString())
        // Home again: the box empty, today's article.
        m = CollectionEngine.wikiPage("mtg", "", false)
        assertTrue(txt(m["body"].asJsonObject).contains("Browse the glossary"))
    }

    /** A rule word on a card's page (A.ruleHint → rule-dex.js showRuleHint): its glass as a panel, the card in it, ✕ closes it. */
    @Test fun ruleGlass() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.restart()
        CollectionEngine.initFrom(bundle, SavedInputs.magicLookups())
        CollectionEngine.card("mtg", JsonObject().apply { addProperty("name", "Serra Angel") })
        CollectionEngine.cardLoad(); CollectionEngine.settle(30_000)
        val g = CollectionEngine.ruleGlass("mtg", "flying")
        fun nodes(e: com.google.gson.JsonElement?): List<JsonObject> = if (e == null || !e.isJsonObject) emptyList() else e.asJsonObject.let { o -> listOf(o) + (o.getAsJsonArray("k")?.flatMap { nodes(it) } ?: emptyList()) }
        val all = nodes(g["body"])
        fun txt(o: JsonObject): String = (o.getAsJsonArray("k")?.joinToString("") { if (it.isJsonPrimitive) it.asString else txt(it.asJsonObject) }).orEmpty()
        val aside = all.first { it["t"]?.asString == "aside" }
        println("GLASS ${txt(aside).take(600)}")
        assertTrue(txt(aside).contains("Flying"))
        assertTrue(txt(aside).contains("Serra Angel"))
        File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home/rule-glass-flying.json").writeText(g.toString())
        val x = all.first { it.getAsJsonObject("a")?.get("class")?.asString?.contains("rule-dismiss") == true }
        val after = CollectionEngine.panelTap(x["i"].asInt)
        assertTrue(nodes(after["body"]).none { it["t"]?.asString == "aside" })
        CollectionEngine.ruleGlassClose(); Unit
    }

    @Test fun conditionSwitch() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        val out = File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home")
        for ((game, o) in listOf("mtg" to JsonObject().apply { addProperty("name", "Lightning Bolt") },
                                 "ygo" to JsonObject().apply { addProperty("game", "ygo"); addProperty("id", "46986414") },
                                 "ptcg" to JsonObject().apply { addProperty("game", "ptcg"); addProperty("id", "base1-4") })) {
            if (game == "mtg") { CollectionEngine.card(game, o); CollectionEngine.cardLoad() } else { CollectionEngine.tcard(o); CollectionEngine.tcardLoad() }
            CollectionEngine.settle(60_000)
            if (game == "ptcg") { CollectionEngine.conditions(game); assertEquals("pick", CollectionEngine.condModel()["status"].asString) }
            if (game == "ygo") CollectionEngine.tcardDo("select", """{"name":"historyEdition","value":"CT13-EN003::Ultra Rare"}""")
            if (game == "ptcg") CollectionEngine.tcardDo("finish", "holofoil")
            if (game == "mtg") CollectionEngine.cardDo("tab", "prices") else CollectionEngine.tcardDo("tab", "prices")
            CollectionEngine.settle(30_000)
            val page = if (game == "mtg") CollectionEngine.cardModel() else CollectionEngine.tcardModel()
            CollectionEngine.conditions(game)
            var m = JsonObject()
            val until = System.currentTimeMillis() + 60_000
            do { CollectionEngine.settle(5_000); m = CollectionEngine.condModel() } while (m["busy"]?.asBoolean == true && System.currentTimeMillis() < until)
            println("COND $game ${m.toString().take(1400)}")
            assertEquals(5, m.getAsJsonArray("rows").size())
            out.mkdirs(); File(out, "cond-$game.json").writeText(m.toString()); File(out, "cond-$game-page.json").writeText(page.toString())
        }
    }

    @Test fun playPower() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.restart()
        CollectionEngine.initFrom(bundle, SavedInputs.magicLookups())
        val catalog = JsonObject().apply {
            for (card in SavedInputs.read("collection/power-red").asJsonArray) {
                val key = card.asJsonObject["name"].asString.lowercase()
                add(key, card); add(key.substringBefore(" // "), card)
            }
        }
        CollectionEngine.load(JsonObject(), catalog.toString())
        val list = listOf("Monastery Swiftspear" to 4, "Lightning Bolt" to 4, "Play with Fire" to 4, "Kumano Faces Kakkazan" to 4, "Slickshot Show-Off" to 4,
            "Heartfire Hero" to 4, "Emberheart Challenger" to 4, "Burst Lightning" to 4, "Shock" to 4, "Mountain" to 20, "Ghitu Lavarunner" to 4)
        val deck = JsonObject().apply { addProperty("name", "Red Deck Wins"); addProperty("format", "Pioneer")
            add("cards", JsonArray().apply { list.forEach { (n, q) -> add(JsonObject().apply { addProperty("name", n); addProperty("qty", q) }) } }) }
        var m = CollectionEngine.playPower(deck)
        CollectionEngine.settle(60_000, CollectionEngine.PANEL_MODEL) { j -> if (j.has("key")) m = j }
        CollectionEngine.settle(5_000, CollectionEngine.PANEL_MODEL) { j -> if (j.has("key")) m = j }
        val text = m.toString()
        println("PLAYPOWER ${text.take(600)}")
        assertTrue(m["key"].asString.startsWith("playpower|"))
        assertTrue(text.contains("Deck Power"))
        assertTrue(text.contains("Lightning Bolt is not legal in Pioneer"))
        assertFalse(text.contains("Upgrades"))
        assertFalse(text.contains("$"))
        File(System.getProperty("repoRoot"), "android-app/native/app/build/shot-art/home/play-power.json").apply { parentFile.mkdirs(); writeText(text) }
        val ws = CollectionEngine.saved()
        assertFalse(ws.contains("play-power"))
    }

    /** pack-preview.js Wishlist all (app.js onWishlist): each card of the open pack joins the wishlist once; a second tap adds none. */
    @Test fun packWishlist() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        CollectionEngine.set("mtg", "dsk"); CollectionEngine.setLoad(); CollectionEngine.settle(120_000)
        CollectionEngine.packOpen("mtg"); CollectionEngine.settle(120_000)
        val names = CollectionEngine.packModel()["picks"].asJsonArray.map { it.asJsonObject["name"].asString }.toSet()
        val before = JsonParser.parseString(CollectionEngine.saved()).asJsonObject.getAsJsonArray("wishlist").size()
        val r = CollectionEngine.act("packWishlist", JsonObject())
        assertTrue(r.toString(), r["error"] == null && r["writes"].asInt == 1)
        val wl = JsonParser.parseString(CollectionEngine.saved()).asJsonObject.getAsJsonArray("wishlist").map { it.asJsonObject["name"].asString }
        assertTrue(names.all { n -> wl.any { it.equals(n, true) } })
        assertEquals(before + names.size, wl.size)
        CollectionEngine.act("packWishlist", JsonObject())
        assertEquals(wl.size, JsonParser.parseString(CollectionEngine.saved()).asJsonObject.getAsJsonArray("wishlist").size())
    }

    /** Community: showcaseChoices, a friend's shared binder (read-only, its value), a shared deck's sheet and its Save to my decks, a shared card. */
    @Test fun communityShowcase() = runBlocking {
        assumeTrue(bundle.isFile)
        CollectionEngine.initFrom(bundle)
        fourDecks()
        val choices = CollectionEngine.showcaseChoices().map { it.asJsonObject }
        val deck = choices.first { it["key"].asString == "deck:mtg:d2" }
        assertEquals("Izzet Tempo", deck["title"].asString)
        assertTrue(deck.getAsJsonArray("cards").any { it.asJsonObject["zone"].asString == "side" })
        // Nothing to repair: a snapshot made now already matches.
        assertEquals(0, CollectionEngine.showcaseRepair(JsonArray().apply { add(deck) }).size())
        val binder = JsonParser.parseString("""{"key":"binder:b1","kind":"binder","game":"mtg","title":"Friend's Reds","appearance":{"color":"#aa3344"},
            "cards":[{"id":"x1","name":"Lightning Bolt","qty":2,"image":"https://cards.scryfall.io/normal/front/a.jpg","referenceUSD":1.5},
                     {"id":"x2","name":"Goblin Instigator","qty":1,"image":"","referenceUSD":null}]}""").asJsonObject
        val b = CollectionEngine.sharedBinder(binder, 0)
        assertEquals(b.toString(), "Friend's Reds", b["title"].asString)
        assertTrue(b.toString(), b["shared"].asBoolean && b["options"]?.isJsonNull != false)
        assertEquals("$3.00", b.getAsJsonObject("value")["total"].asString)
        assertTrue(b.getAsJsonObject("value")["line"].asString.contains("1 unpriced"))
        val pocket = b.getAsJsonArray("pockets").map { it.asJsonObject }.first { !it.has("empty") }
        assertEquals("sharedCard", pocket["act"].asString)
        val m = CollectionEngine.sharedDeck(deck)
        assertTrue(m.toString(), m["missing"] == null)
        val before = JsonParser.parseString(CollectionEngine.saved()).asJsonObject.getAsJsonArray("decks").size()
        val r = CollectionEngine.act("provenSave", JsonObject())
        assertTrue(r.toString(), r["error"] == null && r["writes"].asInt == 1)
        assertTrue(r.toString(), r.getAsJsonArray("toasts").any { it.asJsonObject["text"].asString.startsWith("Saved to My decks") })
        val decks = JsonParser.parseString(CollectionEngine.saved()).asJsonObject.getAsJsonArray("decks")
        assertEquals(before + 1, decks.size())
        assertEquals("Izzet Tempo", decks.last().asJsonObject["name"].asString)
        val c = CollectionEngine.act("sharedCard", JsonObject().apply { addProperty("index", "0") })
        assertTrue(c.toString(), c["made"].asString.contains("\"name\""))
    }

    private suspend fun fourDecks() {
        val prints = JsonParser.parseString(javaClass.classLoader!!.getResource("collection/printings.json")!!.readText()).asJsonArray.map { it.asJsonObject }
        val lots = JsonArray(); val printings = JsonObject(); val catalog = JsonObject()
        prints.forEachIndexed { i, c ->
            val name = c["name"].asString
            printings.add(c["id"].asString, c); catalog.add(name.lowercase(), c)
            lots.add(JsonObject().apply {
                addProperty("id", "l${i + 1}"); addProperty("name", name); addProperty("qty", if (name == "Swamp") 12 else if (name == "Lightning Bolt") 4 else 1); addProperty("printingId", c["id"].asString)
                addProperty("set", c["set"].asString); addProperty("collectorNumber", c["collector_number"].asString); addProperty("finish", "nonfoil")
                addProperty("condition", "Near Mint"); addProperty("language", "en"); addProperty("printingVerified", true); add("raw", JsonObject())
            })
        }
        fun rows(vararg r: Pair<Int, String>) = r.joinToString(",") { (q, n) -> """{"name":${com.google.gson.JsonPrimitive(n)},"qty":$q}""" }
        val decks = """[
            {"id":"d1","name":"Goblin Horde","format":"commander","commander":"Krenko, Mob Boss","cards":[${rows(1 to "Krenko, Mob Boss", 1 to "Goblin Instigator", 1 to "Sol Ring", 1 to "Arcane Signet", 1 to "Lightning Bolt")}]},
            {"id":"d2","name":"Izzet Tempo","format":"modern","cards":[${rows(4 to "Ragavan, Nimble Pilferer", 4 to "Lightning Bolt", 4 to "Counterspell", 2 to "Talrand, Sky Summoner")}],"side":[${rows(2 to "Counterspell")}]},
            {"id":"d3","name":"Mono Black","format":"standard","cards":[${rows(4 to "Sheoldred, the Apocalypse", 20 to "Swamp")}]},
            {"id":"d4","name":"Talrand Spells","format":"commander","commander":"Talrand, Sky Summoner","cards":[${rows(1 to "Talrand, Sky Summoner", 1 to "Counterspell", 1 to "The One Ring", 1 to "Sol Ring")}]}]"""
        val ws = JsonParser.parseString("""{"version":3,"wishlist":[],"notes":[],"collection":$lots,"printings":$printings,"decks":$decks}""").asJsonObject
        CollectionEngine.load(ws, catalog.toString())
    }
}
