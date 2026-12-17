import SwiftUI

struct RootView: View {
    @EnvironmentObject private var engine: GameEngine
    @State private var inGame = false

    var body: some View {
        ZStack {
            GavelBackground()
            if !inGame {
                HomeView(onNew: { withAnimation { inGame = true; engine.backToSetup() } })
                    .transition(.opacity)
            } else {
                gameView
                    .transition(.asymmetric(insertion: .move(edge: .trailing).combined(with: .opacity),
                                            removal: .opacity))
            }
        }
        .animation(.easeInOut(duration: 0.3), value: engine.stage)
        .environment(\.exitGame, { withAnimation { inGame = false } })
    }

    @ViewBuilder
    private var gameView: some View {
        switch engine.stage {
        case .setup:
            SetupView()
        case .handoff(let player, let next):
            HandoffView(player: player, next: next).id("handoff-\(player)-\(String(describing: next))")
        case .ballot(let player):
            BallotView(player: player).id("ballot-\(player)")
        case .standings:
            StandingsView()
        case .miniIntro(let round):
            MiniIntroView(round: round).id("intro-\(round)")
        case .miniPlay(let round, let player):
            MiniPlayView(round: round, player: player).id("play-\(round)-\(player)")
        case .miniResults(let round):
            MiniResultsView(round: round).id("results-\(round)")
        case .reveal:
            RevealView()
        }
    }
}

private struct ExitGameKey: EnvironmentKey {
    static let defaultValue: () -> Void = {}
}

extension EnvironmentValues {
    var exitGame: () -> Void {
        get { self[ExitGameKey.self] }
        set { self[ExitGameKey.self] = newValue }
    }
}
