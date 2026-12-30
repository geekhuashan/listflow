package app.opentodo.surfaces.add

import android.os.SystemClock
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import app.opentodo.contract.ShellQuickAddChip
import app.opentodo.contract.ShellQuickAddOption
import app.opentodo.contract.ShellQuickAddSpan
import app.opentodo.contract.ShellQuickAddTool
import app.opentodo.contract.ShellQuickAddToolId
import app.opentodo.kit.Gestures
import app.opentodo.kit.Glyph
import app.opentodo.kit.GlyphIcon
import app.opentodo.kit.Kit
import app.opentodo.kit.Sheet
import app.opentodo.kit.Tokens
import app.opentodo.kit.UndoToast
import app.opentodo.kit.rememberReducedMotion
import kotlinx.coroutines.launch

private val SHEET_SPRING = Tokens.Ease.SPRING.let { CubicBezierEasing(it.x1, it.y1, it.x2, it.y2) }

/**
 * Todoist-style floating quick-add card:
 * - Floating 24 dp all-corners-rounded card inset 8 dp above the keyboard
 * - Subtle centered drag handle at top
 * - Large clean "Task name" input with coral-red cursor
 * - Single bottom action row: scrollable filled 8 dp chips ([+], [Today], [Priority], [Reminders], ...)
 *   on the left + pinned 40x40 dp coral-red squircle button on the right (Voice waveform when empty, Send arrow when typed)
 */
@Composable
fun QuickAddSheet(s: QuickAddSurface) {
    if (!s.shown) return
    val words by remember(s) { derivedStateOf { s.preview?.words } }
    val focus = remember { FocusRequester() }
    val imeUp = keyboardUp()
    var waited by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        kotlinx.coroutines.delay(KEYBOARD_WAIT_MS)
        waited = true
    }
    val shows = imeUp || waited
    val dialog = dialogWidth()

    val body: @Composable () -> Unit = {
        Column(Modifier.fillMaxWidth()) {
            s.toast?.let { t ->
                androidx.compose.runtime.key(t.serial) {
                    UndoToast(
                        t.message, if (t.undo == null) "" else words?.undo ?: "", onUndo = { s.undo(t) }, onGone = { s.toastGone(t) },
                        Modifier.padding(horizontal = 12.dp, vertical = 4.dp).widthIn(max = 480.dp),
                        openLabel = if (t.openTask == null) null else androidx.compose.ui.res.stringResource(app.opentodo.R.string.quick_added_open),
                        onOpen = { s.showAdded(t) },
                    )
                }
            }
            s.suggestions?.let { choices ->
                androidx.compose.runtime.key(choices.id) {
                    InlineChoices(choices) { s.chooseSuggestion(choices, it) }
                }
            }
            Field(s, words?.placeholder, focus)
            TodoistQuickAddActionRow(s)
        }
    }

    if (dialog != null) {
        Sheet(onDismiss = { s.close() }, Modifier.graphicsLayer { alpha = if (shows) 1f else 0f }, dialogWidth = dialog) {
            body()
        }
    } else {
        FloatingQuickAddCard(
            onDismiss = { s.close() },
            modifier = Modifier.graphicsLayer { alpha = if (shows) 1f else 0f },
            content = body,
        )
    }

    s.tool?.let { t -> ToolSheet(t, onDismiss = s::closeTool, onPick = s::pick) }
}

