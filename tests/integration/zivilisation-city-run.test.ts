import { expect, it } from 'vitest'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { depositAt } from '../../src/core/terrain-access'
import { cityAlloys, cityArrival, cityChips, cityElectric, cityFood, cityIndustry, cityOil, cityReactor, cityRun, citySettle, cityStocked, cityTruck, cityWealth, type CityRun } from '../fixtures/city-run'
import type { RunSave } from '../fixtures/civilization-run'
import { decode, encode } from '../../src/persistence/schema'
import { settlementWarnings } from '../../src/simulation/settlement'

// ZIVILISATION2.md, „Messbare Ziele“, gespielt auf der Standardkarte (Startwert 2) nach den Stadtregeln (D-101), ohne
// geschenkte Waren. Die Zeitleiste geht mit IRON_FRONTIER_CIV_TIMELINE in die Ausgabe.
const minutes = (t: number) => t / 600
const at = (r: CityRun, step: string) => {
  const m = r.marks.find((e) => e.step.startsWith(step))
  if (!m) throw Error('Schritt fehlt in der Zeitleiste: ' + step)
  return minutes(m.tick)
}
function timeline(r: CityRun) {
  const text = (t: number) => minutes(t).toFixed(1).replace('.', ',')
  return ['| Spielminute | Schritt |', '|---:|---|', ...r.marks.map((m) => '| ' + text(m.tick) + ' | ' + m.step + ' |'),
    ...r.waits.map((x) => '| ' + text(x.from) + ' | wartet ' + text(x.ticks) + ' min: ' + x.what + ' |')].join('\n')
}

it('D-101: Standardkarte vom leeren Start bis zur ersten LKW-Lieferung: vor Minute 100, fast nichts von Hand, kein Leerlauf', () => {
  const r = cityRun()
  for (const stage of [cityArrival, citySettle, cityIndustry, cityOil, cityTruck]) stage(r)
  if (process.env.IRON_FRONTIER_CIV_TIMELINE) console.log(timeline(r))
  expect(at(r, 'erster LKW')).toBeLessThan(100)
  expect(at(r, 'erste LKW-Lieferung')).toBeLessThan(100)
  expect((r.hand.limestone ?? 0) + (r.hand.concrete ?? 0)).toBeLessThanOrEqual(100)
  expect(r.waits).toEqual([])
  expect(r.w.skilled).toBeGreaterThanOrEqual(40)
}, 300_000)

// Der ganze Weg bis zum ersten nötigen Reaktor dauert rund 25 Minuten Rechenzeit und läuft deshalb nur auf Wunsch:
// IRON_FRONTIER_CIV_FULL=1 spielt ihn vom leeren Start, IRON_FRONTIER_CIV_SAVE=1 legt zusätzlich seinen Endstand als
// Fixture und die Spielstände für den Spieltest ab. Der Test darunter prüft dieselben Zielwerte in jedem Lauf am Endstand.
const saved = new URL('../fixtures/civilization-city.json', import.meta.url)
const homeCoal = (r: CityRun) => r.w.stock.yieldable(depositAt(r.w.spec, 58 + r.shift, 58 + r.shift)!.id)!
const reactorOf = (r: CityRun) => [...r.w.buildings.values()].find((b) => b.kind === 'reactor')!
function targets(r: CityRun) {
  expect(at(r, 'erster LKW')).toBeLessThan(100)
  expect((r.hand.limestone ?? 0) + (r.hand.concrete ?? 0)).toBeLessThanOrEqual(100)
  expect(r.waits).toEqual([])
  expect(at(r, '250 versorgte Einwohner')).toBeLessThan(at(r, 'erster Reaktor läuft'))
  // Die Kohle am Werk hat bis zur Stadt gereicht (cityWealth prüft das unten), jetzt ist sie leer.
  expect(homeCoal(r)).toBeLessThan(1000)
  expect(r.w.status(reactorOf(r))).toBe('Liefert Strom')
}
it.skipIf(!process.env.IRON_FRONTIER_CIV_FULL)('Standardkarte vom leeren Start bis zum ersten nötigen Reaktor, ohne geschenkte Waren', () => {
  const r = cityRun(),
    keep = (name: string) => process.env.IRON_FRONTIER_CIV_SAVE && writeFileSync(new URL('../../docs/zivilisation/spielstaende/' + name + '.json', import.meta.url), r.save().raw)
  cityArrival(r)
  citySettle(r)
  keep('siedlung-2')
  for (const stage of [cityIndustry, cityOil, cityTruck]) stage(r)
  keep('lkw-2')
  for (const stage of [cityFood, cityElectric, cityChips, cityAlloys, cityWealth]) stage(r)
  expect(homeCoal(r)).toBeGreaterThan(0)
  cityReactor(r)
  console.log(timeline(r))
  if (process.env.IRON_FRONTIER_CIV_SAVE) writeFileSync(saved, JSON.stringify(r.save()) + '\n')
  targets(r)
  cityStocked(r)
  keep('stadt')
}, 3_600_000)

