import * as T from '../vendor/three.js'
import { BOX, Boxes, C, ease, solid } from './film.js'
import { Chip } from './chips.js'
import { Defense, GOAL, H, ROCKS, START, TOWERS, W, WAVES } from './defense.js'
import * as chess from './chess.js'
import { PROGRAMS, SCREEN, VSCPU, assemble } from './vscpu.js'

const mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k)
const HIDE = [0, -999, 0, 0, 0, 0]

export class Tower extends Chip {
  constructor() {
    super(6, 5, 310)
    this.s = .62; this.game = new Defense(); this.kind = 'basic'; this.over = null
    this.cells = new Boxes(W * H, { film: .2, nm: 280 }); this.rocks = new Boxes(ROCKS.length * 5, { film: .45, nm: 220 })
    this.foes = new Boxes(80, { film: .3 }); this.shots = new Boxes(40, { film: 0, edge: 0 }); this.beams = []; this.flash = new Float32Array(W * H); this.guns = []
    this.gates = new Boxes(2, { film: .1 }); [START, GOAL].forEach(([c, r], i) => { const [x, z] = this.pos(c, r); this.gates.put(i, x + (i ? .5 : -.5) * this.s, 0, z, .1, .5, this.s * .9); this.gates.paint(i, i ? C.teal : C.pink, .9) })
    ROCKS.forEach(([c, r], i) => { const [x, z] = this.pos(c, r); for (let k = 0; k < 5; k++) { const u = k ? .15 : 0; this.rocks.put(i * 5 + k, x + [0, -u, u, -u, u][k], .06, z + [0, -u, -u, u, u][k], .24, [.55, .3, .42, .36, .24][k], .24); this.rocks.paint(i * 5 + k, mix(C.deep, C.violet, k / 6)) } })
    this.pool = new T.Group(); this.group.add(this.cells, this.rocks, this.foes, this.shots, this.gates, this.pool)
    this.grid = { cols: W, rows: H, at: (c, r) => this.pos(c, r) }; this.changed = () => {}
    this.showSearch()
  }
  pos(c, r) { return [(c - (W - 1) / 2) * this.s, (r - (H - 1) / 2) * this.s] }
  cell(x, z) { const c = Math.round(x / this.s + (W - 1) / 2), r = Math.round(z / this.s + (H - 1) / 2); return c >= 0 && r >= 0 && c < W && r < H ? [c, r] : null }
  hover(x, z) { this.over = this.cell(x, z) } leave() { this.over = null }
  showSearch() { this.game.route.seen.forEach((i, n) => { this.flash[i] = 1 + n * .045 }) }
  tap(x, z) {
    const c = this.cell(x, z); if (!c) return
    const why = this.game.build(...c, this.kind)
    if (why) { this.sfx('no'); return this.say(why) }
    this.guns.push(this.gun(...c, this.kind)); this.sfx('tick'); this.showSearch(); this.changed()
    this.say(`${TOWERS[this.kind].name} tower placed. A* looked at ${this.game.route.seen.length} cells and found a route of ${this.game.route.path.length - 1} steps.`)
  }
  gun(c, r, kind) {
    const g = new T.Group(), [x, z] = this.pos(c, r), n = { basic: 0, advanced: 1, supreme: 2 }[kind], tone = [C.teal, C.amber, C.pink][n]
    const part = (col, sx, sy, sz, y, z = 0, glow = 0) => { const m = solid(BOX, { color: col, film: .35, glow }); m.scale.set(sx, sy, sz); m.position.set(0, y, z); return m }
    const head = new T.Group().add(part(tone, .3, .16, .3, 0, 0, .55), part(C.pale, .08 + n * .03, .08, .34, .05, .22, .5)); head.position.y = .3 + n * .16
    g.add(part(C.violet, .5, .1, .5, .05), part(C.deep, .26, .2 + n * .16, .26, .13), head)
    if (n === 2) g.add(part(C.pink, .46, .05, .46, .3, 0, .6))
    g.position.set(x, 0, z); g.head = head; g.pop = 0; this.pool.add(g); return g
  }
  reset() { this.game.reset(); this.pool.children.forEach(g => g.traverse(m => m.material?.dispose())); this.pool.clear(); this.guns = []; this.beams = []; this.showSearch(); this.changed() }
  start() { if (this.game.over) { this.reset(); return this.say('New game. Build something, then start the wave.') } if (this.game.running) return; this.game.start(); this.sfx('tick'); this.say(`Wave ${this.game.wave} of ${WAVES}. Keep building while they walk.`); this.changed() }
  update(dt, t, live) {
    const G = this.game
    if (live && G.running) {
      const was = G.running, ev = G.step(dt)
      for (const e of ev) {
        if (e.type === 'shot') { const [x0, z0] = this.pos(e.from.x, e.from.y), [x1, z1] = this.pos(e.to.x, e.to.y); this.beams.push({ x0, z0, x1, z1, t: 0, kind: e.kind }); this.sfx('shot') }
        if (e.type === 'leak') { this.sfx('no'); this.say(`One got through. ${G.lives} lives left.`) }
      }
      if (ev.some(e => e.type !== 'shot') || !G.running) this.changed()
      if (G.over === 'won') { this.sfx('win'); this.say(`All ${WAVES} waves cleared with ${G.lives} lives left.`); this.power() }
      else if (G.over === 'lost') this.say('They broke through. Longer routes give your towers more time.')
      else if (was && !G.running) this.say(`Wave ${G.wave} cleared. Build, then start the next one.`)
    }
    const route = new Set(G.route.path.map(([x, y]) => y * W + x))
    for (let i = 0; i < W * H; i++) {
      const c = i % W, r = i / W | 0, [x, z] = this.pos(c, r), on = this.over?.[0] === c && this.over[1] === r
      this.flash[i] = Math.max(0, this.flash[i] - dt * 1.6); const f = this.flash[i] > 0 && this.flash[i] < 1 ? this.flash[i] : 0
      this.cells.put(i, x, 0, z, this.s - .05, .06 + (on ? .07 : 0) + f * .12, this.s - .05)
      this.cells.paint(i, on ? C.pale : f ? mix(C.violet, C.teal, f) : route.has(i) ? 0x8f5cff : C.deep, on ? .9 : f ? f : route.has(i) ? .55 : .12)
    }
    G.towers.forEach((w, i) => { const g = this.guns[i]; if (!g) return; g.pop = ease(g.pop, 1, dt, 9); g.scale.setScalar(g.pop); let d = w.aim - g.head.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.head.rotation.y += d * Math.min(1, dt * 14) })
    for (let i = 0; i < 40; i++) {
      const f = G.foes[i]; if (!f) { this.foes.put(i * 2, ...HIDE); this.foes.put(i * 2 + 1, ...HIDE); continue }
      const [x, z] = this.pos(f.x, f.y), s = { basic: .2, advanced: .27, elite: .37 }[f.kind], y = .1 + Math.abs(Math.sin(f.done * 5)) * .08
      this.foes.put(i * 2, x, y, z, s, s, s, f.done * 1.5); this.foes.paint(i * 2, { basic: C.pink, advanced: C.copper, elite: C.pale }[f.kind], .7)
      this.foes.put(i * 2 + 1, x, y + s + .1, z, s * 1.3 * f.hp / f.max, .05, .05); this.foes.paint(i * 2 + 1, C.teal, 1)
    }
    this.beams = this.beams.filter(b => (b.t += dt) < .14)
    for (let i = 0; i < 40; i++) {
      const b = this.beams[i]; if (!b) { this.shots.put(i, ...HIDE); continue }
      const dx = b.x1 - b.x0, dz = b.z1 - b.z0, k = 1 - b.t / .14, w = { basic: .035, advanced: .06, supreme: .11 }[b.kind] * k
      this.shots.put(i, (b.x0 + b.x1) / 2, .36, (b.z0 + b.z1) / 2, w, w, Math.hypot(dx, dz), Math.atan2(dx, dz)); this.shots.paint(i, b.kind === 'supreme' ? C.pink : C.pale, 1)
    }
  }
}

