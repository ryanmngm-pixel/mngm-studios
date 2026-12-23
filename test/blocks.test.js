import test from 'node:test'
import assert from 'node:assert/strict'
import { letters } from '../src/letters.js'
import { carve } from '../src/monument.js'

test('the logo becomes four letters, M N G M, left to right', () => {
  const all = letters()
  assert.equal(all.length, 4)
  assert.deepEqual(all.map((l) => l.x), [...all.map((l) => l.x)].sort((a, b) => a - b))
  assert.ok(all.every((l) => l.blocks.length > 10))
})

test('every block is one closed skin, as tall as its course', () => {
  letters().forEach((letter, l) => letter.blocks.forEach((b, i) => {
    const g = carve(b, i + 1), index = g.index.array, edges = new Map()
    for (let k = 0; k < index.length; k += 3) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) { const key = [index[k + p], index[k + q]].sort((x, y) => x - y).join(); edges.set(key, (edges.get(key) ?? 0) + 1) }
    assert.ok([...edges.values()].every((n) => n === 2), `letter ${l} block ${i} has a hole`)
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    if (l !== 2) assert.ok(b.high > 0.66, `letter ${l} block ${i} leaves a gap`)
  }))
})
