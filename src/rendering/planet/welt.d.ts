import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type { Scene } from '@babylonjs/core/scene'
import type { PlanetGround } from '../../core/planet-ground'

export class PlanetWelt {
  constructor(scene: Scene, ground: PlanetGround, shadow: ShadowGenerator)
  load(): Promise<this>
  belege(cells: Iterable<readonly [number, number]>): void
  alles(): Promise<void>
  bereit(): boolean
  zeige(shown: boolean): void
  update(eye: Vector3, phase: number | null, day: number, dt: number): { sun: Vector3; height: number; night: number; rain: number }
  nach(): void
  stoss(x: number, z: number): boolean
}
