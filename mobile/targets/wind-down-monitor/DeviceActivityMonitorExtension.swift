import DeviceActivity
import FamilyControls
import Foundation
import ManagedSettings

final class DeviceActivityMonitorExtension: DeviceActivityMonitor {
  private let store = ManagedSettingsStore(named: .init("NyxoWindDown"))

  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    let prefs = UserDefaults(suiteName: "group.fi.nyxo.app")
    guard activity.rawValue == "NyxoWindDown",
          let data = prefs?.data(forKey: "windDownSelection"),
          let selection = try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data)
    else { store.clearAllSettings(); return }
    store.shield.applications = selection.applicationTokens.isEmpty ? nil : selection.applicationTokens
    store.shield.applicationCategories = selection.categoryTokens.isEmpty ? nil : .specific(selection.categoryTokens)
    store.shield.webDomains = selection.webDomainTokens.isEmpty ? nil : selection.webDomainTokens
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    store.clearAllSettings()
  }
}
