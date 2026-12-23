import * as THREE from 'three'

const COUNT = 7
const LINKS = Array.from({ length: COUNT }, (_, i) => [[i, i + 1], [i, i + 2]]).flat().filter(([, b]) => b < COUNT)

/* Thin lines between the blocks nearest to the hand. Each one carries the distance between its two ends,
   measured again on every frame, in centimeters: one letter stands 340 cm tall. */
export function createThreads() {
  const line = new THREE.BufferGeometry(), cross = new THREE.BufferGeometry()
  const a = new THREE.BufferAttribute(new Float32Array(LINKS.length * 6), 3), m = new THREE.BufferAttribute(new Float32Array(COUNT * 12), 3)
  line.setAttribute('position', a); cross.setAttribute('position', m)
  const material = new THREE.LineBasicMaterial({ color: new THREE.Color(1.7, 1.8, 2.1), transparent: true, opacity: 0, depthTest: false, depthWrite: false })
  const lines = new THREE.LineSegments(line, material), marks = new THREE.LineSegments(cross, material)
  lines.frustumCulled = marks.frustumCulled = false; lines.renderOrder = marks.renderOrder = 5
  const nodes = Array.from({ length: COUNT }, () => new THREE.Vector3()), mid = new THREE.Vector3(), labels = LINKS.map(() => ({ x: 0, y: 0, t: 0.5, text: '', on: false }))
  let chain = false, set = [], from = null, timer = 0, fade = 0

  /* The closest blocks, but not two that sit on top of each other, so the numbers have room. */
  function choose(points, at, apart, most) {
    const near = points.filter((p) => p.side > 0).map((p) => [Math.hypot(p.at.x - at.x, p.at.y - at.y) + (p.rand.x + 0.5) * 0.6, p]).sort((p, q) => p[0] - q[0]), out = []
    for (const [, p] of near) { if (out.every((o) => o.at.distanceTo(p.at) > apart)) out.push(p); if (out.length === most) break }
    return out.sort((p, q) => p.at.x - q.at.x)
  }
  function step(dt, lit, still) {
    fade += ((lit ? lit.fade : 0) - fade) * (still ? 1 : 1 - Math.exp(-dt * 7))
    material.opacity = fade * 0.8; lines.visible = marks.visible = fade > 0.01
    if (!lit) return
    timer -= dt; chain = !!lit.chain
    const fresh = from !== lit.size
    if (fresh || timer <= 0) { timer = 0.45; from = lit.size; set = choose(lit.points, lit.at, lit.size * lit.reach, lit.most) }
    if (!set.length) return
    nodes.forEach((n, i) => { const p = set[Math.min(i, set.length - 1)].at; n.lerp(mid.set(p.x, p.y, p.z + lit.size * 4), still || fresh ? 1 : 1 - Math.exp(-dt * 10)) })
    nodes.forEach((p, i) => { const s = lit.size; m.setXYZ(i * 4, p.x - s, p.y, p.z); m.setXYZ(i * 4 + 1, p.x + s, p.y, p.z); m.setXYZ(i * 4 + 2, p.x, p.y - s, p.z); m.setXYZ(i * 4 + 3, p.x, p.y + s, p.z) })
    m.needsUpdate = true
  }
  /* Every number and its place on screen. A number slides along its line to stay clear of the others;
     where there is no room for the number, the line goes too, so no line is ever without one. */
  function read(camera, width, height) {
    LINKS.forEach(([i, j], k) => {
      const l = labels[k], p = nodes[i], q = nodes[j], d = p.distanceTo(q)
      l.on = false; l.text = String(Math.round(d * 100))
      if (fade > 0.02 && d > 0.05 && !(chain && j > i + 1)) for (const t of [l.t, 0.5, 0.36, 0.64, 0.24, 0.76]) {
        mid.lerpVectors(p, q, t).project(camera)
        const x = (mid.x * 0.5 + 0.5) * width, y = (0.5 - mid.y * 0.5) * height
        if (mid.z > 1 || Math.abs(mid.x) > 1 || Math.abs(mid.y) > 1) continue
        if (labels.some((o, n) => n < k && o.on && Math.abs(o.x - x) < 34 && Math.abs(o.y - y) < 17)) continue
        l.x = x; l.y = y; l.t = t; l.on = true; break
      }
      const e = l.on ? q : p; a.setXYZ(k * 2, p.x, p.y, p.z); a.setXYZ(k * 2 + 1, e.x, e.y, e.z)
    })
    a.needsUpdate = true
    return labels
  }
  return { lines, marks, step, read, count: LINKS.length, get fade() { return fade } }
}
