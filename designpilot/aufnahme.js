// Browser side of aufnahme.mjs: shows finished game models (GLB + JSON of spiel.py) the way the game reads them.
import { Engine, Scene, Vector3, Color3, Color4, FreeCamera, DirectionalLight, HemisphericLight, ShadowGenerator, HDRCubeTexture, LoadAssetContainerAsync, ImageProcessingConfiguration,
  DefaultRenderingPipeline, PBRMaterial, StandardMaterial, MeshBuilder, VertexBuffer, VertexData, DynamicTexture, ShaderMaterial, Effect, Quaternion, Matrix } from '@babylonjs/core'
import '@babylonjs/loaders/glTF'

const canvas = document.querySelector('canvas'),
  engine = new Engine(canvas, true, { preserveDrawingBuffer: true, powerPreference: 'high-performance', adaptToDeviceRatio: false }),
  scene = new Scene(engine),
  cam = new FreeCamera('Kamera', new Vector3(0, 2, -20), scene)
const raw = new FreeCamera('Roh', new Vector3(0, 2, -20), scene)      // without post processing, for outlines and depth
cam.minZ = raw.minZ = 0.3
cam.maxZ = raw.maxZ = 600
scene.activeCamera = cam

// ---------------------------------------------------------------- light and ground of the planet
const sun = new DirectionalLight('Sonne', new Vector3(0.62, -0.74, 0.40), scene),
  hemi = new HemisphericLight('Himmel', new Vector3(0, 1, 0), scene),
  shadows = new ShadowGenerator(2048, sun)
