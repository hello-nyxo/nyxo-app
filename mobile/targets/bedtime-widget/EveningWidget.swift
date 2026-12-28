import SwiftUI
import WidgetKit

struct EveningEntry: TimelineEntry {
  var date: Date
  var wind: Date?
  var bed: Date?
  var fi: Bool
}

struct EveningProvider: TimelineProvider {
  func placeholder(in context: Context) -> EveningEntry {
    let now = Date()
    return EveningEntry(date: now, wind: now.addingTimeInterval(5400),
                        bed: now.addingTimeInterval(7200), fi: false)
  }

  func getSnapshot(in context: Context, completion: @escaping (EveningEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : entries()[0])
  }

  func entries() -> [EveningEntry] {
    let prefs = UserDefaults(suiteName: "group.fi.nyxo.app")
    let fi = prefs?.bool(forKey: "fi") ?? false
    let dates = (prefs?.array(forKey: "eveningTimes") as? [Double] ?? []).map {
      Date(timeIntervalSince1970: $0 / 1000)
    }
    let now = Date()
    var entries: [EveningEntry] = []
    var next = now
    for i in stride(from: 0, to: dates.count - dates.count%2, by: 2) {
      let wind = dates[i], bed = dates[i+1]
      guard bed > next else { continue }
      if wind > next { entries.append(EveningEntry(date: next, wind: wind, bed: bed, fi: fi)) }
      entries.append(EveningEntry(date: max(wind, next), wind: wind, bed: bed, fi: fi))
      entries.append(EveningEntry(date: bed, wind: wind, bed: bed, fi: fi))
      next = bed.addingTimeInterval(90*60)
    }
    entries.append(EveningEntry(date: next, fi: fi))
    return entries
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<EveningEntry>) -> Void) {
    completion(Timeline(entries: entries(), policy: .atEnd))
  }
}

struct EveningTile: View {
  @Environment(\.widgetFamily) var family
  let entry: EveningEntry
  var body: some View {
    let fi = entry.fi
    VStack(alignment: .leading, spacing: 5) {
      if let bed = entry.bed, let wind = entry.wind {
        let early = entry.date < wind
        let late = entry.date >= bed
        Label(early ? (fi ? "Omaa aikaa" : "Time for you") :
          (late ? (fi ? "Nukkumaan" : "Bedtime") : (fi ? "Rauhoitu" : "Wind down")),
          systemImage: "moon.stars.fill").font(.caption.weight(.medium))
        if late {
          Text(bed, style: .time).font(.title3.bold())
        } else {
          Text(timerInterval: entry.date...(early ? wind : bed), countsDown: true)
            .monospacedDigit().font(.system(.title2, design: .rounded).bold())
        }
        if family != .accessoryRectangular {
          Text("\(fi ? "Nukkumaan" : "Bed by") \(bed, style: .time)").font(.caption)
        }
      } else {
        Label(fi ? "Avaa Nyxo" : "Open Nyxo", systemImage: "moon.stars.fill")
      }
    }.minimumScaleFactor(0.7).lineLimit(1)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
      .foregroundStyle(.white)
      .widgetURL(URL(string: "nyxo:///"))
  }
}

struct EveningWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "NyxoEvening", provider: EveningProvider()) { entry in
      let sky = LinearGradient(colors: [Color(red: 0.39,green: 0.31,blue: 0.66),Color(red: 0.09,green: 0.06,blue: 0.19)], startPoint: .topTrailing, endPoint: .bottomLeading)
      if #available(iOS 17.0, *) {
        EveningTile(entry: entry).containerBackground(for: .widget) { sky }
      } else {
        EveningTile(entry: entry).padding(10).background(sky)
      }
    }
    .configurationDisplayName("Nyxo")
    .description("Tonight · Tänä yönä")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
  }
}
