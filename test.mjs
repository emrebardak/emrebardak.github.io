// node test.mjs
import assert from 'node:assert/strict'
import { assemble, VSCPU, PROGRAMS, SCREEN } from './js/vscpu.js'
import { astar } from './js/path.js'
import { Defense } from './js/defense.js'
import { Charge } from './js/charge.js'
import { Yard } from './js/snow.js'
import * as chess from './js/chess.js'

const run = (src, until) => { const p = assemble(src); assert(!p.error, p.error); const c = new VSCPU(p); while (!c.halted && c.count < 1e5 && c.pc !== p.symbols[until]) c.step(); return { ...c, sym: p.symbols } }
const screen = c => Array.from(c.mem.slice(SCREEN, SCREEN + 256))
{
  const s = screen(run(PROGRAMS.sierpinski.src))
  assert.equal(s.filter(Boolean).length, 81) // 3^4
  s.forEach((v, i) => assert.equal(v > 0, ((i & 15) & (i >> 4)) === 0))
  const f = screen(run(PROGRAMS.fibonacci.src)); let [a, b] = [5, 8]
  for (let r = 0; r < 16; r++) { assert.equal(parseInt(f.slice(r * 16, r * 16 + 16).map(v => +!!v).join(''), 2), a & 0xffff); [a, b] = [b, a + b] }
  const r = screen(run(PROGRAMS.rings.src, 'tick')); r.forEach((v, i) => assert.equal(v, (((i & 15) - 8) ** 2 + ((i >> 4) - 8) ** 2 >> 2) & 15))
  const m = run('ADDi x 1\nSRLi y 33\nSRLi z 1\nJMP o 3\nx: 0xFFFFFFFF\ny: 3\nz: 0x80000000\no: 0')
  assert.deepEqual([m.mem[4], m.mem[5], m.mem[6]], [0, 6, 0x40000000]) // wraps, shifts left at 33, shifts right unsigned
  assert.equal(run('JMP a 1\na: 0x3FFF').pc, 0) // 14-bit PC
  for (const bad of ['FOO 1 2', 'ADD 1', 'ADD q 1', 'x: 1\nx: 2', '5', 'ADDi 0 99999']) assert(assemble(bad).error)
}
{
  for (let n = 0; n < 300; n++) {
    const blocked = new Set(Array.from({ length: 18 }, () => 1 + Math.floor(Math.random() * 61))), dist = new Map([[0, 0]]), q = [0]
    while (q.length) { const c = q.shift(), x = c % 9; for (const [k, ok] of [[c + 1, x < 8], [c - 1, x > 0], [c + 9, c < 54], [c - 9, c > 8]]) if (ok && !blocked.has(k) && !dist.has(k)) { dist.set(k, dist.get(c) + 1); q.push(k) } }
    const { path } = astar(9, 7, blocked, [0, 0], [8, 6])
    assert.equal(path ? path.length - 1 : undefined, dist.get(62)) // as short as breadth-first search
  }
}
{
  const play = plan => { const d = new Defense(); let t = 0; while (!d.over && t < 600) { if (plan.length && !d.build(...plan[0])) plan.shift(); if (!d.running) d.start(); d.step(1 / 60); t += 1 / 60 } return d }
  assert.equal(play([]).over, 'lost')
  const won = play([[2, 2, 'basic'], [2, 4, 'basic'], [2, 3, 'basic'], [4, 3, 'advanced'], [4, 2, 'advanced'], [4, 4, 'basic'], [6, 3, 'advanced'], [6, 4, 'supreme'], [6, 2, 'supreme'], [3, 1, 'supreme']])
  console.log('defense:', won.over, 'lives', won.lives, 'credits', won.credits); assert.equal(won.over, 'won')
  const d = new Defense(); d.credits = 1e4; for (let y = 0; y < 6; y++) assert.equal(d.build(1, y, 'basic'), ''); assert.match(d.build(1, 6, 'basic'), /seal/)
}
{
  const perft = (s, n) => n === 0 ? 1 : chess.moves(s).reduce((t, m) => t + perft(chess.play(s, m), n - 1), 0)
  assert.equal(perft(chess.start(false), 3), 8902)
  assert.equal(perft(chess.fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), 2), 2039)
  assert.equal(perft(chess.fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 3), 2812)
  assert.equal(perft(chess.fromFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -'), 3), 9467)
  let s = chess.start(), p = chess.moves(s).find(m => m.portal === 1) // white LongMan starts on portal two
  assert.equal(p.t, chess.PORTALS[1].to); s = chess.play(s, p)
  assert.deepEqual(s.rest[0], [0, 2])
  assert.equal(chess.moves(chess.start()).filter(m => m.f === 22 && m.portal === undefined).every(m => [6, 4, 36, 20, 38, 2, 34].includes(m.t)), true)
  s = chess.start(); let n = 0; const t0 = Date.now()
  while (n < 60) { const m = chess.best(s); if (!m) break; s = chess.play(s, m); n++ }
  console.log('chess self-play:', n, 'plies,', Math.round((Date.now() - t0) / n), 'ms per move')
  assert.equal(chess.best(chess.fromFen('6k1/5ppp/8/8/8/8/8/R5K1 w - -')).t, 56) // finds the back-rank mate
}
{
  const play = pick => { const g = new Charge(); g.start(); let t = 0; while (g.state === 'on') { if (t++ % 24 === 0) g.plug = pick(g); g.step(1 / 60) } return g }
  const smart = play(g => g.level.indexOf(Math.min(...g.level))), lazy = play(() => 0)
  console.log('charge:', smart.state, 'lowest', Math.round(Math.min(...smart.level)) + '%, never switching dies at', Math.round(lazy.time) + 's')
  assert.equal(smart.state, 'won'); assert.equal(lazy.state, 'lost')
}
{
  const roll = pts => { const y = new Yard(); let t = 0; for (const p of pts) { y.aim(...p); for (let n = 0; y.built < 3 && y.to && n < 600; n++) { y.step(1 / 60); t += 1 / 60; if (!y.to && y.built < 3 && Math.hypot(p[0] - y.x, p[1] - y.z) > .3) y.aim(...p) } } return { y, t } }
  const lanes = []; for (let z = 1.6, s = 1; z > 0; z -= .4, s = -s) lanes.push([2.1 * s, z], [-2.1 * s, z])
  const { y, t } = roll([...lanes, [0, -.4], [0, -1.6], [.4, -1.6], [.4, 0]])
  console.log('snow: built', y.built, 'of 3 in', Math.round(t) + 's'); assert.equal(y.built, 3)
  const lost = new Yard(); for (let k = 0; k < 400; k++) { lost.built = k % 3; lost.r = .13 + k % 7 * .05; lost.aim(Math.random() * 4.4 - 2.2, Math.random() * 3.4 - 1.7); let n = 0; while (lost.to && lost.built < 3 && n++ < 900) lost.step(1 / 60); assert(n < 900, 'stuck at ' + [lost.x, lost.z, lost.to]) }
  const lazy = roll(Array.from({ length: 30 }, (_, i) => [i % 2 ? 1 : -1, .9])).y; assert(lazy.built < 2) // the same track runs out of snow
}
console.log('all checks pass')