@Composable
private fun FloatingQuickAddCard(
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    val kit = Kit.current
    val reduced = rememberReducedMotion()
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()
    val offset = remember { Animatable(0f) }
    val enter = remember { Animatable(if (reduced) 1f else 0f) }
    LaunchedEffect(Unit) {
        if (!reduced) enter.animateTo(1f, tween(220, easing = CubicBezierEasing(0.18f, 0.9f, 0.22f, 1.0f)))
    }
    var travel by remember { mutableFloatStateOf(0f) }
    var lastMove by remember { mutableLongStateOf(0L) }
    val cardShape = RoundedCornerShape(24.dp)
    val cardBg = if (kit.dark) Color(0xFF282828) else Color(0xFFFFFFFF)
    val handleColor = if (kit.dark) Color(0xFF555555) else Color(0xFFD6D4D0)

    val drag = Modifier.draggable(
        rememberDraggableState { delta ->
            travel += with(density) { delta.toDp().value }
            lastMove = SystemClock.uptimeMillis()
            if (!reduced) scope.launch { offset.snapTo(Gestures.Sheet.offset(travel)) }
        },
        Orientation.Vertical,
        onDragStarted = { travel = 0f },
        onDragStopped = { velocity ->
            val speed = with(density) { velocity.toDp().value } / 1000f
            if (Gestures.Sheet.closes(travel, speed, SystemClock.uptimeMillis() - lastMove)) onDismiss()
            else offset.animateTo(0f, tween(Tokens.Duration.EMPHASIS, easing = SHEET_SPRING))
        },
    )

    Box(Modifier.fillMaxSize()) {
        Box(
            Modifier.fillMaxSize()
                .graphicsLayer { alpha = enter.value }
                .background(Color.Black.copy(alpha = if (kit.dark) 0.56f else 0.48f))
                .clickable(remember { MutableInteractionSource() }, null, onClick = onDismiss),
        )
        Column(
            modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .imePadding()
                .padding(horizontal = 8.dp, vertical = 8.dp)
                .fillMaxWidth()
                .graphicsLayer {
                    translationY = (1f - enter.value) * with(density) { 120.dp.toPx() } + with(density) { offset.value.dp.toPx() }
                    alpha = enter.value
                }
                .shadow(18.dp, cardShape)
                .clip(cardShape)
                .background(cardBg, cardShape)
                .pointerInput(Unit) { awaitEachGesture { awaitFirstDown(requireUnconsumed = false) } },
        ) {
            Box(
                drag.fillMaxWidth().padding(top = 10.dp, bottom = 6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Box(Modifier.width(34.dp).height(4.dp).background(handleColor, RoundedCornerShape(2.dp)))
            }
            content()
        }
    }
}

@Composable
private fun keyboardUp(): Boolean {
    val view = LocalView.current
    var up by remember(view) { mutableStateOf(imeVisible(view)) }
    DisposableEffect(view) {
        val listener = android.view.ViewTreeObserver.OnGlobalLayoutListener { up = imeVisible(view) }
        view.viewTreeObserver.addOnGlobalLayoutListener(listener)
        onDispose { view.viewTreeObserver.removeOnGlobalLayoutListener(listener) }
    }
    return up
}

private fun imeVisible(view: android.view.View): Boolean =
    ViewCompat.getRootWindowInsets(view)?.isVisible(WindowInsetsCompat.Type.ime()) == true

@Composable
private fun dialogWidth(): Int? =
    if (androidx.compose.ui.platform.LocalConfiguration.current.screenWidthDp >= app.opentodo.kit.DIALOG_FROM_DP) app.opentodo.kit.DIALOG_DP else null

@Composable
private fun Field(s: QuickAddSurface, placeholder: String?, focus: FocusRequester) {
    val kit = Kit.current
    val value = s.value
    val spans = s.spans
    val fallback = kit.color("accentSoft")
    val strength = if (kit.dark) Tint.DARK else Tint.LIGHT
    val tint = remember(spans, fallback, strength) { Tint(spans, fallback, strength) }
    val textStyle = kit.text(Tokens.Type.H2, "textStrong").copy(fontSize = 19.sp, lineHeight = 25.sp, fontWeight = FontWeight.Normal)
    val placeholderText = remember(placeholder) {
        val raw = placeholder?.trim().orEmpty()
        if (raw.isEmpty() || raw.startsWith("Add a task", ignoreCase = true)) "Task name"
        else if (raw.startsWith("添加")) "任务名称"
        else raw
    }
    val coralCursor = remember(kit.dark) { SolidColor(if (kit.dark) Color(0xFFE55B55) else Color(0xFFD63C2F)) }
    val options = remember { KeyboardOptions(capitalization = KeyboardCapitalization.Sentences, imeAction = ImeAction.Send) }
    val actions = remember(s) { KeyboardActions(onSend = { s.send() }) }
    val empty = value.text.isEmpty()
    val keyboard = LocalSoftwareKeyboardController.current
    val windowFocused = LocalWindowInfo.current.isWindowFocused
    LaunchedEffect(windowFocused) {
        if (windowFocused) {
            focus.requestFocus()
            keyboard?.show()
        }
    }
    Box(Modifier.fillMaxWidth().padding(start = 18.dp, end = 18.dp, top = 6.dp, bottom = 14.dp)) {
        if (empty) {
            BasicText(
                placeholderText,
                style = textStyle.copy(color = if (kit.dark) Color(0xFF8E8E8E) else Color(0xFF9A9A9A)),
            )
        }
        BasicTextField(
            value, s::edit,
            Modifier.fillMaxWidth().focusRequester(focus).testTag(FIELD)
                .onPreviewKeyEvent { e ->
                    val enter = e.key == Key.Enter || e.key == Key.NumPadEnter
                    if (enter && !e.isShiftPressed) { if (e.type == KeyEventType.KeyDown) s.send(); true } else false
                }
                .semantics { if (empty) contentDescription = placeholderText },
            textStyle = textStyle,
            cursorBrush = coralCursor,
            visualTransformation = tint,
            maxLines = 5,
            keyboardOptions = options,
            keyboardActions = actions,
        )
    }
}

private class Tint(private val spans: List<ShellQuickAddSpan>, private val fallback: Color, private val strength: Float) : VisualTransformation {
    override fun filter(text: AnnotatedString): TransformedText {
        val tinted = AnnotatedString.Builder(text).apply {
            for (sp in spans) {
                val a = sp.start.toInt()
                val b = sp.end.toInt()
                val color = sp.color?.let { hex -> parsed(hex)?.copy(alpha = strength) } ?: fallback
                if (a in 0 until b && b <= text.length) addStyle(SpanStyle(background = color), a, b)
            }
        }.toAnnotatedString()
        return TransformedText(tinted, OffsetMapping.Identity)
    }

    override fun equals(other: Any?) = other is Tint && other.spans == spans && other.fallback == fallback && other.strength == strength
    override fun hashCode() = (spans.hashCode() * 31 + fallback.hashCode()) * 31 + strength.hashCode()

    companion object {
        const val LIGHT = 0.16f
        const val DARK = 0.30f
        private fun parsed(hex: String): Color? = try { Color(android.graphics.Color.parseColor(hex)) } catch (e: IllegalArgumentException) { null }
    }
}

/**
 * Single bottom row matching Todoist mobile Quick Add:
 * - Left horizontally scrollable row of soft-filled rounded-rect chips ([+], [Today/Date], [Priority], [Reminders], [Project], [Label])
 * - Right pinned 40x40 dp coral-red squircle button (Voice waveform when empty, Send arrow when text entered)
 */
@Composable
private fun TodoistQuickAddActionRow(s: QuickAddSurface) {
    val kit = Kit.current
    val p = s.preview
    val tools = p?.tools.orEmpty()
    val chips = p?.chips.orEmpty()

    val chipBg = if (kit.dark) Color(0xFF353535) else Color(0xFFF4F3F1)
    val chipBorder = if (kit.dark) Color(0xFF444444) else Color(0xFFE8E6E2)
    val chipShape = RoundedCornerShape(8.dp)
    val neutralFg = if (kit.dark) Color(0xFFD6D6D6) else Color(0xFF424242)
    val todayGreen = if (kit.dark) Color(0xFF34D399) else Color(0xFF058527)
    val coralRed = if (kit.dark) Color(0xFFDE4C4A) else Color(0xFFD63C2F)

    val dueChip = chips.firstOrNull { it.kind == "due" || it.kind == "someday" || it.kind == "evening" || it.kind == "daypart" }
    val prioChip = chips.firstOrNull { it.kind == "priority" }
    val remChip = chips.firstOrNull { it.kind == "reminder" }
    val projChip = chips.firstOrNull { it.kind == "project" }
    val labelChips = chips.filter { it.kind == "label" || it.kind == "recurrence" }

    val dateTool = tools.firstOrNull { it.id == ShellQuickAddToolId.DATE }
    val prioTool = tools.firstOrNull { it.id == ShellQuickAddToolId.PRIORITY }
    val remTool = tools.firstOrNull { it.id == ShellQuickAddToolId.REMINDER }
    val projTool = tools.firstOrNull { it.id == ShellQuickAddToolId.PROJECT }
    val labelTool = tools.firstOrNull { it.id == ShellQuickAddToolId.LABEL }

    // The list's own date and project, where the line names none (native-quick-add-defaults).
    val dateGiven = p?.defaults?.firstOrNull { it.tool == ShellQuickAddToolId.DATE }
    val projGiven = p?.defaults?.firstOrNull { it.tool == ShellQuickAddToolId.PROJECT }
    val dateLabel = dueChip?.text ?: dateGiven?.label ?: dateTool?.label ?: "Date"
    val isTodayActive = dueChip != null || dateGiven != null
    val dateFg = if (isTodayActive) todayGreen else neutralFg

    Row(
        Modifier.fillMaxWidth().padding(start = 14.dp, end = 14.dp, top = 2.dp, bottom = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            Modifier.weight(1f).horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // [+] More / description chip (matches Todoist's leading [+] button)
            Box(
                Modifier.height(34.dp).width(36.dp)
                    .clip(chipShape)
                    .background(chipBg)
                    .border(0.5.dp, chipBorder, chipShape)
                    .clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button, onClick = s::more)
                    .semantics { contentDescription = p?.words?.more ?: "More options" },
                contentAlignment = Alignment.Center,
            ) {
                GlyphIcon(Glyph.PLUS, neutralFg, Modifier.size(16.dp))
            }

            // [Today / Date] chip
            if (dateTool != null || dueChip != null) {
                ActionChip(
                    label = dateLabel,
                    glyph = Glyph.DUE_DATE,
                    fg = dateFg,
                    bg = chipBg,
                    border = chipBorder,
                    bold = isTodayActive,
                    dismiss = dueChip?.let { c -> c.dismiss to { s.dismiss(c) } },
                    onClick = { if (dateTool != null) s.openTool(dateTool) else dueChip?.let { s.dismiss(it) } },
                )
            }

            // [Priority] chip
            if (prioTool != null || prioChip != null) {
                val prioColor = prioChip?.color?.let { runCatching { Color(android.graphics.Color.parseColor(it)) }.getOrNull() } ?: neutralFg
                ActionChip(
                    label = prioChip?.text ?: prioTool?.label ?: "Priority",
                    glyph = Glyph.FLAG,
                    fg = prioColor,
                    bg = chipBg,
                    border = chipBorder,
                    bold = prioChip != null,
                    dismiss = prioChip?.let { c -> c.dismiss to { s.dismiss(c) } },
                    onClick = { if (prioTool != null) s.openTool(prioTool) else prioChip?.let { s.dismiss(it) } },
                )
            }

            // [Reminders] chip
            if (remTool != null || remChip != null) {
                val remLabel = remChip?.text ?: remTool?.label?.let { if (it.equals("Reminder", ignoreCase = true)) "Reminders" else it } ?: "Reminders"
                ActionChip(
                    label = remLabel,
                    glyph = Glyph.BELL,
                    fg = if (remChip != null) coralRed else neutralFg,
                    bg = chipBg,
                    border = chipBorder,
                    bold = remChip != null,
                    dismiss = remChip?.let { c -> c.dismiss to { s.dismiss(c) } },
                    onClick = { if (remTool != null) s.openTool(remTool) else remChip?.let { s.dismiss(it) } },
                )
            }

            // [Project] chip
            if (projTool != null || projChip != null) {
                val projColor = (if (projChip != null) projChip.color else projGiven?.color)?.let { runCatching { Color(android.graphics.Color.parseColor(it)) }.getOrNull() } ?: neutralFg
                ActionChip(
                    label = projChip?.text ?: projGiven?.label ?: projTool?.label ?: "Project",
                    glyph = Glyph.FOLDER,
                    fg = projColor,
                    bg = chipBg,
                    border = chipBorder,
                    bold = projChip != null || projGiven != null,
                    dismiss = projChip?.let { c -> c.dismiss to { s.dismiss(c) } },
                    onClick = { if (projTool != null) s.openTool(projTool) else projChip?.let { s.dismiss(it) } },
                )
            }

            // [Labels] & extra chips
            for (lc in labelChips) {
                ActionChip(
                    label = lc.text,
                    glyph = CHIP_GLYPHS[lc.kind] ?: Glyph.TAG,
                    fg = coralRed,
                    bg = chipBg,
                    border = chipBorder,
                    bold = true,
                    dismiss = lc.dismiss to { s.dismiss(lc) },
                    onClick = { s.dismiss(lc) },
                )
            }
            if (labelTool != null) {
                ActionChip(
                    label = labelTool.label,
                    glyph = Glyph.TAG,
                    fg = neutralFg,
                    bg = chipBg,
                    border = chipBorder,
                    bold = false,
                    onClick = { s.openTool(labelTool) },
                )
            }
        }

        // Right pinned 40x40 dp coral-red squircle button:
        // Voice waveform when input is empty, Send arrow when input is ready to send.
        val canSend = s.canSend
        val buttonShape = RoundedCornerShape(12.dp)
        Box(
            Modifier.size(42.dp)
                .clip(buttonShape)
                .background(coralRed)
                .clickable(
                    remember { MutableInteractionSource() },
                    kit.ripple,
                    role = Role.Button,
                    onClick = { if (canSend) s.send() else s.ramble() },
                )
                .semantics {
                    contentDescription = if (canSend) (p?.words?.send ?: "Send") else "Voice to TodoList"
                }
                .testTag(SEND),
            contentAlignment = Alignment.Center,
        ) {
            GlyphIcon(
                if (canSend) Glyph.ARROW_UP else Glyph.AUDIO_LINES,
                Color.White,
                Modifier.size(20.dp),
            )
        }
    }
}

