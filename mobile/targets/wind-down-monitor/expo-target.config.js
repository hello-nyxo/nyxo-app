module.exports = {
  type: 'device-activity-monitor',
  name: 'NyxoWindDownMonitor',
  displayName: 'Nyxo Wind-down',
  bundleIdentifier: '.winddownmonitor',
  deploymentTarget: '16.2',
  frameworks: ['DeviceActivity', 'ManagedSettings', 'FamilyControls'],
  entitlements: {
    'com.apple.security.application-groups': ['group.fi.nyxo.app'],
    'com.apple.developer.family-controls': true
  }
}
