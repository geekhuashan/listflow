package app.opentodo

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.work.ForegroundInfo
import androidx.work.OutOfQuotaPolicy
import android.webkit.ClientCertRequest
import android.webkit.ServiceWorkerController
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Runs the web app briefly in a hidden web view (native-shells D4): hourly so it syncs and
 * hands over a fresh schedule and widget data, once for a notification's Snooze or
 * Dismiss, which the web app applies as its own reminder ops, and once after a pushed
 * reminder (shell-push D4) or a quick-add notification's reply. The run ends when the web app
 * says it is done (shell-reminders-on D4: capability `background`, `backgroundDone()`), or
 * after 90 seconds when nothing is heard (an older web app, a server that does not answer).
 * A notification action's run whose action the web app says it did not store, or whose page
 * did not load, is run again by WorkManager, a few times at most (#2183). A page that loaded
 * and said nothing (an older web app) ends as before: it may have applied the action.
 */
class HiddenRunWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    @SuppressLint("SetJavaScriptEnabled")
    override suspend fun doWork(): Result {
        // android-quick-add-notification D4: a reply's run knows its text and the id to create it with.
        val addText = inputData.getString(QUICK_ADD_TEXT)
        val addId = inputData.getString(QUICK_ADD_ID)
        val prefs = Prefs(applicationContext)
        val origin = prefs.server ?: return Result.success().also { addFailed(addText, addId, emptySet()) }
        // Older installed jobs have no binding. Read the same queue, without taking it off disk.
        val widgetRun = inputData.getBoolean(WIDGET_RUN, false)
        val binding = inputData.getString(WIDGET_BINDING) ?: if (widgetRun) prefs.widgetBinding() else null
        val syncOnly = binding != null && !widgetRun
        if (syncOnly) {
            // No extra wait after a real outage. With a working network but an unreachable server,
            // allow a short reconnect window before the first outbox flush. No WebView is held.
            delay(widgetSyncDelay(inputData.getLong(WIDGET_SYNC_AT, 0L), System.currentTimeMillis()))
        }
        val ticks = if (widgetRun) prefs.widgetBatch(requireNotNull(binding)) else emptyList()
        if (widgetRun && ticks.isEmpty()) return Result.success()
        val path = if (widgetRun) WidgetStore.completePath(ticks)
        else if (addText != null && addId != null) QuickAddNotification.replyPath(addText, addId)
        else inputData.getString("path")?.takeIf { it.startsWith("/") } ?: "/"
        // The phone's copy of the web app (native-shells, Offline start), as the visible app uses
        // it: without the server the run still opens the web app, which stores the action as an
        // operation on the phone and syncs it later (#2795).
        val store = ShellStore.open(File(applicationContext.filesDir, "shell-cache"), origin)
        val fromCopy = AtomicBoolean(false)
        val answered = AtomicBoolean(false)
        var result: String? = null
        var heard = false
        var loadFailed = false
        withContext(Dispatchers.Main) {
            if (binding != null && (prefs.server != origin || !prefs.isWidgetBinding(binding))) return@withContext
            val web = WebView(applicationContext)
            val timer = Handler(Looper.getMainLooper())
            val done = CompletableDeferred<Unit>()
            val url = origin + path
            var worker: ServiceWorkerController? = null
            fun openCopy() {
                if (done.isCompleted || !fromCopy.compareAndSet(false, true)) return
                if (widgetRun && ShellCache.serviceWorkerOrigin(origin)) {
                    worker = ServiceWorkerController.getInstance()
                    worker.setServiceWorkerClient(WidgetShellCopy(origin, url, store))
                }
                web.stopLoading()
                web.loadUrl(ShellCache.copyUrl(url, origin, store.paths()))
            }
            fun failed() {
                loadFailed = true
                if (binding != null) done.complete(Unit)
            }
            fun unreachable() {
                if (!syncOnly && !fromCopy.get() && store.hasShell()) timer.post { openCopy() }
                else failed()
            }
            web.settings.javaScriptEnabled = true
            web.settings.domStorageEnabled = true
            web.webViewClient = object : WebViewClient() {
                // The hidden run never leaves the server's origin and never opens anything: when a
                // login wall's session has expired, its redirect is dropped and the run ends quietly
                // (the next time the app is opened, the wall asks in the app).
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                    !SignInFlow.hiddenRunStays(request.url.toString(), origin)

                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    if (SignInFlow.originOf(request.url.toString()) != origin) return null
                    if (!request.isForMainFrame) answered.set(true)
                    return if (fromCopy.get()) ShellCopy.answer(store, request) else null
                }

                override fun onPageCommitVisible(view: WebView, url: String?) {
                    answered.set(true)
                    // WebView can commit its own error document with the requested URL and
                    // no onReceivedError when a service worker's fetch fails. It did not save a tick.
                    if (binding == null || done.isCompleted) return
                    val copy = fromCopy.get()
                    view.evaluateJavascript("location.protocol === 'chrome-error:'") { error ->
                        if (error == "true" && !done.isCompleted && copy == fromCopy.get()) unreachable()
                    }
                }

                override fun onPageFinished(view: WebView, url: String?) {
                    answered.set(true)
                }

                // #2183: the page itself did not load (no network, the server down or answering an error).
                // A network failure opens the copy once, when the phone has one.
                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    if (!request.isForMainFrame) return
                    if (ShellCache.networkError(error.errorCode)) unreachable() else failed()
                }

                override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
                    if (request.isForMainFrame) failed()
                }

                // The certificate chosen in the app for the server (android-client-certificates D2); a run never asks.
                override fun onReceivedClientCertRequest(view: WebView, request: ClientCertRequest) {
                    ClientCerts.answer(applicationContext, null, request)
                }
            }
            try {
                Bridge(applicationContext, origin, null, binding) { r ->
                    result = r
                    heard = true
                    done.complete(Unit)
                }.install(web)
                web.loadUrl(url)
                timer.postDelayed({
                    if (!answered.get() && !fromCopy.get() && (binding != null || store.hasShell())) unreachable()
                }, COPY_DEADLINE_MS)
                awaitBackgroundDone(done, LIMIT_MS)
                if (binding != null && !heard && !answered.get()) loadFailed = true
            } finally {
                done.cancel()
                timer.removeCallbacksAndMessages(null)
                worker?.setServiceWorkerClient(null)
                web.stopLoading()
                web.destroy()
            }
        }
        addFailed(addText, addId, QuickAddNotification.added(result))
        if (binding != null) {
            if (prefs.server != origin || !prefs.isWidgetBinding(binding)) return Result.success()
            if (widgetRun && !notStored(heard, loadFailed, result)) {
                prefs.finishWidgetBatch(binding, ticks)
                // An online page can also save the operation while the app's sync loop
                // is asleep. Only open "/" to send the outbox, never tick a second time.
                if (heard && (fromCopy.get() || runNeedsSync(result))) HiddenRun.syncWidgetChanges(applicationContext, binding)
            }
        } else if (path == "/" && heard && !fromCopy.get()) {
            // A successful scheduled refresh can also recover a batch that exhausted its retries.
            HiddenRun.resumeWidgets(applicationContext)
        }
        val again = if (binding != null) retriesWidget(heard, loadFailed, result, runAttemptCount) else retriesAction(path, heard, loadFailed, result, runAttemptCount)
        return if (again) Result.retry() else Result.success()
    }

    /** A reply the run did not save comes back as a notification that opens quick add with it (D4). */
    private fun addFailed(text: String?, id: String?, added: Set<String>) {
        if (text != null && id != null && id !in added) QuickAddNotification.failed(applicationContext, text, id)
    }

    /**
     * An expedited widget run on Android 11 and earlier runs as a foreground service, which needs
     * a notification: a silent one on a low "Syncing" channel, gone when the run ends. Android 12
     * and later run expedited work as a job and never ask for it.
     */
    override suspend fun getForegroundInfo(): ForegroundInfo {
        val nm = applicationContext.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(SYNC_CHANNEL, applicationContext.getString(R.string.channel_sync), NotificationManager.IMPORTANCE_MIN).apply { setShowBadge(false) })
        val n = NotificationCompat.Builder(applicationContext, SYNC_CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(applicationContext.getString(R.string.channel_sync))
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setSilent(true)
            .setOngoing(true)
            .build()
        return ForegroundInfo(SYNC_NOTIFICATION, n)
    }

    companion object {
        const val LIMIT_MS = 90_000L
        /** How long a run waits for the server's page before it opens the phone's copy (#2795). */
        const val COPY_DEADLINE_MS = 10_000L
        /** Runs of one notification action at most, the first included (#2183). */
        const val ACTION_ATTEMPTS = 5
        const val WIDGET_RUN = "widget"
        const val WIDGET_BINDING = "widgetBinding"
        const val WIDGET_SYNC_AT = "widgetSyncAt"
        const val RECONNECT_MS = 8_000L
        const val QUICK_ADD_TEXT = "quickAddText"
        const val QUICK_ADD_ID = "quickAddId"
        private const val SYNC_CHANNEL = "sync"
        private const val SYNC_NOTIFICATION = 7301
    }
}

