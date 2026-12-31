import { afterEach, expect, it, vi } from 'vitest'
import { blowTimes, drillTimes, ToolSound } from '../../src/audio/tools'
import { Sound } from '../../src/audio/sound'

afterEach(() => vi.unstubAllGlobals())

// Notes when every source starts and stops, and the highest value any gain is asked for.
function recorder() {
  const starts: number[] = [],
    stops: number[] = [],
    levels: number[] = [],
    param = () => ({ value: 0, setValueAtTime: (v: number) => levels.push(v), exponentialRampToValueAtTime: (v: number) => levels.push(v), setTargetAtTime: () => {} }),
    node = () => ({ gain: param(), frequency: param(), Q: param(), type: '', connect: (n: unknown) => n, disconnect: () => {}, start: (t = 0) => starts.push(t), stop: (t = 0) => stops.push(t) }),
    context = { currentTime: 10, sampleRate: 100, createBuffer: () => ({ getChannelData: () => new Float32Array(100) }), createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: () => ({ ...node(), buffer: null }) }
  return { starts, stops, levels, context: context as unknown as BaseAudioContext, sound: new ToolSound(context as unknown as BaseAudioContext, node() as unknown as AudioNode) }
}

it('der Presslufthammer schlägt zu den gezeigten Hüben und endet mit der Geste', () => {
  const { starts, stops, sound } = recorder()
  sound.breaker()
  for (const t of blowTimes) expect(starts.some((s) => Math.abs(s - 10 - t) < 1e-9)).toBe(true)
  expect(Math.min(...starts)).toBeGreaterThanOrEqual(10)
  expect(Math.max(...stops)).toBeLessThan(10.5)
})

it('jeder Ton endet von selbst, nur der Motor des Bohrers läuft weiter und wird leise', () => {
  for (const kind of ['breaker', 'reel', 'lock', 'release'] as const) {
    const { starts, stops, sound } = recorder()
    sound[kind]()
    expect(stops.length, kind).toBe(starts.length)
  }
  const { starts, stops, sound } = recorder()
  sound.push()
  const motor = starts.length - stops.length
  expect(motor).toBeGreaterThan(0)
  sound.push()
  expect(starts.length - stops.length).toBe(motor)
  sound.dispose()
  expect(starts.length).toBe(stops.length)
  expect(drillTimes.end).toBeGreaterThan(drillTimes.out)
})

it('ohne Tonausgabe bleibt das Werkzeug stumm', () => {
  expect(() => new Sound().tool('breaker')).not.toThrow()
})
