package dev.cardstashy.nativeplay.collection

import java.io.ByteArrayInputStream
import java.io.IOException
import java.io.InputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BackupStreamTest {
    @Test fun keepsUnicodeAcrossShortReadsAtExactlyTheLimit() {
        val text = """{"deck":"Étoile ★ 🃏"}"""
        val bytes = text.toByteArray()
        val short = object : ByteArrayInputStream(bytes) {
            override fun read(b: ByteArray, off: Int, len: Int) = super.read(b, off, minOf(1, len))
        }
        assertEquals(text, readBackupText(short, bytes.size.toLong()))
        assertNull(readBackupText(bytes.inputStream(), bytes.size - 1L))
    }

    @Test fun aLargeDocumentStopsAfterTheFirstExcessByte() {
        var read = 0L
        val input = object : InputStream() {
            override fun read(): Int = error("expected a bulk read")
            override fun read(b: ByteArray, off: Int, len: Int): Int {
                read += len
                check(read <= 60_000_001L)
                return len
            }
        }
        assertNull(readBackupText(input))
        assertEquals(60_000_001L, read)
    }

    @Test fun emptyDocumentIsPassedToTheValidator() {
        assertEquals("", readBackupText(ByteArray(0).inputStream()))
    }

    @Test(expected = IOException::class) fun unreadableDocumentsCannotTurnIntoPartialRestores() {
        readBackupText(object : InputStream() {
            override fun read(): Int = throw IOException("provider disconnected")
        })
    }
}
