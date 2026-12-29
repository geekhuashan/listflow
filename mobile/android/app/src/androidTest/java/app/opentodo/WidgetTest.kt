package app.opentodo

import android.app.ActivityOptions
import android.appwidget.AppWidgetHost
import android.appwidget.AppWidgetHostView
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.os.Build
import android.view.View
import android.widget.FrameLayout
import android.widget.ListView
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.work.WorkInfo
import androidx.work.WorkManager
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Task 4.6: the Today widget draws the web app's publication and nothing else (native-shells D6).
 * The test is the widget host, as a launcher would be, after the shell grants it the bind; the
 * list's lines are drawn by the widget's own factory (android-widget-list D1).
 */
@RunWith(AndroidJUnit4::class)
class WidgetTest {
    private lateinit var server: FakeServer
    private lateinit var host: AppWidgetHost
    private var widgetId = 0
    private lateinit var view: AppWidgetHostView

    @Before fun setUp() {
        resetApp()
        // No widget run left from an earlier test class (UpcomingCalendarWidgetTest ticks one too).
        WorkManager.getInstance(context).cancelAllWork().result.get()
        WorkManager.getInstance(context).pruneWork().result.get()
        server = FakeServer()
        Prefs(context).server = server.origin
        shell("appops set ${context.packageName} SYSTEM_ALERT_WINDOW allow")
        val grant = shell("appwidget grantbind --package ${context.packageName} --user ${android.os.Process.myUserHandle().hashCode()}")
        val manager = AppWidgetManager.getInstance(context)
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            host = AppWidgetHost(context, HOST_ID)
            host.startListening()
            widgetId = host.allocateAppWidgetId()
            assertTrue("bind allowed (grantbind said: \"$grant\")", manager.bindAppWidgetIdIfAllowed(widgetId, ComponentName(context, TodayWidget::class.java)))
            view = host.createView(context, widgetId, manager.getAppWidgetInfo(widgetId))
        }
    }

    /**
     * Sends a row's tap as a launcher does: the list's template with the row's fill-in, from a
     * sender that may start activities and opts in to doing so (Android 14). A launcher is in the
     * foreground and RemoteViews opts in for it; the test process is not, so during the test it
     * holds the same exemption through the "display over other apps" app-op (set in setUp).
     */
    private fun tap(fill: Intent) {
        val options = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
            ActivityOptions.makeBasic().setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED).toBundle()
        else null
        WidgetAction.template(context).send(context, 0, fill, null, null, null, options)
    }

    @After fun tearDown() {
        shell("appops set ${context.packageName} SYSTEM_ALERT_WINDOW default")
        WorkManager.getInstance(context).cancelAllWork().result.get()
        // Cancelled runs stay listed until pruned; the next test (of either class) must start with none.
        WorkManager.getInstance(context).pruneWork().result.get()
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            host.deleteAppWidgetId(widgetId)
            host.stopListening()
        }
        server.shutdown()
        resetApp()
    }

    private fun text(id: Int): String {
        var s = ""
        InstrumentationRegistry.getInstrumentation().runOnMainSync { s = view.findViewById<TextView>(id)?.text?.toString() ?: "" }
        return s
    }

    private fun exists(id: Int): Boolean {
        var v = false
        InstrumentationRegistry.getInstrumentation().runOnMainSync { v = view.findViewById<View>(id) != null }
        return v
    }

    /** One drawn line of the list: its title or heading, its details, and whether it has a circle. */
    private data class Line(val text: String, val date: String = "", val meta: String = "", val circle: Boolean = false)

    private fun lines(): List<Line> {
        val factory = WidgetListFactory(context, widgetId)
        factory.onDataSetChanged()
        val out = ArrayList<Line>()
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            for (i in 0 until factory.count) {
                val v = factory.getViewAt(i).apply(context, FrameLayout(context))
                fun t(id: Int) = v.findViewById<TextView>(id)?.takeIf { it.visibility == View.VISIBLE }?.text?.toString() ?: ""
                val heading = v.findViewById<TextView>(R.id.heading)
                out += if (heading != null) Line(heading.text.toString())
                // The muted details after the date, as one line: time, deadline, subtasks, project (widget-rows-like-app D1).
                else Line(t(R.id.title), t(R.id.date), listOf(R.id.time, R.id.deadline, R.id.deadline_late, R.id.subtasks, R.id.project).map(::t).filter { it.isNotEmpty() }.joinToString(" · "),
                    v.findViewById<View>(R.id.check).visibility == View.VISIBLE)
            }
        }
        return out
    }

    @Test fun selectionSurvivesRefreshAndKeepsTheSelectedListLocked() {
        val prefs = Prefs(context)
        val other = widgetId + 1
        assertEquals(WidgetSource.Today, prefs.widgetSource(widgetId, WidgetSource.Today))
        prefs.setWidgetSource(widgetId, WidgetSource.Inbox)
        WidgetStore.publish(context, """{"updatedAt":1,"locked":true,"count":3,"inbox":{"count":2}}""")
        waitForWidget("Inbox locked") {
            text(R.id.widget_title) == context.getString(R.string.widget_inbox) &&
                text(R.id.message) == context.getString(R.string.widget_inbox_locked, 2)
        }
        assertTrue(exists(R.id.ramble) && exists(R.id.add))
        assertEquals(WidgetSource.Today, prefs.widgetSource(other, WidgetSource.Today))
        WidgetStore.redraw(context)
        assertEquals(WidgetSource.Inbox, prefs.widgetSource(widgetId, WidgetSource.Today))
        WidgetStore.clear(context)
        waitForWidget("Today restored") { text(R.id.widget_title) == context.getString(R.string.widget_today) }
        assertEquals(WidgetSource.Today, prefs.widgetSource(widgetId, WidgetSource.Today))
    }

    @Test fun beforeAnyPublicationItAsksToOpenTheApp() {
        WidgetStore.redraw(context)
        waitForWidget("the empty widget") { text(R.id.message) == context.getString(R.string.widget_open_app) }
        assertTrue(lines().isEmpty())
    }

    @Test fun drawsTheTodayListAsAScrollingList() {
        val requests = server.paths.size
        WidgetStore.publish(context, """{"updatedAt":${System.currentTimeMillis()},"locked":false,"count":3,"overdue":1,"actions":["complete"],
            "tasks":[{"id":"a","title":"Pay rent","date":"2026-10-20","project":"Home","priority":1,"overdue":true},
                     {"id":"b","title":"Call Ana","time":"09:00","priority":4},{"id":"c","title":"Water the plants","priority":4}]}""")
        waitForWidget("the count") { text(R.id.count) == "3" }
        assertTrue(exists(R.id.list))
        assertTrue(exists(R.id.add))
        val drawn = lines()
        assertEquals(context.getString(R.string.widget_earlier), drawn[0].text)
        assertEquals("Pay rent", drawn[1].text)
        assertEquals("Home", drawn[1].meta)
        assertTrue(drawn[1].date.isNotEmpty())
        assertTrue(drawn[1].circle)
        assertEquals(context.getString(R.string.widget_today), drawn[2].text)
        assertEquals(Line("Call Ana", "", "09:00", true), drawn[3])
        assertEquals(Line("Water the plants", "", "", true), drawn[4])
        assertEquals(5, drawn.size)
        // The widget never asks the server for anything itself.
        assertEquals(requests, server.paths.size)
    }

    @Test fun anOlderWebAppGetsNoCircles() {
        WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":1,"tasks":[{"id":"a","title":"Pay rent"}]}""")
        assertEquals(listOf(Line("Pay rent")), lines())
    }

    @Test fun theCircleHidesTheRowAndQueuesTheCompletionForTheWebApp() {
        WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":2,"actions":["complete"],"tasks":[{"id":"a","title":"Pay rent"},{"id":"b","title":"Call Ana"}]}""")
        waitForWidget("the count") { text(R.id.count) == "2" }
        // The row's circle, as the launcher sends it: the list's template with the row's fill-in.
        tap(WidgetAction.fillComplete("a"))
        waitForWidget("the row hidden") { lines().map { it.text } == listOf("Call Ana") }
        waitForWidget("the count") { text(R.id.count) == "1" }
        // One hidden run at the web app's completion address; the shell writes no task data.
        assertEquals("/?complete=a", server.waitForPath("/?complete=", timeoutMs = 60_000))
        val runs = WorkManager.getInstance(context).getWorkInfosForUniqueWork("widget").get()
        assertEquals(1, runs.size)
        assertTrue(runs[0].state != WorkInfo.State.CANCELLED)
        // The next publication without the task confirms it; a later one that lists it again shows it.
        WidgetStore.publish(context, """{"updatedAt":2,"locked":false,"count":1,"actions":["complete"],"tasks":[{"id":"b","title":"Call Ana"}]}""")
        WidgetStore.publish(context, """{"updatedAt":3,"locked":false,"count":2,"actions":["complete"],"tasks":[{"id":"a","title":"Pay rent"},{"id":"b","title":"Call Ana"}]}""")
        assertEquals(listOf("Pay rent", "Call Ana"), lines().map { it.text })
    }

    /** A tap on a row starts the app from the activity template (no broadcast trampoline), at the task. */
    @Test fun aRowTapOpensTheTaskInTheApp() {
        WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":1,"actions":["complete"],"tasks":[{"id":"t/1","title":"Pay rent"}]}""")
        tap(WidgetAction.fillOpen("t/1"))
        assertEquals(ReminderSchedule.taskPath("t/1"), server.waitForPath("/?task="))
        // Opening completes nothing and queues no run.
        assertTrue(WorkManager.getInstance(context).getWorkInfosForUniqueWork("widget").get().isEmpty())
        assertEquals(listOf("Pay rent"), lines().map { it.text })
    }

    @Test fun nothingLeftForToday() {
        WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":0,"actions":["complete"],"tasks":[]}""")
        waitForWidget("the empty state") { text(R.id.message) == context.getString(R.string.widget_empty) }
        assertTrue(lines().isEmpty())
    }

    @Test fun whileLockedOnlyCounts() {
        WidgetStore.publish(context, """{"updatedAt":${System.currentTimeMillis()},"locked":true,"count":3,"overdue":1,"tasks":[{"id":"a","title":"Secret"}]}""")
        waitForWidget("the locked widget") { text(R.id.message) == context.getString(R.string.widget_locked, 3, 1) }
        assertTrue(lines().isEmpty())
    }

    @Test fun clearingTheServerEmptiesTheWidget() {
        WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":1,"tasks":[{"id":"a","title":"Pay rent"}]}""")
        waitForWidget("the count") { text(R.id.count) == "1" }
        WidgetStore.clear(context)
        waitForWidget("the empty widget") { text(R.id.message) == context.getString(R.string.widget_open_app) }
        assertTrue(lines().isEmpty())
    }

    /** Read the adapter actually installed on the host, without a redraw or a manual refresh. */
    private fun displayedRows(): List<String> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return lines().map { it.text }
        val titles = mutableListOf<String>()
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            val list = view.findViewById<ListView>(R.id.list) ?: return@runOnMainSync
            val adapter = list.adapter ?: return@runOnMainSync
            for (index in 0 until adapter.count) {
                val row = adapter.getView(index, null, list)
                row.findViewById<TextView>(R.id.title)?.let { titles.add(it.text.toString()) }
            }
        }
        return titles
    }

    @Test fun aSleepingLauncherCannotKeepRowsFromThePreviousServer() {
        val main = InstrumentationRegistry.getInstrumentation()
        val manager = AppWidgetManager.getInstance(context)
        fun rows(title: String) {
            WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":1,"tasks":[{"id":"a","title":"$title"}]}""")
        }
        fun list(): ListView? {
            var result: ListView? = null
            main.runOnMainSync { result = view.findViewById(R.id.list) }
            return result
        }
        rows("Previous server")
        waitForWidget("a populated widget") { text(R.id.count) == "1" && list()?.visibility == View.VISIBLE }
        val previous = checkNotNull(list())

        // The launcher may receive the last RemoteViews without the intervening adapter refresh.
        main.runOnMainSync { host.stopListening() }
        try {
            WidgetStore.clear(context)
            Prefs(context).clearServerData(keepServer = false)
            WidgetStore.redraw(context)
            WidgetStore.publish(context, """{"updatedAt":2,"locked":false,"count":0,"tasks":[]}""")
        } finally {
            main.runOnMainSync { host.startListening() }
        }
        waitUntil("the new server has no tasks, without a manual refresh") { text(R.id.count) == "0" }
        val empty = checkNotNull(list())
        assertTrue("the cached list was reused", previous !== empty)
        assertEquals(View.GONE, empty.visibility)
        assertTrue("an empty widget still has a task adapter", empty.adapter == null)
        assertEquals(context.getString(R.string.widget_empty), text(R.id.message))

        rows("New server")
        waitForWidget("a fresh list") { list()?.visibility == View.VISIBLE && displayedRows() == listOf("New server") }
        assertTrue(exists(R.id.widget_logo))
        WidgetLists.select(context, manager, widgetId, WidgetSource.Inbox)
        waitForWidget("an unavailable Inbox") { text(R.id.message) == context.getString(R.string.widget_open_app) }
        assertEquals(View.GONE, list()!!.visibility)
    }

    @Test fun legacyRowCacheIsSharedOnlyWithinOneServerSession() {
        val prefs = Prefs(context)
        val first = prefs.widgetBinding()
        prefs.setWidgetSource(widgetId, WidgetSource.Upcoming)
        prefs.setWidgetSource(widgetId, WidgetSource.Inbox)
        assertEquals(first, Prefs(context).widgetBinding())
        WidgetStore.clear(context)
        val next = Prefs(context).widgetBinding()
        assertTrue(first != next)
        prefs.clearServerData(keepServer = false)
        prefs.server = server.origin
        assertTrue(next != Prefs(context).widgetBinding())
    }

    @Test fun emptyOrLockedWidgetsHaveNoAdapterAtAnySizeOrTheme() {
        val full = WidgetModel.parse("""{"updatedAt":1,"locked":false,"count":1,"tasks":[{"id":"a","title":"Private"}]}""")
        val locked = WidgetModel.parse("""{"updatedAt":2,"locked":true,"count":1,"tasks":[{"id":"a","title":"Private"}]}""")
        val empty = WidgetModel.parse("""{"updatedAt":3,"locked":false,"count":0,"tasks":[]}""")
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            for (width in listOf(160, 280, 360)) for (theme in WidgetTheme.entries) {
                fun render(model: WidgetModel?) =
                    WidgetList(context, WidgetSource.Today, model, emptySet(), theme).views(widgetId, width, 160)
                val rows = render(full)
                for (state in listOf(null, locked, empty)) {
                    val message = render(state)
                    assertTrue(message.layoutId != rows.layoutId)
                    val root = message.apply(context, view)
                    val list = root.findViewById<ListView>(R.id.list)
                    assertTrue(list.adapter == null && list.visibility == View.GONE)
                    assertEquals(View.VISIBLE, root.findViewById<View>(R.id.message).visibility)
                    assertEquals(View.VISIBLE, root.findViewById<View>(R.id.widget_logo).visibility)
                }
            }
        }
    }

    @Test fun returningToInboxAfterSyncReplacesTheRowsAndTheCountTogether() {
        val manager = AppWidgetManager.getInstance(context)
        fun publish(count: Int) {
            val rows = (1..count).joinToString { """{"id":"i$it","title":"Letter $it"}""" }
            WidgetStore.publish(context, """{"updatedAt":$count,"locked":false,"count":1,
                "tasks":[{"id":"t","title":"Visit"}],"inbox":{"count":$count,"tasks":[$rows]},
                "upcoming":{"count":1,"tasks":[{"id":"u","date":"2027-04-02","title":"Call"}]},
                "projects":[{"id":"a","name":"Studio","tasks":[{"id":"p","title":"Plan"}]}],
                "labelLists":[{"id":"a","name":"Focus","tasks":[{"id":"l","title":"Write"}]}],
                "filterLists":[{"id":"a","name":"Soon","tasks":[{"id":"f","title":"Book"}]}]}""")
        }
        fun choose(source: WidgetSource) = WidgetLists.select(context, manager, widgetId, source)
        fun expectInbox(size: Int) {
            val expected = (1..size).map { "Letter $it" }
            waitUntil("Inbox $size without refreshing") {
                text(R.id.widget_title) == context.getString(R.string.widget_inbox) &&
                    text(R.id.count) == size.toString() && displayedRows() == expected
            }
            assertEquals(expected, lines().map { it.text })
        }
        val choices = listOf(
            WidgetSource.Collection("a", CollectionKind.PROJECT) to "Plan",
            WidgetSource.Collection("a", CollectionKind.LABEL) to "Write",
            WidgetSource.Collection("a", CollectionKind.FILTER) to "Book",
            WidgetSource.Upcoming to "Call",
            WidgetSource.Today to "Visit",
        )
        publish(2)
        choose(WidgetSource.Inbox)
        expectInbox(2)
        for ((index, pair) in choices.withIndex()) {
            choose(pair.first)
            waitUntil("selected ${pair.second}") { pair.second in displayedRows() }
            publish(3 + index)
            choose(WidgetSource.Inbox)
            expectInbox(3 + index)
        }
        publish(0)
        expectInbox(0)
        assertEquals(context.getString(R.string.widget_inbox_empty), text(R.id.message))
        WidgetStore.publish(context, """{"updatedAt":20,"locked":true,"inbox":{"count":3,"tasks":[{"id":"x","title":"Private"}]}}""")
        waitUntil("locked Inbox clears the adapter") {
            text(R.id.message) == context.getString(R.string.widget_inbox_locked, 3) && displayedRows().isEmpty()
        }
    }

    @Test fun switchingBackToSystemClearsTheLaunchersCachedWidgetColors() {
        val manager = AppWidgetManager.getInstance(context)
        WidgetLists.select(context, manager, widgetId, WidgetSource.Inbox)
        val prefs = Prefs(context)
        val normal = context.getColor(R.color.widget_text)
        val fixed = if (normal == WidgetTheme.DARK_PALETTE.text) WidgetTheme.LIGHT else WidgetTheme.DARK
        fun expect(theme: WidgetTheme, expected: Int) {
            prefs.setWidgetTheme(widgetId, theme)
            WidgetLists.draw(context, manager, intArrayOf(widgetId))
            waitUntil("Inbox title with $theme colors", 5000) {
                var correct = false
                InstrumentationRegistry.getInstrumentation().runOnMainSync {
                    val title = view.findViewById<TextView>(R.id.widget_title)
                    correct = title?.currentTextColor == expected && title.text.toString() == context.getString(R.string.widget_inbox)
                }
                correct
            }
        }
        expect(fixed, fixed.palette()!!.text)
        expect(WidgetTheme.SYSTEM, normal)
    }

    @Test fun headerHasTwoIndependentTargetsAndAnUnclippedLogo() {
        WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":2,"actions":["complete"],
            "tasks":[{"id":"a","title":"Put empty milk bottles out"},{"id":"b","title":"Test"}]}""")
        waitForWidget("the app logo") { exists(R.id.widget_logo) && text(R.id.count) == "2" }
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            val dm = context.resources.displayMetrics
            for (width in listOf(220, 300, 360)) {
                view.measure(View.MeasureSpec.makeMeasureSpec((width * dm.density).toInt(), View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec((260 * dm.density).toInt(), View.MeasureSpec.EXACTLY))
                view.layout(0, 0, view.measuredWidth, view.measuredHeight)
                val logo = view.findViewById<android.widget.ImageView>(R.id.widget_logo)
                val header = view.findViewById<View>(R.id.header)
                assertTrue(logo.isClickable && logo.drawable != null && logo.visibility == View.VISIBLE)
                assertEquals(context.getString(R.string.widget_menu_open), logo.contentDescription)
                assertTrue(header.isClickable && header.width > 0 && logo.right <= header.left)
                assertTrue(logo.top >= 0 && logo.bottom <= (logo.parent as View).height)
                for (id in listOf(R.id.more, R.id.ramble, R.id.add)) assertTrue(view.findViewById<View>(id).isClickable)
            }
        }
    }

    @Test fun inboxTitleFitsThreeColumnsWithAThreeDigitCountInChineseAndEnglish() {
        val model = WidgetModel.parse("""{"updatedAt":1,"locked":false,"inbox":{"count":123,"tasks":[]}}""")
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            for (language in listOf("zh-CN", "en-US")) {
                val config = android.content.res.Configuration(context.resources.configuration).apply {
                    setLocale(java.util.Locale.forLanguageTag(language))
                    fontScale = 1f
                }
                val local = context.createConfigurationContext(config)
                val scale = local.resources.displayMetrics.density
                val inbox = WidgetList(local, WidgetSource.Inbox, model, emptySet(), WidgetTheme.SYSTEM)
                for ((width, height) in listOf(260 to 180, 266 to 320, 300 to 240, 312 to 200, 266 to 110)) {
                    val root = inbox.views(widgetId, width, height).apply(local, view)
                    root.measure(View.MeasureSpec.makeMeasureSpec((width * scale).toInt(), View.MeasureSpec.EXACTLY),
                        View.MeasureSpec.makeMeasureSpec((height * scale).toInt(), View.MeasureSpec.EXACTLY))
                    root.layout(0, 0, root.measuredWidth, root.measuredHeight)
                    val title = root.findViewById<TextView>(R.id.widget_title)
                    assertEquals(if (language == "zh-CN") "收件箱" else "Inbox", title.text.toString())
                    assertEquals("title at $width x $height dp in $language", 0, title.layout.getEllipsisCount(0))
                    val count = root.findViewById<TextView>(R.id.count)
                    assertEquals(if (height == 110) View.GONE else View.VISIBLE, count.visibility)
                    assertTrue(root.findViewById<View>(R.id.header).contentDescription.contains("123"))
                    assertTrue((root.findViewById<View>(R.id.list).parent as View).height >= (48 * scale).toInt())
                }
            }
        }
    }

    @Test fun theLauncherCanReuseACompletedRowAndTheCelebratingHeader() {
        val model = WidgetModel.parse(
            """{"updatedAt":1,"locked":false,"actions":["complete"],"inbox":{"count":2,"tasks":[{"id":"a","title":"First"},{"id":"b","title":"Next"}]}}"""
        )
        val pending = setOf("a")
        fun list(frame: WidgetFrame) = WidgetList(context, WidgetSource.Inbox, model, pending, WidgetTheme.SYSTEM, frame)
        val marking = list(WidgetFrame(pending))
        val five = list(WidgetFrame(five = true))
        val settled = list(WidgetFrame())
        assertEquals(2, marking.items.size)
        assertEquals(1, settled.items.size)
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            val row = marking.row(marking.items.first()).apply(context, view)
            assertEquals(View.VISIBLE, row.findViewById<View>(R.id.check_done).visibility)
            assertEquals(View.GONE, row.findViewById<View>(R.id.check).visibility)
            val title = row.findViewById<TextView>(R.id.title)
            val marked = title.text as android.text.Spanned
            assertEquals(1, marked.getSpans(0, marked.length, android.text.style.StrikethroughSpan::class.java).size)
            settled.row(settled.items.single()).reapply(context, row)
            assertEquals("Next", title.text.toString())
            assertEquals(View.GONE, row.findViewById<View>(R.id.check_done).visibility)
            assertEquals(View.VISIBLE, row.findViewById<View>(R.id.check).visibility)
            val next = title.text as? android.text.Spanned
            assertTrue(next == null || next.getSpans(0, next.length, android.text.style.StrikethroughSpan::class.java).isEmpty())
            for (width in listOf(110, 300)) {
                val root = five.views(widgetId, width).apply(context, view)
                val header = root.findViewById<View>(R.id.header)
                val badge = root.findViewById<View>(R.id.five)
                val source = root.findViewById<View>(R.id.source_label)
                val speech = context.getString(R.string.widget_five)
                assertTrue(header.contentDescription.contains(speech))
                assertEquals(View.VISIBLE, badge.visibility)
                assertEquals(View.INVISIBLE, source.visibility)
                assertTrue(root.findViewById<View>(R.id.widget_logo).isClickable)
                settled.views(widgetId, width).reapply(context, root)
                assertEquals(View.GONE, badge.visibility)
                assertEquals(View.VISIBLE, source.visibility)
                assertTrue(!header.contentDescription.contains(speech))
                assertTrue(header.contentDescription.contains(context.getString(R.string.widget_inbox)))
            }
        }
    }

    @Test fun resizingEvenTheNarrowestProjectKeepsItsListPickerAndAllActions() {
        val model = WidgetModel.parse("""{"updatedAt":1,"locked":false,"inbox":{"count":4,"tasks":[]}}""")
        val inbox = WidgetList(context, WidgetSource.Inbox, model, emptySet(), WidgetTheme.SYSTEM)
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            val scale = context.resources.displayMetrics.density
            for (width in listOf(110, 148, 175, 220, 250, 260, 300, 360)) {
                val root = inbox.views(widgetId, width).apply(context, view)
                root.measure(View.MeasureSpec.makeMeasureSpec((width * scale).toInt(), View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec((180 * scale).toInt(), View.MeasureSpec.EXACTLY))
                root.layout(0, 0, root.measuredWidth, root.measuredHeight)
                val header = root.findViewById<View>(R.id.header)
                assertTrue("picker at $width dp", header.isClickable && header.width >= (48 * scale).toInt())
                assertTrue("title at $width dp", root.findViewById<TextView>(R.id.widget_title).width > 0)
                assertTrue("spoken name at $width dp", header.contentDescription.contains(context.getString(R.string.widget_inbox)))
                val bounds = mutableListOf<android.graphics.Rect>()
                for (id in listOf(R.id.widget_logo, R.id.header, R.id.more, R.id.ramble, R.id.add)) {
                    val action = root.findViewById<View>(id)
                    val box = android.graphics.Rect(0, 0, action.width, action.height)
                    (root as android.view.ViewGroup).offsetDescendantRectToMyCoords(action, box)
                    assertTrue("visible action at $width dp: $box", action.isClickable && box.width() > 0 &&
                        box.height() > 0 && box.left >= 0 && box.right <= root.width && box.bottom <= root.height)
                    assertTrue("non-overlapping action at $width dp: $box", bounds.none { android.graphics.Rect.intersects(it, box) })
                    bounds.add(box)
                }
            }
        }
    }

    @Test fun everyHomeWidgetIncludesTheListflowLauncher() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val manager = AppWidgetManager.getInstance(context)
        for (provider in listOf(TodayWidget::class.java, InboxWidget::class.java, UpcomingWidget::class.java,
            ProjectWidget::class.java, CompletedWidget::class.java, CalendarWidget::class.java, QuickAddWidget::class.java)) {
            val id = host.allocateAppWidgetId()
            try {
                assertTrue(provider.simpleName, manager.bindAppWidgetIdIfAllowed(id, ComponentName(context, provider)))
                lateinit var item: AppWidgetHostView
                instrumentation.runOnMainSync {
                    item = host.createView(context, id, manager.getAppWidgetInfo(id))
                }
                WidgetStore.publish(context, """{"updatedAt":1,"locked":true,"count":2}""")
                waitUntil("clickable logo on ${provider.simpleName}") {
                    var found = false
                    instrumentation.runOnMainSync {
                        val icon = item.findViewById<android.widget.ImageView>(R.id.widget_logo)
                        found = icon != null && icon.drawable != null && icon.isClickable && icon.visibility == View.VISIBLE &&
                            icon.contentDescription == context.getString(R.string.widget_menu_open)
                    }
                    found
                }
            } finally {
                instrumentation.runOnMainSync { host.deleteAppWidgetId(id) }
            }
        }
    }

    @Test fun maximumUpcomingPublicationFitsOneBinderUpdate() {
        val rows = (1..WidgetModel.MAX_ROWS).joinToString { n ->
            val date = java.time.LocalDate.of(2027, 1, 1).plusDays(n.toLong())
            """{"id":"t$n","title":"${"长".repeat(200)}","date":"$date","priority":1,"time":"09:30"}"""
        }
        val model = WidgetModel.parse("""{"updatedAt":1,"locked":false,"actions":["complete"],
            "upcoming":{"count":60,"tasks":[$rows]}}""")
        val full = WidgetList(context, WidgetSource.Upcoming, model, emptySet(), WidgetTheme.DARK)
        assertEquals(WidgetModel.MAX_ROWS * 2 + 1, full.items.size)
        val parcel = android.os.Parcel.obtain()
        try {
            full.views(widgetId).writeToParcel(parcel, 0)
            assertTrue("widget parcel ${parcel.dataSize()} bytes", parcel.dataSize() < 512 * 1024)
        } finally {
            parcel.recycle()
        }
    }

    companion object { private const val HOST_ID = 4242 }
}
