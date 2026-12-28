import { readingAt, stageColors as colors } from '@helpers/sleep/replay'
import { NightReplay } from './night-replay'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Svg, { Circle, Line, Rect, Path } from 'react-native-svg'
import type { SleepStage } from '@typings/Sleepdata'
import type { Recap } from '@helpers/sleep/recap'
import { clock, span, ui } from '@components/tonight/evening-ui'
import translate from '@config/i18n'
import { fonts } from '@styles/themes'
import SfIcon from '@components/SfIcon'

const t = (key: string) => translate('MORNING.' + key)
const stages: SleepStage[] = ['awake', 'rem', 'core', 'deep', 'asleep']
const pink = '#ff9eb9'
const stamp = (time: number) => clock(new Date(time))
const width = 340

export function NightTimeline({
  night,
  compact = false
}: {
  night: Recap
  compact?: boolean
}) {
  const [point, setCursor] = useState<number>()
  const [open, setOpen] = useState(false)
  const [size, setSize] = useState(0)
  const { start, end, segments, pulse } = night
  const cursor =
    point !== undefined && point >= start && point < end ? point : undefined
  const x = (time: number) => (width * (time - start)) / (end - start)
  const hasStages = segments.some(
    (s) => s.stage !== 'asleep' && s.stage !== 'awake'
  )
  const lanes = hasStages ? stages.slice(0, 4) : ['awake', 'asleep']
  const row = (stage: SleepStage) =>
    stage === 'asleep' && hasStages ? 2 : lanes.indexOf(stage)
  const h = compact ? 15 : 23
  const height = h * lanes.length
  const totals = stages
    .map((stage) => ({
      stage,
      minutes: Math.round(
        segments.reduce(
          (sum, s) => (s.stage === stage ? sum + s.end - s.start : sum),
          0
        ) / 60000
      )
    }))
    .filter((s) => s.minutes > 0)
  const { segment: selected, pulse: closest } =
    cursor === undefined ? {} : readingAt(night, cursor)
  const rates = pulse.map((p) => p.value)
  const low = rates.reduce((a, b) => Math.min(a, b), Infinity)
  const high = rates.reduce((a, b) => Math.max(a, b), -Infinity)
  const y = (value: number) =>
    height + 58 - ((value - low) / Math.max(1, high - low)) * 45
  const chartH = height + (pulse.length && !compact ? 66 : 0)
  const graph = (
    <Svg
      width="100%"
      height={chartH}
      viewBox={'0 0 ' + width + ' ' + chartH}
      preserveAspectRatio="none">
      {lanes.map((lane, i) => (
        <Rect
          key={lane}
          x={0}
          width={width}
          y={i * h + 1}
          height={h - 2}
          rx={4}
          fill="#ffffff0b"
        />
      ))}
      {[1, 2, 3].map((i) => (
        <Line
          key={i}
          x1={(width * i) / 4}
          x2={(width * i) / 4}
          y1={0}
          y2={chartH}
          stroke="#ffffff25"
          strokeDasharray="3 4"
        />
      ))}
      {segments.map((s, i) => {
        const prev = segments[i - 1]
        const top = row(s.stage) * h
        const other = prev ? row(prev.stage) * h : top
        return (
          <Rect
            key={s.start}
            x={x(s.start)}
            y={top + 1}
            width={Math.max(1, x(s.end) - x(s.start))}
            height={h - 2}
            fill={colors[s.stage]}
            rx={3}
            stroke={
              prev && s.start === prev.end && other !== top
                ? colors[s.stage]
                : undefined
            }
            strokeWidth={0.4}
          />
        )
      })}
      {segments
        .slice(1)
        .map(
          (s, i) =>
            s.start === segments[i].end && (
              <Line
                key={s.start}
                x1={x(s.start)}
                x2={x(s.start)}
                y1={(row(s.stage) + 0.5) * h}
                y2={(row(segments[i].stage) + 0.5) * h}
                stroke="#ccbfff"
                strokeWidth={2}
                opacity={0.45}
              />
            )
        )}
      {!compact && pulse.length > 0 && (
        <>
          <Path
            d={pulse
              .map(
                (p, i) =>
                  (!i || p.time - pulse[i - 1].time > 20 * 60000 ? 'M' : 'L') +
                  x(p.time) +
                  ' ' +
                  y(p.value)
              )
              .join(' ')}
            stroke={pink}
            strokeWidth={1.6}
            strokeLinejoin="round"
            fill="none"
          />
          {pulse.map((p, i) => (
            <Circle
              key={i}
              cx={x(p.time)}
              cy={y(p.value)}
              r={1.65}
              fill={pink}
            />
          ))}
        </>
      )}
      {cursor !== undefined && (
        <Line
          x1={x(cursor)}
          x2={x(cursor)}
          y1={0}
          y2={chartH}
          stroke="#fff"
          strokeWidth={1.4}
        />
      )}
    </Svg>
  )
  const label = totals.map((s) => t(s.stage) + ' ' + span(s.minutes)).join(', ')
  return (
    <View style={{ gap: 9 }}>
      {compact ? (
        <View accessible accessibilityLabel={label}>
          {graph}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          testID="night-timeline"
          accessibilityLabel={label}
          accessibilityHint={t('tap')}
          onLayout={(e) => setSize(e.nativeEvent.layout.width)}
          onPress={(e) => {
            if (size)
              setCursor(
                start +
                  Math.max(
                    0,
                    Math.min(0.99999, e.nativeEvent.locationX / size)
                  ) *
                    (end - start)
              )
          }}>
          <View pointerEvents="none">{graph}</View>
        </Pressable>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Text key={i} style={ui.note}>
            {stamp(start + ((end - start) * i) / 4)}
          </Text>
        ))}
      </View>
      {!compact && (
        <>
          <Pressable
            accessibilityRole="button"
            testID="open-replay"
            style={[
              ui.line,
              {
                minHeight: 46,
                justifyContent: 'center',
                backgroundColor: '#393158',
                borderRadius: 15
              }
            ]}
            onPress={() => setOpen(true)}>
            <SfIcon name="moon.stars.fill" tint="#ffdd9e" size={17} />
            <Text style={ui.link}>{translate('SCENES.replay')}</Text>
          </Pressable>
          {open && (
            <NightReplay
              night={night}
              initial={cursor}
              close={(time) => {
                setCursor(time)
                setOpen(false)
              }}
            />
          )}
          {pulse.length > 0 && (
            <View style={[ui.line, { gap: 6 }]}>
              <SfIcon name="heart.fill" size={13} tint={pink} />
              <Text style={[ui.note, { color: pink }]}>
                {t('heart')} · {Math.round(low)}–{Math.round(high)} bpm
              </Text>
            </View>
          )}
          <Pressable onPress={() => setCursor(undefined)}>
            <Text
              testID={cursor === undefined ? undefined : 'timeline-reading'}
              style={ui.note}>
              {cursor === undefined
                ? t('tap')
                : stamp(cursor) +
                  '  ·  ' +
                  (selected ? t(selected.stage) : t('gap')) +
                  (closest ? '  ·  ' + Math.round(closest.value) + ' bpm' : '')}
            </Text>
          </Pressable>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              rowGap: 8,
              marginTop: 4
            }}>
            {totals.map((s) => (
              <View key={s.stage} style={[ui.line, { width: '50%', gap: 6 }]}>
                <View
                  style={{
                    height: 9,
                    width: 9,
                    borderRadius: 5,
                    backgroundColor: colors[s.stage]
                  }}
                />
                <Text style={[ui.note, { flexShrink: 1 }]}>
                  {t(s.stage)}{' '}
                  <Text style={{ fontFamily: fonts.bold, color: '#faf7ff' }}>
                    {span(s.minutes)}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
          {!hasStages && <Text style={ui.note}>{t('noStages')}</Text>}
        </>
      )}
    </View>
  )
}