const turn = pts => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), 28)
const FOOT = [[0, 0], [.155, 0], [.155, .04], [.12, .07], [.07, .12]]
const BODY = {
  p: turn([...FOOT, [.05, .22], [.09, .25], [.04, .27], [.085, .33], [.07, .4], [0, .43]]),
  r: turn([...FOOT, [.075, .3], [.13, .33], [.13, .45], [.085, .45], [.085, .4], [0, .4]]),
  b: turn([...FOOT, [.05, .32], [.1, .35], [.05, .37], [.09, .45], [.05, .55], [.025, .57], [.03, .6], [0, .62]]),
  q: turn([...FOOT, [.055, .4], [.11, .44], [.06, .46], [.13, .62], [.08, .6], [.05, .66], [0, .68]]),
  k: turn([...FOOT, [.06, .42], [.12, .46], [.065, .48], [.11, .64], [.05, .68], [0, .68]]),
  l: turn([...FOOT, [.045, .2], [.09, .24], [.045, .28], [.045, .44], [.09, .48], [.045, .52], [.04, .66], [.07, .7], [.05, .77], [0, .79]]),
  n: turn([...FOOT, [.08, .16], [.1, .19], [0, .2]]),
}
const HEAD = (() => { const s = new T.Shape([[-.1, 0], [.09, 0], [.1, .14], [.04, .3], [.05, .36], [-.01, .31], [-.16, .2], [-.14, .13], [-.03, .15]].map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: .09, bevelSize: .015, bevelThickness: .02, bevelSegments: 2 }).translate(0, .17, -.045) })()
const CROSS = [new T.BoxGeometry(.035, .16, .035).translate(0, .75, 0), new T.BoxGeometry(.11, .035, .035).translate(0, .77, 0)]
const NAMES = { P: 'Pawn', N: 'Knight', B: 'Bishop', R: 'Rook', Q: 'Queen', K: 'King', L: 'LongMan' }
const sq = i => 'abcdefgh'[i % 8] + ((i >> 3) + 1)

