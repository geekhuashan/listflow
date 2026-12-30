package app.opentodo

import android.app.Activity
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.format.DateFormat
import android.view.View
import android.widget.RemoteViews
import androidx.core.net.toUri
import java.text.SimpleDateFormat
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.Locale
import java.util.TimeZone

/** Stores the web app's publication and redraws the widgets; the widgets never request anything themselves. */
object WidgetStore {
    fun publish(context: Context, json: String) {
        if (json.length > 512 * 1024) return
        val model = WidgetModel.parse(json) ?: return
        val prefs = Prefs(context)
        val before = prefs.widget
        if (model.locked) WidgetMotion.forget()
        prefs.widget = json
        // android-widget-list D2: a completion the publication confirms (the row is gone) is done.
        val pending = WidgetPending.parse(prefs.widgetPending)
        val pruned = WidgetPending.prune(pending, model, System.currentTimeMillis())
        prefs.widgetPending = WidgetPending.toJson(pruned)
        // The web app republishes on every local change; the same content within the minute shown changes no pixel.
        if (pruned == pending && sameWithinAMinute(before, json)) return
        redraw(context)
    }

    /** Whether two publications differ only in an `updatedAt` less than a minute apart (android-upcoming-calendar-widgets). */
    fun sameWithinAMinute(before: String?, after: String): Boolean {
        val a = try { org.json.JSONObject(before ?: return false) } catch (e: Exception) { return false }
        val b = try { org.json.JSONObject(after) } catch (e: Exception) { return false }
        if (kotlin.math.abs(b.optLong("updatedAt") - a.optLong("updatedAt")) >= 60_000) return false
        a.remove("updatedAt")
        b.remove("updatedAt")
        return a.toString() == b.toString()
    }

    fun clear(context: Context) {
        val prefs = Prefs(context)
        WidgetMotion.forget()
        prefs.widget = null
        prefs.widgetPending = null
        prefs.clearCalendarOffsets()
        prefs.clearWidgetThemes()
        prefs.clearWidgetLists()
        redraw(context)
    }

    fun redraw(context: Context) {
        val m = AppWidgetManager.getInstance(context)
        val lists = WidgetLists.providers.flatMap { m.getAppWidgetIds(ComponentName(context, it)).asList() }
        if (lists.isNotEmpty()) WidgetLists.draw(context, m, lists.toIntArray())
        val done = m.getAppWidgetIds(ComponentName(context, CompletedWidget::class.java))
        if (done.isNotEmpty()) CompletedWidget.draw(context, m, done)
        val calendar = m.getAppWidgetIds(ComponentName(context, CalendarWidget::class.java))
        if (calendar.isNotEmpty()) CalendarWidget.draw(context, m, calendar)
        val quickAdd = m.getAppWidgetIds(ComponentName(context, QuickAddWidget::class.java))
        if (quickAdd.isNotEmpty()) QuickAddWidget.draw(context, m, quickAdd)
        // Day headings, the calendar's ring and the rows' deadline countdowns move at the start of the
        // app's next day (D7, widget-rows-like-app D2).
        if (lists.isNotEmpty() || calendar.isNotEmpty()) CalendarWidget.scheduleNextDay(context)
    }

    /**
     * The completion circle (android-widget-list D2): hide the row now, and let the web app
     * complete the task in a background run, as its own op. Never written here. [date] is the
     * day of an Upcoming row, null for a Today row (android-upcoming-calendar-widgets D3).
     */
    fun complete(context: Context, taskId: String, date: String? = null, widget: Int = AppWidgetManager.INVALID_APPWIDGET_ID) {
        val prefs = Prefs(context)
        val model = WidgetModel.parse(prefs.widget) ?: return
        val row = model.row(taskId, date)
        // A projected date is read-only (upcoming-widget-options D2).
        if (!model.canComplete || model.locked || row == null || row.projected) return
        val now = System.currentTimeMillis()
        val pending = WidgetPending.parse(prefs.widgetPending)
        val key = WidgetPending.key(taskId, date)
        if (key in WidgetPending.active(pending, now)) return
        val tick = model.completion(row)
        prefs.queueWidgetCompletion(tick)
        prefs.widgetPending = WidgetPending.toJson(WidgetPending.add(pending, key, now))
        HiddenRun.enqueueWidgetRun(context)
        WidgetMotion.start(context, widget, tick, key)
        redraw(context)
    }