/** Waits for the web app's `backgroundDone()`, at most [limitMs]: true when it came, false at the limit. */
internal suspend fun awaitBackgroundDone(done: Deferred<Unit>, limitMs: Long): Boolean =
    withTimeoutOrNull(limitMs) { done.await() } != null

/** A clock change must not postpone a widget sync. */
internal fun widgetSyncDelay(at: Long, now: Long): Long = (at - now).coerceIn(0L, HiddenRunWorker.RECONNECT_MS)

/**
 * #2183: whether a notification action's run ([path], as ReminderSchedule.actionPath writes it)
 * is run again: its `backgroundDone` [result] says `failed`, or the web app was not [heard]
 * because its page did not load ([loadFailed]), and fewer than [HiddenRunWorker.ACTION_ATTEMPTS]
 * runs were made ([attempt] counts from 0). A page that loaded and was not heard (an older web
 * app, which applies the action without saying so) is not run again.
 */
internal fun retriesAction(path: String, heard: Boolean, loadFailed: Boolean, result: String?, attempt: Int): Boolean =
    path.startsWith("/?reminder=") && notStored(heard, loadFailed, result) && attempt + 1 < HiddenRunWorker.ACTION_ATTEMPTS

/** #2795: a widget run whose ticks were not stored leaves them in the queue and runs again. */
internal fun retriesWidget(heard: Boolean, loadFailed: Boolean, result: String?, attempt: Int): Boolean =
    notStored(heard, loadFailed, result) && attempt + 1 < HiddenRunWorker.ACTION_ATTEMPTS

