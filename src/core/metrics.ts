export function percentile(samples: number[], q: number) {
  if (!samples.length) return 0
  const sorted = [...samples].sort((a, b) => a - b)
  return sorted[Math.ceil(sorted.length * q) - 1]
}
export class Samples {
  frames: number[] = []
  ticks: number[] = []
  frame(ms: number) {
    this.frames.push(ms)
    if (this.frames.length > 360) this.frames.shift()
  }
  tick(ms: number) {
    this.ticks.push(ms)
    if (this.ticks.length > 300) this.ticks.shift()
  }
}
