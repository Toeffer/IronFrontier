// Release V0.4. Solid cargo is in pieces, fuel in mL.
export const polymerGoal = { plastic: 100, rubber: 50 } as const
export type Polymer = keyof typeof polymerGoal
export const fuelGoal = 100_000
