import * as THREE from 'three'
import { MNGM } from './logo.js'
import { startForm } from './form.js'

const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const stage = $('#stage'), track = $('#track'), hero = $('#hero'), turn = $('#turn'), pane = $('#window'), fresh = $('#new'), grip = $('#ball'), canvas = $('#world')
const screens = [$('#run'), $('#fall'), $('#slide')], steps = $$('#fall li'), plans = $$('.plans article'), units = $$('.units span'), stops = $$('.stops button'), big = $('.big')
const puppet = $('#drop'), tail = $('#tail'), contact = $('#start'), flood = $('.flood'), asks = $$('details')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches
const clamp = (x, a, b) => Math.min(Math.max(x, a), b), mix = (a, b, t) => a + (b - a) * t
const run = (a, b, x) => clamp((x - a) / (b - a), 0, 1), ease = (a, b, x) => { const t = run(a, b, x); return t * t * (3 - 2 * t) }

const R = 0.42, UNIT = 0.025, DEEP = 0.38, FAR = 13, FRONT = 1.5, BACK = -2.5 // ball, logo scale, half a letter's depth, camera distance, the lane by the letters, the lane further down
/* When things happen on the way down. The whole trip is END long. */
const END = 9.25, ROLL = [1.38, 2.3], RAMPS = [2.85, 3.3, 3.75], FALL = [4.62, 6.3], PLANS = 7.4, EACH = 0.36, DIPS = [[0.55, 1.35], [2.35, 3], [4.1, 4.75], [6.35, 7.25]], CHUTE = [6.55, 7]

/* ---- the picture ---- */
startForm($('#form'), $('#done'), $('#again'))
$$('[data-plan]').forEach((a) => a.addEventListener('click', () => { $('#form').elements.plan.value = a.dataset.plan }))
$$('#menu a').forEach((a) => a.addEventListener('click', () => $('#menu').hidePopover()))

// without 3D the page falls back to plain sections, one under the other
let renderer
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }) } catch (e) { document.documentElement.classList.remove('live'); throw e }
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.NeutralToneMapping
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 60)

// a small photo studio, drawn once, for things to reflect
const studio = (build) => {
  const room = new THREE.Scene(), box = new THREE.BoxGeometry()
  const wall = (color, power, x, y, z, w, h, d, side = THREE.FrontSide) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side })); m.position.set(x, y, z); m.scale.set(w, h, d); room.add(m); return m }
  build(wall)
  const maker = new THREE.PMREMGenerator(renderer), { texture } = maker.fromScene(room, 0.02); maker.dispose(); return texture
}
// a white one for the ball and the letters
scene.environment = studio((wall) => {
  wall('#ffffff', 0.42, 0, 4, 0, 30, 16, 30, THREE.BackSide)
  wall('#ffffff', 0.9, 0, -4, 0, 30, 0.2, 30)
  wall('#ffffff', 9, -7, 8, 7, 7, 4, 0.2)
  wall('#ffffff', 5, 11, 4, 5, 0.2, 9, 3)
  wall('#ffffff', 5, 0, 11.5, -2, 16, 0.2, 5)
  wall('#ffffff', 1.05, 0, 4, -14.5, 30, 16, 0.2)
  // two slanted windows behind the camera: the sheen across the faces of the letters
  wall('#ffffff', 1.5, -2.2, 3, 13, 1.6, 14, 0.2).rotation.z = -0.5
  wall('#ffffff', 1.3, 3.4, 3, 13, 0.7, 14, 0.2).rotation.z = -0.5
})
const key = new THREE.DirectionalLight('#ffffff', 2.4)
const LIGHT = new THREE.Vector3(-5, 9, 7); key.position.copy(LIGHT); key.castShadow = true
key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.normalBias = 0.02
Object.assign(key.shadow.camera, { left: -8, right: 8, top: 7, bottom: -5, near: 1, far: 26 })
scene.add(key, key.target)

const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ color: '#10142a', opacity: 0.2 }))
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)

/* Letters, cut from the real logo. */
function outlines() {
  return MNGM.split('M').filter(Boolean).map((part) => {
    const shape = new THREE.Shape()
    for (const [, kind, body] of ('M' + part).matchAll(/([MLC])([^MLC]*)/g)) {
      const n = body.match(/-?[\d.]+/g).map(Number).map((v, i) => i % 2 ? (269 - v) * UNIT : v * UNIT)
      if (kind === 'M') shape.moveTo(n[0], n[1])
      for (let i = kind === 'M' ? 2 : 0; i < n.length; i += kind === 'C' ? 6 : 2) kind === 'C' ? shape.bezierCurveTo(...n.slice(i, i + 6)) : shape.lineTo(n[i], n[i + 1])
    }
    return shape
  })
}
/* Round sides shade smoothly, real corners stay sharp. */
function soften(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, seen = new Map(), key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e3)).join(), out = new Float32Array(n.count * 3)
  for (let i = 0; i < p.count; i++) { const k = key(i); seen.has(k) ? seen.get(k).push(i) : seen.set(k, [i]) }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), sum = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(n, i); sum.set(0, 0, 0)
    for (const j of seen.get(key(i))) if (b.fromBufferAttribute(n, j).dot(a) > 0.96) sum.add(b)
    sum.normalize().toArray(out, i * 3)
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return geometry
}
const lacquer = new THREE.MeshPhysicalMaterial({ color: '#08080a', roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.8 })
const letters = outlines().map((shape) => {
  const bevel = 0.045, geometry = soften(new THREE.ExtrudeGeometry(shape, { depth: DEEP * 2 - bevel * 2, bevelSize: bevel * 0.6, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }))
  geometry.computeBoundingBox(); const b = geometry.boundingBox, x = (b.min.x + b.max.x) / 2
  geometry.translate(-x, -b.min.y, -DEEP + bevel)
  const mesh = new THREE.Mesh(geometry, lacquer); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh)
  // lean and twist are springs: a hit rocks the letter, then it settles
  return { mesh, logo: x - 262 * UNIT, half: (b.max.x - b.min.x) / 2, high: b.max.y - b.min.y, x: 0, y: 0, lean: 0, leaning: 0, twist: 0, twisting: 0 }
}).sort((a, b) => a.logo - b.logo)

