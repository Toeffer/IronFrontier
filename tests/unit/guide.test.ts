import { expect, it } from 'vitest'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { spawn } from '../../src/core/terrain'
import type { Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { Controller } from '../../src/player/controller'
import { SessionWorld } from '../../src/simulation/objectives'

function place(w: SessionWorld, kind: Kind, x: number, z: number, rotation = 0, left = false) {
  const p = { kind, x, z, rotation, left }
  expect(w.place(p, { x, z, px: x * 4 + 8, pz: z * 4 + 2, range: 6 })).toBe('ok')
  return w.at(x, z)!
}

function practiceWorld() {
  const w = new SessionWorld()
  w.guide.zoomed = true
  expect(w.gather(24, 30, 2)).toBe('ok')
  expect(w.craft('smelt_iron')).toBe('ok')
  return w
}

it('persists the practice band, quotes an atomic refund and advances after leaving removal mode', () => {
  const w = practiceWorld()
  const band = place(w, 'belt', 25, 30)
  const { world } = decode(encode(w, spawn))
  expect(world.guidance()).toMatchObject({
    title: 'Entferne dein Übungsband',
    target: { x: 25, z: 30 },
  })
  expect(world.demolitionQuote(band.id, 12.1).result).toBe('range')
  world.inventory = { iron_plate: 499, iron_ore: 1 }
  const quote = world.demolitionQuote(band.id, 4)
  expect(quote).toMatchObject({ result: 'space', shortage: 1, refund: { iron_plate: 1 } })
  expect(world.demolish(band.id, 4)).toBe('space')
  expect(world.guide.practiceBand).toBe(band.id)
  world.inventory.iron_ore = 0
  expect(world.demolish(band.id, 4)).toBe('ok')
  expect(world.inventory.iron_plate).toBe(500)
  expect(world.guidance()?.title).toBe('Verlasse den Abrissmodus')
  world.leaveDemolition()
  expect(world.guidance()?.title).toBe('Generator bauen')
})

it('only enables the guide in pre-guide saves when the player chooses it', () => {
  const old = JSON.parse(encode(practiceWorld(), spawn))
  // Schema 2 has no guide key; the migration adds it with the guide disabled.
  old.schemaVersion = 2
  delete old.contentVersion
  delete old.guide
  const { world } = decode(JSON.stringify(old))
  expect(world.guidance()).toBeNull()
  world.guide.enabled = true
  expect(world.guidance()?.stage).toBe('zoom')
  world.guide.zoomed = true
  expect(world.guidance()?.stage).toBe('practice-build')
})

it('recognizes alternative routes, repairs direction, and completes on actual storage', () => {
  const w = practiceWorld()
  w.guide.practice = 'done'
  place(w, 'generator', 25, 33)
  place(w, 'miner', 24, 31)
  const wrong = place(w, 'curve', 24, 32, 2)
  expect(w.guidance()).toMatchObject({
    title: 'Kurvenband falsch ausgerichtet',
    target: { x: 24, z: 32, rotation: 0 },
  })
  expect(w.demolish(wrong.id, 3)).toBe('ok')
  place(w, 'curve', 24, 32, 0)
  const smelter = place(w, 'smelter', 25, 32, 1)
  expect(w.guidance()).toMatchObject({ recipe: 'smelt_iron' })
  expect(w.setRecipe(smelter, 'smelt_iron')).toBe('ok')
  const constructor = place(w, 'constructor', 26, 32, 1)
  expect(w.guidance()).toMatchObject({ recipe: 'make_plate' })
  expect(w.setRecipe(constructor, 'make_plate')).toBe('ok')
  place(w, 'storage', 27, 32, 1)
  expect(w.guidance()?.stage).toBe('produce')
  for (let i = 0; i < 160; i++) w.step()
  expect(w.stored.iron_plate).toBeGreaterThan(0)
  expect(w.guidance()).toBeNull()
  expect(decode(encode(w, spawn)).world.guideComplete).toBe(true)
})

it('limits zoom to five field-of-view steps and leaves player pose untouched', () => {
  const camera = {
    fov: 1.12,
    position: { x: 1, y: 2, z: 3 },
    rotation: { x: 0.3, y: 2 },
  } as FreeCamera
  const player = new Controller(camera, [], () => false)
  const pose = player.pose
  for (const degrees of [49, 35]) {
    expect(player.zoom(-1)).toBe(true)
    expect(player.fieldOfView).toBe(degrees)
    expect(camera.fov).toBeCloseTo((degrees * Math.PI) / 180)
  }
  expect(player.zoom(-1)).toBe(false)
  for (const degrees of [49, 64, 74, 85]) {
    expect(player.zoom(1)).toBe(true)
    expect(player.fieldOfView).toBe(degrees)
  }
  expect(player.zoom(1)).toBe(false)
  expect(player.pose).toEqual(pose)
})
