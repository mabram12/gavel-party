import SwiftUI

/// Counts down from last place to the winner, with a drumroll before the verdict.
struct RevealView: View {
    @EnvironmentObject private var engine: GameEngine
    @Environment(\.exitGame) private var exitGame
    @State private var ranking: [DecisionOption] = []
    @State private var revealed = 0
    @State private var drumroll = false
    @State private var shake = false
    @State private var celebrate = false
    @State private var showBreakdown = false

    private var winner: DecisionOption? { ranking.first }
    private var winnerShown: Bool { !ranking.isEmpty && revealed >= ranking.count }

    var body: some View {
        ZStack {
            VStack(spacing: 18) {
                Text("THE VERDICT").font(.caption.weight(.black)).foregroundStyle(Theme.gold).padding(.top, 24)
                Text(engine.question).font(.title3.weight(.bold)).multilineTextAlignment(.center)
                    .padding(.horizontal)

                Spacer()

                if winnerShown, let winner {
                    VStack(spacing: 12) {
                        Text("🔨").font(.system(size: 70))
                        Text(winner.title)
                            .font(.system(size: 46, weight: .black, design: .rounded))
                            .foregroundStyle(Theme.gold)
                            .multilineTextAlignment(.center)
                            .minimumScaleFactor(0.5)
                        Text("The gavel has spoken.").font(.headline).foregroundStyle(.white.opacity(0.8))
                    }
                    .transition(.scale(scale: 0.2).combined(with: .opacity))
                } else if drumroll {
                    VStack(spacing: 10) {
                        Text("🥁").font(.system(size: 90))
                            .rotationEffect(.degrees(shake ? -12 : 12))
                            .animation(.easeInOut(duration: 0.08).repeatForever(), value: shake)
                        Text("And the winner is…").font(.title2.weight(.bold))
                    }
                    .onAppear { shake = true }
                } else {
                    Text("⚖️").font(.system(size: 90))
                }

                Spacer()

                VStack(spacing: 8) {
                    ForEach(Array(ranking.enumerated().reversed()), id: \.element.id) { place, option in
                        if place > 0 && revealed > ranking.count - 1 - place {
                            HStack {
                                Text(placeLabel(place)).font(.headline.weight(.black)).foregroundStyle(.white.opacity(0.6))
                                Text(option.title).font(.headline)
                                Spacer()
                                if showBreakdown { Text(scoreText(option)).font(.caption.monospaced()) }
                            }
                            .card()
                            .transition(.move(edge: .bottom).combined(with: .opacity))
                        }
                    }
                    if winnerShown && showBreakdown, let winner {
                        HStack {
                            Text("1st").font(.headline.weight(.black)).foregroundStyle(Theme.gold)
                            Text(winner.title).font(.headline)
                            Spacer()
                            Text(scoreText(winner)).font(.caption.monospaced())
                        }
                        .card()
                    }
                }
                .padding(.horizontal, 20)

                if winnerShown {
                    VStack(spacing: 10) {
                        Button(showBreakdown ? "Hide the maths" : "Show the maths") {
                            withAnimation { showBreakdown.toggle() }
                        }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.white.opacity(0.8))
                        HStack(spacing: 12) {
                            Button("Rematch") { engine.rematch() }
                                .buttonStyle(BigButtonStyle(color: Theme.card, textColor: .white))
                            Button("Done") { exitGame() }
                                .buttonStyle(BigButtonStyle())
                        }
                    }
                    .padding(.horizontal, 20)
                    .transition(.opacity)
                }
            }
            .padding(.bottom, 12)

            if celebrate { ConfettiView().ignoresSafeArea() }
        }
        .task { await runReveal() }
    }

    private func placeLabel(_ place: Int) -> String {
        switch place {
        case 1: return "2nd"
        case 2: return "3rd"
        default: return "\(place + 1)th"
        }
    }

    private func scoreText(_ option: DecisionOption) -> String {
        String(format: "votes %.0f + showdown %.1f", engine.baseScore(option.id), engine.bonus(option.id))
    }

    private func runReveal() async {
        guard ranking.isEmpty else { return }
        ranking = engine.finalRanking
        try? await Task.sleep(nanoseconds: 900_000_000)
        while revealed < ranking.count - 1 {
            withAnimation(.spring(response: 0.5, dampingFraction: 0.7)) { revealed += 1 }
            Haptics.thud()
            try? await Task.sleep(nanoseconds: 1_300_000_000)
        }
        withAnimation { drumroll = true }
        for _ in 0..<12 {
            Haptics.tap()
            try? await Task.sleep(nanoseconds: 180_000_000)
        }
        withAnimation(.spring(response: 0.55, dampingFraction: 0.55)) { revealed = ranking.count }
        Haptics.success()
        celebrate = true
    }
}
