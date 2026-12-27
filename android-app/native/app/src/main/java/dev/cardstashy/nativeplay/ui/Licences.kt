package dev.cardstashy.nativeplay.ui

/**
 * Settings › Help › Open-source licences (launch-screens-app-1207.md, audit #12): every project this build ships, what it does here,
 * and its licence; the full texts ship as assets/licences/ (android-app/native/licences, copied by prepare-assets.sh). Checked on
 * 7 Dec against build.gradle, engine-libs/ (each jar's pom or Bundle-License), the DS and LM packs. Lost Memories ships no outside code.
 */
internal object Licences {
    class Entry(val name: String, val what: String, val licence: String, val files: List<String>, val before: String? = null)
    private const val APACHE = "Apache-2.0.txt"
    /** What this build ships: three.js only where Duel Summoner is packed. */
    val ALL: List<Entry> get() = SHIPPED.filter { it.name != "three.js" || DuelSummoner.ready }
    private val SHIPPED = listOf(
        Entry("Forge", "Rules engine", "GPL 3.0", listOf("GPL-3.0-only.txt")),
        Entry("Jetpack Compose and AndroidX", "The app’s screens", "Apache 2.0", listOf(APACHE)),
        Entry("CameraX", "The scanner’s camera", "Apache 2.0", listOf(APACHE)),
        Entry("Kotlin and Kotlin coroutines", "Background work", "Apache 2.0", listOf(APACHE)),
        Entry("Coil and OkHttp", "Card pictures", "Apache 2.0", listOf(APACHE)),
        Entry("Gson", "Reading saved data", "Apache 2.0", listOf(APACHE)),
        Entry("Zipline (QuickJS)", "Runs the site’s deck builder", "Apache 2.0, QuickJS MIT", listOf(APACHE, "MIT.txt")),
        Entry("Tesseract and tesseract.js", "Reads card text when scanning", "Apache 2.0", listOf(APACHE)),
        Entry("Depth Anything V2 Small", "3D card depth", "Apache 2.0", listOf("MODEL-LICENSE.txt")),
        Entry("ONNX Runtime", "Runs the depth model", "MIT", listOf("MIT.txt")),
        Entry("Phosphor Icons", "The menu’s symbols", "MIT", listOf("MIT.txt"), before = "Copyright (c) 2023 Phosphor Icons"),
        Entry("three.js", "Duel Summoner’s 3D", "MIT", listOf("MIT.txt")),
        Entry("Guava, Apache Commons, tinylog, JHeaps, LZ4 Java, Error Prone, J2ObjC, JSR 305", "Libraries Forge uses", "Apache 2.0", listOf(APACHE)),
        Entry("SLF4J, Checker Framework, Sentry, RSSReader, apfloat", "Libraries Forge uses", "MIT", listOf("MIT.txt")),
        Entry("XStream", "Forge’s saved data", "BSD 3-Clause", listOf("BSD-3-Clause.txt")),
        Entry("MXParser", "Forge’s saved data", "Indiana University Extreme! Lab 1.1.1", listOf("IU-Extreme-Lab-1.1.1.txt")),
        Entry("XMLPull", "Forge’s saved data", "Public domain", emptyList()),
        Entry("JGraphT", "Forge’s rules graphs", "LGPL 2.1", listOf("LGPL-2.1-only.txt")),
        Entry("Cinzel, DM Sans, Manrope, Spectral", "Fonts", "OFL 1.1", listOf("FONTS-LICENSE.txt", "OFL-1.1.txt")),
        Entry("Stage music libraries", "Music", "CC BY and CC0", listOf("CC-BY-4.0.txt", "CC0-1.0.txt"), before = STAGE_MUSIC_CREDIT),
    )
    const val INTRO = "Built with these projects. Tap one to read its licence."
    const val SOURCES = "Forge’s source: github.com/Card-Forge/forge. This app’s source: github.com/deathxcore11/Card-forger."
    fun text(context: android.content.Context, e: Entry): String = buildString {
        e.before?.let { append(it).append("\n\n") }
        if (e.files.isEmpty()) append("${e.name} is in the public domain. No licence text applies.")
        e.files.forEachIndexed { i, f -> if (i > 0) append("\n\n———\n\n")
            append(runCatching { context.assets.open("licences/$f").bufferedReader().use { it.readText() } }.getOrElse { "The licence text ($f) is missing from this build." }) }
    }
}
