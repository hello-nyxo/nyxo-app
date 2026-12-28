import * as T from 'three/webgpu'
import type { SleepStage } from '@typings/Sleepdata'
import path from '../../data/night-river.json'
import type { Pose } from './landscape'

// River.glb and night-river.json are written together by art/scenes/river.py.
// Blender's +y, the direction of travel, is -z here.
const centre = (y: number) => {
  const at = (y - path.from) / path.step
  const i = Math.max(0, Math.min(path.x.length - 2, Math.floor(at)))
  return path.x[i] + (path.x[i + 1] - path.x[i]) * (at - i)
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

type Light = {
  at: number
  low: T.Color
  middle: T.Color
  high: T.Color
  key: T.Color
  power: number
  fill: number
  from: T.Vector3
}
const moment = (
  at: number,
  [low, middle, high, key]: string[],
  power: number,
  fill: number,
  from: [number, number, number]
): Light => ({
  at,
  low: new T.Color(low),
  middle: new T.Color(middle),
  high: new T.Color(high),
  key: new T.Color(key),
  power,
  fill,
  from: new T.Vector3(...from)
})
// The light illustrates elapsed time, from lights out to waking.
const night: Light[] = [
  moment(0, ['#ffab86', '#8c5a9c', '#2c2462', '#ffb08f'], 1.9, 1.5, [6, 4, -4]),
  moment(
    0.2,
    ['#5d5aa6', '#2c3272', '#12163f', '#a9b6ff'],
    1.7,
    1.1,
    [5, 7, 2]
  ),
  moment(
    0.7,
    ['#4b5b9f', '#232d6a', '#0f133a', '#a9b6ff'],
    1.7,
    1.1,
    [-5, 7, 2]
  ),
  moment(
    0.88,
    ['#f0aca6', '#7a78b8', '#31417f', '#f0b8cc'],
    1.8,
    1.7,
    [-3, 5, -5]
  ),
  moment(1, ['#ffdc9f', '#f6a99a', '#5f8ac6', '#ffc58a'], 3.1, 2.1, [1, 3, -7])
]

const lantern: Record<SleepStage | 'none', number> = {
  awake: 2.6,
  rem: 1,
  core: 0.9,
  asleep: 0.9,
  deep: 0.45,
  none: 0.9
}

/** A disc that fades to nothing at its edge, for additive light. */
function halo(color: string, radius: number) {
  const geometry = new T.RingGeometry(0, radius, 40, 12)
  const position = geometry.getAttribute('position')
  const tint = new T.Color(color)
  const shade = new T.Color()
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const out = Math.hypot(position.getX(i), position.getY(i)) / radius
    // Light adds up in linear space, where a straight fade shows its rim.
    shade
      .copy(tint)
      .multiplyScalar(Math.max(0, 1 - out) ** 2.6)
      .toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  return new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false
    })
  )
}

function starfield() {
  const points: number[] = []
  // A fixed sequence, so the sky is the same every night.
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 260; i++) {
    const around = (random() - 0.5) * 2.6
    const up = 0.03 + random() * 0.62
    const r = 330
    const x = Math.sin(around) * Math.cos(up) * r
    const y = Math.sin(up) * r
    const z = -Math.cos(around) * Math.cos(up) * r
    const s = 0.28 + 0.75 * random() ** 4
    points.push(x - s, y, z, x, y - s, z, x + s, y, z)
    points.push(x + s, y, z, x, y + s, z, x - s, y, z)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  return new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: '#f4f0ff',
      transparent: true,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide
    })
  )
}

