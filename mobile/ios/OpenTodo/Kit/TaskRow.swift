import Foundation

/// A fact on the row's second line: a time, a project, a date (`PhoneRowFact`). `tone` is
/// `danger` or `accent`; `mark` is the project's stored colour.
struct RowFact: Equatable {
    let id: String
    let text: String
    var tone: String?
    var mark: String?
}

/// An action the row offers to VoiceOver (and later to swipes and its menu): the web app's id and label.
struct RowAction: Equatable {
    let id: String
    let label: String
}

/// A task row as the web app hands it over (native-kit D4): its words, its check, its facts and
/// its accessible name all come from the view. The kit decides only how they look. The same as
/// the Android app's `RowModel`.
struct RowModel: Equatable, Identifiable {
    let id: String
    let title: String
    let priority: Int
    var done = false
    var facts: [RowFact] = []
    /// The name VoiceOver reads for the row, as the web app words it; the title when nil.
    var accessibleName: String?
    /// The check's action name ("Complete task", "Reopen task").
    let checkLabel: String
    var actions: [RowAction] = []
    /// The person may not change the task: the check is off.
    var readOnly = false
}

enum RowLook {
    /// The row shows at most this many facts (`MAX_ROW_FACTS`).
    static let maxFacts = 4

    static func facts(_ row: RowModel) -> [RowFact] { Array(row.facts.prefix(maxFacts)) }

    /// The title's role: faint and struck through when done, strong otherwise.
    static func titleRole(_ row: RowModel) -> String { row.done ? "faint" : "textStrong" }

    /// A fact's role by its tone.
    static func factRole(_ fact: RowFact) -> String {
        switch fact.tone {
        case "danger": return "danger"
        case "accent": return "accent"
        default: return "muted"
        }
    }

    /// The row's minimum height by density (phone-row-density): 48, or 44 in compact.
    static func minHeight(_ density: ShellDensity) -> Double {
        density == .compact ? Tokens.Size.phoneRowCompact : Tokens.Size.phoneRow
    }

    static func check(_ row: RowModel, pending: Bool = false) -> CheckState {
        pending ? .pending : row.done ? .done : .open
    }
}

#if canImport(UIKit)
import SwiftUI

/// The phone's task row (`PhoneRow`): the check in a 48 pt target, the title on up to two lines
/// and one quiet line of at most four facts. A tap opens the task; the press shows the `selected`
/// fill (inside a scroll view SwiftUI holds it back until the touch is not a scroll). VoiceOver
/// reads the web app's name and gets its actions.
struct TaskRow: View {
    let row: RowModel
    var pending = false
    /// Passed to the check (`PriorityCircle.settled`).
    var settled = 0
    let onCheck: (Check.Ask) -> Void
    let onOpen: () -> Void
    var onAction: (String) -> Void = { _ in }
    /// A control at the row's end (a parent's fold).
    var trailing: AnyView?
    @Environment(\.kit) private var kit

    var body: some View {
        let facts = RowLook.facts(row)
        let leftFacts = facts.filter { $0.id != "project" && $0.id != "inbox" }
        let rightFact = facts.first { $0.id == "project" || $0.id == "inbox" }
        HStack(alignment: facts.isEmpty ? .center : .top, spacing: 0) {
            PriorityCircle(priority: row.priority, state: RowLook.check(row, pending: pending), label: row.checkLabel, enabled: !row.readOnly, settled: settled, onAsk: onCheck)
                .padding(.top, facts.isEmpty ? 0 : 2)
            Button(action: onOpen) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(row.title).kitFont(Tokens.TypeScale.prose).foregroundColor(kit.color(RowLook.titleRole(row)))
                        .strikethrough(row.done).lineLimit(2).frame(maxWidth: .infinity, alignment: .leading)
                    if !facts.isEmpty {
                        HStack(spacing: 8) {
                            ForEach(leftFacts, id: \.id) { f in
                                HStack(spacing: 4) {
                                    if let mark = f.mark {
                                        Circle().fill(markColor(mark, kit: kit)).frame(width: 8, height: 8)
                                    } else if f.id == "due" {
                                        DueDateGlyph(color: kit.color(RowLook.factRole(f)))
                                    }
                                    Text(f.text).kitFont(Tokens.TypeScale.meta).foregroundColor(kit.color(RowLook.factRole(f))).lineLimit(1)
                                }
                                .layoutPriority(f.id == "labels" || leftFacts.count == 1 ? 0 : 1)
                            }
                            Spacer(minLength: 4)
                            if let rf = rightFact {
                                HStack(spacing: 4) {
                                    Text(rf.text).kitFont(Tokens.TypeScale.meta).foregroundColor(kit.color("muted")).lineLimit(1)
                                    if rf.id == "inbox" {
                                        Image(systemName: "tray").font(.system(size: 11, weight: .medium)).foregroundColor(kit.color("muted"))
                                    } else {
                                        Text("#").kitFont(Tokens.TypeScale.meta, weight: 700)
                                            .foregroundColor(rf.mark.map { markColor($0, kit: kit) } ?? kit.color("muted"))
                                    }
                                }
                            }
                        }
                    }
                }
                .padding(.vertical, 10).padding(.trailing, 14)
                .frame(maxHeight: .infinity)
                .contentShape(Rectangle())
            }
            .buttonStyle(RowPress(color: kit.color("selected")))
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(row.accessibleName ?? row.title)
            .accessibilityAddTraits(.isButton)
            .modifier(RowActions(actions: row.actions, onAction: onAction))
            if let trailing { trailing }
        }
        .frame(minHeight: RowLook.minHeight(kit.density))
        .fixedSize(horizontal: false, vertical: true)
    }
}

/// Todoist 12×12 inline due-date rounded square with single lower-left dot (`cx=8.2, cy=15.2` on 24×24 grid).
private struct DueDateGlyph: View {
    let color: Color

    var body: some View {
        Canvas { ctx, size in
            let k = min(size.width, size.height) / 24.0
            let rect = CGRect(x: 3.5 * k, y: 3.5 * k, width: 17.0 * k, height: 17.0 * k)
            ctx.stroke(Path(roundedRect: rect, cornerRadius: 4.0 * k), with: .color(color), lineWidth: 1.8 * k)
            let r = 1.55 * k
            let dot = CGRect(x: 8.2 * k - r, y: 15.2 * k - r, width: r * 2, height: r * 2)
            ctx.fill(Path(ellipseIn: dot), with: .color(color))
        }
        .frame(width: 12, height: 12)
        .accessibilityHidden(true)
    }
}

private func markColor(_ value: String, kit: KitValues) -> Color {
    if let rgba = KitTheme.rgba(value) { return Color(rgba: rgba) }
    return kit.color(value)
}

/// The `selected` fill while pressed.
private struct RowPress: ButtonStyle {
    let color: Color

    func makeBody(configuration: Configuration) -> some View {
        configuration.label.background(configuration.isPressed ? color : Color.clear)
    }
}

/// The row's actions as VoiceOver custom actions.
private struct RowActions: ViewModifier {
    let actions: [RowAction]
    let onAction: (String) -> Void

    func body(content: Content) -> some View {
        actions.reduce(AnyView(content)) { view, a in AnyView(view.accessibilityAction(named: Text(a.label)) { onAction(a.id) }) }
    }
}
#endif
