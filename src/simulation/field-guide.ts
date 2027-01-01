import { wayTo } from '../core/planet-ground'
import { natural } from '../core/world-spec'
import type { SessionWorld } from './objectives'
import type { GuideStep } from './guide'
import { equipment, operations, standsOf } from './fieldwork'
import { depositCells, deposits, spawnPose } from '../core/terrain-access'
import { catalog, describe, shortfall, total, type Bag, type Item } from '../data/catalog'

// V0.10 H00: Zielzelle je Welt und Kenntnisstand — der Bestand behält seine festen Flöze (24,31)/(40,20)/(38,31);
// neue Welten nennen die nächste freie Zelle einer bekannten, nicht erschöpften Lagerstätte der Ware und sonst kein
// Ziel. Unbekannte oder leere Lagerstätten werden nie als Ziel genannt.
function oreCell(w: SessionWorld, item: Item, legacy: { x: number; z: number }): { x: number; z: number } | null {
  if (!natural(w.spec)) return legacy
  const spawn = spawnPose(w.spec),
    cm = w.spec.cellMeters
  let best: { cell: { x: number; z: number }; distance: number } | null = null
  for (const d of deposits(w.spec)) {
    if (d.item !== item || w.exploration.depositState(d.id) === 'unknown') continue
    if ((w.stock.yieldable(d.id) ?? 0) <= 0) continue
    for (const c of depositCells(d)) {
      if (w.at(c.x, c.z)) continue
      const way = wayTo(w.spec, spawn, { x: (c.x + 0.5) * cm, z: (c.z + 0.5) * cm }),
        distance = Math.hypot(way.dx, way.dz)
      if (!best || distance < best.distance) best = { cell: c, distance }
    }
  }
  return best?.cell ?? null
}

