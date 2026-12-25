import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check } from '../src/form.js'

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
