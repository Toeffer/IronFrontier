import { Engine } from '@babylonjs/core/Engines/engine'
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import '@babylonjs/core/Engines/WebGPU/Extensions/index'
import { Scene } from '@babylonjs/core/scene'
import glslangJS from '@babylonjs/core/assets/glslang/glslang.js?url'
import glslangWasm from '@babylonjs/core/assets/glslang/glslang.wasm?url'
import twgslJS from '@babylonjs/core/assets/twgsl/twgsl.js?url'
import twgslWasm from '@babylonjs/core/assets/twgsl/twgsl.wasm?url'
export type Renderer = 'auto' | 'webgl2' | 'webgpu'
export type GameEngine = Engine | WebGPUEngine
async function duringStartup<T>(operation: Promise<T>, stage: string): Promise<T> {
  let timer = 0
  const deadline = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(Error('Zeitüberschreitung · ' + stage)), 30000)
  })
  try {
    return await Promise.race([operation, deadline])
  } finally {
    clearTimeout(timer)
  }
}
async function validateStartup<T>(engine: GameEngine, start: () => Promise<T>) {
  const device = engine instanceof WebGPUEngine ? engine._device : null
  const filters = ['internal', 'out-of-memory', 'validation'] as const
  let lost = false
  const observer = engine.onContextLostObservable.add(() => {
    lost = true
  })
  for (const filter of filters) device?.pushErrorScope(filter)
  let errors: (GPUError | undefined)[] = []
  let result: T
  try {
    result = await start()
  } finally {
    try {
      if (device)
        errors = await duringStartup(
          Promise.all(filters.map(() => device.popErrorScope())),
          'WebGPU-Frameprüfung',
        )
    } finally {
      engine.onContextLostObservable.remove(observer)
    }
  }
  const failure = errors.find((error) => error)
  if (failure) throw Error(failure.message)
  if (lost) throw Error('Grafikkontext beim ersten Frame verloren.')
  return result
}

export async function openScene<T>(
  element: HTMLCanvasElement,
  mode: Renderer,
  scale: number,
  build: (scene: Scene, canvas: HTMLCanvasElement) => T,
  measureGpu = false,
  auto: readonly ('webgl2' | 'webgpu')[] = ['webgpu', 'webgl2'],
) {
  let reason = ''
  for (const backend of mode === 'auto' ? auto : [mode]) {
    // A canvas cannot switch context types after acquiring a GPU context.
    const canvas = element.cloneNode(false) as HTMLCanvasElement
    element.replaceWith(canvas)
    element = canvas
    let engine: GameEngine | undefined
    try {
      if (backend === 'webgpu') {
        if (!(await duringStartup(WebGPUEngine.IsSupportedAsync, 'Adapterprüfung'))) {
          throw Error('WebGPU ist nicht verfügbar.')
        }
        const gpu = new WebGPUEngine(canvas, {
          antialias: true,
          powerPreference: 'high-performance',
          ...(measureGpu ? { deviceDescriptor: { requiredFeatures: ['timestamp-query'] } } : {}),
        })
        engine = gpu
        await duringStartup(
          gpu.initAsync(
            { jsPath: glslangJS, wasmPath: glslangWasm },
            { jsPath: twgslJS, wasmPath: twgslWasm },
          ),
          'WebGPU-Initialisierung',
        )
      } else {
        const gl = new Engine(canvas, true, { powerPreference: 'high-performance', stencil: true })
        engine = gl
        if (gl.webGLVersion < 2) throw Error('WebGL 2 ist nicht verfügbar.')
      }
      const activeEngine = engine
      return await validateStartup(activeEngine, async () => {
        activeEngine.setHardwareScalingLevel(1 / scale)
        const scene = new Scene(activeEngine)
        scene.onBeforeRenderObservable.add(() => activeEngine._drawCalls.fetchNewFrame())
        // V0.10 B09: Babylon 8.26 on WebGPU keeps a visible-instance list per render pass and render id, but resets only
        // the main pass; every other pass (shadow map) added one list per frame and kept disposed instances reachable
        // (heap +19 MB per round trip in the 512 test world). Each pass refills its list when it next draws.
        // shortcut: touches Babylon internals, drop after a Babylon update that clears these lists itself.
        if (backend === 'webgpu')
          scene.onAfterRenderObservable.add(() => {
            for (const m of scene.meshes) {
              const source = m as unknown as { instances?: unknown[]; _instanceDataStorage?: { renderPasses: Record<number, { visibleInstances: unknown }> } }
              if (source.instances?.length && source._instanceDataStorage)
                for (const pass of Object.values(source._instanceDataStorage.renderPasses)) pass.visibleInstances = null
            }
          })
        const content = build(scene, canvas)
        await duringStartup(scene.whenReadyAsync(), 'Szenenaufbau')
        // A WebGPU swap texture is usable only within the frame in which it was acquired.
        activeEngine.beginFrame()
        try {
          scene.render()
        } finally {
          activeEngine.endFrame()
        }
        return { engine: activeEngine, scene, content, canvas, backend }
      })
    } catch (error) {
      reason += backend + ' · ' + String(error) + ' '
      try {
        engine?.dispose()
      } catch (disposeError) {
        reason += 'Grafikfreigabe · ' + String(disposeError) + ' '
      }
    }
  }
  throw Error('Grafikstart fehlgeschlagen. ' + reason)
}
