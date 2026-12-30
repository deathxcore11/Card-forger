package dev.cardstashy.nativeplay.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.gson.JsonObject
import dev.cardstashy.nativeplay.account.Account
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId

/**
 * Owner reports (owner-reports-app-1207.md, Randall "Build as drawn" 7 Dec 5:25 PM ET): the owner-only OWNER row in Settings › Account
 * and the REPORTS screen, Errors and Player reports, each opened with Copy for Claude, Mark as seen / Close report. One RPC, owner_reports;
 * every other account gets {error} and never sees the section. On the Thor the list is on top and the open item on the bottom.
 */
internal object OwnerReports {
    /** The call (tests swap it to record exactly what is sent). */
    internal var call: suspend (String, JsonObject) -> JsonObject = { a, p -> Account.ownerReports(a, p) }
    class Summary(val groups: Int, val reports: Int, val fresh: Int)
    /** The OWNER row's numbers, or null to hide the section ({error} or any failure). */
    suspend fun summary(): Summary? = runCatching { call("summary", JsonObject()) }.getOrNull()?.let { o ->
        fun n(k: String) = o.get(k)?.takeIf { it.isJsonPrimitive }?.asInt ?: 0
        Summary(n("groups"), n("openReports"), n("unseenGroups") + n("openReports")) }
    suspend fun seen(key: String) = call("seen", JsonObject().apply { addProperty("key", key) })
    suspend fun close(id: String) = call("close", JsonObject().apply { addProperty("id", id) })

    val REASON = PlayerReport.REASONS.toMap()
    fun s(o: JsonObject?, k: String) = o?.get(k)?.takeIf { it.isJsonPrimitive }?.asString.orEmpty()
    fun n(o: JsonObject?, k: String) = o?.get(k)?.takeIf { it.isJsonPrimitive }?.asInt ?: 0
    fun b(o: JsonObject?, k: String) = o?.get(k)?.takeIf { it.isJsonPrimitive }?.asBoolean ?: false
    fun arr(o: JsonObject?, k: String) = o?.ja(k)?.mapNotNull { it as? JsonObject }.orEmpty()
    fun appName(app: String) = when (app) { "native" -> "App"; "app" -> "Website"; "planeswalk" -> "Planeswalk"; else -> app.ifBlank { "Unknown" } }
    fun split(g: JsonObject) = arr(g, "split").joinToString(" · ") { "${appName(s(it, "app"))} ${s(it, "version")} ×${n(it, "count")}" }
    fun where(g: JsonObject): String { val nw = g.jo("newest"); val sc = s(nw, "screen").substringBefore(" › ").trim()
        return "${appName(s(nw, "app").ifBlank { s(g, "app") })} ${s(nw, "version")}".trim() + if (sc.isNotBlank()) " · $sc" else "" }
    fun trail(nw: JsonObject?) = nw?.get("trail")?.let { t -> if (t.isJsonArray) t.asJsonArray.mapNotNull { it.takeIf { e -> e.isJsonPrimitive }?.asString }.joinToString(" › ") else if (t.isJsonPrimitive) t.asString else "" }.orEmpty()
    fun who(name: String) = name.ifBlank { "deleted account" }

    /** "12 min ago", "3 h ago", then "Today 9:40 AM" past 6 hours on the same day, else "4 Dec". */
    fun ago(iso: String, now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): String {
        val at = runCatching { Instant.parse(iso) }.getOrNull() ?: return ""
        val mins = java.time.Duration.between(at, now).toMinutes().coerceAtLeast(0)
        if (mins < 60) return "${maxOf(1, mins)} min ago"
        if (mins < 6 * 60) return "${mins / 60} h ago"
        val d = at.atZone(zone); val today = now.atZone(zone).toLocalDate()
        return if (d.toLocalDate() == today) "Today " + d.format(java.time.format.DateTimeFormatter.ofPattern("h:mm a", java.util.Locale.US))
        else d.format(java.time.format.DateTimeFormatter.ofPattern("d MMM", java.util.Locale.UK))
    }