/* Ledges for the ball to roll on, and five polished tiles that stand on the page like the letters do. The edges are
   truly round, so they catch the light: a box whose outer rows of points are wrapped around the corners. */
function rounded(w, h, d) {
  const r = Math.min(w * 0.3, h * 0.3, 0.075), g = new THREE.BoxGeometry(1, 1, 1, 9, 9, 9), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), half = 0.5 / 9
  for (let i = 0; i < p.count; i++) {
    const sx = Math.sign(p.getX(i)), sy = Math.sign(p.getY(i)), sz = Math.sign(p.getZ(i))
    v.set(p.getX(i) - sx * half, p.getY(i) - sy * half, p.getZ(i) - sz * half).normalize(); n.setXYZ(i, v.x, v.y, v.z)
    p.setXYZ(i, sx * (w / 2 - r) + v.x * r, sy * (h / 2 - r) + v.y * r, sz * (d / 2 - r) + v.z * r)
  }
  return g
}
// the tiles and ledges get a dark one, so their sides stay deep black and only the edges and a few soft windows shine
const polish = new THREE.MeshPhysicalMaterial({ color: '#070709', roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, envMap: studio((wall) => {
  wall('#ffffff', 0.07, 0, 4, 0, 34, 20, 34, THREE.BackSide)
  wall('#ffffff', 0.2, 0, 1.5, -15, 34, 5, 0.2); wall('#ffffff', 1.1, 0, 5.2, -15, 34, 0.7, 0.2)
  wall('#ffffff', 11, 0, 12, 1, 26, 0.2, 2.4); wall('#ffffff', 7, -13, 6, 5, 0.2, 9, 2)
  wall('#ffffff', 0.7, -3, 3, 14, 2.4, 14, 0.2).rotation.z = -0.5; wall('#ffffff', 0.5, 4, 3, 14, 1, 14, 0.2).rotation.z = -0.5
}) })
const slab = (deep, front = deep / 2) => {
  const m = new THREE.Mesh(undefined, polish); let size = ''; m.position.z = BACK + front - deep / 2; scene.add(m)
  m.fit = (w, h) => { const next = w.toFixed(3) + h.toFixed(3); if (next !== size) { size = next; m.geometry.dispose(); m.geometry = rounded(w, h, deep) } }
  return m
}
const ramps = [0, 1, 2, 3].map(() => slab(0.4)), rail = slab(0.4), TILE = 1.15, pad = slab(TILE, 0.3), planks = steps.map((li) => {
  // the step's name runs up the front of its plank, so it reads level once the plank is down
  const m = slab(TILE, 0.3), c = document.createElement('canvas'), map = new THREE.CanvasTexture(c), name = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }))
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; name.position.z = TILE / 2 + 0.002; name.rotation.z = Math.PI / 2; m.add(name)
  m.print = (w, h) => {
    const size = Math.min(h * 0.56, w / 7.4); name.visible = size > 11; if (!name.visible) return
    c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `700 ${size * 2}px "Mona Sans", sans-serif`; g.fillText(li.querySelector('h3').textContent, h * 0.9, h * 1.04); map.dispose(); map.needsUpdate = true
  }
  return m
})
for (const m of [pad, ...planks]) m.castShadow = m.receiveShadow = true

/* The ball, with the name pressed into it so you can see it roll. */
const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.7 }))
{
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512
  const g = c.getContext('2d'); g.fillStyle = '#dc0a28'; g.fillRect(0, 0, 1024, 512)
  g.fillStyle = '#8f0418'; g.fillRect(0, 253, 1024, 5)
  const word = new Path2D(MNGM)
  for (const x of [256, 768]) { g.save(); g.translate(x, 256); g.fillStyle = '#dc0a28'; g.fillRect(-92, -10, 184, 20); g.fillStyle = '#8f0418'; g.scale(0.42, 0.42); g.translate(-262, -229); g.fill(word); g.restore() }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; ball.material.map = map
}
ball.castShadow = true; scene.add(ball)
// red light the ball throws on the floor and the letters, and the dark spot where it touches down
const glow = new THREE.PointLight('#ff2038', 5, 3.2, 1.6); scene.add(glow)
const spot = (inner, power) => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let i = 0; i <= 8; i++) f.addColorStop(i / 8, `rgba(${inner},${power * (1 - i / 8) ** 2})`)
  g.fillStyle = f; g.fillRect(0, 0, 128, 128)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; scene.add(m); return m
}
const blush = spot('255,30,60', 0.5), touchdown = spot('40,0,10', 0.75)
blush.position.y = 0.004; touchdown.position.y = 0.006; touchdown.renderOrder = 1

