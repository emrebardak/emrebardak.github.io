// A* on a small grid. Returns the path and every cell it looked at, so the page can show the search.
// ponytail: linear scan for the best open cell, swap in a heap if grids grow past a few hundred cells.
export function astar(w, h, blocked, start, goal) {
  const id = (x, y) => y * w + x, s = id(...start), g = id(...goal)
  const est = i => Math.abs(i % w - goal[0]) + Math.abs(Math.floor(i / w) - goal[1])
  const cost = new Map([[s, 0]]), from = new Map(), open = new Set([s]), seen = []
  while (open.size) {
    let cur = -1, best = Infinity
    for (const i of open) { const f = cost.get(i) + est(i) * 1.001; if (f < best) { best = f; cur = i } }
    open.delete(cur); seen.push(cur)
    if (cur === g) {
      const path = [cur]
      while (from.has(path[0])) path.unshift(from.get(path[0]))
      return { path: path.map(i => [i % w, Math.floor(i / w)]), seen }
    }
    const x = cur % w, y = Math.floor(cur / w)
    for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy, n = id(nx, ny)
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || blocked.has(n)) continue
      const c = cost.get(cur) + 1
      if (c < (cost.get(n) ?? Infinity)) { cost.set(n, c); from.set(n, cur); open.add(n) }
    }
  }
  return { path: null, seen }
}
