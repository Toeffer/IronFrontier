import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { basinSurface, buildable, fluid, footprintBuildable, ground, waterCell, waterSurface } from '../../src/core/terrain-access'
import {
  fordLine,
  FORD_DEPTH,
  isFordCell,
  isWaterCell,
  lakeCentre,
  lakeLevel,
  RIVER_HALF,
  RIVER_MOUTH,
  RIVER_SOURCE,
  riverCenter,
  riverLevel,
  waterAt,
  WORLD_GENERATOR_VERSION,
  worldSpawnCell,
} from '../../src/core/world-terrain'
import { oreFields } from '../../src/core/world-deposits'
import { createWorldSpec, LEGACY_WORLD } from '../../src/core/world-spec'
import { add, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { Controller } from '../../src/player/controller'
import { ShoreView } from '../../src/rendering/landscape'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 D00: deterministischer Gewässerverlauf des Generators 'world' — Fluss von West nach Ost mit Talprofil und
// Uferböschung, ein runder See mit festem Spiegel, eine trockene Furt. V0.10 D01: Wasserzellen nur für Pumpen,
// Ufer bebaubar, Wasserentnahme mit Verbraucher. V0.10 D02: Wasser sperrt den Fußweg, die Furt trägt über den Fluss,
// Wasserflächen entstehen abschnittsweise.
const worldSpec = (seed: number, width = 512, depth = 512) =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const centre = (i: number) => (i + 0.5) * 4
type Spec = ReturnType<typeof worldSpec>

function firstWaterInColumn(spec: Spec, x: number) {
  for (let z = 0; z < spec.depth; z++) if (isWaterCell(spec, x, z)) return { x, z }
  return null
}

// 4-Nachbarschaft der Wasserzellen ab einer Startzelle (Zellschlüssel z * width + x).
function flood(spec: Spec, start: { x: number; z: number }) {
  const seen = new Set<number>(),
    queue = [start.z * spec.width + start.x]
  seen.add(queue[0])
  while (queue.length) {
    const key = queue.pop()!,
      x = key % spec.width,
      z = Math.floor(key / spec.width)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx,
        nz = z + dz
      if (nx < 0 || nz < 0 || nx >= spec.width || nz >= spec.depth) continue
      const nk = nz * spec.width + nx
      if (seen.has(nk) || !isWaterCell(spec, nx, nz)) continue
      seen.add(nk)
      queue.push(nk)
    }
  }
  return seen
}

// Begehbare Zellen (in der Karte, kein Wasser außer der flachen Furt) ab einer Startzelle — dieselbe Regel wie der
// Regler (D02).
function walkable(spec: Spec, start: { x: number; z: number }) {
  const seen = new Set<number>(),
    queue = [start.z * spec.width + start.x]
  seen.add(queue[0])
  while (queue.length) {
    const key = queue.pop()!,
      x = key % spec.width,
      z = Math.floor(key / spec.width)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx,
        nz = z + dz
      if (nx < 0 || nz < 0 || nx >= spec.width || nz >= spec.depth) continue
      const nk = nz * spec.width + nx
      if (seen.has(nk) || (isWaterCell(spec, nx, nz) && !isFordCell(spec, nx, nz))) continue
      seen.add(nk)
      queue.push(nk)
    }
  }
  return seen
}

