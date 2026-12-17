import StoreKit
import SwiftUI

/// StoreKit 2 one-time "Party Pack" unlock, plus a hidden tester unlock for
/// sideloaded builds (which cannot make App Store purchases).
@MainActor
final class Store: ObservableObject {
    static let partyPackID = "com.mabram12.gavel.partypack"
    private static let devKey = "gavel.devUnlocked"

    @Published private(set) var product: Product?
    @Published private(set) var purchased = false
    @Published var lastError: String?
    @Published var devUnlocked: Bool {
        didSet { UserDefaults.standard.set(devUnlocked, forKey: Self.devKey) }
    }

    var isPremium: Bool { purchased || devUnlocked }

    private var updates: Task<Void, Never>?

    init() {
        devUnlocked = UserDefaults.standard.bool(forKey: Self.devKey)
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                    await self?.refresh()
                }
            }
        }
    }

    func load() async {
        do {
            product = try await Product.products(for: [Self.partyPackID]).first
        } catch {
            product = nil
        }
        await refresh()
    }

    func refresh() async {
        var owned = false
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.productID == Self.partyPackID, t.revocationDate == nil {
                owned = true
            }
        }
        purchased = owned
    }

    func buy() async {
        guard let product else {
            lastError = "The store isn't available right now. Sideloaded builds can use the tester unlock in Settings."
            return
        }
        do {
            let result = try await product.purchase()
            if case .success(let verification) = result, case .verified(let t) = verification {
                await t.finish()
                purchased = true
            }
        } catch {
            lastError = error.localizedDescription
        }
    }

    func restore() async {
        do { try await AppStore.sync() } catch { lastError = error.localizedDescription }
        await refresh()
    }
}
