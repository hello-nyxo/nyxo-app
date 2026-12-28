import type { CueKind } from './trip-agenda'

/** One color per cue, shared by the route, the timeline and the list. */
export const cueColors: Record<CueKind, string> = {
  sleep: '#8f7dff',
  meal: '#ff9d4d',
  light: '#ffd75e',
  dim: '#f08cba',
  caffeine: '#59c3cc'
}
