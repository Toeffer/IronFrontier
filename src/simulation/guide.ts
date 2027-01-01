import { natural } from '../core/world-spec'
import { buildable, depositCells, deposits, foundationCells, ore, spawnPose } from '../core/terrain-access'
import { catalog, limits, total, type Bag, type Kind, type Recipe } from '../data/catalog'
import type { Factory } from './production'
import { connectsOutput, directions, fluidFits, outputs, type Building } from './world'

export type GuideProgress = {
  enabled: boolean
  zoomed: boolean
  practiceBand: number | null
  practice: 'build' | 'exit' | 'done'
}

type Cell = { x: number; z: number }
export type GuideTarget = Cell & { label: string; rotation?: number }
export type GuideStep = {
  title: string
  instruction: string
  target?: GuideTarget
  recipe?: Recipe
  // D-75: materials of the next field-workshop or building goal, shown as a checklist.
  needs?: Bag
  stage:
    | 'zoom'
    | 'gather'
    | 'craft'
    | 'practice-build'
    | 'practice'
    | 'build'
    | 'repair'
    | 'recipe'
    | 'produce'
    | 'phase'
}

const iron = [
  { x: 24, z: 31 },
  { x: 24, z: 30 },
]
// V0.10 H00: Eisenflöz-Zellen des Einstiegs je Welt — der Bestand behält seine festen Zellen (24,31)/(24,30);
// neue Welten führen zur Start-Eisenlagerstätte und nur, solange sie bekannt ist (G00). Unbekannte oder leere
// Lagerstätten werden nie als Ziel genannt.
function guideIron(w: Factory): Cell[] {
  if (!natural(w.spec)) return iron
  const d = deposits(w.spec).find(
    (d) => d.item === 'iron_ore' && w.exploration.depositState(d.id) !== 'unknown' && (w.stock.yieldable(d.id) ?? 0) > 0,
  )
  // Zellen ohne Betonfundament zuerst: Beton gibt es beim Einstieg noch nicht (D-89).
  return d ? depositCells(d).sort((a, b) => foundationCells(w.spec, [a]) - foundationCells(w.spec, [b])) : []
}
function startCell(w: Factory): Cell {
  const start = spawnPose(w.spec),
    cm = w.spec.cellMeters
  return { x: Math.floor(start.x / cm), z: Math.floor(start.z / cm) }
}
const rotationNames = ['+Z', '+X', '−Z', '−X']
const lineKinds = ['smelter', 'constructor', 'storage'] as const
const lineRecipes = ['smelt_iron', 'make_plate'] as const
const buildKeys: Partial<Record<Kind, string>> = {
  miner: '1',
  belt: '2',
  smelter: '4',
  constructor: '5',
  storage: '6',
  generator: '7',
}

function buildStep(
  kind: Kind,
  cell: Cell | undefined,
  instruction: string,
  rotation?: number,
): GuideStep {
  const title = catalog[kind].label + ' bauen'
  const controls = 'Drücke ' + buildKeys[kind] + ' und baue mit Linksklick.'
  const aim =
    rotation === undefined ? '' : ' Stelle den Ausgang mit R auf ' + rotationNames[rotation] + '.'
  return {
    title,
    instruction: instruction + ' ' + controls + aim,
    target: cell && { ...cell, label: title, rotation },
    stage: 'build',
  }
}

// Free, dry and level ground: a slope is refused or needs concrete, which the player does not have yet (D-89).
function fits(w: Factory, x: number, z: number) {
  return buildable(w.spec, x, z) && !ore(w.spec, x, z) && !w.at(x, z) && fluidFits(w.spec, 'smelter', x, z) && !foundationCells(w.spec, [{ x, z }])
}
function nearbyFree(w: Factory, origin: Cell, offsets: readonly (readonly [number, number])[]) {
  for (const [dx, dz] of offsets) {
    const x = origin.x + dx
    const z = origin.z + dz
    if (fits(w, x, z)) return { x, z }
  }
}

function needsPower(w: Factory, machine: Building): GuideStep {
  const label = catalog[machine.kind].label
  if (w.foundations) {
    const grid = w.grid(machine)
    const source = grid?.generators[0]
    // Z6: every fuel the generator takes (in the civilization profile canisters as well).
    const empty = source && !source.input.biomass && !w.fuelsOf(source).some((k) => source.input[k]) && !source.burn
    return {
      stage: 'repair',
      title: empty ? 'Brennstoff fehlt' : source ? 'Netz überlastet' : label + ' verkabeln',
      instruction: empty ? 'Öffne den Generator mit E und fülle Brennstoff nach.'
        : source ? 'Schalte Verbraucher ab oder verbinde einen weiteren Generator mit einem Mast.'
        : 'B → Stromleitung. Verbinde Generator und ' + label + ' jeweils mit demselben Mast. Kupferdraht fertigst du mit Tab.',
      target: { x: machine.x, z: machine.z, label },
    }
  }
  const generator = w.grid(machine)?.generators.find((g) => g.kind === 'generator')
  if (generator)
    return {
      title: 'Generator überlastet',
      instruction:
        label +
        ' hängt an einem überlasteten Generator. Baue einen weiteren Generator näher an der Maschine oder entlaste den markierten Generator.',
      target: { x: generator.x, z: generator.z, label: 'Überlasteter Generator' },
      stage: 'repair',
    }
  const cell = nearbyFree(w, machine, [
    [1, 0],
    [1, 1],
    [-1, 0],
    [-1, 1],
    [2, 0],
    [-2, 0],
  ])
  return buildStep(
    'generator',
    cell,
    label + ' braucht einen Generator in höchstens 64 Metern Entfernung.',
  )
}

