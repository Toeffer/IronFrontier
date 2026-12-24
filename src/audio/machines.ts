import type { WorldSpec } from '../core/world-spec'
import type { Signal } from '../rendering/animated'
import { centreOf } from '../simulation/inspector'
import type { Building } from '../simulation/world'

// D-79 D: 'jam' is a stalled machine, 'truck' and 'train' are moving vehicles.
export type SoundClass = 'drill' | 'furnace' | 'press' | 'generator' | 'generic' | 'jam' | 'truck' | 'train'

const classes = new Map<string, SoundClass>([
  ['miner', 'drill'],
  ['fuel_miner', 'drill'],
  ['water_pump', 'drill'],
  ['oil_pump', 'drill'],
  ['smelter', 'furnace'],
  ['coke_oven', 'furnace'],
  ['steelworks', 'furnace'],
  ['silicon_furnace', 'furnace'],
  ['aluminum_plant', 'furnace'],
  ['alloy_foundry', 'furnace'],
  ['constructor', 'press'],
  ['assembler', 'press'],
  ['electronics_assembler', 'press'],
  ['generator', 'generator'],
  ['coal_generator', 'generator'],
  ['reactor', 'generator'],
])

// Base level per class; the distance falloff multiplies it.
const baseLevel: Record<SoundClass, number> = { drill: 0.06, furnace: 0.05, press: 0.07, generator: 0.05, generic: 0.05, jam: 0.03, truck: 0.06, train: 0.08 }
const voiceCount = 6
const reach = 24
const fadeSeconds = 0.15

export function soundClass(kind: string): SoundClass {
  return classes.get(kind) ?? 'generic'
}
// Power plants and pumps run without a job; other jobless kinds with a green lamp (valves, homes) stay silent.
export const sounds = (b: Building, sig: Signal | null) => sig === 'work' && (Boolean(b.job) || classes.has(b.kind))
// D-79 D: knock times of the jam loop in seconds (3.7 s long), uneven on purpose so it never reads as a working rhythm.
export const jamKnocks = [0, 1.3, 2.05]
export const jamLoop = 3.7
// D-79 D: warning reasons that were not there at the last check. The first check only learns the current set.
export function freshWarnings(previous: ReadonlySet<string> | null, current: ReadonlySet<string>) {
  return previous ? [...current].filter((r) => !previous.has(r)) : []
}

// Nearest candidates within range fill the slots. A candidate keeps the slot it had in `previous` while it stays in the set.
export function pickVoices<T extends { x: number; z: number }>(
  player: { x: number; z: number },
  candidates: T[],
  max = 6,
  range = 24,
  previous: (T | null)[] = [],
): (T | null)[] {
  const near = candidates
    .map((c) => ({ c, d: Math.hypot(c.x - player.x, c.z - player.z) }))
    .filter((e) => e.d <= range)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map((e) => e.c)
  const slots = Array.from({ length: max }, (_, i) => {
    const p = previous[i] ?? null
    return p && near.includes(p) ? p : null
  })
  const free = near.filter((c) => !slots.includes(c))
  return slots.map((s) => s ?? free.shift() ?? null)
}

// Attenuation (1 - d/24)^2 times the class base level; 0 from 24 m on.
export function voiceGain(d: number, cls: SoundClass) {
  return Math.max(0, 1 - d / reach) ** 2 * baseLevel[cls]
}

// dx, dz: machine minus player. Babylon: forward (sin yaw, 0, cos yaw), right (cos yaw, 0, -sin yaw); north (yaw 0) is +z.
export function voicePan(dx: number, dz: number, yaw: number) {
  const forward = dx * Math.sin(yaw) + dz * Math.cos(yaw)
  const right = dx * Math.cos(yaw) - dz * Math.sin(yaw)
  return Math.max(-0.8, Math.min(0.8, Math.sin(Math.atan2(right, forward))))
}

export type Spot = { x: number; z: number; cls: SoundClass }
type Graph = { fade: GainNode; sources: AudioScheduledSourceNode[] }
type Voice = { spot: Spot | null; cls: SoundClass; graph: Graph | null; level: GainNode; pan: StereoPannerNode }
type Plant = { sorted(): Building[]; spec: WorldSpec }
type Point = { x: number; z: number; yaw: number }

