import { Ambience } from './ambience'
import { MachinePool } from './machines'
import { ToolSound } from './tools'

export class Sound {
  private context: AudioContext | null = null
  private gain: GainNode | null = null
  private hum: GainNode | null = null
  private busMachine: GainNode | null = null
  private busUi: GainNode | null = null
  private busNature: GainNode | null = null
  private warnedAt = -Infinity
  private alertedAt = -Infinity
  machines: MachinePool | null = null
  nature: Ambience | null = null
  private tools: ToolSound | null = null
  volume = 0.45
  machineVolume = 0.8
  uiVolume = 1
  ambientVolume = 0.7
  mute = false
  unlock() {
    try {
      if (!this.context) {
        const c = new AudioContext(),
          gain = c.createGain(),
          busMachine = c.createGain(),
          busUi = c.createGain(),
          busNature = c.createGain()
        gain.connect(c.destination)
        busMachine.connect(gain)
        busUi.connect(gain)
        busNature.connect(gain)
        this.context = c
        this.gain = gain
        this.busMachine = busMachine
        this.busUi = busUi
        this.busNature = busNature
        const drone = c.createOscillator(),
          hum = c.createGain()
        drone.frequency.value = 55
        drone.type = 'triangle'
        hum.gain.value = 0
        drone.connect(hum).connect(busMachine)
        drone.start()
        this.hum = hum
        this.machines = new MachinePool(c, busMachine, () => this.mute || (typeof document !== 'undefined' && document.hidden))
        this.nature = new Ambience(c, busNature)
        this.tools = new ToolSound(c, busUi)
      }
      void this.context.resume().catch(() => {})
      this.update()
    } catch {
      /* Audio is optional when unavailable. */
    }
  }
  update() {
    if (this.gain && this.context) {
      const now = this.context.currentTime
      this.gain.gain.setTargetAtTime(this.mute ? 0 : this.volume, now, 0.03)
      this.busMachine?.gain.setTargetAtTime(this.machineVolume, now, 0.03)
      this.busUi?.gain.setTargetAtTime(this.uiVolume, now, 0.03)
      this.busNature?.gain.setTargetAtTime(this.ambientVolume, now, 0.03)
    }
  }
  ambient(level: number) {
    if (this.hum && this.context)
      this.hum.gain.setTargetAtTime(level * 0.032, this.context.currentTime, 0.15)
  }
  tone(kind: 'build' | 'remove' | 'ui') {
    const c = this.context
    if (!c || !this.busUi || this.mute) return
    const oscillator = c.createOscillator(),
      g = c.createGain(),
      now = c.currentTime
    oscillator.type = kind === 'ui' ? 'sine' : 'triangle'
    oscillator.frequency.setValueAtTime(kind === 'build' ? 180 : kind === 'remove' ? 280 : 470, now)
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'build' ? 510 : 95, now + 0.115)
    g.gain.setValueAtTime(0.12, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
    oscillator.connect(g).connect(this.busUi)
    oscillator.onended = () => {
      oscillator.disconnect()
      g.disconnect()
    }
    oscillator.start()
    oscillator.stop(now + 0.15)
  }
  // D-109: the hand tools. breaker and drill last as long as one gesture, reel is the start of a line, lock and release its ends.
  tool(kind: 'breaker' | 'drill' | 'reel' | 'lock' | 'release') {
    if (!this.tools || this.mute) return
    if (kind === 'drill') this.tools.push()
    else this.tools[kind]()
  }
  // Soft rising two-note chime: research or phase completed.
  done() {
    this.notes([660, 880], 0.12, 'sine', 0.1)
  }
  // Low double pulse, at most one per 3 s.
  warn() {
    const c = this.context
    if (!c || c.currentTime - this.warnedAt < 3) return
    this.warnedAt = c.currentTime
    this.notes([150, 150], 0.2, 'triangle', 0.14)
  }
  // D-79 D: a new warning group: a short falling two-note call, at most one per 10 s.
  alert() {
    const c = this.context
    if (!c || c.currentTime - this.alertedAt < 10) return
    this.alertedAt = c.currentTime
    this.notes([523, 392], 0.12, 'triangle', 0.08)
  }
  private notes(pitches: number[], step: number, type: OscillatorType, peak: number) {
    const c = this.context
    if (!c || !this.busUi || this.mute) return
    pitches.forEach((hz, i) => {
      const oscillator = c.createOscillator(),
        g = c.createGain(),
        start = c.currentTime + i * step
      oscillator.type = type
      oscillator.frequency.value = hz
      g.gain.setValueAtTime(peak, start)
      g.gain.exponentialRampToValueAtTime(0.001, start + step * 0.6)
      oscillator.connect(g).connect(this.busUi!)
      oscillator.onended = () => {
        oscillator.disconnect()
        g.disconnect()
      }
      oscillator.start(start)
      oscillator.stop(start + step)
    })
  }
  dispose() {
    void this.context?.close().catch(() => {})
  }
}
