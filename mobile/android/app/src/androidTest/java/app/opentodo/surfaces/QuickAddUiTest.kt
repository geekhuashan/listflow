package app.opentodo.surfaces

import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.opentodo.SurfaceChannel
import app.opentodo.kit.KitTheme
import app.opentodo.kit.ProvideKit
import app.opentodo.kit.ThemeStore
import app.opentodo.surfaces.add.FIELD
import app.opentodo.surfaces.add.QuickAddSheet
import app.opentodo.surfaces.add.QuickAddSurface
import app.opentodo.surfaces.add.SEND
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The native quick-add sheet on a device (native-quick-add 2.1), over the fixtures the web app
 * writes (mobile/contract/fixtures/quick-add-*.json): the field has the focus, the chips carry
 * their dismiss, a tool's option goes in the line, and send sends the intent and empties the field.
 */
@RunWith(AndroidJUnit4::class)
class QuickAddUiTest {
    @get:Rule
    val compose = createComposeRule()

    private val theme = KitTheme(object : ThemeStore {
        override fun load(): String? = null
        override fun save(json: String) {}
    })
    private var n = 0
    private val sent = mutableListOf<JSONObject>()
    private val channel = SurfaceChannel { "m${++n}" }.apply { connect { sent += JSONObject(it) } }
    private fun data(name: String) = JSONObject(JSONObject(javaClass.classLoader!!.getResource("fixtures/$name")!!.readText()).getString("data"))
    private fun lastQuery() = sent.last { it.getString("kind") == "query" }
    private fun answer(id: String, data: JSONObject) =
        channel.receive(JSONObject().put("v", 2).put("id", id).put("kind", "answer").put("data", data).toString())

    private fun show(): QuickAddSurface {
        val s = QuickAddSurface().apply { attach(channel) }
        compose.setContent { ProvideKit(theme, systemDark = false) { QuickAddSheet(s) } }
        compose.runOnIdle { s.open("/") }
        compose.runOnIdle { answer(lastQuery().getString("id"), data("quick-add-plain.json")) }
        compose.waitForIdle()
        return s
    }

    @Test
    fun theFieldHasFocusAndAnEmptyLineOffersVoiceInsteadOfSending() {
        val s = show()
        compose.onNodeWithTag(FIELD).assertIsFocused()
        compose.onNodeWithText("Task name").assertIsDisplayed()
        compose.runOnIdle {
            // The preview query and the create intent share the name "quick-add".
            assertEquals("quick-add", lastQuery().getString("name"))
            assertFalse("An empty title must not be sendable", s.canSend)
            s.send()
            assertTrue("Sending a blank title dispatched an intent", sent.none { it.getString("kind") == "intent" })
        }
        // The dashed dates of a line without one (kept from TalkBack: the Date tool offers them).
        assertEquals(listOf("today", "tomorrow", "next-week"), s.preview!!.dates.map { it.id })
        compose.onNodeWithTag(SEND).assertIsEnabled().performClick()
        compose.runOnIdle {
            val voice = sent.single { it.optString("kind") == "intent" }
            assertEquals("shortcut", voice.getString("name"))
            assertEquals("voice.ramble", voice.getJSONObject("args").getString("id"))
        }
    }

    @Test
    fun chipsCarryTheirDismissAndAToolPutsItsTokenInTheLine() {
        val s = show()
        compose.onNodeWithTag(FIELD).performTextInput("Call Sam tomorrow 9 p1 #Home")
        compose.waitUntil(2_000) { lastQuery().getJSONObject("args").getString("text").endsWith("#Home") }
        compose.runOnIdle { answer(lastQuery().getString("id"), data("quick-add-en.json")) }
        compose.waitForIdle()
        // The selected project opens its picker. Its dismissal is a TalkBack
        // action on the same chip, even when it starts outside the viewport.
        val project = compose.onNodeWithContentDescription("Home").performScrollTo().assertIsDisplayed()
        val actions = project.fetchSemanticsNode().config[SemanticsActions.CustomActions]
        assertTrue(actions.any { it.label == "Keep “#Home” as text" })
        project.performClick()
        compose.onNodeWithText("Work").assertIsDisplayed().performClick()
        compose.waitForIdle()
        assertEquals("Call Sam tomorrow 9 p1 #Work", s.value.text)

        val date = compose.onNodeWithContentDescription("Oct 23").performScrollTo().assertIsDisplayed()
        val keep = date.fetchSemanticsNode().config[SemanticsActions.CustomActions]
            .single { it.label == "Keep “tomorrow” as text" }
        compose.runOnIdle { assertTrue(keep.action()) }
        compose.waitForIdle()
        val line = lastQuery().getJSONObject("args")
        assertEquals("Call Sam tomorrow 9 p1 #Work", line.getString("text"))
        val dismissed = line.getJSONArray("dismissed")
        assertEquals(1, dismissed.length())
        assertEquals(9, dismissed.getJSONObject(0).getInt("start"))
        assertEquals(17, dismissed.getJSONObject(0).getInt("end"))
    }

    @Test
    fun sendSendsTheIntentAndEmptiesTheField() {
        val s = show()
        compose.onNodeWithTag(FIELD).performTextInput("Buy stamps")
        compose.onNodeWithTag(SEND).assertIsEnabled().performClick()
        compose.waitForIdle()
        val add = sent.last { it.getString("kind") == "intent" }
        assertEquals("quick-add", add.getString("name"))
        assertEquals("Buy stamps", add.getJSONObject("args").getJSONObject("line").getString("text"))
        assertEquals("", s.value.text)
        compose.runOnIdle { answer(add.getString("id"), JSONObject().put("status", "applied").put("undo", "u1").put("message", "Added")) }
        compose.onNodeWithText("Added").assertIsDisplayed()
        compose.onNodeWithTag(FIELD).assertIsFocused()
    }
}
