// 1:1 port of godot/scripts/lab_sim.gd (G2 lab rules) so the Babylon line shows the same state in shots.
export class LabSim {
  static TPS = 10
  static ORE_EVERY = 10
  static SMELT_TICKS = 20
  static STORAGE_CAP = 10
  tick = 0
  powered = true
  mineTimer = 0
  minerOut = -1
  belts = [-1, -1, -1, -1]
  smelterIn = -1
  smelterProc = -1
  smelterProgress = 0
  smelterOut = -1
  storage = 0
  withdrawn = 0
  mined = 0
  nextId = 1

  step(): void {
    this.tick++
    if (!this.powered) return
    if (this.smelterOut !== -1 && this.storage < LabSim.STORAGE_CAP) {
      this.storage++
      this.smelterOut = -1
    }
    if (this.smelterProc !== -1) {
      if (this.smelterProgress < LabSim.SMELT_TICKS) this.smelterProgress++
      if (this.smelterProgress >= LabSim.SMELT_TICKS && this.smelterOut === -1) {
        this.smelterOut = this.smelterProc
        this.smelterProc = -1
        this.smelterProgress = 0
      }
    }
    if (this.smelterProc === -1 && this.smelterIn !== -1) {
      this.smelterProc = this.smelterIn
      this.smelterIn = -1
      this.smelterProgress = 0
    }
    const b = this.belts
    if (b[3] !== -1 && this.smelterIn === -1) {
      this.smelterIn = b[3]
      b[3] = -1
    }
    for (let k = 2; k >= 0; k--)
      if (b[k] !== -1 && b[k + 1] === -1) {
        b[k + 1] = b[k]
        b[k] = -1
      }
    if (this.minerOut !== -1 && b[0] === -1) {
      b[0] = this.minerOut
      this.minerOut = -1
    }
    if (this.minerOut === -1 && ++this.mineTimer >= LabSim.ORE_EVERY) {
      this.mineTimer = 0
      this.minerOut = this.nextId++
      this.mined++
    }
  }

  minerState(): string {
    if (!this.powered) return 'unpowered'
    return this.minerOut !== -1 && this.belts[0] !== -1 ? 'blocked' : 'working'
  }

  smelterState(): string {
    if (!this.powered) return 'unpowered'
    if (this.smelterProc === -1) return 'idle'
    return this.smelterProgress >= LabSim.SMELT_TICKS ? 'blocked' : 'working'
  }

  storageState(): string {
    if (!this.powered) return 'unpowered'
    return this.storage >= LabSim.STORAGE_CAP ? 'blocked' : 'working'
  }

  // Slot 0 = miner output, 1..4 = belts, 5 = smelter input, 6 = furnace, 7 = bar out.
  itemSlots(): Map<number, number> {
    const d = new Map<number, number>()
    if (this.minerOut !== -1) d.set(this.minerOut, 0)
    this.belts.forEach((id, k) => id !== -1 && d.set(id, k + 1))
    if (this.smelterIn !== -1) d.set(this.smelterIn, 5)
    if (this.smelterProc !== -1) d.set(this.smelterProc, 6)
    if (this.smelterOut !== -1) d.set(this.smelterOut, 7)
    return d
  }
}
