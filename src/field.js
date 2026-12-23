import * as THREE from 'three'
import { AIR, GLOW } from './glsl.js'
import { MAP } from './bake.js'

/* The snowfield: a sheet that is dense by the camera and coarse by the mountains. */
export function createField(shared, small) {
  const across = small ? 150 : 240, deep = small ? 210 : 330
  const p = new Float32Array((across + 1) * (deep + 1) * 3), index = []
  for (let j = 0, o = 0; j <= deep; j++) {
    const s = j / deep, away = 276 * Math.pow(s, 2.5), half = 17 + away * 0.62
    for (let i = 0; i <= across; i++) { const u = (i / across) * 2 - 1; p[o++] = Math.min(Math.max(u * half, -139), 139); p[o++] = 0; p[o++] = 46 - away }
  }
  for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(index)
  const at = `((p.xz - vec2(${MAP.x.toFixed(1)}, ${MAP.z.toFixed(1)})) / ${MAP.size.toFixed(1)} + .5)`
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `uniform sampler2D uHigh; varying vec3 vP; void main() { vec3 p = position; p.y = texture2D(uHigh, ${at}).r; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: AIR + GLOW + /* glsl */ `
      uniform sampler2D uShade, uMask; uniform float uWall, uShadow;
      varying vec3 vP;
      void main() {
        if (!gl_FrontFacing) { // from below: a ceiling of ice with daylight in it
          vec4 i = texture2D(uTile, vP.xz * .06), j = texture2D(uTile, vP.zx * .19);
          vec3 c = vec3(.40, .42, .50) * (.35 + .9 * i.b * j.b + .5 * i.a) * uDusk;
          float f = 1. - exp(-distance(cameraPosition, vP) * .075);
          gl_FragColor = vec4(mix(c, sky(normalize(vP - cameraPosition)), f), 1.); return;
        }
        vec3 p = vP; vec4 s = texture2D(uShade, ${at});
        vec3 n; n.xz = s.rg * 2. - 1.; n.y = sqrt(max(1. - dot(n.xz, n.xz), .02));
        float d = distance(cameraPosition, p), close = exp(-d * .035);
        vec4 a = texture2D(uTile, p.xz * .021), b = texture2D(uTile, p.zx * .11 + .3), c = texture2D(uTile, p.xz * .43);
        n = normalize(n + vec3(a.r - .5, 0., a.g - .5) * .7 + vec3(b.g - .5, 0., b.r - .5) * .85 + vec3(c.r - .5, 0., c.g - .5) * .9 * close);
        vec4 g = texture2D(uTile, p.zx * 1.37);
        n = normalize(n + vec3(g.r - .5, 0., g.g - .5) * 1.7 * close * close);
        float rock = smoothstep(.80, .50, n.y + (b.b - .5) * .2) * .55;
        vec3 albedo = mix(vec3(.205, .214, .262), vec3(.066, .070, .092), rock) * (.50 + .95 * b.b);
        float shade = s.a;
        // the wall stands between this snow and the sun
        float t = -p.z / uSun.z;
        if (t > 0.) { vec3 q = p + uSun * t; vec2 m = vec2(q.x / 24. + .5, (q.y + 2.) / 12.); shade *= 1. - .82 * uShadow * textureLod(uMask, m, log2(1. + t * 5.)).r * step(0., m.y) * step(m.y, 1.); }
        float base = length(vec2(max(abs(p.x - uBoxA.x) - uBoxA.y, 0.), max(abs(p.z) - .4, 0.)));
        float touch = 1. - .55 * uShadow * exp(-base * 1.7);
        vec3 light = mix(vec3(.22, .23, .285), vec3(.50, .52, .62), n.y * .5 + .5) * s.b * touch;
        light += vec3(1.45, 1.50, 1.66) * max(dot(n, uSun), 0.) * shade;
        light *= uDusk;
        light += COLD * uCore * uWall * (.10 + uBoxA.w * 2.4) / (1. + base * base * .55) * (.45 + .55 * n.y) * .8;
        light += emberLight(p, n) * 7.;
        vec3 v = normalize(cameraPosition - p);
        vec3 col = albedo * light;
        col += pow(max(dot(n, normalize(v + uSun)), 0.), 22.) * shade * vec3(.55, .60, .75) * uDusk * (.3 + b.b) * .5;
        float spark = step(.994, fract(sin(dot(floor(p.xz * 46.), vec2(12.99, 78.23))) * 43758.5)) * close * shade;
        col += spark * pow(max(dot(n, normalize(v + uSun)), 0.), 3.) * 1.2;
        gl_FragColor = vec4(air(col, p), 1.);
      }`,
  }))
  mesh.frustumCulled = false
  return mesh
}

/* The air behind everything. */
export function createSky(shared) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...shared, uBack: { value: new THREE.Matrix4() } }, depthTest: false, depthWrite: false,
    vertexShader: 'uniform mat4 uBack; varying vec3 vD; void main() { vec4 p = uBack * vec4(position.xy, 1., 1.); vD = p.xyz / p.w - cameraPosition; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: AIR + 'varying vec3 vD; void main() { gl_FragColor = vec4(sky(normalize(vD)), 1.); }',
  }))
  mesh.frustumCulled = false; mesh.renderOrder = -10
  mesh.onBeforeRender = (r, s, camera) => mesh.material.uniforms.uBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
  return mesh
}

/* Falling snow that follows the camera and wraps around, so there is always some nearby. */
export function createFlakes(shared, count) {
  const p = new Float32Array(count * 3).map(() => Math.random()), g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p, 3))
  const uniforms = { ...shared, uPx: { value: 1 }, uWind: { value: new THREE.Vector2() } }
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uPx; uniform vec2 uWind; varying float vA;
      void main() {
        vec3 box = vec3(26., 15., 26.), s = position * box;
        float k = .5 + fract(position.x * 71.) ;
        s += vec3(uTime * .55 * k + sin(uTime * .5 + position.z * 40.) * .4, -uTime * .42 * k, uTime * .2);
        s.xy += uWind * k;
        vec3 q = mod(s - cameraPosition, box) - box * .5 + cameraPosition;
        vec4 e = viewMatrix * vec4(q, 1.);
        gl_Position = projectionMatrix * e;
        gl_PointSize = uPx * min(26. * k / max(-e.z, .6), 9.);
        vA = smoothstep(13., 6., -e.z) * smoothstep(.5, 2.5, -e.z) * (.25 + .5 * fract(position.y * 37.));
      }`,
    fragmentShader: 'varying float vA; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.72, .78, .95) * vA * smoothstep(.5, .1, d), 1.); }',
  }))
  mesh.frustumCulled = false
  return mesh
}

