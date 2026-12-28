import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { format, parseISO, subDays } from 'date-fns'
import { LinearGradient } from 'expo-linear-gradient'
import { useHealthKit } from '@hooks/useHealthKit'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { baseline, compareActivity, Metric, Recap } from '@helpers/sleep/recap'
import { exampleRecaps } from '@helpers/sleep/recap-example'
import { isTestBuild } from '@helpers/environment'
import { setExample } from '@reducers/health'
import { clock, span, Tap, ui } from '@components/tonight/evening-ui'
import translate, { localizedFormat, getCurrentLocale } from '@config/i18n'
import SfIcon from '@components/SfIcon'
import { NightTimeline } from './night-timeline'

const t = (key: string, params?: Record<string, string | number>) =>
  translate('MORNING.' + key, params)
const dateKey = (date: Date) => format(date, 'yyyy-MM-dd')
const metrics = [
  ['heart', 'heart.fill', 'bpm', '#ff9eb9'],
  ['hrv', 'waveform.path.ecg', 'ms', '#b9acff'],
  ['temperature', 'thermometer.medium', '°C', '#ffc494'],
  ['breathing', 'lungs.fill', '/min', '#7be4d9']
] as const
const precision = (key: Metric) => (key === 'heart' || key === 'hrv' ? 0 : 1)
const rounded = (value: number, key: Metric) =>
  Math.round(value * 10 ** precision(key)) / 10 ** precision(key)
const number = (n: number, key: Metric) =>
  rounded(n, key)
    .toFixed(precision(key))
    .replace('.', getCurrentLocale() === 'fi' ? ',' : '.')
const label = (n: Recap, key: Exclude<Metric, 'minutes'>, unit: string) =>
  n[key] === undefined ? '—' : number(n[key], key) + ' ' + unit

function Hero({
  night,
  rows,
  compact = false
}: {
  night: Recap
  rows: Recap[]
  compact?: boolean
}) {
  const ref = baseline(rows, night, 'minutes')
  const delta = ref ? night.minutes - Math.round(ref.value) : 0
  return (
    <LinearGradient
      colors={['#302654', '#1a1633']}
      start={{ x: 0, y: 0 }}
      end={{ x: 0.72, y: 1 }}
      style={ui.tile}>
      <View
        style={[
          ui.line,
          { justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }
        ]}>
        <Text style={ui.accent}>
          {t('recap')} · {localizedFormat(parseISO(night.date), 'd MMM')}
        </Text>
        <Text style={ui.note}>
          {clock(new Date(night.start))} – {clock(new Date(night.end))}
        </Text>
      </View>
      <View style={{ gap: 3 }}>
        <Text selectable={!compact} style={ui.big}>
          {span(night.minutes)}
        </Text>
        <Text style={ui.body}>
          {ref
            ? t(delta === 0 ? 'same' : delta > 0 ? 'more' : 'less', {
                minutes: Math.abs(delta),
                n: ref.count
              })
            : t('building')}
        </Text>
      </View>
      <NightTimeline key={night.date} night={night} compact={compact} />
      {compact && (
        <>
          <View style={[ui.line, { flexWrap: 'wrap' }]}>
            {metrics.slice(0, 3).map(
              ([key, icon, unit, color]) =>
                night[key] !== undefined && (
                  <View key={key} style={[ui.line, { gap: 4 }]}>
                    <SfIcon name={icon} tint={color} size={15} />
                    <Text style={ui.body}>{label(night, key, unit)}</Text>
                  </View>
                )
            )}
          </View>
          <Text style={ui.link}>{t('open')} →</Text>
        </>
      )}
    </LinearGradient>
  )
}

