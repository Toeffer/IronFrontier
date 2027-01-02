import { bendScene } from '../rendering/bend'
import { PlanetView } from '../rendering/planet-view'
import { planetSeeds, sphereOf, wayTo } from '../core/planet-ground'
import { loadPlanets } from './planet-data'
import { openScene, type Renderer } from '../rendering/engine'
import { version } from '../../package.json'
import { applyDaylight, landscape, Vector3 } from '../rendering/landscape'
import { dayPhase, daylight } from '../rendering/daylight'
import { updateWorkedGround, workedAreas } from '../rendering/groundmap'
import { AnimatedFactory, signal } from '../rendering/animated'
import { Sound } from '../audio/sound'
import { DeckRails } from '../rendering/deck-rails'
import { freshWarnings, sounds, type Spot } from '../audio/machines'
import { truckPose } from '../simulation/truck-pose'
import { defaultQuickSlots, profiles, readSettings, persistSettings } from './settings'
import { categoryIcon, portWords, sketchPorts, sketchSvg, starIcon } from '../ui/build-catalog'
import { MAP_SIZES } from '../data/maps'
import { settingsPanel, changeSetting } from '../ui/settings'
import { newGameSpec, newWorldDraft, newWorldPanel, onPlanet, readNewWorld, type NewWorld } from '../ui/new-world'
import { escapeHtml, freeName, savedAt, saveFileName, savesPanel } from '../ui/saves'
import { Samples, percentile } from '../core/metrics'
import { graphicsInfo, gpuName, measure } from './measurement'
import { Coppice } from '../rendering/coppice'
import { blows, blowTicks, harvest, operations, possible, standAt, startWork, tool } from '../simulation/fieldwork'
import { FirstPersonView } from '../rendering/first-person'
import { FactoryView } from '../rendering/factory'
import { GuideView } from '../rendering/guide-view'
import { WaypointBeam } from '../rendering/waypoint-beam'
import { SettlementDecor } from '../rendering/settlement-decor'
import { Overview } from '../rendering/overview'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Controller, travelPose } from '../player/controller'
import { TickClock } from '../core/clock'
import { decode, encode, MAX_BYTES } from '../persistence/schema'
import { deleteSave, download, listSaves, maxSaves, readSlot, renameSave, writeSlot, type SaveInfo } from '../persistence/repository'
import { areaHint, buildGroup, buildLine, buildOne, buildingName as nameIn, clipText, costHint as costHintIn, demolishMany, demolishOne, fluidText, groupCost, groupHintText, lineHint, undoLast, why as whyIn, type Clip, type Outcome } from './build-actions'
import { createSaving } from './saving'
import { offlineStatus, restartWithSafeGraphics } from './offline'
import { depositAt, ore } from '../core/terrain-access'
import { natural, flatIndex, type WorldSpec } from '../core/world-spec'
import { workshopTile } from '../rendering/nature'
import { errors, lineKinds, lineTo, supplyRange, toWorld, type Aim, type Outlet, type Placement, type Building, type Result, type Rule } from '../simulation/world'
import { readingOf, type Measure } from '../simulation/signals'
import { wireSpec, gridReserve, powerText, storedPair, storedText } from '../simulation/energy'
import { industrialPower } from '../data/industrial'
import { fluidLimits, fluidNames, fluidPortsOf, fluids, isFluid, litres, pumpFluid, recipeFluidAt, type Fluid, type FluidBag } from '../data/fluids'
import {
  SessionWorld,
  energyGoal,
  tutorial,
  motorTarget,
  motorWindow,
  motorWindows,
} from '../simulation/objectives'
import { cargoLoad } from '../data/materials'
import { abortOrder, addRoute, addVehicle, incomingAt, orderState, removeRoute, removeVehicle, setRoute, vehicleCost, vehicleCount, vehicleLabel, vehicleState } from '../simulation/freight'
import { anchor, blocksWalk, roadPath, steps } from '../simulation/roads'
import { depotSpec, isDepot, train, truck, type DepotKind } from '../data/vehicles'
import {
  dispatchLine, logisticsList, logisticsMap, mapCell, mapLayers, regionFigures, regionRows, regionSettlement, tripPanel, waypointHint, waypointList, type MapLayer,
} from '../ui/logistics'
import { canTravel, regionIds, regionOf, regionsFor, worldLabels, type Region } from '../data/regions'
import { regionOverview, type RegionOverview } from '../simulation/planet'
import { setRegionalOrder, terminalCost } from '../simulation/regional'
import { regionalMenu, updateRegionalMenu } from '../ui/regional'
import { nextResearch, planetaryComplete, planetaryPanel, planetaryProgress } from '../ui/planetary-goal'
import { gridAction, gridMenu, refreshGridMenu, transferText } from '../ui/grid-links'
import { monitored, statistics, type StatWindow } from '../simulation/statistics'
import { actualRate, bearing, centreOf, depositNote, groupWarnings, neighbours, perMinute, sharePercent, statusHint, traceCause, traceLimit, warningStatus, type Neighbour, type WarningGroup } from '../simulation/inspector'
import { alternatives, defaultRecipe, plan, rawForecast, type Material } from '../simulation/planner'
import { followUpAt, followUps } from '../data/follow-up'
import { phases } from '../data/phases'
import { fuelGoal, polymerGoal, type Polymer } from '../data/chemistry'
import { electronicsGoal } from '../data/electronics'
import { afterPhases, phasesDoneTitle, phaseSteps } from '../simulation/phase-guide'
import { goal, products, type Product } from '../data/catalog'
import {
  activeNeeds, assignSettlementRoute, emergencySupply, fullySupplied, hubGoods, hubStock, nextNeed, settlementWarnings, missingSettlementRoutes, settlementBuildings, settlementDemand, heatedPeople, heatPumpFits, needPeople, nextPumpKw, settlementGoods,
  settlementGoal, settlementHousing, settlementRoutes, settlementShipping, settlementSpec, settlementStage, settlementStages, type Need, type Settlement,
} from '../simulation/settlement'
import { buildingTechs, electronicsTechs, implemented, itemTechs, nextTech, techs, unlocks } from '../data/tech'
import { civilizationOnly, civilizationSettlement, heatPump, stageOneKw, worldItems, worldRecipes } from '../data/civilization'
import { scan, worldScan, SCAN_RANGE } from '../simulation/scanner'
import { returnTrip, startTrip, tripHome } from '../simulation/exploration-trip'
import { applySettings as applyCopied, areaIds, copySettings, quoteAll, type BuildRecord } from '../simulation/buildTools'
import { blueprintFileName, blueprintFormat, blueprintMaxGroups, captureGroup, checkBlueprint, groupPlacements, groupRect, groupResults, parseBlueprint, rotateTimes, serializeBlueprint, versionFor, type Blueprint, type Capture } from '../simulation/blueprints'
import { loadBlueprints, persistBlueprints } from './blueprints'
import {
  catalog,
  categories,
  itemGroups,
  kindMeta,
  kinds,
  items,
  searchCatalog,
  names,
  add,
  describe,
  total,
  affords,
  shortfall,
  listing,
  handCraftable,
  cityLimits,
  limits,
  type Bag,
  type Item,
  type Kind,
  type Recipe,
  type Tech,
} from '../data/catalog'
/** The planet packages found when the game was built, see vite.config.ts. */
declare const __PLANETS__: { id: number; name: string }[]
declare const __PLANET_PICTURE__: boolean
function button(action: string, label: string, disabled = false) {
  return (
    '<button data-act="' + action + '" ' + (disabled ? 'disabled' : '') + '>' + label + '</button>'
  )
}
const signed = (n: number) => String(n).replace('-', '−')
const readingHeads = { stock: 'Lagerbestand', load: 'Auslastung', reserve: 'Netzreserve' } as const
function reading(r: { measure: Measure | null; value: number | null; unit: string | null }) {
  return r.measure && r.value !== null ? readingHeads[r.measure] + ' ' + signed(r.value) + ' ' + r.unit : 'kein Messwert'
}
// The fluid with the most mL on a spill cell, and the spill's total mL.
function spillOf(bag: FluidBag) {
  const keys = Object.keys(bag) as Fluid[]
  return {
    main: keys.reduce((a, f) => ((bag[f] ?? 0) > (bag[a] ?? 0) ? f : a)),
    ml: keys.reduce((n, f) => n + bag[f]!, 0),
  }
}
const fluidKinds = ['pipe', 'pipe_curve', 'pipe_tee', 'valve', 'tank', 'fuel_storage', 'water_pump', 'oil_pump']
function setText(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value
}
const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
const fmt2 = (n: number) =>
  n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const materialName = (material: Material) => isFluid(material) ? fluidNames[material] : names[material]
const cell = (text: string, num = false) => '<td' + (num ? ' class="num"' : '') + '>' + text + '</td>'
const option = (value: string, label: string, current: string | undefined) =>
  '<option value="' + value + '"' + (value === (current ?? '') ? ' selected' : '') + '>' + label + '</option>'
