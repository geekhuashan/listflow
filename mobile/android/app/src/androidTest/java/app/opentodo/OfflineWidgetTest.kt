package app.opentodo

import android.webkit.WebView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.work.WorkInfo
import androidx.work.WorkManager
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import okhttp3.mockwebserver.SocketPolicy
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.atomic.AtomicBoolean

/** Real WorkManager jobs and WebView navigations. A hidden row alone is not proof that a tick was saved. */
@RunWith(AndroidJUnit4::class)
class OfflineWidgetTest {
    private val manager get() = WorkManager.getInstance(context)
    private val prefs get() = Prefs(context)
    private val main get() = InstrumentationRegistry.getInstrumentation()

    @Before fun setUp() {
        resetApp()
        manager.cancelAllWork().result.get()
        manager.pruneWork().result.get()
    }

    @After fun tearDown() {
        manager.cancelAllWork().result.get()
        resetApp()
    }

    private fun tick() {
        WidgetStore.publish(context, """{"updatedAt":1,"locked":false,"count":1,"actions":["complete"],"tasks":[{"id":"a","title":"Offline"}]}""")
        WidgetStore.complete(context, "a")
    }

    private fun acknowledged(): Boolean =
        !prefs.hasWidgetQueue() && WidgetModel.parse(prefs.widget)?.count == 0 &&
            manager.getWorkInfosForUniqueWork("widget").get().any { it.state == WorkInfo.State.SUCCEEDED }

    private val confirm = """
        var shell = window.opentodoShell;
        if (shell && shell.capabilities.includes("background") && location.search === "?complete=a") {
            shell.publishWidget(JSON.stringify({updatedAt:2,count:0,locked:false,tasks:[]}));
            shell.backgroundDone();
        }
    """.trimIndent()

