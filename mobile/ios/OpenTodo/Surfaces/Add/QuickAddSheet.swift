#if canImport(UIKit)
import SwiftUI
import UIKit

/// The native quick-add sheet (native-quick-add-ios D2, D3; the Android `QuickAddSheet`): the line
/// with its recognised words tinted, the chips with their ×, the misses, the dashed dates and
/// placeholders, the tool row and send. Every word, chip and option comes from the web app's preview.
struct QuickAddSheet: View {
    @ObservedObject var surface: QuickAddSurface
    @Environment(\.kit) private var kit

    var body: some View {
        if surface.shown {
            GeometryReader { g in
            ZStack(alignment: .bottom) {
                // From 600 pt a centred dialog 560 pt wide (native-tablet-ios D5); below, a sheet.
                Sheet(onDismiss: { surface.close() }, dialogWidth: Self.dialogWidth(g.size.width), header: { EmptyView() }) {
                    VStack(spacing: 0) {
                        if let t = surface.toast {
                            // Each add's toast has its own time: the same "Added" twice is two toasts.
                            UndoToast(message: t.message, undoLabel: surface.preview?.words.undo ?? "",
                                      onUndo: { surface.undo(t) }, onGone: { surface.toastGone(t) })
                                .id(t.serial)
                                .frame(maxWidth: 480)
                                .padding(.horizontal, 12).padding(.vertical, 4)
                        }
                        field
                        QuickAddTools(surface: surface)
                    }
                }
                if let t = surface.tool {
                    QuickAddToolSheet(tool: t, onDismiss: { surface.closeTool() }, onPick: { surface.pick($0) })
                }
            }
            }
        }
    }

    /// The dialog's width in a window `width` wide: 560 pt from 600 pt (D5), else the sheet.
    static func dialogWidth(_ width: CGFloat) -> Double? { width >= TabletLayout.from ? 560 : nil }

    private var field: some View {
        let raw = (surface.preview?.words.placeholder ?? "").trimmingCharacters(in: .whitespaces)
        let placeholder: String = {
            if raw.isEmpty || raw.lowercased().hasPrefix("add a task") { return "Task name" }
            if raw.hasPrefix("添加") { return "任务名称" }
            return raw
        }()
        return ZStack(alignment: .topLeading) {
            if surface.text.isEmpty {
                Text(placeholder).font(.system(size: 19)).foregroundColor(kit.color("faint"))
                    .accessibilityHidden(true)
            }
            TintField(surface: surface, text: surface.text, serial: surface.serial, spans: surface.spans,
                      placeholder: placeholder, kit: kit)
        }
        .padding(.horizontal, 18).padding(.top, 8).padding(.bottom, 14)
    }
}

/// The line in a `UITextView` (D2): SwiftUI's field cannot tint ranges of its text. The tint is
/// set on the text storage, so the caret and the keyboard's state stay as they are.
struct TintField: UIViewRepresentable {
    let surface: QuickAddSurface
    let text: String
    let serial: Int
    let spans: [ShellQuickAddSpan]
    let placeholder: String
    let kit: KitValues
    @Environment(\.dynamicTypeSize) private var typeSize

    /// The field grows to this many lines, then scrolls.
    static let maxLines: CGFloat = 6
    /// The soft step's strength over the canvas, light and dark (QuickAddTint's `--hue-soft`).
    static let light = 0.16
    static let dark = 0.30

    func makeCoordinator() -> Coordinator { Coordinator(surface) }

    func makeUIView(context: Context) -> UITextView {
        let v = UITextView()
        v.backgroundColor = .clear
        v.textContainerInset = .zero
        v.textContainer.lineFragmentPadding = 0
        v.isScrollEnabled = false
        v.returnKeyType = .send
        v.autocapitalizationType = .sentences
        v.enablesReturnKeyAutomatically = true
        v.delegate = context.coordinator
        v.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        v.text = text
        context.coordinator.serial = serial
        // The sheet rises with the keyboard: the field asks for it as it appears.
        DispatchQueue.main.async { v.becomeFirstResponder() }
        return v
    }

