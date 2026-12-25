package app.opentodo.surfaces.list

import android.os.SystemClock
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.opentodo.contract.ShellTaskIntent
import app.opentodo.kit.Gestures
import app.opentodo.kit.Kit
import app.opentodo.kit.Tokens
import app.opentodo.kit.rememberReducedMotion
import kotlinx.coroutines.launch

private val ENTER_EASE = CubicBezierEasing(0.18f, 0.9f, 0.22f, 1.0f)
private val EXIT_EASE = CubicBezierEasing(0.32f, 0.0f, 0.67f, 0.0f)
private val SNAP_SPRING = Tokens.Ease.SPRING.let { CubicBezierEasing(it.x1, it.y1, it.x2, it.y2) }
private const val ENTER_MS = 280
private const val EXIT_MS = 210

private enum class DisplaySubPicker { NONE, GROUPING, SORTING, DATE, PRIORITY }

private data class ParsedDisplayState(
    val layout: String = "list",
    val completed: Boolean = false,
    val group: String = "none",
    val sort: String = "position",
    val dir: String = "asc",
    val date: String = "all",
    val prio: String = "all",
)

private fun parseDisplayState(raw: String?, defaultGroup: String): ParsedDisplayState {
    if (raw.isNullOrBlank()) return ParsedDisplayState(group = defaultGroup)
    val map = HashMap<String, String>()
    for (part in raw.split(';')) {
        val idx = part.indexOf('=')
        if (idx > 0) map[part.substring(0, idx).trim()] = part.substring(idx + 1).trim()
    }
    return ParsedDisplayState(
        layout = map["layout"] ?: "list",
        completed = map["completed"] == "1",
        group = map["group"] ?: defaultGroup,
        sort = map["sort"] ?: "position",
        dir = map["dir"] ?: "asc",
        date = map["date"] ?: "all",
        prio = map["prio"] ?: "all",
    )
}

private fun viewKindOf(route: String?): String = when {
    route == null || route == "/today" -> "today"
    route == "/" -> "inbox"
    route == "/upcoming" -> "upcoming"
    route.startsWith("/project/") -> "project"
    route.startsWith("/label/") -> "label"
    else -> "inbox"
}

private fun groupOptionsFor(kind: String): List<Pair<String, String>> = when (kind) {
    "today" -> listOf("none" to "Default", "project" to "Project", "priority" to "Priority", "label" to "Label")
    "upcoming" -> emptyList()
    "inbox" -> listOf("section" to "Section", "none" to "None", "due" to "Due date", "priority" to "Priority", "label" to "Label")
    "project" -> listOf("section" to "Section", "none" to "None", "due" to "Due date", "priority" to "Priority", "label" to "Label")
    else -> listOf("none" to "None", "project" to "Project", "due" to "Due date", "priority" to "Priority")
}

private fun sortOptionsFor(kind: String): List<Pair<String, String>> = when (kind) {
    "today" -> listOf("position" to "Manual", "priority" to "Priority", "due" to "Due date", "title" to "Name")
    "upcoming" -> listOf("due" to "Due date", "priority" to "Priority", "title" to "Name")
    else -> listOf("position" to "Manual", "due" to "Due date", "priority" to "Priority", "title" to "Name", "created_at" to "Date added")
}

private val DATE_OPTIONS = listOf(
    "all" to "All",
    "today" to "Today",
    "overdue" to "Overdue",
    "next7" to "Next 7 days",
    "nodate" to "No date",
)

private val PRIO_OPTIONS = listOf(
    "all" to "All",
    "p1" to "Priority 1",
    "p2" to "Priority 2",
    "p3" to "Priority 3",
    "p4" to "Priority 4",
)

/**
 * Persistent animation host for [DisplayOptionsSheet]: keeps the sheet mounted during its
 * slide-down + scrim fade-out exit transition when [open] becomes false, and mounts nothing while idle.
 */
@Composable
internal fun DisplayOptionsSheetHost(
    surface: ListSurface,
    open: Boolean,
    onRequestClose: () -> Unit,
    onClosed: () -> Unit,
) {
    val reduced = rememberReducedMotion()
    var mounted by remember { mutableStateOf(open) }
    val enterProgress = remember { Animatable(if (open) 1f else 0f) }
    val dragOffsetDp = remember { Animatable(0f) }

    LaunchedEffect(open) {
        if (open) {
            val wasMounted = mounted
            mounted = true
            dragOffsetDp.snapTo(0f)
            if (reduced) {
                enterProgress.snapTo(1f)
            } else {
                if (!wasMounted) enterProgress.snapTo(0f)
                enterProgress.animateTo(1f, tween(ENTER_MS, easing = ENTER_EASE))
            }
        } else if (mounted) {
            if (reduced) {
                enterProgress.snapTo(0f)
            } else {
                enterProgress.animateTo(0f, tween(EXIT_MS, easing = EXIT_EASE))
            }
            dragOffsetDp.snapTo(0f)
            mounted = false
            onClosed()
        }
    }

    if (!open && !mounted) return

    DisplayOptionsSheet(
        surface = surface,
        open = open,
        progress = enterProgress.value,
        dragOffsetDp = dragOffsetDp,
        onDismiss = onRequestClose,
    )
}

