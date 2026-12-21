import { expect, it } from 'vitest'
import { routeQuota } from '../../src/simulation/freight'
import { firstDifference, LONG_RUN, run, stateOf, START, TICK_RATE, twin } from './twin'

// V0.10 B00: Referenzbetrieb auf zwei identischen industriellen 512 × 512-Welten (Testgelände 'testflat', Layout
// 'testgrid'). Tickrate 10/s: 18.000 Ticks sind 30 Spielminuten. Vorbereitet sind nur Betriebsmittel (100
// Batteriezellen, 30 Kohle), keine Waren; beide Betriebe erzeugen ihre Ware selbst und die Fracht kommt aus der
// laufenden Produktion des Werks.
it('B00: zwei entfernte Betriebe, Überlandleitung und Fracht laufen 18.000 Ticks ohne Ausladen', { timeout: 180000 }, () => {
  const { w, home, north, route, road, link } = twin()
  expect(TICK_RATE).toBe(10)
  expect(home.depot.input).toEqual({ battery_cell: START.battery_cell })
  expect(north.depot.input).toEqual({})
  expect(home.generator.input.coal).toBe(START.coal)
  expect(road).toBeGreaterThan(950)
  expect(link.distance).toBeGreaterThan(2000)
  let flowTicks = 0,
    poweredTicks = 0,
    deliveredMax = 0,
    firstDelivery = 0
  run(w, LONG_RUN, (tick) => {
    if (w.linkFlow.get(link.home)) flowTicks++
    if (w.powered(north.miner)) poweredTicks++
    const delivered = routeQuota(w, route).delivered
    if (delivered > deliveredMax) {
      deliveredMax = delivered
      if (!firstDelivery) firstDelivery = tick
    }
  })
  // Positivnachweise: beide Betriebe haben produziert, der Strom floss über die Verbindung, Fracht wurde entladen.
  expect(w.produced.iron_plate ?? 0).toBeGreaterThan(0)
  expect(w.produced.copper_ingot ?? 0).toBeGreaterThan(0)
  expect(flowTicks).toBeGreaterThan(LONG_RUN * 0.95)
  expect(poweredTicks).toBeGreaterThan(LONG_RUN * 0.95)
  expect(deliveredMax).toBeGreaterThanOrEqual(1)
  expect(firstDelivery).toBeGreaterThan(0)
  expect(north.depot.input.iron_plate ?? 0).toBeGreaterThan(0)
  // Beide Leitungen stehen am Ende noch: 140 kW vom Werk in den Norden (dort Miner 40 + Schmelzer 100 kW).
  expect(w.linkFlow.get(link.home)).toBe(140)
  expect(w.grid(north.pole)?.transfer).toBe(140)
})

// V0.10 B01: Vergleichszustand nach stabilen IDs (stateOf/firstDifference aus twin.ts). Zwei identische Abläufe
// stimmen an Kontrollpunkten überein; eine gezielt geänderte Reservierung oder Restzeit nennt Tick und Feld.
it('B01: zwei identische Abläufe stimmen an Kontrollpunkten überein, Abweichungen nennen Tick und Feld', { timeout: 180000 }, () => {
  const a = twin(),
    b = twin()
  expect(firstDifference(0, stateOf(a.w), stateOf(b.w))).toBeNull()
  let at = 0
  for (const tick of [600, 1800, 3600, 6000, 9000, 12000, LONG_RUN]) {
    run(a.w, tick - at)
    run(b.w, tick - at)
    at = tick
    expect(firstDifference(a.w.tick, stateOf(a.w), stateOf(b.w)), 'Kontrollpunkt ' + tick).toBeNull()
  }
  // Negativtest 1: eine Reservierung ändert sich, sobald der LKW im Werk lädt.
  const ref = twin(),
    drift = twin()
  run(ref.w, 2600)
  run(drift.w, 2600)
  expect(firstDifference(ref.w.tick, stateOf(ref.w), stateOf(drift.w))).toBeNull()
  let tick = ref.w.tick
  while (!drift.w.orders.some((o) => (o.reservation.iron_plate ?? 0) > 0) && tick < 12000) {
    ref.w.step()
    drift.w.step()
    tick++
  }
  const loading = drift.w.orders.find((o) => (o.reservation.iron_plate ?? 0) > 0)!
  expect(firstDifference(tick, stateOf(ref.w), stateOf(drift.w))).toBeNull()
  const reference = stateOf(ref.w)
  loading.reservation.iron_plate = loading.reservation.iron_plate! + 1
  expect(firstDifference(tick, reference, stateOf(drift.w))).toEqual({
    tick,
    field: `freight.orders.${loading.id}.reservation.iron_plate`,
  })
  // Negativtest 2: eine Restzeit ändert sich (Arbeitsauftrag einer Maschine im Werk).
  const clocks = [twin(), twin()]
  run(clocks[0].w, 300)
  run(clocks[1].w, 300)
  const before = stateOf(clocks[0].w)
  expect(firstDifference(clocks[1].w.tick, before, stateOf(clocks[1].w))).toBeNull()
  const working = clocks[1].w.sorted().find((x) => x.job && x.job.remaining > 1)!
  working.job!.remaining -= 1
  expect(firstDifference(clocks[1].w.tick, before, stateOf(clocks[1].w))).toEqual({
    tick: 300,
    field: `buildings.${working.id}.job.remaining`,
  })
})