    /** One background run's queued completions (shared fixture bridge/actions.json `completePaths`). */
    fun completePath(taskIds: List<String>): String =
        "/?" + taskIds.joinToString("&") { "complete=" + java.net.URLEncoder.encode(it, "UTF-8") }

    /** The completions hidden now. */
    fun pending(context: Context): Set<String> =
        WidgetPending.active(WidgetPending.parse(Prefs(context).widgetPending), System.currentTimeMillis())

    fun open(context: Context, path: String, code: Int): PendingIntent =
        PendingIntent.getActivity(context, code, openIntent(context, path), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun openIntent(context: Context, path: String): Intent =
        Intent(context, MainActivity::class.java).setAction(Intent.ACTION_VIEW).setData(Uri.parse("opentodo-open:" + Uri.encode(path)))
}

/** Launch exactly as the app icon does. No current list, capture request or task is encoded here. */
internal fun RemoteViews.bindListflowLogo(context: Context) {
    val launch = Intent.makeMainActivity(ComponentName(context, MainActivity::class.java))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    setOnClickPendingIntent(R.id.widget_logo, PendingIntent.getActivity(context, 206, launch, PendingIntent.FLAG_IMMUTABLE))
}

class TodayWidget : ListWidgetProvider() {
    companion object {
        /** The phone's own month-and-day pattern ("MMM d" in English, "d. MMM" in German). */
        fun monthDay(locale: Locale = Locale.getDefault()): String = DateFormat.getBestDateTimePattern(locale, "MMMd")

        /** "Oct 20" from the web app's `YYYY-MM-DD`, in [pattern]; the text itself when it is not a date. */
        fun shortDate(date: String, pattern: String, locale: Locale = Locale.getDefault()): String {
            val parse = SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).apply { timeZone = TimeZone.getTimeZone("UTC"); isLenient = false }
            val at = try { parse.parse(date) } catch (e: Exception) { null } ?: return date
            return SimpleDateFormat(pattern, locale).apply { timeZone = TimeZone.getTimeZone("UTC") }.format(at)
        }

        /** Days from [today] to [deadline] (deadlines D2), negative once it has passed; null when it is not a date. */
        fun deadlineDays(deadline: String, today: LocalDate): Int? =
            try { ChronoUnit.DAYS.between(today, LocalDate.parse(deadline)).toInt() } catch (e: Exception) { null }

        /** Whether a deadline shows as late, as the app's row tones it: on or after its day, or the task planned after it. */
        fun deadlineLate(days: Int, deadline: String, due: String?): Boolean = days <= 0 || (due != null && due > deadline)

        /**
         * The countdown as the app's row writes it (lib/dates describeDeadline): [ahead] ("3d") before
         * the day, [today] on it, [over] ("2d over") after it; [ahead] and [over] take the number of days.
         */
        fun countdown(days: Int, today: String, ahead: String, over: String, locale: Locale = Locale.getDefault()): String = when {
            days > 0 -> String.format(locale, ahead, days)
            days == 0 -> today
            else -> String.format(locale, over, -days)
        }

        /** A row's accessible name (widget-rows-like-app D5): its parts in words, in the order drawn, the empty ones left out. */
        fun rowLabel(parts: List<String?>): String = parts.filterNot { it.isNullOrEmpty() }.joinToString(", ")

        /** The circle of a row's priority (widget-rows-like-app D3): coloured for P1 to P3, P1 and P2 filled, neutral for P4. */
        fun circle(priority: Int): Int = when (priority) {
            1 -> R.drawable.widget_circle_p1
            2 -> R.drawable.widget_circle_p2
            3 -> R.drawable.widget_circle_p3
            else -> R.drawable.widget_circle
        }

