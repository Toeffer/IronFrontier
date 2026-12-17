import { expect, it } from 'vitest'
import { portMarkers } from '../../src/rendering/ports'
import { catalog, items, kindMeta, kinds, type Kind } from '../../src/data/catalog'
import { fluidAt, ore } from '../../src/core/terrain'
import { pumpFluid } from '../../src/data/fluids'
import { Factory } from '../../src/simulation/production'
import { accepts, directions, outPorts } from '../../src/simulation/world'

// Each kind is placed at anchor (33, 33) in a fresh factory; markers are rotated like the model instance.
const anchor = 33
// Every item, so the V0.4 kinds are placeable too.
const stock = Object.fromEntries(items.map((item) => [item, 999]))

// Miners need ore and pumps their fluid under them, so they try those cells instead of the shared anchor.
function anchors(kind: Kind) {
  const mining = kind === 'miner' || kind === 'fuel_miner'
  if (!mining && !pumpFluid[kind]) return [[anchor, anchor]]
  const cells: number[][] = []
  for (let x = 0; x < 128 && cells.length < 50; x++)
    for (let z = 0; z < 128 && cells.length < 50; z++)
      if (mining ? ore(x, z) : fluidAt(x, z) === pumpFluid[kind]) cells.push([x, z])
  return cells
}

function check(kind: Kind, left: boolean, rotation: number) {
  let w: Factory | null = null,
    x = anchor,
    z = anchor
  for (const [cx, cz] of anchors(kind)) {
    const trial = new Factory()
    trial.inventory = { ...stock }
    if (trial.place(
      { kind, x: cx, z: cz, rotation, left },
      { x: cx, z: cz, range: 6, px: cx * 4 - 6, pz: cz * 4 + 2 },
    ) === 'ok') {
      w = trial
      x = cx
      z = cz
      break
    }
  }
  expect(w, `${kind} placed`).not.toBeNull()
  const b = w!.at(x, z)!
  const size = catalog[kind].size
  const centre = { x: x * 4 + size * 2, z: z * 4 + size * 2 }
  const theta = (rotation * Math.PI) / 2
  const markers = portMarkers(kind, left).map((m) => {
    const x = centre.x + m.x * Math.cos(theta) + m.z * Math.sin(theta)
    const z = centre.z - m.x * Math.sin(theta) + m.z * Math.cos(theta)
    const cell = { x: Math.floor(x / 4), z: Math.floor(z / 4) }
    const dir = (m.dir + rotation) % 4
    const [dx, dz] = directions[dir]
    // Offset from the centre of the marker's cell, measured along the facing direction.
    const along = (x - (cell.x * 4 + 2)) * dx + (z - (cell.z * 4 + 2)) * dz
    return { ...m, cell, dir, along }
  })
  const ports = outPorts(b)
  for (const m of markers.filter((m) => m.io === 'out')) {
    const port = ports.find((p) => p.x === m.cell.x && p.z === m.cell.z && p.dir === m.dir)
    expect(port, `${kind} out marker ${JSON.stringify(m)} matches a port`).toBeDefined()
    // Arrows and stubs sit in the outer half of their cell (1.5 to 1.6 m from the centre).
    expect(m.along, `${kind} out marker is at the outer edge`).toBeGreaterThan(1)
    expect(m.along, `${kind} out marker is at the outer edge`).toBeLessThanOrEqual(2)
  }
  for (const port of ports) {
    const found = markers.some(
      (m) => m.io === 'out' && m.cell.x === port.x && m.cell.z === port.z && m.dir === port.dir,
    )
    expect(found, `${kind} port ${port.x},${port.z},${port.dir} has a marker`).toBe(true)
  }
  for (const m of markers.filter((m) => m.io === 'in'))
    // An incoming flow is tested from the marker's outward side, as transfer() asks accepts().
    expect(accepts(b, m.cell.x, m.cell.z, m.dir), `${kind} in marker accepts`).toBe(true)
  return markers
}

it('prüft Ausgangs- und Eingangsmarker aller Gebäude in allen 4 Drehungen', () => {
  // D-73: deck, stairs and wall have no ports, and a deck occupies no cell.
  for (const kind of kinds.filter((k) => kindMeta[k].category !== 'Bauwerk'))
    for (const left of kind === 'curve' || kind === 'curve_mk2' ? [false, true] : [false])
      for (let rotation = 0; rotation < 4; rotation++) check(kind, left, rotation)
})

it('zeichnet bei Stromerzeugern, Forschungsstation und Strommast keine Marker, weil sie keinen Anschluss haben', () => {
  for (const kind of ['generator', 'coal_generator', 'research_lab', 'power_pole'] as const)
    for (let rotation = 0; rotation < 4; rotation++)
      expect(check(kind, false, rotation)).toEqual([])
})

it('zeichnet beim Lager keinen Marker: der Ausgang hängt am Zustand und nicht an der Geometrie', () => {
  // Known gap: an open storage outlet has a sim out port but the shared model draws no arrow.
  for (let rotation = 0; rotation < 4; rotation++) expect(check('storage', false, rotation)).toEqual([])
})

it('zeichnet die Kurven nur auf der Abbiegeseite', () => {
  expect(portMarkers('curve', false).map((m) => m.dir)).toEqual([1])
  expect(portMarkers('curve', true).map((m) => m.dir)).toEqual([3])
})