it('D00: Fluss und See sind je Seed fest, zusammenhängend, mit fallendem Spiegel und festem Seepegel', () => {
  for (const seed of [1, 7, 9146, 1234567]) {
    const spec = worldSpec(seed)
    // Fluss: verbundener Verlauf von der Westkante bis zur Ostkante.
    const start = firstWaterInColumn(spec, 0),
      goal = firstWaterInColumn(spec, spec.width - 1)
    expect(start, `Westkante ${seed}`).not.toBeNull()
    expect(goal, `Ostkante ${seed}`).not.toBeNull()
    expect(flood(spec, start!).has(goal!.z * spec.width + goal!.x), `Fluss verbunden ${seed}`).toBe(true)
    // See: zusammenhängend, jede Seezelle auf demselben festen Spiegel.
    const lake = lakeCentre(spec),
      lakeCell = { x: Math.floor(lake.x / 4), z: Math.floor(lake.z / 4) }
    expect(isWaterCell(spec, lakeCell.x, lakeCell.z), `Seemitte ${seed}`).toBe(true)
    const lakeReach = flood(spec, lakeCell)
    expect(lakeReach.size, `Seegröße ${seed}`).toBeGreaterThan(40)
    for (const key of lakeReach) {
      const x = key % spec.width,
        z = Math.floor(key / spec.width)
      expect(waterAt(spec, centre(x), centre(z))).toBe(lakeLevel(spec))
    }
    // Kein bergauf fließendes Wasser: der Flussspiegel fällt in Flussrichtung (+x) monoton.
    for (let x = 0; x < spec.width * 4; x += 37) expect(riverLevel(spec, x + 37)).toBeLessThanOrEqual(riverLevel(spec, x))
    expect(riverLevel(spec, 0)).toBeCloseTo(RIVER_SOURCE, 12)
    expect(riverLevel(spec, spec.width * 4)).toBeCloseTo(RIVER_MOUTH, 12)
    // Im Fluss liegt der Spiegel an x; das Bett darunter liegt tiefer.
    const river = firstWaterInColumn(spec, spec.width - 1)!
    expect(waterAt(spec, centre(river.x), centre(river.z))).toBeCloseTo(riverLevel(spec, centre(river.x)), 9)
    expect(ground(spec, centre(river.x), centre(river.z))).toBeLessThan(riverLevel(spec, centre(river.x)))
    // Der See liegt abseits des Flusses (eigener Spiegel).
    expect(Math.abs(lake.z - riverCenter(spec, lake.x))).toBeGreaterThan(RIVER_HALF + 60)
  }
})

it('Paketprüfung D: neben Wasserzellen liegt kein trockener Graben unter dem Spiegel', () => {
  // Vorher: Wasser nur bis 7 m von der Flussmitte, das Gelände blieb bis ≈ 17 m bis zu 1,2 m unter dem Spiegel trocken.
  for (const spec of [worldSpec(7), worldSpec(1234567, 128, 96)]) {
    let worst = 0
    for (let cx = 0; cx < spec.width; cx += 3)
      for (let cz = 0; cz < spec.depth; cz++) {
        if (isWaterCell(spec, cx, cz)) continue
        for (const [x, z] of [[cx, cz], [cx + 1, cz], [cx, cz + 1], [cx + 1, cz + 1], [cx + 0.5, cz + 0.5]]) {
          const level = basinSurface(spec, x * 4, z * 4)
          if (level !== null) worst = Math.max(worst, level - ground(spec, x * 4, z * 4))
        }
      }
    // Nur Ecken von Uferzellen tauchen ein, und die Wasserfläche deckt diese Zellen mit ab (ShoreView).
    expect(worst, `${spec.width}x${spec.depth}`).toBeLessThan(0.7)
  }
})

it('D00: Abfragen sind unabhängig von der Reihenfolge, auch an Abschnittskanten und Kartenrändern', () => {
  const spec = worldSpec(7)
  const pts: { x: number; z: number }[] = []
  // Zellen entlang der Abschnittskanten x = 32 und z = 32, an den Kartenrändern und in der Flussmitte.
  for (let i = 0; i < 64; i++)
    for (const [x, z] of [[32 + (i % 3) - 1, i * 8], [i * 8, 32 + (i % 3) - 1], [0, i * 8], [spec.width - 1, i * 8]])
      pts.push({ x, z })
  for (let cx = 0; cx < spec.width; cx += 16) pts.push({ x: cx, z: Math.floor(riverCenter(spec, centre(cx)) / 4) })
  const query = ({ x, z }: { x: number; z: number }) => [
    isWaterCell(spec, x, z),
    fluid(spec, x, z),
    Math.round(ground(spec, centre(x), centre(z)) * 1e6) / 1e6,
    waterAt(spec, centre(x), centre(z)),
  ]
  const forward = pts.map(query),
    backward = [...pts].reverse().map(query).reverse()
  expect(backward).toEqual(forward)
  // Außerhalb der Karte gibt es keine Wasserzellen und keine Flüssigkeit.
  expect(isWaterCell(spec, -1, 10)).toBe(false)
  expect(isWaterCell(spec, spec.width, 10)).toBe(false)
  expect(fluid(spec, spec.width + 5, 10)).toBeNull()
  // Die Abfrage kostet nur feste Rechenschritte (keine Kartensuche): 20.000 Zellen in klar unter einer Sekunde.
  const t = performance.now()
  let wet = 0
  for (let i = 0; i < 20000; i++) if (isWaterCell(spec, (i * 7) % spec.width, (150 + i) % spec.depth)) wet++
  expect(performance.now() - t).toBeLessThan(1500)
  expect(wet).toBeGreaterThan(0)
})

