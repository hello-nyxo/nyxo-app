import type { Recap } from './recap'

export const stageColors = {
  awake: '#ffac88',
  rem: '#65e2d5',
  core: '#92acff',
  deep: '#ad87ff',
  asleep: '#bdc6ff'
}

// Preserve short awakenings and gaps, including the final partial minute.
export function timeAt(night: Recap, position: number) {
  const offset = Math.round(
    Math.max(0, Math.min(1, position)) * (night.end - night.start)
  )
  return Math.min(night.start + offset, night.end - 1)
}

export function readingAt(night: Recap, time: number) {
  if (time < night.start || time >= night.end) return {}
  const segment = night.segments.find((s) => s.start <= time && time < s.end)
  let pulse: Recap['pulse'][number] | undefined
  let nearest = 5 * 60000
  for (const sample of night.pulse) {
    const delta = Math.abs(sample.time - time)
    if (
      delta <= nearest &&
      (!pulse || delta < nearest || sample.time < pulse.time)
    ) {
      nearest = delta
      pulse = sample
    }
  }
  return { segment, pulse }
}
