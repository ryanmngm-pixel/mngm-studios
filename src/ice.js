import * as THREE from 'three'
import { AIR } from './glsl.js'
import { THINGS } from './things.js'
import { solid, crystal, chip, shatter } from './solid.js'

const MOST = 34, THING = 0.80 // how large the frozen things are
const vertexShader = /* glsl */ `
  uniform vec3 uEye; varying vec3 vP, vN, vV;
  void main() { vP = position; vN = normal; vV = position - uEye; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`

/* Real refraction: each ray is bent on the way in, bounced around inside, and bent on the way out,
   once each for red, green and blue. */
const fragmentShader = AIR + THINGS + `const float THING = ${THING.toFixed(2)};` + /* glsl */ `
  uniform vec4 uCuts[${MOST}]; uniform int uCount;
  uniform mat3 uTurn; uniform vec3 uShift;
  uniform float uHas, uFrost, uSeed, uClear;
  uniform vec4 uHands[8];
  varying vec3 vP, vN, vV;

  vec3 room(vec3 d) {
    vec3 c = sky(d) * mix(.10, 1.25, smoothstep(-.55, .40, d.y + .35 * sin(d.x * 5. + d.z * 3.)));
    c += vec3(1.5, 1.62, 1.9) * smoothstep(.80, .97, dot(d, normalize(vec3(.62, .66, .42))));
    c += vec3(.55, .62, .80) * smoothstep(.86, .98, dot(d, normalize(vec3(-.85, .22, .30))));
    c += vec3(.50, .56, .70) * smoothstep(.70, 1., dot(d, normalize(vec3(-.25, .35, -.9))));
    return c;
  }
  float leave(vec3 o, vec3 d, out vec3 n) {
    float t = 1e3; n = vec3(0., 1., 0.);
    for (int i = 0; i < ${MOST}; i++) { if (i >= uCount) break; float b = dot(uCuts[i].xyz, d); if (b > 1e-4) { float s = (uCuts[i].w - dot(uCuts[i].xyz, o)) / b; if (s < t) { t = s; n = uCuts[i].xyz; } } }
    return max(t, 0.);
  }
  vec3 through(vec3 o, vec3 d, float ior) {
    float gone = 0.;
    for (int k = 0; k < 3; k++) {
      vec3 n; float t = leave(o, d, n);
      vec3 e = o + d * t; gone += t;
      vec4 r = texture2D(uTile, e.xy * .19 + e.zx * .11 + uSeed);
      vec3 m = normalize(n + (r.rgb - vec3(.5, .5, .5)) * .075);
      vec3 out_ = refract(d, -m, ior);
      if (dot(out_, out_) > .01) return room(uTurn * out_) * .86 * exp(-gone * vec3(.36, .24, .15));
      d = reflect(d, -m); o = e;
    }
    return room(uTurn * d) * .5 * exp(-gone * vec3(.36, .24, .15));
  }
  void main() {
    vec3 at = vP + uShift, n = normalize(vN), flat_ = n, v = normalize(vV);
    vec3 broken = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(broken, v) > 0.) broken = -broken;
    float whole = smoothstep(.90, .995, dot(n, broken)); n = normalize(mix(broken, n, mix(.35, 1., whole)));
    vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z;
    vec3 m = at * .17 + uSeed;
    vec4 a = texture2D(uTile, m.zy) * w.x + texture2D(uTile, m.xz) * w.y + texture2D(uTile, m.xy) * w.z;
    vec4 b = texture2D(uTile, m.zy * 4.1) * w.x + texture2D(uTile, m.xz * 4.1) * w.y + texture2D(uTile, m.xy * 4.1) * w.z;

    // how close the nearest edge is
    float edge = 9.;
    for (int i = 0; i < ${MOST}; i++) { if (i >= uCount) break; float k = dot(uCuts[i].xyz, flat_); if (k < .93) edge = min(edge, (uCuts[i].w - dot(uCuts[i].xyz, vP)) / sqrt(1. - k * k)); }
    float chip = smoothstep(.075, .0, edge - (b.b - .35) * .085 - (a.b - .5) * .05);

    float wiped = 0.;
    for (int i = 0; i < 8; i++) wiped = max(wiped, uHands[i].w * smoothstep(.55, .10, distance(at, uHands[i].xyz) + (b.b - .5) * .22));
    float frost = uFrost * (1. - uClear) * smoothstep(.62, 1.05, a.b * .75 + b.b * .35 + smoothstep(.35, .0, edge) * .22) * (1. - wiped);
    vec2 bump = (a.rg - .5) * .55 + (b.rg - .5) * (.12 + frost * .8);
    vec3 side = normalize(cross(abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), n)), up = cross(n, side);
    vec3 g = normalize(n + (side * bump.x + up * bump.y) * mix(.34, .09, max(wiped, uClear)));

    vec3 col = vec3(0.);
    vec3 dg = refract(v, g, 1. / 1.285);
    col.r = through(vP, refract(v, g, 1. / 1.270), 1.270).r;
    col.g = through(vP, dg, 1.285).g;
    col.b = through(vP, refract(v, g, 1. / 1.301), 1.301).b;

    col = mix(vec3(col.g) * vec3(.94, .99, 1.09), col, uHas > .5 ? 1. : smoothstep(.18, .60, dot(-v, n))); // no rainbow noise at the rim

    vec3 far; float t = leave(vP, dg, far);
    // whatever is frozen in here, seen through the bent light
    float shown = 0.;
    if (uHas > .5) { vec4 it = meet(vP / THING, dg, t / THING, uTurn, uDusk); shown = it.a; col = mix(col, it.rgb * exp(-.8 * vec3(.34, .22, .14)), it.a * (1. - frost * .55)); }

    frost *= 1. - shown * .65;

    // clouds, bubbles and cracks hanging inside
    float haze = 0., split = 0., stop = mix(t, min(t, .7), shown);
    for (int i = 1; i <= 4; i++) {
      vec3 q = at + dg * stop * float(i) / 4.6;
      vec4 s = texture2D(uTile, q.xy * .23 + q.z * vec2(.31, .17) + uSeed * 1.7);
      haze += smoothstep(.58, 1., s.b) * .07; split += s.a * .20 * smoothstep(.45, .8, s.b);
    }
    vec3 key = vec3(.50, .56, .70) * (.45 + .75 * max(dot(uTurn * g, normalize(vec3(.62, .66, .42))), 0.)) * (.4 + .6 * uDusk);
    col = mix(col, key, clamp(haze * (1. - wiped * .7) * (1. - uClear * .6) * (1. - shown * .75), 0., .8));
    col += split * vec3(.55, .62, .78) * (1. - uClear * .7) * (1. - shown * .5);
    vec3 back = reflect(v, g); float f = .035 + .965 * pow(1. - max(dot(-v, g), 0.), 5.);
    col = mix(col, room(uTurn * back), clamp(f, 0., .85));
    vec3 white = vec3(.62, .68, .82) * (.30 + .85 * max(dot(uTurn * g, normalize(vec3(.5, .75, .45))), 0.)) * (.35 + .65 * uDusk);
    col = mix(col, mix(col, white, .62) , frost);
    col = mix(col, white * 1.35, chip * .85);
    gl_FragColor = vec4(col, 1.);
  }`

