import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { add, limits, type Bag, type Kind, type Tech } from '../../src/data/catalog'
import type { RulesProfile } from '../../src/data/industrial'
import { cargoLoad } from '../../src/data/materials'
import { techs } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { fieldGuide } from '../../src/simulation/field-guide'
import { abortOrder, addRoute, addVehicle, dispatch, stepFreight, vehicleCost } from '../../src/simulation/freight'
import { SessionWorld } from '../../src/simulation/objectives'
import { plan } from '../../src/simulation/planner'
import { regionalProduction } from '../../src/simulation/regional'
import { anchor } from '../../src/simulation/roads'
import { statistics } from '../../src/simulation/statistics'
import type { Building } from '../../src/simulation/world'

function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}

function place(w: SessionWorld, kind: Kind, x: number, z: number) {
  add(w.inventory, w.buildCost(kind))
  const result = w.place({ kind, x, z, left: false, rotation: 0 }, { x, z, px: x * 4 - 2, pz: z * 4, range: 3 })
  expect(result, kind).toBe('ok')
  return w.at(x, z)!
}

function production(profile: RulesProfile) {
  const w = new SessionWorld(true, profile)
  w.work.stage = 3
  const generator = place(w, 'generator', 26, 31)
  const mast = place(w, 'power_pole', 25, 33)
  const plate = place(w, 'constructor', 24, 34)
  const rod = place(w, 'constructor', 26, 34)
  expect(w.setRecipe(plate, 'make_plate')).toBe('ok')
  expect(w.setRecipe(rod, 'make_rod')).toBe('ok')
  add(w.inventory, { copper_wire: 20, biomass: 2, iron_ingot: 1 })
  expect(w.refuel(generator)).toBe('ok')
  for (const b of [generator, plate, rod]) expect(w.connect(mast.id, b.id, 3)).toBe('ok')
  plate.input.iron_ingot = profile === 'industrial' ? 1 : 2
  rod.input.iron_ingot = 1
  expect(w.craft('make_rod')).toBe('ok')
  run(w, 6)
  return { w, plate, rod }
}

it('fertigt in parallelen Welten nach ihrem Profil weiter und misst den profilabhängigen Durchsatz', () => {
  const legacy = production('legacy')
  const industrial = production('industrial')
  expect(Reflect.set(industrial.w, 'profile', 'legacy')).toBe(false)
  expect(Reflect.set(industrial.w, 'recipes', legacy.w.recipes)).toBe(false)
  for (const [{ w, plate, rod }, ingots, rods] of [[legacy, 2, 1], [industrial, 1, 5]] as const) {
    expect(plate.job?.consumed).toEqual({ iron_ingot: ingots })
    expect(rod.job?.remaining).toBeGreaterThan(0)
    expect(w.work.job?.id).toBe('make_rod')
    const raw = encode(w, spawn)
    const decoded = decode(raw).world
    expect(decoded.profile).toBe(w.profile)
    expect(JSON.parse(encode(decoded, spawn))).toEqual(JSON.parse(raw))
    for (const world of [w, decoded]) {
      run(world, 40)
      expect(world.inventory.iron_rod).toBe(rods)
      expect(world.buildings.get(plate.id)?.output.iron_plate).toBe(1)
      expect(world.buildings.get(rod.id)?.output.iron_rod).toBe(rods)
      expect(statistics(world, 600).recipes.find((row) => row.recipe === 'make_rod')).toMatchObject({
        target: rods * 30,
        actual: rods * 600 / (world.tick - world.ledgerStart!),
      })
    }
    expect(JSON.parse(encode(decoded, spawn))).toEqual(JSON.parse(encode(w, spawn)))

    const wrongVersion = JSON.parse(raw)
    wrongVersion.contentVersion = w.profile === 'industrial' ? 23 : 24
    // D-76: an industrial generator stores J, which exceeds the kJ range of the legacy rules first.
    expect(() => decode(JSON.stringify(wrongVersion))).toThrow(w.profile === 'industrial' ? 'Restenergie' : 'Reservierung')
  }
})

