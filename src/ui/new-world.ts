// V0.10 H02: „Neue Welt“ — Kartengröße, Regelprofil und Startwert einer neuen Partie. Größen kommen nur aus den
// freigegebenen Kartenstufen; der Testgenerator und das Testgitter sind von hier aus nicht wählbar.
import { groundOf, planetSeeds, planetVersions } from '../core/planet-ground'
import { startProblem } from '../core/world-check'
import { CELL_METERS, createWorldSpec, SEED_MAX, type WorldSpec } from '../core/world-spec'
import { CIVILIZATION_GENERATOR_VERSION, WORLD_GENERATOR_VERSION } from '../core/world-terrain'
import { enabledMapSizes, type MapSizeId } from '../data/maps'

export type NewWorld = { size: MapSizeId | 'planet'; profile: 'industrial' | 'classic' | 'civilization'; seed: string }
export const newWorldDraft = (): NewWorld => {
  const size = enabledMapSizes()[0]
  return { size: size.id, profile: 'industrial', seed: String(size.seeds[0]) }
}
const onPlanet = (planetNote: string) => planetVersions().length > 0 && !planetNote
/** „Neues Spiel“: der Planet (D-114), ohne ihn die Standardkarte (D-99), jeweils mit dem ersten geprüften Startwert. */
export function newGameSpec(planetNote = ''): WorldSpec {
  const size = enabledMapSizes().find((m) => m.id === 'standard')!,
    round = onPlanet(planetNote),
    read = readNewWorld({ size: round ? 'planet' : size.id, profile: 'industrial', seed: String((round ? planetSeeds : size.seeds)[0]) })
  if ('error' in read) throw Error(read.error)
  return read.spec
}
// D-114: width and depth are those of the atlas, the player knows the planet by its radius.
const planetSize = (version: number) => {
  const { side, radius } = groundOf(version)
  return { width: 3 * side, depth: 2 * side, radius, seeds: planetSeeds }
}
const count = (n: number) => n.toLocaleString('de-DE')

/** Prüft die Eingaben; `error` nennt Ursache und Abhilfe in Klartext. */
export function readNewWorld(d: NewWorld): { spec: WorldSpec } | { error: string } {
  const version = d.size === 'planet' ? planetVersions().at(-1) : undefined,
    size = version === undefined ? enabledMapSizes().find((m) => m.id === d.size) : planetSize(version)
  if (!size) return { error: 'Diese Kartengröße ist nicht freigegeben. Wähle eine Größe aus der Liste.' }
  const text = d.seed.trim()
  if (!/^\d+$/.test(text) || Number(text) > SEED_MAX)
    return { error: 'Der Startwert muss eine ganze Zahl von 0 bis ' + count(SEED_MAX) + ' sein.' }
  if (version !== undefined && d.profile === 'civilization')
    return { error: 'Auf dem Planeten gibt es noch keine Siedler. Wähle das Regelprofil „Industrie“ oder „Klassik“.' }
  const spec = createWorldSpec({
    width: size.width,
    depth: size.depth,
    seed: Number(text),
    ...(version !== undefined
      ? { generator: 'planet', generatorVersion: version, layout: 'planet' }
      : { generator: 'world', generatorVersion: d.profile === 'civilization' ? CIVILIZATION_GENERATOR_VERSION : WORLD_GENERATOR_VERSION, layout: 'testgrid' }),
  })
  const problem = startProblem(spec)
  return problem
    ? { error: 'Startwert ' + text + ' ergibt keine spielbare Welt: ' + problem + '. Nimm einen anderen oder einen geprüften Startwert.' }
    : { spec }
}

/** planetNote: why the planet is not offered, '' if it is. */
export function newWorldPanel(d: NewWorld, planetNote = '') {
  const sizes = enabledMapSizes(),
    version = planetVersions().at(-1),
    planet = onPlanet(planetNote) ? planetSize(version!) : null,
    round = d.size === 'planet' ? planet : null,
    size = sizes.find((m) => m.id === d.size) ?? sizes[0],
    option = (value: string, label: string, on: boolean) =>
      '<option value="' + value + '"' + (on ? ' selected' : '') + '>' + label + '</option>'
  return (
    '<div class="settings new-world"><label>Kartengröße<select id="world-size">' +
    sizes.map((m) => option(m.id, m.label + ' · ' + count(m.width) + ' × ' + count(m.depth) + ' Zellen', m === size && !round)).join('') +
    (planet ? option('planet', 'Planet · rund, Radius ' + count(planet.radius) + ' m', Boolean(round)) : '') +
    '</select></label><label>Regelprofil<select id="world-profile">' +
    option('industrial', 'Industrie · leeres Inventar', d.profile === 'industrial') +
    option('classic', 'Klassik · Bauteile und Funkstrom', d.profile === 'classic') +
    // D-100: Vorschau bis zur Abnahme; nur auf neuen Welten, nicht auf der festen Karte.
    option('civilization', 'Zivilisation · Siedler als Kunden (Vorschau)', d.profile === 'civilization') +
    '</select></label><label>Startwert<input id="world-seed" inputmode="numeric" autocomplete="off" maxlength="10" aria-describedby="world-hint" value="' +
    d.seed.replace(/[^\w .,-]/g, '') +
    '"></label></div><p id="world-hint">' +
    (round
      ? 'Das Land ist immer dasselbe, der Startwert verteilt die Rohstoffe. Wer immer geradeaus geht, kommt wieder am Start an.</p>'
      : count(size.width * CELL_METERS) + ' × ' + count(size.depth * CELL_METERS) +
        ' m. Gleicher Startwert und gleiche Größe ergeben dieselbe Welt.</p>') +
    (planetNote ? '<p>' + planetNote + '</p>' : '') +
    (round ? '' : d.profile === 'civilization'
      ? '<p>Lagerstätten sind hier groß: Ein Startlager trägt vier Miner mindestens fünf Stunden. Ferne Lager sind reicher und fördern schneller.</p>'
      : size.id === 'tutorial'
      ? '<p>Zum Einstieg gedacht: Eisen und Kohle reichen hier nicht für alle Forschungen und Aufträge. Für eine ganze Partie nimm „Standard“.</p>'
        : '') +
    '<p>Geprüfte Startwerte ' +
    (round ?? size).seeds.map((s) => '<button data-act="world-seed/' + s + '" aria-label="Startwert ' + s + '">' + s + '</button>').join('') +
    '</p><p>„Feste Karte starten“ nimmt die bisherige Karte mit 384 × 384 m und unbegrenzten Lagerstätten. Nur das Regelprofil gilt dort.</p>'
  )
}
