import { bedtimeForTonight, buildTarget, getPhase } from '../bedtime'

const at = (iso: string) => new Date(iso)

describe('bedtimeForTonight', () => {
  it('uses today for an evening goal when opened in the afternoon', () => {
    const bedtime = bedtimeForTonight(22 * 60 + 30, at('2026-08-31T15:00:00'))
    expect(bedtime.toDateString()).toBe(
      at('2026-08-31T00:00:00').toDateString()
    )
    expect(bedtime.getHours()).toBe(22)
    expect(bedtime.getMinutes()).toBe(30)
  })

  it('keeps last night’s bedtime when opened after midnight', () => {
    const bedtime = bedtimeForTonight(22 * 60 + 30, at('2026-09-01T01:30:00'))
    expect(bedtime.toDateString()).toBe(
      at('2026-08-31T00:00:00').toDateString()
    )
  })

  it('handles goals past midnight', () => {
    const bedtime = bedtimeForTonight(30, at('2026-08-31T20:00:00'))
    expect(bedtime.toDateString()).toBe(
      at('2026-09-01T00:00:00').toDateString()
    )
    expect(bedtime.getHours()).toBe(0)
    expect(bedtime.getMinutes()).toBe(30)
  })
})

describe('getPhase', () => {
  const target = buildTarget(22 * 60 + 30, 60, at('2026-08-31T15:00:00'))

  it('is day before wind-down', () => {
    expect(getPhase(target, at('2026-08-31T20:00:00'))).toBe('day')
  })

  it('is winddown inside the wind-down window', () => {
    expect(getPhase(target, at('2026-08-31T21:45:00'))).toBe('winddown')
  })

  it('is overtime past bedtime', () => {
    expect(getPhase(target, at('2026-08-31T23:00:00'))).toBe('overtime')
  })

  it('returns to day well past bedtime', () => {
    expect(getPhase(target, at('2026-09-01T01:00:00'))).toBe('day')
  })
})
