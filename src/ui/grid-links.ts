import { describe } from '../data/catalog'
import { regionOf, regionsFor } from '../data/regions'
import { changeGridLink, gridLinkQuote, installGridLink, type GridLink } from '../simulation/grid-links'
import { powerText, type EnergySpec } from '../simulation/energy'
import type { SessionWorld } from '../simulation/objectives'
import { errors, type Building } from '../simulation/world'

// V0.10 A11: Regionsnamen und Regionsgrenzen folgen der Weltbeschreibung des Spielstands.
const region = (w: SessionWorld, pole: Building) => regionsFor(w.spec)[regionOf(pole.x, pole.z, w.spec)].label
const label = (w: SessionWorld, pole: Building) => region(w, pole) + ' · Mast #' + pole.id

// D-81 B: the transfer in the world's power unit (industrial kW, legacy MW); positive is drawn, negative is given.
export function transferText(n: number, spec: EnergySpec) {
  return n ? '<p>Überlandleitung · ' + (n > 0 ? 'Bezug ' : 'Abgabe ') + powerText(Math.abs(n), spec) + '</p>' : ''
}
// "300 kW von 1 MW · 30 %": each value carries its own unit, so nothing is read in the wrong one.
export function linkLoad(n: number, spec: EnergySpec) {
  return powerText(Math.abs(n), spec) + ' von ' + powerText(spec.link, spec) + ' · ' + Math.round((Math.abs(n) / spec.link) * 100) + ' %'
}

function controls(w: SessionWorld) {
  const taken = new Set(w.gridLinks.flatMap(({ a, b }) => [a, b]))
  const poles = w.sorted().filter((b) => b.kind === 'power_pole' && !taken.has(b.id))
  const second = poles.find((p) => region(w, p) !== region(w, poles[0]))
  const options = (selected: Building) => poles.map((p) =>
    '<option value="' + p.id + '"' + (p === selected ? ' selected' : '') + '>' +
    label(w, p) + ' (' + p.x + ', ' + p.z + ')</option>').join('')
  return (second ? '<div class="stats-filter"><label>Mast A<select id="grid-a">' + options(poles[0]) +
    '</select></label><label>Mast B<select id="grid-b">' + options(second) +
    '</select></label></div><small id="grid-quote"></small><button data-act="grid-build">Überlandleitung bauen</button>'
    : '<small>Für eine neue Leitung brauchst du je einen freien Strommast in zwei Regionen.</small>') +
    w.gridLinks.map(({ a, b, enabled }) =>
      '<article><strong>' + label(w, w.buildings.get(a)!) + ' ↔ ' + label(w, w.buildings.get(b)!) +
      '</strong><div id="grid-flow-' + a + '"></div>' +
      '<button data-act="grid-' + (enabled ? 'disable' : 'enable') + '/' + a + '">' + (enabled ? 'Trennen' : 'Einschalten') +
      '</button><button data-act="grid-remove/' + a + '">Leitung abbauen</button></article>').join('')
}

export function gridMenu(w: SessionWorld) {
  if (!w.researched.includes('planetary_grid')) return ''
  return '<details id="grid-menu"><summary>Planetares Netz · Überlandleitungen</summary>' +
    '<small>Lokale Verbraucher haben Vorrang. Jede Leitung überträgt bis zu ' + powerText(w.energySpec.link, w.energySpec) +
    ' in beide Richtungen. Netzmodule entstehen in der Montageanlage.</small>' +
    '<div id="grid-controls">' + controls(w) + '</div><div role="status" id="grid-message"></div></details>'
}

function lineStatus(w: SessionWorld, link: GridLink) {
  const { a, b, enabled } = link
  const mw = w.linkFlow.get(a) ?? 0
  const first = w.network.get(a), second = w.network.get(b)
  const state = !enabled ? 'Getrennt' :
    first === undefined || second === undefined ? 'Mast ohne Ortsanschluss' :
    first === second ? 'Beide Masten gehören zum selben Netz' :
    mw ? region(w, w.buildings.get(mw > 0 ? a : b)!) + ' → ' + region(w, w.buildings.get(mw > 0 ? b : a)!) :
    'Bereit · kein nutzbarer Überschuss oder kein Bedarf'
  return gridLinkQuote(w, a, b)!.distance + ' m · ' + linkLoad(mw, w.energySpec) + ' · ' + state
}

function selected(menu: HTMLElement) {
  return ['a', 'b'].map((key) => Number(menu.querySelector<HTMLSelectElement>('#grid-' + key)?.value))
}

export function refreshGridMenu(panel: HTMLElement, w: SessionWorld) {
  const menu = panel.querySelector<HTMLDetailsElement>('#grid-menu')
  if (!menu?.open) return
  w.power()
  const price = menu.querySelector<HTMLElement>('#grid-quote')
  if (price) {
    const [a, b] = selected(menu)
    const quote = gridLinkQuote(w, a, b)
    price.textContent = quote ? quote.distance + ' m · ' + describe(quote.cost) : errors.gridLink
    menu.querySelector<HTMLButtonElement>('[data-act="grid-build"]')!.disabled = !quote
  }
  for (const link of w.gridLinks) menu.querySelector<HTMLElement>('#grid-flow-' + link.a)!.textContent = lineStatus(w, link)
}

export function gridAction(panel: HTMLElement, w: SessionWorld, action: string, id: number) {
  const menu = panel.querySelector<HTMLDetailsElement>('#grid-menu')
  if (!menu?.open) return
  const [a, b] = selected(menu)
  const result = action === 'build' ? installGridLink(w, a, b) :
    action === 'remove' || action === 'disable' || action === 'enable' ? changeGridLink(w, id, action) : 'missing'
  if (result === 'ok') menu.querySelector('#grid-controls')!.innerHTML = controls(w)
  menu.querySelector('#grid-message')!.textContent = result === 'ok' ?
    (action === 'remove' ? 'Netzmodule und Kabel zurück im Inventar' : 'Überlandleitung aktualisiert') : errors[result]
  refreshGridMenu(panel, w)
}
