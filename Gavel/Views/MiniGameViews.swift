import SwiftUI

struct MiniIntroView: View {
    let round: Int
    @EnvironmentObject private var engine: GameEngine
    @State private var show = false

    var body: some View {
        let kind = engine.rounds[round]
        VStack(spacing: 24) {
            Spacer()
            Text("ROUND \(round + 1) OF \(engine.rounds.count)")
                .font(.caption.weight(.black)).foregroundStyle(Theme.gold)
            Text(kind.emoji).font(.system(size: 100))
                .scaleEffect(show ? 1 : 0.2)
                .rotationEffect(.degrees(show ? 0 : -90))
                .animation(.spring(response: 0.5, dampingFraction: 0.55), value: show)
            Text(kind.title).font(.system(size: 40, weight: .black, design: .rounded))
            Text(kind.blurb).font(.title3).multilineTextAlignment(.center).foregroundStyle(.white.opacity(0.8))
            VStack(alignment: .leading, spacing: 8) {
                Text("WHO'S FIGHTING FOR WHAT").font(.caption.weight(.bold)).foregroundStyle(Theme.gold)
                Text("Each player secretly powers up their favourite finalist. Best score in the round sends +\(Int(GameEngine.bonusPerRound)) points.")
                    .font(.subheadline).foregroundStyle(.white.opacity(0.75))
            }
            .card()
            Spacer()
            Button("Start round") {
                Haptics.thud()
                engine.startRound(round)
            }
            .buttonStyle(BigButtonStyle())
        }
        .padding(24)
        .onAppear { show = true }
    }
}

struct MiniPlayView: View {
    let round: Int
    let player: Int
    @EnvironmentObject private var engine: GameEngine

    var body: some View {
        let finish: (Double) -> Void = { score in
            engine.record(score: score, round: round, player: player)
        }
        VStack(spacing: 4) {
            Text(engine.players[player]).font(.headline).foregroundStyle(Theme.gold).padding(.top, 16)
            Text("for \(engine.champion(of: player)?.title ?? "your pick")")
                .font(.subheadline).foregroundStyle(.white.opacity(0.7))
            switch engine.rounds[round] {
            case .tapFrenzy: TapFrenzyGame(onFinish: finish)
            case .reflex: QuickDrawGame(onFinish: finish)
            case .holdIt: HoldItGame(onFinish: finish)
            }
        }
    }
}

// MARK: - Tap Frenzy

struct TapFrenzyGame: View {
    let onFinish: (Double) -> Void
    private let duration: Double = 5

    private enum Phase: Equatable { case ready, countdown(Int), playing, done }
    @State private var phase: Phase = .ready
    @State private var taps = 0
    @State private var timeLeft: Double = 5
    @State private var bump = false

    var body: some View {
        VStack(spacing: 24) {
            Spacer()
            switch phase {
            case .ready:
                Text("Tap the gavel as fast as you can").font(.title2.weight(.bold)).multilineTextAlignment(.center)
                Button("I'm ready", action: begin).buttonStyle(BigButtonStyle()).padding(.horizontal, 40)
            case .countdown(let n):
                Text("\(n)").font(.system(size: 120, weight: .black, design: .rounded)).foregroundStyle(Theme.gold)
            case .playing:
                Text(String(format: "%.1f", max(0, timeLeft))).font(.system(size: 44, weight: .black, design: .monospaced))
                Text("\(taps)").font(.system(size: 80, weight: .black, design: .rounded)).foregroundStyle(Theme.gold)
                Text("🔨")
                    .font(.system(size: 140))
                    .rotationEffect(.degrees(bump ? -30 : 0), anchor: .bottomTrailing)
                    .frame(width: 280, height: 280)
                    .background(Theme.card, in: Circle())
                    .contentShape(Circle())
                    .onTapGesture {
                        taps += 1
                        Haptics.tap()
                        bump.toggle()
                    }
                    .animation(.spring(response: 0.12), value: bump)
            case .done:
                Text("Time!").font(.largeTitle.weight(.black))
                Text("\(taps) taps").font(.system(size: 64, weight: .black, design: .rounded)).foregroundStyle(Theme.gold)
                Button("Lock it in") { onFinish(Double(taps)) }
                    .buttonStyle(BigButtonStyle()).padding(.horizontal, 40)
            }
            Spacer()
        }
        .padding(24)
    }

