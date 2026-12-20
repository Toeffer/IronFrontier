import { regionOf, type Region } from '../data/regions'
import type { SessionWorld } from './objectives'
import { settlementGoal, settlementSpec, type Settlement } from './settlement'

export const planetaryGoalMinutes = 20
export const planetaryPairs = ['homeEast', 'homeNorth', 'eastNorth'] as const
export type PlanetaryPair = typeof planetaryPairs[number]
export type PlanetaryGoal = { minutes: number; completedAt?: number; last?: Partial<Record<PlanetaryPair, number>> }

export function startPlanetaryGoal(w: SessionWorld) {
  if (w.planetaryGoal || w.tick < settlementGoal.minutes * settlementSpec.minute || !w.researched.includes('planetary_coordination')) return
  const [east, north] = w.settlements
  if (east?.goal?.minutes === settlementGoal.minutes && east.hub !== null && north && north.hub !== null)
    w.planetaryGoal = { minutes: 0 }
}

function pair(a: Region, b: Region): PlanetaryPair | undefined {
  if (a === b) return
  if (a === 'home' || b === 'home') return a === 'east' || b === 'east' ? 'homeEast' : 'homeNorth'
  return 'eastNorth'
}

export function recordPlanetaryExchange(w: SessionWorld, source: number, destination: number) {
  const goal = w.planetaryGoal
  if (!goal || goal.minutes === planetaryGoalMinutes) return
  const a = w.buildings.get(source), b = w.buildings.get(destination)
  if (!a || !b) return
  const regions = pair(regionOf(a.x, a.z, w.spec), regionOf(b.x, b.z, w.spec))
  if (regions) (goal.last ??= {})[regions] = Math.ceil(w.tick / settlementSpec.minute)
}

export function fullySupplied(s: Settlement) {
  return s.last?.food === 100 && s.last.potable_water === 100 && s.last.consumer_goods === 100 && s.last.power === 100
}

export function finishPlanetaryMinute(w: SessionWorld) {
  const goal = w.planetaryGoal
  if (!goal || goal.minutes === planetaryGoalMinutes) return
  if (!w.settlements.every(fullySupplied)) {
    w.planetaryGoal = undefined
    return
  }
  if (++goal.minutes < planetaryGoalMinutes) return
  const minute = w.tick / settlementSpec.minute
  if (goal.last && Object.keys(goal.last).length >= 2) {
    w.planetaryGoal = { minutes: planetaryGoalMinutes, completedAt: minute, last: goal.last }
    return
  }

  // Keep the 19 minutes that can also belong to the next full window.
  goal.minutes--
  const cutoff = minute - goal.minutes
  for (const key of planetaryPairs)
    if (goal.last?.[key] !== undefined && goal.last[key] <= cutoff) delete goal.last[key]
  if (!Object.keys(goal.last ?? {}).length) delete goal.last
}
