// D-79 B: the course of a day as plain numbers; the scene applies them (see applyDaylight in landscape.ts).
// At noon every value equals the fixed light of 0.9.7 to 0.9.11, so "fest: Mittag", measurements and reviews keep their look.
export const dayTicks = 14400 // 24 minutes at 10 ticks per second
export type Rgb = [number, number, number]
export type Daylight = {
  sun: { direction: Rgb; colour: Rgb; intensity: number }
  ambient: { scale: number; colour: Rgb; ground: Rgb }
  fog: Rgb
  sky: { level: number; tint: Rgb }
  environment: number
  // 0 by day, 1 at midnight; work lights fade in with it.
  night: number
}
// A new game starts in the morning; the phase follows the tick, so a paused game holds the light.
export function dayPhase(tick: number) {
  return (tick / dayTicks + 0.3) % 1
}
// Noon values of 0.9.7: sun direction (0.42, -0.8, 0.34), its colour and intensity, the fog colour and the ground light.
const noonDirection: Rgb = [0.42, -0.8, 0.34]
const noonLength = Math.hypot(...noonDirection)
const noonElevation = Math.asin(0.8 / noonLength)
const noonAzimuth = Math.atan2(0.34, 0.42)
const lowest = (22 * Math.PI) / 180
const day = {
  sun: [1, 0.93, 0.78] as Rgb,
  ambient: [1, 1, 1] as Rgb,
  ground: [0.43, 0.39, 0.29] as Rgb,
  fog: [0.69, 0.82, 0.83] as Rgb,
}
// The night is a light blue hour: paths and machines stay readable.
const night = {
  sun: [0.55, 0.66, 0.95] as Rgb,
  ambient: [0.62, 0.72, 1] as Rgb,
  ground: [0.2, 0.21, 0.27] as Rgb,
  fog: [0.25, 0.32, 0.45] as Rgb,
}
const dusk: Rgb = [1, 0.6, 0.36]
const duskFog: Rgb = [0.86, 0.66, 0.55]
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export function daylight(phase: number): Daylight {
  // Height of the sun: 1 at noon (phase 0.5), -1 at midnight.
  const height = Math.sin(2 * Math.PI * (phase - 0.25)),
    light = smooth(-0.15, 0.3, height),
    warm = Math.max(0, 1 - Math.abs(height - 0.05) / 0.25) * 0.6,
    // The light source never sinks below 22°: by night it is the moon, and its direction moves on without a jump.
    elevation = height >= 0 ? lerp(lowest, noonElevation, height) : lowest - height * 0.26,
    azimuth = noonAzimuth + (phase - 0.5) * 2 * Math.PI,
    direction: Rgb = [
      Math.cos(elevation) * Math.cos(azimuth) * noonLength,
      -Math.sin(elevation) * noonLength,
      Math.cos(elevation) * Math.sin(azimuth) * noonLength,
    ]
  return {
    sun: { direction, colour: mix(mix(night.sun, day.sun, light), dusk, warm), intensity: lerp(0.32, 1.27, light) },
    ambient: { scale: lerp(0.55, 1, light), colour: mix(night.ambient, day.ambient, light), ground: mix(night.ground, day.ground, light) },
    fog: mix(mix(night.fog, day.fog, light), duskFog, warm * 0.6),
    sky: { level: lerp(0.38, 1, light), tint: mix([0.03, 0.05, 0.12], [0, 0, 0], light).map((v, i) => v + [0.12, 0.04, 0][i]! * warm) as Rgb },
    environment: lerp(0.45, 1, light),
    night: 1 - light,
  }
}
