# Morning recap

Open Sleep and choose Connect Apple Health, or Review access if you connected an older version. Select the data you want to share. For later changes, use Nyxo’s entry in the Health app. [Apple’s privacy model](https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data) deliberately leaves the app unable to identify denied read types. An empty result can mean a missing measurement, a permission choice or a watch waiting to sync.

From 04:00 until 13:00 local time, the first tab leads with the current morning. Open Sleep any time and tap a date. Tap the chart for a stage and the nearest heart rate within five minutes. Tap the reading to dismiss it. The strip covers seven dates. The date picker opens any older night and is free.

## What the numbers mean

- The app reads 35 days of sleep. Overlapping records are resolved once per instant. Explicit wake takes priority over sleep. Detailed stages take priority over generic sleep. Gaps remain unmeasured. An in-bed record alone contributes no sleep minutes.
- The recap uses the longest sleep bout by measured minutes, with a new bout after a gap longer than two hours. The app assembles the night before assigning a date, so sleep that crosses noon stays on its wake date. An isolated afternoon nap under two hours stays in history. This model is aimed at overnight sleep and can misrepresent daytime or split schedules. History and the coach report can include other bouts in the same period.
- Overnight readings span the first through last sleep segment, including brief awakenings. Heart rate uses beats per minute, HRV uses SDNN in milliseconds, respiratory rate uses breaths per minute and sleeping wrist temperature uses °C. These are sample means. A wrist reading can span the session. No missing value is estimated.
- The baseline averages eligible nights in the prior 14 days, separately for each measurement. Each comparison needs at least three readings from different nights. The selected night is excluded. Historical views outside the loaded range can show the night without a baseline.
- Exercise uses HealthKit’s Apple Exercise Time total on the preceding local calendar day, cut off at sleep onset if earlier than midnight. A 28-day comparison ending that morning splits known values at 30 minutes and needs three nights in each group. Missing days are excluded. Both comparisons use nights with 2–15 hours of recorded sleep. The threshold is a product choice. The comparison cannot show causation.

## Data handling and checks

Device release builds request read access only. The permission prompt is user initiated. The app reads on connection, on return to the foreground and about every two minutes while active in the morning. Pull down to refresh immediately. No background tracking is required. Failed sleep queries keep the prior in-memory result with a warning. A successful empty read clears it. An optional metric failure leaves other measurements available.

The health, nights and calendar slices are excluded from Redux persistence. The recap has no network calls. Coach report sharing remains separate and omits the new signals. On the simulator, use Sleep → Example nights with Health disconnected. The example uses synthetic records in memory. Confirm real signal availability against the Health app on a paired phone before release.
