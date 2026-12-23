import * as THREE from 'three'
import { noise } from './pebble.js'

/* A solid is a list of flat cuts. Point p is inside when n.p <= w for every cut (n, w).
   The same list makes the mesh here and bends the light in the ice shader. */
export function solid(cuts) {
  const points = [], normals = [], kept = []
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  for (const cut of cuts) {
    const n = new THREE.Vector3(cut.x, cut.y, cut.z)
    a.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize()
    b.copy(n).cross(a)
    let face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => n.clone().multiplyScalar(cut.w).addScaledVector(a, u * 50).addScaledVector(b, v * 50))
    for (const other of cuts) {
      if (other === cut) continue
      const far = (p) => other.x * p.x + other.y * p.y + other.z * p.z - other.w
      const next = []
      face.forEach((p, i) => {
        const q = face[(i + 1) % face.length], dp = far(p), dq = far(q)
        if (dp <= 0) next.push(p)
        if (dp * dq < 0) next.push(p.clone().lerp(q, dp / (dp - dq)))
      })
      face = next
      if (face.length < 3) break
    }
    if (face.length < 3) continue
    kept.push(cut)
    for (let i = 1; i < face.length - 1; i++) for (const p of [face[0], face[i], face[i + 1]]) { points.push(p.x, p.y, p.z); normals.push(n.x, n.y, n.z) }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return { geometry, cuts: kept }
}

export function dice(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 } }
const cut = (x, y, z, w) => { const l = Math.hypot(x, y, z); return new THREE.Vector4(x / l, y / l, z / l, w) }

/* A tall, broken-off crystal of clear ice. */
export function crystal(seed) {
  const r = dice(seed), j = (k) => (r() - 0.5) * k, list = [cut(j(0.5), 1, j(0.5), 1.46), cut(j(0.4), -1, j(0.4), 1.62)]
  const round = (n, make) => { for (let i = 0; i < n; i++) list.push(make((i / n) * Math.PI * 2 + j(0.5))) }
  round(8, (a) => cut(Math.cos(a), j(0.22), Math.sin(a), 0.84 + 0.14 * Math.abs(Math.cos(a)) + r() * 0.12))
  round(5, (a) => cut(Math.cos(a), 0.7 + r() * 0.6, Math.sin(a), 1.22 + r() * 0.14))
  round(6, (a) => cut(Math.cos(a), -0.45 - r() * 0.4, Math.sin(a), 1.10 + r() * 0.12))
  return list
}
/* Break the smooth faces and edges up: split every triangle and wear the skin down unevenly. */
export function chip({ geometry, cuts }, seed, times = 3, deep = 0.13) {
  const p = geometry.attributes.position.array, n = geometry.attributes.normal.array, points = [], normals = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const wear = (v) => {
    const s = seed * 1.7, big = noise(v.x * 2.1 + s, v.y * 2.1, v.z * 2.1), small = noise(v.x * 7 + s, v.y * 5, v.z * 7)
    const gaps = cuts.map((q) => q.w - (q.x * v.x + q.y * v.y + q.z * v.z)).sort((x, y) => x - y), edge = Math.max(1 - Math.max(gaps[1], 0) / 0.22, 0)
    const k = 1 - deep * (edge * (0.2 + small * 1.5) * (0.25 + big * 1.5) + Math.max(big - 0.70, 0) * 0.9)
    points.push(v.x * k, v.y * (1 - (1 - k) * 0.6), v.z * k)
  }
  const split = (x, y, z, left, i) => {
    if (!left) { for (const v of [x, y, z]) { wear(v); normals.push(n[i], n[i + 1], n[i + 2]) } return }
    const e = x.clone().lerp(y, 0.5), f = y.clone().lerp(z, 0.5), g = z.clone().lerp(x, 0.5)
    split(x, e, g, left - 1, i); split(e, y, f, left - 1, i); split(g, f, z, left - 1, i); split(e, f, g, left - 1, i)
  }
  for (let i = 0; i < p.length; i += 9) split(a.fromArray(p, i), b.fromArray(p, i + 3), c.fromArray(p, i + 6), times, i)
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  return { geometry: out, cuts }
}

/* The same block broken into pieces around its middle. */
export function shatter(cuts, count, seed) {
  const r = dice(seed), seeds = []
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + r() * 0.5, k = 0.5 + r() * 0.5
    seeds.push(new THREE.Vector3(Math.cos(a) * 0.75 * k, Math.sin(a) * 1.25 * k, (r() - 0.5) * 0.9))
  }
  return seeds.map((s) => {
    const own = [...cuts]
    for (const o of seeds) if (o !== s) { const n = o.clone().sub(s), l = n.length(); n.divideScalar(l); own.push(new THREE.Vector4(n.x, n.y, n.z, n.dot(s) + l / 2)) }
    const middle = s.clone()
    return { middle, ...solid(own.map((c) => new THREE.Vector4(c.x, c.y, c.z, c.w - (c.x * s.x + c.y * s.y + c.z * s.z)))) }
  })
}
