import type { Signal } from '../rendering/animated'
import type { Building } from '../simulation/world'

export type SoundClass = 'drill' | 'furnace' | 'press' | 'generator' | 'generic'

const classes = new Map<string, SoundClass>([
  ['miner', 'drill'],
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
const baseLevel: Record<SoundClass, number> = { drill: 0.06, furnace: 0.05, press: 0.07, generator: 0.05, generic: 0.05 }
const voiceCount = 6
const reach = 24
const fadeSeconds = 0.15

export function soundClass(kind: string): SoundClass {
  return classes.get(kind) ?? 'generic'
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

type Spot = { x: number; z: number; cls: SoundClass }
type Graph = { fade: GainNode; sources: AudioScheduledSourceNode[] }
type Voice = { spot: Spot | null; cls: SoundClass; graph: Graph | null; level: GainNode; pan: StereoPannerNode }
type Plant = { sorted(): Building[]; powered(b: Building): boolean }
type Point = { x: number; z: number; yaw: number }

// Pooled synthetic loops for the nearest working machines. Renders nothing when no AudioContext exists.
export class MachinePool {
  private readonly voices: Voice[] = []
  private readonly spots = new WeakMap<Building, Spot>()
  private readonly last = new WeakMap<Building, Signal>()
  private readonly beepAt = new WeakMap<Building, number>()
  private calls = 0
  private noise: AudioBuffer | null = null
  private thump: AudioBuffer | null = null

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

  // Assignment runs on every 4th call; levels and pan follow the player on every call.
  update(world: Plant, pose: Point, signalOf: (b: Building) => Signal | null) {
    if (this.silenced()) {
      this.clear()
      return
    }
    const now = this.ctx.currentTime
    if (this.calls++ % 4 === 0) this.assign(world, pose, signalOf, now)
    for (const v of this.voices) {
      if (!v.spot) continue
      const dx = v.spot.x - pose.x,
        dz = v.spot.z - pose.z
      v.level.gain.setTargetAtTime(voiceGain(Math.hypot(dx, dz), v.spot.cls), now, 0.05)
      v.pan.pan.setTargetAtTime(voicePan(dx, dz, pose.yaw), now, 0.05)
    }
  }

  private assign(world: Plant, pose: Point, signalOf: (b: Building) => Signal | null, now: number) {
    const candidates: Spot[] = []
    for (const b of world.sorted()) {
      const x = b.x * 4 + 2,
        z = b.z * 4 + 2
      if (Math.hypot(x - pose.x, z - pose.z) > reach) {
        this.last.delete(b)
        continue
      }
      const sig = signalOf(b)
      if (!sig) continue
      const prev = this.last.get(b)
      this.last.set(b, sig)
      // One soft double beep when a building turns into an error within reach, at most once per 10 s.
      if (sig === 'error' && prev && prev !== 'error' && now - (this.beepAt.get(b) ?? -Infinity) >= 10) {
        this.beepAt.set(b, now)
        this.beep(now)
      }
      if (sig === 'work' && b.job && world.powered(b)) candidates.push(this.spot(b, x, z))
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

  private spot(b: Building, x: number, z: number): Spot {
    let s = this.spots.get(b)
    if (!s) {
      s = { x, z, cls: soundClass(b.kind) }
      this.spots.set(b, s)
    }
    return s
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

  private clear() {
    for (const v of this.voices) {
      if (v.graph) this.release(v.graph)
      v.graph = null
      v.spot = null
      v.cls = 'generic'
    }
  }

  private beep(now: number) {
    const c = this.ctx
    for (let i = 0; i < 2; i++) {
      const o = c.createOscillator(),
        g = c.createGain(),
        start = now + i * 0.15
      o.type = 'sine'
      o.frequency.value = 660
      g.gain.setValueAtTime(0.04, start)
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.1)
      o.connect(g).connect(this.out)
      o.onended = () => {
        o.disconnect()
        g.disconnect()
      }
      o.start(start)
      o.stop(start + 0.12)
    }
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