function iceMaterial(shared, cuts, shift, seed) {
  const list = Array.from({ length: MOST }, (_, i) => cuts[i]?.clone() ?? new THREE.Vector4())
  return new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { ...shared, uEye: { value: new THREE.Vector3() }, uCuts: { value: list }, uCount: { value: Math.min(cuts.length, MOST) }, uTurn: { value: new THREE.Matrix3() }, uShift: { value: shift }, uThing: { value: 0 }, uHas: { value: 0 }, uFrost: { value: 1 }, uSeed: { value: seed }, uClear: { value: 0 }, uHands: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } },
  })
}
const eye = new THREE.Matrix4()
/* The shader works in the block's own space, so tell it where the camera is from there. */
function aim(r, s, camera) { eye.copy(this.matrixWorld).invert(); this.material.uniforms.uEye.value.copy(camera.position).applyMatrix4(eye); const e = this.matrixWorld.elements, k = 1 / Math.hypot(e[0], e[1], e[2]); this.material.uniforms.uTurn.value.setFromMatrix4(this.matrixWorld).multiplyScalar(k) }

function piece(shared, made, shift, seed) {
  const mesh = new THREE.Mesh(made.geometry, iceMaterial(shared, made.cuts, shift, seed))
  mesh.onBeforeRender = aim
  return mesh
}

