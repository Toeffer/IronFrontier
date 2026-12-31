// Sounds of the hand tools, made while they are heard: breaker, hand drill, cable cassette with its coupling.
// The planets of the design lab use the same file (welt/werkzeugton.js, written by scripts/tool-sound.mjs).

// One strike of the breaker in seconds: the strokes FirstPersonView shows, then the air leaves the housing.
export const blowTimes = [0.064, 0.115, 0.166, 0.217]
const letGo = 0.25
// One push of the hand drill: up to speed, into the rock, out again.
export const drillTimes = { bite: 0.1, out: 0.22, end: 0.34 }

export class ToolSound {
  private readonly noise: AudioBuffer
  private motor: { pitch: AudioParam[]; tone: GainNode; edge: BiquadFilterNode; grind: GainNode; sources: AudioScheduledSourceNode[] } | null = null

  constructor(private readonly context: BaseAudioContext, private readonly out: AudioNode) {
    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  // A short swing of one oscillator from pitch to pitch.
  private tap(type: OscillatorType, from: number, to: number, peak: number, start: number, length: number) {
    const o = this.context.createOscillator(),
      g = this.context.createGain()
    o.type = type
    o.frequency.setValueAtTime(from, start)
    o.frequency.exponentialRampToValueAtTime(to, start + length)
    this.play(o, g, peak, start, length)
  }
  // A short burst of filtered noise.
  private burst(type: BiquadFilterType, pitch: number, q: number, peak: number, start: number, length: number) {
    const s = this.context.createBufferSource(),
      f = this.context.createBiquadFilter(),
      g = this.context.createGain()
    s.buffer = this.noise
    s.loop = true
    f.type = type
    f.frequency.value = pitch
    f.Q.value = q
    s.connect(f)
    this.play(s, g, peak, start, length, f)
  }
  private play(source: AudioScheduledSourceNode, g: GainNode, peak: number, start: number, length: number, last: AudioNode = source) {
    g.gain.value = 0 // otherwise the first sample passes at full level
    g.gain.setValueAtTime(0.0001, start)
    g.gain.exponentialRampToValueAtTime(peak, start + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, start + length)
    last.connect(g).connect(this.out)
    source.onended = () => {
      source.disconnect()
      last.disconnect()
      g.disconnect()
    }
    if ('buffer' in source) (source as AudioBufferSourceNode).start(start, Math.random() * 0.9)
    else source.start(start)
    source.stop(start + length + 0.01)
  }

  // One stroke of the chisel. force and bite (0 in the air, 1 in the rock) from 0 to 1.
  blow(after = 0, force = 1, bite = 1) {
    const at = this.context.currentTime + after,
      v = 0.93 + Math.random() * 0.14,
      loud = force * (0.82 + Math.random() * 0.18)
    this.tap('triangle', 168 * v, 58, 0.34 * loud * (0.45 + 0.55 * bite), at, 0.055)
    this.burst('bandpass', 1750 * v, 0.8, 0.3 * loud * (0.35 + 0.65 * bite), at, 0.03)
    this.tap('sine', 2380 * v, 2330 * v, 0.045 * loud, at, 0.05)
    this.tap('sine', 3730 * v, 3680 * v, 0.022 * loud, at, 0.035)
    this.burst('highpass', 5200, 0.5, 0.03 * loud, at + 0.02, 0.03)
  }
  // Compressed air that leaves the housing.
  air(after = 0) {
    this.burst('highpass', 3800, 0.4, 0.05, this.context.currentTime + after, 0.17)
  }
  // Broken stone that falls and rolls.
  crumbs(after = 0) {
    for (let i = 0; i < 5; i++)
      this.burst('bandpass', 420 + Math.random() * 1100, 2.5, 0.1 * Math.random() + 0.03, this.context.currentTime + after + 0.05 * i + Math.random() * 0.05, 0.03 + Math.random() * 0.04)
  }
  breaker() {
    blowTimes.forEach((t, i) => this.blow(t, [0.7, 0.9, 1, 0.85][i]))
    this.crumbs(0.13)
    this.air(letGo)
  }

  // The motor of the drill. speed and bite from 0 to 1; it keeps its last state until the next call.
  drill(speed: number, bite: number, after = 0, soft = 0.03) {
    const c = this.context,
      at = c.currentTime + after
    if (!this.motor) {
      if (!speed) return
      const edge = c.createBiquadFilter(),
        tone = c.createGain(),
        grind = c.createGain(),
        band = c.createBiquadFilter(),
        rough = c.createGain(),
        teeth = c.createGain(),
        voice = (type: OscillatorType, ratio: number, level: number, to: AudioNode) => {
          const o = c.createOscillator(),
            g = c.createGain()
          o.type = type
          o.frequency.value = 40 * ratio
          g.gain.value = level
          o.connect(g).connect(to)
          o.start()
          return o
        },
        rasp = c.createBufferSource()
      edge.type = 'lowpass'
      edge.frequency.value = 400
      tone.gain.value = grind.gain.value = 0
      band.type = 'bandpass'
      band.frequency.value = 2500
      band.Q.value = 0.9
      rough.gain.value = 0.6
      // The motor, a gear wheel far above it and the flutes of the bit, which cut the grinding into teeth.
      const voices = [voice('sawtooth', 1, 0.5, edge), voice('sawtooth', 1.008, 0.35, edge), voice('sine', 9.1, 0.16, tone), voice('triangle', 0.25, 0.4, teeth)]
      edge.connect(tone).connect(this.out)
      rasp.buffer = this.noise
      rasp.loop = true
      rasp.connect(band).connect(rough).connect(grind).connect(this.out)
      teeth.connect(rough.gain)
      rasp.start()
      this.motor = { pitch: voices.map((o) => o.frequency), tone, edge, grind, sources: [...voices, rasp] }
    }
    const m = this.motor,
      pitch = (46 + 104 * speed) * (1 - 0.17 * bite)
    m.pitch.forEach((p, i) => p.setTargetAtTime(pitch * [1, 1.008, 9.1, 0.25][i], at, soft))
    m.edge.frequency.setTargetAtTime(350 + 1500 * speed, at, soft)
    m.tone.gain.setTargetAtTime(0.1 * speed, at, soft)
    m.grind.gain.setTargetAtTime(0.23 * speed * bite, at, soft)
  }
  push() {
    this.drill(1, 0)
    this.drill(1, 1, drillTimes.bite)
    this.drill(0.5, 0, drillTimes.out)
    this.drill(0, 0, drillTimes.end)
    this.crumbs(drillTimes.bite + 0.04)
  }

  // One tooth of the ratchet in the cassette.
  tooth(after = 0, level = 1) {
    const at = this.context.currentTime + after,
      v = 0.94 + Math.random() * 0.12
    this.burst('bandpass', 2600 * v, 4, 0.16 * level, at, 0.014)
    this.tap('triangle', 740 * v, 520, 0.05 * level, at, 0.02)
  }
  // The cable runs off the spool, or back onto it.
  reel(back = false) {
    let t = 0.03
    for (let i = 0; i < 8; i++) {
      this.tooth(t, 0.5 + 0.07 * (back ? i : 8 - i))
      t += 0.028 + 0.005 * (back ? 8 - i : i)
    }
    this.burst('bandpass', 1300, 0.7, 0.035, this.context.currentTime + 0.02, t)
  }
  // The coupling snaps in: sleeve, latch, and the hum of the line it now carries.
  lock(after = 0) {
    const at = this.context.currentTime + after
    this.tap('triangle', 230, 118, 0.26, at, 0.07)
    this.burst('bandpass', 2100, 1.6, 0.2, at, 0.02)
    this.burst('bandpass', 3300, 2.5, 0.24, at + 0.062, 0.016)
    this.tap('triangle', 390, 300, 0.13, at + 0.062, 0.05)
    this.tap('sine', 100, 100, 0.07, at + 0.08, 0.32)
    this.tap('sine', 600, 602, 0.022, at + 0.08, 0.3)
  }
  release() {
    this.burst('bandpass', 3000, 2.5, 0.18, this.context.currentTime, 0.016)
    this.tap('triangle', 260, 340, 0.14, this.context.currentTime + 0.02, 0.05)
    this.reel(true)
  }
  dispose() {
    for (const s of this.motor?.sources ?? []) s.stop()
    this.motor = null
  }
}