it('D01: Wasserzellen nur für die Wasserpumpe; normaler Bau im Wasser und Pumpe auf Land werden abgewiesen', () => {
  const spec = worldSpec(7)
  const w = new SessionWorld(true, 'industrial', spec)
  w.researched = [...implemented]
  // Eine Wasserzelle und eine Uferzelle (Land neben Wasser) suchen.
  let wet: { x: number; z: number } | null = null,
    shore: { x: number; z: number } | null = null
  for (let x = 20; x < 300 && !shore; x++)
    for (let z = 100; z < 260 && !shore; z++) {
      if (fluid(spec, x, z) !== 'water') continue
      if (!wet) wet = { x, z }
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const)
        if (fluid(spec, x + dx, z + dz) === null && buildable(spec, x + dx, z + dz)) shore = { x: x + dx, z: z + dz }
    }
  expect(wet, 'Wasserzelle').not.toBeNull()
  expect(shore, 'Uferzelle').not.toBeNull()
  expect(waterCell(spec, wet!.x, wet!.z)).toBe(true)
  expect(waterCell(spec, shore!.x, shore!.z)).toBe(false)
  const aim = (x: number, z: number) => ({ x, z, range: 3, px: -1000, pz: -1000 })
  const place = (kind: Kind, at: { x: number; z: number }) => {
    add(w.inventory, w.buildCost(kind, at))
    const p = { kind, x: at.x, z: at.z, rotation: 0, left: false },
      r = w.place(p, aim(at.x, at.z))
    w.inventory = {}
    return r
  }
  // Normaler Bau im Wasser: abgewiesen; Pumpe auf Land: abgewiesen.
  expect(w.check({ kind: 'storage', x: wet!.x, z: wet!.z, rotation: 0, left: false }, aim(wet!.x, wet!.z))).toBe('ore')
  expect(place('storage', wet!)).toBe('ore')
  expect(place('water_pump', shore!)).toBe('ore')
  // Pumpe auf der Wasserzelle: erlaubt und gebaut.
  expect(place('water_pump', wet!)).toBe('ok')
  expect(w.at(wet!.x, wet!.z)?.kind).toBe('water_pump')
  // Ufer: Land neben Wasser bleibt bebaubar (Böschung über das Fundament aus C02).
  expect(place('storage', shore!)).toBe('ok')
  // Bestand und Testgitter behalten ihre Öl- und Wasserstellen.
  expect(fluid(LEGACY_WORLD, 73, 36)).toBe('water')
  expect(fluid(LEGACY_WORLD, 79, 22)).toBe('crude_oil')
  const flat = createWorldSpec({ width: 512, depth: 512, seed: 7, generator: 'testflat', generatorVersion: 1, layout: 'testgrid' })
  expect(fluid(flat, 10, 500)).toBe('water')
  expect(waterSurface(flat, centre(10), centre(500))).toBeNull()
  // Die Testwassertümpel im Südwesten gehören nicht mehr zum Generator 'world'.
  expect(fluid(spec, 10, 500)).toBeNull()
})