export function fieldGuide(w: SessionWorld): GuideStep | null {
  const step = fieldStep(w)
  if (!step) return null
  const needs = fieldGoal(w)
  return total(needs) ? { ...step, needs } : step
}
// The next equipment stage, then generator, miner and pole: the same order as the guide.
function fieldGoal(w: SessionWorld): Bag {
  const { stage } = w.work
  if (stage < 3) return equipment[stage].input
  const found = w.sorted()
  const has = (kind: string) => found.some((b) => b.kind === kind)
  return !has('generator') ? catalog.generator.cost : !has('miner') ? catalog.miner.cost
    : !has('power_pole') ? catalog.power_pole.cost : {}
}
function fieldStep(w: SessionWorld): GuideStep | null {
  if (!w.foundations || !w.guide.enabled || !w.guide.zoomed || w.guideComplete) return null
  const { stage, charcoal, job } = w.work
  const bag = w.inventory
  function gather(title: string, x: number, z: number, label: string): GuideStep {
    return { stage: 'gather', title, instruction: 'Aus höchstens 4 m anvisieren und E halten. Rechtsklick beendet den Baumodus.',
      target: { x, z, label } }
  }
  function plants(): GuideStep {
    // V0.10 E01: die Standorte gehören zur geladenen Welt (Bestand feste Liste, 'world' aus dem Biom).
    const list = standsOf(w.spec),
      free = (n: number) => !w.at(list[n][0], list[n][1]) && w.work.cuts[n] <= w.tick
    let i = -1
    if (!natural(w.spec)) i = list.findIndex((_, n) => free(n))
    else {
      // The list of a generated world runs along the map edge first: name the free stand nearest to the start.
      const spawn = spawnPose(w.spec),
        cm = w.spec.cellMeters
      let best = Infinity
      for (let n = 0; n < list.length; n++) {
        const distance = Math.hypot((list[n][0] + 0.5) * cm - spawn.x, (list[n][1] + 0.5) * cm - spawn.z)
        if (distance >= best || !free(n)) continue
        best = distance
        i = n
      }
    }
    return i < 0 ? { stage: 'gather', title: 'Biomasse nachwachsen lassen', instruction: 'Sträucher treiben nach 90 s wieder aus. Halte mindestens einen Standort frei.' }
      : gather('Biomasse ernten', list[i][0], list[i][1], 'Niederwald')
  }
  function craft(instruction: string): GuideStep {
    return { stage: 'craft', title: 'Feldwerkstatt öffnen · Tab', instruction }
  }
  // V0.10 H00: Erzziele passend zu Welt und Kenntnisstand; ohne bekanntes, freies Vorkommen führt der Schritt zur Erkundung.
  function gatherOre(item: Item, legacy: { x: number; z: number }, title: string, label: string): GuideStep {
    const cell = oreCell(w, item, legacy)
    return cell
      ? gather(title, cell.x, cell.z, label)
      : {
          stage: 'gather',
          title: 'Vorkommen suchen',
          instruction: 'Erkunde die Umgebung: Laufen deckt Zellen und Karte auf; bekannte Lager zeigt die Karte (M) und der Scanner.',
        }
  }
  if (job) return craft((operations(w).find((o) => o.id === job.id)?.label ?? '') + ' · noch ' + job.count + ' · ' + (job.ticks / 10).toFixed(1) + ' s')
  if (!w.flags.gathered) return gatherOre('iron_ore', { x: 24, z: 31 }, 'Eisenerz schlagen', 'Eisenflöz')
  if (stage < 2 && !bag.biomass) return plants()
  if (stage === 0) return (bag.biomass ?? 0) < 2 ? plants() : craft('Montiere die Klappwerkbank aus zwei Bündeln Biomasse.')
  if (stage === 1) return (bag.limestone ?? 0) < 4 ? gatherOre('limestone', { x: 40, z: 20 }, 'Vier Kalksteine abbauen', 'Kalkstein') : craft('Baue den Feldofen mit Meiler.')
  const found = w.sorted()
  const generator = found.find((b) => b.kind === 'generator')
  const miner = found.find((b) => b.kind === 'miner')
  const pole = found.find((b) => b.kind === 'power_pole')
  const needed: Bag = stage < 3 ? { iron_ingot: 2 } : !generator ? catalog.generator.cost
    : !miner ? catalog.miner.cost : !pole ? catalog.power_pole.cost : {}
  const need = shortfall(bag, needed)
  if (total(need)) {
    if (need.iron_ingot || need.iron_plate || need.iron_rod) {
      const part = need.iron_rod ? w.recipes.make_rod : w.recipes.make_plate
      if ((bag.iron_ingot ?? 0) >= (part.input.iron_ingot ?? 0) && stage >= 3)
        return craft('Fertige die fehlenden Bauteile. Es fehlen ' + describe(need) + '.')
      if (!bag.iron_ore) {
        const cell = oreCell(w, 'iron_ore', w.at(24, 31) ? { x: 24, z: 30 } : { x: 24, z: 31 })
        if (!cell) return craft('Entnimm Eisenerz am Miner mit E oder erkunde ein neues Eisenvorkommen.')
        if (w.at(cell.x, cell.z)) return craft('Entnimm Eisenerz am Miner mit E oder baue am zweiten Vorkommen im Nordwesten ab.')
        return gather('Eisenerz für die Werkstatt', cell.x, cell.z, 'Eisenflöz')
      }
      if (!charcoal) return bag.biomass ? craft('Stelle im Meiler Holzkohle für den Ofen her.') : plants()
      return craft('Schmilz Eisenerz. Mit „Bis zu 10 ×“ arbeitest du in Serie.')
    }
    if (need.copper_wire) {
      if (bag.copper_ingot) return craft('Ziehe Kupferdraht für Generator, Mast und Leitungen.')
      if (!bag.copper_ore) return gatherOre('copper_ore', { x: 38, z: 31 }, 'Kupfererz abbauen', 'Kupferflöz')
      if (!charcoal) return bag.biomass ? craft('Erzeuge Holzkohle im Meiler.') : plants()
      return craft('Schmilz Kupfererz für den Leitungsbau.')
    }
  }
  if (stage === 2) return craft('Rüste die Werkbank mit zwei Eisenbarren zur Metallwerkbank auf.')
  if (!generator || !miner) return null
  if (!pole) return { stage: 'build', title: 'Strommast bauen', instruction: 'Wähle im Baukatalog (B) den Strommast. Setze ihn neben die Eisenlinie.' }
  if (!w.grid(miner)?.generators.length && !bag.copper_wire) {
    if (bag.copper_ingot) return craft('Ziehe Draht für die Leitungen. Jeder angefangene Abschnitt von 8 m kostet einen Draht.')
    if (!bag.copper_ore) return gatherOre('copper_ore', { x: 38, z: 31 }, 'Kupfer für Stromleitungen', 'Kupferflöz')
    if (!charcoal) return bag.biomass ? craft('Erzeuge Holzkohle im Meiler.') : plants()
    return craft('Schmilz Kupfererz für die Stromleitungen.')
  }
  if (!generator.burn && !generator.input.biomass && !w.powered(miner)) {
    if (!bag.biomass) return plants()
    return { stage: 'repair', title: 'Biomasse nachfüllen', instruction: 'Öffne den Generator mit E und fülle den Brennstoffpuffer.',
      target: { x: generator.x, z: generator.z, label: 'Biomassegenerator' } }
  }
  return null
}