/* ---- where things are ---- */
let W = 1, H = 1, scale = 1, shift = 0, high = 2.3, tall = false, home = { x: 0, z: 0 }, road = null, trip = null, chars = null
// the camera looks straight ahead, so a flat pane at any depth moves in plain pixels and the page can ride along with the 3D
const per = (z) => scale * FAR / (FAR - z)
const toX = (px, z) => (px - W / 2) / per(z), toY = (py, z, eye) => eye - (py - H / 2 - shift) / per(z)
const pxX = (x, z) => W / 2 + x * per(z), pxY = (y, z, eye) => H / 2 + shift + (eye - y) * per(z)

function fit() {
  W = stage.clientWidth; H = stage.clientHeight; tall = W / H < 0.85
  scale = tall ? Math.min(W / 5.8, H * 0.1) : Math.min(W / 11.6, H * 0.19)
  high = tall ? 3 : 2.3
  const ground = H * (tall ? 0.61 : 0.63); shift = ground - H / 2 - high * scale
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, canvas.clientHeight, false)
  camera.aspect = W / H; camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(H / (2 * FAR * scale))); camera.setViewOffset(W, H, 0, -shift, W, canvas.clientHeight)
  if (tall) {
    // two over two on a phone, so they stay big
    const gap = 0.1, [a, b, c, d] = letters, row = (l, r, y) => { const w = l.half * 2 + r.half * 2 + gap; l.x = -w / 2 + l.half; r.x = w / 2 - r.half; l.y = r.y = y }
    row(a, b, 2.1); row(c, d, 0)
    home = { x: W / 2 / scale - R - 0.42, z: DEEP + R + 0.12 }
  } else {
    letters.forEach((l) => { l.x = l.logo * 1.03 - 0.25; l.y = 0 }); const last = letters[3]; home = { x: last.x + last.half + R + 0.12, z: 0 }
  }
  const box = pane.getBoundingClientRect(), up = stage.getBoundingClientRect().top + moved
  const left = box.left, right = box.right, top = box.top - up, drop = H / per(0.6), low = high - drop, r = R * per(FRONT), inset = Math.max(r * 0.6, 16)
  road = { drop, low, top, y: toY(top - r, FRONT, low), x0: toX(left + inset, FRONT), x1: toX(right - inset, FRONT), left, width: right - left }
  lay(low); survey()
  if (free.rest) Object.assign(pos, { x: home.x, y: R, z: home.z })
  wake()
}

/* The ledges go where the page has room for them. */
function lay(first) {
  document.documentElement.style.setProperty('--ball', `${2 * R * per(BACK)}px`)
  const gap = H * 1.05 / per(BACK), eyes = [1, 2, 3.1].map((n) => first - gap * n), s = per(BACK)
  const spot = (el, n) => { const a = el.getBoundingClientRect(), b = screens[n].getBoundingClientRect(); return { l: toX(a.left - b.left, BACK), r: toX(a.right - b.left, BACK), y: toY(a.top - b.top, BACK, eyes[n]), h: a.height / s } }
  const put = (m, p, slope = 0) => { m.position.x = (p.l + p.r) / 2; m.position.y = p.y - p.h / 2; m.fit(p.r - p.l, p.h); m.rotation.z = slope }
  const slopes = [...$$('.ramp'), $('.chute')].map((el, i) => { // three services, then the one that brings the ball back to the lowest price
    const p = spot(el, i === 3 ? 1 : 0), long = p.r - p.l, slope = Math.min(0.055, 26 / s / long) * (i === 1 ? -1 : 1), side = i === 1 ? 1 : -1; put(ramps[i], p, slope)
    const on = (x) => ({ x, y: p.y + (x - (p.l + p.r) / 2) * slope + R })
    return { a: on(side < 0 ? p.r - R * 1.1 : p.l + R * 1.1), b: on(side < 0 ? p.l : p.r), side }
  })
  const f = spot($('.shelf'), 1)
  // as tall as the space each has to fill, so they land end to end
  const high = Math.min((f.r - f.l - R * 2.4) / 5, (toY(H * 0.3, BACK, eyes[1]) - f.y) * 0.9), thick = Math.min(high * 0.22, 0.42), start = f.r - high * 5
  put(pad, { l: f.l, r: start, y: f.y + thick, h: thick })
  const feet = planks.map((m, i) => { m.fit(thick, high); m.children[0].scale.set(high, thick, 1); m.print(high * s, thick * s); return start + high * i })
  const reach = Math.max(8, f.r + 1.5); if (key.shadow.camera.right !== reach) { key.shadow.camera.left = -reach; key.shadow.camera.right = reach; key.shadow.camera.updateProjectionMatrix() }
  const b = spot($('.rail'), 2); put(rail, b)
  trip = { eyes, slopes, shelf: f, feet, high, thick, rail: b, stops: stops.map((el) => { const p = spot(el, 2); return (p.l + p.r) / 2 }) }
  // how wide every letter of every price is, so they can slide without the page being laid out again
  const words = plans.map((p) => p.dataset.big.padEnd(6))
  if (!big.children.length) big.innerHTML = [0, 1, 2, 3, 4, 5].map((c) => `<div><b>${words.map((w) => `<span>${w[c]}</span>`).join('')}</b></div>`).join('')
  const pen = document.createElement('span'), wide = {}; pen.style.cssText = 'position:absolute;display:inline'; big.append(pen)
  for (const c of new Set(words.join(''))) { pen.textContent = c; wide[c] = pen.getBoundingClientRect().width } pen.remove()
  chars = words.map((w) => { let x = 0; return [...w].map((c) => { const at = x; x += wide[c]; return at }) })
  big.k = null // the letters moved, so place them again even if the ball has not
  for (const [id, t] of [['top', 0], ['services', 3.0], ['process', 4.8], ['pricing', PLANS + 0.1]]) document.getElementById(id).style.top = `${t / END * (track.offsetHeight - H)}px`
}

