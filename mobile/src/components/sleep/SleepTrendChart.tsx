import { FC, useMemo } from 'react'
import { useWindowDimensions } from 'react-native'
import Svg, {
  Defs,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Rect,
  Stop,
  Text as SvgText
} from 'react-native-svg'
import { palette } from '@styles/themes'
import { addDays, format, parseISO } from 'date-fns'
import styled, { useTheme } from 'styled-components/native'
import {
  nightAxis,
  nightsInRange,
  noonToClockMinutes,
  SleepNight
} from '@helpers/sleep/consistency'
import { formatMinutes } from '@helpers/sleep/habitual'
import { fonts } from '@styles/themes'
import GlassCard from '@components/GlassCard'
import TranslatedText from '@components/TranslatedText'

type Props = {
  nights: SleepNight[]
  rangeDays: number
  goalBedtimeMinutes: number
  goalWakeMinutes: number
  onSelectNight: (date: string) => void
}

const CHART_HEIGHT = 240
const AXIS_WIDTH = 40
const LABEL_HEIGHT = 26
const MINUTES_PER_DAY = 24 * 60

const goalToNoon = (clockMinutes: number): number =>
  (((clockMinutes - 12 * 60) % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
  MINUTES_PER_DAY

/**
 * Bedtime-alignment chart: one bar per night (bed span, asleep span inset),
 * a translucent band marking the goal window, no horizontal scrolling —
 * bars fit the selected range and are tappable drill-downs.
 */
const SleepTrendChart: FC<Props> = ({
  nights,
  rangeDays,
  goalBedtimeMinutes,
  goalWakeMinutes,
  onSelectNight
}) => {
  const theme = useTheme()
  const { width: windowWidth } = useWindowDimensions()
  const chartWidth = windowWidth - 32 - 32
  const plotWidth = chartWidth - AXIS_WIDTH
  const plotHeight = CHART_HEIGHT - LABEL_HEIGHT

  const goalBedNoon = goalToNoon(goalBedtimeMinutes)
  const goalWakeNoon =
    goalToNoon(goalWakeMinutes) +
    (goalToNoon(goalWakeMinutes) < goalBedNoon ? MINUTES_PER_DAY : 0)

  const { days, byDate, domainMin, domainMax } = useMemo(() => {
    const inRange = nightsInRange(nights, rangeDays)
    const map = new Map(inRange.map((night) => [night.date, night]))
    const now = new Date()
    const dayList = Array.from({ length: rangeDays }, (_, index) =>
      format(addDays(now, index - (rangeDays - 1)), 'yyyy-MM-dd')
    )

    let min = Math.min(goalBedNoon, goalWakeNoon)
    let max = Math.max(goalBedNoon, goalWakeNoon)
    for (const night of inRange) {
      min = Math.min(min, nightAxis(night.bedStart, night.date))
      max = Math.max(max, nightAxis(night.bedEnd, night.date))
    }
    return {
      days: dayList,
      byDate: map,
      domainMin: min - 60,
      domainMax: max + 60
    }
  }, [nights, rangeDays, goalBedNoon, goalWakeNoon])

  const y = (noonMinutes: number): number =>
    ((noonMinutes - domainMin) / (domainMax - domainMin)) * plotHeight

  const slotWidth = plotWidth / rangeDays
  const barWidth = Math.min(slotWidth * 0.55, 24)

  const ticks = useMemo(() => {
    const list: number[] = []
    const start = Math.ceil(domainMin / 120) * 120
    for (let value = start; value <= domainMax; value += 120) list.push(value)
    return list
  }, [domainMin, domainMax])

  const labelEvery = rangeDays <= 7 ? 1 : rangeDays <= 14 ? 2 : 7

  const tracked = days.some((date) => byDate.has(date))

  return (
    <GlassCard>
      <Label>STAT.TREND</Label>
      {!tracked ? (
        <EmptyText>SLEEP_EMPTY_RANGE</EmptyText>
      ) : (
        <Svg width={chartWidth} height={CHART_HEIGHT} style={{ marginTop: 12 }}>
          <Defs>
            <SvgLinearGradient id="asleepBar" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={palette.gradientCool[1]} />
              <Stop offset="1" stopColor={palette.gradientCool[0]} />
            </SvgLinearGradient>
          </Defs>
          {/* goal window band */}
          <Rect
            x={AXIS_WIDTH}
            y={y(goalBedNoon)}
            width={plotWidth}
            height={Math.max(y(goalWakeNoon) - y(goalBedNoon), 0)}
            rx={8}
            fill={theme.accent}
            fillOpacity={0.1}
          />

          {ticks.map((tick) => (
            <G key={tick}>
              <Line
                x1={AXIS_WIDTH}
                x2={chartWidth}
                y1={y(tick)}
                y2={y(tick)}
                stroke={theme.HAIRLINE_COLOR}
                strokeWidth={1}
              />
              <SvgText
                x={0}
                y={y(tick) + 4}
                fontSize={10}
                fontFamily={fonts.medium}
                fill={theme.SECONDARY_TEXT_COLOR}>
                {formatMinutes(noonToClockMinutes(tick))}
              </SvgText>
            </G>
          ))}

          {days.map((date, index) => {
            const night = byDate.get(date)
            const slotX = AXIS_WIDTH + index * slotWidth
            const barX = slotX + (slotWidth - barWidth) / 2
            const showLabel =
              (rangeDays - 1 - index) % labelEvery === 0 || rangeDays <= 7

            return (
              <G key={date}>
                {night && (
                  <Rect
                    x={barX}
                    y={y(nightAxis(night.bedStart, night.date))}
                    width={barWidth}
                    height={Math.max(
                      y(nightAxis(night.bedEnd, night.date)) -
                        y(nightAxis(night.bedStart, night.date)),
                      3
                    )}
                    rx={barWidth / 2.6}
                    fill={theme.accent}
                    fillOpacity={0.26}
                  />
                )}
                {night?.sleepStart && night.sleepEnd && (
                  <Rect
                    x={barX + barWidth * 0.18}
                    y={y(nightAxis(night.sleepStart, night.date))}
                    width={barWidth * 0.64}
                    height={Math.max(
                      y(nightAxis(night.sleepEnd, night.date)) -
                        y(nightAxis(night.sleepStart, night.date)),
                      3
                    )}
                    rx={(barWidth * 0.64) / 2.6}
                    fill="url(#asleepBar)"
                  />
                )}
                {showLabel && (
                  <SvgText
                    x={slotX + slotWidth / 2}
                    y={CHART_HEIGHT - 8}
                    fontSize={10}
                    fontFamily={fonts.medium}
                    textAnchor="middle"
                    fill={theme.SECONDARY_TEXT_COLOR}>
                    {format(parseISO(date), rangeDays > 14 ? 'd.M' : 'd')}
                  </SvgText>
                )}
                {/* full-height tap target */}
                {night && (
                  <Rect
                    x={slotX}
                    y={0}
                    width={slotWidth}
                    height={plotHeight}
                    fill="transparent"
                    onPress={() => onSelectNight(date)}
                  />
                )}
              </G>
            )
          })}
        </Svg>
      )}
    </GlassCard>
  )
}

export default SleepTrendChart

const Label = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const EmptyText = styled(TranslatedText)`
  margin-top: 14px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