export class Chess extends Chip {
  constructor() {
    super(4, 4, 340)
    this.s = .455; this.cells = new Boxes(64, { film: .12, nm: 300 }); this.men = new T.Group(); this.fall = []
    this.rings = chess.PORTALS.flatMap((p, i) => [p.from, p.to].map((at, k) => {
      const m = solid(new T.TorusGeometry(k ? .13 : .18, k ? .022 : .035, 10, 40).rotateX(Math.PI / 2), { color: i ? C.pink : 0x00b3a1, edge: 0, film: .1, glow: .9 }), [x, z] = this.pos(at)
      m.position.set(x, .1, z); m.portal = i; m.mouth = !k; return m
    }))
    this.group.add(this.cells, this.men, ...this.rings); this.grid = { cols: 8, rows: 8, at: (c, r) => [(c - 3.5) * this.s, (r - 3.5) * this.s] }
    this.reset()
  }
  pos(i) { return [(i % 8 - 3.5) * this.s, (3.5 - (i >> 3)) * this.s] }
  at(x, z) { const c = Math.round(x / this.s + 3.5), r = Math.round(3.5 - z / this.s); return c >= 0 && r >= 0 && c < 8 && r < 8 ? r * 8 + c : -1 }
  man(p, i) {
    const g = new T.Group(), t = p.toLowerCase(), w = chess.isWhite(p), o = { color: w ? C.pale : 0x2a0f55, film: w ? .12 : .6, edge: 0, nm: w ? 300 : 260, glow: w ? .35 : 0 }
    const m = solid(BODY[t], o); g.add(m)
    if (t === 'n') { const h = new T.Mesh(HEAD, m.material); h.rotation.y = w ? -.5 : .5 + Math.PI; g.add(h) }
    if (t === 'k') CROSS.forEach(c => g.add(new T.Mesh(c, m.material)))
    const [x, z] = this.pos(i); g.position.set(x, .08, z); g.to = i; g.path = 1; g.from = [x, z]; g.scale.setScalar(1.12); return g
  }
  reset(game = chess.start()) { this.game = game; this.men.clear(); this.board = this.game.b.map((p, i) => { if (!p) return null; const m = this.man(p, i); this.men.add(m); return m }); this.pick = -1; this.list = chess.moves(this.game); this.hot = -1; this.busy = false; this.last = []; this.token = (this.token || 0) + 1; this.fall = [] }
  hover(x, z) { this.hot = this.at(x, z) } leave() { this.hot = -1 }
  tap(x, z) {
    const i = this.at(x, z); if (i < 0 || this.busy || !this.game.w || !this.list.length) return
    const m = this.list.find(m => m.f === this.pick && m.t === i)
    if (m) return this.move(m)
    if (this.game.b[i] && chess.isWhite(this.game.b[i])) {
      this.pick = this.pick === i ? -1 : i; this.sfx('tick')
      const n = this.list.filter(m => m.f === i), portal = n.some(m => m.portal !== undefined)
      if (this.pick >= 0) this.say(`${NAMES[this.game.b[i]]} on ${sq(i)}: ${n.length ? `${n.length} ${n.length === 1 ? 'move' : 'moves'}${portal ? ', one through the portal' : ''}.` : 'no moves.'}`)
    } else this.pick = -1
  }
  shift(f, t, portal) { const m = this.board[f], old = this.board[t]; if (old) this.fall.push(old); this.board[t] = m; this.board[f] = null; m.from = [m.position.x, m.position.z]; m.to = t; m.path = 0; m.portal = portal }
  move(m) {
    const w = this.game.w, p = this.game.b[m.f]
    this.shift(m.f, m.t, m.portal !== undefined)
    if (m.castle) this.shift(...m.castle)
    if (m.ep) { const i = m.t + (w ? -8 : 8); this.fall.push(this.board[i]); this.board[i] = null }
    if (m.promo) { this.men.remove(this.board[m.t]); const n = this.man(m.promo, m.t); this.men.add(n); this.board[m.t] = n }
    this.game = chess.play(this.game, m); this.list = chess.moves(this.game); this.pick = -1; this.last = [m.f, m.t]; this.sfx(m.cap ? 'shot' : 'tick')
    const check = chess.inCheck(this.game), how = m.portal !== undefined ? ' through the portal' : ''
    let text = `${w ? 'You' : 'Black'}: ${NAMES[p.toUpperCase()]} to ${sq(m.t)}${how}${m.cap ? ', capturing' : ''}.`
    if (!this.list.length) { text += check ? (w ? ' Checkmate, you win.' : ' Checkmate. Start a new game to try again.') : ' Stalemate, a draw.'; if (check && w) { this.sfx('win'); this.power() } }
    else if (check) text += ' Check.'
    this.say(text)
    if (w && (m.cap || how)) this.power()
    if (w && this.list.length) { this.busy = true; const k = this.token; setTimeout(() => { if (k !== this.token) return; const r = chess.best(this.game); this.busy = false; this.move(r) }, 620) }
  }
  update(dt, t) {
    const aims = this.pick >= 0 ? this.list.filter(m => m.f === this.pick) : []
    for (let i = 0; i < 64; i++) {
      const [x, z] = this.pos(i), dark = (i % 8 + (i >> 3)) % 2 === 0, aim = aims.find(m => m.t === i), hot = this.hot === i
      this.cells.put(i, x, 0, z, this.s - .012, .07 + (hot ? .03 : 0) + (i === this.pick ? .05 : 0), this.s - .012)
      const base = dark ? C.violet : 0xffd982
      this.cells.paint(i, i === this.pick ? C.teal : aim ? (aim.cap ? C.pink : mix(base, C.teal, .72)) : this.last.includes(i) ? mix(base, C.pink, .3) : hot ? mix(base, 0xffffff, .3) : base, .72)
    }
    for (const m of this.men.children) {
      if (this.fall.includes(m)) { m.position.y -= dt * 3; m.scale.multiplyScalar(1 - dt * 4); if (m.position.y < -1) { this.men.remove(m); this.fall = this.fall.filter(f => f !== m) } continue }
      const [x, z] = this.pos(m.to); m.path = Math.min(1, m.path + dt * 2.6); const k = m.path * m.path * (3 - 2 * m.path)
      if (m.portal && m.path < 1) { const half = k < .5; m.position.set(half ? m.from[0] : x, .08 - (half ? k : 1 - k) * 1.6, half ? m.from[1] : z); m.scale.setScalar(1.12 * Math.max(.05, Math.abs(k - .5) * 2)) }
      else { m.position.set(m.from[0] + (x - m.from[0]) * k, .08 + Math.sin(k * Math.PI) * .35 + (m.to === this.pick ? .1 : 0), m.from[1] + (z - m.from[1]) * k); if (m.path === 1) { m.portal = false; m.scale.setScalar(1.12) } }
    }
    for (const r of this.rings) { const ready = !this.game.rest[0][r.portal]; r.position.y = .09 + (ready ? .02 + .02 * Math.sin(t * 3 + r.portal) : 0); r.material.uniforms.uGlow.value = ready ? .9 : .15 }
  }
}

