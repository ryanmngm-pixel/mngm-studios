import { MNGM } from './logo.js'

/* Turns the flat logo into building blocks: each letter is cut into courses, like a wall. */
export const UNIT = 0.0425
const MIDDLE = 262, FLOOR = 269.6

function outlines(path) {
  return path.split('M').filter(Boolean).map((part) => {
    const points = []; let x = 0, y = 0
    for (const [, kind, body] of ('M' + part).matchAll(/([MLC])([^MLC]*)/g)) {
      const n = body.match(/-?[\d.]+/g).map(Number)
      if (kind === 'C') for (let i = 0; i < n.length; i += 6) {
        const [a, b, c, d, e, f] = n.slice(i, i + 6)
        for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t; points.push([u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * e, u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * f]) }
        x = e; y = f
      } else for (let i = 0; i < n.length; i += 2) { x = n[i]; y = n[i + 1]; points.push([x, y]) }
    }
    return points
  })
}
const ROWS = [189, 205, 221, 237, 253, 269]
const ROWS_G = [186.9, 200.6, 213.9, 224.9, 239.3, 257.7, 270.3]

function spans(outline, y) {
  const xs = []
  outline.forEach(([ax, ay], i) => { const [bx, by] = outline[(i + 1) % outline.length]; if ((ay <= y) !== (by <= y)) xs.push(ax + (bx - ax) * (y - ay) / (by - ay)) })
  xs.sort((a, b) => a - b)
  const out = []
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 1) out.push([xs[i], xs[i + 1]])
  return out
}
/* Letters left to right; every block is a list of [x, y] in world units around its own middle. */
export function letters() {
  const all = outlines(MNGM).map((outline) => {
    const xs = outline.map((p) => p[0]), left = Math.min(...xs), right = Math.max(...xs)
    const rows = outline.some((p) => p[1] > 270) ? ROWS_G : ROWS
    const blocks = []
    for (let row = 0; row < rows.length - 1; row++) {
      const a = rows[row] + 0.15, b = rows[row + 1] - 0.15, lines = []
      for (let i = 0; i <= 8; i++) { const y = a + (b - a) * i / 8; lines.push([y, spans(outline, y)]) }
      const wanted = lines[4][1].length
      const good = lines.filter(([, s]) => s.length === wanted)
      for (let k = 0; k < wanted; k++) {
        const x0 = Math.min(...good.map(([, s]) => s[k][0])), x1 = Math.max(...good.map(([, s]) => s[k][1]))
        const count = Math.max(1, Math.round((x1 - x0) / 27)), shift = count > 1 ? (row % 2 ? 0.12 : -0.12) : 0
        for (let c = 0; c < count; c++) {
          const from = c ? x0 + (x1 - x0) * (c + shift) / count : -1e9, to = c < count - 1 ? x0 + (x1 - x0) * (c + 1 + shift) / count : 1e9
          const l = [], r = []
          for (const [y, s] of good) { const p = Math.max(s[k][0], from), q = Math.min(s[k][1], to); if (q - p > 1.5) { l.push([p, y]); r.push([q, y]) } }
          // a curve that ends in a paper-thin toe is cut off just before it
          while (l.length > 4 && Math.max(Math.abs(l.at(-1)[0] - l.at(-2)[0]), Math.abs(r.at(-1)[0] - r.at(-2)[0])) > 2.6 * Math.abs(l.at(-1)[1] - l.at(-2)[1])) { l.pop(); r.pop() }
          while (l.length > 4 && Math.max(Math.abs(l[0][0] - l[1][0]), Math.abs(r[0][0] - r[1][0])) > 2.6 * Math.abs(l[0][1] - l[1][1])) { l.shift(); r.shift() }
          if (l.length < 2) continue
          // the straight letters keep courses of full height, so the joints between them stay even
          if (rows === ROWS) for (const s of [l, r]) { s.unshift([s[0][0], a]); s.push([s.at(-1)[0], b]) }
          const real = ([x, y]) => [(x - MIDDLE) * UNIT, (FLOOR - y) * UNIT], left = l.map(real), right = r.map(real), shape = [...left, ...[...right].reverse()]
          const bx = shape.map((p) => p[0]), by = shape.map((p) => p[1])
          const x = (Math.min(...bx) + Math.max(...bx)) / 2, y = (Math.min(...by) + Math.max(...by)) / 2
          const own = (p) => [p[0] - x, p[1] - y]
          blocks.push({ x, y, high: Math.max(...by) - Math.min(...by), left: left.map(own), right: right.map(own), shape: shape.map((p) => [p[0] - x, p[1] - y]) })
        }
      }
    }
    return { x: ((left + right) / 2 - MIDDLE) * UNIT, width: (right - left) * UNIT, outline: outline.map(([x, y]) => [(x - MIDDLE) * UNIT, (FLOOR - y) * UNIT]), blocks }
  })
  return all.sort((a, b) => a.x - b.x)
}
export const DOT = { x: (455.5 - MIDDLE) * UNIT, y: (FLOOR - 256.5) * UNIT, r: 13.5 * UNIT }
export const TALL = 80 * UNIT
