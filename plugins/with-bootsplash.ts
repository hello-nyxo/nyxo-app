import {
  AndroidConfig,
  ConfigPlugin,
  IOSConfig,
  createRunOncePlugin,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidManifest,
  withAndroidStyles,
  withAppDelegate,
  withDangerousMod,
  withInfoPlist,
  withMainActivity,
  withPlugins,
  withXcodeProject,
} from "expo/config-plugins";
import { mergeContents } from "@expo/config-plugins/build/utils/generateCode";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { join, resolve } from "path";

/**
 * Native splash: the night background with the icon, "Nyxo" and the byline at the bottom,
 * held until JS says the first screen has content (src/lib/splash.ts). Nyxo is night-only,
 * so splash.json gives both appearances the same colours.
 *
 * The runtime is react-native-bootsplash (MIT): its native module shows the
 * splash as an overlay on the root view and `BootSplash.hide()` fades it out.
 * This plugin replaces the library's own Expo plugin, whose generator only
 * writes one appearance. Everything dark mode needs is plain platform
 * resources, so we write them directly:
 *
 *   Android  values-night colour + drawable-night-* wordmark, resolved by the
 *            DayNight theme bootsplash's Theme.BootSplash already inherits.
 *   iOS      a colour set and an image set with dark-appearance variants in
 *            Images.xcassets, referenced by name from the launch storyboard.
 *
 * Inputs live in assets/bootsplash/: splash.json (colours, brand box) and the
 * pre-rendered wordmark PNGs from `npm run splash`.
 *
 * Replaces expo-splash-screen, which prebuild would otherwise apply on its own
 * (it's in @expo/prebuild-config's auto-plugin list). Registering a no-op
 * run-once plugin under its name, before the auto list runs, skips it.
 */

type Props = { assetsDir: string };

type SplashSpec = {
  brand: { width: number; height: number; bottom: number };
  light: { background: string };
  dark: { background: string };
};

// The Expo template already ships SplashScreen.storyboard, registered in the
// Xcode project with the right file type and set as UILaunchStoryboardName.
// Writing our layout into it avoids a pbxproj edit (and replaces the
// template's version, which points at an image only expo-splash-screen made).
const STORYBOARD = "SplashScreen";
const BRAND_ASSET = "BootSplashBrand";
const BACKGROUND_ASSET = "BootSplashBackground";

const ANDROID_DENSITIES = [
  { scale: 1, dir: "mdpi" },
  { scale: 1.5, dir: "hdpi" },
  { scale: 2, dir: "xhdpi" },
  { scale: 3, dir: "xxhdpi" },
  { scale: 4, dir: "xxxhdpi" },
] as const;
const IOS_SCALES = [1, 2, 3] as const;

function readSpec(projectRoot: string, { assetsDir }: Props): SplashSpec {
  return JSON.parse(readFileSync(resolve(projectRoot, assetsDir, "splash.json"), "utf8"));
}

function wordmark(
  projectRoot: string,
  { assetsDir }: Props,
  appearance: "light" | "dark",
  scale: number
): string {
  const file = resolve(projectRoot, assetsDir, `wordmark-${appearance}@${scale}x.png`);
  if (!existsSync(file)) {
    throw new Error(`[with-bootsplash] Missing ${file}. Run: npm run splash`);
  }
  return file;
}

/** "#RRGGBB" → the 0–1 components an asset catalog colour set wants. */
function catalogColor(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const f = (n: number) => n.toFixed(3);
  return {
    "color-space": "srgb",
    components: { red: f(r), green: f(g), blue: f(b), alpha: "1.000" },
  };
}

const DARK = [{ appearance: "luminosity", value: "dark" }];
const CATALOG_INFO = { author: "xcode", version: 1 };

// MARK: - Shared

const withoutExpoSplashScreen: ConfigPlugin = createRunOncePlugin(
  (config) => config,
  "expo-splash-screen",
  "skip"
);

// MARK: - Android

