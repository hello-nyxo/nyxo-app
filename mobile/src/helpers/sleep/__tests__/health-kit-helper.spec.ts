import { HealthKitSleepResponse, Night, Value } from '@typings/Sleepdata'
import { parse } from 'date-fns'
import {
  formatHealthKitResponse,
  formatHKSample,
  HKSleepSample,
  sleepAnalysisValueToValue
} from '../health-kit-helper'

const hkSampleMock: HealthKitSleepResponse = {
  sourceId: 'nyxo',
  sourceName: 'nyxo',
  uuid: 'test-id-1234',
  value: 'INBED',
  startDate: '2020-04-12 01:00:00 +0300',
  endDate: '2020-04-12 08:00:00 +0300'
}

const expectedNight: Night = {
  id: 'test-id-1234',
  sourceId: 'nyxo',
  sourceName: 'nyxo',
  value: Value.InBed,
  startDate: parse(
    '2020-04-12 01:00:00 +0300',
    'yyyy-MM-dd kk:mm:SS XX',
    new Date()
  ).toISOString(),
  endDate: parse(
    '2020-04-12 08:00:00 +0300',
    'yyyy-MM-dd kk:mm:SS XX',
    new Date()
  ).toISOString(),
  totalDuration: 420
}

describe('HealtKit helper', () => {
  it(`formatHealthKitResponse() should handle formatting healthkit api response`, () => {
    expect(formatHealthKitResponse(hkSampleMock)).toEqual(expectedNight)
  })

  it('formatHKSample() formats a @kingstinct/react-native-healthkit sample', () => {
    const sample: HKSleepSample = {
      uuid: 'uuid-1',
      value: 3, // asleepCore
      startDate: new Date('2026-08-30T21:30:00.000Z'),
      endDate: new Date('2026-08-31T05:00:00.000Z'),
      sourceRevision: {
        source: { name: 'Apple Watch', bundleIdentifier: 'com.apple.health' }
      }
    }

    expect(formatHKSample(sample)).toEqual({
      id: 'uuid-1',
      stage: 'core',
      sourceId: 'com.apple.health',
      sourceName: 'Apple Watch',
      value: Value.Asleep,
      startDate: '2026-08-30T21:30:00.000Z',
      endDate: '2026-08-31T05:00:00.000Z',
      totalDuration: 450
    })
  })

  it('sleepAnalysisValueToValue() maps every HK stage', () => {
    expect(sleepAnalysisValueToValue(0)).toBe(Value.InBed)
    expect(sleepAnalysisValueToValue(1)).toBe(Value.Asleep)
    expect(sleepAnalysisValueToValue(2)).toBe(Value.Awake)
    expect(sleepAnalysisValueToValue(3)).toBe(Value.Asleep)
    expect(sleepAnalysisValueToValue(4)).toBe(Value.Asleep)
    expect(sleepAnalysisValueToValue(5)).toBe(Value.Asleep)
  })
})
