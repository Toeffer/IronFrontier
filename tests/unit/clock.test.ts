import { expect, it } from 'vitest'
import { TickClock } from '../../src/core/clock'
it('T11 begrenzt Nachholen und verwirft angefangene Pauseintervalle', () => {
  const clock = new TickClock()
  let ticks = 0
  for (const ms of [33, 33, 34, 90]) clock.advance(ms, () => ticks++)
  expect(ticks).toBe(1)
  clock.reset()
  clock.advance(10, () => ticks++)
  expect(ticks).toBe(1)
  clock.advance(1020, () => ticks++)
  expect([ticks, clock.dropped, clock.remainder]).toEqual([6, 5, 30])
})