sun.autoUpdateExtends = true
shadows.usePercentageCloserFiltering = true
shadows.bias = 0.0006
shadows.normalBias = 0.02
hemi.groundColor = new Color3(0.20, 0.13, 0.17)
const ip = scene.imageProcessingConfiguration
ip.toneMappingEnabled = true
ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
const pipe = new DefaultRenderingPipeline('Bild', true, scene, [cam])
pipe.samples = 4
pipe.bloomEnabled = true
pipe.bloomThreshold = 0.85
pipe.bloomWeight = 0.25
const skies = {}
function light(night) {
  scene.environmentTexture = skies[night ? 'nacht' : 'tag'] ??= new HDRCubeTexture(night ? '/nacht.hdr' : '/tag.hdr', scene, 128, false, true, false, true)
  scene.environmentIntensity = night ? 1.4 : 0.75
  sun.intensity = night ? 0.55 : 4.2
  sun.diffuse = night ? new Color3(0.55, 0.60, 1) : new Color3(1, 0.90, 0.76)
  hemi.intensity = night ? 0.12 : 0.45
  hemi.diffuse = night ? new Color3(0.4, 0.4, 0.8) : new Color3(0.70, 0.95, 0.85)
  ip.exposure = night ? 1.8 : 1.0
  scene.clearColor = night ? new Color4(0.012, 0.012, 0.028, 1) : new Color4(0.42, 0.62, 0.52, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.0035
  scene.fogColor = night ? new Color3(0.012, 0.012, 0.028) : new Color3(0.60, 0.72, 0.62)
}

// Uneven land, 0 at the middle of the building: at most 1 m of rise under 12 m, as on a gentle slope of the game.
const height = (x, z) => 0.030 * x - 0.018 * z + 0.16 * Math.sin(x * 0.31 + 0.4) * Math.cos(z * 0.27) + 0.07 * Math.sin(x * 0.9 + z * 0.7) - 0.16 * Math.sin(0.4)
const land = MeshBuilder.CreateGround('Boden', { width: 260, height: 260, subdivisions: 220, updatable: true }, scene)
const noise = (x, z) => 0.5 + 0.25 * (Math.sin(x * 0.7 + Math.sin(z * 0.9) * 1.7) + Math.sin(z * 1.1 + Math.sin(x * 0.5) * 2.1))
function shape(uneven) {
  const p = land.getVerticesData(VertexBuffer.PositionKind), c = [], n = []
  for (let i = 0; i < p.length; i += 3) {
    p[i + 1] = uneven ? height(p[i], p[i + 2]) : 0
    const q = noise(p[i], p[i + 2])
    c.push(0.105 + 0.07 * q, 0.070 + 0.045 * q, 0.080 + 0.030 * q, 1)
  }
  VertexData.ComputeNormals(p, land.getIndices(), n)
  land.updateVerticesData(VertexBuffer.PositionKind, p)
  land.updateVerticesData(VertexBuffer.NormalKind, n)
  land.setVerticesData(VertexBuffer.ColorKind, c)
}
{
  const t = new DynamicTexture('Korn', 512, scene, true), g = t.getContext(), d = g.createImageData(512, 512)
  let s = 7
  for (let i = 0; i < d.data.length; i += 4) {
    s = (s * 16807) % 2147483647
    const v = 175 + (s % 80)
    d.data.set([v, v, v, 255], i)
  }
  g.putImageData(d, 0, 0)
  t.update()
  t.uScale = t.vScale = 60
  const m = new PBRMaterial('Boden', scene)
  m.albedoTexture = t
  m.metallic = 0
  m.roughness = 0.95
  land.material = m
  land.receiveShadows = true
}
shape(true)
// A person of 1.80 m tells the size.
const suit = new PBRMaterial('Anzug', scene)
suit.albedoColor = new Color3(0.65, 0.30, 0.05)
suit.metallic = 0
suit.roughness = 0.7
const person = [[0.15, 0.86, 0.43, -0.10], [0.15, 0.86, 0.43, 0.10], [0.36, 0.68, 1.16, 0], [0.22, 0.27, 1.66, 0]].map(([d, h, y, z]) => {
  const m = MeshBuilder.CreateCapsule('Mensch', { radius: d / 2, height: h }, scene)
  m.position.set(0, y, z)
  m.material = suit
  return m
})
const stand = (x, z) => person.forEach((m, i) => { m.setEnabled(x !== null); m.position.x = x ?? 0; m.position.z = (z ?? 0) + [-0.10, 0.10, 0, 0][i]; m.position.y = [0.43, 0.43, 1.16, 1.66][i] + (flat ? 0 : height(x ?? 0, z ?? 0)) })
let flat = false

// ---------------------------------------------------------------- models
const models = new Map()
const plate = new StandardMaterial('Show', scene)
plate.emissiveColor = new Color3(0.18, 0.95, 0.80)
plate.disableLighting = true
async function load(dir, kind) {
  const key = dir + '/' + kind
  if (models.has(key)) return models.get(key)
  const info = await (await fetch(`/m/${dir}/${kind}.json`)).json(),
    box = await LoadAssetContainerAsync(`/m/${dir}/${kind}.glb`, scene)
  box.addAllToScene()
  const model = { info, near: [], far: [], parts: [] }
  for (const m of box.meshes.filter((m) => m.getTotalIndices() > 0)) {
    const name = m.name + ' ' + (m.parent?.name ?? ''), i = /_Move(\d+)/.exec(name)?.[1]
    m.setParent(null)
    m.rotationQuaternion = m.rotationQuaternion ?? Quaternion.Identity()
    m.bakeCurrentTransformIntoVertices()
    m.receiveShadows = true
    if (name.includes('_Far')) model.far.push(m)
    else if (i === undefined) model.near.push(m)
    else {
      const motion = info.moving[i], [x, y, z] = motion.at[0]
      m.bakeTransformIntoVertices(Matrix.Translation(-x, -y, -z))
      m.refreshBoundingInfo()
      motion.at.forEach((at, k) => {
        const q = k ? m.clone(m.name + k) : m
        q.position.set(...at)
        model.parts.push({ mesh: q, motion, at })
      })
    }
  }
  // Fill displays 60 % full, as the game draws them; the lamps of the block signals are drawn by the game alone.
  for (const s of info.show ?? []) {
    const q = Math.min(1, (0.6 - (s.from ?? 0)) / ((s.to ?? 1) - (s.from ?? 0)))
    if (!(q > 0) || (!s.grow && /^(rail_signal|valve)/.test(kind))) continue
    const w = s.grow === 'x' ? s.w * q : s.w, h = s.grow === 'y' ? s.h * q : s.h, m = MeshBuilder.CreatePlane('Show', { width: w, height: h, sideOrientation: 2 }, scene)
    m.material = plate
    m.rotation.y = ((s.turn ?? 0) + 1) * Math.PI / 2
    m.position.set(s.at[0], s.at[1] - (s.h - h) / 2, s.at[2] + (s.w - w) / 2)
    m.bakeCurrentTransformIntoVertices()
    model.near.push(m)
    model.far.push(m.clone('Show'))
  }
  const all = [...model.near, ...model.parts.map((p) => p.mesh)]
  model.all = all
  let top = 0
  for (const m of all) { m.computeWorldMatrix(true); top = Math.max(top, m.getBoundingInfo().boundingBox.maximumWorld.y) }
  model.top = top
  model.size = [1, 2, 3].includes(info.cells) ? info.cells : 1
  models.set(key, model)
  show(model, null)
  return model
}
function pose(model, t) {
  for (const { mesh, motion, at } of model.parts) {
    const path = motion.path, i = Math.max(1, path.findIndex((k) => k[0] >= t)), a = path[i - 1], b = path[i], q = (t - a[0]) / (b[0] - a[0]),
      [x, y, z, w] = [1, 2, 3, 4].map((k) => a[k] + (b[k] - a[k]) * q)
    mesh.position.set(at[0] + x, at[1] + y, at[2] + z)
    mesh.rotationQuaternion = Quaternion.RotationAxis(new Vector3(...motion.axis), w)
  }
}
const visible = new Set()
function show(model, which, dx = 0, dz = 0) {
  for (const [list, on] of [[model.all, which === 'near'], [model.far, which === 'far']])
    for (const m of list) {
      m.setEnabled(on)
      if (on) {
        visible.add(m)
        shadows.addShadowCaster(m)
      } else if (visible.delete(m)) shadows.removeShadowCaster(m)
    }
  for (const m of [...model.near, ...model.far]) m.position.set(dx, 0, dz)
  for (const p of model.parts) p.mesh.position.set(p.at[0] + dx, p.at[1], p.at[2] + dz)
}
const clear = () => models.forEach((m) => show(m, null))

// ---------------------------------------------------------------- pictures
function look(eye, target, fov) {
  for (const c of [cam, raw]) {
    c.position.set(...eye)
    c.setTarget(new Vector3(...target))
    c.fov = fov
  }
}
// Front is -x, the material runs from -z to +z; a = 0 looks at the front, positive angles walk to the outlet side.
const around = (a, d) => [-Math.cos(a) * d, Math.sin(a) * d]
async function frame(w, h) {
  if (canvas.width !== w || canvas.height !== h) engine.setSize(w, h)
  await scene.whenReadyAsync()
  for (let i = 0; i < 2; i++) scene.render()
}
const flatShaders = {}
function flatMaterial(kind) {
  if (flatShaders[kind]) return flatShaders[kind]
  Effect.ShadersStore[kind + 'VertexShader'] = 'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;uniform mat4 world;varying float d;varying float y;void main(){gl_Position=worldViewProjection*vec4(position,1.);d=gl_Position.w;y=(world*vec4(position,1.)).y;}'
  Effect.ShadersStore[kind + 'FragmentShader'] = 'precision highp float;varying float d;varying float y;void main(){if(y<0.)discard;' + (kind === 'schwarz' ? 'gl_FragColor=vec4(0.,0.,0.,1.);' : 'float v=clamp(d/120.,0.,.9999);gl_FragColor=vec4(floor(v*256.)/255.,fract(v*256.),0.,1.);') + '}'
  const m = new ShaderMaterial(kind, scene, kind, { attributes: ['position'], uniforms: ['worldViewProjection', 'world'] })
  m.backFaceCulling = false
  return (flatShaders[kind] = m)
}
// Runs draw() with every visible mesh in one flat material on a white, empty stage.
async function plain(kind, draw) {
  const kept = new Map([...visible].map((m) => [m, m.material])), was = [land.isEnabled(), scene.clearColor, scene.fogMode]
  for (const m of visible) m.material = flatMaterial(kind)
  land.setEnabled(false)
  scene.fogMode = Scene.FOGMODE_NONE
  scene.clearColor = new Color4(1, 1, 1, 1)
  scene.activeCamera = raw
  const result = await draw()
  scene.activeCamera = cam
  for (const [m, material] of kept) m.material = material
  land.setEnabled(was[0]); scene.clearColor = was[1]; scene.fogMode = was[2]
  return result
}

const sheet = document.createElement('canvas'), pen = sheet.getContext('2d', { willReadFrequently: true })
function begin(cols, rows, w, h, bar = 0) {
  sheet.width = cols * w
  sheet.height = rows * (h + bar)
  pen.fillStyle = '#111'
  pen.fillRect(0, 0, sheet.width, sheet.height)
  pen.font = '15px Arial'
  return (i, text) => {
    const x = (i % cols) * w, y = Math.floor(i / cols) * (h + bar)
    pen.drawImage(canvas, x, y + bar, w, h)
    if (text) {
      pen.fillStyle = '#111'
      pen.fillRect(x, y, pen.measureText(text).width + 12, 20)
      pen.fillStyle = '#ffe08a'
      pen.fillText(text, x + 6, y + 15)
    }
  }
}
const done = () => sheet.toDataURL('image/jpeg', 0.88)

function eye(model, a, night, distance = 1) {
  const d = (model.size * 2 + 3.4 + model.top * 0.55) * distance, [x, z] = around(a, d)
  light(night)
  look([x, 1.7 + height(x, z), z], [0, Math.max(1.6, model.top * 0.44), 0], 0.95)
}

const api = {
  // One sheet per building: eye height front and rear, side, night, outline in two directions.
  async blatt(dir, kind, label) {
    const model = await load(dir, kind), w = 800, h = 450, put = begin(3, 2, w, h)
    clear(); flat = false; shape(true); show(model, 'near'); pose(model, 0)
    const n = model.size * 2, views = [[-0.62, 0, 'vorn, Einlass'], [0.62, 0, 'vorn, Auslass'], [Math.PI - 0.6, 0, 'Rückseite'], [0.5, 1, 'Nacht']]
    for (const [i, [a, night, text]] of views.entries()) {
      const [px, pz] = around(a * 0.2, n + 0.7)
      stand(Math.abs(a) < 1 ? px : null, pz)
      eye(model, a, night)
      await frame(w, h)
      put(i, label ? text : '')
    }
    stand(null)
    light(false)
    await plain('schwarz', async () => {
      for (const [i, a] of [0, 0.75].entries()) {
        const [x, z] = around(a, 60)
        look([x, 6, z], [0, Math.max(3.2, n * 0.62), 0], 0.30)
        await frame(w, h)
        put(4 + i, '')
      }
    })
    return done()
  },
  // Two large pictures from close by: standing in front of it, and from a roof beside it. t: moment of the round.
  // Six by six pictures over one round, for the flip book of GEBAEUDE_Abnahme.html.
  async film(dir, kind) {
    const model = await load(dir, kind), w = 480, h = 320, put = begin(6, 6, w, h), n = model.size * 2, mid = Math.max(1.4, model.top * 0.46)
    clear(); flat = false; shape(true); show(model, 'near'); stand(null); light(false)
    const longest = Math.max(...model.info.moving.map((m) => m.period || 100), 1), d = Math.max(n * 1.25, model.top * 0.62) / Math.tan(0.4), [x, z] = around(-0.5, d * 0.99)
    for (let i = 0; i < 36; i++) {
      for (const p of model.parts) pose({ parts: [p] }, (((i / 36) * longest) % (p.motion.period || 100)) / (p.motion.period || 100))
      look([x, mid + d * 0.13, z], [0, mid, 0], 0.8)
      await frame(w, h)
      put(i, '')
    }
    pose(model, 0)
    return done()
  },
  // Moving parts coloured in the see-through building, six moments from two sides: does every part keep its drive?
  async mechanik(dir, kind) {
    const model = await load(dir, kind), w = 480, h = 400, put = begin(6, 2, w, h), paint = (name, c, alpha) => { const m = new StandardMaterial(name, scene); m.diffuseColor = new Color3(...c); m.emissiveColor = new Color3(...c).scale(0.25); m.alpha = alpha; m.backFaceCulling = alpha === 1; return m },
      tone = [[0.9, 0.12, 0.08], [0.1, 0.45, 0.95], [0.98, 0.7, 0.05], [0.1, 0.7, 0.3], [0.75, 0.2, 0.85], [0.05, 0.75, 0.8]], grey = paint('Bau', [0.55, 0.58, 0.62], 0.2), low = new Vector3(1e9, 1e9, 1e9), high = low.negate()
    clear(); flat = true; shape(false); show(model, 'near'); stand(null); light(false)
    const lone = model.parts.filter((p) => p.motion.at.length < 3), shown = lone.length ? lone : model.parts
    for (const m of model.near) m.material = grey
    model.parts.forEach((p) => { p.mesh.material = paint('Teil', tone[model.info.moving.indexOf(p.motion) % 6], 1) })
    for (let i = 0; i < 6; i++) {
      pose(model, i / 6)
      for (const { mesh } of shown) { mesh.computeWorldMatrix(true); const b = mesh.getBoundingInfo().boundingBox; low.minimizeInPlace(b.minimumWorld); high.maximizeInPlace(b.maximumWorld) }
    }
    const mid = low.add(high).scale(0.5), r = Math.max(1.2, high.subtract(low).length() / 2)
    for (const [row, a] of [-0.5, 1.1].entries())
      for (let i = 0; i < 6; i++) {
        const [x, z] = around(a, r / Math.tan(0.25) * 1.05)
        pose(model, i / 6)
        look([mid.x + x, mid.y + r * 0.9, mid.z + z], mid.asArray(), 0.5)
        await frame(w, h)
        put(row * 6 + i, `${i}/6`)
      }
    return done()
  },
  async nah(dir, kind, _, t = 0.3) {
    const model = await load(dir, kind), w = 960, h = 860, put = begin(2, 1, w, h), n = model.size * 2, mid = Math.max(1.6, model.top * 0.46)
    clear(); flat = false; shape(true); show(model, 'near'); pose(model, t); stand(null); light(false)
    const d = Math.max(n * 1.2, model.top * 0.60) / Math.tan(0.4)
    for (const [i, [a, up]] of [[-0.55, 0.12], [2.55, 0.42]].entries()) {
      const [x, z] = around(a, d * Math.cos(up))
      look([x, Math.max(1.7, mid + d * Math.sin(up) - (i ? 0 : 1.2)), z], [0, mid, 0], 0.8)
      await frame(w, h)
      put(i, `Höhe ${model.top.toFixed(1)} m`)
    }
    return done()
  },
  // Near and far model at the switching distance, about twice as large as on a 1080p screen, four directions, day and night.
  async fern(dir, kind) {
    const model = await load(dir, kind), w = 480, h = 300, put = begin(4, 4, w, h), reach = 26 + 10 * model.size
    clear(); flat = true; shape(false); stand(null)
    let i = 0
    for (const night of [false, true])
      for (const which of ['near', 'far']) {
        show(model, which); if (which === 'near') pose(model, 0)
        for (const a of [-0.5, 0.9, 2.4, 3.9]) {
          const [x, z] = around(a, reach)
          light(night)
          look([x, 1.7 + reach * 0.10, z], [0, model.top * 0.42, 0], (300 / 1080) * 0.95 / 2 * Math.max(1, (model.size * 4 + 4) / 10))
          await frame(w, h)
          put(i++, (which === 'near' ? 'nah' : 'fern') + (night ? ' Nacht' : ''))
        }
      }
    return done()
  },
  // Twelve pictures over exactly one round of the slowest moving part.
  async bewegung(dir, kind, a = -0.45) {
    const model = await load(dir, kind), w = 480, h = 300, put = begin(4, 3, w, h)
    clear(); flat = false; shape(true); stand(null); show(model, 'near')
    eye(model, a, false, Math.max(0.86, model.top / (model.size * 4)))
    const longest = Math.max(...model.info.moving.map((m) => m.period || 100), 1)
    for (let i = 0; i < 12; i++) {
      const tick = (i / 12) * longest
      for (const p of model.parts) pose({ parts: [p] }, ((tick % (p.motion.period || 100)) / (p.motion.period || 100)))
      await frame(w, h)
      put(i, `${i + 1}/12`)
    }
    pose(model, 0)
    return done()
  },
  // All given buildings side by side: from the front by day, below as outlines.
  async reihe(list, label = true) {
    const loaded = [], w = 1900, h = 300
    clear(); flat = true; shape(false); stand(null)
    for (const [dir, kind] of list) loaded.push(await load(dir, kind))
    const gap = 3.5, width = loaded.reduce((s, m) => s + m.size * 4 + gap, 0), rows = Math.max(1, Math.ceil(width / 100)), put = begin(1, rows * 2, w, h)
    const per = Math.ceil(loaded.length / rows)
    for (let r = 0; r < rows; r++) {
      const some = loaded.slice(r * per, (r + 1) * per), long = some.reduce((s, m) => s + m.size * 4 + gap, 0)
      clear()
      let z = long / 2
      for (const m of some) { z -= m.size * 2 + gap / 2; show(m, 'near', 0, z); m.z = z; z -= m.size * 2 + gap / 2 }
      light(false)
      scene.fogMode = Scene.FOGMODE_NONE
      const d = Math.max(long * 1.35, 60)
      look([-d, 9, 0], [0, 5.6, 0], 2 * Math.atan((long / 2 / d) * (h / w)))
      await frame(w, h)
      put(r * 2)
      await plain('schwarz', async () => { await frame(w, h); put(r * 2 + 1) })
      if (label) some.forEach((m, i) => { pen.fillStyle = '#ffe08a'; pen.fillText(list[r * per + i][1], w / 2 - (m.z / long) * w - 40, r * 2 * h + 18) })
    }
    return done()
  },
  // Sketches made of blocks (entwuerfe/*.mjs): each design as a picture from eye height and as an outline from the front and the side.
  // Coordinates as in the lab: x from inlet to outlet, y from front to rear, z up from the ground.
  async klotz(designs, size) {
    const w = 460, h = 330, put = begin(designs.length, 3, w, h), paint = {}
    for (const [k, c] of Object.entries({ w: [0.62, 0.62, 0.58], d: [0.05, 0.05, 0.055], r: [0.45, 0.06, 0.03], g: [0.10, 0.45, 0.20], o: [1, 0.35, 0.05], b: [0.05, 0.45, 0.8], s: [0.12, 0.09, 0.10], y: [0.9, 0.55, 0.1], c: [0.5, 0.2, 0.08] })) {
      const m = (paint[k] = new PBRMaterial(k, scene))
      m.albedoColor = new Color3(...c); m.metallic = 0; m.roughness = 0.6
      if ('oby'.includes(k)) m.emissiveColor = new Color3(...c).scale(0.6)
    }
    const P = (x, y, z) => new Vector3(y, z, x)
    clear(); flat = true; shape(false)
    for (const [i, [name, parts]] of designs.entries()) {
      const made = parts.map(([kind, ...q]) => {
        let m, colour = typeof q.at(-1) === 'string' ? q.pop() : 'w'
        if (kind === 'b') { const [x, y, z, sx, sy, sz, turn = 0, tilt = 0] = q; m = MeshBuilder.CreateBox('k', { width: sy, height: sz, depth: sx }, scene); m.position = P(x, y, z + sz / 2); m.rotation.set(0, (turn * Math.PI) / 180, 0); if (tilt) m.rotation.x = (tilt * Math.PI) / 180 }
        if (kind === 'c') { const [x, y, z, r, hh, r2 = r] = q; m = MeshBuilder.CreateCylinder('k', { diameterBottom: 2 * r, diameterTop: 2 * r2, height: hh, tessellation: 32 }, scene); m.position = P(x, y, z + hh / 2) }
        if (kind === 's') { const [x, y, z, r, sz = 1] = q; m = MeshBuilder.CreateSphere('k', { diameter: 2 * r, segments: 24 }, scene); m.scaling.y = sz; m.position = P(x, y, z) }
        if (kind === 't') { const [points, r, r2 = r] = q; m = MeshBuilder.CreateTube('k', { path: points.map((p) => P(...p)), radiusFunction: (_, d) => r + (r2 - r) * Math.min(1, d / Math.max(1e-6, points.slice(1).reduce((s, p, j) => s + Math.hypot(p[0] - points[j][0], p[1] - points[j][1], p[2] - points[j][2]), 0))), tessellation: 16, cap: 3 }, scene) }
        if (kind === 'a') { const [x, y, z, R, r, a0, a1, plane = 'xz', flat_ = 1] = q, path = []; for (let k = 0; k <= 40; k++) { const a = ((a0 + ((a1 - a0) * k) / 40) * Math.PI) / 180, u = Math.cos(a) * R, v = Math.sin(a) * R * flat_; path.push(plane === 'xz' ? P(x + u, y, z + v) : plane === 'yz' ? P(x, y + u, z + v) : P(x + u, y + v, z)) } m = MeshBuilder.CreateTube('k', { path, radius: r, tessellation: 12, cap: 3 }, scene) }
        m.material = paint[colour]
        visible.add(m); shadows.addShadowCaster(m); m.receiveShadows = true
        return m
      })
      const top = Math.max(...made.map((m) => { m.computeWorldMatrix(true); return m.getBoundingInfo().boundingBox.maximumWorld.y })), model = { size, top }
      const [px, pz] = around(-0.15, size * 2 + 0.7)
      stand(px, pz); eye(model, -0.62, false)
      await frame(w, h); put(i, `${name} · ${top.toFixed(1)} m`)
      stand(null)
      for (const [row, a] of [[1, 0], [2, 0.8]]) {
        const [x, z] = around(a, 80)
        look([x, 6, z], [0, 4.6, 0], 0.16 + 0.02 * size)
        await plain('schwarz', async () => { await frame(w, h); put(row * designs.length + i, '') })
      }
      for (const m of made) { visible.delete(m); shadows.removeShadowCaster(m); m.dispose() }
    }
    return done()
  },
  // Numbered outlines of all buildings, seen a little from the side, for guessing them without a name.
  async umrisse(list) {
    const cols = 7, w = 270, h = 170, put = begin(cols, Math.ceil(list.length / cols), w, h)
    for (const [i, [dir, kind]] of list.entries()) {
      const m = await load(dir, kind), [x, z] = around(0.45, 80)
      clear(); flat = true; stand(null); show(m, 'near')
      look([x, 7, z], [0, 4.4, 0], 0.17)
      await plain('schwarz', async () => { await frame(w, h); put(i, String(i + 1)) })
    }
    return done()
  },
  // Numbers for the check of the far model: outline, holes in the surface, colour and lamps, eight directions, two heights.
  async messen(dir, kind, self = false) {
    const model = await load(dir, kind), W = 320, H = 240, reach = 26 + 10 * model.size, out = []
    clear(); flat = true; shape(false); stand(null)
    const reader = document.createElement('canvas'), rp = reader.getContext('2d', { willReadFrequently: true })
    reader.width = W; reader.height = H
    const pixels = async () => { await frame(W, H); rp.drawImage(canvas, 0, 0); return rp.getImageData(0, 0, W, H).data }
    const aim = (a, up) => {
      const [x, z] = around(a, reach * Math.cos(up)), wide = model.size * 4 * 1.5
      look([x, 1.7 + reach * Math.sin(up), z], [0, model.top * 0.45, 0], 2 * Math.atan(Math.max(model.top * 0.62, (wide / 2) * (H / W)) / reach))
    }
    for (const up of [0.02, 0.42])
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + 0.2, r = {}
        for (const which of ['near', 'far']) {
          show(model, self ? 'near' : which); if (self || which === 'near') pose(model, 0)
          aim(a, up)
          r[which] = { depth: await plain('tiefe', pixels) }
          land.setEnabled(false)
          light(false); r[which].day = await pixels()
          light(true); sun.intensity = 0; hemi.intensity = 0; scene.environmentIntensity = 0; scene.clearColor = new Color4(0, 0, 0, 1); scene.fogMode = Scene.FOGMODE_NONE
          r[which].lamps = await pixels()
          land.setEnabled(true)
        }
        out.push({ a, up, ...compare(r.near, r.far, W, H) })
      }
    return out
  },
}

