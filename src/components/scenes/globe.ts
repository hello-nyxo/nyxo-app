import * as T from 'three/webgpu'
import { sun } from '@helpers/daylight'
import type { Coordinate } from '@helpers/trip-clock'
import {
  cuesAt,
  flown,
  type Cue,
  type CueKind,
  type Flight
} from '@helpers/trip-agenda'
import { cueColors } from '@helpers/cue-colors'
import type { Pose } from './landscape'

export type GlobeInfo = {
  kind: 'globe'
  origin?: Coordinate
  destination?: Coordinate
  flight: Flight
  cues: Cue[]
}

const names: Record<string, CueKind> = {
  Sleep: 'sleep',
  Meal: 'meal',
  Light: 'light',
  Dim: 'dim',
  Caffeine: 'caffeine'
}
const rad = Math.PI / 180
const hour = 3600000
/** Height above the center of the view where the plane sits, in radians */
const lift = 0.2
const steps = 120
// Add light without adding coverage, since the page shows through the canvas.
const light = {
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneFactor,
  blendSrcAlpha: T.ZeroFactor,
  blendDstAlpha: T.OneFactor
} as const

const vector = ([lat, lon]: Coordinate) =>
  new T.Vector3().setFromSphericalCoords(1, (90 - lat) * rad, lon * rad)
const ease = (v: number) => {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}

/** Self-lit enough to read on the night side, still shaded by the sun. */
function glow(root: T.Object3D, amount: number) {
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const material = obj.material as T.MeshStandardMaterial
    material.emissive.copy(material.color)
    material.emissiveIntensity = amount
  })
}

