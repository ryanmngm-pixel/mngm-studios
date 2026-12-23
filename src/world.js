import * as THREE from 'three'
import { bake } from './bake.js'
import { createField, createSky, createFlakes, createNet, createGhosts } from './field.js'
import { createMonument } from './monument.js'
import { createCrystal } from './ice.js'
import { createGates, createHall, emberOf } from './stone.js'
import { createDrift } from './drift.js'
import { createLens } from './lens.js'
import { createThreads } from './threads.js'
import { dice } from './solid.js'
import { ICE, places, plan, sample } from './path.js'

/* Sharpness steps. The page starts in the middle and moves by itself to what the machine can hold. */
const LEVELS = [2, 1.5, 1.25, 1, 0.8, 0.62]
// what is frozen in the ice: the letter M, a piece of code, a gear
const THINGS = [3, 1, 4]
const REST = 4.65 // where the ring of light hangs when it is done
const SUN = new THREE.Vector3(0.50, 0.34, -0.80).normalize()
const ease = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
const run = (a, b, x) => Math.min(Math.max((x - a) / (b - a), 0), 1)

export function createWorld(canvas, { still, phone, services, steps, on }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false })
  renderer.autoClear = false
  const baked = bake(renderer, SUN, phone)
  const shared = {
    uTile: { value: baked.tile }, uHigh: { value: baked.high }, uShade: { value: baked.shade }, uMask: { value: null }, uGone: { value: 0 },
    uTime: { value: 0 }, uFog: { value: 1 }, uSun: { value: SUN }, uDusk: { value: 1 }, uDeep: { value: 0 },
    uEmber: { value: new THREE.Vector3() }, uEmberPower: { value: 1 }, uCore: { value: 1 }, uBoxA: { value: new THREE.Vector4(0, 7, 3, 0) }, uWall: { value: 1 }, uShadow: { value: 1 },
  }
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 420), lens = createLens(renderer, baked.tile)

  // everything lives in one place, so the camera can travel from the first word to the last without a cut
  const scene = new THREE.Scene(), monument = createMonument(shared), field = createField(shared, phone), drift = createDrift(shared, phone ? 9000 : 20000), spots = places(services, steps)
  const crystals = Array.from({ length: services }, (_, i) => {
    const c = createCrystal(shared, 11 + THINGS[i] * 17, THINGS[i]), r = dice(5 + i); c.group.position.set(0, ICE.y - i * ICE.gap, ICE.z); scene.add(c.group)
    // points around the ice, for the measuring lines
    const nodes = Array.from({ length: 6 }, (_, k) => ({ a: k * 1.05 + r(), far: 1.25 + r() * 0.75, up: (r() - 0.5) * 3.2, at: new THREE.Vector3(), side: 1, rand: new THREE.Vector3(r() - 0.5, 0, 0) }))
    return { ...c, nodes, spin: 0, turn: 0, open: false }
  })
  const narrow = innerWidth / innerHeight < 0.85, gates = createGates(shared, spots.rings, narrow), hall = createHall(shared, spots.hall)
  const random = dice(3), ghosts = createGhosts(Array.from({ length: 22 }, (_, i) => i < 12 ? [(i % 2 ? 1 : -1) * (2.5 + random() * 7), ICE.y + 5 - i * 1.95, ICE.z - 5 - random() * 9, 5 + random() * 6] : [Math.sin(i * 0.628) * 15, spots.hall.y + 2.5 + random() * 6, spots.hall.z + Math.cos(i * 0.628) * 15, 7 + random() * 5, i * 0.628 + Math.PI]))
  const flakes = createFlakes(shared, phone ? 500 : 1100), threads = createThreads(), net = createNet(), ember = emberOf(monument)
  scene.add(createSky(shared), ghosts, field, net, monument.group, ...gates.map((g) => g.group), hall.group, ember, drift.mesh, flakes, threads.lines, threads.marks)

  let width = 1, height = 1, tall = false, level = phone ? 2 : 1, resized = true
  let marks = null, way = null, goal = 0, now = -1, act = 'top', front = 0, step = 0
  const hand = { x: 0, y: 0, here: false, down: false, moved: 0, lx: 0, ly: 0 }
  const ray = new THREE.Raycaster(), spot = new THREE.Vector2(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.05), paper = new THREE.Plane(new THREE.Vector3(0, 0, 1), -spots.hall.z)
  let flare = 0, intro = still ? 1 : 0, clock = 0, hold = null

  function fit() {
    width = innerWidth; height = innerHeight; tall = width / height < 0.85
    const ratio = Math.min(devicePixelRatio, LEVELS[level])
    renderer.setPixelRatio(ratio); renderer.setSize(width, height, false)
    lens.resize(Math.round(width * ratio), Math.round(height * ratio), ratio >= 2 ? 0 : 4)
    camera.aspect = width / height; camera.updateProjectionMatrix()
    monument.arrange(tall); gates.forEach((g) => g.group.scale.setScalar(tall ? 0.52 : 1))
    drift.uniforms.uPx.value = height * ratio / (2 * Math.tan(THREE.MathUtils.degToRad(16))); flakes.material.uniforms.uPx.value = ratio
    const room = tall ? 13.6 * camera.aspect * 2 * Math.tan(THREE.MathUtils.degToRad(16)) : 6.2; drift.fit(room); hall.ring.scale.setScalar((room / 2 + 0.5) / 2.7)
    if (marks) way = plan(marks, camera.aspect, monument.size.width)
    resized = false
  }
  addEventListener('resize', () => { resized = true; wake() })

  const pose = {}, sway = new THREE.Vector2(), look = new THREE.Vector3(), right = new THREE.Vector3()
  function place(dt) {
    const k = still ? 1 : 1 - Math.exp(-dt * 2.6)
    sway.x += ((hand.here ? hand.x : 0) - sway.x) * k; sway.y += ((hand.here ? hand.y : 0) - sway.y) * k
    sample(way, now, pose)
    camera.position.set(pose.px, pose.py, pose.pz); look.set(pose.lx, pose.ly, pose.lz)
    // the hand leans the camera around whatever it is looking at; the opening comes down from straight above
    const far = camera.position.distanceTo(look), start = 1 - ease(0, 1, intro), lean = act === 'gates' ? 0.03 : 0.085
    right.subVectors(look, camera.position).cross(camera.up).normalize()
    camera.position.addScaledVector(right, (sway.x * lean + start * 0.35) * Math.min(far, 24)).y += -sway.y * 0.03 * far + start * far * 0.95
    camera.lookAt(look); camera.updateMatrixWorld()
  }
  function point(plane) { spot.set(hand.x, -hand.y); ray.setFromCamera(spot, camera); return ray.ray.intersectPlane(plane, tmp) }
  const nearest = (list) => list.reduce((best, s, i) => (Math.abs(s - now) < Math.abs(list[best] - now) ? i : best), 0)

  function draw(dt) {
    if (resized) fit()
    if (!way) return
    clock += dt; shared.uTime.value = clock
    if (!still) intro = Math.min(intro + dt / 3.4, 1)
    // the page glides after the scroll wheel instead of jumping with it
    now = now < 0 || still ? goal : now + (goal - now) * (1 - Math.exp(-dt * 4.6))
    if (Math.abs(goal - now) < 0.3) now = goal; else awake = performance.now()
    place(dt)

    const H = marks.hero, before = act, dive = now / H, last = marks.gates.at(-1)
    act = dive < 0.62 ? 'top' : now < (marks.ice.at(-1) + marks.gates[0]) / 2 ? 'ice' : now < last + (way.out - last) * 0.5 ? 'gates' : now < marks.prices[0] - marks.sell / 2 ? 'hall' : now < marks.prices.at(-1) + marks.sell / 2 ? 'prices' : now < marks.land - marks.vh * 0.5 ? 'read' : 'contact'
    front = nearest(marks.ice); step = nearest(marks.gates)
    if (act !== before) on.act?.(act)
    let cursor = '', lit = null
    flare += ((hold === 'dot' ? 1.6 : 0) - flare) * (1 - Math.exp(-dt * 4))
    shared.uEmberPower.value = (still ? 0.9 : 0.85 + Math.sin(clock * 1.3) * 0.09) + flare
    shared.uFog.value = pose.fog + (1 - ease(0.1, 1, intro)) * 3; shared.uDeep.value = Math.min(pose.deep, 1)

    // ---- the letters in the snow ----
    const above = camera.position.y > -5 && dive < 0.8
    monument.group.visible = field.visible = above; net.visible = intro < 1
    net.material.opacity = 0.55 * (1 - ease(0.35, 0.85, intro)); net.position.y = -0.4
    if (above) {
      shared.uWall.value = 1; shared.uShadow.value = 1
      shared.uCore.value = 0.56 - ease(0.12, 0.42, dive) * 0.34 + (1 - ease(0, 1, intro)) * 0.9
      shared.uEmber.value.copy(monument.dot.position)
      const h = act === 'top' && hand.here && !hold ? point(wall) : null, touch = h && h.y > -0.6 && h.y < monument.size.height + 1 && Math.abs(h.x) < monument.size.width / 2 + 1.4 ? h.clone() : null
      const hot = act === 'top' && hand.here && near(monument.dot.position, 0.85)
      // with no hand on it, a slow breath of light walks over the blocks by itself
      const walk = still ? null : tmp2.set(Math.sin(clock * 0.33) * monument.size.width * 0.34, monument.size.height * (0.5 + 0.26 * Math.sin(clock * 0.71)), 0)
      const at = touch && !hot ? touch : hand.here && touch ? null : walk
      monument.step(dt, at, Math.max(ease(0.04, 0.26, dive) * (1 - ease(0.30, 0.5, dive)) * 0.26, (1 - ease(0.1, 0.95, intro)) * 1.5, hold === 'dot' ? 0.6 : 0), clock, camera.position)
      if (dive < 0.62) lit = { points: monument.blocks, at: at ?? tmp2.set(0, monument.size.height * 0.5, 0), fade: (1 - ease(0.36, 0.5, dive)) * ease(0.6, 1, intro), size: 0.075, reach: 17, most: 6 }
      if (hot) cursor = 'pointer'; else if (touch) cursor = 'crosshair'
    }

    // ---- the ice ----
    crystals.forEach((c, i) => {
      const off = (camera.position.y - c.group.position.y) / ICE.gap
      c.group.visible = Math.abs(off) < (tall ? 1.6 : 1.15) && dive > 0.62 && camera.position.z > ICE.z
      if (!c.group.visible) return
      const mine = act === 'ice' && i === front, f = off
      c.spin += -c.turn * (hold === c ? 0 : 5.5) * dt; c.spin *= Math.exp(-dt * 2.4); c.turn += c.spin * dt
      const rest = i % 2 ? 0.30 : -0.30, idle = still ? rest : rest + Math.sin(clock * 0.32 + i * 2) * 0.16
      c.group.rotation.set((still ? 0 : Math.sin(clock * 0.27 + i) * 0.05) + sway.y * 0.12, c.turn + (c.open ? idle * 0.5 : idle) + sway.x * 0.22 + f * 1.5, f * 0.22)
      c.group.updateMatrixWorld(true); c.freeze(dt)
      let clear = c.open ? 1 : mine ? 0.4 : 0
      if (mine && hand.here && !c.open) {
        spot.set(hand.x, -hand.y); ray.setFromCamera(spot, camera)
        const hit = ray.intersectObject(c.whole)[0]
        if (hit) { c.rub(c.group.worldToLocal(tmp.copy(hit.point))); cursor = hold ? 'grabbing' : 'pointer'; clear = 0.7 }
      } else if (mine && c.open && hand.here && near(c.group.position, 1.6)) cursor = hold ? 'grabbing' : 'pointer'
      c.step(dt, c.open ? 1 : 0, clock, clear, still)
      if (!mine) return
      if (c.state.open > 0.05) lit = { points: c.shards.map((s) => ({ at: s.mesh.getWorldPosition(s.spot ??= new THREE.Vector3()), side: 1, rand: s.spin })).filter(({ at }) => at.x < 1.2 && Math.abs(at.y - c.group.position.y) < 2.1), at: c.group.position, fade: Math.min(c.state.open, 1), size: 0.045, reach: 15, most: 6, chain: true }
      else {
        for (const n of c.nodes) { const a = n.a + (still ? 0 : clock * 0.10) + c.turn; const x = Math.cos(a) * n.far, side = ease(0, 0.9, x); n.at.set(x * (1 - side * 0.45), n.up * (1 - side) + Math.abs(n.up) * 0.8 * side + Math.sin(clock * 0.4 + n.a) * 0.10, // clear of the words on the right
           Math.sin(a) * n.far * 0.7 + 0.4).add(c.group.position) }
        lit = { points: c.nodes, at: c.group.position, fade: 1 - ease(0.10, 0.30, Math.abs(now - marks.ice[i]) / marks.each), size: 0.040, reach: 8, most: 6, chain: true }
      }
    })

    // ---- the rings, with the red light flying ahead through them ----
    const inRings = camera.position.y < spots.rings[0].y + 9 && camera.position.y > spots.hall.y + 7.6
    let through = 9
    gates.forEach((g, i) => {
      const away = camera.position.z - spots.rings[i].z
      g.group.visible = inRings && away > -1.2 && away < 44
      if (g.group.visible) { g.step(away, clock, still); through = Math.min(through, Math.abs(away)) }
    })
    ember.visible = !above && dive > 0.9 && camera.position.y < spots.rings[0].y + 9
    const down = ease(last, way.out, now)
    if (ember.visible) {
      const rest = tmp.set(tall ? 1.35 : 1.45, spots.hall.y + 0.83, spots.hall.z + 0.95)
      ember.position.set(Math.sin(clock * 0.7) * 0.22, spots.rings[0].y + Math.cos(clock * 0.9) * 0.18, Math.min(camera.position.z, spots.rings[0].z + 9.4) - 25).lerp(rest, down)
      ember.scale.setScalar(0.9 - 0.42 * down); shared.uEmber.value.copy(ember.position)
    }

    // ---- the stage ----
    hall.group.visible = drift.mesh.visible = now > last + (way.out - last) * 0.25
    hall.ring.visible = camera.position.y < spots.hall.y + 8.6
    if (drift.mesh.visible) {
      // the words follow each other down the page; between two of them the ring of light passes once, down, then up, then down
      const stops = [way.out, ...marks.prices, marks.ask, marks.land]
      let k = 0; while (k < stops.length - 1 && stops[k + 1] <= now) k++
      const u = k < stops.length - 1 ? run(0.22, 0.78, (now - stops[k]) / (stops[k + 1] - stops[k])) : 0, falls = k % 2 === 0, REACH = tall ? 1.3 : 1.95 // how far the ring travels past a word
      const above = k === 0 ? REST : REACH, line = falls ? above + (-REACH - above) * u : -REACH + ((k === stops.length - 2 ? REST : REACH) + REACH) * u
      const at = drift.uniforms.uPlace.value.set(spots.hall.x, spots.hall.y + 2.75, spots.hall.z, 1), f = pose.face
      drift.uniforms.uFace.value = f; hall.ring.position.y = 2.75 + line; drift.uniforms.uRing.value = at.y + line
      paper.normal.set(Math.sin(f), 0, Math.cos(f)); paper.constant = -(paper.normal.x * at.x + paper.normal.z * at.z)
      let h = hand.here ? point(paper) : null
      if (h) { h.sub(tmp2.set(at.x, at.y, at.z)); h.x = h.x * Math.cos(f) - h.z * Math.sin(f); if (Math.abs(h.x) > 5 || Math.abs(h.y) > 2.8) h = null }
      drift.step(dt, h, clock, still, k, line, falls)
      if (h && act !== 'read') cursor = 'grab'
    }

    threads.step(dt, lit, still)
    on.marks?.(threads.read(camera, width, height), threads.fade)
    flakes.visible = !still
    if (canvas.style.cursor !== cursor) canvas.style.cursor = cursor

    // ---- the lens ----
    const u = lens.set, flood = dive < 0.68 ? run(0.34, 0.60, dive) : 1 + run(0.76, 1.02, dive)
    const bright = Math.exp(-((((now - last) / (way.out - last) - 0.40) / 0.15) ** 2))
    u.uFlood.value = flood >= 2 ? 0 : flood
    u.uBreak.value = still ? 0 : Math.min(ease(0.30, 0.54, dive) * (1 - ease(0.72, 0.90, dive)) * 0.70 + Math.exp(-((through / 2.4) ** 2)) * 0.42 * inRings + bright * 0.7 + (1 - ease(0, 0.4, intro)) * 0.4, 1)
    u.uFlash.value = Math.min(bright * 1.05, 1); u.uGrid.value = ease(0.86, 1, dive) * (1 - bright)
    lens.show(scene, camera, clock)
    on.frame?.(now, act, front, step)
    if (stats.frames++ === 0) on.ready?.()
  }
  /* Is the pointer close to this place on screen? */
  function near(position, reach) {
    tmp2.copy(position).project(camera); const dx = (tmp2.x - hand.x) * camera.aspect, dy = tmp2.y + hand.y
    return Math.hypot(dx, dy) < reach / camera.position.distanceTo(position) / Math.tan(THREE.MathUtils.degToRad(16))
  }

  /* ---- hands ---- */
  const place2 = (e) => { hand.x = e.clientX / width * 2 - 1; hand.y = e.clientY / height * 2 - 1; hand.here = true; wake() }
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !hand.down) return
    place2(e)
    if (!hand.down) { if (e.target !== canvas) hand.here = e.target === document.documentElement; return }
    const dx = e.clientX - hand.lx; hand.moved += Math.abs(dx) + Math.abs(e.clientY - hand.ly); hand.lx = e.clientX; hand.ly = e.clientY
    if (hold?.group) { hold.turn += dx * 0.008; hold.spin = hold.spin * 0.6 + dx * 0.008 * 24 }
  }, { passive: true })
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return
    hand.down = true; hand.moved = 0; hand.lx = e.clientX; hand.ly = e.clientY; place2(e)
    if (act === 'top' && near(monument.dot.position, 1.2)) { hold = 'dot'; on.sound?.('ember') }
    if (act === 'ice') { const c = crystals[front]; if (near(c.group.position, 2)) hold = c }
  })
  const drop = (e) => {
    if (!hand.down) return
    const tap = hand.moved < 9 && e.type === 'pointerup'; hand.down = false
    if (tap && act === 'top' && hold !== 'dot') { const h = point(wall); if (h && h.y < monument.size.height + 1.5 && Math.abs(h.x) < monument.size.width / 2 + 1.5) hit(h.x, h.y) }
    if (tap && hold?.group) on.pick?.(crystals.indexOf(hold))
    if (hold === 'dot') hit(monument.dot.position.x - 1, 1, 0.7)
    hold = null
    if (e.pointerType === 'touch') hand.here = false
  }
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop)
  document.documentElement.addEventListener('pointerleave', () => { hand.here = false })
  function hit(x, y, power = 1) { if (still) return; monument.burst(x, y, power); on.sound?.('crack'); wake() }

  /* ---- the clockwork: one loop, asleep whenever nobody is watching ---- */
  const stats = { frames: 0, fps: 0, level: () => level }
  let frame = 0, before = 0, awake = 0, paused = false, times = [], slow = 0, quick = 0, settle = 0
  function judge(ms) {
    if (ms > 250) return
    times.push(ms); if (times.length < 30) return
    times.sort((a, b) => a - b); const mean = times.slice(0, 28).reduce((a, b) => a + b) / 28; times = []
    stats.fps = Math.round(1000 / mean)
    if (settle-- > 0) return
    slow = mean > 18.8 ? slow + 1 : 0; quick = mean < 17.2 ? quick + 1 : 0
    if (slow > 1 && level < LEVELS.length - 1) { level++; stats.fell = (stats.fell ?? 0) + 1; slow = quick = 0; settle = 2; resized = true }
    // climb back only once, and only after a long smooth spell, so it does not flicker between two sizes
    if (quick > 40 && level > (phone ? 1 : 1) && !((stats.fell ?? 0) > 1)) { level--; quick = 0; settle = 2; resized = true }
  }
  function tick(stamp) {
    // `frame` stays set while drawing, so a wake() from inside cannot start a second loop
    const ms = before ? stamp - before : 16
    before = stamp
    draw(Math.min(ms / 1000, 0.05)); judge(ms)
    const quiet = still ? 700 : 45000
    frame = !paused && stamp - awake < quiet ? requestAnimationFrame(tick) : 0
  }
  function wake() { awake = performance.now(); if (!frame && !paused) { before = 0; frame = requestAnimationFrame(tick) } }
  function pause(yes) { paused = yes; if (yes) { cancelAnimationFrame(frame); frame = 0 } else wake() }
  document.addEventListener('visibilitychange', () => pause(document.hidden))

  return {
    stats, wake, pause,
    get awake() { return !!frame }, get open() { return monument.open }, get spin() { return crystals.map((c) => c.turn) }, get at() { return { now, act, y: camera.position.y, z: camera.position.z } },
    /* Where every part of the page sits, in scroll pixels. */
    measure(m) { marks = m; way = resized ? null : plan(marks, camera.aspect, monument.size.width); if (resized) fit(); wake() },
    scroll(y) { goal = y; wake() },
    /* How far the ice is turned, and how fast, for the small readout next to it. */
    turned(i) { return [crystals[i].group.rotation.y * 57.2958, crystals[i].spin * 57.2958] },
    crack(i, open) { crystals[i].open = open; if (open) crystals.forEach((c, j) => { if (j !== i) c.open = false }); on.sound?.(open ? 'crack' : 'tick'); wake() },
    write(k, text) { drift.write(k, text); wake() },
    burst() { hit(0, monument.size.height / 2, 1.5) },
  }
}
