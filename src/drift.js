import * as THREE from 'three'
import { AIR, GLOW } from './glsl.js'

/* Loose snow that gathers into whatever word it is given. */
export function createDrift(shared, count) {
  const at = new Float32Array(count * 3), go = new Float32Array(count * 3), to = new Float32Array(count * 3), rand = new Float32Array(count)
  for (let i = 0; i < count; i++) { rand[i] = Math.random(); at[i * 3] = (Math.random() - 0.5) * 16; at[i * 3 + 1] = Math.random() * 7 - 1; at[i * 3 + 2] = (Math.random() - 0.5) * 6 }
  const g = new THREE.BufferGeometry(), position = new THREE.BufferAttribute(at, 3)
  position.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', position); g.setAttribute('rand', new THREE.BufferAttribute(rand, 1))
  const uniforms = { ...shared, uPx: { value: 1 }, uPlace: { value: new THREE.Vector4(0, 0, 0, 1) }, uFace: { value: 0 }, uRing: { value: 99 } }
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `attribute float rand; uniform float uPx; uniform vec4 uPlace; uniform float uFace; varying vec3 vP; varying float vR, vZ;
      void main() { vZ = position.z; vR = rand; float c = cos(uFace), s = sin(uFace); vec3 p = vec3(position.x * c + position.z * s, position.y, position.z * c - position.x * s) + uPlace.xyz; vP = p; vec4 e = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e; gl_PointSize = uPx * (.060 + .046 * rand * rand) / -e.z; }`,
    fragmentShader: AIR + GLOW + /* glsl */ `uniform float uRing; varying vec3 vP; varying float vR, vZ;
      void main() {
        vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard;
        vec3 n = vec3(q.x, -q.y, sqrt(1. - r));
        vec3 l = vec3(.30, .33, .43) * (.55 + .45 * n.y) + vec3(1.25, 1.35, 1.65) * max(dot(n, normalize(vec3(.55, .65, .5))), 0.);
        l *= .35 + .65 * smoothstep(-.36, .28, vZ);
        vec3 c = vec3(.40, .42, .52) * l * (.75 + .4 * vR) + COLD * smoothstep(.985, 1., vR) * 1.1 + emberLight(vP, n) * 5. + COLD * exp(-abs(vP.y - uRing) * 5.) * .9;
        gl_FragColor = vec4(c, 1.);
      }`,
  }))
  mesh.frustumCulled = false

  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 460
  const c = canvas.getContext('2d', { willReadFrequently: true }), texts = [], places = [], side = new Uint8Array(count)
  let room = 6.2, current = 0
  /* A place for every ball in a word. Balls are handed out row by row, left to right, so that from one word
     to the next each of them only has a short way to go. */
  function spell(text) {
    // a long name reads better on two lines, split at the space nearest its middle
    const gaps = [...text.matchAll(/ /g)].map((m) => m.index), half = gaps.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0]
    const lines = text.length > 11 && half ? [text.slice(0, half), text.slice(half + 1)] : [text]
    c.fillStyle = '#000'; c.fillRect(0, 0, 1200, 460); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'
    let size = lines.length > 1 ? 215 : 400; const face = () => { c.font = `800 ${size}px "Mona Sans", sans-serif` }
    face(); size *= Math.min(1, 1130 / Math.max(...lines.map((l) => c.measureText(l).width), 1)); face()
    lines.forEach((l, i) => c.fillText(l, 600, 236 + (i - (lines.length - 1) / 2) * size * 0.98))
    const pixels = c.getImageData(0, 0, 1200, 460).data, inside = []
    let left = 1200, right = 0, top = 460, low = 0
    for (let y = 0; y < 460; y += 2) for (let x = 0; x < 1200; x += 2) if (pixels[(y * 1200 + x) * 4] > 120) { inside.push(x, y); left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); low = Math.max(low, y) }
    const to = new Float32Array(count * 3); if (!inside.length) return to
    const scale = Math.min(room / (right - left), 2.7 / (low - top)), band = (low - top) / 7, thick = 0.62 * Math.min((low - top) * scale / lines.length / 1.5, 1), spots = []
    for (let i = 0; i < count; i++) { const k = Math.floor(Math.random() * inside.length / 2) * 2; spots.push([inside[k] + Math.random() * 2, inside[k + 1] + Math.random() * 2]) }
    spots.sort((p, q) => Math.floor((p[1] - top) / band) - Math.floor((q[1] - top) / band) || p[0] - q[0])
    spots.forEach(([x, y], i) => { to[i * 3] = (x - (left + right) / 2) * scale; to[i * 3 + 1] = ((top + low) / 2 - y) * scale; to[i * 3 + 2] = (Math.random() - 0.5) * thick })
    return to
  }
  function kick(o, k) { go[o] += (Math.random() - 0.5) * 3 * k; go[o + 1] += (Math.random() - 0.3) * 2.4 * k; go[o + 2] += (Math.random() - 0.5) * 7 * k }
  function write(k, text) { if (texts[k] === text) return; texts[k] = text; places[k] = spell(text); if (k === current) for (let i = 0; i < count; i++) kick(i * 3, 1) }
  function fit(width) { if (Math.abs(width - room) < 0.01) return; room = width; texts.forEach((t, k) => { places[k] = spell(t) }) }
  /* The ring of light is at height `line`, between word `k` and the next. What it has passed belongs to the next word. */
  function step(dt, hand, time, still, k, line, down) {
    const a = places[k], b = places[k + 1] ?? a, h = Math.min(dt, 1 / 30), keep = Math.exp(-4.6 * h); current = k
    for (let i = 0, o = 0; i < count; i++, o += 3) {
      const passed = down ? a[o + 1] > line : a[o + 1] < line, to = passed ? b : a, word = (k + passed) & 1
      if (still) { at[o] = to[o]; at[o + 1] = to[o + 1]; at[o + 2] = to[o + 2]; continue }
      if (side[i] !== word) { side[i] = word; kick(o, 0.8) }
      const pull = (8 + rand[i] * 14) * (rand[i] > 0.988 ? 0.4 : 1) * h, x = at[o], y = at[o + 1], z = at[o + 2]
      go[o] += (to[o] - x) * pull; go[o + 1] += (to[o + 1] - y) * pull; go[o + 2] += (to[o + 2] - z) * pull
      const s = 0.55 * h
      go[o] += Math.sin(y * 2.1 + time * 0.9 + z) * s; go[o + 1] += Math.sin(x * 1.7 - time * 0.7) * s; go[o + 2] += Math.cos(x * 1.3 + y + time) * s
      if (hand) {
        const dx = x - hand.x, dy = y - hand.y, d2 = dx * dx + dy * dy + z * z * 0.5
        if (d2 < 1.2) { const f = (1.2 - d2) * 30 * h; go[o] += (dx * 1.1 - dy * 1.5) * f; go[o + 1] += (dy * 1.1 + dx * 1.5) * f; go[o + 2] += (rand[i] - 0.5) * f * 1.6 }
      }
      go[o] *= keep; go[o + 1] *= keep; go[o + 2] *= keep
      at[o] = x + go[o] * h; at[o + 1] = y + go[o + 1] * h; at[o + 2] = z + go[o + 2] * h
    }
    position.needsUpdate = true
  }
  return { mesh, uniforms, write, fit, step }
}
