import DeviceActivity
import FamilyControls
import ManagedSettings
import SwiftUI
import UIKit
import WidgetKit

@available(iOS 16.0, *)
@MainActor
enum EveningControl {
  static let name = "NyxoWindDown"
  static let prefs = UserDefaults(suiteName: "group.fi.nyxo.app")
  static let monitor = DeviceActivityName(name)
  static let store = ManagedSettingsStore(named: .init(name))
  static let key = "windDownSelection"
  static let center = DeviceActivityCenter()
  static var selecting = false

  static func status() -> String {
    guard AuthorizationCenter.shared.authorizationStatus == .approved else {
      if prefs?.data(forKey: key) != nil { disable() }
      return "off"
    }
    guard prefs?.data(forKey: key) != nil else { return "off" }
    return center.activities.contains(monitor) ? "on" : "failed"
  }

  static func disable() {
    prefs?.removeObject(forKey: key)
    prefs?.removeObject(forKey: "window")
    center.stopMonitoring([monitor])
    store.clearAllSettings()
  }

  static func schedule(_ bed: Int, _ length: Int, _ data: Data) -> String {
    guard let prefs, (0..<1440).contains(bed), (15...720).contains(length) else {
      disable()
      return "failed"
    }
    let start = (bed - length + 1440) % 1440
    let window = "\(start)-\(bed)"
    if prefs.data(forKey: key) == data && prefs.string(forKey: "window") == window &&
       center.activities.contains(monitor) { return "on" }
    disable()
    prefs.set(data, forKey: key)
    prefs.set(window, forKey: "window")
    let schedule = DeviceActivitySchedule(
      intervalStart: DateComponents(hour: start/60, minute: start%60),
      intervalEnd: DateComponents(hour: bed/60, minute: bed%60),
      repeats: true)
    do {
      try center.startMonitoring(monitor, during: schedule)
      return "on"
    } catch {
      disable()
      return "failed"
    }
  }

  static func update(_ bed: Int, _ length: Int) -> String {
    guard AuthorizationCenter.shared.authorizationStatus == .approved,
          let data = prefs?.data(forKey: key) else { return status() }
    return schedule(bed, length, data)
  }

  static func pick(_ bed: Int, _ length: Int, _ fi: Bool) async -> String {
    guard !selecting else { return "busy" }
    selecting = true
    defer { selecting = false }
    do {
      try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
    } catch { return "denied" }
    guard AuthorizationCenter.shared.authorizationStatus == .approved,
          let scene = UIApplication.shared.connectedScenes.compactMap({$0 as? UIWindowScene})
            .first(where: { $0.activationState == .foregroundActive }),
          var presenter = scene.windows.first(where: { $0.isKeyWindow })?.rootViewController
    else { return "denied" }
    while let next = presenter.presentedViewController { presenter = next }
    let current = prefs?.data(forKey: key).flatMap {
      try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: $0)
    } ?? FamilyActivitySelection()
    let chosen: FamilyActivitySelection? = await withCheckedContinuation { continuation in
      let host = UIHostingController(rootView: AnyView(EmptyView()))
      host.isModalInPresentation = true
      var finished = false
      host.rootView = AnyView(WindDownPicker(selection: current, fi: fi) { [weak host] choice in
        guard !finished else { return }
        finished = true
        host?.dismiss(animated: true)
        continuation.resume(returning: choice)
      })
      presenter.present(host, animated: true)
    }
    guard let chosen else { return status() }
    if chosen.applicationTokens.isEmpty && chosen.categoryTokens.isEmpty && chosen.webDomainTokens.isEmpty {
      disable()
      return "off"
    }
    guard let data = try? PropertyListEncoder().encode(chosen) else { return "failed" }
    return schedule(bed, length, data)
  }
}

@available(iOS 16.0, *)
private struct WindDownPicker: View {
  @State var selection: FamilyActivitySelection
  let fi: Bool
  let finish: (FamilyActivitySelection?) -> Void
  var body: some View {
    NavigationStack {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle(fi ? "Rauhoittuminen" : "Wind-down")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button(fi ? "Peru" : "Cancel") { finish(nil) }
          }
          ToolbarItem(placement: .confirmationAction) {
            Button(fi ? "Tallenna" : "Save") { finish(selection) }
          }
        }
    }
  }
}
