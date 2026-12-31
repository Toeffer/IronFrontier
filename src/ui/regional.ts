import { kitContents, names, type Item } from '../data/catalog'
import { fluidNames, isFluid } from '../data/fluids'
import { worldItems } from '../data/civilization'
import { regions, type Region } from '../data/regions'
import type { SessionWorld } from '../simulation/objectives'
import { defaultRecipe } from '../simulation/planner'
import { regionalPlan, regionalProduction } from '../simulation/regional'
import { forecastMinutes, settlementRegionsOf, supplyForecast } from '../simulation/settlement'
import { planetaryPanel } from './planetary-goal'
import { powerText } from '../simulation/energy'

const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 2 })
const option = (id: string, label: string, selected: boolean) =>
  '<option value="' + id + '"' + (selected ? ' selected' : '') + '>' + label + '</option>'

// Keep form controls mounted while the simulation and readouts refresh.
export function regionalMenu(w: SessionWorld, here: Region) {
  if (!w.researched.includes('interregional_exchange')) return ''
  const rows = regionalPlan(w)
  const coordination = w.researched.includes('planetary_coordination') ?
    '<details id="coordination"><summary>Planetare Koordination · Nachschub für ' + forecastMinutes + ' Minuten</summary>' +
    '<div id="planetary-status"></div><div id="supply-forecast"></div><small>Die Prognose berücksichtigt Wachstum bei voller Versorgung. Sie zählt nur Vorräte im Hub. ' +
    'Laufende Lieferungen und Wasserzufluss decken den angezeigten Bedarf mit ab.</small>' +
    '<small>Die Montageanlage packt ' + kitContents.food + ' Nahrung und ' + kitContents.consumer_goods +
    ' Konsumgüter zusammen. Wähle Versorgungspaket als Fracht und am Ausgang des Zieldepots. Ein Band zum Hub genügt.</small></details>' : ''
  return coordination + '<details id="regional-menu"><summary>Regionalaufträge und Produktionsplaner · ' + rows.length +
    (rows.length === 1 ? ' Fernstrecke' : ' Fernstrecken') + '</summary>' +
    '<h2>Regionalterminal</h2>' +
    '<small>Ein Infrastrukturmodul aus der Montageanlage rüstet eine Strecke nach. Das Terminal prüft den Zielbestand jede Spielminute. ' +
    'Es ersetzt die Abfahrtsregel, bis du es wieder abbaust. Fahrzeiten und Ladekapazitäten gelten weiter.</small>' +
    (rows.length ? rows.map((r) =>
      '<article><strong>#' + r.id + ' · ' + regions[r.from].label + ' → ' + regions[r.to].label + ' · ' +
      (r.item ? names[r.item] : 'Mischfracht') + '</strong><div id="route-info-' + r.id + '"></div>' +
      (r.settlement ? '<small>Der Hub der ' + regions[r.settlement].label + ' steuert die Abfahrt.</small>' :
        !r.item ? '<small>Für ein Terminal eine Strecke mit fester Ware anlegen.</small>' :
        '<div class="stats-filter"><label>Zielbestand <input type="number" id="terminal-' + r.id +
        '" min="1" max="' + r.capacity + '" required value="' + (r.goal ?? 100) + '"></label>' +
        '<button data-act="terminal-set/' + r.id + '">Zielbestand übernehmen</button>' +
        '<button data-act="terminal-remove/' + r.id + '">Terminal abbauen</button></div>' +
        '<small class="warning" role="status" id="terminal-message-' + r.id + '"></small>') +
      '</article>').join('') :
      '<p>Verbinde zwei Regionen mit Straße oder Gleis. Lege im Startdepot eine Strecke für eine feste Ware an und weise ein Fahrzeug zu.</p>') +
    '<h2>Regionaler Produktionsplaner</h2><div class="stats-filter"><label>Region <select id="regional-region">' +
    w.regionsUnlocked.map((r) => option(r, regions[r].label, r === here)).join('') +
    '</select></label><label>Produkt <select id="regional-item">' +
    worldItems(w.cityRules).filter((k) => defaultRecipe(k, w.recipes)).map((k) => option(k, names[k], k === 'food')).join('') +
    '</select></label><label>Stück/min <input id="regional-rate" type="number" min="0.1" max="2400" step="0.1" required value="10"></label>' +
    '</div><div id="regional-result"></div></details>'
}

