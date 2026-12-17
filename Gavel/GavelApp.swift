import SwiftUI

@main
struct GavelApp: App {
    @StateObject private var engine = GameEngine()
    @StateObject private var store = Store()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(engine)
                .environmentObject(store)
                .preferredColorScheme(.dark)
                .task { await store.load() }
        }
    }
}
