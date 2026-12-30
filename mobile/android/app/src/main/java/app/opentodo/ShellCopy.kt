package app.opentodo

import android.webkit.ServiceWorkerClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

/** The phone's copy of the web app (ShellCache) answering the web view: the visible app's and the background run's. */
object ShellCopy {
    /** The copy's answer to a request of the server, or null for the network. */
    fun answer(store: ShellStore, request: WebResourceRequest): WebResourceResponse? {
        val path = request.url.path ?: return null
        return when (ShellCache.serve(request.method, path, store.paths())) {
            ShellCache.Serve.PASS -> null
            ShellCache.Serve.SHELL -> response(store, "index.html", document = true)
            ShellCache.Serve.FILE -> ShellCache.relative(path)?.let { response(store, it, document = false) }
        }
    }

    /** A saved copy of one file. A document (the app shell) also gets the page's content security policy. */
    private fun response(store: ShellStore, path: String, document: Boolean): WebResourceResponse? {
        val bytes = store.read(path) ?: return null
        val headers = HashMap<String, String>()
        headers["Cache-Control"] = "no-store"
        if (document) store.csp()?.replace("\n", " ")?.let { headers["Content-Security-Policy"] = it }
        return WebResourceResponse(ShellCache.mime(path), ShellCache.charset(path), 200, "OK", headers, ByteArrayInputStream(bytes))
    }
}

/**
 * A controlling service worker's fetch bypasses WebViewClient. While the widget is opening its
 * local copy, answer that fetch too. This hook is process-wide, so only the exact completion
 * URL and the server's precached assets qualify. No other pages, data or worker updates.
 */
internal class WidgetShellCopy(
    private val origin: String,
    private val url: String,
    private val store: ShellStore,
) : ServiceWorkerClient() {
    override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? {
        val target = request.url.toString()
        if (request.method != "GET" || SignInFlow.originOf(target) != origin) return null
        if (target != url) {
            val path = request.url.path ?: return null
            if (!path.startsWith("/assets/") || ShellCache.serve("GET", path, store.paths()) != ShellCache.Serve.FILE) return null
        }
        return ShellCopy.answer(store, request)
    }
}
