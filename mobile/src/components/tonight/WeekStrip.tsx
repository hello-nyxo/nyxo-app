import { FC } from 'react'
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop
} from 'react-native-svg'
import styled from 'styled-components/native'
import { parseISO } from 'date-fns'
import { localizedFormat } from '@config/i18n'
import { DaySummary } from '@helpers/sleep/streak'
import { palette } from '@styles/themes'
import SfIcon from '@components/SfIcon'

type Props = {
  days: DaySummary[]
  onSelectDay?: (date: string) => void
}

const RING = 40
const STROKE = 3.5
const RADIUS = (RING - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/**
 * Seven day-rings: the ring fills with how much of the goal duration you
 * slept, an on-goal bedtime earns the check. Today is the filled disc.
 */
const WeekStrip: FC<Props> = ({ days, onSelectDay }) => (
  <Row>
    {days.map((day) => (
      <Day
        key={day.date}
        disabled={!day.hasData || !onSelectDay}
        onPress={() => onSelectDay?.(day.date)}
        accessibilityLabel={`${localizedFormat(parseISO(day.date), 'cccc')}, ${
          day.hasData ? `${Math.round(day.progress * 100)}%` : 'no data'
        }`}>
        <Svg width={RING} height={RING}>
          <Defs>
            <SvgLinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.gradientCool[0]} />
              <Stop offset="1" stopColor={palette.gradientCool[1]} />
            </SvgLinearGradient>
            <SvgLinearGradient id="ringGoal" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={palette.gradient[0]} />
              <Stop offset="0.6" stopColor={palette.gradient[1]} />
              <Stop offset="1" stopColor={palette.gradient[2]} />
            </SvgLinearGradient>
          </Defs>
          {day.isToday && (
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS - STROKE}
              fill={palette.violetSoft}
            />
          )}
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            stroke={palette.border}
            strokeWidth={STROKE}
            fill="none"
          />
          {day.hasData && (
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={RADIUS}
              stroke={day.onGoal ? 'url(#ringGoal)' : 'url(#ring)'}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${CIRCUMFERENCE * day.progress} ${CIRCUMFERENCE}`}
              rotation={-90}
              originX={RING / 2}
              originY={RING / 2}
              fill="none"
            />
          )}
        </Svg>
        <Inside>
          {day.onGoal ? (
            <SfIcon name="checkmark" size={13} tint={palette.text} />
          ) : (
            <DayNumber $muted={!day.hasData}>
              {localizedFormat(parseISO(day.date), 'd')}
            </DayNumber>
          )}
        </Inside>
        <DayLabel $today={day.isToday}>
          {localizedFormat(parseISO(day.date), 'ccccc')}
        </DayLabel>
      </Day>
    ))}
  </Row>
)

export default WeekStrip

const Row = styled.View`
  flex-direction: row;
  justify-content: space-between;
`

const Day = styled.TouchableOpacity`
  align-items: center;
  gap: 6px;
  width: ${RING}px;
`

const Inside = styled.View`
  position: absolute;
  top: 0;
  width: ${RING}px;
  height: ${RING}px;
  align-items: center;
  justify-content: center;
`

const DayNumber = styled.Text<{ $muted: boolean }>`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
  font-variant: tabular-nums;
  color: ${({ theme, $muted }) =>
    $muted ? theme.TERTIARY_TEXT_COLOR : theme.PRIMARY_TEXT_COLOR};
`

const DayLabel = styled.Text<{ $today: boolean }>`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 11px;
  color: ${({ theme, $today }) =>
    $today ? theme.PRIMARY_TEXT_COLOR : theme.TERTIARY_TEXT_COLOR};
`
