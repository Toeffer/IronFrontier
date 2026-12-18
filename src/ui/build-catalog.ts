import { catalog, portTable, type Category, type Kind } from '../data/catalog'
import { fluidPortsOf } from '../data/fluids'
import { acceptsSide, directions, outPorts, toWorld } from '../simulation/world'

// One drawn icon per category, one stroke weight (set in style.css), no emoji or glyph stand-ins.
const paths: Record<Category, string> = {
  Abbau: '<path d="M4 20 12 5l8 15z"/><path d="M8.5 13.5h7"/>',
  Verarbeitung: '<path d="M4 19h16"/><path d="M6 19v-7l6-4 6 4v7"/><path d="M10 19v-4h4v4"/>',
  Montage: '<rect x="4" y="4" width="6.5" height="6.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5"/><path d="M10.5 7.25H16v6.25"/>',
  'Chemie und Fluide': '<path d="M9.5 3h5"/><path d="M10.5 3v5.5L6 16.5A2 2 0 0 0 7.8 19.5h8.4a2 2 0 0 0 1.8-3L13.5 8.5V3"/>',
  Elektronik: '<rect x="7.5" y="7.5" width="9" height="9"/><path d="M10 4v3.5M14 4v3.5M10 16.5V20M14 16.5V20M4 10h3.5M4 14h3.5M16.5 10H20M16.5 14H20"/>',
  Energie: '<path d="M13 3 5.5 13.5H11L10 21l8.5-11H13z"/>',
  Logistik: '<path d="M3 8.5h12"/><path d="M12 5.5l3 3-3 3"/><path d="M21 15.5H9"/><path d="M12 12.5l-3 3 3 3"/>',
  Verkehr: '<path d="M7.5 3.5v17M16.5 3.5v17"/><path d="M7.5 7.5h9M7.5 12h9M7.5 16.5h9"/>',
  'Lager und Depots': '<path d="M3.5 9 12 4.5 20.5 9v11.5h-17z"/><path d="M9 20.5v-6h6v6"/>',
  Siedlung: '<path d="M4 20V10.5L12 4l8 6.5V20"/><path d="M10 20v-5.5h4V20"/>',
  'Forschung und Steuerung': '<circle cx="12" cy="12" r="3.25"/><circle cx="12" cy="12" r="8"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2"/>',
  Bauwerk: '<path d="M3.5 20.5h17"/><path d="M5 20.5V11h14v9.5"/><path d="M5 11 8 4.5h8l3 6.5"/><path d="M9.5 20.5v-5h5v5"/>',
}

export const categoryIcon = (c: Category) =>
  '<svg class="cat-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths[c] + '</svg>'

export const starIcon = (on: boolean) =>
  '<svg class="star' + (on ? ' on' : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/></svg>'

// D-78 A: footprint sketch with port arrows for the catalog detail. It turns with the placement rotation.
export type SketchPort = { x: number; z: number; dir: number; io: 'in' | 'out' | 'both'; fluid: boolean }

export function sketchPorts(kind: Kind, rotation: number, left: boolean, foundations: boolean): SketchPort[] {
  const p = { kind, x: 0, z: 0, rotation, left }
  const ports: SketchPort[] = outPorts(p).map((o) => ({ x: o.x, z: o.z, dir: o.dir, io: 'out' as const, fluid: false }))
  if (catalog[kind].size === 1) {
    for (let side = 0; side < 4; side++) if (acceptsSide(p, side, foundations)) ports.push({ x: 0, z: 0, dir: side, io: 'in', fluid: false })
  } else
    for (const d of portTable[kind] ?? [])
      if (d.io === 'in') ports.push({ ...toWorld(p, d.u, d.v), dir: (rotation + d.side) % 4, io: 'in', fluid: false })
  for (const f of fluidPortsOf(kind, left)) ports.push({ ...toWorld(p, f.u, f.v), dir: (rotation + f.side) % 4, io: f.io, fluid: true })
  return ports
}

// Ports in words: "2 Eingänge · 1 Ausgang · Fluid 1 Eingang".
export function portWords(ports: SketchPort[]) {
  const count = (fluid: boolean, io: SketchPort['io']) => ports.filter((p) => p.fluid === fluid && p.io === io).length
  const words = (n: number, one: string, many: string) => (n ? [n + ' ' + (n === 1 ? one : many)] : [])
  const items = [...words(count(false, 'in'), 'Eingang', 'Eingänge'), ...words(count(false, 'out'), 'Ausgang', 'Ausgänge')]
  const fluid = [...words(count(true, 'in'), 'Eingang', 'Eingänge'), ...words(count(true, 'out'), 'Ausgang', 'Ausgänge'), ...words(count(true, 'both'), 'Durchgang', 'Durchgänge')]
  return [...items, ...(fluid.length ? ['Fluid ' + fluid.join(', ')] : [])].join(' · ') || 'keine Anschlüsse'
}

const cellPx = 30,
  pad = 22
// North (+z) is up, east (+x) right, as on the map. Items amber/teal, fluids dashed blue.
export function sketchSvg(kind: Kind, rotation: number, left: boolean, foundations: boolean) {
  const n = catalog[kind].size,
    side = n * cellPx + pad * 2
  const centre = (x: number, z: number) => [pad + (x + 0.5) * cellPx, pad + (n - 1 - z + 0.5) * cellPx] as const
  let body = ''
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const [cx, cy] = centre(x, z)
      body += '<rect class="sk-cell" x="' + (cx - cellPx / 2) + '" y="' + (cy - cellPx / 2) + '" width="' + cellPx + '" height="' + cellPx + '"/>'
    }
  // The front edge (rotation side) gets a thicker stroke so the facing reads before any port does.
  const [fx, fz] = directions[rotation]!
  const [mx, my] = [pad + (n * cellPx) / 2, pad + (n * cellPx) / 2]
  const half = (n * cellPx) / 2
  body += '<path class="sk-front" d="M' + (mx + fx * half - fz * half) + ' ' + (my - fz * half - fx * half) + 'L' + (mx + fx * half + fz * half) + ' ' + (my - fz * half + fx * half) + '"/>'
  for (const p of sketchPorts(kind, rotation, left, foundations)) {
    const [cx, cy] = centre(p.x, p.z),
      [dx, dz] = directions[p.dir]!
    const edge = [cx + (dx * cellPx) / 2, cy - (dz * cellPx) / 2],
      outer = [edge[0]! + dx * 15, edge[1]! - dz * 15]
    const [from, to] = p.io === 'in' ? [outer, edge] : [edge, outer]
    const cls = 'sk-port ' + (p.fluid ? 'sk-fluid' : p.io === 'in' ? 'sk-in' : 'sk-out')
    body += '<path class="' + cls + '" d="M' + from[0] + ' ' + from[1] + 'L' + to[0] + ' ' + to[1] + '"' + (p.io === 'both' ? '' : ' marker-end="url(#sk-' + (p.fluid ? 'fluid' : p.io) + ')"') + '/>'
  }
  return (
    '<svg class="sketch" viewBox="0 0 ' + side + ' ' + side + '" width="' + side + '" height="' + side + '" role="img" aria-label="Grundriss ' +
    n + ' × ' + n + ' Felder mit Anschlüssen">' +
    '<defs>' + (['in', 'out', 'fluid'] as const).map((id) => '<marker id="sk-' + id + '" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path class="sk-head-' + id + '" d="M0 0 8 4 0 8z"/></marker>').join('') + '</defs>' +
    body + '</svg>'
  )
}
