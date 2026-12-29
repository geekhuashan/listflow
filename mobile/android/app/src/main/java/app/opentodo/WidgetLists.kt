package app.opentodo

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import android.widget.RemoteViewsService
import androidx.core.net.toUri

/** The provider supplies the initial list only. The launcher keeps the same widget id on every switch. */
abstract class ListWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
        WidgetLists.draw(context, manager, ids)

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
        WidgetLists.draw(context, manager, intArrayOf(id))

    override fun onDeleted(context: Context, ids: IntArray) {
        val prefs = Prefs(context)
        for (id in ids) {
            WidgetMotion.forget(id)
            prefs.setWidgetTheme(id, WidgetTheme.SYSTEM)
            prefs.setWidgetSource(id, null)
        }
    }
}

internal object WidgetLists {
    private val defaults = mapOf(
        TodayWidget::class.java to WidgetSource.Today,
        InboxWidget::class.java to WidgetSource.Inbox,
        UpcomingWidget::class.java to WidgetSource.Upcoming,
        ProjectWidget::class.java to ProjectPick.unconfigured,
    )
    val providers get() = defaults.keys

    fun defaultFor(context: Context, provider: ComponentName): WidgetSource? =
        defaults.entries.firstOrNull { ComponentName(context, it.key) == provider }?.value

    fun source(context: Context, manager: AppWidgetManager, id: Int): WidgetSource? {
        val provider = manager.getAppWidgetInfo(id)?.provider ?: return null
        return Prefs(context).widgetSource(id, defaultFor(context, provider) ?: return null)
    }

    // Bridge publications and launcher callbacks can arrive on different threads. Never let an
    // earlier render replace one just selected, or resurrect the choice of a removed widget.
    @Synchronized
    fun select(context: Context, manager: AppWidgetManager, id: Int, choice: WidgetSource) {
        val previous = source(context, manager, id) ?: return
        if (previous != choice) WidgetMotion.forget(id)
        Prefs(context).setWidgetSource(id, choice)
        draw(context, manager, intArrayOf(id), resetScroll = previous != choice)
    }

    @Synchronized
    fun draw(context: Context, manager: AppWidgetManager, ids: IntArray, resetScroll: Boolean = false) {
        val prefs = Prefs(context)
        val model = WidgetModel.parse(prefs.widget)
        val pending = WidgetStore.pending(context)
        for (id in ids) {
            val source = source(context, manager, id) ?: continue
            val list = WidgetList(context, source, model, pending, prefs.widgetTheme(id), WidgetMotion.frame(id))
            val options = manager.getAppWidgetOptions(id)
            val views = list.views(
                id,
                options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH),
                options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT),
            )
            // A reused ListView keeps the old list’s offset. Scroll only for an explicit
            // source change, never for a background sync or a resize.
            if (resetScroll && list.items.isNotEmpty()) views.setScrollPosition(R.id.list, 0)
            manager.updateAppWidget(id, views)
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S && list.items.isNotEmpty()) {
                @Suppress("DEPRECATION")
                manager.notifyAppWidgetViewDataChanged(id, R.id.list)
            }
        }
    }
}

