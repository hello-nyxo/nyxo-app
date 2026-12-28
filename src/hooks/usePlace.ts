import { useEffect, useMemo } from 'react'
import { AppState } from 'react-native'
import * as Location from 'expo-location'
import { useAppDispatch, useAppSelector } from '@hooks/redux'
import { setPlace } from '@reducers/settings'
import type { Coordinate } from '@helpers/trip-clock'

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
// A tenth of a degree moves sunrise by less than a minute.
const round = (degrees: number) => Math.round(degrees * 10) / 10

/**
 * The phone's last known place. A flight changes the time zone before the
 * next reading, so a place from another zone no longer counts.
 */
export function usePlace(): Coordinate | undefined {
  const place = useAppSelector((state) => state.settings.place)
  return useMemo(
    () => (place && place.zone === zone() ? [place.lat, place.lon] : undefined),
    [place]
  )
}

/**
 * Ask once for approximate location and refresh it whenever the app opens.
 * Without permission the landscape falls back to the phone's time zone.
 */
export function usePlaceUpdates() {
  const dispatch = useAppDispatch()
  const ready = useAppSelector((state) => state.settings.onboardingCompleted)
  useEffect(() => {
    if (!ready) return
    let closed = false
    let busy = false
    const update = async () => {
      if (busy) return
      busy = true
      try {
        let access = await Location.getForegroundPermissionsAsync()
        if (access.status === Location.PermissionStatus.UNDETERMINED)
          access = await Location.requestForegroundPermissionsAsync()
        if (closed) return
        if (!access.granted) {
          dispatch(setPlace(undefined))
          return
        }
        const { coords } =
          (await Location.getLastKnownPositionAsync({ maxAge: 3600000 })) ??
          (await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Lowest
          }))
        if (!closed)
          dispatch(
            setPlace({
              lat: round(coords.latitude),
              lon: round(coords.longitude),
              zone: zone()
            })
          )
      } catch {
        // No fix right now. Keep the last place or the time zone.
      } finally {
        busy = false
      }
    }
    void update()
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void update()
    })
    return () => {
      closed = true
      sub.remove()
    }
  }, [dispatch, ready])
}
