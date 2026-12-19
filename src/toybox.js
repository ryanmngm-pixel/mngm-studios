/*
  The hero's stickers as round bodies in a box: gravity, walls, collisions between stickers, and rolling.
  Grab one with a mouse or a finger and throw it. Scrolling shakes the box: a fast scroll up sends them flying.
  Starts from wherever the CSS drew each sticker,
  pops them all into the air once, and sleeps while the hero is off screen.
*/

const GRAVITY = 2600; // px/s²
const STEP = 1 / 120;
const BOUNCE = 0.42;
const MAX_SPEED = 4200;
const SCROLL_KICK = 9; // velocity (px/s) per px scrolled in one event

export default function toybox(box) {
  const els = [...box.querySelectorAll(".sticker")];
  if (!els.length) return () => {};

  const origin = box.getBoundingClientRect();
  const bodies = els.map((el, i) => {
    const r = el.getBoundingClientRect();
    return {
      el,
      r: r.width / 2,
      x: r.left - origin.left + r.width / 2,
      y: r.top - origin.top + r.height / 2,
      // the one orchestrated moment: everything pops up and tumbles back down
      vx: (Math.random() - 0.5) * 900,
      vy: -900 - Math.random() * 900 - i * 40,
      a: (Math.random() - 0.5) * 0.6,
      held: null,
    };
  });

  let W = box.clientWidth;
  let H = box.clientHeight;
  const measure = () => {
    W = box.clientWidth;
    H = box.clientHeight;
    for (const b of bodies) b.r = b.el.offsetWidth / 2;
  };

  box.classList.add("is-live");

  const solveWalls = (b) => {
    if (b.y + b.r > H) {
      b.y = H - b.r;
      if (b.vy > 0) b.vy *= -BOUNCE;
      b.vx *= 0.985; // floor friction
      if (Math.abs(b.vy) < 30) b.vy = 0;
    }
    if (b.y - b.r < 0) {
      b.y = b.r;
      if (b.vy < 0) b.vy *= -BOUNCE;
    }
    if (b.x - b.r < 0) {
      b.x = b.r;
      if (b.vx < 0) b.vx *= -0.6;
    }
    if (b.x + b.r > W) {
      b.x = W - b.r;
      if (b.vx > 0) b.vx *= -0.6;
    }
  };

  const solvePairs = () => {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const p = bodies[i];
        const q = bodies[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const min = p.r + q.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 0.01;
        const nx = dx / d;
        const ny = dy / d;
        // a held sticker is immovable; otherwise heavier (bigger) stickers move less
        const wp = p.held ? 0 : 1 / (p.r * p.r);
        const wq = q.held ? 0 : 1 / (q.r * q.r);
        const total = wp + wq;
        if (!total) continue;
        const overlap = min - d;
        p.x -= nx * overlap * (wp / total);
        p.y -= ny * overlap * (wp / total);
        q.x += nx * overlap * (wq / total);
        q.y += ny * overlap * (wq / total);
        const closing = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        if (closing >= 0) continue;
        const impulse = (-(1 + 0.3) * closing) / total;
        p.vx -= impulse * wp * nx;
        p.vy -= impulse * wp * ny;
        q.vx += impulse * wq * nx;
        q.vy += impulse * wq * ny;
      }
    }
  };

  const step = (dt) => {
    for (const b of bodies) {
      if (b.held) {
        const vx = (b.held.x - b.x) / dt;
        const vy = (b.held.y - b.y) / dt;
        b.vx = b.vx * 0.5 + vx * 0.5;
        b.vy = b.vy * 0.5 + vy * 0.5;
        b.x = b.held.x;
        b.y = b.held.y;
        continue;
      }
      b.vy += GRAVITY * dt;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > MAX_SPEED) {
        b.vx *= MAX_SPEED / speed;
        b.vy *= MAX_SPEED / speed;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += (b.vx * dt) / b.r; // roll
    }
    for (let k = 0; k < 4; k++) {
      solvePairs();
      for (const b of bodies) solveWalls(b);
    }
  };

  const draw = () => {
    for (const b of bodies) {
      b.el.style.transform = `translate(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.r).toFixed(1)}px) rotate(${b.a.toFixed(3)}rad)`;
    }
  };

  let frame = 0;
  let last = 0;
  let spare = 0;
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    spare += Math.min((now - (last || now)) / 1000, 1 / 20);
    last = now;
    while (spare >= STEP) {
      step(STEP);
      spare -= STEP;
    }
    draw();
  };
  const run = () => {
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  // Dragging
  const grab = (event) => {
    const b = bodies.find((body) => body.el === event.currentTarget);
    if (!b || event.button > 0) return;
    event.preventDefault();
    const o = box.getBoundingClientRect();
    b.grip = { dx: event.clientX - o.left - b.x, dy: event.clientY - o.top - b.y };
    b.held = { x: b.x, y: b.y };
    b.el.setPointerCapture(event.pointerId);
    b.el.classList.add("is-held");
  };
  const drag = (event) => {
    const b = bodies.find((body) => body.el === event.currentTarget);
    if (!b?.held) return;
    const o = box.getBoundingClientRect();
    b.held.x = Math.min(Math.max(event.clientX - o.left - b.grip.dx, b.r), W - b.r);
    b.held.y = Math.min(Math.max(event.clientY - o.top - b.grip.dy, b.r), H - b.r);
  };
  const drop = (event) => {
    const b = bodies.find((body) => body.el === event.currentTarget);
    if (!b?.held) return;
    b.held = null;
    b.el.classList.remove("is-held");
  };
  for (const el of els) {
    el.addEventListener("pointerdown", grab);
    el.addEventListener("pointermove", drag);
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
  }

  // The page moving is the box moving: the stickers lag behind it, so scrolling up throws them upward.
  let lastY = window.scrollY;
  let lastKick = 0;
  const kick = (dy) => {
    for (const b of bodies) {
      if (b.held) continue;
      b.vy += dy * SCROLL_KICK;
      b.vx += (Math.random() - 0.5) * Math.abs(dy) * SCROLL_KICK * 0.7;
      b.a += (Math.random() - 0.5) * 0.02 * Math.abs(dy);
    }
  };
  const scrolled = () => {
    const y = window.scrollY;
    const dy = Math.max(Math.min(y - lastY, 400), -400);
    lastY = y;
    if (frame) kick(dy);
    else if (dy < 0) lastKick = dy; // still arriving from below: save it for when the box is in view
  };
  window.addEventListener("scroll", scrolled, { passive: true });

  const resize = new ResizeObserver(measure);
  resize.observe(box);
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return pause();
    run();
    if (lastKick) kick(lastKick * 2);
    lastKick = 0;
  });
  seen.observe(box);
  draw();

  return () => {
    pause();
    resize.disconnect();
    seen.disconnect();
    window.removeEventListener("scroll", scrolled);
    for (const el of els) {
      el.removeEventListener("pointerdown", grab);
      el.removeEventListener("pointermove", drag);
      el.removeEventListener("pointerup", drop);
      el.removeEventListener("pointercancel", drop);
      el.style.transform = "";
    }
    box.classList.remove("is-live");
  };
}