it('D01: eine Wasserpumpe auf dem Fluss fördert Wasser zu einem Verbraucher', () => {
  const spec = worldSpec(7)
  const w = new SessionWorld(false, 'legacy', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  // Wasserzelle suchen, deren Nachbarn in +z Land und flach genug für Rohr und Tank sind: der Pumpenausgang zeigt
  // bei Drehung 0 nach +z (D-17).
  let spot: { x: number; z: number } | null = null
  for (let x = 20; x < 300 && !spot; x++)
    for (let z = 150; z < 260 && !spot; z++)
      if (
        fluid(spec, x, z) === 'water' &&
        fluid(spec, x, z + 1) === null &&
        fluid(spec, x, z + 2) === null &&
        buildable(spec, x, z + 2) &&
        footprintBuildable(spec, [{ x, z: z + 1 }, { x, z: z + 2 }])
      )
        spot = { x, z }
  expect(spot, 'Flusszelle mit Land im Norden').not.toBeNull()
  const put = (kind: Kind, x: number, z: number, rotation = 0) => {
    add(w.inventory, w.buildCost(kind, { x, z }))
    expect(w.place({ kind, x, z, rotation, left: false }, { x, z, range: 3, px: -1000, pz: -1000 }), kind).toBe('ok')
    w.inventory = {}
    return w.at(x, z)!
  }
  const pump = put('water_pump', spot!.x, spot!.z)
  put('pipe', spot!.x, spot!.z + 1)
  const tank = put('tank', spot!.x, spot!.z + 2)
  // Generator im Umkreis versorgt die Pumpe (Bestandsregel: Radiusnetz ohne Kabel).
  let gen: { x: number; z: number } | null = null
  for (let dx = -3; dx <= 3 && !gen; dx++)
    for (let dz = -3; dz <= 3 && !gen; dz++) {
      const x = spot!.x + dx,
        z = spot!.z + 3 + dz
      if (!buildable(spec, x, z) || fluid(spec, x, z) !== null || w.at(x, z)) continue
      add(w.inventory, w.buildCost('generator', { x, z }))
      if (w.place({ kind: 'generator', x, z, rotation: 0, left: false }, { x, z, range: 3, px: -1000, pz: -1000 }) === 'ok') gen = { x, z }
      w.inventory = {}
    }
  expect(gen, 'Generatorplatz').not.toBeNull()
  for (let i = 0; i < 120; i++) w.step()
  expect(w.powered(pump)).toBe(true)
  // Wasser fließt zum Verbraucher (Tank) im selben Rohrnetz; der Pumpenpuffer kann zwischen zwei Ticks leer sein.
  expect((pump.fluid!.water ?? 0) + (tank.fluid!.water ?? 0)).toBeGreaterThan(0)
  expect(tank.fluid!.water ?? 0).toBeGreaterThan(0)
  // Die alte Wasserstelle bleibt erhalten: dieselbe Regel gilt für Bestandswasserzellen.
  expect(fluid(LEGACY_WORLD, 73, 36)).toBe('water')
})


it('D02: Wege vom Start zu Wasser, Rohstoff und Übergang sind für mehrere Seeds frei (Furt sichert die Querung)', () => {
  // Paketprüfung D: dazu ein Engpass — auf 128 × 96 ragt der See in den Furtstreifen; dort bleibt er gesperrt.
  for (const spec of [worldSpec(1), worldSpec(7), worldSpec(9146), worldSpec(1234567), worldSpec(7, 128, 96)]) {
    const seed = `${spec.seed} ${spec.width}x${spec.depth}`
    // Furt: der Streifen quer zum Fluss gehört zum Fluss (Verlauf bleibt zusammenhängend), ist aber nur flach:
    // Wassertiefe höchstens FORD_DEPTH, außerhalb der Furt tiefer.
    const ford = fordLine(spec),
      fx = Math.floor(ford.x / 4),
      fz = Math.floor(ford.z / 4)
    expect(Math.abs(centre(fx) - ford.x)).toBeLessThanOrEqual(2)
    let fordWet = 0
    for (let z = fz - 6; z <= fz + 6; z++) {
      if (!isWaterCell(spec, fx, z)) continue
      fordWet++
      expect(isFordCell(spec, fx, z), `Furtzelle ${seed} ${fx},${z}`).toBe(true)
      const depth = riverLevel(spec, centre(fx)) - ground(spec, centre(fx), centre(z))
      expect(depth, `Furttiefe ${seed} ${fx},${z}`).toBeGreaterThan(0)
      expect(depth, `Furttiefe ${seed} ${fx},${z}`).toBeLessThanOrEqual(FORD_DEPTH + 0.2)
    }
    expect(fordWet, `Furtzellen ${seed}`).toBeGreaterThanOrEqual(2)
    const river = { x: 0, z: Math.floor(riverCenter(spec, centre(0)) / 4) }
    expect(isWaterCell(spec, river.x, river.z), `Flussmitte ${seed}`).toBe(true)
    expect(riverLevel(spec, centre(river.x)) - ground(spec, centre(river.x), centre(river.z)), `Flusstiefe ${seed}`).toBeGreaterThan(0.8)
    // Erreichbarkeit ab Startzelle über begehbare Zellen (dieselbe Regel wie der Regler).
    const reached = walkable(spec, worldSpawnCell(spec))
    // Weg zum Wasser: eine erreichbare Uferzelle grenzt an eine Wasserzelle.
    let shore = false
    for (const key of reached) {
      const x = key % spec.width,
        z = Math.floor(key / spec.width)
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => isWaterCell(spec, x + dx, z + dz))) {
        shore = true
        break
      }
    }
    expect(shore, `Weg zum Wasser ${seed}`).toBe(true)
    // Weg zum Rohstoff: ein Eisenfeld des Generators (Startversorgung E02) ist zu Fuß erreichbar.
    const iron = oreFields(spec).find((f) => f.item === 'iron_ore')
    expect(iron, `Eisenfeld ${seed}`).toBeDefined()
    expect(reached.has(iron!.z * spec.width + iron!.x), `Eisenfeld erreichbar ${seed}`).toBe(true)
    // Übergang: beide Flussufer sind zu Fuß erreichbar — die Furt trägt über den Fluss.
    let south = false,
      north = false
    for (const key of reached) {
      const x = key % spec.width,
        z = centre(Math.floor(key / spec.width)),
        c = riverCenter(spec, centre(x))
      if (z < c - 40) south = true
      if (z > c + 40) north = true
    }
    // Kein Seefeld gilt als Furt, auch wo der See in den Furtstreifen ragt.
    const lake = lakeCentre(spec)
    for (let x = fx - 3; x <= fx + 3; x++)
      for (let z = 0; z < spec.depth; z++)
        if (isWaterCell(spec, x, z) && Math.hypot(centre(x) - lake.x, centre(z) - lake.z) <= 52)
          expect(isFordCell(spec, x, z), `See im Furtstreifen ${seed} ${x},${z}`).toBe(false)
    expect(south, `Südufer ${seed}`).toBe(true)
    expect(north, `Nordufer ${seed}`).toBe(true)
    // Auf der Furt steht das Wasser FORD_DEPTH über der Schwelle (durchwatbar, nicht trocken).
    expect(ground(spec, ford.x, ford.z)).toBeCloseTo(riverLevel(spec, ford.x) - FORD_DEPTH, 1)
    expect(waterSurface(spec, ford.x, ford.z)).not.toBeNull()
  }
})


