import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { useAppSelector } from '@hooks/redux'
import { selectDisplayedTarget } from '@selectors/bedtime'
import { eveningOf } from '@helpers/routine'

export function useEvening() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = setInterval(tick, 30_000)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [])
  const target = useAppSelector((state) => selectDisplayedTarget(state, now))
  return { now, target, evening: eveningOf(target.bedtime) }
}