/* While the page opens: a net of thin lines over the snow, as if the place were being measured first. */
export function createNet() {
  const p = [], at = (i, j) => { const h = (k) => { const s = Math.sin(i * 91.7 + j * 47.3 + k * 13.1) * 43758.5; return s - Math.floor(s) }; return [(i + h(1)) * 2.6, 0.2 + h(2) * 1.6, (j + h(3)) * 2.6] }
  for (let i = -13; i < 13; i++) for (let j = -13; j < 13; j++) for (const [a, b] of [[1, 0], [0, 1], [1, 1]]) if (Math.sin(i * 12.9 + j * 78.2 + a * 3 + b * 7) > 0.05) p.push(...at(i, j), ...at(i + a, j + b))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(1.3, 1.35, 1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
}

/* Words far away in the haze, out of focus. */
export function createGhosts(places) {
  const lines = ['Web design', 'St. George, Utah', 'MNGM', 'Built by hand', 'Real-time', '37.09 N 113.58 W', 'Motion', 'Studio'], c = document.createElement('canvas'); c.width = 96; c.height = 96
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 96, 96); x.fillStyle = '#fff'; x.font = '600 8px "Geist Mono", monospace'; x.textBaseline = 'middle'
  lines.forEach((l, i) => x.fillText(l, 3, i * 12 + 6, 90)) // drawn tiny and shown large, which blurs it
  const map = new THREE.CanvasTexture(c), group = new THREE.Group()
  places.forEach(([a, b, z, size, turn = 0], i) => {
    const g = new THREE.PlaneGeometry(size, size / 8), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i % 8 + 1 - uv.getY(k)) / 8)
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.085, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(a, b, z); m.rotation.y = turn; m.renderOrder = -5; group.add(m)
  })
  return group
}
