import ExpoModulesCore
import MetalKit

public final class NyxoSkyModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NyxoSky")

    // False when the mesh or shader fails, so the app can draw its flat sky.
    Function("ready") { SkyView.landscape != nil }

    View(SkyView.self) {
      Prop("turn") { (view: SkyView, value: Double) in
        view.turn = Float(value)
      }
      // Six layer weights, then x, y and strength for the sun and the moon.
      Prop("light") { (view: SkyView, value: [Double]) in
        if value.count == 12 { view.light = value.map(Float.init) }
      }
    }
  }
}

// Valley.bin holds world positions seen from (0, 0, 14) looking along +y, with
// a 404 point focal length and the horizon 147 points down a 360 × 204 frame.
// The frame fills the view's width and sits at its foot. Any height above it is
// open sky, and the near shore fades out so the screen shows through.
// Sky and stars are already in card points. Colours are sRGB from Blender.
private let skyShader = """
#include <metal_stdlib>
using namespace metal;
struct Vertex { packed_float3 p; uchar rgb[18]; uchar layer; uchar pad; };
struct Scene { float weights[6]; float sun[3]; float moon[3]; float pan; float height; };
struct Pixel { float4 position [[position]]; float3 tint; float2 card; float layer [[flat]]; };

vertex Pixel skyVertex(uint id [[vertex_id]], const device Vertex *v [[buffer(0)]],
                       constant Scene &s [[buffer(1)]]) {
  float3 p = float3(v[id].p);
  float3 tint = 0;
  for (int k=0; k<6; k++)
    tint += s.weights[k]*float3(v[id].rgb[k*3],v[id].rgb[k*3+1],v[id].rgb[k*3+2])/255.;
  const int layer = v[id].layer;
  float2 card = p.xy;
  float depth = .99999;
  if (layer==0 || layer==5 || layer==7) {
    // Step sideways while looking at the far shore. Near trees move the most.
    p.x += s.pan*8.*(p.y/1500.-1.);
    card = float2(180.+404.*p.x/p.y, 147.-404.*(p.z-14.)/p.y);
    depth = 1.-40./p.y;
  } else if (layer==2) depth = .99998;
  else if (card.y<0.) card.y = min(card.y, 204.-s.height);
  Pixel out;
  out.position = float4(card.x/180.-1., 1.-2.*(card.y-204.+s.height)/s.height, depth, 1.);
  out.tint = tint;
  out.card = card;
  out.layer = layer;
  return out;
}

static float hash(float2 p) { return fract(sin(dot(p,float2(12.9898,78.233)))*43758.5453); }

fragment float4 skyFragment(Pixel in [[stage_in]], constant Scene &s [[buffer(0)]]) {
  float3 c = in.tint;
  const float2 sun = float2(s.sun[0],s.sun[1]), moon = float2(s.moon[0],s.moon[1]);
  const float low = s.weights[2]+s.weights[4];
  const float3 warm = mix(float3(1.,.95,.80), float3(1.,.74,.47), saturate(low));
  if (in.layer==1. || in.layer==2.) {
    float d = length(in.card-sun);
    c += warm*s.sun[2]*(.34*exp(-d*d/2300.)+.30*exp(-d/15.))*(1.-.35*c);
    c = mix(c, mix(float3(1.,.985,.91),float3(1.,.90,.68),saturate(low)), s.sun[2]*(1.-smoothstep(12.2,13.,d)));
    float2 q = in.card-moon;
    float m = length(q);
    c += float3(.55,.60,.92)*s.moon[2]*(.17*exp(-m*m/1500.)+.13*exp(-m/13.));
    if (m<14.) {
      // A few broad seas and a softly shaded edge.
      float sea = smoothstep(5.2,2.2,length(q-float2(-3.6,-2.8)))*.5
                + smoothstep(4.1,1.6,length(q-float2(3.1,-4.6)))*.38
                + smoothstep(4.8,2.,length(q-float2(1.4,3.7)))*.42;
      float3 face = mix(float3(1.,.975,.90),float3(.78,.77,.86),sea*.62);
      face *= 1.-.18*pow(m/13.,4.);
      c = mix(c, face, s.moon[2]*(1.-smoothstep(12.2,13.,m)));
    }
  }
  if (in.layer==1. && in.card.y<0.) {
    // The mesh has no stars above its frame, so scatter some here.
    const float2 cell = floor(in.card/13.);
    const float2 at = .15+.7*float2(hash(cell+3.),hash(cell+31.));
    const float size = .28+.5*pow(hash(cell+17.),4.);
    const float dark = s.weights[0]+.55*s.weights[5]+.4*s.weights[1];
    const float star = step(.3,hash(cell+7.))*(1.-smoothstep(size*.6,size*1.3,length(in.card-(cell+at)*13.)));
    c += float3(.92,.90,1.)*star*dark*(.35+.6*hash(cell+53.));
  }
  if (in.layer==5.) {
    // Broken light under whichever disc is up. It widens toward the viewer.
    float down = in.card.y-148.;
    float row = floor(down*1.45);
    float jitter = (hash(float2(row,3.))-.5)*down*.42;
    float width = 5.+down*.30;
    float gleam = .35+.65*step(.42,hash(float2(row,floor(in.card.x/7.+row*.37))));
    float fade = exp(-down/34.)*smoothstep(-.2,1.2,down);
    float a = exp(-pow((in.card.x-sun.x+jitter)/width,2.));
    float b = exp(-pow((in.card.x-moon.x+jitter)/width,2.));
    c += warm*s.sun[2]*a*gleam*fade*(.28+.38*low);
    c += float3(.72,.75,1.)*s.moon[2]*b*gleam*fade*.42;
  }
  // Dither away the steps in a wide, dark gradient.
  c += (hash(in.position.xy)-.5)/255.;
  const float shown = 1.-smoothstep(172.,203.,in.card.y);
  return float4(saturate(c)*shown,shown);
}
"""

