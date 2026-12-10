import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import { goal, type Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'

function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0) {
  const command = { kind, x, z, rotation, left: false }
  const aim = { x, z, range: 5, px: x * 4 + 7, pz: z * 4 + 2 }
  expect(w.place(command, aim)).toBe('ok')
  return w.at(x, z)!
}

function run(w: SessionWorld, ticks: number) {
  for (let i = 0; i < ticks; i++) w.step()
}

it('erfüllt alle Folgeaufträge mit einer regulär gewachsenen Fabrik', () => {
  let w = new SessionWorld()
  function line(x: number, start: number, rotation: number, rods = false) {
    const dz = rotation === 2 ? -1 : 1
    place(w, 'miner', x, start, rotation)
    w.setRecipe(place(w, 'smelter', x, start + dz, rotation), x === 38 ? 'smelt_copper' : 'smelt_iron')
    w.setRecipe(
      place(w, 'constructor', x, start + 2 * dz, rotation),
      x === 38 ? 'make_wire' : rods ? 'make_rod' : 'make_plate',
    )
    place(w, 'storage', x, start + 3 * dz, rotation)
  }
  expect(w.acceptFollowUp()).toBe(false)
  expect(w.canBuild('merger')).toBe(false)
  place(w, 'generator', 31, 34)
  line(24, 31, 0)
  line(38, 31, 0)
  run(w, 2700)
  expect(w.deliver('iron_plate', 60)).toBe(60)
  expect(w.deliver('copper_wire', 60)).toBe(60)
  const constructor = w.at(24, 33)!
  expect(w.setRecipe(constructor, 'make_rod', true)).toBe('ok')
  run(w, 900)
  expect(w.deliver('iron_rod', 30)).toBe(30)
  expect(w.won).toBe(true)
  expect(w.setRecipe(constructor, 'make_plate', true)).toBe('ok')
  expect(w.acceptFollowUp()).toBe(true)
  expect(w.acceptFollowUp()).toBe(false)
  expect(w.withdraw(w.at(24, 34)!)).toBe('ok')
  line(24, 30, 2, true)
  run(w, 1500)
  expect(w.followUp?.qualified).toBe(true)
  expect(w.deliverFollowUp('iron_plate', 12)).toBe(12)
  w = decode(encode(w, spawn)).world
  expect(w.followUp?.delivered).toEqual({ iron_plate: 12 })
  expect(w.deliverFollowUp('iron_plate', 100)).toBe(18)
  expect(w.deliverFollowUp('iron_rod', 100)).toBe(30)
  expect(w.completedFollowUps).toEqual(['second-iron-line'])
  expect(w.canBuild('merger')).toBe(true)
  expect(w.canBuild('buffer')).toBe(false)

  expect(w.withdraw(w.at(24, 34)!)).toBe('ok')
  expect(w.withdraw(w.at(24, 27)!)).toBe('ok')
  expect(w.demolish(w.at(24, 34)!.id, 4)).toBe('ok')
  expect(w.demolish(w.at(24, 27)!.id, 4)).toBe('ok')
  place(w, 'merger', 24, 34)
  place(w, 'storage', 24, 35)
  expect(w.acceptFollowUp()).toBe(true)
  run(w, 40)
  expect(w.followUp?.qualified).toBe(false)
  expect(w.followUpActivity()).toContain('1 / 2 Eingänge')
  place(w, 'curve', 24, 27, 2)
  place(w, 'curve', 23, 27, 3)
  for (let z = 28; z < 34; z++) place(w, 'belt', 23, z)
  place(w, 'curve', 23, 34)
  run(w, 1800)
  expect(w.followUp?.qualified).toBe(true)
  expect(w.deliverFollowUp('iron_rod', 100)).toBe(60)
  expect(w.deliverFollowUp('copper_wire', 150)).toBe(120)
  expect(w.canBuild('buffer')).toBe(true)

  expect(w.demolish(w.at(24, 35)!.id, 4)).toBe('ok')
  place(w, 'buffer', 24, 35)
  place(w, 'storage', 24, 36)
  expect(w.acceptFollowUp()).toBe(true)
  run(w, 100)
  expect(w.followUp?.qualified).toBe(false)
  const previous = structuredClone(w.followUp)
  w = decode(encode(w, spawn)).world
  expect(w.followUp).toEqual(previous)
  run(w, 7400)
  expect(w.followUp?.qualified).toBe(true)
  expect(w.deliverFollowUp('iron_plate', 100)).toBe(90)
  expect(w.deliverFollowUp('iron_rod', 100)).toBe(90)
  expect(w.deliverFollowUp('copper_wire', 200)).toBe(180)
  expect(w.completedFollowUps).toEqual(['second-iron-line', 'collecting-line', 'shipping-buffer'])
  expect(w.delivered).toEqual(goal)
  expect(w.acceptFollowUp()).toBe(false)
  expect(w.deliverFollowUp('iron_plate', 1)).toBe(0)
  expect(decode(encode(w, spawn)).world.completedFollowUps).toEqual(w.completedFollowUps)
})

