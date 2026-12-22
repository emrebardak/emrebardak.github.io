// Standard chess plus the two house rules from CustomChess:
// a piece standing on a portal entry may step to its exit, then that portal rests; the LongMan (L) jumps exactly two squares.
export const PORTALS = [{ from: 3 * 8 + 2, to: 4 * 8 + 5, rest: 1 }, { from: 2 * 8 + 6, to: 5 * 8 + 1, rest: 2 }]
const N = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]
const D = [[1, 1], [1, -1], [-1, 1], [-1, -1]], O = [[1, 0], [-1, 0], [0, 1], [0, -1]], K = [...D, ...O]
const L = K.map(([x, y]) => [x * 2, y * 2])
const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, L: 280, K: 0 }
const white = p => p < 'a'
export const isWhite = white

export function start(custom = true) {
  const b = Array(64).fill('')
  ;[...'RNBQKBNR'].forEach((p, x) => { b[x] = p; b[8 + x] = 'P'; b[48 + x] = 'p'; b[56 + x] = p.toLowerCase() })
  if (custom) { b[2 * 8 + 6] = 'L'; b[5 * 8 + 6] = 'l' }
  return { b, w: true, castle: 'KQkq', ep: -1, rest: [[0, 0], [0, 0]], portals: custom ? PORTALS : [] }
}
export function fromFen(fen) {
  const [rows, turn, castle, ep] = fen.split(' '), b = Array(64).fill('')
  rows.split('/').forEach((r, i) => { let x = 0; for (const c of r) /\d/.test(c) ? x += +c : b[(7 - i) * 8 + x++] = c })
  return { b, w: turn === 'w', castle, ep: ep === '-' ? -1 : ep.charCodeAt(0) - 97 + (ep[1] - 1) * 8, rest: [[0, 0], [0, 0]], portals: [] }
}

function attacked(s, sq, byWhite) {
  const x = sq % 8, y = sq >> 3, at = (X, Y) => X < 0 || Y < 0 || X > 7 || Y > 7 ? '' : s.b[Y * 8 + X]
  const is = (p, set) => p && white(p) === byWhite && set.includes(p.toUpperCase())
  for (const [dx, dy] of N) if (is(at(x + dx, y + dy), 'N')) return true
  for (const [dx, dy] of L) if (is(at(x + dx, y + dy), 'L')) return true
  for (const [dx, dy] of K) if (is(at(x + dx, y + dy), 'K')) return true
  const py = y + (byWhite ? -1 : 1)
  if (is(at(x - 1, py), 'P') || is(at(x + 1, py), 'P')) return true
  for (const [dirs, set] of [[D, 'BQ'], [O, 'RQ']]) for (const [dx, dy] of dirs) {
    for (let X = x + dx, Y = y + dy; X >= 0 && Y >= 0 && X < 8 && Y < 8; X += dx, Y += dy) {
      const p = at(X, Y); if (p) { if (is(p, set)) return true; break }
    }
  }
  return s.portals.some((p, i) => p.to === sq && s.b[p.from] && white(s.b[p.from]) === byWhite && !s.rest[byWhite ? 0 : 1][i])
}

export function play(s, m) {
  const b = s.b.slice(), p = b[m.f], side = s.w ? 0 : 1
  const rest = s.rest.map(r => r.slice())
  rest[side] = rest[side].map(n => Math.max(0, n - 1))
  if (m.portal !== undefined) rest[side][m.portal] = s.portals[m.portal].rest
  b[m.f] = ''; b[m.t] = m.promo || p
  if (m.ep) b[m.t + (s.w ? -8 : 8)] = ''
  if (m.castle) { const [f, t] = m.castle; b[t] = b[f]; b[f] = '' }
  let castle = s.castle
  for (const [sq, c] of [[4, 'KQ'], [60, 'kq'], [0, 'Q'], [7, 'K'], [56, 'q'], [63, 'k']])
    if (m.f === sq || m.t === sq) for (const ch of c) castle = castle.replace(ch, '')
  return { b, w: !s.w, castle, ep: m.double ? (m.f + m.t) / 2 : -1, rest, portals: s.portals }
}

export const inCheck = (s, w = s.w) => attacked(s, s.b.indexOf(w ? 'K' : 'k'), !w)

