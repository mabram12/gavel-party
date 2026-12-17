import SwiftUI
import UIKit

enum Theme {
    static let gold = Color(red: 1.0, green: 0.77, blue: 0.24)
    static let pink = Color(red: 1.0, green: 0.36, blue: 0.55)
    static let cyan = Color(red: 0.35, green: 0.86, blue: 1.0)
    static let card = Color.white.opacity(0.08)
    static let background = LinearGradient(
        colors: [Color(red: 0.16, green: 0.07, blue: 0.33), Color(red: 0.33, green: 0.09, blue: 0.30)],
        startPoint: .top, endPoint: .bottom)
}

struct GavelBackground: View {
    var body: some View {
        Theme.background.ignoresSafeArea()
    }
}

struct BigButtonStyle: ButtonStyle {
    var color: Color = Theme.gold
    var textColor: Color = Color.black.opacity(0.85)
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.title3.weight(.bold))
            .foregroundStyle(textColor)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .background(color, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .scaleEffect(configuration.isPressed ? 0.96 : 1)
            .animation(.spring(response: 0.25), value: configuration.isPressed)
    }
}

struct CardModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }
}

extension View {
    func card() -> some View { modifier(CardModifier()) }
}

@MainActor
enum Haptics {
    static func tap() { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    static func thud() { UIImpactFeedbackGenerator(style: .heavy).impactOccurred() }
    static func success() { UINotificationFeedbackGenerator().notificationOccurred(.success) }
    static func error() { UINotificationFeedbackGenerator().notificationOccurred(.error) }
}

/// Emoji confetti that rains down once when it appears.
struct ConfettiView: View {
    private struct Piece: Identifiable {
        let id = UUID()
        let emoji: String
        let x: CGFloat
        let delay: Double
        let duration: Double
        let spin: Double
    }

    @State private var falling = false
    private let pieces: [Piece] = (0..<45).map { _ in
        Piece(emoji: ["🎉", "✨", "⭐️", "🎊", "💛", "🔨"].randomElement()!,
              x: CGFloat.random(in: 0...1),
              delay: Double.random(in: 0...0.8),
              duration: Double.random(in: 2.2...3.6),
              spin: Double.random(in: -540...540))
    }

    var body: some View {
        GeometryReader { geo in
            ZStack {
                ForEach(pieces) { piece in
                    Text(piece.emoji)
                        .font(.system(size: 28))
                        .rotationEffect(.degrees(falling ? piece.spin : 0))
                        .position(x: piece.x * geo.size.width,
                                  y: falling ? geo.size.height + 60 : -60)
                        .animation(.easeIn(duration: piece.duration).delay(piece.delay), value: falling)
                }
            }
        }
        .allowsHitTesting(false)
        .onAppear { falling = true }
    }
}