/** Header, empty state and adapter all describe one selection and one local publication. */
internal class WidgetList(
    private val context: Context,
    private val source: WidgetSource,
    private val model: WidgetModel?,
    pending: Set<String>,
    private val theme: WidgetTheme,
    private val frame: WidgetFrame = WidgetFrame(),
) {
    private val style = WidgetRows.Style.of(model, theme)
    private val project = (source as? WidgetSource.Collection)?.let { model?.collection(it.id, it.kind) }

    private val title = when (source) {
        WidgetSource.Today -> context.getString(R.string.widget_today)
        WidgetSource.Inbox -> context.getString(R.string.widget_inbox)
        WidgetSource.Upcoming -> context.getString(R.string.widget_upcoming)
        is WidgetSource.Collection -> project?.name ?: context.getString(
            if (source.kind == CollectionKind.PROJECT) R.string.widget_project else source.kind.title,
        )
    }

    private val path = when (source) {
        WidgetSource.Today -> "/today"
        WidgetSource.Inbox -> "/inbox"
        WidgetSource.Upcoming -> "/upcoming"
        is WidgetSource.Collection -> project?.let { source.kind.path(it.id) } ?: "/today"
    }

    private val count = when (source) {
        WidgetSource.Today -> model?.visibleCount(pending)
        WidgetSource.Inbox -> model?.inbox?.let { model.inboxCount(pending) }
        WidgetSource.Upcoming -> model?.upcoming?.let { model.upcomingCount(pending) }
        is WidgetSource.Collection -> project?.let { model?.projectCount(it, pending) }
    }

    // Counts change at the tap. Keep the last image of that row in this widget alone.
    private val hidden = pending - frame.leaving
    val items = when (source) {
        WidgetSource.Today -> model?.items(hidden)
        WidgetSource.Inbox -> model?.inboxItems(hidden)
        WidgetSource.Upcoming -> model?.upcomingItems(hidden)
        is WidgetSource.Collection -> project?.let { model?.projectItems(it, hidden) }
    }.orEmpty()

    private fun message(): String {
        if (model == null) return context.getString(R.string.widget_open_app)
        if (model.locked) return when (source) {
            WidgetSource.Today -> context.getString(R.string.widget_locked, model.count, model.overdue)
            WidgetSource.Inbox -> context.getString(R.string.widget_inbox_locked, model.inbox?.count ?: 0)
            WidgetSource.Upcoming -> context.getString(R.string.widget_upcoming_locked, model.upcoming?.count ?: 0)
            is WidgetSource.Collection -> context.getString(R.string.widget_project_locked, project?.count ?: 0)
        }
        return context.getString(when {
            source is WidgetSource.Collection && project == null && model.projects != null -> R.string.widget_project_choose
            count == null -> R.string.widget_open_app
            source == WidgetSource.Today -> R.string.widget_empty
            source == WidgetSource.Inbox -> R.string.widget_inbox_empty
            source == WidgetSource.Upcoming -> R.string.widget_upcoming_empty
            else -> R.string.widget_project_empty
        })
    }

    fun views(id: Int, width: Int = 0, height: Int = 0): RemoteViews {
        // Logo, actions and padding use 192 dp. Reserve another 120 dp for the
        // translated title, chevron and count. A short, three-column widget keeps
        // one row so a task still fits: announce the count instead of squeezing it in.
        val shortHeader = width in 260..311 && height in 1..139
        val stacked = width in 1..311 && !shortHeader
        // A sleeping launcher can coalesce updates and miss a collection notification.
        // Give a message its own layout ID so it replaces the previous list and its adapter.
        val layout = when {
            stacked && items.isEmpty() -> theme.layout(R.layout.widget_list_compact_empty, R.layout.widget_list_compact_empty_fixed)
            stacked -> theme.layout(R.layout.widget_list_compact, R.layout.widget_list_compact_fixed)
            items.isEmpty() -> theme.layout(R.layout.widget_list_empty, R.layout.widget_list_empty_fixed)
            else -> theme.layout(R.layout.widget_list, R.layout.widget_list_fixed)
        }
        return RemoteViews(context.packageName, layout).apply {
            WidgetTheme.applyListContainer(this, theme)
            bindListflowLogo(context)
            setTextViewText(R.id.widget_title, title)
            setTextViewTextSize(R.id.widget_title, android.util.TypedValue.COMPLEX_UNIT_SP, if (shortHeader) 15f else 17f)
            val five = frame.five && model?.locked == false
            setViewVisibility(R.id.source_label, if (five) View.INVISIBLE else View.VISIBLE)
            setViewVisibility(R.id.five, if (five) View.VISIBLE else View.GONE)
            setContentDescription(R.id.header, listOfNotNull(title, count, if (five) context.getString(R.string.widget_five) else null).joinToString(", "))
            setViewVisibility(R.id.count, if (width in 1..159 || shortHeader) View.GONE else View.VISIBLE)
            setTextViewText(R.id.count, count?.toString().orEmpty())
            setTextViewText(R.id.message, message())
            setOnClickPendingIntent(R.id.header, WidgetMenuActivity.pending(context, id, title, path, chooseList = true))
            setOnClickPendingIntent(R.id.more, WidgetMenuActivity.pending(context, id, title, path))
            setOnClickPendingIntent(R.id.ramble, WidgetStore.open(context, "/?ramble=1", 205))
            setOnClickPendingIntent(R.id.add, WidgetStore.open(context, ReminderSchedule.QUICK_ADD_PATH, 200))
            if (items.isEmpty()) {
                setViewVisibility(R.id.list, View.GONE)
                setViewVisibility(R.id.message, View.VISIBLE)
                return@apply
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                // The bridge caps this at 50 tasks, with no bitmaps.
                val rows = RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(2)
                for (item in items) rows.addItem(WidgetRows.itemId(item), row(item))
                setRemoteAdapter(R.id.list, rows.build())
            } else {
                // Stable across list switches. A new server must never reuse the old row cache.
                val binding = Prefs(context).widgetBinding()
                val service = Intent(context, WidgetListService::class.java)
                    .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                    .setData("opentodo-widget-list:$id/$binding".toUri())
                @Suppress("DEPRECATION")
                setRemoteAdapter(R.id.list, service)
            }
            setEmptyView(R.id.list, R.id.message)
            setPendingIntentTemplate(R.id.list, WidgetAction.template(context, id))
        }
    }

    fun row(item: WidgetModel.Item): RemoteViews = when (item) {
        is WidgetModel.Item.Task -> {
            val task = item.row
            val date = when (source) {
                WidgetSource.Today -> task.date
                is WidgetSource.Collection -> task.due
                else -> null
            }
            val day = if (source == WidgetSource.Upcoming) task.date else null
            WidgetRows.row(context, task, model?.canComplete == true && !task.projected,
                date?.let { TodayWidget.shortDate(it, style.monthDay) }, day, style,
                leaving = WidgetPending.key(task.id, day) in frame.leaving)
        }
        is WidgetModel.Item.Day -> WidgetRows.heading(context, TodayWidget.dayHeading(
            item.date, style.today, context.getString(R.string.widget_tomorrow), style.longDate,
            todayText = context.getString(R.string.widget_today),
        ), null, theme)
        is WidgetModel.Item.Heading -> WidgetRows.heading(context, context.getString(
            if (item.group == WidgetModel.Group.EARLIER) R.string.widget_earlier else R.string.widget_today,
        ), null, theme)
        is WidgetModel.Item.More -> {
            val fill = when (source) {
                WidgetSource.Today -> WidgetAction.fillOpenToday()
                WidgetSource.Inbox -> WidgetAction.fillOpenInbox()
                WidgetSource.Upcoming -> WidgetAction.fillOpenUpcoming()
                is WidgetSource.Collection -> WidgetAction.fillOpenProject(source.id, source.kind)
            }
            WidgetRows.heading(context, context.getString(R.string.widget_more, item.count), fill, theme)
        }
    }
}

