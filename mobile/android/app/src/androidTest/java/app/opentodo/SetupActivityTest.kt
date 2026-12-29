package app.opentodo

import android.app.Activity
import android.content.Intent
import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.action.ViewActions.click
import androidx.test.espresso.action.ViewActions.closeSoftKeyboard
import androidx.test.espresso.action.ViewActions.replaceText
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.RootMatchers.isDialog
import androidx.test.espresso.matcher.ViewMatchers.isDisplayed
import androidx.test.espresso.matcher.ViewMatchers.withId
import androidx.test.espresso.matcher.ViewMatchers.withText
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import okhttp3.tls.HandshakeCertificates
import okhttp3.tls.HeldCertificate
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.net.ServerSocket

/** Task 4.2: the first-run screen against a real local server (native-shells "First run"). */
@RunWith(AndroidJUnit4::class)
class SetupActivityTest {
    private val servers = mutableListOf<FakeServer>()

    @Before fun setUp() = resetApp()

    @After fun tearDown() {
        servers.forEach { it.shutdown() }
        resetApp()
    }

    private fun type(address: String) {
        onView(withId(R.id.address)).perform(replaceText(address), closeSoftKeyboard())
        onView(withId(R.id.connect)).perform(click())
    }

    private fun waitForMessage(res: Int) {
        val text = context.getString(res)
        waitUntil("the message \"$text\"") {
            try { onView(withId(R.id.message)).check(matches(withText(text))); true } catch (e: Throwable) { false }
        }
    }

    @Test fun localHttpServerIsAcceptedAfterTheWarning() {
        val server = FakeServer().also { servers += it }
        val scenario = ActivityScenario.launchActivityForResult(SetupActivity::class.java)
        type(server.origin)
        // Plain http on this device: a warning first, the check only after "Connect anyway".
        onView(withId(R.id.message)).check(matches(withText(R.string.setup_insecure)))
        onView(withId(R.id.connect)).check(matches(withText(R.string.setup_connect_anyway))).perform(click())
        server.waitForPath("/api/v1/health")
        // Blocks until the screen closes.
        assertEquals(Activity.RESULT_OK, scenario.result.resultCode)
        assertEquals(server.origin, Prefs(context).server)
    }

    @Test fun changingServerOpensTheNewOriginWithItsOwnBridge() {
        val first = FakeServer().also { servers += it }
        val other = FakeServer().also { servers += it }
        Prefs(context).server = first.origin
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        fun page(server: FakeServer): WebView {
            waitUntil("the server's home page") { "/" in server.paths }
            lateinit var web: WebView
            waitUntil("the current main activity") {
                var found = false
                instrumentation.runOnMainSync {
                    ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED)
                        .filterIsInstance<MainActivity>().firstOrNull()?.let {
                            web = it.findViewById(R.id.web)
                            found = true
                        }
                }
                found
            }
            web.waitForJs("location.origin", "\"${server.origin}\"")
            web.waitForJs("typeof window.opentodoNative", "\"object\"")
            web.waitForJs("typeof window.opentodoShellChannel", "\"object\"")
            return web
        }
        fun changeTo(server: FakeServer): WebView {
            server.paths.clear()
            // The launcher shortcut, while the previous server already has a working bridge.
            context.startActivity(Intent(context, MainActivity::class.java)
                .setAction(MainActivity.ACTION_CHANGE_SERVER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            onView(withId(android.R.id.button1)).inRoot(isDialog()).perform(click())
            type(server.origin)
            onView(withId(R.id.connect)).perform(click())
            val web = page(server)
            assertEquals(server.origin, Prefs(context).server)
            instrumentation.runOnMainSync {
                assertEquals(false, (web.context as MainActivity).nativeFrame()!!.ui.shown)
            }
            return web
        }
        ActivityScenario.launch(MainActivity::class.java)
        val web = page(first)
        web.js("localStorage.setItem('beforeChange','yes')")
        web.js("""opentodoShellChannel.postMessage(JSON.stringify({v:2,id:'1',kind:'event',name:'ready'}))""")
        web.js("""opentodoShellChannel.postMessage(JSON.stringify({v:2,id:'2',kind:'event',name:'chrome',data:{shown:true,minimised:false,add:true}}))""")
        waitUntil("the old account's tab bar") { (web.context as MainActivity).nativeFrame()!!.ui.shown }
        changeTo(other)
        changeTo(first).waitForJs("localStorage.getItem('beforeChange')", "null")
        changeTo(first)
    }

    @Test fun publicHttpIsRefusedWithTheHttpsAlternative() {
        ActivityScenario.launch(SetupActivity::class.java)
        type("http://todo.example.com")
        onView(withId(R.id.message)).check(matches(withText(R.string.setup_needs_https)))
        onView(withId(R.id.alternative)).check(matches(isDisplayed())).check(matches(withText(context.getString(R.string.setup_try, "https://todo.example.com"))))
    }

    @Test fun invalidAddressIsRefused() {
        ActivityScenario.launch(SetupActivity::class.java)
        type("ftp://todo.example.com/path")
        onView(withId(R.id.message)).check(matches(withText(R.string.setup_refused)))
        assertNull(Prefs(context).server)
    }

    @Test fun serverThatIsNotOpenTodo() {
        val other = okhttp3.mockwebserver.MockWebServer().apply {
            dispatcher = object : okhttp3.mockwebserver.Dispatcher() {
                override fun dispatch(request: okhttp3.mockwebserver.RecordedRequest) = okhttp3.mockwebserver.MockResponse().setResponseCode(404)
            }
            start()
        }
        try {
            ActivityScenario.launch(SetupActivity::class.java)
            type(other.url("/").toString().removeSuffix("/"))
            onView(withId(R.id.connect)).perform(click())
            waitForMessage(R.string.setup_not_opentodo)
            assertNull(Prefs(context).server)
        } finally {
            other.shutdown()
        }
    }

    @Test fun nothingListening() {
        val port = ServerSocket(0).use { it.localPort }
        ActivityScenario.launch(SetupActivity::class.java)
        type("http://localhost:$port")
        onView(withId(R.id.connect)).perform(click())
        waitForMessage(R.string.setup_no_network)
        assertNull(Prefs(context).server)
    }

    @Test fun untrustedCertificate() {
        val cert = HeldCertificate.Builder().addSubjectAlternativeName("localhost").build()
        val server = FakeServer(HandshakeCertificates.Builder().heldCertificate(cert).build()).also { servers += it }
        ActivityScenario.launch(SetupActivity::class.java)
        type(server.origin)
        waitForMessage(R.string.setup_untrusted)
        assertNull(Prefs(context).server)
    }
}