private struct SceneInput {
  static let size = 14
}

private final class Landscape {
  static let stride = 32
  let device: MTLDevice
  let queue: MTLCommandQueue
  let mesh: MTLBuffer
  let indexOffset: Int
  let count: Int
  let pipeline: MTLRenderPipelineState
  let depth: MTLDepthStencilState
  let samples: Int

  init?() {
    guard let gpu = MTLCreateSystemDefaultDevice(),
          let url = Bundle.main.url(forResource: "Valley", withExtension: "bin"),
          let bytes = try? Data(contentsOf: url, options: .mappedIfSafe),
          bytes.count >= 12, bytes.prefix(4) == Data("NYX2".utf8),
          let queue = gpu.makeCommandQueue() else { return nil }

    let vertices = bytes.withUnsafeBytes { Int($0.loadUnaligned(fromByteOffset: 4, as: UInt32.self)) }
    let indices = bytes.withUnsafeBytes { Int($0.loadUnaligned(fromByteOffset: 8, as: UInt32.self)) }
    guard vertices > 0, indices > 0, bytes.count == 12 + vertices*Self.stride + indices*4,
          let buffer = bytes.withUnsafeBytes({ ptr in
            gpu.makeBuffer(bytes: ptr.baseAddress!.advanced(by: 12), length: bytes.count-12, options: .storageModeShared)
          }) else { return nil }
    self.device = gpu
    self.queue = queue
    mesh = buffer
    indexOffset = vertices*Self.stride
    count = indices
    let descriptor = MTLRenderPipelineDescriptor()
    descriptor.colorAttachments[0].pixelFormat = .bgra8Unorm
    descriptor.depthAttachmentPixelFormat = .depth32Float
    samples = gpu.supportsTextureSampleCount(4) ? 4 : 1
    descriptor.rasterSampleCount = samples
    let depthDescriptor = MTLDepthStencilDescriptor()
    depthDescriptor.depthCompareFunction = .lessEqual
    depthDescriptor.isDepthWriteEnabled = true
    guard let depth = gpu.makeDepthStencilState(descriptor: depthDescriptor) else { return nil }
    self.depth = depth
    do {
      let library = try gpu.makeLibrary(source: skyShader, options: nil)
      descriptor.vertexFunction = library.makeFunction(name: "skyVertex")
      descriptor.fragmentFunction = library.makeFunction(name: "skyFragment")
      pipeline = try gpu.makeRenderPipelineState(descriptor: descriptor)
    } catch {
      NSLog("NyxoSky pipeline unavailable: %@", String(describing: error))
      return nil
    }
  }
}

private final class SkyView: ExpoView, MTKViewDelegate {
  // At rest there is no display link, frame loop, or device motion listener.
  var turn: Float = 0 { didSet { if turn != oldValue { surface?.setNeedsDisplay() } } }
  var light: [Float] = [1,0,0,0,0,0, 0,0,0, 284,46,1] {
    didSet { if light != oldValue { surface?.setNeedsDisplay() } }
  }
  private var surface: MTKView?
  fileprivate static let landscape = Landscape()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    guard let scene = Self.landscape else { return }
    let view = MTKView(frame: .zero, device: scene.device)
    view.colorPixelFormat = .bgra8Unorm
    view.depthStencilPixelFormat = .depth32Float
    view.sampleCount = scene.samples
    view.depthStencilStorageMode = .memoryless
    view.clearColor = MTLClearColorMake(0,0,0,0)
    view.isOpaque = false
    view.layer.isOpaque = false
    view.isPaused = true
    view.enableSetNeedsDisplay = true
    view.isUserInteractionEnabled = false
    view.delegate = self
    addSubview(view)
    surface = view
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    surface?.frame = bounds
    surface?.setNeedsDisplay()
  }

  func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {
    view.setNeedsDisplay()
  }

  func draw(in view: MTKView) {
    guard let scene = Self.landscape, view.drawableSize.width > 0, view.drawableSize.height > 0,
          let buffer = scene.queue.makeCommandBuffer(),
          let pass = view.currentRenderPassDescriptor, let display = view.currentDrawable,
          let encoder = buffer.makeRenderCommandEncoder(descriptor: pass) else { return }
    let height = Float(view.drawableSize.height / view.drawableSize.width)*360
    // Matches the Scene struct: twelve light values, then pan and height.
    let input = light + [min(1,max(-1,turn)), height]
    let length = SceneInput.size*MemoryLayout<Float>.stride
    encoder.setRenderPipelineState(scene.pipeline)
    encoder.setDepthStencilState(scene.depth)
    encoder.setVertexBuffer(scene.mesh, offset: 0, index: 0)
    encoder.setVertexBytes(input, length: length, index: 1)
    encoder.setFragmentBytes(input, length: length, index: 0)
    encoder.drawIndexedPrimitives(type: .triangle, indexCount: scene.count,
                                   indexType: .uint32, indexBuffer: scene.mesh,
                                   indexBufferOffset: scene.indexOffset)
    encoder.endEncoding()
    buffer.present(display)
    buffer.commit()
  }
}
