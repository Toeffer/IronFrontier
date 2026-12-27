import type { SessionWorld } from '../simulation/objectives'
import { planetaryGoalMinutes, planetaryPairs } from '../simulation/planetary-goal'
import { settlementGoal, settlementRegions } from '../simulation/settlement'
import { regions } from '../data/regions'

const pairs = { homeEast: 'Werk ↔ Ost', homeNorth: 'Werk ↔ Nord', eastNorth: 'Ost ↔ Nord' }

export function planetaryComplete(w: SessionWorld) {
  return w.planetaryGoal?.minutes === planetaryGoalMinutes
}

function prerequisite(w: SessionWorld) {
  if (w.settlements.find((s) => s.region === 'east')?.goal?.minutes !== settlementGoal.minutes)
    return 'Siedlungsauftrag in der Ostregion abschließen'
  if (!w.researched.includes('planetary_coordination')) return 'Planetare Koordination erforschen'
  // The planetary goal asks for the east and north settlements in every profile; the civilization home settlement is extra.
  const missing = settlementRegions.filter((id) => id !== 'home').find((id) => !w.settlements.find((s) => s.region === id)?.hub)
  return missing ? 'Versorgungshub in der ' + regions[missing].label + ' bauen' : ''
}

export function planetaryProgress(w: SessionWorld) {
  if (planetaryComplete(w)) return 'Planetarer Auftrag abgeschlossen'
  const next = prerequisite(w)
  if (next) return 'Planetarer Auftrag · ' + next
  const count = Object.keys(w.planetaryGoal?.last ?? {}).length
  return 'Planetarer Auftrag · ' + (w.planetaryGoal?.minutes ?? 0) + '/' + planetaryGoalMinutes +
    ' volle Minuten · ' + (count ? count === 1 ? '2/3 Regionen' : '3/3 Regionen' : '0/3 Regionen') + ' · M Details'
}

export function planetaryPanel(w: SessionWorld) {
  if (planetaryComplete(w))
    return '<strong>Planetarer Auftrag abgeschlossen</strong><p>Beide Siedlungen waren 20 Minuten versorgt. Alle drei Regionen haben Waren oder Strom ausgetauscht.</p>'
  const next = prerequisite(w)
  const last = w.planetaryGoal?.last
  const count = Object.keys(last ?? {}).length
  const minutes = w.planetaryGoal?.minutes ?? 0
  const links = planetaryPairs.map((id) => '<span' + (last?.[id] ? ' class="supplied"' : '') + '>' +
    pairs[id] + (last?.[id] ? ' ✓' : ' · offen') + '</span>').join('')
  const reason = w.settlements.flatMap((s) => {
    const q = s.last
    if (!q) return []
    const items = [q.food < 100 && 'Nahrung', q.potable_water < 100 && 'Trinkwasser',
      q.power < 100 && 'Strom', q.consumer_goods !== 100 && 'Konsumgüter'].filter(Boolean)
    return items.length ? [regions[s.region].label + ' · ' + items.join(', ')] : []
  })
  return '<strong>Planetarer Auftrag</strong>' +
    '<p>Versorge beide Siedlungen 20 volle Minuten ohne Unterbrechung. In dieser Zeit müssen alle drei Regionen Waren oder Strom austauschen. Zwei verschiedene Verbindungen genügen.</p>' +
    (next ? '<p class="warning">' + next + '</p>' :
      '<div class="planetary-meter"><progress aria-label="Versorgte Minuten" max="' + planetaryGoalMinutes +
      '" value="' + minutes + '"></progress><b>' + minutes + '/' + planetaryGoalMinutes + ' volle Minuten</b></div>' +
      '<div class="planetary-links">' + links + '</div>' +
      (reason.length ? '<p class="warning">Letzte Minute unterversorgt · ' + reason.join(' / ') + '</p>' : '') +
      (count < 2 ? '<small>Es zählen entladene Waren zwischen Regionen und tatsächlich übertragener Strom. ' +
        (minutes === planetaryGoalMinutes - 1 ? 'Ohne zweite Verbindung bleibt der Zähler bei 19, bis die letzten 20 Minuten alle Bedingungen erfüllen.' :
          'Prüfe Fahrwege, Fahrzeuge und die Überlandleitungen.') + '</small>' : ''))
}