    /** Copy for Claude, one error group. */
    fun copyGroup(g: JsonObject, now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): String { val nw = g.jo("newest"); return buildString {
        append("Error: ").append(s(g, "message")).append('\n')
        append("Times: ").append(n(g, "count")).append(" (").append(split(g)).append(")\n")
        append("First seen: ").append(ago(s(g, "firstSeen"), now, zone)).append(" · Last seen: ").append(ago(s(g, "lastSeen"), now, zone)).append('\n')
        append("Newest: ").append(appName(s(nw, "app"))).append(' ').append(s(nw, "version")).append(" · ").append(s(nw, "platform")).append(" · ").append(s(nw, "device")).append('\n')
        append("Screen: ").append(s(nw, "screen")).append('\n')
        append("Last taps: ").append(trail(nw)).append('\n')
        append("Stack:\n").append(s(nw, "stack"))
    } }

    /** Copy for Claude, one player report. */
    fun copyReport(r: JsonObject, now: Instant = Instant.now(), zone: ZoneId = ZoneId.systemDefault()): String { val snap = r.jo("snapshot"); return buildString {
        append("Player report: ").append(who(s(r, "targetUsername"))).append(" (").append(s(r, "targetId")).append(")\n")
        append("Reason: ").append(REASON[s(r, "reason")] ?: s(r, "reason")).append('\n')
        append("Reported by ").append(who(s(r, "reporterUsername"))).append(if (s(r, "source") == "request") " from a friend request, " else " from their profile, ").append(ago(s(r, "at"), now, zone))
        append(if (b(r, "reporterBlocked")) ". They also blocked them.\n" else ".\n")
        if (s(r, "note").isNotBlank()) append("Note: ").append(s(r, "note")).append('\n')
        append("Profile when reported: ").append(s(snap, "display_name").ifBlank { "-" }).append(" / ").append(s(snap, "username").ifBlank { "-" }).append('\n')
        append("Bio: ").append(s(snap, "bio").ifBlank { "-" }).append('\n')
        append("Shares: ").append(arr(snap, "items").joinToString(" · ") { (if (s(it, "kind") == "deck") "Deck" else "Binder") + " “" + s(it, "title") + "”" }.ifBlank { "-" }).append('\n')
        append("Other reports this year: ").append(n(r, "otherReports")).append('\n')
        append("Report id: ").append(s(r, "id"))
    } }
}

private val GoldInk = Palette.GoldBright

/** The OWNER section's one row (shown only when [OwnerReports.summary] answered). */
internal fun ownerItems(sum: OwnerReports.Summary, open: () -> Unit): List<ConsoleItem> = listOf(
    ConsoleItem.Head("Owner"),
    ConsoleItem.Line(ConsoleRow("owner-reports", "Reports", "${sum.groups} error group${if (sum.groups == 1) "" else "s"} and ${sum.reports} player report${if (sum.reports == 1) "" else "s"} since yesterday",
        ConsoleCtl.Go(value = if (sum.fresh > 0) "${sum.fresh} new" else null, tone = if (sum.fresh > 0) ConsoleTone.WARN else ConsoleTone.PLAIN, run = open))),
    ConsoleItem.Block("owner-note") { Text("Only your account sees this section.", style = Site.Meta.copy(fontSize = 12.sp), modifier = Modifier.padding(start = 18.dp, top = 4.dp, bottom = 8.dp)) })

