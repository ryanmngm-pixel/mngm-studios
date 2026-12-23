import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, sample } from '../src/path.js'

test('the camera makes one move, without a cut, on wide and tall screens', () => {
  for (const [aspect, vh, wide] of [[1.6, 900, 8.7], [0.46, 844, 8.7]]) {
    const hero = vh * 3.3, ice = [0, 1, 2].map((i) => hero + i * vh * 1.25), from = ice.at(-1) + vh * 1.25
    const gates = [0, 1, 2, 3, 4].map((i) => from + i * vh * 0.8), prices = [0, 1, 2, 3].map((i) => gates.at(-1) + vh * (1.9 + i * 1.2)), ask = prices.at(-1) + vh * 1.2, land = ask + vh * 1.5
    const way = plan({ vh, hero, ice, gates, prices, ask, land }, aspect, wide)
    for (let i = 1; i < way.keys.length; i++) assert.ok(way.keys[i].s > way.keys[i - 1].s, 'keys must follow each other down the page')
    let last = sample(way, 0)
    for (let s = 4; s <= land; s += 4) {
      const now = sample(way, s), move = Math.hypot(now.px - last.px, now.py - last.py, now.pz - last.pz)
      assert.ok(Number.isFinite(move) && move < 0.6, `jumps ${move} at ${s}`)
      last = now
    }
  }
})