/**
 * 1:1 Todoist Native Compose `Display` bottom sheet rendered directly over [ListScreen],
 * with smooth 120Hz slide-up/down, scrim fade, drag-to-dismiss, and shared-axis sub-picker transitions.
 */
@Composable
private fun DisplayOptionsSheet(
    surface: ListSurface,
    open: Boolean,
    progress: Float,
    dragOffsetDp: Animatable<Float, *>,
    onDismiss: () -> Unit,
) {
    val kit = Kit.current
    val dark = kit.dark
    val reduced = rememberReducedMotion()
    val density = LocalDensity.current
    val config = LocalConfiguration.current
    val scope = rememberCoroutineScope()
    var travel by remember { mutableFloatStateOf(0f) }
    var lastMove by remember { mutableLongStateOf(0L) }
    val fallbackHeightPx = with(density) { (config.screenHeightDp.dp * 0.94f).toPx() }
    var sheetHeightPx by remember { mutableFloatStateOf(fallbackHeightPx) }

    val effectiveRoute = surface.route ?: "/today"
    val kind = remember(effectiveRoute) { viewKindOf(effectiveRoute) }
    val isProject = kind == "project"
    val defaultGroup = if (kind == "inbox" || kind == "project") "section" else "none"
    val encoded = surface.view?.menu?.firstOrNull { it.id == "display" }?.task?.section
    var state by remember(effectiveRoute) { mutableStateOf(parseDisplayState(encoded, defaultGroup)) }
    LaunchedEffect(encoded) {
        if (!encoded.isNullOrBlank()) state = parseDisplayState(encoded, defaultGroup)
    }

    var picker by remember { mutableStateOf(DisplaySubPicker.NONE) }
    LaunchedEffect(open) {
        if (open) picker = DisplaySubPicker.NONE
    }
    DisposableEffect(surface, open, picker) {
        surface.menuBackIntercept = if (open && picker != DisplaySubPicker.NONE) {
            {
                picker = DisplaySubPicker.NONE
                true
            }
        } else null
        onDispose {
            if (surface.menuBackIntercept != null && !open) surface.menuBackIntercept = null
        }
    }

    fun sendPatch(patch: String) {
        surface.send(
            ShellTaskIntent(
                action = "display-set",
                ids = emptyList(),
                route = effectiveRoute,
                view = kind,
                section = patch,
            ),
        )
    }

    val sheetBg = if (dark) Color(0xFF202020) else Color(0xFFF9F7F4)
    val cardBg = if (dark) Color(0xFF282828) else Color(0xFFFFFFFF)
    val textStrong = if (dark) Color(0xFFF5F5F5) else Color(0xFF202020)
    val textMuted = if (dark) Color(0xFFA3A3A3) else Color(0xFF73726E)
    val iconMuted = if (dark) Color(0xFFB8B8B8) else Color(0xFF666666)
    val coral = if (dark) Color(0xFFE55B55) else Color(0xFFD1453B)
    val hairline = if (dark) Color(0xFF2F2F2F) else Color(0xFFECEAE6)
    val resetBg = if (dark) Color(0xFF2F2F2F) else Color(0xFFEFECE8)
    val handleColor = if (dark) Color(0xFF484848) else Color(0xFFD8D5D0)

    val groupChoices = remember(kind) { groupOptionsFor(kind) }
    val sortChoices = remember(kind) { sortOptionsFor(kind) }
    val groupLabel = if (groupChoices.isEmpty()) "Day" else (groupChoices.firstOrNull { it.first == state.group }?.second ?: state.group.replaceFirstChar { it.uppercase() })
    val sortLabel = sortChoices.firstOrNull { it.first == state.sort }?.second ?: if (state.sort == "position") "Manual" else state.sort
    val dateLabel = DATE_OPTIONS.firstOrNull { it.first == state.date }?.second ?: "All"
    val prioLabel = PRIO_OPTIONS.firstOrNull { it.first == state.prio }?.second ?: "All"

    val drag = Modifier.draggable(
        rememberDraggableState { delta ->
            if (!open) return@rememberDraggableState
            travel += with(density) { delta.toDp().value }
            lastMove = SystemClock.uptimeMillis()
            if (!reduced) scope.launch { dragOffsetDp.snapTo(Gestures.Sheet.offset(travel)) }
        },
        Orientation.Vertical,
        enabled = open,
        onDragStarted = { travel = 0f },
        onDragStopped = { velocity ->
            val speed = with(density) { velocity.toDp().value } / 1000f
            if (Gestures.Sheet.closes(travel, speed, SystemClock.uptimeMillis() - lastMove)) onDismiss()
            else dragOffsetDp.animateTo(0f, tween(Tokens.Duration.EMPHASIS, easing = SNAP_SPRING))
        },
    )

    val dragPx = with(density) { dragOffsetDp.value.dp.toPx() }.coerceAtLeast(0f)
    val dragFade = (1f - (dragPx / sheetHeightPx.coerceAtLeast(1f)) * 0.85f).coerceIn(0f, 1f)
    val scrimAlpha = (0.45f * progress * dragFade).coerceIn(0f, 0.45f)

    Box(Modifier.fillMaxSize()) {
        Box(
            Modifier.fillMaxSize()
                .graphicsLayer { alpha = scrimAlpha }
                .background(Color.Black)
                .clickable(remember { MutableInteractionSource() }, null, enabled = open, onClick = onDismiss),
        )
        Column(
            Modifier.align(Alignment.BottomCenter)
                .fillMaxWidth()
                .fillMaxHeight(0.94f)
                .onSizeChanged { if (it.height > 0) sheetHeightPx = it.height.toFloat() }
                .graphicsLayer {
                    translationY = (1f - progress) * sheetHeightPx + dragPx
                }
                .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
                .background(sheetBg)
                .clickable(remember { MutableInteractionSource() }, null, enabled = open) {}
                .navigationBarsPadding(),
        ) {
            // Drag handle + Animated Header
            Column(drag) {
                Box(Modifier.fillMaxWidth().padding(top = 10.dp, bottom = 4.dp), contentAlignment = Alignment.Center) {
                    Box(Modifier.width(36.dp).height(4.dp).background(handleColor, CircleShape))
                }
                Row(
                    Modifier.fillMaxWidth().padding(start = 20.dp, end = 14.dp, top = 4.dp, bottom = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    AnimatedContent(
                        targetState = picker,
                        transitionSpec = {
                            if (reduced) fadeIn(tween(0)) togetherWith fadeOut(tween(0))
                            else if (targetState != DisplaySubPicker.NONE) {
                                (fadeIn(tween(180)) + slideInHorizontally(tween(220, easing = ENTER_EASE)) { it / 4 }) togetherWith
                                    (fadeOut(tween(140)) + slideOutHorizontally(tween(180)) { -it / 5 })
                            } else {
                                (fadeIn(tween(180)) + slideInHorizontally(tween(220, easing = ENTER_EASE)) { -it / 5 }) togetherWith
                                    (fadeOut(tween(140)) + slideOutHorizontally(tween(180)) { it / 4 })
                            }
                        },
                        label = "display-header",
                    ) { currentPicker ->
                        if (currentPicker != DisplaySubPicker.NONE) {
                            Row(
                                Modifier.clip(RoundedCornerShape(8.dp))
                                    .clickable { picker = DisplaySubPicker.NONE }
                                    .padding(vertical = 4.dp, horizontal = 2.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                BackGlyph(textStrong)
                                BasicText(
                                    when (currentPicker) {
                                        DisplaySubPicker.GROUPING -> "Grouping"
                                        DisplaySubPicker.SORTING -> "Sorting"
                                        DisplaySubPicker.DATE -> "Date"
                                        DisplaySubPicker.PRIORITY -> "Priority"
                                        DisplaySubPicker.NONE -> "Display"
                                    },
                                    style = TextStyle(color = textStrong, fontSize = 19.sp, fontWeight = FontWeight.Bold),
                                )
                            }
                        } else {
                            BasicText(
                                "Display",
                                Modifier.padding(vertical = 4.dp).semantics { heading() },
                                style = TextStyle(color = textStrong, fontSize = 20.sp, fontWeight = FontWeight.Bold),
                            )
                        }
                    }
                    Box(
                        Modifier.size(38.dp).clip(CircleShape)
                            .clickable(role = Role.Button, enabled = open) {
                                onDismiss()
                                surface.open("/help")
                            }
                            .semantics { contentDescription = "Help" },
                        contentAlignment = Alignment.Center,
                    ) {
                        HelpCircleGlyph(iconMuted)
                    }
                }
            }

            // Animated Scrollable Sheet Body (shared-axis X slide between main Display and sub-pickers)
            AnimatedContent(
                targetState = picker,
                modifier = Modifier.weight(1f).fillMaxWidth(),
                transitionSpec = {
                    if (reduced) fadeIn(tween(0)) togetherWith fadeOut(tween(0))
                    else if (targetState != DisplaySubPicker.NONE) {
                        (fadeIn(tween(200)) + slideInHorizontally(tween(240, easing = ENTER_EASE)) { it / 4 }) togetherWith
                            (fadeOut(tween(150)) + slideOutHorizontally(tween(200)) { -it / 8 })
                    } else {
                        (fadeIn(tween(200)) + slideInHorizontally(tween(240, easing = ENTER_EASE)) { -it / 8 }) togetherWith
                            (fadeOut(tween(150)) + slideOutHorizontally(tween(200)) { it / 4 })
                    }
                },
                label = "display-body",
            ) { currentPicker ->
                Column(
                    Modifier.fillMaxSize()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 16.dp, vertical = 4.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    when (currentPicker) {
                        DisplaySubPicker.GROUPING -> {
                            OptionListCard(
                                options = groupChoices,
                                selected = state.group,
                                cardBg = cardBg,
                                textStrong = textStrong,
                                coral = coral,
                            ) { chosen ->
                                state = state.copy(group = chosen)
                                sendPatch("group=$chosen")
                                picker = DisplaySubPicker.NONE
                            }
                        }
                        DisplaySubPicker.SORTING -> {
                            OptionListCard(
                                options = sortChoices,
                                selected = state.sort,
                                cardBg = cardBg,
                                textStrong = textStrong,
                                coral = coral,
                            ) { chosen ->
                                val nextDir = if (chosen == "priority") "desc" else "asc"
                                state = state.copy(sort = chosen, dir = nextDir)
                                sendPatch("sort=$chosen;dir=$nextDir")
                                picker = DisplaySubPicker.NONE
                            }
                            if (state.sort != "position") {
                                val dirOptions = if (state.sort == "priority") {
                                    listOf("desc" to "Priority 1 → 4", "asc" to "Priority 4 → 1")
                                } else {
                                    listOf("asc" to "Ascending", "desc" to "Descending")
                                }
                                OptionListCard(
                                    options = dirOptions,
                                    selected = state.dir,
                                    cardBg = cardBg,
                                    textStrong = textStrong,
                                    coral = coral,
                                ) { dir ->
                                    state = state.copy(dir = dir)
                                    sendPatch("dir=$dir")
                                    picker = DisplaySubPicker.NONE
                                }
                            }
                        }
                        DisplaySubPicker.DATE -> {
                            OptionListCard(
                                options = DATE_OPTIONS,
                                selected = state.date,
                                cardBg = cardBg,
                                textStrong = textStrong,
                                coral = coral,
                            ) { chosen ->
                                state = state.copy(date = chosen)
                                sendPatch("date=$chosen")
                                picker = DisplaySubPicker.NONE
                            }
                        }
                        DisplaySubPicker.PRIORITY -> {
                            OptionListCard(
                                options = PRIO_OPTIONS,
                                selected = state.prio,
                                cardBg = cardBg,
                                textStrong = textStrong,
                                coral = coral,
                            ) { chosen ->
                                state = state.copy(prio = chosen)
                                sendPatch("prio=$chosen")
                                picker = DisplaySubPicker.NONE
                            }
                        }
                        DisplaySubPicker.NONE -> {
                            // 1. Layout section
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                BasicText(
                                    "Layout",
                                    Modifier.padding(horizontal = 4.dp),
                                    style = TextStyle(color = textStrong, fontSize = 14.5.sp, fontWeight = FontWeight.Bold),
                                )
                                Row(
                                    Modifier.fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(cardBg)
                                        .padding(horizontal = 16.dp, vertical = 14.dp),
                                    horizontalArrangement = Arrangement.SpaceEvenly,
                                ) {
                                    LayoutWireframeOption(
                                        kind = "list",
                                        label = "List",
                                        active = state.layout == "list",
                                        coral = coral,
                                        muted = textMuted,
                                        reduced = reduced,
                                        Modifier.weight(1f),
                                    ) {
                                        state = state.copy(layout = "list")
                                        if (isProject) {
                                            surface.send(ShellTaskIntent(action = "layout", ids = emptyList(), layout = "list", route = effectiveRoute))
                                        }
                                    }
                                    LayoutWireframeOption(
                                        kind = "board",
                                        label = "Board",
                                        active = state.layout == "board",
                                        coral = coral,
                                        muted = textMuted,
                                        reduced = reduced,
                                        Modifier.weight(1f),
                                    ) {
                                        if (isProject) {
                                            onDismiss()
                                            surface.send(ShellTaskIntent(action = "layout", ids = emptyList(), layout = "board", route = effectiveRoute))
                                        } else {
                                            val grp = if (kind == "today") "project" else "section"
                                            state = state.copy(group = grp)
                                            sendPatch("group=$grp")
                                            onDismiss()
                                        }
                                    }
                                    LayoutWireframeOption(
                                        kind = "calendar",
                                        label = "Calendar",
                                        active = state.layout == "calendar",
                                        coral = coral,
                                        muted = textMuted,
                                        reduced = reduced,
                                        Modifier.weight(1f),
                                    ) {
                                        onDismiss()
                                        if (isProject) {
                                            surface.send(ShellTaskIntent(action = "layout", ids = emptyList(), layout = "calendar", route = effectiveRoute))
                                        } else {
                                            val target = when (kind) {
                                                "today" -> "/day"
                                                "upcoming" -> "/week"
                                                else -> "/month"
                                            }
                                            surface.open(target)
                                        }
                                    }
                                }
                            }

                            // 2. Completed tasks switch card
                            if (kind == "inbox" || kind == "today" || isProject) {
                                Row(
                                    Modifier.fillMaxWidth()
                                        .heightIn(min = 56.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(cardBg)
                                        .clickable(
                                            interactionSource = remember { MutableInteractionSource() },
                                            indication = kit.ripple,
                                        ) {
                                            val next = !state.completed
                                            state = state.copy(completed = next)
                                            sendPatch("completed=${if (next) "1" else "0"}")
                                        }
                                        .padding(horizontal = 16.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                                    ) {
                                        CompletedCircleGlyph(iconMuted)
                                        BasicText(
                                            "Completed tasks",
                                            style = TextStyle(color = textStrong, fontSize = 15.5.sp, fontWeight = FontWeight.Medium),
                                        )
                                    }
                                    TodoistPillSwitch(checked = state.completed, coral = coral, dark = dark, reduced = reduced)
                                }
                            }

                            // 3. Sort section
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                BasicText(
                                    "Sort",
                                    Modifier.padding(horizontal = 4.dp),
                                    style = TextStyle(color = textStrong, fontSize = 14.5.sp, fontWeight = FontWeight.Bold),
                                )
                                Column(
                                    Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)),
                                    verticalArrangement = Arrangement.spacedBy(2.dp),
                                ) {
                                    if (groupChoices.isNotEmpty()) {
                                        DisplaySettingRow(
                                            title = "Grouping",
                                            value = groupLabel,
                                            cardBg = cardBg,
                                            textStrong = textStrong,
                                            textMuted = textMuted,
                                            icon = { GroupingGlyph(iconMuted) },
                                            onClick = { picker = DisplaySubPicker.GROUPING },
                                        )
                                    }
                                    DisplaySettingRow(
                                        title = "Sorting",
                                        value = sortLabel,
                                        cardBg = cardBg,
                                        textStrong = textStrong,
                                        textMuted = textMuted,
                                        icon = { SortingGlyph(iconMuted) },
                                        onClick = { picker = DisplaySubPicker.SORTING },
                                    )
                                }
                            }

                            // 4. Filter section
                            if (kind != "label") {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    BasicText(
                                        "Filter",
                                        Modifier.padding(horizontal = 4.dp),
                                        style = TextStyle(color = textStrong, fontSize = 14.5.sp, fontWeight = FontWeight.Bold),
                                    )
                                    Column(
                                        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)),
                                        verticalArrangement = Arrangement.spacedBy(2.dp),
                                    ) {
                                        DisplaySettingRow(
                                            title = "Date",
                                            value = dateLabel,
                                            cardBg = cardBg,
                                            textStrong = textStrong,
                                            textMuted = textMuted,
                                            icon = { DateFilterGlyph(iconMuted) },
                                            onClick = { picker = DisplaySubPicker.DATE },
                                        )
                                        DisplaySettingRow(
                                            title = "Priority",
                                            value = prioLabel,
                                            cardBg = cardBg,
                                            textStrong = textStrong,
                                            textMuted = textMuted,
                                            icon = { PriorityFlagGlyph(iconMuted) },
                                            onClick = { picker = DisplaySubPicker.PRIORITY },
                                        )
                                    }
                                }
                            }
                            Spacer(Modifier.height(8.dp))
                        }
                    }
                }
            }

            // Sticky Reset all + Done footer
            Box(Modifier.fillMaxWidth().height(1.dp).background(hairline))
            Row(
                Modifier.fillMaxWidth()
                    .background(sheetBg)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Box(
                    Modifier.heightIn(min = 40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(resetBg)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = kit.ripple,
                            enabled = open,
                            role = Role.Button,
                        ) {
                            state = ParsedDisplayState(group = defaultGroup)
                            sendPatch("reset=1")
                            picker = DisplaySubPicker.NONE
                        }
                        .padding(horizontal = 16.dp, vertical = 9.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    BasicText(
                        "Reset all",
                        style = TextStyle(color = coral, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold),
                    )
                }
                Box(
                    Modifier.heightIn(min = 40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xFFD1453B))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = kit.ripple,
                            enabled = open,
                            role = Role.Button,
                            onClick = onDismiss,
                        )
                        .padding(horizontal = 20.dp, vertical = 9.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    BasicText(
                        "Done",
                        style = TextStyle(color = Color.White, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold),
                    )
                }
            }
        }
    }
}

