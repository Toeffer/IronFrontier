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
  const base = { tick: run.world.tick, far: run.world.stock.remaining(farLot.id)! }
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
  expect(run.world.at(60, 56)!.input.iron_plate ?? 0).toBeGreaterThan(0)
  expect(run.world.at(55, 62)!.input.copper_wire ?? 0).toBeGreaterThan(0)
  expect(run.world.checklist().slice(0, 3)).toEqual([true, true, true])
  const minutes = (t: number) => Math.round(t / 60) / 10
  const rock = base.far - run.world.stock.remaining(farLot.id)!
  console.log(
    `H03 Eisen ${minutes(ironTick)} min · Kupfer ${minutes(copperTick)} min · Hinweg ${minutes(outbound)} min · Ladungen ${loads.join('/')}` +
      ` in ${minutes(run.world.tick - base.tick)} min · fern ${rock} Einheiten, nah ${homeLot.conc} % gegen fern ${farLot.conc} %` +
      ` · Ende ${minutes(run.world.tick)} min · nah liegt bereit ${run.world.at(61, 60)!.output.iron_ore ?? 0}`,
  )
  // Der nahe Kleinminer hat in derselben Zeit seinen Ausgang voll und kostet keinen Weg; der ferne kostet Wege,
  // braucht aber je Stück weniger Gestein. Verbrauch = Aufträge zu 5 Stück, aufgerundet.
  expect(rock / Math.ceil(5 / (farLot.conc / 100))).toBeGreaterThanOrEqual((loads[0] + loads[1]) / 5)
  expect(farLot.conc).toBeGreaterThan(homeLot.conc)
}, 180000)
