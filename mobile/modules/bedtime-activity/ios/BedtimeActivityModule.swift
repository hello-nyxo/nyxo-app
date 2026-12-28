import ActivityKit
import WidgetKit
import Foundation
import ExpoModulesCore

public class BedtimeActivityModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BedtimeActivity")

    AsyncFunction("syncWidgets") { (pairs: [Double], fi: Bool) in
      guard let prefs = UserDefaults(suiteName: "group.fi.nyxo.app") else { return }
      if prefs.array(forKey: "eveningTimes") as? [Double] != pairs || prefs.bool(forKey: "fi") != fi {
        prefs.set(pairs, forKey: "eveningTimes")
        prefs.set(fi, forKey: "fi")
        WidgetCenter.shared.reloadTimelines(ofKind: "NyxoEvening")
      }
    }

    AsyncFunction("blocking") { (action: String, bed: Int, length: Int, fi: Bool) async -> String in
      guard #available(iOS 16.0, *) else { return "unsupported" }
      if action == "choose" { return await EveningControl.pick(bed, length, fi) }
      if action == "disable" { await EveningControl.disable(); return "off" }
      return await EveningControl.update(bed, length)
    }

    Function("areActivitiesEnabled") { () -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      return ActivityAuthorizationInfo().areActivitiesEnabled
    }

    AsyncFunction("startActivity") {
      (bedtimeEpochMs: Double, windEpochMs: Double, fi: Bool, phase: String, subtitle: String) -> Bool in
      NSLog("[BedtimeActivity] startActivity called")
      guard #available(iOS 16.2, *) else {
        NSLog("[BedtimeActivity] iOS too old")
        return false
      }
      let enabled = ActivityAuthorizationInfo().areActivitiesEnabled
      NSLog("[BedtimeActivity] areActivitiesEnabled=%d", enabled)
      guard enabled else { return false }

      let bedtime = Date(timeIntervalSince1970: bedtimeEpochMs / 1000)
      let state = BedtimeAttributes.ContentState(
        bedtime: bedtime,
        wind: Date(timeIntervalSince1970: windEpochMs / 1000),
        fi: fi,
        phase: phase,
        subtitle: subtitle
      )

      // Only one bedtime activity at a time.
      for activity in Activity<BedtimeAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }

      let content = ActivityContent(
        state: state,
        staleDate: state.wind > Date() ? state.wind : bedtime
      )

      do {
        let activity = try Activity.request(
          attributes: BedtimeAttributes(),
          content: content,
          pushType: nil
        )
        NSLog("[BedtimeActivity] requested id=%@", activity.id)
        return true
      } catch {
        NSLog("[BedtimeActivity] request failed: %@", String(describing: error))
        return false
      }
    }

    AsyncFunction("updateActivity") {
      (bedtimeEpochMs: Double, windEpochMs: Double, fi: Bool, phase: String, subtitle: String) in
      guard #available(iOS 16.2, *) else { return }
      let bedtime = Date(timeIntervalSince1970: bedtimeEpochMs / 1000)
      let state = BedtimeAttributes.ContentState(
        bedtime: bedtime,
        wind: Date(timeIntervalSince1970: windEpochMs / 1000),
        fi: fi,
        phase: phase,
        subtitle: subtitle
      )
      let content = ActivityContent(
        state: state,
        staleDate: state.wind > Date() ? state.wind : bedtime
      )
      for activity in Activity<BedtimeAttributes>.activities {
        await activity.update(content)
      }
    }

    AsyncFunction("endActivity") { () in
      guard #available(iOS 16.2, *) else { return }
      for activity in Activity<BedtimeAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
    }

    AsyncFunction("hasActiveActivity") { () -> Bool in
      guard #available(iOS 16.2, *) else { return false }
      return !Activity<BedtimeAttributes>.activities.isEmpty
    }
  }
}