type Advice = { rank: number; step: GuideStep }
type Route = { source: Building; phase: number; hasBelt: boolean }

function lineStep(w: Factory, miners: Building[]): GuideStep {
  const routes: Route[] = miners.map((source) => ({ source, phase: 0, hasBelt: false }))
  const visited = new Set<string>()
  let best: Advice | undefined
  function advise(rank: number, step: GuideStep) {
    if (!best || rank > best.rank) best = { rank, step }
  }

  for (const { source, phase, hasBelt } of routes) {
    const visit = source.id + '/' + phase
    if (visited.has(visit)) continue
    visited.add(visit)
    const rank = phase * 10
    const targetKind = lineKinds[phase]
    const facing = outputs(source)
    const label = catalog[source.kind].label
    if (catalog[source.kind].mw && !w.powered(source)) {
      advise(rank + 8, needsPower(w, source))
      continue
    }
    for (const direction of facing) {
      const [dx, dz] = directions[direction]
      const x = source.x + dx
      const z = source.z + dz
      const next = w.at(x, z)

      if (!next) {
        if (fits(w, x, z)) {
          const kind = source.kind === 'miner' ? 'belt' : targetKind
          advise(
            rank + (hasBelt ? 4 : 3),
            buildStep(
              kind,
              { x, z },
              'Setze das Gebäude direkt an den Ausgang von ' +
                label + '. Die türkise Vorschau zeigt die Übergabe.',
              direction,
            ),
          )
        } else {
          advise(rank + 1, {
            title: 'Ausgang freimachen',
            instruction:
              'Der Ausgang von ' +
              label +
              ' zeigt auf ungeeigneten Baugrund. Entferne das Gebäude mit F und baue es mit R in eine freie Richtung.',
            target: { x: source.x, z: source.z, label },
            stage: 'repair',
          })
        }
        continue
      }

      if (!connectsOutput(source, next, direction)) {
        const name = catalog[next.kind].label
        advise(rank + 6, {
          title: name + ' falsch ausgerichtet',
          instruction:
            'Der Eingang muss zum Ausgang von ' +
            label +
            ' zeigen. Entferne ' +
            name +
            ' mit F und richte den Neubau mit R aus.',
          target: { x, z, label: name, rotation: direction },
          stage: 'repair',
        })
        continue
      }
      if (next.slots.length) {
        routes.push({ source: next, phase, hasBelt: true })
        continue
      }
      if (next.kind !== targetKind) {
        advise(rank + 5, {
          title:
            targetKind === 'storage'
              ? 'Lager anschließen'
              : catalog[targetKind].label + ' anschließen',
          instruction:
            'Am markierten Anschluss braucht die Eisenlinie ' +
            (targetKind === 'storage' ? 'ein Lager.' : 'einen ' + catalog[targetKind].label + '.'),
          target: { x, z, label: catalog[targetKind].label, rotation: direction },
          stage: 'repair',
        })
        continue
      }
      if (next.kind === 'storage') {
        const full = total(next.input) >= limits.storage
        advise(rank + 9, {
          title: full ? 'Lager leeren' : 'Die erste Eisenplatte wird gefertigt',
          instruction: full
            ? 'Öffne das Lager mit E und entnimm Ware, damit Platz für die erste Platte frei wird.'
            : 'Der Miner fördert Erz, der Schmelzer liefert Barren und der Konstruktor walzt daraus Platten. Lass die Fabrik bis zur ersten Einlagerung laufen.',
          target: { x, z, label: 'Lager' },
          stage: full ? 'repair' : 'produce',
        })
        continue
      }
      const recipe = lineRecipes[phase]
      if (next.recipe === recipe) {
        routes.push({ source: next, phase: phase + 1, hasBelt: false })
        continue
      }
      const recipeName = recipe === 'smelt_iron' ? 'Eisen schmelzen' : 'Platten walzen'
      const occupied = Boolean(next.job || total(next.input) || total(next.output))
      advise(rank + 7, {
        title: recipeName,
        instruction: occupied
          ? 'Öffne die Maschine mit E, wähle „' + recipeName + '“ und bestätige die Warenrückgabe.'
          : 'Nähere dich der markierten Maschine, drücke E und wähle „' + recipeName + '“.',
        target: { x, z, label: catalog[targetKind].label },
        recipe,
        stage: 'recipe',
      })
    }
  }

  if (best) return best.step
  return {
    title: 'Förderweg öffnen',
    instruction:
      'Die Bänder führen im Kreis. Leite den Ausgang zum Schmelzer, Konstruktor und schließlich zum Lager.',
    target: { x: miners[0].x, z: miners[0].z, label: 'Eisen-Miner' },
    stage: 'repair',
  }
}

