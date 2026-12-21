import type { SessionWorld } from './objectives'
import type { GuideStep } from './guide'
import { equipment, operations, standsOf } from './fieldwork'
import { catalog, describe, shortfall, total, type Bag } from '../data/catalog'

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
      i = list.findIndex(([x, z], n) => !w.at(x, z) && w.work.cuts[n] <= w.tick)
    return i < 0 ? { stage: 'gather', title: 'Biomasse nachwachsen lassen', instruction: 'Sträucher treiben nach 90 s wieder aus. Halte mindestens einen Standort frei.' }
      : gather('Biomasse ernten', list[i][0], list[i][1], 'Niederwald')
  }
  function craft(instruction: string): GuideStep {
    return { stage: 'craft', title: 'Feldwerkstatt öffnen · Tab', instruction }
  }
  if (job) return craft((operations(w).find((o) => o.id === job.id)?.label ?? '') + ' · noch ' + job.count + ' · ' + (job.ticks / 10).toFixed(1) + ' s')
  if (!w.flags.gathered) return gather('Eisenerz schlagen', 24, 31, 'Eisenflöz')
  if (stage < 2 && !bag.biomass) return plants()
  if (stage === 0) return (bag.biomass ?? 0) < 2 ? plants() : craft('Montiere die Klappwerkbank aus zwei Bündeln Biomasse.')
  if (stage === 1) return (bag.limestone ?? 0) < 4 ? gather('Vier Kalksteine abbauen', 40, 20, 'Kalkstein') : craft('Baue den Feldofen mit Meiler.')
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
        const z = w.at(24, 31) ? 30 : 31
        if (w.at(24, z)) return craft('Entnimm Eisenerz am Miner mit E oder baue am zweiten Vorkommen im Nordwesten ab.')
        return gather('Eisenerz für die Werkstatt', 24, z, 'Eisenflöz')
      }
      if (!charcoal) return bag.biomass ? craft('Stelle im Meiler Holzkohle für den Ofen her.') : plants()
      return craft('Schmilz Eisenerz. Mit „Bis zu 10 ×“ arbeitest du in Serie.')
    }
    if (need.copper_wire) {
      if (bag.copper_ingot) return craft('Ziehe Kupferdraht für Generator, Mast und Leitungen.')
      if (!bag.copper_ore) return gather('Kupfererz abbauen', 38, 31, 'Kupferflöz')
      if (!charcoal) return bag.biomass ? craft('Erzeuge Holzkohle im Meiler.') : plants()
      return craft('Schmilz Kupfererz für den Leitungsbau.')
    }
  }
  if (stage === 2) return craft('Rüste die Werkbank mit zwei Eisenbarren zur Metallwerkbank auf.')
  if (!generator || !miner) return null
  if (!pole) return { stage: 'build', title: 'Strommast bauen', instruction: 'Wähle im Baukatalog (B) den Strommast. Setze ihn neben die Eisenlinie.' }
  if (!w.grid(miner)?.generators.length && !bag.copper_wire) {
    if (bag.copper_ingot) return craft('Ziehe Draht für die Leitungen. Jeder angefangene Abschnitt von 8 m kostet einen Draht.')
    if (!bag.copper_ore) return gather('Kupfer für Stromleitungen', 38, 31, 'Kupferflöz')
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
