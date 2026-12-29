package app.opentodo

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.opentodo.kit.Kit
import app.opentodo.kit.Tokens

enum class CollectionKind(val route: String, val title: Int) {
    PROJECT("project", R.string.widget_list_projects),
    LABEL("label", R.string.widget_list_labels),
    FILTER("view", R.string.widget_list_filters);

    fun path(id: String) = "/" + route + "/" + java.net.URLEncoder.encode(id, "UTF-8")
}

sealed interface WidgetSource {
    data object Inbox : WidgetSource
    data object Today : WidgetSource
    data object Upcoming : WidgetSource
    data class Collection(val id: String, val kind: CollectionKind) : WidgetSource
}

internal fun widgetSources(model: WidgetModel?, kind: CollectionKind): List<WidgetModel.Project> =
    if (model == null || model.locked) emptyList() else model.collections(kind).filter { it.name != null }

@Composable
internal fun WidgetListPicker(
    model: WidgetModel?,
    selected: WidgetSource?,
    onDismiss: () -> Unit,
    onPick: (WidgetSource) -> Unit,
) {
    val kit = Kit.current
    val sources = listOf(WidgetSource.Inbox, WidgetSource.Today, WidgetSource.Upcoming)
    Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.46f)).systemBarsPadding().padding(vertical = 16.dp),
        contentAlignment = Alignment.Center) {
        Box(Modifier.matchParentSize().clickable(remember { MutableInteractionSource() }, null, onClick = onDismiss))
        Column(Modifier.widthIn(max = 360.dp).fillMaxWidth(0.78f).clip(RoundedCornerShape(26.dp))
            .background(kit.color("raised")).padding(vertical = 8.dp)) {
            BasicText(stringResource(R.string.widget_list_pick),
                Modifier.padding(horizontal = 22.dp, vertical = 16.dp).semantics { heading() },
                style = kit.text(Tokens.Type.H3, "textStrong"))
            Column(Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState()).selectableGroup()) {
                for (source in sources) {
                    val label = when (source) {
                        WidgetSource.Inbox -> R.string.widget_inbox
                        WidgetSource.Upcoming -> R.string.widget_upcoming
                        else -> R.string.widget_today
                    }
                    Choice(stringResource(label), source == selected) { onPick(source) }
                }
                for (kind in CollectionKind.entries) {
                    val projects = widgetSources(model, kind)
                    if (projects.isEmpty()) continue
                    var expanded by rememberSaveable(kind) { mutableStateOf((selected as? WidgetSource.Collection)?.kind == kind) }
                    val angle by animateFloatAsState(if (expanded) 180f else 0f, label = kind.route)
                    val muted = kit.color("muted")
                    Row(Modifier.fillMaxWidth().clickable(remember { MutableInteractionSource() }, kit.ripple,
                        role = Role.Button) { expanded = !expanded }.padding(horizontal = 22.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f).padding(end = 12.dp)) {
                            BasicText(stringResource(kind.title), style = kit.text(Tokens.Type.PROSE, "textStrong"))
                            if (!expanded) BasicText(projects.joinToString(", ") { it.name.orEmpty() }, style = kit.text(Tokens.Type.META, "muted"),
                                maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        Canvas(Modifier.size(18.dp).rotate(angle)) {
                            val mid = Offset(center.x, size.height * .65f)
                            for (x in listOf(.2f, .8f)) drawLine(muted, Offset(size.width * x, size.height * .35f),
                                mid, strokeWidth = 1.7.dp.toPx(), cap = StrokeCap.Round)
                        }
                    }
                    AnimatedVisibility(expanded) {
                        Column {
                            for (item in projects) {
                                val source = WidgetSource.Collection(item.id, kind)
                                Choice(item.name.orEmpty(), source == selected, nested = true) { onPick(source) }
                            }
                        }
                    }
                }
            }
            BasicText(stringResource(android.R.string.cancel), Modifier.align(Alignment.End)
                .clickable(remember { MutableInteractionSource() }, kit.ripple, role = Role.Button, onClick = onDismiss)
                .padding(horizontal = 24.dp, vertical = 16.dp), style = kit.text(Tokens.Type.PROSE, "accent"))
        }
    }
}

@Composable
private fun Choice(name: String, checked: Boolean, nested: Boolean = false, onClick: () -> Unit) {
    val kit = Kit.current
    val tint = kit.color(if (checked) "accent" else "muted")
    Row(Modifier.fillMaxWidth().heightIn(min = 50.dp)
        .selectable(checked, remember { MutableInteractionSource() }, kit.ripple, role = Role.RadioButton, onClick = onClick)
        .padding(start = if (nested) 36.dp else 22.dp, end = 22.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically) {
        BasicText(name, Modifier.weight(1f).padding(end = 12.dp), style = kit.text(Tokens.Type.PROSE, "textStrong"),
            maxLines = 2, overflow = TextOverflow.Ellipsis)
        Canvas(Modifier.size(20.dp)) {
            drawCircle(tint, radius = 9.dp.toPx(), style = Stroke(1.8.dp.toPx()))
            if (checked) drawCircle(tint, radius = 5.dp.toPx())
        }
    }
}
