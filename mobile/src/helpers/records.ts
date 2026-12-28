import { parseISO } from 'date-fns'
import type { RootState } from '@store/store'
import translate, { getCurrentLocale, localizedFormat } from '@config/i18n'
import { getLesson, localized } from '../data/coaching'
import { formatMinutes } from './sleep/habitual'
import type { Recap } from './sleep/recap'

export const kinds = [
  'nights',
  'habits',
  'bedtimes',
  'course',
  'plans'
] as const
export type Kind = (typeof kinds)[number]
export type Row = { key: string; title: string; detail: string; night?: string }

const t = (key: string, params?: Record<string, string | number>) =>
  translate('DATA.' + key, params)
const day = (key: string) => localizedFormat(parseISO(key), 'ccc d MMM yyyy')
const clock = (time: number) => localizedFormat(new Date(time), 'HH:mm')
const newest = (a: [string, unknown], b: [string, unknown]) =>
  b[0].localeCompare(a[0])

/** Plain, readable rows for each kind of record, newest first. */
export function recordRows(
  kind: Kind,
  state: RootState,
  nights: Recap[]
): Row[] {
  const { routine, evenings, coaching, settings, trips } = state
  if (kind === 'nights')
    return [...nights].reverse().map((n) => ({
      key: n.date,
      night: n.date,
      title: day(n.date),
      detail:
        clock(n.start) +
        ' – ' +
        clock(n.end) +
        '  ·  ' +
        Math.floor(n.minutes / 60) +
        ' h ' +
        (n.minutes % 60) +
        ' min'
    }))
  if (kind === 'habits')
    return Object.entries(routine.completed)
      .sort(newest)
      .map(([key, habit]) => ({
        key,
        title: day(key),
        detail: translate('RITUAL.' + habit)
      }))
  if (kind === 'bedtimes')
    return Object.entries(evenings.checks)
      .sort(newest)
      .map(([key, { at, goal }]) => {
        const late = Math.floor((at - goal) / 60000)
        return {
          key,
          title: day(key),
          detail:
            clock(at) +
            '  ·  ' +
            (late > 0 ? t('lateBy', { minutes: late }) : t('onTime'))
        }
      })
  if (kind === 'course') {
    const name = (slug: string) => {
      const found = getLesson(slug)
      return found ? localized(found.lesson.title, getCurrentLocale()) : slug
    }
    return [
      ...coaching.completedLessons.map((slug) => ({
        key: slug,
        title: name(slug),
        detail: t('lesson')
      })),
      ...Object.entries(coaching.quizAnswers ?? {}).flatMap(([slug, answers]) =>
        Object.entries(answers).map(([question, score]) => ({
          key: slug + '/' + question,
          title: name(slug) + ' · ' + question,
          detail: t('answer', { score })
        }))
      )
    ]
  }
  const rows: [string, string][] = [
    ['bed', formatMinutes(settings.goalBedtimeMinutes)],
    ['wake', formatMinutes(settings.goalWakeMinutes)],
    ['wind', settings.windDownMinutes + ' min'],
    ['reminders', t(settings.notificationsEnabled ? 'on' : 'off')],
    ['choice', translate('RITUAL.' + routine.choice)]
  ]
  if (settings.place)
    rows.push([
      'place',
      settings.place.lat.toFixed(1) + ', ' + settings.place.lon.toFixed(1)
    ])
  if (evenings.experiment)
    rows.push([
      'experiment',
      t('since', {
        habit: translate('RITUAL.' + evenings.experiment.habit),
        date: day(evenings.experiment.start)
      })
    ])
  if (trips.activeTrip)
    rows.push([
      'trip',
      trips.activeTrip.destination + ', ' + day(trips.activeTrip.arrivalDate)
    ])
  return rows.map(([key, detail]) => ({ key, title: t(key), detail }))
}