it('D02: der Spieler läuft bis zur Uferkante, wird vom Wasser gestoppt und trägt die Furt über den Fluss', () => {
  const spec = worldSpec(7)
  const scene = new Scene(new NullEngine())
  const camera = new FreeCamera('Ego', new Vector3(0, 2, 0), scene)
  const player = new Controller(camera, [], () => false, () => null, () => false, spec)
  const place = (x: number, z: number) => {
    const px = centre(x),
      pz = centre(z)
    camera.position.set(px, ground(spec, px, pz) + 1.75, pz)
    camera.rotation.set(0, 0, 0) // Blick nach +z (Norden)
    player.reset()
    player.keys = new Set(['KeyW'])
  }
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += 16) player.move(16)
  }
  // Uferkante: an einer Flussstelle abseits der Furt eine Landzelle südlich des Wassers suchen.
  const ford = fordLine(spec),
    fx = Math.floor(ford.x / 4)
  let bank: { x: number; z: number } | null = null
  for (let x = fx + 12; x < fx + 90 && !bank; x++) {
    let waterZ = -1
    for (let z = 100; z < 260; z++)
      if (isWaterCell(spec, x, z)) {
        waterZ = z
        break
      }
    if (waterZ > 0 && !isWaterCell(spec, x, waterZ - 1) && !isWaterCell(spec, x, waterZ - 2)) bank = { x, z: waterZ - 2 }
  }
  expect(bank, 'Uferstelle').not.toBeNull()
  place(bank!.x, bank!.z)
  const startZ = camera.position.z
  run(4000)
  // Die Figur ist gelaufen und am Ufer stehen geblieben: die nächste Zelle ist Wasser, die Position davor.
  expect(camera.position.z, 'am Ufer angekommen').toBeGreaterThan(startZ + 2)
  const cellZ = Math.floor(camera.position.z / 4)
  expect(isWaterCell(spec, bank!.x, cellZ), 'nicht im Wasser').toBe(false)
  expect(isWaterCell(spec, bank!.x, cellZ + 1) || isWaterCell(spec, bank!.x, cellZ), 'Wasser in Reichweite').toBe(true)
  expect(camera.position.z).toBeLessThan((cellZ + 1) * 4 + 0.01)
  const stopped = camera.position.z
  run(2000)
  expect(camera.position.z, 'bleibt am Ufer').toBe(stopped)
  // Furt: von südlich des Flusses gerade nach Norden über die trockene Schwelle auf die andere Seite.
  const fz = Math.floor(ford.z / 4)
  place(fx, fz - 8)
  run(16000)
  expect(Math.floor(camera.position.z / 4), 'über die Furt').toBeGreaterThan(fz + 5)
  expect(isWaterCell(spec, fx, Math.floor(camera.position.z / 4))).toBe(false)
  scene.dispose()
})


