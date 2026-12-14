import { readFileSync, writeFileSync } from 'node:fs'
import { arch, cpus, release, totalmem } from 'node:os'
import { expect, it } from 'vitest'
import { benchmarkWorld } from '../../src/app/benchmark'
import { spawn } from '../../src/core/terrain'
import { regionIds, regionOf } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { regionalEndpoints } from '../../src/simulation/regional'
import { settlementSpec } from '../../src/simulation/settlement'
import type { SessionWorld } from '../../src/simulation/objectives'

const fixture = new URL('../fixtures/saves/v22-230-supply-kits.json', import.meta.url)
const reportFile = new URL('../../docs/performance-v09-10-regions.json', import.meta.url)
const copies = 3
const warmupTicks = 1200
const measuredTicks = 3000
const sampleInterval = 60
const gameTickMs = 100

function scenario(raw: string) {
  const networks = Array.from({ length: copies }, () => decode(raw).world)
  const factory = benchmarkWorld(300)
  // Align minute boundaries and transfer phases across worlds before starting the timer.
  while (factory.tick < networks[0].tick) factory.step()
  return { networks, factory, worlds: [...networks, factory] }
}

function step(worlds: readonly SessionWorld[]) {
  for (const w of worlds) w.step()
}

function memory() {
  const { rss, heapUsed } = process.memoryUsage()
  return { rss, heapUsed }
}

function measure(worlds: readonly SessionWorld[], ticks: number) {
  const tickTimes = new Float64Array(ticks)
  const before = memory()
  const peak = { ...before }
  const cpuStart = process.cpuUsage()
  const start = performance.now()
  for (let tick = 0; tick < ticks; tick++) {
    const tickStart = performance.now()
    step(worlds)
    tickTimes[tick] = performance.now() - tickStart
    if ((tick + 1) % sampleInterval === 0) {
      const current = memory()
      peak.rss = Math.max(peak.rss, current.rss)
      peak.heapUsed = Math.max(peak.heapUsed, current.heapUsed)
    }
  }
  const wallMs = performance.now() - start
  const cpu = process.cpuUsage(cpuStart)
  const after = memory()
  tickTimes.sort()
  const cpuMs = (cpu.user + cpu.system) / 1000
  return {
    wallMs,
    tickWallMs: {
      median: tickTimes[Math.ceil(ticks * 0.5) - 1],
      p95: tickTimes[Math.ceil(ticks * 0.95) - 1],
      max: tickTimes[ticks - 1],
    },
    processCpuMs: { user: cpu.user / 1000, system: cpu.system / 1000, total: cpuMs, perTick: cpuMs / ticks },
    processBytes: { before, after, sampledPeak: peak },
  }
}

function workload(w: SessionWorld) {
  const buildings = w.sorted()
  return {
    regions: regionIds.map((region) => ({
      region,
      buildings: buildings.filter((b) => regionOf(b.x, b.z) === region).length,
    })).filter((region) => region.buildings > 0),
    buildings: buildings.length,
    roads: buildings.filter((b) => b.kind === 'road').length,
    beltCells: buildings.filter((b) => b.slots.length === 2).length,
    settlements: w.settlements.length,
    vehicles: w.vehicles.length,
    routes: w.routes.length,
    gridLinks: w.gridLinks.length,
  }
}

function freight(w: SessionWorld) {
  return w.routes.map((route) => route.log.reduce((sum, count) => sum + count, 0))
}

