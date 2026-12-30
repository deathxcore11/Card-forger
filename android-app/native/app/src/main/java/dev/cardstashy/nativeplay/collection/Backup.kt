package dev.cardstashy.nativeplay.collection

import java.io.InputStream
import okio.Buffer
import okio.source

/**
 * The site caps backups by byte count. A document provider may not know the length
 * up front, so read at most the limit plus one byte, even on Android 8. The caller
 * owns the stream. A read failure is distinct from an oversized backup (null).
 */
internal fun readBackupText(input: InputStream, limit: Long = 60_000_000L): String? {
    val bytes = Buffer()
    val source = input.source()
    while (bytes.size <= limit) {
        if (source.read(bytes, limit - bytes.size + 1) == -1L) return bytes.readUtf8()
    }
    return null
}
