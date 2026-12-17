import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    @State private var versionTaps = 0
    @State private var showStore = false

    private var version: String {
        let v = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
        let b = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1"
        return "\(v) (\(b))"
    }

    var body: some View {
        NavigationStack {
            List {
                Section("Party Pack") {
                    if store.isPremium {
                        Label("Unlocked", systemImage: "checkmark.seal.fill").foregroundStyle(Theme.gold)
                    } else {
                        Button("See what's inside") { showStore = true }
                    }
                    Button("Restore purchases") { Task { await store.restore() } }
                }

                #if SIDELOAD_BUILD
                Section {
                    Toggle("Tester unlock", isOn: $store.devUnlocked)
                } footer: {
                    Text("Sideloaded builds can't buy from the App Store. This unlocks the Party Pack for testing.")
                }
                #endif

                Section("How scoring works") {
                    Text("Each ballot gives points by rank (last place 0, next 1, and so on). Any vetoed option is out, unless that would leave fewer than two. The top three go to the showdown, where every player's mini-game score adds up to 2 bonus points per round to their favourite finalist.")
                        .font(.footnote)
                }

                Section {
                    HStack {
                        Text("Version")
                        Spacer()
                        Text(version).foregroundStyle(.secondary)
                    }
                    .contentShape(Rectangle())
                    .onTapGesture {
                        versionTaps += 1
                        if versionTaps >= 7 {
                            versionTaps = 0
                            store.devUnlocked.toggle()
                            Haptics.success()
                        }
                    }
                    if store.devUnlocked {
                        Text("Tester unlock is on").font(.caption).foregroundStyle(Theme.gold)
                    }
                }
            }
            .navigationTitle("Settings")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
        .preferredColorScheme(.dark)
        .sheet(isPresented: $showStore) { StoreView() }
    }
}
