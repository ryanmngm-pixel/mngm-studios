import * as THREE from 'three'

/* The mountains and the ice texture are worked out once, on the graphics chip, when the page opens.
   After that they are only looked up, which is what lets the rest run smoothly. */

const vertexShader = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
sheet.frustumCulled = false
export function paint(renderer, material, target) {
  sheet.material = material
  renderer.setRenderTarget(target)
  renderer.render(sheet, lens)
}
export const screenVertex = vertexShader

const HASH = /* glsl */ `
vec2 hash2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.xx + p.yx) * p.yx + p.xy); }
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`
/* One square of ice and snow crust that repeats without a seam. */
const TILE = /* glsl */ `
varying vec2 v;
${HASH}
float noise(vec2 p, float k) {
  vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash1(mod(i, k)), hash1(mod(i + vec2(1, 0), k)), f.x), mix(hash1(mod(i + vec2(0, 1), k)), hash1(mod(i + 1., k)), f.x), f.y);
}
float fbm(vec2 p, float k) { float a = .5, s = 0.; for (int i = 0; i < 7; i++) { s += a * noise(p * k + float(i) * 17., k); k *= 2.; a *= .5; } return s; }
vec2 cell(vec2 p, float k) {
  p *= k; vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); float d = length(g + hash2(mod(i + g, k)) - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return vec2(a, b);
}
float high(vec2 p) {
  float w = fbm(p + .37, 4.);
  float crust = fbm(p + w * .06, 8.);
  float pits = smoothstep(.0, .42, cell(p + w * .05, 22.).x);
  float ridges = 1. - abs(fbm(p + .11, 6.) * 2. - 1.);
  return crust * .75 + pits * .10 + ridges * .30 + fbm(p, 48.) * .10;
}
void main() {
  float e = 1. / 1024.;
  float h = high(v);
  vec2 g = (vec2(high(v + vec2(e, 0.)), high(v + vec2(0., e))) - h) / e;
  float w = fbm(v + .7, 6.);
  vec2 c = cell(v + vec2(w, fbm(v + .2, 6.)) * .11, 5.), c2 = cell(v + w * .08, 13.);
  float crack = smoothstep(.035, .0, c.y - c.x) + .45 * smoothstep(.05, .0, c2.y - c2.x) * smoothstep(.45, .7, w);
  gl_FragColor = vec4(clamp(-g * .055, -1., 1.) * .5 + .5, smoothstep(.22, .78, fbm(v, 4.)), clamp(crack, 0., 1.));
}`

/* Mountains with worn, eroded slopes around a calm field of snow. */
export const MAP = { size: 280, x: 0, z: -92 }
const LAND = /* glsl */ `
varying vec2 v;
${HASH}
vec3 grad(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
  float a = hash1(i), b = hash1(i + vec2(1, 0)), c = hash1(i + vec2(0, 1)), d = hash1(i + 1.);
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
const mat2 TURN = mat2(.8, -.6, .6, .8);
float worn(vec2 p, int n) {
  float a = 0., b = 1.; vec2 d = vec2(0.);
  for (int i = 0; i < 11; i++) { if (i >= n) break; vec3 g = grad(p); d += g.yz; a += b * g.x / (1. + dot(d, d)); b *= .5; p = TURN * p * 2.; }
  return a;
}
float land(vec2 p) {
  float r = length(p * vec2(.8, 1.));
  float far = smoothstep(26., 120., r);
  // big rounded shoulders first, then gullies worn into them
  vec3 g = grad(p * .0165 + vec2(3.2, 9.1)), g2 = grad(TURN * p * .036 + vec2(1.7, 4.4));
  float range = g.x * .72 + g2.x * .28, gully = worn(p * .055 + vec2(6.3, 1.4), 9) - .55;
  float ground = worn(p * .16 + 5., 9) - .6;                               // the crust underfoot
  float h = (range * 40. - 13.) * far + gully * (2.2 + 4.5 * far) * smoothstep(8., 34., r);
  h += (g2.x - .5) * 7. * smoothstep(10., 34., r) * (1. - far);
  h += ground * 1.5 * smoothstep(3.0, 9., length(p * vec2(.55, 1.)));
  // two worn mounds in front, left and right, that frame the view
  h += 2.3 * exp(-dot((p - vec2(-13., 7.)) * vec2(.15, .22), (p - vec2(-13., 7.)) * vec2(.15, .22))) + 1.7 * exp(-dot((p - vec2(9., 9.)) * vec2(.19, .26), (p - vec2(9., 9.)) * vec2(.19, .26)));
  h -= 3.1 * smoothstep(5.5, 24., r);                                      // the letters stand on a rise
  return h;
}
vec2 place() { return vec2(${MAP.x.toFixed(1)}, ${MAP.z.toFixed(1)}) + (v - .5) * ${MAP.size.toFixed(1)}; }
`
const HEIGHT = LAND + 'void main() { gl_FragColor = vec4(land(place()), 0., 0., 1.); }'
const SHADE = LAND + /* glsl */ `
uniform sampler2D uHigh; uniform vec3 uSun;
float at(vec2 p) { return texture2D(uHigh, (p - vec2(${MAP.x.toFixed(1)}, ${MAP.z.toFixed(1)})) / ${MAP.size.toFixed(1)} + .5).r; }
void main() {
  vec2 p = place(); float e = .11, h = land(p);
  vec3 n = normalize(vec3(h - land(p + vec2(e, 0.)), e, h - land(p + vec2(0., e))));
  float open = 0.; float spin = hash1(p * 91.7) * 6.283;
  for (int i = 0; i < 12; i++) {
    float a = (float(i) + spin / 6.283) / 12. * 6.283; vec2 d = vec2(cos(a), sin(a)); float up = 0.;
    for (int j = 1; j <= 7; j++) { float s = .28 * pow(1.75, float(j)); up = max(up, (at(p + d * s) - h) / s); }
    open += 1. - up / sqrt(1. + up * up);
  }
  float lit = 1., s = .5;
  for (int i = 0; i < 46; i++) { vec3 q = vec3(p.x, h + .06, p.y) + uSun * s; lit = min(lit, .5 + (q.y - at(q.xz)) / s * 9.); s *= 1.1; s += .12; }
  gl_FragColor = vec4(n.xz * .5 + .5, open / 12., smoothstep(0., 1., lit));
}`

export function bake(renderer, sun, small) {
  const make = (size, options) => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, ...options })
  const run = (fragmentShader, target, uniforms = {}) => {
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false })
    paint(renderer, material, target)
    material.dispose()
  }
  const tile = make(small ? 512 : 1024, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 })
  run(TILE, tile)
  const high = make(small ? 1024 : 2048, { type: THREE.HalfFloatType, format: THREE.RedFormat })
  run(HEIGHT, high)
  const shade = make(small ? 1024 : 2048, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 })
  run(SHADE, shade, { uHigh: { value: high.texture }, uSun: { value: sun } })
  renderer.setRenderTarget(null)
  return { tile: tile.texture, high: high.texture, shade: shade.texture }
}
