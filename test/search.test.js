import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8'), page = read('index.html')

test('search engines may list the site, and nothing on it still calls it a preview', () => {
  assert.doesNotMatch(page, /noindex|(this|design|is a) (is a )?preview/i)
  assert.doesNotMatch(read('public/robots.txt'), /Disallow: \//)
})
test('the questions given to search engines match the ones on the page', () => {
  const graph = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])['@graph']
  const told = graph.find((n) => n['@type'] === 'FAQPage').mainEntity.map((q) => [q.name, q.acceptedAnswer.text])
  assert.deepEqual(told, [...page.matchAll(/<summary>(.*?)<\/summary><p>(.*?)<\/p>/g)].map((m) => [m[1], m[2]]))
})
test('old addresses lead to parts of the page that exist', () => {
  for (const { destination } of JSON.parse(read('vercel.json')).redirects) if (destination.includes('#')) assert.ok(page.includes(`id="${destination.split('#')[1]}"`), destination)
})
test('the monthly page and the home page give the same prices', () => {
  const monthly = read('monthly.html')
  for (const price of ['$149', '$299', '$2,087']) assert.ok(monthly.includes(price) && page.includes(price), price)
  for (const path of ['terms', 'monthly']) assert.ok(page.includes(`href="/${path}"`) && read('public/sitemap.xml').includes(`/${path}<`), path)
})
