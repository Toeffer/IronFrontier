// Orientation probe: where does the arrow's front (cyan bar, model +z in IF coordinates) land in Babylon?
import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader.js'
import '@babylonjs/loaders/glTF/2.0/index.js'
const engine = new NullEngine()
const scene = new Scene(engine)
const data = new Uint8Array(readFileSync(process.argv[2]))
const c = await LoadAssetContainerAsync(data, scene, { pluginExtension: '.glb' })
c.addAllToScene()
for (const m of scene.meshes) {
  if (!m.getTotalVertices()) continue
  m.computeWorldMatrix(true)
  const b = m.getBoundingInfo().boundingBox
  const name = m.material?.name
  if (name === 'IF_cyan') console.log('cyan bar centre (Babylon world):', b.centerWorld.asArray().map((v) => +v.toFixed(2)))
}
