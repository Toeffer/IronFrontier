import { expect, it } from 'vitest'
import { buildable, depositAt, deposits, fluid, footprintRise, ore, spawnPose } from '../../src/core/terrain-access'
import { oreFields } from '../../src/core/world-deposits'
import { depositNote, groupWarnings, statusHint } from '../../src/simulation/inspector'
import { FOUNDATION_RISE, WORLD_GENERATOR_VERSION } from '../../src/core/world-terrain'
import { createWorldSpec, type WorldSpec } from '../../src/core/world-spec'
import { limits, type Kind } from '../../src/data/catalog'
import { implemented } from '../../src/data/tech'
import { regionOf } from '../../src/data/regions'
import { decode, encode } from '../../src/persistence/schema'
import { rawForecast } from '../../src/simulation/planner'
import { SessionWorld } from '../../src/simulation/objectives'

// V0.10 F03–F06: Lagerstätten im Betrieb — Handabbau und Maschinen buchen über dieselbe Bestandsverwaltung (F02),
// der Spielstand trägt nur Abweichungen und laufende Reservierungen (Schema 27), Planer und Inspektor erklären
// Ertrag, Fördergrenze und Erschöpfung. Regeln und Rechenbeispiele: docs/DECISIONS.md D-83.
const worldSpec = (seed: number, width = 128, depth = 96): WorldSpec =>
  createWorldSpec({ width, depth, seed, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' })
const run = (w: SessionWorld, n: number) => {
  for (let i = 0; i < n; i++) w.step()
}
function session(seed: number) {
  const spec = worldSpec(seed),
    w = new SessionWorld(true, 'industrial', spec)
  w.guide.enabled = false
  w.researched = [...implemented]
  return w
}
function spot(w: SessionWorld, kind: Kind, near: { x: number; z: number }): { x: number; z: number } {
  const spec = w.spec
  for (let r = 1; r <= 6; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
        const c = { x: near.x + dx, z: near.z + dz }
        if (!buildable(spec, c.x, c.z) || fluid(spec, c.x, c.z) !== null || ore(spec, c.x, c.z) || w.at(c.x, c.z)) continue
        if (footprintRise(spec, [c]) > FOUNDATION_RISE) continue
        if (!w.regionsUnlocked.includes(regionOf(c.x, c.z, spec))) continue
        if (Math.hypot((c.x - near.x) * 4, (c.z - near.z) * 4) > 24) continue
        return c
      }
  throw Error('Kein Bauplatz für ' + kind)
}
function build(w: SessionWorld, kind: Kind, at: { x: number; z: number }) {
  const cost = w.buildCost(kind, at)
  for (const [k, n] of Object.entries(cost)) w.inventory[k as keyof typeof w.inventory] = (w.inventory[k as keyof typeof w.inventory] ?? 0) + n!
  const result = w.place({ kind, x: at.x, z: at.z, rotation: 0, left: false }, { x: at.x, z: at.z, px: at.x * 4 - 2, pz: at.z * 4, range: 3 })
  expect(result, kind).toBe('ok')
  return w.at(at.x, at.z)!
}
// Lagerstätte des Startfelds einer Ware (Startfelder stehen in oreFields vorn; ferne Felder können früher sortiert sein).
const startDeposit = (spec: Parameters<typeof oreFields>[0], item: string) => {
  const f = oreFields(spec).find((o) => o.item === item)!
  return depositAt(spec, f.x, f.z)!
}

it('F04: Handabbau bucht über die Bestandsverwaltung — volle Tasche, letzter Fund, Laden füllt nichts auf', () => {
  const spec = worldSpec(7),
    iron = startDeposit(spec, 'iron_ore'),
    w = session(7)
  expect(w.gather(iron.x, iron.z, 9), 'zu weit').toBe('range')
  expect(w.gather(iron.x, iron.z, 2)).toBe('ok')
  expect(w.inventory.iron_ore).toBe(1)
  expect(w.stock.remaining(iron.id), 'Verbrauch ceil(100/50) = 2 je Stück').toBe(iron.stock - 2)
  expect(w.flags.gathered, 'Fortschritt nur bei Erfolg').toBe(true)
  // Volle Tasche: kein Abbau, keine Buchung.
  w.inventory = { limestone: limits.player }
  expect(w.gather(iron.x, iron.z, 2)).toBe('space')
  expect(w.stock.remaining(iron.id)).toBe(iron.stock - 2)
  // Letzter Fund und erneuter Versuch: kurz vor der Fördergrenze (10 Einheiten = 5 Stück bei 50 % Konzentration).
  const rest = 5
  w.stock.restore([[iron.id, iron.stock - iron.limit + 2 * rest]])
  let ok = 1
  for (; ok < 60; ok++) {
    w.inventory = {}
    const r = w.gather(iron.x, iron.z, 2)
    if (r !== 'ok') {
      expect(r, 'Ende der Fördergrenze').toBe('quota')
      break
    }
  }
  expect(ok, 'förderbare Stück').toBe(1 + rest)
  expect(w.stock.remaining(iron.id), 'Rest bleibt im Boden').toBe(iron.stock - iron.limit)
  expect(w.stock.taken(iron.id)).toBe(iron.limit)
  w.inventory = {}
  expect(w.gather(iron.x, iron.z, 2), 'erneuter Versuch').toBe('quota')
  expect(w.inventory.iron_ore ?? 0, 'kein Ertrag aus abgelehnter Aktion').toBe(0)
  // Laden füllt nichts auf; der Fortschritt eines leeren Stands bleibt leer.
  const fresh = session(7)
  fresh.inventory = {}
  const drained = decode(encode(w, spawnPose(spec))).world as SessionWorld
  expect(drained.stock.remaining(iron.id)).toBe(iron.stock - iron.limit)
  expect(drained.gather(iron.x, iron.z, 2)).toBe('quota')
  expect(drained.inventory.iron_ore ?? 0).toBe(0)
  expect(fresh.gather(iron.x, iron.z, 2)).toBe('ok')
})

// Ein Abbau-Gespann auf dem Eisen-Startfeld: Miner (Strom), Kleinminer (Biomasse, erst aus), Generator und Mast.
function rig(seed = 7) {
  const spec = worldSpec(seed),
    iron = startDeposit(spec, 'iron_ore'),
    w = session(seed)
  w.work.stage = 3
  w.flags.gathered = w.flags.crafted = true
  w.inventory = { iron_plate: 60, iron_rod: 40, copper_wire: 40, biomass: 60 }
  const miner = build(w, 'miner', { x: iron.x, z: iron.z }),
    klein = build(w, 'fuel_miner', { x: iron.x + 1, z: iron.z }),
    gen = build(w, 'generator', spot(w, 'generator', { x: iron.x, z: iron.z })),
    mast = build(w, 'power_pole', spot(w, 'power_pole', { x: iron.x, z: iron.z }))
  // Der Kleinminer startet ohne Biomasse im Eingang (kein Auftrag) und wird bei Bedarf betankt (refuel).
  expect(w.refuel(gen)).toBe('ok')
  for (const b of [gen, miner]) expect(w.connect(mast.id, b.id, 3)).toBe('ok')
  return { spec, iron, w, miner, klein, gen, mast }
}

it('F05: Miner, Kleinminer und Hand teilen sich denselben Vorrat; Reservierung, Strommangel, voller Ausgang, Abriss, Teilladung, Neustart', () => {
  const { iron, w, miner, mast } = rig()
  const y0 = w.stock.yieldable(iron.id)!
  expect(y0, 'förderbare Stück zu Beginn').toBe(Math.floor((iron.limit * iron.conc) / 100))
  // Reservierung beim Auftragsbeginn: vorgemerkt, noch nicht gebucht (F02).
  run(w, 1)
  expect(miner.job?.deposit, 'Miner reserviert').toBeTruthy()
  expect([w.stock.taken(iron.id), w.stock.remaining(iron.id)]).toEqual([0, iron.stock])
  expect(w.stock.yieldable(iron.id), 'Reservierung mindert den förderbaren Rest').toBe(y0 - 1)
  // Strommangel: Auftrag wartet, nichts wird gebucht.
  expect(w.disconnect(mast.id, miner.id, 3)).toBe('ok')
  run(w, 25)
  expect([w.produced.iron_ore ?? 0, w.stock.taken(iron.id)]).toEqual([0, 0])
  // Zurück am Netz: der Auftrag läuft weiter und bucht 2 Vorratseinheiten für 1 Stück (Konzentration 50 %).
  expect(w.connect(mast.id, miner.id, 3)).toBe('ok')
  run(w, 10)
  expect(w.produced.iron_ore).toBe(1)
  expect(w.stock.taken(iron.id)).toBe(2)
  expect(w.stock.remaining(iron.id)).toBe(iron.stock - 2)
  // Voller Ausgang: der laufende Auftrag liefert noch, danach startet keiner mehr.
  miner.output.iron_ore = limits.buffer - 1
  run(w, 20)
  expect(miner.output.iron_ore).toBe(limits.buffer)
  expect(miner.job, 'kein Auftrag bei vollem Ausgang').toBeNull()
  expect(w.status(miner)).toBe('Ausgang ohne Anschluss')
  expect(w.stock.taken(iron.id), 'nur der eine Auftrag wurde gebucht').toBe(4)
  // Abriss mitten im Auftrag gibt die Reservierung frei (nichts gebucht).
  const second = rig(),
    held = second.w.stock.yieldable(second.iron.id)!
  run(second.w, 1)
  expect(second.w.stock.yieldable(second.iron.id)).toBe(held - 1)
  expect(second.w.demolish(second.miner.id, 3)).toBe('ok')
  expect(second.w.stock.yieldable(second.iron.id), 'Reservierung frei').toBe(held)
  expect(second.w.stock.taken(second.iron.id)).toBe(0)
  // Teilladung an der Fördergrenze: 6 Einheiten übrig = 3 Stück; der Kleinminer liefert 3 statt 5 und bucht 6.
  const third = rig()
  third.w.stock.restore([[third.iron.id, third.iron.stock - third.iron.limit + 6]])
  expect(third.w.disconnect(third.mast.id, third.miner.id, 3), 'Miner aus').toBe('ok')
  expect(third.w.refuel(third.klein), 'Kleinminer betankt').toBe('ok')
  run(third.w, 1)
  expect(third.klein.job?.deposit && [third.klein.job.deposit.planned, third.klein.job.deposit.units]).toEqual([3, 6])
  run(third.w, 100)
  expect(third.w.produced.iron_ore).toBe(3)
  expect(third.w.stock.taken(third.iron.id)).toBe(third.iron.limit)
  expect(third.w.stock.remaining(third.iron.id), 'Rest bleibt im Boden').toBe(third.iron.stock - third.iron.limit)
  expect(third.w.status(third.klein)).toBe('Fördergrenze erreicht')
  expect(third.w.stock.reserve(third.iron.x, third.iron.z, 'iron_ore', 1, 'hand', 1)).toEqual({ ok: false, reason: 'limit' })
  // Neustart mitten im Auftrag: der Ladenweg setzt Reservierung und Buchung identisch fort.
  const a = rig()
  expect(a.w.refuel(a.klein), 'Kleinminer betankt').toBe('ok')
  run(a.w, 30)
  const saved = encode(a.w, spawnPose(a.spec)),
    b = decode(saved).world as SessionWorld
  expect(b.buildings.get(a.miner.id)?.job, 'Auftrag gespeichert').toBeTruthy()
  expect(b.stock.yieldable(a.iron.id)).toBe(a.w.stock.yieldable(a.iron.id))
  run(a.w, 200)
  run(b, 200)
  expect(b.produced.iron_ore).toBe(a.w.produced.iron_ore)
  expect(b.stock.taken(a.iron.id)).toBe(a.w.stock.taken(a.iron.id))
  expect(b.stock.remaining(a.iron.id)).toBe(a.w.stock.remaining(a.iron.id))
  // F00-Gegenrechnung: bei 50 % Konzentration kostet jedes geförderte Stück 2 Vorratseinheiten.
  expect(a.w.stock.taken(a.iron.id)).toBe(2 * (a.w.produced.iron_ore ?? 0))
})



it('F03: der Spielstand trägt nur Abweichungen und Reservierungen (Schema 27) und lehnt unmögliche Werte ab', () => {
  const spec = worldSpec(7),
    iron = startDeposit(spec, 'iron_ore'),
    pose = spawnPose(spec),
    w = session(7)
  // Ohne Abbau: Schema 26 ohne Lagerstätten-Objekt; mit Abbau: Schema 27 und nur die geänderte Lagerstätte.
  const fresh = JSON.parse(encode(w, pose))
  expect([fresh.schemaVersion, fresh.deposits]).toEqual([26, undefined])
  expect(w.gather(iron.x, iron.z, 2)).toBe('ok')
  const saved = JSON.parse(encode(w, pose))
  expect(saved.schemaVersion).toBe(27)
  expect(saved.deposits).toEqual([[iron.id, iron.stock - 2]])
  // Mit laufendem Auftrag laden: Rest und Reservierung kommen wieder (laufender Auftrag, F05).
  const a = rig()
  expect(a.w.refuel(a.klein)).toBe('ok')
  run(a.w, 30)
  const mid = JSON.parse(encode(a.w, pose))
  expect(mid.schemaVersion).toBe(27)
  const back = decode(JSON.stringify(mid)).world as SessionWorld
  expect(back.stock.remaining(a.iron.id)).toBe(a.w.stock.remaining(a.iron.id))
  expect(back.buildings.get(a.miner.id)?.job?.deposit?.planned).toBe(1)
  expect(back.buildings.get(a.klein.id)?.job?.deposit?.planned).toBe(5)
  expect(back.stock.yieldable(a.iron.id)).toBe(a.w.stock.yieldable(a.iron.id))
  // Erschöpft (Rest an der Fördergrenze) laden: der Rest bleibt, nichts wird aufgefüllt.
  const ex = rig()
  ex.w.stock.restore([[ex.iron.id, ex.iron.stock - ex.iron.limit]])
  const done = JSON.parse(encode(ex.w, pose))
  expect(done.deposits).toEqual([[ex.iron.id, ex.iron.stock - ex.iron.limit]])
  const exBack = decode(JSON.stringify(done)).world as SessionWorld
  expect(exBack.stock.remaining(ex.iron.id)).toBe(ex.iron.stock - ex.iron.limit)
  expect(exBack.stock.yieldable(ex.iron.id)).toBe(0)
  // Unmögliche Werte werden abgelehnt (nichts wird still zurechtgebogen): unbekannte ID, Doppelung, Rest über dem
  // Vorrat, Rest unter der Fördergrenze, Lagerstätten in Schema 26, Lagerstätten mit Bestandskopf.
  const broken = (change: (o: Record<string, unknown>) => void) => {
    const o = JSON.parse(encode(w, pose))
    change(o)
    return () => decode(JSON.stringify(o))
  }
  expect(broken((o) => (o.deposits = [[999999, 1]]))).toThrow('Lagerstätten')
  expect(broken((o) => (o.deposits = [[iron.id, iron.stock - 2], [iron.id, iron.stock - 4]]))).toThrow('Lagerstätten')
  expect(broken((o) => (o.deposits = [[iron.id, iron.stock + 1]]))).toThrow('Lagerstätten')
  expect(broken((o) => (o.deposits = [[iron.id, 0]]))).toThrow('Lagerstätten')
  expect(broken((o) => ((o.deposits = [[iron.id, iron.stock - 2]]), (o.schemaVersion = 26)))).toThrow('Lagerstätten')
  expect(
    broken((o) => (o.world = { width: 96, depth: 96, seed: 9146, generator: 'terrain', generatorVersion: 6, layout: 'legacy' })),
  ).toThrow('Lagerstätten')
  // Zusätzliche Dateigröße bei vielen Änderungen (256er-Welt, alle Lagerstätten geändert).
  const big = createWorldSpec({ width: 256, depth: 256, seed: 7, generator: 'world', generatorVersion: WORLD_GENERATOR_VERSION, layout: 'testgrid' }),
    bw = new SessionWorld(true, 'industrial', big),
    list = deposits(big)
  bw.guide.enabled = false
  const base = encode(bw, spawnPose(big)).length
  bw.stock.restore(list.map((d) => [d.id, d.stock - 2]))
  const changed = encode(bw, spawnPose(big)),
    extra = changed.length - base
  expect(JSON.parse(changed).deposits.length).toBe(list.length)
  expect(extra, 'zusätzliche Bytes').toBeLessThanOrEqual(list.length * 24 + 24)
  expect((decode(changed).world as SessionWorld).stock.remaining(list[0].id)).toBe(list[0].stock - 2)
  console.log('F03 Dateigröße', base, '→', changed.length, '(+' + extra + ' Bytes bei', list.length, 'Lagerstätten)')
})

it('F06: Planer und Inspektor erklären erreichbaren Ertrag, Fördergrenze und Erschöpfung', () => {
  const { iron, w, miner } = rig()
  const irons = deposits(w.spec).filter((d) => d.item === 'iron_ore'),
    sum = irons.reduce((n, d) => n + Math.floor((d.limit * d.conc) / 100), 0)
  // V0.10 G01: Vor der Erkundung nennt der Planer keine Zahlen; nur das Startfeld kann schon entdeckt sein,
  // das ferne Feld ist unbekannt.
  const atStart = irons.filter((d) => w.exploration.depositState(d.id) === 'discovered').length
  expect(atStart).toBeLessThan(irons.length)
  const blind = rawForecast(w, 'iron_ore', 60)
  expect([blind.deposits, blind.unsampled, blind.yieldable, blind.limiting]).toEqual([0, atStart, 0, 'unknown'])
  expect(blind.text).toContain(atStart ? 'nicht beprobt' : 'Keine bekannte Lagerstätte')
  expect(depositNote(w, miner)!.conc).toBeNull()
  // Entdeckt, aber nicht beprobt: der Planer zählt sie, nennt aber keine Werte; der Inspektor auch nicht.
  for (const d of irons) w.exploration.reveal((d.x + 1) * 4, (d.z + 1) * 4)
  const seen = rawForecast(w, 'iron_ore', 60)
  expect([seen.deposits, seen.unsampled, seen.yieldable, seen.limiting]).toEqual([0, irons.length, 0, 'unknown'])
  expect(seen.text).toContain('nicht beprobt')
  expect(depositNote(w, miner)!.text).toContain('nicht beprobt')
  expect(depositNote(w, miner)!.depth).toBeNull()
  // Beprobt (G00): genaue Qualität und Tiefe, Zahlen wie in der Bestandsverwaltung (D-83).
  for (const d of irons) w.exploration.sample(d.id)
  const open = rawForecast(w, 'iron_ore', 60)
  expect(open.deposits).toBe(irons.length)
  expect(irons.length, 'Startfeld und fernes Feld').toBeGreaterThanOrEqual(2)
  expect(open.yieldable).toBe(sum)
  expect(open.minutes).toBeCloseTo(sum / 60, 6)
  expect(open.limiting).toBe('open')
  expect(open.text).toContain('förderbar ' + sum + ' Stück')
  // Bestand: unbegrenztes Vorkommen, nichts begrenzt.
  const legacy = new SessionWorld(false, 'legacy')
  expect(rawForecast(legacy, 'iron_ore', 30).limiting).toBe('unlimited')
  expect(depositNote(legacy, miner)).toBeNull()
  // Erschöpfung: Restmenge unter einem förderbaren Stück → Status „Lagerstätte erschöpft“ mit Abhilfe.
  // Gerundet wird über das ganze Lager (D-96): die Grenze wird hier so verschoben, dass die letzte Einheit kein Stück ergibt.
  const limitOf = irons.map((d) => d.limit)
  for (const d of irons) while ((d.limit * d.conc) % 100 < d.conc) d.limit--
  w.stock.restore(irons.map((d) => [d.id, d.stock - d.limit + 1]))
  expect(w.status(miner)).toBe('Lagerstätte erschöpft')
  expect(statusHint('Lagerstätte erschöpft')).toContain('anderes Vorkommen')
  const empty = rawForecast(w, 'iron_ore', 60)
  expect([empty.yieldable, empty.limiting]).toEqual([0, 'empty'])
  expect(empty.text).toContain('erschöpft')
  irons.forEach((d, i) => { d.limit = limitOf[i] })
  // Fördergrenze erreicht: Status, Hinweis, Planertext und Warnungsgruppe nennen die Abhilfe.
  w.stock.restore(irons.map((d) => [d.id, d.stock - d.limit]))
  expect(w.status(miner)).toBe('Fördergrenze erreicht')
  expect(statusHint('Fördergrenze erreicht')).toContain('anderes Vorkommen')
  const full = rawForecast(w, 'iron_ore', 60)
  expect([full.yieldable, full.limiting]).toEqual([0, 'quota'])
  expect(full.text).toContain('Fördergrenze erreicht')
  const groups = groupWarnings([
    { id: 1, kind: 'miner', x: 0, z: 0, status: 'Fördergrenze erreicht' },
    { id: 2, kind: 'miner', x: 0, z: 0, status: 'Fördergrenze erreicht' },
  ])
  expect(groups[0].reason).toBe('Fördergrenze erreicht')
  expect(groups[0].ids).toEqual([1, 2])
  expect(groups[0].hint).toContain('Fördergrenze')
  // Lagerstätten-Zeile am Miner: Konzentration, Tiefe, Rest, förderbar und Fördergrenze.
  const note = depositNote(w, miner)!
  expect(note.text).toContain('Konzentration 50 %')
  expect(note.text).toContain('Rest ' + (iron.stock - iron.limit) + ' von ' + iron.stock)
  expect(note.text).toContain('Fördergrenze ' + iron.limit + '/' + iron.limit)
  expect(note.depth).toBe(iron.depth)
  expect(depositAt(w.spec, miner.x, miner.z)?.id).toBe(iron.id)
})


it('G02: lokale Probe beprobt eine Lagerstätte ohne Abbuchung — Erfolg, Reichweite, kein Vorkommen, schon beprobt', () => {
  const spec = worldSpec(7),
    w = session(7),
    iron = startDeposit(spec, 'iron_ore'),
    centre = { x: (iron.x + 1) * 4, z: (iron.z + 1) * 4 }
  w.exploration.reveal(centre.x, centre.z)
  expect(w.exploration.depositState(iron.id)).toBe('discovered')
  const before = { ...w.inventory },
    left = w.stock.remaining(iron.id)
  // Reichweite: über 4 m abgelehnt, nichts beprobt.
  expect(w.sample(iron.x, iron.z, 5)).toBe('range')
  expect(w.exploration.depositState(iron.id)).toBe('discovered')
  // Zelle ohne Lagerstätte: abgelehnt.
  const empty = { x: 0, z: 0 }
  while (depositAt(spec, empty.x, empty.z)) empty.x++
  expect(w.sample(empty.x, empty.z, 1)).toBe('probe')
  // Erfolgreiche Probe in Reichweite: beprobt, nichts abgebucht (kein Material, kein Vorrat, keine Reservierung).
  expect(w.sample(iron.x, iron.z, 3)).toBe('ok')
  expect(w.exploration.depositState(iron.id)).toBe('sampled')
  expect(w.exploration.probed()).toEqual([iron.id])
  expect(w.inventory).toEqual(before)
  expect(w.stock.remaining(iron.id)).toBe(left)
  expect(w.stock.taken(iron.id)).toBe(0)
  // Zweite Probe: abgelehnt, nichts ändert sich.
  expect(w.sample(iron.x, iron.z, 3)).toBe('probed')
  expect(w.exploration.probed()).toEqual([iron.id])
  // Eine unbekannte Lagerstätte lässt sich nicht beproben.
  const far = deposits(spec).filter((d) => d.item === 'iron_ore').find((d) => d.id !== iron.id)!
  expect(w.exploration.depositState(far.id)).toBe('unknown')
  expect(w.sample(far.x, far.z, 1)).toBe('probe')
  expect(w.exploration.depositState(far.id)).toBe('unknown')
  // Abgelehnte Probe außer Reichweite bucht ebenfalls nichts ab und ändert den Bestand nicht.
  expect(w.inventory).toEqual(before)
  expect(w.stock.remaining(far.id)).toBe(far.stock)
})