/** Android 8–11 only. Keep the service identity stable and re-read this widget's selection on refresh. */
class WidgetListService : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory =
        WidgetListFactory(applicationContext, intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID))
}

internal class WidgetListFactory(private val context: Context, private val id: Int) : RemoteViewsService.RemoteViewsFactory {
    private var snapshot: WidgetList? = null
    override fun onCreate() {}
    override fun onDestroy() { snapshot = null }

    override fun onDataSetChanged() {
        val prefs = Prefs(context)
        snapshot = WidgetLists.source(context, AppWidgetManager.getInstance(context), id)?.let {
            WidgetList(context, it, WidgetModel.parse(prefs.widget), WidgetStore.pending(context), prefs.widgetTheme(id), WidgetMotion.frame(id))
        }
    }

    override fun getCount(): Int = snapshot?.items?.size ?: 0
    override fun getViewTypeCount(): Int = 2
    override fun hasStableIds(): Boolean = true
    override fun getLoadingView(): RemoteViews? = null
    override fun getItemId(position: Int): Long = WidgetRows.itemId(snapshot?.items?.getOrNull(position))
    override fun getViewAt(position: Int): RemoteViews = snapshot?.let { it.items.getOrNull(position)?.let(it::row) }
        ?: WidgetRows.heading(context, "", null)
}