export function globe(
  scene: T.Scene,
  model: T.Group,
  craft: T.Group,
  info: GlobeInfo,
  width: number,
  height: number
) {
  const { flight, cues } = info
  scene.add(model)
  const start = vector(info.origin ?? info.destination ?? [50, 10])
  const end = vector(info.destination ?? info.origin ?? [50, 10])
  const angle = start.angleTo(end)
  const axis = new T.Vector3().crossVectors(start, end)
  if (axis.lengthSq() < 1e-10) axis.set(0, 1, 0)
  axis.normalize()
  const climb = Math.min(0.17, angle * 0.16)
  const route = (u: number) =>
    start
      .clone()
      .applyAxisAngle(axis, angle * u)
      .multiplyScalar(1.055 + climb * Math.sin(Math.PI * u) ** 0.8)

  const pin = (at: T.Vector3, color: string) => {
    const dot = new T.Mesh(
      new T.SphereGeometry(0.034, 18, 12),
      new T.MeshBasicMaterial({ color })
    )
    dot.position.copy(at).multiplyScalar(1.015)
    model.add(dot)
  }
  if (info.origin) pin(start, '#7ef4dc')
  if (info.destination) pin(end, '#ffb16e')

  // The route is painted with what to do on that stretch of the flight.
  if (angle > 0.01) {
    const points = Array.from({ length: 49 }, (_, i) => route(i / 48))
    const tube = new T.TubeGeometry(
      new T.CatmullRomCurve3(points),
      steps,
      0.0125,
      8,
      false
    )
    const color = new T.Color()
    const paint = new Float32Array(tube.attributes.position.count * 3)
    for (let i = 0; i <= steps; i++) {
      const time =
        flight.departure + (i / steps) * (flight.landing - flight.departure)
      const due = cuesAt(cues, time).find((c) => c.kind !== 'caffeine')
      color.set(due ? cueColors[due.kind] : '#e9e3ff')
      for (let j = 0; j < 9; j++) color.toArray(paint, (i * 9 + j) * 3)
    }
    tube.setAttribute('color', new T.BufferAttribute(paint, 3))
    model.add(new T.Mesh(tube, new T.MeshBasicMaterial({ vertexColors: true })))
  }

  // Towns light up as the night passes over them.
  const towns = model.getObjectByName('Towns') as T.Mesh
  const places = towns.geometry.attributes.position
  const lamps = new T.BufferAttribute(new Float32Array(places.count * 3), 3)
  towns.geometry.setAttribute('color', lamps)
  ;(towns.material as T.Material).dispose()
  towns.material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    ...light,
    depthWrite: false
  })

  // A thin atmosphere, brighter on the side that faces the sun.
  const air = new T.RingGeometry(1.0, 1.17, 96, 8)
  // Strength goes into alpha, so the glow also shows over the page.
  const haze = new T.BufferAttribute(
    new Float32Array(air.attributes.position.count * 4),
    4
  )
  air.setAttribute('color', haze)
  const rim = new T.Mesh(
    air,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false
    })
  )
  scene.add(rim)

  const plane = new T.Group()
  const tokens = new Map<CueKind, T.Object3D>()
  let windows: T.MeshStandardMaterial | undefined
  for (const child of [...craft.children]) {
    const kind = names[child.name]
    if (kind) {
      glow(child, 0.42)
      child.scale.setScalar(0.0001)
      child.visible = false
      scene.add(child)
      tokens.set(kind, child)
    } else {
      glow(child, child.name === 'Windows' ? 1 : 0.2)
      if (child.name === 'Windows')
        windows = (child as T.Mesh).material as T.MeshStandardMaterial
      plane.add(child)
    }
  }
  plane.scale.setScalar(0.215)
  model.add(plane)

  // Small signposts along the route show the whole flight at a glance.
  const posts =
    angle > 0.35
      ? cues
          .filter((c) => c.onboard && (c.kind === 'sleep' || c.kind === 'meal'))
          .flatMap((c) => {
            const post = tokens.get(c.kind)?.clone()
            if (!post) return []
            const u = flown(flight, (c.start + c.end) / 2)
            post.position.copy(route(u)).multiplyScalar(1.09)
            model.add(post)
            return [{ post, u }]
          })
      : []

  const lamp = new T.DirectionalLight('#fff6ec', 4.4)
  scene.add(lamp, new T.HemisphereLight('#b9afff', '#5a4fb0', 1.15))

  const half = Math.max(1.14, (1.14 * height) / width)
  const camera = new T.PerspectiveCamera(24, width / height, 0.1, 30)
  camera.position.z = half / Math.tan(12 * rad)

  const sky = new T.Vector3()
  const v = new T.Vector3()
  const warm = new T.Color('#ffb861')
  const blue = new T.Color('#6d63ff')
  const amber = new T.Color('#ffc27a')
  const asleep = new T.Color('#1d1a4a')
  const c = new T.Color()
  const basis = new T.Matrix4()
  const facing = new T.Quaternion()
  let shown: number | undefined
  let dimmed = 0

  function turn({ time = 0, still }: Pose, seconds: number) {
    if (shown === undefined || still) shown = time
    // Glide between nearby times. Skip ahead when the jump spans days.
    const gap = time - shown
    if (Math.abs(gap) > 14 * hour) shown = time - Math.sign(gap) * 14 * hour
    shown += (time - shown) * (1 - Math.exp(-8 * seconds))
    if (Math.abs(time - shown) < 20000) shown = time
    let moving = shown !== time

    const u = flown(flight, shown)
    const at = route(u)
    const up = v.copy(at).normalize().clone()
    const forward = route(Math.min(1, u + 0.01))
      .sub(route(Math.max(0, u - 0.01)))
      .addScaledVector(up, 0)
    if (forward.lengthSq() < 1e-10) forward.crossVectors(axis, up)
    forward.normalize()
    const side = new T.Vector3().crossVectors(up, forward).normalize()
    const top = new T.Vector3().crossVectors(forward, side)
    basis.makeBasis(side, top, forward)
    plane.quaternion.setFromRotationMatrix(basis)
    plane.position.copy(at)

    // North stays up. The plane stays a little above the middle.
    const lat = Math.asin(up.y)
    const lon = Math.atan2(up.x, up.z)
    const tilt = Math.max(-1.15, Math.min(1.15, lat - lift))
    model.rotation.set(tilt, -lon, 0, 'XYZ')
    model.updateMatrixWorld(true)

    const below = vector([sun(shown, 90, 0).height, -sun(shown, 0, 0).hour])
    for (let i = 0; i < places.count; i++) {
      const night = ease(0.5 - v.fromBufferAttribute(places, i).dot(below) * 5)
      c.copy(warm).multiplyScalar(night)
      lamps.setXYZ(i, c.r, c.g, c.b)
    }
    lamps.needsUpdate = true
    sky.copy(below).applyQuaternion(model.quaternion)
    lamp.position.copy(sky).multiplyScalar(6)
    for (let i = 0; i < haze.count; i++) {
      v.fromBufferAttribute(air.attributes.position, i)
      const r = v.length()
      const lit = ease(0.45 + v.divideScalar(r).dot(sky) * 0.8)
      const fade = (1 - (r - 1) / 0.17) ** 3
      c.lerpColors(blue, amber, lit * 0.22)
      haze.setXYZW(i, c.r, c.g, c.b, fade * (0.3 + 0.6 * lit))
    }
    haze.needsUpdate = true

    const follow = still ? 1 : 1 - Math.exp(-11 * seconds)
    const due = cuesAt(cues, time).map((cue) => cue.kind)
    plane.getWorldPosition(v)
    for (const [kind, token] of tokens) {
      const slot = due.indexOf(kind)
      const size = slot < 0 || slot > 2 ? 0 : slot === 0 ? 0.36 : 0.22
      const next = token.scale.x + (size - token.scale.x) * follow
      const done = Math.abs(next - size) < 0.004
      if (!done) moving = true
      const scale = done ? Math.max(size, 0.0001) : next
      token.scale.setScalar(scale)
      token.visible = scale > 0.004
      if (size)
        token.position.set(
          v.x + [0, 0.42, -0.42][slot],
          Math.min(half - 0.31, v.y + 0.42),
          v.z + 0.35
        )
    }
    facing.copy(model.quaternion).invert()
    for (const { post, u: spot } of posts) {
      post.quaternion.copy(facing)
      const near = ease((Math.abs(spot - u) - 0.05) * 12)
      post.scale.setScalar(Math.max(0.0001, 0.17 * near))
      post.visible = near > 0.02
    }
    const dark = due[0] === 'sleep' ? 1 : 0
    dimmed += (dark - dimmed) * follow
    if (Math.abs(dark - dimmed) < 0.01) dimmed = dark
    else moving = true
    if (windows) {
      windows.emissive.set('#ffb347').lerp(asleep, dimmed)
      windows.color.copy(windows.emissive)
    }
    return moving
  }
  return { scene, camera, pose: turn }
}