function productionText(menu: HTMLElement, w: SessionWorld) {
  const region = menu.querySelector<HTMLSelectElement>('#regional-region')!.value as Region
  const item = menu.querySelector<HTMLSelectElement>('#regional-item')!.value as Item
  const rate = menu.querySelector<HTMLInputElement>('#regional-rate')!
  if (!rate.validity.valid) return 'Eine Rate von 0,1 bis 2400 Stück/min eingeben.'
  const p = regionalProduction(w, region, item, rate.valueAsNumber)
  const materials = p.inputs.map((input) => {
    const name = isFluid(input.name) ? fluidNames[input.name] : names[input.name]
    return '<li>' + name + ' · ' + fmt(input.perMin) + (isFluid(input.name) ? ' L/min' : '/min') +
      (input.regions.includes(region) ? ' · lokal verfügbar' : ' · <span class="warning">' +
        (input.regions.length ? 'Bezug aus ' + input.regions.map((r) => regions[r].label).join(' oder ') : 'Kein erschlossenes Vorkommen') +
        '</span>') + '</li>'
  })
  for (const [k, n] of Object.entries({ ...p.external, ...p.externalFluids })) {
    const label = isFluid(k) ? fluidNames[k] : names[k as Item]
    materials.push('<li>' + label + ' · ' + fmt(n) + (isFluid(k) ? ' L/min' : '/min') + ' · Nebenprodukt oder Zulieferung nötig</li>')
  }
  return '<p>Produktion ' + fmt(p.produced) + '/min · Verbrauch ' + fmt(p.consumed) + '/min · ' +
    (p.warming ? 'Messung läuft' : 'letzte 5 min') + '</p><small>Lokale Fertigung mit Standardrezepten · geplanter Bedarf ' + powerText(p.power, w.energySpec) + '</small>' +
    '<table class="stats"><thead><tr><th>Rezept</th><th>Gebaut / nötig</th><th>Betrieb</th></tr></thead><tbody>' +
    p.machines.map((m) => '<tr><td>' + w.recipes[m.recipe].label + '</td><td>' + m.installed + ' / ' + m.required +
      '</td><td>' + (m.installed < m.required ? '<span class="warning">Es ' + (m.required - m.installed === 1 ? 'fehlt ' : 'fehlen ') +
        (m.required - m.installed) + '</span> ' : '') +
      Object.entries(m.states).map(([state, count]) => count + ' × ' + state).join(', ') + '</td></tr>').join('') +
    '</tbody></table><ul class="plan-list">' + materials.join('') + '</ul>'
}

function forecastText(w: SessionWorld) {
  return settlementRegionsOf(w).map((region) => {
    const f = supplyForecast(w, region)
    const title = '<strong>' + regions[region].label + '</strong>'
    if (!f) return '<article>' + title + '<p>Versorgungshub errichten</p></article>'
    return '<article>' + title + '<p>' + f.population + ' → ' + f.people + ' Einwohner · ' +
      f.full + ' min durchgehend versorgt</p>' +
      (f.powered ? 'Strom vorhanden' : '<span class="warning">Stromversorgung prüfen</span>') +
      '<p>Noch nötig</p><div>' + f.food + ' Nahrung · ' + f.goods + ' Konsumgüter</div>' +
      '<div>' + fmt(f.water / 1000) + ' L Trinkwasser</div><p>' +
      (f.kits ? 'Waren in ' + f.kits + (f.kits === 1 ? ' Paket' : ' Paketen') + ' lieferbar' : 'Warenvorrat reicht') +
      '</p>' + (f.blocked ? '<small class="warning">Zu wenig Platz zum Auspacken</small>' : '') +
      '<small>' + (f.routes.length ? 'Paketstrecke ' + f.routes.map((id) => '#' + id).join(', ') : 'Keine Paketstrecke zum Hub') +
      '</small></article>'
  }).join('')
}

export function updateRegionalMenu(panel: HTMLElement, w: SessionWorld) {
  const coordination = panel.querySelector<HTMLDetailsElement>('#coordination')
  if (coordination?.open) {
    const status = coordination.querySelector<HTMLElement>('#planetary-status')!
    const progress = planetaryPanel(w)
    if (status.innerHTML !== progress) status.innerHTML = progress
    const forecast = coordination.querySelector<HTMLElement>('#supply-forecast')!
    const html = forecastText(w)
    if (forecast.innerHTML !== html) forecast.innerHTML = html
  }
  const menu = panel.querySelector<HTMLDetailsElement>('#regional-menu')
  if (!menu?.open) return
  for (const r of regionalPlan(w)) {
    const info = menu.querySelector<HTMLElement>('#route-info-' + r.id)!
    const remove = menu.querySelector<HTMLButtonElement>('[data-act="terminal-remove/' + r.id + '"]')
    if (remove) remove.hidden = !r.goal
    info.innerHTML = '<small>' + (r.distance === null ? '' : r.distance + ' m · ') +
      (r.travel === null ? '' : fmt(r.travel) + ' s einfache Fahrt · ') + r.payload + ' Plätze · ' +
      (r.quota.minutes ? fmt(r.quota.perMinute) + '/min entladen' : 'Lieferrate wird gemessen') + '</small>' +
      (r.stock ? '<div>Quelle frei ' + r.source + ' · Ziel ' + r.stock.stock + (r.goal ? ' / ' + r.goal : '') +
        ' · im Zulauf ' + r.stock.inbound + (r.shortage === null ? '' : ' · offen ' + r.shortage) + '</div>' : '') +
      (r.issue ? '<small class="warning">' + r.issue + '</small>' : '') + '<small>' + r.state.join(' · ') + '</small>'
  }
  menu.querySelector<HTMLElement>('#regional-result')!.innerHTML = productionText(menu, w)
}
