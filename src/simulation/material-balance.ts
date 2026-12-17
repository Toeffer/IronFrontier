import { catalog, items, kitContents, names, type Bag, type Recipe } from '../data/catalog'
import { fluidNames } from '../data/fluids'
import { cargoLoad, industrialMaterials } from '../data/materials'
import { industrialPower, recipesFor, type RulesProfile } from '../data/industrial'

const ticksPerSecond = 10
const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 })

function flows<K extends string>(bag: Partial<Record<K, number>>, labels: Record<K, string>, multiplier = 1) {
  return (Object.keys(bag) as K[]).map((id) => ({ id, name: labels[id], amount: (bag[id] ?? 0) * multiplier }))
}

function netGrams(bag: Bag) {
  return items.reduce((sum, item) => sum + (bag[item] ?? 0) * industrialMaterials[item].netGrams, 0)
}

export function materialBalance(profile: RulesProfile = 'legacy') {
  const recipes = recipesFor(profile)
  return (Object.keys(recipes) as Recipe[]).map((id) => {
    const recipe = recipes[id]
    const cycleSeconds = recipe.ticks / ticksPerSecond
    const cyclesPerMinute = 60 / cycleSeconds
    const inputKg = cargoLoad(recipe.input, undefined, profile).kg
    const outputKg = cargoLoad(recipe.output, undefined, profile).kg
    const fluidInput = flows(recipe.fluidIn, fluidNames)
    const fluidOutput = flows(recipe.fluidOut, fluidNames)

    return {
      id,
      name: recipe.label,
      input: flows(recipe.input, names),
      output: flows(recipe.output, names),
      inputKg,
      outputKg,
      deltaKg: outputKg - inputKg,
      netInputG: profile === 'industrial' ? netGrams(recipe.input) : null,
      netOutputG: profile === 'industrial' ? netGrams(recipe.output) : null,
      fluidInput,
      fluidOutput,
      fluidBalanceOpen: fluidInput.length > 0 || fluidOutput.length > 0,
      cycleSeconds,
      // D-76: the industrial profile counts kW, so kW × s / 1000 is MJ.
      nominalEnergyMj: profile === 'industrial' ? ((industrialPower[recipe.machine]?.kw ?? 0) * cycleSeconds) / 1000 : catalog[recipe.machine].mw * cycleSeconds,
      outputPerMinute: flows(recipe.output, names, cyclesPerMinute),
      fluidOutputPerMinute: flows(recipe.fluidOut, fluidNames, cyclesPerMinute),
    }
  })
}

function describeFlows(flows: { name: string; amount: number }[], unit: string) {
  return flows.map(({ name, amount }) => `${name} (${number.format(amount)} ${unit})`).join(', ') || '–'
}

function describeDelta(kg: number) {
  if (kg > 0) return `**+${number.format(kg)} (Zunahme)**`
  if (kg < 0) return `${number.format(kg)} (Verlust)`
  return '0'
}