it('bedient drei anhaltende Zuflüsse reihum und speichert den nächsten Eingang', () => {
  let w = new SessionWorld()
  w.delivered = { ...goal }
  w.completedFollowUps = ['second-iron-line']
  const junction = place(w, 'merger', 28, 28, 1)
  const sink = place(w, 'storage', 29, 28, 1)
  const inputs = [
    place(w, 'belt', 27, 28, 1),
    place(w, 'belt', 28, 29, 2),
    place(w, 'belt', 28, 27),
  ]
  const goods = ['iron_plate', 'iron_rod', 'copper_wire'] as const
  for (let i = 0; i < 18; i++) {
    for (const [j, b] of inputs.entries()) b.slots[1] = goods[j]
    run(w, 5)
  }
  expect(sink.input).toEqual({ iron_plate: 3, iron_rod: 3, copper_wire: 3 })
  run(w, 5)
  expect(junction.cursor).toBe(1)
  w = decode(encode(w, spawn)).world
  expect(w.at(28, 28)?.cursor).toBe(1)
  expect(w.at(28, 28)?.slots).toEqual(['iron_plate'])
  expect(w.demolish(sink.id, 4)).toBe('ok')
  run(w, 50)
  expect(w.at(28, 28)?.slots).toEqual(['iron_plate'])
  expect(w.at(28, 27)?.slots[1]).toBe('copper_wire')
})

it('speichert die FIFO-Reihenfolge und erstattet den vollen Puffer beim Abriss atomar', () => {
  let w = new SessionWorld()
  w.delivered = { ...goal }
  w.completedFollowUps = ['second-iron-line', 'collecting-line']
  const buffer = place(w, 'buffer', 28, 28)
  const feeder = place(w, 'belt', 28, 27)
  for (let i = 0; i < 100; i++) {
    feeder.slots[1] = i % 2 ? 'copper_wire' : 'iron_plate'
    run(w, 5)
  }
  feeder.slots[1] = 'iron_ore'
  run(w, 5)
  expect(buffer.queue).toHaveLength(100)
  expect(feeder.slots[1]).toBe('iron_ore')
  expect(w.bufferBlocked(buffer)).toBe(true)
  w = decode(encode(w, spawn)).world
  const restored = w.at(28, 28)!
  expect(restored.queue).toEqual(buffer.queue)
  const end = place(w, 'storage', 28, 29)
  run(w, 5)
  expect(end.input).toEqual({ iron_plate: 1 })
  expect(w.at(28, 27)?.slots[1]).toBe('iron_ore')
  run(w, 5)
  expect(end.input).toEqual({ iron_plate: 1, copper_wire: 1 })
  expect(restored.queue?.at(-1)).toBe('iron_ore')
  w.inventory = { iron_ingot: 499 }
  expect(w.demolish(restored.id, 4)).toBe('space')
  expect(restored.queue).toHaveLength(99)
  w.inventory = {}
  expect(w.demolish(restored.id, 4)).toBe('ok')
  expect(w.inventory).toEqual({ iron_plate: 55, copper_wire: 49, iron_rod: 4, iron_ore: 1 })
})

it('weist ungültige Freischaltungen, Eingangsnachweise und Pufferware im Spielstand ab', () => {
  const w = new SessionWorld()
  w.delivered = { ...goal }
  w.completedFollowUps = ['second-iron-line']
  const merger = place(w, 'merger', 27, 27)
  expect(w.acceptFollowUp()).toBe(true)
  const collectingSave = encode(w, spawn)
  const wrongPort = JSON.parse(collectingSave)
  wrongPort.followUp.activity[merger.id] = { received: 1, sent: 0 }
  expect(() => decode(JSON.stringify(wrongPort))).toThrow('Ausbauziel')
  const skipped = JSON.parse(collectingSave)
  skipped.completedFollowUps = ['collecting-line']
  expect(() => decode(JSON.stringify(skipped))).toThrow('Auftragsabschlüsse')
  const locked = JSON.parse(collectingSave)
  locked.completedFollowUps = []
  expect(() => decode(JSON.stringify(locked))).toThrow('Freischaltung')

  w.completedFollowUps.push('collecting-line')
  w.followUp = null
  const buffer = place(w, 'buffer', 27, 28)
  const badQueue = JSON.parse(encode(w, spawn))
  badQueue.buildings.find((b: { id: number }) => b.id === buffer.id).queue = ['stein']
  expect(() => decode(JSON.stringify(badQueue))).toThrow('Durchgangslager')
})
