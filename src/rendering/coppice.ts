import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import '@babylonjs/core/Meshes/instancedMesh'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ground } from '../core/terrain-access'
import { standsOf } from '../simulation/fieldwork'
import type { SessionWorld } from '../simulation/objectives'
import { Color3, CreateIcoSphere, Mesh } from './landscape'

// V0.10 B04: der Niederwald hängt an der Abschnittslebensdauer. Jede Staude ist eine Instanz des gemeinsamen
// Modells und entsteht nur, solange ihr Abschnitt in Sicht ist; beim Verlassen wird sie entsorgt und beim
// Zurückkehren neu gesetzt. Ernte und Nachwachsen stehen allein in der Simulation (w.work.cuts, w.at); die
// Darstellung liest sie nur und schreibt nie hinein.
export type StandView = { includes(x: number, z: number): boolean }

export class Coppice {
  private readonly template: Mesh
  // V0.10 E01: die Standorte gehören zur geladenen Welt (Bestand: feste Liste, 'world': aus dem Biom). Wechselt die
  // Welt, werden alte Instanzen entsorgt und die Liste neu aufgebaut.
  private plants: (AbstractMesh | null)[] = []
  private list: readonly (readonly [number, number])[] | null = null
  // Echte Erzeugungen und Freigaben (Protokoll für Tests und B09).
  built = 0
  disposed = 0

  constructor(private readonly scene: Scene, pilot = false) {
    const materials = (pilot ? ['#44592f', '#6f8a35', '#a3ab4c'] : ['#496134', '#89a838', '#ced957']).map((hex) => {
      const m = new StandardMaterial('Niederwald', scene)
      m.diffuseColor = Color3.FromHexString(hex)
      m.specularColor = Color3.Black()
      return m
    })
    const parts = Array.from({ length: 14 }, (_, i) => {
      const leaf = CreateIcoSphere('Blatt', { subdivisions: 1, flat: true }, scene)
      const a = i * 2.4,
        r = i < 9 ? 0.62 : 0.28
      leaf.scaling.set(0.19, i < 9 ? 0.54 : 0.69, 0.09)
      leaf.position.set(Math.sin(a) * r, i < 9 ? 0.29 : 0.58, Math.cos(a) * r)
      leaf.rotation.set(i < 9 ? 0.98 : 0.36, a, 0)
      leaf.material = materials[i < 6 ? 0 : i < 11 ? 1 : 2]
      return leaf
    })
    this.template = Mesh.MergeMeshes(parts, true, false, undefined, false, true)!
    this.template.name = 'Niederwald'
    this.template.metadata = { ground: true }
    this.template.setEnabled(false)
    this.template.isPickable = false
  }

  private plant(x: number, z: number, spec: SessionWorld['spec']): AbstractMesh {
    const m = this.template.createInstance('Niederwald'),
      px = x * 4 + 2,
      pz = z * 4 + 2
    m.position.set(px, ground(spec, px, pz), pz)
    m.metadata = { ground: true }
    this.built++
    return m
  }

  active(): number {
    return this.plants.reduce((n, m) => n + (m ? 1 : 0), 0)
  }
  // Für Prüfungen: die Instanz eines Standorts (oder null) und ob sie gerade steht.
  instance(i: number): AbstractMesh | null {
    return this.plants[i] ?? null
  }
  visible(i: number): boolean {
    return Boolean(this.plants[i]?.isEnabled())
  }

  // view: Zellen, deren Abschnitt gerade in Sicht ist (ohne Ansicht gilt jeder Standort als sichtbar).
  update(w: SessionWorld | null, view?: StandView) {
    const list = w ? standsOf(w.spec) : (this.list ?? [])
    if (list !== this.list) {
      for (const m of this.plants) {
        if (!m) continue
        m.dispose()
        this.disposed++
      }
      this.plants = list.map(() => null)
      this.list = list
    }
    list.forEach(([x, z], i) => {
      const wanted = Boolean(w && (!view || view.includes(x, z))),
        current = this.plants[i]
      if (!wanted) {
        if (current) {
          current.dispose()
          this.plants[i] = null
          this.disposed++
        }
        return
      }
      const m = current ?? (this.plants[i] = this.plant(x, z, w!.spec))
      m.setEnabled(Boolean(w!.foundations && w!.work.cuts[i] <= w!.tick && !w!.at(x, z)))
    })
  }
}