/** The run's action was not stored: the web app said so, or its page did not load and it was not heard. */
internal fun notStored(heard: Boolean, loadFailed: Boolean, result: String?): Boolean = runFailed(result) || (!heard && loadFailed)

/** The `failed` of a run's `backgroundDone(json)`; false for none, an older web app or malformed JSON. */
internal fun runFailed(json: String?): Boolean = resultFlag(json, "failed")

/** Optional Android widget acknowledgement. Old clients simply omit it. */
internal fun runNeedsSync(json: String?): Boolean = resultFlag(json, "pendingSync")

private fun resultFlag(json: String?, key: String): Boolean = try {
    JSONObject(json ?: return false).optBoolean(key, false)
} catch (e: Exception) {
    false
}

object HiddenRun {
    private const val PERIODIC = "refresh"
    private const val PUSHED = "pushed"
    private const val WIDGET = "widget"

    fun schedulePeriodic(context: Context) {
        if (Prefs(context).server == null) return
        val req = PeriodicWorkRequestBuilder<HiddenRunWorker>(1, TimeUnit.HOURS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.KEEP, req)
    }

    /** A notification action: applied locally at once and synced when there is a network; run again when it was not stored (#2183). */
    fun enqueueOnce(context: Context, path: String) {
        // Five runs over about a quarter of an hour (#2183).
        val req = OneTimeWorkRequestBuilder<HiddenRunWorker>().setInputData(workDataOf("path" to path))
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES)
            .build()
        WorkManager.getInstance(context).enqueue(req)
    }

    /**
     * A reply in the quick-add notification (android-quick-add-notification D4): expedited when
     * the system allows, like a widget tick. The id goes with the text, so a run WorkManager
     * repeats after the process died finds the task it created and adds nothing twice.
     */
    fun enqueueQuickAdd(context: Context, text: String, id: String) {
        val req = OneTimeWorkRequestBuilder<HiddenRunWorker>()
            .setInputData(workDataOf(HiddenRunWorker.QUICK_ADD_TEXT to text, HiddenRunWorker.QUICK_ADD_ID to id))
            .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
            .build()
        WorkManager.getInstance(context).enqueue(req)
    }

    /**
     * A tap on the Today widget's completion circle (android-widget-list D2): a run that completes
     * one batch of ticks queued when it starts, so quick ticks share one
     * web view; appended to one chain, so a tick made while a run is going gets the next run, and
     * each id is sent once. Expedited when the system allows, else as soon as it can. Like a
     * notification action, applied locally at once and synced when there is a network.
     */
    fun enqueueWidgetRun(context: Context, policy: ExistingWorkPolicy = ExistingWorkPolicy.APPEND_OR_REPLACE) {
        val prefs = Prefs(context)
        if (prefs.server == null) return
        val req = OneTimeWorkRequestBuilder<HiddenRunWorker>()
            .setInputData(workDataOf(HiddenRunWorker.WIDGET_RUN to true, HiddenRunWorker.WIDGET_BINDING to prefs.widgetBinding()))
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.SECONDS)
            .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(WIDGET, policy, req)
    }

    /** Retry an interrupted or exhausted batch on returning to the app, leaving an active run alone. */
    fun resumeWidgets(context: Context) {
        if (Prefs(context).hasWidgetQueue()) enqueueWidgetRun(context, ExistingWorkPolicy.KEEP)
    }

    fun syncWidgetChanges(context: Context, binding: String) {
        // A cold widget process may be frozen as soon as the tap finishes. Android batches
        // ordinary delayed jobs even after they are ready. Keep this user-initiated flush
        // expedited when permitted, constrained to a connection and shared by nearby taps.
        val req = OneTimeWorkRequestBuilder<HiddenRunWorker>()
            .setInputData(workDataOf(
                HiddenRunWorker.WIDGET_BINDING to binding,
                HiddenRunWorker.WIDGET_SYNC_AT to System.currentTimeMillis() + HiddenRunWorker.RECONNECT_MS,
            ))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 15, TimeUnit.SECONDS)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork("widget-sync", ExistingWorkPolicy.KEEP, req)
    }

    /**
     * After a pushed reminder or a changed push endpoint (shell-push D4): one run that syncs and
     * hands over the schedule, the widget and the endpoint. Several messages at once share it.
     */
    fun enqueueRefresh(context: Context) {
        if (Prefs(context).server == null) return
        val req = OneTimeWorkRequestBuilder<HiddenRunWorker>()
            .setInputData(workDataOf("path" to "/"))
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(PUSHED, ExistingWorkPolicy.KEEP, req)
    }

    fun cancel(context: Context) {
        WorkManager.getInstance(context).cancelAllWork()
    }
}
