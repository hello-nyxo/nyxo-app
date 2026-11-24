# Nyxo — Better Sleep 💤

Nyxo keeps your sleep schedule. It reads the sleep your iPhone and Apple
Watch already track, tells you when to go to bed — on your Lock Screen,
with a Live Activity — coaches you through a four-week program, and walks
your bedtime across time zones when you travel.

Built with Expo (SDK 57), Expo Router, React Native, Redux Toolkit, and
styled-components. **Local-first: no accounts, no backend.** HealthKit is
the single source of truth for sleep data; coaching content is bundled at
build time; RevenueCat handles the Pro subscription.

## Features

- **Tonight** — target bedtime, wind-down countdown, goal schedule
- **Bedtime Live Activity** — Lock Screen + Dynamic Island countdown
  (wind-down → bedtime → overtime), iOS 16.2+
- **Sleep** — HealthKit import, 24-hour clock visualization, trends,
  manual entry (written back to HealthKit)
- **Coaching** — 4-week program, bundled offline, English + Finnish
- **Jet lag** — deterministic shift plans (east ≤ 1 h/day earlier,
  west ≤ 1.5 h/day later) that drive the bedtime engine while you travel
- **Nyxo Pro** — RevenueCat subscription gating coaching weeks 2–4,
  jet lag plans, and full history

## Getting started

```sh
npm install
npx expo prebuild -p ios   # generates ios/ (CNG — native projects are not committed)
npx expo run:ios           # build + run on simulator
```

HealthKit and Live Activities require a dev client or release build — they
do not work in Expo Go.

### Configuration

Secrets live in the environment (see `src/config/Config.ts`):

- `SENTRY_DSN` — crash reporting (optional)
- `REVENUE_CAT` — RevenueCat public API key; without it the app runs with
  purchases disabled and everything free-tier
- `CONTENTFUL_SPACE` / `CONTENTFUL_ACCESS_TOKEN` — only needed to refresh
  the bundled coaching content: `node scripts/export-contentful.mjs`

For device builds, set `ios.appleTeamId` in `app.json`
(required by the widget-extension target).

## Development

```sh
npm run typecheck   # tsc
npm run lint        # eslint
npm test            # jest (pure domain logic is unit-tested)
```

Key directories:

| Path | What |
| --- | --- |
| `app/` | Expo Router routes (tabs: Tonight, Sleep, Coaching, Profile) |
| `src/helpers/` | Pure domain logic: bedtime engine, jet lag planner, sleep normalizers — all unit-tested |
| `src/services/` | HealthKit, notifications, RevenueCat, Live Activity orchestration |
| `modules/bedtime-activity/` | Local Expo module (Swift) wrapping ActivityKit |
| `targets/bedtime-widget/` | Widget extension (SwiftUI Live Activity), linked via @bacons/apple-targets |
| `src/data/` | Bundled coaching content + destinations |
| `src/legacy/` | Code staged for later phases (excluded from builds) — see its README |

## License

See [LICENSE.md](LICENSE.md).
