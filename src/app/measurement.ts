import type { GameEngine, Renderer } from '../rendering/engine'
import type { Scene } from '@babylonjs/core/scene'
import { applyDaylight, Vector3, type Landscape } from '../rendering/landscape'
import { dayPhase, daylight } from '../rendering/daylight'
import { FactoryView } from '../rendering/factory'
import { AnimatedFactory } from '../rendering/animated'
import { Overview } from '../rendering/overview'
import { TickClock } from '../core/clock'
import { percentile } from '../core/metrics'
import type { ModelStyle } from '../rendering/concept'
import { benchmarkWorld } from './benchmark'
import { decode } from '../persistence/schema'
import chemistryFixture from '../../tests/fixtures/saves/v7-060-chemistry-delivery.json?url'
import electronicsFixture from '../../tests/fixtures/saves/v8-070-electronics-contract.json?url'
import logisticsFixture from '../../tests/fixtures/saves/v12-110-regional-supply.json?url'
import energyFixture from '../../tests/fixtures/saves/v14-130-nuclear.json?url'
import settlementFixture from '../../tests/fixtures/saves/v18-180-settlement-goal.json?url'
import planetaryFixture from '../../tests/fixtures/saves/v22-230-supply-kits.json?url'
export function gpuName(engine: GameEngine) {
  const info = 'getGlInfo' in engine ? engine.getGlInfo() : engine.getInfo()
  return info.renderer || 'nicht verfügbar'
}
export function graphicsInfo(engine: GameEngine, backend: string, requested: Renderer) {
  const webgl = 'getGlInfo' in engine
  const info = webgl ? engine.getGlInfo() : engine.getInfo()
  const adapter = (webgl
    ? [info.renderer]
    : [info.vendor, info.renderer, info.version]
  ).filter((part) => part && !/^unknown\b/i.test(part)).join(' · ')
  const software = /swiftshader|llvmpipe|lavapipe|\bwarp\b|basic render driver|software/i.test(adapter)
    || (!webgl && engine._device.adapterInfo?.isFallbackAdapter)
  const label = backend === 'webgpu' ? 'WebGPU' : 'WebGL 2'
  const fallback = backend === 'webgl2' && requested === 'auto' ? ' (Automatik-Fallback)' : ''
  return 'Aktive Grafik · ' + label + fallback +
    ' · ' + (adapter || 'Adapter vom Browser nicht gemeldet') +
    (software ? ' · Software-Renderer laut Browser' : '')
}
export async function measure(
  scenario: 300 | 1000 | 'chemistry' | 'electronics' | 'logistics' | 'energy' | 'settlement' | 'planetary',
  engine: GameEngine,
  scene: Scene,
  land: Landscape,
  panel: HTMLElement,
  backend: string,
  factory: FactoryView,
  anim: AnimatedFactory,
  overhead = false,
  modelStyle: ModelStyle = 'concept',
  daytime: 'noon' | 'midnight' | 'dusk' | null = null,
) {
  const chemistry = scenario === 'chemistry'
  const electronics = scenario === 'electronics'
  const logistics = scenario === 'logistics'
  const energy = scenario === 'energy'
  const settlement = scenario === 'settlement'
  const planetary = scenario === 'planetary'
  const fabric = typeof scenario === 'string'
  const w = fabric
    ? decode(await (await fetch({
        chemistry: chemistryFixture, electronics: electronicsFixture, logistics: logisticsFixture,
        energy: energyFixture, settlement: settlementFixture, planetary: planetaryFixture,
      }[scenario])).text()).world
    : benchmarkWorld(scenario)
  const count = w.buildings.size
  // D-81 E: a fixed noon or midnight, or the normal 24-minute day placed so that the measured minute runs through dusk
  // (phase 0.72 to about 0.76 between tick 100 and 700). Without daytime the scene keeps the fixed noon light of 0.9.7.
  const phaseAt = daytime === 'noon' ? () => 0.5 : daytime === 'midnight' ? () => 0 : daytime === 'dusk' ? () => dayPhase(w.tick + 5948) : null
  const day = { shown: -1, phases: [] as number[], nights: [] as number[], intensities: [] as number[], lights: 0 }
  const east = w.settlements.find((s) => s.region === 'east')
  const clock = new TickClock()
  const profile = scenario === 1000 ? 'Medium' : 'High'
  const view = fabric ? scenario : overhead ? 'overview' : 'reference'
  if (planetary) {
    land.camera.position.set(269, 26, 132)
    land.camera.setTarget(new Vector3(304, 0, 115))
  } else if (settlement) {
    land.camera.position.set(295, 33, 99)
    land.camera.setTarget(new Vector3(331, 0, 64))
  } else if (energy) {
    land.camera.position.set(285, 58, 160)
    land.camera.setTarget(new Vector3(306, 0, 192))
  } else if (chemistry) {
    land.camera.position.set(293, 56, 70)
    land.camera.setTarget(new Vector3(321, 0, 139))
  } else if (electronics) {
    // Factory cells x 80–86, z 10–19 (electronics-contract test); cell × 4 m + 2 m centre: x 322–346, z 42–78.
    land.camera.position.set(300, 56, 22)
    land.camera.setTarget(new Vector3(334, 0, 60))
  } else if (logistics) {
    // Pass cells x 57–70, z 28–34 (regional-supply fixture); cell × 4 m + 2 m: x 230–282, z 114–138. The fixture has 53 trucks and 6 trains; the loop moves them as the game loop does.
    land.camera.position.set(226, 44, 94)
    land.camera.setTarget(new Vector3(262, 0, 124))
  } else {
    land.camera.position.set(132, 105, 46)
    land.camera.setTarget(new Vector3(131, 0, 109))
  }
  let camera = land.camera
  if (view === 'overview') {
    const overview = new Overview(scene)
    overview.enter({ x: 128, y: 1.75, z: 128, yaw: 0, pitch: 0 })
    for (let i = 0; i < 3; i++) overview.zoom(1)
    camera = overview.camera
  }
  factory.sync(w, camera)
  // V0.10 B03: der Boden wird auch in der Messszene abschnittsweise nach der Messkamera geladen.
  land.sections.update(w.spec, camera)
  if (fabric && backend === 'webgl2') await import('@babylonjs/core/Engines/Extensions/engine.query')
  const gpu = fabric && engine.getCaps().timerQuery ? engine.getGPUFrameTimeCounter() : null
  if (gpu) engine.captureGPUFrameTime(true)
  panel.dataset.screen = 'benchmark'
  panel.innerHTML =
    '<section><h2>' + (planetary ? 'Planetare Versorgung' : settlement ? 'Pioniersiedlung' : energy ? 'Energiefabrik' : logistics ? 'Regionale Logistik' : electronics ? 'Elektronikfabrik' : chemistry ? 'Chemiefabrik' : 'Referenzfabrik') + ' · ' + count +
    '</h2><p id="measurement"></p></section>'
  const out = panel.querySelector<HTMLElement>('#measurement')!,
    frames: number[] = [],
    ticks: number[] = [],
    cpuRender: number[] = [],
    gpuFrames: number[] = []
  let last = performance.now(),
    elapsed = 0,
    visible = 0,
    baseDropped = 0,
    done = false,
    gpuRead = 0,
    activeFluidTicks = 0
  const loop = () => {
    const now = performance.now(),
      ms = now - last
    last = now
    elapsed += ms
    clock.advance(ms, () => {
      const t = performance.now()
      w.step()
      if (elapsed >= 10000) {
        ticks.push(performance.now() - t)
        if ((chemistry || settlement) && w.fluidNetworks().some((net) => net.moved > 0)) activeFluidTicks++
      }
    })
    const renderStart = performance.now()
    const phase = phaseAt?.()
    if (phase !== undefined && phase !== day.shown) {
      day.shown = phase
      const light = daylight(phase)
      applyDaylight(scene, land, light)
      anim.night = light.night
    }
    anim.draw(w, camera, clock.remainder / 100, factory)
    factory.moveTrucks(w, clock.remainder / 100)
    scene.render()
    if (elapsed < 10000) {
      baseDropped = clock.dropped
      out.textContent = 'Aufwärmen · ' + Math.ceil((10000 - elapsed) / 1000) + ' s'
    } else if (!done) {
      frames.push(ms)
      if (fabric) cpuRender.push(performance.now() - renderStart)
      if (gpu && gpu.count !== gpuRead) {
        gpuRead = gpu.count
        if (gpu.current > 0) gpuFrames.push(gpu.current / 1e6)
      }
      visible += anim.visible
      if (phase !== undefined) {
        const light = daylight(phase)
        day.phases.push(phase)
        day.nights.push(light.night)
        day.intensities.push(light.sun.intensity)
        day.lights += anim.workLightCount
      }
      out.textContent = 'Messung · ' + Math.max(0, Math.ceil((70000 - elapsed) / 1000)) + ' s'
    }
    if (!done && elapsed >= 70000) {
      done = true
      const result = {
        count,
        view,
        profile,
        backend,
        modelStyle,
        ruleMode: w.foundations ? 'foundations' : 'classic',
        gpu: gpuName(engine),
        browser: navigator.userAgent,
        viewport: [innerWidth, innerHeight],
        renderSize: [engine.getRenderWidth(), engine.getRenderHeight()],
        frames: frames.length,
        meanFPS: (1000 * frames.length) / frames.reduce((a, b) => a + b, 0),
        medianFrameMs: percentile(frames, 0.5),
        p95FrameMs: percentile(frames, 0.95),
        p95TickMs: percentile(ticks, 0.95),
        ...(fabric ? {
          p95CpuRenderMs: percentile(cpuRender, 0.95),
          p95GpuMs: gpuFrames.length ? percentile(gpuFrames, 0.95) : null,
          gpuSamples: gpuFrames.length,
        } : {}),
        ...(chemistry ? { activeFluidTicks, fluidNetworks: w.fluidNetworks().length } : {}),
        ...(logistics || planetary ? { vehicles: w.vehicles.length, drawnVehicles: factory.vehicleMeshes } : {}),
        ...(planetary ? { drawnBuildings: factory.buildings.length, gridMW: w.linkFlow.get(1),
          settlements: w.settlements.map((s) => ({ region: s.region, quota: s.last })) } : {}),
        ...(electronics ? { controllers: w.sorted().filter((b) => b.kind === 'signal_controller').length } : {}),
        ...(energy ? { reactors: w.sorted().filter((b) => b.kind === 'reactor').length, networks: w.gridLoad.size } : {}),
        ...(settlement ? { population: east?.population, quota: east?.last, activeFluidTicks, fluidNetworks: w.fluidNetworks().length } : {}),
        ...(phaseAt ? {
          daytime,
          phase: [day.phases[0], day.phases.at(-1)],
          night: [Math.min(...day.nights), Math.max(...day.nights)],
          sunIntensity: [Math.min(...day.intensities), Math.max(...day.intensities)],
          meanWorkLights: day.lights / frames.length,
          working: w.sorted().filter((b) => b.job).length,
        } : {}),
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