export class Cpu extends Chip {
  constructor() {
    super(5, 5, 350)
    this.s = .265; this.px = new Boxes(256, { film: .3, nm: 260 }); this.h = new Float32Array(256); this.group.add(this.px)
    this.regs = new Boxes(14, { film: .3 }); this.group.add(this.regs); this.running = true; this.changed = () => {}; this.load(PROGRAMS.rings)
  }
  load(p) { const a = assemble(p.src); if (a.error) { this.running = false; return a.error } this.bin = a; this.speed = p.speed ?? 400; this.reset(); return '' }
  reset() { this.cpu = new VSCPU({ code: this.bin.code, mem: this.bin.mem.slice() }); this.changed() }
  step() { if (!this.cpu.halted) this.cpu.step(); this.running = false; this.changed() }
  update(dt, t, live) {
    const c = this.cpu
    if (live && this.running && !c.halted) {
      for (let n = Math.max(1, Math.round(this.speed * Math.min(dt, .034) * 60)); n-- && !c.halted;) c.step()
      this.changed(); if (c.halted) { this.running = false; this.say(c.halted); this.sfx('win'); this.changed() }
    }
    const A = this.a ??= new T.Color(C.deep), B = this.b ??= new T.Color(C.pink), D = this.c2 ??= new T.Color(C.amber), E = this.e ??= new T.Color(), s = this.s
    for (let i = 0; i < 256; i++) {
      const v = Math.min(15, c.mem[SCREEN + i]) / 15, h = this.h[i] = ease(this.h[i], v, dt, 13)
      this.px.put(i, ((i & 15) - 7.5) * s, 0, ((i >> 4) - 7.5) * s, s - .035, .05 + h * .85, s - .035)
      this.px.paint(i, h < .5 ? E.copy(A).lerp(B, h * 2) : E.copy(B).lerp(D, h * 2 - 1), .15 + h * .75)
    }
    for (let i = 0; i < 14; i++) { const on = c.pc >> (13 - i) & 1; this.regs.put(i, (i - 6.5) * .3, 0, 2.33, .22, on ? .16 : .06, .12); this.regs.paint(i, on ? C.teal : C.violet, on ? 1 : .2) }
  }
}