export function guideStep(
  w: Factory,
  progress: GuideProgress,
  gathered: boolean,
  crafted: boolean,
): GuideStep | null {
  if (!progress.enabled || w.stored.iron_plate) return null
  const cells = guideIron(w)
  const miners = cells
    .map(({ x, z }) => w.at(x, z))
    .filter((b): b is Building => b?.kind === 'miner')
  const deposit = cells.find(({ x, z }) => !w.at(x, z))
  const target = deposit && { ...deposit, label: 'Eisenflöz' }
  if (!progress.zoomed)
    return {
      title: 'Orientiere dich am Eisenflöz',
      instruction:
        'Rolle das Mausrad zum Zoomen. V wechselt zwischen Fadenkreuz und Mauszeiger in der Draufsicht. Esc pausiert und gibt den normalen Mauszeiger frei.',
      target,
      stage: 'zoom',
    }
  // V0.10 H00: kennt der Spieler noch kein Eisenlager, führt der Einstieg zuerst zur Erkundung (G00) statt zu
  // einer Zelle ohne Vorkommen.
  if (!cells.length)
    return {
      title: 'Eisenlager suchen',
      instruction:
        'Erkunde die Umgebung: Laufen deckt Zellen und Karte auf. Der Scanner nennt bekannte Lager mit Richtung und Entfernung.',
      stage: 'gather',
    }
  if (!gathered && target)
    return {
      title: 'Sammle Eisenerz',
      instruction:
        'Geh um die Station herum zum markierten Flöz. Visiere das Erz aus höchstens 4 Metern an und halte E.',
      target,
      stage: 'gather',
    }
  if (!crafted && (target || w.inventory.iron_ore)) {
    if (!w.inventory.iron_ore && target)
      return {
        title: 'Sammle Erz für die Werkbank',
        instruction:
          'Visiere das markierte Erz an und halte E. Für den Barren brauchst du ein Eisenerz.',
        target,
        stage: 'gather',
      }
    return {
      title: 'Schmilz einen Eisenbarren',
      instruction: 'Öffne mit Tab die Werkbank und wähle „Eisen schmelzen“.',
      recipe: 'smelt_iron',
      stage: 'craft',
    }
  }
  if (!w.foundations && progress.practice !== 'done') {
    const band = progress.practiceBand === null ? undefined : w.buildings.get(progress.practiceBand)
    if (band)
      return {
        title: 'Entferne dein Übungsband',
        instruction:
          'Drücke F, visiere das markierte Band an und klicke links. Die Eisenplatte kommt zurück ins Inventar.',
        target: { x: band.x, z: band.z, label: 'Übungsband' },
        stage: 'practice',
      }
    if (progress.practice === 'exit')
      return {
        title: 'Verlasse den Abrissmodus',
        instruction: 'Klicke rechts oder drücke F, um das Abrisswerkzeug abzulegen.',
        stage: 'practice',
      }
    const cell = nearbyFree(w, cells[0] ?? startCell(w), [
      [1, -1],
      [2, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
    ])
    return {
      title: 'Baue ein Übungsband',
      instruction:
        'Drücke 2, visiere die markierte freie Zelle an und platziere ein Förderband mit Linksklick.',
      target: cell && { ...cell, label: 'Platz für das Übungsband' },
      stage: 'practice-build',
    }
  }
  if (miners.length) return lineStep(w, miners)
  // A seam cell with room for the whole line beside it: belt, smelter, constructor and storage.
  const side = (c: Cell, steps: number[]) => directions.findIndex(([dx, dz]) => steps.every((n) => fits(w, c.x + dx * n, c.z + dz * n))),
    base = cells.find((c) => !w.at(c.x, c.z) && !foundationCells(w.spec, [c]) && side(c, [1, 2, 3, 4]) >= 0) ?? deposit ?? cells[0]
  w.power()
  const nearbyGenerator = w
    .sorted()
    .some(
      (b) =>
        b.kind === 'generator' &&
        Math.hypot((b.x - base.x) * w.spec.cellMeters, (b.z - base.z) * w.spec.cellMeters) <= limits.radius,
    )
  if (!nearbyGenerator) {
    const cell = nearbyFree(w, base, [
      [2, 2],
      [1, 2],
      [-1, 1],
      [2, 0],
      [-2, 0],
    ])
    return buildStep('generator', cell, w.foundations ? 'Baue den Biomassegenerator neben der ersten Eisenlinie.' : 'Der Generator versorgt deine erste Eisenlinie.')
  }
  const line = side(base, [1, 2, 3, 4]),
    rotation = line < 0 ? side(base, [1]) : line
  return buildStep(
    'miner',
    base,
    'Der Miner gehört direkt auf das markierte Eisenflöz.',
    rotation < 0 ? undefined : rotation,
  )
}
