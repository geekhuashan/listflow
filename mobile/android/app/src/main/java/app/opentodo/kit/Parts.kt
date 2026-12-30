package app.opentodo.kit

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import app.opentodo.SurfaceChannel
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.sign

/** A text button of the kit: the label in the accent, the meta size, the press in the kit's ripple. */
@Composable
fun KitTextButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, role: String = "accent") {
    val kit = Kit.current
    BasicText(
        label,
        modifier
            .defaultMinSize(minHeight = Tokens.Size.HIT_TARGET.dp)
            .clip(RoundedCornerShape(Tokens.Radius.CONTROL.dp))
            .clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button, onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 12.dp),
        style = kit.text(Tokens.Type.META, role).copy(fontWeight = FontWeight.Medium),
    )
}

/**
 * The phone's group header (native-kit D4, `ListGroupHeader`): the label in the meta size, its
 * count in a pill, and an optional text action (for example Reschedule). A heading for screen readers.
 */
@Composable
fun SectionHeader(title: String, modifier: Modifier = Modifier, count: Int? = null, countLabel: String? = null, action: String? = null, onAction: () -> Unit = {}) {
    val kit = Kit.current
    Row(modifier.fillMaxWidth().heightIn(min = 36.dp).padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(Modifier.weight(1f).semantics(mergeDescendants = true) { heading() }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            BasicText(title, Modifier.weight(1f, fill = false), style = kit.text(Tokens.Type.META, "text").copy(fontWeight = FontWeight.Medium), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (count != null) {
                Box(
                    Modifier.heightIn(min = 18.dp).widthIn(min = 18.dp).background(kit.color("selected"), CircleShape).padding(horizontal = 6.dp)
                        .semantics { countLabel?.let { contentDescription = it } },
                    contentAlignment = Alignment.Center,
                ) { BasicText("$count", style = kit.text(Tokens.Type.HINT, "muted").copy(fontFeatureSettings = "tnum")) }
            }
        }
        if (action != null) KitTextButton(action, onAction)
    }
}

/** The phone's calm empty state (`EmptyState`): a title, an optional line and an optional text action. */
@Composable
fun EmptyState(title: String, modifier: Modifier = Modifier, detail: String? = null, action: String? = null, onAction: () -> Unit = {}) {
    val kit = Kit.current
    Column(modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        BasicText(title, Modifier.semantics { heading() }, style = kit.text(Tokens.Type.BODY, "text").copy(fontWeight = FontWeight.Medium, textAlign = TextAlign.Center))
        if (detail != null) BasicText(detail, Modifier.widthIn(max = 384.dp), style = kit.text(Tokens.Type.META, "muted").copy(textAlign = TextAlign.Center))
        if (action != null) KitTextButton(action, onAction)
    }
}

/** The Undo of a change (native-surfaces D3: undo is the engine's): the `undo` intent with the token the change's answer carried. */
object Undo {
    const val INTENT = "undo"

    fun args(token: String): JSONObject = JSONObject().put("token", token)

    /** Sends the `undo` intent through [channel]; [done] gets the web app's answer. */
    fun send(channel: SurfaceChannel, token: String, done: (SurfaceChannel.Answer) -> Unit = {}) = channel.intent(INTENT, args(token), done)

    /** A horizontal drag past this share of the toast's width dismisses it. */
    const val DISMISS_AT = 0.35f
}

private val TOAST_ENTER_EASING = CubicBezierEasing(0.18f, 0.9f, 0.22f, 1.0f)
private val TOAST_EXIT_EASING = CubicBezierEasing(0.32f, 0.0f, 0.67f, 0.0f)

private fun isPositiveToast(message: String): Boolean {
    val lower = message.lowercase()
    return lower.contains("complete") || lower.contains("added") || lower.contains("done") ||
        lower.contains("restored") || lower.contains("undone") ||
        message.contains("完成") || message.contains("已添加") || message.contains("已恢复")
}

/**
 * The undo message (`UndoToast`): Todoist-style high-contrast charcoal snackbar with smooth
 * slide-up enter, slide-down exit, horizontal swipe-to-dismiss, optional completion check badge,
 * and coral-salmon Undo action. Announced politely.
 */
@Composable
fun UndoToast(
    message: String,
    undoLabel: String,
    onUndo: () -> Unit,
    onGone: () -> Unit,
    modifier: Modifier = Modifier,
    durationMs: Long = 4000,
    closing: Boolean = false,
    onExited: () -> Unit = {},
    openLabel: String? = null,
    onOpen: () -> Unit = {},
) {
    val kit = Kit.current
    val reduced = rememberReducedMotion()
    val density = LocalDensity.current
    val staticPreview = durationMs >= Long.MAX_VALUE / 2
    val enter = remember { Animatable(if (reduced || staticPreview) 1f else 0f) }
    val offset = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()
    var width = 1f

    LaunchedEffect(closing) {
        if (staticPreview) return@LaunchedEffect
        if (closing) {
            if (reduced) enter.snapTo(0f) else enter.animateTo(0f, tween(170, easing = TOAST_EXIT_EASING))
            onExited()
        } else if (!reduced && enter.value < 1f) {
            enter.animateTo(1f, tween(220, easing = TOAST_ENTER_EASING))
        } else {
            enter.snapTo(1f)
        }
    }

    LaunchedEffect(message, closing) {
        if (!closing && !staticPreview) {
            delay(durationMs)
            onGone()
        }
    }

    val shape = RoundedCornerShape(12.dp)
    val bgColor = if (kit.dark) Color(0xFF353535) else Color(0xFF262626)
    val borderColor = if (kit.dark) Color(0xFF4C4C4C) else Color(0x1AFFFFFF)
    val textColor = Color(0xFFF5F5F5)
    val undoColor = Color(0xFFFF7A6E)
    val slidePx = with(density) { (if (closing) 10.dp else 18.dp).toPx() }
    val positive = remember(message) { isPositiveToast(message) }

    Row(
        modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .graphicsLayer {
                val swipeAlpha = 1f - (abs(offset.value) / size.width.coerceAtLeast(1f)).coerceIn(0f, 1f)
                translationX = offset.value
                translationY = (1f - enter.value) * slidePx
                alpha = enter.value * swipeAlpha
                width = size.width.coerceAtLeast(1f)
            }
            .then(
                if (!closing) {
                    Modifier.draggable(
                        rememberDraggableState { scope.launch { offset.snapTo(offset.value + it) } },
                        Orientation.Horizontal,
                        onDragStopped = {
                            if (abs(offset.value) > width * Undo.DISMISS_AT) {
                                val dir = if (offset.value >= 0f) 1f else -1f
                                offset.animateTo(dir * width, tween(150))
                                onGone()
                            } else {
                                offset.animateTo(0f, tween(180, easing = TOAST_ENTER_EASING))
                            }
                        },
                    )
                } else Modifier,
            )
            .shadow(10.dp, shape)
            .clip(shape)
            .background(bgColor, shape)
            .border(BorderStroke(0.75.dp, borderColor), shape)
            .padding(start = 14.dp, end = if (undoLabel.isNotEmpty()) 6.dp else 14.dp, top = 4.dp, bottom = 4.dp)
            .semantics { if (!closing) liveRegion = LiveRegionMode.Polite },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (positive) {
            Box(
                Modifier.size(20.dp).background(Color.White.copy(alpha = 0.14f), CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Canvas(Modifier.size(12.dp)) {
                    val p = Path().apply {
                        moveTo(size.width * 0.18f, size.height * 0.54f)
                        lineTo(size.width * 0.42f, size.height * 0.78f)
                        lineTo(size.width * 0.84f, size.height * 0.24f)
                    }
                    drawPath(
                        path = p,
                        color = textColor,
                        style = Stroke(width = 1.8.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round),
                    )
                }
            }
        }
        BasicText(
            message,
            Modifier.weight(1f).padding(vertical = 8.dp),
            style = kit.text(Tokens.Type.BODY, "text").copy(
                color = textColor,
                fontSize = 14.5.sp,
                fontWeight = FontWeight.Medium,
                lineHeight = 20.sp,
            ),
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        if (openLabel != null) {
            BasicText(openLabel, Modifier.defaultMinSize(minHeight = 44.dp)
                .clickable(remember { MutableInteractionSource() }, kit.ripple, enabled = !closing, role = Role.Button, onClick = onOpen)
                .padding(horizontal = 8.dp, vertical = 12.dp),
                style = kit.text(Tokens.Type.BODY).copy(color = undoColor, fontWeight = FontWeight.SemiBold))
        }
        if (undoLabel.isNotEmpty()) {
            Box(
                Modifier.defaultMinSize(minHeight = 40.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .then(
                        if (!closing) {
                            Modifier.clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button) {
                                onUndo()
                                onGone()
                            }
                        } else Modifier,
                    )
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                contentAlignment = Alignment.Center,
            ) {
                BasicText(
                    undoLabel,
                    style = TextStyle(
                        color = undoColor,
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.SemiBold,
                    ),
                    maxLines = 1,
                )
            }
        }
    }
}