/** REPORTS: Back, the line, Errors · N / Player reports · M, the list; an opened item replaces it (phone) or sits on the bottom screen (Thor). */
@Composable
internal fun OwnerReportsScreen(onBack: () -> Unit, toast: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    val context = androidx.compose.ui.platform.LocalContext.current
    var tab by remember { mutableStateOf("errors") }
    var errors by remember { mutableStateOf<List<JsonObject>?>(null) }
    var reports by remember { mutableStateOf<List<JsonObject>?>(null) }
    var problem by remember { mutableStateOf("") }
    var picked by remember { mutableStateOf<JsonObject?>(null) }
    var working by remember { mutableStateOf(false) }
    val dual = DualScreen.active
    suspend fun load() {
        problem = ""
        try { errors = OwnerReports.arr(OwnerReports.call("errors", JsonObject().apply { addProperty("hours", 24) }), "groups")
            reports = OwnerReports.arr(OwnerReports.call("reports", JsonObject()), "reports") }
        catch (e: Exception) { problem = e.message ?: "Could not load the reports." }
    }
    LaunchedEffect(Unit) { load() }
    val list = (if (tab == "errors") errors?.sortedBy { OwnerReports.b(it, "seen") } else reports).orEmpty()
    // The Thor: the bottom screen starts on the newest item.
    LaunchedEffect(dual, tab, errors, reports) { if (dual && (picked == null || list.none { it === picked })) picked = list.firstOrNull() }
    fun copy(text: String) { (context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager)
        .setPrimaryClip(android.content.ClipData.newPlainText("CardStashy report", text)); toast("Copied") }
    fun act(run: suspend () -> Unit) { if (working) return; working = true
        scope.launch { try { run(); if (!dual) picked = null; load() } catch (e: Exception) { toast(e.message ?: "Could not save that.") } finally { working = false } } }
    BackHandler { if (!dual && picked != null) picked = null else onBack() }
    val detail: @Composable () -> Unit = { picked?.let { p ->
        if (tab == "errors") ErrorDetail(p, back = if (dual) null else ({ picked = null }), onCopy = { copy(OwnerReports.copyGroup(p)) },
            onSeen = { act { OwnerReports.seen(OwnerReports.s(p, "key")) } }, working = working)
        else ReportDetail(p, back = if (dual) null else ({ picked = null }), onCopy = { copy(OwnerReports.copyReport(p)) },
            onClose = { act { OwnerReports.close(OwnerReports.s(p, "id")) } }, working = working)
    } }
    Box(Modifier.fillMaxSize().background(Site.Bg).statusBarsPadding().navigationBarsPadding()) {
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 12.dp).widthIn(max = 900.dp)) {
            if (!dual && picked != null) { detail(); return@Column }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(44.dp).clip(CircleShape).clickable(onClick = onBack), contentAlignment = Alignment.Center) { Text("‹", style = Site.CardTitle.copy(color = GoldInk, fontSize = 24.sp)) }
                Text("REPORTS", style = Site.CardTitle.copy(fontWeight = FontWeight.Bold, letterSpacing = 2.sp), modifier = Modifier.weight(1f))
                Text("Owner only", style = Site.Label.copy(color = GoldInk), modifier = Modifier.clip(RoundedCornerShape(20.dp)).border(1.dp, GoldInk.copy(alpha = .5f), RoundedCornerShape(20.dp)).padding(horizontal = 10.dp, vertical = 4.dp))
            }
            Text("Since yesterday at this time. New means first seen today.", style = Site.Meta.copy(fontSize = 13.sp), modifier = Modifier.padding(vertical = 10.dp))
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).background(Site.Surface2).padding(4.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                for ((k, label) in listOf("errors" to "Errors · ${errors?.size ?: 0}", "reports" to "Player reports · ${reports?.size ?: 0}")) {
                    val on = k == tab
                    Box(Modifier.weight(1f).heightIn(min = 44.dp).clip(RoundedCornerShape(Rule.Radius.Card)).background(if (on) Site.Surface else Color.Transparent)
                        .clickable { if (tab != k) { tab = k; picked = null } }, contentAlignment = Alignment.Center) {
                        Text(label, style = Site.Meta.copy(color = if (on) Site.Text else Site.Muted, fontWeight = FontWeight.SemiBold)) }
                }
            }
            Spacer(Modifier.height(12.dp))
            when {
                problem.isNotBlank() -> Text(problem, style = Site.Body)
                (if (tab == "errors") errors else reports) == null -> StateLoading("Loading reports…")
                list.isEmpty() -> StateEmpty(if (tab == "errors") "No errors since yesterday." else "No open player reports.")
                else -> for (it in list) {
                    val on = dual && it === picked
                    Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).background(if (on) Site.Surface2 else Color.Transparent)
                        .border(if (on) 1.dp else 0.dp, if (on) GoldInk else Color.Transparent, RoundedCornerShape(Rule.Radius.Button)).clickable { picked = it }.padding(10.dp)) {
                        if (tab == "errors") ErrorRow(it) else ReportRow(it) }
                    Box(Modifier.fillMaxWidth().height(1.dp).background(Site.Line))
                }
            }
            Text(if (tab == "errors") "Errors are not tied to accounts, and each one is deleted after 90 days." else "Closed reports leave this list. Every report is deleted a year after it was made.",
                style = Site.Label, modifier = Modifier.padding(top = 14.dp))
        }
    }
    if (dual) BottomScreen { Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        if (picked == null) Text("Nothing to open.", style = Site.Meta) else detail() } }
}

