import { format, parseISO, subDays } from 'date-fns'
import type { RootState } from '@store/store'
import type { Night, SleepStage } from '@typings/Sleepdata'
import type { Recap } from './sleep/recap'

export type History = { nights: Recap[]; records: Night[]; partial: boolean }

const iso = (time: number) => new Date(time).toISOString()

/** Every record Nyxo holds or can read, in plain names. Times are UTC. */
export function exportData(
  state: RootState,
  history: History | undefined,
  now: Date
) {
  const { settings, routine, evenings, coaching, trips } = state
  return {
    format: 'nyxo-export',
    version: 1,
    exportedAt: now.toISOString(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    schedule: {
      bedtimeMinutesAfterMidnight: settings.goalBedtimeMinutes,
      wakeMinutesAfterMidnight: settings.goalWakeMinutes,
      windDownMinutes: settings.windDownMinutes,
      remindersEnabled: settings.notificationsEnabled
    },
    approximateLocation: settings.place ?? null,
    habits: {
      chosen: routine.choice,
      completed: Object.entries(routine.completed)
        .sort()
        .map(([evening, habit]) => ({ evening, habit }))
    },
    lightsOut: Object.entries(evenings.checks)
      .sort()
      .map(([evening, { at, goal }]) => ({
        evening,
        at: iso(at),
        goal: iso(goal)
      })),
    weeklyExperiment: evenings.experiment ?? null,
    coaching: {
      completedLessons: coaching.completedLessons,
      quizAnswers: coaching.quizAnswers ?? {}
    },
    trip: trips.activeTrip ?? null,
    sleep: history
      ? {
          source: 'Apple Health',
          someReadingsMissing: history.partial,
          units: {
            heart: 'beats per minute',
            hrv: 'ms (SDNN)',
            temperature: '°C',
            breathing: 'breaths per minute',
            exercise: 'minutes on the previous day'
          },
          nights: history.nights.map((n) => ({
            ...n,
            start: iso(n.start),
            end: iso(n.end),
            segments: n.segments.map((s) => ({
              stage: s.stage,
              start: iso(s.start),
              end: iso(s.end)
            })),
            pulse: n.pulse.map((p) => ({ time: iso(p.time), value: p.value }))
          })),
          records: history.records
        }
      : null
  }
}

const columns = [
  'morning',
  'fell_asleep',
  'woke_up',
  'asleep_min',
  'awake_min',
  'rem_min',
  'core_min',
  'deep_min',
  'unspecified_min',
  'heart_rate_bpm',
  'hrv_sdnn_ms',
  'wrist_temperature_c',
  'breathing_per_min',
  'exercise_day_before_min',
  'habit_evening_before',
  'lights_out',
  'lights_out_goal'
]

/** One row per morning, in local time. An empty cell means no record. */
export function exportTable(state: RootState, nights: Recap[]) {
  const { completed } = state.routine
  const { checks } = state.evenings
  const byDate = new Map(nights.map((n) => [n.date, n]))
  const after = (evening: string) =>
    format(subDays(parseISO(evening), -1), 'yyyy-MM-dd')
  const dates = new Set([
    ...byDate.keys(),
    ...Object.keys(completed).map(after),
    ...Object.keys(checks).map(after)
  ])
  const at = (time: number | undefined) =>
    time === undefined ? '' : format(new Date(time), 'yyyy-MM-dd HH:mm')
  const fixed = (value: number | undefined, digits: number) =>
    value === undefined ? '' : value.toFixed(digits)
  const rows = [...dates].sort().map((date) => {
    const n = byDate.get(date)
    const evening = format(subDays(parseISO(date), 1), 'yyyy-MM-dd')
    const check = checks[evening]
    const stage = (name: SleepStage) => {
      const parts = n?.segments.filter((s) => s.stage === name) ?? []
      return parts.length
        ? Math.round(parts.reduce((t, s) => t + s.end - s.start, 0) / 60000)
        : ''
    }
    return [
      date,
      at(n?.start),
      at(n?.end),
      n?.minutes ?? '',
      stage('awake'),
      stage('rem'),
      stage('core'),
      stage('deep'),
      stage('asleep'),
      fixed(n?.heart, 1),
      fixed(n?.hrv, 1),
      fixed(n?.temperature, 2),
      fixed(n?.breathing, 1),
      n?.exercise ?? '',
      completed[evening] ?? '',
      at(check?.at),
      at(check?.goal)
    ].join(',')
  })
  // A byte order mark lets Excel recognise the encoding.
  return '\ufeff' + [columns.join(','), ...rows].join('\r\n') + '\r\n'
}