it('D02: Wasserflächen entstehen abschnittsweise nur für das neue Gelände', () => {
  const spec = worldSpec(7)
  const scene = new Scene(new NullEngine())
  // Eine Flussstelle suchen und die Kamera dorthin stellen.
  let at: { x: number; z: number } | null = null
  for (let x = 80; x < 140 && !at; x++)
    for (let z = 100; z < 260 && !at; z++) if (isWaterCell(spec, x, z)) at = { x, z }
  expect(at).not.toBeNull()
  const view = new ShoreView(scene)
  const camera = { position: { x: centre(at!.x), z: centre(at!.z) }, maxZ: 60 }
  expect(view.update(spec, camera)).toBe(true)
  expect(view.created).toBeGreaterThan(0)
  const mesh = view.mesh(view.activeKeys[0])!
  expect(mesh.name).toMatch(/^Wasserfläche \d+,\d+$/)
  expect(mesh.metadata).toEqual({ water: true, section: view.activeKeys[0] })
  // Alle Scheitelpunkte liegen auf dem Flussspiegel, die Normalen zeigen nach oben.
  const pos = Array.from(mesh.getVerticesData('position') ?? []),
    nrm = Array.from(mesh.getVerticesData('normal') ?? [])
  expect(pos.length).toBeGreaterThan(0)
  for (let i = 0; i < pos.length; i += 3) {
    // Ecken am Beckenrand übernehmen den Spiegel ihrer Zelle; alle anderen liegen auf dem Spiegel ihres Beckens.
    const level = basinSurface(spec, pos[i] as number, pos[i + 2] as number)
    if (level !== null) expect(Math.abs((pos[i + 1] as number) - level), 'Spiegel').toBeLessThan(0.02)
  }
  for (let i = 1; i < nrm.length; i += 3) expect(nrm[i]).toBeGreaterThan(0.99)
  // Verlassen entsorgt; Bestand und Testgitter bauen nichts.
  view.dispose()
  expect(view.activeKeys).toHaveLength(0)
  expect(view.disposed).toBe(view.created)
  const flat = createWorldSpec({ width: 64, depth: 64, seed: 1, generator: 'testflat', generatorVersion: 1, layout: 'testgrid' })
  for (const other of [LEGACY_WORLD, flat]) {
    const v = new ShoreView(scene)
    expect(v.update(other, camera)).toBe(false)
    expect(v.created).toBe(0)
    v.dispose()
  }
  scene.dispose()
})

