import SwiftUI

struct HomeView: View {
    var onNew: () -> Void
    @EnvironmentObject private var store: Store
    @State private var showStore = false
    @State private var showSettings = false
    @State private var wobble = false

    var body: some View {
        VStack(spacing: 24) {
            HStack {
                Spacer()
                Button { showSettings = true } label: {
                    Image(systemName: "gearshape.fill").font(.title3).foregroundStyle(.white.opacity(0.7))
                }
            }
            Spacer()
            Text("🔨")
                .font(.system(size: 96))
                .rotationEffect(.degrees(wobble ? -18 : 12), anchor: .bottomTrailing)
                .animation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true), value: wobble)
                .onAppear { wobble = true }
            VStack(spacing: 8) {
                Text("Gavel").font(.system(size: 54, weight: .black, design: .rounded))
                Text("Stop arguing. Start playing.")
                    .font(.title3.weight(.semibold)).foregroundStyle(Theme.gold)
            }
            VStack(alignment: .leading, spacing: 10) {
                step("1", "Add the options and who's playing.")
                step("2", "Pass the phone. Everyone secretly ranks and gets one veto.")
                step("3", "Finalists battle it out in mini-games.")
                step("4", "Dramatic reveal. The gavel's decision is final.")
            }
            .card()
            Spacer()
            Button("New decision", action: onNew).buttonStyle(BigButtonStyle())
            if !store.isPremium {
                Button { showStore = true } label: {
                    Label("Get the Party Pack", systemImage: "sparkles")
                }
                .buttonStyle(BigButtonStyle(color: Theme.card, textColor: .white))
            }
        }
        .padding(24)
        .sheet(isPresented: $showStore) { StoreView() }
        .sheet(isPresented: $showSettings) { SettingsView() }
    }

    private func step(_ n: String, _ text: String) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Text(n).font(.headline.weight(.black)).foregroundStyle(.black)
                .frame(width: 26, height: 26).background(Theme.gold, in: Circle())
            Text(text).font(.subheadline)
        }
    }
}
