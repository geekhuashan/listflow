package app.opentodo

import android.appwidget.AppWidgetManager
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.SystemClock

/** Launcher-only state. Never persist a frame or play it from a publication. */
internal data class WidgetFrame(
    val leaving: Set<String> = emptySet(),
    val five: Boolean = false,
)

/** The engine knows when the fifth task was completed. Only a fresh tap knows where. */
internal class WidgetTaps {
    private data class Tap(val widget: Int, val key: String, val at: Long, var fiveAt: Long? = null)
    private val taps = mutableMapOf<String, Tap>()

    @Synchronized fun record(widget: Int, tick: String, key: String, now: Long) {
        taps[tick] = Tap(widget, key, now)
    }

    @Synchronized fun confirm(tick: String, now: Long): Int? {
        val tap = taps[tick] ?: return null
        if (tap.fiveAt != null || now - tap.at !in 0 until FRESH_MS) return null
        tap.fiveAt = now
        return tap.widget
    }

    @Synchronized fun frame(widget: Int, now: Long): WidgetFrame {
        val here = taps.values.filter { it.widget == widget }
        return WidgetFrame(
            here.filter { now - it.at in 0 until CHECK_MS }.mapTo(mutableSetOf()) { it.key },
            here.any { tap -> tap.fiveAt?.let { now - it in 0 until FIVE_MS } == true },
        )
    }

    @Synchronized fun forget(widget: Int? = null) {
        taps.values.removeAll { widget == null || it.widget == widget }
    }

    @Synchronized fun expire(now: Long) {
        taps.values.removeAll { now - it.at >= FRESH_MS + FIVE_MS }
    }

    companion object {
        const val CHECK_MS = 490L
        const val FIVE_MS = 1550L
        const val FRESH_MS = 8000L
    }
}

internal object WidgetMotion {
    private val taps = WidgetTaps()
    private val handler by lazy { Handler(Looper.getMainLooper()) }

    fun frame(id: Int) = taps.frame(id, SystemClock.elapsedRealtime())
    fun forget(id: Int? = null) = taps.forget(id)

    fun start(context: Context, id: Int, tick: String, key: String) {
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return
        taps.record(id, tick, key, SystemClock.elapsedRealtime())
        // The launcher plays the vector itself. Only redraw when the row leaves.
        redraw(context.applicationContext, id, WidgetTaps.CHECK_MS)
        handler.postDelayed({ taps.expire(SystemClock.elapsedRealtime()) }, WidgetTaps.FRESH_MS + WidgetTaps.FIVE_MS)
    }

    fun celebrate(context: Context, tick: String) {
        val id = taps.confirm(tick, SystemClock.elapsedRealtime()) ?: return
        val app = context.applicationContext
        redraw(app, id, 0)
        redraw(app, id, WidgetTaps.FIVE_MS)
    }

    private fun redraw(app: Context, id: Int, delay: Long) {
        handler.postDelayed({
            WidgetLists.draw(app, AppWidgetManager.getInstance(app), intArrayOf(id))
        }, delay)
    }
}
