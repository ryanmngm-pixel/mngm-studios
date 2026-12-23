import * as THREE from 'three'
/* The whole page is one camera move. Each key says where the camera is at a scroll position;
   a smooth curve runs through all of them, so nothing ever cuts or stops dead. */
export const ICE = { y: -14, z: -26, gap: 5.7 }
const TAN = Math.tan(Math.PI / 180 * 16), NUMBERS = ['px', 'py', 'pz', 'lx', 'ly', 'lz', 'fog', 'deep', 'face']

/* The rings hang below the last crystal, one behind the other; the stage lies beyond them. */
export function places(ice, gates) {
  const y = ICE.y - (ice - 1) * ICE.gap - 6.2, rings = Array.from({ length: gates }, (_, i) => new THREE.Vector3(0, y, ICE.z - 3 - i * 10))
  return { rings, hall: new THREE.Vector3(0, y - 8.2, rings.at(-1).z - 21) }
}
export function plan(m, aspect, wide) {
  const tall = aspect < 0.85, room = (w) => w / (2 * TAN * aspect), keys = [], H = m.hero, { rings, hall } = places(m.ice.length, m.gates.length)
  const key = (s, p, l, fog, deep, hold = 1, face = 0) => keys.push({ s, face, px: p[0], py: p[1], pz: p[2], lx: l[0], ly: l[1], lz: l[2], fog, deep, hold })
  // circling in on the letters while the fog climbs
  const from = Math.max(22.4, room(wide * 1.14)), yaw = tall ? -0.24 : -0.50, spot = (a, k, y) => [Math.sin(a) * from * k, y, Math.cos(a) * from * k]
  const aim = tall ? 3.3 - from * 0.055 : 3.0
  key(0, spot(yaw, 1, tall ? 6.2 : 5.4), [0.25, aim, 0], 1, 0)
  key(H * 0.34, spot(yaw * 0.62, 0.88, 4.6), [0.25, aim, 0], 1.1, 0)
  key(H * 0.60, spot(yaw * 0.2, 0.74, 3.2), [0.1, aim - 0.6, 0], 1.6, 0.1, 0.4)
  // down past the crystals, circling a little each time
  const back = Math.max(9.1, room(2.75)), low = tall ? back * 0.045 : 0
  key(H * 0.76, [0, ICE.y + 8.4, ICE.z + back], [0, ICE.y + 7.6, ICE.z], 1, 1)
  m.ice.forEach((s, i) => { const y = ICE.y - i * ICE.gap - low, a = (i % 2 ? 1 : -1) * 0.16; key(s, [Math.sin(a) * back, y + 0.2, ICE.z + Math.cos(a) * back], [0, y, ICE.z], 1, 1, 0.12) })
  // straight on through the rings
  m.gates.forEach((s, i) => { const r = rings[i]; key(s, [0, r.y, r.z + 9.4], [0, r.y - (tall ? 0.25 : 0), r.z - 10], 1, 1, 0.5) })
  // out over the stage, looking down on it, then a slow landing in front of it
  const last = m.gates.at(-1), gap = m.gates.at(-1) - m.gates.at(-2), out = last + gap
  key(out, [0, hall.y + 9.0, hall.z + 11.5], [0, hall.y + 3.4, hall.z], 0.8, 1, 0.7)
  // once around the stage, a quarter turn for every price; the word keeps facing us (`face`)
  const round = (s, turn, far, high, off, low, hold) => { const S = Math.sin(turn), C = Math.cos(turn); key(s, [S * far + C * off, hall.y + high, hall.z + C * far - S * off], [C * off, hall.y + low, hall.z - S * off], 0.7, 1, hold, turn) }
  m.prices.forEach((s, i) => round(s, i * Math.PI / 2, tall ? 18 : 14.4, tall ? 3.6 : [4.6, 3.0, 6.4, 3.4][i % 4], tall ? 0 : 0.7, tall ? 0.35 : 1.95, tall ? 1 : 0.55))
  round(m.ask, Math.PI * 2, tall ? 18 : 13.4, tall ? 4.2 : 5.4, tall ? 0 : -2.6, tall ? 0.6 : 2.5, 0.4)
  round(m.land, Math.PI * 2, tall ? 18 : 14.6, tall ? 3.0 : 3.1, tall ? 0 : -2.9, tall ? 0.5 : 2.55, 0)
  // the slope at each key, gentler where the camera should rest
  keys.forEach((k, i) => {
    const a = keys[i - 1], b = keys[i + 1]
    for (const n of NUMBERS) k['d' + n] = !a || !b ? 0 : k.hold * ((k[n] - a[n]) / (k.s - a.s) * (b.s - k.s) + (b[n] - k[n]) / (b.s - k.s) * (k.s - a.s)) / (b.s - a.s)
  })
  return { keys, out }
}
export function sample({ keys }, s, out = {}) {
  s = Math.min(Math.max(s, keys[0].s), keys.at(-1).s)
  let i = 0; while (i < keys.length - 2 && keys[i + 1].s < s) i++
  const a = keys[i], b = keys[i + 1], w = b.s - a.s, t = (s - a.s) / w, u = 1 - t
  for (const n of NUMBERS) out[n] = u * u * (1 + 2 * t) * a[n] + t * u * u * w * a['d' + n] + t * t * (3 - 2 * t) * b[n] - t * t * u * w * b['d' + n]
  for (const n of ['fog', 'deep']) out[n] = Math.max(out[n], 0)
  return out
}
