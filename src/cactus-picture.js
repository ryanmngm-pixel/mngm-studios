import * as THREE from 'three'
const W = 1100, H = 1300, SS = 2
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.setSize(W * SS, H * SS, false); document.body.append(renderer.domElement)
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, W / H, 0.1, 60); camera.position.set(-1.3, 1.5, 17); camera.lookAt(-0.35, 0.72, 0)
{ // studio: tall soft boxes left and right, a big one above, dark green elsewhere
  const room = new THREE.Scene(), box = new THREE.BoxGeometry()
  const wall = (c, k, x, y, z, w, h, d, side) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: side ?? THREE.FrontSide })); m.position.set(x, y, z); m.scale.set(w, h, d); m.lookAt(0, 0, 0); room.add(m) }
  const shell = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: '#5a5648', side: THREE.BackSide })); shell.scale.setScalar(34); room.add(shell)
  wall('#fff3dc', 16, -9, 3, 6, 3, 11, 0.2); wall('#ffffff', 7, 10, 2, 3, 1.6, 12, 0.2); wall('#ffe9c4', 1.5, -4, 2, 15, 7, 12, 0.2); wall('#ffe9c4', 0.9, 7, -2, 13, 5, 9, 0.2); wall('#fff8ea', 9, 0, 12, 2, 9, 5, 0.2); wall('#ffd9a0', 5, 8, 4, -9, 3, 10, 0.2); wall('#ffd9a0', 6, -9, 4, -8, 3, 10, 0.2)
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.012).texture
}
const key = new THREE.DirectionalLight('#fff1d8', 2.6); key.position.set(-6, 8, 8); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -6, near: 1, far: 30 }); scene.add(key)
const mat = (o) => new THREE.MeshPhysicalMaterial(o)
const green = mat({ color: '#0f8a5b', roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.6 })
const brass = mat({ color: '#e8b04a', metalness: 1, roughness: 0.17, envMapIntensity: 1.25 }), red = mat({ color: '#d80a26', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04 })
const water = mat({ color: '#bfeaff', roughness: 0.02, metalness: 0, transmission: 0.6, thickness: 0.4, ior: 1.33, clearcoat: 1, envMapIntensity: 1.6 })
const add = (g, m, p = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o }
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
/* a ribbed pipe along a line, domed at the end, with brass studs where a cactus has spines */
function stem(path, R, ribs, { dome = true, from = 0, to = 1, studs = true } = {}) {
  const N = 420, M = ribs * 16, L = path.getLength(), fr = path.computeFrenetFrames(N), pos = [], idx = [], rad = (s, a) => R * (1 + 0.075 * (Math.abs(Math.cos(a * ribs / 2)) ** 0.8 * 2 - 1.2)) * (dome && s > L - R ? Math.sqrt(Math.max(1 - ((s - L + R) / R) ** 2, 0)) : 1)
  const at = (i, a, extra = 0) => { const c = path.getPointAt(i / N), r = rad(i / N * L, a) + extra; return c.addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r) }
  // extra rings near the tip keep the dome smooth
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const p = at(i, j / M * Math.PI * 2); pos.push(p.x, p.y, p.z) }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  // stitch the seam
  const n = g.attributes.normal; for (let i = 0; i <= N; i++) { const a = i * (M + 1), b = a + M, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z) }
  const mesh = add(g, green); mesh.material = green
  if (studs) { const s = new THREE.SphereGeometry(0.03, 16, 12), gap = 0.36, count = Math.floor(L / gap); for (let k = 0; k < count; k++) for (let j = 0; j < ribs; j++) { const d = (k + (j % 2 ? 0.75 : 0.25)) * gap, u = d / L; if (u < from || u > to || d > L - R * 0.35) continue; const i = Math.round(u * N); add(s, brass).position.copy(at(i, j / ribs * Math.PI * 2, 0.004)) } }
}
/* brass union nut: a hexagon between two collars */
function nut(p, dir, r, h = 0.34) {
  const o = new THREE.Group(); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 1), dir.clone().normalize()); scene.add(o)
  const hex = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.2; hex[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.27, Math.sin(a) * r * 1.27) }
  const g = new THREE.ExtrudeGeometry(hex, { depth: h - 0.08, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 5 }); g.translate(0, 0, -(h - 0.08) / 2); g.rotateX(Math.PI / 2); add(g, brass, o)
  for (const s of [-1, 1]) { const y = s * (h / 2 + 0.05), b = 0.03, R = r * 1.14; const l = new THREE.LatheGeometry([V(0, y - 0.06), V(R - b, y - 0.06), V(R - b * .3, y - 0.06 + b * .3), V(R, y - 0.06 + b), V(R, y + 0.06 - b), V(R - b * .3, y + 0.06 - b * .3), V(R - b, y + 0.06), V(0, y + 0.06)].map((v) => new THREE.Vector2(v.x, v.y)), 96); add(l, brass, o) }
}
class Arm extends THREE.Curve { // out, round a bend, up
  constructor(a, out, bend, up) { super(); this.a = a; this.o = out; this.b = bend; this.u = up; this.L = Math.abs(out) + bend * Math.PI / 2 + up }
  getPoint(t, v = new THREE.Vector3()) { const s = Math.sign(this.o), O = Math.abs(this.o); let d = t * this.L; if (d < O) return v.set(this.a.x + s * d, this.a.y, this.a.z); d -= O; const q = this.b * Math.PI / 2; if (d < q) { const k = d / this.b; return v.set(this.a.x + s * (O + Math.sin(k) * this.b), this.a.y + this.b - Math.cos(k) * this.b, this.a.z) } return v.set(this.a.x + s * (O + this.b), this.a.y + this.b + d - q, this.a.z) }
}
stem(new THREE.LineCurve3(V(0, -4), V(0, 2.55)), 0.72, 12)
nut(V(0, -0.95), V(0, 1), 0.75, 0.4)
const left = new Arm(V(-0.45, -0.25), -0.75, 0.62, 0.95), right = new Arm(V(0.45, 0.42), 0.68, 0.58, 1.2)
stem(left, 0.4, 9, { from: 0.36, dome: false, to: 0.94 }); stem(right, 0.4, 9, { from: 0.33 })
nut(V(-0.95, -0.25), V(1, 0), 0.41); nut(V(0.93, 0.42), V(1, 0), 0.41)
// the left arm ends in a brass tap with a drop of water
const top = left.getPoint(1); nut(top.clone().add(V(0, 0.02)), V(0, 1), 0.41, 0.26)
class Spout extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const a = 0.42, r = 0.46, L = a + Math.PI * r + 0.12; let d = t * L; if (d < a) return v.set(top.x, top.y + 0.1 + d, 0); d -= a; const q = Math.PI * r; if (d < q) { const k = d / r; return v.set(top.x - r + Math.cos(k) * r, top.y + 0.1 + a + Math.sin(k) * r, 0) } return v.set(top.x - 2 * r, top.y + 0.1 + a - (d - q), 0) } }
const spout = new Spout(); add(new THREE.TubeGeometry(spout, 200, 0.135, 48), brass)
const lip = spout.getPoint(1), ring = add(new THREE.TorusGeometry(0.135, 0.045, 24, 64), brass); ring.position.copy(lip); ring.rotation.x = Math.PI / 2
const collar = add(new THREE.CylinderGeometry(0.2, 0.3, 0.16, 64), brass); collar.position.set(top.x, top.y + 0.24, 0)
{ const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI, k = Math.sin(a) * Math.sin(a / 2) ** 1.5; pts.push(new THREE.Vector2(k * 0.17, Math.cos(a) * 0.24)) } const d = add(new THREE.LatheGeometry(pts, 64), water); d.position.copy(lip).add(V(0, -0.42)); d.castShadow = false }
// the flower is a red valve wheel
{
  const w = new THREE.Group(); w.position.set(0, 3.02, 0.1); w.rotation.set(0.98, 0, 0.22); scene.add(w)
  const base = add(new THREE.CylinderGeometry(0.17, 0.26, 0.5, 64), brass); base.position.set(0, 2.68, 0)
  const pts = []; for (let i = 0; i <= 240; i++) { const a = i / 240 * Math.PI * 2, r = 0.74 + 0.045 * Math.cos(a * 6); pts.push(V(Math.cos(a) * r, 0, Math.sin(a) * r)) }
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(0, -1), true), 300, 0.115, 32, true), red, w)
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, s = add(new THREE.CylinderGeometry(0.055, 0.075, 0.62, 32), red, w); s.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42); s.rotation.set(Math.PI / 2, 0, 0); s.quaternion.setFromUnitVectors(V(0, 1), V(Math.cos(a), 0, Math.sin(a))) }
  const hub = add(new THREE.SphereGeometry(0.2, 48, 32), brass, w); hub.scale.y = 0.75; hub.position.y = 0.05
}
renderer.render(scene, camera)
window.save = async (h = 1000) => { const c = document.createElement('canvas'); c.width = Math.round(h * W / H); c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, c.width, h); const b = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86)); await fetch('/cactus.webp', { method: 'PUT', body: b }); return b.size }
window.ready = true
