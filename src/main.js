import { startForm } from './form.js'
import { setSound, play } from './sound.js'

const $ = (s, from = document) => from.querySelector(s), $$ = (s, from = document) => [...from.querySelectorAll(s)]
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('still')
root.dataset.act = 'top'
const say = (text) => { $('#say').textContent = text }
startForm($('#form'), $('#done'), $('#again'))
$$('[data-plan]').forEach((a) => a.addEventListener('click', () => { $('#form').elements.plan.value = a.dataset.plan }))
$$('#menu a').forEach((a) => a.addEventListener('click', () => $('#menu').hidePopover()))

/* The page above works on its own. Everything below adds the 3D world when the device can draw it. */
async function enter() {
  if (new URLSearchParams(location.search).has('plain')) return
  const test = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!test?.getExtension('EXT_color_buffer_float') && !test?.getExtension('EXT_color_buffer_half_float')) return
  test.getExtension('WEBGL_lose_context')?.loseContext()
  const { createWorld } = await import('./world.js')
  await Promise.race([document.fonts.load('800 40px "Mona Sans"'), new Promise((r) => setTimeout(r, 1500))])

  const pieces = $$('.piece'), layers = $$('.layers li'), canvas = $('#world'), opened = pieces.map(() => false)
  const hero = $('.hero .hold'), texts = pieces.map((p) => $('.piece-in', p)), stack = $('.gates .hold'), shelf = $('.prices .hold'), plans = $$('.plan'), picks = $$('.picks button'), faders = $$('[data-fade]')
  root.classList.add('live')
  let world, m = null, lit = -1, near = -1, shown = -1, told = 0
  try {
    world = createWorld(canvas, {
      still, phone: matchMedia('(pointer: coarse)').matches || innerWidth < 700, services: pieces.length, steps: layers.length,
      on: { pick: toggle, sound: play, frame: follow, marks: number, act: (name) => { root.dataset.act = name } },
    })
  } catch (problem) { console.warn('3D is not available here:', problem); root.classList.remove('live'); return }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); world.pause(true); root.classList.remove('live') })

  function toggle(i) {
    const open = !opened[i]
    pieces.forEach((p, j) => { opened[j] = j === i && open; const b = $('.crack', p); b.textContent = opened[j] ? 'Freeze it again' : 'Crack it open'; b.setAttribute('aria-pressed', opened[j]) })
    world.crack(i, open); say(open ? 'The ice is open.' : 'Frozen again.')
  }
  pieces.forEach((p, i) => $('.crack', p).addEventListener('click', () => toggle(i)))
  $('#burst').addEventListener('click', () => world.burst())
  const glide = (y) => scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' })
  layers.forEach((l, i) => $('button', l).addEventListener('click', () => glide(m.gates[i])))
  picks.forEach((b, i) => b.addEventListener('click', () => glide(m.prices[i])))

  /* Where each part of the page sits. The camera path is drawn through these places. */
  function measure() {
    const top = (el) => el.getBoundingClientRect().top + scrollY, gates = $('.gates'), each = gates.offsetHeight / layers.length, sell = $('.prices').offsetHeight / plans.length
    m = { vh: innerHeight, hero: $('.hero').offsetHeight, ice: pieces.map(top), prices: plans.map((_, i) => top($('.prices')) + i * sell), sell, ask: top($('#questions')), gates: layers.map((_, i) => top(gates) + i * each), land: Math.min(top($('.contact')), root.scrollHeight - innerHeight) }
    m.each = pieces[0].offsetHeight; m.layer = each
    world.measure(m); world.scroll(scrollY)
  }
  addEventListener('scroll', () => world.scroll(scrollY), { passive: true })
  new ResizeObserver(measure).observe(document.body); addEventListener('resize', measure); measure()
  // the page just grew around the 3D, so an address like /#contact has to find its place again
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })

  /* The words are carried by the same glide as the camera, so the two never come apart. */
  const soft = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
  function show(el, amount, shift) {
    if (el.amount === amount && el.shift === shift) return
    el.amount = amount; el.shift = shift
    el.style.opacity = amount; el.style.transform = `translateY(${shift.toFixed(1)}px)`; el.classList.toggle('away', amount < 0.35)
  }
  function follow(now, act, front, step) {
    show(hero, 1 - soft(0.16, 0.34, now / m.hero), 0)
    texts.forEach((el, i) => { const d = (now - m.ice[i]) / m.each; show(el, 1 - soft(0.16, 0.34, Math.abs(d)), Math.max(Math.min(-d, 0.5), -0.5) * 260) })
    const d = now < m.gates[0] ? (m.gates[0] - now) / m.each : now > m.gates.at(-1) ? (now - m.gates.at(-1)) / m.vh : 0
    show(stack, 1 - soft(0.24, 0.46, d), 0)
    if (act === 'ice' && performance.now() - told > 90) { told = performance.now(); const [a, v] = world.turned(front), [x, y] = $$('.read b', pieces[front]); x.textContent = a.toFixed(2) + '°'; y.textContent = (v < 0 ? '-' : '+') + Math.abs(v).toFixed(2) }
    if (step !== lit) { if (lit >= 0 && act === 'gates') play('tick'); lit = step; decode($('.name', layers[step])); layers.forEach((l, k) => { l.classList.toggle('on', k === step); $('button', l).setAttribute('aria-pressed', k === step) }) }
    const p = Math.min(Math.max(Math.round((now - m.prices[0]) / m.sell), 0), plans.length - 1), off = now < m.prices[0] ? (m.prices[0] - now) / m.vh : now > m.prices.at(-1) ? (now - m.prices.at(-1)) / m.sell : 0
    show(shelf, 1 - soft(0.22, 0.44, off), 0)
    if (p !== shown) { if (shown >= 0 && act === 'prices') play('tick'); shown = p; decode($('h3', plans[p])); decode($('.price', plans[p])); plans.forEach((el, k) => { el.classList.toggle('on', k === p); picks[k].setAttribute('aria-pressed', k === p) }) }
    if (act === 'ice' && front !== near) { near = front; decode($('.title span', pieces[front])) }
    for (const el of faders) { const b = el.getBoundingClientRect(); if (b.bottom > -200 && b.top < innerHeight + 200) el.style.opacity = soft(innerHeight * 1.0, innerHeight * 0.78, b.top) * soft(innerHeight * 0.02, innerHeight * 0.16, b.bottom) }
    const here = act === 'ice' ? '#services' : act === 'gates' ? '#process' : act === 'hall' || act === 'prices' ? '#pricing' : act === 'read' ? '#questions' : ''
    for (const a of $$('.nav a')) if ((a.hash === here) !== a.hasAttribute('aria-current')) a.toggleAttribute('aria-current')
  }
  /* Tabbing into words that are not on screen brings the camera to them. */
  texts.forEach((el, i) => el.addEventListener('focusin', () => { if (el.classList.contains('away')) glide(m.ice[i]) }))
  stack.addEventListener('focusin', (e) => { const i = layers.findIndex((l) => l.contains(e.target)); if (stack.classList.contains('away')) glide(m.gates[Math.max(i, 0)]) })
  shelf.addEventListener('focusin', () => { if (shelf.classList.contains('away')) glide(m.prices[Math.max(shown, 0)]) })
  hero.addEventListener('focusin', () => { if (hero.classList.contains('away')) glide(0) })

  /* The distance on each line between blocks. */
  const tags = $('#marks'), numbers = []
  function number(list, fade) {
    list.forEach((l, i) => {
      const el = numbers[i] ??= tags.appendChild(document.createElement('span'))
      if (el.on !== l.on) { el.on = l.on; el.style.visibility = l.on ? 'visible' : 'hidden' }
      if (!l.on) return
      if (el.text !== l.text) el.textContent = el.text = l.text
      el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px) translate(-50%, -50%)`
    })
    tags.style.opacity = fade
  }

  /* What the balls spell on the way down: the prices, a question mark, and in the end the visitor's own name. */
  let wait = 0; const business = $('#form').elements.business
  const spelled = ['MNGM', ...plans.map((p) => p.dataset.word), '?'], word = () => world.write(spelled.length, business.value.trim().slice(0, 22) || 'Your name')
  spelled.forEach((text, k) => world.write(k, text)); word()
  business.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(word, 160) })

  /* Titles settle out of random letters as the camera reaches them. */
  function decode(el) {
    if (still || !el) return
    const full = el.getAttribute('aria-label') ?? el.textContent, signs = 'abcdefghjkmnopqrsuvxyz0123456789', from = performance.now(), run = el.run = {}
    el.setAttribute('aria-label', full)
    const step = (t) => { if (el.run !== run) return; const k = Math.min(Math.max(t - from, 0) / 750, 1), n = Math.floor(k * full.length); el.textContent = k < 1 ? full.slice(0, n) + [...full.slice(n)].map((c) => (c === ' ' ? ' ' : signs[Math.floor(Math.random() * signs.length)])).join('') : full; if (k < 1) requestAnimationFrame(step) }
    requestAnimationFrame(step)
  }
  decode($('h1'))

  let sound = false
  $('#sound').addEventListener('click', (e) => { sound = !sound; setSound(sound); e.currentTarget.setAttribute('aria-pressed', sound); $('span', e.currentTarget).textContent = sound ? 'on' : 'off' })
  window.world = world
}
enter()
