export class Sound {
  private context: AudioContext | null = null
  private gain: GainNode | null = null
  private hum: GainNode | null = null
  private warnedAt = -Infinity
  volume = 0.45
  mute = false
  unlock() {
    try {
      if (!this.context) {
        const c = new AudioContext(),
          gain = c.createGain()
        gain.connect(c.destination)
        this.context = c
        this.gain = gain
        const drone = c.createOscillator(),
          hum = c.createGain()
        drone.frequency.value = 55
        drone.type = 'triangle'
        hum.gain.value = 0
        drone.connect(hum).connect(gain)
        drone.start()
        this.hum = hum
      }
      void this.context.resume().catch(() => {})
      this.update()
    } catch {
      /* Audio is optional when unavailable. */
    }
  }
  update() {
    if (this.gain && this.context)
      this.gain.gain.setTargetAtTime(this.mute ? 0 : this.volume, this.context.currentTime, 0.03)
  }
  ambient(level: number) {
    if (this.hum && this.context)
      this.hum.gain.setTargetAtTime(level * 0.032, this.context.currentTime, 0.15)
  }
  tone(kind: 'build' | 'remove' | 'ui') {
    const c = this.context
    if (!c || !this.gain || this.mute) return
    const oscillator = c.createOscillator(),
      g = c.createGain(),
      now = c.currentTime
    oscillator.type = kind === 'ui' ? 'sine' : 'triangle'
    oscillator.frequency.setValueAtTime(kind === 'build' ? 180 : kind === 'remove' ? 280 : 470, now)
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'build' ? 510 : 95, now + 0.115)
    g.gain.setValueAtTime(0.12, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
    oscillator.connect(g).connect(this.gain)
    oscillator.onended = () => {
      oscillator.disconnect()
      g.disconnect()
    }
    oscillator.start()
    oscillator.stop(now + 0.15)
  }
  impact() {
    this.notes([125, 83], 0.045, 'triangle', 0.31)
    this.notes([1872, 2310], 0.075, 'sine', 0.055)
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
  private notes(pitches: number[], step: number, type: OscillatorType, peak: number) {
    const c = this.context
    if (!c || !this.gain || this.mute) return
    pitches.forEach((hz, i) => {
      const oscillator = c.createOscillator(),
        g = c.createGain(),
        start = c.currentTime + i * step
      oscillator.type = type
      oscillator.frequency.value = hz
      g.gain.setValueAtTime(peak, start)
      g.gain.exponentialRampToValueAtTime(0.001, start + step * 0.6)
      oscillator.connect(g).connect(this.gain!)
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
