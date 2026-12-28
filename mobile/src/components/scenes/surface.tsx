// Load the native bindings before Three.js and only on a visible scene.
import 'fast-text-encoding'
import { Canvas, type CanvasRef } from 'react-native-webgpu'
import { useEffect, useRef } from 'react'
import { PixelRatio } from 'react-native'
import { Asset } from 'expo-asset'
import { File } from 'expo-file-system'
import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { landscape, type Illustration, type Pose } from './landscape'

export type SurfaceProps = {
  illustration: Illustration
  pose: Pose
  width: number
  height: number
  ready: (success: boolean) => void
}

async function load(source: number) {
  const asset = await Asset.fromModule(source).downloadAsync()
  if (!asset.localUri) throw new Error('Scene is not available')
  const data = await new File(asset.localUri).arrayBuffer()
  return (await new GLTFLoader().parseAsync(data, '')).scene
}

export function Surface({
  illustration,
  pose,
  width,
  height,
  ready
}: SurfaceProps) {
  const ref = useRef<CanvasRef>(null)
  const frame = useRef<(() => void) | null>(null)
  const current = useRef(pose)
  current.current = pose
  useEffect(() => {
    let closed = false
    let renderer: T.WebGPURenderer | undefined
    let mountedFrame: typeof frame.current
    let device: globalThis.GPUDevice | undefined
    let scene: T.Scene | undefined
    let request = 0
    let last = 0
    const dispose = () => {
      globalThis.cancelAnimationFrame(request)
      if (frame.current === mountedFrame) frame.current = null
      scene?.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose()
          const materials: T.Material[] = Array.isArray(obj.material)
            ? obj.material
            : [obj.material]
          materials.forEach((m) => m.dispose())
        }
      })
      scene = undefined
      renderer?.dispose()
      renderer = undefined
      device?.destroy()
      device = undefined
    }
    const fail = () => {
      if (!closed) ready(false)
      dispose()
    }
    async function start() {
      const sources =
        illustration.kind === 'globe'
          ? [
              require('../../../assets/scenes/Globe.glb'),
              require('../../../assets/scenes/Plane.glb')
            ]
          : [require('../../../assets/scenes/River.glb')]
      const [main, craft] = await Promise.all(sources.map(load))
      if (closed) return
      const model = landscape(main, craft, illustration, width, height)
      scene = model.scene
      const adapter = await globalThis.navigator.gpu.requestAdapter()
      if (closed || !adapter) return dispose()
      device = await adapter.requestDevice()
      const context = ref.current?.getContext('webgpu')
      if (closed || !context) return dispose()
      const canvas = context.canvas
      const scale = Math.min(2, PixelRatio.get())
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const gpu = new T.WebGPURenderer({
        canvas: canvas as T.WebGPURendererParameters['canvas'],
        context,
        device,
        antialias: true
      })
      await gpu.init()
      if (closed) {
        gpu.dispose()
        return
      }
      renderer = gpu
      gpu.setClearColor('#000000', 0)
      // Glide to a new selection, then stop drawing until the next one.
      const draw = (now: number) => {
        request = 0
        const seconds = last ? Math.min(0.05, (now - last) / 1000) : 0
        last = now
        try {
          const moving = model.pose(current.current, seconds)
          gpu.render(model.scene, model.camera)
          context.present()
          if (moving && !closed)
            request = globalThis.requestAnimationFrame(draw)
          else last = 0
        } catch {
          fail()
        }
      }
      mountedFrame = () => {
        if (!request) request = globalThis.requestAnimationFrame(draw)
      }
      frame.current = mountedFrame
      draw(0)
      if (renderer) ready(true)
    }
    void start().catch(fail)
    return () => {
      closed = true
      dispose()
    }
  }, [illustration, width, height, ready])
  useEffect(() => {
    frame.current?.()
  }, [pose])
  return <Canvas ref={ref} style={{ width, height }} />
}