        /** The phone's own weekday, month and day pattern ("EEE, MMM d" in English). */
        fun weekdayMonthDay(locale: Locale = Locale.getDefault()): String = DateFormat.getBestDateTimePattern(locale, "EEEMMMd")

        /**
         * An Upcoming day heading (android-upcoming-calendar-widgets D3): [todayText] for [today]
         * itself (Start with Today, upcoming-widget-options D1), [tomorrow] for the day after,
         * else the date in [pattern]; the text itself when it is not a date.
         */
        fun dayHeading(date: String, today: LocalDate, tomorrow: String, pattern: String, locale: Locale = Locale.getDefault(), todayText: String? = null): String {
            val day = try { LocalDate.parse(date) } catch (e: Exception) { return date }
            return when {
                todayText != null && day == today -> todayText
                day == today.plusDays(1) -> tomorrow
                else -> shortDate(date, pattern, locale)
            }
        }
    }
}

class UpcomingWidget : ListWidgetProvider()
class InboxWidget : ListWidgetProvider()
class ProjectWidget : ListWidgetProvider()

/** A list line of the Today, Upcoming, Inbox and Project widgets: a heading, or a task with its circle (android-widget-list D1, D4). */
internal object WidgetRows {
    fun itemId(item: WidgetModel.Item?): Long = when (item) {
        is WidgetModel.Item.Task -> (item.row.id + "@" + item.row.date).hashCode().toLong() shl 2
        is WidgetModel.Item.Heading -> item.group.ordinal.toLong() * 4 + 1
        is WidgetModel.Item.Day -> (item.date.hashCode().toLong() shl 2) + 2
        is WidgetModel.Item.More -> 3L
        null -> -1L
    }

    fun heading(context: Context, text: String, fill: Intent?, theme: WidgetTheme = WidgetTheme.SYSTEM): RemoteViews =
        RemoteViews(context.packageName, R.layout.widget_today_heading).apply {
            setTextViewText(R.id.heading, text)
            WidgetTheme.applyHeading(this, theme)
            if (fill != null) setOnClickFillInIntent(R.id.heading, fill)
        }

    /** What every row of one list is drawn with: the app's logical today, whether deadlines read as dates, and widget theme. */
    data class Style(
        val today: LocalDate,
        val deadlineDates: Boolean,
        val monthDay: String = "MMM d",
        val longDate: String = "EEE, MMM d",
        val theme: WidgetTheme = WidgetTheme.SYSTEM,
    ) {
        companion object {
            fun of(model: WidgetModel?, theme: WidgetTheme = WidgetTheme.SYSTEM): Style =
                Style(model?.logicalToday() ?: LocalDate.now(), model?.deadlineDates == true, TodayWidget.monthDay(), TodayWidget.weekdayMonthDay(), theme)
        }
    }

