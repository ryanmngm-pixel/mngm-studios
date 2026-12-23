import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k)
  const mix = (a, b, t) => a + (b - a) * t, at = (a, b, c) => hash(i + a, j + b, k + c)
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w)
}
/* A worn block of stone: a box with soft edges and an uneven skin, then bent by `warp` into any shape.
   It is one closed skin from the start, so bending it can never leave a hole. */
export function pebble(w, h, d, round, warp, seed = 1, grid = [8, 10, 8]) {
  const g = new THREE.BoxGeometry(1, 1, 1, ...grid), p = g.attributes.position, half = [w / 2, h / 2, d / 2], r = Math.min(round, ...half.map((x) => x * 0.8))
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)].map((x, a) => Math.sign(x) * (1 - (1 - Math.min(Math.abs(x) * 2, 1)) ** 1.9) * half[a])
    const inner = q.map((x, a) => Math.min(Math.max(x, r - half[a]), half[a] - r)), out = q.map((x, a) => x - inner[a]), l = Math.hypot(...out)
    if (l > 1e-6) out.forEach((x, a) => { q[a] = inner[a] + x / l * r })
    const lump = 1 + (noise(q[0] * 2.6 + seed * 3.1, q[1] * 2.6, q[2] * 2.6 + seed) - 0.5) * 0.07
    v.set(q[0] * lump, q[1] * lump, q[2] * lump); warp?.(v); p.setXYZ(i, v.x, v.y, v.z)
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  const skin = mergeVertices(g, 1e-5); skin.computeVertexNormals()
  return skin
}
