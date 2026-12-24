import * as T from '../vendor/three.js'
import { C, U, ease } from './film.js'
import { FLOOR, R, Wafer } from './wafer.js'
import { Chain, Erp, Study, Sync } from './chips.js'
import { Gear, Photo, Tonegem } from './desk.js'
import { GOAL_SECONDS } from './charge.js'
import { PHOTOS } from './photos.js'
import { Chess, Cpu, Snow, Tower } from './games.js'
import { TOWERS, WAVES } from './defense.js'
import { PROGRAMS } from './vscpu.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => t * t * (3 - 2 * t)
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode: fine without it */ } } }
const still = matchMedia('(prefers-reduced-motion: reduce)')
let motion = !still.matches

/* ---------- type that fits its box: Anybody's width axis does the work ---------- */
function fitTitles() {
  for (const h of $$('h2')) {
    h.style.fontStretch = '100%'; const range = document.createRange(); range.selectNodeContents(h)
    const lh = parseFloat(getComputedStyle(h).lineHeight), one = range.getBoundingClientRect().height < lh * 1.7
    if (one) for (let i = 0, w = 100; i < 3; i++) { w = clamp(w * h.clientWidth * .985 / range.getBoundingClientRect().width, 60, 150); h.style.fontStretch = w + '%' }
  }
}
const rows = $$('.row').map(el => { const text = el.textContent; el.replaceChildren(...[...text].map(c => Object.assign(document.createElement('span'), { textContent: c }))); return { el, letters: [...el.children], pull: [...text].map(() => 0) } })
const nameAt = { x: .3, y: .3, on: 0 }
function fitName() {
  const box = $('h1'), cs = getComputedStyle(box), W = box.clientWidth - parseFloat(cs.paddingLeft) * 2, H = (box.clientHeight - parseFloat(cs.paddingTop)) / 2
  for (const r of rows) {
    const measure = w => r.letters.map(l => { l.style.fontStretch = w + '%'; return l.getBoundingClientRect().width })
    r.el.style.fontSize = '100px'; const lo = measure(50), hi = measure(150), sum = a => a.reduce((x, y) => x + y)
    const size = Math.min(H * 1.28, W / sum(lo) * 96) // as tall as the row allows, narrow enough to fit
    r.el.style.fontSize = size + 'px'; const k = size / 100
    r.b = lo.map((l, i) => (hi[i] - l) * k / 100); r.a = lo.map((l, i) => l * k - r.b[i] * 50); r.W = W; r.H = H
  }
  drawName(1)
}
function drawName(dt) {
  rows.forEach((r, n) => {
    const N = r.letters.length
    r.pull = r.pull.map((p, i) => ease(p, nameAt.on * Math.exp(-(((i + .5) / N - nameAt.x) ** 2) * 14) * (Math.floor(nameAt.y * 2) === n ? 1 : .25), dt, 7))
    const push = r.pull.map(p => p * 70), base = (r.W - r.a.reduce((x, y) => x + y) - r.b.reduce((t, b, i) => t + b * push[i], 0)) / r.b.reduce((x, y) => x + y)
    r.letters.forEach((l, i) => { l.style.fontStretch = clamp(base + push[i], 50, 150).toFixed(1) + '%' })
  })
}

/* ---------- sound: tiny synth, off until asked for ---------- */
let audio = null, soundOn = false, lastShot = 0
const NOTES = { tick: [[420, .05]], shot: [[190, .04]], no: [[150, .12], [110, .16]], win: [[392, .1], [523, .1], [659, .1], [784, .24]] }
function sfx(name) {
  if (!soundOn || !audio) return
  let t = audio.currentTime; if (name === 'shot') { if (t - lastShot < .06) return; lastShot = t }
  for (const [f, d] of NOTES[name]) { const o = audio.createOscillator(), g = audio.createGain(); o.type = name === 'no' ? 'sawtooth' : 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (name === 'shot' ? .5 : 1.02), t + d); g.gain.setValueAtTime(name === 'shot' ? .05 : .11, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d); t += d * .75 }
}