/* One service, frozen in a block of ice. */
export function createCrystal(shared, seed, thing) {
  const group = new THREE.Group(), cuts = crystal(seed), whole = piece(shared, chip(solid(cuts), seed), new THREE.Vector3(), seed * 0.137)
  const shards = shatter(cuts, 10, seed + 5).filter((s) => s.geometry.attributes.position.count > 11).map((s) => {
    const mesh = piece(shared, chip(s, seed, 2, 0.05), s.middle, seed * 0.137)
    const out = s.middle.clone().setZ(s.middle.z * 1.5).normalize()
    return { mesh, middle: s.middle, out, spin: new THREE.Vector3(Math.sin(seed + s.middle.x * 9), Math.cos(seed + s.middle.y * 7), Math.sin(s.middle.z * 11)) }
  })
  whole.material.uniforms.uHas.value = 1; whole.material.uniforms.uThing.value = thing
  // the same thing without the ice around it
  const bare = new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 1.6), new THREE.ShaderMaterial({
    uniforms: { ...shared, uThing: { value: thing }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() } }, transparent: true,
    vertexShader: 'uniform vec3 uEye; varying vec3 vP, vV; void main() { vP = position; vV = position - uEye; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: AIR + THINGS + 'uniform mat3 uTurn; varying vec3 vP, vV; void main() { vec4 c = meet(vP, normalize(vV), 4., uTurn, uDusk); if (c.a < .01) discard; gl_FragColor = c; }',
  }))
  bare.onBeforeRender = aim
  group.add(whole, bare, ...shards.map((s) => s.mesh))

  const state = { open: 0, going: 0, clear: 0 }
  function step(dt, wanted, time, clear, still) {
    state.going += ((wanted - state.open) * 26 - state.going * 7.5) * Math.min(dt, 0.033)
    state.open = still ? wanted : Math.max(state.open + state.going * Math.min(dt, 0.033), 0)
    state.clear += (clear - state.clear) * (1 - Math.exp(-dt * 3))
    const broken = state.open > 0.012
    whole.visible = !broken; bare.visible = broken
    whole.material.uniforms.uClear.value = state.clear
    bare.scale.setScalar(THING + Math.min(state.open, 1.1) * 0.32)
    for (const s of shards) {
      s.mesh.visible = broken
      if (!broken) continue
      const o = state.open, reach = o * (0.95 + Math.abs(s.spin.x) * 0.6)
      s.mesh.position.copy(s.middle).addScaledVector(s.out, reach)
      s.mesh.position.y *= 1 + o * 0.18
      if (s.out.x > 0.3 && s.out.y < 0.2 && s.out.y > -0.75) s.mesh.position.y -= o * 1.1 // room for the words on the right
      s.mesh.position.z += o * (s.spin.z * 0.5 - 0.4)
      s.mesh.position.y += Math.sin(time * 0.5 + s.spin.x * 5) * 0.05 * o
      s.mesh.rotation.set(s.spin.x * o * 1.1 + time * 0.08 * o * s.spin.y, s.spin.y * o * 1.2 + time * 0.1 * o * s.spin.x, s.spin.z * o)
      s.mesh.scale.setScalar(1 - Math.min(o, 1) * 0.42)
      s.mesh.material.uniforms.uClear.value = 0.75
    }
  }
  /* Rub the frost away: remembers the last eight places touched. */
  const hands = whole.material.uniforms.uHands.value; let next = 0
  const last = new THREE.Vector3(9, 9, 9)
  function rub(point) {
    if (last.distanceTo(point) > 0.16) { next = (next + 1) % 8; last.copy(point) }
    hands[next].set(point.x, point.y, point.z, 1)
  }
  function freeze(dt) { for (const h of hands) h.w = Math.max(h.w - dt * 0.22, 0) }
  return { group, whole, shards, state, step, rub, freeze }
}
