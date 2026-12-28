import * as Device from 'expo-device'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useEvening } from '@hooks/useEvening'
import { useReview } from '@hooks/useReview'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { usePro } from '@hooks/usePro'
import { chooseRoutine } from '@reducers/routine'
import { setExperiment } from '@reducers/evenings'
import { isFreeWeek } from '@helpers/access'
import { experimentCount, playbook, compareHabits } from '@helpers/evening'
import translate, { getCurrentLocale, localizedFormat } from '@config/i18n'
import { getWeeks, localized } from '../../../src/data/coaching'
import {
  words,
  patternText,
  Page,
  Tap,
  Door,
  ui
} from '@components/tonight/evening-ui'
import { useHealthKit } from '@hooks/useHealthKit'
import { useState } from 'react'
import { requestNotificationPermission } from '../../../src/services/notifications'
import { setNotificationsEnabled } from '@reducers/settings'
import SfIcon from '@components/SfIcon'

export default function Review() {
  const { evening, now } = useEvening()
  const [demo, setDemo] = useState(false)
  const review = useReview(evening, now, demo)
  const {
    checks,
    completed,
    pattern,
    week,
    previous,
    experiment,
    day,
    habit,
    idea,
    anchor,
    today
  } = review
  const { enabled, connect, sync, syncing } = useHealthKit()
  const { isPro, loading } = usePro()
  const notifications = useAppSelector((s) => s.settings.notificationsEnabled)
  const [denied, setDenied] = useState(false)
  const done = useAppSelector((s) => s.coaching.completedLessons)
  const router = useRouter()
  const dispatch = useAppDispatch()
  const active = day > 0 && experiment
  const options = playbook(anchor, completed, checks)
  const comparison = isPro ? compareHabits(options) : undefined
  const repeatHabit = comparison?.first ?? options[0]
  const testHabit = active ? active.habit : habit
  const label = translate('RITUAL.' + testHabit)
  const locale = getCurrentLocale()
  const pending = getWeeks().flatMap((week) =>
    week.lessons
      .filter((l) => !done.includes(l.slug))
      .map((lesson) => ({ lesson, week }))
  )
  const upcoming = pending[0]?.week
  const matcher = {
    phone: /screen|phone|puhel|ruutu|digital/i,
    lights: /light|valo|rytmi|rhythm/i,
    list: /stress|mind|huol|list|mieli/i,
    read: /relax|read|rauhoi|rentout|evening|ilta/i
  }[testHabit]
  const next =
    pending.find(
      ({ lesson, week }) =>
        week.order === upcoming?.order &&
        matcher.test(
          [localized(lesson.title, locale), ...lesson.keywords].join(' ')
        )
    ) ?? pending[0]
  const start = () => {
    dispatch(chooseRoutine(habit))
    dispatch(setExperiment({ start: today, habit }))
  }
  const ask = async () => {
    const granted = await requestNotificationPermission()
    dispatch(setNotificationsEnabled(granted))
    setDenied(!granted)
  }
  return (
    <Page>
      <View style={[ui.tile, { backgroundColor: '#292048' }]}>
        <Text style={ui.accent}>
          {localizedFormat(week.days[0].date, 'd MMM')} –{' '}
          {localizedFormat(anchor, 'd MMM')}
        </Text>
        <Text style={ui.title}>{words('week', { n: week.marked })}</Text>
        <View style={ui.line}>
          {week.days.map((d) => (
            <View
              key={+d.date}
              style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <Text style={ui.note}>{localizedFormat(d.date, 'EEEEE')}</Text>
              <View
                style={{
                  aspectRatio: 1,
                  width: '100%',
                  maxWidth: 36,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 18,
                  backgroundColor: d.habit ? '#c5b6ff' : '#403559'
                }}>
                {d.habit ? (
                  <SfIcon name="checkmark" size={16} tint="#2a164b" />
                ) : (
                  <Text style={ui.note}>{d.date.getDate()}</Text>
                )}
              </View>
            </View>
          ))}
        </View>
        <Text style={ui.body}>
          {week.logged
            ? words('logged', {
                n: week.onTime,
                total: week.logged,
                delay: week.delay ?? 0
              })
            : words('logHelp')}
        </Text>
        {isPro && (
          <Text style={ui.note}>
            {words('previous', { n: previous.marked })}{' '}
            {previous.logged > 0 &&
              words('previousTime', {
                n: previous.onTime,
                count: previous.logged
              })}
          </Text>
        )}
      </View>
      <View style={ui.tile}>
        <Text style={ui.accent}>{words(demo ? 'sample' : 'analysis')}</Text>
        {pattern ? (
          <>
            <Text style={ui.title}>{patternText(pattern)}</Text>
            <Text style={ui.note}>
              {words('coverage', { count: pattern.count })}
            </Text>
          </>
        ) : (
          <>
            <Text style={ui.body}>
              {words(enabled ? 'insufficient' : 'optional')}
            </Text>
            <Tap
              label={words(enabled ? 'refresh' : 'connect')}
              soft
              disabled={syncing}
              onPress={() => {
                if (enabled) void sync()
                else void connect()
              }}
            />
          </>
        )}
        {!Device.isDevice && !enabled && (
          <Tap
            soft
            label={words(demo ? 'hideSample' : 'preview')}
            onPress={() => setDemo(!demo)}
          />
        )}
      </View>
      <View style={ui.tile}>
        <Text style={ui.accent}>
          {active ? words('day', { n: day }) : words('experiment')}
        </Text>
        <Text style={ui.title}>{label}</Text>
        {!active && <Text style={ui.body}>{words('why_' + idea)}</Text>}
        <Text style={ui.body}>{words('try_' + testHabit)}</Text>
        {experiment && (
          <Text style={ui.note}>
            {words('progress', {
              name: translate('RITUAL.' + experiment.habit),
              n: experimentCount(experiment, completed, evening)
            })}
          </Text>
        )}
        {active ? (
          <>
            <Tap onPress={() => router.navigate('/')} label={words('go')} />
            {!notifications && (
              <Tap soft label={words('notify')} onPress={ask} />
            )}
            {denied && <Text style={ui.note}>{words('denied')}</Text>}
            <Tap
              soft
              onPress={() => dispatch(setExperiment(undefined))}
              label={words('stop')}
            />
          </>
        ) : (
          <Tap onPress={start} label={words('start')} />
        )}
        {next && (
          <Door
            title={localized(next.lesson.title, locale)}
            hint={
              words('reader') +
              (!isFreeWeek(next.week.order) && !isPro ? ' · Pro' : '')
            }
            icon="book.fill"
            onPress={() =>
              router.push({
                pathname: '/lesson/[slug]',
                params: { slug: next.lesson.slug }
              })
            }
          />
        )}
      </View>
      <View style={ui.tile}>
        <Text style={ui.accent}>{words('long')} · Nyxo Pro</Text>
        <Text style={ui.title}>{words('playbook')}</Text>
        {isPro ? (
          <>
            {options.length === 0 && (
              <Text style={ui.body}>{words('empty')}</Text>
            )}
            {comparison && (
              <Text style={ui.body}>
                {words('evidence', {
                  name: translate('RITUAL.' + comparison.first.habit),
                  n: comparison.first.onTime,
                  count: comparison.first.logged,
                  other: comparison.otherOnTime,
                  total: comparison.otherLogged
                })}
              </Text>
            )}
            {options.map((entry) => (
              <View key={entry.habit} style={{ gap: 6 }}>
                <Text style={ui.body}>
                  {translate('RITUAL.' + entry.habit)} · {entry.tries}
                </Text>
                <View style={ui.bar}>
                  <View
                    style={{
                      backgroundColor:
                        entry === repeatHabit ? '#ffc791' : '#b8a4ff',
                      width: (entry.tries / 28) * 100 + '%',
                      height: 6
                    }}
                  />
                </View>
                {entry.logged > 0 && (
                  <Text style={ui.note}>
                    {words('pair', { n: entry.onTime, count: entry.logged })}
                  </Text>
                )}
              </View>
            ))}
            <Text style={ui.note}>{words('caution')}</Text>
            {repeatHabit && !active && (
              <Tap
                soft
                onPress={() => {
                  dispatch(chooseRoutine(repeatHabit.habit))
                  router.navigate('/')
                }}
                label={words('repeat', {
                  name: translate('RITUAL.' + repeatHabit.habit)
                })}
              />
            )}
          </>
        ) : (
          <>
            <Text style={ui.body}>{words('unlock')}</Text>
            <Tap
              soft
              label={words('compare')}
              disabled={loading}
              onPress={() => router.push('/paywall')}
            />
          </>
        )}
      </View>
    </Page>
  )
}
