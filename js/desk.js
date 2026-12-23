import * as T from '../vendor/three.js'
import { BOX, Boxes, C, ease, sign, solid } from './film.js'
import { Chip } from './chips.js'
import { Charge, GEAR, GOAL_SECONDS, LOW } from './charge.js'
import { PHOTOS } from './photos.js'

const mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k)
const hex = n => '#' + n.toString(16).padStart(6, '0')

const TONES = [C.violet, C.teal, C.pink, C.copper], STEPS = 8, BEAT = .21
const PITCH = [[220, 220, 262, 262, 196, 196, 165, 196], [440, 523, 440, 523, 392, 494, 330, 392], // nothing below 165 Hz: small speakers can't play it
  [440, 523, 587, 659, 784, 659, 587, 523]]
export class Tonegem extends Chip {
  constructor() {
    super(3, 4.5, 300)
    this.cells = new Boxes(4 * STEPS, { film: .3, nm: 270 }); this.head = new Boxes(2, { film: 0, edge: 0 }); this.group.add(this.cells, this.head)
    this.on = [1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1] // step by step, four tracks each
    this.kick = new Float32Array(32); this.playing = false; this.now = -1; this.queue = []; this.over = -1; this.changed = () => {}
    this.grid = { cols: 4, rows: STEPS, at: (c, r) => this.pos(r * 4 + c) }
  }
  pos(i) { return [(i % 4 - 1.5) * .66, ((i >> 2) - 3.5) * .515] }
  find(x, z) { const c = Math.round(x / .66 + 1.5), r = Math.round(z / .515 + 3.5); return c >= 0 && r >= 0 && c < 4 && r < STEPS ? r * 4 + c : -1 }
  hover(x, z) { this.over = this.find(x, z) } leave() { this.over = -1 }
  wake() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback' // or an iPhone's silent switch mutes the loop
      if (!this.ctx) { this.ctx = new AudioContext(); this.out = this.ctx.createDynamicsCompressor(); this.out.threshold.value = -20; this.out.ratio.value = 12; this.out.attack.value = .001; this.out.connect(this.ctx.destination) }
      this.ctx.resume()
    } catch { this.ctx = null }
  }
  get clock() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000 }
  voice(track, step, t) {
    if (!this.ctx) return
    const g = this.ctx.createGain(), o = this.ctx.createOscillator(), len = [.3, .5, .26, .14][track]
    o.type = ['sawtooth', 'triangle', 'square', 'sine'][track]
    if (track < 3) o.frequency.value = PITCH[track][step]
    else { o.frequency.setValueAtTime(step % 2 ? 2400 : 320, t); o.frequency.exponentialRampToValueAtTime(step % 2 ? 1800 : 70, t + len) }
    g.gain.setValueAtTime([.22, .5, .2, step % 2 ? .12 : .45][track], t); g.gain.exponentialRampToValueAtTime(.0008, t + len)
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len)
  }
  tap(x, z) {
    const i = this.find(x, z); if (i < 0) return
    this.wake(); this.on[i] ^= 1
    if (this.on[i]) { this.kick[i] = 1; this.voice(i % 4, i >> 2, this.clock) }
    this.say(this.playing ? 'Keep going. Each colour is an instrument, each row is a beat.' : 'Press play to hear your loop.')
  }
  play() { this.playing = !this.playing; if (this.playing) { this.wake(); this.step = 0; this.next = this.clock + .06; this.queue = []; this.say('Tap pads while it plays. Each colour is an instrument, each row is a beat.') } else this.now = -1; this.changed() }
  clear() { this.on.fill(0); this.say('Empty. Tap some pads.') }
  update(dt, t, live) {
    if (this.playing && !live) this.play()
    if (this.playing) {
      const c = this.clock; if (this.next < c - .2) this.next = c
      while (this.next < c + .12) { // schedule a little ahead so a slow frame never drops a beat
        for (let k = 0; k < 4; k++) if (this.on[this.step * 4 + k]) this.voice(k, this.step, this.next)
        this.queue.push([this.step, this.next]); this.next += BEAT; this.step = (this.step + 1) % STEPS
      }
      while (this.queue[0]?.[1] <= c) { this.now = this.queue.shift()[0]; for (let k = 0; k < 4; k++) if (this.on[this.now * 4 + k]) this.kick[this.now * 4 + k] = 1; if (this.now === STEPS - 1 && this.on.some(Boolean)) this.power() }
    }
    for (let i = 0; i < 32; i++) {
      const [x, z] = this.pos(i), k = this.kick[i] = ease(this.kick[i], 0, dt, 6), on = this.on[i], row = i >> 2 === this.now
      this.cells.put(i, x, 0, z, .58, .08 + (on ? .1 : 0) + k * .5 + (this.over === i ? .06 : 0), .43)
      this.cells.paint(i, on ? mix(TONES[i % 4], 0xffffff, k * .55) : this.over === i ? C.violet : row ? 0x5a3a94 : C.deep, on ? .85 : .25)
    }
    for (let s = 0; s < 2; s++) { if (this.now < 0) this.head.put(s, 0, -999, 0, 0, 0, 0); else this.head.put(s, s ? 1.37 : -1.37, 0, (this.now - 3.5) * .515, .1, .16, .4); this.head.paint(s, C.pale, 1) }
  }
}

