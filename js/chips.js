import * as T from 'three'
import { BOX, Boxes, C, ease, rand, sign, solid } from './film.js'

const mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k)
export class Chip {
  constructor(w, d, nm = 330) {
    this.w = w; this.d = d; this.group = new T.Group(); this.live = false; this.powered = false
    this.say = () => {}; this.sfx = () => {}; this.power = () => {}
    const slab = solid(BOX, { color: C.ink, film: .62, nm }); slab.scale.set(w - .14, .5, d - .14); slab.position.y = -.5
    const nx = Math.round(w * 3.2), nz = Math.round(d * 3.2)
    this.pads = new Boxes((nx + nz) * 2, { film: .15, edge: 0 })
    let i = 0
    for (const s of [-1, 1]) {
      for (let k = 0; k < nx; k++) this.pads.put(i++, (k + .5 - nx / 2) * (w - .3) / nx, -.36, s * (d / 2 - .05), .14, .2, .1)
      for (let k = 0; k < nz; k++) this.pads.put(i++, s * (w / 2 - .05), -.36, (k + .5 - nz / 2) * (d - .3) / nz, .1, .2, .14)
    }
    this.lightPads()
    this.group.add(slab, this.pads)
  }
  lightPads() { for (let i = 0; i < this.pads.count; i++) this.pads.paint(i, this.powered ? C.teal : C.copper, this.powered ? 1 : .25) }
  setPowered() { this.powered = true; this.lightPads() }
  scatter(n, seed, x0, z0, x1, z1, max = .3) { // filler logic cells
    const r = rand(seed), b = new Boxes(n, { film: .85, nm: 260 })
    for (let i = 0; i < n; i++) { b.put(i, x0 + r() * (x1 - x0), 0, z0 + r() * (z1 - z0), .06 + r() * .2, .05 + r() * r() * max, .06 + r() * .14); b.paint(i, mix(C.deep, C.violet, r())) }
    this.group.add(b); return b
  }
  hover() {} leave() {} tap() {} update() {}
}

const PEOPLE = [
  { name: 'Deniz', dept: 'Industrial Engineering', goal: 'Pass the statistics midterm', when: 'Library, weekday evenings', yes: true },
  { name: 'Ece', dept: 'Architecture', goal: 'Finish a studio model by Friday', when: 'Campus café, mornings', yes: false },
  { name: 'Kerem', dept: 'Computer Engineering', goal: 'Understand pipelining', when: 'Library, Saturday', yes: true },
  { name: 'Mira', dept: 'Molecular Biology', goal: 'Review genetics together', when: 'Quiet floor, after 17:00', yes: true },
  { name: 'Can', dept: 'Law', goal: 'Practise case summaries', when: 'Reading room, Sundays', yes: false },
]
const wrap = (g, s, x, y, w, lh) => { let l = ''; for (const t of s.split(' ')) { if (g.measureText(l + t).width > w) { g.fillText(l, x, y); y += lh; l = '' } l += t + ' ' } g.fillText(l, x, y); return y + lh }
const hex = n => '#' + n.toString(16).padStart(6, '0')

