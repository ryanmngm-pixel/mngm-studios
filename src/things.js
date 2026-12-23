/* The six things in the ice, one for each service, written as distance formulas.
   what(p) gives how far p is from the thing (x) and how much of it is coral light there (y). */
export const THINGS = /* glsl */ `
uniform int uThing;
float box3(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float bar(vec3 p, vec2 a, vec2 b, float r) { vec2 q = p.xy - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(vec3(q - d * h, p.z)) - r; }
float ring(vec3 p, float a, float b) { return length(vec2(length(p.xy) - a, p.z)) - b; }
vec2 pick(vec2 a, float d, float glow) { return d < a.x ? vec2(d, glow) : a; }
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec2 what(vec3 p) {
  float t = uTime;
  if (uThing == 0) { // web design: a page with its parts laid out
    vec2 r = vec2(box3(p, vec3(.82, .56, .045), .04), 0.);
    r = pick(r, box3(p - vec3(0., .455, .06), vec3(.74, .05, .03), .02), 0.);
    r = pick(r, box3(p - vec3(-.27, .10, .075 + .02 * sin(t)), vec3(.47, .24, .045), .025), 0.);
    r = pick(r, box3(p - vec3(.50, .10, .075 + .02 * sin(t + 1.)), vec3(.24, .24, .045), .025), 0.);
    for (int i = 0; i < 3; i++) r = pick(r, box3(p - vec3(-.50 + float(i) * .50, -.34, .075 + .02 * sin(t + 2. + float(i))), vec3(.235, .13, .045), .025), 0.);
    return pick(r, box3(p - vec3(-.52, -.02, .14), vec3(.13, .045, .025), .025), 1.);
  }
  if (uThing == 1) { // web development: < / >
    float a = min(bar(p, vec2(-.42, .40), vec2(-.80, 0.), .085), bar(p, vec2(-.80, 0.), vec2(-.42, -.40), .085));
    a = min(a, min(bar(p, vec2(.42, .40), vec2(.80, 0.), .085), bar(p, vec2(.80, 0.), vec2(.42, -.40), .085)));
    return pick(vec2(a, 0.), bar(p, vec2(.15, .50), vec2(-.15, -.50), .075), 1.);
  }
  if (uThing == 2) { // motion: rings turning inside rings
    vec3 q = p; q.xz = spin(t * .5) * q.xz; float a = ring(q, .58, .042);
    q.yz = spin(t * .8 + .8) * q.yz; a = min(a, ring(q, .45, .038));
    q.xz = spin(t * 1.1 + .4) * q.xz; a = min(a, ring(q, .32, .034));
    return pick(vec2(a, 0.), length(p) - .15, 1.);
  }
  if (uThing == 3) { // brand: the M and its dot
    vec3 q = p + vec3(.10, 0., 0.); q.x = abs(q.x); float w = max(abs(q.z) - .13, 0.);
    vec3 s = vec3(q.x, q.y, 0.);
    float a = max(abs(q.x - .47) - .10, abs(q.y) - .44);
    vec2 d = vec2(.42, .88) / length(vec2(.42, .88));
    float leg = abs(dot(q.xy - vec2(.42, .44), vec2(d.y, -d.x))) - .095;
    a = min(a, max(leg, abs(q.y) - .44));
    a = length(vec2(max(a + .02, 0.), w)) - .02;
    return pick(vec2(a, 0.), length(p - vec3(.67, -.31, 0.)) - .13, 1.);
  }
  if (uThing == 4) { // maintenance: a gear that keeps turning
    vec3 q = p; q.xy = spin(t * .35) * q.xy; float l = length(q.xy), a = atan(q.y, q.x);
    float k = .7854, b = mod(a + k * .5, k) - k * .5; vec2 u = l * vec2(cos(b), sin(b));
    float g = min(l - .43, max(abs(u.x - .47) - .11, abs(u.y) - .088 + (u.x - .47) * .18));
    g = max(g, .22 - l);
    g = length(vec2(max(g + .02, 0.), max(abs(q.z) - .10, 0.))) - .02;
    return pick(vec2(g * .85, 0.), length(p) - .125, 1.);
  }
  vec3 q = p - vec3(-.13, .12, 0.); // search: a lens that has found something
  float a = min(ring(q, .37, .062), bar(p, vec2(.17, -.18), vec2(.52, -.53), .075));
  return pick(vec2(a, 0.), length(q - vec3(.05 * sin(t * .7), .05 * cos(t * .9), 0.)) - .11, 1.);
}
/* Walk along a ray to the thing. Returns color and how much of the pixel it covers. */
vec4 meet(vec3 o, vec3 d, float far, mat3 turn_, float dusk) {
  float b = dot(o, d), c = dot(o, o) - 1.05; if (b * b - c < 0.) return vec4(0.);
  float s = max(-b - sqrt(b * b - c), 0.), close = 1.; vec2 r = vec2(1.);
  for (int i = 0; i < 40; i++) { r = what(o + d * s); close = min(close, r.x); if (r.x < .0025 || s > far) break; s += r.x * .92; }
  if (s > far && close > .008) return vec4(0.);
  vec3 p = o + d * s; vec2 e = vec2(.004, -.004);
  vec3 n = normalize(e.xyy * what(p + e.xyy).x + e.yyx * what(p + e.yyx).x + e.yxy * what(p + e.yxy).x + e.xxx * what(p + e.xxx).x);
  vec3 w = turn_ * n, v = turn_ * d, h = reflect(v, w);
  vec4 g = texture2D(uTile, p.xy * .31 + p.z * .2);
  vec3 col = vec3(.034, .039, .056) * (.7 + g.b * .6) * (1. + 1.4 * max(w.y, 0.));
  col += vec3(.95, 1.03, 1.25) * (pow(max(dot(h, normalize(vec3(.62, .66, .42))), 0.), 14.) * .30 + max(dot(w, normalize(vec3(.62, .66, .42))), 0.) * .16) * (.4 + .6 * dusk);
  col += vec3(.45, .52, .70) * pow(1. - max(dot(-v, w), 0.), 2.5) * 1.15;
  if (uThing == 0) col += vec3(.17, .19, .25) * smoothstep(.055, .10, p.z) * (.6 + .4 * w.z);
  col += vec3(1.3, .115, .165) * .022 / (.12 + abs(r.y - 1.) * dot(p, p));
  if (r.y > .5) col = vec3(1.55, .16, .22) * (.75 + .5 * max(dot(-v, w), 0.) + .4 * g.b);
  return vec4(col, 1. - smoothstep(.002, .009, close));
}
`
