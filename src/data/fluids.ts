import type { Kind } from './catalog'
// D-37, D-38: fluids are never items. They live in pumps, valves, tanks and machines, in mL.
export const fluidNames = {
  water: 'Wasser',
  crude_oil: 'Rohöl',
  heavy_oil: 'Schweröl',
  light_oil: 'Leichtöl',
  fuel: 'Brennstoff',
  residue: 'Restfluid',
  acid: 'Säure',
  potable_water: 'Trinkwasser',
} as const
export type Fluid = keyof typeof fluidNames
export type FluidBag = Partial<Record<Fluid, number>>
export const fluids = Object.keys(fluidNames) as Fluid[]

export function isFluid(value: string): value is Fluid {
  return Object.hasOwn(fluidNames, value)
}

export function recipeFluidAt(recipe: { fluidIn: FluidBag; fluidOut: FluidBag }, io: 'in' | 'out', index: number) {
  return (Object.keys(io === 'in' ? recipe.fluidIn : recipe.fluidOut) as Fluid[])[index]
}

// Rates are per tick (0.1 s): 100 mL is 60 L/min.
export const fluidLimits = {
  pump: 100,
  pumpBuffer: 1000,
  rate: 200,
  tank: 1_000_000,
  valve: 200,
}

// The fluid a pump takes from its deposit (D-39); a pump on any other fluid stays idle.
// Null prototype: the kind 'constructor' must not find Object.prototype.constructor.
export const pumpFluid: Partial<Record<Kind, Fluid>> = Object.assign(Object.create(null), {
  water_pump: 'water',
  oil_pump: 'crude_oil',
})

// Pipe pieces store nothing (D-38); every other kind with fluid ports holds a bag.
export function holdsFluid(kind: string) {
  return fluidPortsOf(kind).length > 0 && !['pipe', 'pipe_curve', 'pipe_tee', 'pipe_riser'].includes(kind)
}

// Like add() in catalog.ts: a key that reaches zero is deleted.
export function addFluid(bag: FluidBag, delta: FluidBag, sign = 1) {
  for (const k of fluids)
    if (delta[k]) {
      const n = (bag[k] ?? 0) + sign * delta[k]!
      if (n) bag[k] = n
      else delete bag[k]
    }
}

export function litres(ml: number) {
  return (ml / 1000).toLocaleString('de-DE', { maximumFractionDigits: 3 }) + ' L'
}

// Local frame as D-17: u = right, v = forward; side 0 = forward, 1 = right, 2 = back, 3 = left.
// storey: 1 for the top port of a riser (D-73); absent means the storey of the building.
export type FluidPortDef = { u: number; v: number; side: 0 | 1 | 2 | 3; io: 'in' | 'out' | 'both'; storey?: 1 }
export const fluidPorts: Partial<Record<string, FluidPortDef[]>> = {
  pipe: [
    { u: 0, v: 0, side: 0, io: 'both' },
    { u: 0, v: 0, side: 2, io: 'both' },
  ],
  pipe_curve: [
    { u: 0, v: 0, side: 2, io: 'both' },
    { u: 0, v: 0, side: 1, io: 'both' },
  ],
  pipe_riser: [
    { u: 0, v: 0, side: 2, io: 'both' },
    { u: 0, v: 0, side: 2, io: 'both', storey: 1 },
  ],
  pipe_tee: [
    { u: 0, v: 0, side: 2, io: 'both' },
    { u: 0, v: 0, side: 3, io: 'both' },
    { u: 0, v: 0, side: 1, io: 'both' },
  ],
  valve: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 0, v: 0, side: 0, io: 'out' },
  ],
  tank: [
    { u: 0, v: 0, side: 0, io: 'both' },
    { u: 0, v: 0, side: 2, io: 'both' },
  ],
  fuel_storage: [
    { u: 0, v: 0, side: 0, io: 'out' },
    { u: 0, v: 0, side: 2, io: 'in' },
  ],
  water_pump: [{ u: 0, v: 0, side: 0, io: 'out' }],
  oil_pump: [{ u: 0, v: 0, side: 0, io: 'out' }],
  refinery: [
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 0, v: 2, side: 0, io: 'out' },
    { u: 2, v: 2, side: 0, io: 'out' },
  ],
  polymer_plant: [
    { u: 1, v: 0, side: 2, io: 'in' },
    { u: 2, v: 2, side: 0, io: 'out' },
  ],
  chemical_plant: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 2, v: 0, side: 2, io: 'in' },
    { u: 2, v: 2, side: 0, io: 'out' },
  ],
  semiconductor_fab: [{ u: 1, v: 0, side: 2, io: 'in' }],
  cooling_station: [{ u: 0, v: 0, side: 2, io: 'in' }],
  // V0.8 (D-58): the farm takes water like the refinery; the treatment plant turns water into potable water.
  farm: [{ u: 1, v: 0, side: 2, io: 'in' }],
  water_treatment: [
    { u: 0, v: 0, side: 2, io: 'in' },
    { u: 1, v: 1, side: 0, io: 'out' },
  ],
  // V0.8 (D-59): the potable water port sits on the middle of the right edge, clear of the item ports on the back.
  supply_hub: [{ u: 2, v: 1, side: 1, io: 'in' }],
}

// Left bends (pipe_curve with left: true) mirror side 1 to side 3.
export function fluidPortsOf(kind: string, left = false): FluidPortDef[] {
  const ports = Object.hasOwn(fluidPorts, kind) ? fluidPorts[kind]! : []
  return left ? ports.map((port) => (port.side === 1 ? { ...port, side: 3 } : port)) : ports
}
