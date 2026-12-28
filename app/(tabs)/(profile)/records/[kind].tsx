import { useEffect, useRef, useState } from 'react'
import { Alert, FlatList, Pressable, Text, View } from 'react-native'
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router'
import translate from '@config/i18n'
import { useAppSelector } from '@hooks/redux'
import AmbientBackground from '@components/AmbientBackground'
import SfIcon from '@components/SfIcon'
import { useMorning } from '@components/sleep/morning'
import { Tap, ui } from '@components/tonight/evening-ui'
import { kinds, recordRows, type Kind } from '@helpers/records'
import type { Recap } from '@helpers/sleep/recap'
import { readHistory } from '../../../../src/services/history'

const t = (key: string, params?: Record<string, string | number>) =>
  translate('DATA.' + key, params)

export default function Records() {
  const router = useRouter()
  const { kind } = useLocalSearchParams<{ kind: Kind }>()
  const state = useAppSelector((s) => s)
  const enabled = state.settings.healthKitEnabled
  const { rows: recent } = useMorning(new Date())
  const [all, setAll] = useState<Recap[]>()
  const [share, setShare] = useState<number>()
  const gone = useRef(false)
  useEffect(() => {
    gone.current = false
    return () => {
      gone.current = true
    }
  }, [])
  if (!kinds.includes(kind)) return <Redirect href="/data" />

  const load = async () => {
    setShare(0)
    try {
      const history = await readHistory(
        new Date(),
        setShare,
        () => gone.current
      )
      if (history) setAll(history.nights)
    } catch {
      if (!gone.current) Alert.alert(t('failed'))
    } finally {
      if (!gone.current) setShare(undefined)
    }
  }
  const rows = recordRows(kind, state, all ?? recent)
  return (
    <AmbientBackground style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t(kind) }} />
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 16, paddingBottom: 52, gap: 8 }}
        ListEmptyComponent={<Text style={ui.body}>{t('none')}</Text>}
        ListHeaderComponent={
          kind === 'nights' && enabled && !all ? (
            <View style={{ gap: 10, marginBottom: 6 }}>
              <Text style={ui.note}>{t('older')}</Text>
              <Tap
                soft
                disabled={share !== undefined}
                label={
                  share === undefined
                    ? t('all')
                    : t('reading', { percent: Math.round(share * 100) })
                }
                onPress={() => void load()}
              />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole={item.night ? 'button' : 'text'}
            disabled={!item.night}
            onPress={() =>
              item.night &&
              router.push({
                pathname: '/night/[date]',
                params: { date: item.night }
              })
            }
            style={[ui.tile, ui.line, { paddingVertical: 13 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text selectable={!item.night} style={ui.body}>
                {item.title}
              </Text>
              <Text style={ui.note}>{item.detail}</Text>
            </View>
            {item.night && (
              <SfIcon name="chevron.right" tint="#a79dca" size={13} />
            )}
          </Pressable>
        )}
      />
    </AmbientBackground>
  )
}