const GREEN = 0x35c46a, RED = 0xff3b4e, WHITE = C.pale, GRAY = 0x6b6078
export class Gear extends Chip {
  constructor() {
    super(3, 2.5, 390)
    this.game = new Charge(); this.over = -1; this.changed = () => {}
    this.tubes = new Boxes(8, { film: .3 }); this.cable = new Boxes(8, { film: 0, edge: 0 }); this.group.add(this.tubes, this.cable)
    this.kit = GEAR.map((_, i) => { const g = this.device(i); g.position.set(this.x(i), 0, .42); this.group.add(g); return g })
    this.tags = GEAR.map((_, i) => { const s = sign(.6, .26, (g, v, col) => { if (v === undefined) return; g.fillStyle = col; g.fillRect(0, 0, .6, .26); g.fillStyle = hex(C.ink); g.font = '700 .2px "Familjen Grotesk"'; g.textAlign = 'center'; g.fillText(v + '%', .3, .2) }, 200); s.rotation.x = -Math.PI / 2; s.position.set(this.x(i), .03, .95); this.group.add(s); return s })
    this.grid = { cols: 4, rows: 1, at: c => [this.x(c), 0] }
  }
  x(i) { return -1.05 + i * .7 }
  device(i) {
    const g = new T.Group(); g.mats = []
    const add = (geo, sx, sy, sz, x, y, z, dark) => { const m = solid(geo, { color: dark ? C.ink : C.pale, film: .12, glow: dark ? 0 : .5, edge: geo === BOX ? 1 : 0 }); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); if (!dark) g.mats.push(m.material); return m }
    if (i === 0) { const dome = new T.SphereGeometry(.5, 24, 12, 0, 7, 0, Math.PI / 2); add(dome, .34, .36, .54, 0, 0, 0); add(BOX, .05, .06, .12, 0, .13, -.12, true) }
    if (i === 1) { add(BOX, .6, .07, .36, 0, 0, 0); for (let k = 0; k < 12; k++) add(BOX, .1, .05, .07, (k % 4 - 1.5) * .135, .07, ((k / 4 | 0) - 1) * .1, true) }
    if (i === 2) { add(new T.TorusGeometry(.19, .035, 8, 28, Math.PI), 1, 1, 1, 0, .16, 0); for (const s of [-1, 1]) { add(BOX, .1, .22, .22, s * .2, .02, 0); add(BOX, .04, .16, .16, s * .13, .05, 0, true) } }
    if (i === 3) { add(BOX, .42, .1, .24, 0, .03, 0); for (const s of [-1, 1]) { add(BOX, .13, .1, .34, s * .21, .02, .08); add(BOX, .07, .06, .07, s * .1, .13, .05, true) } }
    return g
  }
  find(x) { const i = Math.round((x + 1.05) / .7); return i >= 0 && i < 4 ? i : -1 }
  hover(x) { this.over = this.find(x) } leave() { this.over = -1 }
  start() { this.game.start(); this.say(`One cable, four devices. Keep them all alive for ${GOAL_SECONDS} seconds.`); this.sfx('tick'); this.changed() }
  tap(x) {
    const i = this.find(x); if (i < 0) return
    if (this.game.state !== 'on') this.start()
    this.game.plug = i; this.sfx('tick'); this.say(`Charging the ${GEAR[i].name}.`)
  }
  update(dt, t, live) {
    const G = this.game, was = G.state
    if (live) G.step(dt)
    if (was === 'on') this.changed()
    if (was === 'on' && G.state === 'won') { this.say(`${GOAL_SECONDS} seconds and nothing died. That's the whole point of the app.`); this.sfx('win'); this.power(); this.changed() }
    if (was === 'on' && G.state === 'lost') { this.say(`The ${GEAR[G.dead].name} died after ${Math.floor(G.time)} seconds. Tap any device to try again.`); this.sfx('no'); this.changed() }
    GEAR.forEach((_, i) => {
      const v = Math.round(G.level[i]), plug = G.plug === i, col = v === 0 ? GRAY : plug ? GREEN : v <= LOW ? RED : WHITE, x = this.x(i) // the same four colours the real tray icons use
      this.tubes.put(i * 2, x, 0, -.55, .5, .09, .5); this.tubes.paint(i * 2, this.over === i ? 0x8f5cff : C.violet, .5)
      this.tubes.put(i * 2 + 1, x, .09, -.55, .38, .03 + G.level[i] * .0125, .38); this.tubes.paint(i * 2 + 1, col, .85)
      this.kit[i].mats.forEach(m => m.uniforms.uColor.value.set(col)); this.kit[i].position.y = .02 + (this.over === i ? .08 : 0) + (col === RED && G.state === 'on' ? Math.abs(Math.sin(t * 9)) * .06 : 0)
      const key = v + ':' + col; if (this.tags[i].key !== key) { this.tags[i].key = key; this.tags[i].redraw(v, hex(col)) }
    })
    for (let k = 0; k < 8; k++) { if (G.plug < 0) { this.cable.put(k, 0, -999, 0, 0, 0, 0); continue } const u = (t * 1.1 + k / 8) % 1; this.cable.put(k, this.x(G.plug), .05, -1.12 + u * 1.4, .06, .06, .1); this.cable.paint(k, GREEN, 1) }
  }
}

