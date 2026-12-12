import { readFileSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { decode, encode } from '../../src/persistence/schema'

const source = readFileSync(new URL('../fixtures/saves/v13-120-energy-materials.json', import.meta.url), 'utf8')

it('Energieauftrag übernimmt Teillieferungen und bleibt nach dem Laden erhalten', () => {
  const { world, pose } = decode(source)
  expect(world.deliverEnergy('advanced_alloy', 10)).toBe(0)
  world.electronics.delivered = { pcb: 100, computer: 30, controller: 10 }
  const store = world.sorted().find((b) => b.kind === 'storage' && (b.input.advanced_alloy ?? 0) >= 50)!
  const batteryStore = world.sorted().find((b) => b.kind === 'storage' && (b.input.battery ?? 0) >= 20)!
  expect(store).toBeDefined()
  expect(batteryStore).toBeDefined()
  expect(world.deliverEnergy('advanced_alloy', 20)).toBe(20)
  const restored = decode(encode(world, pose)).world
  expect(restored.energy.delivered.advanced_alloy).toBe(20)
  expect(restored.deliverEnergy('advanced_alloy', 100)).toBe(30)
  expect(restored.deliverEnergy('battery', 20)).toBe(20)
  expect(restored.energyComplete).toBe(true)
  expect(restored.deliverEnergy('battery', 1)).toBe(0)
  expect(decode(encode(restored, pose)).world.energyComplete).toBe(true)
})

it('Release-Teststand enthält die Energielieferung und lädt nach weiteren Takten', () => {
  const saved = readFileSync(new URL('../fixtures/saves/v14-140-energy-delivery.json', import.meta.url), 'utf8')
  const { world, pose } = decode(saved)
  expect(world.energy.delivered.advanced_alloy).toBe(20)
  for (let i = 0; i < 1000; i++) world.step()
  expect(decode(encode(world, pose)).world.energy.delivered.advanced_alloy).toBe(20)
})

it.skipIf(!process.env.IRON_FRONTIER_ENERGY_RELEASE_FIXTURE)('erzeugt die Testwelt für den Energieauftrag', () => {
  const { world, pose } = decode(source)
  world.electronics.delivered = { pcb: 100, computer: 30, controller: 10 }
  expect(world.deliverEnergy('advanced_alloy', 20)).toBe(20)
  writeFileSync(new URL('../fixtures/saves/v14-140-energy-delivery.json', import.meta.url), encode(world, pose) + '\n')
})