export async function game() {
  const planets = loadPlanets()
  const panel = document.querySelector<HTMLElement>('#panel')!,
    hud = document.querySelector<HTMLElement>('#hud')!
  const query = new URLSearchParams(location.search)
  const param = query.get('renderer'),
    bench = query.get('benchmark'),
    // V0.10 B06: Testumgebung — Referenz ohne Ausladen der Bodenabschnitte; nur über die Adresse, nicht im Startmenü.
    referenceSections = query.get('sections') === 'reference'
  const settings = readSettings(),
    sound = new Sound(),
    samples = new Samples()
  const mode: Renderer = param === 'webgl2' || param === 'webgpu' ? param : settings.renderer
  if (query.get('graphics') === 'low') Object.assign(settings, profiles.Low, { profile: 'Low' })
  const factoryBench = bench === 'chemistry' || bench === 'electronics' || bench === 'logistics' || bench === 'energy' || bench === 'settlement' || bench === 'planetary'
  const initialGraphics = bench === '300' || factoryBench ? profiles.High : bench === '1000' ? profiles.Medium : settings
  // 0.9.7-A (D-72): the material quality is decided once, at scene creation, from the profile of this start.
  const initialProfile = bench === '300' || factoryBench ? 'High' : bench === '1000' ? 'Medium' : settings.profile
  // D-91: the valley look is the normal one; „Concept Atlas bis 0.10.4“ and Classic stay selectable.
  const style = settings.modelStyle === 'classic' ? 'classic' : 'concept'
  const valley = settings.modelStyle === 'concept' && initialProfile !== 'Low'
  // D-98: ?models=bausatz keeps the models from code, which otherwise stand in until a file is there or if it is missing.
  const lab = query.get('models') !== 'bausatz'
  const {
    engine,
    scene,
    content: assets,
    canvas,
    backend,
  } = await openScene(document.querySelector('canvas')!, mode, initialGraphics.scale, (s) => {
    const land = landscape(s, style, initialProfile, valley)
    land.camera.maxZ = initialGraphics.distance
    s.shadowsEnabled = initialGraphics.shadows > 0
    if (initialGraphics.shadows && land.shadow.mapSize !== initialGraphics.shadows)
      land.shadow.mapSize = initialGraphics.shadows
    return {
      land,
      factory: new FactoryView(s, land, style, valley, lab),
      anim: new AnimatedFactory(s, style, valley),
    }
    // The planet needs WebGL 2, so a failed start tries it once more before WebGPU.
  }, factoryBench, __PLANET_PICTURE__ ? ['webgl2', 'webgl2', 'webgpu'] : undefined)
  const { land: content, factory, anim } = assets
  // With the planet in the build WebGL 2 is the first choice, not a fallback.
  const graphics = graphicsInfo(engine, backend, __PLANET_PICTURE__ ? backend : mode)
  // 0.9.7-A (D-72): read-only body data for the e2e checks of the material kit.
  Object.assign(document.body.dataset, {
    material: content.quality,
    kit: factory.kit,
    ibl: scene.environmentTexture ? '1' : '0',
    conceptTemplates: factory.conceptTemplates.join(','),
  })
  if (bench === '300' || bench === '1000' || factoryBench) {
    const overhead = query.get('view') === 'overview'
    const daytime = query.get('daytime')
    await measure(factoryBench ? bench : bench === '300' ? 300 : 1000, engine, scene, content, panel, backend, factory, anim, overhead, style,
      daytime === 'noon' || daytime === 'midnight' || daytime === 'dusk' ? daytime : null)
    return
  }
  let world = new SessionWorld()
  // D-76: power and stored energy in the grid unit of the rules profile (MW legacy, kW industrial).
  const watt = (n: number) => powerText(n, world.energySpec)
  const energyText = (n: number, fixed = true) => storedText(n, world.energySpec, fixed)
  const plants = new Coppice(scene, valley)
  const planet = new PlanetView(scene, content)
  // Why the planet is not offered, '' if it is; its files may turn out to be damaged only when they are read.
  const planetNote = () => !__PLANET_PICTURE__
    ? 'Der runde Planet fehlt in dieser Version des Spiels.'
    : backend === 'webgpu'
      ? 'Der runde Planet braucht WebGL 2. Stelle in den Einstellungen „Renderer beim Neustart“ auf „auto“ und starte das Spiel neu.'
      : planet.state === 'failed'
        ? 'Die Bilddaten des Planeten sind unvollständig. Installiere das Spiel neu.'
        : ''
  const planetWait = document.body.appendChild(document.createElement('p'))
  planetWait.id = 'planet-wait'
  planetWait.role = 'status'
  const hands = new FirstPersonView(scene, content.camera, (tool) => sound.tool(tool), valley)
  const guideView = new GuideView(scene)
  const waypointBeam = new WaypointBeam(scene)
  const settlementDecor = new SettlementDecor(scene, valley && content.quality === 'pbr', lab)
  const deckRails = new DeckRails(scene, valley && content.quality === 'pbr', lab)
  const player = new Controller(content.camera, content.decor, (x, z, s) => blocksWalk(world.at(x, z, s)), (x, z, feet) => world.surface(x, z, feet),
    (x, z, s) => world.obstacle(x, z, s) || (!s && (settlementDecor.blocks(x, z) || planet.blocks(x, z))), world.spec),
    clock = new TickClock(),
    overview = new Overview(scene)
  let overhead = false
  // 0.9.6-F: the building shown by Zeigen for five seconds, the warning groups of the last statistics render and their cycle position.
  let pointedId: number | null = null,
    pointToken = 0,
    warningGroups: WarningGroup[] = []
  const warningCycle = new Map<number, number>()
  // D-79 D: sound spots of the vehicles (kept per id, moved each frame) and the warning reasons of the last check.
  const vehicleSpots = new Map<number, Spot>()
  let warnedReasons: Set<string> | null = null,
    warnedOf: object | null = null,
    warnedAt = -Infinity
  const cursor = { x: 0.5, y: 0.5 }
  let playing = false,
    screen = 'start',
    last = performance.now(),
    hudTime = 0
  let selected: Kind | null = null,
    rotation = 0,
    left = false,
    demolition = false,
    hold = 0,
    holdCell = '',
    craftTimer = 0
  let wiring = false,
    wireStart: number | null = null
  // 0.9.6-C: start cell of a line drag (left button held on a valid cell of a line kind).
  let lineStart: { x: number; z: number; storey?: number } | null = null
  type Hit = Aim & { point: Vector3; id?: number; station?: boolean; floor: boolean; blocked: boolean; storey?: number }
  let current: Hit | null = null
  // 0.9.6-D: settings copied with Q, the last build for Ctrl+Z, and the aim where an area demolition drag started.
  let clip: Clip | null = null,
    undo: BuildRecord | null = null,
    areaStart: Hit | null = null
  // 0.9.6-E: building groups. Capture drag on, the captured group waiting for its name, a group placed by a click,
  // the outside-connection warning and the open tab of the build menu. The stored list lives in localStorage.
  let groupMode = false,
    pendingGroup: Capture | null = null,
    placing: Blueprint | null = null,
    groupWarn: { x: number; z: number; ids: number[] } | null = null,
    buildTab: 'catalog' | 'groups' = 'catalog'
  const stored = loadBlueprints()
  let groups = stored.groups,
    blueprintWarning = stored.warning
  let inspected = 0
  let zoomUntil = 0
  let nextZoom = 0
  let guideCelebrationUntil = 0
  let tutorialHandoff = '',
    tutorialHandoffUntil = 0
  let lastMenuFrame = -Infinity,
    statsLiveAt = 0,
    // D-79 B: the phase of the day last applied to the scene (0.5 = noon, the light the scene is built with).
    shownPhase = 0.5,
    // D-79 C: the world and revision the worked ground was last painted for, and when (at most once a second).
    groundOf: object | null = null,
    groundRevision = -1,
    groundAt = -Infinity
  let settingsFromStart = true,
    inSession = false,
    offlineLabel = ''
  let graphicsError = '',
    repairing = false
  let mouseDragging = false,
    acquiringPointer = false,
    menuVersion = 0,
    escapeMenu = -1
  let pointerRelease: Promise<void> | null = null
  // Another loaded world of the same map restarts its revision: the serial keeps the trees from staying at the old buildings.
  let treeWorld: SessionWorld | null = null, treeSerial = 0
  let statWindow: StatWindow = 600,
    statKind: Kind | undefined,
    statMaterial: Material | undefined
  let logisticsTimer = 0
  // V0.9 (D-61): the region filter of the statistics; a requested travel is applied at the start of the next frame, between two ticks.
  let statRegion: Region | undefined,
    pendingTravel: Region | null = null,
    shownRegions = '',
    shownWaypoints = '',
    shownWarnings = '',
    shownTrip = ''
  // 0.9.9-C (D-74): the map layers stay as the player left them; the hidden ones are stored.
  const layerKey = 'iron-frontier-map-layers'
  const shownLayers = new Set<MapLayer>(mapLayers.map(([k]) => k).filter((k) => !(localStorage.getItem(layerKey) ?? '').split(',').includes(k)))
  let planItem: Material = 'electric_motor',
    planRate = 5,
    planResult: ReturnType<typeof plan> | null = null
  const planChoice: Partial<Record<Material, Recipe>> = {}
  offlineStatus((label) => {
    offlineLabel = label
    const output = document.getElementById('offline')
    if (output) output.textContent = label
  })
  function applySettings() {
    const scaling = 1 / settings.scale
    if (engine.getHardwareScalingLevel() !== scaling) engine.setHardwareScalingLevel(scaling)
    overview.resize()
    content.camera.maxZ = settings.distance
    scene.shadowsEnabled = settings.shadows > 0
    if (settings.shadows && content.shadow.mapSize !== settings.shadows)
      content.shadow.mapSize = settings.shadows
    player.sensitivity = settings.sensitivity
    sound.mute = settings.mute
    sound.volume = settings.volume
    sound.machineVolume = settings.machineVolume
    sound.uiVolume = settings.uiVolume
    sound.ambientVolume = settings.ambientVolume
    sound.update()
  }
  applySettings()
  const vista = new SessionWorld()
  for (const [kind, x, z] of [
    ['generator', 25, 31],
    ['miner', 24, 31],
    ['belt', 24, 32],
    ['smelter', 24, 33],
    ['constructor', 24, 34],
    ['storage', 24, 35],
  ] as const) {
    vista.place(
      { kind, x, z, rotation: 0, left: false },
      { x, z, range: 6, px: x * 4 + 7, pz: z * 4 + 2 },
    )
  }
  function settingsMenu() {
    menu('settings', 'Einstellungen', settingsPanel(settings, settingsFromStart))
    setText(el('graphics-info'), graphics)
  }
  const slot = createSaving(() => encode(world, player.pose), () => inSession, feedback)
  const why = (r: Result) => whyIn(world, r, selected)
  const costHint = (cost: Bag, sites?: Placement[]) => costHintIn(world, cost, sites)
  const buildingName = (k: Kind) => nameIn(world, k)
  // The desktop shell calls this before it closes the window (desktop/main.cjs).
  Object.assign(window, { ironFrontierSave: () => (inSession ? slot.save(false) : true) })
  let saves: SaveInfo[] = []
  /** Start menu with the chosen save, else the latest; true when "Fortsetzen" can load its current state. */
  async function loadMenu(chosen = Number(query.get('save')) || 0) {
    try {
      saves = await listSaves()
      const save = saves.find((s) => s.id === chosen) ?? saves[0]
      const read = await readSlot(save?.id)
      // A game started meanwhile keeps its own save.
      if (inSession) return false
      const picked = query.has('save')
      if (picked) {
        query.delete('save')
        const url = new URL(location.href)
        url.searchParams.delete('save')
        history.replaceState(null, '', url.href)
      }
      slot.id = save?.id ?? null
      slot.name = save?.name ?? ''
      const imported = location.protocol === 'app:' && query.has('imported')
      if (imported) {
        const url = new URL(location.href)
        url.searchParams.delete('imported')
        history.replaceState(null, '', url.href)
      }
      slot.raw = read.raw
      slot.damaged = read.damaged
      slot.unreadable = read.unreadable
      start()
      if (read.damaged && !(await planets) && read.unreadable?.includes('"generator":"planet"'))
        feedback('Die Planetendaten fehlen, „' + save.name + '“ lässt sich gerade nicht laden. Der Spielstand ist nicht beschädigt. Starte das Spiel neu.')
      else if (read.backup)
        feedback('Hauptslot beschädigt oder aus einer neueren Version. Fortsetzen lädt die letzte gültige Sicherung.')
      else if (read.damaged) feedback('Der Spielstand „' + save.name + '“ ist beschädigt. Unter „Spielstände“ lässt sich ein anderer laden.')
      else if (imported && read.raw) feedback('Import abgeschlossen. Mit Fortsetzen starten.')
      else if (picked && read.raw) feedback('„' + save.name + '“ ist gewählt. Mit Fortsetzen starten.')
      return !read.damaged && Boolean(read.raw)
    } catch {
      if (inSession) return false
      start()
      feedback('Lokaler Speicher ist gesperrt. Ein neues Spiel und JSON-Export sind verfügbar.')
      return false
    }
  }
  function importFile() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      try {
        if (file.size > cityLimits.saveBytes) throw Error('Datei größer als 32 MiB.')
        const raw = await file.text()
        decode(raw)
        saves = await listSaves()
        if (!room()) return
        const id = await writeSlot(raw, null, freeName(saves, file.name.replace(/\.json$/i, '')))
        if (inSession) return
        if (location.protocol === 'app:') {
          // Electron can reject pointer lock on the old document after the file dialog.
          const url = new URL(location.href)
          url.searchParams.set('imported', '1')
          url.searchParams.set('save', String(id))
          location.replace(url.href)
          return
        }
        if (await loadMenu(id)) feedback('Import abgeschlossen. Mit Fortsetzen starten.')
      } catch (error) {
        feedback('Import fehlgeschlagen · ' + String(error))
      }
    }
    input.click()
  }
  function deliveryRows(target: Bag, delivered: Bag, action: string, locked = false, store: 'storage' | 'polymer_depot' = 'storage') {
    return items.filter((k) => target[k]).map((k) => {
      const count = delivered[k] ?? 0
      const n = locked ? 0 : Math.min(world.available(k, store), target[k]! - count)
      return (
        '<div class="order"><strong>' +
        names[k] + '　' + count + ' / ' + target[k] +
        '</strong><label>Menge <input type="number" id="qty-' + k +
        '" min="1" max="' + n + '" value="' + n + '"' + (n ? '' : ' disabled') +
        '></label>' + button(action + '/' + k, 'Liefern', !n) + '</div>'
      )
    }).join('')
  }
  function followUpPanel() {
    const order = world.nextFollowUp,
      active = world.followUp
    if (!order) return '<h2>Folgeaufträge abgeschlossen</h2>'
    return (
      '<h2>Folgeauftrag ' + (world.completedFollowUps.length + 1) + ' / ' + followUps.length +
      ' · ' + order.title + '</h2><p>' + order.instruction + '</p>' +
      (order.unlock ? '<p>Freischaltung · ' + catalog[order.unlock].label + '</p>' : '') +
      (active
        ? '<p id="follow-up-activity">' + world.followUpActivity() + '</p>' +
          deliveryRows(order.goal, active.delivered, 'deliver-follow-up')
        : '<p>Lieferung aus Endlagern · ' + describe(order.goal) + '</p>' +
          button('accept-follow-up', 'Folgeauftrag annehmen'))
    )
  }
  function motorStatus() {
    const t = world.motorTest
    if (!world.researched.includes('industrial_mastery'))
      return 'Stabilitätstest ab Forschung Industrielle Meisterschaft'
    if (t.streak >= motorWindows) return 'Stabilitätstest bestanden'
    if (t.start === null) return 'Stabilitätstest · wartet auf den ersten Motor'
    const left = Math.max(0, Math.ceil((t.start + motorWindow - world.tick) / 10))
    return (
      'Stabilitätstest · Fenster ' + (t.streak + 1) + ' / ' + motorWindows + ' · ' +
      t.count + ' / ' + motorTarget + ' Motoren · noch ' +
      Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
    )
  }
  function summary() {
    const seconds = Math.floor(world.tick / 10)
    const rows: [string, string][] = [
      ['Spielzeit', Math.floor(seconds / 3600) + ' h ' + String(Math.floor(seconds / 60) % 60).padStart(2, '0') + ' min'],
      ['Gebäude', String(world.buildings.size)],
      ['Forschung', world.researched.length + ' / ' + implemented.length],
      ['Phasen', world.completedPhases.length + ' / ' + phases.length],
      ['Elektromotoren produziert', String(world.produced.electric_motor ?? 0)],
    ]
    return (
      '<dl>' +
      rows.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('') +
      '</dl>'
    )
  }
  function finishGame() {
    menu(
      'complete',
      'Fabrik vollendet',
      '<p>Alle drei Phasen sind abgeschlossen. An der Station wartet der Chemieauftrag.</p>' +
        summary() +
        button('play', 'Weiterspielen'),
    )
  }
  function chemistryProgress() {
    const { polymers, fuelMl } = world.chemistry
    return 'Kunststoff ' + (polymers.plastic ?? 0) + '/' + polymerGoal.plastic +
      ' · Kautschuk ' + (polymers.rubber ?? 0) + '/' + polymerGoal.rubber +
      ' · Brennstoff ' + litres(fuelMl) + ' / ' + litres(fuelGoal)
  }
  function chemistryPanel() {
    if (world.chemistryComplete)
      return '<h2>Chemieauftrag abgeschlossen</h2><p>' + chemistryProgress() + '</p>'
    const ready = world.canDeliverChemistry
    const fuel = ready ? Math.min(world.availableFuel(), fuelGoal - world.chemistry.fuelMl) : 0
    const next = (['fluid_handling', 'oil_extraction', 'refining', 'polymers', 'industrial_chemistry'] as const)
      .find((tech) => !world.researched.includes(tech))
    return '<h2>Chemieauftrag</h2>' +
      (ready
        ? '<p>Fördere Kunststoff und Kautschuk ins Polymer-Lieferdepot und Brennstoff ins Brennstofflager. Gib die Lieferung hier ab.</p>'
        : '<p>Lieferung nach Forschung Industriechemie. Nächste Forschung · ' + techs[next ?? 'industrial_chemistry'].label + '.</p>') +
      deliveryRows(polymerGoal, world.chemistry.polymers, 'deliver-polymer', !ready, 'polymer_depot') +
      '<div class="order"><strong>Brennstoff　' + litres(world.chemistry.fuelMl) + ' / ' + litres(fuelGoal) +
      '</strong><label>Liter <input type="number" id="qty-fuel" min="0.001" step="0.001" max="' +
      fuel / 1000 + '" value="' + fuel / 1000 + '"' + (fuel ? '' : ' disabled') + '></label>' +
      button('deliver-fuel', 'Liefern', !fuel) + '</div>'
  }
  function electronicsProgress() {
    const { delivered } = world.electronics
    return 'Leiterplatten ' + (delivered.pcb ?? 0) + '/' + electronicsGoal.pcb +
      ' · Computer ' + (delivered.computer ?? 0) + '/' + electronicsGoal.computer +
      ' · Controller ' + (delivered.controller ?? 0) + '/' + electronicsGoal.controller
  }
  function electronicsPanel() {
    if (world.electronicsComplete)
      return '<h2>Elektronikauftrag abgeschlossen</h2><p>' + electronicsProgress() + '</p>'
    const next = electronicsTechs.find((tech) => !world.researched.includes(tech))
    return '<h2>Elektronikauftrag</h2>' +
      '<p>Stelle Leiterplatten, Computer und Controller her, lagere sie in normalen Lagern und liefere sie hier ab.</p>' +
      (next ? '<p>Nächste Forschung · ' + techs[next].label + '.</p>' : '') +
      deliveryRows(electronicsGoal, world.electronics.delivered, 'deliver-electronics')
  }
  function energyProgress() {
    return 'Legierungsmodule ' + (world.energy.delivered.advanced_alloy ?? 0) + '/50 · Batterien ' + (world.energy.delivered.battery ?? 0) + '/20'
  }
  function energyPanel() {
    if (world.energyComplete) return '<h2>Energieauftrag abgeschlossen</h2><p>' + energyProgress() + '</p>' + settlementPanel()
    const next = nextTech(itemTechs(energyGoal, world.researched, world.recipes), world.researched, world.recipes, world.techs)
    return '<h2>Energieauftrag</h2><p>Lagere Legierungsmodule und Batterien in normalen Lagern und liefere sie hier ab.</p>' +
      (next ? '<p>Nächste Forschung · ' + techs[next].label + '.</p>' : '') +
      deliveryRows(energyGoal, world.energy.delivered, 'deliver-energy')
  }
  // V0.9 (D-64): the goal line and the phase guide refer to the east settlement only.
  function eastSettlement() {
    return world.settlements.find((s) => s.region === 'east')
  }
  // V0.9 (D-64): the settlement of a building's region; a supply hub always has one.
  function settlementAt(b: Building) {
    return world.settlements.find((s) => s.region === regionOf(b.x, b.z, world.spec))
  }
  function settlementComplete() {
    return eastSettlement()?.goal?.minutes === settlementGoal.minutes
  }
  function settlementProgress() {
    const east = eastSettlement()
    if (settlementComplete()) return !world.researched.includes('planetary_coordination')
      ? 'Siedlungsauftrag abgeschlossen · ' + nextResearch(world, 'planetary_coordination')
      : planetaryProgress(world)
    const research = nextResearch(world, east?.hub ? 'civic_industry' : 'settlement_services')
    if (research) return 'Pioniersiedlung · ' + research
    if (!east?.hub) return 'Pioniersiedlung · Versorgungshub in der Ostregion bauen'
    return 'Pioniersiedlung · ' + east.population + '/' + settlementGoal.population +
      ' Einwohner · ' + (east.goal?.minutes ?? 0) + '/' + settlementGoal.minutes + ' volle Minuten'
  }
  function settlementPanel() {
    if (settlementComplete()) return '<h2>Siedlungsauftrag abgeschlossen</h2>' + planetaryPanel(world)
    const s = eastSettlement()
    const last = s?.last
    return '<h2>Siedlungsauftrag</h2><p>' + settlementProgress() + '</p>' +
      '<p>Versorge mindestens 100 Einwohner zehn volle Spielminuten mit Nahrung, Trinkwasser, Strom und Konsumgütern.</p>' +
      (last ? '<p>Letzte Minute · Nahrung ' + last.food + ' % · Wasser ' + last.potable_water +
        ' % · Strom ' + last.power + ' % · Konsumgüter ' + (last.consumer_goods ?? '—') + ' %</p>' : '')
  }
  function phasePanel() {
    const phase = world.phase
    if (!phase) return '<h2>' + phasesDoneTitle(world) + '</h2>' + summary()
    const locked = Boolean(phase.research && !world.researched.includes(phase.research))
    const delivered = items.every((k) => (world.phaseDelivered[k] ?? 0) === (phase.goal[k] ?? 0))
    return (
      '<h2>' + phase.title + '</h2>' +
      (locked ? '<p>Lieferung nach Forschung ' + techs[phase.research!].label + '</p>' : '') +
      (phase.id === 'electromechanics'
        ? '<p>' + motorStatus() + '</p>' +
          (delivered && world.motorTest.streak < motorWindows
            ? '<p>Lieferung vollständig · Phase schließt nach bestandenem Stabilitätstest</p>'
            : '')
        : '') +
      deliveryRows(phase.goal, world.phaseDelivered, 'deliver-phase', locked)
    )
  }
  // D-101 (G2): move goods in amounts, only in the civilization profile; the other profiles keep their single buttons.
  function goodsRows(b: Building) {
    if (!world.civilization) return ''
    const row = (verb: 'take' | 'put', k: Item, n: number) =>
      '<li><span>' + names[k] + ' · ' + n + '</span>' +
      [10, 50].map((m) => button(verb + '/' + k + '/' + m, String(m), n < m)).join('') +
      button(verb + '/' + k, 'alle') + '</li>'
    const out = items.filter((k) => (b.input[k] ?? 0) + (b.output[k] ?? 0) > 0)
    const put = b.kind === 'supply_hub' ? hubGoods(world) : b.kind === 'storage' || b.kind === 'hand_cart' ? items : []
    const own = put.filter((k) => world.inventory[k])
    return (b.kind !== 'supply_hub' && out.length ? '<p><b>Entnehmen</b></p><ul class="goods">' + out.map((k) => row('take', k, (b.input[k] ?? 0) + (b.output[k] ?? 0))).join('') + '</ul>' : '') +
      (own.length ? '<p><b>Aus dem Inventar einlagern</b></p><ul class="goods">' + own.map((k) => row('put', k, world.inventory[k]!)).join('') + '</ul>' : '')
  }
  function outletRows(b: Building) {
    if (!world.researched.includes('logistics_1'))
      return '<p>Lagerausgang: Forschung Logistik I</p>'
    const filters = items.filter((k) => b.input[k] || k === b.outlet)
    return (
      '<div class="outlet">' +
      button('outlet/closed', (b.outlet ? '' : '✓ ') + 'Ausgang geschlossen') +
      button('outlet/all', (b.outlet === 'all' ? '✓ ' : '') + 'Alle Waren') +
      filters
        .map((k) => button('outlet/' + k, (b.outlet === k ? '✓ ' : '') + 'Nur ' + names[k]))
        .join('') +
      '</div>'
    )
  }
  // D-100 (Z3): after the first delivery the station reports on the settlers instead of handing out orders.
  // Z5: used power against Stufe 1 (all sunlight on the planet's disc), and the next fuel on the way there.
  function stageOneLine() {
    const goal = stageOneKw(world.spec, sphereOf(world.spec)?.radius),
      used = world.usedPower,
      share = (used / goal) * 100
    const gw = goal >= 1e6 ? (goal / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' GW' : watt(goal)
    const way = world.researched.includes('nuclear_fuel')
      ? 'Kernkraft ist erforscht: Reaktoren tragen den Weg weiter.'
      : world.researched.includes('refining')
      ? 'Kohlegeneratoren verbrennen auch Brennstoffkanister, wenn die Kohle ausgeht. Danach: Kernbrennstoff.'
      : 'Kohle zuerst. Später verbrennen Kohlegeneratoren auch Brennstoffkanister aus Öl, danach kommt Kernkraft.'
    return '<p>Energie · genutzt ' + watt(used) + ' · Stufe 1: ' + gw + ' · ' +
      share.toLocaleString('de-DE', { maximumSignificantDigits: 2 }) + ' %</p><p class="slot-hint">' + way + '</p>'
  }
  const amount = (c: Need, n: number) => (c === 'potable_water' ? fmt(n / 1000) + ' L' : fmt(n))
  const needName = (c: Need) => (c === 'potable_water' ? 'Trinkwasser' : names[c])
  // D-105: the way from the coal stove to the heat pump.
  function heatingRow(b: Building, s: Settlement) {
    if (!world.cityRules) return ''
    const heated = heatedPeople(s), stock = hubStock(world, b, 'heat_pump'), open = Math.ceil((s.population - heated) / heatPump.people),
      tech = world.recipes.make_heat_pump.unlock!
    if (!world.researched.includes(tech))
      return '<p><b>Heizung</b> · Kohleöfen. Ab der Forschung „' + world.techs[tech].label + '“ ersetzen Wärmepumpen die Kohle.</p>'
    return '<p><b>Heizung</b> · Wärmepumpen für ' + heated + ' von ' + s.population + ' Einwohnern' +
      (heated ? ' · Strom dafür ' + watt(heated * heatPump.kwPerPerson) : '') + '. ' +
      (!open ? 'Die Siedlung braucht keine Kohle mehr.'
        : stock ? 'Vorrat ' + stock + (heatPumpFits(world, b, s) ? ', der Hub baut jede Minute mit vollem Strom eine ein.' : ', aber die nächste braucht ' + watt(nextPumpKw(s)) + ' freie Leistung im Netz.')
          : 'Bring ' + open + (open === 1 ? ' Wärmepumpe' : ' Wärmepumpen') + ' zum Hub. Jede heizt ' + heatPump.people + ' Einwohner und braucht ' + watt(heatPump.people * heatPump.kwPerPerson) + ' Strom statt Kohle.') + '</p>'
  }
  // D-101 (G3): what the settlement wants next, and what the player gets for it.
  function nextNeedRows(s: Settlement) {
    if (!world.cityRules) return ''
    const next = nextNeed(world, s)
    if (!next) return '<p>Alle Bedürfnisse sind bekannt. Jeder weitere Einwohner ist eine Fachkraft mehr, solange die Waren reichen.</p>'
    const room = settlementHousing(world, s)
    const goods = next.goods.map((g) => '<li>' + (g.have >= g.want ? '✓ ' : '') + needName(g.good) + ' (' + g.use + ') · Vorrat ' + amount(g.good, g.have) + ' von ' + amount(g.good, g.want) +
      ' · danach ' + amount(g.good, ((next.from + settlementSpec.grow) * g.per100) / 100) + '/min' +
      (g.tech && !world.researched.includes(g.tech) ? ' · zuerst „' + world.techs[g.tech].label + '“ erforschen' : '') + '</li>').join('')
    return '<p><b>Nächstes Bedürfnis ab ' + next.from + ' Einwohnern</b>' + (next.ready ? ' · bereit' : '') + '</p><ul>' + goods + '</ul>' +
      '<p>Dafür bekommst du: Wachstum ' + (next.until === Infinity ? 'über ' + next.from : 'bis ' + next.until) + ' Einwohner' +
      (next.opens.length ? ' und Fachkräfte für ' + next.opens.map((t) => world.techs[t].label + ' (' + world.techs[t].people + ')').join(', ') : '') + '.</p>' +
      (room <= next.from && s.population >= room ? '<p>Der Wohnraum ist mit ' + room + ' Plätzen voll. Baue ein Wohnmodul.</p>' : '')
  }
  // The next research that waits for more supplied inhabitants (D-100, Z3).
  function nextThreshold() {
    return (Object.keys(world.techs) as Tech[]).filter((t) => implemented.includes(t) && !world.researched.includes(t) && world.techs[t].people > world.skilled)
      .sort((a, b) => world.techs[a].people - world.techs[b].people)[0]
  }
  function civilizationPanel() {
    const rows = world.settlements.map((s) => {
      const hub = world.buildings.get(s.hub ?? 0)
      return '<li>Siedlung ' + regionTable()[s.region].label + ' · ' + s.population + ' Einwohner · Wohnraum ' + settlementHousing(world, s) +
        ' · ' + (fullySupplied(s) ? 'voll versorgt' : s.last ? 'nicht voll versorgt' : 'erste Minute läuft') + (hub ? '' : ' · Hub fehlt') + nextNeedRows(s) + '</li>'
    })
    const next = nextThreshold()
    return '<h2>Siedler</h2>' +
      (rows.length
        ? '<ul>' + rows.join('') + '</ul>'
        : '<p>Erforsche „' + world.techs.settlement_services.label + '“ und baue einen Versorgungshub. Dann kommen die ersten ' + civilizationSettlement.start + ' Siedler.</p>') +
      '<p>Fachkräfte · ' + world.skilled + ' versorgte Einwohner' + (world.researchBonus ? ' · Forschung +' + world.researchBonus + ' % schneller' : '') + '</p>' +
      (next ? '<p>Nächste Schwelle · ' + world.techs[next].label + ' braucht ' + world.techs[next].people + ' versorgte Einwohner.</p>' : '') +
      stageOneLine() +
      '<p class="slot-hint">Siedler brauchen Waren jede Minute. Versorgte Einwohner sind Fachkräfte: Sie schalten Forschung frei und beschleunigen sie. Wohnhäuser schaffen Platz für mehr.</p>'
  }
  function station() {
    const list = world.checklist()
    const history = world.completedFollowUps.length
      ? '<ul class="follow-up-history">' +
        followUps.slice(0, world.completedFollowUps.length)
          .map((done) => '<li>✓ ' + done.title + '</li>').join('') +
        '</ul>'
      : ''
    const journal = world.won
      ? world.phase
        ? '<h2>Schichtbuch · ' + world.phase.title + '</h2><ol>' +
          phaseSteps(world).map(({ step, done }) => '<li>' + (done ? '✓ ' : '') + step.title + '</li>').join('') +
          '</ol>'
        : ''
      : '<h2>Schichtbuch</h2><ol>' +
        tutorial.map((_, i) => '<li>' + (list[i] ? '✓ ' : '') + taskText(i) + '</li>').join('') +
        '</ol>'
    menu(
      'station',
      'Versorgungsstation',
      (world.won && world.civilization
        ? civilizationPanel()
        : world.won
        ? (world.phase ? phasePanel() : (world.electronicsComplete ? energyPanel() : '') + (world.chemistryComplete ? electronicsPanel() : '') + chemistryPanel() + phasePanel()) + followUpPanel()
        : '<h2>Lieferauftrag</h2>' + deliveryRows(goal, world.delivered, 'deliver')) +
        // D-100 (Z1): where the station takes its goods from in the civilization profile.
        (world.civilization ? '<p class="slot-hint">Die Station nimmt aus deinem Inventar und aus Lagern bis ' + supplyRange + ' m um die Station.</p>' : '') +
        journal + history +
        (world.won ? '' : button('skip', world.flags.skip ? 'Hinweise einblenden' : 'Hinweise ausblenden')) +
        button('play', 'Zurück ins Spiel'),
    )
  }
  hud.innerHTML =
    '<div id="resume-mouse" role="status" hidden>Klicke ins Spielfeld, um die Maussteuerung aufzunehmen.</div><div class="reticle" id="aim" aria-hidden="true"></div><aside><div id="guide" hidden><b id="guide-title" role="status"></b><div id="guide-instruction"></div><div id="guide-needs"></div><div id="guide-target"></div><div id="guide-handoff"></div></div><b id="mission">Iron Frontier</b><small id="diag"></small><small id="scanner" hidden></small><small id="waypoint" hidden></small><small id="warnings" hidden></small></aside><output id="view-angle" hidden></output><footer><div id="hint"></div><div id="notice"></div><div class="slots"></div></footer>'
  renderSlots()
  const el = (id: string) => document.getElementById(id)!
  // Grouped warnings of the machines and power plants, shared by the map, the HUD line and the warning call.
  function currentWarnings() {
    return [...settlementWarnings(world), ...groupWarnings([...world.buildings.values()]
      .filter((b) => monitored(b.kind))
      .map((b) => ({ id: b.id, kind: b.kind, x: b.x, z: b.z, status: warningStatus(world, b) })))]
  }
  function feedback(value: string) {
    const out = panel.querySelector('.feedback')
    if (out) out.textContent = value
    setText(el('notice'), value)
  }
  function releasePointer() {
    if (pointerRelease || document.pointerLockElement !== canvas) return
    pointerRelease = new Promise<void>((resolve) => {
      function released() {
        if (document.pointerLockElement === canvas) return
        document.removeEventListener('pointerlockchange', released)
        pointerRelease = null
        resolve()
      }
      document.addEventListener('pointerlockchange', released)
      document.exitPointerLock()
    })
  }
  function menu(id: string, title: string, body: string) {
    menuVersion++
    playing = false
    mouseDragging = false
    // A drag that is still held must not build or demolish behind the menu on release.
    lineStart = null
    areaStart = null
    hands.cancel()
    player.reset()
    clock.reset()
    hold = 0
    screen = id
    factory.preview(null)
    factory.markRemovals([])
    guideView.hide()
    clearTimeout(craftTimer)
    craftTimer = 0
    clearInterval(logisticsTimer)
    releasePointer()
    hud.hidden = true
    panel.hidden = false
    panel.dataset.screen = id
    lastMenuFrame = -Infinity
    sound.ambient(0)
    sound.nature?.rest()
    sound.machines?.rest()
    panel.innerHTML =
      '<section><h1>' + title + '</h1>' + body + '<p class="feedback" role="status"></p></section>'
    // Without preventScroll, focusing a deep button scrolls the heading out of view.
    panel.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true })
  }
  function start() {
    overview.leave(content.camera)
    overhead = false
    updateCursor()
    content.camera.position.set(109, 5.8, 146)
    content.camera.setTarget(new Vector3(99, 1.7, 130))
    factory.sync(vista, content.camera)
    if (slot.raw) factory.preloadLab(slot.raw)
    const latest = slot.raw ? saves.find((s) => s.id === slot.id) : undefined
    menu(
      'start',
      'Iron Frontier',
      '<p class="intro">Schlage Erz, ernte Biomasse und verkable deine erste Fabrik ' + (onPlanet(planetNote()) ? 'auf einem runden Planeten; beim ersten Mal lädt er bis zu einer Minute' : 'auf einer 4&nbsp;×&nbsp;4&nbsp;km großen Karte') + '. Klassik startet auf der kleinen festen Karte mit Bauteilen und Funkstrom.</p><div class="start-actions">' +
        button('new', 'Neues Spiel') +
        button('classic', 'Klassik') +
        button('new-world', 'Neue Welt') +
        button('continue', 'Fortsetzen', !slot.raw) +
        button('saves', 'Spielstände', !saves.length) +
        (__PLANETS__.length ? button('planets', 'Planeten erkunden') : '') +
        button('import', 'Spielstand importieren') +
        (slot.unreadable ? button('export-unreadable', 'Unlesbaren Stand exportieren') : '') +
        button('settings', 'Einstellungen') +
        button('repair-graphics', 'Grafikstart reparieren') +
        '</div>' + (latest ? '<p class="slot-hint">Fortsetzen lädt „' + escapeHtml(latest.name) + '“ · ' + savedAt(latest.saved) + '</p>' : '') +
        '<small>Desktop · Version ' + version + '　<span id="offline">' +
        offlineLabel +
        '</span></small>',
    )
  }
  // D-117: the magnetic planet is a page of its own beside the game until it can be played; a visit does not touch any save.
  function planetsMenu() {
    menu(
      'planets',
      'Planeten erkunden',
      '<p class="intro">Zu Fuß, schwimmend oder im Flug über einen ganzen Planeten. Hier wird nichts gebaut, dein Spielstand bleibt unberührt. Das Laden kann eine Minute dauern.</p><div class="start-actions">' +
        __PLANETS__.map((p) => button('planet/' + p.id, p.name)).join('') + '</div>' + button('planets-back', 'Zurück'),
    )
  }
  // V0.10 H02: a generated world; size, rules and seed are kept while the panel is open.
  const draft = newWorldDraft()
  function newWorldMenu(focus = '') {
    menu(
      'new-world',
      'Neue Welt',
      newWorldPanel(draft, planetNote()) + button('world-start', 'Welt starten') + button('fixed-map', 'Feste Karte starten') + button('world-back', 'Zurück'),
    )
    if (focus) panel.querySelector<HTMLElement>(focus)?.focus()
  }
  /** A new game takes a save of its own the first time it is saved; no other save is touched (D-89). */
  function begin(next: SessionWorld, name: string) {
    slot.id = null
    slot.name = freeName(saves, name)
    slot.raw = null
    slot.unreadable = undefined
    inSession = true
    setText(el('notice'), '')
    world = next
    player.spec = world.spec
    planResult = null
    undo = null
    player.restore()
    factory.sync(world, content.camera)
    enter()
  }
  function room() {
    if (saves.length < maxSaves) return true
    feedback('Alle ' + maxSaves + ' Speicherplätze sind belegt. Lösche zuerst unter „Spielstände“ einen Stand.')
    return false
  }
  async function savesMenu(note = '') {
    const version = menuVersion
    try {
      const list = await listSaves()
      if (version !== menuVersion) return
      saves = list
      menu('saves', 'Spielstände', savesPanel(saves, slot.id, inSession))
      feedback(note)
    } catch {
      feedback('Lokaler Speicher ist gesperrt. JSON-Export ist verfügbar.')
    }
  }
  function saveNameMenu(save: SaveInfo | null) {
    menu(
      'save-name',
      save ? 'Spielstand umbenennen' : 'Als neuen Stand speichern',
      (save ? '' : '<p>Du spielst danach im neuen Stand weiter. Der bisherige bleibt, wie er zuletzt gespeichert wurde.</p>') +
        '<label class="group-name">Name <input id="save-name" maxlength="36" autocomplete="off" spellcheck="false"></label>' +
        '<div class="catalog-actions">' + button('save-named/' + (save?.id ?? 'new'), 'Speichern') + button('saves', 'Abbrechen') + '</div>',
    )
    const input = panel.querySelector<HTMLInputElement>('#save-name')!
    input.value = save?.name ?? freeName(saves, slot.name)
    input.onkeydown = (e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      void nameSave(save, input.value)
    }
    input.focus({ preventScroll: true })
    input.select()
  }
  async function nameSave(save: SaveInfo | null, text: string) {
    if (!text.trim()) return feedback('Gib einen Namen ein.')
    const name = freeName(saves.filter((s) => s.id !== save?.id), text)
    if (!save) {
      const submit = panel.querySelector<HTMLButtonElement>('[data-act="save-named/new"]')!
      if (submit.disabled) return
      submit.disabled = true
      if (await slot.save(false, name)) await savesMenu('Gespeichert · ' + name)
      else submit.disabled = false
      return
    }
    try {
      await renameSave(save, name)
      if (save.id === slot.id) slot.name = name
      await savesMenu('Umbenannt · ' + name)
    } catch (error) {
      feedback('Umbenennen fehlgeschlagen · ' + String(error))
    }
  }
  async function openSave(save: SaveInfo) {
    if (!inSession) {
      if (await loadMenu(save.id)) continueGame()
      return
    }
    // A fresh page drops everything the running game left in memory, as "Hauptmenü" does.
    if (!(await slot.save(false))) return
    inSession = false
    const url = new URL(location.href)
    url.searchParams.set('save', String(save.id))
    location.replace(url.href)
  }
  async function exportSave(save: SaveInfo) {
    try {
      const read = await readSlot(save.id),
        raw = read.raw ?? read.unreadable
      if (!raw) return feedback('„' + save.name + '“ enthält keinen Stand.')
      download(raw, saveFileName(save.name))
      feedback(read.raw ? (read.backup ? 'Letzte gültige Sicherung exportiert · ' : 'Exportiert · ') + save.name : 'Unlesbaren Stand exportiert · ' + save.name)
    } catch (error) {
      feedback('Export fehlgeschlagen · ' + String(error))
    }
  }
  async function removeSave(save: SaveInfo) {
    if (!confirm('Spielstand „' + save.name + '“ mit seiner Sicherung endgültig löschen?')) return
    try {
      await deleteSave(save.id)
      if (save.id === slot.id) {
        slot.id = slot.raw = null
        slot.unreadable = undefined
      }
      await savesMenu('Gelöscht · ' + save.name)
    } catch (error) {
      feedback('Löschen fehlgeschlagen · ' + String(error))
    }
  }
  function continueGame() {
    if (!slot.raw) return
    const state = decode(slot.raw)
    if (natural(state.world.spec)) afterNote('Spielstand wird geladen …', () => resumeGame(state))
    else resumeGame(state)
  }
  function resumeGame(state: ReturnType<typeof decode>) {
    inSession = true
    setText(el('notice'), '')
    world = state.world
    // V0.10 A10/B06: der Spieler übernimmt die Maße der geladenen Welt (z. B. Testwelt 512 × 512).
    player.spec = world.spec
    planResult = null
    undo = null
    demolition = world.guide.enabled && world.guide.practice === 'exit'
    player.restore(state.pose)
    factory.sync(world, content.camera)
    enter()
  }
  /** The browser refuses the mouse some seconds after the click; the pause menu then offers a fresh one. */
  function enter() {
    pause()
    void play()
  }
  /** A large world blocks for seconds: paint the note first and drop clicks made in the meantime. */
  let busyUntil = 0
  // A double click arrives before the deferred run starts: the second one would generate the world again.
  let noting = false
  function afterNote(note: string, run: () => void) {
    if (noting) return
    noting = true
    feedback(note)
    requestAnimationFrame(() => setTimeout(() => {
      feedback('')
      try {
        run()
      } finally {
        noting = false
        busyUntil = performance.now()
      }
    }))
  }
  /** Without a spec the world is the fixed 96 × 96 map. */
  function newSession(profile: NewWorld['profile'], spec?: WorldSpec) {
    // D-100: Zivilisation gibt es nur auf neuen Welten; auf der festen Karte gilt dafür das Industrieprofil.
    if (profile === 'civilization') return new SessionWorld(true, 'industrial', spec, Boolean(spec))
    return profile === 'industrial' ? new SessionWorld(true, 'industrial', spec) : new SessionWorld(false, 'legacy', spec)
  }
  function startWorld() {
    const read = readNewWorld(draft),
      seed = panel.querySelector<HTMLInputElement>('#world-seed')
    seed?.setAttribute('aria-invalid', String('error' in read))
    if ('error' in read) {
      feedback(read.error)
      seed?.focus()
      return
    }
    if (room()) begin(newSession(draft.profile, read.spec), 'Neue Welt ' + read.spec.seed)
  }
  function pause() {
    if (playing) slot.autosave()
    menu(
      'pause',
      'Pause',
      '<p>Regelprofil ' + (world.civilization ? 'Zivilisation' : world.profile === 'industrial' ? 'Industrie' : world.foundations ? 'Foundations' : 'Klassik') + '</p>' +
        button('play', 'Fortsetzen', Boolean(graphicsError)) +
        button('save', 'Speichern') +
        button('saves', 'Spielstände') +
        button('export', 'JSON exportieren') +
        button('repair-graphics', 'Grafikstart reparieren') +
        (world.guideComplete && !world.phase
          ? ''
          : button(
              'guide',
              world.guide.enabled
                ? 'Einführung ausblenden'
                : world.guide.zoomed
                  ? 'Einführung fortsetzen'
                  : 'Einführung starten',
            )) +
        button('statistics', 'Produktionsstatistik') +
        button('settings', 'Einstellungen') +
        button('spawn', 'Zur Startzone') +
        button('home', 'Hauptmenü'),
    )
  }
  function workshop() {
    const { stage, charcoal, job } = world.work
    const list = operations(world)
    const active = list.find((op) => op.id === job?.id)
    const jobText = job && active
      ? '<p>' + active.label + ' · noch ' + job.count + ' · <span id="job-time">' + job.ticks / 10 + '</span> s</p>' +
        button('cancel-work', 'Auftrag abbrechen')
      : '<p>Halte E am Strauch oder Flöz. Aufträge laufen im Spiel und im Inventar weiter.</p>'
    return '<h2>Feldwerkstatt</h2><p>' + ['Grundausrüstung', 'Klappwerkbank', 'Feldofen und Meiler', 'Metallwerkbank und Feldofen', 'Metallwerkbank, Feldofen und Handbohrer'][stage] +
      (stage >= 2 ? ' · Holzkohle ' + charcoal + ' / 100' : '') + '</p>' + jobText +
      list.map((op) => {
        const cost = describe(op.input) + (op.heat ? ' + 1 Holzkohle' : '')
        const disabled = Boolean(job) || possible(world, op) !== 'ok'
        return '<div>' + button('work/' + op.id, op.label + ' · ' + cost +
          (total(op.output) ? ' → ' + describe(op.output) : '') + ' · ' + op.ticks / 10 + ' s', disabled) +
          (op.upgrade ? '' : button('batch/' + op.id, 'Bis zu 10 ×', disabled)) + '</div>'
      }).join('') +
      (total(world.inventory) > 490 ? '<h2>Platz schaffen</h2>' + items.filter((k) => world.inventory[k])
        .map((k) => button('discard/' + k, '1 × ' + names[k] + ' verwerfen')).join('') : '')
  }
  function inventory() {
    menu(
      'inventory',
      'Inventar',
      '<p>' +
        total(world.inventory) +
        ' / 500 Stück</p>' +
        // The first seven items are V0.2 stock; newer items appear once they are in the inventory. Empty groups are hidden.
        itemGroups
          .map(([title, list]) => {
            const shown = list.filter((k) => items.indexOf(k) < 7 || (world.inventory[k] ?? 0) > 0)
            return shown.length
              ? '<h2>' + title + '</h2><dl>' +
                  shown.map((k) => '<div><dt>' + names[k] + '</dt><dd>' + (world.inventory[k] ?? 0) + '</dd></div>').join('') +
                  '</dl>'
              : ''
          })
          .join('') +
        (world.foundations ? workshop() : '<h2>Werkbank</h2>' +
        Object.entries(world.recipes)
          .filter(([id]) => world.canUseRecipe(id as Recipe) && handCraftable(id as Recipe))
          .map(([id, r]) =>
            button(
              'craft/' + id,
              r.label + ' · ' + describe(r.input) + ' → ' + describe(r.output),
              !affords(world.inventory, r.input),
            ),
          )
          .join('')) +
        button('play', 'Zurück ins Spiel'),
    )
    if (!world.foundations && world.guidance()?.stage === 'craft') markRecipe('craft', 'smelt_iron')
  }
  function statisticsView() {
    const filter = statMaterial && (isFluid(statMaterial) ? { fluid: statMaterial } : { item: statMaterial })
    const s = statistics(world, statWindow, { kind: statKind, region: statRegion, ...filter },
      world.cityRules ? (b) => warningStatus(world, b) : undefined)
    // Under 10 s of observation one job reads as hundreds per minute: no rate yet.
    const rateText = (n: number) => s.observed < 100 ? '–' : fmt(n)
    const rate = (n: number) => cell(rateText(n), true)
    const empty = (columns: number) => '<tr><td colspan="' + columns + '">Keine Daten</td></tr>'
    // 0.9.6-F: warnings are the machines whose status has a hint, grouped by reason.
    const settled = settlementWarnings(world).filter(({ first }) =>
      (!statKind || first.kind === statKind) && (!statRegion || regionOf(first.x, first.z, world.spec) === statRegion))
    warningGroups = [...settled, ...groupWarnings(s.machines.map((m) => {
      const b = world.buildings.get(m.id)!
      return { id: m.id, kind: m.kind, x: b.x, z: b.z, status: m.status === 'Liefert Strom' ? warningStatus(world, b) : m.status }
    }))]
    return {
      note: s.warming
        ? '<small>Anlauf · ' + Math.floor(s.observed / 10) + ' s von ' + statWindow / 10 + ' s beobachtet</small>'
        : '',
      tables:
        '<h2>Stromnetze</h2>' + (world.civilization ? stageOneLine() : '') +
        ([...world.gridLoad.keys()].map((id) => {
          const member = world.buildings.get(id)!
          const grid = world.grid(member)!
          const duration = grid.discharged ? Math.floor(grid.stored / (grid.discharged * 1000)) : 0
          return '<div><h3>Netz ' + id + '</h3><p>Leistung ' + watt(grid.capacity) + ' · Last ' + watt(grid.load) +
            ' · versorgt ' + watt(grid.served) + ' · abgeworfen ' + watt(grid.shed) + '</p>' +
            transferText(grid.transfer, world.energySpec) +
            '<p>Reserve ' + watt(gridReserve(grid.capacity, grid.served, grid.banks.map((b) => b.charge ?? 0), world.energySpec.bank.rate)) + ' · Speicher ' +
            storedPair(grid.stored, grid.storedMax, world.energySpec) +
            (grid.discharged ? ' · entlädt ' + watt(grid.discharged) + ' · etwa ' + duration + ' s' : grid.charged ? ' · lädt ' + watt(grid.charged) : '') + '</p>' +
            gridClasses(grid.consumers, grid.running) +
            // A town runs dozens of generators: one line per kind and state instead of one per building.
            (world.cityRules
              ? [...[...grid.reactors, ...grid.generators].reduce((n, b) => {
                  const state = catalog[b.kind].label + ' · ' + warningStatus(world, b)
                  return n.set(state, (n.get(state) ?? 0) + 1)
                }, new Map<string, number>())].map(([state, n]) => '<p>' + n + ' × ' + state + '</p>')
              : [...grid.generators, ...grid.reactors].map((b) => '<p>' + catalog[b.kind].label + ' ' + b.id + ' · ' + world.status(b) + '</p>')
            ).join('') + '</div>'
        }).join('') || '<p>Keine Stromnetze vorhanden.</p>') +
        '<table class="stats"><thead><tr><th>Ware</th><th class="num">Erzeugt/min</th><th class="num">Verbraucht/min</th></tr></thead><tbody>' +
        (s.items.length
          ? s.items
              .map((r) => '<tr>' + cell(names[r.item]) + rate(r.produced) + rate(r.consumed) + '</tr>')
              .join('')
          : empty(3)) +
        '</tbody></table>' +
        '<table class="stats"><thead><tr><th>Rezept</th><th class="num">Maschinen</th><th class="num">Soll/min</th><th class="num">Ist/min</th><th>Zustände</th></tr></thead><tbody>' +
        (s.recipes.length
          ? s.recipes
              .map((r) => {
                const side = (measure: 'target' | 'actual') => [
                  ...(r.target ? [(measure === 'target' ? fmt(r.target) : rateText(r.actual)) + ' Stück'] : []),
                  ...r.fluidRates.map((f) =>
                    fluidNames[f.fluid] + ' ' + (measure === 'target' ? fmt(f.target) : rateText(f.actual)) + ' L'),
                ].join('<br>')
                return '<tr>' + cell(world.recipes[r.recipe].label) + cell(String(r.machines), true) +
                  cell(side('target'), true) + cell(side('actual'), true) +
                  cell(Object.entries(r.states).map(([st, n]) => n + ' × ' + st).join(' · ')) + '</tr>'
              })
              .join('')
          : empty(5)) +
        '</tbody></table>' +
        '<table class="stats"><thead><tr><th class="num">Nr.</th><th>Gebäude</th><th>Rezept</th><th>Zustand</th><th>Strom</th><th>Eingang</th><th>Ausgang</th><th class="num">Ist/min</th></tr></thead><tbody>' +
        (s.machines.length
          ? s.machines
              .map((m) => {
                const b = world.buildings.get(m.id)!,
                  deposit = m.kind === 'miner' || m.kind === 'fuel_miner' ? ore(world.spec, b.x, b.z) : null
                return (
                  '<tr>' + cell(String(m.id), true) + cell(catalog[m.kind].label) +
                  cell(m.recipe ? world.recipes[m.recipe].label : deposit ? names[deposit] : '–') +
                  cell(m.status) + cell(m.powered === null ? '–' : m.powered ? 'ja' : 'nein') +
                  cell(describe(m.input)) +
                  cell([describe(m.output), fluidText(m.fluid)].filter(Boolean).join('<br>')) +
                  cell([
                    ...(m.actual || !m.fluidRates.length ? [rateText(m.actual) + ' Stück'] : []),
                    ...m.fluidRates.map((f) => fluidNames[f.fluid] + ' ' + rateText(f.actual) + ' L'),
                  ].join('<br>'), true) + '</tr>'
                )
              })
              .join('')
          : empty(8)) +
        '</tbody></table>' +
        '<h2>Warnungen</h2>' +
        (warningGroups.length
          ? '<table class="stats"><thead><tr><th>Grund</th><th class="num">Anzahl</th><th>Erstes Gebäude</th><th>Hinweis</th><th></th></tr></thead><tbody>' +
            warningGroups.map((g, i) => '<tr>' + cell(g.reason) + cell(String(g.ids.length), true) +
              cell(buildingName(g.first.kind) + ' bei ' + g.first.x + '/' + g.first.z) + cell(g.hint) +
              cell(button('warn/' + i, 'Zeigen')) + '</tr>').join('') + '</tbody></table>'
          : '<p>Keine Warnungen.</p>') +
        (s.fluids.length || (statMaterial && isFluid(statMaterial))
          ? '<h2>Stoffbilanz · Fluide</h2>' +
            '<table class="stats"><thead><tr><th>Fluid</th><th class="num">Erzeugt (L/min)</th><th class="num">Verbraucht (L/min)</th>' +
            '<th class="num">Saldo (L/min)</th><th class="num">Bestand (L)</th></tr></thead><tbody>' +
            (s.fluids.map((r) => '<tr>' + cell(fluidNames[r.fluid]) + rate(r.produced) + rate(r.consumed) +
              rate(r.balance) + cell(litres(r.stockMl), true) + '</tr>').join('') || empty(5)) +
            '</tbody></table>'
          : ''),
    }
  }
  function statisticsMenu() {
    // The planner can forecast any implemented production path before it is researched.
    const shown = (tech?: Tech) => !tech || implemented.includes(tech)
    // V0.8 (D-58): only fluids from a pump or a released recipe; potable water stays hidden until it is buildable.
    const shownFluids = fluids.filter(
      (f) => Object.values(pumpFluid).includes(f) || Object.values(world.recipes).some((r) => f in r.fluidOut && shown(r.unlock)),
    )
    const kindOptions = kinds.filter((k) => ((catalog[k].mw > 0 && k !== 'research_lab') || k === 'reactor') && shown(catalog[k].unlock))
    const planItems: Material[] = [
      // D-100 (Z6): canisters only where the profile uses them.
      ...worldItems(world.cityRules).filter((k) => Object.entries(world.recipes).some(([id, r]) =>
        Object.keys(r.output)[0] === k && shown(r.unlock) && (world.civilization || !civilizationOnly.has(id as Recipe)))),
      ...shownFluids,
    ]
    const alternative = alternatives(world.recipes)
    const p = planResult
    const view = statisticsView()
    menu(
      'statistics',
      'Produktionsstatistik',
      '<div class="stats-head">' +
        button('stats-window/600', (statWindow === 600 ? '✓ ' : '') + '60 s') +
        button('stats-window/3000', (statWindow === 3000 ? '✓ ' : '') + '5 min') +
        '<span id="stats-warm">' + view.note + '</span>' +
        '</div>' +
        '<div class="stats-filter"><label>Maschinen <select id="stats-kind">' +
        option('', 'Alle Maschinen', statKind) +
        kindOptions.map((k) => option(k, catalog[k].label, statKind)).join('') +
        '</select></label><label>Region <select id="stats-region">' +
        option('', 'Alle Regionen', statRegion) +
        world.regionsUnlocked.map((r) => option(r, regionTable()[r].label, statRegion)).join('') +
        '</select></label><label>Material <select id="stats-item">' +
        option('', 'Alle Waren und Fluide', statMaterial) +
        worldItems(world.cityRules)
          .filter((k, i) => i < 7 || Object.values(world.recipes).some((r) => (r.input[k] || r.output[k]) && shown(r.unlock)))
          .map((k) => option(k, names[k], statMaterial))
          .join('') +
        '<optgroup label="Fluide">' + shownFluids.map((f) => option(f, fluidNames[f], statMaterial)).join('') + '</optgroup>' +
        '</select></label>' +
        button('stats-filter', 'Filter anwenden') +
        '</div>' +
        '<div id="stats-live">' + view.tables + '</div>' +
        '<h2>Planer</h2><div class="stats-filter"><label>Ziel <select id="plan-item">' +
        planItems.map((k) => option(k, materialName(k) + (isFluid(k) ? ' (L/min)' : ' (Stück/min)'), planItem)).join('') +
        '</select></label><label>Rate/min <input type="number" id="plan-rate" min="0.1" step="0.1" value="' +
        planRate + '"></label>' +
        (Object.keys(alternative) as Material[]).map((m) =>
          '<label>' + materialName(m) + ' <select id="plan-alt-' + m + '">' +
          alternative[m]!.map((id) => option(id, world.recipes[id].label, planChoice[m] ?? defaultRecipe(m, world.recipes))).join('') +
          '</select></label>'
        ).join('') +
        button('stats-plan', 'Berechnen') +
        '</div>' +
        (p
          ? '<table class="stats"><thead><tr><th>Rezept</th><th class="num">Maschinen</th><th class="num">aufgerundet</th>' +
            '<th class="num">Auslastung</th><th class="num">Strom</th></tr></thead><tbody>' +
            p.machines
              .map((m) => '<tr>' + cell(world.recipes[m.recipe].label) + cell(fmt2(m.count), true) +
                cell(String(Math.ceil(m.count - 1e-6)), true) + cell(Math.round(m.utilization * 100) + ' %', true) +
                cell(watt(m.mw), true) + '</tr>')
              .join('') +
            '</tbody></table>' +
            '<h2>Rohstoffe</h2><ul class="plan-list">' +
            p.raw
              .map((r) => {
                // V0.10 F06: erreichbare Förderrate, Restbestand und Abhilfe nach Erschöpfung (nur Generator 'world').
                const f = rawForecast(world, r.item, r.perMin)
                return '<li>' + names[r.item] + ' ' + fmt(r.perMin) + '/min · ' + fmt(r.miners) + ' Miner · ' + watt(r.mw) +
                  (f.limiting === 'unlimited' ? '' : ' · <span class="plan-deposit">' + f.text + '</span>') + '</li>'
              })
              .join('') +
            p.rawFluids.map((r) => '<li>' + fluidNames[r.fluid] + ' ' + fmt(r.perMin) + ' L/min · ' + fmt(r.pumps) + ' Pumpen · ' + watt(r.mw) + '</li>').join('') +
            '</ul><h2>Energiebedarf</h2><p>Gesamt ' + watt(p.power.mw) + ' · ' + p.power.generators +
            (world.foundations ? ' Kohlegenerator(en) zu je ' + watt(world.energySpec.coal) + ' oder ' + Math.ceil(p.power.mw / world.energySpec.biomass) + ' Biomassegenerator(en) zu je ' + watt(world.energySpec.biomass) :
              (p.power.generators === 1 ? ' Generator zu ' : ' Generatoren zu je ') + watt(limits.power)) + '</p><h2>Nebenprodukte</h2><ul class="plan-list">' +
            ([
              ...items.filter((k) => p.byproducts[k]).map((k) => '<li>' + names[k] + ' ' + fmt(p.byproducts[k]!) + '/min</li>'),
              ...fluids.filter((f) => p.fluidByproducts[f]).map((f) => '<li>' + fluidNames[f] + ' ' + fmt(p.fluidByproducts[f]!) + ' L/min</li>'),
            ].join('') || '<li>Keine</li>') +
            '</ul>' +
            (items.some((k) => p.external[k]) || fluids.some((f) => p.externalFluids[f])
              ? '<h2>Fremdbedarf ohne Hauptrezept</h2><ul class="plan-list">' +
                items.filter((k) => p.external[k]).map((k) => '<li>' + names[k] + ' ' + fmt(p.external[k]!) + '/min</li>').join('') +
                fluids.filter((f) => p.externalFluids[f]).map((f) => '<li>' + fluidNames[f] + ' ' + fmt(p.externalFluids[f]!) + ' L/min</li>').join('') +
                '</ul>'
              : '') +
            '<p class="machine-note">Nebenprodukte und Fremdbedarf separat einplanen.</p>'
          : '') +
        button('play', 'Zurück ins Spiel'),
    )
  }
  // Only the measured tables change; filters, planner and buttons keep focus and scroll position.
  function refreshStatistics() {
    const view = statisticsView()
    el('stats-warm').innerHTML = view.note
    el('stats-live').innerHTML = view.tables
  }
  // D-49: the map and its state lines refresh every 500 ms while the menu is open; the world keeps running.
  function logisticsMenu() {
    menu(
      'logistics',
      'Planetenkarte',
      // D-78 E: the map in the middle; regions, layers and waypoints on the left; warnings, traffic and grids on the right.
      // The regional planner needs the full width and follows below.
      '<div class="map-layout"><div class="map-side">' +
        '<h2>Regionen</h2><p>' + worldLabels.system + ' · ' + worldLabels.body + '</p><div id="logistics-regions"></div>' +
        '<h2>Layer</h2><div id="map-layers" class="stats-filter" role="group" aria-label="Kartenlayer">' +
        mapLayers.map(([k, label]) => '<label><input type="checkbox" data-layer="' + k + '"' + (shownLayers.has(k) ? ' checked' : '') + '> ' + label + '</label>').join('') +
        '</div><h2>Wegpunkte</h2><div id="waypoints"></div>' +
        '<h2>Erkundung</h2><div id="trip"></div></div>' +
        '<div class="map-centre"><div id="logistics-map"></div></div>' +
        '<div class="map-side"><h2>Warnungen</h2><div id="map-warnings"></div><h2>Verkehr</h2><div id="logistics-list"></div>' +
        gridMenu(world) + '</div></div>' +
        regionalMenu(world, playerRegion()) +
        button('play', 'Zurück ins Spiel'),
    )
    shownRegions = ''
    shownWaypoints = ''
    shownWarnings = ''
    shownTrip = ''
    el('map-layers').onchange = (e) => {
      const input = e.target as HTMLInputElement,
        layer = input.dataset.layer as MapLayer
      if (input.checked) shownLayers.add(layer)
      else shownLayers.delete(layer)
      localStorage.setItem(layerKey, mapLayers.map(([k]) => k).filter((k) => !shownLayers.has(k)).join(','))
      refreshLogistics()
    }
    el('logistics-map').onclick = setWaypoint
    refreshLogistics()
    logisticsTimer = window.setInterval(refreshLogistics, 500)
  }
  // 0.9.9-C (D-74): a click on the map sets a waypoint on that cell; the newest one is the HUD target.
  // V0.10 A11: derselbe Kartenpunkt wie in der Darstellung → Zelle; die Gruppe trägt die Drehung nach Norden (D-97).
  function setWaypoint(e: MouseEvent) {
    const m = el('logistics-map').querySelector<SVGGElement>('svg > g')?.getScreenCTM()
    if (!m) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()),
      cell = mapCell(world.spec, p.x, p.y)
    if (!cell) return
    if (world.waypoints.length >= 8) {
      feedback('Höchstens acht Wegpunkte · zuerst einen löschen')
      return
    }
    let n = 1
    while (world.waypoints.some((q) => q.label === 'Wegpunkt ' + n)) n++
    world.waypoints.unshift({ x: cell.x, z: cell.z, label: 'Wegpunkt ' + n })
    feedback('Wegpunkt ' + n + ' gesetzt')
    refreshLogistics()
  }
  function refreshLogistics() {
    if (screen !== 'logistics') {
      clearInterval(logisticsTimer)
      return
    }
    const c = content.camera.position
    el('logistics-map').innerHTML = logisticsMap(world, { x: c.x / world.spec.cellMeters, z: c.z / world.spec.cellMeters, yaw: content.camera.rotation.y }, world.regionsUnlocked, shownLayers)
    const waypoints = waypointList(world.waypoints, world.spec)
    if (waypoints !== shownWaypoints) el('waypoints').innerHTML = (shownWaypoints = waypoints)
    // V0.10 G05: Erkundungsfahrt — Status und Schaltflächen; neu gebaut nur bei geändertem Text.
    const trip = tripPanel(world)
    if (trip !== shownTrip) el('trip').innerHTML = (shownTrip = trip)
    // D-78 E: the same grouped warnings as in the statistics; rebuilt only on change, so a click on Zeigen is not lost.
    warningGroups = currentWarnings()
    const warnings = warningGroups.length
      ? '<ul class="plan-list">' + warningGroups.map((g, i) => '<li><b>' + g.reason + '</b> · ' + g.ids.length + ' ' +
          button('warn/' + i, 'Zeigen') + '<br><small>' + g.hint + '</small></li>').join('') + '</ul>'
      : '<p class="machine-note">Keine Warnungen.</p>'
    if (warnings !== shownWarnings) el('map-warnings').innerHTML = (shownWarnings = warnings)
    el('logistics-list').innerHTML = logisticsList(world)
    updateRegionalMenu(panel, world)
    refreshGridMenu(panel, world)
    const overviews = Object.fromEntries(regionIds.map((r) => [r, regionOverview(world, r)])) as Record<Region, RegionOverview>
    // Rebuilt only on change, so a click on a travel button is not lost to the 500 ms refresh (V0.9 D-63: the figures are text).
    const regionHtml = regionRows(overviews, world.regionsUnlocked, playerRegion(), world.spec)
    if (regionHtml !== shownRegions) el('logistics-regions').innerHTML = (shownRegions = regionHtml)
    for (const r of world.regionsUnlocked) {
      el('logistics-regions').querySelector<HTMLElement>('li[data-region="' + r + '"] [data-figure="summary"]')!.textContent = regionFigures(overviews[r])
      const settlementBlock = el('logistics-regions').querySelector<HTMLElement>('li[data-region="' + r + '"] [data-figure="settlement"]')
      if (settlementBlock) settlementBlock.innerHTML = regionSettlement(r, overviews[r], world.spec)
    }
  }
  // V0.10 A10: Regionszelle des Spielers aus dem Zellmaß und der Regionstabelle der Welt (Meter → Feld).
  const playerRegion = () => regionOf(Math.floor(player.pose.x / world.spec.cellMeters), Math.floor(player.pose.z / world.spec.cellMeters), world.spec)
  // V0.10 A11: Regionstabelle der aktuellen Welt für Namen, Freischaltungen und Anzeigen.
  const regionTable = () => regionsFor(world.spec)
  // V0.9 (D-61): a fast travel to an unlocked region; the arrival is set between two ticks (see frame).
  function requestTravel(region: Region) {
    if (!canTravel(world.regionsUnlocked, playerRegion(), region)) return
    // D-100 (Z1): fast travel carries hand luggage only in the civilization profile.
    const blocked = world.travelBlocked()
    if (blocked) return feedback(blocked)
    pendingTravel = region
  }
  function applyTravel() {
    if (!pendingTravel) return
    // V0.10 A10: Ankunftspose aus der Weltbeschreibung; ein ungültiges Reiseziel überschreibt keine Position.
    const pose = travelPose(world.spec, pendingTravel)
    pendingTravel = null
    if (!pose) return
    player.restore(pose)
    if (overhead) overview.enter(player.pose)
  }
  function lockText(k: Kind) {
    if (!world.offers(k)) return 'In dieser Welt gibt es keinen Auftrag dafür. Nutze ein Lager.'
    if (k === 'fuel_miner' && world.profile !== 'industrial') return 'Nur im Industrieprofil (Neues Spiel)'
    if (world.foundations && (k === 'miner' || k === 'fuel_miner')) return 'Erz abbauen, Eisen schmelzen und Metallwerkbank ausrüsten'
    if (k === 'research_lab') return 'Nach erfüllter Lieferung'
    if (world.civilization && (k === 'merger' || k === 'buffer')) return 'Forschung: ' + techs.logistics_1.label
    if (k === 'merger') return 'Folgeauftrag oder Logistik I'
    const tech = world.unlockOf(k)
    return tech ? 'Forschung: ' + techs[tech].label : 'Freischaltung per Folgeauftrag'
  }
  // Baukatalog (V0.9.6-B): search, category chips, favourites and the quick slots 1–0.
  let catalogQuery = '',
    catalogChip = 'all'
  let hoverKind: Kind | null = null
  const entryKind = (el: Element | null) =>
    (el?.closest('.entry')?.querySelector<HTMLElement>('[data-act^="select/"]')?.dataset.act?.split('/')[1] ?? null) as Kind | null
  const catalogVisible = () =>
    kinds.filter((k) => {
      const tech = catalog[k].unlock
      if (!world.offers(k)) return false
      // Techs that are not implemented yet stay hidden (D-19).
      return !tech || world.canBuild(k) || implemented.includes(tech)
    })
  // Favourites chip only while a favourite exists; otherwise "Alle" is shown.
  const chipNow = () => (catalogChip === 'fav' && !settings.favorites.length ? 'all' : catalogChip)
  function catalogList() {
    const base = catalogVisible()
    const chip = chipNow()
    const inChip = chip === 'all' ? base : chip === 'fav' ? base.filter((k) => settings.favorites.includes(k)) : base.filter((k) => kindMeta[k].category === chip)
    return searchCatalog(catalogQuery, inChip)
  }
  function catalogChips() {
    const base = catalogVisible()
    const chip = (value: string, label: string) =>
      '<button class="chip" data-act="chip/' + value + '" aria-pressed="' + (chipNow() === value) + '">' + label + '</button>'
    return (
      (settings.favorites.length ? chip('fav', 'Favoriten') : '') +
      chip('all', 'Alle') +
      categories.filter((c) => base.some((k) => kindMeta[k].category === c)).map((c) => chip(c, c)).join('')
    )
  }
  function catalogEntry(k: Kind) {
    const digits = settings.quickSlots.flatMap((s, i) => (s === k ? [String((i + 1) % 10)] : []))
    const ok = world.canBuild(k)
    const fav = settings.favorites.includes(k)
    const short = listing(shortfall(buildPool(k), world.buildCost(k)))
    return (
      '<div class="entry"><button data-act="select/' + k + '"' + (ok ? '' : ' disabled') + '>' +
      categoryIcon(kindMeta[k].category) +
      '<span class="entry-text"><strong>' +
      (digits.length ? '<b class="slot-no">' + digits.join(' ') + '</b>' : '') +
      buildingName(k) +
      '</strong><small>' +
      (ok
        ? describe(world.buildCost(k)) + (world.foundations && catalog[k].size >= 3 ? ' inkl. Betonfundament' : '') + (short ? ' · Fehlt ' + short : '')
        : lockText(k)) +
      '</small></span></button><button class="fav" data-act="fav/' + k + '" aria-pressed="' + fav + '" aria-label="' +
      (fav ? 'Favorit lösen: ' : 'Als Favorit merken: ') + buildingName(k) + '">' + starIcon(fav) + '</button></div>'
    )
  }
  // The line is a tool, not a building: it follows the pole in every category and search that lists the pole.
  function lineEntry() {
    const ok = world.foundations || world.researched.includes('power_grid')
    return '<div class="entry">' + button('select-line', categoryIcon('Energie') + '<span class="entry-text"><strong>Stromleitung</strong><small>' +
      (world.foundations ? '1 Kupferdraht je angefangene ' + wireSpec.metresPerWire + ' m · Mast mit 4 Anschlüssen' : ok ? '1 × Kupferdraht je Leitung' : 'Forschung: Stromnetz') +
      '</small></span>', !ok) + '</div>'
  }
  // D-78 A: what a build near the player can draw on. Inventory, plus stores within 16 m in the industrial profile.
  const buildPool = (k: Kind) => world.supply([{ kind: k, x: Math.floor(player.pose.x / world.spec.cellMeters), z: Math.floor(player.pose.z / world.spec.cellMeters) }])
  const facing = ['Norden', 'Osten', 'Süden', 'Westen']
  let detailKind: Kind | null = null
  function catalogDetail(k: Kind | null) {
    if (!k) return '<p class="slot-hint">Maus über einen Eintrag führen oder mit Tab wählen: Hier stehen Grundriss, Strom und Anschlüsse.</p>'
    const n = catalog[k].size,
      spec = world.energySpec,
      supplies = k === 'generator' ? spec.biomass : k === 'coal_generator' ? spec.coal : k === 'reactor' ? spec.reactor : 0
    const row = (term: string, value: string) => '<div><dt>' + term + '</dt><dd>' + value + '</dd></div>'
    return (
      '<h3>' + buildingName(k) + '</h3>' +
      '<div class="sketch-row">' + sketchSvg(k, rotation, left, world.foundations) +
      '<div class="sketch-key"><span class="key-in">Eingang</span><span class="key-out">Ausgang</span>' +
      (fluidPortsOf(k, left).length ? '<span class="key-fluid">Fluid</span>' : '') + '<span class="key-front">Vorderseite</span>' +
      button('detail-turn', 'Drehen · nach ' + facing[rotation]) + '</div></div>' +
      '<dl>' +
      row('Größe', n + ' × ' + n + (n === 1 ? ' Feld' : ' Felder') + ' · ' + n * world.spec.cellMeters + ' × ' + n * world.spec.cellMeters + ' m') +
      row('Strom', world.powerOf(k) ? 'braucht ' + watt(world.powerOf(k)) : supplies ? 'liefert bis ' + watt(supplies) : 'ohne Strom') +
      row('Anschlüsse', portWords(sketchPorts(k, rotation, left, world.foundations))) +
      row('Freischaltung', world.canBuild(k) ? 'verfügbar' : lockText(k)) +
      '</dl>' +
      (world.profile === 'industrial' ? '<p class="slot-hint">„Fehlt“ zählt Lager bis ' + supplyRange + ' m um dich mit.</p>' : '')
    )
  }
  function renderDetail(k: Kind | null = detailKind) {
    const aside = panel.querySelector('#catalog-detail')
    if (!aside) return
    detailKind = k
    aside.innerHTML = catalogDetail(k)
  }
  function renderCatalog() {
    const focus = document.activeElement?.getAttribute('data-act')
    panel.querySelector('#catalog-chips')!.innerHTML = catalogChips()
    panel.querySelector('#catalog-list')!.innerHTML =
      catalogList().map((k) => catalogEntry(k) + (k === 'power_pole' ? lineEntry() : '')).join('')
    // Re-rendering replaces the focused button; put the focus back on its successor.
    if (focus) panel.querySelector<HTMLElement>('[data-act="' + focus + '"]')?.focus({ preventScroll: true })
    const shown = catalogList()
    renderDetail(detailKind && shown.includes(detailKind) ? detailKind : (shown[0] ?? null))
  }
  function buildTabChip(value: string, label: string) {
    return '<button class="chip" data-act="build-tab/' + value + '" aria-pressed="' + (buildTab === value) + '">' + label + '</button>'
  }
  function buildMenu() {
    const tabs = '<div class="chips">' + buildTabChip('catalog', 'Katalog') + buildTabChip('groups', 'Baugruppen') + '</div>'
    if (buildTab === 'groups') {
      menu('build', 'Baukatalog', tabs + groupsBody())
      return
    }
    menu(
      'build',
      'Baukatalog',
      '<div class="catalog-tools">' + tabs + '<input id="catalog-search" type="search" aria-label="Baukatalog durchsuchen" placeholder="Name oder Stichwort, z. B. Schmelzer" autocomplete="off" spellcheck="false"><div class="chips" id="catalog-chips"></div></div>' +
        '<p class="slot-hint">Eintrag mit Maus oder Tab wählen, dann 1–0 drücken: belegt die Schnellwahl.</p>' +
        '<div class="catalog-body"><div class="catalog" id="catalog-list"></div><div id="catalog-detail" role="region" aria-label="Details zum Eintrag" aria-live="polite"></div></div>' +
        '<div class="catalog-actions">' +
        button('remove', 'Gebäude entfernen · F') +
        button('curve', 'Kurve nach ' + (left ? 'links' : 'rechts')) +
        button('slots-reset', 'Standard wiederherstellen') +
        button('play', 'Zurück ins Spiel') +
        '</div>',
    )
    const search = panel.querySelector<HTMLInputElement>('#catalog-search')!
    search.value = catalogQuery
    renderCatalog()
    search.focus({ preventScroll: true })
  }
  // 0.9.6-E: Baugruppen tab, capture of a group, its name dialog, placement, import and export.
  function captureNote(cap: Capture, head: string) {
    return head + (cap.partial ? ' · ' + cap.partial + ' nur teilweise im Rahmen, übersprungen' : '') + (cap.excluded ? ' · ' + cap.excluded + ' ausgeschlossen' : '')
  }
  function groupsBody() {
    const notice = blueprintWarning ? '<p class="slot-hint">' + blueprintWarning + '</p>' : ''
    blueprintWarning = ''
    const rows = groups.map((g, i) => {
      const cost = groupCost(world, g),
        short = listing(shortfall(world.inventory, cost))
      return (
        '<div class="entry"><span class="entry-text"><strong>' + escapeHtml(g.name) + '</strong><small>' +
        g.size.w + ' × ' + g.size.d + ' Felder · ' + g.buildings.length + ' Gebäude · ' + describe(cost) +
        (short ? ' · Fehlt ' + short : '') + '</small></span>' +
        button('group-build/' + i, 'Bauen') + button('group-rename/' + i, 'Umbenennen') +
        button('group-delete/' + i, 'Löschen') + button('group-export/' + i, 'Exportieren') + '</div>'
      )
    })
    return (
      notice +
      '<p class="slot-hint">' + groups.length + ' von ' + blueprintMaxGroups + ' Baugruppen gespeichert · Sie gehören nicht zum Spielstand.</p>' +
      (rows.length
        ? '<div class="catalog" id="group-list">' + rows.join('') + '</div>'
        : '<p class="slot-hint">Noch keine Baugruppe. „Neue Baugruppe“ zieht ein Rechteck über fertige Gebäude.</p>') +
      '<div class="catalog-actions">' +
      button('group-new', 'Neue Baugruppe') +
      button('group-import', 'Baugruppe importieren') +
      button('play', 'Zurück ins Spiel') +
      '</div>'
    )
  }
  function storeGroups(next: Blueprint[]) {
    groups = next
    if (!persistBlueprints(next)) feedback('Baugruppen gelten nur für diese Sitzung. Der lokale Speicher ist gesperrt.')
  }
  function startGroupCapture() {
    if (groups.length >= blueprintMaxGroups) {
      feedback('Höchstens ' + blueprintMaxGroups + ' Baugruppen gespeichert · zuerst eine löschen')
      return
    }
    setDemolition(false)
    groupMode = true
    feedback('Baugruppe · Rechteck ziehen: linke Taste halten, höchstens 16 × 16 Felder · Rechtsklick bricht ab')
    void play()
  }
  // Left button released on a rectangle: the group is named in the game's own dialog. False keeps the drag open.
  function captureGroupAt(start: Hit, end: Hit) {
    const cap = captureGroup(world, groupRect(start, end))
    if (!cap.buildings.length) {
      feedback(captureNote(cap, 'Kein vollständiges Gebäude im Rahmen'))
      return false
    }
    groupMode = false
    pendingGroup = cap
    groupNameMenu(null)
    return true
  }
  function captureText() {
    if (!areaStart || !current) return 'Baugruppe · Rechteck ziehen: linke Taste halten, höchstens 16 × 16 Felder · Rechtsklick beendet'
    const cap = captureGroup(world, groupRect(areaStart, current))
    return cap.buildings.length
      ? captureNote(cap, 'Baugruppe · ' + cap.buildings.length + ' Gebäude · Loslassen übernimmt · Rechtsklick beendet')
      : captureNote(cap, 'Baugruppe · Kein vollständiges Gebäude im Rahmen · Rechtsklick beendet')
  }
  function groupNameMenu(index: number | null) {
    menu(
      'group-name',
      index === null ? 'Baugruppe benennen' : 'Baugruppe umbenennen',
      '<p>' + (index === null && pendingGroup ? pendingGroup.buildings.length + ' Gebäude · ' + pendingGroup.size.w + ' × ' + pendingGroup.size.d + ' Felder' : '') + '</p>' +
        '<label class="group-name">Name <input id="group-name" maxlength="40" autocomplete="off" spellcheck="false"></label>' +
        '<div class="catalog-actions">' +
        button('group-save/' + (index ?? 'new'), 'Speichern') +
        button('group-cancel', 'Abbrechen') +
        '</div>',
    )
    const input = panel.querySelector<HTMLInputElement>('#group-name')!
    input.value = index === null ? '' : groups[index].name
    input.onkeydown = (e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      saveGroupName(index, input.value)
    }
    input.focus({ preventScroll: true })
  }
  function saveGroupName(index: number | null, name: string) {
    const candidate =
      index === null
        ? pendingGroup && { format: blueprintFormat, version: versionFor(pendingGroup.buildings), name, level: 0, size: pendingGroup.size, buildings: pendingGroup.buildings }
        : { ...groups[index], name }
    const r = checkBlueprint(candidate)
    if (!r.ok) {
      feedback(r.reason)
      return
    }
    if (index === null) {
      if (groups.length >= blueprintMaxGroups) {
        feedback('Höchstens ' + blueprintMaxGroups + ' Baugruppen gespeichert · zuerst eine löschen')
        return
      }
      storeGroups([...groups, r.blueprint])
    } else storeGroups(groups.map((g, i) => (i === index ? r.blueprint : g)))
    pendingGroup = null
    buildTab = 'groups'
    buildMenu()
    feedback('Gespeichert · ' + r.blueprint.name)
  }
  // Choosing a group places it at the aim; the rotation starts again at 0.
  function pickGroup(i: number) {
    const g = groups[i]
    if (!g) return
    setDemolition(false)
    placing = g
    rotation = 0
    feedback(g.name + ' · ' + describe(groupCost(world, g)) + ' · R dreht · Klick baut · Rechtsklick oder Esc beendet')
    void play()
  }
  function placeGroupAt(h: Hit) {
    const r = buildGroup(world, rotateTimes(placing!, rotation), h, groupWarn?.x === h.x && groupWarn?.z === h.z)
    groupWarn = r.joins ? { x: h.x, z: h.z, ids: r.joins.map((b) => b.id) } : null
    report(r)
  }
  function importGroup() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,.iffb.json,application/json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      if (file.size > MAX_BYTES) {
        feedback('Datei größer als 5 MiB.')
        return
      }
      const r = parseBlueprint(await file.text())
      if (!r.ok) {
        feedback(r.reason)
        return
      }
      if (groups.length >= blueprintMaxGroups) {
        feedback('Höchstens ' + blueprintMaxGroups + ' Baugruppen gespeichert · zuerst eine löschen')
        return
      }
      storeGroups([...groups, r.blueprint])
      buildTab = 'groups'
      buildMenu()
      feedback('Baugruppe importiert · ' + r.blueprint.name + (r.notes.length ? ' · ' + r.notes.join(' · ') : ''))
    }
    input.click()
  }
  function exportGroup(i: number) {
    const g = groups[i]
    if (!g) return
    download(serializeBlueprint(g), blueprintFileName(g.name))
    feedback('Exportiert · ' + blueprintFileName(g.name))
  }
  function assignSlot(k: Kind, slot: number) {
    settings.quickSlots[slot] = k
    persistSettings(settings)
    renderSlots()
    renderCatalog()
    feedback('Taste ' + ((slot + 1) % 10) + ' belegt mit ' + buildingName(k))
  }
  function renderSlots() {
    hud.querySelector('.slots')!.innerHTML =
      settings.quickSlots
        .map((k, i) => '<span class="slot" data-kind="' + (k ?? '') + '"><b>' + ((i + 1) % 10) + '</b>' + (k ? catalog[k].label : 'frei') + '</span>')
        .join('') + '<span class="slot-extra" hidden></span>'
  }
  function showWorld() {
    panel.hidden = true
    panel.dataset.screen = 'world'
    hud.hidden = false
    el('resume-mouse').hidden = playing
    screen = 'world'
    last = performance.now()
    lastMenuFrame = -Infinity
    canvas.focus()
    refresh()
  }
  async function play(fromEscape = false) {
    if (graphicsError || repairing) {
      if (graphicsError) feedback(graphicsError)
      return
    }
    if (fromEscape) showWorld()
    if (acquiringPointer) return
    const requestMenu = menuVersion
    acquiringPointer = true
    try {
      if (pointerRelease) await pointerRelease
      if (requestMenu !== menuVersion || document.hidden || !document.hasFocus()) return
      await canvas.requestPointerLock()
      if (document.pointerLockElement !== canvas) throw Error()
      if (requestMenu !== menuVersion || document.hidden || !document.hasFocus()) {
        releasePointer()
        return
      }
      playing = true
      showWorld()
    } catch {
      if (requestMenu === menuVersion && !fromEscape)
        feedback(
          'Maussteuerung nicht freigegeben. Zum Spielen muss der Browser die Maus im Spielfeld erfassen dürfen.',
        )
    } finally {
      acquiringPointer = false
    }
  }
  function setDemolition(enabled: boolean) {
    selected = null
    demolition = enabled
    wiring = false
    wireStart = null
    lineStart = null
    areaStart = null
    placing = null
    groupMode = false
    groupWarn = null
    if (!enabled) world.leaveDemolition()
  }
  function select(k: Kind) {
    if (!k || !world.canBuild(k) || !world.offers(k)) {
      feedback(k && world.foundations ? lockText(k) : errors.locked)
      return false
    }
    setDemolition(false)
    clip = null
    selected = k
    const short = listing(shortfall(buildPool(k), world.buildCost(k)))
    feedback(
      buildingName(k) + ' · ' + describe(world.buildCost(k)) +
        (short ? ' · Fehlt' + (world.profile === 'industrial' ? ' in Inventar und Lagern' : ' im Inventar') + ': ' + short : ''),
    )
    return true
  }
  function markRecipe(verb: 'craft' | 'recipe', recipe: Recipe) {
    const target = panel.querySelector<HTMLButtonElement>(
      '[data-act="' + verb + '/' + recipe + '"]',
    )
    if (!target || target.disabled) return
    target.classList.add('guide-recipe')
    target.focus()
  }
  // V0.7.1 (D-56): the off switch for a building that draws power; every menu that can show one carries it.
  function powerToggle(b: Building) {
    return catalog[b.kind].mw
      ? (b.off ? '<p>' + world.status(b) + '</p>' : '') +
        button('power-toggle/' + (b.off ? 'on' : 'off'), b.off ? 'Wieder ans Netz' : 'Vom Netz nehmen') +
          '<p>Pausiert ohne Verlust: Puffer, Rezept und Fortschritt bleiben erhalten.</p>'
      : ''
  }
  function researchMenu(b: Building) {
    inspected = b.id
    const active = world.research,
      labPowered = world.sorted().some((x) => x.kind === 'research_lab' && world.runs(x))
    const done = active ? world.techs[active.tech].ticks - active.remaining : 0
    menu(
      'research',
      'Forschung',
      '<p>' + (world.runs(b) ? 'Strom anliegend' : 'Kein Strom') + '</p>' +
        powerToggle(b) +
        (world.civilization
          ? '<p>Fachkräfte · ' + world.skilled + ' versorgte Einwohner · Forschung ' + (world.researchBonus ? '+' + world.researchBonus + ' % schneller' : 'ohne Bonus') + '</p>' +
            '<p class="slot-hint">Kosten kommen aus deinem Inventar und aus Lagern bis ' + supplyRange + ' m um diese Forschungsstation.</p>'
          : '') +
        (active
          ? '<p>Läuft · ' + world.techs[active.tech].label + ' · ' + done + ' / ' + world.techs[active.tech].ticks +
            ' Ticks · ' + Math.floor((done * 100) / world.techs[active.tech].ticks) + ' %</p>' +
            (labPowered ? '' : '<p>pausiert – keine Forschungsstation mit Strom</p>')
          : '') +
        Object.entries(world.techs)
          .map(([id, t]) => {
            const tech = id as Tech,
              shortage = world.researchShortage(tech, b.id),
              open = [...t.requires.filter((p) => !world.researched.includes(p)), ...itemTechs(shortage, world.researched, world.recipes)],
              missing = [...new Set(open)].map((p) => world.techs[p].label),
              reason = missing.length
                ? 'Voraussetzung fehlt · ' + missing.join(', ')
                : t.people > world.skilled
                  ? 'Braucht ' + t.people + ' versorgte Einwohner, du hast ' + world.skilled
                : world.research
                  ? 'Es läuft bereits eine Forschung'
                  : total(shortage)
                    ? 'Fehlt · ' + describe(shortage)
                    : ''
            const unlockOf = (k: Kind) => world.offers(k) ? world.unlockOf(k) : undefined
            const building = buildingTechs(tech, kinds.filter((k) => unlockOf(k) === tech).map((k) => world.buildCost(k)), world.researched, world.recipes, world.techs)
            const state = world.researched.includes(tech)
              ? '<small>✓ erforscht</small>'
              : !implemented.includes(tech)
                ? '<small>in Vorbereitung</small>'
                : button('research/' + tech, 'Erforschen', Boolean(reason)) +
                  (reason ? '<small>' + reason + '</small>' : '')
            return (
              '<div class="tech"><strong>' + t.label + '</strong>' + (t.people ? '<small>Fachkräfte · ' + t.people + ' versorgte Einwohner</small>' : '') + '<small>Schaltet frei · ' +
              (unlocks(tech, unlockOf, worldRecipes(world.recipes, world.cityRules), t.extras).join(' · ') || '–') + '</small>' +
              (building.length ? '<small>Zum Bauen brauchst du auch · ' + building.map((p) => world.techs[p].label).join(', ') + '</small>' : '') + '<small>Kosten · ' + describe(t.cost) +
              ' · ' + t.ticks / 10 + ' s</small>' + state + '</div>'
            )
          })
          .join('') +
        button('play', 'Zurück ins Spiel'),
    )
  }
  // V0.7 (D-52): demand per priority class; a class is served up to the last one the network carries.
  function gridClasses(consumers: Building[], running: boolean) {
    const live = consumers.filter((m) => !world.blocked(m))
    return [...new Set(live.map((m) => m.gridPriority ?? 5))]
      .sort((x, y) => x - y)
      .map((p) => {
        const members = live.filter((m) => (m.gridPriority ?? 5) === p),
          need = members.reduce((sum, m) => sum + world.loadOf(m), 0),
          served = members.filter((m) => world.powered(m)).reduce((sum, m) => sum + world.loadOf(m), 0),
          state =
            served === need
              ? 'versorgt'
              : served
                ? 'teilweise (' + served + ' von ' + watt(need) + ')'
                : running
                  ? 'abgeworfen'
                  : 'kein Strom'
        return '<p>Priorität ' + p + ' · ' + watt(need) + ' · ' + state + '</p>'
      })
      .join('')
  }
  // 0.7.2 (D-57, N2): why an unwired building has power: the pole whose area it lies in.
  function mastText(b: Building) {
    const mast = world.areaPole.get(b.id)
    return mast === undefined ? '' : ' · über Mast ' + mast
  }
  function hubStatus(b: Building, s: Settlement) {
    const need = settlementDemand(world, s)
    const houses = settlementBuildings(world, s)
    const unpowered = houses.filter((building) => !world.powered(building) || world.blocked(building))
    const average = (n: number) => fmt(n * s.population / 100)
    const line = (name: string, rate: string, stock: string, left: number, step: number, quota?: number | null) =>
      '<tr><td>' + name + '</td><td>' + rate + '</td><td>' + stock + '</td><td>' +
      (step === 0 ? '—' : fmt(left / step) + ' min') + '</td><td>' + (quota == null ? '—' : quota + ' %') + '</td></tr>'
    const food = b.input.food ?? 0
    const water = b.fluid?.potable_water ?? 0
    const goods = b.input.consumer_goods ?? 0
    const people = s.population
    const housing = settlementHousing(world, s)
    // D-100 (Z2): the early needs of the civilization profile; food and water only once water_and_food is researched.
    const early = world.civilization && !world.cityRules ? ([['coal', 'Kohle (Wärme)'], ['iron_rod', 'Eisenstangen (Werkzeug)']] as const) : []
    const fed = !world.cityRules && (!world.civilization || world.researched.includes('water_and_food'))
    // D-101: with the city rules every need is a row, and stores within 16 m of the hub count as its stock.
    const city = world.cityRules ? activeNeeds(world, people) : []
    const cityProblems = city.filter(([k]) => hubStock(world, b, k) < (need[k] ?? 0)).map(([k]) => needName(k) + (k === 'potable_water'
      ? ' fehlt. Pumpe, Aufbereitung und Rohrleitung prüfen.' : ' fehlt. Per Band, LKW oder von Hand in den Hub oder in ein Lager bis ' + supplyRange + ' m daneben bringen.'))
    const earlyProblems = early.filter(([k]) => (b.input[k] ?? 0) < (need[k] ?? 0)).map(([, label]) =>
      label + ' fehlt. Per Band, LKW oder von Hand (E am Hub) bringen.')
    const problems = [
      ...cityProblems,
      ...earlyProblems,
      ...(fed && food < need.food ? ['Nahrung fehlt. Nahrungsmittelfabrik oder Lieferstrecke prüfen.'] : []),
      ...(fed && water < need.potable_water ? ['Trinkwasser fehlt. Pumpe, Aufbereitung und Rohrleitung prüfen.'] : []),
      ...(!world.cityRules && need.consumer_goods !== null && goods < need.consumer_goods ? ['Konsumgüter fehlen. Fertigung oder Lieferstrecke prüfen.'] : []),
      ...missingSettlementRoutes(world, s).map((good) => 'Keine Strecke liefert ' + names[good] + ' zur Siedlung ' + regionTable()[s.region].label),
      ...unpowered.map((building) => catalog[building.kind].label + ' #' + building.id + ' · ' + world.status(building)),
    ]
    return (world.energyComplete && s.region === 'east' ? '<p>' + settlementProgress() + '</p>' : '') +
      '<p>Siedlung ' + regionTable()[s.region].label + ' · ' + people + ' Einwohner · ' + settlementStages[settlementStage(people)].label + ' · Wohnraum ' + housing +
      ' · Attraktivität ' + s.attractiveness + ' %</p>' +
      '<p>' + (problems.length ? 'Versorgung prüfen' : people >= housing ? 'Wohnraum ausgelastet' :
        world.cityRules && s.population === nextNeed(world, s)?.from && !nextNeed(world, s)!.ready ? 'Zufrieden · wächst erst mit dem nächsten Bedürfnis' :
        s.full >= settlementSpec.fullStreak ? 'Wachstum möglich · bis zu 5 Einwohner/min' :
          'Voll versorgte Minuten bis zum Wachstum · ' + s.full + '/' + settlementSpec.fullStreak) + '</p>' +
      (problems.length ? '<ul><li>' + problems.join('</li><li>') + '</li></ul>' : '') +
      '<table class="stats"><thead><tr><th>Versorgung</th><th>Bedarf</th><th>Vorrat</th><th>Restzeit*</th><th>Letzte Minute</th></tr></thead><tbody>' +
      city.map(([k, rate]) => line(needName(k), amount(k, (needPeople(s, k) * rate) / 100) + '/min', amount(k, hubStock(world, b, k)), hubStock(world, b, k), (needPeople(s, k) * rate) / 100, s.last?.[k])).join('') +
      early.map(([k, label]) => line(label, average(civilizationSettlement.early[k]!) + '/min', (b.input[k] ?? 0) + ' / ' + settlementSpec.stock.item,
        b.input[k] ?? 0, people * civilizationSettlement.early[k]! / 100, s.last?.[k])).join('') +
      (fed ? line('Nahrung', average(settlementSpec.demand.food) + '/min', food + ' / ' + settlementSpec.stock.item, food, people * settlementSpec.demand.food / 100, s.last?.food) +
        line('Trinkwasser', average(settlementSpec.demand.potable_water / 1000) + ' L/min', litres(water) + ' / 200 L', water, people * settlementSpec.demand.potable_water / 100, s.last?.potable_water) : '') +
      (world.cityRules || need.consumer_goods === null ? '' : line('Konsumgüter', average(settlementSpec.demand.consumer_goods) + '/min', goods + ' / ' + settlementSpec.stock.item, goods, people * settlementSpec.demand.consumer_goods / 100, s.last?.consumer_goods)) +
      line('Strom', watt(world.cityRules ? houses.reduce((n, h) => n + world.loadOf(h), 0) : houses.length * world.powerOf('housing_module')),
        watt(world.cityRules ? houses.reduce((n, h) => n + (unpowered.includes(h) ? 0 : world.loadOf(h)), 0) : (houses.length - unpowered.length) * world.powerOf('housing_module')), 0, 0, s.last?.power) +
      '</tbody></table><p>*Vorratsreichweite ohne neuen Zulauf' + (world.cityRules ? '. Zum Vorrat zählen Lager bis ' + supplyRange + ' m um den Hub' : '') + '</p>' + heatingRow(b, s) + nextNeedRows(s)
  }
  function hubMenu(b: Building) {
    const s = settlementAt(b)
    if (!s) return
    const shipping = world.researched.includes('urban_planning')
      ? settlementGoods.map((item) => {
        const { route } = settlementShipping(world, s, item)
        const options = settlementRoutes(world, s, item).filter((r) => !r.stockGoal).map((r) =>
          '<option value="' + r.id + '"' + (r.id === route?.id ? ' selected' : '') + '>#' + r.id + ' · Depot ' + r.source + ' → ' + r.destination + '</option>',
        ).join('')
        const priorities = Array.from({ length: 9 }, (_, i) => i + 1).map((n) =>
          '<option value="' + n + '"' + (n === (route?.priority ?? 5) ? ' selected' : '') + '>' + n + '</option>',
        ).join('')
        return '<h3>' + names[item] + '</h3><p id="shipping-' + item + '"></p>' +
          '<div class="stats-filter"><label>Lieferstrecke <select id="settlement-route-' + item +
          '"><option value="">Keine</option>' + options + '</select></label>' +
          '<label>Frachtpriorität <select id="settlement-priority-' + item + '">' + priorities + '</select></label></div>' +
          button('settlement-route/' + item, 'Übernehmen') + button('settlement-emergency/' + item, 'Notversorgung', !route)
      }).join('')
      : '<p>Stadtplanung erforschen, um Lieferstrecken und Notversorgung einzurichten.</p>'
    menu(
      'machine',
      catalog[b.kind].label,
      '<div id="hub-status"></div>' +
        // D-100 (Z2): settlers' goods by hand in the civilization profile.
        (world.civilization ? button('stow', 'Siedlungswaren abladen', !hubGoods(world).some((k) => world.inventory[k])) : '') + goodsRows(b) +
        shipping + powerToggle(b) + button('play', 'Zurück ins Spiel'),
    )
    refreshHub(b)
  }
  let lastHubHtml = ''
  function refreshHub(b: Building) {
    const status = panel.querySelector<HTMLElement>('#hub-status')
    const s = settlementAt(b)
    if (!status || !s) return
    const html = hubStatus(b, s)
    if (html !== lastHubHtml || !status.hasChildNodes()) status.innerHTML = html
    lastHubHtml = html
    for (const item of settlementGoods) {
      const state = panel.querySelector<HTMLElement>('#shipping-' + item)
      if (state) setText(state, settlementShipping(world, s, item).status)
    }
  }
  // V0.8 (D-59), D-64: a housing module counts for the settlement of its region only.
  function housingMenu(b: Building) {
    const s = settlementAt(b)
    menu(
      'machine',
      catalog[b.kind].label,
      '<p>Wohnmodul · ' + settlementSpec.moduleHousing + ' Plätze · ' +
        (s ? 'zählt zur Siedlung ' + regionTable()[s.region].label : 'steht außerhalb der Siedlungen und zählt nicht') + '</p>' +
        powerToggle(b) +
        button('play', 'Zurück ins Spiel'),
    )
  }
  function storageMenu(b: Building) {
    const grid = world.grid(b),
      charge = b.charge ?? 0,
      flow = grid?.charged ? 'lädt ' + watt(grid.charged) : grid?.discharged ? 'entlädt ' + watt(grid.discharged) : 'ruht',
      bank = world.energySpec.bank
    menu(
      'machine',
      catalog[b.kind].label,
      '<p>Ladezustand · ' + energyText(charge) + ' · ' + Math.round((charge * 100) / bank.capacity) + ' %</p>' +
        '<p>' + flow + '</p>' +
        '<p>Netz · ' + (grid ? grid.id + mastText(b) : 'Ohne Leitung') + '</p>' +
        '<p>' + energyText(bank.capacity, false) + ' · ' + watt(bank.rate) + ' Laden/Entladen · ' + bank.chargeEfficiency + ' % Wirkungsgrad beim Laden</p>' +
        button('play', 'Zurück ins Spiel'),
    )
  }
  // V0.7 (D-54): output, time left on the element, fuel counts, cooling and the restart after a trip.
  function reactorMenu(b: Building) {
    const grid = world.grid(b),
      station = world.coolingOf(b)
    menu(
      'machine',
      catalog[b.kind].label,
      '<p>' + world.status(b) + '</p>' +
        '<p>Leistung ' + watt(grid?.ready.includes(b) && grid.running ? world.energySpec.reactor : 0) + '</p>' +
        '<p>' + (b.burn ? 'Brennelement noch ' + Math.ceil(b.burn / 10) + ' s' : 'Kein Element im Brennvorgang') + '</p>' +
        '<p>Brennelemente im Eingang · ' + (b.input.nuclear_fuel ?? 0) + ' · abgebrannt im Ausgang · ' + (b.output.spent_fuel ?? 0) + '</p>' +
        '<p>' + (station ? 'Kühlung: Station ' + station.id + ' bereit' : 'Kühlung fehlt – Kühlstation mit Wasser und Strom anschließen') + '</p>' +
        button('reactor-restart', 'Wiederanlauf', !b.tripped) +
        '<p>Kühlstationen sollten auf Netzpriorität 1 laufen. Ein abgeschalteter Reaktor braucht eine andere Stromquelle (Speicher oder Kohle), damit seine Kühlung wieder anläuft.</p>' +
        button('play', 'Zurück ins Spiel'),
    )
  }
  // V0.7 (D-54): water in the buffer, the status with its reason, the reactor it cools and its load priority.
  function coolingMenu(b: Building) {
    const reactor = world.coveredBy(b)
    menu(
      'machine',
      catalog[b.kind].label,
      '<p>' + world.status(b) + '</p>' +
        powerToggle(b) +
        '<p>Wasser · ' + (b.fluid?.water ?? 0) + ' / ' + fluidLimits.pumpBuffer + ' mL</p>' +
        '<p>' + (reactor ? 'Kühlt Reaktor ' + reactor.id : 'Kühlt keinen Reaktor') + '</p>' +
        '<div class="stats-filter"><label>Netzpriorität <select id="grid-priority">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<option value="' + n + '"' + ((b.gridPriority ?? 5) === n ? ' selected' : '') + '>' + n + '</option>').join('') +
        '</select></label></div>' +
        button('grid-priority/apply', 'Priorität übernehmen') +
        '<p>1 bleibt am längsten am Netz, 9 wird zuerst abgeworfen.</p>' +
        button('play', 'Zurück ins Spiel'),
    )
  }
  function fluidMenu(b: Building) {
    const tank = b.kind === 'tank' || b.kind === 'fuel_storage'
    const holder = tank || b.kind === 'valve' || b.kind === 'water_pump' || b.kind === 'oil_pump'
    const capacity = tank ? fluidLimits.tank : b.kind === 'valve' ? fluidLimits.valve : fluidLimits.pumpBuffer
    const content = b.fluid && Object.keys(b.fluid).length ? spillOf(b.fluid) : null
    const status = world.fluidStatus(b)
    const networks = status.length
      ? status
          .map((s) => '<p>Netz · ' + fluidNetworkText(s) + '</p>')
          .join('')
      : '<p>Nicht an ein Rohrnetz angeschlossen</p>'
    menu(
      'machine',
      catalog[b.kind].label,
      powerToggle(b) +
      (holder
        ? '<p>Füllstand · ' +
          (content ? fluidNames[content.main] + ' ' + litres(content.ml) + ' / ' + litres(capacity) : 'leer') +
          '</p>'
        : '') +
        networks +
        (b.kind === 'fuel_storage' ? '<p>Nur Brennstoff · Eingang hinten, Ablass vorn. Die Abgabe erfolgt an der Versorgungsstation.</p>' : '') +
        (b.kind === 'water_pump' || b.kind === 'oil_pump'
          ? '<p>' + world.status(b) + ' · bis ' + fmt(fluidLimits.pump * 0.6) + ' L/min' + (world.foundations ? ' · maximale Förderhöhe 12 m' : '') + '</p>'
          : '') +
        ((b.kind === 'water_pump' || b.kind === 'oil_pump') && world.grid(b)
          ? '<div class="stats-filter"><label>Netzpriorität <select id="grid-priority">' +
            [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<option value="' + n + '"' + ((b.gridPriority ?? 5) === n ? ' selected' : '') + '>' + n + '</option>').join('') +
            '</select></label></div>' + button('grid-priority/apply', 'Priorität übernehmen')
          : '') +
        (b.kind === 'valve'
          ? '<div class="outlet">' +
            button('valve/open', (b.open ? '✓ ' : '') + 'Offen') +
            button('valve/closed', (b.open ? '' : '✓ ') + 'Geschlossen') +
            button('filter/none', (b.filter ? '' : '✓ ') + 'Kein Filter') +
            fluids
              .map((f) => button('filter/' + f, (b.filter === f ? '✓ ' : '') + 'Nur ' + fluidNames[f]))
              .join('') +
            '</div>'
          : '') +
        (tank
          ? '<div class="outlet">' +
            button('drain/on', (b.drain ? '✓ ' : '') + 'Ablassmodus an') +
            button('drain/off', (b.drain ? '' : '✓ ') + 'Ablassmodus aus') +
            '</div>' +
            '<p class="machine-note">Im Ablassmodus gibt der Behälter sein Fluid an angeschlossene Verbraucher und kompatible Tanks ab.</p>'
          : '') +
        button('play', 'Zurück ins Spiel'),
    )
  }
  function fluidNetworkText(net?: ReturnType<SessionWorld['fluidStatus']>[number]) {
    if (!net) return 'Ohne Rohranschluss'
    if (net.mixed) return 'Netz gemischt, blockiert'
    return net.medium ? fluidNames[net.medium] + ' · ' + fmt(net.perMinute) + ' L/min' : 'Netz leer'
  }
  function fluidRecipeRows(b: Building) {
    const ports = fluidPortsOf(b.kind, b.left)
    if (!ports.length) return ''
    const networks = world.fluidStatus(b)
    const recipe = b.recipe && world.recipes[b.recipe]
    return (
      '<h2>Fluidanschlüsse</h2><table class="stats"><thead><tr><th>Anschluss</th><th>Puffer</th><th>Rohrnetz</th></tr></thead><tbody>' +
      ports.map((port, index) => {
        if (port.io === 'both') return ''
        const k = ports.slice(0, index).filter((other) => other.io === port.io).length
        const fluid = recipe ? recipeFluidAt(recipe, port.io, k) : undefined
        const { x, z } = toWorld(b, port.u, port.v)
        const side = ['+Z', '+X', '−Z', '−X'][(b.rotation + port.side) % 4]
        const label = (port.io === 'in' ? 'Eingang' : 'Ausgang') + ' ' + (k + 1) +
          ' · ' + x + '/' + z + ' ' + side
        const net = networks.find((s) => s.ports.includes(index))
        if (!recipe || !fluid)
          return '<tr>' + cell(label) + cell(recipe ? 'Für dieses Rezept frei' : 'Rezept wählen') +
            cell(fluidNetworkText(net)) + '</tr>'
        const amount = (port.io === 'in' ? recipe.fluidIn : recipe.fluidOut)[fluid]!
        const buffer = fluidNames[fluid] + ' · ' + litres(b.fluid?.[fluid] ?? 0) + ' / ' + litres(amount * 2)
        const target = fmt(amount * 0.6 / recipe.ticks) + ' L/min'
        const rate = port.io === 'out' ? 'Ist ' + fmt(world.fluidRate(b, fluid)) + ' / Soll ' + target : 'Bedarf ' + target
        const mismatch = net?.medium && net.medium !== fluid ? ' · anderes Medium' : ''
        return '<tr>' + cell(label) + cell(buffer + '<br>' + rate) + cell(fluidNetworkText(net) + mismatch) + '</tr>'
      }).join('') +
      '</tbody></table>' +
      (b.job?.fluid ? '<p>In der laufenden Charge · ' + fluidText(b.job.fluid) + '</p>' : '')
    )
  }
  function signalMenu(b: Building) {
    const info = world.signalInfo(b)
    if (!info) return
    if ('readers' in info) {
      menu(
        'signal',
        catalog[b.kind].label,
        '<p>' + world.status(b) + '</p>' +
        '<p>' + (info.target ? 'Ziel · ' + catalog[info.target.kind].label + ' #' + info.target.id : 'Kein Messziel · Die Messstelle misst das Gebäude direkt vor ihr.') + '</p>' +
        '<p>Messwert · ' + reading(info) + '</p>' +
        (info.measure === 'stock'
          ? '<div class="stats-filter"><label>Ware <select id="sensor-item"><option value="all"' + (b.item ? '' : ' selected') + '>Alle Waren</option>' +
            worldItems(world.cityRules).map((k) => '<option value="' + k + '"' + (b.item === k ? ' selected' : '') + '>' + names[k] + '</option>').join('') +
            '</select></label></div>' + button('sensor-item/apply', 'Ware übernehmen')
          : '') +
        '<p>' + (info.readers.length ? 'Gelesen von · ' + info.readers.map((c) => 'Regler #' + c.id).join(', ') : 'Noch von keinem Regler gelesen.') + '</p>' +
        button('play', 'Zurück ins Spiel'),
      )
      return
    }
    const rule = b.rule!,
      over = info.overruledBy,
      decision = info.decides
        ? 'Entscheidet für dieses Ziel.'
        : 'Überstimmt von Regler #' + over!.id + ' (Priorität ' + over!.rule!.priority + ', ' + (over!.rule!.mode === 'auto' ? 'Automatik' : 'Hand') + ').',
      sensors = world.sorted().filter((x) => x.kind === 'signal_sensor')
    menu(
      'signal',
      catalog[b.kind].label,
      '<p>' + world.status(b) + '</p>' +
      '<p>' + (info.target && info.switch ? 'Ziel · ' + catalog[info.target.kind].label + ' #' + info.target.id : 'Kein schaltbares Ziel · Der Regler schaltet die Maschine, den Splitter oder den Zusammenführer direkt vor ihm.') + '</p>' +
      '<p>Aktive Regel · ' + info.cause + '</p>' +
      (info.switch ? '<p>' + decision + '</p>' : '') +
      '<div class="outlet">' +
      button('rule-sensor/none', (rule.sensor === null ? '✓ ' : '') + 'Keine Messstelle') +
      sensors.map((s) => button('rule-sensor/' + s.id, (rule.sensor === s.id ? '✓ ' : '') + 'Messstelle #' + s.id + ' · ' + reading(readingOf(world, s)))).join('') +
      '</div>' +
      '<div class="stats-filter">' +
      '<label>Untere Grenze <input type="number" id="rule-low" step="1" value="' + rule.low + '"></label>' +
      '<label>Obere Grenze <input type="number" id="rule-high" step="1" value="' + rule.high + '"></label>' +
      '<label>Priorität <input type="number" id="rule-priority" min="1" max="9" step="1" value="' + rule.priority + '"></label>' +
      '</div>' +
      button('rule/limits', 'Grenzen übernehmen') +
      '<div class="outlet">' +
      button('rule/fill', (rule.inverse ? '' : '✓ ') + 'Auffüllen · frei bis zur unteren, gesperrt ab der oberen Grenze') +
      button('rule/guard', (rule.inverse ? '✓ ' : '') + 'Absichern · gesperrt bis zur unteren, frei ab der oberen Grenze') +
      '</div>' +
      '<div class="outlet">' +
      button('rule/auto', (rule.mode === 'auto' ? '✓ ' : '') + 'Automatik') +
      button('rule/on', (rule.mode === 'on' ? '✓ ' : '') + 'Hand frei') +
      button('rule/off', (rule.mode === 'off' ? '✓ ' : '') + 'Hand gesperrt') +
      '</div>' +
      (info.switch && info.switch !== 'machine'
        ? '<div class="outlet">' +
          (info.switch === 'merger' ? ['hinten', 'links', 'rechts'] : ['vorn', 'links', 'rechts'])
            .map((side, i) => button('route/' + i, (rule.route === i ? '✓ ' : '') + side))
            .join('') +
          '</div>'
        : '') +
      '<p class="machine-note">Änderungen gelten ab dem nächsten Tick. Höchstens 64 Regler je Spielstand.</p>' +
      button('play', 'Zurück ins Spiel'),
    )
  }
  // One line per switched route, naming only the controller that decides it (D-46).
  function gateRows(b: Building) {
    const gates = world.gateOf(b),
      sides = b.kind === 'merger' ? ['hinten', 'links', 'rechts'] : ['vorn', 'links', 'rechts']
    return [...new Set(gates.map((g) => g.route))]
      .map((route) => {
        const same = gates.filter((g) => g.route === route),
          info = world.signalInfo(same[0].controller),
          cause = info && 'cause' in info ? info.cause : ''
        const label = b.kind === 'splitter' || b.kind === 'merger' ? 'Route ' + sides[route] : 'Freigabe'
        return (
          '<p>' + label + ' · ' + (same[0].open ? 'frei' : 'gesperrt') + ' durch Regler #' + same[0].controller.id +
          ' · ' + cause + (same.length > 1 ? ' (+' + (same.length - 1) + ' überstimmt)' : '') + '</p>'
        )
      })
      .join('')
  }
  // D-48/D-50: freight depot or rail station with its stock, reservations, incoming goods and freight orders.
  function depotMenu(b: Building) {
    menu('machine', catalog[b.kind].label, depotHtml(b))
    // D-51: the status lines refresh every 500 ms; the form controls keep their state.
    logisticsTimer = window.setInterval(() => refreshDepot(b), 500)
  }
  function depotHtml(b: Building) {
    const rail = b.kind === 'rail_station',
      capacity = depotSpec[b.kind as DepotKind].capacity,
      connection = rail ? ['Gleisanschluss', 'rail_track', 'Gleis fehlt'] : ['Depotanschluss', 'road', 'Fahrweg fehlt'],
      reserved = world.reserved(b.id),
      incoming = incomingAt(world, b.id),
      orders = world.orders.filter((o) => o.source === b.id || o.destination === b.id),
      transit = world.orders.filter((o) => o.destination === b.id && o.status === 'transit'),
      next = Math.min(...transit.map((o) => o.arrivalTick!)),
      free = total(b.input) - total(reserved)
    // D-51: the Soll and priority fields show once regional dispatch is researched.
    const dispatchOpen = world.researched.includes('regional_dispatch')
    // D-49: routes from and to this depot, and the depots a new route can reach.
    const a = anchor(b),
      outgoing = world.routes.filter((r) => r.source === b.id),
      inbound = world.routes.filter((r) => r.destination === b.id),
      others = world.sorted().filter((x) => isDepot(x.kind) && (x.kind === 'rail_station') === rail && x.id !== b.id),
      routeRows = outgoing
        .map((r) => {
          const dst = world.buildings.get(r.destination)!,
            vehicles = world.vehicles.filter((v) => v.route === r.id),
            path = roadPath(world, b, dst),
            ticks = rail ? train.ticksPerStep : truck.ticksPerStep
          return (
            '<p>Strecke #' + r.id + ' → ' + regionTable()[regionOf(dst.x, dst.z, world.spec)].label + ' (Depot #' + dst.id + ') · ' +
            (r.item ? names[r.item] : 'alle Waren') + ' · ' +
            (r.every !== null ? 'Takt ' + r.every / 10 + ' s' : r.wait === null ? 'voll laden' : 'nach ' + r.wait / 10 + ' s') +
            ' · ' + vehicleCount(rail, vehicles.length) + ' · ' +
            (path ? steps(path) + (rail ? ' Gleisschritte' : ' Wegschritte') + ', ' + (steps(path) * ticks) / 10 + ' s Fahrt' : 'kein Fahrweg') +
            (r.locked ? ' · gesperrt' : '') + '</p>' +
            (dispatchOpen
              ? '<p data-live="quota-' + r.id + '">' + dispatchLine(world, r) + '</p>' +
                '<div class="stats-filter"><label>Soll (Stück/min) <input type="number" id="route-target-' + r.id + '" min="1" max="2400" step="1" value="' + (r.target ?? '') + '" placeholder="kein Soll"></label>' +
                '<label>Priorität <select id="route-priority-' + r.id + '">' +
                [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<option value="' + n + '"' + (n === r.priority ? ' selected' : '') + '>' + n + '</option>').join('') +
                '</select></label>' + button('route-dispatch/' + r.id, 'Soll und Priorität übernehmen') + '</div>'
              : '') +
            (rail
              ? '<label>Waggons <select id="wagons-' + r.id + '">' +
                [1, 2, 3, 4].map((n) => '<option value="' + n + '"' + (n === 2 ? ' selected' : '') + '>' + n + '</option>').join('') +
                '</select></label>'
              : '') +
            button('route-vehicle/' + r.id, rail ? 'Zug zuweisen' : 'LKW zuweisen') +
            button('route-lock/' + r.id, r.locked ? 'Freigeben' : 'Sperren') +
            button('route-remove/' + r.id, 'Löschen', vehicles.length > 0) +
            vehicles
              .map((v) => '<p data-live="vehicle-' + v.id + '">' + vehicleLabel(v) + ' · ' + vehicleState(world, v) + '</p>' +
                button('vehicle-remove/' + v.id, 'Abziehen', v.order !== null || v.arrivalTick !== null))
              .join('')
          )
        })
        .join('')
    const rows = orders
      .slice(0, 8)
      .map((o) => {
        const src = world.buildings.get(o.source)!,
          dst = world.buildings.get(o.destination)!,
          goods: Bag = { ...o.reservation }
        add(goods, o.cargo)
        const load = cargoLoad(goods, undefined, world.profile)
        const closing = o.status === 'returning' || o.status === 'restoring'
        return (
          '<p data-live="order-' + o.id + '">#' + o.id + ' · ' + regionTable()[regionOf(src.x, src.z, world.spec)].label + ' → ' + regionTable()[regionOf(dst.x, dst.z, world.spec)].label + ' · ' +
          listing(goods) + (world.foundations ? ' · ' + load.kg + ' kg · ' + load.litres + ' L' : '') + ' · ' + orderState(world, o) + '</p>' +
          button('abort-order/' + o.id, 'Abbrechen', closing)
        )
      })
      .join('')
    return (
      '<p>' + regionTable()[regionOf(b.x, b.z, world.spec)].label + ' · Zelle ' + b.x + '/' + b.z + ' · ' + world.status(b) + '</p>' +
        '<p data-live="fill">Füllstand · ' + total(b.input) + ' / ' + capacity + ' Stück</p><p>Ladeplätze · ' + depotSpec[b.kind as DepotKind].ports + '</p><p data-live="goods">' + describe(b.input) + '</p>' +
        '<p data-live="reserved">Reserviert · ' + (total(reserved) ? describe(reserved) : 'nichts') + '</p>' +
        '<p data-live="incoming">Unterwegs hierher · ' + (total(incoming) ? describe(incoming) : 'nichts') +
        (transit.length ? ' · nächste Ankunft in ' + Math.ceil((next - world.tick) / 10) + ' s' : '') + '</p>' +
        '<h2>Frachtaufträge</h2><div data-orders>' +
        (orders.length
          ? rows + (orders.length > 8 ? '<p data-live="order-more">+' + (orders.length - 8) + ' weitere</p>' : '')
          : '<p>Keine offenen Frachtaufträge. Fahrzeuge kommen mit der Forschung Frachtfahrzeuge.</p>') + '</div>' +
        '<p>' + connection[0] + ' · Zelle ' + a.x + '/' + a.z + (world.at(a.x, a.z)?.kind === connection[1] ? '' : ' · ' + connection[2]) + '</p>' +
        '<h2>Strecken ab hier</h2>' +
        (world.foundations ? '<p>Nutzlast ' + (rail
          ? 'je Waggon · ' + train.wagonCapacity + ' Stück · ' + train.wagonPayload.kg + ' kg · ' + train.wagonPayload.litres
          : 'je LKW · ' + truck.capacity + ' Stück · ' + truck.payload.kg + ' kg · ' + truck.payload.litres) + ' L</p>' : '') +
        (outgoing.length
          ? '<p class="machine-note">' +
            (rail ? 'Ein Zug kostet 1 × Lokomotive + je Waggon 1 × Fahrwerk und 4 × Frachtcontainer.' : 'Ein LKW kostet ' + listing(vehicleCost(0, world.civilization)) + (world.civilization ? ' und fährt mit Brennstoffkanistern (einer je 100 Wegschritte).' : '.')) +
            '</p>' + routeRows
          : '<p>Noch keine Strecke ab diesem ' + (rail ? 'Bahnhof' : 'Depot') + '.</p>') +
        (inbound.length
          ? '<h2>Ankommende Strecken</h2>' +
            inbound
              .map((r) => '<p>Strecke #' + r.id + ' ← ' + regionTable()[regionOf(world.buildings.get(r.source)!.x, world.buildings.get(r.source)!.z, world.spec)].label + ' · ' +
                vehicleCount(rail, world.vehicles.filter((v) => v.route === r.id).length) + '</p>')
              .join('')
          : '') +
        '<h2>Neue Strecke</h2>' +
        (others.length
          ? '<div class="stats-filter"><label>Ziel <select id="route-destination">' +
            others
              .map((d) => '<option value="' + d.id + '">Depot #' + d.id + ' · ' + regionTable()[regionOf(d.x, d.z, world.spec)].label + ' · Zelle ' + d.x + '/' + d.z + '</option>')
              .join('') +
            '</select></label><label>Ware <select id="route-item"><option value="all">Alle Waren</option>' +
            worldItems(world.cityRules).map((k) => '<option value="' + k + '">' + names[k] + '</option>').join('') +
            '</select></label><label>Laderegel <select id="route-rule"><option value="full">voll laden</option>' +
            '<option value="wait">nach Wartezeit fahren</option><option value="every">nach Fahrplan (Takt)</option></select></label>' +
            '<label>Wartezeit in s <input type="number" id="route-wait" min="1" max="3600" step="1" value="30"></label>' +
            '<label>Takt in s <input type="number" id="route-every" min="6" max="3600" step="1" value="60"></label>' +
            button('route-add/apply', 'Strecke anlegen') +
            '</div>'
          : '<p>Für eine Strecke fehlt ein ' + (rail ? 'zweiter Bahnhof' : 'zweites Frachtdepot') + '.</p>') +
        '<div class="stats-filter"><label>Ware <select id="depot-item"><option value="all"' + (b.item ? '' : ' selected') + '>Alle Waren</option>' +
        worldItems(world.cityRules).map((k) => '<option value="' + k + '"' + (b.item === k ? ' selected' : '') + '>' + names[k] + '</option>').join('') +
        '</select></label><label>Mindestpuffer je Ware <input type="number" id="depot-reserve" min="0" max="' + capacity + '" step="1" value="' +
        (b.reserve ?? 0) + '"></label></div>' +
        button('depot/apply', 'Einstellungen übernehmen') +
        outletRows(b) +
        '<p class="machine-note">Reservierte Ware bleibt bis zum Laden im Depot und geht nie über den Ausgang. Der Mindestpuffer bleibt in der Region. Abriss nur ohne offene Aufträge.</p>' +
        button('withdraw', 'Waren entnehmen', free <= 0) + goodsRows(b) +
        button('play', 'Zurück ins Spiel')
    )
  }
  // D-51: live parts take the world's state; a changed list of rows rebuilds the inspector instead.
  function refreshDepot(b: Building) {
    if (screen !== 'machine' || inspected !== b.id || !world.buildings.has(b.id)) {
      clearInterval(logisticsTimer)
      return
    }
    const fresh = document.createElement('div')
    fresh.innerHTML = depotHtml(b)
    const keys = (root: HTMLElement, orders: boolean) =>
      [...root.querySelectorAll<HTMLElement>('[data-live]')].map((n) => n.dataset.live!).filter((k) => k.startsWith('order-') === orders).join()
    if (keys(fresh, false) !== keys(panel, false)) {
      inspect(b)
      return
    }
    // Orders come and go every cycle: only their block is redrawn, so the form keeps its input.
    if (keys(fresh, true) !== keys(panel, true))
      panel.querySelector('[data-orders]')!.innerHTML = fresh.querySelector('[data-orders]')!.innerHTML
    panel.querySelectorAll<HTMLElement>('[data-live]').forEach((n) => {
      const html = fresh.querySelector<HTMLElement>('[data-live="' + n.dataset.live + '"]')!.innerHTML
      // Unchanged parts stay untouched, so a click on a button inside them is never lost to a redraw.
      if (n.innerHTML !== html) n.innerHTML = html
    })
    fresh.querySelectorAll<HTMLButtonElement>('button[data-act]').forEach((n) => {
      const old = panel.querySelector<HTMLButtonElement>('button[data-act="' + n.dataset.act + '"]')
      if (old) old.disabled = n.disabled
    })
  }
  // 0.9.6-F: Zeigen. The overview centres on the building; in first person the hint names direction and distance. Nothing moves the player.
  function pointTo(id: number) {
    const b = world.buildings.get(id)
    if (!b) return
    pointedId = id
    const token = ++pointToken
    factory.markRemovals([id])
    setTimeout(() => {
      if (token !== pointToken) return
      pointedId = null
      factory.markRemovals([])
    }, 5000)
    const c = centreOf(b, world.spec)
    if (overhead) {
      overview.centre(c.x, c.z)
      feedback(buildingName(b.kind) + ' · zentriert')
    } else {
      const to = bearing(player.pose, c, world.spec)
      feedback(buildingName(b.kind) + ' · ' + to.metres + ' m ' + to.text)
    }
  }
  // 0.9.6-F: a warning group cycles through its buildings on each click.
  function showWarningGroup(index: number) {
    const group = warningGroups[index]
    if (!group) return
    const step = warningCycle.get(index) ?? 0
    warningCycle.set(index, step + 1)
    pointTo(group.ids[step % group.ids.length]!)
  }
  function nearRows(list: Neighbour[]) {
    return list.length
      ? list.map((n) => '<p>' + buildingName(n.building.kind) + ' #' + n.building.id +
        (n.belts ? ' · über ' + n.belts + ' Felder' : '') + ' ' + button('show/' + n.building.id, 'Zeigen') + '</p>').join('')
      : '<p class="machine-note">Keine</p>'
  }
  // D-78 B: a recipe machine as a flow: inputs with buffer and Soll, the process, outputs. Snapshot values only.
  function powerLine(b: Building) {
    return catalog[b.kind].mw
      ? '<p>Leistungsbedarf · ' + watt(world.loadOf(b)) +
          (industrialPower[b.kind]?.heat && world.profile === 'industrial' ? ' · davon Prozesswärme ' + watt(industrialPower[b.kind]!.heat) : '') + '</p>'
      : ''
  }
  const bar = (share: number, label: string) =>
    '<span class="bar" role="img" aria-label="' + label + '"><i style="width:' + Math.round(Math.max(0, Math.min(1, share)) * 100) + '%"></i></span>'
  function flowItems(bag: Bag, buffer: Bag, ticks: number, head: string) {
    const rows = (Object.entries(bag) as [Item, number][]).map(([k, n]) => {
      const held = buffer[k] ?? 0
      return '<div class="flow-item"><b>' + names[k] + '</b>' + bar(held / limits.buffer, 'Puffer ' + held + ' von ' + limits.buffer) +
        '<small>Puffer ' + held + ' / ' + limits.buffer + ' · Soll ' + fmt(perMinute(n, ticks)) + ' /min</small></div>'
    })
    return '<div class="flow-side"><h3>' + head + '</h3>' + (rows.join('') || '<small>keiner</small>') + '</div>'
  }
  const flowArrow = '<svg class="flow-arrow" viewBox="0 0 16 24" aria-hidden="true" focusable="false"><path d="M4 4l8 8-8 8"/></svg>'
  function flowView(b: Building, r: { input: Bag; output: Bag; ticks: number }, target: number, actual: number) {
    const done = b.job ? r.ticks - b.job.remaining : 0
    return (
      '<div class="flow">' + flowItems(r.input, b.input, r.ticks, 'Eingang') + flowArrow +
      '<div class="flow-core"><h3>' + (b.recipe ? 'Rezept · ' + world.recipes[b.recipe].label : buildingName(b.kind)) + '</h3>' +
      bar(done / r.ticks, 'Fortschritt') + '<small>Zyklus ' + done + ' / ' + r.ticks + ' Ticks</small>' +
      (total(r.output)
        ? bar(target ? actual / target : 0, 'Auslastung') +
          '<small>Soll ' + fmt(target) + ' Stück/min · Ist ' + fmt(actual) + ' Stück/min (' + sharePercent(actual, target) + ' %)</small>'
        : '') +
      powerLine(b).replace('<p>', '<small>').replace('</p>', '</small>') + '</div>' + flowArrow +
      flowItems(r.output, b.output, r.ticks, 'Ausgang') + '</div>'
    )
  }
  // D-78 C: the cause chain of a standing machine, each step with Zeigen.
  function traceView(b: Building) {
    const t = traceCause(world, b)
    if (t.end === 'running') return '<p class="machine-note">Die Maschine läuft, es gibt keine Ursache zu suchen.</p>'
    const ends = {
      cause: 'Ursache gefunden',
      loop: 'Kreislauf: Die Kette führt zu einer Maschine zurück, die schon vorkommt.',
      limit: 'Nach ' + traceLimit + ' Schritten abgebrochen.',
    }
    return (
      '<ol class="trace">' +
      t.steps.map((s, i) =>
        '<li' + (i === t.steps.length - 1 && t.end === 'cause' ? ' class="cause"' : '') + '><span><b>' + buildingName(s.building.kind) + ' #' + s.building.id +
        '</b><small>' + s.note + '</small></span>' + (s.building.id === b.id ? '' : button('show/' + s.building.id, 'Zeigen')) + '</li>').join('') +
      '</ol><p class="machine-note">' + ends[t.end] + '</p>'
    )
  }
  function inspect(b: Building) {
    inspected = b.id
    if (b.kind === 'research_lab') {
      researchMenu(b)
      return
    }
    if (isDepot(b.kind)) {
      depotMenu(b)
      return
    }
    if (fluidKinds.includes(b.kind)) {
      fluidMenu(b)
      return
    }
    if (b.kind === 'reactor') {
      reactorMenu(b)
      return
    }
    if (b.kind === 'cooling_station') {
      coolingMenu(b)
      return
    }
    if (b.kind === 'storage_bank') {
      storageMenu(b)
      return
    }
    if (b.kind === 'supply_hub') {
      hubMenu(b)
      return
    }
    if (b.kind === 'housing_module') {
      housingMenu(b)
      return
    }
    if (b.kind === 'spent_fuel_store') {
      menu('machine', catalog[b.kind].label,
        '<p>Füllstand · ' + (b.input.spent_fuel ?? 0) + ' / 40 abgebrannte Brennelemente</p>' +
        '<p>Der Ausgang versorgt eine Brennstoffanlage zur Rückgewinnung.</p>' +
        button('withdraw', 'Waren entnehmen', !total(b.input)) + button('play', 'Zurück ins Spiel'))
      return
    }
    if (b.kind === 'signal_sensor' || b.kind === 'signal_controller') {
      signalMenu(b)
      return
    }
    if (b.kind === 'polymer_depot') {
      menu('machine', catalog[b.kind].label,
        '<p>Füllstand · ' + total(b.input) + ' / ' + limits.storage + ' Stück</p><p>' + describe(b.input) +
        '</p><p>Das Depot nimmt Kunststoff und Kautschuk über seinen Bandeingang an. ' +
        (world.offers(b.kind) ? 'Die Abgabe erfolgt an der Versorgungsstation.' : 'In dieser Welt gibt es keinen Auftrag dafür. Nutze ein Lager.') + '</p>' +
        button('withdraw', 'Waren entnehmen', !total(b.input)) + button('play', 'Zurück ins Spiel'))
      return
    }
    if (b.queue) {
      menu(
        'machine',
        catalog[b.kind].label,
        '<p>Füllstand · ' + b.queue.length + ' / ' + limits.transit + ' Stück</p>' +
        '<p>Nächste Ware · ' + (b.queue.length ? names[b.queue[0]] : 'Leer') + '</p>' +
        '<p>' + (world.bufferBlocked(b) ? 'Ausgang blockiert' : 'Ausgang bereit') + '</p>' +
        button('play', 'Zurück ins Spiel'),
      )
      return
    }
    world.power()
    const r = world.process(b),
      grid = world.grid(b),
      fuel = world.fuelItem(b),
      local = !world.foundations && Boolean(grid?.generators.some((g) => g.kind === 'generator')),
      wireable = Boolean(fuel) || b.kind === 'power_pole' || (world.foundations && catalog[b.kind].mw > 0),
      supplied = b.kind === 'power_pole' ? [...world.areaPole.values()].filter((pole) => pole === b.id).length : 0
    const recipesFor = Object.entries(world.recipes).filter(
      ([id, v]) => v.machine === b.kind && world.canUseRecipe(id as Recipe),
    )
    // 0.9.6-F: Soll from the recipe at full speed, Ist from the statistics ledger, the status reason with its hint.
    const status = world.status(b),
      near = b.kind === 'power_pole' ? null : neighbours(world, b),
      target = r ? perMinute(total(r.output), r.ticks) : 0,
      actual = r ? actualRate(world, b) : 0
    menu(
      'machine',
      buildingName(b.kind),
      '<p>' +
        status +
        ' · ' +
        (grid
          ? (local ? 'Ortsnetz ' : 'Stromnetz ') + grid.id + mastText(b) + ' · ' + watt(grid.load) + ' / ' + watt(grid.capacity)
          : wireable
            ? 'Ohne Leitung'
            : 'Keine Versorgungszone') +
        '</p>' +
        (statusHint(status) ? '<p class="machine-note">' + statusHint(status) + '</p>' : '') +
        // V0.10 F06: Restbestand, Konzentration, Tiefe und Fördergrenze der Lagerstätte unter dem Miner.
        (depositNote(world, b) ? '<p class="machine-note" id="deposit-note">Lagerstätte: ' + depositNote(world, b)!.text + '</p>' : '') +
        gateRows(b) +
        (world.foundations && fuel
          ? '<p>Brennstoff · ' + (b.input[fuel] ?? 0) + ' / ' + limits.fuel + ' ' + names[fuel] +
            ' · Restenergie ' + fmt((b.burn ?? 0) / (world.energySpec.unit === 'kW' ? 1_000_000 : 1000)) + ' MJ · maximal ' + watt(fuel === 'coal' ? world.energySpec.coal : world.energySpec.biomass) + '</p>' +
            button('refuel', names[fuel] + ' nachfüllen', !world.supply([b])[fuel]) +
            '<p>Über B → Stromleitung am Mast anschließen. Brennstoff per Band von hinten zuführen.</p>'
          : b.kind === 'fuel_miner'
          ? '<p>Brennstoff · ' + (b.input.biomass ?? 0) + ' / ' + limits.fuel + ' Biomasse · 1 Biomasse für 5 Erz · 30 Erz/min ohne Strom</p>' +
            button('refuel', 'Biomasse nachfüllen', !world.supply([b]).biomass) +
            '<p>Biomasse per Band von hinten zuführen.</p>'
          : b.kind === 'coal_generator'
          ? '<p>Brennstoff · ' + (b.input.coal ?? 0) + ' / ' + limits.fuel + ' Kohle' +
            (world.civilization ? ' · ' + (b.input.fuel_canister ?? 0) + ' Kanister' : '') + ' · Glut ' +
            (b.burn ?? 0) + ' / ' + limits.burn + ' Ticks</p>' +
            // Z6: in the civilization profile the generator also burns canisters, coal first.
            button('refuel', world.civilization ? 'Brennstoff nachfüllen (Notstart)' : 'Kohle nachfüllen (Notstart)',
              !world.fuelsOf(b).some((k) => world.supply([b])[k]))
          : '') +
        (b.kind === 'power_pole' ? (world.foundations
          ? '<p>Leitungen · ' + world.lines.filter((ends) => ends.includes(b.id)).length + ' / ' + wireSpec.poleConnections + '</p>'
          : '<p>Versorgt ' + supplied + ' Gebäude in der Fläche</p>') +
          (world.researched.includes('planetary_grid') ? '<p>Mast #' + b.id + ' · Überlandleitung auf der Planetenkarte (M) verwalten</p>' : '') : '') +
        (grid ? transferText(grid.transfer, world.energySpec) : '') +
        (grid && (wireable || local)
          ? '<p>' + grid.generators.length + (grid.generators.length === 1 ? ' Generator' : ' Generatoren') + ' (' + grid.fuelled +
            ' mit Brennstoff) · ' +
            (grid.reactors.length ? grid.reactors.length + (grid.reactors.length === 1 ? ' Reaktor' : ' Reaktoren') + ' (' + grid.ready.length + ' bereit) · ' : '') +
            (grid.consumers.length ? grid.consumers.length + ' Verbraucher' : 'ohne Verbraucher') + '</p>' +
            '<p>Leistung ' + watt(grid.capacity) + ' · Last ' + watt(grid.load) + ' · versorgt ' + watt(grid.served) + ' · abgeworfen ' + watt(grid.shed) + '</p>' +
            // Only without shedding: with a class shed the spare MW cannot carry it, so a reserve figure would mislead.
            (grid.shed ? '' : '<p>Reserve ' + watt(gridReserve(grid.capacity, grid.served, grid.banks.map((bank) => bank.charge ?? 0), world.energySpec.bank.rate)) + '</p>') +
            gridClasses(grid.consumers, grid.running) +
            (grid.banks.length
              ? '<p>Speicher ' + storedPair(grid.stored, grid.storedMax, world.energySpec) + ' · ' +
                (grid.charged ? 'lädt ' + watt(grid.charged) : grid.discharged ? 'entlädt ' + watt(grid.discharged) : 'ruht') + '</p>'
              : '')
          : '') +
        (grid && catalog[b.kind].mw
          ? '<div class="stats-filter"><label>Netzpriorität <select id="grid-priority">' +
            [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => '<option value="' + n + '"' + ((b.gridPriority ?? 5) === n ? ' selected' : '') + '>' + n + '</option>').join('') +
            '</select></label></div>' +
            button('grid-priority/apply', 'Priorität übernehmen') +
            '<p>1 bleibt am längsten am Netz, 9 wird zuerst abgeworfen.</p>'
          : '') +
        (b.kind === 'power_pole'
          ? ''
          : r
            ? flowView(b, r, target, actual)
            : '<dl><div><dt>Eingang</dt><dd>' + describe(b.input) + '</dd></div><div><dt>Ausgang</dt><dd>' + describe(b.output) + '</dd></div></dl>' +
              (b.recipe ? '<p>Rezept · ' + world.recipes[b.recipe].label + '</p>' : '') + powerLine(b)) +
        powerToggle(b) +
        (near && r && status !== 'Arbeitet' ? '<div id="trace-result">' + button('trace', 'Ursache suchen') + '</div>' : '') +
        (near ? '<div class="near"><div><p><b>Zuführung</b></p>' + nearRows(near.feeds) + '</div><div><p><b>Abnahme</b></p>' + nearRows(near.takes) + '</div></div>' : '') +
        fluidRecipeRows(b) +
        recipesFor
          .map(([id, v]) => button('recipe/' + id, (id === b.recipe ? '✓ ' : '') + v.label))
          .join('') +
        (recipesFor.length && (b.job || total(b.input) || total(b.output))
          ? '<p class="machine-note">Beim Rezeptwechsel kommen Pufferwaren und Zutaten des laufenden Auftrags ins Inventar.</p>'
          : '') +
        (fluidPortsOf(b.kind).length
          ? '<p class="machine-note">Bei einem Rezeptwechsel brauchen vorhandene Fluide Platz in passenden Tanks.</p>'
          : '') +
        (b.kind === 'storage' ? outletRows(b) : '') +
        (world.profile === 'industrial' && (b.kind === 'storage' || b.kind === 'hand_cart')
          ? '<p>Bestand ' + total(b.input) + ' / ' + world.storeCapacity(b) + ' · Baustellen bis ' + supplyRange + ' m nutzen dieses Lager.</p>' +
            button('stow', 'Inventar einlagern', !total(world.inventory))
          : '') +
        (b.kind === 'power_pole'
          ? ''
          : button('withdraw', world.civilization ? 'Alles entnehmen' : 'Waren entnehmen', !total(b.input) && !total(b.output)) + goodsRows(b)) +
        button('play', 'Zurück ins Spiel'),
    )
    factory.showArea(b.kind === 'power_pole' ? b : null)
    const guidance = world.guidance()
    if (
      guidance?.stage === 'recipe' &&
      guidance.recipe &&
      guidance.target?.x === b.x &&
      guidance.target.z === b.z
    ) {
      markRecipe('recipe', guidance.recipe)
    }
  }
  function updateCursor() {
    hud.dataset.view = overhead ? 'overview' : 'ego'
    const reticle = el('aim')
    reticle.style.left = overhead ? cursor.x * 100 + '%' : ''
    reticle.style.top = overhead ? cursor.y * 100 + '%' : ''
  }
  function showZoom(now: number) {
    world.guide.zoomed = true
    zoomUntil = now + 1400
    setText(
      el('view-angle'),
      overhead
        ? (sphereOf(world.spec) ? '' : '↑ N · ') + 'Draufsicht · ' + overview.span + ' m · V Egoansicht'
        : 'Sichtfeld ' + player.fieldOfView + '°',
    )
    refresh()
  }
  function toggleView(fromWheel = false) {
    lineStart = null
    areaStart = null
    overhead = !overhead
    mouseDragging = false
    player.endDrag()
    player.keys.clear()
    hold = 0
    if (overhead) {
      cursor.x = cursor.y = 0.5
      overview.enter(player.pose, fromWheel)
    } else {
      overview.leave(content.camera)
      // D-73: the ego view always shows storey 1.
      factory.upperHidden = false
    }
    updateCursor()
    showZoom(performance.now())
  }
  function pickable(m: { isEnabled(): boolean; isVisible: boolean; isPickable: boolean }) {
    return m.isEnabled() && m.isVisible && m.isPickable
  }
  // Paketprüfung G: Stand, für den data-known-deposits zuletzt berechnet wurde (Erkundungsobjekt und Zahl der Zellen).
  let knownFor: { source: object; revealed: number } | null = null
  function target(): Hit | null {
    const ray = overhead
      ? scene.createPickingRay(
          cursor.x * canvas.clientWidth,
          cursor.y * canvas.clientHeight,
          null,
          overview.camera,
        )
      : content.camera.getForwardRay(12)
    // On a planet the ground is no mesh: the ray meets the height map, and the buildings where the bent picture shows them.
    const round = planet.state === 'ready' && world.spec.generator === 'planet' ? planet.aim(overhead ? overview.camera : content.camera, ray) : null,
      found = scene.pickWithRay(round?.ray ?? ray, pickable),
      pick = found?.hit || !round ? found : { pickedMesh: { metadata: { ground: true } }, pickedPoint: round.point, hit: true, distance: round.distance }
    let meta = pick?.pickedMesh?.metadata,
      p = pick?.hit ? pick.pickedPoint : null
    // While building, the free ground behind a mast stays the target.
    const through =
      !overhead && !selected && !placing && !groupMode && meta?.building === undefined && !meta?.station && !meta?.ore
        ? factory.bodyOnRay(round?.ray ?? ray, p ? pick!.distance : 12)
        : null
    if (through) {
      meta = { building: through.id }
      const way = round?.ray ?? ray
      p = way.origin.add(way.direction.scale(through.distance))
    }
    if (!pick || !p) return null
    const b = world.buildings.get(meta?.building)
    // D-73: the top of a deck is the floor of storey 1.
    const upper = b?.kind === 'deck' && p.y > 3.95
    const pose = player.pose
    let range = through?.distance ?? pick.distance,
      blocked = false
    if (overhead) {
      const origin = content.camera.position,
        to = wayTo(world.spec, origin, p),
        delta = new Vector3(to.dx, p.y - origin.y, to.dz)
      range = delta.length()
      if (range > 0.025 && range <= 12) {
        const obstruction = scene.pickWithRay(
          new Ray(origin, delta.scale(1 / range), range - 0.025),
          pickable,
        )
        const hit = obstruction?.pickedMesh?.metadata
        blocked = Boolean(
          obstruction?.hit && !(b && hit?.building === b.id) && !(meta?.station && hit?.station),
        )
      }
    }
    // Reach counts to the building, not to a part deep inside its frame.
    else if (b) range = Math.min(range, factory.bodyOnRay(ray, range, b.id)?.distance ?? range)
    return {
      x: b?.x ?? Math.floor(p.x / world.spec.cellMeters),
      z: b?.z ?? Math.floor(p.z / world.spec.cellMeters),
      range: blocked ? Infinity : range,
      blocked,
      px: pose.x,
      pz: pose.z,
      point: p,
      id: b?.id,
      station: meta?.station,
      floor: Boolean(meta?.ground || meta?.ore) || upper,
      ...(upper ? { storey: 1 } : {}),
    }
  }
  function report(o: Outcome) {
    if (o.sound) sound.tone(o.sound)
    if (o.undo !== undefined) undo = o.undo
    feedback(o.text)
  }
  // One click on a cell with the selected kind (also the first and last cell of a line drag that did not move).
  const buildAt = (h: Hit) => report(buildOne(world, placement(h), h, clip))
  // 0.9.6-C: left button released. A line of one cell is the plain single placement; otherwise the whole line or nothing.
  function finishLine() {
    const start = lineStart!
    lineStart = null
    const h = target()
    if (!h || !selected) {
      refresh()
      return
    }
    const corner = player.keys.has('ShiftLeft') || player.keys.has('ShiftRight')
    const cells = lineTo(world.spec, selected, start, h, rotation, left, corner).map((c) => ({ ...c, storey: start.storey }))
    // A line that finds no way over a seam keeps its first cell only; that is not the aimed one.
    if (cells.length === 1 && cells[0].x === h.x && cells[0].z === h.z) buildAt(h)
    else report(buildLine(world, cells, { px: player.pose.x, pz: player.pose.z }, selected))
    factory.sync(world, overhead ? overview.camera : content.camera)
    refresh()
  }
  // 0.9.6-D: Q copies the aimed building's settings and selects its kind; Shift+Q pastes them onto a building of that kind.
  function pipette(paste: boolean) {
    const h = target(),
      b = h?.id ? world.buildings.get(h.id) : null
    if (!paste) {
      if (!b) {
        feedback('Auf ein Gebäude zielen, dessen Einstellungen kopiert werden')
        return
      }
      if (!select(b.kind)) return
      clip = { kind: b.kind, settings: copySettings(b) }
      feedback(clipText(world, clip))
      return
    }
    if (!clip) {
      feedback('Erst mit Q die Einstellungen eines Gebäudes kopieren')
      return
    }
    if (!b || b.kind !== clip.kind) {
      feedback('Auf ein ' + buildingName(clip.kind) + ' zielen, um die Einstellungen zu übernehmen')
      return
    }
    const s = clip.settings
    if (s.recipe !== undefined && s.recipe !== b.recipe && !changeRecipe(b, s.recipe, false)) return
    applyCopied(world, b, s)
    undo = null
    factory.sync(world, overhead ? overview.camera : content.camera)
    refresh()
    feedback('Einstellungen übernommen')
  }
  // 0.9.6-D: left button released after a press in demolition mode. The same cell is a plain click; otherwise an area.
  function finishArea() {
    const start = areaStart!
    areaStart = null
    const end = target() ?? start
    if (groupMode) {
      if (captureGroupAt(start, end)) return
    } else if (end.x === start.x && end.z === start.z) report(demolishOne(world, start.id ?? 0, start.range))
    else report(demolishMany(world, areaIds(world, start, end, overhead && factory.upperHidden), start.range))
    factory.sync(world, overhead ? overview.camera : content.camera)
    refresh()
  }
  function undoBuilding() {
    report(undoLast(world, undo))
    factory.sync(world, overhead ? overview.camera : content.camera)
    refresh()
  }
  function placement(h: Hit): Placement {
    return { x: h.x, z: h.z, kind: selected!, rotation, left, ...(h.storey ? { storey: h.storey } : {}) }
  }
  function taskText(index: number) {
    if (world.foundations) {
      if (index === 0) return 'Erz und Biomasse sammeln (E halten), Feldofen aufbauen und Eisen schmelzen (Tab).'
      if (index === 1) return 'Biomassegenerator befüllen und über einen Mast mit dem Miner auf dem Eisenflöz verkabeln.'
      if (index === 2) return 'Schmelzer per Band mit dem Miner verbinden, Stromleitung ziehen und mit E das Rezept wählen.'
    }
    return tutorial[index]
  }
  function missionText() {
    // Z6: the civilization profile has no orders after the first delivery; the line reports on the settlers instead.
    if (world.won && world.civilization) {
      const next = nextThreshold()
      return ['Siedler · ' + world.settlements.reduce((n, s) => n + s.population, 0) + ' Einwohner · ' + world.skilled + ' Fachkräfte',
        next ? world.techs[next].label + ' ab ' + world.techs[next].people : 'alle Schwellen erreicht'].join(' · ')
    }
    const order = world.nextFollowUp,
      active = world.followUp,
      phase = world.phase
    // The phase comes first; an active follow-up keeps its title and progress behind it.
    const parts = phase
      ? [
          phase.title,
          ...items
            .filter((k) => phase.goal[k])
            .map((k) => names[k] + ' ' + (world.phaseDelivered[k] ?? 0) + '/' + phase.goal[k]),
        ]
      : world.won
        ? [world.chemistryComplete
            ? world.electronicsComplete ? (world.energyComplete ? settlementProgress() : 'Energieauftrag · ' + energyProgress()) : 'Elektronikauftrag · ' + electronicsProgress()
            : 'Chemieauftrag · ' + chemistryProgress()]
        : []
    if (active && order) {
      const progress = products.filter((k) => order.goal[k])
        .map((k) => names[k] + ' ' + (active.delivered[k] ?? 0) + '/' + order.goal[k])
      return [...parts, order.title, ...progress, world.followUpActivity()].join(' · ')
    }
    if (phase)
      return [...parts, order ? 'Folgeauftrag an der Station verfügbar' : 'Folgeaufträge abgeschlossen'].join(' · ')
    if (world.won) return [...parts, order ? 'Folgeauftrag an der Station verfügbar' : 'Freies Bauen'].join(' · ')
    const next = world.checklist().indexOf(false)
    if (!world.flags.skip && next >= 0) return 'Auftrag ' + (next + 1) + '/7 · ' + taskText(next)
    return 'Lieferauftrag · ' + products.map((k) => (world.delivered[k] ?? 0) + '/' + goal[k]).join(' · ')
  }
  // 0.9.6-C: one placement per cell of the line from the drag start to the aimed cell; the player position is the range origin.
  function linePlan() {
    const line = lineStart !== null && selected !== null && lineKinds.includes(selected)
    const corner = player.keys.has('ShiftLeft') || player.keys.has('ShiftRight')
    const cells = line && current ? lineTo(world.spec, selected!, lineStart!, current, rotation, left, corner).map((c) => ({ ...c, storey: lineStart!.storey })) : []
    return { line, cells, results: line ? world.checkLine(cells, { px: player.pose.x, pz: player.pose.z }) : [] }
  }
  function refresh() {
    current = target()
    const { line, cells, results } = linePlan()
    const invalid = results.flatMap((r, i) => (r === 'ok' ? [] : [i]))
    const p = selected && current && !line ? placement(current) : null
    const valid = p && current ? (current.floor ? world.check(p, current) : 'occupied') : null
    // 0.9.6-E: a placed group previews every building at the aim; the anchor cell decides the range.
    const group = placing && current ? groupPlacements(rotateTimes(placing, rotation), current) : null,
      groupRes = group && current ? groupResults(world, group, current, current) : []
    const groupInvalid = groupRes.flatMap((r, i) => (r === 'ok' ? [] : [i]))
    if (groupWarn && (current?.x !== groupWarn.x || current?.z !== groupWarn.z)) groupWarn = null
    const connection = line
      ? (factory.previewLine(cells, invalid), '')
      : group
        ? (factory.previewLine(group, groupInvalid), '')
        : factory.preview(p, valid === 'ok')
    const aimed = current?.id ? world.buildings.get(current.id) : null
    const quote = demolition && aimed ? world.demolitionQuote(aimed.id, current!.range) : null
    // 0.9.6-D: an area drag previews every building on its rectangle.
    const area = demolition && areaStart && current ? areaIds(world, areaStart, current, overhead && factory.upperHidden) : null,
      removal = area && areaStart ? quoteAll(world, area, areaStart.range) : null
    factory.markRemovals(area ?? (demolition && aimed ? [aimed.id] : pointedId !== null ? [pointedId] : (groupWarn?.ids ?? [])), removal ? !removal.ok : quote?.result === 'space')
    const blockedHint = current?.blocked ? 'Sicht versperrt' : 'Näher herangehen'
    let removalHint = 'Abrissmodus · Gebäude in 12 m anvisieren · Rechtsklick beendet'
    if (area && removal) {
      removalHint = areaHint(area.length, removal)
    } else if (quote && (quote.result === 'ok' || quote.result === 'space')) {
      const action = quote.shortage
        ? 'Inventar voll · ' + quote.shortage + ' freie Plätze fehlen'
        : 'Linksklick entfernt ' + catalog[quote.building.kind].label
      removalHint =
        action +
        ' · Rückgabe: ' +
        describe(quote.refund) +
        (Object.keys(quote.toTanks).length ? ' · In Tanks: ' + fluidText(quote.toTanks) : '') +
        (Object.keys(quote.spilled).length ? ' · Läuft aus: ' + fluidText(quote.spilled, true) : '') +
        ' · Rechtsklick beendet'
    } else if (demolition && current?.station) {
      removalHint = 'Die Versorgungsstation bleibt stehen · Rechtsklick beendet'
    } else if (quote?.result === 'range') {
      removalHint = blockedHint + ' · Rechtsklick beendet'
    }
    // V0.10 G02: Lagerstätte unter dem Ziel (nur Generator 'world'); die Probe (G) schaltet Konzentration und Tiefe frei.
    const depositCell = current?.floor ? depositAt(world.spec, current.x, current.z) : null,
      // G01: in der Draufsicht reicht der Mauszeiger unter den Nebel — der Hinweis nennt nur bekannte Vorkommen.
      deposit = current?.floor && world.exploration.oreKnown(current.x, current.z) && ore(world.spec, current.x, current.z),
      // V0.10 F04: Stand der Lagerstätte unter dem Ziel (nur Generator 'world'); null bei unbegrenztem Vorkommen.
      mine = current?.floor && deposit ? world.stock.probe(current.x, current.z, 1) : null
    const stand = current?.floor && world.foundations ? standAt(current.x, current.z, world.spec) : -1
    const interact = current && current.range <= 4 ? 'E' : 'Näher gehen (4 m)'
    const spill = current?.floor ? world.spills.get(flatIndex(world.spec, 0, current.x, current.z) ?? -1) : undefined
    const spillInfo = spill ? spillOf(spill) : null
    const first = wireStart === null ? null : world.buildings.get(wireStart)!
    let wiringHint = world.foundations ? 'Stromleitung · Mast und Generator oder Verbraucher anklicken · Rechtsklick beendet' : 'Stromleitung · erstes Ende anklicken: Strommast, Verbraucher oder Kohlegenerator · Rechtsklick beendet'
    if (first) {
      wiringHint = 'Leitung ab ' + catalog[first.kind].label + ' · zweites Ende anvisieren · Rechtsklick beendet'
      if (aimed && aimed.id !== first.id) {
        const rule = world.linkable(first.id, aimed.id),
          dx = first.x * world.spec.cellMeters + (catalog[first.kind].size * world.spec.cellMeters) / 2 - aimed.x * world.spec.cellMeters - (catalog[aimed.kind].size * world.spec.cellMeters) / 2,
          dz = first.z * world.spec.cellMeters + (catalog[first.kind].size * world.spec.cellMeters) / 2 - aimed.z * world.spec.cellMeters - (catalog[aimed.kind].size * world.spec.cellMeters) / 2
        wiringHint =
          'Leitung ab ' + catalog[first.kind].label + ' · ' + catalog[aimed.kind].label + ' · ' +
          Math.round(Math.hypot(dx, dz)) + ' m / ' + limits.line + ' m · ' +
          (world.foundations ? world.wireCost(first.id, aimed.id) + ' × Kupferdraht · ' : '') +
          (rule === 'ok'
            ? 'Linksklick verbindet'
            : rule === 'linked'
              ? 'Linksklick trennt'
              : rule === 'cost'
                ? costHint({ copper_wire: world.wireCost(first.id, aimed.id) }, [first, aimed])
                : rule === 'wired' && world.foundations ? 'Alle Anschlüsse belegt' : why(rule)) +
          ' · Rechtsklick beendet'
      }
    }
    setText(
      el('hint'),
      line
        ? lineHint(world, cells, results, selected!)
        : demolition
        ? removalHint
        : wiring
          ? wiringHint
          : placing
            ? current?.blocked
              ? 'Sicht versperrt · Rechtsklick beendet'
              : group && current
              ? groupHintText(world, placing.name, group, groupRes, groupCost(world, placing))
              : 'Baugruppe · Boden in 12 m anvisieren · Rechtsklick beendet'
            : groupMode
              ? captureText()
          : selected
          ? buildingName(selected) +
            '　' +
            ['+Z', '+X', '−Z', '−X'][rotation] +
            '　' +
            (valid === 'range' && overhead
              ? blockedHint
              : valid === 'cost'
                ? costHint(world.buildCost(selected, p ?? undefined), p ? [p] : undefined)
                : valid
                  ? why(valid)
                  : 'Boden in 12 m anvisieren') +
            (connection ? ' · ' + connection : '') +
            (selected === 'curve' || selected === 'curve_mk2' || selected === 'pipe_curve' ? ' · C Richtung' : '') +
            ' · R drehen' +
            (clip ? ' · ' + clipText(world, clip) : '') +
            (aimed ? ' · F Abreißen' : '')
          : aimed
            ? buildingName(aimed.kind) +
              // Lamp buildings show their status as text, not only as a colour.
              (catalog[aimed.kind].mw > 0 || (world.foundations && aimed.slots.length > 0) || aimed.kind === 'generator' || aimed.kind === 'coal_generator'
                ? ' · ' + world.status(aimed)
                : '') +
              ' · ' + interact + ' · F Abreißen'
            : current?.station
              ? 'Versorgungsstation · ' + interact
              : spillInfo
                ? fluidNames[spillInfo.main] + '-Lache ' + litres(spillInfo.ml) + ' · ' + (current!.range <= 4 ? 'E reinigen' : interact) + ' · ' + Math.ceil(spillInfo.ml / 20000) + ' Kalkstein'
              : stand >= 0
                ? world.work.cuts[stand] > world.tick ? 'Nachwuchs in ' + Math.ceil((world.work.cuts[stand] - world.tick) / 10) + ' s'
                  : 'Biomasse · ' + (current!.range <= 4 ? 'E zum Ernten halten' : interact)
              : deposit && mine && !mine.ok
                ? names[deposit] + ' · ' + (mine.reason === 'limit' ? 'Fördergrenze erreicht – Rest bleibt im Boden' : 'Lagerstätte erschöpft')
                : deposit
                ? names[deposit] + ' · ' + (current!.range <= 4 ? (world.foundations ? tool(world) + ' · E halten · Schlag ' + (Math.floor(hold / blowTicks(world)) + 1) + '/' + blows(world, deposit) : 'E zum Sammeln halten') : interact) +
                  (depositCell && current!.range <= 4 && world.exploration.depositState(depositCell.id) !== 'sampled' ? ' · G Probe' : '')
                : overhead
                  ? 'WASD / Radtaste ziehen Kamera　 F Abriss　 Mausrad Zoom'
                  : 'WASD / Radtaste ziehen Bewegung　 Tab Inventar　 B Bauen　 M Karte　 V Draufsicht　 Esc Pause',
    )
    const guidance = world.guidance()
    const now = performance.now()
    const celebrating = now < guideCelebrationUntil && world.guide.enabled
    el('guide').hidden = !guidance && !celebrating
    el('guide').dataset.stage = guidance?.stage ?? ''
    setText(
      el('guide-title'),
      guidance?.title ?? (celebrating ? 'Erste Eisenplatte eingelagert' : ''),
    )
    setText(
      el('guide-instruction'),
      guidance?.instruction ??
        (celebrating
          ? 'Die Einführung ist abgeschlossen. Das Schichtbuch zeigt dir die nächsten Aufträge.'
          : ''),
    )
    const needs = guidance?.needs
    setText(el('guide-needs'), needs ? 'Checkliste · ' + (Object.keys(needs) as Item[]).map((k) => {
      const have = world.inventory[k] ?? 0, need = needs[k]!
      return names[k] + ' ' + Math.min(have, need) + '/' + need + (have >= need ? ' ✓' : '')
    }).join(' · ') : '')
    // V0.10 H00: Zielmarke und Entfernung folgen der geladenen Welt (Bodenhöhe, Zellmaß, Station je Welt).
    setText(el('guide-target'), guideView.show(guidance, player.pose, overhead, world.spec))
    setText(el('guide-handoff'), now < tutorialHandoffUntil ? tutorialHandoff : '')
    el('mission').hidden = (Boolean(guidance) && guidance?.stage !== 'phase') || celebrating
    el('view-angle').hidden = !overhead && now >= zoomUntil
    setText(el('mission'), missionText())
    el('diag').hidden = !settings.diagnostics
    if (settings.diagnostics)
      setText(
        el('diag'),
        backend +
          ' · ' +
          gpuName(engine) +
          ' · ' +
          Math.round(engine.getFps()) +
          ' FPS · Median/p95 ' +
          percentile(samples.frames, 0.5).toFixed(1) +
          '/' +
          percentile(samples.frames, 0.95).toFixed(1) +
          ' ms · Tick p95 ' +
          percentile(samples.ticks, 0.95).toFixed(2) +
          ' ms · ' +
          world.buildings.size +
          ' Gebäude · ' +
          factory.buildings.length +
          ' im Bildbereich · ' +
          anim.visible +
          ' Items · ' +
          engine._drawCalls.current +
          ' Draw Calls · ' +
          clock.dropped +
          ' Ticks verworfen · X ' +
          player.pose.x.toFixed(2) +
          ' · Z ' +
          player.pose.z.toFixed(2) +
          ' · Yaw ' +
          player.pose.yaw.toFixed(3) +
          ' · Pitch ' +
          player.pose.pitch.toFixed(3),
      )
    const position = player.pose
    let ambientLevel = 0
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++) {
        const machine = world.at(Math.floor(position.x / world.spec.cellMeters) + dx, Math.floor(position.z / world.spec.cellMeters) + dz)
        if (!machine || !sounds(machine, signal(world, machine))) continue
        const centre = centreOf(machine, world.spec),
          distance = Math.hypot(centre.x - position.x, centre.z - position.z)
        ambientLevel = Math.max(ambientLevel, 1 - distance / 10)
      }
    // D-94: a refresh can also run behind an open menu; there nature and machines stay silent.
    sound.ambient(playing ? ambientLevel : 0)
    if (playing) sound.nature?.update(world.spec, position, anim.night, ambientLevel, planet.rain)
    // D-79 D: moving trucks and trains within 30 m sound like their engine and wheels. Skipped while audio is off
    // (no context yet, e.g. before the first click): two poses per vehicle per frame cost the logistics benchmark ~1 ms.
    const moving: Spot[] = []
    if (sound.machines) for (const v of world.vehicles) {
      const a = truckPose(world, v, world.tick),
        x = a.x * world.spec.cellMeters,
        z = a.z * world.spec.cellMeters
      if (Math.hypot(x - position.x, z - position.z) > 30) continue
      const b = truckPose(world, v, world.tick + 1)
      if (a.x === b.x && a.z === b.z) continue
      const spot = vehicleSpots.get(v.id) ?? { x, z, cls: v.wagons ? 'train' : 'truck' }
      vehicleSpots.set(v.id, Object.assign(spot, { x, z }))
      moving.push(spot)
    }
    if (playing) sound.machines?.update(world, position, (b) => signal(world, b), moving)
    // Every 2 s: the HUD names the warnings (D-80 A), and a reason that was not there before calls once (D-79 D; the
    // sound limits it to one per 10 s).
    if (now - warnedAt >= 2000) {
      warnedAt = now
      const groups = currentWarnings(),
        reasons = new Set(groups.map((g) => g.reason)),
        count = groups.reduce((n, g) => n + g.ids.length, 0)
      if (sound.machines && freshWarnings(warnedOf === world ? warnedReasons : null, reasons).length) sound.alert()
      warnedReasons = reasons
      warnedOf = world
      el('warnings').hidden = !count
      if (count) setText(el('warnings'), '⚠ ' + count + (count === 1 ? ' Warnung' : ' Warnungen') + ' · ' + groups[0].reason + ' · M Karte')
    }
    // 0.9.9-C (D-74): direction and distance to the active waypoint.
    const waypoint = world.waypoints[0]
    el('waypoint').hidden = !waypoint
    if (waypoint) setText(el('waypoint'), waypointHint(player.pose, waypoint, overhead, world.spec))
    waypointBeam.show(waypoint, overhead)
    const beamMode = waypoint ? (overhead ? 'mark' : 'beam') : ''
    if (document.body.dataset.waypointBeam !== beamMode) document.body.dataset.waypointBeam = beamMode
    const scanner = el('scanner')
    scanner.hidden = !world.researched.includes('surveying')
    if (!scanner.hidden) {
      const allowed = (item: Item | Fluid) => {
        if (['iron_ore', 'copper_ore', 'coal', 'limestone'].includes(item)) return true
        if (item === 'quartz' || item === 'rare_earth_ore') return world.researched.includes('silicon_processing')
        if (item === 'bauxite' || item === 'lithium_ore') return world.researched.includes('advanced_alloys')
        if (item === 'uranium_ore') return world.researched.includes('nuclear_fuel')
        return world.researched.includes('fluid_handling')
      }
      // V0.10 G02: auf neuen Welten ist der Scanner an die Weltabfrage und den Kenntnisstand gebunden (G00): Reichweite,
      // Richtung und Entfernung zu bekannten Lagerstätten, genaue Werte nur für beprobte; Bestand wie bisher (ganze Karte).
      setText(
        scanner,
        natural(world.spec)
          ? 'Scanner · Reichweite ' + SCAN_RANGE + ' m · ' +
              worldScan(position.x, position.z, world)
                .filter((s) => allowed(s.item))
                .map((s) => s.text)
                .join(' · ')
          : 'Scanner · ganze Karte · ' +
              scan(position.x, position.z, (x, z) => !world.at(x, z), world.spec.cellMeters)
                .filter((s) => allowed(s.item))
                .map((s) => s.name + (s.metres === Infinity ? ' belegt' : ' ' + s.metres + ' m ' + s.direction))
                .join(' · '),
      )
    }
    hud.querySelectorAll<HTMLElement>('.slot').forEach((v, index) => {
      const k = settings.quickSlots[index]
      if (world.foundations && k === 'generator' && v.lastChild?.nodeValue === 'Generator') v.lastChild.nodeValue = 'Biomasse'
      v.classList.toggle('active', !!k && k === selected)
      v.classList.toggle('locked', !!k && !(world.canBuild(k) && world.offers(k)))
      v.classList.toggle('empty', !k)
    })
    // The current selection stays visible in the bar when no quick slot holds it.
    const extra = hud.querySelector<HTMLElement>('.slot-extra')!
    extra.hidden = !selected || settings.quickSlots.includes(selected)
    extra.dataset.kind = extra.hidden ? '' : selected!
    extra.classList.toggle('active', !extra.hidden)
    if (selected && !extra.hidden) extra.textContent = buildingName(selected)
  }
  function announceFollowUp() {
    const completed = followUpAt(world.completedFollowUps.length - 1)
    if (!completed) return
    feedback(
      completed.title + ' abgeschlossen' +
      (completed.unlock ? ' · Freigeschaltet: ' + catalog[completed.unlock].label : ''),
    )
    void slot.save(false)
  }
  function announcePhase() {
    const done = world.completedPhases[world.completedPhases.length - 1]
    feedback(
      phases.find((p) => p.id === done)!.title + ' abgeschlossen' +
        (world.phase ? ' · ' + world.phase.title + ' beginnt' : ' · ' + afterPhases(world)),
    )
    sound.done()
    void slot.save(false)
    if (!world.phase) finishGame()
  }
  function announceResearch() {
    feedback(techs[world.researched[world.researched.length - 1]].label + ' erforscht')
    sound.done()
  }
  // Grid states that count as trouble: a network without power, or a wireless generator above its limit.
  let gridWorld: SessionWorld | null = null,
    gridAlarm = new Set<string>()
  function checkGrids() {
    world.power()
    const alarm = new Set<string>()
    for (const [id, load] of world.gridLoad) if (load > 0 && !world.running.has(id)) alarm.add('n' + id)
    for (const [id, plan] of world.gridPlan) if (plan.served && (world.gridLoad.get(id) ?? 0) > plan.served) alarm.add('s' + id)
    for (const b of world.sorted()) if (b.kind === 'reactor' && b.tripped) alarm.add('r' + b.id)
    const known = gridWorld === world,
      fresh = [...alarm].filter((key) => !gridAlarm.has(key))
    gridWorld = world
    gridAlarm = alarm
    // A freshly loaded world sets the baseline silently.
    if (!known || !fresh.length) return
    feedback(
      fresh.some((key) => key[0] === 'g')
        ? 'Generator überlastet'
        : fresh.some((key) => key[0] === 'r')
          ? 'Reaktor abgeschaltet · Kühlung wiederherstellen und manuell starten'
          : fresh.some((key) => key[0] === 's')
            ? 'Stromnetz wirft Verbraucher ab · Erzeugung und Prioritäten prüfen'
            : 'Stromnetz ohne Leistung · Brennstoff nachfüllen oder Verbraucher prüfen',
    )
    sound.warn()
  }
  function step() {
    const t = performance.now()
    const plateWasStored = world.guideComplete
    const completed = world.completedFollowUps.length
    const phasesDone = world.completedPhases.length
    const researchDone = world.researched.length
    const settlementDone = settlementComplete()
    const planetDone = planetaryComplete(world)
    const job = world.work.job
    const trip = world.trip
    world.step()
    if (trip && !world.trip && !tripHome(trip)) feedback('Erkundungsfahrt beendet · Kein freier Weg mehr')
    if (job && screen === 'inventory') {
      if (job !== world.work.job) inventory()
      else setText(el('job-time'), (job.ticks / 10).toFixed(1))
    }
    if (!planetDone && planetaryComplete(world)) {
      menu('complete', 'Planetarer Auftrag abgeschlossen',
        '<p>Du hast beide Siedlungen 20 Minuten vollständig versorgt und alle drei Regionen verbunden.</p>' +
        '<p>Deine Fabriken und Strecken bleiben im freien Spiel in Betrieb.</p>' + button('play', 'Weiterspielen'))
      void slot.save()
    } else if (!settlementDone && settlementComplete()) {
      menu('complete', 'Siedlungsauftrag abgeschlossen',
        '<p>Mindestens 100 Einwohner waren zehn Spielminuten vollständig versorgt.</p>' + button('play', 'Weiterspielen'))
      void slot.save()
    }
    if (world.completedFollowUps.length > completed) announceFollowUp()
    // Phase C can complete during play, when its stability test passes after the delivery.
    if (world.completedPhases.length > phasesDone) announcePhase()
    if (world.researched.length > researchDone) announceResearch()
    checkGrids()
    if (world.tick % 5 === 0 && world.guide.enabled && !tutorialHandoff && !plateWasStored) {
      const transfer = world.handoffs.find((h) => h.from.kind === 'miner' && h.item === 'iron_ore')
      if (transfer) {
        tutorialHandoff = names[transfer.item] + ' → ' + catalog[transfer.to.kind].label
        tutorialHandoffUntil = t + 6500
      }
    }
    if (!plateWasStored && world.guideComplete && world.guide.enabled) {
      guideCelebrationUntil = t + 8000
    }
    samples.tick(performance.now() - t)
    if (player.keys.has('KeyE')) current = target()
    const spill = current?.floor ? world.spills.get(flatIndex(world.spec, 0, current.x, current.z) ?? -1) : undefined
    const plant = world.foundations && current?.floor ? standAt(current.x, current.z, world.spec) : -1
    const mineral = current?.floor ? ore(world.spec, current.x, current.z) : null
    if (
      (!world.foundations || (!selected && !demolition && !wiring)) &&
      player.keys.has('KeyE') &&
      current?.floor &&
      current.range <= 4 &&
      (spill || mineral || (plant >= 0 && world.work.cuts[plant] <= world.tick))
    ) {
      const key = current.x + ',' + current.z
      if (key !== holdCell) hold = 0
      holdCell = key
      if (!spill && plant >= 0 && !hold) hands.gather()
      if (!spill && mineral && hold % blowTicks(world) === 0) hands.strike(key, current.point)
      const duration = mineral && !spill ? blows(world, mineral) * blowTicks(world) : 10
      if (++hold >= duration) {
        if (spill) {
          const r = world.clean(current.x, current.z, current.range),
            rest = world.spills.get(flatIndex(world.spec, 0, current.x, current.z) ?? -1)
          const s = rest ? spillOf(rest) : null
          feedback(
            s && (r === 'ok' || r === 'binder')
              ? 'Noch ' + litres(s.ml) + ' ' + fluidNames[s.main] + ' · ' + (Math.ceil(s.ml / 20000) - (world.inventory.limestone ?? 0)) + ' Kalkstein fehlen'
              : r === 'ok'
                ? 'Lache gereinigt'
                : why(r),
          )
        } else {
          if (plant >= 0) {
            const result = harvest(world, current.x, current.z, current.range)
            feedback(result === 'ok' ? '+8 Biomasse' : why(result))
            hold = 0
            return
          }
          const r = world.gather(current.x, current.z, current.range),
            mined = depositAt(world.spec, current.x, current.z)
          // V0.10 F04: letzter erfolgreicher Abbau nennt den Restbestand der Lagerstätte; ein leerer Standort nennt
          // die Abhilfe (why → errors.empty / errors.quota).
          feedback(
            r === 'ok'
              ? '+1 ' + names[ore(world.spec, current.x, current.z)!] + (mined ? ' · Lager ' + world.stock.remaining(mined.id) + ' übrig' : '')
              : why(r),
          )
        }
        hold = 0
      }
    } else hold = 0
  }
  async function repairGraphics() {
    repairing = true
    const repair = panel.querySelector<HTMLButtonElement>('[data-act="repair-graphics"]')!
    repair.disabled = true
    if (inSession && !(await slot.save())) {
      repairing = false
      repair.disabled = false
      return
    }
    feedback('Spielupdate wird geprüft. Danach startet WebGL 2 mit niedrigen Grafikeinstellungen.')
    persistSettings({ ...settings, ...profiles.Low, profile: 'Low', renderer: 'webgl2' })
    await restartWithSafeGraphics()
  }
  function changeRecipe(b: Building, recipe: Recipe, open = true): boolean {
    const quote = world.recipeChangeQuote(b, recipe)
    if (quote.result !== 'ok') {
      feedback(quote.result === 'space'
        ? 'Rezeptwechsel braucht ' + quote.shortage + ' weitere freie Plätze im Inventar.'
        : why(quote.result))
      return false
    }
    const returning = total(quote.refund) > 0
    const tanks = quote.toTanks ? fluidText(quote.toTanks) : ''
    if ((returning || tanks) && !confirm(
      'Auf „' + world.recipes[recipe].label + '“ umstellen? Ein laufender Auftrag wird beendet.' +
      (returning ? '\nIns Inventar · ' + describe(quote.refund) : '') +
      (tanks ? '\nIn Tanks · ' + tanks : ''),
    )) return false
    const result = world.setRecipe(b, recipe, returning)
    if (open) inspect(b)
    feedback(result === 'ok'
      ? 'Rezept übernommen' + (returning ? ' · Zurück im Inventar: ' + describe(quote.refund) : '') +
        (tanks ? ' · In Tanks: ' + tanks : '')
      : why(result))
    return result === 'ok'
  }
  panel.addEventListener('change', (e) => {
    const { id, value } = e.target as HTMLSelectElement
    if (id === 'world-profile') draft.profile = value as typeof draft.profile
    if (id !== 'world-size') return
    // A tested seed belongs to its size; a typed one stays.
    const seeds = (k: string) => (k === 'planet' ? planetSeeds : (MAP_SIZES.find((m) => m.id === k)?.seeds ?? [])).map(String)
    const tested = seeds(draft.size).includes(draft.seed)
    draft.size = value as typeof draft.size
    if (tested) draft.seed = seeds(value)[0]
    newWorldMenu('#world-size')
  })
  panel.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).id === 'world-seed') draft.seed = (e.target as HTMLInputElement).value
    if ((e.target as HTMLElement).id !== 'catalog-search') return
    catalogQuery = (e.target as HTMLInputElement).value
    renderCatalog()
  })
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).id === 'world-seed') {
      e.preventDefault()
      afterNote('Welt wird erzeugt …', startWorld)
      return
    }
    if (e.key !== 'Enter' || (e.target as HTMLElement).id !== 'catalog-search') return
    e.preventDefault()
    panel.querySelector<HTMLButtonElement>('#catalog-list [data-act^="select/"]')?.click()
  })
  // pointermove, not pointerover: scrolling the list under a resting mouse must not change the entry 1–0 assigns.
  panel.addEventListener('pointermove', (e) => {
    if (screen !== 'build') return
    hoverKind = entryKind(e.target as Element)
    if (hoverKind && hoverKind !== detailKind) renderDetail(hoverKind)
  })
  panel.addEventListener('focusin', (e) => {
    const k = screen === 'build' ? entryKind(e.target as Element) : null
    if (!k) return
    // The latest of pointer and keyboard decides which entry 1–0 assigns and the detail shows.
    hoverKind = k
    if (k !== detailKind) renderDetail(k)
  })
  panel.onclick = (e) => {
    if (e.timeStamp < busyUntil) return
    const action = (e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.act
    if (!action || (repairing && action !== 'export')) return
    sound.unlock()
    sound.tone('ui')
    const [verb, id] = action.split('/')
    if (screen === 'logistics' && verb.startsWith('grid-')) {
      gridAction(panel, world, verb.slice(5), Number(id))
      refreshLogistics()
      return
    }
    if (screen === 'logistics' && (verb === 'waypoint-go' || verb === 'waypoint-remove')) {
      const [p] = world.waypoints.splice(Number(id), 1)
      if (p && verb === 'waypoint-go') {
        world.waypoints.unshift(p)
        // V0.10 G03: Ansteuern in der Draufsicht — die Kamera springt zum gewählten Wegpunkt (Zellmitte in Metern);
        // in der Ich-Ansicht führt der HUD-Hinweis mit Richtung und Entfernung hin.
        if (overhead) overview.centre((p.x + 0.5) * world.spec.cellMeters, (p.z + 0.5) * world.spec.cellMeters)
      }
      if (p && verb === 'waypoint-remove') feedback(p.label + ' gelöscht')
      refreshLogistics()
      return
    }
    // V0.10 G05: Erkundungsfahrt starten (zum aktiven Wegpunkt) oder Rückkehr anordnen; der Wagen startet auf der
    // Spielerzelle und deckt unterwegs die Karte auf (G00). Fracht, Strecken und Fahrzeuge bleiben unberührt.
    if (screen === 'logistics' && verb === 'trip') {
      const cm = world.spec.cellMeters,
        from = { x: Math.floor(player.pose.x / cm), z: Math.floor(player.pose.z / cm) }
      if (id === 'go') {
        const wp = world.waypoints[0],
          r = wp ? startTrip(world, wp.x, wp.z, from) : 'missing'
        feedback(r === 'ok' ? 'Erkundungsfahrt gestartet · ' + wp!.label : why(r))
      } else if (id === 'back') feedback(returnTrip(world) === 'ok' ? 'Rückkehr angeordnet' : why('missing'))
      refreshLogistics()
      return
    }
    if (screen === 'logistics' && (verb === 'terminal-set' || verb === 'terminal-remove')) {
      const input = el('terminal-' + id) as HTMLInputElement
      const amount = verb === 'terminal-remove' ? null : input.valueAsNumber
      if (amount !== null && !input.reportValidity()) return
      const result = setRegionalOrder(world, Number(id), amount)
      const message = result === 'ok' ? (amount === null ? 'Infrastrukturmodul zurück im Inventar' : 'Zielbestand gespeichert')
        : result === 'cost' ? costHint(terminalCost) : why(result)
      el('terminal-message-' + id).textContent = message
      updateRegionalMenu(panel, world)
      return
    }
    if (verb === 'settlement-route' || verb === 'settlement-emergency') {
      const hub = world.buildings.get(inspected)
      const item = settlementGoods.find((good) => good === id)
      const s = hub && settlementAt(hub)
      if (!item || hub?.kind !== 'supply_hub' || !s) return
      if (verb === 'settlement-emergency') {
        feedback(emergencySupply(world, s, item))
        refreshHub(hub)
      } else {
        const route = Number((el('settlement-route-' + item) as HTMLSelectElement).value) || null
        const priority = Number((el('settlement-priority-' + item) as HTMLSelectElement).value)
        if (!assignSettlementRoute(world, s, item, route)) feedback('Lieferstrecke oder Förderweg prüfen')
        else {
          if (route !== null) setRoute(world, route, { priority }, true)
          hubMenu(hub)
          feedback('Lieferstrecke gespeichert')
        }
      }
      return
    }
    if (verb === 'repair-graphics') void repairGraphics()
    if (verb === 'new' && room()) afterNote('Welt wird erzeugt …', () => begin(newSession('industrial', newGameSpec(planetNote())), 'Neues Spiel'))
    if (verb === 'classic' && room()) begin(newSession('classic'), 'Klassik')
    if (verb === 'fixed-map' && room()) begin(newSession(draft.profile), 'Feste Karte')
    if (verb === 'new-world') newWorldMenu()
    if (verb === 'world-seed') {
      draft.seed = id
      newWorldMenu('[data-act="world-start"]')
    }
    if (verb === 'world-start') afterNote('Welt wird erzeugt …', startWorld)
    if (verb === 'world-back' || verb === 'planets-back') start()
    if (verb === 'planets') planetsMenu()
    if (verb === 'planet') location.href = 'planeten/' + id + '/index.html?planet=' + id
    if (verb === 'trace') {
      const b = world.buildings.get(inspected),
        box = panel.querySelector('#trace-result')
      if (b && box) box.innerHTML = traceView(b)
      panel.querySelector<HTMLElement>('#trace-result button, #trace-result')?.focus({ preventScroll: true })
      return
    }
    if (verb === 'show') pointTo(Number(id))
    if (verb === 'warn') showWarningGroup(Number(id))
    if (verb === 'play') void play()
    if (verb === 'continue') continueGame()
    if (verb === 'saves') return void savesMenu()
    if (verb === 'saves-back') return void (inSession ? pause() : loadMenu(slot.id ?? 0))
    if (verb === 'save-new') return saveNameMenu(null)
    if (verb.startsWith('save-')) {
      const save = saves.find((s) => s.id === Number(id))
      if (verb === 'save-named') return void nameSave(save ?? null, (el('save-name') as HTMLInputElement).value)
      if (save && verb === 'save-load') return void openSave(save)
      if (save && verb === 'save-rename') return saveNameMenu(save)
      if (save && verb === 'save-export') return void exportSave(save)
      if (save && verb === 'save-delete') return void removeSave(save)
    }
    if (verb === 'settings') {
      settingsFromStart = !inSession
      settingsMenu()
    }
    if (verb === 'settings-back') {
      if (settingsFromStart) start()
      else pause()
    }
    if (verb === 'restart')
      void (async () => {
        if (inSession && !(await slot.save())) return
        const u = new URL(location.href)
        u.searchParams.delete('renderer')
        u.searchParams.delete('graphics')
        location.replace(u.href)
      })()
    if (verb === 'import') importFile()
    if (verb === 'save') void slot.save()
    if (verb === 'export-unreadable' && slot.unreadable) {
      download(slot.unreadable, 'iron-frontier-unlesbarer-stand.json')
      feedback('Unlesbarer Stand exportiert. Stammt er aus einer neueren Version, lässt er sich dort importieren.')
    }
    if (verb === 'export') {
      const raw = encode(world, player.pose)
      try {
        decode(raw)
        download(raw)
        feedback('JSON-Export erstellt.')
      } catch (error) {
        // D-81 A: a file the import would reject is marked as a rescue copy, never as a normal save.
        download(raw, 'iron-frontier-RETTUNG-nicht-importierbar.json')
        feedback('Rettungsexport erstellt. Diese Datei lässt sich nicht importieren · ' + String(error).replace(/^Error: /, ''))
      }
    }
    if (verb === 'spawn') {
      player.restore()
      if (overhead) overview.enter(player.pose)
      void play()
    }
    if (verb === 'home')
      void slot.save().then((ok) => {
        if (ok || confirm('Speichern fehlgeschlagen. Trotzdem zum Hauptmenü zurückkehren?'))
          location.reload()
      })
    if (verb === 'curve') {
      left = !left
      buildMenu()
    }
    if (verb === 'statistics') statisticsMenu()
    if (verb === 'travel') requestTravel(id as Region)
    if (verb === 'stats-window') {
      statWindow = Number(id) as StatWindow
      statisticsMenu()
    }
    if (verb === 'stats-filter') {
      statKind = ((el('stats-kind') as HTMLSelectElement).value || undefined) as Kind | undefined
      statRegion = ((el('stats-region') as HTMLSelectElement).value || undefined) as Region | undefined
      statMaterial = ((el('stats-item') as HTMLSelectElement).value || undefined) as Material | undefined
      statisticsMenu()
    }
    if (verb === 'stats-plan') {
      const rate = Number((el('plan-rate') as HTMLInputElement).value)
      if (!Number.isFinite(rate) || rate < 0.1) feedback('Die Rate muss mindestens 0,1 pro Minute betragen.')
      else {
        planItem = (el('plan-item') as HTMLSelectElement).value as Material
        planRate = rate
        for (const m of Object.keys(alternatives(world.recipes)) as Material[])
          planChoice[m] = (el('plan-alt-' + m) as HTMLSelectElement).value as Recipe
        try {
          planResult = plan(planItem, planRate, planChoice, world.recipes, world.planning)
          statisticsMenu()
        } catch {
          feedback('Diese Rezeptwahl bildet einen Kreislauf. Wähle eine andere Rohstoffquelle.')
        }
      }
    }
    if (verb === 'detail-turn') {
      rotation = (rotation + 1) % 4
      renderDetail()
      panel.querySelector<HTMLElement>('[data-act="detail-turn"]')?.focus({ preventScroll: true })
      return
    }
    if (verb === 'chip') {
      catalogChip = id!
      renderCatalog()
      return
    }
    if (verb === 'fav') {
      const k = id as Kind
      settings.favorites = settings.favorites.includes(k) ? settings.favorites.filter((x) => x !== k) : [...settings.favorites, k]
      persistSettings(settings)
      renderCatalog()
      return
    }
    if (verb === 'slots-reset') {
      settings.quickSlots = defaultQuickSlots()
      persistSettings(settings)
      renderSlots()
      renderCatalog()
      feedback('Schnellwahl auf Standard zurückgesetzt')
      return
    }
    if (verb === 'build-tab') {
      buildTab = id === 'groups' ? 'groups' : 'catalog'
      buildMenu()
      return
    }
    if (verb === 'group-new') return startGroupCapture()
    if (verb === 'group-build') return pickGroup(Number(id))
    if (verb === 'group-rename') return groupNameMenu(Number(id))
    if (verb === 'group-export') return exportGroup(Number(id))
    if (verb === 'group-import') return importGroup()
    if (verb === 'group-save') return saveGroupName(id === 'new' ? null : Number(id), (el('group-name') as HTMLInputElement).value)
    if (verb === 'group-cancel') {
      pendingGroup = null
      buildTab = 'groups'
      buildMenu()
      return
    }
    if (verb === 'group-delete') {
      const g = groups[Number(id)]
      if (g && confirm('Baugruppe „' + g.name + '“ löschen?')) {
        storeGroups(groups.filter((_, i) => i !== Number(id)))
        buildMenu()
        feedback('Gelöscht · ' + g.name)
      }
      return
    }
    if (verb === 'select') {
      if (select(id as Kind)) void play()
    }
    if (verb === 'remove') {
      setDemolition(true)
      void play()
    }
    if (verb === 'select-line') {
      setDemolition(false)
      wiring = true
      wireStart = null
      feedback('Stromleitung · erstes Ende anklicken')
      void play()
    }
    if (verb === 'guide') {
      world.guide.enabled = !world.guide.enabled
      if (world.guide.enabled && world.guide.practice === 'exit') setDemolition(true)
      pause()
    }
    if (verb === 'skip') {
      world.toggleHints()
      station()
    }
    if (verb === 'accept-follow-up' && world.acceptFollowUp()) {
      station()
      feedback('Folgeauftrag angenommen')
      void slot.save(false)
    }
    if (verb === 'deliver-phase' && world.phase && items.includes(id as Item)) {
      const k = id as Item,
        title = world.phase.title,
        completed = world.completedPhases.length,
        n = world.deliverPhase(k, Number((el('qty-' + k) as HTMLInputElement).value))
      station()
      if (world.completedPhases.length > completed) {
        feedback(
          title + ' abgeschlossen' +
            (world.phase ? ' · ' + world.phase.title + ' beginnt' : ' · ' + afterPhases(world)),
        )
        if (!world.phase) finishGame()
      } else feedback(n ? n + ' × ' + names[k] + ' geliefert' : 'Keine lieferbare Menge')
      if (n) void slot.save(false)
    }
    if (verb === 'deliver-fuel' || (verb === 'deliver-polymer' && Object.hasOwn(polymerGoal, id))) {
      const fuel = verb === 'deliver-fuel'
      const field = el('qty-' + (fuel ? 'fuel' : id)) as HTMLInputElement
      if (!field) return
      const amount = field.valueAsNumber
      const n = fuel ? world.deliverFuel(Math.round(amount * 1000)) : world.deliverPolymer(id as Polymer, amount)
      if (n && world.chemistryComplete)
        menu('complete', 'Chemieauftrag abgeschlossen', '<p>' + chemistryProgress() + '</p>' +
          summary() + button('play', 'Weiterspielen'))
      else {
        station()
        feedback(n ? (fuel ? litres(n) + ' Brennstoff' : n + ' × ' + names[id as Polymer]) + ' geliefert' : 'Keine lieferbare Menge')
      }
      if (n) void slot.save(false)
    }
    if (verb === 'deliver-electronics' && Object.hasOwn(electronicsGoal, id)) {
      const k = id as keyof typeof electronicsGoal,
        n = world.deliverElectronics(k, Number((el('qty-' + k) as HTMLInputElement).value))
      if (n && world.electronicsComplete)
        menu('complete', 'Elektronikauftrag abgeschlossen', '<p>' + electronicsProgress() + '</p>' +
          summary() + button('play', 'Weiterspielen'))
      else {
        station()
        feedback(n ? n + ' × ' + names[k] + ' geliefert' : 'Keine lieferbare Menge')
      }
      if (n) void slot.save(false)
    }
    if (verb === 'deliver-energy' && Object.hasOwn(energyGoal, id)) {
      const k = id as keyof typeof energyGoal,
        n = world.deliverEnergy(k, Number((el('qty-' + k) as HTMLInputElement).value))
      if (n && world.energyComplete)
        menu('complete', 'Energieauftrag abgeschlossen', '<p>' + energyProgress() + '</p>' +
          summary() + button('play', 'Weiterspielen'))
      else {
        station()
        feedback(n ? n + ' × ' + names[k] + ' geliefert' : 'Keine lieferbare Menge')
      }
      if (n) void slot.save(false)
    }
    if (verb === 'valve' || verb === 'filter' || verb === 'drain') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r =
          verb === 'valve'
            ? world.setValve(b, id === 'open')
            : verb === 'filter'
              ? world.setFilter(b, id === 'none' ? null : (id as Fluid))
              : world.setDrain(b, id === 'on')
        inspect(b)
        feedback(r === 'ok' ? 'Eingestellt' : why(r))
      }
    }
    if (verb === 'power-toggle') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = world.setOff(b, id === 'off')
        inspect(b)
        feedback(r === 'ok' ? (id === 'off' ? 'Vom Netz genommen' : 'Wieder am Netz') : why(r))
      }
    }
    if (verb === 'grid-priority') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = world.setGridPriority(b, Number((el('grid-priority') as HTMLSelectElement).value))
        inspect(b)
        feedback(r === 'ok' ? 'Priorität übernommen' : why(r))
      }
    }
    if (verb === 'sensor-item' || verb === 'rule-sensor' || verb === 'route' || verb === 'rule') {
      const b = world.buildings.get(inspected)
      if (b) {
        let r: Result
        if (verb === 'sensor-item') {
          const item = (el('sensor-item') as HTMLSelectElement).value
          r = world.setSensorItem(b, item === 'all' ? null : (item as Item))
        } else if (verb === 'rule-sensor') r = world.setRule(b, { sensor: id === 'none' ? null : Number(id) })
        else if (verb === 'route') r = world.setRule(b, { route: Number(id) as Rule['route'] })
        else if (id === 'limits')
          r = world.setRule(b, {
            low: (el('rule-low') as HTMLInputElement).valueAsNumber,
            high: (el('rule-high') as HTMLInputElement).valueAsNumber,
            priority: (el('rule-priority') as HTMLInputElement).valueAsNumber,
          })
        else if (id === 'fill' || id === 'guard') r = world.setRule(b, { inverse: id === 'guard' })
        else r = world.setRule(b, { mode: id as Rule['mode'] })
        // A rejected entry stays in the fields so the player can correct it.
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? 'Regel übernommen' : why(r))
      }
    }
    if (verb === 'outlet') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = world.setOutlet(b, id === 'closed' ? null : (id as Outlet))
        inspect(b)
        feedback(r === 'ok' ? 'Lagerausgang geändert' : why(r))
      }
    }
    if (verb === 'depot') {
      const b = world.buildings.get(inspected)
      if (b) {
        const item = (el('depot-item') as HTMLSelectElement).value
        const r = world.setDepot(b, {
          item: item === 'all' ? null : (item as Item),
          reserve: (el('depot-reserve') as HTMLInputElement).valueAsNumber,
        })
        // A rejected entry stays in the field so the player can correct it.
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? 'Einstellungen übernommen' : why(r))
      }
    }
    if (verb === 'abort-order') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = abortOrder(world, Number(id))
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? 'Auftrag abgebrochen · Fracht kehrt zurück' : why(r))
      }
    }
    if (verb === 'route-add') {
      const b = world.buildings.get(inspected)
      if (b) {
        const item = (el('route-item') as HTMLSelectElement).value,
          rule = (el('route-rule') as HTMLSelectElement).value,
          seconds = (el('route-wait') as HTMLInputElement).valueAsNumber,
          every = (el('route-every') as HTMLInputElement).valueAsNumber
        // A rejected wait or interval stays in its field so the player can correct it.
        const r = addRoute(
          world,
          b.id,
          Number((el('route-destination') as HTMLSelectElement).value),
          item === 'all' ? null : (item as Item),
          rule === 'wait' ? seconds * 10 : null,
          rule === 'every' ? every * 10 : null,
        )
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? 'Strecke angelegt' : why(r))
      }
    }
    if (verb === 'route-vehicle') {
      const b = world.buildings.get(inspected),
        route = world.routes.find((x) => x.id === Number(id))
      if (b && route) {
        const rail = world.buildings.get(route.source)!.kind === 'rail_station',
          wagons = rail ? Number((el('wagons-' + route.id) as HTMLSelectElement).value) : 0,
          r = addVehicle(world, route.id, wagons)
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? (rail ? 'Zug zugewiesen' : 'LKW zugewiesen') : r === 'cost' ? costHint(vehicleCost(wagons, world.civilization)) : why(r))
      }
    }
    if (verb === 'route-lock') {
      const b = world.buildings.get(inspected),
        route = world.routes.find((x) => x.id === Number(id))
      if (b && route) {
        const locked = !route.locked,
          r = setRoute(world, route.id, { locked }, world.researched.includes('regional_dispatch'))
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? (locked ? 'Strecke gesperrt' : 'Strecke freigegeben') : why(r))
      }
    }
    if (verb === 'route-dispatch') {
      const b = world.buildings.get(inspected),
        route = world.routes.find((x) => x.id === Number(id))
      if (b && route) {
        // An empty field means no target; a rejected value stays in its field so the player can correct it.
        const target = (el('route-target-' + route.id) as HTMLInputElement).valueAsNumber,
          priority = Number((el('route-priority-' + route.id) as HTMLSelectElement).value),
          r = setRoute(world, route.id, { target: Number.isNaN(target) ? null : target, priority }, world.researched.includes('regional_dispatch'))
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? 'Soll und Priorität übernommen' : why(r))
      }
    }
    if (verb === 'route-remove') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = removeRoute(world, Number(id))
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? 'Strecke gelöscht' : why(r))
      }
    }
    if (verb === 'vehicle-remove') {
      const b = world.buildings.get(inspected),
        wagons = world.vehicles.find((v) => v.id === Number(id))?.wagons ?? 0
      if (b) {
        const r = removeVehicle(world, Number(id))
        if (r === 'ok') inspect(b)
        feedback(r === 'ok' ? (wagons ? 'Zug' : 'LKW') + ' abgezogen · Kosten im Inventar' : why(r))
      }
    }
    if (verb === 'deliver-follow-up' && world.followUp && products.includes(id as Product)) {
      const k = id as Product,
        completed = world.completedFollowUps.length,
        n = world.deliverFollowUp(k, Number((el('qty-' + k) as HTMLInputElement).value))
      station()
      if (world.completedFollowUps.length > completed) announceFollowUp()
      else {
        feedback(n ? n + ' × ' + names[k] + ' geliefert' : 'Keine lieferbare Menge')
        if (n) void slot.save(false)
      }
    }
    if (verb === 'deliver') {
      const k = id as Product,
        won = world.won,
        n = world.deliver(k, Number((el('qty-' + k) as HTMLInputElement).value))
      if (!won && world.won)
        menu(
          'won',
          'Auftrag erfüllt',
          '<p>60 Eisenplatten, 30 Eisenstangen und 60 Kupferdraht sind ausgeliefert.</p><h2>Produktion</h2><p>' +
            describe(world.produced) +
            '</p>' +
            button('play', 'Weiterspielen'),
        )
      else {
        station()
        feedback(n ? n + ' × ' + names[k] + ' geliefert' : 'Keine lieferbare Menge')
      }
    }
    if (verb === 'research' && Object.hasOwn(techs, id)) {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = world.startResearch(id as Tech, b.id)
        researchMenu(b)
        feedback(r === 'ok' ? 'Forschung gestartet · ' + techs[id as Tech].label : why(r))
      }
    }
    if (verb === 'recipe' || verb === 'withdraw') {
      const b = world.buildings.get(inspected)
      if (b && verb === 'recipe') changeRecipe(b, id as Recipe)
      if (b && verb === 'withdraw') {
        const r = world.withdraw(b)
        inspect(b)
        feedback(r === 'ok' ? 'Übernommen' : why(r))
      }
    }
    if (verb === 'take' || verb === 'put') {
      const b = world.buildings.get(inspected),
        n = Number(action.split('/')[2] ?? Infinity)
      if (b) {
        const r = verb === 'take' ? world.withdraw(b, id as Item, n) : world.stow(b, id as Item, n)
        inspect(b)
        feedback(r === 'ok' ? (verb === 'take' ? 'Übernommen · ' : 'Eingelagert · ') + names[id as Item] : why(r))
      }
    }
    if (verb === 'stow') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = world.stow(b)
        inspect(b)
        feedback(r === 'ok' ? 'Eingelagert' : why(r))
      }
    }
    if (verb === 'refuel') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = world.refuel(b)
        inspect(b)
        feedback(r === 'ok' ? (b.kind === 'coal_generator' ? 'Kohle nachgefüllt' : 'Biomasse nachgefüllt') : why(r))
      }
    }
    if (verb === 'reactor-restart') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = world.restartReactor(b)
        inspect(b)
        feedback(r === 'ok' ? 'Wiederanlauf eingeleitet' : why(r))
      }
    }
    if (world.foundations && screen === 'inventory') {
      if (verb === 'work' || verb === 'batch') {
        const r = startWork(world, id, verb === 'work' ? 1 : 10)
        inventory()
        if (r !== 'ok') feedback(why(r))
      }
      if (verb === 'cancel-work') {
        world.work.job = null
        inventory()
      }
      if (verb === 'discard' && items.includes(id as Item) && world.inventory[id as Item]) {
        add(world.inventory, { [id]: 1 }, -1)
        inventory()
      }
    }
    if (verb === 'craft' && !craftTimer && !world.foundations) {
      feedback('Werkbank arbeitet …')
      craftTimer = window.setTimeout(() => {
        craftTimer = 0
        if (screen === 'inventory' && document.hasFocus() && !document.hidden) {
          const r = world.craft(id as Recipe)
          inventory()
          feedback(
            r === 'ok' ? 'Hergestellt · ' + describe(world.recipes[id as Recipe].output) : why(r),
          )
        }
      }, 1000)
    }
  }
  panel.onchange = (e) => {
    const input = e.target as HTMLInputElement
    if (input.id === 'grid-a' || input.id === 'grid-b') refreshGridMenu(panel, world)
    if (!input.dataset.setting) return
    changeSetting(settings, input)
    applySettings()
    const ok = persistSettings(settings)
    settingsMenu()
    if (!ok) feedback('Einstellungen gelten für diese Sitzung. Der lokale Speicher ist gesperrt.')
  }
  document.addEventListener('pointerlockchange', () => {
    if (playing && document.pointerLockElement !== canvas) pause()
  })
  function blur() {
    if (screen === 'world') pause()
    clearTimeout(craftTimer)
    craftTimer = 0
  }
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return
    blur()
    slot.autosave()
  })
  window.addEventListener('keydown', (e) => {
    if (repairing) return
    if (e.code === 'Escape') {
      if (e.repeat || e.defaultPrevented || screen === 'start') return
      e.preventDefault()
      clip = null
      placing = null
      groupMode = false
      groupWarn = null
      if (lineStart !== null || areaStart !== null) {
        lineStart = null
        areaStart = null
        feedback('')
        refresh()
        return
      }
      if (screen === 'save-name') void savesMenu()
      else if (!inSession && screen === 'saves') void loadMenu(slot.id ?? 0)
      else if (!inSession || screen === 'new-world') start()
      else if (screen === 'world' || screen === 'settings' || screen === 'saves') pause()
      else escapeMenu = menuVersion // resume on release: the browser's own Esc handling would drop a lock taken on keydown
      return
    }
    if (screen === 'build' && /^Digit[0-9]$/.test(e.code) && !(e.target instanceof HTMLInputElement)) {
      const k = hoverKind ?? entryKind(document.activeElement)
      if (k) assignSlot(k, (Number(e.code.slice(-1)) + 9) % 10)
      return
    }
    if (!playing) return
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault()
    player.keys.add(e.code)
    if (e.repeat) return
    if (e.code === 'KeyV') {
      toggleView()
      return
    }
    if (e.code === 'Space' && !overhead) player.jump()
    if (e.code === 'Tab') inventory()
    if (e.code === 'KeyE') {
      const h = target(),
        b = h?.id ? world.buildings.get(h.id) : null
      if (h && h.range <= 4) {
        if (b) inspect(b)
        else if (h.station) station()
      }
    }
    // V0.10 G02: lokale Probe — G auf einer Lagerstättenzelle in Reichweite (4 m). Nichts wird abgebucht;
    // erst danach gelten Konzentration und Tiefe als bekannt (G00: beprobt).
    if (e.code === 'KeyG' && !overhead) {
      const h = target()
      if (h?.floor) {
        const r = world.sample(h.x, h.z, h.range),
          d = r === 'ok' ? depositAt(world.spec, h.x, h.z) : null
        feedback(d ? 'Probe genommen · ' + names[d.item] + ' · Konzentration ' + d.conc + ' % · Tiefe ' + d.depth + ' m' : why(r))
        refresh()
      }
    }
    // The search field takes focus in this keydown; preventDefault keeps the B from being typed into it.
    if (e.code === 'KeyB') {
      e.preventDefault()
      buildMenu()
    }
    if (e.code === 'KeyP') statisticsMenu()
    if (e.code === 'KeyM') logisticsMenu()
    if (e.code === 'KeyR') rotation = (rotation + 1) % 4
    if (e.code === 'KeyC') left = !left
    // D-73: H hides decks and storey 1 in the overview.
    if (e.code === 'KeyH' && overhead) {
      factory.upperHidden = !factory.upperHidden
      feedback(factory.upperHidden ? 'Geschoss 1 ausgeblendet · H einblenden' : 'Geschoss 1 eingeblendet')
    }
    if (e.code === 'KeyF') {
      setDemolition(!demolition)
      refresh()
    }
    if (e.code === 'KeyQ') pipette(e.shiftKey)
    if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      undoBuilding()
    }
    if (/^Digit[0-9]$/.test(e.code)) {
      const slot = (Number(e.code.slice(-1)) + 9) % 10,
        k = settings.quickSlots[slot]
      if (k) select(k)
      else feedback('Schnellwahl ' + ((slot + 1) % 10) + ' ist frei · Im Baukatalog (B) belegen')
    }
  })
  window.addEventListener('keyup', (e) => {
    player.keys.delete(e.code)
    if (e.code === 'KeyE') hold = 0
    if (e.code === 'Escape' && escapeMenu === menuVersion) {
      escapeMenu = -1
      void play(true)
    }
  })
  document.addEventListener('mousemove', (e) => {
    if (!playing || document.pointerLockElement !== canvas) return
    if (mouseDragging && !(e.buttons & 4)) {
      mouseDragging = false
      player.endDrag()
    }
    if (mouseDragging) {
      if (overhead) overview.drag(e.movementX, e.movementY, Math.min(canvas.clientWidth, canvas.clientHeight))
      else player.drag(e.movementX, e.movementY)
      return
    }
    if (overhead) {
      cursor.x = Math.min(1, Math.max(0, cursor.x + e.movementX / canvas.clientWidth))
      cursor.y = Math.min(1, Math.max(0, cursor.y + e.movementY / canvas.clientHeight))
      updateCursor()
    } else player.look(e.movementX, e.movementY)
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!playing || document.pointerLockElement !== canvas || e.deltaY === 0) return
      e.preventDefault()
      const now = performance.now()
      if (now < nextZoom) return
      nextZoom = now + 90
      const changed = overhead ? overview.zoom(e.deltaY) : player.zoom(e.deltaY)
      if (changed) showZoom(now)
      else if ((overhead && e.deltaY < 0) || (!overhead && e.deltaY > 0)) toggleView(true)
    },
    { passive: false },
  )
  canvas.onclick = () => {
    if (!playing && screen === 'world') void play()
  }
  canvas.onmousedown = (e) => {
    if (!playing || document.pointerLockElement !== canvas) return
    if (e.button === 1) {
      e.preventDefault()
      mouseDragging = true
      return
    }
    if (e.button === 2) {
      if (lineStart !== null || areaStart !== null) {
        lineStart = null
        areaStart = null
        feedback('')
        refresh()
        return
      }
      setDemolition(false)
      feedback('')
      refresh()
      return
    }
    if (e.button !== 0) return
    const h = target()
    if (wiring) {
      if (!h?.id) feedback('Gebäude anvisieren')
      else if (wireStart === null) {
        wireStart = h.id
        sound.tool('reel')
        feedback('Leitung ab ' + buildingName(world.buildings.get(h.id)!.kind) + ' · zweites Ende anklicken')
      } else {
        const start = wireStart
        wireStart = null
        if (h.id === start) feedback('Leitung abgebrochen')
        else if (world.linkable(start, h.id) === 'linked') {
          const r = world.disconnect(start, h.id, h.range)
          if (r === 'ok') sound.tool('release')
          feedback(r === 'ok' ? 'Leitung getrennt · ' + world.wireCost(start, h.id) + ' × Kupferdraht zurück' : why(r))
        } else {
          const end = [start, h.id].find((id) => world.buildings.get(id)!.kind !== 'power_pole')
          world.power()
          const wireless = !world.foundations && end !== undefined && (world.grid(world.buildings.get(end)!)?.generators.some((g) => g.kind === 'generator') ?? false)
          const r = world.connect(start, h.id, h.range)
          if (r === 'ok') sound.tool('lock')
          feedback(
            r === 'ok'
              ? 'Leitung verlegt' +
                (wireless ? ' · ' + catalog[world.buildings.get(end!)!.kind].label + ' wechselt von Funk ins Netz' : '')
              : r === 'cost'
                ? costHint({ copper_wire: world.wireCost(start, h.id) }, [world.buildings.get(start)!, world.buildings.get(h.id)!])
                : r === 'wired' && world.foundations ? 'Alle Anschlüsse belegt' : why(r),
          )
        }
      }
      factory.sync(world, overhead ? overview.camera : content.camera)
      refresh()
      return
    }
    if (!h) {
      feedback(errors.range)
      return
    }
    if (h.blocked && (demolition || selected || placing || groupMode)) {
      feedback('Sicht versperrt')
      return
    }
    // 0.9.6-C: a press on a valid cell of a line kind starts a line; the build waits for the release.
    if (!demolition && selected && lineKinds.includes(selected) && h.floor && world.checkLine([placement(h)], { px: player.pose.x, pz: player.pose.z })[0] === 'ok') {
      lineStart = { x: h.x, z: h.z, storey: h.storey }
      refresh()
      return
    }
    // 0.9.6-D: the release decides between a plain click and an area.
    if (demolition || groupMode) {
      areaStart = h
      refresh()
      return
    }
    // 0.9.6-E: a placed group is built by a click on its anchor cell.
    if (placing) {
      placeGroupAt(h)
      factory.sync(world, overhead ? overview.camera : content.camera)
      refresh()
      return
    }
    if (selected) buildAt(h)
    factory.sync(world, overhead ? overview.camera : content.camera)
    refresh()
  }
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0 && lineStart !== null) finishLine()
    if (e.button === 0 && areaStart !== null) finishArea()
    if (e.button !== 1) return
    mouseDragging = false
    player.endDrag()
  })
  function graphicsFailed(message: string) {
    if (graphicsError) return
    graphicsError = message
    engine.stopRenderLoop()
    if (inSession) pause()
    else start()
    feedback(message)
  }
  engine.onContextLostObservable.add(() =>
    graphicsFailed('Grafikkontext verloren. Mit „Grafikstart reparieren“ neu starten.'),
  )
  window.addEventListener('resize', () => {
    engine.resize()
    overview.resize()
  })
  function frame() {
    const now = performance.now(),
      dt = now - last
    last = now
    applyTravel()
    const before = player.pose
    // The first picture of a planet takes some seconds; nothing runs until it is there.
    const waiting = planet.state !== 'ready' && world.spec.generator === 'planet'
    setText(planetWait, !waiting || !playing ? ''
      : planet.state === 'failed' ? 'Der Planet kann nicht gezeigt werden. ' + planetNote() + ' Dein Spielstand ist sicher. Esc öffnet das Menü.'
      : 'Der Planet wird aufgebaut … Bei den ersten Starts dauert das bis zu einer Minute.')
    if (playing && !waiting) {
      samples.frame(dt)
      if (overhead) overview.move(dt, player.keys)
      else player.move(dt)
      // V0.10 G00: die Spielerposition deckt auf — nie die Übersichtskamera (overview.move bewegt nur die Kamera).
      world.exploration.reveal(player.pose.x, player.pose.z)
      hudTime += dt
      if (hudTime >= 125 || lineStart !== null || areaStart !== null) {
        hudTime = 0
        refresh()
      }
      clock.advance(dt, step)
      slot.ran(dt)
    } else if (((screen === 'inventory' && world.work.job) || screen === 'statistics' || screen === 'logistics' || (screen === 'machine' &&
      (isDepot(world.buildings.get(inspected)?.kind ?? '') || world.buildings.get(inspected)?.kind === 'supply_hub'))) && document.hasFocus()) {
      // Menus pause the factory; statistics, logistics and the depot inspector keep it running so rates and vehicles move (D-30, D-49, D-51).
      clock.advance(dt, step)
      slot.ran(dt)
    }
    if (screen === 'statistics' && now - statsLiveAt >= 1000) {
      statsLiveAt = now
      refreshStatistics()
    }
    if (screen === 'machine' && now - statsLiveAt >= 1000) {
      const building = world.buildings.get(inspected)
      if (building?.kind === 'supply_hub') {
        statsLiveAt = now
        refreshHub(building)
      }
    }
    if (!document.hidden && (playing || now - lastMenuFrame >= 500)) {
      // 0.9.7-B (D-72): the field workshop decor shows in Foundations sessions only.
      // It stands on a buildable cell and steps aside while a building occupies that cell.
      const bench = workshopTile(world.spec)
      factory.setWorkshopStage(inSession && world.foundations && bench && !world.at(bench.x, bench.z) ? world.work.stage : -1, world.spec, world.tick + clock.remainder / 100)
      // V0.10 H02: legacy scenery off and the station on its own cell in a new world.
      const previousValley = content.valleyActive
      content.useSpec(world.spec)
      if (previousValley !== content.valleyActive) shownPhase = -1
      const round = planet.use(world.spec)
      if (document.body.dataset.planet !== (round ? planet.state : 'off')) {
        document.body.dataset.planet = round ? planet.state : 'off'
        shownPhase = -1
      }
      // 0.9.9-D (D-74): houses around each supply hub grow with the settlement's stage.
      settlementDecor.update(inSession ? world : null)
      deckRails.update(inSession ? world : null, overhead && factory.upperHidden)
      if (inSession) {
        const camera = overhead ? overview.camera : content.camera
        // D-79 B: the light follows the game tick, so a paused game keeps its moment of the day.
        const phase = settings.daytime === 'cycle' ? dayPhase(world.tick + clock.remainder / 100) : 0.5
        if (round) {
          const light = planet.update(world.spec, camera.position, world.tick, settings.daytime === 'cycle' ? phase : null, dt, { revision: world.revision, cells: world.cells })
          if (light) {
            anim.night = light.night
            document.body.dataset.night = light.night.toFixed(2)
          }
        } else if (phase !== shownPhase) {
          shownPhase = phase
          const light = daylight(phase)
          applyDaylight(scene, content, light)
          anim.night = light.night
          document.body.dataset.night = light.night.toFixed(2)
        }
        if (!round && (groundOf !== world || groundRevision !== world.revision) && now - groundAt >= 1000) {
          groundOf = world
          groundRevision = world.revision
          groundAt = now
          const areas = workedAreas(world.buildings.values())
          if (content.valleyActive ? content.valley?.paint(world.spec, areas) : updateWorkedGround(scene, areas))
            document.body.dataset.worked = String(world.revision)
        }
        factory.sync(world, camera)
        if (valley && document.body.dataset.pilotMiner !== factory.pilotMinerStatus)
          document.body.dataset.pilotMiner = factory.pilotMinerStatus
        anim.draw(world, camera, clock.remainder / 100, factory)
        // 0.9.7-B: read-only count for the e2e checks.
        if (document.body.dataset.symbols !== String(anim.symbolCount)) document.body.dataset.symbols = String(anim.symbolCount)
        factory.moveTrucks(world, clock.remainder / 100)
      }
      // V0.10 G01: Kartennebel nur in der Draufsicht und nur für neue Welten (Bestand: alte Übersicht); sichtbare
      // Erzfelder nur für bekannte Lagerstätten (G00). Beides hängt allein am Kenntnisstand der Welt.
      // V0.10 G03: die Draufsicht übernimmt Maße und Zoomstufen der geladenen Welt (auch rechteckige Karten).
      if (inSession) overview.useSpec(world.spec)
      const fogShown = overview.updateFog(inSession ? world : null, inSession && overhead)
      if (document.body.dataset.fog !== String(fogShown)) document.body.dataset.fog = String(fogShown)
      if (treeWorld !== world) { treeWorld = world; treeSerial += 1e9 }
      const occupied = { revision: treeSerial + world.revision, at: (x: number, z: number) => Boolean(world.at(x, z)) }
      const oreCells = content.ore.update(inSession ? world.exploration : null, occupied, (overhead ? overview.camera : content.camera).position)
      if (document.body.dataset.oreCells !== String(oreCells)) document.body.dataset.oreCells = String(oreCells)
      // Paketprüfung G: bekannte Lagerstätten ändern sich nur mit neu aufgedeckten Zellen — nicht jedes Bild neu suchen.
      if (knownFor?.source !== world.exploration || knownFor.revealed !== world.exploration.revealedCount) {
        knownFor = { source: world.exploration, revealed: world.exploration.revealedCount }
        document.body.dataset.revealed = String(world.exploration.revealedCount)
        document.body.dataset.knownDeposits = world.exploration.knownDeposits().map((d) => d.id).join(',')
      }
      // V0.10 G03: Kameramittelpunkt der Draufsicht (Meter, gerundet) für den Nachweis „Ansteuern“.
      const viewAt = overhead ? Math.round(overview.camera.position.x) + ',' + Math.round(overview.camera.position.z) : ''
      if (document.body.dataset.overviewAt !== viewAt) document.body.dataset.overviewAt = viewAt
      // V0.10 G05: laufende Erkundungsfahrt (Phase:Stand/Gesamt) für Anzeige und Browserbeleg.
      const tripInfo = world.trip ? world.trip.phase + ':' + world.trip.at + '/' + (world.trip.path.length - 1) : ''
      if (document.body.dataset.trip !== tripInfo) document.body.dataset.trip = tripInfo
      // V0.10 B04: der Niederwald hängt an der Abschnittslebensdauer; Ernte und Nachwachsen liest er nur aus der Simulation.
      const near = (x: number, z: number) => {
        const way = wayTo(world.spec, player.pose, { x: x * 4, z: z * 4 })
        return Math.hypot(way.dx, way.dz) < 120
      }
      plants.update(inSession ? world : null, { includes: (x, z) => inSession && (round ? near(x, z) : content.sections.includes(world.spec, x, z)) })
      if (document.body.dataset.coppiceBuilt !== String(plants.built)) document.body.dataset.coppiceBuilt = String(plants.built)
      if (document.body.dataset.coppiceDisposed !== String(plants.disposed)) document.body.dataset.coppiceDisposed = String(plants.disposed)
      if (document.body.dataset.coppiceActive !== String(plants.active())) document.body.dataset.coppiceActive = String(plants.active())
      hands.update(dt, {
        lowerAtRest: content.valleyActive,
        active: playing && !overhead && !document.hidden,
        tool: wiring ? 'cable' : selected || demolition || (world.foundations && current?.floor && standAt(current.x, current.z, world.spec) >= 0) ? 'hands' : 'mining',
        drill: tool(world) === 'Handbohrer',
        walkSpeed: player.grounded && dt > 0 ? Math.hypot(player.pose.x - before.x, player.pose.z - before.z) * 1000 / dt : 0,
        target: current?.floor && current.range <= 4 && player.keys.has('KeyE') && ore(world.spec, current.x, current.z)
          ? current.x + ',' + current.z : null,
      })
      // V0.10 B03/B04: Boden und Vegetation folgen der Kamera, die gezeichnet wird. Die Zähler stammen aus echten
      // Mesh-Erzeugungen und -Freigaben (GroundSections/VegetationLod), nicht aus Sichtbarkeitsflags.
      const view = overhead ? overview.camera : content.camera
      // V0.10 B06: Testumgebung — mit ?sections=reference bleibt jeder Abschnitt geladen (Vergleich ohne Ausladen).
      if (round) {
        // The planet draws its own ground, water and plants.
        content.sections.clear()
        content.water.clear()
        content.valley?.hide()
        content.nature.clear()
        content.solidRocks.update(world.spec, view, overhead)
      } else {
        if (referenceSections) content.sections.updateAll(world.spec)
        else content.sections.update(world.spec, view)
        // V0.10 D02: Ufer und Wasserflächen des neuen Geländes folgen derselben Sicht wie der Boden.
        content.water.update(world.spec, view)
        // V0.10 E01: die Vegetation des neuen Geländes folgt dem Biom und derselben Sicht.
        if (content.valley) content.valley.update(world.spec, view, occupied, overhead)
        else content.nature.update(world.spec, view, undefined, occupied)
        content.solidRocks.update(world.spec, view, overhead, world.tick + clock.remainder / 100, anim.night)
      }
      // Protokoll der Biomvegetation (erzeugte Meshes) für Tests.
      if (document.body.dataset.natureTrees !== String(content.nature.created)) document.body.dataset.natureTrees = String(content.nature.created)
      const groundActive = content.sections.activeKeys.join(','),
        ground = content.sections.stats()
      if (document.body.dataset.sections !== groundActive) document.body.dataset.sections = groundActive
      if (document.body.dataset.sectionsActive !== String(ground.active.length)) document.body.dataset.sectionsActive = String(ground.active.length)
      if (document.body.dataset.sectionsCreated !== String(ground.created)) document.body.dataset.sectionsCreated = String(ground.created)
      if (document.body.dataset.sectionsDisposed !== String(ground.disposed)) document.body.dataset.sectionsDisposed = String(ground.disposed)
      // 0.9.7-C2 (D-72): the vegetation chunks follow the camera that is drawn.
      content.vegetation.update(view)
      // V0.10 B04: Protokoll der Vegetation (gebaute und entsorgte Abschnitte, sichtbare Instanzen) für Tests und B09.
      if (document.body.dataset.vegetationBuilt !== String(content.vegetation.built)) document.body.dataset.vegetationBuilt = String(content.vegetation.built)
      if (document.body.dataset.vegetationDisposed !== String(content.vegetation.disposed)) document.body.dataset.vegetationDisposed = String(content.vegetation.disposed)
      if (document.body.dataset.vegetationActive !== String(content.vegetation.activeInstances('grass'))) document.body.dataset.vegetationActive = String(content.vegetation.activeInstances('grass'))
      bendScene(scene, sphereOf(world.spec), view.position)
      scene.render()
      lastMenuFrame = now
    }
  }
  engine.runRenderLoop(() => {
    try {
      frame()
    } catch (error) {
      console.error(error)
      graphicsFailed('Die 3D-Ansicht konnte nicht gezeichnet werden. Mit „Grafikstart reparieren“ neu starten.')
    }
  })
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) {
        hands.dispose()
        // V0.10 B03: Abschnitts-Meshes und gemeinsame Bodenressourcen (Lease) freigeben.
        content.dispose()
        sound.dispose()
        engine.dispose()
      }
    },
    { once: true },
  )
  // Saves on a planet can only be read once its ground is there.
  await planets
  await loadMenu()
}
