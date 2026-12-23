import * as THREE from 'three'
import { AIR, GLOW } from './glsl.js'
import { DOT } from './letters.js'
import { pebble } from './pebble.js'
import { dice } from './solid.js'

/* Pale worn stone with light soaking out of its seams. `glow` says where on the surface the light is. */
function stone(shared, glow) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uPower: { value: 1 } },
    vertexShader: 'varying vec3 vP, vN, vL, vM; void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vL = position; vM = normal; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: AIR + GLOW + /* glsl */ `
      uniform float uPower; varying vec3 vP, vN, vL, vM;
      void main() {
        vec3 w = pow(abs(normalize(vM)), vec3(5.)); w /= w.x + w.y + w.z; vec3 m = vL * .19;
        vec4 t = texture2D(uTile, m.zy) * w.x + texture2D(uTile, m.xz) * w.y + texture2D(uTile, m.xy) * w.z;
        vec4 f = texture2D(uTile, m.zy * 4.3) * w.x + texture2D(uTile, m.xz * 4.3) * w.y + texture2D(uTile, m.xy * 4.3) * w.z;
        vec3 n = normalize(normalize(vN) + (vec3(t.rg, .5) - .5) * .55 + (vec3(f.rg, .5) - .5) * .5), v = normalize(cameraPosition - vP);
        vec3 light = mix(vec3(.26, .27, .33), vec3(.62, .64, .75), n.y * .5 + .5) + vec3(.75, .78, .88) * max(dot(n, normalize(vec3(.45, .65, .60))), 0.);
        vec3 c = vec3(.36, .37, .44) * (.70 + .5 * t.b) * light * (1. - .35 * t.a);
        c += sky(reflect(-v, n)) * pow(1. - max(dot(n, v), 0.), 4.) * .5;
        float g = 0.; ${glow}
        c += vec3(.80, .92, 1.18) * g * uPower * (.75 + .5 * t.b);
        c += vec3(.4) * emberLight(vP, n) * 2.;
        gl_FragColor = vec4(FADE, 1.);
      }`.replace('FADE', glow.includes('floorFade') ? 'mix(c, sky(normalize(vP - cameraPosition)), floorFade)' : 'air(c, vP)'),
  })
}

/* Gates of stone to fly through, one for every step of the process. Each hangs in pieces until you come near. */
export function createGates(shared, places, small) {
  const mid = 1.86, thick = 0.62
  return places.map((place, i) => {
    const group = new THREE.Group(), r = dice(71 + i * 13), material = stone(shared, 'float rim = length(vL.xy) - 1.55; g = exp(-max(rim, 0.) * 7.) * 2.6 + exp(-max(rim, 0.) * 2.2) * .35;'), bits = []
    const cuts = Array.from({ length: 7 }, () => 0.55 + r()), sum = cuts.reduce((a, b) => a + b); let from = r() * 6
    for (const cut of cuts) {
      const wide = cut / sum * Math.PI * 2, middle = from + wide / 2; from += wide
      const g = pebble((wide - 0.022) * mid, thick, 0.66, 0.085, (p) => { const a = middle + p.x / mid, q = mid + p.y; p.set(Math.cos(a) * q, Math.sin(a) * q, p.z) }, i * 9 + middle, [20, 6, 6])
      const mesh = new THREE.Mesh(g, material); group.add(mesh)
      bits.push({ mesh, x: Math.cos(middle), y: Math.sin(middle), a: r() - 0.5, b: r() - 0.5, c: r() - 0.5 })
    }
    group.position.copy(place); group.scale.setScalar(small ? 0.52 : 1)
    function step(away, time, still) { // away: how far the camera is in front of it
      const t = Math.min(Math.max((away - 7.6) / 13, 0), 1), loose = t * t * (3 - 2 * t)
      material.uniforms.uPower.value = 0.10 + 1.5 * (1 - loose) ** 3
      group.rotation.z = (still ? 0 : time * 0.05) * (i % 2 ? 1 : -1) + away * 0.03 * (i % 2 ? 1 : -1)
      for (const b of bits) { const k = loose * 1.5; b.mesh.position.set((b.x * (0.25 - b.c) + b.a) * k, (b.y * (0.25 - b.c) + b.b) * k, b.c * k * 4); b.mesh.rotation.set(b.a * k * 1.4, b.b * k * 1.6, b.c * k * 0.8) }
    }
    return { group, step }
  })
}

/* The last place: a round stage of worn stone with a ring of light above it. */
export function createHall(shared, at) {
  const group = new THREE.Group(); group.position.copy(at)
  const line = [[0, 0.55], [0.95, 0.55], [0.97, 0.53], [1.0, 0.55], [2.02, 0.55], [2.08, 0.50], [2.08, 0.0], [2.95, 0.0], [3.0, -0.06], [3.05, 0.0], [4.0, 0.0], [4.05, -0.05], [4.05, -0.30], [5.5, -0.30], [5.55, -0.35], [5.60, -0.30], [6.9, -0.30], [6.95, -0.35], [6.95, -0.62], [10, -0.62], [16, -0.62], [30, -0.62]].map((p) => new THREE.Vector2(...p))
  const g = new THREE.LatheGeometry(line.reverse(), 160).toNonIndexed(); g.computeVertexNormals()
  const floor = new THREE.Mesh(g, stone(shared, `float r = length(vL.xz), side = 1. - abs(normalize(vM).y);
    g = smoothstep(.6, 1., side) * 1.0 + (exp(-abs(r - 2.14) * 9.) * .55 + exp(-abs(r - 4.12) * 7.) * .45 + exp(-abs(r - 7.05) * 6.) * .4) * step(0., 1.);
    c += vec3(.30, .32, .37) * exp(-r * r * .06);
    float floorFade = smoothstep(7.5, 17., r);`))
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.075, 12, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.9, 3.5) }))
  ring.rotation.x = Math.PI / 2; ring.position.y = 7.4
  group.add(floor, ring)
  return { group, ring }
}

/* The red light from the logo, which goes ahead of you. */
export const emberOf = (monument) => new THREE.Mesh(new THREE.SphereGeometry(DOT.r, 48, 32), monument.dot.material)