    func updateUIView(_ v: UITextView, context: Context) {
        let c = context.coordinator
        let font = Self.font(kit, typeSize)
        let color = UIColor(kit.color("textStrong"))
        v.typingAttributes = [.font: font, .foregroundColor: color]
        v.tintColor = UIColor(kit.color("accent"))
        v.accessibilityLabel = text.isEmpty ? placeholder : nil
        // A line set from outside the field (a tool, a date, a send) replaces what is typed.
        if c.serial != serial {
            c.serial = serial
            if v.text != text { v.text = text }
            let caret = min(surface.caret, (v.text as NSString).length)
            v.selectedRange = NSRange(location: caret, length: 0)
        }
        // While a word is being composed (marked text) the keyboard owns the attributes.
        guard v.markedTextRange == nil else { return }
        let storage = v.textStorage
        let all = NSRange(location: 0, length: storage.length)
        storage.beginEditing()
        storage.setAttributes([.font: font, .foregroundColor: color], range: all)
        let fallback = UIColor(kit.color("accentSoft"))
        let strength = kit.dark ? Self.dark : Self.light
        for s in spans where s.start >= 0 && s.start < s.end && s.end <= storage.length {
            let tint = ListLook.hue(s.color).map { UIColor($0).withAlphaComponent(strength) } ?? fallback
            storage.addAttribute(.backgroundColor, value: tint, range: NSRange(location: s.start, length: s.end - s.start))
        }
        storage.endEditing()
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView v: UITextView, context: Context) -> CGSize? {
        let width = proposal.width ?? 320
        let line = Self.font(kit, typeSize).lineHeight
        let fits = v.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height
        let cap = line * Self.maxLines
        let scrolls = fits > cap
        if v.isScrollEnabled != scrolls { DispatchQueue.main.async { v.isScrollEnabled = scrolls } }
        return CGSize(width: width, height: max(line, min(fits, cap)))
    }

    /// The prose step in the theme's face, scaled with Dynamic Type.
    static func font(_ kit: KitValues, _ size: DynamicTypeSize) -> UIFont {
        let step = Tokens.TypeScale.prose
        let base: UIFont
        switch kit.typeface {
        case .inter: base = KitValues.inter(size: step.size, weight: step.weight) as UIFont
        case .serif: base = UIFont.systemFont(ofSize: step.size).fontDescriptor.withDesign(.serif).map { UIFont(descriptor: $0, size: step.size) } ?? .systemFont(ofSize: step.size)
        case .mono: base = .monospacedSystemFont(ofSize: step.size, weight: .regular)
        case .system: base = .systemFont(ofSize: step.size)
        }
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(size))
        return UIFontMetrics(forTextStyle: .body).scaledFont(for: base, compatibleWith: traits)
    }

    @MainActor
    final class Coordinator: NSObject, UITextViewDelegate {
        let surface: QuickAddSurface
        var serial = -1
        init(_ s: QuickAddSurface) { surface = s }

        func textView(_ v: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String) -> Bool {
            // Return sends, as the keyboard's Send; pasted lines keep their breaks.
            guard text == "\n" else { return true }
            surface.send()
            return false
        }

        func textViewDidChange(_ v: UITextView) {
            surface.edit(text: v.text, caret: v.selectedRange.location + v.selectedRange.length)
        }

        func textViewDidChangeSelection(_ v: UITextView) {
            surface.moved(caret: v.selectedRange.location + v.selectedRange.length)
        }
    }
}

/// The chips, the misses, the dashed dates and the placeholders; one row that scrolls sideways.
struct QuickAddChips: View {
    @ObservedObject var surface: QuickAddSurface
    @Environment(\.kit) private var kit

    var body: some View {
        if let p = surface.preview, p.parsing, !(p.chips.isEmpty && p.unmatched.isEmpty && p.dates.isEmpty && (p.placeholders ?? []).isEmpty) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(p.chips, id: \.key) { c in QuickAddChip(chip: c) { surface.dismiss(c) } }
                    // A miss as the web sheet shows it: a neutral dashed chip with its words, read out.
                    ForEach(Array(p.unmatched.enumerated()), id: \.offset) { _, m in
                        Dashed { Text(m.text).kitFont(Tokens.TypeScale.body).foregroundColor(kit.color("muted")).lineLimit(1) }
                    }
                    // The Date tool offers the same days: the dashed chips are a shortcut, not read out.
                    ForEach(p.dates, id: \.id) { d in
                        Button { surface.date(d) } label: {
                            Dashed {
                                Image(systemName: "calendar").font(.system(size: 13)).foregroundColor(kit.color("faint"))
                                Text(d.label).kitFont(Tokens.TypeScale.body).foregroundColor(kit.color("faint")).lineLimit(1)
                            }
                        }
                        .buttonStyle(.plain).accessibilityHidden(true)
                    }
                    // What the line does not name yet: each opens its tool; the tool row says the same.
                    ForEach(p.placeholders ?? [], id: \.tool) { ph in
                        if let tool = p.tools.first(where: { $0.id == ph.tool }) {
                            Button { surface.openTool(tool) } label: {
                                Dashed {
                                    Image(systemName: QuickAddTools.symbol(ph.tool)).font(.system(size: 13)).foregroundColor(kit.color("faint"))
                                    Text(ph.label).kitFont(Tokens.TypeScale.body).foregroundColor(kit.color("faint")).lineLimit(1)
                                }
                            }
                            .buttonStyle(.plain).accessibilityHidden(true)
                        }
                    }
                }
                .padding(.horizontal, 12)
            }
            .padding(.bottom, 10)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(p.words.understood)
        }
    }
}

