import rootReducer, { eraseEverything } from '@reducers/root'
import { toggleRoutine } from '@reducers/routine'
import { markBedtime } from '@reducers/evenings'
import { setSubscribed } from '@reducers/access'
import { completeOnboarding, setGoalBedtime } from '@reducers/settings'
import { exportData, exportTable } from '../dataExport'
import { exampleRecaps } from '../sleep/recap-example'
import { readHistory } from '../../services/history'
import { firstSleep, readHealth } from '../../services/healthkit'

jest.mock('../../services/healthkit')

const now = new Date(2026, 11, 21, 10)
const start = rootReducer(undefined, { type: 'start' })
const used = [
  completeOnboarding(),
  setSubscribed(true),
  setGoalBedtime(1300),
  toggleRoutine('2025-01-02'),
  toggleRoutine('2026-12-20'),
  markBedtime({ key: '2025-01-02', check: { at: 5, goal: 1 } }),
  markBedtime({ key: '2026-12-20', check: { at: +now, goal: +now } })
].reduce(rootReducer, start)

it('keeps check-ins older than a month', () => {
  expect(Object.keys(used.routine.completed)).toContain('2025-01-02')
  expect(Object.keys(used.evenings.checks)).toContain('2025-01-02')
})

it('exports every night, stage, pulse and check-in', () => {
  const nights = exampleRecaps(now)
  const data = JSON.parse(
    JSON.stringify(
      exportData(used, { nights, records: [], partial: false }, now)
    )
  )
  expect(data.sleep.nights).toHaveLength(nights.length)
  expect(data.sleep.nights[0].segments).toHaveLength(nights[0].segments.length)
  expect(data.sleep.nights[0].pulse).toHaveLength(nights[0].pulse.length)
  expect(Date.parse(data.sleep.nights[0].start)).toBe(nights[0].start)
  expect(data.habits.completed).toHaveLength(2)
  expect(data.lightsOut).toHaveLength(2)
  expect(exportData(used, undefined, now).sleep).toBeNull()
})

it('writes one aligned row per morning, with habits on unrecorded nights', () => {
  const nights = exampleRecaps(now)
  const lines = exportTable(used, nights).trim().split('\r\n')
  expect(lines).toHaveLength(nights.length + 2)
  const width = lines[0].split(',').length
  lines.forEach((line) => expect(line.split(',')).toHaveLength(width))
  expect(lines[1]).toMatch(/^2025-01-03,,,/)
  expect(lines[lines.length - 1]).toContain('read')
})

it('erases personal records but not the purchase or onboarding', () => {
  const clean = rootReducer(used, eraseEverything())
  expect(clean.routine).toEqual(start.routine)
  expect(clean.evenings).toEqual(start.evenings)
  expect(clean.settings).toEqual({
    ...start.settings,
    onboardingCompleted: true
  })
  expect(clean.access.subscribed).toBe(true)
})

it('reads long histories without gaps or repeats, and can be cancelled', async () => {
  const day = 86400000
  const first = new Date(2026, 5, 1, 23)
  const all = Array.from({ length: 200 }, (_, i) => {
    const date = new Date(2026, 5, 2 + i)
    const key = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('-')
    return { date: key, at: +date }
  })
  jest.mocked(firstSleep).mockResolvedValue(first)
  jest.mocked(readHealth).mockImplementation(async (from, to) => {
    const inside = all.filter((n) => n.at >= +from && n.at <= +to)
    return {
      partial: false,
      recaps: inside,
      nights: inside.map((n) => ({
        id: n.date,
        startDate: new Date(n.at - day / 24).toISOString()
      }))
    } as never
  })
  const end = new Date(2026, 11, 19, 12)
  const history = await readHistory(
    end,
    () => undefined,
    () => false
  )
  expect(history!.nights.map((n) => n.date)).toEqual(all.map((n) => n.date))
  expect(history!.records).toHaveLength(all.length)
  expect(
    await readHistory(
      end,
      () => undefined,
      () => true
    )
  ).toBeUndefined()
})
