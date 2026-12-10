import { openScene, type Renderer } from '../rendering/engine'
import { landscape, Vector3 } from '../rendering/landscape'
import { AnimatedFactory } from '../rendering/animated'
import { Sound } from '../audio/sound'
import { readSettings, persistSettings } from './settings'
import { settingsPanel, changeSetting } from '../ui/settings'
import { Samples, percentile } from '../core/metrics'
import { gpuName, measure } from './measurement'
import { FactoryView } from '../rendering/factory'
import { Controller } from '../player/controller'
import { TickClock } from '../core/clock'
import { decode, encode, MAX_BYTES } from '../persistence/schema'
import { readSlot, writeSlot, download } from '../persistence/repository'
import { offlineStatus } from './offline'
import { ore } from '../core/terrain'
import { errors, type Aim, type Placement, type Building } from '../simulation/world'
import { SessionWorld, tutorial } from '../simulation/objectives'
import { goal, products, type Product } from '../data/catalog'
import {
  catalog,
  kinds,
  items,
  names,
  recipes,
  describe,
  total,
  affords,
  type Kind,
  type Recipe,
} from '../data/catalog'
function button(action: string, label: string, disabled = false) {
  return (
    '<button data-act="' + action + '" ' + (disabled ? 'disabled' : '') + '>' + label + '</button>'
  )
}
function setText(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value
}
export async function game() {
  const panel = document.querySelector<HTMLElement>('#panel')!,
    hud = document.querySelector<HTMLElement>('#hud')!
  const param = new URLSearchParams(location.search).get('renderer')
  const settings = readSettings(),
    sound = new Sound(),
    samples = new Samples()
  const mode: Renderer = param === 'webgl2' || param === 'webgpu' ? param : settings.renderer
  const {
    engine,
    scene,
    content: assets,
    canvas,
    backend,
  } = await openScene(document.querySelector('canvas')!, mode, (s) => {
    const land = landscape(s)
    return { land, factory: new FactoryView(s, land), anim: new AnimatedFactory(s) }
  })
  const { land: content, factory, anim } = assets
  const bench = new URLSearchParams(location.search).get('benchmark')
  if (bench === '300' || bench === '1000') {
    measure(bench === '300' ? 300 : 1000, engine, scene, content, panel, backend, factory, anim)
    return
  }
  let world = new SessionWorld()
  const player = new Controller(content.camera, content.decor, (x, z) => Boolean(world.at(x, z))),
    clock = new TickClock()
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
  type Hit = Aim & { id?: number; station?: boolean; floor: boolean }
  let current: Hit | null = null
  let inspected = 0
  let lastMenuFrame = -Infinity
  let settingsFromStart = true,
    inSession = false,
    offlineLabel = ''
  offlineStatus((label) => {
    offlineLabel = label
    const output = document.getElementById('offline')
    if (output) output.textContent = label
  })
  function applySettings() {
    engine.setHardwareScalingLevel(1 / settings.scale)
    content.camera.maxZ = settings.distance
    scene.shadowsEnabled = settings.shadows > 0
    if (settings.shadows && content.shadow.mapSize !== settings.shadows)
      content.shadow.mapSize = settings.shadows
    player.sensitivity = settings.sensitivity
    sound.mute = settings.mute
    sound.volume = settings.volume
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
  }
  let saved: string | null = null,
    damaged = false,
    activeMs = 0,
    saving = false
  async function save() {
    try {
      const raw = encode(world, player.pose)
      await writeSlot(raw)
      saved = raw
      feedback('Spielstand lokal gespeichert.')
      return true
    } catch {
      feedback('Speichern fehlgeschlagen. Speicher gesperrt oder voll. JSON-Export ist verfügbar.')
      return false
    }
  }
  async function loadMenu() {
    try {
      const slot = await readSlot()
      saved = slot.raw
      damaged = slot.damaged
      start()
      if (slot.backup)
        feedback('Hauptslot beschädigt. Fortsetzen lädt die letzte gültige Sicherung.')
      else if (damaged) feedback('Die vorhandenen Spielstände sind beschädigt.')
    } catch {
      start()
      feedback('Lokaler Speicher ist gesperrt. Ein neues Spiel und JSON-Export sind verfügbar.')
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
        if (file.size > MAX_BYTES) throw Error('Datei größer als 5 MiB.')
        const raw = await file.text()
        decode(raw)
        if (!confirm('Geprüften Spielstand als Hauptspielstand übernehmen?')) return
        await writeSlot(raw)
        saved = raw
        start()
        feedback('Import abgeschlossen. Mit Fortsetzen starten.')
      } catch (error) {
        feedback('Import fehlgeschlagen · ' + String(error))
      }
    }
    input.click()
  }
  function station() {
    const list = world.checklist()
    menu(
      'station',
      'Versorgungsstation',
      '<h2>Lieferauftrag</h2>' +
        products
          .map((k) => {
            const available = world.available(k),
              rest = goal[k] - (world.delivered[k] ?? 0),
              n = Math.min(available, rest)
            return (
              '<div class="order"><strong>' +
              names[k] +
              '　' +
              (world.delivered[k] ?? 0) +
              ' / ' +
              goal[k] +
              '</strong><label>Menge <input type="number" id="qty-' +
              k +
              '" min="1" max="' +
              n +
              '" value="' +
              n +
              '"></label>' +
              button('deliver/' + k, 'Liefern', !n) +
              '</div>'
            )
          })
          .join('') +
        '<h2>Schichtbuch</h2><ol>' +
        tutorial.map((t, i) => '<li>' + (list[i] ? '✓ ' : '') + t + '</li>').join('') +
        '</ol>' +
        button('skip', world.flags.skip ? 'Hinweise einblenden' : 'Hinweise ausblenden') +
        button('play', 'Zurück ins Spiel'),
    )
  }
  hud.innerHTML =
    '<div class="reticle">+</div><aside><b id="mission">Iron Frontier</b><small id="diag"></small></aside><footer><div id="hint"></div><div id="notice"></div><div class="slots">' +
    kinds
      .map(
        (k, i) =>
          '<span data-kind="' + k + '"><b>' + (i + 1) + '</b>' + catalog[k].label + '</span>',
      )
      .join('') +
    '</div></footer>'
  const el = (id: string) => document.getElementById(id)!
  function feedback(value: string) {
    const out = panel.querySelector('.feedback')
    if (out) out.textContent = value
    setText(el('notice'), value)
  }
  function menu(id: string, title: string, body: string) {
    playing = false
    player.reset()
    clock.reset()
    hold = 0
    screen = id
    factory.preview(null)
    clearTimeout(craftTimer)
    craftTimer = 0
    if (document.pointerLockElement) document.exitPointerLock()
    hud.hidden = true
    panel.hidden = false
    panel.dataset.screen = id
    lastMenuFrame = -Infinity
    sound.ambient(0)
    panel.innerHTML =
      '<section><h1>' + title + '</h1>' + body + '<p class="feedback" role="status"></p></section>'
    panel.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }
  function start() {
    content.camera.position.set(109, 5.8, 146)
    content.camera.setTarget(new Vector3(99, 1.7, 130))
    factory.sync(vista)
    menu(
      'start',
      'Iron Frontier',
      '<p class="intro">Baue eine Fabrik im Grenzland. Liefere Platten, Stangen und Draht an die Versorgungsstation.</p><div class="start-actions">' +
        button('new', 'Neues Spiel') +
        button('continue', 'Fortsetzen', !saved) +
        button('import', 'Spielstand importieren') +
        button('settings', 'Einstellungen') +
        '</div><small>Desktop · Version 0.1　<span id="offline">' +
        offlineLabel +
        '</span></small>',
    )
  }
  function pause() {
    menu(
      'pause',
      'Pause',
      button('play', 'Fortsetzen') +
        button('save', 'Speichern') +
        button('export', 'JSON exportieren') +
        button('settings', 'Einstellungen') +
        button('spawn', 'Zur Startzone') +
        button('home', 'Hauptmenü'),
    )
  }
  function inventory() {
    menu(
      'inventory',
      'Inventar',
      '<p>' +
        total(world.inventory) +
        ' / 500 Stück</p><dl>' +
        items
          .map(
            (k) => '<div><dt>' + names[k] + '</dt><dd>' + (world.inventory[k] ?? 0) + '</dd></div>',
          )
          .join('') +
        '</dl><h2>Werkbank</h2>' +
        Object.entries(recipes)
          .map(([id, r]) =>
            button(
              'craft/' + id,
              r.label + ' · ' + describe(r.input) + ' → ' + describe(r.output),
              !affords(world.inventory, r.input),
            ),
          )
          .join('') +
        button('play', 'Zurück ins Spiel'),
    )
  }
  function buildMenu() {
    menu(
      'build',
      'Baukatalog',
      '<div class="catalog">' +
        kinds
          .map((k, i) =>
            button(
              'select/' + k,
              '<strong>' +
                (i + 1) +
                '　' +
                catalog[k].label +
                '</strong><small>' +
                describe(catalog[k].cost) +
                '</small>',
            ),
          )
          .join('') +
        '</div>' +
        button('curve', 'Kurve nach ' + (left ? 'links' : 'rechts')) +
        button('play', 'Zurück ins Spiel'),
    )
  }
  async function play() {
    try {
      await canvas.requestPointerLock()
      if (document.pointerLockElement !== canvas) throw Error()
      panel.hidden = true
      hud.hidden = false
      playing = true
      screen = 'world'
      last = performance.now()
      canvas.focus()
    } catch {
      feedback(
        'Maussteuerung nicht freigegeben. Zum Spielen muss der Browser die Maus im Spielfeld erfassen dürfen.',
      )
    }
  }
  function select(k: Kind) {
    selected = k
    demolition = false
    feedback(catalog[k].label + ' · ' + describe(catalog[k].cost))
  }
  function inspect(b: Building) {
    inspected = b.id
    world.power()
    const r = world.process(b),
      g = b.kind === 'generator' ? b.id : world.source.get(b.id)
    const recipesFor = Object.entries(recipes).filter(([, v]) => v.machine === b.kind)
    menu(
      'machine',
      catalog[b.kind].label,
      '<p>' +
        world.status(b) +
        ' · ' +
        (g ? 'Generator ' + g + ' · ' + world.loads.get(g) + ' / 40 MW' : 'Keine Versorgungszone') +
        '</p>' +
        '<dl><div><dt>Eingang</dt><dd>' +
        describe(b.input) +
        '</dd></div><div><dt>Ausgang</dt><dd>' +
        describe(b.output) +
        '</dd></div></dl>' +
        (r
          ? '<p>' +
            describe(r.output) +
            ' · Zyklus ' +
            (b.job ? r.ticks - b.job.remaining : 0) +
            ' / ' +
            r.ticks +
            ' Ticks · ' +
            world.rate(b) +
            ' / ' +
            (600 * total(r.output)) / r.ticks +
            ' Stück/min</p>'
          : '') +
        recipesFor
          .map(([id, v]) => button('recipe/' + id, (id === b.recipe ? '✓ ' : '') + v.label))
          .join('') +
        button('withdraw', 'Waren entnehmen', !total(b.input) && !total(b.output)) +
        button('play', 'Zurück ins Spiel'),
    )
  }
  function target(): Hit | null {
    const pick = scene.pickWithRay(
      content.camera.getForwardRay(12),
      (m) => m.isEnabled() && m.isVisible && m.isPickable,
    )
    if (!pick?.hit || !pick.pickedPoint) return null
    const p = pick.pickedPoint,
      meta = pick.pickedMesh?.metadata,
      b = world.buildings.get(meta?.building)
    return {
      x: b?.x ?? Math.floor(p.x / 4),
      z: b?.z ?? Math.floor(p.z / 4),
      range: pick.distance,
      px: player.pose.x,
      pz: player.pose.z,
      id: b?.id,
      station: meta?.station,
      floor: Boolean(meta?.ground || meta?.ore),
    }
  }
  function placement(h: Hit): Placement {
    return { x: h.x, z: h.z, kind: selected!, rotation, left }
  }
  function refresh() {
    current = target()
    const p = selected && current ? placement(current) : null
    const valid = p && current ? (current.floor ? world.check(p, current) : 'occupied') : null
    factory.preview(p, valid === 'ok')
    const aimed = current?.id ? world.buildings.get(current.id) : null
    const deposit = current?.floor && ore(current.x, current.z)
    const interact = current && current.range <= 4 ? 'E' : 'Näher gehen (4 m)'
    setText(
      el('hint'),
      demolition
        ? 'Abriss · Linksklick bestätigt'
        : selected
          ? catalog[selected].label +
            '　' +
            ['+Z', '+X', '−Z', '−X'][rotation] +
            '　' +
            (valid ? errors[valid] : 'Boden in 12 m anvisieren') +
            (selected === 'curve' ? ' · C Richtung' : '') +
            ' · R drehen'
          : aimed
            ? catalog[aimed.kind].label + ' · ' + interact
            : current?.station
              ? 'Versorgungsstation · ' + interact
              : deposit
                ? names[deposit] + ' · ' + (current!.range <= 4 ? 'E zum Sammeln halten' : interact)
                : 'Tab Inventar　 B Bauen　 F Abriss　 Esc Pause',
    )
    const checks = world.checklist(),
      next = checks.indexOf(false)
    setText(
      el('mission'),
      world.won
        ? 'Auftrag erfüllt · Freies Bauen'
        : world.flags.skip || next < 0
          ? 'Lieferauftrag · ' +
            products.map((k) => (world.delivered[k] ?? 0) + '/' + goal[k]).join(' · ')
          : 'Auftrag ' + (next + 1) + '/7 · ' + tutorial[next],
    )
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
        const machine = world.at(Math.floor(position.x / 4) + dx, Math.floor(position.z / 4) + dz)
        if (!machine?.job || !world.powered(machine)) continue
        const distance = Math.hypot(machine.x * 4 + 2 - position.x, machine.z * 4 + 2 - position.z)
        ambientLevel = Math.max(ambientLevel, 1 - distance / 10)
      }
    sound.ambient(ambientLevel)
    hud
      .querySelectorAll<HTMLElement>('[data-kind]')
      .forEach((v) => v.classList.toggle('active', v.dataset.kind === selected))
  }
  function step() {
    const t = performance.now()
    world.step()
    samples.tick(performance.now() - t)
    if (player.keys.has('KeyE')) current = target()
    if (
      player.keys.has('KeyE') &&
      current?.floor &&
      current.range <= 4 &&
      ore(current.x, current.z)
    ) {
      const key = current.x + ',' + current.z
      if (key !== holdCell) hold = 0
      holdCell = key
      if (++hold >= 10) {
        const r = world.gather(current.x, current.z, current.range)
        feedback(r === 'ok' ? '+1 ' + names[ore(current.x, current.z)!] : errors[r])
        hold = 0
      }
    } else hold = 0
  }
  panel.onclick = (e) => {
    const action = (e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.act
    if (!action) return
    sound.unlock()
    sound.tone('ui')
    const [verb, id] = action.split('/')
    if (
      verb === 'new' &&
      (!(saved || damaged) ||
        confirm('Neues Spiel beginnen? Beim Speichern wird der Hauptslot ersetzt.'))
    ) {
      inSession = true
      player.restore()
      factory.sync(world)
      void play()
    }
    if (verb === 'play') void play()
    if (verb === 'continue' && saved) {
      const state = decode(saved)
      inSession = true
      world = state.world
      player.restore(state.pose)
      factory.sync(world)
      void play()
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
        if (inSession && !(await save())) return
        const u = new URL(location.href)
        u.searchParams.delete('renderer')
        location.replace(u.href)
      })()
    if (verb === 'import') importFile()
    if (verb === 'save') void save()
    if (verb === 'export') {
      download(encode(world, player.pose))
      feedback('JSON-Export erstellt.')
    }
    if (verb === 'spawn') {
      player.restore()
      void play()
    }
    if (verb === 'home')
      void save().then((ok) => {
        if (ok || confirm('Speichern fehlgeschlagen. Trotzdem zum Hauptmenü zurückkehren?'))
          location.reload()
      })
    if (verb === 'curve') {
      left = !left
      buildMenu()
    }
    if (verb === 'select') {
      select(id as Kind)
      void play()
    }
    if (verb === 'skip') {
      world.toggleHints()
      station()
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
    if (verb === 'recipe' || verb === 'withdraw') {
      const b = world.buildings.get(inspected)
      if (b) {
        const r = verb === 'recipe' ? world.setRecipe(b, id as Recipe) : world.withdraw(b)
        inspect(b)
        feedback(r === 'ok' ? 'Übernommen' : errors[r])
      }
    }
    if (verb === 'craft' && !craftTimer) {
      feedback('Werkbank arbeitet …')
      craftTimer = window.setTimeout(() => {
        craftTimer = 0
        if (screen === 'inventory' && document.hasFocus() && !document.hidden) {
          const r = world.craft(id as Recipe)
          inventory()
          feedback(
            r === 'ok' ? 'Hergestellt · ' + describe(recipes[id as Recipe].output) : errors[r],
          )
        }
      }, 1000)
    }
  }
  panel.onchange = (e) => {
    const input = e.target as HTMLInputElement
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
    if (playing) pause()
    clearTimeout(craftTimer)
    craftTimer = 0
  }
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) blur()
  })
  window.addEventListener('keydown', (e) => {
    if (!playing) {
      if (e.code === 'Escape' && screen !== 'start') {
        e.preventDefault()
        if (!inSession) start()
        else if (screen === 'pause') void play()
        else pause()
      }
      return
    }
    if (e.code === 'Tab' || e.code === 'Space') e.preventDefault()
    player.keys.add(e.code)
    if (e.repeat) return
    if (e.code === 'Escape') {
      pause()
      return
    }
    if (e.code === 'Space') player.jump()
    if (e.code === 'Tab') inventory()
    if (e.code === 'KeyE') {
      const h = target(),
        b = h?.id ? world.buildings.get(h.id) : null
      if (h && h.range <= 4) {
        if (b) inspect(b)
        else if (h.station) station()
      }
    }
    if (e.code === 'KeyB') buildMenu()
    if (e.code === 'KeyR') rotation = (rotation + 1) % 4
    if (e.code === 'KeyC') left = !left
    if (e.code === 'KeyF') {
      selected = null
      demolition = !demolition
    }
    if (/^Digit[1-8]$/.test(e.code)) select(kinds[Number(e.code.slice(-1)) - 1])
  })
  window.addEventListener('keyup', (e) => {
    player.keys.delete(e.code)
    if (e.code === 'KeyE') hold = 0
  })
  document.addEventListener('mousemove', (e) => {
    if (playing) player.look(e.movementX, e.movementY)
  })
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onmousedown = (e) => {
    if (!playing || document.pointerLockElement !== canvas) return
    if (e.button === 2) {
      selected = null
      demolition = false
      feedback('')
      return
    }
    if (e.button !== 0) return
    const h = target()
    if (!h) {
      feedback(errors.range)
      return
    }
    if (demolition) {
      const r = world.demolish(h.id ?? 0, h.range)
      if (r === 'ok') sound.tone('remove')
      feedback(r === 'ok' ? 'Abgebaut · Material zurückgebucht' : errors[r])
    } else if (selected) {
      const r = h.floor ? world.place(placement(h), h) : 'occupied'
      if (r === 'ok') sound.tone('build')
      feedback(r === 'ok' ? 'Gebaut · ' + catalog[selected].label : errors[r])
    }
    factory.sync(world)
    refresh()
  }
  engine.onContextLostObservable.add(() => {
    pause()
    feedback('Grafikkontext verloren. Bitte Spielstand sichern und neu laden.')
  })
  window.addEventListener('resize', () => engine.resize())
  engine.runRenderLoop(() => {
    const now = performance.now(),
      dt = now - last
    last = now
    if (playing) {
      samples.frame(dt)
      player.move(dt)
      hudTime += dt
      if (hudTime >= 125) {
        hudTime = 0
        refresh()
      }
      clock.advance(dt, step)
      anim.draw(world, content.camera, clock.remainder / 100)
      activeMs += dt
      if (activeMs >= 60000 && !saving) {
        activeMs = 0
        saving = true
        void save().finally(() => (saving = false))
      }
    }
    if (!document.hidden && (playing || now - lastMenuFrame >= 500)) {
      scene.render()
      lastMenuFrame = now
    }
  })
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) {
        sound.dispose()
        engine.dispose()
      }
    },
    { once: true },
  )
  await loadMenu()
}