/* ---------- sections, in scroll order ---------- */
const NAME = { snow: 'Snowyard', study: 'StudyDate', sync: 'StudySync', erp: 'Hospital ERP', tower: 'Tower Defense', chess: 'Portal Chess', cpu: 'VSCPU', chain: 'Assembler', tonegem: 'Tonegem', gear: 'GearBattery', photo: 'Photography' }
const LINK = { snow: 'snowyard', study: 'studydate', sync: 'studysync', erp: 'hospital', tower: 'tower', chess: 'chess', cpu: 'cpu', chain: 'cpu', tonegem: 'tonegem', gear: 'gearbattery', photo: 'photography' }
const PLAY = ['snow', 'study', 'sync', 'erp', 'tower', 'chess', 'tonegem', 'gear', 'cpu', 'photo']
const rad = d => d * Math.PI / 180
// w and h: how much of the world has to fit in the stage. az and el: camera direction. spread: gap between chiplets.
const VIEWS = [
  { id: 'top', w: 408, h: 190, az: -18, el: 35, dice: 0, spin: 1, spread: 0, tall: { w: 292, h: 200, el: rad(41) } },
  { id: 'die', w: 23.5, h: 17.5, az: 26, el: 52, dice: 1, spread: .28 },
  { id: 'snowyard', chip: 'snow', w: 5.7, h: 5.6, az: 22, el: 42 },
  { id: 'studydate', chip: 'study', w: 5, h: 5.6, az: -20, el: 58 },
  { id: 'studysync', chip: 'sync', w: 5, h: 4.4, az: 22, el: 42 },
  { id: 'hospital', chip: 'erp', w: 5.4, h: 7.6, az: -28, el: 52 },
  { id: 'tower', chip: 'tower', w: 6.7, h: 5.4, az: 14, el: 56 },
  { id: 'chess', chip: 'chess', w: 4.7, h: 4.6, az: -12, el: 53 },
  { id: 'tonegem', chip: 'tonegem', w: 4.3, h: 5, az: 24, el: 50 },
  { id: 'gearbattery', chip: 'gear', w: 3.8, h: 3.7, az: -20, el: 42 },
  { id: 'cpu', chip: 'cpu', w: 6.5, h: 5.6, az: 28, el: 46 },
  { id: 'photography', chip: 'photo', w: 6.7, h: 5.3, az: -14, el: 60 },
  { id: 'about', w: 20.5, h: 17.5, az: 42, el: 30, dice: 1, spread: .02 },
  { id: 'contact', w: 268, h: 262, az: 0, el: 66, dice: 0, spin: .15, ink: 1, spread: 0 },
].map(v => ({ spread: 1.4, dice: 1, spin: 0, ink: 0, sink: v.chip ? 1 : 0, ...v, el: rad(v.el), az: rad(v.az), section: document.getElementById(v.id) }))
const KEYS = ['x', 'z', 'az', 'el', 'dist', 'ox', 'oy', 'spread', 'dice', 'spin', 'ink', 'sink', ...FLOOR.map(f => 'f_' + f[0])]

await Promise.all(['800 1em Anybody', '600 1em "Familjen Grotesk"', '500 1em "Familjen Grotesk"'].map(f => document.fonts.load(f))).catch(() => {})
fitTitles(); fitName()

let gl = null
const canvas = $('#scene')
try { gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }) } catch { document.body.classList.add('flat'); $$('.status').forEach(s => { s.textContent = 'The playable version needs WebGL, which this browser has turned off.' }) }

const scene = new T.Scene(), root = new T.Group(), camera = new T.PerspectiveCamera(26, 1, 1, 1000); scene.add(root)
const wafer = new Wafer(); root.add(wafer.group)
const chips = { snow: new Snow(), study: new Study(), tower: new Tower(), tonegem: new Tonegem(), gear: new Gear(), photo: new Photo(), cpu: new Cpu(), chain: new Chain(), chess: new Chess(), sync: new Sync(), erp: new Erp() }
for (const [id, x, z, w, d] of FLOOR) { const c = chips[id]; c.id = id; c.home = new T.Vector2(x + w / 2, z + d / 2); c.tilt = new T.Vector2(); root.add(c.group) }

