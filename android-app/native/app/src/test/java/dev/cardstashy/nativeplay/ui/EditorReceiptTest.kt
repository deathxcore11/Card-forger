package dev.cardstashy.nativeplay.ui

import dev.cardstashy.nativeplay.play.DeckEdit
import org.junit.Assert.*
import org.junit.Test

class EditorReceiptTest {
    @Test fun splitPrintingsOnlyBillForTheCopiesStillNeeded() {
        val wallet = com.google.gson.JsonObject().apply { addProperty("seal_c", 8) }
        fun missing(qty: Int) = DeckEdit.craftPlan(List(2) { DeckEdit.Line("Fog", qty) }, mapOf("Fog" to 1), { "common" }, wallet) { 4 }
        assertEquals(1, missing(1).craftable)
        assertEquals(3, missing(4).craftable)
    }

    private fun editor() = EditorUi().apply {
        edit = DeckEdit.Edit(null, "Test", "Standard", listOf(DeckEdit.Line("Island", 1)), dirty = true)
    }

    @Test fun newDeckKeepsItsServerIdAndLaterEdits() {
        val ui = editor()
        val sent = ui.snapshot()
        ui.edit = ui.edit.copy(name = "Later")
        assertFalse(ui.completeSave(sent, "saved", true))
        assertEquals("saved", ui.edit.id)
        assertEquals("Later", ui.edit.name)
        assertTrue(ui.edit.dirty)
        assertTrue(ui.completeSave(ui.snapshot(), "saved", true))
        assertFalse(ui.edit.dirty)
    }

    @Test fun coverErrorAndEditsDuringSaveStayPending() {
        val ui = editor()
        ui.pendingCover = "Island" to "first"
        val sent = ui.snapshot()
        assertFalse(ui.completeSave(sent, "saved", false))
        assertEquals("first", ui.pendingCover?.second)
        val next = ui.snapshot()
        ui.pendingCover = "Island" to "later"
        ui.lands = mapOf("Island" to "new-print")
        assertFalse(ui.completeSave(next, "saved", true))
        assertEquals("later", ui.pendingCover?.second)
        assertTrue(ui.edit.dirty)
        assertTrue(ui.completeSave(ui.snapshot(), "saved", true))
        assertNull(ui.pendingCover)
    }
}
