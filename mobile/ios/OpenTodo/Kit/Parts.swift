import Foundation

/// The Undo of a change (native-surfaces D3: undo is the engine's): the `undo` intent with the
/// token the change's answer carried. The same as the Android app's `Undo`.
enum Undo {
    static let intent = "undo"

    static func args(_ token: String) -> ContractRaw { .object(["token": .string(token)]) }

    /// Sends the `undo` intent through `channel`; `done` gets the web app's answer.
    static func send(_ channel: SurfaceChannel, token: String, done: @escaping (SurfaceChannel.Answer) -> Void = { _ in }) {
        channel.intent(intent, args: args(token), done: done)
    }

    /// A sideways drag past this share of the toast's width dismisses it.
    static let dismissAt = 0.35
}

#if canImport(UIKit)
import SwiftUI

/// A text button of the kit: the label in the accent, the meta size, at least the hit target tall.
struct KitTextButton: View {
    let label: String
    var role = "accent"
    let action: () -> Void
    @Environment(\.kit) private var kit

    var body: some View {
        Button(action: action) {
            Text(label).kitFont(Tokens.TypeScale.meta, weight: 500).foregroundColor(kit.color(role))
                .padding(.horizontal, 8).frame(minHeight: Tokens.Size.hitTarget)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// The phone's group header (native-kit D4, `ListGroupHeader`): the label in the meta size, its
/// count in a pill, and an optional text action (for example Reschedule). A heading for VoiceOver.
struct SectionHeader: View {
    let title: String
    var count: Int?
    var countLabel: String?
    var action: String?
    var onAction: () -> Void = {}
    @Environment(\.kit) private var kit

    var body: some View {
        HStack(spacing: 6) {
            HStack(spacing: 6) {
                Text(title).kitFont(Tokens.TypeScale.meta, weight: 500).foregroundColor(kit.color("text")).lineLimit(1)
                if let count {
                    Text("\(count)").kitFont(Tokens.TypeScale.hint, tabular: true).foregroundColor(kit.color("muted"))
                        .padding(.horizontal, 6).frame(minWidth: 18, minHeight: 18)
                        .background(Capsule().fill(kit.color("selected")))
                        .accessibilityLabel(countLabel ?? "\(count)")
                }
            }
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            if let action { KitTextButton(label: action, action: onAction) }
        }
        .padding(.horizontal, 4)
        .frame(minHeight: 36)
    }
}

/// The phone's calm empty state (`EmptyState`): a title, an optional line and an optional text action.
struct EmptyState: View {
    let title: String
    var detail: String?
    var action: String?
    var onAction: () -> Void = {}
    @Environment(\.kit) private var kit

    var body: some View {
        VStack(spacing: 8) {
            Text(title).kitFont(Tokens.TypeScale.body, weight: 500).foregroundColor(kit.color("text"))
                .multilineTextAlignment(.center).accessibilityAddTraits(.isHeader)
            if let detail {
                Text(detail).kitFont(Tokens.TypeScale.meta).foregroundColor(kit.color("muted"))
                    .multilineTextAlignment(.center).frame(maxWidth: 384)
            }
            if let action { KitTextButton(label: action, action: onAction) }
        }
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 16).padding(.vertical, 32)
    }
}

/// The undo message (`UndoToast`): Todoist-style high-contrast charcoal snackbar with smooth
/// slide-up enter, horizontal swipe-to-dismiss, optional completion check badge, and coral Undo.
struct UndoToast: View {
    let message: String
    let undoLabel: String
    var duration: Duration = .seconds(4)
    let onUndo: () -> Void
    let onGone: () -> Void
    @Environment(\.kit) private var kit
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var offset: CGFloat = 0
    @State private var width: CGFloat = 1
    @State private var gone = false
    @State private var appeared = false

    private var staticPreview: Bool { duration >= .seconds(600) }

    private var positive: Bool {
        let lower = message.lowercased()
        return lower.contains("complete") || lower.contains("added") || lower.contains("done") ||
            lower.contains("restored") || lower.contains("undone") ||
            message.contains("完成") || message.contains("已添加") || message.contains("已恢复")
    }

    var body: some View {
        let bg = kit.dark
            ? Color(red: 0x35 / 255.0, green: 0x35 / 255.0, blue: 0x35 / 255.0)
            : Color(red: 0x26 / 255.0, green: 0x26 / 255.0, blue: 0x26 / 255.0)
        let rim = kit.dark ? Color(white: 0.30) : Color.white.opacity(0.10)
        let textColor = Color(red: 0xF5 / 255.0, green: 0xF5 / 255.0, blue: 0xF5 / 255.0)
        let undoColor = Color(red: 1.0, green: 0x7A / 255.0, blue: 0x6E / 255.0)
        let shown = appeared || reduceMotion || staticPreview

        HStack(spacing: 10) {
            if positive {
                Image(systemName: "checkmark")
                    .font(.system(size: 10.5, weight: .bold))
                    .foregroundColor(textColor)
                    .frame(width: 20, height: 20)
                    .background(Circle().fill(Color.white.opacity(0.14)))
                    .accessibilityHidden(true)
            }
            Text(message)
                .font(.system(size: 14.5, weight: .medium))
                .foregroundColor(textColor)
                .lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, 8)
            if !undoLabel.isEmpty {
                Button {
                    onUndo()
                    leave()
                } label: {
                    Text(undoLabel)
                        .font(.system(size: 14.5, weight: .semibold))
                        .foregroundColor(undoColor)
                        .padding(.horizontal, 12)
                        .frame(minHeight: 40)
                        .contentShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.leading, 14)
        .padding(.trailing, undoLabel.isEmpty ? 14 : 6)
        .padding(.vertical, 4)
        .frame(minHeight: 48)
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(bg))
        .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).stroke(rim, lineWidth: 0.75))
        .shadow(color: .black.opacity(0.24), radius: 10, y: 4)
        .background(GeometryReader { g in Color.clear.onAppear { width = max(g.size.width, 1) } })
        .offset(x: offset, y: shown ? 0 : 16)
        .opacity(shown ? Double(1 - min(CGFloat(1), abs(offset) / width)) : 0)
        .onAppear {
            guard !reduceMotion && !staticPreview else { appeared = true; return }
            withAnimation(.timingCurve(0.18, 0.9, 0.22, 1.0, duration: 0.22)) { appeared = true }
        }
        .gesture(DragGesture().onChanged { offset = $0.translation.width }.onEnded { _ in
            if abs(offset) > width * Undo.dismissAt {
                let dir: CGFloat = offset >= 0 ? 1 : -1
                withAnimation(.easeOut(duration: 0.15)) { offset = dir * width }
                leave()
            } else {
                withAnimation(.easeOut(duration: 0.18)) { offset = 0 }
            }
        })
        .accessibilityElement(children: .contain)
        .task(id: message) {
            UIAccessibility.post(notification: .announcement, argument: message)
            guard !staticPreview else { return }
            try? await Task.sleep(for: duration)
            leave()
        }
    }

    private func leave() {
        guard !gone else { return }
        gone = true
        onGone()
    }
}
#endif