/* ---------- powering blocks ---------- */
const powered = new Set(store.get('powered', []).filter(id => PLAY.includes(id)))
$('#map').innerHTML = FLOOR.map(([id, x, z, w, d]) => `<rect id="m-${id}" x="${x}" y="${z}" width="${w}" height="${d}"/>`).join('')
$('#links').innerHTML = VIEWS.map(v => `<li><a href="#${v.id}">${v.chip ? NAME[v.chip] : { top: 'Start', die: 'The whole die', about: 'About me', contact: 'Contact' }[v.id]}</a></li>`).join('')
function showPower() {
  for (const id of powered) { chips[id].setPowered(); $('#m-' + id).classList.add('on') }
  $('#count').textContent = `${powered.size} of ${PLAY.length} powered`
}
for (const v of VIEWS) {
  const c = chips[v.chip]; if (!c) continue
  c.say = t => { const s = v.section.querySelector('.status'); if (s) s.textContent = t }
  c.sfx = sfx
  c.power = () => { if (powered.has(v.chip)) return; powered.add(v.chip); store.set('powered', [...powered]); showPower(); if (powered.size === PLAY.length) $('#contact .status').textContent = 'Every block powered. Now leave your mark.' }
}
showPower()

/* ---------- layout: the DOM frames the camera ---------- */
const narrow = matchMedia('(max-width: 54rem)')
let W = 1, H = 1, VH = 1, sized3d = ''
function layout() {
  W = canvas.clientWidth; H = canvas.clientHeight; VH = innerHeight
  for (const v of VIEWS) {
    const pin = v.section.querySelector('.pin') ?? v.section, stage = v.section.querySelector('.stage')
    v.section.classList.toggle('flow', pin !== v.section && pin.offsetHeight > VH + 2)
    const p = pin.getBoundingClientRect(), s = stage.getBoundingClientRect(), c = chips[v.chip]
    v.top = v.section.offsetTop; v.hold = Math.max(0, v.section.offsetHeight - (pin === v.section ? pin.offsetHeight : VH)); v.slide = v.section.classList.contains('flow') || pin === v.section
    const fit = { ...v, ...(narrow.matches && v.tall) }, ppu = Math.min(s.width / fit.w, s.height / fit.h)
    const pos = c ? { x: c.home.x * (1 + v.spread), z: c.home.y * (1 + v.spread) } : { x: 0, z: 0 }
    v.pose = { ...fit, ...pos, dist: Math.log(H / (2 * Math.tan(rad(13)) * ppu)), ox: s.left - p.left + s.width / 2 - W / 2, oy: s.top - p.top + s.height / 2 - H / 2 }
    for (const [id] of FLOOR) v.pose['f_' + id] = id === v.chip ? 1 : 0
  }
  const size = [W, H, Math.min(devicePixelRatio, quality)].join()
  if (gl && size !== sized3d) { sized3d = size; gl.setPixelRatio(Math.min(devicePixelRatio, quality)); gl.setSize(W, H, false) } // resizing wipes the canvas, so only when needed
  camera.aspect = W / H
}
let quality = matchMedia('(pointer: coarse)').matches ? 1.75 : 2
let active = 0
function target() {
  const y = scrollY; let i = 0
  while (i < VIEWS.length - 1 && y >= VIEWS[i + 1].top) i++
  const v = VIEWS[i], n = VIEWS[i + 1], held = clamp(y - v.top, 0, v.hold), gap = n ? n.top - v.top - v.hold : 1
  let t = n ? smooth(clamp((y - v.top - v.hold) / gap, 0, 1)) : 0; const out = {}
  if (still.matches) t = Math.round(t) // cut between scenes instead of flying
  for (const k of KEYS) out[k] = v.pose[k] + ((n ?? v).pose[k] - v.pose[k]) * t
  if (v.slide && v.pose.chip) out.oy -= held * (1 - t)
  const was = active; active = t > .5 ? i + 1 : i
  if (was !== active) { FLOOR.forEach(([id]) => $('#m-' + id).classList.toggle('now', VIEWS[active].chip === id)); wafer.want = 0; for (const c of Object.values(chips)) c.leave() }
  return out
}

