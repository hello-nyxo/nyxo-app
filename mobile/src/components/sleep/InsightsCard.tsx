import { FC } from 'react'
import styled, { useTheme } from 'styled-components/native'
import GlassCard from '@components/GlassCard'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'
import {
  getFormattedDateOrPlaceholder,
  minutesToHoursString
} from '@helpers/time'
import useSleep from '@hooks/useSleep'

/**
 * The selected night at a glance: bed and wake times, durations, efficiency,
 * plus tonight's real target window from the bedtime engine.
 */
const InsightsCard: FC = () => {
  const theme = useTheme()
  const {
    bedStart,
    bedEnd,
    sleepStart,
    sleepEnd,
    efficiency,
    inBedDuration,
    asleepDuration,
    windowStart,
    windowEnd
  } = useSleep()

  const stats = [
    {
      icon: 'bed.double.fill',
      label: 'STAT.WENT_TO_BED',
      value: getFormattedDateOrPlaceholder(bedStart ?? sleepStart, 'H:mm')
    },
    {
      icon: 'sunrise.fill',
      label: 'STAT.GOT_UP',
      value: getFormattedDateOrPlaceholder(bedEnd ?? sleepEnd, 'H:mm')
    },
    {
      icon: 'moon.zzz.fill',
      label: 'STAT.SLEEP',
      value: asleepDuration > 0 ? minutesToHoursString(asleepDuration) : '-'
    },
    {
      icon: 'percent',
      label: 'STAT.EFFICIENCY',
      value: inBedDuration > 0 && asleepDuration > 0 ? efficiency : '-'
    }
  ]

  return (
    <GlassCard>
      <CardLabel>STAT.STATISTICS</CardLabel>
      <Grid>
        {stats.map((stat) => (
          <Figure key={stat.label}>
            <IconWrap style={{ borderCurve: 'continuous' }}>
              <SfIcon name={stat.icon} size={15} tint={theme.accent} />
            </IconWrap>
            <FigureText>
              <Value selectable>{stat.value}</Value>
              <Description>{stat.label}</Description>
            </FigureText>
          </Figure>
        ))}
      </Grid>

      <WindowRow>
        <SfIcon name="moon.stars.fill" size={14} tint={theme.accent} />
        <WindowLabel>STAT.WINDOW</WindowLabel>
        <WindowValue>
          {getFormattedDateOrPlaceholder(windowStart, 'H:mm')}–
          {getFormattedDateOrPlaceholder(windowEnd, 'H:mm')}
        </WindowValue>
      </WindowRow>
    </GlassCard>
  )
}

export default InsightsCard

const CardLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const Grid = styled.View`
  margin-top: 14px;
  flex-direction: row;
  flex-wrap: wrap;
  row-gap: 16px;
`

const Figure = styled.View`
  width: 50%;
  flex-direction: row;
  align-items: center;
  gap: 10px;
`

const IconWrap = styled.View`
  width: 32px;
  height: 32px;
  border-radius: 10px;
  align-items: center;
  justify-content: center;
  background-color: ${({ theme }) => theme.accentSoft};
`

const FigureText = styled.View`
  flex: 1;
`

const Value = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Description = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const WindowRow = styled.View`
  margin-top: 16px;
  padding-top: 12px;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  border-top-width: 0.5px;
  border-top-color: ${({ theme }) => theme.HAIRLINE_COLOR};
`

const WindowLabel = styled(TranslatedText)`
  flex: 1;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const WindowValue = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 15px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.accent};
`
