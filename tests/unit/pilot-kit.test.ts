import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { catalog, kinds } from '../../src/data/catalog'
import { conceptLampSpot } from '../../src/rendering/concept'
import { pilotMaterials } from '../../src/rendering/pilot-kit'
import { pilotKinds, pilotRig } from '../../src/rendering/pilot-models'
import { vehicleNames, vehicleRig } from '../../src/rendering/pilot-transport'

it('Bausatz deckt alle Gebäude außer dem Miner ab', () => {
  expect(kinds.filter((k) => !pilotKinds.includes(k))).toEqual(['miner'])
})
it('Bausatzmodelle bleiben im Grundriss, im Dreiecksbudget und tragen ihre Statuslampe', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine),
      materials = pilotMaterials(scene),
      faults: string[] = []
    for (const kind of pilotKinds)
      for (const left of [false, true]) {
        const near = pilotRig(kind, left)!,
          far = pilotRig(kind, left, '', true)!,
          half = catalog[kind].size * 2 + 0.1
        for (const [name, rig] of [['nah', near], ['fern', far]] as const) {
          const mesh = rig.build(scene, kind, materials),
            { minimum, maximum } = mesh.getBoundingInfo().boundingBox
          if (!mesh.getVerticesData('position')!.every(Number.isFinite)) faults.push(kind + ' ' + name + ' Zahlen')
          if (minimum.y < -0.1 || Math.max(-minimum.x, -minimum.z, maximum.x, maximum.z) > half) faults.push(kind + ' ' + name + ' Grundriss ' + [minimum, maximum].map((v) => [v.x, v.y, v.z].map((n) => n.toFixed(2))).join(' bis '))
          mesh.dispose()
        }
        if (near.triangles > 10000 || far.triangles > 3500 || far.triangles > near.triangles) faults.push(kind + ' Dreiecke ' + near.triangles + '/' + far.triangles)
        if (conceptLampSpot.has(kind) && !near.lampAt) faults.push(kind + ' Lampe')
      }
    for (const name of vehicleNames) if (vehicleRig(name).triangles > 3000) faults.push(name)
    expect(faults).toEqual([])
  } finally {
    engine.dispose()
  }
})
