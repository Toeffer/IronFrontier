import { expect, it } from 'vitest'
import { add, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { cellOwner } from '../../src/rendering/sections'
import { changeGridLink } from '../../src/simulation/grid-links'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'
import { CAMERA, firstDifference, run, stateOf, twin, TWIN } from './twin'

// V0.10 B08: Ausfälle über Abschnittsgrenzen. Getrennte und wieder angeschlossene Überlandleitung, ein blockierter
// und später freier Ausgang, zwei Siedlungen in verschiedenen Abschnitten — verglichen mit der Referenz, auch
// während des Ausfalls und nach einem Neustart (encode/decode). Keine doppelte Lieferung, kein Phantomstrom,
// keine verlorene Reservierung.

it('B08: getrennte Leitung liefert keinen Phantomstrom, wieder angeschlossen produziert der Norden weiter, Neustart gleich', { timeout: 120000 }, () => {
  const reference = twin(),
    outage = twin(),
    a = Math.min(outage.link.home, outage.link.north)
  // Beide bis in die Fahrt des LKW bringen (Abfahrt um Tick 2.600, 100 Platten geladen).
  run(reference.w, 6000)
  run(outage.w, 6000)
  expect(firstDifference(outage.w.tick, stateOf(reference.w), stateOf(outage.w))).toBeNull()
  const referenceIngots = reference.w.produced.copper_ingot ?? 0,
    outageIngots = outage.w.produced.copper_ingot ?? 0
  expect(outageIngots).toBeGreaterThan(0)
  expect(outage.w.linkFlow.get(outage.link.home)).toBe(140)
  // Leitung trennen: kein Strom im Norden (kein Phantomstrom), dort ruht die Produktion.
  expect(changeGridLink(outage.w, a, 'disable')).toBe('ok')
  let phantom = 0
  run(outage.w, 2000, () => {
    phantom += outage.w.linkFlow.get(outage.link.home) ?? 0
  })
  expect(phantom).toBe(0)
  expect(outage.w.powered(outage.north.miner)).toBe(false)
  expect(outage.w.produced.copper_ingot ?? 0).toBe(outageIngots)
  // Die Referenz läuft weiter: versorgt, mit deutlich mehr Barren als im Ausfall.
  run(reference.w, 2000)
  expect(reference.w.produced.copper_ingot ?? 0).toBeGreaterThan(referenceIngots + 50)
  expect(reference.w.linkFlow.get(reference.link.home)).toBe(140)
  // Ausfall während der Fahrt gespeichert und neu geladen (echter Spielstand, Schema 26): gleicher Zustand.
  const saved = encode(outage.w, CAMERA),
    restarted = decode(saved).world
  expect(restarted.spec).toEqual(TWIN)
  expect(firstDifference(restarted.tick, stateOf(outage.w), stateOf(restarted))).toBeNull()
  // Wieder anschließen (gleicher Befehl in beiden Welten): Strom fließt erneut, der Norden produziert wieder;
  // der Neustart bleibt deckungsgleich.
  expect(changeGridLink(outage.w, a, 'enable')).toBe('ok')
  expect(changeGridLink(restarted, a, 'enable')).toBe('ok')
  const beforeReconnect = outage.w.produced.copper_ingot ?? 0
  run(outage.w, 1200)
  run(restarted, 1200)
  expect(outage.w.linkFlow.get(outage.link.home)).toBe(140)
  expect(outage.w.powered(outage.north.miner)).toBe(true)
  expect(outage.w.produced.copper_ingot ?? 0).toBeGreaterThan(beforeReconnect + 10)
  expect(firstDifference(outage.w.tick, stateOf(outage.w), stateOf(restarted))).toBeNull()
  // Bis zur Entladung weiterlaufen: keine doppelte Lieferung — genau einmal 100 Eisenplatten im Nord-Depot.
  run(outage.w, 1000)
  run(restarted, 1000)
  expect(firstDifference(outage.w.tick, stateOf(outage.w), stateOf(restarted))).toBeNull()
  expect(outage.w.orders).toHaveLength(0)
  expect(outage.north.depot.input.iron_plate ?? 0).toBe(100)
})

it('B08: ein blockierter Ausgang hält die Linie an, ein freier bringt sie zurück; Reservierung geht nicht verloren', { timeout: 60000 }, () => {
  const { w } = twin()
  // Bis zur Abfahrt des LKW laufen lassen: sobald ein Auftrag offen ist, lädt er (Reservierung wird zu Fracht).
  let guard = 0
  while (!w.orders.length && guard++ < 8000) w.step()
  const loading = w.orders[0]
  expect(loading).toBeDefined()
  const plates = w.produced.iron_plate ?? 0
  expect(plates).toBeGreaterThan(0)
  // Reservierung und Fracht zusammen ergeben die Ladung (100 Platten).
  const carried = () => (loading.reservation.iron_plate ?? 0) + (loading.cargo?.iron_plate ?? 0)
  expect(carried()).toBe(100)
  // Ausgang blockieren: das Band (14, 10) hinter dem Konstruktor abreißen.
  const belt = w.at(14, 10)!
  expect(belt.kind).toBe('belt')
  expect(w.demolish(belt.id, 12)).toBe('ok')
  w.inventory = {}
  // Der Konstruktor füllt noch seinen Ausgangspuffer und steht dann: keine neuen Platten mehr.
  run(w, 2000)
  const stalled = w.produced.iron_plate ?? 0
  expect(stalled).toBeGreaterThanOrEqual(plates)
  run(w, 600)
  expect(w.produced.iron_plate ?? 0).toBe(stalled)
  // Die Ladung bleibt vollständig: aus Reservierung wird Fracht, nichts geht verloren.
  expect(carried()).toBe(100)
  // Ausgang wieder frei: Band neu bauen (reguläre Bauprüfung), die Linie läuft wieder an.
  add(w.inventory, w.buildCost('belt'))
  expect(w.place({ kind: 'belt', x: 14, z: 10, rotation: 1, left: false }, { x: 14, z: 10, range: 1, px: -1000, pz: -1000 })).toBe('ok')
  w.inventory = {}
  run(w, 900)
  expect(w.produced.iron_plate ?? 0).toBeGreaterThan(stalled)
  expect(carried()).toBe(100)
})

function put(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0): Building {
  add(w.inventory, w.buildCost(kind))
  expect(w.place({ kind, x, z, rotation, left: false }, { x, z, range: 1, px: -1000, pz: -1000 }), `${kind} ${x},${z}`).toBe('ok')
  const b = w.at(x, z)!
  w.inventory = {}
  return b
}
function wire(w: SessionWorld, pole: Building, b: Building) {
  add(w.inventory, { copper_wire: w.wireCost(pole.id, b.id) })
  expect(w.connect(pole.id, b.id, 1), `${pole.kind}→${b.kind}`).toBe('ok')
  w.inventory = {}
}
function inArea(w: SessionWorld, pole: Building, kind: Kind): Building {
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const x = pole.x + dx,
        z = pole.z + dz
      add(w.inventory, w.buildCost(kind))
      if (w.place({ kind, x, z, rotation: 0, left: false }, { x, z, range: 1, px: -1000, pz: -1000 }) === 'ok') {
        w.inventory = {}
        return w.at(x, z)!
      }
      w.inventory = {}
    }
  throw new Error(kind + ' has no free cell in the area of ' + pole.id)
}
// Ein Lager mit Mast, Kohlegenerator, Versorgungshub und Wohnmodul; im Industrieaufbau hängt alles am Mast.
function camp(w: SessionWorld, x: number, z: number) {
  const pole = put(w, 'power_pole', x, z),
    gen = inArea(w, pole, 'coal_generator'),
    hub = inArea(w, pole, 'supply_hub'),
    housing = inArea(w, pole, 'housing_module')
  for (const b of [gen, hub, housing]) wire(w, pole, b)
  return { pole, gen, hub }
}
function supplyRun(w: SessionWorld, ticks: number) {
  for (let t = 0; t < ticks; t++) {
    if (t % 600 === 0)
      for (const b of w.buildings.values())
        if (b.kind === 'supply_hub') {
          b.input.food = 400
          b.input.consumer_goods = 400
          b.fluid = { potable_water: 200000 }
        }
    for (const b of w.buildings.values()) if (b.kind === 'coal_generator') b.input.coal = 30
    w.step()
  }
}

it('B08: zwei Siedlungen in verschiedenen Abschnitten versorgen sich über 12.000 Ticks voll', { timeout: 120000 }, () => {
  const w = new SessionWorld(true, 'industrial', TWIN)
  w.researched = [...implemented]
  w.guide.enabled = false
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  const east = camp(w, 300, 100),
    north = camp(w, 100, 400)
  expect(w.settlements.map((s) => s.region)).toEqual(['east', 'north'])
  // Die beiden Hubs liegen in verschiedenen Renderabschnitten des 32er-Rasters.
  const se = cellOwner(w.spec, east.hub.x, east.hub.z),
    sn = cellOwner(w.spec, north.hub.x, north.hub.z)
  expect(se).not.toBeNull()
  expect(sn).not.toBeNull()
  expect(se).not.toBe(sn)
  supplyRun(w, 12000)
  for (const region of ['east', 'north'] as const)
    expect(w.settlements.find((s) => s.region === region)!.last, region).toEqual({
      food: 100,
      potable_water: 100,
      consumer_goods: 100,
      power: 100,
    })
})

