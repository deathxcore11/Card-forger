package dev.cardstashy.nativeplay.ui

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BackupExportTest {
    @Test fun exactUtf8LimitKeepsTheCatalog() = runBlocking {
        val json = """{"cache":"🃏é"}"""
        val limit = json.toByteArray().size.toLong()
        assertEquals(json, restorableBackup(json, limit) { error("The original file already fits") })
    }

    @Test fun excessCatalogCanBeDownloadedAgainButAllCardsMustFit() = runBlocking {
        val player = """{"collection":[{"name":"Éowyn","qty":2}]}"""
        val limit = player.toByteArray().size.toLong()
        val full = player.dropLast(1) + ""","cache":{"a":{}}}"""
        assertEquals(player, restorableBackup(full, limit) { player })
        assertNull(restorableBackup(full, limit - 1) { player })
    }
}
