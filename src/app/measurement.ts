import type { GameEngine } from '../rendering/engine'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3, type Landscape } from '../rendering/landscape'
import { FactoryView } from '../rendering/factory'
import { AnimatedFactory } from '../rendering/animated'
import { TickClock } from '../core/clock'
import { percentile } from '../core/metrics'
import { benchmarkWorld } from './benchmark'
import { profiles } from './settings'
export function gpuName(engine: GameEngine) {
  const info = 'getGlInfo' in engine ? engine.getGlInfo() : engine.getInfo()
  return info.renderer || 'nicht verfügbar'
}
export function measure(
  count: 300 | 1000,
  engine: GameEngine,
  scene: Scene,
  land: Landscape,
  panel: HTMLElement,
  backend: string,
  factory: FactoryView,
  anim: AnimatedFactory,
) {
  const w = benchmarkWorld(count),
    clock = new TickClock()
  const profile = count === 300 ? 'High' : 'Medium',
    p = profiles[profile]
  engine.setHardwareScalingLevel(1 / p.scale)
  land.shadow.mapSize = p.shadows
  land.camera.maxZ = p.distance
  land.camera.position.set(132, 105, 46)
  land.camera.setTarget(new Vector3(131, 0, 109))
  factory.sync(w)
  panel.dataset.screen = 'benchmark'
  panel.innerHTML =
    '<section><h2>Referenzfabrik · ' + count + '</h2><p id="measurement"></p></section>'
  const out = panel.querySelector<HTMLElement>('#measurement')!,
    frames: number[] = [],
    ticks: number[] = []
  let last = performance.now(),
    elapsed = 0,
    visible = 0,
    baseDropped = 0,
    done = false
  const loop = () => {
    const now = performance.now(),
      ms = now - last
    last = now
    elapsed += ms
    clock.advance(ms, () => {
      const t = performance.now()
      w.step()
      if (elapsed >= 10000) ticks.push(performance.now() - t)
    })
    anim.draw(w, land.camera, clock.remainder / 100)
    scene.render()
    if (elapsed < 10000) {
      baseDropped = clock.dropped
      out.textContent = 'Aufwärmen · ' + Math.ceil((10000 - elapsed) / 1000) + ' s'
    } else if (!done) {
      frames.push(ms)
      visible += anim.visible
      out.textContent = 'Messung · ' + Math.max(0, Math.ceil((70000 - elapsed) / 1000)) + ' s'
    }
    if (!done && elapsed >= 70000) {
      done = true
      const result = {
        count,
        profile,
        backend,
        gpu: gpuName(engine),
        browser: navigator.userAgent,
        viewport: [innerWidth, innerHeight],
        renderSize: [engine.getRenderWidth(), engine.getRenderHeight()],
        frames: frames.length,
        meanFPS: (1000 * frames.length) / frames.reduce((a, b) => a + b, 0),
        medianFrameMs: percentile(frames, 0.5),
        p95FrameMs: percentile(frames, 0.95),
        p95TickMs: percentile(ticks, 0.95),
        dropped: clock.dropped - baseDropped,
        meanVisibleItems: visible / frames.length,
        drawCalls: engine._drawCalls.current,
        belts: w.sorted().filter((b) => b.slots.length === 2).length,
        produced: w.produced,
      }
      panel.innerHTML =
        '<section><h2>Messung abgeschlossen</h2><pre id="result"></pre><a href="./">Hauptmenü</a></section>'
      panel.querySelector('pre')!.textContent = JSON.stringify(result, null, 2)
      engine.stopRenderLoop(loop)
    }
  }
  engine.runRenderLoop(loop)
}
