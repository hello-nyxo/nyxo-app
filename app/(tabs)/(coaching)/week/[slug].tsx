import { LockedFeature } from '@components/pro-offer'
import { coachingLabel } from '@helpers/coachingLabel'
import { isFreeWeek } from '@helpers/access'
import { usePro } from '@hooks/usePro'
import { ScrollView } from 'react-native'
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled, { useTheme } from 'styled-components/native'
import translate, { getCurrentLocale } from '@config/i18n'
import { useAppSelector } from '@hooks/redux'
import { getWeek, localized } from '../../../../src/data/coaching'
import AmbientBackground from '@components/AmbientBackground'
import GlassCard from '@components/GlassCard'
import SfIcon from '@components/SfIcon'

const WeekScreen = () => {
  const router = useRouter()
  const { isPro, loading } = usePro()
  const theme = useTheme()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const completed = useAppSelector((state) => state.coaching.completedLessons)
  const locale = getCurrentLocale()
  const week = slug ? getWeek(slug) : undefined

  if (!week) {
    return <Redirect href="/coaching" />
  }
  if (!isFreeWeek(week.order) && !isPro) {
    return loading ? null : <LockedFeature context="course" />
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: coachingLabel(week.order)
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 32 }}>
        <Title>{localized(week.title, locale)}</Title>
        <Intro>{localized(week.intro, locale)}</Intro>

        {week.lessons.map((lesson, index) => {
          const done = completed.includes(lesson.slug)
          return (
            <Animated.View
              key={lesson.slug}
              entering={FadeInDown.duration(380)
                .delay(index * 60)
                .springify()}>
              <LessonRow
                onPress={() =>
                  router.push({
                    pathname: '/lesson/[slug]',
                    params: { slug: lesson.slug }
                  })
                }>
                <GlassCard
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    padding: 16,
                    paddingHorizontal: 18,
                    borderRadius: 16
                  }}>
                  <LessonInfo>
                    <LessonTitle>{localized(lesson.title, locale)}</LessonTitle>
                    <LessonMeta>
                      {translate('COACHING_READING_TIME', {
                        minutes: lesson.readingTimeMinutes
                      })}
                    </LessonMeta>
                  </LessonInfo>
                  <SfIcon
                    name={done ? 'checkmark.circle.fill' : 'chevron.right'}
                    size={done ? 20 : 14}
                    tint={done ? theme.accent : theme.SECONDARY_TEXT_COLOR}
                  />
                </GlassCard>
              </LessonRow>
            </Animated.View>
          )
        })}
      </ScrollView>
    </Screen>
  )
}

export default WeekScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const Title = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 28px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Intro = styled.Text`
  margin-bottom: 8px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  line-height: 22px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const LessonRow = styled.TouchableOpacity``

const LessonInfo = styled.View`
  flex: 1;
`

const LessonTitle = styled.Text`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 16px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const LessonMeta = styled.Text`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
