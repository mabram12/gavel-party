import SwiftUI

struct DecisionOption: Identifiable, Hashable {
    var id = UUID()
    var title: String
}

/// One player's secret ballot: a full preference order plus at most one veto.
struct Ballot: Hashable {
    var ranking: [UUID] = []
    var veto: UUID? = nil
}

enum Stage: Equatable {
    enum Next: Equatable {
        case ballot
        case mini(round: Int)
    }
    case setup
    case handoff(player: Int, next: Next)
    case ballot(player: Int)
    case standings
    case miniIntro(round: Int)
    case miniPlay(round: Int, player: Int)
    case miniResults(round: Int)
    case reveal
}

@MainActor
final class GameEngine: ObservableObject {
    /// Bonus points a perfect mini-game score sends to the player's favourite finalist.
    static let bonusPerRound: Double = 2
    static let maxFinalists = 3

    @Published var question = "Where should we eat?"
    @Published var options: [DecisionOption] = []
    @Published var players: [String] = ["", ""]
    @Published var rounds: [MiniGameKind] = [.tapFrenzy]
    @Published var stage: Stage = .setup

    @Published private(set) var ballots: [Ballot] = []
    /// miniScores[round][player], higher is better.
    @Published private(set) var miniScores: [[Double]] = []

    init() {
        apply(Deck.all[0])
    }

    // MARK: Setup

    var cleanPlayers: [String] {
        players.map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
    }

    var canStart: Bool { cleanPlayers.count >= 2 && options.count >= 2 }

    func apply(_ deck: Deck) {
        question = deck.question
        options = deck.options.map { DecisionOption(title: $0) }
    }

    func addOption(_ title: String) {
        let t = title.trimmingCharacters(in: .whitespaces)
        guard !t.isEmpty, options.count < 10,
              !options.contains(where: { $0.title.caseInsensitiveCompare(t) == .orderedSame }) else { return }
        options.append(DecisionOption(title: t))
    }

    func start() {
        players = cleanPlayers
        ballots = Array(repeating: Ballot(), count: players.count)
        miniScores = rounds.map { _ in Array(repeating: 0, count: players.count) }
        stage = .handoff(player: 0, next: .ballot)
    }

    func backToSetup() {
        if players.count < 2 { players += Array(repeating: "", count: 2 - players.count) }
        stage = .setup
    }

    /// Same people, same options, fresh ballots.
    func rematch() { start() }

    // MARK: Flow

    func beginTurn(player: Int, next: Stage.Next) {
        switch next {
        case .ballot: stage = .ballot(player: player)
        case .mini(let round): stage = .miniPlay(round: round, player: player)
        }
    }

    func submit(_ ballot: Ballot, for player: Int) {
        ballots[player] = ballot
        if player + 1 < players.count {
            stage = .handoff(player: player + 1, next: .ballot)
        } else {
            stage = .standings
        }
    }

    func startShowdown() {
        stage = rounds.isEmpty || finalists.count < 2 ? .reveal : .miniIntro(round: 0)
    }

    func startRound(_ round: Int) {
        stage = .handoff(player: 0, next: .mini(round: round))
    }

    func record(score: Double, round: Int, player: Int) {
        miniScores[round][player] = score
        if player + 1 < players.count {
            stage = .handoff(player: player + 1, next: .mini(round: round))
        } else {
            stage = .miniResults(round: round)
        }
    }

    func finishRound(_ round: Int) {
        stage = round + 1 < rounds.count ? .miniIntro(round: round + 1) : .reveal
    }

    // MARK: Scoring

    func vetoCount(_ id: UUID) -> Int {
        ballots.filter { $0.veto == id }.count
    }

    var vetoed: [DecisionOption] {
        options.filter { !survivorIDs.contains($0.id) }
    }

    /// Vetoed options are out, unless that would leave fewer than two options,
    /// in which case the least-vetoed ones are spared.
    var survivors: [DecisionOption] {
        let clean = options.filter { vetoCount($0.id) == 0 }
        if clean.count >= 2 { return clean }
        let sorted = options.enumerated().sorted { a, b in
            let va = vetoCount(a.element.id), vb = vetoCount(b.element.id)
            return va == vb ? a.offset < b.offset : va < vb
        }.map(\.element)
        return Array(sorted.prefix(2))
    }

    private var survivorIDs: Set<UUID> { Set(survivors.map(\.id)) }

    /// Borda count over the surviving options.
    func baseScore(_ id: UUID) -> Double {
        let alive = survivorIDs
        var total = 0.0
        for ballot in ballots {
            let order = ballot.ranking.filter { alive.contains($0) }
            if let index = order.firstIndex(of: id) {
                total += Double(alive.count - 1 - index)
            }
        }
        return total
    }

    var finalists: [DecisionOption] {
        let ranked = survivors.enumerated().sorted { a, b in
            let sa = baseScore(a.element.id), sb = baseScore(b.element.id)
            return sa == sb ? a.offset < b.offset : sa > sb
        }.map(\.element)
        return Array(ranked.prefix(Self.maxFinalists))
    }

    /// The finalist a player is fighting for in the showdown.
    func champion(of player: Int) -> DecisionOption? {
        let finals = finalists
        guard player < ballots.count else { return finals.first }
        let pick = ballots[player].ranking.first { id in finals.contains { $0.id == id } }
        return finals.first { $0.id == pick } ?? finals.first
    }

    func normalizedScore(round: Int, player: Int) -> Double {
        guard round < miniScores.count, player < miniScores[round].count else { return 0 }
        let best = miniScores[round].max() ?? 0
        return best > 0 ? miniScores[round][player] / best : 0
    }

    func bonus(_ id: UUID) -> Double {
        var total = 0.0
        for round in miniScores.indices {
            for player in players.indices where champion(of: player)?.id == id {
                total += normalizedScore(round: round, player: player) * Self.bonusPerRound
            }
        }
        return total
    }

    func totalScore(_ id: UUID) -> Double { baseScore(id) + bonus(id) }

    /// Finalists from winner to last place.
    var finalRanking: [DecisionOption] {
        finalists.enumerated().sorted { a, b in
            let ta = totalScore(a.element.id), tb = totalScore(b.element.id)
            return ta == tb ? a.offset < b.offset : ta > tb
        }.map(\.element)
    }

    /// A rough "how close was it" label for the standings screen.
    var raceLabel: String {
        let scores = finalists.map { baseScore($0.id) }
        guard scores.count >= 2 else { return "It's a walkover." }
        let gap = scores[0] - scores[1]
        let swing = Double(players.count * rounds.count) * Self.bonusPerRound
        if gap == 0 { return "Dead heat at the top. The showdown decides everything." }
        if gap <= swing { return "Close race. The showdown can still flip it." }
        return "Someone's out in front… but anything can happen."
    }
}
