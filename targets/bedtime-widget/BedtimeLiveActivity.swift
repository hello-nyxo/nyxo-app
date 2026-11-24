import ActivityKit
import SwiftUI
import WidgetKit

@main
struct NyxoWidgets: WidgetBundle {
  var body: some Widget {
    BedtimeLiveActivity()
  }
}

/// Mirrors src/styles/themes.ts `palette` — keep in sync.
private extension Color {
  static let nyxoViolet = Color(red: 0.545, green: 0.486, blue: 0.965)   // #8B7CF6
  static let nyxoPink = Color(red: 0.925, green: 0.282, blue: 0.600)     // #EC4899
  static let nyxoAmber = Color(red: 0.961, green: 0.647, blue: 0.141)    // #F5A524
  static let nightTop = Color(red: 0.165, green: 0.122, blue: 0.369)     // #2A1F5E
  static let nightBottom = Color(red: 0.051, green: 0.039, blue: 0.110)  // #0D0A1C
  static let overtimeTop = Color(red: 0.290, green: 0.102, blue: 0.227)  // #4A1A3A
}

/// The signature gradient: violet → pink → amber.
private let brandGradient = LinearGradient(
  colors: [.nyxoViolet, .nyxoPink, .nyxoAmber],
  startPoint: .leading,
  endPoint: .trailing
)

struct BedtimeLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: BedtimeAttributes.self) { context in
      LockScreenView(state: context.state)
        .padding(16)
        .background(
          LinearGradient(
            colors: [
              context.state.phase == "overtime" ? .overtimeTop : .nightTop,
              .nightBottom
            ],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
          )
        )
        .activityBackgroundTint(.nightBottom.opacity(0.9))
        .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Label {
            Text(context.state.phase == "overtime" ? "Past bedtime" : "Wind-down")
              .font(.caption)
              .foregroundStyle(.secondary)
          } icon: {
            Image(systemName: "moon.stars.fill")
              .foregroundStyle(brandGradient)
          }
        }
        DynamicIslandExpandedRegion(.trailing) {
          BedByPill(bedtime: context.state.bedtime)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            // style: .timer counts down to bedtime, then up past it —
            // no activity updates needed for the T-0 transition.
            Text(context.state.bedtime, style: .timer)
              .font(.title2.weight(.semibold))
              .monospacedDigit()
            if context.state.phase != "overtime" {
              TimeProgressBar(state: context.state)
            }
            if !context.state.subtitle.isEmpty {
              Text(context.state.subtitle)
                .font(.caption2)
                .foregroundStyle(.secondary)
            }
          }
        }
      } compactLeading: {
        Image(systemName: "moon.stars.fill")
          .foregroundStyle(brandGradient)
      } compactTrailing: {
        Text(context.state.bedtime, style: .timer)
          .font(.caption2.weight(.medium))
          .monospacedDigit()
          .frame(maxWidth: 56)
          .multilineTextAlignment(.trailing)
      } minimal: {
        Image(systemName: "moon.stars.fill")
          .foregroundStyle(brandGradient)
      }
      .keylineTint(.nyxoViolet)
    }
  }
}

private struct BedByPill: View {
  let bedtime: Date

  var body: some View {
    HStack(spacing: 4) {
      Text("bed by")
        .font(.caption2)
        .foregroundStyle(.secondary)
      Text(bedtime, style: .time)
        .font(.caption.weight(.bold))
    }
    .padding(.horizontal, 8)
    .padding(.vertical, 3)
    .background(Capsule().fill(Color.nyxoViolet.opacity(0.25)))
  }
}

/// Determinate only while heading toward bedtime; the bar clamps at full
/// once the interval ends, so it stays truthful without updates.
private struct TimeProgressBar: View {
  let state: BedtimeAttributes.ContentState

  var body: some View {
    if state.bedtime > Date() {
      ProgressView(timerInterval: Date()...state.bedtime, countsDown: true) {
        EmptyView()
      } currentValueLabel: {
        EmptyView()
      }
      .tint(brandGradient)
    }
  }
}

struct LockScreenView: View {
  let state: BedtimeAttributes.ContentState

  private var isOvertime: Bool { state.phase == "overtime" }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack {
        Label {
          Text(isOvertime ? "Past bedtime · Nyxo" : "Wind-down · Nyxo")
            .font(.footnote.weight(.medium))
            .foregroundStyle(.white.opacity(0.72))
        } icon: {
          Image(systemName: "moon.stars.fill")
            .foregroundStyle(brandGradient)
        }
        Spacer()
        BedByPill(bedtime: state.bedtime)
          .foregroundStyle(.white)
      }

      HStack(alignment: .firstTextBaseline) {
        Text(state.bedtime, style: .timer)
          .font(.system(size: 38, weight: .semibold, design: .rounded))
          .monospacedDigit()
          .foregroundStyle(.white)
          .contentTransition(.numericText())
        Spacer()
        Text(isOvertime ? "of sleep traded away" : "to bedtime")
          .font(.footnote)
          .foregroundStyle(.white.opacity(0.72))
      }

      TimeProgressBar(state: state)

      if !state.subtitle.isEmpty {
        Text(state.subtitle)
          .font(.caption2)
          .foregroundStyle(.white.opacity(0.5))
      }
    }
    .accessibilityElement(children: .combine)
    .accessibilityLabel(
      isOvertime
        ? "Past bedtime. Bedtime was \(state.bedtime.formatted(date: .omitted, time: .shortened))."
        : "Wind-down. Bed by \(state.bedtime.formatted(date: .omitted, time: .shortened))."
    )
  }
}
