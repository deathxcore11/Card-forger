package dev.cardstashy.nativeplay.collection

import dev.cardstashy.nativeplay.ui.scanPhoto
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream

class ScannerSessionTest {
    @Test fun firstScanCanReadPackagedEnglishWithoutNetwork() {
        val file = "vendor/tess/eng.traineddata.gz"
        val raw = file.removeSuffix(".gz")
        val files = mutableMapOf(file to byteArrayOf(31, -117), raw to byteArrayOf(24, 0))
        fun load(path: String) = scannerAsset(path) { files[it]?.inputStream() ?: throw java.io.FileNotFoundException(it) }
            ?.use { it.readBytes() }
        assertArrayEquals(files[file], load(file))
        files.remove(file)
        assertArrayEquals(files[raw], load(file))
        assertNull(load("vendor/tess/deu.traineddata.gz"))
        files.clear()
        assertNull(load(file))
    }

    @Test fun lateCallbacksBelongToAnExactPageEvenWhenTheOwnerComesBack() {
        val guest = ScannerPage(null)
        val first = ScannerPage("alice")
        val second = ScannerPage("bob")
        val replacement = ScannerPage("alice")
        assertTrue(guest.current(guest, null))
        assertFalse(guest.current(guest, "alice"))
        assertFalse(first.current(first, null))
        assertTrue(first.current(first, "alice"))
        assertFalse(first.current(first, "bob"))
        assertFalse(first.current(second, "bob"))
        assertFalse(first.current(null, "alice"))
        assertFalse(first.current(replacement, "alice"))
        assertTrue(replacement.current(replacement, "alice"))
    }

    @Test fun invalidOrStaleScreenCannotReplaceTheActiveGame() {
        val page = ScannerPage("alice").apply { game = "mtg" }
        val snapshot = """{"key":"scan|mtg","body":{"t":"body","k":["Your scans"]}}"""
        assertEquals("Your scans", page.parse(snapshot)?.body?.text())
        assertNull(page.parse("broken"))
        assertNull(page.parse("""{"key":"scan|mtg"}"""))
        page.game = "ygo"
        assertNull(page.parse(snapshot))
    }

    @Test fun selectionReadsOnlyOneExtraByteEvenWithoutAReportedSize() {
        val data = byteArrayOf(1, 2, 3, 4)
        assertArrayEquals(data, scanPhoto(ByteArrayInputStream(data), 4L))
        val stream = ByteArrayInputStream(data)
        assertNull(scanPhoto(stream, 2L))
        assertEquals(1, stream.available())
        assertNull(scanPhoto(stream, 0L))
        assertEquals(0, stream.available())
    }
}
