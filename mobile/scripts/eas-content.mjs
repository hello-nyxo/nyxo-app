import { copyFileSync } from 'node:fs'
import { checkCoaching, checkStoreKey } from './check-coaching.mjs'

// Ignored files do not travel to a remote builder. Fail before Metro runs.
if (process.env.EAS_BUILD_PROFILE === 'production') {
  if (process.env.EAS_BUILD_PLATFORM !== 'ios')
    throw Error('Only iOS is configured for release.')
  const file = 'src/data/coaching-content.json'
  const source = process.env.NYXO_COACHING_FILE
  if (source) copyFileSync(source, file)
  checkCoaching(file)
  checkStoreKey()
}