it('reserviert den gesamten Produktionsausstoß und plant Stückraten nach dem Profil', () => {
  const { w, rod } = production('industrial')
  const save = JSON.parse(encode(w, spawn))
  save.buildings.find((b: Building) => b.id === rod.id).output.iron_rod = limits.buffer - 4
  expect(() => decode(JSON.stringify(save))).toThrow('Reservierung')

  const legacy = new SessionWorld(true)
  for (const [world, oreForPlates, oreForRods] of [[legacy, 300, 150], [w, 150, 30]] as const) {
    expect(plan('iron_plate', 150, {}, world.recipes).raw[0]).toMatchObject({ item: 'iron_ore', perMin: oreForPlates })
    expect(regionalProduction(world, 'east', 'iron_rod', 150).inputs[0]).toMatchObject({ name: 'iron_ore', perMin: oreForRods })
  }
})

it('empfiehlt die Plattenfertigung, sobald das Profil genug Barren dafür hat', () => {
  for (const [profile, stage] of [['legacy', 'gather'], ['industrial', 'craft']] as const) {
    const w = new SessionWorld(true, profile)
    w.work.stage = 3
    w.flags.gathered = true
    w.guide.zoomed = true
    w.inventory = { iron_rod: 4, iron_ingot: 1 }
    expect(fieldGuide(w)?.stage).toBe(stage)
  }
})

const fixture = (name: string) => readFileSync(new URL('../fixtures/saves/' + name + '.json', import.meta.url), 'utf8')

it('erhält ältere Formate und weist unbekannte Versionspaare ab', () => {
  for (const [name, schemaVersion, contentVersion] of [
    ['v23-240-planetary-goal', 23, 22],
    ['v24-097-foundations-iron', 25, 23],
    ['v25-098-iron-hall', 25, 23],
    ['v25-099-rail-signals', 25, 23],
  ] as const) {
    const before = JSON.parse(fixture(name))
    const w = decode(JSON.stringify(before)).world
    expect(w.profile).toBe('legacy')
    const after = JSON.parse(encode(w, spawn))
    expect(after).toMatchObject({ schemaVersion, contentVersion, buildings: before.buildings, freight: before.freight })
    expect(after.planetaryGoal).toEqual(before.planetaryGoal)
  }
  const fresh = JSON.parse(encode(new SessionWorld(true, 'industrial'), spawn))
  expect(fresh).toMatchObject({ schemaVersion: 25, contentVersion: 24 })
  for (const versions of [
    { schemaVersion: 30 }, { schemaVersion: 24 }, { schemaVersion: 23 },
    { contentVersion: 25 }, { contentVersion: 22 }, { contentVersion: '24' },
  ]) expect(() => decode(JSON.stringify({ ...fresh, ...versions }))).toThrow(/[sS]chemaversion|Inhaltsversion/)
  // V0.10 A15 (D-82): Schema 26 verlangt einen Weltkopf; ohne ihn wird der Stand als „Weltbeschreibung“ abgelehnt.
  // V0.10 F03: Schema 27 (Lagerstätten-Abweichungen) trägt denselben Weltkopf und wird ohne ihn genauso abgelehnt.
  // V0.10 G04: Schema 28 (Erkundung) verlangt ihn ebenfalls; V0.10 G05: Schema 29 (Erkundungsfahrt) ebenso.
  expect(() => decode(JSON.stringify({ ...fresh, schemaVersion: 26 }))).toThrow('Weltbeschreibung')
  expect(() => decode(JSON.stringify({ ...fresh, schemaVersion: 27 }))).toThrow('Weltbeschreibung')
  expect(() => decode(JSON.stringify({ ...fresh, schemaVersion: 28 }))).toThrow('Weltbeschreibung')
  expect(() => decode(JSON.stringify({ ...fresh, schemaVersion: 29 }))).toThrow('Weltbeschreibung')
  expect(() => new SessionWorld(false, 'industrial')).toThrow('Klassik')
})

it('prüft deklarierte Inhaltsversionen vor der Migration und verlangt für Schema 23 Inhalt 22', () => {
  for (const name of ['v1-m7-running-factory', 'v2-020-follow-up']) {
    const raw = fixture(name)
    const early = JSON.parse(raw)
    expect(decode(raw).world.profile).toBe('legacy')
    expect(decode(JSON.stringify({ ...early, contentVersion: 1 })).world.profile).toBe('legacy')
    for (const contentVersion of [22, 24])
      expect(() => decode(JSON.stringify({ ...early, contentVersion }))).toThrow('Inhaltsversion')
  }
  const raw = encode(new SessionWorld(), spawn)
  const classic = JSON.parse(raw)
  expect(classic).toMatchObject({ schemaVersion: 23, contentVersion: 22 })
  expect(decode(raw).world.profile).toBe('legacy')
  for (const contentVersion of [1, 21])
    expect(() => decode(JSON.stringify({ ...classic, contentVersion }))).toThrow('Inhaltsversion')
})