/** Two folded curtains, bright at the hem and fading upward. */
function northernLights() {
  const group = new T.Group()
  for (const [depth, base, rise, phase, hem] of [
    [-300, 34, 88, 0, '#4fe3a5'],
    [-320, 58, 80, 2.1, '#5fb9d8']
  ] as const) {
    const position: number[] = []
    const color: number[] = []
    const index: number[] = []
    const bright = new T.Color(hem)
    const violet = new T.Color('#8a5fd0')
    const columns = 96
    const levels = [0, 0.1, 0.42, 1]
    const strength = [0, 0.5, 0.24, 0]
    for (let i = 0; i <= columns; i++) {
      const u = (i / columns) * 2 - 1
      const fold = Math.sin(u * 7 + phase) * 16 + Math.sin(u * 17 + phase) * 6
      const ray = 0.62 + 0.38 * Math.sin(u * 61 + Math.sin(u * 23) * 3)
      const ends = 1 - Math.abs(u) ** 3
      levels.forEach((level, j) => {
        position.push(
          u * 230 + fold,
          base +
            Math.sin(u * 4 + phase) * 12 +
            rise * level * (0.7 + 0.3 * ray),
          depth + fold * 1.4
        )
        const tint = bright.clone().lerp(violet, level ** 0.8)
        tint
          .multiplyScalar(strength[j] * ray * ends)
          .toArray(color, color.length)
        if (i && j) {
          const d = i * 4 + j
          index.push(d - 5, d - 4, d, d - 5, d, d - 1)
        }
      })
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    geometry.setIndex(index)
    group.add(
      new T.Mesh(
        geometry,
        new T.MeshBasicMaterial({
          vertexColors: true,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          fog: false,
          side: T.DoubleSide
        })
      )
    )
  }
  return group
}

export function river(
  scene: T.Scene,
  model: T.Group,
  aspect: number,
  week: boolean
) {
  const camera = new T.PerspectiveCamera(
    aspect > 1.75 ? 38 : 44,
    aspect,
    0.1,
    900
  )
  const fog = new T.Fog('#4a4a90', 14, 150)
  scene.fog = fog

  // A second, upside-down copy seen through the surface is the reflection.
  const mirror = model.clone(true)
  mirror.scale.y = -1
  scene.add(model, mirror)
  const boats = [model, mirror].flatMap((copy) =>
    ['Boat', 'Flame'].map((name) => copy.getObjectByName(name)!)
  )
  const water = new T.Mesh(
    new T.PlaneGeometry(900, 900),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.4 })
  )
  water.rotation.x = -Math.PI / 2
  scene.add(water)

  const heaven = new T.Group()
  const dome = new T.SphereGeometry(400, 24, 48)
  const spots = dome.getAttribute('position')
  const shades = new T.BufferAttribute(new Float32Array(spots.count * 3), 3)
  dome.setAttribute('color', shades)
  const backdrop = new T.Mesh(
    dome,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.BackSide,
      depthWrite: false,
      fog: false
    })
  )
  backdrop.renderOrder = -2
  const stars = starfield()
  const aurora = northernLights()
  const reflected = aurora.clone(true)
  reflected.scale.y = -1
  const disc = (color: string, radius: number) =>
    new T.Mesh(
      new T.CircleGeometry(radius, 48),
      new T.MeshBasicMaterial({ color, transparent: true, fog: false })
    )
  const moon = disc('#fff0cf', 11)
  const sun = disc('#fff3cd', 15)
  const moonGlow = halo('#4a5191', 62)
  const sunGlow = halo('#c97f4a', 150)
  heaven.add(backdrop, stars, aurora, reflected, moonGlow, moon, sunGlow, sun)
  scene.add(heaven)

  // Broken light on the water, below whichever disc is up.
  const glitter = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false
    }),
    170
  )
  glitter.frustumCulled = false
  scene.add(glitter)

  const key = new T.DirectionalLight('#fff', 1)
  const fill = new T.HemisphereLight('#fff', '#3a315f', 1)
  const lamp = new T.PointLight('#ffa552', 1, 9, 1.7)
  const lampGlow = halo('#c9792f', 0.85)
  scene.add(key, key.target, fill, lamp, lampGlow)

  const posts = path.lanterns.map(([x, y, z]) => {
    const light = halo('#d98a3c', 0.95)
    const glass = new T.Mesh(
      new T.CylinderGeometry(0.075, 0.075, 0.24, 8),
      new T.MeshBasicMaterial({ color: '#ffe2a0', fog: false })
    )
    glass.position.set(x, y, z)
    light.position.set(x, y, z)
    const echo = glass.clone()
    echo.position.y = -y
    scene.add(glass, echo, light)
    return [glass, echo, light]
  })

  const low = new T.Color()
  const middle = new T.Color()
  const high = new T.Color()
  const color = new T.Color()
  const place = new T.Object3D()
  const aim = new T.Vector3()
  let now: { position: number; glow: number; aurora: number; mist: number }

  return {
    scene,
    camera,
    /** Moves toward the selection. Returns true while there is more to draw. */
    pose({ position, lights = 0, stage, still }: Pose, seconds: number) {
      const goal = {
        // Cut between seven views when the person prefers less motion.
        position: still ? Math.round(position * 6) / 6 : position,
        glow: lantern[stage ?? 'none'],
        aurora: stage === 'rem' ? 1 : 0,
        mist: stage === 'deep' ? 1 : 0
      }
      let moving = false
      if (!now || still) now = goal
      else {
        const ease = 1 - Math.exp(-seconds * 7)
        const next = { ...now }
        for (const name of Object.keys(goal) as (keyof typeof goal)[]) {
          const gap = goal[name] - now[name]
          if (Math.abs(gap) < 0.0006) next[name] = goal[name]
          else {
            next[name] += gap * ease
            moving = true
          }
        }
        now = next
      }

      const reach = path.end - path.start - (week ? 14 : 0)
      const y = path.start + reach * now.position
      const t = week ? 0.07 + 0.5 * now.position : now.position
      const after = Math.max(
        1,
        night.findIndex((n) => n.at >= t)
      )
      const a = night[after - 1]
      const b = night[after]
      const u = smooth(0, 1, (t - a.at) / (b.at - a.at))
      low.lerpColors(a.low, b.low, u)
      middle.lerpColors(a.middle, b.middle, u)
      high.lerpColors(a.high, b.high, u)
      for (let i = 0; i < spots.count; i++) {
        const up = Math.abs(spots.getY(i)) / 400
        if (up < 0.24) color.lerpColors(low, middle, smooth(0, 0.24, up))
        else color.lerpColors(middle, high, smooth(0.24, 0.72, up))
        shades.setXYZ(i, color.r, color.g, color.b)
      }
      shades.needsUpdate = true

      const x = centre(y)
      const heading = Math.atan2(centre(y + 0.8) - centre(y - 0.8), 1.6)
      boats.forEach((part) => {
        part.position.set(x, 0, -y)
        part.rotation.y = -heading
      })
      const back = y - path.behind
      camera.position.set(centre(back) * 0.6 + x * 0.4, 2.5, -back)
      camera.lookAt(aim.set(centre(y + 5), 0.75, -(y + 5)))
      heaven.position.set(camera.position.x, 0, camera.position.z)

      const dark = smooth(0.06, 0.2, t) * (1 - smooth(0.74, 0.9, t))
      ;(stars.material as T.Material).opacity = dark
      const lift = Math.sin(Math.PI * Math.min(1, t / 0.86))
      const around = 0.3 - 0.62 * t
      const far = (mesh: T.Object3D, side: number, up: number, r: number) => {
        mesh.position.set(Math.sin(side) * r, up * r, -Math.cos(side) * r)
        mesh.lookAt(camera.position)
      }
      far(moon, around, -0.03 + 0.24 * lift, 350)
      far(moonGlow, around, -0.03 + 0.24 * lift, 352)
      moon.visible = moonGlow.visible = t < 0.9
      const risen = smooth(0.86, 1, t)
      far(sun, 0.05, -0.02 + 0.115 * risen, 350)
      far(sunGlow, 0.05, -0.02 + 0.115 * risen, 352)
      sun.visible = sunGlow.visible = risen > 0
      ;(sunGlow.material as T.Material).opacity = risen
      const shine = now.aurora * (0.25 + 0.75 * dark)
      aurora.visible = reflected.visible = shine > 0.01
      aurora.children.forEach((curtain) => {
        ;((curtain as T.Mesh).material as T.Material).opacity = shine
      })

      const side = risen > 0 ? 0.05 : around
      const strength = risen > 0 ? risen : 0.55 * lift * dark
      const sparkle = glitter.material as T.MeshBasicMaterial
      sparkle.color
        .set(risen > 0 ? '#ffb877' : '#8f96d8')
        .multiplyScalar(strength * 0.55)
      for (let i = 0; i < glitter.count; i++) {
        // Scattered flecks, denser along the middle of the path.
        const scatter = (n: number) => {
          const v = Math.sin(i * n) * 43758.5453
          return v - Math.floor(v)
        }
        const away = 7 * 1.0205 ** (i + scatter(12.9898))
        const wobble = (scatter(39.425) - scatter(73.156)) * away * 0.055
        place.position.set(
          camera.position.x + Math.sin(side) * away + wobble,
          0.012,
          camera.position.z - Math.cos(side) * away
        )
        place.rotation.set(-Math.PI / 2, 0, 0)
        const wide = away * (0.006 + 0.024 * scatter(78.233) ** 2)
        place.scale.set(wide, away * (0.008 + 0.012 * scatter(51.71)), 1)
        place.updateMatrix()
        glitter.setMatrixAt(i, place.matrix)
      }
      glitter.instanceMatrix.needsUpdate = true

      fog.color.copy(low).lerp(middle, 0.55 * (1 - now.mist))
      fog.near = 14 - 11 * now.mist
      fog.far = 170 - 128 * now.mist
      water.position.set(camera.position.x, 0, camera.position.z)
      water.material.color.copy(middle).lerp(high, 0.55)
      water.material.opacity = 0.34 + 0.16 * dark

      key.color.lerpColors(a.key, b.key, u)
      key.intensity = a.power + (b.power - a.power) * u
      key.position.lerpVectors(a.from, b.from, u)
      key.position.x += x
      key.position.z -= y
      key.target.position.set(x, 0, -y)
      fill.color.copy(middle).lerp(low, 0.4)
      fill.intensity = (a.fill + (b.fill - a.fill) * u) * 1.7

      const bow = 1.22
      lamp.position.set(
        x + Math.sin(heading) * bow,
        0.95,
        -y - Math.cos(heading) * bow
      )
      lamp.intensity = 2.6 * now.glow
      lampGlow.position.copy(lamp.position)
      lampGlow.quaternion.copy(camera.quaternion)
      lampGlow.scale.setScalar(0.55 + 0.42 * now.glow)
      ;(lampGlow.material as T.Material).opacity = Math.min(1, now.glow)

      posts.forEach((lit, i) => {
        const on = !week || (lights & (1 << i)) !== 0
        lit.forEach((part) => (part.visible = on))
        lit[2].quaternion.copy(camera.quaternion)
      })
      return moving
    }
  }
}
