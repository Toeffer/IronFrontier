import { natural } from '../core/world-spec'
import { biomeAt, type Biome } from '../core/world-biome'
import { rocksOf } from '../core/world-rocks'
import type { WorldSpec } from '../core/world-spec'
import { LAKE_RADIUS, lakeCentre, RIVER_HALF, riverCenter } from '../core/world-terrain'
import { waterCell } from '../core/terrain-access'
import { sphereOf } from '../core/planet-ground'
import { atlasPlace, atlasSpot, crossSeam, onFace } from '../core/sphere'
import { voicePan } from './machines'

type Ear = { x: number; z: number; yaw: number }
type Place = { gain: number; pan: number }
export type Surroundings = { wind: number; leaves: number; birds: number; crickets: number; water: Place; fall: Place }

// D-94: how strong each layer is per biome, 0..1.
const LAND: Record<Biome, { wind: number; leaves: number; birds: number; crickets: number }> = {
  grassland: { wind: 0.6, leaves: 0.3, birds: 0.6, crickets: 1 },
  forest: { wind: 0.4, leaves: 1, birds: 1, crickets: 0.6 },
  mountains: { wind: 1, leaves: 0, birds: 0, crickets: 0 },
  desert: { wind: 0.8, leaves: 0, birds: 0, crickets: 0.3 },
  coast: { wind: 0.6, leaves: 0.2, birds: 0.5, crickets: 0.6 },
}
export const FALL_REACH = 170 // m
const WATER_REACH = 40 // m from the shore

// Falls off with distance; next to a wide source the sound comes from all around, so the direction fades.
function place(ear: Ear, dx: number, dz: number, away: number, reach: number, wide: number): Place {
  return { gain: Math.max(0, 1 - away / reach) ** 2, pan: voicePan(dx, dz, ear.yaw) * Math.min(1, Math.hypot(dx, dz) / wide) }
}

// What can be heard at a point. Maps other than 'world' are open grassland without river, lake and waterfall.
export function surroundings(spec: WorldSpec, ear: Ear, night: number): Surroundings {
  const real = natural(spec),
    land = LAND[real ? biomeAt(spec, ear.x, ear.z) : 'grassland'],
    out: Surroundings = {
      wind: land.wind,
      leaves: land.leaves,
      birds: land.birds * Math.max(0, 1 - night * 2),
      crickets: land.crickets * Math.max(0, night * 2 - 1),
      water: { gain: 0, pan: 0 },
      fall: { gain: 0, pan: 0 },
    }
  if (!real) return out
  if (spec.generator === 'planet') {
    // No single river or lake here: the nearest water counts, also behind a seam.
    const cm = spec.cellMeters,
      cx = Math.floor(ear.x / cm),
      cz = Math.floor(ear.z / cm),
      n = Math.ceil(WATER_REACH / cm),
      { radius, side } = sphereOf(spec)!,
      here = atlasSpot(side, ear.x, ear.z)!,
      seam = !onFace(radius, here.x, here.z, 2 * WATER_REACH),
      wet = (x: number, z: number) => {
        const to = seam ? crossSeam(radius, { face: here.face, x: (x + 0.5) * cm - ear.x + here.x, z: (z + 0.5) * cm - ear.z + here.z }) : null,
          at = to && atlasPlace(side, to)
        return at ? waterCell(spec, Math.floor(at.x / cm), Math.floor(at.z / cm)) : waterCell(spec, x, z)
      }
    let best = { dx: 0, dz: 0, away: Infinity }
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const dx = (cx + i + 0.5) * cm - ear.x,
          dz = (cz + j + 0.5) * cm - ear.z,
          away = Math.max(0, Math.hypot(dx, dz) - cm / 2)
        if (away < best.away && wet(cx + i, cz + j)) best = { dx, dz, away }
      }
    if (best.away < WATER_REACH) out.water = place(ear, best.dx, best.dz, best.away, WATER_REACH, 15)
    return out
  }
  const across = riverCenter(spec, ear.x) - ear.z,
    river = place(ear, 0, across, Math.max(0, Math.abs(across) - RIVER_HALF), WATER_REACH, 15),
    c = lakeCentre(spec),
    lake = place(ear, c.x - ear.x, c.z - ear.z, Math.max(0, Math.hypot(c.x - ear.x, c.z - ear.z) - LAKE_RADIUS), WATER_REACH, LAKE_RADIUS)
  lake.gain *= 0.35 // Still water only laps.
  out.water = river.gain > lake.gain ? river : lake
  const rock = rocksOf(spec).find((r) => r.kind === 'fall')
  if (rock) {
    // The noise comes from the pool at the foot of the wall.
    const dx = rock.x - Math.sin(rock.angle) * rock.w * 0.44 - ear.x,
      dz = rock.z - Math.cos(rock.angle) * rock.w * 0.44 - ear.z
    out.fall = place(ear, dx, dz, Math.hypot(dx, dz), FALL_REACH, 40)
  }
  return out
}

