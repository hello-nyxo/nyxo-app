const { getDefaultConfig } = require('expo/metro-config')
const { existsSync } = require('node:fs')
const path = require('node:path')

const config = getDefaultConfig(__dirname)
config.resolver.assetExts.push('glb')
const webgpu = path.join(
  path.dirname(require.resolve('three')),
  'three.webgpu.js'
)
const privateFile = path.resolve(__dirname, 'src/data/coaching-content.json')
const loader = path.resolve(__dirname, 'src/data/coaching.ts')

// The default import is always safe for a fresh checkout. Resolve it to the
// untracked export at bundle time only, without copying private data into TS.
config.resolver.resolveRequest = (context, name, platform) => {
  if (
    context.originModulePath === loader &&
    name === './coaching.sample' &&
    existsSync(privateFile)
  ) {
    return { type: 'sourceFile', filePath: privateFile }
  }
  // GLTFLoader imports bare 'three'. Keep a single copy of the scene graph.
  if (platform !== 'web' && (name === 'three' || name === 'three/webgpu')) {
    return { type: 'sourceFile', filePath: webgpu }
  }
  return context.resolveRequest(context, name, platform)
}

module.exports = config