/* ---- the ball in your hands ---- */
const pos = new THREE.Vector3(0, 7, 0), vel = new THREE.Vector3(), from = new THREE.Vector3(), free = { rest: false, held: false, quiet: 0 }
const hand = { x: 0, y: 0, trail: [] }
function hit(l, power, side, up) {
  l.leaning -= clamp(power, -9, 9) * (0.25 + 0.35 * up); l.twisting += clamp(power, -9, 9) * side * 0.5
}
function strike() {
  const edge = W / 2 / per(pos.z) - R
  for (const l of letters) {
    const cx = clamp(pos.x, l.x - l.half, l.x + l.half), cy = clamp(pos.y, l.y, l.y + l.high), cz = clamp(pos.z, -DEEP, DEEP)
    let dx = pos.x - cx, dy = pos.y - cy, dz = pos.z - cz, d = Math.hypot(dx, dy, dz)
    if (d >= R) continue
    if (d < 1e-5) { dx = 0; dy = 0; dz = 1; d = 1; pos.z = DEEP + R } else { const push = (R - d) / d; pos.x += dx * push; pos.y += dy * push; pos.z += dz * push }
    dx /= d; dy /= d; dz /= d
    const into = vel.x * dx + vel.y * dy + vel.z * dz
    if (into < 0) {
      hit(l, -into * dz + Math.abs(vel.x * dx) * 0.15, (cx - l.x) / l.half, (cy - l.y) / l.high)
      if (tall && l.y === 0) letters.forEach((o) => { if (o.y > 0 && Math.abs(o.x - l.x) < 1) o.leaning -= Math.abs(into) * 0.12 })
      const back = -into * 1.55; vel.x += dx * back; vel.y += dy * back; vel.z += dz * back
    }
  }
  if (pos.y < R) { pos.y = R; if (vel.y < 0) vel.y = vel.y < -0.9 ? -vel.y * 0.58 : 0 }
  if (pos.x > edge) { pos.x = edge; vel.x = -Math.abs(vel.x) * 0.6 } if (pos.x < -edge) { pos.x = -edge; vel.x = Math.abs(vel.x) * 0.6 }
  if (pos.z < 0) { pos.z = 0; vel.z = Math.abs(vel.z) * 0.4 } if (pos.z > 3) { pos.z = 3; vel.z = -Math.abs(vel.z) * 0.4 }
}
function physics(dt) {
  if (free.held) {
    const tx = clamp(toX(hand.x, FRONT), -W / 2 / per(FRONT) + R, W / 2 / per(FRONT) - R), ty = Math.max(toY(hand.y, FRONT, high), R), k = 1 - Math.exp(-dt * 30)
    pos.x += (tx - pos.x) * k; pos.y += (ty - pos.y) * k; pos.z += (FRONT - pos.z) * k; return
  }
  if (free.rest) return
  for (let i = 0, h = dt / 4; i < 4; i++) {
    const down = pos.y < R + 0.01 && Math.abs(vel.y) < 0.4
    vel.y -= 19 * h
    if (pos.y > R + 0.05) vel.z += 1.2 * h // anything that lands on top of a letter rolls off the front
    if (down) { const drag = Math.exp(-h * 1.1); vel.x *= drag; vel.z *= drag }
    // once it slows down, the dot goes back to the end of the name
    if (down && Math.hypot(vel.x, vel.z) < 2.2) free.quiet += h
    if (free.quiet > 0.5 && down) {
      const dx = home.x - pos.x, z = Math.abs(dx) > 0.35 ? Math.max(DEEP + R + 0.15, home.z) : home.z, pull = 1 - Math.exp(-h * 5)
      vel.x += (clamp(dx * 2.4, -4, 4) - vel.x) * pull; vel.z += (clamp((z - pos.z) * 3.2, -3, 3) - vel.z) * pull
      if (Math.hypot(dx, home.z - pos.z) < 0.012 && Math.hypot(vel.x, vel.z) < 0.06) { pos.set(home.x, R, home.z); vel.set(0, 0, 0); free.rest = true; return }
    }
    pos.addScaledVector(vel, h); strike()
  }
}
function settle(dt) {
  let busy = false
  for (const l of letters) {
    for (let i = 0; i < 2; i++) {
      const h = dt / 2
      l.leaning += (-l.lean * 130 - l.leaning * 6.5) * h; l.lean = clamp(l.lean + l.leaning * h, -0.55, 0.55)
      l.twisting += (-l.twist * 110 - l.twisting * 6) * h; l.twist = clamp(l.twist + l.twisting * h, -0.7, 0.7)
    }
    if (Math.abs(l.lean) + Math.abs(l.twist) < 4e-4 && Math.abs(l.leaning) + Math.abs(l.twisting) < 4e-3) l.lean = l.twist = l.leaning = l.twisting = 0; else busy = true
    l.mesh.position.set(l.x, l.y, 0); l.mesh.rotation.set(l.lean, l.twist, 0)
  }
  return busy
}
/* Send the ball at a point on the front of the letters. */
function shoot(x, y) {
  const t = 0.42; free.rest = false; free.quiet = 0
  if (pos.z < DEEP + R) pos.z = DEEP + R + 0.05
  vel.set((x - pos.x) / t, (y - pos.y) / t + 9.5 * t, (DEEP - 0.6 - pos.z) / t - 3); wake()
}

