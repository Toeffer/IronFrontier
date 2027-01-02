import { expect, it } from 'vitest'
import { spawnPose, depositAt, deposits } from '../../src/core/terrain-access'
import { oreFields, START_ITEMS } from '../../src/core/world-deposits'
import { goal, type Kind, type Tech } from '../../src/data/catalog'
import { regionOf } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import { settlementSpec } from '../../src/simulation/settlement'
import { planet2, planetSpec, smallPlanet } from '../fixtures/planet'

// D-116: the civilization profile on a planet. Same places as in the other profiles, but the large deposits of D-101.
const both = [['Planet 2', planet2(), 1], ['kleiner Planet', smallPlanet(), 27]] as const

it.each(both)('%s: Zivilisationswelten haben große Lager an denselben Orten und die Stadtregeln', (_, ground, seed) => {
  const plain = planetSpec(ground, seed),
    city = planetSpec(ground, seed, 'planet_city'),
    w = new SessionWorld(true, 'industrial', city, true),
    place = (spec: typeof city) => deposits(spec).map(({ id, item, conc, depth, fields }) => ({ id, item, conc, depth, fields })),
    pieces = (d: { limit: number; conc: number }) => Math.floor((d.limit * d.conc) / 100)
  expect(w.cityRules).toBe(true)
  expect(new SessionWorld(true, 'industrial', plain).cityRules).toBe(false)
  expect(place(city)).toEqual(place(plain))
  // The goals of ZIVILISATION2.md: 600 ore a minute for 20 hours, four miners on a start deposit for five hours.
  expect(deposits(city).filter((d) => d.item === 'iron_ore').reduce((n, d) => n + pieces(d), 0)).toBeGreaterThanOrEqual(600 * 60 * 20)
  for (const item of START_ITEMS) {
    const f = oreFields(city).find((o) => o.item === item)!
    expect(pieces(depositAt(city, f.x, f.z)!), item).toBeGreaterThanOrEqual(4 * 60 * 60 * 5)
  }
})

it.each(both)('%s: die ersten Siedler kommen ans Werk, und der Spielstand lädt nur im Zivilisationsprofil', (_, ground, seed) => {
  const spec = planetSpec(ground, seed, 'planet_city'),
    w = new SessionWorld(true, 'industrial', spec, true),
    pose = spawnPose(spec),
    learn = (t: Tech): void => {
      if (w.researched.includes(t)) return
      w.techs[t].requires.forEach(learn)
      w.researched.push(t)
    },
    put = (kind: Kind, near: number) => {
      const cx = Math.floor(pose.x / spec.cellMeters), cz = Math.floor(pose.z / spec.cellMeters)
      for (let d = near; d < near + 20; d++)
        for (const [x, z] of [[cx + d, cz], [cx - d, cz], [cx, cz + d], [cx, cz - d]]) {
          w.inventory = w.buildCost(kind, { x, z })
          const at = { kind, x, z, rotation: 0, left: false } as const
          if (w.place(at, { ...at, px: x * 4 - 3, pz: z * 4 - 3, range: 3 }) === 'ok') return w.at(x, z)!
        }
      throw Error('kein Platz für ' + kind)
    }
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  Object.assign(w.delivered, goal)
  learn('settlement_services')
  const hub = put('supply_hub', 4)
  expect(regionOf(hub.x, hub.z, spec)).toBe('home')
  expect(w.settlements[0]).toMatchObject({ region: 'home', population: 10 })
  w.inventory = { coal: 30, iron_rod: 20 }
  expect(w.stow(hub)).toBe('ok')
  for (let i = 0; i < 5 * settlementSpec.minute; i++) w.step()
  expect(w.settlements[0].last).toMatchObject({ coal: 100 })
  const raw = encode(w, pose),
    back = decode(raw)
  expect(back.world.spec).toBe(spec)
  expect(back.world.cityRules).toBe(true)
  expect(JSON.parse(encode(back.world, back.pose))).toEqual(JSON.parse(raw))
  const industrial = JSON.parse(encode(new SessionWorld(true, 'industrial', planetSpec(ground, seed)), pose))
  industrial.world.layout = 'planet_city'
  expect(() => decode(JSON.stringify(industrial))).toThrow(/Zivilisation/)
})
