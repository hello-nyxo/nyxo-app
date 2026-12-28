import { coachReport } from '../coachReport'
import { exampleNights } from '../sleep/example-nights'

const now = new Date(2026, 11, 21, 12)
describe('client approved summary', () => {
  it('only includes the requested mornings and no source, notes or identity', () => {
    const data = exampleNights(now).map((n) => ({
      ...n,
      source: 'personal',
      notes: 'private'
    }))
    const { message, rows } = coachReport(data, 7, now)
    expect(rows).toHaveLength(7)
    expect(message.split('\n')[0]).toBe('Nyxo/1,2026-12-21,7')
    expect(message).not.toMatch(/personal|private/)
    expect(coachReport(data, 28, now).rows).toHaveLength(28)
  })
  it('excludes future and in-bed-only nights', () => {
    expect(
      coachReport(
        exampleNights(now).map((n) => ({ ...n, sleepEnd: undefined })),
        7,
        now
      ).rows
    ).toEqual([])
    expect(
      coachReport(exampleNights(now), 7, new Date(2026, 11, 21, 2)).rows
    ).toHaveLength(6)
  })
})