function Signals({ night, rows }: { night: Recap; rows: Recap[] }) {
  const missing = metrics.some(([key]) => night[key] === undefined)
  return (
    <View style={ui.tile}>
      <Text style={ui.title}>{t('vitals')}</Text>
      <Text style={ui.note}>{t('vs')}</Text>
      {metrics.map(([key, icon, unit, color]) => {
        const value = night[key]
        const ref = baseline(rows, night, key)
        const change =
          ref && value !== undefined
            ? rounded(value, key) - rounded(ref.value, key)
            : undefined
        return (
          <View
            key={key}
            style={[
              ui.line,
              {
                gap: 9,
                paddingTop: 11,
                borderTopWidth: 1,
                borderColor: '#ffffff15'
              }
            ]}>
            <SfIcon name={icon} tint={color} size={20} />
            <View style={{ flex: 1 }}>
              <Text style={ui.body}>{t(key)}</Text>
              {change !== undefined && ref && (
                <Text style={ui.note}>
                  {t('average', {
                    value: number(ref.value, key),
                    unit,
                    n: ref.count
                  })}
                </Text>
              )}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text selectable style={[ui.title, { fontSize: 17 }]}>
                {label(night, key, unit)}
              </Text>
              {change !== undefined && (
                <Text style={[ui.note, { color }]}>
                  {change > 0 ? '+' : ''}
                  {number(change, key)} {unit}
                </Text>
              )}
            </View>
          </View>
        )
      })}
      {missing && <Text style={ui.note}>{t('missing')}</Text>}
    </View>
  )
}

function Activity({ night, rows }: { night: Recap; rows: Recap[] }) {
  const { active, light, delta } = compareActivity(rows, night.date)
  const max = Math.max(active.minutes ?? 0, light.minutes ?? 0, 1)
  return (
    <View style={ui.tile}>
      <View style={ui.line}>
        <SfIcon name="figure.run" tint="#7be4d9" />
        <Text style={[ui.title, { flex: 1 }]}>{t('activity')}</Text>
      </View>
      <Text style={ui.body}>
        {night.exercise === undefined
          ? t('noExercise')
          : t('exercise', {
              minutes: night.exercise,
              day: localizedFormat(subDays(parseISO(night.date), 1), 'd MMM')
            })}
      </Text>
      <Text style={ui.note}>{t('month')}</Text>
      {[active, light].map((group, i) => (
        <View key={i} style={{ gap: 6 }}>
          <View
            style={[
              ui.line,
              { justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }
            ]}>
            <Text style={ui.body}>
              {t(i ? 'light' : 'active')} · {t('nights', { n: group.count })}
            </Text>
            <Text style={ui.accent}>
              {group.minutes === undefined ? '—' : span(group.minutes)}
            </Text>
          </View>
          <View style={ui.bar}>
            {group.minutes !== undefined && (
              <View
                style={{
                  height: 6,
                  width: ((100 * group.minutes) / max + '%') as `${number}%`,
                  backgroundColor: i ? '#ac96ff' : '#7be4d9'
                }}
              />
            )}
          </View>
        </View>
      ))}
      <Text style={ui.body}>
        {delta === undefined
          ? t('wait')
          : t(delta === 0 ? 'equal' : delta > 0 ? 'longer' : 'shorter', {
              minutes: Math.abs(delta)
            })}
      </Text>
      <Text style={ui.note}>{t('association')}</Text>
    </View>
  )
}

export function RecapDetails({ night, rows }: { night: Recap; rows: Recap[] }) {
  return (
    <>
      <Hero night={night} rows={rows} />
      <Signals night={night} rows={rows} />
      <Activity night={night} rows={rows} />
    </>
  )
}

export function useMorning(now: Date) {
  const { recaps, example } = useAppSelector((s) => s.health)
  const enabled = useAppSelector((s) => s.settings.healthKitEnabled)
  const demo = isTestBuild && example && !enabled
  const rows = demo ? exampleRecaps(now) : recaps
  return { rows, demo, today: rows.find((n) => n.date === dateKey(now)) }
}

export function MorningHome({ now }: { now: Date }) {
  const router = useRouter()
  const { rows, demo, today } = useMorning(now)
  const { enabled, syncing } = useHealthKit()
  const failed = useAppSelector((s) => s.health.status === 'failed')
  const expanded = useAppSelector((s) => s.settings.recapRequested)
  if (process.env.EXPO_OS !== 'ios') return null
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.navigate({
          pathname: '/sleep',
          params: { recap: String(Date.now()) }
        })
      }>
      {demo && (
        <Text style={[ui.accent, { marginBottom: 6 }]}>{t('example')}</Text>
      )}
      {failed && <Text style={ui.note}>{t('failed')}</Text>}
      {today ? (
        <Hero night={today} rows={rows} compact />
      ) : (
        <View style={ui.tile}>
          <Text style={ui.title}>{t('recap')}</Text>
          <Text style={ui.note}>
            {!enabled ? t('intro') : syncing ? t('loading') : t('pending')}
          </Text>
          <Text style={ui.link}>
            {enabled && expanded ? t('open') : t('get')} →
          </Text>
        </View>
      )}
    </Pressable>
  )
}