const withAndroidAssets: ConfigPlugin<Props> = (config, props) =>
  withDangerousMod(config, [
    "android",
    (config) => {
      const { projectRoot, platformProjectRoot } = config.modRequest;
      const res = join(platformProjectRoot, "app/src/main/res");

      for (const { scale, dir } of ANDROID_DENSITIES) {
        for (const [appearance, qualifier] of [
          ["light", `drawable-${dir}`],
          ["dark", `drawable-night-${dir}`],
        ] as const) {
          mkdirSync(join(res, qualifier), { recursive: true });
          copyFileSync(
            wordmark(projectRoot, props, appearance, scale),
            join(res, qualifier, "bootsplash_brand.png")
          );
        }
      }

      // Template leftover that draws expo-splash-screen's logo on its
      // background. Nothing references it (the adaptive icon uses
      // @color/iconBackground), but it's compiled, and with that plugin
      // skipped its two resources no longer exist.
      rmSync(join(res, "drawable", "ic_launcher_background.xml"), { force: true });

      // No centre logo: the design is the wordmark alone. Theme.BootSplash
      // needs *a* drawable for it (and Android 12+ draws it as the animated
      // icon), and the library's own transparent pixel is a private resource.
      mkdirSync(join(res, "drawable"), { recursive: true });
      writeFileSync(
        join(res, "drawable", "bootsplash_logo.xml"),
        `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="@android:color/transparent" />
  <size android:width="1dp" android:height="1dp" />
</shape>
`
      );
      return config;
    },
  ]);

const withAndroidBackground: ConfigPlugin<Props> = (config, props) => {
  config = withAndroidColors(config, (config) => {
    const { light } = readSpec(config.modRequest.projectRoot, props);
    // Template leftover alongside TEMPLATE_SPLASH_THEME; nothing reads it.
    config.modResults = AndroidConfig.Colors.removeColorItem(
      "splashscreen_background",
      config.modResults
    );
    config.modResults = AndroidConfig.Colors.assignColorValue(config.modResults, {
      name: "bootsplash_background",
      value: light.background,
    });
    return config;
  });
  return withAndroidColorsNight(config, (config) => {
    const { dark } = readSpec(config.modRequest.projectRoot, props);
    config.modResults = AndroidConfig.Colors.assignColorValue(config.modResults, {
      name: "bootsplash_background",
      value: dark.background,
    });
    return config;
  });
};

// The template's own splash theme, left behind with expo-splash-screen skipped.
// It references @drawable/splashscreen_logo, which only that plugin generates,
// so leaving it in would fail resource linking.
const TEMPLATE_SPLASH_THEME = "Theme.App.SplashScreen";

const withBootTheme: ConfigPlugin = (config) =>
  withAndroidStyles(config, (config) => {
    const style = config.modResults.resources.style ?? [];
    config.modResults.resources.style = [
      ...style.filter(({ $ }) => $.name !== "BootTheme" && $.name !== TEMPLATE_SPLASH_THEME),
      {
        $: { name: "BootTheme", parent: "Theme.BootSplash" },
        item: [
          { $: { name: "bootSplashBackground" }, _: "@color/bootsplash_background" },
          { $: { name: "bootSplashLogo" }, _: "@drawable/bootsplash_logo" },
          { $: { name: "bootSplashBrand" }, _: "@drawable/bootsplash_brand" },
          { $: { name: "postBootSplashTheme" }, _: "@style/AppTheme" },
        ],
      },
    ];
    return config;
  });

const withBootThemeOnMainActivity: ConfigPlugin = (config) =>
  withAndroidManifest(config, (config) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(config.modResults);
    activity.$["android:theme"] = "@style/BootTheme";
    return config;
  });

const withMainActivityInit: ConfigPlugin = (config) =>
  withMainActivity(config, (config) => {
    if (config.modResults.language !== "kt") {
      throw new Error("[with-bootsplash] MainActivity must be Kotlin");
    }
    let src = config.modResults.contents;
    // BootSplash swaps to postBootSplashTheme itself; an explicit AppTheme
    // here would replace BootTheme before the splash is drawn.
    src = src.replace(/^(\s*)setTheme\(R\.style\.AppTheme\)/m, "$1// setTheme(R.style.AppTheme)");
    src = mergeContents({
      src,
      tag: "bootsplash-import",
      comment: "//",
      anchor: /^package .*$/m,
      offset: 1,
      newSrc: "import com.zoontek.rnbootsplash.RNBootSplash",
    }).contents;
    src = mergeContents({
      src,
      tag: "bootsplash-init",
      comment: "    //",
      anchor: /super\.onCreate\((null|savedInstanceState)\)/,
      offset: 0,
      newSrc: "    RNBootSplash.init(this, R.style.BootTheme)",
    }).contents;
    config.modResults.contents = src;
    return config;
  });

