package app.opentodo.frame

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Calendar
import app.opentodo.R
import app.opentodo.contract.ShellTab
import app.opentodo.kit.Kit
import app.opentodo.kit.Tokens

/** What the frame's tab bar shows (native-chrome-android D4): set from the channel, read by [FrameTabBar]. */
@Stable
class FrameUi {
    /** The frame draws the chrome and the page wants its bar (`chrome.shown`). */
    var shown by mutableStateOf(false)
    var minimised by mutableStateOf(false)
    var add by mutableStateOf(false)
    /** True while a bottom undo snackbar occupies the slot above the tab bar; the + button steps aside. */
    var toastShown by mutableStateOf(false)
    var tabs by mutableStateOf(DEFAULT_TABS)
    var inbox by mutableLongStateOf(0L)
    var today by mutableLongStateOf(0L)
    /** The tab whose list is open, if any. */
    var current by mutableStateOf<ShellTab?>(null)
    /** The current mobile bar follows Todoist's default phone destinations. Search lives inside Browse. */
    var projects by mutableStateOf(true)
    var search by mutableStateOf(true)

    companion object {
        val DEFAULT_TABS = listOf(ShellTab.INBOX, ShellTab.TODAY, ShellTab.UPCOMING)

        /** The tab a route belongs to: the three lists by their addresses, and Projects with a project's page. */
        fun tabOf(route: String): ShellTab? = route.substringBefore('?').substringBefore('#').let { path ->
            when {
                path == "/" -> ShellTab.INBOX
                path == "/today" -> ShellTab.TODAY
                path == "/upcoming" -> ShellTab.UPCOMING
                path == "/projects" || path.startsWith("/project/") -> ShellTab.PROJECTS
                else -> null
            }
        }

        /** The count a tab shows: open tasks of the Inbox and Today, none on the tab that is open (its screen lists them). */
        fun countOf(tab: ShellTab, current: ShellTab?, inbox: Long, today: Long): Long =
            if (tab == current) 0L else when (tab) { ShellTab.INBOX -> inbox; ShellTab.TODAY -> today; else -> 0L }

        /** The current Listflow bar is fixed to Inbox, Today, Upcoming and Browse. */
        fun order(tabs: List<ShellTab>?, projects: Boolean = true, search: Boolean = true): List<ShellTab> {
            if (projects && search) return listOf(ShellTab.INBOX, ShellTab.TODAY, ShellTab.UPCOMING, ShellTab.PROJECTS)
            return (tabs?.filter { it != ShellTab.SEARCH && it != ShellTab.PROJECTS }?.distinct()?.takeIf { it.isNotEmpty() } ?: DEFAULT_TABS) +
                (if (projects) ShellTab.PROJECTS else ShellTab.SEARCH)
        }
    }
}

/** The bar's height (a 56 dp tab and its 4 dp padding each side) and the 8 dp it floats above the bottom: the page keeps this room. */
const val TAB_BAR_ROOM_DP = 72

/**
 * The four phone destinations share their actions with the web tab bar. Pressing
 * tints the icon. Only the current destination has a pill. The whole tab is a target.
 * The add button above the bar keeps its own feedback.
 */
