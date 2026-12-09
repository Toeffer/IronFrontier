import {Engine} from '@babylonjs/core/Engines/engine'
import {WebGPUEngine} from '@babylonjs/core/Engines/webgpuEngine'
import {Scene} from '@babylonjs/core/scene'
import glslangJS from '@babylonjs/core/assets/glslang/glslang.js?url'
import glslangWasm from '@babylonjs/core/assets/glslang/glslang.wasm?url'
import twgslJS from '@babylonjs/core/assets/twgsl/twgsl.js?url'
import twgslWasm from '@babylonjs/core/assets/twgsl/twgsl.wasm?url'
export type Renderer = 'auto'|'webgl2'|'webgpu'
export type GameEngine = Engine | WebGPUEngine
export async function openScene<T>(element: HTMLCanvasElement, mode: Renderer, build:(scene:Scene,canvas:HTMLCanvasElement)=>T) {
  let reason = ''
  for (const backend of mode === 'auto' ? ['webgpu','webgl2'] : [mode]) {
    // A canvas cannot switch context types after acquiring a GPU context.
    const canvas = element.cloneNode(false) as HTMLCanvasElement
    element.replaceWith(canvas)
    element = canvas
    let engine: GameEngine | undefined
    try {
      if (backend === 'webgpu') {
        if (!await WebGPUEngine.IsSupportedAsync) throw Error('WebGPU ist nicht verfügbar.')
        const gpu = new WebGPUEngine(canvas,{antialias:true})
        engine = gpu
        await gpu.initAsync({jsPath:glslangJS,wasmPath:glslangWasm},{jsPath:twgslJS,wasmPath:twgslWasm})
      } else {
        const gl = new Engine(canvas,true,{powerPreference:'high-performance',stencil:true})
        engine = gl
        if (gl.webGLVersion < 2) throw Error('WebGL 2 ist nicht verfügbar.')
      }
      const scene = new Scene(engine)
      const content = build(scene,canvas)
      await scene.whenReadyAsync()
      return {engine,scene,content,canvas,backend}
    } catch (error) {
      reason += backend+' · '+String(error)+' '
      engine?.dispose()
    }
  }
  throw Error('Grafikstart fehlgeschlagen. '+reason)
}