// MARK: - iOS

function storyboard(spec: SplashSpec): string {
  const { width, height, bottom } = spec.brand;
  const frame = { width: 393, height: 852 };
  // Interface Builder's preview fallback only; at runtime the catalog colour
  // set (with its dark variant) wins.
  const { red, green, blue } = catalogColor(spec.light.background).components;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by plugins/with-bootsplash.ts. Edit assets/bootsplash/splash.json instead. -->
<document type="com.apple.InterfaceBuilder3.CocoaTouch.Storyboard.XIB" version="3.0" toolsVersion="21701" targetRuntime="iOS.CocoaTouch" propertyAccessControl="none" useAutolayout="YES" launchScreen="YES" useTraitCollections="YES" useSafeAreas="YES" colorMatched="YES" initialViewController="01J-lp-oVM">
    <device id="retina6_1" orientation="portrait" appearance="light"/>
    <dependencies>
        <deployment identifier="iOS"/>
        <plugIn identifier="com.apple.InterfaceBuilder.IBCocoaTouchPlugin" version="21678"/>
        <capability name="Named colors" minToolsVersion="9.0"/>
        <capability name="Safe area layout guides" minToolsVersion="9.0"/>
        <capability name="documents saved in the Xcode 8 format" minToolsVersion="8.0"/>
    </dependencies>
    <scenes>
        <scene sceneID="EHf-IW-A2E">
            <objects>
                <viewController modalTransitionStyle="crossDissolve" id="01J-lp-oVM" sceneMemberID="viewController">
                    <view key="view" autoresizesSubviews="NO" contentMode="scaleToFill" id="Ze5-6b-2t3">
                        <rect key="frame" x="0.0" y="0.0" width="${frame.width}" height="${frame.height}"/>
                        <autoresizingMask key="autoresizingMask" widthSizable="YES" heightSizable="YES"/>
                        <subviews>
                            <imageView autoresizesSubviews="NO" clipsSubviews="YES" userInteractionEnabled="NO" contentMode="scaleAspectFit" image="${BRAND_ASSET}" translatesAutoresizingMaskIntoConstraints="NO" id="Brd-Wm-001">
                                <rect key="frame" x="${(frame.width - width) / 2}" y="${frame.height - bottom - height}" width="${width}" height="${height}"/>
                                <constraints>
                                    <constraint firstAttribute="width" constant="${width}" id="Brd-Wd-001"/>
                                    <constraint firstAttribute="height" constant="${height}" id="Brd-Ht-001"/>
                                </constraints>
                                <accessibility key="accessibilityConfiguration">
                                    <accessibilityTraits key="traits" image="YES" notEnabled="YES"/>
                                </accessibility>
                            </imageView>
                        </subviews>
                        <viewLayoutGuide key="safeArea" id="Bcu-3y-fUS"/>
                        <color key="backgroundColor" name="${BACKGROUND_ASSET}"/>
                        <constraints>
                            <constraint firstItem="Brd-Wm-001" firstAttribute="centerX" secondItem="Ze5-6b-2t3" secondAttribute="centerX" id="Brd-Cx-001"/>
                            <constraint firstAttribute="bottom" secondItem="Brd-Wm-001" secondAttribute="bottom" constant="${bottom}" id="Brd-Bt-001"/>
                        </constraints>
                    </view>
                </viewController>
                <placeholder placeholderIdentifier="IBFirstResponder" id="iYj-Kq-Ea1" userLabel="First Responder" sceneMemberID="firstResponder"/>
            </objects>
            <point key="canvasLocation" x="0.0" y="0.0"/>
        </scene>
    </scenes>
    <resources>
        <image name="${BRAND_ASSET}" width="${width}" height="${height}"/>
        <namedColor name="${BACKGROUND_ASSET}">
            <color red="${red}" green="${green}" blue="${blue}" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>
        </namedColor>
    </resources>
</document>
`;
}

const withIosAssets: ConfigPlugin<Props> = (config, props) =>
  withDangerousMod(config, [
    "ios",
    (config) => {
      const { projectRoot, platformProjectRoot, projectName = "" } = config.modRequest;
      const appDir = join(platformProjectRoot, projectName);
      const spec = readSpec(projectRoot, props);

      writeFileSync(join(appDir, `${STORYBOARD}.storyboard`), storyboard(spec));

      const catalog = join(appDir, "Images.xcassets");

      const colorset = join(catalog, `${BACKGROUND_ASSET}.colorset`);
      mkdirSync(colorset, { recursive: true });
      writeFileSync(
        join(colorset, "Contents.json"),
        JSON.stringify(
          {
            colors: [
              { idiom: "universal", color: catalogColor(spec.light.background) },
              {
                idiom: "universal",
                appearances: DARK,
                color: catalogColor(spec.dark.background),
              },
            ],
            info: CATALOG_INFO,
          },
          null,
          2
        )
      );

      const imageset = join(catalog, `${BRAND_ASSET}.imageset`);
      mkdirSync(imageset, { recursive: true });
      const images = [];
      for (const scale of IOS_SCALES) {
        for (const appearance of ["light", "dark"] as const) {
          const filename = `wordmark-${appearance}@${scale}x.png`;
          copyFileSync(
            wordmark(projectRoot, props, appearance, scale),
            join(imageset, filename)
          );
          images.push({
            idiom: "universal",
            filename,
            scale: `${scale}x`,
            ...(appearance === "dark" ? { appearances: DARK } : {}),
          });
        }
      }
      writeFileSync(
        join(imageset, "Contents.json"),
        JSON.stringify({ images, info: CATALOG_INFO }, null, 2)
      );
      return config;
    },
  ]);

/** Fallback for a template without SplashScreen.storyboard in the project. */
const withStoryboardInProject: ConfigPlugin = (config) =>
  withXcodeProject(config, (config) => {
    const projectName = config.modRequest.projectName ?? "";
    const filepath = join(projectName, `${STORYBOARD}.storyboard`);
    if (!config.modResults.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath,
        groupName: projectName,
        project: config.modResults,
        isBuildFile: true,
      });
    }
    return config;
  });

const withLaunchStoryboard: ConfigPlugin = (config) =>
  withInfoPlist(config, (config) => {
    config.modResults.UILaunchStoryboardName = STORYBOARD;
    return config;
  });

const withAppDelegateInit: ConfigPlugin = (config) =>
  withAppDelegate(config, (config) => {
    if (config.modResults.language !== "swift") {
      throw new Error("[with-bootsplash] AppDelegate must be Swift");
    }
    let src = config.modResults.contents;
    src = mergeContents({
      src,
      tag: "bootsplash-import",
      comment: "//",
      anchor: /import Expo/,
      offset: 1,
      newSrc: "import RNBootSplash",
    }).contents;
    // The launch storyboard, re-instantiated over the React root view so the
    // splash outlives the system's launch screen until JS calls hide().
    src = mergeContents({
      src,
      tag: "bootsplash-init",
      comment: "  //",
      anchor: /class ReactNativeDelegate: ExpoReactNativeFactoryDelegate \{/,
      offset: 1,
      newSrc: [
        "  public override func customize(_ rootView: UIView) {",
        "    super.customize(rootView)",
        `    RNBootSplash.initWithStoryboard("${STORYBOARD}", rootView: rootView)`,
        "  }",
      ].join("\n"),
    }).contents;
    config.modResults.contents = src;
    return config;
  });

// MARK: - Entry

const withBootSplash: ConfigPlugin<Props> = (config, props) =>
  withPlugins(config, [
    withoutExpoSplashScreen,
    [withAndroidAssets, props],
    [withAndroidBackground, props],
    withBootTheme,
    withBootThemeOnMainActivity,
    withMainActivityInit,
    [withIosAssets, props],
    withStoryboardInProject,
    withLaunchStoryboard,
    withAppDelegateInit,
  ]);

export default withBootSplash;