@Composable
private fun OptionListCard(
    options: List<Pair<String, String>>,
    selected: String,
    cardBg: Color,
    textStrong: Color,
    coral: Color,
    onSelect: (String) -> Unit,
) {
    val kit = Kit.current
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        for ((id, label) in options) {
            val active = id == selected
            Row(
                Modifier.fillMaxWidth()
                    .heightIn(min = 50.dp)
                    .background(cardBg)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = kit.ripple,
                    ) { onSelect(id) }
                    .padding(horizontal = 16.dp, vertical = 12.dp)
                    .semantics { role = Role.RadioButton; this.selected = active },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                BasicText(
                    label,
                    style = TextStyle(
                        color = if (active) coral else textStrong,
                        fontSize = 15.5.sp,
                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                    ),
                )
                if (active) CheckGlyph(coral)
            }
        }
    }
}

@Composable
private fun DisplaySettingRow(
    title: String,
    value: String,
    cardBg: Color,
    textStrong: Color,
    textMuted: Color,
    icon: @Composable () -> Unit,
    onClick: () -> Unit,
) {
    val kit = Kit.current
    Row(
        Modifier.fillMaxWidth()
            .heightIn(min = 58.dp)
            .background(cardBg)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = kit.ripple,
                role = Role.Button,
                onClick = onClick,
            )
            .padding(horizontal = 16.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        icon()
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            BasicText(title, style = TextStyle(color = textStrong, fontSize = 15.5.sp, fontWeight = FontWeight.Medium))
            BasicText(value, style = TextStyle(color = textMuted, fontSize = 13.5.sp))
        }
    }
}