/* ---------- pointer and keyboard on stages ---------- */
const ray = new T.Raycaster(), plane = new T.Plane(), hit = new T.Vector3(), inv = new T.Matrix4(), ndc = new T.Vector2(), up = new T.Vector3()
function local(e, obj, y = 0) { // where the pointer meets the top of an object, in its own coordinates
  ndc.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(ndc, camera)
  plane.setFromNormalAndCoplanarPoint(up.set(0, 1, 0).transformDirection(obj.matrixWorld), hit.set(0, y, 0).applyMatrix4(obj.matrixWorld))
  return ray.ray.intersectPlane(plane, hit) ? hit.applyMatrix4(inv.copy(obj.matrixWorld).invert()) : null
}
let spin = .4, speed = .05
for (const v of VIEWS) {
  const stage = v.section.querySelector('.stage'), chip = chips[v.chip], surface = () => chip ? chip.group : v.spin ? wafer.group : null
  if (!surface() || !gl) continue
  let down = null
  const point = e => local(e, surface(), v.chip === 'study' ? .85 : v.chip === 'erp' ? .9 : v.chip === 'photo' ? .2 : chip ? .08 : 0)
  stage.addEventListener('pointerdown', e => { if (e.button) return; const p = point(e); down = { x: e.clientX, y: e.clientY, lx: p?.x ?? 0, moved: false, last: e.clientX }; if (e.pointerType === 'mouse') stage.setPointerCapture(e.pointerId) })
  stage.addEventListener('pointermove', e => {
    const p = point(e); if (!p) return
    if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) { down.moved = true; if (!chip || chip.grab) stage.setPointerCapture(e.pointerId) }
    if (chip) { if (down && chip.brush) chip.expose(p.x, p.z); else if (down?.moved && chip.grab) chip.drag(p.x - down.lx, false); else if (e.pointerType !== 'touch') chip.hover(p.x, p.z) }
    else { wafer.point(p.x, p.z); if (down?.moved) { const d = e.clientX - down.last; spin += d * .005; speed = clamp(d * .25, -3, 3) } }
    if (down) down.last = e.clientX
  })
  stage.addEventListener('pointerup', e => {
    if (!down) return; const p = point(e), was = down; down = null
    if (chip) { if (was.moved && chip.grab) chip.drag((p?.x ?? was.lx) - was.lx, true); else if (!was.moved && p) chip.tap(p.x, p.z) }
    else if (!was.moved && p) { wafer.tap(p.x, p.z); sfx('tick') }
    if (e.pointerType === 'touch') { chip?.leave(); wafer.want = 0 }
  })
  stage.addEventListener('pointercancel', () => { if (down?.moved && chip?.grab) chip.drag(0, true); down = null; wafer.want = 0 })
  stage.addEventListener('pointerleave', () => { chip?.leave(); wafer.want = 0 })
  if (chip?.grid) {
    const g = chip.grid, cur = [0, g.rows - 1], show = () => chip.hover(...g.at(...cur))
    stage.addEventListener('focus', () => stage.matches(':focus-visible') && show()); stage.addEventListener('blur', () => chip.leave())
    stage.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (d) { cur[0] = clamp(cur[0] + d[0], 0, g.cols - 1); cur[1] = clamp(cur[1] + d[1], 0, g.rows - 1); show() }
      else if (e.key === 'Enter' || e.key === ' ') chip.tap(...g.at(...cur)); else return
      e.preventDefault()
    })
  }
}
addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); if (scrollY < VH) { nameAt.x = e.clientX / innerWidth; nameAt.y = clamp(e.clientY / (VH * .8), 0, .99); nameAt.on = 1 } }, { passive: true })
const mouse = new T.Vector2()

/* ---------- controls ---------- */
const on = (s, f) => $(s).addEventListener('click', f)
on('#pass', () => chips.study.swipe(-1)); on('#connect', () => chips.study.swipe(1))
$('#kinds').insertAdjacentHTML('beforeend', Object.entries(TOWERS).map(([k, t], i) => `<label><input type="radio" name="kind" value="${k}"${i ? '' : ' checked'}>${t.name}, ${t.cost}</label>`).join(''))
$('#kinds').addEventListener('change', e => { chips.tower.kind = e.target.value })
const purse = () => { const g = chips.tower.game; $('#purse').textContent = `${g.credits} credits, ${g.lives} lives`; $('#wave').textContent = g.over ? 'New game' : g.running ? `Wave ${g.wave} of ${WAVES}` : g.wave ? 'Next wave' : 'Start wave' }
chips.tower.changed = purse; purse(); on('#wave', () => chips.tower.start())
on('#rematch', () => { chips.chess.reset(); chips.chess.say('New game. You play white.') })

