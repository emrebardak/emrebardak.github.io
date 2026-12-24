// The Snowyard block's rules: a ball picks up snow where it rolls. Three balls make a snowman.
export const COLS = 23, ROWS = 18, CELL = .2
export const PARTS = [{ name: 'body', r: .46 }, { name: 'middle', r: .34 }, { name: 'head', r: .24 }]
export const TREE = { x: 1.35, z: -.8, r: .72 }, MAN = { x: -1.4, z: -.95, r: .52 }
const START = [.1, .9], SMALL = .16, PACK = .028, SPEED = 2.6
export const place = i => [(i % COLS - (COLS - 1) / 2) * CELL, ((i / COLS | 0) - (ROWS - 1) / 2) * CELL]
export class Yard {
  constructor() { this.reset() }
  reset() { this.snow = new Float32Array(COLS * ROWS).fill(1); this.built = 0; [this.x, this.z] = START; this.fresh() }
  fresh() { this.r = SMALL; this.to = null }
  aim(x, z) { const w = (COLS - 1) / 2 * CELL, d = (ROWS - 1) / 2 * CELL; this.to = [Math.min(w, Math.max(-w, x)), Math.min(d, Math.max(-d, z))] }
  get size() { return this.built < 3 ? Math.min(1, (this.r - SMALL) / (PARTS[this.built].r - SMALL)) : 1 }
  step(dt) { // true when a ball is big enough for its place on the snowman
    for (let i = 0; i < this.snow.length; i++) this.snow[i] = Math.min(1, this.snow[i] + dt * .012) // it keeps snowing
    if (!this.to || this.built > 2) return false
    const dx = this.to[0] - this.x, dz = this.to[1] - this.z, far = Math.hypot(dx, dz), go = Math.min(far, SPEED * dt)
    if (far < .01) { this.to = null; return false }
    this.x += dx / far * go; this.z += dz / far * go
    for (const o of [TREE, MAN]) { // roll around the tree and the snowman
      const ox = this.x - o.x, oz = this.z - o.z, d = Math.hypot(ox, oz) || .01, min = o.r + this.r * .6
      if (d < min) { this.x = o.x + ox / d * min - oz / d * go * .5; this.z = o.z + oz / d * min + ox / d * go * .5; if (Math.hypot(this.to[0] - o.x, this.to[1] - o.z) < min) this.to = null }
    }
    let took = 0; const reach = Math.max(.17, this.r * .8)
    for (let i = 0; i < this.snow.length; i++) {
      const [x, z] = place(i); if (this.snow[i] < .12 || Math.hypot(x - this.x, z - this.z) > reach) continue
      took += this.snow[i] - .1; this.snow[i] = .1
    }
    this.r = Math.cbrt(this.r ** 3 + took * CELL * CELL * PACK)
    if (this.r < PARTS[this.built].r) return false
    this.built++; this.fresh(); return true
  }
}