export class Study extends Chip {
  constructor() {
    super(3, 5, 420)
    const bezel = solid(BOX, { color: C.deep, film: .8, nm: 240 }); bezel.scale.set(2.62, .22, 4.5); this.group.add(bezel)
    const glass = solid(BOX, { color: C.amber, film: .1, edge: 0, glow: .75 }); glass.scale.set(2.42, .03, 4.2); glass.position.y = .21; this.group.add(glass)
    this.cards = [0, 1, 2].map(i => {
      const g = new T.Group(), back = solid(BOX, { color: C.violet, film: .35 }); back.scale.set(2.14, .05, 3.3)
      const face = sign(2.1, 3.26, (c, p) => p && this.draw(c, p), 220); face.rotation.x = -Math.PI / 2; face.position.y = .056
      g.add(back, face); g.face = face; g.x = 0; g.gone = 0; g.slot = i; this.group.add(g); return g
    })
    this.n = 0; this.cards.forEach((c, i) => this.deal(c, i)); this.pull = 0; this.grab = true
  }
  draw(g, p) {
    g.fillStyle = hex(C.pale); g.fillRect(0, 0, 2.1, 3.26)
    const r = rand(p.name.length * 971 + p.name.charCodeAt(0) * 7919), ink = hex(C.ink)
    g.fillStyle = [hex(C.violet), hex(C.pink), '#0b9f92'][PEOPLE.indexOf(p) % 3]; g.fillRect(.14, .14, 1.82, 1.14)
    g.fillStyle = hex(C.pale) // a pattern stands in for the hidden photo
    for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) if (r() > .52) { const s = .17; g.fillRect(.2 + x * s + .001, .2 + y * s, s, s); g.fillRect(.2 + (9 - x) * s, .2 + y * s, s, s) }
    g.fillStyle = ink; g.font = '800 .34px Anybody'; g.fillText(p.name, .14, 1.66)
    g.font = '600 .148px "Familjen Grotesk"'; g.fillText(p.dept, .14, 1.88)
    g.font = '500 .16px "Familjen Grotesk"'; const y = wrap(g, p.goal, .14, 2.24, 1.8, .2)
    g.font = '500 .135px "Familjen Grotesk"'; wrap(g, p.when, .14, y + .06, 1.8, .18)
    g.fillStyle = ink; g.fillRect(.14, 2.92, 1.82, .02); g.font = '500 .115px "Familjen Grotesk"'; g.fillText('Photo hidden until you both agree', .14, 3.1)
  }
  deal(c, slot) { c.slot = slot; c.gone = 0; c.x = 0; c.p = PEOPLE[this.n++ % PEOPLE.length]; c.face.redraw(c.p); c.y = -.6 }
  get top() { return this.cards.find(c => c.slot === 0) }
  drag(dx, end) { this.pull = dx; if (end) { if (Math.abs(dx) > .75) this.swipe(Math.sign(dx)); this.pull = 0 } }
  swipe(dir) {
    const c = this.top; if (this.cards.some(o => o.gone)) return // one card leaves at a time
    c.gone = dir; c.x = this.pull; this.pull = 0
    this.cards.forEach(o => { if (o !== c) o.slot-- }); c.slot = 9
    if (dir > 0 && c.p.yes) { this.say(`${c.p.name} said yes too. Next, the app helps you both pick a place and a time.`); this.sfx('win'); this.power() }
    else { this.say(dir > 0 ? `Sent to ${c.p.name}. You'll hear back if it's mutual.` : `Passed on ${c.p.name}.`); this.sfx('tick') }
    setTimeout(() => this.deal(c, 2), 520)
  }
  tap() { this.say('Drag the card right to connect, left to pass.') }
  update(dt) {
    for (const c of this.cards) {
      if (c.gone) { c.x += c.gone * dt * 14; c.position.y += dt * 2.5 } else {
        c.x = c.slot === 0 ? (this.pull || ease(c.x, 0, dt, 14)) : 0
        c.y = ease(c.y ?? 0, 0, dt); c.position.y = ease(c.position.y, .55 + (2 - c.slot) * .13 + c.y, dt, 12)
      }
      c.position.x = c.x; c.position.z = Math.abs(c.x) * .15 + c.slot % 9 * .05; c.rotation.y = -c.x * .22; c.rotation.z = -c.x * .1
      c.visible = c.slot !== 9 || !!c.gone
    }
  }
}

