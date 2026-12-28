import { ScrollView } from 'react-native'
import styled from 'styled-components/native'
import AmbientBackground from '@components/AmbientBackground'
import ScheduleEditor from '@components/schedule/ScheduleEditor'
import TranslatedText from '@components/TranslatedText'

/** Form sheet from the Tonight hero: edit the goal schedule in place. */
const ScheduleSheet = () => (
  <Screen>
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
      <Intro>ONBOARDING.BEDTIME_BODY</Intro>
      <ScheduleEditor />
    </ScrollView>
  </Screen>
)

export default ScheduleSheet

const Screen = styled(AmbientBackground)`
  flex: 1;
`

const Intro = styled(TranslatedText)`
  margin: 4px 4px 12px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  line-height: 20px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
