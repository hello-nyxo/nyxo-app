import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { addDays, format, parseISO } from 'date-fns'
import translate, { localizedFormat } from '@config/i18n'
import {
  buildShiftPlan,
  getOffsetMinutes,
  zoneDelta,
  type Trip
} from '@helpers/jetlag'
import {
  buildAgenda,
  cuesAt,
  localOffset,
  type Agenda,
  type Cue
} from '@helpers/trip-agenda'
import { cueColors } from '@helpers/cue-colors'
import { face, minute, routeFor } from '@helpers/trip-clock'
import { ui, span } from '@components/tonight/evening-ui'
import { InteractiveScene } from './interactive-scene'
import { SeekBar } from './seek-bar'
import { palette } from '@styles/themes'
import SfIcon from '@components/SfIcon'

const t = (key: string, params?: Record<string, string | number>) =>
  translate('JETLAG.' + key, params)

const icons: Record<Cue['kind'], string> = {
  sleep: 'moon.fill',
  meal: 'fork.knife',
  light: 'sun.max.fill',
  dim: 'eyeglasses',
  caffeine: 'cup.and.saucer.fill'
}

function cueTitle({ kind, meal, onboard }: Cue) {
  const name = t('CUE_' + (kind === 'meal' ? meal! : kind).toUpperCase())
  return onboard && kind !== 'caffeine' ? t('ONBOARD', { cue: name }) : name
}

function cueReason(cue: Cue, agenda: Agenda, earlier: boolean) {
  const shift = t(earlier ? 'EARLIER' : 'LATER')
  if (cue.kind === 'sleep') return t(cue.onboard ? 'WHY_NAP' : 'WHY_SLEEP')
  if (cue.kind === 'meal')
    return t(cue.meal === 'dinner' ? 'WHY_DINNER' : 'WHY_MEAL')
  if (cue.kind === 'light')
    return t(cue.onboard ? 'WHY_CABIN' : cue.lamp ? 'WHY_LAMP' : 'WHY_LIGHT', {
      shift
    })
  if (cue.kind === 'dim') return t(cue.onboard ? 'WHY_SHADE' : 'WHY_DIM')
  return t('WHY_CAFFEINE', {
    time: face(cue.end, localOffset(agenda, cue.end)).clock
  })
}

const range = (cue: Cue, agenda: Agenda) => {
  // One clock per cue, so that a range never mixes two time zones.
  const at = localOffset(agenda, (cue.start + cue.end) / 2)
  return face(cue.start, at).clock + '–' + face(cue.end, at).clock
}

function Clock({
  label,
  time,
  color
}: {
  label: string
  time: { date: string; clock: string }
  color: string
}) {
  return (
    <View style={{ alignItems: 'center', flex: 1, gap: 2 }}>
      <Text style={[ui.accent, ui.center, { color }]} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[ui.title, { fontVariant: ['tabular-nums'], fontSize: 23 }]}
        maxFontSizeMultiplier={1.4}>
        {time.clock}
      </Text>
      <Text style={[ui.note, ui.center]} numberOfLines={1}>
        {localizedFormat(parseISO(time.date), 'ccc d MMM')}
      </Text>
    </View>
  )
}

function CueIcon({ name, color }: { name: string; color: string }) {
  return (
    <View
      style={{
        width: 38,
        height: 38,
        borderRadius: 13,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color + '2b'
      }}>
      <SfIcon name={name} tint={color} size={18} />
    </View>
  )
}

type Props = {
  trip: Trip
  agenda: Agenda
  index: number
  now: number
  choose?: (index: number) => void
}

