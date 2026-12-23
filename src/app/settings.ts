import type { Renderer } from '../rendering/engine'
import type { ModelStyle } from '../rendering/concept'
import { catalog, kinds, type Kind } from '../data/catalog'
export const profiles = {
  Low: { scale: 0.7, shadows: 0, distance: 100 },
  Medium: { scale: 0.85, shadows: 1024, distance: 160 },
  High: { scale: 1, shadows: 2048, distance: 220 },
}
export type Profile = keyof typeof profiles
export type Settings = {
  profile: Profile
  scale: number
  shadows: number
  distance: number
  sensitivity: number
  volume: number
  machineVolume: number
  uiVolume: number
  ambientVolume: number
  mute: boolean
  diagnostics: boolean
  renderer: Renderer
  // 'previous' = the concept look up to 0.10.4 (D-91).
  modelStyle: ModelStyle | 'previous'
  // D-79 B: the day runs with the game, or the light stays at noon.
  daytime: 'cycle' | 'noon'
  // Ten quick slots for the keys 1–0 (null = empty). Stored here, not in the save (V0.9.6-B).
  quickSlots: (Kind | null)[]
  favorites: Kind[]
}
export const parseModelStyle = (v: unknown): Settings['modelStyle'] => (v === 'classic' || v === 'previous' ? v : 'concept')
const isKind = (v: unknown): v is Kind => typeof v === 'string' && Object.hasOwn(catalog, v)
export const defaultQuickSlots = (): (Kind | null)[] => kinds.slice(0, 10)
// Unknown kinds become empty; a missing or malformed list gets the default slots.
export function parseQuickSlots(v: unknown): (Kind | null)[] {
  if (!Array.isArray(v)) return defaultQuickSlots()
  return Array.from({ length: 10 }, (_, i) => (isKind(v[i]) ? v[i] : null))
}
export function readSettings(): Settings {
  const defaults: Settings = {
    profile: 'Medium',
    ...profiles.Medium,
    sensitivity: 1,
    volume: 0.45,
    machineVolume: 0.8,
    uiVolume: 1,
    ambientVolume: 0.7,
    mute: false,
    diagnostics: false,
    renderer: 'auto',
    modelStyle: 'concept',
    // Automated browsers (tests, reviews, image comparisons) start at a fixed noon, so their pictures stay comparable.
    daytime: typeof navigator !== 'undefined' && navigator.webdriver ? 'noon' : 'cycle',
    quickSlots: defaultQuickSlots(),
    favorites: [],
  }
  try {
    const o = JSON.parse(localStorage.getItem('iron-frontier.settings') ?? 'null')
    if (!o) return defaults
    const num = (v: unknown, min: number, max: number, f: number) =>
      typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : f
    return {
      profile: Object.hasOwn(profiles, o.profile) ? o.profile : 'Medium',
      scale: num(o.scale, 0.5, 1.5, 0.85),
      distance: num(o.distance, 80, 360, 160),
      shadows: [0, 1024, 2048].includes(o.shadows) ? o.shadows : 1024,
      sensitivity: num(o.sensitivity, 0.3, 3, 1),
      volume: num(o.volume, 0, 1, 0.45),
      machineVolume: num(o.machineVolume, 0, 1, 0.8),
      uiVolume: num(o.uiVolume, 0, 1, 1),
      ambientVolume: num(o.ambientVolume, 0, 1, 0.7),
      mute: o.mute === true,
      diagnostics: o.diagnostics === true,
      renderer: ['webgl2', 'webgpu', 'auto'].includes(o.renderer) ? o.renderer : 'auto',
      modelStyle: parseModelStyle(o.modelStyle),
      daytime: o.daytime === 'noon' || o.daytime === 'cycle' ? o.daytime : defaults.daytime,
      quickSlots: parseQuickSlots(o.quickSlots),
      favorites: Array.isArray(o.favorites) ? [...new Set<Kind>(o.favorites.filter(isKind))] : [],
    }
  } catch {
    return defaults
  }
}
export function persistSettings(s: Settings) {
  try {
    localStorage.setItem('iron-frontier.settings', JSON.stringify(s))
    return true
  } catch {
    return false
  }
}