@Composable
private fun ErrorRow(g: JsonObject) = with(OwnerReports) {
    Row(Modifier.fillMaxWidth().alpha(if (b(g, "seen")) .6f else 1f), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (b(g, "isNew")) Text("NEW", style = Site.Label.copy(color = TableColors.GoldInk, fontWeight = FontWeight.Bold), modifier = Modifier.clip(RoundedCornerShape(6.dp)).background(GoldInk).padding(horizontal = 6.dp, vertical = 2.dp))
                Text(where(g), style = Site.Label)
            }
            Text(s(g, "message"), style = Site.Body.copy(fontWeight = FontWeight.Bold))
            Text("Last ${ago(s(g, "lastSeen"))} · ${split(g)}", style = Site.Meta.copy(fontSize = 12.sp))
        }
        Text("×${n(g, "count")}", style = Site.CardTitle.copy(color = GoldInk))
    }
}

@Composable
private fun Avatar(snap: JsonObject?, name: String, size: Int) {
    val url = OwnerReports.s(snap, "avatar_url").takeIf { it.startsWith("https://") }
    Box(Modifier.size(size.dp).clip(CircleShape).background(SheetColors.Report), contentAlignment = Alignment.Center) {
        if (url != null) coil3.compose.AsyncImage(url, null, modifier = Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Crop)
        else Text(name.take(1).uppercase(), style = Site.Body.copy(fontWeight = FontWeight.Bold))
    }
}

@Composable
private fun ReportRow(r: JsonObject) = with(OwnerReports) {
    val target = who(s(r, "targetUsername"))
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Avatar(r.jo("snapshot"), target, 40)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(target, style = Site.Body.copy(fontWeight = FontWeight.Bold))
            Text(REASON[s(r, "reason")] ?: s(r, "reason"), style = Site.Meta.copy(color = GoldInk))
            Text("${if (s(r, "source") == "request") "From a friend request" else "From their profile"} · by ${who(s(r, "reporterUsername"))} · ${ago(s(r, "at"))}", style = Site.Meta.copy(fontSize = 12.sp))
        }
        Text("OPEN", style = Site.Label.copy(color = GoldInk), modifier = Modifier.clip(RoundedCornerShape(6.dp)).border(1.dp, GoldInk, RoundedCornerShape(6.dp)).padding(horizontal = 6.dp, vertical = 2.dp))
    }
}

@Composable
private fun BackTo(label: String, onClick: () -> Unit) = Text("‹ $label", style = Site.Button.copy(fontSize = 14.sp, color = GoldInk), modifier = Modifier.heightIn(min = 44.dp).clickable(onClick = onClick).padding(vertical = 12.dp))

@Composable
private fun Tile(label: String, value: String, modifier: Modifier) = Column(modifier.clip(RoundedCornerShape(Rule.Radius.Button)).background(Site.Surface2).padding(12.dp)) {
    Text(label, style = Site.Label); Text(value, style = Site.Body.copy(fontWeight = FontWeight.Bold)) }

