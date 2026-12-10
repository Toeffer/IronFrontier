import { expect, it } from 'vitest'
import { advanceMotorTest, type MotorTest } from '../../src/simulation/objectives'

const fresh = (): MotorTest => ({ start: null, count: 0, streak: 0 })
// Runs the test over ticks from..to; motorsAt gives the motors finished on each tick.
function feed(t: MotorTest, from: number, to: number, motorsAt: (tick: number) => number = () => 0) {
  for (let tick = from; tick <= to; tick++) advanceMotorTest(t, tick, motorsAt(tick))
}
const motorsOn = (ticks: number[]) => (tick: number) => ticks.filter((x) => x === tick).length

it('Motortest wartet auf den ersten Motor', () => {
  const t = fresh()
  feed(t, 0, 5000)
  expect(t).toEqual(fresh())
})

it('ein Fenster mit fünf Motoren besteht, das nächste beginnt sofort', () => {
  const t = fresh()
  feed(t, 0, 3100, motorsOn([100, 200, 300, 400, 500]))
  expect(t).toEqual({ start: 3100, count: 0, streak: 1 })
})

it('weniger als fünf Motoren setzen die Serie zurück, der nächste Motor startet neu', () => {
  const t = fresh()
  feed(t, 0, 3100, motorsOn([100, 200, 300, 400]))
  expect(t).toEqual({ start: null, count: 0, streak: 0 })
  feed(t, 3101, 3200, motorsOn([3200]))
  expect(t).toEqual({ start: 3200, count: 1, streak: 0 })
})

it('zwei bestandene Fenster in Folge ergeben Serie 2 und halten keine offene Zeit', () => {
  const t = fresh()
  feed(t, 0, 3100, motorsOn([100, 200, 300, 400, 500]))
  feed(t, 3101, 6100, motorsOn([3200, 3300, 3400, 3500, 3600]))
  expect(t).toEqual({ start: null, count: 0, streak: 2 })
  feed(t, 6101, 7000, motorsOn([6500]))
  expect(t).toEqual({ start: null, count: 0, streak: 2 })
})

it('ein Motor genau an der Fenstergrenze zählt ins nächste Fenster', () => {
  const t = fresh()
  feed(t, 0, 3099, motorsOn([100, 200, 300, 400, 500]))
  feed(t, 3100, 3100, motorsOn([3100]))
  expect(t).toEqual({ start: 3100, count: 1, streak: 1 })
})
