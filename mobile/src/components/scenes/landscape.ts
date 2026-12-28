import * as T from 'three/webgpu'
import type { SleepStage } from '@typings/Sleepdata'
import { globe, type GlobeInfo } from './globe'
import { river } from './river'

export type Illustration = { kind: 'replay' } | { kind: 'routine' } | GlobeInfo

export type Pose = {
  position: number
  /** The instant shown on the globe */
  time?: number
  lights?: number
  stage?: SleepStage
  still: boolean
}

export function landscape(
  model: T.Group,
  craft: T.Group | undefined,
  info: Illustration,
  width: number,
  height: number
) {
  const scene = new T.Scene()
  return info.kind === 'globe'
    ? globe(scene, model, craft ?? new T.Group(), info, width, height)
    : river(scene, model, width / height, info.kind === 'routine')
}