export function TripGlobe({ trip, agenda, index, now, choose }: Props) {
  const { flight, legs, zones } = agenda
  const leg = legs[index]
  const length = leg.end - leg.start
  const earlier = zoneDelta(trip.homeOffsetMinutes, trip.destOffsetMinutes) > 0
  const art = useMemo(
    () => ({
      kind: 'globe' as const,
      ...routeFor(trip),
      flight,
      cues: [...new Set(legs.flatMap((l) => l.cues))]
    }),
    [trip, flight, legs]
  )
  const opening = useMemo(() => {
    if (now >= leg.start && now < leg.end) return now
    const first =
      leg.phase === 'travel'
        ? (leg.cues.find((c) => c.onboard && c.kind === 'sleep') ??
          leg.cues.find((c) => c.onboard && c.kind !== 'caffeine'))
        : leg.cues.find((c) => c.kind === 'light')
    if (first) return Math.max(leg.start, (first.start + first.end) / 2)
    return leg.phase === 'travel'
      ? (flight.departure + flight.landing) / 2
      : leg.start + length / 2
  }, [leg, length, flight, now])
  const [picked, setPicked] = useState<{ leg: string; time: number }>()
  const [playing, setPlaying] = useState(false)
  const time = picked?.leg === leg.date ? picked.time : opening
  const seek = useCallback(
    (value: number) => {
      const next =
        Math.round(
          Math.max(leg.start, Math.min(leg.end - minute, value)) / minute
        ) * minute
      setPicked((old) =>
        old?.time === next && old.leg === leg.date
          ? old
          : { leg: leg.date, time: next }
      )
    },
    [leg]
  )
  const select = (position: number) => {
    setPlaying(false)
    seek(leg.start + position * length)
  }

  // Run through the day at a pace that leaves time to read each cue.
  useEffect(() => {
    if (!playing) return
    let last = Date.now()
    let at = time >= leg.end - 2 * minute ? leg.start : time
    const pace = Math.max(length / 22000, 3600)
    const timer = setInterval(() => {
      const tick = Date.now()
      at += (tick - last) * pace
      last = tick
      seek(at)
      if (at >= leg.end) setPlaying(false)
    }, 50)
    return () => clearInterval(timer)
    // The clock advances itself. Only a new day or the button restarts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, leg, length, seek])

  const position = (time - leg.start) / length
  const due = cuesAt(leg.cues, time)
  const main = due[0]
  const home = face(time, zones.home)
  const away = face(time, zones.away)
  const flying = time >= flight.departure && time < flight.landing
  const share = (at: number) =>
    (Math.max(0, Math.min(1, (at - leg.start) / length)) * 100).toFixed(2)
  const bar = (cue: Cue, top: number, height: number) => (
    <View
      key={cue.kind + cue.start}
      style={{
        position: 'absolute',
        top,
        height,
        left: `${Number(share(cue.start))}%`,
        width: `${Number(share(cue.end)) - Number(share(cue.start))}%`,
        backgroundColor: cueColors[cue.kind],
        borderRadius: Math.min(5, height / 2)
      }}
    />
  )
  const go = (delta: number) => {
    const disabled = !legs[index + delta]
    return (
      <Pressable
        testID={delta < 0 ? 'earlier-day' : 'later-day'}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={translate(
          delta < 0 ? 'SCENES.previous' : 'SCENES.next'
        )}
        accessibilityState={{ disabled }}
        onPress={() => {
          setPlaying(false)
          setPicked(undefined)
          choose?.(index + delta)
        }}
        style={{
          width: 44,
          height: 44,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette.surfaceRaised,
          borderRadius: 22,
          opacity: disabled ? 0.28 : 1
        }}>
        <SfIcon
          name={delta < 0 ? 'chevron.left' : 'chevron.right'}
          tint={palette.text}
          size={15}
        />
      </Pressable>
    )
  }

  const events = [
    ...leg.cues.map((cue) => ({ at: cue.start, cue })),
    ...(leg.phase === 'travel'
      ? [
          { at: flight.departure, name: 'TAKEOFF', icon: 'airplane.departure' },
          { at: flight.landing, name: 'LANDING', icon: 'airplane.arrival' }
        ]
      : [])
  ].sort((a, b) => a.at - b.at)

  return (
    <View style={{ gap: 14 }}>
      {choose && (
        <View style={[ui.line, { justifyContent: 'space-between' }]}>
          {go(-1)}
          <View style={{ flex: 1 }}>
            <Text style={[ui.title, ui.center]}>
              {leg.phase === 'travel'
                ? t('TRAVEL_DAY')
                : localizedFormat(parseISO(leg.date), 'cccc d MMM')}
            </Text>
            <Text style={[ui.note, ui.center]}>
              {t('DAY_OF', { day: index + 1, total: legs.length })} ·{' '}
              {leg.phase === 'home'
                ? translate('SCENES.home')
                : trip.destination}
            </Text>
          </View>
          {go(1)}
        </View>
      )}

      <View style={{ marginHorizontal: -16 }}>
        <InteractiveScene
          illustration={art}
          height={360}
          select={select}
          position={position}
          time={time}
        />
        <Pressable
          testID="play-day"
          accessibilityRole="button"
          accessibilityLabel={t(playing ? 'PAUSE' : 'PLAY')}
          onPress={() => setPlaying((on) => !on)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: 6,
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#c9bdff'
          }}>
          <SfIcon
            name={playing ? 'pause.fill' : 'play.fill'}
            tint="#1b133e"
            size={18}
          />
        </Pressable>
      </View>

      <View
        testID="cue-now"
        accessible
        accessibilityLiveRegion="polite"
        style={[
          ui.tile,
          ui.line,
          { padding: 14, alignItems: 'flex-start', minHeight: 104 }
        ]}>
        <CueIcon
          name={main ? icons[main.kind] : flying ? 'airplane' : 'figure.walk'}
          color={main ? cueColors[main.kind] : '#cfc6ff'}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={ui.title}>
            {main ? cueTitle(main) : t(flying ? 'FREE_FLYING' : 'FREE')}
          </Text>
          <Text style={ui.note}>
            {main && range(main, agenda) + ' · '}
            {main ? cueReason(main, agenda, earlier) : t('WHY_FREE')}
          </Text>
          {due.length > 1 && (
            <Text style={ui.accent}>
              {t('ALSO', {
                cues: due
                  .slice(1)
                  .map((c) => cueTitle({ ...c, onboard: false }))
                  .join(', ')
              })}
            </Text>
          )}
        </View>
      </View>

      <View>
        <View style={{ height: 14 }} pointerEvents="none">
          {leg.phase === 'travel' && (
            <>
              <View
                style={{
                  position: 'absolute',
                  top: 6,
                  height: 2,
                  borderRadius: 1,
                  left: `${Number(share(flight.departure))}%`,
                  width: `${Number(share(flight.landing)) - Number(share(flight.departure))}%`,
                  backgroundColor: '#cfc6ff66'
                }}
              />
              <View
                style={{
                  position: 'absolute',
                  left: `${Number(share(Math.max(flight.departure, Math.min(flight.landing, time))))}%`,
                  marginLeft: -7
                }}>
                <SfIcon name="airplane" tint="#f4f1ff" size={14} />
              </View>
            </>
          )}
        </View>
        <SeekBar
          label={translate('SCENES.compare')}
          value={[
            translate('SCENES.home') + ' ' + home.clock,
            trip.destination + ' ' + away.clock,
            main ? cueTitle(main) : t('FREE')
          ].join(', ')}
          select={select}
          position={position}
          adjust={(delta) => {
            setPlaying(false)
            seek(time + delta * 15 * minute)
          }}
          testID="clock-slider"
          track={28}>
          {leg.cues.map((cue) =>
            cue.kind === 'sleep' || cue.kind === 'meal'
              ? bar(cue, 0, 16)
              : cue.kind === 'caffeine'
                ? bar(cue, 24, 4)
                : bar(cue, 18, 4)
          )}
        </SeekBar>
      </View>

      {!choose && (
        <Text style={[ui.note, ui.center]}>
          {t('EXAMPLE', { city: trip.destination })}
        </Text>
      )}
      {choose && (
        <>
          <View style={[ui.tile, { gap: 12, paddingHorizontal: 10 }]}>
            <View style={{ flexDirection: 'row' }}>
              <Clock
                label={translate('SCENES.home')}
                time={home}
                color="#7ef4dc"
              />
              <Clock
                label={t('BODY_CLOCK')}
                time={face(time, agenda.body)}
                color="#c4b8ff"
              />
              <Clock label={trip.destination} time={away} color="#ffb16e" />
            </View>
            <View style={[ui.bar, { marginHorizontal: 8 }]}>
              <View
                style={{
                  height: 6,
                  width: `${Math.round(agenda.adjusted(time) * 100)}%`,
                  backgroundColor: '#c4b8ff',
                  borderRadius: 3
                }}
              />
            </View>
            <Text style={[ui.note, ui.center]}>
              {t('ADJUSTED', {
                percent: Math.round(agenda.adjusted(time) * 100),
                city: trip.destination
              })}
            </Text>
          </View>

          <View style={[ui.tile, { gap: 2, paddingVertical: 10 }]}>
            {events.map((event) => {
              const cue = 'cue' in event ? event.cue : undefined
              const on = cue
                ? due.includes(cue)
                : Math.abs(event.at - time) < 5 * minute
              return (
                <Pressable
                  key={(cue?.kind ?? 'flight') + event.at}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    setPlaying(false)
                    seek(cue ? Math.max(leg.start, cue.start) : event.at)
                  }}
                  style={[
                    ui.line,
                    {
                      minHeight: 52,
                      marginHorizontal: -8,
                      paddingHorizontal: 8,
                      borderRadius: 15,
                      borderCurve: 'continuous',
                      backgroundColor: on ? '#2b2349' : 'transparent'
                    }
                  ]}>
                  <CueIcon
                    name={
                      cue ? icons[cue.kind] : 'icon' in event ? event.icon : ''
                    }
                    color={cue ? cueColors[cue.kind] : '#cfc6ff'}
                  />
                  <Text style={[ui.body, { flex: 1 }]}>
                    {cue ? cueTitle(cue) : 'name' in event && t(event.name)}
                  </Text>
                  <Text style={[ui.note, { fontVariant: ['tabular-nums'] }]}>
                    {cue
                      ? range(cue, agenda)
                      : face(event.at, localOffset(agenda, event.at)).clock}
                  </Text>
                </Pressable>
              )
            })}
            <Text style={[ui.note, { marginTop: 6 }]}>{t('CLOCK_NOTE')}</Text>
          </View>
        </>
      )}
    </View>
  )
}