export function materialBalanceMarkdown(profile: RulesProfile = 'legacy'): string {
  const balance = materialBalance(profile)
  const openBalances = balance.filter((row) => row.fluidBalanceOpen).length
  const dryGains = balance.filter((row) => row.deltaKg > 0 && !row.fluidBalanceOpen)
  const dryGainIds = dryGains.map((row) => `\`${row.id}\``).join(', ')
  const rows = balance.map((row) => [
    `\`${row.id}\``, row.name, describeFlows(row.input, 'Stück'), describeFlows(row.output, 'Stück'),
    number.format(row.inputKg), number.format(row.outputKg), describeDelta(row.deltaKg),
    describeFlows(row.fluidInput, 'ml'), describeFlows(row.fluidOutput, 'ml'), row.fluidBalanceOpen ? 'Offen' : '–',
    number.format(row.cycleSeconds), number.format(row.nominalEnergyMj),
    describeFlows(row.outputPerMinute, 'Stück/min'), describeFlows(row.fluidOutputPerMinute, 'ml/min'),
  ])
  const supplyKit = { regional_supply_kit: 1 }
  const kitInput = describeFlows(flows(supplyKit, names), 'Stück')
  const kitOutput = describeFlows(flows(kitContents, names), 'Stück')
  const kitInputKg = number.format(cargoLoad(supplyKit, undefined, profile).kg)
  const kitOutputKg = number.format(cargoLoad(kitContents, undefined, profile).kg)

  return [
    profile === 'industrial' ? '# Materialbilanz für neue Foundations-Partien (25/24)' : '# Materialbilanz bis V0.9.9 und für bestehende Partien',
    '',
    ...(profile === 'industrial' ? industrialSummary(balance) : [
      'Für neue Partien gilt die [Industriebilanz](MATERIALBILANZ_INDUSTRIE.md).',
      '',
    ]),
    '## Mengen und Transportgewichte',
    '',
    'Ein- und Ausgänge gelten je Maschinenzyklus und enthalten alle Katalogausgaben einschließlich Nebenprodukten.',
    'Die Kilogrammwerte sind Transportgewichte je Gebinde einschließlich Verpackung. Das Delta ist Ausgang minus Eingang.',
    'Alle positiven Gebindedifferenzen sind hervorgehoben. Zunahmen und Verluste sind Prüfhinweise, solange Nettomassen fehlen.',
    'Fluide stehen separat in ml. Ohne Dichten bleibt die Massenbilanz bei jedem Rezept mit Fluidein- oder -ausgang offen.',
    '',
    'Die Zykluszeit basiert auf zehn Ticks pro Sekunde. Die Nennenergie ergibt sich aus der Maschinenleistung (MW) × der Zykluszeit (s).',
    'Die Ausstoßraten gelten theoretisch für eine Maschine im Dauerbetrieb und sind auf bis zu drei Nachkommastellen gerundet.',
    '',
    `- ${balance.length} Katalogrezepte`,
    `- ${openBalances} offene Massenbilanzen mit Fluiden`,
    `- ${dryGains.length} positive Gebindedifferenzen ohne Fluide${dryGainIds ? ` (${dryGainIds})` : ''}`,
    '',
    '| Rezept-ID | Rezept | Feststoffe ein | Feststoffe aus | Gebinde ein (kg) | Gebinde aus (kg) | Δ Gebinde (kg) | Fluide ein | Fluide aus | Massenbilanz mit Fluiden | Zykluszeit (s) | Nennenergie (MJ) | Feststoffausstoß | Fluidausstoß |',
    '| --- | --- | --- | --- | ---: | ---: | ---: | --- | --- | --- | ---: | ---: | --- | --- |',
    ...rows.map((row) => `| ${row.join(' | ')} |`),
    '',
    '## Quellen und Vorgänge außerhalb des Rezeptkatalogs',
    '',
    '- Handabbau und Miner fördern Rohstoffe aus Lagerstätten. Wasser- und Ölpumpen fördern Fluide aus Vorkommen.',
    '- Die Ernte im Niederwald liefert Biomasse. Das Farmrezept für Biomasse steht in der Tabelle.',
    '- Die Feldwerkstatt hat eigene Vorgänge für Ausrüstung und Meiler. Für dort nutzbare Katalogrezepte zeigt die Tabelle die Werte der Maschine.',
    '- Startbestände und abgebrannte Brennelemente aus dem Reaktorbetrieb liegen ebenfalls außerhalb der Rezeptbilanz.',
    `- Der Versorgungshub entpackt ${kitInput} mit ${kitInputKg} kg Transportgewicht zu ${kitOutput} mit insgesamt ${kitOutputKg} kg Transportgewicht.`,
    '',
  ].join('\n')
}

function industrialSummary(balance: ReturnType<typeof materialBalance>) {
  const dry = balance.filter((row) => !row.fluidBalanceOpen)
  const gains = dry.filter((row) => row.netOutputG! > row.netInputG!)
  const kg = (grams: number) => number.format(grams / 1000)
  return [
    'Vergleichswerte stehen in der [bisherigen Bilanz](MATERIALBILANZ.md). Alle Massen sind Spielwerte.',
    '',
    '## Nettomassen je Zyklus',
    '',
    `${dry.length} Rezepte ohne Fluide geprüft. Davon erzeugen ${gains.length} zusätzliche Nettomasse.`,
    'Verpackungen zählen zur Fracht. Sie werden bei der Verarbeitung nicht als Rohstoff angerechnet.',
    'Negative Differenzen stehen für nicht separat ausgegebene Prozessverluste, etwa Abraum, Abgase oder Verschnitt.',
    'Bei Fluiden zeigen beide Spalten nur die festen Anteile. Ohne Dichten bleibt die Gesamtdifferenz offen.',
    '',
    '| Rezept | Netto ein (kg) | Netto aus (kg) | Differenz (kg) |',
    '| --- | ---: | ---: | ---: |',
    ...balance.map((row) => {
      const input = row.netInputG!, output = row.netOutputG!
      const delta = row.fluidBalanceOpen ? 'offen' : output > input ? `**+${kg(output - input)}**` : kg(output - input)
      return `| ${row.name} | ${kg(input)} | ${kg(output)} | ${delta} |`
    }),
    '',
    '## Transport je Gebinde',
    '',
    '| Ware | Netto (kg) | Verpackung (kg) | Brutto (kg) | Volumen (L) |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...items.map((item) => {
      const m = industrialMaterials[item]
      return `| ${names[item]} | ${kg(m.netGrams)} | ${kg(m.packagingGrams)} | ${kg(m.grossGrams)} | ${number.format(m.volumeMl / 1000)} |`
    }),
    '',
  ]
}