on('#fresh', () => chips.snow.reset())
const tune = chips.tonegem; on('#play', () => tune.play()); on('#silence', () => tune.clear()); tune.changed = () => { $('#play').textContent = tune.playing ? 'Stop' : 'Play' }
const gear = chips.gear; on('#unplug', () => gear.start()); gear.changed = () => { const g = gear.game; $('#timer').textContent = g.state === 'idle' ? '' : `${Math.max(0, Math.ceil(GOAL_SECONDS - g.time))} seconds left`; $('#unplug').textContent = g.state === 'idle' ? 'Start' : 'Start over' }
const photo = chips.photo; on('#develop', () => photo.expose(0, 0, 99)); on('#again', () => { photo.next(); photo.say('New frame. Drag across the pixels to expose it.') })
$('#again').textContent = PHOTOS.length > 1 ? 'Next photo' : 'Shoot again'

const cpu = chips.cpu, source = $('#source')
$('#programs').innerHTML = Object.entries(PROGRAMS).map(([k, p]) => `<button type="button" data-p="${k}" aria-pressed="${k === 'rings'}">${p.name}</button>`).join('')
source.value = PROGRAMS.rings.src
const build = (src, speed) => { const e = cpu.load({ src, speed }); cpu.say(e || `Assembled ${cpu.bin.size} words and ${Object.keys(cpu.bin.symbols).length} labels in two passes.`); cpu.running = !e; regs(); return !e }
let shown = 0
function regs() { const now = performance.now(); if (cpu.running && now - shown < 90) return; shown = now; const i = cpu.cpu.code[cpu.cpu.pc]; $('#regs').textContent = `PC ${cpu.cpu.pc}  ${i ? `${i.op} ${i.a} ${i.b}` : 'data'}`; $('#run').textContent = cpu.running ? 'Pause' : cpu.cpu.halted ? 'Run again' : 'Run' }
cpu.running = motion; cpu.changed = regs; regs()
$('#programs').addEventListener('click', e => { const k = e.target.dataset.p; if (!k) return; source.value = PROGRAMS[k].src; source.scrollTop = 0; $$('#programs button').forEach(b => b.setAttribute('aria-pressed', b === e.target)); build(PROGRAMS[k].src, PROGRAMS[k].speed); cpu.power() })
source.addEventListener('input', () => { if (build(source.value, cpu.speed)) cpu.power() })
on('#run', () => { if (cpu.cpu.halted) cpu.reset(); cpu.running = !cpu.running; regs(); cpu.power() })
on('#step', () => { cpu.step(); cpu.power() })

on('#motion', e => { motion = !motion; e.target.textContent = motion ? 'Pause motion' : 'Resume motion' }); $('#motion').textContent = motion ? 'Pause motion' : 'Resume motion'
on('#sound', e => { soundOn = !soundOn; try { audio ??= new AudioContext(); audio.resume() } catch { soundOn = false } e.target.textContent = soundOn ? 'Turn sound off' : 'Turn sound on'; sfx('win') })
const menu = $('#menu')
if (menu.showPopover) menu.addEventListener('click', e => { if (e.target.closest('a')) menu.hidePopover() })
else { // Safari before 17 has no popover: same behaviour by hand
  const show = open => { menu.classList.toggle('open', open); $('#menu-button').setAttribute('aria-expanded', open) }; show(false)
  document.addEventListener('click', e => { if (e.target.closest('#menu-button')) show(!menu.classList.contains('open')); else if (!menu.contains(e.target) || e.target.closest('a')) show(false) })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') show(false) })
}
on('#copy', async e => { let ok = true; try { await navigator.clipboard.writeText('mrbardak@icloud.com') } catch { ok = false; getSelection().selectAllChildren($('.mail a')) } e.target.textContent = ok ? 'Copied' : 'Selected' ; setTimeout(() => { e.target.textContent = 'Copy' }, 1600) })