it('der Endstand des Durchlaufs erfüllt die Zielwerte, und die Stadt braucht ihren Reaktor', () => {
  const save = JSON.parse(readFileSync(saved, 'utf8')) as RunSave,
    grid = (r: CityRun) => [...r.w.gridPlan].map(([id, p]) => ({ served: p.served, load: r.w.gridLoad.get(id)! }))[0]
  const r = cityRun(save)
  targets(r)
  const people = r.w.settlements[0].population
  r.run(6000)
  expect(r.w.status(reactorOf(r))).toBe('Liefert Strom')
  expect(grid(r).served).toBe(grid(r).load)
  expect(r.w.settlements[0].population).toBeGreaterThanOrEqual(people)
  // Dieselbe Stadt ohne Reaktor: Die Kohle reicht nicht mehr, nach 20 Minuten fehlt Strom.
  const without = cityRun(save),
    reactor = reactorOf(without)
  Object.assign(reactor, { input: {}, output: {} })
  delete reactor.burn
  expect(without.w.demolish(reactor.id, 0)).toBe('ok')
  without.run(12000)
  expect(grid(without).served).toBeLessThan(grid(without).load)
}, 300_000)

it('Spieltest: die Stadt läuft 25 Minuten ohne Mangel, wenn der Spieler in Minute 10 die Wärmepumpen bringt', () => {
  const { world: w } = decode(readFileSync(new URL('../../docs/zivilisation/spielstaende/stadt.json', import.meta.url), 'utf8')),
    s = w.settlements[0],
    hub = w.buildings.get(s.hub!)!
  for (let minute = 1; minute <= 25; minute++) {
    for (let i = 0; i < 600; i++) w.step()
    expect(settlementWarnings(w), 'Minute ' + minute).toEqual([])
    if (minute !== 10) continue
    // Ohne sie reicht die Kohle aus dem Osten (60 je Minute) ab Minute 19 nicht mehr.
    const shelf = w.sorted().find((b) => b.kind === 'storage' && b.input.heat_pump)!
    expect(shelf.input).toEqual({ heat_pump: 8 })
    Object.assign(hub.input, shelf.input)
    shelf.input = {}
  }
  expect(s.heatPumps).toBe(8)
  expect(w.skilled).toBe(s.population)
  expect(w.status(w.sorted().find((b) => b.kind === 'reactor')!)).toBe('Liefert Strom')
}, 300_000)

const games = new URL('../../docs/zivilisation/spielstaende/', import.meta.url)
it.each(readdirSync(games))('Spieltest: %s lädt, bleibt beim Speichern gleich und spielt weiter', (file) => {
  const { world, pose } = decode(readFileSync(new URL(file, games), 'utf8'))
  // Partien aus Runde 1 behalten ihre Regeln, die neuen spielen nach den Stadtregeln.
  expect(world.cityRules).toBe(!['siedlung.json', 'lkw.json'].includes(file))
  expect(encode(decode(encode(world, pose)).world, pose)).toBe(encode(world, pose))
  const people = world.settlements[0].population
  for (let i = 0; i < 600; i++) world.step()
  expect(world.settlements[0].population).toBeGreaterThanOrEqual(people)
})