@Composable
fun FrameTabBar(
    ui: FrameUi,
    reduceMotion: Boolean,
    onTap: (ShellTab) -> Unit,
    onHold: (ShellTab) -> Unit,
    onAdd: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (!ui.shown) return
    val kit = Kit.current
    val minimised = ui.minimised && !reduceMotion
    val barName = stringResource(R.string.frame_tabs)
    val tabs = FrameUi.order(ui.tabs, ui.projects, ui.search)
    val enterAlpha = remember { Animatable(if (reduceMotion) 1f else 0f) }
    LaunchedEffect(Unit) {
        if (!reduceMotion) enterAlpha.animateTo(1f, tween(160))
    }
    Column(
        modifier.fillMaxWidth().graphicsLayer { alpha = enterAlpha.value },
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        AnimatedVisibility(
            visible = ui.add && !minimised && !ui.toastShown,
            enter = if (reduceMotion) EnterTransition.None else (fadeIn(tween(180)) + scaleIn(initialScale = 0.82f, animationSpec = spring(dampingRatio = 0.76f, stiffness = 520f))),
            exit = if (reduceMotion) ExitTransition.None else (fadeOut(tween(130)) + scaleOut(targetScale = 0.82f, animationSpec = tween(130))),
        ) {
            Box(
                Modifier.padding(top = 6.dp, bottom = 10.dp),
                contentAlignment = Alignment.Center,
            ) {
                AddButton(onAdd)
            }
        }
        Column(
            Modifier.fillMaxWidth()
                .background(if (kit.dark) Color(0xFF252525) else Color(0xFFFFFFFF))
        ) {
            Box(Modifier.fillMaxWidth().height(0.5.dp).background(kit.color("borderSoft").copy(alpha = 0.7f)))
            Row(
                Modifier.fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 4.dp)
                    .semantics { paneTitle = barName; isTraversalGroup = true }
                    .testTag("frame-tab-bar"),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                for (tab in tabs) {
                    val active = tab == ui.current
                    // The current tab's screen lists its tasks: no count there.
                    val count = if (active) 0L else when (tab) { ShellTab.INBOX -> ui.inbox; ShellTab.TODAY -> ui.today; else -> 0L }
                    Tab(tab, active, count, minimised, reduceMotion, { onTap(tab) }, if (tab == ShellTab.INBOX || tab == ShellTab.TODAY) ({ onHold(tab) }) else null, Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun Tab(tab: ShellTab, active: Boolean, count: Long, minimised: Boolean, reduceMotion: Boolean, onTap: () -> Unit, onHold: (() -> Unit)?, modifier: Modifier) {
    val kit = Kit.current
    val haptic = LocalHapticFeedback.current
    val height by animateDpAsState(if (minimised) 40.dp else 56.dp, if (reduceMotion) snap() else tween(Tokens.Duration.UI), label = "tab")
    val label = stringResource(labelOf(tab))
    val name = if (count > 0) "$label, ${pluralStringResource(R.plurals.frame_tasks, count.toInt(), count.toInt())}" else label
    val interactions = remember { MutableInteractionSource() }
    val pressed by interactions.collectIsPressedAsState()
    val focused by interactions.collectIsFocusedAsState()
    val indicatorAlpha by animateFloatAsState(
        if (active) 1f else 0f,
        if (reduceMotion || !active) snap() else tween(Tokens.Duration.UI),
        label = "tab indicator",
    )
    Box(
        modifier.height(height)
            .combinedClickable(
                interactionSource = interactions,
                indication = null, // Tint the icon without drawing a ripple over its label.
                onClick = onTap,
                onLongClick = onHold?.let { hold -> { haptic.performHapticFeedback(HapticFeedbackType.LongPress); hold() } },
            )
            .testTag("frame-tab-${tab.wire}")
            .clearAndSetSemantics { contentDescription = name; role = Role.Tab; selected = active },
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically)) {
            val pillColor = if (kit.dark) Color(0xFF472525) else Color(0xFFFCEBE6)
            val activeAccent = if (kit.dark) Color(0xFFE55B55) else Color(0xFFD63C2F)
            val activeText = if (kit.dark) Color(0xFFE55B55) else Color(0xFFB83227)
            val inactiveColor = if (kit.dark) Color(0xFFA0A0A0) else Color(0xFF5C5C5C)
            val iconColor = if (active || pressed) activeAccent else inactiveColor
            Box(
                Modifier.size(width = 62.dp, height = 32.dp)
                    .clip(CircleShape)
                    .then(if (active) Modifier.background(pillColor.copy(alpha = indicatorAlpha)) else Modifier)
                    .then(if (focused) Modifier.border(2.dp, activeAccent, CircleShape) else Modifier),
                contentAlignment = Alignment.Center,
            ) {
                Box(contentAlignment = Alignment.Center) {
                    if (active && tab != ShellTab.SEARCH) {
                        ActiveTodoistTabGlyph(tab, fill = activeAccent, cutout = pillColor)
                    } else {
                        Image(painterResource(iconOf(tab)), null, Modifier.size(25.dp), colorFilter = ColorFilter.tint(iconColor))
                        if (tab == ShellTab.TODAY) {
                            val day = Calendar.getInstance().get(Calendar.DAY_OF_MONTH).toString()
                            BasicText(
                                text = day,
                                modifier = Modifier.offset(y = 2.3.dp),
                                style = TextStyle(color = iconColor, fontSize = 8.8.sp, fontWeight = FontWeight.Bold),
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
            if (!minimised) {
                BasicText(
                    text = label,
                    style = kit.text(Tokens.Type.HINT, if (active) "accent" else "muted").copy(
                        color = if (active) activeText else inactiveColor,
                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

/** Filled coral-red squircle active tab glyphs matching Todoist Android 1:1 (no notification dot). */
@Composable
private fun ActiveTodoistTabGlyph(tab: ShellTab, fill: Color, cutout: Color) {
    val day = remember { Calendar.getInstance().get(Calendar.DAY_OF_MONTH).toString() }
    Box(Modifier.size(25.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(25.dp)) {
            val k = size.minDimension / 24f
            drawRoundRect(
                color = fill,
                topLeft = Offset(3.5f * k, 3.5f * k),
                size = Size(17f * k, 17f * k),
                cornerRadius = CornerRadius(4.2f * k, 4.2f * k),
            )
            when (tab) {
                ShellTab.TODAY -> {
                    drawLine(
                        color = Color.White.copy(alpha = 0.35f),
                        start = Offset(3.5f * k, 7.6f * k),
                        end = Offset(20.5f * k, 7.6f * k),
                        strokeWidth = 1f * k,
                    )
                }
                ShellTab.INBOX -> {
                    val upper = Path().apply {
                        moveTo(5.3f * k, 5.3f * k)
                        lineTo(18.7f * k, 5.3f * k)
                        lineTo(18.7f * k, 13.2f * k)
                        lineTo(15.2f * k, 13.2f * k)
                        lineTo(13.8f * k, 15.2f * k)
                        lineTo(10.2f * k, 15.2f * k)
                        lineTo(8.8f * k, 13.2f * k)
                        lineTo(5.3f * k, 13.2f * k)
                        close()
                    }
                    drawPath(upper, color = cutout)
                }
                ShellTab.UPCOMING -> {
                    val dot = Size(1.9f * k, 1.9f * k)
                    val cr = CornerRadius(0.5f * k, 0.5f * k)
                    for (x in listOf(7f, 11.05f, 15.1f)) {
                        drawRoundRect(Color.White, Offset(x * k, 10.2f * k), dot, cr)
                    }
                    for (x in listOf(7f, 11.05f)) {
                        drawRoundRect(Color.White, Offset(x * k, 14.3f * k), dot, cr)
                    }
                }
                ShellTab.PROJECTS -> {
                    for (y in listOf(8.75f, 12f, 15.25f)) {
                        drawLine(
                            color = cutout,
                            start = Offset(7.6f * k, y * k),
                            end = Offset(16.4f * k, y * k),
                            strokeWidth = 1.75f * k,
                            cap = StrokeCap.Round,
                        )
                    }
                }
                ShellTab.SEARCH -> {}
            }
        }
        if (tab == ShellTab.TODAY) {
            BasicText(
                text = day,
                modifier = Modifier.offset(y = 2.3.dp),
                style = TextStyle(color = Color.White, fontSize = 9.4.sp, fontWeight = FontWeight.Bold),
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun AddButton(onAdd: () -> Unit) {
    val kit = Kit.current
    val label = stringResource(R.string.frame_add_task)
    val shape = RoundedCornerShape(16.dp)
    val fabRed = if (kit.dark) Color(0xFFDE4C4A) else Color(0xFFD63C2F)
    Box(
        Modifier.size(56.dp)
            .shadow(8.dp, shape)
            .clip(shape)
            .background(fabRed)
            .combinedClickable(interactionSource = remember { MutableInteractionSource() }, indication = kit.ripple, onClick = onAdd)
            .testTag("frame-add")
            .clearAndSetSemantics { contentDescription = label; role = Role.Button },
        contentAlignment = Alignment.Center,
    ) {
        Image(painterResource(R.drawable.ic_frame_add), null, Modifier.size(26.dp), colorFilter = ColorFilter.tint(Color.White))
    }
}

internal fun labelOf(tab: ShellTab): Int = when (tab) {
    ShellTab.INBOX -> R.string.frame_inbox
    ShellTab.TODAY -> R.string.widget_today
    ShellTab.UPCOMING -> R.string.frame_upcoming
    ShellTab.SEARCH -> R.string.frame_search
    ShellTab.PROJECTS -> R.string.frame_browse
}

internal fun iconOf(tab: ShellTab): Int = when (tab) {
    ShellTab.INBOX -> R.drawable.ic_frame_inbox
    ShellTab.TODAY -> R.drawable.ic_frame_today
    ShellTab.UPCOMING -> R.drawable.ic_frame_upcoming
    ShellTab.SEARCH -> R.drawable.ic_frame_search
    ShellTab.PROJECTS -> R.drawable.ic_frame_projects
}