function compare(near, far, W, H) {
  const solid = (d) => { const m = new Uint8Array(W * H); for (let i = 0; i < m.length; i++) m[i] = d[i * 4] < 250 || d[i * 4 + 2] < 128 ? 1 : 0; return m },
    metres = (d, i) => (d[i * 4] + d[i * 4 + 1] / 255) / 256 * 120,
    grow = (m) => { const o = new Uint8Array(m.length); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; o[i] = m[i] | m[i - 1] | m[i + 1] | m[i - W] | m[i + W] | m[i - W - 1] | m[i - W + 1] | m[i + W - 1] | m[i + W + 1] } return o }
  const a = solid(near.depth), b = solid(far.depth), ga = grow(a), gb = grow(b)
  let area = 0, missing = 0, extra = 0, hole = 0
  for (let i = 0; i < a.length; i++) {
    if (a[i]) area++
    if (a[i] && !gb[i]) missing++
    if (b[i] && !ga[i]) extra++
    if (a[i] && b[i]) {                          // the far surface lies clearly behind the near one, also beside this pixel
      const q = metres(near.depth, i)
      let best = 1e9
      for (const j of [i, i - 1, i + 1, i - W, i + W]) if (b[j]) best = Math.min(best, metres(far.depth, j))
      if (best > q + 0.45) hole++
    }
  }
  // Splinters: the far surface stands clearly in front of everything the near one shows around that pixel.
  // Fine: posts, railings and masts, all that an opening by one pixel takes away from the outline.
  let proud = 0, fine = 0, lost = 0
  const shrink = (m) => grow(m.map((v) => 1 - v)).map((v) => 1 - v), open = grow(shrink(a))
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x
    if (a[i] && !open[i]) { fine++; if (!gb[i]) lost++ }
    if (!a[i] || !b[i]) continue
    let front = 1e9
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) if (a[i + v * W + u]) front = Math.min(front, metres(near.depth, i + v * W + u))
    if (metres(far.depth, i) < front - 0.12) proud++
  }
  // Colours in blocks of 8 x 8 pixels where both show the building.
  let blocks = 0, colour = 0, lampNear = 0, lampFar = 0
  for (let y = 0; y < H; y += 8)
    for (let x = 0; x < W; x += 8) {
      const s = [0, 0, 0], t = [0, 0, 0]
      let n = 0, l = 0, k = 0
      for (let v = y; v < y + 8; v++) for (let u = x; u < x + 8; u++) {
        const i = v * W + u
        l += near.lamps[i * 4] + near.lamps[i * 4 + 1] + near.lamps[i * 4 + 2]; k += far.lamps[i * 4] + far.lamps[i * 4 + 1] + far.lamps[i * 4 + 2]
        if (!a[i] || !b[i]) continue
        n++
        for (let c = 0; c < 3; c++) { s[c] += near.day[i * 4 + c]; t[c] += far.day[i * 4 + c] }
      }
      lampNear += l; lampFar += k
      if (n < 32) continue
      blocks++
      colour += Math.hypot(s[0] - t[0], s[1] - t[1], s[2] - t[2]) / n
    }
  return { missing: missing / area, extra: extra / area, hole: hole / area, proud: proud / area, lost: fine > 40 ? lost / fine : 0, colour: colour / Math.max(1, blocks), lampNear: lampNear / area, lampFar: lampFar / area }
}

window.api = api
window.gpu = engine.getGlInfo().renderer
light(false)
