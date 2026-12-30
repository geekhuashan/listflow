package app.opentodo

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WidgetMotionTest {
    @Test fun concurrentTicksAreLocalToTheirWidgetAndLeaveIndependently() {
        val taps = WidgetTaps()
        taps.record(2, "a@2026-11-15", "a", 10)
        taps.record(2, "b", "b", 220)
        assertEquals(setOf("a", "b"), taps.frame(2, 230).leaving)
        assertEquals(setOf("b"), taps.frame(2, 10 + WidgetTaps.CHECK_MS).leaving)
        assertEquals(WidgetFrame(), taps.frame(3, 230))
        assertEquals(WidgetFrame(), taps.frame(2, 900))
        assertNull(taps.confirm("a@2026-11-16", 1000))
        assertEquals(2, taps.confirm("a@2026-11-15", 1100))
        assertTrue(taps.frame(2, 1101).five)
        assertFalse(taps.frame(3, 1101).five)
        assertNull(taps.confirm("a@2026-11-15", 1200))
        assertFalse(taps.frame(2, 1100 + WidgetTaps.FIVE_MS).five)
    }

    @Test fun replaySourceChangesAndServerChangesCannotCelebrate() {
        val taps = WidgetTaps()
        taps.record(1, "a", "a", 0)
        assertNull(taps.confirm("a", WidgetTaps.FRESH_MS))
        taps.record(1, "b", "b", 100)
        taps.record(2, "c", "c", 100)
        taps.forget(1)
        assertNull(taps.confirm("b", 105))
        assertEquals(2, taps.confirm("c", 110))
        taps.forget()
        assertEquals(WidgetFrame(), taps.frame(2, 150))
        assertNull(taps.confirm("c", 150))
    }
}
