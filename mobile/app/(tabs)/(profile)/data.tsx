import { useEffect, useRef, useState } from 'react'
import { Alert, Share, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { format } from 'date-fns'
import { File, Paths } from 'expo-file-system'
import translate from '@config/i18n'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { useHealthKit } from '@hooks/useHealthKit'
import { useMorning } from '@components/sleep/morning'
import { Door, Page, Tap, ui } from '@components/tonight/evening-ui'
import { exportData, exportTable, type History } from '@helpers/dataExport'
import { kinds, recordRows, type Kind } from '@helpers/records'
import { eraseEverything } from '@reducers/root'
import { store } from '@store/store'
import { readHistory } from '../../../src/services/history'
import { endActivity, manageBlocking } from '../../../modules/bedtime-activity'

const t = (key: string, params?: Record<string, string | number>) =>
  translate('DATA.' + key, params)
const icons: Record<Kind, string> = {
  nights: 'bed.double.fill',
  habits: 'checkmark.circle',
  bedtimes: 'moon.zzz.fill',
  course: 'book.fill',
  plans: 'slider.horizontal.3'
}

const ask = (title: string, body: string, action: string) =>
  new Promise<boolean>((resolve) =>
    Alert.alert(
      title,
      body,
      [
        { text: t('cancel'), style: 'cancel', onPress: () => resolve(false) },
        { text: action, onPress: () => resolve(true) }
      ],
      { onDismiss: () => resolve(false) }
    )
  )

async function hand(name: string, content: string) {
  if (process.env.EXPO_OS !== 'ios') {
    await Share.share({ title: name, message: content })
    return
  }
  const file = new File(Paths.cache, name)
  try {
    file.create({ overwrite: true })
    file.write(content)
    await Share.share({ url: file.uri })
  } finally {
    // The person has their copy. Leave no second one behind.
    if (file.exists) file.delete()
  }
}

export default function YourData() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const state = useAppSelector((s) => s)
  const { enabled, connect, syncing } = useHealthKit()
  const { rows, demo } = useMorning(new Date())
  const [share, setShare] = useState<number>()
  const run = useRef(0)
  useEffect(
    () => () => {
      run.current++
    },
    []
  )

  const take = async (kind: 'json' | 'csv') => {
    const id = ++run.current
    const stopped = () => run.current !== id
    try {
      let history: History | undefined
      if (enabled) {
        setShare(0)
        history = await readHistory(new Date(), setShare, stopped)
        if (stopped()) return
        setShare(undefined)
        if (
          history?.partial &&
          !(await ask(t('partial'), t('partialBody'), t('continue')))
        )
          return
      } else if (!(await ask(t('without'), t('withoutBody'), t('continue'))))
        return
      const now = new Date()
      const current = store.getState()
      const content =
        kind === 'json'
          ? JSON.stringify(exportData(current, history, now), null, 2)
          : exportTable(current, history?.nights ?? [])
      await hand('Nyxo-' + format(now, 'yyyy-MM-dd') + '.' + kind, content)
    } catch {
      if (!stopped()) Alert.alert(t('failed'))
    } finally {
      if (!stopped()) setShare(undefined)
    }
  }

  const erase = () =>
    Alert.alert(t('eraseTitle'), t('eraseConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('eraseButton'),
        style: 'destructive',
        onPress: async () => {
          const { goalBedtimeMinutes, windDownMinutes } =
            store.getState().settings
          dispatch(eraseEverything())
          await manageBlocking('disable', goalBedtimeMinutes, windDownMinutes)
          await endActivity()
          Alert.alert(t('erased'))
        }
      }
    ])

  const busy = share !== undefined
  return (
    <Page>
      <View style={ui.tile}>
        <Text style={ui.title}>{t('own')}</Text>
        <Text style={ui.body}>{t('intro')}</Text>
        <Text style={ui.note}>{t('where')}</Text>
      </View>
      <View style={ui.tile}>
        {kinds.map((kind) => {
          const count = recordRows(kind, state, rows).length
          const missing = kind === 'nights' && !enabled && !demo
          return (
            <Door
              key={kind}
              title={t(kind)}
              icon={icons[kind]}
              hint={
                missing
                  ? t('connect')
                  : kind === 'nights'
                    ? t('health') + ' · ' + t('count', { count })
                    : t('count', { count })
              }
              onPress={() =>
                missing
                  ? void connect()
                  : router.push({
                      pathname: '/records/[kind]',
                      params: { kind }
                    })
              }
            />
          )
        })}
      </View>
      <View style={ui.tile}>
        <Text style={ui.title}>{t('export')}</Text>
        <Text style={ui.body}>{t('exportBody')}</Text>
        {busy ? (
          <>
            <Text accessibilityLiveRegion="polite" style={ui.accent}>
              {t('reading', { percent: Math.round(share * 100) })}
            </Text>
            <View style={ui.bar}>
              <View
                style={{
                  height: 6,
                  width: `${share * 100}%`,
                  backgroundColor: '#c9bdff'
                }}
              />
            </View>
            <Tap
              soft
              label={t('cancel')}
              onPress={() => {
                run.current++
                setShare(undefined)
              }}
            />
          </>
        ) : (
          <>
            <Tap
              label={t('json')}
              disabled={syncing}
              onPress={() => void take('json')}
            />
            <Tap
              soft
              label={t('csv')}
              disabled={syncing}
              onPress={() => void take('csv')}
            />
          </>
        )}
        <Text style={ui.note}>{t('private')}</Text>
      </View>
      <View style={ui.tile}>
        <Text style={ui.title}>{t('erase')}</Text>
        <Text style={ui.body}>{t('eraseBody')}</Text>
        <Tap soft label={t('eraseButton')} disabled={busy} onPress={erase} />
      </View>
    </Page>
  )
}
