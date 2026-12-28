import ActivityKit
import SwiftUI
import WidgetKit

@main
enum NyxoWidgetsMain {
  @MainActor static func main() {
    if #available(iOS 18.0, *) {
      NyxoMirroredWidgets.main()
    } else {
      NyxoWidgets.main()
    }
  }
}

@available(iOS 18.0, *)
struct NyxoMirroredWidgets: WidgetBundle {
  var body: some Widget {
    EveningWidget()
    MirroredLiveActivity()
  }
}

struct NyxoWidgets: WidgetBundle {
  var body: some Widget {
    EveningWidget()
    BedtimeLiveActivity()
  }
}

private typealias State = BedtimeAttributes.ContentState

private func deadline(_ s: State, _ stale: Bool) -> Date {
  s.wind > Date() && !stale ? s.wind : s.bedtime
}

private struct Countdown: View {
  let target: Date
  var body: some View {
    Text(timerInterval: target.addingTimeInterval(-86400)...target, countsDown: true)
      .monospacedDigit().lineLimit(1).minimumScaleFactor(0.6)
  }
}

@available(iOS 18.0, *)
struct WristCountdown: View {
  let state: BedtimeAttributes.ContentState
  let stale: Bool
  var body: some View {
    let end = deadline(state, stale)
    let early = end == state.wind
    VStack(alignment: .leading, spacing: 3) {
      Text(early ? (state.fi ? "Omaa aikaa" : "Time for you") :
          (state.fi ? "Nukkumaan" : "Bedtime")).font(.caption.weight(.medium))
      Countdown(target: end).font(.system(.title3, design: .rounded).bold())
      Text(end, style: .time).font(.caption2).foregroundStyle(.secondary)
    }
  }
}

@available(iOS 18.0, *)
private struct ActivityLayout: View {
  @Environment(\.activityFamily) var family
  let state: BedtimeAttributes.ContentState
  let stale: Bool
  var body: some View {
    if family == .small {
      WristCountdown(state: state, stale: stale)
    } else {
      LockScreenView(state: state, stale: stale)
    }
  }
}

@available(iOS 18.0, *)
struct MirroredLiveActivity: Widget {
  var body: some WidgetConfiguration {
    BedtimeLiveActivity().body.supplementalActivityFamilies([.small])
  }
}

struct BedtimeLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: BedtimeAttributes.self) { context in
      Group {
        if #available(iOS 18.0, *) {
          ActivityLayout(state: context.state, stale: context.isStale)
        } else {
          LockScreenView(state: context.state, stale: context.isStale)
        }
      }
        .padding(12).background(LinearGradient(colors: [.indigo.opacity(0.45), .black],
            startPoint: .topLeading, endPoint: .bottomTrailing))
        .activityBackgroundTint(.black)
    } dynamicIsland: { context in
      let s = context.state
      let end = deadline(s, context.isStale)
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: "moon.stars.fill").foregroundStyle(.orange)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(s.bedtime, style: .time).font(.headline)
        }
        DynamicIslandExpandedRegion(.bottom) {
          LockScreenView(state: s, stale: context.isStale)
        }
      } compactLeading: {
        Image(systemName: "moon.stars.fill").foregroundStyle(.orange)
      } compactTrailing: {
        Countdown(target: end).font(.caption2).frame(width: 56)
      } minimal: {
        Image(systemName: "moon.stars.fill").foregroundStyle(.orange)
      }
    }
  }
}

struct LockScreenView: View {
  let state: BedtimeAttributes.ContentState
  var stale: Bool = false
  var body: some View {
    let end = deadline(state, stale)
    let early = end == state.wind
    let fi = state.fi
    VStack(alignment: .leading, spacing: 5) {
      HStack {
        Label(early ? (fi ? "Omaa aikaa" : "Time for you") : (fi ? "Nukkumaan" : "Bedtime"), systemImage: "moon.stars.fill")
        Spacer()
        Text(end, style: .time)
      }.font(.subheadline)
      HStack {
        Countdown(target: end).font(.system(.largeTitle, design: .rounded).bold())
        Spacer()
        if early {
          Text("\(fi ? "Nukkumaan" : "Bed by") \(state.bedtime, style: .time)").font(.caption).fixedSize()
        }
      }
      if !state.subtitle.isEmpty { Text(state.subtitle).lineLimit(1).font(.caption) }
    }.foregroundStyle(.white)
  }
}
