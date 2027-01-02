// The planet in the scene of the game: ground, water, plants, sky and their light (D-114).
//
// Everything of the planet keeps its true coordinates (metres, origin in the centre) below one node. In every picture that
// node is turned so that the ground under the eye lies where the flat scene has it; the buildings are bent to the same
// place by bend.ts. The two worlds are lit apart, told by the layer mask of their meshes: the planet by its own sun in
// physical numbers and through kTon, the buildings by the lights of the game.
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import '@babylonjs/loaders/glTF/2.0'
import { atlasSpot, onFace, directionOf, frameAt, scaleAt } from '../../core/sphere'
import { PLANET } from '../bend'
import { BILD } from './kern.js'
import { Erde, clamp, mix, smooth, TAU } from './mathe.js'
import { Gelaende } from './gelaende.js'
import { Dinge } from './dinge.js'
import { Tiere } from './tiere.js'
import { Himmel } from './himmel.js'
import { schatten } from './schatten.js'
import { schauer, Tropfen } from './schauer.js'
import { ORT, sicht, sonne, TAG } from './system.js'

const SPIEL = 0x02000000
// what the air of a region glows with at night, and its haze: density, colour, share of that colour
const NACHTTON = { anger: [0.3, 0.36, 0.5], forst: [0.26, 0.33, 0.48], hochland: [0.28, 0.36, 0.55], marsch: [0.25, 0.38, 0.5], steppe: [0.36, 0.35, 0.48], heide: [0.3, 0.28, 0.52], firn: [0.26, 0.4, 0.64], kueste: [0.24, 0.37, 0.58], lagune: [0.22, 0.42, 0.56], see: [0.22, 0.36, 0.6] }
const DUNST = { anger: [0.0017, [0.8, 0.86, 0.9], 0.25], forst: [0.0032, [0.74, 0.82, 0.72], 0.3], hochland: [0.0014], marsch: [0.005, [0.86, 0.84, 0.78], 0.4], steppe: [0.0018, [0.95, 0.84, 0.66], 0.35], heide: [0.0024, [0.8, 0.76, 0.88], 0.35], firn: [0.0026, [0.88, 0.93, 1], 0.35] }

const lies = async (name, art) => {
  const r = await fetch(ORT + name)
  if (!r.ok) throw Error('Planetenbild fehlt: ' + name)
  return r[art]()
}
// kTon of kern.js, for the haze on the buildings
const ton = (c, hell, nacht) => {
  const q = c.map((x) => x * hell), M = (m, v) => m.map((z) => z[0] * v[0] + z[1] * v[1] + z[2] * v[2])
  let o = M([[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]], q).map((x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081))
  o = M([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]], o).map((x) => { const g = clamp(x) ** (1 / 2.2); return mix(g, g * g * (3 - 2 * g), 0.06) })
  const l = o[0] * 0.2126 + o[1] * 0.7152 + o[2] * 0.0722, kurve = 1 + 0.045 * clamp(l * 3 - 1.5) - 0.0162 * clamp(1.5 - l * 3)
  return o.map((x, i) => clamp(mix(x, mix(l, x * [0.7408, 0.8186, 1][i] * kurve, 0.78), nacht)))
}

