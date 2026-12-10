import type { Bag, Kind } from './catalog'

type Contract = {
  id: string
  title: string
  goal: Bag
  instruction: string
  unlock?: Kind
}

export const followUps = [
  {
    id: 'second-iron-line',
    title: 'Zweite Eisenlinie',
    goal: { iron_plate: 30, iron_rod: 30 },
    instruction: 'Lass zwei versorgte Konstruktoren gleichzeitig Platten und Stangen fertigen.',
    unlock: 'merger',
  },
  {
    id: 'collecting-line',
    title: 'Sammeltransport',
    goal: { iron_rod: 60, copper_wire: 120 },
    instruction: 'Leite Ware über zwei Eingänge in denselben Zusammenführer und fördere sie weiter.',
    unlock: 'buffer',
  },
  {
    id: 'shipping-buffer',
    title: 'Versandpuffer',
    goal: { iron_plate: 90, iron_rod: 90, copper_wire: 180 },
    instruction:
      'Leite mindestens zehn Stück direkt vom Zusammenführer ins Durchgangslager und von dort mindestens zehn Stück direkt ins Endlager.',
  },
] as const satisfies readonly Contract[]

export type ContractId = (typeof followUps)[number]['id']
export function followUpAt(index: number): (Contract & { id: ContractId }) | undefined {
  return followUps[index]
}
export const shippingQuantity = 10