@Composable
private fun TodoistPillSwitch(checked: Boolean, coral: Color, dark: Boolean, reduced: Boolean) {
    val targetBorder = if (checked) coral else if (dark) Color(0xFF8E8E8E) else Color(0xFF73726E)
    val targetBg = if (checked) coral else Color.Transparent
    val targetKnob = if (checked) Color.White else if (dark) Color(0xFF9E9E9E) else Color(0xFF605F5B)

    val borderColor by animateColorAsState(targetBorder, tween(if (reduced) 0 else 180), label = "sw-border")
    val bgColor by animateColorAsState(targetBg, tween(if (reduced) 0 else 180), label = "sw-bg")
    val knobColor by animateColorAsState(targetKnob, tween(if (reduced) 0 else 180), label = "sw-knob")
    val knobX by animateDpAsState(
        if (checked) 24.dp else 7.dp,
        if (reduced) tween(0) else spring(dampingRatio = 0.78f, stiffness = Spring.StiffnessMediumLow),
        label = "sw-x",
    )
    val knobSize by animateDpAsState(
        if (checked) 22.dp else 15.dp,
        if (reduced) tween(0) else spring(dampingRatio = 0.78f, stiffness = Spring.StiffnessMediumLow),
        label = "sw-size",
    )

    Box(
        Modifier.size(width = 52.dp, height = 32.dp)
            .clip(CircleShape)
            .background(bgColor)
            .border(2.dp, borderColor, CircleShape),
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            Modifier.offset(x = knobX)
                .size(knobSize)
                .background(knobColor, CircleShape),
        )
    }
}

