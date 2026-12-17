import SwiftUI

/// After all ballots: show what got vetoed and who made the final, but keep the order secret.
struct StandingsView: View {
    @EnvironmentObject private var engine: GameEngine
    @State private var appeared = false

    var body: some View {
        VStack(spacing: 20) {
            Text("The votes are in").font(.largeTitle.weight(.black)).padding(.top, 30)
            Text(engine.question).font(.headline).foregroundStyle(.white.opacity(0.7))
                .multilineTextAlignment(.center)

            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if !engine.vetoed.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("VETOED").font(.caption.weight(.bold)).foregroundStyle(Theme.pink)
                            ForEach(Array(engine.vetoed.enumerated()), id: \.element.id) { i, option in
                                HStack {
                                    Text("🚫")
                                    Text(option.title).strikethrough(true, color: Theme.pink)
                                        .foregroundStyle(.white.opacity(0.6))
                                }
                                .opacity(appeared ? 1 : 0)
                                .offset(x: appeared ? 0 : -30)
                                .animation(.spring().delay(0.15 * Double(i)), value: appeared)
                            }
                        }
                        .card()
                    }

                    let others = engine.survivors.filter { s in !engine.finalists.contains(s) }
                    if !others.isEmpty {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("DIDN'T MAKE THE FINAL").font(.caption.weight(.bold)).foregroundStyle(.white.opacity(0.6))
                            ForEach(others) { Text($0.title).foregroundStyle(.white.opacity(0.7)) }
                        }
                        .card()
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        Text("FINALISTS (IN NO PARTICULAR ORDER)").font(.caption.weight(.bold)).foregroundStyle(Theme.gold)
                        ForEach(Array(engine.finalists.sorted { $0.title < $1.title }.enumerated()), id: \.element.id) { i, option in
                            HStack {
                                Text("🏆")
                                Text(option.title).font(.title3.weight(.bold))
                            }
                            .scaleEffect(appeared ? 1 : 0.6)
                            .opacity(appeared ? 1 : 0)
                            .animation(.spring(response: 0.4, dampingFraction: 0.6).delay(0.5 + 0.2 * Double(i)), value: appeared)
                        }
                        Text(engine.raceLabel).font(.subheadline).foregroundStyle(.white.opacity(0.75)).padding(.top, 4)
                    }
                    .card()
                }
                .padding(.horizontal, 20)
            }

            Button(engine.rounds.isEmpty || engine.finalists.count < 2 ? "Reveal the verdict" : "Start the showdown") {
                Haptics.thud()
                engine.startShowdown()
            }
            .buttonStyle(BigButtonStyle())
            .padding(.horizontal, 20).padding(.bottom, 12)
        }
        .onAppear { appeared = true }
    }
}
