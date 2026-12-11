import { catalog, portTable, type Kind } from '../data/catalog'
import { directions, mergerInputs, outputs } from '../simulation/world'

// Port markers in rotation-0 coordinates around the model centre. dir is the direction the port faces.
// Multi-cell kinds get their stubs from the port table; 1x1 kinds get their arrows from outputs and merger inputs.
export function portMarkers(kind: Kind, left: boolean): { x: number; z: number; dir: number; io: 'in' | 'out' }[] {
  if (catalog[kind].size > 1) {
    const c = (catalog[kind].size - 1) / 2
    // Size guard: portTable['constructor'] would be Object.prototype.constructor.
    return (portTable[kind] ?? []).map((port) => {
      const [dx, dz] = directions[port.side]
      return {
        x: (port.u - c) * 4 + dx * 1.62,
        z: (port.v - c) * 4 + dz * 1.62,
        dir: port.side,
        io: port.io,
      }
    })
  }
  const outgoing = outputs({ kind, left, rotation: 0, x: 0, z: 0 })
  const incoming = kind === 'merger' ? mergerInputs(0) : []
  return [
    ...outgoing.map((dir) => ({ dir, io: 'out' as const })),
    ...incoming.map((dir) => ({ dir, io: 'in' as const })),
  ].map(({ dir, io }) => {
    const angle = (dir * Math.PI) / 2
    return { x: Math.sin(angle) * 1.53, z: Math.cos(angle) * 1.53, dir, io }
  })
}
