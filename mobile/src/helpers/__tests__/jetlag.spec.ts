import {
  buildShiftPlan,
  getOffsetMinutes,
  isPlanOver,
  planDayFor,
  planProgress,
  Trip,
  wrapMinutes,
  zoneDelta
} from '../jetlag'
import { formatMinutes } from '../sleep/habitual'

const GOAL_BED = 22 * 60 + 30 // 22:30
const GOAL_WAKE = 7 * 60 // 07:00

const trip = (overrides: Partial<Trip>): Trip => ({
  id: 't1',
  destination: 'San Francisco',
  timeZone: 'America/Los_Angeles',
  arrivalDate: '2026-09-10',
  daysBeforeShift: 2,
  homeOffsetMinutes: 180, // Helsinki summer, UTC+3
  destOffsetMinutes: -420, // SF summer, UTC-7
  createdAt: '2026-09-01T00:00:00.000Z',
  ...overrides
})

describe('zoneDelta', () => {
  it('is negative travelling west', () => {
    expect(zoneDelta(180, -420)).toBe(-600)
  })

  it('is positive travelling east', () => {
    expect(zoneDelta(-420, 180)).toBe(600)
  })

  it('folds beyond-12h deltas the short way round', () => {
    expect(zoneDelta(-600, 720)).toBe(-120)
  })
})

describe('buildShiftPlan westward (delay)', () => {
  const plan = buildShiftPlan(trip({}), GOAL_BED, GOAL_WAKE)

  it('delays at up to 1.5h/day and covers the whole delta', () => {
    expect(plan.direction).toBe('delay')
    expect(plan.deltaMinutes).toBe(-600)
    // 600 minutes at 90/day = 7 days, two of them before arrival
    expect(plan.days.length).toBe(7)
    expect(plan.days[plan.days.length - 1].shiftSoFarMinutes).toBe(600)
  })

  it('walks bedtime later before arrival (home clock)', () => {
    expect(formatMinutes(plan.days[0].bedtimeMinutes)).toBe('00:00')
    expect(formatMinutes(plan.days[1].bedtimeMinutes)).toBe('01:30')
  })

  it('lands on the goal bedtime in destination clock on the last day', () => {
    const last = plan.days[plan.days.length - 1]
    expect(formatMinutes(last.bedtimeMinutes)).toBe('22:30')
  })

  it('suggests evening light when delaying', () => {
    expect(plan.days[0].lightHint).toBe('evening-light')
  })
})

describe('buildShiftPlan eastward (advance)', () => {
  const plan = buildShiftPlan(
    trip({
      destination: 'Helsinki',
      homeOffsetMinutes: -420,
      destOffsetMinutes: 180
    }),
    GOAL_BED,
    GOAL_WAKE
  )

  it('advances at up to 1h/day', () => {
    expect(plan.direction).toBe('advance')
    expect(plan.days.length).toBe(10)
    expect(formatMinutes(plan.days[0].bedtimeMinutes)).toBe('21:30')
    expect(plan.days[0].lightHint).toBe('morning-light')
  })

  it('ends at the goal bedtime in destination terms', () => {
    const last = plan.days[plan.days.length - 1]
    expect(formatMinutes(last.bedtimeMinutes)).toBe('22:30')
  })
})

describe('small deltas', () => {
  it('produces no plan under an hour of change', () => {
    const plan = buildShiftPlan(
      trip({ homeOffsetMinutes: 60, destOffsetMinutes: 120 }),
      GOAL_BED,
      GOAL_WAKE
    )
    expect(plan.direction).toBe('none')
    expect(plan.days).toHaveLength(0)
  })
})

describe('plan lookup', () => {
  const plan = buildShiftPlan(trip({}), GOAL_BED, GOAL_WAKE)

  it('finds the day covering a date', () => {
    const day = planDayFor(plan, new Date('2026-09-08T15:00:00'))
    expect(day).toBeDefined()
    expect(day?.shiftSoFarMinutes).toBe(90)
  })

  it('reports progress', () => {
    expect(planProgress(plan, new Date('2026-09-09T15:00:00'))).toEqual({
      day: 2,
      totalDays: 7
    })
  })

  it('knows when the plan is over', () => {
    expect(isPlanOver(plan, new Date('2026-09-08T15:00:00'))).toBe(false)
    expect(isPlanOver(plan, new Date('2026-10-01T15:00:00'))).toBe(true)
  })
})

describe('wrapMinutes', () => {
  it('wraps into a day', () => {
    expect(wrapMinutes(-90)).toBe(22 * 60 + 30)
    expect(wrapMinutes(25 * 60)).toBe(60)
  })
})

it('keeps the same offset throughout a minute including half-hour zones', () => {
  for (const second of ['00.000', '59.999']) {
    const instant = new Date(`2026-12-20T12:23:${second}Z`)
    expect(getOffsetMinutes('Asia/Bangkok', instant)).toBe(420)
    expect(getOffsetMinutes('Asia/Kolkata', instant)).toBe(330)
    expect(getOffsetMinutes('America/New_York', instant)).toBe(-300)
  }
})
