/* Shader pieces every surface shares, so ice, snow and air sit in the same light. */
export const AIR = /* glsl */ `
uniform sampler2D uTile;   // rg: small bumps, b: soft noise, a: cracks
uniform float uTime;
uniform float uFog;
uniform vec3 uSun;
uniform float uDusk;
uniform float uDeep;       // 0 above the snow, 1 inside the ice

vec3 sky(vec3 d) {
  float h = d.y;
  vec3 c = mix(vec3(.365, .378, .462), vec3(.255, .265, .338), smoothstep(-.02, .55, h));
  c = mix(c, vec3(.300, .311, .388), smoothstep(.0, -.5, h));
  c += vec3(.30, .31, .35) * pow(max(dot(d, uSun), 0.), 5.) * .55 * (1. - uDeep);
  float n = texture2D(uTile, d.xy * .16 + d.z * .05 + uTime * .0016).b * .7 + texture2D(uTile, d.yx * .37 - uTime * .002).b * .3;
  c *= mix(.92 + .16 * n, .82 + .66 * n, uDeep);
  return c * uDusk;
}
vec3 air(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition;
  float d = length(v);
  vec3 r = v / d;
  float n = texture2D(uTile, p.xz * .010 + vec2(uTime * .0035, uTime * .001)).b;
  float n2 = texture2D(uTile, p.xz * .027 - vec2(uTime * .005, 0.)).b;
  float low = exp(-max(p.y + .4, 0.) * .30) * smoothstep(.30, .80, n * .6 + n2 * .4);
  float f = 1. - exp(-(max(d - 9., 0.) * (.0095 + .030 * low)) * uFog);
  return mix(c, sky(normalize(vec3(r.x, mix(max(r.y, 0.) + .05, r.y, uDeep), r.z))), clamp(f, 0., 1.));
}
`

/* The light that comes out of the letters and the coral dot. */
export const GLOW = /* glsl */ `
uniform vec3 uEmber;       // where the dot is
uniform float uEmberPower;
uniform float uCore;       // how brightly the letters burn
uniform vec4 uBoxA;        // letters: centre x, half width, height, how far open
const vec3 COLD = vec3(.62, .78, 1.12);
const vec3 WARM = vec3(1.30, .115, .165);
vec3 emberLight(vec3 p, vec3 n) {
  vec3 l = uEmber - p;
  float d2 = dot(l, l);
  return WARM * uEmberPower * max(dot(n, l) / sqrt(d2) * .7 + .3, 0.) / (1. + d2 * 1.1);
}
`