    /**
     * A task row, as the app's compact row (widget-rows-like-app D1): the priority circle, the title,
     * then a muted line of the overdue [shownDate] (Today only), the time, the deadline (in the overdue
     * colour once late), the subtasks done of all and the project. A tap opens the task; the circle
     * completes it, [day] telling which Upcoming day it was ticked under. The row's accessible name
     * says every part in words (D5).
     */
    fun row(context: Context, row: WidgetModel.Row, canComplete: Boolean, shownDate: String?, day: String?, style: Style, leaving: Boolean = false): RemoteViews = RemoteViews(context.packageName, R.layout.widget_today_row).apply {
        val title = row.title ?: context.getString(R.string.widget_untitled)
        setTextViewText(R.id.title, if (leaving) android.text.SpannableString(title).apply {
            setSpan(android.text.style.StrikethroughSpan(), 0, length, 0)
        } else title)
        setViewVisibility(R.id.check_done, if (leaving) View.VISIBLE else View.GONE)
        val days = row.deadline?.let { TodayWidget.deadlineDays(it, style.today) }
        val countdown = days?.let { TodayWidget.countdown(it, context.getString(R.string.widget_today), context.getString(R.string.widget_deadline_days), context.getString(R.string.widget_deadline_over)) }
        val late = days != null && TodayWidget.deadlineLate(days, row.deadline!!, row.due)
        val deadline = countdown?.let { if (style.deadlineDates) TodayWidget.shortDate(row.deadline!!, style.monthDay) else it }
        val subtasks = row.subtasks?.let { "${it.done}/${it.total}" }
        val shown = listOf(
            R.id.date to shownDate,
            R.id.time to row.time,
            R.id.deadline to deadline?.takeIf { !late },
            R.id.deadline_late to deadline?.takeIf { late },
            R.id.subtasks to subtasks,
            R.id.project to row.project,
        )
        for ((id, text) in shown) {
            setTextViewText(id, text ?: "")
            setViewVisibility(id, if (text == null) View.GONE else View.VISIBLE)
        }
        setViewVisibility(R.id.details, if (shown.all { it.second == null }) View.GONE else View.VISIBLE)
        setContentDescription(R.id.body, TodayWidget.rowLabel(listOf(
            title,
            row.priority.takeIf { it in 1..3 }?.let { context.getString(R.string.widget_priority, it) },
            // Said in words, not by the red date alone (D5).
            if (row.overdue) context.getString(R.string.widget_overdue) else null,
            shownDate,
            row.time,
            countdown?.let { context.getString(R.string.widget_deadline_label, TodayWidget.shortDate(row.deadline!!, style.longDate), it) },
            row.subtasks?.let { context.getString(R.string.widget_subtasks_label, it.done, it.total) },
            row.project,
        )))
        setOnClickFillInIntent(R.id.body, if (leaving) Intent() else WidgetAction.fillOpen(row.id))
        setImageViewResource(R.id.check, TodayWidget.circle(row.priority))
        WidgetTheme.applyTaskRow(this, row.priority, style.theme)
        if (leaving) {
            setViewVisibility(R.id.check, View.GONE)
            setContentDescription(R.id.body, context.getString(R.string.widget_completed))
        } else if (canComplete) {
            setViewVisibility(R.id.check, View.VISIBLE)
            setContentDescription(R.id.check, context.getString(R.string.widget_complete, title))
            setOnClickFillInIntent(R.id.check, WidgetAction.fillComplete(row.id, day))
        } else {
            // Without completing, the circle's room stays as a margin so titles keep their place.
            setViewVisibility(R.id.check, View.INVISIBLE)
        }
    }
}

/** What a row tap asks for (android-widget-list D2). Pure for tests. */
sealed interface WidgetAction {
    data class Open(val path: String) : WidgetAction
    /** [date]: the Upcoming day the row was ticked under, null in Today (android-upcoming-calendar-widgets D3). */
    data class Complete(val taskId: String, val date: String? = null) : WidgetAction

    companion object {
        const val EXTRA_KIND = "kind"
        const val EXTRA_ID = "id"
        const val EXTRA_DATE = "date"
        const val KIND_OPEN = "open"
        const val KIND_OPEN_UPCOMING = "upcoming"
        const val KIND_OPEN_INBOX = "inbox"
        const val KIND_OPEN_PROJECT = "project"
        const val KIND_COMPLETE = "complete"
        private val DATE = Regex("""\d{4}-\d\d-\d\d""")

        /** `open` opens the task, or Today without one; `upcoming` and `inbox` open those lists, `project` the project [id]; `complete` needs a task; anything else is nothing. */
        fun route(kind: String?, id: String?, date: String? = null): WidgetAction? = when (kind) {
            KIND_OPEN -> Open(if (id.isNullOrEmpty()) "/today" else ReminderSchedule.taskPath(id))
            KIND_OPEN_UPCOMING -> Open("/upcoming")
            KIND_OPEN_INBOX -> Open("/inbox")
            KIND_OPEN_PROJECT, "label", "view" -> if (id.isNullOrEmpty()) null else Open(CollectionKind.entries.first { it.route == kind }.path(id))
            KIND_COMPLETE -> if (id.isNullOrEmpty()) null else Complete(id, date?.takeIf { DATE.matches(it) })
            else -> null
        }

        /**
         * The list's template: an activity intent, so a tap may start the app (a broadcast that
         * starts an activity is a background start, which Android 10 and later block). Mutable
         * so each row's fill-in adds its extras; the component is explicit and fixed.
         */
        fun template(context: Context, widget: Int = AppWidgetManager.INVALID_APPWIDGET_ID): PendingIntent {
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
            // Distinct templates keep taps anchored when two widgets show the same task.
            val target = Intent(context, WidgetActionActivity::class.java)
                .setData("opentodo-widget-action:$widget".toUri())
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widget)
            return PendingIntent.getActivity(context, 400, target, flags)
        }

