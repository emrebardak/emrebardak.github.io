import { astar } from './path.js'
export const W = 9, H = 7, START = [0, 3], GOAL = [8, 3], WAVES = 5
export const TOWERS = {
  basic: { name: 'Basic', cost: 40, dmg: 9, every: .42, range: 1.9 },
  advanced: { name: 'Advanced', cost: 90, dmg: 26, every: .7, range: 2.5 },
  supreme: { name: 'Supreme', cost: 170, dmg: 74, every: 1.1, range: 3.2 },
}
const FOES = {
  basic: { hp: 34, speed: 1.5, pay: 7 }, advanced: { hp: 90, speed: 1.25, pay: 12 }, elite: { hp: 260, speed: .85, pay: 30 },
}
const ROCKS = [[2, 1], [6, 5], [4, 0], [4, 6]]
const id = (x, y) => y * W + x

export class Defense {
  constructor() { this.reset() }
  reset() {
    Object.assign(this, { credits: 130, lives: 8, wave: 0, towers: [], foes: [], queue: [], clock: 0, over: '', next: 1 })
    this.blocked = new Set(ROCKS.map(r => id(...r)))
    this.route = astar(W, H, this.blocked, START, GOAL)
  }
  get running() { return this.queue.length + this.foes.length > 0 }
  towerAt(x, y) { return this.towers.find(t => t.x === x && t.y === y) }
  build(x, y, kind) {
    const k = TOWERS[kind]
    if (this.over) return 'Start a new game first.'
    if (this.blocked.has(id(x, y))) return 'That cell is already full.'
    if (this.credits < k.cost) return `${k.name} costs ${k.cost}. You have ${this.credits}.`
    if ((x === START[0] && y === START[1]) || (x === GOAL[0] && y === GOAL[1])) return 'Keep the entrance and exit clear.'
    const cell = f => [Math.round(f.x), Math.round(f.y)]
    if (this.foes.some(f => cell(f).join() === `${x},${y}`)) return 'An enemy is standing there.'
    const trial = new Set(this.blocked).add(id(x, y))
    const route = astar(W, H, trial, START, GOAL)
    const paths = this.foes.map(f => astar(W, H, trial, cell(f), GOAL).path)
    if (!route.path || paths.includes(null)) return 'That would seal the exit. Leave them a way through.'
    this.blocked = trial; this.route = route; this.credits -= k.cost
    this.foes.forEach((f, i) => { f.path = paths[i]; f.at = Math.min(1, paths[i].length - 1) })
    this.towers.push({ x, y, kind, cool: 0, aim: 0 })
    return ''
  }
  start() {
    if (this.running || this.over) return
    const w = this.wave++
    const list = [...Array(5 + 3 * w).fill('basic'), ...Array(2 * w).fill('advanced'), ...Array(Math.max(0, w - 1)).fill('elite')]
    this.queue = list.map((kind, i) => ({ kind, at: i * Math.max(.38, .8 - w * .08) }))
    this.clock = 0
  }
  step(dt) {
    const out = []
    if (this.over) return out
    this.clock += dt
    while (this.queue[0]?.at <= this.clock) {
      const { kind } = this.queue.shift(), f = FOES[kind]
      this.foes.push({ id: this.next++, kind, hp: f.hp, max: f.hp, x: START[0] - .6, y: START[1], path: this.route.path, at: 0, done: 0 })
    }
    for (const f of this.foes) {
      let go = FOES[f.kind].speed * dt
      f.done += go
      while (go > 0 && f.at < f.path.length) {
        const [tx, ty] = f.path[f.at], dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy)
        if (d <= go) { f.x = tx; f.y = ty; f.at++; go -= d } else { f.x += dx / d * go; f.y += dy / d * go; go = 0 }
      }
      if (f.at >= f.path.length) { f.hp = 0; f.leaked = true; this.lives--; out.push({ type: 'leak' }) }
    }
    for (const t of this.towers) {
      const k = TOWERS[t.kind]
      t.cool -= dt
      const near = this.foes.filter(f => f.hp > 0 && Math.hypot(f.x - t.x, f.y - t.y) <= k.range)
      const f = near.sort((a, b) => (a.path.length - a.at) - (b.path.length - b.at))[0]
      if (!f) continue
      t.aim = Math.atan2(f.x - t.x, f.y - t.y)
      if (t.cool > 0) continue
      t.cool = k.every; f.hp -= k.dmg
      out.push({ type: 'shot', from: t, to: { x: f.x, y: f.y }, kind: t.kind })
      if (f.hp <= 0) { this.credits += FOES[f.kind].pay; out.push({ type: 'kill', x: f.x, y: f.y }) }
    }
    this.foes = this.foes.filter(f => f.hp > 0)
    if (this.lives <= 0) { this.lives = 0; this.over = 'lost' }
    else if (!this.running && this.wave === WAVES) this.over = 'won'
    return out
  }
}
export { ROCKS }
