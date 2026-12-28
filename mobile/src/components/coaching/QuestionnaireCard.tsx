import { FC } from 'react'
import * as Haptics from 'expo-haptics'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled, { useTheme } from 'styled-components/native'
import { getCurrentLocale } from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { answerQuizQuestion } from '@reducers/coaching'
import {
  localized,
  Questionnaire,
  resolveQuizResult
} from '../../data/coaching'
import RichTextContent from './RichTextContent'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'

type Props = {
  lessonSlug: string
  questionnaire: Questionnaire
}

const curve = { borderCurve: 'continuous' as const }

/**
 * Scored single-select quiz attached to a lesson. Answers persist per
 * lesson; once every question is answered the matching result bucket
 * (average score vs [lowEnd, highEnd]) is revealed.
 */
const QuestionnaireCard: FC<Props> = ({ lessonSlug, questionnaire }) => {
  const dispatch = useAppDispatch()
  const theme = useTheme()
  const locale = getCurrentLocale()
  const answers = useAppSelector(
    (state) => state.coaching.quizAnswers?.[lessonSlug] ?? {}
  )

  const choose = (questionId: string, score: number) => {
    if (process.env.EXPO_OS === 'ios') {
      Haptics.selectionAsync().catch(() => undefined)
    }
    dispatch(answerQuizQuestion({ lessonSlug, questionId, score }))
  }

  const result = resolveQuizResult(questionnaire, answers)

  return (
    <Card style={curve}>
      <HeaderRow>
        <SfIcon name="checklist" size={16} tint={theme.accent} />
        <Title selectable>{localized(questionnaire.title, locale)}</Title>
      </HeaderRow>

      {questionnaire.questions.map((question, questionIndex) => {
        const chosen = answers[question.id]
        return (
          <QuestionBlock key={question.id}>
            <QuestionText selectable>
              {`${questionIndex + 1}. ${localized(question.question, locale)}`}
            </QuestionText>
            <AnswerList>
              {question.answers.map((answer) => {
                const selected = chosen === answer.score
                return (
                  <AnswerChip
                    key={answer.id}
                    style={curve}
                    $selected={selected}
                    onPress={() => choose(question.id, answer.score)}>
                    <AnswerText $selected={selected}>
                      {localized(answer.title, locale)}
                    </AnswerText>
                  </AnswerChip>
                )
              })}
            </AnswerList>
          </QuestionBlock>
        )
      })}

      {result && (
        <Animated.View entering={FadeInDown.duration(360).springify()}>
          <ResultBlock style={curve}>
            <ResultLabel>QUIZ_RESULT</ResultLabel>
            <ResultTitle selectable>
              {localized(result.title, locale)}
            </ResultTitle>
            <RichTextContent document={localized(result.description, locale)} />
          </ResultBlock>
        </Animated.View>
      )}
    </Card>
  )
}

export default QuestionnaireCard

const Card = styled.View`
  margin-top: 28px;
  padding: 20px;
  border-radius: 18px;
  border: 1px solid ${({ theme }) => theme.BORDER_COLOR};
  background-color: ${({ theme }) => theme.SECONDARY_BACKGROUND_COLOR};
`

const HeaderRow = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 8px;
`

const Title = styled.Text`
  flex: 1;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const QuestionBlock = styled.View`
  margin-top: 18px;
`

const QuestionText = styled.Text`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  line-height: 21px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const AnswerList = styled.View`
  margin-top: 10px;
  gap: 8px;
`

const AnswerChip = styled.TouchableOpacity<{ $selected: boolean }>`
  padding: 12px 14px;
  border-radius: 12px;
  border: 1.5px solid
    ${({ theme, $selected }) =>
      $selected ? theme.accent : theme.HAIRLINE_COLOR};
  background-color: ${({ $selected, theme }) =>
    $selected ? theme.accentSoft : 'transparent'};
`

const AnswerText = styled.Text<{ $selected: boolean }>`
  font-family: ${({ theme, $selected }) =>
    $selected ? theme.FONT_MEDIUM : theme.FONT_REGULAR};
  font-size: 14px;
  line-height: 19px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const ResultBlock = styled.View`
  margin-top: 20px;
  padding: 16px;
  border-radius: 14px;
  background-color: ${({ theme }) => theme.accentSoft};
`

const ResultLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.accent};
`

const ResultTitle = styled.Text`
  margin-top: 4px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`