const PW = 36, PH = 24, PX = .147
export class Photo extends Chip {
  constructor() {
    super(6, 5, 420)
    this.px = new Boxes(PW * PH, { film: .12, nm: 300 }); this.group.add(this.px)
    this.scatter(46, 77, -2.6, 2, 2.6, 2.3, .35); this.scatter(46, 78, -2.6, -2.3, 2.6, -2, .35)
    this.print = sign(PW * PX, PH * PX, (g, img) => { if (!img) return; g.fillStyle = hex(C.ink); g.fillRect(0, 0, 9, 9); this.fit(g, img, PW * PX, PH * PX) }, 230); this.print.rotation.x = -Math.PI / 2; this.print.visible = false; this.group.add(this.print)
    this.mosaic = Array.from({ length: PW * PH }, (_, i) => mix(C.deep, [0xff4d6a, 0x2fd07a, 0x3f6bff][(i % PW) % 2 === (i / PW | 0) % 2 ? 1 : (i / PW | 0) % 2 ? 2 : 0], .5)) // red, green, green, blue, like a real sensor
    this.want = new Uint8Array(PW * PH); this.lit = new Float32Array(PW * PH); this.rgb = null; this.n = -1; this.dev = 0; this.ready = false; this.tmp = new T.Color(); this.brush = true; this.changed = () => {}
    this.grid = { cols: 9, rows: 6, at: (c, r) => [(c - 4) * PX * 4, (r - 2.5) * PX * 4] }
    this.next()
  }
  fit(g, img, w, h) { const k = Math.min(w / img.naturalWidth, h / img.naturalHeight), a = img.naturalWidth * k, b = img.naturalHeight * k; g.drawImage(img, (w - a) / 2, (h - b) / 2, a, b) }
  async next() {
    const n = this.n = (this.n + 1) % PHOTOS.length, img = new Image(); this.ready = false; this.want.fill(0); this.rgb = null
    img.src = PHOTOS[n].src
    try { await img.decode() } catch { return this.say('This photo did not load. Try the next one.') }
    if (n !== this.n) return
    const c = document.createElement('canvas'); c.width = PW; c.height = PH; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = hex(C.ink); g.fillRect(0, 0, PW, PH); this.fit(g, img, PW, PH)
    const d = g.getImageData(0, 0, PW, PH).data
    this.print.redraw(img); this.rgb = Array.from({ length: PW * PH }, (_, i) => new T.Color(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255)); this.lum = this.rgb.map(c => c.r * .3 + c.g * .59 + c.b * .11)
  }
  expose(x, z, r = .52) {
    if (this.ready || !this.rgb) return
    let sum = 0
    for (let i = 0; i < PW * PH; i++) { const dx = (i % PW - (PW - 1) / 2) * PX - x, dz = ((i / PW | 0) - (PH - 1) / 2) * PX - z; if (dx * dx + dz * dz < r * r) this.want[i] = 1; sum += this.want[i] }
    const k = sum / this.want.length
    if (k > .8) { this.want.fill(1); this.ready = true; this.sfx('win'); this.say(PHOTOS[this.n].title); this.power(); this.changed() }
    else this.say(`${Math.round(k / .8 * 100)}% exposed.`)
  }
  tap(x, z) { this.expose(x, z, .75) }
  update(dt) {
    const full = this.ready && this.lit[0] > .97
    this.dev = ease(this.dev, full ? 1 : 0, dt, full ? 3 : 9)
    this.print.visible = this.dev > .02; this.print.position.y = -.05 + this.dev * .4
    for (let i = 0; i < PW * PH; i++) {
      const k = this.lit[i] = ease(this.lit[i], this.want[i], dt, this.want[i] ? 5 : 9)
      this.px.put(i, (i % PW - (PW - 1) / 2) * PX, 0, ((i / PW | 0) - (PH - 1) / 2) * PX, PX - .018, .05 + (this.rgb ? this.lum[i] * .8 : 0) * k * (1 - this.dev), PX - .018)
      this.px.paint(i, this.rgb ? this.tmp.copy(this.mosaic[i]).lerp(this.rgb[i], k) : this.mosaic[i], .45 + k * .5)
    }
  }
}