/* ---------- doodle pad ---------- */
const EB = '................' + '................' + '................' + '.#####..#####...' + '.#......#....#..' + '.#......#....#..' + '.#......#....#..' + '.####...#####...' + '.#......#....#..' + '.#......#....#..' + '.#......#....#..' + '.#####..#####...' + '................' + '................' + '................' + '................'
const initials = () => [...EB].map(c => +(c === '#'))
let bits = store.get('doodle', null); if (!Array.isArray(bits) || bits.length !== 256) bits = initials()
const pad = $('#pad'), px = pad.getContext('2d'); let pen = -1, cell = -1
const paintPad = () => { for (let i = 0; i < 256; i++) { px.fillStyle = i === cell ? '#ff4d86' : bits[i] ? '#fff0c4' : (i + (i >> 4)) % 2 ? '#2a1152' : '#251048'; px.fillRect(i & 15, i >> 4, 1, 1) } wafer.setDoodle(bits); store.set('doodle', bits) }
const padCell = e => { const r = pad.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 16), y = Math.floor((e.clientY - r.top) / r.height * 16); return x < 0 || y < 0 || x > 15 || y > 15 ? -1 : y * 16 + x }
pad.addEventListener('pointerdown', e => { const i = padCell(e); if (i < 0) return; pad.setPointerCapture(e.pointerId); pen = bits[i] ? 0 : 1; bits[i] = pen; cell = -1; paintPad() })
pad.addEventListener('pointermove', e => { const i = padCell(e); if (pen >= 0 && i >= 0) { bits[i] = pen; paintPad() } })
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { if (pen >= 0) { pen = -1; wafer.tap(0, 0); sfx('tick') } })
pad.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -16, ArrowDown: 16 }[e.key]; if (d) cell = clamp((cell < 0 ? 119 : cell) + d, 0, 255); else if ((e.key === 'Enter' || e.key === ' ') && cell >= 0) bits[cell] ^= 1; else return; e.preventDefault(); paintPad() })
pad.addEventListener('blur', () => { cell = -1; paintPad() })
on('#clear', () => { bits.fill(0); paintPad() }); on('#initials', () => { bits = initials(); paintPad(); wafer.tap(0, 0) }); paintPad()

/* ---------- labels that ride on the 3D scene ---------- */
const tags = [
  ...FLOOR.map(([id]) => { const el = document.createElement('a'); el.href = '#' + LINK[id]; el.textContent = NAME[id]; return { el, view: 1, chip: chips[id], at: new T.Vector3(0, -.75, chips[id].d / 2 + .1) } }),
  ...chips.sync.labels.map(l => { const el = document.createElement('span'); el.textContent = l.text; return { el, view: VIEWS.findIndex(v => v.chip === 'sync'), chip: chips.sync, at: l.at } }),
]
$('#labels').append(...tags.map(t => t.el))

