import Foundation

/// A showdown round. Every player plays it on the passed phone; the better you do,
/// the more bonus points go to your favourite finalist.
enum MiniGameKind: String, CaseIterable, Identifiable, Hashable {
    case tapFrenzy
    case reflex
    case holdIt

    var id: String { rawValue }

    var title: String {
        switch self {
        case .tapFrenzy: return "Tap Frenzy"
        case .reflex: return "Quick Draw"
        case .holdIt: return "Hold Your Nerve"
        }
    }

    var emoji: String {
        switch self {
        case .tapFrenzy: return "👆"
        case .reflex: return "⚡️"
        case .holdIt: return "⏱️"
        }
    }

    var blurb: String {
        switch self {
        case .tapFrenzy: return "Tap as fast as you can for 5 seconds."
        case .reflex: return "Wait for green, then tap. Jump early and you score nothing."
        case .holdIt: return "Hold the button for exactly 3 seconds. The timer vanishes after 1."
        }
    }

    var isPremium: Bool { self != .tapFrenzy }
}