/* ---- the scroll ---- */
let goal = 0, now = 0, moved = 0
const drop = (u, a, b) => u < 0.8 ? mix(a, b, (u / 0.8) ** 2) : b + 0.22 * 4 * ((u - 0.8) / 0.2) * (1 - (u - 0.8) / 0.2) // falls, then one small bounce
const lerp = (a, b, u, z) => [mix(a.x, b.x, u), mix(a.y, b.y, u), z]
/* Where the ball is at any point of the scroll. */
function where(t) {
  const { x0, x1, y } = road, { slopes: [p, q, r, c], shelf: f, thick, rail: b, stops: at } = trip
  if (t < 1.38) {
    // across the front of the letters, off the edge, down onto the window
    const u = run(0.76, 1.38, t)
    return [mix(from.x, x0, ease(0.06, 0.82, t)), u ? drop(u, R, y) : mix(from.y, R, ease(0, 0.12, t)), mix(from.z, FRONT, ease(0, 0.24, t))]
  }
  if (t < 2.35) return [mix(x0, x1, run(...ROLL, t)), y, FRONT]
  if (t < RAMPS[0]) { const u = run(2.35, RAMPS[0], t); return [mix(x1, p.a.x, u), drop(u, y, p.a.y), mix(FRONT, BACK, ease(0, 0.7, u))] }
  for (const [i, s, next] of [[0, p, q], [1, q, r], [2, r, null]]) {
    const t0 = RAMPS[i], t1 = t0 + 0.34
    if (t < t1) return lerp(s.a, s.b, run(t0, t1, t) ** 1.35, BACK)
    if (next && t < RAMPS[i + 1]) { const u = run(t1, RAMPS[i + 1], t); return [mix(s.b.x, next.a.x, u) + s.side * R * 0.9 * Math.sin(u * Math.PI), drop(u, s.b.y, next.a.y), BACK] }
  }
  const start = f.l + R * 1.05, floor = f.y + thick + R // always level
  if (t < 4.1) return [r.b.x, r.b.y, BACK]
  if (t < 4.6) { const u = run(4.1, 4.6, t); return [mix(r.b.x, start, u) - R * 0.9 * Math.sin(u * Math.PI), drop(u, r.b.y, floor), BACK] }
  if (t < 6.35) {
    return [mix(start, f.r - R * 0.4, run(...FALL, t)), floor, BACK]
  }
  const line = b.y + R, last = at[3]
  if (t < CHUTE[0]) { const u = run(6.35, CHUTE[0], t); return [mix(f.r - R * 0.4, c.a.x, u) + R * 0.7 * Math.sin(u * Math.PI), drop(u, floor, c.a.y), BACK] }
  if (t < CHUTE[1]) return lerp(c.a, c.b, run(...CHUTE, t) ** 1.35, BACK)
  if (t < PLANS) { const u = run(CHUTE[1], PLANS - 0.08, t); return [mix(c.b.x, at[0], u) - R * 0.9 * Math.sin(u * Math.PI), drop(u, c.b.y, line), BACK] }
  if (t < 8.87) { const k = pick(t), i = Math.min(Math.floor(k), 2); return [mix(at[i], at[i + 1], k - i), line, BACK] }
  return [mix(last, b.r + R * 0.25, ease(8.87, END, t)), line, BACK]
}
/* Which plan the ball points at: 0 to 3, resting a moment on each. */
const pick = (t) => { let k = 0; for (let i = 0; i < 3; i++) k += ease(PLANS + EACH * (i + 0.45), PLANS + EACH * (i + 1), t); return k }
let shownStep = -1, shownPlan = -1
const only = (list, i) => list.forEach((el, k) => el.classList.toggle('on', k === i))
function script(t) {
  const { low, left, width } = road, { eyes, feet, high: tallness, thick, shelf: f } = trip, levels = [high, low, ...eyes]
  let eye = high; DIPS.forEach(([a, b], i) => { eye += (levels[i + 1] - levels[i]) * ease(a, b, t) })
  pos.set(...where(t))
  moved = (eye - low) * per(FRONT)
  const move = (el, y) => { if (el.y !== y) { el.y = y; el.style.transform = `translate3d(0, ${y}px, 0)` } }, cap = (v) => clamp(v, -2 * H, 5 * H)
  move(hero, cap(-(high - eye) * per(0.6))); move(turn, cap(moved)); screens.forEach((el, n) => move(el, cap((eye - eyes[n]) * per(BACK))))
  if (t < 2.5) { const wipe = t >= ROLL[1] ? 100 : t <= ROLL[0] ? 0 : clamp((pxX(pos.x, FRONT) - left) / width * 100, 0, 100); if (fresh.wipe !== wipe) { fresh.wipe = wipe; fresh.style.clipPath = `inset(0 ${100 - wipe}% 0 0)` } }
  else if (fresh.wipe !== 100) { fresh.wipe = 100; fresh.style.clipPath = 'none' }
  // each plank rests against the ball while the ball rolls it down, then lies flat as the next stretch of road
  let step = 0
  planks.forEach((m, i) => {
    const foot = feet[i], a = t < 4.6 ? 0 : t > 6.35 ? Math.PI / 2 : Math.PI / 2 - 2 * Math.atan(clamp((foot - pos.x) / R, 0, 1)); if (a > 0.5) step = i
    const px = Math.min(foot + thick, foot + tallness * (1 - Math.sin(a))); m.rotation.z = -a
    m.position.x = px + (-thick / 2) * Math.cos(a) + (tallness / 2) * Math.sin(a); m.position.y = f.y + (thick / 2) * Math.sin(a) + (tallness / 2) * Math.cos(a)
  })
  if (step !== shownStep) only(steps, shownStep = step)
  // the price rolls over like the numbers on a gas pump, following the ball
  const k = pick(t), i = Math.min(Math.floor(k), 2), part = k - i
  if (big.k !== k) {
    big.k = k
    ;[...big.children].forEach((col, c) => { const u = ease(c * 0.05, 0.75 + c * 0.05, part); col.style.transform = `translate3d(${mix(chars[i][c], chars[i + 1][c], ease(0.1, 0.9, part))}px,0,0)`; col.firstChild.style.transform = `translate3d(0,${-(i + u) * 25}%,0)` })
  }
  const plan = Math.round(k); if (plan !== shownPlan) { shownPlan = plan; only(plans, plan); only(units, plan); only(stops, plan); stops.forEach((b, n) => b.setAttribute('aria-pressed', n === plan)) }
  return eye
}

