import { expect, it } from 'vitest'
import { spawn } from '../../src/core/terrain'
import type { Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { SessionWorld } from '../../src/simulation/objectives'
import type { Building } from '../../src/simulation/world'

const aim = (x: number, z: number) => ({ x, z, range: 5, px: x * 4 - 2, pz: z * 4 - 2 })

// An empty world, so the fixture's own generators and consumers cannot join the test networks.
function world() {
  const w = new SessionWorld()
  w.researched = [...implemented]
  w.guide.enabled = false
  w.inventory = { iron_plate: 2000, iron_rod: 2000, copper_wire: 2000, concrete: 1000, steel_beam: 1000, steel_plate: 1000, frame: 1000, cable: 1000, electric_motor: 500, controller: 500, battery: 500, steel_ingot: 1000 }
  return w
}
function place(w: SessionWorld, kind: Kind, x: number, z: number): Building {
  expect(w.place({ kind, x, z, rotation: 0, left: false }, aim(x, z))).toBe('ok')
  return w.at(x, z)!
}
// Places n smelters (4 MW, unlocked) in the 9x9 window around a centre; ids rise with each placement.
function labs(w: SessionWorld, n: number, cx: number, cz: number) {
  const out: Building[] = []
  for (let dz = -4; dz <= 4 && out.length < n; dz++)
    for (let dx = -4; dx <= 4 && out.length < n; dx++) {
      const x = cx + dx,
        z = cz + dz
      if (w.place({ kind: 'smelter', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') out.push(w.at(x, z)!)
    }
  expect(out.length).toBe(n)
  return out
}

// Generators A (50,45) and B (44,40) are both in range of the labs around (56,45): one local network (D-57).
// Its id is the smaller generator id. Consumers are shed newest first, one whole consumer at a time.
it('Zwei Generatoren bilden ein Netz: bis 80 MW läuft alles, ein Verbraucher zu viel wirft nur den neuesten ab', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  const b = place(w, 'generator', 44, 40)
  const foundry = place(w, 'alloy_foundry', 52, 45)
  const lab1 = place(w, 'smelter', 52, 48)
  const lab2 = place(w, 'smelter', 54, 48)
  let miner: Building | undefined
  for (let z = 36; z <= 56 && !miner; z++)
    for (let x = 44; x <= 56 && !miner; x++)
      if (w.place({ kind: 'miner', x, z, rotation: 0, left: false }, aim(x, z)) === 'ok') miner = w.at(x, z)!
  expect(miner).toBeDefined()
  w.power()
  expect(w.network.get(b.id)).toBe(a.id)
  expect(w.grid(a)!.load).toBe(43)
  expect(w.grid(a)!.capacity).toBe(80)
  for (const m of [foundry, lab1, lab2, miner!]) expect(w.powered(m)).toBe(true)
  expect(w.status(a)).toBe('Liefert Strom')

  // Ten more labs make 83 MW: only the newest one is shed, and the generators still burn.
  const extra = labs(w, 10, 56, 50)
  w.power()
  expect(w.grid(a)!.load).toBe(83)
  expect(w.grid(a)!.shed).toBe(4)
  for (const m of [...extra.slice(0, 9), foundry, lab1, lab2, miner!]) expect(w.powered(m)).toBe(true)
  expect(w.powered(extra[9])).toBe(false)
  expect(w.status(extra[9])).toBe('Abgeworfen (Priorität 5)')
  expect(w.status(a)).toBe('Überlast')
  expect(w.status(b)).toBe('Überlast')
})

// Generator A alone: the newest consumer is shed and the older ones keep running (no whole-group stop).
it('Ein einzelner Generator: der neueste Verbraucher wird abgeworfen, die übrige Gruppe läuft weiter', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  const foundry = place(w, 'alloy_foundry', 52, 45)
  const lab1 = place(w, 'smelter', 52, 48)
  const lab2 = place(w, 'smelter', 54, 48)
  const lab = place(w, 'smelter', 56, 45)
  w.power()
  expect(w.network.get(lab.id)).toBe(a.id)
  expect(w.grid(a)!.load).toBe(42)
  expect(w.grid(a)!.served).toBe(38)
  expect(w.powered(foundry)).toBe(true)
  expect(w.powered(lab1)).toBe(true)
  expect(w.powered(lab2)).toBe(true)
  expect(w.powered(lab)).toBe(false)
  expect(w.status(lab)).toBe('Abgeworfen (Priorität 5)')
  expect(w.status(a)).toBe('Überlast')
})

// Shed state and the local network survive a save: a reload runs tick for tick like the original.
it('Die Zuordnung und die Abwürfe überleben Speichern und Laden und bleiben Tick für Tick gleich', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  place(w, 'alloy_foundry', 52, 45)
  place(w, 'smelter', 52, 48)
  place(w, 'smelter', 54, 48)
  const lab = place(w, 'smelter', 56, 45)
  w.step()
  // The save keeps inventory within 500 items; the stock was only needed for placing.
  w.inventory = {}
  const saved = decode(encode(w, spawn)).world
  expect(saved.status(saved.at(lab.x, lab.z)!)).toBe('Abgeworfen (Priorität 5)')
  expect(saved.grid(saved.at(a.x, a.z)!)!.shed).toBe(w.grid(a)!.shed)
  for (let i = 0; i < 600; i++) {
    w.step()
    saved.step()
    expect(JSON.parse(encode(saved, spawn))).toEqual(JSON.parse(encode(w, spawn)))
  }
})

// Local networks are named by their smallest generator id, even when a nearer generator has the higher id.
it('Der Ortsnetz-Name ist der kleinste Generator, auch wenn der nähere die höhere ID hat', () => {
  const w = world()
  const far = place(w, 'generator', 44, 40)
  const near = place(w, 'generator', 50, 45)
  const lab = place(w, 'smelter', 56, 45)
  w.power()
  expect(far.id).toBeLessThan(near.id)
  expect(w.network.get(lab.id)).toBe(far.id)
  expect(w.grid(near)!.id).toBe(far.id)
  expect(w.powered(lab)).toBe(true)
})

// A radius consumer takes the same priority select as a wired one; the lower number is served first.
it('Radius-Verbraucher nehmen Netzpriorität an; eine höhere Priorität wird vor allen anderen abgeworfen', () => {
  const w = world()
  const a = place(w, 'generator', 50, 45)
  const foundry = place(w, 'alloy_foundry', 52, 45)
  const lab1 = place(w, 'smelter', 52, 48)
  const lab2 = place(w, 'smelter', 54, 48)
  const lab = place(w, 'smelter', 56, 45)
  expect(w.setGridPriority(foundry, 9)).toBe('ok')
  w.step()
  // Priority 9 is shed first: the foundry (30 MW) goes, the three labs (12 MW) keep running.
  expect(w.powered(foundry)).toBe(false)
  expect(w.status(foundry)).toBe('Abgeworfen (Priorität 9)')
  for (const m of [lab1, lab2, lab]) expect(w.powered(m)).toBe(true)
  expect(w.grid(a)!.served).toBe(12)
})
