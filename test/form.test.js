import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from '../src/form.js'
import { crystal, shatter, solid } from '../src/solid.js'

test('the form asks for a name, an email address and a message', () => {
  assert.deepEqual(Object.keys(check({ name: ' ', email: '', message: '' })), ['name', 'email', 'message'])
  assert.ok(check({ name: 'A', email: 'a@b', message: 'x' }).email)
  assert.deepEqual(check({ name: 'A', email: 'a@b.co', message: 'x' }), {})
})
test('every link inside the page leads somewhere, and no text went missing', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  for (const [, id] of page.matchAll(/href="#([\w-]+)"/g)) assert.ok(page.includes(`id="${id}"`), id)
  assert.doesNotMatch(page, /undefined|NaN|None/)
})
test('each thing fits inside its ice, and the ice breaks into real pieces', () => {
  for (const seed of [3, 1, 4].map((i) => 11 + i * 17)) {
    const cuts = crystal(seed)
    assert.ok(solid(cuts).geometry.attributes.position.count > 60)
    for (const x of [-0.72, 0.72]) for (const y of [-0.5, 0.5]) for (const c of cuts) assert.ok(c.x * x + c.y * y + c.z * 0.03 < c.w, `thing ${seed} pokes out`)
    const pieces = shatter(cuts, 10, seed + 5)
    assert.ok(pieces.filter((p) => p.geometry.attributes.position.count > 11).length >= 8)
    assert.ok(pieces.every((p) => p.cuts.length <= 34))
  }
})