        fun fillOpen(taskId: String): Intent = Intent().putExtra(EXTRA_KIND, KIND_OPEN).putExtra(EXTRA_ID, taskId)
        fun fillOpenToday(): Intent = Intent().putExtra(EXTRA_KIND, KIND_OPEN)
        fun fillOpenUpcoming(): Intent = Intent().putExtra(EXTRA_KIND, KIND_OPEN_UPCOMING)
        fun fillOpenInbox(): Intent = Intent().putExtra(EXTRA_KIND, KIND_OPEN_INBOX)
        fun fillOpenProject(projectId: String, kind: CollectionKind = CollectionKind.PROJECT): Intent = Intent().putExtra(EXTRA_KIND, kind.route).putExtra(EXTRA_ID, projectId)

        /** The app's address of a project (android-project-widget D4). */
        fun projectPath(projectId: String): String = "/project/" + java.net.URLEncoder.encode(projectId, "UTF-8")
        fun fillComplete(taskId: String, date: String? = null): Intent =
            Intent().putExtra(EXTRA_KIND, KIND_COMPLETE).putExtra(EXTRA_ID, taskId).apply { if (date != null) putExtra(EXTRA_DATE, date) }
    }
}

/**
 * The Today, Upcoming, Inbox and Project widgets' row taps, with no window of its own (Theme.NoDisplay): `open` forwards to the
 * app at the task, `complete` hides the row and queues the completion for the web app, and the
 * activity finishes before it would draw. Not exported; only the widget's template reaches it.
 */
class WidgetActionActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        when (val action = WidgetAction.route(intent?.getStringExtra(WidgetAction.EXTRA_KIND), intent?.getStringExtra(WidgetAction.EXTRA_ID), intent?.getStringExtra(WidgetAction.EXTRA_DATE))) {
            is WidgetAction.Open -> startActivity(WidgetStore.openIntent(this, action.path))
            is WidgetAction.Complete -> WidgetStore.complete(
                this, action.taskId, action.date,
                intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID),
            )
            null -> {}
        }
        finish()
    }
}

/** Android widgets hold no text field: the button opens quick add (`/?add=`). */
class QuickAddWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = draw(context, manager, ids)

    override fun onDeleted(context: Context, ids: IntArray) {
        val prefs = Prefs(context)
        for (id in ids) prefs.setWidgetTheme(id, WidgetTheme.SYSTEM)
    }

    companion object {
        fun draw(context: Context, manager: AppWidgetManager, ids: IntArray) {
            val prefs = Prefs(context)
            for (id in ids) {
                val theme = prefs.widgetTheme(id)
                val v = RemoteViews(context.packageName, theme.layout(R.layout.widget_quick_add, R.layout.widget_quick_add_fixed))
                v.bindListflowLogo(context)
                WidgetTheme.applyQuickAdd(v, R.id.quick_add, R.id.quick_add_icon, R.id.quick_add_label, null, theme)
                v.setOnClickPendingIntent(R.id.quick_add, WidgetStore.open(context, ReminderSchedule.QUICK_ADD_PATH, 200))
                manager.updateAppWidget(id, v)
            }
        }
    }
}
