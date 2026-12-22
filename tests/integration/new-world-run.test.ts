import { expect, it } from 'vitest'
import { spawnPose } from '../../src/core/terrain-access'
import { decode, encode } from '../../src/persistence/schema'
import type { SessionWorld } from '../../src/simulation/objectives'
import { newWorldRun } from '../fixtures/new-world-run'

// V0.10 H03: die regulär begonnene Partie aus tests/fixtures/new-world-run.ts bis zu zwei Entladungen mit Verbrauch.
// Die Browserläufe mit echten Eingaben stehen in tests/playthrough/new-world.spec.ts.
it('H03: Handabbau, automatisches Eisen und Kupfer, zweite Region, zwei Entladungen mit Verbrauch', () => {
  const run = newWorldRun(),
    { spec, homeLot, farLot, ironTick, copperTick, outbound } = run
  // Ab hier laufen beide Kleinminer: Aufwand und Reinertrag nah und fern über dieselbe Zeit.
  const base = { tick: run.world.tick, raw: encode(run.world, { ...spawnPose(spec), ...run.at() }) }
  let saved = 0
  const loads: number[] = []
  for (let trip = 0; trip < 2; trip++) {
    run.until(() => (run.world.at(75, 12)!.output.iron_ore ?? 0) >= 20, 'ferne Ladung')
    expect(run.world.withdraw(run.world.at(75, 12)!)).toBe('ok')
    const load = run.world.inventory.iron_ore!
    loads.push(load)
    if (trip === 1) {
      // Unterwegs mit der zweiten Ladung speichern und laden: der Stand ist gleich und läuft gleich weiter.
      run.walk(70, 40)
      const raw = encode(run.world, { ...spawnPose(spec), ...run.at() }),
        back = decode(raw).world as SessionWorld
      const state = (x: SessionWorld) => JSON.parse(encode(x, { ...spawnPose(spec), ...run.at() }))
      expect(state(back)).toEqual(JSON.parse(raw))
      for (let i = 0; i < 600; i++) {
        run.world.step()
        back.step()
      }
      expect(state(back), 'eine Minute später noch gleich').toEqual(state(run.world))
      saved = run.world.tick
      run.world = back
      expect(run.world.inventory.iron_ore).toBe(load)
    }
    run.walk(55, 58)
    const place = run.world.at(55, 58)!,
      done = run.world.at(55, 56)!,
      before = done.input.iron_ingot ?? 0
    // Nur das Erz abladen: der Rest des Inventars geht wieder an den Spieler.
    const rest = { ...run.world.inventory }
    expect(run.world.stow(place)).toBe('ok')
    expect(place.input.iron_ore).toBe(load)
    run.until(() => (run.world.at(55, 56)!.input.iron_ingot ?? 0) >= before + load, 'Ladung ' + (trip + 1) + ' verbraucht')
    expect(place.input.iron_ore ?? 0).toBe(0)
    expect(run.world.withdraw(place)).toBe('ok')
    delete rest.iron_ore
    expect(run.world.inventory).toEqual(rest)
    if (trip === 0) {
      run.cut(66, 54)
      run.walk(75, 12)
      expect(run.world.refuel(run.world.at(75, 12)!)).toBe('ok')
    }
  }
  expect(saved).toBeGreaterThan(0)
  // 6. Zurück im ersten Werk: die Linien liefen weiter, der Fortschritt ist erhalten.
  run.walk(60, 56)
  const plates = (run.world.at(60, 56)!.input.iron_plate ?? 0) - run.left.plates,
    wire = (run.world.at(55, 62)!.input.copper_wire ?? 0) - run.left.wire
  expect(plates, 'Platten seit der Abreise').toBeGreaterThanOrEqual(50)
  expect(wire, 'Draht seit der Abreise').toBeGreaterThanOrEqual(50)
  // Waren auf Bändern und in Puffern reichen allein für 50 Stück. Darum muss auch neues Gestein gefördert sein; der
  // Kleinminer auf dem Eisenlager füllt nur seinen Ausgang (20 Erz, 40 Gestein).
  const rest = run.lots()
  expect(run.left.iron - rest.iron, 'Eisengestein seit der Abreise').toBeGreaterThanOrEqual(150)
  expect(run.left.copper - rest.copper, 'Kupfergestein seit der Abreise').toBeGreaterThanOrEqual(100)
  expect(run.world.checklist().slice(0, 3)).toEqual([true, true, true])
  const minutes = (t: number) => Math.round(t / 60) / 10
  const total = run.world.tick - base.tick
  // 7. Nah gegen fern: derselbe Stand, dieselbe Zeit, derselbe Ablauf; nur der Kleinminer ist ein anderer.
  const haul = (x: number, z: number, lot: { id: number }) => {
    run.world = decode(base.raw).world as SessionWorld
    // Der Miner der Eisenlinie steht auf dem nahen Lager und würde dessen Verbrauch verfälschen.
    expect(run.world.demolish(run.world.at(60, 60)!.id, 1)).toBe('ok')
    run.walk(x, z)
    const miner = run.world.at(x, z)!,
      place = run.world.at(55, 58)!,
      stock = run.world.stock,
      end = run.world.tick + 9000
    const rock0 = stock.remaining(lot.id)!,
      waiting = miner.output.iron_ore ?? 0
    let ore = 0,
      fuel = 0,
      metres = 0
    const go = (gx: number, gz: number) => {
      const from = run.at()
      run.walk(gx, gz)
      metres += Math.hypot(run.at().x - from.x, run.at().z - from.z) * 1.25
    }
    while (run.world.tick < end) {
      run.until(() => (miner.output.iron_ore ?? 0) >= 20, 'Ladung ' + x + '/' + z)
      const before = run.world.inventory.iron_ore ?? 0
      expect(run.world.withdraw(miner)).toBe('ok')
      ore += run.world.inventory.iron_ore! - before
      const biomass = run.world.inventory.biomass ?? 0
      run.world.refuel(miner)
      fuel += biomass - (run.world.inventory.biomass ?? 0)
      go(55, 58)
      expect(run.world.stow(place)).toBe('ok')
      run.until(() => !place.input.iron_ore, 'Ladung verbraucht')
      expect(run.world.withdraw(place)).toBe('ok')
      if ((run.world.inventory.biomass ?? 0) < 8) run.cut(66, 54)
      go(x, z)
    }
    const mined = ore + (miner.output.iron_ore ?? 0) - waiting
    return { ore, fuel, metres: Math.round(metres), rockPerOre: (rock0 - stock.remaining(lot.id)!) / mined }
  }
  const near = haul(61, 60, homeLot),
    far = haul(75, 12, farLot)
  console.log(
    `H03 Eisen ${minutes(ironTick)} min · Kupfer ${minutes(copperTick)} min · Hinweg ${minutes(outbound)} min · Ladungen ${loads.join('/')}` +
      ` in ${minutes(total)} min · seit Abreise ${plates} Platten, ${wire} Draht · nah ${JSON.stringify(near)} · fern ${JSON.stringify(far)}`,
  )
  // Nah gibt es in derselben Zeit mehr Erz und je Stück weniger Weg; fern kostet ein Erz weniger Gestein.
  expect(near.ore).toBeGreaterThan(far.ore)
  expect(near.metres / near.ore).toBeLessThan(far.metres / far.ore / 2)
  expect(far.rockPerOre).toBeLessThan(near.rockPerOre * 0.9)
}, 180000)