@Composable
private fun ActionChip(
    label: String,
    glyph: Glyph,
    fg: Color,
    bg: Color,
    border: Color,
    bold: Boolean,
    dismiss: Pair<String, () -> Unit>? = null,
    onClick: () -> Unit,
) {
    val kit = Kit.current
    val shape = RoundedCornerShape(8.dp)
    Row(
        Modifier.height(34.dp)
            .clip(shape)
            .background(bg)
            .border(0.5.dp, border, shape)
            .clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button, onClick = onClick)
            .semantics(mergeDescendants = true) {
                contentDescription = label
                if (dismiss != null) {
                    customActions = listOf(CustomAccessibilityAction(dismiss.first) { dismiss.second(); true })
                }
            }
            .padding(start = 10.dp, end = if (dismiss != null) 6.dp else 11.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        GlyphIcon(glyph, fg, Modifier.size(15.dp))
        BasicText(
            label,
            style = kit.text(Tokens.Type.BODY, "textStrong").copy(
                color = fg,
                fontSize = 13.5.sp,
                fontWeight = if (bold) FontWeight.SemiBold else FontWeight.Medium,
            ),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (dismiss != null) {
            Box(
                Modifier.size(20.dp).clip(CircleShape)
                    .clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button, onClick = dismiss.second),
                contentAlignment = Alignment.Center,
            ) {
                GlyphIcon(Glyph.X, fg.copy(alpha = 0.75f), Modifier.size(11.dp))
            }
        }
    }
}