// Pooled synthetic loops for the nearest working machines. Renders nothing when no AudioContext exists.
export class MachinePool {
  private readonly voices: Voice[] = []
  private readonly spots = new WeakMap<Building, Partial<Record<SoundClass, Spot>>>()
  private readonly last = new WeakMap<Building, Signal>()
  private readonly beepAt = new WeakMap<Building, number>()
  private calls = 0
  private noise: AudioBuffer | null = null
  private thump: AudioBuffer | null = null
  private knocks = new Map<string, AudioBuffer>()

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly silenced: () => boolean,
  ) {
    for (let i = 0; i < voiceCount; i++) {
      const level = ctx.createGain(),
        pan = ctx.createStereoPanner()
      level.connect(pan).connect(out)
      this.voices.push({ spot: null, cls: 'generic', graph: null, level, pan })
    }
  }

  // Assignment runs on every 4th call; levels and pan follow the player on every call. `vehicles` are moving trucks and
  // trains as spots that the caller keeps and moves (D-79 D).
  update(world: Plant, pose: Point, signalOf: (b: Building) => Signal | null, vehicles: Spot[] = []) {
    if (this.silenced()) {
      this.rest()
      return
    }
    const now = this.ctx.currentTime
    if (this.calls++ % 4 === 0) this.assign(world, pose, signalOf, now, vehicles)
    for (const v of this.voices) {
      if (!v.spot) continue
      const dx = v.spot.x - pose.x,
        dz = v.spot.z - pose.z
      v.level.gain.setTargetAtTime(voiceGain(Math.hypot(dx, dz), v.spot.cls), now, 0.05)
      v.pan.pan.setTargetAtTime(voicePan(dx, dz, pose.yaw), now, 0.05)
    }
  }

  private assign(world: Plant, pose: Point, signalOf: (b: Building) => Signal | null, now: number, vehicles: Spot[]) {
    const candidates: Spot[] = [...vehicles]
    for (const b of world.sorted()) {
      const { x, z } = centreOf(b, world.spec)
      if (Math.hypot(x - pose.x, z - pose.z) > reach) {
        this.last.delete(b)
        continue
      }
      const sig = signalOf(b)
      if (!sig) continue
      const prev = this.last.get(b)
      this.last.set(b, sig)
      // D-79 D: a short power-down when a building turns into an error within reach, at most once per 10 s.
      if (sig === 'error' && prev && prev !== 'error' && now - (this.beepAt.get(b) ?? -Infinity) >= 10) {
        this.beepAt.set(b, now)
        this.powerDown(now)
      }
      if (sounds(b, sig)) candidates.push(this.spot(b, x, z, soundClass(b.kind)))
      // D-79 D: a stalled production machine knocks quietly.
      else if (sig === 'warn' && (b.recipe || classes.has(b.kind))) candidates.push(this.spot(b, x, z, 'jam'))
    }
    const next = pickVoices(pose, candidates, voiceCount, reach, this.voices.map((v) => v.spot))
    this.voices.forEach((v, i) => {
      const spot = next[i] ?? null
      if (spot === v.spot) return
      // A voice that keeps its class keeps its loop running; a class change rebuilds it.
      if (!spot || spot.cls !== v.cls || !v.graph) {
        if (v.graph) this.release(v.graph)
        v.graph = spot ? this.build(spot.cls, v.level) : null
      }
      v.spot = spot
      v.cls = spot?.cls ?? 'generic'
    })
  }

  private spot(b: Building, x: number, z: number, cls: SoundClass): Spot {
    let byClass = this.spots.get(b)
    if (!byClass) this.spots.set(b, (byClass = {}))
    return (byClass[cls] ??= { x, z, cls })
  }

  private build(cls: SoundClass, into: AudioNode): Graph {
    const c = this.ctx,
      sources: AudioScheduledSourceNode[] = [],
      fade = c.createGain(),
      t = c.currentTime
    fade.gain.setValueAtTime(0, t)
    fade.gain.linearRampToValueAtTime(1, t + fadeSeconds)
    fade.connect(into)
    const bus = (peak: number) => {
      const g = c.createGain()
      g.gain.value = peak
      g.connect(fade)
      return g
    }
    const osc = (type: OscillatorType, hz: number, peak: number, dest: AudioNode) => {
      const o = c.createOscillator(),
        g = c.createGain()
      o.type = type
      o.frequency.value = hz
      g.gain.value = peak
      o.connect(g).connect(dest)
      o.start()
      sources.push(o)
    }
    const lfo = (hz: number, depth: number, target: AudioParam) => {
      const o = c.createOscillator(),
        g = c.createGain()
      o.frequency.value = hz
      g.gain.value = depth
      o.connect(g).connect(target)
      o.start()
      sources.push(o)
    }
    const loopInto = (dest: AudioNode, buffer: AudioBuffer) => {
      const s = c.createBufferSource()
      s.buffer = buffer
      s.loop = true
      s.connect(dest)
      s.start()
      sources.push(s)
    }
    const noiseInto = (dest: AudioNode, type: BiquadFilterType, hz: number, q: number) => {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter()
      s.buffer = this.noiseBuffer()
      s.loop = true
      f.type = type
      f.frequency.value = hz
      f.Q.value = q
      s.connect(f).connect(dest)
      s.start()
      sources.push(s)
    }
    switch (cls) {
      case 'drill': {
        const a = bus(0.5)
        noiseInto(a, 'bandpass', 900, 2)
        lfo(7, 0.3, a.gain)
        break
      }
      case 'furnace': {
        const a = bus(0.6)
        noiseInto(a, 'lowpass', 250, 1)
        lfo(0.4, 0.2, a.gain)
        break
      }
      case 'press': {
        const s = c.createBufferSource()
        s.buffer = this.thumpBuffer()
        s.loop = true
        s.connect(fade)
        s.start()
        sources.push(s)
        noiseInto(bus(0.05), 'highpass', 4000, 0.7)
        break
      }
      case 'generator':
        osc('sine', 50, 0.5, fade)
        osc('sine', 100, 0.25, fade)
        osc('sine', 150, 0.12, fade)
        break
      case 'generic': {
        const a = bus(0.6)
        osc('triangle', 120, 1, a)
        lfo(0.3, 0.3, a.gain)
        break
      }
      case 'jam':
        loopInto(fade, this.knockBuffer('jam', jamLoop, jamKnocks, 180))
        break
      case 'truck': {
        // Engine: a low sawtooth through a lowpass, a slight surge, and tyre noise.
        const a = bus(0.7),
          f = c.createBiquadFilter()
        f.type = 'lowpass'
        f.frequency.value = 320
        f.connect(a)
        osc('sawtooth', 38, 1, f)
        lfo(2.1, 0.12, a.gain)
        noiseInto(bus(0.25), 'lowpass', 420, 0.7)
        break
      }
      case 'train':
        noiseInto(bus(0.8), 'lowpass', 160, 0.8)
        // Rail joints: two clacks per 1.2 s.
        loopInto(bus(0.6), this.knockBuffer('train', 1.2, [0, 0.18], 420))
        break
    }
    return { fade, sources }
  }

  // Fades the loop out, then stops and detaches its sources.
  private release(g: Graph) {
    const t = this.ctx.currentTime
    g.fade.gain.cancelScheduledValues(t)
    g.fade.gain.setValueAtTime(g.fade.gain.value, t)
    g.fade.gain.linearRampToValueAtTime(0, t + fadeSeconds)
    for (const s of g.sources) {
      s.stop(t + fadeSeconds)
      s.onended = () => s.disconnect()
    }
    const last = g.sources[g.sources.length - 1]
    last.onended = () => {
      last.disconnect()
      g.fade.disconnect()
    }
  }

  // Silent in menus too; the next update starts the voices again at once.
  rest() {
    this.calls = 0
    for (const v of this.voices) {
      if (v.graph) this.release(v.graph)
      v.graph = null
      v.spot = null
      v.cls = 'generic'
    }
  }

  // D-79 D: a machine winding down: a filtered sawtooth falling from 240 to 40 Hz in 0.6 s.
  private powerDown(now: number) {
    const c = this.ctx,
      o = c.createOscillator(),
      f = c.createBiquadFilter(),
      g = c.createGain()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(240, now)
    o.frequency.exponentialRampToValueAtTime(40, now + 0.6)
    f.type = 'lowpass'
    f.frequency.value = 900
    g.gain.setValueAtTime(0.05, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65)
    o.connect(f).connect(g).connect(this.out)
    o.onended = () => {
      o.disconnect()
      f.disconnect()
      g.disconnect()
    }
    o.start(now)
    o.stop(now + 0.7)
  }

  // A looped buffer with short decaying knocks at the given times, cached per name.
  private knockBuffer(name: string, seconds: number, times: number[], hz: number) {
    let b = this.knocks.get(name)
    if (!b) {
      const rate = this.ctx.sampleRate
      b = this.ctx.createBuffer(1, Math.round(rate * seconds), rate)
      const d = b.getChannelData(0)
      for (const at of times)
        for (let i = 0; i < rate * 0.12; i++) {
          const t = i / rate,
            k = Math.round(at * rate) + i
          if (k < d.length) d[k] += 0.8 * Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / 0.02)
        }
      this.knocks.set(name, b)
    }
    return b
  }

  private noiseBuffer() {
    if (!this.noise) {
      const rate = this.ctx.sampleRate,
        b = this.ctx.createBuffer(1, rate * 2, rate),
        d = b.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      this.noise = b
    }
    return this.noise
  }

  // One second long: a 70 Hz thump at the start, silence after it; looped, it gives one thump per second.
  private thumpBuffer() {
    if (!this.thump) {
      const rate = this.ctx.sampleRate,
        b = this.ctx.createBuffer(1, rate, rate),
        d = b.getChannelData(0)
      for (let i = 0; i < rate * 0.3; i++) {
        const t = i / rate
        d[i] = 0.9 * Math.sin(2 * Math.PI * 70 * t) * Math.exp(-t / 0.04)
      }
      this.thump = b
    }
    return this.thump
  }
}