/* ---- one loop, asleep whenever nothing moves ---- */
const old = new THREE.Vector3(), step = new THREE.Vector3(), axis = new THREE.Vector3(), spin = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
let frame = 0, last = 0, away = false
function draw(stamp) {
  const dt = last ? clamp((stamp - last) / 1000, 0.001, 0.033) : 0.016; last = stamp; frame = 0
  now += (goal - now) * (still ? 1 : 1 - Math.exp(-dt * (touch ? 24 : 13))); if (Math.abs(goal - now) < 1e-4) now = goal
  old.copy(pos)
  const t = Math.min(now, 1) * END, s = (now - 1) * reach()
  if (t > 0.002) { if (!away) { away = true; free.held = false; from.copy(pos); old.copy(pos) } } else if (away) { away = false; free.rest = from.distanceTo(tmp.set(home.x, R, home.z)) < 0.05; free.quiet = 1; vel.set(0, 0, 0) }
  let eye = high
  if (away) eye = script(t); else { script(0); pos.copy(old); physics(dt) }
  const busy = settle(dt)
  // roll exactly as far as it travelled
  step.subVectors(pos, old); if (Math.hypot(step.x, step.z) > 1e-6 && step.length() < 2) { axis.set(step.x, 0, step.z); const far = axis.length(); axis.normalize(); ball.quaternion.premultiply(spin.setFromAxisAngle(axis.crossVectors(UP, axis), far / R)) }
  ball.position.copy(pos)
  const lift = pos.y - R, low = eye < 0.05
  glow.position.set(pos.x, pos.y + 0.1, pos.z + 0.1)
  for (const [m, size, fade] of [[blush, 3.4, 1.6], [touchdown, 0.95, 5]]) { m.visible = !low && lift > -0.05; m.position.x = pos.x; m.position.z = pos.z; m.scale.setScalar(size * (1 + lift * 0.3)); m.material.opacity = clamp(1 - lift / 2, 0, 1) ** fade }
  const stepping = t > 4 && t < 7.3, seen = eye > high - H * 0.75 / scale; letters.forEach((l) => { l.mesh.visible = seen }); floor.visible = !low || stepping
  // the floor, and the light that casts the shadows on it, move down from the letters to the tiles
  const ground = stepping ? trip.shelf.y : 0; if (floor.position.y !== ground) { floor.position.y = ground; key.target.position.set(0, ground, stepping ? BACK : 0); key.position.copy(key.target.position).add(LIGHT) }
  ramps.forEach((m) => { m.visible = t > 2.3 && t < 4.9 }); ramps[3].visible = t > 5 && t < 7.6; for (const m of [pad, ...planks]) m.visible = stepping; rail.visible = t > 6.3; renderer.shadowMap.autoUpdate = seen || stepping
  camera.position.set(0, eye, FAR); camera.updateProjectionMatrix()
  const moving = below(s, dt)
  if (s < H * 1.2) { ball.visible = s <= 0; renderer.render(scene, camera); ball.visible = true }
  const r = Math.max(R * per(pos.z) + 6, 30)
  grip.style.cssText = `visibility:visible;width:${2 * r}px;height:${2 * r}px;margin:-${r}px;transform:translate3d(${pxX(pos.x, pos.z)}px,${pxY(pos.y, pos.z, eye)}px,0)`
  grip.classList.toggle('rolling', away); grip.classList.toggle('busy', away && !(t > ROLL[0] && t < 2.35) && !(t > PLANS && t < 8.85))
  if (now !== goal || busy || moving || (!away && (!free.rest || free.held))) wake(); else last = 0
}
const tmp = new THREE.Vector3()
function wake() { frame ||= requestAnimationFrame(draw) }

