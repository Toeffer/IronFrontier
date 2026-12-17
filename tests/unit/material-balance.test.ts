import { expect, it } from 'vitest'
import { recipes } from '../../src/data/catalog'
import { materialBalance, materialBalanceMarkdown } from '../../src/simulation/material-balance'

it('vergleicht Industrie mit dem bisherigen Katalog, ohne die Altwerte zu überschreiben', () => {
  const report = materialBalanceMarkdown('industrial')
  const rows = materialBalance('industrial')
  expect(rows).toHaveLength(Object.keys(recipes).length)
  expect(rows.find((row) => row.id === 'steel_beam')).toMatchObject({
    netInputG: 100000, netOutputG: 100000, inputKg: 104, outputKg: 103,
  })
  expect(rows.find((row) => row.id === 'make_rod')?.outputPerMinute[0].amount).toBe(150)
  expect(report).toContain('45 Rezepte ohne Fluide geprüft. Davon erzeugen 0 zusätzliche Nettomasse.')
  expect(report).toContain('| Stahlträger formen | 100 | 100 | 0 |')
  expect(report).toContain('| Rohöl destillieren | 0 | 0 | offen |')
  expect(materialBalance().find((row) => row.id === 'steel_beam')).toMatchObject({
    netInputG: null, netOutputG: null, inputKg: 100, outputKg: 152,
  })
})

it('erfasst jedes Katalogrezept mit allen Feststoff- und Fluidmengen und genau einer Berichtszeile', () => {
  const rows = materialBalance()
  const report = materialBalanceMarkdown()
  const reportedIds = [...report.matchAll(/^\| `([^`]+)` \|/gm)].map((match) => match[1])
  expect(rows.map((row) => row.id)).toEqual(Object.keys(recipes))
  expect(reportedIds).toEqual(Object.keys(recipes))
  expect(materialBalanceMarkdown()).toBe(report)

  const quantities = (flows: { id: string; amount: number }[]) =>
    Object.fromEntries(flows.map(({ id, amount }) => [id, amount]))
  for (const row of rows) {
    const recipe = recipes[row.id]
    expect(row.name).toBe(recipe.label)
    expect(quantities(row.input)).toEqual(recipe.input)
    expect(quantities(row.output)).toEqual(recipe.output)
    expect(quantities(row.fluidInput)).toEqual(recipe.fluidIn)
    expect(quantities(row.fluidOutput)).toEqual(recipe.fluidOut)
    expect(row.outputPerMinute.map(({ id }) => id)).toEqual(Object.keys(recipe.output))
    expect(row.fluidOutputPerMinute.map(({ id }) => id)).toEqual(Object.keys(recipe.fluidOut))
  }
})

it('zeigt Stahlträger als Gebindezunahme und Eisenplatten als Gebindeverlust', () => {
  const report = materialBalanceMarkdown()

  expect(materialBalance().find((row) => row.id === 'steel_beam')).toMatchObject({
    inputKg: 100,
    outputKg: 152,
    deltaKg: 52,
    fluidBalanceOpen: false,
    cycleSeconds: 4,
    nominalEnergyMj: 16,
    outputPerMinute: [{ id: 'steel_beam', amount: 15 }],
  })
  expect(report).toContain('| `steel_beam` | Stahlträger formen | Stahlbarren (2 Stück) | Stahlträger (1 Stück) | 100 | 152 | **+52 (Zunahme)** | – | – | – | 4 | 16 | Stahlträger (15 Stück/min) | – |')
  expect(report).toContain('| `make_plate` | Platten walzen | Eisenbarren (2 Stück) | Eisenplatte (1 Stück) | 80 | 35 | -45 (Verlust) |')
})

it('rechnet Schlacke als Nebenprodukt des Stahlwerks in Masse und Ausstoß ein', () => {
  expect(materialBalance().find((row) => row.id === 'make_steel')).toMatchObject({
    inputKg: 124,
    outputKg: 134,
    deltaKg: 10,
    cycleSeconds: 6,
    nominalEnergyMj: 60,
    outputPerMinute: [{ id: 'steel_ingot', amount: 20 }, { id: 'slag', amount: 10 }],
  })
  expect(materialBalanceMarkdown()).toContain('Stahlbarren (20 Stück/min), Schlacke (10 Stück/min)')
})

it('weist reine und gemischte Fluidrezepte als offen aus und rechnet ml separat', () => {
  const rows = materialBalance()
  const report = materialBalanceMarkdown()

  expect(rows.find((row) => row.id === 'refine_crude')).toMatchObject({
    inputKg: 0,
    outputKg: 0,
    deltaKg: 0,
    fluidBalanceOpen: true,
    cycleSeconds: 30,
    nominalEnergyMj: 600,
    fluidOutputPerMinute: [{ id: 'light_oil', amount: 40000 }, { id: 'heavy_oil', amount: 20000 }],
  })
  expect(report).toContain('| `refine_crude` | Rohöl destillieren | – | – | 0 | 0 | 0 | Rohöl (30.000 ml) | Leichtöl (20.000 ml), Schweröl (10.000 ml) | Offen | 30 | 600 | – | Leichtöl (40.000 ml/min), Schweröl (20.000 ml/min) |')
  expect(rows.find((row) => row.id === 'make_plastic')).toMatchObject({
    inputKg: 0,
    outputKg: 220,
    deltaKg: 220,
    fluidBalanceOpen: true,
    outputPerMinute: [{ id: 'plastic', amount: 20 }],
    fluidOutputPerMinute: [{ id: 'residue', amount: 10000 }],
  })
  expect(rows.find((row) => row.id === 'make_semiconductor')).toMatchObject({
    fluidBalanceOpen: true,
    fluidInput: [{ id: 'acid', amount: 5000 }],
    fluidOutput: [],
  })
  expect(report).toContain('Ohne Dichten bleibt die Massenbilanz')
})

it('erläutert Transportgewichte und nennt Quellen außerhalb der Rezeptbilanz', () => {
  const report = materialBalanceMarkdown()
  expect(report).toContain('Transportgewichte je Gebinde einschließlich Verpackung')
  expect(report).toContain('## Quellen und Vorgänge außerhalb des Rezeptkatalogs')
  expect(report).toContain('Handabbau und Miner')
  expect(report).toContain('Ernte im Niederwald')
  expect(report).toContain('Feldwerkstatt')
})

it('weist das Entpacken am Versorgungshub separat mit Mengen und Transportgewichten aus', () => {
  const [, externalSources] = materialBalanceMarkdown().split('## Quellen und Vorgänge außerhalb des Rezeptkatalogs')
  expect(externalSources).toContain('- Der Versorgungshub entpackt Versorgungspaket (1 Stück) mit 165 kg Transportgewicht zu Nahrung (5 Stück), Konsumgüter (2 Stück) mit insgesamt 167 kg Transportgewicht.')
})