/* ---------- frame ---------- */
const intro = $('.intro'), cur = {}, clock = { last: 0, t: 0 }; let boot = 0, slow = 0, pull = 0
// On a fast scroll the camera trails behind, somewhere between several blocks. Pull back by how far apart those blocks are, so one is always in view.
const stops = VIEWS.filter(v => v.chip)
function apart() { // average distance between two blocks, each counted by how much focus it has: 0 at rest
  let d = 0
  for (const a of stops) for (const b of stops) d += cur['f_' + a.chip] * cur['f_' + b.chip] * Math.hypot(a.pose.x - b.pose.x, a.pose.z - b.pose.z)
  return d
}
function place(dt, real) { // games step in small safe slices, the camera follows real time so slow devices still settle
  const to = target(), fast = boot < 1.6 ? 2.2 : 7
  for (const k of KEYS) cur[k] = still.matches || !motion && boot > 1.6 ? to[k] : ease(cur[k], to[k], real, fast)
  U.uTilt.value.x = ease(U.uTilt.value.x, mouse.x, dt, 4); U.uTilt.value.y = ease(U.uTilt.value.y, mouse.y, dt, 4)
  pull = Math.log(1 + apart() / 4.5)
  const dist = Math.exp(cur.dist + pull), az = cur.az + (motion ? U.uTilt.value.x * .07 : 0), el = cur.el + (motion ? U.uTilt.value.y * .03 : 0)
  camera.position.set(cur.x + dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el), cur.z + dist * Math.cos(el) * Math.cos(az)); camera.lookAt(cur.x, 0, cur.z)
  camera.near = Math.max(.5, dist * .06); camera.far = dist * 8; camera.setViewOffset(W, H, -cur.ox, -cur.oy, W, H)
  U.uFog.value.set(dist + Math.max(5, dist * .3), dist + Math.max(17, dist * 1.4) + (1 - cur.dice) * 500)
  spin += speed * dt; speed = ease(speed, motion ? .05 : 0, dt, 1.4); if (cur.spin < .01 || cur.spin > .99) spin = Math.atan2(Math.sin(spin), Math.cos(spin)); root.rotation.y = spin * cur.spin
  wafer.update(dt, cur.dice, cur.ink)
  const lead = Math.max(.05, ...FLOOR.map(([id]) => cur['f_' + id])) // the block in focus stays up, however briefly it has the focus
  for (const c of Object.values(chips)) {
    const f = cur['f_' + c.id], bob = motion ? Math.sin(clock.t * .8 + c.home.x) * .07 * (1 - cur.spin) : 0
    c.group.position.set(c.home.x * (1 + cur.spread), bob - (1 - Math.min(1, f / lead)) * cur.sink * 15, c.home.y * (1 + cur.spread))
    c.group.visible = c.group.position.y > -14.5
    if (c.group.visible) c.update(dt, clock.t, f > .8)
  }
}
const v3 = new T.Vector3()
function placeTags() {
  for (const t of tags) {
    const near = active === t.view && Math.abs(cur.spread - VIEWS[t.view].spread) < .12 && Math.abs(cur.dist + pull - VIEWS[t.view].pose.dist) < .12
    if (near !== t.on) { t.on = near; t.el.style.visibility = near ? 'visible' : 'hidden'; t.el.style.opacity = near ? 1 : 0 }
    if (!near) continue
    v3.copy(t.at).applyMatrix4(t.chip.group.matrixWorld).project(camera)
    const w = t.w ??= t.el.offsetWidth, x = clamp((v3.x + 1) / 2 * W - w / 2, 6, W - w - 6)
    t.el.style.transform = `translate(${x.toFixed(1)}px, ${((1 - v3.y) / 2 * H - 18).toFixed(1)}px)`
  }
}
function frame(ms) {
  const raw = Math.max(0, (ms - clock.last) / 1000), dt = Math.min(.05, raw); clock.last = ms; boot += Math.min(1, raw)
  // Drop resolution before dropping frames. This has to run before the render: resizing wipes the canvas, and after it the page would show one empty frame.
  if (boot > 3 && raw < .2) { slow = ease(slow, raw > .026 ? 1 : 0, dt, 1); if (slow > .8 && Math.min(devicePixelRatio, quality) > 1) { quality = Math.max(1, Math.min(devicePixelRatio, quality) - .35); slow = 0; layout() } }
  if (motion) clock.t += dt; U.uTime.value = clock.t
  place(dt, Math.min(1, raw)); gl.render(scene, camera); placeTags()
  if (scrollY < VH) { if (nameAt.on) drawName(dt); intro.style.opacity = clamp(1.15 - scrollY / VH * 3.5, 0, 1) }
}
layout(); Object.assign(cur, target()); cur.dice = still.matches ? cur.dice : 1; if (!still.matches) cur.dist += .25
let sized = innerWidth
addEventListener('resize', () => {
  if (innerWidth === sized && matchMedia('(pointer: coarse)').matches) return // a phone's address bar sliding away, not a new layout
  if (innerWidth !== sized) { sized = innerWidth; fitTitles(); fitName(); tags.forEach(t => { t.w = 0 }) } layout() })
document.fonts.ready.then(() => { fitTitles(); fitName(); layout() })
if (gl) {
  gl.setAnimationLoop(frame)
  document.addEventListener('visibilitychange', () => gl.setAnimationLoop(document.hidden ? null : t => { clock.last = t - 16; gl.setAnimationLoop(frame) }))
}
if (location.hash === '#debug') window.site = { chips, cur, VIEWS, wafer, camera, root, frame, clock, powered }