    private func begin() {
        Task { @MainActor in
            for n in stride(from: 3, through: 1, by: -1) {
                phase = .countdown(n)
                Haptics.tap()
                try? await Task.sleep(nanoseconds: 800_000_000)
            }
            taps = 0
            phase = .playing
            Haptics.thud()
            let start = Date()
            while Date().timeIntervalSince(start) < duration {
                timeLeft = duration - Date().timeIntervalSince(start)
                try? await Task.sleep(nanoseconds: 50_000_000)
            }
            timeLeft = 0
            phase = .done
            Haptics.success()
        }
    }
}

// MARK: - Quick Draw

struct QuickDrawGame: View {
    let onFinish: (Double) -> Void

    private enum Phase: Equatable { case ready, waiting, go, result }
    @State private var phase: Phase = .ready
    @State private var goTime = Date()
    @State private var reactionMs: Int?
    @State private var pending: Task<Void, Never>?

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 32, style: .continuous)
                .fill(fill)
                .padding(20)
                .animation(.easeOut(duration: 0.1), value: phase)
            VStack(spacing: 20) {
                switch phase {
                case .ready:
                    Text("Tap the panel when it turns green").font(.title2.weight(.bold)).multilineTextAlignment(.center)
                    Text("Tap now to start").foregroundStyle(.white.opacity(0.7))
                case .waiting:
                    Text("Wait for it…").font(.system(size: 44, weight: .black, design: .rounded))
                case .go:
                    Text("TAP!").font(.system(size: 90, weight: .black, design: .rounded)).foregroundStyle(.black)
                case .result:
                    if let ms = reactionMs {
                        Text("\(ms) ms").font(.system(size: 64, weight: .black, design: .rounded)).foregroundStyle(Theme.gold)
                        Text(ms < 250 ? "Lightning! ⚡️" : ms < 400 ? "Sharp." : "Bit sleepy…")
                    } else {
                        Text("Too soon! 😬").font(.system(size: 48, weight: .black, design: .rounded)).foregroundStyle(Theme.pink)
                        Text("Jumped the gun. That's zero points.")
                    }
                    Button("Lock it in") { onFinish(score) }
                        .buttonStyle(BigButtonStyle()).padding(.horizontal, 40).padding(.top, 20)
                }
            }
            .padding(40)
        }
        .contentShape(Rectangle())
        .onTapGesture(perform: tapped)
        .onDisappear { pending?.cancel() }
    }

    private var fill: Color {
        switch phase {
        case .ready, .result: return Theme.card
        case .waiting: return Color(red: 0.75, green: 0.15, blue: 0.25)
        case .go: return Color(red: 0.3, green: 0.9, blue: 0.45)
        }
    }

    private var score: Double {
        guard let ms = reactionMs else { return 0 }
        return max(0, 1000 - Double(ms))
    }

    private func tapped() {
        switch phase {
        case .ready:
            phase = .waiting
            pending = Task { @MainActor in
                let delay = UInt64(Double.random(in: 1.5...4.5) * 1_000_000_000)
                try? await Task.sleep(nanoseconds: delay)
                guard !Task.isCancelled, phase == .waiting else { return }
                goTime = Date()
                phase = .go
                Haptics.thud()
            }
        case .waiting:
            pending?.cancel()
            reactionMs = nil
            phase = .result
            Haptics.error()
        case .go:
            reactionMs = Int(Date().timeIntervalSince(goTime) * 1000)
            phase = .result
            Haptics.success()
        case .result:
            break
        }
    }
}

// MARK: - Hold Your Nerve

struct HoldItGame: View {
    let onFinish: (Double) -> Void
    private let target: Double = 3

    @State private var pressStart: Date?
    @State private var elapsed: Double = 0
    @State private var held: Double?
    @State private var ticker: Task<Void, Never>?

