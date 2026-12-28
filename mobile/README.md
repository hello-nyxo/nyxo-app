# Nyxo for iPhone

Plan an evening, review Apple Health sleep records and follow a four-week course in English or Finnish. Nyxo uses Expo SDK 58 (58.1.4), Expo Router, React Native 0.88.2, React 19.3, Redux Toolkit and styled-components. It works without a Nyxo account. Apple Health supplies the sleep records. The app keeps settings, evening check-ins, travel plans and course progress on the device. It uses RevenueCat for in-app subscriptions when configured.

See [Evening planning](docs/Evenings.md) for the time budget, optional app limits, weekly experiments, four-week habit comparisons and device tests.

See the [morning recap](docs/Morning.md) for Health permissions, overnight measurements and the exercise comparison.

See [Evening light](art/sky/README.md) to edit the interactive Blender scene or regenerate the offline preview.

## What contributors can try

- **Tonight** counts down to wind-down and bedtime. Check whether an activity fits, shorten one evening and mark when you turn the lights out. Choose one small habit and mark it done for the evening, even without Apple Health. The native targets support a Live Activity, widgets and optional Screen Time limits.
- **Sleep** shows every recorded night, with 7, 14 and 30-day trends and a date picker for older nights. All of it is free. You can erase routine check-ins separately. Health access is optional. Release builds request only read permission. The test-only sample generator needs write access.
- **Coaching** starts with a separate introduction and a free first week. Weeks two through four, travel shift plans and the habit comparison use the single entitlement `pro`.
- **Profile → Your data** lists every record, exports it as JSON or CSV with the full Apple Health sleep history, and erases what Nyxo stores. Records are never pruned by age.
- **Preview** uses synthetic lessons. Development builds and the simulator support a local test unlock. Price estimates shown in the demo cannot initiate checkout. A demo never requires production credentials. Test data and private content stay separate.

## Run locally

Use Node 22, npm, Xcode and CocoaPods. Use a native build for HealthKit, Apple purchases and Live Activities. Expo Go lacks these native targets. On a Mac with the existing **iPhone 18 Pro** simulator, run from this directory.

```sh
npm ci
npx expo prebuild -p ios --no-install
(cd ios && pod install)
xcodebuild -workspace ios/Nyxo.xcworkspace -scheme Nyxo -configuration Debug \
  -destination 'platform=iOS Simulator,name=iPhone 18 Pro' \
  -derivedDataPath "$PWD/ios/build/DerivedData" CODE_SIGN_IDENTITY=-
xcrun simctl install "iPhone 18 Pro" "ios/build/DerivedData/Build/Products/Debug-iphonesimulator/Nyxo.app"
npx expo start --localhost --port 8081
```

Open the app in the booted simulator or run `xcrun simctl launch "iPhone 18 Pro" fi.nyxo.app` in a second terminal. SDK 58 generates the scene configuration and builds in paths with spaces. For a self-contained simulator preview, use Release in the build command, install from Release-iphonesimulator and skip the Metro step. All screenshots for review must use the sample edition.

## Local checks

```sh
npm run check:public
npm run typecheck
npm run lint
npm test -- --runInBand
```

Tests use synthetic documents and a mocked purchase SDK. A passing run does not exercise Apple billing, entitlements on a real device or delivery of notifications. See [Contributing](CONTRIBUTING.md).

## Maintainer build

Metro loads `src/data/coaching.sample.ts` by default. When an authorised private export exists at the ignored path `src/data/coaching-content.json`, Metro selects that file for the app. Restart Metro with a clean cache when changing editions. Keep proprietary material, environment files, release bundles, logs and screenshots of real lessons outside public Git.

The private export uses version 2, five ordered sections including the introduction, and both languages. Authorised maintainers can refresh it with `node scripts/export-contentful.mjs` and the private `CONTENTFUL_SPACE` and `CONTENTFUL_ACCESS_TOKEN` environment variables. Never put those in Expo public variables.

Set `EXPO_PUBLIC_REVENUECAT_IOS_KEY` to the iOS public SDK key at build time. For a development Test Store use a test key instead. Without the release course, store checkout is disabled. Offer monthly and annual packages in the current offering, both granting `pro`. The app uses the store's price strings. See [RevenueCat customer information](https://www.revenuecat.com/docs/customers/customer-info) and [Expo environment variables](https://docs.expo.dev/guides/environment-variables/).

Run `npm run check:release` in a private local checkout before distributing. It rejects missing or sample content and an absent iOS key. On a remote EAS production builder the post-install hook accepts `NYXO_COACHING_FILE` as a private file path and requires the same checks. Verify the approved private delivery mechanism and file size with your builder. Keep the public branch free of release material. Local and remote checks are safeguards, not proof of working billing.

Before a device release, configure the approved Apple team and capabilities for the app and widget, EAS project and submission identifiers. Review the store metadata, links and privacy disclosures, then test on device. The native folders are generated. Do not commit them.

## Licence

The [GPL-3.0 licence](../LICENSE.md) covers the app code. The proprietary coaching programme is supplied separately and is excluded from the public repository.
