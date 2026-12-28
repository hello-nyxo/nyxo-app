Pod::Spec.new do |s|
  s.name           = 'BedtimeActivity'
  s.version        = '1.0.0'
  s.summary        = 'Nyxo bedtime Live Activity bridge'
  s.description    = 'Starts, updates and ends the Nyxo bedtime Live Activity via ActivityKit.'
  s.author         = 'Nyxo'
  s.homepage       = 'https://nyxo.app'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = '**/*.{h,m,swift}'
end