/// A chip: its field's icon or colour, its words, and its ×; read as "field: words", the × an action.
struct QuickAddChip: View {
    let chip: ShellQuickAddChip
    let onDismiss: () -> Void
    @Environment(\.kit) private var kit

    /// The web sheet's icon for a chip's field (FIELD_ICON), by the chip's kind.
    static let symbols: [String: String] = [
        "due": "calendar", "someday": "calendar", "evening": "calendar", "daypart": "calendar", "sector": "calendar",
        "priority": "flag", "project": "folder", "label": "tag", "recurrence": "repeat", "reminder": "bell",
    ]

    var body: some View {
        HStack(spacing: 6) {
            HStack(spacing: 6) {
                if let hue = ListLook.hue(chip.color) {
                    Circle().fill(hue).frame(width: 8, height: 8)
                } else if let symbol = Self.symbols[chip.kind] {
                    Image(systemName: symbol).font(.system(size: 13)).foregroundColor(kit.color("muted"))
                }
                Text(chip.text).kitFont(Tokens.TypeScale.body).foregroundColor(kit.color("textStrong")).lineLimit(1)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(chip.field): \(chip.text)")
            .accessibilityAction(named: chip.dismiss, onDismiss)
            Button(action: onDismiss) {
                Image(systemName: "xmark").font(.system(size: 11, weight: .semibold)).foregroundColor(kit.color("faint"))
                    .frame(width: 28, height: 28).contentShape(Circle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(chip.dismiss)
        }
        .padding(.leading, 10).padding(.trailing, 2).padding(.vertical, 1)
        .frame(minHeight: 30)
        .background(Capsule().fill(kit.color("raised")))
        .overlay(Capsule().stroke(kit.color("border"), lineWidth: 1))
    }
}

/// A pill with a dashed edge: a date to tap, or words the sheet did not understand.
struct Dashed<Content: View>: View {
    @ViewBuilder var content: () -> Content
    @Environment(\.kit) private var kit

    var body: some View {
        HStack(spacing: 6) { content() }
            .padding(.horizontal, 10).padding(.vertical, 4)
            .frame(minHeight: 30)
            .overlay(Capsule().strokeBorder(kit.color("borderInput"), style: StrokeStyle(lineWidth: 1, dash: [4, 3])))
            .contentShape(Capsule())
    }
}

/// Todoist single-row quick-add action bar: scrollable filled 8 pt chips ([+], [Today], [Priority], [Reminders], ...)
/// on the left + pinned 42x42 pt coral-red squircle Voice/Send button on the right.
struct QuickAddTools: View {
    @ObservedObject var surface: QuickAddSurface
    @Environment(\.kit) private var kit

    static func symbol(_ id: ShellQuickAddToolId) -> String {
        switch id {
        case .date: return "calendar"
        case .reminder: return "alarm"
        case .priority: return "flag"
        case .project: return "folder"
        case .label: return "tag"
        }
    }

    var body: some View {
        let p = surface.preview
        let tools = p?.tools ?? []
        let chips = p?.chips ?? []
        let chipBg = kit.dark ? Color(white: 0.21) : Color(white: 0.955)
        let neutralFg = kit.dark ? Color(white: 0.84) : Color(white: 0.26)
        let todayGreen = kit.dark ? Color(red: 0.20, green: 0.83, blue: 0.60) : Color(red: 0.02, green: 0.52, blue: 0.15)
        let coralRed = kit.color("accent")

        let dueChip = chips.first { ["due", "someday", "evening", "daypart"].contains($0.kind) }
        let prioChip = chips.first { $0.kind == "priority" }
        let remChip = chips.first { $0.kind == "reminder" }
        let projChip = chips.first { $0.kind == "project" }
        let dateTool = tools.first { $0.id == .date }
        let prioTool = tools.first { $0.id == .priority }
        let remTool = tools.first { $0.id == .reminder }
        let projTool = tools.first { $0.id == .project }
        let labelTool = tools.first { $0.id == .label }
        let onToday = surface.route == "/today"
        let isTodayActive = dueChip != nil || onToday
        let dateLabel = dueChip?.text ?? (onToday ? (dateTool?.options.first?.label ?? "Today") : (dateTool?.label ?? "Date"))

        HStack(spacing: 10) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    Button { surface.more() } label: {
                        Image(systemName: "plus").font(.system(size: 15, weight: .medium)).foregroundColor(neutralFg)
                            .frame(width: 36, height: 34)
                            .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(chipBg))
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(p?.words.more ?? "More options")

                    if dateTool != nil || dueChip != nil {
                        chipButton(symbol: "calendar", label: dateLabel, fg: isTodayActive ? todayGreen : neutralFg, bg: chipBg, bold: isTodayActive) {
                            if let t = dateTool { surface.openTool(t) } else if let c = dueChip { surface.dismiss(c) }
                        }
                    }
                    if prioTool != nil || prioChip != nil {
                        let fg = prioChip.flatMap { ListLook.hue($0.color) } ?? neutralFg
                        chipButton(symbol: "flag", label: prioChip?.text ?? prioTool?.label ?? "Priority", fg: fg, bg: chipBg, bold: prioChip != nil) {
                            if let t = prioTool { surface.openTool(t) } else if let c = prioChip { surface.dismiss(c) }
                        }
                    }
                    if remTool != nil || remChip != nil {
                        chipButton(symbol: "alarm", label: remChip?.text ?? "Reminders", fg: remChip != nil ? coralRed : neutralFg, bg: chipBg, bold: remChip != nil) {
                            if let t = remTool { surface.openTool(t) } else if let c = remChip { surface.dismiss(c) }
                        }
                    }
                    if projTool != nil || projChip != nil {
                        let fg = projChip.flatMap { ListLook.hue($0.color) } ?? neutralFg
                        chipButton(symbol: "folder", label: projChip?.text ?? projTool?.label ?? "Project", fg: fg, bg: chipBg, bold: projChip != nil) {
                            if let t = projTool { surface.openTool(t) } else if let c = projChip { surface.dismiss(c) }
                        }
                    }
                    if let t = labelTool {
                        chipButton(symbol: "tag", label: t.label, fg: neutralFg, bg: chipBg, bold: false) { surface.openTool(t) }
                    }
                }
            }

            let canSend = surface.canSend
            Button {
                if canSend { surface.send() } else { surface.ramble() }
            } label: {
                Image(systemName: canSend ? "arrow.up" : "waveform")
                    .font(.system(size: 17, weight: .bold))
                    .foregroundColor(.white)
                    .frame(width: 42, height: 42)
                    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(coralRed))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(canSend ? (p?.words.send ?? "Send") : "Voice to TodoList")
        }
        .padding(.horizontal, 14).padding(.top, 2).padding(.bottom, 14)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(p?.words.tools ?? "")
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)
    }

    private func chipButton(symbol: String, label: String, fg: Color, bg: Color, bold: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Image(systemName: symbol).font(.system(size: 13.5, weight: .medium)).foregroundColor(fg)
                Text(label).font(.system(size: 13.5, weight: bold ? .semibold : .medium)).foregroundColor(fg).lineLimit(1)
            }
            .padding(.horizontal, 11)
            .frame(height: 34)
            .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(bg))
        }
        .buttonStyle(.plain)
    }
}