const reach = () => track.offsetHeight - H, past = () => scrollY - track.offsetTop - reach() // how long the pinned part is, and how far below it the page is
const read = () => { goal = Math.max(0, past() / reach() + 1); wake() }
addEventListener('scroll', read, { passive: true })
new ResizeObserver(() => { fit(); read() }).observe(stage)

// both screens stay ready, so nothing has to be laid out mid-scroll; tabbing into the one that is out of view goes there
const glide = (t, behavior = 'instant') => scrollTo({ top: track.offsetTop + t / END * (track.offsetHeight - H), behavior })
const stopAt = (i) => PLANS + EACH * i + 0.1
for (const [el, t, from, to] of [[hero, 0, -1, 0.5], [turn, 2.3, 1.3, 2.4], [screens[2], stopAt(0), 7.15, 8.9]]) el.addEventListener('focusin', (e) => { const n = now * END; if (e.target.matches(':focus-visible') && (n < from || n > to)) glide(t) })
stops.forEach((b, i) => b.addEventListener('click', () => glide(stopAt(i), still ? 'auto' : 'smooth')))

/* ---- hands ---- */
let start = null
const local = (e) => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
grip.addEventListener('pointerdown', (e) => {
  if (e.button) return
  grip.setPointerCapture(e.pointerId); [hand.x, hand.y] = local(e); hand.trail = [[e.timeStamp, hand.x, hand.y]]
  start = away ? { x: e.clientX, top: scrollY } : null
  if (!away) { free.held = true; free.rest = false; vel.set(0, 0, 0); wake() }
})
grip.addEventListener('pointermove', (e) => {
  if (!grip.hasPointerCapture(e.pointerId)) return
  if (start && now * END > PLANS - 0.05) {
    // on the price rail the ball goes where the finger is
    const at = trip.stops, x = toX(local(e)[0], BACK), k = run(at[0], at[1], x) + run(at[1], at[2], x) + run(at[2], at[3], x), i = Math.min(Math.floor(k), 2), f = k - i
    glide(PLANS + EACH * (i + (f < 0.02 ? 0.2 : 0.45 + 0.55 * f))); return
  }
  if (start) { scrollTo({ top: start.top + (e.clientX - start.x) / road.width * (ROLL[1] - ROLL[0]) / END * (track.offsetHeight - H), behavior: 'instant' }); return }
  [hand.x, hand.y] = local(e); hand.trail.push([e.timeStamp, hand.x, hand.y]); while (hand.trail.length > 2 && e.timeStamp - hand.trail[0][0] > 90) hand.trail.shift(); wake()
})
const release = (e) => {
  if (!free.held) return
  free.held = false; free.quiet = 0
  const [t0, x, y] = hand.trail[0], s = Math.max((e.timeStamp - t0) / 1000, 0.016), fresh = e.timeStamp - hand.trail.at(-1)[0] < 90, k = fresh ? 1 / s / per(FRONT) : 0
  const vx = clamp((hand.x - x) * k, -16, 16), vy = clamp((y - hand.y) * k, -12, 14)
  vel.set(vx, vy * 0.55, -Math.max(vy, 0) * 0.75 - Math.abs(vx) * 0.12); wake()
}
grip.addEventListener('pointerup', release); grip.addEventListener('pointercancel', release); grip.addEventListener('lostpointercapture', release)
grip.addEventListener('click', (e) => { if (!e.detail && !away) { const l = letters[Math.floor(Math.random() * 4)]; shoot(l.x, l.y + 1.4) } })
stage.addEventListener('click', (e) => {
  if (away || e.target.closest('a, button')) return
  const [x, y] = local(e), wx = toX(x, DEEP), wy = toY(y, DEEP, high)
  if (letters.some((l) => Math.abs(wx - l.x) < l.half + 0.15 && wy > l.y - 0.1 && wy < l.y + l.high + 0.2)) shoot(wx, wy)
})
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', wake)

/* ---- below the pinned part: the same ball, still tied to the scroll. It drops off the price rail onto the
   line under the open question, off that onto the form, and bursts into the red. Pixels, from the top of #tail. ---- */