export function MorningPanel() {
  const now = new Date()
  const { rows, demo } = useMorning(now)
  const dispatch = useAppDispatch()
  const [selected, select] = useState<string>()
  const { enabled, connect, sync, syncing } = useHealthKit()
  const { status, updated } = useAppSelector((s) => s.health)
  const expanded = useAppSelector((s) => s.settings.recapRequested)
  if (process.env.EXPO_OS !== 'ios') return null
  const days = Array.from({ length: 7 }, (_, i) => subDays(now, 6 - i))
  const current =
    selected && days.some((d) => dateKey(d) === selected)
      ? selected
      : dateKey(now)
  const night = rows.find((n) => n.date === current)
  const refresh = async () => {
    if (!enabled || !expanded) {
      if (!(await connect()))
        Alert.alert(
          translate('CONNECT_HEALTH_FAILED_TITLE'),
          translate('CONNECT_HEALTH_FAILED_BODY')
        )
    } else await sync()
  }
  return (
    <>
      {isTestBuild && !enabled && (
        <Tap
          soft
          label={t(demo ? 'hide' : 'example')}
          onPress={() => {
            select(undefined)
            dispatch(setExample(!demo))
          }}
        />
      )}
      {!demo && (!enabled || !expanded) && (
        <View style={ui.tile}>
          <Text style={ui.title}>{t('get')}</Text>
          <Text style={ui.body}>{translate('CONNECT_HEALTH_BODY')}</Text>
          <Tap
            label={enabled ? t('update') : translate('CONNECT_HEALTH_BUTTON')}
            disabled={syncing}
            onPress={refresh}
          />
        </View>
      )}
      {(enabled || demo) && (
        <>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {days.map((day) => {
              const key = dateKey(day)
              const chosen = current === key
              const available = rows.some((n) => n.date === key)
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={
                    localizedFormat(day, 'cccc d MMM') +
                    ' · ' +
                    t(available ? 'recap' : 'gap')
                  }
                  accessibilityState={{ selected: chosen }}
                  onPress={() => select(key === dateKey(now) ? undefined : key)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 7,
                    borderRadius: 16,
                    backgroundColor: chosen ? '#c9bdff' : '#211b39'
                  }}>
                  <Text style={[ui.note, chosen && { color: '#302654' }]}>
                    {localizedFormat(day, 'EEEEE')}
                  </Text>
                  <Text
                    style={[
                      ui.title,
                      { fontSize: 16 },
                      chosen && { color: '#211b39' }
                    ]}>
                    {day.getDate()}
                  </Text>
                  <View
                    style={{
                      marginTop: 5,
                      height: 4,
                      width: 4,
                      borderRadius: 2,
                      backgroundColor: available
                        ? chosen
                          ? '#413169'
                          : '#7be4d9'
                        : 'transparent'
                    }}
                  />
                </Pressable>
              )
            })}
          </View>
          {status === 'failed' || status === 'partial' ? (
            <Text style={ui.body}>{t(status)}</Text>
          ) : null}
          {night ? (
            <RecapDetails night={night} rows={rows} />
          ) : (
            <View style={ui.tile}>
              <Text style={ui.title}>
                {syncing
                  ? t('loading')
                  : current === dateKey(now)
                    ? t('pending')
                    : t('gap')}
              </Text>
              {!syncing && <Text style={ui.note}>{t('help')}</Text>}
            </View>
          )}
          {!demo && (
            <View style={{ gap: 8 }}>
              <Tap
                soft
                label={syncing ? t('loading') : t('refresh')}
                disabled={syncing}
                onPress={refresh}
              />
              {updated && (
                <Text style={[ui.note, ui.center]}>
                  {t('synced', {
                    time: localizedFormat(new Date(updated), 'd MMM · HH:mm')
                  })}
                </Text>
              )}
            </View>
          )}
        </>
      )}
    </>
  )
}
