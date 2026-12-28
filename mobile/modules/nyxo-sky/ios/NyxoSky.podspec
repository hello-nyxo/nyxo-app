Pod::Spec.new do |s|
  s.name = 'NyxoSky'
  s.version = '1.0.0'
  s.summary = 'Nyxo interactive evening sky'
  s.author = 'Nyxo'
  s.homepage = 'https://nyxo.app'
  s.platforms = { :ios => '16.4' }
  s.source = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'MetalKit'
  s.source_files = '*.swift'
  s.resources = 'Valley.bin'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
