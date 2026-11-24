import { RichTextDocument } from '@components/coaching/RichTextContent'
import content from './coaching-content.json'

type Localized<T> = { en: T; fi: T }

export type QuizAnswer = {
  id: string
  title: Localized<string>
  score: number
}

export type QuizQuestion = {
  id: string
  question: Localized<string>
  answers: QuizAnswer[]
}

export type QuizResult = {
  title: Localized<string>
  lowEnd: number
  highEnd: number
  description: Localized<RichTextDocument>
}

export type Questionnaire = {
  title: Localized<string>
  questions: QuizQuestion[]
  results: QuizResult[]
}

export type Lesson = {
  slug: string
  title: Localized<string>
  keywords: string[]
  readingTimeMinutes: number
  coverUrl: string | null
  content: Localized<RichTextDocument>
  additionalInformation: Localized<RichTextDocument> | null
  questionnaire: Questionnaire | null
}

export type CoachingWeek = {
  slug: string
  order: number
  title: Localized<string>
  intro: Localized<string>
  coverUrl: string | null
  lessons: Lesson[]
}

const weeks = (content as unknown as { weeks: CoachingWeek[] }).weeks

export const getWeeks = (): CoachingWeek[] =>
  [...weeks].sort((a, b) => a.order - b.order)

export const getWeek = (slug: string): CoachingWeek | undefined =>
  weeks.find((week) => week.slug === slug)

export const getLesson = (
  slug: string
): { lesson: Lesson; week: CoachingWeek } | undefined => {
  for (const week of weeks) {
    const lesson = week.lessons.find((entry) => entry.slug === slug)
    if (lesson) return { lesson, week }
  }
  return undefined
}

export const localized = <T>(value: Localized<T>, locale: string): T =>
  locale === 'fi' ? value.fi : value.en

/**
 * The result bucket for a completed quiz: average of the chosen answers'
 * scores, matched against each result's [lowEnd, highEnd] range (closest
 * bucket wins when nothing matches exactly).
 */
export const resolveQuizResult = (
  questionnaire: Questionnaire,
  answers: Record<string, number>
): QuizResult | undefined => {
  const chosen = questionnaire.questions
    .map((question) => answers[question.id])
    .filter((score): score is number => typeof score === 'number')
  if (chosen.length < questionnaire.questions.length) return undefined

  const average = chosen.reduce((sum, score) => sum + score, 0) / chosen.length

  return (
    questionnaire.results.find(
      (result) => average >= result.lowEnd && average <= result.highEnd
    ) ??
    [...questionnaire.results].sort(
      (a, b) =>
        Math.min(Math.abs(average - a.lowEnd), Math.abs(average - a.highEnd)) -
        Math.min(Math.abs(average - b.lowEnd), Math.abs(average - b.highEnd))
    )[0]
  )
}
