import * as THREE from 'three'
import { paint, screenVertex as vertexShader } from './bake.js'

/* Everything that happens to the picture after it is drawn: glow, fog between places, color, grain. */
export function createLens(renderer, tile) {
  const half = { type: THREE.HalfFloatType, depthBuffer: false }
  let frame = null, mips = []
  const make = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: 'varying vec2 v;' + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra })
  const down = make(/* glsl */ `uniform sampler2D uFrom; uniform vec2 uStep; uniform float uFirst;
    void main() {
      vec4 a = texture2D(uFrom, v + uStep * vec2(-1., -1.)), b = texture2D(uFrom, v + uStep * vec2(1., -1.)), c = texture2D(uFrom, v + uStep * vec2(-1., 1.)), d = texture2D(uFrom, v + uStep);
      vec3 s = (a + b + c + d).rgb * .25;
      if (uFirst > .5) { s = min(s, vec3(9.)); float l = max(s.r, max(s.g, s.b)); s *= smoothstep(.70, 1.7, l); }
      gl_FragColor = vec4(s, 1.); }`, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uFirst: { value: 0 } })
  const up = make(/* glsl */ `uniform sampler2D uFrom; uniform vec2 uStep; uniform float uGain;
    void main() {
      vec3 s = texture2D(uFrom, v).rgb * 4.; vec2 e = uStep;
      s += (texture2D(uFrom, v + vec2(e.x, 0.)) + texture2D(uFrom, v - vec2(e.x, 0.)) + texture2D(uFrom, v + vec2(0., e.y)) + texture2D(uFrom, v - vec2(0., e.y))).rgb * 2.;
      s += (texture2D(uFrom, v + e) + texture2D(uFrom, v - e) + texture2D(uFrom, v + vec2(e.x, -e.y)) + texture2D(uFrom, v + vec2(-e.x, e.y))).rgb;
      gl_FragColor = vec4(s / 16. * uGain, 1.); }`, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uGain: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true })
  const finish = make(/* glsl */ `
    uniform sampler2D uFrame, uBloom, uTile; uniform float uTime, uAspect, uFlood, uBreak, uFlash, uGrid; uniform vec2 uSize;
    vec3 film(vec3 c) { return 1. - exp(-c * 1.26); }
    vec3 prism(float t) { return max(vec3(1.4 - abs(4. * t - .7), 1.4 - abs(4. * t - 2.), 1.4 - abs(4. * t - 3.3)), 0.); }
    float below(float line, float n) { return smoothstep(line + .34, line - .26, v.y + (n - .5) * .5); }
    void main() {
      vec2 c = v - .5, q = vec2(c.x * uAspect, c.y); float far = length(q);
      vec4 fine = texture2D(uTile, q * .55 + uTime * .004), big = texture2D(uTile, q * vec2(.17, .24) - uTime * .006);
      vec2 at = v; vec3 col;
      if (uBreak > .004) { // the picture tears into tiles and smears outwards into its colors
        vec2 cell = floor(q * vec2(34., 52.)) / vec2(34., 52.); vec4 z = texture2D(uTile, cell * .83 + floor(uTime * 5.) * .137);
        float torn = step(1.16 - uBreak * .42, z.b + .30 * smoothstep(.15, .75, far));
        at += torn * (z.rg - .5) * vec2(.26, .10) * uBreak;
        vec4 brush = texture2D(uTile, vec2(atan(q.y, q.x) * .32, far * 2.4)); at += (texture2D(uTile, q * 2.7).rg - .5) * .035 * uBreak + c * (brush.b - .5) * .22 * uBreak;
        float reach = uBreak * .62 * smoothstep(.06, .75, far + (fine.b - .5) * .3); vec3 sum = vec3(0.); col = vec3(0.);
        for (int i = 0; i < 10; i++) { float t = (float(i) + .5) / 10.; vec3 w = prism(t); col += min(texture2D(uFrame, at - c * (t - .35) * reach).rgb, vec3(3.)) * w; sum += w; }
        col /= sum;
      } else { vec2 split = c * dot(c, c) * .009; col = vec3(texture2D(uFrame, v + split).r, texture2D(uFrame, v).g, texture2D(uFrame, v - split).b); }
      col += texture2D(uBloom, at).rgb * .33;
      // fog climbs over everything, and later lifts off the next place
      float fog = below(uFlood * 2.1 - .6, big.b) * (1. - below((uFlood - 1.) * 2.1 - .6, big.b));
      col = mix(col, vec3(.345, .358, .438) * (.86 + .30 * big.b + .07 * fine.b), fog);
      col = mix(col, vec3(.86, .93, 1.12) * (.8 + .4 * big.b), uFlash);
      col = film(col);
      col *= 1. - smoothstep(.45, 1.15, far) * .13;
      col = mix(col, col * col * (3. - 2. * col), .16);
      col = pow(max(col, 0.), vec3(1. / 2.2));
      if (uGrid > .01) { float s = uSize.y / 13.5; vec2 g = abs(fract((gl_FragCoord.xy - uSize * .5) / s) - .5) * s; col += uGrid * .30 * smoothstep(1.5, .4, length(g) * 900. / uSize.y); }
      col += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .034;
      gl_FragColor = vec4(col, 1.); }`, { uFrame: { value: null }, uBloom: { value: null }, uTile: { value: tile }, uTime: { value: 0 }, uAspect: { value: 1 }, uSize: { value: new THREE.Vector2() }, uFlood: { value: 0 }, uBreak: { value: 0 }, uFlash: { value: 0 }, uGrid: { value: 0 } })

  function resize(width, height, samples) {
    frame?.dispose(); mips.forEach((m) => m.dispose())
    frame = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples })
    mips = []; let w = width, h = height
    for (let i = 0; i < 6; i++) { w = Math.max(w >> 1, 2); h = Math.max(h >> 1, 2); mips.push(new THREE.WebGLRenderTarget(w, h, half)) }
    finish.uniforms.uAspect.value = width / height; finish.uniforms.uSize.value.set(width, height)
  }
  function show(scene, camera, time) {
    renderer.setRenderTarget(frame); renderer.clear(); renderer.render(scene, camera)
    renderer.autoClear = false
    let from = frame
    mips.forEach((m, i) => { down.uniforms.uFrom.value = from.texture; down.uniforms.uStep.value.set(0.5 / m.width, 0.5 / m.height); down.uniforms.uFirst.value = i ? 0 : 1; paint(renderer, down, m); from = m })
    for (let i = mips.length - 1; i > 0; i--) { up.uniforms.uFrom.value = mips[i].texture; up.uniforms.uStep.value.set(1 / mips[i].width, 1 / mips[i].height); up.uniforms.uGain.value = 0.85; paint(renderer, up, mips[i - 1]) }
    const u = finish.uniforms
    u.uFrame.value = frame.texture; u.uBloom.value = mips[0].texture; u.uTime.value = time % 1000
    paint(renderer, finish, null)
  }
  return { resize, show, set: finish.uniforms }
}