/** A flight from the user's own time zone, to show the feature before a trip. */
export function ExampleTrip({ bed, wake }: { bed: number; wake: number }) {
  const [example] = useState(() => {
    const now = new Date()
    const arrival = addDays(now, 3)
    const homeOffsetMinutes = -arrival.getTimezoneOffset()
    const trips = [
      ['Tokyo', 'Asia/Tokyo'],
      ['New York', 'America/New_York'],
      ['London', 'Europe/London']
    ].map(([destination, timeZone]): Trip => ({
      id: 'example',
      destination,
      timeZone,
      arrivalDate: format(arrival, 'yyyy-MM-dd'),
      daysBeforeShift: 2,
      homeTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      homeOffsetMinutes,
      destOffsetMinutes: getOffsetMinutes(timeZone, arrival),
      createdAt: now.toISOString()
    }))
    const trip =
      trips.find(
        (item) =>
          Math.abs(zoneDelta(homeOffsetMinutes, item.destOffsetMinutes)) >= 300
      ) ?? trips[1]
    return { trip, now: +now }
  })
  const agenda = useMemo(
    () =>
      buildAgenda(
        example.trip,
        buildShiftPlan(example.trip, bed, wake),
        bed,
        wake
      ),
    [example, bed, wake]
  )
  if (!agenda) return null
  return (
    <TripGlobe
      trip={example.trip}
      agenda={agenda}
      now={example.now}
      index={agenda.legs.findIndex((l) => l.phase === 'travel')}
    />
  )
}

/** Length of a flight for people, e.g. "9 h 40 min". */
export const airtime = ({ departure, landing }: Agenda['flight']) =>
  span(Math.round((landing - departure) / minute))
