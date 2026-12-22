import { expect, it } from 'vitest'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { spawn } from '../../src/core/terrain'
import { buildable, depositAt, ore } from '../../src/core/terrain-access'
import { WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec, type WorldSpec } from '../../src/core/world-spec'
import type { Item, Kind } from '../../src/data/catalog'
import { decode, encode } from '../../src/persistence/schema'
import { Controller } from '../../src/player/controller'
import { fieldGuide } from '../../src/simulation/field-guide'
import { guideStep } from '../../src/simulation/guide'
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

// V0.10 H00: Einstieg und Hilfe folgen der Welt und dem Kenntnisstand — neue Welten nennen Ziele an bekannten
// Lagerstätten statt der alten Startkoordinaten (24,31)/(24,30)/(40,20)/(38,31); der Bestand behält sie.
const worldSpec = (seed = 7): WorldSpec =>
  createWorldSpec({ width: 128, depth: 96, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })

it('H00: der Einstieg neuer Welten führt zu erreichbaren Zielen statt zu den alten Startkoordinaten', () => {
  const spec = worldSpec(7),
    w = new SessionWorld(true, 'industrial', spec)
  // Zoom-Schritt: Ziel ist eine Zelle der bekannten Start-Eisenlagerstätte.
  const zoom = guideStep(w, { ...w.guide, zoomed: false }, false, false)!
  expect(zoom.stage).toBe('zoom')
  const target = zoom.target!
  expect(ore(spec, target.x, target.z)).toBe('iron_ore')
  const deposit = depositAt(spec, target.x, target.z)!
  expect(deposit.item).toBe('iron_ore')
  expect(w.exploration.depositState(deposit.id)).not.toBe('unknown')
  expect([target.x, target.z]).not.toEqual([24, 31])
  // Sammel-Schritt: freie Zelle derselben bekannten Lagerstätte.
  const gather = guideStep(w, { ...w.guide, zoomed: true }, false, false)!
  expect(gather.title).toBe('Sammle Eisenerz')
  expect(w.at(gather.target!.x, gather.target!.z)).toBeUndefined()
  expect(ore(spec, gather.target!.x, gather.target!.z)).toBe('iron_ore')
  // Bau-Schritt: Generator auf freiem Baugrund nahe dem Erzfeld — nicht auf Erz, nicht auf Wasser.
  const build = guideStep(w, { ...w.guide, zoomed: true, practice: 'done' }, true, true)!
  expect(build).toMatchObject({ stage: 'build', title: 'Generator bauen' })
  expect(buildable(spec, build.target!.x, build.target!.z)).toBe(true)
  expect(ore(spec, build.target!.x, build.target!.z)).toBeNull()
  // Mit Generator: der Miner steht auf dem Erzfeld der Welt.
  const cost = w.buildCost('generator', build.target!)
  for (const [k, n] of Object.entries(cost)) w.inventory[k as Item] = (w.inventory[k as Item] ?? 0) + n!
  expect(
    w.place(
      { kind: 'generator', x: build.target!.x, z: build.target!.z, rotation: 0, left: false },
      { x: build.target!.x, z: build.target!.z, px: build.target!.x * 4 - 2, pz: build.target!.z * 4, range: 3 },
    ),
  ).toBe('ok')
  const miner = guideStep(w, { ...w.guide, zoomed: true, practice: 'done' }, true, true)!
  expect(miner.title).toBe('Miner bauen')
  expect(ore(spec, miner.target!.x, miner.target!.z)).toBe('iron_ore')
})

it('H00: die Feldhilfe neuer Welten nennt bekannte Lagerstätten und ohne Kenntnis kein Ziel', () => {
  const spec = worldSpec(7),
    w = new SessionWorld(true, 'industrial', spec)
  w.guide.zoomed = true
  const step = fieldGuide(w)!
  expect(step).toMatchObject({ stage: 'gather', title: 'Eisenerz schlagen' })
  const t = step.target!
  expect(ore(spec, t.x, t.z)).toBe('iron_ore')
  expect(w.exploration.depositState(depositAt(spec, t.x, t.z)!.id)).not.toBe('unknown')
  expect(w.at(t.x, t.z)).toBeUndefined()
  // Ohne Kenntnis (keine Zelle aufgedeckt): die Hilfe verweist nicht auf eine unbekannte Lagerstätte, sondern auf die
  // Erkundung; der Einstieg ebenso.
  const blind = new SessionWorld(true, 'industrial', spec)
  blind.guide.zoomed = true
  blind.exploration.restore({ seen: [], probed: [] })
  expect(blind.exploration.knownDeposits()).toEqual([])
  const hint = fieldGuide(blind)!
  expect(hint.target).toBeUndefined()
  expect(hint.title).toBe('Vorkommen suchen')
  expect(guideStep(blind, { ...blind.guide, zoomed: true }, false, false)).toMatchObject({
    title: 'Eisenlager suchen',
    stage: 'gather',
  })
})

it('H00: Bestandskarten behalten ihren bisherigen Einstieg und ihre festen Flöze', () => {
  const w = new SessionWorld()
  const zoom = guideStep(w, { ...w.guide, zoomed: false }, false, false)!
  expect(zoom.target).toMatchObject({ x: 24, z: 31, label: 'Eisenflöz' })
  const band = guideStep(w, { ...w.guide, zoomed: true, practice: 'build', practiceBand: null }, true, true)!
  expect(band).toMatchObject({ title: 'Baue ein Übungsband', target: { x: 25, z: 30 } })
  // Alte Feldhilfe: feste Flöze (24,31) für Eisen, unverändert.
  const old = new SessionWorld(true, 'industrial')
  old.guide.zoomed = true
  expect(fieldGuide(old)?.target).toMatchObject({ x: 24, z: 31, label: 'Eisenflöz' })
})
