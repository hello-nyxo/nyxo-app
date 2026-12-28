import { useState } from 'react'
import { Alert, Share, Text, View } from 'react-native'
import { useAppSelector } from '@hooks/redux'
import { useHealthKit } from '@hooks/useHealthKit'
import { Page, Tap, span, ui } from '@components/tonight/evening-ui'
import { groupIntoSleepNights } from '@helpers/sleep/consistency'
import { coachReport } from '@helpers/coachReport'
import { exampleNights } from '@helpers/sleep/example-nights'
import { isTestBuild } from '@helpers/environment'
import translate from '@config/i18n'

const t = (key: string) => translate('COACH_REPORT.' + key)
export default function Report() {
  const { enabled, sync, syncing, connect } = useHealthKit()
  const records = useAppSelector((s) => s.nights)
  const [days, setDays] = useState<7 | 28>(7)
  const [sample, setSample] = useState(false)
  const demo = sample && isTestBuild && !enabled
  const now = new Date()
  const report = coachReport(
    demo ? exampleNights(now) : enabled ? groupIntoSleepNights(records) : [],
    days,
    now
  )
  const share = () =>
    Alert.alert(t('confirm'), t('detail'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('share'),
        onPress: async () => {
          try {
            await Share.share({ message: report.message })
          } catch {
            Alert.alert(t('failed'))
          }
        }
      }
    ])
  return (
    <Page>
      <View style={ui.tile}>
        <Text style={ui.title}>{t('title')}</Text>
        <Text style={ui.body}>{t('intro')}</Text>
        <View style={ui.line}>
          {([7, 28] as const).map((n) => (
            <View key={n} style={{ flex: 1 }}>
              <Tap
                label={t('days' + n)}
                soft={days !== n}
                onPress={() => setDays(n)}
              />
            </View>
          ))}
        </View>
        <Text style={ui.accent}>
          {report.start} — {report.end}
        </Text>
        <Text style={ui.body}>
          {report.rows.length} / {days} {t('recorded')}
        </Text>
        {demo && <Text style={ui.accent}>{t('demo')}</Text>}
        {!demo && (
          <Tap
            soft
            disabled={syncing}
            onPress={async () => {
              try {
                if (enabled) await sync()
                else await connect()
              } catch {
                Alert.alert(t('failed'))
              }
            }}
            label={t(enabled ? 'refresh' : 'connect')}
          />
        )}
        {isTestBuild && !enabled && (
          <Tap
            soft
            onPress={() => setSample(!sample)}
            label={t(sample ? 'hide' : 'demo')}
          />
        )}
      </View>
      {report.rows.length > 0 ? (
        <View style={ui.tile}>
          <Text style={ui.note}>{t('columns')}</Text>
          {report.rows.map(([date, start, end, min]) => (
            <View
              key={date}
              style={[
                ui.line,
                { flexWrap: 'wrap', justifyContent: 'space-between' }
              ]}>
              <Text style={ui.note}>{date.slice(5)}</Text>
              <Text style={ui.body}>
                {start} – {end}
              </Text>
              <Text style={ui.accent}>{span(min)}</Text>
            </View>
          ))}
          <Text style={ui.note}>{t('detail')}</Text>
          {!demo && (
            <Tap disabled={syncing} onPress={share} label={t('share')} />
          )}
        </View>
      ) : (
        <Text style={ui.body}>{t('empty')}</Text>
      )}
    </Page>
  )
}
