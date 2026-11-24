import { FC, useState } from 'react'
import { Alert } from 'react-native'
import * as Haptics from 'expo-haptics'
import styled from 'styled-components/native'
import translate from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { setGoalBedtime, setGoalWake } from '@reducers/settings'
import { groupIntoSleepNights } from '@helpers/sleep/consistency'
import { formatMinutes } from '@helpers/sleep/habitual'
import { analyzeSchedule } from '@helpers/sleep/recommendation'
import { goalDurationMinutes } from '@helpers/sleep/streak'
import { minutesToHoursString } from '@helpers/time'
import { palette } from '@styles/themes'
import GlassCard from '@components/GlassCard'
import SfIcon from '@components/SfIcon'
import TimeWheel from '@components/TimeWheel'
import TranslatedText from '@components/TranslatedText'

type Field = 'bedtime' | 'wake'

/**
 * Goal bedtime and wake-up as two expandable rows with native time wheels,
 * plus the "recalculate from my last 30 days" door. Used inline in Profile
 * and inside the Tonight schedule sheet.
 */
const ScheduleEditor: FC = () => {
  const dispatch = useAppDispatch()
  const goalBedtime = useAppSelector(
    (state) => state.settings.goalBedtimeMinutes
  )
  const goalWake = useAppSelector((state) => state.settings.goalWakeMinutes)
  const rawNights = useAppSelector((state) => state.nights)
  const [open, setOpen] = useState<Field | undefined>()

  const toggle = (field: Field) => {
    if (process.env.EXPO_OS === 'ios') {
      Haptics.selectionAsync().catch(() => undefined)
    }
    setOpen((current) => (current === field ? undefined : field))
  }

  const recalculate = () => {
    const analysis = analyzeSchedule(groupIntoSleepNights(rawNights))
    if (!analysis) {
      Alert.alert(
        translate('SCHEDULE.RECALCULATE'),
        translate('SCHEDULE.RECALC_NONE')
      )
      return
    }
    Alert.alert(
      translate('SCHEDULE.RECALC_TITLE'),
      translate('SCHEDULE.RECALC_BODY', {
        bedtime: formatMinutes(analysis.recommendedBedtimeMinutes),
        wake: formatMinutes(analysis.recommendedWakeMinutes),
        reason: translate(
          analysis.reason === 'keep'
            ? 'ONBOARDING.RECOMMEND_KEEP'
            : 'ONBOARDING.RECOMMEND_EXTEND',
          { duration: minutesToHoursString(analysis.avgDurationMinutes) }
        )
      }),
      [
        { text: translate('CANCEL'), style: 'cancel' },
        {
          text: translate('SCHEDULE.APPLY'),
          onPress: () => {
            dispatch(setGoalBedtime(analysis.recommendedBedtimeMinutes))
            dispatch(setGoalWake(analysis.recommendedWakeMinutes))
          }
        }
      ]
    )
  }

  return (
    <GlassCard style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
      <Row onPress={() => toggle('bedtime')}>
        <RowLabel>SCHEDULE.BEDTIME</RowLabel>
        <RowValue $active={open === 'bedtime'}>
          {formatMinutes(goalBedtime)}
        </RowValue>
      </Row>
      {open === 'bedtime' && (
        <TimeWheel
          minutes={goalBedtime}
          onChange={(minutes) => dispatch(setGoalBedtime(minutes))}
        />
      )}
      <Divider />
      <Row onPress={() => toggle('wake')}>
        <RowLabel>SCHEDULE.WAKE</RowLabel>
        <RowValue $active={open === 'wake'}>{formatMinutes(goalWake)}</RowValue>
      </Row>
      {open === 'wake' && (
        <TimeWheel
          minutes={goalWake}
          onChange={(minutes) => dispatch(setGoalWake(minutes))}
        />
      )}
      <Divider />
      <Row disabled>
        <RowHint>
          {translate('SCHEDULE.DURATION', {
            duration: minutesToHoursString(
              goalDurationMinutes(goalBedtime, goalWake)
            )
          })}
        </RowHint>
      </Row>
      <Divider />
      <Row onPress={recalculate}>
        <RowAction>SCHEDULE.RECALCULATE</RowAction>
        <SfIcon name="sparkles" size={16} tint={palette.violet} />
      </Row>
    </GlassCard>
  )
}

export default ScheduleEditor

const Row = styled.TouchableOpacity`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 0px;
`

const RowLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const RowValue = styled.Text<{ $active: boolean }>`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  font-variant: tabular-nums;
  color: ${({ theme, $active }) =>
    $active ? theme.accent : theme.PRIMARY_TEXT_COLOR};
`

const RowHint = styled.Text`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 13px;
  color: ${({ theme }) => theme.TERTIARY_TEXT_COLOR};
`

const RowAction = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  color: #b9aeff;
`

const Divider = styled.View`
  height: 1px;
  background-color: ${({ theme }) => theme.HAIRLINE_COLOR};
`