export class Sync extends Chip {
  constructor() {
    super(4, 3, 300)
    const bits = this.towers = new Boxes(36, { film: .8, nm: 280 }); let i = 0
    for (const [k, x] of [-1.3, 0, 1.3].entries()) for (let j = 0; j < 12; j++) { bits.put(i, x, j * .13, -.85, .72 - (j % 2) * .1, .11, .62 - (j % 2) * .1); bits.paint(i++, mix(C.deep, [C.teal, C.violet, C.pink][k], .55)) }
    this.desks = new Boxes(16, { film: .35 }); this.spots = []
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) this.spots.push({ x: -1.35 + c * .9, z: .2 + r * .72, taken: [2, 4, 7].includes(r * 4 + c), h: 0 })
    this.packets = new Boxes(24, { film: 0, edge: 0 }); this.trips = []
    this.group.add(bits, this.desks, this.packets)
    this.labels = [['Flutter app', -1.3], ['Spring Boot', 0], ['Gemini service', 1.3]].map(([text, x]) => ({ text, at: new T.Vector3(x, 1.75, -.85) }))
    this.grid = { cols: 4, rows: 2, at: (c, r) => [-1.35 + c * .9, .2 + r * .72] }; this.over = -1
  }
  find(x, z) { return this.spots.findIndex(s => Math.abs(s.x - x) < .44 && Math.abs(s.z - z) < .36) }
  hover(x, z) { this.over = this.find(x, z) } leave() { this.over = -1 }
  tap(x, z) {
    const i = this.find(x, z), s = this.spots[i]; if (!s) return
    const app = [-1.3, -.4], server = [0, -.4], ai = [1.3, -.4], here = [s.x, s.z]
    if (s.mine) { s.mine = false; this.sfx('tick'); return this.say(`Desk ${i + 1} is free again.`) }
    if (s.taken) {
      const free = this.spots.findIndex(q => !q.taken && !q.mine), f = this.spots[free]
      this.sfx('no')
      if (!f) return this.say(`Desk ${i + 1} is taken, and so is every other desk.`)
      this.trips.push({ pts: [here, app, server, ai, [f.x, f.z]], t: 0, done: () => { f.flash = 1.5 } })
      return this.say(`Desk ${i + 1} is taken. The AI service suggests desk ${free + 1}.`)
    }
    this.trips.push({ pts: [here, app, server, here], t: 0, done: () => { this.spots.forEach(q => { q.mine = false }); s.mine = true; this.sfx('win'); this.say(`Desk ${i + 1} is yours. The server checked your token and locked the slot.`); this.power() } })
    this.sfx('tick'); this.say(`Reserving desk ${i + 1}…`)
  }
  update(dt, t) {
    this.spots.forEach((s, i) => {
      s.flash = Math.max(0, (s.flash || 0) - dt); s.h = ease(s.h, this.over === i ? .3 : .14, dt, 14)
      const col = s.mine ? C.teal : s.taken ? C.deep : C.pale
      this.desks.put(i * 2, s.x, .02, s.z, .66, s.h, .44); this.desks.paint(i * 2, s.flash ? C.teal : col, s.taken && !s.flash ? .1 : .8)
      this.desks.put(i * 2 + 1, s.x, .02, s.z + .3, .24, .1, .1); this.desks.paint(i * 2 + 1, s.taken || s.mine ? C.pink : C.violet, .7)
    })
    let n = 0
    for (const trip of this.trips) {
      trip.t += dt * 1.9
      for (let k = 0; k < 6 && n < 24; k++) {
        const u = Math.min(trip.pts.length - 1.001, Math.max(0, trip.t - k * .06)), a = trip.pts[u | 0], b = trip.pts[(u | 0) + 1], f = u % 1
        this.packets.put(n, a[0] + (b[0] - a[0]) * f, .25 + Math.sin(f * Math.PI) * .5, a[1] + (b[1] - a[1]) * f, .13 - k * .015, .13 - k * .015, .13 - k * .015); this.packets.paint(n++, C.pale, 1)
      }
      if (trip.t >= trip.pts.length - 1) { trip.over = true; trip.done() }
    }
    this.trips = this.trips.filter(q => !q.over)
    while (n < 24) this.packets.put(n++, 0, -999, 0, 0, 0, 0)
  }
}