export class PlanetWelt {
  /** g: ground of the factory grid (planet-ground.ts), spiel: shadow generator of the game's sun */
  constructor(scene, g, spiel) {
    this.s = scene
    this.spiel = spiel
    this.g = g
    this.wurzel = new TransformNode('Planet', scene)
    this.matrix = new Matrix()
    this.stoffe = new Set()
    this.belegt = new Uint8Array(6 * g.side * g.side)
    this.felder = new Map()
    this.eye = new Vector3()
    this.t = 0
    this.hell = 1.1
    this.dunst = null
    this.an = true
    const d = directionOf(g.radius, ...this.ort(g.spawn.x * 4, g.spawn.z * 4))
    this.start = Math.atan2(d[0], d[2])
  }
  ort(x, z) {
    const s = atlasSpot(this.g.side * 4, x, z)
    return [s.face, s.x, s.z]
  }
  async load() {
    const s = this.s
    const [p, wolke, dinge, ...boden] = await Promise.all([lies('planet.json', 'json'), lies('wolke.bin', 'arrayBuffer'), lies('gegenstaende.bin', 'arrayBuffer'), ...[0, 1, 2, 3, 4, 5].map((i) => lies(`boden_${i}.bin`, 'arrayBuffer'))])
    const erde = (this.erde = new Erde(this.g, p, boden.map((b) => new Uint8Array(b))))
    this.sonne = new DirectionalLight('Planetensonne', new Vector3(0, -1, 0), s)
    this.sonne.excludeWithLayerMask = SPIEL
    for (const l of s.lights) if (l !== this.sonne) l.includeOnlyWithLayerMask = SPIEL
    const stell = (m, oben) => this.stell(m, oben)
    this.himmel = new Himmel(s, stell)
    await this.himmel.load(wolke)
    this.gel = new Gelaende(s, erde, stell)
    this.tropfen = new Tropfen(s, stell)
    const w = this.g.side * 3
    this.dinge = new Dinge(s, erde, stell, (x, z, near) => !(this.belegt[Math.floor(z) * w + Math.floor(x)] & (near ? 2 : 1)))
    this.schatten = schatten(s, this.sonne, this.spiel, () => this.t)
    this.dinge.werfer = { push: (m) => this.schatten.g.addShadowCaster(m, false) }
    this.dinge.load(dinge)
    this.tiere = new Tiere(s, erde, this.wurzel, this.dinge, stell, this.schatten.g, (ort, weit) => this.fabrik(ort, weit))
    await this.gel.load()
    this.schatten.an(true)
    return this
  }
  stell(m, oben = true) {
    if (oben) m.parent = this.wurzel
    m.layerMask = PLANET
    const k = m.material
    if (k instanceof PBRMaterial && !this.stoffe.has(k)) {
      this.stoffe.add(k)
      k.onDisposeObservable.addOnce(() => this.stoffe.delete(k))
      k.reflectionTexture = this.himmel.probe.cubeTexture
    }
  }
  /** Cells the factory takes: no plants there; trees and rocks keep one cell more away. Grass grows anew only where that changed. */
  belege(cells) {
    const w = this.g.side * 3, b = this.belegt, alt = this.felder, neu = (this.felder = new Map())
    for (const i of alt.keys()) b[i] = 0
    for (const [x, z] of cells) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (z + j) * w + x + i; neu.set(k, (b[k] |= (i || j) && !this.amRand(x, z) ? 2 : 3)) }
    let anders = false
    this.fest = null
    for (const k of new Set([...alt.keys(), ...neu.keys()])) if ((alt.get(k) & 1) !== (neu.get(k) & 1)) this.dinge.altern(directionOf(this.g.radius, ...this.ort((k % w + 0.5) * 4, (Math.floor(k / w) + 0.5) * 4))), (anders = true)
    if (anders) this.tiere.gebaut()
    this.letzte = this.harte = null
  }
  /** Whether a cell lies at a seam, where its neighbours may hold a piece of belt or road that stands in no list. */
  amRand(x, z) {
    const [, a, b] = this.ort((x + 0.5) * 4, (z + 0.5) * 4)
    return !onFace(this.g.radius, a, b, 8)
  }
  /** Cells of the factory around a herd, as [x, z] of its patch. */
  fabrik(ort, weit) {
    const w = this.g.side * 3, R = this.g.radius, nah = Math.cos(weit / R)
    this.fest ??= [...this.felder].filter(([, art]) => art === 3).map(([k]) => new Vector3(...directionOf(R, ...this.ort((k % w + 0.5) * 4, (Math.floor(k / w) + 0.5) * 4))))
    return this.fest.filter((d) => Vector3.Dot(d, ort.c) > nah).map((d) => ort.local(d))
  }
  /** Everything for this spot at once: start of a game, pictures. */
  async alles() {
    this.gel.alles(this.auge)
    await this.dinge.sammle(this.auge, 1, true)
    await this.tiere.sammle(true)
    while (await this.dinge.wiese(this.auge, 200));
    this.letzte = this.auge.clone()
  }
  /** True once the shaders of everything in view are compiled; until then the ground would be missing. */
  bereit() {
    const a = this.s.getActiveMeshes(), da = a.data.slice(0, a.length).filter((m) => m.layerMask === PLANET)
    return da.some((m) => m.material === this.gel.boden) && da.every((m) => m.subMeshes.every((q) => !q.getMaterial() || q.effect?.isReady()))
  }
  zeige(an) {
    if (an === this.an) return
    this.an = an
    // Parts may be missing after a failed load.
    this.wurzel.setEnabled(an)
    this.himmel?.an(an)
    this.schatten?.an(an)
    this.sonne?.setEnabled(an)
    if (!an) this.tropfen?.netz.setEnabled(false)
  }
  /**
   * Before every picture. eye: camera in the scene, phase: time of day at the start place (0.5 = noon), or null for the
   * late morning wherever the eye is (at noon the sister planet stands before the sun), day: days since the beginning. Returns what the lights of the game need.
   */
  update(eye, phase, day, dt) {
    const R = this.g.radius, [f, x, z] = this.ort(eye.x, eye.z), { u, up, v } = frameAt(R, f, x, z), k = scaleAt(R, x, z), h = this.himmel, s = this.s
    this.t += dt
    Matrix.FromValuesToRef(u[0] / k, up[0] / k, v[0] / k, 0, u[1] / k, up[1] / k, v[1] / k, 0, u[2] / k, up[2] / k, v[2] / k, 0, eye.x, -R / k, eye.z, 1, this.matrix)
    this.wurzel.freezeWorldMatrix(this.matrix)
    this.wurzel._currentRenderId = -1
    const hoch = eye.y * k, c = (this.auge ??= new Vector3()).set(up[0], up[1], up[2]).scaleInPlace(R + hoch), lon = Math.atan2(up[0], up[2])
    for (const [q, a] of [['kA', u], ['kB', up], ['kC', v]]) for (let i = 0; i < 3; i++) BILD[q][i] = a[i]
    BILD.kC[3] = k
    BILD.kAuge[0] = c.x; BILD.kAuge[1] = c.y; BILD.kAuge[2] = c.z

    const richtung = { x: up[0], y: up[1], z: up[2] }, bio = this.erde.biome(richtung), D = DUNST[bio] ?? [0.0018], ziel = [D[0], ...(D[1] ?? [1, 1, 1]), D[2] ?? 0], nt = NACHTTON[bio], weich = Math.min(1, dt * 1.2)
    const nach = (a, b) => (a ? a.map((q, i) => q + (b[i] - q) * weich) : b)
    this.dunst = nach(this.dunst, ziel)
    this.nachtton = nach(this.nachtton, nt)
    const phi = phase === null ? lon + 0.11 * TAU : this.start - (phase - 0.5) * TAU
    // no shower while the time of day stands still
    const nass = phase === null ? { regen: 0, nass: 0, dampf: 0 } : schauer(sicht(c.asArray()).d, sonne(phi), up), rg = nass.regen
    h.update(c, this.t, phi, { zeit: day * TAG, wolken: mix(1, 1.75, rg), farbe: this.dunst.slice(1, 4).map((q, i) => mix(q, [0.62, 0.66, 0.72][i], rg)), anteil: mix(this.dunst[4], 0.62, rg) * (1 - smooth(hoch, 80, 240)), nachtton: this.nachtton })

    // by night the light comes from the sister, and when she is dark or below the horizon from the knots of stars
    const tag = h.staerke > 0.03, oben = new Vector3(...up), auf = smooth(Vector3.Dot(h.ring, oben), 0, 0.25) * smooth(h.schein, 0.03, 0.3), sd = tag ? h.sonne : Vector3.Lerp(oben.scale(0.55).addInPlaceFromFloats(-up[1] * up[0] * 0.8, (1 - up[1] * up[1]) * 0.8, -up[1] * up[2] * 0.8), h.ring, auf).normalize()
    const szene = new Vector3(sd.x * u[0] + sd.y * u[1] + sd.z * u[2], Vector3.Dot(sd, oben), sd.x * v[0] + sd.y * v[1] + sd.z * v[2])
    this.sonne.direction.copyFrom(szene).scaleInPlace(-1)
    this.sonne.position.copyFrom(eye).addInPlace(szene.scale(150))
    if (tag) {
      this.sonne.diffuse.set(...h.sonnenfarbe)
      this.sonne.intensity = h.staerke * 1.6
    } else {
      this.sonne.diffuse.set(0.6, 0.66, 1)
      this.sonne.intensity = (1.9 + 3.2 * h.schein) * h.nacht
    }
    // a low sun would draw every single rock as a ruled dark strip over the whole slope
    this.schatten.hoehe(hoch - this.erde.height(richtung))
    this.schatten.g.darkness = tag ? 0.85 * (1 - smooth(szene.y, 0.08, 0.26)) : 0.75
    // 1.85 by night, measured against the pictures of the lab (2.75 there, with its own image processing)
    const hell = mix(1.1, 1.85, h.nacht) + 0.1 * Math.exp(-(((h.mu - 0.04) / 0.12) ** 2))
    this.hell += (hell - this.hell) * (this.warm ? Math.min(1, dt * 3) : 1)
    this.warm = true
    BILD.kA[3] = this.hell
    BILD.kB[3] = h.nacht
    for (let i = 0; i < 3; i++) BILD.kNebel[i] = h.dunst[i]
    s.fogColor.set(...ton(h.dunst, this.hell, h.nacht))
    s.fogDensity = this.dunst[0] * (1 - smooth(hoch, 60, 300)) * (1 + 0.4 * h.nacht + 1.3 * rg + 2.2 * nass.dampf) * k
    for (const m of this.stoffe) m.environmentIntensity = 0.95 / s.environmentIntensity

    const g = this.gel, d = this.dinge
    g.zeit[1] = d.zeit[1] = this.t
    g.zeit[2] = d.zeit[2] = (h.staerke / 5) * 1.1
    g.zeit[3] = 1 / this.hell
    d.zeit[3] = h.nacht
    g.schauer[0] = nass.nass
    g.schauer[1] = h.nacht
    const ueber = hoch - this.erde.height(richtung)
    this.tropfen.update(ueber < 40 ? rg : 0, this.t, eye, ton(h.dunst.map((q) => q * 1.5 + 0.12), this.hell, h.nacht))
    sd.toArray(g.sonne, 0)
    for (const a of [g.auge, d.auge]) c.toArray(a, 0)
    for (const w of d.winds) { w[0] = this.t; w[2] = h.nacht }
    for (const [m, q] of d.glueht) m.emissiveColor.copyFrom(q).scaleInPlace(mix(0.75, 2.6, Math.max(h.nacht, 0.5 * Math.exp(-(((h.mu + 0.02) / 0.12) ** 2)))))
    const t = this.tiere, b = s.activeCamera.getForwardRay(1).direction
    t.auge.copyFrom(c)
    t.blick.set(b.x * u[0] + b.y * up[0] + b.z * v[0], b.x * u[1] + b.y * up[1] + b.z * v[1], b.x * u[2] + b.y * up[2] + b.z * v[2])
    t.sonne.copyFrom(h.sonne)
    t.phi = phi
    t.winkel = Math.atan(Math.tan(s.activeCamera.fov / 2) * Math.hypot(1, s.getEngine().getAspectRatio(s.activeCamera))) // to the corner of the picture
    t.update(this.t)
    return { sun: szene, height: h.mu, night: h.nacht, rain: rg }
  }
  /** Whether a trunk or a large rock stands at a place of the atlas. */
  stoss(x, z) {
    const a = this.auge
    if (!a || !this.dinge) return false
    if (!this.harte || Vector3.DistanceSquared(this.harteOrt, a) > 36) {
      this.harteOrt = a.clone()
      this.harte = this.dinge.harte(a, 16)
    }
    if (!this.harte.length) return false
    const d = directionOf(this.g.radius, ...this.ort(x, z))
    return this.harte.some(([p, q, r, l]) => { const c = d[0] * p + d[1] * q + d[2] * r; return Math.hypot(d[0] * c - p, d[1] * c - q, d[2] * c - r) < l + 0.3 })
  }
  /** Small steps of building in every picture while walking. */
  nach() {
    const c = this.auge, g = this.gel, d = this.dinge
    if (!this.wahl || Vector3.DistanceSquared(this.wahl, c) > 1.5 || g.schlange.length) {
      this.wahl = c.clone()
      g.waehle(c)
    }
    g.arbeite(3)
    if (!this.letzte || Vector3.DistanceSquared(this.letzte, c) > 64) {
      this.letzte = c.clone()
      void d.sammle(c)
      void this.tiere.sammle()
    }
    if (!this.maeht) {
      this.maeht = true
      void d.wiese(c, 2.5).finally(() => (this.maeht = false))
    }
  }
}
