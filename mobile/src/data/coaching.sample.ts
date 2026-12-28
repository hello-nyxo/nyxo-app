import type { CoachingWeek } from './coaching'
import type { RichTextDocument } from '@components/coaching/RichTextContent'

const placeholder = (value: string): RichTextDocument => ({
  nodeType: 'document',
  content: [{ nodeType: 'paragraph', content: [{ nodeType: 'text', value }] }]
})

// Deliberately synthetic. Keep the introduction at CMS order 1.
const weeks: CoachingWeek[] = Array.from({ length: 5 }, (_, i) => ({
  order: i + 1,
  slug: `demo-week-${i}`,
  title: i
    ? { en: `Sample week ${i}`, fi: `Esimerkkiviikko ${i}` }
    : { en: 'Introduction', fi: 'Johdanto' },
  intro: {
    en: 'Demo content for developers.',
    fi: 'Testisisältö kehittäjille.'
  },
  coverUrl: null,
  lessons: [
    {
      slug: `demo-lesson-${i}`,
      title: { en: 'Try the reader', fi: 'Kokeile lukunäkymää' },
      keywords: [],
      readingTimeMinutes: 1,
      coverUrl: null,
      content: {
        en: placeholder(
          'This is a placeholder. Mark it complete to test your progress.'
        ),
        fi: placeholder(
          'Tämä on esimerkki. Merkitse se luetuksi, niin näet edistymisesi.'
        )
      },
      additionalInformation: null,
      questionnaire: null
    }
  ]
}))

export default { version: 2, weeks }