/// A tool's options in a sheet over the quick-add sheet: a project's or a label's colour beside it.
struct QuickAddToolSheet: View {
    let tool: ShellQuickAddTool
    let onDismiss: () -> Void
    let onPick: (ShellQuickAddOption) -> Void
    @Environment(\.kit) private var kit

    var body: some View {
        Sheet(onDismiss: onDismiss, header: {
            Text(tool.label).kitFont(Tokens.TypeScale.title).foregroundColor(kit.color("textStrong"))
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, 8)
                .accessibilityAddTraits(.isHeader)
        }) {
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(tool.options, id: \.id) { o in
                        Button { onPick(o) } label: {
                            HStack(spacing: 10) {
                                if tool.id == .project {
                                    Text("#").kitFont(Tokens.TypeScale.prose, weight: 600).foregroundColor(ListLook.hue(o.color) ?? kit.color("muted"))
                                } else if let hue = ListLook.hue(o.color) {
                                    Circle().fill(hue).frame(width: 10, height: 10)
                                }
                                Text(o.label).kitFont(Tokens.TypeScale.prose).foregroundColor(kit.color("text")).lineLimit(1)
                                Spacer(minLength: 0)
                            }
                            .padding(.horizontal, 20).padding(.vertical, 12)
                            .frame(minHeight: Tokens.Size.hitTarget)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            .frame(maxHeight: 420)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.bottom, 12)
        }
    }
}
#endif
