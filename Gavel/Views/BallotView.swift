import SwiftUI

/// A player's secret ballot: tap options in order of preference, and optionally veto one.
struct BallotView: View {
    let player: Int
    @EnvironmentObject private var engine: GameEngine
    @State private var ranking: [UUID] = []
    @State private var veto: UUID?
    @State private var order: [DecisionOption] = []

    private var needed: Int { engine.options.count - (veto == nil ? 0 : 1) }
    private var done: Bool { ranking.count == needed }

    var body: some View {
        VStack(spacing: 16) {
            VStack(spacing: 6) {
                Text(engine.players[player]).font(.headline).foregroundStyle(Theme.gold)
                Text(engine.question).font(.title2.weight(.bold)).multilineTextAlignment(.center)
                Text("Tap in order of preference. Tap 🚫 to veto one option. A veto knocks it out unless everything gets vetoed.")
                    .font(.caption).foregroundStyle(.white.opacity(0.65)).multilineTextAlignment(.center)
            }
            .padding(.horizontal)

            ScrollView {
                VStack(spacing: 10) {
                    ForEach(order) { option in
                        row(option)
                    }
                }
                .padding(.horizontal, 20)
            }

            HStack(spacing: 12) {
                Button("Reset") {
                    withAnimation { ranking = []; veto = nil }
                }
                .buttonStyle(BigButtonStyle(color: Theme.card, textColor: .white))
                .frame(width: 110)
                Button(done ? "Lock in my vote" : "\(ranking.count)/\(needed) ranked") {
                    Haptics.success()
                    engine.submit(Ballot(ranking: ranking, veto: veto), for: player)
                }
                .buttonStyle(BigButtonStyle(color: done ? Theme.gold : Theme.card,
                                            textColor: done ? .black : .white.opacity(0.6)))
                .disabled(!done)
            }
            .padding(.horizontal, 20).padding(.bottom, 12)
        }
        .padding(.top, 16)
        .onAppear { if order.isEmpty { order = engine.options.shuffled() } }
    }

    private func row(_ option: DecisionOption) -> some View {
        let rank = ranking.firstIndex(of: option.id)
        let isVetoed = veto == option.id
        return HStack(spacing: 14) {
            Button {
                toggleRank(option.id)
            } label: {
                HStack(spacing: 14) {
                    ZStack {
                        Circle().fill(rank != nil ? Theme.gold : Color.white.opacity(0.12))
                        if let rank {
                            Text("\(rank + 1)").font(.headline.weight(.black)).foregroundStyle(.black)
                        }
                    }
                    .frame(width: 34, height: 34)
                    Text(option.title)
                        .font(.title3.weight(.semibold))
                        .strikethrough(isVetoed, color: Theme.pink)
                        .foregroundStyle(isVetoed ? Color.white.opacity(0.4) : Color.white)
                    Spacer()
                }
                .contentShape(Rectangle())
            }
            .disabled(isVetoed)
            Button {
                toggleVeto(option.id)
            } label: {
                Text("🚫").font(.title3)
                    .opacity(isVetoed ? 1 : (veto == nil ? 0.45 : 0.15))
                    .padding(8)
                    .background(isVetoed ? Theme.pink.opacity(0.35) : .clear, in: Circle())
            }
        }
        .foregroundStyle(.white)
        .padding(12)
        .background(Theme.card, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(isVetoed ? Theme.pink : .clear, lineWidth: 2))
    }

    private func toggleRank(_ id: UUID) {
        Haptics.tap()
        withAnimation(.spring(response: 0.3)) {
            if let i = ranking.firstIndex(of: id) {
                ranking.remove(at: i)
            } else {
                ranking.append(id)
            }
        }
    }

    private func toggleVeto(_ id: UUID) {
        Haptics.thud()
        withAnimation(.spring(response: 0.3)) {
            if veto == id {
                veto = nil
            } else {
                veto = id
                ranking.removeAll { $0 == id }
            }
        }
    }
}
