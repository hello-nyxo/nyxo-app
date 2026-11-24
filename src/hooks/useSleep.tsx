import { Night, Value } from '@typings/Sleepdata'
import {
  calculateTotalSleep,
  findStartTime,
  findEndTime,
  calculateEfficiency
} from '@helpers/sleep/sleep-data-helper'
import { getNightForSelectedDate } from '@reducers/nights'
import { selectBedtimeTarget } from '@selectors/bedtime'
import { useAppSelector } from './redux'

type Hook = {
  /** Tonight's real target window: wind-down start → bedtime */
  windowStart: string
  windowEnd: string
  night: Night[]

  inBedDuration: number
  asleepDuration: number
  bedStart?: string
  bedEnd?: string
  sleepStart?: string
  sleepEnd?: string

  efficiency: string
}

const useSleep = (): Hook => {
  const target = useAppSelector((state) => selectBedtimeTarget(state))
  const night = useAppSelector(getNightForSelectedDate)

  const inBedDuration = calculateTotalSleep(night, Value.InBed)
  const asleepDuration = calculateTotalSleep(night, Value.Asleep)

  const efficiency = calculateEfficiency(inBedDuration, asleepDuration)

  let bedStart
  let bedEnd
  let sleepStart
  let sleepEnd

  // Start times for easier handling
  if (inBedDuration !== 0) {
    bedStart = findStartTime(night, Value.InBed)
    bedEnd = findEndTime(night, Value.InBed)
  }

  if (asleepDuration !== 0) {
    sleepStart = findStartTime(night, Value.Asleep)
    sleepEnd = findEndTime(night, Value.Asleep)
  }

  return {
    windowStart: target.windDownStart.toISOString(),
    windowEnd: target.bedtime.toISOString(),
    night,
    inBedDuration,
    asleepDuration,
    bedStart,
    bedEnd,
    sleepStart,
    sleepEnd,
    efficiency
  }
}

export default useSleep
