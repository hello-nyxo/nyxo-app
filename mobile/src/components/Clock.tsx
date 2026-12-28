import { WIDTH } from '@helpers/Dimensions'
import useSleep from '@hooks/useSleep'
import { palette } from '@styles/themes'
import { Value } from '@typings/Sleepdata'
import { FC } from 'react'
import Animated from 'react-native-reanimated'
import Svg from 'react-native-svg'
import styled from 'styled-components/native'
import ClockTimes from './clock/ClockTimes'
import FallAsleepWindow from './clock/FallAsleepWindow'
import MinuteSticks from './clock/MinuteSticks'
import SleepArc from './clock/SleepArc'
import SleepTime from './clock/SleepTime'
import TranslatedText from './TranslatedText'

const containerSize = WIDTH - 40
const x: number = containerSize / 2
const y: number = x

const radius: number = containerSize / 2 - 30
const inBedRadius: number = containerSize / 2 - 15
const fallAsleepRadius: number = containerSize / 2 - 5

const Clock: FC = () => {
  const {
    windowStart,
    windowEnd,
    night,
    inBedDuration,
    asleepDuration,
    sleepStart,
    sleepEnd,
    bedStart,
    bedEnd
  } = useSleep()

  return (
    <Card style={{ borderCurve: 'continuous' }}>
      <HeaderRow>
        <Title>STAT.TITLE</Title>
        <Legend>
          <LegendItem>
            <Circle />
            <LegendText>INBED</LegendText>
          </LegendItem>
          <LegendItem>
            <Ball />
            <LegendText>ASLEEP</LegendText>
          </LegendItem>
        </Legend>
      </HeaderRow>

      <ClockContainer
        style={{ height: containerSize + 15, width: containerSize + 15 }}>
        <Svg width={containerSize} height={containerSize}>
          <MinuteSticks x={x} y={y} radius={radius} />
          <ClockTimes x={x} y={y} radius={radius} />
          <FallAsleepWindow
            goToSleepWindowStart={windowStart}
            goToSleepWindowEnd={windowEnd}
            x={x}
            y={y}
            radius={fallAsleepRadius}
          />
          <SleepArc
            night={night}
            value={Value.InBed}
            strokeWidth={12}
            outline
            color={palette.violet}
            x={x}
            y={y}
            radius={inBedRadius}
          />
          <SleepArc
            night={night}
            value={Value.Awake}
            strokeWidth={8}
            color={palette.pink}
            x={x}
            y={y}
            radius={inBedRadius}
          />
          <SleepArc
            night={night}
            value={Value.Asleep}
            strokeWidth={8}
            color={palette.violet}
            x={x}
            y={y}
            radius={inBedRadius}
          />

          <SleepTime
            y={y}
            x={x}
            hasData={inBedDuration > 0 || asleepDuration > 0}
            timeInBed={inBedDuration}
            timeAsleep={asleepDuration}
            sleepStart={sleepStart}
            sleepEnd={sleepEnd}
            bedStart={bedStart}
            bedEnd={bedEnd}
          />
        </Svg>
      </ClockContainer>
      {night.length === 0 && <EmptyNote>SLEEP_EMPTY_DAY</EmptyNote>}
    </Card>
  )
}

export default Clock

const Card = styled(Animated.View)`
  background-color: ${({ theme }) => theme.SECONDARY_BACKGROUND_COLOR};
  border: 1px solid ${({ theme }) => theme.BORDER_COLOR};
  border-radius: 20px;
  padding: 18px 16px 12px;
  align-items: stretch;
`

const HeaderRow = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 0px 4px;
`

const ClockContainer = styled.View`
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5px;
`

const Title = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const Legend = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 12px;
`

const LegendItem = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 5px;
`

const Circle = styled.View`
  height: 10px;
  width: 10px;
  border-radius: 10px;
  border: 2px solid ${({ theme }) => theme.accent};
`

const Ball = styled.View`
  height: 10px;
  width: 10px;
  border-radius: 10px;
  background-color: ${({ theme }) => theme.accent};
`

const LegendText = styled(TranslatedText)`
  font-size: 11px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
`

const EmptyNote = styled(TranslatedText)`
  padding: 0px 0px 8px;
  text-align: center;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 13px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
