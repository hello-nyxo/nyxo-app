import ActivityKit
import Foundation

/// Keep in sync with modules/bedtime-activity/ios/BedtimeAttributes.swift —
/// ActivityKit matches the app's activity to this widget structurally.
struct BedtimeAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var bedtime: Date
    var wind: Date
    var fi: Bool
    var phase: String
    var subtitle: String
  }
}