@Composable
private fun LayoutWireframeOption(
    kind: String,
    label: String,
    active: Boolean,
    coral: Color,
    muted: Color,
    reduced: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val kit = Kit.current
    val stroke by animateColorAsState(if (active) coral else Color(0xFFB5B3AE), tween(if (reduced) 0 else 180), label = "wf-stroke")
    val radioBorder by animateColorAsState(if (active) coral else Color(0xFF73726E), tween(if (reduced) 0 else 180), label = "wf-radio")
    val dotScale by animateFloatAsState(
        if (active) 1f else 0f,
        if (reduced) tween(0) else spring(dampingRatio = 0.72f, stiffness = Spring.StiffnessMedium),
        label = "wf-dot",
    )
    Column(
        modifier.clip(RoundedCornerShape(10.dp))
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = kit.ripple,
                role = Role.RadioButton,
                onClick = onClick,
            )
            .semantics { this.selected = active }
            .padding(vertical = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Canvas(Modifier.size(width = 54.dp, height = 82.dp)) {
            val kx = size.width / 54f
            val ky = size.height / 82f
            if (dotScale > 0.01f) {
                drawRoundRect(
                    color = coral.copy(alpha = 0.08f * dotScale),
                    topLeft = Offset(3f * kx, 3f * ky),
                    size = Size(48f * kx, 76f * ky),
                    cornerRadius = CornerRadius(8f * kx, 8f * ky),
                )
            }
            drawRoundRect(
                color = stroke,
                topLeft = Offset(3f * kx, 3f * ky),
                size = Size(48f * kx, 76f * ky),
                cornerRadius = CornerRadius(8f * kx, 8f * ky),
                style = Stroke(width = 1.9f * kx),
            )
            drawRoundRect(
                color = stroke,
                topLeft = Offset(9f * kx, 10f * ky),
                size = Size(14f * kx, 3.2f * ky),
                cornerRadius = CornerRadius(1.6f * kx, 1.6f * ky),
            )
            when (kind) {
                "list" -> {
                    for (y in listOf(20f, 27f, 34f, 41f)) {
                        drawCircle(stroke, 1.6f * kx, Offset(11f * kx, y * ky))
                        drawRoundRect(
                            color = stroke,
                            topLeft = Offset(16f * kx, (y - 1.4f) * ky),
                            size = Size(26f * kx, 2.8f * ky),
                            cornerRadius = CornerRadius(1.4f * kx, 1.4f * ky),
                        )
                    }
                }
                "board" -> {
                    val c1 = stroke.copy(alpha = 0.65f)
                    val c2 = stroke.copy(alpha = 0.45f)
                    drawRoundRect(c1, Offset(9f * kx, 18f * ky), Size(24f * kx, 8f * ky), CornerRadius(2.5f * kx, 2.5f * ky))
                    drawRoundRect(c1, Offset(9f * kx, 29f * ky), Size(24f * kx, 11f * ky), CornerRadius(2.5f * kx, 2.5f * ky))
                    drawRoundRect(c1, Offset(9f * kx, 43f * ky), Size(24f * kx, 8f * ky), CornerRadius(2.5f * kx, 2.5f * ky))
                    drawRoundRect(c2, Offset(36f * kx, 18f * ky), Size(11f * kx, 11f * ky), CornerRadius(2.5f * kx, 2.5f * ky))
                    drawRoundRect(c2, Offset(36f * kx, 32f * ky), Size(11f * kx, 8f * ky), CornerRadius(2.5f * kx, 2.5f * ky))
                    for (x in listOf(23f, 27f, 31f)) drawCircle(stroke, 1.3f * kx, Offset(x * kx, 70f * ky))
                }
                "calendar" -> {
                    for (x in listOf(11f, 18f, 25f, 32f, 39f)) drawCircle(stroke, 1.7f * kx, Offset(x * kx, 20f * ky))
                    for (y in listOf(28f, 35f, 42f, 49f)) {
                        drawRoundRect(
                            color = stroke.copy(alpha = 0.7f),
                            topLeft = Offset(9f * kx, y * ky),
                            size = Size(32f * kx, 2.8f * ky),
                            cornerRadius = CornerRadius(1.4f * kx, 1.4f * ky),
                        )
                    }
                }
            }
        }
        BasicText(
            label,
            style = TextStyle(color = if (active) coral else muted, fontSize = 13.sp, fontWeight = FontWeight.Medium),
        )
        Box(
            Modifier.size(22.dp).border(2.dp, radioBorder, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            if (dotScale > 0.01f) {
                Box(
                    Modifier.size(11.dp)
                        .graphicsLayer { scaleX = dotScale; scaleY = dotScale }
                        .background(coral, CircleShape),
                )
            }
        }
    }
}

@Composable
private fun HelpCircleGlyph(color: Color) {
    Canvas(Modifier.size(24.dp)) {
        val k = size.minDimension / 24f
        val st = Stroke(width = 1.85f * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawCircle(color, 9.8f * k, Offset(12f * k, 12f * k), style = st)
        val p = Path().apply {
            moveTo(9.4f * k, 9.2f * k)
            cubicTo(9.8f * k, 7.2f * k, 14.3f * k, 7.2f * k, 14.5f * k, 9.9f * k)
            cubicTo(14.6f * k, 11.7f * k, 12f * k, 12.1f * k, 12f * k, 13.8f * k)
        }
        drawPath(p, color, style = st)
        drawCircle(color, 1.0f * k, Offset(12f * k, 17.2f * k))
    }
}

@Composable
private fun CompletedCircleGlyph(color: Color) {
    Canvas(Modifier.size(24.dp)) {
        val k = size.minDimension / 24f
        val st = Stroke(width = 1.85f * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawCircle(color, 9.8f * k, Offset(12f * k, 12f * k), style = st)
        val p = Path().apply {
            moveTo(8.2f * k, 12.2f * k)
            lineTo(10.7f * k, 14.7f * k)
            lineTo(15.8f * k, 9.5f * k)
        }
        drawPath(p, color, style = st)
    }
}

@Composable
private fun GroupingGlyph(color: Color) {
    Canvas(Modifier.size(24.dp)) {
        val k = size.minDimension / 24f
        val st = Stroke(width = 1.85f * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawRoundRect(color, Offset(2.8f * k, 6.8f * k), Size(13.2f * k, 13.2f * k), CornerRadius(3f * k, 3f * k), style = st)
        val p = Path().apply {
            moveTo(7.5f * k, 6.8f * k)
            lineTo(7.5f * k, 4.8f * k)
            cubicTo(7.5f * k, 3.6f * k, 8.3f * k, 3f * k, 9.3f * k, 3f * k)
            lineTo(19.2f * k, 3f * k)
            cubicTo(20.2f * k, 3f * k, 21f * k, 3.6f * k, 21f * k, 4.8f * k)
            lineTo(21f * k, 14.7f * k)
            cubicTo(21f * k, 15.8f * k, 20.2f * k, 16.5f * k, 19.2f * k, 16.5f * k)
            lineTo(16.2f * k, 16.5f * k)
        }
        drawPath(p, color, style = st)
    }
}

@Composable
private fun SortingGlyph(color: Color) {
    Canvas(Modifier.size(24.dp)) {
        val k = size.minDimension / 24f
        val st = Stroke(width = 1.85f * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawLine(color, Offset(7.2f * k, 4.5f * k), Offset(7.2f * k, 19.5f * k), 1.85f * k, StrokeCap.Round)
        val p1 = Path().apply {
            moveTo(3.2f * k, 15.5f * k)
            lineTo(7.2f * k, 19.5f * k)
            lineTo(11.2f * k, 15.5f * k)
        }
        drawPath(p1, color, style = st)
        drawLine(color, Offset(16.8f * k, 19.5f * k), Offset(16.8f * k, 4.5f * k), 1.85f * k, StrokeCap.Round)
        val p2 = Path().apply {
            moveTo(12.8f * k, 8.5f * k)
            lineTo(16.8f * k, 4.5f * k)
            lineTo(20.8f * k, 8.5f * k)
        }
        drawPath(p2, color, style = st)
    }
}

@Composable
private fun DateFilterGlyph(color: Color) {
    Canvas(Modifier.size(24.dp)) {
        val k = size.minDimension / 24f
        val st = Stroke(width = 1.85f * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawRoundRect(color, Offset(3f * k, 3.5f * k), Size(18f * k, 17.5f * k), CornerRadius(4f * k, 4f * k), style = st)
        drawCircle(color, 1.45f * k, Offset(8f * k, 15.5f * k))
    }
}

@Composable
private fun PriorityFlagGlyph(color: Color) {
    Canvas(Modifier.size(24.dp)) {
        val k = size.minDimension / 24f
        val st = Stroke(width = 1.85f * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawLine(color, Offset(4.8f * k, 3.5f * k), Offset(4.8f * k, 20.5f * k), 1.85f * k, StrokeCap.Round)
        val p = Path().apply {
            moveTo(4.8f * k, 4.5f * k)
            lineTo(18.5f * k, 4.5f * k)
            lineTo(15.8f * k, 9.1f * k)
            lineTo(18.5f * k, 13.8f * k)
            lineTo(4.8f * k, 13.8f * k)
        }
        drawPath(p, color, style = st)
    }
}

@Composable
private fun BackGlyph(color: Color) {
    Canvas(Modifier.size(22.dp)) {
        val k = size.minDimension / 24f
        val st = Stroke(width = 2.1f * k, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawLine(color, Offset(19f * k, 12f * k), Offset(5f * k, 12f * k), 2.1f * k, StrokeCap.Round)
        val p = Path().apply {
            moveTo(12f * k, 19f * k)
            lineTo(5f * k, 12f * k)
            lineTo(12f * k, 5f * k)
        }
        drawPath(p, color, style = st)
    }
}

@Composable
private fun CheckGlyph(color: Color) {
    Canvas(Modifier.size(18.dp)) {
        val k = size.minDimension / 24f
        val p = Path().apply {
            moveTo(20f * k, 6f * k)
            lineTo(9f * k, 17f * k)
            lineTo(4f * k, 12f * k)
        }
        drawPath(p, color, style = Stroke(width = 2.4f * k, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}