    var body: some View {
        VStack(spacing: 24) {
            Spacer()
            if let held {
                let error = abs(held - target)
                Text(String(format: "%.2fs", held)).font(.system(size: 64, weight: .black, design: .rounded))
                    .foregroundStyle(Theme.gold)
                Text(String(format: "Off by %.2fs", error)).font(.title3)
                Text(error < 0.1 ? "Nerves of steel 🧊" : error < 0.4 ? "Not bad." : "Wobbly…")
                    .foregroundStyle(.white.opacity(0.7))
                Button("Lock it in") { onFinish(score(for: held)) }
                    .buttonStyle(BigButtonStyle()).padding(.horizontal, 40)
            } else {
                Text("Hold for exactly 3.00 seconds").font(.title2.weight(.bold))
                Text(pressStart == nil ? "0.00" : (elapsed < 1 ? String(format: "%.2f", elapsed) : "???"))
                    .font(.system(size: 56, weight: .black, design: .monospaced))
                    .foregroundStyle(elapsed < 1 ? Color.white : Theme.pink)
                Circle()
                    .fill(pressStart == nil ? Theme.gold : Theme.pink)
                    .frame(width: 220, height: 220)
                    .overlay(Text(pressStart == nil ? "HOLD" : "…").font(.title.weight(.black)).foregroundStyle(.black))
                    .scaleEffect(pressStart == nil ? 1 : 0.92)
                    .animation(.spring(response: 0.2), value: pressStart)
                    .gesture(
                        DragGesture(minimumDistance: 0)
                            .onChanged { _ in if pressStart == nil { press() } }
                            .onEnded { _ in release() }
                    )
            }
            Spacer()
        }
        .padding(24)
        .onDisappear { ticker?.cancel() }
    }

    private func press() {
        let start = Date()
        pressStart = start
        elapsed = 0
        Haptics.thud()
        ticker = Task { @MainActor in
            while !Task.isCancelled {
                elapsed = Date().timeIntervalSince(start)
                try? await Task.sleep(nanoseconds: 30_000_000)
            }
        }
    }

    private func release() {
        guard let start = pressStart else { return }
        ticker?.cancel()
        held = Date().timeIntervalSince(start)
        pressStart = nil
        Haptics.success()
    }

    private func score(for held: Double) -> Double {
        max(0, 1000 - abs(held - target) / 1.5 * 1000)
    }
}

// MARK: - Round results

struct MiniResultsView: View {
    let round: Int
    @EnvironmentObject private var engine: GameEngine

    var body: some View {
        let kind = engine.rounds[round]
        let order = engine.players.indices.sorted {
            engine.normalizedScore(round: round, player: $0) > engine.normalizedScore(round: round, player: $1)
        }
        VStack(spacing: 18) {
            Text("\(kind.emoji) \(kind.title) results").font(.title.weight(.black)).padding(.top, 30)
            ScrollView {
                VStack(spacing: 10) {
                    ForEach(Array(order.enumerated()), id: \.element) { place, player in
                        let pts = engine.normalizedScore(round: round, player: player) * GameEngine.bonusPerRound
                        HStack(spacing: 12) {
                            Text(place == 0 ? "🥇" : place == 1 ? "🥈" : place == 2 ? "🥉" : "  ")
                                .font(.title2)
                            VStack(alignment: .leading) {
                                Text(engine.players[player]).font(.headline)
                                Text("powered up a secret pick").font(.caption).foregroundStyle(.white.opacity(0.6))
                            }
                            Spacer()
                            Text(String(format: "+%.1f", pts)).font(.title3.weight(.black)).foregroundStyle(Theme.gold)
                        }
                        .card()
                    }
                }
                .padding(.horizontal, 20)
            }
            Button(round + 1 < engine.rounds.count ? "Next round" : "Reveal the verdict") {
                Haptics.thud()
                engine.finishRound(round)
            }
            .buttonStyle(BigButtonStyle())
            .padding(.horizontal, 20).padding(.bottom, 12)
        }
    }
}
