import SwiftUI

struct StoreView: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ZStack {
            GavelBackground()
            ScrollView {
                VStack(spacing: 20) {
                    HStack {
                        Spacer()
                        Button { dismiss() } label: {
                            Image(systemName: "xmark.circle.fill").font(.title2).foregroundStyle(.white.opacity(0.6))
                        }
                    }
                    Text("🎉").font(.system(size: 70))
                    Text("Party Pack").font(.system(size: 40, weight: .black, design: .rounded))
                    Text("One purchase. Every future argument, settled.")
                        .font(.headline).foregroundStyle(Theme.gold).multilineTextAlignment(.center)

                    VStack(alignment: .leading, spacing: 14) {
                        perk("⚡️", "Quick Draw", "Reaction-time showdown. Jump early, score zero.")
                        perk("⏱️", "Hold Your Nerve", "Hold for exactly 3 seconds, blind.")
                        perk("🗂️", "5 extra decks", "Date night, weekend plans, takeout, game night, holidays.")
                        perk("💛", "Support an indie app", "No ads, no subscriptions, ever.")
                    }
                    .card()

                    if store.isPremium {
                        Label("Unlocked. Enjoy!", systemImage: "checkmark.seal.fill")
                            .font(.title3.weight(.bold)).foregroundStyle(Theme.gold)
                    } else {
                        Button {
                            Task { await store.buy() }
                        } label: {
                            Text(store.product.map { "Unlock for \($0.displayPrice)" } ?? "Unlock Party Pack")
                        }
                        .buttonStyle(BigButtonStyle())
                        Button("Restore purchases") { Task { await store.restore() } }
                            .font(.subheadline).foregroundStyle(.white.opacity(0.7))
                    }
                    if let error = store.lastError {
                        Text(error).font(.caption).foregroundStyle(Theme.pink).multilineTextAlignment(.center)
                    }
                }
                .padding(24)
            }
        }
        .preferredColorScheme(.dark)
    }

    private func perk(_ emoji: String, _ title: String, _ detail: String) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Text(emoji).font(.title2)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.headline)
                Text(detail).font(.subheadline).foregroundStyle(.white.opacity(0.7))
            }
        }
    }
}