    @Test fun aFailedNavigationDoesNotLoseTheWidgetTick() {
        val network = MockWebServer()
        network.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse = when (request.path) {
                "/sw.js" -> MockResponse().setHeader("Content-Type", "application/javascript").setBody("""
                    self.addEventListener("install", () => self.skipWaiting());
                    self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
                    self.addEventListener("fetch", e => e.respondWith(fetch(e.request)));
                """.trimIndent())
                else -> MockResponse().setHeader("Content-Type", "text/html").setBody("""
                    <!doctype html><script>navigator.serviceWorker.register('/sw.js')</script>
                """.trimIndent())
            }
        }
        network.start()
        val origin = network.url("/").toString().removeSuffix("/")
        prefs.server = origin
        val store = ShellStore.open(File(context.filesDir, "shell-cache"), origin)
        lateinit var page: WebView
        var listening = true
        try {
            main.runOnMainSync {
                page = WebView(context)
                page.settings.javaScriptEnabled = true
                page.settings.domStorageEnabled = true
                page.loadUrl("$origin/")
            }
            page.waitForJs("!!navigator.serviceWorker?.controller", "true")
            val copy = """<!doctype html><main id="root"></main><script src="/assets/complete.js"></script>"""
            val script = """
                Promise.all(["/?complete=b", "/api/v1/sync", "/inbox"].map(path =>
                    fetch(path).then(() => false, () => true))).then(blocked => {
                    if (blocked.every(Boolean)) { $confirm }
                });
            """.trimIndent()
            assertTrue(ShellCache.refresh(store) { path ->
                when (path) {
                    "/sw.js" -> ShellCache.Fetched(200,
                        """[{"url":"index.html","revision":"1"},{"url":"assets/complete.js","revision":"2"}]""".toByteArray(),
                        "application/javascript", null)
                    "/assets/complete.js" -> ShellCache.Fetched(200, script.toByteArray(), "application/javascript", null)
                    else -> ShellCache.Fetched(200, copy.toByteArray(), "text/html", "script-src 'self'")
                }
            })
            network.shutdown()
            listening = false
            tick()
            waitUntil("the cached shell and its script to acknowledge the offline task", 25_000) { acknowledged() }
            // The process-wide service-worker hook is gone. Even the same asset is unreachable again.
            page.js("fetch('/assets/complete.js').then(()=>window.leaked=true,()=>window.leaked=false);void 0")
            page.waitForJs("window.leaked", "false")
        } finally {
            if (listening) network.shutdown()
            main.runOnMainSync { page.destroy() }
            store.clear()
        }
    }

    @Test fun afterOfflineStorageTheNextConnectedRunOnlySyncs() {
        val online = AtomicBoolean(false)
        val requests = ConcurrentLinkedQueue<String>()
        val server = MockWebServer()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                if (!online.get()) return MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST)
                requests.add(request.path ?: "")
                return MockResponse().setHeader("Content-Type", "text/html")
                    .setBody("<!doctype html><script>opentodoShell.backgroundDone()</script>")
            }
        }
        server.start()
        val origin = server.url("/").toString().removeSuffix("/")
        prefs.server = origin
        val store = ShellStore.open(File(context.filesDir, "shell-cache"), origin)
        try {
            assertTrue(ShellCache.refresh(store) { path ->
                if (path == "/sw.js") ShellCache.Fetched(200,
                    """[{"url":"index.html","revision":"1"}]""".toByteArray(), "application/javascript", null)
                else ShellCache.Fetched(200,
                    """<!doctype html><main id="root"></main><script>$confirm</script>""".toByteArray(), "text/html", null)
            })
            tick()
            waitUntil("the offline tick to be stored", 20_000) { acknowledged() }
            online.set(true)
            waitUntil("a sync without reopening the app", 40_000) {
                manager.getWorkInfosForUniqueWork("widget-sync").get().any { it.state == WorkInfo.State.SUCCEEDED }
            }
            assertTrue("/" in requests)
            assertFalse(requests.any { it.contains("complete=") })
        } finally {
            server.shutdown()
            store.clear()
        }
    }

    @Test fun withoutACopyAnUnavailableServerKeepsTheBatchUntilItReturns() {
        val online = AtomicBoolean(false)
        val server = MockWebServer()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse =
                if (!online.get()) MockResponse().setResponseCode(503).setBody("Unavailable")
                else MockResponse().setHeader("Content-Type", "text/html").setBody("<!doctype html><script>$confirm</script>")
        }
        server.start()
        try {
            prefs.server = server.url("/").toString().removeSuffix("/")
            tick()
            waitUntil("the failed load to schedule another attempt", 15_000) {
                manager.getWorkInfosForUniqueWork("widget").get().any { it.state == WorkInfo.State.ENQUEUED && it.runAttemptCount > 0 }
            }
            assertEquals(listOf("a"), prefs.widgetBatch(prefs.widgetBinding()))
            online.set(true)
            waitUntil("the next run to deliver the tick", 40_000) { acknowledged() }
        } finally {
            server.shutdown()
        }
    }

    @Test fun stoppingWorkWhileThePageIsOpenKeepsTheTapForResume() {
        val first = AtomicBoolean(true)
        val server = MockWebServer()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val script = if (request.path == "/?complete=a" && first.getAndSet(false)) "" else confirm
                return MockResponse().setHeader("Cache-Control", "no-store").setHeader("Content-Type", "text/html")
                    .setBody("<!doctype html><script>$script</script>")
            }
        }
        server.start()
        try {
            prefs.server = server.url("/").toString().removeSuffix("/")
            tick()
            waitUntil("the first run to open the page", 15_000) { !first.get() }
            manager.cancelUniqueWork("widget").result.get()
            assertEquals(listOf("a"), prefs.widgetBatch(prefs.widgetBinding()))
            HiddenRun.resumeWidgets(context)
            waitUntil("the resumed run to deliver the tick", 20_000) { acknowledged() }
        } finally {
            server.shutdown()
        }
    }

    @Test fun aLateAnswerKeepsNewerTapsAndCannotCrossAServerChange() {
        val original = prefs.widgetBinding()
        val ids = List(WidgetModel.MAX_ROWS) { "task-$it@2026-10-23" }
        ids.forEach { prefs.queueWidgetCompletion(it) }
        val batch = prefs.widgetBatch(original)
        assertEquals(ids, batch)
        prefs.queueWidgetCompletion("next")
        prefs.queueWidgetCompletion("next")
        prefs.queueWidgetCompletion("last")
        prefs.finishWidgetBatch(original, batch)
        assertEquals(listOf("next", "last"), prefs.widgetBatch(original))
        WidgetStore.clear(context)
        assertFalse(prefs.hasWidgetQueue())
        val current = prefs.widgetBinding()
        prefs.queueWidgetCompletion("next")
        assertTrue(prefs.widgetBatch(original).isEmpty())
        prefs.finishWidgetBatch(original, listOf("next"))
        assertEquals(listOf("next"), prefs.widgetBatch(current))
        prefs.clearServerData(keepServer = true)
        assertFalse(prefs.hasWidgetQueue())
    }
}
