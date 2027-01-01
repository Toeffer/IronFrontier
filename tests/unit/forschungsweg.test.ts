import { describe, expect, it } from 'vitest'
import { catalog, kinds, type Kind, type Tech } from '../../src/data/catalog'
import { buildingTechs, implemented, itemTechs, nextTech, unlocks } from '../../src/data/tech'
import { decode, encode } from '../../src/persistence/schema'
import { energyGoal, SessionWorld } from '../../src/simulation/objectives'
import { nextResearch } from '../../src/ui/planetary-goal'
import { newWorldDraft, readNewWorld } from '../../src/ui/new-world'

function city() {
  const read = readNewWorld({ ...newWorldDraft(), size: 'standard', seed: '2', profile: 'civilization' })
  if ('error' in read) throw Error(read.error)
  return new SessionWorld(true, 'industrial', read.spec, true)
}
const worlds: [string, () => SessionWorld][] = [
  ['Klassik', () => new SessionWorld()],
  ['Industrie', () => new SessionWorld(true, 'industrial')],
  ['Zivilisation', city],
]
const buildings = (w: SessionWorld, tech: Tech) =>
  buildingTechs(tech, kinds.filter((k) => w.unlockOf(k) === tech).map((k) => w.buildCost(k)), w.researched, w.recipes, w.techs)

describe.each(worlds)('D-111 %s', (_, make) => {
  it('führt zu jeder Forschung einen Weg, auf dem immer alles Nötige schon erforscht ist', () => {
    for (const goal of implemented) {
      const w = make()
      w.researched = []
      for (let steps = 0; !w.researched.includes(goal); steps++) {
        expect(steps).toBeLessThan(implemented.length)
        const next = nextTech([goal], w.researched, w.recipes, w.techs)!
        expect(w.researched).not.toContain(next)
        for (const p of w.techs[next].requires) expect(w.researched).toContain(p)
        expect(itemTechs(w.techs[next].cost, w.researched, w.recipes)).toEqual([])
        w.researched.push(next)
      }
      expect(nextTech([goal], w.researched, w.recipes, w.techs)).toBeUndefined()
    }
  })
  it('nennt beim Koksofen und bei der Brennstoffanlage die Forschung für ihre Baukosten, bis sie erforscht ist', () => {
    const w = make()
    w.researched = []
    expect(buildings(w, 'coal_processing')).toEqual(['civil_works'])
    expect(buildings(w, 'nuclear_fuel')).toContain('programmable_control')
    w.researched = ['civil_works', 'programmable_control']
    expect(buildings(w, 'coal_processing')).toEqual([])
    expect(buildings(w, 'nuclear_fuel')).not.toContain('programmable_control')
  })
})

it('D-111: nach dem Energieauftrag nennt die Zeile den Weg zum Versorgungshub, nicht den gesperrten Bau', () => {
  const w = new SessionWorld()
  w.researched = implemented.slice(0, implemented.indexOf('advanced_alloys'))
  w.researched = w.researched.filter((t) => t !== 'regional_dispatch')
  expect(nextTech(itemTechs(energyGoal, w.researched), w.researched)).toBe('advanced_alloys')
  w.researched.push('advanced_alloys', 'grid_storage')
  expect(nextTech(itemTechs(energyGoal, w.researched), w.researched)).toBeUndefined()
  expect(w.canBuild('supply_hub')).toBe(false)
  expect(nextResearch(w, 'settlement_services')).toBe('Regionale Disposition erforschen (für Siedlungsversorgung)')
  w.researched.push('regional_dispatch')
  expect(nextResearch(w, 'settlement_services')).toBe('Siedlungsversorgung erforschen')
  w.researched.push('settlement_services')
  expect(nextResearch(w, 'settlement_services')).toBe('')
  expect(w.canBuild('supply_hub')).toBe(true)
})

describe('D-111 Zivilisation: Forschungsliste', () => {
  const w = city()
  const list = Object.keys(w.techs) as Tech[]
  it('steht nach Fachkräften sortiert, jede Voraussetzung vor ihrer Forschung, die Siedlung am Anfang', () => {
    expect(list.map((t) => w.techs[t].people)).toEqual(list.map((t) => w.techs[t].people).sort((a, b) => a - b))
    list.forEach((t, i) => w.techs[t].requires.forEach((p) => expect(list.indexOf(p), t + ' vor ' + p).toBeLessThan(i)))
    expect(list.indexOf('settlement_services')).toBeLessThan(5)
    expect(list.indexOf('housing')).toBeLessThan(8)
  })
  it('verspricht nur, was es in diesem Profil gibt', () => {
    const offer = (t: Tech) => unlocks(t, (k: Kind) => (w.offers(k) ? w.unlockOf(k) : undefined), w.recipes, w.techs[t].extras).join(' · ')
    expect(offer('settlement_services')).toBe('Versorgungshub · Versorgungshub gründet die Siedlung, auch direkt am Werk')
    expect(offer('industrial_mastery')).toBe('Voraussetzung für Polymere')
    expect(offer('civic_industry')).toContain('Siedlungen über 200 Einwohner verlangen Konsumgüter')
    expect(offer('polymers')).not.toContain(catalog.polymer_depot.label)
    for (const t of implemented) expect(offer(t)).not.toBe('')
  })
  it('bietet das Polymer-Lieferdepot nicht an, lädt aber Stände, in denen schon eines steht', () => {
    const old = city()
    expect(old.offers('polymer_depot')).toBe(false)
    expect(new SessionWorld().offers('polymer_depot')).toBe(true)
    old.researched = Object.keys(old.techs) as Tech[]
    old.inventory = { steel_plate: 50, steel_beam: 50, frame: 50 }
    const c = old.spec.width / 2
    let placed = ''
    for (let x = c - 8; x < c + 8 && placed !== 'ok'; x++)
      for (let z = c - 8; z < c + 8 && placed !== 'ok'; z++)
        placed = old.place({ x, z, rotation: 0, left: false, kind: 'polymer_depot' }, { x, z, range: 6, px: x * old.spec.cellMeters, pz: (z + 3) * old.spec.cellMeters })
    expect(placed).toBe('ok')
    const at = (old.spec.width / 2) * old.spec.cellMeters
    const { world } = decode(encode(old, { x: at, y: 1.75, z: at, yaw: 0, pitch: 0 }))
    expect([...world.buildings.values()].map((b) => b.kind)).toContain('polymer_depot')
  })
})