export class Erp extends Chip {
  constructor() {
    super(3, 7, 380)
    this.box = new Boxes(40, { film: .5, nm: 300 }); this.group.add(this.box); this.streak = 0; this.over = -1
    const r = this.r = rand(Date.now() % 1e6 + 7)
    this.batches = Array.from({ length: 8 }, (_, i) => {
      const b = { x: i % 2 ? .68 : -.68, z: -2.45 + (i >> 1) * 1.62, lift: 0, fly: -1, tone: mix(C.violet, [C.teal, C.pink, C.copper, C.violet][i % 4], .35) }
      b.tag = sign(.98, .42, (g, d, tone) => { if (!d) return; g.fillStyle = tone || hex(C.pale); g.fillRect(0, 0, .98, .42); g.fillStyle = hex(C.ink); g.font = '700 .27px "Familjen Grotesk"'; g.textAlign = 'center'; g.fillText(d + (d === 1 ? ' day' : ' days'), .49, .31) }, 200)
      b.tag.rotation.x = -Math.PI / 2; this.group.add(b.tag); return b
    })
    this.batches.forEach(b => this.fill(b))
    this.grid = { cols: 2, rows: 4, at: (c, r) => [c ? .68 : -.68, -2.45 + r * 1.62] }
  }
  fill(b) { let d; do d = 2 + Math.floor(this.r() * 88); while (this.batches?.some(o => o.days === d)); b.days = d; b.qty = 2 + Math.floor(this.r() * 4); b.tag.redraw(d) }
  find(x, z) { return this.batches.findIndex(b => Math.abs(b.x - x) < .68 && Math.abs(z - b.z) < .8) }
  hover(x, z) { this.over = this.find(x, z) } leave() { this.over = -1 }
  tap(x, z) {
    const b = this.batches[this.find(x, z)]; if (!b || this.busy) return
    const first = this.batches.reduce((a, o) => o.days < a.days ? o : a)
    if (b !== first) { this.streak = 0; first.flash = 1.2; first.tag.redraw(first.days, hex(C.teal)); setTimeout(() => first.tag.redraw(first.days), 1200); this.sfx('no'); return this.say(`That batch keeps for ${b.days} days. Another one expires in ${first.days}, so it leaves first.`) }
    this.busy = true; b.fly = 0; this.streak++; this.sfx('tick')
    setTimeout(() => { b.fly = -1; this.fill(b); this.busy = false }, 480)
    if (this.streak >= 3) { this.sfx('win'); this.power(); this.say(`${this.streak} in a row. Nothing expires on your shelf.`) } else this.say(`Correct, ${b.days} ${b.days === 1 ? 'day' : 'days'} left. ${3 - this.streak} more in a row to power this block.`)
  }
  update(dt) {
    let n = 0
    this.batches.forEach((b, i) => {
      b.lift = ease(b.lift, this.over === i ? .12 : 0, dt, 14); b.flash = Math.max(0, (b.flash || 0) - dt); if (b.fly >= 0) b.fly += dt
      b.tag.position.set(b.x, .05 + (b.qty - (b.fly >= 0 ? 1 : 0)) * .27 + b.lift * (b.qty + 1) * .5, b.z)
      for (let k = 0; k < 5; k++) {
        const top = k === b.qty - 1 && b.fly >= 0, f = top ? b.fly : 0
        if (k < b.qty) this.box.put(n, b.x + f * 7 * Math.sign(b.x), .02 + k * .27 + b.lift * (k + 1) * .5 + f * 3.4 - f * f * 3, b.z, 1.04 - (k % 2) * .05, .24, .98 - (k % 2) * .05, f * 3); else this.box.put(n, 0, -999, 0, 0, 0, 0)
        this.box.paint(n++, b.flash ? new T.Color(C.teal) : b.tone, b.flash ? 1 : top ? .8 : .12)
      }
    })
  }
}

export class Tools extends Chip {
  constructor() {
    super(3, 5, 270)
    this.bars = new Boxes(9, { film: .3 }); this.cells = new Boxes(8, { film: .3 }); this.pages = new Boxes(8, { film: .1 })
    this.group.add(this.bars, this.cells, this.pages)
  }
  update(dt, t) {
    for (let i = 0; i < 9; i++) { this.bars.put(i, -1.04 + i * .26, 0, -1.6, .19, .12 + 1.05 * Math.abs(Math.sin(t * (1.3 + i * .23) + i * 1.7) * Math.sin(t * .7 + i)), .5); this.bars.paint(i, mix(C.pink, C.amber, i / 8), .75) }
    ;[.95, .38, .7, .18].forEach((v, i) => { const x = -.99 + i * .66; this.cells.put(i, x, 0, 0, .46, .1, .8); this.cells.paint(i, C.violet); const f = i === 3 ? (v + t * .12) % 1 : v; this.cells.put(4 + i, x, .1, .4 - f * .38, .36, .2, f * .76); this.cells.paint(4 + i, i === 3 ? C.teal : f < .4 ? C.pink : C.pale, .85) })
    for (let i = 0; i < 8; i++) { const u = (t * .16 + i / 8) % 1, out = Math.min(1, Math.max(0, u * 4 - 3)); this.pages.put(i, -.6 + out * 1.2, .04 + u * .5 + Math.sin(out * Math.PI) * .4, 1.62, .86, .03, .98, out * .2); this.pages.paint(i, out > .5 ? C.pink : C.pale, .8) }
  }
}

export class Chain extends Chip {
  constructor() {
    super(5, 2, 360)
    this.blocks = new Boxes(36, { film: .85, nm: 250 }); let i = 0
    for (let m = 0; m < 3; m++) for (let k = 0; k < 12; k++) { this.blocks.put(i, -1.6 + m * 1.6 + (k % 4 - 1.5) * .26, 0, ((k / 4 | 0) - 1) * .36, .22, .16 + ((k * 7 + m * 5) % 6) * .07, .3); this.blocks.paint(i++, mix(C.deep, [C.pink, C.violet, C.teal][m], .6)) }
    this.flow = new Boxes(10, { film: 0, edge: 0 }); this.group.add(this.blocks, this.flow); this.rate = .35
  }
  update(dt, t) { for (let i = 0; i < 10; i++) { const u = (t * this.rate + i / 10) % 1; this.flow.put(i, -2.2 + u * 4.4, .04, .72, .16, .07, .07); this.flow.paint(i, C.pale, 1) } }
}
