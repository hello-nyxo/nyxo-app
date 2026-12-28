import { useCallback, useEffect, useState } from 'react'
import { AppState, Platform, Text, View } from 'react-native'
import * as Device from 'expo-device'
import { useAppSelector } from '@hooks/redux'
import { manageBlocking } from '../../../modules/bedtime-activity'
import { formatMinutes } from '@helpers/sleep/habitual'
import { words, Page, Tap, ui } from '@components/tonight/evening-ui'
import SfIcon from '@components/SfIcon'
import { useRouter } from 'expo-router'
import { setWindDownMinutes } from '@reducers/settings'
import { useAppDispatch } from '@hooks/redux'

export default function Quiet() {
  const { goalBedtimeMinutes: bed, windDownMinutes: length } = useAppSelector(
    (s) => s.settings
  )
  const router = useRouter()
  const dispatch = useAppDispatch()
  const canUse = Platform.OS === 'ios' && Device.isDevice
  const [status, setStatus] = useState('off')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    if (canUse) setStatus(await manageBlocking('sync', bed, length))
  }, [bed, canUse, length])
  useEffect(() => {
    void refresh()
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && !busy) void refresh()
    })
    return () => sub.remove()
  }, [busy, refresh])
  const update = async (action: 'choose' | 'disable') => {
    setBusy(true)
    const result = await manageBlocking(action, bed, length)
    setError(result === 'off' || result === 'on' ? '' : result)
    setStatus(result)
    setBusy(false)
  }
  return (
    <Page>
      <View style={[ui.tile, { backgroundColor: '#2b234d' }]}>
        <SfIcon name="moon.stars.fill" size={32} tint="#ffcd9d" />
        <Text style={ui.accent}>
          {words(status === 'on' ? 'blockingOn' : 'blockingOff')}
        </Text>
        <Text style={[ui.big, { fontSize: 31 }]}>
          {formatMinutes(bed - length)} – {formatMinutes(bed)}
        </Text>
        <Text style={ui.body}>{words('shield')}</Text>
        {canUse ? (
          <>
            <Tap
              label={words(status === 'on' ? 'edit' : 'choose')}
              onPress={() => update('choose')}
              disabled={busy}
            />
            {status === 'on' && (
              <Tap
                soft
                label={words('disable')}
                onPress={() => update('disable')}
                disabled={busy}
              />
            )}
            {(error || status === 'failed') && (
              <Text style={ui.note}>
                {words(error === 'denied' ? 'noPermission' : 'unsupported')}
              </Text>
            )}
          </>
        ) : (
          <Text style={ui.note}>{words('device')}</Text>
        )}
      </View>
      <View style={ui.tile}>
        <Text style={ui.title}>{words('length')}</Text>
        <View style={ui.line}>
          {[15, 30, 45, 60].map((m) => (
            <View key={m} style={{ flex: 1 }}>
              <Tap
                disabled={busy}
                soft={length !== m}
                label={String(m)}
                onPress={() => dispatch(setWindDownMinutes(m))}
              />
            </View>
          ))}
        </View>
        <Text style={ui.note}>{words('schedule')}</Text>
        <Tap
          label={words('change')}
          soft
          onPress={() => router.push('/schedule')}
        />
      </View>
      <Text style={[ui.note, { paddingHorizontal: 6 }]}>
        {words('privacy')}
      </Text>
    </Page>
  )
}
