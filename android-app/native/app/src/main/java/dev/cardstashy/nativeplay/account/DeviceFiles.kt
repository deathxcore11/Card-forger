package dev.cardstashy.nativeplay.account

import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption

/**
 * Single-writer files in the app's filesDir. Keep the previous copy intact until its replacement
 * is ready. In particular, a failed move must never erase locally edited cards or queued results.
 */
internal fun File.replaceTextAtomically(text: String, beforeMove: () -> Unit = {}) {
    val temp = File(parentFile, "$name.tmp")
    try {
        temp.writeText(text)
        beforeMove()
        Files.move(temp.toPath(), toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
    } finally {
        if (temp.isFile) temp.delete()
    }
}
