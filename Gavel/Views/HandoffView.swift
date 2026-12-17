import SwiftUI

/// "Pass the phone to …" privacy screen shown between turns.
struct HandoffView: View {
    let player: Int
    let next: Stage.Next
    @EnvironmentObject private var engine: GameEngine
    @State private var pulse = false

    private var name: String { player < engine.players.count ? engine.players[player] : "Player" }

    var body: some View {
        VStack(spacing: 28) {
            Spacer()
            Text("📱").font(.system(size: 80))
                .scaleEffect(pulse ? 1.08 : 0.94)
                .animation(.easeInOut(duration: 0.8).repeatForever(), value: pulse)
                .onAppear { pulse = true }
            Text("Pass the phone to").font(.title3).foregroundStyle(.white.opacity(0.7))
            Text(name).font(.system(size: 48, weight: .black, design: .rounded))
                .foregroundStyle(Theme.gold)
                .multilineTextAlignment(.center)
            Text(subtitle).font(.subheadline).foregroundStyle(.white.opacity(0.7))
                .multilineTextAlignment(.center)
            Spacer()
            Text("Player \(player + 1) of \(engine.players.count)")
                .font(.caption).foregroundStyle(.white.opacity(0.5))
            Button("I'm \(name), let's go") {
                Haptics.thud()
                engine.beginTurn(player: player, next: next)
            }
            .buttonStyle(BigButtonStyle())
        }
        .padding(24)
    }

    private var subtitle: String {
        switch next {
        case .ballot:
            return "No peeking, everyone else. Your vote is secret."
        case .mini(let round):
            let kind = engine.rounds[round]
            let champ = engine.champion(of: player)?.title ?? "your pick"
            return "\(kind.emoji) \(kind.title)\nYou're fighting for \(champ)."
        }
    }
}
