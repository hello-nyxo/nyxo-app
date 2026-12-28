import { CoachingRiver } from '@components/scenes/coaching-river'
import { isFreeWeek } from '@helpers/access'
import { coachingLabel } from '@helpers/coachingLabel'
import { ScrollView } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import Animated, { FadeInDown } from 'react-native-reanimated'
import styled from 'styled-components/native'
import translate, { getCurrentLocale } from '@config/i18n'
import { useAppSelector } from '@hooks/redux'
import { usePro } from '@hooks/usePro'
import { getWeeks, localized } from '../../../src/data/coaching'
import { Image } from 'expo-image'
import { palette } from '@styles/themes'
import AmbientBackground from '@components/AmbientBackground'
import GlassCard from '@components/GlassCard'
import GradientBorderCard from '@components/GradientBorderCard'
import GradientButton from '@components/GradientButton'
import Pill from '@components/Pill'
import SfIcon from '@components/SfIcon'
import TranslatedText from '@components/TranslatedText'

const CoachingScreen = () => {
  const router = useRouter()
  const { isPro, requirePro } = usePro()
  const completed = useAppSelector((state) => state.coaching.completedLessons)
  const locale = getCurrentLocale()
  const weeks = getWeeks()

  const totalLessons = weeks.reduce((sum, week) => sum + week.lessons.length, 0)
  const doneLessons = weeks.reduce(
    (sum, week) =>
      sum +
      week.lessons.filter((lesson) => completed.includes(lesson.slug)).length,
    0
  )

  // The next unread lesson in program order — the one thing to do today.
  const upNext = (() => {
    for (const week of weeks) {
      const lesson = week.lessons.find(
        (entry) => !completed.includes(entry.slug)
      )
      if (lesson) return { week, lesson }
    }
    return undefined
  })()

  const openWeek = (slug: string, order: number) => {
    if (isFreeWeek(order)) {
      router.push({ pathname: '/week/[slug]', params: { slug } })
    } else {
      requirePro(() =>
        router.push({ pathname: '/week/[slug]', params: { slug } })
      )
    }
  }

  const openLesson = (slug: string, weekOrder: number) => {
    const go = () =>
      router.push({ pathname: '/lesson/[slug]', params: { slug } })
    if (isFreeWeek(weekOrder)) go()
    else requirePro(go)
  }

  return (
    <Screen>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
        <Subtitle>COACHING_SUBTITLE</Subtitle>

        <Animated.View entering={FadeInDown.duration(420).springify()}>
          <GradientBorderCard>
            <UpNextHeader>
              <UpNextLabel>COACHING_UP_NEXT</UpNextLabel>
              {upNext && (
                <Pill
                  label={coachingLabel(upNext.week.order)}
                  tone={
                    !isFreeWeek(upNext.week.order) && !isPro
                      ? 'amber'
                      : 'violet'
                  }
                  icon={
                    !isFreeWeek(upNext.week.order) && !isPro
                      ? 'lock.fill'
                      : undefined
                  }
                />
              )}
            </UpNextHeader>
            {upNext ? (
              <>
                <UpNextTitle>
                  {localized(upNext.lesson.title, locale)}
                </UpNextTitle>
                <MetaRow>
                  <Pill
                    tone="neutral"
                    icon="clock"
                    label={translate('COACHING_READING_TIME', {
                      minutes: upNext.lesson.readingTimeMinutes
                    })}
                  />
                </MetaRow>
              </>
            ) : (
              <>
                <UpNextTitle>
                  {translate('COACHING_ALL_DONE_TITLE')}
                </UpNextTitle>
                <UpNextBody>COACHING_ALL_DONE_BODY</UpNextBody>
              </>
            )}

            <ProgressTrack>
              <LinearGradient
                colors={palette.gradient}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={{
                  height: 6,
                  borderRadius: 3,
                  width: `${Math.max((doneLessons / totalLessons) * 100, 2)}%`
                }}
              />
            </ProgressTrack>
            <ProgressText>
              {translate('COACHING_PROGRESS', {
                done: doneLessons,
                total: totalLessons
              })}
            </ProgressText>

            {upNext && (
              <GradientButton
                title={
                  !isFreeWeek(upNext.week.order) && !isPro
                    ? 'COACHING_UNLOCK'
                    : 'COACHING_CONTINUE'
                }
                icon="play.fill"
                onPress={() =>
                  openLesson(upNext.lesson.slug, upNext.week.order)
                }
                style={{ marginTop: 16 }}
              />
            )}
          </GradientBorderCard>
        </Animated.View>

        <CoachingRiver />

        {weeks.map((week, index) => {
          const done = week.lessons.filter((lesson) =>
            completed.includes(lesson.slug)
          ).length
          const locked = !isFreeWeek(week.order) && !isPro
          return (
            <Animated.View
              key={week.slug}
              entering={FadeInDown.duration(420)
                .delay(80 + index * 70)
                .springify()}>
              <WeekCard onPress={() => openWeek(week.slug, week.order)}>
                <GlassCard style={{ padding: 0, overflow: 'hidden' }}>
                  {week.coverUrl && (
                    <CoverWrap>
                      <WeekCover
                        source={{ uri: week.coverUrl }}
                        contentFit="cover"
                        transition={200}
                      />
                      <LinearGradient
                        colors={['rgba(23,18,45,0)', palette.surface]}
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: 60
                        }}
                      />
                    </CoverWrap>
                  )}
                  <WeekBody>
                    <WeekHeader>
                      <Pill
                        label={coachingLabel(week.order)}
                        tone={locked ? 'neutral' : 'violet'}
                      />
                      {locked ? (
                        <SfIcon
                          name="lock.fill"
                          size={14}
                          tint={palette.textTertiary}
                        />
                      ) : (
                        <Progress>
                          {done}/{week.lessons.length}
                        </Progress>
                      )}
                    </WeekHeader>
                    <WeekTitle>{localized(week.title, locale)}</WeekTitle>
                    <WeekIntro numberOfLines={2}>
                      {localized(week.intro, locale)}
                    </WeekIntro>
                  </WeekBody>
                </GlassCard>
              </WeekCard>
            </Animated.View>
          )
        })}
      </ScrollView>
    </Screen>
  )
}

export default CoachingScreen

const Screen = styled(AmbientBackground)`
  flex: 1;
  background-color: ${({ theme }) => theme.PRIMARY_BACKGROUND_COLOR};
`

const Subtitle = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 15px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const UpNextHeader = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
`

const UpNextLabel = styled(TranslatedText)`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const UpNextTitle = styled.Text`
  margin-top: 10px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 22px;
  line-height: 28px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const UpNextBody = styled(TranslatedText)`
  margin-top: 6px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  line-height: 20px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const MetaRow = styled.View`
  margin-top: 10px;
  flex-direction: row;
  gap: 8px;
`

const ProgressTrack = styled.View`
  margin-top: 18px;
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
  background-color: rgba(216, 208, 242, 0.1);
`

const ProgressText = styled.Text`
  margin-top: 8px;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 12px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.TERTIARY_TEXT_COLOR};
`

const WeekCard = styled.TouchableOpacity``

const CoverWrap = styled.View`
  height: 120px;
`

const WeekCover = styled(Image)`
  width: 100%;
  height: 120px;
`

const WeekBody = styled.View`
  padding: 14px 20px 18px;
`

const WeekHeader = styled.View`
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
`

const Progress = styled.Text`
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 13px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const WeekTitle = styled.Text`
  margin-top: 10px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 20px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const WeekIntro = styled.Text`
  margin-top: 4px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 14px;
  line-height: 20px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`