it('taktet zehn belegte Regionen detailliert mit Lieferungen, Strom und Produktion', { timeout: 60000 }, () => {
  const raw = readFileSync(fixture, 'utf8')
  const profile = process.env.IRON_FRONTIER_MEASURE_10_REGIONS === '1'
  if (profile) {
    const warmup = scenario(raw)
    for (let tick = 0; tick < warmupTicks; tick++) step(warmup.worlds)
  }

  const { networks, factory, worlds } = scenario(raw)
  const loads = worlds.map(workload)
  const totals = { regions: 0, buildings: 0, roads: 0, beltCells: 0, settlements: 0, vehicles: 0, routes: 0, gridLinks: 0 }
  for (const world of loads) {
    totals.regions += world.regions.length
    totals.buildings += world.buildings
    totals.roads += world.roads
    totals.beltCells += world.beltCells
    totals.settlements += world.settlements
    totals.vehicles += world.vehicles
    totals.routes += world.routes
    totals.gridLinks += world.gridLinks
  }
  expect(totals).toEqual({ regions: 10, buildings: 555, roads: 201, beltCells: 232, settlements: 6, vehicles: 6, routes: 6, gridLinks: 3 })
  for (const network of loads.slice(0, copies))
    expect(network.regions.map(({ region }) => region)).toEqual(regionIds)
  expect(loads[copies].regions).toEqual([{ region: 'home', buildings: 300 }])

  const startTick = networks[0].tick
  for (const w of worlds) expect(w.tick).toBe(startTick)
  const initialFreight = networks.map(freight)
  const initialFull = networks.map((w) => w.settlements.map((s) => s.full))
  const initialPlates = factory.produced.iron_plate ?? 0
  const initialWire = factory.produced.copper_wire ?? 0
  const ticks = profile ? measuredTicks : settlementSpec.minute
  const metrics = measure(worlds, ticks)

  const endTick = startTick + ticks
  for (const w of worlds) expect(w.tick).toBe(endTick)
  const expectedMinutes = Math.floor(endTick / settlementSpec.minute) - Math.floor(startTick / settlementSpec.minute)
  const reference = encode(networks[0], spawn)
  const networkActivity = networks.map((w, index) => {
    expect(encode(w, spawn)).toBe(reference)
    const delivered = freight(w)
    const routes = w.routes.map((route, routeIndex) => {
      const ends = regionalEndpoints(w, route)
      expect(ends?.from).toBe('home')
      expect(route.item).toBe('regional_supply_kit')
      const kitsDelivered = delivered[routeIndex] - initialFreight[index][routeIndex]
      expect(kitsDelivered).toBeGreaterThan(0)
      return { from: ends?.from, to: ends?.to, kitsDelivered }
    })
    expect(routes.map((route) => route.to)).toEqual(['east', 'north'])
    const settlements = w.settlements.map((s, settlementIndex) => {
      const fullMinutes = s.full - initialFull[index][settlementIndex]
      expect(fullMinutes).toBe(expectedMinutes)
      expect(s.last).toEqual({ power: 100, food: 100, potable_water: 100, consumer_goods: 100 })
      const kitsUnpacked = w.ledger.reduce((sum, entry) =>
        entry.id === s.hub ? sum + (entry.consumed.regional_supply_kit ?? 0) : sum, 0)
      expect(kitsUnpacked).toBeGreaterThan(0)
      return { region: s.region, fullMinutes, kitsUnpacked, finalQuotaPercent: s.last }
    })
    const link = w.gridLinks[0]
    const finalGridLinkMw = w.linkFlow.get(link.a)
    expect(finalGridLinkMw).toBe(2)
    return { routes, settlements, finalGridLinkMw }
  })
  const factoryActivity = {
    ironPlatesProduced: (factory.produced.iron_plate ?? 0) - initialPlates,
    copperWireProduced: (factory.produced.copper_wire ?? 0) - initialWire,
  }
  expect(factoryActivity.ironPlatesProduced).toBeGreaterThan(0)
  expect(factoryActivity.copperWireProduced).toBeGreaterThan(0)

  if (profile) {
    const processors = cpus()
    const report = {
      measuredAtUtc: new Date().toISOString(),
      hardware: {
        cpu: processors[0]?.model,
        logicalCores: processors.length,
        systemRamBytes: totalmem(),
        os: process.platform,
        osRelease: release(),
        arch: arch(),
        node: process.version,
      },
      scenario: {
        fixture: 'tests/fixtures/saves/v22-230-supply-kits.json',
        layout: 'Drei unabhängige Kopien mit je drei Regionen sowie benchmarkWorld(300) im Werk einer vierten Welt',
        totals,
        networks: networkActivity.map((activity, i) => ({ ...loads[i], activity })),
        factory: { ...loads[copies], activity: factoryActivity },
      },
      methodology: {
        warmupTicksOnSeparateState: warmupTicks,
        startTick,
        endTick,
        measuredTicks: ticks,
        simulatedSeconds: ticks * gameTickMs / 1000,
        gameTickMs,
        memorySampleEveryTicks: sampleInterval,
        scope: 'Vier SessionWorld.step-Aufrufe je Messtick im selben Vitest-Prozess, mit Uhr- und Speicherabfragen. Aufbau, Aufwärmen und Prüfen liegen außerhalb des Zeitfensters.',
        limitations: 'Unabhängige Welten ohne Kopplung zwischen den Kopien. Prozess-RSS und JavaScript-Heap enthalten die Vitest-Laufzeit. Stichproben können Speicherspitzen zwischen Abfragen verfehlen. Grafik, Browser und Oberfläche werden nicht geladen.',
      },
      ...metrics,
    }
    writeFileSync(reportFile, JSON.stringify(report, null, 2) + '\n')
  }
})
