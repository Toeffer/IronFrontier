export class TickClock {
  remainder = 0
  dropped = 0
  reset() {
    this.remainder = 0
  }
  advance(elapsedMs: number, step: () => void) {
    this.remainder += Math.max(0, elapsedMs)
    const due = Math.floor(this.remainder / 100)
    this.remainder -= due * 100
    this.dropped += Math.max(0, due - 5)
    for (let i = 0; i < Math.min(5, due); i++) step()
  }
}
