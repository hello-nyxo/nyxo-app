import { LockedFeature } from '@components/pro-offer'
import { isFreeWeek } from '@helpers/access'
import { usePro } from '@hooks/usePro'
import { ScrollView } from 'react-native'
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import translate, { getCurrentLocale } from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { toggleLessonComplete } from '@reducers/coaching'
import { getLesson, localized } from '../../../../src/data/coaching'
import { Image } from 'expo-image'
import AmbientBackground from '@components/AmbientBackground'
import GradientButton from '@components/GradientButton'
import QuestionnaireCard from '@components/coaching/QuestionnaireCard'
import RichTextContent from '@components/coaching/RichTextContent'
import TranslatedText from '@components/TranslatedText'

const LessonScreen = () => {
  const router = useRouter()
  const { isPro, loading } = usePro()
  const dispatch = useAppDispatch()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const completed = useAppSelector((state) => state.coaching.completedLessons)
  const locale = getCurrentLocale()
  const found = slug ? getLesson(slug) : undefined

  if (!found) {
    return <Redirect href="/coaching" />
  }
  if (!isFreeWeek(found.week.order) && !isPro) {
    return loading ? null : <LockedFeature context="course" />
  }

  const { lesson } = found
  const done = completed.includes(lesson.slug)

  const markComplete = () => {
    dispatch(toggleLessonComplete(lesson.slug))
    if (!done) {
      if (process.env.EXPO_OS === 'ios') {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => undefined)
      }
      router.back()
    }
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Animated.View entering={FadeInDown.duration(380).springify()}>
          {lesson.coverUrl && (
            <Cover
              source={{ uri: lesson.coverUrl }}
              contentFit="cover"
              transition={200}
            />
          )}
          <Title selectable>{localized(lesson.title, locale)}</Title>
          <Meta>
            {translate('COACHING_READING_TIME', {
              minutes: lesson.readingTimeMinutes
            })}
          </Meta>
          <RichTextContent document={localized(lesson.content, locale)} />

          {lesson.additionalInformation && (
            <AdditionalSection>
              <SectionLabel>COACHING_ADDITIONAL</SectionLabel>
              <RichTextContent
                document={localized(lesson.additionalInformation, locale)}
              />
            </AdditionalSection>
          )}

          {lesson.questionnaire && (
            <QuestionnaireCard
              lessonSlug={lesson.slug}
              questionnaire={lesson.questionnaire}
            />
          )}

          <GradientButton
            title={done ? 'COACHING_COMPLETED' : 'COACHING_MARK_COMPLETE'}
            icon={done ? 'checkmark' : undefined}
            variant={done ? 'ghost' : 'gradient'}
            onPress={markComplete}
            style={{ marginTop: 28 }}
          />
        </Animated.View>
      </ScrollView>
    </Screen>
  )
}

export default LessonScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const Title = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 28px;
  line-height: 34px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Cover = styled(Image)`
  width: 100%;
  height: 190px;
  border-radius: 16px;
  margin-bottom: 16px;
`

const AdditionalSection = styled.View`
  margin-top: 24px;
  padding-top: 16px;
  border-top-width: 0.5px;
  border-top-color: ${({ theme }) => theme.HAIRLINE_COLOR};
`

const SectionLabel = styled(TranslatedText)`
  margin-bottom: 4px;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const Meta = styled.Text`
  margin: 6px 0px 10px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 13px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