/** Kept inside the same window so a choice never takes focus from the IME. */
@Composable
private fun InlineChoices(tool: ShellQuickAddTool, onPick: (ShellQuickAddOption) -> Unit) {
    val kit = Kit.current
    val glyph = when (tool.id) {
        ShellQuickAddToolId.PRIORITY -> Glyph.FLAG
        ShellQuickAddToolId.PROJECT -> Glyph.FOLDER
        else -> Glyph.TAG
    }
    val height = (androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp * 0.22f).dp
    LazyColumn(Modifier.fillMaxWidth().heightIn(max = minOf(184.dp, height))) {
        items(tool.options, key = { it.id }) { option ->
            Row(Modifier.fillMaxWidth().heightIn(min = 46.dp)
                .clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button) { onPick(option) }
                .padding(horizontal = 18.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                val tint = option.color?.let { runCatching { Color(android.graphics.Color.parseColor(it)) }.getOrNull() }
                GlyphIcon(glyph, tint ?: kit.color("muted"), Modifier.size(19.dp))
                Spacer(Modifier.width(14.dp))
                BasicText(option.label, style = kit.text(Tokens.Type.PROSE, "textStrong"), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
    }
}

@Composable
private fun ToolSheet(t: ShellQuickAddTool, onDismiss: () -> Unit, onPick: (ShellQuickAddOption) -> Unit) {
    val kit = Kit.current
    Sheet(onDismiss, dialogWidth = dialogWidth(), header = {
        BasicText(t.label, Modifier.padding(horizontal = 4.dp, vertical = 8.dp).semantics { heading() }, style = kit.text(Tokens.Type.TITLE, "textStrong"))
    }) {
        LazyColumn(Modifier.fillMaxWidth().heightIn(max = 420.dp).padding(bottom = 12.dp)) {
            items(t.options, key = { it.id }) { o ->
                Row(
                    Modifier.fillMaxWidth().heightIn(min = Tokens.Size.HIT_TARGET.dp)
                        .clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button) { onPick(o) }
                        .padding(horizontal = 20.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    if (t.id == ShellQuickAddToolId.PROJECT) {
                        BasicText("#", style = kit.text(Tokens.Type.PROSE, "muted").copy(color = o.color?.let { Color(android.graphics.Color.parseColor(it)) } ?: kit.color("muted"), fontWeight = FontWeight.Bold))
                    } else {
                        o.color?.let { hex -> Box(Modifier.size(10.dp).background(Color(android.graphics.Color.parseColor(hex)), CircleShape)) }
                    }
                    BasicText(o.label, style = kit.text(Tokens.Type.PROSE, "text").copy(fontWeight = FontWeight.Normal), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

private val CHIP_GLYPHS = mapOf(
    "due" to Glyph.DUE_DATE, "someday" to Glyph.CALENDAR, "evening" to Glyph.CALENDAR, "daypart" to Glyph.CALENDAR, "sector" to Glyph.CALENDAR,
    "priority" to Glyph.FLAG, "project" to Glyph.FOLDER, "label" to Glyph.TAG, "recurrence" to Glyph.REPEAT, "reminder" to Glyph.BELL,
)

const val KEYBOARD_WAIT_MS = 250L
const val FIELD = "quick-add-field"
const val SEND = "quick-add-send"
