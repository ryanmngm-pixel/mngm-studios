import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AIR, GLOW } from './glsl.js'
import { letters, DOT, TALL } from './letters.js'
import { pebble } from './pebble.js'

const DEEP = 1.02, CORE = 0.10

/* Where an edge of the block is at height y. */
function edge(line, y) {
  let i = 0; while (i < line.length - 2 && line[i + 1][1] > y) i++
  const [a, b] = [line[i], line[i + 1]], t = Math.min(Math.max((y - a[1]) / (b[1] - a[1] || 1), 0), 1)
  return a[0] + (b[0] - a[0]) * t
}
export function carve(b, seed) {
  const w = Math.max(...b.left.map((p, i) => b.right[i][0] - p[0])), gap = 0.016
  return pebble(w, b.high - gap * 2, DEEP, 0.125, (v) => { const l = edge(b.left, v.y) + gap, r = edge(b.right, v.y) - gap; v.x = l + (v.x / w + 0.5) * (r - l) }, seed)
}

export function createMonument(shared) {
  const all = letters(), blocks = [], parts = []
  all.forEach((letter, l) => letter.blocks.forEach((b) => {
    for (const side of [1, -1]) {
      const c = carve(b, blocks.length + 1), n = c.attributes.position.count
      c.setAttribute('block', new THREE.BufferAttribute(new Float32Array(n).fill(blocks.length), 1))
      c.setAttribute('side', new THREE.BufferAttribute(new Float32Array(n).fill(side), 1))
      parts.push(c)
      blocks.push({ letter: l, ox: b.x - letter.x, oy: b.y, side, home: new THREE.Vector3(), at: new THREE.Vector3(), go: new THREE.Vector3(), turn: new THREE.Vector3(), spin: new THREE.Vector3(), rand: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), lift: 0 })
    }
  }))
  const geometry = mergeGeometries(parts)
  const wide = 64, data = new Float32Array(wide * 4 * Math.ceil(blocks.length / wide) * 2 * 4)
  const pose = new THREE.DataTexture(data, wide * 2, data.length / 4 / (wide * 2), THREE.RGBAFormat, THREE.FloatType)

  const uniforms = { ...shared, uPose: { value: pose } }
  const stone = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float block; attribute float side;
      uniform sampler2D uPose;
      varying vec3 vP, vL, vNl; flat varying vec4 vQ; flat varying vec4 vS;
      vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
      void main() {
        int i = int(block + .5);
        ivec2 at = ivec2((i % 64) * 2, i / 64);
        vec4 a = texelFetch(uPose, at, 0), q = texelFetch(uPose, at + ivec2(1, 0), 0);
        vL = position; vNl = normal; vQ = q; vS = vec4(side, a.w, fract(block * .3719), fract(block * .7331));
        vec4 p = vec4(turn(q, position) + a.xyz, 1.);
        vP = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: AIR + GLOW + /* glsl */ `
      varying vec3 vP, vL, vNl; flat varying vec4 vQ; flat varying vec4 vS;
      vec3 turn(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
      void main() {
        vec3 nl = normalize(vNl), w = pow(abs(nl), vec3(5.)); w /= w.x + w.y + w.z;
        vec3 m = vL * .21 + vec3(vS.z, vS.w, vS.z * 3.1);
        vec4 tx = texture2D(uTile, m.zy), ty = texture2D(uTile, m.xz), tz = texture2D(uTile, m.xy);
        vec4 t = tx * w.x + ty * w.y + tz * w.z;
        vec4 f = texture2D(uTile, m.zy * 3.7) * w.x + texture2D(uTile, m.xz * 3.7) * w.y + texture2D(uTile, m.xy * 3.7) * w.z;
        vec2 bx = tx.rg - .5, by = ty.rg - .5, bz = tz.rg - .5, bf = f.rg - .5;
        vec3 bump = vec3(0., bx.y, bx.x) * w.x + vec3(by.x, 0., by.y) * w.y + vec3(bz, 0.) * w.z + (vec3(0., bf.yx) * w.x + vec3(bf.x, 0., bf.y) * w.y + vec3(bf, 0.) * w.z) * .7;
        vec3 n = normalize(turn(vQ, normalize(nl - bump * 1.15)));
        vec3 v = normalize(cameraPosition - vP);
        float edge = 1. - max(abs(nl.x), max(abs(nl.y), abs(nl.z)));
        float top = smoothstep(.25, .8, n.y);
        float frost = clamp(smoothstep(.0, .24, edge + (f.b - .42) * .16) * .8 + top * .8 + smoothstep(.55, .95, t.b * .7 + f.b * .4) * .22 + t.a * .05, 0., 1.);
        vec3 albedo = mix(vec3(.082, .087, .112) * (.55 + t.b * .95), vec3(.40, .425, .52), frost);
        float near = smoothstep(-.1, 1.3, vP.y);
        vec3 light = mix(vec3(.17, .18, .235), vec3(.36, .395, .50), n.y * .5 + .5) * mix(.55, 1., near) * uDusk;
        light += vec3(1.25, 1.32, 1.55) * max(dot(n, uSun) * .85 + .15, 0.) * uDusk;
        light += vec3(.30, .33, .42) * pow(max(dot(n, normalize(vec3(-.5, .35, .8))), 0.), 1.5) * uDusk;
        vec3 c = albedo * light;
        float rim = pow(1. - max(dot(n, v), 0.), 4.);
        c += sky(reflect(-v, n)) * (rim * .55 + .035);
        // light from inside: strongest on the faces turned to the middle, and it soaks a little way in
        float deep = max(vL.z * vS.x + ${(DEEP / 2).toFixed(3)}, 0.);
        float inward = max(-nl.z * vS.x, 0.), flank = 1. - abs(nl.z);
        float lit = (inward * 1.3 + flank * exp(-deep * 6.5)) * (.13 + min(vS.y, 1.6) * 1.5) * (.55 + .7 * t.b);
        lit += pow(edge * 2.2, 2.) * exp(-deep * 2.) * .25 * min(vS.y * 3., 1.);
        c += COLD * lit * uCore * 2.6;
        c += albedo * emberLight(vP, n) * 6.;
        gl_FragColor = vec4(air(c, vP), 1.);
      }`,
  })
  const mesh = new THREE.Mesh(geometry, stone)
  mesh.frustumCulled = false

  const core = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: AIR + GLOW + 'uniform float uGone; varying vec3 vP; void main() { float n = texture2D(uTile, vP.xy * .12 + uTime * .01).b; float left = n - uGone * 1.15; if (left < 0.) discard; gl_FragColor = vec4(air(COLD * uCore * (1.9 + 2.2 * n + 3. * uGone * smoothstep(.12, 0., left)), vP), 1.); }',
  })
  const cores = all.map((letter) => {
    const g = mergeGeometries(letter.blocks.map((b) => new THREE.ExtrudeGeometry(new THREE.Shape(b.shape.map(([x, y]) => new THREE.Vector2(x * 0.97, y * 0.97))), { depth: CORE, bevelEnabled: false }).translate(b.x - letter.x, b.y, -CORE / 2)))
    return new THREE.Mesh(g, core)
  })

  const dot = new THREE.Mesh(new THREE.SphereGeometry(DOT.r, 64, 48), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vP, vN, vL; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vN = mat3(modelMatrix) * normal; vL = position; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: AIR + GLOW + /* glsl */ `
      varying vec3 vP, vN, vL;
      void main() {
        vec3 l = normalize(vL), w = pow(abs(l), vec3(4.)); w /= w.x + w.y + w.z;
        vec4 t = texture2D(uTile, vL.zy * .42) * w.x + texture2D(uTile, vL.xz * .42) * w.y + texture2D(uTile, vL.xy * .42) * w.z;
        vec3 n = normalize(normalize(vN) + vec3(t.rg - .5, 0.) * .5), v = normalize(cameraPosition - vP);
        float f = max(dot(n, v), 0.), rim = pow(1. - f, 3.);
        vec3 c = WARM * (.10 + uEmberPower * (pow(f, 1.6) * 1.9 + .35)) * (.55 + t.b * .7);
        c += vec3(1.6, .75, .7) * t.a * uEmberPower * .7;
        c = mix(c, vec3(.42, .46, .58) * uDusk, smoothstep(.35, .95, n.y + (t.b - .5) * .9) * .6);
        c += sky(reflect(-v, n)) * (rim * .9 + .05);
        gl_FragColor = vec4(air(c, vP), 1.);
      }`,
  }))

  const group = new THREE.Group()
  group.add(mesh, ...cores, dot)

  /* The four letters stand in a square, two over two. The red light sits where the logo has its dot. */
  const size = { width: 8.7, height: TALL * 2 + 0.06 }
  const spots = all.map((letter, i) => ({ x: [-1, 1][i % 2] * 2.06 - (i === 1 ? 0.35 : 0), y: i < 2 ? TALL + 0.06 : 0 }))
  for (const b of blocks) { b.home.set(spots[b.letter].x + b.ox, spots[b.letter].y + b.oy, b.side * (DEEP / 2 + CORE / 2 + 0.012)); b.at.copy(b.home) }
  cores.forEach((c, i) => c.position.set(spots[i].x, spots[i].y, 0))
  function arrange(tall) {
    dot.position.set(tall ? 0.3 : 4.55, DOT.r * 0.9, tall ? 2.3 : 0.75)
    shared.uEmber.value.copy(dot.position); shared.uBoxA.value.set(-0.1, size.width / 2 - 0.3, size.height, 0)
    drawMask()
  }

  /* A flat picture of the letters, used for the shadow they throw over the snow. */
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512
  const mask = new THREE.CanvasTexture(canvas); mask.generateMipmaps = true; mask.minFilter = THREE.LinearMipmapLinearFilter
  shared.uMask.value = mask
  function drawMask() {
    const c = canvas.getContext('2d')
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512)
    c.setTransform(1024 / 24, 0, 0, -512 / 12, 512, 512 * 10 / 12); c.fillStyle = '#fff'
    all.forEach((letter, i) => { c.beginPath(); letter.outline.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x - letter.x + spots[i].x, y + spots[i].y)); c.fill() })
    c.beginPath(); c.arc(dot.position.x, dot.position.y, DOT.r, 0, 7); c.fill()
    mask.needsUpdate = true
  }

  const q = new THREE.Quaternion(), e = new THREE.Euler(), want = new THREE.Vector3(), lean = new THREE.Vector3()
  let open = 0
  /* hand: where the visitor points on the wall, or null. loose: 0 a closed wall, 1 blocks adrift. */
  function step(dt, hand, loose, time, eye) {
    const h = Math.min(dt, 1 / 30); let sum = 0
    blocks.forEach((b, i) => {
      want.set(0, 0, 0); lean.set(0, 0, 0)
      if (hand) {
        const dx = b.home.x - hand.x, dy = b.home.y - hand.y, d = Math.hypot(dx, dy), w = Math.max(1 - d / 2.9, 0), s = w * w * (3 - 2 * w)
        want.set(dx / (d + 0.4) * s * 0.55, dy / (d + 0.4) * s * 0.45 + s * 0.1, b.side * s * (0.85 + b.rand.x * 0.7))
        lean.set(-dy * s * 0.35 + b.rand.y * s * 0.5, dx * s * 0.35 * b.side, b.rand.z * s * 0.45)
      }
      if (loose > 0) {
        const k = loose * (1.2 + (b.rand.z + 0.5) * 2.4) * (0.25 + b.home.y * 0.34)
        want.x += (b.home.x * 0.10 + b.rand.x * 1.6) * k; want.y += (0.25 + (b.rand.y + 0.5) * 1.1) * k; want.z += b.side * (0.35 + b.rand.x + 0.5) * k * 1.3
        lean.x += b.rand.x * k * 1.5; lean.y += b.rand.y * k * 1.5; lean.z += b.rand.z * k
        want.y += Math.sin(time * 0.6 + b.rand.x * 9) * 0.05 * loose
      }
      // make way for the camera as it flies through
      const ex = b.at.x - eye.x, ey = b.at.y - eye.y, ez = b.at.z - eye.z, near = Math.hypot(ex, ey, ez)
      if (near < 3.4) { const k = (3.4 - near) * 1.5 / (near + 0.2); want.x += ex * k; want.y += ey * k }
      want.add(b.home).sub(b.at); lean.sub(b.turn)
      b.go.addScaledVector(want, 58 * h).multiplyScalar(Math.exp(-7.5 * h)); b.at.addScaledVector(b.go, h)
      b.spin.addScaledVector(lean, 48 * h).multiplyScalar(Math.exp(-6.5 * h)); b.turn.addScaledVector(b.spin, h)
      b.lift = b.at.distanceTo(b.home); sum += Math.min(b.lift, 1)
      q.setFromEuler(e.set(b.turn.x, b.turn.y, b.turn.z))
      const o = i * 8
      data[o] = b.at.x; data[o + 1] = b.at.y; data[o + 2] = b.at.z; data[o + 3] = b.lift
      data[o + 4] = q.x; data[o + 5] = q.y; data[o + 6] = q.z; data[o + 7] = q.w
    })
    open = sum / blocks.length
    shared.uBoxA.value.w = open
    pose.needsUpdate = true
  }
  function burst(x, y, power) {
    for (const b of blocks) {
      const dx = b.at.x - x, dy = b.at.y - y, d = Math.hypot(dx, dy), k = power * Math.exp(-d * 0.42)
      b.go.x += (dx / (d + 0.3) + b.rand.x) * k * 5; b.go.y += (dy / (d + 0.3) * 0.7 + 0.5) * k * 5; b.go.z += b.side * (1 + b.rand.z) * k * 11
      b.spin.set(b.rand.y * k * 16, b.rand.x * k * 16, b.rand.z * k * 12)
    }
  }
  return { group, blocks, arrange, step, burst, dot, size, get open() { return open } }
}