// Bird calls as [start s, length s, from Hz, to Hz].
const CALLS: [number, number, number, number][][] = [
  [0, 0.34, 0.68].flatMap((t): [number, number, number, number][] => [[t, 0.13, 4300, 4100], [t + 0.16, 0.14, 3250, 3150]]),
  Array.from({ length: 9 }, (_, i): [number, number, number, number] => [i * 0.075, 0.055, 3600 - i * 90, 4500 - i * 110]),
  [[0, 0.22, 2500, 3300], [0.3, 0.12, 3500, 2900], [0.46, 0.3, 3100, 2200]],
]

// D-94: wind, leaves, birds, crickets, water, waterfall and the showers of the planet, all synthetic like the machine loops.
export class Ambience {
  private readonly gate: GainNode
  private readonly wind: GainNode
  private readonly leaves: GainNode
  private readonly crickets: GainNode
  private readonly rain: GainNode
  private readonly water: { gain: GainNode; pan: StereoPannerNode }
  private readonly fall: { gain: GainNode; pan: StereoPannerNode }
  private readonly haze: BiquadFilterNode
  private nextBird = 0

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode) {
    this.gate = this.gain(0, out)
    const noise = this.noise()
    this.wind = this.gain(0, this.gate)
    const gusts = this.gain(0.7, this.wind),
      body = this.filter('lowpass', 420, gusts)
    this.play(noise, 1, body)
    this.sway(0.071, 0.3, gusts.gain)
    this.sway(0.113, 160, body.frequency)
    this.leaves = this.gain(0, this.gate)
    const rustle = this.gain(0.55, this.leaves)
    this.play(noise, 1.13, this.filter('bandpass', 3400, rustle, 0.6))
    this.sway(0.071, 0.25, rustle.gain)
    this.sway(0.29, 0.2, rustle.gain)
    this.water = this.source()
    const ripple = this.gain(0.8, this.water.gain)
    this.play(noise, 0.91, this.filter('bandpass', 750, ripple, 0.7))
    this.sway(0.37, 0.15, ripple.gain)
    this.sway(0.83, 0.1, ripple.gain)
    this.rain = this.gain(0, this.gate)
    this.play(noise, 1.37, this.filter('bandpass', 2300, this.rain, 0.9))
    this.fall = this.source()
    // Air takes the hiss away with distance: far off only the rumble is left.
    this.haze = this.filter('lowpass', 500, this.fall.gain)
    this.play(noise, 0.83, this.haze)
    this.play(noise, 1.21, this.haze)
    this.crickets = this.gain(0, this.gate)
    for (const [hz, rate, side] of [[4350, 1, -0.5], [4720, 0.87, 0.6]]) {
      const pan = ctx.createStereoPanner(),
        beat = this.gain(0, pan),
        tone = ctx.createOscillator()
      pan.pan.value = side
      pan.connect(this.crickets)
      tone.frequency.value = hz
      tone.connect(beat)
      tone.start()
      this.play(this.chirps(), rate, beat.gain)
    }
  }

  // `rain`: how hard it rains, 0..1; the birds wait for its end.
  // `works`: how close the next running machine is, 0..1. The machines are quiet, so wind and animals step back for them.
  update(spec: WorldSpec, ear: Ear, night: number, works = 0, rain = 0) {
    const s = surroundings(spec, ear, night),
      now = this.ctx.currentTime,
      open = 1 - 0.7 * works,
      to = (p: AudioParam, v: number, tau: number) => p.setTargetAtTime(v, now, tau)
    to(this.gate.gain, 1, 0.3)
    // Biomes change from one cell to the next; the sound follows slowly.
    to(this.wind.gain, s.wind * open * 0.03, 1.5)
    to(this.leaves.gain, s.leaves * open * 0.02, 1.5)
    to(this.rain.gain, rain * 0.09, 0.6)
    to(this.crickets.gain, s.crickets * open * 0.005, 1.5)
    to(this.water.gain.gain, s.water.gain * 0.08, 0.25)
    to(this.water.pan.pan, s.water.pan, 0.1)
    to(this.fall.gain.gain, s.fall.gain * 0.17, 0.25)
    to(this.fall.pan.pan, s.fall.pan, 0.1)
    to(this.haze.frequency, 350 + 5500 * s.fall.gain, 0.25)
    if (s.birds <= 0 || rain > 0.3) this.nextBird = 0
    else if (!this.nextBird) this.nextBird = now + 1 + Math.random() * 4
    else if (now >= this.nextBird) {
      this.sing(now, (0.012 + 0.018 * Math.random()) * open)
      this.nextBird = now + (3 + Math.random() * 7) / s.birds
    }
  }
  // In menus the factory and its surroundings are silent.
  rest() {
    this.gate.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15)
    this.nextBird = 0
  }

  private sing(now: number, peak: number) {
    const pan = this.ctx.createStereoPanner(),
      voice = this.ctx.createOscillator(),
      g = this.gain(0, pan),
      pitch = 0.88 + Math.random() * 0.24,
      call = CALLS[Math.floor(Math.random() * CALLS.length)]
    pan.pan.value = Math.random() * 1.6 - 0.8
    pan.connect(this.gate)
    voice.connect(g)
    let end = now
    for (const [at, length, from, to] of call) {
      const t = now + at
      end = t + length
      voice.frequency.setValueAtTime(from * pitch, t)
      voice.frequency.linearRampToValueAtTime(to * pitch, end)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(peak, t + length * 0.3)
      g.gain.linearRampToValueAtTime(0, end)
    }
    voice.onended = () => {
      voice.disconnect()
      g.disconnect()
      pan.disconnect()
    }
    voice.start(now)
    voice.stop(end + 0.02)
  }

  private gain(value: number, into: AudioNode) {
    const g = this.ctx.createGain()
    g.gain.value = value
    g.connect(into)
    return g
  }
  private filter(type: BiquadFilterType, hz: number, into: AudioNode, q = 0.5) {
    const f = this.ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = hz
    f.Q.value = q
    f.connect(into)
    return f
  }
  private source() {
    const pan = this.ctx.createStereoPanner()
    pan.connect(this.gate)
    return { gain: this.gain(0, pan), pan }
  }
  private sway(hz: number, depth: number, target: AudioParam) {
    const o = this.ctx.createOscillator(),
      g = this.ctx.createGain()
    o.frequency.value = hz
    g.gain.value = depth
    o.connect(g).connect(target)
    o.start()
  }
  // Different rates keep the layers from repeating together.
  private play(buffer: AudioBuffer, rate: number, into: AudioNode | AudioParam) {
    const s = this.ctx.createBufferSource()
    s.buffer = buffer
    s.loop = true
    s.playbackRate.value = rate
    if (into instanceof AudioParam) s.connect(into)
    else s.connect(into)
    s.start(0, rate) // Same buffer, other place.
  }
  // Nine seconds of pink noise; the end fades into the start, so the loop has no click.
  private noise() {
    const rate = this.ctx.sampleRate,
      n = rate * 9,
      fade = Math.round(rate / 4),
      raw = new Float32Array(n + fade)
    let a = 0,
      b = 0,
      c = 0
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1
      a = 0.99765 * a + w * 0.099046
      b = 0.963 * b + w * 0.2965164
      c = 0.57 * c + w * 1.0526913
      raw[i] = (a + b + c + w * 0.1848) * 0.2
    }
    const buffer = this.ctx.createBuffer(1, n, rate),
      d = buffer.getChannelData(0)
    d.set(raw.subarray(0, n))
    for (let i = 0; i < fade; i++) d[i] = raw[i] * Math.sqrt(i / fade) + raw[n + i] * Math.sqrt(1 - i / fade)
    return buffer
  }
  // Loudness of one cricket: three short pulses, then a rest.
  private chirps() {
    const rate = this.ctx.sampleRate,
      buffer = this.ctx.createBuffer(1, Math.round(rate * 0.9), rate),
      d = buffer.getChannelData(0),
      pulse = Math.round(rate * 0.035)
    for (const at of [0, 0.055, 0.11]) for (let i = 0; i < pulse; i++) d[Math.round(at * rate) + i] = Math.sin((Math.PI * i) / pulse) ** 2
    return buffer
  }
}
