import {
  computeConsistencyStats,
  isRecordedSleepNight,
  nightsInRange,
  SleepNight
} from './consistency'

const MINUTES_PER_DAY = 24 * 60
export const ANALYSIS_DAYS = 30
export const MIN_NIGHTS_FOR_ANALYSIS = 5
/** Sleep length we steer short sleepers toward */
export const TARGET_SLEEP_MINUTES = 7 * 60 + 30
/** At or above this duration, round the recorded schedule. */
const KEEP_SCHEDULE_MINUTES = 7 * 60

export type RegularityTier = 'regular' | 'fair' | 'irregular'

export type ScheduleAnalysis = {
  nightsTracked: number
  /** Clock minutes from midnight */
  avgBedtimeMinutes: number
  avgWakeMinutes: number
  avgDurationMinutes: number
  regularityMinutes: number
  tier: RegularityTier
  recommendedBedtimeMinutes: number
  recommendedWakeMinutes: number
  /** 'keep' = rhythm rounded; 'extend' = bedtime pulled earlier for 7h30 */
  reason: 'keep' | 'extend'
}

export const roundToQuarterHour = (clockMinutes: number): number =>
  (Math.round(clockMinutes / 15) * 15) % MINUTES_PER_DAY

export const regularityTier = (minutes: number): RegularityTier =>
  minutes < 30 ? 'regular' : minutes < 60 ? 'fair' : 'irregular'

/**
 * The onboarding reveal: what the last 30 nights say, and a schedule to
 * propose. Wake time anchors (life fixes it); bedtime keeps the user's own
 * rhythm above the cutoff. The alternative reserves 7 h 30 in bed.
 */
export const analyzeSchedule = (
  sleepNights: SleepNight[],
  now: Date = new Date()
): ScheduleAnalysis | undefined => {
  const recorded = nightsInRange(sleepNights, ANALYSIS_DAYS, now).filter(
    (night) => isRecordedSleepNight(night, now)
  )
  if (recorded.length < MIN_NIGHTS_FOR_ANALYSIS) {
    return undefined
  }
  const stats = computeConsistencyStats(recorded, ANALYSIS_DAYS, now)
  if (!stats || stats.bedtimeRegularityMinutes === undefined) return undefined

  const wake = roundToQuarterHour(stats.avgWakeMinutes)
  const keepSchedule = stats.avgDurationMinutes >= KEEP_SCHEDULE_MINUTES
  const bedtime = keepSchedule
    ? roundToQuarterHour(stats.avgBedtimeMinutes)
    : (wake - TARGET_SLEEP_MINUTES + MINUTES_PER_DAY) % MINUTES_PER_DAY

  return {
    nightsTracked: stats.nightsTracked,
    avgBedtimeMinutes: stats.avgBedtimeMinutes,
    avgWakeMinutes: stats.avgWakeMinutes,
    avgDurationMinutes: stats.avgDurationMinutes,
    regularityMinutes: stats.bedtimeRegularityMinutes,
    tier: regularityTier(stats.bedtimeRegularityMinutes),
    recommendedBedtimeMinutes: bedtime,
    recommendedWakeMinutes: wake,
    reason: keepSchedule ? 'keep' : 'extend'
  }
}