export function moves(s, capturesOnly = false) {
  const out = [], { b, w } = s
  for (let f = 0; f < 64; f++) {
    const p = b[f]; if (!p || white(p) !== w) continue
    const x = f % 8, y = f >> 3, t = p.toUpperCase()
    const add = (to, extra) => { const c = b[to]; if ((c && white(c) === w) || (capturesOnly && !c && !extra?.ep)) return; out.push({ f, t: to, cap: c || (extra?.ep ? 'p' : ''), ...extra }) }
    const hop = list => { for (const [dx, dy] of list) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < 8 && Y < 8) add(Y * 8 + X) } }
    const slide = list => { for (const [dx, dy] of list) for (let X = x + dx, Y = y + dy; X >= 0 && Y >= 0 && X < 8 && Y < 8; X += dx, Y += dy) { add(Y * 8 + X); if (b[Y * 8 + X]) break } }
    if (t === 'P') {
      const up = w ? 8 : -8, last = (f + up) >> 3 === (w ? 7 : 0)
      const pawn = (to, extra) => last ? [...'QRBN'].forEach(q => add(to, { promo: w ? q : q.toLowerCase() })) : add(to, extra)
      if (!b[f + up]) { pawn(f + up); if (y === (w ? 1 : 6) && !b[f + 2 * up]) add(f + 2 * up, { double: true }) }
      for (const dx of [-1, 1]) if (x + dx >= 0 && x + dx < 8) { const to = f + up + dx; if (b[to]) pawn(to); else if (to === s.ep) add(to, { ep: true }) }
    } else if (t === 'N') hop(N)
    else if (t === 'L') hop(L)
    else if (t === 'B') slide(D)
    else if (t === 'R') slide(O)
    else if (t === 'Q') slide(K)
    else {
      hop(K)
      if (!capturesOnly && !attacked(s, f, !w)) {
        if (s.castle.includes(w ? 'K' : 'k') && !b[f + 1] && !b[f + 2] && !attacked(s, f + 1, !w)) add(f + 2, { castle: [f + 3, f + 1] })
        if (s.castle.includes(w ? 'Q' : 'q') && !b[f - 1] && !b[f - 2] && !b[f - 3] && !attacked(s, f - 1, !w)) add(f - 2, { castle: [f - 4, f - 1] })
      }
    }
    s.portals.forEach((q, i) => {
      if (q.from !== f || s.rest[w ? 0 : 1][i]) return
      add(q.to, { portal: i, ...(t === 'P' && q.to >> 3 === (w ? 7 : 0) && { promo: w ? 'Q' : 'q' }) })
    })
  }
  return out.filter(m => b[m.t].toUpperCase() !== 'K' && !inCheck(play(s, m), w))
}

function score(s) {
  let v = 0
  for (let i = 0; i < 64; i++) {
    const p = s.b[i]; if (!p) continue
    const x = i % 8, y = i >> 3, t = p.toUpperCase(), mid = 6 - Math.abs(x - 3.5) - Math.abs(y - 3.5)
    const n = VALUE[t] + (t === 'K' ? -mid * 6 : t === 'P' ? mid * 3 + (white(p) ? y : 7 - y) * 5 : mid * 5)
    v += white(p) ? n : -n
  }
  return s.w ? v : -v
}
const order = list => list.sort((a, b) => (VALUE[b.cap?.toUpperCase()] || 0) - (VALUE[a.cap?.toUpperCase()] || 0))
function search(s, depth, a, b) {
  if (depth <= 0) { const v = score(s); if (v >= b || depth < -3) return v; a = Math.max(a, v) }
  const list = moves(s, depth <= 0)
  if (!list.length) return depth <= 0 ? a : inCheck(s) ? -1e5 - depth : 0
  for (const m of order(list)) { const v = -search(play(s, m), depth - 1, -b, -a); if (v >= b) return v; if (v > a) a = v }
  return a
}
// ponytail: fixed depth with captures, no repetition or fifty-move draws. Add a hash table if it should play stronger.
export function best(s, depth = 2) {
  let top = -Infinity, pick = null
  for (const m of order(moves(s))) { const v = -search(play(s, m), depth - 1, -1e6, -top + 12) + Math.random() * 10; if (v > top) { top = v; pick = m } }
  return pick
}
