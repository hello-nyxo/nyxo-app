import { readFileSync, existsSync } from 'node:fs'

export function checkCoaching(file) {
  if (!existsSync(file))
    throw Error('Private export missing. The sample must never be sold.')
  const { version, weeks } = JSON.parse(readFileSync(file, 'utf8'))
  const lessons = weeks.flatMap((w) => w.lessons)
  if (
    version !== 2 ||
    weeks.map((w) => w.order).join() !== '1,2,3,4,5' ||
    weeks.some((w) => !w.lessons.length) ||
    new Set(lessons.map((l) => l.slug)).size !== lessons.length ||
    lessons.length < 38 ||
    lessons.some(
      (l) =>
        !l.slug ||
        l.slug.startsWith('demo-') ||
        !l.content?.en?.content?.length ||
        !l.content?.fi?.content?.length
    )
  ) {
    throw Error('Review the private export before shipping.')
  }
}

export function checkStoreKey() {
  if (!process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY?.startsWith('appl_')) {
    throw Error('Missing iOS public SDK key for this release.')
  }
}