it('stellt den planetaren Auftrag auch aus einem Spielstand mit 25/24 wieder her', () => {
  const fresh = new SessionWorld(true, 'industrial')
  const progress = JSON.parse(fixture('v23-240-planetary-goal'))
  const save = { ...progress, schemaVersion: 25, contentVersion: 24, work: fresh.work }
  const w = decode(JSON.stringify(save)).world
  expect(w.profile).toBe('industrial')
  expect(w.planetaryGoal).toEqual(progress.planetaryGoal)
  expect(JSON.parse(encode(w, spawn))).toMatchObject({ schemaVersion: 25, contentVersion: 24, planetaryGoal: progress.planetaryGoal })
})

function freightLine(profile: RulesProfile, wagons: number, stock: Bag) {
  const w = new SessionWorld(true, profile)
  function unlock(tech: Tech) {
    if (w.researched.includes(tech)) return
    for (const required of techs[tech].requires) unlock(required)
    w.researched.push(tech)
  }
  unlock(wagons ? 'rail_transport' : 'freight_vehicles')
  const kind = wagons ? 'rail_station' : 'freight_depot'
  const source = place(w, kind, 20, 20)
  const destination = place(w, kind, 29, 20)
  source.input = { battery_cell: 20, ...stock }
  const from = anchor(source), to = anchor(destination)
  for (let x = from.x; x <= to.x; x++) place(w, wagons ? 'rail_track' : 'road', x, from.z)
  add(w.inventory, vehicleCost(wagons))
  expect(addRoute(w, source.id, destination.id, 'steel_beam', null)).toBe('ok')
  const route = w.routes[0]
  expect(addVehicle(w, route.id, wagons)).toBe('ok')
  return { w, source, destination, route }
}

it.each([[0, 47, 69, 1], [1, 184, 271, 2]])(
  'wahrt Nutzlast, Teilfracht und Storno nach dem Laden für %i Waggons',
  (wagons, legacyLoad, industrialLoad, ports) => {
    const stock = { steel_beam: industrialLoad + 10 }
    const legacy = freightLine('legacy', wagons, stock)
    const industrial = freightLine('industrial', wagons, stock)
    for (const [{ w, source, destination, route }, pieces, kg] of [
      [legacy, legacyLoad, 152], [industrial, industrialLoad, 103],
    ] as const) {
      if (!wagons) {
        expect(dispatch(w, source.id, destination.id, { steel_beam: pieces + 1 }, 100)).toBe('freight')
        expect(w.orders).toHaveLength(0)
      }
      stepFreight(w)
      expect(w.orders[0].reservation).toEqual({ steel_beam: pieces })
      w.tick = 5
      stepFreight(w)
      const { cargo, reservation } = w.orders[0]
      expect(cargo).toEqual({ steel_beam: ports })
      expect(w.reserved(source.id)).toEqual({ steel_beam: pieces - ports })
      expect(cargoLoad(cargo, reservation, w.profile).kg).toBe(pieces * kg)
      const raw = encode(w, spawn)
      const loaded = decode(raw).world
      expect(loaded.orders).toEqual(w.orders)
      const overload = JSON.parse(raw)
      overload.freight.orders[0].reservation.steel_beam++
      expect(() => decode(JSON.stringify(overload))).toThrow('Nutzlast')
      if (w.profile === 'industrial') {
        overload.contentVersion = 23
        overload.freight.orders[0].reservation.steel_beam--
        expect(() => decode(JSON.stringify(overload))).toThrow('Nutzlast')
      }
      loaded.routes.find((r) => r.id === route.id)!.locked = true
      expect(abortOrder(loaded, loaded.orders[0].id)).toBe('ok')
      expect(loaded.reserved(source.id)).toEqual({})
      expect(loaded.orders[0]).toMatchObject({ status: 'restoring', cargo })
      const restored = decode(encode(loaded, spawn)).world
      restored.tick = 10
      stepFreight(restored)
      expect(restored.orders).toHaveLength(0)
      expect(restored.buildings.get(source.id)?.input.steel_beam).toBe(stock.steel_beam)
      expect(restored.buildings.get(destination.id)?.input.steel_beam).toBeUndefined()
    }
  },
)
