/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'widget',
  name: 'NyxoBedtimeWidget',
  displayName: 'Nyxo Bedtime',
  bundleIdentifier: '.bedtimewidget',
  deploymentTarget: '16.2',
  entitlements: { 'com.apple.security.application-groups': ['group.fi.nyxo.app'] },
  frameworks: ['SwiftUI', 'WidgetKit', 'ActivityKit'],
  colors: {
    $accent: { color: '#4650C0', darkColor: '#98A0FF' },
    $widgetBackground: { color: '#FFFFFF', darkColor: '#12141F' }
  }
}