@Composable
private fun ErrorDetail(g: JsonObject, back: (() -> Unit)?, onCopy: () -> Unit, onSeen: () -> Unit, working: Boolean) = with(OwnerReports) {
    val nw = g.jo("newest")
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        back?.let { BackTo("Errors", it) }
        Text(s(g, "message"), style = Site.CardTitle.copy(fontWeight = FontWeight.Bold))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Tile("TIMES", "${n(g, "count")}", Modifier.weight(1f)); Tile("FIRST SEEN", ago(s(g, "firstSeen")), Modifier.weight(1f)) }
        Text(split(g), style = Site.Meta)
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).border(1.dp, Site.Line, RoundedCornerShape(Rule.Radius.Button)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("NEWEST, ${ago(s(g, "lastSeen"))}", style = Site.Label.copy(color = GoldInk))
            for ((k, v) in listOf("Device" to s(nw, "device"), "Screen" to s(nw, "screen"), "Last taps" to trail(nw))) if (v.isNotBlank())
                Text(androidx.compose.ui.text.buildAnnotatedString { pushStyle(androidx.compose.ui.text.SpanStyle(color = Site.Muted)); append("$k  "); pop(); append(v) }, style = Site.Meta.copy(color = Site.Text))
            Box(Modifier.fillMaxWidth().heightIn(max = 120.dp).clip(RoundedCornerShape(10.dp)).background(TableColors.MulliganBase).verticalScroll(rememberScrollState()).horizontalScroll(rememberScrollState()).padding(10.dp)) {
                Text(s(nw, "stack"), style = Site.Label.copy(fontFamily = FontFamily.Monospace, color = Site.Text, fontSize = 11.sp)) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            SiteButton("Copy for Claude", Modifier.heightIn(min = 44.dp), onClick = onCopy)
            if (!b(g, "seen")) SiteButton(if (working) "Saving…" else "Mark as seen", Modifier.heightIn(min = 44.dp), ghost = true, enabled = !working, onClick = onSeen)
        }
        Text("Copy for Claude puts this group on your clipboard: message, versions, the newest device, screen, taps and stack.", style = Site.Label)
    }
}

@Composable
private fun ReportDetail(r: JsonObject, back: (() -> Unit)?, onCopy: () -> Unit, onClose: () -> Unit, working: Boolean) = with(OwnerReports) {
    val snap = r.jo("snapshot"); val target = who(s(r, "targetUsername"))
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        back?.let { BackTo("Player reports", it) }
        Text(REASON[s(r, "reason")] ?: s(r, "reason"), style = Site.CardTitle.copy(fontWeight = FontWeight.Bold))
        Text("Reported by ${who(s(r, "reporterUsername"))} ${if (s(r, "source") == "request") "from a friend request" else "from their profile"}, ${ago(s(r, "at"))}." +
            if (b(r, "reporterBlocked")) " They also blocked $target." else "", style = Site.Body)
        if (s(r, "note").isNotBlank()) Text("“${s(r, "note")}”", style = Site.Body.copy(fontStyle = androidx.compose.ui.text.font.FontStyle.Italic),
            modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).background(Site.Surface2).padding(12.dp))
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(Rule.Radius.Button)).border(1.dp, Site.Line, RoundedCornerShape(Rule.Radius.Button)).padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("THEIR PROFILE WHEN REPORTED", style = Site.Label.copy(color = GoldInk))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Avatar(snap, s(snap, "username").ifBlank { target }, 48)
                Column { if (s(snap, "display_name").isNotBlank()) Text(s(snap, "display_name"), style = Site.Body.copy(fontWeight = FontWeight.Bold)); Text(s(snap, "username").ifBlank { target }, style = Site.Meta) }
            }
            if (s(snap, "bio").isNotBlank()) Text("Bio  ${s(snap, "bio")}", style = Site.Meta.copy(color = Site.Text))
            arr(snap, "items").takeIf { it.isNotEmpty() }?.let { items -> Text("Shares  " + items.joinToString(" · ") { (if (s(it, "kind") == "deck") "Deck" else "Binder") + " “" + s(it, "title") + "”" }, style = Site.Meta.copy(color = Site.Text)) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            SiteButton(if (working) "Closing…" else "Close report", Modifier.heightIn(min = 44.dp), enabled = !working, onClick = onClose)
            SiteButton("Copy for Claude", Modifier.heightIn(min = 44.dp), ghost = true, onClick = onCopy)
        }
        val others = n(r, "otherReports")
        Text((if (others > 0) "$target has $others other report${if (others == 1) "" else "s"} this year. " else "") + "Removing an account is still done in Supabase.", style = Site.Label)
    }
}
