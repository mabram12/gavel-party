import SwiftUI

struct SetupView: View {
    @EnvironmentObject private var engine: GameEngine
    @EnvironmentObject private var store: Store
    @Environment(\.exitGame) private var exitGame
    @State private var newOption = ""
    @State private var showStore = false
    @FocusState private var focused: Bool

    var body: some View {
        VStack(spacing: 0) {
            header
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    questionSection
                    decksSection
                    optionsSection
                    playersSection
                    roundsSection
                }
                .padding(20)
            }
            .scrollDismissesKeyboard(.interactively)
            Button {
                focused = false
                Haptics.thud()
                engine.start()
            } label: {
                Text(engine.canStart ? "Let the trial begin" : "Need 2+ options and 2+ players")
            }
            .buttonStyle(BigButtonStyle(color: engine.canStart ? Theme.gold : Theme.card,
                                        textColor: engine.canStart ? .black : .white.opacity(0.6)))
            .disabled(!engine.canStart)
            .padding(20)
        }
        .sheet(isPresented: $showStore) { StoreView() }
    }

    private var header: some View {
        HStack {
            Button { exitGame() } label: { Image(systemName: "xmark").font(.headline) }
                .foregroundStyle(.white.opacity(0.7))
            Spacer()
            Text("New decision").font(.headline)
            Spacer()
            Image(systemName: "xmark").font(.headline).hidden()
        }
        .padding(.horizontal, 20).padding(.top, 12)
    }

    private func sectionTitle(_ text: String) -> some View {
        Text(text.uppercased()).font(.caption.weight(.bold)).foregroundStyle(Theme.gold)
    }

    private var questionSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            sectionTitle("The question")
            TextField("What are we deciding?", text: $engine.question)
                .font(.title3.weight(.semibold))
                .focused($focused)
                .card()
        }
    }

    private var decksSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            sectionTitle("Quick decks")
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(Deck.all) { deck in
                        let locked = deck.isPremium && !store.isPremium
                        Button {
                            if locked { showStore = true } else { Haptics.tap(); engine.apply(deck) }
                        } label: {
                            HStack(spacing: 6) {
                                Text(deck.emoji)
                                Text(deck.name).font(.subheadline.weight(.semibold))
                                if locked { Image(systemName: "lock.fill").font(.caption) }
                            }
                            .padding(.horizontal, 14).padding(.vertical, 10)
                            .background(Theme.card, in: Capsule())
                            .opacity(locked ? 0.6 : 1)
                        }
                        .foregroundStyle(.white)
                    }
                }
            }
        }
    }

    private var optionsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            sectionTitle("Options (\(engine.options.count)/10)")
            VStack(spacing: 0) {
                ForEach(engine.options) { option in
                    HStack {
                        Text(option.title)
                        Spacer()
                        Button {
                            engine.options.removeAll { $0.id == option.id }
                        } label: {
                            Image(systemName: "minus.circle.fill").foregroundStyle(Theme.pink)
                        }
                    }
                    .padding(.vertical, 10)
                    Divider().overlay(Color.white.opacity(0.1))
                }
                HStack {
                    TextField("Add an option", text: $newOption)
                        .focused($focused)
                        .submitLabel(.done)
                        .onSubmit(add)
                    Button(action: add) {
                        Image(systemName: "plus.circle.fill").font(.title2).foregroundStyle(Theme.gold)
                    }
                    .disabled(newOption.trimmingCharacters(in: .whitespaces).isEmpty || engine.options.count >= 10)
                }
                .padding(.top, 10)
            }
            .card()
        }
    }

    private func add() {
        engine.addOption(newOption)
        newOption = ""
    }

    private var playersSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            sectionTitle("Who's deciding? (\(engine.cleanPlayers.count))")
            VStack(spacing: 10) {
                ForEach(engine.players.indices, id: \.self) { index in
                    HStack {
                        Image(systemName: "person.fill").foregroundStyle(Theme.cyan)
                        TextField("Player \(index + 1)", text: Binding(
                            get: { index < engine.players.count ? engine.players[index] : "" },
                            set: { if index < engine.players.count { engine.players[index] = $0 } }))
                            .focused($focused)
                            .textInputAutocapitalization(.words)
                        if engine.players.count > 2 {
                            Button {
                                engine.players.remove(at: index)
                            } label: {
                                Image(systemName: "minus.circle.fill").foregroundStyle(Theme.pink)
                            }
                        }
                    }
                }
                if engine.players.count < 10 {
                    Button {
                        engine.players.append("")
                    } label: {
                        Label("Add player", systemImage: "plus").font(.subheadline.weight(.semibold))
                    }
                    .foregroundStyle(Theme.gold)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .card()
        }
    }

    private var roundsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            sectionTitle("Showdown mini-games")
            VStack(spacing: 12) {
                ForEach(MiniGameKind.allCases) { kind in
                    let locked = kind.isPremium && !store.isPremium
                    let on = engine.rounds.contains(kind)
                    Button {
                        if locked { showStore = true; return }
                        Haptics.tap()
                        if on { engine.rounds.removeAll { $0 == kind } } else { engine.rounds.append(kind) }
                    } label: {
                        HStack(spacing: 12) {
                            Text(kind.emoji).font(.title2)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(kind.title).font(.headline)
                                Text(kind.blurb).font(.caption).foregroundStyle(.white.opacity(0.65))
                                    .multilineTextAlignment(.leading)
                            }
                            Spacer()
                            Image(systemName: locked ? "lock.fill" : (on ? "checkmark.circle.fill" : "circle"))
                                .font(.title3)
                                .foregroundStyle(on ? Theme.gold : .white.opacity(0.5))
                        }
                    }
                    .foregroundStyle(.white)
                }
                Text(engine.rounds.isEmpty
                     ? "No mini-games: straight to the verdict."
                     : "Each player's score powers up their favourite finalist.")
                    .font(.caption).foregroundStyle(.white.opacity(0.6))
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .card()
        }
    }
}
