import { FC } from 'react'
import styled from 'styled-components/native'
import translate from '@config/i18n'
import { ConsistencyStats } from '@helpers/sleep/consistency'
import { formatMinutes } from '@helpers/sleep/habitual'
import { minutesToHoursString } from '@helpers/time'
import GlassCard from '@components/GlassCard'
import TranslatedText from '@components/TranslatedText'

type Props = {
  stats?: ConsistencyStats
}

/**
 * The consistency headline: average sleep, average bed/wake clock times,
 * and how much bedtime varies — the number this whole tab exists for.
 */
const ConsistencySummary: FC<Props> = ({ stats }) => {
  if (!stats) {
    return (
      <GlassCard>
        <Label>CONSISTENCY.TITLE</Label>
        <EmptyText>SLEEP_EMPTY_RANGE</EmptyText>
      </GlassCard>
    )
  }

  return (
    <GlassCard>
      <Label>CONSISTENCY.TITLE</Label>
      <HeadlineRow>
        <Headline selectable>
          {minutesToHoursString(stats.avgDurationMinutes)}
        </Headline>
        <HeadlineCaption>CONSISTENCY.AVG_SLEEP</HeadlineCaption>
      </HeadlineRow>

      <FigureRow>
        <Figure>
          <FigureValue selectable>
            {formatMinutes(stats.avgBedtimeMinutes)}
          </FigureValue>
          <FigureLabel>CONSISTENCY.AVG_BEDTIME</FigureLabel>
        </Figure>
        <Figure>
          <FigureValue selectable>
            {formatMinutes(stats.avgWakeMinutes)}
          </FigureValue>
          <FigureLabel>CONSISTENCY.AVG_WAKE</FigureLabel>
        </Figure>
        <Figure>
          <RegularityValue selectable>
            {stats.bedtimeRegularityMinutes !== undefined
              ? `±${stats.bedtimeRegularityMinutes} min`
              : '–'}
          </RegularityValue>
          <FigureLabel>CONSISTENCY.REGULARITY</FigureLabel>
        </Figure>
      </FigureRow>

      <Footer>
        {translate('CONSISTENCY.BASED_ON', { nights: stats.nightsTracked })}
      </Footer>
    </GlassCard>
  )
}

export default ConsistencySummary

const Label = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const HeadlineRow = styled.View`
  margin-top: 8px;
  flex-direction: row;
  align-items: baseline;
  gap: 10px;
`

const Headline = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 40px;
  font-variant: tabular-nums;
  letter-spacing: -0.5px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const HeadlineCaption = styled(TranslatedText)`
  flex: 1;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const FigureRow = styled.View`
  margin-top: 14px;
  flex-direction: row;
  gap: 12px;
`

const Figure = styled.View`
  flex: 1;
`

const FigureValue = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const RegularityValue = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.accent};
`

const FigureLabel = styled(TranslatedText)`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const EmptyText = styled(TranslatedText)`
  margin-top: 10px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const Footer = styled.Text`
  margin-top: 12px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
