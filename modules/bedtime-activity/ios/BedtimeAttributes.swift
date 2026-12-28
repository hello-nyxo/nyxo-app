import ActivityKit
import Foundation

/// Shared shape of the bedtime Live Activity. An identical definition lives
/// in targets/bedtime-widget/ — ActivityKit matches attributes structurally
/// (by type name + Codable layout), so keep the two files in sync.
@available(iOS 16.2, *)
struct BedtimeAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    /// Tonight's target bedtime
    var bedtime: Date
    var wind: Date
    var fi: Bool
    /// "winddown" | "overtime"
    var phase: String
    /// One-line context, e.g. "Day 2 of your Lisbon shift plan"
    var subtitle: String
  }
}
