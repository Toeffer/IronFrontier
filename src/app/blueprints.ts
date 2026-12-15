import { blueprintMaxGroups, checkBlueprint, type Blueprint } from '../simulation/blueprints'

// 0.9.6-E: groups live in localStorage next to the settings, never in the save.
export const blueprintsKey = 'iron-frontier.blueprints'

// Corrupt storage loads as an empty list; the warning text is for the player, shown once by the caller.
export function readBlueprints(raw: string | null): { groups: Blueprint[]; warning: string } {
  if (raw === null) return { groups: [], warning: '' }
  try {
    const list: unknown = JSON.parse(raw)
    if (!Array.isArray(list) || list.length > blueprintMaxGroups) throw Error('Liste ungültig')
    const groups = list.map((entry) => {
      const r = checkBlueprint(entry)
      if (!r.ok) throw Error(r.reason)
      return r.blueprint
    })
    return { groups, warning: '' }
  } catch {
    return { groups: [], warning: 'Gespeicherte Baugruppen sind beschädigt und wurden nicht geladen.' }
  }
}

export function loadBlueprints() {
  try {
    return readBlueprints(localStorage.getItem(blueprintsKey))
  } catch {
    return { groups: [], warning: '' }
  }
}

export function persistBlueprints(groups: Blueprint[]) {
  try {
    localStorage.setItem(blueprintsKey, JSON.stringify(groups))
    return true
  } catch {
    return false
  }
}
