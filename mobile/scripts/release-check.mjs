import { checkCoaching, checkStoreKey } from './check-coaching.mjs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const file = 'src/data/coaching-content.json'
const tracked = execFileSync('git', ['ls-files', '-z'], {
  encoding: 'utf8'
}).split('\0')
const unsafe = tracked.filter((s) =>
  /(^|\/)(\.env[^/]*|coaching-content\.json|coaching\/content\.json|GoogleService-Info.plist|google-services.json|[^/]*\.(p8|p12|key|pem))$|^assets\/coaching\//i.test(
    s
  )
)
if (unsafe.length)
  throw Error('Remove private files from the index: ' + unsafe.join(', '))
execFileSync('git', ['check-ignore', '-q', file])
if (!process.argv.includes('--public')) {
  checkCoaching(file)
  checkStoreKey()
}
console.log('Nyxo file checks passed')