const portrait = new THREE.PerspectiveCamera(8, 1, 1, 30); portrait.layers.set(1); ball.layers.enable(1); scene.traverse((o) => { if (o.isLight) o.layers.enable(1) })
portrait.position.z = R / Math.sin(THREE.MathUtils.degToRad(4)) * 1.01
const brush = puppet.getContext('2d'), bed = { y: null, v: 0 }, SHOT = 256
function photograph() {
  const ratio = renderer.getPixelRatio(), was = tmp.copy(ball.position); ball.position.set(0, 0, 0)
  renderer.setViewport(0, 0, SHOT / ratio, SHOT / ratio); renderer.render(scene, portrait); renderer.setViewport(0, 0, W, canvas.clientHeight); ball.position.copy(was)
  brush.clearRect(0, 0, SHOT, SHOT); brush.drawImage(canvas, 0, canvas.height - SHOT, SHOT, SHOT, 0, 0, SHOT, SHOT)
}
let under = null, seat = { x: 0, y: 0 }
function survey() {
  const top = tail.getBoundingClientRect().top, r = R * per(BACK), list = $('.faq').getBoundingClientRect(), open = asks.find((d) => d.open) ?? asks[0]
  const box = contact.getBoundingClientRect(), field = $('#form .field input').getBoundingClientRect(), [ex, ey] = where(END), start = $('#land').getBoundingClientRect().top - top
  const x = field.right - box.left - r * 1.6, y = field.top - box.top
  under = { r, x0: pxX(ex, BACK), y0: pxY(ey, BACK, trip.eyes[2]) - H, x1: list.right - r - 4, out: Math.min(list.right + r * 1.1, W - r * 0.9), end: list.bottom - top, line: open.getBoundingClientRect().bottom - top - 2, x2: x + box.left, y2: start + y - r, land: start + H, pin: $('#spare').offsetHeight, x, y, far: Math.hypot(Math.max(x, W - x), Math.max(y, canvas.clientHeight - y)) }
  bed.y ??= under.line; wake()
}
function below(s, dt) {
  const f = under, r = f.r; puppet.hidden = s <= 0
  // opening another question moves the line: the ball falls to it, or rides up
  if (still) bed.y = f.line
  else if (bed.y < f.line || bed.v) { bed.v += 5200 * dt; bed.y += bed.v * dt; if (bed.y >= f.line) { bed.y = f.line; bed.v = bed.v > 500 ? -bed.v * 0.28 : 0 } }
  else if (bed.y > f.line) { bed.y += (f.line - bed.y) * (1 - Math.exp(-dt * 12)); if (bed.y - f.line < 0.5) bed.y = f.line }
  const y1 = bed.y - r, s0 = bed.y + H * 0.28, s1 = Math.min(bed.y + H * 0.6, f.land - H * 0.3), burst = run(f.land, f.land + f.pin * 0.85, s)
  if (s > 0) {
    let x = f.x1, y = y1
    if (s < s0) { const u = s / s0, v = (u - 0.8) / 0.2; x = mix(f.x0, f.x1, u) + r * 1.5 * Math.sin(u * Math.PI); y = v < 0 ? mix(f.y0, y1, (u / 0.8) ** 2) : y1 - r * 1.4 * v * (1 - v) }
    else if (s > s1) { const u = run(s1, f.land, s), clear = clamp(Math.sqrt(Math.max(f.end - y1, 0) / (f.y2 - y1)), 0.25, 0.8); x = mix(mix(f.x1, f.out, ease(0, 0.2, u)), f.x2, ease(clear, 1, u)); // clear of the lines until the last one
      y = mix(y1, f.y2, u * u) + clamp(past() - f.land, 0, f.pin) }
    const dx = x - seat.x, dy = y - seat.y
    if (burst < 0.14 && (dx || dy || !below.shown)) {
      if (below.shown) ball.quaternion.premultiply(spin.setFromAxisAngle(axis.set(0, 0, 1), clamp(-dx / r, -1, 1))).premultiply(spin.setFromAxisAngle(axis.set(1, 0, 0), clamp(dy / r * 0.25, -1, 1)))
      photograph(); below.shown = true
    }
    seat = { x, y }
    const flat = run(0, 0.07, burst), gone = (2 * r / f.far) ** (1 / 1.5) // when the red has grown past the top of the ball
    puppet.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${1 + flat * 0.3}, ${1 - flat * 0.35})`; puppet.style.opacity = 1 - run(gone * 0.75, gone, burst)
  } else below.shown = false
  if (flood.burst !== burst) {
    flood.burst = burst; const size = f.far * burst ** 1.5
    flood.style.clipPath = burst === 1 ? 'none' : burst ? `circle(${size}px at ${f.x}px ${f.y}px)` : 'circle(0)'
    contact.classList.toggle('lit', burst > 0.9)
  }
  return bed.y !== f.line || bed.v !== 0
}
asks.forEach((d) => d.addEventListener('toggle', survey))
new ResizeObserver(() => { if (under) survey() }).observe(tail)

/* ---- the bar at the top: away while you read down, back when you scroll up ---- */
const bar = $('#bar'); let lastY = scrollY
addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - lastY) < 6) return; bar.classList.toggle('gone', y > lastY && y > 80); bar.classList.toggle('solid', y > 80); lastY = y }, { passive: true })

fit(); read()
document.fonts.ready.then(fit)
if (still) { pos.set(home.x, R, home.z); free.rest = true } else { pos.set(home.x - 0.35, tall ? 6.5 : 5.5, home.z + 0.2); vel.set(0.3, 0, 0) }
window.dot = { draw, where, glide, get road() { return road }, get run() { return trip }, get under() { return under }, get s() { return (now - 1) * reach() }, renderer, pos, letters, shoot, free, lacquer, key, get t() { return now * END } }
wake()
